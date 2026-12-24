# CyberQuest project status

## Sidebar NEXO card target — 2026-11-16

The user's clarification applies specifically to the NEXO robot card below Settings in the shared sidebar. Its design/markup is preserved; only its action changes to `nexo-page`, which navigates to the existing full `/nexo` page after saving active training time. It no longer opens a docked assistant alongside the source page. Other in-page assistant buttons, contextual bots, drawer behavior and page layouts are unchanged by this correction.

## Bottom NEXO launcher — 2026-11-16

The shared bottom NEXO launcher now links directly to `/nexo`, as requested, so every page opens the existing full assistant screen in one click. It no longer opens a docked drawer or compresses the source page. The launcher keeps its existing visual classes, icon and accessible name. The full NEXO page, history, sidebar card, contextual help controls and backend are unchanged.

The shared desktop sidebar is also interactive on `/nexo`: its old drawer-only inert condition was removed, while genuine mobile layouts retain the accessible drawer behavior. Browser checks confirm direct navigation from Dashboard, Learning Path, Laboratories and Missions to the full NEXO screen, with no drawer open and with working desktop sidebar navigation.

## Missions spacing and one shared sidebar — 2026-11-16

Missions now uses content-sized CSS Grid/Flex layouts instead of fixed hero/island/detail coordinates. Four age-group islands remain in one row on desktop with clear gaps; three bottom panels use 24px gaps at 1366×768 and 32px at 1920×1080. Descriptions, illustrations, metadata and launch buttons have independent grid space and padding. The page scrolls vertically instead of compressing into a viewport; smaller available workspaces stack panels and mobile islands reflow without horizontal overflow. Existing artwork, neon styles, OS functionality and Python/SQLite services are preserved.

The canonical sidebar markup remains in the shared `index.html` shell used by `render_page`. One `sidebar.css` component stylesheet and `sidebar.js` route controller now govern all pages. Obsolete Dashboard/NEXO-specific sidebar overrides were removed. All eight requested pages were visually inspected: 254px desktop width, Inter 15.5px/500 labels, 50px rows, 23px icons, identical active purple border/glow, clean inactive items, and exactly one correct active route. Original NEXO card markup is identical across pages; logo, background ornaments and independent navigation scrolling are retained. Mobile uses the same component as a drawer. NEXO retains its logo in the sidebar too.

Validation: desktop Missions at 1366×768 and 1920×1080 has a single four-island row, vertical document scrolling and no horizontal overflow. Sidebar screenshots and DOM measurements cover Dashboard, Learning Path, Laboratories, Missions, Achievements, Leaderboard, Statistics and Settings. Two existing reference-catalog regressions and five JavaScript tests pass; modified modules pass syntax checks. No Python service or database migration changed in this correction. A full review of the internal layouts of the other pages is explicitly deferred at the user's request; do not treat it as authorized work yet.

## Missions and sidebar — 2026-11-16

`/missions` now provides four illustrated age-group islands, twelve interactive missions, selected mission details, persistent unlocking/progress and the shared XP level system. Launch opens a practical windowed CyberQuest OS simulation with virtual mail/files/networks/terminal/settings/editor and related tools; every scenario is playable. SQLite state and the shared rewards ledger enforce one-time XP and student isolation. Existing pages, header and NEXO remain integrated. Navigation typography is corrected to Inter 15.5px/500, uniform 52px rows and aligned 23px outline icons, preserving sidebar width/colors/glow and NEXO. The prior statements that the Missions catalog is unfinished are superseded by this stage; real OS/device/network access is intentionally outside the simulator. 85 Python and 5 JavaScript tests pass. See MISSIONS.md.

## Typography and authentication composition — 2026-11-16

Revised the authentication panel following visual feedback: rounded glass surface, restrained edge lighting, heading before tabs, clearer vertical spacing, refined field/button styles and a two-column name/email row on desktop that stacks on mobile. Functional IDs, validation, sessions and redirects are retained. A self-hosted Inter variable font replaces mixed condensed/system fonts in authentication, shared navigation, Dashboard text and Learning Path labels. Kazakh-specific glyphs were checked against its cmap; its OFL license is bundled with the font. Reading preferences and the existing NEXO component styling remain preserved. Isolated authentication regression checks: 11 passing tests, with browser verification of desktop/mobile forms and page typography.

