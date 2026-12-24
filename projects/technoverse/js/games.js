/* =====================================================================
   ТЕХНОВЕРС — 14 ОЙЫН ЖӘНЕ ПАЗЛ МЕХАНИКАСЫ (games.js)
   Барлық таймерлер мен анимациялар SESS сессиясына байланады.
   Әр қате жауапқа нақты түсіндірме және деңгей соңында «Қателер талдауы» шығады.
   ===================================================================== */
'use strict';

let SESS = null;

function sLater(fn, ms) {
  const s = SESS;
  const id = setTimeout(() => {
    if (SESS === s && !s.ended) fn();
  }, ms);
  if (s) s.timers.push(id);
  return id;
}
function sInterval(fn, ms) {
  const s = SESS;
  const id = setInterval(() => {
    if (SESS === s && !s.ended && !s.paused) fn();
  }, ms);
  if (s) s.timers.push(id);
  return id;
}
function clearSess() {
  if (!SESS) return;
  SESS.ended = true;
  SESS.timers.forEach(t => {
    clearTimeout(t);
    clearInterval(t);
  });
  if (SESS.raf) cancelAnimationFrame(SESS.raf);
  if (SESS.keyHandler) window.removeEventListener('keydown', SESS.keyHandler);
  if (SESS.stageCtrl) SESS.stageCtrl.dispose();
  setMentorCtx(null);
}

// Әлем деңгейін немесе жеке режимді бастау
function startLevel(worldId, levelId, customPlan = null, customTitle = null) {
  clearSess();
  const w = WORLDS.find(x => x.id === worldId) || (worldId === 'boss' ? FINAL : worldId === 'retro' ? SECRET : WORLDS[0]);
  const plan = customPlan || (worldId === 'boss' ? ['boss'] : worldId === 'retro' ? ['quiz', 'tf', 'quiz', 'tf', 'quiz'] : (LEVEL_PLAN[worldId] && LEVEL_PLAN[worldId][levelId]) || ['quiz', 'tf', 'match']);

  SESS = {
    worldId,
    levelId,
    w,
    plan: [...plan],
    stepIdx: 0,
    lives: 3 + extraLives(),
    maxLives: 3 + extraLives(),
    shield: false,
    score: 0,
    combo: 0,
    mult: 1,
    correct: 0,
    wrong: 0,
    mistakes: [],
    timers: [],
    raf: 0,
    ended: false,
    paused: false,
    usedIdx: {}
  };

  const playEl = $('#playOverlay');
  playEl.hidden = false;
  $('#mainApp').hidden = true;
  const title = customTitle || `${w.em} ${w.name} · ${LEVEL_NAMES[levelId] || levelId}`;

  playEl.innerHTML = `
    <header class="play-top">
      <button class="ibtn" id="btnQuitPlay">← Шығу</button>
      <strong style="font-family:var(--f-d);font-size:1.08rem;margin-right:auto">${esc(title)}</strong>
      <div class="hud-stats" id="playHudStats"></div>
      <button class="ibtn teach-toggle" ${P && P.demo ? '' : 'hidden'}></button>
    </header>
    <div class="play-grid">
      <div class="play-stage" id="playStage"></div>
      <aside class="play-side">
        <div class="stage3d-card" style="min-height:230px">
          <div class="stage3d-top">
            <span class="badge" style="--c:#ffd43b">${esc(currentChar().name)}</span>
            <span class="badge" id="comboBadge" style="--c:#b2f2bb">Комбо ×1</span>
          </div>
          <div id="play3D" style="position:absolute;inset:0"></div>
          <div class="stage3d-bot">
            <button class="ibtn" id="btnDance3D" style="font-size:.75rem">💃 Би</button>
            <button class="ibtn" id="btnWave3D" style="font-size:.75rem">👋 Сәлем</button>
          </div>
        </div>
        <div class="card" style="padding:14px">
          <div style="font-weight:900;font-size:.86rem;margin-bottom:8px">🎒 Рюкзак құралдары</div>
          <div id="playTools" style="display:grid;grid-template-columns:1fr 1fr;gap:6px"></div>
        </div>
      </aside>
    </div>`;

  $('#btnQuitPlay').onclick = () => {
    confirmModal('Деңгейден шығасың ба? Ағымдағы прогресс сақталмайды.', () => {
      clearSess();
      $('#playOverlay').hidden = true;
      $('#mainApp').hidden = false;
      renderCurrentTab();
    });
  };
  $$('.teach-toggle', playEl).forEach(b => {
    b.onclick = () => {
      TEACH_ON = !TEACH_ON;
      sfx.click();
      updateTeachBar();
      runCurrentStep();
    };
  });

  SESS.stageCtrl = mount3DStage($('#play3D'), {
    charId: P.char,
    accId: P.acc,
    hwType: plan[0] === 'boss' && worldId === 'boss' ? 'virus' : null
  });
  $('#btnDance3D').onclick = () => SESS.stageCtrl && SESS.stageCtrl.playAnim('Dance', true);
  $('#btnWave3D').onclick = () => SESS.stageCtrl && SESS.stageCtrl.playAnim('Wave', true);

  updatePlayHUD();
  renderPlayTools();
  runCurrentStep();
}

function updatePlayHUD() {
  if (!SESS) return;
  const el = $('#playHudStats');
  if (!el) return;
  const hearts = '❤️'.repeat(Math.max(0, SESS.lives)) + (SESS.shield ? '🛡️' : '');
  el.innerHTML = `
    <span class="stat-pill">📍 ${SESS.stepIdx + 1}/${SESS.plan.length}</span>
    <span class="stat-pill">${hearts || '💔'}</span>
    <span class="stat-pill">⭐ ${SESS.score}</span>
    <span class="stat-pill">🔥 ${P.streak}</span>`;
  const cb = $('#comboBadge');
  if (cb) cb.textContent = `Комбо ×${SESS.mult}`;
}

function renderPlayTools() {
  const box = $('#playTools');
  if (!box || !SESS) return;
  const tools = ['magnifier', 'hourglass', 'shield', 'masterkey', 'potion'];
  box.innerHTML = tools.map(id => {
    const it = ITEMS.find(x => x.id === id);
    const cnt = (P.inv && P.inv[id]) || 0;
    return `<button class="ibtn" data-tool="${id}" ${cnt > 0 ? '' : 'disabled'} title="${esc(it.desc)}" style="justify-content:space-between">
      <span>${it.em} ${esc(it.name)}</span><b>×${cnt}</b>
    </button>`;
  }).join('');
  $$('[data-tool]', box).forEach(b => {
    b.onclick = () => usePlayTool(b.dataset.tool);
  });
}

