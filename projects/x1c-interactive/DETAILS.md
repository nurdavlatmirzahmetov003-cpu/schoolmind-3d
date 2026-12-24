# X1C / INSIDE THE PRINT

Interactive educational web application and virtual 3D printing laboratory showcasing the **Bambu Lab X1-Carbon (X1C)** enclosed CoreXY FDM/FFF 3D printer.

> **Educational Disclaimer:**  
> - The 3D printer model is an original **educational reconstruction** based on external reference photographs and published exterior dimensions (`389 × 389 × 457 mm`). It is **not** official CAD and is **not** mechanically exact.  
> - All print temperatures, speeds, progress numbers, and the chamber camera preview are **illustrative browser simulations** (`DEMO MODE`). No commands are sent to physical hardware.

---

## Prerequisites

- **Node.js** 18+ (tested on Node 24) and **npm** 9+
- Modern desktop, tablet, or mobile browser with WebGL support (Chrome, Edge, Firefox, Safari). Includes a graceful photo fallback if WebGL is disabled.
- *(Optional)* **Blender** 3.6+ or 4.x if you want to generate and inspect `public/models/x1c.glb` from `blender/generate_x1c.py`.

---

## Quick Start

```bash
cd x1c-interactive
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Typecheck & Production Build

```bash
npm run typecheck
npm run build
npm run preview
```

`vite.config.ts` uses `base: './'`, and all studio reflections, textures, and diagrams are generated locally with zero external CDN requests—meaning `dist/` works **100% offline** once loaded or served from a local exhibition laptop.

---

## Optional Blender GLB Asset Workflow

By default, the app renders a rich, articulated **Procedural React Three Fiber (`X1CModel.tsx`)** reconstruction with animated door hinges, lifting top glass, 6-stage guided disassembly, moving CoreXY carbon rods, 3-screw Z-axis, rotating rear spool, and flexing PTFE tube.

If Blender is installed, you can also generate the standalone `.glb` asset:

```bash
blender --background --python blender/generate_x1c.py -- public/models/x1c.glb
```

1. Place the exported `x1c.glb` in `public/models/x1c.glb`.
2. Reload the app — the viewport header automatically detects `models/x1c.glb` and unlocks the **Blender GLB** toggle right beside **Procedural (R3F)**.
3. Semantic node names exported by `generate_x1c.py`: `body_shell`, `glass_front_door`, `glass_top`, `touchscreen`, `control_panel`, `build_plate`, `print_head`, `nozzle`, `spool`, `ptfe_tube`, `x_rail`, `y_motion`, `frame`, `fan_left`, `chamber_fan`, `z_axis`.

---

## Multi-Page Classroom Structure & Keyboard Shortcuts

- **`#/overview` — 3D Принтер (3D Studio & One-by-One Inspector):** High-detail MSAA 3D printer with curved brushed-aluminium unibody panels, clearcoat smoked glass, carbon-weave CoreXY rods, helical Z lead screws, and sequential 1-by-1 component walkthrough without overlapping label clutter.
  - **Keyboard shortcuts:** `D` door · `T` top glass · `E` explode/assemble · `X` shell mode (`solid`/`xray`/`hidden`) · `F` filament path · `R` reset · `1`–`6` camera presets.
- **`#/disassembly` — Бөлшектеу (Step-by-Step Layer Disassembly Studio):** 0→6 step-by-step layer separation, structural layer visibility toggles, auto-step mode, and 1-click full reassembly *(educational visualization only — not repair instructions)*.
- **`#/lesson` — Практикалық сабақ ("От и До" 8-Step Interactive Workflow):** Hands-on animated workflow from plugging in the rear AC power cord & flipping the illuminated switch, joining 2.4 GHz Wi-Fi, scanning the live 3D touchscreen QR code with Bambu Handy, choosing & slicing a 3D model, loading filament along the PTFE tube, Micro-LiDAR calibration, layer-by-layer printing, to cooling & part removal.
- **`#/lab` — Басып шығару (Virtual Printing Lab):** Choose **Calibration cube**, **Small boat**, **Phone stand**, or **Custom nameplate** (with live custom text), pick material/colour/layer height/infill/speed, scrub layers, and inspect internal infill with **Cutaway**.
- **`#/materials` — Материалдар (Filament Material Lab):** Interactive spool shelf (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`, `PA/Nylon`, `PLA-CF / PA-CF`) with property bars, illustrative temperatures, and classroom safety rules.
- **`#/ecosystem` — Бағдарламалар & Сынақ (Software, Photo Comparison, Quiz & Device Boundary):** Sub-tabbed guide to the 7-stage file-to-object pipeline, official software cards, owner photo vs 3D angle comparison, 3-question quiz, full-screen Presentation launcher, and `DemoAdapter` / `RealDeviceAdapter` isolation.

### Languages
- Instant switching between **Қазақша (`ҚАЗ`, default)**, **Русский (`РУС`)**, and **English (`ENG`)** in the single-line top navigation bar and inside Presentation Mode.

### Presentation Mode (`#presentation`)
- Full-screen distraction-free guided tour (10 slides, ~3–5 minutes) with enlarged 3D labels and teacher speaking script.
- Shortcuts inside Presentation Mode: `→` / `Space` next · `←` previous · `A` auto-advance · `N` toggle speaker notes · `Esc` exit.

---

## Demo Mode vs. Real Device Boundary

- **DEMO MODE** is active by default and requires zero hardware.
- **REAL DEVICE MODE** is intentionally isolated behind `src/simulation/deviceAdapter.ts` (`PrinterAdapter` interface) and displays an honest *"Real device integration not configured"* state. No undocumented protocols are guessed, no credentials are stored in the browser, and simulation controls can never trigger real machine movements.

---

## Exhibition-Day Checklist

1. Run `npm run build` and test `npm run preview` offline before class.
2. Open the site on the classroom projector browser and select `ҚАЗ` or `РУС`.
3. On low-power school laptops, toggle **Lite mode** (`Жеңіл режим` / `Лёгкий режим`) in the top bar to disable shadows and lower DPR.
4. Walk through **Presentation Mode** once with the `→` arrow key to verify framing.
5. Remind students that temperatures, speeds, and camera visuals are educational simulations, and never to touch hot surfaces or disassemble a real printer without the official Bambu Lab manual.