## Current authentication stage — 2026-11-16

The earlier statements that authentication is unimplemented are historical and superseded by this stage. `/login` is the first page for unauthenticated visitors. It has an original cinematic academy illustration, responsive glass/circuit panel, accessible working Кіру/Тіркелу tabs and a separate functional Демо режим button. Valid sessions skip the authentication page. The profile dialog now offers Шығу.

Python 3.10/FastAPI/SQLite provides salted scrypt password hashes, random server-side revocable sessions, expiry, HttpOnly/SameSite cookies, origin checks and attempt limits. One shared request identity scopes learning, labs, XP, achievements, statistics, preferences and NEXO. Browser preference caches are also scoped by profile. Existing page and NEXO designs are retained.

The first registered account claims the existing profile once, preserving its XP and saved records. Later accounts start at zero, and every demo entry creates a separate guest profile. No real account was created by verification: all registration, login and demo tests use isolated databases. 79 Python tests and 5 JavaScript tests pass. Browser checks cover registration, bad/correct login, remember option, password reveal, logout, demo access, valid-session redirect, desktop 16:9 and mobile layouts. See AUTHENTICATION.md for the implementation, migration and limits.

## Global architecture

CyberQuest: Cyber Academy is one interconnected platform. The current application is the starting point for all 13 sections. Its existing code, design, assets, routes, and working behavior must be preserved and extended incrementally. The workspace `AGENTS.md` records the user's global rules, including verified backups before every change and regression checks after each stage.

## Initial implementation — Part 1 baseline

- Dashboard in Kazakh with sidebar, header, illustrated welcome banner, learning journey, progress summary, quick navigation, mission card, continue-learning card, and achievement badges.
- Python 3.10 + FastAPI backend and local HTML/CSS/JavaScript frontend.
- Shared local demo profile stored in `data/demo.sqlite3`.
- Dashboard search and content dialogs.
- Short Firewall lesson with checked answers, saved progress, and one-time XP.
- Phishing training mission with checked answers, daily reward protection, and achievement unlocking.
- Local NEXO reference helper with a limited set of prepared answers.
- Responsive layout, mobile navigation, semantic progress indicators, keyboard interactions, and reduced-motion support.
- API regression tests and documented browser checks.

## Outstanding scope before Part 2

- Part 1 is not yet fully complete or accepted by the user. The next Dashboard changes must follow the user's specific feedback; no outstanding visual or functional requirement should be assumed resolved merely because a previous report said the build was complete.
- Full curricula, full laboratory environments, a mission catalog, leaderboards, and the other academy pages have not been implemented.
- Real authentication, account management, and per-user session handling have not been implemented. There is currently one shared local demo profile.
- NEXO is currently a reference helper, not a generative AI assistant.
- Several baseline statistics and previously earned achievements are illustrative demo data. The short lesson and mission persist actual changes to those demo totals.
- Cross-page integration remains to be implemented as new sections are authorized. All sections must reuse the same database, identity state, navigation, design system, NEXO component, and progress/reward services.

## Part 2 stage

Part 2 — **Статистика** — is implemented at `/statistics` within the existing FastAPI app. It reuses the canonical Dashboard shell, sidebar, topbar, NEXO, dialogs, search, and local profile. It adds a ten-module roadmap, active training card, scenario statistics, sortable/filterable detailed table, and actual attempt reports. Existing content opens from the new page; unfinished modules are explicitly unavailable.

Both pages now derive earned statistics from one shared SQLite service and event/reward tables. New profiles start at zero. Legacy raw data is archived and genuine completions/earned XP are preserved. The old seeded Dashboard totals are no longer displayed. Historical scores and durations remain unavailable where they were never recorded.

Twelve automated tests pass, with desktop, laptop, mobile, and cross-tab browser verification. Backups were verified before each implementation batch. See `PART2.md` for full implementation and remaining scope.

The earlier implementation list describes the initial Part 1 baseline. Its statement that baseline statistics are illustrative is superseded by this real-data integration. Part 1 remains unfinished until the user's outstanding Dashboard feedback is addressed. Authentication, generative NEXO, full lab environments, the other eight roadmap modules, and the other academy pages remain unfinished.