function usePlayTool(id) {
  if (!SESS || !P.inv[id] || P.inv[id] <= 0) return;
  if (id === 'shield') {
    if (SESS.shield) return toast('🛡️', 'Қалқан қосулы тұр!');
    P.inv.shield--;
    SESS.shield = true;
    sfx.unlock();
    toast('🛡️', 'Қалқан іске қосылды!', 'Келесі қатеде өмір кетпейді');
  } else if (id === 'potion') {
    if (SESS.lives >= SESS.maxLives + 1) return toast('❤️', 'Өмірің толы!');
    P.inv.potion--;
    SESS.lives++;
    sfx.good();
    toast('🧪', '+1 ❤️ өмір қалпына келді!');
  } else if (id === 'hourglass') {
    if (SESS.addTime) {
      P.inv.hourglass--;
      SESS.addTime(15);
      sfx.unlock();
      toast('⏳', '+15 секунд қосылды!');
    } else {
      return toast('⏳', 'Бұл тапсырмада таймер жоқ');
    }
  } else if (id === 'magnifier') {
    const wrongBtns = $$('.opt-btn:not([data-ok="1"]):not([disabled])', $('#playStage'));
    if (wrongBtns.length < 2) return toast('🔍', 'Лупа тек квиз сұрақтарында қолданылады');
    P.inv.magnifier--;
    shuffle(wrongBtns).slice(0, 2).forEach(b => {
      b.disabled = true;
      b.style.opacity = '0.28';
    });
    sfx.pop();
    toast('🔍', '2 қате нұсқа алынып тасталды!');
  } else if (id === 'masterkey') {
    P.inv.masterkey--;
    sfx.unlock();
    toast('🗝️', 'Шебер кілт қолданылды!', 'Келесі тапсырмаға өттік');
    nextStep();
    return;
  }
  saveP();
  updatePlayHUD();
  renderPlayTools();
}

function onAnswerGood(el, ptsBase = 20) {
  if (!SESS) return;
  SESS.correct++;
  SESS.combo++;
  P.streak++;
  if (P.streak > (P.stats.bestStreak || 0)) P.stats.bestStreak = P.streak;
  if (P.streak === 5) bumpStat('streak5', 1);
  const stepNeed = P.char === 'driver' ? 2 : 3;
  SESS.mult = SESS.combo >= stepNeed * 3 ? 4 : SESS.combo >= stepNeed * 2 ? 3 : SESS.combo >= stepNeed ? 2 : 1;
  const pts = ptsBase * SESS.mult;
  SESS.score += pts;
  bumpStat('correct', 1);
  sfx.good();
  if (el) {
    burstEl(el, { n: 32 });
    floatText(el, `+${pts}`, '#12b886');
  }
  triggerRobotReaction(SESS.combo % 3 === 0 ? 'Dance' : 'ThumbsUp');
  updatePlayHUD();
}

function onAnswerBad(el, qText, userAns, rightAns, explain) {
  if (!SESS) return;
  SESS.wrong++;
  SESS.combo = 0;
  SESS.mult = 1;
  P.streak = 0;
  P.stats.wrong = (P.stats.wrong || 0) + 1;
  SESS.mistakes.push({ q: qText, u: userAns, r: rightAns, e: explain });
  if (SESS.shield) {
    SESS.shield = false;
    toast('🛡️', 'Қалқан сені қорғап қалды!', 'Өмір азайған жоқ');
  } else {
    SESS.lives--;
  }
  sfx.bad();
  triggerRobotReaction('No');
  updatePlayHUD();
}

function nextStep() {
  if (!SESS || SESS.ended) return;
  SESS.addTime = null;
  if (SESS.lives <= 0) {
    finishLevel(false);
    return;
  }
  SESS.stepIdx++;
  if (SESS.stepIdx >= SESS.plan.length) {
    finishLevel(true);
  } else {
    updatePlayHUD();
    runCurrentStep();
  }
}

function getWorldBank(wid) {
  if (CONTENT[wid]) return CONTENT[wid];
  // Аралас банк (финал немесе блиц үшін)
  const merged = { mcq: [], tf: [], match: [], sort: CONTENT.w1.sort, seq: [], word: [], lock: [], bug: [], photo: [] };
  WORLDS.forEach(w => {
    const b = CONTENT[w.id];
    if (!b) return;
    ['mcq', 'tf', 'seq', 'word', 'lock', 'bug', 'photo'].forEach(k => {
      if (b[k]) merged[k].push(...b[k]);
    });
    if (b.match) merged.match.push(...b.match);
  });
  return merged;
}

function pickFromBank(wid, key) {
  const bank = getWorldBank(wid)[key] || CONTENT.w1[key];
  const uKey = `${wid}_${key}`;
  if (!SESS.usedIdx[uKey]) SESS.usedIdx[uKey] = [];
  const avail = bank.map((_, i) => i).filter(i => !SESS.usedIdx[uKey].includes(i));
  const idx = avail.length ? pick(avail) : rnd(0, bank.length - 1);
  SESS.usedIdx[uKey].push(idx);
  return bank[idx];
}

function runCurrentStep() {
  if (!SESS || SESS.ended) return;
  const mech = SESS.plan[SESS.stepIdx];
  const box = $('#playStage');
  box.innerHTML = '';
  const fn = MECHANICS[mech] || MECHANICS.quiz;
  fn(box);
}

/* =====================================================================
   14 МЕХАНИКА РЕАЛИЗАЦИЯСЫ
   ===================================================================== */
const MECHANICS = {};

// 1. КВИЗ-БЛАСТЕР
MECHANICS.quiz = box => {
  const item = pickFromBank(SESS.worldId, 'mcq');
  const order = shuffle([0, 1, 2, 3]);
  let answered = false;

  box.innerHTML = `
    <div class="qbox">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span class="badge" style="--c:#ffd43b">❓ Квиз-бластер</span>
        <span class="muted" style="font-weight:800;font-size:.85rem">Дұрыс нұсқаны таңда</span>
      </div>
      <h2 style="font-size:1.35rem;margin-bottom:14px">${esc(item.q)}</h2>
      <div class="opts-grid" id="qOpts">
        ${order.map((origIdx, k) => {
          const isOk = origIdx === item.c;
          return `<button class="opt-btn ${isTeachMode() && isOk ? 'teach-mark' : ''}" data-orig="${origIdx}" data-ok="${isOk ? 1 : 0}">
            <span class="opt-k">${'ABCD'[k]}</span>
            <span>${esc(item.o[origIdx])}</span>
          </button>`;
        }).join('')}
      </div>
      <div id="qFb" style="margin-top:14px"></div>
    </div>`;

  const resolve = (origIdx, btn, skipped = false) => {
    if (answered) return;
    answered = true;
    $$('.opt-btn', box).forEach(b => {
      b.disabled = true;
      if (+b.dataset.orig === item.c) b.classList.add('right');
      else if (b === btn) b.classList.add('wrong');
    });
    const isOk = origIdx === item.c;
    const explain = item.e ? item.e[origIdx] : '';
    if (skipped) {
      $('#qFb', box).innerHTML = `<div class="fb-card ok"><b>🤖 Профессор Бип жауапты көрсетті:</b> ${esc(item.o[item.c])}<br><small>${esc(item.e[item.c])}</small>
        <div style="margin-top:10px"><button class="btn sm" id="btnNextQ">Келесі ➜</button></div></div>`;
    } else if (isOk) {
      onAnswerGood(btn, 25);
      $('#qFb', box).innerHTML = `<div class="fb-card ok"><b>✅ Дұрыс!</b> ${esc(explain)}
        <div style="margin-top:10px"><button class="btn sm mint" id="btnNextQ">Келесі ➜</button></div></div>`;
    } else {
      onAnswerBad(btn, item.q, item.o[origIdx], item.o[item.c], explain);
      $('#qFb', box).innerHTML = `<div class="fb-card bad"><b>❌ Қате:</b> ${esc(explain)}<br><b>Дұрыс жауап:</b> ${esc(item.o[item.c])}
        <div style="margin-top:10px"><button class="btn sm" id="btnNextQ">Түсіндім, келесі ➜</button></div></div>`;
    }
    $('#btnNextQ', box).onclick = () => { sfx.click(); nextStep(); };
  };

  $$('.opt-btn', box).forEach(b => {
    b.onclick = () => resolve(+b.dataset.orig, b, false);
  });

  setMentorCtx({
    answer: esc(item.o[item.c]),
    hint: item.h,
    explain: item.e[item.c],
    reveal: () => resolve(item.c, null, true)
  });
};

