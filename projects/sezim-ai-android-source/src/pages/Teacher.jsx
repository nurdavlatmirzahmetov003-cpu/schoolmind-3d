// 48–50-блоктар: Class Pulse (10-teacher-01), Сыныпты басқару (02), Тапсырма беру (03)
import { useEffect, useMemo, useState } from 'react'
import ClassPractice from './ClassPractice'
import TeacherLiveStudio from './TeacherLiveStudio'
import TeacherRubricDesk from '../components/TeacherRubricDesk'
import TeacherSubmissionReview from '../components/TeacherSubmissionReview'
import TeacherStudentProgress from '../components/TeacherStudentProgress'
import RoleActivityView from '../components/RoleActivityView'
import TeacherSchoolManager from '../components/TeacherSchoolManager'
import { RoleDashboardHero, FeatureEntryCard, PageBackBar } from '../components/AyalaDashboardKit'
import { QmjViewerModal, QmjAndBooksShelf } from '../components/QmjLibraryModal'
import { journalApi } from '../lib/journalApi'
import { AnimatePresence, motion } from 'framer-motion'
import QRCode from 'qrcode'
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, CartesianGrid, LabelList } from 'recharts'
import { ChevronDown, ChevronRight, BarChart3, Plus, Copy, Users, Code2, GitBranch, Boxes, ClipboardList, ArrowLeft, Gamepad2, CalendarDays, Check, Sparkles, X, Maximize2, GraduationCap, Radio, Award, Activity, MessageCircleHeart } from 'lucide-react'
import { useApp, demoClass } from '../lib/store'
import { Avatar, Modal } from '../components/ui'
import Markdown from '../components/Markdown'
import { api } from '../lib/api'
import { EMOTIONS } from '../lib/emotions'
import { GAME_LIST } from './Games'
import { speak } from '../lib/voice'
import { uiSound, chime, haptic, pop } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Clipboard } from '../three/library/Props'
import { GrowthBars, Books, HeartPortal, Tablet } from '../three/library/Teacher3D'

const SUBJ = { 'Python: циклдар': 'Python', 'Санау жүйелері': 'Санау жүйелері', 'Логикалық операциялар': 'Логика', 'Алгоритмдер': 'Алгоритмдер', 'ЖИ негіздері': 'ЖИ' }
const TOPIC_ICON = { Python: Code2, Логика: GitBranch, Алгоритмдер: Boxes }
const MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан']
const BOYS = /^(Нұрдәулет|Ерасыл|Мирас|Әлихан|Бекзат|Санжар|Данияр|Тимур)$/

// Демо сынып үшін серверге ұқсас жинақтау (≥5 анонимділік ережесі)
function aggregate(c) {
  const by = {}
  for (const f of c.feedback || []) (by[f.lesson] ||= []).push(f)
  return { ...c, lessons: Object.entries(by).map(([lesson, list]) => {
    const enough = list.length >= 5, moods = {}, hard = {}
    if (enough) list.forEach(f => { moods[f.mood] = (moods[f.mood] || 0) + 1; if (f.hard) hard[f.hard] = (hard[f.hard] || 0) + 1 })
    const lights = { green: 0, yellow: 0, red: 0 }
    if (enough) list.forEach(f => { if (f.light) lights[f.light]++ })
    return { lesson, count: list.length, enough, lights: enough ? lights : null, questions: enough ? list.filter(f => f.question).slice(-10).map(f => f.question) : [], clarity: enough ? +(list.reduce((s, f) => s + f.clarity, 0) / list.length).toFixed(2) : null, moods: enough ? moods : null, hard: enough ? Object.entries(hard).sort((a, b) => b[1] - a[1]).slice(0, 5) : null }
  }) }
}
function useClass() {
  const { s } = useApp()
  const codes = s.teacherClasses || []
  const [active, setActive] = useState(() => codes[0] || (s.profile.demo ? 'INF7A2' : null))
  const [cls, setCls] = useState(null)
  const [err, setErr] = useState('')
  const demoC = useMemo(() => aggregate(s.classes?.[0] || demoClass()), [s.classes])
  useEffect(() => {
    if (!active) return
    if (active === 'INF7A2') { setCls(demoC); return }
    api(`/api/classes/view?code=${active}`).then(r => setCls(r.cls)).catch(e => setErr(e.message))
  }, [active, demoC])
  return { cls, active, setActive, codes: s.profile.demo ? ['INF7A2', ...codes] : codes, err }
}
// 10-кезең: сабақтар бойынша анонимді рефлексия (бағдаршам) және оқушылардың сұрақтары; ≥5 жауаптан кейін ғана
function ReflectionCard({ lessons }) {
  const list = lessons.filter(l => l.lights && (l.lights.green + l.lights.yellow + l.lights.red) > 0)
  const waiting = lessons.filter(l => !l.enough)
  if (!list.length && !waiting.length) return null
  return (
    <section className="tc-refl">
      <style>{`.tc-refl { margin-top: 18px; padding: 18px; border-radius: 24px; background: rgba(255,255,255,.92); border: 1px solid #E3ECF7; }
.tc-refl h2 { font-size: 18px; font-weight: 800; color: #17324D; } .tc-refl > p { margin-top: 4px; font-size: 13px; color: #5A7282; }
.tc-rl { margin-top: 12px; display: grid; gap: 10px; } .tc-rl > div { padding: 12px; border-radius: 16px; background: #F7FAFE; border: 1px solid #E6EEF8; }
.tc-rl b { color: #17324D; } .tc-lb { margin-top: 8px; display: flex; height: 12px; border-radius: 8px; overflow: hidden; background: #E6EEF8; }
.tc-lb i { display: block; height: 100%; } .tc-lg { margin-top: 6px; display: flex; gap: 12px; font-size: 12.5px; color: #3B5566; flex-wrap: wrap; }
.tc-q { margin: 8px 0 0; padding-left: 18px; font-size: 13.5px; color: #24364A; } .tc-q li { margin-top: 3px; }`}</style>
      <h2>🚦 Сабақ рефлексиясы</h2>
      <p>Анонимді: оқушы аты сақталмайды, нәтиже кемінде 5 жауаптан кейін ғана көрінеді.</p>
      <div className="tc-rl">{list.map(l => {
        const t = l.lights.green + l.lights.yellow + l.lights.red, pc = (v) => Math.round(v / t * 100)
        return <div key={l.lesson}><b>{l.lesson}</b> <small>· {l.count} жауап</small>
          <div className="tc-lb"><i style={{ width: pc(l.lights.green) + '%', background: '#2FBF71' }} /><i style={{ width: pc(l.lights.yellow) + '%', background: '#F5C542' }} /><i style={{ width: pc(l.lights.red) + '%', background: '#F0645A' }} /></div>
          <div className="tc-lg"><span>🟢 түсінді {pc(l.lights.green)}%</span><span>🟡 сұрағы бар {pc(l.lights.yellow)}%</span><span>🔴 түсінбеді {pc(l.lights.red)}%</span></div>
          {l.questions?.length > 0 && <ul className="tc-q">{l.questions.map((q, i) => <li key={i}>❓ {q}</li>)}</ul>}
        </div>
      })}
      {waiting.length > 0 && <div><small>Жауап жиналып жатыр: {waiting.map(l => `${l.lesson} (${l.count}/5)`).join(', ')}</small></div>}</div>
    </section>
  )
}
const label = (c) => (c?.name || '').replace(/«|»/g, '').split(' ')[0] + ' сыныбы'

