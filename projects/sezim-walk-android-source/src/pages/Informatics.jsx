// «Информатика + ЖИ» — 1–11-сыныпқа арналған әмбебап сабақ орталығы (F2) және F1, F3, F4, F5-ке кіру
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, ChevronLeft, BookMarked, Info, Check, X, Sparkles, Target, Volume2 } from 'lucide-react'
import { Modal, Ring } from '../components/ui'
import { BANDS, bandOf, SUBJECT, sectionName, HOURS, textbooksFor, unitsOf, unitById, WHY, GO_LABEL } from '../data/informatics'
import { useInf, mastery, isMastered, MOODS, MODES, orderQuestions, BKT } from '../lib/inf'
import { speak, stopSpeaking } from '../lib/voice'
import { uiSound, haptic, chime, pop } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { PythonLogo, Flowchart, AIChip, Monitor } from '../three/library/Learn3D'

const CodeCoach = lazy(() => import('./inf/CodeCoach'))
const Labs = lazy(() => import('./inf/Labs'))
const AiStudio = lazy(() => import('./inf/AiStudio'))
const LivePulse = lazy(() => import('./inf/LivePulse'))

export default function Informatics({ sub, id }) {
  const inner = sub === 'unit' ? <UnitQuiz id={id} />
    : sub === 'code' ? <CodeCoach task={id} />
      : sub === 'lab' ? <Labs lab={id} />
        : sub === 'ai' ? <AiStudio tab={id} />
          : sub === 'pulse' ? <LivePulse />
            : <Hub />
  return <div className="inf"><style>{CSS}</style><Suspense fallback={<div className="inf-load">Жүктелуде…</div>}>{inner}</Suspense></div>
}

export function Back({ to = '#/inf', label = 'Информатика + ЖИ' }) {
  return <a href={to} className="inf-back" onClick={() => uiSound('tap')}><ChevronLeft size={20} strokeWidth={2.6} />{label}</a>
}

const FEATURES = [
  { id: 'code', href: '#/inf/code', t: 'Ayala Code Coach', d: 'Python браузерде. Қиналғаныңды байқап, кеңесті бейімдейді.', g: '7–11', el: <PythonLogo scale={0.9} />, cam: [0, 0, 3.4] },
  { id: 'lab', href: '#/inf/lab', t: '3D алгоритм зертханасы', d: 'Робот-лабиринт, екілік код, сұрыптау, логика, желі, ML.', g: '1–11', el: <Flowchart scale={0.85} />, cam: [0, 0, 3.4] },
  { id: 'ai', href: '#/inf/ai', t: 'Жауапты ЖИ студиясы', d: 'Промпт, «ЖИ ме, адам ба?», факт тексеру, адалдық, қауіпсіздік.', g: '4–11', el: <AIChip scale={0.85} />, cam: [0, 0, 3.4] },
  { id: 'pulse', href: '#/inf/pulse', t: 'Сынып пульсі', d: 'Сабақта «түсіндім / шатастым» — мұғалімге анонимді.', g: 'сынып', el: <Monitor scale={0.85} />, cam: [0, 0, 3.4] },
]

