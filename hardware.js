/* SchoolMind — Phase 7 High-Detail 3D Electronic Hardware, Connectors, Strain-Relieved Cables & Conduits
 * Reusable, scale-consistent 3D component builders matching the physical prototype & 24-device gallery:
 * - Arduino Uno R3 & Arduino Mega 2560 (USB-B, DC barrel, ATmega, crystal, caps, headers, ON/L/TX/RX SMD LEDs)
 * - ESP32 Wi-Fi Node (RF metal shield, PCB meander antenna, USB-C, BOOT/EN buttons, Wi-Fi LED)
 * - HC-SR04 Ultrasonic Sensor (paired T/R acoustic mesh cans, 4MHz crystal, silkscreen, 4-pin DuPont + boot)
 * - SG90 Micro Servo (translucent blue body, mounting tabs, splined horn pivot, brass screw, 3-wire ribbon)
 * - 1080p USB AI Webcam (articulated bracket, multi-element coated lens, dual AI/PWR LEDs, strain-relief cord)
 * - DHT22 / AM2302 (perforated mounting tab, 4x3 recessed vent slots + inner blue polymer element, 3-pin plug)
 * - MQ-135 Air/CO2 Sensor (perforated stainless mesh dome, bakelite ring, trimmer pot, PWR & DOUT LEDs)
 * - BH1750 / GY-302 Lux Sensor (frosted hemispherical diffuser dome, SMD IC, I2C header)
 * - KY-037 Sound Sensor (electret mic capsule with felt face, blue multi-turn pot, LM393, PWR & D0 LEDs)
 * - PIR HC-SR501 Motion Sensor (faceted white Fresnel geodesic dome, yellow trimmers, occupancy glow)
 * - RFID RC522 Reader (spiral copper/silver antenna traces, MFRC522 QFN IC, wave icon, status LED)
 * - YL-69 Soil Probe, YL-83 Nickel Rain Grid, LM393 Comparator, 5V Relay + Submersible Pump, Cable Clips & Wires
 */
