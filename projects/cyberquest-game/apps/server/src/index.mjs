// CyberQuest local server: accounts, sessions and profile saves on SQLite.
// Runs on http://127.0.0.1:5190; the game dev server proxies /api to it.
// Passwords: scrypt with a per-user salt. Sessions: random token, only its SHA-256 is stored, HttpOnly SameSite cookie.
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import { z } from 'zod';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tierForAge, pointsOf, weekOf, badNick } from './rules.mjs';

const scryptAsync = promisify(scrypt);
const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.CQ_DATA || path.join(here, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const PORT = Number(process.env.CQ_API_PORT || 5190);
const COOKIE = 'cq_session', SESSION_DAYS = 30;
const defaults = JSON.parse(fs.readFileSync(path.join(here, '..', '..', '..', 'content', 'profile-default.json'), 'utf8'));

// ---------- database ----------
const db = new DatabaseSync(path.join(dataDir, 'cyberquest.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, nickname TEXT NOT NULL,
    pass_hash BLOB NOT NULL, salt BLOB NOT NULL, age_group TEXT NOT NULL, tier INTEGER NOT NULL,
    class_code TEXT, created_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL);
  -- M10 meta
  CREATE TABLE IF NOT EXISTS scores (user_id INTEGER PRIMARY KEY, points INTEGER NOT NULL, week TEXT NOT NULL, week_base INTEGER NOT NULL, updated_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS friends (a INTEGER NOT NULL, b INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (a, b));
  CREATE TABLE IF NOT EXISTS classes (code TEXT PRIMARY KEY, teacher_id INTEGER NOT NULL UNIQUE, created_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS certificates (code TEXT PRIMARY KEY, user_id INTEGER NOT NULL, tier INTEGER NOT NULL, nickname TEXT NOT NULL, issued_at INTEGER NOT NULL, UNIQUE (user_id, tier));
  CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, reward TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL);
`);
// columns added after M2 (SQLite has no ADD COLUMN IF NOT EXISTS)
for (const [col, def] of [['role', "TEXT NOT NULL DEFAULT 'student'"], ['last_seen', 'INTEGER NOT NULL DEFAULT 0']]) {
  try { db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`); } catch { /* already there */ }
}
// seeded news (broadcast mail, user_id NULL)
if (!db.prepare("SELECT 1 FROM mail WHERE kind = 'news' LIMIT 1").get()) {
  const add = db.prepare("INSERT INTO mail (user_id, kind, title, body, reward, created_at) VALUES (NULL, 'news', ?, ?, ?, ?)");
  add.run('Финал ашылды!', '10-бөлім «Бетперденің ар жағында» енді барлық деңгейде ойналады. MASK-ты заң алдында әшкерелеп, сертификатыңды ал.', JSON.stringify({ diamonds: 10 }), Date.now());
  add.run('Рейтинг пен достар', 'Енді қала рейтингі, апталық жарыс және достар тізімі бар. Досыңды лақап аты арқылы қос!', JSON.stringify({ tokens: 2 }), Date.now());
}
const q = {
  userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
  userById: db.prepare('SELECT * FROM users WHERE id = ?'),
  insertUser: db.prepare('INSERT INTO users (email, nickname, pass_hash, salt, age_group, tier, class_code, created_at) VALUES (?,?,?,?,?,?,?,?)'),
  insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)'),
  session: db.prepare('SELECT * FROM sessions WHERE token_hash = ?'),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
  purgeSessions: db.prepare('DELETE FROM sessions WHERE expires_at < ?'),
  profile: db.prepare('SELECT data, rev FROM profiles WHERE user_id = ?'),
  insertProfile: db.prepare('INSERT INTO profiles (user_id, data, rev, updated_at) VALUES (?,?,1,?)'),
  saveProfile: db.prepare('UPDATE profiles SET data = ?, rev = rev + 1, updated_at = ? WHERE user_id = ? AND rev = ?'),
  setTier: db.prepare('UPDATE users SET tier = ? WHERE id = ?'),
  classByCode: db.prepare('SELECT * FROM classes WHERE code = ?'),
  insertClass: db.prepare('INSERT INTO classes (code, teacher_id, created_at) VALUES (?,?,?)'),
  seen: db.prepare('UPDATE users SET last_seen = ? WHERE id = ?'),
  score: db.prepare('SELECT * FROM scores WHERE user_id = ?'),
  upsertScore: db.prepare('INSERT INTO scores (user_id, points, week, week_base, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET points = excluded.points, week = excluded.week, week_base = excluded.week_base, updated_at = excluded.updated_at'),
};

