"""Offline smoke tests. Run from the project root:  .venv\\Scripts\\python -m unittest discover -s tests -v
They never call Gemini, never open apps, and never touch the real .env (it is redirected to a temp file)."""
import json
import re
import tempfile
import unittest
import urllib.request
from pathlib import Path
from unittest.mock import patch

from core import config
from core.pc_tools import classify_ps
from services.apps import AppIndex
from services.telemetry import system_snapshot

FRONTEND = Path(__file__).resolve().parent.parent / "frontend"


class Base(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.root = Path(self.temp.name)
        self.env = patch.object(config, "ENV_FILE", self.root / ".env")
        self.env.start()
        from bridge import Bridge
        self.bridge = Bridge(self.root)

    def tearDown(self):
        self.env.stop()
        self.bridge.db.conn.close()
        self.temp.cleanup()


class OrganiserTests(Base):
    def test_bootstrap_shape(self):
        data = self.bridge.bootstrap()
        self.assertEqual(set(data), {"messages", "tasks", "notes", "reminders", "settings"})
        self.assertNotIn("NOVA_GOOGLE_API_KEY", data["settings"])

    def test_task_roundtrip(self):
        task = self.bridge.add_task("Finish the NOVA presentation")
        self.assertEqual(self.bridge.bootstrap()["tasks"][0]["title"], "Finish the NOVA presentation")
        self.bridge.complete_task(task["id"])
        self.assertEqual(self.bridge.bootstrap()["tasks"], [])

    def test_notes_roundtrip(self):
        note = self.bridge.add_note("Nova, менің дипломым мамырда")
        self.assertEqual(self.bridge.bootstrap()["notes"][0]["text"], "Nova, менің дипломым мамырда")
        self.bridge.delete_note(note["id"])
        self.assertEqual(self.bridge.bootstrap()["notes"], [])

    def test_reminder_is_pending(self):
        self.bridge.add_reminder("Stretch", 10)
        self.assertEqual(self.bridge.bootstrap()["reminders"][0]["title"], "Stretch")
        self.assertEqual(self.bridge.poll_reminders(), [])

    def test_activity_is_logged(self):
        self.bridge.add_task("x")
        self.assertTrue(any(e["kind"] == "task" for e in self.bridge.activity_log(10)))


class SettingsTests(Base):
    def test_whitelist(self):
        out = self.bridge.settings_set({"NOVA_LANGUAGE": "kk", "NOVA_GOOGLE_API_KEY": "stolen", "NOVA_TTS_VOICE": "Nope"})
        self.assertEqual(out["NOVA_LANGUAGE"], "kk")
        self.assertNotEqual(out.get("NOVA_TTS_VOICE"), "Nope")
        self.assertNotIn("stolen", (self.root / ".env").read_text(encoding="utf-8"))

    def test_public_hides_key(self):
        config.save({"NOVA_GOOGLE_API_KEY": "AQ.test-key-1234567890"})
        pub = config.public()
        self.assertTrue(pub["has_key"])
        self.assertNotIn("AQ.test", json.dumps(pub))

    def test_ai_status_says_vertex(self):
        status = self.bridge.ai_status()
        self.assertEqual(status["provider"], "Vertex AI · Gemini")


class SafetyTests(unittest.TestCase):
    def test_powershell_classification(self):
        for cmd in ("Get-Process | Sort-Object CPU", "ipconfig /all", "Get-ChildItem $env:USERPROFILE\\Desktop"):
            self.assertEqual(classify_ps(cmd), "safe", cmd)
        for cmd in ("Remove-Item C:\\temp -Recurse", "Stop-Process -Name chrome", "Format-Volume D", "shutdown /s"):
            self.assertEqual(classify_ps(cmd), "confirm", cmd)


class AppResolveTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.index = AppIndex(Path(self.temp.name))
        self.index.apps = [{"name": "Visual Studio Code", "appid": "x"}, {"name": "Blender 4.5", "appid": "y"}]

    def tearDown(self):
        self.temp.cleanup()

    def test_multilingual_names(self):
        cases = {"vs code": "Visual Studio Code", "вижуал студио код": "Visual Studio Code",
                 "мой компьютер": "This PC", "диспетчер задач": "Task Manager", "параметрлер": "Settings",
                 "блендер": "Blender 4.5"}
        for spoken, expected in cases.items():
            match = self.index.resolve(spoken)
            self.assertIsNotNone(match, spoken)
            self.assertEqual(match["name"], expected, spoken)

    def test_unknown_app(self):
        self.assertIsNone(self.index.resolve("qwertyuiop"))


class FrontendTests(unittest.TestCase):
    def test_no_ollama_left(self):
        for file in FRONTEND.rglob("*"):
            if file.suffix in (".html", ".js", ".css") and "vendor" not in file.parts:
                self.assertNotRegex(file.read_text(encoding="utf-8").lower(), r"ollama|qwen", file.name)

    def test_i18n_keys_match(self):
        src = (FRONTEND / "js" / "i18n.js").read_text(encoding="utf-8")
        blocks = re.split(r"\n  (en|ru|kk): \{", src.split("export const DEMO")[0])
        keys = {blocks[i]: set(re.findall(r"'([a-zA-Z0-9.]+)':", blocks[i + 1])) for i in range(1, len(blocks), 2)}
        self.assertEqual(keys["en"], keys["ru"], keys["en"] ^ keys["ru"])
        self.assertEqual(keys["en"], keys["kk"], keys["en"] ^ keys["kk"])

    def test_html_keys_exist(self):
        src = (FRONTEND / "js" / "i18n.js").read_text(encoding="utf-8")
        html = (FRONTEND / "index.html").read_text(encoding="utf-8")
        for key in set(re.findall(r'data-i18n(?:-ph|-title)?="([^"]+)"', html)):
            self.assertIn(f"'{key}':", src, key)

    def test_assets_present(self):
        for name in ("nova.glb", "nova_logo.png", "sticker_hero.png", "sticker_success.png", "sticker_wave.png"):
            self.assertTrue((FRONTEND / "assets" / name).is_file(), name)
        self.assertTrue((FRONTEND / "vendor" / "three" / "build" / "three.module.min.js").is_file())


class ServerTests(Base):
    def test_token_required(self):
        from server import NovaServer
        srv = NovaServer(self.bridge, FRONTEND, 0)
        srv.start()
        try:
            base = f"http://127.0.0.1:{srv.port}"
            page = urllib.request.urlopen(base + "/").read().decode()
            self.assertIn("window.NOVA_TOKEN", page)
            bad = urllib.request.Request(base + "/api/bootstrap", data=b'{"args":[]}', headers={"X-Nova-Token": "wrong"})
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(bad)
            self.assertEqual(ctx.exception.code, 403)
            good = urllib.request.Request(base + "/api/bootstrap", data=b'{"args":[]}', headers={"X-Nova-Token": srv.token})
            self.assertIn("tasks", json.loads(urllib.request.urlopen(good).read()))
        finally:
            srv.stop()


class TelemetryTests(unittest.TestCase):
    def test_snapshot(self):
        data = system_snapshot()
        self.assertIn("cpu", data)
        self.assertIn("ram", data)


class Nova2FeatureTests(Base):
    """NOVA 2.0 tools that work offline."""

    def test_calculate(self):
        from services.autopilot import calculate
        self.assertEqual(calculate("3*2450+2*380")["result"], 8110)
        self.assertEqual(calculate("sqrt(144)+2^10")["result"], 1036)
        self.assertFalse(calculate("__import__('os')")["ok"])

    def test_python_lab_runs_code(self):
        tools = self.bridge.agent.tools
        with patch.object(tools, "_vscode", return_value=True), patch("pathlib.Path.home", return_value=self.root):
            res = tools.run("python_lab", {"title": "loop", "code": "print(sum(range(1, 101)))"})
            self.assertTrue(res["ok"])
            self.assertEqual(res["output"].strip(), "5050")
            self.assertEqual(res["card"]["type"], "code")
            bad = tools.run("python_lab", {"title": "bad", "code": "print(1/0)"})
            self.assertFalse(bad["ok"])
            self.assertIn("ZeroDivisionError", bad["error"])
            ex = tools.run("python_lab", {"action": "examples"})
            self.assertEqual(len(ex["card"]["files"]), 10)

    def test_dangerous_python_needs_confirmation(self):
        tools = self.bridge.agent.tools
        self.assertTrue(tools.needs_confirm("python_lab", {"code": "import shutil; shutil.rmtree('C:/')"}))
        self.assertFalse(tools.needs_confirm("python_lab", {"code": "print('hi')"}))

    def test_cards_are_stored_with_messages(self):
        self.bridge.db.add_message("assistant", "hi", [{"type": "math", "expression": "1+1", "result": 2}])
        msg = self.bridge.db.messages()[-1]
        self.assertEqual(msg["cards"][0]["type"], "math")

    def test_weather_links_point_to_real_sites(self):
        tools = self.bridge.agent.tools
        links = tools.weather_links("Almaty", 43.25, 76.92)
        self.assertTrue(all(link["url"].startswith("https://") for link in links))
        self.assertTrue(any("yandex" in link["url"] for link in links))

    def test_attachment_parts(self):
        import base64
        from core.features import attachment_parts
        data = base64.b64encode("hello nova".encode()).decode()
        parts, names = attachment_parts([{"name": "a.txt", "mime": "text/plain", "data": data}])
        self.assertEqual(names, ["a.txt"])
        self.assertIn("hello nova", json.dumps(parts))

    def test_all_features_declared(self):
        from core.pc_tools import DECLARATIONS
        names = {d["name"] for d in DECLARATIONS}
        for n in ("type_text", "press_keys", "calculate", "look_at_screen", "generate_image", "live_search",
                  "get_weather", "daily_briefing", "make_quiz", "create_code_project", "run_scene", "focus_timer",
                  "translate", "market_stats", "python_lab"):
            self.assertIn(n, names)


if __name__ == "__main__":
    unittest.main()
