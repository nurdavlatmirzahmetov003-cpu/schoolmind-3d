// 38–41-блоктар: Smart Learning — каталог (07-learning-01), сабақ (02), тест (03), сыныпқа қосылу (04)
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronRight, ChevronDown, Users, BookOpen, Home, Zap, MessageCircle, CheckCircle2, HelpCircle, BarChart3, Star, GraduationCap, ScanLine, Info, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { LESSONS } from '../data/lessons'
import { SLIDES, CODE_Q, TOPIC_META } from '../data/learnSlides'
import { highlight } from '../components/Markdown'
import { api } from '../lib/api'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import { EmotionGem } from '../three/library/Props'
import { TeacherBot, OpenBook, PythonLogo, Monitor, Bulb, Flowchart, AIChip, StudyCard } from '../three/library/Learn3D'

const MOODS = [['joy', 'Қуанышты'], ['calm', 'Сабырлы'], ['surprise', 'Құштар']]
const ICON3D = { monitor: () => <Monitor scale={0.85} />, bulb: () => <Bulb scale={0.82} />, flow: () => <Flowchart scale={0.82} />, chip: () => <AIChip scale={0.82} /> }
const lvlOf = (s, id) => s.learn[id]?.level || 1

export default function Learn({ sub, id }) {
  if (sub === 'lesson') return <Lesson id={id || 'python'} />
  if (sub === 'quiz') return <Quiz id={id || 'python'} />
  if (sub === 'class') return <JoinClass />
  return <Catalog />
}

function Code({ code, dark = true }) {
  const lines = code.split('\n')
  return (
    <div className={`ln-code ${dark ? 'dark' : 'light'}`}>
      {dark && <div className="ln-dots"><i /><i /><i /></div>}
      <pre>{lines.map((l, i) => <div key={i} className="ln-row"><span className="ln-no">{i + 1}</span><code>{highlight(l)}</code></div>)}</pre>
    </div>
  )
}

// ================= 38: Каталог =================
function Catalog() {
  const { s, set } = useApp()
  const mood = s.learnMood || 'joy'
  const py = s.learn.python || { correct: 0, done: false }
  const pyPct = py.done ? 100 : Math.min(95, Math.round(((py.slide || 0) + 1) / SLIDES.python.length * 60 + (py.correct || 0) * 5))
  const pick = (k) => { set(x => ({ ...x, learnMood: k })); uiSound('tap'); speak(k === 'calm' ? 'Жақсы, асықпай, баяу түсіндіремін.' : k === 'surprise' ? 'Керемет! Қызықты есептер дайындадым!' : 'Тамаша! Бүгін бірге көп нәрсе үйренеміз!') }
  return (
    <div className="ln">
      <style>{CSS}</style>
      <motion.h1 className="ln-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Smart Learning</motion.h1>
      <motion.section className="ln-banner" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <span className="ln-cloud" style={{ right: '4%', top: '-10%', width: '24%', height: '60%' }} /><span className="ln-cloud" style={{ left: '50%', bottom: '-30%', width: '30%', height: '60%' }} />
        <h2>Бүгін оқуға дайынсың ба?</h2>
        <div className="ln-moods" role="radiogroup" aria-label="Көңіл күй">
          {MOODS.map(([k, t]) => (
            <button key={k} role="radio" aria-checked={mood === k} className={mood === k ? 'on' : ''} onClick={() => pick(k)}>
              {mood === k && <span className="ln-ok"><Check strokeWidth={3} /></span>}
              <Slot className="ln-mg" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label={t}><EmotionGem emotion={k} spin={mood === k} glow={false} scale={1.05} /></Slot>
              <span>{t}</span>
            </button>
          ))}
        </div>
        <i className="ln-bdiv" />
        <b className="ln-sb"><GraduationCap strokeWidth={2} />Білгір</b>
      </motion.section>
      <Slot className="ln-bot" camera={{ position: [0, 1.35, 5.6], fov: 30 }} target={[0, 1.35, 0]} label="Білгір кітап ұстап, саусағын көтеріп тұр">
        <group rotation-y={-0.25}><TeacherBot holdL={<OpenBook position={[0, -0.22, 0.12]} rotation={[0.3, 0.4, 0]} scale={0.95} />} shadow={false} onPoke={() => speak('Сұрағың болса, маған айт!')} /></group>
      </Slot>
      <motion.section className="ln-course" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Slot className="ln-py" camera={{ position: [0, 0.55, 4.2], fov: 30 }} target={[0, 0.15, 0]} label="Python логотипі"><PythonLogo /></Slot>
        <div className="ln-cinfo"><h3>Python негіздері</h3><p>Курс прогресі: <b>{pyPct}%</b></p><div className="ln-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${pyPct}%` }} transition={{ duration: 0.9 }} /></div></div>
        <div className="ln-cbtn">
          <a href="#/learn/lesson/python" className="pri" onClick={() => uiSound('tap')}>Жалғастыру<ChevronRight strokeWidth={2.4} /></a>
          <a href="#/learn/class" className="sec" onClick={() => uiSound('tap')}><Users strokeWidth={1.9} />{s.myClass ? s.myClass.name.split(' ')[0] + ' сыныбы' : 'Сыныпқа қосылу'}</a>
        </div>
      </motion.section>
      <div className="ln-topics">
        {LESSONS.filter(l => l.id !== 'python').map((l, i) => { const m = TOPIC_META[l.id], I = ICON3D[m.icon]; return (
          <motion.a key={l.id} href={`#/learn/lesson/${l.id}`} className="ln-topic" onClick={() => uiSound('tap')} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05 }} whileHover={{ y: -4 }}>
            <Slot className="ln-ti" camera={{ position: [0, 0.1, 4.0], fov: 30 }} target={[0, 0, 0]} label={l.title}><I /></Slot>
            <b>{m.short}<ChevronRight strokeWidth={2.4} /></b>
            <span className="ln-cnt"><BookOpen strokeWidth={2} />{m.lessons} сабақ{s.learn[l.id]?.done ? ' · ✓' : ''}</span>
          </motion.a>
        ) })}
      </div>
    </div>
  )
}

