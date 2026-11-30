/* SchoolMind — Phase 3 Road, Continuous Apron Ramp, Curbs, Pedestrian Access,
 * Pocket Orchard & Botanical Irrigated Yard (Three.js r128)
 */
window.createSchoolLandscape = function createSchoolLandscape(ctx) {
  'use strict';

  const {
    THREE, RC, HW, scene, campus, anchors, V, GY, TAU, rand, rr, lerp,
    G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane, zoneBadge, sensorPlaque, M,
  } = ctx;

  /* ---------------- 1. Analytic Road & Pedestrian Elevation Function ---------------- */
  // Street avenue surface Y = 0.030 (Z >= 20.40)
  // Vehicle Apron Ramp: X in [-1.45, +5.85], Z: 20.40 -> 12.90, smooth Hermite S-curve 0.030 -> GY + 0.015 (0.565)
  // Speed cushion at Z = 12.35 (gentle +0.024m rounded crest for speed control before barrier)
  // Campus Parking Lot & Bays P1/P2: Z in [-3.60, 12.90], Y = 0.565
  const STREET_Y = 0.030;
  const LOT_Y = GY + 0.015; // 0.565
  const RAMP_Z_BOT = 20.40;
  const RAMP_Z_TOP = 12.90;

  function smoothstep01(u) {
    const c = Math.max(0, Math.min(1, u));
    return c * c * (3 - 2 * c);
  }

  function getGroundY(x, z) {
    // Pedestrian walkway & ramp corridor (X in [-7.1, -3.8])
    if (x >= -7.10 && x <= -3.80 && z <= 20.40 && z >= -4.0) {
      if (z >= RAMP_Z_TOP) {
        const u = (RAMP_Z_BOT - z) / (RAMP_Z_BOT - RAMP_Z_TOP);
        return lerp(0.038, GY + 0.04, smoothstep01(u));
      }
      return GY + 0.04;
    }

    // Main Campus Parking Lot & Entry Apron (X in [-3.75, 11.45], Z <= 20.40)
    if (x >= -3.75 && x <= 11.45 && z <= RAMP_Z_BOT && z >= -3.65) {
      if (z > RAMP_Z_TOP) {
        const u = (RAMP_Z_BOT - z) / (RAMP_Z_BOT - RAMP_Z_TOP);
        return lerp(STREET_Y, LOT_Y, smoothstep01(u));
      }
      // Subtle chamfered speed-control cushion across entry lane (X in [-1.1, 5.5], Z ~ 12.35)
      if (x >= -1.15 && x <= 5.55 && Math.abs(z - 12.35) < 0.28) {
        const d = 1 - Math.abs(z - 12.35) / 0.28;
        return LOT_Y + 0.022 * smoothstep01(d);
      }
      return LOT_Y;
    }

    // Exterior city avenues (Z near 25, -46, -112, 98 or X near ±36, ±110)
    if (Math.abs(z - 25) <= 4.65 || Math.abs(x - 36) <= 4.65 || Math.abs(x + 36) <= 4.65) {
      return STREET_Y;
    }
    return STREET_Y;
  }

  /* ---------------- 2. Shared Curb, Paver, Tactile & Foliage Materials ---------------- */
  const curbGraniteMat = std(0xc6ccd2, {
    normalMap: RC.MATS.facadePlaster.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughness: 0.91,
    metalness: 0.01,
    envMap: RC.envTex,
    envMapIntensity: 0.08,
  });

  // Brick herringbone pedestrian paver texture
  const paverTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9db1c4'; g.fillRect(0, 0, w, h);
    const bw = 32, bh = 16;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const ox = c * bw + (r % 2 ? bw / 2 : 0);
        const oy = r * bh;
        const tone = 148 + (((r * 17 + c * 31) & 15) - 7);
        g.fillStyle = `rgb(${tone}, ${tone + 14}, ${tone + 28})`;
        g.fillRect(ox + 1, oy + 1, bw - 2, bh - 2);
      }
    }
  }, [2, 6]);
  const paverMat = std(0xffffff, { map: paverTex, roughness: 0.84 });

  // Tactile yellow ADA blistered curb-ramp warning tile
  const tactileTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#eab308'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fde047';
    for (let y = 12; y < h; y += 20) {
      for (let x = 12; x < w; x += 20) {
        g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill();
      }
    }
  }, [2, 1]);
  const tactileMat = std(0xffffff, { map: tactileTex, roughness: 0.65 });

  // Cast-iron stormwater drain grate texture
  const grateTex = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#1f262e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#525d6b'; g.lineWidth = 5;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#0b0f14';
    for (let x = 14; x < w - 10; x += 16) g.fillRect(x, 10, 8, h - 20);
  }, [3, 1]);
  const grateMat = std(0xffffff, { map: grateTex, roughness: 0.52, metalness: 0.68 });

  // Multi-tone natural orchard & shrub alpha-cutout leaf cluster variants (natural color variation!)
  function makeVariedLeafMat(hueShift, sat, val) {
    const tex = canvasTex(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU + rand() * 0.35;
        const d = 8 + rand() * 36;
        g.save();
        g.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d);
        g.rotate(a + Math.PI / 2);
        const c = new THREE.Color().setHSL(0.27 + hueShift + (rand() - 0.5) * 0.04, sat, val + (rand() - 0.5) * 0.08);
        g.fillStyle = '#' + c.getHexString();
        g.beginPath(); g.ellipse(0, 0, 9.5, 16.5, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(24,52,20,0.42)'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 12); g.stroke();
        g.restore();
      }
    });
    return std(0xffffff, {
      map: tex, alphaTest: 0.44, alphaToCoverage: true, transparent: false, side: THREE.DoubleSide,
      roughness: 0.78, metalness: 0.0,
    });
  }
  const leafMats = [
    RC.MATS.foliageCutout,
    makeVariedLeafMat(-0.025, 0.48, 0.36), // warmer olive-meadow green
    makeVariedLeafMat(0.022, 0.44, 0.30),  // deeper emerald-spruce shade
  ];

  const roadMeshes = []; // Tracked for exact downward tire-contact raycasting!
  const bollardBulbs = [];
  const bollardLights = [];
  const swayFoliage = [];
  const bollardPoolMat = new THREE.MeshBasicMaterial({
    map: RC.lightPoolTex, transparent: true, opacity: 0.0, depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
  });

  const roadGroup = new THREE.Group();
  scene.add(roadGroup);
  /* ---------------- 3. Continuous Sloped Vehicle Apron Ramp + Curbs + Speed Cushion ---------------- */
  {

    // 3A. Courtyard Surrounding Plaza Deck (terraced cleanly at Y = 0.012 to avoid coplanar flicker!)
    const plazaTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#cfd5dc'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,132,146,0.28)'; g.lineWidth = 2;
      for (let i = 0; i <= w; i += 64) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke();
      }
    }, [14, 9]);
    const plaza = mesh(new THREE.PlaneGeometry(56, 35).rotateX(-Math.PI / 2), std(0xffffff, { map: plazaTex, roughness: 0.88 }), 3.0, 0.012, 1.5, roadGroup, false);
    plaza.receiveShadow = true;
    roadMeshes.push(plaza);

    // 3B. True 3D Subdivided S-Curve Apron Ramp (X: -1.40..+5.80, Z: 20.40 -> 12.90, thickness 0.16u)
    const rampW = 7.20, rampCX = 2.20;
    const segZ = 28;
    const rampTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#4c535c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 24000; i++) {
        const dark = rand() < 0.53;
        g.fillStyle = dark ? `rgba(22,26,32,${0.13 + rand() * 0.18})` : `rgba(212,220,228,${0.05 + rand() * 0.11})`;
        g.fillRect(rand() * w, rand() * h, 2, 2);
      }
      // Subtle tire-wear tracks along entry & exit wheel paths
      g.fillStyle = 'rgba(28,32,38,0.14)';
      [0.34, 0.66].forEach(u => g.fillRect(w * u - 26, 0, 52, h));
      // Restrained bitumen crack-seal line
      g.strokeStyle = 'rgba(24,28,34,0.35)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(w * 0.22, h * 0.35); g.bezierCurveTo(w * 0.45, h * 0.38, w * 0.58, h * 0.31, w * 0.82, h * 0.34); g.stroke();
      // Edge lane stripes & dashed center line with slight realistic wear
      g.fillStyle = 'rgba(244,244,236,0.88)';
      g.fillRect(22, 0, 10, h);
      g.fillRect(w - 32, 0, 10, h);
      for (let y = 36; y < h - 30; y += 92) g.fillRect(w / 2 - 6, y, 12, 54);
    });
    const rampGeo = (() => {
      const geo = new THREE.PlaneGeometry(rampW, RAMP_Z_BOT - RAMP_Z_TOP, 4, segZ);
      geo.rotateX(-Math.PI / 2);
      // PlaneGeometry rotated -PI/2 has local Z in [-(L/2), +(L/2)]
      const L = RAMP_Z_BOT - RAMP_Z_TOP;
      const midZ = (RAMP_Z_BOT + RAMP_Z_TOP) / 2;
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const wz = midZ + pos.getZ(i);
        const u = (RAMP_Z_BOT - wz) / L;
        pos.setY(i, lerp(STREET_Y, LOT_Y, smoothstep01(u)));
      }
      geo.computeVertexNormals();
      return geo;
    })();
    const rampMat = std(0xffffff, {
      map: rampTex,
      normalMap: RC.MATS.asphaltFine.normalMap,
      normalScale: new THREE.Vector2(0.50, 0.50),
      roughness: 0.87,
    });
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    rampMesh.position.set(rampCX, 0, (RAMP_Z_BOT + RAMP_Z_TOP) / 2);
    rampMesh.receiveShadow = true;
    roadGroup.add(rampMesh);
    roadMeshes.push(rampMesh);

    // Flared Concrete Curb Cheeks / Side Retaining Wings along both sides of the Apron Ramp!
    [-1, 1].forEach(side => {
      const cx = rampCX + side * (rampW / 2 + 0.14);
      const wingShape = new THREE.Shape();
      // Side elevation in (Z, Y) extruded along X!
      wingShape.moveTo(RAMP_Z_BOT, 0.0);
      for (let s = 0; s <= segZ; s++) {
        const wz = lerp(RAMP_Z_BOT, RAMP_Z_TOP, s / segZ);
        const wy = lerp(0.06, LOT_Y + 0.13, smoothstep01(s / segZ));
        wingShape.lineTo(wz, wy);
      }
      wingShape.lineTo(RAMP_Z_TOP, 0.0);
      wingShape.closePath();
      const rawGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
      const pAttr = rawGeo.attributes.position;
      for (let i = 0; i < pAttr.count; i++) {
        const wz = pAttr.getX(i), wy = pAttr.getY(i), wx = pAttr.getZ(i) - 0.12;
        pAttr.setXYZ(i, wx, wy, wz);
      }
      rawGeo.computeVertexNormals();
      const wm = new THREE.Mesh(rawGeo, curbGraniteMat);
      wm.position.x = cx;
      wm.castShadow = wm.receiveShadow = true;
      roadGroup.add(wm);
    });

    // Stormwater Cast-Iron Trench Drain Grate across foot of Apron Ramp (Z = 20.18)
    const drain = mesh(new THREE.PlaneGeometry(rampW - 0.2, 0.36).rotateX(-Math.PI / 2), grateMat, rampCX, STREET_Y + 0.005, 20.18, roadGroup, false);
    drain.receiveShadow = true;

    // 3C. Zebra Crosswalks with Dropped Tactile ADA Curb Ramps & Official Road Signs!
    const crossX = -5.45;
    // Alternating crisp white & red-safety crosswalk stripes at Z = 25 avenue
    bvBox(3.7, 0.008, 8.6, std(0x992b2b, { roughness: 0.88 }), crossX, STREET_Y + 0.003, 25.0, roadGroup, 0.002, 1, false);
    for (let z = 21.1; z <= 28.9; z += 1.05) {
      const st = mesh(G('p3_zbStripe', () => new THREE.PlaneGeometry(3.5, 0.52).rotateX(-Math.PI / 2)), std(0xf4f4ec, { roughness: 0.75 }), crossX, STREET_Y + 0.009, z, roadGroup, false);
      st.receiveShadow = true;
    }
    // Secondary East Crosswalk (X = 14.5)
    for (let z = 21.2; z <= 28.8; z += 1.12) {
      mesh(G('p3_zbStripe', () => new THREE.PlaneGeometry(3.5, 0.52).rotateX(-Math.PI / 2)), std(0xf4f4ec, { roughness: 0.75 }), 14.5, STREET_Y + 0.006, z, roadGroup, false);
    }
    // Dropped ADA Curb Ramps + Yellow Tactile Blister Mats on North & South ends of West Crosswalk
    [20.05, 29.95].forEach((cz, idx) => {
      const tact = bvBox(2.9, 0.03, 0.65, tactileMat, crossX, 0.055, cz, roadGroup, 0.008, 1, false);
      tact.receiveShadow = true;
      // Flared concrete curb-cut cheeks flanking the dropped crossing
      [-1.68, 1.68].forEach(dx => {
        bvBox(0.32, 0.14, 1.4, curbGraniteMat, crossX + dx, 0.07, idx === 0 ? 19.3 : 30.7, roadGroup, 0.018, 1);
      });
    });

    // Official Kazakh Road Signs: Pedestrian Crossing (Blue Square + White Triangle) & School Speed 20 + Parking P!
    function makeRoadSign(x, z, yaw, drawFace) {
      const sg = new THREE.Group();
      sg.position.set(x, 0.14, z);
      sg.rotation.y = yaw;
      roadGroup.add(sg);
      RC.addContactShadow(sg, 0.65, 0.65, 0.34, 0.01);
      cyl(0.16, 0.19, 0.06, curbGraniteMat, 0, 0.03, 0, sg, 14);
      cyl(0.038, 0.038, 2.45, M.silver, 0, 1.25, 0, sg, 12);
      const tex = canvasTex(256, 256, drawFace);
      bvBox(0.68, 0.68, 0.035, M.silver, 0, 2.28, 0, sg, 0.012, 1);
      mesh(G('p3_signFace', () => new THREE.PlaneGeometry(0.64, 0.64)), basic(0xffffff, { map: tex }), 0, 2.28, 0.02, sg, false);
      mesh(G('p3_signFace', () => new THREE.PlaneGeometry(0.64, 0.64)), basic(0xffffff, { map: tex }), 0, 2.28, -0.02, sg, false).rotation.y = Math.PI;
    }

    // Pedestrian crossing sign on outer sidewalk edge next to crosswalk (keeps ramp sightline wide open!)
    makeRoadSign(-8.35, 20.35, 0.18, (g, w, h) => {
      g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.moveTo(w / 2, 34); g.lineTo(w - 30, h - 34); g.lineTo(30, h - 34); g.closePath(); g.fill();
      // Walking figure & stripes
      g.fillStyle = '#111827';
      g.beginPath(); g.arc(w / 2, 102, 14, 0, TAU); g.fill();
      g.lineWidth = 12; g.strokeStyle = '#111827'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w / 2, 118); g.lineTo(w / 2 - 4, 162); g.lineTo(w / 2 - 24, 198); g.stroke();
      g.beginPath(); g.moveTo(w / 2 - 4, 162); g.lineTo(w / 2 + 22, 198); g.stroke();
      g.beginPath(); g.moveTo(w / 2 - 24, 138); g.lineTo(w / 2 + 22, 142); g.stroke();
    });

    // Parking "P · МЕКТЕП" + Speed 20 sign at driveway entrance (right of apron, sightline clear!)
    makeRoadSign(6.45, 19.6, -0.2, (g, w, h) => {
      g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffffff'; g.font = '900 132px "Unbounded", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('P', w / 2 - 36, h / 2 - 10);
      // Red 20 km/h roundel
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(186, 92, 46, 0, TAU); g.fill();
      g.strokeStyle = '#dc2626'; g.lineWidth = 11; g.stroke();
      g.fillStyle = '#111827'; g.font = '800 38px Arial'; g.fillText('20', 186, 94);
      g.fillStyle = '#fde047'; g.font = '800 28px "Golos Text", Arial'; g.fillText('SCHOOLMIND', w / 2, h - 34);
    });

    // 3D. Sloped Herringbone Paver Pedestrian Approach Ramp (Z: 20.20 -> 9.70, X = -5.45) + Outer Retaining Curbs!
    {
      const pedW = 3.12;
      const pedSegs = 20;
      const pGeo = new THREE.PlaneGeometry(pedW, RAMP_Z_BOT - RAMP_Z_TOP, 2, pedSegs);
      pGeo.rotateX(-Math.PI / 2);
      const L = RAMP_Z_BOT - RAMP_Z_TOP, midZ = (RAMP_Z_BOT + RAMP_Z_TOP) / 2;
      const pAttr = pGeo.attributes.position;
      for (let i = 0; i < pAttr.count; i++) {
        const wz = midZ + pAttr.getZ(i);
        const u = (RAMP_Z_BOT - wz) / L;
        pAttr.setY(i, lerp(0.04, GY + 0.04, smoothstep01(u)));
      }
      pGeo.computeVertexNormals();
      const pedRamp = new THREE.Mesh(pGeo, paverMat);
      pedRamp.position.set(crossX, 0, midZ);
      pedRamp.receiveShadow = true;
      roadGroup.add(pedRamp);
      roadMeshes.push(pedRamp);

      // Upper landing connecting ramp top (Z = 12.90) into Zone 3 canopy (Z = 9.70)
      const pedTop = bvBox(pedW, 0.08, 3.35, paverMat, crossX, GY + 0.002, 11.28, roadGroup, 0.01, 1, false);
      pedTop.receiveShadow = true;
      roadMeshes.push(pedTop);

      // Retaining Curb Walls on the OUTSIDE of the pedestrian path + Outer Stainless Accessibility Handrail (avoids obscuring Zone 1 signage!)
      [-1, 1].forEach(s => {
        const rx = crossX + s * (pedW / 2 + 0.11);
        const topExtra = s === -1 ? 0.16 : 0.08;
        const rShape = new THREE.Shape();
        rShape.moveTo(RAMP_Z_BOT, 0.02);
        for (let k = 0; k <= pedSegs; k++) {
          const wz = lerp(RAMP_Z_BOT, RAMP_Z_TOP, k / pedSegs);
          const wy = lerp(0.11, GY + topExtra, smoothstep01(k / pedSegs));
          rShape.lineTo(wz, wy);
        }
        rShape.lineTo(RAMP_Z_TOP, 0.02);
        rShape.closePath();
        const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: 0.20, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 1 });
        const pa = rGeo.attributes.position;
        for (let i = 0; i < pa.count; i++) {
          pa.setXYZ(i, pa.getZ(i) - 0.10, pa.getY(i), pa.getX(i));
        }
        rGeo.computeVertexNormals();
        const rw = new THREE.Mesh(rGeo, curbGraniteMat);
        rw.position.x = rx;
        rw.castShadow = rw.receiveShadow = true;
        roadGroup.add(rw);

        if (s === -1) {
          // Outer stainless accessibility handrail along sloped walkway
          const railCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(rx, 0.92, RAMP_Z_BOT - 0.5),
            new THREE.Vector3(rx, 0.92 + (GY - 0.04) * 0.5, (RAMP_Z_BOT + RAMP_Z_TOP) / 2),
            new THREE.Vector3(rx, GY + 0.96, RAMP_Z_TOP + 0.2),
          ]);
          mesh(new THREE.TubeGeometry(railCurve, 12, 0.028, 10, false), M.silver, 0, 0, 0, roadGroup);
          [RAMP_Z_BOT - 0.5, (RAMP_Z_BOT + RAMP_Z_TOP) / 2, RAMP_Z_TOP + 0.2].forEach(pz => {
            const py = getGroundY(crossX, pz);
            cyl(0.025, 0.025, 0.88, M.silver, rx, py + 0.44, pz, roadGroup, 10);
          });
        }
      });
    }

    // 3E. Sculpted School Benches, Stone Planters & Illuminated Bollard Path Lights!
    function addSchoolBench(x, y, z, yaw) {
      const bg = new THREE.Group();
      bg.position.set(x, y, z);
      bg.rotation.y = yaw;
      roadGroup.add(bg);
      RC.addContactShadow(bg, 2.05, 0.85, 0.38, 0.01);
      // Cast-iron side frames + armrests
      [-0.78, 0.78].forEach(lx => {
        bvBox(0.07, 0.44, 0.54, M.darkMetal, lx, 0.22, 0, bg, 0.012, 1);
        bvBox(0.07, 0.46, 0.08, M.darkMetal, lx, 0.62, -0.22, bg, 0.012, 1);
        bvBox(0.07, 0.05, 0.48, M.darkMetal, lx, 0.62, -0.02, bg, 0.01, 1);
      });
      // 4 Oak seat slats + 3 Oak backrest slats
      [-0.18, -0.06, 0.06, 0.18].forEach(sz => {
        bvBox(1.76, 0.042, 0.095, M.wood, 0, 0.45, sz, bg, 0.008, 1);
      });
      [0.56, 0.70, 0.84].forEach(by => {
        bvBox(1.76, 0.09, 0.038, M.wood, 0, by, -0.24, bg, 0.008, 1);
      });
    }
    // Benches placed along courtyard promenade with open entrance sightlines
    addSchoolBench(-10.4, 0.012, 16.4, 0.22);
    addSchoolBench(9.8, 0.012, 16.4, -0.22);
    addSchoolBench(-9.6, 0.012, -16.8, Math.PI);

    // Stone Planters with Flowering Shrubs flanking outer plaza walk
    [[-13.6, 16.4], [13.4, 16.4]].forEach(([px, pz], pi) => {
      const pg = new THREE.Group();
      pg.position.set(px, 0.012, pz);
      roadGroup.add(pg);
      RC.addContactShadow(pg, 1.65, 1.65, 0.40, 0.01);
      bvBox(1.38, 0.48, 1.38, curbGraniteMat, 0, 0.24, 0, pg, 0.025, 2);
      bvBox(1.46, 0.07, 1.46, M.slate, 0, 0.49, 0, pg, 0.015, 1);
      box(1.22, 0.05, 1.22, M.soil, 0, 0.48, 0, pg, false);
      sph(0.36, M.greenDark, 0, 0.74, 0, pg, 12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const card = new THREE.Mesh(G('p3_leafCard', () => new THREE.PlaneGeometry(0.84, 0.84)), leafMats[i % 3]);
        card.position.set(Math.cos(a) * 0.24, 0.82, Math.sin(a) * 0.24);
        card.rotation.set(-0.35, -a + Math.PI / 2, 0.15);
        pg.add(card);
      }
      [[-0.22, 0.18], [0.24, -0.15], [-0.1, -0.25]].forEach(([fx, fz], fi) => {
        sph(0.085, std(pi ? 0xf472b6 : 0xfacc15, { roughness: 0.4 }), fx, 1.06, fz, pg, 8, false);
      });
    });

    // Illuminated Bollard Path Lights along pedestrian approach & plaza walk
    [
      [-7.35, 0.012, 16.8],
      [-3.55, 0.012, 16.8],
      [6.35, 0.012, 16.8],
      [11.6, 0.012, 16.8],
      [19.2, GY, 8.8],
      [19.2, GY, 0.2],
    ].forEach(([bx, by, bz], bi) => {
      const bg = new THREE.Group();
      bg.position.set(bx, by, bz);
      roadGroup.add(bg);
      RC.addContactShadow(bg, 0.55, 0.55, 0.36, 0.01);
      const bp = new THREE.Mesh(G('p8_bolPool', () => new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2)), bollardPoolMat);
      bp.position.y = 0.016;
      bp.renderOrder = 2;
      bg.add(bp);
      cyl(0.13, 0.15, 0.06, curbGraniteMat, 0, 0.03, 0, bg, 16);
      cyl(0.085, 0.095, 0.62, M.slateDark, 0, 0.36, 0, bg, 18);
      const bMat = std(0xfffbe6, { emissive: 0xffd275, emissiveIntensity: 0.25, roughness: 0.2, unique: true });
      bollardBulbs.push(bMat);
      cyl(0.082, 0.082, 0.18, bMat, 0, 0.76, 0, bg, 18, false);
      cyl(0.108, 0.096, 0.07, M.darkMetal, 0, 0.88, 0, bg, 18);
      if (bi < 3 && RC.hardwareProfile && RC.hardwareProfile.gpuClass === 'discrete') {
        const pl = new THREE.PointLight(0xffcf75, 0, 8.5, 1.8);
        pl.position.set(bx, by + 0.85, bz);
        scene.add(pl);
        bollardLights.push(pl);
      }
    });
  }

  /* ---------------- 4. Zone 1: Upgraded Entrance Lot, Real Curbs, Wheel-Stops & Speed Cushion ---------------- */
  const entranceFX = (() => {
    const eg = new THREE.Group();
    campus.add(eg);

    const LOT = { x0: -3.70, x1: 11.40, z0: -3.60, z1: 12.92 };
    const PPU = 96;
    const lotTex = canvasTex(Math.round((LOT.x1 - LOT.x0) * PPU), Math.round((LOT.z1 - LOT.z0) * PPU), (g, w, h) => {
      g.fillStyle = '#4c535c'; g.fillRect(0, 0, w, h);
      // Soft feathered radial tire-turn wear (replaces sharp rectangular patch!)
      const wearGr = g.createRadialGradient(w * 0.40, h * 0.62, 18, w * 0.40, h * 0.62, w * 0.26);
      wearGr.addColorStop(0.0, 'rgba(32,37,44,0.22)');
      wearGr.addColorStop(1.0, 'rgba(32,37,44,0.0)');
      g.fillStyle = wearGr;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 48000; i++) {
        const dark = rand() < 0.53;
        g.fillStyle = dark ? `rgba(24,28,34,${0.10 + rand() * 0.14})` : `rgba(214,222,230,${0.04 + rand() * 0.09})`;
        g.fillRect(rand() * w, rand() * h, 1.6, 1.6);
      }
      const X = x => (x - LOT.x0) * PPU;
      const Z = z => (z - LOT.z0) * PPU;

      // Subtle darker wheel-path wear along main entry lane X = 2.2
      g.fillStyle = 'rgba(26,30,36,0.13)';
      [1.45, 2.95].forEach(wx => g.fillRect(X(wx) - 24, Z(-2.5), 48, Z(12.8) - Z(-2.5)));

      // Painted road markings with slight realistic aggregate wear
      g.fillStyle = 'rgba(244,244,236,0.90)';
      for (let z = -3.0; z < 11.6; z += 1.5) g.fillRect(X(2.2) - 8, Z(z), 16, 0.82 * PPU);
      // Stop line safely ahead of barrier (Z = 12.05 -> 0.95m clearance to barrier at Z = 11.1!)
      g.fillRect(X(0.1), Z(11.85), X(5.4) - X(0.1), 16);

      g.strokeStyle = 'rgba(244,244,236,0.90)'; g.lineWidth = 10;
      [-1.4, 5.8].forEach(x => { g.beginPath(); g.moveTo(X(x), Z(-2.8)); g.lineTo(X(x), Z(12.2)); g.stroke(); });
      // Right bays P1 (Z: -0.6..3.2) and P2 (Z: 3.2..7.0)
      [-0.6, 3.2, 7.0].forEach(z => {
        g.beginPath(); g.moveTo(X(6.1), Z(z)); g.lineTo(X(11.0), Z(z)); g.stroke();
      });
      g.beginPath(); g.moveTo(X(6.1), Z(-0.6)); g.lineTo(X(6.1), Z(7.0)); g.stroke();

      // Dedicated Bicycle Parking Stencil Box (X: 6.4..10.6, Z: 7.9..10.4)
      g.strokeStyle = 'rgba(147,197,253,0.78)'; g.lineWidth = 6;
      g.strokeRect(X(6.5), Z(8.0), X(10.5) - X(6.5), Z(10.3) - Z(8.0));

      g.fillStyle = 'rgba(255,255,255,0.92)';
      g.font = '800 82px "Unbounded", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('P1', X(7.05), Z(1.3));
      g.fillText('P2', X(7.05), Z(5.1));
    });
    const lotNorm = RC.makeNormalMapFromHeight(128, 128, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3200; i++) {
        const v = 98 + ((rand() * 60) | 0);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.beginPath();
        g.arc(rand() * w, rand() * h, 1.1 + rand() * 0.8, 0, TAU);
        g.fill();
      }
    }, 0.90, [9, 10]);
    const lotPlane = mesh(
      new THREE.PlaneGeometry(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0).rotateX(-Math.PI / 2),
      std(0xffffff, { map: lotTex, normalMap: lotNorm, normalScale: new THREE.Vector2(0.24, 0.24), roughness: 0.88, envMap: RC.envTex, envMapIntensity: 0.10 }),
      (LOT.x0 + LOT.x1) / 2, LOT_Y, (LOT.z0 + LOT.z1) / 2, eg, false
    );
    lotPlane.receiveShadow = true;
    roadMeshes.push(lotPlane);

    // Real 3D Perimeter Concrete Curbs (0.14u high × 0.22u wide chamfered granite!) + Stormwater Drains
    bvBox(0.22, 0.14, 16.4, curbGraniteMat, -3.76, GY + 0.07, 4.65, eg, 0.02, 1);  // Left curb separating Zone 3 walk
    bvBox(0.22, 0.14, 16.4, curbGraniteMat, 11.42, GY + 0.07, 4.65, eg, 0.02, 1);  // Right curb separating Zone 5 garden
    bvBox(5.55, 0.14, 0.22, curbGraniteMat, 8.65, GY + 0.07, 12.86, eg, 0.02, 1);  // Front right planter curb
    // Stormwater gully grates along right curb gutter
    [0.0, 7.6].forEach(gz => {
      mesh(G('p3_lotGrate', () => new THREE.PlaneGeometry(0.42, 0.92).rotateX(-Math.PI / 2)), grateMat, 11.08, LOT_Y + 0.004, gz, eg, false);
    });

    // Yellow-and-Black Rubber Speed Cushion at Z = 12.35 (matches analytic getGroundY!)
    const cushionTex = canvasTex(256, 64, (g, w, h) => {
      for (let i = 0; i < 10; i++) {
        g.fillStyle = i % 2 ? '#eab308' : '#181c22';
        g.fillRect((i * w) / 10, 0, w / 10, h);
      }
    });
    const speedCushion = bvBox(5.8, 0.044, 0.52, std(0xffffff, { map: cushionTex, roughness: 0.72 }), 2.2, LOT_Y + 0.002, 12.35, eg, 0.018, 2);
    roadMeshes.push(speedCushion);

    // Front blue badge "1 КІРЕБЕРІС" (mounted cleanly on left island curb clear of ramp!)
    const badge = zoneBadge(1, 'КІРЕБЕРІС', 3.4, 0.64);
    badge.position.set(-2.55, GY + 0.40, 12.82);
    eg.add(badge);

    // Zone 1 High-Detail AI Webcam + HC-SR04 Ultrasonic Stand (modeled housings, acoustic mesh transducers, bracket & anchored cables!)
    const camStand = new THREE.Group();
    camStand.position.set(-2.35, LOT_Y, 10.6);
    eg.add(camStand);
    RC.addContactShadow(camStand, 1.75, 1.5, 0.44, 0.01);
    bvBox(1.36, 0.24, 1.16, M.darkMetal, 0, 0.12, 0, camStand, 0.028, 2);
    // 4 Corner anchor bolts grounding base onto tarmac
    [[-0.54, -0.44], [0.54, -0.44], [-0.54, 0.44], [0.54, 0.44]].forEach(([bx, bz]) => {
      cyl(0.026, 0.026, 0.05, M.silver, bx, 0.25, bz, camStand, 8, false);
    });
    // Mounted HC-SR04 Ultrasonic Sensor with paired T/R mesh cans + 4MHz crystal + 4-pin header!
    const entHcsr = HW.makeHCSR04({ scale: 1.24 });
    entHcsr.position.set(0, 0.68, 0.26);
    camStand.add(entHcsr);
    const entHcsrLed = entHcsr.userData.ledMat;
    // Vertical steel riser mast + cable clips + High-Detail 1080p AI Webcam!
    cyl(0.11, 0.14, 0.96, M.darkMetal, 0, 0.72, -0.06, camStand, 18);
    HW.addWallClip(camStand, 0, 0.98, -0.18, Math.PI, 1.0);
    const entCam = HW.makeWebcam({ scale: 1.22, pitch: 0.06 });
    entCam.position.set(0, 1.20, -0.04);
    camStand.add(entCam);
    const webLed = entCam.userData.pwrLed;
    const webAiLed = entCam.userData.aiLed;
    // Anchored USB cord & 4-wire HC-SR04 ribbon routed cleanly into the base junction box!
    HW.addRoutedWire(camStand, [[0, 1.48, -0.34], [0, 1.10, -0.26], [0, 0.52, -0.22], [0, 0.24, -0.22]], 0x1e293b, 0.024, 16);
    HW.addRibbonBundle(camStand, [[0, 0.36, 0.23], [0, 0.26, 0.12], [0, 0.23, -0.05]], [0xef4444, 0xfacc15, 0x38bdf8, 0x1e293b], 0.012);
    anchors.webcam = new THREE.Vector3(-2.35, GY + 2.5, 10.6);

    // Servo Barrier Pedestal + Visible Modeled SG90 Micro Servo & Rotating White Horn (wires kept 100% clear of boom!)
    const bBox = new THREE.Group();
    bBox.position.set(-0.45, LOT_Y, 11.1);
    eg.add(bBox);
    RC.addContactShadow(bBox, 1.35, 1.25, 0.44, 0.01);
    bvBox(0.86, 0.96, 0.76, M.slateDark, 0, 0.48, 0, bBox, 0.035, 2);
    bvBox(0.92, 0.14, 0.82, M.yellow, 0, 0.96, 0, bBox, 0.025, 2);
    // Visible SG90 Servo mounted on top cradle driving the barrier shaft (matching schoolmind-prototype.jpg!)
    const barrierServo = HW.makeSG90Servo({ scale: 0.92, wireStub: false });
    barrierServo.rotation.x = Math.PI / 2; // output shaft & white horn face +Z right on the boom hinge axis!
    barrierServo.position.set(0.20, 1.00, 0.22);
    bBox.add(barrierServo);
    // Protective clear acrylic inspection hood over SG90 servo + 3-wire servo ribbon routed down stationary pedestal back!
    const srvCover = box(0.68, 0.48, 0.56, M.acrylic, 0.08, 1.20, 0.05, bBox, false);
    srvCover.renderOrder = 3;
    HW.addRibbonBundle(bBox, [[0.44, 1.00, 0.14], [0.46, 0.82, -0.26], [0.36, 0.20, -0.32]], [0xf59e0b, 0xef4444, 0x78350f], 0.013, [0, 0, 1]);
    // Sub-curb armored conduit linking Barrier Pedestal <-> Webcam Stand!
    bvBox(1.85, 0.07, 0.08, M.slateDark, -1.40, LOT_Y + 0.035, 10.85, eg, 0.01, 1, false);

    const barrierPivot = RC.createPivot(-0.35, GY + 0.975, 11.1, eg);
    const stripeTex = canvasTex(256, 32, (g, w, h) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#ffffff' : '#dc2626';
        g.fillRect((i * w) / 8, 0, w / 8, h);
      }
    });
    bvBox(5.8, 0.18, 0.16, std(0xffffff, { map: stripeTex, roughness: 0.42 }), 2.90, 0, 0, barrierPivot, 0.02, 2);
    bvBox(0.18, 0.92, 0.18, M.darkMetal, 5.50, GY + 0.475, 11.1, eg, 0.02, 1);
    anchors.barrier = new THREE.Vector3(2.2, GY + 1.6, 11.1);

    // Dynamic "БОС: 2" LED Display Board behind P1 + Armored Conduit to Plinth!
    const freeTex = canvasTex(320, 144, () => {});
    cyl(0.08, 0.09, 1.5, M.darkMetal, 8.7, GY + 0.75, -2.0, eg, 16);
    bvBox(0.32, 0.24, 0.26, M.slateDark, 8.7, GY + 0.14, -2.12, eg, 0.015, 1); // I2C junction box at base
    HW.addRoutedWire(eg, [[8.7, GY + 1.38, -2.08], [8.7, GY + 0.80, -2.14], [8.7, GY + 0.24, -2.12]], 0x1e293b, 0.022, 12);
    bvBox(3.1, 1.35, 0.18, M.black, 8.7, GY + 2.05, -2.0, eg, 0.03, 2);
    mesh(new THREE.PlaneGeometry(2.85, 1.15), basic(0xffffff, { map: freeTex }), 8.7, GY + 2.05, -1.89, eg, false);
    let lastFreeKey = '';
    function drawFreeBoard(freeCount, hint) {
      const key = `${freeCount}|${hint || ''}`;
      if (key === lastFreeKey) return;
      lastFreeKey = key;
      const g = freeTex.ctx2d, w = 320, h = 144;
      g.fillStyle = '#071412'; g.fillRect(0, 0, w, h);
      g.strokeStyle = freeCount > 0 ? '#22c55e' : '#ef4444'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = freeCount > 0 ? '#4ade80' : '#ff6b5c';
      g.font = '800 58px "JetBrains Mono", "Unbounded", Arial';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`БОС: ${freeCount}`, w / 2, hint ? 54 : 74);
      if (hint) {
        g.fillStyle = '#93c5fd'; g.font = '700 28px "Golos Text", Arial';
        g.fillText(hint, w / 2, 110);
      }
      freeTex.needsUpdate = true;
    }
    drawFreeBoard(2);

    // P1 & P2 Parking Bays (WS2812B RGB LED markers + concrete wheel-stop chocks + high-detail HC-SR04 bay sensors!)
    const bays = [
      { id: 'P1', z: 1.3, occupied: false, guided: false, car: null },
      { id: 'P2', z: 5.1, occupied: false, guided: false, car: null },
    ];
    bays.forEach(b => {
      b.ledMat = basic(0x22c55e, { unique: true });
      // WS2812B Recessed RGB LED Bezel + Frosted Lens Ring (ahead of rear bumpers at X = 6.14!)
      cyl(0.24, 0.26, 0.045, M.darkMetal, 6.14, LOT_Y + 0.022, b.z, eg, 20);
      const wsRing = mesh(G('p7_wsRing', () => new THREE.TorusGeometry(0.18, 0.018, 8, 20)), M.silver, 6.14, LOT_Y + 0.046, b.z, eg, false);
      wsRing.rotation.x = Math.PI / 2;
      b.led = sph(0.145, b.ledMat, 6.14, LOT_Y + 0.06, b.z, eg, 16, false);
      b.padMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e, transparent: true, opacity: 0.22, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      });
      b.pad = mesh(G('pPadP3', () => new THREE.PlaneGeometry(4.5, 3.1).rotateX(-Math.PI / 2)), b.padMat, 8.55, LOT_Y + 0.008, b.z, eg, false);
      b.pad.renderOrder = 1;
      // Concrete wheel-stop curb chock inside bay (X = 10.34 -> inner face 10.25)
      bvBox(0.18, 0.11, 1.65, curbGraniteMat, 10.34, LOT_Y + 0.055, b.z, eg, 0.02, 1);
      // High-Detail HC-SR04 Bay Sensor on Flanged Post at X = 11.15 facing -X + Conduit Wire!
      cyl(0.12, 0.14, 0.05, M.darkMetal, 11.15, LOT_Y + 0.025, b.z, eg, 14);
      cyl(0.045, 0.045, 0.92, M.darkMetal, 11.15, LOT_Y + 0.46, b.z, eg, 12);
      const baySensor = HW.makeHCSR04({ scale: 0.88 });
      baySensor.rotation.y = -Math.PI / 2; // transducers face -X directly toward parked vehicle nose!
      baySensor.position.set(11.09, LOT_Y + 0.88, b.z);
      eg.add(baySensor);
      b.hcsrLed = baySensor.userData.ledMat;
      HW.addWallClip(eg, 11.19, LOT_Y + 0.48, b.z, Math.PI / 2, 0.8);
      HW.addRoutedWire(eg, [[11.12, LOT_Y + 0.65, b.z], [11.20, LOT_Y + 0.48, b.z], [11.24, LOT_Y + 0.12, b.z]], 0x1e293b, 0.018, 12);
    });

    // Reference-colored parked display vehicles at unified 1.0x real-world scale sitting flush on wheel contact plane (LOT_Y = 0.565)!
    const carSilver = V.makeCar({ type: 'sport', color: 0xcbd2db, stripe: 0x1e293b, plate: '070SPM02' });
    carSilver.position.set(-2.48, LOT_Y, 0.65);
    V.setVehicleLights(carSilver, { parked: true });
    eg.add(carSilver);

    const carRed = V.makeCar({ type: 'hatch', color: 0xdc2626, plate: '101RED02' });
    carRed.position.set(-2.48, LOT_Y, 5.65);
    V.setVehicleLights(carRed, { parked: true });
    eg.add(carRed);

    // Chrome Tubular Bicycle Rack + Parked Bicycle (unified 1.0x scale sitting flush on LOT_Y = 0.565!)
    [-0.55, 0.55].forEach(dx => {
      const hoop = mesh(G('p3_bikeHoop', () => new THREE.TorusGeometry(0.36, 0.026, 8, 20, Math.PI)), M.silver, 9.65 + dx, LOT_Y + 0.02, 9.2, eg);
      hoop.rotation.y = Math.PI / 2;
    });
    const parkedBike = V.makeCar({ type: 'bicycle', color: 0x1d4ed8, parked: true });
    parkedBike.position.set(8.45, LOT_Y, 9.20);
    parkedBike.rotation.y = Math.PI / 2;
    eg.add(parkedBike);

    // Recessed North Bus Lay-by Pocket (X: -22.6..-10.4, Z: 19.1..20.5) + Curbside School Bus (1.0x scale, facing westbound -PI/2 so right doors face school shelter!)
    const busLayby = mesh(new THREE.PlaneGeometry(12.2, 1.65).rotateX(-Math.PI / 2), RC.MATS.asphaltFine, -16.5, STREET_Y, 19.85, scene, false);
    busLayby.receiveShadow = true;
    roadMeshes.push(busLayby);
    bvBox(12.4, 0.14, 0.22, curbGraniteMat, -16.5, 0.07, 19.02, scene, 0.018, 1);
    const curbBus = V.makeCar({ type: 'bus', color: 0xf3cf2f, text: 'МЕКТЕП АВТОБУСЫ', plate: '001SCH02' });
    curbBus.position.set(-16.5, STREET_Y, 20.42);
    curbBus.rotation.y = -Math.PI / 2;
    V.setVehicleLights(curbBus, { parked: true });
    scene.add(curbBus);

    // Recessed South Curbside Arrival Waiting Bay (X: -14.0..-7.0, Z: 29.4..30.6) for the Explicit Preview Arrival Sedan!
    const waitLayby = mesh(new THREE.PlaneGeometry(7.2, 1.55).rotateX(-Math.PI / 2), RC.MATS.asphaltFine, -10.5, STREET_Y, 29.95, scene, false);
    waitLayby.receiveShadow = true;
    roadMeshes.push(waitLayby);
    bvBox(7.4, 0.14, 0.22, curbGraniteMat, -10.5, 0.07, 30.78, scene, 0.018, 1);
    // Dashed blue-white "КҮТУ · AI CLIP" road stencil marking the explicit preview vehicle waiting bay
    mesh(new THREE.PlaneGeometry(5.2, 0.10).rotateX(-Math.PI / 2), basic(0x60a5fa), -10.5, STREET_Y + 0.005, 29.75, scene, false);

    // Coherent Low Flowering Planter Bed along Front Right Edge (keeps entrance sightlines open!)
    bvBox(5.1, 0.24, 1.35, curbGraniteMat, 8.65, LOT_Y + 0.12, 11.75, eg, 0.025, 2);
    box(4.8, 0.06, 1.08, M.soil, 8.65, LOT_Y + 0.23, 11.75, eg, false);
    for (let i = 0; i < 5; i++) {
      const bx0 = 6.65 + i * 1.0;
      sph(0.26, i % 2 ? M.green : M.greenDark, bx0, LOT_Y + 0.36, 11.75, eg, 10);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + i;
        const lc = new THREE.Mesh(G('p3_leafSm', () => new THREE.PlaneGeometry(0.68, 0.68)), leafMats[(i + k) % 3]);
        lc.position.set(bx0 + Math.cos(a) * 0.18, LOT_Y + 0.44, 11.75 + Math.sin(a) * 0.16);
        lc.rotation.set(-0.35, -a + Math.PI / 2, 0.15);
        eg.add(lc);
      }
      // Coherent daisy/blossom cluster
      [-0.12, 0.12].forEach((ox, oi) => {
        sph(0.065, std(i < 2 ? 0xffffff : 0xf472b6, { roughness: 0.4 }), bx0 + ox, LOT_Y + 0.64, 11.75 + (oi ? 0.08 : -0.08), eg, 8, false);
      });
    }

    anchors.entrance = new THREE.Vector3(2.2, GY + 3.2, 11.2);
    return { eg, barrierPivot, barrierServo, webLed, webAiLed, entHcsrLed, drawFreeBoard, bays, carSilver, carRed, parkedBike, curbBus };
  })();

  /* ---------------- 5. Zone 5: Pocket Orchard & Botanical Irrigated Smart Eco-Yard ---------------- */
  // Helper: Sculpted Fruit Tree with Curved Tapered Trunk, Natural Forked Branches, Multi-Layer Canopy & Apples!
  const barkMat = std(0x5e412b, {
    normalMap: RC.MATS.asphaltFine.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.92,
  });
  const appleRedMat = std(0xd92d20, { roughness: 0.28, metalness: 0.04, envMap: RC.envTex, envMapIntensity: 0.45 });
  const appleGoldMat = std(0xf59e0b, { roughness: 0.32, metalness: 0.04, envMap: RC.envTex, envMapIntensity: 0.40 });

  function addOrchardTree(parent, x, y, z, scale = 1.0, seed = 0) {
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    tg.rotation.y = seed * 1.7;
    tg.scale.setScalar(scale);
    parent.add(tg);
    RC.addContactShadow(tg, 2.3, 2.3, 0.40, 0.015);

    // Tapered organic trunk built from 5 stacked slightly curved segments + root flare
    cyl(0.15, 0.24, 0.28, barkMat, 0, 0.14, 0, tg, 12);
    const trunkPts = [
      [0, 0.22, 0],
      [0.05, 0.72, 0.03],
      [-0.03, 1.25, -0.02],
      [0.02, 1.72, 0.02],
    ];
    for (let i = 0; i < trunkPts.length - 1; i++) {
      const A = new THREE.Vector3(...trunkPts[i]), B = new THREE.Vector3(...trunkPts[i + 1]);
      const rBot = lerp(0.15, 0.085, i / 3), rTop = lerp(0.15, 0.085, (i + 1) / 3);
      const seg = cyl(rTop, rBot, A.distanceTo(B) + 0.04, barkMat, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, tg, 10);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    }

    // 4 Natural Forked Primary Branches + Multi-Layered Leaf Canopy Clusters + Sparse Fruit Inside Canopy!
    const branchSpecs = [
      { end: [0.68, 2.35, 0.32], r: 0.72 },
      { end: [-0.64, 2.42, 0.38], r: 0.68 },
      { end: [0.22, 2.58, -0.62], r: 0.70 },
      { end: [-0.28, 2.75, 0.05], r: 0.65 },
    ];
    branchSpecs.forEach((bs, bi) => {
      const start = new THREE.Vector3(0.01, 1.58 + (bi % 2) * 0.14, 0.01);
      const end = new THREE.Vector3(...bs.end);
      const mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.12, 0));
      const bCurve = new THREE.CatmullRomCurve3([start, mid, end]);
      mesh(new THREE.TubeGeometry(bCurve, 8, 0.052, 8, false), barkMat, 0, 0, 0, tg);

      const crownPiv = RC.createPivot(end.x, end.y, end.z, tg);
      swayFoliage.push({ g: crownPiv, phase: seed * 2.1 + bi * 1.3 });
      // Deep shadow core + 9 layered outer alpha-cutout botanical leaf cluster sprigs (no smooth plastic sphere peeking!)
      sph(bs.r * 0.30, std(0x23441e, { roughness: 0.96 }), 0, -0.04, 0, crownPiv, 8, false);
      for (let k = 0; k < 9; k++) {
        const a = (k / 7) * TAU + bi * 0.8;
        const isCrown = k >= 7;
        const elev = isCrown ? 0.30 + (k - 7) * 0.14 : (k % 3 - 1) * 0.22;
        const rad = isCrown ? bs.r * 0.24 : bs.r * 0.56;
        const card = new THREE.Mesh(G('p3_orchLeaf', () => new THREE.PlaneGeometry(0.98, 0.98)), leafMats[(bi + k) % 3]);
        card.position.set(
          Math.cos(a) * rad,
          elev,
          Math.sin(a) * rad
        );
        card.rotation.set(isCrown ? -1.05 + (k - 7) * 0.4 : -0.45 + elev * 0.5, -a + Math.PI / 2, (k % 2 ? 1 : -1) * 0.22);
        crownPiv.add(card);
      }

      // 2 Sparse Apples Tucked INSIDE the Lower Canopy (underneath the leaf crown!)
      [-1, 1].forEach((s, ai) => {
        const ax = end.x * 0.82 + s * 0.18;
        const ay = end.y - bs.r * 0.36 - ai * 0.08;
        const az = end.z * 0.82 + (ai ? -0.15 : 0.15);
        sph(0.068, (bi + ai + seed) % 3 === 0 ? appleGoldMat : appleRedMat, ax, ay, az, tg, 10, false);
      });
    });

    return tg;
  }

  // Add 1 Pocket Orchard Tree on Left Courtyard Lawn (clear of Zone 2 & Zone 3 sightlines!)
  addOrchardTree(scene, -20.5, 0.012, 12.6, 1.12, 1);

  const yardFX = (() => {
    const yg = new THREE.Group();
    yg.position.set(14.6, GY, 4.5);
    campus.add(yg);

    // Retained Granite Garden Border + Rich Moisture-Reactive Soil + Stepping-Stone Path + Stone Bin Pad!
    const soilMat = M.soil.clone();
    bvBox(6.2, 0.32, 15.8, curbGraniteMat, 0, 0.16, 0, yg, 0.03, 2);
    bvBox(6.3, 0.06, 15.9, M.slate, 0, 0.33, 0, yg, 0.015, 1, false);
    const soilMesh = box(5.7, 0.18, 15.2, soilMat, 0, 0.31, 0, yg, false);
    soilMesh.receiveShadow = true;

    // 4 Cultivated Irrigated Soil Ridges in Center Bed (Z: 1.4 .. 5.8, X: -2.3 .. +0.1)
    [2.1, 3.0, 3.9, 4.8].forEach(rz => {
      bvBox(2.2, 0.08, 0.42, soilMat, -1.1, 0.41, rz, yg, 0.025, 1, false);
    });

    // Clean Stone Flagstone Pad under Smart Waste Bin & Stepping Stones for Student Gardener!
    bvBox(2.35, 0.06, 2.35, curbGraniteMat, 1.40, 0.41, 3.10, yg, 0.015, 1);
    [[-0.2, 1.1], [0.2, -0.4], [0.1, -1.6]].forEach(([sx, sz]) => {
      cyl(0.38, 0.40, 0.05, curbGraniteMat, sx, 0.41, sz, yg, 12);
    });

    // Blue badge "5 АУЛА" & front plaque "Ылғал · Жаңбыр · DHT22 · HC-SR04"
    const badge = zoneBadge(5, 'АУЛА', 3.5, 0.86);
    badge.position.set(0.2, 0.72, 8.02); yg.add(badge);
    const plaque = sensorPlaque('Ылғал · Жаңбыр · DHT22 · HC-SR04', 5.8, 0.52);
    plaque.position.set(0, 0.28, 8.62); yg.add(plaque);

    // Pocket Orchard inside Zone 5 North Section (2 Varied Fruit Trees at Z = -5.6 & Z = -1.3, keeping front open!)
    addOrchardTree(yg, 1.35, 0.40, -5.6, 0.96, 2);
    addOrchardTree(yg, -1.55, 0.40, -5.8, 0.86, 3);

    // Coherent Flowering Beds & Varied-Height Perennials (grouped color drifts along irrigated rows & front border!)
    const flowerDrifts = [
      // Irrigated row crops & blossoms
      { x: -1.85, z: 2.1, c: 0xf472b6, s: 0.72 },
      { x: -1.10, z: 2.1, c: 0xf472b6, s: 0.78 },
      { x: -0.35, z: 2.1, c: 0xfb7185, s: 0.68 },
      { x: -1.85, z: 3.0, c: 0xfacc15, s: 0.74 },
      { x: -0.35, z: 3.0, c: 0xfacc15, s: 0.70 },
      { x: -1.85, z: 4.8, c: 0xffffff, s: 0.76 },
      { x: -1.10, z: 4.8, c: 0xc084fc, s: 0.80 },
      { x: -0.35, z: 4.8, c: 0xc084fc, s: 0.72 },
      // Front low floral border (Z = 6.4)
      { x: -2.0, z: 6.4, c: 0xf472b6, s: 0.82 },
      { x: -0.8, z: 6.4, c: 0xffffff, s: 0.75 },
      { x: 0.4, z: 6.4, c: 0xfacc15, s: 0.78 },
      { x: 1.6, z: 6.4, c: 0xfb7185, s: 0.80 },
    ];
    flowerDrifts.forEach((fd, i) => {
      sph(0.22 * fd.s, i % 2 ? M.green : M.greenDark, fd.x, 0.52, fd.z, yg, 10);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + i * 0.5;
        const lc = new THREE.Mesh(G('p3_bedLeaf', () => new THREE.PlaneGeometry(0.62, 0.62)), leafMats[(i + k) % 3]);
        lc.position.set(fd.x + Math.cos(a) * 0.14, 0.58 * fd.s + 0.18, fd.z + Math.sin(a) * 0.14);
        lc.rotation.set(-0.4, -a + Math.PI / 2, 0.18);
        yg.add(lc);
      }
      // 3 blossom heads on slender green stems
      [[-0.08, -0.06], [0.09, 0.05], [0.0, 0.09]].forEach(([ox, oz], bi) => {
        const bh = 0.76 + bi * 0.06;
        cyl(0.012, 0.015, 0.24, M.greenDark, fd.x + ox, bh - 0.12, fd.z + oz, yg, 6, false);
        sph(0.068, std(fd.c, { roughness: 0.38 }), fd.x + ox, bh, fd.z + oz, yg, 8, false);
      });
    });

    // Soil Moisture Fork Probe (YL-69 Gold-Plated Tines + LM393 Comparator Module + Anchored Conduit Cable!)
    const probe = new THREE.Group();
    probe.position.set(-1.10, 0.45, 3.9);
    yg.add(probe);
    bvBox(0.52, 0.28, 0.06, M.pcbBlue, 0, 0.56, 0, probe, 0.012, 1);
    [-0.14, 0.14].forEach(x => {
      box(0.095, 0.68, 0.028, HW.goldPinMat, x, 0.16, 0, probe);
      box(0.045, 0.58, 0.032, M.pcbBlue, x, 0.20, 0, probe, false);
    });
    // Stake-mounted LM393 Comparator Module beside YL-69 fork + 2-wire bridge & ground conduit!
    cyl(0.02, 0.02, 0.65, M.darkMetal, 0.44, 0.30, 0.08, probe, 8);
    const soilComp = HW.makeLM393Comparator('YL-69', 0.88);
    soilComp.position.set(0.44, 0.56, 0.10);
    probe.add(soilComp);
    const soilLed = soilComp.userData.trigLed; // Mesh whose .material.color syncs with soil dryness!
    HW.addRibbonBundle(probe, [[0.18, 0.66, 0], [0.32, 0.74, 0.06], [0.44, 0.76, 0.09]], [0xef4444, 0x1e293b], 0.011);
    HW.addRoutedWire(yg, [[-0.66, 0.72, 4.0], [-0.66, 0.46, 3.2], [-0.88, 0.45, 1.4], [-0.88, 0.82, 0.4]], 0x1e293b, 0.018, 16);

    // Complete Irrigation Assembly: Elevated Reservoir -> 5V Relay Box -> Submerged Centrifugal Pump -> Hose -> Drip Manifold!
    const tankG = new THREE.Group();
    tankG.position.set(-1.75, 0.40, 0.25);
    yg.add(tankG);
    RC.addContactShadow(tankG, 1.95, 1.85, 0.42, 0.01);
    // Steel 4-leg stand (0.28u high) elevating reservoir above soil
    [[-0.68, -0.62], [0.68, -0.62], [-0.68, 0.62], [0.68, 0.62]].forEach(([lx, lz]) => {
      bvBox(0.08, 0.28, 0.08, M.darkMetal, lx, 0.14, lz, tankG, 0.01, 1);
    });
    bvBox(1.62, 0.08, 1.52, M.slateDark, 0, 0.30, 0, tankG, 0.015, 1);
    // Clear-Lid Waterproof Enclosure with Modeled 5V Songle Relay Module mounted on tank stand side!
    bvBox(0.38, 0.56, 0.62, M.slateDark, 0.90, 0.56, 0, tankG, 0.015, 1);
    const relayMod = HW.makeRelayModule(0.68);
    relayMod.rotation.z = -Math.PI / 2;
    relayMod.position.set(1.06, 0.56, 0);
    tankG.add(relayMod);
    const pumpRelayLed = relayMod.userData.actLed;
    box(0.06, 0.52, 0.58, M.acrylic, 1.24, 0.56, 0, tankG, false).renderOrder = 3;
    // Submerged 5V Mini Centrifugal Water Pump (cylindrical motor + slotted strainer + brass barb hose adapter + power wire!)
    cyl(0.22, 0.22, 0.38, M.white, 0, 0.53, 0, tankG, 20);
    cyl(0.23, 0.23, 0.10, M.slateDark, 0, 0.38, 0, tankG, 18);
    cyl(0.055, 0.055, 0.96, HW.brassMat, 0, 1.18, 0, tankG, 14, false);
    cyl(0.075, 0.075, 0.06, M.silver, 0, 1.66, 0, tankG, 14, false); // stainless hose clamp!
    HW.addRoutedWire(tankG, [[0.92, 0.76, 0.16], [0.62, 1.82, 0.16], [0.16, 1.82, 0.10], [0.12, 0.62, 0.08]], 0xef4444, 0.014, 14);
    // Ordered inner water volume (renderOrder = 2) + 5 physical clear acrylic walls (renderOrder = 3)
    const waterMesh = box(1.38, 1.05, 1.32, M.water, 0, 0.84, 0, tankG, false);
    waterMesh.renderOrder = 2;
    [
      [1.54, 1.44, 0.05, 0, 1.04, 0.72],
      [1.54, 1.44, 0.05, 0, 1.04, -0.72],
      [0.05, 1.44, 1.40, -0.76, 1.04, 0],
      [0.05, 1.44, 1.40, 0.76, 1.04, 0],
      [1.56, 0.05, 1.48, 0, 1.76, 0],
    ].forEach(([pw, ph, pd, px, py, pz]) => {
      const p = box(pw, ph, pd, M.acrylic, px, py, pz, tankG, false);
      p.renderOrder = 3;
    });

    // Clear Supply Hose from Reservoir Top Outlet -> Supported by Pipe Stanchion -> Horizontal Drip Irrigation Bar!
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.75, 2.08, 0.25),
      new THREE.Vector3(-1.68, 2.38, 0.95),
      new THREE.Vector3(-1.35, 1.65, 1.75),
      new THREE.Vector3(-1.10, 1.05, 2.10),
    ]);
    const hoseM = mesh(new THREE.TubeGeometry(hoseCurve, 22, 0.062, 12, false), M.glassBlue, 0, 0, 0, yg, false);
    hoseM.renderOrder = 2;
    // Stainless support stanchion with pipe clamp at Z = 1.75
    cyl(0.025, 0.025, 1.28, M.silver, -1.35, 1.04, 1.75, yg, 10);
    // Horizontal Drip Manifold Pipe spanning rows Z = 2.0 .. 4.9 with 4 Brass Spray Nozzles & Support Stakes!
    cyl(0.038, 0.038, 3.0, M.pcbBlue, -1.10, 1.05, 3.45, yg, 12).rotation.x = Math.PI / 2;
    [2.1, 4.8].forEach(sz => cyl(0.022, 0.022, 0.68, M.darkMetal, -1.10, 0.72, sz, yg, 8));
    const nozzleZ = [2.1, 3.0, 3.9, 4.8];
    nozzleZ.forEach(nz => {
      cyl(0.032, 0.020, 0.09, std(0xd4a238, { metalness: 0.75, roughness: 0.28 }), -1.10, 0.99, nz, yg, 10, false);
    });

    // Animated Water Spray Droplets emerging directly from the 4 Drip Manifold Nozzles!
    const sprayDrops = [];
    const dropMat = basic(0x38bdf8);
    for (let i = 0; i < 24; i++) {
      const nz = nozzleZ[i % 4];
      const d = sph(0.048, dropMat, -1.10, 0.95, nz, yg, 8, false);
      d.visible = false;
      d.userData = { phase: (i / 24), nz, vx: rr(-0.45, 0.45), vz: rr(-0.22, 0.22) };
      sprayDrops.push(d);
    }

    // Louvered Weather Shelter + High-Detail DHT22 (AM2302) + Tilted YL-83 Rain Grid & LM393 Comparator!
    const wh = new THREE.Group();
    wh.position.set(-1.55, 0.40, -2.6);
    yg.add(wh);
    RC.addContactShadow(wh, 1.4, 1.4, 0.38, 0.01);
    cyl(0.22, 0.26, 0.06, curbGraniteMat, 0, 0.03, 0, wh, 16);
    cyl(0.085, 0.105, 2.25, M.silver, 0, 1.15, 0, wh, 16);
    bvBox(1.32, 1.26, 1.16, M.white, 0, 2.72, 0, wh, 0.025, 2);
    const rLeft = bvBox(1.12, 0.12, 1.46, M.white, -0.44, 3.62, 0, wh, 0.018, 1); rLeft.rotation.z = 0.60;
    const rRight = bvBox(1.12, 0.12, 1.46, M.white, 0.44, 3.62, 0, wh, 0.018, 1); rRight.rotation.z = -0.60;
    const yardDht = HW.makeDHT22(0.86);
    yardDht.position.set(0, 2.72, 0.52);
    wh.add(yardDht);
    HW.addRoutedWire(wh, [[0, 2.24, 0.40], [0, 1.95, 0.12], [0, 0.20, 0.09]], 0x334155, 0.018, 14);

    // Rain Sensor YL-83 with Interdigitated Nickel Sensing Grid on Side Support Arm + LM393 Comparator Module!
    bvBox(0.68, 0.06, 0.08, M.darkMetal, 0.46, 2.08, 0.15, wh, 0.01, 1);
    const rainTex = canvasTex(128, 160, (g, w, h) => {
      g.fillStyle = '#1b4b8a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e2e8f0'; g.lineWidth = 5;
      for (let y = 14; y < h - 14; y += 12) {
        g.beginPath(); g.moveTo(12, y); g.lineTo(w - 18, y); g.stroke();
      }
      g.fillRect(10, 10, 6, h - 20);
      g.fillRect(w - 16, 10, 6, h - 20);
    });
    const rainPlate = bvBox(0.76, 0.05, 0.94, std(0xffffff, { map: rainTex, roughness: 0.30, metalness: 0.50 }), 0.98, 2.15, 0.15, wh, 0.012, 1);
    rainPlate.rotation.z = -0.35;
    const rainComp = HW.makeLM393Comparator('YL-83', 0.80);
    rainComp.position.set(0.24, 1.72, 0.16);
    wh.add(rainComp);
    const rainLed = rainComp.userData.trigLed;
    HW.addRibbonBundle(wh, [[0.65, 2.18, 0.15], [0.42, 2.02, 0.16], [0.24, 1.90, 0.16]], [0x38bdf8, 0x1e293b], 0.011);

    // Falling 3D Rain Streaks over Zone 5
    const rainDrops = [];
    const rainMat = basic(0x93c5fd, { transparent: true, opacity: 0.72, depthWrite: false });
    for (let i = 0; i < 48; i++) {
      const r = box(0.032, 0.62, 0.032, rainMat, rr(-2.8, 2.8), rr(0.6, 8.5), rr(-6.5, 6.5), yg, false);
      r.visible = false;
      rainDrops.push(r);
    }

    // Solar Panel (6V 2W) on Flanged Mast with Tilt Bracket, MPPT Charge Box & Ground Conduit!
    const sol = new THREE.Group();
    sol.position.set(1.50, 0.40, -2.5);
    yg.add(sol);
    RC.addContactShadow(sol, 1.6, 1.6, 0.38, 0.01);
    cyl(0.22, 0.26, 0.06, curbGraniteMat, 0, 0.03, 0, sol, 16);
    cyl(0.08, 0.10, 2.25, M.darkMetal, 0, 1.15, 0, sol, 16);
    bvBox(0.36, 0.46, 0.26, M.slate, 0, 1.35, -0.16, sol, 0.015, 1); // MPPT solar controller box
    const solTex = canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = '#10264a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#93c5fd'; g.lineWidth = 3;
      for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });
    const solHead = RC.createPivot(0, 2.30, 0, sol);
    solHead.rotation.x = 0.45;
    bvBox(2.14, 0.09, 1.58, M.silver, 0, 0, 0, solHead, 0.018, 2);
    mesh(G('p3_solFace', () => new THREE.PlaneGeometry(1.98, 1.42).rotateX(-Math.PI / 2)), std(0xffffff, { map: solTex, roughness: 0.22, metalness: 0.42 }), 0, 0.048, 0, solHead, false);
    // Conduit linking Solar Mast -> Weather Shelter -> Reservoir Relay Box
    bvBox(3.05, 0.07, 0.07, M.slateDark, -0.02, 0.44, -2.55, yg, 0.01, 1, false);
    bvBox(0.07, 0.07, 2.65, M.slateDark, -0.88, 0.44, -1.20, yg, 0.01, 1, false);

    // Green Smart Trash Bin resting squarely on the Stone Flagstone Pad (Y = 0.44)!
    const binG = new THREE.Group();
    binG.position.set(1.40, 0.44, 3.10);
    yg.add(binG);
    RC.addContactShadow(binG, 1.95, 1.85, 0.44, 0.01);
    bvBox(1.52, 2.02, 1.38, M.green, 0, 1.01, 0, binG, 0.04, 2);
    bvBox(0.56, 0.08, 0.18, M.darkMetal, 0, 0.06, 0.74, binG, 0.01, 1); // foot pedal detail
    const rec = textPlane([{ t: '♻', c: '#ffffff' }], 0.8, 0.8, { w: 128, h: 128, font: '700 84px Arial' });
    rec.position.set(0, 0.92, 0.71); binG.add(rec);
    const binLid = RC.createPivot(0, 2.04, -0.68, binG);
    bvBox(1.66, 0.16, 1.52, M.greenDark, 0, 0.08, 0.68, binLid, 0.03, 2);
    // Molded protective sensor hood cowl atop lid housing the paired HC-SR04 transducers (matching schoolmind-prototype.jpg!)
    bvBox(1.26, 0.10, 0.68, M.greenDark, 0, 0.56, 1.08, binLid, 0.025, 2);
    [-0.57, 0.57].forEach(hx => bvBox(0.12, 0.36, 0.64, M.greenDark, hx, 0.34, 1.08, binLid, 0.02, 1));
    bvBox(1.24, 0.36, 0.10, M.greenDark, 0, 0.34, 0.78, binLid, 0.02, 1);
    const binHcsr = HW.makeHCSR04({ scale: 0.96 });
    binHcsr.position.set(0, 0.35, 1.18);
    binLid.add(binHcsr);
    const trashLed = sph(0.13, basic(0x22c55e, { unique: true }), 0, 0.66, 1.08, binLid, 14, false);
    const binHcsrLed = binHcsr.userData.ledMat;
    // Flexible hinge-loop harness routed from HC-SR04 along lid underside to the REAR HINGE (-0.68) and down rear conduit!
    HW.addRoutedWire(binLid, [[0, 0.16, 1.10], [0, 0.05, 0.25], [0, 0.02, -0.02]], 0x1e293b, 0.018, 12);
    HW.addRoutedWire(binG, [[0, 2.02, -0.74], [0, 1.05, -0.75], [0, 0.05, -0.75]], 0x1e293b, 0.020, 12);
    bvBox(1.55, 0.06, 0.06, M.slateDark, 0.62, 0.44, 2.32, yg, 0.008, 1, false);

    // Student standing cleanly on stepping stone (Y = 0.435)!
    const gardener = V.makePerson({ top: 0x0ea5e9, bottom: 0x1e293b, backpack: 0xf3cf2f, scale: 0.92 });
    gardener.position.set(0.20, 0.435, -0.40);
    gardener.rotation.y = -0.7;
    yg.add(gardener);

    anchors.yard = new THREE.Vector3(14.6, GY + 4.4, 4.5);
    return { yg, soilMat, soilLed, pumpRelayLed, rainLed, waterMesh, sprayDrops, rainDrops, binLid, trashLed, binHcsrLed, gardener };
  })();

  function syncNight(k) {
    bollardBulbs.forEach(m => { m.emissiveIntensity = 0.22 + k * 1.85; });
    bollardLights.forEach(l => { l.intensity = k * 0.95; });
    bollardPoolMat.opacity = k * 0.44;
  }

  function stepLandscape(t) {
    for (let i = 0; i < swayFoliage.length; i++) {
      const s = swayFoliage[i];
      s.g.rotation.z = Math.sin(t * 1.45 + s.phase) * 0.024 + Math.sin(t * 2.9 + s.phase * 1.7) * 0.008;
      s.g.rotation.x = Math.cos(t * 1.15 + s.phase) * 0.018;
    }
  }

  return {
    STREET_Y,
    LOT_Y,
    RAMP_Z_BOT,
    RAMP_Z_TOP,
    getGroundY,
    roadGroup,
    roadMeshes,
    swayFoliage,
    entranceFX,
    yardFX,
    syncNight,
    stepLandscape,
  };
};
