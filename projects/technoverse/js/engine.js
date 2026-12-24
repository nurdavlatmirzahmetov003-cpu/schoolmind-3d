/* =====================================================================
   ТЕХНОВЕРС — ЯДРО ЖӘНЕ ҚОЗҒАЛТҚЫШ (engine.js)
   Күйді сақтау, Web Audio дыбыстары, Бөлшектер/Салют, Модальдар, Экономика
   ===================================================================== */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const sleep = ms => new Promise(res => setTimeout(res, ms));
const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function kzDate(ts) {
  const d = new Date(ts || Date.now());
  return `${d.getDate()} ${KZ_MONTHS[d.getMonth()]} ${d.getFullYear()} ж.`;
}
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function hashSeed(str) {
  let h = 2166136261;
  for (const ch of str) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Нақты фотосурет компоненті (assets/img/)
function photoBox(key, cls = '', extra = '') {
  const p = PHOTOS[key] || { src: key + '.jpg', em: '🖥️', name: key };
  return `<div class="ph ${cls}" ${extra}><img src="assets/img/${esc(p.src)}" alt="${esc(p.name)}" loading="lazy" onerror="this.parentElement.classList.add('noimg')"><span class="ph-em">${p.em || '🖼️'}</span></div>`;
}

/* ---------- LOCALSTORAGE ҚАУІПСІЗ САҚТАУ ---------- */
const MEM_STORE = {};
const DB = {
  get(k, def) {
    try {
      const v = localStorage.getItem(k);
      if (v != null) return JSON.parse(v);
    } catch (e) {}
    return k in MEM_STORE ? MEM_STORE[k] : def;
  },
  set(k, v) {
    MEM_STORE[k] = v;
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
};

/* ---------- WEB AUDIO API СИНТЕЗАТОРЫ + ФОНДЫҚ ӘУЕН ---------- */
const AUDIO = { on: true, bgm: false, ctx: null, bgmTimer: null };
function getAC() {
  try {
    if (!AUDIO.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AUDIO.ctx = new C();
    }
    if (AUDIO.ctx.state === 'suspended') AUDIO.ctx.resume();
    return AUDIO.ctx;
  } catch (e) {
    return null;
  }
}
function playTone(freq, dur = 0.14, type = 'triangle', vol = 0.12, delay = 0, slideTo = null) {
  if (!AUDIO.on) return;
  const ac = getAC();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}
function playNoise(dur = 0.25, vol = 0.14, delay = 0) {
  if (!AUDIO.on) return;
  const ac = getAC();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  const flt = ac.createBiquadFilter();
  const g = ac.createGain();
  src.buffer = buf;
  flt.type = 'lowpass';
  flt.frequency.value = 1400;
  g.gain.value = vol;
  src.connect(flt);
  flt.connect(g);
  g.connect(ac.destination);
  src.start(t);
}
const sfx = {
  click: () => playTone(620, 0.05, 'sine', 0.06),
  tick: () => playTone(980, 0.03, 'square', 0.03),
  good: () => [523, 659, 784, 1047].forEach((f, i) => playTone(f, 0.16, 'triangle', 0.12, i * 0.055)),
  bad: () => {
    playTone(240, 0.22, 'sawtooth', 0.09, 0, 120);
    playTone(170, 0.25, 'square', 0.06, 0.08, 95);
  },
  coin: () => {
    playTone(988, 0.08, 'square', 0.07);
    playTone(1319, 0.18, 'square', 0.08, 0.07);
  },
  chest: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => playTone(f, 0.2, 'triangle', 0.12, i * 0.07)),
  unlock: () => {
    playTone(440, 0.09, 'triangle', 0.09);
    playTone(880, 0.2, 'triangle', 0.11, 0.09);
  },
  laser: () => playTone(1400, 0.26, 'sawtooth', 0.08, 0, 160),
  boom: () => {
    playNoise(0.45, 0.22);
    playTone(95, 0.4, 'sine', 0.2, 0, 38);
  },
  pop: () => playTone(520, 0.09, 'sine', 0.09, 0, 1100),
  level: () => [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => playTone(f, 0.22, 'triangle', 0.13, i * 0.09)),
  win: () => [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => playTone(f, 0.24, 'triangle', 0.13, i * 0.11)),
  lose: () => [392, 349, 311, 261].forEach((f, i) => playTone(f, 0.28, 'sawtooth', 0.07, i * 0.16))
};

function toggleBGM() {
  AUDIO.bgm = !AUDIO.bgm;
  if (AUDIO.bgmTimer) {
    clearInterval(AUDIO.bgmTimer);
    AUDIO.bgmTimer = null;
  }
  if (AUDIO.bgm) {
    const notes = [262, 330, 392, 523, 392, 330, 294, 349, 440, 587, 440, 349];
    let idx = 0;
    AUDIO.bgmTimer = setInterval(() => {
      if (AUDIO.on && AUDIO.bgm) {
        playTone(notes[idx % notes.length], 0.22, 'sine', 0.025);
        idx++;
      }
    }, 280);
  }
  return AUDIO.bgm;
}

/* ---------- 2D CANVAS БӨЛШЕКТЕР МЕН САЛЮТ ---------- */
const FX = { c: null, ctx: null, list: [], running: false };
function initFX() {
  FX.c = $('#fxCanvas');
  if (!FX.c) return;
  FX.ctx = FX.c.getContext('2d');
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    FX.c.width = window.innerWidth * dpr;
    FX.c.height = window.innerHeight * dpr;
    FX.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);
}
function burst(x, y, opts = {}) {
  if (!FX.ctx) return;
  let count = opts.n || 36;
  if (REDUCED_MOTION) count = Math.ceil(count / 4);
  const cols = opts.colors || ['#ff6b2c', '#ffb800', '#12b886', '#1c92ff', '#7950f2', '#f03e9d'];
  const speed = opts.speed || 7;
  const life = opts.life || 65;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.85);
    FX.list.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - speed * 0.3,
      g: opts.g ?? 0.18,
      life, max: life,
      c: cols[i % cols.length],
      s: (opts.size || 8) * (0.6 + Math.random() * 0.7),
      r: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3,
      circle: Math.random() < 0.45
    });
  }
  if (!FX.running) {
    FX.running = true;
    requestAnimationFrame(fxLoop);
  }
}
function fxLoop() {
  const ctx = FX.ctx;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  FX.list = FX.list.filter(p => p.life > 0);
  for (const p of FX.list) {
    p.life--;
    p.vy += p.g;
    p.vx *= 0.985;
    p.x += p.vx;
    p.y += p.vy;
    p.r += p.vr;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.c;
    if (p.circle) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillRect(-p.s / 2, -p.s / 3, p.s, (p.s * 2) / 3);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  if (FX.list.length) requestAnimationFrame(fxLoop);
  else {
    FX.running = false;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}
function burstEl(el, opts) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, opts);
}
function confettiRain() {
  for (let i = 0; i < 7; i++) {
    setTimeout(() => burst(window.innerWidth * (0.1 + Math.random() * 0.8), 10, { n: 34, speed: 5, g: 0.12, life: 110 }), i * 110);
  }
}
function fireworks(ms = 2400) {
  const end = performance.now() + ms;
  const step = () => {
    burst(window.innerWidth * (0.15 + Math.random() * 0.7), window.innerHeight * (0.14 + Math.random() * 0.35), { n: 55, speed: 6.5, g: 0.08, life: 85 });
    if (performance.now() < end) setTimeout(step, REDUCED_MOTION ? 900 : 360);
  };
  step();
}
function floatText(el, txt, color = '#ff6b2c') {
  const d = document.createElement('div');
  d.className = 'float-xp';
  d.style.color = color;
  d.textContent = txt;
  let x = window.innerWidth / 2, y = 90;
  if (el) {
    const r = el.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = Math.max(40, r.top);
  }
  d.style.left = x + 'px';
  d.style.top = y + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1000);
}
function toast(em, title, sub = '') {
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span style="font-size:1.7rem">${em}</span><div><div>${esc(title)}</div>${sub ? `<small class="muted" style="font-weight:700">${esc(sub)}</small>` : ''}</div>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

/* ---------- МОДАЛЬДАР ---------- */
function openModal(id, html, opts = {}) {
  closeModal(id);
  const closable = opts.closable !== false;
  const wrap = document.createElement('div');
  wrap.className = 'modal-back';
  wrap.id = 'mod-' + id;
  wrap.innerHTML = `<div class="modal-sheet ${opts.sm ? 'sm' : ''}" role="dialog" aria-modal="true">${closable ? '<button class="modal-x" data-close aria-label="Жабу">✕</button>' : ''}${html}</div>`;
  if (closable) {
    wrap.addEventListener('click', e => {
      if (e.target === wrap || e.target.closest('[data-close]')) {
        sfx.click();
        closeModal(id);
        if (opts.onClose) opts.onClose();
      }
    });
  }
  $('#modals').appendChild(wrap);
  return $('.modal-sheet', wrap);
}
function closeModal(id) {
  const m = $('#mod-' + id);
  if (m) m.remove();
}
function confirmModal(question, onYes) {
  const sh = openModal('confirm', `<h3 style="font-size:1.35rem;margin-bottom:12px">${esc(question)}</h3>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px">
      <button class="btn ghost" data-close>Болдырмау</button>
      <button class="btn red" id="cfYes">Иә, растаймын</button>
    </div>`, { sm: true });
  $('#cfYes', sh).onclick = () => {
    closeModal('confirm');
    onYes();
  };
}

/* ---------- ОЙЫНШЫ ПРОФИЛІ ЖӘНЕ ЭКОНОМИКА ---------- */
let P = null;
let TEACH_ON = true;
let LEVEL_UP_QUEUE = [];

function createProfile(data = {}) {
  return Object.assign({
    id: 'tv_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: 'Оқушы',
    cls: '7А',
    pin: '0000',
    char: 'bip',
    acc: null,
    theme: 'light',
    xp: 0,
    coins: 120,
    gems: 8,
    coupons: 1,
    streak: 0,
    done: {},         // 'w1-L1': true, 'w1-chest': true ...
    gates: { w1: true }, // ашылған арал қақпалары
    stars: {},        // 'w1-L1': 3
    certs: {},        // 'w1': {date, stars}
    chars: ['bip', 'chip', 'rama'],
    accs: [],
    themes: ['light'],
    toys: [],
    cards: { c1: 1, c5: 1 },
    clues: [],
    bits: [],
    ach: {},
    inv: { magnifier: 2, hourglass: 1, shield: 1, snack: 2 },
    boost: {},
    cap: 25,
    pet: { name: 'Битик', xp: 40, food: 80, last: Date.now() },
    login: { days: 0, lastDay: '', claimed: [] },
    passClaimed: [],
    daily: { day: '', list: [] },
    gachaPity: 0,
    caseClosed: false,
    demo: false,
    stats: {
      correct: 0, wrong: 0, bestStreak: 0, levels: 0, perfect: 0,
      chests: 0, trapsOk: 0, wheel: 0, coinsEarned: 120, bought: 0,
      blitz: 0, blitzBest: 0, photoOk: 0, photoOkTotal: 0,
      builds: 0, buildsTotal: 0, raceWins: 0, arcade100: 0, arcadeBest: 0,
      duels: 0, feed: 0
    }
  }, data);
}

function getProfiles() {
  return DB.get('tv_profiles', []);
}
function saveP() {
  if (!P) return;
  if (P.demo) {
    DB.set('tv_demo', P);
    return;
  }
  const list = getProfiles();
  const idx = list.findIndex(x => x.id === P.id);
  if (idx >= 0) list[idx] = P;
  else list.push(P);
  DB.set('tv_profiles', list);
}

function lvlIdx(xp = P ? P.xp : 0) {
  let l = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].xp) l = i;
  }
  return l;
}
function currentChar() {
  return CHARACTERS.find(c => c.id === (P ? P.char : 'bip')) || CHARACTERS[0];
}
function xpMult() {
  if (!P) return 1;
  let m = P.char === 'chip' || P.char === 'retro' ? 1.1 : 1;
  if (petStage(P) >= 2) m += 0.05;
  return m;
}
function coinMult() {
  if (!P) return 1;
  let m = P.char === 'neuro' ? 1.2 : P.char === 'retro' ? 1.1 : 1;
  if (petStage(P) >= 1) m += 0.05;
  return m;
}
function extraLives() {
  if (!P) return 0;
  return P.char === 'rama' || P.char === 'retro' ? 1 : 0;
}
function extraSeconds() {
  if (!P) return 0;
  return P.char === 'kesh' ? 10 : 0;
}
function shopDiscount() {
  if (!P) return 0;
  return P.char === 'pixel' ? 0.15 : 0;
}
function totalStars() {
  if (!P) return 0;
  return Object.values(P.stars).reduce((a, b) => a + b, 0);
}
function totalKeys() {
  if (!P) return 0;
  let k = 0;
  for (const st of Object.values(P.stars)) {
    if (st >= 3) k += 2;
    else if (st >= 1) k += 1;
  }
  return k;
}
function worldStars(wid) {
  if (!P) return 0;
  return ['L1', 'L2', 'L3', 'L4'].reduce((s, l) => s + (P.stars[`${wid}-${l}`] || 0), 0);
}
// Әр аралдың қақпасы және оны ашуға керек кілт саны
const ISLAND_GATES = {
  w1: { name: 'Бастапқы айлақ қақпасы', keys: 0, terrain: '🏔️ Кремний шыңы аралы' },
  w2: { name: 'Жүйелік шина қақпасы', keys: 3, terrain: '🏝️ Коралл мұхит аралы' },
  w3: { name: 'Мұхит шлюзі қақпасы', keys: 6, terrain: '🌴 Тропикалық джунгли аралы' },
  w4: { name: 'USB-Портал қақпасы', keys: 9, terrain: '🏰 Аспан цитаделі аралы' },
  w5: { name: 'Ядро қақпасы', keys: 12, terrain: '🏮 Шығыс базары аралы' },
  w6: { name: 'Лицензия қақпасы', keys: 15, terrain: '🛡️ Мұзды қорған аралы' },
  boss: { name: 'Брандмауэр бас қақпасы', keys: 18, terrain: '🌋 Глюк вулканы аралы' },
  retro: { name: '8-бит уақыт қақпасы', keys: 0, bits: 8, terrain: '🕹️ Құпия пиксель аралы' }
};