## Current stage — Part 3

**Зертханалар** is integrated at `/labs`, with nine illustrated cards and per-lab overview, challenge, and result-table views. The original sidebar/topbar/NEXO shell, existing routes, original assets, and stored results are preserved.

**Жалған хаттың ізі** is a complete three-stage hands-on phishing investigation using virtual emails, header analysis, log/DNS correlation, URL tracing, quarantine, domain blocking, and a written report. It uses no multiple-choice questions. Server-side evidence checks, feedback, progressive hints, real score/time tracking, resume, and one-time 250 XP are implemented.

The remaining eight lab simulations are explicitly upcoming and cannot award XP. Shared Dashboard and Statistics counters include real lab results, and the original daily exercise remains separate. Nineteen tests pass, with browser verification of the complete case, a real 93/100 result, cross-tab synchronization, NEXO continuity, and mobile behavior. See `PART3.md` for details and remaining scope.

## Part 3 visual correction — 2026-11-01

Following the user's design feedback, the lab catalog now follows the supplied reference's compact composition: three columns of short illustrated cards, titles/status/progress over the artwork, small difficulty tags, corner availability ribbons, and a full-width three-color action strip. Search is centered within the slate navy catalog panel. Existing CyberQuest branding, sidebar, topbar, NEXO, routes, scenarios, and SQLite records are preserved.

At the tested 1385px desktop viewport, all nine cards fit in three rows with approximately 166px card heights. Narrow screens use two or one column. This is a presentation change only; one complete lab and eight explicitly upcoming simulations remain the current content scope. Dashboard acceptance, authentication, and other previously listed unfinished work remain outstanding.

## Current stage — Part 4, 2026-11-02

**Оқу жолы** is integrated at `/learning-path`: an original cinematic banner, eight interactive floating-island directions, glowing SVG pathways, five working tabs, a current lesson panel, real shared progress/XP, and a data-driven radar. It reuses the shared shell, including the cleaned **Виртуалды зертханалар** sidebar link.

Thirty-two dedicated lesson interfaces support material, future video, and practice. Eight Kazakh intro readings are implemented, and the existing Firewall lesson, daily phishing exercise, and complete phishing lab are linked. Twenty-one lessons, videos, complex new exercises, capstone assessment, and certificate issuance remain explicitly unfinished.

Read acknowledgments, saved current lesson, real training time, and cross-page updates use the existing SQLite database and completion/reward services. Readings award no XP. Eight directions are a curated subset of the existing ten module IDs; shared totals and previous earned records are retained. Twenty-five tests pass, alongside responsive browser and navigation checks. See `PART4.md`. Earlier unfinished-scope statements are superseded only for the newly implemented Learning Path UI and readings.

## Current Learning Path revision — Informatics curriculum, 2026-11-02

The eight map modules now match the user's Informatics topics, ending with **Қорытынды жоба**. All 32 lesson interfaces have their own material, future video-player area, and independent in-page introductory exercise. Calculations, virtual log inspection, policy editing, ordering, redaction, and structured planning exercises work with server checks and SQLite persistence. No practice links or redirects connect these lessons to Virtual Labs.

Existing course results are preserved through a one-time historical credit/progress snapshot. New course activity is independent of future external lab completion; the common XP wallet and shared identity remain unchanged. Introductory practice awards no XP. The nine Virtual Labs and canonical sidebar/topbar/NEXO remain unchanged. All 27 tests pass. Complex exercises, video content, full capstone assessment, and certificate issuance remain unfinished. See `INFORMATICS_UPDATE.md`; earlier Part 4 external-content integration statements are superseded.

## Current stage — Settings, 2026-11-02

**Баптаулар** is integrated at `/settings`, with five functioning tabs, original neon city artwork, theme choices, scale and voice-speed ranges, typography, animation, simplified-learning, accessibility, TTS, subtitle and sound controls. It reuses the canonical shell and adds only its own sidebar/search entry. Live preview, Save and Cancel work with the existing shared SQLite profile; XP and learning results are untouched. All 33 tests pass. See `SETTINGS.md` for tested behavior and limits. Other languages, authentication/account editing, and previously unfinished content remain future work.

