<!-- release-readme -->
<div align="center">

# NOVA AI Assistant

**A voice-driven AI assistant for Windows 11 with a 3D character**

Windows 11-ге арналған дауыстық AI көмекші

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square) ![Gemini](https://img.shields.io/badge/Gemini-4B5563?style=flat-square) ![Three.js](https://img.shields.io/badge/Three.js-111111?style=flat-square) ![Windows](https://img.shields.io/badge/Windows-4B5563?style=flat-square) [![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

</div>

<p align="center">
  <img src="docs/img/01_home.jpg" alt="NOVA AI Assistant screenshot 1" width="250">
  <img src="docs/img/02_superpowers.jpg" alt="NOVA AI Assistant screenshot 2" width="250">
  <img src="docs/img/04_weather.jpg" alt="NOVA AI Assistant screenshot 3" width="250">
</p>

## Features

- Finds and opens installed apps by approximate name in English, Russian and Kazakh
- Asks for confirmation before risky actions such as deleting files, closing apps or shutting down
- Voice input and spoken replies, with a conversation mode
- PC information, tasks, reminders, memory notes and an activity log
- Interface and commands in three languages
- Optional web version protected by an access code

## Getting started

```bash
git clone https://github.com/nurdavlatmirzahmetov003-cpu/nova-ai-assistant.git
cd nova-ai-assistant
```

1. Run **`start_nova.bat`**. It creates a virtual environment and installs the dependencies.
2. On first start, paste your own Google Vertex AI / Gemini API key. It is saved only in a local `.env` file.
3. Press **Ctrl+Alt+N** to talk to Nova.

To change the key later, run `setup_nova.bat`.

## Tests

All 24 automated tests pass. They do not call the live Gemini API.

## Good to know

Using Gemini may cost money on your Google Cloud account. Never commit your `.env` file.

## More documentation

Detailed notes in Kazakh: [README.kk.md](README.kk.md). They were written during development and may mention files that are not part of this release.

## Contributing

Bug reports and pull requests are welcome. Please open an issue first for larger changes.

## License

The source code is released under the [MIT License](LICENSE).

**Third-party materials:** Manrope, Unbounded and JetBrains Mono fonts and Three.js are bundled under their own licences (see `frontend/fonts` and `frontend/vendor`). These materials keep their own licences.
