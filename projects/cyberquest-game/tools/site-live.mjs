// v54 phase 8 · «Сынып жарысы» live server: one room per class and island, several students on the island at once,
// each with their hero, racing to the five stations; a live leaderboard; the teacher starts and stops the race.
// Plain RFC 6455 WebSocket on the site's own http server (path /live): no extra packages, runs on any Node host
// (Cloud Run in phase 9). Same sign-in cookie and database as /api/* (tools/site-cf.mjs).
// Network: clients send their position at most 10×/s; the server checks speed and the island's walkable area,
// and sends one snapshot per room 10×/s with only the players that moved (a full one every 2 s); answers are
// checked here — the browser never receives the right option before it answers.
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { env } from './site-cf-env.mjs';
import { initSiteCf } from './site-cf.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = await import(pathToFileURL(path.join(ROOT, 'website', 'CyberQuest-v51', 'dist', 'client', 'academy', 'games', 'race-questions.js')).href);
const { RACE_ISLANDS, RACE_QUESTIONS, POINTS, inside } = DATA;
const HEROES = ['kai', 'aiko', 'ren', 'yuna'];
const MAX_ROOM = 40, TICK = 100, FULL_EVERY = 20, MAX_SPEED = 0.55; // image-widths per second (the client walks at .32)

