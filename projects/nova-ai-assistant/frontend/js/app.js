// NOVA OS: boot intro, router, pages, live system data, settings, palette, hotkeys.
import { api, safe } from './api.js';
import { t, setLang, getLang, applyI18n, onLang, DEMO, LANGS } from './i18n.js';
import { icon, hydrateIcons } from './icons.js';
import { esc } from './markdown.js';
import { initChat, send, startListening, newChat, setVoiceReplies, voiceReplies, renderChips, runDemo, stopDemo, demoActive } from './chat.js';
import { speak } from './voice.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const App = { settings: {}, specs: null, apps: null, tasks: [], notes: [], reminders: [], avatars: {}, cpuHist: [], route: 'home' };

// =============================================================== toasts
function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `<span class="emoji">${kind === 'err' ? '⚠️' : kind === 'ok' ? '✅' : '✨'}</span><span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3600);
}

// =============================================================== starfield background
function starfield(canvas, { count = 170, warp = false } = {}) {
  const ctx = canvas.getContext('2d');
  let w, h, stars = [], mx = 0, my = 0, speed = warp ? 6 : 0.15, alive = true;
  const resize = () => {
    w = canvas.width = canvas.offsetWidth * devicePixelRatio;
    h = canvas.height = canvas.offsetHeight * devicePixelRatio;
    stars = Array.from({ length: count }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), hue: Math.random() < 0.7 ? 190 : 265 }));
  };
  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { mx = (e.clientX / innerWidth - 0.5); my = (e.clientY / innerHeight - 0.5); }, { passive: true });
  const frame = () => {
    if (!alive) return;
    requestAnimationFrame(frame);
    if (document.hidden || document.body.classList.contains('reduce-motion') && !warp) return;
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      s.z -= speed * 0.002;
      if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
      const k = 0.5 / s.z;
      const x = (s.x * k + 0.5 - mx * (1 - s.z) * 0.08) * w;
      const y = (s.y * k * (w / h) * 0.6 + 0.5 - my * (1 - s.z) * 0.08) * h;
      if (x < 0 || x > w || y < 0 || y > h) continue;
      const r = (1 - s.z) * 1.9 * devicePixelRatio;
      ctx.fillStyle = `hsla(${s.hue}, 100%, ${70 + (1 - s.z) * 25}%, ${(1 - s.z) * 0.9})`;
      if (warp && speed > 1) {
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = r;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo((x - w / 2) * 0.94 + w / 2, (y - h / 2) * 0.94 + h / 2); ctx.stroke();
      } else { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    }
  };
  frame();
  return { setSpeed: (v) => { speed = v; }, stop: () => { alive = false; } };
}

// =============================================================== boot
async function boot() {
  if (window.NOVA_CLOUD) {
    document.body.classList.add('cloud');
    // The web version cannot touch a PC, so the home text says what it can do.
    const WEB_SUB = {
      en: 'Ask me anything by voice or text. I find live news, weather and exchange rates, draw pictures, write and run Python, make quizzes and translate.',
      ru: 'Спросите что угодно голосом или текстом. Я найду свежие новости, погоду и курсы валют, нарисую картинку, напишу и запущу код на Python, сделаю тест и переведу.',
      kk: 'Кез келген сұрағыңызды дауыспен не мәтінмен қойыңыз. Мен жаңалықтарды, ауа райы мен валюта бағамын табамын, сурет саламын, Python кодын жазып іске қосамын, тест жасаймын және аударамын.',
    };
    const lead = document.querySelector('.hero .lead');
    if (lead) { lead.removeAttribute('data-i18n'); lead.dataset.webSub = '1'; }
    const applySub = () => { if (lead) lead.textContent = WEB_SUB[getLang()] || WEB_SUB.en; };
    applySub();
    onLang(() => setTimeout(applySub, 0));
  }
  const bootEl = $('#boot');
  const warp = starfield($('#bootCanvas'), { count: 260, warp: true });
  const log = $('#bootLog'), bar = $('#bootBar');
  let done = false, steps = 0;
  const TOTAL = 5;
  const line = (text, ok = true) => {
    const li = document.createElement('li');
    if (!ok) li.className = 'off';
    li.innerHTML = `<b>${ok ? '✓' : '!'}</b><span>${esc(text)}</span>`;
    log.appendChild(li);
    bar.style.width = `${Math.min(100, (++steps / TOTAL) * 100)}%`;
  };
  const finish = () => {
    if (done) return;
    done = true;
    bar.style.width = '100%';
    document.body.classList.add('booted');
    document.body.classList.remove('booting');
    setTimeout(() => { warp.stop(); bootEl.remove(); }, 1000);
    setTimeout(() => App.avatars.hero?.waveHello?.(), 900);
  };
  bootEl.addEventListener('click', finish);

  const started = performance.now();
  const boot = await safe('bootstrap', { messages: [], tasks: [], notes: [], reminders: [], settings: {} });
  App.settings = boot.settings || {};
  setLang(App.settings.NOVA_LANGUAGE || 'en');
  line(t('boot.init'));
  warp.setSpeed(3);

  App.tasks = boot.tasks || []; App.notes = boot.notes || []; App.reminders = boot.reminders || [];
  initChat({ messages: boot.messages || [], toast });
  setVoiceReplies(App.settings.NOVA_VOICE_REPLIES !== '0');

  const ai = safe('ai_status', {}).then((s) => { App.ai = s; line(s.online ? `${t('boot.ai')} · ${s.chat_model}` : t('boot.ai.off'), !!s.online); });
  const apps = safe('apps_summary', null).then((a) => { App.apps = a; line(t('boot.apps', { n: a?.installed ?? 0 })); });
  const voice = safe('voice_info', {}).then((v) => line(t('boot.voice', { v: App.settings.NOVA_TTS_VOICE || 'Sulafat' }), !!v.tts));
  line(t('boot.scan'));
  await Promise.all([ai, apps, voice]);
  renderAll();
  const wait = Math.max(0, 2600 - (performance.now() - started));
  setTimeout(() => { line(t('boot.ready')); warp.setSpeed(0.4); setTimeout(finish, 650); }, wait);
}

// =============================================================== router
const ROUTES = ['home', 'chat', 'features', 'apps', 'commands', 'tasks', 'memory', 'activity', 'settings'];
function go(route) {
  if (!ROUTES.includes(route)) route = 'home';
  App.route = route;
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${route}`));
  $$('.nav-link').forEach((n) => n.classList.toggle('active', n.dataset.route === route));
  $('#crumb').textContent = t(`nav.${route}`);
  document.body.dataset.route = route;
  if (route === 'chat') $('#novaWidget').classList.remove('open');
  $('#novaWidget').hidden = route === 'chat';
  if (App.avatars.hero) App.avatars.hero.paused = route !== 'home';
  if (App.avatars.chat) App.avatars.chat.paused = route !== 'chat';
  if (route === 'activity') loadActivity();
  if (route === 'apps' && !App.apps) loadApps();
  if (route === 'chat') setTimeout(() => $('#view-chat [data-input]')?.focus(), 300);
}

