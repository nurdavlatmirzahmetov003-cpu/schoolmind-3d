// «Информатика + ЖИ» бөлімінің ортақ логикасы: сынып, BKT білім моделі, көңіл күйге қарай режим, сертификат.
import { useCallback } from 'react'
import { useApp, uid } from './store'
import { unitsOf } from '../data/informatics'

const DEF_GRADE = { kid: 3, teen: 8, adult: 10 }
export const infOf = (s) => ({ grade: DEF_GRADE[s.profile.age] || 8, textbook: '', notes: {}, bkt: {}, code: {}, labs: {}, ai: {}, pulse: null, ...(s.inf || {}) })

// ---------- Bayesian Knowledge Tracing (әр тақырып = бір дағды) ----------
// pL — меңгеру ықтималдығы. Параметрлер көп таңдаулы тестке сай: болжап табу 0.25, жаңылысу 0.1, үйрену 0.15.
export const BKT = { init: 0.2, learn: 0.15, slip: 0.1, guess: 0.25, mastered: 0.85 }
export function bktUpdate(pL = BKT.init, correct) {
  const { slip, guess, learn } = BKT
  const post = correct ? (pL * (1 - slip)) / (pL * (1 - slip) + (1 - pL) * guess) : (pL * slip) / (pL * slip + (1 - pL) * (1 - guess))
  return Math.min(0.999, post + (1 - post) * learn)
}
export const mastery = (inf, id) => inf.bkt[id] ?? BKT.init
export const isMastered = (inf, id) => mastery(inf, id) >= BKT.mastered

// ---------- Көңіл күй → оқу режимі ----------
export const MOODS = [
  { id: 'great', e: '😊', t: 'Жақсы', mode: 'normal' },
  { id: 'curious', e: '🤩', t: 'Қызық, күрделірек бер', mode: 'challenge' },
  { id: 'meh', e: '😐', t: 'Орташа', mode: 'normal' },
  { id: 'tired', e: '😣', t: 'Шаршадым / қиын', mode: 'review' },
  { id: 'anxious', e: '😟', t: 'Уайымдап тұрмын', mode: 'review' },
]
export const MODES = {
  review: { t: 'Қайталау режимі', d: 'Жеңіл сұрақтардан бастаймыз, асықпаймыз. Әр жауаптан кейін түсіндірме бар.', icon: '🌱' },
  normal: { t: 'Қалыпты режим', d: 'Жеңілден күрделіге қарай.', icon: '📘' },
  challenge: { t: 'Сынақ режимі', d: 'Күрделі сұрақтардан бастаймыз. Батыл бол!', icon: '🚀' },
}
export function orderQuestions(qs, mode) {
  const easy = qs.filter(q => q.lv === 1), hard = qs.filter(q => q.lv !== 1)
  if (mode === 'review') return [...easy, ...hard.slice(0, 1)]
  if (mode === 'challenge') return [...hard, ...easy]
  return [...easy, ...hard]
}

export function useInf() {
  const { s, set, reward, unlock, celebrate, toast } = useApp()
  const inf = infOf(s)
  const patch = useCallback((p) => set(x => { const cur = infOf(x); return { ...x, inf: { ...cur, ...(typeof p === 'function' ? p(cur) : p) } } }), [set])

  // Тақырып жауабы → BKT; барлық тақырып меңгерілсе — сынып сертификаты
  const answer = useCallback((unitId, correct) => {
    let after
    set(x => {
      const cur = infOf(x)
      after = bktUpdate(cur.bkt[unitId] ?? BKT.init, correct)
      return { ...x, inf: { ...cur, bkt: { ...cur.bkt, [unitId]: after } } }
    })
    return after
  }, [set])

  const checkGradeCert = useCallback((g) => {
    const cur = infOf(s)
    const units = unitsOf(g)
    if (!units.length || !units.every(u => isMastered(cur, u.id))) return false
    if ((s.certificates || []).some(c => c.ach === 'inf_grade' && c.grade === g)) return false
    set(x => ({ ...x, certificates: [{ id: uid(), ach: 'inf_grade', grade: g, date: new Date().toISOString() }, ...(x.certificates || [])] }))
    if (!s.achievements?.inf_grade) unlock('inf_grade', { showCelebration: false })
    reward({ xp: 80, coins: 40, reason: `«Информатика және ЖИ» ${g}-сынып`, showCelebration: false })
    celebrate({ type: 'achievement', ach: { icon: '🎓', title: `${g}-сынып модулі` }, cert: true, title: `${g}-сынып модулі аяқталды!`, text: `«Информатика және ЖИ» ${g}-сынып модулін толық меңгердің. Мақтау қағазың дайын.` })
    return true
  }, [s, set, unlock, reward, celebrate])

  return { s, inf, patch, answer, checkGradeCert, reward, unlock, toast, set }
}
