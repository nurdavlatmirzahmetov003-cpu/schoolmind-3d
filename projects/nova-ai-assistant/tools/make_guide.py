"""Builds docs/NOVA_Guide.pdf: install guide + every command and feature in Kazakh, Russian and English.

Run:  .venv\\Scripts\\python.exe tools\\make_guide.py
The HTML is printed to PDF by Microsoft Edge (headless), so Kazakh letters and emoji render correctly.
"""
from __future__ import annotations

import html
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
IMG = DOCS / "img"

# ---------------------------------------------------------------- commands (EN | RU | KZ)
COMMANDS = [
    ("🚀 Apps & PC · Қолданбалар мен компьютер", [
        ("Open Visual Studio Code", "Открой Visual Studio Code", "Visual Studio Code-ты аш"),
        ("Open Task Manager", "Открой диспетчер задач", "Тапсырмалар диспетчерін аш"),
        ("Open This PC / Downloads", "Открой мой компьютер / Загрузки", "Менің компьютерімді / Жүктеулерді аш"),
        ("Open Settings / Calculator / Notepad", "Открой параметры / калькулятор / блокнот", "Параметрлерді / калькуляторды / блокнотты аш"),
        ("Close Chrome", "Закрой Chrome", "Chrome-ды жап (растау сұрайды)"),
        ("Find my PDF files about Python", "Найди мои PDF о Python", "Python туралы PDF файлдарымды тап"),
        ("What are my PC specs?", "Какие характеристики у моего ПК?", "Компьютерімнің сипаттамасы қандай?"),
        ("Which apps are installed?", "Какие программы установлены?", "Қандай бағдарламалар орнатылған?"),
    ]),
    ("🎵 Media & system · Медиа және жүйе", [
        ("Turn the volume up / down / mute", "Громче / тише / выключи звук", "Дыбысты қатты / ақырын / өшір"),
        ("Pause the music / next track", "Пауза / следующий трек", "Музыканы тоқтат / келесі әуен"),
        ("Take a screenshot", "Сделай скриншот", "Скриншот жаса"),
        ("Lock the computer", "Заблокируй компьютер", "Компьютерді құлыпта"),
        ("Put the PC to sleep / restart", "Спящий режим / перезагрузка", "Ұйқы режимі / қайта қосу (растаумен)"),
    ]),
    ("🌐 Web · Интернет", [
        ("Open YouTube", "Открой YouTube", "YouTube-ты аш"),
        ("Search Google for AI news", "Найди в Google новости ИИ", "Google-дан ЖИ жаңалықтарын ізде"),
        ("Find lo-fi music on YouTube", "Найди lo-fi музыку на YouTube", "YouTube-тан lo-fi музыка тап"),
        ("Show Almaty on the map", "Покажи Алматы на карте", "Алматыны картадан көрсет"),
    ]),
    ("✅ Organiser · Органайзер", [
        ("Add a task: finish the report", "Добавь задачу: закончить отчёт", "Тапсырма қос: есепті аяқтау"),
        ("Remind me in 30 minutes to drink water", "Напомни через 30 минут выпить воды", "30 минуттан кейін су ішуді еске сал"),
        ("Remember that my exam is on Friday", "Запомни, что экзамен в пятницу", "Емтиханым жұмада екенін есте сақта"),
    ]),
    ("✨ Super-powers · Супер қабілеттер (NEW)", [
        ("What is on my screen right now?", "Что сейчас на моём экране?", "Қазір экранымда не тұр?"),
        ("Draw a snow leopard astronaut", "Нарисуй снежного барса-космонавта", "Ғарышкер барыс суретін сал"),
        ("What is the dollar rate today?", "Какой сегодня курс доллара?", "Бүгін доллар бағамы қанша?"),
        ("Show dollar and bitcoin statistics", "Покажи статистику доллара и биткоина", "Доллар мен биткоин статистикасын көрсет"),
        ("Show today's weather in Almaty", "Покажи погоду в Алматы", "Бүгінгі Алматы ауа райын көрсет"),
        ("Good morning Nova, brief me", "Доброе утро, Nova, дай брифинг", "Қайырлы таң, Nova, брифинг бер"),
        ("📎 + Summarize this document in 5 points", "📎 + Перескажи документ в 5 пунктах", "📎 + Құжатты 5 тармақпен айтып бер"),
        ("Open Calculator and solve (1250+750)*12/8", "Открой калькулятор и посчитай (1250+750)*12/8", "Калькуляторды ашып, (1250+750)*12/8 есепте"),
        ("Open Notepad and write a poem about Nova", "Открой блокнот и напиши стих про Nova", "Блокнотты ашып, Nova туралы өлең жаз"),
        ("Quiz me on space, 5 questions", "Сделай тест про космос на 5 вопросов", "Ғарыш туралы 5 сұрақтық тест жаса"),
        ("Create a Python snake game and open it in VS Code", "Создай игру змейка на Python и открой в VS Code", "Python-да жылан ойынын жасап, VS Code-та аш"),
        ("Solve in Python with a loop: numbers 1..100 divisible by 7 and their sum",
         "Реши на Python циклом: числа 1..100, кратные 7, и их сумму",
         "Python-да цикл арқылы: 1..100 ішіндегі 7-ге бөлінетін сандар мен қосындысы"),
        ("Open VS Code and write Python examples", "Открой VS Code и напиши примеры на Python", "VS Code-ты ашып, Python мысалдарын жазып қой"),
        ("Turn on study / coding / relax mode", "Включи режим учёбы / кода / отдыха", "Оқу / код / демалыс режимін қос"),
        ("Start a 25 minute focus timer", "Поставь фокус-таймер на 25 минут", "25 минуттық фокус-таймер қос"),
        ("Translate 'Welcome' into Japanese and say it", "Переведи «Добро пожаловать» на японский и озвучь", "«Қош келдіңіз» деп жапоншаға аударып, айт"),
        ("Tell me a joke", "Расскажи шутку", "Әзіл айтшы (Nova күледі 😂)"),
    ]),
]

