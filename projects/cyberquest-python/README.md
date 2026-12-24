<!-- release-readme -->
<div align="center">

# CyberQuest: Cyber Academy

**A Kazakh-language cybersecurity learning platform built with FastAPI**

Қазақ тіліндегі киберқауіпсіздік академиясы

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square) ![FastAPI](https://img.shields.io/badge/FastAPI-4B5563?style=flat-square) ![SQLite](https://img.shields.io/badge/SQLite-4B5563?style=flat-square) ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square) [![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

</div>

<p align="center">
  <img src="docs/screenshots/preview.png" alt="CyberQuest: Cyber Academy screenshot 1" width="760">
</p>

## Features

- Twelve practical missions for four age groups
- Nine virtual labs with scenarios and saved results
- A learning path with eight modules and 32 lesson materials
- Statistics, achievements and a leaderboard
- Accounts with scrypt password hashes, plus a separate demo mode
- Six appearance modes and accessibility settings

## Getting started

```bash
git clone https://github.com/nurdavlatmirzahmetov003-cpu/cyberquest-python.git
cd cyberquest-python
```

Requires Python 3.10 or newer.

```bash
pip install -r requirements.txt
python run.py
```

On Windows you can also run `start.bat`. Then open <http://127.0.0.1:8010>.

## Tests

83 of 86 automated tests pass in our last run (Python 3.12, Windows). The three failing tests cover the practice timer (`limit_seconds`) and the reading streak in the learning path. Fixes are welcome.

## Good to know

API keys that appear inside missions are fictional training data.

## More documentation

Detailed notes: [DETAILS.md](DETAILS.md). They were written during development and may mention files that are not part of this release.

## Contributing

Bug reports and pull requests are welcome. Please open an issue first for larger changes.

## License

The source code is released under the [MIT License](LICENSE).

**Third-party materials:** Three.js is bundled under the MIT licence. These materials keep their own licences.
