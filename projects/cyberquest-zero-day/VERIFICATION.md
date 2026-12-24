# Verification — 2026-10-21

**Part 1 baseline report.** The character/controller update and its 27-test result are documented in [PART2.md](PART2.md). The screenshot below predates the new rigged character; use `/preview/character.html` to inspect the current model.

## Automated tests

- **9/9 JavaScript tests passed.** They construct the actual procedural city and all seven interiors on the CPU, verify clear spawn points, separate landmark LOD origins, substepped wall collision, sliding, height-aware collision, bridge ramps, underpass ramps, road/tunnel separation, A* routes into all terminal rooms, bus waiting/resumption, timeline rewind, keyboard movement/jump, vehicle collision, and the NPC activity cycle.
- The NPC simulation observed `walk`, `chat`, `terminal`, `waitBus`, `bus`, `entering`, `inside`, and `exiting`; both buses departed their initial stops.
- **11/11 Python tests passed.** They cover all seven mission graders, unsafe/incorrect solutions, measured Cyber DNA, persistence across connections, isolated profiles, best-result preservation, concurrent saves, invalid requests, blocked runtime files, cross-origin rejection, and full ES-module responses on reload.
- Test databases were temporary or `work/city3d-qa.db`; test scores were not written to the production save.

Commands are in `README.md`.

## Browser verification

- Actual WebGL2 city loaded progressively in the Codex browser using locally bundled Three.js 0.186.1.
- **44/44 scene checks passed** in the QA profile: seven distinct exteriors, seven solid footprints, seven interiors with three terminals each, seven interior wall checks, seven mission-terminal interaction flows, bridge access, underpass access, bus stop/resume, animated billboard texture, rain off, adjustable rain, renderer availability, observed NPC activities, and zero runtime/shader errors.
- The QA scene runner moves the player between the seven locations and exercises the normal scene transition and interaction code. The separate controller tests exercise held movement keys, collision and jumping.
- The crime-lab terminal was opened using the **E key** in the browser. Evidence, causal link and theory were selected through the visible controls. Submission returned **100/100**, a saved result and an educational explanation.
- Day/night, dry/rain controls, intensity range and graphics selection were exercised. Day mode displayed `12:40`; rain intensity `0%` hid the effect. Night rain and puddle reflections were rendered during QA.
- Production diagnostics reported **Errors 0**. Observed frame-rate samples in this environment were approximately 45–60 FPS depending on viewport, quality and reflection update frames. These samples are not a hardware-independent performance guarantee.
- Settings panels now scroll within a small window; the diagnostics overlay does not intercept settings clicks.
- Normal reload was verified after fixing stale conditional module responses. The production page progressed beyond the loading screen with browser caching enabled.

## Production launch and data

- Production service: `http://127.0.0.1:8765`, loopback only.
- `launch.py` successfully started a background service; `/api/health` reported `cyberquest3d`, ready.
- The launcher detected installed `msedge.exe`; its app-window arguments were verified with a mocked browser launch: `--app=http://127.0.0.1:8765 --new-window --window-size=1440,900`.
- The game was opened and visually verified in the **Codex browser**. A separate native Edge app window was not opened/visually verified by the agent. Double-clicking `START_CYBERQUEST.bat` performs that launch on Windows.
- Original database contained **2 profiles and 12 results**. The import backup matched those original rows. The original profile/result rows remained unchanged. Production initially contained the same imported profiles/results, with subsequent 3D state in its separate database.
- Original database: `../CyberQuest/data/cyberquest.db`.
- Import backup: `data/imported_legacy.db`.
- New progress: `data/cyberquest3d.db`.

## Rendering boundaries

The city uses low-poly procedural geometry, instanced repeated objects, a procedural facade atlas, landmark LOD and frustum-cullable geometry bounds. Interiors are separate scenes created on first entry and reached with an E-key portal transition. Static collision uses conservative boxes; vehicle footprints are oriented boxes. Puddle reflections use one reduced-resolution planar reflection updated every third frame in balanced/high quality. Vehicle wetness uses material roughness and a shared environment map. Low quality disables planar reflections/shadows and reduces rain density.

Screenshot: `preview/cyberquest-city.jpg`.
