'use strict';
/* =====================================================================
   CORE ENGINE: STATE, AUTH, 3D AVATARS, 4 WORLDS EXPEDITION,
   4 CHESTS, 4 TRAPS, SHOP & DISCOUNTS, BACKPACK, QUESTS, CERTS, MENTOR
   ===================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const KZM = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
function dateStr(ts) { const d = new Date(ts || Date.now()); return `${d.getDate()} ${KZM[d.getMonth()]} ${d.getFullYear()} ж.`; }
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function seeded(seed) { let t = seed; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
function todayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }

/* ---------------- STORAGE ---------------- */
const MEM_STORE = {};
const store = {
  get(k, d) {
    try { const raw = localStorage.getItem(k); if (raw !== null) return JSON.parse(raw); } catch (e) {}
    return k in MEM_STORE ? MEM_STORE[k] : d;
  },
  set(k, v) {
    MEM_STORE[k] = v;
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
};

let P = null;
let CURRENT_TAB = 'map';
let TEACH_ON = true;
let CTX = null;
let GAME = null;
let LV_QUEUE = [];

function profiles() { return store.get('hq_profiles', []); }
function saveP() {
  if (!P) return;
  if (P.demo) { store.set('hq_demo', P); return; }
  const ps = profiles();
  const idx = ps.findIndex(x => x.id === P.id);
  if (idx >= 0) ps[idx] = P; else ps.push(P);
  store.set('hq_profiles', ps);
}

function newProfile(overrides = {}) {
  return Object.assign({
    id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    name: '', cls: '', pin: '', charId: 'falcon', acc: null,
    xp: 0, coins: 120, gems: 3, energy: 10, streak: 0,
    loginStreak: { count: 1, lastDay: '' },
    stars: {}, best: {}, ach: {}, certs: {},
    world: 1, nodePos: { 1: 0, 2: 0, 3: 0, 4: 0 },
    worldBoss: {},
    ownedChars: [], inv: { lens: 1 }, cap: 20, toys: [], accs: [],
    clues: [], chips: [], promos: [], coupons: 1, boost: {},
    atlasSeen: [], xraySeen: [],
    skills: { 'CPU және Аналық тақша': [0, 0], 'Ішкі және сыртқы жады': [0, 0], 'Енгізу құрылғылары': [0, 0], 'Шығару құрылғылары': [0, 0], 'Графика, желі және порттар': [0, 0], 'Құрастыру және Диагностика': [0, 0] },
    stats: { correct: 0, wrong: 0, chests: 0, traps: 0, wheels: 0, games: 0, doctor: 0, contracts: 0, duels: 0, mentor: 0 },
    quests: { day: '', list: [] },
    caseClosed: false, goldenUnlocked: false, demo: false, created: Date.now()
  }, overrides);
}

const lvlOf = xp => { let l = 0; while (l + 1 < LEVELS.length && xp >= LEVELS[l + 1]) l++; return l + 1; };
const charOf = id => CHARACTERS.find(c => c.id === (id || (P && P.charId))) || CHARACTERS[0];
const ownsChar = c => P.demo || (c.secret ? P.goldenUnlocked : (c.lvl <= lvlOf(P.xp) || P.ownedChars.includes(c.id)));
const totalStars = () => MODES.reduce((sum, m) => sum + (P.stars[m.id] || 0), 0);
const invUsed = () => Object.values(P.inv || {}).reduce((a, b) => a + b, 0);
const teachActive = () => !!(P && P.demo && TEACH_ON);

function xpMultiplier() { return P.charId === 'falcon' ? 1.15 : P.charId === 'phoenix' ? 1.3 : 1; }
function coinMultiplier() { return P.charId === 'kitsune' ? 1.25 : P.charId === 'phoenix' ? 1.3 : 1; }
function bonusLives() { return (P.charId === 'titan' || P.charId === 'phoenix') ? 1 : 0; }
function bonusTime() { return P.charId === 'spider' ? 10 : 0; }
function shopLoyaltyPct() {
  const lv = lvlOf(P.xp);
  let pct = lv >= 8 ? 10 : lv >= 4 ? 5 : 0;
  if (P.charId === 'panther') pct += 15;
  return pct;
}

function myBotSVG() { return heroSVG(charOf(), P && P.acc); }

/* ---------------- МОДАЛДАР МЕН ПРОГРЕСС ---------------- */
function openModal(id, html, opts = {}) {
  closeModal(id);
  const closable = opts.closable !== false;
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop ' + (opts.cls || '');
  wrap.id = 'modal-' + id;
  wrap.innerHTML = `<div class="modal-sheet ${opts.narrow ? 'narrow' : ''}" role="dialog" aria-modal="true">
    ${closable ? '<button class="modal-close" data-mclose aria-label="Жабу">✕</button>' : ''}
    ${html}
  </div>`;
  if (closable) {
    wrap.addEventListener('click', e => {
      if (e.target === wrap || e.target.closest('[data-mclose]')) {
        sfx.click();
        closeModal(id);
        if (opts.onClose) opts.onClose();
      }
    });
  }
  $('#modalHost').appendChild(wrap);
  return $('.modal-sheet', wrap);
}
function closeModal(id) { const m = $('#modal-' + id); if (m) m.remove(); }
function confirmModal(title, onYes, onNo) {
  const sh = openModal('confirm', `<h3 style="margin-bottom:14px">${esc(title)}</h3>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn ghost" id="cfNo">Жоқ</button>
      <button class="btn bad" id="cfYes">Иә</button>
    </div>`, { narrow: true, cls: 'top', onClose: onNo });
  $('#cfYes', sh).onclick = () => { closeModal('confirm'); onYes(); };
  $('#cfNo', sh).onclick = () => { closeModal('confirm'); if (onNo) onNo(); };
}
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const ms = $$('#modalHost .modal-backdrop');
  if (ms.length) {
    const closeBtn = $('[data-mclose]', ms[ms.length - 1]);
    if (closeBtn) closeBtn.click();
  }
});

function award(id) {
  if (!P || P.ach[id]) return;
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (!a) return;
  P.ach[id] = Date.now();
  saveP();
  toast(a.ic, 'Жетістік ашылды!', `${a.n} (${a.tier})`, 'gold');
  setTimeout(() => sfx.achieve(), 180);
}

function addXP(amount) {
  const before = lvlOf(P.xp);
  P.xp += amount;
  const after = lvlOf(P.xp);
  if (after > before) {
    LV_QUEUE.push(after);
    if (after >= 5) award('lvl5');
  }
}

function recordSkill(subName, isCorrect) {
  if (!P || !subName) return;
  if (!P.skills[subName]) P.skills[subName] = [0, 0];
  P.skills[subName][1]++;
  if (isCorrect) P.skills[subName][0]++;
}

function ensureDailyQuests() {
  const tk = todayKey();
  if (P.quests.day === tk && P.quests.list.length) return;
  const r = seeded(hashStr(tk + P.id));
  const chosen = [...DAILY_QUESTS].sort(() => r() - 0.5).slice(0, 3);
  P.quests = { day: tk, list: chosen.map(q => ({ id: q.id, p: 0, claimed: false })) };
  // Check login streak
  if (P.loginStreak.lastDay !== tk) {
    const prev = P.loginStreak.lastDay;
    P.loginStreak.lastDay = tk;
    if (prev) {
      P.loginStreak.count = Math.min(7, (P.loginStreak.count || 1) + 1);
      const bonusCoins = 30 + P.loginStreak.count * 10;
      P.coins += bonusCoins;
      P.energy = Math.min(25, (P.energy || 0) + 4);
      toast('📅', `${P.loginStreak.count}-күн қатарынан!`, `+${bonusCoins} 🪙 және +4 🔋 энергия`, 'good');
    }
  }
  saveP();
}

function trackQuest(ev, n = 1) {
  if (!P) return;
  let updated = false;
  for (const q of P.quests.list) {
    const def = DAILY_QUESTS.find(x => x.id === q.id);
    if (def && def.ev === ev && q.p < def.n) {
      q.p = Math.min(def.n, q.p + n);
      updated = true;
      if (q.p >= def.n) toast('📜', 'Күнделікті квест дайын!', def.t, 'good');
    }
  }
  if (updated) { saveP(); updateHUD(); }
}

function checkLevelUps() {
  if (!P || !LV_QUEUE.length) return;
  const lv = LV_QUEUE.shift();
  const unlockedChars = CHARACTERS.filter(c => c.lvl === lv);
  openModal('lvlup', `<div style="text-align:center;display:grid;gap:10px;justify-items:center">
    <span class="pill gold">ЖАҢА ДЕҢГЕЙ!</span>
    <div style="font-family:var(--f-d);font-weight:900;font-size:4.2rem;line-height:1;color:var(--accent)">${lv}</div>
    <h2>${RANKS[lv - 1] || RANKS[RANKS.length - 1]}</h2>
    ${bot3dHTML(charOf(), P.acc, 110)}
    <p class="muted">${unlockedChars.length ? `🔓 Жаңа 3D персонаж ашылды: <b>${unlockedChars.map(x => x.name).join(', ')}</b>!` : 'Керемет! Жаңа жетістіктер мен жеңілдіктерге жақындадың.'}</p>
    <button class="btn lg" data-mclose>Тамаша! 🎉</button>
  </div>`, { narrow: true, cls: 'top', onClose: checkLevelUps });
  sfx.lvl();
  fireworks(2600);
  confettiRain();
  updateHUD();
}

