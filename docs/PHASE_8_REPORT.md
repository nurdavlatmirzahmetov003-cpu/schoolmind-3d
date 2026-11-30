# SchoolMind — Phase 8 Report: Lighting, Shading, Motion & Visual Coherence (`?v=p8.1`)

## Summary of Upgrades
1. **Key-Light & Grounded Shadow Calibration (`app.js`, `render-core.js`):**
   - Unified key sunlight `(44, 56, 38) -> (2.2, 1.4, 5.2)` with campus-tight frustum (`[-29..31, -27..29]`), `shadow.bias = -0.00008`, `normalBias = 0.007`, `radius = 1.35`, and cool sky-bounce fill (`fillLight`).
   - Kept south-facing neighbor buildings across `Z = 25` modest (`<= 3` stories) and disabled `castShadow` on outer skyscrapers (`>= 46 m`) so the front avenue and crosswalk receive clean daylight.
2. **Separate Day & Night Tuning (`architecture.js`, `landscape.js`, `vehicles.js`, `app.js`):**
   - Added overhead `SchoolMind` sign-wash bar + warm point light so the main school crest remains crisp at night.
   - Added additive radial warm light pools (`RC.lightPoolTex`) under entry lanterns, pedestrian ramp bollards, bus stop shelter, and nearby city streetlamps (both sidewalk `y = 0.150` and roadway `y = 0.036`), plus forward headlamp ground-beam cones (`headBeamTex`) on moving vehicles.
   - Smoothed tarmac normal maps (`asphaltNormal`, `lotNorm`) to eliminate per-pixel point-light blotches at night.
3. **Material Roughness Hierarchy & sRGB-to-Linear Automotive Clearcoat (`render-core.js`, `vehicles.js`, `interior.js`):**
   - Clear material separation: dull concrete (`0.93`) -> grooved tire rubber (`0.86`) -> satin architectural plaster (`0.66`) -> warm oak parquet (`0.46`) -> deep glossy sRGB-to-linear automotive clearcoat (`0.14`, `envMapIntensity: 0.96`).
4. **Physical-Scale Motion & Visual Verification:**
   - Calibrated school-zone vehicle speeds (`7.2–9.8 m/s`), dynamic brake-light activation when slowing/yielding or turning onto the ramp, and gentle multi-frequency foliage sway (`stepArchitecture`, `stepLandscape`).
   - Verified with 10 camera-locked Before/After & showcase renders, 3 `1:1` crops, and a `960x540` `24 FPS` WebM canvas recording (`0` console/page/network errors).
