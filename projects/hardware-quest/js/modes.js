'use strict';
/* =====================================================================
   8 ЖАҢА ГЕЙМИФИКАЦИЯЛЫҚ РЕЖИМ (4 НАҚТЫ 3D ОЙЫН + 4 АНИМАЦИЯЛЫҚ РЕЖИМ)
   3D: tunnel3d | arena3d | pc3d | boss3d
   Enhanced: xray_scan | circuit | conveyor | holomem
   ===================================================================== */

const MODE_RUNNERS = {};

function launchMode(modeId) {
  const m = MODES.find(x => x.id === modeId);
  if (!m) return;
  closeModal('res');

  GAME = {
    id: modeId, m,
    correct: 0, wrong: 0, helped: false, mistakes: [],
    timers: [], raf: 0, ended: false, done: false, paused: false,
    extraTime: bonusTime()
  };

  if (P.inv.paste && ['tunnel3d', 'arena3d', 'boss3d', 'conveyor'].includes(modeId)) {
    P.inv.paste--;
    GAME.extraTime += 15;
    toast('❄️', 'Крио-термопаста белсенді!', '+15 секунд қосылды', 'good');
  }

  $('#appShell').hidden = true;
  const arena = $('#playArena');
  arena.hidden = false;
  arena.innerHTML = `
    <div class="play-bar">
      <button class="icon-btn" id="quitModeBtn">← Шығу</button>
      <div class="play-title">${m.icon} ${m.name} ${m.is3d ? '<span class="pill violet">3D</span>' : ''}</div>
      ${P.demo ? '<button class="icon-btn teach-toggle">👁 Жауаптар</button>' : ''}
      <div class="play-stats" id="playStats"></div>
    </div>
    <div class="play-body" id="playBody"></div>
  `;
  $('#quitModeBtn').onclick = () => {
    if (GAME && !GAME.ended) {
      GAME.paused = true;
      confirmModal('Миссиядан шығасың ба? Ағымдағы прогресс сақталмайды.', () => {
        stopGame(); exitArena();
      }, () => { if (GAME) GAME.paused = false; });
    } else exitArena();
  };

  preloadHardwareImages();
  setCtx(null);
  updateHUD();
  getAC();
  MODE_RUNNERS[modeId]();
}

function stopGame() {
  if (!GAME) return;
  GAME.ended = true;
  GAME.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
  cancelAnimationFrame(GAME.raf);
  if (GAME.keyHandler) window.removeEventListener('keydown', GAME.keyHandler);
}
function exitArena() {
  setCtx(null);
  GAME = null;
  EXP_BONUS_XP = 1;
  $('#playArena').hidden = true;
  $('#playArena').innerHTML = '';
  $('#appShell').hidden = false;
  showTab(CURRENT_TAB);
  checkLevelUps();
}
function setPStats(html) { const s = $('#playStats'); if (s) s.innerHTML = html; }
const chip = (ic, val) => `<span class="hchip">${ic} <b>${val}</b></span>`;
const hearts = n => `<span class="hchip">${n > 0 ? '❤️'.repeat(n) : '💔'}</span>`;

function gTimer(fn, ms) {
  const g = GAME;
  const id = setTimeout(() => { if (GAME === g && !g.ended) fn(); }, ms);
  if (g) g.timers.push(id);
  return id;
}

function onGood(el, sub) {
  GAME.correct++;
  P.streak++;
  P.stats.correct++;
  recordSkill(sub || 'Құрылғыны анықтау', true);
  trackQuest('correct');
  award('first');
  if (P.streak === 5) trackQuest('streak5');
  if (P.streak >= 5) award('streak5');
  if (P.streak >= 10) award('streak10');
  if (P.streak >= 3 && P.streak % 3 === 0 && typeof showBanner3D === 'function') {
    showBanner3D(`🔥 КОМБО ×${P.streak}!`, 'Тоқтама, Кибер-Батыр!');
  }
  sfx.good();
  if (el) burstEl(el, { n: 45, speed: 9 });
}

function onBad(el, title, why, rightAns, sub) {
  GAME.wrong++;
  P.streak = 0;
  P.stats.wrong++;
  recordSkill(sub || 'Құрылғыны анықтау', false);
  GAME.mistakes.push({ title, why, right: rightAns });
  sfx.bad();
  flashScreen();
  if (el) shakeEl(el);
}

/* ==================== 1. 3D GAME: КИБЕР-ТАСЖОЛ 3D (TUNNEL RUNNER) ==================== */
MODE_RUNNERS.tunnel3d = () => {
  Object.assign(GAME, {
    lane: 1, // 0 left, 1 center, 2 right
    wave: 0, totalWaves: 7, lives: 3 + bonusLives(), score: 0,
    z: 920, speed: 240, shards: [], rings: [], stars: [], shakeT: 0
  });
  for (let i = 0; i < 45; i++) GAME.stars.push({ x: (Math.random() - 0.5) * 900, y: (Math.random() - 0.5) * 500, z: Math.random() * 900 + 60 });

  $('#playBody').innerHTML = `
    <div class="q-panel" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:linear-gradient(90deg,#0f172a,#1e293b);color:#fff;border-color:#06b6d4">
      <div><span class="pill">🏎️ КИБЕР-ТАСЖОЛ 3D</span><h3 id="tunPrompt" style="margin-top:4px;color:#fff">Дайындал…</h3></div>
      <div style="width:52px;height:52px">${myBotSVG()}</div>
    </div>
    <div class="canvas3d-wrap">
      <canvas id="tunnelCanvas" width="880" height="430"></canvas>
      <div class="lane-controls">
        <button class="lane-btn" data-lane="0">⬅️ Сол жолақ (A)</button>
        <button class="lane-btn on" data-lane="1">⬆️ Орта (S)</button>
        <button class="lane-btn" data-lane="2">➡️ Оң жолақ (D)</button>
      </div>
    </div>
    <div id="tunStrip" class="card" style="padding:10px 14px;font-weight:800">Пернетақта (← / → немесе A / D) немесе төмендегі батырмалармен 3D қақпаны таңда!</div>
  `;

  $$('[data-lane]').forEach(b => b.onclick = () => setTunnelLane(+b.dataset.lane));
  GAME.keyHandler = e => {
    if (!GAME || GAME.ended || GAME.paused) return;
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') setTunnelLane(Math.max(0, GAME.lane - 1));
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') setTunnelLane(Math.min(2, GAME.lane + 1));
    if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') setTunnelLane(1);
  };
  window.addEventListener('keydown', GAME.keyHandler);

  spawnTunnelWave();
  GAME.lastT = performance.now();
  GAME.raf = requestAnimationFrame(tunnelLoop);
};

function setTunnelLane(l) {
  if (!GAME) return;
  GAME.lane = l;
  sfx.step();
  $$('[data-lane]').forEach(b => b.classList.toggle('on', +b.dataset.lane === l));
}

function spawnTunnelWave() {
  const target = pick(DEVICES);
  const others = shuffle(DEVICES.filter(x => x.id !== target.id)).slice(0, 2);
  const gates = shuffle([
    { dev: target, ok: true },
    { dev: others[0], ok: false },
    { dev: others[1], ok: false }
  ]);
  GAME.gates = gates;
  GAME.z = 920;
  const promptTxt = Math.random() < 0.5
    ? `Қай қақпаға кіресің: <b>${target.summary}</b>`
    : `Дұрыс құрылғыны тап: <b>${target.emoji} ${target.name}</b> (${target.port})`;
  $('#tunPrompt').innerHTML = promptTxt;
  setCtx({ ans: `${target.emoji} ${target.name}`, hint: target.summary, steps: `<p>${target.summary}</p>` });
  setPStats(chip('🏁', `${GAME.wave + 1}/${GAME.totalWaves}`) + hearts(GAME.lives) + chip('⭐', GAME.score));
}