## Current stage — Leaderboard, 2026-11-02

**Көшбасшылар** is integrated at `/leaderboard`: an illustrated cyberpunk arena, data-driven three-agent podium and TOP-10 table, four ranking scopes, personal shared XP/level, weekly XP growth, public-summary dialogs and explicitly planned reward previews. The canonical sidebar's existing planned item now links to this page; shell, NEXO and all existing content remain intact.

The common SQLite profile/reward/completion data drives results. Future registered student/teacher memberships are prepared without introducing a separate identity or awarding system. No accounts are seeded and the local demo profile is excluded from public rankings, so the main app correctly shows an empty arena. All 40 tests pass, alongside empty/populated/responsive browser checks with isolated fixtures. See `LEADERBOARD.md`. Authentication, reward issuance, rank-history snapshots and earlier unfinished content remain future work.

## Current stage — Settings redesign, 2026-11-03

The existing Settings page now uses the new full-width six-panel reference layout with readable 14px+ controls. Platform-wide themes, 80–150% scaling, reading typography, motion/effects, simplified lessons, keyboard/accessibility helpers, honest Kazakh-voice TTS, native subtitle/sound controls, practice time adjustments and persistent Save/Cancel/Reset are integrated. 44 Python and 2 JavaScript tests pass, with desktop/mobile verification on isolated data. Existing art, routes, lab design and earned records are retained. See `SETTINGS_UPDATE.md` for the detailed check matrix and unsupported features; prior Settings range/voice limitations are superseded only as described there. Authentication, actual lesson videos, standalone Missions/Achievements catalogs and previously unfinished scope remain future work.

## Current stage — Achievements Hall, 2026-11-03

**Жетістіктер** is integrated at `/achievements`: original trophy-museum artwork, an interactive six-category mastery wheel, real overall/streak/XP/level/rank data, recent badges, searchable/filterable collectible gallery and detailed requirements/status/reward dialogs. It reuses the canonical shell, NEXO and preferences, and links to real Learning Path, labs, daily mission and Leaderboard interfaces.

The twelve existing badge IDs now use one shared achievement service and a durable SQLite earned ledger. Dashboard, Statistics and Leaderboard remain synchronized. Reading/practice evidence contributes to the common activity calendar; previously earned streak badges remain earned after a break. Historical dates are never fabricated. 52 Python and 2 Node tests pass, with zero-start/completion/persistence/navigation/theme/mobile browser checks on isolated data. Bonus rewards remain explicitly unfinished. See `ACHIEVEMENTS.md`. Earlier statements that the standalone Achievements page is unfinished are superseded; remaining Missions, authentication and content scope is unchanged.

## Virtual Labs visual redesign — 2026-11-04

The existing `/labs` catalog now has a cinematic city/character hero, purple glass cards in a responsive 3×3 grid, progress rings and three preserved working action links per lab. All original catalog data, scenario internals, APIs and SQLite records remain unchanged. Only the sidebar lab icon changes to the outlined Lucide FlaskConical. See `LABS_REDESIGN.md` for verification and limits.

### Virtual Labs reference fidelity correction

The catalog visual design now uses nine new versioned bright illustrations plus an anime skyline and chamfered SVG neon frames to follow the supplied reference more closely. Shared shell, full catalog data, internal simulations and SQLite remain unchanged. See LABS_REDESIGN.md and ASSET_PROMPTS.md.

### Virtual Labs surrounding scenery

Added the omitted reference details around the existing catalog: sakura clusters and petals, circuit-lit outer frame, reflective tiled floor, textbooks/laptop and headset props. These are independent inert decorations; original cards, routes and progress remain intact.

## Six-mode Settings and global preferences — 2026-11-04

The existing Settings page now follows the strict illustrated reference with seven tabs, a six-theme preview grid, three stacks of glass panels, holographic objects, sakura/castle banner, crystal/floor details and working extras. It reuses one sidebar/topbar/NEXO/profile shell. Dark, Light, High Contrast, Calm, Pastel and Focus use the shared preference service and global palette variables. Cursor size, neon brightness and original lightweight ambient music extend the persisted JSON settings without rewriting older records. All prior typography, accessibility, speech/subtitle/sound controls, supported learning timers and Save/Cancel/Reset behavior remain integrated.

