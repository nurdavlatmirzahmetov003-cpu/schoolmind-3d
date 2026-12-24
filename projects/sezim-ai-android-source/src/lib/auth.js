// Құрылғыдағы аккаунттар: құпиясөз ешқашан ашық сақталмайды (PBKDF2-SHA256, 150 000 айналым, жеке тұз).
// Интернетсіз де жұмыс істейді. Құпиясөзді қалпына келтіру — тіркелгенде берілетін қалпына келтіру коды арқылы.
import { api, setToken, getToken } from './api.js' // .js — Node-та тест (tests/auth.test.mjs) да жүктей алсын
const KEY = 'sezim_accounts_v1'
// Бұлт: сервер қолжетімді болса аккаунт бұлтта да тіркеледі (басқа құрылғыдан кіруге болады).
// Желі жоқ болса (статус жоқ) — құрылғыдағы аккаунт жеткілікті, кейін кіргенде бұлтқа көшіріледі.
const offline = (e) => !e?.status
const ITER = 150000

const enc = new TextEncoder()
const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
const randHex = (n = 16) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a) }

// Қауіпсіз контекст болмаса (мысалы, http://192.168…) — таза JS SHA-256 тізбегі
function sha256js(bytes) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  const l = bytes.length, withPad = new Uint8Array(((l + 9 + 63) >> 6) << 6)
  withPad.set(bytes); withPad[l] = 0x80
  const dv = new DataView(withPad.buffer); dv.setUint32(withPad.length - 4, l * 8)
  const w = new Uint32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n))
  for (let o = 0; o < withPad.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4)
    for (let i = 16; i < 64; i++) { const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0 }
    let [a, b, c, d, e, f, g, h] = H
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0
  }
  const out = new Uint8Array(32); const odv = new DataView(out.buffer); H.forEach((x, i) => odv.setUint32(i * 4, x >>> 0)); return out
}

async function derive(secret, salt, algo) {
  if (algo === 'pbkdf2' && crypto.subtle) {
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits'])
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITER }, key, 256))
  }
  let h = sha256js(enc.encode(salt + '|' + secret))
  for (let i = 0; i < 20000; i++) { const b = new Uint8Array(h.length + salt.length); b.set(h); b.set(enc.encode(salt).slice(0, salt.length), h.length); h = sha256js(b) }
  return hex(h)
}
const ALGO = () => (typeof crypto !== 'undefined' && crypto.subtle ? 'pbkdf2' : 'sha-chain')

const readAll = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
const writeAll = (a) => localStorage.setItem(KEY, JSON.stringify(a))
export const normEmail = (e) => String(e || '').trim().toLowerCase()

// ---------- Тексеру ----------
export const emailError = (e) => !e.trim() ? 'Электрондық поштаңды жаз' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim()) ? '' : 'Пошта дұрыс емес (мысалы: ayaru@mail.kz)'
export function passwordScore(p) {
  let s = 0
  if (p.length >= 8) s++
  if (p.length >= 12) s++
  if (/[a-zа-яәіңғүұқөһ]/.test(p) && /[A-ZА-ЯӘІҢҒҮҰҚӨҺ]/.test(p)) s++
  if (/\d/.test(p)) s++
  if (/[^\w\sа-яәіңғүұқөһА-ЯӘІҢҒҮҰҚӨҺ]/.test(p)) s++
  return Math.min(4, s)
}
export const passwordError = (p) => p.length < 8 ? 'Кемінде 8 таңба болсын' : !/\d/.test(p) || !/\D/.test(p) ? 'Әріп пен санды араластыр' : ''

