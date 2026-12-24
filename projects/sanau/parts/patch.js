const fs = require('fs');
const path = require('path');
const dir = __dirname;
let miss = 0;
function patch(file, pairs){
  const fp = path.join(dir, file);
  let s = fs.readFileSync(fp, 'utf8');
  for(const [a, b, all] of pairs){
    if(!s.includes(a)){ console.log('MISSING in', file, ':', a.slice(0, 90)); miss++; continue; }
    s = all ? s.split(a).join(b) : s.replace(a, () => b);
  }
  fs.writeFileSync(fp, s);
}
const OPT_OLD = "`<button class=\"opt\" data-i=\"${i}\"><span class=\"L\">${'ABCD'[i]}</span><span>${optLabel(o,q)}</span></button>`";
const OPT_NEW = "`<button class=\"opt ${teachOn() && o.ok ? 'teach' : ''}\" data-i=\"${i}\"><span class=\"L\">${'ABCD'[i]}</span><span>${optLabel(o,q)}</span></button>`";

/* ---------- b_core ---------- */
patch('b_core.html', [
  ['<span class="stat" title="Жұлдыздар">⭐ <b id="hudStars">0</b>/21</span>',
   '<span class="stat" title="Жұлдыздар">⭐ <b id="hudStars">0</b>/21</span>\n      <span class="stat" title="Текше жүрісі">🎲 <b id="hudRolls">0</b></span>'],
  ['<button class="ibtn" id="btnSound"',
   '<button class="ibtn" id="bagBtn" title="Рюкзак">🎒 <b id="bagN">0</b></button>\n      <button class="ibtn teachBtn" hidden>👁 Жауаптар</button>\n      <button class="ibtn" id="btnSound"'],
  ['<button class="tab" data-v="map">🗺️ Карта</button>',
   '<button class="tab" data-v="map">🗺️ Карта</button>\n    <button class="tab" data-v="shop">🛒 Дүкен</button>\n    <button class="tab" data-v="bag">🎒 Рюкзак</button>'],
  ["  {id:'daily3', ic:'📜', n:'Күн батыры', d:'3 күнделікті квест орындау'}\n];",
   `  {id:'daily3', ic:'📜', n:'Күн батыры', d:'3 күнделікті квест орындау'},
  {id:'shop1', ic:'🛒', n:'Алғашқы сауда', d:'Дүкеннен бірінші зат сатып алу'},
  {id:'island1', ic:'🏝️', n:'Арал иесі', d:'Бірінші аралды сатып алу'},
  {id:'monopoly', ic:'🎩', n:'Монополист', d:'Бір түстегі екі аралға ие болу'},
  {id:'hotel', ic:'🏨', n:'Қонақүй иесі', d:'Аралға қонақүй салу'},
  {id:'sapper', ic:'💣', n:'Сапер', d:'3 бомбаны залалсыздандыру'},
  {id:'chest10', ic:'🧰', n:'Қазына аңшысы', d:'10 сандық ашу'},
  {id:'laps5', ic:'🔄', n:'Айналым шебері', d:'Картаны 5 рет айналу'},
  {id:'world3', ic:'🌌', n:'Галактика саяхатшысы', d:'3-деңгей әлемін ашу'},
  {id:'toys6', ic:'🧸', n:'Коллекционер', d:'6 ойыншық жинау'},
  {id:'toys12', ic:'🐉', n:'Ұлы коллекционер', d:'Барлық 12 ойыншықты жинау'},
  {id:'detective', ic:'🕵️', n:'Детектив', d:'8 айғақты жинап, ГЛИТЧ ісін жабу'},
  {id:'rich', ic:'💰', n:'Бит-бай', d:'1000 бит-тиын жинау'}
];`],
  ["  {id:'lock', t:'Сейфтің 3 құлпын аш', ev:'lock', n:3, xp:70, coins:45}\n];",
   `  {id:'lock', t:'Сейфтің 3 құлпын аш', ev:'lock', n:3, xp:70, coins:45},
  {id:'roll', t:'Картада 5 рет текше лақтыр', ev:'roll', n:5, xp:50, coins:40},
  {id:'chest', t:'2 сандық аш', ev:'chest', n:2, xp:50, coins:50},
  {id:'buy', t:'Дүкеннен бір зат сатып ал', ev:'buy', n:1, xp:40, coins:30},
  {id:'isl', t:'Аралды тазарт немесе сатып ал', ev:'island', n:1, xp:60, coins:40}
];`],
  ['streak:0, demo:false, gold:false, created:Date.now()}, o);',
   'streak:0, demo:false, gold:false, created:Date.now(),\n    rolls:6, board:{w:1, worlds:{}, laps:0, seen:{}}, inv:{}, cap:20, toys:[], accs:[], acc:null, ev:[], coupons:0, boost:{}, caseClosed:false}, o);'],
  ["const extraTime = () => P.robot === 'turbo' ? 10 : 0;",
   "const extraTime = () => (P.robot === 'turbo' ? 10 : 0) + ((G && G.bonusTime) || 0);"],
  ['function robotSVG(r){', 'function robotSVG(r, acc){'],
  ['<rect x="56" y="105" width="13" height="13" rx="4" fill="${k}"/></svg>`;',
   '<rect x="56" y="105" width="13" height="13" rx="4" fill="${k}"/>${acc ? accSVG(acc) : \'\'}</svg>`;'],
  ["  $('#hudAva').innerHTML = robotSVG(R);", "  $('#hudAva').innerHTML = myBot();"],
  ["  $('#hudStars').textContent = totalStars();",
   "  $('#hudStars').textContent = totalStars();\n  $('#hudRolls').textContent = P.demo ? '∞' : P.rolls;\n  $('#bagN').textContent = invCount() + P.toys.length + P.ev.length;\n  if(P.coins >= 1000) award('rich');\n  updateTeach();"],
  ['const fn = {map:renderMap, quests:renderQuests,', 'const fn = {map:renderMap, shop:renderShop, bag:renderBag, quests:renderQuests,'],
  ['  const n = Object.keys(P.ach).length;', '  const n = P.demo ? ACH.length : Object.keys(P.ach).length;'],
  ["ACH.map(a => `<div class=\"ach ${P.ach[a.id] ? 'got' : ''}\">", "ACH.map(a => `<div class=\"ach ${P.demo || P.ach[a.id] ? 'got' : ''}\">"],
  ["  if(!P.robot) P.robot = 'algo';",
   "  if(!P.robot) P.robot = 'algo';\n  if(!P.demoInit){ P.coins = Math.max(P.coins, 5000); P.inv = {shield:2, key:1, gdice:2, tele:1, xp2:1, coin2:1, clock:1}; P.coupons = 2; P.accs = ['cap']; P.demoInit = true; }"],
  ["  P.quests = {day:today(), list:pool.map(q => ({id:q.id, p:0, claimed:false})), doneCount:P.quests.doneCount || 0};",
   "  if(P.quests.day) P.rolls = (P.rolls || 0) + 5;\n  P.quests = {day:today(), list:pool.map(q => ({id:q.id, p:0, claimed:false})), doneCount:P.quests.doneCount || 0};"],
  ["function setCtx(c){ CTX = c;", "function setCtx(c){ CTX = c; updateTeach();"],
  ['🗺️ Картадағы станцияны таңда да, ойнай бер.', '🎲 Картада текше лақтырып жүр: аралдарды сатып ал, сандықтарды аш, бомбаларды залалсыздандыр! 🛒 Дүкеннен заттар ал, 🎒 рюкзагыңды толтыр.']
]);
{
  const fp = path.join(dir, 'b_core.html');
  let s = fs.readFileSync(fp, 'utf8');
  const a = s.indexOf('function renderMap(){'), b = s.indexOf('function applyView(){');
  if(a < 0 || b < 0 || b < a){ console.log('CUT FAIL'); miss++; } else { s = s.slice(0, a) + s.slice(b); fs.writeFileSync(fp, s); }
}

