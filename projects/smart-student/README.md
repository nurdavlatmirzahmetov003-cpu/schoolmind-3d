<!-- release-readme -->
<div align="center">

# Smart Student

**A desktop study planner for students**

Студентке арналған desktop оқу платформасы

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square) ![CustomTkinter](https://img.shields.io/badge/CustomTkinter-4B5563?style=flat-square) ![SQLite](https://img.shields.io/badge/SQLite-4B5563?style=flat-square) [![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

</div>

## Features

- Tasks, timetable, grades and a Pomodoro timer
- Student and teacher roles
- Password hashing with PBKDF2-SHA256 and AES-256-GCM encryption of stored data
- Light and dark themes and interface scaling
- Demo sign-in without a password

## Getting started

```bash
git clone https://github.com/nurdavlatmirzahmetov003-cpu/smart-student.git
cd smart-student
```

Requires Python 3.10+.

```bash
python -m venv .venv
.venv\Scripts\activate        # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python main.py
```

## Tests

The 93 test cases pass, but on Windows many are reported as errors because temporary database files are still open during clean-up. This is a known issue in the test setup.

## Good to know

Sample students in the code are demonstration data.

## More documentation

Detailed notes in Kazakh: [README.kk.md](README.kk.md). They were written during development and may mention files that are not part of this release.

## Contributing

Bug reports and pull requests are welcome. Please open an issue first for larger changes.

## License

The source code is released under the [MIT License](LICENSE).
