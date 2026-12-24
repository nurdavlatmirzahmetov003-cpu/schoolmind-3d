// F5 · Сынып пульсі: оқушы сабақта «түсіндім / шатастым / қиын» деп анонимді белгі береді,
// мұғалім тек жиынтықты көреді (кемінде 5 жауап). Демо режимде дауыстар модельденеді.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Play, Square, Users, EyeOff, Lightbulb } from 'lucide-react'
import { api } from '../../lib/api'
import { useInf } from '../../lib/inf'
import { unitsOf } from '../../data/informatics'
import { uiSound, haptic } from '../../lib/fx'
import { Back } from '../Informatics'

const V = [
  { id: 'got', e: '✅', t: 'Түсіндім', c: '#34C38F' },
  { id: 'mixed', e: '🤔', t: 'Шатастым', c: '#F5B53F' },
  { id: 'lost', e: '😣', t: 'Қиын', c: '#FF7A7A' },
]
const MIN = 5
const DEMO = 'INF7A2'

// Анонимді белгі: тек осы сабақ сессиясына, сервер оқушы атын білмейді
function token(id) {
  const k = 'sezim_pulse_' + id
  try { let t = sessionStorage.getItem(k); if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('') + Date.now().toString(36); sessionStorage.setItem(k, t) } return t } catch { return Math.random().toString(36).slice(2) + Date.now().toString(36) }
}
export async function sendPulse(p, v) {
  if (!p?.code || !p?.id) return false
  if (p.code === DEMO) return true
  try { await api('/api/pulse/vote', { code: p.code, id: p.id, token: token(p.id), v }); return true } catch { return false }
}

export default function LivePulse() {
  const { s } = useInf()
  return (
    <>
      <Back />
      <section className="lp-head"><span className="inf-eyebrow">F5 · Информатика мұғаліміне</span><h1>Сынып пульсі</h1>
        <p className="inf-muted">Сабақ кезінде оқушылар анонимді белгі береді. Мұғалім жеке оқушыны емес, тек сыныптың жалпы суретін көреді (кемінде {MIN} жауап).</p></section>
      {s.profile.role === 'teacher' ? <TeacherPulse /> : <StudentPulse />}
    </>
  )
}

