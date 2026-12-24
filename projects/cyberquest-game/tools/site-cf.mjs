// v54 phase 7: runs the site's own server routes (website/CyberQuest-v51/source/app/api/*/route.ts — written for
// Cloudflare Workers + D1) inside the local Node server, so accounts, CyberClass and the new role cabinets work at
// http://127.0.0.1:8787 exactly as they will on the host. D1 is SQLite, so a small shim over Node's built-in
// node:sqlite gives the routes the same `env.DB.prepare(sql).bind(...).first/all/run` and `db.batch([...])` API.
// The routes are bundled once at start (esbuild from the source's node_modules); `cloudflare:workers` resolves to
// tools/site-cf-env.mjs, `…/public/…` imports to the live client files in dist/client.
// Data: data/site.sqlite (git-ignored; created on first start with the drizzle migrations + the routes' own tables).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { env } from './site-cf-env.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'website', 'CyberQuest-v51', 'source');
const CLIENT = path.join(ROOT, 'website', 'CyberQuest-v51', 'dist', 'client');
const OUT = path.join(ROOT, '.cache', 'site-routes');
const DB_FILE = process.env.CQ_DB || path.join(ROOT, 'data', 'site.sqlite');

// ---------------------------------------------------------------- D1 over node:sqlite
class Stmt {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...args) { return new Stmt(this.db, this.sql, args.map(a => (a === undefined ? null : typeof a === 'boolean' ? (a ? 1 : 0) : a))); }
  #s() { return this.db.prepare(this.sql); }
  async first(col) { const row = this.#s().get(...this.args) ?? null; if (!row) return null; const r = { ...row }; return col ? r[col] ?? null : r; }
  async all() { return { results: this.#s().all(...this.args).map(r => ({ ...r })), success: true, meta: {} }; }
  async raw() { return this.#s().all(...this.args).map(r => Object.values(r)); }
  async run() { const r = this.#s().run(...this.args); return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }
  runSync() { return this.#s().run(...this.args); }
}
export function openD1(file = DB_FILE) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  const d1 = {
    prepare: sql => new Stmt(db, sql),
    async batch(stmts) {
      db.exec('BEGIN');
      try { const out = []; for (const s of stmts) out.push(s.sql.trim().toUpperCase().startsWith('SELECT') ? await s.all() : await s.run()); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    async exec(sql) { db.exec(sql); return { count: 1 }; },
    native: db,
  };
  // the drizzle migrations (players, sessions, auth_limits) once
  const has = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='players'").get();
  if (!has) for (const f of fs.readdirSync(path.join(SRC, 'drizzle')).filter(f => f.endsWith('.sql')).sort())
    for (const part of fs.readFileSync(path.join(SRC, 'drizzle', f), 'utf8').split('--> statement-breakpoint')) if (part.trim()) db.exec(part);
  return d1;
}

// ---------------------------------------------------------------- bundle the routes
const ROUTES = { account: 'app/api/account/route.ts', academy: 'app/api/academy/route.ts', roles: 'app/api/roles/route.ts' };
async function build() {
  const esbuild = createRequire(path.join(SRC, 'package.json'))('esbuild');
  const envUrl = pathToFileURL(path.join(ROOT, 'tools', 'site-cf-env.mjs')).href;
  const plugin = { name: 'cq-local', setup(b) {
    b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: envUrl, external: true }));
    // «../../../public/academy/x.js» → the live client file (the source's public/ is a build-time copy of dist/client)
    b.onResolve({ filter: /\/public\// }, a => ({ path: pathToFileURL(path.join(CLIENT, a.path.split('/public/')[1])).href, external: true }));
  } };
  fs.mkdirSync(OUT, { recursive: true });
  const entries = Object.fromEntries(Object.entries(ROUTES).filter(([, f]) => fs.existsSync(path.join(SRC, f))).map(([k, f]) => [k, path.join(SRC, f)]));
  await esbuild.build({ entryPoints: entries, outdir: OUT, bundle: true, platform: 'node', format: 'esm', target: 'node22', plugins: [plugin], logLevel: 'warning', outExtension: { '.js': '.mjs' } });
  const mods = {};
  for (const k of Object.keys(entries)) mods[k] = await import(pathToFileURL(path.join(OUT, k + '.mjs')).href + '?t=' + Date.now());
  return mods;
}

// ---------------------------------------------------------------- Node http ⇄ Web Request / Response
let routes = null, ready = null;
export function initSiteCf() {
  if (!ready) ready = (async () => { env.DB = openD1(); routes = await build(); console.log('site routes:', Object.keys(routes).join(', '), '·', path.relative(ROOT, DB_FILE)); })().catch(e => { console.error('site routes failed:', e.message); routes = {}; });
  return ready;
}
export async function handleCf(req, res) {
  const m = /^\/api\/(account|academy|roles)(?:[/?]|$)/.exec(req.url); if (!m) return false;
  await initSiteCf(); const mod = routes?.[m[1]]; if (!mod) return false;
  const handler = mod[req.method]; if (!handler) { res.writeHead(405).end(); return true; }
  const chunks = []; if (!['GET', 'HEAD'].includes(req.method)) for await (const c of req) chunks.push(c);
  const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  // the local server is plain http on the loopback; the routes read the client address from cf-connecting-ip like on Cloudflare
  headers.set('cf-connecting-ip', String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local').split(',')[0].trim().replace(/^::ffff:/, ''));
  // v56: behind the cloud server's Caddy (HTTPS) the routes see https:// and mark the session cookie Secure
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' ? 'https' : 'http';
  const request = new Request(`${proto}://${req.headers.host || '127.0.0.1'}${req.url}`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
  let response;
  try { response = await handler(request); } catch (e) { console.error(`/api/${m[1]}:`, e); response = Response.json({ error: 'Сервер қатесі.' }, { status: 500 }); }
  const out = {}; response.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v; });
  const cookies = response.headers.getSetCookie?.() ?? []; if (cookies.length) out['set-cookie'] = cookies;
  res.writeHead(response.status, out); res.end(Buffer.from(await response.arrayBuffer()));
  return true;
}
