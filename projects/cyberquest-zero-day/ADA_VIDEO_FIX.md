# Ada Wong — video-based movement and camera correction

The supplied recording is 9.48 seconds. Around 4–7 seconds the camera moves
close to a pedestrian and Ada's head/body fills the screen. The existing
downloaded character.glb was retained throughout this correction.

Confirmed causes and fixes:

- Low-quality animation throttled the IK separately from controller/render
  frames. A regression reproduced 0.02818 m of planted-foot movement in one
  rendered frame. Ada's world-space IK now runs on every controller frame.
- A wall hit on the preferred orbit forced the camera to its new target every
  frame. A regression reproduced a 0.25 m sideways snap. Both obstructed and
  clear orbits are now damped; actual geometry still constrains the camera.
- NEXO's temporary movement collider could intersect the camera sightline near
  the orbit origin. NPC/NEXO visibility is now a soft camera framing constraint,
  so it can elevate/steer the camera without pulling it into Ada's head.
  Walls and vehicles remain hard camera obstacles. Actor movement/colliders
  and the robot's model/AI are unchanged.
- WASD uses the visible camera heading. Sharp reversals brake into a pivot,
  and planted feet release/reposition when the body turns. Idle/Walk/Run
  weights follow actual speed rather than a transient turn-state label.
- Manual zoom and old saved zoom values are clamped to 3.6 m. The camera
  seeks nearby safe views before retracting in constrained geometry.

Verification:

- 69 JavaScript tests and 40 Python tests passed.
- An isolated Edge development browser loaded only the localhost game with
  the actual city, current Ada GLB, NEXO, traffic, materials and WebGL renderer.
- Walk, Run, stop, right/left, reversal and diagonal stages were exercised.
- Browser scene checks: 50/50; browser movement checks: 16/16.
- No runtime/shader/console errors were recorded.
- Measured maximum planted-foot displacement: 0.00000000 m.
- Minimum camera distance in that movement sequence: 5.29 m.
- Minimum camera distance at the tested facade: 5.40 m.

The screenshot artifacts are actual WebGL browser captures. The JSON reports
contain the scenarios, measurements and check details. 744 protected
files were verified unchanged, including source GLBs, city, NEXO, cars,
lighting, styling, physics and Python backend. Main application wiring changes
only provide NPC positions to the camera; no actor behavior is changed.

The live project was updated in place. START_CYBERQUEST.bat remains the launcher,
with Python 3.10 and automatic browser opening. URL: http://127.0.0.1:8765/.