/* ---------- c_modes ---------- */
patch('c_modes.html', [
  [OPT_OLD, OPT_NEW, true],
  ['robotSVG(robotOf())', 'myBot()', true],
  ['setCtx({hint:q.hint, steps:q.steps', 'setCtx({ans:qAns(q), hint:q.hint, steps:q.steps', true],
  ["setCtx({hint:`Ең үлкен салмақтан баста:", "setCtx({ans:nb(toB(R.n,2).padStart(R.b,'0'),2), hint:`Ең үлкен салмақтан баста:"],
  ["setCtx({hint:'Мақсатты ондыққа аудар.", "setCtx({ans:`мәні ${v}₁₀ = ${[2,8,16].map(b => toB(v,b) + '<sub>' + b + '</sub>').join(' = ')} (дұрыс метеорлар жасыл жанады)`, hint:'Мақсатты ондыққа аудар."],
  ["  el.className = 'meteor'; el.innerHTML = `${toB(v,b)}<sub>${b}</sub>`; sky.appendChild(el);",
   "  el.className = 'meteor' + (ok && teachOn() ? ' glow' : ''); el.innerHTML = `${toB(v,b)}<sub>${b}</sub>`; sky.appendChild(el);"],
  ["setCtx({hint:'Әр картадағы санды ондыққа аудар.", "setCtx({ans:'карталардың сыртында ондық мәні жазылған: бірдей сандар жұп болады', hint:'Әр картадағы санды ондыққа аудар."],
  ['<div class="mf">0101</div>', "<div class=\"mf\">${teachOn() ? '=' + c.v : '0101'}</div>"],
  ['setCtx({hint:L.hint, steps:L.steps,', 'setCtx({ans:L.right, hint:L.hint, steps:L.steps,'],
  ["<button class=\"opt\" data-i=\"${i}\"><span class=\"L\">${'ABCD'[i]}</span><span>${o}</span></button>", "<button class=\"opt ${teachOn() && o === w ? 'teach' : ''}\" data-i=\"${i}\"><span class=\"L\">${'ABCD'[i]}</span><span>${o}</span></button>"],
  ['<button class="sw" data-i="${i}" style="background:#${o.c}"', "<button class=\"sw\" data-i=\"${i}\" style=\"background:#${o.c};${teachOn() && o === t ? 'outline:5px dashed #35e08a;outline-offset:3px' : ''}\""],
  ["  $('#pQuit').onclick = quitMode; pl.scrollTop = 0;",
   "  if(P.demo) $('.pstats', pl).insertAdjacentHTML('beforebegin', '<button class=\"ibtn teachBtn\">👁 Жауаптар</button>');\n  if(P.boost && P.boost.clock && ['speed','meteor','boss'].includes(id)){ G.bonusTime = 15; delete P.boost.clock; saveP(); toast('⏱️', 'Уақыт сағаты іске қосылды', '+15 секунд'); }\n  $('#pQuit').onclick = quitMode; pl.scrollTop = 0;"],
  ["() => { stopG(); backToMain(); }", "() => { stopG(); LANDBONUS = 1; backToMain(); }"],
  ['  const xp = Math.round((m.xp*', '  let xp = Math.round((m.xp*'],
  ['  const coins = Math.round((G.correct*3 + r.stars*10)*coinMul());',
   `  let coins = Math.round((G.correct*3 + r.stars*10)*coinMul());
  const boostTxt = [];
  if(P.boost && P.boost.xp2){ xp *= 2; delete P.boost.xp2; boostTxt.push('🧪 XP ×2'); }
  if(P.boost && P.boost.coin2){ coins *= 2; delete P.boost.coin2; boostTxt.push('🧲 тиын ×2'); }
  if(LANDBONUS > 1){ xp = Math.round(xp*LANDBONUS); LANDBONUS = 1; boostTxt.push('🎯 станцияға дәл түсу: XP ×1,5'); }
  const rollsWon = 2 + r.stars; P.rolls = (P.rolls || 0) + rollsWon;
  const evTxt = r.stars === 3 && Math.random() < .5 ? giveEvidence() : '';`],
  ['    <div style="width:100%"><div class="lbl" style="text-align:left">${lv}-деңгей',
   "    <p class=\"note\" style=\"margin:0\">🎲 +${rollsWon} жүріс картаға${boostTxt.length ? ' · ' + boostTxt.join(' · ') : ''}${evTxt ? ' · ' + evTxt : ''}</p>\n    <div style=\"width:100%\"><div class=\"lbl\" style=\"text-align:left\">${lv}-деңгей"]
]);

