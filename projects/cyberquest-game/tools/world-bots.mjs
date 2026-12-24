// v55 · test classmates for the shared world: N seeded 7А students sign in (private/accounts.json) and walk in the city
// around a point along a closed path, wave, say preset phrases and — with --race — run the city race checkpoints.
// usage: node tools/world-bots.mjs [--n 6] [--base http://localhost:8787] [--at x,z] [--path file.json] [--secs 300] [--map city]
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://localhost:8787'), N = +arg('--n', 6), SECS = +arg('--secs', 300), MAP = arg('--map', 'city');
const [AX, AZ] = arg('--at', '0,0').split(',').map(Number);
const PATH = arg('--path', null) ? JSON.parse(fs.readFileSync(arg('--path'), 'utf8')) : null; // [[x,y,z], …] a walkable loop
const RACE = process.argv.includes('--race');
const skip = arg('--skip', '');
const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'private/accounts.json'), 'utf8')).accounts;
const students = Object.values(A).filter(a => a.role === 'student' && !skip.split(',').includes(a.email.split('@')[0])).slice(0, N);
const HEROES = ['kai', 'ren', 'yuna', 'mask', 'kai', 'ren', 'yuna', 'aiko', 'kai', 'ren'];
const EMOTES = ['wave', 'clap', 'cheer', 'dance', 'thumbs_up', 'salute'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function bot(a, i) {
  const r = await fetch(BASE + '/api/account', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ action: 'login', email: a.email, password: a.password }) });
  const cookie = r.headers.getSetCookie().find(c => c.startsWith('cq_session='))?.split(';')[0]; if (!cookie) { console.log('login failed', a.name); return; }
  const ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/world', { headers: { cookie, origin: BASE } });
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let race = null, next = 0;
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'welcome') console.log(`✓ ${a.name} (${HEROES[i]}) in ${m.room.title}/${MAP}, sees ${m.players.length}`); if (m.t === 'race') { race = m.cps; next = 0; } if (m.t === 'cp') next = m.i; if (m.t === 'raceFinish' && m.name === a.name) console.log(`🏁 ${a.name} place ${m.place}`); };
  const send = o => ws.readyState === 1 && ws.send(JSON.stringify(o));
  // each bot walks the loop with its own offset and pace (or a circle around --at)
  const loop = PATH && PATH.length > 2 ? PATH : Array.from({ length: 24 }, (_, k) => { const t = k / 24 * Math.PI * 2, rad = 7 + i * 1.5; return [AX + Math.sin(t) * rad, 0.3, AZ + Math.cos(t) * rad]; });
  let seg = Math.floor(i * loop.length / Math.max(1, N)), k = 0, pos = [...loop[seg]];
  send({ t: 'join', map: MAP, hero: HEROES[i % HEROES.length], at: pos });
  const pace = 2.2 + (i % 4) * 0.9; // walk … jog
  const t0 = Date.now(); let pauseUntil = 0;
  while (Date.now() - t0 < SECS * 1000 && ws.readyState === 1) {
    await sleep(100);
    const now = Date.now();
    let target = race && next < race.length ? [race[next][0], pos[1], race[next][1]] : loop[(seg + 1) % loop.length];
    if (now < pauseUntil && !race) { send({ t: 'st', x: pos[0], y: pos[1], z: pos[2], r: 0, s: 0, dx: 0, dz: 1, f: 1 }); continue; }
    const dx = target[0] - pos[0], dz = target[2] - pos[2], d = Math.hypot(dx, dz), sp = race ? 5.5 : pace, step = sp * 0.1;
    if (d < step) { pos = [target[0], target[1] ?? pos[1], target[2]]; if (!race) { seg = (seg + 1) % loop.length; if (Math.random() < 0.06) { pauseUntil = now + 2500; send({ t: 'emote', clip: EMOTES[(i + k++) % EMOTES.length] }); } if (Math.random() < 0.03) send({ t: 'say', k: (i + k) % 10 }); } continue; }
    pos[0] += dx / d * step; pos[2] += dz / d * step; if (target[1] !== undefined && !race) pos[1] += (target[1] - pos[1]) * 0.2;
    send({ t: 'st', x: pos[0], y: pos[1], z: pos[2], r: Math.atan2(dx, dz), s: sp, dx: 0, dz: 1, f: 1 });
  }
  ws.close();
}
await Promise.all(students.map((a, i) => sleep(i * 300).then(() => bot(a, i)).catch(e => console.log('bot error', a.name, e.message))));
console.log('bots done');