// 2. ӨТІРІК ДЕТЕКТОРЫ (True / False)
MECHANICS.tf = box => {
  const item = pickFromBank(SESS.worldId, 'tf');
  let answered = false;

  box.innerHTML = `
    <div class="qbox" style="text-align:center">
      <span class="badge" style="--c:#9be7ff">🕵️ Өтірік детекторы</span>
      <svg class="detector-dial" viewBox="0 0 220 120">
        <path d="M 20 105 A 90 90 0 0 1 110 15" fill="none" stroke="#ff6b6b" stroke-width="18" stroke-linecap="round"/>
        <path d="M 110 15 A 90 90 0 0 1 200 105" fill="none" stroke="#20c997" stroke-width="18" stroke-linecap="round"/>
        <text x="35" y="115" font-size="11" font-weight="900" fill="currentColor">ЖАЛҒАН</text>
        <text x="158" y="115" font-size="11" font-weight="900" fill="currentColor">ШЫН</text>
        <g class="needle" id="tfNeedle">
          <line x1="110" y1="105" x2="110" y2="26" stroke="#17181c" stroke-width="5" stroke-linecap="round"/>
          <circle cx="110" cy="105" r="9" fill="#ffd43b" stroke="#17181c" stroke-width="3"/>
        </g>
      </svg>
      <h2 style="font-size:1.3rem;margin:10px 0 16px">«${esc(item.s)}»</h2>
      <div style="display:flex;gap:12px;justify-content:center">
        <button class="btn lg mint ${isTeachMode() && item.v ? 'teach-mark' : ''}" id="btnTrue" style="position:relative">✅ ШЫН (Ақиқат)</button>
        <button class="btn lg red ${isTeachMode() && !item.v ? 'teach-mark' : ''}" id="btnFalse" style="position:relative">❌ ЖАЛҒАН</button>
      </div>
      <div id="tfFb" style="margin-top:14px;text-align:left"></div>
    </div>`;

  const choose = (val, btn, skipped = false) => {
    if (answered) return;
    answered = true;
    $('#btnTrue', box).disabled = true;
    $('#btnFalse', box).disabled = true;
    $('#tfNeedle', box).style.transform = `rotate(${item.v ? 52 : -52}deg)`;
    const ok = val === item.v;
    if (!skipped) {
      if (ok) onAnswerGood(btn, 20);
      else onAnswerBad(btn, item.s, val ? 'Шын' : 'Жалған', item.v ? 'Шын' : 'Жалған', item.e);
    }
    $('#tfFb', box).innerHTML = `<div class="fb-card ${ok || skipped ? 'ok' : 'bad'}">
      <b>${ok ? '✅ Дәл таптың!' : skipped ? '🤖 Жауабы:' : '❌ Қателестің:'}</b> ${esc(item.e)}
      <div style="margin-top:10px"><button class="btn sm" id="tfNext">Келесі ➜</button></div>
    </div>`;
    $('#tfNext', box).onclick = () => { sfx.click(); nextStep(); };
  };

  $('#btnTrue', box).onclick = e => choose(true, e.currentTarget);
  $('#btnFalse', box).onclick = e => choose(false, e.currentTarget);
  setMentorCtx({
    answer: item.v ? 'ШЫН (Ақиқат)' : 'ЖАЛҒАН',
    hint: item.e,
    explain: item.e,
    reveal: () => choose(item.v, null, true)
  });
};

// 3. СЫМДАРДЫ ҚОС (Matching wires)
MECHANICS.match = box => {
  const bank = getWorldBank(SESS.worldId).match || CONTENT.w1.match;
  const pairs = shuffle(bank).slice(0, 5);
  const lefts = pairs.map((p, i) => ({ i, t: p[0] }));
  const rights = shuffle(pairs.map((p, i) => ({ i, t: p[1] })));
  let selL = null;
  let solved = 0;

  box.innerHTML = `
    <div class="qbox">
      <span class="badge" style="--c:#ffd43b">🔌 Сымдарды қос</span>
      <h2 style="font-size:1.25rem;margin:8px 0 12px">Сол жақтағы термин мен оң жақтағы анықтамасын жұпта!</h2>
      <div class="match-cols">
        <div style="display:grid;gap:8px" id="mLeft">
          ${lefts.map(x => `<button class="m-item" data-l="${x.i}">🔌 ${esc(x.t)}</button>`).join('')}
        </div>
        <div style="display:grid;gap:8px" id="mRight">
          ${rights.map(x => `<button class="m-item" data-r="${x.i}">${esc(x.t)}</button>`).join('')}
        </div>
      </div>
    </div>`;

  $$('[data-l]', box).forEach(b => {
    b.onclick = () => {
      if (b.classList.contains('done')) return;
      sfx.click();
      $$('[data-l]', box).forEach(x => x.classList.remove('sel'));
      b.classList.add('sel');
      selL = +b.dataset.l;
      if (isTeachMode()) {
        $$('[data-r]', box).forEach(r => r.classList.toggle('teach-mark', +r.dataset.r === selL));
      }
    };
  });

  $$('[data-r]', box).forEach(b => {
    b.onclick = () => {
      if (selL === null || b.classList.contains('done')) return;
      const rIdx = +b.dataset.r;
      const lBtn = $(`[data-l="${selL}"]`, box);
      $$('[data-r]', box).forEach(r => r.classList.remove('teach-mark'));
      if (rIdx === selL) {
        lBtn.classList.remove('sel');
        lBtn.classList.add('done');
        b.classList.add('done');
        lBtn.disabled = true;
        b.disabled = true;
        selL = null;
        solved++;
        onAnswerGood(b, 15);
        if (solved >= pairs.length) sLater(nextStep, 650);
      } else {
        onAnswerBad(b, `«${pairs[selL][0]}» жұбы`, pairs[rIdx][1], pairs[selL][1], `${pairs[selL][0]} — ${pairs[selL][1]}`);
        b.classList.add('wrong');
        setTimeout(() => b.classList.remove('wrong'), 450);
      }
    };
  });

  setMentorCtx({
    answer: pairs.map(p => `${p[0]} → ${p[1]}`).join(' | '),
    hint: 'Алдымен өзіңе анық таныс терминді таңдап, оң жақтан сәйкес сөйлемді бас.',
    explain: pairs.map(p => `• ${p[0]}: ${p[1]}`).join('<br>'),
    reveal: () => nextStep()
  });
};