/* ---------------- ЖАСЫРЫН МИКРОЧИПТЕР ---------------- */
function chipHTML(screenId) {
  if (!P || P.chips.includes(screenId)) return '';
  const ch = HIDDEN_CHIPS.find(x => x.id === screenId);
  if (!ch) return '';
  return `<button class="secret-chip" data-chip="${screenId}" style="${ch.pos}" title="Жасырын микрочип">💎 ${ch.code}</button>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-chip]');
  if (!b) return;
  e.stopPropagation();
  const id = b.dataset.chip;
  if (P.chips.includes(id)) return;
  P.chips.push(id);
  P.gems = (P.gems || 0) + 1;
  sfx.chip();
  burstEl(b, { n: 45, colors: ['#7c3aed', '#38bdf8', '#fbbf24'] });
  b.remove();
  toast('💎', `Құпия микрочип табылды! (${P.chips.length}/8)`, '+1 Квантум-чип · Квесттер бөлімін тексер', 'violet');
  if (P.chips.length >= 8) {
    award('chips8');
    P.goldenUnlocked = true;
    toast('👑', 'АЛТЫН ПРОЦЕССОР АШЫЛДЫ!', 'Барлық 8 микрочип жиналды — 3D Персонаждар бөлімін көр!', 'gold');
  }
  saveP();
  updateHUD();
});

/* ---------------- HUD & NAVIGATION ---------------- */
function setCtx(c) { CTX = c; updateTeacherBar(); }
function updateTeacherBar() {
  let bar = $('#teacherAnswerBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'teacherAnswerBar';
    document.body.appendChild(bar);
  }
  if (teachActive() && CTX && CTX.ans) {
    bar.hidden = false;
    bar.innerHTML = `👁 <b>Мұғалімге (Дұрыс жауап):</b> ${CTX.ans}`;
  } else {
    bar.hidden = true;
  }
  $$('.teach-toggle').forEach(b => {
    b.hidden = !(P && P.demo);
    b.textContent = TEACH_ON ? '👁 Жауаптар: ҚОСУЛЫ' : '👁 Жауаптар: ӨШІРУЛІ';
    b.classList.toggle('on', TEACH_ON);
  });
}

document.addEventListener('click', e => {
  const t = e.target.closest('.teach-toggle');
  if (!t) return;
  TEACH_ON = !TEACH_ON;
  sfx.click();
  updateTeacherBar();
  toast('👁', TEACH_ON ? 'Мұғалім көрінісі қосылды' : 'Мұғалім көрінісі өшірілді');
});

function updateHUD() {
  if (!P) return;
  const lv = lvlOf(P.xp);
  const a = LEVELS[lv - 1];
  const b = LEVELS[lv] ?? (a + 1000);
  document.body.className = `world-${P.world || 1}`;

  $('#hudAva').innerHTML = myBotSVG();
  $('#hudName').textContent = P.name + (P.cls ? ` · ${P.cls}` : '');
  $('#hudRank').textContent = RANKS[lv - 1] || RANKS[RANKS.length - 1];
  $('#hudLvl').textContent = lv;
  $('#hudXpFill').style.width = clamp((P.xp - a) / (b - a) * 100, 0, 100) + '%';
  $('#hudXpText').textContent = lv >= LEVELS.length ? `${P.xp} XP · Максимум` : `${P.xp} / ${b} XP`;
  $('#hudCoins').textContent = P.coins;
  $('#hudGems').textContent = P.gems || 0;
  $('#hudEnergy').textContent = P.demo ? '∞' : (P.energy || 0);
  $('#hudStreak').textContent = P.streak;
  $('#hudStars').textContent = totalStars();
  $('#hudBagN').textContent = invUsed() + P.toys.length + P.clues.length;
  $('#demoPill').hidden = !P.demo;
  $('#mentorFabAva').innerHTML = robotSVG(MENTOR);

  const readyQuests = P.quests.list.filter(q => {
    const def = DAILY_QUESTS.find(x => x.id === q.id);
    return def && q.p >= def.n && !q.claimed;
  }).length;
  const qDot = $('#questDot');
  if (qDot) { qDot.hidden = !readyQuests; qDot.textContent = readyQuests; }

  const rs = $('#railStreak');
  if (rs) rs.innerHTML = `📅 <b>${P.loginStreak.count}/7 күн</b> кіру сериясы<br><small>Скидка деңгейі: −${shopLoyaltyPct()}%</small>`;

  if (P.coins >= 1000) award('rich');
  updateTeacherBar();
}

function showTab(tabId) {
  CURRENT_TAB = tabId;
  if (typeof ACTIVE_SERVICE !== 'undefined') ACTIVE_SERVICE = null;
  $$('#mainNav .nav-btn').forEach(b => b.classList.toggle('on', b.dataset.tab === tabId));
  const mapFn = {
    map: renderExpedition,
    modes: renderModesHub,
    top10: renderTop10Hub,
    atlas: renderAtlas,
    quests: renderQuests,
    shop: renderShop,
    bag: renderBag,
    chars: renderCharacters,
    ach: renderAchievements,
    leaders: renderLeaders,
    certs: renderCertificates
  };
  if (mapFn[tabId]) mapFn[tabId]();
  updateHUD();
  window.scrollTo(0, 0);
}

/* ---------------- КІРУ / ТІРКЕЛУ ЭКРАНЫ ---------------- */
let AUTH_UI = { tab: 'login', charId: 'falcon', selProfile: null };
function renderAuth() {
  const ps = profiles();
  if (!ps.length && AUTH_UI.tab === 'login') AUTH_UI.tab = 'reg';
  const showcase = ['cpu', 'motherboard', 'gpu', 'ram', 'ssd', 'keyboard'].map(id => DEVICES.find(d => d.id === id));

  $('#authView').innerHTML = `
    <div class="auth-hero">
      <div class="auth-kicker">⚙️ 7–8 сынып · Информатика · Шынайы фото-квест</div>
      <h1 class="auth-title">Техно-Академия <span>3D</span><br>Құрылғылар Квесті</h1>
      <p class="muted" style="font-size:1.05rem;max-width:58ch;margin:0">
        <b>ТЕРМО-ҚҰРТ</b> вирусы академияның суперкомпьютерін істен шығарды! Нақты компьютер бөлшектерінің
        фотосуреттерін танып, 4 әлемді арала, 8 ойын режимін өт, сандықтар мен тұзақтардан өтіп,
        <b>Құрылғылар Шебері</b> атан!
      </p>
      <div class="auth-mosaic">
        ${showcase.map(d => `<div class="mosaic-tile"><img src="${d.photo}" alt="${esc(d.name)}"><span>${d.emoji} ${esc(d.name)}</span></div>`).join('')}
      </div>
      <div class="auth-highlights">
        <span class="pill">📸 16+ реалды фото</span>
        <span class="pill good">🎮 8 геймификациялық режим</span>
        <span class="pill gold">🧰 4 сундук · ⚡ 4 тұзақ</span>
        <span class="pill violet">🚀 Авторлық Топ-10 қызмет</span>
      </div>
    </div>

    <div class="card auth-card">
      <div class="seg-tabs">
        <button class="${AUTH_UI.tab === 'login' ? 'on' : ''}" data-atab="login">Кіру</button>
        <button class="${AUTH_UI.tab === 'reg' ? 'on' : ''}" data-atab="reg">Тіркелу</button>
      </div>
      <div id="authFormHost"></div>
      <button class="btn violet lg wide" id="demoStartBtn">🎮 Демо-режим (Мұғалімге: бәрі ашық)</button>
      <p class="note">Барлық прогресс осы құрылғыдағы браузерде сақталады. Тіркелу тегін және лезде ашылады.</p>
    </div>
  `;

  $$('[data-atab]').forEach(b => b.onclick = () => { sfx.click(); AUTH_UI.tab = b.dataset.atab; renderAuth(); });
  $('#demoStartBtn').onclick = startDemoMode;

  const host = $('#authFormHost');
  if (AUTH_UI.tab === 'reg') {
    host.innerHTML = `<form id="regForm" style="display:grid;gap:12px" novalidate>
      <div class="field"><label for="regName">Аты-жөнің</label><input class="inp" id="regName" maxlength="22" placeholder="Мысалы: Нұрсұлтан" autocomplete="off"></div>
      <div class="row2">
        <div class="field"><label for="regCls">Сынып</label><input class="inp" id="regCls" maxlength="6" placeholder="7А" autocomplete="off"></div>
        <div class="field"><label for="regPin">PIN (4 цифр)</label><input class="inp" id="regPin" type="password" inputmode="numeric" maxlength="4" placeholder="1234" autocomplete="new-password"></div>
      </div>
      <div class="field">
        <label>Бастапқы 3D кейіпкеріңді таңда</label>
        <div class="char-pick-grid">
          ${CHARACTERS.slice(0, 3).map(c => `<button type="button" class="char-pick-btn ${AUTH_UI.charId === c.id ? 'on' : ''}" data-cid="${c.id}">
            ${bot3dHTML(c, null, 58)}<b>${c.name}</b><small class="muted">${c.perk}</small>
          </button>`).join('')}
        </div>
      </div>
      <p class="err" id="regErr" hidden></p>
      <button class="btn lg wide" type="submit">🚀 Ойынды бастау</button>
    </form>`;

    $$('[data-cid]', host).forEach(b => b.onclick = () => {
      sfx.click();
      AUTH_UI.charId = b.dataset.cid;
      $$('[data-cid]', host).forEach(x => x.classList.toggle('on', x === b));
    });
    $('#regForm').onsubmit = e => {
      e.preventDefault();
      const name = $('#regName').value.trim();
      const cls = $('#regCls').value.trim();
      const pin = $('#regPin').value.trim();
      const err = $('#regErr');
      if (name.length < 2) { err.hidden = false; err.textContent = 'Атыңды жаз (кемінде 2 әріп).'; sfx.bad(); shakeEl(err); return; }
      if (!/^\d{4}$/.test(pin)) { err.hidden = false; err.textContent = 'PIN дәл 4 цифрдан тұруы керек.'; sfx.bad(); shakeEl(err); return; }
      if (profiles().some(x => x.name.toLowerCase() === name.toLowerCase() && x.cls.toLowerCase() === cls.toLowerCase())) {
        err.hidden = false; err.textContent = 'Мұндай профиль бар! «Кіру» қойындысынан таңда.'; sfx.bad(); return;
      }
      P = newProfile({ name, cls, pin, charId: AUTH_UI.charId });
      saveP();
      enterApp(true);
    };
  } else {
    host.innerHTML = `<div style="display:grid;gap:12px">
      <div class="field">
        <label>Профиліңді таңда</label>
        <div class="profile-list">
          ${ps.map(p => `<button class="profile-row ${AUTH_UI.selProfile === p.id ? 'on' : ''}" data-pid="${p.id}">
            <div style="width:42px;height:46px">${robotSVG(p.charId, p.acc)}</div>
            <div><b>${esc(p.name)}</b><br><small class="muted">${esc(p.cls || '—')} · ${lvlOf(p.xp)}-деңгей · ${p.xp} XP</small></div>
            <span>${AUTH_UI.selProfile === p.id ? '✓' : '›'}</span>
          </button>`).join('')}
        </div>
      </div>
      <form id="loginForm" style="display:grid;gap:10px" ${AUTH_UI.selProfile ? '' : 'hidden'}>
        <div class="field"><label for="logPin">4 таңбалы PIN</label><input class="inp" id="logPin" type="password" inputmode="numeric" maxlength="4" placeholder="••••"></div>
        <p class="err" id="logErr" hidden></p>
        <button class="btn lg wide" type="submit">▶ Кіру</button>
      </form>
    </div>`;

    $$('[data-pid]', host).forEach(b => b.onclick = () => {
      sfx.click();
      AUTH_UI.selProfile = b.dataset.pid;
      renderAuth();
      setTimeout(() => { const inp = $('#logPin'); if (inp) inp.focus(); }, 40);
    });
    const lf = $('#loginForm');
    if (lf) lf.onsubmit = e => {
      e.preventDefault();
      const found = profiles().find(x => x.id === AUTH_UI.selProfile);
      const pin = $('#logPin').value.trim();
      if (!found || found.pin !== pin) {
        const er = $('#logErr'); er.hidden = false; er.textContent = 'PIN қате. Қайта тексер!'; sfx.bad(); shakeEl(er); return;
      }
      P = newProfile(found);
      enterApp(false);
    };
  }
}

function startDemoMode() {
  getAC(); sfx.unlock();
  const saved = store.get('hq_demo', null);
  P = newProfile(Object.assign({}, saved || {}, {
    id: 'demo', name: 'Демо Оқушы (Мұғалім)', cls: '7А', demo: true,
    coins: Math.max((saved && saved.coins) || 0, 5000),
    gems: Math.max((saved && saved.gems) || 0, 25),
    energy: 99,
    inv: (saved && saved.inv) || { shield: 3, keycard: 2, lens: 3, paste: 2, xp2: 2, coin2: 2 },
    coupons: Math.max((saved && saved.coupons) || 0, 3),
    accs: (saved && saved.accs && saved.accs.length) ? saved.accs : ['cap', 'glasses'],
    goldenUnlocked: true
  }));
  saveP();
  enterApp(true);
}

function enterApp(isWelcome) {
  getAC();
  $('#authView').hidden = true;
  $('#appShell').hidden = false;
  $('#playArena').hidden = true;
  $('#mentorFab').hidden = false;
  ensureDailyQuests();
  updateHUD();
  showTab('map');
  if (isWelcome) {
    sfx.win();
    confettiRain();
    setTimeout(() => openMentor('welcome'), 500);
  } else {
    toast('👋', `Қош келдің, ${P.name}!`, `${lvlOf(P.xp)}-деңгей · ${RANKS[lvlOf(P.xp) - 1]}`, 'good');
  }
}

/* ---------------- 4 ӘЛЕМ & 3D ЭКСПЕДИЦИЯ ДИОРАМА КАРТАСЫ ---------------- */
let EXP_ROT = { rx: 32, rz: -6, zoom: 1 };
let EXP_DRAG = null;
let EXP_BUSY = false;
let EXP_BONUS_XP = 1;

function worldUnlocked(wId) {
  if (P.demo || wId === 1) return true;
  const lv = lvlOf(P.xp);
  if (wId === 2) return !!P.worldBoss[1] || lv >= 3;
  if (wId === 3) return !!P.worldBoss[2] || lv >= 5;
  if (wId === 4) return !!P.worldBoss[3] || lv >= 7;
  return false;
}

function tower3dHTML(cls, label, x, y, w, d, h, col, spinFan = false) {
  return `<div class="tower3d ${cls}" style="left:${x}%;top:${y}%;--tw:${w}px;--td:${d}px;--th:${h}px;--tc:${col}">
    <div class="t3-side t3-s"></div>
    <div class="t3-side t3-e"></div>
    <div class="t3-side t3-w"></div>
    <div class="t3-side t3-n"></div>
    <div class="t3-roof">${spinFan ? '<span class="t3-fan">🌀</span>' : ''}<span>${label}</span></div>
  </div>`;
}

function renderExpedition() {
  const w = P.world || 1;
  const W = WORLDS[w - 1];
  const curNode = P.nodePos[w] || 0;
  const nextIds = EXP_NODES[curNode].next || [0];
  const curObj = EXP_NODES[curNode];

  const radarPillsHTML = EXP_NODES.map((n, idx) => {
    const isCur = idx === curNode;
    const isReach = nextIds.includes(idx);
    const isDone = idx < curNode;
    const cls = [
      'island-radar-chip',
      isCur ? 'cur' : '',
      isReach ? 'reachable' : '',
      isDone ? 'done' : '',
      n.type === 'mode:boss' ? 'boss' : ''
    ].join(' ');
    return `<button class="${cls}" data-node="${idx}" title="${n.label}">
      <span class="irc-ic">${n.icon}</span>
      <span class="irc-txt">${idx + 1}. ${n.label}</span>
    </button>`;
  }).join('');

  $('#mainContent').innerHTML = `
    ${chipHTML('map')}
    <div class="worlds-bar">
      ${WORLDS.map(x => {
        const open = worldUnlocked(x.id);
        return `<button class="world-pill ${x.id === w ? 'on' : ''}" data-world="${x.id}" ${open ? '' : 'disabled'}>
          <span class="wic">${open ? x.icon : '🔒'}</span>
          <div><b>${x.id}-Әлем: ${x.name}</b><small>${open ? `3D Архипелаг · Сыйлық ×${x.mult}` : x.unlockText}</small></div>
        </button>`;
      }).join('')}
    </div>

    <div class="card story-banner">
      <div style="width:72px;height:72px">${bot3dHTML(MENTOR, null, 72)}</div>
      <div>
        <span class="lbl">${W.icon} ${W.name} · 360° 3D ҚАЛҚЫМАЛЫ АРАЛДАР ЭКСПЕДИЦИЯСЫ</span>
        <p style="margin:3px 0 0;font-weight:700">${W.desc} 3D аралдарды <b>360° айналдырып</b> қара, жарқыраған көпірлермен келесі аралға секір!</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn gold" id="expStepBtn">⚡ Алға секіру (🔋 1)</button>
        <button class="btn violet" id="quickDrumBtn">🎰 3D Барабан</button>
      </div>
    </div>

    <div class="exp-controls">
      <span class="pill">🏝️ Ағымдағы 3D Арал: <b>${curObj.icon} ${curObj.label}</b></span>
      <span class="pill good">➡️ Келесі арал: ${nextIds.map(i => EXP_NODES[i].label).join(' / ')}</span>
      <button class="btn sm" id="quickTrialBtn">🎮 Интерактивті Тапсырма (8)</button>
      <button class="btn sm ghost" id="quickSlotBtn">🎰 Слот-Барабан</button>
      <button class="btn sm ghost" id="quickChestBtn">🧰 3D Сундук</button>
      <button class="btn sm ghost" id="quickAtlasBtn">📸 Фото-Атлас</button>
    </div>

    <div class="exp-islands-viewport" id="expStage">
      <div class="exp-hud-overlay">
        <span class="exp-angle-pill">🧭 360° Орбита: <b id="expCamDeg">18°</b></span>
        <div class="exp-cam-btns">
          <button class="icon-btn" id="expAutoOrbitBtn" title="360° Авто-айналдыру">🔄 Авто-360°</button>
          <button class="icon-btn" data-erot="left" title="Солға 45° бұру">⟲ 45°</button>
          <button class="icon-btn" data-erot="right" title="Оңға 45° бұру">⟳ 45°</button>
          <button class="icon-btn" data-erot="up" title="Үстінен қарау">⬆️ Биіктік</button>
          <button class="icon-btn" data-erot="zin" title="Жақындату">🔍+</button>
          <button class="icon-btn" data-erot="zout" title="Алыстату">🔍−</button>
          <button class="icon-btn" data-erot="reset" title="Бастапқы ракурс">⌂ Ортаға</button>
        </div>
      </div>

      <canvas id="islands3dCanvas" width="1120" height="540"></canvas>

      <div class="exp-radar-bar">
        <div class="exp-radar-title">🗺️ 3D Аралдар Тізбегі (тікелей 3D аралды немесе төмендегі белгіні бас):</div>
        <div class="exp-radar-scroll">${radarPillsHTML}</div>
      </div>
    </div>

    <div class="section-head" style="margin-top:22px">
      <h2>🎮 Осы әлемнің негізгі 3D және интерактивті ойындары</h2>
      <button class="btn sm ghost" id="allModesLink">Барлық 8 режим ➜</button>
    </div>
    <div class="modes-grid">
      ${W.modes.map(mid => modeCardHTML(MODES.find(m => m.id === mid))).join('')}
      ${modeCardHTML(MODES.find(m => m.id === 'boss3d'))}
    </div>
  `;

  const handleIslandSelect = id => {
    if (EXP_BUSY) return;
    if (nextIds.includes(id)) moveToNode(id);
    else if (id === curNode) triggerNodeEvent(EXP_NODES[id]);
    else { sfx.click(); toast('🏝️', EXP_NODES[id].label, 'Бұл 3D аралға жету үшін алдымен көршілес көпірден өт!'); }
  };

  const ctrl = createIslandsExpedition3D($('#islands3dCanvas'), {
    worldId: w,
    nodes: EXP_NODES,
    curNode,
    nextIds,
    charId: P.charId || 'falcon',
    accId: P.acc || null,
    onIslandClick: handleIslandSelect
  });

  $$('[data-world]').forEach(b => b.onclick = () => {
    if (EXP_BUSY) return;
    sfx.whoosh();
    P.world = +b.dataset.world;
    saveP(); updateHUD(); renderExpedition();
  });

  $$('[data-node]').forEach(b => b.onclick = () => handleIslandSelect(+b.dataset.node));

  $('#expStepBtn').onclick = () => {
    if (EXP_BUSY) return;
    if (nextIds.length > 1) openForkModal(nextIds);
    else moveToNode(nextIds[0]);
  };
  $('#quickTrialBtn').onclick = () => { sfx.click(); openInteractiveTrial(W.mult); };
  $('#quickDrumBtn').onclick = () => { sfx.click(); openWheelModal(true, 'drum'); };
  $('#quickSlotBtn').onclick = () => { sfx.click(); openWheelModal(true, 'slots'); };
  $('#quickChestBtn').onclick = () => { sfx.click(); openChestModal(pick(['bronze', 'silver', 'gold', 'mimic']), true); };
  $('#quickAtlasBtn').onclick = () => { sfx.click(); showTab('atlas'); };
  $('#allModesLink').onclick = () => { sfx.click(); showTab('modes'); };
  $$('[data-play-mode]').forEach(b => b.onclick = () => launchMode(b.dataset.playMode));

  const autoBtn = $('#expAutoOrbitBtn');
  if (autoBtn && ctrl) {
    autoBtn.onclick = () => {
      sfx.click();
      const on = ctrl.toggleAutoOrbit();
      autoBtn.classList.toggle('on', on);
    };
  }
  $$('[data-erot]').forEach(b => b.onclick = () => {
    if (!ctrl) return;
    sfx.click();
    const k = b.dataset.erot;
    if (k === 'left') ctrl.rotateBy(-Math.PI / 4, 0);
    if (k === 'right') ctrl.rotateBy(Math.PI / 4, 0);
    if (k === 'up') ctrl.rotateBy(0, ctrl.state.pitch > 0.65 ? -0.28 : 0.22);
    if (k === 'zin') ctrl.zoomBy(0.14);
    if (k === 'zout') ctrl.zoomBy(-0.14);
    if (k === 'reset') ctrl.resetView();
  });
}

function openForkModal(nextIds) {
  const sh = openModal('fork', `
    <h2 style="margin-bottom:8px">🔀 3D Аралдар Айрығы! Қай көпірді таңдайсың?</h2>
    <p class="muted">Сол көпір — тұрақты зертхана аралы; оң көпір — құпия Мимик-сандық аралы (үлкен олжа немесе тосын тұзақ)!</p>
    <div class="row2" style="margin-top:14px">
      ${nextIds.map(id => {
        const n = EXP_NODES[id];
        return `<button class="card" style="text-align:center;border:2px solid var(--accent);cursor:pointer" data-fork="${id}">
          <div style="font-size:2.4rem">${n.icon}</div>
          <h3>${n.label}</h3>
          <small class="muted">${id === 7 ? 'Тәуекелді төте арал!' : 'Қауіпсіз зертхана аралы'}</small>
        </button>`;
      }).join('')}
    </div>
  `, { narrow: true });
  $$('[data-fork]', sh).forEach(b => b.onclick = () => { closeModal('fork'); moveToNode(+b.dataset.fork); });
}

async function moveToNode(targetId) {
  if (EXP_BUSY) return;
  if (!P.demo && (P.energy || 0) <= 0) {
    sfx.bad();
    toast('🔋', 'Энергия таусылды!', 'Дүкеннен 🔋 батарея ал немесе Ойындар бөлімінен қуат жина!');
    return;
  }
  EXP_BUSY = true;
  const prevId = P.nodePos[P.world] || 0;
  if (!P.demo) P.energy--;
  P.nodePos[P.world] = targetId;
  const node = EXP_NODES[targetId];
  if (typeof EXP_ISLANDS_CTRL !== 'undefined' && EXP_ISLANDS_CTRL) {
    EXP_ISLANDS_CTRL.animateJump(prevId, targetId, 520);
  }
  sfx.step();
  await sleep(540);
  saveP(); updateHUD();
  triggerNodeEvent(node);
}

/* ---------------- ИНТЕРАКТИВТІ ТАПСЫРМАЛАР (ПРОСТО ТАК СҰРАҚТАР ЕМЕС!) ---------------- */
function triggerNodeEvent(node) {
  const wMult = WORLDS[(P.world || 1) - 1].mult;
  if (node.type === 'start') {
    const bonus = Math.round(50 * wMult);
    P.coins += bonus; P.energy = Math.min(25, (P.energy || 0) + 2);
    sfx.coin();
    openModal('ev', `<div style="text-align:center">
      <div style="font-size:3.5rem">🏁</div><h2>Базаға оралдың!</h2>
      <p>Қуат қалпына келді: <b>+${bonus} 🪙</b> және <b>+2 🔋</b>!</p>
      <button class="btn lg" id="evDone">Жалғастыру ➜</button></div>`, { narrow: true, closable: false });
    $('#evDone').onclick = finishNodeEvent;
  } else if (node.type === 'fork') {
    EXP_BUSY = false; renderExpedition();
  } else if (node.type === 'quiz') {
    openInteractiveTrial(wMult);
  } else if (node.type.startsWith('chest:')) {
    openChestModal(node.type.split(':')[1], false);
  } else if (node.type.startsWith('trap:')) {
    openTrapModal(node.type.split(':')[1], false);
  } else if (node.type === 'wheel') {
    openWheelModal(false, 'drum');
  } else if (node.type === 'mode:a') {
    const mId = pick(WORLDS[(P.world || 1) - 1].modes);
    const m = MODES.find(x => x.id === mId);
    const sh = openModal('ev', `<div style="text-align:center">
      <div style="font-size:3.6rem">${m.icon}</div><h2>Экспедиция миссиясы: ${m.name}</h2>
      <p class="muted">${m.desc}</p><span class="pill gold">Экспедиция бонусы: +35% XP!</span>
      <div style="margin-top:14px;display:flex;gap:10px;justify-content:center">
        <button class="btn lg" id="goMission">▶ Бастау</button>
        <button class="btn ghost" id="evDone">Өткізіп жіберу</button>
      </div></div>`, { narrow: true, closable: false });
    $('#goMission', sh).onclick = () => { EXP_BONUS_XP = 1.35; closeModal('ev'); EXP_BUSY = false; launchMode(m.id); };
    $('#evDone', sh).onclick = finishNodeEvent;
  } else if (node.type === 'mode:boss') {
    const sh = openModal('ev', `<div style="text-align:center">
      <div style="font-size:3.8rem">🐉</div><h2>ОМЕГА-ГЛИТЧ 3D Боссы алдыңда!</h2>
      <p class="muted">3D Боссты жеңсең, келесі Әлем ашылады және +250 🪙 аласың!</p>
      <div style="margin-top:14px;display:flex;gap:10px;justify-content:center">
        <button class="btn bad lg" id="goBoss">⚔️ 3D Шайқасқа кіру</button>
        <button class="btn ghost" id="evDone">Кейін</button>
      </div></div>`, { narrow: true, closable: false });
    $('#goBoss', sh).onclick = () => { EXP_BONUS_XP = 1.5; closeModal('ev'); EXP_BUSY = false; launchMode('boss3d'); };
    $('#evDone', sh).onclick = finishNodeEvent;
  }
}

function finishNodeEvent() {
  closeModal('ev'); setCtx(null); EXP_BUSY = false;
  saveP(); updateHUD();
  if (CURRENT_TAB === 'map') renderExpedition();
  checkLevelUps();
}

/* 8 ТҮРЛІ ГЕЙМИФИКАЦИЯЛЫҚ ИНТЕРАКТИВТІ ТАПСЫРМА (А/В/С/D ЖОҚ!) */
let LAST_TRIAL_KIND = -1;
function openInteractiveTrial(wMult = 1, forcedKind = null) {
  const kind = forcedKind !== null ? forcedKind : ((LAST_TRIAL_KIND + 1 + Math.floor(Math.random() * 3)) % 8);
  LAST_TRIAL_KIND = kind;
  const trialTabs = ['🧩 Слот', '⚖️ Таразы', '🔤 Сөз', '🔬 Тақша', '🔋 Ватт', '🚀 Саты', '🎛️ Герц', '👾 Вирус'];
  const switcherHTML = `<div class="subtabs" style="margin-bottom:10px">${trialTabs.map((t, idx) => `<button class="${idx === kind ? 'on' : ''}" data-tkind="${idx}">${t}</button>`).join('')}</div>`;
  const bindSwitcher = sh => {
    $$('[data-tkind]', sh).forEach(b => b.onclick = () => { sfx.click(); openInteractiveTrial(wMult, +b.dataset.tkind); });
  };
  const rewardWin = (c, sh, msg) => {
    P.coins += c; P.stats.correct++; P.streak++; trackQuest('correct'); award('first');
    sfx.good(); if (typeof showBanner3D === 'function' && P.streak >= 2) showBanner3D(`КОМБО ×${P.streak}!`, `+${c} 🪙 КРЕМНИЙ ТИЫНЫ`);
    $('#eqFb', sh).innerHTML = `<div class="fb-box ok"><b>✅ ${msg} (+${c} 🪙)</b></div><button class="btn" style="margin-top:8px" id="evDone">Алға ➜</button>`;
    $('#evDone', sh).onclick = finishNodeEvent;
  };
  const rewardFail = (sh, msg) => {
    P.stats.wrong++; P.streak = 0; sfx.bad();
    $('#eqFb', sh).innerHTML = `<div class="fb-box bad"><b>❌ ${msg}</b></div><button class="btn" style="margin-top:8px" id="evDone">Түсіндім ➜</button>`;
    $('#evDone', sh).onclick = finishNodeEvent;
  };

  if (kind === 0) {
    // 1. ФОТО-СЛОТҚА ОРНАТУ
    const target = pick(DEVICES);
    const others = shuffle(DEVICES.filter(d => d.id !== target.id)).slice(0, 2);
    const cards = shuffle([target, ...others]);
    setCtx({ ans: `${target.emoji} ${target.name}`, hint: target.summary, steps: `<p>${target.summary}</p>` });

    const sh = openModal('ev', `${switcherHTML}
      <span class="pill">🧩 #1 Интерактивті Слот</span>
      <h3 style="margin-top:6px">Слотқа сәйкес реалды құрылғыны орнат!</h3>
      <div class="target-slot-box">
        <div class="lbl">МАҚСАТТЫ СЛОТ</div>
        <div style="font-size:1.06rem;font-weight:900;margin:4px 0">«${target.summary}»</div>
        <span class="pill gold">Порт/Стандарт: ${target.port}</span>
      </div>
      <div class="cards-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px">
        ${cards.map(c => `<button class="card photo-tap-card ${teachActive() && c.id === target.id ? 'teach-mark' : ''}" data-pslot="${c.id}">
          <div class="hw-photo-wrap"><img src="${c.photo}" alt=""><span class="hw-badge-emoji">${c.emoji}</span></div>
          <b>${c.name}</b>
        </button>`).join('')}
      </div>
      <div id="eqFb" style="margin-top:12px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    $$('[data-pslot]', sh).forEach(b => b.onclick = () => {
      $$('[data-pslot]', sh).forEach(x => x.disabled = true); setCtx(null);
      const ok = b.dataset.pslot === target.id;
      recordSkill('Құрылғыны анықтау', ok);
      if (ok) { burstEl(b, { n: 55 }); rewardWin(Math.round(55 * wMult), sh, `Слотқа дәл отырды: ${target.name}!`); }
      else { const picked = DEVICES.find(x => x.id === b.dataset.pslot); shakeEl(b); rewardFail(sh, `Слот сәйкес емес! ${picked.name} — ${picked.summary}`); }
    });
  } else if (kind === 1) {
    // 2. ШЫНДЫҚ ТАРАЗЫСЫ
    const d = pick(DEVICES);
    const isTrue = Math.random() < 0.55;
    const wrongDev = pick(DEVICES.filter(x => x.id !== d.id));
    const statement = isTrue ? `<b>${d.name}</b> — ${d.summary}` : `<b>${d.name}</b> құрылғысының негізгі қызметі: «${wrongDev.summary}»`;
    setCtx({ ans: isTrue ? 'ШЫН ✅' : 'ЖАЛҒАН ❌', hint: d.summary, steps: `<p>${d.name}: ${d.summary}</p>` });

    const sh = openModal('ev', `${switcherHTML}
      <span class="pill violet">⚖️ #2 Детектор-Таразы</span>
      <div style="display:flex;gap:14px;align-items:center;margin:10px 0;flex-wrap:wrap">
        <img src="${d.photo}" alt="" style="width:120px;height:82px;object-fit:cover;border-radius:12px;border:2px solid var(--line)">
        <p style="flex:1;margin:0;font-weight:800;font-size:1.02rem">${statement}</p>
      </div>
      <div class="lie-gauge"><div class="lie-needle" id="lieNeedle"></div></div>
      <div class="row2" style="margin-top:12px">
        <button class="btn good lg ${teachActive() && isTrue ? 'teach-mark' : ''}" data-lie="true">✅ ШЫНДЫҚ</button>
        <button class="btn bad lg ${teachActive() && !isTrue ? 'teach-mark' : ''}" data-lie="false">❌ ЖАЛҒАН</button>
      </div>
      <div id="eqFb" style="margin-top:12px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    $$('[data-lie]', sh).forEach(b => b.onclick = () => {
      $$('[data-lie]', sh).forEach(x => x.disabled = true); setCtx(null);
      const pickBool = b.dataset.lie === 'true';
      $('#lieNeedle', sh).style.transform = `rotate(${pickBool ? 55 : -55}deg)`;
      const ok = pickBool === isTrue;
      recordSkill('Салыстыру және логика', ok);
      if (ok) { burstEl(b, { n: 45 }); rewardWin(Math.round(50 * wMult), sh, `Дәл анықтадың! ${d.summary}`); }
      else { shakeEl($('.lie-gauge', sh)); rewardFail(sh, `Детектор шатасты! Дұрысы: ${d.name} — ${d.summary}`); }
    });
  } else if (kind === 2) {
    // 3. ТЕРМИН ҚҰРАСТЫРҒЫШ
    const terms = [
      { word: 'ПРОЦЕССОР', dev: 'cpu', clue: 'Компьютердің басты есептеу «миы»' },
      { word: 'МОНИТОР', dev: 'monitor', clue: 'Ақпаратты экранға шығаратын құрылғы' },
      { word: 'СКАНЕР', dev: 'scanner', clue: 'Қағаздағы суретті компьютерге енгізеді' },
      { word: 'ПРИНТЕР', dev: 'printer', clue: 'Құжатты қағазға басып шығарады' },
      { word: 'РОУТЕР', dev: 'router', clue: 'Wi-Fi және интернет тарататын құрылғы' },
      { word: 'ТІНТУІР', dev: 'mouse', clue: 'Меңзерді басқаратын енгізу құрылғысы' }
    ];
    const t = pick(terms);
    const devObj = DEVICES.find(x => x.id === t.dev);
    const letters = shuffle(t.word.split('').map((ch, idx) => ({ ch, id: idx, used: false })));
    let built = [];
    setCtx({ ans: t.word, hint: t.clue, steps: `<p>${t.clue} → <b>${t.word}</b></p>` });

    const sh = openModal('ev', `${switcherHTML}
      <span class="pill gold">🔤 #3 Сөз Құрастырғыш</span>
      <div style="display:flex;gap:12px;align-items:center;margin:10px 0">
        <img src="${devObj.photo}" alt="" style="width:96px;height:66px;object-fit:cover;border-radius:10px;border:2px solid var(--line)">
        <div><b>Фотодағы құрылғы атауын әріптерден жина:</b><br><small class="muted">${t.clue}</small></div>
      </div>
      <div class="word-slots" id="wSlots"></div>
      <div class="word-tiles" id="wTiles"></div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="btn sm ghost" id="wReset">↺ Тазалау</button></div>
      <div id="eqFb" style="margin-top:10px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    function drawWord() {
      $('#wSlots', sh).innerHTML = t.word.split('').map((_, i) => `<span class="w-slot ${built[i] ? 'filled' : ''}">${built[i] ? built[i].ch : ''}</span>`).join('');
      $('#wTiles', sh).innerHTML = letters.map((l, i) => `<button class="w-tile" data-wt="${i}" ${l.used ? 'disabled' : ''}>${l.ch}</button>`).join('');
      $$('[data-wt]', sh).forEach(b => b.onclick = () => {
        const l = letters[+b.dataset.wt];
        if (l.used) return;
        l.used = true; built.push(l); sfx.key(); drawWord();
        if (built.length === t.word.length) {
          const ansStr = built.map(x => x.ch).join('');
          setCtx(null); $$('[data-wt]', sh).forEach(x => x.disabled = true); $('#wReset', sh).disabled = true;
          if (ansStr === t.word) { burstEl($('#wSlots', sh), { n: 55 }); rewardWin(Math.round(65 * wMult), sh, `Тамаша! ${t.word}!`); }
          else { shakeEl($('#wSlots', sh)); rewardFail(sh, `Сөз дұрыс жиналмады (${ansStr}). Дұрысы: ${t.word}`); }
        }
      });
    }
    $('#wReset', sh).onclick = () => { letters.forEach(l => l.used = false); built = []; sfx.click(); drawWord(); };
    drawWord();
  } else if (kind === 3) {
    // 4. АНАЛЫҚ ТАҚШАДА НҮКТЕ ТАП
    const targetPin = pick(XRAY_PINS);
    setCtx({ ans: `Нүкте #${targetPin.label}: ${targetPin.title}`, hint: targetPin.text, steps: `<p>${targetPin.text}</p>` });
    const sh = openModal('ev', `${switcherHTML}
      <span class="pill">🔬 #4 Аналық Тақша Инспекторы</span>
      <h3 style="margin-top:6px">Фотодан «${targetPin.title}» орнын басып көрсет!</h3>
      <div class="xray-board" style="max-width:430px;margin-top:8px">
        <img src="${PC_INTERIOR_PHOTO}" alt="Аналық тақша">
        ${XRAY_PINS.map(p => `<button class="hotspot-pin ${teachActive() && p.id === targetPin.id ? 'teach-mark' : ''}" data-epin="${p.id}" style="left:${p.x}%;top:${p.y}%">${p.label}</button>`).join('')}
      </div>
      <div id="eqFb" style="margin-top:10px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    $$('[data-epin]', sh).forEach(b => b.onclick = () => {
      $$('[data-epin]', sh).forEach(x => x.disabled = true); setCtx(null);
      const ok = b.dataset.epin === targetPin.id;
      recordSkill('CPU және Аналық тақша', ok);
      if (ok) { b.style.background = 'var(--good)'; burstEl(b, { n: 45 }); rewardWin(Math.round(60 * wMult), sh, targetPin.text); }
      else { b.style.background = 'var(--bad)'; shakeEl(b); rewardFail(sh, `Бұл басқа слот. Дұрыс нүкте — #${targetPin.label}: ${targetPin.text}`); }
    });
  } else if (kind === 4) {
    // 5. 🔋 ҚУАТ БАЛАНСЫ: ВАТТ-РЕГУЛЯТОР (Interactive Power Slider!)
    const targetMin = 650, targetMax = 800;
    setCtx({ ans: '650 Вт – 800 Вт аралығы', hint: 'Ryzen 9 (170Вт) + RTX GPU (320Вт) + жүйе үшін кемінде 650–750 Вт PSU қажет.', steps: '<p>Қуат қорымен 700–750 Вт ең қауіпсіз аймақ.</p>' });
    const sh = openModal('ev', `${switcherHTML}
      <span class="pill gold">🔋 #5 Қуат Регуляторы</span>
      <h3 style="margin-top:6px">Ойын компьютеріне (CPU 170Вт + GPU 320Вт + Периферия 90Вт) қауіпсіз PSU қуатын сырғытпамен орнат!</h3>
      <div style="display:flex;gap:8px;justify-content:center;margin:10px 0">
        <img src="assets/photos/cpu.jpg" style="width:74px;height:52px;object-fit:cover;border-radius:8px" alt="">
        <img src="assets/photos/gpu.jpg" style="width:74px;height:52px;object-fit:cover;border-radius:8px" alt="">
        <img src="assets/photos/psu.jpg" style="width:74px;height:52px;object-fit:cover;border-radius:8px" alt="">
      </div>
      <div class="card" style="text-align:center;background:var(--surface-alt)">
        <div style="font-family:var(--f-d);font-weight:900;font-size:2rem;color:var(--accent)" id="wattVal">450 Вт</div>
        <input type="range" id="wattRange" min="300" max="950" step="25" value="450" style="width:100%;margin:10px 0">
        <small class="muted">Тым аз қуат — өшіп қалады, тым көп — артық шығын (Оңтайлы: 650–800 Вт)</small>
      </div>
      <button class="btn lg wide" style="margin-top:10px" id="wattLockBtn">⚡ Қуатты бекіту</button>
      <div id="eqFb" style="margin-top:10px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    const rng = $('#wattRange', sh), wv = $('#wattVal', sh);
    rng.oninput = () => {
      const v = +rng.value;
      wv.textContent = v + ' Вт';
      wv.style.color = (v >= targetMin && v <= targetMax) ? 'var(--good)' : 'var(--bad)';
      sfx.tick();
    };
    $('#wattLockBtn', sh).onclick = () => {
      const v = +rng.value; rng.disabled = true; $('#wattLockBtn', sh).disabled = true; setCtx(null);
      if (v >= targetMin && v <= targetMax) { burstEl(wv, { n: 55 }); rewardWin(Math.round(65 * wMult), sh, `${v} Вт — мінсіз қуат балансы!`); }
      else rewardFail(sh, `${v} Вт сәйкес емес! Оңтайлы PSU қуаты: 650–800 Вт.`);
    };
  } else if (kind === 5) {
    // 6. 🚀 ЖЫЛДАМДЫҚ САТЫСЫ (4-Photo Speed Rank Sequencer!)
    const order = [
      { id: 'hdd', label: 'HDD (~120 МБ/с)', rank: 1 },
      { id: 'usb_flash', label: 'USB Флешка (~150 МБ/с)', rank: 2 },
      { id: 'ssd', label: 'NVMe SSD (~7000 МБ/с)', rank: 3 },
      { id: 'ram', label: 'RAM Жедел жады (~50 000 МБ/с)', rank: 4 }
    ];
    const items = shuffle(order.map(o => ({ ...o, dev: DEVICES.find(d => d.id === o.id) })));
    let picked = [];
    setCtx({ ans: '1) HDD → 2) USB Флешка → 3) NVMe SSD → 4) RAM', hint: 'Ең баяу механикалық дискіден ең жылдам жедел жадыға қарай бас!', steps: '<p>HDD &lt; USB Флешка &lt; NVMe SSD &lt; RAM</p>' });

    const sh = openModal('ev', `${switcherHTML}
      <span class="pill good">🚀 #6 Жылдамдық Сатысы</span>
      <h3 style="margin-top:6px">4 жады құрылғысын ең БАЯУЫНАН ең ЖЫЛДАМЫНА қарай (1 → 2 → 3 → 4) ретімен бас!</h3>
      <div class="cards-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px" id="seqGrid"></div>
      <div id="eqFb" style="margin-top:10px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    function drawSeq() {
      $('#seqGrid', sh).innerHTML = items.map((it, i) => {
        const pos = picked.indexOf(it.rank);
        return `<button class="card photo-tap-card" data-seq="${i}" style="border-color:${pos >= 0 ? 'var(--good)' : 'var(--line)'}">
          <div class="hw-photo-wrap"><img src="${it.dev.photo}" alt=""><span class="hw-badge-emoji">${pos >= 0 ? `✅ #${pos + 1}` : it.dev.emoji}</span></div>
          <b>${it.dev.name}</b>
        </button>`;
      }).join('');
      $$('[data-seq]', sh).forEach(b => b.onclick = () => {
        const it = items[+b.dataset.seq];
        if (picked.includes(it.rank)) return;
        picked.push(it.rank); sfx.slot(); drawSeq();
        if (picked.length === 4) {
          setCtx(null); $$('[data-seq]', sh).forEach(x => x.disabled = true);
          const ok = picked.every((v, idx) => v === idx + 1);
          if (ok) { fireworks(1200); rewardWin(Math.round(70 * wMult), sh, 'Керемет! HDD → USB → NVMe SSD → RAM!'); }
          else rewardFail(sh, 'Реті шатасты! Дұрыс өсу реті: 1) HDD → 2) USB Флешка → 3) NVMe SSD → 4) RAM.');
        }
      });
    }
    drawSeq();
  } else if (kind === 6) {
    // 7. 🎛️ ЖИІЛІК ОСЦИЛЛОГРАФЫ (Live 3D Oscilloscope Wave Tuner!)
    const presets = [
      { label: '60 Гц (Кеңсе мониторы)', dev: 'monitor', target: 0 },
      { label: '144 Гц (Ойын мониторы)', dev: 'monitor', target: 1 },
      { label: '3.6 ГГц (Базалық CPU)', dev: 'cpu', target: 2 },
      { label: '5.4 ГГц (Турбо Ryzen 9 CPU)', dev: 'cpu', target: 3 }
    ];
    const p = pick(presets);
    const devObj = DEVICES.find(d => d.id === p.dev);
    let curIdx = (p.target + 2) % 4;
    setCtx({ ans: p.label, hint: 'Төмендегі 4 жиілік батырмасын басып, жасыл толқынды сұр контурмен беттестір!', steps: `<p>${p.label}</p>` });

    const sh = openModal('ev', `${switcherHTML}
      <span class="pill violet">🎛️ #7 Жиілік Осциллографы</span>
      <div style="display:flex;gap:12px;align-items:center;margin:8px 0">
        <img src="${devObj.photo}" style="width:84px;height:58px;object-fit:cover;border-radius:10px" alt="">
        <div><b>Толқын жиілігін «${p.label}» мәніне дәл келтір!</b><br><small class="muted">Сұр үзік сызықпен беттескенде толқын жасыл түске боялады.</small></div>
      </div>
      <canvas id="oscCanvas" width="440" height="120" style="width:100%;border-radius:14px;border:2px solid #334155"></canvas>
      <div class="row2" style="margin-top:10px">
        ${presets.map((pr, idx) => `<button class="btn sm ${idx === curIdx ? '' : 'ghost'} ${teachActive() && idx === p.target ? 'teach-mark' : ''}" data-osc="${idx}">${pr.label}</button>`).join('')}
      </div>
      <button class="btn good lg wide" style="margin-top:10px" id="oscLock">📡 Сигналды бекіту</button>
      <div id="eqFb" style="margin-top:10px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    if (typeof initOscilloscopeCanvas === 'function') initOscilloscopeCanvas($('#oscCanvas', sh), () => curIdx, p.target);
    $$('[data-osc]', sh).forEach(b => b.onclick = () => {
      curIdx = +b.dataset.osc; sfx.tick();
      $$('[data-osc]', sh).forEach((x, idx) => x.classList.toggle('ghost', idx !== curIdx));
    });
    $('#oscLock', sh).onclick = () => {
      $('#oscLock', sh).disabled = true; setCtx(null);
      if (curIdx === p.target) { burstEl($('#oscCanvas', sh), { n: 55 }); rewardWin(Math.round(65 * wMult), sh, `Сигнал синхрондалды: ${p.label}!`); }
      else rewardFail(sh, `Жиілік сәйкес келмеді. Керегі: ${p.label}`);
    };
  } else {
    // 8. 👾 АНТИВИРУС СКАНЕРІ (Interactive Bug Zapper on Real Hardware Photo!)
    const d = pick(DEVICES);
    let bugsLeft = 4;
    setCtx({ ans: 'Фото үстіндегі 4 👾 вирусты шерт!', hint: 'Барлық 4 жыпылықтаған 👾 белгісін басып тазарт!', steps: `<p>${d.name} вирустан тазартылды!</p>` });

    const sh = openModal('ev', `${switcherHTML}
      <span class="pill bad">👾 #8 Кибер-Залалсыздандыру</span>
      <h3 style="margin-top:6px"><b>${d.name}</b> фотосына жабысқан 4 вирус-глитчті (👾) лазермен жой! (<span id="bugCnt">4</span> қалды)</h3>
      <div class="xray-board" style="max-width:420px;margin-top:8px;position:relative">
        <img src="${d.photo}" alt="">
        ${[
          { x: 24, y: 32 }, { x: 72, y: 28 }, { x: 48, y: 64 }, { x: 76, y: 72 }
        ].map((pos, i) => `<button class="bug-target" data-bug="${i}" style="left:${pos.x}%;top:${pos.y}%">👾</button>`).join('')}
      </div>
      <div id="eqFb" style="margin-top:10px"></div>
    `, { closable: false });
    bindSwitcher(sh);
    $$('[data-bug]', sh).forEach(b => b.onclick = () => {
      if (b.disabled) return;
      b.disabled = true; b.textContent = '💥'; b.style.opacity = '0.2';
      bugsLeft--; $('#bugCnt', sh).textContent = bugsLeft;
      sfx.laser(); burstEl(b, { n: 28 });
      if (bugsLeft <= 0) {
        setCtx(null);
        rewardWin(Math.round(60 * wMult), sh, `${d.name} толық тазартылды!`);
      }
    });
  }
}

/* ==================== 3D КӨЛЕМДІ СУНДУКТАР ==================== */
function grantChestLoot(kind) {
  const out = [];
  if (kind === 'bronze') {
    const c = rnd(45, 85); P.coins += c; out.push(`🪙 +${c} тиын`);
    if (Math.random() < 0.5) { P.energy = Math.min(25, (P.energy || 0) + 2); out.push('🔋 +2 энергия'); }
    else { const it = pick(['lens', 'paste', 'shield']); addItem(it); const def = SHOP_ITEMS.find(x => x.id === it); out.push(`${def.ic} ${def.n}`); }
  } else if (kind === 'silver') {
    const c = rnd(95, 160); P.coins += c; P.gems = (P.gems || 0) + 2; out.push(`🪙 +${c} тиын`, '💎 +2 квантум-чип');
    if (Math.random() < 0.5) { P.coupons = (P.coupons || 0) + 1; out.push('🏷️ −30% Дүкен купоны'); }
    else out.push(grantToy(false));
  } else if (kind === 'gold') {
    const c = rnd(180, 280); P.coins += c; P.gems = (P.gems || 0) + 3; addXP(100);
    out.push(`🪙 +${c} тиын`, '💎 +3 квантум-чип', '⭐ +100 XP', grantToy(true), grantClue());
  } else if (kind === 'mimic') {
    award('mimic');
    if (Math.random() < 0.58) {
      const c = rnd(260, 400); P.coins += c; P.gems = (P.gems || 0) + 4;
      out.push('🎉 МИМИК ЖЕҢІЛДІ! 3× ДЖЕКПОТ:', `🪙 +${c} тиын`, '💎 +4 квантум-чип', grantClue());
    } else return null;
  }
  return out;
}

function openChestModal(kind = 'bronze', standalone = false) {
  const titles = { bronze: '🪵 Қола Жәшік 3D', silver: '🧰 Күміс Техно-Сейф 3D', gold: '👑 Алтын Квантум-Сандығы 3D', mimic: '☣️ Мимик-Глитч Сандығы 3D!' };
  let charge = 0;
  const sh = openModal('ev', `<div style="text-align:center">
    <h2>${titles[kind] || titles.bronze}</h2>
    <p class="muted" id="chPrompt">Құлыпты қуаттау үшін 3 рет шерт! (0/3)</p>
    <div class="chest3d-wrap">
      <div class="chest3d-rays" id="chRays"></div>
      <div class="chest3d-box ${kind}" id="chestBox3d">
        <div class="c3-lid"><div class="c3-trim"></div></div>
        <div class="c3-body"><div class="c3-lock" id="chLock">🔒</div></div>
        <div class="c3-side"></div>
      </div>
    </div>
    <div class="bar" style="max-width:240px;margin:8px auto"><i id="chBar" style="width:0%"></i></div>
    <div id="chestOut" style="margin-top:12px"></div>
  </div>`, { narrow: true, closable: false });

  $('#chestBox3d', sh).onclick = () => {
    const box = $('#chestBox3d', sh);
    if (box.classList.contains('open')) return;
    charge++;
    $('#chBar', sh).style.width = (charge / 3 * 100) + '%';
    $('#chPrompt', sh).textContent = charge < 3 ? `Энергия жиналуда… (${charge}/3)` : '🔓 Сандық ашылды!';
    sfx.unlock();
    shakeEl(box);
    burstEl(box, { n: 22 });
    if (charge < 3) return;

    box.classList.add('open');
    $('#chLock', sh).textContent = '🔓';
    $('#chRays', sh).classList.add('on');
    P.stats.chests = (P.stats.chests || 0) + 1;
    trackQuest('chest');
    if (P.stats.chests >= 5) award('chest5');
    if (P.stats.chests >= 15) award('chest15');

    const res = grantChestLoot(kind);
    if (res === null) {
      sfx.alarm(); flashScreen();
      $('#chestOut', sh).innerHTML = `<div class="fb-box bad"><b>😈 Бұл Мимик екен! Тұзақ іске қосылды!</b></div>
        <button class="btn bad" style="margin-top:10px" id="mimicTrapBtn">⚡ Тұзақтан шығу!</button>`;
      $('#mimicTrapBtn', sh).onclick = () => openTrapModal(pick(['heat', 'volt', 'firewall', 'magnet']), standalone);
      return;
    }

    sfx.chest();
    burstEl(box, { n: kind === 'gold' ? 110 : 70, speed: 10 });
    if (kind === 'gold' || kind === 'mimic') fireworks(2200);
    confettiRain();
    $('#chestOut', sh).innerHTML = `<div class="loot-cards">
      ${res.map(r => `<div class="loot-pill">✨ ${r}</div>`).join('')}
    </div><button class="btn lg" style="margin-top:12px" id="evDone">Рюкзакқа салу 🎒</button>`;
    $('#evDone', sh).onclick = standalone ? () => { closeModal('ev'); saveP(); updateHUD(); } : finishNodeEvent;
  };
}

/* ==================== 4 ИНТЕРАКТИВТІ ТҰЗАҚ (А/В/С/D ЖОҚ!) ==================== */
function openTrapModal(kind = 'heat', standalone = false) {
  const closeFn = standalone ? () => { closeModal('ev'); setCtx(null); saveP(); updateHUD(); } : finishNodeEvent;

  if (kind === 'heat') {
    // 🔥 ТЕРМАЛДЫҚ ҚЫЗУ ТҰЗАҒЫ: Термопаста жағу + Кулерді тез үдету!
    let temp = 96, pasteDone = false, sec = 16, done = false;
    setCtx({ ans: '1) Термопаста жақ → 2) Кулерді 50°C-қа дейін суыт!', hint: 'Алдымен процессорға термопаста жағып, сосын желдеткішті тез бас!', steps: '<p>Термопаста жылуды радиаторға өткізеді, ал кулер ауаны үрлеп суытады.</p>' });

    const sh = openModal('ev', `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <h2>🔥 Термалдық Қызу Тұзағы!</h2>
        <span class="pill bad" id="trapTimer">${sec} сек</span>
      </div>
      <p class="muted">Процессор 100°C-қа жетпей суыт! Алдымен <b>термопаста жағып</b>, сосын <b>кулер батырмасын</b> жылдам бас!</p>
      <div style="display:flex;gap:12px;align-items:center;margin:10px 0">
        <img src="assets/photos/cpu.jpg" alt="" style="width:84px;height:84px;object-fit:cover;border-radius:14px;border:2px solid var(--bad)">
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between"><b>🌡️ CPU Температурасы:</b><b id="cpuTemp" style="color:var(--bad)">96°C</b></div>
          <div class="bar"><i id="tempBar" style="width:96%;background:var(--bad)"></i></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
            <button class="btn sm gold" id="applyPaste">🧴 1. Термопаста жағу</button>
            <button class="btn sm cyan" id="pumpFan" disabled>❄️ 2. Кулерді үдету (Тез бас!)</button>
            ${P.inv.keycard ? '<button class="btn sm violet" id="useKeyBtn">🗝️ Мастер-кілт</button>' : ''}
          </div>
        </div>
      </div>
      <div id="trapFb"></div>
    `, { closable: false });

    sfx.alarm();
    const iv = setInterval(() => {
      if (done || $('#modal-help')) return;
      sec--; temp = Math.min(100, temp + 1.5);
      const tEl = $('#trapTimer', sh), ct = $('#cpuTemp', sh), tb = $('#tempBar', sh);
      if (tEl) tEl.textContent = sec + ' сек';
      if (ct) ct.textContent = Math.round(temp) + '°C';
      if (tb) tb.style.width = Math.round(temp) + '%';
      if (sec <= 0 || temp >= 100) { clearInterval(iv); finishHeat(false); }
    }, 1000);

    function finishHeat(ok) {
      if (done) return; done = true; clearInterval(iv); setCtx(null);
      $('#applyPaste', sh).disabled = true; $('#pumpFan', sh).disabled = true;
      if (ok) {
        P.stats.traps = (P.stats.traps || 0) + 1; P.coins += 65; trackQuest('trap');
        if (P.stats.traps >= 3) award('trap3');
        sfx.good(); burstEl($('#tempBar', sh), { n: 45 });
        $('#trapFb', sh).innerHTML = `<div class="fb-box ok"><b>❄️ Процессор 48°C-қа дейін суыды! +65 🪙</b></div><button class="btn" style="margin-top:8px" id="evDone">Алға ➜</button>`;
      } else {
        let loss = '−40 🪙';
        if (P.inv.shield) { P.inv.shield--; loss = '🛡️ Антивирус қалқаны қорғады!'; }
        else P.coins = Math.max(0, P.coins - 40);
        sfx.boom(); flashScreen();
        $('#trapFb', sh).innerHTML = `<div class="fb-box bad"><b>🔥 Процессор қызып кетті! ${loss}</b></div><button class="btn" style="margin-top:8px" id="evDone">Жалғастыру ➜</button>`;
      }
      $('#evDone', sh).onclick = closeFn;
    }

    $('#applyPaste', sh).onclick = () => {
      pasteDone = true; $('#applyPaste', sh).disabled = true; $('#applyPaste', sh).textContent = '✓ Термопаста жағылды';
      $('#pumpFan', sh).disabled = false; sfx.slot();
    };
    $('#pumpFan', sh).onclick = () => {
      if (!pasteDone || done) return;
      temp = Math.max(45, temp - 11);
      $('#cpuTemp', sh).textContent = Math.round(temp) + '°C';
      $('#tempBar', sh).style.width = Math.round(temp) + '%';
      sfx.whoosh();
      if (temp <= 50) finishHeat(true);
    };
    const uk = $('#useKeyBtn', sh); if (uk) uk.onclick = () => { P.inv.keycard--; sfx.unlock(); finishHeat(true); };

  } else if (kind === 'firewall') {
    // 🕸️ БРАНДМАУЭР РОТОРЛЫҚ КОД-ҚҰЛПЫ (3 Rotary Dials!)
    const combos = [
      { dev: 'gpu', port: 'PCIe x16', cat: 'өңдеу' },
      { dev: 'ram', port: 'DIMM', cat: 'жады' },
      { dev: 'monitor', port: 'HDMI/DP', cat: 'шығару' },
      { dev: 'router', port: 'RJ-45', cat: 'желі' }
    ];
    const tgt = pick(combos);
    const devObj = DEVICES.find(d => d.id === tgt.dev);
    const d1 = ['Процессор', 'Бейнекарта', 'Жедел жады', 'Монитор', 'Wi-Fi Роутер'];
    const d2 = ['PCIe x16', 'DIMM', 'HDMI/DP', 'RJ-45', 'SATA'];
    const d3 = ['өңдеу', 'жады', 'шығару', 'желі', 'енгізу'];
    const nameMatch = devObj.name.split(' ')[0];
    let idx = [0, 0, 0];
    setCtx({ ans: `${nameMatch} | ${tgt.port} | ${tgt.cat}`, hint: devObj.summary, steps: `<p>${devObj.name} → ${tgt.port} (${tgt.cat})</p>` });

    const sh = openModal('ev', `
      <h2>🕸️ Брандмауэр Код-Құлпы!</h2>
      <div style="display:flex;gap:12px;align-items:center;margin:8px 0">
        <img src="${devObj.photo}" alt="" style="width:92px;height:66px;object-fit:cover;border-radius:10px">
        <p style="margin:0;font-weight:700">Суреттегі құрылғыға сәйкес 3 барабанды бұрап құлыпты аш!</p>
      </div>
      <div class="rotary-grid">
        ${[0, 1, 2].map(k => `<div class="rotary-col">
          <button class="btn sm ghost" data-dup="${k}">▲</button>
          <div class="rotary-val" id="rv${k}">${[d1, d2, d3][k][0]}</div>
          <button class="btn sm ghost" data-ddn="${k}">▼</button>
        </div>`).join('')}
      </div>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:12px">
        <button class="btn lg" id="crackLock">🔓 Құлыпты ашу</button>
        ${P.inv.keycard ? '<button class="btn violet" id="useKeyBtn">🗝️ Мастер-кілт</button>' : ''}
      </div>
      <div id="trapFb" style="margin-top:10px"></div>
    `, { closable: false });

    const lists = [d1, d2, d3];
    const redraw = () => [0, 1, 2].forEach(k => { $('#rv' + k, sh).textContent = lists[k][idx[k]]; });
    $$('[data-dup]', sh).forEach(b => b.onclick = () => { const k = +b.dataset.dup; idx[k] = (idx[k] + 1) % lists[k].length; sfx.tick(); redraw(); });
    $$('[data-ddn]', sh).forEach(b => b.onclick = () => { const k = +b.dataset.ddn; idx[k] = (idx[k] - 1 + lists[k].length) % lists[k].length; sfx.tick(); redraw(); });

    const finishLock = ok => {
      setCtx(null); $('#crackLock', sh).disabled = true;
      if (ok) {
        P.stats.traps = (P.stats.traps || 0) + 1; P.coins += 75; trackQuest('trap');
        if (P.stats.traps >= 3) award('trap3');
        sfx.unlock(); burstEl($('#crackLock', sh), { n: 50 });
        $('#trapFb', sh).innerHTML = `<div class="fb-box ok"><b>🔓 Брандмауэр ашылды! +75 🪙</b></div><button class="btn" style="margin-top:8px" id="evDone">Алға ➜</button>`;
      } else {
        let loss = '−40 🪙';
        if (P.inv.shield) { P.inv.shield--; loss = '🛡️ Қалқан қорғады!'; }
        else P.coins = Math.max(0, P.coins - 40);
        sfx.boom(); flashScreen();
        $('#trapFb', sh).innerHTML = `<div class="fb-box bad"><b>❌ Код қате! ${loss}</b> Дұрысы: ${nameMatch} | ${tgt.port} | ${tgt.cat}</div><button class="btn" style="margin-top:8px" id="evDone">Жалғастыру ➜</button>`;
      }
      $('#evDone', sh).onclick = closeFn;
    };
    $('#crackLock', sh).onclick = () => finishLock(d1[idx[0]] === nameMatch && d2[idx[1]] === tgt.port && d3[idx[2]] === tgt.cat);
    const uk = $('#useKeyBtn', sh); if (uk) uk.onclick = () => { P.inv.keycard--; finishLock(true); };

  } else if (kind === 'magnet') {
    // 🧲 МАГНИТТІК ВИРУС ТҰЗАҒЫ: 3 Зақымданған секторды (🦠) тазарту!
    const cells = shuffle([1, 1, 1, 0, 0, 0, 0, 0]);
    let cleared = 0, failed = false;
    setCtx({ ans: 'Барлық 3 қызыл 🦠 секторды бас!', hint: 'Жасыл 💎 таза деректерге тиме, тек қызыл 🦠 вирустарды тазарт!', steps: '<p>Тек зақымданған диск секторларын оқшаула.</p>' });

    const sh = openModal('ev', `
      <h2>🧲 Магниттік Вирус Тұзағы!</h2>
      <p class="muted">Таза 💎 деректерге тимей, барлық <b>3 қызыл 🦠 вирус секторын</b> бас! (0/3)</p>
      <div class="sector-grid">
        ${cells.map((v, i) => `<button class="sector-cell ${v ? 'bad' : 'ok'}" data-sec="${i}">${v ? '🦠' : '💎'}</button>`).join('')}
      </div>
      <div id="trapFb" style="margin-top:10px"></div>
    `, { closable: false });
    sfx.zap();

    $$('[data-sec]', sh).forEach(b => b.onclick = () => {
      if (failed || b.disabled) return;
      b.disabled = true;
      const isVirus = cells[+b.dataset.sec] === 1;
      if (isVirus) {
        cleared++; b.style.opacity = '0.25'; sfx.laser(); burstEl(b, { n: 20 });
        if (cleared >= 3) {
          setCtx(null); P.stats.traps = (P.stats.traps || 0) + 1; P.coins += 65; trackQuest('trap');
          if (P.stats.traps >= 3) award('trap3');
          sfx.good();
          $('#trapFb', sh).innerHTML = `<div class="fb-box ok"><b>✅ Барлық вирус жойылды! +65 🪙</b></div><button class="btn" style="margin-top:8px" id="evDone">Алға ➜</button>`;
          $('#evDone', sh).onclick = closeFn;
        }
      } else {
        failed = true; setCtx(null);
        $$('[data-sec]', sh).forEach(x => x.disabled = true);
        let loss = '−35 🪙';
        if (P.inv.shield) { P.inv.shield--; loss = '🛡️ Қалқан қорғады!'; } else P.coins = Math.max(0, P.coins - 35);
        sfx.boom(); flashScreen();
        $('#trapFb', sh).innerHTML = `<div class="fb-box bad"><b>💥 Таза деректі бүлдірдің! ${loss}</b></div><button class="btn" style="margin-top:8px" id="evDone">Жалғастыру ➜</button>`;
        $('#evDone', sh).onclick = closeFn;
      }
    });
  } else {
    // ⚡ ҚЫСҚА ТҰЙЫҚТАЛУ: Түрлі-түсті кабель қию!
    const targetDev = pick(DEVICES);
    const others = shuffle(DEVICES.filter(x => x.id !== targetDev.id)).slice(0, 2);
    const wires = shuffle([
      { dev: targetDev, ok: true, col: '#0284c7' },
      { dev: others[0], ok: false, col: '#f43f5e' },
      { dev: others[1], ok: false, col: '#f59e0b' }
    ]);
    setCtx({ ans: `${targetDev.emoji} ${targetDev.name}`, hint: targetDev.summary, steps: `<p>${targetDev.summary}</p>` });
    const sh = openModal('ev', `
      <h2>⚡ Қысқа Тұйықталу Тұзағы!</h2>
      <div style="display:flex;gap:10px;align-items:center;margin:8px 0">
        <img src="${targetDev.photo}" alt="" style="width:92px;height:64px;object-fit:cover;border-radius:10px">
        <p style="margin:0;font-weight:700">Суреттегі құрылғыға сәйкес қауіпсіз сымды қи!</p>
      </div>
      <div class="trap-wires">
        ${wires.map((w, i) => `<button class="trap-wire-btn ${teachActive() && w.ok ? 'teach-mark' : ''}" data-wi="${i}" style="--wc:${w.col}">
          <span>✂️</span><span class="trap-wire-line"></span><span>${w.dev.emoji} ${w.dev.name}</span>
        </button>`).join('')}
      </div>
      <div id="wFb" style="margin-top:12px"></div>`, { closable: false });
    sfx.zap();
    $$('[data-wi]', sh).forEach(b => b.onclick = () => {
      const w = wires[+b.dataset.wi];
      $$('[data-wi]', sh).forEach(x => x.disabled = true); setCtx(null);
      if (w.ok) {
        P.stats.traps = (P.stats.traps || 0) + 1; P.coins += 65; trackQuest('trap');
        if (P.stats.traps >= 3) award('trap3');
        sfx.good(); burstEl(b, { n: 45 });
        $('#wFb', sh).innerHTML = `<div class="fb-box ok"><b>✅ Дұрыс сым қиылды! +65 🪙</b></div><button class="btn" style="margin-top:8px" id="evDone">Алға ➜</button>`;
      } else {
        let loss = '−45 🪙';
        if (P.inv.shield) { P.inv.shield--; loss = '🛡️ Қалқан қорғады!'; } else P.coins = Math.max(0, P.coins - 45);
        sfx.boom(); flashScreen();
        $('#wFb', sh).innerHTML = `<div class="fb-box bad"><b>⚡ Қысқа тұйықталу! ${loss}</b> Дұрысы: ${targetDev.name}</div><button class="btn" style="margin-top:8px" id="evDone">Жалғастыру ➜</button>`;
      }
      $('#evDone', sh).onclick = closeFn;
    });
  }
}

/* ==================== 3D СӘТТІЛІК БАРАБАНЫ & 3-Барабанды Слот ==================== */
function openWheelModal(standalone = false, startTab = 'drum') {
  const closeFn = standalone ? () => { closeModal('ev'); saveP(); updateHUD(); } : finishNodeEvent;
  const segs = [
    { label: '+120 🪙', fn: () => { P.coins += 120; return '🪙 +120 Кремний тиыны!'; } },
    { label: '💎 +3 Чип', fn: () => { P.gems = (P.gems || 0) + 3; return '💎 +3 Квантум-чип!'; } },
    { label: '+120 XP', fn: () => { addXP(120); return '⭐ +120 Тәжірибе!'; } },
    { label: '🧸 Ойыншық', fn: () => grantToy(false) },
    { label: '🏷️ −30%', fn: () => { P.coupons = (P.coupons || 0) + 1; return '🏷️ −30% Жеңілдік купоны!'; } },
    { label: '🕵️ Айғақ', fn: () => grantClue() },
    { label: '🔋 +5', fn: () => { P.energy = Math.min(25, (P.energy || 0) + 5); return '🔋 +5 Экспедиция энергиясы!'; } },
    { label: '🧪 XP ×2', fn: () => { addItem('xp2'); return '🧪 Оверклок XP ×2 сусыны!'; } }
  ];

  const sh = openModal('ev', `
    <div style="text-align:center">
      <h2>🎡 3D Сәттілік Барабаны & Слот-Терминал</h2>
      <div class="seg-tabs" style="max-width:340px;margin:8px auto">
        <button class="${startTab === 'drum' ? 'on' : ''}" id="tabDrum">🎡 3D Барабан</button>
        <button class="${startTab === 'slots' ? 'on' : ''}" id="tabSlots">🎰 Слот-Барабан</button>
      </div>
      <div id="drumPanel" ${startTab === 'drum' ? '' : 'hidden'}>
        <canvas id="drumCanvas" width="350" height="350" style="max-width:100%;margin:4px auto;display:block"></canvas>
        <button class="btn gold lg" id="spinGo">🎡 3D Барабанды айналдыр!</button>
      </div>
      <div id="slotsPanel" ${startTab === 'slots' ? '' : 'hidden'}>
        <p class="muted">3 барабанды айналдыр — бірдей құрылғы фотолары түссе, ДЖЕКПОТ!</p>
        <div class="slot-machine">
          ${[0, 1, 2].map(i => `<div class="slot-reel" id="reel${i}"><img src="assets/photos/cpu.jpg" alt=""><span>🧠 CPU</span></div>`).join('')}
        </div>
        <button class="btn violet lg" id="slotSpinBtn" style="margin-top:12px">🎰 Барабандарды іске қос!</button>
      </div>
      <div id="wOut" style="margin-top:12px"></div>
    </div>
  `, { narrow: true, closable: false });

  const drumCtrl = createPrizeDrum3D($('#drumCanvas', sh), segs, winIdx => {
    P.stats.wheels = (P.stats.wheels || 0) + 1;
    if (P.stats.wheels >= 3) award('wheel3');
    const txt = segs[winIdx].fn();
    sfx.win(); fireworks(1800); confettiRain(); updateHUD();
    $('#wOut', sh).innerHTML = `<div class="fb-box ok"><b>🎉 ${txt}</b></div><button class="btn" style="margin-top:10px" id="evDone">Алу ➜</button>`;
    $('#evDone', sh).onclick = closeFn;
  });

  $('#tabDrum', sh).onclick = () => { $('#tabDrum', sh).classList.add('on'); $('#tabSlots', sh).classList.remove('on'); $('#drumPanel', sh).hidden = false; $('#slotsPanel', sh).hidden = true; };
  $('#tabSlots', sh).onclick = () => { $('#tabSlots', sh).classList.add('on'); $('#tabDrum', sh).classList.remove('on'); $('#drumPanel', sh).hidden = true; $('#slotsPanel', sh).hidden = false; };
  $('#spinGo', sh).onclick = () => { $('#spinGo', sh).remove(); drumCtrl.spin(); };

  $('#slotSpinBtn', sh).onclick = async () => {
    $('#slotSpinBtn', sh).remove();
    const pool = DEVICES.slice(0, 6);
    const chosen = [0, 1, 2].map(() => Math.random() < 0.45 ? pool[0] : pick(pool));
    for (let tick = 0; tick < 16; tick++) {
      [0, 1, 2].forEach(r => {
        if (tick < 8 + r * 4) {
          const d = pick(pool);
          const el = $('#reel' + r, sh);
          if (el) el.innerHTML = `<img src="${d.photo}" alt=""><span>${d.emoji} ${d.name.split(' ')[0]}</span>`;
        } else {
          const d = chosen[r];
          const el = $('#reel' + r, sh);
          if (el) el.innerHTML = `<img src="${d.photo}" alt=""><span>${d.emoji} ${d.name.split(' ')[0]}</span>`;
        }
      });
      sfx.tick();
      await sleep(95);
    }
    const ids = chosen.map(c => c.id);
    const all3 = ids[0] === ids[1] && ids[1] === ids[2];
    const two = ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2];
    let msg = '';
    if (all3) { P.coins += 250; P.gems = (P.gems || 0) + 2; msg = '👑 3× СУПЕР ДЖЕКПОТ! +250 🪙 · +2 💎!'; fireworks(2200); }
    else if (two) { P.coins += 110; msg = '✨ 2 сәйкестік! +110 🪙!'; }
    else { P.coins += 45; msg = '🎁 Қатысу сыйлығы: +45 🪙!'; }
    sfx.win(); confettiRain(); updateHUD();
    $('#wOut', sh).innerHTML = `<div class="fb-box ok"><b>${msg}</b></div><button class="btn" style="margin-top:10px" id="evDone">Алу ➜</button>`;
    $('#evDone', sh).onclick = closeFn;
  };
}

/* ---------------- РЕЖИМДЕР ХАБЫ ---------------- */
function modeCardHTML(m) {
  const st = P.stars[m.id] || 0;
  return `<div class="mode-card" style="--mc:${m.col}">
    <div class="mode-top">
      <div class="mode-ic">${m.icon}</div>
      <div><h3>${m.name} ${m.is3d ? '<span class="pill violet">3D</span>' : ''}</h3><small class="muted">Сыйлық: ~${m.xp} XP</small></div>
    </div>
    <p class="muted" style="margin:0;font-size:0.88rem">${m.desc}</p>
    <div class="mode-foot">
      <div class="stars-row">${[1, 2, 3].map(i => i <= st ? '★' : '<span class="off">★</span>').join('')}</div>
      <button class="btn sm" data-play-mode="${m.id}">▶ Ойнау</button>
    </div>
  </div>`;
}
function renderModesHub() {
  $('#mainContent').innerHTML = `
    ${chipHTML('modes')}
    <div class="section-head">
      <div><h2>🎮 8 Геймификациялық Ойын Режимі</h2><p class="muted" style="margin:2px 0 0">Әр режимде реалды фотолар, арнайы механика және ≥80% оқу шегі бар!</p></div>
      <span class="pill gold">⭐ Жұлдыздар: ${totalStars()}/24</span>
    </div>
    <div class="modes-grid">${MODES.map(modeCardHTML).join('')}</div>
  `;
  $$('[data-play-mode]').forEach(b => b.onclick = () => launchMode(b.dataset.playMode));
}

/* ---------------- ФОТО-АТЛАС (16 РЕАЛДЫ ҚҰРЫЛҒЫ) ---------------- */
let ATLAS_CAT = 'all';
function renderAtlas() {
  const cats = { all: 'Барлығы (16)', өңдеу: 'Өңдеу (CPU/GPU/MB)', жады: 'Жады (RAM/SSD/HDD)', енгізу: 'Енгізу', шығару: 'Шығару', желі: 'Желі' };
  const list = ATLAS_CAT === 'all' ? DEVICES : DEVICES.filter(d => d.cat === ATLAS_CAT);
  $('#mainContent').innerHTML = `
    ${chipHTML('atlas')}
    <div class="section-head">
      <div><h2>📸 Құрылғылар Фото-Атласы</h2><p class="muted" style="margin:2px 0 0">Шынайы фотосуреттерді басып, техникалық құрылымын зертте (${P.atlasSeen.length}/16)</p></div>
    </div>
    <div class="subtabs">${Object.entries(cats).map(([k, v]) => `<button class="${ATLAS_CAT === k ? 'on' : ''}" data-acat="${k}">${v}</button>`).join('')}</div>
    <div class="cards-grid">
      ${list.map(d => `<div class="card" style="display:grid;gap:9px;padding:13px">
        <div class="hw-photo-wrap">
          <img src="${d.photo}" alt="${esc(d.name)}">
          <span class="hw-badge-emoji">${d.emoji}</span>
          <span class="hw-cat-tag">${d.cat.toUpperCase()}</span>
        </div>
        <div>
          <h4 style="font-size:1rem">${d.name}</h4>
          <small class="muted mono">${d.en}</small>
        </div>
        <p class="muted" style="margin:0;font-size:0.84rem">${d.summary}</p>
        <button class="btn sm ghost" data-dev="${d.id}">🔍 Толық зерттеу</button>
      </div>`).join('')}
    </div>
  `;
  $$('[data-acat]').forEach(b => b.onclick = () => { sfx.click(); ATLAS_CAT = b.dataset.acat; renderAtlas(); });
  $$('[data-dev]').forEach(b => b.onclick = () => openDeviceModal(b.dataset.dev));
}

function openDeviceModal(devId) {
  const d = DEVICES.find(x => x.id === devId);
  if (!d) return;
  sfx.click();
  if (!P.atlasSeen.includes(d.id)) {
    P.atlasSeen.push(d.id);
    if (P.atlasSeen.length >= 16) award('atlas16');
    saveP();
  }
  const sh = openModal('dev', `
    <div class="row2" style="align-items:center">
      <div class="hw-photo-wrap" style="aspect-ratio:16/10"><img src="${d.photo}" alt="${esc(d.name)}"><span class="hw-badge-emoji">${d.emoji}</span></div>
      <div style="background:#070b19;border-radius:14px;border:2px solid #1e293b;text-align:center;padding:6px">
        <canvas id="holoDevCanvas" width="220" height="150" style="max-width:100%"></canvas>
        <small style="color:#38bdf8;font-weight:800;display:block">💠 3D Голограмма Проекциясы</small>
      </div>
    </div>
    <div style="margin-top:12px;display:grid;gap:8px">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <h2>${d.emoji} ${d.name}</h2>
        <span class="pill">${d.port}</span>
      </div>
      <p style="margin:0;font-weight:700">${d.summary}</p>
      <div class="fb-box ok" style="padding:10px 12px"><b>💡 Қызықты дерек:</b> ${d.funFact}</div>
      <div class="row2" style="margin-top:4px">
        <div class="card" style="padding:10px"><span class="lbl">Жылдамдық</span><div class="bar"><i style="width:${d.speed}%"></i></div><b>${d.speed}/100</b></div>
        <div class="card" style="padding:10px"><span class="lbl">Сыйымдылық</span><div class="bar"><i style="width:${d.capacity}%"></i></div><b>${d.capacity}/100</b></div>
      </div>
    </div>
  `, { narrow: true });
  if (typeof startHoloTurntable3D === 'function') startHoloTurntable3D($('#holoDevCanvas', sh), d.id);
}

/* ---------------- ДҮКЕН ЖӘНЕ ЖЕҢІЛДІКТЕР ---------------- */
let SHOP_TAB = 'tools';
let USE_COUPON = false;

function flashDealId() {
  const all = [...SHOP_ITEMS.map(x => x.id), ...TOYS.filter(t => t.price).map(t => t.id), ...ACCESSORIES.map(a => a.id)];
  const r = seeded(hashStr(todayKey() + 'flash'));
  return all[Math.floor(r() * all.length)];
}
const findShopThing = id => SHOP_ITEMS.find(x => x.id === id) || TOYS.find(x => x.id === id) || ACCESSORIES.find(x => x.id === id);
function calcShopPrice(item) {
  let p = item.price;
  if (item.id === flashDealId()) p *= 0.5;
  p *= (1 - shopLoyaltyPct() / 100);
  if (USE_COUPON && P.coupons > 0) p *= 0.7;
  return Math.max(1, Math.round(p));
}
function ownsShopThing(item) {
  if (TOYS.includes(item)) return P.toys.includes(item.id);
  if (ACCESSORIES.includes(item)) return P.accs.includes(item.id);
  return false;
}

function renderShop() {
  const fid = flashDealId();
  const deal = findShopThing(fid);
  const tabs = { tools: '🛠️ Құралдар', boosts: '⚡ Бустерлер', chests: '🧰 Сундуктар', toys: '🧸 Ойыншықтар', accs: '🎩 Аксессуарлар' };
  const list = SHOP_TAB === 'toys' ? TOYS : SHOP_TAB === 'accs' ? ACCESSORIES : SHOP_ITEMS.filter(x => x.cat === SHOP_TAB);

  $('#mainContent').innerHTML = `
    ${chipHTML('shop')}
    <div class="section-head">
      <div><h2>🛒 Техно-Дүкен & Жеңілдіктер</h2><p class="muted" style="margin:2px 0 0">Сенің деңгейіңнің VIP жеңілдігі: <b>−${shopLoyaltyPct()}%</b></p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="hchip coin">🪙 ${P.coins}</span><span class="hchip gem">💎 ${P.gems}</span></div>
    </div>

    <div class="card" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:linear-gradient(95deg,#fef3c7,#fff);border-color:#fbbf24;margin-bottom:14px">
      <div style="font-size:2.6rem">${deal.ic}</div>
      <div style="flex:1;min-width:190px">
        <span class="pill gold">🔥 КҮННІҢ ҰСЫНЫСЫ −50%</span>
        <h3 style="margin-top:4px">${deal.n}</h3>
        <small class="muted">${deal.d || 'Сирек коллекциялық олжа!'}</small>
      </div>
      ${ownsShopThing(deal) ? '<span class="pill good">✓ Сатып алынған</span>' : `<button class="btn gold" data-buy="${deal.id}" ${P.coins >= calcShopPrice(deal) ? '' : 'disabled'}><s>${deal.price}</s> 🪙 ${calcShopPrice(deal)}</button>`}
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
      <div class="subtabs" style="margin:0">${Object.entries(tabs).map(([k, v]) => `<button class="${SHOP_TAB === k ? 'on' : ''}" data-stab="${k}">${v}</button>`).join('')}</div>
      ${P.coupons > 0 ? `<label class="pill violet" style="cursor:pointer"><input type="checkbox" id="cpnChk" ${USE_COUPON ? 'checked' : ''}> 🏷️ −30% Купонды қолдану (${P.coupons} дана)</label>` : '<span class="note">🏷️ −30% купондарды Турбина мен Сундуктан тап!</span>'}
    </div>

    <div class="cards-grid">
      ${list.map(it => {
        const p = calcShopPrice(it);
        const own = ownsShopThing(it);
        return `<div class="card" style="display:grid;gap:8px;text-align:center;justify-items:center;padding:14px">
          <div style="font-size:2.4rem">${it.ic}</div>
          <b>${it.n}</b>
          ${it.d ? `<small class="muted">${it.d}</small>` : ''}
          ${it.r ? `<span class="pill gold">${it.r}</span>` : ''}
          ${own ? '<span class="pill good">✓ Бар</span>' : it.chestOnly ? '<small class="muted">🧰 Тек сандықтан түседі</small>' :
            `<button class="btn sm" data-buy="${it.id}" ${P.coins >= p ? '' : 'disabled'}>${p !== it.price ? `<s style="opacity:0.7">${it.price}</s> ` : ''}🪙 ${p}</button>`}
        </div>`;
      }).join('')}
    </div>
  `;

  $$('[data-stab]').forEach(b => b.onclick = () => { sfx.click(); SHOP_TAB = b.dataset.stab; renderShop(); });
  const cpn = $('#cpnChk');
  if (cpn) cpn.onchange = () => { USE_COUPON = cpn.checked; renderShop(); };
  $$('[data-buy]').forEach(b => b.onclick = () => buyItem(b.dataset.buy, b));
}

function buyItem(id, btn) {
  const it = findShopThing(id);
  const price = calcShopPrice(it);
  if (P.coins < price) { sfx.bad(); toast('🪙', 'Тиын жетпейді!'); return; }
  if (SHOP_ITEMS.includes(it) && !it.instant && invUsed() >= P.cap) { sfx.bad(); toast('🎒', 'Рюкзак толы!'); return; }

  P.coins -= price;
  if (USE_COUPON && P.coupons > 0) { P.coupons--; award('coupon1'); if (!P.coupons) USE_COUPON = false; }

  if (id === 'battery') P.energy = (P.energy || 0) + 5;
  else if (id === 'bagup') P.cap += 8;
  else if (id === 'silver_box') { saveP(); updateHUD(); openChestModal('silver', true); return; }
  else if (id === 'gold_box') { saveP(); updateHUD(); openChestModal('gold', true); return; }
  else if (SHOP_ITEMS.includes(it)) addItem(id);
  else if (TOYS.includes(it)) { P.toys.push(id); if (P.toys.length >= 8) award('toys8'); }
  else P.accs.push(id);

  award('shop1');
  trackQuest('buy');
  sfx.coin();
  burstEl(btn, { n: 32 });
  toast(it.ic, 'Сатып алынды!', it.n, 'good');
  saveP();
  updateHUD();
  renderShop();
}

function addItem(id) {
  if (invUsed() >= P.cap) { P.coins += 30; return false; }
  P.inv[id] = (P.inv[id] || 0) + 1;
  return true;
}

function grantToy(rareBias = false) {
  const miss = TOYS.filter(t => !P.toys.includes(t.id));
  if (!miss.length) { P.coins += 90; return '🪙 +90 (барлық ойыншық бар!)'; }
  const pool = rareBias ? miss.filter(t => t.r !== 'қарапайым') : miss;
  const chosen = pick(pool.length ? pool : miss);
  P.toys.push(chosen.id);
  if (P.toys.length >= 8) award('toys8');
  return `${chosen.ic} ${chosen.n} (${chosen.r})`;
}

function grantClue() {
  const miss = CLUES.filter(c => !P.clues.includes(c.id));
  if (!miss.length) { P.coins += 75; return '🪙 +75 (барлық айғақ бар!)'; }
  const cl = pick(miss);
  P.clues.push(cl.id);
  return `🕵️ Айғақ: ${cl.ic} ${cl.n}`;
}

/* ---------------- РЮКЗАК, СӨРЕ ЖӘНЕ АЙҒАҚТАР ТАҚТАСЫ ---------------- */
function renderBag() {
  const items = SHOP_ITEMS.filter(x => !x.instant && (P.inv[x.id] || 0) > 0);
  const showAll = P.demo;
  $('#mainContent').innerHTML = `
    ${chipHTML('bag')}
    <div class="section-head">
      <div><h2>🎒 Техникалық Рюкзак</h2><p class="muted" style="margin:2px 0 0">Құралдар, бустерлер, 3D аксессуарлар, ойыншық сөресі және детектив тақтасы</p></div>
      <span class="pill">Орын: ${invUsed()} / ${P.cap}</span>
    </div>

    <div class="card" style="margin-bottom:14px">
      <h3>🛠️ Заттар мен Бустерлер</h3>
      <div class="cards-grid" style="margin-top:10px">
        ${items.length ? items.map(it => `<div class="card" style="padding:12px;text-align:center;display:grid;gap:5px">
          <div style="font-size:2rem">${it.ic} <span class="pill gold">×${P.inv[it.id]}</span></div>
          <b>${it.n}</b><small class="muted">${it.d}</small>
          ${it.cat === 'boosts' ? (P.boost[it.id] ? '<span class="pill good">⚡ Белсенді</span>' : `<button class="btn sm" data-boost="${it.id}">Іске қосу</button>`) : '<small class="pill">Керек кезде автоматты қосылады</small>'}
        </div>`).join('') : '<p class="muted">Рюкзак бос. Сундуктардан немесе Дүкеннен ал!</p>'}
      </div>
    </div>

    <div class="card" style="margin-bottom:14px">
      <h3>🎩 3D Аксессуарлар Гардеробы</h3>
      <div class="row2" style="align-items:center;margin-top:10px">
        <div style="display:grid;justify-items:center">${bot3dHTML(charOf(), P.acc, 130)}<b>${charOf().name}</b></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${ACCESSORIES.map(a => {
            const has = P.accs.includes(a.id) || showAll;
            const eq = P.acc === a.id;
            return `<button class="btn sm ${eq ? 'gold' : 'ghost'}" data-eq="${a.id}" ${has ? '' : 'disabled'}>${a.ic} ${a.n} ${eq ? '✓' : has ? '' : '🔒'}</button>`;
          }).join('')}
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px">
      <h3>🧸 Ойыншықтар сөресі (${showAll ? TOYS.length : P.toys.length}/${TOYS.length})</h3>
      <div class="toy-shelf" style="margin-top:10px">
        ${TOYS.map(t => {
          const has = P.toys.includes(t.id) || showAll;
          return `<div class="toy-cell ${has ? '' : 'miss'}" title="${t.n}"><span>${t.ic}</span><small>${has ? t.n : '?'}</small></div>`;
        }).join('')}
      </div>
    </div>

    <div class="card">
      <h3>🕵️ Детективтік Айғақтар Тақтасы (${showAll ? CLUES.length : P.clues.length}/${CLUES.length})</h3>
      <div class="cork-board" style="margin-top:10px">
        ${CLUES.map((c, i) => {
          const has = P.clues.includes(c.id) || showAll;
          return has
            ? `<div class="clue-note"><b>${c.ic} ${c.n}</b><p style="margin:4px 0 0">${c.t}</p></div>`
            : `<div class="clue-note miss">?</div>`;
        }).join('')}
      </div>
      ${P.caseClosed ? '<div class="fb-box ok" style="margin-top:10px"><b>🕵️ Іс жабылды!</b> Сен ТЕРМО-ҚҰРТтың барлық құпиясын аштың!</div>'
        : (P.clues.length >= CLUES.length || showAll) ? `<div style="margin-top:10px;text-align:right"><button class="btn gold" id="closeCaseBtn">🕵️ Істі жабу (+450 🪙)</button></div>` : ''}
    </div>
  `;

  $$('[data-boost]').forEach(b => b.onclick = () => {
    const id = b.dataset.boost;
    P.inv[id]--; if (!P.inv[id]) delete P.inv[id];
    P.boost[id] = true;
    sfx.unlock(); toast('⚡', 'Бустер белсенді!', 'Келесі ойында іске қосылады.');
    saveP(); renderBag();
  });
  $$('[data-eq]').forEach(b => b.onclick = () => {
    const id = b.dataset.eq;
    P.acc = P.acc === id ? null : id;
    sfx.click(); saveP(); updateHUD(); renderBag();
  });
  const ccb = $('#closeCaseBtn');
  if (ccb) ccb.onclick = () => {
    P.caseClosed = true; P.coins += 450; award('detective');
    sfx.win(); fireworks(2400); saveP(); updateHUD(); renderBag();
  };
}

/* ---------------- КВЕСТТЕР, 3D ПЕРСОНАЖДАР, ЖЕТІСТІКТЕР, ЛИДЕРЛЕР, СЕРТИФИКАТТАР ---------------- */
function renderQuests() {
  ensureDailyQuests();
  $('#mainContent').innerHTML = `
    <div class="section-head"><h2>📜 Квесттер & Құпия Микрочиптер</h2></div>
    <div class="cards-grid" style="margin-bottom:18px">
      ${P.quests.list.map(q => {
        const def = DAILY_QUESTS.find(x => x.id === q.id);
        return `<div class="card" style="display:grid;gap:8px">
          <b>${def.t}</b>
          <div class="bar"><i style="width:${q.p / def.n * 100}%"></i></div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <small class="muted">${q.p} / ${def.n}</small>
            <span class="pill gold">+${def.xp} XP · +${def.coins} 🪙 · +${def.gems} 💎</span>
          </div>
          ${q.claimed ? '<span class="pill good">✓ Сыйлық алынды</span>'
            : q.p >= def.n ? `<button class="btn sm good" data-claimq="${q.id}">🎁 Сыйлықты алу</button>` : '<small class="muted">Орындалуда…</small>'}
        </div>`;
      }).join('')}
    </div>

    <div class="card">
      <h3>💎 Құпия квест: 8 Микрочип</h3>
      <p class="muted">Әр бетте жасырын жарқырап тұрған микрочиптерді жина! Барлығы табылса, құпия <b>Алтын Процессор</b> ашылады.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${HIDDEN_CHIPS.map(c => `<span class="pill ${P.chips.includes(c.id) ? 'good' : ''}">${P.chips.includes(c.id) ? `✓ ${c.code}` : '🔒 ?'} · ${c.where}</span>`).join('')}
      </div>
    </div>
  `;
  $$('[data-claimq]').forEach(b => b.onclick = () => {
    const q = P.quests.list.find(x => x.id === b.dataset.claimq);
    const def = DAILY_QUESTS.find(x => x.id === q.id);
    q.claimed = true; P.coins += def.coins; P.gems = (P.gems || 0) + def.gems; addXP(def.xp);
    sfx.coin(); burstEl(b, { n: 50 }); saveP(); updateHUD(); renderQuests(); checkLevelUps();
  });
}

let SHOWCASE_CHAR_ID = null;
function renderCharacters() {
  if (!SHOWCASE_CHAR_ID) SHOWCASE_CHAR_ID = P.charId || 'falcon';
  const curC = charOf(SHOWCASE_CHAR_ID);
  const curOwn = ownsChar(curC);

  $('#mainContent').innerHTML = `
    ${chipHTML('chars')}
    <div class="section-head">
      <div>
        <h2>🤖 360° 3D Персонаждар Шоурумы</h2>
        <p class="muted" style="margin:2px 0 0">Кейіпкерді тінтуірмен немесе сырғытпамен <b>360 градусқа</b> бұрып, алды-артын, қанатын және реакторын зертте!</p>
      </div>
      <span class="hchip coin">🪙 ${P.coins}</span>
    </div>

    <div class="char360-showcase-card">
      <div class="char360-pod">
        <div class="char360-stage-lg">
          <canvas id="showcase360Canvas" class="char360-canvas" width="440" height="440" data-char360="${curC.id}" data-acc="${P.acc || ''}" style="width:240px;height:240px"></canvas>
          <span class="char360-badge">↻ 360° · <b class="char360-deg">20°</b></span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:8px">
          <button class="btn sm ghost" id="scSpinToggle">🔄 Авто-360°</button>
          <button class="btn sm ghost" id="scPoseToggle">⚡ Белсенді Поза</button>
          <button class="btn sm ghost" id="scBackView">👀 Артынан (180°)</button>
        </div>
      </div>

      <div class="char360-info">
        <span class="pill violet">💠 3D ГОЛОГРАММА СКАНЕРІ · 360° FULL MESH</span>
        <h2 style="font-size:1.65rem;margin:6px 0 4px">${curOwn || !curC.secret ? curC.name : '??? Құпия 3D Кейіпкер'}</h2>
        <p style="margin:0 0 10px;font-weight:700;color:#cbd5e1">Қабілеті: <b style="color:#fde047">${curOwn || !curC.secret ? curC.perk : '8 жасырын микрочип тап'}</b></p>

        <div class="field" style="margin-bottom:10px">
          <label for="charYawSlider" style="color:#94a3b8">🧭 360° Көлденең бұру (0° – 360°)</label>
          <input type="range" id="charYawSlider" min="0" max="360" value="20" style="width:100%">
        </div>
        <div class="field" style="margin-bottom:14px">
          <label for="charPitchSlider" style="color:#94a3b8">📐 Тік ракурс (-35° – +35°)</label>
          <input type="range" id="charPitchSlider" min="-35" max="35" value="10" style="width:100%">
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap">
          ${P.charId === curC.id
            ? '<span class="pill good" style="font-size:0.95rem;padding:8px 16px">✓ Қазіргі белсенді 3D Қорғаушың</span>'
            : curOwn
            ? `<button class="btn good lg" data-pickchar="${curC.id}">🚀 Осы 3D Қорғаушыны таңдау</button>`
            : curC.secret
            ? '<span class="pill gold">💎 8 құпия микрочип жинағанда ашылады</span>'
            : `<button class="btn gold lg" data-buychar="${curC.id}" ${P.coins >= curC.price ? '' : 'disabled'}>🔓 Ашу: ${curC.lvl}-деңгей немесе 🪙 ${curC.price}</button>`}
        </div>
      </div>
    </div>

    <div class="cards-grid" style="margin-top:16px">
      ${CHARACTERS.map(c => {
        const own = ownsChar(c);
        const sel = P.charId === c.id;
        const inspecting = SHOWCASE_CHAR_ID === c.id;
        return `<div class="card char-grid-card ${sel ? 'active-char' : ''} ${inspecting ? 'inspecting-char' : ''}" data-inspect-char="${c.id}">
          ${bot3dHTML(c, sel ? P.acc : null, 118)}
          <h3>${own || !c.secret ? c.name : '??? Құпия Кейіпкер'}</h3>
          <small class="pill">${own || !c.secret ? c.perk : '8 жасырын микрочип тап'}</small>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:4px">
            <button class="btn sm ghost" data-inspect-btn="${c.id}">🔍 360° Стендте қарау</button>
            ${sel ? '<span class="pill good">✓ Белсенді</span>'
              : own ? `<button class="btn sm" data-pickchar="${c.id}">Таңдау</button>`
              : c.secret ? '<small class="muted">💎 Микрочип квесті</small>'
              : `<button class="btn sm gold" data-buychar="${c.id}" ${P.coins >= c.price ? '' : 'disabled'}>🪙 ${c.price}</button>`}
          </div>
        </div>`;
      }).join('')}
    </div>
  `;

  const scCv = $('#showcase360Canvas');
  if (scCv && typeof initChar360Canvas === 'function') {
    initChar360Canvas(scCv);
    const st = ACTIVE_CHAR_CANVASES.get(scCv);
    if (st) {
      $('#charYawSlider').oninput = e => {
        st.autoSpin = false;
        st.yaw = (+e.target.value * Math.PI) / 180;
      };
      $('#charPitchSlider').oninput = e => {
        st.autoSpin = false;
        st.pitch = (+e.target.value * Math.PI) / 180;
      };
      $('#scSpinToggle').onclick = () => { sfx.click(); st.autoSpin = !st.autoSpin; };
      $('#scPoseToggle').onclick = () => { sfx.click(); st.pose = st.pose === 'action' ? 'idle' : 'action'; };
      $('#scBackView').onclick = () => { sfx.click(); st.autoSpin = false; st.yaw = Math.PI; $('#charYawSlider').value = 180; };
    }
  }

  $$('[data-inspect-btn]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    sfx.click();
    SHOWCASE_CHAR_ID = b.dataset.inspectBtn;
    renderCharacters();
  });
  $$('[data-pickchar]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    P.charId = b.dataset.pickchar;
    SHOWCASE_CHAR_ID = P.charId;
    sfx.unlock(); saveP(); updateHUD(); renderCharacters();
  });
  $$('[data-buychar]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const c = CHARACTERS.find(x => x.id === b.dataset.buychar);
    if (P.coins < c.price) return;
    P.coins -= c.price; P.ownedChars.push(c.id); P.charId = c.id; SHOWCASE_CHAR_ID = c.id;
    sfx.win(); burstEl(b, { n: 55 }); saveP(); updateHUD(); renderCharacters();
  });
}