function isGateOpen(wid) {
  if (!P) return wid === 'w1';
  if (P.demo || wid === 'w1') return true;
  if (P.gates && P.gates[wid]) return true;
  return false;
}
function canUnlockGate(wid) {
  if (!P) return false;
  if (isGateOpen(wid)) return true;
  const g = ISLAND_GATES[wid];
  if (!g) return false;
  if (wid === 'retro') return P.bits.length >= 8;
  const idx = WORLDS.findIndex(w => w.id === wid);
  const prevGuard = idx > 0 ? !!P.done[`${WORLDS[idx - 1].id}-L4`] : false;
  return totalKeys() >= g.keys || prevGuard;
}
function isWorldUnlocked(idx) {
  if (!P) return idx === 0;
  const w = WORLDS[idx];
  return isGateOpen(w.id);
}
function isFinalUnlocked() {
  if (!P) return false;
  return isGateOpen('boss');
}
function isSecretUnlocked() {
  if (!P) return false;
  return isGateOpen('retro');
}

function addXP(raw, el) {
  if (!P) return 0;
  const n = Math.round(raw * xpMult());
  const before = lvlIdx(P.xp);
  P.xp += n;
  P.pet.xp = (P.pet.xp || 0) + Math.ceil(n * 0.35);
  const after = lvlIdx(P.xp);
  if (after > before) {
    for (let l = before + 1; l <= after; l++) LEVEL_UP_QUEUE.push(l);
  }
  floatText(el, `+${n} XP`, '#7950f2');
  saveP();
  checkAchievements();
  if (typeof updateHUD === 'function') updateHUD();
  return n;
}
function addCoins(raw, el) {
  if (!P) return 0;
  const n = Math.round(raw * coinMult());
  P.coins += n;
  P.stats.coinsEarned = (P.stats.coinsEarned || 0) + Math.max(0, n);
  if (n > 0) floatText(el, `+${n} 🪙`, '#f59f00');
  saveP();
  checkAchievements();
  if (typeof updateHUD === 'function') updateHUD();
  return n;
}
function addGems(n, el) {
  if (!P) return;
  P.gems = (P.gems || 0) + n;
  if (n > 0) floatText(el, `+${n} 💎`, '#1c92ff');
  saveP();
  if (typeof updateHUD === 'function') updateHUD();
}

