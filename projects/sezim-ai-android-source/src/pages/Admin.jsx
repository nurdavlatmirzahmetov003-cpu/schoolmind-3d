// Админ панелі (жалғыз админ): кіру блогы, демо нұсқасы, шолу, хабарламалар (оқушы/ата-ана/мұғалім),
// пікірлер (1–5 жұлдыз), ақаулар, қауіпсіздік ескертулері және сайтты басқару (хабарландыру, бөлімдерді жасыру).
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ShieldCheck, Star, Bug, MessageSquare, Users, RefreshCw, Check, Eye, Trash2, Lock, Database, LogOut, LogIn, LayoutDashboard, Mail, ShieldAlert, Settings2, PlayCircle, Megaphone, Save, X, Home, Building2, Filter, Award, Activity, School, Bell } from 'lucide-react'
import { API_BASE, getToken, setToken } from '../lib/api'
import { useApp } from '../lib/store'
import { uiSound, chime } from '../lib/fx'
import RoleGradeJournal from '../components/RoleGradeJournal'
import RoleActivityView from '../components/RoleActivityView'
import AdminSchoolManager from '../components/AdminSchoolManager'
import { RoleDashboardHero, FeatureEntryCard, PageBackBar } from '../components/AyalaDashboardKit'

const AKEY = 'sezim_admin_token'
export const aTok = () => { try { return sessionStorage.getItem(AKEY) || getToken() || '' } catch { return '' } }
export const setATok = (t) => { try { t ? sessionStorage.setItem(AKEY, t) : sessionStorage.removeItem(AKEY) } catch { /* жоқ */ } }
export async function adminLogin(login, password) {
  const r = await fetch(API_BASE + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, password }) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status })
  setATok(j.token); return true
}
async function aapi(path, body) {
  const r = await fetch(API_BASE + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(aTok() ? { Authorization: 'Bearer ' + aTok() } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status })
  return j
}

