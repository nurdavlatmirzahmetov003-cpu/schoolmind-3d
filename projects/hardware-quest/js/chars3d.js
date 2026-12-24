'use strict';
/* =====================================================================
   TRUE 360° 3D VOLUMETRIC CHARACTER ENGINE (8 GUARDIANS + AURA-9 ORACLE)
   - Full 360° Yaw & Pitch 3D Mesh Renderer with Backface Culling & Gradients
   - Interactive Drag-to-Rotate 360° on every Character Canvas
   - Distinct Front (Visor/Eyes/Core), Side (Wings/Shoulders/Legs) & Back (Thrusters/Tails/Spine)
   ===================================================================== */

function hexToRgb3D(hex) {
  const h = String(hex || '#06b6d4').replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function shadeHex3D(hex, factor) {
  const { r, g, b } = hexToRgb3D(hex);
  const clampC = v => Math.max(0, Math.min(255, Math.round(v)));
  if (factor >= 1) {
    const k = Math.min(1, factor - 1);
    return `rgb(${clampC(r + (255 - r) * k)},${clampC(g + (255 - g) * k)},${clampC(b + (255 - b) * k)})`;
  }
  return `rgb(${clampC(r * factor)},${clampC(g * factor)},${clampC(b * factor)})`;
}

// 3D Rotation: Roll (Z) -> Yaw (Y: 0..360°) -> Pitch (X)
function rot3D(x, y, z, yaw, pitch, roll = 0) {
  let x0 = x, y0 = y;
  if (roll) {
    const cr = Math.cos(roll), sr = Math.sin(roll);
    x0 = x * cr - y * sr;
    y0 = x * sr + y * cr;
  }
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const x1 = x0 * cy + z * sy;
  const z1 = -x0 * sy + z * cy;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const y2 = y0 * cp - z1 * sp;
  const z2 = y0 * sp + z1 * cp;
  return { x: x1, y: y2, z: z2 };
}

// Closed 3D Box with outward-winding faces (CCW when viewed from outside)
function makeBoxFaces3D(cx, cy, cz, wx, hy, dz, col, strokeCol = null, localRot = null, zBias = 0) {
  const hw = wx / 2, hh = hy / 2, hd = dz / 2;
  const rawV = [
    [-hw, -hh, -hd], [hw, -hh, -hd], [hw, hh, -hd], [-hw, hh, -hd], // 0..3 back (-Z)
    [-hw, -hh, hd],  [hw, -hh, hd],  [hw, hh, hd],  [-hw, hh, hd]   // 4..7 front (+Z)
  ].map(([vx, vy, vz]) => {
    if (localRot) {
      const r = rot3D(vx, vy, vz, localRot.yaw || 0, localRot.pitch || 0, localRot.roll || 0);
      return { x: r.x + cx, y: r.y + cy, z: r.z + cz };
    }
    return { x: vx + cx, y: vy + cy, z: vz + cz };
  });

  // Outward-facing vertex order (right-hand rule: +X right, +Y down, +Z toward viewer)
  const faceDefs = [
    { idx: [4, 5, 6, 7], tint: 1.08 }, // front (+Z)
    { idx: [1, 0, 3, 2], tint: 0.82 }, // back (-Z)
    { idx: [0, 4, 7, 3], tint: 0.88 }, // left (-X)
    { idx: [5, 1, 2, 6], tint: 0.96 }, // right (+X)
    { idx: [0, 1, 5, 4], tint: 1.22 }, // top (-Y)
    { idx: [7, 6, 2, 3], tint: 0.65 }  // bottom (+Y)
  ];
  return faceDefs.map(f => ({
    kind: 'poly',
    cull: true,
    zBias,
    verts: f.idx.map(i => rawV[i]),
    col: shadeHex3D(col, f.tint),
    stroke: strokeCol
  }));
}

// Closed 3D Frustum / Prism / Pyramid with outward-winding faces
function makeFrustumFaces3D(cx, cy, cz, rTop, rBot, height, sides, col, strokeCol = null, localRot = null, zBias = 0) {
  const hh = height / 2;
  const topRing = [], botRing = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    const ca = Math.cos(a), sa = Math.sin(a);
    // Use +Z = sa so angle PI/2 is front (+Z)
    let ptTop = { x: ca * rTop, y: -hh, z: sa * rTop };
    let ptBot = { x: ca * rBot, y: hh, z: sa * rBot };
    if (localRot) {
      ptTop = rot3D(ptTop.x, ptTop.y, ptTop.z, localRot.yaw || 0, localRot.pitch || 0, localRot.roll || 0);
      ptBot = rot3D(ptBot.x, ptBot.y, ptBot.z, localRot.yaw || 0, localRot.pitch || 0, localRot.roll || 0);
    }
    topRing.push({ x: ptTop.x + cx, y: ptTop.y + cy, z: ptTop.z + cz });
    botRing.push({ x: ptBot.x + cx, y: ptBot.y + cy, z: ptBot.z + cz });
  }
  const faces = [];
  for (let i = 0; i < sides; i++) {
    const nxt = (i + 1) % sides;
    // Outward winding when +Y is down and angle increases from +X toward +Z: [top[nxt], top[i], bot[i], bot[nxt]]
    faces.push({
      kind: 'poly',
      cull: false,
      zBias,
      verts: [topRing[nxt], topRing[i], botRing[i], botRing[nxt]],
      col,
      stroke: strokeCol
    });
  }
  if (rTop > 0.5) {
    faces.push({ kind: 'poly', cull: false, zBias, verts: topRing, col: shadeHex3D(col, 1.25), stroke: strokeCol });
  }
  if (rBot > 0.5) {
    faces.push({ kind: 'poly', cull: false, zBias, verts: [...botRing].reverse(), col: shadeHex3D(col, 0.68), stroke: strokeCol });
  }
  return faces;
}