function tunnelLoop(now) {
  if (!GAME || GAME.ended) return;
  const dt = Math.min(0.05, (now - GAME.lastT) / 1000);
  GAME.lastT = now;
  const cv = $('#tunnelCanvas'); if (!cv) return;
  const ctx = cv.getContext('2d');
  const w = cv.width, h = cv.height;

  if (!GAME.paused) {
    GAME.z -= (GAME.speed + GAME.wave * 18) * dt;
    if (GAME.shakeT > 0) GAME.shakeT -= dt;

    if (GAME.z <= 115) {
      const hitGate = GAME.gates[GAME.lane];
      const gateX = w / 2 + (GAME.lane - 1) * 180;
      if (hitGate.ok) {
        GAME.score += 100;
        onGood(cv, 'Құрылғыны анықтау');
        spawn3DShards(GAME.shards, gateX, h * 0.55, '#34d399', 36);
        GAME.rings.push({ x: gateX, y: h * 0.55, r: 12, vr: 11, life: 22, max: 22, col: '#34d399' });
        $('#tunStrip').innerHTML = `✅ <b>Тамаша!</b> ${hitGate.dev.name} қақпасынан өттің! +100 ұпай!`;
      } else {
        GAME.lives--;
        GAME.shakeT = 0.35;
        const okGate = GAME.gates.find(g => g.ok);
        const why = `Сен ${hitGate.dev.name} қақпасына кірдің. Дұрысы — ${okGate.dev.name}: ${okGate.dev.summary}`;
        onBad(cv, `Қате қақпа: ${hitGate.dev.name}`, why, okGate.dev.name, 'Құрылғыны анықтау');
        spawn3DShards(GAME.shards, gateX, h * 0.55, '#f43f5e', 30);
        $('#tunStrip').innerHTML = `💥 <b>Соқтығыс!</b> ${why}`;
      }

      GAME.wave++;
      if (GAME.lives <= 0 || GAME.wave >= GAME.totalWaves) {
        setPStats(chip('🏁', `${GAME.wave}/${GAME.totalWaves}`) + hearts(GAME.lives) + chip('⭐', GAME.score));
        return finishTunnel();
      }
      spawnTunnelWave();
    }
  }

  // DRAW 3D HIGHWAY SCENE
  ctx.save();
  if (GAME.shakeT > 0) ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#020617'); bg.addColorStop(0.55, '#0f172a'); bg.addColorStop(1, '#082f49');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

  // Perspective speed stars
  for (const s of GAME.stars) {
    if (!GAME.paused) { s.z -= 280 * dt; if (s.z < 40) s.z = 920; }
    const p = project3D(s.x, s.y - 60, s.z, w, h, 360);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.7)';
    ctx.fillRect(p.sx, p.sy, Math.max(1.5, 4 * p.s), Math.max(1.5, 4 * p.s));
  }

  // 3D Tunnel Road Ribs
  const horizonY = h * 0.34;
  ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
  ctx.lineWidth = 2;
  [-360, -120, 120, 360].forEach(rx => {
    const pFar = project3D(rx, 160, 950, w, h, 360);
    const pNear = project3D(rx, 160, 90, w, h, 360);
    ctx.beginPath(); ctx.moveTo(pFar.sx, pFar.sy); ctx.lineTo(pNear.sx, pNear.sy); ctx.stroke();
  });
  for (let z = 120; z < 920; z += 110) {
    const zz = ((z - (now * 0.35) % 110) + 920) % 920 + 60;
    const pl = project3D(-360, 160, zz, w, h, 360);
    const pr = project3D(360, 160, zz, w, h, 360);
    ctx.beginPath(); ctx.moveTo(pl.sx, pl.sy); ctx.lineTo(pr.sx, pr.sy); ctx.stroke();
  }

  // Draw 3 Approaching 3D Photo Gates
  const laneX = [-210, 0, 210];
  GAME.gates.forEach((g, idx) => {
    const isTeach = teachActive() && g.ok;
    draw3DCube(ctx, laneX[idx], 38, GAME.z, 68, 0.12, Math.sin(now * 0.002) * 0.14, w, h, {
      img: IMG_CACHE[g.dev.id],
      label: `${g.dev.emoji} ${g.dev.name.split(' ')[0]}`,
      color: idx === GAME.lane ? '#06b6d4' : '#334155',
      highlight: isTeach
    });
  });

  // Player 3D Hover-Ship Shadow & Glow at Active Lane
  const heroX = w / 2 + (GAME.lane - 1) * 195;
  const heroY = h - 42 + Math.sin(now * 0.01) * 5;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.beginPath(); ctx.ellipse(heroX, h - 18, 44, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.moveTo(heroX, heroY - 26); ctx.lineTo(heroX + 34, heroY + 10); ctx.lineTo(heroX, heroY); ctx.lineTo(heroX - 34, heroY + 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

  drawShardsAndRings(ctx, GAME.shards, GAME.rings);
  ctx.restore();
  GAME.raf = requestAnimationFrame(tunnelLoop);
}

function finishTunnel() {
  stopGame();
  if (GAME.lives > 0) award('racewin');
  const stars = GAME.lives >= 3 ? 3 : GAME.lives === 2 ? 2 : GAME.lives === 1 ? 1 : 0;
  if (stars === 3) award('racefast');
  endMode({ stars, score: `${GAME.score} ұпай`, label: '3D Тасжол' });
}

/* ==================== 2. 3D GAME: ЛАЗЕР-АРЕНА 3D (3D SPACE CUBE SHOOTER) ==================== */
MODE_RUNNERS.arena3d = () => {
  const cats = ['енгізу', 'шығару', 'жады', 'өңдеу'];
  const catNames = { енгізу: 'ЕНГІЗУ құрылғылары', шығару: 'ШЫҒАРУ құрылғылары', жады: 'ЖАДЫ құрылғылары', өңдеу: 'ӨҢДЕУ бөлшектері' };
  Object.assign(GAME, {
    ruleCat: pick(cats), time: 45 + GAME.extraTime, lives: 3 + bonusLives(),
    score: 0, cubes: [], shards: [], rings: [], beams: [], spawnT: 0.4, lastSec: -1, aim: { x: 440, y: 220 }
  });

  $('#playBody').innerHTML = `
    <div class="q-panel" style="text-align:center;background:linear-gradient(90deg,#1e1b4b,#31102f);color:#fff;border-color:#f43f5e">
      <h3 style="color:#fff">🎯 3D Нысана: Тек <span style="color:#fde047">${catNames[GAME.ruleCat]}</span> кубтарын лазермен ат!</h3>
    </div>
    <div class="canvas3d-wrap">
      <canvas id="arena3dCanvas" width="880" height="440" style="cursor:crosshair"></canvas>
    </div>
    <div id="arStrip" class="card" style="padding:10px 14px;font-weight:800">Тереңдіктен ұшып келе жатқан 3D кубты бас! Қате куб 1 өмір алады.</div>
  `;

  setCtx({ ans: `Тек «${GAME.ruleCat}» санаты (жасыл жарықпен ерекшеленген)`, hint: 'Енгізу: пернетақта/тінтуір; Шығару: монитор/принтер; Жады: RAM/SSD/HDD.', steps: '<p>Дұрыс 3D кубтарды нысанаға ал!</p>' });

  const cv = $('#arena3dCanvas');
  cv.onpointermove = e => {
    const r = cv.getBoundingClientRect();
    GAME.aim.x = (e.clientX - r.left) * (cv.width / r.width);
    GAME.aim.y = (e.clientY - r.top) * (cv.height / r.height);
  };
  cv.onpointerdown = e => {
    if (GAME.ended || GAME.paused) return;
    const r = cv.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (cv.width / r.width);
    const my = (e.clientY - r.top) * (cv.height / r.height);
    GAME.aim = { x: mx, y: my };
    // Sort closest first for accurate hit
    const sorted = [...GAME.cubes].sort((a, b) => a.z - b.z);
    const hit = sorted.find(c => c.screen && Math.hypot(mx - c.screen.sx, my - c.screen.sy) <= c.screen.radius + 14);
    GAME.beams.push({ x1: cv.width / 2, y1: cv.height - 15, x2: mx, y2: my, life: 10, col: hit && hit.ok ? '#34d399' : '#38bdf8' });
    sfx.laser();
    if (!hit) return;

    hit.dead = true;
    if (hit.ok) {
      GAME.score += 45;
      onGood(cv, 'Құрылғылар жіктелуі');
      spawn3DShards(GAME.shards, hit.screen.sx, hit.screen.sy, '#34d399', 30);
      GAME.rings.push({ x: hit.screen.sx, y: hit.screen.sy, r: 10, vr: 9, life: 18, max: 18, col: '#fde047' });
      sfx.boom();
      $('#arStrip').innerHTML = `✅ <b>Дәл тиді!</b> ${hit.dev.name} (+45 ұпай)`;
    } else {
      GAME.lives--;
      onBad(cv, `${hit.dev.name} (${hit.dev.cat})`, `${hit.dev.name} — «${hit.dev.cat}» санаты, ал керегі «${GAME.ruleCat}»!`, GAME.ruleCat, 'Құрылғылар жіктелуі');
      spawn3DShards(GAME.shards, hit.screen.sx, hit.screen.sy, '#f43f5e', 24);
      $('#arStrip').innerHTML = `❌ <b>Қате нысана!</b> ${hit.dev.name} (${hit.dev.cat})!`;
      if (GAME.lives <= 0) return finishArena3D();
    }
  };

  GAME.lastT = performance.now();
  GAME.raf = requestAnimationFrame(arena3dLoop);
};

function arena3dLoop(now) {
  if (!GAME || GAME.ended) return;
  const dt = Math.min(0.05, (now - GAME.lastT) / 1000);
  GAME.lastT = now;
  const cv = $('#arena3dCanvas'); if (!cv) return;
  const ctx = cv.getContext('2d');
  const w = cv.width, h = cv.height;

  if (!GAME.paused) {
    GAME.time -= dt;
    GAME.spawnT -= dt;
    if (GAME.spawnT <= 0 && GAME.cubes.length < 7) {
      const ok = Math.random() < 0.48;
      const pool = ok ? DEVICES.filter(d => d.cat === GAME.ruleCat) : DEVICES.filter(d => d.cat !== GAME.ruleCat);
      const dev = pick(pool);
      GAME.cubes.push({ dev, ok, x: rnd(-320, 320), y: rnd(-150, 120), z: 920, vz: rnd(135, 200), rx: Math.random() * 2, ry: Math.random() * 2, dead: false });
      GAME.spawnT = 1.05;
    }

    for (const c of GAME.cubes) {
      c.z -= c.vz * dt;
      c.rx += 0.7 * dt; c.ry += 1.0 * dt;
      if (c.z < 95) c.dead = true;
    }
    GAME.cubes = GAME.cubes.filter(c => !c.dead);
    if (Math.ceil(GAME.time) !== GAME.lastSec) {
      GAME.lastSec = Math.ceil(GAME.time);
      setPStats(chip('⏱️', Math.max(0, GAME.lastSec) + 'с') + chip('⭐', GAME.score) + hearts(GAME.lives));
    }
    if (GAME.time <= 0) return finishArena3D();
  }

  ctx.fillStyle = '#070b19'; ctx.fillRect(0, 0, w, h);
  // Subtle radial glow
  const rg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 420);
  rg.addColorStop(0, 'rgba(6, 182, 212, 0.16)'); rg.addColorStop(1, 'transparent');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);

  // Z-sort back to front
  GAME.cubes.sort((a, b) => b.z - a.z);
  for (const c of GAME.cubes) {
    c.screen = draw3DCube(ctx, c.x, c.y, c.z, 54, Math.sin(c.rx) * 0.25, Math.sin(c.ry) * 0.25, w, h, {
      img: IMG_CACHE[c.dev.id],
      label: `${c.dev.emoji} ${c.dev.name.split(' ')[0]}`,
      color: c.ok ? '#0284c7' : '#7c3aed',
      highlight: teachActive() && c.ok
    });
  }

  // Lasers
  for (let i = GAME.beams.length - 1; i >= 0; i--) {
    const b = GAME.beams[i];
    ctx.save();
    ctx.globalAlpha = b.life / 10;
    ctx.strokeStyle = b.col; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(b.x1 - 24, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x1 + 24, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.restore();
    b.life--;
    if (b.life <= 0) GAME.beams.splice(i, 1);
  }

  // Crosshair
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(GAME.aim.x, GAME.aim.y, 16, 0, Math.PI * 2); ctx.stroke();
  drawShardsAndRings(ctx, GAME.shards, GAME.rings);

  GAME.raf = requestAnimationFrame(arena3dLoop);
}

