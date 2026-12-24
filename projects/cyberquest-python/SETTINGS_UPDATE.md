# Баптаулар — redesign and platform integration, 2026-11-03

The existing `/settings` page now follows the supplied full-width reference: illustrated hero, five tabs, six primary panels, lower sound/language area and a Save/Cancel/Reset footer. Visible settings text is at least 14px, with larger headings and touch-sized controls. Original sidebar, topbar, NEXO, profile/XP shell and all artwork remain in place. No screenshot is used as a page background.

## Implemented behavior

- Shared dark/light/high-contrast palette variables in `preferences.css`, applied to Dashboard, Statistics, Learning Path, lab catalog/investigation, Leaderboard, native dialogs, daily mission and achievement views. Illustrated hero/card surfaces retain dark overlays and readable text. Base page designs remain in their own stylesheets.
- 80–150% interface scale using browser CSS zoom, container-driven settings columns and effective-width navigation/layout handling. Enlarged phone layouts wrap hero actions, contain tab scrolling and allow sidebar scrolling.
- Real reading font (system/Arial/Georgia), 14–24px text size, line and letter spacing in Learning Path material/practice, the existing Firewall lesson, daily mission text and lab email content.
- Animation switch, reduced-motion preference and device reduced-motion support; a separate visual-effects switch removes decorative overlays. Simplified learning mode reduces lesson decoration and uses a plain interactive module grid without removing lesson controls.
- Keyboard tab/arrow/Home/End navigation, visible focus, optional stronger focus and help dialog, semantic controls/progress/status messages and optional extra screen-reader context. Turning optional helpers off does not remove base keyboard or screen-reader access.
- TTS speed 0.5–2× and selection from available Kazakh voices only. With no Kazakh voice or no speech API, controls show a truthful text fallback. No English/Russian voice is silently presented as Kazakh speech.
- Subtitle preference controls actual native subtitle/caption tracks, including tracks loaded after the player. Sound preference controls real short WebAudio interaction tones and an explicit test button.
- Optional 10/15/30-minute or unlimited Learning Path practice timers. The server snapshots the saved limit at practice start, resumes the same timer idempotently and refuses submission after expiry. Resetting the timer keeps the current form draft. Wall time continues across tab changes. These are restartable learning timers, not secure examinations. Existing lab scoring/timing and daily mission renewal rules are unchanged.
- Save persists against the existing SQLite profile. Cancel restores saved preferences. Reset previews defaults and requires Save to persist, without touching learning/XP. Older settings gain new defaults on read without rewriting the old record. The storage service accepts an internal profile ID for future shared authentication; clients cannot select another identity.

New additive SQLite table: `learning_practice_timers`, linked to existing training sessions/profile. New API: POST `/api/learning-path/lessons/{id}/practice/start`. Existing URLs and stored completion/reward data are retained. No dependencies or external service were added.

## Verification

44 Python tests pass, plus 2 Node tests. New checks cover legacy preference compatibility, 150%/24px/2× limits, invalid values and future-profile isolation, supported practice timer limits/resume/expiry/lesson-session binding, no XP/progress reset, countdown boundaries and Kazakh voice filtering. Existing lab/lesson/mission/leaderboard tests remain green.

Browser verification used only `work/settings-redesign-browser.sqlite3` for preference and exercise interactions:

| Area | Checked behavior |
| --- | --- |
| Settings | Five tabs, accessible controls, all visible labels at least 14px, live theme preview, Save/reload, Cancel, Reset/Save, 80% and 150%, keyboard help and tab navigation, sound test and honest missing-voice fallback |
| Dashboard | Dark/light/contrast, shared scale/persistence, readable illustrated hero, focus/navigation and preserved XP/progress |
| Learning Path | Eight module links, real 24px Georgia/line/letter spacing, simplified map/lesson views, motion/effects switches, practice timer and draft retention on restart |
| Virtual Labs | All nine cards, light/contrast surfaces, playable investigation/email typography, shared scaling, preserved lab UI and no changed scoring logic |
| Daily mission | Existing mission dialog, themed mail/options, real reading typography, keyboard operation and TTS fallback; no standalone mission catalog was invented |
| Achievements | Existing 12-entry dialog in light/contrast, keyboard opening and responsive dialog; no standalone achievement page was invented |
| Statistics/Leaderboard | Shared contrast/scale and readable surfaces, no artificial ranking users or earned totals |
| Native subtitles | `showing` → `disabled` verified on a separate QA-only VTT track fixture and synchronized from Settings; the fixture is outside the delivered app |

390px phone testing includes 150% Settings, Dashboard, Learning Path, Virtual Labs, mission and achievement dialogs. Observed hero-action clipping and Learning Path/lab heading overflow were fixed and rechecked. The root scroll width matched the client width. Desktop testing uses the reference-width viewport. No warning/error logs were observed in the final tested flows.

## Honest limitations

This device exposed no installed Kazakh speech voice, so actual Kazakh audio playback could not be verified; the unsupported state and voice-filter tests were verified. No voice pack was installed. Lesson videos are still unfinished, so subtitle integration was tested using an isolated native-track fixture, not claimed as completed video content. Screen-reader semantics, focus and keyboard behavior were checked, but no NVDA/JAWS compatibility certification is claimed. Only Kazakh UI is enabled. Standalone Missions/Achievements catalogs, authentication/account editing and previously unfinished course/lab content remain outside this stage.
