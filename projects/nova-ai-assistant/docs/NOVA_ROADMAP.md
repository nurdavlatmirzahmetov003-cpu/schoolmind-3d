# NOVA — даму жоспары және кезеңдік промпттар

NOVA — Windows ноутбугын дауыспен және чатпен басқаратын, Jarvis сияқты жеке AI-ассистент.
Ми ретінде Vertex AI-дағы Gemini, денесі ретінде Blender-де жасалған 3D Nova жұмыс істейді.
Платформа толығымен жергілікті (локальды): папканы басқа ноутбукқа көшірсеңіз, кілт пен баптаулар `.env` файлымен бірге көшеді.

Негізгі тіл — **ағылшын**. Сонымен қатар **орыс** және **қазақ** тілдері толық қолдау табады.

---

## Пайдаланушының бастапқы шарттары (жиынтық)

| # | Шарт | Кезең |
|---|------|-------|
| 1 | Vertex AI кілті арқылы Gemini, кілт терминалда енгізіліп, жоба ішіне сақталады | 0 |
| 2 | Басқа ноутбукта да дәл осылай жергілікті жұмыс істеуі | 0, 6 |
| 3 | Jarvis сияқты басқару: «Nova, open Visual Studio Code» деген команда терминал арқылы, терезе көрсетпей орындалады | 1 |
| 4 | Компьютерде не бар екенін өзі сканерлеп білуі (бағдарламалар, Мой компьютер, Диспетчер задач, Параметры…) | 1 |
| 5 | Дауыспен айтылған сөзді ұқсастығы бойынша түсінуі (fuzzy matching) | 1, 2 |
| 6 | Дауыспен басқару және әр әрекетті тынық, әдемі дауыспен түсіндіруі | 2 |
| 7 | Кез келген сұраққа ең мықты модельмен толық жауап беретін чатбот | 1 |
| 8 | Blender-де жасалған, 360° айналдырып көруге болатын 3D Nova | 3 |
| 9 | Чат оң жақ төменгі бұрышта, Nova логотипімен | 4 |
| 10 | Ашылған кезде әдемі анимациямен қарсы алу, 3D/қалқымалы эффектілер, әдемі шрифттар | 4 |
| 11 | Суреттер, эмоджилер, стикерлер, тек мәтін болмауы | 4 |
| 12 | Чат астында дайын ағылшынша командалар, басқанда бірден орындалады | 4 |
| 13 | Ноутбуктің сипаттамасы мен ақпараты, барлық батырманың жұмыс істеуі | 4, 6 |
| 14 | EN / RU / KZ ауыстырғышы: таңдалған тілде түсініп, жауап беріп, орындауы | 5 |
| 15 | Ollama-ны барлық жерден алып тастап, орнына Vertex AI қою | 4 |
| 16 | Соңында Google Cloud-та домені бар мобильді нұсқа | 7 |

---

## 0-кезең · Қосылу (Vertex AI) — ✅ дайын

**Нәтиже:** `setup_nova.bat` Google Cloud-тағы кілтті тауып, тексеріп, `.env`-ке сақтайды. Ең мықты модельдерді өзі таңдайды.
Қазіргі баптау: жоба `gen-lang-client-0054038153`, чат үшін `gemini-3.1-pro-preview`, жылдам жұмыс үшін `gemini-3.8-flash`, сөйлеуді тану үшін `gemini-3.5-transcribe`, озвучка үшін `gemini-3.8-flash-tts`, дауыс Sulafat.

```text
PROMPT 0 — Connect NOVA to Gemini on Vertex AI
Build a key setup for NOVA that runs in a terminal (setup_nova.bat / setup_nova.py):
- Ask for the API key with hidden input, or fetch it from Google Cloud with gcloud
  (list keys across projects, newest first, test each automatically).
- Service-account-bound Vertex keys (AQ.…) must be called on the project-scoped endpoint:
  https://aiplatform.googleapis.com/v1/projects/{project}/locations/global/publishers/google/models/{model}:generateContent
  with header x-goog-api-key. Also support AI Studio keys and gcloud login (Bearer token).
- Probe candidate models strongest-first and save the first that works per role:
  chat (pro), fast (flash), stt (transcribe), tts (flash-tts). Save to .env in the project folder.
- Never print the full key. Show only prefix…suffix and length so the user can compare.
Acceptance: `setup_nova.bat` → "NOVA is connected", and a live chat + TTS call succeeds.
```

## 1-кезең · Nova-ның миы және ПК-ны басқару — ✅ ядросы дайын

**Файлдар:** `core/nova_agent.py`, `core/pc_tools.py`, `services/apps.py`, `services/telemetry.py`

