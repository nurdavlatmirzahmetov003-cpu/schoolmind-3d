'use strict';
/* =====================================================================
   АВТОРЛЫҚ ТОП-10 ЭЛЕМЕНТ ЖӘНЕ ҚЫЗМЕТТЕР
   1. Тірі PC Конструкторы (Watt/FPS/Bottleneck)
   2. Компьютер Дәрігері Клиникасы
   3. Тапсырыстар Биржасы (Фриланс PC)
   4. Промокод & Сейф Терминалы
   5. Құрылғылар Жекпе-Жегі (Top Trumps Stat Duel)
   6. Аналық Тақша Рентген-Лупасы (X-Ray Hotspots)
   7. Жылдамдық Таразысы (Live Benchmark Simulator)
   8. Сыныптық 2-Ойыншы Дуэлі (Classroom Split Duel)
   9. Дағдылар Радары & Ақылды Жаттығу
   10. Фото-Атлас & Мақтау Қағаздары орталығы
   ===================================================================== */

let ACTIVE_SERVICE = null;

function renderTop10Hub() {
  if (ACTIVE_SERVICE) return renderServiceDetail(ACTIVE_SERVICE);

  $('#mainContent').innerHTML = `
    <div class="section-head">
      <div>
        <h2>🚀 Авторлық Топ-10 Элемент & Қызмет</h2>
        <p class="muted" style="margin:2px 0 0">Оқушыларды компьютер әлеміне баулитын 10 интерактивті инженерлік сервис</p>
      </div>
      <span class="pill violet">✨ Барлығы қолжетімді</span>
    </div>
    <div class="top10-grid">
      ${TOP10_META.map((s, idx) => `
        <div class="top10-card">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <span class="top10-num">#${idx + 1}</span>
            <span style="font-size:1.8rem">${s.ic}</span>
          </div>
          <h3>${s.n}</h3>
          <p class="muted" style="margin:0;font-size:0.86rem">${s.d}</p>
          <button class="btn sm" data-svc="${s.id}" style="margin-top:auto">Ашу ➜</button>
        </div>
      `).join('')}
    </div>
  `;
  $$('[data-svc]').forEach(b => b.onclick = () => {
    sfx.click();
    const id = b.dataset.svc;
    if (id === 'atlas_link') { showTab('atlas'); return; }
    ACTIVE_SERVICE = id;
    renderTop10Hub();
  });
}

function serviceShell(title, bodyHTML) {
  $('#mainContent').innerHTML = `
    <div style="margin-bottom:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
      <button class="btn sm ghost" id="svcBack">← Топ-10 тізіміне</button>
      <h2 style="margin:0">${title}</h2>
    </div>
    ${bodyHTML}
  `;
  $('#svcBack').onclick = () => { sfx.click(); ACTIVE_SERVICE = null; renderTop10Hub(); };
}

function renderServiceDetail(id) {
  const map = {
    pc_sandbox: svcPcSandbox,
    clinic: svcClinic,
    contracts: svcContracts,
    promo: svcPromo,
    duel: svcStatDuel,
    xray: svcXrayBoard,
    bench: svcBenchmark,
    class_duel: svcClassDuel,
    radar: svcSkillRadar
  };
  if (map[id]) map[id]();
}

