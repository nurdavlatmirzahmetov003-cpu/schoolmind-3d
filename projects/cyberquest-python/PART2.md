# Part 2 — Статистика (Learning Progress)

Open `http://127.0.0.1:8010/statistics`, or choose **Статистика** in the existing sidebar.

## Implemented

- Ten CyberQuest cybersecurity roadmap modules, with selected, available, completed, and unavailable states.
- Active training card with original cyber-laboratory artwork, actual completion, recorded time, and attempt count.
- Scenario performance: completed scenarios, average recorded score, achievements, and best recorded score.
- Detailed ten-module table with completion, content availability, result, best score, and recorded duration. Filtering and column sorting operate on the real records.
- A report dialog listing the latest 100 recorded answers, with dates, results, and scores.
- The existing Firewall lesson and phishing exercise open from the training card. Their checks and reward rules are preserved. The other eight modules honestly state that their content is unfinished.
- The existing Dashboard HTML remains the canonical shell. The Statistics route replaces only its `<main>` content. There is one sidebar, topbar, NEXO card, dialog system, search controller, and profile state per page; none is copied from the reference site.
- Updates synchronize across pages, after reload, and across open tabs through refresh notifications. SQLite is the authoritative source; browser storage is not used as a competing progress database.

## Real data and migration

New profiles start at **0 XP, 0 completed modules, 0 achievements, 0% progress, and 0 recorded scores/time**. Unmeasured individual scores and durations display `—`, rather than invented values.

The original Part 1 release seeded illustrative totals. A versioned migration archives its exact JSON in `legacy_profiles`, removes the known 2,840 XP demo baseline from earned totals, and preserves actual completion flags and earned rewards. The existing profile had genuinely completed the Firewall lesson and phishing exercise, so it retains **230 earned XP** and those two completions. Historical scores and durations were never stored and are not fabricated. A verified pre-migration backup is also retained outside the app directory.

Both pages derive progress, XP, streaks, and achievements from the same records. Overall progress is the mean completion across the ten current roadmap modules. Each of the two available modules currently contains one short learning activity; future content can extend those modules without creating another platform or user profile.

New answer submissions record a score of 100 for the correct answer and 0 for an incorrect answer. Scenario averages include actual recorded phishing submissions. Completing the Firewall lesson awards 80 XP once; the phishing exercise awards 150 XP once per UTC+6 day. Unique reward keys and SQLite transactions prevent concurrent double awards.

Duration tracking records visible, focused training sessions using server timestamps. Focus/visibility changes pause accounting; a missed interval longer than 20 seconds is not added. Unknown historical time remains unknown. This is measured reading/exercise time, not a claim that a separate virtual lab has been implemented.

## Shared database additions

- `modules`: the ten-module catalog and available content mapping.
- `completions`: unique completed content per profile.
- `rewards`: idempotent earned-XP ledger.
- `training_sessions`: measured activity time.
- `attempts`: actual answer outcomes and scores.
- `legacy_profiles`: exact pre-migration profile archive.

The existing `profile` table and `data/demo.sqlite3` file remain in use. No separate Statistics database is created. Browser tests use disposable databases under the workspace `work/` directory.

## Remaining work

The other eight modules, full laboratory environments, remaining academy pages, real account authentication, and generative NEXO integration are unfinished. Part 1 remains subject to the user's remaining Dashboard feedback. This stage implements the requested Statistics page and its shared-data integration, not the remaining academy sections.

## Verification

Run from the project directory:

```powershell
py -3.10 -m unittest discover -s tests -v
```

All 12 tests pass. They cover existing answer checks, search, assets, persistence, fresh zero state, shared totals, one shell per page, unavailable content, recorded durations, focus pauses, migration, daily reward rules, and concurrent reward protection. JavaScript syntax checks pass.

Browser checks cover existing navigation and dialogs, roadmap selection, honest unavailable states, lesson and scenario completion, score reports, filtering/sorting, search, NEXO, live cross-tab XP updates, and desktop/laptop/mobile layouts. Confirmed a fresh Dashboard remained at 0 XP until a lesson was completed in another tab, then updated to 80 XP and 10% without reload.