// 4. СҰРЫПТАУ КОНВЕЙЕРІ (Sorting)
MECHANICS.sort = box => {
  const data = getWorldBank(SESS.worldId).sort || CONTENT.w1.sort;
  const queue = shuffle(data.items).slice(0, 6);
  let idx = 0;

  const renderCard = () => {
    if (idx >= queue.length) {
      sLater(nextStep, 450);
      return;
    }
    const [label, binIdx] = queue[idx];
    box.innerHTML = `
      <div class="qbox">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <span class="badge" style="--c:#ffd43b">📥 Сұрыптау конвейері</span>
          <span class="mono">${idx + 1} / ${queue.length}</span>
        </div>
        <div class="conveyor-belt">
          <div style="font-size:.8rem;opacity:.8">КОНВЕЙЕРДЕГІ ЭЛЕМЕНТ:</div>
          <div style="font-family:var(--f-d);font-size:1.6rem;font-weight:900;margin-top:4px">📦 ${esc(label)}</div>
        </div>
        <p class="muted" style="text-align:center;margin:10px 0">Қай себетке саламыз?</p>
        <div class="bins-row">
          ${data.bins.map((bName, bI) => `<button class="bin-btn ${isTeachMode() && bI === binIdx ? 'teach-mark' : ''}" data-bin="${bI}" style="position:relative">${esc(bName)}</button>`).join('')}
        </div>
      </div>`;

    $$('.bin-btn', box).forEach(btn => {
      btn.onclick = () => {
        const chosen = +btn.dataset.bin;
        if (chosen === binIdx) {
          onAnswerGood(btn, 18);
          idx++;
          renderCard();
        } else {
          onAnswerBad(btn, `«${label}» санаты`, data.bins[chosen], data.bins[binIdx], `«${label}» дұрыс себеті: ${data.bins[binIdx]}.`);
          idx++;
          renderCard();
        }
      };
    });

    setMentorCtx({
      answer: `${label} → ${data.bins[binIdx]}`,
      hint: `Ойлан: «${label}» қай топтың сипаттамасына сәйкес?`,
      explain: `«${label}» — ${data.bins[binIdx]} тобына жатады.`,
      reveal: () => { idx++; renderCard(); }
    });
  };
  renderCard();
};

// 5. ДҰРЫС РЕТ (Sequence)
MECHANICS.seq = box => {
  const item = pickFromBank(SESS.worldId, 'seq');
  const pool = shuffle(item.steps.map((t, i) => ({ t, i })));
  const picked = [];

  const draw = () => {
    box.innerHTML = `
      <div class="qbox">
        <span class="badge" style="--c:#c3f0ca">🔢 Дұрыс ретпен қой</span>
        <h2 style="font-size:1.3rem;margin:8px 0 12px">${esc(item.t)}</h2>
        <p class="muted" style="margin:0 0 10px">Қадамдарды біріншіден соңғыға қарай ретімен бас:</p>
        <div style="display:grid;gap:8px;margin-bottom:14px">
          ${pool.map((p, k) => {
            const orderNum = picked.indexOf(k);
            const nextWanted = picked.length;
            const isNextRight = p.i === nextWanted;
            return `<button class="opt-btn ${orderNum >= 0 ? 'right' : ''} ${isTeachMode() && orderNum < 0 && isNextRight ? 'teach-mark' : ''}" data-k="${k}">
              <span class="opt-k">${orderNum >= 0 ? orderNum + 1 : '•'}</span>
              <span>${esc(p.t)}</span>
            </button>`;
          }).join('')}
        </div>
        <div style="display:flex;gap:10px;justify-content:center">
          <button class="btn ghost sm" id="seqReset">↺ Қайта бастау</button>
        </div>
      </div>`;

    $('#seqReset', box).onclick = () => {
      picked.length = 0;
      sfx.click();
      draw();
    };
    $$('[data-k]', box).forEach(b => {
      b.onclick = () => {
        const k = +b.dataset.k;
        if (picked.includes(k)) return;
        const expected = picked.length;
        if (pool[k].i === expected) {
          picked.push(k);
          sfx.pop();
          draw();
          if (picked.length === pool.length) {
            onAnswerGood(b, 30);
            sLater(nextStep, 600);
          }
        } else {
          onAnswerBad(b, item.t, pool[k].t, item.steps[expected], `${expected + 1}-қадам: «${item.steps[expected]}» болуы керек.`);
        }
      };
    });
  };
  draw();
  setMentorCtx({
    answer: item.steps.map((s, i) => `${i + 1}) ${s}`).join(' → '),
    hint: `Бірінші қадам: «${item.steps[0]}»`,
    explain: item.steps.map((s, i) => `${i + 1}. ${s}`).join('<br>'),
    reveal: () => nextStep()
  });
};

// 6. СӨЗ ҚҰРАСТЫР (Word builder)
MECHANICS.word = box => {
  const item = pickFromBank(SESS.worldId, 'word');
  const target = item.w.toUpperCase();
  const letters = shuffle(target.split('').map((ch, i) => ({ ch, i })));
  const chosen = [];

  const draw = () => {
    const curWord = chosen.map(x => x.ch).join('');
    box.innerHTML = `
      <div class="qbox" style="text-align:center">
        <span class="badge" style="--c:#ffd43b">🔤 Сөз құрастыр</span>
        <h2 style="font-size:1.3rem;margin:10px 0">${esc(item.h)}</h2>
        <div class="word-slots" style="margin:14px 0">
          ${target.split('').map((_, idx) => `<div class="w-slot ${chosen[idx] ? 'filled' : ''}">${chosen[idx] ? esc(chosen[idx].ch) : ''}</div>`).join('')}
        </div>
        <div class="letter-bank" style="margin:14px 0">
          ${letters.map((l, k) => `<button class="l-tile" data-k="${k}" ${chosen.some(c => c.k === k) ? 'disabled' : ''}>${esc(l.ch)}</button>`).join('')}
        </div>
        <div style="display:flex;gap:8px;justify-content:center">
          <button class="btn sm ghost" id="wBack">⌫ Өшіру</button>
        </div>
      </div>`;

    $('#wBack', box).onclick = () => {
      chosen.pop();
      sfx.click();
      draw();
    };
    $$('.l-tile', box).forEach(b => {
      b.onclick = () => {
        const k = +b.dataset.k;
        chosen.push({ k, ch: letters[k].ch });
        sfx.tick();
        draw();
        if (chosen.length === target.length) {
          const built = chosen.map(x => x.ch).join('');
          if (built === target) {
            onAnswerGood(box, 25);
            sLater(nextStep, 600);
          } else {
            onAnswerBad(box, item.h, built, target, `Дұрыс термин: ${target}`);
            chosen.length = 0;
            sLater(draw, 550);
          }
        }
      };
    });
  };
  draw();
  setMentorCtx({
    answer: target,
    hint: `Бірінші әрпі «${target[0]}», барлығы ${target.length} әріп.`,
    explain: `${item.h} — <b>${target}</b>.`,
    reveal: () => nextStep()
  });
};