/* ==================== 1. ТІРІ PC КОНСТРУКТОРЫ ==================== */
let SANDBOX = { cpu: 1, ram: 1, gpu: 1, ssd: 1, psu: 1 };
function svcPcSandbox() {
  const cpus = [
    { name: 'Офис Core i3 / Ryzen 3', score: 45, watt: 65 },
    { name: 'Ойын Core i5 / Ryzen 5', score: 78, watt: 105 },
    { name: 'Флагман Core i9 / Ryzen 9', score: 98, watt: 170 }
  ];
  const rams = [
    { name: '8 ГБ DDR4', score: 45, watt: 8 },
    { name: '16 ГБ DDR4', score: 78, watt: 12 },
    { name: '32 ГБ DDR5', score: 98, watt: 16 }
  ];
  const gpus = [
    { name: 'Кіріктірілген графика', score: 25, watt: 15 },
    { name: 'GTX / RTX 3060 деңгейі', score: 76, watt: 170 },
    { name: 'RTX 4080 Флагман', score: 99, watt: 320 }
  ];
  const ssds = [
    { name: 'HDD 1 ТБ (Баяу)', score: 32, watt: 12 },
    { name: 'SATA SSD 512 ГБ', score: 72, watt: 6 },
    { name: 'NVMe Gen4 SSD 1 ТБ', score: 98, watt: 8 }
  ];
  const psus = [
    { name: '400 Вт (Базалық)', watt: 400 },
    { name: '600 Вт (Оңтайлы)', watt: 600 },
    { name: '850 Вт Gold (Қормен)', watt: 850 }
  ];

  const c = cpus[SANDBOX.cpu], r = rams[SANDBOX.ram], g = gpus[SANDBOX.gpu], s = ssds[SANDBOX.ssd], p = psus[SANDBOX.psu];
  const totalWatt = c.watt + r.watt + g.watt + s.watt + 45;
  const fps = Math.round((c.score * 0.35 + g.score * 0.5 + r.score * 0.15) * 1.45);
  const bottleneck = (g.score - c.score > 30) ? '⚠️ CPU Bottleneck: Бейнекарта өте қуатты, бірақ процессор оны толық аша алмай тұр!'
    : (totalWatt > p.watt * 0.9) ? '🔥 Қуат тапшылығы: PSU ватты жеткіліксіз! Компьютер жүктемеде өшіп қалуы мүмкін!'
    : (s.score < 40) ? '🐢 Жүйе HDD-да баяу жүктеледі — SSD қосуға кеңес береміз.'
    : '✅ Теңгерімді және қауіпсіз жинақ!';

  serviceShell('🖥️ #1 Тірі PC Конструкторы (Watt / FPS / Bottleneck)', `
    <div class="pc-chassis">
      <div class="card" style="display:grid;gap:12px">
        ${[
          { k: 'cpu', label: '🧠 Процессор', photo: 'assets/photos/cpu.jpg', arr: cpus },
          { k: 'ram', label: '⚡ Жедел жады', photo: 'assets/photos/ram.jpg', arr: rams },
          { k: 'gpu', label: '🎮 Бейнекарта', photo: 'assets/photos/gpu.jpg', arr: gpus },
          { k: 'ssd', label: '🚀 Диск', photo: 'assets/photos/ssd.jpg', arr: ssds },
          { k: 'psu', label: '🔌 Қоректендіру (PSU)', photo: 'assets/photos/psu.jpg', arr: psus }
        ].map(row => `<div style="display:grid;grid-template-columns:64px minmax(0,1fr);gap:10px;align-items:center">
          <img src="${row.photo}" alt="" style="width:64px;height:48px;object-fit:cover;border-radius:10px;border:1.5px solid var(--line)">
          <div>
            <b>${row.label}</b>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px">
              ${row.arr.map((opt, idx) => `<button class="btn sm ${SANDBOX[row.k] === idx ? '' : 'ghost'}" data-sb="${row.k}:${idx}">${opt.name}</button>`).join('')}
            </div>
          </div>
        </div>`).join('')}
      </div>

      <div class="card" style="display:grid;gap:12px">
        <h3>📊 Нақты уақыт телеметриясы</h3>
        <div><span class="lbl">Жалпы қуат тұтынуы: ${totalWatt} Вт / PSU ${p.watt} Вт</span><div class="bar"><i style="width:${clamp(totalWatt / p.watt * 100, 0, 100)}%;background:${totalWatt > p.watt * 0.9 ? 'var(--bad)' : 'var(--good)'}"></i></div></div>
        <div><span class="lbl">Ойын өнімділігі (1080p): ~${fps} FPS</span><div class="bar"><i style="width:${clamp(fps / 150 * 100, 0, 100)}%"></i></div></div>
        <div><span class="lbl">Болжамды температура: ${Math.round(42 + totalWatt * 0.08)}°C</span><div class="bar"><i style="width:${clamp(35 + totalWatt * 0.1, 0, 100)}%;background:var(--gold)"></i></div></div>
        <div class="fb-box ${bottleneck.startsWith('✅') ? 'ok' : 'bad'}"><b>${bottleneck}</b></div>
      </div>
    </div>
  `);
  $$('[data-sb]').forEach(b => b.onclick = () => {
    const [k, i] = b.dataset.sb.split(':');
    SANDBOX[k] = +i; sfx.slot(); svcPcSandbox();
  });
}

