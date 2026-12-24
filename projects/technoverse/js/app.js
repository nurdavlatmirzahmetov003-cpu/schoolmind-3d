/* =====================================================================
   ТЕХНОВЕРС — НЕГІЗГІ ҚОСЫМША, БӨЛІМДЕР ЖӘНЕ ТОП-10 РЕЖИМДЕР (app.js)
   ===================================================================== */
'use strict';

let CUR_TAB = 'map';
let SELECTED_WORLD = null;
let AUTH_STATE = { mode: 'login', char: 'bip', selProf: null };
let USE_COUPON = false;

function applyTheme(th) {
  document.documentElement.setAttribute('data-theme', th || 'light');
}

/* ---------- КІРУ / ТІРКЕЛУ ЭКРАНЫ ---------- */
function renderAuthScreen() {
  const profs = getProfiles();
  if (!profs.length) AUTH_STATE.mode = 'reg';
  $('#authScreen').hidden = false;
  $('#mainApp').hidden = true;
  $('#playOverlay').hidden = true;
  $('#mentorFab').hidden = true;

  $('#authScreen').innerHTML = `
    <div class="auth-wrap">
      <div class="auth-hero">
        <span class="kicker">🚀 7–9 СЫНЫП · ИНФОРМАТИКА · ГЕЙМИФИКАЦИЯЛАНҒАН ПЛАТФОРМА</span>
        <h1 class="hero-title">ТехноВерс: <span class="hl">Темір мен Код</span> әлемі</h1>
        <p class="muted" style="font-size:1.05rem;margin:0">
          <b>Глюк 👾</b> суперкомпьютердің бөлшектерін 6 әлемге шашып жіберді! 3D роботыңды таңда, шынайы фотосуреттермен құрылғыларды зертте, ДК жина, сандықтар мен тұзақтардан өтіп, мақтау қағаздарын жеңіп ал!
        </p>
        <div class="hero-bento">
          <div class="stage3d-card">
            <div class="stage3d-top">
              <span class="badge" style="--c:#ffd43b">🕹️ Интерактивті 3D Робот</span>
              <span class="badge" style="--c:#b2f2bb">Айналдырып көр!</span>
            </div>
            <div id="auth3D" style="position:absolute;inset:0"></div>
            <div class="stage3d-bot">
              <button class="ibtn" id="a3dWave">👋 Сәлем</button>
              <button class="ibtn" id="a3dDance">💃 Би</button>
              <button class="ibtn" id="a3dJump">🚀 Секіру</button>
            </div>
          </div>
          <div class="photo-mosaic">
            <div class="mosaic-item">${photoBox('cpu_socket', '', 'style="height:100%;border:0"')}<span>🧠 Процессор</span></div>
            <div class="mosaic-item">${photoBox('gpu', '', 'style="height:100%;border:0"')}<span>🎮 Видеокарта</span></div>
            <div class="mosaic-item">${photoBox('motherboard', '', 'style="height:100%;border:0"')}<span>🟩 Аналық тақта</span></div>
            <div class="mosaic-item">${photoBox('laptop_code', '', 'style="height:100%;border:0"')}<span>💻 Бағдарлама</span></div>
          </div>
        </div>
        <div class="feature-pills">
          <span>🕹️ 3D Робот & Голограмма</span>
          <span>📸 44 нақты фотосурет</span>
          <span>🧩 14 ойын механикасы</span>
          <span>🛠️ ДК құрастыру</span>
          <span>🐣 Битик питомец</span>
          <span>👥 Сынып дуэлі</span>
          <span>🎓 Мақтау қағаздары</span>
        </div>
      </div>

      <div class="card" style="display:grid;gap:14px">
        <div class="seg-tabs">
          <button class="${AUTH_STATE.mode === 'login' ? 'on' : ''}" data-amode="login">Кіру (${profs.length})</button>
          <button class="${AUTH_STATE.mode === 'reg' ? 'on' : ''}" data-amode="reg">Жаңа ойыншы</button>
        </div>
        <div id="authFormBox"></div>
        <button class="btn lg violet wide" id="btnDemoStart">🎮 Демо режим: бәрі ашық (+ 👁 Мұғалім режимі)</button>
        <small class="muted" style="text-align:center">Деректер осы құрылғыдағы браузерде сақталады. Интернетсіз де жұмыс істейді.</small>
      </div>
    </div>`;

  const stCtrl = mount3DStage($('#auth3D'), { charId: AUTH_STATE.char, anim: 'Wave' });
  $('#a3dWave').onclick = () => stCtrl && stCtrl.playAnim('Wave', true);
  $('#a3dDance').onclick = () => stCtrl && stCtrl.playAnim('Dance', true);
  $('#a3dJump').onclick = () => stCtrl && stCtrl.playAnim('Jump', true);

  $$('[data-amode]').forEach(b => {
    b.onclick = () => {
      sfx.click();
      AUTH_STATE.mode = b.dataset.amode;
      renderAuthScreen();
    };
  });
  $('#btnDemoStart').onclick = startDemoMode;

  const fbox = $('#authFormBox');
  if (AUTH_STATE.mode === 'reg') {
    fbox.innerHTML = `
      <form id="regForm" style="display:grid;gap:10px">
        <div>
          <label style="font-weight:800;font-size:.88rem">Атың</label>
          <input class="inp" id="regName" maxlength="20" placeholder="Мысалы: Әлихан" required>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div>
            <label style="font-weight:800;font-size:.88rem">Сынып</label>
            <input class="inp" id="regCls" maxlength="6" placeholder="7А" value="7А">
          </div>
          <div>
            <label style="font-weight:800;font-size:.88rem">PIN-код (4 цифр)</label>
            <input class="inp" id="regPin" type="password" inputmode="numeric" maxlength="4" placeholder="1234" required>
          </div>
        </div>
        <div>
          <label style="font-weight:800;font-size:.88rem">Бастапқы 3D роботыңды таңда:</label>
          <div class="char-grid-sm" style="margin-top:6px">
            ${CHARACTERS.slice(0, 3).map(c => `
              <button type="button" class="char-opt ${AUTH_STATE.char === c.id ? 'on' : ''}" data-c="${c.id}">
                <div><span class="dot" style="background:${c.color}"></span>${c.em} ${esc(c.name)}</div>
                <small class="muted">${esc(c.perk)}</small>
              </button>`).join('')}
          </div>
        </div>
        <div id="regErr" style="color:var(--bad);font-weight:800;font-size:.88rem" hidden></div>
        <button class="btn lg wide" type="submit">🚀 Ойынды бастау</button>
      </form>`;

    $$('[data-c]', fbox).forEach(b => {
      b.onclick = () => {
        sfx.click();
        AUTH_STATE.char = b.dataset.c;
        $$('[data-c]', fbox).forEach(x => x.classList.toggle('on', x === b));
        if (stCtrl) {
          stCtrl.setChar(AUTH_STATE.char, null);
          stCtrl.playAnim('ThumbsUp', true);
        }
      };
    });

    $('#regForm', fbox).onsubmit = e => {
      e.preventDefault();
      const name = $('#regName').value.trim();
      const cls = $('#regCls').value.trim() || '7А';
      const pin = $('#regPin').value.trim();
      const err = $('#regErr');
      if (name.length < 2) {
        err.hidden = false;
        err.textContent = 'Атыңды жаз (кемінде 2 әріп).';
        return sfx.bad();
      }
      if (!/^\d{4}$/.test(pin)) {
        err.hidden = false;
        err.textContent = 'PIN-код дәл 4 цифрдан тұруы керек (мысалы: 1234).';
        return sfx.bad();
      }
      P = createProfile({ name, cls, pin, char: AUTH_STATE.char });
      saveP();
      enterMainApp(true);
    };
  } else {
    fbox.innerHTML = `
      <div style="display:grid;gap:10px">
        <div class="prof-list">
          ${profs.map(p => {
            const ch = CHARACTERS.find(c => c.id === p.char) || CHARACTERS[0];
            return `<button class="prof-btn ${AUTH_STATE.selProf === p.id ? 'on' : ''}" data-pid="${p.id}">
              <span>${ch.em} <b>${esc(p.name)}</b> <small class="muted">(${esc(p.cls)} · ${lvlIdx(p.xp) + 1}-деңгей)</small></span>
              <span class="mono">${p.xp} XP</span>
            </button>`;
          }).join('')}
        </div>
        ${AUTH_STATE.selProf ? `
          <form id="loginForm" style="display:grid;gap:8px">
            <input class="inp" id="loginPin" type="password" inputmode="numeric" maxlength="4" placeholder="4 цифрлық PIN-кодты енгіз">
            <div id="loginErr" style="color:var(--bad);font-weight:800;font-size:.88rem" hidden></div>
            <button class="btn lg mint wide" type="submit">▶ Кіру</button>
          </form>` : '<small class="muted">Тізімнен өз профиліңді таңда.</small>'}
      </div>`;

    $$('[data-pid]', fbox).forEach(b => {
      b.onclick = () => {
        sfx.click();
        AUTH_STATE.selProf = b.dataset.pid;
        renderAuthScreen();
      };
    });
    const lf = $('#loginForm', fbox);
    if (lf) {
      lf.onsubmit = e => {
        e.preventDefault();
        const pf = profs.find(x => x.id === AUTH_STATE.selProf);
        const pin = $('#loginPin').value.trim();
        if (!pf || pf.pin !== pin) {
          const er = $('#loginErr');
          er.hidden = false;
          er.textContent = 'PIN-код қате!';
          return sfx.bad();
        }
        P = createProfile(pf);
        enterMainApp(false);
      };
    }
  }
}

function startDemoMode() {
  sfx.unlock();
  const allDone = {}, allStars = {}, allCerts = {}, allCards = {}, allAch = {};
  WORLDS.forEach(w => {
    PATH.forEach(node => {
      allDone[`${w.id}-${node}`] = true;
      if (node.startsWith('L')) allStars[`${w.id}-${node}`] = 3;
    });
    allCerts[w.id] = { date: Date.now(), stars: 3 };
  });
  allDone.boss = true;
  allCerts.boss = { date: Date.now(), stars: 3 };
  CARDS.forEach(c => (allCards[c.id] = 2));
  ACHIEVEMENTS.forEach(a => (allAch[a.id] = Date.now()));

  P = createProfile({
    id: 'demo',
    name: 'Демо Мұғалім',
    cls: 'USTAZ',
    char: 'bip',
    acc: 'crown',
    xp: 3500,
    coins: 9999,
    gems: 500,
    coupons: 5,
    done: allDone,
    gates: { w1: true, w2: true, w3: true, w4: true, w5: true, w6: true, boss: true, retro: true },
    stars: allStars,
    certs: allCerts,
    chars: CHARACTERS.map(c => c.id),
    accs: ACCESSORIES.map(a => a.id),
    themes: THEMES.map(t => t.id),
    toys: TOYS.map(t => t.id),
    cards: allCards,
    clues: CLUES.map(c => c.id),
    bits: HIDDEN_BITS.map(b => b.id),
    ach: allAch,
    inv: { magnifier: 5, hourglass: 5, shield: 5, masterkey: 5, potion: 5, snack: 10 },
    pet: { name: 'Битик', xp: 2600, food: 100, last: Date.now() },
    demo: true
  });
  saveP();
  enterMainApp(false);
}

