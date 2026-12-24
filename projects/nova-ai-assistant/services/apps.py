"""Discovers what is installed on this PC and resolves spoken names to something launchable.

Sources: Windows Start menu apps (Get-StartApps: classic + Store apps), plus a built-in
catalogue of Windows tools, folders and settings pages with English, Russian and Kazakh names.
Matching is fuzzy, so "vs code", "visual studio", "вижуал код" all find Visual Studio Code.
"""
from __future__ import annotations

import difflib
import json
import os
import re
import subprocess
import threading
import time
from pathlib import Path

NO_WINDOW = 0x08000000 if os.name == "nt" else 0

# key: (launch command, display name, aliases in EN / RU / KZ)
SYSTEM_TARGETS = {
    "this_pc": ("explorer.exe shell:MyComputerFolder", "This PC",
                ["this pc", "my computer", "computer", "мой компьютер", "этот компьютер", "компьютер",
                 "менің компьютерім", "компьютерім"]),
    "explorer": ("explorer.exe", "File Explorer",
                 ["file explorer", "explorer", "files", "проводник", "файлы", "файлдар", "зерттеуші"]),
    "task_manager": ("taskmgr.exe", "Task Manager",
                     ["task manager", "taskmgr", "диспетчер задач", "диспетчер", "тапсырмалар диспетчері",
                      "менеджер задач"]),
    "settings": ("ms-settings:", "Settings",
                 ["settings", "windows settings", "параметры", "настройки", "параметрлер", "баптаулар"]),
    "control_panel": ("control.exe", "Control Panel",
                      ["control panel", "панель управления", "басқару тақтасы"]),
    "device_manager": ("devmgmt.msc", "Device Manager",
                       ["device manager", "диспетчер устройств", "құрылғылар диспетчері"]),
    "calculator": ("calc.exe", "Calculator", ["calculator", "calc", "калькулятор"]),
    "notepad": ("notepad.exe", "Notepad", ["notepad", "блокнот", "жазба кітапшасы"]),
    "paint": ("mspaint.exe", "Paint", ["paint", "паинт", "пэйнт"]),
    "cmd": ("cmd.exe", "Command Prompt", ["command prompt", "cmd", "командная строка", "командалық жол"]),
    "powershell": ("powershell.exe", "PowerShell", ["powershell", "терминал", "terminal", "windows terminal"]),
    "downloads": ("explorer.exe shell:Downloads", "Downloads", ["downloads", "загрузки", "жүктеулер"]),
    "documents": ("explorer.exe shell:Personal", "Documents", ["documents", "документы", "құжаттар"]),
    "desktop": ("explorer.exe shell:Desktop", "Desktop", ["desktop", "рабочий стол", "жұмыс үстелі"]),
    "pictures": ("explorer.exe shell:My Pictures", "Pictures", ["pictures", "photos folder", "изображения", "суреттер"]),
    "music": ("explorer.exe shell:My Music", "Music", ["music", "музыка", "музыка папкасы"]),
    "videos": ("explorer.exe shell:My Video", "Videos", ["videos", "видео", "бейнелер"]),
    "recycle_bin": ("explorer.exe shell:RecycleBinFolder", "Recycle Bin",
                    ["recycle bin", "trash", "корзина", "себет"]),
    "wifi": ("ms-settings:network-wifi", "Wi-Fi settings", ["wifi", "wi-fi", "вайфай", "вай фай", "сеть", "желі"]),
    "bluetooth": ("ms-settings:bluetooth", "Bluetooth settings", ["bluetooth", "блютуз"]),
    "display": ("ms-settings:display", "Display settings", ["display", "screen settings", "экран", "дисплей"]),
    "sound": ("ms-settings:sound", "Sound settings", ["sound settings", "звук", "дыбыс"]),
    "windows_update": ("ms-settings:windowsupdate", "Windows Update",
                       ["windows update", "updates", "обновления", "жаңартулар"]),
    "apps_features": ("ms-settings:appsfeatures", "Installed apps",
                      ["installed apps", "apps and features", "программы", "приложения", "бағдарламалар"]),
    "battery": ("ms-settings:batterysaver", "Battery settings", ["battery", "батарея", "аккумулятор"]),
    "personalization": ("ms-settings:personalization", "Personalization",
                        ["personalization", "wallpaper", "обои", "персонализация", "түсқағаз"]),
    "services": ("services.msc", "Services", ["services", "службы", "қызметтер"]),
    "disk_management": ("diskmgmt.msc", "Disk Management", ["disk management", "управление дисками", "дискілер"]),
    "event_viewer": ("eventvwr.msc", "Event Viewer", ["event viewer", "просмотр событий", "журнал событий"]),
    "resource_monitor": ("resmon.exe", "Resource Monitor", ["resource monitor", "монитор ресурсов"]),
    "system_info": ("msinfo32.exe", "System Information",
                    ["system information", "msinfo", "сведения о системе", "жүйе туралы"]),
    "snipping_tool": ("ms-screenclip:", "Snipping Tool",
                      ["snipping tool", "screenshot tool", "ножницы", "скриншот", "скрин"]),
    "camera": ("microsoft.windows.camera:", "Camera", ["camera", "камера"]),
    "store": ("ms-windows-store:", "Microsoft Store", ["microsoft store", "store", "магазин", "дүкен"]),
    "clock": ("ms-clock:", "Clock", ["clock", "alarm", "часы", "будильник", "сағат", "оятқыш"]),
    "photos": ("ms-photos:", "Photos", ["photos", "фотографии", "фото", "суреттер қолданбасы"]),
    "osk": ("osk.exe", "On-Screen Keyboard", ["on screen keyboard", "экранная клавиатура", "экрандық пернетақта"]),
    "magnifier": ("magnify.exe", "Magnifier", ["magnifier", "лупа", "үлкейткіш"]),
    "character_map": ("charmap.exe", "Character Map", ["character map", "таблица символов"]),
}