/* ==================== 2. КОМПЬЮТЕР ДӘРІГЕРІ КЛИНИКАСЫ ==================== */
let CLINIC_IDX = 0;
function svcClinic() {
  const c = CLINIC_CASES[CLINIC_IDX % CLINIC_CASES.length];
  const suspects = shuffle([
    DEVICES.find(d => d.id === c.faulty),
    ...shuffle(DEVICES.filter(d => d.id !== c.faulty)).slice(0, 3)
  ]);

  serviceShell('🩺 #2 Компьютер Дәрігері Клиникасы', `
    <div class="card" style="display:grid;gap:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap">
        <span class="pill bad">Науқас тіркелді</span>
        <span class="pill gold">Сыйақы: +${c.reward} 🪙</span>
      </div>
      <h3>${c.title}</h3>
      <p style="font-size:1.02rem;font-weight:700;margin:0">📝 Симптом: ${c.symptom}</p>
      <p class="muted" style="margin:0">Ақаулы құрылғыны анықтап, емдеу үшін басыңыз:</p>
      <div class="cards-grid">
        ${suspects.map(d => `<button class="card" style="text-align:left;display:grid;gap:8px;padding:12px;border:2px solid var(--line)" data-diag="${d.id}">
          <div class="hw-photo-wrap"><img src="${d.photo}" alt=""><span class="hw-badge-emoji">${d.emoji}</span></div>
          <b>${d.name}</b>
        </button>`).join('')}
      </div>
      <div id="clinicFb"></div>
    </div>
  `);

  $$('[data-diag]').forEach(b => b.onclick = () => {
    const picked = b.dataset.diag;
    $$('[data-diag]').forEach(x => x.disabled = true);
    if (picked === c.faulty) {
      P.coins += c.reward; addXP(45); P.stats.doctor = (P.stats.doctor || 0) + 1;
      trackQuest('doctor');
      if (P.stats.doctor >= 3) award('doctor3');
      sfx.good(); burstEl(b, { n: 45 }); saveP(); updateHUD();
      $('#clinicFb').innerHTML = `<div class="fb-box ok"><b>✅ Дәл диагноз! +${c.reward} 🪙 · +45 XP</b><p>Емдеу әдісі: ${c.fix}</p><button class="btn sm" id="nextCase">Келесі науқас ➜</button></div>`;
    } else {
      sfx.bad(); shakeEl(b);
      $('#clinicFb').innerHTML = `<div class="fb-box bad"><b>❌ Диагноз дәл емес</b><p>${c.wrongWhy}</p><button class="btn sm ghost" id="nextCase">Келесі науқас ➜</button></div>`;
    }
    $('#nextCase').onclick = () => { CLINIC_IDX++; svcClinic(); };
  });
}

