import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion, useScroll, useMotionValueEvent } from 'framer-motion'
import { Home, Activity, Headphones, BookOpen, Wind, GraduationCap, Gamepad2, Cat, Users, Trophy, Settings as Cog, LayoutGrid, Volume2, VolumeX, School, UsersRound, Palette, Sparkles, Box, Bell, MessageCircleHeart, ShieldCheck, Brain, Route, Workflow, Award, Accessibility, MessageSquareHeart, ChevronDown, LogOut, Flame, Coins, Orbit } from 'lucide-react'
import { useApp, initialState } from './lib/store'
import { Logo, LogoMark, Modal, Ring, CountUp, ErrorState, Skeleton, Progress, Avatar } from './components/ui'
import { Ambient, CursorLight } from './components/Ambient'
import Celebration, { Toasts } from './components/Celebration'
import { setVoiceEnabled, stopSpeaking } from './lib/voice'
import { setSoundEnabled, uiSound, haptic } from './lib/fx'
import { levelFromXp, xpForLevel } from './lib/emotions'
import DemoBar from './components/DemoBar'
import { introMode } from './components/introMode'
import { saveSnapshot, pushState } from './lib/auth'
import { setRobotTheme } from './three/library/robotTheme'
import { applyPrefs } from './lib/prefs'
import { PrefsPanel, CaptionBar, ReadAloud, FeedbackModal } from './components/Prefs'
import NetStatus from './components/NetStatus'
import { useUnread } from './lib/messages'
import { api } from './lib/api'
import { Megaphone, X, CodeXml } from 'lucide-react'

const load = {
  worlds: () => import('./pages/Worlds'), lessons: () => import('./pages/Lessons'), platforms: () => import('./pages/Platforms'), scan: () => import('./pages/Scanner'), chat: () => import('./pages/Chat'), diary: () => import('./pages/Diary'), calm: () => import('./pages/Calm'),
  learn: () => import('./pages/Learn'), games: () => import('./pages/Games'), pet: () => import('./pages/PetPage'), friends: () => import('./pages/Together'),
  achievements: () => import('./pages/Achievements'), parent: () => import('./pages/Parent'), teacher: () => import('./pages/Teacher'),
  settings: () => import('./pages/Settings'), unity: () => import('./games/EmotionIslandsGame'), messages: () => import('./pages/Messages'), skills: () => import('./pages/Skills'), path: () => import('./pages/EqPath'), mood: () => import('./pages/MoodHub'), awards: () => import('./pages/Awards'), admin: () => import('./pages/Admin'), 'ui-kit': () => import('./pages/UIKit'), characters: () => import('./pages/Characters'), lab: () => import('./pages/Library3D'), inf: () => import('./pages/Informatics'),
}
const L = Object.fromEntries(Object.entries(load).map(([k, f]) => [k, lazy(f)]))

// v3, 7-кезең: 3D (three.js, ~250 KB gzip) бар беттер де жалқау. Сабақтар мен платформалар 3D-сіз ашылады.
const entry = { onb: () => import('./pages/Onboarding'), auth: () => import('./pages/Auth'), demo: () => import('./pages/DemoMode'), land: () => import('./pages/Landing') }
const Onboarding = lazy(entry.onb), Auth = lazy(entry.auth), DemoMode = lazy(entry.demo), Landing = lazy(entry.land)
const HomePage = lazy(() => import('./pages/Home'))
const IntroFilm = lazy(() => import('./components/IntroFilm'))
const StageLazy = lazy(() => import('./three/library/Stage').then(m => ({ default: m.StageCanvas })))
// Ортақ 3D канвас: 3D-сіз бетте жүктелмейді; бір рет қосылса — қалады (қайта құрылмайды)
const NO3D = new Set(['lessons', 'platforms', 'messages'])
function StageCanvas({ on = true }) {
  const [was, setWas] = useState(on)
  useEffect(() => { if (on) setWas(true) }, [on])
  return on || was ? <Suspense fallback={null}><StageLazy /></Suspense> : null
}
// Жалқау бет жүктелгенше: жұмсақ фон + логотип (бос ақ экран болмасын)
function EntryWait() {
  return <div className="entry-wait" role="status" aria-label="Жүктелуде"><LogoMark size={72} /></div>
}