FEATURES = [
    ("👁️", "Screen Vision", "Экранды көру", "Nova экранды суретке түсіріп, қатені түсіндіреді, мәтінді оқиды."),
    ("🎨", "Image Studio", "Сурет студиясы", "Сипаттама бойынша сурет салады; Pictures/NOVA ішіне сақталады."),
    ("🌐", "Live Search", "Тірі іздеу", "Google-дан жаңа ақпарат + дереккөз сілтемелері."),
    ("☀️", "Daily Briefing", "Күн брифингі", "Ауа райы, тапсырмалар, еске салғыштар және компьютер күйі."),
    ("📄", "Document Analyst", "Құжат талдаушы", "📎 арқылы PDF / сурет / DOCX тіркеп, сұрақ қоясыз."),
    ("🤖", "App Autopilot", "Қолданба автопилоты", "Бағдарламаны ашып, ішінде жұмыс істейді (калькулятор, блокнот)."),
    ("🧠", "Quiz Master", "Тест шебері", "Ұпайы мен түсіндірмесі бар интерактивті тест."),
    ("💻", "Code Builder", "Код құрастырушы", "Толық жоба жазып, VS Code-та ашады."),
    ("🎬", "Scenes & Focus", "Сахналар мен фокус", "Оқу/код/демалыс режимдері және Помодоро таймер."),
    ("🌍", "Voice Translator", "Дауысты аудармашы", "Кез келген тілге аударып, дауыстап айтады."),
    ("🐍", "Python Lab", "Python зертханасы", "Кодты жазады, VS Code-та ашады, іске қосып нәтижені көрсетеді."),
    ("📈", "Live Markets", "Тірі нарықтар", "Доллар, евро, биткоин, алтын графиктері + ресми сайттар."),
]