/* ==================== 3. ТАПСЫРЫСТАР БИРЖАСЫ ==================== */
let CONTRACT_IDX = 0;
function svcContracts() {
  const ct = CONTRACTS[CONTRACT_IDX % CONTRACTS.length];
  const cpuOpts = [{ n: 'Эконом CPU (120 🪙)', s: 55, c: 120 }, { n: 'Орта CPU (240 🪙)', s: 80, c: 240 }, { n: 'Топ CPU (380 🪙)', s: 96, c: 380 }];
  const ramOpts = [{ n: '8 ГБ RAM (80 🪙)', s: 55, c: 80 }, { n: '16 ГБ RAM (150 🪙)', s: 85, c: 150 }];
  const gpuOpts = [{ n: 'Ішкі GPU (60 🪙)', s: 35, c: 60 }, { n: 'RTX Ойын GPU (340 🪙)', s: 95, c: 340 }];
  const netOpts = [{ n: 'NVMe SSD + Wi-Fi 6 (160 🪙)', s: 95, c: 160, net: true }, { n: 'HDD 1 ТБ (90 🪙)', s: 45, c: 90, net: false }];

  serviceShell('💼 #3 Тапсырыстар Биржасы (PC Фриланс)', `
    <div class="card" style="display:grid;gap:12px">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <h3>${ct.client}</h3>
        <span class="pill gold">Бюджет шегі: ≤ ${ct.budget} 🪙 · Сыйақы: +${ct.rewardCoins} 🪙</span>
      </div>
      <p style="font-weight:800;margin:0">${ct.brief}</p>
      <div class="row2">
        <div class="field"><label>Процессор</label><select class="inp" id="ctCpu">${cpuOpts.map((o, i) => `<option value="${i}">${o.n}</option>`).join('')}</select></div>
        <div class="field"><label>Жедел жады</label><select class="inp" id="ctRam">${ramOpts.map((o, i) => `<option value="${i}">${o.n}</option>`).join('')}</select></div>
        <div class="field"><label>Бейнекарта</label><select class="inp" id="ctGpu">${gpuOpts.map((o, i) => `<option value="${i}">${o.n}</option>`).join('')}</select></div>
        <div class="field"><label>Диск & Желі</label><select class="inp" id="ctNet">${netOpts.map((o, i) => `<option value="${i}">${o.n}</option>`).join('')}</select></div>
      </div>
      <button class="btn lg" id="ctSubmit">📦 Тапсырысты тапсыру</button>
      <div id="ctFb"></div>
    </div>
  `);

  $('#ctSubmit').onclick = () => {
    const c = cpuOpts[+$('#ctCpu').value], r = ramOpts[+$('#ctRam').value], g = gpuOpts[+$('#ctGpu').value], n = netOpts[+$('#ctNet').value];
    const cost = c.c + r.c + g.c + n.c;
    const req = ct.req;
    let err = '';
    if (cost > ct.budget) err = `Бюджеттен асып кеттің (${cost} > ${ct.budget} 🪙)!`;
    else if (req.minGpu && g.s < req.minGpu) err = 'Бейнекарта клиент талабына тым әлсіз!';
    else if (req.minCpu && c.s < req.minCpu) err = 'Процессор 4K монтажға әлсіз!';
    else if (req.minRam && r.s < req.minRam) err = 'Жедел жады (RAM) жеткіліксіз (кемінде 16 ГБ керек)!';
    else if (req.minStorage && n.s < req.minStorage) err = 'Клиентке жылдам NVMe SSD қажет!';
    else if (req.needNetwork && !n.net) err = 'Мектеп кабинетіне Wi-Fi 6 / желі жинағы қажет!';

    if (err) {
      sfx.bad();
      $('#ctFb').innerHTML = `<div class="fb-box bad"><b>❌ Тапсырыс қабылданбады:</b> ${err} (Жалпы құны: ${cost} 🪙)</div>`;
    } else {
      P.coins += ct.rewardCoins; addXP(ct.rewardXp); P.stats.contracts = (P.stats.contracts || 0) + 1;
      if (P.stats.contracts >= 2) award('contract2');
      sfx.win(); burstEl($('#ctSubmit'), { n: 50 }); saveP(); updateHUD();
      $('#ctFb').innerHTML = `<div class="fb-box ok"><b>⭐⭐⭐⭐⭐ Клиент риза! +${ct.rewardCoins} 🪙 · +${ct.rewardXp} XP</b> (Құны: ${cost} 🪙)<br><button class="btn sm" style="margin-top:8px" id="ctNext">Келесі тапсырыс ➜</button></div>`;
      $('#ctNext').onclick = () => { CONTRACT_IDX++; svcContracts(); };
    }
  };
}