function Hub() {
  const { s, inf, patch } = useInf()
  const g = inf.grade
  const band = bandOf(g)
  const units = unitsOf(g)
  const done = units.filter(u => isMastered(inf, u.id)).length
  const books = textbooksFor(g)
  const book = books.find(b => b.id === inf.textbook) || null
  const [why, setWhy] = useState(false)
  const teacher = s.profile.role === 'teacher'
  const kids = band.id === 'kids'
  useEffect(() => () => stopSpeaking(), [])

  return (
    <>
      <section className="inf-hero">
        <div className="inf-hero-t">
          <span className="inf-eyebrow">{SUBJECT(g)} · {g}-сынып</span>
          <h1>Информатика <span className="grad-text">+ ЖИ</span></h1>
          <p>Сезіміңді түсінетін көмекшімен бағдарлама бойынша оқы: тапсырмалар әр сыныптың оқу мақсаттарына сай.</p>
          <div className="inf-hero-b">
            <button className="inf-chip" onClick={() => { uiSound('open'); setWhy(true) }}><Info size={16} />Неге маңызды?</button>
            {kids && <button className="inf-chip" onClick={() => speak('Сәлем! Бүгін компьютер мен жасанды интеллект туралы ойнап үйренеміз. Тақырыпты таңда!')}><Volume2 size={16} />Тыңдау</button>}
          </div>
        </div>
        <Slot className="inf-hero-3d" camera={{ position: [0, 1.45, 6.6], fov: 30 }} target={[0, 1.3, 0]} label="Ayala роботы сәлем береді">
          <group rotation-y={-0.25}><Robot pose="wave" face="happy" shadow={false} /></group>
        </Slot>
      </section>

      {/* Сынып таңдау */}
      <section className="inf-card inf-grades" aria-label="Сынып">
        <div className="inf-row"><b>Сыныбың</b><span className="inf-muted">{band.icon} {band.title} · {band.age}</span></div>
        <div className="inf-gr">
          {Array.from({ length: 11 }, (_, i) => i + 1).map(n => (
            <button key={n} className={n === g ? 'on' : ''} aria-pressed={n === g} onClick={() => { uiSound('tap'); haptic(6); patch({ grade: n, textbook: '' }) }}>{n}</button>
          ))}
        </div>
        <p className="inf-muted inf-small">{band.style}</p>
        <p className="inf-muted inf-small">Сағат саны: {HOURS(g)}.</p>
      </section>

      {/* 4 мүмкіндік */}
      <div className="inf-feats">
        {FEATURES.map((f, i) => (
          <motion.a key={f.id} href={f.href} className="inf-feat" onClick={() => uiSound('open')}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.05 }} whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }}>
            <Slot className="inf-feat-3d" camera={{ position: f.cam, fov: 30 }} target={[0, 0, 0]} label={f.t}>{f.el}</Slot>
            <span className="inf-feat-t"><b>{f.t}</b><small>{f.d}</small><em>{f.id === 'pulse' ? (teacher ? 'Мұғалім панелі' : 'Оқушы + мұғалім') : `${f.g}-сынып`}</em></span>
            <ChevronRight className="inf-chev" />
          </motion.a>
        ))}
      </div>

      {/* Оқулық */}
      <section className="inf-card">
        <div className="inf-row"><b><BookMarked size={18} /> Оқулық</b><span className="inf-muted inf-small">тек тақырып пен бетке сілтеме, мәтін көшірілмейді</span></div>
        <select className="inf-select" value={inf.textbook} onChange={(e) => patch({ textbook: e.target.value })} aria-label="Оқулықты таңдау">
          <option value="">— Оқулықты таңда —</option>
          {books.map(b => <option key={b.id} value={b.id}>{b.title}{b.pub && b.pub !== '—' ? ` · ${b.pub}` : ''}{b.year ? `, ${b.year}` : ''}</option>)}
        </select>
        {book && <p className="inf-muted inf-small">{book.authors}{book.isbn ? ` · ISBN ${book.isbn}` : ''}. Әр тақырыптың ішінде оқулықтағы тарау мен бетті өзің белгілей аласың.</p>}
      </section>

      {/* Сынып жолы */}
      <section className="inf-path">
        <div className="inf-row"><h2>{g}-сынып жолы</h2><span className="inf-pill">{done} / {units.length} меңгерілді</span></div>
        {units.map((u, i) => {
          const m = mastery(inf, u.id), ok = m >= BKT.mastered
          return (
            <motion.a key={u.id} href={`#/inf/unit/${u.id}`} className={`inf-unit ${ok ? 'ok' : ''}`} onClick={() => uiSound('open')}
              initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.04 }}>
              <Ring value={Math.round(m * 100)} size={kids ? 64 : 56} stroke={5}><span className="inf-ico">{ok ? '✅' : u.icon}</span></Ring>
              <span className="inf-unit-t">
                <b>{u.title}</b>
                <small>{sectionName(u.g, u.sec)}{u.code && <> · <i className="inf-code">{u.code}</i></>}</small>
                {inf.notes[u.id] && <small className="inf-note">📖 {inf.notes[u.id]}</small>}
              </span>
              <ChevronRight className="inf-chev" />
            </motion.a>
          )
        })}
        <p className="inf-muted inf-small">Меңгеру — Байес білім моделі (BKT) бойынша: дұрыс жауап берген сайын шеңбер толады, 85%-дан асса тақырып меңгерілді.</p>
      </section>

      {/* Барлық жас топтары */}
      <section className="inf-bands">
        {BANDS.map(b => (
          <button key={b.id} className={`inf-band ${b.id === band.id ? 'on' : ''}`} onClick={() => { uiSound('tap'); patch({ grade: b.grades[0], textbook: '' }) }}>
            <span>{b.icon}</span><b>{b.grades[0]}–{b.grades[1]}-сынып</b><small>{b.title}</small>
          </button>
        ))}
      </section>

      <Modal open={why} onClose={() => setWhy(false)} wide title="Неге информатика мен ЖИ маңызды?">
        <ul className="inf-facts">{WHY.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>
        <h3 className="inf-h3"><Target size={18} /> Ayala AI мақсаттары</h3>
        <div className="inf-goals">{WHY.goals.map(([k, t, d]) => <div key={k}><b>{k}. {t}</b><span>{d}</span></div>)}</div>
        <h3 className="inf-h3">Дереккөздер</h3>
        <ul className="inf-src">{WHY.sources.map(([t, u]) => <li key={u}><a href={u} target="_blank" rel="noreferrer">{t}</a></li>)}</ul>
        <p className="inf-muted inf-small">Әсер көрсеткіштері ойдан шығарылмайды: пилотта тапсырманы аяқтау үлесі, көмекке дейінгі уақыт және мақсаттарды меңгеру өлшенеді.</p>
      </Modal>
    </>
  )
}

