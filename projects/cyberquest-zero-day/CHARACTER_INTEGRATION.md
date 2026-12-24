# CyberQuest: ZERO DAY — downloaded character integration

The existing CyberQuest3D project now loads the supplied character.glb using
Three.js GLTFLoader. The city, lighting, UI, interiors, missions, traffic,
pedestrians, weather, saved profiles and Python 3.10 backend are retained.
The robot is disabled independently of the player and is not instantiated.

## Run and controls

Double-click START_CYBERQUEST.bat in the existing project or extracted package.
If an existing browser tab is already open at http://127.0.0.1:8765, reload it
to load the updated source. The launcher prefers Python 3.10. The standalone
package includes backend_legacy for the original progress engine.

- WASD / arrow keys: camera-relative movement, with acceleration and braking.
- Shift: run (6.4 units/sec; walk speed is 3.2).
- Click the scene and move the mouse: look. Right-drag also controls the camera.
- Mouse wheel: camera distance. Existing camera settings are retained.
- Space: jump. Gravity, ground contact, ceiling checks and landing are active.
- Esc: pause and release mouse. E, map, settings and mission controls are retained.

## Important animation limitation

The supplied file contains zero skins, bones or animation clips. The character
moves, turns and jumps with the controller, while retaining its authored pose.
There is no skeletal walking, running, idle or jumping animation to connect.
No unrelated avatar or fabricated rig replaces the downloaded model.

AnimationMixer and Idle/Walk/Run/Jump/Fall/Land state handling remain compatible
with rigged models that supply those clips; common names such as Walking and
Running are recognized. The existing rigged-avatar regression tests still pass.
A rigged version of this character is needed for animated limbs.

## Model preparation and placement

- Source: C:/Users/HUAWEI MM/Downloads/character.glb, 124,677,740 bytes,
  1,707,718 triangles. Source file is untouched.
- Source SHA-256: 7cdbf7e848ee43a39521649014951b4b5a18c046393cdd845969147b74ad3e14.
- Runtime file: assets/characters/character.glb, 6,440,072 bytes, 119,970
  triangles in one mesh/material draw. Embedded maps are at most 2048 x 2048.
  Duplicate UV sets were verified identical before consolidation. Normal,
  metallic/roughness, emissive and base-colour maps are preserved.
- The source's two axis conversions cancel; the prepared mesh remains Y-up.
  Its front is +Z. A visual facing mismatch was corrected and a regression
  check verifies that the visible front follows the movement direction.
- Runtime fit centres X/Z, places the lowest vertex at the controller's foot
  pivot, and sets height to 1.72 world units. The model fits the controller's
  0.32-unit radius and 1.72-unit height. The controller uses city street height
  at spawn, after movement, and after jumps.
- The existing altitude-aware city raster blocks facades and props. Dynamic
  vehicle footprints and terminal boxes stop movement. Camera collision
  retracts the third-person camera before geometry. New raster ceiling queries
  prevent jumps into building overhangs. Substeps, floor crossing, jump buffering
  and recovery from below-ground positions prevent tunnelling and endless falls.
- Existing laptop economy settings are retained. No robot update/render cost is
  added. Local street testing observed approximately 28–30 FPS at 1366 x 768;
  results vary with location, scene activity and device load.

## Verification

- 43/43 JavaScript tests pass, including five new downloaded-model tests.
- 38/38 Python tests pass under Python 3.10.10.
- Browser character checks: 16/16 PASS (scale, feet alignment, walking, running,
  normalized diagonal input, jump ascent/fall, landing, real facade collision,
  vehicle/object collision, below-ground recovery, mouse look, visual attachment,
  missing-animation handling, robot absence and runtime errors).
- Browser city checks: 50/50 PASS. All seven interiors and mission terminals
  remain functional with the new character.
- Live keyboard input: W moved approximately 3.1 units in one second;
  Shift+W approximately 6.1 units. Space showed an airborne character with
  positive vertical velocity and a subsequent grounded landing.
- Scene diagnostics: zero runtime/shader errors. A nonfatal graphics-driver
  precision warning appeared during shader compilation; compilation and all
  checks succeeded. Python tests emit an upstream Starlette/httpx deprecation
  warning. Neither warning caused a test failure.

QA controls are available at /?profile=demo&qa=1: Run character movement checks
and Run 3D scene checks. Production tabs do not show the QA controls. The checks
restore the character position and do not award mission scores.

## Attribution and source

Embedded source metadata identifies **Rosa Elliott - Ignis Tenebrarum** by
**Sam Naot (wanderingnote_jp)** with **SKETCHFAB Standard** licensing.
This is the supplied file's recorded licence, not CC0. Metadata and source link
are retained in THIRD_PARTY.json and assets/characters/character-source.json.
No model was uploaded or published to an external service.

Build-only preparation tools are in tools/prepare_character.py and
tools/optimize_character.mjs, with the MIT meshoptimizer simplifier in
tools/vendor. Python preparation requires numpy and Pillow; Node.js is used
only for build-time simplification. Neither is required by the game runtime.

Changed runtime files: src/character.js, src/player.js, src/main.js,
src/imported-physics.js, src/character-checks.js and index.html, plus the new
character asset, manifest, tests and attribution. Backend logic is unchanged.
Backups of replaced existing runtime files are in this task's
work/before-character-integration directory.