// Мәзір — макеттегідей 9 негізгі пункт + «Тағы»
export const NAV = [
  { id: 'home', label: 'Басты бет', short: 'Басты', icon: Home, group: 'main' },
  { id: 'lessons', label: 'Сабақтар', short: 'Сабақ', icon: GraduationCap, group: 'main' },
  { id: 'platforms', label: 'Платформалар', short: 'Платформа', icon: LayoutGrid, group: 'main' },
  { id: 'worlds', label: 'Роботтар әлемі', short: 'Әлемдер', icon: Orbit, group: 'main' },
  { id: 'inf', label: 'Информатика + ЖИ', short: 'Информатика', icon: CodeXml, group: 'main' },
  { id: 'mood', label: 'Көңіл күй жолы', short: 'Көңіл күй', icon: Workflow, group: 'main' },
  { id: 'scan', label: 'Эмоция сканері', short: 'Сканер', icon: Activity, group: 'main' },
  { id: 'chat', label: 'AI Assistants', short: 'AI', icon: Headphones, group: 'main' },
  { id: 'path', label: 'Менің EQ жолым', short: 'EQ жолы', icon: Route, group: 'main' },
  { id: 'skills', label: 'EQ дағдылары', short: 'EQ дағды', icon: Brain, group: 'main' },
  { id: 'games', label: 'EQ ойындар', short: 'Ойындар', icon: Gamepad2, group: 'main' },
  { id: 'awards', label: 'Марапаттау', short: 'Марапат', icon: Award, group: 'main' },
  { id: 'pet', label: 'My Pet', short: 'My Pet', icon: Cat, group: 'main' },
  { id: 'friends', label: 'Бірге', short: 'Бірге', icon: Users, group: 'main' },
  { id: 'diary', label: 'Күнделік', short: 'Күнделік', icon: BookOpen, group: 'main' },
  { id: 'learn', label: 'Smart Learning', short: 'Сабақ', icon: GraduationCap, group: 'main' },
  { id: 'unity', label: 'Unity game', short: 'Unity', icon: Box, group: 'main' },
  { id: 'settings', label: 'Баптау', short: 'Баптау', icon: Cog, group: 'main' },
  { id: 'messages', label: 'Хабарлар · ата-ана, мұғалім', short: 'Хабарлар', icon: MessageCircleHeart, group: 'more' },
  { id: 'calm', label: 'Тыныштық аймағы', short: 'Тыныштық', icon: Wind, group: 'more' },
  { id: 'admin', label: 'Админ панелі', short: 'Админ', icon: ShieldCheck, group: 'more' },
  { id: 'achievements', label: 'Жетістіктер', short: 'Марапат', icon: Trophy, group: 'more' },
  { id: 'parent', label: 'Ата-ана кабинеті', short: 'Ата-ана', icon: UsersRound, roles: ['parent'], group: 'more' },
  { id: 'teacher', label: 'Мұғалім · Class Pulse', short: 'Мұғалім', icon: School, roles: ['teacher'], group: 'more' },
  { id: 'ui-kit', label: 'Дизайн жүйесі', short: 'UI-kit', icon: Palette, group: 'more', demoOnly: true },
  { id: 'lab', label: '3D кітапхана', short: '3D', icon: Sparkles, group: 'more', demoOnly: true },
  { id: 'characters', label: '3D кейіпкерлер', short: 'Кейіпкер', icon: Sparkles, group: 'more', demoOnly: true },
]
const GROUPS = { main: '', more: 'Тағы' }
const MOBILE = ['home', 'lessons', 'worlds', 'chat', 'games']

function useHashRoute() {
  const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('?')[0] || 'home'
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const f = () => { setRoute(read()); window.scrollTo({ top: 0, behavior: 'instant' }); stopSpeaking() }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return route
}
export const go = (r) => { location.hash = '/' + r }

// Тіркелмеген қолданушы: алдымен Landing, «Бастау» басылса — танысу қадамдары
// Кіру ағыны: басты бет → кіру/тіркелу → онбординг
function Entry() {
  const [view, setView] = useState({ v: 'landing' })
  useEffect(() => { window.scrollTo({ top: 0 }) }, [view.v])
  // Келесі қадамдар (кіру, танысу, демо) — басты бет ашылған соң алдын ала жүктеледі
  useEffect(() => { const t = setTimeout(() => Object.values(entry).forEach(f => f().catch(() => {})), 2500); return () => clearTimeout(t) }, [])
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.35 } }
  return (
    <Suspense fallback={<EntryWait />}>
    <AnimatePresence mode="wait">
      {view.v === 'onb'
        ? <motion.div key="onb" {...fade}><Onboarding startStep={view.init ? 2 : 1} init={view.init} onBack={() => setView({ v: 'auth', mode: view.init ? 'signin' : 'register' })} /></motion.div>
        : view.v === 'auth'
          ? <motion.div key="auth" {...fade}><Auth initialMode={view.mode} onHome={() => setView({ v: 'landing' })} onRegistered={(init) => setView({ v: 'onb', init })} onDemo={() => setView({ v: 'demo' })} /></motion.div>
          : view.v === 'demo'
            ? <motion.div key="demo" {...fade}><DemoMode initialTo={view.to} onHome={() => setView({ v: 'landing' })} /></motion.div>
            : <motion.div key="land" {...fade}><Landing onStart={(mode = 'register', to) => setView(mode === 'demo' ? { v: 'demo', to } : { v: 'auth', mode })} /></motion.div>}
    </AnimatePresence>
    </Suspense>
  )
}

