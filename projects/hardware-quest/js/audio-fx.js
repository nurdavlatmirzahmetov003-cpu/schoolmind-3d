'use strict';
/* =====================================================================
   GAMIFIED WEB AUDIO SYNTHESIZER & CANVAS PARTICLE EFFECTS
   Zero external audio files — 100% Web Audio API + Canvas 2D FX
   ===================================================================== */

const SFX_STATE = { enabled: true };
let AUDIO_CTX = null;

function getAC() {
  try {
    if (!AUDIO_CTX) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      AUDIO_CTX = new Ctx();
    }
    if (AUDIO_CTX.state === 'suspended') AUDIO_CTX.resume();
    return AUDIO_CTX;
  } catch (e) {
    return null;
  }
}

function playTone(freq, dur = 0.14, type = 'sine', vol = 0.12, delay = 0, endFreq = null) {
  const ctx = getAC();
  if (!ctx || !SFX_STATE.enabled) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.04);
}

function playNoise(dur = 0.25, vol = 0.16, delay = 0, cutoff = 1400) {
  const ctx = getAC();
  if (!ctx || !SFX_STATE.enabled) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  const flt = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = buf;
  flt.type = 'lowpass';
  flt.frequency.value = cutoff;
  gain.gain.value = vol;
  src.connect(flt);
  flt.connect(gain);
  gain.connect(ctx.destination);
  src.start(t);
}

const sfx = {
  click: () => { playTone(760, 0.045, 'triangle', 0.06, 0, 540); },
  key: () => { playTone(920, 0.035, 'square', 0.04, 0, 620); playNoise(0.025, 0.04, 0, 3500); },
  good: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.16, 'triangle', 0.12, i * 0.055)),
  bad: () => { playTone(210, 0.22, 'sawtooth', 0.08, 0, 115); playTone(145, 0.26, 'square', 0.05, 0.07, 75); },
  coin: () => { playTone(1046.5, 0.08, 'triangle', 0.1); playTone(1396.9, 0.2, 'triangle', 0.1, 0.07); },
  chip: () => { [880, 1174, 1568].forEach((f, i) => playTone(f, 0.14, 'sine', 0.09, i * 0.06)); },
  step: () => playTone(480, 0.06, 'sine', 0.07, 0, 620),
  slot: () => { playNoise(0.07, 0.12, 0, 2200); playTone(380, 0.09, 'triangle', 0.1, 0.02, 760); },
  laser: () => playTone(1480, 0.28, 'sawtooth', 0.07, 0, 160),
  boom: () => { playNoise(0.5, 0.26, 0, 850); playTone(95, 0.45, 'sine', 0.2, 0, 32); },
  zap: () => { playTone(620, 0.14, 'sawtooth', 0.09, 0, 180); playNoise(0.15, 0.14, 0.02, 2800); },
  alarm: () => { playTone(740, 0.14, 'square', 0.07); playTone(560, 0.14, 'square', 0.07, 0.16); },
  chest: () => { playNoise(0.18, 0.08, 0, 900); [440, 554, 659, 880].forEach((f, i) => playTone(f, 0.2, 'triangle', 0.11, 0.15 + i * 0.07)); },
  unlock: () => { playTone(520, 0.09, 'triangle', 0.08); playTone(780, 0.18, 'triangle', 0.09, 0.08); },
  flip: () => { playNoise(0.08, 0.07, 0, 3600); playTone(680, 0.05, 'sine', 0.05); },
  dice: () => { for (let i = 0; i < 9; i++) playTone(320 + Math.random() * 440, 0.04, 'triangle', 0.05, i * 0.11); },
  tick: () => playTone(1150, 0.03, 'square', 0.03),
  whoosh: () => playNoise(0.36, 0.1, 0, 2400),
  achieve: () => [784, 988, 1175, 1568].forEach((f, i) => playTone(f, 0.24, 'triangle', 0.11, i * 0.085)),
  lvl: () => [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => playTone(f, 0.22, 'triangle', 0.12, i * 0.09)),
  win: () => [523, 659, 784, 659, 1047, 1319].forEach((f, i) => playTone(f, 0.24, 'triangle', 0.12, i * 0.11)),
  lose: () => [392, 349, 294, 220].forEach((f, i) => playTone(f, 0.28, 'sawtooth', 0.06, i * 0.16))
};