// ---------- Мұғалім ----------
function TeacherPulse() {
  const { s, inf, patch } = useInf()
  const codes = [...(s.profile.demo ? [DEMO] : []), ...(s.teacherClasses || [])]
  const [code, setCode] = useState(codes[0] || '')
  const [grade, setGrade] = useState(inf.grade)
  const [unit, setUnit] = useState('')
  const [view, setView] = useState(null)
  const [err, setErr] = useState('')
  const sim = useRef(null)
  const units = unitsOf(grade)
  const u = units.find(x => x.id === unit) || units[0]
  const demo = code === DEMO

  // Тірі жаңарту (3 секунд)
  useEffect(() => {
    if (!code || demo) return
    let live = true
    const tick = () => api(`/api/pulse/view?code=${code}`).then(r => live && setView(r)).catch(e => live && setErr(e.message))
    tick(); const t = setInterval(tick, 3000)
    return () => { live = false; clearInterval(t) }
  }, [code, demo])
  // Демо: дауыстар біртіндеп келеді
  useEffect(() => {
    if (!demo || !view?.active) return
    const t = setInterval(() => setView(v => {
      if (!v?.active || v.n >= 24) return v
      const raw = { ...v.raw }; const k = 1 + Math.floor(Math.random() * 3)
      for (let i = 0; i < k; i++) { const r = Math.random(); raw[r < 0.5 ? 'got' : r < 0.8 ? 'mixed' : 'lost']++ }
      const n = raw.got + raw.mixed + raw.lost
      return { ...v, raw, n, hidden: n < MIN, counts: n < MIN ? null : raw }
    }), 1500)
    sim.current = t
    return () => clearInterval(t)
  }, [demo, view?.active])
  useEffect(() => { if (demo && !view) setView({ active: false, hist: DEMO_HIST }) }, [demo, view])

  const start = async () => {
    uiSound('open'); haptic(10); setErr('')
    const topic = u ? u.title : 'Сабақ', obj = u?.code || ''
    if (demo) { setView(v => ({ active: true, id: 'demo', topic, obj, n: 0, hidden: true, counts: null, raw: { got: 0, mixed: 0, lost: 0 }, hist: v?.hist || DEMO_HIST })); patch({ pulse: { code: DEMO, id: 'demo' } }); return }
    try { const r = await api('/api/pulse/start', { code, topic, obj, grade }); setView(r) } catch (e) { setErr(e.message) }
  }
  const stop = async () => {
    uiSound('close')
    if (demo) { setView(v => ({ active: false, hist: v.n >= MIN ? [...(v.hist || []), { topic: v.topic, obj: v.obj, n: v.n, counts: v.raw, t: Date.now() }] : v.hist })); patch({ pulse: null }); return }
    try { await api('/api/pulse/stop', { code }); setView(await api(`/api/pulse/view?code=${code}`)) } catch (e) { setErr(e.message) }
  }

  if (!codes.length) return <div className="inf-card">Алдымен <a href="#/teacher" className="lp-link">Class Pulse</a> бөлімінде сынып құрыңыз — оқушылар кодпен қосылады.</div>
  return (
    <div className="lp-grid">
      <section className="inf-card lp-ctrl">
        <label>Сынып<select className="inf-select" value={code} onChange={(e) => { setCode(e.target.value); setView(null) }} disabled={view?.active}>{codes.map(c => <option key={c} value={c}>{c}{c === DEMO ? ' (демо)' : ''}</option>)}</select></label>
        <label>Сынып деңгейі<select className="inf-select" value={grade} onChange={(e) => { setGrade(+e.target.value); setUnit('') }} disabled={view?.active}>{Array.from({ length: 11 }, (_, i) => <option key={i} value={i + 1}>{i + 1}-сынып</option>)}</select></label>
        <label>Сабақ тақырыбы<select className="inf-select" value={u?.id || ''} onChange={(e) => setUnit(e.target.value)} disabled={view?.active}>{units.map(x => <option key={x.id} value={x.id}>{x.title}{x.code ? ` · ${x.code}` : ''}</option>)}</select></label>
        {!view?.active ? <button className="inf-btn" onClick={start}><Play size={18} />Пульсті бастау</button> : <button className="inf-btn ghost" onClick={stop}><Square size={18} />Аяқтау және сақтау</button>}
        {err && <p className="lp-err">{err}</p>}
        <p className="inf-muted inf-small">Оқушылар «Информатика + ЖИ → Сынып пульсі» бетінде сынып кодымен қосылады.</p>
      </section>

      <section className="inf-card lp-live">
        {!view?.active ? <div className="lp-idle"><Users size={36} /><b>Пульс жабық</b><p className="inf-muted">Сабақты бастағанда оқушылардың жауабы осында көрінеді.</p></div> : (
          <>
            <div className="inf-row"><b>{view.topic}{view.obj ? ` · ${view.obj}` : ''}</b><span className="inf-pill"><span className="lp-dot" />Тірі · {view.n} жауап</span></div>
            {view.hidden ? (
              <div className="lp-hide"><EyeOff size={28} /><b>Әлі {Math.max(0, MIN - view.n)} жауап керек</b><p className="inf-muted">Құпиялылық үшін нәтиже кемінде {MIN} оқушы жауап бергенде ашылады.</p></div>
            ) : <Bars counts={view.counts} n={view.n} />}
            {!view.hidden && <Advice counts={view.counts} n={view.n} />}
          </>
        )}
      </section>

      <section className="inf-card lp-hist">
        <b>Тақырыптар картасы (аяқталған сабақтар)</b>
        {!(view?.hist || []).length ? <p className="inf-muted inf-small">Әзірге сақталған сабақ жоқ.</p> : (
          <div className="lp-heat">{view.hist.slice().reverse().map((h, i) => {
            const lost = (h.counts.lost + h.counts.mixed * 0.5) / Math.max(1, h.n)
            return <div key={i} className="lp-cell" style={{ '--h': lost }}><b>{h.topic}</b><small>{h.obj || ''} · {h.n} оқушы · {Math.round(h.counts.got / h.n * 100)}% түсінді</small></div>
          })}</div>
        )}
        <p className="inf-muted inf-small">Қызылырақ — қайта түсіндіруді қажет ететін тақырып.</p>
      </section>
    </div>
  )
}
const DEMO_HIST = [
  { topic: 'Python: сызықтық және тармақталған алгоритмдер', obj: '', n: 22, counts: { got: 15, mixed: 5, lost: 2 }, t: 1 },
  { topic: 'Ақпарат бірліктері, ASCII және Unicode', obj: '', n: 21, counts: { got: 9, mixed: 7, lost: 5 }, t: 2 },
  { topic: 'Код жазуға промпт құру', obj: '7.3.4.1', n: 20, counts: { got: 16, mixed: 3, lost: 1 }, t: 3 },
]

