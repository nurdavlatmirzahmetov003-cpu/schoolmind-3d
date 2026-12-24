# CyberQuest: Cyber Academy — Parts 1–4, Settings, Leaderboard and Achievements

A working Kazakh dashboard inspired by the supplied visual reference. Python 3.10 + FastAPI serves modular HTML, CSS, JavaScript, and local WebP artwork. No frontend build, Node.js, remote fonts, CDN, GPU canvas, or external AI service is needed at runtime.

**Missions (2026-11-16):** `/missions` adds four age groups and twelve practical CyberQuest OS simulations, persistent mission unlocking and shared XP/statistics. Shared navigation now uses Inter 15.5px/500 and uniform icon/row spacing. See [MISSIONS.md](MISSIONS.md).

**Authentication (2026-11-16):** unauthenticated visits start at `/login`, with working **Кіру**, **Тіркелу** and separate **Демо режим**. Valid sessions open the Dashboard directly. Accounts use scrypt password hashes and revocable SQLite sessions. The first registered account retains the existing local progress; later accounts and each demo visitor receive separate profiles. Existing pages, preferences and NEXO conversations use the current session identity. See [AUTHENTICATION.md](AUTHENTICATION.md).

**Part 2 is now integrated:** choose **Статистика** in the existing sidebar, or open `http://127.0.0.1:8010/statistics`. It reuses the same shell, NEXO assistant, profile, and SQLite database. See [PART2.md](PART2.md) for the roadmap, real-data migration, shared progress, and verification details.

**Part 3 is now integrated:** choose **Виртуалды зертханалар**, or open `http://127.0.0.1:8010/labs`. Nine illustrated cards provide scenario overviews, challenge pages, and real local result tables. The phishing investigation is fully playable using virtual emails, files, logs, tools, and written findings. The remaining eight labs are clearly upcoming. See [PART3.md](PART3.md).

**Part 4 is now integrated:** choose **Оқу жолы**, or open `http://127.0.0.1:8010/learning-path`. Eight Informatics modules, five tabs, 32 lesson materials and independent in-page practice exercises, current lesson resume, and real SQLite progress are available. Virtual Labs remain separate. Video and complex exercises remain upcoming. See [INFORMATICS_UPDATE.md](INFORMATICS_UPDATE.md).

**Six-mode Settings update (2026-11-04):** the existing `/settings` now has six global appearance modes, the new illustrated reference layout, persistent cursor/neon/music preferences and preserved accessibility/learning controls. See [SETTINGS_SIX_MODES.md](SETTINGS_SIX_MODES.md).

## Run on Windows

**Жетістіктер is now integrated:** open `/achievements` or choose the existing sidebar item. The Achievement Hall adds an interactive mastery wheel, six categories, real persistent badges, shared XP/level/streak progress and collectible galleries. It preserves the local profile and existing learning/lab content; extra reward XP is explicitly not implemented. See [ACHIEVEMENTS.md](ACHIEVEMENTS.md).

**Settings revision (2026-11-03):** the existing `/settings` now follows the latest full-width reference with 14px+ controls, shared themes, 80–150% scale, real reading typography and persistent Save/Cancel/Reset. Supported Learning Path exercises have optional server-checked learning timers. See [SETTINGS_UPDATE.md](SETTINGS_UPDATE.md) for the full behavior, test matrix and unsupported features.

**Көшбасшылар is now integrated:** open the existing **Көшбасшылар** sidebar link or `http://127.0.0.1:8010/leaderboard`. Four ranking scopes, a three-agent podium, TOP-10 table, personal progress and planned rewards use shared SQLite data. With no registered accounts, the arena displays a truthful empty state. See [LEADERBOARD.md](LEADERBOARD.md) for account integration and current limits.

**Баптаулар is now integrated:** open the shared sidebar's **Баптаулар** link, or `http://127.0.0.1:8010/settings`. Five tabs provide real appearance, reading, accessibility, sound, and shared-profile controls. Save persists preferences in the common SQLite database; Cancel restores the saved choices. See [SETTINGS.md](SETTINGS.md) for behavior, checks, and limitations.

Double-click **start.bat**. It creates an isolated Python 3.10 environment, installs the pinned dependencies when necessary, starts the app, and opens your browser when the server is ready.

Or, from this directory:

```powershell
py -3.10 -m pip install -r requirements.txt
py -3.10 run.py
```

Open **http://127.0.0.1:8010**. Stop the server with **Ctrl+C** in its terminal. The app binds only to the local computer. If the app is already running, the launcher opens the existing instance.

