// F1 · Ayala Code Coach — браузердегі Python + сезімге бейімделген кеңес баспалдағы
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Play, CheckCircle2, Lightbulb, Bot, RotateCcw, Wind, ChevronRight, Sparkles, Lock } from 'lucide-react'
import { EditorView, basicSetup } from 'codemirror'
import { python } from '@codemirror/lang-python'
import { CODE_TASKS, taskById, ERR_KK } from '../../data/codeTasks'
import { useInf } from '../../lib/inf'
import { api } from '../../lib/api'
import { reportAi } from '../../lib/report'
import { speak, stopSpeaking } from '../../lib/voice'
import { uiSound, haptic, chime, fireworks } from '../../lib/fx'
import { Modal } from '../../components/ui'
import { Slot } from '../../three/library/Stage'
import Robot from '../../three/library/Robot'
import { Back } from '../Informatics'
import { sendPulse } from './LivePulse'

import { runPy, usePyStatus } from '../../lib/py'

// ---------- Сезім белгілерінен күйді бағалау ----------
const SELF = [
  { id: 'bored', e: '🤩', t: 'Тым оңай' },
  { id: 'ok', e: '🙂', t: 'Жақсы' },
  { id: 'confused', e: '🤔', t: 'Шатастым' },
  { id: 'frustrated', e: '😣', t: 'Ашуландым' },
]
const STATE = {
  flow: { t: 'Ағын күйі', d: 'Жақсы жұмыс істеп жатырсың.', c: '#34C38F', face: 'happy' },
  confused: { t: 'Шатасу', d: 'Келесі кеңесті ашып көр — ол сені күтіп тұр.', c: '#F5B53F', face: 'wow' },
  frustrated: { t: 'Қиналу', d: 'Бұл қалыпты. Қысқа үзіліс жасап, сосын жеңілірек қадаммен жалғастырайық.', c: '#FF7A7A', face: 'calm' },
  bored: { t: 'Тым оңай', d: 'Қосымша шартпен өзіңді сынап көр!', c: '#3FA8E3', face: 'joy' },
}
function affect({ fails, idle, delBurst, self, fastWins }) {
  let f = Math.min(fails, 4) * 0.2 + (idle > 45 && fails > 0 ? 0.2 : 0) + (delBurst ? 0.15 : 0)
  if (self === 'frustrated') f += 0.45
  if (self === 'confused') f += 0.2
  const score = Math.min(1, f)
  const state = score >= 0.6 ? 'frustrated' : score >= 0.3 ? 'confused' : (self === 'bored' || fastWins >= 2) ? 'bored' : 'flow'
  return { score, state }
}

