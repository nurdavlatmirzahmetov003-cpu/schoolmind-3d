(() => {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const loadingEl = $('#loading');

function fail(msg) {
  if (loadingEl) {
    loadingEl.textContent = msg;
    loadingEl.classList.add('err');
  }
}

if (!window.THREE || !THREE.OrbitControls || !window.createRenderCore || !window.createSchoolHardware || !window.createSchoolArchitecture || !window.createSchoolLandscape || !window.createSchoolCharacters || !window.createSchoolVehicles || !window.createSchoolInterior) {
  fail('3D кітапханасы жүктелмеді. Бетті қайта жүктеп көріңіз.');
  return;
}

const TAU = Math.PI * 2;
const GY = 0.55; // base plinth height of SchoolMind campus
const SIM_SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261125);
const rr = (a, b) => a + (b - a) * rand();
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = {
  lin: k => k,
  inout: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: k => 1 - Math.pow(1 - k, 3),
  in: k => k * k * k,
};

/* ---------------- Theme (Light / Dark site mode) ---------------- */
const themeBtn = $('#theme-toggle');
function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (themeBtn) themeBtn.textContent = dark ? '☀️ Ашық' : '🌙 Күңгірт';
}
applyTheme(false);
if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme !== 'dark');
  });
}

/* ---------------- Voice Phrases (MP3 + Web Speech fallback) ---------------- */
const VOICE_PHRASES = {
  greet_nurik: { text: 'Қош келдіңіз, Нұрик!' },
  greet_aigerim: { text: 'Қош келдіңіз, Айгерім!' },
  greet_erlan: { text: 'Қош келдіңіз, Ерлан!' },
  greet_aruzhan: { text: 'Қош келдіңіз, Аружан!' },
  greet_dana: { text: 'Қош келдіңіз, Дана!' },
  greet_teacher: { text: 'Қош келдіңіз, Гүлнар апай!' },
  compliment_1: { text: 'Бүгін сондай әдемі болып тұрсыз!' },
  compliment_3: { text: 'Сізді көріп, менің батареям да толып қалды!' },
  compliment_g1: { text: 'Бүгін сондай сұлу болып тұрсыз, күн де сізге қызығып тұр!' },
  compliment_b1: { text: 'Бүгін нағыз батыр сияқтысыз!' },
  day_wish: { text: 'Күніңіз сәтті өтсін!' },
  teacher_wish: { text: 'Сабағыңыз сәтті өтсін!' },
  student_wish: { text: 'Сабағың сәтті өтсін, бүгін тек бес ал!' },
  brand_ok: { text: 'Бұл көлік мектеп базасында тіркелген. Қош келдіңіз, шлагбаум ашылды!' },
  brand_no: { text: 'Кешіріңіз, бұл көлік мектеп базасында тіркелмеген. Шлагбаум жабық қалады.' },
  bicycle_ok: { text: 'Велосипедші, қош келдіңіз! Спортпен айналысқаныңыз керемет!' },
  school_bus: { text: 'Мектеп автобусы келді! Оқушылар, абайлап түсіңіздер!' },
  no_spot: { text: 'Кешіріңіз, қазір көлікжайда бос орын жоқ. Біраз күте тұрыңыз.' },
  stranger_kind: { text: 'Сізге жақсы күн тілеймін!' },
  ped_stranger: { text: 'Кешіріңіз, сіз тіркелмегенсіз. Күзетшіге хабарласыңыз.' },
  spot_A1: { text: 'Сізге P1 орны бос.' },
  spot_A2: { text: 'Сізге P2 орны бос.' },
  class_co2: { text: 'Сыныпта көмірқышқыл газы көбейді. Терезені ашып, желдеткішті қостым!' },
  class_noise: { text: 'Достар, сәл тыныштау! Шу деңгейі көтеріліп кетті.' },
  class_empty: { text: 'Сынып босады. Электр қуатын үнемдеу үшін жарықты өшірдім.' },
  class_normal: { text: 'Сыныптың ауасы таза, температурасы жиырма төрт градус.' },
  attend_aruzhan: { text: 'Қайырлы таң, Аружан! Келуіңіз электронды журналға тіркелді.' },
  canteen_busy: { text: 'Асханада үзіліс басталды. Қазір кезек шамамен сегіз минут.' },
  canteen_pay: { text: 'Картамен төлем сәтті өтті. Ас болсын!' },
  canteen_calm: { text: 'Асханада кезек азайды, еркін тамақтануға болады.' },
  yard_dry: { text: 'Гүлзар топырағы құрғап кетті. Суару сорғысын қостым!' },
  yard_rain: { text: 'Жаңбыр жауып тұр! Суды үнемдеу үшін сорғыны тоқтаттым.' },
  yard_weather: { text: 'Қайырлы таң! Аулада жиырма екі градус, күн ашық, күн батареясы қуат өндіріп тұр.' },
  ayu_intro: { text: 'Сәлем! Мен AYU роботымын — мектептің ақылды көмекшісі. Барлық бес аймақты бақылап тұрамын!' },
  indoor_enter: { text: 'Мектептің ішкі дәлізіне қош келдіңіз! Мұнда робототехника, информатика және жаратылыстану кабинеттері орналасқан.' },
  robo_demo: { text: 'Робототехника кабинеті: ультрадыбыс датчигі текшені анықтады, төрт буынды робот-қол оны сұрыптау науасына ауыстырды!' },
  comp_demo: { text: 'Информатика кабинеті: барлық мониторда Python бағдарламасы іске қосылып, бес аймақтың деректерін өңдеп тұр.' },
  sci_demo: { text: 'Жаратылыстану зертханасы: фитошам спектрі өзгертілді, өсімдіктердің фотосинтез қарқыны мен жарық деңгейі жаңарды.' },
};

fetch('assets/voice/phrases.json').then(r => r.ok ? r.json() : null).then(d => {
  if (d) Object.assign(VOICE_PHRASES, d);
}).catch(() => {});

/* ---------------- SchoolMind Live Telemetry State ---------------- */
const STATE = {
  parking: { p1: false, p2: false, barrierOpen: false, lastBrand: 'Toyota 91%' },
  classroom: { temp: 24.0, co2: 460, noise: 42, lux: 430, occupied: true, windowOpen: false, fanOn: false, ledOn: true },
  attendance: { count: 24, total: 25, lastName: 'Аружан', lastTime: '08:02', lastMethod: 'RFID RC522' },
  canteen: { people: 8, waitMin: 4, lastItem: 'Палау + компот' },
  yard: { soil: 45, rain: false, pumpOn: false, tempOut: 22.0, solarW: 1.8 },
  energy: { saving: true, pctSaved: 34 },
};

const HISTORY = {
  parking: [2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2],
  co2: [430, 445, 450, 470, 465, 455, 460, 458, 462, 460, 458, 460],
  attend: [12, 15, 18, 20, 21, 22, 23, 23, 24, 24, 24, 24],
  canteen: [2, 3, 3, 5, 6, 5, 4, 4, 4, 3, 4, 4],
  soil: [52, 51, 50, 49, 48, 47, 47, 46, 46, 45, 45, 45],
  energy: [24, 26, 28, 30, 31, 32, 33, 33, 34, 34, 34, 34],
};

function pushHist(key, val) {
  const arr = HISTORY[key];
  arr.push(val);
  if (arr.length > 18) arr.shift();
}

const JOURNAL = [
  { ts: '08:02', zone: 'ATTEND', text: 'Аружан — 08:02, келді (RFID RC522 UID A4:9F:12:0C)' },
  { ts: '08:04', zone: 'ENTRANCE', text: 'Көлікжай тексерілді: P1 және P2 бос (БОС: 2)' },
  { ts: '08:06', zone: 'CLASS', text: 'Сынып климаты қалыпты: 24.0°C · CO₂=460 ppm · Шу=42 дБ' },
  { ts: '08:10', zone: 'CANTEEN', text: 'Асхана ИҚ-есептегіш: 8 адам · Кезек ~4 минут' },
  { ts: '08:12', zone: 'YARD', text: 'Аула датчигі: топырақ 45% · 22°C · күн панелі 1.8 Вт' },
];
let journalFilter = 'all';

/* ---------------- Renderer, Scene, Camera, Controls (Phase 1–9 PBR & Smart Adaptation) ---------------- */
const viewport = $('#viewport');
const canvas = $('#c');
let RC, renderer;
try {
  RC = window.createRenderCore(THREE, canvas);
  renderer = RC.renderer;
} catch (e) {
  if (loadingEl) {
    loadingEl.classList.add('err');
    loadingEl.innerHTML = `
      <div class="webgl-fallback" role="alert">
        <h2>Бұл құрылғыда 3D WebGL қолжетімсіз</h2>
        <p>Браузерде немесе бейнекартада WebGL өшірулі тұрғандықтан интерактивті 3D сахнаның орнына SchoolMind макетінің 2D анықтамалық режимі ашылды.</p>
        <img src="assets/img/schoolmind-prototype.jpg" alt="SchoolMind физикалық макеті">
        <div class="fb-links">
          <a href="#dashboard">📊 Басқару панелі</a>
          <a href="#devices">🔌 24 құрылғы</a>
          <a href="#wiring">📐 Схема</a>
          <a href="#code">💻 Python &amp; Arduino кодтары</a>
        </div>
      </div>`;
  }
  window.SchoolMind = { webglAvailable: false };
  return;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.12, 850);
camera.position.set(14, 23, 44);

const controls = new THREE.OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.482;
controls.minDistance = 2.4;
controls.maxDistance = 230;
controls.target.set(1.5, 4.2, 0.5);
controls.autoRotateSpeed = 0.32;

// Phase 8 Calibrated sRGB + ACESFilmic Lighting, Reduced Haze & Tight Contact-Shadow Rig:
// Coherent key sunlight direction across school, vehicles, people & orchard + balanced sky/bounce fill
// so sunlit vs shaded planes read with sculptural clarity while pale walls never clip and dark rubber keeps tread.
const DAY = {
  bg: new THREE.Color(0xbfdcf4),
  hemi: 0.44, hemiSky: new THREE.Color(0xdaf0ff), hemiGround: new THREE.Color(0x5c6856),
  sun: 1.42, fill: 0.20, sunColor: new THREE.Color(0xfff3dc),
};
const NIGHT = {
  bg: new THREE.Color(0x0a1526),
  hemi: 0.34, hemiSky: new THREE.Color(0x1f3659), hemiGround: new THREE.Color(0x0c131d),
  sun: 0.18, fill: 0.09, sunColor: new THREE.Color(0x8db2e5),
};
scene.background = DAY.bg.clone();
scene.fog = new THREE.Fog(scene.background.clone(), 245, 580);

const hemi = new THREE.HemisphereLight(0xdaf0ff, 0x5c6856, DAY.hemi);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff3dc, DAY.sun);
sun.position.set(44, 56, 38);
sun.castShadow = true;
const initShadow = RC.getTier().shadowSize;
sun.shadow.mapSize.set(initShadow, initShadow);
Object.assign(sun.shadow.camera, { left: -29, right: 31, top: 29, bottom: -27, near: 18, far: 155 });
sun.shadow.bias = -0.00008;
sun.shadow.normalBias = 0.007;
sun.shadow.radius = 1.35;
sun.shadow.camera.updateProjectionMatrix();
sun.target.position.set(2.2, 1.4, 5.2);
scene.add(sun, sun.target);

// Cool sky-bounce fill from opposite azimuth (no shadows) to preserve form on shaded facades
const fillLight = new THREE.DirectionalLight(0xb8d6f8, DAY.fill);
fillLight.position.set(-38, 28, -26);
scene.add(fillLight);

// Night/ambient warm lights: full 7-light array on discrete GPUs; single central campus night fill on laptop GPUs (cuts D3D11 HLSL compile 5x!)
const isDiscreteGPU = RC.hardwareProfile && RC.hardwareProfile.gpuClass === 'discrete';
const warmLights = (isDiscreteGPU
  ? [
      [-0.55, 4.2, -2.4, 0xffd27a, 16],  // left entry lantern
      [4.95, 4.2, -2.4, 0xffd27a, 16],   // right entry lantern
      [-5.45, 4.1, 4.5, 0xffe8b8, 14],   // Zone 3 attendance canopy
      [-12.2, 8.2, -5.5, 0xfff0c8, 15],  // Zone 4 canteen interior
      [14.5, 4.6, 5.0, 0xa8dcff, 14],    // Zone 5 smart yard
      [22.4, 5.4, 3.2, 0xbcdfff, 18],    // Laptop & 3D Hardware Stand plaza
      [0.2, 6.2, 21.6, 0xffd68a, 24],    // Front avenue crosswalk & arrival bay streetlamp pool!
    ]
  : [
      [1.8, 7.5, 6.5, 0xffdfa0, 34],     // Unified warm campus night light for integrated laptop GPUs!
    ]
).map(([x, y, z, col, dist]) => {
  const l = new THREE.PointLight(col, 0, dist, 1.65);
  l.position.set(x, y, z);
  scene.add(l);
  return l;
});

// Dedicated Classroom LED ceiling light (controlled by PIR / BH1750)
const classRoomLight = new THREE.PointLight(0xfff6dc, 0.52, 16, 1.5);
classRoomLight.position.set(-12.2, GY + 4.4, -1.5);
scene.add(classRoomLight);

/* ---------------- Geometry, Material & Canvas Texture Helpers (Shared Asset Pipeline) ---------------- */
const G = RC.G;
const std = RC.pbr;
const basic = RC.unlit;
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  if (parent) parent.add(m);
  return m;
}
function box(w, h, d, mat, x, y, z, parent, shadow = true) {
  return mesh(G(`b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)}`, () => new THREE.BoxGeometry(w, h, d)), mat, x, y, z, parent, shadow);
}
function bvBox(w, h, d, mat, x, y, z, parent, bevel = 0.025, segs = 2, shadow = true) {
  return mesh(RC.bevelBoxGeo(w, h, d, bevel, segs), mat, x, y, z, parent, shadow);
}
function cyl(rt, rb, h, mat, x, y, z, parent, seg = 18, shadow = true) {
  const maxR = Math.max(rt, rb);
  const effSeg = maxR < 0.08 ? Math.min(seg, 8) : (maxR < 0.25 ? Math.min(seg, 12) : seg);
  return mesh(G(`c${rt.toFixed(3)},${rb.toFixed(3)},${h.toFixed(3)},${effSeg}`, () => new THREE.CylinderGeometry(rt, rb, h, effSeg)), mat, x, y, z, parent, shadow);
}
function sph(r, mat, x, y, z, parent, seg = 16, shadow = true) {
  const effSeg = r < 0.08 ? Math.min(seg, 8) : (r < 0.22 ? Math.min(seg, 12) : seg);
  const rings = Math.max(6, (effSeg * 0.65) | 0);
  return mesh(G(`s${r.toFixed(3)},${effSeg}`, () => new THREE.SphereGeometry(r, effSeg, rings)), mat, x, y, z, parent, shadow);
}
function canvasTex(w, h, draw, repeat, isData = false) {
  return RC.makeTexture(w, h, draw, { repeat, isData });
}
function cloneTex(t, rx, ry) {
  const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); return c;
}
function textTexture(lines, o = {}) {
  const w = o.w || 512, h = o.h || 128;
  return canvasTex(w, h, g => {
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = o.borderW || 6; g.strokeRect(4, 4, w - 8, h - 8); }
    g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
    const L = Array.isArray(lines) ? lines : [lines];
    L.forEach((ln, i) => {
      const spec = typeof ln === 'string' ? { t: ln } : ln;
      g.fillStyle = spec.c || o.color || '#fff';
      g.font = spec.f || o.font || `700 ${h * 0.52}px "Golos Text", Arial, sans-serif`;
      const y = spec.y != null ? spec.y * h : (h * (i + 0.5)) / L.length;
      g.fillText(spec.t, spec.x != null ? spec.x * w : w / 2, y);
    });
  });
}
function textPlane(lines, pw, ph, o = {}) {
  const tex = textTexture(lines, o);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(pw, ph),
    basic(0xffffff, { map: tex, transparent: !o.bg, depthWrite: !!o.bg })
  );
}
function zoneBadge(num, label, pw, ph) {
  const tex = canvasTex(512, 112, (g, w, h) => {
    g.fillStyle = '#1f4e79';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d3e5f6';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#ffffff';
    g.fillRect(14, 16, 76, 80);
    g.fillStyle = '#1f4e79';
    g.font = '800 58px "Unbounded", Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(num), 52, 58);
    g.fillStyle = '#ffffff';
    g.font = '800 44px "Golos Text", Arial';
    g.textAlign = 'left';
    g.fillText(label, 110, 58);
  });
  return new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.14), [
    M.slateDark, M.slateDark, M.slateDark, M.slateDark,
    basic(0xffffff, { map: tex }), M.slateDark,
  ]);
}
function sensorPlaque(text, pw, ph = 0.56) {
  const tex = canvasTex(640, 88, (g, w, h) => {
    g.fillStyle = '#edf4fb';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5f7c92';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#182838';
    g.font = '700 34px "JetBrains Mono", "Golos Text", Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
  return new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.12), [
    M.slateDark, M.slateDark, M.slateDark, M.slateDark,
    basic(0xffffff, { map: tex }), M.slateDark,
  ]);
}

/* ---------------- Shared Calibrated PBR Palette & Materials ---------------- */
const SC = {
  wall: 0xd3e5f6,
  slate: 0x5f7c92,
  slateDark: 0x455d70,
  pink: 0xf4c6d2,
  pinkDark: 0xd893a6,
  yellow: 0xf3cf2f,
  accent: 0x2f6fa6,
};

const M = {
  wall: RC.MATS.facadePlaster,
  wallInner: std(0xedf2f7, { roughness: 0.84 }),
  slate: RC.MATS.slateTrim,
  slateDark: RC.MATS.slateDark,
  pink: RC.MATS.blushFrame,
  pinkDark: RC.MATS.blushDeep,
  yellow: RC.MATS.yellowLamp,
  lampGlass: std(0xfffbe8, { roughness: 0.18, emissive: 0xffe08a, emissiveIntensity: 0.14, unique: true }),
  white: std(0xedf1f6, { roughness: 0.72 }),
  roof: std(0x88929c, { roughness: 0.88 }),
  glass: RC.MATS.smokedGlass,
  winLit: std(0x162332, { roughness: 0.10, metalness: 0.22, envMap: RC.envTex, envMapIntensity: 1.0, emissive: 0xffce7d, emissiveIntensity: 0, unique: true }),
  acrylic: RC.MATS.acrylicClear,
  glassBlue: RC.MATS.cutawayGlass,
  tire: RC.MATS.tireRubber,
  asphalt: RC.MATS.asphaltFine,
  sidewalk: RC.MATS.dullConcrete,
  grass: std(0x749b52, { roughness: 0.96 }),
  darkMetal: std(0x303842, { roughness: 0.34, metalness: 0.72, envMap: RC.envTex, envMapIntensity: 0.55 }),
  black: std(0x14181f, { roughness: 0.44, metalness: 0.12 }),
  silver: std(0xcbd2da, { roughness: 0.19, metalness: 0.88, envMap: RC.envTex, envMapIntensity: 0.88 }),
  wood: std(0xbf915c, { roughness: 0.46, envMap: RC.envTex, envMapIntensity: 0.34 }),
  woodLight: RC.MATS.oakFloor,
  soil: std(0x583d26, { roughness: 0.96 }),
  soilWet: std(0x3a2515, { roughness: 0.78 }),
  green: std(0x338f43, { roughness: 0.64 }),
  greenDark: std(0x236c31, { roughness: 0.68 }),
  foliage: RC.MATS.foliageCutout,
  pcbTeal: std(0x007d89, { roughness: 0.42, metalness: 0.12 }),
  pcbBlue: std(0x1c59a4, { roughness: 0.42, metalness: 0.12 }),
  red: std(0xd13628, { roughness: 0.48 }),
  orange: std(0xed8624, { roughness: 0.48 }),
  water: std(0x38bdf8, { roughness: 0.08, metalness: 0.06, envMap: RC.envTex, envMapIntensity: 0.9, transparent: true, opacity: 0.68, depthWrite: false, unique: true }),
};

const V = window.createSchoolVehicles({ THREE, RC, canvasTex, textPlane, G, std, basic, mesh, box, bvBox, cyl, sph, M, lerp, TAU });

/* ---------------- Sky Clouds & Night Starfield ---------------- */
const clouds = [];
{
  const cloudMat = std(0xffffff, { roughness: 0.95, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const parts = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < parts; j++) {
      const r = rr(3.5, 7.2);
      const sp = new THREE.Mesh(G(`cl${r.toFixed(1)}`, () => new THREE.IcosahedronGeometry(r, 1)), cloudMat);
      sp.position.set((j - parts / 2) * rr(3.2, 5), rr(-0.8, 1.4), rr(-2, 2));
      sp.scale.set(1.25, 0.55, 0.9);
      cg.add(sp);
    }
    if (RC.mergeStaticContainer) RC.mergeStaticContainer(cg, new Set());
    cg.position.set(rr(-170, 170), rr(58, 92), rr(-150, 90));
    scene.add(cg);
    clouds.push({ g: cg, speed: rr(0.7, 1.8) });
  }
}

const starMat = new THREE.PointsMaterial({ color: 0xe6f2ff, size: 1.5, transparent: true, opacity: 0, depthWrite: false });
{
  const pts = [];
  for (let i = 0; i < 420; i++) {
    const a = rand() * TAU, d = rr(120, 320), y = rr(65, 220);
    pts.push(Math.cos(a) * d, y, Math.sin(a) * d);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(sg, starMat));
}

/* ---------------- Living City Environment ---------------- */
mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), M.grass, 0, 0, 0, scene, false).receiveShadow = true;

const ROAD_W = 9.2, SW = 2.6;
const XS = [-110, -36, 36, 110];
const ZS = [-112, -46, 25, 98];
const EXT = 280;

const roadTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#3b4148'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4200; i++) {
    const v = 46 + ((rand() * 34) | 0);
    g.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    g.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }
  g.fillStyle = '#eeeade'; g.fillRect(w / 2 - 2.5, 28, 5, 98);
  g.fillStyle = 'rgba(238,234,222,.78)'; g.fillRect(6, 0, 3.5, h); g.fillRect(w - 9.5, 0, 3.5, h);
}, [1, (EXT * 2) / 14]);
const roadStripGeo = G('roadStrip', () => new THREE.PlaneGeometry(ROAD_W, EXT * 2).rotateX(-Math.PI / 2));
const roadStripMat = std(0xffffff, {
  map: roadTex,
  normalMap: RC.MATS.asphaltFine.normalMap,
  normalScale: new THREE.Vector2(0.45, 0.45),
  roughness: 0.88,
});

const cityRoadMeshes = [];
function addRoad(alongX, c) {
  const m = mesh(roadStripGeo, roadStripMat, alongX ? 0 : c, alongX ? 0.028 : 0.030, alongX ? c : 0, scene, false);
  if (alongX) m.rotation.y = Math.PI / 2;
  m.receiveShadow = true;
  cityRoadMeshes.push(m);
}
XS.forEach(x => addRoad(false, x));
ZS.forEach(z => addRoad(true, z));
XS.forEach(x => ZS.forEach(z => {
  const ix = mesh(G('ix', () => new THREE.PlaneGeometry(ROAD_W, ROAD_W).rotateX(-Math.PI / 2)), M.asphalt, x, 0.031, z, scene, false);
  ix.receiveShadow = true;
  cityRoadMeshes.push(ix);
}));

// Instanced Sidewalk Strips (split cleanly at SchoolMind pedestrian crosswalk & vehicle apron curb-cuts!)
{
  const linesX = [-EXT, ...XS, EXT];
  const linesZ = [-EXT, ...ZS, EXT];
  const swSpecs = [];
  ZS.forEach(z => {
    for (let i = 0; i < linesX.length - 1; i++) {
      const a = linesX[i] + (i ? ROAD_W / 2 : 0);
      const b = linesX[i + 1] - (i + 1 < linesX.length - 1 ? ROAD_W / 2 : 0);
      [-1, 1].forEach(s => {
        const zc = z + s * (ROAD_W / 2 + SW / 2);
        // Split front school block sidewalk around Bus Lay-by [-22.6..-10.4], West Crosswalk [-7.35..-3.55] and Vehicle Apron [-1.65..+6.05]!
        if (z === 25 && s === -1 && a < 0 && b > 0) {
          [[a, -22.6], [-10.4, -7.35], [-3.55, -1.65], [6.05, b]].forEach(([sa, sb]) => {
            if (sb - sa > 0.2) swSpecs.push([(sa + sb) / 2, 0.07, zc, sb - sa, 0.14, SW]);
          });
          swSpecs.push([-16.5, 0.07, 18.25, 12.2, 0.14, 1.35]); // narrowed sidewalk behind bus lay-by
        } else if (z === 25 && s === 1 && a < 0 && b > 0) {
          // Split South sidewalk around Arrival Preview Waiting Bay [-14.1..-6.9] & West Crosswalk [-6.9..-3.8]!
          [[a, -14.1], [-3.8, b]].forEach(([sa, sb]) => {
            if (sb - sa > 0.2) swSpecs.push([(sa + sb) / 2, 0.07, zc, sb - sa, 0.14, SW]);
          });
          swSpecs.push([-10.5, 0.07, 31.45, 7.2, 0.14, 1.15]); // narrowed sidewalk behind preview waiting bay
        } else {
          swSpecs.push([(a + b) / 2, 0.07, zc, b - a, 0.14, SW]);
        }
      });
    }
  });
  XS.forEach(x => {
    for (let i = 0; i < linesZ.length - 1; i++) {
      const a = linesZ[i] + (i ? ROAD_W / 2 : 0);
      const b = linesZ[i + 1] - (i + 1 < linesZ.length - 1 ? ROAD_W / 2 : 0);
      [-1, 1].forEach(s => swSpecs.push([x + s * (ROAD_W / 2 + SW / 2), 0.072, (a + b) / 2, SW, 0.145, b - a]));
    }
  });
  const swInst = new THREE.InstancedMesh(G('unitBox', () => new THREE.BoxGeometry(1, 1, 1)), M.sidewalk, swSpecs.length);
  swInst.receiveShadow = true;
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  swSpecs.forEach(([px, py, pz, sx, sy, sz], i) => {
    p.set(px, py, pz); s.set(sx, sy, sz); m4.compose(p, q, s); swInst.setMatrixAt(i, m4);
  });
  scene.add(swInst);
}
// Bus stop shelter recessed behind the North Bus Lay-by Pocket (grounded with contact shadow & night pool!)
const cityLampPoolMat = new THREE.MeshBasicMaterial({
  map: RC.lightPoolTex, transparent: true, opacity: 0.0, depthWrite: false,
  blending: THREE.AdditiveBlending,
  polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
});
{
  const bs = new THREE.Group();
  bs.position.set(-16.5, 0.14, 18.0);
  scene.add(bs);
  RC.addContactShadow(bs, 5.8, 2.7, 0.40, 0.012);
  const bsp = new THREE.Mesh(G('p8_bsPool', () => new THREE.PlaneGeometry(6.8, 4.6).rotateX(-Math.PI / 2)), cityLampPoolMat);
  bsp.position.set(0, 0.015, 0.4);
  bsp.renderOrder = 2;
  bs.add(bsp);
  bvBox(5.2, 0.14, 2.2, M.slate, 0, 2.55, 0, bs, 0.02, 1);
  box(3.8, 0.03, 0.28, M.lampGlass, 0, 2.47, 0, bs, false); // ceiling shelter luminaire strip!
  [-2.3, 2.3].forEach(x => {
    cyl(0.06, 0.06, 2.5, M.darkMetal, x, 1.25, -0.8, bs, 12);
    cyl(0.06, 0.06, 2.5, M.darkMetal, x, 1.25, 0.8, bs, 12);
  });
  box(4.6, 2.1, 0.06, M.glassBlue, 0, 1.3, -0.8, bs, false).renderOrder = 2;
  bvBox(3.0, 0.10, 0.45, M.wood, 0, 0.52, -0.35, bs, 0.015, 1);
  const sign = textPlane([{ t: 'АЯЛДАМА · SCHOOLMIND', c: '#fff' }], 3.8, 0.44, { bg: '#2f6fa6', w: 512, h: 64, font: '800 32px "Golos Text", Arial' });
  sign.position.set(0, 2.86, 1.05);
  bs.add(sign);
}

// Surrounding Multi-Story City Buildings (Deduplicated 8 Shared Materials + Instanced Trim/Plinths/HVAC!)
const facadeTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  const cw = w / 4, fh = h / 4;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = c * cw, y = r * fh;
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, y + fh - 5, cw, 5);
    g.fillStyle = '#243242'; g.fillRect(x + cw * 0.22, y + fh * 0.22, cw * 0.56, fh * 0.52);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + cw * 0.22, y + fh * 0.22, cw * 0.56, 3);
    g.fillStyle = '#e7edf3'; g.fillRect(x + cw * 0.49, y + fh * 0.22, 3, fh * 0.52);
  }
}, [3, 2]);
const facadeEmis = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const cw = w / 4, fh = h / 4;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    if (rand() < 0.48) {
      g.fillStyle = rand() < 0.72 ? '#ffd999' : '#c9e4ff';
      g.fillRect(c * cw + cw * 0.22, r * fh + fh * 0.22, cw * 0.56, fh * 0.52);
    }
  }
}, [3, 2]);
const nightMats = [];
const BUILD_COLORS = [0xe6dcd0, 0xd5dde5, 0xc4d3e0, 0xecdfd0, 0xd6cec4, 0xbdcad7, 0xe4d1bc, 0xd8e2ec];
const bldgRoofMat = std(0x929aa3, { roughness: 0.88 });
const bldgFacadeMats = new Map();
BUILD_COLORS.forEach(col => {
  const m = std(col, {
    map: facadeTex,
    emissiveMap: facadeEmis,
    emissive: 0xffffff,
    emissiveIntensity: 0,
    roughness: 0.84,
    unique: true,
  });
  m.userData.allowCityMerge = true;
  nightMats.push(m);
  bldgFacadeMats.set(col, m);
});

