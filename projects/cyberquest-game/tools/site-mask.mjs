// v55 · «Маскты тап» — the class social-deduction round in the shared city (room map "mask", tools/site-world.mjs).
// Everyone defends the city by solving cyber-safety tasks at stations; one player (two from 9 players) is secretly
// MASK and sabotages: hacks a tower, sends a phishing message that freezes a classmate, cuts the lights. Every
// sabotage leaves true digital traces (time, place, device colour or IP digit, who was near) that detectives collect,
// show at the Council and must attach to their vote. Majority finds MASK → the city wins; a wrong accusation clears an
// innocent player and teaches «Дәлелсіз айыптау — кибербуллинг». Secrecy: a role is sent only to its own player
// (and MASK to the other MASK); the public state never says who MASK is until the reveal.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps', 'game', 'src', 'net', 'mask-map.json'), 'utf8'));
const { RACE_QUESTIONS } = await import(pathToFileURL(path.join(ROOT, 'website', 'CyberQuest-v51', 'dist', 'client', 'academy', 'games', 'race-questions.js')).href);
const ST = Object.fromEntries(MAP.stations.map(s => [s.id, s]));
const TOWERS = MAP.stations.filter(s => s.kind === 'tower');

// timings (ms) — tests may shorten them through CQ_MASK_FAST=1
const FAST = process.env.CQ_MASK_FAST === '1';
const T = FAST
  ? { round: 90e3, council: 6e3, vote: 6e3, result: 2e3, guard: 1e3, cdTower: 3e3, cdPhish: 3e3, cdLights: 3e3, freeze: 3e3, lights: 4e3, taskCd: 1e3 }
  : { round: 10 * 60e3, council: 60e3, vote: 30e3, result: 7e3, guard: 20e3, cdTower: 50e3, cdPhish: 35e3, cdLights: 70e3, freeze: 15e3, lights: 25e3, taskCd: 25e3 };
export const MASK_MIN = +process.env.CQ_MASK_MIN || 4;
const NEAR = 4.5, TRACE_NEAR = 30, TRACE_WINDOW = 30e3, PHISH_RANGE = 15; // a trace lists every device seen within 30 m in the last 30 s (a true log, not only who stands there now)
const DRAIN = 0.4; // defence per second per hacked tower

// phishing messages MASK sends (all names, numbers and links are made up)
const PHISH = [
  { q: '«Сәлем! Бұл мұғалім. Журналға баға қою үшін күнделік паролін жібер.»', options: ['Жібере саламын', 'Жібермеймін, мұғалімге өзім сұраймын', 'Досыма жіберіп, тексерт'], answer: 1 },
  { q: '«Ұтыс! 50 000 ₸ бонус алу үшін bonus-kz-prize.top сайтына кір.»', options: ['Кіріп көремін', 'Мекенжай күмәнді — кірмеймін, үлкендерге айтамын', 'Достарыма жіберемін'], answer: 1 },
  { q: '«Ойын аккаунтың бұғатталады! Кодты 5 минутта жаз: ____»', options: ['Асығыс жазамын', 'Ешкімге код айтпаймын', 'Кодтың жартысын жазамын'], answer: 1 },
  { q: '«Мен сенің досыңмын, жаңа нөмір. Ата-анаңның картасының суретін жіберші.»', options: ['Жіберемін', 'Жібермеймін, досыма ескі нөмірмен хабарласамын', 'Тек бір жағын жіберемін'], answer: 1 },
  { q: '«Мектеп чатының жаңа сілтемесі: school-chat-login.xyz — қайта кір.»', options: ['Сілтемемен кіремін', 'Тек мектептің ресми бетінен кіремін', 'Паролімді өзгертіп барып кіремін'], answer: 1 },
  { q: '«Тегін скин! Тек құпиясөзің мен поштаңды жаз.»', options: ['Жазамын', 'Құпиясөз ешқашан жазылмайды — елемеймін', 'Тек поштамды жазамын'], answer: 1 },
  { q: '«Посылкаң келді. Жеткізу үшін 200 ₸ төле: pay-post-kz.click»', options: ['Төлеймін, арзан ғой', 'Ресми сайтпен тексеремін, сілтемені баспаймын', 'Сілтемені досыма жіберемін'], answer: 1 },
  { q: '«Видеода сен бар! Қара: vidеo-you.link (бірінші “е” — орысша)»', options: ['Бірден ашамын', 'Ұқсас әріпті сілтеме — фишинг, ашпаймын', 'Телефонмен ашсам қауіпсіз'], answer: 1 },
];

