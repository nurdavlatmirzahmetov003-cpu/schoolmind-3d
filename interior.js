/* SchoolMind — Phase 6 Ground-Floor Entry Vestibule, School Corridor, and 3 Interactive Classrooms
 * 101 · Робототехника (Robotics: joined T-slot benches, wiring channels, Arduino Mega, HC-SR04, 4-DOF moving arm)
 * 102 · Информатика (Computing: 4 slim LCD workstations, keyboards, cable routing, selective glass reflection, live Python demo)
 * 103 · Жаратылыстану (Science: epoxy workbench, plant trays, labeled containers, separate-liquid glassware, controllable grow light)
 * Ground-floor envelope inside BLD: X = -6.46 .. +10.86 (17.32 m), Z = -11.26 .. -3.94 (7.32 m), H = 3.88 m above GY (0.55 m).
 */
window.createSchoolInterior = function createSchoolInterior(ctx) {
  'use strict';

  const {
    THREE, RC, HW, campus, anchors, V, GY, TAU, lerp,
    G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane, M,
  } = ctx;

  const ig = new THREE.Group();
  ig.position.set(0, GY, 0);
  campus.add(ig);

  const CEIL_Y = 3.88;
  const FLOOR_Y = 0.03;

  /* ---------------- 1. Calibrated Interior Architectural Materials ---------------- */
  // Warm polished terrazzo / porcelain corridor tile texture with subtle joints
  const corrTileTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e7e2d8';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      const x = (i * 73) % w, y = (i * 137) % h;
      g.fillStyle = i % 3 === 0 ? 'rgba(130,142,156,0.22)' : 'rgba(255,255,255,0.30)';
      g.fillRect(x, y, 2, 2);
    }
    g.strokeStyle = 'rgba(120,126,134,0.32)';
    g.lineWidth = 2;
    [0, 64, 128, 192].forEach(p => {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    });
  }, [3, 5]);
  const corrFloorMat = std(0xffffff, { map: corrTileTex, roughness: 0.42, metalness: 0.04, envMap: RC.envTex, envMapIntensity: 0.28, unique: true });

  // Anti-static studio linoleum / light maple flooring for labs
  const labFloorTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d8dee6';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) {
      g.fillStyle = r % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(160,174,190,0.12)';
      g.fillRect(0, r * 32, w, 30);
    }
  }, [4, 4]);
  const sciFloorMat = std(0xffffff, { map: labFloorTex, roughness: 0.48, metalness: 0.03 });

  const wallUpperMat = std(0xf2f5f9, { roughness: 0.82 });
  const dadoLowerMat = std(0xd7e4f2, { roughness: 0.74 });
  const dadoRailMat = std(0x69859e, { roughness: 0.48, metalness: 0.12 });
  const skirtMat = std(0x465b6e, { roughness: 0.52, metalness: 0.15 });
  const jambWoodMat = std(0xc59763, { roughness: 0.44, envMap: RC.envTex, envMapIntensity: 0.34 });
  const doorLeafMat = std(0xd7ab78, { roughness: 0.42, envMap: RC.envTex, envMapIntensity: 0.36 });
  const brassHingeMat = std(0xd4af37, { roughness: 0.22, metalness: 0.86, envMap: RC.envTex, envMapIntensity: 0.85 });
  const alumFrameMat = std(0xa8b4c0, { roughness: 0.24, metalness: 0.80, envMap: RC.envTex, envMapIntensity: 0.78 });
  const esdMatGreen = std(0x1f7a54, { roughness: 0.74, metalness: 0.02 });
  const epoxyBenchMat = std(0x202934, { roughness: 0.30, metalness: 0.14, envMap: RC.envTex, envMapIntensity: 0.45 });
  const labMapleMat = std(0xdcc09a, { roughness: 0.44, envMap: RC.envTex, envMapIntensity: 0.34 });
  const cableTrayMat = std(0x3a4654, { roughness: 0.46, metalness: 0.52 });

  // Clear interior door/transom & monitor reflection glass
  const clearDoorGlass = std(0xdbeafe, {
    roughness: 0.06, metalness: 0.12, envMap: RC.envTex, envMapIntensity: 1.05,
    transparent: true, opacity: 0.26, depthWrite: false, unique: true,
  });
  const screenGlassReflect = std(0xdbeafe, {
    roughness: 0.07, metalness: 0.18, envMap: RC.envTex, envMapIntensity: 0.48,
    transparent: true, opacity: 0.13, depthWrite: false, unique: true,
  });
  // Borosilicate lab glassware material (separate from inner tinted liquids!)
  const borosilicateGlass = std(0xe0f2fe, {
    roughness: 0.05, metalness: 0.10, envMap: RC.envTex, envMapIntensity: 1.30,
    transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, unique: true,
  });

  const ceilingLedMat = std(0xffffff, { emissive: 0xfff5dc, emissiveIntensity: 1.05, roughness: 0.22, unique: true });

  // Helper: Punched interior partition wall (1 single clean mesh with door & transom holes)
  function buildPartitionWall(key, length, height, thickness, holes, mat = wallUpperMat) {
    const geo = G(key, () => {
      const sh = new THREE.Shape();
      sh.moveTo(-length / 2, 0);
      sh.lineTo(length / 2, 0);
      sh.lineTo(length / 2, height);
      sh.lineTo(-length / 2, height);
      sh.closePath();
      holes.forEach(([hx, hy, hw, hh]) => {
        const p = new THREE.Path();
        p.moveTo(hx - hw / 2, hy - hh / 2);
        p.lineTo(hx - hw / 2, hy + hh / 2);
        p.lineTo(hx + hw / 2, hy + hh / 2);
        p.lineTo(hx + hw / 2, hy - hh / 2);
        p.closePath();
        sh.holes.push(p);
      });
      const g = new THREE.ExtrudeGeometry(sh, { depth: thickness, bevelEnabled: false });
      g.computeVertexNormals();
      return g;
    });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  // Helper: Architectural Doorway with Moulded Jambs, Architraves, Glazed Transom, 3-Knuckle Hinges, Lever Handles & Room Plaque
  const classroomDoors = {};
  function addClassroomDoorway(roomKey, wallX, centerZ, intoWest, roomNum, roomTitle, subTitle) {
    const dW = 1.24, dH = 2.32, trH = 0.44;
    const dg = new THREE.Group();
    dg.position.set(wallX, FLOOR_Y, centerZ);
    // Rotate so local +Z points INTO the classroom from the corridor!
    // If intoWest (Room 101 at X < 0.10): corridor is +X, room is -X -> rotate -PI/2 around Y?
    // Wait: Three.js +Y rotation of -PI/2 maps local +Z -> -X and local +X -> +Z! Let's verify:
    // R_y(-PI/2): x' = z*(-1) = -z, z' = -x*(-1)? Wait: x' = x cos θ + z sin θ, z' = -x sin θ + z cos θ!
    // At θ = -PI/2: sin = -1, cos = 0 -> x' = -z (into West room!), z' = +x!
    // At θ = +PI/2: sin = +1, cos = 0 -> x' = +z (into East room!), z' = -x!
    dg.rotation.y = intoWest ? -Math.PI / 2 : Math.PI / 2;
    ig.add(dg);

    // 1. Moulded Door Jambs + Architrave Trim on both corridor (-Z) and room (+Z) faces + Glazed Upper Transom
    const jDepth = 0.20;
    [-1, 1].forEach(s => {
      bvBox(0.09, dH + trH + 0.10, jDepth, jambWoodMat, s * (dW / 2 + 0.035), (dH + trH) / 2 + 0.02, 0, dg, 0.012, 1);
      // Architrave casing strips on corridor & room faces
      [-0.095, 0.095].forEach(fz => {
        bvBox(0.11, dH + trH + 0.14, 0.024, M.white, s * (dW / 2 + 0.05), (dH + trH) / 2 + 0.04, fz, dg, 0.006, 1, false);
      });
    });
    // Transom mullion bar at y = dH + top lintel at y = dH + trH + 0.05
    bvBox(dW + 0.14, 0.075, jDepth, jambWoodMat, 0, dH + 0.02, 0, dg, 0.01, 1);
    bvBox(dW + 0.18, 0.09, jDepth + 0.03, M.white, 0, dH + trH + 0.06, 0, dg, 0.012, 1);
    const trGlass = box(dW - 0.04, trH - 0.06, 0.02, clearDoorGlass, 0, dH + trH / 2 + 0.02, 0, dg, false);
    trGlass.renderOrder = 2;

    // 2. Crisp Kazakh Corridor Room Plaque mounted on the corridor (-Z) face beside/above the doorframe!
    const plaqueTex = canvasTex(512, 160, (g, w, h) => {
      g.fillStyle = '#183b61';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#9ec5eb';
      g.lineWidth = 6;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#f3cf2f';
      g.fillRect(16, 18, 108, h - 36);
      g.fillStyle = '#132232';
      g.font = '800 50px "Unbounded", Arial';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(roomNum), 70, h / 2 + 2);
      g.fillStyle = '#ffffff';
      g.font = '800 34px "Unbounded", "Golos Text", Arial';
      g.textAlign = 'left';
      g.fillText(roomTitle, 142, 62);
      g.fillStyle = '#bcd8f4';
      g.font = '600 23px "Golos Text", Arial';
      g.fillText(subTitle, 142, 114);
    });
    bvBox(1.16, 0.36, 0.035, M.slateDark, 0, dH + trH + 0.32, -0.105, dg, 0.008, 1, false);
    const plMesh = mesh(G(`p6_rpl_${roomKey}`, () => new THREE.PlaneGeometry(1.10, 0.32)), basic(0xffffff, { map: plaqueTex }), 0, dH + trH + 0.32, -0.126, dg, false);
    plMesh.rotation.y = Math.PI; // faces corridor (-Z)!
    // Eye-level tactile corridor door plaque beside latch jamb (y = 1.56 m) so room number reads clearly at eye height!
    const sideSignX = dW / 2 + 0.24;
    bvBox(0.32, 0.18, 0.024, M.slateDark, sideSignX, 1.56, -0.092, dg, 0.005, 1, false);
    const sideNum = textPlane([{ t: String(roomNum), c: '#f3cf2f' }], 0.28, 0.14, { bg: '#183b61', w: 128, h: 64, font: '800 38px "Unbounded", Arial' });
    sideNum.position.set(sideSignX, 1.56, -0.106);
    sideNum.rotation.y = Math.PI;
    dg.add(sideNum);

    // 3. Real 3-Knuckle Brass Hinges + Hinged Door Leaf Pivot (hinged at x = -dW/2, swings +Z into room corner!)
    const hingeX = -dW / 2 + 0.02;
    [0.36, 1.16, 1.96].forEach(hy => {
      cyl(0.014, 0.014, 0.085, brassHingeMat, hingeX, hy, 0.045, dg, 10, false);
    });

    const doorPiv = RC.createPivot(hingeX, 0, 0.045, dg);
    const leafW = dW - 0.05;
    // Solid wooden door leaf with recessed upper vision-lite window, kickplate & dual lever handles!
    bvBox(leafW, dH - 0.03, 0.052, doorLeafMat, leafW / 2, dH / 2, 0, doorPiv, 0.01, 1);
    bvBox(0.46, 0.86, 0.064, jambWoodMat, leafW / 2, 1.56, 0, doorPiv, 0.008, 1, false);
    const vl = box(0.38, 0.78, 0.068, clearDoorGlass, leafW / 2, 1.56, 0, doorPiv, false);
    vl.renderOrder = 2;
    // Stainless steel lower kickplate on both sides
    box(leafW - 0.06, 0.24, 0.058, M.silver, leafW / 2, 0.14, 0, doorPiv, false);
    // Ergonomic lever handles at y = 1.04 m on both faces!
    [-0.042, 0.042].forEach(hz => {
      cyl(0.026, 0.026, 0.014, M.silver, leafW - 0.11, 1.04, hz, doorPiv, 12, false).rotation.x = Math.PI / 2;
      bvBox(0.12, 0.022, 0.022, M.silver, leafW - 0.15, 1.04, hz + Math.sign(hz) * 0.022, doorPiv, 0.005, 1, false);
    });

    // Open invitingly (84 deg into room) so eye-level camera & sightlines never clip the door leaf!
    doorPiv.rotation.y = -1.46; // swings +X -> +Z (into room interior!)
    classroomDoors[roomKey] = doorPiv;
    return doorPiv;
  }

  /* ---------------- 2. Entry Vestibule, Glazed Double Doors & Central School Corridor ---------------- */
  // Corridor spans X = +0.10 .. +4.30 (width 4.20 m), Z = -3.94 (front gate) .. -11.26 (rear service doors)
  const vestibuleDoors = [];
  {
    // Continuous polished corridor floor + slate perimeter border strips
    const cf = box(4.36, 0.06, 7.42, corrFloorMat, 2.20, FLOOR_Y, -7.60, ig, false);
    cf.receiveShadow = true;
    [-1, 1].forEach(s => {
      box(0.22, 0.064, 7.32, M.slateDark, 2.20 + s * 1.98, FLOOR_Y + 0.002, -7.60, ig, false);
    });
    // Ribbed Charcoal Entrance Welcome Mat inside vestibule (Z = -4.68)
    bvBox(2.55, 0.024, 1.08, std(0x26303d, { roughness: 0.92 }), 2.20, FLOOR_Y + 0.036, -4.68, ig, 0.008, 1, false);
    bvBox(2.62, 0.018, 1.15, alumFrameMat, 2.20, FLOOR_Y + 0.032, -4.68, ig, 0.006, 1, false);

    // Acoustic coffered corridor ceiling (y = CEIL_Y) + 3 recessed linear LED troffer luminaires
    box(4.36, 0.10, 7.40, M.white, 2.20, CEIL_Y + 0.05, -7.60, ig, false);
    [-4.70, -6.95, -9.55].forEach(lz => {
      bvBox(1.55, 0.055, 0.46, alumFrameMat, 2.20, CEIL_Y - 0.015, lz, ig, 0.01, 1, false);
      box(1.42, 0.025, 0.34, ceilingLedMat, 2.20, CEIL_Y - 0.032, lz, ig, false);
    });

    // Glazed Aluminum Vestibule Screen at Z = -5.45 with Hinged Double Doors!
    const vz = -5.45;
    // Side glazed sidelights (X = 0.10..0.88 and 3.52..4.30) + overhead transom beam
    [-1, 1].forEach(s => {
      const sx = 2.20 + s * 1.71;
      bvBox(0.76, CEIL_Y, 0.10, alumFrameMat, sx, CEIL_Y / 2, vz, ig, 0.012, 1);
      const sg = box(0.60, 2.26, 0.12, clearDoorGlass, sx, 1.32, vz, ig, false);
      sg.renderOrder = 2;
    });
    bvBox(4.22, 0.12, 0.12, alumFrameMat, 2.20, 2.58, vz, ig, 0.012, 1);
    bvBox(4.22, CEIL_Y - 2.64, 0.10, M.wallInner, 2.20, 2.64 + (CEIL_Y - 2.64) / 2, vz, ig, 0.01, 1);

    const vestSign = textPlane([{ t: 'SCHOOLMIND · ІШКІ ДӘЛІЗ', c: '#ffffff' }], 2.36, 0.32, {
      bg: '#1f4e79', border: '#9ec5eb', w: 640, h: 88, font: '800 32px "Unbounded", Arial',
    });
    vestSign.position.set(2.20, 2.96, vz + 0.065);
    ig.add(vestSign);

    // 2 Hinged Glazed Vestibule Doors (opening width 2.64 m: each leaf 1.30 m wide, hinged at X = 0.89 & X = 3.51!)
    [-1, 1].forEach(s => {
      const hx = 2.20 + s * 1.31;
      const vp = RC.createPivot(hx, FLOOR_Y + 0.03, vz, ig);
      const lw = 1.28, lh = 2.46;
      const cx = -s * (lw / 2);
      // Anodized aluminum perimeter stiles & rails + clear safety glass + stainless push/pull handles
      [-1, 1].forEach(tb => bvBox(lw, 0.12, 0.065, alumFrameMat, cx, tb > 0 ? lh - 0.06 : 0.09, 0, vp, 0.01, 1));
      [-1, 1].forEach(lr => bvBox(0.10, lh, 0.065, alumFrameMat, cx + lr * (lw / 2 - 0.05), lh / 2, 0, vp, 0.01, 1));
      const dg = box(lw - 0.20, lh - 0.26, 0.022, clearDoorGlass, cx, lh / 2 + 0.02, 0, vp, false);
      dg.renderOrder = 2;
      // Vertical brushed steel pull handles on both sides
      [-0.055, 0.055].forEach(hz => {
        cyl(0.018, 0.018, 0.48, M.silver, cx - s * (lw / 2 - 0.16), 1.18, hz, vp, 12, false);
      });
      // Default slightly open / controllable via setVestibuleOpen
      vp.userData.side = s;
      vestibuleDoors.push(vp);
    });

    // West Corridor Partition Wall (X = +0.02 .. +0.18, Z = -11.26 .. -3.94, length 7.32 m)
    // Punched doorway hole for Room 101 (Robotics) at center Z = -7.60 (hole w = 1.28, h = 2.82 -> center y = 1.44)
    const wWall = buildPartitionWall('p6_corrWestWall', 7.32, CEIL_Y, 0.16, [[0, 1.44, 1.28, 2.82]]);
    wWall.rotation.y = Math.PI / 2; // local X along -Z, depth +0.16 along +X -> X = 0.02..0.18!
    wWall.position.set(0.02, FLOOR_Y, -7.60);
    ig.add(wWall);

    // East Corridor Partition Wall (X = +4.22 .. +4.38, Z = -11.26 .. -3.94, length 7.32 m)
    // Punched doorway holes for Room 102 (Computing at Z = -6.10 -> local X = -1.50) & Room 103 (Science at Z = -9.45 -> local X = +1.85)
    // Check R_y(PI/2) around (4.22, FLOOR_Y, -7.60): local +X maps to world -Z!
    // So world Z = -6.10 -> local X = -7.60 - (-6.10) = -1.50! World Z = -9.45 -> local X = -7.60 - (-9.45) = +1.85!
    const eWall = buildPartitionWall('p6_corrEastWall', 7.32, CEIL_Y, 0.16, [
      [-1.50, 1.44, 1.28, 2.82],
      [ 1.85, 1.44, 1.28, 2.82],
    ]);
    eWall.rotation.y = Math.PI / 2;
    eWall.position.set(4.22, FLOOR_Y, -7.60);
    ig.add(eWall);

    // Cross-Partition Wall between Room 102 (Computing) & Room 103 (Science) at Z = -7.66 (X = +4.36 .. +10.86, width 6.50 m)
    box(6.50, CEIL_Y, 0.16, wallUpperMat, 7.61, FLOOR_Y + CEIL_Y / 2, -7.66, ig);

    // Corridor Two-Tone Dado Wainscot, Chair Rail & Moulded Skirting Boards along clear wall segments!
    // West corridor segments: Z = -5.52 .. -6.92 (len 1.40, cz -6.22) and Z = -8.28 .. -11.22 (len 2.94, cz -9.75)
    [[-6.22, 1.36], [-9.75, 2.90]].forEach(([cz, clen]) => {
      box(0.025, 1.02, clen, dadoLowerMat, 0.195, FLOOR_Y + 0.53, cz, ig, false);
      bvBox(0.045, 0.055, clen, dadoRailMat, 0.20, FLOOR_Y + 1.06, cz, ig, 0.008, 1, false);
      bvBox(0.045, 0.13, clen, skirtMat, 0.20, FLOOR_Y + 0.065, cz, ig, 0.008, 1, false);
    });
    // East corridor segments: Z = -7.78 (between doors -6.78..-8.78, len 2.00) and Z = -10.68 (-10.12..-11.22, len 1.10)
    [[-7.78, 1.96], [-10.68, 1.08]].forEach(([cz, clen]) => {
      box(0.025, 1.02, clen, dadoLowerMat, 4.205, FLOOR_Y + 0.53, cz, ig, false);
      bvBox(0.045, 0.055, clen, dadoRailMat, 4.20, FLOOR_Y + 1.06, cz, ig, 0.008, 1, false);
      bvBox(0.045, 0.13, clen, skirtMat, 4.20, FLOOR_Y + 0.065, cz, ig, 0.008, 1, false);
    });

    // Install all 3 Architectural Classroom Doorways with Hinges & Kazakh Plaques!
    addClassroomDoorway('robotics', 0.10, -7.60, true, '101', 'РОБОТОТЕХНИКА', 'Arduino · Серво · Манипулятор');
    addClassroomDoorway('computing', 4.30, -6.10, false, '102', 'ИНФОРМАТИКА', 'Python · YOLOv8 · Мониторинг');
    addClassroomDoorway('science', 4.30, -9.45, false, '103', 'ЖАРАТЫЛЫСТАНУ', 'Био-зертхана · Фитошам');

    // Environmental Detail 1: Framed School Noticeboard ("МЕКТЕП ХАБАРЛАНДЫРУ ТАҚТАСЫ") on West Corridor Wall (Z = -6.22)
    const nbTex = canvasTex(512, 320, (g, w, h) => {
      g.fillStyle = '#c89d6c'; g.fillRect(0, 0, w, h); // cork texture base
      g.fillStyle = '#1f4e79'; g.fillRect(0, 0, w, 52);
      g.fillStyle = '#ffffff'; g.font = '800 24px "Unbounded", Arial'; g.textAlign = 'center';
      g.fillText('ХАБАРЛАНДЫРУ ТАҚТАСЫ', w / 2, 33);
      // 3 pinned Kazakh posters/notices
      const cards = [
        [22, 70, 142, 190, '#ffffff', 'САБАҚ КЕСТЕСІ', ['08:30 Python', '09:25 Роботтар', '10:20 Биология', '11:15 Жоба']],
        [182, 74, 148, 182, '#fef9c3', 'ОЛИМПИАДА', ['SchoolMind', 'STEM байқауы', '101-кабинет', 'Жұма · 14:00']],
        [346, 68, 144, 194, '#e0f2fe', 'ЭКО-ЕРЕЖЕ', ['Жарықты үнемде', 'Терезені желдет', 'RFID ұмытпа!', 'AYU көмекші']],
      ];
      cards.forEach(([cx, cy, cw, ch, bg, hd, rows]) => {
        g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(cx + 4, cy + 5, cw, ch);
        g.fillStyle = bg; g.fillRect(cx, cy, cw, ch);
        g.fillStyle = '#ef4444'; g.beginPath(); g.arc(cx + cw / 2, cy + 12, 6, 0, TAU); g.fill();
        g.fillStyle = '#152230'; g.font = '800 16px "Golos Text", Arial'; g.textAlign = 'center';
        g.fillText(hd, cx + cw / 2, cy + 38);
        g.font = '600 15px "Golos Text", Arial'; g.textAlign = 'left';
        rows.forEach((r, ri) => g.fillText(r, cx + 12, cy + 72 + ri * 28));
      });
    });
    bvBox(0.05, 0.86, 1.18, alumFrameMat, 0.21, 1.66, -6.22, ig, 0.01, 1);
    const nbPlane = mesh(G('p6_nbPlane', () => new THREE.PlaneGeometry(1.10, 0.78)), basic(0xffffff, { map: nbTex }), 0.24, 1.66, -6.22, ig, false);
    nbPlane.rotation.y = Math.PI / 2;

    // Environmental Detail 2: 6-Bay Steel Student Lockers on West-Rear Corridor Wall (X = 0.42, Z = -9.75)
    {
      const lkG = new THREE.Group();
      lkG.position.set(0.42, FLOOR_Y + 0.03, -9.75);
      ig.add(lkG);
      RC.addContactShadow(lkG, 0.62, 2.35, 0.36, 0.01);
      const lkBodyMat = std(0x4b749f, { roughness: 0.40, metalness: 0.42 });
      const lkDoorMat = std(0x6c96c2, { roughness: 0.36, metalness: 0.38 });
      bvBox(0.46, 1.88, 2.16, lkBodyMat, 0, 0.94, 0, lkG, 0.016, 1);
      for (let i = 0; i < 6; i++) {
        const lz = -0.88 + i * 0.352;
        bvBox(0.03, 1.74, 0.32, lkDoorMat, 0.23, 0.96, lz, lkG, 0.006, 1, false);
        // Louver vents + number plate + recessed latch
        [-0.06, 0, 0.06].forEach(vy => box(0.036, 0.016, 0.18, M.slateDark, 0.24, 1.56 + vy, lz, lkG, false));
        box(0.036, 0.055, 0.09, M.white, 0.24, 1.72, lz, lkG, false);
        box(0.042, 0.11, 0.035, M.silver, 0.245, 0.98, lz + 0.10, lkG, false);
      }
    }

    // Environmental Detail 3: Wall Bag/Coat Hooks + Hanging Backpacks & Slatted Corridor Bench on East Corridor Pier (Z = -7.78)
    {
      bvBox(0.04, 0.12, 1.56, jambWoodMat, 4.18, 1.52, -7.78, ig, 0.008, 1);
      [-0.56, -0.18, 0.18, 0.56].forEach((hz, hi) => {
        cyl(0.014, 0.014, 0.08, M.silver, 4.13, 1.52, -7.78 + hz, ig, 8, false).rotation.z = Math.PI / 2;
        sph(0.02, M.silver, 4.09, 1.54, -7.78 + hz, ig, 8, false);
        if (hi === 0 || hi === 2) {
          // Hanging student backpack on hook!
          const bpCol = hi === 0 ? 0xf59e0b : 0x2563eb;
          bvBox(0.14, 0.34, 0.26, std(bpCol, { roughness: 0.76 }), 4.08, 1.28, -7.78 + hz, ig, 0.025, 2);
          bvBox(0.05, 0.14, 0.20, M.slateDark, 4.00, 1.22, -7.78 + hz, ig, 0.012, 1);
        }
      });
      // Slatted oak bench below hooks (seat height 0.45 m, tucked cleanly against wall X = 3.96)
      const bnG = RC.createPivot(3.96, FLOOR_Y + 0.03, -7.78, ig);
      RC.addContactShadow(bnG, 0.55, 1.65, 0.34, 0.01);
      [-0.62, 0.62].forEach(bz => bvBox(0.38, 0.42, 0.06, M.darkMetal, 0, 0.21, bz, bnG, 0.01, 1));
      [-0.12, 0, 0.12].forEach(bx => bvBox(0.09, 0.04, 1.52, jambWoodMat, bx, 0.43, 0, bnG, 0.008, 1));
    }
  }

  function setVestibuleOpen(k) {
    const c = Math.max(0, Math.min(1, k));
    vestibuleDoors.forEach(vp => {
      // Swing inward (-Z into corridor!) by 82 degrees
      vp.rotation.y = vp.userData.side * c * 1.43;
    });
  }
  setVestibuleOpen(0.25); // slightly ajar by default; opens wide (1.0) on indoor entry!

  /* ---------------- 3. Room 101 — ROBOTICS LAB (Робототехника: X = -6.46..+0.02, Z = -11.26..-3.94) ---------------- */
  const roboticsFX = (() => {
    const rg = new THREE.Group();
    rg.position.set(-3.22, FLOOR_Y, -7.60); // room center (-3.22, -7.60), size 6.48 × 7.32
    ig.add(rg);

    // Warm oak/maple laboratory floor + perimeter skirting + 2 ceiling LED luminaires
    const rf = box(6.46, 0.05, 7.30, M.woodLight, 0, 0, 0, rg, false);
    rf.receiveShadow = true;
    box(6.44, 0.09, 7.28, M.white, 0, CEIL_Y, 0, rg, false);
    [[-6.42, 0, 0.05, 7.24], [0, -3.60, 6.44, 0.05], [0, 3.60, 6.44, 0.05]].forEach(([sx, sz, sw, sd]) => {
      if (sx < -6) box(sw, 0.13, sd, skirtMat, -3.20, 0.09, 0, rg, false);
      else box(sw, 0.13, sd, skirtMat, sx, 0.09, sz, rg, false);
    });
    [-1.65, 1.65].forEach(lz => {
      bvBox(2.35, 0.06, 0.38, alumFrameMat, -0.15, CEIL_Y - 0.05, lz, rg, 0.01, 1, false);
      box(2.20, 0.025, 0.28, ceilingLedMat, -0.15, CEIL_Y - 0.07, lz, rg, false);
    });

    // West Wall Whiteboard & Sensor-to-Actuator Diagram (X = -3.18 local -> world -6.40!)
    const wbTex = canvasTex(768, 384, (g, w, h) => {
      g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1e3a8a'; g.fillRect(0, 0, w, 58);
      g.fillStyle = '#ffffff'; g.font = '800 28px "Unbounded", Arial'; g.textAlign = 'center';
      g.fillText('101 · РОБОТОТЕХНИКА ЗЕРТХАНАСЫ', w / 2, 38);
      // Sensor -> Controller -> Servo Arm block diagram
      const boxes = [
        [36, 110, 195, 130, '#dbeafe', '#2563eb', '1. HC-SR04', 'Қашықтық < 8 см'],
        [286, 110, 195, 130, '#dcfce7', '#16a34a', '2. Arduino Mega', 'PWM D5..D9 есептеу'],
        [536, 110, 195, 130, '#fef3c7', '#d97706', '3. 4-DOF Робот-қол', 'Ұстау → Сұрыптау'],
      ];
      boxes.forEach(([bx, by, bw, bh, bg, br, t1, t2], bi) => {
        g.fillStyle = bg; g.fillRect(bx, by, bw, bh);
        g.strokeStyle = br; g.lineWidth = 4; g.strokeRect(bx, by, bw, bh);
        g.fillStyle = '#0f172a'; g.font = '800 21px "Golos Text", Arial';
        g.fillText(t1, bx + bw / 2, by + 52);
        g.fillStyle = '#334155'; g.font = '600 18px "JetBrains Mono", monospace';
        g.fillText(t2, bx + bw / 2, by + 92);
        if (bi < 2) {
          g.strokeStyle = '#1e40af'; g.lineWidth = 5;
          g.beginPath(); g.moveTo(bx + bw + 8, by + bh / 2); g.lineTo(bx + bw + 46, by + bh / 2); g.stroke();
        }
      });
      g.fillStyle = '#475569'; g.font = '700 20px "JetBrains Mono", monospace';
      g.fillText('servo_gripper.write(35)  →  servo_turret.write(78)  →  ТАПСЫРМА ОРЫНДАЛДЫ ✓', w / 2, 316);
    });
    bvBox(0.06, 1.38, 2.66, alumFrameMat, -3.16, 2.02, 0, rg, 0.012, 1);
    const wbM = mesh(G('p6_roboWB', () => new THREE.PlaneGeometry(2.54, 1.26)), basic(0xffffff, { map: wbTex }), -3.125, 2.02, 0, rg, false);
    wbM.rotation.y = Math.PI / 2;
    bvBox(0.10, 0.04, 2.66, alumFrameMat, -3.09, 1.32, 0, rg, 0.008, 1, false); // marker tray

    // Helper: Joined Modular T-Slot Robotics Workbench (joined frame legs, crossbars, maple top, ESD mat & cable channel!)
    function makeJoinedBench(bx, bz, bw, bd) {
      const bg = RC.createPivot(bx, 0.025, bz, rg);
      RC.addContactShadow(bg, bw + 0.25, bd + 0.25, 0.36, 0.01);
      const legH = 0.76;
      const lx = bw / 2 - 0.08, lz = bd / 2 - 0.08;
      // 4 Joined Aluminum T-Slot Posts + Lower H-Frame Crossbars + Levelling Feet
      [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([px, pz]) => {
        bvBox(0.055, legH, 0.055, alumFrameMat, px, legH / 2, pz, bg, 0.008, 1);
        cyl(0.036, 0.040, 0.024, M.black, px, 0.012, pz, bg, 12, false);
      });
      [-lz, lz].forEach(pz => bvBox(bw - 0.16, 0.045, 0.045, alumFrameMat, 0, 0.22, pz, bg, 0.006, 1));
      [-lx, lx].forEach(px => bvBox(0.045, 0.045, bd - 0.16, alumFrameMat, px, 0.22, 0, bg, 0.006, 1));
      bvBox(bw - 0.16, 0.045, 0.045, alumFrameMat, 0, legH - 0.04, 0, bg, 0.006, 1);
      // Heavy Beveled Maple Top (top surface at y = 0.81 m!) + ESD Anti-Static Mat + Slotted Cable Channel!
      bvBox(bw, 0.055, bd, labMapleMat, 0, legH + 0.025, 0, bg, 0.012, 2);
      bvBox(bw * 0.82, 0.010, bd * 0.72, esdMatGreen, 0, legH + 0.056, 0.04, bg, 0.004, 1, false);
      bvBox(bw - 0.12, 0.055, 0.095, cableTrayMat, 0, legH + 0.08, -bd / 2 + 0.08, bg, 0.008, 1);
      return bg;
    }

    // A) Central Hero Demonstration Bench (X = -0.15 local -> world -3.37, Z = 0 -> world -7.60!)
    const mainBench = makeJoinedBench(-0.22, 0.0, 2.45, 1.28);
    const TOP_Y = 0.815;

    // 1. High-Detail Arduino Mega 2560 Demo Board + Breadboard + Digital Bench Power Supply
    const benchMega = HW.makeArduinoBoard({ variant: 'mega', scale: 0.32 });
    benchMega.position.set(-0.78, TOP_Y + 0.015, 0.12);
    mainBench.add(benchMega);
    const megaLed = { material: benchMega.userData.lLedMat };
    // White Solderless Breadboard beside Arduino
    bvBox(0.26, 0.018, 0.18, M.white, -0.78, TOP_Y + 0.012, -0.16, mainBench, 0.004, 1);
    // Digital Lab DC Power Supply (5.0V · 1.8A)
    bvBox(0.28, 0.22, 0.26, M.slateDark, -0.96, TOP_Y + 0.11, -0.38, mainBench, 0.012, 1);
    const psuTex = textPlane([{ t: '5.0V · 1.8A', c: '#4ade80' }], 0.22, 0.08, { bg: '#09131e', w: 256, h: 96, font: '700 38px "JetBrains Mono", monospace' });
    psuTex.position.set(-0.96, TOP_Y + 0.14, -0.248);
    mainBench.add(psuTex);

    // 2. High-Detail HC-SR04 Ultrasonic Sensor Rig + Pickup Pad + Payload Cube!
    const sensX = -0.36, sensZ = 0.08, padZ = 0.34;
    const benchHcsr = HW.makeHCSR04({ scale: 0.24, withHeader: false });
    benchHcsr.position.set(sensX, TOP_Y + 0.072, sensZ);
    mainBench.add(benchHcsr);
    const hcsrLed = { material: benchHcsr.userData.ledMat };
    // Yellow Sensor Pickup Target Pad
    bvBox(0.20, 0.014, 0.20, M.yellow, sensX, TOP_Y + 0.012, padZ, mainBench, 0.004, 1);

    // Sorting Receiver Tray at (+0.58, TOP_Y, +0.26)
    const trayX = 0.58, trayZ = 0.26;
    bvBox(0.30, 0.024, 0.26, std(0x1e40af, { roughness: 0.45 }), trayX, TOP_Y + 0.014, trayZ, mainBench, 0.006, 1);
    [-0.14, 0.14].forEach(dx => bvBox(0.024, 0.065, 0.26, std(0x2563eb, { roughness: 0.45 }), trayX + dx, TOP_Y + 0.042, trayZ, mainBench, 0.004, 1));
    [-0.12, 0.12].forEach(dz => bvBox(0.30, 0.065, 0.024, std(0x2563eb, { roughness: 0.45 }), trayX, TOP_Y + 0.042, trayZ + dz, mainBench, 0.004, 1));

    // Movable Anodized Test Cube (picked up by the 4-DOF arm!)
    const payloadCube = bvBox(0.082, 0.082, 0.082, std(0xf97316, { roughness: 0.30, metalness: 0.25 }), sensX, TOP_Y + 0.060, padZ, mainBench, 0.012, 2);

    // 3. Organized Jumper & Servo Cable Routing from Arduino -> Wiring Channel -> HC-SR04 & Robot Arm Base!
    [
      [0xef4444, [[-0.78, TOP_Y + 0.04, 0.03], [-0.78, TOP_Y + 0.10, -0.52], [0.12, TOP_Y + 0.10, -0.52], [0.12, TOP_Y + 0.05, 0.02]]],
      [0xfacc15, [[-0.72, TOP_Y + 0.04, 0.03], [-0.56, TOP_Y + 0.08, -0.50], [-0.36, TOP_Y + 0.08, -0.20], [-0.36, TOP_Y + 0.05, 0.07]]],
      [0x3b82f6, [[-0.68, TOP_Y + 0.04, 0.21], [-0.52, TOP_Y + 0.03, 0.22], [-0.38, TOP_Y + 0.03, 0.09]]],
    ].forEach(([col, pts]) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
      mesh(new THREE.TubeGeometry(curve, 14, 0.007, 6, false), std(col, { roughness: 0.42 }), 0, 0, 0, mainBench, false);
    });

    // 4. Original 4-DOF Articulated Educational Robot Arm (at x = +0.12, z = +0.04 on mainBench!)
    const armBase = RC.createPivot(0.12, TOP_Y + 0.01, 0.04, mainBench);
    cyl(0.155, 0.175, 0.055, M.slateDark, 0, 0.028, 0, armBase, 24);
    [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]].forEach(([bx, bz]) => {
      cyl(0.012, 0.012, 0.065, M.silver, bx, 0.032, bz, armBase, 8, false);
    });

    // DOF 1: Waist Turret Yaw Pivot
    const turretPiv = RC.createPivot(0, 0.058, 0, armBase);
    cyl(0.125, 0.135, 0.075, std(0x2563eb, { roughness: 0.32, metalness: 0.35 }), 0, 0.038, 0, turretPiv, 24);
    [-0.065, 0.065].forEach(sx => bvBox(0.028, 0.13, 0.09, alumFrameMat, sx, 0.11, 0, turretPiv, 0.006, 1));

    // DOF 2: Shoulder Pitch Pivot (y = 0.145 inside turretPiv)
    const shoulderPiv = RC.createPivot(0, 0.145, 0, turretPiv);
    cyl(0.042, 0.042, 0.16, M.darkMetal, 0, 0, 0, shoulderPiv, 16).rotation.z = Math.PI / 2;
    cyl(0.028, 0.028, 0.175, M.white, 0, 0, 0, shoulderPiv, 12, false).rotation.z = Math.PI / 2; // servo horn disc!
    const L1 = 0.34;
    [-0.048, 0.048].forEach(sx => bvBox(0.022, L1, 0.052, std(0x3b82f6, { roughness: 0.30, metalness: 0.32 }), sx, L1 / 2, 0, shoulderPiv, 0.005, 1));
    // Braided servo harness along link 1
    const armCable1 = new THREE.CatmullRomCurve3([new THREE.Vector3(0.06, 0.02, -0.03), new THREE.Vector3(0.075, L1 * 0.5, -0.05), new THREE.Vector3(0.055, L1 - 0.02, -0.02)]);
    mesh(new THREE.TubeGeometry(armCable1, 10, 0.008, 6, false), M.black, 0, 0, 0, shoulderPiv, false);

    // DOF 3: Elbow Pitch Pivot (y = L1 = 0.34 inside shoulderPiv)
    const elbowPiv = RC.createPivot(0, L1, 0, shoulderPiv);
    cyl(0.036, 0.036, 0.13, M.darkMetal, 0, 0, 0, elbowPiv, 16).rotation.z = Math.PI / 2;
    const L2 = 0.29;
    bvBox(0.064, L2, 0.048, alumFrameMat, 0, L2 / 2, 0, elbowPiv, 0.008, 1);
    bvBox(0.052, 0.075, 0.068, M.pcbBlue, 0, L2 - 0.04, 0.015, elbowPiv, 0.006, 1); // wrist SG90 servo!

    // DOF 4: Wrist Pitch + Parallel 2-Finger Servo Gripper (y = L2 = 0.29 inside elbowPiv)
    const wristPiv = RC.createPivot(0, L2, 0, elbowPiv);
    bvBox(0.13, 0.032, 0.052, M.slateDark, 0, 0.02, 0, wristPiv, 0.006, 1);
    const gripFingers = [-1, 1].map(s => {
      const fp = RC.createPivot(s * 0.044, 0.036, 0, wristPiv);
      bvBox(0.016, 0.088, 0.034, M.yellow, 0, 0.044, 0, fp, 0.004, 1);
      bvBox(0.022, 0.024, 0.036, M.tire, -s * 0.006, 0.080, 0, fp, 0.003, 1, false); // rubber grip pad
      return fp;
    });
    const gripHoldPoint = RC.createPivot(0, 0.085, 0, wristPiv);

    function setArmPose(yaw, sh, el, wr, gripOpen = 1) {
      turretPiv.rotation.y = yaw;
      shoulderPiv.rotation.x = sh;
      elbowPiv.rotation.x = el;
      wristPiv.rotation.x = wr;
      const dx = lerp(0.032, 0.062, gripOpen);
      gripFingers[0].position.x = -dx;
      gripFingers[1].position.x = dx;
    }
    const REST_POSE = [-0.20, 0.38, 1.32, 1.44, 0.90];
    const PICK_POSE = [-1.012, 1.286, 0.883, 0.973];
    const PLACE_POSE = [1.125, 1.125, 1.240, 0.777];
    // Default ready pose poised cleanly above the ESD workbench!
    setArmPose(...REST_POSE);

    // B) Two Side Electronics Benches + Component Bins Rack + SG90 Rigs + Rover Prototype (under front & rear windows!)
    [-2.45, 2.45].forEach((bz, bi) => {
      const sb = makeJoinedBench(-0.55, bz, 2.55, 0.96);
      // 2-tier Color-Coded Component Bins Rack (Red / Blue / Yellow parts drawers!)
      const rackZ = bi === 0 ? -0.26 : 0.26;
      bvBox(1.12, 0.34, 0.22, M.slateDark, -0.58, TOP_Y + 0.17, rackZ, sb, 0.01, 1);
      const binCols = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          bvBox(0.23, 0.12, 0.20, std(binCols[(r + c) % 4], { roughness: 0.42 }), -0.98 + c * 0.265, TOP_Y + 0.09 + r * 0.15, rackZ + (bi === 0 ? 0.02 : -0.02), sb, 0.008, 1);
        }
      }
      // Wheeled Arduino Rover / Servo Test Kit on the bench
      bvBox(0.34, 0.04, 0.24, M.pcbBlue, 0.52, TOP_Y + 0.06, 0, sb, 0.008, 1);
      [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].forEach(([wx, wz]) => {
        cyl(0.048, 0.048, 0.028, M.tire, 0.52 + wx, TOP_Y + 0.048, wz, sb, 14).rotation.x = Math.PI / 2;
      });
      // Ergonomic Lab Stools tucked beside benches
      [-0.45, 0.55].forEach(sx => {
        const sz = bz + (bi === 0 ? 0.68 : -0.68);
        cyl(0.19, 0.19, 0.055, std(0x1e293b, { roughness: 0.6 }), -0.55 + sx, 0.52, sz, rg, 18);
        cyl(0.032, 0.032, 0.48, M.silver, -0.55 + sx, 0.26, sz, rg, 12);
        cyl(0.22, 0.24, 0.03, M.darkMetal, -0.55 + sx, 0.02, sz, rg, 16);
      });
    });

    // Robotics Instructor & 2 Students!
    const mentor = V.makePerson({ top: 0x1e40af, bottom: 0x1e293b, girl: false, hairStyle: 'parted', glasses: true, role: 'teacher', scale: 0.96 });
    mentor.position.set(-1.55, 0.025, -0.85);
    mentor.rotation.y = 0.68;
    rg.add(mentor);

    const roboSt1 = V.makePerson({ top: 0x0ea5e9, bottom: 0x334155, girl: true, skirt: true, hairStyle: 'pony', scale: 0.90 });
    roboSt1.position.set(-1.10, 0, -1.77);
    roboSt1.rotation.y = Math.PI;
    V.poseSeated(roboSt1, 0.55, 0.025, true);
    rg.add(roboSt1);

    const roboSt2 = V.makePerson({ top: 0xf59e0b, bottom: 0x1e293b, girl: false, hairStyle: 'short', scale: 0.91 });
    roboSt2.position.set(0.0, 0, 1.77);
    roboSt2.rotation.y = 0;
    V.poseSeated(roboSt2, 0.55, 0.025, true);
    rg.add(roboSt2);

    // Measured warm local interior fill light (leaves directional sunlight from the 4 windows crisp & readable!)
    const roboLight = new THREE.PointLight(0xfff6e5, 0.42, 9.5, 1.6);
    roboLight.position.set(-0.2, 3.35, 0);
    if (RC.hardwareProfile && RC.hardwareProfile.gpuClass === 'discrete') rg.add(roboLight);

    return {
      rg, mainBench, armBase, payloadCube, gripHoldPoint, setArmPose, megaLed, hcsrLed,
      mentor, students: [roboSt1, roboSt2], roboLight,
      padLocalPos: new THREE.Vector3(sensX, TOP_Y + 0.060, padZ),
      trayLocalPos: new THREE.Vector3(trayX, TOP_Y + 0.068, trayZ),
      REST_POSE, PICK_POSE, PLACE_POSE,
      demoActive: false,
    };
  })();

  /* ---------------- 4. Room 102 — COMPUTING / PYTHON LAB (Информатика: X = +4.38..+10.86, Z = -7.58..-3.94) ---------------- */
  const computingFX = (() => {
    const cg = new THREE.Group();
    cg.position.set(7.62, FLOOR_Y, -5.76); // width 6.48, depth 3.64
    ig.add(cg);

    const cf = box(6.46, 0.05, 3.62, M.woodLight, 0, 0, 0, cg, false);
    cf.receiveShadow = true;
    box(6.44, 0.09, 3.60, M.white, 0, CEIL_Y, 0, cg, false);
    [-1.4, 1.4].forEach(lx => {
      bvBox(1.85, 0.06, 0.36, alumFrameMat, lx, CEIL_Y - 0.05, 0, cg, 0.01, 1, false);
      box(1.72, 0.025, 0.26, ceilingLedMat, lx, CEIL_Y - 0.07, 0, cg, false);
    });

    // Dynamic High-Contrast Python Monitor Textures (4 workstations + 1 large instructor display!)
    const monitorScreens = [];
    function createMonitorTex(idx) {
      const tex = canvasTex(512, 320, () => {});
      monitorScreens.push({ tex, idx });
      return tex;
    }

    function drawComputingScreens(mode = 0) {
      monitorScreens.forEach(({ tex, idx }) => {
        const g = tex.ctx2d, w = 512, h = 320;
        g.fillStyle = '#0b1320'; g.fillRect(0, 0, w, h);
        // Top VS Code / Python IDE title bar
        g.fillStyle = '#17253a'; g.fillRect(0, 0, w, 36);
        ['#ef4444', '#f59e0b', '#22c55e'].forEach((c, ci) => {
          g.fillStyle = c; g.beginPath(); g.arc(18 + ci * 16, 18, 5, 0, TAU); g.fill();
        });
        g.fillStyle = '#e2e8f0'; g.font = '700 17px "JetBrains Mono", monospace'; g.textAlign = 'left';
        const titles = ['schoolmind_hub.py — Python 3.11', 'yolo_clip_gate.py — YOLOv8', 'serial_monitor.py — COM3 115200', 'classroom_iot.py — Телеметрия', 'PYTHON САБАҒЫ · ТІКЕЛЕЙ ДЕМО'];
        g.fillText(titles[idx % titles.length], 72, 23);

        // Code pane (upper) + Live Terminal output (lower)
        g.fillStyle = '#93c5fd'; g.font = '600 16px "JetBrains Mono", monospace';
        const lines = idx === 4
          ? [
              'from ultralytics import YOLO',
              'model = YOLO("yolov8n.pt")  # Көлік & автобус',
              'if brand in REGISTERED and free_spots > 0:',
              '    send_cmd("BARRIER:OPEN")  # SG90 → 0°',
              '    ayu_speak("brand_ok", "Қош келдіңіз!")',
            ]
          : [
              'def check_school_sensors(data):',
              '    if data["co2"] > 1000: send("WIN_OPEN")',
              '    if data["soil"] < 30:  send("PUMP_ON")',
              '    if data["rfid"] in DB: send("TURN_OPEN")',
              '    return {"status": "ONLINE", "zones": 5}',
            ];
        lines.forEach((ln, li) => {
          g.fillStyle = li === (mode % 5) ? '#fde047' : (li === 0 ? '#c084fc' : '#bae6fd');
          g.fillText(ln, 18, 68 + li * 27);
        });

        // Terminal output bar at bottom (high legibility from default interior angle!)
        g.fillStyle = '#062016'; g.fillRect(12, 206, w - 24, 100);
        g.strokeStyle = mode > 0 ? '#22c55e' : '#38bdf8'; g.lineWidth = 3; g.strokeRect(12, 206, w - 24, 100);
        g.fillStyle = '#4ade80'; g.font = '800 19px "JetBrains Mono", monospace';
        const statusRow = mode === 0
          ? '>>> python schoolmind_hub.py --live'
          : mode === 1
          ? '[YOLOv8] Toyota 91% ✓ → BARRIER:OPEN'
          : '[SERIAL] 5 аймақ ОНЛАЙН · CO2=460 · P1/P2 ✓';
        g.fillText(statusRow, 24, 244);
        g.fillStyle = '#f8fafc'; g.font = '700 18px "Golos Text", Arial';
        g.fillText(mode > 0 ? '✓ Барлық датчиктер синхрондалды (0 қате)' : 'Дайын · Іске қосу үшін «Python демо» басыңыз', 24, 282);
        tex.needsUpdate = true;
      });
    }

    // Wall Large Interactive Python Teaching Screen on North Partition Wall (Z = -1.72 local -> world -7.48, facing +Z/front-left!)
    // Placed on East-Interior / North partition so entering through X = +4.30 (local X = -3.32) sees ALL screens clearly!
    {
      const bigTex = createMonitorTex(4);
      bvBox(1.92, 1.12, 0.06, M.black, 0.55, 2.12, -1.72, cg, 0.015, 2);
      mesh(G('p6_bigPyScr', () => new THREE.PlaneGeometry(1.80, 1.00)), basic(0xffffff, { map: bigTex }), 0.55, 2.12, -1.685, cg, false);
      const gl = mesh(G('p6_bigPyGl', () => new THREE.PlaneGeometry(1.80, 1.00)), screenGlassReflect, 0.55, 2.12, -1.680, cg, false);
      gl.renderOrder = 2;
    }

    // Helper: Ergonomic Computer Desk + Slim Monitor + Stand + Keyboard + Mouse + Mini-PC + Cable Routing + Task Chair!
    // Desks face -X (toward doorway/instructor!) so entering from X = -3.32 sees the front of all 4 glowing screens at eye level!
    const deskCoords = [
      [-0.45, -0.78, true],
      [-0.45,  0.72, false],
      [ 1.55, -0.78, true],
      [ 1.55,  0.72, false],
    ];
    const compStudents = [];
    deskCoords.forEach(([dx, dz, occupied], idx) => {
      const ws = RC.createPivot(dx, 0.025, dz, cg);
      RC.addContactShadow(ws, 1.05, 1.32, 0.34, 0.01);
      const dH = 0.74, dW = 0.76, dD = 1.18;

      // Steel C-frame desk legs + rear (+X) modesty panel + beveled light-oak desktop + rear (+X) cable tray & grommet!
      [-0.52, 0.52].forEach(lz => {
        bvBox(0.045, dH, 0.055, M.darkMetal, 0.24, dH / 2, lz, ws, 0.006, 1);
        bvBox(0.58, 0.04, 0.055, M.darkMetal, 0, 0.02, lz, ws, 0.006, 1);
      });
      box(0.025, 0.34, dD - 0.12, M.slate, 0.26, dH - 0.20, 0, ws);
      bvBox(dW, 0.042, dD, labMapleMat, 0, dH, 0, ws, 0.010, 2);
      // Under-desk cable management basket + circular desk grommet on the REAR (+X) side behind the monitor!
      bvBox(0.14, 0.06, dD - 0.24, cableTrayMat, 0.22, dH - 0.06, 0, ws, 0.006, 1);
      cyl(0.032, 0.032, 0.046, M.black, 0.24, dH + 0.003, -0.18, ws, 12, false);

      const monG = RC.createPivot(0.04, dH + 0.02, -0.04, ws);
      monG.rotation.y = -Math.PI / 2 + 0.36;

      // Weighted die-cast monitor base + VESA neck + slim 28mm LCD panel
      bvBox(0.22, 0.016, 0.18, M.darkMetal, 0, 0.008, 0, monG, 0.005, 1);
      bvBox(0.048, 0.18, 0.036, alumFrameMat, 0, 0.095, -0.04, monG, 0.005, 1);
      bvBox(0.60, 0.37, 0.028, M.black, 0, 0.285, 0, monG, 0.008, 2);
      const mTex = createMonitorTex(idx);
      mesh(G(`p6_mScr_${idx}`, () => new THREE.PlaneGeometry(0.56, 0.33)), basic(0xffffff, { map: mTex }), 0, 0.285, 0.016, monG, false);
      // Selective glossy room-reflection glass layer over screen!
      const mGl = mesh(G(`p6_mGl_${idx}`, () => new THREE.PlaneGeometry(0.56, 0.33)), screenGlassReflect, 0, 0.285, 0.019, monG, false);
      mGl.renderOrder = 2;

      // Routed power/DP cable curving from REAR (+X) of monitor down into rear grommet & cable tray!
      const cPts = [
        new THREE.Vector3(0.09, dH + 0.22, -0.06),
        new THREE.Vector3(0.22, dH + 0.11, -0.14),
        new THREE.Vector3(0.24, dH + 0.01, -0.18),
      ];
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cPts), 10, 0.008, 6, false), M.black, 0, 0, 0, ws, false);

      // Compact Mini-Tower PC tucked cleanly under rear (+X) corner with power LED
      bvBox(0.18, 0.34, 0.32, M.slateDark, 0.18, 0.19, -0.34, ws, 0.010, 1);
      sph(0.010, basic(0x38bdf8), 0.085, 0.29, -0.34, ws, 8, false);

      // Sculpted Mechanical Keyboard + Mousepad + Optical Mouse in front (-X) of monitor!
      const kbG = RC.createPivot(-0.14, dH + 0.022, 0.04, ws);
      kbG.rotation.y = -Math.PI / 2 + 0.36;
      bvBox(0.38, 0.016, 0.14, M.darkMetal, 0, 0.008, 0.18, kbG, 0.004, 1);
      for (let kr = 0; kr < 4; kr++) {
        box(0.34, 0.006, 0.020, M.white, 0, 0.018, 0.13 + kr * 0.028, kbG, false);
      }
      // Mousepad & sculpted mouse
      box(0.20, 0.004, 0.18, M.slateDark, 0.30, 0.003, 0.18, kbG, false);
      const ms = sph(0.032, M.black, 0.30, 0.014, 0.18, kbG, 12);
      ms.scale.set(0.85, 0.55, 1.35);

      // Ergonomic Office/School Task Chair (exact 0.46m seat height, 5-star caster base, tucked cleanly with 0.24m gap!)
      const chX = occupied ? -0.68 : -0.54;
      const chZ = 0.22;
      const chG = RC.createPivot(chX, 0, chZ, ws);
      chG.rotation.y = Math.PI / 2 - 0.36; // faces the monitor!
      cyl(0.028, 0.032, 0.38, M.darkMetal, 0, 0.22, 0, chG, 12);
      for (let leg = 0; leg < 5; leg++) {
        const a = (leg * TAU) / 5;
        const bar = box(0.032, 0.026, 0.26, M.darkMetal, Math.sin(a) * 0.12, 0.04, Math.cos(a) * 0.12, chG);
        bar.rotation.y = a;
        sph(0.022, M.black, Math.sin(a) * 0.23, 0.022, Math.cos(a) * 0.23, chG, 8, false);
      }
      bvBox(0.44, 0.055, 0.44, std(0x2563eb, { roughness: 0.65 }), 0, 0.435, 0, chG, 0.015, 2);
      bvBox(0.42, 0.40, 0.05, std(0x1d4ed8, { roughness: 0.65 }), 0, 0.68, -0.20, chG, 0.015, 2);

      if (occupied) {
        const st = V.makePerson({
          top: idx === 0 ? 0x10b981 : 0xec4899,
          bottom: 0x1e293b,
          girl: idx === 2,
          hairStyle: idx === 2 ? 'bun' : 'short',
          scale: 0.89,
        });
        st.position.set(dx + chX, 0, dz + chZ);
        st.rotation.y = Math.PI / 2 - 0.36;
        V.poseSeated(st, 0.48, 0.025, true);
        cg.add(st);
        compStudents.push(st);
      }
    });

    // Computing Teacher standing near the large Python display
    const compTeacher = V.makePerson({ top: 0x3b82f6, bottom: 0x1e293b, girl: false, hairStyle: 'parted', glasses: true, role: 'teacher', scale: 0.96 });
    compTeacher.position.set(-1.55, 0.025, -1.18);
    compTeacher.rotation.y = 0.42;
    cg.add(compTeacher);

    drawComputingScreens(0);

    const compLight = new THREE.PointLight(0xf5f9ff, 0.38, 8.5, 1.6);
    compLight.position.set(0.2, 3.35, 0);
    if (RC.hardwareProfile && RC.hardwareProfile.gpuClass === 'discrete') cg.add(compLight);

    return { cg, drawComputingScreens, compTeacher, students: compStudents, compLight, mode: 0 };
  })();

  /* ---------------- 5. Room 103 — SCIENCE & BIO-TECH LAB (Жаратылыстану: X = +4.38..+10.86, Z = -11.26..-7.74) ---------------- */
  const scienceFX = (() => {
    const sg = new THREE.Group();
    sg.position.set(7.62, FLOOR_Y, -9.50); // width 6.48, depth 3.52
    ig.add(sg);

    const sf = box(6.46, 0.05, 3.50, sciFloorMat, 0, 0, 0, sg, false);
    sf.receiveShadow = true;
    box(6.44, 0.09, 3.48, M.white, 0, CEIL_Y, 0, sg, false);
    [-1.4, 1.4].forEach(lx => {
      bvBox(1.85, 0.06, 0.36, alumFrameMat, lx, CEIL_Y - 0.05, 0, sg, 0.01, 1, false);
      box(1.72, 0.025, 0.26, ceilingLedMat, lx, CEIL_Y - 0.07, 0, sg, false);
    });

    const LAB_TOP = 0.86;

    // A) Main Epoxy-Resin Science Workbench (X = +0.55 local -> world +8.17, Z = -0.25 local -> world -9.75!)
    {
      const wb = RC.createPivot(0.55, 0.025, -0.22, sg);
      RC.addContactShadow(wb, 3.35, 1.32, 0.38, 0.01);
      // Lower white steel cabinet pedestals + central knee space + black chemical-resistant epoxy slab!
      bvBox(0.92, LAB_TOP - 0.06, 1.06, M.white, -1.06, (LAB_TOP - 0.06) / 2, 0, wb, 0.012, 1);
      bvBox(0.92, LAB_TOP - 0.06, 1.06, M.white,  1.06, (LAB_TOP - 0.06) / 2, 0, wb, 0.012, 1);
      [-1.06, 1.06].forEach(cx => {
        [0.24, 0.56].forEach(dy => bvBox(0.78, 0.24, 0.03, std(0xdbe4ee, { roughness: 0.5 }), cx, dy, 0.54, wb, 0.005, 1, false));
      });
      bvBox(3.20, 0.065, 1.18, epoxyBenchMat, 0, LAB_TOP - 0.02, 0, wb, 0.012, 2);

      // Stainless Lab Sink Basin + Chrome Gooseneck Faucet on right end (+1.18, 0.0)
      bvBox(0.48, 0.03, 0.42, M.silver, 1.18, LAB_TOP + 0.018, -0.10, wb, 0.008, 1);
      box(0.38, 0.02, 0.32, M.darkMetal, 1.18, LAB_TOP + 0.026, -0.10, wb, false);
      const fCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.18, LAB_TOP + 0.03, -0.34),
        new THREE.Vector3(1.18, LAB_TOP + 0.34, -0.32),
        new THREE.Vector3(1.26, LAB_TOP + 0.38, -0.18),
        new THREE.Vector3(1.22, LAB_TOP + 0.26, -0.12),
      ]);
      mesh(new THREE.TubeGeometry(fCurve, 14, 0.014, 8, false), M.silver, 0, 0, 0, wb, false);
    }

    // B) Plant Propagation Trays (2 trays × 6 cells) + Controllable Suspended Full-Spectrum Grow Light!
    const seedlingGroups = [];
    [-0.42, 0.24].forEach((tx, ti) => {
      const trayX = 0.55 + tx, trayZ = -0.20;
      // Molded dark propagation tray + moist organic soil bed
      bvBox(0.56, 0.075, 0.42, M.slateDark, trayX, LAB_TOP + 0.055, trayZ, sg, 0.008, 1);
      box(0.50, 0.055, 0.36, M.soilWet, trayX, LAB_TOP + 0.068, trayZ, sg, false);
      // 6 Seedlings per tray with distinct stems & 3 angled green cotyledon/true leaves!
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const sx = trayX - 0.16 + c * 0.16;
          const sz = trayZ - 0.085 + r * 0.17;
          const pl = RC.createPivot(sx, LAB_TOP + 0.095, sz, sg);
          cyl(0.006, 0.008, 0.095, M.greenDark, 0, 0.048, 0, pl, 6, false);
          for (let li = 0; li < 3; li++) {
            const la = (li * TAU) / 3 + (ti + c) * 0.4;
            const lf = sph(0.032, li === 0 ? M.green : M.greenDark, Math.cos(la) * 0.026, 0.092 + (li % 2) * 0.015, Math.sin(la) * 0.026, pl, 8, false);
            lf.scale.set(1.25, 0.28, 0.72);
            lf.rotation.y = -la;
            lf.rotation.z = 0.28;
          }
          seedlingGroups.push(pl);
        }
      }
      // Soil Moisture Sensor Fork inserted into Tray 0!
      if (ti === 0) {
        box(0.045, 0.09, 0.012, M.pcbBlue, trayX - 0.22, LAB_TOP + 0.12, trayZ + 0.12, sg, false);
      }
    });

    // Suspended Controllable Full-Spectrum LED Grow Light Hood ("ФИТОШАМ") above the plant trays!
    const growHoodY = LAB_TOP + 0.78;
    const growX = 0.46, growZ = -0.20;
    [-0.48, 0.48].forEach(wx => {
      cyl(0.005, 0.005, CEIL_Y - growHoodY, M.silver, growX + wx, (CEIL_Y + growHoodY) / 2, growZ, sg, 6, false);
    });
    bvBox(1.22, 0.065, 0.34, alumFrameMat, growX, growHoodY, growZ, sg, 0.012, 2);
    const growEmitterMat = std(0xff66cc, { emissive: 0xd946ef, emissiveIntensity: 1.45, roughness: 0.18, unique: true });
    box(1.12, 0.022, 0.26, growEmitterMat, growX, growHoodY - 0.032, growZ, sg, false);
    // Real local controllable grow light illuminating seedlings & glassware!
    const growLight = new THREE.PointLight(0xe879f9, 0.85, 3.6, 1.8);
    growLight.position.set(growX, growHoodY - 0.08, growZ);
    sg.add(growLight);

    // Digital Grow-Light & Moisture Lesson Readout Display on Bench!
    const sciScreenTex = canvasTex(384, 192, () => {});
    bvBox(0.42, 0.25, 0.08, M.slateDark, -0.32, LAB_TOP + 0.145, -0.58, sg, 0.01, 1);
    mesh(G('p6_sciDisp', () => new THREE.PlaneGeometry(0.38, 0.20)), basic(0xffffff, { map: sciScreenTex }), -0.32, LAB_TOP + 0.145, -0.536, sg, false);

    function drawScienceDisplay(stateKey) {
      const g = sciScreenTex.ctx2d, w = 384, h = 192;
      const cfg = stateKey === 'phyto'
        ? { col: '#e879f9', title: 'ФИТО-СПЕКТР: 660+450 нм', lux: '1180 лк', growth: 'Белсенді фотосинтез ↑' }
        : stateKey === 'day'
        ? { col: '#fde047', title: 'КҮНДІЗГІ СПЕКТР: 4000K', lux: '760 лк', growth: 'Қалыпты өсу режимі' }
        : { col: '#64748b', title: 'ФИТОШАМ: ӨШІРУЛІ', lux: '310 лк', growth: 'Тек табиғи терезе жарығы' };
      g.fillStyle = '#09131f'; g.fillRect(0, 0, w, h);
      g.strokeStyle = cfg.col; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = cfg.col; g.font = '800 22px "Golos Text", Arial'; g.textAlign = 'center';
      g.fillText(cfg.title, w / 2, 44);
      g.fillStyle = '#f8fafc'; g.font = '800 36px "JetBrains Mono", monospace';
      g.fillText(`${cfg.lux} · 58%`, w / 2, 106);
      g.fillStyle = '#cbd5e1'; g.font = '600 20px "Golos Text", Arial';
      g.fillText(cfg.growth, w / 2, 156);
      sciScreenTex.needsUpdate = true;
    }

    function setGrowLightState(mode) {
      // mode: 'phyto' | 'day' | 'off'
      if (mode === 'phyto') {
        growEmitterMat.color.setHex(0xff77dd);
        growEmitterMat.emissive.setHex(0xd946ef);
        growEmitterMat.emissiveIntensity = 1.65;
        growLight.color.setHex(0xe879f9);
        growLight.intensity = 0.95;
        seedlingGroups.forEach(p => p.scale.set(1.08, 1.18, 1.08));
      } else if (mode === 'day') {
        growEmitterMat.color.setHex(0xfffbeb);
        growEmitterMat.emissive.setHex(0xfde68a);
        growEmitterMat.emissiveIntensity = 1.35;
        growLight.color.setHex(0xfff1c2);
        growLight.intensity = 0.72;
        seedlingGroups.forEach(p => p.scale.set(1.02, 1.06, 1.02));
      } else {
        growEmitterMat.color.setHex(0x475569);
        growEmitterMat.emissive.setHex(0x000000);
        growEmitterMat.emissiveIntensity = 0.0;
        growLight.intensity = 0.0;
        seedlingGroups.forEach(p => p.scale.set(1.0, 1.0, 1.0));
      }
      drawScienceDisplay(mode);
    }
    setGrowLightState('phyto');

    // C) Coherent Borosilicate Glassware with Separate Tinted Liquid Volumes & Meniscus!
    function addBeaker(bx, bz, r, h, liqFrac, liqHex) {
      const bg = RC.createPivot(bx, LAB_TOP + 0.015, bz, sg);
      // Outer open-top borosilicate glass cylinder + bottom disc + rolled lip torus (renderOrder = 3)
      const outer = mesh(G(`p6_bkr_${r}_${h}`, () => new THREE.CylinderGeometry(r, r, h, 20, 1, true)), borosilicateGlass, 0, h / 2, 0, bg, false);
      outer.renderOrder = 3;
      const base = cyl(r, r, 0.008, borosilicateGlass, 0, 0.004, 0, bg, 20, false);
      base.renderOrder = 3;
      const lip = mesh(G(`p6_lip_${r}`, () => new THREE.TorusGeometry(r, 0.005, 8, 20)), borosilicateGlass, 0, h, 0, bg, false);
      lip.rotation.x = Math.PI / 2;
      lip.renderOrder = 3;
      // Separate Inner Tinted Liquid Volume (inset by 4mm so zero z-fighting with glass wall!) + Meniscus Highlight!
      if (liqFrac > 0.05) {
        const lh = h * liqFrac;
        const liqMat = std(liqHex, { roughness: 0.12, metalness: 0.02, transparent: true, opacity: 0.82, depthWrite: true, unique: true });
        cyl(r - 0.005, r - 0.005, lh, liqMat, 0, 0.008 + lh / 2, 0, bg, 18, false).renderOrder = 2;
        const menMat = basic(liqHex, { transparent: true, opacity: 0.92 });
        cyl(r - 0.005, r - 0.005, 0.003, menMat, 0, 0.008 + lh, 0, bg, 18, false).renderOrder = 2;
      }
    }

    function addErlenmeyerFlask(fx, fz, rBot, hCone, liqFrac, liqHex) {
      const fg = RC.createPivot(fx, LAB_TOP + 0.015, fz, sg);
      // Conical borosilicate body + cylindrical neck + rolled lip
      const cone = mesh(G(`p6_flk_${rBot}_${hCone}`, () => new THREE.CylinderGeometry(0.024, rBot, hCone, 22, 1, true)), borosilicateGlass, 0, hCone / 2, 0, fg, false);
      cone.renderOrder = 3;
      const neck = mesh(G('p6_flkNeck', () => new THREE.CylinderGeometry(0.024, 0.024, 0.065, 18, 1, true)), borosilicateGlass, 0, hCone + 0.032, 0, fg, false);
      neck.renderOrder = 3;
      const lip = mesh(G('p6_flkLip', () => new THREE.TorusGeometry(0.026, 0.005, 8, 18)), borosilicateGlass, 0, hCone + 0.065, 0, fg, false);
      lip.rotation.x = Math.PI / 2;
      lip.renderOrder = 3;
      // Separate inner conical liquid volume (inset by 5mm!)
      const lh = hCone * liqFrac;
      const rTopLiq = lerp(rBot - 0.006, 0.020, liqFrac);
      const liqMat = std(liqHex, { roughness: 0.10, transparent: true, opacity: 0.84, depthWrite: true, unique: true });
      cyl(rTopLiq, rBot - 0.006, lh, liqMat, 0, 0.007 + lh / 2, 0, fg, 20, false).renderOrder = 2;
    }

    // Place Glassware Array on the right-center of the epoxy workbench (clearly visible in close-up & room view!)
    addErlenmeyerFlask(1.08, 0.18, 0.072, 0.15, 0.58, 0x0ea5e9);  // Copper sulfate cyan-blue
    addErlenmeyerFlask(1.28, 0.22, 0.064, 0.13, 0.65, 0x10b981);  // Chlorophyll emerald-green
    addBeaker(0.86, 0.22, 0.052, 0.13, 0.62, 0xf59e0b);           // Amber nutrient solution
    addBeaker(0.98, -0.02, 0.044, 0.11, 0.48, 0xec4899);          // Pink pH indicator
    addBeaker(1.42, 0.14, 0.048, 0.12, 0.70, 0x38bdf8);           // Distilled H2O

    // Test-Tube Rack with 4 Borosilicate Tubes + Separate Colored Liquids!
    {
      const rk = RC.createPivot(0.68, LAB_TOP + 0.015, 0.26, sg);
      bvBox(0.24, 0.016, 0.07, jambWoodMat, 0, 0.008, 0, rk, 0.003, 1);
      bvBox(0.24, 0.014, 0.07, jambWoodMat, 0, 0.095, 0, rk, 0.003, 1);
      [-0.105, 0.105].forEach(rx => cyl(0.008, 0.008, 0.09, jambWoodMat, rx, 0.05, 0, rk, 8));
      [0xef4444, 0x22c55e, 0x3b82f6, 0xeab308].forEach((tc, ti) => {
        const tx = -0.072 + ti * 0.048;
        cyl(0.013, 0.013, 0.145, borosilicateGlass, tx, 0.082, 0, rk, 12, false).renderOrder = 3;
        cyl(0.0095, 0.0095, 0.075, std(tc, { roughness: 0.12 }), tx, 0.048, 0, rk, 10, false);
      });
    }

    // D) Kazakh-Labeled Reagent & Seed Containers Shelf on South Partition Wall (Z = +1.62 local -> world -7.88!)
    {
      bvBox(2.25, 0.045, 0.30, labMapleMat, 0.55, 1.56, 1.56, sg, 0.008, 1);
      [
        [-0.30, 'H₂O · СУ', '#0ea5e9'],
        [ 0.25, 'NPK · ҚОР', '#16a34a'],
        [ 0.80, 'pH 6.5', '#f59e0b'],
        [ 1.32, 'ТҰҚЫМ', '#8b5cf6'],
      ].forEach(([jx, lbl, col]) => {
        cyl(0.078, 0.078, 0.22, std(0xf8fafc, { roughness: 0.35 }), jx, 1.69, 1.55, sg, 18);
        cyl(0.082, 0.082, 0.038, std(col, { roughness: 0.4 }), jx, 1.81, 1.55, sg, 18);
        const lb = textPlane([{ t: lbl, c: '#0f172a' }], 0.14, 0.08, { bg: '#ffffff', border: col, w: 192, h: 96, font: '800 28px "Golos Text", Arial' });
        lb.position.set(jx, 1.69, 1.468);
        lb.rotation.y = Math.PI; // faces -Z into the science lab!
        sg.add(lb);
      });
    }

    // Science Teacher in crisp white lab coat + 1 Student observing seedlings!
    const sciTeacher = V.makePerson({ top: 0xf8fafc, bottom: 0x1e293b, girl: true, skirt: false, hairStyle: 'bun', glasses: true, role: 'teacher', scale: 0.96 });
    sciTeacher.position.set(-0.92, 0.025, -0.82);
    sciTeacher.rotation.y = 0.72;
    sg.add(sciTeacher);

    const sciStudent = V.makePerson({ top: 0x10b981, bottom: 0x334155, girl: false, hairStyle: 'short', scale: 0.90 });
    sciStudent.position.set(1.72, 0.025, 0.56);
    sciStudent.rotation.y = -Math.PI * 0.68;
    sg.add(sciStudent);

    const sciLight = new THREE.PointLight(0xfff8ec, 0.38, 8.5, 1.6);
    sciLight.position.set(0.2, 3.35, 0);
    if (RC.hardwareProfile && RC.hardwareProfile.gpuClass === 'discrete') sg.add(sciLight);

    return {
      sg, setGrowLightState, seedlingGroups, growLight, sciLight,
      sciTeacher, sciStudent, growMode: 'phyto',
    };
  })();

  // Register 3D anchors for labels & speech bubbles inside rooms
  anchors.corridor = new THREE.Vector3(2.20, GY + 2.55, -7.20);
  anchors.robotics = new THREE.Vector3(-3.35, GY + 2.25, -7.60);
  anchors.computing = new THREE.Vector3(7.80, GY + 2.25, -5.75);
  anchors.science = new THREE.Vector3(7.80, GY + 2.25, -9.50);

  function syncNight(k) {
    ceilingLedMat.emissiveIntensity = 1.05 + k * 0.55;
    roboticsFX.roboLight.intensity = 0.42 + k * 0.45;
    computingFX.compLight.intensity = 0.38 + k * 0.45;
    scienceFX.sciLight.intensity = 0.38 + k * 0.45;
  }

  function stepInterior(t) {
    // Subtle idle life for Robotics, Computing & Science teachers and students!
    V.stepIdleCharacter(roboticsFX.mentor, t, { gesture: true, gazeAmp: 0.18 });
    roboticsFX.students.forEach(s => V.stepIdleCharacter(s, t, { gazeAmp: 0.08 }));
    V.stepIdleCharacter(computingFX.compTeacher, t, { gesture: true, gazeAmp: 0.18 });
    computingFX.students.forEach(s => V.stepIdleCharacter(s, t, { gazeAmp: 0.07 }));
    V.stepIdleCharacter(scienceFX.sciTeacher, t, { gesture: true, gazeAmp: 0.18 });
    V.stepIdleCharacter(scienceFX.sciStudent, t, { gazeAmp: 0.14 });

    // Subtle idle micro-breathing of the 4-DOF robot arm when demo is not actively running
    if (!roboticsFX.demoActive) {
      roboticsFX.setArmPose(-0.20 + Math.sin(t * 0.85) * 0.10, 0.38 + Math.cos(t * 1.1) * 0.03, 1.32, 1.44, 0.90);
      roboticsFX.megaLed.material.color.setHex(Math.sin(t * 5.5) > 0 ? 0x22c55e : 0x0b3b1e);
    }
  }

  return {
    ig,
    setVestibuleOpen,
    vestibuleDoors,
    classroomDoors,
    roboticsFX,
    computingFX,
    scienceFX,
    syncNight,
    stepInterior,
  };
};
