// 35–37-блоктар: Тыныштық аймағы — тыныс алу (06-calm-01), 5-4-3-2-1 (06-calm-02), көңіл күйді қайта тексеру (06-calm-03)
import { useEffect, useRef, useState } from 'react'
import { Meditation } from '../lesson/Wellbeing'
import { AnimatePresence, motion } from 'framer-motion'
import { Square, Play, ChevronDown, ChevronRight, CloudRain, Waves, Trees, VolumeX, Pencil, Check } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { natureSound, chime, uiSound, haptic, pop } from '../lib/fx'
import { speak } from '../lib/voice'
import { Slot, BackdropScene } from '../three/library/Stage'
import Overlay from '../components/Overlay'
import Robot from '../three/library/Robot'
import { BreathOrb, EmotionGem } from '../three/library/Props'
import { NatureScene, SenseIcon, DoneBadge, CalmPlatform } from '../three/library/Calm3D'

const PATTERNS = [
  { id: 'box', label: '4–4–4–4', name: 'Шаршы тыныс', steps: [['in', 4], ['hold', 4], ['out', 4], ['hold2', 4]] },
  { id: '478', label: '4–7–8', name: '4-7-8 тыныс', steps: [['in', 4], ['hold', 7], ['out', 8]] },
  { id: 'calm', label: '4–6', name: 'Жайлы тыныс', steps: [['in', 4], ['out', 6]] },
]
const LABEL = { in: 'Дем ал', hold: 'Ұста', out: 'Дем шығар', hold2: 'Ұста' }
const SOUNDS = [['rain', 'Жаңбыр', CloudRain], ['ocean', 'Теңіз', Waves], ['forest', 'Орман', Trees], [null, 'Дыбыссыз', VolumeX]]
const LungsIcon = (p) => <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M16 5v9M16 14c-1.5 2-3 2.5-4.5 2.5M16 14c1.5 2 3 2.5 4.5 2.5" /><path d="M11.5 9C8 9 5 15 5 21.5c0 3 1.5 4.5 3.5 4.5 3 0 5-2.5 5-6V12c0-1.8-.8-3-2-3ZM20.5 9c3.5 0 6.5 6 6.5 12.5 0 3-1.5 4.5-3.5 4.5-3 0-5-2.5-5-6V12c0-1.8.8-3 2-3Z" /></svg>
const SproutIcon = (p) => <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M16 28V15" /><path d="M16 15c0-5-4-8-10-8 0 5 4 8 10 8ZM16 18c0-5 4-8 10-8 0 5-4 8-10 8Z" /></svg>

