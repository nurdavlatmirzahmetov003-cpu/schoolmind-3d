# Part 3 verification — 2026-10-21

- **43 automated tests passed:** 21 Python tests and 22 Node tests (city, player and tutor). The robot's final size/palette adjustment was followed by the affected player/tutor tests: 13/13 passed.
- **44/44 in-browser scene checks passed** with Nova and the upgraded robot: all seven exterior/interior/operation paths, collisions, bridge, underpass, bus stops, advertisements and weather. Runtime/shader error counter: 0.
- **F** opened the tutor inside the city and while a mission was open. A real `theory=owner` selection in Cyber Crime Scene produced a question about independent evidence; Explain added the account/session distinction and a practical next step. The panel identified **FastAPI · local rule-based tutor**.
- A typed **How does MFA protect an account?** question returned the authored authentication/session lesson, not a fabricated general AI answer.
- Actual offline Windows English WAV synthesis was parsed and checked for a valid duration/sample rate; repeated synthesis used the cached file. In-browser Replay showed **Speaking · English / local voice**, with the matching sentence in subtitles. Stop returned **Ready**.
- A separate fault-injection host with an unreachable FastAPI service displayed **Offline · browser rule-based tutor**, answered a backup-verification question using the shared catalog and used browser English speech. This test host and its tab were stopped afterward.
- Server-trusted grading/progress and profile isolation were tested through a real HTTP-to-FastAPI bridge. Attempts to supply fabricated XP or tutor submission scores did not produce success.
- Production `127.0.0.1:8765/api/health` returned version 3, ready true, tutor true. The existing agent retained **574 XP** and its saved **deepfake** result across the upgrade.
- `launch.py` ran successfully and requested the normal separate Edge/Chrome app window; the integrated game was also verified in the in-app browser. No native-window screenshot or claim of manual native-window inspection is made.
- No benchmark guarantee is inferred from small browser views. Graphics quality remains adjustable and the existing automatic low-quality fallback is preserved.

Speech needs the first click/key gesture because of browser autoplay rules. This is indicated in the voice status and in PART3.md.
