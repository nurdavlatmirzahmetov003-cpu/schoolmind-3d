/* =====================================================================
   ТЕХНОВЕРС — 3D WEBGL САХНАСЫ ЖӘНЕ 3D ОБЪЕКТІЛЕР (three-stage.js)
   Three.js + GLTFLoader арқылы:
   1) Сүйекті анимациясы бар 3D Робот (Idle, Wave, Dance, Jump, ThumbsUp, No, Punch)
   2) Басына тағылатын 3D аксессуарлар (тәж, кепка, цилиндр, көзілдірік, құлаққап, нұр)
   3) Интерактивті 3D Аппараттық модельдер: CPU, GPU, RAM, Аналық тақта, HDD, Глюк-Вирус
   ===================================================================== */
'use strict';

let CACHED_GLTF_BUFFER = null;
let ACTIVE_STAGES = [];

function getRobotBuffer() {
  if (CACHED_GLTF_BUFFER) return CACHED_GLTF_BUFFER;
  if (!window.ROBOT_GLB_B64) return null;
  const bin = atob(window.ROBOT_GLB_B64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  CACHED_GLTF_BUFFER = bytes.buffer;
  return CACHED_GLTF_BUFFER;
}

// 3D Аксессуар жасау (роботтың басына бекітіледі)
function build3DAccessory(accId) {
  if (!window.THREE || !accId) return null;
  const g = new THREE.Group();
  g.name = 'tv_acc';
  if (accId === 'crown') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.38, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0xffcc00, metalness: 0.7, roughness: 0.25 })
    );
    g.add(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: 0xffdd33, metalness: 0.8, roughness: 0.2 })
      );
      spike.position.set(Math.cos(a) * 0.36, 0.2, Math.sin(a) * 0.36);
      g.add(spike);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0xff2a6d : 0x00d9ff, emissive: 0x220011 })
      );
      gem.position.set(Math.cos(a) * 0.39, 0, Math.sin(a) * 0.39);
      g.add(gem);
    }
    g.position.set(0, 0.55, 0);
  } else if (accId === 'tophat') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a1a24, roughness: 0.4 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 24), mat);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.52, 24), mat);
    top.position.y = 0.26;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.35, 0.09, 24),
      new THREE.MeshStandardMaterial({ color: 0xff4d6d })
    );
    band.position.y = 0.08;
    g.add(brim, top, band);
    g.position.set(0, 0.52, 0);
  } else if (accId === 'cap') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x1c92ff, roughness: 0.4 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.36), mat);
    visor.position.set(0, 0.02, 0.38);
    g.add(dome, visor);
    g.position.set(0, 0.45, 0);
  } else if (accId === 'grad') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x191b24, roughness: 0.35 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 16), mat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.85), mat);
    board.position.y = 0.09;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.28, 8), new THREE.MeshStandardMaterial({ color: 0xffb800 }));
    tassel.position.set(0.36, -0.02, 0.36);
    g.add(cap, board, tassel);
    g.position.set(0, 0.52, 0);
  } else if (accId === 'halo') {
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb800, emissiveIntensity: 0.8 })
    );
    torus.rotation.x = Math.PI / 2;
    g.add(torus);
    g.position.set(0, 0.72, 0);
  } else if (accId === 'phones') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff4fa3, metalness: 0.4, roughness: 0.3 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 10, 24, Math.PI), mat);
    arc.position.y = 0.18;
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 16), mat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.46, 0.12, 0);
    const earR = earL.clone();
    earR.position.x = 0.46;
    g.add(arc, earL, earR);
    g.position.set(0, 0.15, 0);
  } else if (accId === 'glasses' || accId === 'visor') {
    const col = accId === 'visor' ? 0x00f5d4 : 0x111118;
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: accId === 'visor' ? 0x00bb99 : 0x000000,
      metalness: 0.7,
      roughness: 0.2
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.12), mat);
    bar.position.set(0, 0.22, 0.38);
    g.add(bar);
  }
  return g;
}

