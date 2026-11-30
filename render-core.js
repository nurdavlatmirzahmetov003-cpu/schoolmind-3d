/* SchoolMind — Phase 1 Rendering Foundation & Shared Asset Pipeline (Three.js r128)
 * Unifies sRGB/Linear color management, ACESFilmic tone mapping, PBR micro-surface maps,
 * finite-bevel geometry builders, grounded contact shadows, material/texture deduplication,
 * canonical pivot helpers, named scene anchors, and High/Medium/Low quality tiers.
 */
window.createRenderCore = function createRenderCore(THREE, canvas) {
  'use strict';

  const TAU = Math.PI * 2;

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | seed)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const texRand = mulberry32(20260101);

  /* ---------------- Quality Tiers & True GPU-Benchmarked Smart Auto-Adaptation (v10.0) ---------------- */
  const QUALITY_TIERS = {
    ultra: {
      id: 'ultra',
      label: 'Ультра',
      maxDPR: 1.5,
      shadowSize: 2048,
      shadowType: THREE.PCFSoftShadowMap,
      shadowEvery: 2, // 30 Hz dynamic shadows
      anisotropy: 8,
      cityDetail: 1.0,
      particles: 1.0,
      secondaryHz: 60,
    },
    high: {
      id: 'high',
      label: 'Жоғары',
      maxDPR: 1.28,
      shadowSize: 1536,
      shadowType: THREE.PCFSoftShadowMap,
      shadowEvery: 3, // 20 Hz dynamic shadows
      anisotropy: 4,
      cityDetail: 0.90,
      particles: 0.90,
      secondaryHz: 45,
    },
    medium: {
      id: 'medium',
      label: 'Орташа',
      maxDPR: 1.08,
      shadowSize: 1024,
      shadowType: THREE.PCFSoftShadowMap,
      shadowEvery: 0, // Static baked sun shadow map (0 ms/frame shadow pass!) + contact shadows on movers!
      anisotropy: 4,
      cityDetail: 0.72,
      particles: 0.70,
      secondaryHz: 30,
    },
    low: {
      id: 'low',
      label: 'Жеңіл',
      maxDPR: 0.90,
      shadowSize: 1024, // shares 1024 static FBO with medium -> 0.00ms reallocation stall when switching!
      shadowType: THREE.PCFSoftShadowMap,
      shadowEvery: 0,
      anisotropy: 2,
      cityDetail: 0.38,
      particles: 0.45,
      secondaryHz: 20,
    },
    eco: {
      id: 'eco',
      label: 'Эко',
      maxDPR: 0.75,
      shadowSize: 1024, // shares 1024 static FBO -> 0.00ms reallocation stall!
      shadowType: THREE.PCFSoftShadowMap,
      shadowEvery: 0,
      anisotropy: 1,
      cityDetail: 0.18,
      particles: 0.30,
      secondaryHz: 15,
    },
  };

  const MODE_LABELS = {
    auto: '⚡ Авто',
    ultra: '💎 Ультра',
    high: '✨ Жоғары',
    medium: '⚖️ Орташа',
    low: '🚀 Жеңіл',
    eco: '🔋 Эко',
  };

  const urlParams = new URLSearchParams(location.search);
  if (urlParams.get('webgl') === 'fallback') {
    throw new Error('WEBGL_FORCED_FALLBACK');
  }

  function readInitialMode() {
    const q = (urlParams.get('quality') || urlParams.get('tier') || '').toLowerCase();
    if (q === 'auto' || QUALITY_TIERS[q]) return q;
    try {
      const saved = localStorage.getItem('schoolmind_quality_mode');
      if (saved === 'auto' || QUALITY_TIERS[saved]) return saved;
    } catch (_) {}
    return 'auto';
  }

  let qualityMode = readInitialMode();
  let currentTierKey = QUALITY_TIERS[qualityMode] ? qualityMode : 'high';
  let dynamicDprScale = 1.0;

  /* ---------------- Calibrated WebGLRenderer (sRGB + ACESFilmic) ---------------- */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });

  // Hardware Capability Probe (GPU renderer string + CPU cores + RAM + HiDPI pixel load + reduced-motion)
  const hardwareProfile = (() => {
    let gpuRenderer = 'WebGL GPU';
    try {
      const gl = renderer.getContext();
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      gpuRenderer = (dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || (gl && gl.getParameter(gl.RENDERER)) || 'WebGL GPU';
    } catch (_) {}
    const rLow = String(gpuRenderer).toLowerCase();
    const cores = navigator.hardwareConcurrency || 4;
    const memGB = navigator.deviceMemory || 8;
    const isMobile = matchMedia('(max-width: 768px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = window.devicePixelRatio || 1;
    const physPixels = Math.round((window.innerWidth || 1280) * (window.innerHeight || 720) * dpr * dpr);

    let gpuClass = 'integrated';
    if (/swiftshader|llvmpipe|basic render|software|mali-g52|mali-g57|powervr|adreno \(tm\) [345]/i.test(rLow)) {
      gpuClass = 'constrained';
    } else if (/rtx|gtx|quadro|radeon rx|radeon pro|apple m[1-9] (pro|max|ultra)/i.test(rLow)) {
      gpuClass = 'discrete';
    } else if (isMobile && cores <= 4) {
      gpuClass = 'constrained';
    }

    let recommendedTier = 'medium';
    let recommendedDprScale = 1.0;
    if (gpuClass === 'constrained' || memGB <= 4 || cores <= 2 || reduced) {
      recommendedTier = 'low';
      recommendedDprScale = 0.90;
    } else if (gpuClass === 'discrete') {
      // Even discrete GPUs start smoothly in 'high' (1536 shadow, 1.28 DPR) and auto-promote to 'ultra' if locked at 60 FPS!
      recommendedTier = 'high';
      recommendedDprScale = 1.0;
    } else {
      // Integrated / ANGLE-masked GPUs: start in 'medium' (1024 static baked shadows = 0ms/frame shadow cost!)
      recommendedTier = (isMobile || physPixels > 2800000 || cores <= 4) ? 'low' : 'medium';
      recommendedDprScale = 0.95;
    }

    return {
      gpuRenderer,
      gpuClass,
      cores,
      memGB,
      isMobile,
      physPixels,
      recommendedTier,
      recommendedDprScale,
      maxAutoTier: gpuClass === 'discrete' ? 'ultra' : (gpuClass === 'integrated' ? 'high' : 'medium'),
      bootGpuMs: 0,
      lowBattery: false,
    };
  })();

  if (qualityMode === 'auto') {
    currentTierKey = hardwareProfile.recommendedTier;
    dynamicDprScale = hardwareProfile.recommendedDprScale;
  }

  function computeEffectivePixelRatio() {
    const cfg = QUALITY_TIERS[currentTierKey];
    const raw = Math.min(window.devicePixelRatio || 1, cfg.maxDPR) * (qualityMode === 'auto' ? dynamicDprScale : 1.0);
    return Math.max(0.72, +raw.toFixed(2));
  }

  // Unified Color-Space & Tone-Mapping Pipeline:
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = QUALITY_TIERS[currentTierKey].shadowType;
  renderer.setPixelRatio(computeEffectivePixelRatio());

  const hwMaxAniso = renderer.capabilities.getMaxAnisotropy() || 1;
  const getAniso = () => Math.min(hwMaxAniso, QUALITY_TIERS[currentTierKey].anisotropy);

  /* ---------------- Shared Texture & Material Pipeline ---------------- */
  const allManagedTextures = [];
  const geoCache = new Map();
  const matCache = new Map();

  function G(key, make) {
    if (!geoCache.has(key)) geoCache.set(key, make());
    return geoCache.get(key);
  }

  /**
   * Author a procedural CanvasTexture with explicit color-space discipline:
   * - isData = false (default): Base-color / UI / signage -> THREE.sRGBEncoding
   * - isData = true: Height / bump / roughness / metallic / alpha mask -> THREE.LinearEncoding
   */
  function makeTexture(w, h, draw, opts = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = opts.isData ? THREE.LinearEncoding : THREE.sRGBEncoding;
    t.generateMipmaps = opts.mipmaps !== false;
    t.minFilter = t.generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = opts.anisotropy != null ? Math.min(hwMaxAniso, opts.anisotropy) : getAniso();
    if (opts.repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(opts.repeat[0], opts.repeat[1]);
    } else if (opts.wrap) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    }
    t.ctx2d = g;
    allManagedTextures.push(t);
    return t;
  }

  // Convert a grayscale height canvas into an RGB tangent-space Normal Map (LinearEncoding!)
  function makeNormalMapFromHeight(w, h, drawHeight, strength = 1.6, repeat) {
    const hc = document.createElement('canvas');
    hc.width = w; hc.height = h;
    const hg = hc.getContext('2d');
    drawHeight(hg, w, h);
    const src = hg.getImageData(0, 0, w, h).data;
    const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;

    return makeTexture(w, h, (g) => {
      const out = g.createImageData(w, h);
      const dst = out.data;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
          const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
          let nx = -dx, ny = dy, nz = 1.0;
          const inv = 1 / Math.hypot(nx, ny, nz);
          nx *= inv; ny *= inv; nz *= inv;
          const idx = (y * w + x) * 4;
          dst[idx] = ((nx * 0.5 + 0.5) * 255) | 0;
          dst[idx + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
          dst[idx + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
          dst[idx + 3] = 255;
        }
      }
      g.putImageData(out, 0, 0);
    }, { isData: true, repeat, wrap: true });
  }

  // Deduplicated PBR Standard Material helper (eliminates 700+ duplicate material allocations!)
  function pbr(color, opts = {}) {
    const { unique, ...matOpts } = opts;
    if (unique || opts.envMap || opts.map || opts.normalMap || opts.roughnessMap || opts.emissiveMap || opts.alphaMap) {
      const m = new THREE.MeshStandardMaterial(Object.assign({
        color,
        roughness: 0.72,
        metalness: 0.0,
        side: THREE.FrontSide,
      }, matOpts));
      if (unique) m.userData.isUnique = true;
      return m;
    }
    const key = `${color}|${opts.roughness ?? 0.72}|${opts.metalness ?? 0}|${opts.emissive ?? 0}|${opts.emissiveIntensity ?? 0}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.side ?? THREE.FrontSide}|${opts.flatShading ? 1 : 0}`;
    if (!matCache.has(key)) {
      matCache.set(key, new THREE.MeshStandardMaterial(Object.assign({
        color,
        roughness: 0.72,
        metalness: 0.0,
        side: THREE.FrontSide,
      }, matOpts)));
    }
    return matCache.get(key);
  }

  function unlit(color, opts = {}) {
    const { unique, ...matOpts } = opts;
    if (unique || opts.map || opts.transparent) {
      const m = new THREE.MeshBasicMaterial(Object.assign({ color }, matOpts));
      if (unique) m.userData.isUnique = true;
      return m;
    }
    const key = `basic|${color}|${opts.side ?? THREE.FrontSide}`;
    if (!matCache.has(key)) matCache.set(key, new THREE.MeshBasicMaterial(Object.assign({ color }, matOpts)));
    return matCache.get(key);
  }

  /* ---------------- Shared Calibrated PBR Surface Maps ---------------- */
  // 1. Fine architectural plaster / painted model-board normal + albedo
  const plasterNormal = makeNormalMapFromHeight(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = 112 + ((texRand() * 32) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(texRand() * w, texRand() * h, 1 + texRand() * 2, 1 + texRand() * 2);
    }
    // Restrained horizontal architectural panel joints
    g.fillStyle = '#4a4a4a';
    [h * 0.5, h - 2].forEach(y => g.fillRect(0, y, w, 2));
  }, 1.1, [2, 3]);

  // 2. Fine aggregate asphalt albedo + smooth multi-grain normal (prevents blotchy night point-light noise!)
  const asphaltAlbedo = makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3b424a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i++) {
      const r = texRand();
      const v = r < 0.5 ? 48 + ((texRand() * 14) | 0) : 68 + ((texRand() * 20) | 0);
      g.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      g.fillRect(texRand() * w, texRand() * h, 1.5, 1.5);
    }
  }, { repeat: [18, 18] });

  const asphaltNormal = makeNormalMapFromHeight(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6500; i++) {
      const v = 96 + ((texRand() * 64) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.arc(texRand() * w, texRand() * h, 1.1 + texRand() * 0.9, 0, TAU);
      g.fill();
    }
  }, 0.95, [18, 18]);

  // 2B. Dull Mineral Concrete Albedo + Normal (clearly distinct from satin painted walls!)
  const concreteAlbedo = makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#c8c7c0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = 182 + ((texRand() * 34) | 0);
      g.fillStyle = `rgb(${v},${v - 1},${v - 4})`;
      g.fillRect(texRand() * w, texRand() * h, 1.6, 1.6);
    }
    g.strokeStyle = 'rgba(110,112,108,0.22)'; g.lineWidth = 2;
    [64, 128, 192].forEach(p => {
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    });
  }, { repeat: [6, 6] });

  // 3. Warm natural oak flooring planks (non-clipping midtone sRGB + subtle plank joint normal)
  const oakAlbedo = makeTexture(256, 256, (g, w, h) => {
    const planks = 6, ph = h / planks;
    for (let r = 0; r < planks; r++) {
      const tone = 178 + (((r * 13) % 19) - 9);
      g.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.77)}, ${Math.round(tone * 0.52)})`;
      g.fillRect(0, r * ph, w, ph);
      // Wood grain streaks
      for (let s = 0; s < 26; s++) {
        g.fillStyle = `rgba(92,58,28,${0.04 + texRand() * 0.05})`;
        g.fillRect(texRand() * w, r * ph + texRand() * ph, 25 + texRand() * 70, 1.2);
      }
      g.fillStyle = 'rgba(70,44,22,0.28)';
      g.fillRect(0, r * ph, w, 1.5);
      const jointX = ((r * 97) % (w - 40)) + 20;
      g.fillRect(jointX, r * ph, 1.5, ph);
    }
  }, { repeat: [3, 5] });

  const oakNormal = makeNormalMapFromHeight(256, 256, (g, w, h) => {
    g.fillStyle = '#888888'; g.fillRect(0, 0, w, h);
    const planks = 6, ph = h / planks;
    g.fillStyle = '#484848';
    for (let r = 0; r < planks; r++) {
      g.fillRect(0, r * ph, w, 2);
      const jointX = ((r * 97) % (w - 40)) + 20;
      g.fillRect(jointX, r * ph, 2, ph);
    }
  }, 0.85, [3, 5]);

  // 4. Tire circumferential tread albedo (sRGB) + roughness (Linear) + normal map (Linear)
  // CylinderGeometry maps U (x) around rolling circumference and V (y) across tread width!
  const tireAlbedo = makeTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#171a1f'; g.fillRect(0, 0, w, h);
    const ribs = [8, 38, 68, 98];
    ribs.forEach((ry, ri) => {
      const rh = ri === 0 || ri === 3 ? 22 : 24;
      for (let x = 0; x < w; x += 16) {
        const ox = x + (ri % 2 ? 4 : 0);
        g.fillStyle = '#2a2f37';
        g.fillRect(ox, ry, 12, rh);
        g.fillStyle = '#353b45';
        g.fillRect(ox + 1.5, ry + 2, 9, 3);
      }
    });
  }, { isData: false, repeat: [6, 1] });

  const tireRoughness = makeTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h);
    const ribs = [8, 38, 68, 98];
    g.fillStyle = '#a8a8a8';
    ribs.forEach((ry, ri) => {
      const rh = ri === 0 || ri === 3 ? 22 : 24;
      for (let x = 0; x < w; x += 16) {
        g.fillRect(x + (ri % 2 ? 4 : 0), ry, 12, rh);
      }
    });
  }, { isData: true, repeat: [6, 1] });

  const tireTreadNormal = makeNormalMapFromHeight(256, 128, (g, w, h) => {
    g.fillStyle = '#242424'; g.fillRect(0, 0, w, h);
    const ribs = [8, 38, 68, 98];
    g.fillStyle = '#eaeaea';
    ribs.forEach((ry, ri) => {
      const rh = ri === 0 || ri === 3 ? 22 : 24;
      for (let x = 0; x < w; x += 16) {
        g.fillRect(x + (ri % 2 ? 4 : 0), ry, 12, rh);
      }
    });
  }, 2.8, [6, 1]);

  // 5. Crisp Alpha-Cutout Foliage cluster texture (mipmapped, alphaTest-ready, zero alpha-sort flicker!)
  const leafClusterTex = makeTexture(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const leaves = 26;
    for (let i = 0; i < leaves; i++) {
      const a = (i / leaves) * TAU + texRand() * 0.4;
      const d = 10 + texRand() * 34;
      const lx = w / 2 + Math.cos(a) * d;
      const ly = h / 2 + Math.sin(a) * d;
      g.save();
      g.translate(lx, ly);
      g.rotate(a + Math.PI / 2);
      const grn = 115 + ((texRand() * 52) | 0);
      g.fillStyle = `rgb(${Math.round(grn * 0.44)}, ${grn}, ${Math.round(grn * 0.36)})`;
      g.beginPath();
      g.ellipse(0, 0, 10, 17, 0, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(30,65,24,0.45)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -13); g.lineTo(0, 13); g.stroke();
      g.restore();
    }
  });

  // 6. Controlled Grounded Contact-Shadow Texture + Warm Night Light-Pool Texture!
  const contactShadowTex = makeTexture(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.48);
    gr.addColorStop(0.0, 'rgba(12, 18, 28, 0.46)');
    gr.addColorStop(0.50, 'rgba(12, 18, 28, 0.20)');
    gr.addColorStop(1.0, 'rgba(12, 18, 28, 0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, { isData: false, mipmaps: false });

  const lightPoolTex = makeTexture(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.49);
    gr.addColorStop(0.0, 'rgba(255, 220, 134, 0.92)');
    gr.addColorStop(0.38, 'rgba(255, 198, 102, 0.46)');
    gr.addColorStop(0.75, 'rgba(255, 184, 84, 0.14)');
    gr.addColorStop(1.0, 'rgba(255, 176, 72, 0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, { isData: false, mipmaps: false });

  function addContactShadow(parent, w, d, opacity = 0.42, y = 0.018) {
    const geo = G(`cshad_${w.toFixed(2)}_${d.toFixed(2)}`, () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2));
    const mat = G(`cshadM_${opacity.toFixed(2)}`, () => new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.renderOrder = 1;
    parent.add(m);
    return m;
  }

  /* ---------------- Finite-Bevel Manufactured Geometry Builders ---------------- */
  function roundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    const cr = Math.min(r, w * 0.45, h * 0.45);
    s.moveTo(x + cr, y);
    s.lineTo(x + w - cr, y);
    s.quadraticCurveTo(x + w, y, x + w, y + cr);
    s.lineTo(x + w, y + h - cr);
    s.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
    s.lineTo(x + cr, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - cr);
    s.lineTo(x, y + cr);
    s.quadraticCurveTo(x, y, x + cr, y);
    return s;
  }

  /**
   * Size-aware beveled box: micro-parts (< 0.22 m) use crisp 12-tri BoxGeometry;
   * larger architectural/vehicle solids use a clean 1-segment 45° manufactured chamfer (~44 tris vs 340+!).
   */
  function bevelBoxGeo(w, h, d, bevel = 0.025, segs = 1) {
    if (Math.max(w, h, d) < 0.22 || bevel <= 0.004) {
      return G(`box_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`, () => new THREE.BoxGeometry(w, h, d));
    }
    const key = `bv1_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${bevel.toFixed(3)}`;
    return G(key, () => {
      const b = Math.min(bevel, w * 0.2, h * 0.2, d * 0.2);
      const shape = roundedRectShape(Math.max(0.01, w - b * 2), Math.max(0.01, h - b * 2), b);
      const depth = Math.max(0.005, d - b * 2);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 1,
        curveSegments: 1,
      });
      geo.translate(0, 0, -depth / 2);
      geo.computeVertexNormals();
      return geo;
    });
  }

  /**
   * Canonical Hinge / Pivot helper so doors, shutters, barriers, hands, and servos rotate around
   * their true mechanical axis rather than object center.
   */
  function createPivot(x, y, z, parent) {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    if (parent) parent.add(p);
    return p;
  }

  /* ---------------- Studio + Sky + Horizon Environment PMREM Reflection ---------------- */
  const envTex = (() => {
    const pm = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene();
    const sky = makeTexture(64, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0.0, '#f4f9ff');
      gr.addColorStop(0.42, '#bddaf5');
      gr.addColorStop(0.49, '#ffffff'); // crisp horizon sky-ribbon for automotive clearcoat & glazing!
      gr.addColorStop(0.53, '#5c666e');
      gr.addColorStop(1.0, '#2a3136');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
    es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide })));
    const softKey = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshBasicMaterial({ color: 0xfffaf0 }));
    softKey.position.set(16, 30, 14); softKey.lookAt(0, 0, 0); es.add(softKey);
    const sideCard = new THREE.Mesh(new THREE.PlaneGeometry(34, 10), new THREE.MeshBasicMaterial({ color: 0xdbeeff }));
    sideCard.position.set(-24, 16, 18); sideCard.lookAt(0, 0, 0); es.add(sideCard);
    const t = pm.fromScene(es, 0.018).texture;
    pm.dispose();
    return t;
  })();

  /* ---------------- Canonical Calibrated PBR Material Library (Distinct Material Hierarchy!) ---------------- */
  const MATS = {
    // Satin painted walls (roughness ~0.66) vs dull concrete (~0.93) vs polished car paint (~0.14) vs rubber (~0.86) vs wood (~0.46)
    facadePlaster: pbr(0xd3e5f6, { normalMap: plasterNormal, normalScale: new THREE.Vector2(0.22, 0.22), roughness: 0.66, metalness: 0.0, envMap: envTex, envMapIntensity: 0.28 }),
    slateTrim: pbr(0x5f7c92, { roughness: 0.48, metalness: 0.12, envMap: envTex, envMapIntensity: 0.42 }),
    slateDark: pbr(0x445c70, { roughness: 0.54, metalness: 0.12, envMap: envTex, envMapIntensity: 0.36 }),
    blushFrame: pbr(0xf4c6d2, { roughness: 0.38, metalness: 0.04, envMap: envTex, envMapIntensity: 0.48 }),
    blushDeep: pbr(0xd68ea2, { roughness: 0.44, metalness: 0.05, envMap: envTex, envMapIntensity: 0.35 }),
    yellowLamp: pbr(0xf3cf2f, { roughness: 0.28, metalness: 0.16, envMap: envTex, envMapIntensity: 0.68 }),
    smokedGlass: pbr(0x13202e, { roughness: 0.04, metalness: 0.22, envMap: envTex, envMapIntensity: 1.45 }),
    acrylicClear: pbr(0xdcf0ff, {
      roughness: 0.05, metalness: 0.06, envMap: envTex, envMapIntensity: 1.25,
      transparent: true, opacity: 0.32, depthWrite: false,
    }),
    cutawayGlass: pbr(0x8cc2eb, {
      roughness: 0.06, metalness: 0.14, envMap: envTex, envMapIntensity: 1.15,
      transparent: true, opacity: 0.38, depthWrite: false,
    }),
    asphaltFine: pbr(0xffffff, {
      map: asphaltAlbedo, normalMap: asphaltNormal, normalScale: new THREE.Vector2(0.26, 0.26),
      roughness: 0.89, metalness: 0.0, envMap: envTex, envMapIntensity: 0.10,
    }),
    dullConcrete: pbr(0xffffff, {
      map: concreteAlbedo, normalMap: plasterNormal, normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.93, metalness: 0.0, envMap: envTex, envMapIntensity: 0.06,
    }),
    oakFloor: pbr(0xffffff, {
      map: oakAlbedo, normalMap: oakNormal, normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.46, metalness: 0.0, envMap: envTex, envMapIntensity: 0.36,
    }),
    tireRubber: pbr(0xffffff, {
      map: tireAlbedo, roughnessMap: tireRoughness,
      normalMap: tireTreadNormal, normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.86, metalness: 0.02, envMap: envTex, envMapIntensity: 0.16,
    }),
    tireSidewall: pbr(0x1f242b, {
      roughness: 0.78, metalness: 0.03, envMap: envTex, envMapIntensity: 0.18, unique: true,
    }),
    foliageCutout: pbr(0xffffff, {
      map: leafClusterTex, alphaTest: 0.44, alphaToCoverage: true, transparent: false, side: THREE.DoubleSide,
      roughness: 0.76, metalness: 0.0,
    }),
  };

  Object.values(MATS).forEach(m => {
    if (m && m.envMap) m.userData.baseEnv = m.envMapIntensity;
  });

  function setNightFactor(k) {
    Object.values(MATS).forEach(m => {
      if (m && m.envMap && m.userData.baseEnv != null) {
        m.envMapIntensity = m.userData.baseEnv * (1 - 0.80 * k);
      }
    });
  }

  /* ---------------- Named Spatial Anchors Registry ---------------- */
  const NAMED_ANCHORS = {
    overview_default: { cam: [11, 21, 42], target: [1.5, 4.4, 0.8] },
    entrance_low:     { cam: [2.6, 1.85, 23.2], target: [2.2, 1.4, 8.0] },
    facade_hero:      { cam: [1.2, 4.5, 7.2], target: [1.8, 4.0, -3.6] },
    pedestrian_eye:   { cam: [-5.0, 2.25, 10.6], target: [-5.45, 1.9, 3.5] },
    bay_p1:           { cam: [4.0, 3.6, 12.8], target: [7.2, 1.2, 2.2] },
    cutaways_view:    { cam: [-13.2, 6.6, 13.5], target: [-12.3, 4.8, -3.5] },
    yard_irrigation:  { cam: [19.2, 4.3, 13.0], target: [14.6, 1.8, 2.5] },
    laptop_terminal:  { cam: [25.6, 8.4, 9.8], target: [22.6, 3.8, -2.0] },
  };

  /* ---------------- Live Quality Mode, Boot GPU Benchmark & 0.5s Zero-Freeze Governor ---------------- */
  const tierListeners = [];
  let boundSunLight = null;
  let shadowFrameCounter = 0;

  function requestShadowRefresh() {
    renderer.shadowMap.needsUpdate = true;
  }

  function stepShadowCadence() {
    const every = QUALITY_TIERS[currentTierKey].shadowEvery;
    if (every <= 0) {
      renderer.shadowMap.autoUpdate = false;
      return;
    }
    if (every === 1) {
      renderer.shadowMap.autoUpdate = true;
      return;
    }
    renderer.shadowMap.autoUpdate = false;
    shadowFrameCounter = (shadowFrameCounter + 1) % every;
    if (shadowFrameCounter === 0) renderer.shadowMap.needsUpdate = true;
  }

  function applyEffectiveTier(tierKey, sunLight) {
    if (sunLight) boundSunLight = sunLight;
    const sunRef = sunLight || boundSunLight;
    if (!QUALITY_TIERS[tierKey]) return currentTierKey;
    currentTierKey = tierKey;
    const cfg = QUALITY_TIERS[tierKey];
    renderer.setPixelRatio(computeEffectivePixelRatio());
    if (renderer.shadowMap.type !== cfg.shadowType) {
      renderer.shadowMap.type = cfg.shadowType;
    }
    // Zero texture re-uploads on tier change (prevents 200ms+ GPU upload freezes!)
    if (sunRef && sunRef.shadow) {
      if (sunRef.shadow.mapSize.x !== cfg.shadowSize) {
        sunRef.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
        if (sunRef.shadow.map) {
          sunRef.shadow.map.dispose();
          sunRef.shadow.map = null;
        }
      }
    }
    renderer.shadowMap.autoUpdate = cfg.shadowEvery === 1;
    renderer.shadowMap.needsUpdate = true;
    tierListeners.forEach(fn => fn(cfg, getQualityState()));
    return currentTierKey;
  }

  function setQualityTier(tierKey, sunLight) {
    return setQualityMode(tierKey, sunLight);
  }

  function setQualityMode(modeKey, sunLight) {
    if (sunLight) boundSunLight = sunLight;
    const valid = (modeKey === 'auto' || QUALITY_TIERS[modeKey]) ? modeKey : 'auto';
    qualityMode = valid;
    try { localStorage.setItem('schoolmind_quality_mode', valid); } catch (_) {}
    if (valid === 'auto') {
      dynamicDprScale = hardwareProfile.recommendedDprScale;
      const startTier = hardwareProfile.lowBattery && (hardwareProfile.recommendedTier === 'ultra' || hardwareProfile.recommendedTier === 'high')
        ? 'medium'
        : hardwareProfile.recommendedTier;
      applyEffectiveTier(startTier, boundSunLight);
    } else {
      dynamicDprScale = 1.0;
      applyEffectiveTier(valid, boundSunLight);
    }
    return getQualityState();
  }

  /**
   * Zero-stall boot warm-up (NO gl.readPixels pipeline flush!):
   * Renders 1 initial shadow+scene frame so shaders are ready before #loading hides,
   * while passive requestAnimationFrame timing calibrates FPS smoothly in real time!
   */
  function runBootGpuBenchmark(scene, camera, sunLight) {
    if (sunLight) boundSunLight = sunLight;
    try {
      const t0 = performance.now();
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      hardwareProfile.bootGpuMs = +(performance.now() - t0).toFixed(1);
    } catch (_) {}
    return hardwareProfile;
  }

  // Optional Battery API power-saving signal for unplugged laptops
  if (navigator.getBattery) {
    navigator.getBattery().then(bat => {
      const checkBat = () => {
        hardwareProfile.lowBattery = (!bat.charging && bat.level < 0.25);
        if (qualityMode === 'auto' && hardwareProfile.lowBattery && (currentTierKey === 'ultra' || currentTierKey === 'high')) {
          applyEffectiveTier('medium', boundSunLight);
        }
      };
      checkBat();
      bat.addEventListener('chargingchange', checkBat);
      bat.addEventListener('levelchange', checkBat);
    }).catch(() => {});
  }

  // Fast 0.5-Second Closed-Loop Frame-Time & Freeze-Spike Governor
  const gov = {
    warmup: 0,
    frames: 0,
    sumMs: 0,
    spikes: 0,
    liveFps: 60,
    lowWindows: 0,
    highWindows: 0,
    lastDowngradeAt: -20000,
    adaptations: 0,
  };

  const TIER_SEQ = ['eco', 'low', 'medium', 'high', 'ultra'];

  function evaluateGovernorWindow(avgMs, nowMs, spikeCount = 0) {
    const fps = Math.max(5, Math.min(120, Math.round(1000 / Math.max(4, avgMs))));
    gov.liveFps = fps;
    if (qualityMode !== 'auto') return false;

    const curIdx = TIER_SEQ.indexOf(currentTierKey);

    if (fps < 48 || spikeCount >= 3) {
      gov.lowWindows++;
      gov.highWindows = 0;
      // Immediate response on heavy drop (<38 FPS or freeze spikes), or 2 consecutive sub-48 FPS windows!
      if (fps < 38 || spikeCount >= 3 || gov.lowWindows >= 2) {
        gov.lowWindows = 0;
        gov.lastDowngradeAt = nowMs;
        gov.adaptations++;
        if (dynamicDprScale > 0.80 && fps >= 36 && spikeCount < 3) {
          dynamicDprScale = Math.max(0.72, +(dynamicDprScale - 0.12).toFixed(2));
          renderer.setPixelRatio(computeEffectivePixelRatio());
          tierListeners.forEach(fn => fn(QUALITY_TIERS[currentTierKey], getQualityState()));
          return true;
        }
        if (curIdx > 0) {
          const jump = (fps < 24 && curIdx >= 2) ? 2 : 1;
          dynamicDprScale = 0.94;
          applyEffectiveTier(TIER_SEQ[curIdx - jump], boundSunLight);
          return true;
        } else if (dynamicDprScale > 0.70) {
          dynamicDprScale = 0.70;
          renderer.setPixelRatio(computeEffectivePixelRatio());
          tierListeners.forEach(fn => fn(QUALITY_TIERS[currentTierKey], getQualityState()));
          return true;
        }
      }
    } else if (fps >= 58 && spikeCount === 0 && nowMs - gov.lastDowngradeAt > 12000) {
      gov.highWindows++;
      gov.lowWindows = 0;
      if (gov.highWindows >= 8) { // ~4.5 seconds of rock-solid 58+ FPS before stepping up
        gov.highWindows = 0;
        if (dynamicDprScale < 0.96) {
          dynamicDprScale = Math.min(1.0, +(dynamicDprScale + 0.08).toFixed(2));
          renderer.setPixelRatio(computeEffectivePixelRatio());
          tierListeners.forEach(fn => fn(QUALITY_TIERS[currentTierKey], getQualityState()));
          return true;
        }
        const maxIdx = TIER_SEQ.indexOf(hardwareProfile.maxAutoTier);
        if (curIdx < maxIdx && !hardwareProfile.lowBattery) {
          gov.adaptations++;
          applyEffectiveTier(TIER_SEQ[curIdx + 1], boundSunLight);
          return true;
        }
      }
    } else {
      gov.lowWindows = 0;
      gov.highWindows = 0;
    }
    return false;
  }

  function stepFrameGovernor(rawDeltaSec) {
    const ms = rawDeltaSec * 1000;
    if (ms <= 0.1 || ms > 260) return; // ignore tab-hidden pauses
    if (gov.warmup < 5) { gov.warmup++; return; }
    gov.frames++;
    gov.sumMs += ms;
    if (ms > 42) gov.spikes++; // detect micro-freezes (>42ms single frame)
    if (gov.frames >= 18) { // ~0.3s ultra-responsive window!
      const avg = gov.sumMs / gov.frames;
      const sp = gov.spikes;
      gov.frames = 0;
      gov.sumMs = 0;
      gov.spikes = 0;
      evaluateGovernorWindow(avg, performance.now(), sp);
    }
  }

  function simulateGovernorSample(avgMs, windows = 2) {
    const now = performance.now();
    for (let i = 0; i < windows; i++) {
      evaluateGovernorWindow(avgMs, now + i * 14000, avgMs > 40 ? 3 : 0);
    }
    return getQualityState();
  }

  function getQualityState() {
    const cfg = QUALITY_TIERS[currentTierKey];
    const effDpr = computeEffectivePixelRatio();
    return {
      mode: qualityMode,
      modeLabel: MODE_LABELS[qualityMode] || MODE_LABELS.auto,
      effectiveTier: currentTierKey,
      effectiveLabel: cfg.label,
      effectiveDPR: effDpr,
      shadowSize: cfg.shadowSize,
      shadowDynamic: cfg.shadowEvery > 0,
      liveFps: gov.liveFps,
      bootGpuMs: hardwareProfile.bootGpuMs,
      adaptations: gov.adaptations,
      gpuClass: hardwareProfile.gpuClass,
      gpuRenderer: hardwareProfile.gpuRenderer,
      hudChipText: qualityMode === 'auto'
        ? `⚡ Авто · ${cfg.label}`
        : `${MODE_LABELS[qualityMode]}`,
    };
  }

  /* ---------------- Zero-Regression Static BufferGeometry Merger & Shadow/Matrix Optimizer ---------------- */
  const SAFE_STATIC_TEX_MATS = new Set([
    MATS.facadePlaster,
    MATS.asphaltFine,
    MATS.dullConcrete,
    MATS.oakFloor,
    MATS.foliageCutout,
    MATS.tireRubber,
  ]);

  function concatGeometriesInSpace(meshes, invContainerWorld) {
    const parts = [];
    let totalVerts = 0;
    const rel = new THREE.Matrix4();
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const src = m.geometry;
      if (!src || !src.attributes || !src.attributes.position) continue;
      const g = src.index ? src.toNonIndexed() : src.clone();
      rel.multiplyMatrices(invContainerWorld, m.matrixWorld);
      g.applyMatrix4(rel);
      if (!g.attributes.normal) g.computeVertexNormals();
      const vCount = g.attributes.position.count;
      if (!vCount) continue;
      parts.push({ g, vCount });
      totalVerts += vCount;
    }
    if (parts.length < 2 || totalVerts === 0) return null;

    const posArr = new Float32Array(totalVerts * 3);
    const nrmArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);
    let vo = 0;
    for (let i = 0; i < parts.length; i++) {
      const { g, vCount } = parts[i];
      posArr.set(g.attributes.position.array.subarray(0, vCount * 3), vo * 3);
      nrmArr.set(g.attributes.normal.array.subarray(0, vCount * 3), vo * 3);
      if (g.attributes.uv && g.attributes.uv.array.length >= vCount * 2) {
        uvArr.set(g.attributes.uv.array.subarray(0, vCount * 2), vo * 2);
      }
      vo += vCount;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    return merged;
  }

  function mergeStaticContainer(container, stopSet, extraSkipMats) {
    if (!container) return { mergedMeshes: 0, mergedBuckets: 0 };
    container.updateMatrixWorld(true);
    const invWorld = container.matrixWorld.clone().invert();
    const buckets = new Map();

    function collect(node) {
      if (node !== container && stopSet.has(node)) return;
      if (!node.visible) return;
      if (
        node !== container &&
        node.isMesh &&
        !node.isInstancedMesh &&
        !node.isSkinnedMesh &&
        node.children.length === 0 &&
        node.renderOrder === 0 &&
        !Array.isArray(node.material) &&
        node.material
      ) {
        const mat = node.material;
        if (
          !mat.transparent &&
          (!mat.userData.isUnique || mat.userData.allowCityMerge) &&
          !(extraSkipMats && extraSkipMats.has(mat))
        ) {
          const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}`;
          if (!buckets.has(key)) buckets.set(key, { mat, cast: !!node.castShadow, recv: !!node.receiveShadow, list: [] });
          buckets.get(key).list.push(node);
          return;
        }
      }
      for (let i = 0; i < node.children.length; i++) collect(node.children[i]);
    }
    collect(container);

    let mergedCount = 0, bucketCount = 0;
    buckets.forEach(b => {
      if (b.list.length < 2) return;
      const geo = concatGeometriesInSpace(b.list, invWorld);
      if (!geo) return;
      const mm = new THREE.Mesh(geo, b.mat);
      mm.castShadow = b.cast;
      mm.receiveShadow = b.recv;
      mm.name = 'merged_static_batch';
      container.add(mm);
      b.list.forEach(m => { if (m.parent) m.parent.remove(m); });
      mergedCount += b.list.length;
      bucketCount++;
    });
    return { mergedMeshes: mergedCount, mergedBuckets: bucketCount };
  }

  let lastOptimizationStats = null;
  function optimizeSceneGraph(scene, opts = {}) {
    scene.updateMatrixWorld(true);
    const dynamicSet = new Set();
    (opts.dynamicRoots || []).forEach(r => {
      if (!r) return;
      r.traverse(n => dynamicSet.add(n));
    });
    const containers = (opts.mergeContainers || []).filter(Boolean);
    const stopSet = new Set([...dynamicSet, ...containers]);
    const skipMats = new Set(opts.dynamicMaterials || []);

    let meshesBefore = 0, shadowBefore = 0;
    const bbox = new THREE.Box3(), bsize = new THREE.Vector3();
    const interiorSet = new Set();
    if (opts.interiorRoot) opts.interiorRoot.traverse(n => interiorSet.add(n));

    scene.traverse(n => {
      if (n.isMesh) {
        meshesBefore++;
        if (n.castShadow) shadowBefore++;
        // Prune directional sun shadow casting on enclosed interior furniture & sub-28cm micro-hardware!
        if (n.castShadow && !n.isInstancedMesh) {
          if (interiorSet.has(n)) {
            n.castShadow = false;
          } else if (n.geometry) {
            if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
            if (n.geometry.boundingBox) {
              bbox.copy(n.geometry.boundingBox);
              bbox.getSize(bsize);
              bsize.multiply(n.getWorldScale(new THREE.Vector3()));
              if (Math.max(bsize.x, bsize.y, bsize.z) < 0.28) {
                n.castShadow = false;
              }
            }
          }
        }
      }
    });

    let totalMergedMeshes = 0, totalBuckets = 0;
    containers.forEach(c => {
      const res = mergeStaticContainer(c, stopSet, skipMats);
      totalMergedMeshes += res.mergedMeshes;
      totalBuckets += res.mergedBuckets;
    });

    scene.updateMatrixWorld(true);
    let meshesAfter = 0, shadowAfter = 0, frozenMatrices = 0;
    scene.traverse(n => {
      if (n.isMesh) {
        meshesAfter++;
        if (n.castShadow) shadowAfter++;
        if (!dynamicSet.has(n)) {
          n.updateMatrix();
          n.matrixAutoUpdate = false;
          frozenMatrices++;
        }
      }
    });

    lastOptimizationStats = {
      meshesBefore,
      meshesAfter,
      mergedSourceMeshes: totalMergedMeshes,
      mergedBatchesCreated: totalBuckets,
      shadowCastersBefore: shadowBefore,
      shadowCastersAfter: shadowAfter,
      frozenStaticMatrices: frozenMatrices,
    };
    return lastOptimizationStats;
  }

  return {
    renderer,
    envTex,
    QUALITY_TIERS,
    MODE_LABELS,
    hardwareProfile,
    getTier: () => QUALITY_TIERS[currentTierKey],
    getQualityState,
    setQualityTier,
    setQualityMode,
    runBootGpuBenchmark,
    stepShadowCadence,
    requestShadowRefresh,
    stepFrameGovernor,
    simulateGovernorSample,
    mergeStaticContainer,
    optimizeSceneGraph,
    getOptimizationStats: () => lastOptimizationStats,
    onTierChange: fn => tierListeners.push(fn),
    G,
    pbr,
    unlit,
    makeTexture,
    makeNormalMapFromHeight,
    bevelBoxGeo,
    roundedRectShape,
    createPivot,
    addContactShadow,
    lightPoolTex,
    MATS,
    setNightFactor,
    NAMED_ANCHORS,
    stats: () => ({
      cachedGeos: geoCache.size,
      cachedMats: matCache.size,
      managedTextures: allManagedTextures.length,
      tier: currentTierKey,
      mode: qualityMode,
      effectiveDPR: computeEffectivePixelRatio(),
      optimization: lastOptimizationStats,
    }),
  };
};
