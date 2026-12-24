<!-- release-readme -->
<div align="center">

# Qadam Desk

**A small task workspace that runs on the desktop and in the browser**

Desktop пен браузерде жұмыс істейтін тапсырмалар тақтасы

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square) ![Flet](https://img.shields.io/badge/Flet-4B5563?style=flat-square) ![SQLite](https://img.shields.io/badge/SQLite-4B5563?style=flat-square) [![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

</div>

## Features

- Add, edit and delete tasks in list or Kanban view
- Filters by project and status, and search
- A chart of tasks completed in the last seven days
- Light and dark themes
- Automatic saving to SQLite

## Getting started

```bash
git clone https://github.com/nurdavlatmirzahmetov003-cpu/qadam-desk.git
cd qadam-desk
```

Requires Python 3.10+.

```bash
python -m venv .venv
.venv\Scripts\activate        # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python main.py          # desktop
python main.py --web    # http://127.0.0.1:8555
```

## Status

This is a source release. It was not rebuilt or tested again on a device before publishing.

## More documentation

Detailed notes in Kazakh: [README.kk.md](README.kk.md). They were written during development and may mention files that are not part of this release.

## Contributing

Bug reports and pull requests are welcome. Please open an issue first for larger changes.

## License

The source code is released under the [MIT License](LICENSE).
