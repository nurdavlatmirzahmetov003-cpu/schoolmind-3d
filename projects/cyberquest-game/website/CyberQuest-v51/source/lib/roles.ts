// v54 phase 7 — roles (Оқушы / Ата-ана / Мұғалім / Әкімші): tables, the activity log and shared helpers.
// D1 (SQLite) on the host; the same SQL runs locally through tools/site-cf.mjs (node:sqlite).
// Privacy (Law of RK «Дербес деректер және оларды қорғау туралы»): the IP address is written only to the activity log,
// which only an admin can read, and both the log and read messages are kept for at most 90 days.
import {academyDb} from './academy';

export const ROLES = ['student', 'parent', 'teacher', 'admin'] as const;
export type Role = typeof ROLES[number];
export const RETENTION_MS = 90 * 86400000;

let ready = false;
export async function rolesDb() {
  const db = await academyDb();
  if (ready) return db;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS cq_links (parent_id TEXT NOT NULL, child_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(parent_id,child_id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS cq_link_codes (code TEXT PRIMARY KEY, child_id TEXT NOT NULL, expires_at INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cq_messages (id TEXT PRIMARY KEY, from_id TEXT, to_id TEXT, kind TEXT NOT NULL, title TEXT NOT NULL DEFAULT \'\', body TEXT NOT NULL, meta TEXT NOT NULL DEFAULT \'{}\', created_at INTEGER NOT NULL, read_at INTEGER)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cq_messages_to ON cq_messages (to_id, created_at)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cq_grades (id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL, student_id TEXT NOT NULL, class_id TEXT NOT NULL, task TEXT NOT NULL, criteria TEXT NOT NULL, score INTEGER NOT NULL, comment TEXT NOT NULL DEFAULT \'\', created_at INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cq_grades_student ON cq_grades (student_id, created_at)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cq_tasks (id TEXT PRIMARY KEY, class_id TEXT NOT NULL, teacher_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, due TEXT NOT NULL DEFAULT \'\', created_at INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cq_complaints (id TEXT PRIMARY KEY, from_id TEXT NOT NULL, topic TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'open\', created_at INTEGER NOT NULL, resolved_at INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cq_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id TEXT, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT \'\', ip TEXT NOT NULL DEFAULT \'\', created_at INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cq_audit_time ON cq_audit (created_at)'),
  ]);
  ready = true;
  return db;
}

export const clientIp = (request: Request) => (request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '').split(',')[0].trim().slice(0, 64);

/** one line in the activity log (time, who, what, IP); old lines and old read messages are dropped as we go */
export async function audit(db: D1Database, actor: string | null, action: string, target: string, request: Request) {
  const now = Date.now();
  await db.batch([
    db.prepare('INSERT INTO cq_audit (actor_id,action,target,ip,created_at) VALUES (?,?,?,?,?)').bind(actor, action.slice(0, 40), target.slice(0, 120), clientIp(request), now),
    db.prepare('DELETE FROM cq_audit WHERE created_at<?').bind(now - RETENTION_MS),
    db.prepare('DELETE FROM cq_messages WHERE read_at IS NOT NULL AND read_at<?').bind(now - RETENTION_MS),
    db.prepare('DELETE FROM cq_link_codes WHERE expires_at<?').bind(now),
  ]);
}

/** the account route calls this after a sign-in or registration; never lets a log failure block the sign-in */
export async function auditSignIn(db: D1Database, playerId: string, action: string, request: Request) {
  try { await rolesDb(); await audit(db, playerId, action === 'register' ? 'register' : 'login', '', request); } catch (e) { console.error('audit', e); }
}