// 7. 3D ЖАДЫ КАРТАЛАРЫ (Memory cards with real photos)
MECHANICS.memory = box => {
  const bank = getWorldBank(SESS.worldId).photo || CONTENT.w1.photo;
  const pick4 = shuffle(bank).slice(0, 4);
  const deck = shuffle([
    ...pick4.map((p, id) => ({ id, type: 'photo', key: p[0], label: p[1] })),
    ...pick4.map((p, id) => ({ id, type: 'text', key: p[0], label: p[1] }))
  ]);
  let open = [];
  let matched = 0;
  let lock = false;

  box.innerHTML = `
    <div class="qbox">
      <span class="badge" style="--c:#d6c8ff">🃏 3D Жады карталары</span>
      <h2 style="font-size:1.25rem;margin:8px 0 12px">Құрылғының нақты фотосы мен атауын жұпта!</h2>
      <div class="mem-grid">
        ${deck.map((c, idx) => `
          <button class="mcard3d" data-idx="${idx}">
            <div class="mcard3d-in">
              <div class="mface mfront">${isTeachMode() ? `<small style="font-size:.75rem">${esc(c.label)}</small>` : '⚡'}</div>
              <div class="mface mback">
                ${c.type === 'photo' ? photoBox(c.key, '', 'style="width:100%;height:100%;border:0"') : `<span>${esc(c.label)}</span>`}
              </div>
            </div>
          </button>`).join('')}
      </div>
    </div>`;

  $$('.mcard3d', box).forEach(cardEl => {
    cardEl.onclick = () => {
      if (lock || cardEl.classList.contains('open') || cardEl.classList.contains('done')) return;
      const idx = +cardEl.dataset.idx;
      cardEl.classList.add('open');
      sfx.pop();
      open.push({ idx, el: cardEl, data: deck[idx] });
      if (open.length === 2) {
        lock = true;
        const [a, b] = open;
        if (a.data.id === b.data.id) {
          a.el.classList.add('done');
          b.el.classList.add('done');
          open = [];
          lock = false;
          matched++;
          onAnswerGood(b.el, 15);
          if (matched >= pick4.length) sLater(nextStep, 600);
        } else {
          sfx.bad();
          sLater(() => {
            a.el.classList.remove('open');
            b.el.classList.remove('open');
            open = [];
            lock = false;
          }, 800);
        }
      }
    };
  });

  setMentorCtx({
    answer: pick4.map(p => p[1]).join(', '),
    hint: 'Карталардың орнын есте сақтап, фото мен атауын сәйкестендір.',
    explain: 'Әр фотосуреттің жұбы — сол құрылғының атауы жазылған карта.',
    reveal: () => nextStep()
  });
};

// 8. КОДТЫҚ ҚҰЛЫП (Code lock)
MECHANICS.lock = box => {
  const item = pickFromBank(SESS.worldId, 'lock');
  let val = '';

  const draw = () => {
    box.innerHTML = `
      <div class="qbox" style="text-align:center;max-width:520px;margin:0 auto">
        <span class="badge" style="--c:#ffd43b">🔐 Кодтық құлып</span>
        <h2 style="font-size:1.28rem;margin:10px 0">${esc(item.q)}</h2>
        <div class="mono" style="font-size:2rem;padding:10px 18px;border:2.5px solid var(--line);border-radius:14px;background:var(--bg2);min-height:58px;letter-spacing:.15em;margin-bottom:12px">
          ${val || '—'}
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:280px;margin:0 auto">
          ${[1,2,3,4,5,6,7,8,9,'⌫',0,'OK'].map(k => `<button class="btn ${k === 'OK' ? 'mint' : k === '⌫' ? 'ghost' : 'gold'}" data-k="${k}">${k}</button>`).join('')}
        </div>
      </div>`;

    $$('[data-k]', box).forEach(b => {
      b.onclick = () => {
        const k = b.dataset.k;
        if (k === '⌫') {
          val = val.slice(0, -1);
          sfx.click();
          draw();
        } else if (k === 'OK') {
          if (val === item.a) {
            sfx.unlock();
            onAnswerGood(b, 28);
            sLater(nextStep, 550);
          } else {
            onAnswerBad(b, item.q, val || 'бос', item.a, `Кеңес: ${item.h}. Дұрыс код: ${item.a}`);
            val = '';
            draw();
          }
        } else if (val.length < 6) {
          val += k;
          sfx.tick();
          draw();
        }
      };
    });
  };
  draw();
  setMentorCtx({
    answer: item.a,
    hint: item.h,
    explain: `${item.h} = ${item.a}`,
    reveal: () => { val = item.a; draw(); }
  });
};

// 9. ҚАТЕНІ ТАП (Find the bug)
MECHANICS.bug = box => {
  const item = pickFromBank(SESS.worldId, 'bug');
  let done = false;

  box.innerHTML = `
    <div class="qbox">
      <span class="badge" style="--c:#ffc9c9">🐞 Қатені тап</span>
      <h2 style="font-size:1.25rem;margin:8px 0 6px">${esc(item.t)}</h2>
      <p class="muted" style="margin:0 0 12px">Төмендегі 4 жолдың біреуінде <b>қате (баг)</b> бар. Қате жолды бас!</p>
      <div style="display:grid;gap:8px">
        ${item.lines.map((ln, i) => `
          <button class="opt-btn ${isTeachMode() && i === item.bad ? 'teach-mark' : ''}" data-i="${i}">
            <span class="opt-k mono">0${i + 1}</span>
            <span>${esc(ln)}</span>
          </button>`).join('')}
      </div>
      <div id="bugFb" style="margin-top:12px"></div>
    </div>`;

  $$('[data-i]', box).forEach(b => {
    b.onclick = () => {
      if (done) return;
      done = true;
      const idx = +b.dataset.i;
      $$('[data-i]', box).forEach(x => {
        x.disabled = true;
        if (+x.dataset.i === item.bad) x.classList.add('right');
        else if (x === b) x.classList.add('wrong');
      });
      if (idx === item.bad) onAnswerGood(b, 25);
      else onAnswerBad(b, item.t, item.lines[idx], item.lines[item.bad], item.e);
      $('#bugFb', box).innerHTML = `<div class="fb-card ${idx === item.bad ? 'ok' : 'bad'}">
        <b>${idx === item.bad ? '🐞 Баг табылды!' : '❌ Ол жол дұрыс еді.'}</b> ${esc(item.e)}
        <div style="margin-top:10px"><button class="btn sm" id="bugNext">Келесі ➜</button></div>
      </div>`;
      $('#bugNext', box).onclick = () => { sfx.click(); nextStep(); };
    };
  });

  setMentorCtx({
    answer: `0${item.bad + 1}-жол: ${item.lines[item.bad]}`,
    hint: 'Әр тұжырымды тексер: қайсысы шындыққа сәйкес келмейді?',
    explain: item.e,
    reveal: () => nextStep()
  });
};

