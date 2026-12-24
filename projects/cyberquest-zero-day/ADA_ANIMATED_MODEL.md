# Ada Wong animated model replacement

The live game now loads the user's ada_wong_animated.glb instead of character.glb.
The original download is untouched. The runtime asset retains all 32 skinned
meshes, 282 native bones, 256164 triangles, skin weights, UVs, bind matrices,
and the original Take 001 animation. 9 non-image buffer views and the
native mesh/skin/node/animation metadata were verified identical to the source.
Embedded textures are compressed at their original resolution; the obsolete
specular/glossiness extension is converted for the installed Three.js loader.
The runtime copy is 28.7 MB versus the source's 44.7 MB. Author and license are
recorded in assets/characters/ADA_WONG_CREDITS.txt.

Take 001 is a 31.5 second combat/choreography sequence, without separate walking,
running or idle clips. Playing it as locomotion would introduce turns, crouches,
kicks and unwanted root motion. The existing CC0 locomotion data is retargeted
to the new model's native skeleton with an invisible IK driver. No visible
replacement geometry or newly generated skin weights are used. Native boots
provide sole samples for ground contact; pelvis height allows the heel and
sprint knee flexion. World travel drives cadence and Idle/Walk/Run blending.
Gravity, jumping, collisions, WASD, Shift and camera controls remain connected.

Verification: 73 JavaScript tests, 40 Python tests, 50 real WebGL scene checks
and 16 real browser movement checks passed. The isolated Edge development
browser exercised walking, sprinting, stopping, turning and the existing camera
facade scenario, with no runtime, shader or console errors. The request trace
also records cancelled GLB transfers (net::ERR_ABORTED); all four actual model
assets nevertheless loaded and rendered, as the scene checks and captures show.
These trace entries are retained in the browser JSON report. Measured
maximum planted-ankle displacement during the browser sequence was
0.000000 m. CPU tests additionally verify the native
ankles follow the IK driver, smooth pelvis changes and finite jump/teleport poses.

747 existing source/asset files were verified unchanged, including
the city, lighting, NEXO, cars, camera, UI styling, physics and Python backend.
Only the model loader, its native-rig adapter, asset attribution, tests and loading
label were updated. The previous character.glb remains available as a backup.

Start using START_CYBERQUEST.bat (Python 3.10); launch.py automatically opens
http://127.0.0.1:8765/ after the service is ready.
