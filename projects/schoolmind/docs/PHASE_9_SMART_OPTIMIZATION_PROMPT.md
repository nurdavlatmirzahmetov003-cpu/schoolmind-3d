# Phase 9 Add-On Specification — Smart PC/Laptop Hardware Auto-Adaptation & 60 FPS Optimization Mode (`Ақылды авто-режим`)

> **Integration target:** Execute as a core pillar of **Phase 9 (Optimize, test comprehensively, and prepare delivery)** on `S:\SchoolMind\`, ensuring zero lag (`қатып қалмау`) across both modest integrated-GPU laptops/phones and high-end discrete-GPU desktops while preserving full visual fidelity when hardware permits.

---

## 1. Goal & User Experience

Visitors open **SchoolMind** on vastly different machines — from school classroom laptops with integrated Intel UHD / AMD Vega graphics and 60 Hz 1080p/HiDPI screens to gaming desktops and smartphones. Instead of forcing a heavy fixed `High` preset that drops FPS on laptops, implement an intelligent **Hardware Profiler + Live Frame-Time Governor (`⚡ Авто · Ақылды`)** alongside manual quality presets so every device runs smoothly (target **55–60 FPS** on laptops/desktops, **30+ FPS** on constrained mobile/low-power hardware) while allowing anyone to manually lock **High (`Жоғары`)**, **Medium (`Орташа`)**, or **Low / Laptop (`Жеңіл`)** at one click.

---

## 2. Technical Requirements

### A. Initial Hardware Capability Probe (`detectHardwareProfile()`)
On boot (before compiling heavy optional passes), inspect browser & WebGL hardware signals:
1. **GPU Renderer Classification (`WEBGL_debug_renderer_info` + `MAX_TEXTURE_SIZE`):**
   - **Discrete / High-Throughput Tier (`score = 3`):** NVIDIA RTX/GTX, AMD Radeon RX, Apple M1/M2/M3/M4 Pro/Max, or desktop high-perf GPUs.
   - **Integrated Laptop / Mainstream Tier (`score = 2`):** Intel Iris Xe / UHD / HD Graphics, AMD Radeon Graphics (APU), standard Apple M1/M2 base on HiDPI, Qualcomm Adreno 6xx/7xx.
   - **Constrained / Software / Low-Power Tier (`score = 1`):** SwiftShader, Basic Render Driver, Mali-G52/G57, older mobile GPUs, `prefers-reduced-motion`, or low memory (`navigator.deviceMemory <= 4` or `navigator.hardwareConcurrency <= 4`).
2. **Display & Power Signals:**
   - Factor in total physical pixel count (`window.innerWidth * window.innerHeight * devicePixelRatio^2`) so a `2560×1600 @ 2x` laptop screen does not shade 16M pixels on an integrated GPU.
   - Respect Battery API (`charging === false && level < 0.25`) if available.
3. **Select Initial Effective Tier (`ultra_high` / `high` / `medium` / `low`):**
   - Start `⚡ Авто` on the matched tier immediately so the very first second of interaction feels responsive.

### B. Continuous Closed-Loop FPS & Frame-Time Governor (`AutoQualityGovernor`)
When quality mode is set to **`⚡ Авто`** (default):
1. Measure real frame delta (`performance.now()`, ignoring tab-hidden pauses and the first 20 shader-warm-up frames) over a rolling **90-frame (~1.5–2.0 s)** window.
2. **Smooth Auto-Downgrade (Anti-Lag Protection):**
   - If rolling average FPS drops below **`40 FPS`** (frame time `> 25 ms`) for 2 consecutive windows:
     - Step 1: Dynamically reduce `renderer.setPixelRatio` in fine increments (e.g. `1.5 → 1.25 → 1.0 → 0.85`) **first** (instant, zero shader recompilation stutter!).
     - Step 2: If still `< 36 FPS`, step down quality tier (`high → medium → low`), shrinking shadow map (`2048 → 1024 → 512` / `BasicShadowMap`), outer-city traffic/pedestrian count, and particle density.
3. **Hysteresis-Protected Auto-Upgrade:**
   - Only step *up* if rolling FPS stays steadily **`>= 58 FPS`** with frame work `< 10 ms` for at least **`6.0 s`**, with a **`10 s` cooldown** after any downgrade so quality never oscillates ("ping-pongs").
4. **Manual Lock Override (`#t-quality` HUD Chip & Optional Dropdown/Cycle):**
   - Clicking `#t-quality` cycles clearly in Kazakh:
     - `⚡ Сапа: Авто (Жоғары · 60 FPS)` — intelligent auto-adaptation active!
     - `💎 Сапа: Жоғары` — locks full visual fidelity (crisp DPR, 2048 soft shadows, all traffic/foliage/particles) so anyone can inspect maximum quality on any PC.
     - `⚖️ Сапа: Орташа` — balanced laptop mode (`DPR ≤ 1.2`, `1024` shadows, reduced outer traffic).
     - `🚀 Сапа: Жеңіл` — ultra-fast laptop/classroom mode (`DPR ≤ 1.0` / `0.9`, `512` fast shadows or contact-shadows-only, minimal outer city, throttled secondary animations, 60 FPS even on weak notebooks!).
   - Persist user preference in `localStorage` (`schoolmind_quality_mode`), defaulting to `'auto'`.

