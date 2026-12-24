// Сабақтардың геймификациясы (6-кезең): ұпай, жұлдыз, атақ, белгілер, серия, күнделікті тапсырмалар.
// Күй: s.lessons = { done: { [lessonId]: { stars, best, xp, at, refl } }, days: ['YYYY-MM-DD', …], badges: [id…] }
import { useCallback } from 'react'
import { useApp } from '../lib/store'

export const XP = { check: 5, binary: 5, order: 10, match: 10, fill: 3, code: 20, bonus: 15, quiz: 4, reflect: 10, platform: 5 }

// Атақтар — барлық сабақтан жиналған жұлдыз саны бойынша
export const RANKS = [
  { min: 0, t: 'Жаңа бастаушы', e: '🌱' },
  { min: 6, t: 'Зерттеуші', e: '🔍' },
  { min: 18, t: 'Жасаушы', e: '🛠️' },
  { min: 40, t: 'Шебер', e: '🏅' },
  { min: 80, t: 'Ayala элчісі', e: '🚀' },
]
export const rankOf = (stars) => [...RANKS].reverse().find(r => stars >= r.min) || RANKS[0]
export const nextRank = (stars) => RANKS.find(r => r.min > stars) || null

export const BADGES = {
  first: { t: 'Алғашқы сабақ', e: '🎓', d: 'Бірінші сабақты аяқтадың' },
  perfect: { t: 'Мінсіз квиз', e: '💯', d: 'Квиздің барлық сұрағына дұрыс жауап' },
  coder: { t: 'Код шебері', e: '🐍', d: 'Python тапсырмасын орындадың' },
  bonus: { t: 'Жұлдызды тапсырма', e: '⭐', d: '★ қосымша тапсырманы орындадың' },
  reflect: { t: 'Ойлы оқушы', e: '💭', d: 'Рефлексияда өз ойыңды жаздың' },
  streak3: { t: '3 күн қатарынан', e: '🔥', d: 'Үш күн қатарынан сабақ оқыдың' },
  brave: { t: 'Батыл', e: '🦁', d: 'Қиналсаң да, сабақты соңына дейін жеткіздің' },
}

const today = () => new Date().toISOString().slice(0, 10)
export const lessonsOf = (s) => ({ done: {}, days: [], badges: [], ...(s.lessons || {}) })
export const totalStars = (L) => Object.values(L.done).reduce((a, d) => a + (d.stars || 0), 0)
export function streakOf(days) {
  const set = new Set(days); let n = 0; const d = new Date()
  if (!set.has(today())) d.setDate(d.getDate() - 1) // бүгін әлі оқымаса — кешеден санаймыз
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1) }
  return n
}
export const starsFor = (score) => score >= 0.85 ? 3 : score >= 0.6 ? 2 : 1

// Күнделікті 3 шағын тапсырма
export function dailyQuests(L) {
  const t = today(), doneToday = Object.values(L.done).filter(d => d.at === t)
  return [
    { id: 'lesson', t: 'Бүгін 1 сабақ оқы', ok: doneToday.length > 0 },
    { id: 'quiz', t: 'Квизден 2 жұлдыздан көп ал', ok: doneToday.some(d => d.stars >= 3) },
    { id: 'refl', t: 'Рефлексияда ойыңды жаз', ok: doneToday.some(d => d.refl?.wish || d.refl?.stars) },
  ]
}

export function useLessonGame() {
  const { s, set, reward, toast } = useApp()
  const L = lessonsOf(s)
  // Сабақ бітті: жұлдыз, XP, күн, белгілер
  const finish = useCallback((lesson, { score, xp, refl, codeOk, bonusOk, struggled }) => {
    const stars = starsFor(score)
    // Белгілерді жаңарту функциясынан тыс есептейміз (StrictMode оны екі рет шақырады)
    const cur = lessonsOf(s), prev = cur.done[lesson.id]
    const days = cur.days.includes(today()) ? cur.days : [...cur.days, today()].slice(-120)
    const has = new Set(cur.badges), earned = []
    const add = (id, cond) => { if (cond && !has.has(id)) { has.add(id); earned.push(id) } }
    add('first', true); add('perfect', score === 1); add('coder', codeOk); add('bonus', bonusOk)
    add('reflect', !!(refl?.wish || refl?.stars || refl?.thumb || refl?.three?.some(Boolean) || refl?.can?.length)); add('streak3', streakOf(days) >= 3); add('brave', struggled)
    const entry = { stars: Math.max(stars, prev?.stars || 0), best: Math.max(score, prev?.best || 0), xp: (prev?.xp || 0) + xp, at: today(), refl }
    set(x => { const c = lessonsOf(x); return { ...x, lessons: { ...c, done: { ...c.done, [lesson.id]: entry }, days, badges: [...new Set([...c.badges, ...has])] } } })
    reward({ xp, coins: stars * 5, reason: lesson.title, showCelebration: false })
    setTimeout(() => earned.forEach(id => toast(`Жаңа белгі: ${BADGES[id].t}`, BADGES[id].e, 'success')), 600)
    return { stars, earned }
  }, [s, set, reward, toast])
  return { s, set, L, finish }
}