// Build Rich Volumetric 3D Character Meshes
function buildCharacter3DMesh(charId, accId, t, pose = 'idle') {
  const c = (typeof CHARACTERS !== 'undefined' && CHARACTERS.find(x => x.id === charId)) || {
    id: charId || 'falcon', c1: '#06b6d4', c2: '#0f172a', eye: '#38bdf8'
  };
  const p1 = c.c1 || '#06b6d4';
  const glow = c.eye || '#38bdf8';
  const bob = Math.sin(t * 3.2) * 3.2;
  const wingFlap = Math.sin(t * 5.2) * (pose === 'action' ? 0.38 : 0.16);
  const items = [];

  if (charId === 'mentor') {
    // AURA-9 HOLO-ORACLE: 3D Octahedron Crystal + Orbiting Energy Spheres
    items.push(...makeFrustumFaces3D(0, -11 + bob, 0, 0, 22, 24, 6, '#0ea5e9', '#e0f2fe'));
    items.push(...makeFrustumFaces3D(0, 13 + bob, 0, 22, 0, 24, 6, '#6366f1', '#c4b5fd'));
    items.push({ kind: 'sphere', pt: { x: 0, y: 1 + bob, z: 18 }, r: 7, col: '#fef08a', glow: true, zBias: 10 });
    items.push({ kind: 'sphere', pt: { x: 0, y: 1 + bob, z: -18 }, r: 6, col: '#38bdf8', glow: true, zBias: 10 });
    for (let i = 0; i < 4; i++) {
      const a = t * 2 + (i * Math.PI) / 2;
      items.push({
        kind: 'sphere',
        pt: { x: Math.cos(a) * 34, y: Math.sin(a * 2) * 10 + bob, z: Math.sin(a) * 34 },
        r: 4.5, col: i % 2 ? '#fde047' : '#38bdf8', glow: true
      });
    }
    return { items, glow, p1 };
  }

  switch (c.id) {
    case 'falcon': {
      // 1. КВАНТУМ-СҰҢҚАР (3D Cyber-Falcon Interceptor Mech)
      // Sculpted 3D Helmet & Glowing Cyan Visor (+Z)
      items.push(...makeFrustumFaces3D(0, -21 + bob, 0, 9, 16, 16, 6, '#0ea5e9', '#e0f2fe'));
      items.push(...makeBoxFaces3D(0, -20 + bob, 13, 18, 6, 6, '#0f172a', '#38bdf8', null, 6));
      items.push({ kind: 'sphere', pt: { x: -5, y: -20 + bob, z: 17 }, r: 3.2, col: '#fde047', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: 5, y: -20 + bob, z: 17 }, r: 3.2, col: '#fde047', glow: true, zBias: 12 });
      // Armored Chest Core & Glowing Reactor
      items.push(...makeFrustumFaces3D(0, 2 + bob, 0, 19, 13, 28, 6, '#0284c7', '#7dd3fc'));
      items.push({ kind: 'sphere', pt: { x: 0, y: 0 + bob, z: 16 }, r: 6.5, col: '#38bdf8', glow: true, zBias: 8 });
      // Swept 3D Aero Wings (Left & Right)
      items.push(...makeBoxFaces3D(-28, -2 + bob, -3, 30, 5, 18, '#06b6d4', '#e0f2fe', { roll: -0.2 + wingFlap, yaw: 0.2 }));
      items.push(...makeBoxFaces3D(28, -2 + bob, -3, 30, 5, 18, '#06b6d4', '#e0f2fe', { roll: 0.2 - wingFlap, yaw: -0.2 }));
      // Back Twin Jet Thrusters (-Z) with Golden Plasma Exhaust
      items.push(...makeFrustumFaces3D(-8, 4 + bob, -15, 5, 7, 18, 6, '#334155', '#38bdf8'));
      items.push(...makeFrustumFaces3D(8, 4 + bob, -15, 5, 7, 18, 6, '#334155', '#38bdf8'));
      items.push({ kind: 'sphere', pt: { x: -8, y: 16 + bob, z: -16 }, r: 5.5, col: '#fbbf24', glow: true });
      items.push({ kind: 'sphere', pt: { x: 8, y: 16 + bob, z: -16 }, r: 5.5, col: '#fbbf24', glow: true });
      // 3D Legs
      items.push(...makeBoxFaces3D(-8, 24 + bob, 0, 8, 16, 10, '#0f172a', '#38bdf8'));
      items.push(...makeBoxFaces3D(8, 24 + bob, 0, 8, 16, 10, '#0f172a', '#38bdf8'));
      break;
    }

    case 'titan': {
      // 2. МЕГА-ТИТАН (3D Heavy Golden Juggernaut Mech)
      items.push(...makeBoxFaces3D(0, 1 + bob * 0.6, 0, 32, 28, 22, '#f59e0b', '#fef08a'));
      items.push(...makeFrustumFaces3D(0, -21 + bob * 0.6, 0, 10, 14, 15, 6, '#1e293b', '#fbbf24'));
      items.push({ kind: 'sphere', pt: { x: -4.5, y: -21 + bob * 0.6, z: 13 }, r: 3.2, col: '#38bdf8', glow: true, zBias: 10 });
      items.push({ kind: 'sphere', pt: { x: 4.5, y: -21 + bob * 0.6, z: 13 }, r: 3.2, col: '#38bdf8', glow: true, zBias: 10 });
      // Chest Core (+Z) & Back Twin Fusion Reactors (-Z)
      items.push({ kind: 'sphere', pt: { x: 0, y: 0 + bob * 0.6, z: 14 }, r: 8, col: '#fef08a', glow: true, zBias: 10 });
      items.push(...makeFrustumFaces3D(-9, 0 + bob * 0.6, -15, 5, 6, 22, 6, '#475569', '#fde047'));
      items.push(...makeFrustumFaces3D(9, 0 + bob * 0.6, -15, 5, 6, 22, 6, '#475569', '#fde047'));
      // Shoulder Armor & Gauntlets
      items.push(...makeBoxFaces3D(-24, -5 + bob * 0.6, 0, 14, 16, 20, '#d97706', '#fef08a', { roll: 0.18 }));
      items.push(...makeBoxFaces3D(24, -5 + bob * 0.6, 0, 14, 16, 20, '#d97706', '#fef08a', { roll: -0.18 }));
      items.push(...makeBoxFaces3D(-25, 13 + bob * 0.6, 4, 11, 18, 13, '#334155', '#fbbf24'));
      items.push(...makeBoxFaces3D(25, 13 + bob * 0.6, 4, 11, 18, 13, '#334155', '#fbbf24'));
      items.push(...makeBoxFaces3D(-10, 24, 0, 12, 18, 15, '#1e293b', '#fbbf24'));
      items.push(...makeBoxFaces3D(10, 24, 0, 12, 18, 15, '#1e293b', '#fbbf24'));
      break;
    }

    case 'kitsune': {
      // 3. НЕОН-ТҮЛКІ (3D Cyber-Kitsune Fox with Sculpted Head, Glowing Eyes & 3 3D Energy Tails)
      // Sculpted 6-sided Cyber Fox Head
      items.push(...makeFrustumFaces3D(0, -17 + bob, 0, 12, 16, 17, 6, '#d946ef', '#f5d0fe'));
      // Pointed 3D Cyber Ears with Cyan Inner Glow
      items.push(...makeFrustumFaces3D(-10, -32 + bob, 0, 1, 6.5, 16, 4, '#a21caf', '#38bdf8', { roll: -0.2 }));
      items.push(...makeFrustumFaces3D(10, -32 + bob, 0, 1, 6.5, 16, 4, '#a21caf', '#38bdf8', { roll: 0.2 }));
      // Glowing Cyan Fox Eyes & Nose Gem on Front (+Z)
      items.push({ kind: 'sphere', pt: { x: -6, y: -18 + bob, z: 15 }, r: 3.8, col: '#38bdf8', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: 6, y: -18 + bob, z: 15 }, r: 3.8, col: '#38bdf8', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: 0, y: -13 + bob, z: 17 }, r: 3.0, col: '#fde047', glow: true, zBias: 14 });
      // Sleek Cyber Torso & Paws
      items.push(...makeFrustumFaces3D(0, 5 + bob, 0, 11, 16, 26, 6, '#3b0764', '#f0abfc'));
      items.push({ kind: 'sphere', pt: { x: 0, y: 2 + bob, z: 14 }, r: 5.5, col: '#f472b6', glow: true, zBias: 10 });
      items.push(...makeBoxFaces3D(-7, 23 + bob, 2, 7, 13, 9, '#701a75', '#f5d0fe'));
      items.push(...makeBoxFaces3D(7, 23 + bob, 2, 7, 13, 9, '#701a75', '#f5d0fe'));
      // 3 Volumetric 3D Energy Tails fanning out behind (-Z)
      [-0.6, 0, 0.6].forEach((ang, idx) => {
        const sway = Math.sin(t * 4.2 + idx) * 5;
        const tx = Math.sin(ang) * 24 + sway;
        const tz = -16 - Math.cos(ang) * 14;
        items.push(...makeFrustumFaces3D(tx * 0.55, 8 + bob, tz * 0.55, 6, 4, 18, 5, '#e879f9', '#38bdf8', { pitch: -0.65, yaw: ang }));
        items.push({ kind: 'sphere', pt: { x: tx, y: -1 + bob, z: tz - 6 }, r: 6.5, col: idx === 1 ? '#38bdf8' : '#f472b6', glow: true });
      });
      break;
    }

    case 'spider': {
      // 4. СПАЙДЕР-ТЕХ (6-Legged 360° 3D Arachnid Mech)
      items.push(...makeFrustumFaces3D(0, -5 + bob * 0.5, 0, 15, 25, 16, 8, '#10b981', '#a7f3d0'));
      items.push(...makeFrustumFaces3D(0, 9 + bob * 0.5, 0, 25, 15, 12, 8, '#064e3b', '#34d399'));
      items.push(...makeFrustumFaces3D(0, -2 + bob * 0.5, -20, 10, 14, 16, 6, '#047857', '#6ee7b7', { pitch: Math.PI / 2 }));
      items.push({ kind: 'sphere', pt: { x: 0, y: -5 + bob * 0.5, z: 23 }, r: 6, col: '#fde047', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: -9, y: -4 + bob * 0.5, z: 20 }, r: 4, col: '#38bdf8', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: 9, y: -4 + bob * 0.5, z: 20 }, r: 4, col: '#38bdf8', glow: true, zBias: 12 });
      const legAngles = [-2.2, -1.55, -0.9, 0.9, 1.55, 2.2];
      legAngles.forEach((la, idx) => {
        const step = Math.sin(t * 5 + idx * 1.1) * 4;
        const hx = Math.sin(la) * 21, hz = Math.cos(la) * 17;
        const kx = Math.sin(la) * 36, kz = Math.cos(la) * 30;
        const fx = Math.sin(la) * 44, fz = Math.cos(la) * 36;
        items.push({ kind: 'limb', p1: { x: hx, y: 4 + bob * 0.5, z: hz }, p2: { x: kx, y: -8 + step, z: kz }, w: 5.5, col: '#334155' });
        items.push({ kind: 'limb', p1: { x: kx, y: -8 + step, z: kz }, p2: { x: fx, y: 28 + step, z: fz }, w: 4.5, col: '#10b981' });
        items.push({ kind: 'sphere', pt: { x: kx, y: -8 + step, z: kz }, r: 4, col: '#fde047', glow: false });
      });
      break;
    }

    case 'rocket': {
      // 5. ТУРБО-РАКЕТА (3D Orbital Capsule Mech)
      items.push(...makeFrustumFaces3D(0, -28 + bob, 0, 2, 15, 18, 8, '#f43f5e', '#fecdd3'));
      items.push(...makeFrustumFaces3D(0, -4 + bob, 0, 15, 17, 30, 8, '#e11d48', '#fda4af'));
      items.push(...makeFrustumFaces3D(0, 17 + bob, 0, 13, 19, 13, 8, '#1e293b', '#94a3b8'));
      items.push({ kind: 'sphere', pt: { x: 0, y: -7 + bob, z: 17 }, r: 8.5, col: '#38bdf8', glow: true, zBias: 12 });
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        items.push(...makeBoxFaces3D(Math.cos(a) * 20, 13 + bob, Math.sin(a) * 20, 7, 18, 7, '#0f172a', '#fbbf24', { yaw: -a }));
      }
      items.push({ kind: 'sphere', pt: { x: 0, y: 29 + bob, z: 0 }, r: 9.5 + Math.sin(t * 16) * 2, col: '#f59e0b', glow: true });
      items.push({ kind: 'sphere', pt: { x: 0, y: 38 + bob, z: 0 }, r: 6 + Math.cos(t * 16) * 1.5, col: '#fef08a', glow: true });
      break;
    }

    case 'panther': {
      // 6. КИБЕР-ҚАБЫЛАН (3D Stealth Obsidian-Violet Panther Mech)
      items.push(...makeFrustumFaces3D(0, -19 + bob, 1, 12, 15, 16, 6, '#311042', '#c084fc'));
      items.push(...makeFrustumFaces3D(-9, -31 + bob, 0, 1, 5, 11, 4, '#581c87', '#e879f9'));
      items.push(...makeFrustumFaces3D(9, -31 + bob, 0, 1, 5, 11, 4, '#581c87', '#e879f9'));
      items.push({ kind: 'sphere', pt: { x: -5.5, y: -19 + bob, z: 15 }, r: 3.6, col: '#38bdf8', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: 5.5, y: -19 + bob, z: 15 }, r: 3.6, col: '#38bdf8', glow: true, zBias: 12 });
      items.push(...makeFrustumFaces3D(0, 3 + bob, 0, 18, 13, 26, 6, '#1e1b4b', '#a855f7'));
      items.push({ kind: 'sphere', pt: { x: 0, y: 1 + bob, z: 15 }, r: 5.5, col: '#c084fc', glow: true, zBias: 10 });
      items.push(...makeBoxFaces3D(-20, 0 + bob, 2, 9, 20, 11, '#3b0764', '#c084fc', { roll: 0.22 }));
      items.push(...makeBoxFaces3D(20, 0 + bob, 2, 9, 20, 11, '#3b0764', '#c084fc', { roll: -0.22 }));
      for (let s = 0; s < 5; s++) {
        const ty = 12 - s * 6.5 + bob;
        const tz = -14 - s * 5.5;
        const tx = Math.sin(t * 4 + s * 0.7) * (3 + s * 2);
        items.push({ kind: 'sphere', pt: { x: tx, y: ty, z: tz }, r: s === 4 ? 5.5 : 3.8, col: s === 4 ? '#38bdf8' : '#a855f7', glow: s === 4 });
      }
      break;
    }

    case 'monolith': {
      // 7. СЕРВЕР-ГОЛЕМ (3D Quantum Server Core + 4 Orbiting Pillars)
      items.push(...makeBoxFaces3D(0, 0 + bob * 0.5, 0, 26, 42, 20, '#0f172a', '#14b8a6'));
      items.push({ kind: 'sphere', pt: { x: 0, y: -9 + bob * 0.5, z: 12 }, r: 6.5, col: '#38bdf8', glow: true, zBias: 10 });
      items.push({ kind: 'sphere', pt: { x: 0, y: 9 + bob * 0.5, z: 12 }, r: 6.5, col: '#10b981', glow: true, zBias: 10 });
      items.push({ kind: 'sphere', pt: { x: 0, y: 0 + bob * 0.5, z: -12 }, r: 7.5, col: '#fbbf24', glow: true, zBias: 10 });
      for (let i = 0; i < 4; i++) {
        const a = t * 1.4 + (i * Math.PI) / 2;
        items.push(...makeBoxFaces3D(Math.cos(a) * 32, Math.sin(t * 3 + i) * 5, Math.sin(a) * 32, 7, 24, 7, '#0d9488', '#99f6e4', { yaw: -a }));
      }
      break;
    }

    case 'phoenix':
    default: {
      // 8. АЛТЫН-ФЕНИКС (Legendary 3D Solar Winged Guardian)
      items.push(...makeFrustumFaces3D(0, -19 + bob, 0, 8, 14, 16, 6, '#f59e0b', '#fef08a'));
      items.push(...makeFrustumFaces3D(0, 4 + bob, 0, 17, 10, 28, 6, '#d97706', '#fde047'));
      items.push({ kind: 'sphere', pt: { x: -4.5, y: -19 + bob, z: 13 }, r: 3.2, col: '#fef08a', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: 4.5, y: -19 + bob, z: 13 }, r: 3.2, col: '#fef08a', glow: true, zBias: 12 });
      items.push({ kind: 'sphere', pt: { x: 0, y: -1 + bob, z: 15 }, r: 7, col: '#fef08a', glow: true, zBias: 10 });
      const wf = Math.sin(t * 5) * 0.3;
      items.push(...makeBoxFaces3D(-26, -5 + bob, -2, 28, 5, 16, '#f59e0b', '#fef08a', { roll: -0.24 + wf, yaw: 0.22 }));
      items.push(...makeBoxFaces3D(-42, -13 + bob, -5, 20, 4, 12, '#ef4444', '#fde047', { roll: -0.42 + wf * 1.2, yaw: 0.3 }));
      items.push(...makeBoxFaces3D(26, -5 + bob, -2, 28, 5, 16, '#f59e0b', '#fef08a', { roll: 0.24 - wf, yaw: -0.22 }));
      items.push(...makeBoxFaces3D(42, -13 + bob, -5, 20, 4, 12, '#ef4444', '#fde047', { roll: 0.42 - wf * 1.2, yaw: -0.3 }));
      for (let i = 0; i < 8; i++) {
        const a = t * 2.2 + (i * Math.PI) / 4;
        items.push({ kind: 'sphere', pt: { x: Math.cos(a) * 13, y: -33 + bob, z: Math.sin(a) * 13 }, r: 2.6, col: '#fef08a', glow: true });
      }
      break;
    }
  }

  // 3D Equipped Accessory
  if (accId) {
    if (accId === 'crown') {
      items.push(...makeFrustumFaces3D(0, -34 + bob, 0, 11, 8, 8, 5, '#fbbf24', '#fef08a', null, 8));
    } else if (accId === 'visor') {
      items.push(...makeBoxFaces3D(0, -18 + bob, 16, 22, 6, 5, '#ec4899', '#fdf4ff', null, 14));
    } else if (accId === 'jet') {
      items.push(...makeBoxFaces3D(-7, 2 + bob, -16, 7, 20, 9, '#38bdf8', '#e0f2fe'));
      items.push(...makeBoxFaces3D(7, 2 + bob, -16, 7, 20, 9, '#38bdf8', '#e0f2fe'));
    } else if (accId === 'cape') {
      items.push(...makeBoxFaces3D(0, 9 + bob, -16, 26, 28, 3, '#7c3aed', '#c4b5fd', { pitch: 0.22 }));
    } else if (accId === 'drone' || accId === 'halo') {
      const da = t * 2.4;
      items.push({ kind: 'sphere', pt: { x: Math.cos(da) * 34, y: -24 + bob, z: Math.sin(da) * 34 }, r: 6, col: '#38bdf8', glow: true });
    }
  }

  return { items, glow, p1 };
}