const ROLE = { student: 'оқушы', parent: 'ата-ана', teacher: 'мұғалім', admin: 'әкімші' }
const ST_KK = { new: 'Жаңа', seen: 'Көрілді', done: 'Шешілді' }
const SECTIONS = [['mood', 'Көңіл күй жолы'], ['awards', 'Марапаттау'], ['scan', 'Эмоция сканері'], ['chat', 'ЖИ көмекшілер'], ['skills', 'EQ дағдылары'], ['games', 'EQ ойындар'], ['pet', 'Питомецім'], ['friends', 'Бірге'], ['diary', 'Күнделік'], ['learn', 'Ақылды оқу'], ['unity', '3D ойын'], ['calm', 'Тыныштық аймағы'], ['achievements', 'Жетістіктер'], ['messages', 'Хабарлар']]
const fmt = (iso) => new Date(iso).toLocaleString('kk-KZ', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const ago = (m) => new Date(Date.now() - m * 60000).toISOString()

// Демо деректер (кірусіз көрсету үшін)
const DEMO = {
  users: [
    { id: 'u1', name: 'Айгерім С.', email: 'aigerim@example.com', role: 'student', gender: 'girl', age: 'teen', createdAt: ago(60 * 24 * 6), lastLogin: ago(35), xp: 840, streak: 5 },
    { id: 'u2', name: 'Ерлан Б.', email: 'erlan@example.com', role: 'student', gender: 'boy', age: 'teen', createdAt: ago(60 * 24 * 4), lastLogin: ago(60 * 5), xp: 410, streak: 2 },
    { id: 'u3', name: 'Гүлмира Қ.', email: 'gulmira@example.com', role: 'parent', gender: '', age: '', createdAt: ago(60 * 24 * 3), lastLogin: ago(60 * 20), xp: 0, streak: 0 },
    { id: 'u4', name: 'Айгүл Серікқызы', email: 'aigul@example.com', role: 'teacher', gender: '', age: '', createdAt: ago(60 * 24 * 2), lastLogin: ago(90), xp: 0, streak: 0 },
  ],
  feedback: [
    { id: 'd1', kind: 'message', rating: 0, text: 'Сәлеметсіз бе! Ұлымның сыныбына бұл сайтты қалай қосамыз? Мұғалімге код беру керек пе?', name: 'Гүлмира', role: 'parent', contact: 'gulmira@mail.kz', at: ago(25), status: 'new' },
    { id: 'd2', kind: 'review', rating: 5, text: 'EQ дағдылары бөлімі өте пайдалы, Ойды қайта құру маған көп көмектесті!', name: 'Айару', role: 'student', page: '#/skills', at: ago(70), status: 'new' },
    { id: 'd3', kind: 'bug', rating: 3, text: 'Телефонда Unity ойыны баяу ашылады, кейде қатып қалады.', name: 'Нұрали', role: 'student', page: '#/unity', at: ago(140), status: 'seen' },
    { id: 'd4', kind: 'review', rating: 4, text: 'Түнгі режим мен палитралар керемет. Тағы ойын қосыңыздар.', name: 'Әли', role: 'student', at: ago(300), status: 'new' },
    { id: 'd5', kind: 'message', rating: 0, text: 'Сыныппен Сынып пульсі арқылы жұмыс істеп жатырмыз. Апталық есепті PDF етіп жүктеуге бола ма?', name: 'Гүлназ Серікқызы', role: 'teacher', at: ago(420), status: 'seen' },
    { id: 'd6', kind: 'review', rating: 5, text: 'Роботпен сөйлесу ұнады, дауысы әдемі.', name: 'Дана', role: 'student', at: ago(900), status: 'done' },
    { id: 'd7', kind: 'review', rating: 4, text: 'Жақсы, бірақ кейде жүктелуі баяу.', name: 'Қонақ', role: '', at: ago(1500), status: 'done' },
  ],
  alerts: [
    { id: 'a1', level: 'high', category: 'help_request', student: 'Оқушы (аты жасырын)', excerpt: 'маған көмек керек, өзімді жаман сезінемін…', bot: 'heart', date: ago(50), seen: false },
    { id: 'a2', level: 'medium', category: 'bullying', student: 'Оқушы (аты жасырын)', excerpt: 'сыныптастарым мені мазақтайды', bot: 'scanner', date: ago(600), seen: true },
  ],
  stats: { users: 128, students: 96, db: 'postgres' },
}
const statsOf = (fb, extra) => { const rated = fb.filter(f => f.rating); const avg = rated.length ? rated.reduce((s, f) => s + f.rating, 0) / rated.length : 0; return { ...extra, total: fb.length, avg: Math.round(avg * 10) / 10, dist: [1, 2, 3, 4, 5].map(n => rated.filter(f => f.rating === n).length), bugs: fb.filter(f => f.kind === 'bug' && f.status !== 'done').length, messages: fb.filter(f => f.kind === 'message' && f.status === 'new').length } }

function Stars({ n, size = 15 }) { return <span className="ad-r">{[1, 2, 3, 4, 5].map(k => <Star key={k} size={size} fill={k <= n ? '#FFC83A' : 'none'} color={k <= n ? '#F5A524' : '#C2D3DE'} />)}</span> }

function Item({ x, act, demo }) {
  return (
    <motion.article className={`ad-item ${x.kind} ${x.status}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <header>
        <span className={`ad-kind ${x.kind}`}>{x.kind === 'bug' ? <><Bug size={14} />Ақау</> : x.kind === 'message' ? <><Mail size={14} />Хабарлама</> : <><Star size={14} />Пікір</>}</span>
        {x.rating > 0 && <Stars n={x.rating} />}
        <span className={`ad-st ${x.status}`}>{ST_KK[x.status]}</span>
        <time>{fmt(x.at)}</time>
      </header>
      {x.text && <p>{x.text}</p>}
      <footer>
        <span><b>{x.name}</b>{x.role ? ` · ${ROLE[x.role] || x.role}` : ''}{x.contact ? ` · ${x.contact}` : ''}{x.page ? ` · ${x.page}` : ''}</span>
        <div>
          {x.status === 'new' && <button onClick={() => act(x.id, 'seen')}><Eye size={15} />Көрдім</button>}
          {x.status !== 'done' && <button onClick={() => act(x.id, 'done')}><Check size={15} />Шешілді</button>}
          <button className="del" onClick={() => (demo || confirm('Өшіру керек пе?')) && act(x.id, null, true)} aria-label="Өшіру"><Trash2 size={15} /></button>
        </div>
      </footer>
    </motion.article>
  )
}

export default function Admin({ demoDefault = false, sub = '', param1 = '' } = {}) {
  const { s } = useApp()
  const signedAdmin = !s.profile?.demo && s.profile?.role === 'admin' && !!getToken()
  const [authed, setAuthed] = useState(() => !!(sessionStorage.getItem(AKEY) || signedAdmin))
  const [demo, setDemo] = useState(() => !(sessionStorage.getItem(AKEY) || signedAdmin) && !!demoDefault)
  const [scope, setScope] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [login, setLogin] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState(() => sub || 'dashboard')
  const [fb, setFb] = useState(() => (!aTok() && demoDefault) ? DEMO.feedback : [])
  const [alerts, setAlerts] = useState(() => (!aTok() && demoDefault) ? DEMO.alerts : [])
  const [users, setUsers] = useState(() => (!aTok() && demoDefault) ? DEMO.users : [])
  const [q, setQ] = useState('')
  const [base, setBase] = useState(() => (!aTok() && demoDefault) ? DEMO.stats : {})
  const [site, setSite] = useState({ announce: null, hidden: [] })
  const [ann, setAnn] = useState({ text: '', tone: 'info', link: '' })
  const [saved, setSaved] = useState(false)

  useEffect(() => { setTab(sub || 'dashboard') }, [sub])

  const load = async () => {
    setBusy(true)
    try {
      const [f, a, sc, us] = await Promise.all([aapi('/api/admin/feedback'), aapi('/api/admin/alerts'), aapi('/api/site'), aapi('/api/admin/users')])
      setFb(f.feedback); setBase({ users: f.stats.users, students: f.stats.students, db: f.stats.db }); setAlerts(a.alerts); setUsers(us.users || []); setSite(sc); setAnn(sc.announce || { text: '', tone: 'info', link: '' }); setErr('')
    } catch (e) { if (e.status === 401) { setATok(''); setAuthed(false) } setErr(e.message) }
    setBusy(false)
  }
  useEffect(() => { if (signedAdmin && !authed) { setDemo(false); setAuthed(true) } }, [signedAdmin, authed])
  useEffect(() => { if (authed) load() }, [authed]) // eslint-disable-line react-hooks/exhaustive-deps
  const startDemo = () => { setDemo(true); setFb(DEMO.feedback); setUsers(DEMO.users); setAlerts(DEMO.alerts); setBase(DEMO.stats); setSite({ announce: { text: 'Жаңа бөлім: EQ дағдылары! Бүгін тестті тапсырып көр.', tone: 'success' }, hidden: [] }); setAnn({ text: 'Жаңа бөлім: EQ дағдылары! Бүгін тестті тапсырып көр.', tone: 'success', link: '#/skills' }); uiSound('open') }
  const signIn = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await adminLogin(login, pw); setPw(''); chime('ok'); setDemo(false); setAuthed(true) } catch (x) { setErr(x.status ? x.message : 'Серверге қосылу мүмкін болмады') } setBusy(false) }
  const signOut = () => { setATok(''); setToken(''); setAuthed(false); setDemo(false); setFb([]); setUsers([]); uiSound('tap') }
  const act = async (id, status, del) => {
    uiSound('tap')
    if (demo) { setFb(l => del ? l.filter(x => x.id !== id) : l.map(x => x.id === id ? { ...x, status } : x)); return }
    await aapi('/api/admin/feedback/status', { id, status, delete: del }).catch(e => setErr(e.message)); load()
  }
  const seenAlert = async (id) => { if (demo) { setAlerts(l => l.map(a => !id || a.id === id ? { ...a, seen: true } : a)); return } await aapi('/api/admin/alerts/seen', { id }).catch(() => {}); load() }
  const saveSite = async () => {
    const body = { announce: ann, hidden: site.hidden }
    if (!demo) { try { const r = await aapi('/api/admin/site', body); setSite(r) } catch (e) { setErr(e.message); return } }
    setSaved(true); chime('ok'); setTimeout(() => setSaved(false), 2000)
  }
  const st = useMemo(() => statsOf(fb, base), [fb, base])
  const newAlerts = alerts.filter(a => !a.seen).length

  if (!authed && !demo) return (
    <div className="ad"><style>{CSS}</style>
      <div className="ad-gate">
        <div className="ad-gl"><span className="ad-logo"><ShieldCheck size={34} /></span><h1>Админ панелі</h1><p>Ayala AI сайтын басқару: оқушылардың, ата-аналардың, мұғалімдердің хабарламалары, бағалар, ақаулар, қауіпсіздік ескертулері және сайт баптаулары.</p>
          <ul><li><Mail size={16} />Хабарламалар мен пікірлер</li><li><Star size={16} />5 жұлдызды бағалар</li><li><ShieldAlert size={16} />Қауіпсіздік ескертулері</li><li><Settings2 size={16} />Сайтты басқару</li></ul></div>
        <form className="ad-lock" onSubmit={signIn}>
          <Lock size={34} /><b>Админ ретінде кіру</b>
          <input className="ad-in" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="Логин" autoComplete="username" aria-label="Логин" />
          <input className="ad-in" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Құпиясөз" autoComplete="current-password" aria-label="Құпиясөз" />
          {err && <p className="ad-err">{err}</p>}
          <button className="ad-go" disabled={!login || !pw || busy}><LogIn size={18} />{busy ? 'Тексерілуде…' : 'Кіру'}</button>
          <button type="button" className="ad-demo" onClick={startDemo}><PlayCircle size={18} />Демо нұсқасын көру</button>
          <a className="ad-home" href="#/"><Home size={15} />Сайтқа оралу</a>
        </form>
      </div>
    </div>
  )

  // Бөлек беттер: #/admin (5 карточкалы басты бет) және әр бөлімге арналған жеке экран!
  if (!sub || sub === 'dashboard') {
    return (
      <div className="max-w-[1200px] mx-auto space-y-6 pb-12">
        <RoleDashboardHero
          badge="Мектеп әкімшісі · Ayala AI"
          title="Мектепті басқару панелі"
          subtitle="Пайдаланушылар, сыныптар, мектеп баға журналы, оқушы әрекеті және хабарламалар — әрқайсысы жеке қорғалған бетте."
          mascot="brand"
          stats={[
            { label: 'Аккаунт', value: base.users || users.length },
            { label: 'Бағдарлама', value: '6 ҚМЖ' },
            { label: 'Жаңа ескерту', value: newAlerts },
          ]}
          action={!demo ? (
            <button type="button" onClick={signOut} className="btn btn-soft btn-sm">
              <LogOut size={16} /> Шығу
            </button>
          ) : null}
        />

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <FeatureEntryCard
            href="#/admin/users"
            icon={Users}
            title="Пайдаланушылар"
            subtitle="Мектеп аккаунттарын құру, рөлдерді басқару және CSV импорт алдын ала тексерісі."
            count={`${base.users || users.length} аккаунт`}
            actionLabel="Пайдаланушыларды ашу"
            featured
          />
          <FeatureEntryCard
            href="#/admin/classes"
            icon={School}
            title="Сыныптар"
            subtitle="Бастауыш, негізгі және жоғары сыныптардың құрамы, ҚМЖ қамтылуы және байланыс аудиті."
            count="6 ҚМЖ"
            actionLabel="Сыныптарды ашу"
            tone="blue"
          />
          <FeatureEntryCard
            href="#/admin/journal"
            icon={Award}
            title="Баға журналы"
            subtitle="Мектеп бойынша журнал толымдылығы, тоқсандарды ашу/жабу және түзету аудиті."
            status="Аудит белсенді"
            actionLabel="Журналды ашу"
            tone="emerald"
          />
          <FeatureEntryCard
            href="#/admin/activity"
            icon={Activity}
            title="Оқушы әрекеті"
            subtitle="Рұқсат етілген академиялық белсенділік жиынтығы (жеке күнделіктер жасырын)."
            status="Құпиялылық қорғалған"
            actionLabel="Әрекет аудитін ашу"
            tone="violet"
          />
          <FeatureEntryCard
            href="#/admin/announcements"
            icon={Bell}
            title="Хабарламалар"
            subtitle="Мектеп хабарландыруларын жоспарлау, ата-ана/мұғалім хаттары және қауіпсіздік ескертулері."
            count={newAlerts > 0 ? `${newAlerts} ескерту` : `${st.messages || 0} жаңа`}
            actionLabel="Хабарламаларды ашу"
            tone="amber"
          />
        </div>
      </div>
    )
  }

  if (sub === 'journal') {
    return (
      <div className="max-w-[1260px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/admin" backLabel="Әкімші беті" title="Баға журналы" subtitle="Мектеп бойынша жарияланған бағалар, тоқсандар және аудит" />
        <RoleGradeJournal role="admin" />
      </div>
    )
  }
  if (sub === 'activity') {
    return (
      <div className="max-w-[1260px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/admin" backLabel="Әкімші беті" title="Оқушы әрекеті" subtitle="Сыныптар бойынша академиялық белсенділік және құпиялылық шекарасы" />
        <RoleActivityView role="admin" initialStudentId={param1 || ''} />
      </div>
    )
  }
  if (sub === 'users' || sub === 'classes' || sub === 'announcements' || sub === 'school') {
    const titleMap = {
      users: ['Пайдаланушылар', 'Мектеп аккаунттарын құру, күйін өзгерту және CSV импорт'],
      classes: ['Сыныптар', 'Сынып құрамы, рөлдік шекаралар және оқу бағдарламасы'],
      announcements: ['Хабарламалар', 'Мектеп хабарландыруларын жариялау, жоспарлау және аудит'],
      school: ['Мектепті басқару', 'Аккаунттар, импорт, хабарландырулар және аудит'],
    }[sub]
    return (
      <div className="max-w-[1260px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/admin" backLabel="Әкімші беті" title={titleMap[0]} subtitle={titleMap[1]} />
        <AdminSchoolManager focusSection={sub} />
      </div>
    )
  }

  const TABS = [['overview', 'Шолу', LayoutDashboard, 0], ['journal', 'Баға журналы', Award, 0], ['activity', 'Белсенділік', Activity, 0], ['school', 'Мектепті басқару', Building2, 0], ['messages', 'Хабарламалар', Mail, st.messages], ['reviews', 'Пікірлер', Star, 0], ['bugs', 'Ақаулар', Bug, st.bugs], ['alerts', 'Ескертулер', ShieldAlert, newAlerts], ['users', 'Қолданушылар', Users, users.length], ['site', 'Сайтты басқару', Settings2, 0]]
  const list = (k) => fb.filter(x => x.kind === k)
  return (
    <div className="ad">
      <style>{CSS}</style>
      {demo && <div className="ad-demobar"><PlayCircle size={18} />Демо нұсқасы — мысал деректер, өзгерістер сақталмайды.<button onClick={() => { setDemo(false); uiSound('tap') }}><X size={16} />Шығу</button></div>}
      <div className="ad-top"><h1 className="ad-h1"><ShieldCheck />Әкімші панелі</h1>
        <div className="ad-acts">{!demo && <button className="ad-ref" onClick={load} disabled={busy}><RefreshCw size={18} className={busy ? 'spin' : ''} />Жаңарту</button>}{!demo && <button className="ad-ref" onClick={signOut}><LogOut size={18} />Шығу</button>}</div></div>
      {/* Операциялық сүзгілер, ұйым аясы және аудит күйі */}
      <div className="ad-ops" aria-label="Ұйым аясы мен аудит сүзгісі">
        <label className="ad-op">
          <Building2 size={16} />
          <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Мектеп аясы">
            <option value="all">Барлық сыныптар (1–11)</option>
            <option value="primary">Бастауыш (2–3 сынып)</option>
            <option value="middle">Негізгі буын (6–8 сынып)</option>
            <option value="senior">Жоғары буын (10–11 сынып)</option>
          </select>
        </label>
        <label className="ad-op">
          <Filter size={16} />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Мәртебе сүзгісі">
            <option value="all">Барлық мәртебелер</option>
            <option value="new">Тек жаңалар</option>
            <option value="seen">Қаралғандар</option>
            <option value="done">Шешілгендер</option>
          </select>
        </label>
        <span className="ad-audit"><ShieldCheck size={15} />Аудит белсенді · 6 ҚМЖ · рөл шегі сақталған</span>
      </div>
      {err && <p className="ad-err">{err}</p>}
      <nav className="ad-tabs">{TABS.map(([k, t, I, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); uiSound('tap') }}><I size={17} />{t}{n > 0 && <i>{n}</i>}</button>)}</nav>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          {tab === 'overview' && <>
            <div className="ad-stats">
              <div className="ad-card big"><small>Сайттың орташа бағасы</small><b>{st.avg || '—'}</b><Stars n={Math.round(st.avg)} size={20} />
                <div className="ad-dist">{[5, 4, 3, 2, 1].map(n => { const c = st.dist[n - 1], mx = Math.max(1, ...st.dist); return <div key={n}><span>{n}★</span><i><em style={{ width: `${(c / mx) * 100}%` }} /></i><span>{c}</span></div> })}</div></div>
              <div className="ad-card"><Mail /><small>Жаңа хабарлама</small><b>{st.messages}</b></div>
              <div className="ad-card bug"><Bug /><small>Шешілмеген ақау</small><b>{st.bugs}</b></div>
              <div className="ad-card warn"><ShieldAlert /><small>Жаңа ескерту</small><b>{newAlerts}</b></div>
              <div className="ad-card"><Users /><small>Аккаунт · оқушы</small><b>{st.users ?? '—'} · {st.students ?? '—'}</b></div>
              <div className="ad-card"><Database /><small>Деректер қоймасы</small><b className="sm">{st.db === 'postgres' ? 'Бұлттағы база' : 'Файл (уақытша)'}</b></div>
            </div>
            <h3 className="ad-sub">Соңғы түскендер</h3>
            <div className="ad-list">{fb.filter(x => statusFilter === 'all' || x.status === statusFilter).slice(0, 5).map(x => <Item key={x.id} x={x} act={act} demo={demo} />)}{!fb.length && <p className="ad-empty">Әзірге ештеңе жоқ.</p>}</div>
            <div style={{ marginTop: 20 }}>
              <RoleGradeJournal role="admin" />
            </div>
            <div style={{ marginTop: 20 }}>
              <RoleActivityView role="admin" compact />
            </div>
          </>}
          {tab === 'journal' && <RoleGradeJournal role="admin" />}
          {tab === 'activity' && <RoleActivityView role="admin" />}
          {tab === 'school' && <AdminSchoolManager />}
          {tab === 'messages' && <div className="ad-list">{list('message').map(x => <Item key={x.id} x={x} act={act} demo={demo} />)}{!list('message').length && <p className="ad-empty">Хабарлама жоқ. Оқушы, ата-ана немесе мұғалім «Пікір → Админге хабарлама» арқылы жаза алады.</p>}</div>}
          {tab === 'reviews' && <div className="ad-list">{list('review').map(x => <Item key={x.id} x={x} act={act} demo={demo} />)}{!list('review').length && <p className="ad-empty">Пікір жоқ.</p>}</div>}
          {tab === 'bugs' && <div className="ad-list">{list('bug').map(x => <Item key={x.id} x={x} act={act} demo={demo} />)}{!list('bug').length && <p className="ad-empty">Ақау туралы хабар жоқ.</p>}</div>}
          {tab === 'alerts' && <div className="ad-list">
            {newAlerts > 0 && <button className="ad-ref sm" onClick={() => seenAlert(null)}><Check size={16} />Барлығын көрдім</button>}
            {alerts.map(a => <article key={a.id} className={`ad-item alert ${a.level} ${a.seen ? 'done' : ''}`}><header><span className={`ad-kind lvl-${a.level}`}><ShieldAlert size={14} />{a.level === 'high' ? 'Жоғары қауіп' : 'Орташа'}</span><span className="ad-st">{a.category}</span><time>{fmt(a.date)}</time></header><p>«{a.excerpt}»</p><footer><span>{a.student} · {a.bot}</span>{!a.seen && <div><button onClick={() => seenAlert(a.id)}><Eye size={15} />Көрдім</button></div>}</footer></article>)}
            {!alerts.length && <p className="ad-empty">Қауіпсіздік ескертуі жоқ.</p>}
            <p className="ad-note">Ескерту ЖИ немесе қауіпсіздік сүзгісі қауіпті сөзді байқағанда автоматты түрде түседі. Шұғыл жағдайда ата-анаға/мұғалімге хабарлаңыз: 150, 112.</p>
          </div>}
          {tab === 'users' && <div className="ad-users">
            <input className="ad-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Іздеу: аты, email, рөлі…" aria-label="Іздеу" />
            <p className="ad-note">Тіркелген аккаунттар: {users.length}. Парольдер мен құпия токендер мұнда көрсетілмейді.{demo ? ' (демо деректер)' : ''}</p>
            <div className="ad-tw"><table>
              <thead><tr><th>Аты</th><th>Email</th><th>Рөлі</th><th>Жасы</th><th>Тіркелген</th><th>Соңғы кіру</th><th>XP</th></tr></thead>
              <tbody>{users.filter(u => !q || (u.name + ' ' + u.email + ' ' + (ROLE[u.role] || u.role)).toLowerCase().includes(q.toLowerCase())).map(u => <tr key={u.id}>
                <td><b>{u.name || '—'}</b></td><td>{u.email}</td><td><span className={'ad-role r-' + u.role}>{ROLE[u.role] || u.role}</span></td>
                <td>{u.age === 'child' ? 'бала' : u.age === 'teen' ? 'жасөспірім' : u.age === 'adult' ? 'ересек' : u.age || '—'}{u.gender === 'boy' ? ' · ұл' : u.gender === 'girl' ? ' · қыз' : ''}</td>
                <td>{u.createdAt ? fmt(u.createdAt) : '—'}</td><td>{u.lastLogin ? fmt(u.lastLogin) : '—'}</td><td>{u.xp || 0}</td></tr>)}</tbody>
            </table>{!users.length && <p className="ad-empty">Әзірге тіркелген қолданушы жоқ.</p>}</div>
          </div>}
          {tab === 'site' && <div className="ad-site">
            <section className="ad-card col"><h3><Megaphone size={20} />Барлығына хабарландыру</h3><p className="ad-muted">Сайттың жоғарғы жағында барлық қолданушыға көрінеді. Бос қалдырсаңыз — көрсетілмейді.</p>
              <textarea className="ad-ta" value={ann.text || ''} onChange={(e) => setAnn(a => ({ ...a, text: e.target.value }))} maxLength={280} placeholder="Мысалы: Ертең 10:00–11:00 техникалық жұмыстар жүреді." />
              <div className="ad-tones">{[['info', 'Ақпарат'], ['success', 'Жаңалық'], ['warn', 'Маңызды']].map(([k, t]) => <button key={k} className={`t-${k} ${ann.tone === k ? 'on' : ''}`} onClick={() => setAnn(a => ({ ...a, tone: k }))}>{t}</button>)}</div>
              <input className="ad-in wide" value={ann.link || ''} onChange={(e) => setAnn(a => ({ ...a, link: e.target.value }))} placeholder="Сілтеме (міндетті емес), мысалы #/skills" />
              {ann.text && <div className={`site-ann t-${ann.tone}`}><Megaphone size={16} /><span>{ann.text}</span></div>}
            </section>
            <section className="ad-card col"><h3><Settings2 size={20} />Бөлімдерді көрсету</h3><p className="ad-muted">Өшірілген бөлім мәзірден уақытша жасырылады (мысалы, жөндеу кезінде).</p>
              <div className="ad-secs">{SECTIONS.map(([k, t]) => { const on = !site.hidden.includes(k); return <button key={k} className={on ? 'on' : ''} onClick={() => setSite(s => ({ ...s, hidden: on ? [...s.hidden, k] : s.hidden.filter(x => x !== k) }))} role="switch" aria-checked={on}><span>{t}</span><i /></button> })}</div>
            </section>
            <button className="ad-save" onClick={saveSite}><Save size={18} />{saved ? 'Сақталды ✓' : demo ? 'Сақтау (демо)' : 'Өзгерістерді сақтау'}</button>
          </div>}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const CSS = `
.ad { font-family: var(--ff-text); }
.ad-gate { display: grid; grid-template-columns: 1.1fr 1fr; gap: 20px; align-items: stretch; margin-top: 10px; }
.ad-gl { padding: 30px; border-radius: 28px; color: #fff; background: linear-gradient(150deg, #4BBAFF, #54CEFF 60%, #38C8F2); box-shadow: 0 24px 50px -28px #2F9DE0; }
.ad-logo { width: 60px; height: 60px; border-radius: 18px; display: grid; place-items: center; background: rgba(255,255,255,.2); }
.ad-gl h1 { margin: 16px 0 0; font-family: var(--ff-display); font-size: 38px; font-weight: 800; } .ad-gl p { margin: 8px 0 0; opacity: .9; line-height: 1.5; }
.ad-gl ul { list-style: none; margin: 18px 0 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .ad-gl li { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 14px; background: rgba(255,255,255,.16); font-weight: 600; font-size: 14px; }
.ad-lock { padding: 28px; border-radius: 28px; background: rgba(255,255,255,.8); display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; color: #45A6E0; box-shadow: 0 20px 44px -30px rgba(50, 141, 190,.6); } .ad-lock b { font-size: 20px; color: var(--ink); }
.ad-in { width: min(340px, 100%); height: 48px; padding: 0 14px; border-radius: 14px; border: 1.5px solid var(--line); background: #fff; font-size: 16px; outline: none; color: var(--ink); } .ad-in.wide { width: 100%; margin-top: 8px; } .ad-in:focus, .ad-ta:focus { border-color: #7BCCFF; }
.ad-go, .ad-demo { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: min(340px, 100%); height: 48px; border-radius: 14px; font-weight: 700; font-size: 15px; } .ad-go { color: #fff; background: linear-gradient(180deg, #56BEFF, #2F9DE0); } .ad-go:disabled { opacity: .55; } .ad-demo { color: #2F95CF; background: #E6F5FF; }
.ad-home { display: inline-flex; align-items: center; gap: 6px; margin-top: 4px; font-size: 13.5px; font-weight: 700; color: var(--muted); }
.ad-demobar { display: flex; align-items: center; gap: 10px; padding: 10px 14px; margin-bottom: 12px; border-radius: 14px; background: var(--warning-soft); border: 1px solid var(--warning-line); color: var(--warning); font-weight: 700; font-size: 14px; flex-wrap: wrap; } .ad-demobar button { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; min-height: 44px; padding: 0 14px; border-radius: 12px; background: #fff; color: var(--warning); font-weight: 800; border: 1px solid var(--warning-line); }
.ad-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: -6px; }
.ad-h1 { display: flex; align-items: center; gap: 12px; margin: 0; font-family: var(--ff-display); font-size: clamp(26px, 3vw, 44px); font-weight: 800; color: var(--ink); } .ad-h1 svg { width: 1em; height: 1em; color: #45A6E0; }
.ad-acts { display: flex; gap: 8px; } .ad-ref { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px; border-radius: 14px; background: rgba(255,255,255,.85); border: 1.5px solid var(--line); font-weight: 700; color: #2F95CF; } .ad-ref.sm { height: 38px; align-self: flex-start; } .ad-ref .spin { animation: adSpin 1s linear infinite; } @keyframes adSpin { to { transform: rotate(360deg) } }
.ad-err { color: #C0284F; font-weight: 600; margin: 6px 0 0; }
.ad-tabs { display: flex; gap: 8px; margin-top: 16px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; } .ad-tabs::-webkit-scrollbar { display: none; }
.ad-tabs button { flex: none; display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px; border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid var(--line); font-weight: 700; font-size: 14px; color: var(--ink); } .ad-tabs .on { background: linear-gradient(180deg, #56BEFF, #2F9DE0); color: #fff; border-color: transparent; }
.ad-tabs i { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; display: grid; place-items: center; font-style: normal; font-size: 11.5px; font-weight: 800; background: #FF5FA8; color: #fff; }
.ad-stats { display: grid; grid-template-columns: 1.6fr repeat(5, 1fr); gap: 12px; margin-top: 16px; }
.ad-card { padding: 16px; border-radius: 22px; background: rgba(255,255,255,.78); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 12px 30px -24px rgba(50, 141, 190,.6); display: flex; flex-direction: column; gap: 4px; color: #45A6E0; min-width: 0; }
.ad-card small { color: var(--muted); font-weight: 700; font-size: 12.5px; } .ad-card b { font-family: var(--ff-display); font-size: 30px; color: var(--ink); } .ad-card b.sm { font-size: 16px; } .ad-card.bug { color: #C0284F; } .ad-card.warn { color: #D97706; } .ad-card.big b { font-size: 44px; line-height: 1; }
.ad-dist { display: flex; flex-direction: column; gap: 3px; margin-top: 6px; } .ad-dist div { display: grid; grid-template-columns: 28px 1fr 26px; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); font-weight: 700; } .ad-dist i { height: 8px; border-radius: 999px; background: #E8F2F8; overflow: hidden; } .ad-dist em { display: block; height: 100%; background: linear-gradient(90deg, #FFC83A, #F5A524); border-radius: inherit; }
.ad-sub { margin: 20px 0 0; font-size: 17px; color: var(--ink); }
.ad-users { margin-top: 12px; } .ad-tw { margin-top: 10px; overflow-x: auto; border-radius: 18px; background: rgba(255,255,255,.88); border: 1.5px solid rgba(255,255,255,.95); } .ad-tw table { width: 100%; border-collapse: collapse; font-size: 14px; white-space: nowrap; } .ad-tw th { text-align: left; padding: 12px 14px; font-size: 12.5px; color: var(--muted); font-weight: 700; border-bottom: 1.5px solid #E6F2FA; } .ad-tw td { padding: 11px 14px; border-bottom: 1px solid #ECF5FB; color: var(--ink); } .ad-tw tr:last-child td { border-bottom: 0; } .ad-tw .ad-empty { padding: 16px; }
.ad-role { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 700; background: #E9F7FF; color: #2F95CF; } .ad-role.r-parent { background: #FFEFD8; color: #9A5B00; } .ad-role.r-teacher { background: #DDF4EE; color: #0D7A63; }
.ad-list { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; } .ad-empty { color: var(--muted); } .ad-note { font-size: 13px; color: var(--muted); }
.ad-item { padding: 14px 16px; border-radius: 20px; background: rgba(255,255,255,.85); border: 1.5px solid rgba(255,255,255,.95); border-left: 5px solid #9AD2F6; } .ad-item.bug { border-left-color: #F07A95; } .ad-item.message { border-left-color: #3E9BEA; } .ad-item.alert.high { border-left-color: #E5486F; } .ad-item.alert.medium { border-left-color: #F5A524; } .ad-item.done { opacity: .62; }
.ad-item header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; } .ad-item time { margin-left: auto; font-size: 12.5px; color: var(--muted); }
.ad-kind { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 10px; border-radius: 999px; font-size: 12.5px; font-weight: 800; background: #E6F5FF; color: #2F95CF; } .ad-kind.bug { background: #FFE9EE; color: #C0284F; } .ad-kind.message { background: #E3F1FF; color: #1F6FC2; } .ad-kind.lvl-high { background: #FFE9EE; color: #C0284F; } .ad-kind.lvl-medium { background: #FFF4DA; color: #9A5B00; }
.ad-r { display: inline-flex; gap: 1px; } .ad-st { font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #EEF4F8; color: var(--muted); } .ad-st.new { background: #FFF1C9; color: #8A5A00; } .ad-st.done { background: #DFF7EC; color: #13865E; }
.ad-item p { margin: 8px 0 0; font-size: 15px; line-height: 1.45; color: var(--ink); white-space: pre-wrap; }
.ad-item footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; font-size: 12.5px; color: var(--muted); } .ad-item footer b { color: var(--ink); }
.ad-item footer div { display: flex; gap: 6px; } .ad-item footer button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 44px; min-width: 44px; padding: 0 12px; border-radius: 12px; background: var(--primary-soft); color: var(--primary-soft-ink); font-weight: 700; font-size: 13px; } .ad-item footer .del { background: var(--danger-soft); color: var(--danger); }
.ad-site { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px; } .ad-card.col { gap: 8px; color: var(--ink); } .ad-card.col h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 18px; } .ad-muted { margin: 0; font-size: 13.5px; color: var(--muted); }
.ad-ta { width: 100%; min-height: 90px; padding: 12px 14px; border-radius: 14px; border: 1.5px solid var(--line); background: #fff; font-size: 15px; resize: vertical; outline: none; color: var(--ink); }
.ad-tones { display: flex; gap: 8px; } .ad-tones button { height: 36px; padding: 0 14px; border-radius: 999px; font-weight: 700; font-size: 13px; border: 2px solid transparent; } .ad-tones .t-info { background: #E3F1FF; color: #1F6FC2; } .ad-tones .t-success { background: #E3F8EF; color: #13865E; } .ad-tones .t-warn { background: #FFF1C9; color: #8A5A00; } .ad-tones .on { border-color: currentColor; }
.ad-secs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .ad-secs button { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--line); font-weight: 600; font-size: 14px; color: var(--muted); text-align: left; }
.ad-secs i { flex: none; width: 38px; height: 22px; border-radius: 999px; background: #D3E1EA; position: relative; } .ad-secs i::after { content: ''; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .2s; } .ad-secs .on { color: var(--ink); } .ad-secs .on i { background: #3EADF0; } .ad-secs .on i::after { transform: translateX(16px); }
.ad-save { grid-column: span 2; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 52px; border-radius: 16px; color: #fff; font-weight: 700; font-size: 16px; background: linear-gradient(180deg, #56BEFF, #2F9DE0); }
.site-ann { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 14px; font-weight: 600; font-size: 14.5px; } .site-ann.t-info { background: #E3F1FF; color: #1F4F8A; } .site-ann.t-success { background: #E3F8EF; color: #0F6B4A; } .site-ann.t-warn { background: #FFF1C9; color: #7A4E00; }
.ad-ops { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 12px; padding: 10px 12px; border-radius: 18px; background: var(--surface); border: 1.5px solid var(--border); }
.ad-op { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px; border-radius: 12px; background: var(--surface-raised); border: 1px solid var(--border); color: var(--ink-2); }
.ad-op select { border: 0; background: transparent; color: var(--ink); font-weight: 700; font-size: 13.5px; outline: none; font-family: inherit; }
.ad-audit { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: var(--success-soft); color: var(--success); font-size: 12.5px; font-weight: 800; }
.ad-stage1 { margin-top: 18px; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
@media (max-width: 1023px) { .ad-gate, .ad-site, .ad-stage1 { grid-template-columns: 1fr; } .ad-audit { margin-left: 0; } .ad-save { grid-column: auto; } .ad-stats { grid-template-columns: 1fr 1fr; } .ad-card.big { grid-column: span 2; } .ad-gl ul, .ad-secs { grid-template-columns: 1fr; } .ad-gl h1 { font-size: 28px; } }
`