function TeacherDashboard({ onCreate }) {
  const { s } = useApp()
  const [counts, setCounts] = useState({ pending: null, total: null, classes: 6 })
  const [qmjViewId, setQmjViewId] = useState(null)
  useEffect(() => {
    journalApi('/api/journal/overview?classId=all', null, { profile: s.profile, roleOverride: 'teacher' })
      .then(r => setCounts({
        pending: r.summary?.pending ?? 0,
        total: r.summary?.total ?? 0,
        classes: r.classes?.length ?? 4,
      }))
      .catch(() => {})
  }, [s.profile])

  return (
    <div className="max-w-[1220px] mx-auto space-y-6 pb-12">
      <RoleDashboardHero
        badge="Мұғалім кеңістігі · Ayala AI"
        title={`Қош келдіңіз, ${s.profile?.name || 'Мұғалім'}!`}
        subtitle="Барлық оқу құралдары бөлек беттерде реттелген: 6 ҚМЖ сабағы, тірі сынып, 3-экранды баға журналы және оқушы әрекеті."
        mascot="study"
        stats={[
          { label: 'ҚМЖ', value: '6 сабақ' },
          ...(counts.pending !== null ? [{ label: 'Тексеруді күтуде', value: counts.pending }] : []),
          { label: 'Сынып', value: counts.classes },
        ]}
        action={(
          <a href="#/teacher/live" onClick={() => uiSound('open')} className="btn btn-primary">
            <Radio size={18} /> Тірі сабақ бастау
          </a>
        )}
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <FeatureEntryCard
          href="#/teacher/live"
          icon={Radio}
          title="Қазір өтіп жатқан сабақ"
          subtitle="QR және кодпен тірі сабақ ашу, кезеңдерді басқару және сынып пульсін бақылау."
          status="Тірі режим"
          actionLabel="Сабақты басқару"
          featured
        />
        <FeatureEntryCard
          href="#/lessons"
          icon={GraduationCap}
          title="Сабақтар (ҚМЖ)"
          subtitle="2, 3, 6, 8, 10 және 11-сыныптарға арналған 45 минуттық 6 ашық сабақ жоспары."
          count="6 ҚМЖ"
          actionLabel="Жоспарларды ашу"
          tone="blue"
        />
        <FeatureEntryCard
          href="#/teacher/journal"
          icon={Award}
          title="Баға журналы"
          subtitle="Сынып кестесі, дескриптор бойынша тексеру және оқушының жеке үлгерімі."
          count={counts.pending !== null ? `${counts.pending} күтуде` : 'Журнал'}
          actionLabel="Журналды ашу"
          tone="emerald"
        />
        <FeatureEntryCard
          href="#/teacher/assign"
          icon={ClipboardList}
          title="Тапсырмалар"
          subtitle="Сыныптарға жаңа оқу тапсырмаларын беру, мерзімді баптау және күйін бақылау."
          status="Басқару"
          actionLabel="Тапсырмаларға өту"
          tone="amber"
        />
        <FeatureEntryCard
          href="#/teacher/manage"
          icon={Users}
          title="Сыныпты басқару"
          subtitle="Оқушылар тізімін реттеу, сыныпқа шақыру және мүшелік өтінімдерін бекіту."
          count={`${counts.classes} сынып`}
          actionLabel="Сыныптарды ашу"
          tone="violet"
        />
        <FeatureEntryCard
          href="#/teacher/activity"
          icon={Activity}
          title="Оқушы әрекеті"
          subtitle="Кіру, сабақ қадамдары, тапсыру тарихы және пысықтауды қажет ететін тақырыптар."
          status="Аналитика"
          actionLabel="Әрекетті көру"
          tone="blue"
        />
        <FeatureEntryCard
          href="#/messages"
          icon={MessageCircleHeart}
          title="Хабарламалар"
          subtitle="Оқушылар мен ата-аналардан келген хаттар және сыныптық байланыс."
          actionLabel="Хаттарды ашу"
          tone="emerald"
        />
      </div>

      {/* 6 бекітілген ҚМЖ (қарау + .docx жүктеу) және Алматыкітап оқулықтарына беттік навигация */}
      <QmjAndBooksShelf onViewQmj={(id) => setQmjViewId(id)} />
      <QmjViewerModal lessonId={qmjViewId} onClose={() => setQmjViewId(null)} />
    </div>
  )
}

export default function Teacher({ sub, param1, param2 }) {
  const C = useClass()
  const [creating, setCreating] = useState(false)

  let page = null
  if (sub === 'live') {
    page = (
      <div className="max-w-[1260px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/teacher" backLabel="Мұғалім беті" title="Қазір өтіп жатқан сабақ" subtitle="QR / Код арқылы тірі сабақ және сынып пульсі" />
        <TeacherLiveStudio />
      </div>
    )
  } else if (sub === 'journal' && param1 === 'review' && param2) {
    page = <TeacherSubmissionReview recordId={param2} />
  } else if (sub === 'journal' && param1 === 'student' && param2) {
    page = <TeacherStudentProgress studentId={param2} />
  } else if (sub === 'journal') {
    page = <TeacherRubricDesk />
  } else if (sub === 'activity') {
    page = (
      <div className="max-w-[1260px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/teacher" backLabel="Мұғалім беті" title="Оқушы әрекеті" subtitle="Кіру, сабақ барысы, тапсырмалар және қиын тақырыптар" />
        <RoleActivityView role="teacher" initialStudentId={param1 || ''} />
      </div>
    )
  } else if (sub === 'practice') {
    page = <ClassPractice />
  } else if (sub === 'manage') {
    page = (
      <div className="max-w-[1260px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/teacher" backLabel="Мұғалім беті" title="Сыныпты басқару" subtitle="Сынып құрамы, шақыру және өтінімдерді растау" />
        <TeacherSchoolManager mode="roster" />
      </div>
    )
  } else if (sub === 'assign') {
    page = (
      <div className="max-w-[1260px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/teacher" backLabel="Мұғалім беті" title="Тапсырмалар" subtitle="ҚМЖ сабақтары бойынша тапсырмаларды жоспарлау және жариялау" />
        <TeacherSchoolManager mode="assignments" />
      </div>
    )
  } else {
    page = <TeacherDashboard onCreate={() => setCreating(true)} />
  }

  return <>{page}<AnimatePresence>{creating && <CreateClass onClose={() => setCreating(false)} onDone={(code) => { C.setActive(code); setCreating(false) }} />}</AnimatePresence></>
}

function useQR(code) {
  const [qr, setQr] = useState('')
  useEffect(() => { if (code) QRCode.toDataURL(`${location.origin}${location.pathname}#/learn/class?class=${code}`, { width: 240, margin: 1, color: { dark: '#1E6286', light: '#ffffff' } }).then(setQr).catch(() => {}) }, [code])
  return qr
}
function ClassPicker({ C }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="tc-pick"><button onClick={() => setOpen(o => !o)} aria-expanded={open}>{label(C.cls)}<ChevronDown strokeWidth={2.4} /></button>
      <AnimatePresence>{open && <motion.div className="tc-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{C.codes.map(c => <button key={c} onClick={() => { C.setActive(c); setOpen(false) }}>{c}{C.active === c && <Check strokeWidth={3} />}</button>)}</motion.div>}</AnimatePresence>
    </div>
  )
}

