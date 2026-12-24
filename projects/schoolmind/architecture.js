/* SchoolMind — Phase 2 Exterior Architecture, Recessed 4-Pane Windows,
 * Animated Roll-Up Shutter, Entry Vestibule, Sculpted Lamps, Firs, Rooftop Arduino Conduit,
 * and 360° Side/Rear/Cutaway Elevations (Three.js r128)
 */
window.createSchoolArchitecture = function createSchoolArchitecture(ctx) {
  'use strict';

  const {
    THREE, RC, HW, campus, anchors, GY, TAU, rand, lerp,
    G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane,
  } = ctx;

  /* ---------------- 1. Calibrated Phase 2 Architectural Materials ---------------- */
  // Subtle plaster roughness variation map (LinearEncoding!) so facade volumes read naturally
  // without looking dirty or noisy, subordinate to major architectural forms.
  const plasterRoughMap = RC.makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#c8c8c8'; // ~0.78 roughness base
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const v = 186 + ((rand() * 28) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rand() * w, rand() * h, 4 + rand() * 10, 3 + rand() * 6);
    }
    // Restrained horizontal floor-course joint lines slightly rougher
    g.fillStyle = '#dcdcdc';
    [h * 0.33, h * 0.66, h - 2].forEach(y => g.fillRect(0, y, w, 2));
  }, { isData: true, repeat: [3, 3] });

  const facadeWallMat = std(0xd3e5f6, {
    normalMap: RC.MATS.facadePlaster.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: plasterRoughMap,
    roughness: 0.66,
    metalness: 0.0,
    envMap: RC.envTex,
    envMapIntensity: 0.30,
    unique: true,
  });

  const revealWallMat = std(0xc5daee, {
    roughness: 0.80,
    metalness: 0.0,
    envMap: RC.envTex,
    envMapIntensity: 0.16,
    unique: true,
  });

  const quoinMat = std(0xddebf8, {
    roughness: 0.68,
    metalness: 0.02,
    envMap: RC.envTex,
    envMapIntensity: 0.26,
    unique: true,
  });

  const gasketMat = std(0x18202a, { roughness: 0.84, metalness: 0.05 });
  const trackMetalMat = std(0x273240, { roughness: 0.42, metalness: 0.62, envMap: RC.envTex, envMapIntensity: 0.45, unique: true });
  const copingMetalMat = std(0x526d82, { roughness: 0.38, metalness: 0.45, envMap: RC.envTex, envMapIntensity: 0.55, unique: true });
  const sectionCutMat = std(0x3b5266, { roughness: 0.48, metalness: 0.22, envMap: RC.envTex, envMapIntensity: 0.38, unique: true });

  // Acrylic edge-tint material for realistic laser-cut sheet thickness
  const acrylicEdgeMat = std(0x9be2ff, {
    roughness: 0.12, metalness: 0.08, envMap: RC.envTex, envMapIntensity: 1.1,
    transparent: true, opacity: 0.58, depthWrite: false, unique: true,
  });

  // Roof gravel / EPDM membrane texture
  const roofMembraneTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6f7983'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i++) {
      const v = 92 + ((rand() * 38) | 0);
      g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      g.fillRect(rand() * w, rand() * h, 1.6, 1.6);
    }
    // Seam lines across membrane sheets
    g.strokeStyle = 'rgba(45,54,64,0.35)';
    g.lineWidth = 2;
    [64, 128, 192].forEach(y => { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); });
  }, [4, 2]);
  const roofDeckMat = std(0xffffff, { map: roofMembraneTex, roughness: 0.90 });

  // 3 lightly varied dark architectural glazing materials so panes read dark & glassy by day
  const glassVariants = [
    std(0x0f1b28, { roughness: 0.055, metalness: 0.24, envMap: RC.envTex, envMapIntensity: 1.32, unique: true }),
    std(0x132131, { roughness: 0.075, metalness: 0.20, envMap: RC.envTex, envMapIntensity: 1.18, unique: true }),
    std(0x0d1824, { roughness: 0.095, metalness: 0.22, envMap: RC.envTex, envMapIntensity: 1.42, unique: true }),
  ];

  // Plausible selective interior room glow materials (lit at night on occupied rooms only!)
  const interiorLitWalls = [
    std(0xffdfa6, { roughness: 0.65, emissive: 0xffcf7d, emissiveIntensity: 0, unique: true }),
    std(0xffe9be, { roughness: 0.65, emissive: 0xffe0a3, emissiveIntensity: 0, unique: true }),
  ];
  const interiorDarkWall = std(0x141d28, { roughness: 0.90 });
  const blindMat = std(0xdde6ef, { roughness: 0.72 });
  const nightLitPanes = [];

  // Transparent architectural double-glazing for ground-floor windows so real directional sunlight enters rooms!
  const groundWindowGlassMat = std(0x16293b, {
    roughness: 0.06, metalness: 0.16, envMap: RC.envTex, envMapIntensity: 1.18,
    transparent: true, opacity: 0.34, depthWrite: false, unique: true,
  });
  groundWindowGlassMat.userData.baseEnv = 1.18;

  const nightControllableMats = [facadeWallMat, revealWallMat, quoinMat, trackMetalMat, copingMetalMat, sectionCutMat, acrylicEdgeMat, groundWindowGlassMat, ...glassVariants];
  nightControllableMats.forEach(m => { if (m.envMap) m.userData.baseEnv = m.envMapIntensity; });
  [facadeWallMat, revealWallMat, quoinMat, trackMetalMat, copingMetalMat, sectionCutMat, ...glassVariants, ...interiorLitWalls].forEach(m => {
    m.userData.allowCityMerge = true;
  });

  /* ---------------- 2. Stepped Base Exhibition Plinth (Notched for Apron Ramp & Ped Path!) ---------------- */
  {
    // Rear & main core plinth body (Z: -12.3 .. +12.90, full width 36.4)
    bvBox(36.7, 0.12, 25.4, ctx.M.slateDark, 0, 0.06, 0.30, campus, 0.025, 2);
    bvBox(36.4, GY - 0.08, 25.2, ctx.M.slate, 0, (GY - 0.04) / 2 + 0.04, 0.30, campus, 0.035, 2);
    bvBox(36.56, 0.07, 25.36, copingMetalMat, 0, GY - 0.025, 0.30, campus, 0.016, 1, false);

    // Front plinth fascia segmented into 3 clean sections around Ped Ramp (X: -7.0..-3.9) & Vehicle Apron (X: -1.45..+5.85):
    // 1) Left Front Wing: X = -18.20 .. -7.05 (width 11.15, center -12.625), Z = 12.85 .. 13.90
    // 2) Island Pier (Zone 3 front): X = -3.85 .. -1.45 (width 2.40, center -2.65), Z = 12.85 .. 13.90
    // 3) Right Front Wing: X = +5.85 .. +18.20 (width 12.35, center +12.025), Z = 12.85 .. 13.90
    [
      [-12.625, 11.15],
      [-2.65, 2.40],
      [12.025, 12.35],
    ].forEach(([ segX, segW ]) => {
      bvBox(segW + 0.12, 0.12, 1.15, ctx.M.slateDark, segX, 0.06, 13.38, campus, 0.02, 1);
      bvBox(segW, GY - 0.08, 1.05, ctx.M.slate, segX, (GY - 0.04) / 2 + 0.04, 13.38, campus, 0.03, 2);
      bvBox(segW + 0.08, 0.07, 1.10, copingMetalMat, segX, GY - 0.025, 13.38, campus, 0.014, 1, false);
    });

    // Corner protective steel brackets on the exhibition board
    [[-18.2, 13.9], [18.2, 13.9], [-18.2, -12.3], [18.2, -12.3]].forEach(([cx, cz]) => {
      bvBox(0.28, GY - 0.04, 0.28, ctx.M.slateDark, cx, GY * 0.5, cz, campus, 0.02, 1, false);
    });

    // Primary Brushed Aluminum Exhibition Plaque mounted flush on Left Front Plinth Wing (clear of driveway & ped ramp!)
    const makePlaque = (text, pW, pX) => {
      const pH = 0.40, pY = 0.285, pZ = 13.94;
      const tex = canvasTex(1280, 144, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#f5f8fc');
        gr.addColorStop(0.5, '#e9eff6');
        gr.addColorStop(1, '#dde6f0');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#8fa5bc'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
        g.fillStyle = '#132232';
        g.font = '800 50px "Unbounded", "Golos Text", Arial';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 2);
      });
      bvBox(pW, pH, 0.06, ctx.M.silver, pX, pY, pZ, campus, 0.018, 2);
      mesh(G(`plaqueP3_${pX}`, () => new THREE.PlaneGeometry(pW - 0.08, pH - 0.06)), basic(0xffffff, { map: tex }), pX, pY, pZ + 0.033, campus, false);
      [[-pW / 2 + 0.22, pH / 2 - 0.08], [pW / 2 - 0.22, pH / 2 - 0.08], [-pW / 2 + 0.22, -pH / 2 + 0.08], [pW / 2 - 0.22, -pH / 2 + 0.08]].forEach(([dx, dy]) => {
        const bolt = cyl(0.028, 0.028, 0.07, ctx.M.silver, pX + dx, pY + dy, pZ + 0.015, campus, 12, false);
        bolt.rotation.x = Math.PI / 2;
      });
    };
    makePlaque('SchoolMind — болашақ прототип', 10.2, -12.6);
    makePlaque('AI · Arduino · 5 Ақылды Аймақ', 10.6, 12.0);
  }

  /* ---------------- 3. Main 3-Story School Building with Punched Openings ---------------- */
  const BLD = { x0: -6.8, x1: 11.2, z0: -11.6, z1: -3.6, h: 11.4 };
  const bW = BLD.x1 - BLD.x0; // 18.0
  const bD = BLD.z1 - BLD.z0; // 8.0
  const bX = (BLD.x0 + BLD.x1) / 2; // +2.20
  const bZ = (BLD.z0 + BLD.z1) / 2; // -7.60
  const WALL_T = 0.34;

  // Window grid constants (12 front windows aligned in 4 columns × 3 stories)
  const WIN_COLS = [-4.65, -2.05, 6.45, 9.05]; // world X
  const WIN_ROWS = [2.42, 5.52, 8.62];         // local Y above GY
  const WIN_OP_W = 1.62, WIN_OP_H = 1.56;      // clear masonry opening
  const DOOR = { w: 4.30, h: 3.56 };           // clear front shutter aperture
  const REAR_DOOR = { w: 2.24, h: 2.55 };      // clear rear service door aperture

  // Helper: build a punched planar wall with real thickness & rectangular openings (1 single mesh!)
  function makePunchedWallGeo(key, width, height, thickness, holes) {
    return G(key, () => {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(width / 2, height);
      shape.lineTo(-width / 2, height);
      shape.closePath();

      holes.forEach(([hx, hy, hw, hh]) => {
        const p = new THREE.Path();
        // Clockwise hole winding inside CCW outer shape
        p.moveTo(hx - hw / 2, hy - hh / 2);
        p.lineTo(hx - hw / 2, hy + hh / 2);
        p.lineTo(hx + hw / 2, hy + hh / 2);
        p.lineTo(hx + hw / 2, hy - hh / 2);
        p.closePath();
        shape.holes.push(p);
      });

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: false,
        curveSegments: 2,
      });
      // Map world-scale UVs so plaster normal/roughness tiles without stretching!
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        // ExtrudeGeometry puts outer/inner faces on Z=0/depth, jambs along Z
        uv.setXY(i, (px + pz) / 6.0, py / 6.0);
      }
      geo.computeVertexNormals();
      return geo;
    });
  }

  const bldgGroup = new THREE.Group();
  bldgGroup.position.set(0, GY, 0);
  campus.add(bldgGroup);

  // 3A. Front Punched Wall (12 windows + 1 central gate portal!)
  {
    const frontHoles = [];
    WIN_COLS.forEach(wx => {
      WIN_ROWS.forEach(wy => {
        frontHoles.push([wx - bX, wy, WIN_OP_W, WIN_OP_H]);
      });
    });
    // Central entry portal hole from y = 0.01 to DOOR.h
    frontHoles.push([0, DOOR.h / 2 + 0.005, DOOR.w, DOOR.h - 0.01]);

    const fGeo = makePunchedWallGeo('p2_frontWall', bW, BLD.h, WALL_T, frontHoles);
    const fWall = new THREE.Mesh(fGeo, [facadeWallMat, revealWallMat]);
    fWall.position.set(bX, 0, BLD.z1 - WALL_T);
    fWall.castShadow = fWall.receiveShadow = true;
    bldgGroup.add(fWall);
  }

  // 3B. Rear Punched Wall (12 aligned windows + 2 central stairwell windows + 1 rear service door!)
  {
    const rearHoles = [];
    WIN_COLS.forEach(wx => {
      WIN_ROWS.forEach(wy => {
        rearHoles.push([-(wx - bX), wy, WIN_OP_W, WIN_OP_H]);
      });
    });
    // 2 central upper corridor/stairwell windows above rear service door
    [WIN_ROWS[1], WIN_ROWS[2]].forEach(wy => {
      rearHoles.push([0, wy, WIN_OP_W, WIN_OP_H]);
    });
    // Rear double service door hole
    rearHoles.push([0, REAR_DOOR.h / 2 + 0.005, REAR_DOOR.w, REAR_DOOR.h - 0.01]);

    const rGeo = makePunchedWallGeo('p2_rearWall', bW, BLD.h, WALL_T, rearHoles);
    const rWall = new THREE.Mesh(rGeo, [facadeWallMat, revealWallMat]);
    rWall.rotation.y = Math.PI;
    rWall.position.set(bX, 0, BLD.z0 + WALL_T);
    rWall.castShadow = rWall.receiveShadow = true;
    bldgGroup.add(rWall);
  }

  // 3C. Right Side Punched Wall (6 side windows: 2 cols × 3 stories)
  const SIDE_Z = [-9.25, -6.05];
  {
    const rightHoles = [];
    SIDE_Z.forEach(wz => {
      WIN_ROWS.forEach(wy => {
        // When rotated +PI/2 around Y, local +X maps to world -Z!
        rightHoles.push([bZ - wz, wy, WIN_OP_W, WIN_OP_H]);
      });
    });
    const rtGeo = makePunchedWallGeo('p2_rightWall', bD - WALL_T * 1.8, BLD.h, WALL_T, rightHoles);
    const rtWall = new THREE.Mesh(rtGeo, [facadeWallMat, revealWallMat]);
    rtWall.rotation.y = Math.PI / 2;
    rtWall.position.set(BLD.x1 - WALL_T, 0, bZ);
    rtWall.castShadow = rtWall.receiveShadow = true;
    bldgGroup.add(rtWall);
  }

  // 3D. Left Side Wall (adjoins Zone 2 & Zone 4; visible above Canteen roof at Y = 10.2..11.4 & rear corner)
  {
    const ltGeo = makePunchedWallGeo('p2_leftWall', bD - WALL_T * 1.8, BLD.h, WALL_T, []);
    const ltWall = new THREE.Mesh(ltGeo, [facadeWallMat, revealWallMat]);
    ltWall.rotation.y = -Math.PI / 2;
    ltWall.position.set(BLD.x0 + WALL_T, 0, bZ);
    ltWall.castShadow = ltWall.receiveShadow = true;
    bldgGroup.add(ltWall);
  }

  // 3E. Internal Upper Floor Slabs & Upper-Floor Core Partition (leaves ground floor Y = 0..3.90 open for Phase 6 Corridor & 3 Classrooms!)
  {
    [3.98, 7.08, 11.24].forEach(fy => {
      box(bW - WALL_T * 2, 0.16, bD - WALL_T * 2, ctx.M.wallInner, bX, fy, bZ, bldgGroup, false);
    });
    // Upper-floors spine partition only (Y = 4.06 .. 11.20) so ground floor has unobstructed room & corridor geometry!
    box(bW - WALL_T * 2, BLD.h - 4.20, 0.24, ctx.M.wallInner, bX, 4.06 + (BLD.h - 4.20) / 2, -7.6, bldgGroup, false);
  }

  // 3F. Foundation Water-Table Plinth, Horizontal Floor String-Courses & Corner Quoins (matching proto1.jpg!)
  {
    const fH = 0.40;
    // Front foundation plinth (split cleanly left & right of central entry portal!)
    const leftFoundW = (bX - DOOR.w / 2 - 0.36) - BLD.x0;
    const rightFoundW = BLD.x1 - (bX + DOOR.w / 2 + 0.36);
    bvBox(leftFoundW, fH, 0.10, ctx.M.slate, BLD.x0 + leftFoundW / 2, fH / 2, BLD.z1 + 0.03, bldgGroup, 0.02, 1);
    bvBox(rightFoundW, fH, 0.10, ctx.M.slate, BLD.x1 - rightFoundW / 2, fH / 2, BLD.z1 + 0.03, bldgGroup, 0.02, 1);
    // Rear foundation plinth (split left & right of rear service door!)
    const rearSideW = (bW - REAR_DOOR.w - 0.32) / 2;
    bvBox(rearSideW, fH, 0.10, ctx.M.slate, BLD.x0 + rearSideW / 2, fH / 2, BLD.z0 - 0.03, bldgGroup, 0.02, 1);
    bvBox(rearSideW, fH, 0.10, ctx.M.slate, BLD.x1 - rearSideW / 2, fH / 2, BLD.z0 - 0.03, bldgGroup, 0.02, 1);
    // Right side foundation plinth
    bvBox(0.10, fH, bD + 0.08, ctx.M.slate, BLD.x1 + 0.03, fH / 2, bZ, bldgGroup, 0.02, 1);

    // Subtle horizontal architectural string-courses between floors (Y = 3.98 & Y = 7.08)
    [3.98, 7.08].forEach(sy => {
      bvBox(bW + 0.06, 0.07, 0.05, quoinMat, bX, sy, BLD.z1 + 0.015, bldgGroup, 0.012, 1, false);
      bvBox(bW + 0.06, 0.07, 0.05, quoinMat, bX, sy, BLD.z0 - 0.015, bldgGroup, 0.012, 1, false);
      bvBox(0.05, 0.07, bD + 0.06, quoinMat, BLD.x1 + 0.015, sy, bZ, bldgGroup, 0.012, 1, false);
    });

    // Subtle architectural corner quoins on front-right, rear-right, rear-left, and upper front-left corners
    const quoinCorners = [
      [BLD.x1, BLD.z1, 1, 1, 0.5],
      [BLD.x1, BLD.z0, 1, -1, 0.5],
      [BLD.x0, BLD.z0, -1, -1, 0.5],
      [BLD.x0, BLD.z1, -1, 1, 5.2], // starts above Zone 3 canopy!
    ];
    quoinCorners.forEach(([cx, cz, sx, sz, minY]) => {
      for (let qy = 0.85; qy < BLD.h - 0.5; qy += 1.04) {
        if (qy < minY) continue;
        const longX = Math.round(qy) % 2 === 0;
        const qw = longX ? 0.44 : 0.24;
        const qd = longX ? 0.24 : 0.44;
        bvBox(qw, 0.46, qd, quoinMat, cx - sx * (qw / 2 - 0.035), qy, cz - sz * (qd / 2 - 0.035), bldgGroup, 0.016, 1, false);
      }
    });
  }

  /* ---------------- 4. Stepped Cornice, Coping Flashings & Rooftop Details ---------------- */
  {
    // 3-stepped cornice profile
    bvBox(bW + 0.28, 0.22, bD + 0.28, ctx.M.slateDark, bX, BLD.h - 0.02, bZ, bldgGroup, 0.02, 1);
    bvBox(bW + 0.64, 0.72, bD + 0.64, ctx.M.slate, bX, BLD.h + 0.42, bZ, bldgGroup, 0.035, 2);
    bvBox(bW + 0.78, 0.16, bD + 0.78, copingMetalMat, bX, BLD.h + 0.82, bZ, bldgGroup, 0.025, 2);

    // Recessed gravel/EPDM roof membrane inside parapet basin
    const deck = mesh(G('p2_roofDeck', () => new THREE.PlaneGeometry(bW - 0.2, bD - 0.2).rotateX(-Math.PI / 2)), roofDeckMat, bX, BLD.h + 0.88, bZ, bldgGroup, false);
    deck.receiveShadow = true;

    // Parapet walls (0.86u high) + sloped metal coping caps with visible expansion seams
    const pTopY = BLD.h + 0.88;
    const pH = 0.82, pWth = 0.32;
    bvBox(bW + 0.64, pH, pWth, ctx.M.slate, bX, pTopY + pH / 2, BLD.z1 + 0.16, bldgGroup, 0.025, 2);
    bvBox(bW + 0.64, pH, pWth, ctx.M.slate, bX, pTopY + pH / 2, BLD.z0 - 0.16, bldgGroup, 0.025, 2);
    bvBox(pWth, pH, bD + 0.64, ctx.M.slate, BLD.x1 + 0.16, pTopY + pH / 2, bZ, bldgGroup, 0.025, 2);
    bvBox(pWth, pH, bD + 0.64, ctx.M.slate, BLD.x0 - 0.16, pTopY + pH / 2, bZ, bldgGroup, 0.025, 2);

    // Metal coping caps atop parapets + joint ribs every 3.6u
    bvBox(bW + 0.74, 0.09, pWth + 0.10, copingMetalMat, bX, pTopY + pH + 0.04, BLD.z1 + 0.16, bldgGroup, 0.018, 1);
    bvBox(bW + 0.74, 0.09, pWth + 0.10, copingMetalMat, bX, pTopY + pH + 0.04, BLD.z0 - 0.16, bldgGroup, 0.018, 1);
    bvBox(pWth + 0.10, 0.09, bD + 0.74, copingMetalMat, BLD.x1 + 0.16, pTopY + pH + 0.04, bZ, bldgGroup, 0.018, 1);
    bvBox(pWth + 0.10, 0.09, bD + 0.74, copingMetalMat, BLD.x0 - 0.16, pTopY + pH + 0.04, bZ, bldgGroup, 0.018, 1);
    for (let x = BLD.x0 + 2.5; x < BLD.x1 - 1; x += 3.6) {
      box(0.04, 0.11, pWth + 0.12, ctx.M.slateDark, x, pTopY + pH + 0.045, BLD.z1 + 0.16, bldgGroup, false);
      box(0.04, 0.11, pWth + 0.12, ctx.M.slateDark, x, pTopY + pH + 0.045, BLD.z0 - 0.16, bldgGroup, false);
    }

    // Rooftop Access Hatch + 2 Low-Profile Exhaust Vents (adds authentic scale-model roof interest on high orbit!)
    bvBox(1.85, 0.34, 1.35, ctx.M.slateDark, bX + 5.2, pTopY + 0.17, bZ - 0.8, bldgGroup, 0.025, 1);
    const hatchLid = bvBox(1.95, 0.09, 1.45, ctx.M.silver, bX + 5.2, pTopY + 0.38, bZ - 0.8, bldgGroup, 0.02, 2);
    hatchLid.rotation.z = -0.05;
    // Safety grab rail beside hatch
    [-0.6, 0.6].forEach(dz => cyl(0.028, 0.028, 0.72, ctx.M.yellow, bX + 4.05, pTopY + 0.36, bZ - 0.8 + dz, bldgGroup, 10));
    cyl(0.028, 0.028, 1.24, ctx.M.yellow, bX + 4.05, pTopY + 0.72, bZ - 0.8, bldgGroup, 10).rotation.x = Math.PI / 2;

    // 2 Mushroom roof vents
    [-3.2, 0.8].forEach(vx => {
      cyl(0.18, 0.22, 0.42, ctx.M.silver, bX + vx, pTopY + 0.21, bZ - 1.4, bldgGroup, 18);
      cyl(0.34, 0.22, 0.14, copingMetalMat, bX + vx, pTopY + 0.46, bZ - 1.4, bldgGroup, 20);
    });
  }

  /* ---------------- 5. Recessed 4-Pane Blush-Pink Windows (Gaskets, Mullions, Sills, Drip Edges) ---------------- */
  let winIdx = 0;
  function addRecessedSchoolWindow(wx, wy, wz, face, forceLit = null) {
    const idx = winIdx++;
    const lit = forceLit !== null ? forceLit : (idx % 3 !== 1); // ~66% rooms selectively lit at night
    const glassMat = glassVariants[idx % glassVariants.length];
    const roomBackMat = lit ? interiorLitWalls[idx % interiorLitWalls.length] : interiorDarkWall;

    const g = new THREE.Group();
    const isFront = face === 'front';

    // 1. Exterior Chamfered Blush-Pink Frame sitting proudly around the masonry opening (z = +0.045)
    // Outer dimensions: 2.02 × 1.96; inner clear window reveal: 1.58 × 1.52
    [-1, 1].forEach(s => {
      bvBox(2.02, 0.21, 0.13, ctx.M.pink, 0, s * 0.875, 0.045, g, 0.026, 2, isFront);
      bvBox(0.21, 1.56, 0.13, ctx.M.pink, s * 0.905, 0, 0.045, g, 0.026, 2, isFront);
    });
    // 4 Blush-rose corner fastener domes (signature prototype detail!)
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => {
      sph(0.036, ctx.M.pinkDark, a * 0.905, b * 0.875, 0.115, g, 10, false);
    });

    // 2. Projecting Architectural Window Sill + Underside Drip Edge!
    const sill = bvBox(2.14, 0.095, 0.28, ctx.M.pinkDark, 0, -1.01, 0.09, g, 0.02, 2, isFront);
    sill.rotation.x = 0.05; // slight outward water-shedding slope!
    // Underside drip edge lip & shadow groove
    box(2.08, 0.026, 0.035, gasketMat, 0, -1.065, 0.19, g, false);

    // 3. Recessed Inner Sash + Dark EPDM Rubber Gasket (z = -0.14 inside the 0.34u punched wall!)
    [-1, 1].forEach(s => {
      box(1.62, 0.065, 0.07, ctx.M.pinkDark, 0, s * 0.755, -0.11, g, false);
      box(0.065, 1.48, 0.07, ctx.M.pinkDark, s * 0.775, 0, -0.11, g, false);
      // Black rubber perimeter gasket
      box(1.50, 0.032, 0.045, gasketMat, 0, s * 0.715, -0.135, g, false);
      box(0.032, 1.42, 0.045, gasketMat, s * 0.735, 0, -0.135, g, false);
    });

    // 4. Separate Recessed Blush Crossbar Mullions (z = -0.085, clearly behind outer frame & ahead of glass!)
    bvBox(0.096, 1.48, 0.075, ctx.M.pink, 0, 0, -0.085, g, 0.016, 1, false);
    bvBox(1.52, 0.096, 0.075, ctx.M.pink, 0, 0, -0.085, g, 0.016, 1, false);
    // Mullion gasket shadow backing
    box(0.115, 1.46, 0.02, gasketMat, 0, 0, -0.13, g, false);
    box(1.50, 0.115, 0.02, gasketMat, 0, 0, -0.13, g, false);

    // 5. Double-Glazed Architectural Glass (ground-floor panes are true see-through glass letting sunlight into Phase 6 classrooms!)
    const isGroundFloor = Math.abs(wy - WIN_ROWS[0]) < 0.15;
    if (isGroundFloor) {
      const gp = box(1.48, 1.42, 0.024, groundWindowGlassMat, 0, 0, -0.155, g, false);
      gp.renderOrder = 2;
      // Interior white/blush window trim & interior sill (visible from inside Robotics, Computing & Science rooms!)
      [-1, 1].forEach(s => {
        bvBox(1.78, 0.12, 0.06, ctx.M.white, 0, s * 0.82, -0.35, g, 0.014, 1, false);
        bvBox(0.12, 1.54, 0.06, ctx.M.white, s * 0.84, 0, -0.35, g, 0.014, 1, false);
      });
      bvBox(1.88, 0.065, 0.18, ctx.M.white, 0, -0.82, -0.38, g, 0.014, 1, false);
    } else {
      box(1.48, 1.42, 0.028, glassMat, 0, 0, -0.155, g, false);
      if (lit) {
        const glowP = mesh(G('p2_winNightGlow', () => new THREE.PlaneGeometry(1.46, 1.40)), roomBackMat, 0, 0, -0.138, g, false);
        glowP.userData.isNightPane = true;
        glowP.visible = false;
        nightLitPanes.push(glowP);
      }
      // 6. Plausible Upper-Floor Interior Room-Box Backing (z = -0.54) + Varied Window Blind Header
      box(1.60, 1.54, 0.04, roomBackMat, 0, 0, -0.54, g, false);
      const blindH = [0.22, 0.38, 0.14, 0.48][idx % 4];
      box(1.46, blindH, 0.02, blindMat, 0, 0.71 - blindH / 2, -0.132, g, false);
    }

    g.position.set(wx, wy, wz);
    g.rotation.y = { front: 0, back: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 }[face];
    bldgGroup.add(g);
    return g;
  }

  // Place all 12 Aligned Front Windows + 14 Rear Windows + 6 Right Elevation Windows!
  WIN_COLS.forEach(wx => {
    WIN_ROWS.forEach(wy => {
      addRecessedSchoolWindow(wx, wy, BLD.z1, 'front');
      addRecessedSchoolWindow(wx, wy, BLD.z0, 'back');
    });
  });
  [WIN_ROWS[1], WIN_ROWS[2]].forEach(wy => addRecessedSchoolWindow(bX, wy, BLD.z0, 'back', true));
  SIDE_Z.forEach(wz => {
    WIN_ROWS.forEach(wy => addRecessedSchoolWindow(BLD.x1, wy, wz, 'right'));
  });

  /* ---------------- 6. Facade Dimensional Signage ("SchoolMind · Мектептің ақылды миы") ---------------- */
  const signWashBulbMat = std(0xfffbe8, { emissive: 0xffe29a, emissiveIntensity: 0.12, roughness: 0.20, unique: true });
  const signCrestPlateMat = std(0xf2f7fc, { roughness: 0.54, envMap: RC.envTex, envMapIntensity: 0.28, emissive: 0xffebc2, emissiveIntensity: 0.0, unique: true });
  const isDiscreteGPU = RC.hardwareProfile && RC.hardwareProfile.gpuClass === 'discrete';
  const signWashLight = new THREE.PointLight(0xffe4a8, 0, 9.5, 1.7);
  signWashLight.position.set(bX, GY + 8.35, BLD.z1 + 0.85);
  if (isDiscreteGPU) campus.add(signWashLight);
  {
    // Subtle raised architectural backing plaque + ultra-crisp independent Kazakh typography + top architectural sign-wash bar!
    bvBox(5.95, 2.05, 0.07, signCrestPlateMat, bX, 7.52, BLD.z1 + 0.025, bldgGroup, 0.022, 2);
    bvBox(6.05, 2.15, 0.035, ctx.M.slate, bX, 7.52, BLD.z1 + 0.008, bldgGroup, 0.015, 1, false);
    // Brushed slate overhead sign-wash luminaire hood casting warm light onto "SchoolMind" at night
    bvBox(5.80, 0.09, 0.22, copingMetalMat, bX, 8.66, BLD.z1 + 0.13, bldgGroup, 0.015, 1);
    box(5.56, 0.025, 0.09, signWashBulbMat, bX, 8.61, BLD.z1 + 0.16, bldgGroup, false);
    const titleTex = canvasTex(1536, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      // Subtle dimensional relief shadow
      g.fillStyle = 'rgba(20, 35, 52, 0.14)';
      g.font = '800 186px "Unbounded", "Golos Text", Arial';
      g.fillText('SchoolMind', w / 2 + 4, 198 + 5);
      g.fillStyle = '#132334';
      g.fillText('SchoolMind', w / 2, 198);
      // Accent rule
      g.fillStyle = '#2f6fa6';
      g.fillRect(w / 2 - 210, 304, 420, 8);
      g.fillStyle = '#213850';
      g.font = '700 84px "Golos Text", Arial';
      g.fillText('Мектептің ақылды миы', w / 2, 382);
    });
    const titleM = mesh(
      G('p2_titlePlane', () => new THREE.PlaneGeometry(5.72, 1.90)),
      basic(0xffffff, { map: titleTex, transparent: true, depthWrite: false }),
      bX, 7.52, BLD.z1 + 0.066, bldgGroup, false
    );
    titleM.renderOrder = 2;
  }

  /* ---------------- 7. Recessed Entry Vestibule + Roll-Up Pink Shutter ("Қош келдіңіз!") ---------------- */
  const foyerLight = new THREE.PointLight(0xfff1d0, 0.45, 9, 1.6);
  foyerLight.position.set(bX, GY + 3.25, BLD.z1 - 1.45);
  if (isDiscreteGPU) campus.add(foyerLight);

  const shutterCtrl = (() => {
    const portalG = new THREE.Group();
    portalG.position.set(bX, 0, BLD.z1);
    bldgGroup.add(portalG);

    // 7A. Stainless Portal Threshold (full Entry Vestibule, Hinged Glazed Doors & School Corridor are built in interior.js!)
    bvBox(DOOR.w + 0.12, 0.035, 0.36, ctx.M.silver, 0, 0.018, -0.14, portalG, 0.008, 1, false);
    const fPanelMat = std(0xffffff, { emissive: 0xfff3cf, emissiveIntensity: 1.0, roughness: 0.2, unique: true });

    // 7B. Exterior Blush-Pink Portal Jambs + Anodized Vertical U-Channel Guide Tracks
    const trackZ = 0.08;
    [-1, 1].forEach(s => {
      // Blush architectural pilaster jamb
      bvBox(0.38, DOOR.h + 0.06, 0.36, ctx.M.pink, s * (DOOR.w / 2 + 0.22), DOOR.h / 2, 0.10, portalG, 0.03, 2);
      // Plinth base shoe under pilaster
      bvBox(0.42, 0.22, 0.40, ctx.M.pinkDark, s * (DOOR.w / 2 + 0.22), 0.11, 0.10, portalG, 0.02, 1);
      // Recessed dark aluminum U-channel guide track (front + back flanges + inner web)
      const tx = s * (DOOR.w / 2 + 0.015);
      box(0.09, DOOR.h + 0.10, 0.028, trackMetalMat, tx, DOOR.h / 2 + 0.03, trackZ + 0.048, portalG, false);
      box(0.09, DOOR.h + 0.10, 0.028, trackMetalMat, tx, DOOR.h / 2 + 0.03, trackZ - 0.048, portalG, false);
      box(0.028, DOOR.h + 0.10, 0.11, gasketMat, tx + s * 0.032, DOOR.h / 2 + 0.03, trackZ, portalG, false);
    });

    // 7C. Overhead Roll-Up Pelmet Casing / Hood + Internal Rotating Coil Drum
    const hoodY = DOOR.h + 0.31;
    // Main chamfered blush casing
    bvBox(DOOR.w + 0.96, 0.62, 0.48, ctx.M.pink, 0, hoodY, 0.16, portalG, 0.045, 2);
    // Bolted end-caps + front inspection trim seam + top drip flashing
    [-1, 1].forEach(s => {
      bvBox(0.07, 0.64, 0.50, ctx.M.pinkDark, s * (DOOR.w / 2 + 0.49), hoodY, 0.16, portalG, 0.018, 1);
      [[-0.14, -0.18], [0.14, -0.18], [-0.14, 0.18], [0.14, 0.18]].forEach(([dz, dy]) => {
        sph(0.022, ctx.M.silver, s * (DOOR.w / 2 + 0.53), hoodY + dy, 0.16 + dz, portalG, 8, false);
      });
    });
    bvBox(DOOR.w + 1.02, 0.055, 0.52, ctx.M.pinkDark, 0, hoodY + 0.325, 0.16, portalG, 0.015, 1);
    // Dark throat slot underneath casing where curtain enters
    box(DOOR.w + 0.08, 0.04, 0.14, gasketMat, 0, DOOR.h + 0.01, trackZ, portalG, false);
    // Internal coil drum inside casing (rotates as shutter rolls up)
    const drum = cyl(0.14, 0.14, DOOR.w - 0.06, ctx.M.pinkDark, 0, hoodY, 0.14, portalG, 18, false);
    drum.rotation.z = Math.PI / 2;

    // 7D. 16 Individual Articulated Horizontal Slats + Bottom Seal Bar + Independent "Қош келдіңіз!" Sign Strips!
    const N_SLATS = 16;
    const slatPitch = DOOR.h / N_SLATS; // 0.2225 u
    const slatGeo = RC.bevelBoxGeo(DOOR.w + 0.03, slatPitch - 0.016, 0.056, 0.016, 2);
    const grooveGeo = G('p2_slatGroove', () => new THREE.BoxGeometry(DOOR.w + 0.01, 0.020, 0.036));
    const slatMat = std(0xf4c6d2, { roughness: 0.42, metalness: 0.06, envMap: RC.envTex, envMapIntensity: 0.38, unique: true });
    slatMat.userData.baseEnv = 0.38;
    nightControllableMats.push(slatMat);

    // Independent crisp high-res sign "Қош келдіңіз!" split cleanly across slats 6..9 (4 slats = 0.89u tall)
    const signSlats = [6, 7, 8, 9];
    const signFullTex = canvasTex(1024, 240, (g, w, h) => {
      g.fillStyle = '#fbfdff';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d68ea2';
      g.lineWidth = 8;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#152332';
      g.font = '800 104px "Golos Text", Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('Қош келдіңіз!', w / 2, h / 2 + 4);
    });

    const slats = [];
    for (let i = 0; i < N_SLATS; i++) {
      const sg = new THREE.Group();
      const baseY = (i + 0.5) * slatPitch;
      sg.position.set(0, baseY, trackZ);

      if (i === 0) {
        // Weighted extruded bottom bar + black rubber floor weatherseal!
        bvBox(DOOR.w + 0.03, slatPitch - 0.02, 0.068, ctx.M.pinkDark, 0, 0.01, 0, sg, 0.016, 2);
        box(DOOR.w + 0.02, 0.038, 0.054, gasketMat, 0, -slatPitch / 2 + 0.018, 0, sg, false);
        // Center manual lock-plate detail on bottom bar
        bvBox(0.32, 0.07, 0.08, ctx.M.silver, 0, 0.01, 0.005, sg, 0.01, 1, false);
      } else {
        const sm = new THREE.Mesh(slatGeo, slatMat);
        sm.receiveShadow = true;
        sg.add(sm);
        const grv = new THREE.Mesh(grooveGeo, ctx.M.pinkDark);
        grv.position.y = -slatPitch / 2 + 0.006;
        sg.add(grv);
      }

      // Attach corresponding crisp seamless horizontal slice of "Қош келдіңіз!" sign onto slats 6..9
      const sIdx = signSlats.indexOf(i);
      if (sIdx !== -1) {
        const v0 = sIdx / signSlats.length;
        const v1 = (sIdx + 1) / signSlats.length;
        const stripGeo = G(`p2_signStrip2_${sIdx}`, () => {
          const pg = new THREE.PlaneGeometry(3.68, slatPitch + 0.003);
          const uv = pg.attributes.uv;
          uv.setXY(0, 0, v1);
          uv.setXY(1, 1, v1);
          uv.setXY(2, 0, v0);
          uv.setXY(3, 1, v0);
          return pg;
        });
        const strip = new THREE.Mesh(stripGeo, basic(0xffffff, { map: signFullTex }));
        strip.position.z = 0.031;
        sg.add(strip);
      }

      portalG.add(sg);
      slats.push({ group: sg, baseY, index: i });
    }

    // Aperture-bound roll-up controller: slats rise inside tracks and coil into casing throat cleanly!
    let openK = 0;
    function setOpen(k) {
      openK = Math.max(0, Math.min(1, k));
      // Leave bottom rubber bar neatly visible at the casing throat when fully open (real garage shutter!)
      const maxTravel = DOOR.h - slatPitch * 0.65;
      const travel = openK * maxTravel;
      const throatY = DOOR.h + 0.02;

      slats.forEach(s => {
        const y = s.baseY + travel;
        if (y <= throatY) {
          s.group.visible = true;
          s.group.position.y = y;
          s.group.position.z = trackZ;
          s.group.rotation.x = 0;
        } else if (y < throatY + slatPitch * 0.95) {
          // Smoothly curl into the throat slot inside the pelmet casing!
          const f = (y - throatY) / (slatPitch * 0.95);
          s.group.visible = true;
          s.group.position.y = throatY + f * 0.08;
          s.group.position.z = trackZ + f * 0.03;
          s.group.rotation.x = -f * 0.55;
        } else {
          // Coiled onto internal drum inside casing — never pokes out above the hood!
          s.group.visible = false;
        }
      });

      drum.rotation.x = openK * TAU * 2.5;
      const coilScale = 1 + openK * 0.35;
      drum.scale.set(coilScale, 1, coilScale);
      foyerLight.intensity = 0.25 + openK * 0.65;
    }
    setOpen(0);

    return { portalG, setOpen, getOpen: () => openK, fPanelMat };
  })();

  /* ---------------- 8. Sculpted Entry Lanterns & Stepped Architectural Firs ---------------- */
  const bulbMat = std(0xfffef0, { emissive: 0xffdf85, emissiveIntensity: 0.65, roughness: 0.15, unique: true });
  const lanternPoolMat = new THREE.MeshBasicMaterial({
    map: RC.lightPoolTex, transparent: true, opacity: 0.0, depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
  });
  [-0.58, 4.98].forEach(x => {
    const g = new THREE.Group();
    g.position.set(x, GY, BLD.z1 + 0.88);
    campus.add(g);
    RC.addContactShadow(g, 0.96, 0.96, 0.40, 0.02);
    // Local warm night light-pool on tarmac around each lantern!
    const lp = new THREE.Mesh(G('p8_lanternPool', () => new THREE.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2)), lanternPoolMat);
    lp.position.set(0, 0.024, 0.35);
    lp.renderOrder = 2;
    g.add(lp);

    // Mounting flange plate + 4 corner anchor bolts
    bvBox(0.62, 0.06, 0.62, ctx.M.slateDark, 0, 0.03, 0, g, 0.015, 1);
    [[-0.23, -0.23], [0.23, -0.23], [-0.23, 0.23], [0.23, 0.23]].forEach(([bx, bz]) => {
      cyl(0.022, 0.022, 0.05, ctx.M.silver, bx, 0.07, bz, g, 10, false);
    });
    // Stepped molded yellow bell base + mid-collar + tapered fluted shaft + capital
    cyl(0.22, 0.28, 0.14, ctx.M.yellow, 0, 0.13, 0, g, 24);
    cyl(0.14, 0.21, 0.14, ctx.M.yellow, 0, 0.27, 0, g, 24);
    cyl(0.068, 0.092, 2.12, ctx.M.yellow, 0, 1.38, 0, g, 20);
    // Decorative mid-post torus ring & neck seam
    const midRing = mesh(G('p2_lampRing', () => new THREE.TorusGeometry(0.095, 0.022, 10, 24)), ctx.M.yellow, 0, 1.28, 0, g, false);
    midRing.rotation.x = Math.PI / 2;
    cyl(0.16, 0.09, 0.14, ctx.M.yellow, 0, 2.50, 0, g, 24);

    // Lantern Lens Assembly: brass socket + glowing filament bulb + clear/frosted lens + 4 curved cage ribs
    cyl(0.045, 0.055, 0.10, ctx.M.darkMetal, 0, 2.62, 0, g, 14, false);
    sph(0.085, bulbMat, 0, 2.76, 0, g, 16, false);
    const lens = cyl(0.185, 0.165, 0.48, ctx.M.lampGlass, 0, 2.81, 0, g, 24, false);
    lens.renderOrder = 2;
    // 4 curved supporting cage struts around the glass lens
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + Math.PI / 4;
      const strutPts = [
        new THREE.Vector3(Math.cos(a) * 0.155, 2.55, Math.sin(a) * 0.155),
        new THREE.Vector3(Math.cos(a) * 0.215, 2.81, Math.sin(a) * 0.215),
        new THREE.Vector3(Math.cos(a) * 0.235, 3.05, Math.sin(a) * 0.235),
      ];
      const sc = new THREE.CatmullRomCurve3(strutPts);
      mesh(G(`p2_lstrut_${i}`, () => new THREE.TubeGeometry(sc, 10, 0.014, 8, false)), ctx.M.darkMetal, 0, 0, 0, g, false);
    }
    // Upper canopy brim + conical cap + finial ball
    cyl(0.27, 0.25, 0.065, ctx.M.yellow, 0, 3.08, 0, g, 24);
    mesh(G('p2_lcap28', () => new THREE.ConeGeometry(0.24, 0.26, 24)), ctx.M.yellow, 0, 3.24, 0, g);
    sph(0.042, ctx.M.yellow, 0, 3.39, 0, g, 14, false);
  });

  // Refined Evergreen Ornaments (turned planter rim + soil + tapered trunk + 4 sculpted bough tiers)
  function architecturalFir(x, z, s = 1) {
    const g = new THREE.Group();
    RC.addContactShadow(g, 1.15, 1.15, 0.42, 0.02);
    // Planter pot with molded rim + soil
    cyl(0.34, 0.27, 0.28, ctx.M.slateDark, 0, 0.14, 0, g, 24);
    const rim = mesh(G('p2_potRim', () => new THREE.TorusGeometry(0.34, 0.028, 10, 24)), ctx.M.slate, 0, 0.27, 0, g, false);
    rim.rotation.x = Math.PI / 2;
    cyl(0.31, 0.31, 0.04, ctx.M.soil, 0, 0.27, 0, g, 20, false);
    // Tapered cedar trunk
    cyl(0.065, 0.095, 0.42, std(0x63442d, { roughness: 0.85 }), 0, 0.42, 0, g, 14);
    // 4 layered conical spruce boughs with rounded base torus cushion
    const tiers = [
      [0.62, 0.72, 0.48, ctx.M.greenDark],
      [0.52, 0.68, 0.90, ctx.M.green],
      [0.41, 0.62, 1.30, ctx.M.greenDark],
      [0.28, 0.54, 1.66, ctx.M.green],
    ];
    tiers.forEach(([r, h, y, mat], ti) => {
      mesh(G(`p2_firC_${ti}`, () => new THREE.ConeGeometry(r, h, 28)), mat, 0, y + h / 2, 0, g);
      const lip = mesh(G(`p2_firL_${ti}`, () => new THREE.TorusGeometry(r - 0.025, 0.028, 8, 28)), mat, 0, y + 0.03, 0, g, false);
      lip.rotation.x = Math.PI / 2;
    });
    g.position.set(x, GY, z);
    g.scale.setScalar(s);
    campus.add(g);
    return g;
  }
  const firCrownGroups = [];
  architecturalFir(6.35, -2.55, 1.12);
  architecturalFir(-3.55, -2.75, 0.92);
  [campus.children[campus.children.length - 2], campus.children[campus.children.length - 1]].forEach((fg, idx) => {
    if (fg) firCrownGroups.push({ g: fg, phase: idx * 1.9 });
  });

  // Wall-mounted AYU Speaker Unit + Synchronized "Қайырлы таң!" OLED Wall Display + Conduit (matching schoolmind-prototype.jpg!)
  const ayuWallTex = canvasTex(384, 176, () => {});
  let lastAyuWallKey = '';
  function drawAyuWallScreen(state, titleText) {
    const key = `${state}|${titleText || ''}`;
    if (key === lastAyuWallKey) return;
    lastAyuWallKey = key;
    const g = ayuWallTex.ctx2d, w = 384, h = 176;
    const col = { idle: '#34d399', ok: '#4ade80', warn: '#facc15', deny: '#ff6b5c', scan: '#38bdf8' }[state] || '#34d399';
    g.fillStyle = '#072227'; g.fillRect(0, 0, w, h);
    g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#ecfeff';
    g.font = '800 38px "Golos Text", "Unbounded", Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!titleText || titleText === 'Қайырлы таң' || titleText === 'SchoolMind') {
      g.fillText('Қайырлы', w / 2, 62);
      g.fillStyle = col;
      g.fillText('таң!', w / 2, 118);
    } else {
      g.fillStyle = col;
      g.font = '800 34px "Golos Text", Arial';
      g.fillText(titleText, w / 2, h / 2 + 4);
    }
    ayuWallTex.needsUpdate = true;
  }
  drawAyuWallScreen('idle', 'Қайырлы таң');
  {
    // Framed OLED greeting screen in the clear masonry band above Row 1 window & AYU robot (zero window lintel overlap!)
    const scrG = new THREE.Group();
    scrG.position.set(-2.05, GY + 3.88, BLD.z1 + 0.055);
    campus.add(scrG);
    bvBox(1.54, 0.72, 0.09, ctx.M.slateDark, 0, 0, 0, scrG, 0.022, 2);
    mesh(G('p7_ayuWallScr', () => new THREE.PlaneGeometry(1.38, 0.58)), basic(0xffffff, { map: ayuWallTex }), 0, 0, 0.048, scrG, false);

    const spkG = new THREE.Group();
    spkG.position.set(-1.14, GY + 0.88, BLD.z1 + 0.035);
    campus.add(spkG);
    bvBox(0.58, 0.58, 0.08, ctx.M.white, 0, 0, 0, spkG, 0.02, 2);
    const spkTex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#dce5ef'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#243242';
      for (let r = -4; r <= 4; r++) {
        for (let c = -4; c <= 4; c++) {
          if (Math.hypot(r, c) <= 4.2) {
            g.beginPath(); g.arc(w / 2 + c * 11, h / 2 + r * 11, 3.2, 0, TAU); g.fill();
          }
        }
      }
    });
    mesh(G('p2_spkFace', () => new THREE.PlaneGeometry(0.48, 0.48)), basic(0xffffff, { map: spkTex }), 0, 0, 0.044, spkG, false);
    // Neat surface conduit linking AYU Speaker & Greeting Screen to trunking!
    box(0.045, 0.62, 0.04, copingMetalMat, -1.14, GY + 0.30, BLD.z1 + 0.02, campus, false);
    box(0.045, 0.24, 0.04, copingMetalMat, -2.05, GY + 4.34, BLD.z1 + 0.025, campus, false);
  }

  /* ---------------- 9. Rooftop Acrylic Arduino Uno R3 Case + Zone-Connected Conduit Trunking ---------------- */
  let roofArduinoObj = null;
  const roofArduinoLed = (() => {
    const ag = new THREE.Group();
    ag.position.set(-12.3, GY + 10.32, -6.2);
    campus.add(ag);
    RC.addContactShadow(ag, 6.1, 4.1, 0.38, 0.02);

    // Machined slate-aluminium base plate + 4 rubber isolation feet
    bvBox(5.76, 0.11, 3.76, ctx.M.slateDark, 0, 0.055, 0, ag, 0.022, 2);
    [[-2.6, -1.6], [2.6, -1.6], [-2.6, 1.6], [2.6, 1.6]].forEach(([fx, fz]) => {
      cyl(0.11, 0.12, 0.04, gasketMat, fx, 0.02, fz, ag, 14, false);
    });

    // 4 Brass Hex Standoffs + High-Detail Modeled Arduino Uno R3 PCB (USB-B, DC jack, ATmega328P, crystal, caps, headers, ON/L/TX LEDs!)
    [[-1.9, -1.15], [1.9, -1.15], [-1.9, 1.15], [1.9, 1.15]].forEach(([sx, sz]) => {
      cyl(0.065, 0.065, 0.38, std(0xd4a238, { metalness: 0.80, roughness: 0.25 }), sx, 0.29, sz, ag, 6, false);
    });
    const uno = HW.makeArduinoBoard({ variant: 'uno', scale: 4.35 });
    uno.position.set(0.05, 0.52, 0);
    ag.add(uno);
    roofArduinoObj = uno;
    const ledM = uno.userData.lLedMat;

    // Rubber cable grommets on left & right acrylic walls
    cyl(0.20, 0.20, 0.12, gasketMat, -2.80, 0.86, -0.56, ag, 16, false).rotation.z = Math.PI / 2;
    bvBox(0.12, 0.34, 1.82, gasketMat, 2.80, 0.74, 0.0, ag, 0.015, 1, false);

    // Left Shielded USB Type-B Cable with Molded Strain-Relief Boot -> Rooftop USB Weatherhead Box!
    bvBox(0.62, 0.46, 0.62, ctx.M.slateDark, -3.75, 0.23, -0.56, ag, 0.02, 1);
    HW.addRoutedWire(ag, [
      [-2.10, 0.86, -0.56],
      [-2.95, 0.86, -0.56],
      [-3.45, 0.78, -0.56],
      [-3.75, 0.44, -0.56],
    ], 0x7c8b9c, 0.088, 16);

    // Right Color-Coded Multi-Zone Harness -> Labeled Rooftop Distribution Manifold ("Z1..Z5 ТАРАТУ")!
    bvBox(0.84, 0.96, 2.24, ctx.M.slateDark, 5.22, 0.48, 0.0, ag, 0.028, 2);
    const distSign = textPlane([{ t: 'SERIAL · Z1–Z5', c: '#4ade80' }], 1.85, 0.34, {
      bg: '#0b1928', border: '#38bdf8', w: 384, h: 72, font: '800 32px "JetBrains Mono", monospace',
    });
    distSign.rotation.x = -Math.PI / 2;
    distSign.rotation.z = -Math.PI / 2;
    distSign.position.set(5.22, 0.97, 0);
    ag.add(distSign);

    bvBox(0.62, 0.18, 1.92, copingMetalMat, 4.05, 0.09, 0.0, ag, 0.015, 1); // rooftop cable tray bridge
    const wireColors = [0xef4444, 0xf3cf2f, 0x22c55e, 0x3b82f6, 0xf97316];
    wireColors.forEach((col, i) => {
      const zOff = -0.68 + i * 0.34;
      HW.addRoutedWire(ag, [
        [1.92, 0.72, zOff],
        [3.05, 0.74, zOff * 0.92],
        [3.85, 0.26, zOff * 0.85],
        [4.88, 0.36, zOff * 0.80],
      ], col, 0.038, 16);
    });
    // Zone 4 (Canteen) direct roof feed drop tube with flange right next to manifold!
    cyl(0.08, 0.08, 0.42, copingMetalMat, 4.65, 0.21, 1.25, ag, 12, false);
    cyl(0.13, 0.13, 0.05, gasketMat, 4.65, 0.025, 1.25, ag, 14, false);

    // 5 Laser-Cut Clear Acrylic Sheets (0.06u physical thickness + cyan-tinted polished edges + M3 hex standoffs)
    [
      [5.60, 2.18, 0.06, 0, 1.16, 1.80],
      [5.60, 2.18, 0.06, 0, 1.16, -1.80],
      [0.06, 2.18, 3.54, -2.80, 1.16, 0],
      [0.06, 2.18, 3.54, 2.80, 1.16, 0],
      [5.68, 0.06, 3.68, 0, 2.28, 0],
    ].forEach(([pw, ph, pd, px, py, pz]) => {
      const p = box(pw, ph, pd, ctx.M.acrylic, px, py, pz, ag, false);
      p.renderOrder = 3;
    });
    // Subtle cyan laser-polished top perimeter edge strips
    [
      [5.68, 0.06, 0.03, 0, 2.28, 1.84],
      [5.68, 0.06, 0.03, 0, 2.28, -1.84],
      [0.03, 0.06, 3.68, -2.84, 2.28, 0],
      [0.03, 0.06, 3.68, 2.84, 2.28, 0],
    ].forEach(([pw, ph, pd, px, py, pz]) => {
      const e = box(pw, ph, pd, acrylicEdgeMat, px, py, pz, ag, false);
      e.renderOrder = 3;
    });
    // 4 M3 stainless corner standoffs & knurled thumb-nuts
    [[-2.70, -1.70], [2.70, -1.70], [-2.70, 1.70], [2.70, 1.70]].forEach(([x, z]) => {
      cyl(0.06, 0.06, 2.20, ctx.M.silver, x, 1.16, z, ag, 14, false);
      cyl(0.095, 0.095, 0.07, ctx.M.silver, x, 2.34, z, ag, 16, false);
    });

    anchors.arduino = new THREE.Vector3(-12.3, GY + 13.0, -6.2);
    return ledM;
  })();

  /* ---------------- 10. 360° Rear, Side & Left-Wing Cutaway Elevations ---------------- */
  const rearBulkheadBulb = basic(0xffe7a8, { unique: true });
  {
    // 10A. Rear Double Service Entrance (X = bX = +2.20, Z = BLD.z0 = -11.60, facing sports field!)
    const srvG = new THREE.Group();
    srvG.position.set(bX, 0, BLD.z0);
    bldgGroup.add(srvG);

    // Recessed exterior metal-and-glass double service doors inside punched rear aperture (facing -Z exterior!)
    [-1, 1].forEach(s => {
      bvBox(0.16, REAR_DOOR.h + 0.16, 0.18, ctx.M.slateDark, s * (REAR_DOOR.w / 2 + 0.08), REAR_DOOR.h / 2 + 0.08, -0.02, srvG, 0.018, 1);
    });
    bvBox(REAR_DOOR.w + 0.34, 0.18, 0.18, ctx.M.slateDark, 0, REAR_DOOR.h + 0.09, -0.02, srvG, 0.018, 1);
    // Center dark astragal seam between double door leaves
    box(0.035, REAR_DOOR.h - 0.04, 0.10, gasketMat, 0, REAR_DOOR.h / 2, 0.09, srvG, false);
    [-0.55, 0.55].forEach(dx => {
      bvBox(1.06, REAR_DOOR.h - 0.04, 0.07, ctx.M.slate, dx, REAR_DOOR.h / 2, 0.11, srvG, 0.014, 1);
      // Double-sided upper vision-lite window frame + dark safety glass (visible from both -Z exterior and +Z corridor!)
      bvBox(0.64, 0.80, 0.095, ctx.M.slateDark, dx, 1.78, 0.11, srvG, 0.01, 1, false);
      box(0.54, 0.70, 0.105, glassVariants[1], dx, 1.78, 0.11, srvG, false);
      // Lower brushed kickplate + stainless panic/push bar on both -Z exterior & +Z interior corridor faces!
      box(0.92, 0.34, 0.088, ctx.M.silver, dx, 0.24, 0.11, srvG, false);
      bvBox(0.78, 0.055, 0.06, ctx.M.silver, dx, 1.08, 0.045, srvG, 0.01, 1, false);
      bvBox(0.78, 0.055, 0.06, ctx.M.silver, dx, 1.08, 0.175, srvG, 0.01, 1, false);
    });

    // Cantilevered protective rain canopy with diagonal steel tie-rods
    bvBox(2.95, 0.12, 1.25, copingMetalMat, 0, REAR_DOOR.h + 0.42, -0.58, srvG, 0.02, 2);
    [-1.15, 1.15].forEach(rx => {
      const rodPts = [new THREE.Vector3(rx, REAR_DOOR.h + 1.12, -0.02), new THREE.Vector3(rx, REAR_DOOR.h + 0.46, -1.05)];
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rodPts), 6, 0.022, 8, false), ctx.M.silver, 0, 0, 0, srvG, false);
    });
    // Bulkhead utility lamp + Kazakh service plaque ("ҚЫЗМЕТТІК ЕСІК")
    bvBox(0.38, 0.20, 0.16, ctx.M.darkMetal, 0, REAR_DOOR.h + 0.74, -0.08, srvG, 0.02, 1);
    sph(0.08, rearBulkheadBulb, 0, REAR_DOOR.h + 0.72, -0.16, srvG, 12, false);
    const srvSign = textPlane([{ t: 'ҚЫЗМЕТТІК ЕСІК', c: '#ffffff' }], 1.55, 0.28, {
      bg: '#1f4e79', w: 384, h: 72, font: '800 32px "Golos Text", Arial',
    });
    srvSign.rotation.y = Math.PI;
    srvSign.position.set(0, REAR_DOOR.h + 0.22, -0.10);
    srvG.add(srvSign);

    // Concrete landing steps & yellow safety handrail behind rear door (on campus plinth)
    bvBox(2.75, 0.18, 1.10, ctx.M.sidewalk, 0, 0.09, -0.56, srvG, 0.02, 1);
    [-1.28, 1.28].forEach(hx => {
      cyl(0.028, 0.028, 0.95, ctx.M.darkMetal, hx, 0.56, -0.95, srvG, 10);
      cyl(0.028, 0.028, 0.95, ctx.M.darkMetal, hx, 0.56, -0.15, srvG, 10);
      cyl(0.028, 0.028, 0.84, ctx.M.darkMetal, hx, 1.02, -0.55, srvG, 10).rotation.x = Math.PI / 2;
    });

    // 10B. Rear & Right Elevation Utility Access Points (Electrical Cabinet, Twin HVAC Condensers, Louvers, Downspouts)
    // Electrical distribution cabinet on rear wall ("220В · ЭЛЕКТР ҚАЛҚАНЫ")
    bvBox(1.05, 1.38, 0.26, ctx.M.slate, bX - 5.4, 1.45, BLD.z0 - 0.13, bldgGroup, 0.025, 2);
    const elecSign = textPlane([{ t: '⚡ 380/220В', c: '#152230' }], 0.68, 0.22, {
      bg: '#f3cf2f', w: 256, h: 84, font: '800 34px "Golos Text", Arial',
    });
    elecSign.rotation.y = Math.PI;
    elecSign.position.set(bX - 5.4, 1.72, BLD.z0 - 0.27);
    bldgGroup.add(elecSign);
    [-0.26, 0.18].forEach(dx => cyl(0.035, 0.035, 1.45, ctx.M.silver, bX - 5.4 + dx, 0.72, BLD.z0 - 0.12, bldgGroup, 10, false));

    // Twin Outdoor VRF/HVAC Condenser Units on Rear Plinth Pad
    bvBox(2.55, 0.12, 1.05, ctx.M.sidewalk, bX + 5.6, 0.06, BLD.z0 - 0.62, bldgGroup, 0.02, 1);
    [-0.58, 0.58].forEach(dx => {
      const ux = bX + 5.6 + dx, uz = BLD.z0 - 0.62;
      bvBox(1.02, 1.18, 0.74, ctx.M.white, ux, 0.71, uz, bldgGroup, 0.025, 2);
      // Dark fan grille circle on rear face
      const fg = mesh(G('p2_hvacFan', () => new THREE.CircleGeometry(0.34, 20)), gasketMat, ux, 0.78, uz - 0.38, bldgGroup, false);
      fg.rotation.y = Math.PI;
      const hub = mesh(G('p2_hvacHub', () => new THREE.CircleGeometry(0.09, 14)), ctx.M.silver, ux, 0.78, uz - 0.385, bldgGroup, false);
      hub.rotation.y = Math.PI;
    });

    // Ventilation louver grilles on Right Side Elevation
    [1.35, 4.10].forEach(ly => {
      bvBox(0.08, 0.56, 0.92, copingMetalMat, BLD.x1 + 0.03, ly, -7.65, bldgGroup, 0.015, 1, false);
      for (let r = -2; r <= 2; r++) {
        box(0.095, 0.04, 0.80, gasketMat, BLD.x1 + 0.04, ly + r * 0.09, -7.65, bldgGroup, false);
      }
    });

    // 2 Full-Height Rainwater Downspouts with Wall Brackets & Splash Blocks (Rear NE & NW corners)
    [BLD.x0 + 0.45, BLD.x1 - 0.45].forEach(dx => {
      const pipeZ = BLD.z0 - 0.11;
      // Scupper collector hopper under cornice
      bvBox(0.30, 0.28, 0.26, copingMetalMat, dx, BLD.h + 0.15, pipeZ - 0.03, bldgGroup, 0.02, 1, false);
      cyl(0.055, 0.055, BLD.h + 0.05, copingMetalMat, dx, BLD.h / 2 + 0.05, pipeZ, bldgGroup, 14, false);
      for (let by = 1.6; by < BLD.h; by += 2.6) {
        bvBox(0.18, 0.06, 0.15, ctx.M.slateDark, dx, by, pipeZ + 0.02, bldgGroup, 0.01, 1, false);
      }
      bvBox(0.32, 0.08, 0.46, ctx.M.sidewalk, dx, 0.04, pipeZ - 0.22, bldgGroup, 0.015, 1, false);
    });

    // 10C. Left-Wing Cutaway Architectural Integration (Zone 2 СЫНЫП & Zone 4 АСХАНА)
    // Wraps the rear & rooftop of the left wing with cohesive exterior plaster, low parapet coping,
    // vertical conduit riser, and crisp chamfered exhibition section-cut framing on open cutaway faces!
    const lwX0 = -17.65, lwX1 = -6.82, lwW = lwX1 - lwX0, lwCX = (lwX0 + lwX1) / 2; // -12.235
    // Exterior rear plaster cladding behind Classroom & Canteen (Z = -11.34)
    bvBox(lwW, 10.32, 0.18, facadeWallMat, lwCX, 5.16, -11.36, bldgGroup, 0.02, 1);
    bvBox(lwW + 0.08, 0.40, 0.10, ctx.M.slate, lwCX, 0.20, -11.46, bldgGroup, 0.02, 1);
    // 2 decorative recessed-style exterior windows on the rear of the Left Wing so rear orbit reads as one school!
    [-14.8, -9.8].forEach(wx => {
      [2.42, 7.55].forEach(wy => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, -11.46);
        wg.rotation.y = Math.PI;
        [-1, 1].forEach(s => {
          bvBox(1.86, 0.19, 0.12, ctx.M.pink, 0, s * 0.82, 0.04, wg, 0.022, 2, false);
          bvBox(0.19, 1.48, 0.12, ctx.M.pink, s * 0.84, 0, 0.04, wg, 0.022, 2, false);
        });
        bvBox(0.09, 1.44, 0.08, ctx.M.pink, 0, 0, 0.03, wg, 0.012, 1, false);
        bvBox(1.48, 0.09, 0.08, ctx.M.pink, 0, 0, 0.03, wg, 0.012, 1, false);
        bvBox(1.98, 0.09, 0.20, ctx.M.pinkDark, 0, -0.94, 0.07, wg, 0.015, 1, false);
        box(1.48, 1.44, 0.04, glassVariants[0], 0, 0, 0.01, wg, false);
        bldgGroup.add(wg);
      });
    });

    // Low rooftop parapet rim around Zone 4 Canteen roof (Y = 10.30..10.68, matching schoolmind-prototype.jpg!)
    const crY = 10.48;
    bvBox(lwW + 0.16, 0.36, 0.24, ctx.M.slate, lwCX, crY, -11.32, bldgGroup, 0.02, 1);
    bvBox(0.24, 0.36, 10.36, ctx.M.slate, lwX0 + 0.12, crY, -6.20, bldgGroup, 0.02, 1);
    bvBox(lwW + 0.22, 0.07, 0.30, copingMetalMat, lwCX, crY + 0.20, -11.32, bldgGroup, 0.015, 1, false);
    bvBox(0.30, 0.07, 10.42, copingMetalMat, lwX0 + 0.12, crY + 0.20, -6.20, bldgGroup, 0.015, 1, false);

    // Deliberate Museum Section-Cut Trim Framing around Open Classroom & Canteen Cutaways!
    // Left front vertical section post (Z = +7.58 Classroom front, Z = -1.12 Canteen front)
    bvBox(0.30, 5.20, 0.30, sectionCutMat, -17.48, 2.60, 7.52, bldgGroup, 0.025, 2);
    bvBox(0.30, 5.22, 0.30, sectionCutMat, -17.48, 7.72, -1.14, bldgGroup, 0.025, 2);
    // Right junction architectural pilaster where cutaways join Main Building (X = -6.92)
    bvBox(0.32, 5.20, 0.34, sectionCutMat, -6.96, 2.60, 7.52, bldgGroup, 0.025, 2);
    bvBox(0.32, 10.36, 0.34, sectionCutMat, -6.96, 5.18, -1.14, bldgGroup, 0.025, 2);
    // Horizontal section-cut fascia caps across open Classroom & Canteen front brows
    bvBox(10.82, 0.28, 0.32, sectionCutMat, -12.22, 5.10, 7.54, bldgGroup, 0.025, 2);
    bvBox(10.82, 0.28, 0.32, sectionCutMat, -12.22, 10.22, -1.12, bldgGroup, 0.025, 2);
    // Classroom front terrace roof membrane above Zone 2 (Z: -1.1 .. +7.6, Y = 5.22)
    const clsRoof = mesh(G('p2_clsRoofDeck', () => new THREE.PlaneGeometry(10.4, 8.55).rotateX(-Math.PI / 2)), roofDeckMat, -12.25, 5.21, 3.22, bldgGroup, false);
    clsRoof.receiveShadow = true;

    // Vertical slate conduit riser carrying rooftop Arduino cables down to Zone 4, Zone 2, Zone 3 & Plinth Raceway (Z1/Z5)!
    bvBox(0.24, 10.2, 0.22, copingMetalMat, -7.02, 5.2, -6.2, bldgGroup, 0.02, 1, false);
    [2.0, 4.4, 6.8, 9.2].forEach(cy => HW.addWallClip(bldgGroup, -7.02, cy, -6.08, 0, 1.6));
    // Branch conduit along junction spine feeding Zone 3 Attendance Canopy & Zone 1/5 Plinth Raceway
    bvBox(0.14, 0.14, 5.4, copingMetalMat, -6.92, 4.42, -0.8, bldgGroup, 0.015, 1, false);
    bvBox(20.6, 0.10, 0.10, copingMetalMat, 3.4, 0.12, -3.52, bldgGroup, 0.012, 1, false);
  }

  /* ---------------- 11. Day / Night Sync Hook for Phase 2 Materials & Lights ---------------- */
  function syncNight(k) {
    nightControllableMats.forEach(m => {
      if (m.envMap && m.userData.baseEnv != null) {
        m.envMapIntensity = m.userData.baseEnv * (1 - 0.80 * k);
      }
    });
    interiorLitWalls.forEach((m, i) => {
      m.emissiveIntensity = k * (i === 0 ? 0.92 : 0.72);
    });
    nightLitPanes.forEach(p => { p.visible = k > 0.22; });
    bulbMat.emissiveIntensity = 0.45 + k * 2.1;
    lanternPoolMat.opacity = k * 0.50;
    signWashBulbMat.emissiveIntensity = 0.10 + k * 2.2;
    signCrestPlateMat.emissiveIntensity = k * 0.24;
    signWashLight.intensity = k * 1.15;
    rearBulkheadBulb.color.setHex(k > 0.35 ? 0xffd573 : 0xdbe4ee);
    foyerLight.intensity = (0.25 + shutterCtrl.getOpen() * 0.65) + k * 0.45;
  }

  function stepArchitecture(t) {
    firCrownGroups.forEach(({ g, phase }) => {
      g.rotation.z = Math.sin(t * 1.15 + phase) * 0.012;
      g.rotation.x = Math.cos(t * 0.85 + phase) * 0.009;
    });
  }

  return {
    BLD,
    DOOR,
    bldgGroup,
    firCrownGroups,
    roofArduinoLed,
    roofArduino: roofArduinoObj,
    drawAyuWallScreen,
    shutter: shutterCtrl,
    syncNight,
    stepArchitecture,
  };
};
