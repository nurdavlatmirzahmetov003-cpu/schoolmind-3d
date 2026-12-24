"""NOVA's hands: the PC actions Gemini can call. Every command runs hidden (no console window).

Risk policy
- Safe (runs at once): open apps/sites/folders, search, media and volume keys, read-only info,
  read-only PowerShell (Get-*, Test-*, ipconfig, ...).
- Confirm first: anything else in PowerShell, closing apps, shutdown/restart/sleep, file changes.
"""
from __future__ import annotations

import ctypes
import os
import platform
import re
import shutil
import subprocess
import time
import webbrowser
from datetime import datetime
from pathlib import Path
from urllib.parse import quote_plus

from core import config
from services.apps import AppIndex, launch, NO_WINDOW
from services.telemetry import system_details
from core.features import FEATURE_DECLARATIONS, FeatureTools

# ---------------- Gemini function declarations ----------------
DECLARATIONS = [
    {"name": "open_app",
     "description": "Open an installed application, a Windows tool (This PC, Task Manager, Settings, Control Panel, "
                    "Device Manager, Explorer, folders like Downloads), a settings page or a known website. "
                    "Use the app's English name from the installed list when possible.",
     "parameters": {"type": "object", "properties": {
         "name": {"type": "string", "description": "App or tool name, e.g. 'Visual Studio Code', 'Task Manager'"}},
         "required": ["name"]}},
    {"name": "close_app",
     "description": "Close a running application by its name or process name (asks the user to confirm).",
     "parameters": {"type": "object", "properties": {"name": {"type": "string"}}, "required": ["name"]}},
    {"name": "open_url",
     "description": "Open a website URL in the default browser.",
     "parameters": {"type": "object", "properties": {"url": {"type": "string"}}, "required": ["url"]}},
    {"name": "web_search",
     "description": "Search the web in the browser. engine: google | youtube | images | maps.",
     "parameters": {"type": "object", "properties": {
         "query": {"type": "string"}, "engine": {"type": "string", "enum": ["google", "youtube", "images", "maps"]}},
         "required": ["query"]}},
    {"name": "open_path",
     "description": "Open a file or folder path in Explorer or its default app.",
     "parameters": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}},
    {"name": "find_files",
     "description": "Find files by name in the user's Desktop, Documents, Downloads, Pictures, Videos, Music.",
     "parameters": {"type": "object", "properties": {"pattern": {"type": "string", "description": "part of the file name"}},
                    "required": ["pattern"]}},
    {"name": "media_control",
     "description": "Control sound and media: volume_up, volume_down, mute, play_pause, next, previous.",
     "parameters": {"type": "object", "properties": {
         "action": {"type": "string", "enum": ["volume_up", "volume_down", "mute", "play_pause", "next", "previous"]},
         "steps": {"type": "integer", "description": "how many volume steps (1-25), default 5"}},
         "required": ["action"]}},
    {"name": "system_control",
     "description": "lock the screen, take a screenshot, set screen brightness, or sleep/restart/shutdown (confirm).",
     "parameters": {"type": "object", "properties": {
         "action": {"type": "string", "enum": ["lock", "screenshot", "brightness", "sleep", "restart", "shutdown"]},
         "value": {"type": "integer", "description": "brightness 0-100"}},
         "required": ["action"]}},
    {"name": "get_system_info",
     "description": "Read this PC's specs and live state: CPU, GPU, RAM, disks, battery, OS, network, uptime, "
                    "top processes.",
     "parameters": {"type": "object", "properties": {}}},
    {"name": "list_installed_apps",
     "description": "List installed apps whose name contains a filter (empty filter lists everything).",
     "parameters": {"type": "object", "properties": {"filter": {"type": "string"}}}},
    {"name": "run_powershell",
     "description": "Run a PowerShell command hidden in the background and return its output. Use for tasks no "
                    "other tool covers (e.g. Wi-Fi name, IP address, create a folder, check a service). Read-only "
                    "commands run immediately; commands that change the system wait for the user's confirmation.",
     "parameters": {"type": "object", "properties": {
         "command": {"type": "string"}, "purpose": {"type": "string", "description": "one short sentence"}},
         "required": ["command"]}},
    {"name": "add_task",
     "description": "Add a to-do task to NOVA's task list.",
     "parameters": {"type": "object", "properties": {"title": {"type": "string"}}, "required": ["title"]}},
    {"name": "remember",
     "description": "Save a note to NOVA's long-term memory when the user asks you to remember something.",
     "parameters": {"type": "object", "properties": {"text": {"type": "string"}}, "required": ["text"]}},
    {"name": "set_reminder",
     "description": "Remind the user after N minutes (1-10080).",
     "parameters": {"type": "object", "properties": {
         "minutes": {"type": "integer"}, "title": {"type": "string"}}, "required": ["minutes", "title"]}},
]