function finishArena3D() {
  stopGame();
  if (GAME.score >= 250) award('defense300');
  const stars = GAME.score >= 300 ? 3 : GAME.score >= 160 ? 2 : GAME.score >= 80 ? 1 : 0;
  endMode({ stars, score: `${GAME.score} ұпай`, label: '3D Лазер-Арена' });
}

/* ==================== 3. 3D GAME: 3D КОРПУС ЖИНАУШЫ (ROTATABLE 3D PC TOWER) ==================== */
MODE_RUNNERS.pc3d = () => {
  const steps = [
    { id: 'psu', slot: '1. Төменгі бөлік: PSU (Қорек блогы)', cls: 'bay-psu', why: 'Алдымен корпус түбіне Қоректендіру блогы (PSU) орнатылады.' },
    { id: 'motherboard', slot: '2. Негізгі тақта: Аналық тақша', cls: 'bay-mb', why: 'Барлық слоттары бар Аналық тақша бекітіледі.' },
    { id: 'cpu', slot: '3. Орталық сокет: Процессор (CPU)', cls: 'bay-cpu', why: 'Тақша ортасына Процессор салынады.' },
    { id: 'cooler', slot: '4. CPU үсті: RGB Кулер', cls: 'bay-fan', why: 'Процессор үстіне салқындатқыш кулер бекітіледі.' },
    { id: 'ram', slot: '5. DIMM слоты: Жедел жады (RAM)', cls: 'bay-ram', why: 'Тік DIMM слоттарына жедел жады планкалары орнатылады.' },
    { id: 'ssd', slot: '6. M.2 ұясы: NVMe SSD', cls: 'bay-ssd', why: 'Жүйелік M.2 ұяшығына жылдам SSD қойылады.' },
    { id: 'gpu', slot: '7. PCIe x16: Бейнекарта (GPU)', cls: 'bay-gpu', why: 'Соңында ауыр дискретті Бейнекарта орнатылады!' }
  ];
  Object.assign(GAME, { steps, done: {}, sel: null, rotY: -18, rotX: 8, booted: false, tray: shuffle(steps.map(s => DEVICES.find(d => d.id === s.id))) });
  renderPc3D();
};

