/* SchoolMind — Phase 4 High-Fidelity Vehicles, School Bus, Tubular Bicycle & Citizens
 * Unified 1.0x miniature scale (1 u = 1.0 m), sculpted wheel arches, tumblehome greenhouses,
 * smoked cabin glazing with visible seats/dashboards/steering wheels, layered headlamps,
 * separate brake/tail/turn/reverse lighting zones, animated bi-fold bus doors & stepwell,
 * and full tubular diamond-frame bicycle with hubs, calipers, chain-drive & crankset.
 */
window.createSchoolVehicles = function createSchoolVehicles(ctx) {
  'use strict';

  const { THREE, RC, canvasTex, textPlane, G, std, basic, mesh, box, cyl, sph, M, lerp, TAU } = ctx;
  const envTex = RC.envTex;

  const envMats = [];
  function envStd(color, o) {
    const m = RC.pbr(color, Object.assign({ envMap: envTex }, o));
    m.userData.env = m.envMapIntensity = (o && o.envMapIntensity) || 1;
    envMats.push(m);
    return m;
  }

  // Semi-transparent smoked automotive cabin glass (opaque interior sits cleanly inside -> zero alpha-sort conflict!)
  const CAR_GLASS = envStd(0x0d1824, {
    roughness: 0.05,
    metalness: 0.22,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const BUS_GLASS = envStd(0x102030, {
    roughness: 0.06,
    metalness: 0.18,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const CLEAR_LENS = envStd(0xf4f8ff, {
    roughness: 0.04,
    metalness: 0.10,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.40,
    depthWrite: false,
  });
  const MIRROR_GLASS = envStd(0xdbeafe, { roughness: 0.03, metalness: 0.96, envMapIntensity: 1.6 });
  const CHROME = envStd(0xe6ebf2, { roughness: 0.14, metalness: 0.92, envMapIntensity: 1.2 });
  const DARK_ALLOY = envStd(0x374151, { roughness: 0.28, metalness: 0.78, envMapIntensity: 0.9 });
  const TRIM = RC.pbr(0x191d24, { roughness: 0.62, metalness: 0.08 });
  const SEAL_RUBBER = RC.pbr(0x111419, { roughness: 0.84, metalness: 0.02 });
  const CABIN_UPHOLSTERY = RC.pbr(0x202631, { roughness: 0.86, metalness: 0.02 });
  const CABIN_DASH = RC.pbr(0x151921, { roughness: 0.72, metalness: 0.05 });
  const BUS_SEAT_MAT = RC.pbr(0x1e3a5f, { roughness: 0.80, metalness: 0.03 });
  const STEP_TREAD_MAT = RC.pbr(0x222730, { roughness: 0.88, metalness: 0.12 });

  // Shared static traffic headlamp/taillamp (used for distant city background vehicles; hero vehicles get per-instance dynamic zones)
  const HEADL_SHARED = RC.pbr(0xfffbeb, { emissive: 0xfff1c2, emissiveIntensity: 0.72, roughness: 0.12 });
  const TAILL_SHARED = RC.pbr(0xb91c1c, { emissive: 0xef4444, emissiveIntensity: 0.48, roughness: 0.20 });

  // Track all vehicle instances with dynamic lighting for night sync
  const trackedVehicles = new Set();
  let currentNightK = 0;

  // High-detail 10-spoke machined alloy rim texture + brake rotor/caliper depth (sRGB)
  const rimTex = canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#11151b'; g.fillRect(0, 0, w, w);
    // Vented steel brake disc & red/silver caliper visible behind spokes!
    g.fillStyle = '#525b66'; g.beginPath(); g.arc(c, c, 84, 0, TAU); g.fill();
    g.fillStyle = '#14181f'; g.beginPath(); g.arc(c, c, 52, 0, TAU); g.fill();
    g.fillStyle = '#b91c1c'; g.beginPath(); g.arc(c, c, 82, -0.55, 0.35); g.arc(c, c, 56, 0.35, -0.55, true); g.closePath(); g.fill();
    // Outer machined barrel lip
    g.strokeStyle = '#d6dde6'; g.lineWidth = 13; g.beginPath(); g.arc(c, c, 115, 0, TAU); g.stroke();
    g.strokeStyle = '#687382'; g.lineWidth = 4; g.beginPath(); g.arc(c, c, 108, 0, TAU); g.stroke();
    // 5 twin-split alloy spokes (10-rib modern OEM look)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      [-0.14, 0.14].forEach(off => {
        g.strokeStyle = '#dde4ec'; g.lineWidth = 11; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(c + Math.cos(a + off * 0.65) * 32, c + Math.sin(a + off * 0.65) * 32);
        g.lineTo(c + Math.cos(a + off) * 110, c + Math.sin(a + off) * 110);
        g.stroke();
      });
    }
    // Center hub cap + 5 lug bolts
    g.fillStyle = '#aeb7c4'; g.beginPath(); g.arc(c, c, 32, 0, TAU); g.fill();
    g.fillStyle = '#1f2630'; g.beginPath(); g.arc(c, c, 13, 0, TAU); g.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      g.fillStyle = '#2d3643';
      g.beginPath(); g.arc(c + Math.cos(a) * 22, c + Math.sin(a) * 22, 4.2, 0, TAU); g.fill();
    }
  });
  const RIM_FACE = envStd(0xffffff, { map: rimTex, roughness: 0.24, metalness: 0.82, envMapIntensity: 0.95 });

  // Heavy-duty steel bus wheel hub texture (8-lug commercial dish wheel)
  const busRimTex = canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#1e242c'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#cfd6df'; g.beginPath(); g.arc(c, c, 118, 0, TAU); g.fill();
    g.fillStyle = '#8b95a3'; g.beginPath(); g.arc(c, c, 94, 0, TAU); g.fill();
    // 8 ventilation hand-holes
    g.fillStyle = '#1a1f26';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.beginPath(); g.arc(c + Math.cos(a) * 74, c + Math.sin(a) * 74, 13, 0, TAU); g.fill();
    }
    // Center axle hub & 8 lug nuts
    g.fillStyle = '#2b333f'; g.beginPath(); g.arc(c, c, 44, 0, TAU); g.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      g.fillStyle = '#e2e8f0';
      g.beginPath(); g.arc(c + Math.cos(a) * 53, c + Math.sin(a) * 53, 4.5, 0, TAU); g.fill();
    }
  });
  const BUS_RIM_FACE = envStd(0xffffff, { map: busRimTex, roughness: 0.34, metalness: 0.72, envMapIntensity: 0.80 });

  // Slatted front radiator grille texture
  const grilleTex = canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#0c1016'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#64748b'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
    g.strokeStyle = '#334155'; g.lineWidth = 4;
    for (let y = 18; y < h - 12; y += 16) {
      g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke();
    }
    for (let x = 28; x < w - 20; x += 28) {
      g.strokeStyle = 'rgba(15,23,42,0.75)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, 8); g.lineTo(x, h - 8); g.stroke();
    }
    // Subtle neutral emblem oval in center (fictional clean badge)
    g.fillStyle = '#cbd5e1'; g.beginPath(); g.ellipse(w / 2, h / 2, 18, 11, 0, 0, TAU); g.fill();
    g.fillStyle = '#1e293b'; g.beginPath(); g.ellipse(w / 2, h / 2, 13, 7, 0, 0, TAU); g.fill();
  });
  const GRILLE_MAT = envStd(0xffffff, { map: grilleTex, roughness: 0.36, metalness: 0.55, envMapIntensity: 0.7 });

  // Crisp anti-moiré bicycle spoke disc (softens cleanly via mipmaps at distance, sharp tangents up close!)
  const bikeSpokeTex = canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    g.clearRect(0, 0, w, w);
    g.strokeStyle = 'rgba(220, 228, 238, 0.92)';
    g.lineWidth = 3.2;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const cross = (i % 2 ? 1 : -1) * 0.22;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 18, c + Math.sin(a) * 18);
      g.lineTo(c + Math.cos(a + cross) * 116, c + Math.sin(a + cross) * 116);
      g.stroke();
    }
    // Nipple ring & hub flange
    g.strokeStyle = '#9aa6b4'; g.lineWidth = 7;
    g.beginPath(); g.arc(c, c, 118, 0, TAU); g.stroke();
    g.fillStyle = '#cbd5e1';
    g.beginPath(); g.arc(c, c, 20, 0, TAU); g.fill();
  });
  const BIKE_SPOKE_MAT = RC.pbr(0xffffff, {
    map: bikeSpokeTex, alphaTest: 0.34, alphaToCoverage: true, transparent: false, side: THREE.DoubleSide,
    metalness: 0.78, roughness: 0.26,
  });

  // Glossy automotive clearcoat-like PBR paint cache (sRGB->Linear saturated base + crisp horizon sky specular!)
  const paintCache = new Map();
  function paintMat(color) {
    if (!paintCache.has(color)) {
      const linCol = new THREE.Color(color);
      if (linCol.convertSRGBToLinear) linCol.convertSRGBToLinear();
      paintCache.set(color, envStd(linCol, { roughness: 0.14, metalness: 0.12, envMapIntensity: 0.96 }));
    }
    return paintCache.get(color);
  }

  // Soft forward headlamp ground-beam decal (visible at night when headlamps are active!)
  const headBeamTex = canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0.0, 'rgba(255, 242, 196, 0.68)');
    gr.addColorStop(0.48, 'rgba(255, 234, 176, 0.28)');
    gr.addColorStop(1.0, 'rgba(255, 228, 164, 0.0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(w * 0.26, h);
    g.lineTo(w * 0.74, h);
    g.lineTo(w * 0.98, 0);
    g.lineTo(w * 0.02, 0);
    g.closePath();
    g.fill();
  });

  const plateCache = new Map();
  function plateMat(plate) {
    if (!plateCache.has(plate)) {
      const txt = plate.replace(/^(\d{3})([A-Z]{2,3})(\d{2})$/, '$1 $2 $3');
      const tex = canvasTex(256, 64, (g, w, h) => {
        g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#182028'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
        g.fillStyle = '#1992d4'; g.fillRect(4, 4, 34, h - 8);
        g.fillStyle = '#fff'; g.font = '700 15px Arial'; g.textAlign = 'center'; g.fillText('KZ', 21, h - 11);
        g.fillStyle = '#f3cf2f'; g.beginPath(); g.arc(21, 21, 6.5, 0, TAU); g.fill();
        g.fillStyle = '#111820'; g.font = '700 35px "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle';
        g.fillText(txt, 147, h / 2 + 2);
      });
      plateCache.set(plate, RC.pbr(0xffffff, { map: tex, roughness: 0.34 }));
    }
    return plateCache.get(plate);
  }

  const busSignCache = new Map();
  function busDestinationMat(label) {
    const key = label || 'МЕКТЕП АВТОБУСЫ';
    if (!busSignCache.has(key)) {
      const tex = canvasTex(512, 96, (g, w, h) => {
        g.fillStyle = '#090d14'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#334155'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6);
        g.fillStyle = '#fbbf24';
        g.font = '800 32px "JetBrains Mono", "Golos Text", Arial';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(key, w / 2, h / 2 + 2);
      });
      busSignCache.set(key, RC.pbr(0xffffff, { map: tex, emissive: 0xf59e0b, emissiveMap: tex, emissiveIntensity: 0.65, roughness: 0.25 }));
    }
    return busSignCache.get(key);
  }

  function sideText(text, w, h, bg, fg) {
    return textPlane([{ t: text, c: fg }], w, h, { bg, w: 640, h: 112, font: '900 42px "Golos Text", Arial, sans-serif' });
  }

  /* ---------------- 1:1 Coherent Real-World Vehicle Profiles (1 u = 1.0 m) ---------------- */
  const PROFILES = {
    sedan: {
      L: 4.36, W: 1.78, r: 0.325, tireW: 0.225, wf: 1.34, wr: -1.30,
      base: 0.22, noseH: 0.72, hoodU: 0.92, hoodH: 0.93,
      wsU: 0.22, roofH: 1.43, roofU: -0.82, rwU: -1.56, rwH: 0.99, tailH: 0.95,
      cabinW: 0.83, seats: 2,
    },
    sport: {
      L: 4.18, W: 1.80, r: 0.325, tireW: 0.245, wf: 1.28, wr: -1.25,
      base: 0.19, noseH: 0.64, hoodU: 0.72, hoodH: 0.85,
      wsU: -0.02, roofH: 1.26, roofU: -0.74, rwU: -1.72, rwH: 0.89, tailH: 0.85,
      cabinW: 0.80, seats: 1,
    },
    hatch: {
      L: 3.90, W: 1.73, r: 0.315, tireW: 0.215, wf: 1.24, wr: -1.20,
      base: 0.22, noseH: 0.72, hoodU: 0.84, hoodH: 0.93,
      wsU: 0.18, roofH: 1.45, roofU: -1.34, rwU: -1.74, rwH: 0.97, tailH: 0.92,
      cabinW: 0.84, seats: 2,
    },
    suv: {
      L: 4.48, W: 1.86, r: 0.355, tireW: 0.245, wf: 1.38, wr: -1.34,
      base: 0.28, noseH: 0.90, hoodU: 1.02, hoodH: 1.11,
      wsU: 0.34, roofH: 1.71, roofU: -1.78, rwU: -2.06, rwH: 1.20, tailH: 1.14,
      cabinW: 0.85, seats: 2,
    },
    van: {
      L: 4.66, W: 1.88, r: 0.355, tireW: 0.235, wf: 1.50, wr: -1.42,
      base: 0.26, noseH: 0.88, hoodU: 1.58, hoodH: 1.08,
      wsU: 0.92, roofH: 1.90, roofU: -1.96, rwU: -2.14, rwH: 1.12, tailH: 1.06,
      cabinW: 0.88, seats: 2,
    },
    bus: {
      L: 7.60, W: 2.28, r: 0.44, tireW: 0.29, wf: 1.44, wr: -2.15,
      base: 0.32, noseH: 1.08, hoodU: 2.98, hoodH: 1.22,
      wsU: 2.68, roofH: 2.74, roofU: -3.52, rwU: -3.68, rwH: 1.48, tailH: 1.42,
    },
    citybus: {
      L: 9.00, W: 2.38, r: 0.46, tireW: 0.30, wf: 2.45, wr: -2.75,
      base: 0.31, noseH: 1.08, hoodU: 4.22, hoodH: 1.18,
      wsU: 4.05, roofH: 2.86, roofU: -4.22, rwU: -4.38, rwH: 1.52, tailH: 1.46,
    },
  };

  // Lower fender/door/bumper body profile (inset by bevel = 0.055 so extruded outer bounds match [-p.L/2, +p.L/2]!)
  function lowerBodyShape(p) {
    const BEV = 0.055;
    const s = new THREE.Shape(), L2 = p.L / 2 - BEV, ar = p.r + 0.095, ay = p.r, baseY = p.base + BEV * 0.4;
    s.moveTo(-L2 + 0.12, baseY);
    [p.wr, p.wf].forEach(wx => {
      s.lineTo(wx - ar, baseY);
      s.lineTo(wx - ar, ay + 0.03);
      s.absarc(wx, ay + 0.03, ar, Math.PI, 0, true);
      s.lineTo(wx + ar, baseY);
    });
    s.lineTo(L2 - 0.14, baseY);
    s.quadraticCurveTo(L2, baseY, L2, baseY + 0.12);
    s.lineTo(L2, p.noseH - BEV - 0.06);
    s.quadraticCurveTo(L2, p.noseH - BEV + 0.02, L2 - 0.22, p.noseH - BEV + 0.06);
    s.lineTo(p.hoodU, p.hoodH - BEV);
    // Beltline running back to trunk/tailgate deck
    s.lineTo(p.rwU, p.rwH - BEV);
    s.lineTo(-L2 + 0.16, p.tailH - BEV);
    s.quadraticCurveTo(-L2, p.tailH - BEV, -L2, p.tailH - BEV - 0.12);
    s.lineTo(-L2, baseY + 0.12);
    s.quadraticCurveTo(-L2, baseY, -L2 + 0.12, baseY);
    return s;
  }

  // Upper cabin greenhouse + curved roof arch profile (narrower tumblehome width!)
  function cabinRoofShape(p) {
    const s = new THREE.Shape();
    s.moveTo(p.rwU + 0.04, p.rwH - 0.03);
    s.lineTo(p.hoodU - 0.04, p.hoodH - 0.03);
    s.lineTo(p.wsU + 0.16, p.roofH - 0.06);
    // Smooth curved roof crown!
    s.quadraticCurveTo((p.wsU + p.roofU) * 0.5, p.roofH + 0.055, p.roofU - 0.12, p.roofH - 0.05);
    s.lineTo(p.rwU + 0.04, p.rwH - 0.03);
    return s;
  }

  // Full bus profile (with short school-bus front nose & curved roof crown)
  function busBodyShape(p) {
    const s = new THREE.Shape(), L2 = p.L / 2, ar = p.r + 0.065, ay = p.r;
    s.moveTo(-L2 + 0.14, p.base);
    [p.wr, p.wf].forEach(wx => {
      s.lineTo(wx - ar, p.base);
      s.lineTo(wx - ar, ay + 0.02);
      s.absarc(wx, ay + 0.02, ar, Math.PI, 0, true);
      s.lineTo(wx + ar, p.base);
    });
    s.lineTo(L2 - 0.16, p.base);
    s.quadraticCurveTo(L2, p.base, L2, p.base + 0.16);
    s.lineTo(L2, p.noseH - 0.08);
    s.quadraticCurveTo(L2, p.noseH + 0.05, L2 - 0.22, p.noseH + 0.09);
    s.lineTo(p.hoodU, p.hoodH);
    s.lineTo(p.wsU + 0.10, p.roofH - 0.10);
    s.quadraticCurveTo(p.wsU - 0.10, p.roofH + 0.03, p.wsU - 0.38, p.roofH + 0.03);
    s.lineTo(p.roofU + 0.28, p.roofH + 0.03);
    s.quadraticCurveTo(p.roofU, p.roofH + 0.02, p.roofU - 0.08, p.roofH - 0.10);
    s.lineTo(-L2 + 0.06, p.tailH);
    s.lineTo(-L2 + 0.02, p.base + 0.16);
    s.quadraticCurveTo(-L2 + 0.02, p.base, -L2 + 0.14, p.base);
    return s;
  }

  function extrudeAlongX(shape, W, bevel = 0.055, bt = 0.075) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.02, W - 2 * bt),
      bevelEnabled: true, bevelThickness: bt, bevelSize: bevel, bevelSegments: 4, curveSegments: 20,
    });
    geo.rotateY(-Math.PI / 2);
    geo.translate((W - 2 * bt) / 2, 0, 0);
    geo.computeVertexNormals();
    return geo;
  }

  function lineAt(a, b, v) {
    const t = (v - a[1]) / (b[1] - a[1]);
    return a[0] + (b[0] - a[0]) * t;
  }

  function slopedPanel(g, a, b, width, mat, k0 = 0.06, k1 = 0.94, off = 0.015, renderOrder = 0) {
    const pa = [lerp(a[0], b[0], k0), lerp(a[1], b[1], k0)];
    const pb = [lerp(a[0], b[0], k1), lerp(a[1], b[1], k1)];
    const du = pb[0] - pa[0], dv = pb[1] - pa[1], len = Math.hypot(du, dv);
    const nu = dv / len, nv = -du / len;
    const m = new THREE.Mesh(G(`spn_${width.toFixed(3)}_${len.toFixed(3)}`, () => new THREE.PlaneGeometry(width, len)), mat);
    m.position.set(0, (pa[1] + pb[1]) / 2 + nv * off, (pa[0] + pb[0]) / 2 + nu * off);
    m.rotation.x = Math.atan2(du, dv);
    if (renderOrder) m.renderOrder = renderOrder;
    g.add(m);
    return m;
  }

  // Straight beveled bar between two side-profile points (u = length axis Z, v = height Y) at lateral offset x
  function profileBar(g, a, b, x, tw, td, mat) {
    const du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv);
    const m = mesh(RC.bevelBoxGeo(tw, len, td, Math.min(0.012, tw * 0.2), 1), mat, x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2, g);
    m.rotation.x = Math.atan2(du, dv);
    return m;
  }

  // Ultra-clean 3-draw-call wheel assembly (replaces 8-draw-call multi-material + dual-torus wheel -> -450 draw calls & -110k tris!)
  function addWheel(g, x, z, r, w = 0.225, steerable = false, isBus = false) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, r, z);
    g.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    // 1) Single-material open-ended circumferential tread band
    const tread = mesh(
      G(`p10_tread_${r}_${w}`, () => new THREE.CylinderGeometry(r, r, w * 0.86, 24, 1, true)),
      RC.MATS.tireRubber, 0, 0, 0, spinGroup
    );
    tread.rotation.z = Math.PI / 2;

    // 2) Single-material sidewall barrel + outer rounded shoulder
    const s = Math.sign(x) || 1;
    const sw = mesh(
      G(`p10_tsw_${r}_${w}`, () => new THREE.CylinderGeometry(r - 0.012, r - 0.012, w * 0.90, 24)),
      RC.MATS.tireSidewall, 0, 0, 0, spinGroup, false
    );
    sw.rotation.z = Math.PI / 2;

    // 3) Single-material machined alloy / steel rim disc facing outward
    const rimR = isBus ? r * 0.60 : r * 0.64;
    const rim = mesh(
      G(`p10_rim_${rimR.toFixed(3)}`, () => new THREE.CircleGeometry(rimR, 24)),
      isBus ? BUS_RIM_FACE : RIM_FACE,
      s * (w * 0.45 + 0.004), 0, 0, spinGroup, false
    );
    rim.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;

    spinGroup.userData.radius = r;
    g.userData.wheels.push(spinGroup);
    if (steerable) g.userData.frontSteer.push(steerPivot);
    return steerPivot;
  }

  function addPlates(g, plate, y, front, back) {
    const pm = plateMat(plate);
    const holderG = G('p4_plateHolder', () => RC.bevelBoxGeo(0.54, 0.14, 0.022, 0.006, 1));
    const pg = G('p4_plateFace', () => new THREE.PlaneGeometry(0.50, 0.115));
    [
      [front, 0],
      [back, Math.PI],
    ].forEach(([zPos, ry], idx) => {
      const holder = new THREE.Mesh(holderG, TRIM);
      holder.position.set(0, y, zPos);
      g.add(holder);
      const pf = new THREE.Mesh(pg, pm);
      pf.position.set(0, y, zPos + (idx === 0 ? 0.013 : -0.013));
      pf.rotation.y = ry;
      g.add(pf);
      if (idx === 0) g.userData.plateMesh = pf;
    });
  }

  const SHARED_BEAM_MAT = new THREE.MeshBasicMaterial({
    map: headBeamTex, transparent: true, opacity: 0.0, depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
  });

  // Per-vehicle dynamic lighting materials (headlamp, tail position, brake zone, left/right turn blinkers, reverse)
  function createVehicleLightRig(g, dynamic = true) {
    if (!dynamic) {
      const bm = new THREE.Mesh(G('p8_headBeam', () => new THREE.PlaneGeometry(2.55, 5.2).rotateX(-Math.PI / 2)), SHARED_BEAM_MAT);
      bm.position.set(0, 0.024, 4.65);
      bm.renderOrder = 2;
      g.add(bm);
      return {
        headMat: HEADL_SHARED,
        tailMat: TAILL_SHARED,
        brakeMat: TAILL_SHARED,
        turnLMat: RC.pbr(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.12, roughness: 0.25 }),
        turnRMat: RC.pbr(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.12, roughness: 0.25 }),
        revMat: RC.pbr(0xe2e8f0, { roughness: 0.22 }),
      };
    }
    const rig = {
      headMat: RC.pbr(0xfffdf2, { emissive: 0xfff0c2, emissiveIntensity: 0.45 + currentNightK * 1.35, roughness: 0.12, unique: true }),
      tailMat: RC.pbr(0x991b1b, { emissive: 0xef4444, emissiveIntensity: 0.30 + currentNightK * 0.85, roughness: 0.20, unique: true }),
      brakeMat: RC.pbr(0x7f1d1d, { emissive: 0xff1e14, emissiveIntensity: 0.08, roughness: 0.18, unique: true }),
      turnLMat: RC.pbr(0xb45309, { emissive: 0xfbbf24, emissiveIntensity: 0.05, roughness: 0.22, unique: true }),
      turnRMat: RC.pbr(0xb45309, { emissive: 0xfbbf24, emissiveIntensity: 0.05, roughness: 0.22, unique: true }),
      revMat: RC.pbr(0xe2e8f0, { emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 0.18, unique: true }),
      beamMat: new THREE.MeshBasicMaterial({
        map: headBeamTex, transparent: true, opacity: 0.0, depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
      }),
      state: { brake: false, reverse: false, turnL: false, turnR: false, hazard: false, parked: false },
    };
    [rig.headMat, rig.tailMat, rig.brakeMat, rig.turnLMat, rig.turnRMat, rig.revMat].forEach(m => {
      m.userData.allowCityMerge = true;
    });
    const beamMesh = new THREE.Mesh(G('p8_headBeam', () => new THREE.PlaneGeometry(2.55, 5.2).rotateX(-Math.PI / 2)), rig.beamMat);
    beamMesh.position.set(0, 0.024, 4.65);
    beamMesh.renderOrder = 2;
    g.add(beamMesh);
    g.userData.lights = rig;
    trackedVehicles.add(g);
    return rig;
  }

  /* ---------------- Phase 5 Natural Articulated People Delegation ---------------- */
  const CHARS = window.createSchoolCharacters ? window.createSchoolCharacters(ctx) : null;
  function makePerson(o = {}) {
    return CHARS.makePerson(o);
  }

  /* ---------------- High-Fidelity Passenger Car, Bus & Bicycle Builder ---------------- */
  function makeCar(o = {}) {
    let type = o.type || 'sedan';
    if (type === 'beetle') type = 'hatch';
    const g = new THREE.Group();
    g.userData.wheels = [];
    g.userData.frontSteer = [];
    const paint = paintMat(o.color ?? 0x1f5fae);
    const dynamicLights = o.dynamicLights !== false;

    /* ==================== A) PASSENGER CARS (sedan, sport, hatch, suv, van) ==================== */
    if (PROFILES[type] && type !== 'bus' && type !== 'citybus') {
      const p = PROFILES[type], L2 = p.L / 2, W = p.W, cabW = W * p.cabinW;
      const lights = createVehicleLightRig(g, dynamicLights);

      RC.addContactShadow(g, W * 1.16, p.L * 1.07, 0.50, 0.015);

      // 1. Dark underbody chassis pan + wheel-well inner liners
      box(W - 0.36, p.r * 1.30, p.L - 0.52, TRIM, 0, p.base + p.r * 0.42, 0, g, false);

      // 2. Sculpted Lower Fender/Door/Bumper Body (full width W, beveled contours)
      const lowerMesh = new THREE.Mesh(G('p4_low_' + type, () => extrudeAlongX(lowerBodyShape(p), W, 0.055, 0.075)), paint);
      lowerMesh.castShadow = true; lowerMesh.receiveShadow = true;
      g.add(lowerMesh);

      // 3. Tumblehome Curved Roof Crown + Sleek A & C Pillars (genuinely open front/rear/side windows!)
      const wsBot = [p.hoodU - 0.03, p.hoodH], wsTop = [p.wsU + 0.13, p.roofH - 0.04];
      const rfMid = [(p.wsU + p.roofU) * 0.5, p.roofH + 0.058];
      const rwTop = [p.roofU - 0.10, p.roofH - 0.04], rwBot = [p.rwU + 0.03, p.rwH];

      const roofGeo = G('p4_roofCrown_' + type, () => {
        const s = new THREE.Shape();
        s.moveTo(wsTop[0] + 0.02, wsTop[1] - 0.01);
        s.quadraticCurveTo(rfMid[0], rfMid[1], rwTop[0] - 0.02, rwTop[1] - 0.01);
        s.lineTo(rwTop[0] + 0.04, rwTop[1] - 0.065);
        s.quadraticCurveTo(rfMid[0], rfMid[1] - 0.062, wsTop[0] - 0.04, wsTop[1] - 0.065);
        s.closePath();
        return extrudeAlongX(s, cabW, 0.028, 0.036);
      });
      const roofMesh = new THREE.Mesh(roofGeo, paint);
      roofMesh.castShadow = true; roofMesh.receiveShadow = true;
      g.add(roofMesh);

      // Left & Right A-pillars and C-pillars framing the open windscreen, side glass, and rear backlight
      [-1, 1].forEach(s => {
        const px = s * (cabW * 0.5 - 0.032);
        profileBar(g, [wsBot[0] - 0.02, wsBot[1] - 0.02], [wsTop[0], wsTop[1] - 0.02], px, 0.052, 0.062, paint);
        profileBar(g, [rwTop[0], rwTop[1] - 0.02], [rwBot[0] + 0.02, rwBot[1] - 0.02], px, 0.058, 0.078, paint);
      });

      // 4. Visible Opaque Interior Cabin Behind Windscreen & Side Glass (Dashboard, Steering Wheel, Seats & Headrests!)
      if (o.lod !== 'traffic') {
        const cabFloorY = p.hoodH - 0.24;
        const intW = cabW - 0.16;
        // Interior tub floor & rear parcel shelf
        box(intW, 0.06, (p.hoodU - p.rwU) - 0.22, CABIN_UPHOLSTERY, 0, cabFloorY, (p.hoodU + p.rwU) * 0.5, g, false);
        // Sculpted dashboard cowl + central infotainment screen + driver instrument binnacle
        mesh(RC.bevelBoxGeo(intW - 0.04, 0.22, 0.34, 0.02, 1), CABIN_DASH, 0, p.hoodH - 0.05, p.hoodU - 0.26, g, false);
        box(0.22, 0.09, 0.03, envStd(0x1e293b, { emissive: 0x38bdf8, emissiveIntensity: 0.22, roughness: 0.2 }), 0, p.hoodH + 0.05, p.hoodU - 0.38, g, false);
        // Steering wheel on left-hand drive side (+X in vehicle local coords when facing +Z!)
        const swCol = cyl(0.022, 0.026, 0.16, CABIN_DASH, intW * 0.26, p.hoodH + 0.01, p.hoodU - 0.42, g, 8, false);
        swCol.rotation.x = 0.46;
        const swRing = mesh(G('p4_steerWheel', () => new THREE.TorusGeometry(0.115, 0.016, 8, 18)), SEAL_RUBBER, intW * 0.26, p.hoodH + 0.045, p.hoodU - 0.49, g, false);
        swRing.rotation.x = 0.46;

        // Front Bucket Seats + Headrests
        const frontSeatZ = (p.wsU + p.roofU) * 0.5 + 0.16;
        [-1, 1].forEach(side => {
          const sx = side * (intW * 0.26);
          mesh(RC.bevelBoxGeo(0.36, 0.10, 0.38, 0.018, 1), CABIN_UPHOLSTERY, sx, cabFloorY + 0.09, frontSeatZ + 0.06, g, false);
          const back = mesh(RC.bevelBoxGeo(0.35, 0.40, 0.09, 0.02, 1), CABIN_UPHOLSTERY, sx, cabFloorY + 0.28, frontSeatZ - 0.11, g, false);
          back.rotation.x = -0.16;
          mesh(RC.bevelBoxGeo(0.18, 0.13, 0.07, 0.018, 1), CABIN_UPHOLSTERY, sx, cabFloorY + 0.53, frontSeatZ - 0.16, g, false);
        });
        // Rear Bench Seat + Headrests (for 4/5-door profiles)
        if (p.seats >= 2) {
          const rearZ = p.roofU + 0.14;
          mesh(RC.bevelBoxGeo(intW - 0.08, 0.10, 0.36, 0.018, 1), CABIN_UPHOLSTERY, 0, cabFloorY + 0.10, rearZ + 0.08, g, false);
          const rBack = mesh(RC.bevelBoxGeo(intW - 0.08, 0.36, 0.09, 0.02, 1), CABIN_UPHOLSTERY, 0, cabFloorY + 0.27, rearZ - 0.09, g, false);
          rBack.rotation.x = -0.14;
          [-intW * 0.27, intW * 0.27].forEach(hx => {
            mesh(RC.bevelBoxGeo(0.17, 0.11, 0.065, 0.015, 1), CABIN_UPHOLSTERY, hx, cabFloorY + 0.49, rearZ - 0.13, g, false);
          });
        }
      } else {
        box(cabW - 0.18, 0.08, (p.hoodU - p.rwU) - 0.24, CABIN_DASH, 0, p.hoodH - 0.12, (p.hoodU + p.rwU) * 0.5, g, false);
      }

      // 5. EPDM Perimeter Seals, Wiper Cowl, Raked Windscreen, Rear Glass & Smoked Side Glazing
      // Thin top/bottom rubber gasket bands only (leaving glass 100% transparent into the cabin!)
      slopedPanel(g, wsBot, wsTop, cabW - 0.04, SEAL_RUBBER, 0.00, 0.08, 0.010);
      slopedPanel(g, wsBot, wsTop, cabW - 0.04, SEAL_RUBBER, 0.93, 1.00, 0.010);
      slopedPanel(g, rwTop, rwBot, cabW - 0.06, SEAL_RUBBER, 0.00, 0.08, 0.010);
      slopedPanel(g, rwTop, rwBot, cabW - 0.06, SEAL_RUBBER, 0.92, 1.00, 0.010);
      // Glazed windscreen & rear backlight (renderOrder = 2)
      slopedPanel(g, wsBot, wsTop, cabW - 0.09, CAR_GLASS, 0.06, 0.94, 0.012, 2);
      slopedPanel(g, rwTop, rwBot, cabW - 0.11, CAR_GLASS, 0.07, 0.93, 0.012, 2);
      // High-mount third brake light (CHMSL) at top of rear window!
      slopedPanel(g, rwTop, rwBot, 0.34, lights.brakeMat, 0.08, 0.14, 0.018);

      // Side windows + EPDM window trim + B-pillar + Door-panel breaks + Pull door handles + Side mirrors!
      const sideWinGeo = G('p4_sw_' + type, () => {
        const belt = p.hoodH + 0.015, top = p.roofH - 0.10;
        const fb = lineAt(wsBot, wsTop, belt) - 0.11, ft = lineAt(wsBot, wsTop, top) - 0.08;
        const rb = lineAt(rwTop, rwBot, Math.max(belt, p.rwH + 0.01)) + 0.11, rt = lineAt(rwTop, rwBot, top) + 0.08;
        const s = new THREE.Shape();
        s.moveTo(fb, belt); s.lineTo(ft, top); s.lineTo(rt, top); s.lineTo(rb, belt); s.closePath();
        const geo = new THREE.ShapeGeometry(s);
        geo.rotateY(-Math.PI / 2);
        return geo;
      });
      const bPillarZ = (p.wsU + p.roofU) * 0.5 + 0.04;
      [-1, 1].forEach(s => {
        const glassX = s * (cabW * 0.5 - 0.015);
        const wm = new THREE.Mesh(sideWinGeo, CAR_GLASS);
        wm.position.x = glassX;
        wm.renderOrder = 2;
        g.add(wm);

        // Matte-black B-pillar divider & lower window beltline chrome/rubber weatherstrip
        const bPillar = box(0.025, p.roofH - p.hoodH - 0.08, 0.085, SEAL_RUBBER, glassX + s * 0.006, (p.roofH + p.hoodH) * 0.5 - 0.03, bPillarZ, g, false);
        bPillar.rotation.z = -s * 0.10;
        box(0.024, 0.026, (p.hoodU - p.rwU) - 0.24, SEAL_RUBBER, s * (W * 0.48), p.hoodH + 0.005, (p.hoodU + p.rwU) * 0.5, g, false);

        // Crisp body-panel door shutlines & lower rocker sill trim
        const bodySideX = s * (W * 0.5 + 0.002);
        [p.hoodU - 0.12, bPillarZ, p.roofU - 0.08].forEach(sz => {
          if (p.seats === 1 && sz < bPillarZ - 0.1) return;
          box(0.008, p.hoodH - p.base - 0.12, 0.012, SEAL_RUBBER, bodySideX, (p.hoodH + p.base) * 0.5, sz, g, false);
        });
        box(0.035, 0.065, (p.wf - p.wr) - p.r * 2.1, TRIM, s * (W * 0.49), p.base + 0.045, (p.wf + p.wr) * 0.5, g, false);

        // Sculpted pull door handles (front + rear for 4-door)
        const handleZs = p.seats >= 2 ? [bPillarZ + 0.22, p.roofU + 0.18] : [bPillarZ + 0.08];
        handleZs.forEach(hz => {
          mesh(RC.bevelBoxGeo(0.032, 0.034, 0.15, 0.008, 1), paint, s * (W * 0.5 + 0.012), p.hoodH - 0.12, hz, g);
        });

        // Aerodynamic Side Mirrors on angled stalks + reflective mirror glass + amber blinker insert!
        const mx = s * (W * 0.5 + 0.065), my = p.hoodH + 0.045, mz = p.hoodU - 0.22;
        const stalk = box(0.09, 0.032, 0.045, SEAL_RUBBER, s * (W * 0.48), my - 0.025, mz, g);
        stalk.rotation.z = s * 0.25;
        mesh(RC.bevelBoxGeo(0.125, 0.088, 0.155, 0.022, 2), paint, mx, my, mz - 0.02, g);
        mesh(G('p4_mirFace', () => new THREE.PlaneGeometry(0.105, 0.068)), MIRROR_GLASS, mx, my, mz - 0.099, g, false).rotation.y = Math.PI;
        box(0.09, 0.016, 0.02, s > 0 ? lights.turnLMat : lights.turnRMat, mx + s * 0.02, my - 0.01, mz + 0.052, g, false);
      });

      // Optional racing stripe for silver display sport coupe
      if (o.stripe != null) {
        const sm = paintMat(o.stripe);
        slopedPanel(g, [L2 - 0.22, p.noseH + 0.07], [p.hoodU, p.hoodH], 0.30, sm, 0.02, 0.98, 0.006);
        box(0.30, 0.012, (p.wsU - p.roofU) - 0.1, sm, 0, p.roofH + 0.034, (p.wsU + p.roofU) * 0.5, g, false);
      }

      // 6. Integrated Front & Rear Bumpers, Grille, Layered Headlamp Lenses & Multi-Zone Taillamps!
      // Front radiator grille + lower air-dam intake + front bumper guard (proudly flush on +L2 exterior fascia!)
      mesh(RC.bevelBoxGeo(W * 0.46, 0.18, 0.045, 0.012, 1), GRILLE_MAT, 0, p.noseH - 0.24, L2 + 0.014, g, false);
      mesh(RC.bevelBoxGeo(W * 0.62, 0.085, 0.04, 0.01, 1), TRIM, 0, p.base + 0.15, L2 + 0.012, g, false);
      mesh(RC.bevelBoxGeo(W - 0.08, 0.105, 0.12, 0.025, 2), TRIM, 0, p.base + 0.06, L2 - 0.01, g);
      // Rear bumper lower diffuser + twin chrome exhaust tips
      mesh(RC.bevelBoxGeo(W - 0.08, 0.115, 0.12, 0.025, 2), TRIM, 0, p.base + 0.065, -L2 + 0.01, g);
      [-1, 1].forEach(s => {
        const ex = cyl(0.034, 0.034, 0.11, CHROME, s * (W * 0.30), p.base + 0.055, -L2 - 0.035, g, 12, false);
        ex.rotation.x = Math.PI / 2;
      });

      // Layered Front Headlamps + Turn Indicators + Rear Tail/Brake/Turn/Reverse Clusters
      [-1, 1].forEach(s => {
        const hx = s * (W * 0.5 - 0.24), hy = p.noseH - 0.12, hz = L2 + 0.006;
        const turnMat = s > 0 ? lights.turnLMat : lights.turnRMat;
        // Dark projector bezel + glowing LED projector + amber outer indicator + clear outer glass lens!
        mesh(RC.bevelBoxGeo(0.35, 0.13, 0.055, 0.014, 1), TRIM, hx, hy, hz, g, false);
        mesh(RC.bevelBoxGeo(0.21, 0.082, 0.042, 0.010, 1), lights.headMat, hx - s * 0.04, hy + 0.006, hz + 0.016, g, false);
        box(0.29, 0.020, 0.045, lights.headMat, hx, hy - 0.040, hz + 0.018, g, false); // LED DRL signature strip
        box(0.08, 0.072, 0.042, turnMat, hx + s * 0.105, hy + 0.008, hz + 0.016, g, false);
        const hLens = mesh(RC.bevelBoxGeo(0.355, 0.135, 0.022, 0.010, 1), CLEAR_LENS, hx, hy, hz + 0.034, g, false);
        hLens.renderOrder = 2;

        // Rear multi-zone taillamp cluster: dark housing + ruby tail bar + bright brake zone + amber turn + white reverse
        const tx = s * (W * 0.5 - 0.24), ty = p.tailH - 0.16, tz = -L2 - 0.006;
        mesh(RC.bevelBoxGeo(0.37, 0.145, 0.055, 0.014, 1), TRIM, tx, ty, tz, g, false);
        box(0.33, 0.030, 0.042, lights.tailMat, tx, ty + 0.040, tz - 0.016, g, false); // Tail/parking position bar
        box(0.19, 0.064, 0.045, lights.brakeMat, tx - s * 0.06, ty - 0.012, tz - 0.018, g, false); // Separate Brake zone!
        box(0.105, 0.040, 0.045, turnMat, tx + s * 0.10, ty - 0.002, tz - 0.018, g, false); // Amber turn indicator
        box(0.085, 0.026, 0.043, lights.revMat, tx - s * 0.08, ty - 0.050, tz - 0.017, g, false); // White reverse lamp
      });

      // 7. Four Wheels flush on Y = 0 wheel contact plane!
      [-1, 1].forEach(s => {
        addWheel(g, s * (W * 0.5 - p.tireW * 0.52 - 0.02), p.wr, p.r, p.tireW, false, false);
        addWheel(g, s * (W * 0.5 - p.tireW * 0.52 - 0.02), p.wf, p.r, p.tireW, true, false);
      });

      Object.assign(g.userData, { L: p.L, W, r: p.r, wf: p.wf, wr: p.wr, plateY: p.base + 0.26 });
      if (o.plate) addPlates(g, o.plate, p.base + 0.26, L2 + 0.024, -L2 - 0.024);

    /* ==================== B) SCHOOL BUS & CITY BUS ==================== */
    } else if (type === 'bus' || type === 'citybus') {
      const p = PROFILES[type], L2 = p.L / 2, W = p.W;
      const isSchool = type === 'bus';
      const lights = createVehicleLightRig(g, dynamicLights);

      RC.addContactShadow(g, W * 1.15, p.L * 1.05, 0.54, 0.015);
      // Underbody chassis frame
      box(W - 0.44, p.r * 1.25, p.L - 0.72, TRIM, 0, p.base + p.r * 0.42, 0, g, false);

      const doorZ = p.wsU - 0.22; // right-curbside passenger doorway center
      const beltY = p.roofH - 1.16; // 1.58 m window sill beltline
      const headerY = p.roofH - 0.30; // 2.44 m window header / roof brow

      // 1. Sculpted Lower Bus Body (inset by bevel = 0.055 so outer bounds match [-L2, +L2] & front wheel sits cleanly behind doorway!)
      const rearLowerGeo = G('p4_busLowR_' + type, () => {
        const BEV = 0.055, L2s = L2 - BEV, ar = p.r + 0.105, baseY = p.base + BEV * 0.4;
        const s = new THREE.Shape();
        s.moveTo(-L2s + 0.10, baseY);
        s.lineTo(p.wr - ar, baseY);
        s.lineTo(p.wr - ar, p.r + 0.03);
        s.absarc(p.wr, p.r + 0.03, ar, Math.PI, 0, true);
        s.lineTo(p.wr + ar, baseY);
        s.lineTo(p.wf - ar, baseY);
        s.lineTo(p.wf - ar, p.r + 0.03);
        s.absarc(p.wf, p.r + 0.03, ar, Math.PI, 0, true);
        s.lineTo(Math.min(doorZ - 0.48, p.wf + ar), baseY);
        s.lineTo(doorZ - 0.48, baseY);
        s.lineTo(doorZ - 0.48, beltY - BEV);
        s.lineTo(-L2s + 0.02, beltY - BEV);
        s.lineTo(-L2s, baseY + 0.12);
        s.quadraticCurveTo(-L2s, baseY, -L2s + 0.10, baseY);
        return extrudeAlongX(s, W, BEV, 0.075);
      });
      const rearLowM = new THREE.Mesh(rearLowerGeo, paint);
      rearLowM.castShadow = rearLowM.receiveShadow = true;
      g.add(rearLowM);

      // Left driver-side wall across doorway zone (shifted +0.19m toward +X so right -X curbside has a genuine 0.38m open stairwell!)
      const doorSpanGeo = G('p4_busDoorSpan_' + type, () => {
        const s = new THREE.Shape();
        s.moveTo(doorZ - 0.48, p.base + 0.26);
        s.lineTo(doorZ + 0.48, p.base + 0.26);
        s.lineTo(doorZ + 0.48, beltY - 0.04);
        s.lineTo(doorZ - 0.48, beltY - 0.04);
        s.closePath();
        return extrudeAlongX(s, W - 0.38, 0.04, 0.05);
      });
      const doorSpanM = new THREE.Mesh(doorSpanGeo, paint);
      doorSpanM.position.x = 0.19;
      doorSpanM.castShadow = doorSpanM.receiveShadow = true;
      g.add(doorSpanM);

      // Sculpted Front Engine Hood / Nose Section (ahead of doorway to +L2, inset by BEV so grille & headlamps sit proudly on +L2!)
      const noseGeo = G('p4_busNose_' + type, () => {
        const BEV = 0.055, L2s = L2 - BEV, baseY = p.base + BEV * 0.4;
        const s = new THREE.Shape();
        s.moveTo(doorZ + 0.46, baseY);
        s.lineTo(L2s - 0.14, baseY);
        s.quadraticCurveTo(L2s, baseY, L2s, baseY + 0.14);
        s.lineTo(L2s, p.noseH - BEV - 0.06);
        s.quadraticCurveTo(L2s, p.noseH - BEV + 0.04, L2s - 0.18, p.noseH - BEV + 0.07);
        s.lineTo(p.hoodU, p.hoodH - BEV);
        s.lineTo(doorZ + 0.46, beltY - BEV);
        s.closePath();
        return extrudeAlongX(s, W, BEV, 0.075);
      });
      const noseM = new THREE.Mesh(noseGeo, paint);
      noseM.castShadow = noseM.receiveShadow = true;
      g.add(noseM);

      // 2. Curved Bus Roof Cap + Brow Header + Rear Corner Bulkhead (open window band between beltY & headerY!)
      const roofCapGeo = G('p4_busRoofCap_' + type, () => {
        const s = new THREE.Shape();
        s.moveTo(-L2 + 0.04, headerY);
        s.lineTo(p.wsU + 0.10, headerY);
        s.quadraticCurveTo(p.wsU - 0.08, p.roofH + 0.03, p.wsU - 0.36, p.roofH + 0.03);
        s.lineTo(p.roofU + 0.28, p.roofH + 0.03);
        s.quadraticCurveTo(p.roofU, p.roofH + 0.02, -L2 + 0.04, headerY);
        return extrudeAlongX(s, W, 0.055, 0.075);
      });
      const roofCapM = new THREE.Mesh(roofCapGeo, paint);
      roofCapM.castShadow = roofCapM.receiveShadow = true;
      g.add(roofCapM);

      // Rear wall flanking the emergency exit windows + Front raked windshield A-pillars
      const wsBot = [p.hoodU - 0.02, p.hoodH + 0.02], wsTop = [p.wsU + 0.08, headerY + 0.02];
      [-1, 1].forEach(s => {
        profileBar(g, wsBot, wsTop, s * (W * 0.5 - 0.07), 0.11, 0.12, paint);
        mesh(RC.bevelBoxGeo(W * 0.26, headerY - beltY + 0.06, 0.12, 0.02, 1), paint, s * (W * 0.36), (headerY + beltY) * 0.5, -L2 + 0.09, g);
      });

      // Rooftop emergency ventilation hatches (2)
      [-1.4, 0.9].forEach(hz => {
        mesh(RC.bevelBoxGeo(0.74, 0.09, 0.74, 0.02, 1), RC.pbr(0xf8fafc, { roughness: 0.45 }), 0, p.roofH + 0.06, hz, g);
      });

      // Illuminated Front LED Destination Sign ("МЕКТЕП · SCHOOLMIND" / route text)
      const destMat = busDestinationMat(o.text || (isSchool ? 'МЕКТЕП · SCHOOLMIND' : 'ҚАЛАЛЫҚ МАРШРУТ'));
      mesh(RC.bevelBoxGeo(W * 0.64, 0.26, 0.08, 0.016, 1), TRIM, 0, p.roofH - 0.16, p.wsU + 0.10, g);
      mesh(G('p4_busDestF', () => new THREE.PlaneGeometry(W * 0.60, 0.20)), destMat, 0, p.roofH - 0.16, p.wsU + 0.145, g, false);

      // Panoramic Raked Front Windshield (transparent into Driver Cockpit & Passenger Seats!) + Wipers
      slopedPanel(g, wsBot, wsTop, W - 0.20, SEAL_RUBBER, 0.00, 0.07, 0.010);
      slopedPanel(g, wsBot, wsTop, W - 0.20, SEAL_RUBBER, 0.93, 1.00, 0.010);
      slopedPanel(g, wsBot, wsTop, W - 0.24, BUS_GLASS, 0.06, 0.94, 0.014, 2);
      slopedPanel(g, wsBot, wsTop, 0.045, SEAL_RUBBER, 0.03, 0.97, 0.020); // center split mullion
      [-0.48, 0.48].forEach(wx => {
        const wp = box(0.46, 0.022, 0.022, SEAL_RUBBER, wx, p.hoodH + 0.12, p.hoodU + 0.01, g, false);
        wp.rotation.z = 0.22;
      });

      // Visible Interior Bus Seats & Driver Console behind tinted windows!
      if (o.lod !== 'traffic') {
        const floorY = p.base + 0.50;
        box(W - 0.42, 0.06, p.L - 1.5, CABIN_DASH, 0.12, floorY, -0.30, g, false);
        // Driver dashboard + seat + large bus steering wheel on left side (+X local)
        mesh(RC.bevelBoxGeo(0.78, 0.34, 0.38, 0.02, 1), CABIN_DASH, W * 0.24, floorY + 0.36, p.wsU + 0.12, g, false);
        mesh(RC.bevelBoxGeo(0.48, 0.56, 0.46, 0.02, 1), CABIN_UPHOLSTERY, W * 0.28, floorY + 0.32, p.wsU - 0.42, g, false);
        const bWheel = mesh(G('p4_busSteer', () => new THREE.TorusGeometry(0.18, 0.02, 8, 18)), SEAL_RUBBER, W * 0.28, floorY + 0.58, p.wsU - 0.08, g, false);
        bWheel.rotation.x = 1.05;
        // Rows of high-back school bus bench seats along center aisle!
        const rowCount = isSchool ? 5 : 6;
        for (let r = 0; r < rowCount; r++) {
          const rz = p.wsU - 1.25 - r * 0.92;
          [-1, 1].forEach(side => {
            const sx = side * (W * 0.26);
            mesh(RC.bevelBoxGeo(0.66, 0.10, 0.40, 0.018, 1), BUS_SEAT_MAT, sx, floorY + 0.26, rz + 0.08, g, false);
            mesh(RC.bevelBoxGeo(0.64, 0.54, 0.09, 0.02, 1), BUS_SEAT_MAT, sx, floorY + 0.52, rz - 0.10, g, false);
          });
        }
      } else {
        box(W - 0.42, 0.08, p.L - 1.6, CABIN_DASH, 0.12, p.base + 0.50, -0.30, g, false);
      }

      // Distinct Framed Passenger Windows + Painted Window Pillars + Black School-Bus Rub-Rails!
      const stripeCol = o.stripeColor ?? (isSchool ? 0x18202c : 0xffffff);
      const stripeM = RC.pbr(stripeCol, { roughness: 0.42 });
      const winCount = isSchool ? 5 : 6;
      const winZStart = p.wsU - 1.15;
      const winStep = isSchool ? 0.96 : 1.02;
      const winMidY = (beltY + headerY) * 0.5, winH = headerY - beltY;

      [-1, 1].forEach(s => {
        const sideX = s * (W * 0.5 - 0.035);
        for (let wi = 0; wi < winCount; wi++) {
          const wz = winZStart - wi * winStep;
          // Painted vertical pillar ahead of each window
          box(0.07, winH + 0.04, 0.14, paint, sideX, winMidY, wz + winStep * 0.5, g);
          // Black rubber window perimeter frame (4 bars -> open glass center!)
          box(0.032, 0.04, 0.82, SEAL_RUBBER, s * (W * 0.5 - 0.01), headerY - 0.02, wz, g, false);
          box(0.032, 0.04, 0.82, SEAL_RUBBER, s * (W * 0.5 - 0.01), beltY + 0.02, wz, g, false);
          const gl = mesh(G('p4_busWinGl', () => new THREE.PlaneGeometry(0.80, winH - 0.06)), BUS_GLASS, s * (W * 0.5 - 0.012), winMidY, wz, g, false);
          gl.rotation.y = s * Math.PI / 2;
          gl.renderOrder = 2;
          // Upper hopper-window horizontal aluminum transom bar
          box(0.036, 0.024, 0.80, CHROME, s * (W * 0.5 - 0.008), headerY - 0.24, wz, g, false);
        }
        // Rearmost window pillar
        box(0.07, winH + 0.04, 0.22, paint, sideX, winMidY, winZStart - (winCount - 0.5) * winStep, g);

        // Driver side window on left (+X, s === 1)
        if (s === 1) {
          const dz = doorZ;
          const dgl = mesh(G('p4_busDrvGl', () => new THREE.PlaneGeometry(0.74, winH - 0.06)), BUS_GLASS, W * 0.5 - 0.012, winMidY, dz, g, false);
          dgl.rotation.y = Math.PI / 2; dgl.renderOrder = 2;
        }
        // Double school-bus protective side rub-rails (stop cleanly behind right curbside doorway when s === -1!)
        const railLen = s === -1 ? (doorZ - 0.48 - (-L2 + 0.18)) : (p.L - 1.25);
        const railCZ = s === -1 ? ((doorZ - 0.48) + (-L2 + 0.18)) * 0.5 : -0.35;
        box(0.030, 0.095, railLen, stripeM, s * (W * 0.5 + 0.008), 1.30, railCZ, g, false);
        box(0.028, 0.075, railLen, stripeM, s * (W * 0.5 + 0.008), 0.78, railCZ, g, false);
      });

      // Right-Curbside (-X local) Open Recessed 3-Step Stairwell + Animated Bi-Fold Glazed Passenger Boarding Door!
      {
        const curbX = -(W * 0.5);
        // Stairwell side cheeks + back riser + 3 non-slip steps with yellow safety nosing + chrome grab handrail!
        box(0.38, 1.98, 0.04, CABIN_DASH, curbX + 0.19, 1.34, doorZ + 0.43, g, false);
        box(0.38, 1.98, 0.04, CABIN_DASH, curbX + 0.19, 1.34, doorZ - 0.43, g, false);
        box(0.04, 0.68, 0.86, CABIN_DASH, curbX + 0.37, 0.66, doorZ, g, false);
        [0, 1, 2].forEach(stIdx => {
          const sy = 0.36 + stIdx * 0.22, sx = curbX + 0.11 + stIdx * 0.10;
          box(0.22, 0.045, 0.82, STEP_TREAD_MAT, sx, sy, doorZ, g, false);
          box(0.024, 0.028, 0.82, RC.pbr(0xfacc15, { roughness: 0.4 }), sx - 0.10, sy + 0.015, doorZ, g, false);
        });
        cyl(0.016, 0.016, 1.20, CHROME, curbX + 0.12, 1.16, doorZ + 0.36, g, 8, false);

        // Perimeter rubber door portal frame
        box(0.042, 2.04, 0.055, SEAL_RUBBER, curbX + 0.01, 1.38, doorZ + 0.43, g, false);
        box(0.042, 2.04, 0.055, SEAL_RUBBER, curbX + 0.01, 1.38, doorZ - 0.43, g, false);
        box(0.042, 0.06, 0.90, SEAL_RUBBER, curbX + 0.01, 2.38, doorZ, g, false);

        // 2 Hinged Glazed Door Leaves (swing cleanly inward into the open stairwell recess!)
        const leafW = 0.39, leafH = 1.96;
        const doorLeaves = [1, -1].map(dir => {
          const piv = new THREE.Group();
          piv.position.set(curbX + 0.01, 1.37, doorZ + dir * 0.40);
          g.add(piv);
          const leafZ = -dir * (leafW * 0.5);
          box(0.028, leafH, 0.048, SEAL_RUBBER, 0, 0, leafZ + dir * (leafW * 0.5 - 0.024), piv);
          box(0.028, leafH, 0.048, SEAL_RUBBER, 0, 0, leafZ - dir * (leafW * 0.5 - 0.024), piv);
          box(0.028, 0.07, leafW, SEAL_RUBBER, 0, leafH * 0.5 - 0.035, leafZ, piv);
          box(0.028, 0.10, leafW, paint, 0, 0.02, leafZ, piv);
          box(0.028, 0.12, leafW, SEAL_RUBBER, 0, -leafH * 0.5 + 0.06, leafZ, piv);
          [0.48, -0.44].forEach(gy => {
            const pane = mesh(G('p4_busDoorGl', () => new THREE.PlaneGeometry(leafW - 0.08, 0.76)), BUS_GLASS, -0.016, gy, leafZ, piv, false);
            pane.rotation.y = -Math.PI / 2;
            pane.renderOrder = 2;
          });
          piv.userData.dir = dir;
          return piv;
        });
        g.userData.doorLeaves = doorLeaves;
      }

      // Side Lettering Plaque ("МЕКТЕП АВТОБУСЫ") positioned cleanly behind doorway!
      if (o.text) {
        [-1, 1].forEach(s => {
          const t = sideText(o.text, 3.6, 0.32, o.textBg || '#f3cf2f', o.textFg || '#111827');
          t.position.set(s * (W * 0.5 + 0.016), 1.04, -0.85);
          t.rotation.y = s * Math.PI / 2;
          g.add(t);
        });
      }

      // Twin West-Coast Bracket Mirrors on Curved Steel C-Arms + Hood Safety Cross-View Mirror!
      [-1, 1].forEach(s => {
        const mx = s * (W * 0.5 + 0.22), mz = p.wsU + 0.06;
        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * (W * 0.5 - 0.02), 2.12, mz - 0.05),
          new THREE.Vector3(mx, 2.10, mz + 0.04),
          new THREE.Vector3(mx, 1.48, mz + 0.04),
          new THREE.Vector3(s * (W * 0.5 - 0.02), 1.46, mz - 0.05),
        ]);
        mesh(new THREE.TubeGeometry(armCurve, 10, 0.016, 8, false), DARK_ALLOY, 0, 0, 0, g);
        // Main flat mirror + lower convex blind-spot mirror
        mesh(RC.bevelBoxGeo(0.05, 0.36, 0.16, 0.012, 1), TRIM, mx, 1.84, mz + 0.04, g);
        mesh(G('p4_wcmir', () => new THREE.PlaneGeometry(0.13, 0.32)), MIRROR_GLASS, mx, 1.84, mz + 0.01, g, false).rotation.y = Math.PI + s * 0.35;
        mesh(RC.bevelBoxGeo(0.05, 0.13, 0.14, 0.012, 1), TRIM, mx, 1.58, mz + 0.04, g);
      });
      // Front right hood cross-view convex safety mirror (signature school-bus feature!)
      if (isSchool) {
        cyl(0.012, 0.012, 0.34, DARK_ALLOY, -(W * 0.42), p.noseH + 0.14, L2 - 0.14, g, 8);
        sph(0.095, MIRROR_GLASS, -(W * 0.44), p.noseH + 0.30, L2 - 0.10, g, 14).scale.set(1, 0.75, 0.55);
      }

      // Front Grille, Heavy Steel Bumpers, Layered Headlamps, School-Bus Amber Roof Flashers & Rear Emergency Door + Lamps!
      mesh(RC.bevelBoxGeo(W * 0.54, 0.30, 0.05, 0.014, 1), GRILLE_MAT, 0, p.noseH - 0.26, L2 + 0.016, g, false);
      mesh(RC.bevelBoxGeo(W + 0.04, 0.18, 0.16, 0.025, 2), TRIM, 0, p.base + 0.09, L2 + 0.025, g);
      mesh(RC.bevelBoxGeo(W + 0.04, 0.18, 0.16, 0.025, 2), TRIM, 0, p.base + 0.09, -L2 - 0.01, g);

      // Rear Emergency Exit Door Seam + Rear Windows
      mesh(RC.bevelBoxGeo(0.92, 1.72, 0.025, 0.008, 1), SEAL_RUBBER, 0, 1.44, -L2 - 0.008, g, false);
      mesh(RC.bevelBoxGeo(0.88, 1.68, 0.028, 0.008, 1), paint, 0, 1.44, -L2 - 0.014, g, false);
      [1.88, 1.02].forEach(ry => {
        const rg = mesh(G('p4_busRearGl', () => new THREE.PlaneGeometry(0.68, 0.46)), BUS_GLASS, 0, ry, -L2 - 0.032, g, false);
        rg.rotation.y = Math.PI; rg.renderOrder = 2;
      });

      [-1, 1].forEach(s => {
        const turnMat = s > 0 ? lights.turnLMat : lights.turnRMat;
        // Front headlamps + amber turn + rooftop warning flashers
        mesh(RC.bevelBoxGeo(0.36, 0.16, 0.055, 0.015, 1), TRIM, s * (W * 0.5 - 0.30), p.noseH - 0.18, L2 + 0.014, g, false);
        mesh(RC.bevelBoxGeo(0.22, 0.115, 0.045, 0.012, 1), lights.headMat, s * (W * 0.5 - 0.34), p.noseH - 0.18, L2 + 0.030, g, false);
        box(0.10, 0.11, 0.045, turnMat, s * (W * 0.5 - 0.18), p.noseH - 0.18, L2 + 0.030, g, false);
        if (isSchool) {
          sph(0.065, turnMat, s * (W * 0.38), p.roofH - 0.16, p.wsU + 0.12, g, 12, false);
          sph(0.065, lights.brakeMat, s * (W * 0.28), p.roofH - 0.16, p.wsU + 0.12, g, 12, false);
        }
        // Rear vertical lamp stack: amber turn, red brake, ruby tail, white reverse
        const rx = s * (W * 0.5 - 0.24), rz = -L2 - 0.015;
        mesh(RC.bevelBoxGeo(0.24, 0.54, 0.05, 0.012, 1), TRIM, rx, 1.18, rz, g, false);
        sph(0.068, turnMat, rx, 1.36, rz - 0.022, g, 12, false);
        sph(0.072, lights.brakeMat, rx, 1.21, rz - 0.022, g, 12, false);
        sph(0.064, lights.tailMat, rx, 1.07, rz - 0.022, g, 12, false);
        box(0.11, 0.05, 0.04, lights.revMat, rx, 0.96, rz - 0.020, g, false);
      });

      [-1, 1].forEach(s => {
        addWheel(g, s * (W * 0.5 - p.tireW * 0.54 - 0.03), p.wr, p.r, p.tireW, false, true);
        addWheel(g, s * (W * 0.5 - p.tireW * 0.54 - 0.03), p.wf, p.r, p.tireW, true, true);
      });
      addPlates(g, o.plate || '001BUS02', p.base + 0.09, L2 + 0.11, -L2 - 0.095);
      Object.assign(g.userData, { L: p.L, W, r: p.r, wf: p.wf, wr: p.wr, plateY: p.base + 0.28 });

    /* ==================== C) HIGH-DETAIL TUBULAR BICYCLE (1:1 Scale) ==================== */
    } else if (type === 'bicycle') {
      const wheelR = 0.340; // Exact 26"/700c wheel contact radius: torus major 0.312 + tube 0.028 = 0.340 m!
      const wf = 0.54, wr = -0.54;
      RC.addContactShadow(g, 0.50, 1.78, 0.38, 0.012);

      const frameM = paintMat(o.color ?? 0x1d4ed8);
      const tireG = G('p4_btire', () => new THREE.TorusGeometry(0.312, 0.028, 14, 40));
      const rimG = G('p4_brim', () => new THREE.TorusGeometry(0.286, 0.012, 10, 40));
      const rotorG = G('p4_brotor', () => new THREE.CylinderGeometry(0.082, 0.082, 0.006, 20));

      const tubeTo = (parent, a, b, rTop, rBot, m) => {
        const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
        const len = A.distanceTo(B);
        const t = new THREE.Mesh(
          G(`p4_btube_${rTop}_${rBot}`, () => new THREE.CylinderGeometry(rTop, rBot, 1, 14)),
          m
        );
        t.scale.y = len;
        t.position.copy(A).add(B).multiplyScalar(0.5);
        t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
        t.castShadow = true;
        parent.add(t);
        return t;
      };

      function buildBikeWheel(parent, zLocal) {
        const w = new THREE.Group();
        w.position.set(0, wheelR, zLocal);
        const t = new THREE.Mesh(tireG, RC.MATS.tireRubber);
        t.rotation.y = Math.PI / 2; t.castShadow = true; w.add(t);
        const rm = new THREE.Mesh(rimG, CHROME);
        rm.rotation.y = Math.PI / 2; w.add(rm);
        const sp = new THREE.Mesh(G('p4_bspokedisc', () => new THREE.CircleGeometry(0.284, 32)), BIKE_SPOKE_MAT);
        sp.rotation.y = Math.PI / 2; w.add(sp);
        // Machined alloy hub barrel + left/right hub flanges + disc brake rotor!
        cyl(0.022, 0.022, 0.095, CHROME, 0, 0, 0, w, 14).rotation.z = Math.PI / 2;
        [-0.032, 0.032].forEach(fx => cyl(0.034, 0.034, 0.008, CHROME, fx, 0, 0, w, 16).rotation.z = Math.PI / 2);
        const rotor = new THREE.Mesh(rotorG, DARK_ALLOY);
        rotor.rotation.z = Math.PI / 2; rotor.position.x = 0.042;
        w.add(rotor);
        w.userData.radius = wheelR;
        parent.add(w);
        g.userData.wheels.push(w);
        return w;
      }

      // Rear wheel mounted in rear dropouts
      buildBikeWheel(g, wr);

      // Steerable Front Assembly (pivots around head-tube axis z = 0.375 with realistic +0.165m fork trail!)
      const bb = [0, 0.30, -0.05];     // Bottom bracket shell
      const st = [0, 0.84, -0.22];     // Seat-tube cluster
      const htTop = [0, 0.90, 0.35];   // Head-tube top
      const htBot = [0, 0.74, 0.40];   // Head-tube bottom
      const steerZ = 0.375;
      const trail = wf - steerZ;       // 0.165 m fork trail -> wheel world Z = steerZ + trail = wf (0.54 m)!

      const steerGroup = new THREE.Group();
      steerGroup.position.set(0, 0, steerZ);
      g.add(steerGroup);
      g.userData.frontSteer.push(steerGroup);
      buildBikeWheel(steerGroup, trail);

      // Dual-blade front fork + fork crown + disc brake caliper + stem + swept handlebars + grips & brake levers!
      const forkCrown = [0, 0.72, 0.405 - steerZ];
      tubeTo(steerGroup, forkCrown, [0, 1.04, 0.335 - steerZ], 0.017, 0.018, CHROME); // steerer/stem riser
      sph(0.028, frameM, 0, forkCrown[1], forkCrown[2], steerGroup, 12);
      [-0.052, 0.052].forEach(fx => {
        tubeTo(steerGroup, [fx * 0.55, forkCrown[1], forkCrown[2]], [fx, wheelR, trail], 0.016, 0.012, frameM);
      });
      // Front disc brake caliper on left fork leg
      mesh(RC.bevelBoxGeo(0.028, 0.055, 0.048, 0.006, 1), DARK_ALLOY, 0.048, wheelR + 0.065, trail - 0.035, steerGroup);

      // Handlebar clamp + swept riser bars + rubber grips + alloy brake levers + front LED lamp!
      const barY = 1.04, barZ = 0.34 - steerZ;
      mesh(RC.bevelBoxGeo(0.05, 0.038, 0.065, 0.008, 1), DARK_ALLOY, 0, barY, barZ + 0.015, steerGroup);
      [-1, 1].forEach(s => {
        tubeTo(steerGroup, [0, barY, barZ + 0.02], [s * 0.16, barY + 0.025, barZ - 0.01], 0.013, 0.013, CHROME);
        tubeTo(steerGroup, [s * 0.16, barY + 0.025, barZ - 0.01], [s * 0.29, barY + 0.025, barZ - 0.045], 0.016, 0.016, SEAL_RUBBER);
        // Brake lever ahead of grip
        const lev = box(0.09, 0.010, 0.016, CHROME, s * 0.22, barY + 0.015, barZ + 0.005, steerGroup, false);
        lev.rotation.y = -s * 0.28;
      });
      cyl(0.022, 0.018, 0.045, DARK_ALLOY, 0, barY - 0.03, barZ + 0.045, steerGroup, 12).rotation.x = Math.PI / 2;
      sph(0.018, HEADL_SHARED, 0, barY - 0.03, barZ + 0.068, steerGroup, 10, false);

      // Welded Diamond Frame: Seat tube, Top tube, Down tube, Head tube + Dual Chainstays & Dual Seatstays!
      cyl(0.028, 0.028, 0.078, DARK_ALLOY, bb[0], bb[1], bb[2], g, 14).rotation.z = Math.PI / 2; // BB shell
      tubeTo(g, bb, st, 0.021, 0.022, frameM);       // Seat tube
      tubeTo(g, st, htTop, 0.020, 0.021, frameM);    // Top tube
      tubeTo(g, bb, htBot, 0.024, 0.026, frameM);    // Hydroformed down tube
      tubeTo(g, htBot, htTop, 0.025, 0.025, frameM); // Head tube
      // Dual rear stays clearing both sides of the rear tire!
      [-1, 1].forEach(s => {
        tubeTo(g, [s * 0.032, bb[1], bb[2]], [s * 0.056, wheelR, wr], 0.013, 0.010, frameM);     // Chainstays
        tubeTo(g, [s * 0.022, st[1] - 0.03, st[2]], [s * 0.056, wheelR, wr], 0.012, 0.010, frameM); // Seatstays
        sph(0.016, DARK_ALLOY, s * 0.056, wheelR, wr, g, 8); // Rear dropout plates
      });
      // Rear brake caliper
      mesh(RC.bevelBoxGeo(0.028, 0.052, 0.045, 0.006, 1), DARK_ALLOY, 0.048, wheelR + 0.062, wr + 0.035, g);

      // Seatpost clamp, brushed chrome seatpost, twin saddle rails, anatomical saddle & rear red reflector!
      cyl(0.026, 0.026, 0.026, DARK_ALLOY, 0, st[1] + 0.01, st[2], g, 12);
      tubeTo(g, st, [0, 0.96, -0.25], 0.015, 0.015, CHROME);
      [-0.028, 0.028].forEach(rx => box(0.008, 0.008, 0.16, CHROME, rx, 0.965, -0.25, g, false));
      const saddle = mesh(RC.bevelBoxGeo(0.145, 0.045, 0.255, 0.018, 2), SEAL_RUBBER, 0, 0.985, -0.25, g);
      saddle.scale.set(1, 1, 1.05);
      box(0.042, 0.026, 0.016, TAILL_SHARED, 0, 0.93, -0.35, g, false);

      // Complete Chain-Drive Silhouette (right side = -X in +Z-forward coords!): Toothed Chainring, Rear Cassette, Upper/Lower Chain & Crankset!
      const driveX = -0.050;
      cyl(0.088, 0.088, 0.010, DARK_ALLOY, driveX, bb[1], bb[2], g, 22).rotation.z = Math.PI / 2;
      cyl(0.068, 0.068, 0.012, CHROME, driveX - 0.002, bb[1], bb[2], g, 18).rotation.z = Math.PI / 2;
      cyl(0.042, 0.032, 0.022, DARK_ALLOY, -0.044, wheelR, wr, g, 16).rotation.z = Math.PI / 2; // Rear cassette
      // Upper & lower tensioned chain runs
      tubeTo(g, [driveX, bb[1] + 0.082, bb[2]], [-0.044, wheelR + 0.036, wr], 0.0055, 0.0055, DARK_ALLOY);
      tubeTo(g, [driveX, bb[1] - 0.082, bb[2]], [-0.044, wheelR - 0.036, wr], 0.0055, 0.0055, DARK_ALLOY);

      // Animated Crankset + 180-deg Opposed Crank Arms + Level Pedals!
      const crankPivot = new THREE.Group();
      crankPivot.position.set(0, bb[1], bb[2]);
      g.add(crankPivot);
      const pedals = [];
      [-1, 1].forEach((s, idx) => {
        const ang = idx * Math.PI;
        const cy = Math.sin(ang) * 0.155, cz = Math.cos(ang) * 0.155;
        tubeTo(crankPivot, [s * 0.056, 0, 0], [s * 0.062, cy, cz], 0.011, 0.009, CHROME);
        const ped = new THREE.Group();
        ped.position.set(s * 0.105, cy, cz);
        mesh(RC.bevelBoxGeo(0.078, 0.018, 0.092, 0.005, 1), TRIM, 0, 0, 0, ped);
        box(0.06, 0.008, 0.010, RC.pbr(0xf59e0b, { roughness: 0.3 }), 0, 0, 0.046, ped, false);
        crankPivot.add(ped);
        pedals.push(ped);
      });
      g.userData.crankPivot = crankPivot;
      g.userData.pedals = pedals;

      // Side kickstand when parked (grounded cleanly to Y = 0!)
      if (o.parked) {
        tubeTo(g, [0.035, bb[1] - 0.02, bb[2] - 0.08], [0.16, 0.008, bb[2] - 0.16], 0.009, 0.008, DARK_ALLOY);
        cyl(0.018, 0.022, 0.016, SEAL_RUBBER, 0.16, 0.008, bb[2] - 0.16, g, 10);
      } else {
        const rider = makePerson({ top: 0x0ea5e9, bottom: 0x1f2937, skin: 0xe2bb94, backpack: 0xf3cf2f, contactShadow: false, scale: 0.92 });
        rider.position.set(0, 0.16, -0.24);
        rider.userData.seated = true;
        rider.userData.spine.rotation.x = 0.36;
        rider.userData.headGroup.rotation.x = -0.28;
        rider.userData.arms.forEach((a, i) => {
          a.rotation.set(-0.92, (i ? -1 : 1) * 0.12, (i ? 1 : -1) * 0.06);
          rider.userData.elbows[i].rotation.x = -0.32;
        });
        rider.userData.legs.forEach((l, i) => {
          l.rotation.x = i ? -0.55 : -1.18;
          rider.userData.knees[i].rotation.x = i ? 0.65 : 1.35;
        });
        const helm = sph(0.122, envStd(0xf59e0b, { roughness: 0.24, metalness: 0.2 }), 0, 0.08, -0.01, rider.userData.headGroup, 18);
        helm.scale.set(1.02, 0.78, 1.18);
        g.add(rider);
        g.userData.rider = rider;
      }
      Object.assign(g.userData, { L: 1.76, W: 0.58, r: wheelR, wf, wr });
    }

    // Batch static body, trim, cabin & frame sub-meshes per material inside vehicle (cuts ~75% of per-vehicle draw calls!)
    if (RC.mergeStaticContainer) {
      const vStop = new Set([
        ...(g.userData.wheels || []),
        ...(g.userData.frontSteer || []),
        ...(g.userData.doorLeaves || []),
        ...(g.userData.pedals || []),
      ]);
      if (g.userData.crankPivot) vStop.add(g.userData.crankPivot);
      if (g.userData.rider) vStop.add(g.userData.rider);
      if (g.userData.plateMesh) vStop.add(g.userData.plateMesh);
      RC.mergeStaticContainer(g, vStop);
    }

    g.userData.type = type;
    return g;
  }

  /* ---------------- Dynamic Lighting, Doors & Wheel/Crank Kinematics ---------------- */
  function setVehicleLights(obj, next = {}) {
    const rig = obj && obj.userData && obj.userData.lights;
    if (!rig) return;
    Object.assign(rig.state, next);
    const st = rig.state;
    const blinkOn = Math.sin(performance.now() * 0.011) > 0;
    rig.headMat.emissiveIntensity = st.parked ? (currentNightK * 0.22) : (0.48 + currentNightK * 1.45);
    rig.tailMat.emissiveIntensity = st.parked ? (currentNightK * 0.18) : (0.32 + currentNightK * 0.92);
    rig.brakeMat.emissiveIntensity = st.brake ? 2.35 : 0.06;
    rig.revMat.emissiveIntensity = st.reverse ? 1.85 : 0.0;
    rig.turnLMat.emissiveIntensity = ((st.turnL || st.hazard) && blinkOn) ? 2.2 : 0.05;
    rig.turnRMat.emissiveIntensity = ((st.turnR || st.hazard) && blinkOn) ? 2.2 : 0.05;
    if (rig.beamMat) {
      rig.beamMat.opacity = st.parked ? 0.0 : currentNightK * 0.58;
    }
  }

  function setBusDoors(obj, openK = 0) {
    const leaves = obj && obj.userData && obj.userData.doorLeaves;
    if (!leaves) return;
    const k = Math.max(0, Math.min(1, openK));
    leaves.forEach(piv => {
      // Negative sign folds BOTH leaves INWARD (+X) cleanly into the open stairwell recess!
      piv.rotation.y = -piv.userData.dir * k * 1.40;
    });
  }

  function syncNightVehicles(k) {
    currentNightK = Math.max(0, Math.min(1, k));
    SHARED_BEAM_MAT.opacity = currentNightK * 0.48;
    HEADL_SHARED.emissiveIntensity = 0.55 + currentNightK * 1.45;
    TAILL_SHARED.emissiveIntensity = 0.36 + currentNightK * 0.95;
    trackedVehicles.forEach(v => setVehicleLights(v, {}));
  }

  function clampSteer(a) { return Math.max(-0.52, Math.min(0.52, a || 0)); }

  function spinWheels(obj, d, steerAngle = 0) {
    const u = obj.userData;
    if (u.wheels) {
      for (let i = 0; i < u.wheels.length; i++) {
        const w = u.wheels[i];
        w.rotation.x += d / (w.userData.radius || 0.34);
      }
    }
    if (u.frontSteer) {
      const sa = clampSteer(steerAngle);
      for (let i = 0; i < u.frontSteer.length; i++) u.frontSteer[i].rotation.y = sa;
    }
    if (u.crankPivot) {
      u.crankPivot.rotation.x += (d / (u.r || 0.34)) * 0.42;
      if (u.pedals) {
        for (let i = 0; i < u.pedals.length; i++) u.pedals[i].rotation.x = -u.crankPivot.rotation.x;
      }
      // Synchronize cyclist leg pedaling with crank angle!
      if (u.rider && u.rider.userData) {
        const cAng = u.crankPivot.rotation.x;
        for (let i = 0; i < 2; i++) {
          const p = cAng + i * Math.PI;
          u.rider.userData.legs[i].rotation.x = -0.86 + Math.sin(p) * 0.34;
          u.rider.userData.knees[i].rotation.x = 0.98 - Math.sin(p) * 0.36;
          u.rider.userData.ankles[i].rotation.x = -0.12 + Math.cos(p) * 0.14;
        }
      }
    }
    if (u.lights) setVehicleLights(obj, {}); // refreshes blinker pulse during motion!
    if (u.isPerson && CHARS) {
      CHARS.stepWalk(obj, d);
    }
  }

  return {
    makeCar,
    makePerson,
    spinWheels,
    setVehicleLights,
    setBusDoors,
    syncNightVehicles,
    CHARS,
    poseSeated: CHARS ? CHARS.poseSeated : () => {},
    poseCardReach: CHARS ? CHARS.poseCardReach : () => {},
    standStill: CHARS ? CHARS.standStill : () => {},
    stepIdleCharacter: CHARS ? CHARS.stepIdleCharacter : () => {},
    createAyuRobot: CHARS ? CHARS.createAyuRobot : null,
    envStd,
    envMats,
    paintMat,
    CHROME,
    TRIM,
    CAR_GLASS,
  };
};