// 10. ФОТО-ДЕТЕКТИВ (Нақты фотосурет біртіндеп анықталады)
MECHANICS.photo = box => {
  const bank = getWorldBank(SESS.worldId).photo || CONTENT.w1.photo;
  const target = pick(bank);
  const others = shuffle(bank.filter(x => x[1] !== target[1])).slice(0, 3);
  const opts = shuffle([target, ...others]);
  let blur = 18;
  let answered = false;

  box.innerHTML = `
    <div class="qbox" style="text-align:center">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span class="badge" style="--c:#ffd43b">📸 Фото-детектив</span>
        <button class="ibtn" id="btnSharpen">🔍 Анығырақ көрсету</button>
      </div>
      <h2 style="font-size:1.25rem;margin-bottom:10px">Суреттегі құрылғыны немесе нысанды тап!</h2>
      <div class="detective-frame">
        ${photoBox(target[0], '', `id="detPhoto" style="width:100%;height:100%;border:0;filter:blur(${blur}px)"`)}
      </div>
      <div class="opts-grid" style="margin-top:14px">
        ${opts.map((o, k) => `<button class="opt-btn ${isTeachMode() && o[1] === target[1] ? 'teach-mark' : ''}" data-ans="${esc(o[1])}">
          <span class="opt-k">${'ABCD'[k]}</span><span>${esc(o[1])}</span>
        </button>`).join('')}
      </div>
    </div>`;

  const setBlur = v => {
    blur = Math.max(0, v);
    const p = $('#detPhoto', box);
    if (p) p.style.filter = `blur(${blur}px)`;
  };
  sInterval(() => {
    if (!answered && blur > 0) setBlur(blur - 3);
  }, 900);
  $('#btnSharpen', box).onclick = () => { sfx.click(); setBlur(Math.max(0, blur - 6)); };

  $$('.opt-btn', box).forEach(b => {
    b.onclick = () => {
      if (answered) return;
      answered = true;
      setBlur(0);
      const ans = b.dataset.ans;
      if (ans === target[1]) {
        b.classList.add('right');
        bumpStat('photoOk', 1);
        bumpStat('photoOkTotal', 1);
        onAnswerGood(b, 25 + blur);
        sLater(nextStep, 750);
      } else {
        b.classList.add('wrong');
        onAnswerBad(b, 'Фото-детектив', ans, target[1], `Суретте: ${target[1]}`);
        sLater(nextStep, 1100);
      }
    };
  });

  setMentorCtx({
    answer: target[1],
    hint: 'Фокус ашылғанша күт немесе «Анығырақ көрсету» түймесін бас.',
    explain: `Бұл фотода — ${target[1]}.`,
    reveal: () => { setBlur(0); sLater(nextStep, 800); }
  });
};

// 11. ДК ҚҰРАСТЫРУ ШЕБЕРХАНАСЫ (PC Builder Workshop)
MECHANICS.builder = box => {
  const mission = pick(PC_MISSIONS);
  const chosen = {};

  const calc = () => {
    let cost = 0, watts = 40, perf = 0, psuCap = 0;
    for (const sl of PC_SLOTS) {
      const p = chosen[sl.id];
      if (p) {
        cost += p.price || 0;
        watts += p.w || 0;
        perf += p.perf || 0;
        if (p.cap) psuCap = p.cap;
      }
    }
    return { cost, watts, perf, psuCap };
  };

  const draw = () => {
    const st = calc();
    const allFilled = PC_SLOTS.every(s => !!chosen[s.id]);
    box.innerHTML = `
      <div class="qbox">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <span class="badge" style="--c:#ffd43b">🛠️ ДК құрастыру: ${mission.em} ${esc(mission.name)}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="stat-pill" style="${st.cost > mission.budget ? 'background:#ffc9c9' : ''}">💰 ${st.cost} / ${mission.budget} 🪙</span>
            <span class="stat-pill">⚡ ${st.watts} / ${st.psuCap || 0} Вт</span>
            <span class="stat-pill">🚀 Өнімділік: ${st.perf} (мин ${mission.minPerf})</span>
          </div>
        </div>
        <p class="muted" style="margin:0 0 10px">${esc(mission.desc)}</p>
        <div class="mobo-board">
          ${PC_SLOTS.map(s => {
            const p = chosen[s.id];
            return `<div class="mobo-slot ${p ? 'filled' : ''}">
              <div style="font-size:1.5rem">${p ? p.em : s.em}</div>
              <b style="font-size:.82rem">${esc(s.name)}</b>
              <small style="opacity:.8">${p ? `${esc(p.name)} (${p.price}🪙)` : esc(s.hint)}</small>
            </div>`;
          }).join('')}
        </div>
        <h4 style="margin:12px 0 8px">Бөлшектер сөресі (басып орнат, тұзақтардан сақ бол!):</h4>
        <div class="parts-shelf">
          ${PC_PARTS.map(p => {
            const isSel = chosen[p.slot] && chosen[p.slot].id === p.id;
            return `<button class="part-card ${isSel ? 'on' : ''}" data-pid="${p.id}">
              <div>${p.em} <b>${esc(p.name)}</b></div>
              <small class="muted">${p.decoy ? 'Сыртқы / БҚ' : `${p.price} 🪙 · ${p.cap ? p.cap + ' Вт PSU' : '+' + p.perf + ' 🚀'}`}</small>
            </button>`;
          }).join('')}
        </div>
        <div id="buildMsg" style="margin-top:10px"></div>
        <div style="margin-top:12px;text-align:center">
          <button class="btn lg mint" id="btnBootPC" ${allFilled ? '' : 'disabled'}>⚡ ҚОСУ (Жүйені тексеру)</button>
        </div>
      </div>`;

    $$('[data-pid]', box).forEach(b => {
      b.onclick = () => {
        const part = PC_PARTS.find(x => x.id === b.dataset.pid);
        if (part.decoy) {
          onAnswerBad(b, 'ДК құрастыру', part.name, 'Ішкі компонент', part.decoy);
          $('#buildMsg', box).innerHTML = `<div class="fb-card bad">⚠️ ${esc(part.decoy)}</div>`;
          return;
        }
        chosen[part.slot] = part;
        sfx.pop();
        draw();
      };
    });

    const boot = $('#btnBootPC', box);
    if (boot) {
      boot.onclick = () => {
        const s = calc();
        if (s.cost > mission.budget) {
          sfx.bad();
          $('#buildMsg', box).innerHTML = `<div class="fb-card bad">❌ Бюджеттен асып кеттің (${s.cost} > ${mission.budget} 🪙)! Арзанырақ бөлшек таңда.</div>`;
        } else if (s.psuCap < s.watts) {
          sfx.bad();
          $('#buildMsg', box).innerHTML = `<div class="fb-card bad">⚡ Қуат блогының қуаты жетпейді (${s.psuCap} Вт < ${s.watts} Вт)! Күштірек PSU қой.</div>`;
        } else if (s.perf < mission.minPerf) {
          sfx.bad();
          $('#buildMsg', box).innerHTML = `<div class="fb-card bad">🐢 Өнімділік жеткіліксіз (${s.perf} < ${mission.minPerf})! Күштірек CPU/GPU/SSD таңда.</div>`;
        } else {
          bumpStat('builds', 1);
          bumpStat('buildsTotal', 1);
          onAnswerGood(boot, 50);
          $('#buildMsg', box).innerHTML = `<div class="fb-card ok">🎉 BIOS → POST OK! Компьютер сәтті іске қосылды!</div>`;
          sLater(nextStep, 900);
        }
      };
    }
  };
  draw();
  setMentorCtx({
    answer: '6 слоттың бәрін бюджет пен қуатқа сай толтырып, «ҚОСУ» батырмасын бас.',
    hint: 'Принтер, антивирус, тышқан — тұзақ! Олар жүйелік блоктың ішіне салынбайды.',
    explain: 'Әр слотқа бір бөлшек таңда: CPU, Салқындатқыш, RAM, GPU, SSD/HDD және қуаты жететін PSU.',
    reveal: () => nextStep()
  });
};