/** «Айсұлтан Ерланұлы Жақсыбеков» → «Айсұлтан Ж.» (as on the name tags) */
const shortName = n => { const w = String(n).trim().split(/\s+/); return w.length > 1 ? `${w[0]} ${w[w.length - 1][0]}.` : w[0]; };
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffled(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
/** n players into k groups as even as possible (each group ≥ 2 when n ≥ 2k), in random order */
const groups = (n, k) => shuffled(Array.from({ length: n }, (_, i) => i % k));

export function maskRound(r, api) {
  const { send, broadcast, online } = api;
  const S = { phase: 'lobby', round: 0, startedAt: 0, endsAt: 0, defence: 30, towers: TOWERS.map(() => ({ hacked: 0, fixers: new Map(), reported: false })),
    lightsUntil: 0, traces: [], info: new Map(), hist: new Map(), council: null, votes: new Map(), result: null, end: null, nextAt: 0, log: [], dirty: true, sentDefence: -1 };
  const I = p => { let i = S.info.get(p.id); if (!i) S.info.set(p.id, i = { ready: false, role: null, dev: 0, ip: '', tasks: 0, asked: {}, cd: {}, calls: 1, cleared: false, caught: false, frozenUntil: 0, notebook: new Set(), ask: null, sab: { tower: 0, phish: 0, lights: 0 }, votes: [], fair: true }); return i; };
  const players = () => online(r).filter(p => !p.host);
  const inRound = p => !!S.info.get(p.id)?.role;
  const masks = () => [...r.players.values()].filter(p => S.info.get(p.id)?.role === 'mask');
  const dets = () => [...r.players.values()].filter(p => S.info.get(p.id)?.role === 'det');
  const toast = (p, text) => send(p, { t: 'mToast', text });
  /** sabotage cooldowns as milliseconds left (client clocks differ from the server's) */
  const sabLeft = i => { const now = Date.now(); return { tower: Math.max(0, i.sab.tower - now), phish: Math.max(0, i.sab.phish - now), lights: Math.max(0, i.sab.lights - now) }; };
  const elapsed = now => now - S.startedAt - (S.pausedMs || 0);

  function pub(now = Date.now()) {
    return {
      t: 'mState', phase: S.phase, round: S.round, min: MASK_MIN, defence: Math.round(S.defence * 10) / 10,
      left: S.phase === 'lobby' || S.phase === 'end' ? 0 : Math.max(0, S.endsAt - now), phaseLeft: S.nextAt ? Math.max(0, S.nextAt - now) : 0,
      towers: S.towers.map(t => !!t.hacked), lights: S.lightsUntil > now,
      players: [...r.players.values()].filter(p => p.sockets.size || inRound(p)).map(p => { const i = I(p); return { id: p.id, name: p.name, hero: p.hero, host: p.host, on: !!p.sockets.size,
        ready: i.ready, inRound: !!i.role, dev: i.role ? i.dev : null, ip: i.role ? i.ip : null, cleared: i.cleared, caught: i.caught, frozen: i.frozenUntil > now, tasks: i.role ? i.tasks : 0 }; }),
      traces: S.traces.map(tr => ({ id: tr.id, kind: tr.kind, place: tr.place, x: tr.x, z: tr.z, time: tr.time })),
      council: S.council && { by: S.council.byName, reason: S.council.reason },
      voted: S.phase === 'vote' ? [...S.votes.keys()] : [], result: S.result, end: S.end,
    };
  }
  const push = () => { S.dirty = false; broadcast(r, pub()); };
  function sendRole(p) {
    const i = S.info.get(p.id); if (!i?.role) return;
    send(p, { t: 'mRole', role: i.role, allies: i.role === 'mask' ? masks().filter(q => q !== p).map(q => ({ id: q.id, name: q.name })) : [], sab: i.role === 'mask' ? sabLeft(i) : null });
    send(p, { t: 'mNotebook', traces: [...i.notebook].map(id => S.traces.find(t => t.id === id)).filter(Boolean) });
  }

  // ------------------------------------------------------------ phases
  function start(by) {
    const ps = players();
    if (ps.length < MASK_MIN) return toast(by, `Кемінде ${MASK_MIN} ойыншы керек (қазір ${ps.length}).`);
    S.round++; S.info = new Map(); S.traces = []; S.hist = new Map(); S.defence = 30; S.towers.forEach(t => { t.hacked = 0; t.fixers.clear(); t.reported = false; });
    S.lightsUntil = 0; S.council = null; S.votes.clear(); S.result = null; S.end = null; S.log = []; S.pausedMs = 0;
    const order = shuffled(ps), nMask = ps.length >= 9 ? 2 : 1, k = ps.length > 6 ? 4 : 3;
    const devG = groups(ps.length, k), ipG = groups(ps.length, k), tails = shuffled([1, 3, 4, 6, 7, 8, 9]).slice(0, k);
    order.forEach((p, n) => { const i = I(p); i.role = n < nMask ? 'mask' : 'det'; i.dev = devG[n]; i.ip = `10.7.${20 + Math.floor(Math.random() * 200)}.${10 + Math.floor(Math.random() * 9)}${tails[ipG[n]]}`; i.ready = false; });
    const now = Date.now(); S.phase = 'play'; S.startedAt = now; S.endsAt = now + T.round; S.nextAt = 0;
    for (const p of ps) { const i = I(p); i.sab = { tower: now + T.guard, phish: now + T.guard, lights: now + T.guard }; }
    seat(ps); for (const p of ps) sendRole(p);
    S.log.push({ at: 0, text: `Раунд басталды: ${ps.length} ойыншы, ${nMask} Маск.` });
    broadcast(r, { t: 'mStart', round: S.round }); push();
  }
  function seat(ps) { // everyone to the hall, in a ring facing its centre
    const h = MAP.hall, now = Date.now();
    ps.forEach((p, n) => { const a = n / ps.length * Math.PI * 2, x = h.x + Math.sin(a) * h.r, z = h.z + Math.cos(a) * h.r;
      Object.assign(p, { x, y: h.y, z, at: now, tpOk: now + 2500 }); send(p, { t: 'mTp', x, y: h.y + 0.3, z, yaw: a + Math.PI }); });
  }
  function callCouncil(p, reason) {
    const now = Date.now();
    S.council = { by: p.id, byName: p.name, reason, at: now, pausedAt: now }; S.phase = 'council'; S.nextAt = now + T.council; S.votes.clear(); S.result = null;
    S.log.push({ at: elapsed(now), text: `${p.name} Кеңес шақырды: ${reason}` });
    seat(players().filter(inRound)); push();
  }
  function toVote() { S.phase = 'vote'; S.nextAt = Date.now() + T.vote; push(); }
  function tally() {
    const now = Date.now(), counts = new Map(); let skip = 0;
    for (const v of S.votes.values()) if (v.target) counts.set(v.target, (counts.get(v.target) || 0) + 1); else skip++;
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const out = top[0] && top[0][1] > skip && (!top[1] || top[1][1] < top[0][1]) ? top[0][0] : null;
    const votes = [...S.votes.entries()].map(([by, v]) => ({ by, byName: r.players.get(by)?.name, target: v.target, targetName: v.target ? r.players.get(v.target)?.name : null, tr: v.tr }));
    let res = { votes, out: null, outName: null, wasMask: false, lesson: '' };
    if (out) {
      const q = r.players.get(out), i = I(q); res.out = out; res.outName = q.name;
      if (i.role === 'mask') {
        i.caught = true; res.wasMask = true; q.hero = 'mask'; broadcast(r, { t: 'hero', id: q.id, hero: 'mask' });
        const good = votes.filter(v => v.target === out); res.lesson = 'Дәлел жиналды, уақыт пен орын сәйкес келді — Маск әшкереленді!';
        res.trace = S.traces.find(t => t.id === good[0]?.tr) || null;
        for (const v of good) { const vi = S.info.get(v.by); if (vi) vi.votes.push({ ok: true }); }
        S.log.push({ at: elapsed(now), text: `${q.name} — Маск! Дәлелмен әшкереленді.` });
      } else {
        i.cleared = true; res.lesson = 'Дәлелсіз айыптау — кибербуллинг. Бұл ойыншы кінәсіз: ол енді көмекші, тапсырманы жалғастырады.';
        for (const v of votes) if (v.target === out) { const vi = S.info.get(v.by); if (vi) { vi.fair = false; vi.votes.push({ ok: false }); } }
        S.log.push({ at: elapsed(now), text: `${q.name} кінәсіз болып шықты.` });
      }
    } else { res.lesson = skip ? 'Көпшілік дауыс жинамады — ойын жалғасады. Дәлел жинауды жалғастырыңдар.' : 'Ешкім дауыс бермеді.'; }
    S.result = res; S.phase = 'result'; S.nextAt = now + T.result; push();
  }
  function resume() {
    const now = Date.now(), pause = now - S.council.pausedAt; S.endsAt += pause; S.pausedMs = (S.pausedMs || 0) + pause;
    for (const p of masks()) { const sab = I(p).sab; for (const k in sab) sab[k] = Math.max(sab[k] + pause, now + T.guard * 0.75); }
    S.council = null; S.votes.clear();
    for (const p of masks()) if (!I(p).caught) sendRole(p);
    if (masks().every(p => I(p).caught)) return finish('town', 'Барлық Маск дәлелмен әшкереленді.');
    S.phase = 'play'; S.nextAt = 0; S.result = null; push();
  }
  function finish(winner, why) {
    const now = Date.now(), ms = masks(), all = [...r.players.values()].filter(inRound);
    const top = (f) => { const b = all.map(p => [p, f(I(p))]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1])[0]; return b ? { id: b[0].id, name: b[0].name, n: b[1] } : null; };
    S.end = { winner, why, masks: ms.map(p => ({ id: p.id, name: p.name, caught: I(p).caught })),
      mvp: { tasks: top(i => i.role === 'det' ? i.tasks : 0), detective: top(i => i.votes.filter(v => v.ok).length * 10 + i.notebook.size), fair: top(i => i.fair && i.votes.length ? i.notebook.size + 1 : 0) },
      players: all.map(p => { const i = I(p); return { id: p.id, name: p.name, role: i.role, tasks: i.tasks, traces: i.notebook.size, caught: i.caught, cleared: i.cleared,
        xp: (i.role === 'mask' ? (winner === 'mask' ? 120 : 40) : (winner === 'town' ? 100 : 40)) + i.tasks * 10 + i.notebook.size * 5 + i.votes.filter(v => v.ok).length * 30 }; }),
      log: S.log, length: elapsed(now), startedAt: S.startedAt };
    S.phase = 'end'; S.nextAt = 0; S.council = null;
    // the town learns who MASK was: the avatars change only now
    for (const p of ms) if (p.hero !== 'mask') { p.hero = 'mask'; broadcast(r, { t: 'hero', id: p.id, hero: 'mask' }); }
    api.onEnd?.(r, S.end); push();
  }

  // ------------------------------------------------------------ traces
  function leaveTrace(mask, kind, place, at) {
    const now = Date.now(), i = I(mask), n = S.traces.length;
    const seen = q => d2(q, at) < TRACE_NEAR ** 2 || (S.hist.get(q.id) || []).some(h => now - h.t < TRACE_WINDOW && d2(h, at) < TRACE_NEAR ** 2);
    const near = players().filter(q => inRound(q) && seen(q)).map(q => q.name).sort((a, b) => a.localeCompare(b));
    const clue = n % 2 === 0 ? { dev: i.dev, devName: MAP.devices[i.dev].name } : { ipTail: i.ip.slice(-1) };
    const tr = { id: `tr${S.round}-${n + 1}`, kind, place, x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10, time: mmss(elapsed(now)), clue, near };
    S.traces.push(tr); S.log.push({ at: elapsed(now), text: `Із қалды: ${place} (${kind}).` }); S.dirty = true; return tr;
  }

  // ------------------------------------------------------------ questions
  function ask(p, topic, kind, extra = {}) {
    const i = I(p), list = kind === 'phish' ? PHISH : RACE_QUESTIONS[topic], key = kind === 'phish' ? 'phish' : topic;
    const seen = i.asked[key] || (i.asked[key] = []); if (seen.length >= list.length) seen.length = 0;
    const free = list.map((_, n) => n).filter(n => !seen.includes(n)), qi = pick(free); seen.push(qi);
    const q = list[qi], order = shuffled(q.options.map((_, n) => n));
    i.ask = { kind, topic, qi, order, ...extra };
    send(p, { t: kind === 'phish' ? 'mPhish' : 'mQ', st: extra.st, q: q.q, options: order.map(n => q.options[n]), from: extra.fromName });
  }
  function answer(p, a) {
    const i = I(p), x = i.ask; if (!x) return; i.ask = null;
    const now = Date.now(), list = x.kind === 'phish' ? PHISH : RACE_QUESTIONS[x.topic], q = list[x.qi], ok = x.order[a | 0] === q.answer;
    if (x.kind === 'phish') {
      if (!ok) { i.frozenUntil = now + T.freeze; send(p, { t: 'mRes', ok, kind: 'phish', freeze: T.freeze, right: q.options[q.answer] }); S.log.push({ at: elapsed(now), text: `${p.name} фишингке алданып, ${T.freeze / 1000} с бұғатталды.` }); }
      else send(p, { t: 'mRes', ok, kind: 'phish' });
      S.dirty = true; return;
    }
    if (S.phase !== 'play') return;
    i.cd[x.st] = now + T.taskCd;
    let gain = 0;
    if (ok) { i.tasks++; if (i.role === 'det') { gain = Math.max(1.2, 70 / (Math.max(1, dets().length) * 6)); S.defence = Math.min(100, S.defence + gain); } }
    // MASK sees the same result (to blend in); its answers do not raise the bar, the bar moves for all only on the next tick
    send(p, { t: 'mRes', ok, kind: 'task', st: x.st, right: ok ? null : q.options[q.answer] }); S.dirty = true;
    if (S.defence >= 100) finish('town', 'Қала қорғанысы 100% — қала қорғалды!');
  }

  // ------------------------------------------------------------ messages
  function handle(p, ws, m) {
    const now = Date.now(), i = I(p);
    if (m.t === 'mReady') { if (S.phase === 'lobby' || S.phase === 'end') { i.ready = !!m.on; push(); } return; }
    if (m.t === 'mStart') {
      if (S.phase !== 'lobby' && S.phase !== 'end') return;
      const hostOn = online(r).some(q => q.host);
      if (p.host || (!hostOn && players().every(q => I(q).ready))) start(p); else toast(p, hostOn ? 'Раундты мұғалім бастайды.' : 'Барлығы «Дайынмын» басуы керек.');
      return;
    }
    if (m.t === 'mLobby') { if (S.phase === 'end' && (p.host || !online(r).some(q => q.host))) { S.phase = 'lobby'; for (const q of r.players.values()) { if (q.hero === 'mask') { q.hero = 'kai'; broadcast(r, { t: 'hero', id: q.id, hero: 'kai' }); } } S.info = new Map(); S.end = null; push(); } return; }
    if (m.t === 'mAns') return answer(p, m.a);
    if (!inRound(p)) return;
    const frozen = i.frozenUntil > now;
    if (m.t === 'mUse') {
      const st = ST[m.st];
      if (S.phase !== 'play') return;
      if (String(m.st).startsWith('tr')) { // collect a trace at its scene
        const tr = S.traces.find(t => t.id === m.st); if (!tr || d2(p, tr) > NEAR * NEAR) return;
        if (!i.notebook.has(tr.id)) { i.notebook.add(tr.id); send(p, { t: 'mTrace', trace: tr }); } return;
      }
      if (!st || d2(p, st) > NEAR * NEAR) return toast(p, 'Бекетке жақынырақ кел.');
      if (frozen) return toast(p, 'Құрылғың бұғатталған — күте тұр.');
      if (st.kind === 'task') {
        if (S.lightsUntil > now) return toast(p, 'Жарық сөнген — алдымен электр щитін қос!');
        if ((i.cd[st.id] || 0) > now) return toast(p, `Бұл бекет ${Math.ceil((i.cd[st.id] - now) / 1000)} с кейін ашылады — басқа бекетке бар.`);
        return ask(p, st.topic, 'task', { st: st.id });
      }
      if (st.kind === 'tower') {
        const tw = S.towers[st.tower]; if (!tw.hacked) return toast(p, 'Мұнара жұмыс істеп тұр.');
        tw.fixers.set(p.id, now); for (const [id, at] of tw.fixers) if (now - at > 6000) tw.fixers.delete(id);
        if (tw.fixers.size >= Math.min(2, players().filter(inRound).length)) { tw.hacked = 0; tw.fixers.clear(); tw.reported = false; S.log.push({ at: elapsed(now), text: `${st.name} қалпына келтірілді.` }); broadcast(r, { t: 'mFx', kind: 'fixed', st: st.id }); push(); }
        else toast(p, 'Тағы бір ойыншы E басуы керек — бірге жөндейміз!');
        return;
      }
      if (st.kind === 'power') { if (S.lightsUntil > now) { S.lightsUntil = 0; S.log.push({ at: elapsed(now), text: `${p.name} жарықты қосты.` }); push(); } return; }
      if (st.kind === 'bell') {
        if (i.calls < 1) return toast(p, 'Кеңесті бір раундта бір рет шақыруға болады.');
        i.calls--; return callCouncil(p, 'Кеңес қоңырауы');
      }
      return;
    }
    if (m.t === 'mReport') { // a hacked tower can be reported → Council
      const st = ST[m.st]; if (S.phase !== 'play' || st?.kind !== 'tower' || d2(p, st) > (NEAR * 2) ** 2) return;
      const tw = S.towers[st.tower]; if (!tw.hacked || tw.reported) return; tw.reported = true; return callCouncil(p, `${st.name} бұзылды`);
    }
    if (m.t === 'mSab') {
      if (i.role !== 'mask' || i.caught || S.phase !== 'play' || frozen) return;
      const ok = k => { if (i.sab[k] > now) { toast(p, `Әлі ерте: ${Math.ceil((i.sab[k] - now) / 1000)} с`); return false; } return true; };
      if (m.kind === 'tower') {
        const st = ST[m.st]; if (st?.kind !== 'tower' || d2(p, st) > 12 * 12 || !ok('tower')) return;
        const tw = S.towers[st.tower]; if (tw.hacked) return toast(p, 'Бұл мұнара бұзылып тұр.');
        tw.hacked = now; for (const q of masks()) I(q).sab.tower = now + T.cdTower; leaveTrace(p, 'tower', st.name, st);
        broadcast(r, { t: 'mFx', kind: 'hacked', st: st.id });
      } else if (m.kind === 'phish') {
        const q = r.players.get(m.target), qi = q && S.info.get(q.id);
        if (!q || q === p || !qi?.role || qi.role === 'mask' || qi.frozenUntil > now || qi.ask || d2(p, q) > PHISH_RANGE ** 2 || !ok('phish')) return toast(p, 'Нысана тым алыс немесе бос емес.');
        for (const k of masks()) I(k).sab.phish = now + T.cdPhish;
        leaveTrace(p, 'phish', `${q.name} телефоны`, q); ask(q, 0, 'phish', { fromName: 'Белгісіз нөмір' });
      } else if (m.kind === 'lights') {
        const st = ST.power; if (d2(p, st) > 12 * 12 || !ok('lights')) return;
        S.lightsUntil = now + T.lights; for (const q of masks()) I(q).sab.lights = now + T.cdLights; leaveTrace(p, 'lights', st.name, st);
      } else return;
      for (const q of masks()) send(q, { t: 'mRole', role: 'mask', allies: masks().filter(o => o !== q).map(o => ({ id: o.id, name: o.name })), sab: sabLeft(I(q)) });
      push(); return;
    }
    if (m.t === 'mShow') { // show a card from my notebook to everyone at the Council
      if (S.phase !== 'council' && S.phase !== 'vote') return;
      const tr = S.traces.find(t => t.id === m.tr); if (!tr || !i.notebook.has(tr.id) || now - (i.showAt || 0) < 2500) return; i.showAt = now;
      for (const q of r.players.values()) { const qi = S.info.get(q.id); if (qi?.role) qi.notebook.add(tr.id); }
      broadcast(r, { t: 'mShown', by: p.id, byName: p.name, trace: tr }); return;
    }
    if (m.t === 'mSay') { // Council phrases (preset only; {name} = a player of the round)
      if (S.phase !== 'council' && S.phase !== 'vote' && S.phase !== 'result') return;
      const k = m.k | 0, text = MAP.phrases[k]; if (!text || now - (i.sayAt || 0) < 1500) return;
      const tgt = text.includes('{name}') ? r.players.get(m.target) : null; if (text.includes('{name}') && (!tgt || !inRound(tgt))) return;
      i.sayAt = now; broadcast(r, { t: 'mSaid', id: p.id, name: p.name, k, target: tgt?.id || null, text: text.replace('{name}', shortName(tgt?.name || '')) }); return;
    }
    if (m.t === 'mVote') {
      if (S.phase !== 'vote' || i.caught || S.votes.has(p.id)) return;
      if (m.target) {
        const q = r.players.get(m.target), qi = q && S.info.get(q.id);
        if (!qi?.role || qi.cleared || qi.caught || q === p) return toast(p, 'Бұл ойыншыға дауыс беруге болмайды.');
        if (!i.notebook.has(m.tr)) return toast(p, 'Айыптау үшін дәлел (із) тіркеу керек!');
        S.votes.set(p.id, { target: q.id, tr: m.tr });
      } else S.votes.set(p.id, { target: null });
      if (players().filter(q => inRound(q) && !I(q).caught).every(q => S.votes.has(q.id))) tally(); else push();
      return;
    }
  }

  function tick(now) {
    if (S.phase === 'play' && r.tick % 10 === 0) for (const p of players()) { // 1 Hz position log for the traces
      const h = S.hist.get(p.id) || []; h.push({ t: now, x: p.x, z: p.z }); while (h.length && now - h[0].t > TRACE_WINDOW) h.shift(); S.hist.set(p.id, h);
    }
    if (S.phase === 'play') {
      const hacked = S.towers.filter(t => t.hacked).length;
      if (hacked) { S.defence = Math.max(0, S.defence - DRAIN * hacked * 0.1); S.dirty = S.dirty || Math.round(S.defence) !== S.sentDefence; }
      if (S.defence <= 0) return finish('mask', 'Қала қорғанысы құлады — Маск жеңді.');
      if (now > S.endsAt) return finish('mask', 'Уақыт бітті, қала қорғалмай қалды — Маск жеңді.');
      for (const [id, i] of S.info) if (i.frozenUntil && i.frozenUntil < now) { i.frozenUntil = 0; S.dirty = true; const p = r.players.get(id); if (p) send(p, { t: 'mFree' }); }
      if (S.lightsUntil && S.lightsUntil < now) { S.lightsUntil = 0; S.dirty = true; }
      if (!players().some(p => I(p).role === 'det')) return finish('mask', 'Қорғаушылар қаланы тастап кетті.');
    }
    if (S.phase === 'council' && now > S.nextAt) toVote();
    else if (S.phase === 'vote' && now > S.nextAt) tally();
    else if (S.phase === 'result' && now > S.nextAt) resume();
    if (S.dirty || (r.tick % 10 === 0 && S.phase !== 'lobby' && S.phase !== 'end')) { S.sentDefence = Math.round(S.defence); push(); }
  }

  return {
    handle, tick,
    frozen: p => (S.info.get(p.id)?.frozenUntil || 0) > Date.now(),
    canHero: (p, hero) => hero !== 'mask' && (S.phase === 'lobby' || S.phase === 'end'),
    joined(p) { if (p.hero === 'mask' && !S.info.get(p.id)?.caught && S.phase !== 'end') { p.hero = 'kai'; broadcast(r, { t: 'hero', id: p.id, hero: 'kai' }); } send(p, { t: 'mMap', map: MAP }); sendRole(p); send(p, pub()); S.dirty = true; },
    left() { S.dirty = true; },
    /** tests */ _state: S,
  };
}
