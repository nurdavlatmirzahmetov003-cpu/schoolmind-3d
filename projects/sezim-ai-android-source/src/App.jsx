import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion, useScroll, useMotionValueEvent } from 'framer-motion'
import {
  Home, Activity, Headphones, BookOpen, Wind, GraduationCap, Gamepad2, Cat, Users, Trophy,
  Settings as Cog, LayoutGrid, Volume2, VolumeX, School, UsersRound, Palette, Sparkles, Box,
  Bell, MessageCircleHeart, ShieldCheck, Brain, Route, Workflow, Award, Accessibility,
  MessageSquareHeart, ChevronDown, LogOut, Flame, Coins, Orbit, Megaphone, X, CodeXml, ClipboardList,
} from 'lucide-react'
import { useApp, initialState } from './lib/store'
import { LogoMark, Modal, Ring, CountUp, ErrorState, Skeleton, Progress, Avatar } from './components/ui'
import { Ambient, CursorLight } from './components/Ambient'
import Celebration, { Toasts } from './components/Celebration'
import { setVoiceEnabled, stopSpeaking } from './lib/voice'
import { setSoundEnabled, uiSound, haptic } from './lib/fx'
import { levelFromXp, xpForLevel } from './lib/emotions'
import DemoBar from './components/DemoBar'
import DemoShowcaseDrawer from './components/DemoShowcaseDrawer'
import VoiceCommander from './components/VoiceCommander'
import { openDemoTour } from './lib/demo'
import IntroFilm from './components/IntroFilm'
import { introMode } from './components/introMode'
import { saveSnapshot, pushState } from './lib/auth'
import { setRobotTheme } from './three/library/robotTheme'
import { applyPrefs } from './lib/prefs'
import { PrefsPanel, CaptionBar, ReadAloud, FeedbackModal } from './components/Prefs'
import NotificationBellCenter from './components/NotificationBellCenter'
import NetStatus from './components/NetStatus'
import { useUnread } from './lib/messages'
import { api } from './lib/api'
import { ROLE_KK, AGE_KK } from './lib/kazakh'
import { getReturnContext, clearReturnContext, returnToLesson } from './lesson/classSession'

const load = {
  worlds: () => import('./pages/Worlds'), lessons: () => import('./pages/Lessons'), platforms: () => import('./pages/Platforms'),
  scan: () => import('./pages/Scanner'), chat: () => import('./pages/Chat'), diary: () => import('./pages/Diary'),
  calm: () => import('./pages/Calm'), learn: () => import('./pages/Learn'), games: () => import('./pages/Games'),
  pet: () => import('./pages/PetPage'), friends: () => import('./pages/Together'), achievements: () => import('./pages/Achievements'),
  parent: () => import('./pages/Parent'), teacher: () => import('./pages/Teacher'), settings: () => import('./pages/Settings'),
  unity: () => import('./games/EmotionIslandsGame'), messages: () => import('./pages/Messages'), skills: () => import('./pages/Skills'),
  path: () => import('./pages/EqPath'), mood: () => import('./pages/MoodHub'), awards: () => import('./pages/Awards'),
  admin: () => import('./pages/Admin'), 'ui-kit': () => import('./pages/UIKit'), characters: () => import('./pages/Characters'),
  lab: () => import('./pages/Library3D'), inf: () => import('./pages/Informatics'), join: () => import('./pages/JoinLiveClass'),
  journal: () => import('./pages/StudentJournal'), activity: () => import('./pages/StudentActivity'),
  tasks: () => import('./pages/StudentTasks'),
  owner: () => import('./components/OwnerMediaStudio'),
}
const L = Object.fromEntries(Object.entries(load).map(([k, f]) => [k, lazy(f)]))

const entry = { onb: () => import('./pages/Onboarding'), auth: () => import('./pages/Auth'), demo: () => import('./pages/DemoMode'), land: () => import('./pages/Landing') }
const Onboarding = lazy(entry.onb), Auth = lazy(entry.auth), DemoMode = lazy(entry.demo), Landing = lazy(entry.land)
const HomePage = lazy(() => import('./pages/Home'))
const StageLazy = lazy(() => import('./three/library/Stage').then(m => ({ default: m.StageCanvas })))

const NO3D = new Set(['lessons', 'platforms', 'messages', 'admin', 'ui-kit', 'join', 'journal', 'activity', 'tasks', 'owner'])
function StageCanvas({ on = true }) {
  const [was, setWas] = useState(on)
  useEffect(() => { if (on) setWas(true) }, [on])
  return on || was ? <Suspense fallback={null}><StageLazy /></Suspense> : null
}

function EntryWait() {
  return <div className="entry-wait" role="status" aria-label="Жүктелуде"><LogoMark size={76} /></div>
}