/* ==================== 4. ПРОМОКОД ТЕРМИНАЛЫ ==================== */
function svcPromo() {
  serviceShell('🎰 #4 Промокод & Құпия Сейф Терминалы', `
    <div class="card" style="max-width:560px;display:grid;gap:12px">
      <p class="muted" style="margin:0">Айғақтар тақтасында немесе сабақта берілген құпия промокодтарды енгізіп, бонустар ал!</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <span class="pill">Кеңес: <code>CPU2026</code></span>
        <span class="pill"><code>RAM8GB</code></span>
        <span class="pill"><code>SSDFAST</code></span>
        <span class="pill"><code>TECHNO</code></span>
      </div>
      <div class="row2">
        <input class="inp mono" id="promoIn" placeholder="КОДТЫ ЖАЗ..." style="text-transform:uppercase">
        <button class="btn gold" id="promoBtn">🔓 Іске қосу</button>
      </div>
      <div id="promoFb"></div>
    </div>
  `);
  $('#promoBtn').onclick = () => {
    const code = $('#promoIn').value.trim().toUpperCase();
    const def = PROMO_CODES[code];
    if (!def) { sfx.bad(); $('#promoFb').innerHTML = '<div class="fb-box bad">❌ Мұндай промокод табылмады.</div>'; return; }
    if (P.promos.includes(code)) { sfx.bad(); $('#promoFb').innerHTML = '<div class="fb-box bad">⚠️ Бұл промокод бұрын қолданылған.</div>'; return; }
    P.promos.push(code);
    if (def.coins) P.coins += def.coins;
    if (def.gems) P.gems = (P.gems || 0) + def.gems;
    if (def.coupons) P.coupons = (P.coupons || 0) + def.coupons;
    if (def.xp) addXP(def.xp);
    if (def.item) addItem(def.item);
    award('promo1'); sfx.win(); fireworks(1800); saveP(); updateHUD();
    $('#promoFb').innerHTML = `<div class="fb-box ok"><b>🎉 Сәтті! ${def.desc}:</b> +${def.coins || 0} 🪙 ${def.gems ? `+${def.gems} 💎` : ''} ${def.coupons ? `+${def.coupons} 🏷️` : ''} ${def.xp ? `+${def.xp} XP` : ''}</div>`;
  };
}