// ---------------------------------------------------------------- tiny WebSocket
export function accept(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key || req.headers.upgrade?.toLowerCase() !== 'websocket') { socket.destroy(); return null; }
  const hash = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${hash}\r\n\r\n`);
  socket.setNoDelay(true);
  const ws = { open: true, onmessage: null, onclose: null, sent: 0,
    send(obj) { if (!this.open) return; const data = Buffer.from(JSON.stringify(obj)); socket.write(Buffer.concat([frameHead(0x1, data.length), data])); },
    close(code = 1000) { if (!this.open) return; this.open = false; const b = Buffer.alloc(2); b.writeUInt16BE(code); try { socket.write(Buffer.concat([frameHead(0x8, 2), b])); socket.end(); } catch { /* gone */ } this.onclose?.(); } };
  let buf = Buffer.alloc(0);
  socket.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    if (buf.length > 65536) return ws.close(1009);
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 0x0f, masked = buf[1] & 0x80; let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { ws.close(1009); return; }
      if (!masked) { ws.close(1002); return; } // browsers always mask
      if (buf.length < off + 4 + len) return;
      const mask = buf.subarray(off, off + 4), body = Buffer.from(buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
      buf = buf.subarray(off + 4 + len);
      if (op === 0x8) { ws.close(); return; }
      if (op === 0x9) { socket.write(Buffer.concat([frameHead(0xA, body.length), body])); continue; }
      if (op === 0x1) { let msg; try { msg = JSON.parse(body.toString('utf8')); } catch { continue; } try { ws.onmessage?.(msg); } catch (e) { console.error('live', e); } }
    }
  });
  const gone = () => { if (ws.open) { ws.open = false; ws.onclose?.(); } };
  socket.on('close', gone); socket.on('error', gone); socket.setTimeout(60000, () => ws.close(1001));
  return ws;
}
function frameHead(op, len) {
  if (len < 126) return Buffer.from([0x80 | op, len]);
  const b = Buffer.alloc(4); b[0] = 0x80 | op; b[1] = 126; b.writeUInt16BE(len, 2); return b;
}

// ---------------------------------------------------------------- who is this
export function signedIn(req) {
  const token = String(req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('cq_session='))?.slice(11);
  if (!token || !env.DB) return null;
  const db = env.DB.native, hash = crypto.createHash('sha256').update(token).digest('hex');
  const u = db.prepare('SELECT p.id,p.name FROM players p JOIN sessions s ON p.id=s.player_id WHERE s.token=? AND s.expires_at>?').get(hash, Date.now());
  if (!u) return null;
  const role = db.prepare('SELECT role FROM academy_profiles WHERE player_id=?').get(u.id)?.role || 'student';
  return { id: u.id, name: u.name, role };
}
export function classFor(user, classId) {
  const db = env.DB.native;
  const c = db.prepare('SELECT id,title,grade,owner_id FROM academy_classes WHERE id=?').get(classId);
  if (!c) return null;
  const host = c.owner_id === user.id;
  if (!host && !db.prepare('SELECT 1 FROM academy_members WHERE class_id=? AND player_id=?').get(classId, user.id)) return null;
  return { ...c, host };
}
export function myClasses(user) {
  const db = env.DB.native;
  return db.prepare(`SELECT c.id,c.title,c.grade,CASE WHEN c.owner_id=? THEN 1 ELSE 0 END AS host FROM academy_classes c
    WHERE c.owner_id=? OR c.id IN (SELECT class_id FROM academy_members WHERE player_id=?) ORDER BY c.created_at DESC`).all(user.id, user.id, user.id).map(r => ({ ...r }));
}

// ---------------------------------------------------------------- rooms
const rooms = new Map();
const shuffle = (n, seed) => [...Array(n).keys()].map(i => [i, Math.sin(seed * 9301 + i * 49297) * 233280 % 1]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
function room(key, cls, island) {
  let r = rooms.get(key);
  if (!r) { r = { key, classId: cls.id, title: cls.title, island, status: 'lobby', endsAt: 0, startedAt: 0, finishers: 0, players: new Map(), dirty: new Set(), tick: 0 }; rooms.set(key, r); }
  return r;
}
const pub = p => ({ id: p.id, name: p.name, hero: p.hero, host: p.host, online: p.sockets.size > 0, x: +p.x.toFixed(4), y: +p.y.toFixed(4), score: p.score, done: p.done.length, finished: p.finished || 0 });
const board = r => [...r.players.values()].filter(p => !p.host).sort((a, b) => b.score - a.score || (a.finished || 9e15) - (b.finished || 9e15) || a.name.localeCompare(b.name)).map(pub);
function broadcast(r, msg, except) { for (const p of r.players.values()) for (const ws of p.sockets) if (ws !== except) ws.send(msg); }
const sendBoard = r => broadcast(r, { t: 'board', rows: board(r) });
const status = r => ({ t: 'status', status: r.status, endsAt: r.endsAt, island: r.island, now: Date.now() });
function resetPlayer(p, isl) { const [sx, sy] = RACE_ISLANDS[isl].spawn; p.x = sx + (Math.random() - .5) * .08; p.y = sy + (Math.random() - .5) * .04; p.score = 0; p.done = []; p.tries = {}; p.asked = {}; p.finished = 0; p.cool = 0; }

function question(r, p, station) {
  const list = RACE_QUESTIONS[r.island];
  // every station gets a different question, and two classmates rarely get the same one at the same station
  const seed = [...(p.id + station)].reduce((a, ch) => a + ch.charCodeAt(0), 0), qi = (seed + station * 3) % list.length;
  const q = list[qi], order = shuffle(q.options.length, seed + qi);
  p.asked[station] = { qi, order, at: Date.now() };
  return { t: 'q', station, q: q.q, options: order.map(i => q.options[i]), tries: p.tries[station] || 0 };
}

function handle(r, p, ws, m) {
  const isl = RACE_ISLANDS[r.island], now = Date.now();
  if (m.t === 'pos' && !p.host) {
    const x = +m.x, y = +m.y; if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const dt = Math.max(0.05, (now - (p.at || now - 100)) / 1000), dist = Math.hypot(x - p.x, (y - p.y) * 9 / 16);
    if (dist / dt > MAX_SPEED || !inside(isl.walk, x, y)) { ws.send({ t: 'fix', x: p.x, y: p.y }); return; } // too fast or off the island
    p.x = x; p.y = y; p.at = now; r.dirty.add(p.id); return;
  }
  if (m.t === 'emote') { const e = ['👋', '🎉', '💪', '😄', '🔥', '👏'].includes(m.e) ? m.e : null; if (e && now - (p.emoteAt || 0) > 1500) { p.emoteAt = now; broadcast(r, { t: 'emote', id: p.id, e }); } return; }
  if (m.t === 'open' && !p.host) {
    const s = m.station | 0; if (r.status !== 'running') return ws.send({ t: 'toast', text: 'Жарыс әлі басталмады — мұғалімді күт.' });
    if (s < 0 || s > 4 || p.done.includes(s)) return;
    const [sx, sy] = isl.stations[s]; if (Math.hypot(sx - p.x, (sy - p.y) * 9 / 16) > .07) return ws.send({ t: 'toast', text: 'Станцияға жақынырақ кел.' });
    if (now < p.cool) return ws.send({ t: 'toast', text: 'Бір сәт күт…' });
    ws.send(question(r, p, s)); return;
  }
  if (m.t === 'answer' && !p.host) {
    const s = m.station | 0, a = p.asked[s]; if (r.status !== 'running' || !a || p.done.includes(s)) return;
    const q = RACE_QUESTIONS[r.island][a.qi], chosen = a.order[m.choice | 0], ok = chosen === q.answer;
    p.tries[s] = (p.tries[s] || 0) + 1; delete p.asked[s];
    let points = 0;
    if (ok) {
      const speed = Math.max(0, Math.round(POINTS.speedMax * (1 - Math.min(1, (now - a.at) / 20000))));
      points = (p.tries[s] === 1 ? POINTS.first : POINTS.second) + speed; p.score += points; p.done.push(s);
      if (p.done.length === 5) { p.finished = now; points += POINTS.finish[r.finishers] || 20; p.score += POINTS.finish[r.finishers] || 20; r.finishers++; broadcast(r, { t: 'finish', id: p.id, name: p.name, place: r.finishers }); }
    } else if (p.tries[s] >= 2) p.done.push(s); // second miss: the station closes with no points, the right answer is shown
    else p.cool = now + 3000;
    ws.send({ t: 'result', station: s, ok, points, score: p.score, closed: p.done.includes(s), right: (ok || p.tries[s] >= 2) ? a.order.indexOf(q.answer) : -1 });
    sendBoard(r); return;
  }
  if (p.host) { // the class's teacher
    if (m.t === 'start') { const min = [3, 5, 8].includes(m.minutes) ? m.minutes : 5; for (const q of r.players.values()) if (!q.host) resetPlayer(q, r.island); r.finishers = 0; r.status = 'running'; r.startedAt = now; r.endsAt = now + min * 60000; broadcast(r, status(r)); broadcast(r, { t: 'all', players: [...r.players.values()].map(pub) }); sendBoard(r); return; }
    if (m.t === 'stop') { r.status = 'done'; r.endsAt = now; broadcast(r, status(r)); sendBoard(r); return; }
    if (m.t === 'island' && RACE_ISLANDS[m.n] && r.status !== 'running') { r.island = m.n | 0; for (const q of r.players.values()) if (!q.host) resetPlayer(q, r.island); r.status = 'lobby'; broadcast(r, status(r)); broadcast(r, { t: 'all', players: [...r.players.values()].map(pub) }); sendBoard(r); return; }
  }
}

setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    r.tick++;
    if (r.status === 'running' && now >= r.endsAt) { r.status = 'done'; broadcast(r, status(r)); sendBoard(r); }
    const full = r.tick % FULL_EVERY === 0, list = full ? [...r.players.values()] : [...r.dirty].map(id => r.players.get(id)).filter(Boolean);
    r.dirty.clear();
    if (list.length) broadcast(r, { t: 'snap', full, p: list.filter(p => !p.host && p.sockets.size).map(p => [p.id, +p.x.toFixed(4), +p.y.toFixed(4)]) });
    // a student who dropped out keeps the score for 3 minutes (a page refresh, a weak school Wi-Fi), then leaves the board
    for (const p of r.players.values()) if (!p.sockets.size && now - p.offAt > 180000) { r.players.delete(p.id); sendBoard(r); }
    if (![...r.players.values()].some(p => p.sockets.size) && now - (r.emptyAt || now) > 30 * 60000) rooms.delete(r.key);
  }
}, TICK).unref();

// ---------------------------------------------------------------- attach to the site's http server
export function attachLive(server) {
  initSiteCf();
  server.on('upgrade', async (req, socket) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/world') { const { worldUpgrade } = await import('./site-world.mjs'); return worldUpgrade(req, socket); } // v55: the shared 3D world
    if (url.pathname !== '/live') { socket.destroy(); return; }
    const origin = req.headers.origin; // only our own pages may open the socket (CSWSH)
    if (!origin || new URL(origin).host !== req.headers.host) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.destroy(); return; }
    await initSiteCf();
    const user = signedIn(req);
    if (!user) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
    const ws = accept(req, socket); if (!ws) return;
    let r = null, p = null;
    ws.onmessage = m => {
      if (m.t === 'join' && !r) {
        const cls = classFor(user, String(m.classId || '')); if (!cls) { ws.send({ t: 'error', text: 'Бұл сыныпқа рұқсат жоқ.' }); return ws.close(4003); }
        const island = RACE_ISLANDS[m.island] ? m.island | 0 : 1, key = cls.id;
        r = room(key, cls, island);
        if ([...r.players.values()].filter(q => q.sockets.size).length >= MAX_ROOM && !r.players.has(user.id)) { ws.send({ t: 'error', text: 'Бөлме толы (40 адам).' }); return ws.close(4004); }
        p = r.players.get(user.id);
        if (!p) { p = { id: user.id, name: user.name, host: cls.host, hero: HEROES.includes(m.hero) ? m.hero : 'kai', sockets: new Set() }; resetPlayer(p, r.island); r.players.set(user.id, p); }
        else if (HEROES.includes(m.hero)) p.hero = m.hero;
        p.sockets.add(ws);
        ws.send({ t: 'hello', you: { id: user.id, name: user.name, host: cls.host }, room: { title: cls.title, island: r.island, status: r.status, endsAt: r.endsAt, now: Date.now() }, players: [...r.players.values()].map(pub), rows: board(r), done: p.done });
        broadcast(r, { t: 'join', p: pub(p) }, ws); sendBoard(r);
        return;
      }
      if (r && p) handle(r, p, ws, m);
    };
    ws.onclose = () => {
      if (!r || !p) return;
      p.sockets.delete(ws);
      if (!p.sockets.size) { p.offAt = Date.now(); broadcast(r, { t: 'leave', id: p.id }); sendBoard(r); if (![...r.players.values()].some(q => q.sockets.size)) r.emptyAt = Date.now(); }
    };
  });
}

/** GET /api/live — the signed-in user's classes for the race page (401 when signed out) */
export async function handleLiveApi(req, res) {
  if (!req.url.startsWith('/api/live')) return false;
  await initSiteCf();
  const user = signedIn(req), out = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  if (!user) { out(200, { user: null }); return true; }
  const classes = myClasses(user).map(c => ({ ...c, live: rooms.get(c.id) ? { status: rooms.get(c.id).status, island: rooms.get(c.id).island, online: [...rooms.get(c.id).players.values()].filter(p => p.sockets.size).length } : null }));
  out(200, { user: { id: user.id, name: user.name, role: user.role }, classes });
  return true;
}
