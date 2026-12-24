"""Stable JS <-> Python boundary. Every public method here is callable from the UI with JSON args.
Python validates all arguments; the UI never builds shell commands itself."""
from __future__ import annotations

import html
import os
import subprocess
import threading
import webbrowser
from datetime import datetime, timedelta
from pathlib import Path

from core import config
from core.gemini import CLIENT
from core.nova_agent import NovaAgent
from services.activity import ActivityLog
from services.database import Database
from services.memory import Memory
from services.reminders import Reminders
from services.telemetry import hardware_specs, system_snapshot, top_processes
from services.voice import VoiceService

UI_SETTINGS = {"NOVA_LANGUAGE": ("en", "ru", "kk"), "NOVA_VOICE_REPLIES": ("0", "1"),
               "NOVA_AUTO_EXECUTE": ("0", "1"), "NOVA_TTS_VOICE": tuple(config.VOICES)}


class Bridge:
    def __init__(self, base):
        self.base = Path(base)
        self.db = Database(self.base / "data" / "agent.sqlite3")
        self.memory = Memory(self.db)
        self.reminders = Reminders(self.db)
        self.activity = ActivityLog(self.base)
        self.agent = NovaAgent(self.base, self.db, self.memory, self.reminders, self.activity)
        self.voice = VoiceService(self.base)
        self.events: list[dict] = []
        self.events_lock = threading.Lock()

    # ---------- events pushed from Python (hotkey, reminders) ----------
    def push_event(self, kind, **data):
        with self.events_lock:
            self.events.append({"type": kind, **data})
            del self.events[:-20]

    def poll_events(self):
        with self.events_lock:
            out, self.events = self.events, []
        return out

    # ---------- chat ----------
    @staticmethod
    def _lang(lang):
        lang = str(lang or config.get("NOVA_LANGUAGE") or "en")
        return lang if lang in ("en", "ru", "kk") else "en"

    def bootstrap(self):
        return {"messages": self.db.messages(), "tasks": self.db.tasks(), "notes": self.db.notes(),
                "reminders": self.reminders.pending(), "settings": config.public()}

    def send(self, text, lang=None, attachments=None):
        text = str(text).strip()[:4000]
        response = self.agent.handle(text, self._lang(lang), attachments if isinstance(attachments, list) else None)
        for act in response.get("actions", []):
            self.activity.add("action", f"{act['tool']}: {act['label']}"[:150], "OK" if act["ok"] else "Error")
        self.activity.add("plan" if response.get("proposal") else "ai", "NOVA request processed",
                          "Needs confirmation" if response.get("proposal") else "Answered")
        return response

    def confirm_plan(self, plan_id, lang=None):
        result = self.agent.confirm(str(plan_id), self._lang(lang))
        for act in result.get("actions", []):
            self.activity.add("confirmation", f"{act['tool']}: {act['label']}"[:150], "OK" if act["ok"] else "Error")
        return result

    def cancel_plan(self, plan_id, lang=None):
        self.activity.add("confirmation", "Plan cancelled by user", "Cancelled")
        return self.agent.cancel(str(plan_id), self._lang(lang))

    def clear_chat(self):
        self.db.clear_messages()
        self.activity.add("chat", "Chat history cleared")
        return {"ok": True}

    # ---------- organiser ----------
    def add_task(self, title):
        item = self.db.add_task(str(title)[:200])
        self.activity.add("task", "Task created", "Saved")
        return item

    def complete_task(self, task_id):
        result = self.db.complete_task(int(task_id))
        self.activity.add("task", "Task completed")
        return result

    def add_note(self, text):
        item = self.memory.remember(str(text)[:500])
        self.activity.add("memory", "Note saved", "Saved")
        return item

    def delete_note(self, note_id):
        result = self.db.delete_note(int(note_id))
        self.activity.add("memory", "Note deleted")
        return result

    def add_reminder(self, title, minutes):
        minutes = max(1, min(10080, int(minutes)))
        when = datetime.now() + timedelta(minutes=minutes)
        item = self.reminders.add(str(title)[:120], when)
        self.activity.add("reminder", "Reminder created", when.strftime("%H:%M"))
        return item

    def poll_reminders(self):
        due = self.reminders.due()
        for _ in due:
            self.activity.add("reminder", "Reminder fired", "Notified")
        return due

    # ---------- status ----------
    def ai_status(self):
        mode = (config.get("NOVA_API_MODE") or "auto").lower()
        return {"online": CLIENT.configured(), "mode": CLIENT.mode or mode,
                "provider": "Vertex AI · Gemini",
                "chat_model": config.get("NOVA_CHAT_MODEL") or config.CHAT_CANDIDATES[0],
                "tts_model": config.get("NOVA_TTS_MODEL") or "",
                "project": config.get("NOVA_GCP_PROJECT") if mode == "gcloud" else ""}

    def system_status(self):
        return system_snapshot()

    def system_specs(self, refresh=False):
        return {"specs": hardware_specs(bool(refresh)), "top": top_processes(6)}

    def apps_summary(self, rescan=False):
        if rescan:
            self.agent.tools.apps.scan()
            self.activity.add("scan", "Installed apps scanned", f"{len(self.agent.tools.apps.apps)} apps")
        else:
            self.agent.tools.apps.ensure_fresh()
        return self.agent.tools.apps.summary()

    def open_app(self, name):
        """Direct launch from the UI (app grid / demo chips)."""
        result = self.agent.tools.run("open_app", {"name": str(name)[:120]})
        self.activity.add("action", f"open_app: {name}"[:150], "OK" if result.get("ok") else "Error")
        return result

    def open_link(self, url):
        url = str(url).strip()
        if not url.lower().startswith(("http://", "https://")):
            return {"ok": False, "error": "Only web links can be opened"}
        webbrowser.open(url)
        return {"ok": True}

    def open_path(self, path):
        """Open a folder or file that Nova created (projects, images) in Explorer / its default app."""
        p = Path(str(path)).expanduser().resolve()
        allowed = [Path.home().resolve(), (self.base / "data" / "media").resolve()]
        if not p.exists() or not any(p == a or a in p.parents for a in allowed):
            return {"ok": False, "error": "Path not available"}
        os.startfile(str(p)) if os.name == "nt" else webbrowser.open(p.as_uri())
        return {"ok": True}

    def python_rerun(self, path):
        """Run a Python Lab file again (only files inside Documents/NOVA Projects/Python Lab)."""
        lab = (Path.home() / "Documents" / "NOVA Projects" / "Python Lab").resolve()
        p = Path(str(path)).resolve()
        if lab not in p.parents or p.suffix != ".py" or not p.is_file():
            return {"ok": False, "error": "Not a Python Lab file"}
        code = p.read_text(encoding="utf-8")
        if self.agent.tools.needs_confirm("python_lab", {"code": code}):
            return {"ok": False, "error": "This code needs confirmation: ask Nova to run it"}
        res = self.agent.tools.run("python_lab", {"title": p.stem.split("_", 2)[-1], "code": code})
        return res.get("card") or res

    def open_in_vscode(self, path):
        p = Path(str(path)).resolve()
        if Path.home().resolve() not in p.parents or not p.exists():
            return {"ok": False, "error": "Path not available"}
        return {"ok": self.agent.tools._vscode(p.parent if p.is_file() else p, p if p.is_file() else None)}

    def activity_log(self, limit=60):
        return self.activity.latest(limit)

    # ---------- voice ----------
    def voice_info(self):
        if config.CLOUD:
            return {"microphone": True, "stt": CLIENT.configured(), "tts": CLIENT.configured(),
                    "engine": "Gemini (Vertex AI)", "libs": True, "browser_mic": True}
        return self.voice.info()

    def voice_transcribe(self, audio_b64, lang=None):
        """Web/phone version: the browser records the microphone and sends 16 kHz WAV as base64."""
        import base64
        from core.gemini import GeminiError
        try:
            wav = base64.b64decode(str(audio_b64)[:12_000_000])
        except ValueError:
            return {"error": "bad audio"}
        if len(wav) < 2000:
            return {"text": "", "silence": True}
        if not CLIENT.configured():
            return {"error": "Vertex AI is not connected."}
        try:
            text = CLIENT.transcribe(wav, self._lang(lang))
        except GeminiError as err:
            return {"error": f"Speech recognition failed: {err}"}
        if text:
            self.activity.add("voice", "Voice command recognised", "Heard")
        return {"text": text}

    def voice_listen(self, lang=None):
        result = self.voice.listen(self._lang(lang))
        if result.get("text"):
            self.activity.add("voice", "Voice command recognised", "Heard")
        return result

    def voice_status(self):
        return self.voice.status()

    def voice_stop(self):
        return self.voice.stop()

    def voice_speak(self, text, voice=None):
        return self.voice.speak(str(text)[:1200], voice)

    # ---------- settings ----------
    def settings_get(self):
        return config.public()

    def settings_set(self, updates):
        clean = {}
        for key, value in dict(updates or {}).items():
            if key == "NOVA_CITY" and 1 < len(str(value).strip()) <= 60 and "\n" not in str(value):
                clean[key] = str(value).strip()
                continue
            allowed = UI_SETTINGS.get(key)
            if allowed and str(value) in allowed:
                clean[key] = str(value)
        if clean:
            config.save(clean)
        return config.public()

    def open_setup(self):
        """Opens the key/login setup in a visible console window (the user types there)."""
        bat = self.base / "setup_nova.bat"
        if os.name == "nt" and bat.is_file():
            subprocess.Popen(["cmd.exe", "/c", "start", "NOVA setup", str(bat)], cwd=str(self.base))
            return {"ok": True}
        return {"ok": False}

    def export_report(self):
        exports = self.base / "data" / "exports"
        exports.mkdir(parents=True, exist_ok=True)
        file = exports / f"NOVA_report_{datetime.now():%Y%m%d_%H%M%S}.html"
        specs = hardware_specs()
        events = self.activity.latest(80)
        rows = "".join(f"<tr><td>{html.escape(str(e.get('time','')))}</td><td>{html.escape(str(e.get('title','')))}"
                       f"</td><td>{html.escape(str(e.get('status','')))}</td></tr>" for e in events)
        markup = f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>NOVA report</title>
