import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ACHIEVEMENTS, CERT_FOR, SHOP } from '../data/catalog'
import { EMO_KEYS, levelFromXp } from './emotions'
import { saveSnapshot } from './auth'

const KEY = 'sezim_ai_v1'
const today = () => new Date().toISOString().slice(0, 10)
export const uid = () => Math.random().toString(36).slice(2, 10)

export const initialState = () => ({
  profile: { name: '', age: 'teen', gender: 'girl', role: 'student', demo: false, onboarded: false, helper: 'robo', consent: false, parentConsent: false },
  pet: { name: 'Бипи', color: 'lavender', hunger: 70, joy: 70, energy: 80, owned: [], equipped: {}, lastCare: Date.now() },
  xp: 0, coins: 50, streak: 0, lastActive: null, activeDays: [],
  diary: [], scans: [],
  chats: { study: [], sport: [], psy: [] }, saveChats: true,
  achievements: {}, certificates: [], tx: [],
  learn: {}, games: {}, challenges: { date: null, done: [] }, weekly: { week: null, done: 0 },
  garden: [], bots: [], lessonFeedback: [],
  sharing: { parent: true, teacher: false, parentLevel: 'weekly' },
  alerts: [],
  friends: null,
  classes: [],
  settings: { voice: true, sound: true, haptics: true, voiceName: '', textSize: 'md', theme: 'light', palette: 'lavender', font: 'default', contrast: false, captions: false, motion: 'full', lite: false, readAloud: false, bigTargets: false },
})

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initialState()
    const base = initialState()
    const s = JSON.parse(raw)
    return { ...base, ...s, profile: { ...base.profile, ...s.profile }, pet: { ...base.pet, ...s.pet }, settings: { ...base.settings, ...s.settings }, chats: { ...base.chats, ...s.chats } }
  } catch { return initialState() }
}

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }) {
  const [s, setS] = useState(load)
  const [celebration, setCelebration] = useState(null)
  const [toasts, setToasts] = useState([])
  const ref = useRef(s)
  ref.current = s

  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* толы */ }
      if (s.profile.account && !s.profile.demo && s.profile.onboarded) { try { saveSnapshot(s.profile.account, s) } catch { /* толы */ } }
    }, 400)
    return () => clearTimeout(t)
  }, [s])

  const set = useCallback((patch) => setS(prev => {
    const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }
    return next
  }), [])

  // kind: info | success | error
  const toast = useCallback((text, icon = '✨', kind = 'info') => {
    const id = uid()
    setToasts(t => [...t.slice(-3), { id, text, icon, kind }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200)
  }, [])
  const dismissToast = useCallback((id) => setToasts(t => t.filter(x => x.id !== id)), [])

  const celebrate = useCallback((c) => setCelebration(c), [])

  const reward = useCallback(({ xp = 0, coins = 0, reason = '', showCelebration = true }) => {
    const prev = ref.current
    const before = levelFromXp(prev.xp)
    const after = levelFromXp(prev.xp + xp)
    setS(p => ({
      ...p, xp: p.xp + xp, coins: p.coins + coins,
      tx: coins ? [{ id: uid(), date: new Date().toISOString(), amount: coins, reason }, ...p.tx].slice(0, 200) : p.tx,
    }))
    if (xp || coins) toast(`+${xp} XP${coins ? `  +${coins} 🪙` : ''} · ${reason}`, '⭐')
    if (after > before) {
      if (showCelebration) setTimeout(() => setCelebration({ type: 'level', level: after, title: `${after}-деңгей!`, text: 'Сенің питомецің өсті! Жаңа мүмкіндіктер ашылды.' }), 400)
      if (after >= 5) unlockRef.current?.('level_5', { showCelebration })
      if (after >= 10) unlockRef.current?.('level_10', { showCelebration })
    }
  }, [toast])

  const unlockRef = useRef(null)
  const unlock = useCallback((id, { showCelebration = true } = {}) => {
    if (ref.current.achievements[id]) return
    const a = ACHIEVEMENTS.find(x => x.id === id)
    if (!a) return
    const cert = CERT_FOR.includes(id)
    setS(p => ({
      ...p,
      achievements: { ...p.achievements, [id]: new Date().toISOString() },
      certificates: cert ? [{ id: uid(), ach: id, date: new Date().toISOString() }, ...p.certificates] : p.certificates,
    }))
    reward({ xp: a.xp, coins: Math.round(a.xp / 2), reason: a.title, showCelebration })
    if (showCelebration) setCelebration({ type: 'achievement', ach: a, cert, title: a.title, text: a.desc })
  }, [reward])
  unlockRef.current = unlock

  // Күнделікті белсенділік және серия
  useEffect(() => {
    if (!s.profile.onboarded) return
    const d = today()
    if (s.lastActive === d) return
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    const streak = s.lastActive === y ? s.streak + 1 : 1
    set(p => ({ ...p, lastActive: d, streak, activeDays: [...new Set([...(p.activeDays || []), d])].slice(-120) }))
    if (streak >= 3) setTimeout(() => unlock('streak_3'), 1500)
  }, [s.profile.onboarded, s.lastActive, s.streak, set, unlock])

  // Питомецтің қажеттіліктері уақыт өте азаяды
  useEffect(() => {
    const id = setInterval(() => set(p => {
      const hours = (Date.now() - (p.pet.lastCare || Date.now())) / 3600000
      if (hours < 0.5) return p
      const drop = Math.min(30, Math.floor(hours * 3))
      return { ...p, pet: { ...p.pet, hunger: Math.max(5, p.pet.hunger - drop), joy: Math.max(5, p.pet.joy - Math.floor(drop / 2)), lastCare: Date.now() } }
    }), 60000)
    return () => clearInterval(id)
  }, [set])

  const value = useMemo(() => ({ s, set, reward, unlock, celebrate, celebration, setCelebration, toast, toasts, dismissToast }), [s, set, reward, unlock, celebrate, celebration, toast, toasts, dismissToast])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// ---------- Демо деректер ----------
export function demoState(profile) {
  const base = initialState()
  const now = Date.now()
  const notes = ['Сабақта жақсы баға алдым', 'Досыммен ренжісіп қалдым', 'Бақылау жұмысы алдында қобалжыдым', 'Тыныс жаттығуы көмектесті', 'Футболда жеңдік!', 'Әжеме барып келдім', 'Үй жұмысы көп болды', 'Жаңа кітап бастадым', 'Ұйқым қанбады', 'Python есебін өзім шығардым']
  const pattern = ['joy', 'calm', 'anxiety', 'joy', 'disappointment', 'calm', 'joy', 'surprise', 'sadness', 'joy', 'calm', 'anger', 'joy', 'calm']
  const diary = Array.from({ length: 30 }, (_, i) => {
    const e = pattern[i % pattern.length]
    return { id: 'd' + i, date: new Date(now - (29 - i) * 86400000 - 3600000 * (i % 5)).toISOString(), emotion: e, intensity: 40 + ((i * 17) % 55), note: notes[i % notes.length], reasons: [['Сабақ'], ['Достар'], ['Сабақ', 'Ұйқы'], ['Денсаулық'], ['Спорт'], ['Отбасы']][i % 6], source: ['manual', 'text', 'voice', 'camera'][i % 4] }
  })
  return {
    ...base,
    profile: { ...base.profile, ...profile, demo: true, onboarded: true, consent: true, parentConsent: true },
    xp: 6200, coins: 99999, streak: 12, lastActive: new Date().toISOString().slice(0, 10),
    pet: { ...base.pet, name: profile.petName || 'Бипи', owned: ['bow', 'fx-sparkle'], equipped: { effect: 'fx-sparkle' }, hunger: 90, joy: 95 },
    diary,
    achievements: Object.fromEntries(ACHIEVEMENTS.map((a, i) => [a.id, new Date(now - i * 86400000).toISOString()])),
    certificates: CERT_FOR.map((ach, i) => ({ id: 'c' + i, ach, date: new Date(now - i * 2 * 86400000).toISOString() })),
    tx: [
      { id: 't1', date: new Date(now - 3600000).toISOString(), amount: 50, reason: 'Empathy Quest' },
      { id: 't2', date: new Date(now - 7200000).toISOString(), amount: -400, reason: 'Тәж сатып алынды' },
      { id: 't3', date: new Date(now - 86400000).toISOString(), amount: 120, reason: 'EQ Escape Room' },
    ],
    garden: Array.from({ length: 12 }, (_, i) => ({ id: 'g' + i, type: i % 6, x: 8 + (i * 23) % 84, y: 30 + (i * 37) % 55, date: new Date(now - i * 86400000).toISOString() })),
    games: { empathy: { level: 4, best: 12 }, detective: { done: true }, escape: { done: true }, future: { endings: ['a', 'b', 'c'] } },
    learn: { python: { level: 3, correct: 14, wrong: 3, done: true }, numbers: { level: 2, correct: 8, wrong: 2, done: true } },
    alerts: [{ id: 'a1', date: new Date(now - 5 * 3600000).toISOString(), level: 'medium', category: 'distress', excerpt: '«ешкімге керек емеспін сияқты»', bot: 'psy', student: profile.name || 'Оқушы', seen: false }],
    classes: [demoClass()],
    ...demoExtras(now),
  }
}

// Демо бөлімдері бос көрінбеуі үшін қосымша деректер
function demoExtras(now) {
  const iso = (ms) => new Date(now - ms).toISOString()
  const scanEmo = ['joy', 'calm', 'anxiety', 'joy', 'surprise', 'calm', 'sadness', 'joy', 'calm', 'joy']
  const ask = (q, a, mins) => [{ id: 'u' + mins, role: 'user', text: q, date: iso(mins * 60000 + 30000) }, { id: 'a' + mins, role: 'assistant', text: a, date: iso(mins * 60000) }]
  return {
    scans: scanEmo.map((emotion, i) => ({ date: iso((i + 1) * 20 * 3600000), mode: ['text', 'voice', 'face'][i % 3], emotion })),
    challenges: { date: new Date().toISOString().slice(0, 10), done: [0] },
    weekly: { week: null, done: 4 },
    friends: { code: 'AY7K3P', memberId: 'me', demo: true },
    withdrawRequests: [{ id: 'wr-demo', student: 'Айару', coins: 100, tenge: 50, dest: 'Демо түбіртек', status: 'pending', date: new Date(now - 3600000).toISOString() }],
    bots: [{ id: 'b1', name: 'КөмекБот', rules: [{ id: 'r1', cond: 'anxiety', action: 'breath', loop: 'once' }, { id: 'r2', cond: 'sadness', action: 'friend', loop: 'once' }] }],
    chats: {
      study: ask('for циклі қалай жұмыс істейді?', 'Жақсы сұрақ! 🙂 for циклі бір әрекетті бірнеше рет қайталайды. Мысалы: `for i in range(3): print(i)` → 0, 1, 2 шығарады. Өзің 1-ден 5-ке дейін шығарып көресің бе?', 180),
      sport: ask('Ұйқым қанбайды, не істесем болады?', 'Ұйқыға 30 минут қалғанда телефонды қойып, бөлмені салқындатып көр. Күнде бір уақытта жату — ең тиімді әдет. 💤', 1500),
      psy: ask('Ертеңгі емтиханға қобалжып жүрмін', 'Қобалжу — сен үшін маңызды екенінің белгісі 💜 Қазір бірге 4-7-8 тыныс жасап көрейік: 4 санап дем ал, 7 ұста, 8 санап шығар.', 3000),
    },
  }
}

export function demoClass() {
  const names = ['Айару', 'Нұрдәулет', 'Дана', 'Ерасыл', 'Аружан', 'Мирас', 'Томирис', 'Әлихан', 'Жансая', 'Бекзат', 'Інжу', 'Санжар']
  const lessons = ['Python: циклдар', 'Санау жүйелері', 'Логикалық операциялар', 'Алгоритмдер', 'ЖИ негіздері']
  return {
    id: 'cls1', code: 'INF7A2', name: '7«А» Информатика', created: new Date().toISOString(),
    students: names.map((n, i) => ({ id: 's' + i, name: n, progress: 40 + (i * 13) % 60, tasks: 3 + (i % 5) })),
    tasks: [
      { id: 'tk1', title: 'Empathy Quest 2-деңгей', type: 'empathy', due: '2026-11-10', done: 9 },
      { id: 'tk2', title: 'Python: циклдар тесті', type: 'learn', due: '2026-11-12', done: 7 },
    ],
    feedback: lessons.flatMap((l, li) => names.slice(0, 8 + li).map((_, i) => ({
      lesson: l, clarity: Math.max(1, Math.min(5, 4 - (li === 1 ? 1.5 : 0) + ((i * 7) % 3) - 1)),
      mood: EMO_KEYS[(i + li * 2) % EMO_KEYS.length], hard: li === 1 ? ((i % 3) === 0 ? 'Екілік → ондық аудару' : 'Он алтылық жүйе') : (i % 4 === 0 ? 'Шартты оператор' : ''), light: ['green', 'yellow', 'green', 'red', 'green', 'yellow'][(i + li * 3) % 6], question: i === 2 && li === 1 ? 'Он алтылық жүйеде A мен F неге әріппен жазылады?' : i === 3 && li === 0 ? 'while мен for-ды қашан таңдаймыз?' : '',
    }))),
  }
}