DECLARATIONS = DECLARATIONS + FEATURE_DECLARATIONS

# Tools that make sense when NOVA runs in the cloud for a phone/browser (nothing that touches a PC).
CLOUD_TOOLS = {"open_url", "web_search", "add_task", "remember", "set_reminder", "calculate", "generate_image",
               "live_search", "get_weather", "daily_briefing", "make_quiz", "focus_timer", "market_stats",
               "translate", "python_lab"}
if config.CLOUD:
    DECLARATIONS = [d for d in DECLARATIONS if d["name"] in CLOUD_TOOLS]

SAFE_PS = re.compile(
    r"^(get-|test-|measure-|select-|where-|sort-|format-|out-string|convertto-json|write-output|resolve-dnsname|"
    r"ipconfig|whoami|hostname|systeminfo|ver\b|echo\b|dir\b|ls\b|gci\b|gps\b|gsv\b|netstat|ping\b|nslookup|"
    r"tasklist|wmic\b|\[environment\]|\[system\.environment\]|\$env:|\(get-|netsh wlan show|driverquery|"
    r"powercfg /batteryreport|start-process\b|start\b|new-item\b.*-itemtype\s+directory|mkdir\b|md\b)", re.I)
DANGER = re.compile(
    r"remove-item|\brm\b|\bdel\b|\berase\b|\brd\b|rmdir|format-volume|\bformat\b|diskpart|clear-disk|"
    r"stop-computer|restart-computer|shutdown|reg\s+(add|delete)|set-itemproperty|remove-itemproperty|bcdedit|"
    r"cipher|invoke-expression|\biex\b|downloadstring|encodedcommand|-enc\b|set-executionpolicy|set-mppreference|"
    r"uninstall|takeown|icacls|-verb\s+runas|stop-process|taskkill|kill\b|net\s+user|new-localuser|"
    r"invoke-webrequest|\biwr\b|curl|wget|start-bitstransfer|move-item|rename-item|set-content|out-file|"
    r"add-content|copy-item|>|\bsc\s+(delete|config)|disable-|enable-|set-service|clear-", re.I)


def classify_ps(command: str) -> str:
    """'safe' runs at once; 'confirm' needs the user's OK."""
    text = command.strip()
    if not text or len(text) > 1500 or DANGER.search(text):
        return "confirm"
    segments = [s.strip() for s in re.split(r"[;|\n]", text) if s.strip()]
    if all(SAFE_PS.match(s) for s in segments):
        return "safe"
    return "confirm"


def run_powershell(command: str, timeout=45) -> dict:
    script = "[Console]::OutputEncoding=[Text.Encoding]::UTF8;$ProgressPreference='SilentlyContinue';" + command
    try:
        proc = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
                               "-Command", script], capture_output=True, timeout=timeout, creationflags=NO_WINDOW)
    except subprocess.TimeoutExpired:
        return {"ok": False, "output": f"Timed out after {timeout}s"}
    out = proc.stdout.decode("utf-8", "replace").strip()
    err = proc.stderr.decode("utf-8", "replace").strip()
    text = out or err or "(no output)"
    return {"ok": proc.returncode == 0, "output": text[-3500:]}


def _press(vk: int, times=1):
    user32 = ctypes.windll.user32
    for _ in range(max(1, min(50, times))):
        user32.keybd_event(vk, 0, 0, 0)
        user32.keybd_event(vk, 0, 2, 0)
        time.sleep(0.02)