// Барлық бөлім атаулары таза қазақ тілінде (kk-KZ)
export const NAV = [
  { id: 'home', label: 'Басты бет', short: 'Басты', icon: Home, group: 'main' },
  { id: 'lessons', label: 'Сабақтар', short: 'Сабақтар', icon: GraduationCap, group: 'main' },
  { id: 'tasks', label: 'Тапсырмаларым', short: 'Тапсырма', icon: ClipboardList, group: 'main' },
  { id: 'journal', label: 'Баға журналы', short: 'Журнал', icon: Award, group: 'main' },
  { id: 'activity', label: 'Оқу белсенділігім', short: 'Белсенділік', icon: Activity, group: 'main' },
  { id: 'platforms', label: 'Платформалар', short: 'Платформа', icon: LayoutGrid, group: 'main' },
  { id: 'worlds', label: 'Роботтар әлемі', short: 'Әлемдер', icon: Orbit, group: 'main' },
  { id: 'inf', label: 'Информатика + ЖИ', short: 'Информатика', icon: CodeXml, group: 'main' },
  { id: 'mood', label: 'Көңіл күй жолы', short: 'Көңіл күй', icon: Workflow, group: 'main' },
  { id: 'scan', label: 'Эмоция сканері', short: 'Сканер', icon: Activity, group: 'main' },
  { id: 'chat', label: 'ЖИ көмекшілер', short: 'Көмекші', icon: Headphones, group: 'main' },
  { id: 'path', label: 'Менің EQ жолым', short: 'EQ жолы', icon: Route, group: 'main' },
  { id: 'skills', label: 'EQ дағдылары', short: 'EQ дағды', icon: Brain, group: 'main' },
  { id: 'games', label: 'EQ ойындар', short: 'Ойындар', icon: Gamepad2, group: 'main' },
  { id: 'awards', label: 'Марапаттау', short: 'Марапат', icon: Award, group: 'main' },
  { id: 'pet', label: 'Питомецім', short: 'Питомец', icon: Cat, group: 'main' },
  { id: 'friends', label: 'Бірге', short: 'Бірге', icon: Users, group: 'main' },
  { id: 'diary', label: 'Күнделік', short: 'Күнделік', icon: BookOpen, group: 'main' },
  { id: 'learn', label: 'Ақылды оқу', short: 'Оқу', icon: GraduationCap, group: 'main' },
  { id: 'unity', label: '3D ойын', short: '3D ойын', icon: Box, group: 'main' },
  { id: 'settings', label: 'Баптау', short: 'Баптау', icon: Cog, group: 'main' },
  { id: 'messages', label: 'Хабарлар', short: 'Хабарлар', icon: MessageCircleHeart, group: 'more' },
  { id: 'calm', label: 'Тыныштық аймағы', short: 'Тыныштық', icon: Wind, group: 'more' },
  { id: 'admin', label: 'Әкімші панелі', short: 'Әкімші', icon: ShieldCheck, roles: ['admin'], group: 'more' },
  { id: 'achievements', label: 'Жетістіктер', short: 'Жетістік', icon: Trophy, group: 'more' },
  { id: 'parent', label: 'Ата-ана кабинеті', short: 'Ата-ана', icon: UsersRound, roles: ['parent'], group: 'more' },
  { id: 'teacher', label: 'Мұғалім · Сынып пульсі', short: 'Мұғалім', icon: School, roles: ['teacher'], group: 'more' },
  { id: 'ui-kit', label: 'Дизайн жүйесі', short: 'Дизайн', icon: Palette, group: 'more', demoOnly: true },
  { id: 'lab', label: '3D кітапхана', short: '3D', icon: Sparkles, group: 'more', demoOnly: true },
  { id: 'characters', label: '3D кейіпкерлер', short: 'Кейіпкер', icon: Sparkles, group: 'more', demoOnly: true },
]
const GROUPS = { main: '', more: 'Тағы' }
const MOBILE_STUDENT = ['home', 'lessons', 'chat', 'mood']

// Әр рөлдің таза навигациясы (мұғалім/ата-ана/әкімші демо режимде де оқушы мәзіріне араласпайды)
const ROLE_MENU = {
  teacher: [
    { id: 'teacher', href: '#/teacher', label: 'Басты бет', short: 'Басты', icon: Home, match: (r) => r === 'teacher' },
    { id: 'lessons', href: '#/lessons', label: 'Сабақтар (ҚМЖ)', short: 'Сабақтар', icon: GraduationCap, match: (r) => r.startsWith('lessons') },
    { id: 'teacher-live', href: '#/teacher/live', label: 'Қазір өтіп жатқан сабақ', short: 'Тірі сабақ', icon: School, match: (r) => r === 'teacher/live' },
    { id: 'teacher-journal', href: '#/teacher/journal', label: 'Баға журналы', short: 'Журнал', icon: Award, match: (r) => r.startsWith('teacher/journal') },
    { id: 'teacher-assign', href: '#/teacher/assign', label: 'Тапсырмалар', short: 'Тапсырма', icon: ClipboardList, match: (r) => r === 'teacher/assign' },
    { id: 'teacher-manage', href: '#/teacher/manage', label: 'Сыныпты басқару', short: 'Сынып', icon: Users, match: (r) => r === 'teacher/manage' },
    { id: 'teacher-activity', href: '#/teacher/activity', label: 'Оқушы әрекеті', short: 'Әрекет', icon: Activity, match: (r) => r.startsWith('teacher/activity') },
    { id: 'messages', href: '#/messages', label: 'Хабарламалар', short: 'Хабар', icon: MessageCircleHeart, match: (r) => r === 'messages' },
    { id: 'settings', href: '#/settings', label: 'Баптау', short: 'Баптау', icon: Cog, match: (r) => r.startsWith('settings') },
  ],
  parent: [
    { id: 'parent', href: '#/parent', label: 'Басты бет', short: 'Басты', icon: Home, match: (r) => r === 'parent' },
    { id: 'parent-tips', href: '#/parent/tips', label: 'Баламның үлгерімі', short: 'Үлгерім', icon: BookOpen, match: (r) => r === 'parent/tips' },
    { id: 'parent-journal', href: '#/parent/journal', label: 'Баға журналы', short: 'Журнал', icon: Award, match: (r) => r === 'parent/journal' },
    { id: 'parent-activity', href: '#/parent/activity', label: 'Оқушы әрекеті', short: 'Әрекет', icon: Activity, match: (r) => r.startsWith('parent/activity') },
    { id: 'messages', href: '#/messages', label: 'Хабарламалар', short: 'Хабар', icon: MessageCircleHeart, match: (r) => r === 'messages' },
    { id: 'settings', href: '#/settings', label: 'Баптау', short: 'Баптау', icon: Cog, match: (r) => r.startsWith('settings') },
  ],
  admin: [
    { id: 'admin', href: '#/admin', label: 'Басты бет', short: 'Басты', icon: Home, match: (r) => r === 'admin' },
    { id: 'admin-users', href: '#/admin/users', label: 'Пайдаланушылар', short: 'Қолданушы', icon: Users, match: (r) => r === 'admin/users' || r === 'admin/school' },
    { id: 'admin-classes', href: '#/admin/classes', label: 'Сыныптар', short: 'Сыныптар', icon: School, match: (r) => r === 'admin/classes' },
    { id: 'admin-journal', href: '#/admin/journal', label: 'Баға журналы', short: 'Журнал', icon: Award, match: (r) => r === 'admin/journal' },
    { id: 'admin-activity', href: '#/admin/activity', label: 'Оқушы әрекеті', short: 'Әрекет', icon: Activity, match: (r) => r.startsWith('admin/activity') },
    { id: 'admin-announcements', href: '#/admin/announcements', label: 'Хабарламалар', short: 'Хабар', icon: Bell, match: (r) => r === 'admin/announcements' },
    { id: 'settings', href: '#/settings', label: 'Баптау', short: 'Баптау', icon: Cog, match: (r) => r.startsWith('settings') },
  ],
}
const ROLE_ALLOWED_PAGES = {
  teacher: new Set(['teacher', 'lessons', 'inf', 'messages', 'settings', 'ui-kit', 'join']),
  parent: new Set(['parent', 'messages', 'settings', 'ui-kit']),
  admin: new Set(['admin', 'lessons', 'settings', 'ui-kit', 'join']),
}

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