function Bars({ counts, n }) {
  return (
    <div className="lp-bars">{V.map(v => {
      const p = Math.round((counts[v.id] || 0) / Math.max(1, n) * 100)
      return <div key={v.id} className="lp-bar"><span>{v.e} {v.t}</span><div><motion.i style={{ background: v.c }} animate={{ width: `${p}%` }} transition={{ type: 'spring', damping: 20 }} /></div><b>{p}%</b></div>
    })}</div>
  )
}
function Advice({ counts, n }) {
  const lost = counts.lost / n, mixed = counts.mixed / n, got = counts.got / n
  const t = lost >= 0.3 ? 'Сыныптың үштен бірі қиналып жатыр: тақырыпты басқа мысалмен, 3D зертханада көрсетіп, қайта түсіндіріңіз.'
    : mixed + lost >= 0.45 ? 'Көбі шатасып тұр: 2–3 минуттық жұптық жұмыс немесе қысқа тест жасаңыз.'
      : got >= 0.7 ? 'Сынып түсінді! Келесі тақырыпқа көшуге немесе қиынырақ тапсырма беруге болады.'
        : 'Аралас сурет: түсінген оқушылардан шағын «мини-мұғалім» топтарын құрыңыз.'
  return <p className="lp-adv"><Lightbulb size={18} />{t}</p>
}