/* ==================== 5. ҚҰРЫЛҒЫЛАР ЖЕКПЕ-ЖЕГІ (STAT DUEL) ==================== */
function svcStatDuel() {
  const pair = shuffle(DEVICES).slice(0, 2);
  const [me, ai] = pair;
  const stats = [
    { k: 'speed', n: '⚡ Жылдамдық' },
    { k: 'capacity', n: '📦 Сыйымдылық' },
    { k: 'value', n: '💎 Пайдалылық' }
  ];
  serviceShell('⚔️ #5 Құрылғылар Жекпе-Жегі (Top Trumps)', `
    <div class="row2">
      <div class="card" style="display:grid;gap:10px;border:2px solid var(--accent)">
        <span class="pill">Сенің картаң</span>
        <div class="hw-photo-wrap"><img src="${me.photo}" alt=""><span class="hw-badge-emoji">${me.emoji}</span></div>
        <h3>${me.name}</h3>
        <div style="display:grid;gap:6px">
          ${stats.map(s => `<button class="btn sm ghost" data-duel="${s.k}" style="justify-content:space-between"><span>${s.n}</span><b>${me[s.k]}/100</b></button>`).join('')}
        </div>
      </div>

      <div class="card" style="display:grid;gap:10px;border:2px solid var(--bad)" id="aiDuelCard">
        <span class="pill bad">Қарсылас картасы</span>
        <div class="hw-photo-wrap"><img src="${ai.photo}" alt="" id="aiDuelImg" style="filter:blur(10px)"><span class="hw-badge-emoji">${ai.emoji}</span></div>
        <h3 id="aiDuelName">??? Құпия Құрылғы</h3>
        <p class="muted" id="aiDuelMsg">Кім мықты? Өзіңнің ең күшті параметріңді таңда!</p>
      </div>
    </div>
    <div id="duelFb" style="margin-top:12px"></div>
  `);

  $$('[data-duel]').forEach(b => b.onclick = () => {
    const k = b.dataset.duel;
    $$('[data-duel]').forEach(x => x.disabled = true);
    $('#aiDuelImg').style.filter = 'blur(0px)';
    $('#aiDuelName').textContent = ai.name;
    $('#aiDuelMsg').textContent = `${stats.find(s => s.k === k).n}: ${ai[k]}/100`;
    const win = me[k] >= ai[k];
    if (win) {
      P.coins += 55; addXP(35); P.stats.duels = (P.stats.duels || 0) + 1;
      award('duel1'); trackQuest('duel'); sfx.win(); burstEl(b, { n: 45 });
      $('#duelFb').innerHTML = `<div class="fb-box ok"><b>🏆 Жеңіс!</b> ${me[k]} ≥ ${ai[k]}! +55 🪙 · +35 XP <button class="btn sm" id="reDuel">Тағы ойнау</button></div>`;
    } else {
      sfx.bad();
      $('#duelFb').innerHTML = `<div class="fb-box bad"><b>😅 Қарсылас басым түсті:</b> ${me[k]} &lt; ${ai[k]}. <button class="btn sm" id="reDuel">Қайта бастау</button></div>`;
    }
    saveP(); updateHUD();
    $('#reDuel').onclick = svcStatDuel;
  });
}

/* ==================== 6. АНАЛЫҚ ТАҚША РЕНТГЕН-ЛУПАСЫ ==================== */
function svcXrayBoard() {
  serviceShell('🔬 #6 Аналық Тақша Рентген-Лупасы (Нақты Фото Инспекторы)', `
    <div class="card" style="display:grid;gap:12px">
      <p class="muted" style="margin:0">Шынайы <b>ASUS ROG STRIX</b> аналық тақшасындағы 6 нүктені басып, әр торапты зертте (${P.xraySeen.length}/6):</p>
      <div class="xray-board">
        <img src="${PC_INTERIOR_PHOTO}" alt="Аналық тақша">
        ${XRAY_PINS.map(p => `<button class="hotspot-pin" data-pin="${p.id}" style="left:${p.x}%;top:${p.y}%;background:${P.xraySeen.includes(p.id) ? 'var(--good)' : 'var(--accent)'}">${p.label}</button>`).join('')}
      </div>
      <div id="xrayInfo" class="fb-box ok" hidden></div>
    </div>
  `);
  $$('[data-pin]').forEach(b => b.onclick = () => {
    const pin = XRAY_PINS.find(x => x.id === b.dataset.pin);
    if (!P.xraySeen.includes(pin.id)) {
      P.xraySeen.push(pin.id); P.coins += 15;
      if (P.xraySeen.length >= 6) award('xray5');
      saveP(); updateHUD();
    }
    sfx.click(); b.style.background = 'var(--good)';
    const dev = DEVICES.find(d => d.id === pin.dev);
    const info = $('#xrayInfo'); info.hidden = false;
    info.innerHTML = `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
      <img src="${dev.photo}" alt="" style="width:90px;height:66px;object-fit:cover;border-radius:10px">
      <div style="flex:1"><b>${pin.title}</b><p style="margin:4px 0 0">${pin.text}</p></div>
    </div>`;
  });
}