// =============================================================== 3D avatars
async function initAvatars() {
  if (!window.WebGLRenderingContext) return;
  try {
    const { NovaAvatar } = await import('./nova3d.js');
    App.avatars.hero = new NovaAvatar($('#heroAvatar'), { interactive: true, bloom: false, framing: 'full' });
    App.avatars.chat = new NovaAvatar($('#chatAvatar'), { interactive: true, bloom: false, framing: 'full' });
    App.avatars.chat.paused = true;
    App.avatars.widget = new NovaAvatar($('#widgetAvatar'), { interactive: false, bloom: false, framing: 'head' });
  } catch (e) {
    console.warn('3D avatar unavailable, using stickers', e);
  }
}

// =============================================================== home
function greet() {
  const h = new Date().getHours();
  $('#greeting').textContent = t(h < 5 ? 'greet.night' : h < 12 ? 'greet.morning' : h < 18 ? 'greet.afternoon' : h < 23 ? 'greet.evening' : 'greet.night');
}

function renderHomeChips() {
  const d = DEMO[getLang()] || DEMO.en;
  // Web/phone version: show what works without a PC (weather, markets, news, briefing, images, quiz).
  const list = window.NOVA_CLOUD ? [1, 2, 3, 4, 6, 7].map((i) => d.ask[i]).filter(Boolean)
    : [d.apps[0], d.system[0], d.apps[1], d.info[0], d.web[0], d.media[0]];
  $('#homeChips').innerHTML = list.map(([e, c]) => `<button class="chip" data-run="${esc(c)}"><span class="emoji">${e}</span>${esc(c)}</button>`).join('');
}