// ================= 48: Class Pulse =================
function Pulse({ C, onCreate }) {
  const { s } = useApp()
  const cls = C.cls, qr = useQR(cls?.code)
  const [ai, setAi] = useState(null), [busy, setBusy] = useState(false), [proj, setProj] = useState(false)
  const stats = useMemo(() => {
    if (!cls) return null
    const moods = {}; let n = 0
    cls.lessons.forEach(l => l.moods && Object.entries(l.moods).forEach(([k, v]) => { moods[k] = (moods[k] || 0) + v; n += v }))
    let pos = 0, neu = 0, low = 0
    Object.entries(moods).forEach(([k, v]) => { const val = EMOTIONS[k]?.valence ?? 0; if (val >= 0.5) pos += v; else if (val >= -1) neu += v; else low += v })
    const t = n || 1
    const clar = cls.lessons.filter(l => l.enough).map(l => ({ name: SUBJ[l.lesson] || l.lesson, v: Math.round(l.clarity / 5 * 100) }))
    const hard = {}; cls.lessons.forEach(l => (l.hard || []).forEach(([h, c]) => { hard[h] = (hard[h] || 0) + c }))
    const hardArr = Object.entries(hard).sort((a, b) => b[1] - a[1]).slice(0, 3), ht = Math.max(1, Object.values(hard).reduce((a, b) => a + b, 0))
    const tasks = cls.tasks || [], studs = Math.max(1, (cls.students || []).length)
    const done = tasks.length ? Math.round(tasks.reduce((a, t) => a + (Array.isArray(t.done) ? t.done.length : t.done) / studs, 0) / tasks.length * 100) : 0
    return { n, pos: Math.round(pos / t * 100), neu: Math.round(neu / t * 100), low: Math.round(low / t * 100), clar, hard: hardArr.map(([h, c]) => [h, Math.round(c / ht * 100)]), done }
  }, [cls])
  const insight = async () => {
    setBusy(true); uiSound('tap')
    const summary = cls.lessons.map(l => l.enough ? `${l.lesson}: түсініктілік ${l.clarity}/5, қиын: ${(l.hard || []).map(h => h[0]).join(', ') || '—'}` : `${l.lesson}: жауап аз`).join('\n')
    try { const r = await Promise.race([api('/api/generate', { prompt: `Сен мұғалімге әдістемелік көмекшісің. Сыныптың анонимді кері байланысы:\n${summary}\nЕң күрделі тақырыпты анықта және келесі сабаққа 4 нақты қысқа ұсыныс бер.` }), new Promise((_, j) => setTimeout(() => j(new Error('t')), 12000))]); setAi(r.text) }
    catch { setAi(`**Ең күрделі тақырып:** ${stats.hard[0]?.[0] || 'анықталмады'}.\n- Тақырыпты өмірлік мысалмен бастаңыз\n- 5 минуттық жұптық жұмыс қосыңыз\n- Қысқа «шығу билеті» сұрағымен түсінуді тексеріңіз\n- Жағымды климат үшін сабақты мақтаумен аяқтаңыз`) }
    setBusy(false)
  }
  if (!cls) return <div className="tc"><style>{CSS}</style><div className="tc-top"><h1>Сынып пульсі</h1></div><section className="tc-empty"><p>{C.err || 'Әзірге сынып жоқ. Алғашқы сыныпты құрыңыз — оқушылар кодпен қосылады.'}</p><button className="tc-pri" onClick={onCreate}><Plus strokeWidth={2.4} />Сынып құру</button></section></div>
  return (
    <div className="tc">
      <style>{CSS}</style>
      <div className="tc-top">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Сынып пульсі</motion.h1>
        <ClassPicker C={C} />
        <button type="button" className="tc-proj-btn" onClick={() => { uiSound('open'); setProj(true) }}><Maximize2 size={16} />Проектор QR</button>
      </div>
      <motion.section className="tc-ban" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <span className="tc-cloud" style={{ right: '2%', top: '0%', width: '24%', height: '40%' }} />
        <div className="tc-ban-left">
          <p>Сыныптың оқу ахуалын<br />бір көзқараста бақылаңыз</p>
          <div className="tc-ctas">
            <a href="#/teacher/manage" className="tc-cta" onClick={() => uiSound('tap')}><BarChart3 strokeWidth={2.4} />Сынып есебін көру<ChevronRight strokeWidth={2.4} /></a>
            <a href="#/teacher/practice" className="tc-cta tc-cta2" onClick={() => uiSound('tap')}>⏱ 10 мин жаттығу<ChevronRight strokeWidth={2.4} /></a>
          </div>
        </div>
        <i className="tc-bdiv" />
        <div className="tc-code"><small>Сыныпқа қосылу коды</small><b>{cls.code}</b></div>
        <span className="tc-qr">{qr && <img src={qr} alt={`QR-код: ${cls.code}`} />}</span>
      </motion.section>
      <Slot className="tc-bot" camera={{ position: [0, 1.4, 5.8], fov: 30 }} target={[0, 1.35, 0]} label="Робот қол бұлғап тұр"><group rotation-y={-0.2}><Robot pose="wave" face="joy" shadow={false} /></group></Slot>
      <div className="tc-g1">
        <section className="tc-card tc-mood">
          <h2>Сыныптың көңіл күйі</h2><small>{stats.n} анонимді жауап</small>
          <div className="tc-mb">
            <Slot className="tc-gem" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label="Позитивті"><EmotionGem emotion={stats.pos >= 50 ? 'joy' : 'calm'} scale={1.1} /></Slot>
            <div className="tc-big"><span>Позитивті</span><b>{stats.pos}%</b></div><i />
            <ul>{[['Позитивті', stats.pos, '#5FE3C0'], ['Бейтарап', stats.neu, '#6FC8FF'], ['Төмен', stats.low, '#A6DCFF']].map(([t, v, c]) => <li key={t}><em style={{ background: c }} />{t}<div><motion.i initial={{ width: 0 }} animate={{ width: `${v}%` }} style={{ background: c }} /></div><b>{v}%</b></li>)}</ul>
          </div>
        </section>
        <section className="tc-card tc-task">
          <h2>Тапсырмалар</h2>
          <div className="tc-tb">
            <Slot className="tc-clip" camera={{ position: [0, 0, 3.4], fov: 30 }} target={[0, 0, 0]} label="Тапсырмалар тізімі"><Clipboard badge={false} scale={1.05} /></Slot><i />
            <div><small>Аяқталу прогресі</small><div className="tc-tp"><div><motion.i initial={{ width: 0 }} animate={{ width: `${stats.done}%` }} /></div><b>{stats.done}%</b></div>
              <a href="#/teacher/assign" className="tc-pri" onClick={() => uiSound('tap')}><Plus strokeWidth={2.4} />Тапсырма беру</a></div>
          </div>
        </section>
      </div>
      <div className="tc-g2">
        <section className="tc-card tc-clar">
          <h2>Сабақ түсініктілігі</h2>
          <div className="tc-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.clar} margin={{ top: 36, right: 24, left: -6, bottom: 0 }}>
                <defs><linearGradient id="tcF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6FC8FF" stopOpacity={0.5} /><stop offset="1" stopColor="#BFE6FF" stopOpacity={0.05} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="#E0EBF2" />
                <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#C3D7E3' }} tick={{ fontSize: 13, fill: '#273B46' }} interval={0} />
                <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickFormatter={(v) => v + '%'} tick={{ fontSize: 12, fill: '#355566' }} tickLine={false} axisLine={false} />
                <Area type="monotone" dataKey="v" stroke="#3FB0F0" strokeWidth={3} fill="url(#tcF)" dot={{ r: 6, fill: '#fff', stroke: '#3FB0F0', strokeWidth: 3 }}>
                  <LabelList dataKey="v" position="top" offset={14} content={({ x, y, value }) => <g><rect x={x - 26} y={y - 40} width="52" height="28" rx="9" fill="#fff" /><text x={x} y={y - 21} textAnchor="middle" fontSize="15" fontWeight="700" fill="#12242E">{value}%</text></g>} />
                </Area>
              </AreaChart>
            </ResponsiveContainer>
            <Slot className="tc-bars" camera={{ position: [0, 0.4, 4.4], fov: 30 }} target={[0, 0.2, 0]} label="Өсу диаграммасы"><GrowthBars /></Slot>
          </div>
          {stats.clar.length > 0 && (
            <details className="tc-a11y">
              <summary>Мәтіндік кесте ({stats.clar.length} сабақ)</summary>
              <ul>{stats.clar.map(c => <li key={c.name}><span>{c.name}</span><b className="num">{c.v}%</b></li>)}</ul>
            </details>
          )}
        </section>
        <section className="tc-card tc-hard">
          <h2>Қиын тақырыптар</h2>
          <ol>{stats.hard.length ? stats.hard.map(([h, v], i) => <li key={h}><span>{i + 1}</span><div><p><b>{h}</b><em>{v}%</em></p><div><motion.i initial={{ width: 0 }} animate={{ width: `${v}%` }} /></div></div></li>) : <li className="tc-none">Жауап жеткіліксіз (≥5 ережесі)</li>}</ol>
          <Slot className="tc-books" camera={{ position: [0, 0.2, 4.0], fov: 30 }} target={[0, 0.05, 0]} label="Кітаптар"><Books /></Slot>
          <button className="tc-ai" onClick={insight} disabled={busy}><Sparkles strokeWidth={2} />{busy ? 'Талдап жатыр…' : 'ЖИ ұсыныс'}</button>
        </section>
      </div>
      <ReflectionCard lessons={cls.lessons || []} />
      <div style={{ marginTop: 20 }}>
        <TeacherRubricDesk />
      </div>
      <div style={{ marginTop: 20 }}>
        <RoleActivityView role="teacher" compact />
      </div>
      <AnimatePresence>{ai && <motion.section className="tc-card tc-ins" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><button onClick={() => setAi(null)} aria-label="Жабу"><X strokeWidth={2.4} /></button><Markdown text={ai} /></motion.section>}</AnimatePresence>
      <Modal open={proj} onClose={() => setProj(false)} title={`Сыныпқа қосылу · ${label(cls)}`} wide>
        <div className="tc-proj-box">
          {qr && <img src={qr} alt={`Сыныпқа қосылу QR-коды: ${cls.code}`} className="tc-proj-qr" />}
          <div className="tc-proj-info">
            <span className="eyebrow">Оқушыларға арналған код</span>
            <strong className="tc-proj-code">{cls.code}</strong>
            <p>Оқушылар телефон камерасымен QR-ды сканерлейді немесе «Сыныпқа қосылу» бөліміне осы 6 таңбалы кодты енгізеді.</p>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ================= 49: Сыныпты басқару =================
function Manage({ C, onCreate }) {
  const { toast } = useApp()
  const cls = C.cls, qr = useQR(cls?.code)
  const [topic, setTopic] = useState('Python')
  const rows = useMemo(() => (cls?.students || []).slice(0, 12).map((st, i) => ({ ...st, subj: ['Python', 'Логика', 'Алгоритмдер'][i % 3], pct: Math.min(100, Math.round(st.progress + (i % 3) * 7)) })), [cls])
  const shown = rows.filter(r => r.subj === topic).concat(rows.filter(r => r.subj !== topic)).slice(0, 8)
  const copy = async () => { try { await navigator.clipboard.writeText(cls.code) } catch { /* */ } toast('Код көшірілді', '📋', 'success'); uiSound('pop') }
  if (!cls) return <Pulse C={C} onCreate={onCreate} />
  return (
    <div className="tc">
      <style>{CSS}</style>
      <a href="#/teacher" className="tc-chip" onClick={() => uiSound('tap')}><Users strokeWidth={2} />Сынып пульсі</a>
      <h1 className="tc-h1">Сыныпты басқару</h1>
      <motion.section className="tc-mban" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <span className="tc-cloud" style={{ right: '-2%', bottom: '-10%', width: '24%', height: '50%' }} />
        <Slot className="tc-mbot" camera={{ position: [0, 1.4, 5.6], fov: 30 }} target={[0, 1.35, 0]} label="Робот қол бұлғап тұр"><group rotation-y={0.2}><Robot pose="wave" face="joy" shadow={false} /></group></Slot>
        <i className="tc-mdiv" />
        <div className="tc-mi">
          <h2><span>🎓</span>{label(cls)}</h2>
          <div className="tc-mc"><div><small>Қосылу коды</small><b>{cls.code}</b></div><i /><button onClick={copy}><Copy strokeWidth={2} />Кодты көшіру</button></div>
        </div>
        <span className="tc-qr big">{qr && <img src={qr} alt={`QR-код: ${cls.code}`} />}</span>
        <button className="tc-add" onClick={onCreate}><Plus strokeWidth={2.4} />Сынып қосу</button>
      </motion.section>
      <div className="tc-topics">
        {['Python', 'Логика', 'Алгоритмдер'].map(t => { const I = TOPIC_ICON[t]; return <button key={t} className={topic === t ? 'on' : ''} onClick={() => { setTopic(t); uiSound('tap') }}><I strokeWidth={2} />{t}</button> })}
        <a href="#/teacher/assign" className="tc-asg" onClick={() => uiSound('tap')}><ClipboardList strokeWidth={2} />Тапсырма беру<ChevronRight strokeWidth={2.4} /></a>
      </div>
      <section className="tc-table">
        <div className="tc-th"><span>Оқушы</span><span>Сабақ</span><span>Орындалуы</span></div>
        {shown.map((r, i) => { const I = TOPIC_ICON[r.subj]; return (
          <motion.div key={r.id} className="tc-tr" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
            <span className="tc-st"><Avatar name={r.name} boy={BOYS.test(r.name)} size={64} variant={i} /><b>{r.name}</b></span>
            <span><em className="tc-sub"><I strokeWidth={2} />{r.subj}</em></span>
            <span className="tc-pr"><div><motion.i initial={{ width: 0 }} animate={{ width: `${r.pct}%` }} /></div><b>{r.pct}%</b></span>
          </motion.div>
        ) })}
        {!shown.length && <p className="tc-none">Оқушылар әлі қосылмаған. Кодты немесе QR-ды оқушыларға беріңіз.</p>}
      </section>
    </div>
  )
}

// ================= 50: Тапсырма беру =================
const fmtDate = (d) => `${d.getFullYear()} жылғы ${d.getDate()} ${MONTHS[d.getMonth()]}`
function Assign({ C }) {
  const { s, set, toast } = useApp()
  const games = GAME_LIST.filter(g => ['empathy', 'detective', 'escape', 'team', 'memory', 'garden', 'perspective', 'roleplay'].includes(g.id))
  const [game, setGame] = useState('empathy')
  const [due, setDue] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10))
  const [busy, setBusy] = useState(false)
  const g = GAME_LIST.find(x => x.id === game)
  const DESC = { empathy: 'Басқалардың сезімін түсінуді және қолдауды үйрететін ойын', detective: 'Белгілер бойынша эмоцияны анықтау', escape: 'EQ тапсырмаларын шешіп, бөлмеден шығу', team: 'Бірге қолдау жоспарын құратын командалық миссия', memory: 'Эмоция карталарын жұптау', garden: 'Сезім гүлдерін өсіру', perspective: 'Жағдайды екі адамның көзімен көру', roleplay: 'ЖИ кейіпкерімен рөлдік диалог' }
  const NAME = { empathy: 'Эмпатия квесті' }
  const submit = async () => {
    setBusy(true)
    const title = NAME[game] || g.title
    try {
      if (C.active === 'INF7A2') set(x => { const c = x.classes?.[0] || demoClass(); return { ...x, classes: [{ ...c, tasks: [...c.tasks, { id: Date.now() + '', title, type: game, due, done: 0 }] }] } })
      else await api('/api/classes/task', { code: C.active, title, type: game, due })
      chime('win'); pop(0.5, 0.45); haptic(10); toast(`«${title}» тапсырмасы ${label(C.cls)} оқушыларына жіберілді`, '📝', 'success'); speak('Тапсырма тағайындалды!')
      location.hash = '/teacher'
    } catch (e) { toast(e.message || 'Қате', '⚠️') }
    setBusy(false)
  }
  return (
    <div className="tc">
      <style>{CSS}</style>
      <a href="#/teacher" className="tc-chip lg" onClick={() => uiSound('tap')}><span className="tc-layers">◈</span>Сынып пульсі<em>Мұғалім</em></a>
      <div className="tc-ah"><a href="#/teacher" className="tc-back" aria-label="Артқа"><ArrowLeft strokeWidth={2.4} /></a><h1>Тапсырма беру</h1></div>
      <motion.section className="tc-as" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
        <Slot className="tc-abot" camera={{ position: [0, 1.15, 6.6], fov: 30 }} target={[0, 1.05, 0]} label="Робот планшет ұстап нұсқап отыр"><group rotation-y={0.25}><Robot pose="teach" face="joy" shadow={false} hold={{ L: <Tablet position={[0, -0.18, 0.15]} rotation={[0.3, 0.5, 0]} /> }} /></group></Slot>
        <div className="tc-form">
          <label>Сынып</label>
          <div className="tc-sel"><Users strokeWidth={2} /><select value={C.active || ''} onChange={(e) => C.setActive(e.target.value)} aria-label="Сынып">{C.codes.map(c => <option key={c} value={c}>{c === C.active ? label(C.cls) : c}</option>)}</select><ChevronDown strokeWidth={2.4} /></div>
          <label>Тапсырма</label>
          <div className="tc-sel"><Gamepad2 strokeWidth={2} /><select value={game} onChange={(e) => { setGame(e.target.value); uiSound('tap') }} aria-label="Тапсырма">{games.map(x => <option key={x.id} value={x.id}>{NAME[x.id] || x.title}</option>)}</select><ChevronDown strokeWidth={2.4} /></div>
          <label>Мерзімі</label>
          <div className="tc-sel date"><CalendarDays strokeWidth={2} /><span>{fmtDate(new Date(due))}</span><input type="date" value={due} min={new Date().toISOString().slice(0, 10)} onChange={(e) => e.target.value && setDue(e.target.value)} aria-label="Мерзімі" /><CalendarDays strokeWidth={2} className="r" /></div>
        </div>
        <aside className="tc-prev">
          <span className="tc-pt"><Gamepad2 strokeWidth={2} />EQ ойындар</span>
          <Slot className="tc-portal" camera={{ position: [0, 0, 4.6], fov: 30 }} target={[0, -0.1, 0]} label={NAME[game] || g?.title}><HeartPortal /></Slot>
          <h3>{NAME[game] || g?.title}</h3><p>{DESC[game] || g?.desc}</p>
        </aside>
        <div className="tc-afoot"><a href="#/teacher" className="tc-sec" onClick={() => uiSound('tap')}>Бас тарту</a><motion.button className="tc-pri" onClick={submit} disabled={busy || !C.active} whileTap={{ scale: 0.98 }}>Тағайындау<ChevronRight strokeWidth={2.4} /></motion.button></div>
      </motion.section>
    </div>
  )
}