/* ==================== 7. ЖЫЛДАМДЫҚ ТАРАЗЫСЫ (BENCHMARK) ==================== */
function svcBenchmark() {
  serviceShell('⚖️ #7 Жылдамдық Таразысы (HDD vs SATA SSD vs NVMe SSD)', `
    <div class="card" style="display:grid;gap:14px">
      <p class="muted" style="margin:0">4 ГБ ойын картасы мен Операциялық Жүйенің жүктелу жылдамдығын тірі жарыста көр!</p>
      <div style="display:grid;gap:10px">
        <div><b>💿 Қатқыл диск (HDD · ~120 МБ/с)</b><div class="bar"><i id="bHdd" style="width:0%;background:var(--bad);transition:width 0.1s linear"></i></div><small id="tHdd" class="mono">0%</small></div>
        <div><b>💾 SATA SSD (~550 МБ/с)</b><div class="bar"><i id="bSata" style="width:0%;background:var(--gold);transition:width 0.1s linear"></i></div><small id="tSata" class="mono">0%</small></div>
        <div><b>🚀 NVMe M.2 SSD (~7000 МБ/с)</b><div class="bar"><i id="bNvme" style="width:0%;background:var(--good);transition:width 0.1s linear"></i></div><small id="tNvme" class="mono">0%</small></div>
      </div>
      <button class="btn lg" id="runBench">▶ Жылдамдық тестін бастау</button>
    </div>
  `);
  $('#runBench').onclick = () => {
    $('#runBench').disabled = true; sfx.unlock();
    let p1 = 0, p2 = 0, p3 = 0;
    const iv = setInterval(() => {
      p1 = Math.min(100, p1 + 1.2); p2 = Math.min(100, p2 + 4.5); p3 = Math.min(100, p3 + 16);
      if ($('#bHdd')) {
        $('#bHdd').style.width = p1 + '%'; $('#tHdd').textContent = Math.round(p1) + (p1 >= 100 ? '% — 42 сек (Баяу)' : '%');
        $('#bSata').style.width = p2 + '%'; $('#tSata').textContent = Math.round(p2) + (p2 >= 100 ? '% — 9 сек' : '%');
        $('#bNvme').style.width = p3 + '%'; $('#tNvme').textContent = Math.round(p3) + (p3 >= 100 ? '% — 1.8 сек (Ең жылдам!)' : '%');
      } else { clearInterval(iv); return; }
      if (p1 >= 100) { clearInterval(iv); sfx.win(); if ($('#runBench')) $('#runBench').disabled = false; }
    }, 60);
  };
}