STEPS = {
    "kk": ("Басқа ноутбукта іске қосу (қадам-қадаммен)", [
        "<b>Python 3.12</b> орнатыңыз: python.org/downloads → орнату кезінде <b>“Add python.exe to PATH”</b> құсбелгісін қойыңыз.",
        "<b>NOVA.zip</b> файлын тінтуірдің оң жағымен басып → <b>“Извлечь всё / Extract all”</b>. Zip ішінен тікелей іске қоспаңыз!",
        "Ашылған <b>NOVA</b> папкасында <b>START NOVA.bat</b> файлын екі рет басыңыз.",
        "Алғашқы іске қосуда Nova өзі орта жасап, кітапханаларды орнатады (2–4 минут, интернет керек).",
        "Қара терезеде кілт сұрайды: <b>2</b> таңдап, өзіңіздің <b>Vertex AI / Gemini API кілтіңізді</b> қойыңыз (AQ… немесе AIza…). Кілт тек осы папкадағы <b>.env</b> файлына сақталады.",
        "Nova модельдерді өзі тексеріп таңдайды, содан кейін әдемі интро мен 3D Nova ашылады.",
        "Келесі жолы тек <b>START NOVA.bat</b> басасыз: орнату қайталанбайды.",
        "Микрофон: Windows → Параметрлер → Құпиялық → Микрофон → қолданбаларға рұқсат беріңіз.",
    ]),
    "ru": ("Запуск на другом ноутбуке (по шагам)", [
        "Установите <b>Python 3.12</b> с python.org и отметьте <b>“Add python.exe to PATH”</b>.",
        "Правый клик по <b>NOVA.zip</b> → <b>“Извлечь всё”</b>. Не запускайте из архива!",
        "В папке <b>NOVA</b> дважды щёлкните <b>START NOVA.bat</b>.",
        "Первый запуск сам создаст окружение и установит библиотеки (2–4 мин, нужен интернет).",
        "В окне настройки выберите <b>2</b> и вставьте свой <b>ключ Vertex AI / Gemini</b>. Ключ хранится только в файле <b>.env</b> в этой папке.",
        "Дальше просто запускайте <b>START NOVA.bat</b>.",
    ]),
    "en": ("Run it on another laptop (step by step)", [
        "Install <b>Python 3.12</b> from python.org and tick <b>“Add python.exe to PATH”</b>.",
        "Right-click <b>NOVA.zip</b> → <b>Extract all</b>. Do not run it from inside the zip.",
        "Open the <b>NOVA</b> folder and double-click <b>START NOVA.bat</b>.",
        "The first start creates the environment and installs the libraries (2–4 min, internet needed).",
        "In the setup window choose <b>2</b> and paste your own <b>Vertex AI / Gemini API key</b>. It is saved only in <b>.env</b> in that folder.",
        "Next time just double-click <b>START NOVA.bat</b>.",
    ]),
}

UI_MAP = [
    ("🏠", "Home · Басты бет", "3D Nova, «Talk to Nova», жылдам командалар, компьютер сипаттамасы, Live status, қолданбалар, соңғы әрекеттер."),
    ("🤖", "Nova (chat) · Чат", "Толық чат: мәтін, 🎤 микрофон, 📎 файл тіркеу, карточкалар (ауа райы, тест, код…), «Жаңа чат»."),
    ("✨", "Super-powers · Супер қабілеттер", "12 жаңа функция, «Байқап көру» батырмалары, жылдам сұрақтар және 🎬 Авто-демо."),
    ("📦", "Apps · Қолданбалар", "Компьютердегі барлық қолданба, іздеу және бір басумен ашу."),
    ("⚡", "Commands · Командалар", "Барлық команда санаттар бойынша (EN/RU/KZ), басқанда орындалады."),
    ("✅", "Tasks · Тапсырмалар", "Тапсырмалар мен еске салғыштар."),
    ("🧠", "Memory · Жад", "Nova есте сақтайтын жазбалар."),
    ("📈", "Activity · Әрекеттер", "Nova жасаған әрекеттер журналы, есепті экспорттау."),
    ("⚙️", "Settings · Баптаулар", "Тіл, Nova дауысы, автоматты дауыстау, түс, анимация, Vertex AI күйі, кілтті өзгерту."),
    ("💬", "Widget · Оң жақ чат", "Төменгі оң жақтағы Nova белгішесі: кез келген беттен чат ашылады."),
    ("⌨️", "Hotkeys · Пернелер", "<b>Ctrl+K</b> – команда палитрасы, <b>Ctrl+Space</b> – тыңдау, <b>Ctrl+Alt+N</b> – Nova-ны кез келген жерден шақыру."),
]


