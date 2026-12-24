// Бұлттағы аккаунттар мен әлеуметтік бөлік: тіркелу/кіру, күйді синхрондау, ата-ана/мұғалім байланысы,
// оқушы ↔ ересек хабарламалары, сайтқа пікір (5 жұлдыз, ақау) және админ панелі.
// Құпиясөз: PBKDF2-SHA256 (120 000 айналым, жеке тұз). Сессия токені клиентте, серверде тек оның SHA-256 хэші.
import crypto from 'node:crypto'
import * as db from './db.js'

const ITER = 120000
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')
const hashPw = (pw, salt) => crypto.pbkdf2Sync(String(pw), salt, ITER, 32, 'sha256').toString('hex')
const err = (status, message) => Object.assign(new Error(message), { status })
const normEmail = (e) => String(e || '').trim().toLowerCase()
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = (n = 6) => Array.from({ length: n }, () => CODE_ABC[crypto.randomInt(CODE_ABC.length)]).join('')
// Бір ғана админ: жеке логин + құпиясөз (хэші ортада ADMIN_PASS_HASH = salt:hash). Аккаунттардан тәуелсіз.
const ADMIN_LOGIN = () => (process.env.ADMIN_LOGIN || 'sezim-admin').trim().toLowerCase()
const ADMIN_HASH = () => process.env.ADMIN_PASS_HASH || ''
const adminFails = new Map() // ip → { n, until }
function adminSession(req) {
  const h = req.headers.authorization || ''
  const tok = h.startsWith('Bearer ') ? h.slice(7).trim() : ''
  const s = tok && db.get('session', sha(tok))
  if (s && s.admin && s.exp > Date.now()) return s
  const u = authUser(req)
  if (u && u.role === 'admin') return { admin: true, userId: u.id }
  return null
}
export const needAdmin = (req) => { if (!adminSession(req)) throw err(401, 'Админ ретінде кіріңіз') }
const ROLES = ['student', 'parent', 'teacher']
const normRec = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

export function publicUser(u) {
  if (!u) return null
  return { id: u.id, email: u.email, name: u.name, role: u.role, gender: u.gender || 'girl', age: u.age || 'teen', linkCode: u.role === 'student' ? u.linkCode : undefined, createdAt: u.createdAt }
}
export function authUser(req) {
  const h = req.headers.authorization || ''
  const tok = h.startsWith('Bearer ') ? h.slice(7).trim() : ''
  if (!tok) return null
  const s = db.get('session', sha(tok))
  if (!s || s.exp < Date.now()) return null
  return db.get('user', s.userId)
}
const need = (req) => { const u = authUser(req); if (!u) throw err(401, 'Алдымен аккаунтқа кіріңіз'); return u }
async function newSession(u) {
  const tok = crypto.randomBytes(32).toString('hex')
  await db.put('session', sha(tok), { userId: u.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 90, at: Date.now() })
  return tok
}
async function dropWhere(kind, fn) { for (const [id, v] of db.entries(kind)) if (fn(v)) await db.del(kind, id) }
const linked = (a, b) => db.findOne('link', l => (l.adultId === a && l.childId === b) || (l.adultId === b && l.childId === a))
const nameOf = (id) => db.get('user', id)?.name || 'Қолданушы'