class Boundary extends Component {
  constructor(p) { super(p); this.state = { err: null } }
  static getDerivedStateFromError(err) { return { err } }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.err) this.setState({ err: null }) }
  render() {
    if (this.state.err) {
      // Интернет жоқ және бет әлі сақталмаған — бұл қате емес, түсіндіреміз
      const off = navigator.onLine === false
      // Файл жүктелмеді (Wi-Fi бар, бірақ интернет жоқ/әлсіз — браузер мұны «онлайн» деп санайды)
      const net = /жүктелмеді|dynamically imported|Failed to fetch|Importing a module|dynamic import|Element type is invalid/i.test(String(this.state.err?.message || this.state.err))
      const [icon, title, text] = off
        ? ['📡', 'Бұл бет офлайнда әлі сақталмаған', 'Интернетке қосылғанда ашылады. Бұрын ашылған сабақтар интернетсіз де жұмыс істейді.']
        : net ? ['📡', 'Бұл бет жүктелмеді', 'Интернет байланысы әлсіз немесе жоқ сияқты. Бұрын ашылған сабақтар интернетсіз де жұмыс істейді — байланыс қалпына келгенде «Қайта көру» бас.']
          : ['🛠️', 'Бұл бет ашылмады', 'Қайта жүктеп көр. Мәселе қайталанса, бетті жаңарт.']
      return <div className="card mt-6"><ErrorState icon={icon} title={title} text={text} onRetry={() => location.reload()} /></div>
    }
    return this.props.children
  }
}

function PageSkeleton() {
  return (
    <div className="grid gap-4 pt-2" aria-busy="true" aria-label="Жүктелуде">
      <div className="flex items-center gap-3"><Skeleton w={54} h={54} /><div className="flex-1 grid gap-2"><Skeleton w="45%" h={26} /><Skeleton w="30%" h={14} /></div></div>
      <div className="grid sm:grid-cols-3 gap-4"><Skeleton h={140} /><Skeleton h={140} /><Skeleton h={140} /></div>
      <Skeleton h={260} />
    </div>
  )
}

