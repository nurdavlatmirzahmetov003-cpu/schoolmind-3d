// 46–47-блоктар: Ата-ана кабинеті (09-parent-01) және өтінімдерді мақұлдау (09-parent-02) + ескертулер мен ұсыныстар
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, CartesianGrid } from 'recharts'
import { ChevronRight, CheckCircle2, Check, X, FileText, Bell, ShieldAlert, Phone, Lock, ArrowLeft, BookOpen, MessageSquare, Clock, Award, Activity, MessageCircleHeart, TrendingUp } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import RoleGradeJournal from '../components/RoleGradeJournal'
import RoleActivityView from '../components/RoleActivityView'
import { RoleDashboardHero, FeatureEntryCard, PageBackBar } from '../components/AyalaDashboardKit'
import { genitive } from '../lib/kazakh'
import { moodSeries, distribution } from './Diary'
import { EMOTIONS } from '../lib/emotions'
import { api } from '../lib/api'
import { HELPLINES } from '../../shared/safety.js'
import { LESSONS } from '../data/lessons'
import { speak } from '../lib/voice'
import { uiSound, chime, haptic, pop } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Shield, CalendarBell, GlassHeart } from '../three/library/Parent3D'

const CAT = { suicide: 'Өзіне қол жұмсау ойы', selfharm: 'Өзіне зиян келтіру', abuse: 'Зорлық-зомбылық белгісі', danger: 'Қауіпті жағдай', distress: 'Қатты күйзеліс', bullying: 'Буллинг', runaway: 'Үйден кету ойы', blocked: 'Қауіпті тақырып', manual: 'Қолмен хабарлама' }
const TIPS = {
  sadness: 'Балаңызбен кешке 10 минут телефонсыз сөйлесіңіз. «Бүгін саған не қиын болды?» деп сұраңыз, кеңес бермей тыңдаңыз.',
  anxiety: 'Сабақ жүктемесін бірге жоспарлаңыз. Нәтижеге емес, күш-жігерге мақтау айтыңыз.',
  anger: 'Ашу кезінде емес, тынышталғаннан кейін сөйлесіңіз. Сезімді атауға көмектесіңіз: «Сен ренжіген сияқтысың».',
  joy: 'Баланың қуанышын бөлісіңіз, жетістігін атап өтіңіз — бұл сенімді нығайтады.',
  calm: 'Тұрақты күн тәртібін сақтаңыз, бірге серуендеңіз.',
  fear: 'Қорқынышын келемеждемеңіз. Қауіпсіз екенін сездіріп, бірге шешім іздеңіз.',
  disappointment: 'Сәтсіздік — оқудың бөлігі екенін өз тәжірибеңізбен бөлісіңіз.',
  surprise: 'Жаңа тәжірибе туралы сұраңыз, қызығушылығын қолдаңыз.',
}
const FACES = ['😣', '🙁', '😐', '🙂', '😊']
const GEN = (n) => genitive(n)

function useAlerts() {
  const { s, set } = useApp()
  const [server, setServer] = useState([])
  useEffect(() => { api('/api/alerts').then(r => setServer(r.alerts || [])).catch(() => {}) }, [])
  const alerts = useMemo(() => [...s.alerts, ...server.filter(a => !s.alerts.some(b => b.excerpt === a.excerpt))].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 30), [s.alerts, server])
  const seen = (id) => { set(x => ({ ...x, alerts: x.alerts.map(a => a.id === id ? { ...a, seen: true } : a) })); setServer(v => v.map(a => a.id === id ? { ...a, seen: true } : a)); api('/api/alerts/seen', { id }).catch(() => {}) }
  return { alerts, seen }
}

export default function Parent({ sub, param1 }) {
  if (sub === 'journal') {
    return (
      <div className="max-w-[1220px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/parent" backLabel="Ата-ана беті" title="Баға журналы" subtitle="Расталған балаңыздың жарияланған бағалары мен пікірлері" />
        <RoleGradeJournal role="parent" />
      </div>
    )
  }
  if (sub === 'activity') {
    return (
      <div className="max-w-[1220px] mx-auto space-y-4 pb-12">
        <PageBackBar backHref="#/parent" backLabel="Ата-ана беті" title="Оқушы әрекеті" subtitle="Кіру, сабақ қадамдары және оқушы рұқсатымен бөлісілген деректер" />
        <RoleActivityView role="parent" initialStudentId={param1 || ''} />
      </div>
    )
  }
  if (sub === 'requests' || sub === 'alerts') return <Requests tab={sub} />
  if (sub === 'tips') return <Tips />
  return <ParentDashboard />
}