The shared layer adjusts colors/effects without changing normal page layouts. Enlarged mobile lesson headers, tabs and dialog height were corrected for 150% zoom. Music is generated locally with four Web Audio sine voices; it never auto-starts, and other pages offer a small explicit play/volume control when enabled. Settings contains the full player. Authentication/account editing, actual lesson videos, eight upcoming lab simulations and other previously unfinished learning content remain outside this stage. See SETTINGS_SIX_MODES.md for behavior, checks and honest limitations.


### Settings reference detail correction — 2026-11-04

Completed the omitted reference ornaments: versioned castle/sakura banner, heading sparkles, new-theme badge, illuminated blue/violet glass rims, circuit corners, larger existing holograms, headset waveform and crystal/floor lights. The three stacks, all real controls, shared sidebar/topbar/NEXO and six palettes remain intact. General keeps a compact reference composition; extra explanatory notes and the sound test remain available in the relevant focused tabs. Named page containers fix narrow layouts without allowing card-size queries to force a three-column phone layout. Preferences, XP, learning and lab records are unchanged.


## Virtual Labs final gold-frame reference — 2026-11-06

The existing `/labs` catalog follows the latest supplied image: a full-width academy/agent scene, one canonical topbar with the existing brand/search/profile, difficulty tabs, grid/list switch, large 3×3 cards with gold corner caps and layered violet SVG frames, chamfered LAB tags and three original working links per card. The shared sidebar becomes an accessible drawer on this catalog only; the same NEXO button is positioned on the stage. Other pages and all laboratory interiors retain their previous layouts. No duplicate identity, navigation, backend, database or assistant is introduced.

All nine catalog IDs, names, difficulty values, descriptions, availability and stored progress remain unchanged. Nine new optimized topic illustrations plus one academy banner total about 468 KB. Earlier artwork remains preserved. Search and both difficulty controls filter real catalog data; availability filtering and actual completion summaries remain available. Eight unfinished scenarios remain explicitly marked as upcoming. See LABS_ARENA.md and ASSET_PROMPTS.md.

## NEXO assistant

`/nexo` uses the shared navigation, profile and preferences. The lab catalog and lab interiors can open a collapsible NEXO panel that shares the same SQLite conversation. Existing lab cards and routes are retained. The lab catalog's bottom mascot and flowers were removed at the user's request.

NEXO supports the nine lab briefs, 32 course lessons, and the existing daily mission. It reads saved activity to suggest next steps and explain failed checks. The app uses a local curriculum guide by default and labels those replies. To enable model-generated replies, run a local Ollama service with a model that supports Kazakh, set `CYBERQUEST_NEXO_MODEL` to its installed model name, and restart CyberQuest. NEXO calls only the local service at `127.0.0.1:11434`. If it cannot respond, the guide is shown with an explicit notice. Dictation requires browser support and microphone permission. Reading aloud uses the existing settings and requires an available Kazakh voice.

The shared launcher now opens a context panel across the academy, including the existing mission and Firewall dialogs. NEXO uses the active module, lesson, practice or lab phase for the introduction, recommended questions and replies. The offline knowledge base follows the academy syllabus and includes a general cybersecurity glossary. The SQLite profile stores suggestion visibility and panel size. History reset clears only NEXO messages and blocks replies that were still in flight when the history was cleared.

The server-side provider interface supports the existing local Ollama adapter. `CYBERQUEST_NEXO_PROVIDER=offline` selects the offline guide explicitly. `CYBERQUEST_NEXO_API_KEY` is reserved for a future authenticated provider and stays server-side. No hosted model provider is configured.


## Strict reference alignment and approved catalog order — 2026-11-06

The user explicitly approved changing the nine visible titles and ordering to the reference. The active catalog now has phishing, passwords/authentication, network security, malware, private-data protection/encryption, deepfake, social engineering, terminal/administration and incident response in that order. Existing IDs and earned records are retained. The earlier digital-trail brief is archived outside the nine-card list, with its original API/page links and records preserved. One upcoming social-engineering brief is added. A versioned additive metadata migration snapshots previous lab rows and never updates rewards, completions, attempts, runs or event evidence. Dashboard/Statistics count the nine active labs.