function Entry() {
  const [view, setView] = useState({ v: 'landing' })
  useEffect(() => { window.scrollTo({ top: 0 }) }, [view.v])
  useEffect(() => { const t = setTimeout(() => Object.values(entry).forEach(f => f().catch(() => {})), 2500); return () => clearTimeout(t) }, [])
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.3 } }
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
      const off = navigator.onLine === false
      const net = /жүктелмеді|dynamically imported|Failed to fetch|Importing a module|dynamic import|Element type is invalid/i.test(String(this.state.err?.message || this.state.err))
      const [icon, title, text] = off
        ? ['📡', 'Бұл бет офлайнда әлі сақталмаған', 'Интернетке қосылғанда ашылады. Бұрын ашылған сабақтар интернетсіз де жұмыс істейді.']
        : net ? ['📡', 'Бұл бет жүктелмеді', 'Интернет байланысы әлсіз немесе жоқ сияқты. Байланыс қалпына келгенде «Қайта көру» батырмасын бас.']
          : ['🛠️', 'Бұл бет ашылмады', 'Қайта жүктеп көр. Мәселе қайталанса, бетті жаңарт.']
      return <div className="card mt-6"><ErrorState icon={icon} title={title} text={text} onRetry={() => location.reload()} /></div>
    }
    return this.props.children
  }
}

function PageSkeleton() {
  return (
    <div className="grid gap-4 pt-2" aria-busy="true" aria-label="Жүктелуде">
      <div className="flex items-center gap-3"><Skeleton w={52} h={52} round /><div className="flex-1 grid gap-2"><Skeleton w="45%" h={24} /><Skeleton w="30%" h={14} /></div></div>
      <div className="grid sm:grid-cols-3 gap-4"><Skeleton h={132} /><Skeleton h={132} /><Skeleton h={132} /></div>
      <Skeleton h={240} />
    </div>
  )
}