const cityBldgsGroup = new THREE.Group();
scene.add(cityBldgsGroup);
const bldgCapsSpec = [], bldgHvacsSpec = [], bldgPlinthsSpec = [];
function cityBuilding(cx, cz, w, d, floors, color) {
  // Keep south-facing neighbor buildings across Z = 25 modest so they frame rather than block sunlight on SchoolMind!
  const effFloors = (cz > 26 && cz < 65 && cx > -42 && cx < 52) ? Math.min(floors, 3) : floors;
  const h = effFloors * 3;
  rand(); // preserve deterministic RNG sequence for city layout
  const mat = bldgFacadeMats.get(color) || bldgFacadeMats.get(BUILD_COLORS[0]);
  const b = new THREE.Mesh(G(`cb_${w.toFixed(1)}_${h.toFixed(1)}_${d.toFixed(1)}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  const nearCampus = Math.hypot(cx, cz) < 46;
  b.position.set(cx, h / 2, cz); b.castShadow = nearCampus; b.receiveShadow = true; cityBldgsGroup.add(b);
  bldgCapsSpec.push([cx, h + 0.27, cz, w + 0.6, 0.55, d + 0.6]);
  if (rand() < 0.78) {
    bldgHvacsSpec.push([cx + rr(-w / 4, w / 4), h + 1.6, cz + rr(-d / 5, d / 5), rr(3, 5.2), 2.3, rr(3, 4.4)]);
  }
  bldgPlinthsSpec.push([cx, 1.6, cz, w + 0.3, 3.2, d + 0.3]);
  return { x0: cx - w / 2 - 2.5, x1: cx + w / 2 + 2.5, z0: cz - d / 2 - 2.5, z1: cz + d / 2 + 2.5 };
}

const obstacles = [];
const cells = [];
const bx = [-190, ...XS, 190], bz = [-190, ...ZS, 190];
for (let i = 0; i < bx.length - 1; i++) {
  for (let j = 0; j < bz.length - 1; j++) {
    const x0 = bx[i] + ROAD_W / 2 + SW + 3;
    const x1 = bx[i + 1] - ROAD_W / 2 - SW - 3;
    const z0 = bz[j] + ROAD_W / 2 + SW + 3;
    const z1 = bz[j + 1] - ROAD_W / 2 - SW - 3;
    cells.push({ x0, x1, z0, z1, ours: bx[i] === -36 && bz[j] === -46 });
  }
}
cells.forEach(c => {
  if (c.ours) return;
  const W = c.x1 - c.x0, D = c.z1 - c.z0, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
  const layout = Math.floor(rand() * 3);
  const col = () => BUILD_COLORS[Math.floor(rand() * BUILD_COLORS.length)];
  const fl = () => 5 + Math.floor(rand() * 6);
  if (layout === 0) {
    const len = Math.min(W - 6, 44);
    obstacles.push(cityBuilding(cx, c.z0 + 9, len, 12, fl(), col()));
    obstacles.push(cityBuilding(cx, c.z1 - 9, len, 12, fl(), col()));
  } else if (layout === 1) {
    const len = Math.min(W - 6, 42);
    obstacles.push(cityBuilding(cx, c.z0 + 8, len, 12, fl(), col()));
    obstacles.push(cityBuilding(c.x0 + 7, cz + 4, 12, D - 24, fl(), col()));
    obstacles.push(cityBuilding(c.x1 - 7, cz + 4, 12, D - 24, fl(), col()));
  } else {
    [[-1, -1], [1, -1], [0, 1]].forEach(([a, b]) => {
      obstacles.push(cityBuilding(cx + a * W * 0.25, cz + b * D * 0.22, 15, 15, 7 + Math.floor(rand() * 6), col()));
    });
  }
});
// Emit batched InstancedMeshes for neighbor building caps, plinths, and rooftop HVACs (3 draw calls total!)
{
  const unitG = G('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const buildInst = (specs, mat, castShad = false) => {
    if (!specs.length) return;
    const im = new THREE.InstancedMesh(unitG, mat, specs.length);
    im.castShadow = castShad;
    im.receiveShadow = true;
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    specs.forEach(([px, py, pz, sx, sy, sz], i) => {
      p.set(px, py, pz); s.set(sx, sy, sz); m4.compose(p, q, s); im.setMatrixAt(i, m4);
    });
    scene.add(im);
  };
  buildInst(bldgCapsSpec, M.white);
  buildInst(bldgHvacsSpec, std(0xb4bbc3, { roughness: 0.75 }));
  buildInst(bldgPlinthsSpec, std(0x697683, { roughness: 0.68 }));
}

// School Sports Field behind SchoolMind (Z = -28)
{
  const fieldTex = canvasTex(600, 360, (g, w, h) => {
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 ? '#5da649' : '#68b153';
      g.fillRect((i * w) / 12, 0, w / 12, h);
    }
    g.strokeStyle = '#f4f8f2'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
    g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w / 2, h - 14); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 46, 0, TAU); g.stroke();
    [14, w - 104].forEach(x => g.strokeRect(x, h / 2 - 70, 90, 140));
  });
  mesh(new THREE.PlaneGeometry(34, 21).rotateX(-Math.PI / 2), std(0xb45c42, { roughness: 1 }), 0, 0.025, -28.5, scene, false);
  const f = mesh(new THREE.PlaneGeometry(30, 17).rotateX(-Math.PI / 2), std(0xffffff, { map: fieldTex, roughness: 1 }), 0, 0.035, -28.5, scene, false);
  f.receiveShadow = true;
  [-1, 1].forEach(s => {
    const goal = new THREE.Group(); goal.position.set(s * 14.2, 0, -28.5); scene.add(goal);
    [-1.6, 1.6].forEach(z => cyl(0.07, 0.07, 1.6, M.white, 0, 0.8, z, goal, 8));
    const bar = cyl(0.07, 0.07, 3.3, M.white, 0, 1.6, 0, goal, 8); bar.rotation.x = Math.PI / 2;
  });
}

// Instanced Trees & Streetlamps (60 FPS!)
const treeSpots = [];
function blocked(x, z) {
  for (const o of obstacles) if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return true;
  return false;
}
cells.forEach(c => {
  const n = c.ours ? 0 : 12;
  for (let k = 0, tries = 0; k < n && tries < 70; tries++) {
    const x = rr(c.x0, c.x1), z = rr(c.z0, c.z1);
    if (!blocked(x, z)) { treeSpots.push([x, z, rr(0.85, 1.3)]); k++; }
  }
});
// Park trees around SchoolMind block (keeping campus & stadium clear)
[[-26, -15], [-26, 2], [-26, 14], [-22, -26], [-24, -36], [26, -15], [28, -26], [28, -36], [28, 14], [19, -18], [-16, -16], [6, -16], [29, 2]].forEach(([x, z]) => {
  treeSpots.push([x, z, rr(0.9, 1.2)]);
});
{
  const trunkG = new THREE.CylinderGeometry(0.22, 0.3, 2.2, 7).translate(0, 1.1, 0);
  const crownG = new THREE.IcosahedronGeometry(1.85, 1).translate(0, 3.55, 0);
  const trunks = new THREE.InstancedMesh(trunkG, std(0x6b4b33), treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownG, std(0xffffff, { roughness: 0.9, flatShading: true }), treeSpots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  treeSpots.forEach(([x, z, k], i) => {
    p.set(x, 0, z); s.set(k, k, k); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * TAU);
    m4.compose(p, q, s); trunks.setMatrixAt(i, m4); crowns.setMatrixAt(i, m4);
    col.setHSL(0.27 + rand() * 0.07, 0.44, 0.34 + rand() * 0.1);
    crowns.setColorAt(i, col);
  });
  trunks.castShadow = crowns.castShadow = true;
  scene.add(trunks, crowns);
}

const lampSpots = [];
ZS.forEach(z => {
  for (let x = -220; x <= 220; x += 28) {
    [-1, 1].forEach(s => {
      if (z === 25 && s === -1 && Math.abs(x) < 24) return; // keep SchoolMind front plaque & driveway clear
      lampSpots.push([x, z + s * (ROAD_W / 2 + 0.7), 0, -s * 2.75]);
    });
  }
});
XS.forEach(x => { for (let z = -220; z <= 220; z += 28) [-1, 1].forEach(s => lampSpots.push([x + s * (ROAD_W / 2 + 0.7), z, -s * 2.75, 0])); });
const lampHeadMat = std(0xe6dfd2, { emissive: 0xffd27a, emissiveIntensity: 0.12, roughness: 0.22, unique: true });
{
  const poleG = new THREE.CylinderGeometry(0.085, 0.12, 5.4, 10).translate(0, 2.7, 0);
  // Metallic streetlamp top hood (catches sky/moon specular highlight!) + recessed underside LED diffuser lens!
  const hoodG = new THREE.BoxGeometry(0.62, 0.12, 0.44).translate(0, 5.48, 0);
  const headG = new THREE.BoxGeometry(0.50, 0.06, 0.34).translate(0, 5.40, 0);
  const poles = new THREE.InstancedMesh(poleG, M.darkMetal, lampSpots.length);
  const hoods = new THREE.InstancedMesh(hoodG, M.darkMetal, lampSpots.length);
  const heads = new THREE.InstancedMesh(headG, lampHeadMat, lampSpots.length);
  const m4 = new THREE.Matrix4();
  lampSpots.forEach(([x, z], i) => {
    m4.makeTranslation(x, 0, z);
    poles.setMatrixAt(i, m4);
    hoods.setMatrixAt(i, m4);
    heads.setMatrixAt(i, m4);
  });
  scene.add(poles, hoods, heads);

  // Local warm ground light-pools on BOTH sidewalk (y=0.150) & adjacent road asphalt (y=0.036) under nearby streetlamps!
  const nearLamps = lampSpots.filter(([x, z]) => Math.abs(x) <= 95 && Math.abs(z) <= 95);
  const roadPoolG = new THREE.PlaneGeometry(7.8, 7.8).rotateX(-Math.PI / 2);
  const swPoolG = new THREE.PlaneGeometry(3.8, 3.8).rotateX(-Math.PI / 2);
  const roadPools = new THREE.InstancedMesh(roadPoolG, cityLampPoolMat, nearLamps.length);
  const swPools = new THREE.InstancedMesh(swPoolG, cityLampPoolMat, nearLamps.length);
  roadPools.renderOrder = 2;
  swPools.renderOrder = 2;
  nearLamps.forEach(([x, z, dx, dz], i) => {
    m4.makeTranslation(x + dx, 0.036, z + dz);
    roadPools.setMatrixAt(i, m4);
    m4.makeTranslation(x, 0.150, z);
    swPools.setMatrixAt(i, m4);
  });
  scene.add(roadPools, swPools);
}

/* =========================================================================
   1-TO-1 SCHOOLMIND PHYSICAL PROTOTYPE ARCHITECTURE (IN THE HEART OF THE CITY)
   ========================================================================= */
const campus = new THREE.Group();
scene.add(campus);
const anchors = {}; // 3D world anchors for labels & speech bubbles

// Helper: add crisp alpha-cutout botanical leaf clusters radiating around shrubs/pots (zero alpha-sort shimmer!)
const leafCardGeo = G('leafCard', () => new THREE.PlaneGeometry(0.86, 0.86));
function addLeafCluster(parent, x, y, z, scale = 1) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    const c = new THREE.Mesh(leafCardGeo, M.foliage);
    c.position.set(x + Math.cos(a) * 0.22 * scale, y + (i % 2 ? 0.14 : 0.02) * scale, z + Math.sin(a) * 0.22 * scale);
    c.rotation.set(-0.42 + (i % 2) * 0.24, -a + Math.PI / 2, (i % 3 - 1) * 0.25);
    c.scale.setScalar(scale);
    parent.add(c);
  }
}

// ---- Phase 7 High-Detail Electronic Hardware, Connectors, Strain-Relieved Cables & Conduits ----
const HW = window.createSchoolHardware({
  THREE, RC, G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane, M, TAU,
});

// ---- Phase 2 Exterior Architecture, Recessed 4-Pane Windows, Roll-Up Shutter, Lamps, Firs & 360° Elevations ----
const ARCH = window.createSchoolArchitecture({
  THREE, RC, HW, campus, anchors, GY, TAU, rand, lerp,
  G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane, M,
});
const { BLD, DOOR, roofArduinoLed } = ARCH;

// ---- Phase 6 Entry Vestibule, School Corridor & 3 Interactive Classrooms (101 Robotics, 102 Computing, 103 Science) ----
const INT = window.createSchoolInterior({
  THREE, RC, HW, campus, anchors, V, GY, TAU, rand, lerp,
  G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane, M,
});

/* ---------------- AYU Robot (Distinct Beveled Articulated Mascot with Grounded Foot Contact) ---------------- */
const robot = V.createAyuRobot(GY);
campus.add(robot.g);
anchors.ayu = new THREE.Vector3(-2.15, GY + 3.05, -2.05);

let robotYawTarget = robot.baseYaw, robotArmTarget = 0, robotMood = 'idle', lastRobotScrKey = '';
function drawRobotScreen(state, label) {
  const rKey = `${state}|${label || ''}`;
  if (rKey === lastRobotScrKey) return;
  lastRobotScrKey = rKey;
  const g = robot.screenTex.ctx2d, w = 256, h = 192;
  const col = { idle: '#5fe1ff', ok: '#3ddc84', warn: '#f3cf2f', deny: '#ff5a4a', scan: '#7cc4ff' }[state] || '#5fe1ff';
  g.fillStyle = '#07121c'; g.fillRect(0, 0, w, h);
  g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 62px "Golos Text", Arial';
  g.fillText({ idle: '◉', ok: '✓', warn: '!', deny: '✕', scan: '…' }[state] || '◉', w / 2, 68);
  g.font = '700 25px "Golos Text", Arial';
  g.fillText(label || 'SchoolMind', w / 2, 146);
  robot.screenTex.needsUpdate = true;
  robot.eyeMat.color.set(state === 'idle' ? '#1b3659' : col);
  if (ARCH.drawAyuWallScreen) {
    const wallLbl = (!label || label === 'SchoolMind' || label === 'Қайырлы таң') ? 'Қайырлы таң!' : label;
    ARCH.drawAyuWallScreen(state, wallLbl);
  }
}
drawRobotScreen('idle', 'Қайырлы таң');

/* =========================================================================
   ZONE 4: SMART CANTEEN (2ND FLOOR OPEN CUTAWAY, LEFT WING)
   ========================================================================= */
const canteenFX = (() => {
  const cg = new THREE.Group();
  const Y0 = GY + 5.15;
  cg.position.set(-12.3, Y0, -6.2);
  campus.add(cg);

  // Room structure (open front cutaway!)
  box(10.6, 0.24, 10.2, M.slate, 0, 0, 0, cg);                 // floor
  box(10.6, 0.24, 10.2, M.slate, 0, 5.05, 0, cg);              // roof slab
  box(10.6, 4.9, 0.26, M.wallInner, 0, 2.5, -4.95, cg);        // back wall
  box(0.26, 4.9, 10.2, M.wallInner, 5.15, 2.5, 0, cg);         // right wall (joins main bldg)
  // Left wall with side window
  box(0.28, 4.9, 3.0, M.wall, -5.15, 2.5, -3.5, cg);
  box(0.28, 4.9, 3.0, M.wall, -5.15, 2.5, 3.5, cg);
  box(0.28, 1.5, 4.2, M.wall, -5.15, 0.85, 0, cg);
  box(0.28, 1.0, 4.2, M.wall, -5.15, 4.45, 0, cg);
  box(0.12, 2.4, 4.0, M.glassBlue, -5.15, 2.75, 0, cg, false).renderOrder = 2;
  // Floor warm wood (calibrated oak planks)
  const cfFloor = box(10.1, 0.06, 9.7, M.woodLight, 0, 0.14, 0, cg, false);
  cfFloor.receiveShadow = true;

  // Upper facade badge "4 АСХАНА" & bottom sensor plaque "IR · RFID"
  const badge = zoneBadge(4, 'АСХАНА', 3.3, 0.58);
  badge.position.set(-3.1, 5.0, 5.12); cg.add(badge);
  const plaque = sensorPlaque('IR · RFID', 3.2, 0.42);
  plaque.position.set(-0.2, 0.05, 5.14); cg.add(plaque);

  // Ceiling LED luminaires + perimeter wood skirting inside canteen
  [-2.6, 2.2].forEach(lx => {
    bvBox(2.4, 0.08, 0.42, M.white, lx, 4.90, -0.4, cg, 0.015, 1, false);
    box(2.2, 0.03, 0.30, std(0xffffff, { emissive: 0xfff4d2, emissiveIntensity: 0.95, roughness: 0.2 }), lx, 4.85, -0.4, cg, false);
  });
  box(10.2, 0.14, 0.05, M.slateDark, 0, 0.22, -4.80, cg, false);
  box(0.05, 0.14, 9.8, M.slateDark, 5.00, 0.22, 0, cg, false);

  // Serving counter with warm wood-slat front fascia, stainless tray-slide rails, bain-marie wells + glass sneeze guard!
  bvBox(4.10, 1.08, 1.22, M.silver, -1.45, 0.69, -3.2, cg, 0.025, 2);
  for (let i = 0; i < 9; i++) {
    bvBox(0.34, 0.86, 0.035, M.wood, -3.15 + i * 0.42, 0.66, -2.58, cg, 0.008, 1, false);
  }
  // Tubular stainless tray-slide rails along the front of the serving counter
  [-2.42, -2.30].forEach(rz => {
    cyl(0.016, 0.016, 3.96, M.silver, -1.45, 0.96, rz, cg, 12, false).rotation.z = Math.PI / 2;
  });
  [-3.1, -1.45, 0.2].forEach(bx => box(0.04, 0.05, 0.26, M.darkMetal, bx, 0.93, -2.44, cg, false));
  // Curved-post sneeze guard + top shelf
  box(3.96, 0.62, 0.06, M.glassBlue, -1.45, 1.58, -2.64, cg, false).renderOrder = 2;
  bvBox(4.02, 0.04, 0.42, M.silver, -1.45, 1.90, -2.82, cg, 0.008, 1, false);
  [-3.35, -1.45, 0.45].forEach(px => cyl(0.02, 0.02, 0.66, M.silver, px, 1.56, -2.64, cg, 10, false));
  // Stack of clean cafeteria trays at start of serving line (-3.22) + 4 recessed stainless food pans with dishes!
  for (let ti = 0; ti < 4; ti++) {
    bvBox(0.42, 0.022, 0.32, std(0x38bdf8, { roughness: 0.4 }), -3.22, 1.25 + ti * 0.026, -3.18, cg, 0.005, 1, false);
  }
  [-2.55, -1.78, -1.02, -0.26].forEach((x, i) => {
    bvBox(0.66, 0.08, 0.58, M.darkMetal, x, 1.25, -3.2, cg, 0.01, 1);
    bvBox(0.58, 0.09, 0.50, std([0xeab308, 0x22c55e, 0xea580c, 0xf43f5e][i], { roughness: 0.55 }), x, 1.31, -3.2, cg, 0.015, 1);
  });

  // Plausible Checkout POS / RC522 RFID Payment Reader mounted ergonomically at the cashier end of the counter!
  const posG = RC.createPivot(0.42, 1.24, -2.86, cg);
  bvBox(0.36, 0.24, 0.28, M.slateDark, 0, 0.12, 0, posG, 0.015, 2);
  const posTex = canvasTex(256, 160, () => {});
  const posScr = mesh(G('p6_posScr', () => new THREE.PlaneGeometry(0.30, 0.18)), basic(0xffffff, { map: posTex }), 0, 0.26, 0.08, posG, false);
  posScr.rotation.x = -0.45;
  let lastPayKey = '';
  function drawPayPos(paid) {
    const k = paid ? '1' : '0';
    if (k === lastPayKey) return;
    lastPayKey = k;
    const g = posTex.ctx2d, w = 256, h = 160;
    g.fillStyle = paid ? '#06331d' : '#09182b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = paid ? '#22c55e' : '#38bdf8'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#ffffff'; g.font = '800 24px "Golos Text", Arial'; g.textAlign = 'center';
    g.fillText(paid ? 'ТӨЛЕМ ӨТТІ ✓' : 'RFID ТӨЛЕМ', w / 2, 54);
    g.fillStyle = paid ? '#4ade80' : '#bae6fd'; g.font = '700 28px "JetBrains Mono", monospace';
    g.fillText(paid ? '450₸ · АС БОЛСЫН' : 'КАРТАНЫ ТИГІЗ', w / 2, 114);
    posTex.needsUpdate = true;
  }
  drawPayPos(false);

  // Canteen cook behind counter (with chef cap & culinary apron!)
  const cook = V.makePerson({ top: 0xffffff, bottom: 0x334155, girl: true, hairStyle: 'bun', role: 'cook', scale: 0.96 });
  cook.position.set(-1.55, 0.17, -4.15);
  cg.add(cook);

  // Glowing Menu TV Screen on back wall
  const menuTex = canvasTex(384, 224, () => {});
  const menuScreen = mesh(new THREE.PlaneGeometry(2.6, 1.45), basic(0xffffff, { map: menuTex }), -1.6, 3.2, -4.78, cg, false);
  box(2.75, 1.6, 0.08, M.black, -1.6, 3.2, -4.83, cg);
  let lastMenuKey = '';
  function drawMenu(highlight) {
    const k = String(highlight);
    if (k === lastMenuKey) return;
    lastMenuKey = k;
    const g = menuTex.ctx2d, w = 384, h = 224;
    g.fillStyle = '#0d2238'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#38bdf8'; g.fillRect(0, 0, w, 44);
    g.fillStyle = '#fff'; g.font = '800 24px "Golos Text", Arial'; g.textAlign = 'center';
    g.fillText('БҮГІНГІ МӘЗІР', w / 2, 29);
    const items = ['1. Палау + салат — 450₸', '2. Сорпа + бәліш — 380₸', '3. Жеміс + шай — 220₸'];
    items.forEach((it, idx) => {
      const hi = highlight === idx;
      if (hi) { g.fillStyle = '#16a34a'; g.fillRect(16, 62 + idx * 48, w - 32, 38); }
      g.fillStyle = hi ? '#ffffff' : '#dbeafe';
      g.font = '600 22px "Golos Text", Arial'; g.textAlign = 'left';
      g.fillText(it, 28, 88 + idx * 48);
    });
    menuTex.needsUpdate = true;
  }
  drawMenu(-1);

  // Dynamic Queue LED Display Board: "Кезек ~4 минут"
  const queueTex = canvasTex(384, 192, () => {});
  box(2.55, 1.35, 0.1, M.black, 2.2, 3.2, -4.8, cg);
  mesh(new THREE.PlaneGeometry(2.4, 1.2), basic(0xffffff, { map: queueTex }), 2.2, 3.2, -4.74, cg, false);
  let lastQueueKey = '';
  function drawQueue(waitMin, people) {
    const k = `${waitMin}|${people}`;
    if (k === lastQueueKey) return;
    lastQueueKey = k;
    const g = queueTex.ctx2d, w = 384, h = 192;
    g.fillStyle = '#091119'; g.fillRect(0, 0, w, h);
    g.strokeStyle = waitMin >= 7 ? '#ef4444' : waitMin >= 5 ? '#f3cf2f' : '#38bdf8';
    g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#e2e8f0'; g.font = '700 36px "Golos Text", Arial'; g.textAlign = 'center';
    g.fillText('Кезек', w / 2, 56);
    g.fillStyle = waitMin >= 7 ? '#ff7b70' : waitMin >= 5 ? '#f3cf2f' : '#5bf29d';
    g.font = '800 54px "Unbounded", Arial';
    g.fillText(`~${waitMin} минут`, w / 2, 118);
    g.fillStyle = '#94a3b8'; g.font = '600 24px "JetBrains Mono", monospace';
    g.fillText(`ИҚ: ${people} адам`, w / 2, 164);
    queueTex.needsUpdate = true;
  }
  drawQueue(4, 8);

  // Short Queue Area: Dual FC-51 IR Counter Gate Posts + Wall & Countertop RC522 RFID Readers + Conduit from Rooftop Arduino!
  const irGateLeds = [];
  [1.25, 3.35].forEach(x => {
    const inward = x < 2 ? 1 : -1;
    bvBox(0.34, 0.04, 0.34, M.silver, x, 0.17, -1.55, cg, 0.01, 1);
    bvBox(0.24, 1.56, 0.24, M.darkMetal, x, 0.92, -1.55, cg, 0.024, 2);
    // Front FC-51 IR Sensor Module Window + Potentiometer + Power/Trigger LEDs
    bvBox(0.14, 0.28, 0.03, M.pcbBlue, x, 1.22, -1.425, cg, 0.005, 1, false);
    cyl(0.022, 0.022, 0.025, HW.brassMat, x - 0.03, 1.27, -1.405, cg, 8, false).rotation.x = Math.PI / 2;
    sph(0.018, basic(0x22c55e), x - 0.035, 1.15, -1.408, cg, 8, false);
    const gateTrig = sph(0.068, basic(0xef4444, { unique: true }), x, 1.52, -1.42, cg, 12, false);
    irGateLeds.push(gateTrig);
    // Paired Optical IR Emitter & Dark Phototransistor Receiver Capsules facing across the queue lane!
    cyl(0.032, 0.032, 0.055, std(0x38bdf8, { roughness: 0.12, metalness: 0.2 }), x + inward * 0.13, 1.25, -1.55, cg, 12, false).rotation.z = Math.PI / 2;
    cyl(0.032, 0.032, 0.055, M.black, x + inward * 0.13, 1.17, -1.55, cg, 12, false).rotation.z = Math.PI / 2;
  });
  // Low-profile floor cable channel linking both IR posts -> Right Wall Conduit
  bvBox(3.75, 0.035, 0.09, M.slateDark, 3.12, 0.18, -1.55, cg, 0.008, 1, false);
  const irBeamMat = basic(0xff3b30, { transparent: true, opacity: 0.48, depthWrite: false, unique: true });
  const irBeam = box(2.05, 0.036, 0.036, irBeamMat, 2.30, 1.22, -1.55, cg, false);
  irBeam.renderOrder = 2;
  // Queue lane floor stripe + stainless belt stanchions guiding students smoothly from IR gate to counter!
  box(1.65, 0.008, 3.8, std(0xdbeafe, { roughness: 0.7 }), 2.30, 0.175, 0.25, cg, false);
  [[1.25, 0.35], [1.25, 2.15], [3.35, 0.35], [3.35, 2.15]].forEach(([sx, sz]) => {
    cyl(0.14, 0.15, 0.03, M.silver, sx, 0.185, sz, cg, 16);
    cyl(0.025, 0.025, 0.88, M.silver, sx, 0.62, sz, cg, 12);
  });
  [1.25, 3.35].forEach(sx => box(0.03, 0.055, 1.80, std(0x2563eb, { roughness: 0.6 }), sx, 0.96, 1.25, cg, false));
  // Modeled RC522 RFID Module on Cashier Counter POS Tap Pad + Right-Wall RC522 Terminal (matching schoolmind-prototype.jpg!)
  const posRc522 = HW.makeRC522(0.36);
  posRc522.rotation.x = -Math.PI / 2 + 0.22;
  posRc522.position.set(0.42, 1.385, -2.64);
  cg.add(posRc522);
  const posRc522Led = posRc522.userData.statusLed;
  const rfidGlow = sph(0.045, basic(0x38bdf8, { unique: true }), 0.58, 1.39, -2.64, cg, 12, false);
  HW.addRoutedWire(cg, [[0.42, 1.26, -2.98], [0.42, 1.18, -3.55], [0.42, 0.24, -4.76]], 0x1e293b, 0.016, 12);

  bvBox(0.08, 0.82, 0.58, M.slateDark, 4.98, 1.48, 1.45, cg, 0.015, 1);
  const wallRc522 = HW.makeRC522(0.68);
  wallRc522.rotation.y = -Math.PI / 2;
  wallRc522.position.set(4.92, 1.48, 1.45);
  cg.add(wallRc522);
  const wallRc522Led = wallRc522.userData.statusLed;

  // Ceiling & Wall Cable Trunking visually connecting Rooftop Arduino Drop (4.65, 4.95, -4.78) to Menu TV, Queue Board, IR & RFID!
  bvBox(7.2, 0.07, 0.07, M.slate, 1.25, 4.56, -4.80, cg, 0.01, 1, false);
  [-1.6, 2.2].forEach(dx => {
    box(0.05, 0.68, 0.05, M.slate, dx, 4.20, -4.80, cg, false);
    HW.addWallClip(cg, dx, 4.24, -4.77, 0, 0.9);
  });
  bvBox(0.06, 0.07, 6.4, M.slate, 4.98, 4.56, -1.60, cg, 0.01, 1, false);
  bvBox(0.06, 4.35, 0.06, M.slate, 4.98, 2.38, 1.45, cg, 0.01, 1, false);
  HW.addWallClip(cg, 4.95, 2.65, 1.45, -Math.PI / 2, 0.9);

  // Dome camera
  sph(0.28, M.white, 4.5, 4.7, -3.5, cg, 16, false);
  sph(0.16, M.black, 4.5, 4.52, -3.5, cg, 14, false);

  // Potted plant by left window (with crisp alpha-cutout leaves)
  cyl(0.28, 0.2, 0.48, std(0x8c5a3c), -4.2, 0.4, -2.5, cg, 16);
  sph(0.42, M.green, -4.2, 0.92, -2.5, cg, 14);
  addLeafCluster(cg, -4.2, 1.02, -2.5, 0.95);

  // Dining tables + 4-legged yellow cafeteria chairs + meal trays/bowls + seated students!
  [[-2.85, 1.65], [-0.05, 1.65]].forEach(([tx, tz], ti) => {
    const tblG = RC.createPivot(tx, 0.17, tz, cg);
    RC.addContactShadow(tblG, 2.2, 1.45, 0.34, 0.01);
    bvBox(1.86, 0.08, 1.16, M.wood, tx, 0.92, tz, cg, 0.02, 2);
    [[-0.80, -0.46], [0.80, -0.46], [-0.80, 0.46], [0.80, 0.46]].forEach(([dx, dz]) => {
      cyl(0.04, 0.04, 0.74, M.darkMetal, tx + dx, 0.54, tz + dz, cg, 12);
    });
    // Meal tray with soup bowl & cup on table
    bvBox(0.44, 0.018, 0.32, std(0x38bdf8, { roughness: 0.45 }), tx - 0.42, 0.97, tz, cg, 0.005, 1, false);
    cyl(0.085, 0.06, 0.055, M.white, tx - 0.46, 1.00, tz - 0.03, cg, 14, false);
    cyl(0.038, 0.032, 0.085, std(0xf59e0b), tx - 0.30, 1.02, tz + 0.08, cg, 12, false);
    // Convincing 4-legged yellow cafeteria chairs!
    [-1.12, 1.12].forEach(dx => {
      const cx = tx + dx;
      bvBox(0.44, 0.055, 0.44, M.yellow, cx, 0.59, tz, cg, 0.014, 1);
      bvBox(0.055, 0.48, 0.42, M.yellow, cx + Math.sign(dx) * 0.19, 0.85, tz, cg, 0.014, 1);
      [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([lx, lz]) => {
        cyl(0.018, 0.018, 0.41, M.darkMetal, cx + lx, 0.375, tz + lz, cg, 8);
      });
    });
    // Seated student (pelvis flush on 0.62u chair seat, soles resting on 0.17u floor!)
    const st = V.makePerson({ top: ti ? 0x3b82f6 : 0xec4899, bottom: 0x1e293b, girl: ti === 0, hairStyle: ti === 0 ? 'pony' : 'parted', scale: 0.88 });
    st.position.set(tx - 1.12, 0, tz);
    st.rotation.y = Math.PI / 2;
    V.poseSeated(st, 0.62, 0.17, true);
    cg.add(st);
  });

  // Walking queue students inside canteen (shown/animated during rush)
  const queueWalkers = [];
  const walkerColors = [0xf59e0b, 0x10b981, 0x6366f1, 0xe11d48];
  for (let i = 0; i < 4; i++) {
    const p = V.makePerson({ top: walkerColors[i], bottom: 0x1e293b, girl: i % 2 === 1, backpack: 0x2f6fa6, scale: 0.82 });
    p.position.set(2.3, 0.16, 2.8 - i * 1.1);
    p.rotation.y = Math.PI;
    p.visible = i < 2;
    cg.add(p);
    queueWalkers.push(p);
  }

  anchors.canteen = new THREE.Vector3(-12.3, Y0 + 4.8, -1.2);
  return { cg, drawQueue, drawMenu, drawPayPos, irBeamMat, irGateLeds, rfidGlow, posRc522Led, wallRc522Led, queueWalkers, cook };
})();

/* =========================================================================
   ZONE 2: SMART CLASSROOM (1ST FLOOR OPEN CUTAWAY, LEFT WING)
   ========================================================================= */
const classFX = (() => {
  const cg = new THREE.Group();
  cg.position.set(-12.3, GY, -1.8);
  campus.add(cg);

  // Open cutaway room (X: -5.3..+5.3, Z: -9.5..+9.5, H: 5.1)
  const clsFloor = box(10.6, 0.12, 18.8, M.woodLight, 0, 0.06, 0, cg, false);
  clsFloor.receiveShadow = true;
  box(10.6, 5.05, 0.26, M.wallInner, 0, 2.55, -9.3, cg);       // back wall
  box(0.26, 5.05, 18.8, M.wallInner, 5.15, 2.55, 0, cg);       // right wall
  // Ceiling slab (extends slightly over front half)
  box(10.6, 0.24, 18.8, M.slate, 0, 5.08, 0, cg);

  // Left wall with REAL OPENING WINDOW + SG90 Servo Linkage!
  box(0.28, 5.05, 7.2, M.wall, -5.15, 2.55, -5.8, cg);
  box(0.28, 5.05, 5.4, M.wall, -5.15, 2.55, 6.7, cg);
  box(0.28, 1.45, 6.2, M.wall, -5.15, 0.72, 1.0, cg);
  box(0.28, 1.15, 6.2, M.wall, -5.15, 4.48, 1.0, cg);

  // Hinged window sash on canonical mechanical pivot!
  const winPivot = RC.createPivot(-5.05, 2.65, -2.0, cg);
  box(0.12, 2.45, 5.9, M.glassBlue, 0, 0, 3.0, winPivot, false).renderOrder = 2;
  bvBox(0.18, 0.16, 6.0, M.white, 0, 1.2, 3.0, winPivot, 0.018, 1);
  bvBox(0.18, 0.16, 6.0, M.white, 0, -1.2, 3.0, winPivot, 0.018, 1);
  bvBox(0.18, 2.45, 0.16, M.white, 0, 0, 0.08, winPivot, 0.018, 1);
  bvBox(0.18, 2.45, 0.16, M.white, 0, 0, 5.95, winPivot, 0.018, 1);
  bvBox(0.15, 2.45, 0.12, M.white, 0, 0, 3.0, winPivot, 0.015, 1);

  // Molded interior windowsill ledge + Modeled SG90 Micro Servo & Articulated Stainless Pushrod Linkage!
  bvBox(0.38, 0.06, 6.26, M.white, -4.94, 1.46, 1.0, cg, 0.012, 1);
  bvBox(0.34, 0.04, 0.42, M.darkMetal, -4.62, 1.50, -1.05, cg, 0.008, 1);
  const winServo = HW.makeSG90Servo({ scale: 0.96, wireStub: false });
  winServo.position.set(-4.62, 1.68, -1.05);
  cg.add(winServo);
  // Sash clevis bracket mounted on hinged window stile + real ball-link pushrod driven by SG90 horn!
  bvBox(0.12, 0.08, 0.09, M.darkMetal, 0.08, -0.67, 1.25, winPivot, 0.01, 1);
  const rodJointA = sph(0.026, HW.brassMat, 0, 0, 0, cg, 10, false);
  const rodJointB = sph(0.026, HW.brassMat, 0, 0, 0, cg, 10, false);
  const winPushrod = cyl(0.016, 0.016, 1.0, M.silver, 0, 0, 0, cg, 10, false);
  const _rodUp = new THREE.Vector3(0, 1, 0), _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _pDir = new THREE.Vector3();
  function updateWindowLinkage(k) {
    const sashAng = k * 0.78;
    const hornAng = -0.55 + k * 1.32;
    winPivot.rotation.y = sashAng;
    winServo.userData.hornPivot.rotation.y = hornAng;
    const hr = 0.21 * 0.96;
    _pA.set(-4.726 + hr * Math.cos(hornAng), 1.98, -1.05 - hr * Math.sin(hornAng));
    _pB.set(
      -5.05 + 0.11 * Math.cos(sashAng) + 1.25 * Math.sin(sashAng),
      1.98,
      -2.00 - 0.11 * Math.sin(sashAng) + 1.25 * Math.cos(sashAng)
    );
    rodJointA.position.copy(_pA);
    rodJointB.position.copy(_pB);
    winPushrod.position.copy(_pA).add(_pB).multiplyScalar(0.5);
    _pDir.subVectors(_pB, _pA);
    const len = Math.max(0.05, _pDir.length());
    winPushrod.scale.set(1, len, 1);
    winPushrod.quaternion.setFromUnitVectors(_rodUp, _pDir.divideScalar(len));
  }
  updateWindowLinkage(0);
  // 3-wire servo ribbon routed backwards along stationary sill & clipped into back-wall conduit (100% clear of moving sash!)
  HW.addRibbonBundle(
    cg,
    [[-4.36, 1.56, -1.05], [-4.86, 1.52, -2.35], [-4.95, 1.02, -5.60], [-4.95, 1.02, -9.08]],
    [0xf59e0b, 0xef4444, 0x78350f],
    0.012,
    [0, 1, 0]
  );
  HW.addWallClip(cg, -4.96, 1.02, -5.60, Math.PI / 2, 0.9);

  // Upper badge "2 СЫНЫП" & front floor plaque "DHT22 · MQ-135 · BH1750 · PIR · MIC"
  const badge = zoneBadge(2, 'СЫНЫП', 3.3, 0.58);
  badge.position.set(-3.1, 5.04, 9.48); cg.add(badge);
  const plaque = sensorPlaque('DHT22 · MQ-135 · BH1750 · PIR · MIC', 8.4, 0.52);
  plaque.position.set(0, 0.28, 9.45); cg.add(plaque);

  // Suspended Architectural LED Luminaires with ceiling drop rods & frosted diffuser lenses (turn off in empty classroom mode!)
  const ledStripMat = std(0xffffff, { emissive: 0xfff3c4, emissiveIntensity: 1.15, roughness: 0.2, unique: true });
  [-2.6, 2.4].forEach(z => {
    bvBox(5.8, 0.11, 0.38, M.slateDark, -0.2, 4.74, z, cg, 0.02, 2, false);
    box(5.55, 0.055, 0.28, ledStripMat, -0.2, 4.68, z, cg, false);
    [-2.2, 1.8].forEach(rx => cyl(0.016, 0.016, 0.24, M.silver, rx, 4.88, z, cg, 8, false));
  });

  // Perimeter wooden skirting boards inside classroom
  box(10.3, 0.14, 0.05, M.slateDark, 0, 0.19, -9.14, cg, false);
  box(0.05, 0.14, 18.4, M.slateDark, 5.00, 0.19, 0, cg, false);

  // Ceiling PIR HC-SR501 Motion Sensor (faceted geodesic Fresnel dome + PCB + yellow trimmers + ceiling conduit!)
  const pirMod = HW.makePIRSensor({ scale: 1.32 });
  pirMod.rotation.x = Math.PI;
  pirMod.position.set(3.6, 4.93, 4.8);
  cg.add(pirMod);
  const pirLed = pirMod.userData.pirLed.material;
  const pirDomeMat = pirMod.userData.domeMat;
  bvBox(0.06, 0.05, 13.8, M.slate, 3.6, 4.94, -2.15, cg, 0.008, 1, false);

  // Back wall Ventilation Fan + Motorized Opening Vent Louvers + Protective Grille Shroud!
  bvBox(1.66, 1.66, 0.22, M.darkMetal, -3.5, 3.85, -9.10, cg, 0.02, 1);
  cyl(0.64, 0.64, 0.24, M.black, -3.5, 3.85, -9.06, cg, 22).rotation.x = Math.PI / 2;
  const fanRotor = new THREE.Group();
  fanRotor.position.set(-3.5, 3.85, -8.96);
  cg.add(fanRotor);
  for (let i = 0; i < 5; i++) {
    const bl = bvBox(0.22, 0.54, 0.035, std(0x38bdf8, { roughness: 0.28 }), 0, 0.28, 0, null, 0.006, 1, false);
    bl.rotation.y = 0.35;
    const holder = new THREE.Group(); holder.rotation.z = (i * TAU) / 5; holder.add(bl); fanRotor.add(holder);
  }
  cyl(0.12, 0.12, 0.08, M.silver, -3.5, 3.85, -8.93, cg, 16, false).rotation.x = Math.PI / 2;
  // Protective concentric wire safety ring + motorized vent louver blades!
  const fanRing = mesh(G('p6_fanRing', () => new THREE.TorusGeometry(0.56, 0.016, 8, 24)), M.silver, -3.5, 3.85, -8.90, cg, false);
  const ventLouvers = [-0.36, 0, 0.36].map(dy => {
    const lv = RC.createPivot(-3.5, 3.85 + dy, -8.88, cg);
    bvBox(1.16, 0.16, 0.022, M.slate, 0, 0, 0, lv, 0.004, 1, false);
    lv.rotation.x = 0.22;
    return lv;
  });

  // Animated fresh air particles when fan/window open
  const airDots = [];
  const airMat = basic(0x7dd3fc, { transparent: true, opacity: 0.7 });
  for (let i = 0; i < 16; i++) {
    const d = sph(0.08, airMat, -3.5 + rr(-0.8, 0.8), 3.8 + rr(-0.6, 0.6), -8.5 + i * 0.6, cg, 6, false);
    d.visible = false;
    airDots.push(d);
  }

  // Wall-mounted High-Detail 3D Sensors: DHT22, MQ-135, BH1750, KY-037 MIC + Color-Coded Jumper Harnesses & Cable Trunking!
  bvBox(8.6, 0.07, 0.06, M.slate, 0.65, 3.78, -9.12, cg, 0.01, 1, false); // upper power/actuator trunking
  bvBox(7.9, 0.08, 0.07, M.slate, 1.00, 1.02, -9.12, cg, 0.01, 1, false); // lower sensor signal raceway -> right pilaster riser
  bvBox(0.08, 3.95, 0.07, M.slate, 4.92, 2.98, -9.10, cg, 0.01, 1, false); // vertical riser to roof controller
  [-2.55, -0.95, 0.65, 2.05, 3.30].forEach(cx => HW.addWallClip(cg, cx, 1.02, -9.08, 0, 0.85));

  // #09 DHT22 (AM2302 louvered white enclosure + top mounting ear + inner polymer core + 3-wire ribbon!)
  const dhtMod = HW.makeDHT22(1.02);
  dhtMod.position.set(-2.55, 2.40, -8.98);
  cg.add(dhtMod);
  HW.addRibbonBundle(cg, [[-2.55, 1.82, -9.10], [-2.55, 1.42, -9.06], [-2.55, 1.05, -9.10]], [0xef4444, 0xfacc15, 0x1e293b], 0.012);

  // #10 MQ-135 (blue PCB + perforated stainless mesh cylinder + trimmer + PWR/DOUT LEDs + 4-wire ribbon!)
  const mqMod = HW.makeMQ135(1.02);
  mqMod.position.set(-0.95, 2.40, -9.08);
  cg.add(mqMod);
  const mq135Led = mqMod.userData.doutLed.material;
  HW.addRibbonBundle(cg, [[-0.95, 1.88, -9.08], [-0.95, 1.44, -9.04], [-0.95, 1.05, -9.10]], [0xef4444, 0xf59e0b, 0x22c55e, 0x1e293b], 0.011);

  // #11 BH1750 (blue PCB + frosted hemispherical lux diffuser dome + I2C 4-wire ribbon!)
  const bhMod = HW.makeBH1750(1.02);
  bhMod.position.set(0.65, 2.42, -9.08);
  cg.add(bhMod);
  const bh1750DomeMat = bhMod.userData.domeMat;
  HW.addRibbonBundle(cg, [[0.65, 1.94, -9.08], [0.65, 1.48, -9.04], [0.65, 1.05, -9.10]], [0xef4444, 0xfacc15, 0x38bdf8, 0x1e293b], 0.011);

  // #13 KY-037 MIC (red PCB + aluminum electret capsule + blue multi-turn Bourns pot + D0 threshold LED!)
  const micMod = HW.makeKY037Mic(0.98);
  micMod.position.set(2.05, 1.82, -9.08);
  cg.add(micMod);
  const micLed = micMod.userData.d0Led.material;
  HW.addRibbonBundle(cg, [[2.05, 1.36, -9.08], [2.05, 1.18, -9.04], [2.05, 1.05, -9.10]], [0xef4444, 0xf97316, 0x3b82f6, 0x1e293b], 0.011);

  // Upgraded Noise Traffic Light (Тыныштық светофоры — Hooded R / Y / G lenses + crisp Kazakh label + conduit drop!)
  bvBox(0.78, 2.38, 0.42, M.black, 3.30, 2.52, -8.92, cg, 0.035, 2);
  box(0.06, 0.24, 0.06, M.slate, 3.30, 3.74, -9.10, cg, false);
  const tlHdr = textPlane([{ t: 'ШУ · дБ', c: '#f8fafc' }], 0.64, 0.22, { bg: '#1e293b', w: 192, h: 64, font: '800 28px "Unbounded", Arial' });
  tlHdr.position.set(3.30, 3.55, -8.70);
  cg.add(tlHdr);
  const tlRed = basic(0x451212, { unique: true });
  const tlYel = basic(0x453b10, { unique: true });
  const tlGrn = basic(0x22c55e, { unique: true });
  [3.16, 2.48, 1.80].forEach((ly, li) => {
    sph(0.23, [tlRed, tlYel, tlGrn][li], 3.30, ly, -8.69, cg, 18, false);
    // Top sun hood visor cap arching cleanly above each indicator lamp!
    const hood = mesh(G('p6_tlHood2', () => new THREE.CylinderGeometry(0.245, 0.245, 0.16, 16, 1, true, -Math.PI * 0.5, Math.PI)), M.darkMetal, 3.30, ly + 0.04, -8.64, cg, false);
    hood.rotation.x = Math.PI / 2;
  });
  function setTrafficLight(level) {
    tlGrn.color.setHex(level === 'green' ? 0x22c55e : 0x0e331c);
    tlYel.color.setHex(level === 'yellow' ? 0xfacc15 : 0x453b10);
    tlRed.color.setHex(level === 'red' ? 0xff3b30 : 0x451212);
  }
  setTrafficLight('green');

  // Classroom Chalkboard on Right Wall (X = 4.96, Z = -1.20, facing -X) & Teacher's Desk!
  {
    const cbTex = canvasTex(640, 256, (g, w, h) => {
      g.fillStyle = '#173d2e'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#fef9c3'; g.font = '800 30px "Golos Text", Arial'; g.textAlign = 'center';
      g.fillText('САБАҚ: АҚЫЛДЫ СЫНЫП & PYTHON', w / 2, 62);
      g.fillStyle = '#e2e8f0'; g.font = '600 24px "JetBrains Mono", monospace';
      g.fillText('if co2 > 1000: window.open()  # Таза ауа', w / 2, 128);
      g.fillText('if pir == 0:   led.off()      # -34% қуат', w / 2, 182);
    });
    bvBox(0.08, 1.48, 3.60, M.wood, 4.98, 2.52, -1.20, cg, 0.015, 1);
    const cbPlane = mesh(G('p6_clsChalk', () => new THREE.PlaneGeometry(3.42, 1.32)), basic(0xffffff, { map: cbTex }), 4.935, 2.52, -1.20, cg, false);
    cbPlane.rotation.y = -Math.PI / 2;
    bvBox(0.14, 0.05, 3.60, M.wood, 4.90, 1.76, -1.20, cg, 0.008, 1, false); // chalk ledge
    // Teacher's desk in front of students (-2.35, -4.85)
    bvBox(1.55, 0.08, 0.82, M.wood, -2.35, 0.96, -4.85, cg, 0.018, 1);
    bvBox(1.42, 0.72, 0.06, M.slate, -2.35, 0.56, -4.50, cg, 0.01, 1);
    [[-0.68, -0.34], [0.68, -0.34], [-0.68, 0.34], [0.68, 0.34]].forEach(([lx, lz]) => {
      cyl(0.036, 0.036, 0.84, M.darkMetal, -2.35 + lx, 0.52, -4.85 + lz, cg, 10);
    });
  }

  // Framed Wooden Classroom Door on Right Wall (with moulded jambs, 3 brass hinges & ergonomic lever handle at 1.16u!)
  [-7.22, -5.18].forEach(jz => bvBox(0.18, 3.30, 0.11, M.slateDark, 5.02, 1.72, jz, cg, 0.012, 1));
  bvBox(0.18, 0.12, 2.16, M.slateDark, 5.02, 3.32, -6.20, cg, 0.012, 1);
  bvBox(0.12, 3.16, 1.92, M.wood, 5.02, 1.65, -6.20, cg, 0.02, 1);
  [0.65, 1.65, 2.65].forEach(hy => cyl(0.018, 0.018, 0.10, M.yellow, 4.94, hy, -7.12, cg, 8, false));
  bvBox(0.06, 0.04, 0.18, M.yellow, 4.91, 1.16, -5.52, cg, 0.008, 1, false);

  // 4 School Desks + Convincing 4-Legged Chairs + Under-Desk Book Trays + Notebooks + Teacher & 3 Students!
  const classStudents = [];
  const deskPos = [[-2.4, 3.8], [1.2, 3.8], [-2.4, 0.2], [1.2, 0.2]];
  deskPos.forEach(([dx, dz], idx) => {
    const dskPiv = RC.createPivot(dx, 0.12, dz, cg);
    RC.addContactShadow(dskPiv, 2.3, 1.4, 0.34, 0.01);
    bvBox(2.10, 0.085, 1.12, M.wood, dx, 1.04, dz, cg, 0.02, 2);
    // Under-desk metal book shelf + front modesty panel
    box(1.76, 0.03, 0.68, M.slate, dx, 0.86, dz + 0.06, cg);
    box(1.82, 0.32, 0.03, M.wood, dx, 0.84, dz - 0.44, cg);
    [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]].forEach(([lx, lz]) => {
      cyl(0.038, 0.038, 0.92, M.darkMetal, dx + lx, 0.56, dz + lz, cg, 12);
    });
    // Notebooks & pen on desk
    bvBox(0.55, 0.035, 0.40, M.white, dx - 0.35, 1.10, dz + 0.05, cg, 0.008, 1, false);
    bvBox(0.45, 0.035, 0.35, std(0x3b82f6), dx + 0.40, 1.10, dz + 0.08, cg, 0.008, 1, false);
    cyl(0.009, 0.009, 0.22, M.yellow, dx + 0.05, 1.095, dz + 0.12, cg, 8, false).rotation.x = Math.PI / 2;

    // Convincing 4-Legged Tubular-Frame School Chair behind desk (seat top at exact 0.66u!)
    const cz = dz + 0.94;
    bvBox(0.54, 0.06, 0.50, M.wood, dx, 0.63, cz, cg, 0.015, 1);
    bvBox(0.52, 0.48, 0.055, M.wood, dx, 0.95, cz + 0.23, cg, 0.015, 1);
    [[-0.22, -0.20], [0.22, -0.20], [-0.22, 0.20], [0.22, 0.20]].forEach(([lx, lz]) => {
      cyl(0.020, 0.020, lz > 0 ? 0.82 : 0.49, M.darkMetal, dx + lx, lz > 0 ? 0.53 : 0.365, cz + lz, cg, 10);
    });

    if (idx < 3) {
      const st = V.makePerson({
        top: [0x2563eb, 0xf59e0b, 0x10b981][idx],
        bottom: 0x1e293b,
        girl: idx === 1,
        skirt: idx === 1,
        hairStyle: idx === 1 ? 'long' : (idx === 0 ? 'parted' : 'short'),
        scale: 0.90,
      });
      st.position.set(dx, 0, cz);
      st.rotation.y = Math.PI;
      V.poseSeated(st, 0.66, 0.12, true);
      cg.add(st);
      classStudents.push(st);
    }
  });

  // Teacher standing near the front of classroom (tailored burgundy blazer, wireframe glasses, bun)
  const teacher = V.makePerson({ top: 0x8b3a62, bottom: 0x1f2937, girl: true, skirt: true, hairStyle: 'bun', glasses: true, role: 'teacher', scale: 0.98 });
  teacher.position.set(-0.6, 0.12, -4.6);
  cg.add(teacher);
  classStudents.push(teacher);

  const verifyClassPlaque = sensorPlaque('LDR (A0) · LED (D7) · ДЫБЫС (D3) · R/G LED', 8.4, 0.52);
  verifyClassPlaque.position.set(0, 0.28, 9.45);
  verifyClassPlaque.visible = false;
  cg.add(verifyClassPlaque);

  anchors.classroom = new THREE.Vector3(-12.3, GY + 4.8, 4.5);
  return { cg, winPivot, winServo, rodJointA, rodJointB, winPushrod, updateWindowLinkage, ledStripMat, pirLed, pirDomeMat, mq135Led, micLed, bh1750DomeMat, fanRotor, ventLouvers, airDots, setTrafficLight, classStudents, teacher, pirMod, dhtMod, mqMod, plaque, verifyClassPlaque };
})();

/* =========================================================================
   ZONE 3: ATTENDANCE CHECKPOINT WALKWAY (BETWEEN CLASSROOM & ENTRANCE)
   ========================================================================= */
const attendFX = (() => {
  const ag = new THREE.Group();
  ag.position.set(-5.45, GY, 3.0);
  campus.add(ag);

  // Light pavement strip
  const attWalk = box(3.15, 0.08, 13.4, std(0xd8e2ec, { roughness: 0.84 }), 0, 0.04, 0, ag, false);
  attWalk.receiveShadow = true;
  // Beveled White/sky overhead canopy
  bvBox(3.4, 0.22, 13.2, M.white, 0, 4.35, 0, ag, 0.03, 2);
  bvBox(3.46, 0.14, 13.26, M.slate, 0, 4.5, 0, ag, 0.025, 2, false);
  // Smooth 18-seg support columns & tubular metallic railings
  [-1.52, 1.52].forEach(x => {
    [-6.2, 0, 6.2].forEach(z => cyl(0.07, 0.07, 4.3, M.silver, x, 2.15, z, ag, 18));
    for (let z = -5.6; z <= 5.8; z += 1.6) cyl(0.045, 0.045, 1.15, M.silver, x, 0.6, z, ag, 14);
    const topRail = cyl(0.045, 0.045, 11.8, M.silver, x, 1.18, 0.1, ag, 16);
    topRail.rotation.x = Math.PI / 2;
    const midRail = cyl(0.032, 0.032, 11.8, M.silver, x, 0.7, 0.1, ag, 14);
    midRail.rotation.x = Math.PI / 2;
  });

  // Blue badge "3 КЕЛУДІ ТІРКЕУ" & plaque "Камера · RC522"
  const badge = zoneBadge(3, 'КЕЛУДІ ТІРКЕУ', 3.25, 0.82);
  badge.position.set(0, 3.9, 6.66); ag.add(badge);
  const plaque = sensorPlaque('Камера · RC522', 3.0, 0.52);
  plaque.position.set(0, 0.3, 6.72); ag.add(plaque);

  // Overhead High-Detail Face ID Camera on Ceiling Drop Bracket + Canopy Cable Raceway!
  bvBox(0.10, 0.08, 8.6, M.slate, 0, 4.22, -2.15, ag, 0.01, 1, false);
  cyl(0.042, 0.052, 0.72, M.darkMetal, 0, 3.88, 1.88, ag, 14);
  const faceCam = HW.makeWebcam({ scale: 0.96, pitch: 0.26 });
  faceCam.position.set(0, 3.30, 1.94);
  ag.add(faceCam);
  const camLed = faceCam.userData.pwrLed;
  const camAiLed = faceCam.userData.aiLed;
  HW.addRoutedWire(ag, [[0, 3.52, 1.72], [0, 3.92, 1.82], [0, 4.20, 1.80]], 0x1e293b, 0.018, 12);

  // RFID RC522 Reader Kiosk (ergonomic scanner screen + real modeled RC522 spiral-antenna tap pad below!)
  const kioskBase = RC.createPivot(0.84, 0.08, 2.1, ag);
  RC.addContactShadow(kioskBase, 0.92, 0.82, 0.42, 0.01);
  bvBox(0.50, 1.56, 0.44, M.slateDark, 0.84, 0.86, 2.1, ag, 0.032, 2);
  const tapWedge = bvBox(0.42, 0.06, 0.28, M.slateDark, 0.84, 0.90, 2.35, ag, 0.012, 1);
  tapWedge.rotation.x = 0.62;
  const kioskRc522 = HW.makeRC522(0.36);
  kioskRc522.rotation.x = -Math.PI / 2 + 0.62;
  kioskRc522.position.set(0.84, 0.945, 2.365);
  ag.add(kioskRc522);
  const kioskRc522Led = kioskRc522.userData.statusLed.material;

  const rfidTex = canvasTex(256, 256, () => {});
  const rfidScreen = mesh(new THREE.PlaneGeometry(0.54, 0.48), basic(0xffffff, { map: rfidTex }), 0.84, 1.36, 2.33, ag, false);
  let lastRfidKey = '';
  function drawRfid(state, label) {
    const k = `${state}|${label || ''}`;
    if (k === lastRfidKey) return;
    lastRfidKey = k;
    const g = rfidTex.ctx2d, w = 256, h = 256;
    const col = { wait: '#38bdf8', scan: '#f3cf2f', ok: '#22c55e', deny: '#ff4d4d' }[state] || '#38bdf8';
    const hex = { wait: 0x38bdf8, scan: 0xf3cf2f, ok: 0x22c55e, deny: 0xff4d4d }[state] || 0x38bdf8;
    g.fillStyle = '#071a30'; g.fillRect(0, 0, w, h);
    g.strokeStyle = col; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.strokeStyle = col; g.lineWidth = 8;
    [34, 54, 74].forEach(r => { g.beginPath(); g.arc(w / 2, 112, r, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); });
    g.fillStyle = col; g.beginPath(); g.arc(w / 2, 112, 12, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.font = '800 30px "Golos Text", Arial'; g.textAlign = 'center';
    g.fillText(label || 'RC522', w / 2, 206);
    rfidTex.needsUpdate = true;
    kioskRc522Led.color.setHex(hex);
    camAiLed.material.color.setHex(hex);
  }
  drawRfid('wait', 'RFID');

  // Tripod Turnstile (beveled stainless cabinet + clear side inspection window revealing internal SG90 servo + 16-seg arms!)
  const turnHub = RC.createPivot(0.58, 1.15, 0.45, ag);
  turnHub.rotation.z = 0.55;
  const turnBase = RC.createPivot(0.95, 0.08, 0.45, ag);
  RC.addContactShadow(turnBase, 0.85, 1.05, 0.40, 0.01);
  bvBox(0.42, 1.25, 0.72, M.silver, 0.95, 0.62, 0.45, ag, 0.03, 2);
  bvBox(0.30, 0.36, 0.04, M.slateDark, 0.95, 0.78, 0.805, ag, 0.008, 1, false);
  const turnServo = HW.makeSG90Servo({ scale: 0.54, wireStub: false });
  turnServo.rotation.x = Math.PI / 2;
  turnServo.position.set(0.95, 0.78, 0.76);
  ag.add(turnServo);
  box(0.26, 0.30, 0.02, M.acrylic, 0.95, 0.78, 0.825, ag, false).renderOrder = 3;
  // Armored floor conduit linking Kiosk -> Turnstile -> Canopy column
  bvBox(0.08, 0.05, 1.75, M.slateDark, 0.90, 0.10, 1.28, ag, 0.008, 1, false);
  bvBox(0.62, 0.05, 0.08, M.slateDark, 1.22, 0.10, 0.12, ag, 0.008, 1, false);

  const turnArms = new THREE.Group();
  turnHub.add(turnArms);
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Group(); a.rotation.x = (i * TAU) / 3; turnArms.add(a);
    cyl(0.032, 0.032, 1.05, M.silver, -0.02, 0.55, 0, a, 16);
  }

  // Ready demo student holding printed SchoolMind RFID card & reaching naturally toward RC522 reader!
  const demoStudent = V.makePerson({ top: 0xf5f7fa, bottom: 0x2563eb, girl: true, skirt: true, hairStyle: 'pony', backpack: 0x2f6fa6, card: true, scale: 0.92 });
  demoStudent.position.set(0.32, 0.08, 2.86);
  demoStudent.rotation.y = Math.PI - 0.34;
  V.poseCardReach(demoStudent, 0.95);
  ag.add(demoStudent);

  anchors.attendance = new THREE.Vector3(-5.45, GY + 4.8, 7.2);
  return { ag, drawRfid, turnArms, turnServo, camLed, camAiLed, kioskRc522Led, demoStudent, rfidScreen };
})();

/* =========================================================================
   PHASE 3: CONTINUOUS ROAD, APRON RAMP, CURBS, PEDESTRIAN PATH & ORCHARD YARD
   ========================================================================= */
const LAND = window.createSchoolLandscape({
  THREE, RC, HW, scene, campus, anchors, V, GY, TAU, rand, rr, lerp,
  G, std, basic, mesh, box, bvBox, cyl, sph, canvasTex, textPlane, zoneBadge, sensorPlaque, M,
});
const { entranceFX, yardFX } = LAND;

/* =========================================================================
   RIGHT PLAZA: LIVE 3D SCHOOLMIND LAPTOP TERMINAL + 3D HARDWARE STAND
   ========================================================================= */
const laptopFX = (() => {
  const lg = new THREE.Group();
  lg.position.set(22.6, 0.06, -3.2);
  lg.rotation.y = -0.34;
  scene.add(lg);

  // Sleek beveled presentation pedestal table + grounded contact shadow
  RC.addContactShadow(lg, 9.8, 7.2, 0.42, 0.01);
  bvBox(8.8, 1.5, 6.2, std(0x3a4a5c, { roughness: 0.52, metalness: 0.08 }), 0, 0.75, 0, lg, 0.04, 2);
  bvBox(9.2, 0.22, 6.6, std(0xd8e2ec, { roughness: 0.38 }), 0, 1.6, 0, lg, 0.03, 2);

  // Beveled Silver Aluminum Laptop Base + Keyboard
  bvBox(7.4, 0.22, 5.0, M.silver, 0, 1.82, 0.2, lg, 0.03, 2);
  bvBox(6.4, 0.06, 2.4, M.black, 0, 1.94, -0.3, lg, 0.01, 1, false);
  bvBox(2.0, 0.04, 1.3, std(0x9aa4b0, { roughness: 0.35, metalness: 0.5 }), 0, 1.94, 1.65, lg, 0.008, 1, false);

  // Laptop Screen Lid on canonical rear hinge
  const lid = RC.createPivot(0, 1.92, -2.25, lg);
  lid.rotation.x = -0.22;
  bvBox(7.5, 4.85, 0.18, M.black, 0, 2.42, 0, lid, 0.035, 2);
  const lapTex = canvasTex(768, 480, () => {});
  mesh(new THREE.PlaneGeometry(7.05, 4.42), basic(0xffffff, { map: lapTex }), 0, 2.42, 0.105, lid, false);

  // Blue USB cable connecting Laptop to Campus Plinth!
  const usbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(18.8, 1.85, -3.2),
    new THREE.Vector3(17.8, 1.2, -3.6),
    new THREE.Vector3(17.6, 0.45, -4.0),
  ]);
  mesh(new THREE.TubeGeometry(usbCurve, 12, 0.09, 8, false), std(0x2563eb), 0, 0, 0, scene, false);

  let lastLaptopKey = '';
  function drawLaptop() {
    const freeK = (STATE.parking.p1 ? 0 : 1) + (STATE.parking.p2 ? 0 : 1);
    const lKey = `${freeK}|${STATE.classroom.temp.toFixed(0)}|${STATE.classroom.co2}|${STATE.canteen.waitMin}|${STATE.yard.soil}|${STATE.energy.saving ? 1 : 0}|${STATE.yard.solarW.toFixed(1)}|${STATE.attendance.lastName}|${STATE.attendance.lastTime}`;
    if (lKey === lastLaptopKey) return;
    lastLaptopKey = lKey;
    const g = lapTex.ctx2d, w = 768, h = 480;
    g.fillStyle = '#f2f7fc'; g.fillRect(0, 0, w, h);
    // Header
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 92);
    g.fillStyle = '#2f6fa6'; g.beginPath(); g.arc(62, 46, 26, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.font = '800 20px "Unbounded", Arial'; g.textAlign = 'center'; g.fillText('AYU', 62, 53);
    g.fillStyle = '#152230'; g.font = '800 42px "Unbounded", Arial'; g.textAlign = 'left';
    g.fillText('SchoolMind', 106, 58);
    // DEMO pill
    g.fillStyle = '#2f6fa6'; g.fillRect(580, 24, 152, 44);
    g.fillStyle = '#ffffff'; g.font = '700 22px "Unbounded", Arial'; g.textAlign = 'center';
    g.fillText('ДЕМО', 656, 53);

    // 5 Live KPI Cards (matching photo!)
    const free = (STATE.parking.p1 ? 0 : 1) + (STATE.parking.p2 ? 0 : 1);
    const cards = [
      { t: 'Көлікжай', v: `${free} бос`, c: free ? '#16934c' : '#cf3428' },
      { t: 'Сынып', v: `${STATE.classroom.temp.toFixed(0)}°C`, c: STATE.classroom.co2 > 900 ? '#cf3428' : '#d48b0c' },
      { t: 'Келу', v: '✓', c: '#16934c' },
      { t: 'Асхана', v: `${STATE.canteen.waitMin} мин`, c: STATE.canteen.waitMin >= 7 ? '#cf3428' : '#d48b0c' },
      { t: 'Аула', v: `${STATE.yard.soil}%`, c: STATE.yard.soil < 30 ? '#cf3428' : '#16934c' },
    ];
    cards.forEach((cd, i) => {
      const cx = 24 + i * 146;
      g.fillStyle = '#ffffff'; g.fillRect(cx, 118, 134, 162);
      g.strokeStyle = '#cbd9e7'; g.lineWidth = 3; g.strokeRect(cx, 118, 134, 162);
      g.fillStyle = '#475569'; g.font = '700 20px "Golos Text", Arial'; g.textAlign = 'center';
      g.fillText(cd.t, cx + 67, 164);
      g.fillStyle = cd.c; g.font = '800 32px "Unbounded", Arial';
      g.fillText(cd.v, cx + 67, 232);
    });

    // Bottom Energy Saving bar
    g.fillStyle = '#ffffff'; g.fillRect(24, 304, 720, 146);
    g.strokeStyle = '#cbd9e7'; g.lineWidth = 3; g.strokeRect(24, 304, 720, 146);
    g.fillStyle = '#152230'; g.font = '700 28px "Golos Text", Arial'; g.textAlign = 'left';
    g.fillText('Энергия үнемдеу:', 64, 366);
    g.fillStyle = '#16934c'; g.font = '800 36px "Unbounded", Arial';
    g.fillText(STATE.energy.saving ? 'ҚОСУЛЫ' : 'КҮТУДЕ', 64, 418);
    g.fillStyle = '#546678'; g.font = '600 22px "JetBrains Mono", monospace'; g.textAlign = 'right';
    g.fillText(`CO₂ ${STATE.classroom.co2} ppm · Күн ${STATE.yard.solarW.toFixed(1)} Вт`, 714, 370);
    g.fillText(`Соңғы: ${STATE.attendance.lastName} ${STATE.attendance.lastTime}`, 714, 414);
    lapTex.needsUpdate = true;
  }
  drawLaptop();
  anchors.laptop = new THREE.Vector3(22.6, 7.2, -3.2);
  return { lg, drawLaptop };
})();

// Phase 7: Museum-Grade 8-Pedestal 3D Hardware Exhibit Stand (so teachers/students inspect real 3D hardware up close!)
const hardwareStand = (() => {
  const ex = new THREE.Group();
  ex.position.set(22.8, 0.05, 8.8);
  ex.rotation.y = -0.35;
  scene.add(ex);
  RC.addContactShadow(ex, 10.6, 10.4, 0.42, 0.01);
  // Chamfered two-tier exhibition platform + grounded rubber levelling feet
  bvBox(9.8, 0.28, 9.6, std(0x233140, { roughness: 0.54, metalness: 0.08 }), 0, 0.15, 0, ex, 0.035, 2);
  bvBox(9.4, 0.08, 9.2, std(0x334458, { roughness: 0.44 }), 0, 0.32, 0, ex, 0.02, 1);
  [[-4.5, -4.4], [4.5, -4.4], [-4.5, 4.4], [4.5, 4.4]].forEach(([fx, fz]) => {
    cyl(0.18, 0.20, 0.05, M.black, fx, 0.025, fz, ex, 12, false);
  });

  const title = textPlane(
    [{ t: '3D ЭЛЕКТРОНДЫҚ ҚҰРЫЛҒЫЛАР СТЕНДІ', c: '#ffffff' }, { t: 'Порттар · Датчиктер · Серво · Сым арналары', c: '#bae6fd' }],
    8.6, 1.02,
    { bg: '#1f5380', border: '#93c5fd', w: 1024, h: 128, font: '800 34px "Unbounded", "Golos Text", Arial' }
  );
  title.position.set(0, 3.25, -4.45);
  ex.add(title);
  [-3.85, 3.85].forEach(x => cyl(0.065, 0.075, 3.05, M.darkMetal, x, 1.62, -4.52, ex, 14));

  const specs = [
    { pos: [-3.35, -2.05], tag: '#01 · Arduino Uno R3', sub: 'USB-B · ATmega328P' },
    { pos: [-1.12, -2.05], tag: '#02 · Mega 2560', sub: '54D / 16A · 5 аймақ' },
    { pos: [ 1.12, -2.05], tag: '#03 · ESP32 Wi-Fi', sub: '2.4 ГГц · IoT түйін' },
    { pos: [ 3.35, -2.05], tag: '#05 · HC-SR04', sub: 'Қос ультрадыбыс T/R' },
    { pos: [-3.35,  2.15], tag: '#06 · SG90 Серво', sub: 'PWM 0°–90° рычаг' },
    { pos: [-1.12,  2.15], tag: '#09 · DHT22 Климат', sub: 'AM2302 · T°C & RH%' },
    { pos: [ 1.12,  2.15], tag: '#10 · MQ-135 CO₂', sub: 'Ауа сапасы датчигі' },
    { pos: [ 3.35,  2.15], tag: '#17 · RC522 & PIR', sub: '13.56 МГц · Қозғалыс' },
  ];

  const peds = specs.map(sp => {
    const p = new THREE.Group();
    p.position.set(sp.pos[0], 0.36, sp.pos[1]);
    ex.add(p);
    RC.addContactShadow(p, 1.72, 1.72, 0.34, 0.01);
    cyl(0.68, 0.78, 0.86, std(0xe8eef5, { roughness: 0.46 }), 0, 0.43, 0, p, 22);
    cyl(0.72, 0.72, 0.05, M.slateDark, 0, 0.88, 0, p, 22);
    RC.addContactShadow(p, 1.08, 1.08, 0.28, 0.91);
    // Angled Kazakh specification plaque on front of pedestal
    const plq = textPlane(
      [{ t: sp.tag, c: '#ffffff' }, { t: sp.sub, c: '#fde047' }],
      1.26, 0.34,
      { bg: '#182636', border: '#60a5fa', w: 320, h: 96, font: '700 24px "Golos Text", Arial' }
    );
    plq.position.set(0, 0.56, 0.76);
    plq.rotation.x = -0.38;
    p.add(plq);
    const holder = new THREE.Group();
    holder.position.set(0, 0.96, 0);
    p.add(holder);
    return holder;
  });

  // 0: Arduino Uno R3
  const pUno = HW.makeArduinoBoard({ variant: 'uno', scale: 1.24 });
  pUno.position.y = 0.22; pUno.rotation.x = 0.38; peds[0].add(pUno);
  // 1: Arduino Mega 2560
  const pMega = HW.makeArduinoBoard({ variant: 'mega', scale: 0.96 });
  pMega.position.y = 0.22; pMega.rotation.x = 0.38; peds[1].add(pMega);
  // 2: ESP32 Wi-Fi Node
  const pEsp = HW.makeESP32(1.58);
  pEsp.position.y = 0.22; pEsp.rotation.x = 0.42; peds[2].add(pEsp);
  // 3: HC-SR04 Ultrasonic Sensor
  const pHcsr = HW.makeHCSR04({ scale: 1.32 });
  pHcsr.position.y = 0.36; peds[3].add(pHcsr);
  // 4: SG90 Micro Servo with live sweeping double-arm horn!
  const pServo = HW.makeSG90Servo({ scale: 1.72, doubleArm: true });
  pServo.position.y = 0.38; peds[4].add(pServo);
  // 5: DHT22 (AM2302)
  const pDht = HW.makeDHT22(1.18);
  pDht.position.y = 0.54; peds[5].add(pDht);
  // 6: MQ-135 Air/CO2 Sensor
  const pMq = HW.makeMQ135(1.14);
  pMq.position.y = 0.54; peds[6].add(pMq);
  // 7: RFID RC522 + PIR HC-SR501 Fresnel Dome side-by-side
  const pRfid = HW.makeRC522(0.96);
  pRfid.position.set(-0.28, 0.50, 0); peds[7].add(pRfid);
  const pPir = HW.makePIRSensor({ scale: 0.92 });
  pPir.position.set(0.32, 0.26, 0.08); pPir.rotation.x = 0.52; peds[7].add(pPir);

  anchors.hardware = new THREE.Vector3(22.8, 3.8, 8.8);
  return { ex, horn: pServo.userData.hornPivot };
})();
const exServoHorn = hardwareStand.horn;

/* =========================================================================
   LIVING CITY TRAFFIC (CARS + YELLOW SCHOOL BUSES + CITY BUSES) & CITIZENS
   ========================================================================= */
const traffic = [];
const TRAFFIC_COLORS = [0xd8382c, 0x2563eb, 0xf3cf2f, 0xf1f5f9, 0x1e293b, 0x16a34a, 0x9333ea, 0x94a3b8, 0xea580c];
[
  // Main front avenue Z = 25 (school-zone scale-matched speeds 7.2–8.8 m/s + dynamic brake lights!)
  { alongX: true, c: 25, dir: 1, type: 'bus', color: 0xf3cf2f, text: 'МЕКТЕП АВТОБУСЫ', t: -55, speed: 7.4 },
  { alongX: true, c: 25, dir: -1, type: 'citybus', color: 0x2f6fa6, text: 'ҚАЛАЛЫҚ №12', textBg: '#2f6fa6', textFg: '#fff', t: 75, speed: 7.2 },
  { alongX: true, c: 25, dir: 1, type: 'sedan', color: 0xd8382c, t: 35, speed: 8.8 },
  { alongX: true, c: 25, dir: -1, type: 'suv', color: 0xf1f5f9, t: -15, speed: 8.4 },
  // Side avenues X = ±36
  { alongX: false, c: 36, dir: 1, type: 'citybus', color: 0x0ea5e9, text: 'АВТОБУС №7', textBg: '#0ea5e9', textFg: '#fff', t: -40, speed: 7.5 },
  { alongX: false, c: 36, dir: -1, type: 'sport', color: 0xf3cf2f, t: 60, speed: 9.4 },
  { alongX: false, c: -36, dir: 1, type: 'van', color: 0x16a34a, t: 10, speed: 8.2 },
  { alongX: false, c: -36, dir: -1, type: 'bus', color: 0xf3cf2f, text: 'МЕКТЕП АВТОБУСЫ', t: -90, speed: 7.6 },
  // Rear & outer avenues
  { alongX: true, c: -46, dir: 1, type: 'suv', color: 0x2563eb, t: -70, speed: 9.0 },
  { alongX: true, c: -46, dir: -1, type: 'hatch', color: 0xea580c, t: 45, speed: 8.6 },
  { alongX: true, c: 98, dir: 1, type: 'sedan', color: 0x9333ea, t: -30, speed: 9.6 },
  { alongX: true, c: 98, dir: -1, type: 'suv', color: 0x1e293b, t: 80, speed: 9.2 },
  { alongX: false, c: 110, dir: 1, type: 'sedan', color: 0x94a3b8, t: -60, speed: 9.8 },
  { alongX: false, c: -110, dir: -1, type: 'van', color: 0xd8382c, t: 50, speed: 8.8 },
].forEach((cfg, i) => {
  const isNearAvenue = Math.abs(cfg.c) <= 46;
  const car = V.makeCar({
    type: cfg.type,
    color: cfg.color ?? TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
    text: cfg.text,
    textBg: cfg.textBg,
    textFg: cfg.textFg,
    lod: 'traffic',
    dynamicLights: isNearAvenue,
  });
  const laneOff = cfg.c === 25 ? 1.92 : 2.15;
  const lane = cfg.c + (cfg.alongX ? cfg.dir * laneOff : -cfg.dir * laneOff);
  scene.add(car);
  traffic.push({ car, alongX: cfg.alongX, lane, dir: cfg.dir, t: cfg.t, speed: cfg.speed, brakeHold: 0 });
});

// Living Walking Citizens & Students along city sidewalks + playing on rear sports field!
const walkers = [];
const CITIZEN_TOPS = [0x2f6fa6, 0xec4899, 0xf59e0b, 0x10b981, 0x6366f1, 0xef4444, 0x0ea5e9, 0x8b5cf6];
[
  // Sidewalk right in front of school (Z = 19.2..19.8 kept strictly out of vehicle driveway X: -1.65..+6.05!)
  { alongX: true, lane: 19.3, dir: 1, t: -28, min: -30, max: -8.0, speed: 1.7, student: true },
  { alongX: true, lane: 19.8, dir: -1, t: -12, min: -30, max: -8.0, speed: 1.6, student: true },
  { alongX: true, lane: 30.7, dir: 1, t: -14, min: -48, max: 48, speed: 1.5, student: false },
  { alongX: true, lane: 31.1, dir: -1, t: 30, min: -48, max: 48, speed: 1.8, student: true },
  { alongX: true, lane: 19.5, dir: 1, t: 10, min: 7.0, max: 30, speed: 1.45, student: false },
  // Left & Right sidewalks along X = ±30.2
  { alongX: false, lane: -30.2, dir: 1, t: -20, min: -42, max: 20, speed: 1.55, student: true },
  { alongX: false, lane: -30.5, dir: -1, t: 12, min: -42, max: 20, speed: 1.65, student: false },
  { alongX: false, lane: 30.2, dir: 1, t: -12, min: -42, max: 20, speed: 1.6, student: true },
  { alongX: false, lane: 30.5, dir: -1, t: 14, min: -42, max: 20, speed: 1.5, student: false },
  // Across intersection sidewalks
  { alongX: false, lane: -41.8, dir: 1, t: -30, min: -44, max: 44, speed: 1.7, student: false },
  { alongX: false, lane: 41.8, dir: -1, t: 26, min: -44, max: 44, speed: 1.6, student: false },
  { alongX: true, lane: -40.2, dir: 1, t: -15, min: -34, max: 34, speed: 1.5, student: true },
].forEach((w, i) => {
  const isOuter = Math.abs(w.lane) > 32;
  const p = V.makePerson({
    top: CITIZEN_TOPS[i % CITIZEN_TOPS.length],
    bottom: i % 3 === 0 ? 0x334155 : 0x1e293b,
    girl: i % 2 === 1,
    skirt: i % 4 === 1,
    hairStyle: i % 2 === 1 ? (i % 4 === 1 ? 'long' : 'pony') : (i % 3 === 0 ? 'parted' : 'short'),
    backpack: w.student ? (i % 2 ? 0x2f6fa6 : 0xf3cf2f) : false,
    lod: isOuter ? 'far' : 'hero',
    scale: w.student ? (0.86 + (i % 3) * 0.04) : (0.94 + (i % 3) * 0.03),
  });
  scene.add(p);
  walkers.push({ p, ...w });
});

// 4 Students jogging/playing on the school sports field behind the building!
const athletes = [];
for (let i = 0; i < 4; i++) {
  const a = V.makePerson({ top: i < 2 ? 0x2563eb : 0xef4444, bottom: 0x0f172a, girl: i % 2 === 1, scale: 0.88 });
  scene.add(a);
  athletes.push({ p: a, phase: (i * TAU) / 4, rx: 10 + (i % 2) * 3, rz: 5.5 + (i % 2) * 1.2, speed: 0.35 + i * 0.05 });
}

/* =========================================================================
   TWEEN ENGINE, VOICE, HUD TAGS, CONSOLE & LIVE DASHBOARD SYNC
   ========================================================================= */
const CANCEL = { cancelled: true };
const sim = { tok: 0 };
const tweens = new Set();
function tween(dur, fn, ez = ease.inout, persist = false) {
  return new Promise((res, rej) => tweens.add({ t: 0, dur: Math.max(0.0001, dur), fn, ez, res, rej, tok: persist ? null : sim.tok }));
}
const wait = ms => tween(ms / 1000, () => {}, ease.lin);
function stepTweens(dt) {
  for (const tw of tweens) {
    if (tw.tok !== null && tw.tok !== sim.tok) { tweens.delete(tw); tw.rej(CANCEL); continue; }
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.fn(tw.ez(k));
    if (k >= 1) { tweens.delete(tw); tw.res(); }
  }
}

const visitors = new Set();
const fx = new Set();
function addVisitor(o) { scene.add(o); visitors.add(o); return o; }
function removeVisitor(o) { scene.remove(o); visitors.delete(o); }
function boxFx(obj, color, label) {
  const h = new THREE.BoxHelper(obj, color);
  h.material.depthTest = false; h.renderOrder = 10; scene.add(h);
  const f = { helper: h, obj, tag: label ? dynTag(label, obj, color) : null };
  fx.add(f); return f;
}
function setFx(f, color, text) {
  f.helper.material.color.set(color);
  if (f.tag) {
    f.tag.el.style.setProperty('--tc', '#' + new THREE.Color(color).getHexString());
    f.tag.set(text);
  }
}
function removeFx(f) { if (!f) return; scene.remove(f.helper); if (f.tag) f.tag.remove(); fx.delete(f); }
function clearFx() { [...fx].forEach(removeFx); }

function snapVehicleToTerrain(obj) {
  const s = obj.scale.y || 1;
  const u = obj.userData || {};
  if (u.wheels && u.wheels.length >= 2) {
    obj.rotation.order = 'YXZ';
    let zMin = Infinity, zMax = -Infinity, rLocal = 0.34;
    for (let i = 0; i < u.wheels.length; i++) {
      const w = u.wheels[i];
      let wz = 0;
      for (let cur = w; cur && cur !== obj; cur = cur.parent) wz += cur.position.z;
      if (wz < zMin) zMin = wz;
      if (wz > zMax) zMax = wz;
      if (w.userData && w.userData.radius) rLocal = w.userData.radius;
    }
    const zF = zMax * s, zR = zMin * s, wb = Math.max(0.4, zF - zR);
    const sinY = Math.sin(obj.rotation.y), cosY = Math.cos(obj.rotation.y);
    const yF = LAND.getGroundY(obj.position.x + sinY * zF, obj.position.z + cosY * zF);
    const yR = LAND.getGroundY(obj.position.x + sinY * zR, obj.position.z + cosY * zR);
    const pitch = -Math.asin(Math.max(-0.45, Math.min(0.45, (yF - yR) / wb)));
    obj.rotation.x = pitch;
    obj.rotation.z = 0;
    obj.position.y = yR - s * rLocal * (Math.cos(pitch) - 1) + zR * Math.sin(pitch);
    obj.updateMatrixWorld(true);
  } else if (u.legs) {
    obj.position.y = LAND.getGroundY(obj.position.x, obj.position.z);
  }
}

function drive(obj, pts, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal', 0.5);
  const len = curve.getLength();
  let last = 0;
  const dir = new THREE.Vector3(), dirAhead = new THREE.Vector3();
  return tween(len / (o.speed || 8), k => {
    obj.position.copy(curve.getPointAt(k));
    const tc = Math.min(0.998, Math.max(0.002, k));
    curve.getTangentAt(tc, dir);
    curve.getTangentAt(Math.min(0.999, tc + 0.045), dirAhead);
    if (o.reverse) { dir.negate(); dirAhead.negate(); }
    const yawNow = Math.atan2(dir.x, dir.z);
    const yawNext = Math.atan2(dirAhead.x, dirAhead.z);
    let dyaw = yawNext - yawNow;
    while (dyaw > Math.PI) dyaw -= TAU;
    while (dyaw < -Math.PI) dyaw += TAU;
    if (!o.fixedYaw) obj.rotation.y = yawNow;
    if (o.followGround !== false) snapVehicleToTerrain(obj);
    const d = (k - last) * len; last = k;
    const steer = k >= 0.985 ? 0 : dyaw * (o.reverse ? -2.6 : 2.6);
    if (obj.userData && obj.userData.lights) {
      if (k >= 0.999) {
        V.setVehicleLights(obj, {
          brake: !!o.endBrake,
          reverse: false,
          turnL: false,
          turnR: false,
        });
      } else {
        // Intentional multi-stage brake timing: gentle turn-in tap onto apron + smooth final deceleration!
        const turnBrake = !o.noAutoBrake && k > 0.22 && k < 0.36 && Math.abs(steer) > 0.11;
        const stopBrake = !o.noAutoBrake && k > 0.76;
        V.setVehicleLights(obj, {
          brake: turnBrake || stopBrake || !!o.brake,
          reverse: !!o.reverse,
          turnL: o.turnL != null ? o.turnL : steer > 0.08,
          turnR: o.turnR != null ? o.turnR : steer < -0.08,
        });
      }
    }
    V.spinWheels(obj, o.reverse ? -d : d, k >= 0.999 ? 0 : steer);
    if (o.onProgress) o.onProgress(k);
  }, ease[o.ease || 'inout']);
}
function standStill(p) {
  V.standStill(p);
}

// Floating 3D labels
const tagsEl = $('#tags');
let labelsOn = true;
const STATIC_LABELS = {
  entrance: { text: '1 КІРЕБЕРІС · Камера, HC-SR04, SG90', cls: 'zone-tag' },
  classroom: { text: '2 СЫНЫП · DHT22, MQ-135, BH1750, PIR, MIC', cls: 'zone-tag' },
  attendance: { text: '3 КЕЛУДІ ТІРКЕУ · Камера, RC522', cls: 'zone-tag' },
  canteen: { text: '4 АСХАНА · ИҚ-датчик, RFID', cls: 'zone-tag' },
  yard: { text: '5 АУЛА · Ылғал, Жаңбыр, DHT22, Күн панелі', cls: 'zone-tag' },
  robotics: { text: '101 РОБОТОТЕХНИКА · HC-SR04, Робот-қол', cls: 'zone-tag' },
  computing: { text: '102 ИНФОРМАТИКА · Python, YOLOv8', cls: 'zone-tag' },
  science: { text: '103 ЖАРАТЫЛЫСТАНУ · Фитошам, Био', cls: 'zone-tag' },
  arduino: { text: 'Arduino Uno · Шатырдағы қорап', cls: '' },
  ayu: { text: 'AYU роботы · Қазақша дауыс', cls: '' },
  laptop: { text: 'SchoolMind Панелі (Нақты уақыт)', cls: '' },
  hardware: { text: '3D Құрылғылар стенді', cls: '' },
};
const staticTags = {};
Object.entries(STATIC_LABELS).forEach(([k, v]) => {
  const el = document.createElement('div');
  el.className = 'tag ' + v.cls;
  el.textContent = v.text;
  tagsEl.appendChild(el);
  staticTags[k] = el;
});
const dynTags = new Set();
function dynTag(text, obj, color, offY = 0.45, cls = '') {
  const el = document.createElement('div');
  el.className = 'tag dyn ' + cls;
  el.style.setProperty('--tc', '#' + new THREE.Color(color).getHexString());
  el.textContent = text; el.style.visibility = 'hidden';
  tagsEl.appendChild(el);
  const t = { el, obj, offY, remove() { el.remove(); dynTags.delete(t); }, set(s) { el.textContent = s; } };
  dynTags.add(t); return t;
}

// Speech bubble
const bubble = $('#bubble'), bubbleWho = $('#bubble-who'), bubbleText = $('#bubble-text');
let bubbleAnchor = null, bubbleTimer = 0;
function showBubble(who, text, anchor, ms = 4800) {
  bubbleWho.textContent = who;
  bubbleText.textContent = text;
  bubbleAnchor = anchor;
  bubble.hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, ms);
}
function hideBubble() { bubble.hidden = true; bubbleAnchor = null; }

// Status Pill & Python Console & Event Journal
const statusPill = $('#status-pill');
function setStatus(text, state = 'ok') {
  statusPill.textContent = text;
  statusPill.dataset.state = state;
}

const logEl = $('#log');
function pyLog(text, cls = '') {
  const line = document.createElement('div');
  line.className = 'ln ' + cls;
  const ts = document.createElement('span');
  ts.className = 'ts';
  ts.textContent = new Date().toTimeString().slice(0, 8);
  line.append(ts, document.createTextNode(text));
  logEl.appendChild(line);
  while (logEl.children.length > 70) logEl.firstChild.remove();
  logEl.scrollTop = logEl.scrollHeight;
}
$('#log-clear').addEventListener('click', () => { logEl.innerHTML = ''; });

function addJournal(zone, text, tsOverride) {
  const ts = tsOverride || new Date().toTimeString().slice(0, 5);
  JOURNAL.unshift({ ts, zone, text });
  if (JOURNAL.length > 35) JOURNAL.pop();
  renderJournal();
}

function renderJournal() {
  const ul = $('#journal-list');
  if (!ul) return;
  const items = journalFilter === 'all' ? JOURNAL : JOURNAL.filter(x => x.zone === journalFilter);
  ul.innerHTML = items.map(it =>
    `<li><span class="j-time">${it.ts}</span><span class="j-zone">${it.zone}</span><span class="j-msg">${it.text}</span></li>`
  ).join('');
}

// Sparkline SVG renderer
function drawSpark(id, values, color, minV, maxV) {
  const svg = document.getElementById(id);
  if (!svg || !values.length) return;
  const W = 240, H = 42, pad = 4;
  const lo = minV != null ? minV : Math.min(...values) - 1;
  const hi = maxV != null ? maxV : Math.max(...values) + 1;
  const span = Math.max(0.001, hi - lo);
  const pts = values.map((v, i) => {
    const x = pad + (i / Math.max(1, values.length - 1)) * (W - pad * 2);
    const y = H - pad - ((v - lo) / span) * (H - pad * 2);
    return [x.toFixed(1), y.toFixed(1)];
  });
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join(' ');
  const area = `${line} L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z`;
  svg.innerHTML = `<path d="${area}" fill="${color}" opacity="0.16"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// Sync ALL displays: 3D Laptop, 3D Boards, Right Dock Stats, & #dashboard Sparklines!
function syncAllUI() {
  const free = (STATE.parking.p1 ? 0 : 1) + (STATE.parking.p2 ? 0 : 1);
  // Dock stats
  $('#sim-free-count').textContent = `БОС: ${free}`;
  $('#zs-free').dataset.level = free > 0 ? 'ok' : 'deny';
  $('#sim-p1').textContent = STATE.parking.p1 ? 'Бос емес' : 'Бос';
  $('#zs-p1').dataset.level = STATE.parking.p1 ? 'deny' : 'ok';
  $('#sim-p2').textContent = STATE.parking.p2 ? 'Бос емес' : 'Бос';
  $('#zs-p2').dataset.level = STATE.parking.p2 ? 'deny' : 'ok';

  $('#sim-temp').textContent = `${STATE.classroom.temp.toFixed(1)}°C`;
  $('#zs-temp').dataset.level = STATE.classroom.temp > 26 ? 'warn' : 'ok';
  $('#sim-co2').textContent = `${STATE.classroom.co2} ppm`;
  $('#zs-co2').dataset.level = STATE.classroom.co2 > 900 ? 'deny' : 'ok';
  $('#sim-noise').textContent = `${STATE.classroom.noise} дБ`;
  $('#zs-noise').dataset.level = STATE.classroom.noise > 70 ? 'deny' : STATE.classroom.noise > 55 ? 'warn' : 'ok';

  $('#sim-last-attend').textContent = `${STATE.attendance.lastName} · ${STATE.attendance.lastTime}`;
  $('#sim-attend-cnt').textContent = `${STATE.attendance.count} / ${STATE.attendance.total}`;

  $('#sim-canteen-ppl').textContent = `${STATE.canteen.people} адам`;
  $('#sim-canteen-wait').textContent = `~${STATE.canteen.waitMin} минут`;
  $('#zs-canteen-wait').dataset.level = STATE.canteen.waitMin >= 7 ? 'deny' : STATE.canteen.waitMin >= 5 ? 'warn' : 'ok';

  $('#sim-soil').textContent = `${STATE.yard.soil}%`;
  $('#zs-soil').dataset.level = STATE.yard.soil < 30 ? 'deny' : 'ok';
  if ($('#sim-yard-temp')) $('#sim-yard-temp').textContent = `${STATE.yard.tempOut.toFixed(0)}°C`;
  $('#sim-solar').textContent = `${STATE.yard.solarW.toFixed(1)} Вт`;

  // Dashboard cards
  $('#db-park-val').textContent = `${free} бос`;
  $('#db-park-badge').textContent = free > 0 ? 'Бос орын бар' : 'Толы';
  $('#db-park-badge').className = 'dc-badge' + (free === 0 ? ' deny' : '');
  $('#db-park-sub').textContent = `P1: ${STATE.parking.p1 ? 'бос емес' : 'бос'} · P2: ${STATE.parking.p2 ? 'бос емес' : 'бос'} · Шлагбаум ${STATE.parking.barrierOpen ? 'ашық' : 'жабық'}`;

  $('#db-class-val').textContent = `${STATE.classroom.temp.toFixed(0)}°C · ${STATE.classroom.co2} ppm`;
  const cWarn = STATE.classroom.co2 > 900 || STATE.classroom.noise > 70;
  $('#db-class-badge').textContent = !STATE.classroom.occupied ? 'Энергия үнемдеу' : cWarn ? 'Желдету / Ескерту' : 'Қалыпты';
  $('#db-class-badge').className = 'dc-badge' + (cWarn ? ' deny' : '');
  $('#db-class-sub').textContent = `Шу: ${STATE.classroom.noise} дБ · Терезе ${STATE.classroom.windowOpen ? 'ашық' : 'жабық'} · LED ${STATE.classroom.ledOn ? 'қосулы' : 'өшірулі'}`;

  $('#db-attend-val').textContent = `${STATE.attendance.count} / ${STATE.attendance.total} оқушы`;
  $('#db-attend-badge').textContent = `${Math.round((STATE.attendance.count / STATE.attendance.total) * 100)}% келді`;
  $('#db-attend-sub').textContent = `${STATE.attendance.lastName} — ${STATE.attendance.lastTime}, келді (${STATE.attendance.lastMethod})`;

  $('#db-canteen-val').textContent = `~${STATE.canteen.waitMin} минут`;
  $('#db-canteen-badge').textContent = STATE.canteen.waitMin >= 7 ? 'Тығыз кезек' : 'Қалыпты';
  $('#db-canteen-badge').className = 'dc-badge' + (STATE.canteen.waitMin >= 7 ? ' warn' : '');
  $('#db-canteen-sub').textContent = STATE.canteen.schoolNotice ||
    `Ішінде: ${STATE.canteen.people} адам · Соңғы: ${STATE.canteen.lastItem}`;

  $('#db-yard-val').textContent = `${STATE.yard.soil}% ылғал`;
  $('#db-yard-badge').textContent = STATE.yard.rain ? 'Жаңбыр' : STATE.yard.pumpOn ? 'Суаруда' : 'Қалыпты';
  $('#db-yard-badge').className = 'dc-badge' + (STATE.yard.soil < 30 ? ' warn' : '');
  $('#db-yard-sub').textContent = `Жаңбыр: ${STATE.yard.rain ? 'иә' : 'жоқ'} · Ауа темп.: ${STATE.yard.tempOut.toFixed(0)}°C`;

  $('#db-energy-val').textContent = `-${STATE.energy.pctSaved}% қуат`;
  $('#db-energy-badge').textContent = STATE.energy.saving ? 'ҚОСУЛЫ' : 'КҮТУДЕ';
  $('#db-energy-sub').textContent = `Күн панелі: ${STATE.yard.solarW.toFixed(1)} Вт · Сынып LED: ${STATE.classroom.ledOn ? 'белсенді' : 'үнемдеуде'}`;

  // Sparklines
  drawSpark('sp-parking', HISTORY.parking, '#2f6fa6', 0, 2.2);
  drawSpark('sp-class', HISTORY.co2, '#f59e0b', 380, 1250);
  drawSpark('sp-attend', HISTORY.attend, '#16a34a', 10, 26);
  drawSpark('sp-canteen', HISTORY.canteen, '#d4899e', 0, 10);
  drawSpark('sp-yard', HISTORY.soil, '#0ea5e9', 15, 75);
  drawSpark('sp-energy', HISTORY.energy, '#16934c', 15, 50);

  // Sync 3D boards & 3D laptop screen!
  entranceFX.drawFreeBoard(free);
  canteenFX.drawQueue(STATE.canteen.waitMin, STATE.canteen.people);
  laptopFX.drawLaptop();
}

/* ---------------- AYU Gemini voice ---------------- */
let soundOn = true;

function ayuSay(keys, customText, mood = 'ok') {
  if (window.SchoolMindSuppressConceptVoice) return;
  const text = customText || keys.map(k => (VOICE_PHRASES[k] && VOICE_PHRASES[k].text) || k).join(' ');
  robotMood = mood;
  robotArmTarget = -1.25;
  showBubble('AYU роботы', text, 'ayu', Math.max(4200, text.length * 76));
  pyLog(`[AYU] 🔊 «${text}»`, 'say');
  if (soundOn) window.SchoolMindQueueConceptVoice?.(text);
}

/* ---------------- Actuators (Barrier, Shutter, Window, Turnstile, Bays) ---------------- */
let barrierK = 0, windowK = 0, shutterK = 0;
function setBarrier(k) {
  barrierK = k;
  entranceFX.barrierPivot.rotation.z = k * 1.42;
  if (entranceFX.barrierServo) entranceFX.barrierServo.userData.hornPivot.rotation.y = k * 1.42;
  STATE.parking.barrierOpen = k > 0.1;
  if (RC.requestShadowRefresh) RC.requestShadowRefresh();
}
const barrierTo = open => {
  const a = barrierK, b = open ? 1 : 0;
  return tween(0.95 * Math.abs(b - a) + 0.01, k => setBarrier(lerp(a, b, k)));
};
function setShutter(k) {
  shutterK = clamp(k, 0, 1);
  ARCH.shutter.setOpen(shutterK);
  STATE.parking.shutterOpen = shutterK > 0.5;
  if (RC.requestShadowRefresh) RC.requestShadowRefresh();
}
const shutterTo = (open, persist = true) => {
  const a = shutterK, b = typeof open === 'number' ? clamp(open, 0, 1) : (open ? 1 : 0);
  return tween(1.35 * Math.abs(b - a) + 0.01, k => setShutter(lerp(a, b, k)), ease.inout, persist);
};
async function simGateToggle() {
  const nextOpen = shutterK < 0.5;
  fly([2.2, 4.2, 8.2], [2.2, 2.3, -4.5], 1.2);
  if (nextOpen) {
    drawRobotScreen('ok', 'Қош келдіңіз!');
    ayuSay(['day_wish'], 'Қош келдіңіз! Орталық роллет-қақпа ашылды — мектеп вестибюліне кіріңіз!', 'ok');
    setStatus('1 КІРЕБЕРІС · «Қош келдіңіз!» роллет-қақпасы АШЫҚ', 'ok');
    pyLog('[ENTRANCE] servo_shutter.write(0) → «Қош келдіңіз!» роллет-қақпасы жоғары жиналды ✓', 'ok');
    addJournal('ENTRANCE', 'Орталық роллет-қақпа ашылды — вестибюль мен ішкі есіктер көрінді');
  } else {
    drawRobotScreen('idle', 'SchoolMind');
    setStatus('1 КІРЕБЕРІС · «Қош келдіңіз!» роллет-қақпасы ЖАБЫҚ', 'ok');
    pyLog('[ENTRANCE] servo_shutter.write(90) → роллет-қақпа бағыттаушы рельспен түсті', 'dim');
  }
  await shutterTo(nextOpen, true);
  return true;
}
function setClassWindow(k) {
  windowK = k;
  classFX.updateWindowLinkage(k);
  STATE.classroom.windowOpen = k > 0.1;
  if (RC.requestShadowRefresh) RC.requestShadowRefresh();
}
const windowTo = open => {
  const a = windowK, b = open ? 1 : 0;
  return tween(1.1 * Math.abs(b - a) + 0.01, k => setClassWindow(lerp(a, b, k)));
};
async function spinTurnstile() {
  const a = attendFX.turnArms.rotation.x;
  await tween(1.0, k => {
    attendFX.turnArms.rotation.x = a + (k * TAU) / 3;
    if (attendFX.turnServo) attendFX.turnServo.userData.hornPivot.rotation.y = Math.sin(k * Math.PI) * 1.18;
  });
}

/* =========================================================================
   ALL 5 ZONE INTERACTIVE SIMULATIONS + EXPLICIT WAITING PREVIEW VEHICLE
   ========================================================================= */
const failSafe = e => { if (e !== CANCEL) console.error(e); return false; };
const BRAND_POOL = [
  { name: 'Toyota', prob: 91, color: 0x1f5fae, type: 'sedan', plate: '777ABK02' },
  { name: 'Hyundai', prob: 94, color: 0xf1f5f9, type: 'suv', plate: '123KZA02' },
  { name: 'Kia', prob: 89, color: 0x0f766e, type: 'hatch', plate: '505SMN02' },
];
let brandCounter = 0;

// Explicit Arrival Preview Vehicle stationed at curbside waiting bay (-10.5, 0.03, 29.55) facing +X (+PI/2)
const PREVIEW_WAIT_POS = [-10.5, 0.03, 29.55];
let previewCar = null;
let previewItem = null;

function ensurePreviewVehicle() {
  const desired = BRAND_POOL[brandCounter % BRAND_POOL.length];
  if (!previewCar || previewItem !== desired) {
    if (previewCar) { scene.remove(previewCar); previewCar = null; }
    previewItem = desired;
    previewCar = V.makeCar({ type: desired.type, color: desired.color, plate: desired.plate });
    scene.add(previewCar);
  }
  previewCar.visible = true;
  previewCar.position.set(PREVIEW_WAIT_POS[0], PREVIEW_WAIT_POS[1], PREVIEW_WAIT_POS[2]);
  previewCar.rotation.set(0, Math.PI / 2, 0);
  snapVehicleToTerrain(previewCar);
  V.spinWheels(previewCar, 0, 0);
  V.setVehicleLights(previewCar, { brake: false, reverse: false, turnL: false, turnR: false, hazard: false, parked: false });
  return previewCar;
}
ensurePreviewVehicle();

function resetSimTransient() {
  sim.tok++;
  [...visitors].forEach(removeVisitor);
  clearFx();
  hideBubble();
  window.SchoolMindStopConceptVoice?.();
  setBarrier(0);
  entranceFX.bays.forEach(b => { b.guided = false; });
  if (entranceFX.entHcsrLed) entranceFX.entHcsrLed.color.setHex(0x22c55e);
  if (entranceFX.webAiLed) entranceFX.webAiLed.material.color.setHex(0x38bdf8);
  attendFX.drawRfid('wait', 'RFID');
  attendFX.demoStudent.visible = true;
  if (canteenFX.irGateLeds) canteenFX.irGateLeds.forEach(l => l.material.color.setHex(0xef4444));
  canteenFX.irBeamMat.color.setHex(0xff3b30);
  robotYawTarget = robot.baseYaw;
  robotArmTarget = 0;
  robotMood = 'idle';
  drawRobotScreen('idle', 'SchoolMind');
  ensurePreviewVehicle();
}

function resetParkingBays() {
  entranceFX.bays.forEach(b => {
    if (b.car) { campus.remove(b.car); scene.remove(b.car); b.car = null; }
    b.occupied = false; b.guided = false;
    b.ledMat.color.setHex(0x22c55e);
    if (b.hcsrLed) b.hcsrLed.color.setHex(0x22c55e);
  });
  STATE.parking.p1 = false;
  STATE.parking.p2 = false;
  pushHist('parking', 2);
  ensurePreviewVehicle();
  syncAllUI();
  setStatus('1 КІРЕБЕРІС · Көлікжай бос (БОС: 2)', 'ok');
  pyLog('[ENTRANCE] reset() → P1=FREE, P2=FREE · БОС: 2', 'dim');
  return true;
}

async function simCarRegistered() {
  resetSimTransient();
  try {
    const item = previewItem;
    const car = previewCar;
    // Detach active previewCar into visitors and advance brandCounter so next previewCar queues cleanly!
    previewCar = null;
    brandCounter++;
    visitors.add(car);

    setStatus('1 КІРЕБЕРІС · Көлік жақындауда…', 'ok');
    pyLog('[ENTRANCE] HC-SR04: 18 см · Веб-камера кадр оқыды', 'dim');

    // Smooth tangent-aligned turn from explicit waiting bay onto S-curve apron ramp -> stops at Z = 14.40 (1.12m clear of Z = 11.10 barrier!)
    await drive(car, [
      PREVIEW_WAIT_POS,
      [-4.2, 0.03, 27.6],
      [1.75, 0.03, 22.8],
      [2.20, 0.05, 19.6],
      [2.20, 0.30, 16.6],
      [2.20, GY + 0.015, 14.40],
    ], { speed: 10.2, ease: 'inout', endBrake: true });

    // Glide next preview arrival vehicle into the waiting bay in background so waiting spot stays populated!
    ensurePreviewVehicle();

    const det = boxFx(car, 0xf3cf2f, 'car 95%');
    if (entranceFX.entHcsrLed) entranceFX.entHcsrLed.color.setHex(0xfacc15);
    if (entranceFX.webAiLed) entranceFX.webAiLed.material.color.setHex(0xfacc15);
    drawRobotScreen('scan', 'CLIP…');
    robotYawTarget = Math.atan2(2.2 - robot.g.position.x, 14.4 - robot.g.position.z);
    await wait(950);

    setFx(det, 0x22c55e, `${item.name} ${item.prob}% ✓`);
    if (entranceFX.entHcsrLed) entranceFX.entHcsrLed.color.setHex(0x22c55e);
    if (entranceFX.webAiLed) entranceFX.webAiLed.material.color.setHex(0x22c55e);
    pyLog(`[ENTRANCE] CLIP: ${item.name} ${item.prob}% → тіркелген марка ✓`, 'ok');

    const bay = entranceFX.bays.find(b => !b.occupied);
    if (!bay) {
      drawRobotScreen('deny', 'Орын жоқ');
      ayuSay(['no_spot'], null, 'deny');
      setStatus('1 КІРЕБЕРІС · Бос орын жоқ (БОС: 0)', 'deny');
      V.setVehicleLights(car, { brake: true, hazard: true });
      await wait(3000);
      removeFx(det);
      await drive(car, [
        [2.20, GY + 0.015, 14.40],
        [2.20, 0.25, 17.5],
        [2.40, 0.04, 21.5],
        [10.0, 0.03, 26.85],
        [24.0, 0.03, 26.92],
      ], { speed: 7.2, reverse: true, hazard: true });
      removeVisitor(car);
      return true;
    }

    bay.guided = true;
    entranceFX.drawFreeBoard((STATE.parking.p1 ? 0 : 1) + (STATE.parking.p2 ? 0 : 1), `→ ${bay.id}`);
    drawRobotScreen('ok', `${item.name} → ${bay.id}`);
    ayuSay(['brand_ok', bay.id === 'P1' ? 'spot_A1' : 'spot_A2'], `Бұл ${item.name} (${item.prob}%) базада тіркелген. Қош келдіңіз! Сізге ${bay.id} орны бос.`, 'ok');
    setStatus(`1 КІРЕБЕРІС · ${item.name} ${item.prob}% → ${bay.id} · Шлагбаум ашық`, 'ok');
    pyLog(`[ENTRANCE] servo_barrier.write(0) ашық → бағыт: ${bay.id}`, 'ok');

    // Open barrier 100% BEFORE car enters barrier sweep zone (Z = 11.10)!
    await barrierTo(true);
    syncAllUI();
    await wait(500);
    removeFx(det);

    // Exact wheel-stop target X so front tires kiss 1.5cm shy of X = 10.34 concrete chock (inner face 10.25)
    const parkX = +(10.235 - ((car.userData.wf || 1.34) + (car.userData.r || 0.325))).toFixed(3);
    const bayWaypoints = bay.id === 'P1'
      ? [
          [2.20, GY + 0.015, 14.40],
          [2.15, GY + 0.015, 9.80],
          [1.55, GY + 0.015, 5.20],
          [1.65, GY + 0.015, 3.10],
          [4.15, GY + 0.015, 1.55],
          [6.45, GY + 0.015, 1.31],
          [parkX, GY + 0.015, 1.30],
        ]
      : [
          [2.20, GY + 0.015, 14.40],
          [2.15, GY + 0.015, 10.20],
          [1.55, GY + 0.015, 7.65],
          [3.95, GY + 0.015, 5.42],
          [6.40, GY + 0.015, 5.11],
          [parkX, GY + 0.015, 5.10],
        ];

    let closing = false;
    const halfL = (car.userData.L || 4.36) * 0.5;
    await drive(car, bayWaypoints, {
      speed: 5.6,
      ease: 'inout',
      onProgress: () => {
        // Close barrier only once rear bumper has completely cleared Z = 10.55!
        if (!closing && (car.position.z + halfL) < 10.55) {
          closing = true;
          barrierTo(false).then(() => {
            pyLog('[ENTRANCE] servo_barrier.write(90) шлагбаум жабық', 'dim');
            syncAllUI();
          }).catch(() => {});
        }
      },
    });

    // Ensure crisp parallel final alignment inside bay & parked lighting state
    car.rotation.set(0, Math.PI / 2, 0);
    snapVehicleToTerrain(car);
    V.spinWheels(car, 0, 0);
    V.setVehicleLights(car, { brake: false, reverse: false, turnL: false, turnR: false, hazard: false, parked: true });

    visitors.delete(car); scene.remove(car); campus.add(car);
    bay.car = car; bay.occupied = true; bay.guided = false;
    bay.ledMat.color.setHex(0xef4444);
    if (bay.hcsrLed) bay.hcsrLed.color.setHex(0xef4444);
    if (bay.id === 'P1') STATE.parking.p1 = true; else STATE.parking.p2 = true;
    const free = (STATE.parking.p1 ? 0 : 1) + (STATE.parking.p2 ? 0 : 1);
    pushHist('parking', free);
    syncAllUI();
    addJournal('ENTRANCE', `${item.name} ${item.prob}% (${item.plate}) → ${bay.id} орнына тұрды · БОС: ${free}`);
    pyLog(`[ENTRANCE] HC-SR04 ${bay.id}: 5 см → LED=RED · БОС: ${free}`, 'ok');
    setStatus(`1 КІРЕБЕРІС · ${bay.id} бос емес · БОС: ${free}`, free ? 'ok' : 'warn');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simCarUnregistered() {
  resetSimTransient();
  try {
    const car = V.makeCar({ type: 'suv', color: 0x475569, plate: '999XXX05' });
    addVisitor(car);
    car.position.set(-22, 0.03, 26.92);
    await drive(car, [
      [-22, 0.03, 26.92],
      [-4.0, 0.03, 26.8],
      [1.85, 0.04, 22.2],
      [2.20, 0.25, 17.5],
      [2.20, GY + 0.015, 14.55],
    ], { speed: 10.4, ease: 'inout', endBrake: true });

    const det = boxFx(car, 0xf3cf2f, 'Тексеруде…');
    if (entranceFX.entHcsrLed) entranceFX.entHcsrLed.color.setHex(0xfacc15);
    if (entranceFX.webAiLed) entranceFX.webAiLed.material.color.setHex(0xfacc15);
    drawRobotScreen('scan', 'Тексеру…');
    await wait(900);
    setFx(det, 0xef4444, 'ТІРКЕЛМЕГЕН ✗');
    if (entranceFX.entHcsrLed) entranceFX.entHcsrLed.color.setHex(0xef4444);
    if (entranceFX.webAiLed) entranceFX.webAiLed.material.color.setHex(0xef4444);
    drawRobotScreen('deny', 'Рұқсат жоқ');
    ayuSay(['brand_no'], null, 'deny');
    setStatus('1 КІРЕБЕРІС · Тіркелмеген көлік → Шлагбаум жабық!', 'deny');
    pyLog('[ENTRANCE] CLIP: марка базада жоқ ✗ → servo_barrier=90° (жабық)', 'deny');
    addJournal('ENTRANCE', 'Тіркелмеген көлік (999XXX05) → кіруге рұқсат берілмеді');
    V.setVehicleLights(car, { brake: true, hazard: true });
    await wait(3200);
    removeFx(det);
    await drive(car, [
      [2.20, GY + 0.015, 14.55],
      [2.20, 0.26, 17.4],
      [2.35, 0.04, 21.4],
      [8.5, 0.03, 26.8],
      [22.0, 0.03, 26.92],
    ], { speed: 6.8, reverse: true });
    removeVisitor(car);
    drawRobotScreen('idle', 'SchoolMind');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simSchoolBus() {
  resetSimTransient();
  try {
    const bus = V.makeCar({ type: 'bus', color: 0xf3cf2f, text: 'МЕКТЕП АВТОБУСЫ', plate: '088BUS02' });
    addVisitor(bus);
    // Approaches westbound along school-side north lane (Z = 22.4) so right-curbside bi-fold doors open directly onto the -5.45 crosswalk ramp!
    bus.position.set(34, 0.03, 23.05);
    await drive(bus, [
      [34, 0.03, 23.05],
      [12, 0.03, 22.65],
      [-3.0, 0.03, 22.10],
    ], { speed: 9.8, ease: 'inout', endBrake: true });

    const det = boxFx(bus, 0xf3cf2f, 'Мектеп автобусы 96%');
    V.setVehicleLights(bus, { brake: true, hazard: true });
    drawRobotScreen('ok', 'Автобус');
    ayuSay(['school_bus'], null, 'ok');
    setStatus('1 КІРЕБЕРІС · Мектеп автобусы келді! Есік ашылып, оқушылар түсуде', 'warn');
    pyLog('[ENTRANCE] YOLOv8: bus 0.96 → есік ашық · аялдама режимі', 'warn');
    addJournal('ENTRANCE', 'Мектеп автобусы келді (YOLOv8 96%) — оқушылар баспалдақпен қауіпсіз түсті');

    // Open bi-fold glazed passenger doors!
    await tween(0.65, k => { V.setBusDoors(bus, k); V.setVehicleLights(bus, {}); });

    // Two students step directly down from the bus stepwell (-5.45, Z = 20.9) onto the tactile ADA curb ramp and up the paver path!
    const st1 = V.makePerson({ top: 0x3b82f6, bottom: 0x1e293b, backpack: 0xf3cf2f, scale: 0.9 });
    const st2 = V.makePerson({ top: 0xec4899, bottom: 0x263554, girl: true, skirt: true, hairStyle: 'pony', backpack: 0x2f6fa6, scale: 0.88 });
    addVisitor(st1); addVisitor(st2);
    st1.position.set(-5.45, 0.28, 20.95);
    st2.position.set(-5.15, 0.38, 21.15);
    await Promise.all([
      drive(st1, [[-5.45, 0.28, 20.95], [-5.45, 0.04, 19.9], [-5.45, 0.30, 16.2], [-5.45, GY + 0.04, 10.1]], { speed: 2.5, ease: 'lin' }),
      wait(380).then(() => drive(st2, [[-5.15, 0.38, 21.15], [-5.25, 0.04, 20.0], [-5.25, 0.30, 16.4], [-5.25, GY + 0.04, 10.6]], { speed: 2.45, ease: 'lin' })),
    ]);
    removeVisitor(st1); removeVisitor(st2);

    // Close bi-fold passenger doors before departing
    await tween(0.55, k => { V.setBusDoors(bus, 1 - k); V.setVehicleLights(bus, {}); });
    V.setVehicleLights(bus, { brake: false, hazard: false, turnL: true });
    await wait(350);
    removeFx(det);
    await drive(bus, [[-3.0, 0.03, 22.10], [-18, 0.03, 23.05], [-46, 0.03, 23.08]], { speed: 9.8, ease: 'in' });
    removeVisitor(bus);
    drawRobotScreen('idle', 'SchoolMind');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simBicycle() {
  resetSimTransient();
  try {
    const bike = V.makeCar({ type: 'bicycle', color: 0x16a34a });
    addVisitor(bike);
    bike.position.set(-14, 0.03, 22.4);
    await drive(bike, [
      [-14, 0.03, 22.4],
      [-2.2, 0.03, 21.8],
      [2.20, 0.03, 20.2],
      [2.20, 0.30, 16.6],
      [2.20, GY + 0.015, 13.60],
    ], { speed: 5.5, ease: 'inout' });
    const det = boxFx(bike, 0x22c55e, 'Велосипед 93% ✓');
    drawRobotScreen('ok', 'Велосипед');
    ayuSay(['bicycle_ok'], null, 'ok');
    setStatus('1 КІРЕБЕРІС · Велосипед танылды → Шлагбаум ашық', 'ok');
    pyLog('[ENTRANCE] YOLOv8: bicycle 0.93 → servo_barrier.write(0) ашық', 'ok');
    addJournal('ENTRANCE', 'Велосипедші танылды (YOLOv8 93%) → велотұраққа өтті');
    await barrierTo(true);
    syncAllUI();
    await wait(650);
    removeFx(det);
    await drive(bike, [
      [2.20, GY + 0.015, 13.60],
      [2.35, GY + 0.015, 10.0],
      [5.80, GY + 0.015, 9.25],
      [9.10, GY + 0.015, 9.20],
    ], { speed: 4.5, ease: 'inout' });
    await barrierTo(false);
    syncAllUI();
    removeVisitor(bike);
    drawRobotScreen('idle', 'SchoolMind');
    return true;
  } catch (e) { return failSafe(e); }
}

// Zone 2: Classroom Simulations
async function simClassCO2() {
  resetSimTransient();
  try {
    STATE.classroom.occupied = true;
    STATE.classroom.ledOn = true;
    classFX.classStudents.forEach(s => { s.visible = true; });
    classFX.ledStripMat.emissiveIntensity = 1.15;
    classRoomLight.intensity = 0.52;
    classFX.pirLed.color.setHex(0x22c55e);
    if (classFX.pirDomeMat) classFX.pirDomeMat.emissiveIntensity = 0.18;

    STATE.classroom.co2 = 1180;
    STATE.classroom.temp = 28.4;
    STATE.classroom.fanOn = true;
    if (classFX.mq135Led) classFX.mq135Led.color.setHex(0xff3b30);
    pushHist('co2', 1180);
    syncAllUI();

    setStatus('2 СЫНЫП · CO₂=1180 ppm → Терезе ашылды, желдеткіш қосулы!', 'warn');
    pyLog('[CLASS] CO2=1180 ppm, T=28.4°C → servo.write(0) терезе ашық · fan=ON', 'warn');
    addJournal('CLASS', 'CO₂=1180 ppm, 28.4°C → серво терезені ашты, желдеткіш қосылды');
    drawRobotScreen('warn', 'CO₂ 1180');
    ayuSay(['class_co2'], null, 'warn');

    classFX.airDots.forEach(d => { d.visible = true; });
    await windowTo(true);
    syncAllUI();
    await wait(3600);
    // Air improves
    STATE.classroom.co2 = 620;
    STATE.classroom.temp = 24.8;
    if (classFX.mq135Led) classFX.mq135Led.color.setHex(0x22c55e);
    pushHist('co2', 620);
    syncAllUI();
    pyLog('[CLASS] Желдету нәтижесі: CO2=620 ppm · T=24.8°C ✓', 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simClassNoise() {
  resetSimTransient();
  try {
    STATE.classroom.occupied = true;
    classFX.classStudents.forEach(s => { s.visible = true; });
    STATE.classroom.noise = 84;
    if (classFX.micLed) classFX.micLed.color.setHex(0xff3b30);
    classFX.setTrafficLight('red');
    syncAllUI();

    setStatus('2 СЫНЫП · Шу 84 дБ → Светофор ҚЫЗЫЛ!', 'deny');
    pyLog('[CLASS] MIC=84 dB > 70 dB → traffic_light=RED · AYU ескертуі', 'deny');
    addJournal('CLASS', 'Шу 84 дБ → тыныштық светофоры қызарды · AYU: «Достар, сәл тыныштау»');
    drawRobotScreen('deny', 'Тыныштау!');
    ayuSay(['class_noise'], 'Достар, сәл тыныштау! Шу деңгейі көтеріліп кетті.', 'deny');
    await wait(4400);
    STATE.classroom.noise = 58;
    if (classFX.micLed) classFX.micLed.color.setHex(0xfacc15);
    classFX.setTrafficLight('yellow');
    syncAllUI();
    await wait(1400);
    STATE.classroom.noise = 42;
    if (classFX.micLed) classFX.micLed.color.setHex(0x3f1212);
    classFX.setTrafficLight('green');
    syncAllUI();
    pyLog('[CLASS] MIC=42 dB → traffic_light=GREEN ✓', 'ok');
    setStatus('2 СЫНЫП · Тыныштық орнады (42 дБ · Жасыл)', 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simClassEmpty() {
  resetSimTransient();
  try {
    STATE.classroom.occupied = false;
    STATE.classroom.ledOn = false;
    STATE.classroom.fanOn = false;
    STATE.classroom.noise = 28;
    STATE.energy.pctSaved = 44;
    pushHist('energy', 44);
    classFX.classStudents.forEach(s => { s.visible = false; });
    classFX.ledStripMat.emissiveIntensity = 0.04;
    classRoomLight.intensity = 0.05;
    classFX.pirLed.color.setHex(0x475569);
    if (classFX.pirDomeMat) classFX.pirDomeMat.emissiveIntensity = 0.0;
    if (classFX.bh1750DomeMat) classFX.bh1750DomeMat.emissiveIntensity = 0.06;
    if (classFX.mq135Led) classFX.mq135Led.color.setHex(0x3b1212);
    if (classFX.micLed) classFX.micLed.color.setHex(0x3f1212);
    classFX.airDots.forEach(d => { d.visible = false; });
    await windowTo(false);
    syncAllUI();

    setStatus('2 СЫНЫП · PIR=0 (сынып бос) → Жарық өзі сөнді (-44% қуат)', 'ok');
    pyLog('[CLASS] PIR=0 (180 сек қозғалыс жоқ) → relay_led=LOW · энергия үнемдеу', 'ok');
    addJournal('CLASS', 'Сынып бос (PIR=0) → LED жарық автоматты сөндірілді');
    drawRobotScreen('ok', 'Үнемдеу ⚡');
    ayuSay(['class_empty'], null, 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simClassNormal() {
  resetSimTransient();
  try {
    STATE.classroom = { temp: 24.0, co2: 460, noise: 42, lux: 430, occupied: true, windowOpen: false, fanOn: false, ledOn: true };
    STATE.energy.pctSaved = 34;
    pushHist('co2', 460);
    pushHist('energy', 34);
    classFX.classStudents.forEach(s => { s.visible = true; });
    classFX.ledStripMat.emissiveIntensity = 1.15;
    classRoomLight.intensity = 0.52;
    classFX.pirLed.color.setHex(0x22c55e);
    if (classFX.pirDomeMat) classFX.pirDomeMat.emissiveIntensity = 0.18;
    if (classFX.bh1750DomeMat) classFX.bh1750DomeMat.emissiveIntensity = 0.35;
    if (classFX.mq135Led) classFX.mq135Led.color.setHex(0x3b1212);
    if (classFX.micLed) classFX.micLed.color.setHex(0x3f1212);
    classFX.setTrafficLight('green');
    classFX.airDots.forEach(d => { d.visible = false; });
    await windowTo(false);
    syncAllUI();
    setStatus('2 СЫНЫП · Қалыпты күй: 24°C · 460 ppm · Жасыл', 'ok');
    pyLog('[CLASS] Қалыпты күй: T=24.0°C, CO2=460 ppm, MIC=42 dB, LED=ON', 'ok');
    ayuSay(['class_normal'], null, 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

// Zone 3: Attendance Simulations
const ATTEND_PROFILES = {
  aruzhan: { name: 'Аружан', time: '08:02', method: 'RFID RC522', uid: 'A4:9F:12:0C', voice: ['attend_aruzhan', 'student_wish'], look: { top: 0xf5f7fa, bottom: 0x2563eb, girl: true, hairStyle: 'pony', backpack: 0x2f6fa6, card: true } },
  nurik: { name: 'Нұрик', time: '08:04', method: 'Face ID', uid: 'FACE-0.31', voice: ['greet_nurik', 'compliment_b1', 'student_wish'], look: { top: 0x2f5fd0, bottom: 0x1e293b, girl: false, hairStyle: 'short', backpack: 0x1e293b } },
  teacher: { name: 'Гүлнар апай', time: '08:05', method: 'Face ID', uid: 'FACE-0.28', voice: ['greet_teacher', 'teacher_wish'], look: { top: 0x8b3a62, bottom: 0x1f2937, girl: true, skirt: true, hairStyle: 'bun', glasses: true } },
  stranger: { name: 'Бейтаныс', time: '08:09', method: 'Базада жоқ', uid: 'DENIED', voice: ['ped_stranger', 'stranger_kind'], look: { top: 0x475569, bottom: 0x1e293b, hood: true, glasses: true } },
};

async function simAttendance(who) {
  resetSimTransient();
  try {
    const P = ATTEND_PROFILES[who] || ATTEND_PROFILES.aruzhan;
    const ok = who !== 'stranger';
    attendFX.demoStudent.visible = false;
    const person = V.makePerson(P.look);
    addVisitor(person);
    person.position.set(-5.35, 0.12, 16.5);
    await drive(person, [[-5.35, 0.12, 16.5], [-5.28, GY + 0.08, 10.5], [-5.14, GY + 0.08, 5.88]], { speed: 2.35, ease: 'lin', followGround: false });
    standStill(person);

    if (P.look.card) {
      // Smoothly turn & reach RFID card up to the RC522 reader screen!
      await tween(0.48, k => {
        person.rotation.y = Math.PI - 0.34 * k;
        V.poseCardReach(person, k);
      });
    } else {
      // Look naturally toward overhead Face ID camera!
      await tween(0.32, k => {
        person.userData.headGroup.rotation.x = -0.16 * k;
      });
    }

    attendFX.drawRfid('scan', 'ОҚУДА…');
    const det = boxFx(person.userData.head, 0xf3cf2f, `${P.method}…`);
    drawRobotScreen('scan', P.method);
    await wait(850);

    if (ok) {
      setFx(det, 0x22c55e, `${P.name} ✓`);
      attendFX.drawRfid('ok', P.name);
      drawRobotScreen('ok', P.name);
      STATE.attendance.lastName = P.name;
      STATE.attendance.lastTime = P.time;
      STATE.attendance.lastMethod = P.method;
      STATE.attendance.count = Math.min(STATE.attendance.total, STATE.attendance.count + (who === 'aruzhan' ? 0 : 1));
      pushHist('attend', STATE.attendance.count);
      syncAllUI();

      setStatus(`3 КЕЛУ · ${P.name} — ${P.time}, келді ✓ · Турникет ашық`, 'ok');
      pyLog(`[ATTEND] ${P.method} (${P.uid}) → ${P.name} — ${P.time}, келді · servo_turnstile(0)`, 'ok');
      addJournal('ATTEND', `${P.name} — ${P.time}, келді (${P.method})`, P.time);
      ayuSay(P.voice, null, 'ok');
      await wait(650);
      if (P.look.card) {
        await tween(0.38, k => {
          person.rotation.y = Math.PI - 0.34 * (1 - k);
          V.poseCardReach(person, 1 - k);
        });
      }
      await spinTurnstile();
      removeFx(det);
      await drive(person, [[-5.14, GY + 0.08, 5.88], [-5.55, GY + 0.08, 3.2], [-5.55, GY + 0.08, -2.5]], { speed: 2.3, ease: 'lin', followGround: false });
      removeVisitor(person);
    } else {
      setFx(det, 0xef4444, 'ТІРКЕЛМЕГЕН ✗');
      attendFX.drawRfid('deny', 'РҰҚСАТ ЖОҚ');
      drawRobotScreen('deny', 'Бейтаныс');
      setStatus('3 КЕЛУ · Бейтаныс адам → Турникет жабық!', 'deny');
      pyLog('[ATTEND] Face ID: dist=0.72 > 0.50 → Бейтаныс ✗ · турникет жабық', 'deny');
      addJournal('ATTEND', 'Бейтаныс адам анықталды → турникет жабық күйінде қалды');
      ayuSay(P.voice, null, 'deny');
      await wait(2800);
      removeFx(det);
      await drive(person, [[-5.14, GY + 0.08, 5.88], [-5.45, GY + 0.08, 11.2], [-5.45, 0.12, 17.5]], { speed: 2.4, ease: 'lin', followGround: false });
      removeVisitor(person);
    }
    attendFX.drawRfid('wait', 'RFID');
    attendFX.demoStudent.visible = true;
    drawRobotScreen('idle', 'SchoolMind');
    return true;
  } catch (e) { return failSafe(e); }
}

// Zone 4: Smart Canteen Simulations
async function simCanteenRush() {
  resetSimTransient();
  try {
    canteenFX.queueWalkers.forEach(w => { w.visible = true; });
    for (let step = 1; step <= 6; step++) {
      STATE.canteen.people += 1;
      STATE.canteen.waitMin = Math.max(1, Math.round(STATE.canteen.people * 0.55));
      canteenFX.irBeamMat.color.setHex(0xf3cf2f);
      if (canteenFX.irGateLeds) canteenFX.irGateLeds.forEach(l => l.material.color.setHex(0xfacc15));
      pushHist('canteen', STATE.canteen.waitMin);
      syncAllUI();
      await wait(240);
      canteenFX.irBeamMat.color.setHex(0xff3b30);
      if (canteenFX.irGateLeds) canteenFX.irGateLeds.forEach(l => l.material.color.setHex(0xef4444));
    }
    setStatus(`4 АСХАНА · Үзіліс: ${STATE.canteen.people} адам · Кезек ~${STATE.canteen.waitMin} минут`, 'warn');
    pyLog(`[CANTEEN] IR_IN +6 → ішінде=${STATE.canteen.people} · табло: «Кезек ~${STATE.canteen.waitMin} минут»`, 'warn');
    addJournal('CANTEEN', `Үзіліс басталды: +6 оқушы кірді → Кезек ~${STATE.canteen.waitMin} минут`);
    drawRobotScreen('warn', `Кезек ${STATE.canteen.waitMin}м`);
    ayuSay(['canteen_busy'], `Асханада үзіліс басталды. Қазір ішінде ${STATE.canteen.people} адам, кезек шамамен ${STATE.canteen.waitMin} минут.`, 'warn');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simCanteenPay() {
  resetSimTransient();
  try {
    canteenFX.rfidGlow.material.color.setHex(0x22c55e);
    if (canteenFX.posRc522Led) canteenFX.posRc522Led.material.color.setHex(0x22c55e);
    if (canteenFX.wallRc522Led) canteenFX.wallRc522Led.material.color.setHex(0x22c55e);
    canteenFX.drawPayPos(true);
    canteenFX.drawMenu(0);
    STATE.canteen.lastItem = 'Палау + салат (450₸)';
    syncAllUI();
    setStatus('4 АСХАНА · RFID төлем расталды: Палау + салат ✓', 'ok');
    pyLog('[CANTEEN] RFID RC522: Аружан · баланс -450₸ → төлем сәтті ✓', 'ok');
    addJournal('CANTEEN', 'RFID төлем: Аружан — Палау + салат (450₸) ✓');
    drawRobotScreen('ok', 'Ас болсын!');
    ayuSay(['canteen_pay'], null, 'ok');
    await wait(2800);
    canteenFX.rfidGlow.material.color.setHex(0x38bdf8);
    if (canteenFX.posRc522Led) canteenFX.posRc522Led.material.color.setHex(0x38bdf8);
    if (canteenFX.wallRc522Led) canteenFX.wallRc522Led.material.color.setHex(0x22c55e);
    canteenFX.drawPayPos(false);
    canteenFX.drawMenu(-1);
    return true;
  } catch (e) { return failSafe(e); }
}

async function simCanteenClear() {
  resetSimTransient();
  try {
    STATE.canteen.people = Math.max(4, STATE.canteen.people - 4);
    STATE.canteen.waitMin = Math.max(2, Math.round(STATE.canteen.people * 0.5));
    canteenFX.queueWalkers.forEach((w, i) => { w.visible = i < 2; });
    pushHist('canteen', STATE.canteen.waitMin);
    syncAllUI();
    setStatus(`4 АСХАНА · Кезек азайды: ${STATE.canteen.people} адам (~${STATE.canteen.waitMin} мин)`, 'ok');
    pyLog(`[CANTEEN] IR_OUT -4 → ішінде=${STATE.canteen.people} · Кезек ~${STATE.canteen.waitMin} минут`, 'ok');
    addJournal('CANTEEN', `Оқушылар тамақтанып шықты → Кезек ~${STATE.canteen.waitMin} минут`);
    ayuSay(['canteen_calm'], null, 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

// Zone 5: Smart Yard Simulations
async function simYardDry() {
  resetSimTransient();
  try {
    STATE.yard.rain = false;
    yardFX.rainDrops.forEach(r => { r.visible = false; });
    STATE.yard.soil = 22;
    STATE.yard.pumpOn = true;
    yardFX.soilLed.material.color.setHex(0xef4444);
    if (yardFX.pumpRelayLed) yardFX.pumpRelayLed.material.color.setHex(0x22c55e);
    yardFX.soilMat.color.setHex(0x7c5838);
    pushHist('soil', 22);
    syncAllUI();

    setStatus('5 АУЛА · Топырақ құрғады (22% < 30%) → Су сорғысы ҚОСУЛЫ!', 'warn');
    pyLog('[YARD] soil=22% < 30% & rain=0 → relay_pump=HIGH · суару басталды', 'warn');
    addJournal('YARD', 'Топырақ ылғалдығы 22% → 5V сорғы автоматты суаруды қосты');
    drawRobotScreen('warn', 'Суару 💧');
    ayuSay(['yard_dry'], null, 'warn');

    yardFX.sprayDrops.forEach(d => { d.visible = true; });
    await tween(4.2, k => {
      STATE.yard.soil = Math.round(lerp(22, 62, k));
      yardFX.waterMesh.scale.y = lerp(1.0, 0.62, k);
      yardFX.waterMesh.position.y = 0.315 + 0.525 * yardFX.waterMesh.scale.y;
      yardFX.soilMat.color.setHex(k > 0.5 ? 0x452d1a : 0x624329);
      if (Math.floor(k * 10) !== Math.floor((k - 0.02) * 10)) syncAllUI();
    }, ease.lin);

    STATE.yard.pumpOn = false;
    yardFX.sprayDrops.forEach(d => { d.visible = false; });
    yardFX.soilLed.material.color.setHex(0x22c55e);
    if (yardFX.pumpRelayLed) yardFX.pumpRelayLed.material.color.setHex(0x3f1212);
    pushHist('soil', 62);
    syncAllUI();
    pyLog('[YARD] soil=62% ≥ 60% → relay_pump=LOW · суару аяқталды ✓', 'ok');
    setStatus('5 АУЛА · Гүлзар суарылды (62%) · Сорғы өшірулі', 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

async function simYardRain() {
  resetSimTransient();
  try {
    STATE.yard.rain = true;
    STATE.yard.pumpOn = false;
    if (yardFX.pumpRelayLed) yardFX.pumpRelayLed.material.color.setHex(0x3f1212);
    if (yardFX.rainLed) yardFX.rainLed.material.color.setHex(0x38bdf8);
    yardFX.sprayDrops.forEach(d => { d.visible = false; });
    yardFX.rainDrops.forEach(r => { r.visible = true; });
    yardFX.soilMat.color.setHex(0x3a2515);
    STATE.yard.soil = Math.min(72, STATE.yard.soil + 14);
    pushHist('soil', STATE.yard.soil);
    syncAllUI();

    setStatus('5 АУЛА · Жаңбыр датчигі (YL-83) → Суару тоқтатылды!', 'ok');
    pyLog('[YARD] RAIN=1 (YL-83) → relay_pump=LOW · су үнемдеу режимі ✓', 'ok');
    addJournal('YARD', 'Жаңбыр жауды (YL-83) → автоматты суару тоқтатылды');
    drawRobotScreen('ok', 'Жаңбыр 🌧');
    ayuSay(['yard_rain'], null, 'ok');
    await wait(4600);
    STATE.yard.rain = false;
    if (yardFX.rainLed) yardFX.rainLed.material.color.setHex(0x22c55e);
    yardFX.rainDrops.forEach(r => { r.visible = false; });
    syncAllUI();
    return true;
  } catch (e) { return failSafe(e); }
}

async function simYardWeather() {
  resetSimTransient();
  try {
    STATE.yard.solarW = nightTarget > 0.5 ? 0.0 : 1.9;
    syncAllUI();
    setStatus(`5 АУЛА · Ауа райы: ${STATE.yard.tempOut.toFixed(0)}°C · Күн панелі ${STATE.yard.solarW.toFixed(1)} Вт`, 'ok');
    pyLog(`[YARD] DHT22_out=${STATE.yard.tempOut.toFixed(1)}°C · solar=${STATE.yard.solarW.toFixed(1)}W → AYU есебі`, 'ok');
    addJournal('YARD', `Аула ауа райы: ${STATE.yard.tempOut.toFixed(0)}°C · Күн панелі ${STATE.yard.solarW.toFixed(1)} Вт`);
    drawRobotScreen('ok', `${STATE.yard.tempOut.toFixed(0)}°C ☀️`);
    ayuSay(['yard_weather'], null, 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

/* =========================================================================
   PHASE 6: EYE-LEVEL GATE ENTRY, WALL-SAFE INDOOR ROUTER & 3 LAB DEMOS
   ========================================================================= */
let flyTok = 0;
let isFlying = false;
let insideMode = false;
let currentRoom = 'outside';

const EYE_Y = GY + 1.56; // 2.11 m natural human eye line on campus plinth
const INDOOR_ROOMS = {
  corridor: {
    doorZ: -5.65,
    cam: [2.20, EYE_Y, -5.58],
    target: [2.20, GY + 1.52, -9.85],
    label: 'ІШКІ ДӘЛІЗ',
    short: 'Дәліз',
  },
  robotics: {
    doorZ: -7.60,
    threshold: [-0.85, EYE_Y, -7.60],
    cam: [-1.15, EYE_Y, -5.95],
    target: [-3.45, GY + 1.18, -7.60],
    label: '101 · РОБОТОТЕХНИКА',
    short: '101 Робот',
  },
  computing: {
    doorZ: -6.10,
    threshold: [5.12, EYE_Y, -6.10],
    cam: [5.15, EYE_Y, -4.68],
    target: [8.25, GY + 1.32, -6.12],
    label: '102 · ИНФОРМАТИКА',
    short: '102 Python',
  },
  science: {
    doorZ: -9.45,
    threshold: [5.12, EYE_Y, -9.45],
    cam: [5.18, EYE_Y, -8.32],
    target: [8.35, GY + 1.18, -9.75],
    label: '103 · ЖАРАТЫЛЫСТАНУ',
    short: '103 Био',
  },
};

function setIndoorUIState(inside, roomKey = 'outside') {
  insideMode = inside;
  currentRoom = inside ? roomKey : 'outside';
  document.body.classList.toggle('inside-school', inside);

  const bar = $('#indoor-bar');
  if (bar) bar.hidden = !inside;
  const enterBtn = $('#t-enter-school');
  if (enterBtn) {
    enterBtn.setAttribute('aria-pressed', inside);
    enterBtn.textContent = inside ? '↩ Аулаға шығу' : '🚪 Ішке кіру';
  }
  $$('#indoor-bar [data-room]').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.room === roomKey);
  });
  const rmEl = $('#sim-room-name');
  if (rmEl) rmEl.textContent = inside && INDOOR_ROOMS[roomKey] ? INDOOR_ROOMS[roomKey].short : 'Аула';

  // Configure OrbitControls for tight indoor room look-around vs wide exterior campus orbit!
  if (inside) {
    controls.minDistance = 0.20;
    controls.maxDistance = 4.4;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.autoRotate = false;
  } else {
    controls.minDistance = 2.4;
    controls.maxDistance = 230;
    controls.maxPolarAngle = Math.PI * 0.482;
  }
}

function fly(pos, target, dur = 1.9, noLift = false) {
  const my = ++flyTok;
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...target);
  if (reduceMotion || dur <= 0.02) {
    isFlying = false;
    camera.position.copy(p1);
    controls.target.copy(t1);
    controls.update();
    return Promise.resolve();
  }
  isFlying = true;
  const lift = noLift ? 0 : Math.min(7.5, p0.distanceTo(p1) * 0.085);
  return tween(dur, k => {
    if (my !== flyTok) return;
    camera.position.lerpVectors(p0, p1, k);
    if (lift) camera.position.y += Math.sin(k * Math.PI) * lift;
    controls.target.lerpVectors(t0, t1, k);
    if (k >= 1) isFlying = false;
  }, ease.inout, true);
}

// Wall-safe eye-level spline flight (zero ceiling lift, smooth route-aligned gaze!)
function flyEyeRoute(waypoints, finalTarget, speed = 7.2, instant = false) {
  const my = ++flyTok;
  const finalCam = new THREE.Vector3(...waypoints[waypoints.length - 1]);
  const finalTgt = new THREE.Vector3(...finalTarget);
  if (reduceMotion || instant || waypoints.length < 2) {
    isFlying = false;
    camera.position.copy(finalCam);
    controls.target.copy(finalTgt);
    controls.update();
    return Promise.resolve();
  }
  const pts = waypoints.map(w => new THREE.Vector3(...w));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.35);
  const totalLen = Math.max(0.5, curve.getLength());
  const dur = clamp(totalLen / speed, 0.65, 2.65);
  const startTgt = controls.target.clone();
  const tang = new THREE.Vector3(), lookAhead = new THREE.Vector3();
  isFlying = true;
  return tween(dur, k => {
    if (my !== flyTok) return;
    curve.getPointAt(k, camera.position);
    curve.getTangentAt(Math.min(0.998, k + 0.02), tang);
    lookAhead.copy(camera.position).addScaledVector(tang, 2.4);
    lookAhead.y = lerp(EYE_Y - 0.06, finalTgt.y, k);
    // Blend from initial look -> natural route tangent -> final room hero target!
    if (k < 0.25) {
      controls.target.lerpVectors(startTgt, lookAhead, k / 0.25);
    } else {
      controls.target.lerpVectors(lookAhead, finalTgt, ease.inout((k - 0.25) / 0.75));
    }
    if (k >= 1) {
      controls.target.copy(finalTgt);
      isFlying = false;
    }
  }, ease.inout, true);
}

function getRoomFromPos(p) {
  if (p.z > -3.7 || p.y > GY + 4.0) return 'outside';
  if (p.x < 0.08) return 'robotics';
  if (p.x > 4.32) return p.z > -7.66 ? 'computing' : 'science';
  return 'corridor';
}

async function navigateIndoor(dest = 'corridor', opts = {}) {
  const spec = INDOOR_ROOMS[dest] || INDOOR_ROOMS.corridor;
  const instant = !!opts.instant || reduceMotion;

  // Ensure pink roll-up gate & glazed vestibule double doors open before/as visitor enters!
  if (shutterK < 0.92) {
    if (instant) setShutter(1);
    else await shutterTo(1, true);
  }
  INT.setVestibuleOpen(1);

  const curLoc = getRoomFromPos(camera.position);
  const wps = [[camera.position.x, camera.position.y, camera.position.z]];

  if (curLoc === 'outside') {
    // Approach straight down the central gate axis at believable eye height!
    if (camera.position.z > 9.0 || Math.abs(camera.position.x - 2.2) > 4.0 || camera.position.y > GY + 4.5) {
      wps.push([2.20, GY + 1.85, 6.20]);
    }
    wps.push([2.20, EYE_Y, -1.80]);
    wps.push([2.20, EYE_Y, -4.65]);
  } else if (curLoc !== 'corridor' && curLoc !== dest) {
    // Step cleanly out of current classroom through its open doorway into the corridor spine (X = 2.20)
    const fromSpec = INDOOR_ROOMS[curLoc];
    if (fromSpec && fromSpec.threshold) wps.push(fromSpec.threshold);
    wps.push([2.20, EYE_Y, fromSpec ? fromSpec.doorZ : -7.0]);
  }

  if (dest === 'corridor') {
    wps.push(spec.cam);
  } else if (curLoc !== dest) {
    wps.push([2.20, EYE_Y, spec.doorZ]);
    if (spec.threshold) wps.push(spec.threshold);
    wps.push(spec.cam);
  } else {
    wps.push(spec.cam);
  }

  setIndoorUIState(true, dest);
  selectZoneTab('interior', false);
  $('#sim-zone-badge').textContent = spec.label;
  setStatus(`ІШКІ МЕКТЕП · ${spec.label}`, 'ok');

  await flyEyeRoute(wps, spec.target, 7.6, instant);

  // Set tight indoor orbit anchor 1.35m ahead of eye so mouse/touch look pivots naturally inside the room!
  const dir = new THREE.Vector3().subVectors(new THREE.Vector3(...spec.target), camera.position).normalize();
  controls.target.copy(camera.position).addScaledVector(dir, 1.35);
  controls.update();

  if (!opts.silent) {
    pyLog(`[INTERIOR] Маршрут → ${spec.label} (көз деңгейі Y=${EYE_Y.toFixed(2)}м)`, 'ok');
  }
  return true;
}

async function exitIndoor(opts = {}) {
  const instant = !!opts.instant || reduceMotion;
  const curLoc = getRoomFromPos(camera.position);
  // Immediately update indoor UI & state so exit is instant and unmistakable!
  setIndoorUIState(false, 'outside');
  if (!instant && curLoc !== 'outside') {
    const wps = [[camera.position.x, camera.position.y, camera.position.z]];
    if (curLoc !== 'corridor' && INDOOR_ROOMS[curLoc]) {
      if (INDOOR_ROOMS[curLoc].threshold) wps.push(INDOOR_ROOMS[curLoc].threshold);
      wps.push([2.20, EYE_Y, INDOOR_ROOMS[curLoc].doorZ]);
    }
    wps.push([2.20, EYE_Y, -4.65]);
    wps.push([2.20, GY + 1.85, 3.80]);
    await flyEyeRoute(wps, [2.20, GY + 1.8, -4.0], 9.0, false);
  }
  INT.setVestibuleOpen(0.25);
  await fly([11, 21, 42], [1.5, 4.4, 0.8], instant ? 0 : 1.35);
  setStatus('SchoolMind · 5 аймақ онлайн · Аула көрінісі', 'ok');
  pyLog('[INTERIOR] Мектептен шығып, жалпы аула көрінісіне оралды ✓', 'dim');
  return true;
}

// Interactive Room 101 Demo: HC-SR04 Ultrasonic Sensor -> Arduino Mega -> 4-DOF Robot Arm Pick & Place!
async function simRoboticsDemo() {
  resetSimTransient();
  const R = INT.roboticsFX;
  try {
    if (currentRoom !== 'robotics') await navigateIndoor('robotics', { silent: true });
    // Frame sensor-to-actuator workbench clearly at eye level!
    await fly([-1.42, GY + 1.44, -6.18], [-3.38, GY + 0.96, -7.52], reduceMotion ? 0 : 0.75, true);
    const lookDir = new THREE.Vector3(-3.38 - (-1.42), (GY + 0.96) - (GY + 1.44), -7.52 - (-6.18)).normalize();
    controls.target.copy(camera.position).addScaledVector(lookDir, 1.35);

    R.demoActive = true;
    // Place payloadCube cleanly on the yellow HC-SR04 pickup pad at start of cycle
    R.mainBench.add(R.payloadCube);
    R.payloadCube.position.copy(R.padLocalPos);
    R.payloadCube.rotation.set(0, 0, 0);

    R.hcsrLed.material.color.setHex(0xfacc15);
    R.megaLed.material.color.setHex(0x22c55e);
    if ($('#sim-robo-state')) $('#sim-robo-state').textContent = 'Іске қосулы';
    setStatus('101 РОБОТОТЕХНИКА · HC-SR04 = 6.2 см → Робот-қол ұстауда…', 'warn');
    pyLog('[ROBO] HC-SR04=6.2 см → Arduino Mega PWM → 4-DOF робот-қол іске қосылды', 'warn');
    ayuSay(['student_wish'], VOICE_PHRASES.robo_demo.text, 'ok');

    const [y0, s0, e0, w0] = R.REST_POSE;
    const [yp, sp, ep, wp] = R.PICK_POSE;
    const [yt, st, et, wt] = R.PLACE_POSE;

    // 1. Swing over pickup pad & lower open gripper onto cube
    await tween(0.85, k => {
      R.setArmPose(lerp(y0, yp, k), lerp(s0, sp, k), lerp(e0, ep, k), lerp(w0, wp, k), 1.0);
    });
    // 2. Close parallel servo fingers around cube & reparent cube to gripper!
    await tween(0.28, k => {
      R.setArmPose(yp, sp, ep, wp, 1.0 - k * 0.92);
    });
    R.gripHoldPoint.add(R.payloadCube);
    R.payloadCube.position.set(0, 0.015, 0);
    R.hcsrLed.material.color.setHex(0x22c55e);

    // 3. Lift & rotate waist turret smoothly across workbench toward sorting tray
    await tween(1.05, k => {
      const arcLift = Math.sin(k * Math.PI) * 0.42;
      R.setArmPose(lerp(yp, yt, k), lerp(sp, st, k) - arcLift, lerp(ep, et, k), lerp(wp, wt, k) + arcLift * 0.6, 0.08);
    });

    // 4. Release cube cleanly into blue sorting tray!
    await tween(0.28, k => {
      R.setArmPose(yt, st, et, wt, 0.08 + k * 0.92);
    });
    R.mainBench.add(R.payloadCube);
    R.payloadCube.position.copy(R.trayLocalPos);
    R.payloadCube.rotation.set(0, yt, 0);

    // 5. Return smoothly to poised ready posture
    await tween(0.75, k => {
      R.setArmPose(lerp(yt, y0, k), lerp(st, s0, k), lerp(et, e0, k), lerp(wt, w0, k), 0.90);
    });

    R.demoActive = false;
    if ($('#sim-robo-state')) $('#sim-robo-state').textContent = 'Сұрыпталды ✓';
    setStatus('101 РОБОТОТЕХНИКА · Текше сұрыптау науасына жеткізілді ✓', 'ok');
    pyLog('[ROBO] servo_gripper(OPEN) → текше науаға салынды ✓', 'ok');
    addJournal('CLASS', '101 Робототехника: HC-SR04 (6.2 см) → 4-буынды робот-қол текшені сұрыптады');
    return true;
  } catch (e) {
    R.demoActive = false;
    return failSafe(e);
  }
}

// Interactive Room 102 Demo: Python YOLOv8 + Serial Telemetry across all 4 LCD Monitors & Wall Screen!
async function simComputingDemo() {
  resetSimTransient();
  const C = INT.computingFX;
  try {
    if (currentRoom !== 'computing') await navigateIndoor('computing', { silent: true });
    C.mode = 1;
    C.drawComputingScreens(1);
    setStatus('102 ИНФОРМАТИКА · Python YOLOv8 + CLIP іске қосылды…', 'warn');
    pyLog('[PYTHON] python3 schoolmind_hub.py --live → 4 жұмыс станциясы қосылды', 'warn');
    ayuSay(['teacher_wish'], VOICE_PHRASES.comp_demo.text, 'ok');
    await wait(1100);
    C.mode = 2;
    C.drawComputingScreens(2);
    setStatus('102 ИНФОРМАТИКА · 5 аймақ телеметриясы мониторларда синхрондалды ✓', 'ok');
    pyLog('[PYTHON] Serial 115200: CO2=460 ppm, P1/P2=OK, RFID=ONLINE ✓', 'ok');
    addJournal('CLASS', '102 Информатика: Python YOLOv8 + Serial мониторингі 4 экранда жаңартылды');
    return true;
  } catch (e) { return failSafe(e); }
}

// Interactive Room 103 Demo: Controllable LED Grow Light Spectrum & Botanical Lesson Feedback!
const PHYTO_MODES = [
  { key: 'phyto', label: 'Фито (660+450нм)', log: 'ФИТО-СПЕКТР 1180 лк → белсенді фотосинтез ↑' },
  { key: 'day', label: 'Күндізгі (4000K)', log: 'КҮНДІЗГІ СПЕКТР 760 лк → қалыпты өсу режимі' },
  { key: 'off', label: 'Өшірулі', log: 'ФИТОШАМ ӨШІРУЛІ (310 лк табиғи жарық) → қуат үнемдеу' },
];
let phytoIdx = 0;
async function simScienceDemo() {
  resetSimTransient();
  const S = INT.scienceFX;
  try {
    if (currentRoom !== 'science') await navigateIndoor('science', { silent: true });
    phytoIdx = (phytoIdx + 1) % PHYTO_MODES.length;
    const m = PHYTO_MODES[phytoIdx];
    S.growMode = m.key;
    S.setGrowLightState(m.key);
    if ($('#sim-phyto-state')) $('#sim-phyto-state').textContent = m.key === 'phyto' ? 'Фито' : (m.key === 'day' ? 'Күндізгі' : 'Өшірулі');
    setStatus(`103 ЖАРАТЫЛЫСТАНУ · Фитошам: ${m.label}`, 'ok');
    pyLog(`[SCIENCE] relay_grow_light → ${m.log}`, 'ok');
    addJournal('CLASS', `103 Жаратылыстану: Фитошам режимі — ${m.label}`);
    ayuSay(['day_wish'], VOICE_PHRASES.sci_demo.text, 'ok');
    return true;
  } catch (e) { return failSafe(e); }
}

const ZONE_VIEWS = {
  entrance:   { cam: [4.5, 11.5, 25.5], target: [2.2, 2.2, 6.2], label: '1 КІРЕБЕРІС' },
  class:      { cam: [-14.0, 6.2, 16.5], target: [-12.2, 2.6, 0.5], label: '2 СЫНЫП' },
  attendance: { cam: [-5.8, 6.0, 16.2], target: [-5.45, 2.3, 4.0], label: '3 КЕЛУДІ ТІРКЕУ' },
  canteen:    { cam: [-13.2, 10.6, 8.8], target: [-12.2, 7.6, -5.8], label: '4 АСХАНА' },
  yard:       { cam: [21.5, 9.6, 17.8], target: [14.6, 2.2, 4.2], label: '5 АУЛА' },
  interior:   { cam: [2.20, EYE_Y, -6.35], target: [2.20, GY + 1.48, -9.85], label: '6 ІШКІ КАБИНЕТТЕР' },
};

const TOUR_STEPS = [
  { zone: 'Жалпы көрініс', rotate: true, cam: [11, 21, 42], target: [1.5, 4.4, 0.8],
    title: 'Тірі қала ортасындағы SchoolMind мектебі',
    text: 'Бұл — SchoolMind физикалық макетінің 360° 3D нұсқасы. Көшелерде көліктер мен автобустар жүріп, оқушылар серуендеп жүр, ал ортасында 5 ақылды аймағы бар мектебіміз орналасқан.' },
  { zone: 'Басқару миы', cam: [-16.8, 15.8, 4.8], target: [-12.3, 11.6, -6.2],
    title: 'Arduino және бірыңғай жүйе',
    text: 'Шатырдағы мөлдір қорапта Arduino Uno платасы тұр — жасыл LED жыпылықтап, сымдары бүкіл ғимаратқа тарайды. Толық 5 аймақты іске қосу үшін пиндері көп Arduino Mega 2560 немесе ESP32 қолданылады.' },
  { zone: '1 Кіреберіс', tab: 'entrance', cam: [5.2, 10.8, 25.5], target: [2.4, 2.0, 6.2], action: 'car-ok',
    title: '1-аймақ: Ақылды кіреберіс және көлікжай',
    text: 'Веб-камера мен HC-SR04 келген көлікті таниды (CLIP: Toyota 91%). Тіркелген көлікке SG90 шлагбаумы ашылып, P1/P2 бос орнына бағытталады да, LED жасылдан қызылға ауысады.' },
  { zone: '1 Кіреберіс', tab: 'entrance', cam: [8.5, 9.2, 34.5], target: [1.5, 2.2, 22.0], action: 'bus',
    title: 'Мектеп автобусы және 10 көлік түрі',
    text: 'YOLOv8 мектеп автобусын, велосипедті және жеңіл көліктерді ажыратады. Автобус келгенде AYU оқушыларға абайлап түсуді ескертеді, ал велосипедшіге шлагбаум бірден ашылады.' },
  { zone: '2 Сынып', tab: 'class', cam: [-14.0, 6.2, 16.5], target: [-12.2, 2.6, 0.5], action: 'class-co2',
    title: '2-аймақ: Ақылды сынып — ауа және климат',
    text: 'Ашық бөлмеде DHT22, MQ-135, BH1750, PIR және микрофон орнатылған. CO₂ 1180 ppm-ге көтерілгенде SG90 серво терезені өзі ашып, желдеткіш таза ауа кіргізеді.' },
  { zone: '2 Сынып', tab: 'class', cam: [-11.5, 5.6, 13.8], target: [-11.0, 2.8, -5.0], action: 'class-noise',
    title: 'Тыныштық светофоры және энергия үнемдеу',
    text: 'Сыныпта шу көбейгенде микрофон деңгейді тіркеп, қабырғадағы светофор қызарады да AYU «Достар, сәл тыныштау» дейді. Ал бос сыныпта PIR датчигі жарықты өзі өшіреді.' },
  { zone: '3 Келуді тіркеу', tab: 'attendance', cam: [-5.8, 5.8, 16.0], target: [-5.45, 2.3, 4.0], action: 'attend-aruzhan',
    title: '3-аймақ: Сабаққа келуді автоматты тіркеу',
    text: 'Оқушы RFID картасын RC522 оқу құрылғысына тигізгенде немесе камера бетін танығанда турникет ашылады. Басқару панелінде «Аружан — 08:02, келді» деген жазу бірден тіркеледі.' },
  { zone: '4 Асхана', tab: 'canteen', cam: [-13.2, 10.6, 8.8], target: [-12.2, 7.6, -5.8], action: 'canteen-rush',
    title: '4-аймақ: Ақылды асхана және кезек таблосы',
    text: 'Екінші қабаттағы асханада қос ИҚ-датчик кірген оқушыларды санап, «Кезек ~4 минут» таблосын нақты уақытта жаңартады. RFID терминалы картамен жылдам төлем жасауға мүмкіндік береді.' },
  { zone: '5 Аула', tab: 'yard', cam: [21.5, 9.6, 17.8], target: [14.6, 2.2, 4.2], action: 'yard-dry',
    title: '5-аймақ: Ақылды аула — суару және эко-бақылау',
    text: 'Топырақ ылғалдығы 30%-дан төмендесе сорғы гүлзарды автоматты суарады, ал жаңбыр датчигі жауынды сезсе суаруды тоқтатады. Ауа райы үйшігі мен күн панелі ауланы жасыл әрі үнемді ұстайды.' },
  { zone: 'AYU роботы', cam: [-1.4, 4.0, 5.4], target: [-2.15, 2.0, -2.05], action: 'ayu',
    title: 'AYU роботы — қазақша сөйлейтін көмекші',
    text: 'Қақпа жанындағы AYU роботы барлық 5 аймақты біріктіреді. Ол оқушылар мен мұғалімдерді атымен қарсы алып, дайын қазақша нейрондық дауыспен маңызды хабарламаларды айтады.' },
  { zone: 'SchoolMind панелі', cam: [25.6, 8.4, 9.8], target: [22.6, 3.8, -2.0],
    title: 'SchoolMind басқару панелі және 3D стенд',
    text: 'Мектеп жанындағы ноутбук экраны барлық аймақтың нақты уақыттағы күйін көрсетеді: көлікжай, сынып, келу, асхана, аула және энергия үнемдеу. Жанында 3D электрондық құрылғылар стенді орналасқан.' },
  { zone: 'Түнгі режим · Қорытынды', night: true, rotate: true, cam: [-24, 22, 38], target: [2, 4.5, 0],
    title: 'Түнгі қала және жоба қорытындысы',
    text: 'Түнгі режимде қала шамдары, сары мектеп фонарлары мен терезелер жарқырайды. SchoolMind — оқушылардың өзі жасай алатын, уақытты, ауаны, электр қуаты мен суды үнемдейтін ақылды мектеп моделі.' },
];

const SIM_ACTIONS = {
  'car-ok': simCarRegistered,
  'car-no': simCarUnregistered,
  bus: simSchoolBus,
  bicycle: simBicycle,
  'gate-toggle': simGateToggle,
  'parking-reset': resetParkingBays,
  'class-co2': simClassCO2,
  'class-noise': simClassNoise,
  'class-empty': simClassEmpty,
  'class-normal': simClassNormal,
  'attend-aruzhan': () => simAttendance('aruzhan'),
  'attend-nurik': () => simAttendance('nurik'),
  'attend-teacher': () => simAttendance('teacher'),
  'attend-stranger': () => simAttendance('stranger'),
  'canteen-rush': simCanteenRush,
  'canteen-pay': simCanteenPay,
  'canteen-clear': simCanteenClear,
  'yard-dry': simYardDry,
  'yard-rain': simYardRain,
  'yard-weather': simYardWeather,
  'indoor-enter': () => { ayuSay(['day_wish'], VOICE_PHRASES.indoor_enter.text, 'ok'); return navigateIndoor('corridor'); },
  'room-robotics': () => navigateIndoor('robotics'),
  'room-computing': () => navigateIndoor('computing'),
  'room-science': () => navigateIndoor('science'),
  'robo-demo': simRoboticsDemo,
  'comp-demo': simComputingDemo,
  'sci-demo': simScienceDemo,
  'indoor-exit': () => exitIndoor(),
  ayu: () => { drawRobotScreen('ok', 'Сәлем! 👋'); ayuSay(['ayu_intro'], null, 'ok'); return Promise.resolve(true); },
};

function selectZoneTab(zoneKey, moveCam = false, instant = false) {
  $$('.ztab').forEach(b => b.setAttribute('aria-selected', b.dataset.ztab === zoneKey));
  $$('.zpane').forEach(p => { p.hidden = p.id !== 'pane-' + zoneKey; });
  const v = ZONE_VIEWS[zoneKey];
  if (v) {
    $('#sim-zone-badge').textContent = v.label;
    if (moveCam) {
      controls.autoRotate = false;
      if (zoneKey === 'interior') {
        navigateIndoor(insideMode && currentRoom !== 'outside' ? currentRoom : 'corridor', { instant });
      } else {
        if (insideMode) setIndoorUIState(false, 'outside');
        fly(v.cam, v.target, instant ? 0 : 1.5);
      }
    }
  }
}

$$('.ztab').forEach(btn => btn.addEventListener('click', () => {
  setAutoplay(false);
  selectZoneTab(btn.dataset.ztab, true);
}));

// Top HUD "🚪 Ішке кіру" / "↩ Аулаға шығу" button & Viewport Indoor Bar buttons!
if ($('#t-enter-school')) {
  $('#t-enter-school').addEventListener('click', () => {
    setAutoplay(false);
    if (insideMode) exitIndoor();
    else { ayuSay(['day_wish'], VOICE_PHRASES.indoor_enter.text, 'ok'); navigateIndoor('corridor'); }
  });
}
$$('#indoor-bar [data-room]').forEach(btn => {
  btn.addEventListener('click', () => {
    setAutoplay(false);
    navigateIndoor(btn.dataset.room);
  });
});
if ($('#ib-demo')) {
  $('#ib-demo').addEventListener('click', () => {
    setAutoplay(false);
    if (currentRoom === 'computing') simComputingDemo();
    else if (currentRoom === 'science') simScienceDemo();
    else simRoboticsDemo();
  });
}
if ($('#ib-exit')) {
  $('#ib-exit').addEventListener('click', () => {
    setAutoplay(false);
    exitIndoor();
  });
}

$$('[data-sim]').forEach(btn => btn.addEventListener('click', () => {
  setAutoplay(false);
  stepTok++;
  const k = btn.dataset.sim;
  const isIndoorAction = k.startsWith('indoor-') || k.startsWith('room-') || k === 'robo-demo' || k === 'comp-demo' || k === 'sci-demo';
  if (!isIndoorAction && insideMode) setIndoorUIState(false, 'outside');
  // Focus camera nicely for the active zone before running
  if (k === 'gate-toggle') selectZoneTab('entrance', false);
  else if (k.startsWith('car') || k === 'bicycle' || k === 'parking-reset') selectZoneTab('entrance', true);
  else if (k === 'bus') { selectZoneTab('entrance', false); fly([8.5, 9.2, 34.5], [1.5, 2.2, 22.0], 1.4); }
  else if (k.startsWith('class')) selectZoneTab('class', true);
  else if (k.startsWith('attend')) selectZoneTab('attendance', true);
  else if (k.startsWith('canteen')) selectZoneTab('canteen', true);
  else if (k.startsWith('yard')) selectZoneTab('yard', true);
  if (SIM_ACTIONS[k]) SIM_ACTIONS[k]();
}));

// Guided Tour Controller
let step = 0, autoplay = false, stepTok = 0;
const tcStep = $('#tc-step'), tcZone = $('#tc-zone'), tcTitle = $('#tc-title'), tcText = $('#tc-text'), tcBar = $('#tc-bar'), tcPlay = $('#tc-play');

async function goStep(i, opts = {}) {
  step = (i + TOUR_STEPS.length) % TOUR_STEPS.length;
  const s = TOUR_STEPS[step];
  const my = ++stepTok;
  tcStep.textContent = `${String(step + 1).padStart(2, '0')} / ${TOUR_STEPS.length}`;
  tcZone.textContent = s.zone;
  tcTitle.textContent = s.title;
  tcText.textContent = s.text;
  tcBar.style.width = `${((step + 1) / TOUR_STEPS.length) * 100}%`;

  if (s.tab) selectZoneTab(s.tab, false);
  if (insideMode) setIndoorUIState(false, 'outside');
  setNight(!!s.night, opts.instant);
  controls.autoRotate = !!s.rotate && !reduceMotion && !opts.instant;
  resetSimTransient();

  await fly(s.cam, s.target, opts.instant ? 0 : (opts.fromAuto ? 2.1 : 1.5));
  if (my !== stepTok) return;
  if (!opts.skipAction && s.action && SIM_ACTIONS[s.action]) {
    await SIM_ACTIONS[s.action]();
  }
  if (my !== stepTok || !autoplay) return;
  await new Promise(r => setTimeout(r, 4200));
  if (my === stepTok && autoplay) goStep(step + 1, { fromAuto: true });
}

function setAutoplay(on) {
  autoplay = on;
  tcPlay.textContent = on ? '⏸ Пауза' : '▶ Авто-тур';
  tcPlay.setAttribute('aria-pressed', on);
}

tcPlay.addEventListener('click', () => {
  if (autoplay) setAutoplay(false);
  else { setAutoplay(true); goStep(step === 0 ? 1 : step + 1, { fromAuto: true }); }
});
$('#tc-prev').addEventListener('click', () => { setAutoplay(false); goStep(step - 1); });
$('#tc-next').addEventListener('click', () => { setAutoplay(false); goStep(step + 1); });

['pointerdown', 'wheel'].forEach(ev => {
  canvas.addEventListener(ev, () => { flyTok++; controls.autoRotate = false; if (autoplay) setAutoplay(false); }, { passive: true });
});

/* ---------------- HUD Toggles (Night, Sound, Labels, Clean Mode) ---------------- */
let nightTarget = 0, nightK = 0;
const lampDay = new THREE.Color(0xdad8ce), lampNight = new THREE.Color(0xffd27a);

function applyNight(k) {
  scene.background.copy(DAY.bg).lerp(NIGHT.bg, k);
  scene.fog.color.copy(scene.background);
  scene.fog.near = lerp(245, 210, k);
  scene.fog.far = lerp(580, 520, k);
  hemi.intensity = lerp(DAY.hemi, NIGHT.hemi, k);
  hemi.color.copy(DAY.hemiSky).lerp(NIGHT.hemiSky, k);
  hemi.groundColor.copy(DAY.hemiGround).lerp(NIGHT.hemiGround, k);
  sun.intensity = lerp(DAY.sun, NIGHT.sun, k);
  fillLight.intensity = lerp(DAY.fill, NIGHT.fill, k);
  sun.color.copy(DAY.sunColor).lerp(NIGHT.sunColor, k);
  renderer.toneMappingExposure = lerp(1.04, 0.94, k);
  if (RC.setNightFactor) RC.setNightFactor(k);
  if (ARCH && ARCH.syncNight) ARCH.syncNight(k);
  if (INT && INT.syncNight) INT.syncNight(k);
  if (LAND && LAND.syncNight) LAND.syncNight(k);
  if (V && V.syncNightVehicles) V.syncNightVehicles(k);
  nightMats.forEach(m => { m.emissiveIntensity = k * 0.92; });
  V.envMats.forEach(m => { m.envMapIntensity = (m.userData.env || 1) * (1 - 0.78 * k); });
  M.winLit.emissiveIntensity = k * 1.25;
  M.lampGlass.emissiveIntensity = 0.14 + k * 1.95;
  lampHeadMat.color.copy(lampDay).lerp(lampNight, k);
  lampHeadMat.emissiveIntensity = 0.08 + k * 2.15;
  cityLampPoolMat.opacity = k * 0.44;
  warmLights.forEach((l, idx) => { l.intensity = k * (idx === 6 ? 1.65 : 1.45); });
  starMat.opacity = k * 0.92;
  STATE.yard.solarW = +(1.8 * (1 - k)).toFixed(1);
  if (RC.requestShadowRefresh) RC.requestShadowRefresh();
}

function setNight(on, instant = false) {
  nightTarget = on ? 1 : 0;
  $('#t-night').setAttribute('aria-pressed', on);
  $('#t-night').textContent = on ? '☀️ Күн' : '🌙 Түн';
  if (instant) { nightK = nightTarget; applyNight(nightK); }
  syncAllUI();
}
$('#t-night').addEventListener('click', () => setNight(nightTarget < 0.5));

$('#t-sound').addEventListener('click', e => {
  soundOn = !soundOn;
  e.currentTarget.setAttribute('aria-pressed', soundOn);
  e.currentTarget.textContent = soundOn ? '🔊 Дыбыс' : '🔇 Үнсіз';
  if (!soundOn) {
    window.SchoolMindStopQueuedVoice?.();
  }
});

function setLabels(on) {
  labelsOn = on;
  $('#t-labels').setAttribute('aria-pressed', on);
  Object.values(staticTags).forEach(el => { el.hidden = !on; });
}
$('#t-labels').addEventListener('click', () => setLabels(!labelsOn));

// Smart 6-Mode GPU-Benchmarked Auto-Adaptation Switcher (Авто / Ультра / Жоғары / Орташа / Жеңіл / Эко)
const MODE_ORDER = ['auto', 'ultra', 'high', 'medium', 'low', 'eco'];
const qualityBtn = $('#t-quality');
const perfModeTitle = $('#perf-mode-title');
const perfHwSub = $('#perf-hw-sub');
const perfModeBtns = $$('.pm-btn');

const GPU_CLASS_KK = {
  discrete: 'Дискретті күшті GPU',
  integrated: 'Кіріктірілген ноутбук GPU',
  constrained: 'Энергия үнемдеу / Жеңіл GPU',
};

function syncQualityUI() {
  const qs = RC.getQualityState();
  if (qualityBtn) {
    qualityBtn.textContent = qs.hudChipText;
    qualityBtn.setAttribute('aria-pressed', qs.mode !== 'auto');
  }
  perfModeBtns.forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.qmode === qs.mode);
  });
  if (perfModeTitle) {
    perfModeTitle.textContent = qs.mode === 'auto'
      ? `⚡ Ақылды авто-бейімделу: ${qs.effectiveLabel} режим (${qs.shadowDynamic ? 'динамикалық' : 'статикалық жылдам'} көлеңке)`
      : `⚙️ Қолмен бекітілген сапа: ${qs.modeLabel}`;
  }
  if (perfHwSub) {
    const calls = renderer.info && renderer.info.render ? renderer.info.render.calls : 0;
    const gpuStr = qs.bootGpuMs ? ` · Тест ${qs.bootGpuMs}ms` : '';
    perfHwSub.textContent = `${GPU_CLASS_KK[qs.gpuClass] || 'WebGL'}${gpuStr} · ~${qs.liveFps} FPS · DPR ${qs.effectiveDPR} · Көлеңке ${qs.shadowSize}px · ${calls} draw calls`;
  }
}

function applyTierScenery(cfg) {
  if (!insideMode) {
    const d = cfg.cityDetail;
    clouds.forEach((c, i) => {
      c.g.visible = d >= 0.85 ? true : (d >= 0.65 ? i % 2 === 0 : (d >= 0.30 ? i % 4 === 0 : false));
    });
    traffic.forEach((c, i) => {
      if (d >= 0.85) c.car.visible = true;
      else if (d >= 0.65) c.car.visible = Math.abs(c.lane) <= 50;
      else if (d >= 0.30) c.car.visible = Math.abs(c.lane) <= 30;
      else c.car.visible = Math.abs(c.lane) <= 30 && i % 2 === 0;
    });
    walkers.forEach((w, i) => {
      if (d >= 0.85) w.p.visible = true;
      else if (d >= 0.65) w.p.visible = Math.abs(w.lane) <= 32;
      else if (d >= 0.30) w.p.visible = Math.abs(w.lane) <= 22 && i < 4;
      else w.p.visible = i < 2;
    });
    athletes.forEach((a, i) => {
      a.p.visible = d >= 0.85 ? true : (d >= 0.65 ? i < 2 : false);
    });
  }
  syncQualityUI();
}

function selectQualityMode(modeKey) {
  const qs = RC.setQualityMode(modeKey, sun);
  applyTierScenery(RC.getTier());
  resize();
  pyLog(`[SMART-FPS] Режим: ${qs.modeLabel} → белсенді сапа: ${qs.effectiveLabel} (DPR=${qs.effectiveDPR}, Көлеңке=${qs.shadowSize}px)`, 'dim');
  return qs.effectiveTier;
}
const selectQualityTier = selectQualityMode;

RC.onTierChange(cfg => {
  applyTierScenery(cfg);
  resize();
});

if (qualityBtn) {
  qualityBtn.addEventListener('click', () => {
    const cur = RC.getQualityState().mode;
    const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
    selectQualityMode(next);
  });
}
perfModeBtns.forEach(btn => {
  btn.addEventListener('click', () => selectQualityMode(btn.dataset.qmode));
});

function setClean(on) {
  document.body.classList.toggle('clean-mode', on);
  $('#t-clean').setAttribute('aria-pressed', on);
  $('#exit-clean').hidden = !on;
  setTimeout(resize, 40);
}
$('#t-clean').addEventListener('click', () => setClean(!document.body.classList.contains('clean-mode')));
$('#exit-clean').addEventListener('click', () => {
  setClean(false);
  if (location.hash.includes('clean')) history.replaceState(null, '', '#stage');
});
window.addEventListener('keydown', e => {
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'Escape') {
    if (isFlying) {
      flyTok++;
      isFlying = false;
      pyLog('[CAM] Камера ауысуы тоқтатылды (Esc)', 'dim');
      return;
    }
    if (document.body.classList.contains('clean-mode')) {
      setClean(false);
      return;
    }
    if (insideMode) {
      exitIndoor();
    }
  } else if (insideMode && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
    e.preventDefault();
    const off = controls.target.clone().sub(camera.position);
    const yaw = e.key === 'ArrowLeft' ? 0.12 : (e.key === 'ArrowRight' ? -0.12 : 0);
    const pitch = e.key === 'ArrowUp' ? 0.08 : (e.key === 'ArrowDown' ? -0.08 : 0);
    if (yaw) off.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    if (pitch) off.y = clamp(off.y + pitch * off.length(), -0.65, 0.65);
    controls.target.copy(camera.position).add(off);
    controls.update();
  }
});

// URL Hash Screenshot Mode (#tour-1..#tour-12, #zone-*, #corridor, #robotics, #computing, #science, #dashboard, #night, #clean)
function handleHash(instant = false) {
  const raw = (location.hash || '').replace(/^#/, '').toLowerCase();
  if (!raw) return;
  const parts = raw.split('&');
  setClean(parts.includes('clean'));
  const main = parts.find(p => p !== 'clean') || '';

  if (/^tour-(\d+)$/.test(main)) {
    const idx = clamp(parseInt(RegExp.$1, 10) - 1, 0, TOUR_STEPS.length - 1);
    setAutoplay(false);
    goStep(idx, { instant, skipAction: instant });
  } else if (main === 'corridor' || main === 'robotics' || main === 'computing' || main === 'science') {
    setNight(false, instant);
    navigateIndoor(main, { instant, silent: instant });
  } else if (main === 'zone-entrance') {
    setNight(false, instant); selectZoneTab('entrance', true, instant);
  } else if (main === 'zone-class') {
    setNight(false, instant); selectZoneTab('class', true, instant);
  } else if (main === 'zone-attendance') {
    setNight(false, instant); selectZoneTab('attendance', true, instant);
  } else if (main === 'zone-canteen') {
    setNight(false, instant); selectZoneTab('canteen', true, instant);
  } else if (main === 'zone-yard') {
    setNight(false, instant); selectZoneTab('yard', true, instant);
  } else if (main === 'hardware') {
    setNight(false, instant);
    if (insideMode) setIndoorUIState(false, 'outside');
    fly([19.8, 5.45, 17.6], [22.6, 1.65, 8.5], instant ? 0 : 1.35);
  } else if (main === 'night') {
    setNight(true, instant);
    fly([12, 20, 42], [1.5, 4.4, 0.8], instant ? 0 : 1.4);
  } else if (main === 'verify') {
    setClean(false);
    setVerifyMode(true, instant);
  } else if (main === 'dashboard') {
    setClean(false);
    const el = $('#dashboard');
    if (el) el.scrollIntoView({ behavior: instant ? 'auto' : 'smooth' });
  } else if (parts.includes('clean') && !main) {
    fly([11, 20, 41], [1.5, 4.4, 0.8], instant ? 0 : 1.0);
  }
}
window.addEventListener('hashchange', () => handleHash(false));

/* =========================================================================
   24 HARDWARE DEVICES GALLERY, JOURNAL FILTERS & CODE VIEWER
   ========================================================================= */
const DEVICES_24 = [
  { img: '01_arduino_uno.svg', cat: 'core', pin: '14D / 6A', name: 'Arduino Uno R3', desc: '1-аймақ прототипінің контроллері: USB-B порты, ATmega328P чипі және ON/TX LED-терімен шатырдағы мөлдір қорапта орналасқан.' },
  { img: '02_arduino_mega.svg', cat: 'core', pin: '54D / 16A', name: 'Arduino Mega 2560', desc: 'Барлық 5 аймақтың 30+ датчигін және 101-робототехника зертханасындағы 4-буынды робот-қолды басқаратын кеңейтілген плата.' },
  { img: '03_esp32.svg', cat: 'core', pin: 'Wi-Fi · 30 GPIO', name: 'ESP32 Wi-Fi модулі', desc: 'RF экраны мен PCB антеннасы бар сымсыз IoT түйіні; деректерді Wi-Fi арқылы SchoolMind панеліне жібереді.' },
  { img: '04_webcam.svg', cat: 'entrance', pin: 'USB 1080p', name: 'USB Веб-камера', desc: 'Көп линзалы оптикасы мен AI индикаторы бар камера; YOLOv8 + CLIP арқылы көлік маркасын және бетті таниды.' },
  { img: '05_hcsr04.svg', cat: 'entrance', pin: 'TRIG/ECHO', name: 'HC-SR04 ультрадыбыс', desc: 'Қос T/R акустикалық торы бар датчик: кіреберіс, P1/P2 тұрақ орындары және 101-зертханада қашықтықты өлшейді.' },
  { img: '06_sg90_servo.svg', cat: 'entrance', pin: 'PWM D2–D4', name: 'SG90 микросерво', desc: 'Ақ рычагы (horn) мен тартқыш иіні арқылы шлагбаумды, сынып терезесін және келу турникетін 0°–90° бұрышқа бұрады.' },
  { img: '07_ws2812b.svg', cat: 'entrance', pin: 'DIN D36', name: 'WS2812B RGB LED', desc: 'P1 және P2 тұрақ орындарының күйін (жасыл — бос, қызыл — бос емес, көк — бағыт) нақты уақытта көрсетеді.' },
  { img: '08_lcd1602.svg', cat: 'entrance', pin: 'I2C 0x27', name: 'LED / LCD I2C табло', desc: 'Кіреберісте «БОС: 2», AYU үстінде «Қайырлы таң!» және асханада «Кезек ~4 минут» ақпаратын шығарады.' },
  { img: '09_dht22.svg', cat: 'class', pin: 'D30 / D34', name: 'DHT22 климат датчигі', desc: 'Желдеткіш саңылаулары бар AM2302 корпусында сынып пен аула температурасын және ылғалдылығын дәл өлшейді.' },
  { img: '10_mq135.svg', cat: 'class', pin: 'Analog A0', name: 'MQ-135 CO₂ датчигі', desc: 'Перфорацияланған болат торлы газ камерасы мен DOUT индикаторы арқылы CO₂ көбейгенде желдетуді қосады.' },
  { img: '11_bh1750.svg', cat: 'class', pin: 'I2C 0x23', name: 'BH1750 жарық датчигі', desc: 'Күңгірт оптикалық күмбезі арқылы сынып пен 103-зертханадағы жарықтықты (люкс) өлшеп, қуатты үнемдейді.' },
  { img: '12_pir_hcsr501.svg', cat: 'class', pin: 'Digital D31', name: 'PIR HC-SR501 қозғалыс', desc: 'Қырлы Френель күмбезі сыныпта адам бар-жоғын анықтайды; бөлме босаса жарықты автоматты сөндіреді.' },
  { img: '13_mic_ky037.svg', cat: 'class', pin: 'Analog A1', name: 'KY-037 шу микрофоны', desc: 'Электретті микрофон капсуласы мен көк потенциометрі арқылы шу шектен асса светофор мен AYU-ға белгі береді.' },
  { img: '14_noise_traffic_light.svg', cat: 'class', pin: 'D38–D40', name: 'Тыныштық светофоры', desc: 'Күнқағары бар үш түсті модуль сыныптағы тәртіпті көрсетеді: жасыл — тыныш, сары — орташа, қызыл — шу.' },
  { img: '15_classroom_led.svg', cat: 'class', pin: 'PWM D6', name: 'Ақылды LED жарық', desc: 'Сыныптағы аспалы шамдар мен 103-зертханадағы фитошамды басқарып, электр қуатын 34%–44% үнемдейді.' },
  { img: '16_fan_5v.svg', cat: 'class', pin: 'Relay D37', name: '5V желдеткіш', desc: 'CO₂ 1000 ppm-нен асқанда автоматты жалюзиді ашып, тереземен бірге сынып ауасын жылдам жаңартады.' },
  { img: '17_rc522_rfid.svg', cat: 'attendance', pin: 'SPI D50–53', name: 'RFID RC522 оқу құрылғысы', desc: 'Спиральді PCB антеннасы 13.56 МГц картаны 3 см-ден оқып, оқушының келуін және асхана төлемін тіркейді.' },
  { img: '18_rfid_card.svg', cat: 'attendance', pin: 'MIFARE 1K', name: 'RFID оқушы картасы', desc: 'Әр оқушыға жеке UID коды берілген электронды өткізу және асханада қолма-қолсыз төлем билеті.' },
  { img: '19_ir_counter.svg', cat: 'attendance', pin: 'D32, D33', name: 'ИҚ-датчик FC-51 (×2)', desc: 'Қос оптикалық ИҚ сәулесі асханаға кірген-шыққан оқушыларды санап, кезек уақытын лезде есептейді.' },
  { img: '20_soil_moisture.svg', cat: 'yard', pin: 'Analog A2', name: 'Топырақ ылғалдығы', desc: 'Алтын жалатылған YL-69 айыр электроды мен LM393 модулі ылғал 30%-дан төмен түссе суаруды қосады.' },
  { img: '21_rain_sensor.svg', cat: 'yard', pin: 'Analog A3', name: 'Жаңбыр датчигі YL-83', desc: 'Никель жолақты пластина жауын тамшысын сезіп, жаңбырлы күні сорғыны өшіріп суды үнемдейді.' },
  { img: '22_water_pump_relay.svg', cat: 'yard', pin: 'Relay D41', name: '5V су сорғысы + реле', desc: 'Қорғалған 5V реле мен ортадан тепкіш сорғы мөлдір резервуардан тамшылатып суару құбырына су айдайды.' },
  { img: '23_solar_panel.svg', cat: 'yard', pin: '6V · 2W', name: 'Күн батареясы', desc: 'Фотоэлектрлік панель мен контроллер аула датчиктерін күн энергиясымен қуаттандырып тұрады.' },
  { img: '24_ayu_speaker_power.svg', cat: 'core', pin: '5V 3A + Audio', name: 'AYU динамигі + 5V 3A', desc: 'Қабырғадағы акустикалық динамик қазақша дауысты шығарады, ал 5V 3A блогы серво мен сорғыны қоректендіреді.' },
];

function renderDevices(filter = 'all') {
  const grid = $('#devices-grid');
  const list = filter === 'all' ? DEVICES_24 : DEVICES_24.filter(d => d.cat === filter);
  grid.innerHTML = list.map((d, i) => `
    <article class="dev-card">
      <div class="dev-img"><img src="assets/devices/${d.img}" alt="${d.name}"></div>
      <div class="dev-body">
        <div class="dev-meta"><span>#${String(DEVICES_24.indexOf(d) + 1).padStart(2, '0')}</span><span>${d.pin}</span></div>
        <h3>${d.name}</h3>
        <p>${d.desc}</p>
      </div>
    </article>`).join('');
}
renderDevices('all');
$$('#dev-filters .fbtn').forEach(b => b.addEventListener('click', () => {
  $$('#dev-filters .fbtn').forEach(x => x.setAttribute('aria-pressed', x === b));
  renderDevices(b.dataset.df);
}));
$$('#journal-filters .fbtn').forEach(b => b.addEventListener('click', () => {
  $$('#journal-filters .fbtn').forEach(x => x.setAttribute('aria-pressed', x === b));
  journalFilter = b.dataset.jf;
  renderJournal();
}));

// Syntax-Highlighted Code Tabs
const CODE_FILES = [
  {
    name: 'schoolmind_hub.py', ver: 'SchoolMind',
    note: `<h3>schoolmind_hub.py · Бірыңғай Python миы</h3>
      <p>Барлық 5 аймақтың деректерін Serial (Arduino Mega) және USB камерадан (YOLOv8 + CLIP + Face ID) бірге өңдейтін негізгі бағдарлама.</p>
      <ul>
        <li><strong>1 Кіреберіс:</strong> тіркелген марка → <code>BARRIER:OPEN</code> + P1/P2.</li>
        <li><strong>2 Сынып:</strong> <code>CO2 &gt; 1000</code> → терезе ашу, <code>MIC &gt; 70</code> → светофор қызыл + AYU.</li>
        <li><strong>3 Келу · 4 Асхана · 5 Аула:</strong> RFID журналы, ИҚ кезегі және топырақ суару ережесі.</li>
      </ul>`,
    code: `"""SchoolMind — Мектептің ақылды миы (Python негізгі орталығы)"""
import json, time, serial
from ultralytics import YOLO

PORT = "COM3"
ser = serial.Serial(PORT, 115200, timeout=0.2)
model = YOLO("yolov8n.pt")

REGISTERED_BRANDS = {"Toyota", "Hyundai", "Kia", "Chevrolet"}
RFID_STUDENTS = {"A4:9F:12:0C": "Аружан", "B1:22:08:7E": "Нұрик"}

def send_cmd(cmd: str):
    ser.write((cmd + "\\n").encode("utf-8"))
    print(f"[TX → ARDUINO] {cmd}")

def ayu_speak(key: str, text: str):
    print(f"[AYU] 🔊 {text}  (voice/{key}.mp3)")

def process_telemetry(data: dict):
    # 2-аймақ: Сынып климаты және тыныштық
    if data["co2"] > 1000 or data["temp"] > 27.5:
        send_cmd("CLASS:WIN_OPEN")
        send_cmd("CLASS:FAN_ON")
        ayu_speak("class_co2", "Сыныпта CO2 көбейді, терезені аштым!")
    if data["noise"] > 70:
        send_cmd("CLASS:TL_RED")
        ayu_speak("class_noise", "Достар, сәл тыныштау!")
    if not data["pir"]:
        send_cmd("CLASS:LED_OFF")

    # 3-аймақ: Келуді тіркеу (RFID RC522)
    uid = data.get("rfid_uid")
    if uid in RFID_STUDENTS:
        name = RFID_STUDENTS[uid]
        send_cmd("ATTEND:TURNSTILE_OPEN")
        print(f"[ATTEND] {name} — {time.strftime('%H:%M')}, келді ✓")
        ayu_speak("attend_aruzhan", f"Қайырлы таң, {name}!")

    # 4-аймақ: Асхана кезегі
    wait_min = max(1, round(data["canteen_people"] * 0.5))
    send_cmd(f"CANTEEN:WAIT:{wait_min}")

    # 5-аймақ: Ақылды аула
    if data["soil"] < 30 and not data["rain"]:
        send_cmd("YARD:PUMP_ON")
        ayu_speak("yard_dry", "Топырақ құрғады, сорғыны қостым!")
    elif data["rain"]:
        send_cmd("YARD:PUMP_OFF")

while True:
    raw = ser.readline().decode(errors="ignore").strip()
    if raw.startswith("{"):
        process_telemetry(json.loads(raw))`
  },
  {
    name: 'schoolmind_mega.ino', ver: 'Mega 2560',
    note: `<h3>schoolmind_mega.ino · Arduino Mega 2560</h3>
      <p>Uno-ның 14 пині жетпегендіктен, барлық 5 аймақтың датчигі Mega 2560 (54D/16A) тақтасына қосылады.</p>
      <ul>
        <li>3× SG90 серво: шлагбаум (D2), терезе (D3), турникет (D4).</li>
        <li>JSON телеметрияны әр 500 мс сайын Python-ға жібереді.</li>
        <li>Командаларды Serial арқылы бірден орындайды.</li>
      </ul>`,
    code: `// SchoolMind — Arduino Mega 2560 (5 аймақтық толық бағдарлама)
#include <Servo.h>
#include <DHT.h>
#include <SPI.h>
#include <MFRC522.h>

#define PIN_BARRIER   2
#define PIN_WIN_SERVO 3
#define PIN_TURNSTILE 4
#define PIN_DHT_CLASS 30
#define PIN_PIR       31
#define PIN_FAN       37
#define PIN_TL_RED    38
#define PIN_TL_GRN    40
#define PIN_PUMP      41
#define PIN_MQ135     A0
#define PIN_MIC       A1
#define PIN_SOIL      A2
#define PIN_RAIN      A3

Servo sBarrier, sWindow, sTurnstile;
DHT dhtClass(PIN_DHT_CLASS, DHT22);
MFRC522 rfid(53, 49);

void setup() {
  Serial.begin(115200);
  SPI.begin(); rfid.PCD_Init(); dhtClass.begin();
  sBarrier.attach(PIN_BARRIER);     sBarrier.write(90);
  sWindow.attach(PIN_WIN_SERVO);    sWindow.write(90);
  sTurnstile.attach(PIN_TURNSTILE); sTurnstile.write(90);
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_FAN, OUTPUT); pinMode(PIN_PUMP, OUTPUT);
  pinMode(PIN_TL_RED, OUTPUT); pinMode(PIN_TL_GRN, OUTPUT);
}

void handleCmd(String cmd) {
  if (cmd == "BARRIER:OPEN")  sBarrier.write(0);
  if (cmd == "BARRIER:CLOSE") sBarrier.write(90);
  if (cmd == "CLASS:WIN_OPEN") { sWindow.write(0); digitalWrite(PIN_FAN, HIGH); }
  if (cmd == "CLASS:WIN_CLOSE"){ sWindow.write(90); digitalWrite(PIN_FAN, LOW); }
  if (cmd == "CLASS:TL_RED")   { digitalWrite(PIN_TL_RED, HIGH); digitalWrite(PIN_TL_GRN, LOW); }
  if (cmd == "YARD:PUMP_ON")   digitalWrite(PIN_PUMP, HIGH);
  if (cmd == "YARD:PUMP_OFF")  digitalWrite(PIN_PUMP, LOW);
}

void loop() {
  if (Serial.available()) handleCmd(Serial.readStringUntil('\\n'));
  int co2   = map(analogRead(PIN_MQ135), 0, 1023, 400, 1800);
  int noise = map(analogRead(PIN_MIC),   0, 1023, 35, 95);
  int soil  = map(analogRead(PIN_SOIL), 1023, 280, 0, 100);
  bool rain = analogRead(PIN_RAIN) < 500;
  float temp = dhtClass.readTemperature();
  Serial.print("{\\"temp\\":"); Serial.print(isnan(temp) ? 24.0 : temp);
  Serial.print(",\\"co2\\":");  Serial.print(co2);
  Serial.print(",\\"noise\\":");Serial.print(noise);
  Serial.print(",\\"pir\\":");  Serial.print(digitalRead(PIN_PIR));
  Serial.print(",\\"soil\\":"); Serial.print(constrain(soil, 0, 100));
  Serial.print(",\\"rain\\":"); Serial.print(rain ? "true" : "false");
  Serial.println(",\\"canteen_people\\":8}");
  delay(500);
}`
  },
  {
    name: 'smart_garage.py', ver: 'Қазіргі макет',
    note: `<h3>smart_garage.py · Қазіргі дайын прототип</h3>
      <p>Нақты Arduino Uno макетімізде қазір жұмыс істеп тұрған Python коды: YOLOv8 + CLIP марка тану + face_recognition + жас/жыныс + қазақша дауыс.</p>
      <ul>
        <li>Талдау бөлек ағында (<code>threading</code>) жүреді — бейне қатпайды.</li>
        <li>Марка соңғы 5 талдаудың көпшілігімен (<code>Counter</code>) расталады.</li>
        <li>Arduino қосылмаса автоматты демо режимінде жұмыс істейді.</li>
      </ul>`,
    code: `"""Қазіргі макеттің нақты коды: YOLOv8 + CLIP марка + Face ID + Arduino серво."""
from collections import Counter, deque
import cv2, face_recognition, time
from ultralytics import YOLO

GATE_OPEN, GATE_CLOSED = 0, 90

class Gate:
    def __init__(self, servo=None):
        self.servo = servo
        self.is_open = False
        self.last_signal = 0.0

    def signal(self, now):
        self.last_signal = now
        if not self.is_open:
            self.is_open = True
            if self.servo: self.servo.write(GATE_OPEN)
            print(f"[{time.strftime('%H:%M:%S')}] Қақпа АШЫЛДЫ (0°) — нысан расталды")

    def update(self, now, hold_seconds=5.0):
        if self.is_open and (now - self.last_signal >= hold_seconds):
            self.is_open = False
            if self.servo: self.servo.write(GATE_CLOSED)
            print(f"[{time.strftime('%H:%M:%S')}] Қақпа ЖАБЫЛДЫ (90°) — нысан кетті")

# 5 кадрлық дауыс беру — марка секірмеуі үшін
votes = deque(maxlen=5)
def stable_brand(detected_brand: str) -> str:
    votes.append(detected_brand)
    return Counter(votes).most_common(1)[0][0]`
  },
  {
    name: 'phrases.json', ver: 'AYU Дауыс',
    note: `<h3>assets/voice/phrases.json · Қазақша дауыс</h3>
      <p>AYU роботының барлық фразалары осы JSON форматында сақталады. Дайын MP3 файлы табылмаса, сайт автоматты түрде Web Speech API-ға өтеді.</p>`,
    code: `{
  "brand_ok": {
    "voice": "robot",
    "text": "Бұл көлік мектеп базасында тіркелген. Қош келдіңіз, шлагбаум ашылды!"
  },
  "class_co2": {
    "voice": "robot",
    "text": "Сыныпта көмірқышқыл газы көбейді. Терезені ашып, желдеткішті қостым!"
  },
  "class_noise": {
    "voice": "robot",
    "text": "Достар, сәл тыныштау! Шу деңгейі көтеріліп кетті."
  },
  "attend_aruzhan": {
    "voice": "robot",
    "text": "Қайырлы таң, Аружан! Келуіңіз электронды журналға тіркелді."
  },
  "yard_dry": {
    "voice": "robot",
    "text": "Гүлзар топырағы құрғап кетті. Суару сорғысын қостым!"
  }
}`
  },
];

function highlightCode(raw) {
  const esc = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.replace(/(&quot;[^&\n]*?&quot;|"[^"\n]*?"|'[^'\n]*?'|\/\/[^\n]*|#[^\n]*|\b(?:import|from|def|class|if|elif|else|while|for|in|return|True|False|None|void|int|bool|float|String|const|include|define)\b|\b\d+(?:\.\d+)?\b)/g, m => {
    if (m.startsWith('//') || m.startsWith('#')) return `<span class="tok-com">${m}</span>`;
    if (m.startsWith('"') || m.startsWith("'") || m.startsWith('&quot;')) return `<span class="tok-str">${m}</span>`;
    if (/^\d/.test(m)) return `<span class="tok-num">${m}</span>`;
    return `<span class="tok-kw">${m}</span>`;
  });
}

(() => {
  const tabs = $('#code-tabs'), pre = $('#code-pre'), note = $('#code-note'), copyBtn = $('#copy-code');
  let cur = 0;
  function show(i) {
    cur = i;
    [...tabs.children].forEach((b, j) => { b.setAttribute('aria-selected', j === i); });
    note.innerHTML = CODE_FILES[i].note;
    pre.innerHTML = highlightCode(CODE_FILES[i].code);
    pre.scrollTop = 0;
  }
  CODE_FILES.forEach((f, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab');
    b.innerHTML = `<span class="ver">${f.ver}</span> ${f.name}`;
    b.addEventListener('click', () => show(i));
    tabs.appendChild(b);
  });
  show(0);
  copyBtn.addEventListener('click', () => {
    const ok = () => { copyBtn.textContent = 'Көшірілді ✓'; setTimeout(() => { copyBtn.textContent = 'Көшіру'; }, 1500); };
    try { navigator.clipboard.writeText(CODE_FILES[cur].code).then(ok, ok); } catch (e) { ok(); }
  });
})();

/* =========================================================================
   MAIN 60 FPS ANIMATION LOOP (WITH INTERSECTION-OBSERVER VISIBILITY PAUSE)
   ========================================================================= */
const tmpV = new THREE.Vector3(), tmpBox = new THREE.Box3();
let vw = 1, vh = 1;
function placeHUD(el, v) {
  tmpV.copy(v).project(camera);
  if (tmpV.z > 1 || tmpV.x < -1.15 || tmpV.x > 1.15 || tmpV.y < -1.15 || tmpV.y > 1.15) {
    el.style.visibility = 'hidden'; return;
  }
  el.style.visibility = '';
  el.style.transform = `translate(${(((tmpV.x + 1) / 2) * vw).toFixed(1)}px, ${(((1 - tmpV.y) / 2) * vh).toFixed(1)}px) translate(-50%, -100%)`;
}

function resize() {
  const r = viewport.getBoundingClientRect();
  vw = Math.max(1, r.width); vh = Math.max(1, r.height);
  renderer.setSize(vw, vh, false);
  camera.aspect = vw / vh;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewport);
resize();

let stageVisible = true;
new IntersectionObserver(es => { stageVisible = es[0].isIntersecting; }, { threshold: 0.01 }).observe(viewport);

const clock = new THREE.Clock();
let secAccum = 0, uiPerfTimer = 0, lastInsideCull = null;

function updateContextCulling() {
  const tierCfg = RC.getTier();
  if (insideMode !== lastInsideCull) {
    lastInsideCull = insideMode;
    if (insideMode) {
      clouds.forEach(c => { c.g.visible = false; });
      athletes.forEach(a => { a.p.visible = false; });
      traffic.forEach(c => { c.car.visible = Math.abs(c.lane) <= 38; });
      walkers.forEach(w => { w.p.visible = Math.abs(w.lane) <= 26; });
      if (INT && INT.ig) INT.ig.visible = true;
      if (INT && INT.scienceFX) INT.scienceFX.sg.visible = true;
    } else {
      applyTierScenery(tierCfg);
    }
  }
  if (!insideMode && INT && INT.ig) {
    const dx = camera.position.x - 2.2, dz = camera.position.z + 4.0;
    const distSq = dx * dx + dz * dz;
    // On laptop tiers when shutter is closed and camera is >18m away, cull enclosed interior rooms (-400 draw calls!), restoring automatically on zoom-in or gate open!
    if (tierCfg.cityDetail < 0.85 && shutterK < 0.05 && distSq > 324) {
      INT.ig.visible = false;
    } else {
      INT.ig.visible = true;
      const farFront = dz > 8.0 && distSq > 676;
      INT.scienceFX.sg.visible = !farFront;
    }
  }
}

function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();
  const dt = Math.min(0.05, rawDt) * SIM_SPEED;
  if (!stageVisible) return;
  RC.stepFrameGovernor(rawDt);
  const t = clock.elapsedTime;
  const tierCfg = RC.getTier();
  const secInterval = 1 / (tierCfg.secondaryHz || 60);
  secAccum += Math.min(0.05, rawDt);
  const runSecondary = tierCfg.secondaryHz >= 55 || secAccum >= secInterval;
  const secDt = runSecondary ? (tierCfg.secondaryHz >= 55 ? dt : Math.min(0.1, secAccum) * SIM_SPEED) : 0;
  if (runSecondary && tierCfg.secondaryHz < 55) secAccum = 0;

  updateContextCulling();
  stepTweens(dt);

  // Smooth Day / Night transition
  if (Math.abs(nightK - nightTarget) > 0.001) {
    nightK += Math.sign(nightTarget - nightK) * Math.min(Math.abs(nightTarget - nightK), dt * 0.9);
    applyNight(nightK);
  }

  // Drifting clouds (skipped when indoors or prefers-reduced-motion)
  if (!insideMode && !reduceMotion && runSecondary) {
    clouds.forEach(c => {
      if (!c.g.visible) return;
      c.g.position.x += c.speed * secDt;
      if (c.g.position.x > 210) c.g.position.x = -210;
    });
  }

  // Living city traffic (cars + school buses + city buses — maintains inter-vehicle spacing & yields cleanly on Z = 25!)
  traffic.forEach((c, idx) => {
    if (!c.car.visible) return;
    let blocked = false;
    let maxStep = c.speed * dt;
    // Maintain safe following gap behind slower city traffic in the same lane
    for (let j = 0; j < traffic.length; j++) {
      if (j === idx) continue;
      const o = traffic[j];
      if (!o.car.visible || o.alongX !== c.alongX || o.dir !== c.dir || Math.abs(o.lane - c.lane) > 1.2) continue;
      const gap = (o.t - c.t) * c.dir;
      if (gap > 0 && gap < 11.5) maxStep = Math.min(maxStep, o.speed * dt * 0.92);
      if (gap > 0 && gap < 8.2) { blocked = true; break; }
    }
    if (!blocked && c.alongX && Math.abs(c.lane - 25) < 4.5) {
      for (const v of visitors) {
        if (!v.userData || !v.userData.wheels || Math.abs(v.position.z - c.lane) > 2.3) continue;
        const ahead = (v.position.x - c.t) * c.dir;
        if (ahead > -2.5 && ahead < 12.0) { blocked = true; break; }
      }
    }
    const step = blocked ? 0 : maxStep;
    const isSlowing = blocked || maxStep < c.speed * dt * 0.94;
    c.brakeHold = isSlowing ? 0.34 : Math.max(0, (c.brakeHold || 0) - dt);
    if (c.car.userData && c.car.userData.lights) {
      V.setVehicleLights(c.car, { brake: c.brakeHold > 0 });
    }
    c.t += step * c.dir;
    if (c.t > 235) c.t = -235;
    if (c.t < -235) c.t = 235;
    if (c.alongX) {
      c.car.position.set(c.t, 0.03, c.lane);
      c.car.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      c.car.position.set(c.lane, 0.03, c.t);
      c.car.rotation.y = c.dir > 0 ? 0 : Math.PI;
    }
    V.spinWheels(c.car, step);
  });

  // Living city citizens & students walking on sidewalks
  if (runSecondary) {
    walkers.forEach(w => {
      if (!w.p.visible) return;
      w.t += w.speed * secDt * w.dir;
      if (w.t > w.max) w.dir = -1;
      if (w.t < w.min) w.dir = 1;
      if (w.alongX) {
        w.p.position.set(w.t, 0.14, w.lane);
        w.p.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        w.p.position.set(w.lane, 0.14, w.t);
        w.p.rotation.y = w.dir > 0 ? 0 : Math.PI;
      }
      V.spinWheels(w.p, w.speed * secDt);
    });

    // Students jogging on the rear sports field
    if (!insideMode) {
      athletes.forEach(a => {
        if (!a.p.visible) return;
        a.phase += a.speed * secDt;
        const x = Math.cos(a.phase) * a.rx;
        const z = -28.5 + Math.sin(a.phase) * a.rz;
        const nx = -Math.sin(a.phase) * a.rx;
        const nz = Math.cos(a.phase) * a.rz;
        a.p.position.set(x, 0.04, z);
        a.p.rotation.y = Math.atan2(nx, nz);
        V.spinWheels(a.p, 3.2 * secDt);
      });
    }

    // Subdued, natural idle movement for classroom, canteen & yard characters (feet remain 100% locked!)
    if (!insideMode) {
      if (classFX.teacher && classFX.teacher.visible) {
        V.stepIdleCharacter(classFX.teacher, t, { gesture: true, gazeAmp: 0.22 });
      }
      classFX.classStudents.forEach(st => {
        if (st !== classFX.teacher && st.visible) V.stepIdleCharacter(st, t, { gazeAmp: 0.10 });
      });
      V.stepIdleCharacter(canteenFX.cook, t, { gesture: true, gazeAmp: 0.20 });
      V.stepIdleCharacter(yardFX.gardener, t, { gazeAmp: 0.24 });
      if (!reduceMotion) {
        if (ARCH && ARCH.stepArchitecture) ARCH.stepArchitecture(t);
        if (LAND && LAND.stepLandscape) LAND.stepLandscape(t);
      }
    }
    if (INT && INT.stepInterior && (insideMode || tierCfg.cityDetail >= 0.85)) {
      INT.stepInterior(t);
    }
  }

  // AYU Robot idle life (feet stay locked at GY while waist torsoPivot suspends gently!)
  robot.g.rotation.y += (robotYawTarget - robot.g.rotation.y) * Math.min(1, dt * 3.5);
  robot.arms[1].rotation.x += (robotArmTarget - robot.arms[1].rotation.x) * Math.min(1, dt * 4.5);
  robot.head.rotation.y = Math.sin(t * 0.75) * (robotMood === 'idle' ? 0.32 : 0.08);
  robot.g.position.y = GY;
  robot.torsoPivot.position.y = 0.44 + Math.sin(t * 2.1) * 0.015;
  robot.antMat.color.setHex(Math.sin(t * 4.5) > 0 ? 0xff3b30 : 0x5c110d);

  // Rooftop Arduino Uno green LED + TX Serial LED + Webcam LED + Hardware Stand Servo Horn
  roofArduinoLed.color.setHex(Math.sin(t * 5.2) > 0 ? 0x22c55e : 0x0a381d);
  if (ARCH.roofArduino && ARCH.roofArduino.userData.txLedMat) {
    ARCH.roofArduino.userData.txLedMat.color.setHex(Math.sin(t * 19.0) * Math.sin(t * 3.7) > 0.25 ? 0xf59e0b : 0x3b2106);
  }
  entranceFX.webLed.material.color.setHex(Math.sin(t * 3.8) > 0 ? 0x22c55e : 0x0d361c);
  attendFX.camLed.material.color.setHex(Math.sin(t * 4.2) > 0 ? 0x22c55e : 0x0d361c);
  if (exServoHorn) exServoHorn.rotation.y = Math.sin(t * 1.4) * 0.85;

  // Parking bay LEDs + Post HC-SR04 Status LEDs (green / red / blinking blue guide)
  entranceFX.bays.forEach(b => {
    const col = b.guided ? (Math.sin(t * 10) > 0 ? 0x3b82f6 : 0x0d2148) : b.occupied ? 0xef4444 : 0x22c55e;
    b.ledMat.color.setHex(col);
    if (b.hcsrLed) b.hcsrLed.color.setHex(col);
    b.padMat.color.setHex(b.guided ? 0x3b82f6 : b.occupied ? 0xef4444 : 0x22c55e);
    b.padMat.opacity = b.guided ? 0.32 + Math.sin(t * 6) * 0.14 : 0.22;
  });

  // Classroom ventilation fan, motorized vent louver blades & fresh air dots
  const ventTarget = (STATE.classroom.fanOn || STATE.classroom.windowOpen) ? -0.52 : 0.22;
  if (classFX.ventLouvers) {
    classFX.ventLouvers.forEach(lv => { lv.rotation.x += (ventTarget - lv.rotation.x) * Math.min(1, dt * 5); });
  }
  if (STATE.classroom.fanOn) {
    classFX.fanRotor.rotation.z += dt * 14;
    classFX.airDots.forEach((d, i) => {
      d.position.z += dt * 4.8;
      if (d.position.z > 2.5) d.position.z = -8.6;
      d.position.y = 3.7 + Math.sin(t * 4 + i) * 0.35;
    });
  } else {
    classFX.fanRotor.rotation.z += dt * 0.4;
  }

  // Yard animated water spray droplets from the 4 brass drip-manifold nozzles!
  if (STATE.yard.pumpOn) {
    yardFX.sprayDrops.forEach(d => {
      d.userData.phase = (d.userData.phase + dt * 1.45) % 1;
      const p = d.userData.phase;
      d.position.set(-1.10 + d.userData.vx * p, 0.96 - p * p * 0.52, d.userData.nz + d.userData.vz * p);
    });
  }

  // Yard animated rain streaks
  if (STATE.yard.rain) {
    yardFX.rainDrops.forEach(r => {
      r.position.y -= dt * 11;
      if (r.position.y < 0.5) r.position.y = 8.4;
    });
  }

  fx.forEach(f => f.helper.update());
  if (reduceMotion) controls.autoRotate = false;
  controls.update();
  RC.stepShadowCadence();
  renderer.render(scene, camera);

  uiPerfTimer += rawDt;
  if (uiPerfTimer > 0.6) {
    uiPerfTimer = 0;
    syncQualityUI();
  }

  // Project 3D HUD tags & speech bubble
  if (labelsOn && !document.body.classList.contains('clean-mode')) {
    Object.keys(staticTags).forEach(k => {
      if (anchors[k]) placeHUD(staticTags[k], anchors[k]);
    });
  }
  dynTags.forEach(d => {
    d.obj.updateMatrixWorld();
    tmpBox.setFromObject(d.obj);
    tmpV.set((tmpBox.min.x + tmpBox.max.x) / 2, tmpBox.max.y + d.offY, (tmpBox.min.z + tmpBox.max.z) / 2);
    placeHUD(d.el, tmpV.clone());
  });
  if (bubbleAnchor && !bubble.hidden) {
    const pos = bubbleAnchor === 'ayu' ? anchors.ayu.clone().add(new THREE.Vector3(0, 0.55, 0)) : bubbleAnchor;
    placeHUD(bubble, pos);
  }
}

/* ---------------- Phase 9 Scene-Graph Optimization, Boot & Public API ---------------- */
const sceneOptStats = RC.optimizeSceneGraph(scene, {
  interiorRoot: INT.ig,
  mergeContainers: [
    cityBldgsGroup,
    ARCH.bldgGroup,
    LAND.roadGroup,
    entranceFX.eg,
    yardFX.yg,
    canteenFX.cg,
    classFX.cg,
    attendFX.ag,
    laptopFX.lg,
    hardwareStand.ex,
    INT.ig,
    INT.roboticsFX.rg,
    INT.computingFX.cg,
    INT.scienceFX.sg,
    campus,
    scene,
  ],
  dynamicRoots: [
    ARCH.shutter.portalG,
    ...(ARCH.firCrownGroups || []).map(x => x.g),
    robot.g,
    canteenFX.cook,
    ...canteenFX.queueWalkers,
    ...canteenFX.irGateLeds,
    canteenFX.rfidGlow,
    classFX.winPivot,
    classFX.winServo && classFX.winServo.userData.hornPivot,
    classFX.rodJointA,
    classFX.rodJointB,
    classFX.winPushrod,
    classFX.fanRotor,
    ...classFX.ventLouvers,
    ...classFX.airDots,
    ...classFX.classStudents,
    classFX.teacher,
    attendFX.turnArms,
    attendFX.turnServo && attendFX.turnServo.userData.hornPivot,
    attendFX.demoStudent,
    attendFX.rfidScreen,
    entranceFX.barrierPivot,
    entranceFX.barrierServo && entranceFX.barrierServo.userData.hornPivot,
    entranceFX.carSilver,
    entranceFX.carRed,
    entranceFX.parkedBike,
    entranceFX.curbBus,
    ...entranceFX.bays.map(b => b.led),
    ...entranceFX.bays.map(b => b.pad),
    yardFX.wh,
    yardFX.sol,
    yardFX.plaque,
    yardFX.verifyYardPlaque,
    classFX.pirMod,
    classFX.dhtMod,
    classFX.mqMod,
    classFX.plaque,
    classFX.verifyClassPlaque,
    attendFX.rfidScreen,
    yardFX.gardener,
    yardFX.waterMesh,
    ...yardFX.sprayDrops,
    ...yardFX.rainDrops,
    ...(LAND.swayFoliage || []).map(s => s.g),
    exServoHorn,
    ...clouds.map(c => c.g),
    ...traffic.map(c => c.car),
    ...walkers.map(w => w.p),
    ...athletes.map(a => a.p),
    previewCar,
    ...(INT.vestibuleDoors || []),
    ...Object.values(INT.classroomDoors || {}),
    INT.roboticsFX.armBase,
    INT.roboticsFX.payloadCube,
    INT.roboticsFX.mentor,
    ...INT.roboticsFX.students,
    INT.computingFX.compTeacher,
    ...INT.computingFX.students,
    INT.scienceFX.sciTeacher,
    INT.scienceFX.sciStudent,
    ...INT.scienceFX.seedlingGroups,
  ],
  dynamicMaterials: [
    yardFX.soilMat,
    classFX.ledStripMat,
    classFX.pirDomeMat,
    classFX.bh1750DomeMat,
    canteenFX.irBeamMat,
    M.winLit,
    M.lampGlass,
    lampHeadMat,
  ],
});

renderJournal();
syncAllUI();
applyNight(0);
setLabels(false);

// Direct 3D click on the central pink roll-up shutter toggles it open/closed!
{
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downX = 0, downY = 0;
  canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; }, { passive: true });
  canvas.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(ARCH.shutter.portalG, true);
    if (hits.length) {
      setAutoplay(false);
      simGateToggle();
    }
  }, { passive: true });
}

/* ---------------- v11.6 Native Full-Stage «Тексеру · Live» Hardware Bridge ---------------- */
let verifyModeActive = false;

// Real 3D I2C 16x2 Green-Backlit LCD (0x27) mounted on Zone 3 RFID Kiosk in «Тексеру» mode
const liveLcdTex = canvasTex(512, 176, () => {});
const liveLcdMesh = (() => {
  const grp = new THREE.Group();
  grp.position.set(0.84, 1.40, 2.345);
  bvBox(0.76, 0.34, 0.045, M.black, 0, 0, -0.015, grp, 0.01, 1, false);
  const face = mesh(new THREE.PlaneGeometry(0.70, 0.27), basic(0xffffff, { map: liveLcdTex }), 0, 0, 0.012, grp, false);
  face.renderOrder = 5;
  grp.visible = false;
  attendFX.ag.add(grp);
  return grp;
})();

let lastLiveLcdKey = '';
function drawLiveLcd3D(line1, line2, granted, enabled = true) {
  const k = `${line1}|${line2}|${granted}|${enabled}`;
  if (k === lastLiveLcdKey) return;
  lastLiveLcdKey = k;
  const g = liveLcdTex.ctx2d, w = 512, h = 176;
  g.fillStyle = '#0f172a';
  g.fillRect(0, 0, w, h);
  if (!enabled) {
    liveLcdTex.needsUpdate = true;
    return;
  }
  g.fillStyle = granted === false ? '#fca5a5' : '#84cc16';
  g.fillRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#0f2906';
  g.font = '800 38px "JetBrains Mono", Consolas, monospace';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(String(line1 || 'SMART SCHOOL').slice(0, 16), 24, 58);
  g.fillText(String(line2 || 'System ready').slice(0, 16), 24, 118);
  liveLcdTex.needsUpdate = true;
}
drawLiveLcd3D('SMART SCHOOL', 'System ready', null);

function setVerifyMode(active, instant = false) {
  verifyModeActive = !!active;
  document.body.classList.toggle('verify-live-mode', verifyModeActive);
  setAutoplay(false);
  if (verifyModeActive && insideMode) {
    exitIndoor();
  }
  // In «Тексеру» mode, hide concept-only sensors/props (solar, weather shelter, CO2/DHT/PIR) so ONLY real Arduino Uno #1 & #2 devices remain!
  if (hardwareStand && hardwareStand.ex) hardwareStand.ex.visible = !verifyModeActive;
  if (laptopFX && laptopFX.lg) laptopFX.lg.visible = !verifyModeActive;
  if (yardFX) {
    if (yardFX.wh) yardFX.wh.visible = !verifyModeActive;
    if (yardFX.sol) yardFX.sol.visible = !verifyModeActive;
    if (yardFX.plaque) yardFX.plaque.visible = !verifyModeActive;
    if (yardFX.verifyYardPlaque) yardFX.verifyYardPlaque.visible = verifyModeActive;
  }
  if (classFX) {
    if (classFX.pirMod) classFX.pirMod.visible = !verifyModeActive;
    if (classFX.dhtMod) classFX.dhtMod.visible = !verifyModeActive;
    if (classFX.mqMod) classFX.mqMod.visible = !verifyModeActive;
    if (classFX.plaque) classFX.plaque.visible = !verifyModeActive;
    if (classFX.verifyClassPlaque) classFX.verifyClassPlaque.visible = verifyModeActive;
  }
  liveLcdMesh.visible = verifyModeActive;
  if (attendFX && attendFX.rfidScreen) attendFX.rfidScreen.visible = !verifyModeActive;

  const enterChip = $('#t-enter-school');
  if (enterChip) enterChip.hidden = verifyModeActive;
  const tourCard = $('#tour-card');
  if (tourCard) tourCard.hidden = verifyModeActive;
  const simDockPanel = $('#concept-sim-panel') || $('#dock .sim-panel:not(#verify-dock-panel)');
  if (simDockPanel) simDockPanel.hidden = verifyModeActive;
  const verifyDockPanel = $('#verify-dock-panel');
  if (verifyDockPanel) verifyDockPanel.hidden = !verifyModeActive;
  const verifyBottomCard = $('#verify-cockpit-card');
  if (verifyBottomCard) verifyBottomCard.hidden = !verifyModeActive;

  // Update top navbar active state
  $$('.nav a').forEach(a => {
    if (a.getAttribute('href') === '#verify') a.classList.toggle('is-active', verifyModeActive);
    if (a.getAttribute('href') === '#stage') a.classList.toggle('is-active', !verifyModeActive);
  });

  if (verifyModeActive) {
    fly([14, 23, 44], [1.5, 4.2, 0.5], instant ? 0 : 1.15);
    setStatus('🔬 ТЕКСЕРУ · Uno #1 (Smart School) + Uno #2 (Ақылды гараж) · 1:1 Режим', 'ok');
    pyLog('[VERIFY] «Тексеру · Live» режимі іске қосылды (тек нақты 2 Arduino платасының құрылғылары белсенді)', 'ok');
  } else {
    setStatus('SchoolMind · 5 аймақ онлайн · БОС: 2', 'ok');
  }
  if (RC.requestShadowRefresh) RC.requestShadowRefresh();
}

async function runLiveRfidWalk(studentName, uid, granted, roleCode = 'student', roleCount = 1) {
  sim.tok++;
  [...visitors].forEach(removeVisitor);
  clearFx();
  try {
    attendFX.demoStudent.visible = false;
    const isTeacher = roleCode === 'teacher';
    const isParent = roleCode === 'parent';
    const isGirl = isTeacher ? (roleCount % 2 === 1) : (roleCount % 2 === 0);
    const topPalette = !granted
      ? 0x64748b
      : isTeacher
        ? (isGirl ? 0x7c3aed : 0x0f766e)
        : isParent
          ? (isGirl ? 0xe11d48 : 0xd97706)
          : (isGirl ? 0xec4899 : 0x2563eb);

    const person = V.makePerson({
      top: topPalette,
      bottom: 0x1e293b,
      girl: isGirl,
      skirt: isGirl && !isParent,
      hairStyle: isGirl ? 'pony' : 'parted',
      backpack: (granted && !isTeacher && !isParent) ? 0x2f6fa6 : false,
      card: true,
      scale: (isTeacher || isParent) ? 1.0 : 0.91,
    });
    addVisitor(person);
    person.position.set(-5.35, 0.12, 15.2);
    await drive(person, [[-5.35, 0.12, 15.2], [-5.28, GY + 0.08, 10.2], [-5.14, GY + 0.08, 5.88]], { speed: 3.1, ease: 'lin', followGround: false });
    V.standStill(person);

    await tween(0.38, k => {
      person.rotation.y = Math.PI - 0.34 * k;
      V.poseCardReach(person, k);
    });

    const roleTag = isTeacher ? `Мұғалім #${roleCount}` : (isParent ? `Ата-ана #${roleCount}` : `Оқушы #${roleCount}`);
    const det = boxFx(person.userData.head || person, granted ? 0x22c55e : 0xef4444, granted ? `${roleTag} · ${uid} ✓` : `БӨГДЕ: ${uid} ✗`);
    attendFX.kioskRc522Led.color.setHex(granted ? 0x22c55e : 0xef4444);
    drawRobotScreen(granted ? 'ok' : 'deny', granted ? roleTag : 'ӨТУГЕ БОЛМАЙДЫ');

    if (granted) {
      setStatus(`🔬 UNO #1 RFID · ${roleTag} мектепке кірді (${uid}) ✓`, 'ok');
      await wait(420);
      await tween(0.28, k => {
        person.rotation.y = Math.PI - 0.34 * (1 - k);
        V.poseCardReach(person, 1 - k);
      });
      await spinTurnstile();
      removeFx(det);
      await drive(person, [[-5.14, GY + 0.08, 5.88], [-5.55, GY + 0.08, 3.0], [-5.55, GY + 0.08, -2.4]], { speed: 2.7, ease: 'lin', followGround: false });
      removeVisitor(person);
    } else {
      setStatus(`🔬 UNO #1 RFID · Бөгде карта (${uid}) → Кіруге тыйым салынды!`, 'deny');
      await wait(2000);
      removeFx(det);
      await drive(person, [[-5.14, GY + 0.08, 5.88], [-5.45, GY + 0.08, 11.2], [-5.45, 0.12, 16.5]], { speed: 2.7, ease: 'lin', followGround: false });
      removeVisitor(person);
    }
    attendFX.demoStudent.visible = true;
    return true;
  } catch (e) {
    attendFX.demoStudent.visible = true;
    return failSafe(e);
  }
}

let _prevHwServoOpen = null;
let _prevHwGarageOpen = null;
let _prevHwWhiteLed = null;
let _prevHwRedLed = null;
let _prevHwRelay = null;

function applyLiveHardwareState(data) {
  if (!data) return;
  const s = data.school || {};
  const g = data.garage || {};

  const stage = data.presentationStage;
  const queue = data.cafeteria_queue;
  STATE.canteen.schoolNotice = queue?.school_notice || '';
  const live = name => !stage || stage === name;
  const cardReaderOn = live('rfid') && (s.work_enabled !== false);
  drawLiveLcd3D(s.lcd_line1, s.lcd_line2, s.access_granted, cardReaderOn);

  if (!verifyModeActive) return;

  // 2) Board #1 Parking Barrier Servo (D2: 0° / 90°) & HC-SR04 (D8/D9)
  const wantBarrierOpen = live('distance') && Number(s.servo || 0) >= 45;
  if (_prevHwServoOpen !== wantBarrierOpen) {
    _prevHwServoOpen = wantBarrierOpen;
    barrierTo(wantBarrierOpen).catch(() => {});
  }
  if (entranceFX.entHcsrLed) {
    entranceFX.entHcsrLed.color.setHex(!live('distance') ? 0x163323 : s.parking_near ? 0xfacc15 : 0x22c55e);
  }

  // 3) Board #1 Classroom LDR (A0 > 500 -> White LED D7) & Sound (D3 == 0 -> Red D5 / Green D6)
  const whiteOn = live('light') && !!s.white_led;
  if (_prevHwWhiteLed !== whiteOn) {
    _prevHwWhiteLed = whiteOn;
    STATE.classroom.ledOn = whiteOn;
    classFX.ledStripMat.emissiveIntensity = whiteOn ? 1.38 : 0.05;
    classRoomLight.intensity = whiteOn ? 0.72 : 0.0;
  }

  const redOn = live('sound') && !!s.red_led;
  const soundSignal = !live('sound') || s.work_enabled === false ? 'off' : redOn ? 'red' : 'green';
  if (_prevHwRedLed !== soundSignal) {
    _prevHwRedLed = soundSignal;
    classFX.setTrafficLight(soundSignal);
    if (classFX.micLed) classFX.micLed.color.setHex(redOn ? 0xff3b30 : soundSignal === 'off' ? 0x163323 : 0x22c55e);
    STATE.classroom.noise = redOn ? 84 : 38;
  }

  // 4) Board #1 Garden Soil Moisture (A1) + 5V Irrigation Relay (D4)
  if (live('soil') && s.moisture !== null && s.moisture !== undefined) {
    const mPct = clamp(Number(s.moisture), 0, 100);
    STATE.yard.soil = mPct;
    yardFX.soilMat.color.setHex(mPct < 50 ? 0x7c5838 : 0x3f2917);
    yardFX.soilLed.material.color.setHex(mPct < 50 ? 0xef4444 : 0x22c55e);
  } else if (!live('soil')) {
    yardFX.soilLed.material.color.setHex(0x29312a);
  }
  const relayOn = live('soil') && !!s.relay;
  if (_prevHwRelay !== relayOn) {
    _prevHwRelay = relayOn;
    STATE.yard.pumpOn = relayOn;
    yardFX.sprayDrops.forEach(d => { d.visible = relayOn; });
    if (yardFX.pumpRelayLed) yardFX.pumpRelayLed.material.color.setHex(relayOn ? 0x22c55e : 0x3f1212);
  }

  // 5) Board #1 Cafeteria Camera Queue Counter
  if (stage || s.cafeteria_camera_on || typeof s.cafeteria_people === 'number') {
    const cameraPeople = queue?.running ? queue.queue_people : s.cafeteria_people;
    const ppl = live('camera') ? clamp(Number(cameraPeople || 0), 0, 30) : 0;
    STATE.canteen.people = ppl;
    STATE.canteen.waitMin = queue?.running && queue.fresh
      ? (queue.waiting ? Math.ceil((queue.remaining_seconds || 0) / 60) + (queue.waiting - 1) * (queue.turn_seconds / 60) : 0)
      : Math.max(0, Math.round(ppl * 0.55));
    canteenFX.drawQueue(STATE.canteen.waitMin, ppl);
    canteenFX.queueWalkers.forEach((w, idx) => {
      w.visible = idx < Math.min(canteenFX.queueWalkers.length, ppl);
    });
  }

  if (stage === 'qr' && data.classroom) {
    STATE.attendance.count = data.classroom.present_count;
    STATE.attendance.total = data.classroom.total_students;
  }

  // 6) Board #2 Smart Garage Gate Servo (Pin D3: 0° = OPEN, 90° = CLOSED) & Free Spots Board
  const garageOpen = !!g.gate_open;
  if (_prevHwGarageOpen !== garageOpen) {
    _prevHwGarageOpen = garageOpen;
    shutterTo(garageOpen ? 1 : 0, true).catch(() => {});
  }
  if (typeof g.free_spots === 'number') {
    entranceFX.drawFreeBoard(g.free_spots, g.guided_spot ? `→ ${g.guided_spot}` : '');
  }
  if (Array.isArray(g.spots) && entranceFX.bays.length >= 2) {
    [0, 1].forEach(bi => {
      const sp = g.spots[bi];
      const bay = entranceFX.bays[bi];
      if (!sp || !bay) return;
      const col = sp.guided ? 0x3b82f6 : (sp.occupied ? 0xef4444 : 0x22c55e);
      bay.ledMat.color.setHex(col);
      if (bay.padMat) bay.padMat.color.setHex(col);
    });
  }
}

function focusVerifyZone(zoneName) {
  const presets = {
    overview: [[14, 23, 44], [1.5, 4.2, 0.5]],
    parking: [[8.4, 7.6, 25.5], [2.2, 1.4, 10.5]],
    rfid: [[-2.2, 4.6, 12.8], [-4.8, 1.8, 4.8]],
    classroom: [[-13.5, 5.8, 13.5], [-12.3, 2.8, -2.0]],
    garden: [[22.5, 8.2, 17.5], [14.6, 1.4, 4.5]],
    cafeteria: [[-13.5, 11.2, 11.8], [-12.3, 7.6, -4.5]],
    garage: [[2.2, 5.2, 15.6], [2.2, 2.5, -2.5]],
  };
  const p = presets[zoneName] || presets.overview;
  fly(p[0], p[1], 1.15);
}

window.SchoolMind = {
  webglAvailable: true,
  goStep,
  fly,
  selectZoneTab,
  runSim: k => (SIM_ACTIONS[k] ? SIM_ACTIONS[k]() : Promise.resolve(false)),
  setNight,
  setLabels,
  setClean,
  setVerifyMode,
  isVerifyMode: () => verifyModeActive,
  applyLiveHardwareState,
  runLiveRfidWalk,
  focusVerifyZone,
  pyLog,
  setStatus,
  showBubble,
  drawRobotScreen,
  resetParkingBays,
  setShutter: (open, instant = false) => {
    if (instant) { setShutter(typeof open === 'number' ? open : (open ? 1 : 0)); return Promise.resolve(); }
    return shutterTo(open, true);
  },
  setQualityTier: selectQualityTier,
  setQualityMode: selectQualityMode,
  getQualityState: RC.getQualityState,
  getOptimizationStats: RC.getOptimizationStats,
  handleHash,
  state: STATE,
  tourCount: TOUR_STEPS.length,
  anchors: RC.NAMED_ANCHORS,
  RC,
  HW,
  ARCH,
  INT,
  LAND,
  V,
  hardwareStand,
  navigateIndoor,
  exitIndoor,
  isInside: () => insideMode,
  currentRoom: () => currentRoom,
  isFlying: () => isFlying,
  robot,
  classFX,
  canteenFX,
  attendFX,
  yardFX,
  traffic,
  walkers,
  getPreviewCar: () => previewCar,
  getGroundY: LAND.getGroundY,
  snapVehicleToTerrain,
  allRoadMeshes: [...cityRoadMeshes, ...LAND.roadMeshes],
  _ctx: { renderer, scene, camera, controls, sun, hemi, fillLight },
};

if (location.hash) {
  handleHash(true);
} else {
  goStep(0, { instant: true, skipAction: true });
}

// Pre-compile all shaders & run real 3-frame GPU speed benchmark BEFORE hiding #loading -> ZERO runtime freeze!
const bootHw = RC.runBootGpuBenchmark(scene, camera, sun);
applyTierScenery(RC.getTier());
if (verifyModeActive) {
  if (hardwareStand && hardwareStand.ex) hardwareStand.ex.visible = false;
  if (laptopFX && laptopFX.lg) laptopFX.lg.visible = false;
}
pyLog('[SYSTEM] SchoolMind 3D прототипі іске қосылды · 5 аймақ онлайн', 'ok');
pyLog(`[SMART-FPS] ${RC.getQualityState().hudChipText} (GPU тест: ${bootHw.bootGpuMs}ms) · Біріктірілді: ${sceneOptStats.mergedSourceMeshes}→${sceneOptStats.mergedBatchesCreated} меш`, 'dim');
loadingEl.hidden = true;

frame();
})();