def img(name, caption):
    p = IMG / name
    if not p.exists():
        return ""
    return f'<figure><img src="{p.as_uri()}"/><figcaption>{html.escape(caption)}</figcaption></figure>'


def build_html():
    rows = []
    for title, items in COMMANDS:
        rows.append(f'<tr class="cat"><td colspan="3">{html.escape(title)}</td></tr>')
        for en, ru, kk in items:
            rows.append(f"<tr><td>{html.escape(en)}</td><td>{html.escape(ru)}</td><td>{html.escape(kk)}</td></tr>")
    steps = "".join(
        f'<section class="lang"><h3>{["🇰🇿 Қазақша", "🇷🇺 Русский", "🇬🇧 English"][i]} — {t}</h3><ol>' +
        "".join(f"<li>{s}</li>" for s in items) + "</ol></section>"
        for i, (t, items) in enumerate(STEPS.values()))
    feats = "".join(f'<div class="feat"><span>{e}</span><b>{en}</b><i>{kk}</i><p>{d}</p></div>' for e, en, kk, d in FEATURES)
    ui = "".join(f"<tr><td class='e'>{e}</td><td><b>{n}</b></td><td>{d}</td></tr>" for e, n, d in UI_MAP)
    return f"""<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><title>NOVA · Guide</title><style>
@page {{ size: A4; margin: 14mm 13mm; }}
body {{ font-family: 'Segoe UI', 'Segoe UI Emoji', sans-serif; color: #101828; font-size: 10.5pt; line-height: 1.45; }}
.cover {{ background: linear-gradient(135deg, #04070f, #1b1550 60%, #0b3a52); color: #eaf2ff; border-radius: 18px; padding: 34px 32px; margin-bottom: 18px; }}
.cover h1 {{ font-size: 34pt; margin: 0; letter-spacing: -.02em; }}
.cover h1 b {{ color: #3ee6ff; }}
.cover p {{ margin: 8px 0 0; color: #b8c7ea; font-size: 11.5pt; }}
.cover .tags span {{ display: inline-block; margin: 12px 6px 0 0; padding: 4px 10px; border-radius: 20px; background: rgba(62,230,255,.15); color: #7fefff; font-size: 9pt; font-weight: 700; }}
h2 {{ font-size: 16pt; margin: 22px 0 8px; padding-bottom: 5px; border-bottom: 3px solid #3ee6ff; page-break-after: avoid; }}
h3 {{ font-size: 12pt; margin: 12px 0 6px; color: #1b1550; }}
.lang {{ background: #f4f7ff; border-radius: 12px; padding: 4px 14px 8px; margin-bottom: 10px; page-break-inside: avoid; }}
ol li {{ margin: 3px 0; }}
table {{ width: 100%; border-collapse: collapse; font-size: 9.4pt; }}
th {{ background: #1b1550; color: #fff; text-align: left; padding: 6px 7px; }}
td {{ padding: 5px 7px; border-bottom: 1px solid #e3e8f4; vertical-align: top; }}
tr.cat td {{ background: #e6fbff; font-weight: 800; color: #0b3a52; padding-top: 8px; }}
tr {{ page-break-inside: avoid; }}
td.e {{ font-size: 15pt; width: 26px; }}
.grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }}
.feat {{ border: 1px solid #dfe6f5; border-radius: 12px; padding: 9px 11px; page-break-inside: avoid; }}
.feat span {{ font-size: 18pt; float: left; margin-right: 8px; }}
.feat b {{ display: block; }} .feat i {{ color: #5b4bd6; font-style: normal; font-weight: 700; font-size: 9pt; }}
.feat p {{ margin: 4px 0 0; color: #475467; font-size: 9.2pt; clear: both; }}
figure {{ margin: 8px 0 12px; page-break-inside: avoid; text-align: center; }}
figure img {{ max-width: 100%; max-height: 92mm; border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.18); }}
figcaption {{ font-size: 8.8pt; color: #667085; margin-top: 4px; }}
.two {{ display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }}
.note {{ background: #fff7e6; border-left: 4px solid #ffb020; padding: 8px 12px; border-radius: 8px; margin: 10px 0; }}
.pb {{ page-break-before: always; }}
</style></head><body>
<div class="cover"><h1>NOVA <b>2.0</b></h1>
<p>Жеке AI көмекші · Personal AI assistant · Персональный AI-ассистент<br>Gemini (Vertex AI) · дауыспен басқару · 3D Nova · EN / RU / KZ</p>
<div class="tags"><span>🎤 Voice</span><span>🤖 App Autopilot</span><span>🐍 Python Lab</span><span>📈 Markets</span><span>👁️ Screen Vision</span><span>😂 Emotions</span></div></div>
{img("09_nova_prime.jpg", "NOVA Prime: 3D голограмма-кейіпкер, эмоциялар, дауысқа жауап беретін платформа")}

<h2>1 · Орнату және іске қосу / Установка / Setup</h2>
{steps}
<div class="note">🔐 <b>Кілт қауіпсіздігі:</b> Бұл zip ішінде команданың ортақ кілті бар (<b>.env</b>) — оны тек сенімді адамдарға беріңіз, интернетке жарияламаңыз. Кілтті кейін өзгерту: Settings → «Vertex AI setup» немесе <b>setup_nova.bat</b>.</div>

<h2>2 · Nova-мен қалай сөйлесу керек / Как общаться / How to talk</h2>
<ol>
<li><b>Дауыспен:</b> «Talk to Nova» немесе 🎤 басыңыз (не <b>Ctrl+Space</b>). Сөйлеп жатқанда Nova <b>жасыл</b> түске боялады, эквалайзер даусыңызға қарай қозғалады; сосын <b>күлгін</b> болып ойланады және жауабын <b>дауыстап</b> айтады.</li>
<li><b>Жазып:</b> чатқа кез келген сұрақ не команда жазыңыз, Enter. Бірнеше әрекетті бір сөйлеммен айтуға болады: «Калькуляторды ашып, 25*48 есепте».</li>
<li><b>Тіл:</b> жоғарғы оң жақтағы <b>EN / RU / KZ</b> ауыстырғышы — Nova сол тілде түсінеді, жауап береді және сөйлейді.</li>
<li><b>Эмоциялар:</b> Nova әр жауапқа көңіл-күй көрсетеді: 😊 қуаныш, 😂 күлкі, 😮 таңдану, 🥺 мұң, 💖 жақсы көру, 😎 мақтаныш, 😉 көз қысу.</li>
<li><b>Қауіпсіздік:</b> қолданбаны жабу, компьютерді өшіру, файл өшіретін код сияқты әрекеттерді Nova алдымен <b>растау</b> сұрайды.</li>
</ol>
<div class="two">{img("08_speaking.png", "Сөйлеп тұр: эквалайзер дауысқа қарай")}{img("06_emotion_laugh.png", "Эмоция: күлкі 😂")}</div>

<h2 class="pb">3 · Барлық командалар / Все команды / All commands</h2>
<p>Командаларды кез келген тілде, өз сөзіңізбен айтуға болады — Nova мағынасын түсінеді. Төменде мысалдар.</p>
<table><tr><th>🇬🇧 English</th><th>🇷🇺 Русский</th><th>🇰🇿 Қазақша</th></tr>{"".join(rows)}</table>

<h2 class="pb">4 · Функциялар / Функции / Features</h2>
<div class="grid">{feats}</div>
{img("02_superpowers.jpg", "Super-powers беті: жылдам сұрақтар және Авто-демо")}
<div class="two">{img("03_markets.jpg", "Тірі нарықтар: USD→KZT, Bitcoin + «Интернеттен қарау» сілтемелері")}{img("04_weather.jpg", "Ауа райы карточкасы: 5 күндік болжам")}</div>
<div class="two">{img("10_python_lab.jpg", "Python зертханасы: код → VS Code → іске қосу → нәтиже")}{img("05_timer.jpg", "Фокус-таймер")}</div>

<h2 class="pb">5 · Не қайда орналасқан / Где что находится / Where things are</h2>
<table><tr><th></th><th>Бөлім / Section</th><th>Не бар / What is there</th></tr>{ui}</table>
{img("01_home.jpg", "Басты бет")}

<h2 class="pb">6 · Телефонда / На телефоне / On a phone</h2>
<p style="font-size:16pt;text-align:center;margin:10px 0"><b>🌐 https://cyberquestkz.com</b></p>
<ol>
<li><b>KZ:</b> телефонның браузерінде сілтемені ашып, <b>кіру кодын</b> енгізіңіз (жоба иесінен сұраңыз). Сұрақ жазыңыз немесе 🎤 басып сөйлеңіз — Nova дауыспен жауап береді.</li>
<li><b>RU:</b> откройте ссылку в браузере телефона и введите <b>код доступа</b> (у владельца проекта). Пишите или нажмите 🎤 и говорите.</li>
<li><b>EN:</b> open the link in the phone browser and enter the <b>access code</b> (ask the project owner). Type, or tap 🎤 and speak.</li>
</ol>
<div class="note">📱 Веб-нұсқада барлық сұрақтар, ауа райы, валюта, Python Lab, суреттер, тест, аударма, дауыс жұмыс істейді. Компьютердегі қолданбаларды ашу (Калькулятор, VS Code…) тек компьютердегі NOVA-да.</div>
{img("11_phone.jpg", "NOVA Web телефонда: басты бет және валюта карточкасы")}

<h2>7 · Ақаулар / Проблемы / Troubleshooting</h2>
<table><tr><th>Белгі</th><th>Шешімі</th></tr>
<tr><td>«Python was not found»</td><td>Python 3.12 орнатып, “Add to PATH” белгілеңіз; START NOVA.bat қайта басыңыз.</td></tr>
<tr><td>«Vertex AI · кілт керек»</td><td>setup_nova.bat іске қосып, 2-ні таңдап, кілтті қайта қойыңыз.</td></tr>
<tr><td>Микрофон естімейді</td><td>Windows микрофон рұқсатын тексеріңіз; Settings ішінде дауысты тексеріңіз.</td></tr>
<tr><td>Дауыс шықпайды</td><td>Settings → Nova дауысы → «Тексеру». Кілт жоқ болса, Windows дауысы қолданылады.</td></tr>
<tr><td>VS Code ашылмайды</td><td>VS Code орнатып, «Add to PATH» белгілеңіз (code командасы).</td></tr>
</table>
<p style="color:#98a2b3;font-size:8.5pt;margin-top:18px">NOVA 2.0 · Gemini 3.1 Pro / 3.8 Flash (Vertex AI) · three.js · Python · pywebview</p>
</body></html>"""


def main():
    out_html = DOCS / "NOVA_Guide.html"
    out_pdf = DOCS / "NOVA_Guide.pdf"
    out_html.write_text(build_html(), encoding="utf-8")
    edge = next((p for p in [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                             r"C:\Program Files\Microsoft\Edge\Application\msedge.exe", shutil.which("msedge")] if p and Path(p).exists()), None)
    if not edge:
        raise SystemExit("Microsoft Edge not found; open docs/NOVA_Guide.html and print it to PDF.")
    subprocess.run([edge, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--allow-file-access-from-files",
                    f"--print-to-pdf={out_pdf}", out_html.as_uri()], check=True, timeout=120)
    print("PDF:", out_pdf, out_pdf.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
