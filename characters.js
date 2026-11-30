/* SchoolMind — Phase 5 Natural Articulated People, Stride-Locked Kinematics,
 * Ergonomic RFID Reach, Seated Classroom/Cafeteria Poses & Refined AYU Mascot Robot
 * Unscaled canonical adult height = 1.72 m (feet soles flush at Y = 0.000).
 */
window.createSchoolCharacters = function createSchoolCharacters(ctx) {
  'use strict';

  const { THREE, RC, canvasTex, textPlane, G, std, basic, mesh, box, bvBox, cyl, sph, M, lerp, TAU } = ctx;
  const envTex = RC.envTex;

  /* ---------------- 1. Natural Skin, Eye, Hair & Clothing Fabric Palettes ---------------- */
  const SKIN_TONES = [0xf2c6a0, 0xe8b48a, 0xdca176, 0xf5cfb0, 0xcfa07a];
  const HAIR_TONES = [0x1c1512, 0x2c1e16, 0x3f2a1d, 0x15181e, 0x523724];
  const IRIS_TONES = [0x3b2618, 0x4f3824, 0x261c16, 0x3d5245, 0x5b4328];

  const SCLERA_MAT = RC.pbr(0xf8fafc, { roughness: 0.22, metalness: 0.0 });
  const PUPIL_MAT = RC.pbr(0x0b0e13, { roughness: 0.14, metalness: 0.05 });
  const LIP_MAT = RC.pbr(0xc0766c, { roughness: 0.52, metalness: 0.0 });
  const SOLE_RUBBER = RC.pbr(0xe5e9f0, { roughness: 0.78, metalness: 0.0 });
  const SOLE_DARK = RC.pbr(0x272c35, { roughness: 0.82, metalness: 0.0 });
  const SHIRT_WHITE = RC.pbr(0xf4f6fa, { roughness: 0.80, metalness: 0.0 });
  const GLASS_FRAME = RC.pbr(0x1f242d, { roughness: 0.28, metalness: 0.72 });
  const GLASS_LENS = RC.pbr(0xdbeafe, {
    roughness: 0.06, metalness: 0.12, transparent: true, opacity: 0.28, depthWrite: false,
  });

  // Subtle fabric micro-weave normal map shared by clothing (prevents plastic sheen on jackets/trousers!)
  const fabricNormal = RC.makeNormalMapFromHeight(64, 64, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#929292';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
    g.fillStyle = '#6e6e6e';
    for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 2, h);
  }, 0.55, [8, 8]);

  const fabricCache = new Map();
  function fabricMat(color, rough = 0.84) {
    const key = `${color}_${rough}`;
    if (!fabricCache.has(key)) {
      fabricCache.set(key, new THREE.MeshStandardMaterial({
        color,
        roughness: rough,
        metalness: 0.0,
        normalMap: fabricNormal,
        normalScale: new THREE.Vector2(0.18, 0.18),
      }));
    }
    return fabricCache.get(key);
  }

  const skinCache = new Map();
  function skinMat(color) {
    if (!skinCache.has(color)) {
      skinCache.set(color, RC.pbr(color, { roughness: 0.55, metalness: 0.0 }));
    }
    return skinCache.get(color);
  }

  const hairCache = new Map();
  function hairMat(color, doubleSide = false) {
    const key = `${color}_${doubleSide ? 1 : 0}`;
    if (!hairCache.has(key)) {
      hairCache.set(key, RC.pbr(color, {
        roughness: 0.64,
        metalness: 0.04,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      }));
    }
    return hairCache.get(key);
  }

  // Printed SchoolMind student/staff MIFARE RFID card texture
  const rfidCardTex = canvasTex(128, 192, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f6fa6'; g.fillRect(0, 0, w, 46);
    g.fillStyle = '#ffffff'; g.font = '800 18px Arial'; g.textAlign = 'center';
    g.fillText('SCHOOLMIND', w / 2, 29);
    g.fillStyle = '#cbd5e1'; g.fillRect(34, 62, 60, 64);
    g.fillStyle = '#64748b'; g.beginPath(); g.arc(64, 84, 14, 0, TAU); g.fill();
    g.beginPath(); g.arc(64, 118, 22, Math.PI, 0); g.fill();
    g.fillStyle = '#eab308'; g.fillRect(22, 140, 26, 20);
    g.fillStyle = '#1e293b'; g.font = '700 14px monospace';
    g.fillText('RFID UID', w / 2 + 12, 155);
  });
  const RFID_CARD_MAT = RC.pbr(0xffffff, { map: rfidCardTex, roughness: 0.30, side: THREE.DoubleSide });

  let personSeed = 0;

  /* ---------------- 2. Canonical Sculpted Geometries (Cached via G) ---------------- */
  // Sculpted natural head profile (rounded cranium + cheekbones + tapered chin, height ~0.23m)
  const headSculptGeo = G('p5_headSculpt', () => {
    const pts = [
      new THREE.Vector2(0.000, -0.118), // chin tip
      new THREE.Vector2(0.046, -0.108), // jaw chin
      new THREE.Vector2(0.082, -0.072), // lower jaw
      new THREE.Vector2(0.098, -0.018), // cheek
      new THREE.Vector2(0.102,  0.032), // temple
      new THREE.Vector2(0.094,  0.078), // forehead
      new THREE.Vector2(0.064,  0.108), // upper cranium
      new THREE.Vector2(0.000,  0.118), // crown
    ];
    const geo = new THREE.LatheGeometry(pts, 22);
    geo.scale(0.92, 1.0, 1.02);
    geo.computeVertexNormals();
    return geo;
  });

  // Sculpted natural torso (waist -> ribcage -> sloped collarbone/shoulders, height 0.50m)
  function getTorsoGeo(slim) {
    return G('p5_torso_' + (slim ? 'f' : 'm'), () => {
      const wWaist = slim ? 0.128 : 0.146;
      const wChest = slim ? 0.148 : 0.168;
      const wShould = slim ? 0.156 : 0.176;
      const pts = [
        new THREE.Vector2(0.01,   0.00),
        new THREE.Vector2(wWaist + 0.006, 0.03),
        new THREE.Vector2(wWaist, 0.14),
        new THREE.Vector2(wChest, 0.31),
        new THREE.Vector2(wShould, 0.422),
        new THREE.Vector2(slim ? 0.126 : 0.142, 0.468),
        new THREE.Vector2(0.056,  0.50),
      ];
      const geo = new THREE.LatheGeometry(pts, 20);
      geo.scale(1.0, 1.0, slim ? 0.68 : 0.70);
      geo.computeVertexNormals();
      return geo;
    });
  }

  /* ---------------- 3. Natural Articulated Human Builder (makePerson) ---------------- */
  // Canonical unscaled heights (sole at Y = 0.000):
  // Ankle = 0.075, Knee = 0.485, Hip = 0.910, Waist = 0.980, Shoulder = 1.435, Neck = 1.490, Head = 1.615 (Crown ~ 1.735 m)
  const HIP_Y = 0.910;
  const THIGH_LEN = 0.425; // hip (0.910) -> knee (0.485)
  const CALF_LEN = 0.410;  // knee (0.485) -> ankle (0.075)
  const ANKLE_H = 0.075;   // ankle (0.075) -> sole bottom (0.000)

  function makePerson(o = {}) {
    const idx = personSeed++;
    const g = new THREE.Group();
    const slim = !!o.girl;
    const isFar = o.lod === 'far';
    const role = o.role || (o.glasses && o.skirt ? 'teacher' : (o.top === 0xffffff && o.hairStyle === 'bun' ? 'cook' : 'student'));

    const skinCol = o.skin ?? SKIN_TONES[idx % SKIN_TONES.length];
    const hairCol = o.hair ?? HAIR_TONES[(idx * 3) % HAIR_TONES.length];
    const irisCol = o.iris ?? IRIS_TONES[(idx * 2) % IRIS_TONES.length];
    const skin = skinMat(skinCol);
    const hairM = hairMat(hairCol, false);
    const hairDouble = hairMat(hairCol, true);
    const top = fabricMat(o.top ?? 0x2f6fa6, 0.82);
    const bottom = fabricMat(o.bottom ?? 0x1e293b, 0.85);
    const shoeUpper = RC.pbr(o.shoes ?? (slim ? 0x232936 : 0x1e2430), { roughness: 0.52 });
    const soleM = (idx % 2 === 0 && role === 'student') ? SOLE_RUBBER : SOLE_DARK;

    if (o.contactShadow !== false) RC.addContactShadow(g, 0.68, 0.68, 0.36, 0.012);

    // Master body root that bobs vertically with stride so planted stance feet NEVER sink or float!
    const bodyRoot = new THREE.Group();
    g.add(bodyRoot);

    /* ---- A) 3-Joint Articulated Legs (Hip -> Knee -> Ankle -> Rubber-Soled Shoe) ---- */
    const hipX = slim ? 0.088 : 0.098;
    const knees = [];
    const ankles = [];
    const legs = [-1, 1].map(s => {
      const hipPiv = new THREE.Group();
      hipPiv.position.set(s * hipX, HIP_Y, 0);
      bodyRoot.add(hipPiv);

      // Rounded hip joint + tapered thigh (trouser leg or skirt tights/skin)
      const thighMat = o.skirt ? skin : bottom;
      sph(slim ? 0.068 : 0.074, bottom, 0, 0, 0, hipPiv, 10);
      cyl(slim ? 0.066 : 0.073, slim ? 0.054 : 0.059, THIGH_LEN, thighMat, 0, -THIGH_LEN * 0.5, 0, hipPiv, 12);
      if (!o.skirt && !isFar) {
        // Subtle outer trouser seam line
        box(0.006, THIGH_LEN * 0.9, 0.010, SOLE_DARK, s * (slim ? 0.060 : 0.066), -THIGH_LEN * 0.5, 0, hipPiv, false);
      }

      // Knee Pivot (at y = -THIGH_LEN)
      const kneePiv = new THREE.Group();
      kneePiv.position.set(0, -THIGH_LEN, 0);
      hipPiv.add(kneePiv);
      knees.push(kneePiv);

      const calfMat = o.skirt ? (slim && role === 'student' ? SHIRT_WHITE : skin) : bottom; // knee-high socks for school skirt!
      sph(slim ? 0.052 : 0.057, o.skirt ? skin : bottom, 0, 0, 0, kneePiv, 10);
      cyl(slim ? 0.052 : 0.056, 0.039, CALF_LEN, calfMat, 0, -CALF_LEN * 0.5, 0, kneePiv, 12);
      if (!o.skirt) {
        // Trouser hem cuff above ankle!
        cyl(0.046, 0.045, 0.032, bottom, 0, -CALF_LEN + 0.022, 0, kneePiv, 12);
      }

      // Ankle Pivot (at y = -CALF_LEN -> world Y = 0.075 when standing!)
      const anklePiv = new THREE.Group();
      anklePiv.position.set(0, -CALF_LEN, 0);
      kneePiv.add(anklePiv);
      ankles.push(anklePiv);

      // Sculpted Shoe with Distinct Outsole (bottom of sole at exact local y = -0.075 -> World Y = 0.000!)
      // Rubber outsole platform (height 0.024 -> center at -0.063, bottom at -0.075 exact!)
      mesh(RC.bevelBoxGeo(0.096, 0.024, 0.238, 0.008, 1), soleM, 0, -ANKLE_H + 0.012, 0.042, anklePiv);
      // Shoe upper quarters + rounded vamp/toe box
      mesh(RC.bevelBoxGeo(0.092, 0.046, 0.145, 0.014, 1), shoeUpper, 0, -ANKLE_H + 0.044, -0.002, anklePiv);
      const toeCap = sph(0.046, shoeUpper, 0, -ANKLE_H + 0.035, 0.088, anklePiv, 12);
      toeCap.scale.set(0.96, 0.68, 1.55);
      if (!isFar) {
        // Tongue + lace band detail
        box(0.052, 0.012, 0.055, SHIRT_WHITE, 0, -ANKLE_H + 0.064, 0.048, anklePiv, false);
      }
      return hipPiv;
    });

    /* ---- B) Pelvis, Pleated Skirt / Belt & Sculpted Torso with Collar/Lapels ---- */
    const pelvis = cyl(slim ? 0.142 : 0.156, slim ? 0.152 : 0.160, 0.14, bottom, 0, HIP_Y + 0.045, 0, bodyRoot, 16);
    pelvis.scale.z = 0.72;
    // Waistband / belt with buckle
    if (!o.skirt) {
      const belt = cyl(slim ? 0.145 : 0.159, slim ? 0.145 : 0.159, 0.032, SOLE_DARK, 0, HIP_Y + 0.098, 0, bodyRoot, 16);
      belt.scale.z = 0.73;
      if (!isFar) box(0.036, 0.034, 0.016, M.silver, 0, HIP_Y + 0.098, (slim ? 0.106 : 0.116), bodyRoot, false);
    } else {
      // Tailored A-line pleated school/teacher skirt with real hem thickness
      const skLen = role === 'teacher' ? 0.44 : 0.36;
      const skY = HIP_Y + 0.08 - skLen * 0.5;
      const sk = mesh(
        G('p5_skirt_' + skLen, () => new THREE.CylinderGeometry(slim ? 0.142 : 0.152, slim ? 0.235 : 0.25, skLen, 20)),
        fabricMat(o.bottom ?? 0x263554, 0.82),
        0, skY, 0, bodyRoot
      );
      sk.scale.z = 0.78;
    }

    // Upper Torso Pivot (subtle breathing & turn inclination)
    const spinePiv = new THREE.Group();
    spinePiv.position.set(0, HIP_Y + 0.075, 0); // 0.985 m
    bodyRoot.add(spinePiv);

    const torsoMesh = new THREE.Mesh(getTorsoGeo(slim), top);
    torsoMesh.castShadow = torsoMesh.receiveShadow = true;
    spinePiv.add(torsoMesh);

    // Clothing Collar, Shirt V-Insert, School Tie / Teacher Lapels / Cook Apron!
    if (!isFar) {
      // Crisp white inner shirt V-neck & turned collar wings at neckline (y = 0.46..0.50 inside spinePiv)
      box(0.082, 0.095, 0.022, SHIRT_WHITE, 0, 0.44, slim ? 0.092 : 0.102, spinePiv, false);
      [-1, 1].forEach(s => {
        const colWing = box(0.052, 0.036, 0.026, SHIRT_WHITE, s * 0.036, 0.485, slim ? 0.078 : 0.086, spinePiv, false);
        colWing.rotation.z = s * 0.38;
        colWing.rotation.y = s * 0.25;
      });

      if (role === 'teacher') {
        // Tailored blazer lapels + gold school brooch
        [-1, 1].forEach(s => {
          const lap = box(0.042, 0.20, 0.018, fabricMat(0x6b284a, 0.78), s * 0.052, 0.36, 0.102, spinePiv, false);
          lap.rotation.z = -s * 0.18;
        });
        sph(0.014, RC.pbr(0xf59e0b, { metalness: 0.7, roughness: 0.25 }), -0.068, 0.39, 0.112, spinePiv, 8, false);
      } else if (role === 'cook') {
        // Clean culinary bib apron + waist ties
        const apr = mesh(RC.bevelBoxGeo(0.22, 0.46, 0.022, 0.006, 1), SHIRT_WHITE, 0, 0.16, 0.108, spinePiv, false);
        apr.scale.z = 0.8;
      } else if (!o.hood) {
        // Neat school tie / badge accent on student uniform!
        box(0.028, 0.15, 0.016, fabricMat(0x1e3a8a, 0.75), 0, 0.36, slim ? 0.105 : 0.116, spinePiv, false);
      }
    }

    // Backpack with Two Curved Shoulder Straps + Top Carry Handle + Zippered Pocket!
    if (o.backpack) {
      const bpCol = o.backpack === true ? 0x2f6fa6 : o.backpack;
      const bpMat = fabricMat(bpCol, 0.74);
      const bpAccent = fabricMat(0x1e293b, 0.78);
      const bpG = new THREE.Group();
      bpG.position.set(0, 0.27, -(slim ? 0.155 : 0.168));
      spinePiv.add(bpG);
      mesh(RC.bevelBoxGeo(0.285, 0.37, 0.145, 0.032, 2), bpMat, 0, 0, 0, bpG);
      mesh(RC.bevelBoxGeo(0.225, 0.155, 0.045, 0.016, 1), bpAccent, 0, -0.075, -0.082, bpG);
      // Zipper pull strip
      box(0.18, 0.012, 0.012, M.silver, 0, 0.002, -0.105, bpG, false);
      // Top carry loop + Two shoulder straps curving cleanly over collarbone and under arm!
      mesh(G('p5_bpLoop', () => new THREE.TorusGeometry(0.036, 0.007, 6, 12, Math.PI)), bpAccent, 0, 0.185, 0.02, bpG, false);
      [-1, 1].forEach(s => {
        const zFront = slim ? 0.232 : 0.248;
        const strapCurve = G('p5_bpStrap_' + (slim ? 1 : 0), () => new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.135, 0.055),
          new THREE.Vector3(0, 0.182, 0.150),
          new THREE.Vector3(0, 0.105, zFront),
          new THREE.Vector3(0, -0.055, zFront - 0.020),
          new THREE.Vector3(0, -0.135, 0.065),
        ]));
        mesh(G('p5_bpStrapGeo_' + (slim ? 1 : 0), () => new THREE.TubeGeometry(strapCurve, 12, 0.012, 6, false)), bpAccent, s * 0.088, 0, 0, bpG);
      });
    }

    /* ---- C) 2-Segment Articulated Arms (Shoulder -> Elbow -> Wrist -> Sculpted Hand & Fingers) ---- */
    const shX = slim ? 0.146 : 0.166;
    const shY = 0.412; // inside spinePiv -> natural deltoid joint height!
    const UPPER_ARM = 0.260;
    const FORE_ARM = 0.232;
    const elbows = [];
    const wrists = [];

    const arms = [-1, 1].map(s => {
      const shPiv = new THREE.Group();
      shPiv.position.set(s * shX, shY, 0);
      shPiv.rotation.z = s * 0.055; // natural relaxed arm drape!
      spinePiv.add(shPiv);

      // Smooth anatomical deltoid cap + tapered upper sleeve (zero puffed-pad bulge!)
      const shCap = sph(slim ? 0.046 : 0.051, top, 0, -0.008, 0, shPiv, 12);
      shCap.scale.set(0.92, 0.86, 0.92);
      cyl(slim ? 0.043 : 0.048, slim ? 0.038 : 0.043, UPPER_ARM, top, 0, -UPPER_ARM * 0.5, 0, shPiv, 12);

      // Elbow Pivot
      const elPiv = new THREE.Group();
      elPiv.position.set(0, -UPPER_ARM, 0);
      elPiv.rotation.x = -0.10; // slight natural anatomical elbow bend at rest!
      shPiv.add(elPiv);
      elbows.push(elPiv);

      const foreMat = o.longSleeve === false ? skin : top;
      sph(slim ? 0.041 : 0.045, foreMat, 0, 0, 0, elPiv, 10);
      cyl(slim ? 0.041 : 0.045, 0.033, FORE_ARM, foreMat, 0, -FORE_ARM * 0.5, 0, elPiv, 12);
      if (o.longSleeve !== false && !isFar) {
        // Tailored shirt/jacket cuff ring at wrist!
        cyl(0.037, 0.036, 0.028, SHIRT_WHITE, 0, -FORE_ARM + 0.016, 0, elPiv, 12);
      }

      // Wrist & Sculpted Hand + Thumb + Finger Silhouette!
      const wrPiv = new THREE.Group();
      wrPiv.position.set(0, -FORE_ARM, 0);
      elPiv.add(wrPiv);
      wrists.push(wrPiv);

      // Palm metacarpal block
      mesh(RC.bevelBoxGeo(0.026, 0.056, 0.052, 0.008, 1), skin, 0, -0.030, 0.004, wrPiv);
      if (!isFar) {
        // Opposable thumb angled forward + 4 sculpted fingers with slight natural curl!
        const thumb = cyl(0.0075, 0.0065, 0.038, skin, -s * 0.010, -0.036, 0.030, wrPiv, 8);
        thumb.rotation.x = -0.62;
        [-0.016, -0.005, 0.006, 0.017].forEach((fz, fi) => {
          const flen = fi === 1 ? 0.044 : (fi === 3 ? 0.034 : 0.040);
          const fg = cyl(0.0068, 0.0055, flen, skin, 0, -0.056 - flen * 0.45, fz + 0.004, wrPiv, 8);
          fg.rotation.x = -0.14;
        });
      } else {
        mesh(RC.bevelBoxGeo(0.022, 0.042, 0.046, 0.007, 1), skin, 0, -0.068, 0.006, wrPiv);
      }
      return shPiv;
    });

    // Attach RFID Student/Staff Card to Right Hand Wrist Pivot (s === +1 -> arms[1] / wrists[1])!
    if (o.card) {
      const cardHold = new THREE.Group();
      cardHold.position.set(0, -0.068, 0.048);
      cardHold.rotation.set(0.35, 0, 0);
      wrists[1].add(cardHold);
      const card = mesh(RC.bevelBoxGeo(0.086, 0.125, 0.006, 0.002, 1), RFID_CARD_MAT, 0, 0, 0, cardHold, false);
      g.userData.card = card;
    }

    /* ---- D) Neck, Sculpted Head, Natural Eyes (Sclera + Iris + Pupil), Nose, Ears, Lips & Hair ---- */
    cyl(0.044, 0.050, 0.105, skin, 0, 0.525, 0.005, spinePiv, 12);

    const head = new THREE.Group();
    head.position.set(0, 0.635, 0.010); // inside spinePiv -> 0.985 + 0.635 = 1.620 m!
    spinePiv.add(head);

    const cranium = new THREE.Mesh(headSculptGeo, skin);
    cranium.castShadow = cranium.receiveShadow = true;
    head.add(cranium);

    // Subtle sculpted nose bridge & rounded tip + left & right ears!
    if (!isFar) {
      const nose = cyl(0.008, 0.013, 0.042, skin, 0, -0.006, 0.100, head, 8);
      nose.rotation.x = -0.22;
      sph(0.012, skin, 0, -0.024, 0.108, head, 8, false);
      [-1, 1].forEach(s => {
        const ear = sph(0.022, skin, s * 0.093, -0.004, -0.004, head, 10);
        ear.scale.set(0.42, 1.12, 0.72);
      });

      // Anatomically natural eyes: Sclera + Colored Iris + Dark Pupil + Calm Upper Eyelid + Curved Eyebrow!
      const irisM = RC.pbr(irisCol, { roughness: 0.20 });
      [-1, 1].forEach(s => {
        const ex = s * 0.035, ey = 0.015, ez = 0.092;
        const sc = sph(0.0145, SCLERA_MAT, ex, ey, ez, head, 10, false);
        sc.scale.set(1.12, 0.70, 0.52);
        const ir = sph(0.0088, irisM, ex, ey, ez + 0.006, head, 10, false);
        ir.scale.set(1.0, 0.95, 0.45);
        const pu = sph(0.0048, PUPIL_MAT, ex, ey, ez + 0.0095, head, 8, false);
        pu.scale.set(1.0, 0.95, 0.4);
        // Warm upper eyelid fold + natural eyebrow arch
        box(0.029, 0.0048, 0.011, skin, ex, ey + 0.0095, ez + 0.004, head, false);
        const brow = box(0.032, 0.0058, 0.009, hairM, ex, ey + 0.022, ez + 0.002, head, false);
        brow.rotation.z = -s * 0.07;
      });

      // Natural contoured lips (warm neutral expression)
      const lip = sph(0.019, LIP_MAT, 0, -0.056, 0.090, head, 10, false);
      lip.scale.set(1.22, 0.32, 0.52);
    } else {
      [-1, 1].forEach(s => sph(0.012, PUPIL_MAT, s * 0.035, 0.016, 0.096, head, 6, false));
    }

    // Clean Sculpted Hairstyles with Full Crown Volume, Natural Hairline & Soft Temple Framing!
    const hStyle = o.hairStyle || (slim ? (idx % 2 ? 'pony' : 'long') : (idx % 2 ? 'parted' : 'short'));
    if (!o.hood) {
      // Full-coverage cranial hair cap (+15..25 mm outside cranium everywhere -> zero skull poke-through!)
      const cap = mesh(
        G('p5_hcap', () => new THREE.SphereGeometry(0.114, 24, 18, 0, TAU, 0, Math.PI * 0.60)),
        hairM, 0, 0.036, 0.000, head
      );
      cap.rotation.x = -0.34;
      cap.scale.set(0.96, 1.02, 1.06);

      // Nape hair sweep covering lower back of head down to collar
      const nape = cyl(0.092, 0.076, 0.090, hairM, 0, -0.034, -0.030, head, 16);
      nape.scale.set(0.96, 1.0, 0.86);

      // Seamless front hairline fringe & soft contoured temple sideburns!
      const fringe = sph(0.084, hairM, 0.008, 0.068, 0.040, head, 14);
      fringe.scale.set(1.08, 0.52, 0.88);
      fringe.rotation.x = 0.16;
      fringe.rotation.z = -0.08;
      [-1, 1].forEach(s => {
        const sideLock = sph(0.026, hairM, s * 0.088, 0.026, 0.020, head, 10);
        sideLock.scale.set(0.52, 1.48, 1.32);
        sideLock.rotation.x = 0.18;
      });

      if (hStyle === 'parted') {
        const crest = sph(0.074, hairM, -0.018, 0.096, 0.018, head, 12);
        crest.scale.set(1.15, 0.45, 1.25);
      } else if (hStyle === 'pony') {
        // Hair tie scrunchy + multi-segment curved ponytail!
        cyl(0.024, 0.024, 0.018, top, 0, 0.025, -0.108, head, 10).rotation.x = Math.PI / 2;
        const pCurve = G('p5_ponyCurve', () => new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.025, -0.112),
          new THREE.Vector3(0, 0.005, -0.165),
          new THREE.Vector3(0, -0.095, -0.185),
          new THREE.Vector3(0, -0.195, -0.165),
        ]));
        mesh(G('p5_ponyGeo', () => new THREE.TubeGeometry(pCurve, 10, 0.028, 10, false)), hairM, 0, 0, 0, head);
      } else if (hStyle === 'bun') {
        cyl(0.036, 0.036, 0.018, top, 0, 0.048, -0.102, head, 12).rotation.x = 1.2;
        const bun = sph(0.052, hairM, 0, 0.058, -0.128, head, 14);
        bun.scale.set(1.08, 0.95, 0.95);
        if (role === 'cook') {
          // Neat white chef/canteen cap above bun!
          const capChef = cyl(0.098, 0.090, 0.075, SHIRT_WHITE, 0, 0.115, -0.005, head, 16);
          capChef.rotation.x = -0.15;
        }
      } else if (hStyle === 'long') {
        const drape = mesh(
          G('p5_hlong', () => new THREE.CylinderGeometry(0.098, 0.116, 0.30, 16, 1, true, Math.PI * 0.56, Math.PI * 0.88)),
          hairDouble, 0, -0.105, -0.016, head
        );
      }
    } else {
      // Sculpted pullover hood with drawstring collar
      const hd = mesh(
        G('p5_hood', () => new THREE.SphereGeometry(0.118, 18, 14, 0, TAU, 0, Math.PI * 0.68)),
        top, 0, 0.005, -0.014, head
      );
      hd.rotation.x = -0.46;
    }

    // Wireframe Eyeglasses (thin metallic rims + clear lenses + bridge + temple arms!)
    if (o.glasses && !isFar) {
      [-1, 1].forEach(s => {
        const rim = mesh(G('p5_glRim', () => new THREE.TorusGeometry(0.022, 0.0028, 6, 18)), GLASS_FRAME, s * 0.036, 0.016, 0.104, head, false);
        rim.scale.set(1.15, 0.88, 1);
        const gl = mesh(G('p5_glLens', () => new THREE.CircleGeometry(0.020, 14)), GLASS_LENS, s * 0.036, 0.016, 0.105, head, false);
        gl.scale.set(1.15, 0.88, 1);
        gl.renderOrder = 2;
        box(0.003, 0.003, 0.095, GLASS_FRAME, s * 0.062, 0.018, 0.055, head, false);
      });
      box(0.022, 0.003, 0.004, GLASS_FRAME, 0, 0.019, 0.105, head, false);
    }

    const sc = o.scale || (role === 'teacher' || role === 'cook' ? 0.97 : (slim ? 0.90 : 0.95));
    g.scale.setScalar(sc);

    // Prune micro-feature shadow casters (<14cm: eyes, brows, buttons) & merge static sub-meshes per rigid bone!
    if (RC.mergeStaticContainer) {
      const charBBox = new THREE.Box3(), charSize = new THREE.Vector3();
      g.traverse(n => {
        if (n.isMesh && n.castShadow && n.geometry) {
          if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
          if (n.geometry.boundingBox) {
            charBBox.copy(n.geometry.boundingBox).getSize(charSize);
            if (Math.max(charSize.x, charSize.y, charSize.z) < 0.14) n.castShadow = false;
          }
        }
      });
      const bonePivots = [bodyRoot, spinePiv, head, ...legs, ...knees, ...ankles, ...arms, ...elbows, ...wrists];
      const boneStop = new Set(bonePivots);
      bonePivots.forEach(bp => RC.mergeStaticContainer(bp, boneStop));
    }

    Object.assign(g.userData, {
      isPerson: true,
      role,
      bodyRoot,
      spine: spinePiv,
      legs,
      knees,
      ankles,
      arms,
      elbows,
      wrists,
      head,
      headGroup: head,
      idlePhase: (idx * 1.37) % TAU,
      walkPhase: (idx * 0.83) % TAU,
      seated: false,
    });
    return g;
  }

  /* ---------------- 4. Stride-Locked Walk, Seated, RFID Reach & Idle Kinematics ---------------- */
  // Synchronizes step cycle strictly to ground distance traveled so planted feet NEVER slide or sink!
  function stepWalk(obj, dist) {
    const u = obj && obj.userData;
    if (!u || !u.isPerson || u.seated) return;

    const sc = obj.scale.y || 1;
    // Canonical stride frequency: 1 radian of phase per (0.31 * sc) meters of forward travel!
    const stepRate = 1 / (0.31 * sc);
    u.walkPhase = (u.walkPhase || 0) + dist * stepRate;
    const ph = u.walkPhase;

    const swingAmp = 0.40;
    let minShoeY = Infinity;
    for (let i = 0; i < 2; i++) {
      const p = ph + i * Math.PI;
      const sinP = Math.sin(p);
      const cosP = Math.cos(p);

      // In Three.js right-handed coords (+Z forward, +Y up): negative X-rotation swings leg (-Y) FORWARD (+Z)!
      const hipAng = -sinP * swingAmp;
      // Knee bends backward (+X rotation) ONLY during forward swing (cosP > 0) to clear toes, staying straight during stance!
      const swingLift = Math.max(0, cosP);
      const kneeAng = 0.04 + swingLift * swingLift * 0.56;
      // Ankle keeps rubber outsole parallel to ground during stance and dorsiflexes slightly during swing!
      const ankleAng = -(hipAng + kneeAng) - 0.08 * swingLift;

      u.legs[i].rotation.x = hipAng;
      u.knees[i].rotation.x = kneeAng;
      u.ankles[i].rotation.x = ankleAng;

      // Exact analytical world-space (unscaled) Y of heel (z = -0.077) and toe (z = +0.161) bottom corners!
      const fPitch = hipAng + kneeAng + ankleAng;
      const yAnk = HIP_Y - THIGH_LEN * Math.cos(hipAng) - CALF_LEN * Math.cos(hipAng + kneeAng);
      const yHeel = yAnk - ANKLE_H * Math.cos(fPitch) + 0.077 * Math.sin(fPitch);
      const yToe = yAnk - ANKLE_H * Math.cos(fPitch) - 0.161 * Math.sin(fPitch);
      if (yHeel < minShoeY) minShoeY = yHeel;
      if (yToe < minShoeY) minShoeY = yToe;
    }

    // Exact stance-foot ground locking: keeps planted rubber sole flush at Y = 0.000 m with zero sink & zero float!
    u.bodyRoot.position.y = -minShoeY;

    // Natural opposite-arm counter-swing + gentle anatomical forward elbow flex (-X rotation)
    const armSwing = Math.sin(ph) * 0.32;
    u.arms[0].rotation.x = armSwing;
    u.arms[1].rotation.x = -armSwing;
    u.elbows[0].rotation.x = -0.12 - Math.max(0, -armSwing) * 0.30;
    u.elbows[1].rotation.x = -0.12 - Math.max(0, armSwing) * 0.30;

    // Subtle counter-twist in spine
    u.spine.rotation.y = Math.sin(ph) * 0.055;
  }

  function standStill(obj) {
    const u = obj && obj.userData;
    if (!u || !u.isPerson) return;
    u.seated = false;
    u.bodyRoot.position.y = 0;
    u.spine.rotation.set(0, 0, 0);
    for (let i = 0; i < 2; i++) {
      u.legs[i].rotation.set(0, 0, 0);
      u.knees[i].rotation.set(0.03, 0, 0);
      u.ankles[i].rotation.set(-0.03, 0, 0);
      u.arms[i].rotation.x = 0;
      u.elbows[i].rotation.set(-0.10, 0, 0);
      u.wrists[i].rotation.set(0, 0, 0);
    }
  }

  // Places a student/person cleanly seated on a chair of height `seatTopY` with feet resting on `floorY`!
  function poseSeated(obj, seatTopY, floorY, deskWriting = true) {
    const u = obj && obj.userData;
    if (!u || !u.isPerson) return;
    u.seated = true;
    const sc = obj.scale.y || 1;
    // When hips bend -90 deg, pelvis bottom sits ~0.065*sc below HIP_Y*sc!
    // Setting obj.position.y so (obj.position.y + (HIP_Y - 0.065) * sc) === seatTopY seats the pelvis dead-flush on the chair!
    obj.position.y = seatTopY - (HIP_Y - 0.065) * sc;
    u.bodyRoot.position.y = 0;

    // Compute exact knee angle so feet reach floorY without sinking through floor!
    const kneeWorldY = seatTopY + 0.04 * sc;
    const availDrop = Math.max(0.25, (kneeWorldY - floorY) / sc);
    const hipBend = -1.48; // thighs horizontal on chair seat
    const kneeBend = 1.48; // calves vertical down to floor
    for (let i = 0; i < 2; i++) {
      u.legs[i].rotation.set(hipBend, (i ? 1 : -1) * 0.05, 0);
      u.knees[i].rotation.set(kneeBend, 0, 0);
      u.ankles[i].rotation.set(0, 0, 0);
    }
    if (availDrop < CALF_LEN + ANKLE_H - 0.02) {
      // Angle calves slightly forward if chair is low relative to leg length so soles kiss floorY cleanly!
      const cosA = Math.min(1, availDrop / (CALF_LEN + ANKLE_H));
      const fwd = Math.acos(cosA);
      for (let i = 0; i < 2; i++) {
        u.knees[i].rotation.x = 1.48 - fwd;
        u.ankles[i].rotation.x = fwd * 0.85;
      }
    }
    if (deskWriting) {
      u.spine.rotation.x = 0.08; // attentive slight forward lean over notebook/tray
      u.arms[0].rotation.set(-0.62, 0.12, -0.08);
      u.elbows[0].rotation.set(-0.82, 0, 0);
      u.arms[1].rotation.set(-0.68, -0.14, 0.08);
      u.elbows[1].rotation.set(-0.88, 0, 0);
    }
  }

  // Smoothly reaches right hand (holding RFID card) toward the RC522 reader screen & turns gaze!
  function poseCardReach(obj, k = 1) {
    const u = obj && obj.userData;
    if (!u || !u.isPerson) return;
    const c = Math.max(0, Math.min(1, k));
    u.spine.rotation.y = lerp(0, -0.26, c);
    u.headGroup.rotation.y = lerp(0, -0.32, c);
    u.headGroup.rotation.x = lerp(0, 0.08, c);
    u.arms[1].rotation.x = lerp(0, -1.02, c);
    u.arms[1].rotation.z = lerp(0.075, -0.22, c);
    u.elbows[1].rotation.x = lerp(-0.10, -0.58, c);
    u.wrists[1].rotation.x = lerp(0, -0.28, c);
  }

  // Subdued natural idle life (breathing, gentle head gaze, subtle weight shift — feet stay 100% locked!)
  function stepIdleCharacter(obj, t, opts = {}) {
    const u = obj && obj.userData;
    if (!u || !u.isPerson) return;
    const ph = t * 1.35 + u.idlePhase;
    u.headGroup.rotation.y = Math.sin(ph * 0.55) * (opts.gazeAmp ?? 0.14) + (opts.gazeBias ?? 0);
    u.headGroup.rotation.x = Math.sin(ph * 0.38) * 0.04;
    if (!u.seated) {
      u.spine.position.y = HIP_Y + 0.075 + Math.sin(ph * 1.2) * 0.004;
      if (opts.gesture) {
        u.arms[1].rotation.x = -0.52 + Math.sin(t * 2.2 + u.idlePhase) * 0.18;
        u.elbows[1].rotation.x = -0.68 + Math.cos(t * 2.2 + u.idlePhase) * 0.14;
      }
    }
  }

  /* ---------------- 5. Distinct Original Beveled & Articulated AYU Mascot Robot ---------------- */
  function createAyuRobot(GY) {
    const g = new THREE.Group();
    RC.addContactShadow(g, 1.32, 1.20, 0.48, 0.015);

    const shellBlue = new THREE.MeshStandardMaterial({
      color: 0x3582d6, roughness: 0.22, metalness: 0.18, envMap: envTex, envMapIntensity: 0.85,
    });
    const jointNavy = RC.pbr(0x1f4e8c, { roughness: 0.38, metalness: 0.24 });
    const trimDark = RC.pbr(0x10243e, { roughness: 0.42, metalness: 0.30 });
    const solePad = RC.pbr(0x0d1726, { roughness: 0.85, metalness: 0.05 });
    const chromeRing = new THREE.MeshStandardMaterial({
      color: 0xdbeafe, roughness: 0.18, metalness: 0.88, envMap: envTex, envMapIntensity: 1.1,
    });
    const visorFace = RC.pbr(0xeaf4fe, { roughness: 0.22, metalness: 0.05 });

    // 1. Grounded Physical Base / Articulated Feet & Lower Legs (Feet stay 100% locked at Y = 0.000!)
    [-1, 1].forEach(s => {
      const fx = s * 0.21;
      // Non-slip dark rubberized foot sole pad flush at Y = 0..0.035 + beveled blue foot shell
      bvBox(0.30, 0.036, 0.44, solePad, fx, 0.018, 0.04, g, 0.012, 1);
      bvBox(0.28, 0.12, 0.40, jointNavy, fx, 0.092, 0.035, g, 0.032, 2);
      // Metallic ankle servo drum + beveled shin column + knee ring!
      cyl(0.072, 0.072, 0.10, chromeRing, fx, 0.17, 0, g, 16).rotation.z = Math.PI / 2;
      cyl(0.088, 0.098, 0.24, shellBlue, fx, 0.29, 0, g, 20);
      cyl(0.096, 0.096, 0.045, jointNavy, fx, 0.41, 0, g, 20);
    });

    // 2. Articulated Waist Suspension Pivot (absorbs idle hover motion so feet NEVER leave the ground!)
    const torsoPivot = RC.createPivot(0, 0.44, 0, g);
    cyl(0.28, 0.24, 0.10, jointNavy, 0, 0.05, 0, torsoPivot, 24);
    cyl(0.31, 0.31, 0.03, chromeRing, 0, 0.11, 0, torsoPivot, 24);

    // Smooth beveled ovoid torso casing + rear battery pack with cooling vents!
    const body = sph(0.47, shellBlue, 0, 0.52, 0, torsoPivot, 32);
    body.scale.set(1.02, 1.02, 0.80);
    bvBox(0.46, 0.42, 0.16, jointNavy, 0, 0.52, -0.34, torsoPivot, 0.035, 2);
    [-0.08, 0, 0.08].forEach(vy => box(0.30, 0.022, 0.03, trimDark, 0, 0.52 + vy, -0.42, torsoPivot, false));

    // Recessed chest OLED screen bezel + live status screen + raised AYU badge!
    const chestFrame = bvBox(0.48, 0.36, 0.06, trimDark, 0, 0.60, 0.345, torsoPivot, 0.022, 2);
    chestFrame.rotation.x = -0.10;
    const screenTex = canvasTex(256, 192, () => {});
    const screen = mesh(new THREE.PlaneGeometry(0.42, 0.30), basic(0xffffff, { map: screenTex }), 0, 0.60, 0.378, torsoPivot, false);
    screen.rotation.x = -0.10;

    const logo = textPlane([{ t: 'AYU', c: '#ffffff' }], 0.36, 0.13, { w: 256, h: 96, font: '900 70px "Unbounded", Arial' });
    logo.position.set(0, 0.30, 0.365); logo.rotation.x = 0.16; torsoPivot.add(logo);

    // Neck gimbal ring
    cyl(0.125, 0.145, 0.13, jointNavy, 0, 1.04, 0, torsoPivot, 22);
    cyl(0.14, 0.14, 0.025, chromeRing, 0, 1.09, 0, torsoPivot, 22);

    // 3. Smooth Beveled Helmet Head + Curved Visor Face + Acoustic Ear Pods + Dual-Stage Antenna!
    const head = RC.createPivot(0, 1.41, 0, torsoPivot);
    const hs = sph(0.45, shellBlue, 0, 0, 0, head, 32);
    hs.scale.set(1.08, 0.86, 0.88);
    // Outer visor bezel + bright inner OLED face plate
    const fBezel = mesh(G('p5_abezel', () => new THREE.CircleGeometry(0.365, 32)), trimDark, 0, -0.01, 0.388, head, false);
    fBezel.scale.set(1.06, 0.76, 1);
    const fp = mesh(G('p5_aface', () => new THREE.CircleGeometry(0.335, 32)), visorFace, 0, -0.01, 0.394, head, false);
    fp.scale.set(1.06, 0.74, 1);

    const eyeMat = basic(0x1b3659, { unique: true });
    [-0.12, 0.12].forEach(x => {
      mesh(G('p5_aeye', () => new THREE.CircleGeometry(0.056, 22)), eyeMat, x, 0.042, 0.402, head, false);
      // Cute white specular eye catchlight!
      mesh(G('p5_aglnt', () => new THREE.CircleGeometry(0.016, 12)), basic(0xffffff), x + 0.018, 0.060, 0.405, head, false);
    });
    const smile = mesh(G('p5_asmile', () => new THREE.TorusGeometry(0.092, 0.016, 10, 24, Math.PI)), trimDark, 0, -0.055, 0.402, head, false);
    smile.rotation.z = Math.PI;

    // Side acoustic ear pods with chrome trim rings
    [-1, 1].forEach(s => {
      cyl(0.11, 0.11, 0.10, jointNavy, s * 0.49, 0, 0, head, 20).rotation.z = Math.PI / 2;
      cyl(0.115, 0.115, 0.022, chromeRing, s * 0.45, 0, 0, head, 20).rotation.z = Math.PI / 2;
    });
    // Stepped antenna mast + glowing beacon sphere
    cyl(0.045, 0.065, 0.06, jointNavy, 0, 0.39, 0, head, 16);
    cyl(0.016, 0.022, 0.24, chromeRing, 0, 0.52, 0, head, 12);
    const antMat = basic(0xff3b30, { unique: true });
    sph(0.054, antMat, 0, 0.65, 0, head, 16, false);

    // 4. Articulated Shoulder + Elbow + 3-Fingered Gripper Arms + Beveled Checkmark Shield!
    const arms = [-1, 1].map(s => {
      const shP = RC.createPivot(s * 0.49, 0.74, 0, torsoPivot);
      sph(0.105, jointNavy, 0, 0, 0, shP, 16);
      cyl(0.076, 0.068, 0.24, shellBlue, 0, -0.14, 0, shP, 16);

      const elP = RC.createPivot(0, -0.27, 0, shP);
      elP.rotation.x = -0.24;
      sph(0.072, chromeRing, 0, 0, 0, elP, 14);
      cyl(0.068, 0.060, 0.22, shellBlue, 0, -0.12, 0, elP, 16);
      // Friendly 3-prong articulated robot hand!
      sph(0.068, jointNavy, 0, -0.24, 0, elP, 14);
      [-0.028, 0, 0.028].forEach(fz => {
        const claw = bvBox(0.018, 0.055, 0.022, chromeRing, s * 0.032, -0.29, fz, elP, 0.005, 1);
        claw.rotation.z = -s * 0.22;
      });
      shP.rotation.z = s * 0.16;
      shP.userData.elbow = elP;
      return shP;
    });

    // Beveled SchoolMind Security Shield mounted cleanly on left forearm
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.27); sh.quadraticCurveTo(0.14, 0.27, 0.22, 0.21); sh.lineTo(0.20, -0.02);
    sh.quadraticCurveTo(0.14, -0.21, 0, -0.29); sh.quadraticCurveTo(-0.14, -0.21, -0.20, -0.02);
    sh.lineTo(-0.22, 0.21); sh.quadraticCurveTo(-0.14, 0.27, 0, 0.27);
    const shield = new THREE.Mesh(
      new THREE.ExtrudeGeometry(sh, { depth: 0.042, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }),
      std(0x8ec5f5, { roughness: 0.30, metalness: 0.15 })
    );
    shield.position.set(-0.05, -0.16, 0.12);
    shield.rotation.y = 0.25;
    arms[0].userData.elbow.add(shield);
    const tick = textPlane([{ t: '✓', c: '#1c4c86' }], 0.25, 0.25, { w: 128, h: 128, font: '900 100px Arial' });
    tick.position.set(0, 0, 0.062);
    shield.add(tick);

    g.position.set(-2.15, GY, -2.05);
    g.rotation.y = 0.28;
    g.scale.setScalar(1.04);

    return { g, torsoPivot, head, eyeMat, antMat, arms, screenTex, baseYaw: 0.28 };
  }

  return {
    makePerson,
    stepWalk,
    standStill,
    poseSeated,
    poseCardReach,
    stepIdleCharacter,
    createAyuRobot,
  };
};