function ensureDailyQuests() {
  if (!P) return;
  const td = todayKey();
  if (P.daily && P.daily.day === td && P.daily.list && P.daily.list.length) return;
  const seed = hashSeed(td + P.id);
  const sorted = [...DAILY_QUESTS].sort((a, b) => ((hashSeed(a.id + seed) % 97) - (hashSeed(b.id + seed) % 97)));
  P.daily = {
    day: td,
    list: sorted.slice(0, 3).map(q => ({ id: q.id, prog: 0, claimed: false }))
  };
  // Күнделікті кіру күнтізбесі
  if (P.login.lastDay !== td) {
    P.login.lastDay = td;
    P.login.days = Math.min(7, (P.login.days || 0) + 1);
  }
  saveP();
}

function bumpStat(statKey, delta = 1) {
  if (!P) return;
  P.stats[statKey] = (P.stats[statKey] || 0) + delta;
  if (P.daily && P.daily.list) {
    for (const dq of P.daily.list) {
      const meta = DAILY_QUESTS.find(x => x.id === dq.id);
      if (meta && meta.stat === statKey && dq.prog < meta.goal) {
        dq.prog = Math.min(meta.goal, dq.prog + delta);
        if (dq.prog >= meta.goal) toast('📜', 'Күнделікті квест орындалды!', meta.t);
      }
    }
  }
  checkAchievements();
  saveP();
}

