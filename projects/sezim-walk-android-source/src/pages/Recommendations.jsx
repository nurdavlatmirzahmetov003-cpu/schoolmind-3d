// 6-блок: Саған ұсыныс (макет 00-home-02-recommendations) — бүгінгі эмоцияға сай: музыка, тыныс, шабыт сөзі, демалыс
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, ChevronDown, Play, Pause, Volume2, RefreshCw, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMOTIONS, EMO_KEYS, RECS } from '../lib/emotions'
import { speak, onSpeaking, stopSpeaking } from '../lib/voice'
import { uiSound, haptic, chime, natureSound } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Headphones, BreathOrb, QuoteBubble, Cloud, Float } from '../three/library/Props'

const dkey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` }
const HEAD = {
  joy: 'Қуанышыңды бөліс', calm: 'Бүгін өзіңе уақыт бөл', surprise: 'Жаңа нәрсені зерттеп көр', anxiety: 'Баяу тыныс ал — бәрі реттеледі',
  fear: 'Сен қауіпсізсің, қасыңда біз бармыз', disappointment: 'Өзіңе мейірімді бол', sadness: 'Өзіңді жылы сөзбен қолда', anger: 'Бір сәт тоқтап, тыныс ал',
}
const ROBOT_FACE = { joy: 'joy', calm: 'happy', surprise: 'wow', anxiety: 'happy', fear: 'happy', disappointment: 'happy', sadness: 'love', anger: 'calm' }
const QUOTES = EMO_KEYS.map(k => RECS[k].quote)
const TOTAL = 156  // 2:36
const fmt = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`
const SOUNDS = [['melody', 'Әуен'], ['rain', 'Жаңбыр'], ['forest', 'Орман'], ['ocean', 'Теңіз']]
const PHASES = [['Дем ал', 4, 1], ['Ұста', 4, 1], ['Шығар', 4, 0], ['Ұста', 4, 0]]

