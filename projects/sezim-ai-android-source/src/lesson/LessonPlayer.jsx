// Сабақ ойнатқышы. ҚМЖ құрылымы: сабақтың басы (қызығушылық, мақсат, жоспар, көңіл күй) →
// ортасы (интерактивті түсіндіру, практика) → соңы (квиз, рефлексия, нәтиже).
// v3 2-кезең: толық экранды сабақ режимі — 48 px жоғарғы жолақ (✕ · тақырып · ⋯), жіңішке прогресс,
// БІР төменгі навигация жолағы (ішкі беттер де осы арқылы, nav.js), көмекшілер телефонда — робот батырмасы мен парақ,
// компьютерде — 300 px оң баған. Сабақ күйі құрылғыда сақталады: қайта кірсе — сол қадам, сол бет, квиз күйі.
// Көмекшілер: Білгір — кеңес пен «Түсінбедім»; Сезім — қатарынан қате болса қолдайды; Сергек — үзіліс (Wellbeing.jsx).
import { Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X, Zap, MoreHorizontal, Volume2, VolumeX, MessageSquareHeart, LogOut, RotateCcw, Minus, Plus, MessageCircleQuestion } from 'lucide-react'
import { BLOCKS, Choice, Quiz, Reflection } from './blocks'
import { loadObjectives } from './catalog'
import { getClassPlan } from './classPlans'
import { useLessonGame, BADGES, XP } from './game'
import { api } from '../lib/api'
import { ROBOTS } from '../data/robots'
import { useInf } from '../lib/inf'
import { BOOKS, bookUrl, firstPage } from './books'
import { speak } from '../lib/voice'
import { useTutor, TutorPanel, openAsk } from './Ask'
import { BreakCard, breakEvery, useLessonClock, FinishShare, FocusCard, TiredCard, focus, HERE, AWAY } from './Wellbeing'
import { CONTENT_CSS } from './Content'
import { Button, IconButton, Chip, Card, Callout, ProgressDots, Tile, Tiles, Stat, BottomSheet, Toast } from './ui'
import { NavCtx, useSubNav, useEntry, useReport, loadResume, saveResumeState, clearResume } from './nav'
import { uiSound, chime, fireworks, setSoundEnabled, stopConfetti } from '../lib/fx'

const MOODS = [
  { id: 'great', e: '🤩', t: 'Керемет' }, { id: 'ok', e: '🙂', t: 'Жақсы' },
  { id: 'tired', e: '😴', t: 'Шаршадым' }, { id: 'worried', e: '😟', t: 'Уайымдап тұрмын' },
]
const PLAN_IC = { slide: '📖', binary: '💡', order: '🔢', match: '🔗', fill: '✏️', code: '🐍', platform: '🧪' }
// Негізгі батырма өшірулі тұрғанда — себебі (жолақтың үстінде)
const STEP_HINT = { slide: 'Алдымен сұраққа жауап бер', binary: 'Барлық санды жина', order: 'Алдымен ретін тексер', match: 'Барлық жұпты тап', fill: 'Бос орындарды толтыр', code: 'Кодыңды тексеруден өткіз', platform: '«Орындадым» деп белгіле' }
const MOOD_REPLY = {
  great: { who: 'study', text: 'Керемет! Көңіл күйің жақсы болса, бүгін көп нәрсе үйренеміз. ★ белгісі бар тапсырма кездессе — оны да байқап көр!' },
  ok: { who: 'study', text: 'Жақсы! Бастадық — бірге түсінеміз.' },
  tired: { who: 'sport', text: 'Шаршасаң — алдымен иығыңды 3 рет айналдырып, бір стақан су ішіп ал. Сосын бастаймыз!' },
  worried: { who: 'psy', text: 'Уайымдау — қалыпты нәрсе. Асықпаймыз: қиын болса, «Түсінбедім» батырмасы әрқашан бар. Мен қасыңдамын.' },
}
const SCALES = [0.9, 1, 1.1, 1.2, 1.3]
// Көмекшілер панелінің қойындылары
const HTABS = [{ id: 'bilgir', r: 'study', t: 'Білгір' }, { id: 'sezim', r: 'psy', t: 'Сезім' }, { id: 'sergek', r: 'sport', t: 'Сергек' }]
const TAB_OF = { study: 'bilgir', psy: 'sezim', sport: 'sergek' }
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v } catch { return d } }
const lsSet = (k, v) => { try { localStorage.setItem(k, v) } catch { /* жоқ */ } }