/* ---------- d_board ---------- */
patch('d_board.html', [
  [OPT_OLD, OPT_NEW, true],
  ['setCtx({hint:q.hint, steps:q.steps});', 'setCtx({ans:qAns(q), hint:q.hint, steps:q.steps});'],
  ["setCtx({hint:'Әр сымдағы санды", "setCtx({ans:(() => { const x = W.find(y => y.v === target); return `${nb(toB(x.v,x.b), x.b)} сымы (= ${target}₁₀)`; })(), hint:'Әр сымдағы санды"],
  ['<button class="wire" data-k="${k}" style="--c:${cols[k]}">', "<button class=\"wire\" data-k=\"${k}\" style=\"--c:${cols[k]};${teachOn() && x.v === target ? 'outline:3px dashed #35e08a;outline-offset:4px;border-radius:8px' : ''}\">"],
  ["let LANDBONUS = 1, BUSY = false,", `let TEACH = true;
const teachOn = () => !!(P && P.demo && TEACH);
const qAns = q => q.ab ? nb(q.ans, q.ab) : esc(q.ans);
function updateTeach(){
  let b = document.getElementById('teachBar');
  if(!b){ b = document.createElement('div'); b.id = 'teachBar'; b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); }
  if(teachOn() && CTX && CTX.ans){ b.hidden = false; b.innerHTML = '👁 <b>Мұғалімге</b> · дұрыс жауап: ' + CTX.ans; } else b.hidden = true;
  $$('.teachBtn').forEach(x => { x.hidden = !(P && P.demo); x.textContent = TEACH ? '👁 Жауаптар: қосулы' : '👁 Жауаптар: өшірулі'; x.classList.toggle('on', TEACH); });
}
document.addEventListener('click', e => { const t = e.target.closest('.teachBtn'); if(!t) return; TEACH = !TEACH; sfx.click(); updateTeach(); toast('👁', TEACH ? 'Жауаптар көрсетіледі' : 'Жауаптар жасырылды', 'Келесі сұрақтан бастап толық әсер етеді', 'cy'); });
let LANDBONUS = 1, BUSY = false,`],
  ['.ibtn.wiggle{animation:wig 1s}', `.ibtn.wiggle{animation:wig 1s}
.opt.teach{position:relative;outline:3px dashed var(--good);outline-offset:3px}
.opt.teach::after{content:'✓ жауап';position:absolute;right:10px;top:-11px;background:var(--good);color:#05301a;font-size:.7rem;font-weight:900;border-radius:8px;padding:1px 8px}
#teachBar{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:46;max-width:min(620px,calc(100vw - 150px));background:#0f5038;color:#d6ffe8;border:2px solid var(--good);border-radius:14px;padding:8px 12px;font-weight:800;box-shadow:0 8px 24px #0008;animation:popIn .3s}
.teachBtn.on{border-color:var(--good);color:#8dffb8}`]
]);
console.log('missing:', miss);