// ---------- Тақырып тесті: көңіл күй → режим → сұрақтар → BKT ----------
function UnitQuiz({ id }) {
  const u = unitById(id)
  const { s, inf, patch, answer, checkGradeCert, reward } = useInf()
  const [mood, setMood] = useState(null)
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const [face, setFace] = useState('happy')
  const [note, setNote] = useState(inf.notes[id] || '')
  const kids = (u?.g || 8) <= 4
  const mode = mood ? MOODS.find(m => m.id === mood).mode : null
  const qs = useMemo(() => u && mode ? orderQuestions(u.qs, mode) : [], [u, mode])
  const q = qs[i]
  const finished = mode && i >= qs.length
  useEffect(() => () => stopSpeaking(), [])
  useEffect(() => { if (q && kids && s.settings.voice) speak(q.q + ' ' + q.a.join('. ')) }, [q, kids, s.settings.voice])
  useEffect(() => {
    if (!finished) return
    chime('win')
    reward({ xp: 10 + score * 5, coins: score * 2, reason: u.title })
    setTimeout(() => checkGradeCert(u.g), 600)
  }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!u) return <><Back /><p>Тақырып табылмады.</p></>

  const choose = (k) => {
    if (pick !== null) return
    const ok = k === q.c
    setPick(k); haptic(ok ? 10 : [20, 40, 20])
    if (ok) { setScore(x => x + 1); setFace('joy'); chime('ok'); pop(0.5, 0.45) } else { setFace('sad'); uiSound('err') }
    answer(u.id, ok)
    if (s.settings.voice) speak(ok ? 'Дұрыс! ' + q.why : 'Ештеңе етпейді. ' + q.why)
  }
  const next = () => { setPick(null); setFace('happy'); setI(x => x + 1) }
  const m = mastery(inf, u.id)

  return (
    <>
      <Back />
      <section className="inf-qhead">
        <span className="inf-big">{u.icon}</span>
        <div><span className="inf-eyebrow">{u.g}-сынып · {sectionName(u.g, u.sec)}{u.code ? ` · оқу мақсаты ${u.code}` : ''}</span><h1>{u.title}</h1></div>
        <Ring value={Math.round(m * 100)} size={64} stroke={6}><b style={{ fontSize: 13 }}>{Math.round(m * 100)}%</b></Ring>
      </section>

      {!mood && (
        <motion.section className="inf-card inf-mood" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <h2>Бастамас бұрын: қазір қалайсың?</h2>
          <p className="inf-muted">Көңіл күйіңе қарай сұрақтардың ретін бейімдеймін.</p>
          <div className="inf-moods">{MOODS.map(x => <button key={x.id} onClick={() => { uiSound('pop'); setMood(x.id) }} className={kids ? 'big' : ''}><span>{x.e}</span>{x.t}</button>)}</div>
        </motion.section>
      )}

      {mode && !finished && q && (
        <div className="inf-qgrid">
          <Slot className="inf-qbot" camera={{ position: [0, 0.2, 3.4], fov: 30 }} target={[0, 0.2, 0]} label="Робот реакциясы"><Robot headOnly face={face} look={false} scale={0.9} /></Slot>
          <motion.section key={i} className="inf-card inf-q" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <div className="inf-row"><span className="inf-pill">{MODES[mode].icon} {MODES[mode].t}</span><span className="inf-muted">{i + 1} / {qs.length}</span></div>
            <h2 className={kids ? 'kids' : ''} style={{ whiteSpace: 'pre-line' }}>{q.q}</h2>
            <div className="inf-opts">
              {q.a.map((a, k) => (
                <button key={k} onClick={() => choose(k)} disabled={pick !== null} className={`${kids ? 'big ' : ''}${pick !== null && k === q.c ? 'ok' : ''} ${pick === k && k !== q.c ? 'bad' : ''}`}>
                  <span>{String.fromCharCode(65 + k)}</span>{a}{pick !== null && k === q.c && <Check size={18} />}{pick === k && k !== q.c && <X size={18} />}
                </button>
              ))}
            </div>
            <AnimatePresence>{pick !== null && (
              <motion.div className={`inf-why ${pick === q.c ? 'ok' : 'bad'}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <b>{pick === q.c ? 'Дұрыс! 🎉' : (mode === 'review' ? 'Жақсы талпыныс 🌱' : 'Байқап көрейік 💡')}</b> {q.why}
                <button className="inf-btn" onClick={next}>Келесі <ChevronRight size={18} /></button>
              </motion.div>
            )}</AnimatePresence>
          </motion.section>
        </div>
      )}

      {finished && (
        <motion.section className="inf-card inf-done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
          <span className="inf-big">{isMastered(inf, u.id) ? '🏅' : '🌱'}</span>
          <h2>{score} / {qs.length} дұрыс</h2>
          <p className="inf-muted">{isMastered(inf, u.id) ? 'Тақырып меңгерілді! Келесі тақырыпқа өте бер.' : 'Меңгеру шеңбері әлі толмады — тағы бір рет өтіп көр немесе практика жаса.'}</p>
          <div className="inf-row inf-wrap">
            {u.go && <a className="inf-btn" href={`#/inf/${u.go}`} onClick={() => uiSound('open')}><Sparkles size={18} />{GO_LABEL[u.go]}</a>}
            <button className="inf-btn ghost" onClick={() => { setI(0); setScore(0); setPick(null); setMood(null) }}>Қайта өту</button>
            <a className="inf-btn ghost" href="#/inf">Сынып жолына</a>
          </div>
          <label className="inf-notel">📖 Оқулықтағы тарау мен бет (өзің жаз)
            <input value={note} maxLength={80} placeholder="мысалы: 3-тарау, 42-бет" onChange={(e) => setNote(e.target.value)} onBlur={() => patch(x => ({ notes: { ...x.notes, [u.id]: note.trim() } }))} />
          </label>
        </motion.section>
      )}
    </>
  )
}

const CSS = `
.inf { --c1: #3FA8E3; --c2: #64C7FF; --ink: #14252E; max-width: 1180px; margin: 0 auto; padding-top: 6px; }
.inf-load { padding: 40px; text-align: center; color: var(--muted); }
.inf-muted { color: var(--muted); } .inf-small { font-size: 13px; margin-top: 8px; }
.inf-eyebrow { display: block; font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #3F8FC0; }
.inf-back { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; color: #2F8FD0; margin: 4px 0 12px; padding: 6px 10px 6px 4px; border-radius: 12px; }
.inf-back:hover { background: rgba(255,255,255,.7); }
.inf-card { background: rgba(255,255,255,.78); border: 1.5px solid rgba(255,255,255,.95); border-radius: 26px; padding: 18px; box-shadow: 0 16px 40px -26px rgba(40,120,180,.45); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); margin-bottom: 14px; }
.inf-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; } .inf-row b { display: inline-flex; align-items: center; gap: 6px; } .inf-wrap { flex-wrap: wrap; justify-content: flex-start; margin-top: 14px; }
.inf-pill { font-size: 13px; font-weight: 800; color: #1E78B5; background: #E0F4FF; padding: 5px 12px; border-radius: 999px; white-space: nowrap; }
.inf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 46px; padding: 0 18px; border-radius: 16px; font-weight: 800; color: #fff; background: linear-gradient(180deg, var(--c2), var(--c1)); box-shadow: 0 12px 24px -12px rgba(47,155,234,.8); }
.inf-btn.ghost { background: #fff; color: #2F8FD0; box-shadow: inset 0 0 0 2px #BFE5FF; }
.inf-btn:disabled { opacity: .5; }
.inf-chip { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 14px; border-radius: 999px; background: #fff; color: #2F8FD0; font-weight: 700; font-size: 14px; box-shadow: inset 0 0 0 1.5px #CDEBFF; }
.inf-hero { position: relative; display: grid; grid-template-columns: 1.2fr 1fr; align-items: center; min-height: 260px; margin-bottom: 8px; }
.inf-hero h1 { font-family: 'Onest', sans-serif; font-size: clamp(34px, 4vw, 56px); font-weight: 900; letter-spacing: -.03em; line-height: 1.05; color: var(--ink); margin: 6px 0 10px; }
.inf-hero p { font-size: 17px; color: var(--ink-2); max-width: 520px; }
.inf-hero-b { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
.inf-hero-3d { height: 280px; }
.inf-gr { display: grid; grid-template-columns: repeat(11, 1fr); gap: 6px; margin-top: 12px; }
.inf-gr button { height: 44px; border-radius: 14px; font-weight: 900; font-size: 17px; color: #2F8FD0; background: #F2FAFF; box-shadow: inset 0 0 0 1.5px #D3EDFF; transition: .2s; }
.inf-gr button.on { color: #fff; background: linear-gradient(180deg, var(--c2), var(--c1)); box-shadow: 0 10px 20px -10px rgba(47,155,234,.9); transform: translateY(-2px); }
.inf-feats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 14px; }
.inf-feat { display: flex; align-items: center; gap: 8px; padding: 10px 14px 10px 6px; border-radius: 24px; background: linear-gradient(180deg, rgba(255,255,255,.88), rgba(255,255,255,.62)); border: 1.5px solid #fff; box-shadow: 0 16px 36px -24px rgba(40,120,180,.5); }
.inf-feat-3d { width: 96px; height: 96px; flex-shrink: 0; }
.inf-feat-t { display: flex; flex-direction: column; gap: 3px; min-width: 0; } .inf-feat-t b { font-size: 17px; font-weight: 900; color: var(--ink); } .inf-feat-t small { font-size: 13.5px; color: var(--muted); line-height: 1.35; } .inf-feat-t em { font-style: normal; font-size: 12px; font-weight: 800; color: #2F8FD0; }
.inf-chev { margin-left: auto; color: #4BB4F0; flex-shrink: 0; }
.inf-select { width: 100%; height: 46px; margin-top: 10px; border-radius: 14px; padding: 0 12px; background: #fff; border: 1.5px solid #CDEBFF; font-weight: 600; color: var(--ink); }
.inf-path h2 { font-family: 'Onest', sans-serif; font-size: 24px; font-weight: 900; color: var(--ink); }
.inf-path { margin-bottom: 14px; } .inf-path > .inf-row { margin-bottom: 10px; }
.inf-unit { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 22px; background: rgba(255,255,255,.8); border: 1.5px solid #fff; margin-bottom: 8px; box-shadow: 0 10px 26px -22px rgba(40,120,180,.6); transition: transform .2s; }
.inf-unit:hover { transform: translateX(4px); } .inf-unit.ok { background: linear-gradient(90deg, rgba(224,250,240,.9), rgba(255,255,255,.8)); }
.inf-ico { font-size: 24px; } .inf-unit-t { display: flex; flex-direction: column; gap: 2px; min-width: 0; } .inf-unit-t b { font-weight: 800; color: var(--ink); font-size: 16px; } .inf-unit-t small { color: var(--muted); font-size: 13px; }
.inf-code { font-style: normal; font-weight: 800; color: #1E78B5; background: #E0F4FF; padding: 1px 7px; border-radius: 8px; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 12px; }
.inf-note { color: #2F8FD0 !important; }
.inf-bands { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
.inf-band { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 12px 6px; border-radius: 20px; background: rgba(255,255,255,.7); border: 1.5px solid #fff; } .inf-band span { font-size: 28px; } .inf-band b { font-size: 14px; color: var(--ink); } .inf-band small { font-size: 12px; color: var(--muted); text-align: center; }
.inf-band.on { box-shadow: inset 0 0 0 2px #7FCBFF; background: #F0FAFF; }
.inf-facts { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; } .inf-facts li { padding: 10px 12px; border-radius: 14px; background: #F2FAFF; font-size: 15px; }
.inf-h3 { display: flex; align-items: center; gap: 6px; font-weight: 900; font-size: 17px; margin: 16px 0 8px; color: var(--ink); }
.inf-goals { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; } .inf-goals div { display: flex; flex-direction: column; gap: 3px; padding: 10px 12px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1.5px #D6EEFF; } .inf-goals span { font-size: 14px; color: var(--muted); }
.inf-src { padding-left: 18px; font-size: 14px; } .inf-src a { color: #2F8FD0; text-decoration: underline; }
.inf-qhead { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; } .inf-qhead h1 { font-family: 'Onest', sans-serif; font-size: clamp(24px, 4vw, 34px); font-weight: 900; color: var(--ink); line-height: 1.1; } .inf-qhead > div { flex: 1; min-width: 0; }
.inf-big { font-size: 46px; line-height: 1; }
.inf-mood h2, .inf-q h2, .inf-done h2 { font-size: 21px; font-weight: 900; color: var(--ink); margin: 8px 0; } .inf-q h2.kids { font-size: 26px; }
.inf-moods { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; margin-top: 12px; }
.inf-moods button { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 8px; border-radius: 18px; background: #fff; font-weight: 700; font-size: 14px; color: var(--ink); box-shadow: inset 0 0 0 1.5px #D6EEFF; transition: .15s; } .inf-moods button:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 2px #7FCBFF; }
.inf-moods span { font-size: 32px; } .inf-moods button.big span { font-size: 44px; }
.inf-qgrid { display: grid; grid-template-columns: 200px 1fr; gap: 14px; align-items: start; }
.inf-qbot { height: 200px; }
.inf-opts { display: grid; gap: 8px; margin-top: 10px; }
.inf-opts button { display: flex; align-items: center; gap: 12px; text-align: left; padding: 12px 14px; border-radius: 16px; background: #fff; font-weight: 700; color: var(--ink); box-shadow: inset 0 0 0 1.5px #D6EEFF; transition: .15s; font-size: 16px; }
.inf-opts button.big { font-size: 20px; padding: 16px; }
.inf-opts button > span { width: 30px; height: 30px; flex-shrink: 0; display: grid; place-items: center; border-radius: 10px; background: #E8F6FF; color: #2F8FD0; font-weight: 900; }
.inf-opts button:not(:disabled):hover { box-shadow: inset 0 0 0 2px #7FCBFF; }
.inf-opts button.ok { box-shadow: inset 0 0 0 2.5px #34C38F; background: #EFFFF7; } .inf-opts button.bad { box-shadow: inset 0 0 0 2.5px #FF8A8A; background: #FFF4F4; }
.inf-opts svg { margin-left: auto; }
.inf-why { margin-top: 12px; padding: 12px 14px; border-radius: 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 15px; } .inf-why.ok { background: #EFFFF7; } .inf-why.bad { background: #FFF8E8; } .inf-why .inf-btn { margin-left: auto; height: 42px; }
.inf-done { text-align: center; } .inf-done .inf-wrap { justify-content: center; }
.inf-notel { display: flex; flex-direction: column; gap: 6px; text-align: left; margin-top: 16px; font-size: 14px; font-weight: 700; color: var(--ink-2); }
.inf-notel input { height: 44px; border-radius: 12px; padding: 0 12px; border: 1.5px solid #CDEBFF; background: #fff; font-weight: 600; }
@media (max-width: 767px) {
  .inf-hero { grid-template-columns: 1fr; min-height: 0; } .inf-hero-3d { height: 200px; order: -1; margin-bottom: -10px; }
  .inf-hero p { font-size: 15px; }
  .inf-gr { grid-template-columns: repeat(6, 1fr); }
  .inf-feats { grid-template-columns: 1fr; } .inf-feat-3d { width: 78px; height: 78px; }
  .inf-bands { grid-template-columns: repeat(2, 1fr); }
  .inf-qgrid { grid-template-columns: 1fr; } .inf-qbot { height: 140px; }
}
`
