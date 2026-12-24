// v55 · the shared 3D world: classmates in the same city / chapter see each other, move, emote and race together.
// WebSocket /world on the site's own server (same cookie sign-in and Origin check as /live, tools/site-live.mjs).
// Room = class × map ("city", "ch1"…"ch10", "mask"). Only members of the class (and its teacher) enter; a player
// without a class plays alone. Children's safety: no free text — only preset phrases and emotes.
// Network budget: clients send their state ≤ 10×/s; the server sends each player, 10×/s, only the classmates within
// INTEREST metres that changed (+ a full refresh every 2 s), and tells them when someone leaves their range.
import { accept, signedIn, myClasses, classFor } from './site-live.mjs';
import { initSiteCf } from './site-cf.mjs';
import { maskRound } from './site-mask.mjs';
import { saveMaskRound } from './site-mask-report.mjs';

export const MAPS = ['city', 'mask', ...Array.from({ length: 10 }, (_, i) => `ch${i + 1}`)];
export const HEROES = ['kai', 'aiko', 'ren', 'yuna', 'mask'];
/** one-shot clips a player may show to others (the game's emote wheel) */
const EMOTES = new Set(['wave', 'clap', 'cheer', 'dance', 'salute', 'thumbs_up', 'laugh', 'bow', 'jump', 'point', 'shrug', 'think', 'victory', 'facepalm', 'hiphop', 'samba', 'breakdance', 'agree', 'disagree']);
/** the preset phrases (the client has the same list, by index) */
export const PHRASES = ['Сәлем!', 'Маған ере жүр!', 'Осында кел!', 'Көмектес!', 'Рахмет!', 'Жарайсың!', 'Күте тұр', 'Дайынмын!', 'Кеттік!', 'Байқа!'];
const MAX_ROOM = 30, TICK = 100, FULL_EVERY = 20, INTEREST = 80, INTEREST2 = INTEREST * INTEREST;
const SPEED_FOOT = 14, SPEED_CAR = 60; // m/s with slack (sprint ≈ 7, hover cars ≈ 35)
const BOUNDS = { x0: -130, x1: 130, z0: -90, z1: 180, y0: -320, y1: 200 };
// flags in st.f: 1 grounded · 2 crouch · 4 armed · 8 in a car · 16 sliding · 32 away (film / menu) · 64 hidden (first person)

const rooms = new Map();
const q2 = v => Math.round(v * 100) / 100;
const pubState = p => [p.id, q2(p.x), q2(p.y), q2(p.z), q2(p.r), q2(p.s), q2(p.dx), q2(p.dz), p.f];
const pubInfo = p => ({ id: p.id, name: p.name, hero: p.hero, host: p.host, st: pubState(p) });
const online = r => [...r.players.values()].filter(p => p.sockets.size);
function send(p, msg) { for (const ws of p.sockets) ws.send(msg); }
export function broadcast(r, msg, except) { for (const p of r.players.values()) if (p.id !== except) send(p, msg); }

function room(cls, map) {
  const key = `${cls.id}:${map}`;
  let r = rooms.get(key);
  if (!r) { r = { key, classId: cls.id, title: cls.title, map, players: new Map(), tick: 0, race: null, mask: null }; rooms.set(key, r); if (map === 'mask') r.mask = maskRound(r, { send, broadcast, online, onEnd: maskEnded }); }
  return r;
}