function renderPc3D() {
  const cnt = Object.keys(GAME.done).length;
  const next = GAME.steps[cnt];
  setPStats(chip('🖥️', `${cnt}/7`) + chip('✅', GAME.correct) + chip('❌', GAME.wrong));
  if (next) setCtx({ ans: `${next.slot}`, hint: next.why, steps: `<p>${next.why}</p>` });

  $('#playBody').innerHTML = `
    <div class="q-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <div><span class="pill good">🖥️ Интерактивті 3D PC Корпусы</span><h3 style="margin-top:4px">${next ? `Келесі қадам: ${next.slot}` : '🎉 Барлық бөлшек дайын — Компьютерді қос!'}</h3></div>
        <div style="display:flex;gap:6px">
          <button class="icon-btn" id="pcRotL">⟲ Бұру</button>
          <button class="icon-btn" id="pcRotR">⟳ Бұру</button>
        </div>
      </div>
    </div>

    <div class="pc-chassis">
      <div class="pc3d-stage">
        <div class="pc3d-case ${GAME.booted ? 'booted' : ''}" id="pcCase3d" style="transform:rotateX(${GAME.rotX}deg) rotateY(${GAME.rotY}deg)">
          <div class="pc3d-glass"></div>
          ${GAME.steps.map((s, idx) => {
            const dev = DEVICES.find(d => d.id === s.id);
            const ok = !!GAME.done[s.id];
            const hintOn = teachActive() && idx === cnt;
            return `<button class="pc3d-bay ${s.cls} ${ok ? 'installed' : ''} ${hintOn ? 'teach-mark' : ''}" data-bay="${s.id}">
              ${ok ? `<img src="${dev.photo}" alt=""><span>✅ ${dev.name.split(' ')[0]}</span>` : `<span>${dev.emoji} ${s.slot.split(':')[1]}</span>`}
            </button>`;
          }).join('')}
          <div class="pc3d-rgb-fan ${GAME.done.cooler ? 'spin' : ''}">🌀</div>
        </div>
      </div>

      <div class="parts-tray">
        ${GAME.tray.map(d => {
          const used = !!GAME.done[d.id];
          return `<button class="part-pick ${GAME.sel === d.id ? 'sel' : ''} ${used ? 'used' : ''}" data-pcpart="${d.id}">
            <img src="${d.photo}" alt="">
            <div><b>${d.emoji} ${d.name}</b><br><small class="muted">${d.port}</small></div>
          </button>`;
        }).join('')}
        ${cnt === 7 ? `<button class="btn good lg" id="bootPcBtn" style="margin-top:8px">⚡ ҚУАТТЫ ҚОСУ (POWER ON)</button>` : ''}
      </div>
    </div>
    <div id="pc3dFb"></div>
  `;

  $('#pcRotL').onclick = () => { GAME.rotY -= 16; $('#pcCase3d').style.transform = `rotateX(${GAME.rotX}deg) rotateY(${GAME.rotY}deg)`; };
  $('#pcRotR').onclick = () => { GAME.rotY += 16; $('#pcCase3d').style.transform = `rotateX(${GAME.rotX}deg) rotateY(${GAME.rotY}deg)`; };

  $$('[data-pcpart]').forEach(b => b.onclick = () => { sfx.click(); GAME.sel = b.dataset.pcpart; renderPc3D(); });
  $$('[data-bay]').forEach(b => b.onclick = () => {
    const id = b.dataset.bay;
    if (GAME.done[id]) return;
    if (!GAME.sel) { toast('👉', 'Алдымен оң жақтан бөлшекті таңда!'); return; }
    if (GAME.sel === id) {
      GAME.done[id] = true; GAME.sel = null; sfx.slot();
      onGood(b, 'Құрастыру және Диагностика');
      renderPc3D();
    } else {
      const pDev = DEVICES.find(x => x.id === GAME.sel);
      const tStep = GAME.steps.find(x => x.id === id);
      const why = `<b>${pDev.name}</b> «${tStep.slot}» слотына орнатылмайды!`;
      onBad(b, `Қате 3D слот: ${pDev.name}`, why, tStep.slot, 'Құрастыру және Диагностика');
      $('#pc3dFb').innerHTML = `<div class="fb-box bad"><b>⚠️ Сәйкес емес!</b> ${why}</div>`;
    }
  });

  const boot = $('#bootPcBtn');
  if (boot) boot.onclick = () => {
    GAME.booted = true;
    sfx.win(); fireworks(2400); confettiRain();
    renderPc3D();
    const stars = GAME.wrong <= 1 ? 3 : GAME.wrong <= 3 ? 2 : 1;
    if (stars === 3) award('builder3');
    gTimer(() => endMode({ stars, score: 'PC Іске қосылды!', label: '3D Ассамблея', extra: 'POST тексерісі сәтті өтті, RGB желдеткіштер айналды!' }), 1400);
  };
}

/* ==================== 4. 3D GAME: ОМЕГА-ГЛИТЧ 3D ШАЙҚАСЫ (BOSS 3D) ==================== */
MODE_RUNNERS.boss3d = () => {
  Object.assign(GAME, { hp: 100, lives: 3 + bonusLives(), busy: false, hitFlash: 0, shards: [], rings: [], beams: [] });
  $('#playBody').innerHTML = `
    <div class="canvas3d-wrap" style="position:relative">
      <canvas id="boss3dCanvas" width="880" height="240"></canvas>
      <div class="boss3d-overlay">
        <div style="width:76px;height:76px">${myBotSVG()}</div>
        <div class="boss-hp-box">
          <span class="pill bad" id="bPhase">1-ФАЗА · ЯДРО</span>
          <div class="boss-hp" style="width:180px"><i id="bHpBar" style="width:100%"></i></div>
          <small id="bHpTxt" style="color:#fff;font-weight:800">ОМЕГА-ГЛИТЧ: 100 HP</small>
        </div>
      </div>
    </div>
    <div class="q-panel" id="bQBox"></div>
    <div class="opts-grid" id="bOpts"></div>
    <div id="bFb"></div>
  `;

  function bossLoop(now) {
    if (!GAME || GAME.ended) return;
    const cv = $('#boss3dCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d');
    if (GAME.hitFlash > 0) GAME.hitFlash -= 0.05;
    renderBossCore3D(ctx, cv.width, cv.height, now * 0.001, GAME.hp / 100, GAME.hitFlash);
    // Lasers
    for (let i = GAME.beams.length - 1; i >= 0; i--) {
      const bm = GAME.beams[i];
      ctx.save(); ctx.globalAlpha = bm.life / 12; ctx.strokeStyle = bm.col; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke(); ctx.restore();
      bm.life--; if (bm.life <= 0) GAME.beams.splice(i, 1);
    }
    drawShardsAndRings(ctx, GAME.shards, GAME.rings);
    GAME.raf = requestAnimationFrame(bossLoop);
  }
  GAME.raf = requestAnimationFrame(bossLoop);
  boss3dTurn();
};

