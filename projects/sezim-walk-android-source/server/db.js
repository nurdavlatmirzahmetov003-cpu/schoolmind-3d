// Ayala AI деректер қоймасы: аккаунттар, сессиялар, пікірлер, хабарламалар, байланыстар.
// DATABASE_URL болса — Postgres (Supabase/Neon/Render): деректер сервер қайта қосылса да жоғалмайды.
// Болмаса — server/data/db.json файлы (жергілікті әзірлеу үшін).
// Құрылым: жадта Map кэш + әр жазба қоймаға upsert. Мектеп көлеміне (мыңдаған жазба) жеткілікті әрі жылдам.
import fs from 'node:fs'
import path from 'node:path'

const KINDS = ['user', 'session', 'feedback', 'message', 'link', 'config', 'alert']
const mem = Object.fromEntries(KINDS.map(k => [k, new Map()]))
let pool = null, file = null, dirty = false, mode = 'memory'

export async function initDb(dataDir) {
  const url = process.env.DATABASE_URL
  if (url) {
    try {
      const { default: pg } = await import('pg')
      // Ішкі (Render internal) қосылым SSL-сіз, сыртқы (Supabase/Neon) — SSL-мен: екеуін де байқап көреміз
      const mk = (ssl) => new pg.Pool({ connectionString: url, max: 4, ssl })
      const internal = /localhost|127\.0\.0\.1|sslmode=disable/.test(url) || !new URL(url).hostname.includes('.')
      pool = mk(internal ? false : { rejectUnauthorized: false })
      try { await pool.query('select 1') } catch { await pool.end().catch(() => {}); pool = mk(internal ? { rejectUnauthorized: false } : false); await pool.query('select 1') }
      await pool.query(`create table if not exists sezim_docs (kind text not null, id text not null, data jsonb not null, updated_at timestamptz not null default now(), primary key (kind, id))`)
      const { rows } = await pool.query('select kind, id, data from sezim_docs')
      for (const r of rows) mem[r.kind]?.set(r.id, r.data)
      mode = 'postgres'
      console.log(`[db] Postgres қосылды: ${rows.length} жазба`)
      return mode
    } catch (e) { console.error('[db] Postgres қате, файлға ауысамын:', e.message); pool = null }
  }
  file = path.join(dataDir, 'db.json')
  try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); for (const k of KINDS) for (const [id, d] of Object.entries(j[k] || {})) mem[k].set(id, d) } catch { /* жаңа файл */ }
  setInterval(flushFile, 2000).unref()
  mode = 'file'
  console.log('[db] Файл қоймасы:', file)
  return mode
}
export const dbMode = () => mode
function flushFile() {
  if (!dirty || !file) return
  dirty = false
  const out = Object.fromEntries(KINDS.map(k => [k, Object.fromEntries(mem[k])]))
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file + '.tmp', JSON.stringify(out)); fs.renameSync(file + '.tmp', file)
}
export async function put(kind, id, data) {
  mem[kind].set(id, data)
  if (pool) await pool.query(`insert into sezim_docs (kind, id, data, updated_at) values ($1, $2, $3, now()) on conflict (kind, id) do update set data = excluded.data, updated_at = now()`, [kind, id, data])
  else dirty = true
  return data
}
export async function del(kind, id) {
  mem[kind].delete(id)
  if (pool) await pool.query('delete from sezim_docs where kind = $1 and id = $2', [kind, id])
  else dirty = true
}
export const get = (kind, id) => mem[kind].get(id) || null
export const all = (kind) => [...mem[kind].values()]
export const find = (kind, fn) => all(kind).filter(fn)
// [id, дерек] жұптары — кілт бойынша өшіру үшін (мысалы, сессия кілті — токен хэші)
export const entries = (kind) => [...mem[kind].entries()]
export const findOne = (kind, fn) => all(kind).find(fn) || null
