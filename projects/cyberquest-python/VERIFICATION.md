# Verification

## Informatics curriculum revision — 2026-11-02

- All 27 tests pass, including every one of the 32 independent practice specifications and all original Dashboard/Statistics/Virtual Labs coverage.
- Verified historical progress preservation, no reward/completion deletion, zero-start state, incorrect answers/session rejection, practice persistence/idempotency, and independence from future external activities.
- Browser-checked in-page calculation, hints, mistake feedback, saved values after reload, step ordering, and a mobile project-planning exercise. No practice links to `/labs` exist; the shared sidebar link remains.
- Original lab sources/assets and shared shell are checked against the verified pre-change backup. Browser learning actions use an isolated SQLite database. See `INFORMATICS_UPDATE.md` for scope and remaining work.

## Part 4 — 2026-11-02

- All 25 isolated-database tests pass, including six Learning Path tests. JavaScript syntax checks pass. See `PART4.md` for scope and data rules.
- Verified eight interactive map nodes, five accessible tabs, keyboard selection, lesson search/module filtering, 32 dedicated lesson routes, and single canonical sidebar/topbar/NEXO.
- Browser-verified reading acknowledgment, persistence after reload, shared NEXO continuity, saved next lesson, Dashboard cross-tab module progress (25%) with unchanged 0 XP, video/upcoming states, and links into the existing phishing lab.
- Checked 1672px desktop, 1366px laptop, 900px tablet, and 390px phone layouts and mobile menu navigation. All map nodes remain available; the mobile map uses two columns. No page-wide horizontal overflow or browser warning/error logs occurred in tested flows.
- Original nine lab cards, routes, controllers, and artwork retained. Learning actions used an isolated database; the user's actual profile was preserved. Verified timestamped backups precede each modification batch.
- Versioned shared JavaScript entry and Learning Path module URLs refresh browsers that cached the previous Parts 1–3 controller.

## Lab catalog reference correction — 2026-11-01

- Verified timestamped backups, including consistent SQLite snapshots, before the catalog change, polish, and report batches.
- Existing 19 isolated-database regression tests pass. Shared backend/reward logic is unchanged.
- Browser-checked the compact three-column catalog at 1385px, a narrower laptop view at 1024px, and the single-column phone layout at 390px. Nine cards, 27 actions, and non-overlapping titles were verified; page horizontal scroll width did not exceed client width.
- Browser-checked lab search, difficulty/availability filters, overview, challenges, result table, and the honest upcoming-content message. No test XP was added to the actual profile.
- Original Dashboard, Statistics, shared shell, illustrations, and lab simulations are retained. Browser warning/error logs were empty during responsive checks.
- Updated screenshot: `outputs/CyberQuest-labs-reference-update.png` outside the application directory. Eight upcoming simulations and previously documented unfinished scope remain unfinished.

## Current: Part 3 integration

- All 19 API tests pass, preserving the original 12 tests.
- All nine catalog records, 27 overview/challenges/leaderboard page links, result endpoints, and illustration URLs checked.
- Full investigation verified: header evidence, virtual URL chain, log/DNS correlation, quarantine, two domain blocks, and written report.
- Wrong evidence, missing tool work, skipped prerequisites, and unavailable lab starts cannot award progress.
- Unique reward keys protect each 60/80/110 XP checkpoint from concurrent or repeated awards.
- Correct/incorrect submissions, hints, final score, saved report, and case state persist in the shared database.
- Browser run awarded exactly 250 XP and produced 93/100 after one mistake and one hint.
- Existing NEXO chat opened and closed without invalidating the full-page lab training session.
- Dashboard in another tab updated without reload to 250 XP, 10% progress, and one completed lab.
- Statistics showed one of nine labs completed, three confirmed stages, matching XP, and a completed Social Engineering module.
- A fresh mobile investigation at 390×844 completed its first stage with zero page-wide overflow. Its workspace contained no radio/checkbox quiz inputs.
- Lab search, difficulty filters, availability filters, upcoming views, result-table empty state, and page-refresh resume checked in the browser.
- Original artwork retained; new illustrations encoded as small WebP assets, with lazy loading below the first row.
- No browser warning/error logs during the tested flows.
- All browser learning actions used isolated databases, preserving the actual user's earned records.

## Previous: Part 2 integration

