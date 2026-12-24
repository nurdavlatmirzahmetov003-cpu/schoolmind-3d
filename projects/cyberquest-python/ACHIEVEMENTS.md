# Жетістіктер — 2026-11-03

The new `/achievements` page extends the same FastAPI application and canonical sidebar/topbar/NEXO shell. The existing sidebar item and achievement search/action now open this page. Existing short lesson, daily mission, badge-detail and legacy achievement-dialog code remains available; no learning or lab page was rebuilt.

## Implemented

- Original illustrated trophy museum, HTML progress/streak panels, interactive six-category holographic wheel, layered rank pedestal and collectible badge gallery.
- Twelve existing achievement IDs retained in their original order, with six categories, earned/locked status, real requirement progress and accessible details.
- Search, earned/locked filters, category selection, gallery pagination, keyboard category navigation, recent achievements and related Learning Path/Labs/daily mission/Leaderboard navigation.
- Shared real XP, level, next-level progress and eligible public ranking. The local unregistered profile has no invented public rank.
- Shared dark/light/high-contrast, reduced-motion and interface-scale preferences. Phone layouts and 150% scale were checked; category text overflow was fixed.

## One source of truth

`app/services/achievements.py` now owns the achievement catalog and criteria. Dashboard and Statistics use its compatible `achievement_data()` adapter; Leaderboard uses the same evaluator with its profile ID and existing SQLite connection. The new `earned_achievements` table stores earned badge IDs, evidence-derived timestamps and observation metadata against the existing profile. Badge reconciliation is idempotent, including concurrent calls, and never adds XP or rewrites completion/reward data.

Existing earned conditions are retained. Formerly disconnected web-practice and ten-lesson criteria are now connected to actual course records. The old first-lab IDs both retain their first-completed-investigation condition; they do not imply a new CTF flag scenario. Firewall completion continues to qualify the existing network badge, and a fully completed network module also qualifies it. The all-module badge still requires all ten shared catalog modules, with unfinished content explicitly noted.

`app/services/activity.py` supplies a common UTC+6 calendar for current/best streaks and the weekly tracker. Recorded answers, acknowledged readings, completed content and practice attempts count; opening a page does not. Dashboard streaks now use this same calendar. Previously earned seven-day badges survive a later broken streak. No synthetic reward, activity day or account is inserted.

Unknown historical unlock times remain null and display **Уақыты тіркелмеген**. The current observation time is never presented as the original achievement time. Known first completion, fifth correct check, tenth reading, seven-day milestone and XP-threshold evidence is used when available. The three most recent earned records are shown, with undated historical records clearly labelled.

GET `/api/achievements` provides the hall data; GET `/api/achievements/{id}` provides details. There is no public unlock/claim/XP mutation endpoint. Optional future bonus XP, cosmetic items and collection-set rewards are explicitly unfinished and award nothing in this stage. Rank/level uses the common wallet rather than a separate achievement balance.

## Verification

52 Python tests and the existing 2 Node tests pass. Eight additional tests cover fresh zero profiles, cross-section updates, genuine reading/practice/lab criteria, durable streak badges, historical dates, known XP-threshold time, concurrent idempotence, per-profile isolation, shared shell/routes/search and assets. Tests use isolated SQLite databases.

Browser verification used `work/achievements-browser.sqlite3` only. A fresh profile displayed 0 XP and 0/12 badges. Completing the existing Firewall lesson through the UI produced 80 XP and two earned badges; completing the daily mission produced 230 XP, three badges, 25% achievement progress and a one-day streak. Reload preserved the results. These are test outcomes, not seeded data in the main app.

Also verified: wheel/category filters, keyboard End navigation with focus retention, pagination, search/no-results/reset, badge requirements/reward/status dialogs, real Learning Path and lab links, dark/light/high-contrast, reduced-motion stopping the wheel, and 390px phone layout at 150% scale. The hall and badge dialog had no page-wide horizontal overflow after fixes. No warning/error browser logs were observed in final tested flows.

## Remaining scope

Extra achievement XP, inventory/cosmetic delivery, collection-set bonuses and advanced seasonal rewards are not implemented and are labelled as such. Authentication, public registration, a standalone Missions catalog, advanced lesson exercises/videos and previously unfinished academy content remain outside this stage. The daily mission is linked through its existing real dialog. Part 1 remains unfinished pending the user's outstanding Dashboard requirements.

New optimized assets total approximately 294 KiB: `app/static/assets/achievements/hall.webp` and transparent `badges.webp`. Both were generated as original artwork with the built-in imagegen tool; the sprite atlas was edited to remove its backdrop, preserving alpha. The supplied screenshot is not bundled or used as an application background. Full prompts and provenance are in `ASSET_PROMPTS.md`.
