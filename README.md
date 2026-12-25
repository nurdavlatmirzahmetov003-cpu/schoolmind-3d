# Educational Project Library

Android tools, procedural 3D learning environments and educational prototypes maintained by [Nurdavlat Mirzahmetov](https://github.com/nurdavlatmirzahmetov003-cpu).

This separate collection branch preserves the repository's original `main` branch. It collects additional projects not included in the concurrent individual-repository migration. No repository history, community adoption or test results are fabricated.

## Projects

| Project | Platform | Current status |
|---|---|---|
| [max-voice-calculator](projects/max-voice-calculator) | Android | Kazakh, Russian and English voice calculator. 71 unit tests passed; debug preview APK available. |
| [ayu-guide](projects/ayu-guide) | Android | Unofficial offline university guide. Historical admission data; original vector artwork in the public edition. |
| [mktu-3d-campus](projects/mktu-3d-campus) | 3D web | Procedural university campus exploration with camera views and adjustable labels. |
| [schoolmind](projects/schoolmind) | 3D web + Python | Smart-school visualization. Hosted preview is read-only; local hardware and backend features are separate. |
| [digital-expo](projects/digital-expo) | Desktop Python | PySide6 project exhibition with SQLite, filters, ratings and local project launchers. |
| [student-performance-ai](projects/student-performance-ai) | ML prototype | Educational UCI student-performance model and Gradio inference. Original training notebook is missing. |
| [cyberquest-game](projects/cyberquest-game) | Game source prototype | Babylon.js educational game source. Asset pack withheld pending open-redistribution review; not a complete playable release. |
| [cyberquest-zero-day](projects/cyberquest-zero-day) | Game source prototype | Three.js/Python cyber-city prototype. Restricted characters omitted; current character-dependent runtime is not verified. |

## Password-protected demo server

Requires Python 3.11+ and the standard library. Set `DEMO_USER`, `DEMO_SALT` and `DEMO_PASSWORD_HASH` in your private environment, then run `python server.py`. The server refuses to start without password configuration. Hashes use Python `hashlib.scrypt` with N=16384, r=8, p=1 and a random 16-byte salt. Use HTTPS outside localhost. Passwords are never included in this repository.

`python -m unittest -v test_server` tests authentication, health checks, safe file access, both 3D preview routes and HEAD handling. `/healthz` reveals only health. Only the campus and school static files are served; application backends, credentials and databases are not accessible. Free Render configuration is in `render.yaml`. Native apps run on Android or a desktop, not inside Render.

## Security and backups

Public code excludes local API configuration, databases, credential files, signing keys and user-generated runtime cache. Private original projects and restricted assets are preserved separately in AES-256 7z archives with encrypted filenames. Those archives and their passwords are not part of this repository.

## License

MIT applies to project-authored code. It does not relicense third-party software, datasets, fonts, models or media. Keep each project's upstream notices and attribution. Some game assets are deliberately absent; see the individual READMEs before attempting a full game run. The UCI dataset retains CC BY 4.0.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Additional recovered work

- [smart-school-arduino](projects/smart-school-arduino)
- [fractions-duet](projects/fractions-duet)
- [sezim-ai-android-source](projects/sezim-ai-android-source)
- [sezim-walk-android-source](projects/sezim-walk-android-source)
- [colab-perceptron](projects/colab-perceptron)

## Concurrent migration source mirrors

These source snapshots were copied from the existing migration staging without modifying its files, commits or individual GitHub repositories. Inclusion here does not certify new tests or production readiness. See each README and original license.

- [3d-model-quest](projects/3d-model-quest)
- [algobot](projects/algobot)
- [arduino-tasks](projects/arduino-tasks)
- [city-racer-90fps](projects/city-racer-90fps)
- [city-rider-3d](projects/city-rider-3d)
- [cpu-arena](projects/cpu-arena)
- [cyber-logic-quest](projects/cyber-logic-quest)
- [cyber-safe](projects/cyber-safe)
- [cyberquest-python](projects/cyberquest-python)
- [guess-the-number](projects/guess-the-number)
- [hardware-quest](projects/hardware-quest)
- [informatika-quest](projects/informatika-quest)
- [kosmos](projects/kosmos)
- [logic-systems-10](projects/logic-systems-10)
- [mars-2099](projects/mars-2099)
- [navika-arcade](projects/navika-arcade)
- [nova-ai-assistant](projects/nova-ai-assistant)
- [qadam-desk](projects/qadam-desk)
- [qalam-flow](projects/qalam-flow)
- [qalam-flow-ios](projects/qalam-flow-ios)
- [qbit-lab](projects/qbit-lab)
- [sanau](projects/sanau)
- [sapar-kazakhstan](projects/sapar-kazakhstan)
- [service-platform](projects/service-platform)
- [smart-home-lab](projects/smart-home-lab)
- [smart-student](projects/smart-student)
- [student-digital-profile](projects/student-digital-profile)
- [techmarket-kz](projects/techmarket-kz)
- [technoverse](projects/technoverse)
- [testing-platform](projects/testing-platform)
- [x1c-interactive](projects/x1c-interactive)

## Recovered cloud Site

[Computer Devices — Grade 7](projects/computer-devices-grade7) contains source recovered from the owner's connected ChatGPT Site. Its existing hosting and classroom data remain unchanged.

## Hosted previews

The password-protected library serves the campus and SchoolMind 3D views as read-only simulations. SchoolMind uses a separate `preview.html` without live verification or voice controllers; its original `index.html` remains the entry point for the full local application. The hosted preview does not connect to classroom devices or a private backend. The campus preview omits the unbundled reference photograph.
