// Робот-көмекшінің ортақ «тақырыбы»: профильдегі жыныс пен жасқа қарай бүкіл сайттағы роботтар өзгереді.
// App профиль өзгерген сайын setRobotTheme() шақырады; <Robot> props-та түс берілмесе, осы тақырыпты алады.
import { useSyncExternalStore } from 'react'
import { PAL } from './palette'

let theme = { gender: 'girl', age: 'teen' }
const subs = new Set()
export function setRobotTheme(next) {
  const t = { gender: next.gender === 'boy' ? 'boy' : 'girl', age: ['kid', 'teen', 'adult'].includes(next.age) ? next.age : 'teen' }
  if (t.gender === theme.gender && t.age === theme.age) return
  theme = t; subs.forEach(f => f())
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }
export const useRobotTheme = () => useSyncExternalStore(subscribe, () => theme, () => theme)

// Жыныс: қыз — лаванда/күлгін, кеудесінде жалбыз жүрек; ұл — ашық көк, жүрексіз, кеудесінде көк энергия ядросы
export const GENDER_LOOK = {
  girl: { accent: PAL.violet, collar: PAL.lav, tip: null, chest: 'heart', shell: PAL.shell },
  boy: { accent: '#3E9BEA', collar: '#A8D8FF', tip: '#5CC2FF', chest: 'core', shell: '#F3F9FF' },
}
// Жас: кішкентайларға — үлкен басты, домалақ «ойыншық» робот; жасөспірімге — қалыпты; ересекке — сабырлы, жинақы пішін
export const AGE_LOOK = {
  kid: { headScale: 1.3, bodyScale: [1.04, 0.94, 1.04] },
  teen: { headScale: 1.14, bodyScale: [1, 1, 1] },
  adult: { headScale: 1.02, bodyScale: [0.96, 1.06, 0.96] },
}