window.createSchoolHardware = function createSchoolHardware(ctx) {
  'use strict';

  const { THREE, RC, G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane, M, TAU } = ctx;

  /* ---------------- 1. Shared Calibrated Electronic Materials ---------------- */
  const goldPinMat = std(0xeab308, { roughness: 0.24, metalness: 0.88, envMap: RC.envTex, envMapIntensity: 0.85 });
  const brassMat = std(0xd4a238, { roughness: 0.26, metalness: 0.82, envMap: RC.envTex, envMapIntensity: 0.75 });
  const solderMat = std(0xdbe4ee, { roughness: 0.20, metalness: 0.90, envMap: RC.envTex, envMapIntensity: 0.90 });
  const icEpoxyMat = std(0x161b22, { roughness: 0.44, metalness: 0.08 });
  const dupontBlack = std(0x1b2028, { roughness: 0.58, metalness: 0.05 });
  const servoBlueMat = std(0x1e6be6, {
    roughness: 0.22, metalness: 0.06, envMap: RC.envTex, envMapIntensity: 0.65,
    transparent: true, opacity: 0.90, unique: true,
  });
  const potBlueMat = std(0x1d4ed8, { roughness: 0.42, metalness: 0.08 });
  const pcbGreenMat = std(0x157a3c, { roughness: 0.42, metalness: 0.12 });
  const pcbRedMat = std(0xb91c1c, { roughness: 0.42, metalness: 0.12 });
  const acousticMeshMat = (() => {
    const tex = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#1e293b'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#64748b';
      for (let y = 4; y < h; y += 8) {
        for (let x = 4; x < w; x += 8) {
          g.beginPath(); g.arc(x + ((y / 8) % 2) * 4, y, 2.2, 0, TAU); g.fill();
        }
      }
    }, [2, 2]);
    return std(0xffffff, { map: tex, roughness: 0.46, metalness: 0.62 });
  })();

  const wireMatCache = new Map();
  function wireMat(hex) {
    if (!wireMatCache.has(hex)) {
      wireMatCache.set(hex, std(hex, { roughness: 0.46, metalness: 0.04 }));
    }
    return wireMatCache.get(hex);
  }

  /* ---------------- 2. Wire, Ribbon Harness, Strain-Relief & Conduit Clip Helpers ---------------- */
  function addRoutedWire(parent, points, colorHex, radius = 0.014, segs = 9) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]))));
    const m = mesh(new THREE.TubeGeometry(curve, Math.min(10, segs), radius, 5, false), wireMat(colorHex), 0, 0, 0, parent, false);
    // Molded strain-relief boot collars at start & end ports!
    const p0 = curve.getPoint(0), t0 = curve.getTangent(0);
    const p1 = curve.getPoint(1), t1 = curve.getTangent(1);
    [ [p0, t0], [p1, t1] ].forEach(([pt, tg]) => {
      const boot = cyl(radius * 1.45, radius * 1.45, radius * 3.2, dupontBlack, pt.x, pt.y, pt.z, parent, 6, false);
      boot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg.clone().normalize());
    });
    return m;
  }

  function addRibbonBundle(parent, basePoints, colors, radius = 0.011, spreadAxis = [1, 0, 0]) {
    const ax = new THREE.Vector3(...spreadAxis).normalize();
    const n = colors.length;
    colors.forEach((col, i) => {
      const off = (i - (n - 1) / 2) * (radius * 2.15);
      const pts = basePoints.map(p => {
        const v = p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]);
        return v.addScaledVector(ax, off);
      });
      addRoutedWire(parent, pts, col, radius, 16);
    });
  }

  function addWallClip(parent, x, y, z, rotY = 0, scale = 1) {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    cg.rotation.y = rotY;
    cg.scale.setScalar(scale);
    parent.add(cg);
    bvBox(0.14, 0.045, 0.06, M.slateDark, 0, 0, 0, cg, 0.006, 1, false);
    [-0.052, 0.052].forEach(sx => cyl(0.009, 0.009, 0.065, M.silver, sx, 0, 0.005, cg, 8, false).rotation.x = Math.PI / 2);
    return cg;
  }

  // 4-M3 PCB Corner Mounting Holes with Silver Solder Pads
  function addPcbMountHoles(parent, w, d, y = 0.02, inset = 0.06, r = 0.028) {
    const x = w / 2 - inset, z = d / 2 - inset;
    [[-x, -z], [x, -z], [-x, z], [x, z]].forEach(([hx, hz]) => {
      cyl(r, r, y + 0.008, solderMat, hx, 0, hz, parent, 12, false);
      cyl(r * 0.52, r * 0.52, y + 0.012, dupontBlack, hx, 0, hz, parent, 10, false);
    });
  }

  // Gold 2.54mm Pin Header Row + Optional Plugged Black DuPont Connector Housing
  function addPinHeader(parent, count, pitch, x, y, z, alongZ = false, withPlug = true) {
    const hg = new THREE.Group();
    hg.position.set(x, y, z);
    if (alongZ) hg.rotation.y = Math.PI / 2;
    parent.add(hg);
    const len = count * pitch;
    box(len + pitch * 0.2, pitch * 0.9, pitch * 0.9, dupontBlack, 0, 0, 0, hg, false);
    for (let i = 0; i < count; i++) {
      const px = (i - (count - 1) / 2) * pitch;
      cyl(pitch * 0.18, pitch * 0.18, pitch * 2.4, goldPinMat, px, pitch * 0.65, 0, hg, 6, false);
    }
    if (withPlug) {
      bvBox(len + pitch * 0.15, pitch * 1.9, pitch * 1.05, dupontBlack, 0, pitch * 1.55, 0, hg, pitch * 0.12, 1, false);
    }
    return hg;
  }

  /* ---------------- 3. Modeled 3D Device Builders ---------------- */

  // #01 & #02: Arduino Uno R3 / Arduino Mega 2560
  const unoSilkTex = canvasTex(512, 352, (g, w, h) => {
    g.fillStyle = '#00838f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2;
    [[60, 48, 380, 48], [90, 304, 390, 304], [140, 120, 290, 120], [180, 210, 360, 210]].forEach(([x0, y0, x1, y1]) => {
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    });
    g.fillStyle = '#ffffff';
    g.font = '700 16px "JetBrains Mono", monospace';
    g.fillText('DIGITAL (PWM~)   D13..D0', 142, 32);
    g.fillText('POWER     ANALOG IN A0..A5', 148, 336);
    g.font = '900 58px "Arial Black", Arial';
    g.fillText('UNO', 268, 168);
    g.font = '700 24px Arial';
    g.fillText('ARDUINO R3', 248, 204);
    g.strokeStyle = '#ffffff'; g.lineWidth = 5.5;
    g.beginPath(); g.arc(212, 148, 17, 0, TAU); g.arc(248, 148, 17, 0, TAU); g.stroke();
    g.font = '700 18px monospace';
    g.fillText('ON', 392, 118); g.fillText('TX RX', 175, 198);
  });

  const megaSilkTex = canvasTex(640, 320, (g, w, h) => {
    g.fillStyle = '#006978'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.20)'; g.lineWidth = 2;
    for (let y = 52; y <= 268; y += 36) { g.beginPath(); g.moveTo(70, y); g.lineTo(w - 50, y); g.stroke(); }
    g.fillStyle = '#ffffff';
    g.font = '700 15px "JetBrains Mono", monospace';
    g.fillText('PWM 2..13 · TX/RX 14..21', 128, 30);
    g.fillText('POWER · ANALOG IN A0..A15', 128, 302);
    g.font = '900 50px "Arial Black", Arial';
    g.fillText('MEGA', 292, 152);
    g.font = '800 26px "JetBrains Mono", monospace';
    g.fillStyle = '#bae6fd';
    g.fillText('2560 · 54D / 16A', 288, 188);
    g.strokeStyle = '#ffffff'; g.lineWidth = 5;
    g.beginPath(); g.arc(232, 142, 16, 0, TAU); g.arc(266, 142, 16, 0, TAU); g.stroke();
  });

  function makeArduinoBoard(opts = {}) {
    const isMega = opts.variant === 'mega';
    const scale = opts.scale || 1.0; // canonical local length: Uno = 1.0u, Mega = 1.42u (scale up e.g. 4.4 for giant roof exhibit!)
    const g = new THREE.Group();
    const W = isMega ? 1.42 : 1.00;
    const D = 0.68;
    const H = 0.030;

    const topMat = std(0xffffff, { map: isMega ? megaSilkTex : unoSilkTex, roughness: 0.42 });
    const edgeMat = isMega ? std(0x006978, { roughness: 0.48 }) : M.pcbTeal;
    const pcb = new THREE.Mesh(
      G(`p7_ardPcb_${isMega ? 'm' : 'u'}`, () => new THREE.BoxGeometry(W, H, D)),
      [edgeMat, edgeMat, topMat, edgeMat, edgeMat, edgeMat]
    );
    pcb.castShadow = pcb.receiveShadow = true;
    g.add(pcb);
    addPcbMountHoles(g, W, D, H, 0.055, 0.025);

    const xL = -W / 2;
    // Silver USB Type-B Port + Recessed Black Tongue
    bvBox(0.20, 0.145, 0.165, M.silver, xL + 0.07, H / 2 + 0.072, -0.13, g, 0.008, 2);
    box(0.04, 0.07, 0.095, dupontBlack, xL - 0.015, H / 2 + 0.072, -0.13, g, false);
    // Black DC Barrel Power Jack
    bvBox(0.18, 0.125, 0.125, dupontBlack, xL + 0.06, H / 2 + 0.062, 0.165, g, 0.008, 1);
    cyl(0.038, 0.038, 0.04, M.silver, xL - 0.02, H / 2 + 0.062, 0.165, g, 12, false).rotation.z = Math.PI / 2;

    // Tactile Red RESET Button on metal base + 16 MHz Silver Crystal Can + Twin Electrolytic Capacitors
    bvBox(0.075, 0.022, 0.075, M.silver, xL + 0.16, H / 2 + 0.011, -0.255, g, 0.004, 1, false);
    cyl(0.024, 0.024, 0.028, M.red, xL + 0.16, H / 2 + 0.028, -0.255, g, 12, false);
    bvBox(0.11, 0.032, 0.048, M.silver, xL + 0.30, H / 2 + 0.016, -0.05, g, 0.012, 2, false); // 16MHz crystal
    [-0.04, 0.05].forEach(dz => cyl(0.032, 0.032, 0.075, M.silver, xL + 0.24, H / 2 + 0.038, 0.15 + dz, g, 12, false));

    // Main Microcontroller: ATmega328P DIP-28 socket on Uno, ATmega2560 TQFP-100 square IC on Mega!
    if (isMega) {
      bvBox(0.20, 0.024, 0.20, icEpoxyMat, -0.04, H / 2 + 0.012, 0.02, g, 0.004, 1);
      // Dual-row 36-pin right-hand Digital Header Block (pins 22..53)
      bvBox(0.075, 0.072, D - 0.11, dupontBlack, W / 2 - 0.055, H / 2 + 0.036, 0, g, 0.004, 1);
    } else {
      bvBox(0.42, 0.048, 0.11, icEpoxyMat, 0.16, H / 2 + 0.024, 0.11, g, 0.005, 1);
      for (let p = 0; p < 8; p++) {
        box(0.014, 0.032, 0.135, M.silver, 0.01 + p * 0.044, H / 2 + 0.016, 0.11, g, false);
      }
    }

    // Female Pin Header Rails along Top (-Z) & Bottom (+Z) edges
    bvBox(W - 0.28, 0.072, 0.046, dupontBlack, 0.07, H / 2 + 0.036, -D / 2 + 0.042, g, 0.004, 1);
    bvBox(W - 0.34, 0.072, 0.046, dupontBlack, 0.10, H / 2 + 0.036,  D / 2 - 0.042, g, 0.004, 1);
    // 6-pin ICSP header
    addPinHeader(g, 3, 0.028, W / 2 - (isMega ? 0.16 : 0.06), H / 2 + 0.012, 0.01, true, false);

    // 3 Distinct SMD Status LEDs: ON (green), L/D13 (emerald/amber), TX (amber)
    const onLedMat = basic(0x22c55e, { unique: true });
    const lLedMat = basic(0x4ade80, { unique: true });
    const txLedMat = basic(0xf59e0b, { unique: true });
    sph(0.020, onLedMat, W / 2 - 0.18, H / 2 + 0.022, -0.10, g, 10, false);
    sph(0.020, lLedMat, -0.04, H / 2 + 0.022, -0.14, g, 10, false);
    sph(0.017, txLedMat, -0.14, H / 2 + 0.020, -0.06, g, 10, false);

    g.scale.setScalar(scale);
    g.userData = { isArduino: true, onLedMat, lLedMat, txLedMat, usbPortLocal: new THREE.Vector3((xL - 0.02) * scale, (H / 2 + 0.072) * scale, -0.13 * scale) };
    return g;
  }

  // #03: ESP32 Wi-Fi IoT Node
  const espAntTex = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#141920'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#eab308'; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(12, h - 8);
    for (let x = 12; x < w - 16; x += 22) {
      g.lineTo(x, 12); g.lineTo(x + 11, 12); g.lineTo(x + 11, h - 12); g.lineTo(x + 22, h - 12);
    }
    g.stroke();
  });

  function makeESP32(scale = 1.0) {
    const g = new THREE.Group();
    bvBox(0.72, 0.024, 0.38, icEpoxyMat, 0, 0, 0, g, 0.005, 1);
    // RF Metal Shield Can ("ESP-WROOM-32")
    bvBox(0.32, 0.042, 0.26, M.silver, 0.04, 0.032, 0, g, 0.006, 1);
    // Gold Meander Wi-Fi PCB Antenna on right end
    mesh(G('p7_espAnt', () => new THREE.PlaneGeometry(0.15, 0.28).rotateX(-Math.PI / 2)), basic(0xffffff, { map: espAntTex }), 0.275, 0.014, 0, g, false);
    // USB-C port on left end + BOOT / EN tactile micro-buttons + Dual pin rails + Blue Wi-Fi LED
    bvBox(0.09, 0.038, 0.11, M.silver, -0.33, 0.030, 0, g, 0.006, 1);
    [-0.11, 0.11].forEach(bz => {
      bvBox(0.045, 0.024, 0.038, M.silver, -0.24, 0.024, bz, g, 0.003, 1, false);
      cyl(0.011, 0.011, 0.018, dupontBlack, -0.24, 0.036, bz, g, 8, false);
    });
    [-0.16, 0.16].forEach(pz => box(0.58, 0.028, 0.028, goldPinMat, 0.02, -0.022, pz, g, false));
    const wifiLed = basic(0x38bdf8, { unique: true });
    sph(0.016, wifiLed, -0.16, 0.024, 0.06, g, 8, false);
    g.scale.setScalar(scale);
    g.userData = { wifiLed };
    return g;
  }

  // #05: HC-SR04 Ultrasonic Distance Sensor (paired T/R acoustic mesh cylinders + 4MHz crystal + silkscreen + 4-pin header)
  const hcsrSilkTex = canvasTex(384, 176, (g, w, h) => {
    g.fillStyle = '#1b5bb5'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#ffffff';
    g.font = '800 24px "JetBrains Mono", monospace'; g.textAlign = 'center';
    g.fillText('HC-SR04', w / 2, 28);
    g.font = '800 22px Arial';
    g.fillText('T', 34, h / 2 + 8); g.fillText('R', w - 34, h / 2 + 8);
    g.font = '700 15px monospace';
    g.fillText('VCC  TRIG  ECHO  GND', w / 2, h - 11);
  });

  function makeHCSR04(opts = {}) {
    const scale = opts.scale || 1.0; // canonical width = 0.90u, height = 0.42u (front face points +Z!)
    const g = new THREE.Group();
    const W = 0.90, H = 0.42, D = 0.032;
    const frontMat = std(0xffffff, { map: hcsrSilkTex, roughness: 0.42 });
    const pcb = new THREE.Mesh(
      G('p7_hcsrPcb', () => new THREE.BoxGeometry(W, H, D)),
      [M.pcbBlue, M.pcbBlue, M.pcbBlue, M.pcbBlue, frontMat, M.pcbBlue]
    );
    pcb.castShadow = pcb.receiveShadow = true;
    g.add(pcb);
    // 4 Corner M2 solder mounting rings
    [[-W / 2 + 0.045, -H / 2 + 0.045], [W / 2 - 0.045, -H / 2 + 0.045], [-W / 2 + 0.045, H / 2 - 0.045], [W / 2 - 0.045, H / 2 - 0.045]].forEach(([cx, cy]) => {
      cyl(0.022, 0.022, D + 0.008, solderMat, cx, cy, 0, g, 10, false).rotation.x = Math.PI / 2;
    });

    // Paired T & R Cylindrical Ultrasonic Transducers with Spun Aluminum Bezels & Dark Acoustic Mesh Grilles!
    [-0.24, 0.24].forEach(tx => {
      cyl(0.155, 0.155, 0.22, M.silver, tx, 0.015, 0.12, g, 24).rotation.x = Math.PI / 2;
      const rim = mesh(G('p7_hcsrRim', () => new THREE.TorusGeometry(0.145, 0.014, 10, 24)), M.silver, tx, 0.015, 0.23, g, false);
      const gr = mesh(G('p7_hcsrMesh', () => new THREE.CircleGeometry(0.132, 20)), acousticMeshMat, tx, 0.015, 0.226, g, false);
      // Rear SMD driver chip behind each transducer
      bvBox(0.12, 0.06, 0.022, icEpoxyMat, tx, 0.02, -0.025, g, 0.003, 1, false);
    });

    // 4 MHz Silver Oval Crystal Oscillator between T & R + Status SMD LED + Bottom 4-pin 90-deg Header
    bvBox(0.13, 0.055, 0.036, M.silver, 0, 0.125, 0.034, g, 0.016, 2, false);
    const ledMat = basic(opts.ledColor || 0x22c55e, { unique: true });
    sph(0.020, ledMat, 0, 0.175, 0.028, g, 10, false);
    if (opts.withHeader !== false) {
      const hdr = addPinHeader(g, 4, 0.045, 0, -H / 2 - 0.02, -0.02, false, true);
      hdr.rotation.x = Math.PI;
    }

    g.scale.setScalar(scale);
    g.userData = { ledMat, portLocal: new THREE.Vector3(0, (-H / 2 - 0.06) * scale, -0.02 * scale) };
    return g;
  }

  // #06: SG90 Micro Servo (translucent blue body, mounting tabs + screws, splined white horn pivot + 3-wire ribbon!)
  const sg90LabelTex = canvasTex(192, 128, (g, w, h) => {
    g.fillStyle = '#1e5fd9'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fde047'; g.fillRect(10, 12, w - 20, 28);
    g.fillStyle = '#0f172a'; g.font = '800 18px Arial'; g.textAlign = 'center';
    g.fillText('TowerPro', w / 2, 32);
    g.fillStyle = '#ffffff'; g.font = '900 34px "JetBrains Mono", monospace';
    g.fillText('SG90', w / 2, 78);
    g.font = '600 15px Arial'; g.fillStyle = '#dbeafe';
    g.fillText('Micro Servo 9g', w / 2, 108);
  });

  function makeSG90Servo(opts = {}) {
    const scale = opts.scale || 1.0; // canonical body: 0.46 × 0.42 × 0.24, shaft on +Y at x = -0.10!
    const g = new THREE.Group();
    bvBox(0.46, 0.42, 0.24, servoBlueMat, 0, 0, 0, g, 0.016, 2);
    // Side decal sticker on +Z & -Z faces
    const decMat = basic(0xffffff, { map: sg90LabelTex });
    mesh(G('p7_sgDec', () => new THREE.PlaneGeometry(0.36, 0.24)), decMat, 0, -0.02, 0.123, g, false);
    const decBack = mesh(G('p7_sgDec', () => new THREE.PlaneGeometry(0.36, 0.24)), decMat, 0, -0.02, -0.123, g, false);
    decBack.rotation.y = Math.PI;
    // Molded Side Mounting Flange Tabs + M2 Mounting Screws
    bvBox(0.66, 0.048, 0.24, servoBlueMat, 0, 0.085, 0, g, 0.008, 1);
    [-0.28, 0.28].forEach(sx => {
      cyl(0.018, 0.018, 0.068, M.silver, sx, 0.085, 0, g, 10, false);
    });
    // Upper Gear Boss + Output Spline Shaft at x = -0.11, y = +0.21
    cyl(0.105, 0.11, 0.09, servoBlueMat, -0.11, 0.245, 0, g, 18);
    cyl(0.048, 0.052, 0.06, servoBlueMat, 0.04, 0.23, 0, g, 14);

    // Articulated White Nylon Servo Horn Pivot + Center Brass Screw + Linkage Holes!
    const hornPivot = RC.createPivot(-0.11, 0.305, 0, g);
    cyl(0.052, 0.052, 0.032, M.white, 0, 0, 0, hornPivot, 16);
    const armLen = opts.doubleArm ? 0.42 : 0.28;
    bvBox(armLen, 0.026, 0.068, M.white, opts.doubleArm ? 0 : armLen * 0.42, 0.004, 0, hornPivot, 0.012, 2);
    cyl(0.020, 0.020, 0.038, brassMat, 0, 0.006, 0, hornPivot, 10, false); // center brass screw!
    [0.09, 0.16, 0.22].forEach(hx => {
      cyl(0.009, 0.009, 0.030, M.slateDark, hx, 0.005, 0, hornPivot, 8, false);
    });

    // Rubber Strain-Relief Grommet on side (+X, y = -0.13) + Short 3-Wire Color Stub (Orange PWM, Red +5V, Brown GND)
    bvBox(0.06, 0.055, 0.09, dupontBlack, 0.245, -0.13, 0, g, 0.008, 1, false);
    if (opts.wireStub !== false) {
      [0xf59e0b, 0xef4444, 0x78350f].forEach((wc, wi) => {
        const zOff = (wi - 1) * 0.022;
        cyl(0.009, 0.009, 0.10, wireMat(wc), 0.30, -0.13, zOff, g, 6, false).rotation.z = Math.PI / 2;
      });
    }

    g.scale.setScalar(scale);
    g.userData = { hornPivot, wireExitLocal: new THREE.Vector3(0.32 * scale, -0.13 * scale, 0) };
    return g;
  }

  // #04: 1080p USB AI Webcam (articulated bracket, multi-coated optical lens, focus ring, AI/PWR LEDs)
  function makeWebcam(opts = {}) {
    const scale = opts.scale || 1.0;
    const g = new THREE.Group();
    // Articulated U-Bracket Base + Side Pivot Thumbscrews
    bvBox(0.46, 0.06, 0.38, M.darkMetal, 0, 0.03, 0, g, 0.012, 1);
    [-0.28, 0.28].forEach(sx => {
      bvBox(0.05, 0.28, 0.14, M.darkMetal, sx, 0.16, 0, g, 0.008, 1);
      cyl(0.036, 0.036, 0.04, M.silver, sx + Math.sign(sx) * 0.035, 0.24, 0, g, 12, false).rotation.z = Math.PI / 2;
    });
    // Beveled Matte-Charcoal Camera Housing
    const head = RC.createPivot(0, 0.25, 0, g);
    if (opts.pitch) head.rotation.x = opts.pitch;
    bvBox(0.82, 0.44, 0.42, M.black, 0, 0.06, 0, head, 0.035, 2);
    bvBox(0.76, 0.38, 0.03, M.slateDark, 0, 0.06, 0.205, head, 0.02, 1, false); // front faceplate bezel
    // Multi-Element Coated Optical Lens Barrel + Knurled Focus Ring
    cyl(0.165, 0.175, 0.11, M.darkMetal, 0, 0.06, 0.25, head, 24).rotation.x = Math.PI / 2;
    const ring = mesh(G('p7_camRing', () => new THREE.TorusGeometry(0.155, 0.016, 10, 24)), M.silver, 0, 0.06, 0.30, head, false);
    cyl(0.125, 0.125, 0.03, std(0x0ea5e9, { roughness: 0.05, metalness: 0.35, envMap: RC.envTex, envMapIntensity: 1.4 }), 0, 0.06, 0.298, head, 22, false).rotation.x = Math.PI / 2;
    // Dual Stereo Mic Grilles + Power LED (green) + AI Inference LED (cyan/amber)
    [-0.27, 0.27].forEach(mx => box(0.09, 0.035, 0.02, acousticMeshMat, mx, -0.06, 0.215, head, false));
    const pwrLed = sph(0.032, basic(0x22c55e, { unique: true }), 0.28, 0.15, 0.215, head, 10, false);
    const aiLed = sph(0.026, basic(0x38bdf8, { unique: true }), -0.28, 0.15, 0.215, head, 10, false);
    // Rear USB Strain-Relief Grommet
    cyl(0.035, 0.045, 0.10, dupontBlack, 0, 0.02, -0.24, head, 10, false).rotation.x = Math.PI / 2;

    g.scale.setScalar(scale);
    g.userData = { head, pwrLed, aiLed };
    return g;
  }

  // #09: DHT22 / AM2302 Digital Temp & Humidity Sensor (white louvered body + top mounting ear + inner polymer element + PCB base!)
  const dhtLabelTex = canvasTex(192, 96, (g, w, h) => {
    g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0284c7'; g.font = '800 32px "JetBrains Mono", monospace'; g.textAlign = 'center';
    g.fillText('AM2302', w / 2, 42);
    g.fillStyle = '#475569'; g.font = '700 22px Arial';
    g.fillText('DHT22 · T/RH', w / 2, 76);
  });

  function makeDHT22(scale = 1.0) {
    const g = new THREE.Group();
    // Breakout PCB backing + top mounting screw ear
    bvBox(0.56, 0.92, 0.04, M.pcbBlue, 0, -0.04, -0.14, g, 0.01, 1);
    bvBox(0.32, 0.18, 0.06, M.white, 0, 0.44, -0.06, g, 0.015, 2);
    cyl(0.045, 0.045, 0.08, M.silver, 0, 0.46, -0.05, g, 12, false).rotation.x = Math.PI / 2;

    // White ABS Sensor Housing (0.58 × 0.74 × 0.24) + Internal Blue Capacitive Polymer Core visible through slots!
    bvBox(0.58, 0.74, 0.24, M.white, 0, 0.02, 0, g, 0.022, 2);
    box(0.42, 0.36, 0.18, std(0x0284c7, { roughness: 0.4 }), 0, 0.11, 0.02, g, false);
    // 4 columns × 3 rows of recessed dark ventilation slots across front & sides!
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        box(0.085, 0.068, 0.05, M.slateDark, -0.18 + c * 0.12, 0.22 - r * 0.11, 0.105, g, false);
      }
      [-0.28, 0.28].forEach(sx => box(0.04, 0.065, 0.14, M.slateDark, sx, 0.22 - r * 0.11, 0.01, g, false));
    }
    mesh(G('p7_dhtLbl', () => new THREE.PlaneGeometry(0.46, 0.21)), basic(0xffffff, { map: dhtLabelTex }), 0, -0.20, 0.123, g, false);
    const pwrLed = sph(0.024, basic(0x22c55e, { unique: true }), 0.18, -0.40, -0.11, g, 8, false);
    const hdr = addPinHeader(g, 3, 0.055, 0, -0.52, -0.14, false, true);
    hdr.rotation.x = Math.PI;

    g.scale.setScalar(scale);
    g.userData = { pwrLed, portLocal: new THREE.Vector3(0, -0.58 * scale, -0.14 * scale) };
    return g;
  }

  // #10: MQ-135 Air Quality / CO2 Sensor (blue PCB + perforated stainless mesh cylinder + bakelite ring + trimmer + PWR/DOUT LEDs!)
  function makeMQ135(scale = 1.0) {
    const g = new THREE.Group();
    bvBox(0.72, 0.86, 0.045, M.pcbBlue, 0, 0, 0, g, 0.012, 1);
    [[-0.295, -0.365], [0.295, -0.365], [-0.295, 0.365], [0.295, 0.365]].forEach(([cx, cy]) => {
      cyl(0.022, 0.022, 0.053, solderMat, cx, cy, 0, g, 10, false).rotation.x = Math.PI / 2;
    });
    // Black Bakelite Sensor Socket Base + Perforated Stainless Mesh Cylinder + Stamped Top Cap!
    cyl(0.245, 0.255, 0.09, dupontBlack, 0, 0.08, 0.06, g, 22).rotation.x = Math.PI / 2;
    cyl(0.225, 0.225, 0.30, acousticMeshMat, 0, 0.08, 0.24, g, 24).rotation.x = Math.PI / 2;
    const capRing = mesh(G('p7_mqRing', () => new THREE.TorusGeometry(0.215, 0.018, 10, 24)), M.silver, 0, 0.08, 0.39, g, false);
    cyl(0.195, 0.195, 0.02, M.silver, 0, 0.08, 0.392, g, 20, false).rotation.x = Math.PI / 2;
    // Blue Sensitivity Trimmer Potentiometer + Brass Screw + Dual Status LEDs (PWR green + DOUT red!)
    bvBox(0.16, 0.16, 0.09, potBlueMat, -0.19, -0.26, 0.06, g, 0.008, 1);
    cyl(0.038, 0.038, 0.03, brassMat, -0.19, -0.26, 0.11, g, 12, false).rotation.x = Math.PI / 2;
    const pwrLed = sph(0.028, basic(0x22c55e, { unique: true }), 0.14, -0.24, 0.035, g, 10, false);
    const doutLed = sph(0.032, basic(0x3b1212, { unique: true }), 0.24, -0.24, 0.035, g, 10, false);
    const lbl = textPlane([{ t: 'MQ-135 · CO₂', c: '#ffffff' }], 0.56, 0.11, { w: 256, h: 56, font: '800 32px "JetBrains Mono", monospace' });
    lbl.position.set(0, 0.36, 0.028);
    g.add(lbl);
    const hdr = addPinHeader(g, 4, 0.05, 0, -0.45, 0, false, true);
    hdr.rotation.x = Math.PI;

    g.scale.setScalar(scale);
    g.userData = { pwrLed, doutLed, portLocal: new THREE.Vector3(0, -0.52 * scale, 0) };
    return g;
  }

  // #11: BH1750 / GY-302 Digital Ambient Light Sensor (blue PCB + frosted optical diffuser dome + SMD IC!)
  function makeBH1750(scale = 1.0) {
    const g = new THREE.Group();
    bvBox(0.66, 0.78, 0.045, M.pcbBlue, 0, 0, 0, g, 0.012, 1);
    // Tiny black BH1750FVI sensor IC inside frosted white optical diffuser dome!
    box(0.14, 0.11, 0.03, icEpoxyMat, 0, 0.04, 0.03, g, false);
    const domeMat = std(0xfef9c3, { roughness: 0.22, emissive: 0xfde047, emissiveIntensity: 0.35, transparent: true, opacity: 0.86, unique: true });
    sph(0.18, domeMat, 0, 0.04, 0.03, g, 20, false).scale.set(1, 1, 0.72);
    const ring = mesh(G('p7_bhRing', () => new THREE.TorusGeometry(0.185, 0.014, 8, 22)), M.silver, 0, 0.04, 0.03, g, false);
    // SMD pull-up resistors & voltage regulator
    [-0.18, 0.18].forEach(rx => box(0.06, 0.035, 0.025, icEpoxyMat, rx, -0.16, 0.03, g, false));
    const lbl = textPlane([{ t: 'BH1750 · LUX', c: '#ffffff' }], 0.54, 0.11, { w: 256, h: 56, font: '800 30px "JetBrains Mono", monospace' });
    lbl.position.set(0, 0.31, 0.028);
    g.add(lbl);
    const hdr = addPinHeader(g, 4, 0.048, 0, -0.41, 0, false, true);
    hdr.rotation.x = Math.PI;

    g.scale.setScalar(scale);
    g.userData = { domeMat, portLocal: new THREE.Vector3(0, -0.48 * scale, 0) };
    return g;
  }

  // #13: KY-037 High-Sensitivity Microphone / Noise Sensor (red PCB + aluminum electret capsule + blue multi-turn pot + LM393 + D0 LED!)
  function makeKY037Mic(scale = 1.0) {
    const g = new THREE.Group();
    bvBox(0.68, 0.76, 0.045, pcbRedMat, 0, 0, 0, g, 0.012, 1);
    // Cylindrical Aluminum Electret Microphone Capsule + Black Acoustic Felt Front
    cyl(0.165, 0.165, 0.22, M.silver, -0.12, 0.10, 0.12, g, 22).rotation.x = Math.PI / 2;
    cyl(0.145, 0.145, 0.02, dupontBlack, -0.12, 0.10, 0.225, g, 20, false).rotation.x = Math.PI / 2;
    // Blue Multi-Turn Bourns Trimmer Potentiometer + Top Brass Adjustment Screw!
    bvBox(0.18, 0.20, 0.11, potBlueMat, 0.17, 0.08, 0.07, g, 0.008, 1);
    cyl(0.022, 0.022, 0.035, brassMat, 0.21, 0.195, 0.07, g, 10, false);
    // LM393 Dual Comparator SOIC-8 IC + PWR & D0 Threshold LEDs!
    bvBox(0.14, 0.10, 0.03, icEpoxyMat, 0.0, -0.16, 0.035, g, 0.003, 1, false);
    const pwrLed = sph(0.026, basic(0x22c55e, { unique: true }), -0.18, -0.22, 0.035, g, 10, false);
    const d0Led = sph(0.032, basic(0x3f1212, { unique: true }), 0.18, -0.22, 0.035, g, 10, false);
    const lbl = textPlane([{ t: 'KY-037 · MIC', c: '#ffffff' }], 0.54, 0.10, { w: 256, h: 52, font: '800 30px "JetBrains Mono", monospace' });
    lbl.position.set(0, 0.30, 0.028);
    g.add(lbl);
    const hdr = addPinHeader(g, 4, 0.048, 0, -0.40, 0, false, true);
    hdr.rotation.x = Math.PI;

    g.scale.setScalar(scale);
    g.userData = { pwrLed, d0Led, portLocal: new THREE.Vector3(0, -0.47 * scale, 0) };
    return g;
  }

  // #12: PIR HC-SR501 Motion Sensor (green PCB + yellow sensitivity/delay pots + faceted white Fresnel geodesic dome!)
  function makePIRSensor(opts = {}) {
    const scale = opts.scale || 1.0;
    const g = new THREE.Group();
    bvBox(0.68, 0.04, 0.52, pcbGreenMat, 0, 0, 0, g, 0.010, 1);
    // Two orange/yellow trimmer potentiometers & electrolytic capacitors on back/side
    [-0.16, 0.16].forEach(px => {
      bvBox(0.09, 0.06, 0.09, M.yellow, px, 0.04, -0.18, g, 0.005, 1, false);
      cyl(0.032, 0.032, 0.07, dupontBlack, px, 0.045, 0.18, g, 10, false);
    });
    // White collar ring + Faceted Geodesic Fresnel Lens Dome (flatShading catches realistic facet highlights!)
    bvBox(0.46, 0.035, 0.46, M.white, 0, 0.03, 0, g, 0.008, 1);
    const domeMat = std(0xf8fafc, {
      roughness: 0.26, metalness: 0.02, flatShading: true,
      emissive: 0x22c55e, emissiveIntensity: 0.18, unique: true,
    });
    const dome = new THREE.Mesh(
      G('p7_pirFresnel', () => new THREE.IcosahedronGeometry(0.22, 1)),
      domeMat
    );
    dome.position.set(0, 0.05, 0);
    dome.scale.set(1.0, 0.78, 1.0);
    g.add(dome);
    const pirLed = sph(0.038, basic(0x22c55e, { unique: true }), 0.25, 0.045, 0, g, 10, false);

    g.scale.setScalar(scale);
    g.userData = { pirLed, domeMat };
    return g;
  }

  // #17: RFID RC522 Reader Module (blue PCB + silver spiral rectangular antenna traces + MFRC522 QFN IC + wave icon + 8-pin SPI!)
  const rc522SilkTex = canvasTex(320, 448, (g, w, h) => {
    g.fillStyle = '#1b5bb5'; g.fillRect(0, 0, w, h);
    // Concentric rectangular silver/copper PCB spiral antenna!
    g.strokeStyle = '#bfdbfe'; g.lineWidth = 4;
    for (let k = 0; k < 4; k++) {
      const p = 18 + k * 12;
      g.strokeRect(p, p, w - p * 2, 236 - p * 2);
    }
    // Contactless wave symbol inside antenna loop
    g.strokeStyle = '#ffffff'; g.lineWidth = 6;
    [24, 42, 60].forEach(r => {
      g.beginPath(); g.arc(w / 2, 138, r, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke();
    });
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, 146, 8, 0, TAU); g.fill();
    g.font = '800 28px "JetBrains Mono", monospace'; g.textAlign = 'center';
    g.fillText('RFID-RC522', w / 2, 344);
    g.font = '600 15px monospace'; g.fillStyle = '#dbeafe';
    g.fillText('SDA SCK MOSI MISO GND RST 3.3V', w / 2, 416);
  });

  function makeRC522(scale = 1.0) {
    const g = new THREE.Group();
    const frontMat = std(0xffffff, { map: rc522SilkTex, roughness: 0.36, metalness: 0.14 });
    const pcb = new THREE.Mesh(
      G('p7_rc522Pcb', () => new THREE.BoxGeometry(0.64, 0.90, 0.036)),
      [M.pcbBlue, M.pcbBlue, M.pcbBlue, M.pcbBlue, frontMat, M.pcbBlue]
    );
    pcb.castShadow = pcb.receiveShadow = true;
    g.add(pcb);
    // Central MFRC522 QFN-32 IC + 27.12MHz Crystal Can + Status SMD LED + 8-pin SPI Header
    bvBox(0.13, 0.13, 0.022, icEpoxyMat, 0, -0.10, 0.026, g, 0.003, 1, false);
    bvBox(0.11, 0.048, 0.028, M.silver, -0.16, -0.10, 0.028, g, 0.01, 1, false);
    const statusLed = sph(0.026, basic(0x22c55e, { unique: true }), 0.19, -0.10, 0.028, g, 10, false);
    const hdr = addPinHeader(g, 8, 0.036, 0, -0.47, 0, false, false);
    hdr.rotation.x = Math.PI;

    g.scale.setScalar(scale);
    g.userData = { statusLed };
    return g;
  }

  // #20 & #21: LM393 Comparator Module (used for Soil Moisture YL-69 & Rain Sensor YL-83!)
  function makeLM393Comparator(label = 'LM393', scale = 1.0) {
    const g = new THREE.Group();
    bvBox(0.36, 0.56, 0.035, M.pcbBlue, 0, 0, 0, g, 0.008, 1);
    bvBox(0.12, 0.12, 0.06, potBlueMat, 0, 0.06, 0.04, g, 0.005, 1);
    cyl(0.025, 0.025, 0.025, brassMat, 0, 0.06, 0.075, g, 10, false).rotation.x = Math.PI / 2;
    bvBox(0.10, 0.08, 0.022, icEpoxyMat, 0, -0.09, 0.026, g, 0.003, 1, false);
    const pwrLed = sph(0.022, basic(0x22c55e, { unique: true }), -0.09, -0.18, 0.028, g, 8, false);
    const trigLed = sph(0.026, basic(0x22c55e, { unique: true }), 0.09, -0.18, 0.028, g, 8, false);
    const lb = textPlane([{ t: label, c: '#fff' }], 0.30, 0.08, { w: 160, h: 48, font: '800 26px monospace' });
    lb.position.set(0, 0.21, 0.022);
    g.add(lb);
    g.scale.setScalar(scale);
    g.userData = { pwrLed, trigLed };
    return g;
  }

  // #22: Single-Channel 5V Relay Module (blue SRD-05VDC cube + green 3-screw terminal block + active LED!)
  function makeRelayModule(scale = 1.0) {
    const g = new THREE.Group();
    bvBox(0.48, 0.035, 0.72, M.pcbRed || pcbRedMat, 0, 0, 0, g, 0.008, 1);
    // Blue Songle SRD-05VDC-SL-C Relay Cube
    bvBox(0.34, 0.30, 0.42, std(0x1d6ae5, { roughness: 0.34 }), 0, 0.165, -0.04, g, 0.012, 2);
    const rLbl = textPlane([{ t: '5V RELAY', c: '#ffffff' }, { t: '10A 250VAC', c: '#dbeafe' }], 0.28, 0.32, { w: 192, h: 192, font: '800 28px monospace' });
    rLbl.rotation.x = -Math.PI / 2;
    rLbl.position.set(0, 0.318, -0.04);
    g.add(rLbl);
    // Green 3-Position Screw Terminal Block (NO · COM · NC)
    bvBox(0.32, 0.20, 0.16, pcbGreenMat, 0, 0.115, 0.25, g, 0.008, 1);
    [-0.09, 0, 0.09].forEach(sx => cyl(0.026, 0.026, 0.025, M.silver, sx, 0.22, 0.25, g, 10, false));
    const pwrLed = sph(0.022, basic(0x22c55e, { unique: true }), -0.14, 0.035, -0.29, g, 8, false);
    const actLed = sph(0.028, basic(0x3f1212, { unique: true }), 0.14, 0.035, -0.29, g, 8, false);

    g.scale.setScalar(scale);
    g.userData = { pwrLed, actLed };
    return g;
  }

  return {
    goldPinMat,
    brassMat,
    acousticMeshMat,
    addRoutedWire,
    addRibbonBundle,
    addWallClip,
    makeArduinoBoard,
    makeESP32,
    makeHCSR04,
    makeSG90Servo,
    makeWebcam,
    makeDHT22,
    makeMQ135,
    makeBH1750,
    makeKY037Mic,
    makePIRSensor,
    makeRC522,
    makeLM393Comparator,
    makeRelayModule,
  };
};