// ---------- Оқушы ----------
function StudentPulse() {
  const { s, patch } = useInf()
  const demo = s.profile.demo
  const [code, setCode] = useState((s.myClass?.code || (demo ? DEMO : '')).toUpperCase())
  const [st, setSt] = useState(null)
  const [mine, setMine] = useState(null)
  const [err, setErr] = useState('')
  const ok = /^[A-Z0-9]{6}$/.test(code)
  useEffect(() => {
    if (!ok) return
    if (code === DEMO) { setSt({ active: true, id: 'demo', topic: 'Python циклдері: while және for' }); return }
    let live = true
    const tick = () => api(`/api/pulse/state?code=${code}`).then(r => { if (!live) return; setSt(r); setErr('') }).catch(e => live && setErr(e.message))
    tick(); const t = setInterval(tick, 5000)
    return () => { live = false; clearInterval(t) }
  }, [code, ok])
  useEffect(() => { if (st?.active) patch({ pulse: { code, id: st.id } }); else if (st && !st.active) patch({ pulse: null }) }, [st?.active, st?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const vote = async (v) => {
    uiSound('pop'); haptic(12)
    const r = await sendPulse({ code, id: st.id }, v)
    if (r) setMine(v); else setErr('Жіберілмеді. Қайта көр.')
  }
  const label = useMemo(() => V.find(x => x.id === mine), [mine])
  return (
    <div className="lp-stu">
      <section className="inf-card">
        <label className="lp-code">Сынып коды<input value={code} maxLength={6} placeholder="INF7A2" onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setMine(null) }} /></label>
        {err && <p className="lp-err">{err}</p>}
      </section>
      <AnimatePresence mode="wait">
        {st?.active ? (
          <motion.section key="on" className="inf-card lp-vote" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <span className="inf-pill"><span className="lp-dot" />Сабақ жүріп жатыр</span>
            <h2>{st.topic}</h2>
            <p className="inf-muted">Қазір тақырыпты қаншалықты түсініп тұрсың? Жауабың анонимді — мұғалім сенің атыңды көрмейді.</p>
            <div className="lp-btns">{V.map(v => <button key={v.id} className={mine === v.id ? 'on' : ''} style={{ '--c': v.c }} onClick={() => vote(v.id)}><span>{v.e}</span>{v.t}</button>)}</div>
            {label && <p className="lp-thx">Рақмет! Белгің: {label.e} {label.t}. Түсінікті болған сайын өзгертуге болады.</p>}
          </motion.section>
        ) : ok ? (
          <motion.section key="off" className="inf-card lp-idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Users size={34} /><b>Мұғалім пульсті әлі ашқан жоқ</b><p className="inf-muted">Сабақ басталғанда осы бет өзі жаңарады.</p></motion.section>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

const CSS_LP = `
.lp-head h1 { font-family: 'Onest', sans-serif; font-size: clamp(28px, 4vw, 40px); font-weight: 900; color: var(--ink); margin: 4px 0; } .lp-head { margin-bottom: 14px; } .lp-head p { max-width: 720px; }
.lp-grid { display: grid; grid-template-columns: 300px 1fr; gap: 14px; align-items: start; } .lp-hist { grid-column: 1 / -1; }
.lp-ctrl { display: flex; flex-direction: column; gap: 10px; } .lp-ctrl label { display: flex; flex-direction: column; font-size: 13px; font-weight: 800; color: var(--ink-2); } .lp-ctrl .inf-select { margin-top: 4px; }
.lp-link { color: #2F8FD0; text-decoration: underline; } .lp-err { color: #C24242; font-weight: 700; font-size: 14px; }
.lp-idle, .lp-hide { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; padding: 26px 10px; color: #5FA9D6; } .lp-idle b, .lp-hide b { color: var(--ink); font-size: 18px; }
.lp-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #34C38F; margin-right: 6px; animation: lpDot 1.4s infinite; } @keyframes lpDot { 50% { opacity: .3 } }
.lp-bars { display: grid; gap: 12px; margin: 16px 0; } .lp-bar { display: grid; grid-template-columns: 120px 1fr 48px; align-items: center; gap: 10px; font-weight: 700; } .lp-bar > div { height: 22px; border-radius: 99px; background: #EEF7FD; overflow: hidden; } .lp-bar i { display: block; height: 100%; border-radius: inherit; } .lp-bar b { text-align: right; }
.lp-adv { display: flex; gap: 8px; align-items: flex-start; padding: 12px; border-radius: 14px; background: #F2FAFF; font-weight: 600; font-size: 15px; } .lp-adv svg { flex-shrink: 0; color: #F5B53F; margin-top: 2px; }
.lp-heat { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; margin-top: 10px; }
.lp-cell { padding: 12px; border-radius: 14px; background: color-mix(in srgb, #FF7A7A calc(var(--h) * 100%), #DFF8EC); display: flex; flex-direction: column; gap: 2px; } .lp-cell b { font-size: 14px; color: var(--ink); } .lp-cell small { font-size: 12px; color: var(--ink-2); }
.lp-stu { max-width: 640px; } .lp-code { display: flex; flex-direction: column; gap: 6px; font-weight: 800; font-size: 14px; } .lp-code input { height: 52px; border-radius: 14px; border: 1.5px solid #CDEBFF; padding: 0 14px; font: 800 22px 'JetBrains Mono', Consolas, monospace; letter-spacing: .2em; text-transform: uppercase; background: #fff; }
.lp-vote h2 { font-size: 22px; font-weight: 900; color: var(--ink); margin: 10px 0 4px; }
.lp-btns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px; }
.lp-btns button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px 6px; border-radius: 20px; background: #fff; font-weight: 800; font-size: 16px; color: var(--ink); box-shadow: inset 0 0 0 2px #E1F1FC; transition: .15s; } .lp-btns span { font-size: 40px; }
.lp-btns button.on { box-shadow: inset 0 0 0 3px var(--c); background: color-mix(in srgb, var(--c) 10%, #fff); transform: translateY(-2px); }
.lp-thx { margin-top: 12px; font-weight: 700; color: #168A5C; }
@media (max-width: 767px) { .lp-grid { grid-template-columns: 1fr; } .lp-bar { grid-template-columns: 96px 1fr 42px; font-size: 14px; } }
`
if (typeof document !== 'undefined' && !document.getElementById('lp-css')) { const st = document.createElement('style'); st.id = 'lp-css'; st.textContent = CSS_LP; document.head.appendChild(st) }