export default function CodeCoach({ task: taskId }) {
  const { s, inf, patch, answer, reward, unlock } = useInf()
  const grade = inf.grade
  const list = useMemo(() => [...CODE_TASKS].sort((a, b) => Math.abs(a.g - grade) - Math.abs(b.g - grade) || a.g - b.g), [grade])
  const task = taskById(taskId) || list[0]
  const py = usePyStatus()
  const host = useRef(null), view = useRef(null)
  const [out, setOut] = useState(null)       // нәтиже
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState(0)         // ашылған кеңес саны (0–3)
  const [ai, setAi] = useState(null)          // { text, loading }
  const [honest, setHonest] = useState(false)
  const [brk, setBrk] = useState(false)
  const [sig, setSig] = useState({ fails: 0, idle: 0, delBurst: false, self: null, fastWins: 0 })
  const lastKey = useRef(Date.now()), dels = useRef([]), started = useRef(Date.now()), brkAt = useRef(0)
  const done = !!inf.code[task.id]?.done
  const kids = grade < 7
  const aff = affect(sig)

  // Редактор
  useEffect(() => {
    if (!host.current) return
    const saved = inf.code[task.id]?.src
    view.current = new EditorView({
      doc: saved || task.starter,
      parent: host.current,
      extensions: [basicSetup, python(), EditorView.lineWrapping, EditorView.updateListener.of((u) => {
        if (!u.docChanged) return
        lastKey.current = Date.now()
        let d = 0; u.changes.iterChanges((fa, ta, fb, tb, ins) => { if (ta > fa && ins.length === 0) d += ta - fa })
        if (d) { const now = Date.now(); dels.current = [...dels.current.filter(x => now - x.t < 8000), { t: now, n: d }] }
      })],
    })
    started.current = Date.now(); setOut(null); setHint(0); setAi(null); setSig(x => ({ ...x, fails: 0, self: null, delBurst: false }))
    return () => { view.current?.destroy(); view.current = null }
  }, [task.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopSpeaking(), [])

  // Бос тұру және жиі өшіру — әр 3 секунд сайын
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now()
      const burst = dels.current.filter(x => now - x.t < 8000).reduce((a, x) => a + x.n, 0) > 60
      setSig(x => ({ ...x, idle: Math.round((now - lastKey.current) / 1000), delBurst: burst }))
    }, 3000)
    return () => clearInterval(t)
  }, [])

  // Қатты қиналса — үзіліс ұсынамыз (3 минутта бір реттен жиі емес)
  useEffect(() => {
    if (aff.state === 'frustrated' && Date.now() - brkAt.current > 180000) { brkAt.current = Date.now(); setBrk(true); if (s.settings.voice) speak('Байқаймын, қиын болып жатыр. Бұл қалыпты. Бірге бір минут тыныс алайық.') }
  }, [aff.state]) // eslint-disable-line react-hooks/exhaustive-deps

  const code = () => view.current?.state.doc.toString() || ''
  const saveSrc = () => patch(x => ({ code: { ...x.code, [task.id]: { ...(x.code[task.id] || {}), src: code() } } }))
  const goLine = (n) => { const v = view.current; if (!v || !n) return; try { const l = v.state.doc.line(n); v.dispatch({ selection: { anchor: l.from, head: l.to }, scrollIntoView: true }); v.focus() } catch { /* жол жоқ */ } }

  const run = async (withCheck) => {
    if (busy) return
    uiSound('tap'); setBusy(true); saveSrc()
    const r = await runPy(code(), withCheck ? task.check : '')
    setBusy(false); setOut({ ...r, checked: withCheck })
    if (r.line) goLine(r.line)
    if (!withCheck) return
    if (r.ok) {
      const fast = Date.now() - started.current < 90000 && sig.fails === 0
      setSig(x => ({ ...x, fails: 0, fastWins: fast ? x.fastWins + 1 : 0 }))
      chime('win'); fireworks(); haptic([10, 30, 10])
      if (s.settings.voice) speak('Керемет! Барлық тест өтті.')
      if (!done) {
        const n = Object.values(inf.code).filter(c => c.done).length + 1
        patch(x => ({ code: { ...x.code, [task.id]: { ...(x.code[task.id] || {}), src: code(), done: true, hints: hint, t: Date.now() } } }))
        answer(task.unit, true)
        reward({ xp: 25 + Math.max(0, 3 - hint) * 5, coins: 10, reason: `Python: ${task.title}` })
        if (n >= 5) unlock('code_5')
      }
    } else {
      setSig(x => ({ ...x, fails: x.fails + 1, fastWins: 0 }))
      if (sig.fails === 0) answer(task.unit, false)
      haptic([20, 40, 20])
    }
  }

  const askAi = async () => {
    if (!honest && !inf.code._honest) { setHonest(true); return }
    uiSound('open'); setAi({ loading: true })
    try {
      const r = await api('/api/code-hint', { task: `${task.title}. ${task.story}`, code: code().slice(0, 3000), error: out ? (out.fail || `${out.etype || ''}: ${out.error || ''}`) : '', level: Math.min(3, hint + 1), grade, affect: aff.state })
      setAi({ text: r.text })
    } catch {
      setAi({ text: `ЖИ қазір қолжетімсіз. Мына кеңесті қолдан: ${task.hints[Math.min(2, hint)]}`, off: true })
    }
  }
  const openHint = () => { uiSound('pop'); setHint(h => Math.min(3, h + 1)); if (s.settings.voice && hint < 3) speak(task.hints[hint]) }
  const errText = out && !out.ok ? (out.etype ? (ERR_KK[out.etype] || out.etype) : null) : null
  const st = STATE[aff.state]

  return (
    <>
      <Back />
      <section className="cc-head">
        <div><span className="inf-eyebrow">F1 · {task.g}-сынып · {task.topic}</span><h1>Ayala Code Coach</h1></div>
        <span className={`cc-py ${py}`}>{py === 'ready' ? '● Python дайын' : py === 'fail' ? '● Python жүктелмеді' : '◌ Python жүктелуде…'}</span>
      </section>
      {kids && <div className="inf-card cc-kids">🧸 Code Coach 7-сыныптан басталады. Саған алгоритмді <a href="#/inf/lab/maze">робот-лабиринтте</a> үйрену қызығырақ болады!</div>}

      <div className="cc-grid">
        <aside className="cc-list" aria-label="Тапсырмалар">
          <select className="inf-select cc-sel" value={task.id} onChange={(e) => { location.hash = `/inf/code/${e.target.value}` }} aria-label="Тапсырма">
            {list.map(t => <option key={t.id} value={t.id}>{inf.code[t.id]?.done ? '✅ ' : ''}{t.g}-сынып · {t.title}</option>)}
          </select>
          <div className="cc-items">
            {list.map(t => <a key={t.id} href={`#/inf/code/${t.id}`} className={t.id === task.id ? 'on' : ''} onClick={() => uiSound('tap')}><span>{inf.code[t.id]?.done ? '✅' : '🐍'}</span><b>{t.title}</b><small>{t.g}-сынып</small></a>)}
          </div>
        </aside>

        <section className="cc-main">
          <div className="inf-card cc-task">
            <h2>{task.title} {done && <CheckCircle2 size={20} color="#34C38F" />}</h2>
            <p style={{ whiteSpace: 'pre-line' }}>{task.story}</p>
          </div>
          <div className="cc-ed" ref={host} />
          <div className="cc-bar">
            <button className="inf-btn ghost" onClick={() => run(false)} disabled={busy || py === 'fail'}><Play size={18} />Іске қосу</button>
            <button className="inf-btn" onClick={() => run(true)} disabled={busy || py === 'fail'}><CheckCircle2 size={18} />{busy ? 'Орындалуда…' : 'Тексеру'}</button>
            <button className="inf-btn ghost cc-reset" onClick={() => { view.current?.dispatch({ changes: { from: 0, to: view.current.state.doc.length, insert: task.starter } }); setOut(null) }} aria-label="Бастапқы кодқа қайтару"><RotateCcw size={18} /></button>
          </div>
          <AnimatePresence>{out && (
            <motion.div className={`cc-out ${out.ok ? 'ok' : 'bad'}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {out.ok && out.checked && <b>🎉 Барлық тест өтті!</b>}
              {out.ok && !out.checked && <b>Код орындалды</b>}
              {!out.ok && out.fail && <b>🧪 {out.fail}</b>}
              {errText && <p><b>{out.etype}{out.line ? ` · ${out.line}-жол` : ''}:</b> {errText}</p>}
              {out.error && out.etype !== 'Timeout' && <code>{out.error}</code>}
              {out.stdout && <pre>{out.stdout}</pre>}
              {out.ok && out.checked && <p className="cc-extra"><Sparkles size={16} /> {task.extra}</p>}
            </motion.div>
          )}</AnimatePresence>
        </section>

        <aside className="cc-side">
          <div className="inf-card cc-aff" style={{ '--st': st.c }}>
            <Slot className="cc-bot" camera={{ position: [0, 0.2, 3.3], fov: 30 }} target={[0, 0.2, 0]} label="Ayala роботы"><Robot headOnly face={st.face} look={false} scale={0.9} /></Slot>
            <div><span className="inf-eyebrow">Ayala сезімді байқайды</span><b className="cc-st">{st.t}</b><p>{st.d}</p></div>
            <div className="cc-meter" aria-label={`Қиналу деңгейі ${Math.round(aff.score * 100)}%`}><i style={{ width: `${Math.max(6, aff.score * 100)}%` }} /></div>
            <div className="cc-self" role="group" aria-label="Қазір қалайсың?">{SELF.map(x => <button key={x.id} className={sig.self === x.id ? 'on' : ''} onClick={() => { uiSound('pop'); setSig(v => ({ ...v, self: v.self === x.id ? null : x.id })) }} title={x.t}>{x.e}<small>{x.t}</small></button>)}</div>
            <small className="inf-muted">Белгілер: қате тексеріс {sig.fails} · бос тұру {sig.idle}с{sig.delBurst ? ' · көп өшіру' : ''}. Камера қолданылмайды.</small>
            {aff.state === 'frustrated' && inf.pulse?.id && <button className="inf-btn ghost cc-pulse" onClick={() => { sendPulse(inf.pulse, 'lost'); uiSound('pop') }}>🙋 Мұғалімге анонимді белгі</button>}
          </div>

          <div className="inf-card cc-hints">
            <div className="inf-row"><b><Lightbulb size={18} /> Кеңес баспалдағы</b><span className="inf-muted">{hint} / 3</span></div>
            {task.hints.slice(0, hint).map((h, i) => <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="cc-hint"><em>{['Бағыт', 'Ұғым', 'Мысал'][i]}</em><span style={{ whiteSpace: 'pre-line' }}>{h}</span></motion.p>)}
            {hint < 3 && <button className={`inf-btn ghost ${aff.state === 'confused' ? 'cc-glow' : ''}`} onClick={openHint}>{['1. Бағыт беру', '2. Ұғымды түсіндіру', '3. Мысал көрсету'][hint]}<ChevronRight size={18} /></button>}
            {!kids && <button className="inf-btn" onClick={askAi} disabled={ai?.loading}><Bot size={18} />{ai?.loading ? 'Ойланып жатыр…' : 'ЖИ кеңесі (шешімсіз)'}</button>}
            {ai?.text && <div className="cc-ai">{ai.text}{!ai.off && <button className="ai-flag" disabled={ai.flagged} onClick={async () => { if (await reportAi(ai.text, 'code-hint')) setAi(x => ({ ...x, flagged: true })) }}>{ai.flagged ? 'Шағым жіберілді' : '⚑ Шағым'}</button>}</div>}
          </div>
        </aside>
      </div>

      <Modal open={honest} onClose={() => setHonest(false)} title="ЖИ-ді адал қолдану ережесі">
        <ul className="cc-rules">
          <li>ЖИ кеңесі — түсіну үшін, дайын жауап үшін емес. Ол толық шешімді бермейді.</li>
          <li>Кодыңды өзің жазып, өзің түсіндіре алуың керек (7.3.4.1).</li>
          <li>Сабақта ЖИ қолдансаң, мұғаліміңе айт.</li>
          <li>Кодқа есім, телефон, мекенжай сияқты жеке деректерді жазба.</li>
        </ul>
        <button className="inf-btn" style={{ width: '100%', marginTop: 12 }} onClick={() => { patch(x => ({ code: { ...x.code, _honest: true } })); setHonest(false); setTimeout(askAi, 50) }}><Lock size={18} />Келісемін</button>
      </Modal>

      <Modal open={brk} onClose={() => setBrk(false)} title="Бір минуттық үзіліс">
        <Breath onDone={() => { setBrk(false); setSig(x => ({ ...x, fails: Math.min(x.fails, 1), self: null })); if (hint < 3) openHint() }} />
      </Modal>
    </>
  )
}

function Breath({ onDone }) {
  const [n, setN] = useState(0)
  const [phase, setPhase] = useState('in')
  useEffect(() => {
    const t = setInterval(() => setPhase(p => { if (p === 'out') setN(x => x + 1); return p === 'in' ? 'out' : 'in' }), 4000)
    return () => clearInterval(t)
  }, [])
  const fin = n >= 3
  return (
    <div className="cc-breath">
      <motion.div className="cc-ball" animate={{ scale: phase === 'in' ? 1.35 : 0.8 }} transition={{ duration: 4, ease: 'easeInOut' }}><Wind size={34} /></motion.div>
      <b>{fin ? 'Жарайсың! Енді жеңілірек қадаммен жалғастырайық.' : phase === 'in' ? 'Терең дем ал…' : 'Ақырын дем шығар…'}</b>
      <p className="inf-muted">Қате — үйренудің бөлігі. Ең мықты программистер де күн сайын қателеседі.</p>
      <button className="inf-btn" onClick={onDone}>{fin ? 'Келесі кеңеспен жалғастыру' : 'Үзілісті өткізіп жіберу'}</button>
    </div>
  )
}

const CSS_CC = `
.cc-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.cc-head h1 { font-family: 'Onest', sans-serif; font-size: clamp(28px, 4vw, 40px); font-weight: 900; color: var(--ink); }
.cc-py { font-size: 13px; font-weight: 800; padding: 6px 12px; border-radius: 999px; background: #FFF6E0; color: #B07A00; } .cc-py.ready { background: #E6FBF2; color: #168A5C; } .cc-py.fail { background: #FFECEC; color: #C24242; }
.cc-kids { font-weight: 600; } .cc-kids a { color: #2F8FD0; text-decoration: underline; }
.cc-grid { display: grid; grid-template-columns: 220px minmax(0, 1fr) 300px; gap: 14px; align-items: start; }
.cc-sel { display: none; margin: 0 0 10px; }
.cc-items { display: flex; flex-direction: column; gap: 6px; }
.cc-items a { display: grid; grid-template-columns: 26px 1fr; column-gap: 6px; padding: 8px 10px; border-radius: 14px; background: rgba(255,255,255,.7); } .cc-items a span { grid-row: span 2; font-size: 18px; align-self: center; } .cc-items a b { font-size: 14px; color: var(--ink); } .cc-items a small { font-size: 12px; color: var(--muted); }
.cc-items a.on { background: #fff; box-shadow: inset 0 0 0 2px #7FCBFF; }
.cc-task h2 { display: flex; align-items: center; gap: 8px; font-size: 20px; font-weight: 900; color: var(--ink); } .cc-task p { margin-top: 6px; color: var(--ink-2); }
.cc-ed { border-radius: 18px; overflow: hidden; background: #fff; box-shadow: inset 0 0 0 1.5px #CDEBFF, 0 14px 30px -24px rgba(40,120,180,.6); }
.cc-ed .cm-editor { min-height: 220px; max-height: 420px; font-size: 15px; } .cc-ed .cm-editor.cm-focused { outline: none; } .cc-ed .cm-scroller { font-family: 'JetBrains Mono', Consolas, monospace; } .cc-ed .cm-gutters { background: #F2FAFF; border-right: 1px solid #DDF0FF; color: #8DB5CF; }
.cc-bar { display: flex; gap: 8px; margin: 10px 0; flex-wrap: wrap; } .cc-reset { padding: 0 14px; }
.cc-out { padding: 12px 14px; border-radius: 16px; margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px; font-size: 15px; } .cc-out.ok { background: #EFFFF7; box-shadow: inset 0 0 0 1.5px #A8EBCF; } .cc-out.bad { background: #FFF8EC; box-shadow: inset 0 0 0 1.5px #FFD9A0; }
.cc-out pre, .cc-out code { font-family: 'JetBrains Mono', Consolas, monospace; font-size: 13.5px; background: rgba(255,255,255,.8); padding: 8px 10px; border-radius: 10px; white-space: pre-wrap; word-break: break-word; }
.cc-extra { display: flex; align-items: center; gap: 6px; font-weight: 700; color: #2F8FD0; }
.cc-aff { display: flex; flex-direction: column; gap: 8px; } .cc-aff > div:nth-child(2) p { font-size: 14px; color: var(--ink-2); }
.cc-bot { height: 120px; margin: -6px 0 -10px; }
.cc-st { display: block; font-size: 20px; font-weight: 900; color: var(--st); }
.cc-meter { height: 10px; border-radius: 99px; background: #EAF5FD; overflow: hidden; } .cc-meter i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #34C38F, #F5B53F 60%, #FF7A7A); transition: width .6s; }
.cc-self { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; } .cc-self button { display: flex; flex-direction: column; align-items: center; font-size: 24px; padding: 6px 2px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1.5px #E1F1FC; } .cc-self small { font-size: 10.5px; font-weight: 700; color: var(--muted); } .cc-self button.on { box-shadow: inset 0 0 0 2px #3FA8E3; background: #EEF8FF; }
.cc-pulse { width: 100%; }
.cc-hints { display: flex; flex-direction: column; gap: 8px; } .cc-hints .inf-btn { width: 100%; }
.cc-hint { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 14px; background: #F2FAFF; font-size: 14px; } .cc-hint em { font-style: normal; font-size: 11px; font-weight: 900; letter-spacing: .08em; text-transform: uppercase; color: #2F8FD0; } .cc-hint span { font-family: inherit; }
.cc-glow { animation: ccGlow 1.4s ease-in-out infinite; } @keyframes ccGlow { 50% { box-shadow: inset 0 0 0 2px #7FCBFF, 0 0 0 6px rgba(127,203,255,.35); } }
.cc-ai { padding: 12px; border-radius: 14px; background: linear-gradient(180deg, #F0F9FF, #fff); box-shadow: inset 0 0 0 1.5px #CDEBFF; font-size: 14.5px; white-space: pre-line; }
.cc-rules { display: grid; gap: 8px; padding-left: 18px; }
.cc-breath { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; padding: 10px 0; }
.cc-ball { width: 120px; height: 120px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: radial-gradient(circle at 35% 30%, #BFE8FF, #3FA8E3); box-shadow: 0 20px 40px -18px #2F9BEA; margin: 20px 0; }
@media (max-width: 1100px) { .cc-grid { grid-template-columns: minmax(0, 1fr) 280px; } .cc-list { grid-column: 1 / -1; } .cc-items { display: none; } .cc-sel { display: block; } }
@media (max-width: 767px) { .cc-grid { grid-template-columns: 1fr; } .cc-side { order: 3; } }
`
// Бет стильдерін бір рет қосу
if (typeof document !== 'undefined' && !document.getElementById('cc-css')) { const st = document.createElement('style'); st.id = 'cc-css'; st.textContent = CSS_CC; document.head.appendChild(st) }