/* ---------- НЕГІЗГІ ЭКРАНҒА КІРУ ЖӘНЕ HUD ---------- */
function enterMainApp(isFirst) {
  ensureDailyQuests();
  applyTheme(P.theme || 'light');
  $('#authScreen').hidden = true;
  $('#mainApp').hidden = false;
  $('#playOverlay').hidden = true;
  $('#mentorFab').hidden = false;
  updateHUD();
  switchTab('map');
  if (isFirst) {
    sfx.win();
    confettiRain();
    toast('🤖', `Қош келдің, ${P.name}!`, 'Алғашқы әлемді таңдап, квестті баста!');
  }
}

function updateHUD() {
  if (!P) return;
  const ch = currentChar();
  const l = lvlIdx(P.xp);
  const curLv = LEVELS[l];
  const nextLv = LEVELS[l + 1];
  const pct = nextLv ? clamp(((P.xp - curLv.xp) / (nextLv.xp - curLv.xp)) * 100, 0, 100) : 100;

  $('#hudAva').textContent = ch.em;
  $('#hudAva').style.background = ch.color;
  $('#hudName').textContent = `${P.name} (${P.cls})`;
  $('#hudTitle').textContent = `${curLv.em} ${curLv.t}`;
  $('#hudLvl').textContent = l + 1;
  $('#hudXpBar').style.width = pct + '%';
  $('#hudXpText').textContent = nextLv ? `${P.xp} / ${nextLv.xp} XP` : `${P.xp} XP (МАКС)`;
  $('#hudCoins').textContent = P.coins;
  $('#hudGems').textContent = P.gems;
  $('#hudStars').textContent = totalStars();
  $('#hudKeys').textContent = totalKeys();
  $('#hudStreak').textContent = P.streak;

  const qReady = P.daily && P.daily.list ? P.daily.list.filter(q => {
    const m = DAILY_QUESTS.find(x => x.id === q.id);
    return m && q.prog >= m.goal && !q.claimed;
  }).length : 0;
  const qDot = $('#passDot');
  if (qDot) {
    qDot.hidden = !qReady;
    qDot.textContent = qReady;
  }
  updateTeachBar();
}