export async function seedSchoolAccounts() {
  const accounts = [
    { id: 'admin', email: 'admin@cyberquestkz.com', pass: 'Admin2026!', name: 'Мектеп әкімшісі', role: 'admin', age: 'adult', gender: 'girl', linkCode: 'ADMN00' },
    { id: 'teacher-gulnaz', email: 'mugalim@cyberquestkz.com', pass: 'Mugalim2026!', name: 'Гүлназ Серікқызы', role: 'teacher', age: 'adult', gender: 'girl', linkCode: 'TCHR01' },
    { id: 'parent-gulmira', email: 'ata-ana@cyberquestkz.com', pass: 'AtaAna2026!', name: 'Гүлмира Қайратқызы', role: 'parent', age: 'adult', gender: 'girl', linkCode: 'PRNT01' },
    { id: 'stu-aisulu', email: '2synyp@cyberquestkz.com', pass: 'Ayala2026!', name: 'Айсұлу Бекжан', role: 'student', age: 'kid', gender: 'girl', classId: 'cls-2a', grade: 2, linkCode: 'AY2A01' },
    { id: 'stu-erasyl', email: '3synyp@cyberquestkz.com', pass: 'Ayala2026!', name: 'Ерасыл Самат', role: 'student', age: 'kid', gender: 'boy', classId: 'cls-3a', grade: 3, linkCode: 'AY3A02' },
    { id: 'stu-miras', email: '6synyp@cyberquestkz.com', pass: 'Ayala2026!', name: 'Мирас Әбіл', role: 'student', age: 'teen', gender: 'boy', classId: 'cls-6b', grade: 6, linkCode: 'AY6B03' },
    { id: 'stu-asel', email: '8synyp@cyberquestkz.com', pass: 'Ayala2026!', name: 'Әсел Нұрлан', role: 'student', age: 'teen', gender: 'girl', classId: 'cls-8a', grade: 8, linkCode: 'AY8A04' },
    { id: 'stu-timur', email: '10synyp@cyberquestkz.com', pass: 'Ayala2026!', name: 'Тимур Қуат', role: 'student', age: 'adult', gender: 'boy', classId: 'cls-10a', grade: 10, linkCode: 'AY10A5' },
    { id: 'stu-bekzat', email: '11synyp@cyberquestkz.com', pass: 'Ayala2026!', name: 'Бекзат Ғалым', role: 'student', age: 'adult', gender: 'boy', classId: 'cls-11a', grade: 11, linkCode: 'AY11A6' },
  ]
  const now = new Date().toISOString()
  for (const a of accounts) {
    if (db.findOne('user', u => u.email === a.email)) continue
    const salt = crypto.randomBytes(16).toString('hex')
    const state = {
      profile: {
        id: a.id,
        name: a.name,
        role: a.role,
        age: a.age,
        gender: a.gender,
        ...(a.grade ? { grade: a.grade } : {}),
        ...(a.classId ? { classId: a.classId } : {}),
        childName: 'Әсел Нұрлан',
        onboarded: true,
        demo: false,
        account: a.email,
        helper: 'robo',
      },
      settings: { voice: true, sound: true, textSize: 'md' },
      pet: { name: 'Бипи', color: 'lavender', hunger: 85, joy: 90, energy: 90, owned: [], equipped: {} },
      xp: 120,
      coins: 40,
      streak: 3,
      diary: [],
      achievements: {},
      challenges: { date: '', done: [] },
      games: {},
      skills: {},
      eqPath: {},
      alerts: [],
      ...(a.grade ? { inf: { grade: a.grade } } : {}),
    }
    await db.put('user', a.id, {
      id: a.id,
      email: a.email,
      name: a.name,
      role: a.role,
      gender: a.gender,
      age: a.age,
      ...(a.classId ? { classId: a.classId } : {}),
      ...(a.grade ? { grade: a.grade } : {}),
      salt,
      hash: hashPw(a.pass, salt),
      rhash: hashPw(`REC-${a.linkCode}-2026`, salt),
      linkCode: a.linkCode,
      createdAt: now,
      state,
      stateAt: now,
      fails: 0,
      lockUntil: 0,
    })
  }
  const studentIds = ['stu-aisulu', 'stu-erasyl', 'stu-miras', 'stu-asel', 'stu-timur', 'stu-bekzat']
  for (const sid of studentIds) {
    for (const [adultId, kind] of [['teacher-gulnaz', 'teacher'], ['parent-gulmira', 'parent']]) {
      if (!linked(adultId, sid)) {
        await db.put('link', `lnk-${adultId}-${sid}`, { adultId, childId: sid, kind, at: now })
      }
    }
  }
}

