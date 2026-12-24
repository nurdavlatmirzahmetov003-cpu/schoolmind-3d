# NOVA · personal AI for your PC

Nova is a Jarvis-style desktop assistant for Windows 11. She talks with **Vertex AI · Gemini**, controls the computer through a hidden PowerShell, speaks every answer with a Gemini voice, and lives in a 3D body made in Blender.

## Start

1. Double-click **`start_nova.bat`**.
   - On a new laptop it creates `.venv` and installs `requirements.txt` by itself.
   - If no key is saved yet, the secure setup opens. Paste your Vertex AI key (input is hidden), or pick **3** to take your newest key from Google Cloud with `gcloud`.
2. Nova opens in her own window. Press **Ctrl+Alt+N** anywhere to talk to her.

To change the key later: **Settings → AI connection → Connect / change key**, or run `setup_nova.bat`.

> The key is stored only in `.env` inside this folder. Do not share that file or the folder with it.

## What Nova does

| | |
|---|---|
| 🚀 Apps | Scans the PC (Start menu apps + ~40 Windows tools) and opens them by fuzzy name in EN / RU / KZ: “open VS Code”, “открой диспетчер задач”, “мой компьютерді аш”. |
| 🛡️ Smart mode | Safe actions run at once; anything risky (deleting, closing apps, shutdown, non-read-only PowerShell) shows a confirmation card first. |
| 🎙️ Voice | Microphone → Gemini transcription; replies through Gemini TTS (voice **Sulafat** by default, 16 voices in Settings). Conversation mode keeps listening. |
| 🧠 Chat | `gemini-3.1-pro-preview` for answers, `gemini-3.8-flash` as the fast fallback, with automatic fallback when a model is busy. |
| 🌍 Languages | English (main), Russian, Kazakh. The switcher at the top changes the interface, the language Nova answers in and the commands she understands. |
| 💻 PC info | CPU, GPU, RAM, disks, battery, live load, top processes. |
| 📝 Organiser | Tasks, reminders, memory notes, activity log, HTML report. |

Shortcuts: **Ctrl+Alt+N** talk from anywhere · **Ctrl+Space** speak in chat · **Ctrl+K** command palette.

## For developers

```powershell
.venv\Scripts\python main.py --web --port 8765   # open in a browser instead of the app window
.venv\Scripts\python -m unittest discover -s tests -v
```

- `core/` Gemini client, Nova agent, PC tools, settings
- `services/` app scanner, voice, telemetry, database, hotkey
- `server.py` local server on 127.0.0.1 with a per-launch token
- `frontend/` UI (three.js avatar, i18n, chat)
- `tools/blender/build_nova.py` rebuilds the 3D model and stickers
- `docs/NOVA_ROADMAP.md` stages and prompts

---

## Қазақша қысқаша

1. **`start_nova.bat`** файлын екі рет басыңыз. Жаңа ноутбукта ол өзі `.venv` жасап, керек кітапханаларды орнатады.
2. Кілт сақталмаған болса, баптау терезесі ашылады: Vertex AI кілтін қойыңыз немесе **3**-ті таңдап, Google Cloud-тағы ең соңғы кілтті алыңыз.
3. Nova ашылады. Кез келген жерден **Ctrl+Alt+N** басып, онымен сөйлесіңіз.

Жоғарыдағы **EN / RU / KZ** ауыстырғышы интерфейсті, Nova-ның жауап тілін және командаларды бірге ауыстырады. Кілт тек осы папкадағы `.env` файлында сақталады: бұл файлды ешкімге бермеңіз.