// 3D Аппараттық модель құрастырушы (CPU, GPU, RAM, MOBO, HDD, VIRUS)
function build3DHardwareModel(type) {
  const root = new THREE.Group();
  const animUpdaters = [];

  if (type === 'cpu') {
    // PCB жасыл негізі
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.14, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x0f7a4a, roughness: 0.4, metalness: 0.2 })
    );
    root.add(pcb);
    // Күміс қақпақ (IHS)
    const ihs = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.16, 1.65),
      new THREE.MeshStandardMaterial({ color: 0xd0d7e2, metalness: 0.85, roughness: 0.2 })
    );
    ihs.position.y = 0.14;
    root.add(ihs);
    // Жарқыраған ядролар (үстінде голограмма ретінде)
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x00d9ff, emissive: 0x0088ff, emissiveIntensity: 0.9 });
    for (let r = -1; r <= 1; r += 2) {
      for (let c = -1; c <= 1; c += 2) {
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), coreMat);
        core.position.set(r * 0.32, 0.24, c * 0.32);
        root.add(core);
      }
    }
    // Алтын пиндер (астында)
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xffc833, metalness: 0.9, roughness: 0.2 });
    const pinGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.1, 6);
    for (let x = -0.85; x <= 0.85; x += 0.24) {
      for (let z = -0.85; z <= 0.85; z += 0.24) {
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.set(x, -0.11, z);
        root.add(pin);
      }
    }
    animUpdaters.push(t => {
      coreMat.emissiveIntensity = 0.6 + Math.sin(t * 4) * 0.35;
    });
  } else if (type === 'gpu') {
    // Видеокарта корпусы
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.42, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x1e222d, metalness: 0.5, roughness: 0.35 })
    );
    root.add(body);
    // PCIe алтын жолағы
    const pcie = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.06, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xffb800, metalness: 0.85, roughness: 0.2 })
    );
    pcie.position.set(-0.4, -0.18, 0.78);
    root.add(pcie);
    // RGB жолағы
    const rgbMat = new THREE.MeshStandardMaterial({ color: 0xff00aa, emissive: 0xff00aa, emissiveIntensity: 0.9 });
    const rgb = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 0.08), rgbMat);
    rgb.position.set(0, 0.22, -0.68);
    root.add(rgb);
    // 2 айналатын желдеткіш
    const fans = [];
    for (const fx of [-0.78, 0.78]) {
      const fg = new THREE.Group();
      fg.position.set(fx, 0.23, 0);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16),
        new THREE.MeshStandardMaterial({ color: 0xff6b2c, metalness: 0.6 })
      );
      fg.add(hub);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x3b4254, roughness: 0.3 });
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.02, 0.11), bladeMat);
        b.rotation.y = (i / 7) * Math.PI * 2;
        b.position.x = Math.cos(b.rotation.y) * 0.25;
        b.position.z = Math.sin(b.rotation.y) * 0.25;
        fg.add(b);
      }
      root.add(fg);
      fans.push(fg);
    }
    animUpdaters.push(t => {
      fans.forEach(f => (f.rotation.y = t * 8));
      rgbMat.emissive.setHSL((t * 0.2) % 1, 0.9, 0.5);
    });
  } else if (type === 'ram') {
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.95, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0d5c3a, roughness: 0.4 })
    );
    root.add(pcb);
    const chipMat = new THREE.MeshStandardMaterial({ color: 0x15171e, roughness: 0.3 });
    for (let i = -3.5; i <= 3.5; i++) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 0.16), chipMat);
      ch.position.set(i * 0.38, 0.04, 0);
      root.add(ch);
    }
    const gold = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.14, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xffc833, metalness: 0.9, roughness: 0.2 })
    );
    gold.position.y = -0.45;
    root.add(gold);
    const rgbMat = new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00d9ff, emissiveIntensity: 0.85 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.16, 0.18), rgbMat);
    topBar.position.y = 0.48;
    root.add(topBar);
    animUpdaters.push(t => {
      rgbMat.emissive.setHSL((t * 0.25) % 1, 0.9, 0.55);
    });
  } else if (type === 'mobo') {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.12, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x142834, roughness: 0.45 })
    );
    root.add(board);
    // Сокет
    const sock = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.14, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.6 })
    );
    sock.position.set(-0.35, 0.1, -0.35);
    root.add(sock);
    // 4 RAM слоты
    for (let i = 0; i < 4; i++) {
      const sl = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.16, 1.3),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0x1c92ff : 0x2b303c })
      );
      sl.position.set(0.45 + i * 0.18, 0.1, -0.35);
      root.add(sl);
    }
    // PCIe слоттары
    for (let i = 0; i < 2; i++) {
      const pc = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.14, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x9775fa })
      );
      pc.position.set(-0.2, 0.1, 0.45 + i * 0.42);
      root.add(pc);
    }
    // VRM радиаторлары
    const vrm = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xff6b2c, metalness: 0.5 })
    );
    vrm.position.set(-1.05, 0.18, -0.35);
    root.add(vrm);
  } else if (type === 'hdd') {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.28, 2.9),
      new THREE.MeshStandardMaterial({ color: 0x212529, metalness: 0.6, roughness: 0.35 })
    );
    root.add(base);
    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.92, 0.05, 36),
      new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.95, roughness: 0.08 })
    );
    platter.position.set(0, 0.17, -0.2);
    root.add(platter);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.1, 20),
      new THREE.MeshStandardMaterial({ color: 0xffb800, metalness: 0.8 })
    );
    hub.position.set(0, 0.2, -0.2);
    root.add(hub);
    const arm = new THREE.Group();
    arm.position.set(0.68, 0.22, 0.95);
    const armBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.04, 1.25),
      new THREE.MeshStandardMaterial({ color: 0xff6b2c, metalness: 0.7 })
    );
    armBar.position.z = -0.55;
    arm.add(armBar);
    root.add(arm);
    animUpdaters.push(t => {
      platter.rotation.y = t * 12;
      arm.rotation.y = -0.35 + Math.sin(t * 3.2) * 0.22;
    });
  } else {
    // 'virus' — Глюк 3D Босс
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xff2a6d,
      emissive: 0x990033,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.5,
      flatShading: true
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), coreMat);
    root.add(core);
    const wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.32, 1),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, wireframe: true })
    );
    root.add(wire);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.04, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0xffb800, emissive: 0xff6b00 })
    );
    ring.rotation.x = Math.PI / 3;
    root.add(ring);
    animUpdaters.push(t => {
      core.rotation.y = t * 1.4;
      core.rotation.x = Math.sin(t) * 0.5;
      wire.rotation.y = -t * 1.1;
      ring.rotation.z = t * 1.8;
      const s = 1 + Math.sin(t * 6) * 0.06;
      core.scale.set(s, s, s);
    });
  }

  root.userData.update = t => animUpdaters.forEach(fn => fn(t));
  return root;
}