function renderAchievements() {
  const gotCount = P.demo ? ACHIEVEMENTS.length : Object.keys(P.ach).length;
  $('#mainContent').innerHTML = `
    ${chipHTML('ach')}
    <div class="section-head"><h2>🏅 Жетістіктер (${gotCount}/${ACHIEVEMENTS.length})</h2></div>
    <div class="bar" style="margin-bottom:14px"><i style="width:${gotCount / ACHIEVEMENTS.length * 100}%"></i></div>
    <div class="cards-grid">
      ${ACHIEVEMENTS.map(a => {
        const has = P.demo || !!P.ach[a.id];
        return `<div class="card" style="display:flex;align-items:center;gap:12px;opacity:${has ? 1 : 0.5};filter:${has ? 'none' : 'grayscale(1)'}">
          <div style="font-size:2rem;width:52px;height:52px;border-radius:14px;display:grid;place-items:center;background:${has ? 'var(--gold-soft)' : '#e2e8f0'}">${a.ic}</div>
          <div><b>${a.n}</b><br><small class="muted">${a.d}</small>${P.ach[a.id] ? `<br><small class="muted">📅 ${dateStr(P.ach[a.id])}</small>` : ''}</div>
        </div>`;
      }).join('')}
    </div>
  `;
}

function renderLeaders() {
  const bots = [
    { name: 'Феникс-AI 9000', cls: 'AI', charId: 'phoenix', xp: 3400, bot: true },
    { name: 'Неон-Түлкі X', cls: 'AI', charId: 'kitsune', xp: 2100, bot: true },
    { name: 'Спайдер-Инженер', cls: 'AI', charId: 'spider', xp: 1150, bot: true },
    { name: 'Квантум-Жас', cls: 'AI', charId: 'falcon', xp: 450, bot: true }
  ];
  const list = [...profiles().map(p => ({ ...p, me: !P.demo && p.id === P.id })), ...bots];
  if (P.demo) list.push({ ...P, me: true });
  list.sort((a, b) => b.xp - a.xp);

  $('#mainContent').innerHTML = `
    <div class="section-head"><h2>🏆 Лидерлер Тақтасы</h2></div>
    <div class="card" style="display:grid;gap:8px">
      ${list.map((r, idx) => `<div style="display:flex;align-items:center;gap:12px;padding:10px;border-radius:14px;background:${r.me ? 'var(--accent-soft)' : 'var(--surface-alt)'};border:1.5px solid ${r.me ? 'var(--accent)' : 'var(--line)'}">
        <b style="width:28px;text-align:center">${['🥇', '🥈', '🥉'][idx] || idx + 1}</b>
        <div style="width:38px;height:42px">${robotSVG(r.charId || 'falcon', r.acc)}</div>
        <div style="flex:1"><b>${esc(r.name)}</b> ${r.bot ? '<span class="pill">🤖 AI</span>' : ''}<br><small class="muted">${lvlOf(r.xp)}-деңгей · ${esc(r.cls || '—')}</small></div>
        <b class="mono">${r.xp} XP</b>
      </div>`).join('')}
    </div>
  `;
}