export default function Recommendations() {
  const { s, set, reward } = useApp()
  const todayKey = dkey(new Date())
  const auto = s.diary.filter(d => dkey(d.date) === todayKey).at(-1)?.emotion || s.scans.at(-1)?.emotion || 'calm'
  const [emo, setEmo] = useState(auto)
  const [pick, setPick] = useState(false)
  const [open, setOpen] = useState(null)
  const [talking, setTalking] = useState(false)
  const [jump, setJump] = useState(0)
  const rec = RECS[emo], E = EMOTIONS[emo]
  const narrow = typeof innerWidth !== 'undefined' && innerWidth < 1024
  useEffect(() => onSpeaking(setTalking), [])
  useEffect(() => () => stopSpeaking(), [])
  const toggle = (id) => { uiSound(open === id ? 'close' : 'open'); haptic(6); setOpen(o => (o === id ? null : id)) }
  const choose = (k) => { setEmo(k); setPick(false); setJump(j => j + 1); uiSound('pop'); speak(`${EMOTIONS[k].kk}. ${HEAD[k]}.`) }
  const enter = (i) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 + i * 0.07, duration: 0.6, ease: [0.16, 1, 0.3, 1] } })

  return (
    <div className="rc">
      <style>{CSS}</style>
      <motion.h1 className="rc-title" {...enter(0)}>Саған ұсыныс</motion.h1>

      {/* ===== Hero ===== */}
      <motion.section className="rc-hero" {...enter(1)}>
        <div className="rc-hero-bg" aria-hidden>
          <svg viewBox="0 0 1258 215" preserveAspectRatio="none"><path d="M520 215 C 720 140, 960 150, 1258 70" stroke="#fff" strokeOpacity=".85" strokeWidth="2" fill="none" /><path d="M600 215 C 820 170, 1020 175, 1258 125" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" fill="none" /></svg>
          <span className="rc-cloud" style={{ right: '1%', top: '22%', width: 230, height: 80 }} />
          <span className="rc-cloud" style={{ left: '38%', bottom: '-10%', width: 280, height: 90 }} />
        </div>
        <div className="rc-hero-copy">
          <div className="relative">
            <button className="rc-chip" onClick={() => { uiSound('open'); setPick(v => !v) }} aria-expanded={pick} aria-haspopup="listbox">
              <Slot className="rc-chip-gem" camera={{ position: [0, 0, 2.3], fov: 30 }} target={[0, 0, 0]}><EmotionGem emotion={emo} glow={false} /></Slot>
              <span className="rc-chip-t" style={{ background: `linear-gradient(90deg, ${E.light}, #E5F6FF)` }}>{E.kk}<ChevronDown className={`transition ${pick ? 'rotate-180' : ''}`} /></span>
            </button>
            <AnimatePresence>{pick && (
              <motion.div role="listbox" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="rc-pop card card-strong">
                {EMO_KEYS.map(k => <button key={k} role="option" aria-selected={k === emo} onClick={() => choose(k)} className={k === emo ? 'is-on' : ''}><i style={{ background: EMOTIONS[k].color }} />{EMOTIONS[k].kk}</button>)}
              </motion.div>)}
            </AnimatePresence>
          </div>
          <AnimatePresence mode="wait"><motion.p key={emo} className="rc-sub" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>{HEAD[emo]}</motion.p></AnimatePresence>
        </div>
        <Slot className="rc-robot" camera={{ position: [0, 1.9, narrow ? 5.6 : 4.4], fov: 30 }} target={[0, 1.9, 0]} label="Қол бұлғап тұрған робот">
          <Robot pose="wave" face={ROBOT_FACE[emo]} talking={talking} jumpKey={jump} shadow={false} onPoke={() => speak(`${HEAD[emo]}. ${rec.quote}`)} />
        </Slot>
      </motion.section>

      {/* ===== 4 ұсыныс ===== */}
      <div className="rc-list">
        <Row i={0} icon={<Float rot={0.25}><Headphones scale={1.15} rotation-y={-0.35} /></Float>} cam={3.0} title="Музыка тыңдау" open={open === 'music'} onToggle={() => toggle('music')} extra={<Player />}>
          <p className="rc-p">{rec.music}. Дыбысты таңда — фонда ойнай береді.</p>
          <Sounds />
        </Row>
        <Row i={1} icon={<BreathOrb scale={0.5} />} cam={2.6} title="Тыныс алу" open={open === 'breath'} onToggle={() => toggle('breath')}>
          {open === 'breath' && <Breath onDone={() => { reward({ xp: 10, coins: 3, reason: 'Тыныс алу жаттығуы' }); chime('win'); setJump(j => j + 1) }} hint={rec.breath} />}
        </Row>
        <Row i={2} icon={<QuoteBubble scale={0.9} />} cam={2.8} title="Шабыт сөзі" open={open === 'quote'} onToggle={() => toggle('quote')}>
          <Quote first={rec.quote} />
        </Row>
        <Row i={3} icon={<Cloud scale={0.95} drift={0.05} position-y={-0.15} />} cam={2.8} title="Демалыс" open={open === 'rest'} onToggle={() => toggle('rest')}>
          <Rest actions={rec.actions} onAll={() => { reward({ xp: 15, coins: 5, reason: 'Демалыс ұсыныстары' }); chime('win'); setJump(j => j + 1) }} />
        </Row>
      </div>
    </div>
  )
}

