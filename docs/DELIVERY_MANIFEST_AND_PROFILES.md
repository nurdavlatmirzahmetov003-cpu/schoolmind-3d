# SchoolMind v9.0 — Delivery Manifest, Rendering Profiles, Licenses & Known Limitations

## 1. Startup & Packaging Instructions
- **Zero-Build Editable Source:** The complete production site and editable source reside directly in `S:\SchoolMind\`. No transpilation or bundler step is required.
- **Recommended Local Startup:**
  ```powershell
  python -m http.server 8088 --bind 127.0.0.1 --directory S:\SchoolMind
  ```
  Open `http://127.0.0.1:8088/`.
- **Static Hosting Deployment:** Deploy the `S:\SchoolMind\` directory verbatim to any static HTTPS host (GitHub Pages, Netlify, Cloudflare Pages, Nginx, or local school intranet).

---

## 2. Rendering & Hardware Auto-Adaptation Profiles (`render-core.js` + `app.js`)

| Mode / Tier | Kazakh Label | Target Hardware | Max DPR | Shadow Map | Anisotropy | Secondary Loop Hz | Outer City Culling |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `auto` (Default) | `⚡ Авто` | Any PC, Laptop, or Smartphone | Dynamic `0.74–1.50` | Adaptive `512–2048` | Adaptive `2–8x` | Adaptive `20–60 Hz` | Automatic via GPU probe + live FPS governor |
| `high` | `💎 Жоғары` | Discrete GPU Desktop / High-Perf Laptop | `1.50` | `2048` (`PCFSoftShadowMap`) | `8x` | `60 Hz` | Full 360° city traffic, clouds & pedestrians |
| `medium` | `⚖️ Орташа` | Integrated Laptop GPU (Intel UHD / Iris Xe / Radeon APU) | `1.25` | `1024` (`PCFSoftShadowMap`) | `4x` | `30 Hz` | Preserves all main avenues; trims outer ring |
| `low` | `🚀 Жеңіл` | Classroom Notebook / Mobile / Software WebGL | `1.00` | `512` (`PCFShadowMap`) | `2x` | `20 Hz` | Hero campus + main avenue; culls far rings |

### Scene-Graph Optimizations Applied Across All Tiers
- **Static Sibling BufferGeometry Merging (`RC.optimizeSceneGraph`):** Merges static opaque single-material sub-meshes across architecture, hardware boards, road curbs, furniture, and vehicle body shells while preserving 100% of dynamic pivots, LEDs, screens, and transparent glazing.
- **Smart Shadow-Caster Pruning:** Disables outdoor directional `castShadow` on roof-enclosed interior props and sub-`0.28 m` micro-hardware (pins, screws, jumper wires) while retaining full shadow reception and grounded contact shadows.
- **Static Matrix Freezing:** Sets `matrixAutoUpdate = false` on non-moving meshes after initial world transform setup.
- **Dirty-Checked Canvas2D Texture Painters:** Updates dynamic OLED/LCD/Laptop textures only when underlying state strings change.
- **Context-Aware Visibility Culling:** Culls outer sky/city loops while inside rooms (`#corridor`, `#robotics`, `#computing`, `#science`) and culls rear-only Room 103 props when orbiting far in front of the south facade.

---

## 3. Third-Party & First-Party Asset License Manifest

| Asset / File | Origin | License | Notes |
| --- | --- | --- | --- |
| `assets/vendor/three.min.js` (`r128`) | Three.js Authors (`mrdoob/three.js`) | **MIT License** | Bundled locally for 100% offline school operation |
| `assets/vendor/OrbitControls.js` (`r128`) | Three.js Authors (`mrdoob/three.js`) | **MIT License** | Bundled locally |
| Google Fonts (`Unbounded`, `Golos Text`, `JetBrains Mono`) | Google Fonts CDN (non-blocking stylesheet with system font fallbacks) | **SIL Open Font License 1.1** | Graceful offline fallback to `Segoe UI / Arial / Consolas` |
| `render-core.js`, `hardware.js`, `architecture.js`, `landscape.js`, `characters.js`, `vehicles.js`, `interior.js`, `app.js` | Authored directly in-project | **Project First-Party Source** | Zero external `.glb`/`.obj`/stock texture downloads used |
| `assets/img/schoolmind-prototype.jpg`, `proto1.jpg`..`proto6.jpg` | SchoolMind Student Team Physical Prototype Photos | **Project First-Party Media** | Used as primary visual/scale reference and 2D WebGL fallback preview |
| `assets/devices/01_arduino_uno.svg`..`24_ayu_speaker_power.svg` | SchoolMind Project Diagrams | **Project First-Party Media** | Vector reference diagrams for the 24-device gallery |
| `assets/voice/*.mp3` + `phrases.json` | SchoolMind Kazakh AYU Voice Pack | **Project First-Party Media** | Automatic fallback to browser `speechSynthesis` if muted/offline |

---

## 4. Input References Used
1. Master Upgrade Specification: `SchoolMind_Professional_Realism_Prompt_EN.md` (Phases 0–9) + `docs/PHASE_9_SMART_OPTIMIZATION_PROMPT.md`.
2. Physical Prototype Photographs: `assets/img/schoolmind-prototype.jpg` and `assets/img/proto1.jpg` through `proto6.jpg`.
3. Electronic Component Reference Diagrams: `assets/devices/01_arduino_uno.svg` through `24_ayu_speaker_power.svg`.
4. Kazakh Educational Content, Code Listings & Voice Phrases: `index.html`, `app.js`, and `assets/voice/phrases.json`.

---

## 5. Known Limitations
1. **Browser Engines Tested:** Verified directly on **Chromium / Google Chrome** (desktop `1440×900`, mobile `390×844` and `412×915`, reduced-motion, and WebGL-fallback modes). Safari / Apple WebKit was not installed on this Windows verification host and therefore no unverified Safari-specific performance claim is made.
2. **Forward WebGL Shading (`Three.js r128`):** Reflections use prefiltered studio+sky `PMREM` environment maps and calibrated additive light-pool decals rather than real-time raytracing, keeping memory and GPU load light enough for school laptops.
3. **Direct `file://` Protocol Restrictions:** Opening `index.html` via `file://` works for 3D rendering, but browsers block `fetch('assets/voice/phrases.json')` under `file://` CORS rules; serving over local HTTP (`python -m http.server 8088`) enables full JSON/audio loading.
4. **WebGL Disabled / Unavailable:** On machines where WebGL is administratively disabled, the site automatically presents the Kazakh 2D reference fallback card (`?webgl=fallback`) with the physical prototype photo and full navigation to the Dashboard, 24-device gallery, wiring table, and code listings.