function ParentDashboard() {
  const { s } = useApp()
  const { alerts } = useAlerts()
  const child = s.profile.childName || 'Әсел Нұрлан'
  const urgent = alerts.filter(a => !a.seen && a.level === 'high').length
  const doneLessons = Object.values(s.learn || {}).filter(l => l.done).length

  return (
    <div className="max-w-[1140px] mx-auto space-y-6 pb-12">
      <RoleDashboardHero
        badge="Ата-ана кеңістігі · Ayala AI"
        title={`Қош келдіңіз, ${s.profile?.name || 'Ата-ана'}!`}
        subtitle={`${GEN(child)} расталған оқу үлгерімін, жарияланған бағаларын және рұқсатпен бөлісілген белсенділігін бақылаңыз.`}
        mascot="psy"
        stats={[
          { label: 'Расталған бала', value: child },
          { label: 'Өтілген сабақ', value: `${doneLessons}/${LESSONS.length}` },
        ]}
        action={(
          <a href="#/parent/journal" onClick={() => uiSound('open')} className="btn btn-primary">
            <Award size={18} /> Баға журналын ашу
          </a>
        )}
      />

      {urgent > 0 && (
        <a href="#/parent/alerts" onClick={() => uiSound('tap')} className="status-banner status-banner--danger flex items-center justify-between">
          <span className="inline-flex items-center gap-2 font-extrabold">
            <ShieldAlert size={18} /> Назар аударыңыз: {urgent} маңызды ескерту бар
          </span>
          <ChevronRight size={18} />
        </a>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <FeatureEntryCard
          href="#/parent/tips"
          icon={TrendingUp}
          title="Баламның үлгерімі"
          subtitle="Апталық оқу қорытындысы, үй тапсырмалары, көңіл күй жиынтығы және отбасылық кеңестер."
          count={`${doneLessons}/${LESSONS.length} сабақ`}
          actionLabel="Үлгерімді көру"
          featured
        />
        <FeatureEntryCard
          href="#/parent/journal"
          icon={Award}
          title="Баға журналы"
          subtitle="Тек мұғалім жариялаған ресми бағалар, критерий балдары және үлгерім есебі (PDF)."
          status="Расталған бала"
          actionLabel="Журналды ашу"
          tone="emerald"
        />
        <FeatureEntryCard
          href="#/parent/activity"
          icon={Activity}
          title="Оқушы әрекеті"
          subtitle="Сабаққа қатысу, тапсырма тапсыру тарихы, рұқсатпен бөлісілген сұрақтар және мадақтау жіберу."
          status="Жеке шекара сақталған"
          actionLabel="Әрекетті қарау"
          tone="blue"
        />
        <FeatureEntryCard
          href="#/messages"
          icon={MessageCircleHeart}
          title="Хабарламалар"
          subtitle="Сынып жетекшісімен және информатика мұғалімімен қауіпсіз байланыс."
          actionLabel="Хаттарды ашу"
          tone="violet"
        />
      </div>
    </div>
  )
}

// ================= 46: Кабинет =================
function Cabinet() {
  const { s } = useApp()
  const { alerts } = useAlerts()
  const child = s.profile.childName || s.profile.name || 'Бала'
  const shared = s.sharing?.parent !== false
  const series = useMemo(() => { let last = 3; return moodSeries(s.diary, 7).map(p => { if (p.value !== null) last = Math.max(1, Math.min(5, p.value)); return { ...p, v: last } }) }, [s.diary])
  const urgent = alerts.filter(a => !a.seen && a.level === 'high').length
  const pending = (s.withdrawRequests || []).filter(w => w.status === 'pending').length
  return (
    <div className="pa">
      <style>{CSS}</style>
      <div className="pa-top"><motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Ата-ана кабинеті</motion.h1></div>
      {/* Басым ақпарат: баланың келесі қадамы, үй тапсырмасы және мұғалім кері байланысы */}
      <section className="pa-prior" aria-label="Баланың оқу басымдықтары">
        <article className="pa-pitem">
          <span className="pa-pic"><BookOpen size={18} /></span>
          <div>
            <small>Келесі қадам</small>
            <b>Информатика · 8-сынып (for циклі)</b>
            <span>Аяқталған сабақтар: {Object.values(s.learn || {}).filter(l => l.done).length}/{LESSONS.length} · белсенділік {s.streak} күн</span>
          </div>
        </article>
        <article className="pa-pitem">
          <span className="pa-pic warn"><Clock size={18} /></span>
          <div>
            <small>Үй тапсырмасы · Демо үлгі</small>
            <b>Оқулық бойынша 2 есеп (§4.2)</b>
            <span>Келесі сабаққа дейін · сервер дерегі 7–8 кезеңде қосылады</span>
          </div>
        </article>
        <article className="pa-pitem">
          <span className="pa-pic ok"><MessageSquare size={18} /></span>
          <div>
            <small>Мұғалім кері байланысы · Демо үлгі</small>
            <b>«Сабақта белсенді, логикасы жақсы»</b>
            <span>{GEN(child)} жарияланған бағасы төмендегі журналда көрінеді</span>
          </div>
        </article>
      </section>
      <div className="pa-ban-wrap">
        <motion.section className="pa-ban" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <span className="pa-cloud" style={{ right: '2%', top: '20%', width: '24%', height: '40%' }} />
          <p>{GEN(child)}<br />эмоциялық әл-ауқатын бірге<br />қолдаңыз</p>
          <a href="#/parent/tips" className="pa-cta" onClick={() => uiSound('tap')}>Бірге қолдау көрсету<ChevronRight strokeWidth={2.4} /></a>
        </motion.section>
        <Slot className="pa-bot" camera={{ position: [0, 1.45, 5.6], fov: 30 }} target={[0, 1.4, 0]} label="Робот қол бұлғап тұр"><group rotation-y={-0.25}><Robot pose="wave" face="joy" shadow={false} onPoke={() => speak(`${child} бүгін жақсы күйде. Бірге қолдайық!`)} /></group></Slot>
      </div>
      {urgent > 0 && <a href="#/parent/alerts" className="pa-urgent"><ShieldAlert strokeWidth={2} /><b>Назар аударыңыз: {urgent} маңызды ескерту</b><span>Балаңызбен сабырлы түрде сөйлесіңіз</span><ChevronRight strokeWidth={2.4} /></a>}
      <div className="pa-grid">
        <motion.section className="pa-card pa-mood" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="pa-mh"><h2>Апталық көңіл күй</h2><span className={`pa-perm ${shared ? '' : 'off'}`}>{shared ? <CheckCircle2 fill="#22C55E" color="#fff" strokeWidth={2.4} /> : <Lock strokeWidth={2.2} />}{shared ? 'Рұқсат берілген' : 'Рұқсат жоқ'}</span></div>
          {shared ? (
            <div className="pa-chart">
              <div className="pa-faces">{[...FACES].reverse().map(f => <span key={f}>{f}</span>)}</div>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 12, right: 22, left: 0, bottom: 0 }}>
                  <defs><linearGradient id="paFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7BCDFF" stopOpacity={0.45} /><stop offset="1" stopColor="#CCECFF" stopOpacity={0.05} /></linearGradient></defs>
                  <CartesianGrid vertical={false} stroke="#E0EBF2" />
                  <XAxis dataKey="day" tickLine={false} axisLine={{ stroke: '#C3D7E3' }} tick={{ fontSize: 16, fill: '#273B46' }} />
                  <YAxis domain={[1, 5]} hide />
                  <Area type="monotone" dataKey="v" stroke="#4FB2F0" strokeWidth={3} fill="url(#paFill)" dot={{ r: 7, fill: '#fff', stroke: '#66BBF0', strokeWidth: 2.5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="pa-off">Оқушы көңіл күй графигін бөлісуді өшірген — бұл баланың құқығы. Сенімге негізделген әңгіме құрыңыз.</p>}
          {shared && (
            <details className="pa-a11y">
              <summary>Апталық қысқаша қорытынды және кесте (қолжетімді балама)</summary>
              <p>Соңғы 7 күндегі орташа көңіл күй деңгейі: <b>{(series.reduce((a, b) => a + b.v, 0) / Math.max(1, series.length)).toFixed(1)} / 5</b>.</p>
              <div className="pa-a11y-row">{series.map(p => <span key={p.day}><b>{p.day}</b>: {p.v}/5</span>)}</div>
            </details>
          )}
          <p className="pa-priv"><Lock strokeWidth={2} />Күнделік мәтіні мен чаттар көрсетілмейді — тек жинақталған көңіл күй.</p>
        </motion.section>
        <motion.section className="pa-card pa-alert" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14 }}>
          <h2>Ескертулер</h2>
          <div className="pa-ai">
            <Slot className="pa-cal" camera={{ position: [0, 0, 3.6], fov: 30 }} target={[0, 0, 0]} label="Күнтізбе мен қоңырау"><CalendarBell /></Slot>
            <i />
            <div><b>Апта қорытындысы дайын.</b><a href="#/parent/tips" onClick={() => uiSound('tap')}>Мәлімет<ChevronRight strokeWidth={2.4} /></a></div>
          </div>
        </motion.section>
      </div>
      <div className="pa-links">
        <a href="#/parent/tips" onClick={() => uiSound('tap')}><Slot className="pa-li" camera={{ position: [0, 0, 4.4], fov: 30 }} target={[0, 0, 0]} label="Қалқан"><Shield /></Slot><i /><div><b>Ұсыныстар</b><span>{GEN(child)} көңіл күйін қолдауға арналған ұсыныстар</span></div><ChevronRight strokeWidth={2.4} /></a>
        <a href="#/parent/requests" onClick={() => uiSound('tap')}><Slot className="pa-li" camera={{ position: [0, 0, 4.4], fov: 30 }} target={[0, 0, 0]} label="Жүрек"><GlassHeart scale={0.85} color="#8FC8FF" /></Slot><i /><div><b>Өтінімдер{pending ? <em>{pending}</em> : null}</b><span>Бірге пайдалану мүмкіндіктеріне арналған өтінімдерді басқару</span></div><ChevronRight strokeWidth={2.4} /></a>
      </div>
      <div style={{ marginTop: 20 }}>
        <RoleGradeJournal role="parent" />
      </div>
      <div style={{ marginTop: 20 }}>
        <RoleActivityView role="parent" compact />
      </div>
    </div>
  )
}

// ================= 47: Өтінімдер / Ескертулер =================
function Requests({ tab: tab0 }) {
  const { s, set, toast } = useApp()
  const { alerts, seen } = useAlerts()
  const [tab, setTab] = useState(tab0 === 'alerts' ? 'alerts' : 'req')
  const [tg, setTg] = useState(() => { try { return localStorage.getItem('sezim_parent_tg') || '' } catch { return '' } })
  const child = s.profile.childName || s.profile.name || 'Бала'
  const reqs = s.withdrawRequests || []
  const cur = reqs.find(w => w.status === 'pending')
  const decide = (id, status) => {
    set(x => ({ ...x, withdrawRequests: (x.withdrawRequests || []).map(w => w.id === id ? { ...w, status } : w) }))
    haptic(10)
    if (status === 'approved') { chime('win'); pop(0.5, 0.45); speak('Өтінім мақұлданды.') } else { chime('tap'); speak('Өтінімнен бас тартылды. Балаңызбен себебін талқылаңыз.') }
    toast(status === 'approved' ? 'Өтінім мақұлданды' : 'Өтінім қабылданбады', status === 'approved' ? '✅' : 'ℹ️')
  }
  const testNotify = async () => {
    try { localStorage.setItem('sezim_parent_tg', tg) } catch { /* */ }
    try { await api('/api/alerts/notify', { chatId: tg, student: child }); toast('Тест хабарлама жіберілді!', '🔔', 'success') } catch { toast('Жергілікті хабарлама тіркелді (демо)', '🔔') }
  }
  return (
    <div className="pa">
      <style>{CSS}</style>
      <div className="pa-top"><a href="#/parent" className="pa-back" aria-label="Кабинетке қайту" onClick={() => uiSound('tap')}><ArrowLeft strokeWidth={2.4} /></a><motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Ата-ана кабинеті</motion.h1></div>
      <motion.section className="pa-ban sm" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <span className="pa-cloud" style={{ right: '2%', top: '20%', width: '24%', height: '40%' }} />
        <p>{GEN(child)} өтініштерін<br />қарап, шешім қабылдаңыз.</p>
      </motion.section>
      <Slot className="pa-bot sm" camera={{ position: [0, 1.45, 5.6], fov: 30 }} target={[0, 1.4, 0]} label="Робот қол бұлғап тұр"><group rotation-y={-0.25}><Robot pose="wave" face="joy" shadow={false} /></group></Slot>
      <div className="pa-tabs" role="tablist">
        {[['req', 'Өтінімдер', FileText], ['alerts', 'Ескертулер', Bell]].map(([k, t, I]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); uiSound('tap') }}>
            {tab === k && <motion.span layoutId="pa-tab" className="pa-tabbg" />}<I strokeWidth={1.9} /><span>{t}</span>{k === 'alerts' && alerts.some(a => !a.seen) && <em />}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        {tab === 'req' ? (
          <motion.section key="r" className="pa-req" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Slot className="pa-sh" camera={{ position: [0, 0, 4.6], fov: 30 }} target={[0, 0, 0]} label="Қалқан мен монета"><Shield coin scale={1.1} /></Slot>
            <i className="pa-vr" />
            {cur || reqs[0] ? (() => { const w = cur || reqs[0]; return (
              <div className="pa-rq">
                <h2>Демо өтінім</h2>
                <div className="pa-rw"><span className="pa-who"><Avatar name={w.student || child} size={78} variant={1} /><b>{w.student || child}</b></span><i /><span className="pa-amt"><svg viewBox="0 0 40 40" aria-hidden><g fill="none" stroke="#46B1F0" strokeWidth="2.6">{[28, 22, 16].map(y => <ellipse key={y} cx="22" cy={y} rx="12" ry="4.5" />)}<path d="M10 16v12M34 16v12" /><ellipse cx="13" cy="20" rx="9" ry="3.5" /><path d="M4 20v8c0 2 4 3.5 9 3.5" /></g></svg><b>{w.coins} тиын</b></span></div>
                <span className="pa-tag">ДЕМО · НАҚТЫ ТӨЛЕМ ЕМЕС</span>
                {w.status === 'pending' ? (
                  <div className="pa-dec">
                    <motion.button className="ok" onClick={() => decide(w.id, 'approved')} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><Check strokeWidth={2.8} />Мақұлдау</motion.button>
                    <motion.button className="no" onClick={() => decide(w.id, 'declined')} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><X strokeWidth={2.6} />Қабылдамау</motion.button>
                  </div>
                ) : <p className={`pa-st ${w.status}`}>{w.status === 'approved' ? '✓ Мақұлданды' : '✕ Қабылданбады'} · {new Date(w.date).toLocaleString('kk-KZ')}</p>}
                {reqs.length > 1 && <details className="pa-more"><summary>Барлық өтінімдер ({reqs.length})</summary>{reqs.map(r => <div key={r.id}><span>{r.coins} тиын · {r.dest}</span><em className={r.status}>{r.status === 'approved' ? 'Мақұлданды' : r.status === 'declined' ? 'Қабылданбады' : 'Күтуде'}</em></div>)}</details>}
              </div>
            ) })() : <div className="pa-rq"><h2>Өтінім жоқ</h2><p className="pa-none">Бала «Жетістіктер → Бонус картасы → Демо өтінім» батырмасын басқанда, өтінім осында түседі.</p></div>}
          </motion.section>
        ) : (
          <motion.section key="a" className="pa-alerts" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="pa-ah"><div><h2><ShieldAlert strokeWidth={2} />Қауіпсіздік ескертулері</h2><p>Чатта, сканерде немесе дауыста қауіп белгісі байқалса, осында түседі. Мәтін толық көрсетілмейді.</p></div>
              <div className="pa-tg"><input value={tg} onChange={(e) => setTg(e.target.value)} placeholder="Telegram Chat ID (міндетті емес)" aria-label="Telegram Chat ID" /><button onClick={testNotify}><Bell strokeWidth={2} />Тест</button></div></div>
            <div className="pa-al">
              {alerts.length ? alerts.map(a => (
                <div key={a.id} className={`pa-a ${a.level} ${a.seen ? 'seen' : ''}`}>
                  <span className="pa-lv">{a.level === 'high' ? 'ЖОҒАРЫ' : 'ОРТАША'}</span>
                  <div><b>{CAT[a.category] || 'Алаңдатарлық белгі'}</b><small>{a.student} · {new Date(a.date).toLocaleString('kk-KZ')}</small></div>
                  {!a.seen && <button onClick={() => seen(a.id)}><Check strokeWidth={2.6} />Көрдім</button>}
                </div>
              )) : <p className="pa-none">🛡️ Ескерту жоқ. Барлығы жақсы — жүйе үнемі қадағалап тұрады.</p>}
            </div>
            <div className="pa-help">{HELPLINES.map(h => <a key={h.num} href={`tel:${h.num}`}><Phone strokeWidth={2} /><b>{h.num}</b><span>{h.title}</span></a>)}</div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}

// ================= Ұсыныстар =================
function Tips() {
  const { s } = useApp()
  const child = s.profile.childName || s.profile.name || 'Бала'
  const week = s.diary.filter(e => Date.now() - new Date(e.date) < 7 * 86400000)
  const dist = distribution(week).sort((a, b) => b.value - a.value)
  const n = week.length || 1
  return (
    <div className="max-w-[1140px] mx-auto space-y-5 pb-12">
      <PageBackBar backHref="#/parent" backLabel="Ата-ана беті" title="Баламның үлгерімі" subtitle={`${child} · апталық оқу қорытындысы және отбасылық кеңестер`} />
      <div className="pa">
        <style>{CSS}</style>
        <section className="pa-tips">
          <div className="pa-dist">{dist.length ? dist.map(d => <div key={d.key}><span>{EMOTIONS[d.key].emoji} {d.name}</span><div><motion.i initial={{ width: 0 }} animate={{ width: `${Math.round(d.value / n * 100)}%` }} style={{ background: d.color }} /></div><b>{Math.round(d.value / n * 100)}%</b></div>) : <p className="pa-none">Бұл аптада жазба аз.</p>}</div>
          <div className="pa-tl">{dist.slice(0, 3).map(d => <article key={d.key}><b>{EMOTIONS[d.key].emoji} {d.name} байқалса</b><p>{TIPS[d.key]}</p></article>)}</div>
          <div className="pa-prog"><b>{child}: даму көрсеткіштері</b><span>🎮 Аяқталған ойындар: {Object.values(s.games).filter(g => g?.done).length}</span><span>💻 Информатика: {Object.values(s.learn).filter(l => l.done).length}/{LESSONS.length}</span><span>🧘 Тыныс жаттығулары: {s.diary.filter(d => d.source === 'calm').length}</span><span>🔥 Белсенділік: {s.streak} күн</span></div>
        </section>
      </div>
    </div>
  )
}

const CSS = `
.pa { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; }
.pa-top { display: flex; align-items: center; gap: calc(22 * var(--u)); margin: calc(-22 * var(--u)) 0 0 calc(22 * var(--u)); }
.pa-top h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.pa-demo { height: calc(38 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-weight: 600; font-size: calc(22 * var(--u)); }
.pa-back { width: calc(52 * var(--u)); height: calc(52 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; background: rgba(220, 242, 255,.92); color: #2F95CF; } .pa-back svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.pa-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); pointer-events: none; }
.pa-ban-wrap { position: relative; margin-top: calc(24 * var(--u)); }
.pa-ban { position: relative; min-height: calc(210 * var(--u)); padding: calc(26 * var(--u)) calc(42 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden; background: linear-gradient(100deg, rgba(255,255,255,.86), rgba(232, 249, 255,.78) 50%, rgba(205,224,255,.84)); border: 1.5px solid var(--border); box-shadow: var(--shadow-1), inset 0 1px 0 #fff; }
.pa-ban.sm { height: calc(196 * var(--u)); display: flex; align-items: center; margin-top: calc(24 * var(--u)); }
.pa-ban p { position: relative; margin: 0; font-size: calc(32 * var(--u)); color: #12242E; line-height: 1.12; }
.pa-cta { position: relative; display: inline-flex; align-items: center; gap: calc(22 * var(--u)); height: calc(50 * var(--u)); margin-top: calc(14 * var(--u)); padding: 0 calc(38 * var(--u)); border-radius: calc(16 * var(--u)); color: #fff; font-size: calc(23 * var(--u)); background: linear-gradient(180deg, var(--primary-2), var(--primary)); box-shadow: 0 12px 24px -12px rgba(27, 111, 184,.7); } .pa-cta svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.pa-bot { position: absolute; right: calc(44 * var(--u)); top: calc(-52 * var(--u)); width: calc(310 * var(--u)); height: calc(280 * var(--u)); pointer-events: none; } .pa-bot.sm { left: calc(660 * var(--u)); right: auto; top: calc(-46 * var(--u)); }
.pa-urgent { display: flex; align-items: center; gap: 14px; margin-top: 14px; padding: 12px 18px; border-radius: 20px; background: #FFF1F4; border: 1.5px solid #FFC9D6; color: #8A1838; } .pa-urgent svg:first-child { width: 26px; height: 26px; color: #E11D48; } .pa-urgent span { font-size: 13px; color: #6A3A4A; } .pa-urgent svg:last-child { margin-left: auto; width: 20px; height: 20px; }
.pa-grid { display: grid; grid-template-columns: calc(772 * var(--u)) 1fr; gap: calc(22 * var(--u)); margin-top: calc(22 * var(--u)); }
.pa-card { border-radius: calc(36 * var(--u)); padding: calc(24 * var(--u)) calc(24 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(243, 250, 255,.66)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.pa-card h2 { font-family: var(--ff-display); font-size: calc(33 * var(--u)); font-weight: 800; color: #12242E; margin: 0; letter-spacing: -0.01em; }
.pa-mood { min-height: calc(322 * var(--u)); } .pa-mh { display: flex; align-items: center; justify-content: space-between; }
.pa-perm { display: inline-flex; align-items: center; gap: calc(12 * var(--u)); height: calc(46 * var(--u)); padding: 0 calc(20 * var(--u)); border-radius: 999px; background: #DDF7EA; color: #12242E; font-size: calc(20 * var(--u)); } .pa-perm svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); } .pa-perm.off { background: #EEF4F8; } .pa-perm.off svg { color: #687D88; }
.pa-chart { position: relative; height: calc(200 * var(--u)); margin-top: calc(10 * var(--u)); padding-left: calc(46 * var(--u)); }
.pa-faces { position: absolute; left: 0; top: calc(4 * var(--u)); bottom: calc(26 * var(--u)); display: flex; flex-direction: column; justify-content: space-between; font-size: calc(24 * var(--u)); filter: hue-rotate(200deg) saturate(.7); }
.pa-priv { display: flex; align-items: center; gap: 6px; margin: calc(6 * var(--u)) 0 0; font-size: calc(15 * var(--u)); color: #687D88; } .pa-priv svg { width: calc(16 * var(--u)); height: calc(16 * var(--u)); }
.pa-off { font-size: calc(19 * var(--u)); color: #475B66; margin-top: calc(30 * var(--u)); }
.pa-alert { height: calc(322 * var(--u)); } .pa-ai { display: flex; align-items: center; gap: calc(18 * var(--u)); height: calc(192 * var(--u)); margin-top: calc(18 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(6 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); }
.pa-cal { width: calc(170 * var(--u)); height: calc(170 * var(--u)); flex: none; } .pa-ai > i { width: 2px; height: calc(130 * var(--u)); background: #D6E6F0; }
.pa-ai b { display: block; font-size: calc(23 * var(--u)); color: #12242E; font-weight: 600; } .pa-ai a { display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(52 * var(--u)); margin-top: calc(18 * var(--u)); padding: 0 calc(36 * var(--u)); border-radius: calc(16 * var(--u)); color: #fff; font-size: calc(23 * var(--u)); background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .pa-ai a svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.pa-links { display: grid; grid-template-columns: 598fr 644fr; gap: calc(24 * var(--u)); margin-top: calc(26 * var(--u)); }
.pa-links a { display: flex; align-items: center; gap: calc(20 * var(--u)); height: calc(184 * var(--u)); padding: 0 calc(30 * var(--u)) 0 calc(18 * var(--u)); border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.82), rgba(243, 250, 255,.66)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(44 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.38); }
.pa-li { width: calc(160 * var(--u)); height: calc(160 * var(--u)); flex: none; } .pa-links a > i { width: 2px; height: calc(90 * var(--u)); background: #D6E6F0; }
.pa-links b { display: flex; align-items: center; gap: 10px; font-family: var(--ff-display); font-size: calc(36 * var(--u)); font-weight: 800; color: #12242E; } .pa-links b em { font-style: normal; min-width: 26px; height: 26px; border-radius: 999px; display: inline-grid; place-items: center; background: #FF5F8F; color: #fff; font-size: 14px; }
.pa-links span { display: block; margin-top: calc(10 * var(--u)); font-size: calc(21 * var(--u)); color: #475B66; line-height: 1.3; } .pa-links a > svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #3FA8E3; flex: none; }
.pa-tabs { display: inline-flex; margin-top: calc(28 * var(--u)); padding: 0; height: calc(70 * var(--u)); border-radius: calc(24 * var(--u)); background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); }
.pa-tabs button { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); width: calc(288 * var(--u)); border-radius: calc(22 * var(--u)); font-size: calc(26 * var(--u)); color: #12242E; } .pa-tabs button > *:not(.pa-tabbg) { position: relative; z-index: 1; } .pa-tabs button.on { color: #fff; }
.pa-tabs svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #355566; } .pa-tabs button.on svg { color: #fff; } .pa-tabs em { position: absolute !important; right: calc(40 * var(--u)); top: calc(16 * var(--u)); width: 10px; height: 10px; border-radius: 50%; background: #FF5F8F; }
.pa-tabbg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 12px 24px -12px rgba(47, 157, 224,.7); }
.pa-req { display: flex; align-items: center; height: calc(420 * var(--u)); margin-top: calc(22 * var(--u)); padding: 0 calc(36 * var(--u)) 0 calc(40 * var(--u)); border-radius: calc(40 * var(--u)); background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.35); }
.pa-sh { width: calc(340 * var(--u)); height: calc(340 * var(--u)); flex: none; } .pa-vr { width: 2px; height: calc(310 * var(--u)); background: #D6E6F0; margin: 0 calc(52 * var(--u)) 0 calc(36 * var(--u)); }
.pa-rq { flex: 1; } .pa-rq h2 { font-family: var(--ff-display); font-size: calc(46 * var(--u)); font-weight: 800; color: #12242E; margin: 0; }
.pa-rw { display: flex; align-items: center; gap: calc(24 * var(--u)); margin-top: calc(18 * var(--u)); } .pa-rw > i { width: 2px; height: calc(52 * var(--u)); background: #D6E6F0; }
.pa-who, .pa-amt { display: inline-flex; align-items: center; gap: calc(18 * var(--u)); } .pa-rw b { font-family: var(--ff-display); font-size: calc(40 * var(--u)); font-weight: 800; color: #12242E; } .pa-amt svg { width: calc(54 * var(--u)); height: calc(54 * var(--u)); }
.pa-tag { display: inline-flex; align-items: center; height: calc(46 * var(--u)); margin-top: calc(22 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: 999px; background: #D8F0FF; color: #2F95CF; font-size: calc(23 * var(--u)); font-weight: 500; }
.pa-dec { display: grid; grid-template-columns: 1fr 1fr; gap: calc(30 * var(--u)); margin-top: calc(34 * var(--u)); }
.pa-dec button { height: calc(80 * var(--u)); border-radius: calc(24 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(24 * var(--u)); font-size: calc(32 * var(--u)); font-weight: 500; } .pa-dec svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); }
.pa-dec .ok { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 28px -12px rgba(47, 157, 224,.7); } .pa-dec .no { border: 2.5px solid #2F9DE0; color: #1E6286; background: rgba(255,255,255,.6); } .pa-dec .no svg { color: #2F95CF; }
.pa-st { margin-top: calc(30 * var(--u)); font-size: calc(24 * var(--u)); font-weight: 600; } .pa-st.approved { color: #1E9B6B; } .pa-st.declined { color: #C2264D; }
.pa-more { margin-top: 14px; font-size: 13px; color: #475B66; } .pa-more summary { cursor: pointer; font-weight: 600; color: #2F95CF; } .pa-more div { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #E8F2F8; } .pa-more em { font-style: normal; font-weight: 600; } .pa-more em.approved { color: #1E9B6B; } .pa-more em.declined { color: #C2264D; }
.pa-none { font-size: calc(20 * var(--u)); color: #687D88; margin-top: 12px; }
.pa-alerts { margin-top: calc(22 * var(--u)); padding: calc(26 * var(--u)) calc(30 * var(--u)); border-radius: calc(40 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); }
.pa-ah { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; } .pa-ah h2 { display: flex; align-items: center; gap: 10px; font-family: var(--ff-display); font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; margin: 0; } .pa-ah h2 svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #E11D48; } .pa-ah p { font-size: calc(18 * var(--u)); color: #475B66; margin: 6px 0 0; max-width: 640px; }
.pa-tg { display: flex; gap: 8px; align-items: center; } .pa-tg input { width: calc(300 * var(--u)); height: 42px; border-radius: 14px; border: 1.5px solid #D6E6F0; padding: 0 12px; font-size: 13px; outline: none; background: #fff; } .pa-tg button { display: inline-flex; align-items: center; gap: 6px; height: 42px; padding: 0 14px; border-radius: 14px; background: #E6F5FF; color: #2F95CF; font-weight: 600; font-size: 13px; } .pa-tg svg { width: 16px; height: 16px; }
.pa-al { display: grid; gap: 10px; margin-top: 18px; max-height: calc(320 * var(--u)); overflow-y: auto; }
.pa-a { display: flex; align-items: center; gap: 14px; padding: 12px 16px; border-radius: 18px; background: #FFF7E6; border: 1px solid #FFE1A8; } .pa-a.high { background: #FFF1F4; border-color: #FFC9D6; } .pa-a.seen { opacity: .55; }
.pa-lv { font-size: 11px; font-weight: 800; color: #fff; padding: 4px 10px; border-radius: 999px; background: #F59E0B; } .pa-a.high .pa-lv { background: #E11D48; }
.pa-a b { display: block; font-size: 15px; color: #12242E; } .pa-a small { font-size: 12px; color: #687D88; } .pa-a button { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; height: 34px; padding: 0 12px; border-radius: 12px; background: #fff; font-size: 13px; font-weight: 600; color: #2F95CF; } .pa-a button svg { width: 15px; height: 15px; }
.pa-help { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 18px; } .pa-help a { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 16px; background: rgba(255,255,255,.85); } .pa-help svg { width: 18px; height: 18px; color: #E11D48; } .pa-help b { font-size: 20px; color: #12242E; } .pa-help span { font-size: 12px; color: #475B66; line-height: 1.25; }
.pa-tips { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 24px; } .pa-dist, .pa-tl, .pa-prog { border-radius: 30px; padding: 20px 22px; background: rgba(255,255,255,.7); border: 1.5px solid #fff; }
.pa-prior { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
.pa-pitem { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-radius: 22px; background: var(--surface); border: 1.5px solid var(--border); box-shadow: var(--shadow-1); }
.pa-pic { width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex: none; background: var(--primary-soft); color: var(--primary-soft-ink); }
.pa-pic.warn { background: var(--warning-soft); color: var(--warning); }
.pa-pic.ok { background: var(--success-soft); color: var(--success); }
.pa-pitem small { display: block; font-size: 11.5px; font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
.pa-pitem b { display: block; font-size: 15px; font-weight: 800; color: var(--ink); margin-top: 2px; line-height: 1.3; }
.pa-pitem span { display: block; font-size: 12.5px; color: var(--ink-2); margin-top: 3px; line-height: 1.35; }
.pa-a11y { margin-top: 8px; font-size: 13px; color: var(--ink-2); }
.pa-a11y summary { cursor: pointer; font-weight: 700; color: var(--primary-soft-ink); min-height: 36px; display: inline-flex; align-items: center; }
.pa-a11y p { margin: 4px 0 6px; font-size: 13px; }
.pa-a11y-row { display: flex; flex-wrap: wrap; gap: 6px; }
.pa-a11y-row span { padding: 4px 9px; border-radius: 999px; background: var(--surface-raised); border: 1px solid var(--border); font-size: 12px; font-variant-numeric: tabular-nums; }
.pa-stage1 { margin-top: 18px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
@media (max-width: 960px) { .pa-prior, .pa-stage1 { grid-template-columns: 1fr; } }
.pa-dist > div { display: grid; grid-template-columns: 150px 1fr 48px; align-items: center; gap: 12px; padding: 6px 0; font-size: 15px; } .pa-dist > div > div { height: 12px; border-radius: 999px; background: #E9F4FB; overflow: hidden; } .pa-dist i { display: block; height: 100%; border-radius: inherit; } .pa-dist b { text-align: right; }
.pa-tl article + article { margin-top: 14px; } .pa-tl b { font-size: 16px; color: #12242E; } .pa-tl p { font-size: 14px; color: #355566; margin: 4px 0 0; line-height: 1.45; }
.pa-prog { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 10px 22px; font-size: 15px; color: #273B46; } .pa-prog b { width: 100%; font-size: 17px; color: #12242E; }
@media (max-width: 1023px) {
  .pa { --u: 1px; }
  .pa-top { margin: 4px 0 0; gap: 10px; } .pa-top h1 { font-size: 26px; } .pa-demo { height: 26px; font-size: 12px; } .pa-back { width: 38px; height: 38px; }
  .pa-ban-wrap { margin-top: 12px; }
  .pa-ban { height: auto; min-height: 0; padding: 16px 124px 16px 16px; border-radius: 24px; margin-top: 0; } .pa-ban.sm { height: 110px; margin-top: 12px; } .pa-ban p { font-size: 16px; } .pa-cta { height: 44px; font-size: 13.5px; padding: 0 14px; gap: 8px; } .pa-cta svg { width: 16px; height: 16px; }
  .pa-bot { left: auto; right: -4px; top: 8px; width: 132px; height: 132px; } .pa-bot.sm { left: auto; right: -10px; top: 30px; width: 150px; height: 150px; }
  .pa-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; } .pa-card { padding: 14px; border-radius: 24px; } .pa-card h2 { font-size: 19px; } .pa-mood, .pa-alert { height: auto; }
  .pa-perm { height: 30px; font-size: 12px; padding: 0 10px; } .pa-perm svg { width: 18px; height: 18px; } .pa-chart { height: 180px; padding-left: 26px; } .pa-faces { font-size: 15px; } .pa-priv { font-size: 11px; }
  .pa-ai { height: auto; padding: 10px; gap: 10px; } .pa-cal { width: 100px; height: 100px; } .pa-ai > i { height: 80px; } .pa-ai b { font-size: 15px; } .pa-ai a { height: 40px; font-size: 14px; padding: 0 16px; margin-top: 8px; } .pa-ai a svg { width: 16px; height: 16px; }
  .pa-links { grid-template-columns: 1fr; gap: 10px; margin-top: 12px; } .pa-links a { height: auto; padding: 10px 14px 10px 6px; gap: 10px; border-radius: 22px; } .pa-li { width: 90px; height: 90px; } .pa-links a > i { height: 60px; } .pa-links b { font-size: 19px; } .pa-links span { font-size: 13px; margin-top: 4px; } .pa-links a > svg { width: 20px; height: 20px; }
  .pa-tabs { height: 50px; margin-top: 14px; } .pa-tabs button { width: 150px; font-size: 15px; gap: 8px; } .pa-tabs svg { width: 20px; height: 20px; }
  .pa-req { flex-direction: column; height: auto; padding: 14px; border-radius: 24px; align-items: stretch; } .pa-sh { width: 100%; height: 180px; } .pa-vr { display: none; }
  .pa-rq h2 { font-size: 24px; } .pa-rw { gap: 10px; flex-wrap: wrap; } .pa-rw > i { display: none; } .pa-who > span:first-child { width: 46px !important; height: 46px !important; } .pa-who svg[viewBox="0 0 100 100"] { width: 46px; height: 46px; } .pa-rw b { font-size: 20px; } .pa-amt svg { width: 30px; height: 30px; }
  .pa-tag { height: 30px; font-size: 12px; padding: 0 14px; margin-top: 12px; } .pa-dec { gap: 10px; margin-top: 16px; } .pa-dec button { height: 50px; font-size: 16px; gap: 8px; border-radius: 16px; } .pa-dec svg { width: 20px; height: 20px; } .pa-st { font-size: 14px; } .pa-none { font-size: 14px; }
  .pa-alerts { padding: 14px; border-radius: 24px; } .pa-ah h2 { font-size: 19px; } .pa-ah h2 svg { width: 22px; height: 22px; } .pa-ah p { font-size: 12px; } .pa-tg input { width: 180px; } .pa-al { max-height: 340px; } .pa-help { grid-template-columns: 1fr; }
  .pa-tips { grid-template-columns: 1fr; } .pa-dist > div { grid-template-columns: 110px 1fr 40px; font-size: 13px; }
}
`