/* ---------------- CANVAS PARTICLE SYSTEM ---------------- */
const FX = { canvas: null, ctx: null, list: [], running: false };
const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function fxInit() {
  FX.canvas = document.getElementById('fxCanvas');
  if (!FX.canvas) return;
  FX.ctx = FX.canvas.getContext('2d');
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    FX.canvas.width = innerWidth * dpr;
    FX.canvas.height = innerHeight * dpr;
    FX.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);
}

function fxBurst(x, y, opts = {}) {
  if (!FX.ctx) return;
  let count = opts.n || 38;
  if (REDUCED_MOTION) count = Math.ceil(count / 5);
  const colors = opts.colors || ['#0284c7', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6'];
  const speed = opts.speed || 7.5;
  const life = opts.life || 64;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.3 + Math.random());
    FX.list.push({
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - speed * 0.35,
      g: opts.grav ?? 0.18,
      life, max: life,
      color: colors[i % colors.length],
      size: (opts.size || 7) * (0.5 + Math.random()),
      rot: Math.random() * 6.28,
      vrot: (Math.random() - 0.5) * 0.35,
      shape: Math.random() < 0.45 ? 'circle' : 'rect'
    });
  }
  if (!FX.running) {
    FX.running = true;
    requestAnimationFrame(fxFrame);
  }
}

function fxFrame() {
  const ctx = FX.ctx;
  if (!ctx) return;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  FX.list = FX.list.filter(p => p.life > 0);
  for (const p of FX.list) {
    p.life--;
    p.vy += p.g;
    p.vx *= 0.985;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vrot;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  if (FX.list.length) requestAnimationFrame(fxFrame);
  else { FX.running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
}

function burstEl(el, opts) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  fxBurst(r.left + r.width / 2, r.top + r.height / 2, opts);
}

function fireworks(ms = 2500) {
  const end = performance.now() + ms;
  const tick = () => {
    fxBurst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.12 + Math.random() * 0.35), { n: 55, speed: 6, grav: 0.08, life: 85 });
    if (Math.random() < 0.45) playTone(220 + Math.random() * 280, 0.22, 'sine', 0.03);
    if (performance.now() < end) setTimeout(tick, REDUCED_MOTION ? 1000 : 380);
  };
  tick();
}

function confettiRain() {
  for (let i = 0; i < 7; i++) {
    setTimeout(() => fxBurst(innerWidth * Math.random(), -10, { n: 36, speed: 4, grav: 0.13, life: 130 }), i * 110);
  }
}

function flashScreen(color = 'rgba(244, 63, 94, 0.35)') {
  const el = document.getElementById('fxFlash');
  if (!el) return;
  el.style.setProperty('--fc', color);
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}

function shakeEl(el) {
  if (!el) return;
  el.classList.remove('anim-shake');
  void el.offsetWidth;
  el.classList.add('anim-shake');
}

function popFloat(el, text, cls = '') {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'float-pop ' + cls;
  d.textContent = text;
  d.style.left = (r.left + r.width / 2) + 'px';
  d.style.top = (r.top - 6) + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 950);
}

function toast(icon, title, sub = '', tone = '') {
  const wrap = document.getElementById('toasts');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + tone;
  el.innerHTML = `<span class="t-ic">${icon}</span><div class="t-body"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

function showBanner3D(title, sub = '') {
  const old = document.getElementById('banner3dPop');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'banner3dPop';
  el.className = 'banner-3d-pop';
  el.innerHTML = `<div class="b3d-inner"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1850);
}

// Global Click 3D Shockwave Ring + Interactive 3D Card Perspective Tilt
document.addEventListener('pointerdown', e => {
  if (REDUCED_MOTION) return;
  const ring = document.createElement('div');
  ring.className = 'click-ring';
  ring.style.left = e.clientX + 'px';
  ring.style.top = e.clientY + 'px';
  document.body.appendChild(ring);
  setTimeout(() => ring.remove(), 520);
}, { passive: true });

document.addEventListener('pointermove', e => {
  if (REDUCED_MOTION || !e.target || !e.target.closest) return;
  const card = e.target.closest('.mode-card, .top10-card');
  if (!card) return;
  const r = card.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
  const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
  card.style.transform = `perspective(650px) rotateX(${(-ny * 7).toFixed(1)}deg) rotateY(${(nx * 7).toFixed(1)}deg) translateY(-3px)`;
}, { passive: true });

document.addEventListener('pointerout', e => {
  if (!e.target || !e.target.closest) return;
  const card = e.target.closest('.mode-card, .top10-card');
  if (card && !card.contains(e.relatedTarget)) card.style.transform = '';
}, { passive: true });