// Қалпына келтіру коды: XXXX-XXXX-XXXX (шатастыратын әріптерсіз)
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function recoveryCode() { const a = new Uint8Array(12); crypto.getRandomValues(a); const s = [...a].map(x => ALPH[x % ALPH.length]).join(''); return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}` }
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

// ---------- Аккаунт әрекеттері ----------
export const accountExists = (email) => !!readAll()[normEmail(email)]

export async function register({ name, email, password }) {
  const id = normEmail(email)
  const all = readAll()
  if (all[id]) throw new Error('Бұл поштамен аккаунт бар. «Кіру» бетіне өт.')
  const algo = ALGO(), salt = randHex(), rsalt = randHex()
  const code = recoveryCode()
  try { const r = await api('/api/auth/register', { name: name.trim(), email: id, password, recovery: code }); setToken(r.token) }
  catch (e) { if (!offline(e)) throw new Error(e.message) }
  all[id] = { email: id, name: name.trim(), algo, salt, hash: await derive(password, salt, algo), rsalt, rhash: await derive(normCode(code), rsalt, algo), createdAt: Date.now(), snapshot: null, fails: 0, lockUntil: 0 }
  writeAll(all)
  return { email: id, name: name.trim(), code }
}

export async function signIn(email, password) {
  const id = normEmail(email)
  const all = readAll(), acc = all[id]
  // 1) Бұлттағы аккаунт (кез келген құрылғыдан)
  try {
    const r = await api('/api/auth/login', { email: id, password })
    setToken(r.token)
    return { email: id, name: r.user.name, snapshot: r.state || acc?.snapshot || null, cloud: true }
  } catch (e) {
    if (!offline(e) && !(e.status === 404 && acc)) throw new Error(e.message)
  }
  if (!acc) throw new Error('Мұндай поштамен аккаунт табылмады')
  if (acc.lockUntil > Date.now()) throw new Error(`Тым көп әрекет. ${Math.ceil((acc.lockUntil - Date.now()) / 1000)} секундтан кейін қайталап көр`)
  const ok = (await derive(password, acc.salt, acc.algo)) === acc.hash
  if (!ok) {
    acc.fails = (acc.fails || 0) + 1
    if (acc.fails >= 5) { acc.lockUntil = Date.now() + 60000; acc.fails = 0 }
    writeAll(all)
    throw new Error('Құпиясөз қате')
  }
  acc.fails = 0; acc.lastLogin = Date.now(); writeAll(all)
  // 2) Тек құрылғыда бар ескі аккаунт — бұлтқа көшіреміз (сол құпиясөзбен)
  try { const r = await api('/api/auth/register', { name: acc.name, email: id, password }); setToken(r.token); if (acc.snapshot) await api('/api/me/state', { state: acc.snapshot }) } catch { /* желі жоқ — кейін */ }
  return { email: id, name: acc.name, snapshot: acc.snapshot }
}

export async function resetPassword(email, code, newPassword) {
  const id = normEmail(email)
  const all = readAll(), acc = all[id]
  if (!acc) {
    const fresh = recoveryCode()
    try { await api('/api/auth/reset', { email: id, code, password: newPassword, newRecovery: fresh }); return { code: fresh } }
    catch (e) { throw new Error(offline(e) ? 'Мұндай поштамен аккаунт табылмады' : e.message) }
  }
  if ((await derive(normCode(code), acc.rsalt, acc.algo)) !== acc.rhash) throw new Error('Қалпына келтіру коды сәйкес келмейді')
  acc.salt = randHex(); acc.hash = await derive(newPassword, acc.salt, acc.algo)
  const fresh = recoveryCode(); acc.rsalt = randHex(); acc.rhash = await derive(normCode(fresh), acc.rsalt, acc.algo)
  acc.fails = 0; acc.lockUntil = 0
  writeAll(all)
  try { await api('/api/auth/reset', { email: id, code, password: newPassword, newRecovery: fresh }) } catch { /* бұлтта жоқ болуы мүмкін */ }
  return { code: fresh }
}

// Шыққанда аккаунттың прогресін сақтау, кіргенде қайтару
export function saveSnapshot(email, state) {
  const all = readAll(), acc = all[normEmail(email)]
  if (acc) { acc.snapshot = state; writeAll(all) }
  if (getToken()) { api('/api/me/state', { state }).catch(() => {}); api('/api/auth/logout', {}).catch(() => {}).finally(() => setToken('')) }
}
// Бұлтқа күйді жіберу (App әр өзгерістен кейін бірнеше секунд күтіп шақырады)
let pushT = null
export function pushState(state) {
  if (!getToken() || state?.profile?.demo) return
  clearTimeout(pushT)
  pushT = setTimeout(() => api('/api/me/state', { state }).catch(() => {}), 4000)
}
export const cloudSignedIn = () => !!getToken()

// Аккаунтты біржола өшіру: сервердегі жазба (құпиясөзбен расталады) + осы құрылғыдағы жергілікті көшірме
export async function deleteAccount(email, password) {
  if (getToken()) await api('/api/me/delete', { password })
  const all = readAll(); delete all[String(email || '').trim().toLowerCase()]; writeAll(all)
  setToken('')
  return { ok: true }
}
