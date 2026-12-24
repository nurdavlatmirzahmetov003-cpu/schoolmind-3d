// v54 phase 7 — role cabinets: Оқушы (bell, grades, tasks, parent code, complaints), Ата-ана (own child's progress,
// messages to the teacher / admin, thanks to the child), Мұғалім (class results, 10-point rubric grading, new tasks,
// class messages), Әкімші (users, roles, parent↔child links, activity log with IP, complaints, announcements).
// Every rule about who may see or message whom is enforced here, not in the page.
import {env} from 'cloudflare:workers';
import {cohortFromAge} from '../../../public/academy/cohort-model.js';
import {reply, validOrigin, profile} from '../../../lib/academy';
import {rolesDb, audit, ROLES, type Role} from '../../../lib/roles';
export const dynamic = 'force-dynamic';

type Me = {id: string, name: string, email: string, progress: string, role: Role, adult: boolean};
type Db = D1Database;
const now = () => Date.now();
const uid = () => crypto.randomUUID();
const text = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const enc = new TextEncoder();
const hex = (a: ArrayBuffer) => Array.from(new Uint8Array(a)).map(x => x.toString(16).padStart(2, '0')).join('');
const digest = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256'}, key, 256));
}
const adminEmails = () => String((env as unknown as {ADMIN_EMAILS?: string}).ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

/** the 10-point rubric — the same list the teacher's form shows */
export const RUBRIC = [
  {id: 'spot', label: 'Қауіпті белгіні таныды', max: 3},
  {id: 'explain', label: 'Дәлелмен түсіндірді', max: 3},
  {id: 'act', label: 'Дұрыс әрекетті таңдады', max: 2},
  {id: 'care', label: 'Ұқыпты, уақытында орындады', max: 2},
] as const;

async function me(request: Request, db: Db): Promise<Me | null> {
  const token = request.headers.get('cookie')?.split(';').map(x => x.trim()).find(x => x.startsWith('cq_session='))?.slice(11);
  if (!token) return null;
  const u = await db.prepare('SELECT p.id,p.name,p.email,p.progress FROM players p JOIN sessions s ON p.id=s.player_id WHERE s.token=? AND s.expires_at>?').bind(await digest(token), now()).first<{id: string, name: string, email: string, progress: string}>();
  if (!u) return null;
  await db.prepare('INSERT OR IGNORE INTO academy_profiles (player_id,updated_at) VALUES (?,?)').bind(u.id, now()).run();
  const row = await db.prepare('SELECT role FROM academy_profiles WHERE player_id=?').bind(u.id).first<{role: string}>();
  let role = (ROLES as readonly string[]).includes(row?.role || '') ? row!.role as Role : 'student';
  if (role !== 'admin' && adminEmails().includes(u.email.toLowerCase())) {
    role = 'admin';
    await db.prepare("UPDATE academy_profiles SET role='admin' WHERE player_id=?").bind(u.id).run();
  }
  return {...u, role, adult: profile(u).ageBand === 'adult'};
}

// ---------------------------------------------------------------- read models
type Summary = {lessons: number, missions: number, keys: number, xp: number, coins: number, last: number | null, avg: number | null, grades: number};
async function summaries(db: Db, ids: string[]): Promise<Record<string, Summary>> {
  const out: Record<string, Summary> = {};
  if (!ids.length) return out;
  const q = ids.map(() => '?').join(',');
  const profs = await db.prepare(`SELECT player_id,progress,updated_at FROM academy_profiles WHERE player_id IN (${q})`).bind(...ids).all<{player_id: string, progress: string, updated_at: number}>();
  const ev = await db.prepare(`SELECT player_id,kind,COUNT(*) AS n,MAX(created_at) AS last FROM academy_events WHERE player_id IN (${q}) GROUP BY player_id,kind`).bind(...ids).all<{player_id: string, kind: string, n: number, last: number}>();
  const gr = await db.prepare(`SELECT student_id,AVG(score) AS avg,COUNT(*) AS n FROM cq_grades WHERE student_id IN (${q}) GROUP BY student_id`).bind(...ids).all<{student_id: string, avg: number, n: number}>();
  for (const id of ids) out[id] = {lessons: 0, missions: 0, keys: 0, xp: 0, coins: 0, last: null, avg: null, grades: 0};
  for (const p of profs.results) {
    let j: any = {}; try { j = JSON.parse(p.progress); } catch { /* keep empty */ }
    const s = out[p.player_id];
    s.xp = Number(j.xp) || 0; s.coins = Number(j.coins) || 0;
    s.keys = Object.keys(j.quest?.keys || {}).length;
    s.lessons = Object.keys(j.lessons || {}).length; s.missions = Object.keys(j.missions || {}).length;
    s.last = p.updated_at || null;
  }
  for (const e of ev.results) {
    const s = out[e.player_id];
    if (e.kind === 'lesson') s.lessons = Math.max(s.lessons, e.n);
    if (e.kind === 'mission') s.missions = Math.max(s.missions, e.n);
    if (e.kind !== 'visit' && e.kind !== 'daily') s.last = Math.max(s.last || 0, e.last);
  }
  for (const g of gr.results) { out[g.student_id].avg = Math.round(g.avg * 10) / 10; out[g.student_id].grades = g.n; }
  return out;
}

async function inbox(db: Db, id: string) {
  const items = await db.prepare(`SELECT m.id,m.kind,m.title,m.body,m.meta,m.created_at,m.read_at,m.from_id,p.name AS from_name,a.role AS from_role
    FROM cq_messages m LEFT JOIN players p ON p.id=m.from_id LEFT JOIN academy_profiles a ON a.player_id=m.from_id
    WHERE m.to_id=? ORDER BY m.created_at DESC LIMIT 60`).bind(id).all();
  const unread = await db.prepare('SELECT COUNT(*) AS n FROM cq_messages WHERE to_id=? AND read_at IS NULL').bind(id).first<{n: number}>();
  return {unread: unread?.n || 0, items: items.results.map((m: any) => ({...m, meta: safeJson(m.meta)}))};
}
const safeJson = (s: string) => { try { return JSON.parse(s); } catch { return {}; } };

async function sent(db: Db, id: string) {
  return (await db.prepare(`SELECT m.id,m.kind,m.title,m.body,m.created_at,m.read_at,p.name AS to_name FROM cq_messages m LEFT JOIN players p ON p.id=m.to_id
    WHERE m.from_id=? ORDER BY m.created_at DESC LIMIT 30`).bind(id).all()).results;
}

const myClassIds = async (db: Db, id: string) => (await db.prepare('SELECT class_id FROM academy_members WHERE player_id=?').bind(id).all<{class_id: string}>()).results.map(r => r.class_id);
const childrenOf = async (db: Db, id: string) => (await db.prepare('SELECT p.id,p.name FROM cq_links l JOIN players p ON p.id=l.child_id WHERE l.parent_id=? ORDER BY p.name').bind(id).all<{id: string, name: string}>()).results;
const parentsOf = async (db: Db, id: string) => (await db.prepare('SELECT p.id,p.name FROM cq_links l JOIN players p ON p.id=l.parent_id WHERE l.child_id=? ORDER BY p.name').bind(id).all<{id: string, name: string}>()).results;
const teachersOf = async (db: Db, studentId: string) => (await db.prepare(`SELECT DISTINCT p.id,p.name,c.title AS class_title,c.id AS class_id FROM academy_members m JOIN academy_classes c ON c.id=m.class_id
  JOIN players p ON p.id=c.owner_id WHERE m.player_id=?`).bind(studentId).all<{id: string, name: string, class_title: string, class_id: string}>()).results;
const gradesOf = async (db: Db, studentId: string) => (await db.prepare(`SELECT g.id,g.task,g.criteria,g.score,g.comment,g.created_at,p.name AS teacher,c.title AS class_title FROM cq_grades g
  LEFT JOIN players p ON p.id=g.teacher_id LEFT JOIN academy_classes c ON c.id=g.class_id WHERE g.student_id=? ORDER BY g.created_at DESC LIMIT 40`).bind(studentId).all()).results.map((g: any) => ({...g, criteria: safeJson(g.criteria)}));
const tasksFor = async (db: Db, classIds: string[]) => classIds.length ? (await db.prepare(`SELECT t.id,t.title,t.body,t.due,t.created_at,t.class_id,c.title AS class_title FROM cq_tasks t JOIN academy_classes c ON c.id=t.class_id
  WHERE t.class_id IN (${classIds.map(() => '?').join(',')}) ORDER BY t.created_at DESC LIMIT 40`).bind(...classIds).all()).results : [];

async function view(db: Db, u: Me) {
  const base = {me: {id: u.id, name: u.name, role: u.role, adult: u.adult}, rubric: RUBRIC, inbox: await inbox(db, u.id), sent: await sent(db, u.id)};
  if (u.role === 'student') {
    const classIds = await myClassIds(db, u.id);
    const code = await db.prepare('SELECT code,expires_at FROM cq_link_codes WHERE child_id=? AND expires_at>? ORDER BY expires_at DESC').bind(u.id, now()).first();
    return {...base, summary: (await summaries(db, [u.id]))[u.id], grades: await gradesOf(db, u.id), tasks: await tasksFor(db, classIds),
      teachers: await teachersOf(db, u.id), parents: await parentsOf(db, u.id), linkCode: code};
  }
  if (u.role === 'parent') {
    const kids = await childrenOf(db, u.id), sum = await summaries(db, kids.map(k => k.id));
    const children = [];
    for (const k of kids) children.push({...k, summary: sum[k.id], grades: await gradesOf(db, k.id), teachers: await teachersOf(db, k.id), tasks: await tasksFor(db, await myClassIds(db, k.id))});
    return {...base, children};
  }
  if (u.role === 'teacher') {
    const classes = (await db.prepare('SELECT id,title,grade,code,created_at FROM academy_classes WHERE owner_id=? ORDER BY created_at DESC').bind(u.id).all<{id: string, title: string, grade: number, code: string}>()).results;
    const members = classes.length ? (await db.prepare(`SELECT m.class_id,p.id,p.name FROM academy_members m JOIN players p ON p.id=m.player_id WHERE m.class_id IN (${classes.map(() => '?').join(',')}) ORDER BY p.name`).bind(...classes.map(c => c.id)).all<{class_id: string, id: string, name: string}>()).results : [];
    const sum = await summaries(db, [...new Set(members.map(m => m.id))]);
    const recent = (await db.prepare(`SELECT g.id,g.student_id,g.class_id,g.task,g.score,g.created_at,p.name AS student FROM cq_grades g JOIN players p ON p.id=g.student_id WHERE g.teacher_id=? ORDER BY g.created_at DESC LIMIT 30`).bind(u.id).all()).results;
    return {...base, classes: classes.map(c => ({...c, students: members.filter(m => m.class_id === c.id).map(m => ({id: m.id, name: m.name, summary: sum[m.id]}))})),
      tasks: await tasksFor(db, classes.map(c => c.id)), recentGrades: recent};
  }
  // admin
  const users = (await db.prepare(`SELECT p.id,p.name,p.email,p.created_at,COALESCE(a.role,'student') AS role,
      (SELECT MAX(created_at) FROM cq_audit WHERE actor_id=p.id AND action IN ('login','register')) AS last_login
    FROM players p LEFT JOIN academy_profiles a ON a.player_id=p.id ORDER BY p.created_at DESC LIMIT 300`).all()).results;
  const links = (await db.prepare('SELECT l.parent_id,l.child_id,a.name AS parent,b.name AS child,l.created_at FROM cq_links l JOIN players a ON a.id=l.parent_id JOIN players b ON b.id=l.child_id ORDER BY l.created_at DESC LIMIT 200').all()).results;
  const log = (await db.prepare('SELECT l.id,l.action,l.target,l.ip,l.created_at,p.name AS actor FROM cq_audit l LEFT JOIN players p ON p.id=l.actor_id ORDER BY l.created_at DESC LIMIT 200').all()).results;
  const complaints = (await db.prepare(`SELECT c.id,c.topic,c.body,c.status,c.created_at,c.resolved_at,p.name AS from_name,COALESCE(a.role,'student') AS from_role FROM cq_complaints c
    LEFT JOIN players p ON p.id=c.from_id LEFT JOIN academy_profiles a ON a.player_id=c.from_id ORDER BY c.status='open' DESC,c.created_at DESC LIMIT 100`).all()).results;
  const count = async (sql: string) => ((await db.prepare(sql).first<{n: number}>())?.n || 0);
  const stats = {users: await count('SELECT COUNT(*) AS n FROM players'), classes: await count('SELECT COUNT(*) AS n FROM academy_classes'),
    open: await count("SELECT COUNT(*) AS n FROM cq_complaints WHERE status='open'"), today: await count(`SELECT COUNT(DISTINCT actor_id) AS n FROM cq_audit WHERE created_at>${now() - 86400000}`)};
  return {...base, users, links, log, complaints, stats};
}

// ---------------------------------------------------------------- write helpers
async function notify(db: Db, from: string | null, to: string[], kind: string, title: string, body: string, meta: Record<string, unknown> = {}) {
  const t = now(), uniq = [...new Set(to)].filter(Boolean);
  for (let i = 0; i < uniq.length; i += 50)
    await db.batch(uniq.slice(i, i + 50).map(id => db.prepare('INSERT INTO cq_messages (id,from_id,to_id,kind,title,body,meta,created_at) VALUES (?,?,?,?,?,?,?,?)').bind(uid(), from, id, kind, title.slice(0, 120), body.slice(0, 1200), JSON.stringify(meta), t)));
  return uniq.length;
}
async function limited(db: Db, key: string, max: number, windowMs: number) {
  const w = Math.floor(now() / windowMs), k = await digest('roles:' + key);
  await db.prepare('INSERT INTO auth_limits (key,attempts,window) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window=? THEN attempts+1 ELSE 1 END,window=?').bind(k, w, w, w).run();
  return ((await db.prepare('SELECT attempts FROM auth_limits WHERE key=?').bind(k).first<{attempts: number}>())?.attempts || 0) > max;
}
/** who this user may write to (ids → why) — the page's recipient list and the server check use the same answer */
async function recipients(db: Db, u: Me): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (u.role === 'student') {
    for (const t of await teachersOf(db, u.id)) out.set(t.id, 'teacher');
    for (const p of await parentsOf(db, u.id)) out.set(p.id, 'parent');
  } else if (u.role === 'parent') {
    for (const k of await childrenOf(db, u.id)) { out.set(k.id, 'child'); for (const t of await teachersOf(db, k.id)) out.set(t.id, 'teacher'); }
  } else if (u.role === 'teacher') {
    const st = (await db.prepare('SELECT DISTINCT m.player_id AS id FROM academy_members m JOIN academy_classes c ON c.id=m.class_id WHERE c.owner_id=?').bind(u.id).all<{id: string}>()).results;
    for (const s of st) { out.set(s.id, 'student'); for (const p of await parentsOf(db, s.id)) out.set(p.id, 'parent'); }
  }
  return out;
}
const admins = async (db: Db) => (await db.prepare("SELECT player_id AS id FROM academy_profiles WHERE role='admin'").all<{id: string}>()).results.map(r => r.id);
async function deleteUser(db: Db, id: string) {
  const owned = (await db.prepare('SELECT id FROM academy_classes WHERE owner_id=?').bind(id).all<{id: string}>()).results.map(r => r.id);
  const stmts = [
    db.prepare('DELETE FROM sessions WHERE player_id=?').bind(id), db.prepare('DELETE FROM academy_members WHERE player_id=?').bind(id),
    db.prepare('DELETE FROM academy_events WHERE player_id=?').bind(id), db.prepare('DELETE FROM academy_profiles WHERE player_id=?').bind(id),
    db.prepare('DELETE FROM cq_links WHERE parent_id=? OR child_id=?').bind(id, id), db.prepare('DELETE FROM cq_link_codes WHERE child_id=?').bind(id),
    db.prepare('DELETE FROM cq_messages WHERE to_id=? OR from_id=?').bind(id, id), db.prepare('DELETE FROM cq_grades WHERE student_id=? OR teacher_id=?').bind(id, id),
    db.prepare('DELETE FROM cq_complaints WHERE from_id=?').bind(id), db.prepare('UPDATE cq_audit SET actor_id=NULL WHERE actor_id=?').bind(id),
  ];
  for (const c of owned) stmts.push(db.prepare('DELETE FROM academy_members WHERE class_id=?').bind(c), db.prepare('DELETE FROM academy_assignments WHERE class_id=?').bind(c), db.prepare('DELETE FROM cq_tasks WHERE class_id=?').bind(c));
  stmts.push(db.prepare('DELETE FROM academy_classes WHERE owner_id=?').bind(id), db.prepare('DELETE FROM players WHERE id=?').bind(id));
  await db.batch(stmts);
}
const linkCode = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(6)); return Array.from(r, x => a[x % a.length]).join(''); };
const KIND_TITLE: Record<string, string> = {message: 'Жаңа хат', thanks: 'Алғыс', announcement: 'Хабарландыру', task: 'Жаңа тапсырма', grade: 'Жаңа баға', link: 'Ата-ана қосылды', system: 'Жүйе'};