```text
PROMPT 1 — Jarvis-style PC control with Gemini function calling
Create NovaAgent that answers any question with the strongest Gemini model and controls Windows
through tools: open_app, close_app, open_url, web_search, open_path, find_files, media_control,
system_control (lock, screenshot, brightness, sleep/restart/shutdown), get_system_info,
list_installed_apps, run_powershell, add_task, remember, set_reminder.
- On start, scan the PC (Get-StartApps + built-in Windows tools: This PC, Task Manager, Settings,
  Control Panel, Device Manager, Explorer, Downloads…) and cache it in data/apps_index.json.
- Resolve spoken names fuzzily in EN/RU/KZ ("вижуал студио код", "диспетчер задачты аш", "мой компьютер").
- Fast path: "open X" / "открой X" / "X-ты аш" launches instantly without calling the LLM.
- Every command runs hidden (CREATE_NO_WINDOW). Read-only PowerShell runs at once; anything that
  changes the system (delete, kill, shutdown, registry, downloads) waits for the user's confirmation.
- Include installed apps, PC specs, time and user notes in the system prompt; loop tool calls up to 8 times.
- Reply in the selected language only; return a short plain-text "speech" version for TTS.
Acceptance: "Nova, open Visual Studio Code" opens VS Code with no console window;
"What are my PC specs?" answers from real data; "delete folder X" asks for confirmation.
```

## 2-кезең · Дауыс: тану + озвучка — ✅ дайын (микрофон, Gemini TTS, ерін қозғалысы, сөйлесу режимі)

**Файлдар:** `services/voice.py`, `services/hotkey.py`

```text
PROMPT 2 — Voice in, voice out
- Microphone capture in Python (sounddevice), 16 kHz, automatic end-of-speech detection
  (noise calibration, 1.2 s silence), never stored on disk.
- Speech-to-text with Gemini (gemini-3.5-transcribe, fallback flash) using the selected language hint.
- Text-to-speech with the newest Gemini TTS (gemini-3.8-flash-tts), calm warm voice "Sulafat";
  send only the words to speak (style text would be read aloud). Return WAV to the UI so the 3D
  avatar can lip-sync from the audio level. Fallback: browser speechSynthesis.
- Push-to-talk button, conversation (hands-free) mode, and a global hotkey Ctrl+Alt+N.
- Nova narrates every action it performs ("Opening Visual Studio Code.").
Acceptance: say "open task manager" → Task Manager opens and Nova says so aloud.
```

## 3-кезең · 3D Nova (Blender) — ✅ дайын (three.js, 360°, күйлер, виджет)

**Файлдар:** `tools/blender/build_nova.py`, `frontend/assets/nova.glb`, `nova_logo.png`, `sticker_*.png`

```text
PROMPT 3 — The NOVA character
Model an original, friendly floating robot assistant in Blender with a Python script
(reproducible: blender -b -P tools/blender/build_nova.py -- frontend/assets):
pearl-white glossy head and body, dark glass visor, glowing cyan eyes and smile, violet signature
crest over the head, antenna with violet tip, ear pods with cyan rings, chest energy core,
floating hands with thumbs, violet halo ring. Named parts (Head, Eye_L/R, Mouth, Core, Halo, Hand_L/R…).
Export GLB and render a transparent logo plus stickers (hero, wave, think, happy, success).
In the app (three.js): 360° drag rotation that eases back to face the user, floating idle motion,
blinking, head follows the cursor, states: idle / listening / thinking / speaking (mouth and core
react to the voice level), bloom glow, environment reflections. Render only while visible.
```

## 4-кезең · Интерфейс және дизайн — ✅ дайын

```text
PROMPT 4 — A premium "NOVA OS" interface
Rebuild the UI (no Ollama anywhere; the AI is "Vertex AI · Gemini"):
- Boot screen: particles converge into the Nova logo, rings spin, real boot log lines
  (apps scanned, AI online, voice ready), then the app fades in.
- Visual language: deep space navy, glassmorphism panels, cyan #3EE6FF + violet #8B5CFF glow,
  fonts Unbounded (display), Manrope (text), JetBrains Mono (data), all local with Cyrillic/Kazakh.
  Floating/parallax motion, hover tilt, animated gradients; respects reduced motion.
- Pages: Home (big 3D Nova, greeting, talk button, demo commands, live PC specs and gauges),
  Nova chat (full page), Apps (everything installed, searchable, click to open, rescan),
  Commands (demo library by category), Tasks & reminders, Memory, Activity log, Settings.
- Floating chat widget bottom-right with the Nova logo: messages with Markdown, action cards,
  confirmation cards, stickers, mic button, conversation mode, demo command chips
  ("Open Visual Studio Code", "Open Task Manager"…) that run immediately when clicked.
- Every button works; errors show friendly toasts.
```

