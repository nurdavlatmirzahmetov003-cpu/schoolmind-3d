"""NOVA 2.0 features: autopilot, screen vision, image studio, live search, weather & briefing, quiz,
code builder, scenes & focus timer, translator. Each tool returns {"ok", ..., "card": {...}}; the card is shown
as an interactive block in the chat (it is not sent back to the model)."""
from __future__ import annotations

import base64
import json
import os
import re
import shutil
import subprocess
import tempfile
import sys
import time
import urllib.parse
import urllib.request
import uuid
from datetime import datetime
from pathlib import Path

from core import config
from core.gemini import CLIENT, GeminiError
from services import autopilot

LANG_NAMES = {"en": "English", "ru": "Russian", "kk": "Kazakh"}
NO_WINDOW = 0x08000000 if os.name == "nt" else 0

WEATHER_CODES = {0: ("☀️", "Clear"), 1: ("🌤️", "Mostly clear"), 2: ("⛅", "Partly cloudy"), 3: ("☁️", "Cloudy"),
                 45: ("🌫️", "Fog"), 48: ("🌫️", "Fog"), 51: ("🌦️", "Drizzle"), 53: ("🌦️", "Drizzle"),
                 55: ("🌧️", "Drizzle"), 61: ("🌦️", "Light rain"), 63: ("🌧️", "Rain"), 65: ("🌧️", "Heavy rain"),
                 66: ("🌧️", "Freezing rain"), 67: ("🌧️", "Freezing rain"), 71: ("🌨️", "Light snow"),
                 73: ("🌨️", "Snow"), 75: ("❄️", "Heavy snow"), 77: ("🌨️", "Snow grains"), 80: ("🌦️", "Showers"),
                 81: ("🌧️", "Showers"), 82: ("⛈️", "Heavy showers"), 85: ("🌨️", "Snow showers"),
                 86: ("❄️", "Snow showers"), 95: ("⛈️", "Thunderstorm"), 96: ("⛈️", "Thunderstorm"),
                 99: ("⛈️", "Thunderstorm")}

WEATHER_I18N = {
    "ru": {"Clear": "Ясно", "Mostly clear": "Малооблачно", "Partly cloudy": "Переменная облачность", "Cloudy": "Облачно",
           "Fog": "Туман", "Drizzle": "Морось", "Light rain": "Небольшой дождь", "Rain": "Дождь",
           "Heavy rain": "Ливень", "Freezing rain": "Ледяной дождь", "Light snow": "Небольшой снег", "Snow": "Снег",
           "Heavy snow": "Сильный снег", "Snow grains": "Снежная крупа", "Showers": "Ливни",
           "Heavy showers": "Сильные ливни", "Snow showers": "Снегопад", "Thunderstorm": "Гроза"},
    "kk": {"Clear": "Ашық", "Mostly clear": "Аздап бұлтты", "Partly cloudy": "Ауыспалы бұлтты", "Cloudy": "Бұлтты",
           "Fog": "Тұман", "Drizzle": "Себелеген жаңбыр", "Light rain": "Аздаған жаңбыр", "Rain": "Жаңбыр",
           "Heavy rain": "Нөсер", "Freezing rain": "Мұзды жаңбыр", "Light snow": "Аздаған қар", "Snow": "Қар",
           "Heavy snow": "Қалың қар", "Snow grains": "Қиыршық қар", "Showers": "Нөсерлі жаңбыр",
           "Heavy showers": "Қатты нөсер", "Snow showers": "Қар жауады", "Thunderstorm": "Найзағай"},
}

SCENES = {
    "study": {"emoji": "📚", "steps": [("web_search", {"query": "lofi study music", "engine": "youtube"}),
                                        ("focus_timer", {"minutes": 25, "label": "Study"})]},
    "coding": {"emoji": "💻", "steps": [("open_app", {"name": "Visual Studio Code"}),
                                         ("open_url", {"url": "https://github.com"}),
                                         ("focus_timer", {"minutes": 50, "label": "Deep work"})]},
    "presentation": {"emoji": "🎤", "steps": [("system_control", {"action": "brightness", "value": 100}),
                                               ("open_app", {"name": "PowerPoint"})]},
    "relax": {"emoji": "🌙", "steps": [("web_search", {"query": "relaxing ambient music", "engine": "youtube"}),
                                        ("system_control", {"action": "brightness", "value": 45})]},
    "gaming": {"emoji": "🎮", "steps": [("open_app", {"name": "Steam"}),
                                         ("media_control", {"action": "volume_up", "steps": 6})]},
    "morning": {"emoji": "☀️", "steps": [("daily_briefing", {}), ("open_app", {"name": "Outlook"})]},
}

