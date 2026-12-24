# Virtual Labs — latest reference implementation

The final user-supplied gold-corner design is the visual source for this stage. `/labs` remains part of the same FastAPI application. The existing canonical topbar, brand, profile, search, sidebar and NEXO are reused; the catalog presents the sidebar as a drawer and places the same assistant on its illustrated stage. Interior routes and every other page keep their prior shell.

The catalog uses real HTML cards and action links, code-native SVG metallic frames, gold caps, chamfered controls, native filters and shared theme variables. Original illustrations provide scenery and lab objects only. No screenshot is used as a static interface or background. The original nine IDs, names, descriptions, difficulty levels and SQLite data are retained even where reference example labels differ. New art follows each existing laboratory topic.

## Behavior and verification

- Three real links on all nine cards: Overview, Challenges and Results, using existing routes. All 27 links were opened in the browser and showed nonempty content with one shell.
- Difficulty tabs and the dropdown synchronize; results: 4 initial, 3 medium, 2 advanced. Availability filter: 1 playable and 8 upcoming. Search returns the real terminal lab; an unmatched search shows a truthful empty state.
- Grid/list views, existing drawer, Escape, keyboard focus and NEXO dialog work. Progress bars use API values and accessible descriptions; actual state is also shown on card hover/focus.
- All six shared modes tested on the catalog: 9 cards, no horizontal document overflow. High Contrast intentionally omits decorative images; lazy hidden images do not need loading.
- Responsive desktop 3×3, tablet two columns and phone one column. 390px / 150% checked for title fit, action text fit and overflow. Scaled drawer width is bounded to the actual viewport.
- Existing isolated backend tests exercise the playable investigation, idempotent XP/completion synchronization and all existing routes. Main user data is not used for completion tests.

## Assets

New card illustrations: `app/static/assets/labs/reference-v5/` (9 WebP files, 278,390 bytes total). Academy/agent banner: `app/static/assets/labs/reference-v4/academy-arena.webp` (189,350 bytes). Exact built-in imagegen prompts are recorded in ASSET_PROMPTS.md. Existing images remain intact. Frames and controls have no external runtime dependency.

## Existing unfinished scope

Only the phishing investigation is playable; the other eight simulations remain upcoming. This stage does not implement new lab interiors, account authentication or new reward rules, and does not fabricate ranks, levels or XP from the example screenshot.
