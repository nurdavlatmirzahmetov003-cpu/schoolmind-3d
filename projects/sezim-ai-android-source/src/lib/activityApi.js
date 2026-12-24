// 08-кезең: Оқушы белсенділігі API клиенті және мектеп уақыт белдеуі (Asia/Almaty) пішімдеушісі.
import { API_BASE, getToken } from './api'
import { buildActorFromProfile } from './liveApi'

function resolveActor(profile, roleOverride) {
  if (roleOverride === 'admin') {
    return { id: profile?.id || 'admin', name: profile?.name || 'Әкімші', role: 'admin' }
  }
  const base = buildActorFromProfile(profile)
  if (base) return base
  if (roleOverride === 'teacher') return { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
  if (roleOverride === 'parent') return { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', role: 'parent' }
  if (roleOverride === 'student') return { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
  return null
}

export async function activityApi(path, body, { method, profile, roleOverride } = {}) {
  const tok = getToken()
  let adminTok = ''
  try { adminTok = sessionStorage.getItem('sezim_admin_token') || '' } catch { /* */ }
  const actor = resolveActor(profile, roleOverride)
  const headers = {
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(roleOverride === 'admin' && adminTok ? { Authorization: 'Bearer ' + adminTok } : tok ? { Authorization: 'Bearer ' + tok } : {}),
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

const KK_MONTHS = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел']

export function fmtSchoolTime(iso) {
  if (!iso) return '—'
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Almaty',
      day: '2-digit', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date(iso))
    const get = (t) => parts.find(p => p.type === t)?.value || ''
    const mIdx = Math.max(0, Number(get('month')) - 1)
    return `${get('day')} ${KK_MONTHS[mIdx] || ''}, ${get('hour')}:${get('minute')}`
  } catch {
    return String(iso)
  }
}