// ---------- helpers ----------
const hashPassword = (password, salt) => scryptAsync(password.normalize('NFKC'), salt, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 });
const sha = s => createHash('sha256').update(s).digest('hex');
/** age → age group and story tier (self-declared; not verified parental control) */
const publicUser = u => ({ id: u.id, nickname: u.nickname, email: u.email, tier: u.tier, ageGroup: u.age_group, classCode: u.class_code, role: u.role || 'student' });
const newProfile = (nickname, tier) => ({ ...structuredClone(defaults), nickname, tier, createdAt: Date.now() });

// simple in-memory rate limit for the auth routes
const attempts = new Map();
function limited(key, max = 10, windowMs = 5 * 60_000) {
  const now = Date.now(), a = (attempts.get(key) || []).filter(t => now - t < windowMs);
  a.push(now); attempts.set(key, a);
  return a.length > max;
}

const shownNick = (id, n) => (badNick(n) ? `Детектив #${id}` : n);

const Register = z.object({
  nickname: z.string().trim().min(2).max(20),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(8).max(72),
  age: z.number().int().min(5).max(120),
  classCode: z.string().trim().max(24).optional(),
  role: z.enum(['student', 'teacher']).optional(),
});
const Login = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) });
const Profile = z.object({
  nickname: z.string().min(2).max(20), tier: z.number().int().min(1).max(3),
  level: z.number().int().min(1).max(999), xp: z.number().min(0),
  gold: z.number().int().min(0).max(1e9), diamonds: z.number().int().min(0).max(1e9), tokens: z.number().int().min(0).max(1e9),
}).passthrough();

// fix G4: `--purge-tests` (or CQ_PURGE_TESTS=1) removes the throw-away accounts made by the test scripts (…@cq.local)
if (process.argv.includes('--purge-tests') || process.env.CQ_PURGE_TESTS === '1') {
  const ids = db.prepare("SELECT id FROM users WHERE email LIKE '%@cq.local'").all().map(r => r.id);
  for (const id of ids) {
    for (const sql of ['DELETE FROM sessions WHERE user_id = ?', 'DELETE FROM profiles WHERE user_id = ?', 'DELETE FROM scores WHERE user_id = ?', 'DELETE FROM certificates WHERE user_id = ?', 'DELETE FROM mail WHERE user_id = ?', 'DELETE FROM friends WHERE a = ? OR b = ?', 'DELETE FROM classes WHERE teacher_id = ?', 'DELETE FROM users WHERE id = ?'])
      db.prepare(sql).run(...(sql.includes('a = ? OR b = ?') ? [id, id] : [id]));
  }
  console.log(`purged ${ids.length} test accounts`);
  if (process.argv.includes('--purge-only')) process.exit(0); // npm run purge-tests
}

const app = Fastify({ logger: { level: 'warn' }, bodyLimit: 128 * 1024 });
await app.register(cookie);