// 12. АРКАДА-АУЛАҒЫШ (Canvas 60fps falling items)
MECHANICS.arcade = box => {
  const set = ARCADE_SETS[SESS.worldId] || ARCADE_SETS.mix;
  let score = 0, timeLeft = 22 + extraSeconds(), basketX = 220;
  const items = [];

  box.innerHTML = `
    <div class="qbox" style="text-align:center">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span class="badge" style="--c:#ffd43b">🧺 ${esc(set.title)}</span>
        <span class="mono" id="arcStat">⏱️ ${timeLeft}с · ⭐ 0</span>
      </div>
      <canvas id="arcCanvas" width="520" height="300" style="width:100%;max-width:520px;border-radius:16px;border:2.5px solid var(--line);background:linear-gradient(180deg,#18202c,#283448);touch-action:none"></canvas>
      <p class="muted" style="font-size:.84rem;margin:6px 0 0">Тышқанмен немесе саусақпен себетті жылжыт. Тек дұрыс элементтерді ұста!</p>
    </div>`;

  const cv = $('#arcCanvas', box);
  const ctx = cv.getContext('2d');
  SESS.addTime = sec => { timeLeft += sec; };

  const move = e => {
    const r = cv.getBoundingClientRect();
    const clientX = e.clientX ?? (e.touches && e.touches[0].clientX) ?? r.left + r.width / 2;
    basketX = clamp(((clientX - r.left) / r.width) * cv.width, 45, cv.width - 45);
  };
  cv.addEventListener('pointermove', move);
  cv.addEventListener('touchmove', move, { passive: true });

  sInterval(() => {
    const isGood = Math.random() < 0.62;
    const label = pick(isGood ? set.good : set.bad);
    items.push({ x: rnd(45, cv.width - 45), y: -20, vy: 2.1 + Math.random() * 1.5, isGood, label });
  }, 650);

  sInterval(() => {
    timeLeft--;
    const st = $('#arcStat', box);
    if (st) st.textContent = `⏱️ ${timeLeft}с · ⭐ ${score}`;
    if (timeLeft <= 0) {
      if (score >= 100) bumpStat('arcade100', 1);
      if (score > (P.stats.arcadeBest || 0)) P.stats.arcadeBest = score;
      onAnswerGood(cv, Math.max(20, score));
      nextStep();
    }
  }, 1000);

  const loop = () => {
    if (!SESS || SESS.ended || !$('#arcCanvas')) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    // Себет
    ctx.fillStyle = '#ffd43b';
    ctx.strokeStyle = '#17181c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(basketX - 48, cv.height - 34, 96, 24, 10);
    ctx.fill();
    ctx.stroke();

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.vy;
      ctx.fillStyle = isTeachMode() ? (it.isGood ? '#b2f2bb' : '#ffc9c9') : '#ffffff';
      ctx.beginPath();
      ctx.roundRect(it.x - 58, it.y - 14, 116, 28, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#17181c';
      ctx.font = 'bold 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(it.label, it.x, it.y + 4);

      if (it.y >= cv.height - 42 && it.y <= cv.height - 10 && Math.abs(it.x - basketX) < 65) {
        if (it.isGood) {
          score += 25;
          sfx.coin();
        } else {
          score = Math.max(0, score - 10);
          sfx.bad();
        }
        items.splice(i, 1);
      } else if (it.y > cv.height + 20) {
        items.splice(i, 1);
      }
    }
    SESS.raf = requestAnimationFrame(loop);
  };
  SESS.raf = requestAnimationFrame(loop);

  setMentorCtx({
    answer: set.good.join(', '),
    hint: set.title,
    explain: `Ұстау керек: ${set.good.join(', ')}. Қашу керек: ${set.bad.join(', ')}.`,
    reveal: () => nextStep()
  });
};

// 13. ЖАРЫС (Cyber Race vs Rival Bot)
MECHANICS.race = box => {
  let myPos = 0, botPos = 0;
  const finish = 5;

  const askNext = () => {
    const item = pickFromBank(SESS.worldId, 'mcq');
    const order = shuffle([0, 1, 2, 3]);
    box.innerHTML = `
      <div class="qbox">
        <span class="badge" style="--c:#b2f2bb">🏎️ Кибер-жарыс (мәре: ${finish} қадам)</span>
        <div class="race-track" style="margin:10px 0">
          <div class="race-lane"><small>Сен</small><span class="race-car" style="left:${4 + (myPos / finish) * 84}%">🏎️</span></div>
          <div class="race-lane"><small>Бот</small><span class="race-car" style="left:${4 + (botPos / finish) * 84}%">🤖</span></div>
        </div>
        <h3 style="margin:10px 0">${esc(item.q)}</h3>
        <div class="opts-grid">
          ${order.map((orig, k) => `<button class="opt-btn ${isTeachMode() && orig === item.c ? 'teach-mark' : ''}" data-orig="${orig}">
            <span class="opt-k">${'ABCD'[k]}</span><span>${esc(item.o[orig])}</span>
          </button>`).join('')}
        </div>
      </div>`;

    $$('.opt-btn', box).forEach(b => {
      b.onclick = () => {
        const orig = +b.dataset.orig;
        if (orig === item.c) {
          myPos++;
          onAnswerGood(b, 20);
          if (myPos >= finish) {
            bumpStat('raceWins', 1);
            toast('🏁', 'Жарыста жеңдің!');
            sLater(nextStep, 500);
          } else askNext();
        } else {
          botPos++;
          onAnswerBad(b, item.q, item.o[orig], item.o[item.c], item.e[orig]);
          if (botPos >= finish) sLater(nextStep, 600);
          else askNext();
        }
      };
    });
    setMentorCtx({
      answer: item.o[item.c],
      hint: item.h,
      explain: item.e[item.c],
      reveal: () => { myPos = finish; nextStep(); }
    });
  };

  sInterval(() => {
    botPos = Math.min(finish - 0.2, botPos + 0.25);
  }, 2500);
  askNext();
};