## 5-кезең · Үш тіл (EN / RU / KZ) — ✅ дайын

```text
PROMPT 5 — Full localisation
Top-bar switcher EN / RU / KZ. The choice is saved (NOVA_LANGUAGE) and applied everywhere:
all UI text, demo commands, speech recognition language hint, Nova's system prompt
(answer ONLY in the selected language, natural literary Kazakh with ә ғ қ ң ө ұ ү һ і),
TTS, fast-path command parsing ("open X", "открой X", "X-ты аш"). English is the default.
```

## 6-кезең · Тексеру және тасымалдау — ✅ негізгі бөлігі дайын (17 тест, start_nova.bat)

```text
PROMPT 6 — QA and portability
- Unit tests for: app resolution (EN/RU/KZ), PowerShell risk policy, API token protection,
  agent fast path, settings, organiser.
- Browser test of every page and button through `python main.py --web`.
- start_nova.bat: creates .venv and installs requirements on first run on a new laptop,
  then starts NOVA; setup_nova.bat connects the key. README in Kazakh/English.
```

## 7-кезең · Мобильді нұсқа + Google Cloud хостинг (соңында)

```text
PROMPT 7 — NOVA Mobile on Google Cloud
Responsive PWA version of the NOVA UI (chat, voice, 3D Nova) deployed to Cloud Run
(or Firebase Hosting + Cloud Run API) with a custom domain and HTTPS.
The Gemini key stays on the server (Secret Manager), never in the browser.
Phone controls the laptop only through a secure relay: the desktop NOVA keeps an outbound
authenticated connection (e.g. Firestore/PubSub or WebSocket) and executes only commands
from the paired account; risky actions still require confirmation on the laptop.
Sign-in with Google, per-device pairing code, rate limits.
```

---

# 2-БӨЛІМ · NOVA 2.0 (22.12.2026)

| # | Кезең | Не болады |
|---|---|---|
| 8 | Басқаруды басынан аяғына тексеру | VS Code, диспетчер задач, This PC, Settings т.б. дауыспен де, жазбаша да ашылады |
| 9 | App Autopilot | «Калькуляторды аш та 25×48 есепте» → калькулятор ашылып, есеп оның ішіне теріледі, Nova жауапты шешімімен айтады |
| 10 | 10 жаңа «вау» функция | төмендегі тізім |
| 11 | Zip-пакет | `START NOVA.bat` → venv + кітапханалар + кілт → Nova іске қосылады |
| 12 | Веб/мобильді нұсқа + cyberquest.kz | Cloud Run, кіру коды, телефоннан ноутбукты басқару (relay) |

**10 жаңа функция:** 👁️ Экранды көру · 🎨 Сурет студиясы · 🌐 Дереккөзі бар тірі іздеу · ☀️ Таңғы брифинг + ауа райы · 📄 Құжат талдаушы (PDF/сурет сүйреп әкелу) · 🤖 App Autopilot · 🧠 Quiz Master · 💻 Code Builder → VS Code · 🎬 Сценалар + фокус-таймер · 🌍 Дауысты аудармашы

### Промпт · 9-кезең
```
Add autopilot tools to NOVA: type_text (focus the target app window, then type Unicode text with SendInput),
press_keys (e.g. "ctrl+s", "enter") and calculate (safe AST math). "Open Calculator and solve X" must open
Calculator, type the expression with "=", and answer with the exact result and short steps.
```

### Промпт · 10-кезең
```
Add 10 tools + interactive chat cards: look_at_screen (screenshot → Gemini vision), generate_image
(gemini-2.5-flash-image, saved under data/media), live_search (Gemini + googleSearch grounding, sources),
get_weather / daily_briefing (Open-Meteo, tasks, reminders, PC health), document upload (PDF, images, text as
inlineData), make_quiz (interactive quiz card with score), create_code_project (writes files to
Documents/NOVA Projects and opens VS Code), run_scene + focus_timer, translate (card + speak in target language).
Every card works on desktop and phone widths.
```

### Промпт · 11-кезең
```
Build dist/NOVA.zip without .env, .venv, data or backups. "START NOVA.bat" creates the venv, installs
requirements, asks for the Vertex AI key once, then starts Nova with no console window.
```

### Промпт · 12-кезең
```
Cloud mode for server.py (--cloud): 0.0.0.0:$PORT, access-code login with an HttpOnly cookie, key from Secret
Manager, PC tools relayed to a paired laptop (outbound long-poll, device secret). Browser microphone via
MediaRecorder → WAV → transcribe. Deploy to Cloud Run and map cyberquest.kz (only after the owner confirms).
```