// M12 embedding: the game normally reaches the API on its own origin (a reverse proxy maps <game>/api → this server).
// For a game hosted on another origin list it in CQ_ORIGINS (comma separated) and set CQ_CROSS_SITE=1 behind HTTPS so
// the session cookie is sent cross-site (SameSite=None; Secure). Nothing is allowed cross-origin by default.
const ORIGINS = new Set((process.env.CQ_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean));
const CROSS_SITE = process.env.CQ_CROSS_SITE === '1';
app.addHook('onRequest', async (req, reply) => {
  const o = req.headers.origin; if (!o || !ORIGINS.has(o)) return;
  reply.header('Access-Control-Allow-Origin', o).header('Vary', 'Origin').header('Access-Control-Allow-Credentials', 'true');
  if (req.method === 'OPTIONS') { reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE').header('Access-Control-Allow-Headers', 'Content-Type').header('Access-Control-Max-Age', '600').code(204).send(); }
});

async function startSession(reply, userId) {
  const token = randomBytes(32).toString('base64url');
  q.insertSession.run(sha(token), userId, Date.now() + SESSION_DAYS * 864e5);
  reply.setCookie(COOKIE, token, { httpOnly: true, sameSite: CROSS_SITE ? 'none' : 'lax', secure: CROSS_SITE, path: '/', maxAge: SESSION_DAYS * 86400 });
}
function currentUser(req) {
  const token = req.cookies[COOKIE]; if (!token) return null;
  const s = q.session.get(sha(token));
  if (!s || s.expires_at < Date.now()) return null;
  return q.userById.get(s.user_id) || null;
}
const fail = (reply, code, error) => reply.code(code).send({ error });

app.get('/api/health', () => ({ ok: true, name: 'cyberquest-server', version: '0.2.0' }));

app.post('/api/auth/register', async (req, reply) => {
  if (limited('reg:' + req.ip, 8)) return fail(reply, 429, 'Тым көп әрекет. Бірнеше минуттан кейін қайталаңыз.');
  const p = Register.safeParse(req.body);
  if (!p.success) return fail(reply, 400, 'Деректер дұрыс емес: лақап ат 2–20 таңба, құпиясөз кемінде 8 таңба, жас 5–120.');
  const { nickname, email, password, age, classCode, role = 'student' } = p.data;
  if (q.userByEmail.get(email)) return fail(reply, 409, 'Бұл поштамен аккаунт бар. Кіріп көріңіз.');
  if (badNick(nickname)) return fail(reply, 400, 'Бұл лақап атқа рұқсат жоқ. Басқасын ойлап тап.');
  if (role === 'teacher' && age < 18) return fail(reply, 400, 'Мұғалім не ата-ана аккаунты тек ересектерге (18+).');
  const code = classCode ? classCode.toUpperCase() : null;
  if (role === 'student' && code && !q.classByCode.get(code)) return fail(reply, 400, 'Мұндай сынып коды жоқ. Мұғалімнен кодты қайта сұраңыз.');
  const salt = randomBytes(16), hash = await hashPassword(password, salt), { group, tier } = tierForAge(age);
  const r = q.insertUser.run(email, nickname, hash, salt, group, tier, role === 'student' ? code : null, Date.now());
  const id = Number(r.lastInsertRowid);
  if (role === 'teacher') {
    let c; do c = 'CQ-' + randomBytes(3).toString('hex').toUpperCase(); while (q.classByCode.get(c));
    q.insertClass.run(c, id, Date.now()); db.prepare("UPDATE users SET role = 'teacher', class_code = ? WHERE id = ?").run(c, id);
  }
  const profile = newProfile(nickname, tier);
  q.insertProfile.run(id, JSON.stringify(profile), Date.now());
  await startSession(reply, id);
  return { user: publicUser(q.userById.get(id)), profile, rev: 1 };
});

app.post('/api/auth/login', async (req, reply) => {
  if (limited('login:' + req.ip)) return fail(reply, 429, 'Тым көп әрекет. Бірнеше минуттан кейін қайталаңыз.');
  const p = Login.safeParse(req.body);
  if (!p.success) return fail(reply, 400, 'Пошта немесе құпиясөз дұрыс емес.');
  const u = q.userByEmail.get(p.data.email);
  // hash even when the user does not exist, so timing does not reveal which emails are registered
  const hash = await hashPassword(p.data.password, u ? u.salt : Buffer.alloc(16));
  if (!u || !timingSafeEqual(hash, Buffer.from(u.pass_hash))) return fail(reply, 401, 'Пошта немесе құпиясөз дұрыс емес.');
  q.purgeSessions.run(Date.now());
  await startSession(reply, u.id);
  const row = q.profile.get(u.id);
  return { user: publicUser(u), profile: JSON.parse(row.data), rev: row.rev };
});

app.post('/api/auth/logout', (req, reply) => {
  const token = req.cookies[COOKIE]; if (token) q.deleteSession.run(sha(token));
  reply.clearCookie(COOKIE, { path: '/' });
  return { ok: true };
});

app.get('/api/me', (req, reply) => {
  const u = currentUser(req); if (!u) return { user: null };
  q.seen.run(Date.now(), u.id);
  const row = q.profile.get(u.id);
  return { user: publicUser(u), profile: JSON.parse(row.data), rev: row.rev };
});

app.put('/api/profile', (req, reply) => {
  const u = currentUser(req); if (!u) return fail(reply, 401, 'Алдымен кіріңіз.');
  const body = z.object({ profile: Profile, rev: z.number().int().min(1) }).safeParse(req.body);
  if (!body.success) return fail(reply, 400, 'Профиль деректері дұрыс емес.');
  const profile = { ...body.data.profile, tier: Math.min(body.data.profile.tier, 3) };
  const r = q.saveProfile.run(JSON.stringify(profile), Date.now(), u.id, body.data.rev);
  if (r.changes === 0) { const row = q.profile.get(u.id); return reply.code(409).send({ error: 'Профиль басқа жерде өзгерген.', profile: JSON.parse(row.data), rev: row.rev }); }
  if (profile.tier !== u.tier) q.setTier.run(profile.tier, u.id);
  q.seen.run(Date.now(), u.id); updateScore(u.id, profile);
  return { ok: true, rev: body.data.rev + 1 };
});

// ================================================================ M10 meta: leaderboard, friends, mail, teacher, certificates
/** points are computed here from the saved profile — the client never sends a score */
/** `backfill`: an account saved before M10 starts its weekly race from its current points; a new one from 0 */
function updateScore(userId, profile, backfill = false) {
  const pts = pointsOf(profile), old = q.score.get(userId), wk = weekOf();
  const base = !old ? (backfill ? pts : 0) : old.week !== wk ? old.points : old.week_base;
  q.upsertScore.run(userId, pts, wk, Math.min(base, pts), Date.now());
}
// backfill scores for accounts saved before M10
for (const row of db.prepare('SELECT user_id, data FROM profiles WHERE user_id NOT IN (SELECT user_id FROM scores)').all()) { try { updateScore(row.user_id, JSON.parse(row.data), true); } catch { /* bad row */ } }

const ONLINE_MS = 2 * 60_000;
const friendIds = id => db.prepare("SELECT CASE WHEN a = ? THEN b ELSE a END AS id FROM friends WHERE (a = ? OR b = ?) AND status = 'ok'").all(id, id, id).map(r => r.id);
const auth = (req, reply) => { const u = currentUser(req); if (!u) { fail(reply, 401, 'Алдымен кіріңіз.'); return null; } return u; };

// M12 diagnostics: client error reports (no personal data: message, stack, page path, browser) → data/client-errors.log
const ClientError = z.object({ msg: z.string().max(500), stack: z.string().max(4000).optional(), where: z.string().max(200).optional(), ua: z.string().max(300).optional(), build: z.string().max(40).optional() });
const errorLog = path.join(dataDir, 'client-errors.log');
app.post('/api/log', (req, reply) => {
  if (limited('log:' + req.ip, 30)) return reply.code(429).send({ error: 'Тым көп хабар' });
  const b = ClientError.safeParse(req.body); if (!b.success) return reply.code(400).send({ error: 'Қате дерек' });
  try { if (fs.existsSync(errorLog) && fs.statSync(errorLog).size > 2 * 1024 * 1024) fs.renameSync(errorLog, errorLog + '.1'); } catch { /* rotate best effort */ }
  fs.appendFileSync(errorLog, JSON.stringify({ t: new Date().toISOString(), ...b.data }) + '\n');
  return { ok: true };
});
app.post('/api/ping', (req, reply) => { const u = auth(req, reply); if (!u) return; q.seen.run(Date.now(), u.id); return { ok: true }; });

app.get('/api/leaderboard', (req, reply) => {
  const u = auth(req, reply); if (!u) return;
  const scope = String(req.query?.scope || 'all'), week = scope === 'week', wk = weekOf();
  let where = "u.role = 'student'"; const args = [];
  if (scope === 'friends') { const ids = [...friendIds(u.id), u.id]; where += ` AND u.id IN (${ids.map(() => '?').join(',')})`; args.push(...ids); }
  if (scope === 'class') { if (!u.class_code) return { scope, rows: [], me: null, total: 0, note: 'Сен сыныпқа қосылмағансың.' }; where += ' AND u.class_code = ?'; args.push(u.class_code); }
  const val = week ? 'CASE WHEN s.week = ? THEN s.points - s.week_base ELSE 0 END' : 's.points';
  const rows = db.prepare(`SELECT u.id, u.nickname, u.tier, ${val} AS points FROM scores s JOIN users u ON u.id = s.user_id WHERE ${where} ORDER BY points DESC, s.updated_at ASC`).all(...(week ? [wk] : []), ...args);
  const list = rows.map((r, i) => ({ rank: i + 1, id: r.id, nickname: shownNick(r.id, r.nickname), tier: r.tier, points: r.points, me: r.id === u.id }));
  return { scope, rows: list.slice(0, 50), me: list.find(r => r.me) || null, total: list.length };
});

app.get('/api/friends', (req, reply) => {
  const u = auth(req, reply); if (!u) return;
  const rows = db.prepare('SELECT f.a, f.b, f.status, u.id, u.nickname, u.tier, u.last_seen, s.points FROM friends f JOIN users u ON u.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END LEFT JOIN scores s ON s.user_id = u.id WHERE f.a = ? OR f.b = ?').all(u.id, u.id, u.id);
  const now = Date.now();
  return {
    friends: rows.filter(r => r.status === 'ok').map(r => ({ id: r.id, nickname: r.nickname, tier: r.tier, points: r.points || 0, online: now - r.last_seen < ONLINE_MS })),
    incoming: rows.filter(r => r.status === 'pending' && r.b === u.id).map(r => ({ id: r.id, nickname: r.nickname })),
    outgoing: rows.filter(r => r.status === 'pending' && r.a === u.id).map(r => ({ id: r.id, nickname: r.nickname })),
  };
});
app.post('/api/friends', (req, reply) => {
  const u = auth(req, reply); if (!u) return;
  if (limited('friend:' + u.id, 20, 60 * 60_000)) return fail(reply, 429, 'Бір сағатта тым көп сұраныс.');
  const b = z.object({ nickname: z.string().trim().min(2).max(20) }).safeParse(req.body); if (!b.success) return fail(reply, 400, 'Лақап ат 2–20 таңба.');
  const other = db.prepare("SELECT id, nickname FROM users WHERE nickname = ? COLLATE NOCASE AND role = 'student' AND id != ?").get(b.data.nickname, u.id);
  if (!other) return fail(reply, 404, 'Мұндай ойыншы табылмады.');
  const ex = db.prepare('SELECT * FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').get(u.id, other.id, other.id, u.id);
  if (ex?.status === 'ok') return fail(reply, 409, 'Ол сенің досың.');
  if (ex && ex.a === other.id) { db.prepare("UPDATE friends SET status = 'ok' WHERE a = ? AND b = ?").run(other.id, u.id); return { ok: true, status: 'ok' }; } // they asked first
  if (ex) return fail(reply, 409, 'Сұраныс жіберілген.');
  db.prepare("INSERT INTO friends (a, b, status, created_at) VALUES (?,?,'pending',?)").run(u.id, other.id, Date.now());
  db.prepare("INSERT INTO mail (user_id, kind, title, body, reward, created_at) VALUES (?, 'friend', ?, ?, '{}', ?)").run(other.id, 'Достық сұранысы', `${u.nickname} сені досы болуға шақырады. «Достар» бөлімінде қабылда не бас тарт.`, Date.now());
  return { ok: true, status: 'pending' };
});
app.post('/api/friends/:id/accept', (req, reply) => {
  const u = auth(req, reply); if (!u) return;
  const r = db.prepare("UPDATE friends SET status = 'ok' WHERE a = ? AND b = ? AND status = 'pending'").run(Number(req.params.id), u.id);
  return r.changes ? { ok: true } : fail(reply, 404, 'Сұраныс табылмады.');
});
app.delete('/api/friends/:id', (req, reply) => {
  const u = auth(req, reply); if (!u) return; const id = Number(req.params.id);
  db.prepare('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').run(u.id, id, id, u.id); return { ok: true };
});

app.get('/api/mail', (req, reply) => {
  const u = auth(req, reply); if (!u) return;
  const rows = db.prepare('SELECT id, kind, title, body, reward, created_at FROM mail WHERE (user_id IS NULL AND created_at >= ?) OR user_id = ? ORDER BY created_at DESC LIMIT 40').all(u.created_at - 30 * 864e5, u.id);
  return { mail: rows.map(m => ({ id: 's' + m.id, kind: m.kind, title: m.title, body: m.body, reward: JSON.parse(m.reward), at: m.created_at })) };
});

/** teacher / parent view: only students who joined this teacher's class code; no emails */
app.get('/api/teacher/class', (req, reply) => {
  const u = auth(req, reply); if (!u) return;
  if (u.role !== 'teacher') return fail(reply, 403, 'Бұл бет тек мұғалім не ата-ана аккаунтына.');
  const now = Date.now();
  const rows = db.prepare("SELECT u.id, u.nickname, u.tier, u.last_seen, p.data, s.points FROM users u JOIN profiles p ON p.user_id = u.id LEFT JOIN scores s ON s.user_id = u.id WHERE u.class_code = ? AND u.role = 'student' ORDER BY u.nickname").all(u.class_code);
  const students = rows.map(r => {
    const p = JSON.parse(r.data), stars = p.chapters?.[r.tier]?.stars || {};
    return { id: r.id, nickname: r.nickname, tier: r.tier, points: r.points || 0, lastSeen: r.last_seen, online: now - r.last_seen < ONLINE_MS,
      stars, codexRead: p.codexRead || [], evidence: (p.evidence || []).length, playMinutes: Math.round((p.stats?.playSeconds || 0) / 60), level: p.level,
      achievements: (p.achievements || []).length, certificate: (stars[10] || 0) > 0 };
  });
  return { code: u.class_code, students };
});

app.post('/api/certificates', (req, reply) => {
  const u = auth(req, reply); if (!u) return;
  const b = z.object({ tier: z.number().int().min(1).max(3) }).safeParse(req.body); if (!b.success) return fail(reply, 400, 'Деңгей дұрыс емес.');
  const p = JSON.parse(q.profile.get(u.id).data);
  if (!((p.chapters?.[b.data.tier]?.stars?.[10] || 0) > 0)) return fail(reply, 403, 'Сертификат 10-бөлімді аяқтағанда беріледі.');
  const ex = db.prepare('SELECT * FROM certificates WHERE user_id = ? AND tier = ?').get(u.id, b.data.tier);
  if (ex) return { code: ex.code, issuedAt: ex.issued_at };
  let code; do code = `CQ-${b.data.tier}-${randomBytes(4).toString('hex').toUpperCase()}`; while (db.prepare('SELECT 1 FROM certificates WHERE code = ?').get(code));
  const at = Date.now(); db.prepare('INSERT INTO certificates (code, user_id, tier, nickname, issued_at) VALUES (?,?,?,?,?)').run(code, u.id, b.data.tier, u.nickname, at);
  return { code, issuedAt: at };
});
app.get('/api/verify/:code', req => {
  const c = db.prepare('SELECT code, tier, nickname, issued_at FROM certificates WHERE code = ?').get(String(req.params.code).toUpperCase());
  return c ? { valid: true, code: c.code, tier: c.tier, nickname: c.nickname, issuedAt: c.issued_at } : { valid: false };
});


await app.listen({ host: '127.0.0.1', port: PORT });
console.log(`CyberQuest server: http://127.0.0.1:${PORT}/api/health  (data: ${dataDir})`);
