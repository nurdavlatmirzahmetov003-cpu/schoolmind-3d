# SchoolMind 3D Realism Upgrade — Phase 1 Report (Rendering Foundation & Shared Asset Pipeline)

- **Status:** Completed & Verified (`0` console/page/network errors across `1440×900`, `862×698`, `390×844`, `412×915`)
- **Live URL:** `http://127.0.0.1:8088/`

## Key Upgrades Implemented
1. **Unified Color Management & Tone Mapping (`render-core.js`):**
   - `renderer.outputEncoding = THREE.sRGBEncoding`
   - `renderer.toneMapping = THREE.ACESFilmicToneMapping` (`exposure: 1.06` day / `0.90` night)
   - Base-color procedural maps tagged `THREE.sRGBEncoding`; height-derived normal maps and roughness maps tagged `THREE.LinearEncoding`.
2. **Calibrated PBR Materials & Finite Bevels (`render-core.js`, `vehicles.js`, `app.js`):**
   - Micro-textured pale-blue architectural plaster (`facadePlaster`), aggregate asphalt (`asphaltFine` + high-res `lotTex` + `lotNorm`), natural oak planks (`oakFloor`), smoked glazing (`smokedGlass`), clear sheet-thickness acrylic (`acrylicClear`), and 4-rib circumferential tire rubber (`tireRubber` + `tireSidewall`).
   - Finite manufactured bevels (`bevelBoxGeo`) applied to plinth, cornice, window frames, gate frame, barrier housing/arm, webcam, RFID kiosk, turnstile, trash bin, laptop terminal, and furniture.
   - Smooth close-up cylinders (`20–32` segments) on lamps, columns, pine cones, tires, ultrasonic barrels, and AYU robot.
3. **Opaque vs Alpha Discipline & Cutouts:**
   - Solid surfaces strictly opaque (`depthWrite: true`).
   - Rooftop Arduino enclosure and Zone 5 water tank built from physical-thickness acrylic panels (`renderOrder = 3`) over ordered inner volumes (`renderOrder = 2`).
   - Crisp `alphaTest` + `alphaToCoverage` cutouts on bicycle spokes and radiating botanical shrub leaf clusters.
4. **Deduplication, Batching & Quality Tiers:**
   - Unique materials reduced from `737` → `213` (`-71.1%`).
   - GPU textures reduced from `128` (`301` clones) → `53` (`-58.6%`).
   - JS Heap reduced from `26.13 MB` → `17.84 MB` (`-31.7%`).
   - Live `Жоғары / Орташа / Жеңіл` (`high / medium / low`) quality switcher added to `.hud-top` (`#t-quality`) with automatic mobile tier detection (`medium`, `DPR 1.5`).