function checkAchievements() {
  if (!P) return;
  for (const a of ACHIEVEMENTS) {
    if (!P.ach[a.id] && a.test(P.stats, P)) {
      P.ach[a.id] = Date.now();
      sfx.level();
      toast(`🏅 ${a.em}`, `Жетістік: ${a.t}`, a.d);
    }
  }
}

function flushLevelUps() {
  if (!LEVEL_UP_QUEUE.length) return;
  const l = LEVEL_UP_QUEUE.shift();
  const info = LEVELS[l];
  sfx.level();
  fireworks(2600);
  confettiRain();
  const sh = openModal('lvlup', `<div style="text-align:center;display:grid;gap:10px;justify-items:center">
    <span class="badge" style="--c:#ffd43b">🎉 ЖАҢА ДЕҢГЕЙ!</span>
    <div style="font-size:4.2rem;line-height:1">${info.em}</div>
    <h2 style="font-size:2.2rem">${l + 1}-деңгей: ${esc(info.t)}</h2>
    <p class="muted">Сыйлық: +50 🪙 және +2 💎</p>
    <button class="btn lg gold" data-close>Тамаша! 🚀</button>
  </div>`, { sm: true, onClose: flushLevelUps });
  P.coins += 50;
  P.gems += 2;
  saveP();
  if (typeof updateHUD === 'function') updateHUD();
  return sh;
}