function fmtUptime(sec) {
  if (!sec && sec !== 0) return '—';
  const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m}m`;
}

function renderSpecs() {
  const s = App.specs || {};
  const live = App.live || {};
  const gpu = (s.gpus || []).map((g) => g.name).filter(Boolean)
    .sort((a, b) => /nvidia|geforce|rtx|radeon rx|arc a/i.test(a) - /nvidia|geforce|rtx|radeon rx|arc a/i.test(b));
  const disks = s.disks || [];
  const free = disks.reduce((a, d) => a + (d.free_gb || 0), 0), size = disks.reduce((a, d) => a + (d.size_gb || 0), 0);
  $('#specModel').textContent = [s.vendor, s.model].filter(Boolean).join(' ') || s.hostname || '—';
  const items = [
    ['cpu', '', t('spec.cpu'), s.cpu || t('common.loading'), s.cores ? t('spec.cores', { c: s.cores, t: s.threads }) : ''],
    ['gpu', 'v', t('spec.gpu'), gpu[gpu.length - 1] || '—', gpu.length > 1 ? gpu.slice(0, -1).join(' · ') : ''],
    ['memory', 'p', t('spec.ram'), s.ram_gb ? `${s.ram_gb} GB` : (live.ram_total_gb ? `${live.ram_total_gb} GB` : '—'), live.ram_used_gb ? `${live.ram_used_gb} GB · ${live.ram}%` : ''],
    ['monitor', 'g', t('spec.os'), s.os || '—', s.os_version || ''],
    ['disk', '', t('spec.disk'), size ? `${size} GB` : '—', size ? t('spec.free', { f: free, s: size }) : ''],
    ['clock', 'v', t('spec.uptime'), fmtUptime(live.uptime), live.processes ? `${live.processes} ${t('spec.processes').toLowerCase()}` : ''],
  ];
  $('#specGrid').innerHTML = items.map(([ic, c, k, v, sub]) => `<div class="spec tilt"><div class="spec-icon ${c}">${icon(ic)}</div><div><small>${esc(k)}</small><b>${esc(v)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div></div>`).join('');
}

function gauge(label, value, unit = '%') {
  const r = 38, c = 2 * Math.PI * r, v = value == null ? 0 : Math.max(0, Math.min(100, value));
  return `<div class="gauge"><svg viewBox="0 0 92 92"><circle class="track" cx="46" cy="46" r="${r}"/><circle class="val" cx="46" cy="46" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}"/></svg>
    <div class="num">${value == null ? '—' : Math.round(value)}<small>${value == null ? '' : unit}</small></div><label>${esc(label)}</label></div>`;
}

function renderLive() {
  const l = App.live || {};
  $('#gauges').innerHTML = gauge(t('live.cpu'), l.cpu) + gauge(t('live.ram'), l.ram) + gauge(t('live.disk'), l.disk)
    + gauge(`${t('live.battery')}${l.plugged ? ' ⚡' : ''}`, l.battery);
  drawSpark();
}

function drawSpark() {
  const cv = $('#spark');
  const w = cv.width = cv.offsetWidth * devicePixelRatio, h = cv.height = 70 * devicePixelRatio;
  const ctx = cv.getContext('2d');
  const d = App.cpuHist;
  if (d.length < 2) return;
  const accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#3ee6ff';
  const pts = d.map((v, i) => [i / (40 - 1) * w, h - (v / 100) * (h - 8) - 4]);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, accent + '66'); g.addColorStop(1, accent + '00');
  ctx.beginPath(); ctx.moveTo(pts[0][0], h);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(pts[pts.length - 1][0], h); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = accent; ctx.lineWidth = 2 * devicePixelRatio; ctx.shadowColor = accent; ctx.shadowBlur = 10; ctx.stroke();
}

async function pollLive() {
  const l = await safe('system_status', null);
  if (l) {
    App.live = l;
    App.cpuHist.push(l.cpu || 0);
    if (App.cpuHist.length > 40) App.cpuHist.shift();
    if (App.route === 'home') { renderLive(); if (!App.specRendered || l.uptime % 60 < 4) renderSpecs(); }
  }
}

// =============================================================== app tiles
const APP_EMOJI = [
  [/visual studio code|vs ?code/i, '💻'], [/visual studio/i, '🟣'], [/chrome/i, '🌐'], [/edge/i, '🌊'], [/firefox/i, '🦊'], [/opera/i, '🅾️'],
  [/blender/i, '🎨'], [/telegram/i, '✈️'], [/discord/i, '🎮'], [/steam/i, '🎮'], [/spotify|music|media player/i, '🎵'],
  [/word/i, '📝'], [/excel/i, '📊'], [/powerpoint/i, '📽️'], [/outlook|mail/i, '📧'], [/teams|zoom|skype/i, '📞'],
  [/calculator|калькулятор/i, '🧮'], [/notepad|блокнот/i, '🗒️'], [/paint/i, '🖌️'], [/camera|камера/i, '📷'], [/photo|фото/i, '🖼️'],
  [/terminal|powershell|cmd|command/i, '⌨️'], [/settings|параметр/i, '⚙️'], [/task manager|диспетчер задач/i, '📊'],
  [/control panel|панель управления/i, '🧩'], [/device manager|диспетчер устройств/i, '🛠️'], [/explorer|проводник|this pc|компьютер/i, '🗂️'],
  [/download|загрузк/i, '📥'], [/document|документ/i, '📄'], [/desktop|рабочий стол/i, '🖥️'], [/picture|изображ/i, '🖼️'],
  [/recycle|корзин/i, '🗑️'], [/snip|screenshot|ножниц/i, '✂️'], [/clock|alarm|часы/i, '⏰'], [/calendar/i, '📅'], [/store/i, '🛍️'],
  [/node|python|git/i, '🧪'], [/nvidia|geforce/i, '🟩'], [/youtube/i, '▶️'], [/github/i, '🐙'], [/google|gemini/i, '🔷'],
  [/maps/i, '🗺️'], [/drive/i, '☁️'], [/translate/i, '🈯'], [/wiki/i, '📚'], [/claude|chatgpt/i, '🤖'], [/netflix/i, '🎬'],
  [/instagram/i, '📸'], [/whatsapp/i, '💬'], [/stackoverflow/i, '🧠'], [/network|сеть/i, '📶'], [/sound|звук/i, '🔊'],
  [/bluetooth/i, '🔵'], [/disk|диск/i, '💽'], [/registry|реестр/i, '🗄️'], [/event|событ/i, '📜'], [/service|служб/i, '🔧'],
  [/update|обновлен/i, '🔄'], [/battery|power|питани/i, '🔋'], [/display|экран/i, '🖥️'], [/wi-?fi/i, '📶'],
];
const SITES = ['YouTube', 'Google', 'Gmail', 'GitHub', 'Gemini', 'Maps', 'Drive', 'Translate', 'ChatGPT', 'Claude', 'Wikipedia', 'StackOverflow', 'Instagram', 'WhatsApp Web', 'Telegram Web', 'Spotify Web', 'Netflix'];

function hue(name) { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; }
function tile(name, kind = 'app') {
  const e = APP_EMOJI.find(([re]) => re.test(name))?.[1];
  const h = hue(name);
  const bg = `linear-gradient(135deg, hsl(${h} 80% 58%), hsl(${(h + 50) % 360} 75% 42%))`;
  const inner = e ? `<span class="emoji">${e}</span>` : esc(name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 1).toUpperCase() || '•');
  return `<button class="app-tile" data-open="${esc(name)}" data-kind="${kind}" title="${esc(name)}"><span class="app-icon" style="background:${bg}">${inner}</span><b>${esc(name)}</b></button>`;
}

async function loadApps(rescan = false) {
  if (rescan) { $('#appCount').textContent = t('apps.scanning'); }
  const a = await safe('apps_summary', null, rescan);
  if (!a) return;
  App.apps = a;
  if (rescan) toast(t('apps.scanned', { n: a.installed }), 'ok');
  renderApps();
}

function renderApps() {
  const a = App.apps || { apps: [], system_targets: [] };
  const q = ($('#appSearch').value || '').trim().toLowerCase();
  const f = (n) => !q || n.toLowerCase().includes(q);
  const sys = (a.system_targets || []).filter(f), apps = (a.apps || []).filter(f), sites = SITES.filter(f);
  $('#sysGrid').innerHTML = sys.map((n) => tile(n, 'system')).join('') || `<p class="hint">${t('apps.empty')}</p>`;
  $('#appGrid').innerHTML = apps.map((n) => tile(n)).join('') || `<p class="hint">${t('apps.empty')}</p>`;
  $('#siteGrid').innerHTML = sites.map((n) => tile(n, 'site')).join('') || `<p class="hint">${t('apps.empty')}</p>`;
  $('#appCount').textContent = t('apps.count', { n: a.installed ?? apps.length });
  $('#navApps').textContent = a.installed ?? 0;
  renderQuickApps();
}

function renderQuickApps() {
  const a = App.apps || { apps: [], system_targets: [] };
  const want = [/^visual studio code$/i, /blender/i, /chrome|edge|opera|firefox/i, /telegram|discord|spotify/i];
  const picks = [];
  for (const re of want) { const m = (a.apps || []).find((n) => re.test(n) && !picks.includes(n)); if (m) picks.push(m); }
  for (const re of [/this pc|компьютер/i, /task manager/i, /settings/i, /calculator/i, /downloads/i, /control panel/i]) {
    if (picks.length >= 8) break;
    const m = (a.system_targets || []).find((n) => re.test(n)); if (m && !picks.includes(m)) picks.push(m);
  }
  $('#quickApps').innerHTML = picks.slice(0, 8).map((n) => tile(n)).join('');
}

async function openTarget(btn) {
  const name = btn.dataset.open;
  btn.classList.remove('launch'); void btn.offsetWidth; btn.classList.add('launch');
  toast(t('apps.opened', { n: name }));
  const res = await safe('open_app', { ok: false, error: t('common.error') }, name);
  if (!res.ok) toast(res.error || t('common.error'), 'err');
}

// =============================================================== commands
const CMD_CATS = [['ask', '⚡'], ['wow', '✨'], ['apps', '🚀'], ['system', '🛠️'], ['web', '🌐'], ['media', '🎵'], ['info', '🖥️'], ['org', '📝']];
const FEAT = [['👁️', 'c1'], ['🎨', 'c2'], ['🌐', 'c3'], ['☀️', 'c4'], ['📄', 'c5'], ['🤖', 'c6'], ['🧠', 'c7'], ['💻', 'c8'], ['🎬', 'c9'], ['🌍', 'c10'], ['🐍', 'c11'], ['📈', 'c12']];
function renderFeatures() {
  const pack = DEMO[getLang()] || DEMO.en;
  const wow = pack.wow;
  $('#askRow').innerHTML = pack.ask.map(([e, q]) => `<button class="ask-chip" data-run="${esc(q)}"><span class="emoji">${e}</span>${esc(q)}</button>`).join('');
  $('#featGrid').innerHTML = FEAT.map(([e, c], i) => `<article class="feat ${c}" style="--d:${i * 60}ms">
    <div class="feat-top"><span class="feat-emoji emoji">${e}</span><em>${String(i + 1).padStart(2, '0')}</em></div>
    <h3>${t(`feat.${i + 1}.t`)}</h3><p>${t(`feat.${i + 1}.d`)}</p>
    <div class="feat-cmd">“${esc(wow[i][1])}”</div>
    ${i === 4 ? `<button class="btn btn-glow small" data-attach-global>${icon('paperclip')} ${t('chat.attach').split('(')[0]}</button>`
    : `<button class="btn btn-glow small" data-run="${esc(wow[i][1])}">${icon('play')} ${t('feat.try')}</button>`}</article>`).join('');
}

function renderCommands() {
  const d = DEMO[getLang()] || DEMO.en;
  $('#cmdGrid').innerHTML = CMD_CATS.map(([cat, e]) => `<article class="card cmd-card"><h3><span class="emoji">${e}</span>${t(`cmd.cat.${cat}`)}</h3>
    ${d[cat].map(([em, c]) => `<button class="cmd-item" data-run="${esc(c)}"><span class="emoji">${em}</span><span>${esc(c)}</span>${icon('play')}</button>`).join('')}</article>`).join('');
}

// =============================================================== tasks / reminders
function renderTasks() {
  $('#taskBadge').textContent = t('tasks.active', { n: App.tasks.length });
  $('#navTasks').textContent = App.tasks.length;
  $('#taskList').innerHTML = App.tasks.length
    ? App.tasks.map((x) => `<li data-id="${x.id}"><button class="task-check" data-done="${x.id}" title="${t('tasks.done')}">${icon('check')}</button><span>${esc(x.title)}</span></li>`).join('')
    : `<li class="empty" style="background:none;border:0"><img src="assets/sticker_happy.png" alt="" /><span>${t('tasks.empty')}</span></li>`;
  const rem = App.reminders || [];
  $('#remList').innerHTML = rem.length
    ? rem.map((r) => { const mins = Math.max(0, Math.round((new Date(r.due) - Date.now()) / 60000)); return `<li><span class="emoji">⏰</span><span>${esc(r.title)}</span><small>${t('tasks.in', { n: mins })}</small></li>`; }).join('')
    : `<li style="background:none;border:0;color:var(--muted)">${t('tasks.noReminders')}</li>`;
}

async function refreshOrganiser() {
  const b = await safe('bootstrap', null);
  if (!b) return;
  App.tasks = b.tasks; App.notes = b.notes; App.reminders = b.reminders;
  renderTasks(); renderNotes();
}

async function pollReminders() {
  const due = await safe('poll_reminders', []);
  for (const r of due || []) {
    const msg = t('tasks.reminder.fired', { t: r.title });
    toast(msg, 'ok');
    if (voiceReplies()) speak(msg.replace('⏰', ''));
    $('#launcherBadge').classList.add('on');
  }
  if (due?.length) refreshOrganiser();
}

// =============================================================== memory
function renderNotes() {
  $('#notesGrid').innerHTML = App.notes.length
    ? App.notes.map((n) => `<div class="note"><p>${esc(n.text)}</p><button data-forget="${n.id}">${icon('trash')} ${t('memory.delete')}</button></div>`).join('')
    : `<div class="empty"><img src="assets/sticker_think.png" alt="" /><span>${t('memory.empty')}</span></div>`;
}

// =============================================================== activity
const KIND_EMOJI = { action: '⚡', ai: '🤖', plan: '🛡️', confirmation: '✅', task: '📝', memory: '🧠', reminder: '⏰', voice: '🎙️', scan: '🔍', report: '📄', chat: '💬', system: '🖥️' };
function activityHTML(list) {
  return list.map((e) => `<li><span class="t-ico">${KIND_EMOJI[e.kind] || '✨'}</span><div><b>${esc(e.title)}</b><small>${esc(e.time || '')}</small></div><span class="st ${/error|ошиб/i.test(e.status) ? 'err' : ''}">${esc(e.status || '')}</span></li>`).join('');
}
async function loadActivity() {
  const list = await safe('activity_log', [], 80) || [];
  $('#activityCount').textContent = t('activity.events', { n: list.length });
  $('#activityList').innerHTML = list.length ? activityHTML(list) : `<li class="empty" style="display:grid"><img src="assets/sticker_wave.png" alt="" /><span>${t('activity.empty')}</span></li>`;
  $('#homeActivity').innerHTML = list.length ? activityHTML(list.slice(0, 6)) : `<li style="color:var(--muted);display:block">${t('activity.empty')}</li>`;
}

// =============================================================== settings
async function saveSetting(updates, quiet = false) {
  const s = await safe('settings_set', null, updates);
  if (s) { App.settings = s; if (!quiet) toast(t('settings.saved'), 'ok'); }
}

function renderSettings() {
  const s = App.settings;
  $$('#langCards button').forEach((b) => b.classList.toggle('on', b.dataset.lang === getLang()));
  const voice = s.NOVA_TTS_VOICE || 'Sulafat';
  $('#voiceChips').innerHTML = (s.voices || ['Sulafat']).map((v) => `<button data-voice="${esc(v)}" class="${v === voice ? 'on' : ''}">${esc(v)}</button>`).join('');
  $('#autoSwitch').checked = s.NOVA_AUTO_EXECUTE !== '0';
  const ai = App.ai || {};
  $('#aiTag').innerHTML = ai.online ? '<i class="dot"></i> VERTEX AI' : '<i class="dot warn"></i> VERTEX AI · KEY';
  $('#aiTag').style.display = 'inline-flex'; $('#aiTag').style.gap = '6px'; $('#aiTag').style.alignItems = 'center';
  const rows = [[t('settings.ai.provider'), ai.provider || 'Vertex AI · Gemini'], [t('settings.ai.chat'), ai.chat_model || '—'], [t('settings.ai.voice'), ai.tts_model || '—']];
  if (ai.project) rows.push([t('settings.ai.project'), ai.project]);
  if (s.key_hint) rows.push(['API key', s.key_hint]);
  $('#aiRows').innerHTML = rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  const accent = localStorage.getItem('nova.accent') || 'cyan';
  $$('.swatch').forEach((b) => b.classList.toggle('on', b.dataset.accent === accent));
}

function renderAiPill() {
  const ai = App.ai || {};
  $('#aiPill .dot').className = `dot ${ai.online ? '' : 'warn'}`;
  $('#sideDot').className = `dot ${ai.online ? '' : 'warn'}`;
  $('#aiPillText').textContent = ai.online ? `${t('top.ai.online')}` : t('top.ai.offline');
  $('#aiPill').title = ai.online ? `${ai.provider} · ${ai.chat_model}` : t('toast.offline');
}

function applyLangUI() {
  const i = LANGS.indexOf(getLang());
  $$('#langSwitch button').forEach((b) => { b.classList.toggle('on', b.dataset.lang === getLang()); b.setAttribute('aria-checked', b.dataset.lang === getLang()); });
  $('.lang-glider').style.transform = `translateX(${i * 46}px)`;
}

async function changeLang(lang) {
  if (lang === getLang()) return;
  setLang(lang);
  await saveSetting({ NOVA_LANGUAGE: lang }, true);
  toast(`${t('lang.name')} ✓`, 'ok');
}

// =============================================================== palette
let palItems = [], palSel = 0;
function openPalette() {
  $('#palette').hidden = false;
  $('#paletteInput').value = '';
  renderPalette();
  $('#paletteInput').focus();
}
function closePalette() { $('#palette').hidden = true; }
function renderPalette() {
  const q = $('#paletteInput').value.trim().toLowerCase();
  const d = DEMO[getLang()] || DEMO.en;
  const pages = ROUTES.map((r) => ({ e: '📍', label: t(`nav.${r}`), tag: t('palette.go'), run: () => go(r) }));
  const cmds = Object.values(d).flat().map(([e, c]) => ({ e, label: c, tag: 'Nova', run: () => send(c) }));
  const apps = [...(App.apps?.system_targets || []), ...(App.apps?.apps || [])].map((n) => ({ e: '🚀', label: n, tag: t('common.open'), run: () => safe('open_app', null, n).then(() => toast(t('apps.opened', { n }))) }));
  let all = [...pages, ...cmds, ...apps].filter((x) => !q || x.label.toLowerCase().includes(q)).slice(0, 40);
  if (q) all.unshift({ e: '✨', label: $('#paletteInput').value.trim(), tag: t('palette.run'), run: () => send($('#paletteInput').value.trim()) });
  palItems = all; palSel = 0;
  $('#paletteList').innerHTML = all.map((x, i) => `<button class="palette-item ${i === 0 ? 'sel' : ''}" data-pi="${i}"><span class="emoji">${x.e}</span><span>${esc(x.label)}</span><small>${esc(x.tag)}</small></button>`).join('');
}
function runPalette(i) { const x = palItems[i]; closePalette(); x?.run(); }

// =============================================================== misc
function clock() {
  $('#clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function tiltFx() {
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.app-tile, .spec, .lang-cards button');
    if (!el || document.body.classList.contains('reduce-motion')) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
    el.style.transform = `perspective(600px) rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 10}deg) translateY(-3px)`;
  }, { passive: true });
  document.addEventListener('pointerout', (e) => {
    const el = e.target.closest?.('.app-tile, .spec, .lang-cards button');
    if (el && !el.contains(e.relatedTarget)) el.style.transform = '';
  });
}

function addGaugeDefs() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute';
  svg.innerHTML = '<defs><linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs>';
  document.body.prepend(svg);
}

function renderAll() {
  applyI18n();
  hydrateIcons();
  applyLangUI();
  greet();
  renderHomeChips();
  renderSpecs();
  renderLive();
  renderApps();
  renderCommands();
  renderFeatures();
  renderTasks();
  renderNotes();
  renderSettings();
  renderAiPill();
  $('#crumb').textContent = t(`nav.${App.route}`);
}

// =============================================================== events
function toggleDemo() {
  const btn = $('#demoBtn'), step = $('#demoStep');
  if (demoActive()) { stopDemo(); return; }
  const pack = DEMO[getLang()] || DEMO.en;
  const list = pack.ask.map((x) => x[1]).filter((q) => !/калькулятор|calculator/i.test(q));
  btn.innerHTML = `${icon('x')}<span>${t('feat.demo.stop')}</span>`;
  runDemo(list, (i, n) => {
    if (i < 0) {
      step.hidden = true;
      btn.innerHTML = `${icon('play')}<span>${t('feat.demo')}</span>`;
      return;
    }
    step.hidden = false;
    step.textContent = t('feat.demo.step', { i: i + 1, n });
  });
}

function wire() {
  $('#nav').addEventListener('click', (e) => { const b = e.target.closest('[data-route]'); if (b) go(b.dataset.route); });
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-route-link]');
    if (link) { go(link.dataset.routeLink); return; }
    if (e.target.closest('[data-attach-global]')) { document.querySelector('#novaPanel [data-file-input]')?.click(); return; }
    if (e.target.closest('#demoBtn')) { toggleDemo(); return; }
    const open = e.target.closest('[data-open]');
    if (open) { openTarget(open); return; }
    const done = e.target.closest('[data-done]');
    if (done) {
      const li = done.closest('li'); li.classList.add('done');
      api('complete_task', Number(done.dataset.done)).then(() => {
        App.tasks = App.tasks.filter((x) => String(x.id) !== done.dataset.done);
        setTimeout(renderTasks, 380); toast(`${t('tasks.done')} 🎉`, 'ok');
      }).catch((er) => toast(er.message, 'err'));
      return;
    }
    const forget = e.target.closest('[data-forget]');
    if (forget) {
      api('delete_note', Number(forget.dataset.forget)).then(() => { App.notes = App.notes.filter((n) => String(n.id) !== forget.dataset.forget); renderNotes(); });
      return;
    }
    const lang = e.target.closest('[data-lang]');
    if (lang) { changeLang(lang.dataset.lang); return; }
    const voice = e.target.closest('[data-voice]');
    if (voice) {
      saveSetting({ NOVA_TTS_VOICE: voice.dataset.voice }).then(() => { renderSettings(); speak(t('settings.voice.testText'), voice.dataset.voice); });
      return;
    }
    const accent = e.target.closest('.swatch');
    if (accent) { setAccent(accent.dataset.accent); return; }
    const act = e.target.closest('[data-action]');
    if (act) {
      const a = act.dataset.action;
      if (a === 'new-chat') newChat();
      if (a === 'expand') go('chat');
      if (a === 'close-widget') $('#novaWidget').classList.remove('open');
    }
    const tb = e.target.closest('[data-toggle-btn="voice-replies"]');
    if (tb) { setVoiceReplies(!voiceReplies()); saveSetting({ NOVA_VOICE_REPLIES: voiceReplies() ? '1' : '0' }, true); }
  });

  $('#novaLauncher').addEventListener('click', () => {
    const w = $('#novaWidget');
    w.classList.toggle('open');
    $('#launcherBadge').classList.remove('on');
    if (w.classList.contains('open')) setTimeout(() => $('#novaPanel [data-input]').focus(), 300);
  });
  $('#heroTalk').addEventListener('click', () => { $('#novaWidget').classList.add('open'); startListening(); });
  $('#heroType').addEventListener('click', () => { $('#novaWidget').classList.add('open'); setTimeout(() => $('#novaPanel [data-input]').focus(), 300); });

  $('#appSearch').addEventListener('input', renderApps);
  $('#rescanBtn').addEventListener('click', () => loadApps(true));

  $('#taskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = $('#taskInput').value.trim(); if (!v) return;
    try { const item = await api('add_task', v); App.tasks.unshift(item); $('#taskInput').value = ''; renderTasks(); } catch (er) { toast(er.message, 'err'); }
  });
  $('#remForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = $('#remTitle').value.trim(); if (!title) return;
    try { await api('add_reminder', title, Number($('#remDelay').value)); $('#remTitle').value = ''; toast(`⏰ ${title}`, 'ok'); refreshOrganiser(); } catch (er) { toast(er.message, 'err'); }
  });
  $('#noteForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = $('#noteInput').value.trim(); if (!v) return;
    try { const item = await api('add_note', v); App.notes.unshift(item); $('#noteInput').value = ''; renderNotes(); toast('🧠 ✓', 'ok'); } catch (er) { toast(er.message, 'err'); }
  });

  $('#activityRefresh').addEventListener('click', loadActivity);
  $('#exportBtn').addEventListener('click', async () => {
    const r = await safe('export_report', null);
    if (r?.ok) { toast(t('activity.exported'), 'ok'); loadActivity(); } else toast(t('common.error'), 'err');
  });

  $('#voiceTest').addEventListener('click', () => speak(t('settings.voice.testText')));
  $$('[data-toggle="voice-replies"]').forEach((el) => el.addEventListener('change', () => {
    setVoiceReplies(el.checked); saveSetting({ NOVA_VOICE_REPLIES: el.checked ? '1' : '0' });
  }));
  $('#autoSwitch').addEventListener('change', (e) => saveSetting({ NOVA_AUTO_EXECUTE: e.target.checked ? '1' : '0' }));
  $('#motionSwitch').addEventListener('change', (e) => setMotion(e.target.checked));
  $('#setupBtn').addEventListener('click', async () => {
    const r = await safe('open_setup', null);
    toast(r?.ok ? 'setup_nova.bat ↗' : t('common.error'), r?.ok ? 'ok' : 'err');
  });

  $('#paletteBtn').addEventListener('click', openPalette);
  $('#palette').addEventListener('click', (e) => { if (e.target.id === 'palette') closePalette(); const it = e.target.closest('[data-pi]'); if (it) runPalette(Number(it.dataset.pi)); });
  $('#paletteInput').addEventListener('input', renderPalette);
  $('#paletteInput').addEventListener('keydown', (e) => {
    const items = $$('.palette-item');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length);
      items.forEach((x, i) => x.classList.toggle('sel', i === palSel));
      items[palSel]?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter') { e.preventDefault(); runPalette(palSel); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#palette').hidden ? openPalette() : closePalette(); }
    if (e.key === 'Escape') { closePalette(); }
    if (e.ctrlKey && e.code === 'Space') { e.preventDefault(); if (App.route !== 'chat') $('#novaWidget').classList.add('open'); startListening(); }
  });

  window.addEventListener('nova:actions', (e) => {
    loadActivity();
    if (e.detail.some((a) => ['add_task', 'remember', 'set_reminder'].includes(a.tool))) refreshOrganiser();
  });
  onLang(() => { renderAll(); renderChips(); });
}

function setAccent(a) {
  document.body.dataset.accent = a;
  localStorage.setItem('nova.accent', a);
  renderSettings(); drawSpark();
}
function setMotion(on) {
  document.body.classList.toggle('reduce-motion', !on);
  localStorage.setItem('nova.motion', on ? '1' : '0');
  $('#motionSwitch').checked = on;
}

async function pollEvents() {
  const ev = await safe('poll_events', []);
  for (const e of ev || []) {
    if (e.type === 'hotkey') {
      if (App.route !== 'chat') $('#novaWidget').classList.add('open');
      startListening();
    }
  }
}

// =============================================================== start
(async function start() {
  document.body.dataset.accent = localStorage.getItem('nova.accent') || 'cyan';
  const motion = localStorage.getItem('nova.motion');
  setMotion(motion === null ? !matchMedia('(prefers-reduced-motion: reduce)').matches : motion === '1');
  addGaugeDefs();
  applyI18n();
  hydrateIcons();
  starfield($('#starfield'));
  wire();
  tiltFx();
  clock(); setInterval(clock, 10000);
  initAvatars();
  await boot();
  safe('system_specs', null).then((r) => { if (r) { App.specs = r.specs; App.specRendered = true; renderSpecs(); } });
  pollLive(); setInterval(pollLive, 3000);
  loadActivity();
  setInterval(pollReminders, 20000);
  setInterval(pollEvents, 700);
  setInterval(() => safe('ai_status', null).then((s) => { if (s) { App.ai = s; renderAiPill(); } }), 60000);
})();