/* ==================== 8. СЫНЫПТЫҚ 2-ОЙЫНШЫ ДУЭЛІ ==================== */
function svcClassDuel() {
  let s1 = 0, s2 = 0, round = 0;
  function nextDuelQ() {
    if (round >= 5) {
      serviceShell('👥 #8 Сыныптық 2-Ойыншы Дуэлі', `
        <div class="card" style="text-align:center">
          <h2>🏆 ${s1 > s2 ? '1-ОЙЫНШЫ ЖЕҢДІ!' : s2 > s1 ? '2-ОЙЫНШЫ ЖЕҢДІ!' : 'ТЕҢ ОЙЫН!'}</h2>
          <p style="font-size:1.3rem;font-weight:900">${s1} : ${s2}</p>
          <button class="btn" id="reCd">Қайта ойнау</button>
        </div>`);
      sfx.win(); fireworks(1500);
      $('#reCd').onclick = svcClassDuel;
      return;
    }
    const q = genHardwareQ(2);
    serviceShell(`👥 #8 Сыныптық 2-Ойыншы Дуэлі (${round + 1}/5)`, `
      <div style="display:flex;justify-content:space-between;margin-bottom:10px">
        <span class="pill">🔵 1-Ойыншы: ${s1}</span>
        <span class="pill bad">🔴 2-Ойыншы: ${s2}</span>
      </div>
      <div class="q-panel"><h3>${q.html}</h3></div>
      <div class="row2" style="margin-top:12px">
        <div class="card"><b>🔵 1-Ойыншы</b><div style="display:grid;gap:6px;margin-top:8px">
          ${q.opts.map((o, i) => `<button class="btn sm ghost" data-cd="1:${i}">${esc(o.v)}</button>`).join('')}
        </div></div>
        <div class="card"><b>🔴 2-Ойыншы</b><div style="display:grid;gap:6px;margin-top:8px">
          ${q.opts.map((o, i) => `<button class="btn sm ghost" data-cd="2:${i}">${esc(o.v)}</button>`).join('')}
        </div></div>
      </div>
    `);
    let answered = false;
    $$('[data-cd]').forEach(b => b.onclick = () => {
      if (answered) return; answered = true;
      const [pl, idx] = b.dataset.cd.split(':').map(Number);
      const ok = q.opts[idx].ok;
      if (ok) { if (pl === 1) s1++; else s2++; sfx.good(); toast('⚡', `${pl}-Ойыншы +1 ұпай!`); }
      else { if (pl === 1) s2++; else s1++; sfx.bad(); toast('❌', 'Қате! Қарсыласқа +1 ұпай'); }
      round++;
      setTimeout(nextDuelQ, 700);
    });
  }
  nextDuelQ();
}

/* ==================== 9. ДАҒДЫЛАР РАДАРЫ & АҚЫЛДЫ ЖАТТЫҒУ ==================== */
function svcSkillRadar() {
  const keys = Object.keys(P.skills);
  const vals = keys.map(k => {
    const [ok, tot] = P.skills[k];
    return tot ? Math.round(ok / tot * 100) : 35;
  });
  const cx = 150, cy = 150, rMax = 105;
  const pts = vals.map((v, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / keys.length;
    const r = (v / 100) * rMax;
    return `${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`;
  }).join(' ');
  const weakestIdx = vals.indexOf(Math.min(...vals));

  serviceShell('📊 #9 Дағдылар Радары & Ақылды Жаттығу', `
    <div class="row2" style="align-items:center">
      <div class="card" style="display:grid;justify-items:center">
        <svg viewBox="0 0 300 300" style="width:100%;max-width:300px">
          ${[25, 50, 75, 100].map(p => `<circle cx="150" cy="150" r="${p * 1.05}" fill="none" stroke="#cbd5e1" stroke-dasharray="3 3"/>`).join('')}
          ${keys.map((k, i) => {
            const ang = -Math.PI / 2 + (i * Math.PI * 2) / keys.length;
            return `<line x1="150" y1="150" x2="${150 + Math.cos(ang) * 105}" y2="${150 + Math.sin(ang) * 105}" stroke="#cbd5e1"/>`;
          }).join('')}
          <polygon points="${pts}" fill="rgba(2,132,199,0.28)" stroke="#0284c7" stroke-width="3"/>
        </svg>
      </div>
      <div class="card" style="display:grid;gap:8px">
        <h3>6 Бағыт бойынша деңгейің:</h3>
        ${keys.map((k, i) => `<div><div style="display:flex;justify-content:space-between;font-size:0.84rem"><b>${k}</b><span>${vals[i]}%</span></div><div class="bar"><i style="width:${vals[i]}%"></i></div></div>`).join('')}
        <div class="fb-box ok" style="margin-top:6px">
          <b>🎯 Ұсыныс:</b> Ең әлсіз бағыт — «${keys[weakestIdx]}». Рентген-Микроскоп немесе Кибер-Тасжол 3D ойнап деңгейіңді көтер!
        </div>
      </div>
    </div>
  `);
}