/* ---------- ПРОФЕССОР БИП (КӨМЕКШІ) ЖӘНЕ МҰҒАЛІМ ЖОЛАҒЫ ---------- */
let MENTOR_CTX = null;
function setMentorCtx(ctx) {
  MENTOR_CTX = ctx;
  updateTeachBar();
}
function isTeachMode() {
  return !!(P && P.demo && TEACH_ON);
}
function updateTeachBar() {
  let bar = $('#teachBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'teachBar';
    bar.className = 'teach-bar';
    document.body.appendChild(bar);
  }
  if (isTeachMode() && MENTOR_CTX && MENTOR_CTX.answer) {
    bar.hidden = false;
    bar.innerHTML = `👁 <b>Мұғалімге</b> · дұрыс жауап: ${MENTOR_CTX.answer}`;
  } else {
    bar.hidden = true;
  }
  $$('.teach-toggle').forEach(b => {
    b.hidden = !(P && P.demo);
    b.textContent = TEACH_ON ? '👁 Жауаптар: ҚОСУЛЫ' : '👁 Жауаптар: ӨШІРУЛІ';
  });
}

function openMentorModal() {
  sfx.click();
  const ctx = MENTOR_CTX;
  let body = '';
  if (ctx) {
    body = `<p style="margin:6px 0 12px">Қиналсаң, көмектің деңгейін таңда. <b>Кеңес</b> пен <b>түсіндірме</b> тегін! Егер жауапты толық ашсаң, бұл тапсырма XP бермейді, бірақ ❤️ өмірің сақталады.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn sm sky" id="mHintBtn">💡 Кеңес алу</button>
        <button class="btn sm violet" id="mExpBtn">🧮 Түсіндірме</button>
        ${ctx.reveal ? '<button class="btn sm mint" id="mRevBtn">✅ Жауапты көрсету</button>' : ''}
      </div>
      <div id="mOutBox" class="card" style="margin-top:12px;background:var(--bg2)" hidden></div>`;
  } else {
    const nextW = WORLDS.find((w, i) => isWorldUnlocked(i) && !P.done[`${w.id}-L4`]);
    body = `<p style="margin:6px 0 12px">Сәлем, <b>${esc(P ? P.name : 'дос')}</b>! Мен — <b>Профессор Бип</b> 🤖.<br>
      ${nextW ? `Қазіргі мақсатың: <b>${nextW.em} ${nextW.name}</b> әлеміндегі деңгейлерді өтіп, қорғаушыны жеңу.` : 'Барлық 6 әлем ашылды! Глюк серверіне шабуыл жаса!'}</p>
      <p class="muted" style="margin:0 0 12px">🔎 Құпия кеңес: әртүрлі бөлімдердің бұрышында жыпылықтаған <b>0/1 биттер</b> жасырылған (${P ? P.bits.length : 0}/8 табылды). Барлығын тапсаң, «Ретро зертхана» ашылады!</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn sm sky" id="mGoLib">📚 Техно-Декс кітапханасы</button>
        <button class="btn sm gold" id="mGoHologram">🕹️ 3D Голограмма зертханасы</button>
      </div>`;
  }
  const sh = openModal('mentor', `<div style="display:flex;gap:14px;align-items:flex-start">
    <div style="font-size:3rem;background:#ffd43b;border:2.5px solid var(--line);border-radius:20px;padding:8px 12px;box-shadow:var(--shadow-sm)">🤖</div>
    <div style="flex:1">
      <h3>Профессор Бип көмекшісі</h3>
      ${body}
    </div>
  </div>`);
  const out = $('#mOutBox', sh);
  const hb = $('#mHintBtn', sh);
  if (hb) hb.onclick = () => {
    out.hidden = false;
    out.innerHTML = `💡 <b>Кеңес:</b> ${ctx.hint || 'Сұрақты мұқият оқып, құрылғының қызметін елестет.'}`;
    sfx.pop();
  };
  const eb = $('#mExpBtn', sh);
  if (eb) eb.onclick = () => {
    out.hidden = false;
    out.innerHTML = `🧮 <b>Түсіндірме:</b> ${ctx.explain || ctx.hint || 'Дұрыс жауап құрылғының негізгі функциясымен тікелей байланысты.'}`;
    sfx.pop();
  };
  const rb = $('#mRevBtn', sh);
  if (rb) rb.onclick = () => {
    closeModal('mentor');
    ctx.reveal();
  };
  const gl = $('#mGoLib', sh);
  if (gl) gl.onclick = () => { closeModal('mentor'); if (typeof switchTab === 'function') switchTab('library'); };
  const gh = $('#mGoHologram', sh);
  if (gh) gh.onclick = () => { closeModal('mentor'); if (typeof switchTab === 'function') switchTab('hologram'); };
}

function hiddenBitHTML(screenId) {
  if (!P) return '';
  const hb = HIDDEN_BITS.find(b => b.screen === screenId);
  if (!hb || P.bits.includes(hb.id)) return '';
  const bitVal = hb.id.charCodeAt(1) % 2;
  return `<button class="hidden-bit" data-hbit="${hb.id}" style="bottom:74px;left:18px" title="Жасырын бит!">${bitVal}</button>`;
}

document.addEventListener('click', e => {
  const hb = e.target.closest('[data-hbit]');
  if (hb && P) {
    const id = hb.dataset.hbit;
    if (!P.bits.includes(id)) {
      P.bits.push(id);
      sfx.chest();
      burstEl(hb, { n: 45 });
      hb.remove();
      toast('🧩', `Жасырын бит табылды! (${P.bits.length}/8)`, P.bits.length >= 8 ? `Құпия сөз: ${SECRET_WORD} — Ретро зертхана ашылды!` : 'Басқа бөлімдерден де ізде!');
      addCoins(25);
      checkAchievements();
      saveP();
    }
  }
});