## Implemented dashboard interactions

- The shared search field was removed at the user's request; the compact header retains notifications, XP, level and the account menu.
- Learning path navigation and supported Dashboard islands open the new shared Learning Path and lesson interfaces.
- Continue Learning opens a short Firewall lesson and a checked question. Correct completion awards **80 XP once**, updates lesson and overall progress, and persists the result.
- Daily mission presents a safe fictional phishing email with an inactive `.example` link. Correct answers award **150 XP once per local day**, unlock a badge, and persist the result. The countdown follows UTC+6. The same training exercise is reusable on a new day; there is no generated mission feed.
- NEXO answers a bounded set of reference questions through a local FastAPI endpoint. The interface clearly identifies it as a reference helper; no generative AI integration is claimed.
- Achievement details, progress statistics, notifications, profile overview, and a three-step introduction open accessible native dialogs.
- The mobile sidebar, keyboard focus styles, semantic progress bars, touch scrolling for the journey, and reduced-motion preference are supported.

Dashboard, Statistics, Virtual Labs, and the Learning Path UI are integrated, including one complete hands-on investigation, 32 lesson materials, and 32 independent introductory exercises. Full advanced curricula, videos, complex new exercises, certificate issuance, the other eight lab simulations, Missions catalog, global Leaderboard, account management, and remaining academy pages remain unfinished. The existing short Firewall lesson and daily phishing exercise are preserved separately from the new investigation.

## Demo data and persistence

New accounts start with zero XP, progress, achievements and completed modules. The first registered account retains the pre-existing local profile, including earned XP, learning and lab records, preferences and NEXO history. All pages derive their data from the authenticated student's records in the shared `data/demo.sqlite3`. Historical scores and durations display `—` where they were never recorded. Each demo visitor receives a separate temporary session and profile.

Set `CYBERQUEST_DB` to use a different SQLite file for development or isolated testing. The database is created automatically. The launcher binds to localhost. HTTPS hosting must preserve the correct request scheme so authentication cookies receive the Secure attribute. First registration is intended for the owner of this existing local installation.

## Structure for later integration

```text
app/
  main.py                 FastAPI entry point and static serving
  api/dashboard.py        Existing Dashboard routes and validation
  api/statistics.py       Shared statistics, reports, training time APIs
  api/labs.py             Lab catalog, evidence tools, hints, submissions
  services/store.py       Shared SQLite schema and legacy migration
  services/progress.py    Earned progress, rewards, attempts, time
  services/catalog.py     Ten-module CyberQuest roadmap
  services/lab_catalog.py Nine original lab briefs and virtual artifacts
  services/labs.py        Investigation validation, saved cases, local results
  static/
    index.html            Semantic Kazakh Dashboard
    css/dashboard.css     Theme, components, responsive breakpoints
    js/dashboard.js       Dashboard controller, dialogs, interactions
    js/statistics.js      Statistics rendering, selection, filters, reports
    js/labs.js            Lab catalog, case tools, written findings, results
    pages/statistics.html Statistics main content (shared shell)
    css/statistics.css    Scoped neon Statistics design
    css/labs.css          Responsive catalog and investigation workspace
    assets/               Optimized WebP artwork and SVG favicon
tests/test_dashboard.py   Isolated API persistence/reward tests
run.py                    Local server and browser launcher
start.bat                 Windows one-click setup and launch
requirements.txt          Pinned Python dependencies
```

Add future sections as routers under `app/api/` in this same application. Reuse the existing shell, design system, NEXO, and `services/progress.py`. When adding authentication, use one shared identity/session system and migrate existing records to account-scoped persistence without discarding them.

## Verification

```powershell
py -3.10 -m unittest discover -s tests -v
```

Nineteen tests use disposable databases and verify the original pages plus lab evidence requirements, complete investigations, scoring, hints, shared progress, leaderboard entries, virtual-file boundaries, and repeat/concurrent reward prevention. Browser checks cover navigation, live cross-tab updates, lessons, missions, investigations, reports, filters, search, NEXO, resume, and responsive layouts.

## Artwork

The supplied screenshot is a design reference only and is not used as a page background. Original banner and atlas artwork were created with the built-in imagegen tool, then encoded as lightweight WebP assets. Navigation, copy, borders, gradients, progress indicators, badges, controls, and dialogs are actual HTML/CSS/JavaScript. The final generation briefs are saved in `ASSET_PROMPTS.md`.