function boss3dTurn() {
  if (!GAME || GAME.ended) return;
  const ph = GAME.hp > 66 ? 1 : GAME.hp > 33 ? 2 : 3;
  const modeType = (GAME.correct + GAME.wrong) % 3;
  GAME.busy = false; GAME.qt = performance.now();
  setPStats(hearts(GAME.lives) + chip('🐉', `${GAME.hp} HP`) + chip('⚡', `${ph}-фаза`));
  $('#bFb').innerHTML = '';

  const strikeSuccess = (el, sub) => {
    const cv = $('#boss3dCanvas');
    const fast = (performance.now() - GAME.qt) < 6500;
    const dmg = fast ? 28 : 20;
    GAME.hp = Math.max(0, GAME.hp - dmg);
    GAME.hitFlash = 0.7;
    GAME.beams.push({ x1: 110, y1: 120, x2: 635, y2: 120, life: 12, col: fast ? '#fde047' : '#38bdf8' });
    spawn3DShards(GAME.shards, 635, 120, fast ? '#fde047' : '#38bdf8', 40);
    GAME.rings.push({ x: 635, y: 120, r: 15, vr: 12, life: 20, max: 20, col: '#f43f5e' });
    onGood(el, sub);
    sfx.laser(); setTimeout(sfx.boom, 150);
    $('#bHpBar').style.width = GAME.hp + '%';
    $('#bHpTxt').textContent = `ОМЕГА-ГЛИТЧ: ${GAME.hp} HP`;
    if (fast) popFloat(cv, `КРИТ −${dmg}!`);
    if (GAME.hp <= 0) {
      award('boss'); P.worldBoss[P.world || 1] = true;
      fireworks(2800); confettiRain();
      gTimer(() => endMode({ stars: GAME.lives >= 3 ? 3 : 2, score: 'Ядро жойылды!', label: '3D Шайқас', extra: 'Келесі Әлем ашылды және Бас Мақтау Қағазы берілді!' }), 1200);
    } else gTimer(boss3dTurn, 850);
  };

  const strikeFail = (title, msg, rightAns, sub) => {
    const cv = $('#boss3dCanvas');
    if (P.inv.shield) { P.inv.shield--; msg = '🛡️ Қалқан шабуылды тоқтатты! ' + msg; }
    else GAME.lives--;
    GAME.beams.push({ x1: 635, y1: 120, x2: 110, y2: 120, life: 12, col: '#f43f5e' });
    onBad(cv, title, msg, rightAns, sub);
    $('#bFb').innerHTML = `<div class="fb-box bad"><b>💥 Омега соққысы!</b><p>${msg}</p><p><b>Дұрысы:</b> ${esc(rightAns)}</p>
      <button class="btn" id="bNextBtn">${GAME.lives > 0 ? 'Қарсы шабуыл ➜' : 'Нәтиже 🏁'}</button></div>`;
    $('#bNextBtn').onclick = () => { if (GAME.lives > 0) boss3dTurn(); else endMode({ stars: 0, score: `${100 - GAME.hp}% зақым`, label: '3D Шайқас' }); };
  };

  if (modeType === 0) {
    // 1. ФОТО-ШАБУЫЛ (Pick right real device photo!)
    const tgt = pick(DEVICES);
    const cards = shuffle([tgt, ...shuffle(DEVICES.filter(x => x.id !== tgt.id)).slice(0, 2)]);
    $('#bPhase').textContent = `${ph}-ФАЗА · ПЛАЗМА-ФОТО СОҚҚЫ`;
    $('#bQBox').innerHTML = `<h3>Босстың қалқанын бұзу үшін мына құрылғының фотосын бас:<br><span style="color:var(--accent)">«${tgt.summary}»</span></h3>`;
    setCtx({ ans: `${tgt.emoji} ${tgt.name}`, hint: tgt.port, steps: `<p>${tgt.name}: ${tgt.summary}</p>` });
    $('#bOpts').innerHTML = `<div class="cards-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));grid-column:1/-1">
      ${cards.map(c => `<button class="card photo-tap-card ${teachActive() && c.id === tgt.id ? 'teach-mark' : ''}" data-bp="${c.id}">
        <div class="hw-photo-wrap"><img src="${c.photo}" alt=""><span class="hw-badge-emoji">${c.emoji}</span></div>
        <b>${c.name}</b>
      </button>`).join('')}
    </div>`;
    $$('[data-bp]').forEach(b => b.onclick = () => {
      if (GAME.busy) return; GAME.busy = true; setCtx(null);
      $$('[data-bp]').forEach(x => x.disabled = true);
      if (b.dataset.bp === tgt.id) strikeSuccess(b, 'Құрылғыны анықтау');
      else {
        const picked = DEVICES.find(x => x.id === b.dataset.bp);
        strikeFail(`Босс: ${tgt.name}`, `${picked.name} — ${picked.summary}`, tgt.name, 'Құрылғыны анықтау');
      }
    });
  } else if (modeType === 1) {
    // 2. ЖАЛҒАН/ШЫН ҚАЛҚАН БҰЗУШЫ (Lie Detector Strike!)
    const d = pick(DEVICES);
    const isTrue = Math.random() < 0.55;
    const other = pick(DEVICES.filter(x => x.id !== d.id));
    const stmt = isTrue ? `${d.name} (${d.port}) — ${d.summary}` : `${d.name} негізінен «${other.summary}» қызметін атқарады`;
    $('#bPhase').textContent = `${ph}-ФАЗА · ДЕТЕКТОР СОҚҚЫСЫ`;
    $('#bQBox').innerHTML = `<div style="display:flex;gap:12px;align-items:center"><img src="${d.photo}" alt="" style="width:76px;height:54px;object-fit:cover;border-radius:10px"><h3>${stmt}</h3></div>`;
    setCtx({ ans: isTrue ? 'ШЫН ✅' : 'ЖАЛҒАН ❌', hint: d.summary, steps: `<p>${d.summary}</p>` });
    $('#bOpts').innerHTML = `
      <button class="btn good lg ${teachActive() && isTrue ? 'teach-mark' : ''}" data-bl="true">✅ ШЫНДЫҚ — АТУ!</button>
      <button class="btn bad lg ${teachActive() && !isTrue ? 'teach-mark' : ''}" data-bl="false">❌ ЖАЛҒАН — БҰЗУ!</button>
    `;
    $$('[data-bl]').forEach(b => b.onclick = () => {
      if (GAME.busy) return; GAME.busy = true; setCtx(null);
      $$('[data-bl]').forEach(x => x.disabled = true);
      const ok = (b.dataset.bl === 'true') === isTrue;
      if (ok) strikeSuccess(b, 'Салыстыру және логика');
      else strikeFail('Босс: Шын/Жалған', `Шындығында: ${d.name} — ${d.summary}`, isTrue ? 'ШЫН' : 'ЖАЛҒАН', 'Салыстыру және логика');
    });
  } else {
    // 3. КАБЕЛЬ ҚИЮ ҚАРСЫ ШАБУЫЛЫ (Wire Cut Strike!)
    const tgt = pick(DEVICES);
    const others = shuffle(DEVICES.filter(x => x.id !== tgt.id)).slice(0, 2);
    const wires = shuffle([{ d: tgt, ok: true, c: '#0284c7' }, { d: others[0], ok: false, c: '#f43f5e' }, { d: others[1], ok: false, c: '#f59e0b' }]);
    $('#bPhase').textContent = `${ph}-ФАЗА · ЭНЕРГИЯ СЫМЫН ҚИЮ`;
    $('#bQBox').innerHTML = `<h3>Босстың <b>${tgt.port}</b> портына жалғанған сәйкес құрылғы сымын қи!</h3>`;
    setCtx({ ans: `${tgt.emoji} ${tgt.name}`, hint: tgt.summary, steps: `<p>${tgt.name} → ${tgt.port}</p>` });
    $('#bOpts').innerHTML = `<div class="trap-wires" style="grid-column:1/-1">
      ${wires.map((w, i) => `<button class="trap-wire-btn ${teachActive() && w.ok ? 'teach-mark' : ''}" data-bw="${i}" style="--wc:${w.c}">
        <span>✂️</span><span class="trap-wire-line"></span><span>${w.d.emoji} ${w.d.name}</span>
      </button>`).join('')}
    </div>`;
    $$('[data-bw]').forEach(b => b.onclick = () => {
      if (GAME.busy) return; GAME.busy = true; setCtx(null);
      $$('[data-bw]').forEach(x => x.disabled = true);
      const w = wires[+b.dataset.bw];
      if (w.ok) strikeSuccess(b, 'Графика, желі және порттар');
      else strikeFail(`Сым: ${tgt.port}`, `${w.d.name} (${w.d.port}) емес, дұрысы — ${tgt.name}!`, tgt.name, 'Графика, желі және порттар');
    });
  }
}