SITES = {
    "youtube": "https://www.youtube.com", "google": "https://www.google.com", "gmail": "https://mail.google.com",
    "github": "https://github.com", "chatgpt": "https://chatgpt.com", "claude": "https://claude.ai",
    "gemini": "https://gemini.google.com", "translate": "https://translate.google.com",
    "maps": "https://maps.google.com", "drive": "https://drive.google.com", "instagram": "https://www.instagram.com",
    "telegram web": "https://web.telegram.org", "whatsapp web": "https://web.whatsapp.com",
    "wikipedia": "https://www.wikipedia.org", "stackoverflow": "https://stackoverflow.com",
    "netflix": "https://www.netflix.com", "spotify web": "https://open.spotify.com",
}

# Spoken / transliterated names for common apps found in the Start menu.
APP_ALIASES = {
    "visual studio code": ["vs code", "vscode", "code", "visual code", "вс код", "вскод", "вижуал студио код",
                           "визуал студио код", "вижуал код", "визуал код", "студио код"],
    "google chrome": ["chrome", "хром", "гугл хром"],
    "microsoft edge": ["edge", "эдж", "браузер edge"],
    "mozilla firefox": ["firefox", "файрфокс"],
    "opera gx": ["opera gx", "опера gx", "опера"],
    "telegram": ["телеграм", "telegram desktop"],
    "word": ["word", "ворд", "microsoft word"],
    "excel": ["excel", "эксель", "ексель"],
    "powerpoint": ["powerpoint", "пауэрпоинт", "презентация"],
    "blender": ["блендер"],
    "spotify": ["спотифай"],
    "discord": ["дискорд"],
    "steam": ["стим"],
    "cursor": ["курсор"],
    "capcut": ["капкат"],
    "android studio": ["андроид студио"],
    "matlab": ["матлаб"],
}


