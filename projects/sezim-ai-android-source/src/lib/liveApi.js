// 06-кезең: Тірі сынып API клиенті (Bearer токен + синтетикалық демо-рөлдерді қауіпсіз жіберу, офлайн кезек).
import { API_BASE, getToken } from './api'
import { resolveCanonicalOrigin } from './origin.js'

const DEV_KEY = 'ayala_device_id'
export function getDeviceId() {
  try {
    let id = sessionStorage.getItem(DEV_KEY)
    if (!id) {
      id = 'dev-' + Math.random().toString(36).slice(2, 10)
      sessionStorage.setItem(DEV_KEY, id)
    }
    return id
  } catch {
    return 'dev-web'
  }
}

export function buildActorFromProfile(profile) {
  if (!profile?.onboarded) return null
  const role = profile.role || 'student'
  if (role === 'teacher') {
    return { id: profile.id || 'teacher-gulnaz', name: profile.name || 'Гүлназ Серік', role: 'teacher' }
  }
  if (role === 'admin') {
    return { id: profile.id || 'admin', name: profile.name || 'Әкімші', role: 'admin' }
  }
  if (role === 'parent') {
    return { id: profile.id || 'parent-gulmira', name: profile.name || 'Гүлмира Қайратқызы', role: 'parent' }
  }
  // Синтетикалық демо оқушыны сынып тізіміндегі ID-мен сәйкестендіру
  let id = profile.id || ''
  if (!id) {
    const nm = String(profile.name || '').toLowerCase()
    if (nm.includes('айсұлу')) id = 'stu-aisulu'
    else if (nm.includes('әлихан')) id = 'stu-alikhan'
    else if (nm.includes('санжар')) id = 'stu-sanzhar'
    else if (nm.includes('бөгде') || nm.includes('нұрбол')) id = 'stu-outsider'
    else id = 'stu-asel'
  }
  return { id, name: profile.name || 'Әсел Нұрлан', role, classId: profile.classId || '' }
}

export async function liveApi(path, body, { method, profile } = {}) {
  const tok = getToken()
  const actor = buildActorFromProfile(profile)
  const headers = {
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(tok ? { Authorization: 'Bearer ' + tok } : {}),
    ...(actor ? { 'X-Ayala-Actor': encodeURIComponent(JSON.stringify(actor)) } : {}),
  }
  const res = await fetch(API_BASE + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.code || '' })
  }
  return data
}

// Желі үзілгенде тапсырманы жергілікті кезекте сақтау («Жіберілмеді · офлайн сақталды»)
const QUEUE_KEY = 'ayala_live_unsent_v1'
export function loadUnsentQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '{}') } catch { return {} }
}
export function saveUnsentSubmission(sessionId, entry) {
  try {
    const q = loadUnsentQueue()
    q[sessionId] = entry
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
  } catch { /* */ }
}
export function clearUnsentSubmission(sessionId) {
  try {
    const q = loadUnsentQueue()
    delete q[sessionId]
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
  } catch { /* */ }
}

// Қосылу URL-і (тек таза шақыру коды — құпиясөз бен оқушы дерегі ЖОҚ!)
export function buildInviteUrl(code) {
  const origin = resolveCanonicalOrigin()
  const pathname = typeof window !== 'undefined' && !window.Capacitor?.isNativePlatform?.() ? window.location.pathname : '/'
  return `${origin}${pathname}#/join?code=${encodeURIComponent(String(code || '').toUpperCase())}`
}
