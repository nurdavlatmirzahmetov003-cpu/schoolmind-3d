# MARS 2099 — Explore the Future of Humanity

An interactive real-time 3D Mars colony web application built with **React**, **Vite**, **Three.js**, **React Three Fiber**, **Drei**, **Zustand**, and **Tailwind CSS**.

## Quick Start

```bash
cd mars-2099
npm install
npm run dev
```

## Key Features & Controls

### 1. Full 360° & First-Person Camera System
- **Left-Click + Drag**: Orbit freely 360° horizontally and vertically around Ares Prime.
- **Scroll Wheel / Pinch**: Smooth zoom from orbital overview down to surface level.
- **Right-Click + Drag / Two-Finger Drag**: Pan across the Martian desert and colony sectors.
- **Single-Click Building**: Highlight sector, glide camera smoothly, and open its holographic info panel.
- **Double-Click Building**: Smoothly zoom into a close-up architectural inspection angle.
- **EXPLORE COLONY**: Toggle between 360° Orbital mode and ground-level First-Person EVA Walk (`WASD` / `Arrow Keys` + drag to look).
- **360° VIEW**: Toggle smooth automated 360° orbital turntable showcase.
- **RESET CAMERA**: Glide smoothly back to the default cinematic overview.

### 2. Clickable Colony Facilities & 3 Explorable 3D Interiors
- **Central Command HQ (`CMD-01`)** *(Enterable 3D Interior)*: Rotating 3-mode 3D holographic Mars projection table, curved mission control consoles, AI server racks, and animated sliding airlock blast doors.
- **Astrobiology Research Lab (`SCI-02`)** *(Enterable 3D Interior)*: Cryo-core stasis cylinders with sweeping laser-Raman scanner, 3D DNA biosignature hologram, spectrometer deck, and robotic arm.
- **Hydroponic Bio-Dome (`BIO-03`)** *(Enterable 3D Interior)*: Spirulina photobioreactor, rotating overhead automated mist irrigation rig, radial hydroponic crop towers, and autonomous pollination micro-drone.
- **Perovskite Solar Farm (`PWR-04`)**: Dual-axis sun-tracking solar wings & graphene storage silos.
- **Spaceport Landing Pad (`SPC-05`)**: Reusable **Ares-IX** heavy lander with animated retro-propulsive landing & liftoff sequence, folding landing legs, and Mach-diamond exhaust plume.
- **Drive-In Rover Garage (`VEH-06`)**: Open maintenance hangar with inductive fast-charging pad, overhead crane, and **Pathfinder-99** 6x6 Mars rover parked inside ready to deploy.
- **Deep-Space Comms Array (`COM-07`)** & **MOXIE-99 Oxygen Plant (`HAB-08`)**.

### 3. Drive the Pathfinder-99 Mars Rover
- **`W` / `Up Arrow`**: Accelerate forward out of the garage across craters and dunes
- **`S` / `Down Arrow`**: Reverse / brake
- **`A` / `Left Arrow`**: Steer left
- **`D` / `Right Arrow`**: Steer right
- **`C`**: Cycle Rover Camera (`Chase Follow` → `Mast Cockpit` → `Free 360° Rover Orbit`)
- **`L`**: Toggle front LED SpotLight beams
- **`R`**: Reset rover back inside the Rover Garage bay

### 4. Dynamic Mars Environment & Extra Modes
- **Weather Presets**: `Clear Mars Day`, `Martian Sunset` (authentic blue solar scatter), and `Dust Storm` (billowing haboob gusts & high-wind dust particles).
- **24-Hour Martian Sol Cycle**: Interactive time-of-day slider + live sunrise/sunset animation & Phobos/Deimos moons.
- **Photo Mode**: Hides HUD, adds optional rule-of-thirds grid & 2.39:1 cinema letterbox, and captures PNG screenshots.
- **Tech Info Codex & Procedural Web Audio**: Engineering encyclopedia + optional synthesized Martian wind, habitat hum, rover drive motor, and rocket thrusters.