function switchTab(tab) {
  CUR_TAB = tab;
  if (tab !== 'map') SELECTED_WORLD = null;
  $$('#navTabs .ntab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  renderCurrentTab();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderCurrentTab() {
  setMentorCtx(null);
  const v = $('#mainView');
  if (!v || !P) return;
  const map = {
    map: renderMapTab,
    hologram: renderHologramTab,
    arcade_hub: renderArcadeHubTab,
    shop: renderShopTab,
    bag: renderBagTab,
    pet: renderPetTab,
    pass: renderPassTab,
    leaders: renderLeadersTab,
    ach: renderAchTab,
    certs: renderCertsTab,
    library: renderLibraryTab
  };
  (map[CUR_TAB] || renderMapTab)(v);
  updateHUD();
}

/* =====================================================================
   1. ӘЛЕМДЕР КАРТАСЫ ЖӘНЕ КВЕСТ ЖОЛЫ
   ===================================================================== */
function renderMapTab(v) {
  if (SELECTED_WORLD) {
    renderWorldTrail(v, SELECTED_WORLD);
    return;
  }
  const ch = currentChar();
  const pSt = PET_STAGES[petStage(P)];
  v.innerHTML = `
    <div class="bento-top">
      <div class="stage3d-card" style="min-height:255px">
        <div class="stage3d-top">
          <span class="badge" style="--c:#ffd43b">${ch.em} ${esc(ch.name)} · 3D Аватар</span>
          <span class="badge" style="--c:#b2f2bb">${esc(ch.perk)}</span>
        </div>
        <div id="home3D" style="position:absolute;inset:0"></div>
        <div class="stage3d-bot">
          <button class="ibtn" id="h3dWave">👋 Сәлем</button>
          <button class="ibtn" id="h3dDance">💃 Билеу</button>
          <button class="ibtn" id="h3dJump">🚀 Секіру</button>
          <button class="ibtn" id="h3dWardrobe">🎩 Киім ауыстыру</button>
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px">
        <div>
          <span class="badge" style="--c:#9be7ff">⚡ Жылдам режимдер (ТОП-10)</span>
          <h3 style="margin-top:6px">Бір шертумен жаттығу</h3>
        </div>
        <div class="quick-modes">
          <button class="qmode" id="qmBlitz"><span class="qic" style="background:#ffd43b">⚡</span><div><b>Блиц 60 с</b><br><small class="muted">Рекорд: ${P.stats.blitzBest || 0}</small></div></button>
          <button class="qmode" id="qmPhoto"><span class="qic" style="background:#b2f2bb">📸</span><div><b>Фото-детектив</b><br><small class="muted">Шынайы фото</small></div></button>
          <button class="qmode" id="qmBuild"><span class="qic" style="background:#d0ebff">🛠️</span><div><b>ДК құрастыру</b><br><small class="muted">Шеберхана</small></div></button>
          <button class="qmode" id="qmDuel"><span class="qic" style="background:#ffc9c9">👥</span><div><b>Сынып дуэлі</b><br><small class="muted">2 ойыншы</small></div></button>
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="badge" style="--c:#ffd8a8">🐣 Цифрлық питомец</span>
          <span class="mono">❤️ ${P.pet.food}%</span>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <div style="font-size:3.2rem;animation:bob 2.2s infinite">${pSt.em}</div>
          <div>
            <h4>${esc(P.pet.name)} (${esc(pSt.n)})</h4>
            <small class="muted">XP: ${P.pet.xp} · Бонус: +${petStage(P) * 5}%</small>
          </div>
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn sm mint wide" id="qmPet">🍪 Қамқорлық</button>
          <button class="btn sm gold wide" id="qmGacha">🎲 Капсула</button>
        </div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:10px;margin-bottom:12px">
      <div>
        <h2>🏝️ Техно-Архипелаг: 8 Арал және Кілтпен ашылатын Қақпалар</h2>
        <span class="muted">Деңгейлерден 🔑 кілт жинап, келесі аралдың қақпасын аш! (1★=1🔑, 2★=1🔑, 3★=2🔑). ${P.demo ? '<b>ДЕМО: барлық арал мен қақпа ашық!</b>' : ''}</span>
      </div>
      <span class="badge" style="--c:#ffd43b;font-size:.92rem;padding:6px 14px">🔑 Жиналған кілт: ${totalKeys()} · 🧩 Бит: ${P.bits.length}/8 · 🕵️ Айғақ: ${P.clues.length}/8</span>
    </div>

    <div class="archipelago-box">
      <div class="sea-waves"></div>
      <div class="islands-chain">
        ${WORLDS.map((w, idx) => {
          const g = ISLAND_GATES[w.id];
          const gateOpen = isGateOpen(w.id);
          const canUnlock = !gateOpen && canUnlockGate(w.id);
          const st = worldStars(w.id);
          const doneGuard = !!P.done[`${w.id}-L4`];
          return `
            <div class="island-wrap">
              <div class="gate-banner ${gateOpen ? 'open' : canUnlock ? 'can-unlock' : 'locked'}">
                <span>${gateOpen ? '🔓' : canUnlock ? '🔑' : '🔒'} ⛩️ ${esc(g.name)}</span>
                ${gateOpen
                  ? `<button class="ibtn" data-anim-gate="${w.id}" style="padding:2px 8px;font-size:.74rem" title="Қақпаның ашылу анимациясын көру">⛩️ Қақпа</button>`
                  : `<span class="mono">🔑 ${totalKeys()}/${g.keys}</span>`}
              </div>

              <article class="island-card ${gateOpen ? '' : 'gate-closed'}">
                <div class="island-photo">
                  ${photoBox(w.photo)}
                  <span class="wcard-pill">${esc(g.terrain)}</span>
                  <span class="wcard-stars">⭐ ${st}/12 ${doneGuard ? '· ✅' : ''}</span>
                  ${!gateOpen ? `
                    <div class="island-gate-overlay">
                      <div style="font-size:2.4rem">⛩️🔒</div>
                      <b>${esc(g.name)} жабық</b>
                      <small>Ашу үшін: 🔑 ${g.keys} кілт керек (сенде: ${totalKeys()})</small>
                    </div>` : ''}
                </div>
                <div class="wcard-body">
                  <h3>${idx + 1}-арал: ${w.em} ${esc(w.name)}</h3>
                  <p class="muted" style="font-size:.86rem;margin:0">${esc(w.sub)}</p>
                  <div style="margin-top:auto;padding-top:8px;display:flex;gap:6px">
                    ${gateOpen
                      ? `<button class="btn wide" data-openw="${w.id}" style="background:${w.color}">🏝️ Аралға кіру ▶</button>`
                      : canUnlock
                        ? `<button class="btn gold wide" data-unlock-gate="${w.id}">🔑 Кілтпен қақпаны ашу!</button>`
                        : `<button class="btn ghost wide" disabled>🔒 ${g.keys} 🔑 кілт жина</button>`}
                  </div>
                </div>
              </article>
            </div>`;
        }).join('')}

        <!-- 7-арал: Финалдық Глюк вулканы аралы -->
        ${(() => {
          const g = ISLAND_GATES.boss;
          const gateOpen = isFinalUnlocked();
          const canUnlock = !gateOpen && canUnlockGate('boss');
          return `
            <div class="island-wrap">
              <div class="gate-banner ${gateOpen ? 'open' : canUnlock ? 'can-unlock' : 'locked'}">
                <span>${gateOpen ? '🔓' : canUnlock ? '🔑' : '🔒'} ⛩️ ${esc(g.name)}</span>
                ${gateOpen
                  ? `<button class="ibtn" data-anim-gate="boss" style="padding:2px 8px;font-size:.74rem">⛩️ Қақпа</button>`
                  : `<span class="mono">🔑 ${totalKeys()}/${g.keys}</span>`}
              </div>
              <article class="island-card ${gateOpen ? '' : 'gate-closed'}">
                <div class="island-photo">
                  ${photoBox(FINAL.photo)}
                  <span class="wcard-pill">${esc(g.terrain)}</span>
                  <span class="wcard-stars">${P.done.boss ? '🏆 Жеңілді!' : '18 🔑 кілт'}</span>
                  ${!gateOpen ? `
                    <div class="island-gate-overlay">
                      <div style="font-size:2.4rem">⛩️🔒</div>
                      <b>${esc(g.name)}</b>
                      <small>Ашу үшін: 🔑 18 кілт керек</small>
                    </div>` : ''}
                </div>
                <div class="wcard-body">
                  <h3>7-арал: 👾 ${esc(FINAL.name)}</h3>
                  <p class="muted" style="font-size:.86rem;margin:0">${esc(FINAL.story)}</p>
                  <div style="margin-top:auto;padding-top:8px">
                    ${gateOpen
                      ? `<button class="btn red wide" id="btnStartFinal">⚔️ Финалдық аралға кіру!</button>`
                      : canUnlock
                        ? `<button class="btn gold wide" data-unlock-gate="boss">🔑 Бас қақпаны кілтпен ашу!</button>`
                        : `<button class="btn ghost wide" disabled>🔒 18 🔑 кілт жина</button>`}
                  </div>
                </div>
              </article>
            </div>`;
        })()}

        <!-- 8-арал: Құпия Ретро зертхана аралы -->
        ${(() => {
          const g = ISLAND_GATES.retro;
          const gateOpen = isSecretUnlocked();
          const canUnlock = !gateOpen && canUnlockGate('retro');
          return `
            <div class="island-wrap">
              <div class="gate-banner ${gateOpen ? 'open' : canUnlock ? 'can-unlock' : 'locked'}">
                <span>${gateOpen ? '🔓' : canUnlock ? '🔑' : '🔒'} ⛩️ ${esc(g.name)}</span>
                ${gateOpen
                  ? `<button class="ibtn" data-anim-gate="retro" style="padding:2px 8px;font-size:.74rem">⛩️ Қақпа</button>`
                  : `<span class="mono">🧩 ${P.bits.length}/8</span>`}
              </div>
              <article class="island-card ${gateOpen ? '' : 'gate-closed'}">
                <div class="island-photo">
                  ${photoBox(SECRET.photo)}
                  <span class="wcard-pill">${esc(g.terrain)}</span>
                  <span class="wcard-stars">🧩 ${P.bits.length}/8 бит</span>
                  ${!gateOpen ? `
                    <div class="island-gate-overlay">
                      <div style="font-size:2.4rem">⛩️🔒</div>
                      <b>${esc(g.name)}</b>
                      <small>8 жасырын битті тауып аш (${P.bits.length}/8)</small>
                    </div>` : ''}
                </div>
                <div class="wcard-body">
                  <h3>8-арал: 🕹️ ${esc(SECRET.name)}</h3>
                  <p class="muted" style="font-size:.86rem;margin:0">${esc(SECRET.story)}</p>
                  <div style="margin-top:auto;padding-top:8px">
                    ${gateOpen
                      ? `<button class="btn gold wide" id="btnStartRetro">🕹️ Құпия аралға кіру ▶</button>`
                      : canUnlock
                        ? `<button class="btn gold wide" data-unlock-gate="retro">🔑 Уақыт қақпасын ашу!</button>`
                        : `<button class="btn ghost wide" disabled>🔒 8 жасырын битті тап</button>`}
                  </div>
                </div>
              </article>
            </div>`;
        })()}
      </div>
    </div>`;

  const hCtrl = mount3DStage($('#home3D'), { charId: P.char, accId: P.acc });
  $('#h3dWave').onclick = () => hCtrl && hCtrl.playAnim('Wave', true);
  $('#h3dDance').onclick = () => hCtrl && hCtrl.playAnim('Dance', true);
  $('#h3dJump').onclick = () => hCtrl && hCtrl.playAnim('Jump', true);
  $('#h3dWardrobe').onclick = () => switchTab('bag');

  $('#qmBlitz').onclick = startBlitzMode;
  $('#qmPhoto').onclick = () => startLevel('w1', null, ['photo', 'photo', 'photo', 'photo', 'photo'], '📸 Фото-детектив марафоны');
  $('#qmBuild').onclick = () => startLevel('w1', null, ['builder'], '🛠️ ДК құрастыру шеберханасы');
  $('#qmDuel').onclick = openClassDuelModal;
  $('#qmPet').onclick = () => switchTab('pet');
  $('#qmGacha').onclick = openGachaModal;

  $$('[data-openw]', v).forEach(b => {
    b.onclick = () => {
      sfx.click();
      SELECTED_WORLD = b.dataset.openw;
      renderMapTab(v);
    };
  });
  $$('[data-unlock-gate]', v).forEach(b => {
    b.onclick = () => openGateUnlockModal(b.dataset.unlockGate, false);
  });
  $$('[data-anim-gate]', v).forEach(b => {
    b.onclick = () => openGateUnlockModal(b.dataset.animGate, true);
  });
  const bf = $('#btnStartFinal', v);
  if (bf) bf.onclick = () => startLevel('boss', 'L4', ['quiz', 'tf', 'boss'], '👾 Финал: Глюк сервері');
  const br = $('#btnStartRetro', v);
  if (br) br.onclick = () => startLevel('retro', 'L1', ['quiz', 'tf', 'quiz', 'tf'], '🕹️ Құпия: Ретро зертхана');
}

// 3D Қақпаны кілтпен ашу модалі мен анимациясы
function openGateUnlockModal(wid, previewOnly = false) {
  const g = ISLAND_GATES[wid] || ISLAND_GATES.w2;
  const w = WORLDS.find(x => x.id === wid) || (wid === 'boss' ? FINAL : SECRET);
  sfx.click();

  const sh = openModal('gateunlock', `
    <div style="text-align:center;display:grid;gap:12px;justify-items:center">
      <span class="badge" style="--c:#ffd43b">⛩️ АРАЛ ҚАҚПАСЫ · ${esc(g.terrain)}</span>
      <h2>${esc(g.name)}</h2>
      <div class="gate3d-scene" id="gate3DScene">
        <div class="gate3d-frame">
          <div style="position:absolute;inset:0;display:grid;place-items:center;font-size:4rem">${w.em}</div>
          <div class="gate3d-door left">⛩️</div>
          <div class="gate3d-door right">⛩️</div>
        </div>
        <div class="gate3d-lock" id="gate3DLock">🔒</div>
      </div>
      <p class="muted" id="gateMsg" style="margin:0">
        <b>${esc(w.name)}</b> аралына өту үшін кілтті бұрап, қақпаны аш!
      </p>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="btn lg gold" id="btnTurnKey">🔑 Кілтті бұрап, қақпаны ашу!</button>
      </div>
    </div>`, { sm: true });

  $('#btnTurnKey', sh).onclick = b => {
    b.currentTarget.disabled = true;
    $('#gate3DLock', sh).textContent = '🔑';
    sfx.unlock();
    setTimeout(() => {
      $('#gate3DScene', sh).classList.add('open');
      sfx.chest();
      fireworks(2000);
      confettiRain();
      P.gates = P.gates || {};
      P.gates[wid] = true;
      saveP();
      $('#gateMsg', sh).innerHTML = `<b style="color:var(--good)">🔓 Қақпа айқара ашылды! Енді «${esc(w.name)}» аралына өте аласың!</b>`;
      b.currentTarget.textContent = '🏝️ Аралға өту ▶';
      b.currentTarget.disabled = false;
      b.currentTarget.onclick = () => {
        closeModal('gateunlock');
        if (wid === 'boss') startLevel('boss', 'L4', ['quiz', 'tf', 'boss'], '👾 Финал: Глюк сервері');
        else if (wid === 'retro') startLevel('retro', 'L1', ['quiz', 'tf', 'quiz', 'tf'], '🕹️ Құпия: Ретро зертхана');
        else {
          SELECTED_WORLD = wid;
          renderCurrentTab();
        }
      };
      if (previewOnly) renderCurrentTab();
    }, 350);
  };
}

// Әлем (Арал) ішіндегі қақпалар мен сынақтар жолы
function renderWorldTrail(v, wid) {
  const w = WORLDS.find(x => x.id === wid) || WORLDS[0];
  const nodeMeta = {
    L1: { ic: '⛩️', t: '1-қақпа: Танысу бекеті', sub: 'Квиз, Өтірік детекторы, Сөз құрастыр (+1..2 🔑 кілт)', col: '#ffd43b' },
    chest: { ic: '🎁', t: 'Қазына сандығы', sub: 'Тиындар, компонент карталары мен құралдар', col: '#ff922b' },
    L2: { ic: '⛩️', t: '2-қақпа: Түсіну бекеті', sub: 'Сымдарды қос, Сұрыптау, Кодтық құлып (+1..2 🔑 кілт)', col: '#4dabf7' },
    trap: { ic: '🪤', t: 'Глюк тұзағы!', sub: 'Сұраққа жауап беріп, тұзақтан өт', col: '#ff6b6b' },
    L3: { ic: '⛩️', t: '3-қақпа: Шеберхана бекеті', sub: 'ДК құрастыру, Жады, Фото-детектив (+1..2 🔑 кілт)', col: '#69db7c' },
    wheel: { ic: '🎡', t: 'Сәттілік қақпасы (Дөңгелек)', sub: 'Тегін айналдырып, сыйлық ұт!', col: '#da77f2' },
    L4: { ic: w.boss.em, t: `Бас қақпа Қорғаушысы: ${w.boss.name}`, sub: 'Босс шайқасы + Мақтау қағазы + Келесі арал кілті!', col: '#ff4d6d' }
  };

  const isNodeOpen = idx => {
    if (P.demo || idx === 0) return true;
    const prevKey = `${wid}-${PATH[idx - 1]}`;
    return !!P.done[prevKey];
  };

  v.innerHTML = `
    <div style="margin-bottom:14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <button class="ibtn" id="btnBackWorlds">← Барлық әлемдер</button>
      <h2>${w.em} ${esc(w.name)}</h2>
      <span class="badge" style="--c:${w.soft}">⭐ ${worldStars(wid)} / 12</span>
    </div>
    <div class="trail-wrap">
      <div class="card" style="display:grid;gap:12px">
        <div style="height:170px;border-radius:16px;overflow:hidden">${photoBox(w.photo, '', 'style="height:100%"')}</div>
        <h3>📖 Квест хикаясы</h3>
        <p class="muted" style="margin:0">${esc(w.story)}</p>
        <div class="card" style="background:var(--bg2);padding:12px">
          <b>🎯 Оқу тақырыбы:</b><br>
          <small class="muted">${esc(w.sub)}</small>
        </div>
        ${P.certs[wid] ? `<button class="btn gold wide" id="btnWorldCert">🎓 Осы әлемнің мақтау қағазы</button>` : ''}
      </div>

      <div class="trail-path">
        ${PATH.map((nodeId, idx) => {
          const m = nodeMeta[nodeId];
          const key = `${wid}-${nodeId}`;
          const done = !!P.done[key];
          const open = isNodeOpen(idx);
          const st = P.stars[key] || 0;
          return `
            <div class="tnode-row">
              <button class="tnode ${done ? 'done' : ''} ${open && !done ? 'cur' : ''}" data-node="${nodeId}" style="--c:${m.col}" ${open ? '' : 'disabled'}>
                <span>${open ? m.ic : '🔒'}</span>
                ${nodeId.startsWith('L') ? `<small style="font-size:.65rem;font-weight:900">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</small>` : ''}
              </button>
              <div class="tnode-lbl">
                <div style="font-weight:900">${esc(m.t)}</div>
                <small class="muted">${esc(m.sub)}</small>
              </div>
            </div>`;
        }).join('')}
      </div>
    </div>`;

  $('#btnBackWorlds', v).onclick = () => {
    sfx.click();
    SELECTED_WORLD = null;
    renderMapTab(v);
  };
  const wc = $('#btnWorldCert', v);
  if (wc) wc.onclick = () => openCertificateModal(wid);

  $$('[data-node]', v).forEach(b => {
    b.onclick = () => {
      const node = b.dataset.node;
      const key = `${wid}-${node}`;
      if (node.startsWith('L')) {
        startLevel(wid, node);
      } else if (node === 'chest') {
        openChestModal(doneKey(key) ? 'wood' : 'silver', () => {
          P.done[key] = true;
          saveP();
          renderWorldTrail(v, wid);
        });
      } else if (node === 'trap') {
        openTrapModal(wid, () => {
          P.done[key] = true;
          saveP();
          renderWorldTrail(v, wid);
        });
      } else if (node === 'wheel') {
        openWheelModal(() => {
          P.done[key] = true;
          saveP();
          renderWorldTrail(v, wid);
        });
      }
    };
  });
}
function doneKey(k) { return !!(P && P.done[k]); }

/* ---------- САНДЫҚ, ТҰЗАҚ ЖӘНЕ СӘТТІЛІК ДӨҢГЕЛЕГІ МОДАЛЬДАРЫ ---------- */
function openChestModal(type = 'silver', onDone = null) {
  const ch = CHESTS[type] || CHESTS.silver;
  sfx.chest();
  const coins = rnd(ch.coins[0], ch.coins[1]);
  const gems = rnd(ch.gems[0], ch.gems[1]);
  const drops = [`🪙 +${coins} тиын`];
  addCoins(coins);
  if (gems > 0) { addGems(gems); drops.push(`💎 +${gems} кристал`); }

  if (Math.random() < ch.itemChance) {
    const it = pick(ITEMS.filter(x => !x.booster));
    P.inv[it.id] = (P.inv[it.id] || 0) + 1;
    drops.push(`${it.em} ${it.name}`);
  }
  if (Math.random() < ch.cardChance) {
    const card = pick(CARDS);
    P.cards[card.id] = (P.cards[card.id] || 0) + 1;
    drops.push(`🃏 Карта: ${card.name}`);
  }
  if (Math.random() < ch.toyChance) {
    const availToys = TOYS.filter(t => !P.toys.includes(t.id));
    if (availToys.length) {
      const t = pick(availToys);
      P.toys.push(t.id);
      drops.push(`${t.em} Стикер: ${t.name}`);
    }
  }
  if (Math.random() < ch.clueChance) {
    const unclued = CLUES.filter(c => !P.clues.includes(c.id));
    if (unclued.length) {
      const cl = unclued[0];
      P.clues.push(cl.id);
      drops.push(`🕵️ Айғақ: ${cl.em}`);
    }
  }
  if (Math.random() < 0.35) {
    P.coupons = (P.coupons || 0) + 1;
    drops.push(`🎟️ −30% жеңілдік купоны`);
  }
  bumpStat('chests', 1);
  confettiRain();

  openModal('chest', `
    <div style="text-align:center;display:grid;gap:12px;justify-items:center">
      <div style="font-size:4.5rem;animation:bob 1.2s infinite">${ch.em}</div>
      <h2>${esc(ch.name)} ашылды!</h2>
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
        ${drops.map(d => `<span class="badge" style="--c:#ffd43b;font-size:.95rem;padding:8px 14px">${esc(d)}</span>`).join('')}
      </div>
      <button class="btn lg mint" data-close>Қалтаға салу 🎒</button>
    </div>`, { sm: true, onClose: onDone });
}

function openTrapModal(wid, onDone) {
  const item = pickFromBank(wid, 'mcq');
  const order = shuffle([0, 1, 2, 3]);
  sfx.bad();

  const sh = openModal('trap', `
    <div style="display:grid;gap:10px">
      <span class="badge" style="--c:#ffc9c9;width:fit-content">🪤 ГЛЮК ТҰЗАҒЫ!</span>
      <h3>Тұзақтан шығу үшін сұраққа дұрыс жауап бер:</h3>
      <p style="font-weight:800;font-size:1.1rem;margin:4px 0">${esc(item.q)}</p>
      <div class="opts-grid">
        ${order.map((orig, k) => `<button class="opt-btn ${isTeachMode() && orig === item.c ? 'teach-mark' : ''}" data-orig="${orig}">
          <span class="opt-k">${'ABCD'[k]}</span><span>${esc(item.o[orig])}</span>
        </button>`).join('')}
      </div>
      <div id="trapFb"></div>
    </div>`, { closable: false });

  $$('.opt-btn', sh).forEach(b => {
    b.onclick = () => {
      $$('.opt-btn', sh).forEach(x => (x.disabled = true));
      const orig = +b.dataset.orig;
      if (orig === item.c) {
        b.classList.add('right');
        sfx.good();
        addCoins(45, b);
        bumpStat('trapsOk', 1);
        $('#trapFb', sh).innerHTML = `<div class="fb-card ok">✅ Тұзақ залалсыздандырылды! +45 🪙 <div style="margin-top:8px"><button class="btn sm mint" id="trapClose">Жалғастыру ➜</button></div></div>`;
      } else {
        b.classList.add('wrong');
        sfx.bad();
        P.coins = Math.max(0, P.coins - 15);
        $('#trapFb', sh).innerHTML = `<div class="fb-card bad">❌ Қате! −15 🪙. ${esc(item.e[orig])}<br><b>Дұрысы:</b> ${esc(item.o[item.c])} <div style="margin-top:8px"><button class="btn sm" id="trapClose">Жалғастыру ➜</button></div></div>`;
      }
      saveP();
      updateHUD();
      $('#trapClose', sh).onclick = () => {
        closeModal('trap');
        if (onDone) onDone();
      };
    };
  });
}

function openWheelModal(onDone) {
  const sh = openModal('wheel', `
    <div style="text-align:center;display:grid;gap:12px;justify-items:center">
      <h2>🎡 Сәттілік дөңгелегі</h2>
      <p class="muted" style="margin:0">Дөңгелекті айналдырып, кездейсоқ сыйлық ұтып ал!</p>
      <div id="wheelVisual" style="width:220px;height:220px;border-radius:50%;border:4px solid var(--line);box-shadow:var(--shadow);display:grid;place-items:center;font-size:3.2rem;background:conic-gradient(#ffd43b 0 45deg,#9be7ff 45deg 90deg,#c3f0ca 90deg 135deg,#ffb3c7 135deg 180deg,#d6c8ff 180deg 225deg,#ffe0a3 225deg 270deg,#e2e8f0 270deg 315deg,#a7f3d0 315deg 360deg);transition:transform 2.2s cubic-bezier(.15,.85,.25,1)">🎯</div>
      <div id="wheelOut" style="min-height:36px;font-weight:900;font-size:1.2rem"></div>
      <button class="btn lg gold" id="btnSpinWheel">🎡 Айналдыру!</button>
    </div>`, { sm: true, onClose: onDone });

  $('#btnSpinWheel', sh).onclick = b => {
    b.currentTarget.disabled = true;
    const prize = pick(WHEEL);
    const deg = 1080 + rnd(0, 359);
    $('#wheelVisual', sh).style.transform = `rotate(${deg}deg)`;
    sfx.chest();
    setTimeout(() => {
      bumpStat('wheel', 1);
      if (prize.coins) addCoins(prize.coins);
      if (prize.gems) addGems(prize.gems);
      if (prize.item) P.inv[prize.item] = (P.inv[prize.item] || 0) + 1;
      if (prize.coupon) P.coupons = (P.coupons || 0) + 1;
      saveP();
      confettiRain();
      $('#wheelOut', sh).innerHTML = `🎉 Ұтыс: <span class="badge" style="--c:#ffd43b">${esc(prize.t)}</span>`;
      if (prize.chest) {
        setTimeout(() => { closeModal('wheel'); openChestModal('silver', onDone); }, 900);
      }
    }, 2250);
  };
}

/* =====================================================================
   2. 🕹️ 3D ГОЛОГРАММА ЗЕРТХАНАСЫ (Интерактивті 3D объектілер)
   ===================================================================== */
function renderHologramTab(v) {
  const models = [
    { id: 'cpu', em: '🧠', name: 'Процессор (CPU)', photo: 'cpu_socket', desc: 'Миллиардтаған транзистордан тұратын есептеу ядросы. Астында алтын байланыс пиндері, үстінде жылу таратқыш қақпағы (IHS) орналасады.' },
    { id: 'gpu', em: '🎮', name: 'Видеокарта (GPU)', photo: 'gpu', desc: '3D-графика мен ойындарды өңдейтін қуатты адаптер. 2 желдеткіші, радиаторы және PCIe алтын жолағы бар.' },
    { id: 'ram', em: '🧩', name: 'Оперативті жады (RAM)', photo: 'w_ram', desc: 'Ашық бағдарламаларды уақытша сақтайтын жылдам модуль. Қара чиптерде деректер компьютер өшкенше тұрады.' },
    { id: 'mobo', em: '🟩', name: 'Аналық тақта', photo: 'motherboard', desc: 'Процессор сокеті, RAM слоттары, PCIe және VRM радиаторлары орналасқан негізгі жүйелік плата.' },
    { id: 'hdd', em: '💿', name: 'Қатқыл диск (HDD)', photo: 'hdd', desc: 'Жылдам айналатын магниттік пластина мен оқу/жазу бастиегінен тұратын жинақтауыш.' },
    { id: 'virus', em: '👾', name: 'Глюк-Вирус (Босс)', photo: 'matrix', desc: 'Қорғалмаған жүйелерге енетін зиянды кодтың 3D голограммасы. Антивирус пен брандмауэр оны тоқтатады!' },
    { id: null, em: '🤖', name: '3D Робот Аватар', photo: 'laptop_code', desc: 'Сенің 3D көмекші роботың! Ол тапсырмаларды орындағанда қуанады, билейді және аксессуарлар тағады.' }
  ];
  let cur = models[0];

  v.innerHTML = `
    ${hiddenBitHTML('chars')}
    <div style="margin-bottom:14px">
      <h2>🕹️ 3D Голограмма және Аппараттық мұражай</h2>
      <span class="muted">3D объектілерді тышқанмен не саусақпен 360° айналдырып, шынайы фотосуретімен салыстыр!</span>
    </div>
    <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:16px;align-items:start" class="trail-wrap">
      <div class="stage3d-card" style="min-height:400px">
        <div class="stage3d-top">
          <span class="badge" style="--c:#ffd43b" id="holoTitle">${cur.em} ${esc(cur.name)}</span>
          <span class="badge" style="--c:#9be7ff">360° WebGL 3D</span>
        </div>
        <div id="holo3D" style="position:absolute;inset:0"></div>
        <div class="stage3d-bot" id="holoBtns">
          ${models.map((m, i) => `<button class="ibtn ${i === 0 ? 'on' : ''}" data-mid="${m.id ?? 'robot'}">${m.em} ${esc(m.name.split(' ')[0])}</button>`).join('')}
        </div>
      </div>

      <div class="card" style="display:grid;gap:12px" id="holoInfoCard"></div>
    </div>`;

  const st = mount3DStage($('#holo3D'), { charId: P.char, accId: P.acc, hwType: cur.id });

  const updateInfo = m => {
    $('#holoTitle', v).textContent = `${m.em} ${m.name}`;
    $('#holoInfoCard', v).innerHTML = `
      <div style="height:190px;border-radius:16px;overflow:hidden">${photoBox(m.photo, '', 'style="height:100%"')}</div>
      <h3>${m.em} ${esc(m.name)}</h3>
      <p style="margin:0">${esc(m.desc)}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn sm mint" id="btnHoloQuiz">❓ Осы құрылғы бойынша сұрақ</button>
      </div>`;
    $('#btnHoloQuiz', v).onclick = () => startLevel('w1', null, ['quiz', 'photo', 'tf'], `🕹️ 3D сынақ: ${m.name}`);
  };
  updateInfo(cur);

  $$('[data-mid]', v).forEach(b => {
    b.onclick = () => {
      sfx.click();
      const id = b.dataset.mid === 'robot' ? null : b.dataset.mid;
      cur = models.find(x => x.id === id) || models[0];
      if (st) st.setHardware(id);
      updateInfo(cur);
    };
  });
}

/* =====================================================================
   3. ⚡ АРНАЙЫ РЕЖИМДЕР (Блиц, Сынып дуэлі, Капсула автоматы т.б.)
   ===================================================================== */
function renderArcadeHubTab(v) {
  v.innerHTML = `
    <div style="margin-bottom:14px">
      <h2>⚡ Арнайы геймификациялық режимдер</h2>
      <span class="muted">Сыныппен немесе жеке ойнауға арналған 6 ерекше режим</span>
    </div>
    <div class="worlds-grid">
      <div class="card" style="display:grid;gap:10px">
        <div style="height:140px;border-radius:14px;overflow:hidden">${photoBox('gaming_setup', '', 'style="height:100%"')}</div>
        <h3>⚡ Блиц 60 секунд</h3>
        <p class="muted" style="margin:0">1 минут ішінде қанша сұраққа үлгересің? Жеке рекордың: <b>${P.stats.blitzBest || 0}</b></p>
        <button class="btn gold wide" id="hubBlitz">▶ Блицті бастау</button>
      </div>

      <div class="card" style="display:grid;gap:10px">
        <div style="height:140px;border-radius:14px;overflow:hidden">${photoBox('gamer', '', 'style="height:100%"')}</div>
        <h3>👥 Сынып дуэлі (2 ойыншы)</h3>
        <p class="muted" style="margin:0">Бір экранда екі оқушы жарысады! Кім бірінші дұрыс басса — сол ұпай алады.</p>
        <button class="btn pink wide" id="hubDuel">⚔️ Дуэльді ашу</button>
      </div>

      <div class="card" style="display:grid;gap:10px">
        <div style="height:140px;border-radius:14px;overflow:hidden">${photoBox('pc_case', '', 'style="height:100%"')}</div>
        <h3>🛠️ ДК құрастыру шеберханасы</h3>
        <p class="muted" style="margin:0">Бюджет пен қуат блогын есептеп, аналық тақтаға бөлшектерді орнат!</p>
        <button class="btn mint wide" id="hubBuild">🛠️ Шеберханаға кіру</button>
      </div>

      <div class="card" style="display:grid;gap:10px">
        <div style="height:140px;border-radius:14px;overflow:hidden">${photoBox('cpu_socket', '', 'style="height:100%"')}</div>
        <h3>📸 Фото-детектив</h3>
        <p class="muted" style="margin:0">Бұлдыр фотосурет анықталғанша құрылғыны танып үлгер!</p>
        <button class="btn sky wide" id="hubPhoto">📸 Детективті бастау</button>
      </div>

      <div class="card" style="display:grid;gap:10px">
        <div style="height:140px;border-radius:14px;overflow:hidden">${photoBox('desk_setup', '', 'style="height:100%"')}</div>
        <h3>🧺 Аркада-аулағыш</h3>
        <p class="muted" style="margin:0">Себетпен тек сұралған санаттағы құрылғылар мен бағдарламаларды ұста!</p>
        <button class="btn violet wide" id="hubArcade">🧺 Аркада ойнау</button>
      </div>

      <div class="card" style="display:grid;gap:10px">
        <div style="height:140px;border-radius:14px;overflow:hidden">${photoBox('rgb_pc', '', 'style="height:100%"')}</div>
        <h3>🎲 Капсула автоматы (Gacha)</h3>
        <p class="muted" style="margin:0">Кепілдік санағышы бар капсуладан сирек стикерлер мен карталар ұтып ал!</p>
        <button class="btn wide" id="hubGacha">🎲 Капсула ашу (60 🪙)</button>
      </div>
    </div>`;

  $('#hubBlitz', v).onclick = startBlitzMode;
  $('#hubDuel', v).onclick = openClassDuelModal;
  $('#hubBuild', v).onclick = () => startLevel('w1', null, ['builder', 'builder'], '🛠️ ДК Шеберханасы');
  $('#hubPhoto', v).onclick = () => startLevel('w1', null, ['photo', 'photo', 'photo', 'photo', 'photo'], '📸 Фото-детектив');
  $('#hubArcade', v).onclick = () => startLevel('w3', null, ['arcade'], '🧺 Аркада-аулағыш');
  $('#hubGacha', v).onclick = openGachaModal;
}

// Блиц 60 с
function startBlitzMode() {
  let timeLeft = 60 + extraSeconds();
  let right = 0;
  let ended = false;
  const allMcq = [];
  WORLDS.forEach(w => allMcq.push(...CONTENT[w.id].mcq));

  const sh = openModal('blitz', `
    <div style="display:grid;gap:12px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="badge" style="--c:#ffd43b">⚡ БЛИЦ 60 СЕКУНД</span>
        <span class="mono" style="font-size:1.3rem" id="blitzTimer">⏱️ ${timeLeft}с · ✅ 0</span>
      </div>
      <div id="blitzQBox"></div>
    </div>`, { closable: false });

  const timer = setInterval(() => {
    if (ended) return;
    timeLeft--;
    const tEl = $('#blitzTimer', sh);
    if (tEl) tEl.textContent = `⏱️ ${timeLeft}с · ✅ ${right}`;
    if (timeLeft <= 0) {
      ended = true;
      clearInterval(timer);
      bumpStat('blitz', 1);
      if (right > (P.stats.blitzBest || 0)) P.stats.blitzBest = right;
      addXP(right * 12);
      addCoins(right * 6);
      sfx.win();
      confettiRain();
      $('#blitzQBox', sh).innerHTML = `
        <div style="text-align:center;padding:18px">
          <h2>🏁 Уақыт бітті! Нәтиже: ${right} дұрыс жауап</h2>
          <p class="muted">Сыйлық: +${right * 12} XP және +${right * 6} 🪙</p>
          <button class="btn lg mint" data-close>Жабу</button>
        </div>`;
      $('[data-close]', sh).onclick = () => closeModal('blitz');
    }
  }, 1000);

  const nextQ = () => {
    if (ended) return;
    const item = pick(allMcq);
    const order = shuffle([0, 1, 2, 3]);
    $('#blitzQBox', sh).innerHTML = `
      <h3 style="margin-bottom:10px">${esc(item.q)}</h3>
      <div class="opts-grid">
        ${order.map((orig, k) => `<button class="opt-btn ${isTeachMode() && orig === item.c ? 'teach-mark' : ''}" data-orig="${orig}">
          <span class="opt-k">${'ABCD'[k]}</span><span>${esc(item.o[orig])}</span>
        </button>`).join('')}
      </div>`;
    $$('.opt-btn', sh).forEach(b => {
      b.onclick = () => {
        if (+b.dataset.orig === item.c) {
          right++;
          bumpStat('correct', 1);
          sfx.good();
        } else {
          sfx.bad();
        }
        nextQ();
      };
    });
  };
  nextQ();
}

// Сынып дуэлі (2 ойыншы бір экранда)
function openClassDuelModal() {
  let s1 = 0, s2 = 0, round = 0;
  const maxR = 5;
  const allMcq = [];
  WORLDS.forEach(w => allMcq.push(...CONTENT[w.id].mcq));

  const sh = openModal('duel', `<div id="duelWrap"></div>`);
  const nextRound = () => {
    if (round >= maxR) {
      bumpStat('duels', 1);
      addCoins(50);
      sfx.win();
      confettiRain();
      const winTxt = s1 > s2 ? '🏆 1-ойыншы жеңді!' : s2 > s1 ? '🏆 2-ойыншы жеңді!' : '🤝 Достық жеңді (тең)!';
      $('#duelWrap', sh).innerHTML = `
        <div style="text-align:center;display:grid;gap:12px">
          <h2>${winTxt}</h2>
          <p class="mono" style="font-size:1.5rem">🔵 ${s1} : ${s2} 🟠</p>
          <button class="btn lg mint" data-close>Тамаша!</button>
        </div>`;
      return;
    }
    round++;
    const item = pick(allMcq);
    const order = shuffle([0, 1, 2, 3]);
    let locked = false;

    $('#duelWrap', sh).innerHTML = `
      <div style="text-align:center;margin-bottom:10px">
        <span class="badge" style="--c:#ffd43b">👥 СЫНЫП ДУЭЛІ · Раунд ${round}/${maxR}</span>
        <h3 style="margin-top:8px">${esc(item.q)}</h3>
      </div>
      <div class="duel-board">
        <div class="duel-side" style="background:rgba(28,146,255,0.1)">
          <h4>🔵 1-ойыншы (${s1} ұпай)</h4>
          <div style="display:grid;gap:8px;margin-top:8px">
            ${order.map(orig => `<button class="opt-btn" data-p="1" data-orig="${orig}">${esc(item.o[orig])}</button>`).join('')}
          </div>
        </div>
        <div class="duel-side" style="background:rgba(255,107,44,0.1)">
          <h4>🟠 2-ойыншы (${s2} ұпай)</h4>
          <div style="display:grid;gap:8px;margin-top:8px">
            ${order.map(orig => `<button class="opt-btn" data-p="2" data-orig="${orig}">${esc(item.o[orig])}</button>`).join('')}
          </div>
        </div>
      </div>`;

    $$('[data-p]', sh).forEach(b => {
      b.onclick = () => {
        if (locked) return;
        locked = true;
        const pl = +b.dataset.p;
        const ok = +b.dataset.orig === item.c;
        if (ok) {
          b.classList.add('right');
          if (pl === 1) s1++; else s2++;
          sfx.good();
        } else {
          b.classList.add('wrong');
          if (pl === 1) s2++; else s1++;
          sfx.bad();
        }
        setTimeout(nextRound, 900);
      };
    });
  };
  nextRound();
}

// Капсула автоматы (Gacha)
function openGachaModal() {
  const draw = (msg = '') => {
    const sh = openModal('gacha', `
      <div style="text-align:center;display:grid;gap:12px;justify-items:center">
        <span class="badge" style="--c:#ffd43b">🎲 КАПСУЛА АВТОМАТЫ · Кепілдік: ${P.gachaPity || 0}/5</span>
        <div style="font-size:4.4rem;animation:bob 1.5s infinite">🔮</div>
        <p class="muted" style="margin:0">Әр 5-ші капсуладан сирек немесе аңыздық стикер/карта міндетті түрде түседі!</p>
        ${msg ? `<div class="fb-card ok" style="width:100%">${msg}</div>` : ''}
        <div style="display:flex;gap:10px">
          <button class="btn lg gold" id="btnRollGacha" ${P.coins >= 60 ? '' : 'disabled'}>🎲 1 капсула ашу (60 🪙)</button>
          <button class="btn ghost" data-close>Жабу</button>
        </div>
      </div>`, { sm: true });

    $('#btnRollGacha', sh).onclick = () => {
      if (P.coins < 60) return;
      P.coins -= 60;
      P.gachaPity = (P.gachaPity || 0) + 1;
      sfx.chest();
      confettiRain();
      let resultTxt = '';
      if (P.gachaPity >= 5 || Math.random() < 0.45) {
        P.gachaPity = 0;
        const pool = TOYS.filter(t => !P.toys.includes(t.id));
        if (pool.length) {
          const t = pick(pool);
          P.toys.push(t.id);
          resultTxt = `🎉 Жаңа стикер: <b>${t.em} ${esc(t.name)}</b>!`;
        } else {
          const c = pick(CARDS);
          P.cards[c.id] = (P.cards[c.id] || 0) + 1;
          resultTxt = `🃏 Голографиялық карта: <b>${esc(c.name)}</b>!`;
        }
      } else {
        const c = pick(CARDS);
        P.cards[c.id] = (P.cards[c.id] || 0) + 1;
        resultTxt = `🃏 Компонент картасы: <b>${esc(c.name)}</b> (×${P.cards[c.id]})`;
      }
      saveP();
      updateHUD();
      draw(resultTxt);
    };
  };
  draw();
}

/* =====================================================================
   4. 🛒 ДҮКЕН ЖӘНЕ ЖЕҢІЛДІКТЕР
   ===================================================================== */
function renderShopTab(v) {
  const seed = hashSeed(todayKey());
  const dealItem = ITEMS[seed % ITEMS.length];
  const disc = shopDiscount();

  const finalPrice = (base, isDeal = false) => {
    let p = base;
    if (isDeal) p *= 0.5;
    if (disc) p *= 1 - disc;
    if (USE_COUPON && P.coupons > 0) p *= 0.7;
    return Math.max(5, Math.round(p));
  };

  v.innerHTML = `
    ${hiddenBitHTML('shop')}
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">
      <div>
        <h2>🛒 Техно-Дүкен және Жеңілдіктер</h2>
        <span class="muted">Күн тауары −50% · Купондарың: 🎟️ ${P.coupons || 0}</span>
      </div>
      <label class="ibtn" style="cursor:pointer;background:${USE_COUPON ? '#ffd43b' : 'var(--card-solid)'}">
        <input type="checkbox" id="chkCoupon" ${USE_COUPON ? 'checked' : ''} ${P.coupons > 0 ? '' : 'disabled'}>
        🎟️ −30% купонды қолдану (${P.coupons || 0})
      </label>
    </div>

    <!-- Күн тауары -50% -->
    <div class="card" style="background:linear-gradient(120deg,#fff3bf,#ffd8a8);color:#17181c;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
      <div style="display:flex;align-items:center;gap:12px">
        <div style="font-size:2.8rem">${dealItem.em}</div>
        <div>
          <span class="badge" style="--c:#ff6b2c;color:#fff">🔥 КҮН ТАУАРЫ −50%</span>
          <h3 style="margin-top:4px">${esc(dealItem.name)}</h3>
          <small>${esc(dealItem.desc)}</small>
        </div>
      </div>
      <button class="btn gold" data-buy-item="${dealItem.id}" data-deal="1">
        <s>${dealItem.price}</s> ${finalPrice(dealItem.price, true)} 🪙 сатып алу
      </button>
    </div>

    <h3 style="margin:14px 0 8px">🧰 Пайдалы құралдар мен Бустерлер</h3>
    <div class="worlds-grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
      ${ITEMS.map(it => {
        const pr = it.gems ? it.gems : finalPrice(it.price, it.id === dealItem.id);
        return `<div class="card" style="display:grid;gap:6px;text-align:center">
          <div style="font-size:2.4rem">${it.em}</div>
          <b>${esc(it.name)}</b>
          <small class="muted">${esc(it.desc)}</small>
          <small class="mono">Рюкзакта: ${(P.inv && P.inv[it.id]) || 0}</small>
          <button class="btn sm ${it.gems ? 'sky' : 'gold'}" data-buy-item="${it.id}" data-deal="${it.id === dealItem.id ? 1 : 0}">
            ${pr} ${it.gems ? '💎' : '🪙'}
          </button>
        </div>`;
      }).join('')}
    </div>

    <h3 style="margin:20px 0 8px">🎩 3D Робот аксессуарлары мен Кейіпкерлер</h3>
    <div class="worlds-grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
      ${ACCESSORIES.map(a => {
        const owned = P.accs.includes(a.id);
        const pr = a.gems ? a.gems : finalPrice(a.price);
        return `<div class="card" style="display:grid;gap:6px;text-align:center">
          <div style="font-size:2.3rem">${a.em}</div>
          <b>${esc(a.name)}</b>
          ${owned
            ? `<button class="btn sm mint" data-equip-acc="${a.id}">${P.acc === a.id ? '✓ Тағылған' : 'Тағу'}</button>`
            : `<button class="btn sm ${a.gems ? 'sky' : ''}" data-buy-acc="${a.id}">${pr} ${a.gems ? '💎' : '🪙'}</button>`}
        </div>`;
      }).join('')}
    </div>

    <h3 style="margin:20px 0 8px">🎨 Интерфейс тақырыптары</h3>
    <div class="worlds-grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
      ${THEMES.map(t => {
        const owned = P.themes.includes(t.id);
        return `<div class="card" style="display:grid;gap:6px;text-align:center">
          <div style="font-size:2.2rem">${t.em}</div>
          <b>${esc(t.name)}</b>
          ${owned
            ? `<button class="btn sm mint" data-set-theme="${t.id}">${P.theme === t.id ? '✓ Белсенді' : 'Қосу'}</button>`
            : `<button class="btn sm" data-buy-theme="${t.id}">${t.gems ? t.gems + ' 💎' : finalPrice(t.price) + ' 🪙'}</button>`}
        </div>`;
      }).join('')}
    </div>`;

  $('#chkCoupon', v).onchange = e => {
    USE_COUPON = e.target.checked;
    renderShopTab(v);
  };

  $$('[data-buy-item]', v).forEach(b => {
    b.onclick = () => {
      const it = ITEMS.find(x => x.id === b.dataset.buyItem);
      const isDeal = b.dataset.deal === '1';
      if (it.gems) {
        if (P.gems < it.gems) return toast('💎', 'Кристал жетпейді!');
        P.gems -= it.gems;
      } else {
        const pr = finalPrice(it.price, isDeal);
        if (P.coins < pr) return toast('🪙', 'Тиын жетпейді!');
        P.coins -= pr;
        if (USE_COUPON && P.coupons > 0) { P.coupons--; USE_COUPON = false; }
      }
      if (it.booster) P.boost[it.id] = true;
      else P.inv[it.id] = (P.inv[it.id] || 0) + 1;
      bumpStat('bought', 1);
      sfx.coin();
      burstEl(b, { n: 28 });
      toast(it.em, `${it.name} сатып алынды!`);
      renderShopTab(v);
      updateHUD();
    };
  });

  $$('[data-buy-acc]', v).forEach(b => {
    b.onclick = () => {
      const a = ACCESSORIES.find(x => x.id === b.dataset.buyAcc);
      if (a.gems) {
        if (P.gems < a.gems) return toast('💎', 'Кристал жетпейді!');
        P.gems -= a.gems;
      } else {
        const pr = finalPrice(a.price);
        if (P.coins < pr) return toast('🪙', 'Тиын жетпейді!');
        P.coins -= pr;
        if (USE_COUPON && P.coupons > 0) { P.coupons--; USE_COUPON = false; }
      }
      P.accs.push(a.id);
      P.acc = a.id;
      bumpStat('bought', 1);
      sfx.coin();
      toast(a.em, `${a.name} тағылды!`);
      renderShopTab(v);
      updateHUD();
    };
  });

  $$('[data-equip-acc]', v).forEach(b => {
    b.onclick = () => {
      const id = b.dataset.equipAcc;
      P.acc = P.acc === id ? null : id;
      sfx.click();
      saveP();
      renderShopTab(v);
    };
  });

  $$('[data-buy-theme]', v).forEach(b => {
    b.onclick = () => {
      const t = THEMES.find(x => x.id === b.dataset.buyTheme);
      if (t.gems) {
        if (P.gems < t.gems) return toast('💎', 'Кристал жетпейді!');
        P.gems -= t.gems;
      } else {
        const pr = finalPrice(t.price);
        if (P.coins < pr) return toast('🪙', 'Тиын жетпейді!');
        P.coins -= pr;
      }
      P.themes.push(t.id);
      P.theme = t.id;
      applyTheme(t.id);
      sfx.unlock();
      saveP();
      renderShopTab(v);
      updateHUD();
    };
  });

  $$('[data-set-theme]', v).forEach(b => {
    b.onclick = () => {
      P.theme = b.dataset.setTheme;
      applyTheme(P.theme);
      sfx.click();
      saveP();
      renderShopTab(v);
    };
  });
}

/* =====================================================================
   5. 🎒 РЮКЗАК, 3D ГАРДЕРОБ, КАРТАЛАР АЛЬБОМЫ ЖӘНЕ ДЕТЕКТИВ ТАҚТАСЫ
   ===================================================================== */
function renderBagTab(v) {
  v.innerHTML = `
    ${hiddenBitHTML('bag')}
    <div style="display:grid;grid-template-columns:340px 1fr;gap:16px;align-items:start" class="trail-wrap">
      <!-- 3D Киім бөлмесі -->
      <div class="card" style="display:grid;gap:10px">
        <h3>🤖 3D Робот Гардеробы</h3>
        <div class="stage3d-card" style="min-height:240px">
          <div id="bag3D" style="position:absolute;inset:0"></div>
        </div>
        <div style="font-weight:800;font-size:.86rem">Кейіпкерді таңдау:</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          ${CHARACTERS.map(c => {
            const unlocked = P.demo || P.chars.includes(c.id) || (c.unlock.type === 'level' && lvlIdx(P.xp) + 1 >= c.unlock.v) || (c.unlock.type === 'secret' && isSecretUnlocked());
            return `<button class="ibtn" data-sel-char="${c.id}" ${unlocked ? '' : 'disabled'} style="background:${P.char === c.id ? '#ffd43b' : 'var(--card-solid)'}">
              ${c.em} ${esc(c.name)}
            </button>`;
          }).join('')}
        </div>
        <div style="font-weight:800;font-size:.86rem;margin-top:4px">3D Аксессуар:</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          <button class="ibtn" data-sel-acc="" style="background:${!P.acc ? '#ffd43b' : 'var(--card-solid)'}">Жоқ</button>
          ${ACCESSORIES.filter(a => P.demo || P.accs.includes(a.id)).map(a => `
            <button class="ibtn" data-sel-acc="${a.id}" style="background:${P.acc === a.id ? '#ffd43b' : 'var(--card-solid)'}">${a.em} ${esc(a.name)}</button>
          `).join('')}
        </div>
      </div>

      <div style="display:grid;gap:18px">
        <!-- Голографиялық Компонент карталары (16 нақты фотомен) -->
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3>🃏 Компонент карталары альбомы (${Object.keys(P.cards).length}/${CARDS.length})</h3>
            <span class="badge" style="--c:#d6c8ff">Нақты фотосуреттер</span>
          </div>
          <div class="cards-grid">
            ${CARDS.map(c => {
              const cnt = P.cards[c.id] || 0;
              const rar = RARITY[c.r];
              return `<div class="tcard ${cnt ? 'holo' : 'locked'}">
                ${photoBox(c.photo)}
                <div style="padding:10px">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <b>${esc(c.name)}</b>
                    <span class="badge" style="--c:${rar.c};font-size:.68rem">${rar.n} ${cnt ? '×' + cnt : ''}</span>
                  </div>
                  <p class="muted" style="font-size:.78rem;margin:6px 0">${cnt ? esc(c.fact) : 'Сандықтан немесе капсуладан табылады'}</p>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <!-- Глюк ісі: 8 айғақ тақтасы -->
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3>🕵️ «Глюк ісі» детектив тақтасы (${P.clues.length}/8 айғақ)</h3>
            ${P.clues.length >= 8 && !P.caseClosed ? `<button class="btn sm gold" id="btnCloseCase">🏆 Істі жабу (+300 🪙)</button>` : ''}
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px">
            ${CLUES.map(cl => {
              const found = P.demo || P.clues.includes(cl.id);
              return `<div class="card" style="padding:12px;background:${found ? '#fff9db' : 'var(--bg2)'};color:#17181c">
                <div style="font-size:1.6rem">${found ? cl.em : '❓'}</div>
                <b style="font-size:.88rem">${found ? esc(cl.t) : 'Құпия айғақ'}</b>
                <br><small class="muted">${found ? esc(cl.f) : 'Әлем қорғаушыларын жеңіп немесе сандық ашып тап'}</small>
              </div>`;
            }).join('')}
          </div>
        </div>

        <!-- Стикерлер сөресі -->
        <div class="card">
          <h3 style="margin-bottom:10px">🧸 Жиналған стикерлер (${P.toys.length}/${TOYS.length})</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px">
            ${TOYS.map(t => {
              const has = P.demo || P.toys.includes(t.id);
              return `<div class="card" style="padding:10px;text-align:center;opacity:${has ? 1 : 0.38}">
                <div style="font-size:2rem">${t.em}</div>
                <b style="font-size:.82rem">${esc(t.name)}</b>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    </div>`;

  const st = mount3DStage($('#bag3D'), { charId: P.char, accId: P.acc });
  $$('[data-sel-char]', v).forEach(b => {
    b.onclick = () => {
      P.char = b.dataset.selChar;
      sfx.click();
      saveP();
      if (st) st.setChar(P.char, P.acc);
      renderBagTab(v);
      updateHUD();
    };
  });
  $$('[data-sel-acc]', v).forEach(b => {
    b.onclick = () => {
      P.acc = b.dataset.selAcc || null;
      sfx.click();
      saveP();
      if (st) st.setChar(P.char, P.acc);
      renderBagTab(v);
    };
  });
  const cc = $('#btnCloseCase', v);
  if (cc) {
    cc.onclick = () => {
      P.caseClosed = true;
      addCoins(300, cc);
      sfx.win();
      fireworks(2200);
      renderBagTab(v);
    };
  }
}

/* =====================================================================
   6. 🐣 ЦИФРЛЫҚ ПИТОМЕЦ «БИТИК»
   ===================================================================== */
function renderPetTab(v) {
  const stIdx = petStage(P);
  const st = PET_STAGES[stIdx];
  const nextSt = PET_STAGES[stIdx + 1];

  v.innerHTML = `
    ${hiddenBitHTML('pet')}
    <div style="max-width:680px;margin:0 auto" class="card">
      <div style="text-align:center;display:grid;gap:12px;justify-items:center">
        <span class="badge" style="--c:#ffd43b">🐣 ЦИФРЛЫҚ ПИТОМЕЦ · ${stIdx + 1}-кезең</span>
        <div style="font-size:5.5rem;animation:bob 1.8s infinite">${st.em}</div>
        <h2>${esc(P.pet.name)} — ${esc(st.n)}</h2>
        <p class="muted" style="margin:0">Битик сен деңгей өткен сайын бірге өседі және қосымша +${stIdx * 5}% тиын/XP бонус береді!</p>
        <div style="width:100%;max-width:420px">
          <div style="display:flex;justify-content:space-between;font-weight:800;font-size:.86rem">
            <span>Тоқтығы: ❤️ ${P.pet.food}%</span>
            <span>Тәжірибесі: ${P.pet.xp} ${nextSt ? '/ ' + nextSt.xp : '(МАКС)'} XP</span>
          </div>
          <div class="bar" style="margin-top:6px"><i style="width:${P.pet.food}%"></i></div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:8px">
          <button class="btn mint" id="btnFeedPet">🍪 Тамақтандыру (×${(P.inv && P.inv.snack) || 0})</button>
          <button class="btn gold" id="btnPlayPet">🎾 Ойнату (+15 XP)</button>
        </div>
      </div>
    </div>`;

  $('#btnFeedPet', v).onclick = b => {
    if (!P.inv.snack || P.inv.snack <= 0) return toast('🍪', 'Дүкеннен «Битик тағамын» сатып ал!');
    P.inv.snack--;
    P.pet.food = Math.min(100, (P.pet.food || 50) + 30);
    P.pet.xp += 35;
    bumpStat('feed', 1);
    sfx.good();
    burstEl(b.currentTarget, { n: 30 });
    saveP();
    renderPetTab(v);
  };
  $('#btnPlayPet', v).onclick = b => {
    P.pet.xp += 15;
    sfx.pop();
    burstEl(b.currentTarget, { n: 24 });
    saveP();
    renderPetTab(v);
  };
}

/* =====================================================================
   7. 🎟️ ТЕХНО-МАУСЫМ, 7 КҮНДІК КҮНТІЗБЕ ЖӘНЕ КҮНДЕЛІКТІ КВЕСТТЕР
   ===================================================================== */
function renderPassTab(v) {
  ensureDailyQuests();
  v.innerHTML = `
    ${hiddenBitHTML('pass')}
    <div style="display:grid;gap:18px">
      <!-- Күнделікті 3 квест -->
      <div class="card">
        <h3>📜 Күнделікті квесттер (${todayKey()})</h3>
        <div class="worlds-grid" style="margin-top:10px">
          ${P.daily.list.map(dq => {
            const m = DAILY_QUESTS.find(x => x.id === dq.id);
            if (!m) return '';
            const done = dq.prog >= m.goal;
            return `<div class="card" style="background:var(--bg2);display:grid;gap:8px">
              <div style="display:flex;justify-content:space-between">
                <b>${m.em} ${esc(m.t)}</b>
                <span class="mono">${dq.prog}/${m.goal}</span>
              </div>
              <div class="bar"><i style="width:${(dq.prog / m.goal) * 100}%"></i></div>
              ${dq.claimed
                ? `<span class="badge" style="--c:#b2f2bb;width:fit-content">✓ Алынды</span>`
                : done
                  ? `<button class="btn sm gold" data-claim-dq="${dq.id}">🎁 Сыйлықты алу</button>`
                  : `<small class="muted">Сыйлық: ${m.reward.coins ? m.reward.coins + ' 🪙' : m.reward.gems + ' 💎'}</small>`}
            </div>`;
          }).join('')}
        </div>
      </div>

      <!-- 7 күндік кіру күнтізбесі -->
      <div class="card">
        <h3>📅 7 күндік кіру күнтізбесі (Ашылған күн: ${P.login.days}/7)</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-top:10px">
          ${LOGIN_REWARDS.map((r, i) => {
            const dayNum = i + 1;
            const can = P.login.days >= dayNum && !P.login.claimed.includes(dayNum);
            const got = P.login.claimed.includes(dayNum);
            return `<div class="card" style="text-align:center;padding:12px;background:${got ? '#d3f9d8' : 'var(--bg2)'}">
              <small class="muted">${dayNum}-күн</small>
              <div style="font-size:2rem;margin:4px 0">${r.em}</div>
              ${got ? '<small>✓ Алынды</small>' : can ? `<button class="btn sm gold" data-claim-login="${dayNum}">Алу</button>` : '<small>🔒</small>'}
            </div>`;
          }).join('')}
        </div>
      </div>

      <!-- Техно-Маусым (Season Pass, 15 саты) -->
      <div class="card">
        <h3>🎟️ Техно-Маусым (Season Pass · हर ${PASS_STEP} XP сайын сыйлық)</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:10px;margin-top:10px">
          ${PASS_REWARDS.map((r, idx) => {
            const needXp = (idx + 1) * PASS_STEP;
            const reached = P.xp >= needXp || P.demo;
            const got = P.passClaimed.includes(idx);
            const lbl = r.coins ? `${r.coins} 🪙` : r.gems ? `${r.gems} 💎` : r.item ? `🧰 Құрал` : r.chest ? `🏆 Сандық` : r.acc ? `🎩 Аксессуар` : `🧸 Стикер`;
            return `<div class="card" style="text-align:center;padding:12px;background:${got ? '#d3f9d8' : 'var(--bg2)'}">
              <small class="mono">${idx + 1}-саты · ${needXp} XP</small>
              <div style="font-weight:900;margin:8px 0">${lbl}</div>
              ${got ? '<small>✓ Алынды</small>' : reached ? `<button class="btn sm mint" data-claim-pass="${idx}">🎁 Алу</button>` : '<small>🔒</small>'}
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;

  $$('[data-claim-dq]', v).forEach(b => {
    b.onclick = () => {
      const dq = P.daily.list.find(x => x.id === b.dataset.claimDq);
      const m = DAILY_QUESTS.find(x => x.id === dq.id);
      dq.claimed = true;
      if (m.reward.coins) addCoins(m.reward.coins, b);
      if (m.reward.gems) addGems(m.reward.gems, b);
      sfx.coin();
      saveP();
      renderPassTab(v);
    };
  });

  $$('[data-claim-login]', v).forEach(b => {
    b.onclick = () => {
      const d = +b.dataset.claimLogin;
      const r = LOGIN_REWARDS[d - 1];
      P.login.claimed.push(d);
      if (r.coins) addCoins(r.coins, b);
      if (r.gems) addGems(r.gems, b);
      if (r.item) P.inv[r.item] = (P.inv[r.item] || 0) + 1;
      sfx.coin();
      saveP();
      if (r.chest) openChestModal(r.chest, () => renderPassTab(v));
      else renderPassTab(v);
    };
  });

  $$('[data-claim-pass]', v).forEach(b => {
    b.onclick = () => {
      const i = +b.dataset.claimPass;
      const r = PASS_REWARDS[i];
      P.passClaimed.push(i);
      if (r.coins) addCoins(r.coins, b);
      if (r.gems) addGems(r.gems, b);
      if (r.item) P.inv[r.item] = (P.inv[r.item] || 0) + 1;
      if (r.toy && !P.toys.includes(r.toy)) P.toys.push(r.toy);
      if (r.acc && !P.accs.includes(r.acc)) P.accs.push(r.acc);
      sfx.coin();
      saveP();
      if (r.chest) openChestModal(r.chest, () => renderPassTab(v));
      else renderPassTab(v);
    };
  });
}

/* =====================================================================
   8. 🏆 КӨШБАСШЫЛАР, 9. 🏅 ЖЕТІСТІКТЕР, 10. 🎓 СЕРТИФИКАТТАР, 11. 📚 КІТАПХАНА
   ===================================================================== */
function renderLeadersTab(v) {
  const rows = [
    ...getProfiles().map(p => ({ name: `${p.name} (${p.cls})`, xp: p.xp, me: p.id === P.id })),
    ...(P.demo ? [{ name: `${P.name} (ДЕМО)`, xp: P.xp, me: true }] : []),
    ...BOTS.map(b => ({ name: b.name, xp: b.xp, bot: true }))
  ].sort((a, b) => b.xp - a.xp);

  v.innerHTML = `
    ${hiddenBitHTML('leaders')}
    <div class="card" style="max-width:780px;margin:0 auto">
      <h2 style="margin-bottom:12px">🏆 Көшбасшылар рейтингі</h2>
      <div style="display:grid;gap:8px">
        ${rows.map((r, i) => `
          <div class="prof-btn ${r.me ? 'on' : ''}">
            <span><b>${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'}</b> ${esc(r.name)}</span>
            <span class="mono">${r.xp} XP</span>
          </div>`).join('')}
      </div>
    </div>`;
}

function renderAchTab(v) {
  const count = Object.keys(P.ach).length;
  v.innerHTML = `
    ${hiddenBitHTML('ach')}
    <div style="margin-bottom:12px">
      <h2>🏅 30 Жетістік (${count}/${ACHIEVEMENTS.length})</h2>
    </div>
    <div class="worlds-grid" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">
      ${ACHIEVEMENTS.map(a => {
        const ts = P.ach[a.id];
        return `<div class="card" style="text-align:center;opacity:${ts ? 1 : 0.42};background:${ts ? 'var(--card-solid)' : 'var(--bg2)'}">
          <div style="font-size:2.4rem">${a.em}</div>
          <b>${esc(a.t)}</b>
          <p class="muted" style="font-size:.82rem;margin:4px 0">${esc(a.d)}</p>
          ${ts ? `<span class="badge" style="--c:#b2f2bb">${kzDate(ts)}</span>` : '<small>🔒</small>'}
        </div>`;
      }).join('')}
    </div>`;
}

function renderCertsTab(v) {
  const all = [
    ...WORLDS.map(w => ({ id: w.id, em: w.em, t: `«${w.name}» сарапшысы`, sub: w.sub })),
    { id: 'boss', em: '👑', t: 'БАС МАҚТАУ ҚАҒАЗЫ: Аппараттық және БҚ шебері', sub: 'Барлық 6 әлем мен Финалдық серверді бағындырғаны үшін' }
  ];

  v.innerHTML = `
    ${hiddenBitHTML('certs')}
    <div style="margin-bottom:12px">
      <h2>🎓 Мақтау қағаздары галереясы</h2>
      <span class="muted">Әр әлемнің қорғаушысын жеңгенде атаулы сертификат пен салют ашылады!</span>
    </div>
    <div class="worlds-grid">
      ${all.map(c => {
        const has = P.demo || !!P.certs[c.id];
        return `<div class="card" style="display:grid;gap:8px;text-align:center;opacity:${has ? 1 : 0.5}">
          <div style="font-size:3rem">${has ? c.em : '🔒'}</div>
          <h3>${esc(c.t)}</h3>
          <small class="muted">${esc(c.sub)}</small>
          ${has
            ? `<button class="btn gold wide" data-open-cert="${c.id}">🎓 Сертификатты ашу</button>`
            : `<button class="btn ghost wide" disabled>🔒 Әлем қорғаушысын жең</button>`}
        </div>`;
      }).join('')}
    </div>`;

  $$('[data-open-cert]', v).forEach(b => {
    b.onclick = () => openCertificateModal(b.dataset.openCert);
  });
}

function openCertificateModal(certId) {
  const w = WORLDS.find(x => x.id === certId);
  const title = certId === 'boss'
    ? '«Аппараттық және программалық қамтамасыз ету шебері»'
    : `«${w ? w.name : certId}» бағытының үздігі`;
  const rec = (P.certs && P.certs[certId]) || { date: Date.now(), stars: 3 };
  sfx.win();
  fireworks(2800);
  confettiRain();

  const sh = openModal('cert', `
    <div class="cert-paper" id="certPrintArea">
      ${P.demo ? '<span class="badge" style="--c:#ff6b6b;color:#fff;position:absolute;top:18px;right:18px">ДЕМО</span>' : ''}
      <div style="font-weight:900;letter-spacing:.18em;color:#d9480f;font-size:.86rem">ТЕХНОВЕРС АКАДЕМИЯСЫ · МАҚТАУ ҚАҒАЗЫ</div>
      <div style="font-size:3.4rem;margin:6px 0">${currentChar().em}</div>
      <div style="font-size:.92rem;color:#5f3dc4;font-weight:800">Осы мақтау қағазымен марапатталады:</div>
      <h2 style="font-size:2.3rem;margin:6px 0;color:#17181c;border-bottom:3px dashed #17181c;display:inline-block;padding:0 18px">${esc(P.name)} (${esc(P.cls)})</h2>
      <p style="max-width:520px;margin:10px auto;font-weight:800;font-size:1.05rem">
        Информатика пәнінің «Аппараттық және программалық қамтамасыз ету» тақырыбы бойынша жоғары білім көрсетіп, <b>${esc(title)}</b> атағына ие болды!
      </p>
      <div style="font-size:2rem;color:#f59f00;letter-spacing:.2em">★★★</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;font-weight:800;font-size:.86rem">
        <span>📅 ${kzDate(rec.date)}</span>
        <span>🏅 Мөр: ТЕХНО-2026</span>
        <span>✍️ Профессор Бип</span>
      </div>
    </div>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:14px">
      <button class="btn sky" id="btnPrintCert">🖨️ Басып шығару</button>
      <button class="btn mint" data-close>Керемет! ✓</button>
    </div>`);

  $('#btnPrintCert', sh).onclick = () => window.print();
}

function renderLibraryTab(v) {
  let filterW = 'all';
  const draw = () => {
    const items = filterW === 'all' ? LIBRARY : LIBRARY.filter(x => x.w === filterW);
    v.innerHTML = `
      ${hiddenBitHTML('library')}
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <div>
          <h2>📚 Техно-Декс энциклопедиясы (${LIBRARY.length} мақала)</h2>
          <span class="muted">Шынайы фотосуреттермен жабдықталған қысқаша анықтамалық</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="ibtn" data-wf="all" style="background:${filterW === 'all' ? '#ffd43b' : 'var(--card-solid)'}">Барлығы</button>
          ${WORLDS.map(w => `<button class="ibtn" data-wf="${w.id}" style="background:${filterW === w.id ? '#ffd43b' : 'var(--card-solid)'}">${w.em} ${esc(w.name.split(' ')[0])}</button>`).join('')}
        </div>
      </div>
      <div class="worlds-grid">
        ${items.map(it => `
          <article class="card" style="padding:0;overflow:hidden;display:flex;flex-direction:column">
            <div style="height:155px">${photoBox(it.photo, '', 'style="height:100%;border:0;border-bottom:2px solid var(--line);border-radius:0"')}</div>
            <div style="padding:14px;display:grid;gap:6px">
              <h3>${esc(it.t)}</h3>
              <p style="margin:0;font-size:.9rem">${esc(it.d)}</p>
              <small class="muted" style="font-weight:800">${esc(it.f)}</small>
            </div>
          </article>`).join('')}
      </div>
      <p class="muted" style="margin-top:18px;font-size:.82rem;text-align:center">
        📸 Фотосуреттер лицензиясы: Unsplash License және Wikimedia Commons (CC BY-SA / CC0). 3D Робот моделі: Tomás Laulhé (CC0, Three.js examples).
      </p>`;

    $$('[data-wf]', v).forEach(b => {
      b.onclick = () => {
        filterW = b.dataset.wf;
        sfx.click();
        draw();
      };
    });
  };
  draw();
}

/* ---------- БАСТАПҚЫ ІСКЕ ҚОСУ ---------- */
document.addEventListener('DOMContentLoaded', () => {
  initFX();
  $$('#navTabs .ntab').forEach(b => {
    b.onclick = () => {
      sfx.click();
      switchTab(b.dataset.tab);
    };
  });
  $('#btnSound').onclick = () => {
    AUDIO.on = !AUDIO.on;
    $('#btnSound').textContent = AUDIO.on ? '🔊' : '🔇';
    if (AUDIO.on) sfx.click();
  };
  $('#btnMusic').onclick = () => {
    const on = toggleBGM();
    $('#btnMusic').textContent = on ? '🎵 Әуен: ҚОСУЛЫ' : '🎵 Әуен';
  };
  $('#btnLogout').onclick = () => {
    confirmModal('Профильден шығып, басты экранға ораласың ба?', () => {
      P = null;
      renderAuthScreen();
    });
  };
  $('#mentorFab').onclick = openMentorModal;
  $$('.teach-toggle').forEach(b => {
    b.onclick = () => {
      TEACH_ON = !TEACH_ON;
      sfx.click();
      updateTeachBar();
      renderCurrentTab();
    };
  });

  renderAuthScreen();
});