// Негізгі 3D сахнаны іске қосу
function mount3DStage(container, opts = {}) {
  if (!container || !window.THREE) return null;
  // Алдыңғы сахнаны тазалау
  if (container._tvStage) container._tvStage.dispose();
  container.innerHTML = '';

  const width = container.clientWidth || 320;
  const height = container.clientHeight || 280;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0, 2.3, 6.2);
  camera.lookAt(0, 1.2, 0);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    container.innerHTML = `<div style="display:grid;place-items:center;height:100%;font-size:4rem">🤖</div>`;
    return null;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(width, height);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.domElement.className = 'stage3d-canvas';
  container.appendChild(renderer.domElement);

  // Жарықтар
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445577, 1.15);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.15);
  dir.position.set(4, 8, 6);
  scene.add(dir);
  const rim = new THREE.PointLight(0x1c92ff, 0.9, 14);
  rim.position.set(-4, 3, -3);
  scene.add(rim);

  // Кибер-платформа (тұғыр)
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.95, 0.24, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e2433, metalness: 0.5, roughness: 0.35 })
  );
  ped.position.y = -0.12;
  worldGroup.add(ped);

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.82, 0.045, 10, 48),
    new THREE.MeshStandardMaterial({ color: 0x00d9ff, emissive: 0x00a8ff, emissiveIntensity: 0.8 })
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.02;
  worldGroup.add(glowRing);

  // Қалқып жүрген 3D техно-текшелер
  const floaters = new THREE.Group();
  worldGroup.add(floaters);
  const flCols = [0xff6b2c, 0xffb800, 0x12b886, 0x1c92ff, 0x7950f2];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const mesh = new THREE.Mesh(
      i % 2 ? new THREE.OctahedronGeometry(0.13) : new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshStandardMaterial({ color: flCols[i % flCols.length], metalness: 0.4, roughness: 0.25 })
    );
    mesh.userData = { a, r: 2.25 + (i % 3) * 0.25, y0: 0.7 + (i % 4) * 0.45, sp: 0.6 + (i % 3) * 0.25 };
    floaters.add(mesh);
  }

  let mixer = null;
  const actions = {};
  let activeAction = null;
  let robotRoot = null;
  let headBone = null;
  let hwModel = null;
  const clock = new THREE.Clock();

  function playAnim(name, loopOnce = false) {
    if (!actions[name]) return;
    const next = actions[name];
    if (activeAction === next && !loopOnce) return;
    if (activeAction) activeAction.fadeOut(0.22);
    next.reset();
    if (loopOnce) {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
    }
    next.fadeIn(0.22).play();
    activeAction = next;
  }

  function applyCharStyle(charId, accId) {
    if (!robotRoot) return;
    const ch = CHARACTERS.find(c => c.id === charId) || CHARACTERS[0];
    const col = new THREE.Color(ch.color);
    robotRoot.traverse(o => {
      if (o.isMesh && o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (m.name && (m.name.includes('Main') || m.name.includes('Yellow') || m.name.includes('Orange'))) {
            m.color.copy(col);
          }
        });
      }
    });
    if (headBone) {
      const old = headBone.getObjectByName('tv_acc');
      if (old) headBone.remove(old);
      const accMesh = build3DAccessory(accId);
      if (accMesh) headBone.add(accMesh);
    }
  }

  function setHardware(type) {
    if (hwModel) {
      worldGroup.remove(hwModel);
      hwModel = null;
    }
    if (robotRoot) robotRoot.visible = !type;
    if (type) {
      hwModel = build3DHardwareModel(type);
      hwModel.position.y = 1.25;
      worldGroup.add(hwModel);
    }
  }

  // Роботты жүктеу (немесе тек аппараттық модель)
  const buf = getRobotBuffer();
  if (buf && THREE.GLTFLoader && opts.mode !== 'hardwareOnly') {
    const loader = new THREE.GLTFLoader();
    loader.parse(buf, '', gltf => {
      robotRoot = gltf.scene;
      robotRoot.scale.set(0.62, 0.62, 0.62);
      robotRoot.position.y = 0;
      robotRoot.traverse(o => {
        if (o.isMesh && o.material) {
          o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
        }
        if (o.isBone && (o.name === 'Head_4' || o.name === 'Head' || o.name.toLowerCase().includes('head'))) {
          if (!headBone) headBone = o;
        }
      });
      worldGroup.add(robotRoot);

      mixer = new THREE.AnimationMixer(robotRoot);
      gltf.animations.forEach(clip => {
        actions[clip.name] = mixer.clipAction(clip);
      });
      mixer.addEventListener('finished', () => {
        playAnim('Idle', false);
      });

      const cId = opts.charId || (P ? P.char : 'bip');
      const aId = opts.accId !== undefined ? opts.accId : (P ? P.acc : null);
      applyCharStyle(cId, aId);
      playAnim(opts.anim || 'Wave', true);
      setTimeout(() => playAnim('Idle', false), 2200);
      if (opts.hwType) setHardware(opts.hwType);
    });
  } else if (opts.hwType) {
    setHardware(opts.hwType);
  }

  // Тышқанмен / саусақпен айналдыру
  let dragging = false;
  let lastX = 0;
  let targetRotY = 0.25;
  let autoRotate = opts.autoRotate !== false;

  const onDown = e => {
    dragging = true;
    lastX = e.clientX ?? (e.touches && e.touches[0].clientX) ?? 0;
  };
  const onMove = e => {
    if (!dragging) return;
    const x = e.clientX ?? (e.touches && e.touches[0].clientX) ?? lastX;
    targetRotY += (x - lastX) * 0.012;
    lastX = x;
  };
  const onUp = () => { dragging = false; };

  renderer.domElement.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  let rafId = 0;
  let disposed = false;
  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const dt = clock.getDelta();
    const elapsed = clock.getElapsedTime();
    if (mixer) mixer.update(dt);
    if (!dragging && autoRotate) targetRotY += dt * 0.38;
    worldGroup.rotation.y += (targetRotY - worldGroup.rotation.y) * 0.1;

    floaters.children.forEach(f => {
      const u = f.userData;
      const ang = u.a + elapsed * u.sp;
      f.position.set(Math.cos(ang) * u.r, u.y0 + Math.sin(elapsed * 2 + u.a) * 0.16, Math.sin(ang) * u.r);
      f.rotation.x = elapsed * 1.2;
      f.rotation.y = elapsed * 1.5;
    });

    if (hwModel && hwModel.userData.update) {
      hwModel.userData.update(elapsed);
    }
    renderer.render(scene, camera);
  }
  animate();

  const ctrl = {
    playAnim(name, once = true) { playAnim(name, once); },
    setChar(cId, aId) { applyCharStyle(cId, aId); },
    setHardware(type) { setHardware(type); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      try { renderer.dispose(); } catch (e) {}
      ACTIVE_STAGES = ACTIVE_STAGES.filter(s => s !== ctrl);
    }
  };
  container._tvStage = ctrl;
  ACTIVE_STAGES.push(ctrl);
  return ctrl;
}

function triggerRobotReaction(animName = 'ThumbsUp') {
  ACTIVE_STAGES.forEach(s => s.playAnim(animName, true));
}