// ================= 39: Сабақ =================
function Lesson({ id }) {
  const { s, set, reward } = useApp()
  const L = LESSONS.find(l => l.id === id) || LESSONS[0]
  const slides = SLIDES[L.id] || SLIDES.python
  const prog = s.learn[L.id] || {}
  const [i, setI] = useState(() => Math.min(prog.slide ?? (L.id === 'python' ? 2 : 0), slides.length - 1))
  const [mode, setMode] = useState(s.learnMood === 'calm' ? 'short' : 'short')
  const [menu, setMenu] = useState(false)
  const [fb, setFb] = useState(null)
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState(false)
  const sl = slides[i]
  useEffect(() => { setExtra(''); setFb(null) }, [i])
  const save = (patch) => set(x => ({ ...x, learn: { ...x.learn, [L.id]: { level: 1, correct: 0, wrong: 0, ...x.learn[L.id], ...patch(x.learn[L.id] || {}) } } }))
  const feedback = (k) => {
    setFb(k); haptic(6); uiSound('tap')
    if (k === 'no' || k === 'hard') { setMode('long'); save(p => ({ level: Math.max(1, (p.level || 1) - 1) })); speak(k === 'no' ? 'Ештеңе етпейді! Толығырақ түсіндірейін.' : 'Жақсы, баяулатайық. Толық түсіндірме ашылды.') }
    if (k === 'ok') { chime('ok'); speak('Жарайсың! Келесіге өтейік.') }
    if (k === 'easy') { save(p => ({ level: Math.min(3, (p.level || 1) + 1) })); speak('Керемет! Деңгейді көтердім.') }
  }
  const next = () => {
    uiSound('tap')
    if (i < slides.length - 1) { setI(i + 1); save(() => ({ slide: i + 1 })); reward?.({ xp: 3, reason: 'Сабақ слайды' }) }
    else { save(() => ({ slide: 0 })); location.hash = `/learn/quiz/${L.id}` }
  }
  const askExample = async () => {
    setBusy(true); uiSound('tap')
    try {
      const r = await Promise.race([api('/api/generate', { prompt: `Оқушыға (${s.profile.age === 'kid' ? '7-12' : '13-17'} жас) «${sl.t}» тақырыбына өте қысқа (2 сөйлем) түсінікті өмірлік мысал жаз. Код жазба.` }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 9000))])
      setExtra(r.text)
    } catch { setExtra(`Мысалы: ${sl.l.split('.')[0]}. Мұны күнделікті өміріңнен ойлап көр — бұл сабақты бекітеді!`) }
    setBusy(false)
  }
  return (
    <div className="ln">
      <style>{CSS}</style>
      <nav className="ln-crumb" aria-label="Жол"><a href="#/home"><Home strokeWidth={2} /></a><ChevronRight strokeWidth={2.2} /><a href="#/learn">Smart Learning</a><span>/</span><b>{L.id === 'python' ? 'Python' : TOPIC_META[L.id]?.short}</b></nav>
      <div className="ln-ttl">
        <h1>{L.title}</h1>
        <div className="ln-mode"><button onClick={() => setMenu(m => !m)} aria-expanded={menu}><Zap strokeWidth={2} fill="currentColor" />{mode === 'short' ? 'Қысқа режим' : 'Толық режим'}<ChevronDown strokeWidth={2.4} /></button>
          <AnimatePresence>{menu && <motion.div className="ln-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{[['short', 'Қысқа режим'], ['long', 'Толық режим']].map(([k, t]) => <button key={k} onClick={() => { setMode(k); setMenu(false) }}>{t}{mode === k && <Check strokeWidth={3} />}</button>)}</motion.div>}</AnimatePresence></div>
      </div>
      <motion.section className="ln-card" key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
        <span className="ln-cloud" style={{ right: '-4%', bottom: '10%', width: '30%', height: '30%' }} />
        <div className="ln-body">
          <span className="ln-step">{i + 1} / {slides.length}</span>
          <h2>{sl.t}</h2>
          <p>{mode === 'short' ? sl.s : sl.l}</p>
          {sl.code && <Code code={sl.code} />}
          <AnimatePresence>{extra && <motion.p className="ln-extra" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>💡 {extra}</motion.p>}</AnimatePresence>
        </div>
        <button className="ln-ask" onClick={askExample} disabled={busy}><MessageCircle strokeWidth={2} />{busy ? 'Ойланып жатыр…' : 'Мысал сұра'}</button>
      </motion.section>
      <Slot className="ln-bot2" camera={{ position: [0, 1.3, 6.2], fov: 30 }} target={[0, 1.3, 0]} label="Білгір түсіндіріп тұр">
        <group rotation-y={-0.3}><TeacherBot holdL={<OpenBook position={[0, -0.22, 0.12]} rotation={[0.3, 0.5, 0]} scale={1.05} />} shadow={false} onPoke={() => speak(mode === 'short' ? sl.s : sl.l)} /></group>
      </Slot>
      <div className="ln-fb">
        {[['ok', 'Түсіндім', CheckCircle2], ['no', 'Түсінбедім', HelpCircle], ['hard', 'Қиын', BarChart3], ['easy', 'Оңай', Star]].map(([k, t, I]) => (
          <motion.button key={k} className={fb === k || (k === 'ok' && !fb) ? 'on' : ''} onClick={() => feedback(k)} whileTap={{ scale: 0.97 }}><I strokeWidth={2} />{t}</motion.button>
        ))}
        <i />
        <motion.button className="ln-next" onClick={next} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>{i < slides.length - 1 ? 'Келесі' : 'Тест'}<ChevronRight strokeWidth={2.4} /></motion.button>
      </div>
    </div>
  )
}