export default function App() {
  const { s, set } = useApp()
  const route = useHashRoute()
  const [intro, setIntro] = useState(introMode)
  const [more, setMore] = useState(false)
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
  const [returnCtx, setReturnCtx] = useState(() => getReturnContext())
  useEffect(() => {
    const sync = () => setReturnCtx(getReturnContext())
    addEventListener('ayala:return-ctx', sync)
    addEventListener('hashchange', sync)
    return () => { removeEventListener('ayala:return-ctx', sync); removeEventListener('hashchange', sync) }
  }, [])
  // Android артқа батырмасы: байланысты құрал/ойын/зертханадан шыққанда дәл сол сабақ пен кезеңге қайтарады
  useEffect(() => {
    const onBack = () => {
      const ctx = getReturnContext()
      if (ctx && !location.hash.startsWith('#/lessons/')) {
        returnToLesson()
      } else if (window.history.length > 1) {
        window.history.back()
      }
    }
    const capApp = window.Capacitor?.Plugins?.App
    const handle = capApp?.addListener ? capApp.addListener('backButton', onBack) : null
    document.addEventListener('backbutton', onBack)
    return () => {
      document.removeEventListener('backbutton', onBack)
      Promise.resolve(handle).then(h => h?.remove?.()).catch(() => {})
    }
  }, [])
  const [site, setSite] = useState({ announce: null, hidden: [] }), [annClosed, setAnnClosed] = useState(false)
  useEffect(() => { api('/api/site').then(r => setSite({ announce: r.announce || null, hidden: r.hidden || [] })).catch(() => {}) }, [])
  useEffect(() => {
    const o = () => setPrefs(true)
    const f = () => setFb(true)
    const r = () => setIntro('full')
    addEventListener('sezim:open-prefs', o)
    addEventListener('sezim:open-feedback', f)
    addEventListener('sezim:replay-intro', r)
    return () => {
      removeEventListener('sezim:open-prefs', o)
      removeEventListener('sezim:open-feedback', f)
      removeEventListener('sezim:replay-intro', r)
    }
  }, [])
  useEffect(() => { if (p.account && !p.demo) pushState(s) }, [s])
  useEffect(() => { setRobotTheme({ gender: p.gender, age: p.role === 'student' ? p.age : (p.childAge || 'adult') }) }, [p.gender, p.age, p.role, p.childAge])

  useEffect(() => {
    if (!p.onboarded) return
    const c = navigator.connection
    if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))) return
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200))
    const t = setTimeout(() => idle(() => Object.values(load).forEach((f, i) => setTimeout(() => f().catch(() => {}), i * 250))), 6000)
    return () => clearTimeout(t)
  }, [p.onboarded])

  useEffect(() => {
    if (!p.onboarded) return
    try {
      const savedNext = sessionStorage.getItem('ayala_next_route')
      if (savedNext) {
        sessionStorage.removeItem('ayala_next_route')
        if (savedNext !== location.hash) { location.hash = savedNext; return }
      }
    } catch { /* */ }
    if (['parent', 'teacher', 'admin'].includes(p.role)) return
    try { if (sessionStorage.getItem('sezim_gate')) return; sessionStorage.setItem('sezim_gate', '1') } catch { return }
    const r = location.hash.replace(/^#\/?/, '')
    if (!r || r === 'home') location.hash = '/mood'
  }, [p.onboarded, p.role])

  const pendingJoin = location.hash.match(/join=([A-Z0-9]{6})/i)?.[1]
  if (pendingJoin) { try { sessionStorage.setItem('sezim_join', pendingJoin.toUpperCase()) } catch { /* */ } }
  // Тікелей сілтемені (сабақ, QR қосылу) кіргенге дейін сақтау
  if (!p.onboarded && route && !['home', 'landing', 'auth', 'demo', 'admin', 'settings/data'].includes(route)) {
    try { sessionStorage.setItem('ayala_next_route', location.hash) } catch { /* */ }
  }

  if (intro && route !== 'settings/data' && !route.startsWith('owner')) {
    return <IntroFilm mode={intro} onDone={() => setIntro(null)} />
  }
  if (!p.onboarded && route.startsWith('owner') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    return <><Ambient /><main className="px-4 sm:px-7 lg:px-10 py-6 pt-[max(env(safe-area-inset-top),20px)] max-w-[1400px] mx-auto"><Suspense fallback={<PageSkeleton />}><L.owner /></Suspense></main><Toasts /></>
  }
  if (!p.onboarded && route === 'settings/data' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    return <><Ambient /><main className="px-4 sm:px-7 lg:px-10 py-6 pt-[max(env(safe-area-inset-top),20px)] max-w-[1400px] mx-auto"><Suspense fallback={<PageSkeleton />}><L.settings sub="data" /></Suspense></main><Toasts /></>
  }
  if (!p.onboarded && route.split('/')[0] === 'admin') {
    return <><Ambient /><main className="px-4 sm:px-7 lg:px-10 py-6 pt-[max(env(safe-area-inset-top),20px)] max-w-[1400px] mx-auto"><Suspense fallback={<PageSkeleton />}><L.admin /></Suspense></main><Toasts /></>
  }
  if (!p.onboarded) return <><Ambient /><CursorLight /><Entry /><StageCanvas /><Toasts /></>
  if (route === 'landing') return <><Ambient /><CursorLight /><Suspense fallback={<EntryWait />}><Landing preview /></Suspense><StageCanvas /><Toasts /></>
  if (route === 'auth') return <><Ambient /><Suspense fallback={<EntryWait />}><Auth initialMode="signin" onHome={() => { location.hash = '/landing' }} onRegistered={() => { location.hash = '/home' }} onDemo={() => { location.hash = '/demo' }} /></Suspense><StageCanvas /><Toasts /></>
  if (route === 'demo') return <><Ambient /><Suspense fallback={<EntryWait />}><DemoMode onHome={() => { location.hash = '/landing' }} /></Suspense><StageCanvas /><Toasts /></>

  const role = p.role || 'student'
  const studentPages = !['parent', 'teacher', 'admin'].includes(role)
  const roleNav = ROLE_MENU[role] || null
  const allowedSet = ROLE_ALLOWED_PAGES[role] || null
  const items = NAV.filter(n => (!n.roles || n.roles.includes(role)) && (!n.demoOnly || p.demo))
  const visible = (studentPages ? items : items.filter(n => allowedSet?.has(n.id))).filter(n => !(site.hidden || []).includes(n.id))
  const [page, ...rest] = route.split('/')
  const defaultPage = studentPages ? 'home' : role
  const current = page === 'join' ? 'join' : page === 'owner' ? 'owner' : (studentPages ? visible.some(n => n.id === page) : allowedSet?.has(page)) ? page : defaultPage
  const meta = NAV.find(n => n.id === current)
  const mainItems = visible.filter(n => n.group === 'main')
  const sideItems = meta?.group === 'more'
    ? (() => { const k = Math.max(0, mainItems.findIndex(n => n.id === 'diary') + 1); return [...mainItems.slice(0, k), meta, ...mainItems.slice(k)] })()
    : mainItems

  const Page = current === 'home' ? HomePage : L[current]
  const props = current === 'lessons' ? { sub: rest[0], mode: rest[1], session: rest[2] }
    : current === 'worlds' || current === 'mood' ? { sub: rest[0] }
    : current === 'chat' ? { bot: rest[0] }
      : current === 'skills' ? { sub: rest[0] }
        : current === 'games' ? { game: rest[0] }
          : current === 'home' ? { sub: rest[0] }
            : current === 'pet' ? { sub: rest[0] }
              : current === 'settings' ? { sub: rest[0] }
                : current === 'friends' ? { sub: rest[0] }
                  : current === 'diary' ? { sub: rest[0] }
                    : current === 'calm' ? { sub: rest[0] }
                      : current === 'learn' ? { sub: rest[0], id: rest[1] }
                        : current === 'inf' ? { sub: rest[0], id: rest[1] }
                          : current === 'achievements' ? { sub: rest[0] }
                            : current === 'parent' ? { sub: rest[0], param1: rest[1] }
                              : current === 'teacher' ? { sub: rest[0], param1: rest[1], param2: rest[2] }
                                : current === 'admin' ? { demoDefault: !!p.demo, sub: rest[0], param1: rest[1] } : {}

  const inLesson = current === 'lessons' && /^(?:g|rev-)\d+-/.test(rest[0] || '')
  const toggleVoice = () => set(x => ({ ...x, settings: { ...x.settings, voice: !x.settings.voice } }))
  const homeHref = studentPages ? '#/home' : `#/${role}`

  return (
    <div className={`app-root min-h-dvh ${inLesson ? '' : 'lg:pl-[265px]'}`}>
      <Ambient />
      <CursorLight />

      {/* ===== Бүйір панель (компьютер) ===== */}
      {!inLesson && desk && (
        <aside className="app-side hidden lg:flex fixed inset-y-0 left-0 w-[265px] z-30 flex-col px-3 pt-[28px] pb-5 overflow-y-auto no-scrollbar border-r border-[var(--border)]"
          style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.88), rgba(244,250,255,.82))', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' }}>
          <a href={homeHref} className="flex items-center gap-3.5 pl-4 mb-8 min-h-[56px]">
            <LogoMark size={56} />
            <div>
              <span className="font-display font-extrabold text-[26px] tracking-[-0.02em] text-[var(--ink)] block leading-none">Ayala AI</span>
              <span className="text-[11.5px] font-bold text-[var(--muted)] mt-1 block">{ROLE_KK[role] || 'Оқушы'} кеңістігі</span>
            </div>
          </a>
          <nav aria-label="Негізгі мәзір" className="flex flex-col gap-1">
            {roleNav
              ? roleNav.map(n => <NavLink key={n.id} n={n} href={n.href} active={n.match(route)} />)
              : sideItems.map(n => <NavLink key={n.id} n={n} href={'#/' + n.id} active={current === n.id} />)}
          </nav>
          <div className="mt-auto pt-4 flex flex-col gap-1.5">
            {studentPages && visible.some(n => n.group === 'more') && (
              <button type="button" onClick={() => { uiSound('open'); setMore(true) }}
                className="mx-1 flex items-center gap-3 min-h-[46px] rounded-[16px] px-4 py-2.5 text-[15px] font-bold text-[var(--ink-2)] hover:bg-white transition">
                <LayoutGrid size={20} strokeWidth={1.9} />Барлық бөлімдер
              </button>
            )}
            {p.demo && (
              <a href="#/ui-kit" onClick={() => uiSound('tap')}
                className={`mx-1 flex items-center gap-3 min-h-[44px] rounded-[16px] px-4 py-2 text-[14px] font-bold transition ${current === 'ui-kit' ? 'bg-[var(--primary-soft)] text-[var(--primary-soft-ink)]' : 'text-[var(--muted)] hover:bg-white hover:text-[var(--ink)]'}`}>
                <Palette size={18} strokeWidth={1.9} />Дизайн жүйесі
              </a>
            )}
            <button type="button" onClick={() => { uiSound('open'); setFb(true) }}
              className="mx-1 flex items-center gap-3 min-h-[44px] rounded-[16px] px-4 py-2 text-[14px] font-bold text-[var(--primary-soft-ink)] bg-[var(--primary-soft)]/70 hover:bg-[var(--primary-soft)] transition">
              <MessageSquareHeart size={18} strokeWidth={2} />Пікір қалдыру
            </button>
          </div>
        </aside>
      )}

      {!inLesson && returnCtx && (
        <div role="region" aria-label="Сабаққа оралу жолағы"
          className="fixed top-[calc(env(safe-area-inset-top,0px)+10px)] right-3 left-3 lg:left-[280px] z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#12242E]/95 text-white border border-sky-300/40 shadow-xl max-w-full">
            <button type="button" onClick={() => { uiSound('tap'); returnToLesson() }}
              className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-full bg-[#1B6FB8] hover:bg-[#145996] text-white font-extrabold text-[13px] whitespace-nowrap">
              ← Сабаққа оралу
            </button>
            <span className="text-[12.5px] font-bold truncate max-w-[240px] sm:max-w-[360px]">
              {returnCtx.title}{returnCtx.stageLabel ? ` · ${returnCtx.stageLabel}` : ''}
            </span>
            <button type="button" onClick={() => clearReturnContext()} aria-label="Сабаққа оралу жолағын жабу"
              className="min-w-[34px] min-h-[34px] grid place-items-center rounded-full hover:bg-white/15">
              <X size={15} />
            </button>
          </div>
        </div>
      )}
      {!inLesson && <Header studentPages={studentPages} homeHref={homeHref} onVoice={toggleVoice} onFeedback={() => setFb(true)} />}
      <StageCanvas on={!NO3D.has(current)} />
      <PrefsPanel open={prefs} onClose={() => setPrefs(false)} />
      <FeedbackModal open={fb} onClose={() => setFb(false)} />
      <CaptionBar /><ReadAloud /><NetStatus />

      <main className="app-main px-4 sm:px-7 lg:pl-[30px] lg:pr-[28px] pb-[calc(104px+env(safe-area-inset-bottom))] lg:pb-14 pt-2 max-w-[1440px] lg:max-w-none mx-auto">
        {p.demo && !inLesson && (
          <div className="mb-3 rounded-2xl bg-sky-50/95 border border-sky-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-sky-950" role="status">
            <span>🧪 <b>ДЕМО РЕЖИМ · ҮЛГІ ДЕРЕКТЕР</b> — нақты аккаунттарға, журналға, WhatsApp-қа және AI бюджетіне әсер етпейді.</span>
            <button type="button" onClick={() => openDemoTour()} className="px-3 py-1 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs">
              5 мин сценарийді ашу
            </button>
          </div>
        )}
        {site.announce && !annClosed && (
          <div className={'site-ann t-' + site.announce.tone + ' mb-3'} role="status">
            <Megaphone size={18} className="shrink-0" />
            {site.announce.link ? <a href={site.announce.link} className="flex-1">{site.announce.text}</a> : <span className="flex-1">{site.announce.text}</span>}
            <button type="button" onClick={() => setAnnClosed(true)} aria-label="Жабу" className="shrink-0 min-w-[36px] min-h-[36px] grid place-items-center"><X size={16} /></button>
          </div>
        )}
        <Boundary resetKey={route}>
          <Suspense fallback={<PageSkeleton />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={route} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
                <Page {...props} />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </Boundary>
      </main>

      {/* ===== Төменгі мәзір (телефон, планшет) — рөлге сай, 44px+ батырмалар ===== */}
      {!inLesson && !desk && (
        <nav className="app-tabs lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),10px)] pointer-events-none" aria-label="Мобильді мәзір">
          <div className="pointer-events-auto rounded-[24px] bg-[#FFFFFF]/96 border-[1.5px] border-[var(--border-strong)] flex items-stretch p-1 max-w-[520px] mx-auto"
            style={{ boxShadow: '0 14px 36px -12px rgba(18, 52, 80, .32)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' }}>
            {roleNav
              ? roleNav.slice(0, 4).map(n => <MobileLink key={n.id} n={n} href={n.href} active={n.match(route)} />)
              : visible.filter(n => MOBILE_STUDENT.includes(n.id)).map(n => <MobileLink key={n.id} n={n} href={'#/' + n.id} active={current === n.id} />)}
            <button type="button" onClick={() => { uiSound('open'); haptic(8); setMore(true) }}
              className="flex-1 min-h-[52px] flex flex-col items-center justify-center gap-0.5 py-1 rounded-[18px] text-[var(--ink-2)] active:scale-95 transition" aria-label="Барлық бөлімдер">
              <span className="w-10 h-7 grid place-items-center"><LayoutGrid size={21} /></span>
              <span className="text-[11px] font-bold">Тағы</span>
            </button>
          </div>
        </nav>
      )}

      <Modal open={more} onClose={() => setMore(false)} title={studentPages ? 'Барлық бөлімдер' : `${ROLE_KK[role]} мәзірі`}>
        {roleNav ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4">
            {roleNav.map(n => (
              <a key={n.id} href={n.href} onClick={() => setMore(false)}
                className={`min-h-[76px] rounded-[18px] p-3 flex flex-col items-center justify-center gap-1.5 text-center border transition ${n.match(route) ? 'text-[var(--primary-soft-ink)] bg-[var(--primary-soft)] border-[var(--border-strong)]' : 'bg-[var(--surface-raised)] border-[var(--border)] text-[var(--ink)]'}`}>
                <n.icon size={22} strokeWidth={2} /><span className="text-xs font-bold leading-tight">{n.label}</span>
              </a>
            ))}
            {p.demo && (
              <a href="#/ui-kit" onClick={() => setMore(false)}
                className="min-h-[76px] rounded-[18px] p-3 flex flex-col items-center justify-center gap-1.5 text-center border bg-[var(--surface-raised)] border-[var(--border)] text-[var(--ink)]">
                <Palette size={22} strokeWidth={2} /><span className="text-xs font-bold leading-tight">Дизайн жүйесі</span>
              </a>
            )}
          </div>
        ) : (
          Object.entries(GROUPS).map(([g, label]) => {
            const list = visible.filter(n => n.group === g)
            if (!list.length) return null
            return (
              <div key={g} className="mb-4">
                {label && <div className="eyebrow mb-2">{label}</div>}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {list.map((n) => (
                    <a key={n.id} href={'#/' + n.id} onClick={() => setMore(false)}
                      className={`min-h-[72px] rounded-[18px] p-2.5 flex flex-col items-center justify-center gap-1.5 text-center border transition active:scale-95 ${current === n.id ? 'text-[var(--primary-soft-ink)] bg-[var(--primary-soft)] border-[var(--border-strong)]' : 'bg-[var(--surface-raised)] border-[var(--border)] text-[var(--ink)]'}`}>
                      <n.icon size={22} strokeWidth={2} /><span className="text-[11.5px] font-bold leading-tight">{n.short}</span>
                    </a>
                  ))}
                </div>
              </div>
            )
          })
        )}
        <div className="grid sm:grid-cols-2 gap-2 mb-3">
          <button type="button" onClick={() => { setMore(false); dispatchEvent(new Event('sezim:open-prefs')) }}
            className="btn btn-primary w-full"><Accessibility size={19} />Дизайн және қолжетімділік</button>
          <button type="button" onClick={() => { setMore(false); setFb(true) }}
            className="btn btn-soft w-full"><MessageSquareHeart size={19} />Пікір қалдыру</button>
        </div>
        <ProfileMini />
      </Modal>

      {!route.startsWith('chat/') && <VoiceCommander route={route} inLesson={inLesson} />}
      <DemoShowcaseDrawer />
      <Celebration />
      <Toasts />
    </div>
  )
}