/* ==================== 5. РЕНТГЕН-МИКРОСКОП (INTERACTIVE X-RAY SPOTLIGHT) ==================== */
MODE_RUNNERS.xray_scan = () => {
  GAME.list = shuffle(DEVICES).slice(0, 7);
  GAME.idx = 0;
  renderXrayRound();
};

function renderXrayRound() {
  const d = GAME.list[GAME.idx];
  const others = shuffle(DEVICES.filter(x => x.id !== d.id)).slice(0, 3);
  const opts = shuffle([{ v: `${d.emoji} ${d.name}`, ok: true }, ...others.map(o => ({ v: `${o.emoji} ${o.name}`, ok: false, why: `Бұл ${o.name} емес — ${d.name} фотосы: ${d.summary}` }))]);
  let spotR = 68;
  GAME.locked = false;

  setPStats(chip('🔍', `${GAME.idx + 1}/7`) + chip('✅', GAME.correct) + chip('❌', GAME.wrong));
  setCtx({ ans: `${d.emoji} ${d.name}`, hint: d.summary, steps: `<p>${d.summary}</p>` });

  $('#playBody').innerHTML = `
    <div class="q-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <span class="pill">🔍 Рентген-Микроскоп · ${GAME.idx + 1}/7</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn sm ghost" data-xvis="none">🟢 Таза</button>
          <button class="btn sm ghost" data-xvis="sepia(1) hue-rotate(-30deg) saturate(3)">🔥 Термо</button>
          <button class="btn sm ghost" data-xvis="invert(0.85) hue-rotate(170deg) contrast(1.4)">🔵 Неон-Рентген</button>
          <button class="btn sm ghost" id="widenSpot">✨ Сәулені кеңейту</button>
        </div>
      </div>
      <h3 style="margin-top:6px">Фотоның үстінен тінтуір/саусақты жүргізіп, құрылғыны анықта!</h3>
      <div class="xray-lens-box" id="xrBox">
        <img src="${d.photo}" alt="" class="xr-dark">
        <img src="${d.photo}" alt="Құрылғы" id="xrReveal" class="xr-light" style="clip-path:circle(${spotR}px at 50% 50%)">
      </div>
    </div>
    <div class="opts-grid" id="xrOpts">
      ${opts.map((o, i) => `<button class="opt-btn ${teachActive() && o.ok ? 'teach-mark' : ''}" data-xi="${i}"><span class="opt-k">${'ABCD'[i]}</span><span>${esc(o.v)}</span></button>`).join('')}
    </div>
    <div id="xrFb"></div>
  `;

  const box = $('#xrBox'), rev = $('#xrReveal');
  $$('[data-xvis]').forEach(b => b.onclick = () => { rev.style.filter = b.dataset.xvis; sfx.click(); });
  const moveLens = e => {
    if (GAME.locked) return;
    const r = box.getBoundingClientRect();
    const x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
    const y = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
    rev.style.clipPath = `circle(${spotR}px at ${x}% ${y}%)`;
  };
  box.onpointermove = moveLens;
  box.onpointerdown = moveLens;
  $('#widenSpot').onclick = () => { spotR += 35; rev.style.clipPath = `circle(${spotR}px at 50% 50%)`; sfx.click(); };

  $$('#xrOpts .opt-btn').forEach(b => b.onclick = () => {
    if (GAME.locked) return;
    GAME.locked = true; setCtx(null);
    rev.style.clipPath = 'circle(100% at 50% 50%)';
    const o = opts[+b.dataset.xi];
    $$('#xrOpts .opt-btn').forEach((x, idx) => { x.disabled = true; if (opts[idx].ok) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
    if (o.ok) {
      onGood(b, 'Құрылғыны анықтау');
      $('#xrFb').innerHTML = `<div class="fb-box ok"><b>✅ Дәл таптың!</b> ${d.summary} <button class="btn sm" id="xrNext">${GAME.idx < 6 ? 'Келесі ➜' : 'Нәтиже 🏁'}</button></div>`;
    } else {
      onBad(b, `Рентген: ${d.name}`, o.why, d.name, 'Құрылғыны анықтау');
      $('#xrFb').innerHTML = `<div class="fb-box bad"><b>❌ Қате</b> ${o.why} <button class="btn sm" id="xrNext">${GAME.idx < 6 ? 'Келесі ➜' : 'Нәтиже 🏁'}</button></div>`;
    }
    $('#xrNext').onclick = () => {
      if (GAME.idx < 6) { GAME.idx++; renderXrayRound(); }
      else {
        const stars = GAME.wrong <= 1 ? 3 : GAME.wrong <= 2 ? 2 : 1;
        if (stars === 3) award('scanner3');
        endMode({ stars, score: `${GAME.correct}/7`, label: 'Анықталды' });
      }
    };
  });
}

/* ==================== 6. 3D ЭЛЕКТР ТІЗБЕГІ (FLOWING CURRENT WIRES) ==================== */
MODE_RUNNERS.circuit = () => {
  const chosen = shuffle(DEVICES.filter(d => ['cpu', 'ram', 'gpu', 'ssd', 'monitor', 'router', 'keyboard', 'printer'].includes(d.id))).slice(0, 5);
  Object.assign(GAME, { pairs: chosen, rightCol: shuffle(chosen), linked: [], selLeft: null });
  renderCircuit();
};

function renderCircuit() {
  const n = GAME.pairs.length;
  setPStats(chip('🔌', `${GAME.linked.length}/${n}`) + chip('✅', GAME.correct) + chip('❌', GAME.wrong));
  const next = GAME.pairs.find(p => !GAME.linked.includes(p.id));
  if (next) setCtx({ ans: `${next.name} ↔ ${next.port}`, hint: next.hotspotHint, steps: `<p>${next.name} → ${next.port}</p>` });

  $('#playBody').innerHTML = `
    <div class="q-panel">
      <span class="pill">🔌 3D Электр Тізбегі</span>
      <h3 style="margin-top:6px">Құрылғыны өз портына қос — кабель бойымен жанды ток импульсі жүгіреді!</h3>
    </div>
    <div class="wires-wrap" id="wiresWrap">
      <svg class="wires-svg" id="wiresSvg"></svg>
      <div class="wire-col">
        ${GAME.pairs.map(d => {
          const done = GAME.linked.includes(d.id);
          return `<button class="wire-item ${GAME.selLeft === d.id ? 'sel' : ''} ${done ? 'done' : ''}" data-wl="${d.id}" ${done ? 'disabled' : ''}>
            <img src="${d.photo}" alt=""><span>${d.emoji} ${d.name}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="wire-col">
        ${GAME.rightCol.map(d => {
          const done = GAME.linked.includes(d.id);
          const hintMark = teachActive() && GAME.selLeft === d.id ? 'teach-mark' : '';
          return `<button class="wire-item ${done ? 'done' : ''} ${hintMark}" data-wr="${d.id}" ${done ? 'disabled' : ''}>
            <span>⚡ ${d.port}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
    <div id="wiresFb"></div>
  `;

  drawFlowingWires();
  $$('[data-wl]').forEach(b => b.onclick = () => { sfx.click(); GAME.selLeft = b.dataset.wl; renderCircuit(); });
  $$('[data-wr]').forEach(b => b.onclick = () => {
    if (!GAME.selLeft) { toast('👈', 'Алдымен сол жақтан құрылғыны таңда!'); return; }
    const rightId = b.dataset.wr;
    if (GAME.selLeft === rightId) {
      GAME.linked.push(rightId); GAME.selLeft = null; sfx.slot();
      onGood(b, 'Графика, желі және порттар');
      if (GAME.linked.length === n) {
        const stars = GAME.wrong === 0 ? 3 : GAME.wrong <= 2 ? 2 : 1;
        if (stars === 3) award('wires3');
        renderCircuit();
        return gTimer(() => endMode({ stars, score: `${n}/${n} тізбек`, label: 'Ток қосылды' }), 700);
      }
      renderCircuit();
    } else {
      const lDev = DEVICES.find(x => x.id === GAME.selLeft), rDev = DEVICES.find(x => x.id === rightId);
      const why = `<b>${rDev.port}</b> «${lDev.name}» үшін емес (${lDev.port} керек).`;
      onBad(b, `${lDev.name} ↔ ${rDev.port}`, why, lDev.port, 'Графика, желі және порттар');
      $('#wiresFb').innerHTML = `<div class="fb-box bad"><b>⚡ Қысқа тұйықталу!</b> ${why}</div>`;
    }
  });
}

function drawFlowingWires() {
  const wrap = $('#wiresWrap'), svg = $('#wiresSvg');
  if (!wrap || !svg) return;
  const wr = wrap.getBoundingClientRect();
  let html = '';
  GAME.linked.forEach((id, k) => {
    const lEl = $(`[data-wl="${id}"]`, wrap), rEl = $(`[data-wr="${id}"]`, wrap);
    if (!lEl || !rEl) return;
    const lr = lEl.getBoundingClientRect(), rr = rEl.getBoundingClientRect();
    const x1 = lr.right - wr.left, y1 = lr.top + lr.height / 2 - wr.top;
    const x2 = rr.left - wr.left, y2 = rr.top + rr.height / 2 - wr.top;
    const col = ['#10b981', '#06b6d4', '#f59e0b', '#8b5cf6', '#ec4899'][k % 5];
    const dPath = `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
    html += `<path d="${dPath}" fill="none" stroke="${col}" stroke-width="5" opacity="0.45"/>`;
    html += `<path d="${dPath}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="10 14" class="wire-pulse"/>`;
  });
  svg.innerHTML = html;
}

/* ==================== 7. ТУРБО-КОНВЕЙЕР (ANIMATED BELT + FEVER) ==================== */
MODE_RUNNERS.conveyor = () => {
  Object.assign(GAME, { items: shuffle(DEVICES.filter(d => ['енгізу', 'шығару', 'өңдеу', 'жады'].includes(d.cat))).slice(0, 10), idx: 0, fever: 0, pos: 0 });
  renderConveyor();
};

function renderConveyor() {
  if (!GAME || GAME.ended) return;
  const d = GAME.items[GAME.idx];
  const bins = [
    { k: 'енгізу', ic: '⌨️', n: 'Енгізу' },
    { k: 'шығару', ic: '🖥️', n: 'Шығару' },
    { k: 'өңдеу', ic: '🧠', n: 'Өңдеу' },
    { k: 'жады', ic: '💾', n: 'Жады' }
  ];
  GAME.pos = 4;
  GAME.locked = false;
  setPStats(chip('📦', `${GAME.idx + 1}/10`) + chip('✅', GAME.correct) + chip('🔥', `FEVER ×${GAME.fever}`));
  setCtx({ ans: `${d.name} → ${bins.find(b => b.k === d.cat).n}`, hint: d.summary, steps: `<p>${d.summary}</p>` });

  $('#playBody').innerHTML = `
    <div class="q-panel">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="pill">🏭 Турбо-Конвейер</span>
        ${GAME.fever >= 3 ? '<span class="pill gold">🌈 FEVER РЕЖИМІ!</span>' : ''}
      </div>
      <h3 style="margin-top:6px">Жәшік преске жетпей тұрып дұрыс себетке сал!</h3>
    </div>
    <div class="conveyor-track" style="justify-content:flex-start;padding:0 18px">
      <div class="parcel-card" id="convParcel" style="left:4%;transition:left 0.12s linear">
        <img src="${d.photo}" alt="">
        <div><b>${d.emoji} ${d.name}</b><br><small class="muted">${d.en}</small></div>
      </div>
      <div class="conv-crusher">💥 ПРЕСС</div>
    </div>
    <div class="bins-grid">
      ${bins.map(b => `<button class="bin-btn ${teachActive() && b.k === d.cat ? 'teach-mark' : ''}" data-bin="${b.k}">
        <span style="font-size:1.8rem">${b.ic}</span><span>${b.n}</span>
      </button>`).join('')}
    </div>
    <div id="convFb"></div>
  `;

  const beltIv = setInterval(() => {
    if (GAME.ended || GAME.locked || GAME.paused) return;
    GAME.pos += 1.8;
    const p = $('#convParcel'); if (p) p.style.left = Math.min(72, GAME.pos) + '%';
    if (GAME.pos >= 72) {
      clearInterval(beltIv);
      handleConveyorPick(null, d, bins);
    }
  }, 150);
  GAME.timers.push(beltIv);

  $$('[data-bin]').forEach(b => b.onclick = () => {
    clearInterval(beltIv);
    handleConveyorPick(b.dataset.bin, d, bins, b);
  });
}

function handleConveyorPick(k, d, bins, btnEl) {
  if (GAME.locked) return;
  GAME.locked = true;
  $$('[data-bin]').forEach(x => x.disabled = true);
  if (k === d.cat) {
    GAME.fever++;
    onGood(btnEl, 'Құрылғылар жіктелуі');
    if (GAME.fever >= 3) confettiRain();
    $('#convFb').innerHTML = `<div class="fb-box ok"><b>✅ Дәл түсті!</b> ${d.name} → ${bins.find(x => x.k === d.cat).n}</div>`;
  } else {
    GAME.fever = 0;
    const why = k ? `<b>${d.name}</b> «${bins.find(x => x.k === k).n}» емес — ${d.summary}` : `Уақыт бітті! ${d.name} преске түсті.`;
    onBad(btnEl || $('#convParcel'), d.name, why, bins.find(x => x.k === d.cat).n, 'Құрылғылар жіктелуі');
    $('#convFb').innerHTML = `<div class="fb-box bad"><b>💥 Қате!</b> ${why}</div>`;
  }
  gTimer(() => {
    if (GAME.idx + 1 < GAME.items.length) { GAME.idx++; renderConveyor(); }
    else {
      const stars = GAME.wrong <= 1 ? 3 : GAME.wrong <= 3 ? 2 : 1;
      if (stars === 3) award('sorter3');
      endMode({ stars, score: `${GAME.correct}/10`, label: 'Сұрыпталды' });
    }
  }, 850);
}

/* ==================== 8. ГОЛОГРАММА 3D ЖАДЫ ==================== */
MODE_RUNNERS.holomem = () => {
  const chosen = shuffle(DEVICES).slice(0, 6);
  const cards = [];
  chosen.forEach(d => { cards.push({ id: d.id, kind: 'photo', d }); cards.push({ id: d.id, kind: 'text', d }); });
  Object.assign(GAME, { cards: shuffle(cards), open: [], moves: 0, found: 0, busy: false });
  renderHoloMem();
};

function renderHoloMem() {
  setPStats(chip('🔁', `${GAME.moves} жүріс`) + chip('🃏', `${GAME.found}/6`));
  setCtx({ ans: 'Бірдей құрылғының фотосы мен сипаттамасын жұпта', hint: 'Әр картада фото немесе техникалық порт жасырылған.', steps: '<p>Ашылған голограммаларды есте сақта!</p>' });

  $('#playBody').innerHTML = `
    <div class="q-panel"><span class="pill violet">🃏 Голограмма 3D Жады</span><h3 style="margin-top:6px">Фото мен оның техникалық сипаттамасын жұпта!</h3></div>
    <div class="mem-grid">
      ${GAME.cards.map((c, i) => `
        <button class="mem-card holo ${c.done ? 'done' : GAME.open.includes(i) ? 'open' : ''}" data-mi="${i}">
          <div class="mem-inner">
            <div class="mem-f">${teachActive() ? esc(c.d.name.split(' ')[0]) : '💠 3D'}</div>
            <div class="mem-b">
              ${c.kind === 'photo' ? `<img src="${c.d.photo}" alt=""><small>${c.d.emoji} ${c.d.name}</small>` : `<span>${c.d.emoji} <b>${c.d.name}</b><br><small class="muted">${c.d.port}</small></span>`}
            </div>
          </div>
        </button>`).join('')}
    </div>
  `;

  $$('[data-mi]').forEach(b => b.onclick = () => {
    const i = +b.dataset.mi, c = GAME.cards[i];
    if (GAME.busy || c.done || GAME.open.includes(i)) return;
    GAME.open.push(i); b.classList.add('open'); sfx.flip();
    if (GAME.open.length < 2) return;
    GAME.moves++; GAME.busy = true;
    const [a, bCard] = GAME.open.map(k => GAME.cards[k]);
    if (a.id === bCard.id) {
      gTimer(() => {
        GAME.open.forEach(k => GAME.cards[k].done = true);
        GAME.found++; GAME.open = []; GAME.busy = false;
        onGood(b, 'Құрылғыны анықтау');
        renderHoloMem();
        if (GAME.found === 6) {
          const stars = GAME.moves <= 10 ? 3 : GAME.moves <= 14 ? 2 : 1;
          if (GAME.moves <= 10) award('memory10');
          endMode({ stars, score: `${GAME.moves} жүріс`, label: 'Жүріс саны' });
        }
      }, 420);
    } else {
      gTimer(() => { GAME.open = []; GAME.busy = false; GAME.wrong++; renderHoloMem(); }, 900);
    }
  });
}

/* ==================== НӘТИЖЕ ЖӘНЕ 80% ОҚУ МАҚСАТЫ ==================== */
function endMode(res) {
  if (!GAME || GAME.done) return;
  GAME.done = true; stopGame(); setCtx(null);

  const m = GAME.m;
  const total = GAME.correct + GAME.wrong;
  const acc = total ? Math.round(GAME.correct / total * 100) : 0;
  let xp = Math.round((m.xp * (res.stars ? 0.5 + 0.25 * res.stars : 0.25) + GAME.correct * 5) * xpMultiplier() * EXP_BONUS_XP);
  let coins = Math.round((GAME.correct * 10 + res.stars * 25) * coinMultiplier());

  if (P.boost.xp2) { xp *= 2; delete P.boost.xp2; }
  if (P.boost.coin2) { coins *= 2; delete P.boost.coin2; }

  P.coins += coins; P.energy = Math.min(25, (P.energy || 0) + 2 + res.stars);
  addXP(xp); P.stats.games = (P.stats.games || 0) + 1;
  if (res.stars > (P.stars[m.id] || 0)) P.stars[m.id] = res.stars;
  if (res.stars >= 1) { P.certs[m.id] = { stars: res.stars, date: Date.now() }; trackQuest('modeWin'); }
  if (MODES.every(x => (P.stars[x.id] || 0) >= 1)) { award('allmodes'); P.certs.grand = { stars: 3, date: Date.now() }; }
  saveP(); updateHUD();

  const sh = openModal('res', `
    <div style="text-align:center;display:grid;gap:12px">
      <h2>${res.stars ? '🎉 Миссия орындалды!' : '📚 Тағы жаттығу керек'}</h2>
      <div class="stars-row" style="font-size:2.6rem">${[1, 2, 3].map(i => i <= res.stars ? '★' : '<span class="off">★</span>').join('')}</div>
      ${res.extra ? `<p class="muted">${res.extra}</p>` : ''}
      <div class="row2">
        <div class="card" style="padding:10px"><span class="lbl">${res.label}</span><br><b>${res.score}</b></div>
        <div class="card" style="padding:10px"><span class="lbl">Дәлдік (Шек: 80%)</span><br><b style="color:${acc >= 80 ? 'var(--good)' : 'var(--bad)'}">${acc}%</b></div>
        <div class="card" style="padding:10px"><span class="lbl">Тәжірибе</span><br><b>+${xp} XP</b></div>
        <div class="card" style="padding:10px"><span class="lbl">Сыйлық</span><br><b>+${coins} 🪙 · +${2 + res.stars} 🔋</b></div>
      </div>
      <div class="fb-box ${acc >= 80 ? 'ok' : 'bad'}"><b>${acc >= 80 ? '✅ Оқу мақсатына жеттің (≥80%)!' : '📚 Дәлдік 80%-дан төмен — қателерді қарап, қайта ойна!'}</b></div>
      ${GAME.mistakes.length ? `<div style="text-align:left;max-height:170px;overflow:auto;display:grid;gap:7px">
        <span class="lbl">Қателер талдауы</span>
        ${GAME.mistakes.slice(0, 6).map(x => `<div class="fb-box bad" style="padding:8px 10px"><b>${esc(x.title)}</b><br><small>${x.why}</small><br><small><b>Дұрысы:</b> ${esc(x.right)}</small></div>`).join('')}
      </div>` : '<p style="color:var(--good);font-weight:900;margin:0">🌟 Бірде-бір қате жоқ!</p>'}
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        ${res.stars >= 1 ? '<button class="btn violet" id="resCertBtn">🎓 Мақтау қағазы</button>' : ''}
        <button class="btn" id="resAgainBtn">↻ Қайта ойнау</button>
        <button class="btn ghost" id="resBackBtn">🗺️ Картаға</button>
      </div>
    </div>
  `, { closable: false });

  if (res.stars) {
    sfx.win(); confettiRain(); fireworks(2400);
    if (res.stars === 3 && typeof showBanner3D === 'function') showBanner3D('🏆 3 ЖҰЛДЫЗДЫ ЖЕҢІС!', m.name);
  } else sfx.lose();
  const cb = $('#resCertBtn', sh); if (cb) cb.onclick = () => openCert(m.id);
  $('#resAgainBtn', sh).onclick = () => { closeModal('res'); launchMode(m.id); };
  $('#resBackBtn', sh).onclick = () => { closeModal('res'); exitArena(); };
}