export default function App() {
  const { s, set } = useApp()
  const route = useHashRoute()
  // Кіру фильмі: бірінші рет толық, кейін 1 с логотип, бір сессияда бір рет (components/IntroFilm.jsx)
  const [intro, setIntro] = useState(introMode)
  const [more, setMore] = useState(false)
  // Компьютер (≥ 1024 px) пе: бүйір мәзір тек компьютерде, төменгі мәзір тек телефонда көрінеді — көрінбейтінін салмаймыз
  const [desk, setDesk] = useState(() => matchMedia('(min-width: 1024px)').matches)
  useEffect(() => { const m = matchMedia('(min-width: 1024px)'), f = () => setDesk(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const p = s.profile

  useEffect(() => {
    document.documentElement.dataset.age = p.age
    document.documentElement.dataset.gender = p.gender || 'girl'
    document.documentElement.dataset.text = s.settings.textSize
    setVoiceEnabled(s.settings.voice)
    setSoundEnabled(s.settings.sound !== false)
  }, [p.age, p.gender, s.settings.textSize, s.settings.voice, s.settings.sound])
  useEffect(() => { if (applyPrefs(s.settings)) setTimeout(() => location.reload(), 150) }, [s.settings])
  const [prefs, setPrefs] = useState(false), [fb, setFb] = useState(false)
  // Админ басқаратын сайт баптаулары: хабарландыру және жасырылған бөлімдер
  const [site, setSite] = useState({ announce: null, hidden: [] }), [annClosed, setAnnClosed] = useState(false)
  useEffect(() => { api('/api/site').then(r => setSite({ announce: r.announce || null, hidden: r.hidden || [] })).catch(() => {}) }, [])
  useEffect(() => { const o = () => setPrefs(true), f = () => setFb(true); addEventListener('sezim:open-prefs', o); addEventListener('sezim:open-feedback', f); return () => { removeEventListener('sezim:open-prefs', o); removeEventListener('sezim:open-feedback', f) } }, [])
  // Бұлтқа синхрондау: прогресс аккаунтта сақталады (басқа құрылғыдан кіргенде қайтады)
  useEffect(() => { if (p.account && !p.demo) pushState(s) }, [s])
  // Роботтар профильге сай: ұл — ашық көк, жүрексіз; жасқа қарай пішіні өзгереді
  useEffect(() => { setRobotTheme({ gender: p.gender, age: p.role === 'student' ? p.age : (p.childAge || 'adult') }) }, [p.gender, p.age, p.role, p.childAge])

  // Беттерді алдын ала жүктеу — ауысу лезде болуы үшін
  useEffect(() => {
    if (!p.onboarded) return
    // Баяу немесе үнемді желіде алдын ала жүктемейміз — ашылған бет пен Python-ға жол береміз
    const c = navigator.connection
    if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))) return
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200))
    const t = setTimeout(() => idle(() => Object.values(load).forEach((f, i) => setTimeout(() => f().catch(() => { /* алдын ала жүктеу — қате болса, бет керек кезде қайта сұралады */ }), i * 250))), 6000)
    return () => clearTimeout(t)
  }, [p.onboarded])

  // Кіргенде алдымен көңіл күйді сұраймыз (сессияда бір рет). Төмен болса — бірден Сезім: қолдау чаты
  useEffect(() => {
    if (!p.onboarded || (['parent', 'teacher'].includes(p.role) && !p.demo)) return
    try { if (sessionStorage.getItem('sezim_gate')) return; sessionStorage.setItem('sezim_gate', '1') } catch { return }
    const r = location.hash.replace(/^#\/?/, '')
    if (!r || r === 'home') location.hash = '/mood'
  }, [p.onboarded]) // eslint-disable-line react-hooks/exhaustive-deps

  const pendingJoin = location.hash.match(/join=([A-Z0-9]{6})/i)?.[1]
  if (pendingJoin) sessionStorage.setItem('sezim_join', pendingJoin.toUpperCase())
  // Админ панелі тіркелмей де ашылады (жеке логин-құпиясөзбен немесе демо нұсқасы)
  if (intro) return <Suspense fallback={<EntryWait />}><IntroFilm mode={intro} onDone={() => setIntro(null)} onPick={(id) => { try { localStorage.setItem('ayala_world', id) } catch { /* жоқ */ } if (p.onboarded) location.hash = '/worlds/' + id }} /></Suspense>
  if (!p.onboarded && route.split('/')[0] === 'admin') return <><Ambient /><main className="px-4 sm:px-7 lg:px-10 py-6 max-w-[1400px] mx-auto"><Suspense fallback={<PageSkeleton />}><L.admin /></Suspense></main><Toasts /></>
  if (!p.onboarded) return <><Ambient /><CursorLight /><Entry /><StageCanvas /><Toasts /></>
  if (route === 'landing') return <><Ambient /><CursorLight /><Suspense fallback={<EntryWait />}><Landing preview /></Suspense><StageCanvas /><Toasts /></>
  if (route === 'auth') return <><Ambient /><Suspense fallback={<EntryWait />}><Auth initialMode="signin" onHome={() => { location.hash = '/landing' }} onRegistered={() => { location.hash = '/home' }} onDemo={() => { location.hash = '/demo' }} /></Suspense><StageCanvas /><Toasts /></>
  if (route === 'demo') return <><Ambient /><Suspense fallback={<EntryWait />}><DemoMode onHome={() => { location.hash = '/landing' }} /></Suspense><StageCanvas /><Toasts /></>

  const items = NAV.filter(n => (!n.roles || p.demo || n.roles.includes(p.role)) && (!n.demoOnly || p.demo))
  const studentPages = !['parent', 'teacher'].includes(p.role) || p.demo
  const visible = (studentPages ? items : items.filter(n => ['parent', 'teacher', 'inf', 'messages', 'admin', 'settings'].includes(n.id))).filter(n => !(site.hidden || []).includes(n.id))
  const [page, ...rest] = route.split('/')
  const current = visible.some(n => n.id === page) ? page : visible[0].id
  const meta = NAV.find(n => n.id === current)
  const mainItems = visible.filter(n => n.group === 'main' && !(site.hidden || []).includes(n.id))
  const sideItems = meta?.group === 'more' ? (() => { const k = mainItems.findIndex(n => n.id === 'diary') + 1; return [...mainItems.slice(0, k), meta, ...mainItems.slice(k)] })() : mainItems

  const Page = current === 'home' ? HomePage : L[current]
  const props = current === 'worlds' || current === 'mood' || current === 'lessons' ? { sub: rest[0] } : current === 'chat' ? { bot: rest[0] } : current === 'skills' ? { sub: rest[0] } : current === 'games' ? { game: rest[0] } : current === 'home' ? { sub: rest[0] } : current === 'pet' ? { sub: rest[0] } : current === 'settings' ? { sub: rest[0] } : current === 'friends' ? { sub: rest[0] } : current === 'diary' ? { sub: rest[0] } : current === 'calm' ? { sub: rest[0] } : current === 'learn' ? { sub: rest[0], id: rest[1] } : current === 'inf' ? { sub: rest[0], id: rest[1] } : current === 'achievements' ? { sub: rest[0] } : current === 'parent' ? { sub: rest[0] } : current === 'teacher' ? { sub: rest[0] } : {}
  // Сабақ ойнатқышы ашық (#/lessons/g8-…): толық экран, қосымша қабығы (мәзір, тақырып, төменгі жолақ) көрінбейді —
  // оны мүлде салмаймыз: әлсіз телефонда сабақ тезірек ашылады (бұрын display:none-мен жасырылып, бәрібір салынатын)
  const inLesson = current === 'lessons' && /^(?:g|rev-)\d+-/.test(rest[0] || '')
  const toggleVoice = () => set(x => ({ ...x, settings: { ...x.settings, voice: !x.settings.voice } }))

  return (
    <div className="app-root min-h-dvh lg:pl-[265px]">
      <Ambient />
      <CursorLight />

      {/* ===== Бүйір панель (компьютер) — макеттегідей, карточкасыз ===== */}
      {!inLesson && desk && <aside className="app-side hidden lg:flex fixed inset-y-0 left-0 w-[265px] z-30 flex-col px-3 pt-[32px] pb-5 overflow-y-auto no-scrollbar border-r border-white/70" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.62), rgba(243, 250, 255,.45))', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' }}>
        <a href="#/home" className="flex items-center gap-[14px] pl-[20px] mb-[56px]"><LogoMark size={64} /><span className="font-[Onest] font-extrabold text-[30px] tracking-[-0.02em] text-[#12242E]">Ayala AI</span></a>
        <nav aria-label="Негізгі мәзір" className="flex flex-col gap-[2px]">
          {sideItems.map(n => <NavLink key={n.id} n={n} active={current === n.id} />)}
        </nav>
        {visible.some(n => n.group === 'more') && <button onClick={() => { uiSound('open'); setMore(true) }} className="mt-auto mx-2 flex items-center gap-3 rounded-[18px] px-4 py-3 text-[15px] font-semibold text-[var(--ink-2)] hover:bg-white/70 transition"><LayoutGrid size={20} strokeWidth={1.8} /> Барлық бөлімдер</button>}

      </aside>}

      {!inLesson && <Header studentPages={studentPages} onVoice={toggleVoice} />}
      <StageCanvas on={!NO3D.has(current)} />
      <PrefsPanel open={prefs} onClose={() => setPrefs(false)} />
      <FeedbackModal open={fb} onClose={() => setFb(false)} />
      <CaptionBar /><ReadAloud /><NetStatus />
      {!inLesson && <button className="fb-fab" onClick={() => { uiSound('open'); setFb(true) }} aria-label="Сайтқа пікір қалдыру"><MessageSquareHeart size={22} /><span>Пікір</span></button>}

      <main className="app-main px-4 sm:px-7 lg:pl-[30px] lg:pr-[24px] pb-32 lg:pb-14 pt-1 max-w-[1440px] lg:max-w-none mx-auto">
        {site.announce && !annClosed && <div className={'site-ann t-' + site.announce.tone + ' mb-3'} role="status"><Megaphone size={18} className="shrink-0" />{site.announce.link ? <a href={site.announce.link} className="flex-1">{site.announce.text}</a> : <span className="flex-1">{site.announce.text}</span>}<button onClick={() => setAnnClosed(true)} aria-label="Жабу" className="shrink-0"><X size={16} /></button></div>}
        <Boundary resetKey={route}>
          <Suspense fallback={<PageSkeleton />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={route} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}>
                <Page {...props} />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </Boundary>
      </main>

      {/* ===== Төменгі мәзір (телефон, планшет) ===== */}
      {!inLesson && !desk && <nav className="app-tabs lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),12px)] pointer-events-none" aria-label="Мобильді мәзір">
        <div className="card card-strong pointer-events-auto !rounded-[28px] flex items-stretch p-1.5 max-w-[520px] mx-auto shadow-[0_18px_44px_-14px_rgba(30, 82, 110,.42)]">
          {(studentPages ? visible.filter(n => MOBILE.includes(n.id)) : visible.slice(0, 4)).map(n => <MobileLink key={n.id} n={n} active={current === n.id} />)}
          <button onClick={() => { uiSound('open'); haptic(8); setMore(true) }} className="flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-[22px] text-[var(--muted)] active:scale-95 transition" aria-label="Барлық бөлімдер">
            <span className="w-10 h-8 grid place-items-center"><LayoutGrid size={22} /></span><span className="text-[10.5px] font-bold">Тағы</span>
          </button>
        </div>
      </nav>}
      <Modal open={more} onClose={() => setMore(false)} title="Барлық бөлімдер">
        {Object.entries(GROUPS).map(([g, label]) => {
          const list = visible.filter(n => n.group === g)
          if (!list.length) return null
          return (
            <div key={g} className="mb-4">
              {label && <div className="eyebrow mb-2">{label}</div>}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {list.map((n, i) => (
                  <motion.a key={n.id} href={'#/' + n.id} onClick={() => setMore(false)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                    className={`rounded-[20px] p-3 flex flex-col items-center gap-2 text-center transition active:scale-95 ${current === n.id ? 'text-[#3FA8E3] bg-[#E0F4FF]' : 'bg-white/75 hover:bg-white'}`}>
                    <n.icon size={24} strokeWidth={2.1} /><span className="text-xs font-bold leading-tight">{n.short}</span>
                  </motion.a>
                ))}
              </div>
            </div>
          )
        })}
        <button onClick={() => { setMore(false); dispatchEvent(new Event('sezim:open-prefs')) }} className="w-full mb-3 flex items-center justify-center gap-2 h-12 rounded-[16px] font-extrabold text-white" style={{ background: 'linear-gradient(90deg,#56BEFF,#3E9BEA)' }}><Accessibility size={20} />Дизайн, түнгі режим, арнайы режимдер</button>
        <ProfileMini />
      </Modal>

      <Celebration />
      <Toasts />
    </div>
  )
}

