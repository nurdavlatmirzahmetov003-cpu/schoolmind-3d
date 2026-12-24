// Демо режимді басқару: бастау, рөл/жас ауыстыру, қайта толтыру, шығу
import { demoState, initialState } from './store'
import { GREETINGS } from './brand'
import { speak } from './voice'
import { fireworks, uiSound, haptic } from './fx'

export const DEMO_NAMES = { kid: 'Айсұлу', teen: 'Айару', adult: 'Әсел' }
export const DEMO_BOYS = { kid: 'Нұрали', teen: 'Әли', adult: 'Дәулет' }
export const GENDER_KK = { girl: 'Қыз', boy: 'Ұл' }
export const ROLE_NAMES = { parent: 'Гүлмира', teacher: 'Гүлназ Серікқызы' }
export const ROLE_HOME = { student: 'home', parent: 'parent', teacher: 'teacher' }
export const ROLE_KK = { student: 'Оқушы', parent: 'Ата-ана', teacher: 'Мұғалім' }
export const AGE_KK = { kid: '7–12 жас', teen: '13–17 жас', adult: '18+' }

export function demoProfile(age, role = 'student') {
  return { name: role === 'student' ? DEMO_NAMES[age] : ROLE_NAMES[role], childName: DEMO_NAMES[age], childAge: age, age: role === 'student' ? age : 'adult', role, helper: 'robo' }
}
const applyTheme = (age) => { document.documentElement.dataset.age = age }

export function startDemo(set, { age = 'teen', role = 'student', to } = {}) {
  const p = demoProfile(age, role)
  set(demoState(p))
  applyTheme(p.age)
  fireworks(); haptic(14)
  speak(role === 'student' ? GREETINGS[age](p.name) : role === 'parent' ? `Қош келдіңіз, ${p.name}! Бұл — ата-ана кабинеті. ${p.childName}ның апталық көңіл күйін осы жерден көресіз.` : `Қош келдіңіз, ${p.name}! Бұл — мұғалім кабинеті. Class Pulse сыныптың көңіл күйін көрсетеді.`)
  location.hash = '/' + (to || ROLE_HOME[role])
}

export function switchRole(set, role) {
  uiSound('pop')
  set(x => {
    const age = x.profile.childAge || (x.profile.role === 'student' ? x.profile.age : 'teen')
    const p = demoProfile(age, role)
    applyTheme(p.age)
    return { ...x, profile: { ...x.profile, ...p } }
  })
  location.hash = '/' + ROLE_HOME[role]
}

export function switchGender(set, gender) {
  uiSound('pop')
  set(x => {
    const age = x.profile.childAge || x.profile.age, names = gender === 'boy' ? DEMO_BOYS : DEMO_NAMES
    const name = x.profile.role === 'student' ? names[age] || x.profile.name : x.profile.name
    return { ...x, profile: { ...x.profile, gender, name, childName: names[age] || x.profile.childName } }
  })
}
export function switchAge(set, age) {
  uiSound('pop')
  set(x => {
    const p = demoProfile(age, x.profile.role)
    applyTheme(p.age)
    if (x.profile.gender === 'boy') { if (p.role === 'student') p.name = DEMO_BOYS[age]; p.childName = DEMO_BOYS[age] }
    return { ...x, profile: { ...x.profile, ...p } }
  })
}

export function resetDemo(set, profile) {
  set(demoState({ ...demoProfile(profile.childAge || profile.age, profile.role), gender: profile.gender || "girl", ...(profile.gender === "boy" ? { name: profile.name, childName: profile.childName } : {}) }))
  uiSound('pop')
}

export function exitDemo(set) {
  set(initialState())
  applyTheme('teen')
  location.hash = '/'
}
