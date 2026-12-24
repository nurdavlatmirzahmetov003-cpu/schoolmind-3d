# Баптаулар: six global modes — 2026-11-04

This stage supersedes the three-theme UI described in SETTINGS_UPDATE.md. It extends the same FastAPI app, SQLite profile and existing settings API. No learning data is seeded/reset and no second sidebar, identity or database is introduced.

## Visual implementation

The existing Settings route uses the supplied reference composition: a castle/sakura/moon hero, seven keyboard-operable tabs, six illustrated theme choices, three stacks of glass panels, holographic cubes/book/accessibility/globe/headset details, circuit corners, crystal foreground, reflective floor and Save/Cancel/Reset footer. All headings, controls, data and effects are real HTML/CSS/JS. Existing shell, branding, NEXO and XP area remain shared. At narrow effective widths the same content stacks and controls wrap.

Nine separately generated optimized WebP assets add about 231 KiB; original assets remain intact. Built-in imagegen prompts and exact project paths are recorded in ASSET_PROMPTS.md. Existing light/dark preview art, sakura and headset art are reused. The moon, circuit lines and floor use CSS/SVG graphics.

## Shared appearance contract

| Saved mode | Behavior |
| --- | --- |
| dark / Түнгі | Default dark purple, glass panels, violet/cyan accents |
| light / Жарық | White, lavender and blue with dark readable text |
| contrast / Жоғары контраст | Black/white surfaces, clear yellow actions and outlines |
| calm / Тыныш | Muted blue/teal palette, disabled decorative effects/motion, capped neon |
| pastel / Пастель | Soft pink/lavender surfaces with readable plum text |
| focus / Фокус | Minimal pale neutral/blue surfaces; reduced imagery, no unnecessary motion/glow |

Shared variables live in preferences.css/themes.css; page-level palette selectors also support the light-based Pastel/Focus modes. Colors, reading text, cards, charts, native dialogs, NEXO and effects follow the same preferences. Normal page layouts remain in their existing stylesheets. Illustrated surfaces retain contrast overlays where needed. Effective Calm/Focus reductions do not erase the user's individual animation/effects choices.

## Working settings

- Live theme preview; SQLite Save; Cancel restores the latest saved preferences; Reset previews defaults and clearly requires Save to persist. Old preference JSON gains additive defaults on read without rewriting existing values. Existing routes/tab URLs remain compatible.
- 80–150% interface scale, system/Arial/Georgia reading fonts, 14–24px reading size, line/letter spacing in actual materials, supported practice text, daily mission and lab email content.
- Animation, visual-effects and reduced-motion switches; stronger visible focus, keyboard helper, screen-reader context and color distinction option. Basic semantics/keyboard access remain available even if optional helpers are off.
- New 0–100 neon brightness and normal/large/extra cursor sizes. Native SVG cursors require no external package.
- Simplified Learning Path interfaces and preserved 10/15/30-minute or unlimited practice timers. Limits are snapshotted by the backend at practice start; existing lab scoring/timing is unchanged.
- Adjustable TTS speed and available Kazakh voice selection. Voice availability is honestly reported.
- Subtitle preference controls native caption/subtitle tracks. Sound effects use real short Web Audio tones and an explicit test button.
- Original lightweight ambient music uses four quiet sine voices with slowly changing chords. It creates no AudioContext and starts no voices merely because the saved setting is enabled. Explicit Play/Pause and volume controls work in Settings; other pages show a compact player only when enabled. A new page needs explicit Play again. Page exit stops/closes audio resources. No network music download or heavy audio dependency.
- Six extra action buttons open real controls/help; the settings export downloads a JSON copy of preferences only, without XP/profile/learning data.
- The profile tab remains a truthful shared local profile; authentication/account editing is not invented. Only Kazakh is enabled; unfinished language options remain disabled.

## Verification

- 56 isolated Python tests and 5 Node tests pass. Coverage includes all six saved modes, new field boundaries, migration compatibility, shared/future-profile isolation, no rewards/progress mutation, original lesson/lab/mission/timer behavior, music no-autostart, explicit audio start/stop and unsupported-audio fallback.
- Browser: 108 desktop main/lesson/lab-overview visits across six modes plus 102 lab results/upcoming-challenge visits; no missing content, duplicated shell or horizontal document overflow.
- NEXO and daily mission dialogs checked in all six modes, including real reading font styling.
- Preview/Cancel, Reset/Cancel, Reset/Save/reload, preference export and tab Arrow/Home/End interactions verified. Music enable stayed paused until Play; Play/Pause, volume and Cancel were verified. Neon=0 removed glow; large cursor applied the real shared cursor asset.
- Georgia 24px, wide line spacing and expanded letters applied to a real lesson. Saved 15-minute timer appeared on the lesson-specific practice interface. No practice completion was submitted to the main database.
- 390px phone, 100%/150% scale tested. Found and fixed clipped Settings heading/labels, enlarged lesson-title overflow, lab tab overflow, and oversized native dialogs. At 150%, the NEXO dialog is bounded inside the screen and scrolls internally. Calm/Focus preserve the same module/card structures.
- Native subtitle tracks changed showing → disabled → showing on a QA-only VTT fixture outside the delivered app. The fixture is not represented as completed lesson video content.
- Existing JavaScript and assets outside the authorized settings/theme integration remain intact; other-page CSS changes are limited to shared palette selectors and necessary enlarged-mobile fixes. Existing XP, completions and lab records are not reset. Main preference interactions were not used for test fixtures.

## Honest limitations

This device exposes no Kazakh speech voice; actual Kazakh spoken playback could not be verified. The UI displays the fallback and filters available voices correctly. Actual lesson videos are unfinished, so subtitles are functional for media with tracks and verified using the isolated fixture. No screen-reader certification with NVDA/JAWS is claimed; semantics, keyboard order, focus and native dialogs were checked. The standalone Missions catalog, account authentication/editing, eight upcoming lab simulations, certificates and advanced course content remain unfinished as previously documented. No new reward logic or sample XP was added.

Final laptop polish: the three-column composition is retained at a 1280px viewport (about 963px content width); each card responds to its own available width. The seven-tab strip scrolls instead of allowing labels to overlap. At 390px and 150%, headings, labels and Save/Cancel controls fit with no document overflow or label/switch overlap. Decorative image clipping is intentional where an image crosses its card edge; controls remain inside the surface. The complete Settings player is used on Settings, so the shared mini player cannot cover Save/Cancel. Final browser warning/error logs were empty.


## Reference detail correction

Added the omitted title sparkles, new-theme badge, stronger blue/violet rim lighting, circuitry, headset waveform, floor lights and larger crystal scenery. A new original academy/sakura banner lives at `app/static/assets/settings/reference-v4/academy-banner.webp`; earlier artwork remains preserved. General is compact while focused tabs retain explanatory notes and the sound-test button. Named page-width containers restore one column on phones; all six phone modes and 150% scale were checked for document overflow and label/switch overlap. Screenshot statistics remain the real shared profile values. The earlier TTS/video/account limitations above are unchanged.