export const accountRoutes = {
  // ---------- Тіркелу / кіру ----------
  'POST /api/auth/register': async (b) => {
    const email = normEmail(b.email), name = String(b.name || '').trim().slice(0, 40)
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw err(400, 'Email форматы қате')
    if (String(b.password || '').length < 6) throw err(400, 'Құпиясөз кемінде 6 таңба болсын')
    if (name.length < 2) throw err(400, 'Атыңызды жазыңыз')
    if (db.findOne('user', u => u.email === email)) throw err(409, 'Бұл email тіркелген. «Кіру» батырмасын басыңыз')
    let linkCode = code(); while (db.findOne('user', u => u.linkCode === linkCode)) linkCode = code()
    const salt = crypto.randomBytes(16).toString('hex')
    const u = { id: crypto.randomUUID(), email, name, role: ROLES.includes(b.role) ? b.role : 'student', gender: b.gender === 'boy' ? 'boy' : 'girl', age: ['kid', 'teen', 'adult'].includes(b.age) ? b.age : 'teen', salt, hash: hashPw(b.password, salt), rhash: b.recovery ? hashPw(normRec(b.recovery), salt) : null, linkCode, createdAt: new Date().toISOString(), state: null, fails: 0, lockUntil: 0 }
    await db.put('user', u.id, u)
    return { token: await newSession(u), user: publicUser(u) }
  },
  'POST /api/auth/login': async (b) => {
    const u = db.findOne('user', x => x.email === normEmail(b.email))
    if (!u) throw err(404, 'Мұндай email тіркелмеген')
    if (u.lockUntil > Date.now()) throw err(429, `Тым көп қате әрекет. ${Math.ceil((u.lockUntil - Date.now()) / 60000)} минуттан кейін қайталаңыз`)
    if (hashPw(b.password, u.salt) !== u.hash) {
      u.fails = (u.fails || 0) + 1; if (u.fails >= 5) { u.lockUntil = Date.now() + 5 * 60000; u.fails = 0 }
      await db.put('user', u.id, u); throw err(401, 'Құпиясөз қате')
    }
    u.fails = 0; u.lastLogin = new Date().toISOString(); await db.put('user', u.id, u)
    return { token: await newSession(u), user: publicUser(u), state: u.state }
  },
  'POST /api/auth/reset': async (b) => {
    const u = db.findOne('user', x => x.email === normEmail(b.email))
    if (!u || !u.rhash || hashPw(normRec(b.code), u.salt) !== u.rhash) throw err(400, 'Қалпына келтіру коды сәйкес келмейді')
    if (String(b.password || '').length < 6) throw err(400, 'Құпиясөз кемінде 6 таңба болсын')
    const salt = crypto.randomBytes(16).toString('hex')
    u.salt = salt; u.hash = hashPw(b.password, salt); u.rhash = b.newRecovery ? hashPw(normRec(b.newRecovery), salt) : null; u.fails = 0; u.lockUntil = 0
    await db.put('user', u.id, u)
    return { ok: true }
  },
  'POST /api/auth/logout': async (_b, _u, req) => { const h = req.headers.authorization || ''; if (h.startsWith('Bearer ')) await db.del('session', sha(h.slice(7).trim())); return { ok: true } },
  // Аккаунтты біржола өшіру (Google Play талабы): құпиясөзбен расталады; сессиялар, байланыстар,
  // хабарламалар және сақталған күй өшіріледі; пікірлер жасырын қалады (автор белгісі алынады).
  'POST /api/me/delete': async (b, _u, req) => {
    const u = need(req)
    if (hashPw(String(b.password || ''), u.salt) !== u.hash) throw err(401, 'Құпиясөз қате')
    await dropWhere('session', x => x.userId === u.id)
    await dropWhere('link', l => l.adultId === u.id || l.childId === u.id)
    await dropWhere('message', m => m.from === u.id || m.to === u.id)
    for (const f of db.find('feedback', x => x.userId === u.id)) { f.userId = null; f.name = 'Өшірілген қолданушы'; f.contact = ''; await db.put('feedback', f.id, f) }
    await db.del('user', u.id)
    return { ok: true }
  },
  'GET /api/me': async (_b, _u, req) => { const u = need(req); return { user: publicUser(u), state: u.state, stateAt: u.stateAt || null } },
  'POST /api/me/state': async (b, _u, req) => {
    const u = need(req)
    const json = JSON.stringify(b.state || null)
    if (json.length > 3_000_000) throw err(413, 'Деректер тым үлкен')
    u.state = b.state; u.stateAt = new Date().toISOString()
    const p = b.state?.profile; if (p) { if (p.name) u.name = String(p.name).slice(0, 40); if (p.gender) u.gender = p.gender === 'boy' ? 'boy' : 'girl'; if (p.age) u.age = p.age }
    await db.put('user', u.id, u)
    return { ok: true, at: u.stateAt }
  },

  // ---------- Ата-ана / мұғалім байланысы ----------
  'POST /api/links/join': async (b, _u, req) => {
    const u = need(req)
    if (u.role === 'student') throw err(400, 'Байланыс кодын ата-ана немесе мұғалім енгізеді')
    const child = db.findOne('user', x => x.role === 'student' && x.linkCode === String(b.code || '').trim().toUpperCase())
    if (!child) throw err(404, 'Мұндай оқушы коды табылмады')
    if (!linked(u.id, child.id)) await db.put('link', crypto.randomUUID(), { adultId: u.id, childId: child.id, kind: u.role, at: new Date().toISOString() })
    return { ok: true, child: { id: child.id, name: child.name } }
  },
  'GET /api/links': async (_b, _u, req) => {
    const u = need(req)
    const ls = db.find('link', l => l.adultId === u.id || l.childId === u.id)
    return { people: ls.map(l => { const other = db.get('user', l.adultId === u.id ? l.childId : l.adultId); return other && { id: other.id, name: other.name, role: other.role, gender: other.gender } }).filter(Boolean) }
  },

  // ---------- Хабарламалар (оқушы ↔ ата-ана/мұғалім) ----------
  'POST /api/messages': async (b, _u, req) => {
    const u = need(req), to = db.get('user', String(b.to || ''))
    if (!to || !linked(u.id, to.id)) throw err(403, 'Бұл адаммен байланыс жоқ')
    const text = String(b.text || '').trim().slice(0, 2000)
    if (!text) throw err(400, 'Хабарлама бос')
    const m = { id: crypto.randomUUID(), from: u.id, to: to.id, about: ['me', 'friend', 'other'].includes(b.about) ? b.about : 'other', urgent: !!b.urgent, text, at: new Date().toISOString(), readAt: null }
    await db.put('message', m.id, m)
    return { message: m }
  },
  'GET /api/messages': async (_b, url, req) => {
    const u = need(req), w = url.searchParams.get('with')
    if (w) {
      const list = db.find('message', m => (m.from === u.id && m.to === w) || (m.from === w && m.to === u.id)).sort((a, b) => a.at.localeCompare(b.at))
      for (const m of list) if (m.to === u.id && !m.readAt) { m.readAt = new Date().toISOString(); await db.put('message', m.id, m) }
      return { messages: list.slice(-200) }
    }
    const mine = db.find('message', m => m.from === u.id || m.to === u.id)
    const byPeer = {}
    for (const m of mine) { const peer = m.from === u.id ? m.to : m.from; const c = byPeer[peer] ||= { id: peer, name: nameOf(peer), role: db.get('user', peer)?.role, unread: 0, last: null }; if (m.to === u.id && !m.readAt) c.unread++; if (!c.last || m.at > c.last.at) c.last = m }
    return { threads: Object.values(byPeer).sort((a, b) => (b.last?.at || '').localeCompare(a.last?.at || '')) }
  },

  // ---------- Пікір / ақау ----------
  'POST /api/feedback': async (b, _u, req) => {
    const u = authUser(req)
    const rating = Math.max(0, Math.min(5, Math.round(Number(b.rating) || 0)))
    const text = String(b.text || '').trim().slice(0, 2000)
    if (!rating && !text) throw err(400, 'Жұлдыз қойыңыз немесе пікір жазыңыз')
    const f = { id: crypto.randomUUID(), rating, kind: ['bug', 'message'].includes(b.kind) ? b.kind : 'review', contact: String(b.contact || '').slice(0, 80), text, page: String(b.page || '').slice(0, 80), ua: String(b.ua || '').slice(0, 160), name: u?.name || String(b.name || 'Қонақ').slice(0, 40), role: u?.role || String(b.role || ''), userId: u?.id || null, at: new Date().toISOString(), status: 'new' }
    await db.put('feedback', f.id, f)
    return { ok: true }
  },
  // ---------- Админ ----------
  'POST /api/admin/login': async (b, _u, req) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
    const f = adminFails.get(ip) || { n: 0, until: 0 }
    if (f.until > Date.now()) throw err(429, `Тым көп қате әрекет. ${Math.ceil((f.until - Date.now()) / 60000)} минуттан кейін қайталаңыз`)
    const [salt, hash] = ADMIN_HASH().split(':')
    const ok = !!(salt && hash) && String(b.login || '').trim().toLowerCase() === ADMIN_LOGIN() && crypto.timingSafeEqual(Buffer.from(hashPw(b.password || '', salt), 'hex'), Buffer.from(hash, 'hex'))
    if (!ok) { f.n++; if (f.n >= 5) { f.until = Date.now() + 15 * 60000; f.n = 0 } adminFails.set(ip, f); throw err(401, salt ? 'Логин немесе құпиясөз қате' : 'Админ құпиясөзі серверде орнатылмаған') }
    adminFails.delete(ip)
    const tok = crypto.randomBytes(32).toString('hex')
    await db.put('session', sha(tok), { admin: true, exp: Date.now() + 1000 * 60 * 60 * 12, at: Date.now() })
    return { token: tok }
  },
  'GET /api/admin/feedback': async (_b, _u, req) => {
    needAdmin(req)
    const list = db.all('feedback').sort((a, b) => b.at.localeCompare(a.at))
    const rated = list.filter(f => f.rating), avg = rated.length ? rated.reduce((s, f) => s + f.rating, 0) / rated.length : 0
    const dist = [1, 2, 3, 4, 5].map(n => rated.filter(f => f.rating === n).length)
    return { feedback: list, stats: { messages: list.filter(f => f.kind === 'message' && f.status === 'new').length, total: list.length, avg: Math.round(avg * 10) / 10, dist, bugs: list.filter(f => f.kind === 'bug' && f.status !== 'done').length, users: db.all('user').length, students: db.find('user', x => x.role === 'student').length, db: db.dbMode() } }
  },
  // ---------- Тіркелген қолданушылар (тек админге; құпиясөз хэштері мен токендер ЖІБЕРІЛМЕЙДІ)
  'GET /api/admin/users': async (_b, _u, req) => {
    needAdmin(req)
    const users = db.all('user').map(u => ({
      id: u.id, name: u.name || '', email: u.email || '', role: u.role || 'student', gender: u.gender || '', age: u.age || '',
      createdAt: u.createdAt || '', lastLogin: u.lastLogin || '', syncedAt: u.stateAt || '',
      xp: Number(u.state?.xp) || 0, streak: Number(u.state?.streak) || 0,
    })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    return { users }
  },
  // ---------- Сайт баптаулары (админ өзгертеді, барлығына қолданылады) ----------
  'GET /api/site': async () => db.get('config', 'site') || { announce: null, hidden: [] },
  'POST /api/admin/site': async (b, _u, req) => {
    needAdmin(req)
    const SECTIONS = ['scan', 'chat', 'skills', 'games', 'pet', 'friends', 'diary', 'learn', 'unity', 'calm', 'achievements', 'messages']
    const a = b.announce || {}
    const site = {
      announce: a.text && String(a.text).trim() ? { text: String(a.text).trim().slice(0, 280), tone: ['info', 'success', 'warn'].includes(a.tone) ? a.tone : 'info', link: String(a.link || '').slice(0, 200) } : null,
      hidden: (Array.isArray(b.hidden) ? b.hidden : []).filter(x => SECTIONS.includes(x)),
      at: new Date().toISOString(),
    }
    await db.put('config', 'site', site)
    return site
  },
  'POST /api/admin/feedback/status': async (b, _u, req) => {
    needAdmin(req)
    const f = db.get('feedback', String(b.id || '')); if (!f) throw err(404, 'Табылмады')
    if (b.delete) { await db.del('feedback', f.id); return { ok: true } }
    f.status = ['new', 'seen', 'done'].includes(b.status) ? b.status : f.status; await db.put('feedback', f.id, f)
    return { ok: true }
  },
}