// ================= 40: Тест =================
function Quiz({ id }) {
  const { s, set, reward, unlock } = useApp()
  const L = LESSONS.find(l => l.id === id) || LESSONS[0]
  const lvl = lvlOf(s, L.id)
  const qs = useMemo(() => {
    const base = L.questions.filter(q => q.l <= lvl + 1).slice(0, 4).map(q => ({ q: q.q.replace(/`/g, ''), o: q.o, c: q.c }))
    const cq = CODE_Q[L.id]
    const arr = [...base]; if (cq) arr.splice(1, 0, cq)
    return arr.slice(0, 5)
  }, [L, lvl])
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [checked, setChecked] = useState(false)
  const [score, setScore] = useState(0)
  const [done, setDone] = useState(false)
  const [hint, setHint] = useState(false)
  const q = qs[i]
  const check = () => {
    if (pick === null) { speak('Алдымен бір жауапты таңда'); return }
    if (!checked) {
      const ok = pick === q.c; setChecked(true); haptic(ok ? 10 : 20)
      if (ok) { chime('win'); setScore(x => x + 1); speak('Дұрыс! Жарайсың!') } else { chime('bad'); speak('Дұрыс жауап басқа. Қатеден де үйренеміз!') }
      set(x => { const p = x.learn[L.id] || { level: 1, correct: 0, wrong: 0 }; return { ...x, learn: { ...x.learn, [L.id]: { ...p, correct: p.correct + (ok ? 1 : 0), wrong: p.wrong + (ok ? 0 : 1) } } } })
      return
    }
    if (i < qs.length - 1) { setI(i + 1); setPick(null); setChecked(false); setHint(false); uiSound('tap') }
    else {
      setDone(true); const pct = Math.round(((score) / qs.length) * 100)
      reward?.({ xp: 10 + score * 5, coins: score * 2, reason: `${L.title} тесті` })
      if (pct >= 80) { pop(0.5, 0.4); set(x => ({ ...x, learn: { ...x.learn, [L.id]: { ...x.learn[L.id], done: true, level: Math.min(3, (x.learn[L.id]?.level || 1) + 1) } } })); unlock?.('learn_1') }
    }
  }
  const pct = Math.round(((i + (checked ? 1 : 0)) / qs.length) * 100)
  return (
    <div className="ln">
      <style>{CSS}</style>
      <div className="qz-head"><span className="qz-ic"><GraduationCap strokeWidth={1.9} /></span><h1>Біліміңді тексер</h1></div>
      <motion.section className="qz" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
        <div className="qz-top"><div className="qz-bar"><motion.i animate={{ width: `${Math.max(4, done ? 100 : pct)}%` }} /></div><span>{done ? qs.length : i + 1} / {qs.length}</span></div>
        <div className="qz-in">
          {done ? (
            <div className="qz-res">
              <h2>{score >= qs.length * 0.8 ? 'Керемет! 🎉' : score >= qs.length / 2 ? 'Жақсы нәтиже! 👍' : 'Тағы бір рет байқап көр 💜'}</h2>
              <p>{qs.length} сұрақтың <b>{score}</b>-іне дұрыс жауап бердің.</p>
              <div className="qz-rb"><a href={`#/learn/lesson/${L.id}`} className="sec">Сабақты қайталау</a><a href="#/learn" className="pri">Каталогқа оралу<ChevronRight strokeWidth={2.4} /></a></div>
            </div>
          ) : (
            <div className="qz-q">
              <AnimatePresence mode="wait"><motion.h2 key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{q.q}</motion.h2></AnimatePresence>
              {q.code && <Code code={q.code} dark={false} />}
              <div className={`qz-opts n${q.o.length}`} role="radiogroup" aria-label="Жауаптар">
                {q.o.map((o, k) => { const st = checked ? (k === q.c ? 'ok' : k === pick ? 'bad' : '') : ''; return (
                  <button key={k} role="radio" aria-checked={pick === k} disabled={checked} className={`${pick === k ? 'on' : ''} ${st}`} onClick={() => { setPick(k); uiSound('tap') }}><i />{o}</button>
                ) })}
              </div>
            </div>
          )}
          <aside className="qz-help">
            <Slot className="qz-bot" camera={{ position: [0, 1.15, 6.4], fov: 30 }} target={[0, 1.05, 0]} label="Білгір кітап оқып отыр"><group rotation-y={-0.2}><TeacherBot pose="read" shadow={false} /></group></Slot>
            <button className="qz-hint" onClick={() => { setHint(h => !h); const h = q?.hint || 'Сұрақты баяу қайта оқы: кілт сөз қайсы?'; if (!hint) speak(h) }}>{hint ? (q?.hint || 'Сұрақты баяу қайта оқы: кілт сөз қайсы?') : 'Көмек керек пе?'}</button>
          </aside>
        </div>
        {!done && <motion.button className="qz-go" onClick={check} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>{checked ? (i < qs.length - 1 ? 'Келесі сұрақ' : 'Нәтижені көру') : 'Жауапты тексер'}<ChevronRight strokeWidth={2.4} /></motion.button>}
      </motion.section>
    </div>
  )
}

// ================= 41: Сыныпқа қосылу =================
function JoinClass() {
  const { s, set, reward, toast } = useApp()
  const [code, setCode] = useState(() => (location.hash.match(/class=([A-Z0-9]{6})/i)?.[1] || (s.profile.demo ? 'INF7A2' : '')).toUpperCase())
  const [busy, setBusy] = useState(false)
  const [scan, setScan] = useState(false)
  const [fb, setFb] = useState({ clarity: 4, mood: 'calm', hard: '' })
  const my = s.myClass
  const video = useRef(null)
  const join = async () => {
    if (code.length !== 6) { toast('Код 6 таңбадан тұрады', '⚠️'); return }
    setBusy(true)
    try {
      if (code === 'INF7A2') set(x => ({ ...x, myClass: { code, name: '7«А» Информатика (демо)', studentId: 'me' } }))
      else { const r = await api('/api/classes/join', { code, name: s.profile.name, studentId: my?.studentId }); set(x => ({ ...x, myClass: { code: r.code, name: r.name, studentId: r.studentId, tasks: r.tasks } })) }
      chime('win'); pop(0.5, 0.4); speak('Сыныпқа қосылдың! Мұғалімің енді тапсырмаларды жібере алады.')
    } catch (e) { chime('bad'); toast(e.message || 'Қосылу мүмкін болмады', '⚠️') }
    setBusy(false)
  }
  // QR: BarcodeDetector бар браузерлерде камерадан оқиды
  useEffect(() => {
    if (!scan) return
    let stream, stop = false
    ;(async () => {
      if (!('BarcodeDetector' in window)) { toast('Бұл браузер QR оқуды қолдамайды — кодты қолмен енгіз', 'ℹ️'); setScan(false); return }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        video.current.srcObject = stream; await video.current.play()
        const det = new window.BarcodeDetector({ formats: ['qr_code'] })
        while (!stop) {
          const r = await det.detect(video.current).catch(() => [])
          const m = r[0]?.rawValue?.match(/class=([A-Z0-9]{6})|^([A-Z0-9]{6})$/i)
          if (m) { setCode((m[1] || m[2]).toUpperCase()); setScan(false); chime('ok'); break }
          await new Promise(ok => setTimeout(ok, 300))
        }
      } catch { toast('Камераға рұқсат керек', '⚠️'); setScan(false) }
    })()
    return () => { stop = true; stream?.getTracks().forEach(t => t.stop()) }
  }, [scan]) // eslint-disable-line react-hooks/exhaustive-deps
  const sendFb = async () => {
    setBusy(true)
    try {
      if (my.code === 'INF7A2') set(x => { const c = x.classes?.[0]; return c ? { ...x, classes: [{ ...c, feedback: [...c.feedback, { lesson: 'Python негіздері', ...fb }] }] } : x })
      else await api('/api/classes/feedback', { code: my.code, lesson: 'Python негіздері', ...fb })
      reward({ xp: 10, coins: 3, reason: 'Сабаққа кері байланыс' }); toast('Анонимді жіберілді', '💜', 'success'); setFb(f => ({ ...f, hard: '' }))
    } catch (e) { toast(e.message, '⚠️') }
    setBusy(false)
  }
  return (
    <div className="ln">
      <style>{CSS}</style>
      <div className="jc-head"><span className="jc-ic">🎓</span><h1>Smart Learning</h1></div>
      <motion.section className="jc" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
        <span className="ln-cloud" style={{ right: '-4%', bottom: '4%', width: '34%', height: '30%' }} />
        <div className="jc-l">
          <h2><Users strokeWidth={0} fill="url(#jcg)" className="jc-u" /><svg width="0" height="0" aria-hidden><defs><linearGradient id="jcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7CD1FF" /><stop offset="1" stopColor="#5FA8FF" /></linearGradient></defs></svg>{my ? 'Менің сыныбым' : 'Сыныпқа қосылу'}</h2>
          {my ? (
            <div className="jc-my">
              <p className="jc-name">{my.name}</p><p className="jc-code">Код: <b>{my.code}</b></p>
              <h3>Бүгінгі сабақ қалай болды?</h3>
              <p className="jc-anon">🔒 Анонимді: мұғалім атыңды көрмейді.</p>
              <div className="jc-stars" role="radiogroup" aria-label="Түсініктілігі">{[1, 2, 3, 4, 5].map(n => <button key={n} role="radio" aria-checked={fb.clarity === n} onClick={() => setFb({ ...fb, clarity: n })} className={n <= fb.clarity ? 'on' : ''}>★</button>)}</div>
              <input className="jc-in sm" value={fb.hard} onChange={(e) => setFb({ ...fb, hard: e.target.value.slice(0, 120) })} placeholder="Не қиын болды? (міндетті емес)" />
              <div className="jc-row"><button className="jc-go" onClick={sendFb} disabled={busy}>Анонимді жіберу<ChevronRight strokeWidth={2.4} /></button><button className="jc-qr" onClick={() => set(x => ({ ...x, myClass: null }))}>Сыныптан шығу</button></div>
            </div>
          ) : <>
            <label className="jc-lbl" htmlFor="jc-code">Сынып коды</label>
            <input id="jc-code" className="jc-in" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="ABC123" autoComplete="off" onKeyDown={(e) => e.key === 'Enter' && join()} />
            <motion.button className="jc-go" onClick={join} disabled={busy} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>Қосылу<ChevronRight strokeWidth={2.4} /></motion.button>
            <button className="jc-qr" onClick={() => setScan(true)}><ScanLine strokeWidth={2} />QR оқу</button>
            <p className="jc-info"><Info strokeWidth={2} />Кодты мұғалімнен ал</p>
          </>}
        </div>
        <Slot className="jc-bot" camera={{ position: [0, 1.35, 5.4], fov: 30 }} target={[0, 1.2, 0]} label="Білгір куәлігін көрсетіп, бас бармағын көтеріп отыр">
          <group rotation-y={-0.2}><TeacherBot pose="sitThumbs" holdL={<StudyCard position={[0, -0.2, 0.18]} rotation={[0.1, 0.35, 0.1]} scale={1.05} />} shadow={false} /></group>
        </Slot>
      </motion.section>
      <AnimatePresence>{scan && <motion.div className="jc-scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><video ref={video} playsInline muted /><span className="jc-frame" /><button onClick={() => setScan(false)} aria-label="Жабу"><X strokeWidth={2.4} /></button></motion.div>}</AnimatePresence>
    </div>
  )
}

const CSS = `
.ln { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; }
.ln-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-22 * var(--u)) 0 0 calc(16 * var(--u)); }
.ln-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.9), rgba(255,255,255,0)); pointer-events: none; }
.ln-banner { position: relative; height: calc(254 * var(--u)); margin-top: calc(20 * var(--u)); border-radius: calc(40 * var(--u)); padding: calc(28 * var(--u)) calc(40 * var(--u)); overflow: hidden;
  background: linear-gradient(100deg, rgba(255,255,255,.8), rgba(232, 249, 255,.75) 55%, rgba(206,224,255,.8)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; }
.ln-banner h2 { font-size: calc(36 * var(--u)); font-weight: 500; color: #12242E; margin: 0; }
.ln-moods { display: flex; gap: calc(14 * var(--u)); margin-top: calc(18 * var(--u)); }
.ln-moods button { position: relative; width: calc(146 * var(--u)); height: calc(138 * var(--u)); border-radius: calc(26 * var(--u)); border: 2.5px solid transparent; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: calc(10 * var(--u)); }
.ln-moods button.on { border-color: #55B7F2; background: rgba(241, 250, 255,.75); } .ln-moods span:not(.ln-ok) { font-size: calc(20 * var(--u)); color: #12242E; position: relative; }
.ln-mg { position: absolute; left: 0; right: 0; top: calc(4 * var(--u)); height: calc(96 * var(--u)); }
.ln-ok { position: absolute; right: calc(-10 * var(--u)); top: calc(-10 * var(--u)); z-index: 2; width: calc(34 * var(--u)); height: calc(34 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 0 0 3px #fff; } .ln-ok svg { width: calc(18 * var(--u)); height: calc(18 * var(--u)); }
.ln-bdiv { position: absolute; left: calc(522 * var(--u)); top: calc(96 * var(--u)); width: 2px; height: calc(128 * var(--u)); background: #D0E3EE; }
.ln-sb { position: absolute; left: calc(556 * var(--u)); top: calc(118 * var(--u)); display: inline-flex; align-items: center; gap: calc(12 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; } .ln-sb svg { width: calc(40 * var(--u)); height: calc(40 * var(--u)); color: #2F95CF; }
.ln-bot { position: absolute; left: calc(730 * var(--u)); top: calc(-14 * var(--u)); width: calc(390 * var(--u)); height: calc(316 * var(--u)); }
.ln-course { display: flex; align-items: center; height: calc(196 * var(--u)); margin-top: calc(22 * var(--u)); padding: 0 calc(44 * var(--u)) 0 calc(28 * var(--u)); border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.82), rgba(243, 250, 255,.7)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.35); }
.ln-py { width: calc(240 * var(--u)); height: calc(200 * var(--u)); flex: none; }
.ln-cinfo { flex: 1; padding-left: calc(30 * var(--u)); } .ln-cinfo h3 { font-family: 'Onest', sans-serif; font-size: calc(38 * var(--u)); font-weight: 800; color: #12242E; margin: 0; letter-spacing: -0.02em; }
.ln-cinfo p { margin: calc(16 * var(--u)) 0 0; font-size: calc(23 * var(--u)); color: #273B46; } .ln-cinfo p b { font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); color: #3FA8E3; margin-left: 6px; }
.ln-bar { width: calc(500 * var(--u)); height: calc(18 * var(--u)); margin-top: calc(14 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; } .ln-bar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); }
.ln-cbtn { display: grid; gap: calc(14 * var(--u)); width: calc(336 * var(--u)); }
.ln-cbtn a { height: calc(56 * var(--u)); border-radius: calc(18 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 500; }
.ln-cbtn .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 12px 24px -12px rgba(47, 157, 224,.7); } .ln-cbtn .sec { background: rgba(255,255,255,.85); border: 1.5px solid #D2EEFF; color: #12242E; } .ln-cbtn svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .ln-cbtn .sec svg { color: #3FA8E3; }
.ln-topics { display: grid; grid-template-columns: repeat(4, 1fr); gap: calc(16 * var(--u)); margin-top: calc(22 * var(--u)); }
.ln-topic { position: relative; height: calc(276 * var(--u)); border-radius: calc(32 * var(--u)); display: flex; flex-direction: column; justify-content: flex-end; padding: 0 calc(30 * var(--u)) calc(22 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.85), rgba(243, 250, 255,.72)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(44 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.4); }
.ln-ti { position: absolute; left: 0; right: 0; top: calc(4 * var(--u)); height: calc(170 * var(--u)); }
.ln-topic b { display: flex; align-items: center; justify-content: space-between; white-space: nowrap; font-family: 'Onest', sans-serif; font-size: calc(26 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; } .ln-topic b svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); color: #3FA8E3; }
.ln-cnt { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); margin-top: calc(12 * var(--u)); height: calc(38 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: 999px; background: rgba(230, 246, 255,.85); font-size: calc(19 * var(--u)); color: #273B46; width: calc(232 * var(--u)); } .ln-cnt svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); color: #2F95CF; }
/* сабақ */
.ln-crumb { display: flex; align-items: center; gap: calc(12 * var(--u)); margin: calc(-20 * var(--u)) 0 0 calc(14 * var(--u)); font-size: calc(24 * var(--u)); color: #273B46; } .ln-crumb svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); color: #355566; } .ln-crumb b { color: #3FA8E3; font-weight: 600; }
.ln-ttl { display: flex; align-items: center; gap: calc(30 * var(--u)); margin: calc(18 * var(--u)) 0 0 calc(12 * var(--u)); } .ln-ttl h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(52 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.ln-mode { position: relative; } .ln-mode > button { display: inline-flex; align-items: center; gap: calc(12 * var(--u)); height: calc(48 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: 999px; background: rgba(218, 241, 255,.85); color: #2F95CF; font-size: calc(21 * var(--u)); } .ln-mode svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ln-menu { position: absolute; left: 0; top: calc(100% + 6px); z-index: 20; width: 190px; padding: 6px; border-radius: 14px; background: #fff; box-shadow: 0 18px 40px -16px rgba(40, 117, 160,.45); } .ln-menu button { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 9px 10px; border-radius: 10px; font-size: 14px; font-weight: 600; color: #273B46; } .ln-menu button:hover { background: #EDF8FF; } .ln-menu svg { width: 16px; height: 16px; color: #22A060; }
.ln-card { position: relative; height: calc(522 * var(--u)); margin-top: calc(28 * var(--u)); border-radius: calc(40 * var(--u)); padding: calc(52 * var(--u)) 0 0 calc(54 * var(--u)); overflow: hidden; background: linear-gradient(100deg, rgba(255,255,255,.78), rgba(233, 247, 255,.65) 55%, rgba(214,228,255,.75)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; }
.ln-body { position: relative; width: calc(622 * var(--u)); } .ln-step { font-size: calc(17 * var(--u)); color: #687D88; }
.ln-body h2 { font-family: 'Onest', sans-serif; font-size: calc(56 * var(--u)); font-weight: 800; color: #12242E; margin: calc(6 * var(--u)) 0 0; letter-spacing: -0.02em; }
.ln-body > p:not(.ln-extra) { font-size: calc(27 * var(--u)); color: #12242E; margin: calc(28 * var(--u)) 0 calc(34 * var(--u)); line-height: 1.4; }
.ln-extra { font-size: calc(19 * var(--u)); color: #2E6D8E; background: rgba(255,255,255,.85); border-radius: 16px; padding: 10px 14px; margin-top: calc(16 * var(--u)); }
.ln-code { border-radius: calc(26 * var(--u)); overflow: hidden; }
.ln-code.dark { background: linear-gradient(180deg, #2A4D5E, #22404F); box-shadow: 0 16px 34px -18px rgba(21, 65, 89,.7); }
.ln-code.light { background: rgba(241, 250, 255,.85); border: 1.5px solid #DEEEF8; }
.ln-dots { display: flex; gap: calc(12 * var(--u)); padding: calc(18 * var(--u)) calc(30 * var(--u)) calc(14 * var(--u)); border-bottom: 1px solid rgba(255,255,255,.08); } .ln-dots i { width: calc(18 * var(--u)); height: calc(18 * var(--u)); border-radius: 50%; } .ln-dots i:nth-child(1) { background: #FF8FA3; } .ln-dots i:nth-child(2) { background: #FFCB4A; } .ln-dots i:nth-child(3) { background: #4CD97B; }
.ln-code pre { margin: 0; padding: calc(16 * var(--u)) calc(30 * var(--u)) calc(22 * var(--u)); font-family: 'JetBrains Mono', Consolas, monospace; font-size: calc(32 * var(--u)); line-height: 1.5; overflow-x: auto; }
.ln-row { display: flex; } .ln-no { width: calc(52 * var(--u)); flex: none; color: #88A8B8; border-right: 1.5px solid rgba(150, 195, 220,.35); margin-right: calc(22 * var(--u)); }
.ln-code.dark code { color: #E6F6FF; white-space: pre; } .ln-code.light code { color: #12242E; white-space: pre; }
.ln-code.dark .tk-k { color: #FF7AD9; } .ln-code.dark .tk-f { color: #7FD8FF; } .ln-code.dark .tk-n { color: #FFE07A; } .ln-code.dark .tk-s { color: #9CF0B0; } .ln-code.dark .tk-c { color: #88A6B6; font-style: italic; }
.ln-code.light .tk-k { color: #2F55D8; } .ln-code.light .tk-f { color: #2F55D8; } .ln-code.light .tk-n { color: #2A6DB8; } .ln-code.light .tk-s { color: #1E9B6B; } .ln-code.light .tk-c { color: #889CA6; font-style: italic; }
.ln-ask { position: absolute; right: calc(156 * var(--u)); bottom: calc(32 * var(--u)); z-index: 32; display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(62 * var(--u)); padding: 0 calc(34 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.88); border: 1.5px solid #fff; box-shadow: 0 10px 24px -14px rgba(60, 146, 190,.5); font-size: calc(26 * var(--u)); color: #12242E; } .ln-ask svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #3FA8E3; }
.ln-bot2 { position: absolute; left: calc(700 * var(--u)); top: calc(46 * var(--u)); width: calc(500 * var(--u)); height: calc(540 * var(--u)); }
.ln-fb { display: flex; align-items: center; gap: calc(18 * var(--u)); height: calc(144 * var(--u)); margin-top: calc(24 * var(--u)); padding: 0 calc(28 * var(--u)) 0 calc(30 * var(--u)); border-radius: calc(36 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.35); }
.ln-fb button { display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(70 * var(--u)); padding: 0 calc(30 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.88); border: 1.5px solid #fff; box-shadow: 0 8px 20px -14px rgba(60, 146, 190,.5); font-size: calc(26 * var(--u)); color: #12242E; } .ln-fb button svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #3FA8E3; }
.ln-fb button.on { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .ln-fb button.on svg { color: #fff; }
.ln-fb > i { width: 2px; height: calc(62 * var(--u)); background: #D0E3EE; margin: 0 calc(16 * var(--u)) 0 auto; }
.ln-next { padding: 0 calc(46 * var(--u)) !important; color: #fff !important; background: linear-gradient(180deg, #5CC0FF, #2F9DE0) !important; font-size: calc(28 * var(--u)) !important; } .ln-next svg { color: #fff !important; }
/* тест */
.qz-head { display: flex; align-items: center; gap: calc(22 * var(--u)); margin: calc(-20 * var(--u)) 0 0 calc(10 * var(--u)); } .qz-head h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(52 * var(--u)); letter-spacing: -0.02em; color: #12242E; margin: 0; }
.qz-ic { width: calc(68 * var(--u)); height: calc(68 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: rgba(218, 241, 255,.92); color: #2F95CF; } .qz-ic svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); }
.qz { position: relative; margin-top: calc(26 * var(--u)); padding: calc(28 * var(--u)) calc(22 * var(--u)) calc(22 * var(--u)); border-radius: calc(40 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.35); }
.qz-top { display: flex; align-items: center; gap: calc(28 * var(--u)); padding: 0 calc(16 * var(--u)); } .qz-bar { flex: 1; height: calc(30 * var(--u)); border-radius: 999px; background: #DCEEF8; overflow: hidden; } .qz-bar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); }
.qz-top span { height: calc(48 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: rgba(255,255,255,.85); font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 800; color: #1E6286; }
.qz-in { display: grid; grid-template-columns: 1fr calc(384 * var(--u)); gap: calc(30 * var(--u)); margin-top: calc(26 * var(--u)); padding: calc(34 * var(--u)) calc(30 * var(--u)) calc(110 * var(--u)) calc(44 * var(--u)); border-radius: calc(34 * var(--u)); background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); }
.qz-q h2 { font-family: 'Onest', sans-serif; font-size: calc(44 * var(--u)); font-weight: 800; color: #12242E; margin: calc(14 * var(--u)) 0 calc(28 * var(--u)); letter-spacing: -0.02em; line-height: 1.2; }
.qz-opts { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(24 * var(--u)); margin-top: calc(40 * var(--u)); } .qz-opts.n4 { grid-template-columns: repeat(2, 1fr); }
.qz-opts button { display: flex; align-items: center; gap: calc(22 * var(--u)); min-height: calc(116 * var(--u)); padding: calc(10 * var(--u)) calc(30 * var(--u)); border-radius: calc(24 * var(--u)); background: rgba(255,255,255,.8); border: 1.5px solid #D6E6F0; font-family: 'Onest', sans-serif; font-size: calc(38 * var(--u)); font-weight: 700; color: #12242E; text-align: left; }
.qz-opts.n4 button { font-size: calc(26 * var(--u)); min-height: calc(84 * var(--u)); }
.qz-opts button i { width: calc(40 * var(--u)); height: calc(40 * var(--u)); flex: none; border-radius: 50%; border: 2.5px solid #C2D9E6; background: #fff; position: relative; }
.qz-opts button.on { color: #fff; background: linear-gradient(180deg, #5CC3FF, #2F9DE0); border-color: transparent; box-shadow: 0 14px 28px -14px rgba(47, 157, 224,.7); } .qz-opts button.on i { border-color: #fff; background: transparent; } .qz-opts button.on i::after { content: ''; position: absolute; inset: 22%; border-radius: 50%; background: #fff; }
.qz-opts button.ok { background: linear-gradient(180deg, #34D399, #10B981); color: #fff; border-color: transparent; } .qz-opts button.bad { background: linear-gradient(180deg, #FB7185, #E11D48); color: #fff; border-color: transparent; }
.qz-help { position: relative; border-radius: calc(32 * var(--u)); background: linear-gradient(180deg, #CFE3FF, #D6F1FF); overflow: hidden; min-height: calc(468 * var(--u)); } .qz-bot { position: absolute; inset: 0 0 calc(70 * var(--u)) 0; }
.qz-hint { position: absolute; left: calc(30 * var(--u)); right: calc(30 * var(--u)); bottom: calc(30 * var(--u)); z-index: 32; min-height: calc(62 * var(--u)); padding: calc(10 * var(--u)) calc(18 * var(--u)); border-radius: 999px; background: #fff; box-shadow: 0 10px 24px -14px rgba(60, 146, 190,.5); font-family: 'Onest', sans-serif; font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; }
.qz-go { position: absolute; left: 50%; transform: translateX(-50%); bottom: calc(56 * var(--u)); display: flex; align-items: center; gap: calc(30 * var(--u)); height: calc(78 * var(--u)); padding: 0 calc(70 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(36 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 16px 30px -12px rgba(47, 157, 224,.7); white-space: nowrap; } .qz-go svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.qz-res h2 { font-family: 'Onest', sans-serif; font-size: calc(48 * var(--u)); font-weight: 800; color: #12242E; margin: calc(30 * var(--u)) 0 0; } .qz-res p { font-size: calc(26 * var(--u)); color: #273B46; } .qz-rb { display: flex; gap: 12px; margin-top: calc(30 * var(--u)); flex-wrap: wrap; }
.qz-rb a { display: inline-flex; align-items: center; gap: 8px; height: calc(64 * var(--u)); padding: 0 calc(30 * var(--u)); border-radius: 999px; font-size: calc(24 * var(--u)); font-weight: 600; } .qz-rb .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .qz-rb .sec { background: #fff; border: 1.5px solid #D2EEFF; color: #12242E; } .qz-rb svg { width: 20px; height: 20px; }
/* сынып */
.jc-head { display: flex; align-items: center; gap: calc(24 * var(--u)); margin: calc(-14 * var(--u)) 0 0 calc(24 * var(--u)); } .jc-head h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(44 * var(--u)); color: #12242E; margin: 0; }
.jc-ic { width: calc(84 * var(--u)); height: calc(84 * var(--u)); border-radius: calc(24 * var(--u)); display: grid; place-items: center; font-size: calc(46 * var(--u)); background: rgba(255,255,255,.85); box-shadow: 0 12px 26px -16px rgba(60, 146, 190,.5); }
.jc { position: relative; height: calc(620 * var(--u)); margin-top: calc(24 * var(--u)); border-radius: calc(44 * var(--u)); overflow: hidden; background: linear-gradient(100deg, rgba(255,255,255,.78), rgba(232, 249, 255,.66) 55%, rgba(214,226,255,.75)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; }
.jc-l { position: relative; z-index: 1; width: calc(516 * var(--u)); padding: calc(56 * var(--u)) 0 0 calc(58 * var(--u)); }
.jc-l h2 { display: flex; align-items: center; gap: calc(18 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(54 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; margin: 0; white-space: nowrap; } .jc-u { width: calc(84 * var(--u)); height: calc(70 * var(--u)); }
.jc-lbl { display: block; margin: calc(30 * var(--u)) 0 0 calc(22 * var(--u)); font-size: calc(25 * var(--u)); color: #53656F; }
.jc-in { width: 100%; height: calc(92 * var(--u)); margin-top: calc(12 * var(--u)); padding: 0 calc(40 * var(--u)); border-radius: calc(26 * var(--u)); border: 2px solid #D0E8F7; background: rgba(255,255,255,.88); font-family: 'Onest', sans-serif; font-size: calc(44 * var(--u)); font-weight: 600; color: #12242E; letter-spacing: .02em; outline: none; } .jc-in:focus { border-color: #55B7F2; box-shadow: 0 0 0 4px rgba(85, 183, 242,.18); }
.jc-in.sm { height: calc(60 * var(--u)); font-size: calc(20 * var(--u)); font-family: inherit; font-weight: 400; padding: 0 calc(20 * var(--u)); }
.jc-go, .jc-qr { width: 100%; height: calc(70 * var(--u)); margin-top: calc(28 * var(--u)); border-radius: calc(26 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(26 * var(--u)); font-size: calc(32 * var(--u)); font-weight: 500; }
.jc-go { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 28px -12px rgba(47, 157, 224,.7); } .jc-go svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.jc-qr { border: 2px solid #46B1F0; color: #1F81B8; background: rgba(255,255,255,.55); } .jc-qr svg { width: calc(40 * var(--u)); height: calc(40 * var(--u)); }
.jc-info { display: flex; align-items: center; gap: calc(14 * var(--u)); margin: calc(36 * var(--u)) 0 0 calc(8 * var(--u)); font-size: calc(25 * var(--u)); color: #475B66; } .jc-info svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #66BAE8; }
.jc-my .jc-name { font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 700; color: #12242E; margin: calc(24 * var(--u)) 0 0; } .jc-code { font-size: calc(20 * var(--u)); color: #53656F; margin: 4px 0 0; }
.jc-my h3 { font-size: calc(24 * var(--u)); color: #12242E; margin: calc(24 * var(--u)) 0 0; } .jc-anon { font-size: calc(16 * var(--u)); color: #687D88; margin: 4px 0 0; }
.jc-stars { display: flex; gap: 6px; margin-top: calc(12 * var(--u)); } .jc-stars button { font-size: calc(38 * var(--u)); color: #D2E6F2; } .jc-stars button.on { color: #FFC233; }
.jc-row { display: flex; gap: 10px; } .jc-row button { margin-top: calc(18 * var(--u)); font-size: calc(22 * var(--u)); height: calc(58 * var(--u)); }
.jc-bot { position: absolute; right: calc(80 * var(--u)); top: 0; width: calc(560 * var(--u)); height: calc(620 * var(--u)); }
.jc-scan { position: fixed; inset: 0; z-index: 60; background: rgba(8, 23, 30,.85); display: grid; place-items: center; } .jc-scan video { width: min(480px, 90vw); border-radius: 24px; } .jc-frame { position: absolute; width: 220px; height: 220px; border: 3px solid #fff; border-radius: 24px; box-shadow: 0 0 0 9999px rgba(8, 23, 30,.3); } .jc-scan button { position: absolute; top: 20px; right: 20px; width: 48px; height: 48px; border-radius: 50%; background: #fff; display: grid; place-items: center; }
@media (max-width: 1023px) {
  .ln { --u: 1px; }
  .ln-h1 { font-size: 28px; margin: 4px 0 0; } .ln-banner { height: auto; padding: 16px; border-radius: 24px; } .ln-banner h2 { font-size: 19px; } .ln-moods { gap: 8px; margin-top: 10px; } .ln-moods button { width: 96px; height: 100px; border-radius: 18px; } .ln-mg { height: 66px; } .ln-moods span:not(.ln-ok) { font-size: 13px; }
  .ln-bdiv, .ln-sb, .ln-bot, .ln-bot2 { display: none; }
  .ln-course { height: auto; flex-wrap: wrap; padding: 14px; gap: 10px; border-radius: 24px; } .ln-py { width: 110px; height: 110px; } .ln-cinfo { padding: 0; min-width: 160px; } .ln-cinfo h3 { font-size: 20px; } .ln-cinfo p { font-size: 13px; margin-top: 6px; } .ln-cinfo p b { font-size: 16px; } .ln-bar { width: 100%; height: 10px; }
  .ln-cbtn { width: 100%; gap: 8px; } .ln-cbtn a { height: 46px; font-size: 15px; border-radius: 14px; } .ln-cbtn svg { width: 18px; height: 18px; }
  .ln-topics { grid-template-columns: 1fr 1fr; gap: 10px; } .ln-topic { height: 190px; padding: 0 12px 12px; border-radius: 22px; } .ln-ti { height: 110px; } .ln-topic b { font-size: 15px; } .ln-topic b svg { width: 16px; height: 16px; } .ln-cnt { width: auto; height: 28px; font-size: 12px; padding: 0 10px; gap: 4px; margin-top: 6px; } .ln-cnt svg { width: 14px; height: 14px; }
  .ln-crumb { font-size: 13px; margin: 4px 0 0; gap: 6px; } .ln-crumb svg { width: 16px; height: 16px; } .ln-ttl { flex-wrap: wrap; gap: 10px; margin: 8px 0 0; } .ln-ttl h1 { font-size: 26px; } .ln-mode > button { height: 36px; font-size: 13px; }
  .ln-card { height: auto; padding: 18px 16px 80px; border-radius: 24px; } .ln-body { width: auto; } .ln-body h2 { font-size: 26px; } .ln-body > p:not(.ln-extra) { font-size: 16px; margin: 10px 0 14px; } .ln-code pre { font-size: 15px; padding: 10px 14px; } .ln-no { width: 26px; margin-right: 10px; } .ln-dots { padding: 10px 14px; } .ln-dots i { width: 10px; height: 10px; }
  .ln-ask { right: 14px; bottom: 14px; height: 44px; font-size: 15px; padding: 0 16px; } .ln-ask svg { width: 20px; height: 20px; }
  .ln-fb { height: auto; flex-wrap: wrap; padding: 12px; gap: 8px; border-radius: 22px; } .ln-fb button { height: 44px; font-size: 14px; padding: 0 12px; gap: 6px; } .ln-fb button svg { width: 18px; height: 18px; } .ln-fb > i { display: none; } .ln-next { width: 100%; justify-content: center; font-size: 16px !important; }
  .qz-head h1 { font-size: 26px; } .qz-head { margin: 4px 0 0; gap: 10px; } .qz-ic { width: 44px; height: 44px; border-radius: 14px; } .qz-ic svg { width: 24px; height: 24px; }
  .qz { padding: 12px; border-radius: 26px; padding-bottom: 80px; } .qz-bar { height: 14px; } .qz-top span { height: 34px; font-size: 16px; padding: 0 12px; }
  .qz-in { grid-template-columns: 1fr; padding: 14px; gap: 12px; border-radius: 22px; } .qz-q h2 { font-size: 22px; margin: 4px 0 12px; } .qz-opts { gap: 8px; margin-top: 14px; grid-template-columns: 1fr; } .qz-opts.n4 { grid-template-columns: 1fr; } .qz-opts button, .qz-opts.n4 button { min-height: 54px; font-size: 18px; gap: 10px; padding: 8px 14px; } .qz-opts button i { width: 24px; height: 24px; }
  .qz-help { min-height: 220px; } .qz-hint { font-size: 15px; min-height: 44px; left: 12px; right: 12px; bottom: 12px; } .qz-bot { bottom: 50px; } .qz-go { bottom: 16px; height: 52px; font-size: 17px; padding: 0 26px; gap: 10px; } .qz-go svg { width: 20px; height: 20px; }
  .qz-res h2 { font-size: 24px; } .qz-res p { font-size: 15px; } .qz-rb a { height: 46px; font-size: 15px; }
  .jc-head h1 { font-size: 24px; } .jc-head { margin: 4px 0 0; gap: 10px; } .jc-ic { width: 50px; height: 50px; font-size: 28px; border-radius: 14px; }
  .jc { height: auto; padding-bottom: 240px; border-radius: 26px; } .jc-l { width: auto; padding: 18px 16px 0; } .jc-l h2 { font-size: 26px; gap: 10px; } .jc-u { width: 44px; height: 38px; }
  .jc-lbl { font-size: 14px; margin: 14px 0 0 8px; } .jc-in { height: 58px; font-size: 26px; padding: 0 18px; border-radius: 18px; } .jc-go, .jc-qr { height: 52px; font-size: 17px; margin-top: 12px; border-radius: 18px; gap: 10px; } .jc-go svg { width: 20px; height: 20px; } .jc-qr svg { width: 22px; height: 22px; }
  .jc-info { font-size: 14px; margin-top: 14px; gap: 8px; } .jc-info svg { width: 18px; height: 18px; } .jc-bot { right: 0; left: 0; top: auto; bottom: 0; width: auto; height: 240px; }
  .jc-my .jc-name { font-size: 18px; } .jc-code, .jc-anon { font-size: 12px; } .jc-my h3 { font-size: 16px; } .jc-stars button { font-size: 28px; } .jc-in.sm { height: 44px; font-size: 14px; } .jc-row button { font-size: 14px; height: 46px; }
}
`