function Row({ i, icon, cam, title, open, onToggle, extra, children }) {
  return (
    <motion.section className={`rc-row ${i === 0 ? 'is-first' : ''} ${open ? 'is-open' : ''}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.07, duration: 0.55 }} layout>
      <div className="rc-row-head">
        <Slot className="rc-ic" camera={{ position: [0, 0, cam], fov: 30 }} target={[0, 0, 0]}>{icon}</Slot>
        <span className="rc-vl" />
        <button className="rc-row-t" onClick={onToggle}>{title}</button>
        {extra}
        <motion.button whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }} className="rc-chev" onClick={onToggle} aria-expanded={open} aria-label={`${title} — ${open ? 'жабу' : 'ашу'}`}>
          <ChevronRight strokeWidth={2.6} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
        </motion.button>
      </div>
      <AnimatePresence initial={false}>{open && (
        <motion.div className="rc-more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
          <div className="rc-more-in">{children}</div>
        </motion.div>)}
      </AnimatePresence>
    </motion.section>
  )
}

// ---------- Музыка ойнатқышы (WebAudio әуені, файлсыз) ----------
let stopMusic = null
const musicListeners = new Set()
let musicState = { playing: false, t: 0, kind: 'melody' }
const emit = () => musicListeners.forEach(f => f({ ...musicState }))
function startMusic(kind) {
  stopMusic?.()
  stopMusic = kind === 'melody' ? ambientMusic() : natureSound(kind)
  musicState = { ...musicState, playing: true, kind }; emit()
}
function stopAll() { stopMusic?.(); stopMusic = null; musicState = { ...musicState, playing: false }; emit() }
function useMusic() {
  const [st, setSt] = useState(musicState)
  useEffect(() => { musicListeners.add(setSt); return () => musicListeners.delete(setSt) }, [])
  useEffect(() => {
    if (!st.playing) return
    const id = setInterval(() => { musicState.t = musicState.t + 1 >= TOTAL ? 0 : musicState.t + 1; emit() }, 1000)
    return () => clearInterval(id)
  }, [st.playing])
  return st
}
function Player() {
  const st = useMusic()
  useEffect(() => () => { if (musicListeners.size === 0) stopAll() }, [])
  const toggle = (e) => { e.stopPropagation(); uiSound('tap'); st.playing ? stopAll() : startMusic(st.kind) }
  const seek = (e) => { const r = e.currentTarget.getBoundingClientRect(); musicState.t = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * TOTAL); emit() }
  const pct = (st.t / TOTAL) * 100
  return (
    <div className="rc-player" onClick={(e) => e.stopPropagation()}>
      <motion.button whileTap={{ scale: 0.9 }} onClick={toggle} className="rc-play" aria-label={st.playing ? 'Тоқтату' : 'Ойнату'}>{st.playing ? <Pause fill="white" /> : <Play fill="white" className="ml-[2px]" />}</motion.button>
      <span className="rc-wave" aria-hidden>{Array.from({ length: 13 }, (_, i) => <motion.i key={i} animate={st.playing ? { scaleY: [0.4, 0.6 + ((i * 7) % 9) / 10, 0.4] } : { scaleY: 0.35 + ((i * 7) % 11) / 16 }} transition={{ duration: 0.5 + (i % 4) * 0.12, repeat: st.playing ? Infinity : 0 }} />)}</span>
      <span className="rc-seek" onPointerDown={seek} role="slider" aria-label="Әуен уақыты" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={st.t}><i style={{ width: `${pct}%` }} /><b style={{ left: `${pct}%` }} /></span>
      <span className="rc-time">{fmt(st.t)} / {fmt(TOTAL)}</span>
    </div>
  )
}
function Sounds() {
  const st = useMusic()
  return (
    <div className="rc-chips">
      {SOUNDS.map(([k, t]) => <button key={k} className={st.kind === k && st.playing ? 'is-on' : ''} onClick={() => { uiSound('tap'); st.kind === k && st.playing ? stopAll() : startMusic(k) }}><Volume2 size={16} />{t}</button>)}
    </div>
  )
}
// Жұмсақ пентатоника әуені (тыныштандыратын)
function ambientMusic() {
  const AC = window.AudioContext || window.webkitAudioContext
  const ctx = new AC()
  const master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination)
  const notes = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3]
  const chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [196, 246.9, 392], [174.6, 261.6, 349.2]]
  let step = 0
  const pad = (f, t, d) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 1.2); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.1) }
  const bell = (f, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.connect(g).connect(master); o.start(t); o.stop(t + 1.7) }
  const tick = () => {
    const t = ctx.currentTime
    if (step % 8 === 0) chords[(step / 8) % chords.length | 0].forEach(f => pad(f / 2, t, 4.2))
    if (Math.random() < 0.7) bell(notes[(step * 3 + (Math.random() * 3 | 0)) % notes.length], t)
    step++
  }
  tick(); const id = setInterval(tick, 520)
  return () => { clearInterval(id); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4); setTimeout(() => ctx.close(), 500) }
}

// ---------- Тыныс: 4-4-4-4 «шаршы» тыныс, 3D шар бірге үлкейіп-кішірейеді ----------
function Breath({ onDone, hint }) {
  const k = useRef(0.2)
  const [run, setRun] = useState(false)
  const [ph, setPh] = useState(0)
  const [left, setLeft] = useState(4)
  const [cycles, setCycles] = useState(0)
  const done = useRef(false)
  useEffect(() => {
    if (!run) return
    let phase = 0, start = performance.now(), raf, cyc = 0
    const loop = (now) => {
      const [, dur, target] = PHASES[phase]
      const p = Math.min(1, (now - start) / (dur * 1000))
      const from = PHASES[(phase + 3) % 4][2]
      k.current = from + (target - from) * (0.5 - Math.cos(p * Math.PI) / 2)
      setLeft(Math.ceil(dur - p * dur) || 1)
      if (p >= 1) {
        phase = (phase + 1) % 4; start = now; setPh(phase); haptic(8)
        if (phase === 0) { cyc++; setCycles(cyc); if (cyc >= 3 && !done.current) { done.current = true; onDone?.(); speak('Жарайсың! Үш толық тыныс жасадың.') } }
        else speak(PHASES[phase][0])
      }
      raf = requestAnimationFrame(loop)
    }
    speak('Дем ал'); raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [run]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rc-breath">
      <Slot className="rc-orb" camera={{ position: [0, 0, 3.2], fov: 30 }} target={[0, 0, 0]} label="Тыныс шары"><BreathOrb breath={k} scale={0.8} /></Slot>
      <div>
        <div className="rc-phase">{run ? <>{PHASES[ph][0]} <b>{left}</b></> : '4-4-4-4 «шаршы» тыныс'}</div>
        <p className="rc-p">{hint}. Шармен бірге дем ал: ол үлкейгенде — дем ал, кішірейгенде — шығар.</p>
        <div className="rc-dots">{[0, 1, 2].map(i => <i key={i} className={i < cycles ? 'on' : ''} />)}<span>{Math.min(cycles, 3)} / 3 цикл</span></div>
        <div className="flex flex-wrap gap-2.5 mt-3">
          <button className="rc-btn" onClick={() => { uiSound('tap'); setRun(r => !r); if (run) { k.current = 0.2; stopSpeaking() } }}>{run ? 'Тоқтату' : 'Бастау'}</button>
          <a className="rc-btn ghost" href="#/calm">Тыныштық аймағы <ChevronRight size={18} /></a>
        </div>
      </div>
    </div>
  )
}

function Quote({ first }) {
  const [i, setI] = useState(Math.max(0, QUOTES.indexOf(first)))
  const q = QUOTES[i]
  return (
    <div className="rc-quote">
      <AnimatePresence mode="wait"><motion.blockquote key={q} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>«{q}»</motion.blockquote></AnimatePresence>
      <div className="flex flex-wrap gap-2.5">
        <button className="rc-btn" onClick={() => speak(q, { force: true })}><Volume2 size={18} /> Тыңдау</button>
        <button className="rc-btn ghost" onClick={() => { uiSound('tap'); setI(x => (x + 1) % QUOTES.length) }}><RefreshCw size={17} /> Келесі сөз</button>
      </div>
    </div>
  )
}

function Rest({ actions, onAll }) {
  const [done, setDone] = useState([])
  const given = useRef(false)
  const tick = (a) => {
    uiSound('pop'); haptic(8)
    setDone(d => {
      const n = d.includes(a) ? d.filter(x => x !== a) : [...d, a]
      if (n.length === actions.length && !given.current) { given.current = true; setTimeout(onAll, 200) }
      return n
    })
  }
  return (
    <ul className="rc-rest">
      {actions.map(a => (
        <li key={a}><button onClick={() => tick(a)} className={done.includes(a) ? 'is-on' : ''} aria-pressed={done.includes(a)}><span className="rc-box">{done.includes(a) && <Check size={16} strokeWidth={3} />}</span>{a}</button></li>
      ))}
    </ul>
  )
}

const CSS = `
.rc { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.rc-title { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: calc(-8 * var(--u)) 0 0 calc(21 * var(--u)); line-height: 1.1; }
.rc-hero { position: relative; margin-top: calc(26 * var(--u)); height: calc(215 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; z-index: 5; }
.rc-hero-bg { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; background: linear-gradient(100deg, #EFF9FF 0%, #E6ECFF 45%, #CFE3FF 100%); }
.rc-hero-bg svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.rc-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); }
.rc-hero-copy { position: relative; z-index: 6; padding: calc(28 * var(--u)) 0 0 calc(48 * var(--u)); }
.rc-chip { display: flex; align-items: center; }
.rc-chip-gem { width: calc(104 * var(--u)); height: calc(104 * var(--u)); margin: calc(-8 * var(--u)) calc(-30 * var(--u)) calc(-8 * var(--u)) calc(-6 * var(--u)); position: relative; z-index: 2; }
.rc-chip-t { display: inline-flex; align-items: center; gap: calc(8 * var(--u)); height: calc(46 * var(--u)); padding: 0 calc(22 * var(--u)) 0 calc(36 * var(--u)); border-radius: 999px; font-size: calc(26 * var(--u)); color: #1B2F3A; }
.rc-chip-t svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); color: #5B91B0; }
.rc-pop { position: absolute; z-index: 50; left: calc(70 * var(--u)); top: calc(96 * var(--u)); width: 230px; padding: 6px; display: grid; }
.rc-pop button { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 14px; font-weight: 600; font-size: 15px; text-align: left; } .rc-pop button:hover, .rc-pop button.is-on { background: #ECF8FF; } .rc-pop i { width: 12px; height: 12px; border-radius: 50%; }
.rc-sub { font-size: calc(36 * var(--u)); font-weight: 500; color: #1B2F3A; margin: calc(14 * var(--u)) 0 0 calc(2 * var(--u)); letter-spacing: -0.01em; }
.rc-robot { position: absolute; left: calc(620 * var(--u)); width: calc(420 * var(--u)); top: calc(-90 * var(--u)); bottom: 0; z-index: 3; }
.rc-list { display: grid; gap: calc(18 * var(--u)); margin-top: calc(27 * var(--u)); }
.rc-row { border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(248, 252, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(18 * var(--u)) calc(44 * var(--u)) calc(-28 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); overflow: hidden; }
.rc-row-head { display: flex; align-items: center; height: calc(110 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(28 * var(--u)); }
.rc-row.is-first .rc-row-head { height: calc(123 * var(--u)); }
.rc-ic { width: calc(150 * var(--u)); height: calc(120 * var(--u)); flex-shrink: 0; }
.rc-vl { width: 1.5px; height: calc(52 * var(--u)); background: #D6E8F2; margin: 0 calc(30 * var(--u)) 0 calc(22 * var(--u)); }
.rc-row-t { font-size: calc(32 * var(--u)); font-weight: 700; color: #12242E; letter-spacing: -0.01em; text-align: left; flex: 1; }
.rc-chev { width: calc(48 * var(--u)); height: calc(48 * var(--u)); border-radius: calc(14 * var(--u)); display: grid; place-items: center; background: #fff; border: 1.5px solid #DEF3FF; color: #3FA8E3; box-shadow: 0 6px 14px -10px rgba(63, 168, 227,.6); flex-shrink: 0; margin-left: calc(20 * var(--u)); }
.rc-chev svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.rc-player { display: flex; align-items: center; gap: calc(26 * var(--u)); width: calc(570 * var(--u)); height: calc(74 * var(--u)); padding: 0 calc(30 * var(--u)) 0 calc(22 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #fff; box-shadow: 0 calc(10 * var(--u)) calc(30 * var(--u)) calc(-20 * var(--u)) rgba(60, 146, 190,.5); }
.rc-play { width: calc(48 * var(--u)); height: calc(48 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); flex-shrink: 0; box-shadow: 0 8px 18px -8px #3FA8E3; }
.rc-play svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
.rc-wave { display: flex; align-items: center; gap: calc(4 * var(--u)); height: calc(36 * var(--u)); }
.rc-wave i { display: block; width: calc(3.5 * var(--u)); height: 100%; border-radius: 4px; background: #70CBFF; transform-origin: center; }
.rc-seek { position: relative; flex: 1; height: calc(8 * var(--u)); border-radius: 999px; background: #DEF3FF; cursor: pointer; }
.rc-seek i { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: linear-gradient(90deg, #6DCAFF, #4EB5F0); }
.rc-seek b { position: absolute; top: 50%; width: calc(24 * var(--u)); height: calc(24 * var(--u)); margin: calc(-12 * var(--u)) 0 0 calc(-12 * var(--u)); border-radius: 50%; background: #fff; border: 1.5px solid #D2E8F5; box-shadow: 0 2px 6px rgba(60, 137, 180,.3); }
.rc-time { font-size: calc(17 * var(--u)); color: #273B46; font-variant-numeric: tabular-nums; white-space: nowrap; }
.rc-more-in { padding: 0 calc(40 * var(--u)) calc(26 * var(--u)) calc(230 * var(--u)); }
.rc-p { color: #475B66; font-size: 16px; line-height: 1.55; }
.rc-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.rc-chips button { display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 16px; border-radius: 999px; font-weight: 700; font-size: 14.5px; color: #3A505C; background: #fff; border: 1.5px solid #DEF3FF; } .rc-chips button.is-on { color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); border-color: transparent; }
.rc-btn { display: inline-flex; align-items: center; gap: 7px; height: 44px; padding: 0 20px; border-radius: 14px; color: #fff; font-weight: 700; font-size: 15px; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 10px 20px -12px #3FA8E3; }
.rc-btn.ghost { color: #3FA8E3; background: #fff; border: 1.5px solid #CFEDFF; box-shadow: none; }
.rc-breath { display: flex; align-items: center; gap: 24px; }
.rc-orb { width: 190px; height: 190px; flex-shrink: 0; }
.rc-phase { font-family: 'Onest', sans-serif; font-weight: 800; font-size: 28px; color: #12242E; margin-bottom: 6px; } .rc-phase b { color: #3FA8E3; margin-left: 6px; }
.rc-dots { display: flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 14px; color: #687D88; font-weight: 600; }
.rc-dots i { width: 12px; height: 12px; border-radius: 50%; background: #DEF3FF; } .rc-dots i.on { background: #22B573; } .rc-dots span { margin-left: 6px; }
.rc-quote blockquote { font-family: 'Onest', sans-serif; font-size: 26px; font-weight: 700; color: #1E5877; line-height: 1.35; margin: 0 0 16px; max-width: 760px; }
.rc-rest { display: grid; gap: 8px; max-width: 640px; }
.rc-rest button { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; padding: 12px 14px; border-radius: 16px; background: #fff; border: 1.5px solid #E7F6FF; font-weight: 600; font-size: 16px; color: #1B2F3A; transition: background .2s; }
.rc-rest button.is-on { background: #E9FBF4; border-color: #BDEFD9; text-decoration: line-through; color: #4A6A5C; }
.rc-box { width: 26px; height: 26px; border-radius: 8px; border: 2px solid #C5E3F5; display: grid; place-items: center; flex-shrink: 0; color: #fff; } .is-on .rc-box { background: #22B573; border-color: #22B573; }

@media (max-width: 1023px) {
  .rc { --u: 1px; }
  .rc-title { font-size: 30px; margin: 4px 0 0 2px; }
  .rc-hero { height: 170px; margin-top: 60px; border-radius: 28px; }
  .rc-hero-copy { padding: 18px 0 0 14px; max-width: 64%; }
  .rc-chip-gem { width: 64px; height: 64px; margin: -4px -20px -4px -4px; } .rc-chip-t { height: 36px; font-size: 16px; padding: 0 12px 0 26px; } .rc-chip-t svg { width: 15px; height: 15px; }
  .rc-pop { left: 20px; top: 66px; }
  .rc-sub { font-size: 19px; font-weight: 600; line-height: 1.25; margin-top: 10px; }
  .rc-robot { left: auto; right: -4px; width: 44%; top: -58px; }
  .rc-list { gap: 12px; margin-top: 14px; }
  .rc-row { border-radius: 24px; }
  .rc-row-head { height: 84px !important; padding: 0 12px 0 6px; flex-wrap: wrap; }
  .rc-row.is-first .rc-row-head { height: auto !important; padding-bottom: 12px; }
  .rc-ic { width: 84px; height: 78px; } .rc-vl { height: 36px; margin: 0 14px 0 4px; } .rc-row-t { font-size: 19px; }
  .rc-chev { width: 40px; height: 40px; border-radius: 12px; margin-left: 8px; } .rc-chev svg { width: 20px; height: 20px; }
  .rc-player { order: 5; width: 100%; height: 60px; gap: 12px; padding: 0 16px 0 10px; margin: 0 0 0 6px; }
  .rc-play { width: 42px; height: 42px; } .rc-play svg { width: 17px; height: 17px; }
  .rc-wave { display: none; } .rc-seek { height: 7px; } .rc-seek b { width: 20px; height: 20px; margin: -10px 0 0 -10px; } .rc-time { font-size: 13px; }
  .rc-more-in { padding: 0 16px 18px; }
  .rc-breath { flex-direction: column; align-items: flex-start; gap: 6px; } .rc-orb { width: 150px; height: 150px; align-self: center; }
  .rc-phase { font-size: 22px; } .rc-quote blockquote { font-size: 20px; } .rc-p { font-size: 14.5px; } .rc-rest button { font-size: 14.5px; }
}
`