// ---------------------------------------------------------------- the city race (checkpoints are sent by the host
// from the game's own street map; the server keeps them and judges every pass by the positions it already trusts)
function raceStart(r, host, points, minutes) {
  const cps = (Array.isArray(points) ? points : []).slice(0, 12).map(c => ({ x: +c[0], z: +c[1] })).filter(c => Number.isFinite(c.x) && Number.isFinite(c.z) && c.x > BOUNDS.x0 && c.x < BOUNDS.x1 && c.z > BOUNDS.z0 && c.z < BOUNDS.z1);
  if (cps.length < 3) return send(host, { t: 'toast', text: 'Жарыс бағыты тым қысқа.' });
  const now = Date.now();
  r.race = { cps, startsAt: now + 4000, endsAt: now + 4000 + Math.min(10, Math.max(2, minutes | 0 || 4)) * 60000, next: new Map(), done: [], by: host.id };
  broadcast(r, { t: 'race', cps: cps.map(c => [c.x, c.z]), startsAt: r.race.startsAt, endsAt: r.race.endsAt, now });
}
function raceCheck(r, p) {
  const race = r.race; if (!race || Date.now() < race.startsAt || race.done.includes(p.id)) return;
  const i = race.next.get(p.id) || 0, c = race.cps[i]; if (!c) return;
  if ((p.x - c.x) ** 2 + (p.z - c.z) ** 2 > 7 * 7) return;
  race.next.set(p.id, i + 1);
  if (i + 1 >= race.cps.length) { race.done.push(p.id); broadcast(r, { t: 'raceFinish', id: p.id, name: p.name, place: race.done.length, ms: Date.now() - race.startsAt }); }
  else send(p, { t: 'cp', i: i + 1 });
  raceBoard(r);
}
function raceBoard(r) {
  const race = r.race; if (!race) return;
  const rows = online(r).filter(p => !p.host).map(p => ({ id: p.id, name: p.name, hero: p.hero, cp: race.next.get(p.id) || 0, place: race.done.indexOf(p.id) + 1 || 0 }))
    .sort((a, b) => (a.place || 99) - (b.place || 99) || b.cp - a.cp || a.name.localeCompare(b.name));
  broadcast(r, { t: 'raceBoard', rows, total: race.cps.length });
}

// ---------------------------------------------------------------- «Маскты тап» round reports (XP + the teacher's cabinet)
function maskEnded(r, end) {
  try { saveMaskRound(r, end); } catch (e) { console.error('mask report', e.message); }
}

// ---------------------------------------------------------------- messages
function handle(r, p, ws, m) {
  const now = Date.now();
  if (m.t === 'st') {
    const x = +m.x, y = +m.y, z = +m.z; if (![x, y, z].every(Number.isFinite)) return;
    if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1 || y < BOUNDS.y0 || y > BOUNDS.y1) return ws.send({ t: 'fix', x: p.x, y: p.y, z: p.z });
    const dt = Math.max(0.05, (now - (p.at || now - 100)) / 1000), d = Math.hypot(x - p.x, z - p.z);
    const f = m.f | 0, cap = (f & 8 && r.map !== 'mask' ? SPEED_CAR : SPEED_FOOT) * dt + 1.5; // «Маскты тап» is played on foot
    // dt is measured by the server, so a pause (hidden tab, slow Wi-Fi) widens the allowance by itself
    if (p.at && d > cap && !(p.tpOk > now)) return ws.send({ t: 'fix', x: p.x, y: p.y, z: p.z });
    if (r.mask?.frozen(p)) return; // a hacked player stands still until the freeze ends
    Object.assign(p, { x, y, z, r: +m.r || 0, s: Math.min(40, Math.abs(+m.s || 0)), dx: Math.max(-1, Math.min(1, +m.dx || 0)), dz: Math.max(-1, Math.min(1, +m.dz || 0)), f, at: now });
    p.dirty = true; raceCheck(r, p); return;
  }
  if (m.t === 'tp') { // the game moved the player (chapter start, a film, a car): allowed now and then, never in «Маскты тап»
    if (r.map === 'mask' || (r.race && !p.host) || now - (p.tpAt || 0) < 2500) return; // no shortcuts during a race
    p.tpAt = now; p.tpOk = now + 1500; return;
  }
  if (m.t === 'emote') { if (EMOTES.has(m.clip) && now - (p.emoteAt || 0) > 1200) { p.emoteAt = now; broadcast(r, { t: 'emote', id: p.id, clip: m.clip }, p.id); } return; }
  if (m.t === 'say') { const k = m.k | 0; if (PHRASES[k] && now - (p.sayAt || 0) > 2000) { p.sayAt = now; broadcast(r, { t: 'say', id: p.id, k }); } return; }
  if (m.t === 'hero') { if (HEROES.includes(m.hero) && (!r.mask || r.mask.canHero(p, m.hero))) { p.hero = m.hero; broadcast(r, { t: 'hero', id: p.id, hero: p.hero }); } return; }
  if (m.t === 'raceStart') { if (p.host || !online(r).some(q => q.host)) { if (r.race && now < r.race.endsAt) return; raceStart(r, p, m.cps, m.minutes); raceBoard(r); } return; }
  if (m.t === 'raceStop') { if (r.race && (p.host || r.race.by === p.id)) { r.race = null; broadcast(r, { t: 'race', cps: null }); } return; }
  if (r.mask) r.mask.handle(p, ws, m);
}

setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    r.tick++;
    const full = r.tick % FULL_EVERY === 0, on = online(r);
    for (const me of on) {
      const seen = me.seen || (me.seen = new Set()), rows = [], gone = [];
      for (const o of on) {
        if (o === me) continue;
        const near = (o.x - me.x) ** 2 + (o.z - me.z) ** 2 < INTEREST2 || r.map === 'mask'; // in «Маскты тап» everyone sees everyone
        if (near) { if (!seen.has(o.id)) { seen.add(o.id); rows.push(pubState(o)); } else if (o.dirty || full) rows.push(pubState(o)); }
        else if (seen.has(o.id)) { seen.delete(o.id); gone.push(o.id); }
      }
      for (const id of seen) if (!r.players.get(id)?.sockets.size) { seen.delete(id); gone.push(id); }
      if (rows.length || gone.length) send(me, { t: 'snap', p: rows, ...(gone.length ? { gone } : {}) });
    }
    for (const p of r.players.values()) p.dirty = false;
    if (r.race && now > r.race.endsAt) { broadcast(r, { t: 'raceEnd', places: r.race.done }); r.race = null; }
    r.mask?.tick(now);
    for (const p of r.players.values()) if (!p.sockets.size && now - p.offAt > (r.map === 'mask' ? 120000 : 15000)) r.players.delete(p.id);
    if (!r.players.size) rooms.delete(r.key);
  }
}, TICK).unref();

export async function worldUpgrade(req, socket) {
  const origin = req.headers.origin; // only our own pages may open the socket (CSWSH)
  if (!origin || new URL(origin).host !== req.headers.host) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.destroy(); return; }
  await initSiteCf();
  const user = signedIn(req);
  if (!user) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
  const ws = accept(req, socket); if (!ws) return;
  let r = null, p = null;
  ws.onmessage = m => {
    if (m.t === 'ping') return ws.send({ t: 'pong', at: m.at });
    if (m.t === 'join' && !r) {
      const map = MAPS.includes(m.map) ? m.map : 'city';
      const classes = myClasses(user), cls = (m.classId && classFor(user, String(m.classId))) || (classes[0] && classFor(user, classes[0].id));
      if (!cls) { ws.send({ t: 'solo', text: 'Сыныпқа қосылсаң, сыныптастарыңмен бірге ойнайсың.' }); return ws.close(4001); }
      r = room(cls, map);
      if (online(r).length >= MAX_ROOM && !r.players.get(user.id)?.sockets.size) { ws.send({ t: 'error', text: `Бөлме толы (${MAX_ROOM} адам).` }); r = null; return ws.close(4004); }
      p = r.players.get(user.id);
      const hero = HEROES.includes(m.hero) ? m.hero : 'kai', at = Array.isArray(m.at) ? m.at.map(Number) : [0, 0, 0];
      if (!p) { p = { id: user.id, name: user.name, host: !!cls.host, hero, sockets: new Set(), x: at[0] || 0, y: at[1] || 0, z: at[2] || 0, r: 0, s: 0, dx: 0, dz: 0, f: 1, tpOk: Date.now() + 3000 }; r.players.set(user.id, p); }
      else { if (!r.mask || r.mask.canHero(p, hero)) p.hero = hero; p.tpOk = Date.now() + 3000; }
      p.seen = new Set(); p.sockets.add(ws);
      ws.send({ t: 'welcome', you: { id: user.id, name: user.name, host: p.host }, room: { title: cls.title, map, max: MAX_ROOM }, players: online(r).filter(q => q !== p).map(pubInfo), phrases: PHRASES,
        race: r.race ? { cps: r.race.cps.map(c => [c.x, c.z]), startsAt: r.race.startsAt, endsAt: r.race.endsAt, now: Date.now(), next: r.race.next.get(p.id) || 0 } : null });
      broadcast(r, { t: 'join', p: pubInfo(p) }, p.id);
      r.mask?.joined(p);
      return;
    }
    if (r && p) handle(r, p, ws, m);
  };
  ws.onclose = () => {
    if (!r || !p) return;
    p.sockets.delete(ws);
    if (!p.sockets.size) { p.offAt = Date.now(); broadcast(r, { t: 'leave', id: p.id }); r.mask?.left(p); }
  };
}

/** for tests */
export const _rooms = rooms;