- All 12 automated tests pass, including the existing Dashboard tests updated to the required real zero-start data model.
- Validated migration of the original 3,070 XP profile: raw JSON archived, 230 genuinely earned XP and both completion flags preserved, unrecorded scores/time left unknown.
- Verified shared SQLite totals on both pages and atomic concurrent reward protection.
- Verified training timing ignores hidden/unfocused intervals and long missed heartbeats.
- JavaScript syntax checks pass for both controllers.
- Browser-verified Desktop (1672×1000), laptop (1366×768/900), and mobile (390×844) layouts, with no page-wide horizontal overflow. Mobile roadmap and table scroll within their own regions.
- Browser-verified navigation in both directions, ten-module selection, unavailable module notices, existing lesson/mission dialogs, saved score reports, filtering/sorting, search, and NEXO.
- Browser-verified cross-tab updates: completing a lesson in Statistics changed the open Dashboard from 0 to 80 XP and 0% to 10% without reload.
- Original artwork remains unchanged; a new optimized `training-lab.webp` asset was added.
- No browser warning/error logs during the responsive checks.
- All browser learning actions used disposable SQLite databases, separate from the user's preserved profile.

## Archived: Initial Part 1 checks

- Runtime: Python 3.10, FastAPI 0.135.1, Uvicorn 0.42.0.
- Four automated API tests passed: assets/search, lesson persistence with one-time XP, mission rewards with badge unlocking, and invalid input handling.
- JavaScript syntax passed `node --check`.
- Browser checks at 1672×941 (reference dimensions), 1366×768 (laptop), and 390×844 (mobile).
- Confirmed all nine image elements loaded. Optimized artwork totals approximately 571 KiB.
- Confirmed no page-wide horizontal overflow at mobile and laptop sizes. The journey intentionally scrolls within its panel on mobile.
- Confirmed incorrect lesson answer feedback, correct completion, 100% lesson progress, and +80 XP.
- Confirmed correct phishing mission submission, +150 XP, the ninth achievement, and completed mission status.
- Reloaded after completion and confirmed persisted total of 3,070 XP in the isolated browser test database.
- Confirmed search results open the matching mission, NEXO returns a relevant answer, the introduction advances through three steps, future-page navigation explains its availability, and the mobile menu opens.
- No browser warning/error logs during the laptop check.
- Browser reward tests used an isolated SQLite database. The delivered app profile retains its initial values.

The main local app remains available at http://127.0.0.1:8010. Isolated test servers are stopped after each stage.

## Settings integration — 2026-11-02

Superseded for the revised page by `SETTINGS_UPDATE.md` (2026-11-03): 44 Python and 2 Node tests pass. The detailed cross-page/theme/scale/accessibility/media test matrix, fixes and honest unsupported features are recorded there. Actual preference/exercise actions used an isolated SQLite file; no real-user progress was reset.

- All 33 tests pass with isolated SQLite databases; JavaScript syntax checks pass for the three updated/new controllers.
- Six additional tests cover default preferences, validated persistence, single-row updates, unchanged profile/rewards/progress, invalid input rejection, shared shell and old route compatibility, search, and new assets.
- Browser verified five tabs, keyboard tab navigation, live dark/light/contrast previews, scale, Save/reload and Cancel to saved settings, sound test, speech playback, and keyboard-help dialog.
- Saved preferences apply to the existing Learning Path; simplified map retains all eight module links and TTS adds a real reading button. No lab content was changed.
- Desktop and 390px mobile checks show responsive layout with no page-wide horizontal overflow; no browser warning/error logs in tested flows.
- Preference interaction tests used `work/settings-browser.sqlite3`; actual XP and learning data were preserved. No actual-user preferences were saved during testing.

## Leaderboard integration — 2026-11-02

## Achievements Hall — 2026-11-03

52 Python tests and 2 Node tests pass. See `ACHIEVEMENTS.md` for the shared badge/calendar integration, zero-start and real-completion test outcomes, concurrent persistence, legacy-time handling, shell/navigation checks and responsive/theme browser verification. All completion and preference interactions used isolated databases; no real-user XP was awarded during testing.

## Archived Leaderboard checks — 2026-11-02

- All 40 automated tests pass, including seven additional ranking tests; updated JavaScript syntax checks pass.
- Verified private local profile/empty state, per-profile reward and achievement consistency, student/teacher roles, ties, TOP-10 limit, visibility, university scoping and real weekly growth.
- Fixed-period tests cover UTC+6 Monday/month boundaries, undated legacy rewards and future timestamps. GET endpoints cannot award XP or create ranking memberships.
- Browser verified four scopes, keyboard tab navigation, refresh, profile/rule/reward dialogs, populated portraits/table and empty/university-missing states.
- Browser verified 390px mobile navigation and contained horizontal table scrolling. A screen-reader-only table label's containing block was corrected to prevent page-wide overflow.
- Existing saved light-theme settings render correctly on the ranking page; standard shared motion/focus preferences remain available. No warning/error browser logs were observed.
- Test competitors were inserted only into the isolated `work/leaderboard-browser.sqlite3` database, with explicit test names. No registered users or fake scores were added to the delivered application database.