export default function Calm({ sub }) {
  if (sub === 'meditate') return <Meditation />
  if (sub === 'ground') return <Grounding />
  if (sub === 'done') return <Recheck />
  return <Breathing />
}
function CalmTabs({ active }) {
  return (
    <nav className="cz-tabs" aria-label="Тыныштық жаттығулары">
      {[['', 'Тыныс алу жаттығуы', LungsIcon], ['ground', '5–4–3–2–1', SproutIcon]].map(([id, t, I]) => (
        <a key={id} href={'#/calm' + (id ? '/' + id : '')} className={active === id ? 'on' : ''} aria-current={active === id ? 'page' : undefined} onClick={() => uiSound('tap')}>
          {active === id && <motion.span layoutId="cz-tab" className="cz-tabbg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}<I className="cz-ti" /><span>{t}</span>
        </a>
      ))}
    </nav>
  )
}

// ================= 35: Тыныс алу =================
function Breathing() {
  const { s, reward, unlock } = useApp()
  const [pat, setPat] = useState(PATTERNS[0])
  const [long, setLong] = useState(false)
  const [run, setRun] = useState(false)
  const [phase, setPhase] = useState({ k: 'in', left: 4 })
  const [sound, setSound] = useState('rain')
  const [menu, setMenu] = useState(false)
  const stopSound = useRef(null), breath = useRef(0.2), ph = useRef({ k: 'in', t0: 0, dur: 4 })
  const voice = s.settings?.voice !== false
  useEffect(() => () => stopSound.current?.(), [])
  // Шар фазаға сай жұмсақ үлкейіп-кішірейеді (requestAnimationFrame)
  useEffect(() => {
    let raf
    const tick = () => {
      const p = ph.current, k = Math.min(1, (performance.now() - p.t0) / 1000 / p.dur)
      const e = k * k * (3 - 2 * k)
      breath.current = !run ? 0.35 + Math.sin(performance.now() / 1400) * 0.08 : p.k === 'in' ? e : p.k === 'out' ? 1 - e : p.k === 'hold' ? 1 : 0
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [run])
  useEffect(() => {
    if (!run) return
    let i = 0, left = pat.steps[0][1], total = (long ? 3 : 1) * 60
    const set0 = (k, d) => { ph.current = { k, t0: performance.now(), dur: d }; setPhase({ k, left: d }); if (voice) speak(LABEL[k]) }
    set0(pat.steps[0][0], left)
    const t = setInterval(() => {
      total -= 1; left -= 1
      if (total <= 0) { clearInterval(t); finish(); return }
      if (left <= 0) { i = (i + 1) % pat.steps.length; left = pat.steps[i][1]; set0(pat.steps[i][0], left); if (!voice) chime('tap') }
      else setPhase(p => ({ ...p, left }))
    }, 1000)
    return () => clearInterval(t)
  }, [run, pat, long]) // eslint-disable-line react-hooks/exhaustive-deps
  const finish = () => {
    setRun(false); stopSound.current?.(); stopSound.current = null
    const m = long ? 3 : 1
    reward({ xp: 15 * m, coins: 5 * m, reason: 'Тыныс жаттығуы' }); unlock('calm_1')
    sessionStorage.setItem('calm_done', JSON.stringify({ kind: pat.name, min: m }))
    location.hash = '/calm/done'
  }
  const toggle = () => {
    uiSound('tap'); haptic(8)
    if (run) { setRun(false); stopSound.current?.(); stopSound.current = null; return }
    if (sound) { stopSound.current?.(); stopSound.current = natureSound(sound) }
    setRun(true)
  }
  const pickSound = (id) => { setSound(id); setMenu(false); if (run) { stopSound.current?.(); stopSound.current = id ? natureSound(id) : null } }
  const S = SOUNDS.find(x => x[0] === sound) || SOUNDS[3], SI = S[2]
  return (
    <div className="cz">
      <style>{CSS}</style>
      <motion.h1 className="cz-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Тыныштық аймағы</motion.h1>
      <CalmTabs active="" />
      <div className="br-grid">
        <div className="br-stage">
          <Slot className="br-bot" camera={{ position: [0, 1.3, 6.4], fov: 30 }} target={[0, 1.0, 0]} label="Робот медитация жасап отыр"><group rotation-y={0.35}><Robot pose="meditate" face="calm" shadow={false} /></group></Slot>
          <Slot className="br-orb" camera={{ position: [0, 0, 4.6], fov: 30 }} target={[0, 0, 0]} label="Тыныс шары"><BreathOrb breath={breath} vivid scale={1.12} /></Slot>
          <div className="br-txt"><AnimatePresence mode="wait"><motion.b key={phase.k + run} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>{run ? LABEL[phase.k] : 'Дем ал'}</motion.b></AnimatePresence>
            <span className="br-time" role="timer">00:{String(run ? phase.left : pat.steps[0][1]).padStart(2, '0')}</span></div>
        </div>
        <aside className="br-side">
          <h3>Тыныс алу ырғағы</h3>
          <div className="br-opts">
            {PATTERNS.map(p => <button key={p.id} className={pat.id === p.id ? 'on' : ''} aria-pressed={pat.id === p.id} disabled={run} onClick={() => { setPat(p); uiSound('tap'); speak(p.name) }}>{p.label}</button>)}
            <button className={long ? 'on' : ''} aria-pressed={long} disabled={run} onClick={() => { setLong(l => !l); uiSound('tap') }}>3 минут</button>
          </div>
          <i className="br-hr" />
          <h3>Дыбыс</h3>
          <div className="br-sel">
            <button onClick={() => setMenu(m => !m)} aria-expanded={menu}><SI strokeWidth={1.8} className="br-si" />{S[1]}<ChevronDown strokeWidth={2.4} className="br-chev" /></button>
            <AnimatePresence>{menu && <motion.div className="br-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{SOUNDS.map(([id, t, I]) => <button key={t} onClick={() => pickSound(id)}><I strokeWidth={1.8} />{t}{sound === id && <Check strokeWidth={3} className="ok" />}</button>)}</motion.div>}</AnimatePresence>
          </div>
          <motion.button className={`br-go ${run ? '' : 'pri'}`} whileTap={{ scale: 0.98 }} onClick={toggle}>{run ? <Square fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} />}{run ? 'Тоқтату' : 'Бастау'}</motion.button>
        </aside>
      </div>
    </div>
  )
}

// ================= 36: 5-4-3-2-1 =================
const STEPS = [['see', 'Көріп тұрған 5 нәрсені ата'], ['touch', 'Ұстай алатын 4 нәрсені ата'], ['hear', 'Естіп тұрған 3 дыбысты ата'], ['smell', 'Сезетін 2 иісті ата'], ['taste', 'Сезетін 1 дәмді ата']]
function Grounding() {
  const [i, setI] = useState(0)
  const [notes, setNotes] = useState(['', '', '', '', ''])
  const [mobile] = useState(() => matchMedia('(max-width: 1023px)').matches)
  useEffect(() => { speak(STEPS[0][1]) }, [])
  const next = () => {
    haptic(8); chime('ok')
    if (i >= 4) { sessionStorage.setItem('calm_done', JSON.stringify({ kind: '5-4-3-2-1', min: 2 })); location.hash = '/calm/done'; return }
    setI(i + 1); speak(STEPS[i + 1][1])
  }
  return (
    <div className="cz gr">
      <style>{CSS}</style>
      <Overlay><BackdropScene style={{ left: mobile ? 0 : 265 }} camera={mobile ? { position: [4.2, 3.4, 16], fov: 44 } : { position: [1.6, 3.6, 15.5], fov: 36 }} target={mobile ? [4.6, 2.0, 0] : [1.6, 2.3, 0]}><NatureScene onPoke={() => speak('Тыныш… жай ғана байқа.')} /></BackdropScene></Overlay>
      <div className="gr-head"><span className="gr-lotus" aria-hidden>🪷</span><h1>Тыныштық аймағы</h1></div>
      <nav className="gr-tabs" aria-label="Тыныштық жаттығулары">
        <a href="#/calm" onClick={() => uiSound('tap')}><Waves strokeWidth={1.8} />Тыныс алу</a>
        <a href="#/calm/ground" className="on" aria-current="page"><SproutIcon className="cz-ti" />5–4–3–2–1</a>
      </nav>
      <motion.section className="gr-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
        <div className="gr-steps">{[5, 4, 3, 2, 1].map((n, k) => <span key={n} className={k === i ? 'on' : k < i ? 'done' : ''}>{k < i ? <Check strokeWidth={3} /> : n}</span>)}</div>
        <AnimatePresence mode="wait"><motion.h2 key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>{STEPS[i][1]}</motion.h2></AnimatePresence>
        <Slot className="gr-ic" camera={{ position: [0, 0, 4.4], fov: 30 }} target={[0, 0, 0]} label={STEPS[i][1]}><SenseIcon kind={STEPS[i][0]} /></Slot>
        <label className="gr-in"><Pencil strokeWidth={1.8} /><input value={notes[i]} onChange={(e) => setNotes(n => n.map((x, k) => (k === i ? e.target.value.slice(0, 120) : x)))} placeholder="Байқағаныңды жаз" aria-label="Байқағаның" onKeyDown={(e) => e.key === 'Enter' && next()} /></label>
        <div className="gr-btns">
          <motion.button className="pri" onClick={next} whileTap={{ scale: 0.98 }}>{i >= 4 ? 'Аяқтау' : 'Келесі'}<ChevronRight strokeWidth={2.4} /></motion.button>
          <a href="#/calm/done" className="sec" onClick={() => sessionStorage.setItem('calm_done', JSON.stringify({ kind: '5-4-3-2-1', min: 1 }))}>Аяқтау</a>
        </div>
      </motion.section>
    </div>
  )
}

// ================= 37: Көңіл күйді қайта тексеру =================
function Recheck() {
  const { set } = useApp()
  const [emo, setEmo] = useState(null)
  const info = (() => { try { return JSON.parse(sessionStorage.getItem('calm_done')) || {} } catch { return {} } })()
  useEffect(() => { chime('win'); pop(0.5, 0.35); speak('Жарайсың! Жаттығу аяқталды. Қазір көңіл күйің қалай?') }, [])
  const save = () => {
    if (!emo) { speak('Алдымен бір эмоцияны таңда'); return }
    set(x => ({ ...x, diary: [...x.diary, { id: uid(), date: new Date().toISOString(), emotion: emo, intensity: 55, note: `Тыныштық жаттығуынан кейін (${info.kind || 'тыныс алу'})`, reasons: [], source: 'calm' }] }))
    chime('win'); speak(`${EMOTIONS[emo].kk} күнделікке жазылды. Өзіңе қамқор болғаның керемет!`)
    location.hash = '/diary'
  }
  return (
    <div className="cz rc">
      <style>{CSS}</style>
      <div className="rc-head">
        <Slot className="rc-badge" camera={{ position: [0, 0, 4.2], fov: 30 }} target={[0, 0, 0]} label="Аяқталды белгісі"><DoneBadge /></Slot>
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Жаттығу аяқталды</motion.h1>
      </div>
      <Slot className="rc-stage" camera={{ position: [0, 1.6, 9.2], fov: 30 }} target={[0, 1.05, 0]} label="Тыныс шары мен робот">
        <CalmPlatform position={[0.6, 0, 0]} />
        <group position={[-1.55, 1.25, 0]}><BreathOrb vivid scale={1.15} /></group>
        <group position={[1.55, 0.05, 0]} rotation-y={-0.2}><Robot pose="meditate" face="calm" shadow={false} /></group>
      </Slot>
      <motion.section className="rc-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <h2>Қазір көңіл күйің қалай?</h2>
        <div className="rc-emos" role="radiogroup" aria-label="Эмоция">
          {EMO_KEYS.map(k => (
            <button key={k} role="radio" aria-checked={emo === k} className={emo === k ? 'on' : ''} onClick={() => { setEmo(k); uiSound('tap'); haptic(6) }}>
              <Slot className="rc-g" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[k].kk}><EmotionGem emotion={k} spin={emo === k} scale={1.12} /></Slot>
              <span>{EMOTIONS[k].kk}</span>
            </button>
          ))}
        </div>
      </motion.section>
      <div className="rc-btns">
        <motion.button className="pri" onClick={save} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>Көңіл күйімді белгілеу<ChevronRight strokeWidth={2.4} /></motion.button>
        <a href="#/home" className="sec" onClick={() => uiSound('tap')}>Аяқтау</a>
      </div>
    </div>
  )
}

const CSS = `
.cz { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; }
.cz-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-16 * var(--u)) 0 0 calc(26 * var(--u)); }
.cz-tabs { display: flex; gap: calc(16 * var(--u)); margin: calc(26 * var(--u)) 0 0 calc(22 * var(--u)); }
.cz-tabs a { position: relative; display: inline-flex; align-items: center; gap: calc(18 * var(--u)); height: calc(68 * var(--u)); padding: 0 calc(42 * var(--u)); border-radius: calc(24 * var(--u)); background: rgba(255,255,255,.7); border: 1.5px solid rgba(255,255,255,.95); font-size: calc(25 * var(--u)); font-weight: 500; color: #12242E; box-shadow: 0 10px 26px -18px rgba(60, 146, 190,.5); }
.cz-tabs a.on { color: #fff; border-color: transparent; } .cz-tabs a > *:not(.cz-tabbg) { position: relative; z-index: 1; }
.cz-tabbg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 12px 26px -12px rgba(47, 157, 224,.7); }
.cz-ti { width: calc(38 * var(--u)); height: calc(38 * var(--u)); color: #2F95CF; } .cz-tabs a.on .cz-ti { color: #fff; }
.br-grid { display: grid; grid-template-columns: 1fr calc(445 * var(--u)); gap: calc(20 * var(--u)); }
.br-stage { position: relative; height: calc(650 * var(--u)); }
.br-bot { position: absolute; left: calc(-10 * var(--u)); top: calc(130 * var(--u)); width: calc(330 * var(--u)); height: calc(440 * var(--u)); }
.br-orb { position: absolute; left: calc(240 * var(--u)); top: calc(20 * var(--u)); width: calc(560 * var(--u)); height: calc(480 * var(--u)); }
.br-txt { position: absolute; left: calc(320 * var(--u)); width: calc(400 * var(--u)); top: calc(470 * var(--u)); display: flex; flex-direction: column; align-items: center; }
.br-txt b { font-family: 'Onest', sans-serif; font-size: calc(54 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; }
.br-time { margin-top: calc(8 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(34 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: rgba(218, 241, 255,.85); font-family: 'Onest', sans-serif; font-size: calc(36 * var(--u)); font-weight: 700; color: #1E6286; font-variant-numeric: tabular-nums; }
.br-side { align-self: start; margin-top: calc(46 * var(--u)); border-radius: calc(34 * var(--u)); padding: calc(26 * var(--u)) calc(22 * var(--u)) calc(30 * var(--u)) calc(28 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.br-side h3 { font-family: 'Onest', sans-serif; font-size: calc(27 * var(--u)); font-weight: 800; color: #12242E; margin: 0; }
.br-opts { display: grid; grid-template-columns: 1fr 1fr; gap: calc(14 * var(--u)); margin-top: calc(20 * var(--u)); }
.br-opts button { height: calc(62 * var(--u)); border-radius: calc(22 * var(--u)); background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 8px 20px -14px rgba(60, 146, 190,.45); font-size: calc(27 * var(--u)); color: #12242E; }
.br-opts button.on { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .br-opts button:disabled:not(.on) { opacity: .6; }
.br-hr { display: block; height: 1.5px; background: #D6E6F0; margin: calc(26 * var(--u)) 0 calc(22 * var(--u)); }
.br-sel { position: relative; margin-top: calc(18 * var(--u)); }
.br-sel > button { width: 100%; display: flex; align-items: center; gap: calc(22 * var(--u)); height: calc(72 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: calc(24 * var(--u)); background: rgba(255,255,255,.8); border: 1.5px solid #DCECF6; font-size: calc(25 * var(--u)); color: #12242E; }
.br-si { width: calc(42 * var(--u)); height: calc(42 * var(--u)); color: #3FA8E3; } .br-chev { margin-left: auto; width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.br-menu { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 20; padding: 6px; border-radius: 16px; background: #fff; box-shadow: 0 18px 40px -16px rgba(40, 117, 160,.45); }
.br-menu button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px; border-radius: 10px; font-size: 14.5px; font-weight: 600; color: #273B46; } .br-menu button:hover { background: #EDF8FF; } .br-menu svg { width: 20px; height: 20px; color: #46B1F0; } .br-menu .ok { margin-left: auto; color: #22A060; }
.br-go { width: 100%; height: calc(78 * var(--u)); margin-top: calc(32 * var(--u)); border-radius: calc(26 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(24 * var(--u)); background: #fff; border: 1.5px solid #DCECF6; box-shadow: 0 10px 24px -16px rgba(60, 146, 190,.5); font-size: calc(29 * var(--u)); font-weight: 600; color: #12242E; }
.br-go svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); color: #1E4C66; } .br-go.pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); border: 0; } .br-go.pri svg { color: #fff; }
/* 36 */
.gr { min-height: calc(100dvh - 140px); }
.gr-head { display: flex; align-items: center; gap: calc(20 * var(--u)); margin: calc(0 * var(--u)) 0 0 calc(20 * var(--u)); } .gr-head h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); letter-spacing: -0.02em; color: #12242E; margin: 0; } .gr-lotus { font-size: calc(48 * var(--u)); }
.gr-tabs { display: inline-flex; margin: calc(22 * var(--u)) 0 0 calc(70 * var(--u)); padding: 0; height: calc(70 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.gr-tabs a { display: inline-flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); width: calc(316 * var(--u)); border-radius: 999px; font-size: calc(24 * var(--u)); color: #12242E; } .gr-tabs a svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #2F95CF; }
.gr-tabs a.on { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .gr-tabs a.on svg { color: #fff; }
.gr-card { width: calc(792 * var(--u)); margin: calc(34 * var(--u)) 0 0 calc(44 * var(--u)); padding: calc(30 * var(--u)) calc(58 * var(--u)) calc(36 * var(--u)); border-radius: calc(44 * var(--u)); background: rgba(236, 248, 255,.5); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 30px 70px -36px rgba(50, 129, 170,.45), inset 0 1px 0 #fff; backdrop-filter: blur(18px) saturate(1.15); -webkit-backdrop-filter: blur(18px) saturate(1.15); text-align: center; }
.gr-steps { display: flex; justify-content: center; align-items: center; gap: calc(38 * var(--u)); position: relative; }
.gr-steps::before { content: ''; position: absolute; left: 30%; right: 30%; top: 50%; height: 2px; background: rgba(140, 197, 230,.5); }
.gr-steps span { position: relative; width: calc(68 * var(--u)); height: calc(68 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(230, 246, 255,.95); font-family: 'Onest', sans-serif; font-size: calc(32 * var(--u)); font-weight: 700; color: #1E4C66; box-shadow: 0 6px 16px -10px rgba(60, 146, 190,.5); }
.gr-steps span.on { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .gr-steps span.done { color: #fff; background: #85CAF2; } .gr-steps span svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.gr-card h2 { font-family: 'Onest', sans-serif; font-size: calc(46 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; margin: calc(22 * var(--u)) 0 0; }
.gr-ic { height: calc(180 * var(--u)); margin-top: calc(10 * var(--u)); }
.gr-in { display: flex; align-items: center; gap: calc(20 * var(--u)); height: calc(72 * var(--u)); margin-top: calc(16 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.75); border: 1.5px solid #B6E3FF; }
.gr-in svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #46B1F0; } .gr-in input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font-size: calc(24 * var(--u)); color: #12242E; } .gr-in input::placeholder { color: #5A727E; }
.gr-btns { display: grid; grid-template-columns: 378fr 258fr; gap: calc(36 * var(--u)); margin-top: calc(34 * var(--u)); }
.gr-btns .pri, .gr-btns .sec { height: calc(68 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); font-size: calc(30 * var(--u)); font-weight: 500; }
.gr-btns .pri { position: relative; color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 28px -12px rgba(47, 157, 224,.7); } .gr-btns .pri svg { position: absolute; right: calc(36 * var(--u)); width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.gr-btns .sec { border: 2px solid #46B1F0; color: #1F81B8; background: rgba(255,255,255,.6); }
/* 37 */
.rc-head { display: flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); margin-top: calc(-50 * var(--u)); }
.rc-head h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.02em; color: #12242E; margin: 0; } .rc-badge { width: calc(130 * var(--u)); height: calc(130 * var(--u)); }
.rc-stage { height: calc(360 * var(--u)); margin: calc(-10 * var(--u)) calc(20 * var(--u)) 0; }
.rc-card { margin: calc(-20 * var(--u)) calc(30 * var(--u)) 0 calc(40 * var(--u)); padding: calc(24 * var(--u)) calc(30 * var(--u)) calc(24 * var(--u)); border-radius: calc(36 * var(--u)); background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.rc-card h2 { font-family: 'Onest', sans-serif; font-size: calc(40 * var(--u)); font-weight: 800; color: #12242E; margin: 0; letter-spacing: -0.02em; }
.rc-emos { display: grid; grid-template-columns: repeat(8, 1fr); margin-top: calc(14 * var(--u)); }
.rc-emos button { position: relative; height: calc(170 * var(--u)); border-radius: calc(24 * var(--u)); border: 2px solid transparent; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: calc(8 * var(--u)); }
.rc-emos button.on { border-color: #7BCDFF; background: rgba(234, 247, 255,.75); } .rc-emos span { font-size: calc(21 * var(--u)); color: #12242E; white-space: nowrap; } .rc-emos button.on span { color: #2F95CF; font-weight: 600; }
.rc-g { position: absolute; left: 0; right: 0; top: 0; height: calc(128 * var(--u)); }
.rc-btns { display: flex; justify-content: center; gap: calc(32 * var(--u)); margin-top: calc(44 * var(--u)); }
.rc-btns .pri, .rc-btns .sec { height: calc(78 * var(--u)); border-radius: calc(26 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(20 * var(--u)); font-size: calc(30 * var(--u)); font-weight: 500; }
.rc-btns .pri { width: calc(482 * var(--u)); color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 16px 30px -12px rgba(47, 157, 224,.7); } .rc-btns .pri svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.rc-btns .sec { width: calc(304 * var(--u)); background: rgba(255,255,255,.85); border: 1.5px solid #DCECF6; color: #12242E; }
@media (max-width: 1023px) {
  .cz { --u: 1px; }
  .cz-h1 { font-size: 28px; margin: 4px 0 0; } .cz-tabs { margin: 12px 0 0; gap: 8px; } .cz-tabs a { height: 46px; padding: 0 14px; font-size: 14px; gap: 8px; border-radius: 16px; } .cz-ti { width: 22px; height: 22px; }
  .br-grid { grid-template-columns: 1fr; } .br-stage { height: 430px; } .br-bot { left: -20px; top: 170px; width: 170px; height: 230px; } .br-orb { left: 50%; transform: translateX(-50%); top: 0; width: 320px; height: 300px; }
  .br-txt { left: 0; right: 0; width: auto; top: 300px; } .br-txt b { font-size: 32px; } .br-time { height: 40px; font-size: 22px; padding: 0 18px; }
  .br-side { margin: 0; padding: 16px; border-radius: 24px; } .br-side h3 { font-size: 18px; } .br-opts { gap: 8px; margin-top: 10px; } .br-opts button { height: 46px; font-size: 16px; border-radius: 16px; }
  .br-hr { margin: 14px 0; } .br-sel { margin-top: 10px; } .br-sel > button { height: 50px; font-size: 16px; gap: 10px; padding: 0 14px; border-radius: 16px; } .br-si { width: 24px; height: 24px; } .br-chev { width: 18px; height: 18px; }
  .br-go { height: 52px; font-size: 17px; margin-top: 16px; gap: 10px; border-radius: 18px; } .br-go svg { width: 16px; height: 16px; }
  .gr-head h1 { font-size: 26px; } .gr-lotus { font-size: 26px; } .gr-head { margin: 4px 0 0; gap: 8px; } .gr-tabs { margin: 10px 0 0; height: 48px; } .gr-tabs a { width: auto; padding: 0 16px; font-size: 14px; gap: 6px; } .gr-tabs a svg { width: 20px; height: 20px; }
  .gr-card { width: auto; margin: 150px 0 0; padding: 16px; border-radius: 26px; background: rgba(242, 250, 255,.82); } .gr-steps { gap: 10px; } .gr-steps span { width: 40px; height: 40px; font-size: 18px; } .gr-card h2 { font-size: 21px; margin-top: 12px; } .gr-ic { height: 130px; }
  .gr-in { height: 50px; padding: 0 14px; gap: 10px; } .gr-in svg { width: 20px; height: 20px; } .gr-in input { font-size: 16px; } .gr-btns { gap: 10px; margin-top: 14px; } .gr-btns .pri, .gr-btns .sec { height: 50px; font-size: 17px; } .gr-btns .pri svg { right: 14px; width: 20px; height: 20px; }
  .rc-head { margin-top: 4px; gap: 8px; } .rc-head h1 { font-size: 24px; } .rc-badge { width: 64px; height: 64px; } .rc-stage { height: 230px; margin: 0; }
  .rc-card { margin: 0; padding: 14px; border-radius: 24px; } .rc-card h2 { font-size: 20px; } .rc-emos { grid-template-columns: repeat(4, 1fr); } .rc-emos button { height: 100px; } .rc-g { height: 72px; } .rc-emos span { font-size: 11px; }
  .rc-btns { flex-direction: column; gap: 10px; margin-top: 14px; } .rc-btns .pri, .rc-btns .sec { width: 100%; height: 52px; font-size: 16px; border-radius: 18px; } .rc-btns .pri svg { width: 20px; height: 20px; }
}
`
