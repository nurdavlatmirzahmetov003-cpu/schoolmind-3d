# Part 2 — Nova and third-person controller

The existing city, seven buildings, interiors, missions, traffic, population, weather, voice clips and progress service remain in place. The earlier primitive player has been replaced by a textured, skinned **Agent Nova GLB** with a violet cyber suit, detailed face/hair, rig-mounted armor and wrist terminal.

## Play

Double-click **START_CYBERQUEST.bat** in this folder. The launcher opens a separate Edge/Chrome app window. If the older game is already open, refresh its window once to load Part 2. Existing progress is preserved.

| Control | Action |
|---|---|
| WASD / arrows | Move relative to the camera |
| Shift | Sprint, with acceleration and braking |
| Space | Jump; gravity and landing follow automatically |
| Click the game view, then move the mouse | Capture mouse and smoothly orbit the camera |
| Right-button drag | Orbit with a free cursor; also available as a fallback |
| Mouse wheel | Change camera distance |
| E | Interact with a nearby door, NPC, terminal or mission object |
| Esc | Pause, freeze the world/animations, release the mouse; return from an open panel |
| Resume button | Resume and recapture mouse |
| M | Existing district map |

Camera distance (2.4–12 m) and sensitivity (0.35–2.5×) are in **Орта**. Preferences are saved in local browser storage. A browser that disallows Pointer Lock can still use cursor movement within the canvas after clicking, or right-button drag. Normal Edge/Chrome supports unbounded captured mouse look after a user gesture.

## Implementation

- `src/character.js`: GLTFLoader, genuine SkinnedMesh, AnimationMixer, 0.18 s crossfades, blink, subtle hair motion. Clips: **Idle, Walk, Run, Jump, Fall, Land, TurnLeft, TurnRight, Interact**. Speed controls locomotion playback; jumping/landing and interaction select their actual states.
- `src/movement.js`: acceleration, braking, normalized diagonals, camera-relative direction, gravity, coyote time, jump buffering, ground/ceiling detection, fixed substeps and static/dynamic collision. Approximate standing capsule: radius 0.32 m, height 1.72 m.
- `src/player-camera.js`: damped rotation/following, zoom, sensitivity, overhead/low look angles, immediate wall/vehicle retraction and damped extension. Ray tests use conservative expanded collision bounds.
- `src/companion.js`: rounded CY-BOT, hover, expressive eyes/head, follow steering, local A* rerouting and collision avoidance, contextual dialogue through the existing radio UI.
- `src/player.js`: input, mouse capture/release, facing, state selection and coordinated teleports/scene changes.
- `src/main.js`: integration with existing city and missions, pause lifecycle and camera settings. Opening panels releases the mouse. Esc and loss of focus cannot leave movement keys stuck.

The camera can orbit a stationary character to reveal her face; movement then turns her toward the camera-relative travel direction. CY-BOT follows physical routes around obstacles. Entering a building, starting a tour, changing profile or returning to the plaza resets player, companion and camera together.

## Laptop performance

One local **2.25 MB** GLB, **27,810 triangles**, **26 mesh primitives**, **16 compact embedded textures** and a real rig. Material batches are merged and unused geometry/morph data removed. Low quality updates skeletal animation at 30 Hz while retaining smooth controller/camera updates. Existing adjustable graphics and adaptive low quality remain available. No background avatar download or avatar service runs during play.

## Verification

**Final result: 27/27 automated tests passed** (16 JavaScript + 11 Python); JavaScript syntax check passed. The browser scene runner previously passed **44/44** checks with the new model loaded.

Run the full local suites:

```powershell
node --no-warnings --loader ./tests/three-loader.mjs --test tests/city.test.js tests/player.test.js
..\CyberQuest\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py" -v
```

`tests/player.test.js` decodes the actual GLB geometry, skin and animation buffers and exercises the actual motor, camera and companion. CPU tests substitute a one-pixel texture decoder; real textures were separately rendered in the browser.

Visual inspection page: `http://127.0.0.1:8765/preview/character.html`. It displays the actual runtime model and provides an animation selector, front/back view and orbit controls. It does not modify progress.

The isolated QA city ran all **44/44** existing scene checks with Nova loaded. Browser diagnostics showed **Errors 0**, the correct nine clips and approximately 60 FPS samples at the in-app viewport. Esc visibly opened pause; simulation and mixer time remained unchanged while paused. These observations do not guarantee the same FPS on every Core i5 configuration.

The Windows launcher created a native Edge window titled **CyberQuest — Living 3D City**. Native UI inspection then stopped because the computer-use tool could not determine the browser URL with sufficient confidence. Its native mouse/keyboard operation was therefore not fully visually verified by the agent. The code and browser checks above remain available for review.

Model provenance: `CHARACTER_CREDITS.md`; binary manifest: `assets/characters/nova.manifest.json`.