// ---------------------------------------------------------------- routes
export async function GET(request: Request) {
  try {
    const db = await rolesDb(), u = await me(request, db), bell = new URL(request.url).searchParams.has('unread');
    if (!u) return reply({user: null, unread: null}, bell ? 200 : 401); // the bell on a demo visit is not an error
    if (bell) // the header bell asks this every minute: one cheap count
      return reply({unread: (await db.prepare('SELECT COUNT(*) AS n FROM cq_messages WHERE to_id=? AND read_at IS NULL').bind(u.id).first<{n: number}>())?.n || 0, role: u.role});
    return reply(await view(db, u));
  } catch (e) { console.error('roles GET', e); return reply({error: 'Кабинет қызметі уақытша қолжетімсіз.'}, 503); }
}

export async function POST(request: Request) {
  try {
    if (!validOrigin(request)) return reply({error: 'Сұраныс қабылданбады.'}, 403);
    const raw = await request.text(); if (raw.length > 8000) return reply({error: 'Сұраныс тым үлкен.'}, 413);
    let b: any; try { b = JSON.parse(raw); } catch { return reply({error: 'Сұраныс қате.'}, 400); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return reply({error: 'Сұраныс қате.'}, 400);
    const db = await rolesDb(), u = await me(request, db);
    if (!u) return reply({error: 'Сессия аяқталды. Аккаунтқа қайта кір.'}, 401);
    if (b.ownerId !== u.id) return reply({error: 'Аккаунт өзгерді. Бетті жаңарт.'}, 409);
    const op = String(b.op || ''), done = async (action: string, target = '') => { await audit(db, u.id, action, target, request); return reply(await view(db, u)); };
    const fail = (error: string, status = 400) => reply({error}, status);

    // ---- everyone
    if (op === 'read') {
      if (b.all) await db.prepare('UPDATE cq_messages SET read_at=? WHERE to_id=? AND read_at IS NULL').bind(now(), u.id).run();
      else for (const id of (Array.isArray(b.ids) ? b.ids : []).slice(0, 60)) await db.prepare('UPDATE cq_messages SET read_at=? WHERE id=? AND to_id=? AND read_at IS NULL').bind(now(), String(id), u.id).run();
      return reply(await view(db, u));
    }
    if (op === 'message') {
      const body = text(b.body, 1000); if (body.length < 2) return fail('Хат бос болмасын.');
      if (await limited(db, 'msg:' + u.id, 30, 600000)) return fail('Хат тым көп. 10 минуттан кейін жаз.', 429);
      if (b.to === 'admin') {
        if (u.role === 'student') return fail('Әкімшіге шағым арқылы жаз.', 403);
        const list = await admins(db); if (!list.length) return fail('Әкімші әлі тағайындалмаған.', 409);
        await notify(db, u.id, list, 'message', 'Хат: ' + u.name, body); return done('message', 'admin');
      }
      if (u.role === 'admin') {
        const t = await db.prepare('SELECT id FROM players WHERE id=?').bind(String(b.to)).first<{id: string}>(); if (!t) return fail('Алушы табылмады.', 404);
        await notify(db, u.id, [t.id], 'message', KIND_TITLE.message, body); return done('message', t.id);
      }
      const allowed = await recipients(db, u); if (!allowed.has(String(b.to))) return fail('Бұл адамға жаза алмайсың.', 403);
      await notify(db, u.id, [String(b.to)], 'message', KIND_TITLE.message, body); return done('message', String(b.to));
    }
    if (op === 'complaint') {
      const body = text(b.body, 1200), topic = text(b.topic, 40) || 'other'; if (body.length < 5) return fail('Не болғанын қысқаша жаз.');
      if (await limited(db, 'complaint:' + u.id, 5, 3600000)) return fail('Шағым тым көп. Біраздан кейін қайтала.', 429);
      const id = uid();
      await db.prepare('INSERT INTO cq_complaints (id,from_id,topic,body,created_at) VALUES (?,?,?,?,?)').bind(id, u.id, topic, body, now()).run();
      await notify(db, u.id, await admins(db), 'system', 'Жаңа шағым', `${u.name}: ${body.slice(0, 160)}`, {complaint: id});
      await notify(db, null, [u.id], 'system', 'Шағымың қабылданды', 'Әкімші оны қарап шығады. Қауіп төнсе — үлкендерге бірден айт немесе 111 / 112 нөміріне хабарлас.');
      return done('complaint', id);
    }
    if (op === 'claimRole') { // an adult account opens a parent or teacher cabinet for itself (not a verification of the profession)
      const role = String(b.role); if (!['parent', 'teacher'].includes(role)) return fail('Рөл қате.');
      if (!u.adult) return fail('Бұл кабинет 18 жастан асқан аккаунтқа арналған.', 403);
      if (u.role === 'admin') return fail('Әкімші рөлі өзгермейді.', 409);
      await db.prepare('UPDATE academy_profiles SET role=? WHERE player_id=?').bind(role, u.id).run();
      await audit(db, u.id, 'role:' + role, u.id, request);
      return reply(await view(db, {...u, role: role as Role}));
    }

    // ---- student
    if (op === 'linkCode') {
      if (u.role !== 'student') return fail('Код тек оқушыға беріледі.', 403);
      if (await limited(db, 'code:' + u.id, 10, 3600000)) return fail('Код тым жиі сұралды.', 429);
      await db.prepare('DELETE FROM cq_link_codes WHERE child_id=?').bind(u.id).run();
      await db.prepare('INSERT INTO cq_link_codes (code,child_id,expires_at) VALUES (?,?,?)').bind(linkCode(), u.id, now() + 86400000).run();
      return done('link-code', u.id);
    }

    // ---- parent
    if (op === 'link') {
      if (u.role !== 'parent') return fail('Бала қосу — ата-ана кабинетінде.', 403);
      if (b.consent !== true) return fail('Келісім белгісін қой.');
      if (await limited(db, 'link:' + u.id, 8, 900000)) return fail('Әрекет тым көп. 15 минуттан кейін қайтала.', 429);
      const c = await db.prepare('SELECT child_id FROM cq_link_codes WHERE code=? AND expires_at>?').bind(text(b.code, 8).toUpperCase(), now()).first<{child_id: string}>();
      if (!c) return fail('Код қате немесе мерзімі өткен. Баладан жаңа код сұра.', 404);
      await db.prepare('INSERT OR IGNORE INTO cq_links (parent_id,child_id,created_at) VALUES (?,?,?)').bind(u.id, c.child_id, now()).run();
      await db.prepare('DELETE FROM cq_link_codes WHERE child_id=?').bind(c.child_id).run();
      await notify(db, null, [c.child_id], 'link', KIND_TITLE.link, `${u.name} сенің оқу нәтижелеріңді көре алады. Бұл сен берген код арқылы болды.`);
      return done('link', c.child_id);
    }
    if (op === 'unlink') {
      if (u.role === 'teacher') return fail('Рұқсат жоқ.', 403);
      const parent = u.role === 'parent' ? u.id : String(b.parentId), child = u.role === 'student' ? u.id : String(b.childId);
      await db.prepare('DELETE FROM cq_links WHERE parent_id=? AND child_id=?').bind(parent, child).run();
      return done('unlink', child);
    }
    if (op === 'thanks') {
      if (u.role !== 'parent') return fail('Алғыс — ата-ана кабинетінде.', 403);
      const kids = await childrenOf(db, u.id); if (!kids.some(k => k.id === String(b.childId))) return fail('Бұл — сенің балаң емес.', 403);
      const sticker = ['🌟', '🏆', '💖', '🎉', '👏', '🚀'].includes(b.sticker) ? b.sticker : '🌟', body = text(b.body, 300) || 'Жарайсың! Мен сені мақтан тұтамын.';
      if (await limited(db, 'msg:' + u.id, 30, 600000)) return fail('Хат тым көп.', 429);
      await notify(db, u.id, [String(b.childId)], 'thanks', `${sticker} ${KIND_TITLE.thanks}`, body, {sticker});
      return done('thanks', String(b.childId));
    }

    // ---- teacher
    if (op === 'grade' || op === 'task' || op === 'classMessage') {
      if (u.role !== 'teacher') return fail('Мұғалім рөлі қажет.', 403);
      const cls = await db.prepare('SELECT id,title FROM academy_classes WHERE id=? AND owner_id=?').bind(String(b.classId), u.id).first<{id: string, title: string}>();
      if (!cls) return fail('Сынып табылмады.', 404);
      const members = (await db.prepare('SELECT player_id AS id FROM academy_members WHERE class_id=?').bind(cls.id).all<{id: string}>()).results.map(r => r.id);
      if (op === 'grade') {
        if (!members.includes(String(b.studentId))) return fail('Оқушы бұл сыныпта жоқ.', 404);
        const task = text(b.task, 80); if (task.length < 2) return fail('Тапсырма атауын жаз.');
        const criteria: Record<string, number> = {}; let score = 0;
        for (const r of RUBRIC) { const v = Number(b.criteria?.[r.id]); if (!Number.isInteger(v) || v < 0 || v > r.max) return fail(`«${r.label}»: 0–${r.max} ұпай.`); criteria[r.id] = v; score += v; }
        const comment = text(b.comment, 400);
        await db.prepare('INSERT INTO cq_grades (id,teacher_id,student_id,class_id,task,criteria,score,comment,created_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(uid(), u.id, String(b.studentId), cls.id, task, JSON.stringify(criteria), score, comment, now()).run();
        const parents = (await parentsOf(db, String(b.studentId))).map(p => p.id);
        await notify(db, u.id, [String(b.studentId), ...parents], 'grade', `${KIND_TITLE.grade}: ${score}/10`, `«${task}» — ${score}/10.${comment ? ' ' + comment : ''}`, {score, task});
        return done('grade', String(b.studentId));
      }
      const title = text(b.title, 80), body = text(b.body, 1000);
      if (op === 'task') {
        if (title.length < 2) return fail('Тапсырма атауын жаз.');
        const due = /^\d{4}-\d{2}-\d{2}$/.test(String(b.due || '')) ? String(b.due) : '';
        await db.prepare('INSERT INTO cq_tasks (id,class_id,teacher_id,title,body,due,created_at) VALUES (?,?,?,?,?,?,?)').bind(uid(), cls.id, u.id, title, body, due, now()).run();
        await notify(db, u.id, members, 'task', `${KIND_TITLE.task}: ${title}`, body || title, {due, classId: cls.id});
        return done('task', cls.id);
      }
      if (body.length < 2) return fail('Хат бос болмасын.');
      if (await limited(db, 'msg:' + u.id, 30, 600000)) return fail('Хат тым көп.', 429);
      const withParents = b.parents ? (await Promise.all(members.map(m => parentsOf(db, m)))).flat().map(p => p.id) : [];
      await notify(db, u.id, [...members, ...withParents], 'announcement', `${cls.title}: ${title || KIND_TITLE.announcement}`, body, {classId: cls.id});
      return done('class-message', cls.id);
    }

    // ---- admin
    if (u.role !== 'admin') return fail('Белгісіз әрекет немесе рұқсат жоқ.', 403);
    if (op === 'setRole') {
      const role = String(b.role); if (!(ROLES as readonly string[]).includes(role)) return fail('Рөл қате.');
      if (String(b.userId) === u.id) return fail('Өз рөліңді өзгерте алмайсың.', 409);
      await db.prepare('INSERT OR IGNORE INTO academy_profiles (player_id,updated_at) VALUES (?,?)').bind(String(b.userId), now()).run();
      await db.prepare('UPDATE academy_profiles SET role=? WHERE player_id=?').bind(role, String(b.userId)).run();
      return done('set-role:' + role, String(b.userId));
    }
    if (op === 'createUser') {
      const name = text(b.name, 40), email = text(b.email, 254).toLowerCase(), password = String(b.password || ''), role = String(b.role || 'student'), age = Number(b.age);
      if (name.length < 2) return fail('Аты 2–40 таңба.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Email қате.');
      if (password.length < 10 || password.length > 128) return fail('Құпиясөз 10–128 таңба.');
      if (!(ROLES as readonly string[]).includes(role)) return fail('Рөл қате.');
      if (!Number.isInteger(age) || age < 6 || age > 120) return fail('Жасы 6–120.');
      if (role !== 'student' && age < 18) return fail('Ата-ана, мұғалім, әкімші — 18 жастан.');
      if (await db.prepare('SELECT 1 FROM players WHERE email=?').bind(email).first()) return fail('Бұл email тіркелген.', 409);
      const id = uid(), salt = crypto.randomUUID(), band = age < 12 ? 'child' : age < 18 ? 'teen' : 'adult', cohort = cohortFromAge(age);
      await db.batch([
        db.prepare('INSERT INTO players (id,email,name,password_hash,salt,progress,created_at) VALUES (?,?,?,?,?,?,?)').bind(id, email, name, await passwordHash(password, salt), salt, JSON.stringify({profile: {ageBand: band, cohort}}), now()),
        db.prepare('INSERT INTO academy_profiles (player_id,role,updated_at) VALUES (?,?,?)').bind(id, role, now()),
      ]);
      return done('create-user:' + role, id);
    }
    if (op === 'deleteUser') {
      const id = String(b.userId); if (id === u.id) return fail('Өзіңді өшіре алмайсың.', 409);
      if (!await db.prepare('SELECT 1 FROM players WHERE id=?').bind(id).first()) return fail('Қолданушы табылмады.', 404);
      await deleteUser(db, id); return done('delete-user', id);
    }
    if (op === 'adminLink') {
      const p = await db.prepare('SELECT id FROM players WHERE email=?').bind(text(b.parentEmail, 254).toLowerCase()).first<{id: string}>();
      const c = await db.prepare('SELECT id FROM players WHERE email=?').bind(text(b.childEmail, 254).toLowerCase()).first<{id: string}>();
      if (!p || !c) return fail('Екі email-ді де тексер.', 404);
      if (p.id === c.id) return fail('Бір аккаунт.', 400);
      await db.prepare("UPDATE academy_profiles SET role='parent' WHERE player_id=? AND role='student'").bind(p.id).run();
      await db.prepare('INSERT OR IGNORE INTO cq_links (parent_id,child_id,created_at) VALUES (?,?,?)').bind(p.id, c.id, now()).run();
      await notify(db, null, [c.id], 'link', KIND_TITLE.link, 'Әкімші сенің аккаунтыңды ата-анаңның кабинетіне байлады.');
      return done('admin-link', c.id);
    }
    if (op === 'resolve') {
      const c = await db.prepare('SELECT from_id FROM cq_complaints WHERE id=?').bind(String(b.id)).first<{from_id: string}>(); if (!c) return fail('Шағым табылмады.', 404);
      await db.prepare("UPDATE cq_complaints SET status='resolved',resolved_at=? WHERE id=?").bind(now(), String(b.id)).run();
      const note = text(b.note, 400);
      await notify(db, u.id, [c.from_id], 'system', 'Шағымың қаралды', note || 'Әкімші шағымыңды қарап, шара қолданды. Рақмет, сен дұрыс жасадың!');
      return done('resolve', String(b.id));
    }
    if (op === 'broadcast') {
      const body = text(b.body, 1000), title = text(b.title, 80) || KIND_TITLE.announcement, aud = String(b.audience || 'all');
      if (body.length < 2) return fail('Хабарландыру бос болмасын.');
      const ids = (aud === 'all' ? await db.prepare('SELECT id FROM players').all<{id: string}>()
        : await db.prepare("SELECT p.id FROM players p LEFT JOIN academy_profiles a ON a.player_id=p.id WHERE COALESCE(a.role,'student')=?").bind(aud).all<{id: string}>()).results.map(r => r.id);
      const n = await notify(db, u.id, ids, 'announcement', title, body, {audience: aud});
      return done('broadcast:' + aud + ':' + n);
    }
    return fail('Белгісіз әрекет.');
  } catch (e) { console.error('roles POST', e); return reply({error: 'Кабинет қызметі уақытша қолжетімсіз.'}, 503); }
}