function openCert(kind) {
  const isGrand = kind === 'grand';
  const m = MODES.find(x => x.id === kind);
  const c = P.certs[kind] || { stars: 3, date: Date.now() };
  openModal('cert', `
    <div class="cert-sheet">
      <span class="cert-ribbon">МАҚТАУ ҚАҒАЗЫ</span>
      ${bot3dHTML(charOf(), P.acc, 96)}
      <small class="lbl">Техно-Академия 3D · Компьютердің Құрылғылары</small>
      <div class="cert-student">${esc(P.name)}</div>
      <p style="max-width:48ch;margin:4px 0;font-weight:700">
        ${isGrand ? 'Барлық 8 ойын режимін сәтті аяқтап, ТЕРМО-ҚҰРТ вирусын жеңгені үшін <b>«Құрылғылар Академиясының Шебері»</b> атағымен марапатталады!'
          : `<b>«${m.name}»</b> миссиясын ${c.stars || 3} жұлдызбен үздік өткені үшін марапатталады!`}
      </p>
      <div class="stars-row" style="font-size:1.8rem">${'★'.repeat(c.stars || 3)}</div>
      <div style="display:flex;justify-content:space-between;width:100%;font-size:0.85rem;font-weight:800;margin-top:8px">
        <span>📅 ${dateStr(c.date)}</span>
        <span>✍️ AURA-9 Оракул</span>
      </div>
    </div>
    <div style="text-align:center;margin-top:12px"><button class="btn" data-mclose>Жабу ✓</button></div>
  `, { cls: 'top' });
  sfx.win(); fireworks(2600); confettiRain();
}