function Header({ studentPages, homeHref, onVoice, onFeedback }) {
  const { s, set } = useApp()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [menu, setMenu] = useState(null)
  const unreadMsgs = useUnread()
  useMotionValueEvent(scrollY, 'change', v => setScrolled(v > 8))
  useEffect(() => {
    if (!menu) return
    const f = (e) => { if (!e.target.closest?.('[data-menu]')) setMenu(null) }
    const k = (e) => { if (e.key === 'Escape') setMenu(null) }
    addEventListener('pointerdown', f)
    addEventListener('keydown', k)
    return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k) }
  }, [menu])

  const lvl = levelFromXp(s.xp)
  const cur = s.xp - xpForLevel(lvl), need = xpForLevel(lvl + 1) - xpForLevel(lvl)
  const today = new Date().toISOString().slice(0, 10)
  const tasksDone = s.challenges.date === today ? s.challenges.done.length : 0
  const unseen = (s.alerts || []).filter(a => !a.seen).length
  const notes = [
    studentPages && tasksDone < 3 && { icon: '🎯', t: `Бүгінгі EQ тапсырмалар: ${tasksDone}/3`, sub: 'Аяқтау үшін өту', href: '#/home/tasks' },
    studentPages && s.pet.hunger < 40 && { icon: '🔋', t: `${s.pet.name} қарны ашты`, sub: 'Питомец бөлмесіне өту', href: '#/pet' },
    unseen > 0 && s.profile.role !== 'student' && { icon: '🛡️', t: `${unseen} жаңа қауіпсіздік хабарламасы`, sub: 'Қауіпсіздік бөлімін ашу', href: s.profile.role === 'admin' ? '#/admin' : '#/parent/alerts' },
    studentPages && { icon: '📚', t: '8-сынып · for циклі сабағы дайын', sub: '45 мин ҚМЖ · жалғастыру', href: '#/lessons/g8-for' },
    studentPages && { icon: '🔥', t: `${s.streak} күн қатарынан белсендісің!`, sub: 'Жетістіктерді көру', href: '#/achievements' },
  ].filter(Boolean)
  const p = s.profile
  const logout = () => {
    if (!confirm(p.account ? 'Шығасың ба? Прогресің аккаунтыңда сақталады.' : 'Шығасың ба?')) return
    if (p.account && !p.demo) saveSnapshot(p.account, s)
    set(initialState()); location.hash = '/'
  }
  return (
    <header className="app-head sticky top-0 z-40 px-4 sm:px-7 lg:pl-[30px] lg:pr-[32px] pt-[max(env(safe-area-inset-top),10px)] lg:pt-[18px] pb-2 transition-[background,box-shadow] duration-300"
      style={scrolled ? { background: 'rgba(244, 250, 255, .92)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', boxShadow: '0 8px 26px -18px rgba(18, 52, 80, .42)', borderBottom: '1px solid var(--border)' } : undefined}>
      <div className="flex items-center gap-2.5 max-w-[1440px] lg:max-w-none mx-auto min-h-[56px] lg:min-h-[70px]">
        <a href={homeHref} className="lg:hidden flex items-center gap-2 min-h-[44px] min-w-[44px]">
          <LogoMark size={40} />
          <span className="font-display font-black text-[19px] text-[var(--ink)] hidden min-[370px]:inline">Ayala AI</span>
        </a>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-3 lg:gap-5">
          <DemoBar />
          <button type="button" onClick={() => { uiSound('open'); dispatchEvent(new Event('sezim:open-prefs')) }}
            className="hidden sm:grid w-[44px] h-[44px] lg:w-11 lg:h-11 rounded-full place-items-center hover:bg-white transition"
            aria-label="Дизайн және арнайы мүмкіндіктер" title="Дизайн және арнайы мүмкіндіктер">
            <Accessibility size={24} strokeWidth={1.9} className="text-[var(--ink)]" />
          </button>
          <a href="#/messages" onClick={() => uiSound('tap')}
            className="relative hidden sm:grid w-[44px] h-[44px] lg:w-11 lg:h-11 rounded-full place-items-center hover:bg-white transition"
            aria-label={unreadMsgs ? `Хабарлар: ${unreadMsgs} жаңа` : 'Хабарлар'} title="Хабарлар">
            <MessageCircleHeart size={24} strokeWidth={1.9} className="text-[var(--ink)]" />
            {unreadMsgs > 0 && <span className="absolute top-[4px] right-[2px] min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--danger)] text-white text-[11px] font-black grid place-items-center ring-2 ring-white">{unreadMsgs}</span>}
          </a>
          {/* Серверлік хабарламалар қоңыраушасы (10-кезең) */}
          <NotificationBellCenter />
          <span className="hidden sm:block w-px h-8 bg-[var(--border)]" />
          {/* Профиль */}
          <div className="relative" data-menu>
            <button type="button" onClick={() => { uiSound('open'); setMenu(menu === 'me' ? null : 'me') }}
              aria-expanded={menu === 'me'} aria-haspopup="menu"
              className="flex items-center gap-2.5 min-h-[44px] rounded-full pr-1.5 hover:bg-white/80 transition" aria-label="Профиль мәзірі">
              <span className="lg:hidden"><Avatar boy={s.profile.gender === 'boy'} name={s.profile.name} size={44} /></span>
              <span className="hidden lg:block"><Avatar boy={s.profile.gender === 'boy'} name={s.profile.name} size={56} /></span>
              <span className="hidden sm:block font-bold text-[15.5px] lg:text-[18px] text-[var(--ink)] max-w-[140px] truncate">{s.profile.name || 'Қонақ'}</span>
              <ChevronDown size={20} className={`hidden sm:block text-[var(--ink-2)] transition-transform ${menu === 'me' ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>{menu === 'me' && (
              <motion.div role="menu"
                initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
                className="fixed sm:absolute right-3 sm:right-0 top-[calc(max(env(safe-area-inset-top),10px)+66px)] sm:top-auto sm:mt-2 w-[min(296px,calc(100vw-24px))] rounded-[22px] bg-[#FFFFFF] border-[1.5px] border-[var(--border-strong)] p-4 z-[80]"
                style={{ boxShadow: '0 22px 54px -14px rgba(14, 42, 68, .38)' }}>
                <div className="flex items-center gap-3">
                  <Avatar boy={s.profile.gender === 'boy'} name={s.profile.name} size={46} />
                  <div className="min-w-0">
                    <div className="font-black truncate text-[var(--ink)]">{s.profile.name || 'Қонақ'}</div>
                    <div className="text-xs muted font-semibold">{ROLE_KK[s.profile.role] || 'Оқушы'}{s.profile.demo ? ' · демо' : ''}</div>
                  </div>
                </div>
                {studentPages && (
                  <>
                    <div className="mt-4 flex justify-between text-sm font-bold"><span>{lvl}-деңгей</span><span className="muted num">{cur} / {need} XP</span></div>
                    <Progress value={cur} max={need} className="mt-1.5" />
                    <div className="grid grid-cols-2 gap-2 mt-3 text-sm font-bold">
                      <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] px-3 py-2 flex items-center gap-2"><Flame size={16} className="text-orange-500" /><CountUp value={s.streak} /> күн</div>
                      <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] px-3 py-2 flex items-center gap-2"><Coins size={16} className="text-amber-500" />{s.profile.demo ? '∞' : <CountUp value={s.coins} />}</div>
                    </div>
                  </>
                )}
                <div className="divider my-3" />
                <button type="button" onClick={() => { uiSound('toggle'); onVoice() }} className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-[var(--surface-subtle)] transition text-sm font-bold text-[var(--ink)]">{s.settings.voice ? <Volume2 size={18} /> : <VolumeX size={18} />}{s.settings.voice ? 'Дауыс қосулы' : 'Дауыс өшірулі'}</button>
                <button type="button" onClick={() => { setMenu(null); onFeedback?.() }} className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-[var(--surface-subtle)] transition text-sm font-bold text-[var(--ink)]"><MessageSquareHeart size={18} />Пікір қалдыру</button>
                <a href="#/settings" onClick={() => setMenu(null)} className="min-h-[44px] flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-[var(--surface-subtle)] transition text-sm font-bold text-[var(--ink)]"><Cog size={18} />Баптау</a>
                <button type="button" onClick={logout} className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-[var(--danger-soft)] transition text-sm font-bold text-[var(--danger)]"><LogOut size={18} />Шығу</button>
              </motion.div>
            )}</AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  )
}

function NavLink({ n, href, active, small }) {
  return (
    <a href={href} onClick={() => uiSound('tap')} aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center gap-3.5 rounded-[16px] transition-colors ${small ? 'px-3.5 py-2.5 text-[15px]' : 'pl-4 pr-3 min-h-[52px] text-[16.5px]'} ${active ? 'text-[var(--primary-soft-ink)] font-extrabold' : 'text-[var(--ink)] font-semibold hover:bg-white/80'}`}>
      {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-[16px] pointer-events-none bg-[var(--primary-soft)] border border-[var(--border-strong)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
      <span className="relative shrink-0"><n.icon size={small ? 19 : 22} strokeWidth={2} /></span>
      <span className="relative truncate">{n.label}</span>
    </a>
  )
}

function MobileLink({ n, href, active }) {
  return (
    <a href={href} onClick={() => { uiSound('tap'); haptic(6) }} aria-current={active ? 'page' : undefined}
      className="relative flex-1 min-h-[52px] flex flex-col items-center justify-center gap-0.5 py-1 rounded-[18px] active:scale-95 transition">
      <span className="relative w-12 h-7 grid place-items-center">
        {active && <motion.span layoutId="mob-pill" className="absolute inset-0 rounded-full pointer-events-none bg-[var(--primary-soft)]" transition={{ type: 'spring', stiffness: 460, damping: 32 }} />}
        <n.icon size={21} strokeWidth={2} className={`relative ${active ? 'text-[var(--primary)]' : 'text-[var(--ink-2)]'}`} />
      </span>
      <span className={`text-[11px] font-bold leading-none ${active ? 'text-[var(--primary-soft-ink)]' : 'text-[var(--muted)]'}`}>{n.short}</span>
    </a>
  )
}

function ProfileMini() {
  const { s } = useApp()
  const lvl = levelFromXp(s.xp)
  return (
    <a href="#/settings" className="flex items-center gap-3 p-3 rounded-[18px] bg-[var(--surface-raised)] hover:bg-[var(--surface-subtle)] transition border border-[var(--border)]">
      <Ring value={s.xp - xpForLevel(lvl)} max={xpForLevel(lvl + 1) - xpForLevel(lvl)} size={46} stroke={3.5}>
        <span className="w-[34px] h-[34px] rounded-full grad-bg-3 grid place-items-center text-white font-black text-sm">{(s.profile.name || '?')[0].toUpperCase()}</span>
      </Ring>
      <div className="leading-tight min-w-0">
        <div className="font-bold truncate text-[var(--ink)]">{s.profile.name || 'Қонақ'}</div>
        <div className="text-xs muted truncate">{ROLE_KK[s.profile.role] || 'Оқушы'} · {AGE_KK[s.profile.age] || ''}{s.profile.demo ? ' · демо' : ''}</div>
      </div>
    </a>
  )
}