// Экран ені ≥ 1024 px: тақырып жолағында уақыт пен XP, қадам картасы, оң жақта көмекші бағаны
function useWide() {
  const q = '(min-width: 1024px)'
  const [w, setW] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(q).matches)
  useEffect(() => { const m = window.matchMedia(q); const f = () => setW(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return w
}

// Оқу мақсаттары: мәтіндері бөлек жүктеледі (сабақтың ашылуын күттірмеу үшін)
function Objectives({ list }) {
  use(loadObjectives())
  return list.map(o => <p key={o.code}><b>{o.code}</b>{o.text ? ` — ${o.text}` : ''}</p>)
}

export default function LessonPlayer({ lesson, onExit, onNext }) {
  const { finish, s: app, set: setApp } = useLessonGame()
  const wide = useWide()
  const [combo, setCombo] = useState(0)
  const [pops, setPops] = useState([])
  const { answer } = useInf()
  const steps = useMemo(() => ['intro', ...lesson.blocks.map((_, i) => i), 'quiz', 'reflect', 'finish'], [lesson])
  // Сақталған күй: сол қадам, сол бет, квиз (нәтиже беті сақталмайды)
  const saved = useRef(undefined)
  if (saved.current === undefined) { const r = loadResume(lesson.id); saved.current = r && r.si > 0 && r.si < steps.length - 1 ? r : null }
  const R0 = saved.current
  const [si, setSi] = useState(R0?.si || 0)
  const [ready, setReady] = useState(() => R0 ? Object.fromEntries(Array.from({ length: R0.si }, (_, k) => [k, true])) : { 0: false })
  const [xp, setXp] = useState(R0?.xp || 0)
  const [say, setSay] = useState(R0 ? { who: 'sport', text: 'Қайта келгеніңе қуаныштымын! Тоқтаған жерден жалғастырамыз 💪' } : { who: 'study', text: `Сәлем! Бүгінгі тақырып: «${lesson.title}». Бастайық па?` })
  const [mood, setMood] = useState(R0?.mood || null)
  const [brk, setBrk] = useState(false)
  const [focusOn, setFocusOn] = useState(false)
  const [tired, setTired] = useState(null)
  const [sub, setSub] = useState(null)
  const [menu, setMenu] = useState(false)
  const [help, setHelp] = useState(false)
  const [bubble, setBubble] = useState(false)
  const [unread, setUnread] = useState(false)
  const [helpTab, setHelpTab] = useState('bilgir')
  const [nudgeT, setNudgeT] = useState(null)
  const [pulse, setPulse] = useState(false)
  const [codeHelp, setCodeHelp] = useState(false)
  const firstWrong = useRef(new Set())
  const [resumed, setResumed] = useState(!!R0)
  const [scale, setScale] = useState(() => { const v = +lsGet('ayala_lscale', 1); return SCALES.includes(v) ? v : 1 })
  const [sound, setSound] = useState(() => lsGet('ayala_lsound', '0') === '1')
  const sig = useRef({ fast: [], hard: 0, idle: 0, focusAt: 0, tiredAt: 0 })
  const checkTiredRef = useRef(null)
  const [result, setResult] = useState(null)
  const stat = useRef({ wrongRow: 0, rightRow: 0, struggled: false, code: false, bonus: false, score: 0 })
  const started = useRef(Date.now())
  const opened = useRef(Date.now())
  const step = steps[si]
  // Білгір чаты көмекшілер панелінің ішінде (күйі сабақ бойы сақталады)
  const tutor = useTutor(lesson, step, setSay)
  const tutorRef = useRef(tutor); tutorRef.current = tutor
  const hw = useRef({}); hw.current = { help, wide }

  // ---- Навигация контексті: ішкі беттер, қайта кіру нүктесі, күйді хабарлау ----
  const siRef = useRef(si); siRef.current = si
  const entry = useRef(R0 ? { si: R0.si, page: R0.page, quiz: R0.quiz } : null)
  const rep = useRef(R0 ? { page: R0.page, quiz: R0.quiz } : {})
  const live = useRef({}); live.current = { xp, mood }
  const persist = useCallback(() => {
    if (steps[siRef.current] === 'finish') return
    saveResumeState(lesson.id, { si: siRef.current, xp: live.current.xp, mood: live.current.mood, ...rep.current })
  }, [lesson.id, steps])
  const nav = useMemo(() => ({
    setSub,
    takeEntry: (key) => { const e = entry.current; if (!e || e.si !== siRef.current || !(key in e)) return null; const v = e[key]; delete e[key]; return v ?? null },
    report: (o) => { Object.assign(rep.current, o); persist() },
  }), [persist])
  useEffect(() => { if (si > 0) persist() }, [si, xp, mood]) // eslint-disable-line react-hooks/exhaustive-deps
  const toStep = (k, fromEnd = false) => {
    rep.current = {}; entry.current = fromEnd ? { si: k, page: 'end' } : null
    setSub(null); setSi(k); window.scrollTo({ top: 0 })
  }
  const go = (d) => { uiSound('tap'); toStep(Math.max(0, Math.min(steps.length - 1, si + d)), d < 0) }
  const restart = () => {
    clearResume(lesson.id); setMenu(false); toStep(0); setReady({ 0: false }); setMood(null); setXp(0); setCombo(0)
    stat.current = { wrongRow: 0, rightRow: 0, struggled: false, code: false, bonus: false, score: 0 }
    setSay({ who: 'study', text: `Басынан бастаймыз: «${lesson.title}». Дайынсың ба?` })
  }

  // ---- Толық экранды режим: қосымшаның жоғарғы/төменгі мәзірі мен «Пікір» батырмасы жасырылады ----
  useEffect(() => {
    const h = document.documentElement
    h.classList.add('lesson-mode')
    const vv = window.visualViewport
    // Телефон пернетақтасы ашылса — төменгі жолақ пен көмекші батырма жасырылады
    const kb = () => h.classList.toggle('kb-open', !!vv && window.innerHeight - vv.height > 140)
    vv?.addEventListener('resize', kb)
    return () => { h.classList.remove('lesson-mode', 'kb-open'); vv?.removeEventListener('resize', kb) }
  }, [])
  // Сабақ ішінде интерфейс дыбыстары әдепкі бойынша өшірулі (⋯ мәзірінен қосылады)
  useEffect(() => { setSoundEnabled(sound); lsSet('ayala_lsound', sound ? '1' : '0') }, [sound])
  useEffect(() => () => { setSoundEnabled(app?.settings?.sound !== false); stopConfetti() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { lsSet('ayala_lscale', String(scale)) }, [scale])
  // Python қадамы бар сабақ: редактор (жеңіл) бет ашылғаннан 4 с кейін, ал Python (~10 MB) — оқушы код қадамына
  // 2 қадам қалғанда ғана жүктеледі. Сол қадамға жеткенде күтпейді, service worker сақтап, интернетсіз де ашады
  const codeStep = useMemo(() => lesson.blocks.findIndex(b => b.t === 'code') + 1, [lesson]) // 0 — код жоқ
  const pyAsked = useRef(false)
  useEffect(() => {
    if (!codeStep) return
    const t = setTimeout(() => import('./CodeTask').catch(() => {}), 4000)
    return () => clearTimeout(t)
  }, [codeStep])
  useEffect(() => {
    if (!codeStep || pyAsked.current || si < codeStep - 2) return
    const c = navigator.connection
    if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return
    pyAsked.current = true
    import('../lib/py').then(m => m.whenReady()).catch(() => {})
  }, [si, codeStep])
  useEffect(() => { if (!resumed) return; const t = setTimeout(() => setResumed(false), 3500); return () => clearTimeout(t) }, [resumed])
  useLessonClock(step !== 'finish')

  // ---- Көмекшілердің ұсыныстары — жиілігі шектеулі: хабар 2 минутта біреу, терезе (фокус, шаршау, үзіліс) 10 минутта біреу ----
  // Функциялар тек ref пен setState қолданады — сондықтан ескі жабылулардан (useCallback, setInterval) да дұрыс жұмыс істейді.
  const gate = useRef({ nudgeAt: -1e12, modalAt: -1e12 })
  const k = () => (import.meta.env.DEV && window.__lpScale) || 1
  const trace = (kind, shown) => { if (import.meta.env.DEV) (window.__lpLog = window.__lpLog || []).push({ kind, shown, t: Date.now() }) }
  const canNudge = () => Date.now() - gate.current.nudgeAt >= 120000 * k()
  const canModal = () => Date.now() - gate.current.modalAt >= 600000 * k()
  // Сөз әрқашан жаңарады; рұқсат болса — батырмасы бар хабар (toast) немесе телефонда көпіршік, әйтпесе тек қызыл белгі
  const notify = (kind, m, toast = null) => {
    setSay(m)
    if (hw.current.help) { trace(kind, false); return false }
    if (!canNudge()) { trace(kind, false); if (!hw.current.wide) setUnread(true); return false }
    gate.current.nudgeAt = Date.now(); trace(kind, true)
    if (toast) setNudgeT({ ...toast, id: Date.now() })
    else if (!hw.current.wide) setBubble(true)
    if (!hw.current.wide) setUnread(true)
    return true
  }
  const modal = (kind, show) => { if (!canModal()) { trace(kind, false); return false } gate.current.modalAt = Date.now(); trace(kind, true); show(); return true }
  // Код екі рет өтпесе: батырма дірілдейді, Білгір қойындысы «Кодыңды бірге қарайық» ұсынысымен ашылады
  function codeNudge(m) {
    setSay(m); setCodeHelp(true); setPulse(true); setTimeout(() => setPulse(false), 4000)
    if (canNudge() && !hw.current.help) { gate.current.nudgeAt = Date.now(); trace('code2', true); setHelpTab('bilgir'); setHelp(true); setUnread(false) }
    else { trace('code2', false); setUnread(true) }
  }
  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(false), 5000); return () => clearTimeout(t) }, [bubble, say])
  useEffect(() => { if (!nudgeT) return; const t = setTimeout(() => setNudgeT(null), 6000); return () => clearTimeout(t) }, [nudgeT])
  // Жай жаңа сөз (мақтау, көңіл күйге жауап) — телефонда тек қызыл белгі
  const sayInit = useRef(say)
  useEffect(() => { if (say !== sayInit.current && !help && !wide) setUnread(true) }, [say]) // eslint-disable-line react-hooks/exhaustive-deps
  if (import.meta.env.DEV) window.__lp = { notify, modal, codeNudge, gate: gate.current, step: () => siRef.current }

  const helper = useCallback((m) => { if (m?.kind === 'code2') return codeNudge(m); setSay(m) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Әр жауап: XP + эмоция мониторы (қатарынан 2 қате → Сезім, 4 дұрыс → Білгір мақтайды)
  const onResult = useCallback((ok, gain = 0, extra = {}) => {
    if (extra.code) stat.current.code = true
    if (extra.bonus) stat.current.bonus = true
    const st = stat.current
    if (extra.shielded) return
    if (ok) { st.rightRow++; st.wrongRow = 0 } else { st.wrongRow++; st.rightRow = 0 }
    st.maxCombo = Math.max(st.maxCombo || 0, st.rightRow)
    setCombo(st.rightRow)
    if (gain) {
      const mult = st.rightRow >= 5 ? 3 : st.rightRow >= 3 ? 2 : 1
      const total = gain * mult
      setXp(x => x + total)
      const id = Date.now() + Math.random()
      setPops(p => [...p.slice(-3), { id, t: '+' + total + ' XP' + (mult > 1 ? ' ×' + mult : '') }])
      setTimeout(() => setPops(p => p.filter(x => x.id !== id)), 1400)
      if (st.rightRow === 3 || st.rightRow === 5) chime('ok')
    }
    // Блоктағы бірінші қате — шағын хабар «Неге қате? Білгірден сұра» (терезе емес)
    const why = 'Мен қате жауап бердім. Неге қате екенін түсіндірші, бірақ дұрыс жауапты бірден айтпа — бағыт бер.'
    if (!ok && !extra.quiz && !firstWrong.current.has(siRef.current)) { firstWrong.current.add(siRef.current); notify('wrong', { who: 'study', text: 'Қате болды — бұл да үйренудің бөлігі. Неге қате екенін бірге ойланайық па?', act: { label: '🤔 Неге қате?', ask: why } }, { text: 'Неге қате? Білгірден сұра', label: 'Сұрау', ask: why }) }
    else if (st.wrongRow === 2) { st.struggled = true; notify('struggle', { who: 'psy', text: 'Қиындау болып жатыр — бұл қалыпты. Терең тыныс алып, қайта оқып көрейік.', act: { label: '💬 Бірге шешейік', ask: 'Қиналып жатырмын. Осы тапсырманы қадамдап түсіндірші.' } }) }
    if (st.wrongRow === 3) setTimeout(() => checkTiredRef.current?.(), 50)
    if (st.wrongRow === 4) modal('hard', () => setBrk('hard'))
    if (st.rightRow === 4) setSay({ who: 'study', text: 'Тамаша! Қатарынан төрт дұрыс жауап — сен бұл тақырыпты жақсы түсініп жатырсың!' })
  }, [])
  const markReady = useCallback(() => setReady(r => ({ ...r, [si]: true })), [si])

  // Сергек: 20 минут сайын үзіліс (кішкентайларға — 15)
  useEffect(() => {
    const every = breakEvery(lesson.grade)
    const t = setInterval(() => { if (Date.now() - started.current >= every && modal('break', () => setBrk('time'))) started.current = Date.now() }, 30000)
    return () => clearInterval(t)
  }, [lesson.grade])

  // Сезім (камерасыз монитор): бір қадамда 90 секунд әрекетсіз тұрса — қолдау сөзі (әр қадамда бір рет)
  useEffect(() => {
    if (step === 'finish') return
    let last = Date.now(), said = false
    const poke = () => { last = Date.now() }
    const ev = ['pointerdown', 'keydown', 'scroll']
    ev.forEach(e => window.addEventListener(e, poke, { passive: true }))
    const t = setInterval(() => {
      if (!said && Date.now() - last > 90000) { said = true; sig.current.idle++; notify('idle', { who: 'psy', text: 'Ойланып тұрсың ба? Қиын болса — Білгірге сұрақ қой, шаршасаң — бір минут демал.' }) }
    }, 10000)
    return () => { clearInterval(t); ev.forEach(e => window.removeEventListener(e, poke)) }
  }, [step])
  // Оқушының өзін-өзі бағалауы: «Қиын» → Сезім қолдайды, Білгір көмек ұсынады; «Оңай» → қиынырақ тапсырма
  const selfRate = (hard) => {
    uiSound('tap')
    if (hard) { sig.current.hard++; setTimeout(checkTired, 50); stat.current.struggled = true; setSay({ who: 'psy', text: 'Қиын болуы — қалыпты жағдай: ми дәл қазір өсіп жатыр 💜 Асықпа. «Түсінбедім» немесе Білгірге сұрақ — бірге шешеміз.' }); return }
    const bonusIdx = lesson.blocks.findIndex(b => b.bonus || b.level === 3)
    const hasPractice = (lesson.practice || []).length > 0
    setSay({ who: 'study', text: bonusIdx >= 0 ? `Керемет! Онда ★ қиынырақ тапсырма сені күтіп тұр (${bonusIdx + 2}-қадам). Байқап көр!`
      : hasPractice ? 'Тамаша! Сабақтан кейін практика-сабақта қиынырақ тапсырма бар. Ал қазір — тақырыпты досыңа түсіндіріп көр: бұл ең күшті тексеру!'
        : 'Тамаша! Қиынырақ сынақ: осы тақырып бойынша өзің бір сұрақ құрастырып, сыныптасыңа қой.' })
  }

  // ---- Асығу детекторы: сұрақты оқымай тым жылдам басу (оқу жылдамдығына қарай шек) ----
  useEffect(() => {
    const h = (e) => {
      const { ms, ok, len } = e.detail || {}
      const limit = Math.min(3500, Math.max(1200, (len || 40) * 25))
      const S = sig.current, now = Date.now()
      if (ms < limit) S.fast = [...S.fast.filter(t => now - t < 120000), now]
      const rushed = ms < limit && (S.fast.length >= 3 || (!ok && S.fast.length >= 2))
      if (rushed && now - S.focusAt > 180000 && step !== 'finish') {
        // Нұсқалар 3 минут бойы 1,8 с кешігіп ашылады; фокус терезесі — терезелер шегі рұқсат етсе ғана
        S.focusAt = now; S.fast = []; focus.until = now + 180000
        modal('focus', () => setFocusOn(true))
        setSay({ who: 'psy', text: 'Асықпа — сен үлгересің. Сұрақты соңына дейін оқып, сосын таңда.' })
      }
    }
    window.addEventListener('ayala:answer', h)
    return () => window.removeEventListener('ayala:answer', h)
  }, [step])
  // ---- Шаршау детекторы: көңіл күй, уақыт, қатарынан қате, «қиын», әрекетсіздік, асығу ----
  const checkTired = useCallback(() => {
    const S = sig.current, st = stat.current, now = Date.now()
    if (now - S.tiredAt < 600000 || brk || focusOn || tired) return
    const min = (now - opened.current) / 60000, plan = lesson.minutes || 30
    let score = 0; const why = []
    if (mood === 'tired') { score += 2; why.push('Сабақ басында шаршадым дедің.') } else if (mood === 'worried') score += 1
    if (min > plan) { score += 2; why.push(`Сабаққа ${Math.round(min)} минут болды.`) } else if (min > plan * 0.75) score += 1
    if (st.wrongRow >= 3) { score += 2; why.push('Соңғы жауаптар қиынға түсті.') }
    if (S.hard >= 2) { score += 1; why.push('«Қиын» деп белгіледің.') }
    if (S.idle >= 2) score += 1
    if (S.focusAt) score += 1
    if (score >= 4 && modal('tired', () => setTired(why.slice(0, 2).join(' ') || 'Біраз уақыт оқыдың.'))) S.tiredAt = now
  }, [brk, focusOn, tired, mood, lesson.minutes])
  useEffect(() => { const t = setInterval(checkTired, 30000); return () => clearInterval(t) }, [checkTired])
  checkTiredRef.current = checkTired

  const canNext = step === 'intro' ? !!mood && !!ready[0] : typeof step === 'number' ? !!ready[si] : false

  const onQuiz = (score, extra = {}) => {
    stat.current.score = score
    stat.current.hearts = extra.hearts ?? 3
    stat.current.fast = extra.fast || 0
    stat.current.hard = extra.hard || null
    if (extra.hearts) { setXp(x => x + extra.hearts * 3); setSay({ who: 'study', text: `Квиз-арена аяқталды! Сақталған ${extra.hearts} жүрек үшін +${extra.hearts * 3} XP бонус 💙` }) }
    // Бұрынғы тақырыптардың BKT-сі де жаңарады (Информатика бетіндегі меңгеру)
    if (lesson.unit) answer(lesson.id, score >= 0.6)
    toStep(steps.indexOf('reflect'))
  }
  const onReflect = (refl) => {
    const total = xp + XP.reflect
    const r = finish(lesson, { score: stat.current.score, xp: total, refl, codeOk: stat.current.code, bonusOk: stat.current.bonus, struggled: stat.current.struggled })
    setXp(total); setResult(r); chime('win'); if (r.stars === 3) fireworks()
    clearResume(lesson.id)
    const my = app?.myClass
    if (my?.code) {
      const fb = { lesson: lesson.title, clarity: refl.light === 'green' ? 5 : refl.light === 'yellow' ? 3 : 1, mood: { great: 'joy', ok: 'calm', tired: 'tired', worried: 'anxiety' }[mood] || 'calm', hard: stat.current.hard || '', light: refl.light, question: refl.question || '' }
      if (my.code === 'INF7A2') setApp(x => { const c = x.classes?.[0]; return c ? { ...x, classes: [{ ...c, feedback: [...(c.feedback || []), fb] }, ...x.classes.slice(1)] } : x })
      else api('/api/classes/feedback', { code: my.code, ...fb }).catch(() => {})
    }
    setSay({ who: 'sport', text: 'Жарайсың! Сабақтан кейін орныңнан тұрып, бір минут созылып ал. Досыңа да бүгін не үйренгеніңді айтып бер!' })
    toStep(steps.indexOf('finish'))
  }

  const Block = typeof step === 'number' ? BLOCKS[lesson.blocks[step].t] : null
  const RB = ROBOTS[say.who] || ROBOTS.study
  const openHelp = (tab) => { uiSound('open'); setHelpTab(typeof tab === 'string' ? tab : TAB_OF[say.who] || 'bilgir'); setHelp(true); setBubble(false); setUnread(false); setNudgeT(null) }
  // Білгірге сұрақ: панель Білгір қойындысында ашылады, сұрақ болса — бірден жіберіледі
  const askNow = (q = '') => { openHelp('bilgir'); if (q) setTimeout(() => tutorRef.current.send(q), 200) }
  const askRef = useRef(askNow); askRef.current = askNow
  // Басқа жерден (код тақтасы, терминал, «Түсінбедім») шақыру: openAsk('...')
  useEffect(() => { const h = (e) => askRef.current(e.detail?.q || ''); window.addEventListener('ayala:ask', h); return () => window.removeEventListener('ayala:ask', h) }, [])
  // Сабақты сақтап, Ayala-ның басқа бөліміне өту (қайта келгенде сол жерден жалғасады)
  const away = (href) => { persist(); setHelp(false); setTired(null); location.hash = href.slice(1) }

  // ---- Төменгі жолақ: артқа · ішкі беттер · негізгі әрекет ----
  const back = step === 'finish' ? null : sub?.back || (si > 0 && !['quiz', 'reflect'].includes(step) ? () => go(-1) : null)
  let primary
  if (step === 'finish') primary = onNext ? { label: 'Келесі сабақ', onClick: onNext } : { label: 'Аяқтау', onClick: onExit }
  else if (sub?.next) primary = { label: sub.label || 'Әрі қарай', onClick: sub.next, disabled: !!sub.disabled, hint: sub.disabled ? sub.hint : null }
  else if (step === 'quiz' || step === 'reflect') primary = { label: 'Әрі қарай', disabled: true }
  else {
    const hint = step === 'intro' ? (mood ? null : 'Көңіл күйіңді таңда') : STEP_HINT[lesson.blocks[step]?.t]
    primary = { label: 'Әрі қарай', onClick: () => go(1), disabled: !canNext, hint: !canNext ? hint : null }
  }
  const progress = (si + (sub?.total > 1 ? (sub.cur || 0) / sub.total : 0)) / (steps.length - 1)

  return (
    <NavCtx.Provider value={nav}>
    <div className={'lp' + (lesson.grade <= 4 ? ' kid' : '') + (wide ? ' wide' : '')}>
      <style>{CSS + CONTENT_CSS}</style>
      <header className="lp-head">
        <div className="lp-hrow">
          <IconButton className="lp-x" label="Сабақтан шығу" onClick={onExit}><X size={20} /></IconButton>
          <div className="lp-tt">{wide && <small>{lesson.grade}-сынып · {lesson.section}</small>}<b title={lesson.title}>{lesson.icon} {lesson.title}</b></div>
          <div className="lp-xpw">
            {wide && <LessonTimer minutes={lesson.minutes || 30} start={opened.current} />}
            <AnimatePresence>{wide && combo >= 2 && <motion.span key="c" className={'lp-combo' + (combo >= 5 ? ' x3' : combo >= 3 ? ' x2' : '')} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>🔥 {combo}{combo >= 3 ? ` · ×${combo >= 5 ? 3 : 2}` : ''}</motion.span>}</AnimatePresence>
            {wide && <div className="lp-xp"><Zap size={16} />{xp} XP</div>}
            <AnimatePresence>{pops.map(p => <motion.span key={p.id} className="lp-pop" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: -18 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>{p.t}</motion.span>)}</AnimatePresence>
          </div>
          <IconButton className="lp-more" label="Сабақ мәзірі" onClick={() => { uiSound('open'); setMenu(true) }}><MoreHorizontal size={22} /></IconButton>
        </div>
        {wide ? <ol className="lp-map" aria-label={`Сабақ картасы: ${si + 1} / ${steps.length}`}>{steps.map((st, k) => {
          const ic = st === 'intro' ? '🚩' : st === 'quiz' ? '⚔️' : st === 'reflect' ? '🚦' : st === 'finish' ? '🏆' : (PLAN_IC[lesson.blocks[st]?.t] || '•')
          return <li key={k} className={k < si ? 'done' : k === si ? 'cur' : ''} title={typeof st === 'number' ? lesson.blocks[st].title : ''}>
            {k > 0 && <i className="lp-map-l" />}<button type="button" aria-label={`${k + 1}-қадам`} disabled={k >= si || step === 'finish' || k >= steps.indexOf('quiz')} onClick={() => { uiSound('tap'); toStep(k) }}>{k < si ? '✓' : ic}</button></li>
        })}</ol>
          : <div className="lp-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={`Сабақ: ${si + 1}-қадам, барлығы ${steps.length}`}>
            <div className="lp-pbar"><i style={{ width: Math.max(3, progress * 100) + '%' }} /></div><small>{si + 1}/{steps.length}</small></div>}
      </header>

      <div className="lp-body">
        <main className="lp-main">
          <AnimatePresence mode="wait">
            <motion.section key={si} className="lp-card" style={scale !== 1 ? { zoom: scale } : undefined} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }}>
              {step === 'intro' && <IntroSteps lesson={lesson} hookDone={!!ready.hook} mood={mood}
                onHook={(ok) => { onResult(ok, ok ? XP.check : 0); setReady(r => ({ ...r, hook: true })) }}
                onMood={(m) => { uiSound('tap'); setMood(m); setSay(MOOD_REPLY[m]); setReady(r => ({ ...r, 0: true })) }} />}
              {Block && <Block block={lesson.blocks[step]} onResult={onResult} onDone={markReady} helper={helper} kid={lesson.grade <= 4} />}
              {step === 'quiz' && <Quiz quiz={lesson.quiz} onResult={onResult} onFinish={onQuiz} />}
              {step === 'reflect' && <Reflection onSubmit={onReflect} goals={lesson.goal || []} inClass={!!app?.myClass} />}
              {step === 'finish' && result && <Finish lesson={lesson} xp={xp} result={result} score={stat.current.score} st={stat.current} onExit={onExit} hasNext={!!onNext} onPlay={() => setBrk('fun')} />}
            </motion.section>
          </AnimatePresence>
        </main>

        {/* Компьютер: көмекші бағаны (қазір сөйлеп тұрған робот, Білгір, өзін-өзі бағалау) */}
        {wide && <aside className="lp-dock" style={{ '--a': RB.colors.accent, '--ink': RB.colors.ink }} aria-live="polite">
          <button type="button" className="lp-dock-r" onClick={() => openHelp()} aria-label="Көмекшілер панелін ашу"><AnimatePresence mode="wait"><motion.img key={RB.id} src={`/robots/${RB.id}.webp`} alt="" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} /></AnimatePresence></button>
          <Say R={RB} say={say} onAct={(q) => askNow(q)} />
          {step !== 'finish' && <div className="lp-help">
            <Button variant="soft" size="sm" icon={<MessageCircleQuestion size={18} />} onClick={() => askNow()}>Білгірге сұрақ</Button>
            <div className="lp-rate"><Chip onClick={() => openHelp('sezim')}>💜 Сезім</Chip><Chip onClick={() => openHelp('sergek')}>⚡ Сергек</Chip></div>
            <div className="lp-rate" role="group" aria-label="Тапсырма саған қалай?"><Chip onClick={() => selfRate(true)}>😣 Қиын</Chip><Chip onClick={() => selfRate(false)}>😎 Оңай</Chip></div>
          </div>}
        </aside>}
      </div>


      {/* Бет анимациясының transform-ы fixed-ті бұзбауы үшін — body-ге portal */}
      {createPortal(<>
        <nav className={'lp-bar' + (wide ? ' wide' : '')} aria-label="Сабақ навигациясы">
          <AnimatePresence>{primary.hint && <motion.p key={primary.hint} className="lp-bar-hint" role="status" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{primary.hint}</motion.p>}</AnimatePresence>
          <div className="lp-bar-in">
            {back ? <IconButton className="lp-back" label="Артқа" onClick={() => { uiSound('tap'); back() }}><ChevronLeft size={22} /></IconButton> : <span className="lp-back-ph" />}
            <div className="lp-bar-mid">{sub?.total > 1 && (sub.total <= 6 ? <ProgressDots total={sub.total} current={sub.cur || 0} /> : <span className="lp-bar-n">{(sub.cur || 0) + 1} / {sub.total}</span>)}</div>
            <Button className="lp-primary" iconRight={<ChevronRight size={18} />} disabled={!!primary.disabled} onClick={() => { uiSound('tap'); primary.onClick?.() }}>{primary.label}</Button>
          </div>
        </nav>
        {!wide && step !== 'finish' && <div className="lp-fabw">
          <AnimatePresence>{bubble && <motion.button type="button" className="lp-bub" style={{ '--a': RB.colors.accent }} onClick={() => openHelp()} initial={{ opacity: 0, x: 12, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.2 }}><b>{RB.name}</b>{say.text}</motion.button>}</AnimatePresence>
          <button type="button" className={'lp-fab' + (pulse ? ' pulse' : '')} style={{ '--a': RB.colors.accent }} onClick={() => openHelp()} aria-label="Көмекшілер: Білгір, Сезім, Сергек"><img src={`/robots/${RB.id}.webp`} alt="" />{unread && <i aria-hidden="true" />}</button>
        </div>}
        <Toast show={resumed}>↩︎ Тоқтаған жерден жалғастырамыз</Toast>
        {/* Батырмасы бар қысқа хабар: негізгі батырманы да, 🤖 батырмасын да жаппайды */}
        <AnimatePresence>{nudgeT && <motion.div key={nudgeT.id} className={'lp-nudge' + (wide ? ' wide' : '')} role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.2 }}>
          <span>{nudgeT.text}</span>
          <Button size="sm" variant="soft" onClick={() => { const q = nudgeT.ask; setNudgeT(null); askNow(q) }}>{nudgeT.label}</Button>
          <IconButton label="Жабу" className="lp-nudge-x" onClick={() => setNudgeT(null)}><X size={18} /></IconButton>
        </motion.div>}</AnimatePresence>
      </>, document.body)}

      {/* Көмекшілер панелі: телефонда — төменнен шығатын парақ, компьютерде — оң жақ панель. Білгір · Сезім · Сергек */}
      <BottomSheet open={help} onClose={() => setHelp(false)} className="lp-helpsheet" title="Көмекшілер" icon={<img className="lp-hs-av" src={`/robots/${HTABS.find(t => t.id === helpTab).r}.webp`} alt="" />}>
        <div className="lp-htabs" role="tablist" aria-label="Көмекші">{HTABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={helpTab === t.id} className={helpTab === t.id ? 'on' : ''} onClick={() => { uiSound('tap'); setHelpTab(t.id) }}><img src={`/robots/${t.r}.webp`} alt="" />{t.t}</button>)}</div>
        {helpTab === 'bilgir' && <div className="lp-hpane">
          {codeHelp && <Callout tone="info" className="lp-codehelp">Кодың екі рет тексеруден өтпеді. Қатесін бірге табайық.
            <Button size="sm" onClick={() => { setCodeHelp(false); tutor.send('Кодым тесттен өтпей жатыр. Қатені тауып, бағыт берші (дайын шешімді айтпа).') }}>Кодыңды бірге қарайық</Button></Callout>}
          <TutorPanel tutor={tutor} lesson={lesson} />
        </div>}
        {helpTab === 'sezim' && <div className="lp-hpane" style={{ '--a': ROBOTS.psy.colors.accent, '--ink': ROBOTS.psy.colors.ink }}>
          <Say R={ROBOTS.psy} say={say.who === 'psy' ? say : { who: 'psy', text: 'Қалайсың? Көңіл күйіңді таңда — бірге не істейтінімізді ойластырамыз.' }} onAct={(q) => askNow(q)} />
          <p className="lp-hs-l">Қазір қалайсың?</p>
          <Tiles min={120} className="lp-moods">{MOODS.map(m => <Tile key={m.id} className="lp-mood" icon={m.e} title={m.t} on={mood === m.id} onClick={() => { uiSound('tap'); setMood(m.id); setSay(MOOD_REPLY[m.id].who === 'psy' ? MOOD_REPLY[m.id] : { who: 'psy', text: MOOD_REPLY[m.id].text }) }} />)}</Tiles>
          <div className="lp-hbtns">
            <Button block variant="secondary" onClick={() => { setHelp(false); setBrk('breath') }}>🌬️ Бірге тыныс алу</Button>
            <Button block variant="secondary" onClick={() => away('#/chat/psy')}>💜 Сезіммен сөйлесу</Button>
          </div>
          <p className="lp-hs-l">Тапсырма саған қалай?</p>
          <div className="lp-rate"><Chip onClick={() => selfRate(true)}>😣 Қиын</Chip><Chip onClick={() => selfRate(false)}>😎 Оңай</Chip></div>
        </div>}
        {helpTab === 'sergek' && <div className="lp-hpane" style={{ '--a': ROBOTS.sport.colors.accent, '--ink': ROBOTS.sport.colors.ink }}>
          <Say R={ROBOTS.sport} say={say.who === 'sport' ? say : { who: 'sport', text: `Сабаққа ${Math.max(1, Math.round((Date.now() - opened.current) / 60000))} минут болды. Демалыс — ми үшін пайдалы.` }} onAct={(q) => askNow(q)} />
          <p className="lp-hs-l">Осы жерде, сабақтан шықпай</p>
          <Tiles min={130}>{HERE.map(a => <Tile key={a.id} icon={a.e} title={a.t} sub={a.d} onClick={() => { setHelp(false); setBrk(a.id === 'game' ? 'fun' : 'breath') }} />)}</Tiles>
          <p className="lp-hs-l">Ayala-ның басқа бөлімдері · сабағың сақталады</p>
          <Tiles min={130}>{AWAY.map(a => <Tile key={a.href} icon={a.e} title={a.t} sub={a.d} onClick={() => away(a.href)} />)}</Tiles>
        </div>}
      </BottomSheet>

      {/* ⋯ мәзірі: уақыт, XP, жоспар, оқулық, дыбыс, мәтін өлшемі, пікір, шығу */}
      <BottomSheet open={menu} onClose={() => setMenu(false)} className="lp-menu" title="Сабақ мәзірі">
        <div className="lp-mstats">
          <Stat icon="⏱" value={<LessonTimer minutes={lesson.minutes || 30} start={opened.current} bare />} label={`жоспар ${lesson.minutes || 30} мин`} />
          <Stat icon="⚡" value={xp} label="XP" />
          <Stat icon="🔥" value={combo} label="комбо" />
        </div>
        <p className="lp-m-h">Сабақ жоспары</p>
        <ol className="lp-mplan">{steps.slice(0, -1).map((st, k) => {
          const t = st === 'intro' ? 'Сабақтың басы' : st === 'quiz' ? `Квиз-арена · ${lesson.quiz.length} сұрақ` : st === 'reflect' ? 'Рефлексия' : lesson.blocks[st].title
          const ic = st === 'intro' ? '🚩' : st === 'quiz' ? '⚔️' : st === 'reflect' ? '🚦' : (PLAN_IC[lesson.blocks[st]?.t] || '•')
          return <li key={k} className={k < si ? 'done' : k === si ? 'cur' : ''}><i>{k < si ? '✓' : ic}</i><span>{t}</span>{k === si && <small>қазір</small>}</li>
        })}</ol>
        {lesson.textbook && <BookBox tb={lesson.textbook} />}
        <div className="lp-mrow">
          <span>Дыбыс</span>
          <Button size="sm" variant={sound ? 'soft' : 'secondary'} icon={sound ? <Volume2 size={18} /> : <VolumeX size={18} />} aria-pressed={sound} onClick={() => setSound(v => !v)}>{sound ? 'Қосулы' : 'Өшірулі'}</Button>
        </div>
        <div className="lp-mrow">
          <span>Мәтін өлшемі</span>
          <div className="lp-fs">
            <IconButton label="Мәтінді кішірейту" disabled={scale <= SCALES[0]} onClick={() => setScale(v => SCALES[Math.max(0, SCALES.indexOf(v) - 1)])}><Minus size={18} /></IconButton>
            <b>{Math.round(scale * 100)}%</b>
            <IconButton label="Мәтінді үлкейту" disabled={scale >= SCALES[SCALES.length - 1]} onClick={() => setScale(v => SCALES[Math.min(SCALES.length - 1, SCALES.indexOf(v) + 1)])}><Plus size={18} /></IconButton>
          </div>
        </div>
        <div className="lp-mbtns">
          {getClassPlan(lesson.id) && <Button variant="soft" block onClick={() => { setMenu(false); location.hash = `/lessons/${lesson.id}/class` }}>🏫 45 мин сынып режиміне өту</Button>}
          <Button variant="secondary" block icon={<MessageSquareHeart size={18} />} onClick={() => { setMenu(false); setTimeout(() => window.dispatchEvent(new Event('sezim:open-feedback')), 260) }}>Пікір қалдыру</Button>
          {si > 0 && step !== 'finish' && <Button variant="ghost" block icon={<RotateCcw size={18} />} onClick={restart}>Басынан бастау</Button>}
          <Button variant="danger" block icon={<LogOut size={18} />} onClick={onExit}>Сабақтан шығу</Button>
        </div>
      </BottomSheet>

      {createPortal(<AnimatePresence>{brk && <BreakCard reason={brk} onClose={() => setBrk(false)} />}{focusOn && <FocusCard onClose={() => setFocusOn(false)} />}
        {tired && <TiredCard why={tired} onClose={() => setTired(null)} onHere={(a) => { setTired(null); setBrk(a === 'game' ? 'fun' : 'breath') }}
          onAway={(href) => away(href)} />}</AnimatePresence>, document.body)}
    </div>
    </NavCtx.Provider>
  )
}