function CreateClass({ onClose, onDone }) {
  const { s, set, toast } = useApp()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    if (!name.trim()) return
    setBusy(true)
    try { const r = await api('/api/classes', { name: name.trim(), teacher: s.profile.name }); set(x => ({ ...x, teacherClasses: [r.cls.code, ...(x.teacherClasses || [])] })); toast('Сынып құрылды: ' + r.cls.code, '🏫', 'success'); onDone(r.cls.code) }
    catch { toast('Сервер қолжетімсіз — демо сыныппен жұмыс істеңіз', '⚠️') }
    setBusy(false)
  }
  return (
    <motion.div className="tc-mback" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <style>{CSS}</style>
      <motion.div className="tc-modal" initial={{ y: 20, scale: 0.97 }} animate={{ y: 0, scale: 1 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Сынып құру">
        <h2>Жаңа сынып</h2>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Мысалы: 7Б Информатика" onKeyDown={(e) => e.key === 'Enter' && go()} />
        <div><button className="tc-sec" onClick={onClose}>Бас тарту</button><button className="tc-pri" onClick={go} disabled={busy || !name.trim()}>Құру<ChevronRight strokeWidth={2.4} /></button></div>
      </motion.div>
    </motion.div>
  )
}

const CSS = `
.tc-cta2 { margin-left: 10px; background: linear-gradient(90deg, #169460, #1B6FB8) !important; color: #fff !important; }
.tc-proj-btn { margin-left: auto; display: inline-flex; align-items: center; gap: 7px; min-height: 44px; padding: 0 16px; border-radius: 999px; background: var(--surface); border: 1.5px solid var(--border-strong); color: var(--primary-soft-ink); font-weight: 800; font-size: 14px; }
.tc-proj-btn:hover { background: var(--primary-soft); }
.tc-proj-box { display: grid; grid-template-columns: auto 1fr; gap: 22px; align-items: center; padding: 8px 0; }
.tc-proj-qr { width: 240px; height: 240px; padding: 12px; border-radius: 22px; background: #fff; border: 2px solid var(--border-strong); image-rendering: pixelated; }
.tc-proj-code { display: block; margin-top: 6px; font-family: var(--ff-mono); font-size: 46px; font-weight: 900; letter-spacing: .12em; color: var(--primary-strong); }
.tc-proj-info p { margin: 10px 0 0; font-size: 15px; color: var(--ink-2); line-height: 1.5; }
.tc-a11y { margin-top: 8px; font-size: 13px; color: var(--ink-2); }
.tc-a11y summary { cursor: pointer; font-weight: 700; color: var(--primary-soft-ink); min-height: 36px; display: inline-flex; align-items: center; }
.tc-a11y ul { list-style: none; margin: 6px 0 0; padding: 8px 10px; border-radius: 12px; background: var(--surface-raised); border: 1px solid var(--border); display: grid; gap: 4px; }
.tc-a11y li { display: flex; justify-content: space-between; font-size: 13px; }
.tc-stage1 { margin-top: 18px; display: grid; grid-template-columns: 1.15fr 1fr; gap: 16px; align-items: start; }
@media (max-width: 900px) { .tc-stage1, .tc-proj-box { grid-template-columns: 1fr; justify-items: center; text-align: center; } }
.tc, .tc-mback { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.tc { position: relative; }
.tc-top { display: flex; align-items: center; gap: calc(28 * var(--u)); margin: calc(-22 * var(--u)) 0 0 calc(22 * var(--u)); } .tc-top h1, .tc-h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.tc-pick { position: relative; } .tc-pick > button { display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #D2EEFF; font-size: calc(26 * var(--u)); color: #12242E; } .tc-pick svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.tc-menu { position: absolute; left: 0; top: calc(100% + 6px); z-index: 20; width: 200px; padding: 6px; border-radius: 14px; background: #fff; box-shadow: 0 18px 40px -16px rgba(40, 117, 160,.45); } .tc-menu button { display: flex; justify-content: space-between; width: 100%; padding: 9px 10px; border-radius: 10px; font-size: 14px; font-weight: 600; color: #273B46; } .tc-menu button:hover { background: #EDF8FF; } .tc-menu svg { width: 16px; height: 16px; color: #22A060; }
.tc-demo { height: calc(42 * var(--u)); padding: 0 calc(20 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-weight: 600; font-size: calc(24 * var(--u)); }
.tc-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); pointer-events: none; }
.tc-ban { position: relative; display: flex; align-items: center; min-height: calc(208 * var(--u)); margin-top: calc(22 * var(--u)); padding: calc(22 * var(--u)) calc(26 * var(--u)) calc(22 * var(--u)) calc(34 * var(--u)); border-radius: calc(36 * var(--u)); overflow: hidden; background: linear-gradient(100deg, rgba(255,255,255,.88), rgba(232, 249, 255,.78) 50%, rgba(205,224,255,.84)); border: 1.5px solid var(--border); box-shadow: var(--shadow-1); }
.tc-ban-left { position: relative; z-index: 2; max-width: calc(540 * var(--u)); display: flex; flex-direction: column; gap: calc(16 * var(--u)); }
.tc-ban p { position: static; margin: 0; font-size: calc(28 * var(--u)); font-weight: 700; color: #12242E; line-height: 1.24; }
.tc-ctas { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.tc-cta { position: static; display: inline-flex; align-items: center; gap: 8px; min-height: 46px; padding: 0 18px; border-radius: 15px; color: #fff; font-size: 15.5px; font-weight: 700; background: linear-gradient(180deg, var(--primary-2), var(--primary)); box-shadow: 0 10px 22px -12px rgba(27, 111, 184,.7); white-space: nowrap; } .tc-cta svg { width: 18px; height: 18px; }
.tc-cta2 { margin-left: 0; }
.tc-bot { position: absolute; left: calc(595 * var(--u)); top: calc(-48 * var(--u)); width: calc(285 * var(--u)); height: calc(285 * var(--u)); pointer-events: none; }
.tc-bdiv { position: absolute; left: calc(886 * var(--u)); top: calc(46 * var(--u)); width: 2px; height: calc(116 * var(--u)); background: #D0E3EE; }
.tc-code { position: absolute; left: calc(910 * var(--u)); top: calc(50 * var(--u)); } .tc-code small { display: block; font-size: calc(18 * var(--u)); color: #273B46; } .tc-code b { display: inline-block; margin-top: calc(10 * var(--u)); padding: calc(8 * var(--u)) calc(34 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.8); font-family: var(--ff-display); font-size: calc(36 * var(--u)); font-weight: 800; color: #1E6286; letter-spacing: .03em; }
.tc-qr { position: absolute; right: calc(26 * var(--u)); top: calc(48 * var(--u)); width: calc(108 * var(--u)); height: calc(108 * var(--u)); border-radius: calc(16 * var(--u)); padding: calc(6 * var(--u)); background: #fff; border: 2px solid #B6E3FF; } .tc-qr img { width: 100%; height: 100%; image-rendering: pixelated; } .tc-qr.big { position: static; width: calc(150 * var(--u)); height: calc(150 * var(--u)); flex: none; }
.tc-bot { position: absolute; left: calc(530 * var(--u)); top: calc(-60 * var(--u)); width: calc(330 * var(--u)); height: calc(330 * var(--u)); }
.tc-card { position: relative; border-radius: calc(34 * var(--u)); padding: calc(22 * var(--u)) calc(26 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(243, 250, 255,.66)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.35); }
.tc-card h2 { font-family: var(--ff-display); font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; margin: 0; } .tc-card > small { font-size: calc(19 * var(--u)); color: #475B66; }
.tc-g1 { display: grid; grid-template-columns: calc(694 * var(--u)) 1fr; gap: calc(18 * var(--u)); margin-top: calc(22 * var(--u)); } .tc-g1 .tc-card { height: calc(240 * var(--u)); }
.tc-mb { display: flex; align-items: center; margin-top: calc(10 * var(--u)); } .tc-gem { width: calc(150 * var(--u)); height: calc(130 * var(--u)); flex: none; }
.tc-big span { display: block; font-size: calc(23 * var(--u)); font-weight: 600; color: #12242E; } .tc-big b { font-family: var(--ff-display); font-size: calc(54 * var(--u)); font-weight: 800; color: #3BA8EB; }
.tc-mb > i { width: 2px; height: calc(110 * var(--u)); background: #D6E6F0; margin: 0 calc(20 * var(--u)) 0 calc(36 * var(--u)); }
.tc-mb ul { flex: 1; list-style: none; margin: 0; padding: 0; display: grid; gap: calc(14 * var(--u)); } .tc-mb li { display: grid; grid-template-columns: calc(20 * var(--u)) calc(110 * var(--u)) 1fr calc(48 * var(--u)); align-items: center; gap: calc(8 * var(--u)); font-size: calc(19 * var(--u)); color: #12242E; }
.tc-mb li em { width: calc(16 * var(--u)); height: calc(16 * var(--u)); border-radius: 50%; } .tc-mb li > div { height: calc(14 * var(--u)); border-radius: 999px; background: #EAF3F8; overflow: hidden; } .tc-mb li i { display: block; height: 100%; border-radius: inherit; } .tc-mb li b { font-weight: 500; text-align: right; }
.tc-tb { display: flex; align-items: center; margin-top: calc(6 * var(--u)); } .tc-clip { width: calc(160 * var(--u)); height: calc(150 * var(--u)); flex: none; } .tc-tb > i { width: 2px; height: calc(120 * var(--u)); background: #D6E6F0; margin: 0 calc(20 * var(--u)); }
.tc-tb > div { flex: 1; } .tc-tb small { font-size: calc(19 * var(--u)); color: #12242E; } .tc-tp { display: flex; align-items: center; gap: calc(20 * var(--u)); margin-top: calc(10 * var(--u)); } .tc-tp > div { flex: 1; height: calc(16 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; } .tc-tp i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); } .tc-tp b { font-family: var(--ff-display); font-size: calc(24 * var(--u)); color: #12242E; }
.tc-pri, .tc-sec { white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); height: calc(52 * var(--u)); padding: 0 calc(30 * var(--u)); border-radius: calc(18 * var(--u)); font-size: calc(23 * var(--u)); font-weight: 500; }
.tc-pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 12px 24px -12px rgba(47, 157, 224,.7); } .tc-pri svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); } .tc-tb .tc-pri { width: 100%; margin-top: calc(22 * var(--u)); }
.tc-sec { background: rgba(255,255,255,.85); border: 1.5px solid #DCECF6; color: #12242E; }
.tc-g2 { display: grid; grid-template-columns: calc(672 * var(--u)) 1fr; gap: calc(18 * var(--u)); margin-top: calc(22 * var(--u)); } .tc-g2 .tc-card { min-height: calc(290 * var(--u)); }
.tc-chart { position: relative; height: calc(230 * var(--u)); padding-right: calc(150 * var(--u)); } .tc-bars { position: absolute; right: calc(-10 * var(--u)); bottom: 0; width: calc(170 * var(--u)); height: calc(180 * var(--u)); }
.tc-hard ol { list-style: none; margin: calc(14 * var(--u)) 0 0; padding: 0; width: calc(370 * var(--u)); display: grid; gap: calc(16 * var(--u)); } .tc-hard li { display: flex; align-items: center; gap: calc(20 * var(--u)); }
.tc-hard li > span { width: calc(44 * var(--u)); height: calc(44 * var(--u)); border-radius: calc(12 * var(--u)); display: grid; place-items: center; flex: none; background: #E6F6FF; font-weight: 700; color: #2F95CF; font-size: calc(20 * var(--u)); }
.tc-hard li > div { flex: 1; } .tc-hard p { display: flex; justify-content: space-between; margin: 0; font-size: calc(19 * var(--u)); } .tc-hard p b { font-weight: 500; color: #12242E; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .tc-hard p em { font-style: normal; font-weight: 600; }
.tc-hard li > div > div { height: calc(12 * var(--u)); margin-top: calc(8 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; } .tc-hard li i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); }
.tc-books { position: absolute; right: calc(12 * var(--u)); top: calc(70 * var(--u)); width: calc(170 * var(--u)); height: calc(170 * var(--u)); }
.tc-ai { position: absolute; right: calc(22 * var(--u)); top: calc(16 * var(--u)); display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 16px; border-radius: 999px; background: var(--primary-soft); color: var(--primary-soft-ink); font-size: 14.5px; font-weight: 700; } .tc-ai svg { width: 17px; height: 17px; }
.tc-ins { margin-top: 18px; font-size: 14px; } .tc-ins > button { position: absolute; right: 14px; top: 14px; } .tc-ins > button svg { width: 18px; height: 18px; }
.tc-none { font-size: 14px; color: #687D88; padding: 10px; }
.tc-empty { margin-top: 24px; padding: 30px; border-radius: 30px; background: rgba(255,255,255,.7); text-align: center; } .tc-empty p { font-size: 16px; color: #475B66; }
/* басқару */
.tc-chip { display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(56 * var(--u)); margin: calc(-62 * var(--u)) 0 0 calc(4 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(218, 241, 255,.85); color: #2F95CF; font-size: calc(26 * var(--u)); font-weight: 600; } .tc-chip svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.tc-chip.lg { height: calc(70 * var(--u)); background: rgba(255,255,255,.72); color: #12242E; font-family: var(--ff-display); font-weight: 700; } .tc-chip em { font-style: normal; height: calc(34 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-family: var(--ff-text); font-size: calc(19 * var(--u)); font-weight: 500; } .tc-layers { color: #46B1F0; font-size: calc(32 * var(--u)); }
.tc-h1 { margin: calc(18 * var(--u)) 0 0 calc(10 * var(--u)); }
.tc-mban { position: relative; display: flex; align-items: center; height: calc(250 * var(--u)); margin-top: calc(26 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(392 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden; background: linear-gradient(100deg, rgba(205,224,255,.85), rgba(232, 249, 255,.75) 45%, rgba(255,255,255,.82)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38); }
.tc-mbot { position: absolute; left: calc(40 * var(--u)); top: 0; width: calc(330 * var(--u)); height: calc(260 * var(--u)); }
.tc-mdiv { width: 2px; height: calc(170 * var(--u)); background: #D0E3EE; margin-right: calc(36 * var(--u)); }
.tc-mi h2 { display: flex; align-items: center; gap: calc(24 * var(--u)); font-family: var(--ff-display); font-size: calc(46 * var(--u)); font-weight: 800; color: #12242E; margin: 0; } .tc-mi h2 span { width: calc(70 * var(--u)); height: calc(70 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(218, 241, 255,.92); font-size: calc(36 * var(--u)); }
.tc-mc { display: flex; align-items: center; gap: calc(26 * var(--u)); margin-top: calc(18 * var(--u)); height: calc(110 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(32 * var(--u)); border-radius: calc(24 * var(--u)); background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); }
.tc-mc small { font-size: calc(19 * var(--u)); color: #273B46; } .tc-mc b { display: block; font-family: var(--ff-display); font-size: calc(50 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: .02em; } .tc-mc > i { width: 2px; height: calc(52 * var(--u)); background: #D6E6F0; }
.tc-mc button { display: inline-flex; align-items: center; gap: 10px; font-size: calc(22 * var(--u)); font-weight: 600; color: #2F95CF; } .tc-mc button svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.tc-mban .tc-qr.big { margin-left: auto; margin-top: calc(40 * var(--u)); }
.tc-add { position: absolute; right: calc(20 * var(--u)); top: calc(18 * var(--u)); display: inline-flex; align-items: center; gap: 10px; height: calc(52 * var(--u)); padding: 0 calc(28 * var(--u)); border-radius: 999px; background: #fff; color: #2F95CF; font-size: calc(22 * var(--u)); font-weight: 600; box-shadow: 0 8px 20px -12px rgba(60, 146, 190,.5); } .tc-add svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.tc-topics { display: flex; align-items: center; gap: calc(16 * var(--u)); margin-top: calc(26 * var(--u)); }
.tc-topics > button { display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(58 * var(--u)); padding: 0 calc(34 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #fff; font-size: calc(23 * var(--u)); font-weight: 600; color: #12242E; box-shadow: 0 8px 20px -14px rgba(60, 146, 190,.5); } .tc-topics > button svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #2F95CF; }
.tc-topics > button.on { color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); } .tc-topics > button.on svg { color: #fff; }
.tc-asg { margin-left: auto; display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(58 * var(--u)); padding: 0 calc(30 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(23 * var(--u)); background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .tc-asg svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.tc-table { margin-top: calc(24 * var(--u)); border-radius: calc(32 * var(--u)); overflow: hidden; background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.3); }
.tc-th, .tc-tr { display: grid; grid-template-columns: calc(370 * var(--u)) calc(310 * var(--u)) 1fr; align-items: center; padding: 0 calc(36 * var(--u)) 0 calc(42 * var(--u)); }
.tc-th { height: calc(58 * var(--u)); background: rgba(232, 245, 252,.75); font-size: calc(21 * var(--u)); font-weight: 700; color: #12242E; } .tc-tr { height: calc(65 * var(--u)); } .tc-tr + .tc-tr { border-top: 1.5px solid #E8F2F8; }
.tc-st { display: flex; align-items: center; gap: calc(28 * var(--u)); } .tc-st b { font-size: calc(23 * var(--u)); font-weight: 600; color: #12242E; } .tc-st > span { width: calc(58 * var(--u)) !important; height: calc(58 * var(--u)) !important; } .tc-st svg[viewBox="0 0 100 100"] { width: calc(58 * var(--u)); height: calc(58 * var(--u)); }
.tc-sub { display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(20 * var(--u)); border-radius: 999px; background: rgba(232, 245, 252,.95); font-style: normal; font-size: calc(19 * var(--u)); color: #12242E; } .tc-sub svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #2F95CF; }
.tc-pr { display: flex; align-items: center; gap: calc(36 * var(--u)); } .tc-pr > div { flex: 1; height: calc(18 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; } .tc-pr i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); } .tc-pr b { font-size: calc(23 * var(--u)); font-weight: 600; min-width: calc(60 * var(--u)); text-align: right; }
/* тапсырма */
.tc-ah { display: flex; align-items: center; gap: calc(30 * var(--u)); margin: calc(32 * var(--u)) 0 0 calc(18 * var(--u)); } .tc-ah h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(54 * var(--u)); color: #12242E; margin: 0; }
.tc-back { width: calc(64 * var(--u)); height: calc(64 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: rgba(255,255,255,.85); color: #12242E; } .tc-back svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.tc-as { position: relative; display: grid; grid-template-columns: calc(316 * var(--u)) calc(442 * var(--u)) 1fr; gap: calc(30 * var(--u)); height: calc(706 * var(--u)); margin-top: calc(30 * var(--u)); padding: calc(28 * var(--u)) calc(22 * var(--u)) 0 0; border-radius: calc(40 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.6), rgba(232, 247, 255,.5)); border: 1.5px solid rgba(255,255,255,.95); }
.tc-abot { height: calc(520 * var(--u)); margin-top: calc(40 * var(--u)); }
.tc-form { padding-top: calc(22 * var(--u)); } .tc-form label { display: block; margin: calc(26 * var(--u)) 0 calc(14 * var(--u)); font-size: calc(25 * var(--u)); font-weight: 700; color: #12242E; } .tc-form label:first-child { margin-top: calc(18 * var(--u)); }
.tc-sel { position: relative; display: flex; align-items: center; gap: calc(20 * var(--u)); height: calc(66 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(255,255,255,.85); border: 1.5px solid #D0E8F7; } .tc-sel > svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #2F95CF; flex: none; }
.tc-sel select { flex: 1; min-width: 0; height: 100%; border: 0; background: transparent; appearance: none; -webkit-appearance: none; font-size: calc(24 * var(--u)); color: #12242E; outline: none; cursor: pointer; font-family: inherit; }
.tc-sel.date span { flex: 1; font-size: calc(24 * var(--u)); color: #12242E; } .tc-sel.date input { position: absolute; inset: 0; opacity: 0; cursor: pointer; } .tc-sel .r { margin-left: auto; }
.tc-prev { border-radius: calc(32 * var(--u)); padding: calc(26 * var(--u)) calc(36 * var(--u)) 0; height: calc(482 * var(--u)); background: rgba(255,255,255,.65); border: 1.5px solid rgba(255,255,255,.95); }
.tc-pt { display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(50 * var(--u)); padding: 0 calc(20 * var(--u)); border-radius: 999px; background: rgba(218, 241, 255,.85); font-size: calc(23 * var(--u)); font-weight: 600; color: #2F95CF; } .tc-pt svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.tc-portal { height: calc(220 * var(--u)); margin-top: calc(6 * var(--u)); } .tc-prev h3 { font-family: var(--ff-display); font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; margin: calc(8 * var(--u)) 0 0; } .tc-prev p { font-size: calc(21 * var(--u)); color: #273B46; margin: calc(10 * var(--u)) 0 0; line-height: 1.45; }
.tc-afoot { position: absolute; left: calc(24 * var(--u)); right: calc(24 * var(--u)); bottom: calc(30 * var(--u)); display: flex; justify-content: flex-end; gap: calc(24 * var(--u)); padding-top: calc(28 * var(--u)); border-top: 1.5px solid #DFECF4; }
.tc-afoot .tc-sec, .tc-afoot .tc-pri { height: calc(72 * var(--u)); padding: 0 calc(54 * var(--u)); border-radius: calc(24 * var(--u)); font-size: calc(28 * var(--u)); } .tc-afoot .tc-pri { padding: 0 calc(58 * var(--u)); }
.tc-mback { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(208, 232, 245,.45); backdrop-filter: blur(8px); }
.tc-modal { width: min(420px, 92vw); padding: 24px; border-radius: 26px; background: #fff; box-shadow: 0 30px 70px -30px rgba(40, 117, 160,.55); } .tc-modal h2 { font-family: var(--ff-display); font-size: 24px; margin: 0; } .tc-modal input { width: 100%; height: 48px; margin-top: 14px; border-radius: 14px; border: 1.5px solid #D0E8F7; padding: 0 14px; font-size: 16px; outline: none; } .tc-modal > div { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; } .tc-modal .tc-pri, .tc-modal .tc-sec { height: 44px; font-size: 15px; padding: 0 18px; }
@media (max-width: 1023px) {
  .tc, .tc-mback { --u: 1px; }
  .tc-top { margin: 4px 0 0; gap: 10px; flex-wrap: wrap; } .tc-top h1, .tc-h1, .tc-ah h1 { font-size: 26px; } .tc-pick > button { height: 38px; font-size: 14px; } .tc-demo { height: 28px; font-size: 12px; }
  .tc-ban { height: auto; flex-direction: column; align-items: stretch; padding: 16px; gap: 10px; border-radius: 24px; } .tc-ban p, .tc-cta, .tc-code, .tc-qr { position: static; } .tc-ban p { font-size: 17px; } .tc-cta { align-self: flex-start; height: 42px; font-size: 14px; padding: 0 16px; } .tc-cta svg { width: 18px; height: 18px; }
  .tc-bdiv, .tc-bot { display: none; } .tc-code small { font-size: 12px; } .tc-code b { font-size: 24px; padding: 6px 18px; } .tc-qr { width: 90px; height: 90px; align-self: flex-end; margin-top: -90px; }
  .tc-g1, .tc-g2 { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; } .tc-g1 .tc-card, .tc-g2 .tc-card { height: auto; } .tc-card { padding: 14px; border-radius: 22px; } .tc-card h2 { font-size: 18px; } .tc-card > small { font-size: 12px; }
  .tc-mb { flex-wrap: wrap; } .tc-gem { width: 90px; height: 90px; } .tc-big span { font-size: 14px; } .tc-big b { font-size: 32px; } .tc-mb > i { display: none; } .tc-mb ul { flex: 1 1 100%; gap: 8px; margin-top: 8px; } .tc-mb li { grid-template-columns: 12px 80px 1fr 40px; font-size: 13px; } .tc-mb li em { width: 10px; height: 10px; } .tc-mb li > div { height: 8px; }
  .tc-clip { width: 90px; height: 90px; } .tc-tb > i { display: none; } .tc-tb small { font-size: 12px; } .tc-tp > div { height: 10px; } .tc-tp b { font-size: 16px; }
  .tc-pri, .tc-sec { height: 44px; font-size: 14px; padding: 0 16px; } .tc-pri svg { width: 18px; height: 18px; }
  .tc-chart { height: 200px; padding-right: 0; } .tc-bars { display: none; } .tc-hard ol { width: auto; gap: 10px; } .tc-hard li > span { width: 30px; height: 30px; font-size: 13px; } .tc-hard p { font-size: 13px; } .tc-hard li > div > div { height: 8px; } .tc-books { display: none; } .tc-ai { position: static; margin-top: 10px; height: 34px; font-size: 13px; }
  .tc-chip { margin: 4px 0 0; height: 38px; font-size: 14px; } .tc-chip svg { width: 18px; height: 18px; } .tc-chip.lg { height: 42px; } .tc-chip em { height: 24px; font-size: 12px; } .tc-h1 { margin: 10px 0 0; }
  .tc-mban { height: auto; flex-wrap: wrap; padding: 16px; gap: 10px; border-radius: 24px; } .tc-mbot, .tc-mdiv { display: none; } .tc-mi h2 { font-size: 22px; gap: 10px; } .tc-mi h2 span { width: 40px; height: 40px; font-size: 20px; }
  .tc-mc { height: auto; padding: 10px 14px; gap: 10px; flex-wrap: wrap; } .tc-mc small { font-size: 12px; } .tc-mc b { font-size: 28px; } .tc-mc > i { display: none; } .tc-mc button { font-size: 14px; } .tc-mc button svg { width: 18px; height: 18px; }
  .tc-mban .tc-qr.big { width: 100px; height: 100px; margin: 0; } .tc-add { position: static; height: 38px; font-size: 13px; padding: 0 14px; } .tc-add svg { width: 16px; height: 16px; }
  .tc-topics { flex-wrap: wrap; gap: 8px; margin-top: 12px; } .tc-topics > button { height: 40px; font-size: 13px; padding: 0 14px; gap: 6px; } .tc-topics > button svg { width: 18px; height: 18px; } .tc-asg { margin: 0; width: 100%; justify-content: center; height: 44px; font-size: 14px; } .tc-asg svg { width: 18px; height: 18px; }
  .tc-th, .tc-tr { grid-template-columns: 1.2fr 1fr 1fr; padding: 0 10px; } .tc-th { height: 40px; font-size: 12px; } .tc-tr { height: 56px; } .tc-st { gap: 8px; } .tc-st b { font-size: 13px; } .tc-st > span { width: 36px !important; height: 36px !important; } .tc-st svg[viewBox="0 0 100 100"] { width: 36px; height: 36px; }
  .tc-sub { height: 26px; font-size: 11px; padding: 0 8px; gap: 4px; } .tc-sub svg { width: 14px; height: 14px; } .tc-pr { gap: 6px; } .tc-pr > div { height: 8px; } .tc-pr b { font-size: 12px; min-width: 30px; }
  .tc-ah { margin: 10px 0 0; gap: 10px; } .tc-back { width: 40px; height: 40px; }
  .tc-as { grid-template-columns: 1fr; height: auto; padding: 14px 14px 90px; gap: 10px; border-radius: 24px; } .tc-abot { display: none; } .tc-form label { font-size: 15px; margin: 12px 0 6px; } .tc-sel { height: 50px; gap: 10px; padding: 0 14px; } .tc-sel > svg { width: 20px; height: 20px; } .tc-sel select, .tc-sel.date span { font-size: 15px; }
  .tc-prev { height: auto; padding: 14px 14px 16px; border-radius: 22px; } .tc-pt { height: 34px; font-size: 13px; } .tc-pt svg { width: 18px; height: 18px; } .tc-portal { height: 170px; } .tc-prev h3 { font-size: 18px; } .tc-prev p { font-size: 13px; }
  .tc-afoot { left: 14px; right: 14px; bottom: 14px; gap: 8px; padding-top: 12px; } .tc-afoot .tc-sec, .tc-afoot .tc-pri { flex: 1; height: 48px; font-size: 15px; padding: 0 12px; border-radius: 16px; }
}
`