def norm(text: str) -> str:
    text = str(text).lower().replace("ё", "е")
    text = re.sub(r"[^\w\s\-\+\.#]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


class AppIndex:
    def __init__(self, root: Path):
        self.cache = root / "data" / "apps_index.json"
        self.apps: list[dict] = []   # {"name", "appid"}
        self.scanned_at = 0.0
        self.lock = threading.Lock()
        self._load_cache()

    # ---------- scanning ----------
    def _load_cache(self):
        try:
            data = json.loads(self.cache.read_text(encoding="utf-8"))
            self.apps = data.get("apps", [])
            self.scanned_at = float(data.get("time", 0))
        except (OSError, ValueError):
            pass

    def scan(self) -> int:
        """Ask Windows which apps are installed (hidden PowerShell, ~1-3 s)."""
        if os.name != "nt":
            return 0
        script = ("[Console]::OutputEncoding=[Text.Encoding]::UTF8;"
                  "Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress")
        try:
            out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
                                 capture_output=True, timeout=40, creationflags=NO_WINDOW)
            raw = out.stdout.decode("utf-8", "replace").strip()
            items = json.loads(raw) if raw else []
            if isinstance(items, dict):
                items = [items]
        except (OSError, ValueError, subprocess.TimeoutExpired):
            return len(self.apps)
        skip = re.compile(r"uninstall|удалить|readme|help|documentation|license|website|release notes", re.I)
        apps = []
        for item in items:
            name, appid = str(item.get("Name", "")).strip(), str(item.get("AppID", "")).strip()
            if name and appid and not skip.search(name) and not appid.lower().startswith("http"):
                apps.append({"name": name, "appid": appid})
        with self.lock:
            self.apps = sorted(apps, key=lambda a: a["name"].lower())
            self.scanned_at = time.time()
        try:
            self.cache.parent.mkdir(parents=True, exist_ok=True)
            self.cache.write_text(json.dumps({"time": self.scanned_at, "apps": self.apps}, ensure_ascii=False),
                                  encoding="utf-8")
        except OSError:
            pass
        return len(self.apps)

    def ensure_fresh(self, max_age=6 * 3600):
        if not self.apps or time.time() - self.scanned_at > max_age:
            self.scan()

    def names(self, limit=400):
        return [a["name"] for a in self.apps[:limit]]

    def summary(self):
        return {"installed": len(self.apps), "system": len(SYSTEM_TARGETS), "sites": len(SITES),
                "scanned_at": self.scanned_at, "apps": self.names(500),
                "system_targets": [v[1] for v in SYSTEM_TARGETS.values()]}

    # ---------- resolving ----------
    def resolve(self, query: str):
        """Best launchable match for a spoken name, or None. Returns dict with kind/name/command/score."""
        q = norm(query)
        q = re.sub(r"^(the|app|application|program|приложение|программу|программа|бағдарлама|қосымша)\s+", "", q)
        q = re.sub(r"\s+(app|application|программу|бағдарламасын|қосымшасын|ашып бер|аш)$", "", q)
        if not q:
            return None
        candidates = []  # (score, kind, name, command)
        for key, (cmd, label, aliases) in SYSTEM_TARGETS.items():
            for alias in [label] + aliases:
                candidates.append((self._score(q, norm(alias)), "system", label, cmd))
        alias_to_app = {}
        for canonical, aliases in APP_ALIASES.items():
            for alias in aliases:
                alias_to_app[norm(alias)] = canonical
        for app in self.apps:
            name = norm(app["name"])
            score = self._score(q, name)
            for alias, canonical in alias_to_app.items():
                if canonical in name:
                    score = max(score, self._score(q, alias) - 0.02)
            candidates.append((score, "app", app["name"], app["appid"]))
        for site, url in SITES.items():
            candidates.append((self._score(q, site) - 0.05, "site", site.title(), url))
        if not candidates:
            return None
        best = max(candidates, key=lambda c: c[0])
        if best[0] < 0.62:
            return None
        return {"kind": best[1], "name": best[2], "command": best[3], "score": round(best[0], 2)}

    @staticmethod
    def _score(q: str, name: str) -> float:
        if not name:
            return 0.0
        if q == name:
            return 1.0
        words = name.split()
        if q in words or (len(q) >= 3 and name.startswith(q + " ")):
            return 0.93
        if len(q) >= 4 and q in name:
            return 0.86 - min(0.1, (len(name) - len(q)) / 200)
        ratio = difflib.SequenceMatcher(None, q, name).ratio()
        qwords = set(q.split())
        overlap = len(qwords & set(words)) / max(1, len(qwords))
        return max(ratio, 0.55 + 0.35 * overlap if overlap else 0)


def launch(match: dict) -> str:
    kind, command = match["kind"], match["command"]
    if kind == "site":
        import webbrowser
        webbrowser.open(command)
        return f"Opened {match['name']} in the browser"
    if kind == "app":
        # Works for classic and Store apps: shell:AppsFolder\<AppUserModelID>
        subprocess.Popen(["explorer.exe", f"shell:AppsFolder\\{command}"], creationflags=NO_WINDOW)
        return f"Launched {match['name']}"
    if command.startswith(("ms-", "microsoft.")) or command.endswith(":"):
        os.startfile(command)
    elif command.endswith(".msc"):
        subprocess.Popen(["mmc.exe", command], creationflags=NO_WINDOW)
    elif command.startswith("explorer.exe "):
        subprocess.Popen(["explorer.exe", command.split(" ", 1)[1]], creationflags=NO_WINDOW)
    elif command in ("cmd.exe", "powershell.exe"):
        # The user explicitly asked for a visible console.
        subprocess.Popen(["cmd.exe", "/c", "start", "", command], creationflags=NO_WINDOW)
    else:
        subprocess.Popen([command], creationflags=NO_WINDOW)
    return f"Opened {match['name']}"