// Көмекшінің сөзі: аты, мәтін, 🔊, әрекет батырмасы
function Say({ R, say, onAct }) {
  return <AnimatePresence mode="wait"><motion.div key={say.text} className="lp-say" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}><b>{R.name}</b><p>{say.text}</p>
    <IconButton className="lp-say-v" label="Дауыстап оқу" onClick={() => speak(say.text, { voice: R.voice, force: true })}>🔊</IconButton>
    {say.act && <Button size="sm" variant="soft" className="lp-say-act" onClick={() => onAct(say.act.ask)}>{say.act.label}</Button>}</motion.div></AnimatePresence>
}

// «Кітапты ашу»: Алматыкітаптың өз PDF-і дәл сол бетте жаңа терезеде ашылады (мәтін көшірілмейді)
function BookBox({ tb }) {
  const b = BOOKS[tb.bookId], page = firstPage(tb.ref), url = bookUrl(tb.bookId, page)
  return (
    <div className="lp-tb">
      <p>📗 Оқулықта: <b>{tb.ref}</b> — {b ? `${b.title} (${b.authors}, Алматыкітап, ${b.year})` : tb.book}</p>
      {url && <div className="lp-tb-b">
        <Button size="sm" href={url} external onClick={() => uiSound('open')}>📖 Кітапты ашу{page ? ` · ${page}-бет` : ''}</Button>
        <Button size="sm" variant="secondary" href={b.product} external>Баспа беті</Button>
      </div>}
      {b?.teacher && <small>Бұл — мұғалімге арналған әдістемелік нұсқау (баспа каталогында осы сыныптың оқушы кітабы табылмады).</small>}
      {page && <small>Кітап ашылғанда өз бетінен басталмаса, {page}-бетке өтіңіз. Кітап — «Алматыкітап» баспасының сайтынан.</small>}
    </div>
  )
}