function drawCharacter3DOnCanvas(ctx, charId, accId, cx, cy, scale, yaw, pitch, t, opts = {}) {
  const { items, glow } = buildCharacter3DMesh(charId, accId, t, opts.pose || 'idle');
  const fov = 320;
  const camZ = 220;

  // Pedestal 3D Hologram Base Ring
  if (opts.pedestal !== false) {
    ctx.save();
    ctx.translate(cx, cy + 38 * scale);
    ctx.scale(1, Math.max(0.24, Math.min(0.62, 0.34 + Math.sin(pitch) * 0.22)));
    const rg = ctx.createRadialGradient(0, 0, 3, 0, 0, 44 * scale);
    rg.addColorStop(0, shadeHex3D(glow, 1.15));
    rg.addColorStop(0.55, 'rgba(6, 182, 212, 0.26)');
    rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, 44 * scale, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(yaw);
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2 * scale;
    ctx.setLineDash([8 * scale, 5 * scale]);
    ctx.beginPath(); ctx.arc(0, 0, 34 * scale, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  const renderList = [];
  const lightDir = { x: 0.42, y: -0.62, z: 0.66 };

  for (const it of items) {
    if (it.kind === 'poly') {
      const tv = it.verts.map(v => rot3D(v.x * scale, v.y * scale, v.z * scale, yaw, pitch));
      const pts = tv.map(v => {
        const s = fov / Math.max(60, camZ - v.z);
        return { x: cx + v.x * s, y: cy + v.y * s };
      });
      if (it.cull) {
        const cross = (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y) - (pts[1].y - pts[0].y) * (pts[2].x - pts[0].x);
        if (cross < 0) continue;
      }
      const avgZ = tv.reduce((s, v) => s + v.z, 0) / tv.length + (it.zBias || 0) * scale;
      const ux = tv[1].x - tv[0].x, uy = tv[1].y - tv[0].y, uz = tv[1].z - tv[0].z;
      const vx = tv[2].x - tv[0].x, vy = tv[2].y - tv[0].y, vz = tv[2].z - tv[0].z;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const dot = Math.max(0, nx * lightDir.x + ny * lightDir.y + nz * lightDir.z);
      const brightness = 0.62 + dot * 0.62;
      renderList.push({
        kind: 'poly',
        z: avgZ,
        pts,
        fillTop: shadeHex3D(it.col, brightness * 1.12),
        fillBot: shadeHex3D(it.col, brightness * 0.82),
        stroke: it.stroke || shadeHex3D(it.col, 0.4)
      });
    } else if (it.kind === 'sphere') {
      const tv = rot3D(it.pt.x * scale, it.pt.y * scale, it.pt.z * scale, yaw, pitch);
      // If a front-mounted eye/core is rotated to the back side of the head, hide it cleanly when behind head center
      if (it.zBias && tv.z < -4 * scale) continue;
      const s = fov / Math.max(60, camZ - tv.z);
      renderList.push({
        kind: 'sphere',
        z: tv.z + (it.zBias || 0) * scale,
        x: cx + tv.x * s,
        y: cy + tv.y * s,
        r: Math.max(1.5, it.r * scale * s),
        col: it.col,
        glow: it.glow
      });
    } else if (it.kind === 'limb') {
      const a = rot3D(it.p1.x * scale, it.p1.y * scale, it.p1.z * scale, yaw, pitch);
      const b = rot3D(it.p2.x * scale, it.p2.y * scale, it.p2.z * scale, yaw, pitch);
      const sa = fov / Math.max(60, camZ - a.z);
      const sb = fov / Math.max(60, camZ - b.z);
      renderList.push({
        kind: 'limb',
        z: (a.z + b.z) / 2,
        x1: cx + a.x * sa, y1: cy + a.y * sa,
        x2: cx + b.x * sb, y2: cy + b.y * sb,
        w: Math.max(2, it.w * scale * ((sa + sb) / 2)),
        col: it.col
      });
    }
  }

  renderList.sort((a, b) => a.z - b.z);

  for (const r of renderList) {
    if (r.kind === 'poly') {
      ctx.beginPath();
      let minY = r.pts[0].y, maxY = r.pts[0].y;
      ctx.moveTo(r.pts[0].x, r.pts[0].y);
      for (let i = 1; i < r.pts.length; i++) {
        ctx.lineTo(r.pts[i].x, r.pts[i].y);
        if (r.pts[i].y < minY) minY = r.pts[i].y;
        if (r.pts[i].y > maxY) maxY = r.pts[i].y;
      }
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, minY, 0, Math.max(minY + 2, maxY));
      fg.addColorStop(0, r.fillTop);
      fg.addColorStop(1, r.fillBot);
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.strokeStyle = r.stroke;
      ctx.lineWidth = Math.max(0.9, 1.35 * scale);
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else if (r.kind === 'limb') {
      ctx.save();
      ctx.strokeStyle = r.col;
      ctx.lineWidth = r.w;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); ctx.stroke();
      ctx.restore();
    } else if (r.kind === 'sphere') {
      ctx.save();
      if (r.glow) {
        ctx.shadowColor = r.col;
        ctx.shadowBlur = 12 * scale;
      }
      const sg = ctx.createRadialGradient(r.x - r.r * 0.3, r.y - r.r * 0.3, r.r * 0.1, r.x, r.y, r.r);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.38, r.col);
      sg.addColorStop(1, shadeHex3D(r.col, 0.45));
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

/* ==================== GLOBAL 360° INTERACTIVE CHARACTER VIEWER MANAGER ==================== */
const ACTIVE_CHAR_CANVASES = new WeakMap();

function initChar360Canvas(canvas) {
  if (ACTIVE_CHAR_CANVASES.has(canvas)) return;
  const state = {
    yaw: 0.32,
    pitch: 0.14,
    autoSpin: canvas.dataset.autospin !== 'false',
    dragging: false,
    lastX: 0,
    lastY: 0,
    pose: canvas.dataset.pose || 'idle'
  };
  ACTIVE_CHAR_CANVASES.set(canvas, state);

  canvas.addEventListener('pointerdown', e => {
    state.dragging = true;
    state.autoSpin = false;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    e.stopPropagation();
  });

  canvas.addEventListener('pointermove', e => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.yaw += dx * 0.018;
    state.pitch = Math.max(-0.6, Math.min(0.6, state.pitch + dy * 0.014));
    const degEl = canvas.parentElement && canvas.parentElement.querySelector('.char360-deg');
    if (degEl) {
      const deg = ((Math.round((state.yaw * 180) / Math.PI) % 360) + 360) % 360;
      degEl.textContent = `${deg}°`;
    }
  });

  const endDrag = () => { state.dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
}

function char360MasterLoop(now) {
  const t = now * 0.001;
  const list = document.querySelectorAll('canvas.char360-canvas');
  list.forEach(cv => {
    initChar360Canvas(cv);
    const st = ACTIVE_CHAR_CANVASES.get(cv);
    if (!st) return;
    if (st.autoSpin && !st.dragging) {
      st.yaw += 0.015;
      const degEl = cv.parentElement && cv.parentElement.querySelector('.char360-deg');
      if (degEl) {
        const deg = ((Math.round((st.yaw * 180) / Math.PI) % 360) + 360) % 360;
        degEl.textContent = `${deg}°`;
      }
    }
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    const charId = cv.dataset.char360 || 'falcon';
    const accId = cv.dataset.acc || null;
    const scale = Math.min(w, h) / 112;
    drawCharacter3DOnCanvas(ctx, charId, accId, w / 2, h * 0.52, scale, st.yaw, st.pitch, t, {
      pose: st.pose,
      pedestal: w >= 68
    });
  });
  requestAnimationFrame(char360MasterLoop);
}
requestAnimationFrame(char360MasterLoop);

function hero3dHTML(charInput, accId = null, sizePx = 112, showBadge = true) {
  const id = typeof charInput === 'string' ? charInput : (charInput && charInput.id) || 'falcon';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.round(sizePx * dpr);
  return `<div class="char360-stage" style="width:${sizePx}px;height:${sizePx}px" title="360° бұру үшін тінтуірмен сүйре!">
    <canvas class="char360-canvas" width="${cw}" height="${cw}" data-char360="${id}" data-acc="${accId || ''}" style="width:${sizePx}px;height:${sizePx}px"></canvas>
    ${showBadge && sizePx >= 72 ? `<span class="char360-badge">↻ <b class="char360-deg">360°</b></span>` : ''}
  </div>`;
}

function oracle3dHTML(sizePx = 76) {
  return hero3dHTML('mentor', null, sizePx, sizePx >= 76);
}

function heroSVG(charInput, accId = null) {
  return hero3dHTML(charInput, accId, 44, false);
}
function oracleSVG() {
  return oracle3dHTML(40);
}
function robotSVG(charInput, accId = null) {
  if (charInput && charInput.id === 'mentor') return oracle3dHTML(40);
  return hero3dHTML(charInput, accId, 44, false);
}
function bot3dHTML(charInput, accId = null, sizePx = 112) {
  if (charInput && charInput.id === 'mentor') return oracle3dHTML(sizePx);
  return hero3dHTML(charInput, accId, sizePx, true);
}
