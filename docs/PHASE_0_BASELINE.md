# SchoolMind 3D Realism Upgrade — Phase 0 Engineering Baseline

See full visual audit, scale guide (`1.0 scene unit = 1.0 m`, `1:25` architectural miniature vs `1:1` tabletop electronics), named spatial anchors, and Phase 1–9 roadmap.

## Key Baseline Telemetry (`1440×900`, Three.js r128)
- **Initial Payload:** `912.1 KB` decoded across `31` requests (`0` console/page errors)
- **Draw Calls / Frame:** `1,614` (target in Phase 1–9: `≤ 240`)
- **Triangles / Frame:** `116,332`
- **Unique Materials / Geometries / GPU Textures:** `737` / `532` / `128` (target: `≤ 95` / shared cached / `≤ 45`)
- **JS Heap:** `26.13 MB` used / `42.63 MB` total
- **Color & Lighting Config:** `NoToneMapping (0)`, `LinearEncoding (3000)`, `physicallyCorrectLights: false` → upgrade in Phase 1 to `ACESFilmicToneMapping` + `sRGBEncoding` + calibrated PBR roughness/normal maps.