Reference-based decorative academy/agent scenery, a transparent NEXO mascot and a transparent metal frame replace the earlier reinterpretations. All text, code/difficulty badges, action links, controls and real XP/level stay functional HTML/CSS/JS. Fixed title line breaks match the supplied reference; unsupported content remains upcoming. Extra visible catalog footer controls were removed; availability remains in the existing dropdown. Global themes, responsive native frame fallback and reduced effects are preserved. 58 isolated Python and 5 Node tests pass; migration preservation, 27 browser links, filters, all six modes and mobile 150% were checked. See LABS_STRICT_REFERENCE.md.


## Main Dashboard reference correction — 2026-11-16

The existing home page now uses the supplied 1672×941 composition, with a measured sidebar/header, independently positioned agent and academy artwork, luminous beveled portal cards on a glass stage, circuit-trimmed status and summary panels, cyan/violet progress ring and holographic city floor. A transparent tablet-holding NEXO and hooded mission artwork are generated assets. Existing main controls, routes and the shared assistant remain the entry points. Other pages use their original shell styles. The mission card title is now «Жалған хаттың ізі» and opens the existing phishing mission.

Live XP, level, progress, season and activity continue to come from SQLite. The configured season title and genuine no-event state are displayed. No tournament registration, countdown or XP bonuses were invented to reproduce sample values. The illustrations are recreated artwork and are not pixel-identical extractions.

Verification: 68 Python and 5 Node tests pass. Browser checks cover desktop composition, search, five portal destinations, mission opening, NEXO opening, 390px mobile layout and drawer. Interactive checks use an isolated database. Three timestamped backups were verified with SQLite integrity checks and source hashes before editing phases.


## Shared NEXO restoration and home responsiveness — 2026-11-16

At the user’s request, the home page again uses the canonical sidebar NEXO card, original robot, labels and assistant launchers from the rest of the academy. All home-specific assistant CSS and DOM modifications were removed. Shared NEXO CSS/JS and all other page fragments match the pre-change source. The six home portal cards have no rotation.

The home stage and header now use workspace container dimensions, including the space remaining beside an open or expanded NEXO drawer. Container breakpoints reflow cards and summaries, summary panels grow with their content, and season labels/dates wrap. Browser checks cover 1900px normal/expanded NEXO, 110% and 150% saved interface scaling and 390px mobile. No horizontal page overflow or clipped checked portal/metric/season labels were found. The home NEXO card’s markup matches Settings exactly. 68 isolated Python tests pass.


## Shared search bar removed — 2026-11-16

The user requested removal of the top search bar from every page. Its markup is removed from the shared HTML shell, including the NEXO search trigger and Ctrl+K controller. Labs no longer depends on that input and retains difficulty/availability filters. The keyboard guide now describes the remaining shortcuts. The existing search API remains available for route compatibility.


## Header composition after search removal — 2026-11-16

The remaining account controls form a compact toolbar at the top-right of wide hero pages. The main artwork starts at the top of the workspace, removing the former empty search row. Home status cards and the learning/achievement/ranking side panels reserve room for the toolbar. Narrow layouts and larger interface scales use a compact normal-flow row, with a compact 46–52px mobile header. Legacy negative page margins are cleared in the integrated desktop layout. The NEXO room keeps its existing branded header.


## LAB-01 realistic investigation workspace — 2026-11-18

The case hub has a compact illustrated banner with real three-case progress.
Call and Telegram interiors now use a physical-phone simulation and native-style
messenger workspace. Uploaded ringtone, the original three spoken clips, local
microphone replies, guided tasks and server-checked decisions are retained.
The case plan, evidence archive, journal and TXT report now show the actual
per-student case actions in movable OS windows. The original technical email
report stays available. Kaspi's case renderer and the 3D room remain unchanged.

Nine isolated laboratory tests pass. Browser checks cover the complete three-case
flow, real audio/capture/playback, evidence, downloads, wrong choices, replay,
exactly-once 250 XP, persistence and four viewport sizes. See
LAB01_REALISTIC_WORKSPACE.md for checks and explicit limits.