<style>body{{background:#060b18;color:#e8f1ff;font:15px 'Segoe UI',Arial;padding:48px;max-width:1000px;margin:auto}}
h1{{font-size:40px;letter-spacing:.04em}}b{{color:#6ee7ff}}section{{padding:22px;border:1px solid #1e3358;background:#0b1530;
border-radius:18px;margin:18px 0}}table{{width:100%;border-collapse:collapse}}td,th{{padding:10px;border-bottom:1px solid #1e3358;text-align:left}}</style>
<h1>NOVA <b>report</b></h1><p>{datetime.now():%d.%m.%Y %H:%M} · {html.escape(str(specs.get('model') or ''))}</p>
<section><h2>System</h2><p>{html.escape(str(specs.get('cpu','')))}<br>RAM {specs.get('ram_gb','?')} GB · {html.escape(str(specs.get('os','')))}</p></section>
<section><h2>Organiser</h2><p>Tasks: {len(self.db.tasks())} · Notes: {len(self.db.notes())} · Reminders: {len(self.db.reminders())}</p></section>
<section><h2>Activity</h2><table><tr><th>Time</th><th>Event</th><th>Status</th></tr>{rows}</table></section></html>"""
        file.write_text(markup, encoding="utf-8")
        try:
            os.startfile(str(file)) if os.name == "nt" else webbrowser.open(file.as_uri())
        except OSError:
            pass
        self.activity.add("report", "HTML report exported", "Created")
        return {"ok": True, "path": str(file)}
