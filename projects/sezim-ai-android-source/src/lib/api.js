// Сервермен байланыс. ЖИ қолжетімсіз болса — қате лақтырады, бет «демо» нұсқасын көрсетеді.

// Android APK (Capacitor) ішінде сайт https://localhost-тан ашылады — API бірыңғай канондық Ayala доменіне барады
import { CANONICAL_ORIGIN } from './origin.js'
const NATIVE = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.()
export const API_BASE = import.meta.env?.VITE_API_BASE || (NATIVE ? CANONICAL_ORIGIN : '')
const BASE = API_BASE
const TOKEN_KEY = 'sezim_token'
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || '' } catch { return '' } }
export const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY) } catch { /* жоқ */ } }

export async function api(path, body, { method } = {}) {
  const tok = getToken()
  const res = await fetch(BASE + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { code: data.code, status: res.status })
  return data
}

let health = null
export async function aiStatus(force = false) {
  if (health && !force) return health
  try { health = await api('/api/health') } catch { health = { ok: false, ai: false } }
  return health
}
export const resetAiStatus = () => { health = null }

export function fileToDataUrl(file) {
  return new Promise((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(r.result)
    r.onerror = no
    r.readAsDataURL(file)
  })
}

// Суретті кішірейту (сервер мен желіге жеңіл болу үшін)
export async function shrinkImage(dataUrl, max = 900, quality = 0.82) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = dataUrl })
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', quality)
}
