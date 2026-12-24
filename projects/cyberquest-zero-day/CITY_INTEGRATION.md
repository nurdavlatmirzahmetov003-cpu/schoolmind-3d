> Historical city-only stage. The current character integration is described in CHARACTER_INTEGRATION.md.

# CyberQuest: ZERO DAY — city integration

Updated the existing local CyberQuest3D project on 28 October 2026. The interface,
seven lab interiors, practical missions, map, keyboard/mouse controls, saved
progress, traffic, pedestrians, weather and text/voice tutor remain available.
The player character and robot are deferred: neither is created in the scene,
and the Nova GLB is not requested. The invisible controller provides movement,
jumping and camera collision while the city is tested. Existing actor source and
assets are retained for a later stage.

## Run

Double-click START_CYBERQUEST.bat in CyberQuest3D. Python 3.10 is preferred
explicitly. The existing local server remains at http://127.0.0.1:8765.
The packaged copy contains the small legacy Python engine it depends on under
backend_legacy, so it does not require the adjacent original CyberQuest folder.
The first launch in a new Python environment can install requirements.txt.
No Node.js, CDN, build server or external model request is needed to play.

## City and physics

- Source: C:/Users/HUAWEI MM/Downloads/cyberpunk_city.glb, 164,191,716 bytes.
- SHA-256: 7b3965fc54e4d42bbce988d1147f7737a695e37714af26ea38d4dbc6f390c6e9.
  This matches the optimized asset's existing source manifest exactly.
- Local Three.js GLTFLoader loads assets/city/cyberpunk_city.glb: 35,809,688
  bytes, 589,488 triangles, 308 material/spatial mesh chunks, textures <=2048px.
  The existing optimized derivative is reused; the downloaded source is untouched.
- The source node transforms, orientation, x10 world scale and horizontal
  centering are baked into the geometry and collision raster together. Runtime
  position/rotation are zero and scale is one; applying x10 again is incorrect.
  Runtime bounds are checked before adding the loaded scene.
- The prepared city spans approximately 298.38 x 152.93 x 157.42 world units
  (X/Y/Z), with Y up. Original source accessor bounds contain unused vertices
  above the retained geometry; both bounds are recorded in city-source.json.
- The foundation plane covers the city footprint. An altitude-aware 0.5-unit
  raster from original triangles supplies building collision and street floors.
  Walls, map edges, camera and dynamic vehicles block the exploration controller.
- Gravity uses substeps and swept floor crossing. Penetrating bodies restored
  below the terrain recover onto the floor instead of falling indefinitely.
  Ground tests cover long falls, high downward velocity and 20 FPS simulation.
  This is the game's existing controller/collider system, not a general rigid-body
  engine for arbitrary future props; new physical bodies must use its floor API.
- Existing hemisphere, ambient, directional and neon lighting are retained.

## Laptop defaults

Economy mode is applied before shader compilation: DPR <=0.85, 30 FPS cap,
no shadow passes, bloom, reflection or backdrop-blur compositing, Lambert city materials, and reduced
rain. Economy mode renders the scene directly, bypassing postprocessing passes.
Other modes remain selectable. Static city mesh matrices are frozen and spatial
chunks retain frustum culling. No new high-resolution textures are introduced.
Observed performance in the local 1191 x 668 preview was approximately 29–30 FPS,
with about 396–430 draw calls in the street view. Performance depends on the
camera, resolution and device; this is not a guarantee for every laptop.

## Verification

- Python backend executed with Python 3.10.10: 38/38 existing tests passed.
- JavaScript: all 35 pre-existing tests passed before the final additions.
  Final JavaScript suite: 38/38 passed. Three new regression tests cover fast
  ground impacts, below-floor recovery,
  and movement/scene transitions with no character or robot instantiated.
- Local WebGL browser: city loaded with decoded textures and correct street-level
  alignment; 49/49 built-in scene checks passed. All seven interiors opened,
  storefront walls blocked movement, traffic and weather remained operational.
- Scene diagnostic error count: 0. Character and robot report deferred.
- A nonfatal graphics-driver shader precision warning was observed; there was no
  shader compilation failure. A fresh final standalone browser run at
  1366 x 768 produced 49/49 PASS, approximately 21–30 FPS, and no console errors or warnings.
  The Python test environment also emits an upstream
  Starlette/httpx deprecation warning. Neither caused a failed test.

## Files changed

src/imported-city.js, src/main.js, src/player.js, src/movement.js,
src/tutor-client.js, src/robot-voice.js, index.html, style.css, START_CYBERQUEST.bat,
assets/city/city-source.json and focused regression tests. Original versions of
edited files are saved in this task's work/before-city-integration directory.
The bundled backend_legacy fallback is only needed for the standalone deliverable.

City attribution: Cyberpunk City by mortalityrexotable, CC BY 4.0, as recorded
in the supplied GLB metadata and THIRD_PARTY.json. See IMPORTED_CITY.md for the
existing attribution links and build tooling. Older README sections and Part
documents describe historical stages that included character/robot visuals.
