# Көшбасшылар — 2026-11-02

`/leaderboard` adds a cinematic ranking arena inside the existing FastAPI application. It reuses the canonical shell, sidebar, topbar, NEXO card, preferences, profile and XP services. The former planned navigation item is now a real link; global search also opens the page.

## Implemented UI

- Four keyboard-accessible ranking tabs: overall, weekly, monthly, and the current account's university.
- Three HTML podium positions with medals and character-avatar artwork when real eligible participants exist. Vacant positions show labelled holographic silhouettes, never invented users or sample scores.
- TOP-10 table with rank, student/teacher role, level, earned XP, completed missions, lifetime achievements, and a working public-summary dialog.
- Real personal XP, level and next-level progress from the shared profile; public rank remains absent until that profile is registered and eligible.
- Three explicitly planned reward previews, reward explanation, ranking rules, refresh, weekly XP growth, and a Learning Path link.
- Responsive layout, a locally scrolling mobile table, subtle motion respecting reduced-motion preferences, and the existing dark/light/contrast themes.

## Data and future account integration

GET `/api/leaderboard?scope=overall|weekly|monthly|university` is read-only. Rankings use existing `profile`, `rewards`, `completions`, training, and achievement rules. `progress.summary()` now accepts an internal profile ID and existing connection; its default remains the same shared local profile. A consistent SQLite read transaction prevents separately calculated totals from drifting during a response.

The additive `ranking_memberships` table links an existing profile to a future registered student/teacher account, university, public visibility and one of three local avatar choices. It creates no accounts and inserts no membership rows. There is no public endpoint to register a profile, change membership, fabricate XP or claim rewards. A future shared authentication service must provision this link and supply the authenticated identity centrally. This stage does not implement authentication.

The current local demo profile remains private and is not treated as a registered ranking participant. Therefore the delivered main database displays a polished empty ranking while keeping the user's genuine personal XP. No demo competitors or screenshot values are seeded. Test participants exist only in isolated test databases outside the application.

Overall XP uses the common reward ledger, including preserved undated legacy XP. Weekly/monthly XP and mission counts use timestamped rewards within the selected UTC+6 calendar period, ending at the server's current time. Weeks begin Monday; months begin on day one. Level and achievements always use lifetime totals. Equal XP gives equal competition ranks (1, 1, 3), with profile IDs providing stable row order. University scope is derived from the current membership, not a client-supplied university. Weekly growth compares earned XP this calendar week with the preceding calendar week; no rank-movement numbers are invented.

## Verification and remaining work

All 40 automated tests pass, including seven additional ranking tests covering zero-state/private demo behavior, genuine shared totals, per-profile achievements, student/teacher roles, period boundaries, legacy timestamps, ties, visibility, TOP-10 limit, university filtering, growth, invalid scope, shell/search/assets and old routes. Browser checks cover empty and populated states, four tabs, keyboard selection, details/rule/reward dialogs, refresh, navigation, light theme and a 390px mobile table without page-wide horizontal overflow. Populated checks use clearly named test accounts in `work/leaderboard-browser.sqlite3` only.

Authentication, account provisioning/editing, university verification, reward issuance, season administration and rank-history snapshots remain future work. Reward previews award nothing and promise no extra XP. Earlier unfinished Dashboard, lab, lesson/video and certificate scope remains unchanged.

New WebP artwork: `app/static/assets/leaderboard/arena.webp` (original cinematic environment) and `agents.webp` (three selectable fictional avatar portraits), approximately 267 KiB total. The supplied screenshot is not an application background. Generation prompts and provenance are recorded in `ASSET_PROMPTS.md`.