FEATURE_DECLARATIONS = [
    {"name": "type_text",
     "description": "AUTOPILOT: type text into an app window (it is brought to the front first). Use after "
                    "open_app to write in Notepad/Word/VS Code, or to enter a calculation in Calculator "
                    "(digits and + - * / . ( ) followed by '='). Works with any language.",
     "parameters": {"type": "object", "properties": {
         "text": {"type": "string"}, "app": {"type": "string", "description": "window to type into, e.g. 'Calculator', 'Notepad'"},
         "press_enter": {"type": "boolean"}}, "required": ["text"]}},
    {"name": "press_keys",
     "description": "AUTOPILOT: press a key or shortcut in an app, e.g. 'enter', 'esc', 'ctrl+s', 'ctrl+n', 'alt+tab'.",
     "parameters": {"type": "object", "properties": {"keys": {"type": "string"}, "app": {"type": "string"}},
                    "required": ["keys"]}},
    {"name": "calculate",
     "description": "Exact math: + - * / ^ % sqrt sin cos tan (degrees) log ln factorial pi e. Always use it for "
                    "arithmetic so the answer is exact.",
     "parameters": {"type": "object", "properties": {"expression": {"type": "string"}}, "required": ["expression"]}},
    {"name": "look_at_screen",
     "description": "SCREEN VISION: take a screenshot of the user's screen and analyse it (explain an error, read "
                    "text, describe what is open, help with what they see).",
     "parameters": {"type": "object", "properties": {"question": {"type": "string"}}, "required": ["question"]}},
    {"name": "generate_image",
     "description": "IMAGE STUDIO: draw / generate a picture, logo, poster, sticker or illustration from a description.",
     "parameters": {"type": "object", "properties": {
         "prompt": {"type": "string", "description": "detailed English description of the image"},
         "style": {"type": "string"}}, "required": ["prompt"]}},
    {"name": "live_search",
     "description": "LIVE SEARCH: answer with fresh information from Google Search (news, prices, exchange rates, "
                    "events, sports, anything recent) with sources.",
     "parameters": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
    {"name": "get_weather",
     "description": "Weather now and a 5-day forecast for a city (default: the user's city).",
     "parameters": {"type": "object", "properties": {"city": {"type": "string"}}}},
    {"name": "daily_briefing",
     "description": "DAILY BRIEFING: date, weather, tasks, reminders and PC health in one card. Use for "
                    "'good morning', 'brief me', 'what's my day'.",
     "parameters": {"type": "object", "properties": {"city": {"type": "string"}}}},
    {"name": "make_quiz",
     "description": "QUIZ MASTER: create an interactive quiz on any topic for learning or exam practice.",
     "parameters": {"type": "object", "properties": {
         "topic": {"type": "string"}, "count": {"type": "integer", "description": "3-10, default 5"},
         "difficulty": {"type": "string", "enum": ["easy", "medium", "hard"]}}, "required": ["topic"]}},
    {"name": "create_code_project",
     "description": "CODE BUILDER: write a small working project (files with full code) into "
                    "Documents/NOVA Projects/<name> and open it in Visual Studio Code. Include a README.md.",
     "parameters": {"type": "object", "properties": {
         "name": {"type": "string"},
         "files": {"type": "array", "items": {"type": "object", "properties": {
             "path": {"type": "string", "description": "relative path, e.g. main.py or src/app.js"},
             "content": {"type": "string"}}, "required": ["path", "content"]}},
         "run_hint": {"type": "string", "description": "how to run it, one line"}},
         "required": ["name", "files"]}},
    {"name": "run_scene",
     "description": "SCENES: switch the PC into a mode with several actions at once: study, coding, "
                    "presentation, relax, gaming, morning.",
     "parameters": {"type": "object", "properties": {
         "scene": {"type": "string", "enum": list(SCENES)}}, "required": ["scene"]}},
    {"name": "focus_timer",
     "description": "FOCUS TIMER (Pomodoro): start a countdown timer shown in the chat; Nova announces the end.",
     "parameters": {"type": "object", "properties": {
         "minutes": {"type": "number"}, "label": {"type": "string"}}, "required": ["minutes"]}},
    {"name": "python_lab",
     "description": "PYTHON LAB: write a Python program that solves the user's task, save it, open it in VS Code, RUN it "
                    "and get the real output. Use for any 'solve in Python', 'write Python code for ...', loop/array/"
                    "string/math programming exercises. Write complete, clean code with short comments and print() of "
                    "the results (no input() unless you pass stdin). If the run fails, fix the code and call again. "
                    "action='examples' creates a folder of ready Python examples (loops, conditions, lists, functions, "
                    "strings, dicts, files, classes, recursion, sorting) and opens it in VS Code.",
     "parameters": {"type": "object", "properties": {
         "action": {"type": "string", "enum": ["run", "examples"], "description": "default run"},
         "title": {"type": "string", "description": "short file name, e.g. sum_of_digits"},
         "task": {"type": "string", "description": "the problem statement, in the user's language"},
         "code": {"type": "string", "description": "full Python 3 source code"},
         "stdin": {"type": "string", "description": "optional input lines for input()"}}}},
    {"name": "market_stats",
     "description": "MARKETS: live prices with a 7-30 day chart for exchange rates and crypto: usd_kzt, eur_kzt, "
                    "rub_kzt, cny_kzt, btc_usd, eth_usd, gold_usd. Use for 'dollar rate', 'bitcoin price', "
                    "'currency statistics'.",
     "parameters": {"type": "object", "properties": {
         "assets": {"type": "array", "items": {"type": "string"}, "description": "default ['usd_kzt','btc_usd']"},
         "days": {"type": "integer", "description": "7-30, default 7"}}}},
    {"name": "translate",
     "description": "TRANSLATOR: translate text into another language and show a card that can be read aloud "
                    "in that language.",
     "parameters": {"type": "object", "properties": {
         "text": {"type": "string"}, "target_language": {"type": "string", "description": "e.g. English, Kazakh, Russian, Chinese"}},
         "required": ["text", "target_language"]}},
]


def _get_json(url, timeout=12):
    req = urllib.request.Request(url, headers={"User-Agent": "NOVA-assistant/2.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def media_dir(root: Path) -> Path:
    d = root / "data" / "media"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _safe_name(name: str) -> str:
    name = re.sub(r"[^\w\- ]+", "", str(name), flags=re.U).strip().replace(" ", "_")
    return name[:60] or f"project_{datetime.now():%H%M%S}"


class FeatureTools:
    """Mixin for PCTools. Expects self.root, self.db, self.reminders, self.lang and self.run()."""

    lang = "en"

    # ---------- autopilot ----------
    def t_type_text(self, text, app=None, press_enter=False):
        if app and re.search(r"calc|кальк", app, re.I):
            # Scientific mode respects operator precedence and brackets; Esc clears the old value.
            autopilot.press_keys("alt+2", app)
            time.sleep(0.8)  # the mode switch animates; keys typed during it are lost
            autopilot.press_keys("esc", app)
            time.sleep(0.2)
            text = re.sub(r"\s+", "", str(text)).replace("×", "*").replace("÷", "/").replace(",", ".")
            text = text.rstrip("=") + "="
            press_enter = False
        return autopilot.type_text(text, app, bool(press_enter))

    def t_press_keys(self, keys, app=None):
        return autopilot.press_keys(keys, app)

    def t_calculate(self, expression):
        res = autopilot.calculate(expression)
        if res.get("ok"):
            res["card"] = {"type": "math", "expression": res["expression"], "result": res["result"]}
        return res

    # ---------- screen vision ----------
    def _screenshot_png(self) -> Path | None:
        file = media_dir(self.root) / f"screen_{uuid.uuid4().hex[:10]}.png"
        ps = ("Add-Type -AssemblyName System.Windows.Forms,System.Drawing;"
              "$b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds;"
              "$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height;"
              "$g=[System.Drawing.Graphics]::FromImage($bmp);$g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size);"
              f"$bmp.Save('{file}');")
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, timeout=20,
                       creationflags=NO_WINDOW)
        return file if file.exists() else None

    def t_look_at_screen(self, question):
        file = self._screenshot_png()
        if not file:
            return {"ok": False, "error": "Could not capture the screen"}
        prompt = (f"This is a screenshot of the user's Windows screen. The user asks: {question}\n"
                  f"Answer in {LANG_NAMES.get(self.lang, 'English')}. Be specific about what you see; if there is "
                  "an error message, explain it and how to fix it.")
        body = {"contents": [{"role": "user", "parts": [
            {"inlineData": {"mimeType": "image/png", "data": base64.b64encode(file.read_bytes()).decode()}},
            {"text": prompt}]}], "generationConfig": {"temperature": 0.3}}
        answer = CLIENT.text_of(CLIENT.generate("fast", body, timeout=90))
        return {"ok": True, "analysis": answer,
                "card": {"type": "screen", "image": f"/media/{file.name}", "question": question}}

    # ---------- image studio ----------
    def t_generate_image(self, prompt, style=""):
        full = prompt + (f". Style: {style}" if style else "") + ". High quality, detailed, beautiful composition."
        body = {"contents": [{"role": "user", "parts": [{"text": full}]}],
                "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]}}
        result = CLIENT.generate("image", body, timeout=120)
        parts = (result.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
        images = [p["inlineData"] for p in parts if "inlineData" in p]
        if not images:
            return {"ok": False, "error": CLIENT.text_of(result)[:300] or "The model returned no image"}
        ext = "png" if "png" in images[0].get("mimeType", "png") else "jpg"
        file = media_dir(self.root) / f"image_{datetime.now():%Y%m%d_%H%M%S}_{uuid.uuid4().hex[:6]}.{ext}"
        file.write_bytes(base64.b64decode(images[0]["data"]))
        gallery = Path.home() / "Pictures" / "NOVA"
        try:
            gallery.mkdir(parents=True, exist_ok=True)
            shutil.copy2(file, gallery / file.name)
        except OSError:
            pass
        return {"ok": True, "result": f"Image created and saved to Pictures/NOVA/{file.name}",
                "card": {"type": "image", "url": f"/media/{file.name}", "prompt": prompt, "model": result.get("_model")}}

    # ---------- live search ----------
    def t_live_search(self, query):
        body = {"contents": [{"role": "user", "parts": [{"text": query}]}],
                "systemInstruction": {"parts": [{"text":
                    f"Answer with current facts from Google Search in {LANG_NAMES.get(self.lang, 'English')}. "
                    f"Today is {datetime.now():%d %B %Y}. Be concise and precise; give numbers and dates."}]},
                "tools": [{"googleSearch": {}}], "generationConfig": {"temperature": 0.2}}
        result = CLIENT.generate("fast", body, timeout=90)
        cand = (result.get("candidates") or [{}])[0]
        meta = cand.get("groundingMetadata") or {}
        sources, seen = [], set()
        for chunk in meta.get("groundingChunks", []):
            web = chunk.get("web") or {}
            title = web.get("title") or web.get("domain") or "source"
            if web.get("uri") and title not in seen:
                seen.add(title)
                sources.append({"title": title, "url": web["uri"]})
        answer = CLIENT.text_of(result)
        return {"ok": True, "answer": answer,
                "card": {"type": "sources", "query": query, "sources": sources[:6],
                         "searches": meta.get("webSearchQueries", [])[:3],
                         "links": [{"title": "Google", "icon": "🔎", "url": "https://www.google.com/search?q=" + self._q(query)},
                                   {"title": "Google News", "icon": "📰", "url": "https://news.google.com/search?q=" + self._q(query)}]}}

    # ---------- "view on the web" links: the same data on well-known real websites ----------
    @staticmethod
    def _q(text):
        return urllib.parse.quote_plus(str(text))

    def weather_links(self, city, lat, lon):
        word = {"kk": "ауа райы", "ru": "погода"}.get(self.lang, "weather")
        return [
            {"title": "Yandex Погода", "icon": "🌤️", "url": f"https://yandex.kz/pogoda/?lat={lat}&lon={lon}"},
            {"title": "Gismeteo", "icon": "🌡️", "url": f"https://www.gismeteo.kz/search/{urllib.parse.quote(city)}/"},
            {"title": "Windy", "icon": "🌬️", "url": f"https://www.windy.com/{lat:.3f}/{lon:.3f}?{lat:.3f},{lon:.3f},10"},
            {"title": "Google", "icon": "🔎", "url": f"https://www.google.com/search?q={self._q(word + ' ' + city)}"},
        ]

    MARKET_LINKS = {
        "usd_kzt": [("Нацбанк РК", "🏦", "https://nationalbank.kz/ru/exchangerates/ezhednevnye-oficialnye-rynochnye-kursy-valyut"),
                    ("Kurs.kz", "💱", "https://kurs.kz/"),
                    ("Google Finance", "📊", "https://www.google.com/finance/quote/USD-KZT")],
        "eur_kzt": [("Нацбанк РК", "🏦", "https://nationalbank.kz/ru/exchangerates/ezhednevnye-oficialnye-rynochnye-kursy-valyut"),
                    ("Google Finance", "📊", "https://www.google.com/finance/quote/EUR-KZT")],
        "rub_kzt": [("Kurs.kz", "💱", "https://kurs.kz/"), ("Google Finance", "📊", "https://www.google.com/finance/quote/RUB-KZT")],
        "cny_kzt": [("Google Finance", "📊", "https://www.google.com/finance/quote/CNY-KZT")],
        "btc_usd": [("CoinMarketCap", "🪙", "https://coinmarketcap.com/currencies/bitcoin/"),
                    ("TradingView", "📈", "https://www.tradingview.com/symbols/BTCUSD/"),
                    ("Binance", "🟡", "https://www.binance.com/en/price/bitcoin")],
        "eth_usd": [("CoinMarketCap", "🪙", "https://coinmarketcap.com/currencies/ethereum/"),
                    ("TradingView", "📈", "https://www.tradingview.com/symbols/ETHUSD/")],
        "gold_usd": [("TradingView", "📈", "https://www.tradingview.com/symbols/XAUUSD/"),
                     ("Google Finance", "📊", "https://www.google.com/finance/quote/GCW00:COMEX")],
    }

    # ---------- weather & briefing ----------
    def _weather(self, city):
        city = (city or config.get("NOVA_CITY") or "Almaty").strip()
        lang = {"kk": "ru", "ru": "ru"}.get(self.lang, "en")
        geo = _get_json("https://geocoding-api.open-meteo.com/v1/search?count=1&language=" + lang +
                        "&name=" + urllib.parse.quote(city))
        if not geo.get("results"):
            raise ValueError(f"City '{city}' not found")
        g = geo["results"][0]
        data = _get_json(
            "https://api.open-meteo.com/v1/forecast?latitude={}&longitude={}&timezone=auto&forecast_days=5"
            "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day"
            "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
            .format(g["latitude"], g["longitude"]))
        cur = data["current"]
        tr = WEATHER_I18N.get(self.lang, {})
        emoji, text = WEATHER_CODES.get(cur["weather_code"], ("🌡️", "—"))
        text = tr.get(text, text)
        days = []
        d = data["daily"]
        for i, day in enumerate(d["time"]):
            e, txt = WEATHER_CODES.get(d["weather_code"][i], ("🌡️", ""))
            txt = tr.get(txt, txt)
            days.append({"date": day, "emoji": e, "text": txt, "max": round(d["temperature_2m_max"][i]),
                         "min": round(d["temperature_2m_min"][i]),
                         "rain": d.get("precipitation_probability_max", [None] * 5)[i]})
        return {"type": "weather", "city": g.get("name", city), "country": g.get("country", ""),
                "temp": round(cur["temperature_2m"]), "feels": round(cur["apparent_temperature"]),
                "humidity": cur["relative_humidity_2m"], "wind": round(cur["wind_speed_10m"]),
                "emoji": emoji, "text": text, "day": bool(cur.get("is_day", 1)), "days": days,
                "links": self.weather_links(g.get("name", city), g["latitude"], g["longitude"])}

    def t_get_weather(self, city=""):
        card = self._weather(city)
        return {"ok": True, "weather": {k: v for k, v in card.items() if k not in ("type", "links")}, "card": card}

    def t_daily_briefing(self, city=""):
        from services.telemetry import system_snapshot
        try:
            weather = self._weather(city)
        except Exception as err:
            weather = {"error": str(err)}
        snap = system_snapshot()
        tasks = self.db.tasks()[:6]
        reminders = self.db.reminders()[:5]
        card = {"type": "briefing", "date": datetime.now().strftime("%Y-%m-%d"), "time": datetime.now().strftime("%H:%M"),
                "weather": weather, "tasks": [t["title"] for t in tasks], "task_count": len(self.db.tasks()),
                "reminders": [{"title": r["title"], "due": r["due"]} for r in reminders],
                "pc": {"cpu": snap.get("cpu"), "ram": snap.get("ram"), "disk": snap.get("disk"),
                       "battery": snap.get("battery"), "plugged": snap.get("plugged")}}
        return {"ok": True, "briefing": card, "card": card}

    # ---------- quiz ----------
    def t_make_quiz(self, topic, count=5, difficulty="medium"):
        count = max(3, min(10, int(count or 5)))
        prompt = (f"Create a {difficulty} multiple-choice quiz about: {topic}. {count} questions, in "
                  f"{LANG_NAMES.get(self.lang, 'English')}. Each has 4 options and exactly one correct answer. "
                  'Return JSON {"title": str, "questions": [{"q": str, "options": [str,str,str,str], '
                  '"answer": index 0-3, "explain": short str}]}')
        raw = CLIENT.simple(prompt, kind="fast", json_mode=True, timeout=90)
        data = json.loads(re.sub(r"^```(?:json)?|```$", "", raw.strip()))
        qs = [q for q in data.get("questions", []) if len(q.get("options", [])) == 4 and 0 <= int(q.get("answer", -1)) <= 3]
        if not qs:
            return {"ok": False, "error": "Quiz generation failed"}
        card = {"type": "quiz", "title": data.get("title") or topic, "topic": topic, "difficulty": difficulty,
                "questions": qs[:count]}
        return {"ok": True, "result": f"Quiz ready: {len(qs)} questions", "card": card}

    # ---------- code builder ----------
    def t_create_code_project(self, name, files, run_hint=""):
        base = Path.home() / "Documents" / "NOVA Projects"
        folder = base / _safe_name(name)
        if folder.exists():
            folder = base / f"{_safe_name(name)}_{datetime.now():%H%M%S}"
        written = []
        for f in list(files or [])[:30]:
            rel = str(f.get("path", "")).replace("\\", "/").lstrip("/")
            if not rel or ".." in rel.split("/") or re.match(r"^[a-zA-Z]:", rel):
                continue
            target = (folder / rel).resolve()
            if folder.resolve() not in target.parents:
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(str(f.get("content", "")), encoding="utf-8")
            written.append(rel)
        if not written:
            return {"ok": False, "error": "No valid files"}
        opened = False
        code = shutil.which("code")
        if code:
            subprocess.Popen(["cmd", "/c", code, str(folder)], creationflags=NO_WINDOW)
            opened = True
        else:
            res = self.run("open_app", {"name": "Visual Studio Code"})
            opened = bool(res.get("ok"))
            os.startfile(str(folder))
        return {"ok": True, "result": f"Project created in {folder}", "opened_in_vscode": opened,
                "card": {"type": "project", "name": folder.name, "path": str(folder), "files": written,
                         "run_hint": run_hint}}

    # ---------- python lab ----------
    def _vscode(self, folder, file=None):
        if config.CLOUD:
            return False
        code = shutil.which("code")
        if code:
            args = ["cmd", "/c", code, "-r", str(folder)] + (["-g", str(file)] if file else [])
            subprocess.Popen(args, creationflags=NO_WINDOW)
            return True
        res = self.run("open_app", {"name": "Visual Studio Code"})
        os.startfile(str(file or folder))
        return bool(res.get("ok"))

    def t_python_lab(self, action="run", title="", task="", code="", stdin=""):
        lab = Path.home() / "Documents" / "NOVA Projects" / "Python Lab"
        lab.mkdir(parents=True, exist_ok=True)
        if action == "examples":
            folder = lab / "examples"
            folder.mkdir(exist_ok=True)
            for name, body in PY_EXAMPLES.items():
                (folder / name).write_text(body, encoding="utf-8")
            self._vscode(folder, folder / next(iter(PY_EXAMPLES)))
            return {"ok": True, "result": f"{len(PY_EXAMPLES)} Python examples saved to {folder} and opened in VS Code",
                    "card": {"type": "project", "name": "Python examples", "path": str(folder),
                             "files": list(PY_EXAMPLES), "run_hint": "python 01_loops.py"}}
        code = str(code or "").strip()
        if not code:
            return {"ok": False, "error": "code is empty"}
        name = _safe_name(title or "solution").lower().replace(" ", "_")[:40] or "solution"
        file = lab / f"{datetime.now():%m%d_%H%M%S}_{name}.py"
        header = f'"""{str(task).strip()[:600]}\n\nWritten and run by NOVA · {datetime.now():%Y-%m-%d %H:%M}"""\n\n' if task else ""
        file.write_text(header + code + "\n", encoding="utf-8")
        opened = self._vscode(lab, file)
        exe = Path(sys.executable)
        if exe.name.lower() == "pythonw.exe":
            exe = exe.with_name("python.exe")
        started = time.time()
        try:
            proc = subprocess.run([str(exe), "-X", "utf8", str(file)], input=str(stdin or ""), capture_output=True,
                                  text=True, encoding="utf-8", errors="replace", timeout=20, cwd=str(lab),
                                  creationflags=NO_WINDOW, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
            out, err, rc = proc.stdout, proc.stderr, proc.returncode
        except subprocess.TimeoutExpired as exc:
            out, err, rc = (exc.stdout or "") if isinstance(exc.stdout, str) else "", "Timeout: the program ran longer than 20 s", -1
        ms = int((time.time() - started) * 1000)
        out, err = out[-6000:], err[-3000:]
        return {"ok": rc == 0, "file": str(file), "output": out[-3000:], "error": err[-1500:] if rc else "",
                "result": "Program ran successfully" if rc == 0 else "Program failed: fix the code and run again",
                "opened_in_vscode": opened,
                "card": {"type": "code", "title": name, "task": str(task)[:400], "path": str(file), "code": code[:12000],
                         "output": out, "error": err if rc else "", "ok": rc == 0, "ms": ms}}

    # ---------- scenes & timer ----------
    def t_run_scene(self, scene):
        spec = SCENES.get(str(scene).lower())
        if not spec:
            return {"ok": False, "error": f"Unknown scene. Available: {', '.join(SCENES)}"}
        steps, cards = [], []
        for tool, args in spec["steps"]:
            res = self.run(tool, args)
            steps.append({"tool": tool, "label": args.get("name") or args.get("query") or args.get("label") or
                          args.get("action") or args.get("url") or tool, "ok": bool(res.get("ok"))})
            if res.get("card"):
                cards.append(res["card"])
        return {"ok": True, "result": f"Scene {scene} is on",
                "card": {"type": "scene", "scene": scene, "emoji": spec["emoji"], "steps": steps},
                "extra_cards": cards}

    def t_focus_timer(self, minutes, label="Focus"):
        minutes = max(0.25, min(240.0, float(minutes)))
        ends = time.time() + minutes * 60
        return {"ok": True, "result": f"{label} timer for {minutes:g} min",
                "card": {"type": "timer", "minutes": minutes, "label": label or "Focus", "ends_at": int(ends * 1000)}}

    # ---------- markets ----------
    MARKET = {"usd_kzt": ("💵", "USD → KZT", lambda u: u["kzt"], "₸"),
              "eur_kzt": ("💶", "EUR → KZT", lambda u: u["kzt"] / u["eur"], "₸"),
              "rub_kzt": ("🇷🇺", "RUB → KZT", lambda u: u["kzt"] / u["rub"], "₸"),
              "cny_kzt": ("💴", "CNY → KZT", lambda u: u["kzt"] / u["cny"], "₸"),
              "btc_usd": ("₿", "Bitcoin", lambda u: 1 / u["btc"], "$"),
              "eth_usd": ("◆", "Ethereum", lambda u: 1 / u["eth"], "$"),
              "gold_usd": ("🥇", "Gold (oz)", lambda u: 1 / u["xau"], "$")}

    def t_market_stats(self, assets=None, days=7):
        from concurrent.futures import ThreadPoolExecutor
        from datetime import timedelta
        days = max(5, min(30, int(days or 7)))
        assets = [a.lower() for a in (assets or ["usd_kzt", "btc_usd"]) if a.lower() in self.MARKET][:4] or ["usd_kzt", "btc_usd"]
        base = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{}/v1/currencies/usd.json"
        dates = [(datetime.now() - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days, 0, -1)] + ["latest"]

        def fetch(d):
            try:
                data = _get_json(base.format(d), timeout=10)
                return data["date"], data["usd"]
            except Exception:
                return None

        with ThreadPoolExecutor(8) as pool:
            rows = [r for r in pool.map(fetch, dates) if r]
        series = {}
        for date, usd in rows:
            series[date] = usd
        dates_ok = sorted(series)
        if not dates_ok:
            return {"ok": False, "error": "Market data is not available right now"}
        items = []
        for a in assets:
            emoji, label, fn, unit = self.MARKET[a]
            pts = []
            for d in dates_ok:
                try:
                    pts.append([d, round(fn(series[d]), 4)])
                except (KeyError, ZeroDivisionError):
                    pass
            if not pts:
                continue
            first, last = pts[0][1], pts[-1][1]
            items.append({"id": a, "emoji": emoji, "label": label, "unit": unit, "value": last,
                          "change": round((last - first) / first * 100, 2) if first else 0,
                          "min": min(p[1] for p in pts), "max": max(p[1] for p in pts), "points": pts})
        summary = {i["label"]: {"now": i["value"], "change_%": i["change"], "min": i["min"], "max": i["max"]} for i in items}
        return {"ok": True, "date": dates_ok[-1], "markets": summary,
                "card": {"type": "market", "days": days, "date": dates_ok[-1], "items": items,
                         "links": [{"title": f"{t} · {i['label']}" if len(items) > 1 else t, "icon": ic, "url": u}
                                   for i in items for (t, ic, u) in self.MARKET_LINKS.get(i["id"], [])][:7]}}

    # ---------- translator ----------
    def t_translate(self, text, target_language):
        prompt = (f"Translate into {target_language}. Return JSON {{\"translation\": str, \"source_language\": str, "
                  f"\"transliteration\": str (Latin reading if the target script is not Latin, else empty)}}.\n\n{text}")
        raw = CLIENT.simple(prompt, kind="fast", json_mode=True, timeout=60)
        data = json.loads(re.sub(r"^```(?:json)?|```$", "", raw.strip()))
        card = {"type": "translate", "source": text, "target": target_language,
                "translation": data.get("translation", ""), "source_language": data.get("source_language", ""),
                "transliteration": data.get("transliteration", "")}
        return {"ok": True, "translation": card["translation"], "card": card}


# ---------- documents (attachments sent with a chat message) ----------
TEXT_TYPES = (".txt", ".md", ".csv", ".json", ".py", ".js", ".html", ".css", ".xml", ".log", ".ts", ".java", ".c", ".cpp")
INLINE_TYPES = {"application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif", "image/heic"}


def attachment_parts(attachments) -> tuple[list, list]:
    """Turn uploaded files into Gemini parts. Returns (parts, names)."""
    parts, names = [], []
    for att in list(attachments or [])[:5]:
        name = str(att.get("name", "file"))[:120]
        mime = str(att.get("mime", "")).lower()
        try:
            data = base64.b64decode(att.get("data", ""))
        except Exception:
            continue
        if not data or len(data) > 18 * 1024 * 1024:
            continue
        low = name.lower()
        if mime in INLINE_TYPES or low.endswith((".pdf", ".png", ".jpg", ".jpeg", ".webp")):
            if not mime or mime == "application/octet-stream":
                mime = "application/pdf" if low.endswith(".pdf") else "image/png"
            parts.append({"inlineData": {"mimeType": mime, "data": base64.b64encode(data).decode()}})
        elif low.endswith(".docx"):
            parts.append({"text": f"[File {name}]\n" + _docx_text(data)[:60000]})
        elif low.endswith(TEXT_TYPES) or mime.startswith("text/"):
            parts.append({"text": f"[File {name}]\n" + data.decode("utf-8", "replace")[:60000]})
        else:
            continue
        names.append(name)
    return parts, names


def _docx_text(data: bytes) -> str:
    import io
    import zipfile
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            xml = z.read("word/document.xml").decode("utf-8", "replace")
        xml = re.sub(r"</w:p>", "\n", xml)
        return re.sub(r"<[^>]+>", "", xml)
    except Exception:
        return "(could not read this .docx)"


PY_EXAMPLES = {
    "01_loops.py": """# 01 · Циклдар / Loops / Циклы
# for: 1-ден 10-ға дейінгі сандардың квадраттары
for i in range(1, 11):
    print(f"{i}^2 = {i * i}")

# while: санның цифрларының қосындысы
n = 987654
total = 0
while n > 0:
    total += n % 10
    n //= 10
print("Цифрлар қосындысы:", total)

# break / continue: 1..30 ішіндегі 3-ке еселі сандар, 25-тен кейін тоқтау
for x in range(1, 31):
    if x > 25:
        break
    if x % 3:
        continue
    print(x, end=" ")
print()
""",
    "02_conditions.py": """# 02 · Шарттар / Conditions / Условия
score = 87
if score >= 90:
    grade = "A"
elif score >= 75:
    grade = "B"
elif score >= 60:
    grade = "C"
else:
    grade = "F"
print("Баға:", grade)

year = 2024
leap = year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)
print(year, "кібісе жыл" if leap else "кібісе жыл емес")
""",
    "03_lists.py": """# 03 · Тізімдер / Lists / Списки
nums = [5, 12, 7, 3, 19, 8, 12]
print("Максимум:", max(nums), "Минимум:", min(nums))
print("Орташа:", sum(nums) / len(nums))
print("Сұрыпталған:", sorted(nums))
print("Жұп сандар:", [n for n in nums if n % 2 == 0])
print("Қайталанбайтын:", sorted(set(nums)))
nums.append(100)
nums.remove(3)
print("Өзгертілген:", nums)
""",
    "04_functions.py": """# 04 · Функциялар / Functions / Функции
def factorial(n: int) -> int:
    result = 1
    for i in range(2, n + 1):
        result *= i
    return result

def is_prime(n: int) -> bool:
    if n < 2:
        return False
    return all(n % d for d in range(2, int(n ** 0.5) + 1))

print("10! =", factorial(10))
print("1..50 жай сандар:", [n for n in range(1, 51) if is_prime(n)])
""",
    "05_strings.py": """# 05 · Жолдар / Strings / Строки
text = "Nova — ақылды көмекші. Nova Python-ды біледі!"
print(text.upper())
print("Ұзындығы:", len(text))
print("'Nova' саны:", text.count("Nova"))
print("Сөздер:", text.split())
word = "қазақ"
print(word, "палиндром" if word == word[::-1] else "палиндром емес")
print("Кері:", text[::-1])
""",
    "06_dicts.py": """# 06 · Сөздіктер / Dictionaries / Словари
text = "алма алмұрт алма жүзім алма алмұрт"
counts = {}
for w in text.split():
    counts[w] = counts.get(w, 0) + 1
print(counts)
for word, c in sorted(counts.items(), key=lambda kv: -kv[1]):
    print(f"{word:8} {'█' * c} {c}")
""",
    "07_files.py": """# 07 · Файлдар / Files / Файлы
from pathlib import Path
path = Path("demo_notes.txt")
path.write_text("1-жол\\n2-жол\\n3-жол\\n", encoding="utf-8")
lines = path.read_text(encoding="utf-8").splitlines()
print("Жолдар саны:", len(lines))
for i, line in enumerate(lines, 1):
    print(i, line)
""",
    "08_classes.py": """# 08 · Кластар / Classes / Классы
class Student:
    def __init__(self, name, grades):
        self.name = name
        self.grades = grades

    def average(self):
        return sum(self.grades) / len(self.grades)

    def __str__(self):
        return f"{self.name}: орташа {self.average():.1f}"

group = [Student("Айгерім", [90, 85, 97]), Student("Нұрлан", [70, 88, 79]), Student("Дана", [100, 95, 98])]
for s in sorted(group, key=Student.average, reverse=True):
    print(s)
""",
    "09_recursion.py": """# 09 · Рекурсия / Recursion / Рекурсия
def fib(n, memo={}):
    if n < 2:
        return n
    if n not in memo:
        memo[n] = fib(n - 1) + fib(n - 2)
    return memo[n]

def hanoi(n, a="A", b="B", c="C"):
    if n == 0:
        return 0
    return hanoi(n - 1, a, c, b) + 1 + hanoi(n - 1, c, b, a)

print("Фибоначчи:", [fib(i) for i in range(15)])
print("Ханой мұнарасы (8 диск) қадамдары:", hanoi(8))
""",
    "10_sorting.py": """# 10 · Сұрыптау алгоритмдері / Sorting / Сортировка
def bubble_sort(a):
    a = a[:]
    for i in range(len(a)):
        for j in range(len(a) - 1 - i):
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
    return a

def binary_search(a, x):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == x:
            return mid
        lo, hi = (mid + 1, hi) if a[mid] < x else (lo, mid - 1)
    return -1

data = [42, 7, 19, 3, 88, 25, 61]
s = bubble_sort(data)
print("Сұрыпталды:", s)
print("25 индексі:", binary_search(s, 25))
""",
}
