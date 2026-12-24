// v55 · «Маскты тап» test classmates: seeded 7А students (private/accounts.json) join the round, walk the streets
// (a waypoint graph along the avenue and the cross road), solve station tasks (mostly right), repair towers, collect
// traces, and at the Council vote by deduction (the player who matches the most trace clues). The bot dealt MASK
// pretends to do tasks and sabotages when it can. For demos and load tests; children never see bots in a real class.
// usage: node tools/mask-bots.mjs [--n 5] [--base http://localhost:8787] [--skip login1,login2] [--secs 900] [--speed 6.5]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const START = process.argv.includes('--start'), ROUNDS = +arg('--rounds', 1);
const BASE = arg('--base', 'http://localhost:8787'), N = +arg('--n', 5), SECS = +arg('--secs', 900), SPEED = +arg('--speed', 6.5), skip = arg('--skip', '').split(',');
const { RACE_QUESTIONS } = await import(pathToFileURL(path.join(ROOT, 'website/CyberQuest-v51/dist/client/academy/games/race-questions.js')).href);
const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/game/src/net/mask-map.json'), 'utf8'));
const ALLQ = Object.values(RACE_QUESTIONS).flat();
const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'private/accounts.json'), 'utf8')).accounts;
const students = Object.values(A).filter(a => a.role === 'student' && !skip.includes(a.email.split('@')[0])).slice(0, N);
const HEROES = ['kai', 'ren', 'yuna', 'aiko', 'kai', 'ren', 'yuna', 'aiko', 'kai', 'ren'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = a => a[Math.floor(Math.random() * a.length)];

// streets: every place is reached from the hub on the central crossing (-1, 2) by its own leg
const HUB = [-1, 2];
const LEG = {
  hall: [[-1, 2]], bell: [[-1, 13]], news: [[-1, 40.5], [-1.5, 40.5]],
  sms: [[-69.5, 2], [-69.5, 20.5]], mail: [[-79.5, 2], [-79.5, -9.5]], pass: [[-19.5, 2], [-19.5, 3.5]], acct: [[40.5, 2], [40.5, 2.5]],
  site: [[26, 2], [26, 44], [24.5, 48], [24.5, 70.5]], deep: [[-25.5, 2], [-25.5, 80.5]], foot: [[75.5, 2], [75.5, -9.5]],
  t1: [[-60, 2], [-60, -28], [-51.5, -30], [-51.5, -34.5]], t2: [[61, 2], [61, 36.5], [62.5, 36.5]], power: [[58.5, 2], [58.5, 1.5]],
};
const TASKS = MAP.stations.filter(s => s.kind === 'task').map(s => s.id);
const route = (from, to) => [...[...LEG[from]].reverse().slice(1), HUB, ...LEG[to]];
const PHISH_OK = /(жібермеймін|кірмеймін|айтпаймын|ресми|ашпаймын|елемеймін|тексеремін|ешкімге)/i;

async function bot(a, n) {
  const r = await fetch(BASE + '/api/account', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ action: 'login', email: a.email, password: a.password }) });
  const cookie = r.headers.getSetCookie().find(c => c.startsWith('cq_session='))?.split(';')[0]; if (!cookie) return console.log('login failed', a.name);
  const ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/world', { headers: { cookie, origin: BASE } });
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const send = o => ws.readyState === 1 && ws.send(JSON.stringify(o));
  const me = { id: '', pos: [-1 + (n - 2) * 1.5, 0.3, 6], at: 'hall', role: null, st: null, notebook: [], others: new Map(), q: null, busy: false, frozen: 0, voted: false };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'welcome') { me.id = m.you.id; console.log(`✓ ${a.name} joined ${m.room.title}`); }
    if (m.t === 'snap') for (const p of m.p) me.others.set(p[0], [p[1], p[3]]);
    if (m.t === 'mState') { const was = me.st?.phase; me.st = m; if (m.phase === 'lobby' && !m.players.find(p => p.id === me.id)?.ready) setTimeout(() => send({ t: 'mReady', on: true }), 800 + n * 400); if (m.phase === 'vote' && was !== 'vote') { me.voted = false; setTimeout(() => vote(), 1500 + Math.random() * 3000); } if (m.phase === 'council' && was !== 'council') setTimeout(() => chat(), 1000 + Math.random() * 3000); }
    if (m.t === 'mState' && START && n === 0) {
      const ps = m.players.filter(p => p.on && !p.host);
      if (m.phase === 'lobby' && ps.length >= N && ps.every(p => p.ready) && !me.starting) { me.starting = true; setTimeout(() => { me.starting = false; send({ t: 'mStart' }); }, 1500); }
      if (m.phase === 'end' && !me.logged) { me.logged = true; me.rounds = (me.rounds || 0) + 1; const e = m.end; console.log(`ROUND ${me.rounds}: ${e.winner} in ${Math.round(e.length / 1000)} s — ${e.why} | masks ${e.masks.map(x => x.name + (x.caught ? ' caught' : '')).join(', ')} | defence ${m.defence} | councils ${e.log.filter(l => l.text.includes('Кеңес')).length} | traces ${e.log.filter(l => l.text.startsWith('Із')).length}`); if (me.rounds < ROUNDS) setTimeout(() => send({ t: 'mLobby' }), 3000); else setTimeout(() => process.exit(0), 2000); }
      if (m.phase !== 'end') me.logged = false;
    }
    if (m.t === 'mRole') { if (me.role !== m.role) console.log(`  ${a.name}: ${m.role === 'mask' ? 'MASK' : 'detective'}`); me.role = m.role; me.sab = m.sab; me.sabAt = Date.now(); }
    if (m.t === 'mStart') { me.notebook = []; me.at = 'hall'; me.called = false; } // the bell may be rung again in a new round
    if (m.t === 'mTp') { me.pos = [m.x, 0.3, m.z]; me.at = 'hall'; me.tp = true; }
    if (m.t === 'mNotebook') me.notebook = m.traces;
    if (m.t === 'mTrace' || m.t === 'mShown') if (!me.notebook.some(t => t.id === m.trace.id)) me.notebook.push(m.trace);
    if (m.t === 'mQ') { const q = ALLQ.find(x => x.q === m.q); const right = q ? m.options.indexOf(q.options[q.answer]) : 0; setTimeout(() => send({ t: 'mAns', a: Math.random() < 0.82 ? right : (right + 1) % 3 }), 2500 + Math.random() * 3500); }
    if (m.t === 'mPhish') { const right = Math.max(0, m.options.findIndex(o => PHISH_OK.test(o))); setTimeout(() => send({ t: 'mAns', a: Math.random() < 0.6 ? right : (right + 1) % 3 }), 2000 + Math.random() * 2000); }
    if (m.t === 'mRes' && m.freeze) me.frozen = Date.now() + m.freeze;
  };
  send({ t: 'join', map: 'mask', hero: HEROES[n % HEROES.length], at: me.pos });
  const phase = () => me.st?.phase;
  async function walk(to) {
    for (const [x, z] of route(me.at, to)) {
      while (true) {
        if (me.tp) { me.tp = false; return false; } // moved to the Council
        if (phase() !== 'play' || Date.now() < me.frozen) { await sleep(300); if (phase() !== 'play') return false; continue; }
        const dx = x - me.pos[0], dz = z - me.pos[2], d = Math.hypot(dx, dz), step = SPEED * 0.1;
        if (d <= step) { me.pos = [x, 0.3, z]; break; }
        me.pos = [me.pos[0] + dx / d * step, 0.3, me.pos[2] + dz / d * step];
        send({ t: 'st', x: me.pos[0], y: 0.3, z: me.pos[2], r: Math.atan2(dx, dz), s: SPEED, dx: 0, dz: 1, f: 1 }); await sleep(100);
      }
    }
    me.at = to; send({ t: 'st', x: me.pos[0], y: 0.3, z: me.pos[2], r: 0, s: 0, dx: 0, dz: 1, f: 1 }); return true;
  }
  const stationOf = (x, z) => MAP.stations.filter(s => LEG[s.id]).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
  const cd = k => (me.sab?.[k] ?? 0) - (Date.now() - me.sabAt);
  function chat() {
    if (phase() !== 'council') return;
    const others = me.st.players.filter(p => p.inRound && p.id !== me.id);
    const sus = suspect();
    if (me.notebook.length && Math.random() < 0.7) send({ t: 'mShow', tr: rnd(me.notebook).id });
    setTimeout(() => sus ? send({ t: 'mSay', k: 1, target: sus.id }) : send({ t: 'mSay', k: rnd([0, 4, 5]) }), 1800);
    setTimeout(() => send({ t: 'mSay', k: rnd([2, 3]), target: rnd(others)?.id }), 4200);
  }
  /** the player who matches most trace clues (colour / IP digit + was near) */
  function suspect() {
    const ps = me.st.players.filter(p => p.inRound && !p.cleared && !p.caught && p.id !== me.id);
    let best = null, bs = 0, btr = null;
    for (const p of ps) {
      let s = 0, tr = null;
      for (const t of me.notebook) { const clue = t.clue.dev != null ? p.dev === t.clue.dev : p.ip?.endsWith(t.clue.ipTail); const near = t.near.includes(p.name); if (clue && near) { s += 2; tr = t; } else if (clue || near) s += 0.5; }
      if (s > bs) { bs = s; best = p; btr = tr; }
    }
    return bs >= 2 ? { ...best, tr: btr } : null;
  }
  function vote() {
    if (phase() !== 'vote' || me.voted) return; me.voted = true;
    if (me.role === 'mask') { const t = me.notebook[0], v = rnd(me.st.players.filter(p => p.inRound && !p.cleared && !p.caught && p.id !== me.id)); return send(t && v && Math.random() < 0.5 ? { t: 'mVote', target: v.id, tr: t.id } : { t: 'mVote', target: null }); }
    const s = suspect(); send(s ? { t: 'mVote', target: s.id, tr: s.tr.id } : { t: 'mVote', target: null });
  }
  const t0 = Date.now();
  while (Date.now() - t0 < SECS * 1000 && ws.readyState === 1) {
    await sleep(400);
    if (phase() !== 'play' || !me.role || Date.now() < me.frozen) continue;
    const st = me.st, hackedI = st.towers.findIndex(Boolean);
    let goal = null, after = null;
    if (me.role === 'mask') {
      // MASK: sabotage when ready, otherwise pretend to work (and sometimes phish someone close)
      const near = [...me.others.entries()].map(([id, [x, z]]) => ({ id, d: Math.hypot(x - me.pos[0], z - me.pos[2]) })).filter(o => o.d < 13 && st.players.some(p => p.id === o.id && p.inRound && !p.frozen));
      if (near.length && cd('phish') <= 0 && Math.random() < 0.5) { send({ t: 'mSab', kind: 'phish', target: rnd(near).id }); await sleep(1500); continue; }
      if (cd('tower') <= 0 && hackedI < 0) { goal = rnd(['t1', 't2']); after = () => send({ t: 'mSab', kind: 'tower', st: goal }); }
      else if (cd('lights') <= 0 && !st.lights && Math.random() < 0.5) { goal = 'power'; after = () => send({ t: 'mSab', kind: 'lights' }); }
      else { goal = rnd(TASKS); after = () => send({ t: 'mUse', st: goal }); }
    } else {
      const fresh = st.traces.filter(t => !me.notebook.some(x => x.id === t.id));
      if (st.lights && Math.random() < 0.5) { goal = 'power'; after = () => send({ t: 'mUse', st: 'power' }); }
      else if (hackedI >= 0 && Math.random() < 0.6) { goal = hackedI ? 't2' : 't1'; after = async () => { for (let k = 0; k < 8 && me.st.towers[hackedI]; k++) { send({ t: 'mUse', st: goal }); await sleep(1500); } }; }
      else if (fresh.length && Math.random() < 0.6) { const t = rnd(fresh), s = stationOf(t.x, t.z); goal = s.id; after = async () => { const [x0, , z0] = me.pos, d = Math.hypot(t.x - x0, t.z - z0); if (d < 14) { me.pos = [t.x, 0.3, t.z]; for (let k = 1; k <= 6; k++) { send({ t: 'st', x: x0 + (t.x - x0) * k / 6, y: 0.3, z: z0 + (t.z - z0) * k / 6, r: 0, s: 3, dx: 0, dz: 1, f: 1 }); await sleep(110); } send({ t: 'mUse', st: t.id }); await sleep(600); me.pos = [t.x, 0.3, t.z]; } }; }
      else if (suspect() && me.st.players.find(p => p.id === me.id) && Math.random() < 0.15 && !me.called) { goal = 'bell'; after = () => { me.called = true; send({ t: 'mUse', st: 'bell' }); }; }
      else { goal = rnd(TASKS); after = () => send({ t: 'mUse', st: goal }); }
    }
    if (goal && await walk(goal)) { await after?.(); await sleep(6000 + Math.random() * 2000); }
  }
  ws.close();
}
await Promise.all(students.map((a, i) => sleep(i * 350).then(() => bot(a, i)).catch(e => console.log('bot error', a.name, e.message))));
console.log('mask bots done');
