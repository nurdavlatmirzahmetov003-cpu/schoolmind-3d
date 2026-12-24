// 13-кезең: 4 рөлді оқшауланған ДЕМО режимді басқару:
// бастау, рөл/жас ауыстыру, серверлік+жергілікті тазарту (reset), нақты аккаунтқа қауіпсіз өту
import { demoState, initialState } from './store'
import { GREETINGS } from './brand'
import { speak } from './voice'
import { fireworks, uiSound, haptic } from './fx'
import { genitive } from './kazakh'
import { postDemoReset } from './demoApi'

const REAL_BACKUP_KEY = 'sezim_real_backup_v1'
const DEMO_TOUR_EVENT = 'ayala:demo-tour'

export const DEMO_NAMESPACE = 'demo-sandbox-v1'
export const DEMO_NAMES = { kid: 'Айсұлу Нұрлан', teen: 'Әсел Нұрлан', adult: 'Әсел Нұрлан' }
export const DEMO_BOYS = { kid: 'Нұрали', teen: 'Санжар Болат', adult: 'Дәулет' }
export const GENDER_KK = { girl: 'Қыз', boy: 'Ұл' }
export const ROLE_NAMES = { parent: 'Гүлмира Нұрлан', teacher: 'Гүлназ Серікқызы', admin: 'Мектеп әкімшісі' }
export const ROLE_HOME = { student: 'home', parent: 'parent', teacher: 'teacher', admin: 'admin' }
export const ROLE_KK = { student: 'Оқушы', parent: 'Ата-ана', teacher: 'Мұғалім', admin: 'Әкімші' }
export const AGE_KK = { kid: '7–12 жас', teen: '13–17 жас', adult: '18+' }

export function demoProfile(age, role = 'student') {
  return {
    name: role === 'student' ? DEMO_NAMES[age] : (ROLE_NAMES[role] || 'Қонақ'),
    childName: DEMO_NAMES[age],
    childAge: age,
    age: role === 'student' ? age : 'adult',
    role,
    demo: true,
    demoNamespace: DEMO_NAMESPACE,
    helper: 'robo',
  }
}

const applyTheme = (age) => {
  try { document.documentElement.dataset.age = age } catch { /* SSR/Node */ }
}

// Нақты аккаунтқа кірер алдында барлық демо белгілері мен уақытша демо кілттерін тазарту
export function clearDemoContext() {
  try {
    const lsKeys = Object.keys(localStorage)
    for (const k of lsKeys) {
      if (k.startsWith('sezim_demo_') || k.startsWith('ayala_demo_')) localStorage.removeItem(k)
    }
    const ssKeys = Object.keys(sessionStorage)
    for (const k of ssKeys) {
      if (k.startsWith('sezim_demo_') || k.startsWith('ayala_demo_')) sessionStorage.removeItem(k)
    }
    localStorage.removeItem(REAL_BACKUP_KEY)
  } catch { /* ignore */ }
}

// Демоға кіргенде бар болса нақты пайдаланушының жергілікті күйін қорғап сақтап қою
function backupRealStateIfPresent() {
  try {
    const raw = localStorage.getItem('sezim_ai_v1')
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (parsed?.profile?.onboarded && !parsed?.profile?.demo) {
      localStorage.setItem(REAL_BACKUP_KEY, raw)
    }
  } catch { /* ignore */ }
}

export function openDemoTour() {
  try { dispatchEvent(new Event(DEMO_TOUR_EVENT)) } catch { /* */ }
}
export { DEMO_TOUR_EVENT }

export function startDemo(set, { age = 'teen', role = 'student', to, openTour = false } = {}) {
  backupRealStateIfPresent()
  const p = demoProfile(age, role)
  set(demoState(p))
  applyTheme(p.age)
  fireworks(); haptic(14)
  const msg = role === 'student'
    ? GREETINGS[age](p.name)
    : role === 'parent'
      ? `Қош келдіңіз, ${p.name}! Бұл — ата-ана кабинетінің демо көрінісі. ${genitive(p.childName)} оқу нәтижесін көресіз.`
      : role === 'admin'
        ? 'Қош келдіңіз! Бұл — мектеп әкімшісі панелінің оқшауланған демо көрінісі.'
        : `Қош келдіңіз, ${p.name}! Бұл — мұғалім кабинетінің демо көрінісі.`
  speak(msg)
  location.hash = '/' + (to || ROLE_HOME[role] || 'home')
  if (openTour) setTimeout(() => openDemoTour(), 350)
}

export function switchRole(set, role, customRoute = null) {
  uiSound('pop')
  set(x => {
    const age = x.profile.childAge || (x.profile.role === 'student' ? x.profile.age : 'teen')
    const p = demoProfile(age, role)
    applyTheme(p.age)
    return { ...x, profile: { ...x.profile, ...p, demo: true, demoNamespace: DEMO_NAMESPACE } }
  })
  location.hash = '/' + (customRoute || ROLE_HOME[role] || 'home')
}

export function switchGender(set, gender) {
  uiSound('pop')
  set(x => {
    const age = x.profile.childAge || x.profile.age
    const names = gender === 'boy' ? DEMO_BOYS : DEMO_NAMES
    const name = x.profile.role === 'student' ? names[age] || x.profile.name : x.profile.name
    return { ...x, profile: { ...x.profile, gender, name, childName: names[age] || x.profile.childName } }
  })
}

export function switchAge(set, age) {
  uiSound('pop')
  set(x => {
    const p = demoProfile(age, x.profile.role)
    applyTheme(p.age)
    if (x.profile.gender === 'boy') {
      if (p.role === 'student') p.name = DEMO_BOYS[age]
      p.childName = DEMO_BOYS[age]
    }
    return { ...x, profile: { ...x.profile, ...p } }
  })
}

export async function resetDemo(set, profile) {
  try { await postDemoReset() } catch { /* сервер офлайн болса да локалды тазартады */ }
  try {
    const lsKeys = Object.keys(localStorage)
    for (const k of lsKeys) {
      if (k.startsWith('sezim_demo_') || k.startsWith('ayala_demo_')) localStorage.removeItem(k)
    }
  } catch { /* ignore */ }
  set(demoState({
    ...demoProfile(profile.childAge || profile.age, profile.role),
    gender: profile.gender || 'girl',
    ...(profile.gender === 'boy' ? { name: profile.name, childName: profile.childName } : {}),
  }))
  uiSound('pop')
}

export function exitDemo(set, { toAuth = false } = {}) {
  try {
    const backup = !toAuth ? localStorage.getItem(REAL_BACKUP_KEY) : null
    clearDemoContext()
    if (backup) {
      const restored = JSON.parse(backup)
      if (restored?.profile && !restored.profile.demo) {
        set(restored)
        applyTheme(restored.profile.age || 'teen')
        location.hash = '/' + (ROLE_HOME[restored.profile.role] || 'home')
        return
      }
    }
  } catch { /* ignore */ }
  set(initialState())
  applyTheme('teen')
  location.hash = toAuth ? '/auth' : '/'
}