// 14. БОСС ШАЙҚАСЫ (Boss Battle)
MECHANICS.boss = box => {
  const boss = SESS.w.boss || { name: 'Глюк', em: '👾', hp: 100 };
  let hp = boss.hp, maxHp = boss.hp;

  const nextAttack = () => {
    if (hp <= 0) {
      sfx.win();
      fireworks(2000);
      sLater(nextStep, 700);
      return;
    }
    const item = pickFromBank(SESS.worldId, 'mcq');
    const order = shuffle([0, 1, 2, 3]);
    const t0 = performance.now();

    box.innerHTML = `
      <div class="qbox">
        <div class="boss-arena" style="margin-bottom:12px">
          <div>
            <div style="font-weight:900">${currentChar().em} ${esc(P.name)}</div>
            <small>${'❤️'.repeat(Math.max(0, SESS.lives))}</small>
          </div>
          <div style="font-size:2.4rem">⚡VS⚡</div>
          <div style="text-align:right">
            <div style="font-weight:900">${boss.em} ${esc(boss.name)}</div>
            <div class="hp-bar" style="margin-top:4px"><i style="width:${(hp / maxHp) * 100}%"></i></div>
            <small class="mono">${hp} / ${maxHp} HP</small>
          </div>
        </div>
        <span class="badge" style="--c:#ffd43b">⚡ Тез жауап берсең (<5 с) — КРИТ СОҚҚЫ ×2!</span>
        <h2 style="font-size:1.3rem;margin:10px 0">${esc(item.q)}</h2>
        <div class="opts-grid">
          ${order.map((orig, k) => `<button class="opt-btn ${isTeachMode() && orig === item.c ? 'teach-mark' : ''}" data-orig="${orig}" data-ok="${orig === item.c ? 1 : 0}">
            <span class="opt-k">${'ABCD'[k]}</span><span>${esc(item.o[orig])}</span>
          </button>`).join('')}
        </div>
      </div>`;

    $$('.opt-btn', box).forEach(b => {
      b.onclick = () => {
        const orig = +b.dataset.orig;
        const fast = (performance.now() - t0) < 5000;
        if (orig === item.c) {
          const dmg = fast ? 40 : 25;
          hp = Math.max(0, hp - dmg);
          sfx.laser();
          triggerRobotReaction('Punch');
          onAnswerGood(b, dmg);
          if (fast) toast('💥', `КРИТ СОҚҚЫ! −${dmg} HP`);
          sLater(nextAttack, 450);
        } else {
          onAnswerBad(b, item.q, item.o[orig], item.o[item.c], item.e[orig]);
          if (SESS.lives <= 0) finishLevel(false);
          else sLater(nextAttack, 750);
        }
      };
    });

    setMentorCtx({
      answer: item.o[item.c],
      hint: item.h,
      explain: item.e[item.c],
      reveal: () => { hp = 0; nextAttack(); }
    });
  };
  nextAttack();
};

/* ---------- ДЕҢГЕЙ НӘТИЖЕСІ ЖӘНЕ 80% ОҚУ МАҚСАТЫ ---------- */
function finishLevel(won) {
  if (!SESS) return;
  const s = SESS;
  clearSess();
  $('#playOverlay').hidden = true;
  $('#mainApp').hidden = false;

  const total = s.correct + s.wrong;
  const acc = total > 0 ? Math.round((s.correct / total) * 100) : (won ? 100 : 0);
  const reached80 = acc >= 80 && won;
  const stars = !won ? 0 : (acc >= 90 && s.lives >= 2) ? 3 : acc >= 75 ? 2 : 1;

  let xpGain = won ? 60 + stars * 25 + s.correct * 5 : 20;
  let coinGain = won ? 35 + stars * 20 : 10;
  if (P.char === 'bip') coinGain += 5;
  if (P.boost && P.boost.xp2) { xpGain *= 2; delete P.boost.xp2; }
  if (P.boost && P.boost.coin2) { coinGain *= 2; delete P.boost.coin2; }

  if (won && s.levelId) {
    const key = s.worldId === 'boss' ? 'boss' : `${s.worldId}-${s.levelId}`;
    P.done[key] = true;
    P.stars[key] = Math.max(P.stars[key] || 0, stars);
    bumpStat('levels', 1);
    if (stars === 3) bumpStat('perfect', 1);
    // Қорғаушы жеңілсе — сертификат пен айғақ
    if (s.levelId === 'L4' || s.worldId === 'boss') {
      const certKey = s.worldId;
      P.certs[certKey] = { date: Date.now(), stars: 3 };
      const unclued = CLUES.filter(c => !P.clues.includes(c.id));
      if (unclued.length) P.clues.push(unclued[0].id);
    }
  }

  addXP(xpGain);
  addCoins(coinGain);
  if (won) { sfx.win(); confettiRain(); } else sfx.lose();
  renderCurrentTab();

  const sh = openModal('result', `
    <div style="text-align:center;display:grid;gap:10px">
      <div style="font-size:3rem">${won ? '🎉' : '💪'}</div>
      <h2 style="font-size:1.8rem">${won ? 'Деңгей сәтті өтті!' : 'Ештеңе етпейді, қайта байқап көр!'}</h2>
      <div style="font-size:2.4rem;letter-spacing:.15em;color:#f59f00">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <div class="fb-card ${reached80 ? 'ok' : 'bad'}" style="text-align:center">
        <b>Дәлдік: ${acc}%</b> — ${reached80 ? 'Оқу мақсатына жеттің (≥ 80%) ✅' : 'Әлі де жаттығу керек (< 80%) 📚'}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
        <div class="card" style="padding:10px"><small class="muted">Ұпай</small><br><b class="mono">${s.score}</b></div>
        <div class="card" style="padding:10px"><small class="muted">Тәжірибе</small><br><b class="mono">+${xpGain} XP</b></div>
        <div class="card" style="padding:10px"><small class="muted">Тиын</small><br><b class="mono">+${coinGain} 🪙</b></div>
      </div>
      ${s.mistakes.length ? `
        <div style="text-align:left;margin-top:8px">
          <h4>📋 Қателер талдауы (${s.mistakes.length}):</h4>
          <div style="display:grid;gap:8px;max-height:200px;overflow:auto;margin-top:6px">
            ${s.mistakes.map(m => `<div class="card" style="padding:10px;background:var(--bg2);font-size:.88rem">
              <b>Сұрақ:</b> ${esc(m.q)}<br>
              <span style="color:var(--bad)">Сенің жауабың: ${esc(m.u)}</span> · <span style="color:var(--good)">Дұрысы: ${esc(m.r)}</span><br>
              <small class="muted">${esc(m.e)}</small>
            </div>`).join('')}
          </div>
        </div>` : '<div class="badge" style="--c:#b2f2bb;margin:0 auto">🌟 Бірде-бір қате жоқ!</div>'}
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:10px">
        ${won && (s.levelId === 'L4' || s.worldId === 'boss') ? `<button class="btn gold" id="resCertBtn">🎓 Мақтау қағазын ашу</button>` : ''}
        <button class="btn ghost" id="resRetryBtn">↻ Қайта ойнау</button>
        <button class="btn mint" data-close>Жалғастыру ➜</button>
      </div>
    </div>`, { onClose: flushLevelUps });

  $('#resRetryBtn', sh).onclick = () => {
    closeModal('result');
    startLevel(s.worldId, s.levelId, s.plan);
  };
  const cb = $('#resCertBtn', sh);
  if (cb) cb.onclick = () => {
    closeModal('result');
    openCertificateModal(s.worldId);
  };
}