### C. Deep 3D Engine & Draw-Call Optimizations (Zero Visual Loss on Hero Campus!)
1. **Shadow-Caster Pruning (`castShadow` Audit):**
   - Audit every mesh in `scene`: disable `castShadow` on small sub-`0.18 m` details (PCB pins, screws, wires, notebooks, flowers, road stripes, interior lab glassware/monitors when outside) while keeping `castShadow = true` on buildings, canopies, trees, lamp posts, vehicles, barriers, furniture frames, and characters. Target **`>= 45%` reduction in shadow-pass triangles**!
2. **Context-Aware Visibility Culling (Indoor vs Outdoor):**
   - When `insideMode === true` (visitor is inside the corridor or rooms 101/102/103): hide far outer-ring city traffic/walkers/clouds and pause non-visible outdoor particle loops.
   - When `insideMode === false` and camera distance to `BLD` center is `> 22 m`: hide small interior lab desktop props (reagent bottles, micro-PCs, rear cable trays) that cannot be seen through exterior windows, restoring them automatically as the camera approaches or enters!
3. **Dirty-Checked Canvas Textures & Throttled Secondary Updates:**
   - Cache last-rendered state keys on `drawLaptop`, `drawFreeBoard`, `drawQueue`, `drawRobotScreen`, `drawAyuWallScreen`, and `drawRfid` so 2D canvas redraws + GPU texture uploads (`needsUpdate = true`) happen **only when values actually change**, never redundantly.
   - Update distant background pedestrians/athletes and subtle leaf sway at half-rate (`30 Hz`) on `medium`/`low` tiers while keeping camera & active hero simulations at full `60 Hz`.
4. **Static City & Prop Geometry Efficiency:**
   - Set `matrixAutoUpdate = false` (calling `updateMatrix()` once at boot) on static architectural/landscape/hardware meshes that never move, eliminating thousands of redundant per-frame matrix multiplications in `renderer.render(scene, camera)`!

---

## 3. Acceptance & Measured Proof for Phase 9

- Measure and report **Before vs After** `renderer.info.render` (`calls`, `triangles`), shadow-casting mesh count, `matrixAutoUpdate: false` static object count, and frame time (`ms` / `FPS`) across `Авто`, `Жоғары`, `Орташа`, and `Жеңіл` modes on `1440×900`, `390×844`, and `412×915`.
- Verify that a simulated constrained laptop (`low`/`medium` or throttled frame budget) smoothly auto-adapts in `⚡ Авто` mode without console errors or visual glitches, AND that manually selecting `💎 Жоғары` or `🚀 Жеңіл` immediately applies the exact requested preset.
