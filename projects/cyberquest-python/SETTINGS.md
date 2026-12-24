# Баптаулар — 2026-11-02

The new `/settings` page uses the existing FastAPI app, canonical sidebar/topbar, NEXO card, common profile, XP ledger, and SQLite file. A single sidebar link and global-search result open it. No existing page was rebuilt.

## Implemented

- Five keyboard-accessible tabs: Жалпы, Қолжетімділік, Оқу параметрлері, Дыбыс және тіл, Профиль.
- Illustrated dark, light, and high-contrast theme choices; 80–125% interface scale; 0.5–1.5× speech rate.
- Animation and reduced-motion controls, simplified Learning Path map, reading font and spacing, stronger focus, color-friendly patterned progress indicators.
- Optional keyboard-help dialog, screen-reader context, native text-to-speech for Learning Path material, video subtitle preference, quiet interaction sounds and a sound test.
- Live preview, Save to the shared SQLite profile, Cancel to restore the last saved values, and saved-preference synchronization between tabs. Default preferences preserve the original dark appearance.
- Shared read-only profile summary; no independent account or reward total.

`app/services/preferences.py` defines the validated preferences and persistence boundary. `app/api/preferences.py` exposes GET/POST `/api/preferences`. The additive `profile_preferences` table stores one settings object against the existing profile. GET returns defaults without writing a row. Frontend `preferences.js` manages applying and previewing preferences; `settings.js` provides the page controls. This separates the UI from persistence for future authenticated settings storage.

## Verification and limits

All 33 automated tests pass using isolated databases, including six Settings tests for validation, persistence, shared totals, shell reuse, assets, and old routes. Browser checks cover Save/reload/Cancel, the three palettes, all five tabs, keyboard tab controls, sound, speech, preferences applied to Learning Path, and 390px mobile navigation without horizontal overflow. The actual earned profile was not used for preference interaction tests.

Only Kazakh is enabled; other languages are visibly marked as upcoming. TTS availability and Kazakh voices depend on the browser and installed voices. Subtitle preference applies to videos that have subtitle tracks; lesson video content remains unfinished. Screen-reader support is based on semantic HTML and additional context, not a replacement screen-reader engine; no external assistive-technology compatibility certification is claimed. Authentication and account editing remain unfinished. Previous Dashboard, advanced lesson, certificate, and upcoming lab scope remains unchanged.

New optimized banner/light-theme WebP illustrations total approximately 126 KiB; the accessibility portrait reuses existing artwork. Prompts and provenance are recorded in `ASSET_PROMPTS.md`. The reference screenshot is not used as an application image or background.