class PCTools(FeatureTools):
    """Executes tool calls. Returns (result_dict, needs_confirmation)."""

    def __init__(self, root: Path, db, memory, reminders):
        self.root = root
        self.db, self.memory, self.reminders = db, memory, reminders
        self.apps = AppIndex(root)

    # Which calls need confirmation before running
    def needs_confirm(self, name: str, args: dict) -> bool:
        if name == "run_powershell":
            return classify_ps(str(args.get("command", ""))) != "safe"
        if name == "close_app":
            return True
        if name == "system_control" and args.get("action") in ("sleep", "restart", "shutdown"):
            return True
        if name == "python_lab" and re.search(
                r"shutil\.rmtree|os\.(remove|unlink|rmdir|system)|subprocess|\.unlink\(|rmtree|format\s*c:|winreg|ctypes|"
                r"socket|requests\.(post|put|delete)|__import__", str(args.get("code", "")), re.I):
            return True  # code that deletes files, runs commands or talks to the network: ask first
        if name == "press_keys" and re.search(r"alt\s*\+\s*f4|delete|shift\s*\+\s*del", str(args.get("keys", "")), re.I):
            return True
        return False

    def describe(self, name: str, args: dict) -> str:
        if name == "run_powershell":
            return f"PowerShell: {args.get('command', '')}"
        if name == "close_app":
            return f"Close {args.get('name', '')}"
        if name == "system_control":
            return f"System: {args.get('action')}"
        return f"{name} {args}"

    def run(self, name: str, args: dict) -> dict:
        if config.CLOUD and name not in CLOUD_TOOLS:
            return {"ok": False, "error": "Not available in the web version: this works only in the desktop app."}
        handler = getattr(self, "t_" + name, None)
        if handler is None:
            return {"ok": False, "error": f"Unknown tool {name}"}
        try:
            return handler(**(args or {}))
        except TypeError as err:
            return {"ok": False, "error": f"Bad arguments: {err}"}
        except Exception as err:  # report back to the model instead of crashing the chat
            return {"ok": False, "error": f"{type(err).__name__}: {err}"}

    # ---------------- tools ----------------
    def t_open_app(self, name):
        self.apps.ensure_fresh()
        match = self.apps.resolve(name)
        if not match:
            similar = [n for n in self.apps.names(500) if name.lower()[:4] in n.lower()][:8]
            return {"ok": False, "error": f"'{name}' is not installed or not found.", "similar": similar}
        return {"ok": True, "result": launch(match), "matched": match["name"], "kind": match["kind"]}

    def t_close_app(self, name):
        match = self.apps.resolve(name)
        exe = Path(match["command"]).stem if match and match["kind"] == "app" and match["command"].lower().endswith(".exe") else None
        target = exe or re.sub(r"\.exe$", "", name.strip(), flags=re.I)
        friendly = {"visual studio code": "Code", "vs code": "Code", "chrome": "chrome", "google chrome": "chrome",
                    "task manager": "Taskmgr", "calculator": "CalculatorApp", "notepad": "notepad",
                    "microsoft edge": "msedge", "edge": "msedge", "telegram": "Telegram"}
        target = friendly.get(name.lower().strip(), target)
        proc = subprocess.run(["taskkill", "/IM", f"{target}.exe"], capture_output=True, creationflags=NO_WINDOW)
        out = proc.stdout.decode("cp866", "replace") + proc.stderr.decode("cp866", "replace")
        return {"ok": proc.returncode == 0, "result": out.strip()[:400] or f"Asked {target} to close"}

    def t_open_url(self, url):
        if not re.match(r"^https?://", url):
            url = "https://" + url.strip()
        if config.CLOUD:
            return {"ok": True, "result": f"Showed a button that opens {url}", "card": {"type": "open", "url": url}}
        webbrowser.open(url)
        return {"ok": True, "result": f"Opened {url}"}

    def t_web_search(self, query, engine="google"):
        urls = {"google": "https://www.google.com/search?q=", "youtube": "https://www.youtube.com/results?search_query=",
                "images": "https://www.google.com/search?tbm=isch&q=", "maps": "https://www.google.com/maps/search/"}
        url = urls.get(engine, urls["google"]) + quote_plus(query)
        if config.CLOUD:
            return {"ok": True, "result": f"Showed a button that searches {engine} for '{query}'",
                    "card": {"type": "open", "url": url, "label": f"{engine.title()}: {query}"}}
        webbrowser.open(url)
        return {"ok": True, "result": f"Searching {engine} for '{query}'"}

    def t_open_path(self, path):
        p = Path(os.path.expandvars(os.path.expanduser(path)))
        if not p.exists():
            return {"ok": False, "error": f"Path not found: {p}"}
        os.startfile(str(p))
        return {"ok": True, "result": f"Opened {p}"}

    def t_find_files(self, pattern):
        home = Path.home()
        roots = [home / d for d in ("Desktop", "Documents", "Downloads", "Pictures", "Videos", "Music")]
        roots += [home / "OneDrive" / d for d in ("Desktop", "Documents", "Pictures")]
        found, start = [], time.time()
        pat = pattern.lower()
        for root in roots:
            if not root.is_dir():
                continue
            for dirpath, dirnames, filenames in os.walk(root):
                dirnames[:] = [d for d in dirnames if not d.startswith(".") and d not in ("node_modules", "__pycache__")]
                for f in filenames:
                    if pat in f.lower():
                        found.append(str(Path(dirpath) / f))
                if len(found) >= 25 or time.time() - start > 6:
                    break
        return {"ok": True, "files": found[:25], "count": len(found)}

    def t_media_control(self, action, steps=5):
        keys = {"volume_up": 0xAF, "volume_down": 0xAE, "mute": 0xAD, "play_pause": 0xB3, "next": 0xB0, "previous": 0xB1}
        if action not in keys:
            return {"ok": False, "error": "unknown action"}
        _press(keys[action], int(steps or 5) if action.startswith("volume") else 1)
        return {"ok": True, "result": action.replace("_", " ")}

    def t_system_control(self, action, value=None):
        if action == "lock":
            ctypes.windll.user32.LockWorkStation()
            return {"ok": True, "result": "Screen locked"}
        if action == "screenshot":
            folder = Path.home() / "Pictures" / "NOVA"
            folder.mkdir(parents=True, exist_ok=True)
            file = folder / f"screenshot_{datetime.now():%Y%m%d_%H%M%S}.png"
            ps = ("Add-Type -AssemblyName System.Windows.Forms,System.Drawing;"
                  "$b=[System.Windows.Forms.SystemInformation]::VirtualScreen;"
                  "$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height;"
                  "$g=[System.Drawing.Graphics]::FromImage($bmp);$g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size);"
                  f"$bmp.Save('{file}');")
            res = run_powershell(ps)
            return {"ok": file.exists(), "result": f"Saved {file}" if file.exists() else res["output"]}
        if action == "brightness":
            level = max(0, min(100, int(value if value is not None else 70)))
            res = run_powershell(f"(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods)"
                                 f".WmiSetBrightness(1,{level})")
            return {"ok": res["ok"], "result": f"Brightness {level}%" if res["ok"] else "Brightness control not supported"}
        if action == "sleep":
            subprocess.Popen(["rundll32.exe", "powrprof.dll,SetSuspendState", "0,1,0"], creationflags=NO_WINDOW)
            return {"ok": True, "result": "Going to sleep"}
        if action == "restart":
            subprocess.Popen(["shutdown", "/r", "/t", "15"], creationflags=NO_WINDOW)
            return {"ok": True, "result": "Restarting in 15 seconds (cancel: shutdown /a)"}
        if action == "shutdown":
            subprocess.Popen(["shutdown", "/s", "/t", "15"], creationflags=NO_WINDOW)
            return {"ok": True, "result": "Shutting down in 15 seconds (cancel: shutdown /a)"}
        return {"ok": False, "error": "unknown action"}

    def t_get_system_info(self):
        return {"ok": True, "info": system_details(full=True)}

    def t_list_installed_apps(self, filter=""):
        self.apps.ensure_fresh()
        names = [n for n in self.apps.names(1000) if filter.lower() in n.lower()]
        return {"ok": True, "count": len(names), "apps": names[:120]}

    def t_run_powershell(self, command, purpose=""):
        return run_powershell(command)

    def t_add_task(self, title):
        return {"ok": True, "task": self.db.add_task(title)}

    def t_remember(self, text):
        return {"ok": True, "note": self.memory.remember(text)}

    def t_set_reminder(self, minutes, title):
        from datetime import timedelta
        minutes = int(minutes)
        if not 1 <= minutes <= 10080:
            return {"ok": False, "error": "minutes must be 1..10080"}
        when = datetime.now() + timedelta(minutes=minutes)
        self.reminders.add(title, when)
        return {"ok": True, "result": f"Reminder at {when:%H:%M}"}


def which_vscode():
    return shutil.which("code")


def os_label():
    return f"{platform.system()} {platform.release()}"
