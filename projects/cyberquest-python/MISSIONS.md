# Missions and CyberQuest OS — 2026-11-16

`/missions` extends the existing FastAPI application. The shared sidebar, account header, NEXO card/drawer and existing pages are retained. The visual composition follows the supplied Missions reference: illustrated academy/agent scene, four floating neon islands, interactive age selection, three mission cards per age group, selected mission details, real completion ring and XP-based level ladder. Desktop uses three lower panels; mobile uses a two-column island grid and stacked panels. The previously removed search field remains removed.

## Sidebar correction

All navigation labels now use the existing self-hosted Inter font at 15.5 CSS pixels and weight 500. The family contains all Kazakh-specific glyphs. Rows are 52 pixels high with uniform 15-pixel horizontal padding, 13-pixel gaps and 23-pixel outline icons in 24-pixel slots. Only the long Labs label wraps. Existing sidebar widths, colors, active glow and NEXO card are preserved. The user's interface-scale setting remains supported.

## Practical missions

Each group starts with its first mission unlocked. Completion unlocks the next mission within that group; age selection is a learning-category choice and does not claim to verify age. All twelve scenarios are playable:

| Group | Mission | Computer operations |
|---|---|---|
| 10–12 | Жалған хаттың ізі | Inspect headers, quarantine suspicious mail, write an evidence report |
| 10–12 | Қауіпсіз пароль | Set a test passphrase, enable simulated MFA, revoke a foreign session |
| 10–12 | Қауіпсіз Wi-Fi | Scan networks, connect to the academy WPA3 network, disable open-network auto-connect |
| 13–15 | Жеке кеңістік | Read privacy audit, restrict a folder, revoke location permission |
| 13–15 | Сенімді жаңарту | Read manifest, verify a simulated checksum, install and restart |
| 13–15 | Жоғалған файлдар | Inspect snapshots, restore the clean copy, check recovered files |
| 16–18 | Цифрлық із | Inspect/filter logs, block the evidenced IP, revoke session, report |
| 16–18 | Қауіпсіз веб-қосымша | Read issue, repair a rendering function in the editor, run two output checks |
| 16–18 | Құпия кілт | Inspect/scan config, rotate a simulated key, save an environment-variable reference |
| 18+ | Оқиғаға жауап | Inspect incident, isolate station, block IP, restore snapshot, report |
| 18+ | Ең аз артықшылық | Read audit, edit service permissions, test allowed/denied operations |
| 18+ | Желі қалқаны | Read network requirements, configure HTTPS/SSH/default-deny, test connections |

Launch opens `/missions/{id}`, a windowed CyberQuest OS desktop with app icons, dock, minimize/close/maximize controls and a persistent objective checklist. It uses interactive virtual mail, files, settings, networks, logs, terminal, browser preview, editor, snapshots, key vault and permission tools. It is not a multiple-choice quiz. Terminal commands are an allowlisted parser; code is validated as text and never evaluated. No real device configuration, shell execution, outbound network access, package installation or real key rotation occurs. Password practice stores only a length/result, never the submitted phrase.

## SQLite and integration

The additive tables `mission_definitions`, `mission_runs`, `mission_events` and `mission_preferences` retain scenario definitions, per-student actions, objective state, completion timestamps and selected category. Existing tables and records are preserved. Mission starts resume the same run/training session. Server checks enforce dependencies, valid artifacts, unlocks and all required practical actions.

Completion writes atomically to the shared `rewards`, `completions`, `attempts`, training session and profile records using the unique `mission-os:{id}` reward key. Repeated/concurrent completion cannot grant XP twice. Shared Dashboard XP/level, Statistics history/reports/scenario totals, Leaderboard mission counts and Achievement Hall mission counters read those same records. Existing daily-exercise APIs and past daily rewards remain compatible; the shared Mission navigation now opens the new catalog. No screenshot completion, XP or rank values are seeded.

## Verification

- `py -3.10 -B -m unittest discover -s tests`: **85 passing tests**, including six Missions tests that complete every scenario, validate catalog/unlocks/resume/selection, concurrent reward safety, student isolation, invalid action order, cross-page totals, and non-executing terminal/editor behavior.
- `node --test tests/preferences-utils.test.mjs tests/ambient-music.test.mjs`: **5 passing tests**. Modified controllers pass `node --check`.
- Browser checks at desktop 1672×941 and mobile 390×844: age selection, locked card details, launch, full mail scenario, saved objectives on reload, 50 XP synchronization and unlocking the second mission, drawer navigation, responsive layout, uniform sidebar metrics and console inspection.
- All completion tests use isolated databases. Verified full project/SQLite backups precede implementation and each correction batch in sibling `outputs/backups/`.

## Artwork provenance

Built-in ImageGen generated an original transparent four-island atlas. The project stores optimized cutouts at `app/static/assets/missions/junior.webp`, `explorer.webp`, `advanced.webp` and `professional.webp`. Existing academy and platform illustrations are reused. The source atlas is retained in the Codex generated-images folder. No data or credentials were included in the prompt.

Final prompt: A single transparent game sprite atlas for CyberQuest Cyber Academy, not a UI mockup. Four distinct floating futuristic islands in a horizontal row, each entirely within one equal quarter of a wide canvas, transparent gutters, aligned baseline, equal scale, orthographic three-quarter view. Premium detailed anime sci-fi fantasy, crystalline floating rock undersides, controlled cyan/magenta neon bloom. First: emerald campus, cherry trees, hovering green game controller. Second: icy cyan academic campus, graduation-cap hologram. Third: purple/fuchsia coding campus, crystalline portal/spires, code-bracket hologram. Fourth: amber professional security base, satellite dish, gold shield/star hologram. No text, numbers, UI panels, labels, buttons, borders or background.