// Кіріспе: бір экран — бір қадам (Ойлан → Мақсат → Жоспар мен оқулық → Көңіл күй); беттер төменгі жолақпен ауысады
function IntroSteps({ lesson, hookDone, mood, onHook, onMood }) {
  const parts = ['hook', 'goal', 'plan', 'mood']
  const e = useEntry('page')
  const [p, setP] = useState(e === 'end' ? parts.length - 1 : typeof e === 'number' ? Math.min(e, parts.length - 1) : 0)
  const cur = parts[p]
  const can = cur !== 'hook' || !lesson.hook || hookDone
  const report = useReport()
  useEffect(() => { report({ page: p }) }, [p]) // eslint-disable-line react-hooks/exhaustive-deps
  useSubNav({ back: p > 0 ? () => setP(x => x - 1) : null, next: p < parts.length - 1 ? () => setP(x => x + 1) : null, disabled: !can, hint: 'Алдымен жауап бер', total: parts.length, cur: p }, [p, can])
  return (
    <div className="lp-intro">
      <div className="lc-sh"><Chip>Сабақтың басы</Chip></div>
      <AnimatePresence mode="wait">
        <motion.div key={p} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }}>
        <Card tone="tint" className="lp-sec" title={['Ойланып көр', 'Бүгін не үйренеміз?', 'Сабақ жоспары', 'Қазір көңіл күйің қалай?'][p]} num={p + 1}>
          {cur === 'hook' && <>
            {lesson.hook ? <Choice {...lesson.hook} onAnswer={onHook} /> : <p className="lc-sub">Бүгінгі тақырып: <b>{lesson.title}</b>. Дайынсың ба?</p>}</>}
          {cur === 'goal' && <>
            <ul className="lp-goals">{lesson.goal.map(g => <li key={g}>🎯 {g}</li>)}</ul>
            {lesson.objectives?.some(o => o.code) && <details className="lp-obj"><summary>Бағдарламадағы оқу мақсаттары ({lesson.objectives.filter(o => o.code).length})</summary>
              <Suspense fallback={<p>…</p>}><Objectives list={lesson.objectives.filter(o => o.code)} /></Suspense></details>}</>}
          {cur === 'plan' && <>
            <ol className="lp-plan">{lesson.blocks.map((b, i) => <li key={i}><i>{PLAN_IC[b.t] || '•'}</i><span>{b.title}</span>{b.bonus && <small>★</small>}</li>)}
              <li><i>⚔️</i><span>Квиз-арена · {lesson.quiz.length} сұрақ</span></li><li><i>🚦</i><span>Рефлексия</span></li></ol>
            {lesson.textbook && <BookBox tb={lesson.textbook} />}</>}
          {cur === 'mood' && <>
            <Tiles min={120} className="lp-moods">{MOODS.map(m => <Tile key={m.id} className="lp-mood" icon={m.e} title={m.t} on={mood === m.id} onClick={() => onMood(m.id)} />)}</Tiles>
            {mood && <Callout tone="ok">Керемет! Төмендегі «Әрі қарай» батырмасымен сабақты баста 🚀</Callout>}</>}
        </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// Сабақ уақыты: өткен уақыт / жоспарлы уақыт (уақытты ұтымды пайдалану үшін)