function Header({ studentPages, onVoice }) {
  const { s, set } = useApp()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [menu, setMenu] = useState(null) // 'bell' | 'me' | null
  const unreadMsgs = useUnread()
  useMotionValueEvent(scrollY, 'change', v => setScrolled(v > 8))
  useEffect(() => { if (!menu) return; const f = (e) => { if (!e.target.closest?.('[data-menu]')) setMenu(null) }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f) }, [menu])
  const lvl = levelFromXp(s.xp)
  const cur = s.xp - xpForLevel(lvl), need = xpForLevel(lvl + 1) - xpForLevel(lvl)
  const today = new Date().toISOString().slice(0, 10)
  const tasksDone = s.challenges.date === today ? s.challenges.done.length : 0
  const unseen = (s.alerts || []).filter(a => !a.seen).length
  const notes = [
    studentPages && tasksDone < 3 && { icon: '🎯', t: `Бүгінгі EQ тапсырмалар: ${tasksDone}/3`, href: '#/home/tasks' },
    studentPages && s.pet.hunger < 40 && { icon: '🔋', t: `${s.pet.name} қарны ашты — тамақтандыр`, href: '#/pet' },
    unseen > 0 && (s.profile.role !== 'student' || s.profile.demo) && { icon: '🛡️', t: `${unseen} жаңа қауіпсіздік хабарламасы`, href: '#/parent' },
    studentPages && { icon: '🔥', t: `${s.streak} күн қатарынан белсендісің!`, href: '#/achievements' },
  ].filter(Boolean)
  const roles = { student: 'Оқушы', parent: 'Ата-ана', teacher: 'Мұғалім' }
  const p = s.profile
  const logout = () => {
    if (!confirm(p.account ? 'Шығасың ба? Прогресің аккаунтыңда сақталады.' : 'Шығасың ба?')) return
    if (p.account && !p.demo) saveSnapshot(p.account, s)
    set(initialState()); location.hash = '/'
  }
  return (
    <header className="app-head sticky top-0 z-40 px-4 sm:px-7 lg:pl-[30px] lg:pr-[40px] pt-[max(env(safe-area-inset-top),10px)] lg:pt-[20px] pb-2 transition-[background,box-shadow] duration-300"
      style={scrolled ? { background: 'rgba(244, 251, 255,.72)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', boxShadow: '0 10px 30px -22px rgba(40, 117, 160,.5)' } : undefined}>
      <div className="flex items-center gap-3 max-w-[1440px] lg:max-w-none mx-auto h-[64px] lg:h-[82px]">
        <a href="#/home" className="lg:hidden flex items-center gap-2 min-h-[44px] min-w-[44px]"><LogoMark size={42} /><span className="font-display font-black text-xl hidden min-[380px]:inline">Ayala AI</span></a>
        <div className="ml-auto flex items-center gap-2 sm:gap-4 lg:gap-[26px]">
          <DemoBar />
          <button onClick={() => { uiSound('open'); dispatchEvent(new Event('sezim:open-prefs')) }} className="hidden sm:grid w-[44px] h-[44px] lg:w-12 lg:h-12 rounded-full place-items-center hover:bg-white/70 transition" aria-label="Дизайн және арнайы мүмкіндіктер" title="Дизайн және арнайы мүмкіндіктер"><Accessibility size={28} strokeWidth={1.8} className="text-[var(--ink)]" /></button>
          <a href="#/messages" onClick={() => uiSound('tap')} className="relative hidden sm:grid w-[44px] h-[44px] lg:w-12 lg:h-12 rounded-full place-items-center hover:bg-white/70 transition" aria-label={unreadMsgs ? `Хабарлар: ${unreadMsgs} жаңа` : 'Хабарлар'} title="Хабарлар"><MessageCircleHeart size={28} strokeWidth={1.8} className="text-[var(--ink)]" />{unreadMsgs > 0 && <span className="absolute top-[4px] right-[2px] min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF5FA8] text-white text-[11px] font-black grid place-items-center ring-2 ring-white">{unreadMsgs}</span>}</a>
          {/* Қоңырау */}
          <div className="relative" data-menu>
            <button onClick={() => { uiSound('open'); setMenu(menu === 'bell' ? null : 'bell') }} className="relative w-[44px] h-[44px] lg:w-12 lg:h-12 rounded-full grid place-items-center hover:bg-white/70 transition" aria-label="Хабарламалар">
              <motion.span animate={notes.length ? { rotate: [0, -12, 10, -6, 0] } : {}} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 6 }} className="grid place-items-center"><Bell size={30} strokeWidth={1.7} className="text-[var(--ink)]" /></motion.span>
              {notes.length > 0 && <span className="absolute top-[7px] right-[9px] w-[11px] h-[11px] rounded-full bg-[#FF5FA8] ring-2 ring-white" />}
            </button>
            <AnimatePresence>{menu === 'bell' && (
              <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} className="absolute right-0 mt-2 w-[300px] card card-strong p-2 z-50">
                <div className="px-3 py-2 font-black">Хабарламалар</div>
                {notes.length ? notes.map((n, i) => <a key={i} href={n.href} onClick={() => setMenu(null)} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-white transition"><span className="text-xl">{n.icon}</span><span className="text-sm font-semibold">{n.t}</span></a>)
                  : <div className="px-3 py-4 text-sm muted">Жаңа хабарлама жоқ ✨</div>}
              </motion.div>)}
            </AnimatePresence>
          </div>
          <span className="hidden sm:block w-px h-9 lg:h-[42px] bg-[#D3E4EE]" />
          {/* Профиль */}
          <div className="relative" data-menu>
            <button onClick={() => { uiSound('open'); setMenu(menu === 'me' ? null : 'me') }} className="flex items-center gap-3 rounded-full pr-2 hover:bg-white/60 transition" aria-label="Профиль мәзірі">
              <span className="lg:hidden"><Avatar boy={s.profile.gender === "boy"} name={s.profile.name} size={52} /></span><span className="hidden lg:block"><Avatar boy={s.profile.gender === "boy"} name={s.profile.name} size={82} /></span>
              <span className="hidden sm:block font-medium text-[1.15rem] lg:text-[24px] lg:ml-1 text-[var(--ink)]">{s.profile.name || 'Қонақ'}</span>
              <ChevronDown size={24} className={`hidden sm:block transition-transform ${menu === 'me' ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>{menu === 'me' && (
              <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} className="absolute right-0 mt-2 w-[290px] card card-strong p-4 z-50">
                <div className="flex items-center gap-3"><Avatar boy={s.profile.gender === "boy"} name={s.profile.name} size={46} /><div className="min-w-0"><div className="font-black truncate">{s.profile.name || 'Қонақ'}</div><div className="text-xs muted">{roles[s.profile.role]}{s.profile.demo ? ' · демо' : ''}</div></div></div>
                {studentPages && <>
                  <div className="mt-4 flex justify-between text-sm font-bold"><span>{lvl}-деңгей</span><span className="muted">{cur} / {need} XP</span></div>
                  <Progress value={cur} max={need} className="mt-1.5" />
                  <div className="grid grid-cols-2 gap-2 mt-3 text-sm font-bold">
                    <div className="rounded-2xl bg-white/80 px-3 py-2 flex items-center gap-2"><Flame size={16} className="text-orange-500" /><CountUp value={s.streak} /> күн</div>
                    <div className="rounded-2xl bg-white/80 px-3 py-2 flex items-center gap-2"><Coins size={16} className="text-amber-500" />{s.profile.demo ? '∞' : <CountUp value={s.coins} />}</div>
                  </div>
                </>}
                <div className="divider my-3" />
                <button onClick={() => { uiSound('toggle'); onVoice() }} className="w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-white transition text-sm font-semibold">{s.settings.voice ? <Volume2 size={18} /> : <VolumeX size={18} />}{s.settings.voice ? 'Дауыс қосулы' : 'Дауыс өшірулі'}</button>
                <a href="#/settings" onClick={() => setMenu(null)} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-white transition text-sm font-semibold"><Cog size={18} /> Баптау</a>
                <button onClick={logout} className="w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-white transition text-sm font-semibold text-rose-600"><LogOut size={18} /> Шығу</button>
              </motion.div>)}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  )
}

function NavLink({ n, active, small }) {
  return (
    <a href={'#/' + n.id} onClick={() => uiSound('tap')} aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center gap-[16px] rounded-[18px] transition-colors ${small ? 'px-4 py-2.5 text-[15px]' : 'pl-[18px] pr-3 h-[65px] text-[20.5px]'} ${active ? 'text-[#1B67A0] font-semibold' : 'text-[var(--ink)] font-medium hover:bg-white/70'}`}>
      {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-[18px] pointer-events-none" style={{ background: 'linear-gradient(110deg, #E0F4FF, #DDE6FF)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.8), 0 8px 20px -14px rgba(63, 168, 227,.6)' }} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
      <motion.span className="relative" whileHover={{ scale: 1.12, rotate: -6 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
        <n.icon size={small ? 20 : 29} strokeWidth={1.7} />
      </motion.span>
      <span className="relative truncate">{n.label}</span>
    </a>
  )
}

function MobileLink({ n, active }) {
  return (
    <a href={'#/' + n.id} onClick={() => { uiSound('tap'); haptic(6) }} aria-current={active ? 'page' : undefined} className="relative flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-[22px] active:scale-95 transition">
      <span className="relative w-12 h-8 grid place-items-center">
        {active && <motion.span layoutId="mob-pill" className="absolute inset-0 rounded-full pointer-events-none" style={{ background: 'linear-gradient(110deg, #E0F4FF, #DDE6FF)' }} transition={{ type: 'spring', stiffness: 460, damping: 32 }} />}
        <motion.span className="relative" animate={{ y: active ? -1 : 0, scale: active ? 1.08 : 1 }}><n.icon size={22} strokeWidth={1.9} className={active ? 'text-[#3FA8E3]' : 'text-[var(--ink-2)]'} /></motion.span>
      </span>
      <span className={`text-[10.5px] font-bold ${active ? 'text-[#1B67A0]' : 'text-[var(--muted)]'}`}>{n.short}</span>
    </a>
  )
}

function ProfileMini() {
  const { s } = useApp()
  const roles = { student: 'Оқушы', parent: 'Ата-ана', teacher: 'Мұғалім' }
  const ages = { kid: '7–12 жас', teen: '13–17 жас', adult: '18+' }
  const lvl = levelFromXp(s.xp)
  return (
    <a href="#/settings" className="flex items-center gap-3 p-2.5 rounded-[20px] bg-white/70 hover:bg-white transition border border-white">
      <Ring value={s.xp - xpForLevel(lvl)} max={xpForLevel(lvl + 1) - xpForLevel(lvl)} size={46} stroke={3.5}>
        <span className="w-[34px] h-[34px] rounded-full grad-bg-3 grid place-items-center text-white font-black text-sm">{(s.profile.name || '?')[0].toUpperCase()}</span>
      </Ring>
      <div className="leading-tight min-w-0"><div className="font-bold truncate">{s.profile.name || 'Қонақ'}</div><div className="text-xs muted truncate">{roles[s.profile.role]} · {ages[s.profile.age]}{s.profile.demo ? ' · демо' : ''}</div></div>
    </a>
  )
}