function renderCertificates() {
  const items = [...MODES.map(m => ({ k: m.id, n: m.name, ic: m.icon })), { k: 'grand', n: 'Құрылғылар Шебері', ic: '👑' }];
  $('#mainContent').innerHTML = `
    ${chipHTML('certs')}
    <div class="section-head"><h2>🎓 Мақтау Қағаздары</h2><span class="muted">${P.demo ? 'Демо режимде барлығы ашық' : 'Әр режимді өткенде ашылады'}</span></div>
    <div class="cards-grid">
      ${items.map(it => {
        const has = P.demo || !!P.certs[it.k];
        return `<button class="card" style="text-align:center;display:grid;justify-items:center;gap:6px;opacity:${has ? 1 : 0.55}" data-open-cert="${it.k}" ${has ? '' : 'disabled'}>
          <div style="font-size:2.4rem">${has ? it.ic : '🔒'}</div>
          <b>${it.n}</b>
          <small class="muted">${has ? 'Ашу үшін бас' : 'Алдымен миссияны өт'}</small>
        </button>`;
      }).join('')}
    </div>
  `;
  $$('[data-open-cert]').forEach(b => b.onclick = () => openCert(b.dataset.openCert));
}

/* ---------------- ПРОФЕССОР КРЕМНИЙ (3-ДЕҢГЕЙЛІ КӨМЕКШІ) ---------------- */
function openMentor(mode = '') {
  sfx.click();
  if (GAME && !GAME.ended) GAME.paused = true;
  let body = '';
  if (mode === 'welcome') {
    body = `<p style="font-weight:700">Сәлем, <b>${esc(P.name)}</b>! Мен — <b>AURA-9 Голо-Оракул</b>! 💠</p>
      <p>Қош келдің! Енді сенің жаныңда жаңа <b>3D Кибер-Қорғаушылар</b> бар. 4 нақты <b>3D ойынды</b> (Кибер-Тасжол 3D, Лазер-Арена 3D, 3D Корпус Жинаушы, Омега-Глитч 3D) және Топ-10 қызметтерді сынап көр!</p>
      <button class="btn lg" data-mclose>Саяхатты бастау! 🚀</button>`;
  } else if (CTX) {
    body = `<p class="muted">Қай деңгейдегі көмек керек?</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
        <button class="btn sm" id="mHintBtn">💡 Кеңес</button>
        <button class="btn sm violet" id="mStepBtn">🧮 Шешу жолы</button>
        ${CTX.reveal ? '<button class="btn sm good" id="mRevBtn">✅ Жауапты көрсет</button>' : ''}
      </div>
      <div id="mOut" class="card" style="background:var(--surface-alt)" hidden></div>`;
  } else {
    body = `<p style="font-weight:700">Кеңес: <b>«Топ-10 Қызмет»</b> бөлімінде Тірі PC Конструкторы, Компьютер Дәрігері және Рентген-Лупа бар! Сонымен қатар беттерде жасырын <b>💎 микрочиптер</b> тығылған.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
        <button class="btn sm" id="mGoAtlas">📸 Фото-Атлас</button>
        <button class="btn sm gold" id="mGoTop10">🚀 Топ-10 Қызмет</button>
      </div>`;
  }

  const sh = openModal('help', `<div style="display:grid;grid-template-columns:82px minmax(0,1fr);gap:14px;align-items:start">
    ${bot3dHTML(MENTOR, null, 80)}
    <div><h2 style="margin-bottom:6px">AURA-9 Голо-Оракул</h2>${body}</div>
  </div>`, { cls: 'top', onClose: () => { if (GAME) GAME.paused = false; } });

  const trackHelp = () => {
    P.stats.mentor = (P.stats.mentor || 0) + 1;
    if (P.stats.mentor >= 5) award('mentor5');
    if (GAME) GAME.helped = true;
    saveP();
  };
  const out = $('#mOut', sh);
  const hb = $('#mHintBtn', sh); if (hb) hb.onclick = () => { out.hidden = false; out.innerHTML = '💡 ' + CTX.hint; sfx.coin(); trackHelp(); };
  const sb = $('#mStepBtn', sh); if (sb) sb.onclick = () => { out.hidden = false; out.innerHTML = '🧮 ' + CTX.steps; sfx.coin(); trackHelp(); };
  const rb = $('#mRevBtn', sh); if (rb) rb.onclick = () => { trackHelp(); const fn = CTX.reveal; closeModal('help'); if (GAME) GAME.paused = false; if (fn) fn(); };
  const ga = $('#mGoAtlas', sh); if (ga) ga.onclick = () => { closeModal('help'); if (!GAME || GAME.ended) showTab('atlas'); };
  const gt = $('#mGoTop10', sh); if (gt) gt.onclick = () => { closeModal('help'); if (!GAME || GAME.ended) showTab('top10'); };
}

/* ---------------- БАСТАУ ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  fxInit();
  $$('#mainNav .nav-btn').forEach(b => b.onclick = () => { sfx.click(); showTab(b.dataset.tab); });
  $('#hudBagBtn').onclick = () => { sfx.click(); showTab('bag'); };
  $('#hudSoundBtn').onclick = () => {
    SFX_STATE.enabled = !SFX_STATE.enabled;
    $('#hudSoundBtn').textContent = SFX_STATE.enabled ? '🔊' : '🔇';
    if (SFX_STATE.enabled) sfx.click();
  };
  $('#hudLogoutBtn').onclick = () => confirmModal('Профильден шығасың ба?', () => {
    P = null;
    $('#appShell').hidden = true;
    $('#mentorFab').hidden = true;
    $('#authView').hidden = false;
    AUTH_UI.selProfile = null;
    renderAuth();
  });
  $('#mentorFab').onclick = () => openMentor();
  renderAuth();
});