function LessonTimer({ minutes, start, bare }) {
  const [sec, setSec] = useState(() => Math.floor((Date.now() - start) / 1000))
  useEffect(() => { const t = setInterval(() => setSec(Math.floor((Date.now() - start) / 1000)), 1000); return () => clearInterval(t) }, [start])
  const m = Math.floor(sec / 60), over = m >= minutes
  const t = `${String(m).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
  if (bare) return <span className={over ? 'lp-over' : ''}>{t}</span>
  return <span className={'lp-timer' + (over ? ' over' : '')} title={`Жоспар: ${minutes} минут`}>⏱ {t}<small> / {minutes} мин</small></span>
}

function Finish({ lesson, xp, result, score, st = {}, onExit, hasNext, onPlay }) {
  return (
    <div className="lp-fin">
      <motion.div className="lp-stars" initial="h" animate="v" variants={{ v: { transition: { staggerChildren: 0.18 } } }}>
        {[1, 2, 3].map(n => <motion.span key={n} variants={{ h: { scale: 0, rotate: -40 }, v: { scale: 1, rotate: 0 } }} className={n <= result.stars ? 'on' : ''}>★</motion.span>)}
      </motion.div>
      <h2>Сабақ аяқталды!</h2>
      <p className="lp-fin-s">Квиз: <b>{Math.round(score * 100)}%</b> · Жиналған ұпай: <b>+{xp} XP</b></p>
      <div className="lp-fin-g">
        <Stat icon="🔥" value={st.maxCombo || 0} label="ең ұзын комбо" />
        <Stat icon="❤️" value={`${st.hearts ?? 3}/3`} label="сақталған жүрек" />
        <Stat icon="⚡" value={st.fast || 0} label="жылдам жауап" />
      </div>
      {result.earned.length > 0 && <div className="lp-badges">{result.earned.map(id => <div key={id} className="lp-badge"><span>{BADGES[id].e}</span><b>{BADGES[id].t}</b><small>{BADGES[id].d}</small></div>)}</div>}
      <FinishShare lesson={lesson} />
      {lesson.homework && <div className="lp-hw"><b>🏠 Үйге (міндетті емес):</b> {lesson.homework}</div>}
      <div className="lp-fin-b">
        {hasNext && <Button variant="secondary" onClick={onExit}>Сабақтар картасы</Button>}
        <Button variant="soft" onClick={onPlay}>🎮 Ойын үзілісі</Button>
      </div>
    </div>
  )
}

const CSS = `
.lp-xp { display: inline-flex; align-items: center; gap: 4px; padding: 8px 12px; border-radius: 999px; background: #FFF4CF; color: #8A5C00; font-weight: 800; font-size: 14px; }
.lp-plan { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; counter-reset: pl; }
.lp-plan li { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 14px; background: #fff; border: 1px solid #E6EEF8; font-size: 14px; font-weight: 600; color: #2A4058; }
.lp-plan li i { font-style: normal; font-size: 18px; } .lp-plan li span { flex: 1; } .lp-plan li small { color: #E0A100; font-weight: 800; }
.lp-h3 { margin-top: 22px; font-family: var(--ff-display); font-size: 18px; font-weight: 800; }
.lp-tb { margin-top: 14px; padding: 12px 14px; border-radius: 16px; background: #EEF8F0; color: #1E5B34; font-size: 13.5px; } .lp-tb small { display: block; margin-top: 6px; font-size: 12px; color: #4C7A5C; } .lp-tb-b { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; } .lp-tb-b .lc-btn { margin-top: 0; min-height: 40px; font-size: 14px; }
.lp-goals { margin-top: 8px; display: grid; gap: 6px; } .lp-goals li { padding: 10px 14px; border-radius: 14px; background: #F2F8FF; font-size: 15px; }
.lp-obj { margin-top: 10px; font-size: 13px; color: #4D6473; } .lp-obj summary { cursor: pointer; font-weight: 700; } .lp-obj p { margin-top: 4px; } .lp-obj small { display: block; margin-top: 4px; font-size: 11.5px; }
.lp-brk { position: fixed; inset: 0; z-index: 1100; display: grid; place-items: center; padding: 16px; background: rgba(18,40,60,.45); backdrop-filter: blur(4px); }
.lp-brk-c { width: min(420px, 100%); padding: 24px; border-radius: 28px; background: linear-gradient(180deg, #E8FBF4, #fff); text-align: center; }
.lp-brk-c img { height: 140px; margin: -70px auto 0; } .lp-brk-c h3 { font-family: var(--ff-display); font-size: 24px; font-weight: 800; display: flex; gap: 8px; justify-content: center; align-items: center; color: #0F7A5C; }
.lp-brk-c p { margin-top: 6px; color: #2D4656; } .lp-brk-t { margin-top: 10px; font-family: var(--ff-display); font-size: 56px; font-weight: 900; color: #20C997; }
.lp-brk-m { font-weight: 700; } .lp-brk-b { margin-top: 16px; display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.lp-fin { text-align: center; padding-top: 10px; }
.lp-stars { display: flex; justify-content: center; gap: 10px; } .lp-stars span { font-size: 64px; color: #DCE6EF; } .lp-stars span.on { color: #FFC233; text-shadow: 0 6px 20px rgba(255,180,0,.45); }
.lp-fin h2 { margin-top: 6px; font-family: var(--ff-display); font-size: 32px; font-weight: 800; }
.lp-fin-s { margin-top: 4px; color: #3B5566; }
.lp-badges { margin-top: 18px; display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.lp-badge { width: 150px; padding: 12px; border-radius: 18px; background: #FFF8E1; } .lp-badge span { font-size: 30px; } .lp-badge b { display: block; font-size: 14px; } .lp-badge small { font-size: 12px; color: #6B5A2C; }
.lp-hw { margin: 18px auto 0; max-width: 560px; padding: 12px 16px; border-radius: 16px; background: #F2F8FF; text-align: left; font-size: 14.5px; }
.lp-fin-b { margin-top: 20px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
/* ----- блоктар ----- */
.lc-h { font-family: var(--ff-display); font-size: clamp(20px, 2.6vw, 28px); font-weight: 800; letter-spacing: -0.02em; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.lc-sub { margin-top: 4px; font-size: 14px; color: #4D6473; }
.lc-q { margin-top: 12px; font-size: clamp(16px, 2vw, 19px); font-weight: 700; line-height: 1.4; }
.lc-opts { margin-top: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.lc-choice.compact .lc-opts { grid-template-columns: repeat(4, 1fr); }
.lc-opt { position: relative; display: flex; align-items: center; gap: 10px; min-height: 54px; padding: 10px 14px; border-radius: 16px; background: #F4F8FC; border: 2px solid #E3EDF6; text-align: left; font-size: 15px; font-weight: 600; transition: border-color .2s, background .2s; }
.lc-opt:hover:not(:disabled) { border-color: #9FD3FF; }
.lc-opt-k { flex: 0 0 28px; height: 28px; border-radius: 9px; display: grid; place-items: center; background: #fff; font-size: 13px; color: #4D6473; }
.lc-opt.ok { background: #E6F9F1; border-color: #34C38F; } .lc-opt.bad { background: #FFECEE; border-color: #F25A6E; } .lc-opt.dim { opacity: .55; }
.lc-opt-i { margin-left: auto; }
.lc-why { margin-top: 10px; padding: 10px 14px; border-radius: 14px; font-size: 14.5px; line-height: 1.45; }
.lc-why.ok { background: #E6F9F1; color: #0E6B4A; } .lc-why.bad { background: #FFF4E5; color: #8A4B00; }
.lc-body { margin-top: 12px; font-size: 16px; line-height: 1.6; }
.lc-body pre, .lc-task pre { margin: 10px 0; padding: 12px 14px; border-radius: 14px; background: #0F2233; color: #D8ECFF; font-size: 14px; overflow-x: auto; }
.lc-body code, .lc-task code { font-family: ui-monospace, Consolas, monospace; } .lc-body p code, .lc-task p code, .lc-body li code { padding: 1px 6px; border-radius: 6px; background: #EEF3F8; color: #0F2233; font-size: .92em; }
.md-table { margin: 10px 0; overflow-x: auto; } .md-table table { border-collapse: collapse; width: 100%; font-size: 14.5px; } .md-table th, .md-table td { border: 1px solid #DCE6EF; padding: 6px 10px; text-align: left; } .md-table th { background: #F2F8FF; }
.lc-hint p { white-space: pre-wrap; }
.lc-emo { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; } .lc-emo-i { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 72px; }
.lc-emo-i span { font-size: 44px; line-height: 1.1; } .lc-emo-i small { font-size: 13px; font-weight: 700; color: #2D4656; }
.lp.kid .lc-body { font-size: 18px; } .lp.kid .lc-q { font-size: 20px; } .lp.kid .lc-opt { font-size: 17px; min-height: 60px; }
.lc-vis { margin-top: 14px; padding: 16px; border-radius: 20px; background: linear-gradient(180deg, #F2F8FF, #EAF4FF); text-align: center; }
.lc-vis > small { display: block; margin-top: 8px; color: #4D6473; font-size: 13px; }
.lc-bulbs { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
.lc-bulb { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-width: 44px; min-height: 44px; } .lc-bulb b { font-family: ui-monospace, monospace; font-size: 16px; }
.lc-bulb-g { width: 34px; height: 34px; border-radius: 50%; background: #C9D6E2; box-shadow: inset 0 -4px 8px rgba(0,0,0,.08); transition: background .2s, box-shadow .2s; }
.lc-bulb.on .lc-bulb-g, .lc-w.on .lc-bulb-g { background: radial-gradient(circle at 40% 35%, #FFF9D6, #FFD23F); box-shadow: 0 0 18px 4px rgba(255,210,63,.6); }
.lc-stairs { display: flex; align-items: flex-end; justify-content: center; gap: 8px; }
.lc-step { width: 64px; transform-origin: bottom; border-radius: 12px 12px 6px 6px; background: linear-gradient(180deg, #7BC6FF, #4B9BE8); color: #fff; display: flex; flex-direction: column; justify-content: center; align-items: center; }
.lc-step b { font-size: 14px; } .lc-step small { font-size: 11px; opacity: .9; }
.lc-weights { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; }
.lc-w { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 2px; border-radius: 14px; background: #fff; border: 2px solid #E3EDF6; }
.lc-w small { font-size: 12px; font-weight: 700; color: #4D6473; } .lc-w b { font-family: ui-monospace, monospace; font-size: 18px; }
.lc-w.on { border-color: #FFD23F; background: #FFFBEA; }
.lc-weights.big { margin-top: 14px; } .lc-weights.big .lc-bulb-g { width: 30px; height: 30px; }
.lc-target { margin-top: 10px; font-size: 18px; } .lc-target b { font-size: 34px; font-family: var(--ff-display); color: #1F6FB0; } .lc-prog { margin-left: 8px; font-size: 13px; color: #4D6473; }
.lc-sum { margin-top: 12px; font-size: 16px; } .lc-sum code { font-size: 17px; letter-spacing: .08em; } .lc-sum.ok { color: #0E6B4A; font-weight: 700; } .lc-sum.over { color: #B5302F; }
.lc-done { margin-top: 18px; font-size: 18px; font-weight: 700; color: #0E6B4A; }
.lc-alt, .lc-hint { margin-top: 10px; display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border-radius: 18px; background: #EEF5FF; }
.lc-alt img, .lc-hint img { width: 46px; flex: 0 0 auto; } .lc-alt p, .lc-hint p { font-size: 15px; line-height: 1.5; }
.lc-check { margin-top: 20px; padding-top: 16px; border-top: 2px dashed #E3EDF6; }
.lc-order { margin-top: 12px; display: grid; gap: 8px; }
.lc-ord { display: flex; align-items: center; gap: 10px; padding: 12px; border-radius: 16px; background: #fff; border: 2px solid #E3EDF6; cursor: grab; touch-action: none; user-select: none; }
.lc-ord.ok { border-color: #34C38F; background: #F0FBF6; } .lc-ord.bad { border-color: #F25A6E; background: #FFF3F4; }
.lc-grip { color: #9AB0BF; flex: 0 0 auto; } .lc-ord-n { flex: 0 0 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #E8F5FF; font-weight: 800; color: #1F6FB0; font-size: 14px; }
.lc-ord-t { flex: 1; font-size: 15px; font-weight: 600; }
.lc-ord-btns { display: flex; gap: 4px; } .lc-ord-btns button { width: 32px; height: 32px; border-radius: 10px; background: #F4F8FC; font-weight: 800; }
.lc-match { margin-top: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .lc-match > div { display: grid; gap: 8px; }
.lc-m { min-height: 52px; padding: 10px; border-radius: 16px; background: #F4F8FC; border: 2px solid #E3EDF6; font-weight: 700; font-size: 15px; }
.lc-m.sel { border-color: #4BBAFF; background: #E8F5FF; } .lc-m.ok { border-color: #34C38F; background: #E6F9F1; color: #0E6B4A; } .lc-m.bad { border-color: #F25A6E; background: #FFECEE; animation: lc-shake .35s; }
@keyframes lc-shake { 25% { transform: translateX(-5px) } 75% { transform: translateX(5px) } }
.lc-fill { margin-top: 12px; display: grid; gap: 14px; } .lc-fl p { font-size: 17px; font-weight: 600; }
.lc-blank { display: inline-block; min-width: 56px; margin: 0 6px; padding: 2px 10px; border-bottom: 3px solid #9FD3FF; text-align: center; font-family: ui-monospace, monospace; }
.lc-blank.ok { border-color: #34C38F; color: #0E6B4A; } .lc-blank.bad { border-color: #F25A6E; color: #B5302F; }
.lc-chips { margin-top: 8px; display: flex; gap: 8px; flex-wrap: wrap; }
.lc-chip { padding: 8px 16px; border-radius: 999px; background: #F4F8FC; border: 2px solid #E3EDF6; font-weight: 700; } .lc-chip.ok { border-color: #34C38F; background: #E6F9F1; } .lc-chip.bad { border-color: #F25A6E; background: #FFECEE; }
.lc-where { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; } .lc-where .pfc { width: 100%; }
.lc-task { margin-top: 10px; font-size: 15.5px; line-height: 1.55; } .lc-star { font-size: 12.5px; padding: 4px 10px; border-radius: 999px; background: #FFF4CF; color: #8A5C00; }
.lc-editor { margin-top: 12px; border-radius: 16px; overflow: hidden; border: 2px solid #E3EDF6; background: #fff; font-size: 15px; }
.lc-editor .cm-editor { min-height: 120px; } .lc-editor .cm-editor.cm-focused { outline: 2px solid #2F7BEA; outline-offset: 2px; border-radius: 10px; }
.lc-run { margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; } .lc-py { color: #4D6473; font-size: 13px; }
.lc-out { margin-top: 10px; padding: 12px 14px; border-radius: 14px; background: #0F2233; color: #D8ECFF; font-size: 14px; white-space: pre-wrap; min-height: 44px; }
.lc-out.ok { box-shadow: inset 0 0 0 2px #34C38F; } .lc-out.bad { box-shadow: inset 0 0 0 2px #F25A6E; }
.lc-plat { margin-top: 12px; display: flex; align-items: center; gap: 12px; padding: 14px; border-radius: 18px; background: #F2F8FF; } .lc-plat img { width: 52px; height: 52px; border-radius: 14px; }
.lc-plat b { display: block; } .lc-plat small { color: #4D6473; font-size: 13px; } .lc-plat .ui-btn { margin-left: auto; }
.lc-qhead { display: flex; align-items: center; gap: 10px; font-weight: 700; color: #4D6473; font-size: 14px; } .lc-qbar { flex: 1; height: 8px; border-radius: 8px; background: #E3EDF6; overflow: hidden; } .lc-qbar i { display: block; height: 100%; background: #FFC233; transition: width .3s; }
.lc-lbl { display: block; margin-top: 14px; font-weight: 700; font-size: 14.5px; } .lc-lbl textarea { display: block; width: 100%; margin-top: 6px; padding: 10px 12px; border-radius: 14px; border: 2px solid #E3EDF6; background: #fff; font-weight: 500; resize: vertical; }
@media (max-width: 1023px) {
  .lc-vis { padding: 10px; } .lc-emo { display: grid; grid-template-columns: repeat(auto-fit, minmax(58px, 1fr)); gap: 6px; } .lc-emo-i { min-width: 0; } .lc-emo-i span { font-size: 30px; } .lc-emo-i small { font-size: 11.5px; text-align: center; }
}
@media (max-width: 560px) {
  .lc-opts, .lc-choice.compact .lc-opts { grid-template-columns: 1fr !important; }
  .lc-weights { grid-template-columns: repeat(4, 1fr); }
  /* Тар экранда 8 бит — 4 + 4 (жартылай байт), әр шам батырмасы кемі 44×44 (бұрын 26 px) */
  .lc-bulbs { display: grid; grid-template-columns: repeat(4, minmax(44px, 56px)); justify-content: center; gap: 6px 6px; } .lc-bulbs .lc-bulb-g { width: 30px; height: 30px; }
  .lp-moods { grid-template-columns: repeat(2, 1fr); }
  .lp-card { border-radius: 22px; min-height: 0; }
  .lc-match { gap: 8px; } .lc-m { font-size: 14px; }
}

.lp-combo { padding: 6px 10px; border-radius: 999px; font-weight: 800; font-size: 13px; background: #FFE8D6; color: #B4470B; white-space: nowrap; }
.lp-combo.x2 { background: linear-gradient(135deg, #FFB86B, #FF7A45); color: #fff; } .lp-combo.x3 { background: linear-gradient(135deg, #FF5F6D, #C33CFF); color: #fff; box-shadow: 0 0 0 3px rgba(195,60,255,.18); }
.lp-pop { position: absolute; right: 4px; top: 0; font-weight: 900; font-size: 14px; color: #E07A00; pointer-events: none; white-space: nowrap; text-shadow: 0 1px 0 #fff; }
.lp-map { grid-column: 1 / -1; margin: 0; padding: 0; list-style: none; display: flex; align-items: center; }
.lp-map li { flex: 1; display: flex; align-items: center; min-width: 0; } .lp-map li:first-child { flex: 0 0 auto; }
.lp-map-l { flex: 1; height: 4px; margin: 0 3px; border-radius: 4px; background: #DDEBF7; }
.lp-map li.done .lp-map-l, .lp-map li.cur .lp-map-l { background: linear-gradient(90deg, #4BBAFF, #20C997); }
.lp-map button { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: 14px; background: #fff; border: 2px solid #DDEBF7; color: #1E7A4C; font-weight: 900; }
.lp-map li.done button { background: #E7F7EF; border-color: #8FDDB8; cursor: pointer; } .lp-map li.done button:disabled { cursor: default; }
.lp-map li.cur button { border-color: #2F7BEA; box-shadow: 0 0 0 4px rgba(47,123,234,.18); transform: scale(1.12); }
.lc-qhead { flex-wrap: wrap; }
.lc-hearts { display: inline-flex; gap: 2px; font-size: 16px; } .lc-hearts i { font-style: normal; display: inline-block; }
.lc-can { display: grid; gap: 8px; }
.lc-methods { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.lp-fin-g { margin: 14px auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; max-width: 460px; }
@media (max-width: 560px) { .lp-tt small { display: none; } .lp-map button { width: 24px; height: 24px; font-size: 11px; } .lp-map-l { margin: 0 1px; } .lp-combo { font-size: 11.5px; padding: 4px 8px; } }

.lp-fin-fr { margin: 14px auto 0; max-width: 560px; }




.lp-timer { padding: 6px 10px; border-radius: 999px; background: #EEF5FF; color: #1D4F9A; font-weight: 800; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; } .lp-timer small { font-weight: 600; color: #4F6B88; } .lp-timer.over { background: #FFF1E0; color: #A85A00; }
@media (max-width: 560px) { .lp-timer small { display: none; } .lp-timer { padding: 4px 8px; font-size: 12px; } }

.lc-ide { margin-top: 12px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.lc-ide .lc-editor { margin-top: 0; min-width: 0; }
@media (min-width: 1100px) { .lc-ide { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: stretch; } .lc-ide .pyt { min-height: 100%; } }
@media (max-width: 560px) { .lc-ide .pyt { min-height: 200px; } .lc-ide .pyt-o { max-height: 260px; font-size: 13px; } }

.lc-lights, .lc-can { margin-top: 12px; display: grid; gap: 8px; }
.lc-methods { display: flex; gap: 6px; overflow-x: auto; margin-bottom: 8px; padding-bottom: 2px; } .lc-methods .ui-chip { flex: none; }
.lc-refl .ui-card .lc-lbl { margin-top: 8px; } .lc-refl .ui-card, .lp-intro .ui-card { margin-top: 12px; }
.lc-shield.armed { background: var(--ui-primary); color: #fff; } .lc-shield.used { opacity: .5; }
.lc-listen, .lc-dunno { margin-top: 12px; }
.lp-fin-g { margin: 14px auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; max-width: 460px; }
.lc-chip.ok { background: var(--ui-ok); border-color: var(--ui-ok); color: #fff; } .lc-chip.bad { background: var(--ui-bad-soft); border-color: var(--ui-bad-line); color: var(--ui-bad); }
.lc-check .ui-chip { margin-bottom: 8px; } .lc-where .ui-chip { margin-bottom: 4px; }

/* ===== v3 2-кезең: сабақ қаңқасы ===== */
html.lesson-mode .app-head, html.lesson-mode .app-tabs, html.lesson-mode .app-side, html.lesson-mode .fb-fab { display: none !important; }
html.lesson-mode .app-root { padding-left: 0 !important; }
html.lesson-mode .app-main { padding-left: 16px !important; padding-right: 16px !important; padding-top: 0 !important; padding-bottom: 0 !important; max-width: none !important; }
html.kb-open .lp-bar, html.kb-open .lp-fabw { display: none; }
.lp { max-width: 1120px; margin: 0 auto; font-family: var(--ff-text); color: #12242E; padding-bottom: calc(180px + env(safe-area-inset-bottom)); }
.lp.wide { padding-bottom: calc(110px + env(safe-area-inset-bottom)); }
.lp-head { position: sticky; top: 0; z-index: var(--ui-z-header); margin: 0 -16px; padding: calc(env(safe-area-inset-top) + 4px) 16px 8px; background: rgba(243,249,255,.94); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-bottom: 1px solid #E3EDF6; }
.lp-hrow { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto 44px; align-items: center; gap: 8px; min-height: 48px; }
.lp-x, .lp-more { width: 44px; height: 44px; border-radius: 14px; background: #fff; box-shadow: 0 4px 12px -8px rgba(30,60,90,.5); color: #24364A; }
.lp-tt { min-width: 0; }
.lp-tt b { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: var(--ff-display); font-size: 17px; font-weight: 800; letter-spacing: -0.01em; }
.lp-tt small { display: block; font-size: 12px; color: #4D6473; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lp-prog { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.lp-pbar { flex: 1; height: 6px; border-radius: 6px; background: #DDEBF7; overflow: hidden; }
.lp-pbar i { display: block; height: 100%; border-radius: 6px; background: linear-gradient(90deg, #4BBAFF, #20C997); transition: width .25s ease; }
.lp-prog small { font-size: 12.5px; font-weight: 800; color: #4D6473; font-variant-numeric: tabular-nums; }
.lp-map { margin-top: 6px; }
.lp-xpw { position: relative; display: flex; align-items: center; gap: 6px; min-width: 0; }
@media (max-width: 1023px) { .lp-xpw { width: 0; } .lp-pop { right: 0; top: 46px; } }
.lp-body { display: block; margin-top: 10px; }
.lp.wide .lp-body { display: grid; grid-template-columns: minmax(0, 760px) 300px; gap: 20px; justify-content: center; align-items: start; }
.lp-main { min-width: 0; }
.lp-card { background: rgba(255,255,255,.94); border: 1.5px solid #fff; border-radius: 20px; padding: 16px; box-shadow: 0 18px 40px -32px rgba(40,90,140,.5); }
@media (min-width: 768px) { .lp-card { padding: 24px; border-radius: 26px; } }
.lp-dock { position: sticky; top: 120px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.lp-dock img { height: 170px; width: auto; filter: drop-shadow(0 14px 20px rgba(30,60,100,.2)); }
.lp-help { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; }
.lp-say { position: relative; width: 100%; padding: 12px 48px 12px 14px; border-radius: 18px; background: #fff; border: 2px solid color-mix(in srgb, var(--a) 40%, white); }
.lp-say b { color: var(--ink); font-size: 14px; } .lp-say p { margin: 4px 0 0; font-size: 14.5px; line-height: 1.45; }
.lp-say-v { position: absolute; top: 2px; right: 2px; width: 46px; height: 46px; }
.lp-say-act { margin-top: 8px; }
.lp-rate { display: flex; gap: 6px; flex-wrap: wrap; }
/* Төменгі жолақ — сабақтың жалғыз навигациясы */
.lp-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: var(--ui-z-bar); background: rgba(255,255,255,.96); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-top: 1px solid #E3EDF6; box-shadow: 0 -10px 30px -22px rgba(30,60,90,.45); padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); }
.lp-bar-in { position: relative; max-width: 760px; margin: 0 auto; display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; align-items: center; gap: 10px; min-height: 48px; }
.lp-bar.wide .lp-bar-in { max-width: 1080px; }
.lp-back { width: 48px; height: 48px; border-radius: 16px; background: #F2F7FC; color: #24364A; } .lp-back-ph { width: 48px; }
.lp-bar-mid { display: flex; justify-content: center; min-width: 0; overflow: hidden; }
.lp-bar-n { font-weight: 800; font-size: 13px; color: #4D6473; font-variant-numeric: tabular-nums; }
.lp-primary { min-width: 150px; white-space: nowrap; }
.lp-bar-hint { position: absolute; left: 0; right: 0; bottom: 100%; margin: 0; padding: 6px 16px; text-align: center; font-size: 13px; font-weight: 700; color: #6B5A1E; background: linear-gradient(180deg, rgba(255,248,225,0), rgba(255,248,225,.97) 45%); pointer-events: none; }
/* Телефон: көмекші батырмасы (жолақтың үстінде, оң жақта) */
.lp-fabw { position: fixed; right: 14px; bottom: calc(108px + env(safe-area-inset-bottom)); z-index: var(--ui-z-bar); display: flex; align-items: flex-end; gap: 8px; pointer-events: none; }
.lp-fab { pointer-events: auto; position: relative; width: 56px; height: 56px; border-radius: 50%; background: #fff; border: 2px solid color-mix(in srgb, var(--a) 45%, white); box-shadow: 0 10px 24px -10px rgba(30,60,90,.55); display: grid; place-items: center; }
.lp-fab img { width: 44px; height: 44px; object-fit: contain; }
.lp-fab i { position: absolute; top: 2px; right: 2px; width: 12px; height: 12px; border-radius: 50%; background: #FF5C7A; border: 2px solid #fff; }
.lp-bub { pointer-events: auto; max-width: min(270px, calc(100vw - 100px)); padding: 9px 12px; border-radius: 16px 16px 4px 16px; background: #fff; border: 1.5px solid color-mix(in srgb, var(--a) 40%, white); box-shadow: 0 12px 26px -14px rgba(30,60,90,.5); text-align: left; font-size: 13.5px; line-height: 1.4; color: #24364A; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lp-bub b { margin-right: 6px; font-size: 12.5px; color: #3C6A9E; }
.lp-hs-av { width: 36px; height: 36px; object-fit: contain; }
.lp-hs-ask { margin-top: 12px; } .lp-hs-l { margin: 14px 0 6px; font-size: 13px; font-weight: 700; color: #4D6473; }
/* ⋯ мәзірі */
.lp-mstats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.lp-m-h { margin: 16px 0 6px; font-size: 13px; font-weight: 800; color: #3C6A9E; text-transform: uppercase; letter-spacing: .03em; }
.lp-mplan { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; }
.lp-mplan li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 12px; font-size: 14.5px; color: #2A4058; }
.lp-mplan li i { font-style: normal; width: 24px; text-align: center; } .lp-mplan li span { flex: 1; min-width: 0; }
.lp-mplan li.done { color: #4D6473; } .lp-mplan li.done i { color: #1E7A4C; font-weight: 900; }
.lp-mplan li.cur { background: #EAF3FF; font-weight: 700; } .lp-mplan li small { font-size: 11.5px; font-weight: 800; color: #2F7BEA; }
.lp-mrow { margin-top: 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-weight: 700; color: #24364A; }
.lp-fs { display: flex; align-items: center; gap: 8px; } .lp-fs b { min-width: 48px; text-align: center; font-variant-numeric: tabular-nums; }
.lp-mbtns { margin-top: 18px; display: grid; gap: 8px; }
.lp-over { color: #A85A00; }
.lp-intro .lp-sec { margin-top: 10px; min-height: 0; }
@media (prefers-reduced-motion: reduce) { .lp-pbar i { transition: none; } }

/* Сабақ режимінде марапат хабарлары тақырып жолағын жаппайды */
html.lesson-mode .app-toasts { top: calc(env(safe-area-inset-top) + 84px) !important; }
/* Сабақта хабарлама (+XP, жаңа белгі) басуды ұстамайды — астындағы батырма басыла береді, хабар 3 с-та өзі жоғалады */
html.lesson-mode .app-toasts, html.lesson-mode .app-toasts * { pointer-events: none !important; }
/* Компьютерде: сабақ тақырыбы мен қадамдар картасының (≈110 px) астында — кіру анимациясында да картаны жаппасын */
@media (min-width: 1024px) { html.lesson-mode .app-toasts { top: calc(env(safe-area-inset-top) + 120px) !important; } }
/* Қадам картасы (≥ 1024 px): басу аймағы 44 px, көрінетін шеңбер 32 px */
.lp-map button { position: relative; isolation: isolate; width: 44px; height: 44px; border: 0; background: transparent; box-shadow: none; transform: none; font-size: 14px; }
.lp-map button::before { content: ''; position: absolute; inset: 6px; z-index: -1; border-radius: 50%; background: #fff; border: 2px solid #DDEBF7; transition: box-shadow .2s; }
.lp-map li.done button { background: transparent; } .lp-map li.done button::before { background: #E7F7EF; border-color: #8FDDB8; }
.lp-map li.cur button { transform: none; box-shadow: none; } .lp-map li.cur button::before { border-color: #2F7BEA; box-shadow: 0 0 0 4px rgba(47,123,234,.18); }
.lp-map-l { margin: 0; }
@media (max-width: 560px) { .lp-badge { width: 136px; } }

/* ===== v3 3-кезең: қадам компоненттері ===== */
.lc-opt.sel { border-color: #4BBAFF; background: #E8F5FF; box-shadow: 0 0 0 3px rgba(75,186,255,.18); }
.lc-sh .lc-listen-i { flex: none; margin-left: auto; }
.lc-sh { flex-wrap: nowrap; align-items: flex-start; } .lc-sh .lc-h { min-width: 0; }
.lc-alt-av { width: 36px; height: 36px; object-fit: contain; }
.lc-alt-t { margin: 0 0 14px; font-size: 16px; line-height: 1.55; color: #24364A; }
.ui-sheet-b > .ui-btn + .ui-btn { margin-top: 8px; }
.lc-ord-i { flex: none; display: grid; place-items: center; width: 24px; } .lc-ord.ok .lc-ord-i { color: #1E9E6A; } .lc-ord.bad .lc-ord-i { color: #D93A4E; }
.lc-ord-btns .ui-ibtn { width: 44px; height: 44px; min-width: 44px; min-height: 44px; flex: none; }
.lc-m { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 52px; }
.lc-m.ok::before { content: '✓'; font-weight: 900; color: #1E9E6A; }
.lc-blank i { font-style: normal; margin-left: 4px; font-weight: 900; } .lc-blank.ok i { color: #1E9E6A; } .lc-blank.bad i { color: #D93A4E; }
.lc-chips .ui-chip { min-height: 44px; min-width: 44px; justify-content: center; padding: 0 16px; } /* бір таңбалы жауап («>», «3») да 44 px */
.lc-retry { margin-top: 10px; }

/* 3.3 Python тапсырмасы */
.lc-tabs { margin-top: 12px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 14px; background: #EEF3F9; }
.lc-tabs button { position: relative; min-height: 44px; border-radius: 10px; font-weight: 800; font-size: 14px; color: #3C5670; }
.lc-tabs button.on { background: #fff; color: #17324D; box-shadow: 0 2px 8px -4px rgba(30,60,90,.4); }
.lc-tabs button i { position: absolute; top: 9px; right: 12px; width: 8px; height: 8px; border-radius: 50%; background: #FF5C7A; }
.lc-ide { margin-top: 10px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.lc-ide.split { gap: 0; align-items: stretch; }
.lc-ide-l { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.lc-ide-r { min-width: 0; display: flex; } .lc-ide-r .pyt { flex: 1; }
.lc-ide [hidden] { display: none !important; }
.lc-div { cursor: col-resize; display: grid; place-items: center; touch-action: none; outline: none; }
.lc-div i { width: 4px; height: 48px; border-radius: 4px; background: #C9D8E8; } .lc-div:hover i, .lc-div:focus-visible i { background: #1F74C4; } .lc-div:focus-visible { outline: 2px solid #2F7BEA; outline-offset: -2px; border-radius: 8px; }
.lc-editor .cm-editor { min-height: 260px; }
.lc-out.empty { color: #8FB0CE; background: #13263A; font-family: var(--ff-text, sans-serif); font-size: 14px; }
.lc-outw { display: grid; gap: 8px; } .lc-outw .lc-out { margin: 0; }
.lc-err { display: grid; gap: 4px; padding: 12px 14px; border-radius: 14px; background: #FFF0F1; border: 1px solid #FFC9CF; color: #7A1E2B; }
.lc-err b { font-family: ui-monospace, Consolas, monospace; } .lc-err span { font-size: 14.5px; line-height: 1.45; }
.lc-err small { font-family: ui-monospace, Consolas, monospace; font-size: 12px; color: #9A4A55; word-break: break-word; }
.lc-err .ui-btn { justify-self: start; margin-top: 4px; }
.lc-err.warn { background: #FFF7E6; border-color: #FFE0A8; color: #6B4A00; }
.lc-run { margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.lc-hint { background: #F2F8FF; } .lc-hint + .lc-hint { margin-top: 8px; } .lc-hint-next { margin-top: 12px; }
@media (max-width: 1023px) {
  .lc-editor .cm-editor { min-height: 50vh; }
  .lc-ide-r .pyt { min-height: 50vh; } .lc-ide-r .pyt-o { max-height: 44vh; }
  /* Іске қосу жолы — төменгі жолақтың үстінде бекітулі; оң жақта 🤖 батырмасына орын қалады */
  .lc-run { position: sticky; bottom: calc(76px + env(safe-area-inset-bottom)); z-index: 2; padding: 8px 78px 8px 8px; border-radius: 16px; background: rgba(255,255,255,.96); box-shadow: 0 8px 24px -16px rgba(30,60,90,.55); flex-wrap: nowrap; }
  .lc-run .lc-hint-btn .ui-btn-t { display: none; } .lc-run .lc-hint-btn { min-width: 48px; padding: 0 12px; position: relative; }
  .lc-run .lc-hint-btn b { position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; border-radius: 10px; background: #FFC233; color: #5A3B00; font-size: 11px; display: grid; place-items: center; }
  .lc-run .lc-py { display: none; }
}
@media (min-width: 1024px) { .lc-run .lc-hint-btn b { display: none; } }

/* 3.5 Квиз-арена: бір жолдық тақырып */
.lc-qhead { display: flex; flex-wrap: nowrap; align-items: center; gap: 10px; }
.lc-qn { font-weight: 900; font-size: 16px; color: #17324D; font-variant-numeric: tabular-nums; white-space: nowrap; }
.lc-qhead .lc-hearts { margin-right: auto; font-size: 18px; }
.lc-qhead .lc-shield { flex: none; }
.lc-qbar { margin-top: 8px; height: 6px; }
/* 3.4 Платформа */
.lc-plat-n { margin-top: 10px; }

/* ===== v3 7-кезең: жалқау жүктеу және Python көрсеткіші ===== */
.lc-code-sk { margin-top: 14px; display: flex; align-items: center; gap: 10px; min-height: 260px; padding: 16px; border-radius: 16px; background: #F4F8FC; border: 2px dashed #DCE7F2; color: #4D6473; font-weight: 700; justify-content: center; }
.lc-pyload { margin-top: 10px; display: grid; gap: 8px; padding: 10px 12px; border-radius: 14px; background: #EEF5FF; color: #1D4F9A; font-size: 13.5px; font-weight: 600; line-height: 1.4; }
.lc-pyload-bar { display: block; height: 4px; border-radius: 4px; background: #D4E5F8; overflow: hidden; }
.lc-pyload-bar i { display: block; width: 35%; height: 100%; border-radius: 4px; background: #2F7BEA; animation: lc-load 1.4s ease-in-out infinite; }
@keyframes lc-load { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
@media (prefers-reduced-motion: reduce) { .lc-pyload-bar i { animation: none; width: 100%; opacity: .5; } }
.lx-term-wait { margin: 0; padding: 24px; text-align: center; color: #4D6473; font-weight: 700; }

/* ===== v3 4-кезең: көмекшілер панелі мен ұсыныстар ===== */
.lp-htabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 16px; background: #EEF3F9; margin-bottom: 12px; }
.lp-htabs button { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 48px; border-radius: 12px; font-weight: 800; font-size: 14px; color: #3C5670; }
.lp-htabs button img { width: 28px; height: 28px; object-fit: contain; }
.lp-htabs button.on { background: #fff; color: #17324D; box-shadow: 0 2px 8px -4px rgba(30,60,90,.4); }
.lp-hpane { display: flex; flex-direction: column; gap: 10px; min-height: 0; }
.lp-hpane .lp-say { margin: 0; }
.lp-hbtns { display: grid; gap: 8px; }
.lp-hpane .lp-hs-l { margin: 6px 0 0; }
.lp-codehelp .ui-btn { margin-top: 8px; }
.lp-helpsheet .ui-sheet-b { display: flex; flex-direction: column; }
.lp-dock-r { padding: 0; background: none; border: 0; cursor: pointer; border-radius: 24px; }
.lp-fab.pulse { animation: lp-pulse 1s ease-in-out 4; }
@keyframes lp-pulse { 0%, 100% { box-shadow: 0 10px 24px -10px rgba(30,60,90,.55), 0 0 0 0 rgba(255,92,122,.5); } 50% { box-shadow: 0 10px 24px -10px rgba(30,60,90,.55), 0 0 0 12px rgba(255,92,122,0); } }
.lp-nudge { position: fixed; left: 16px; right: 86px; bottom: calc(100px + env(safe-area-inset-bottom)); z-index: var(--ui-z-toast); display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 14px; border-radius: 16px; background: #fff; border: 1.5px solid #CFE3FA; box-shadow: 0 14px 30px -16px rgba(30,60,90,.55); font-weight: 700; font-size: 14px; color: #24364A; }
.lp-nudge span { flex: 1; min-width: 0; } .lp-nudge .ui-btn { flex: none; } .lp-nudge-x { flex: none; }
.lp-nudge.wide { left: 50%; right: auto; transform: translateX(-50%); width: min(520px, calc(100vw - 32px)); }
@media (prefers-reduced-motion: reduce) { .lp-fab.pulse { animation: none; box-shadow: 0 0 0 4px rgba(255,92,122,.5); } }

.lp-obj summary { display: flex; align-items: center; min-height: 44px; }
`
