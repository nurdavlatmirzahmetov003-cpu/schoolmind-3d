// 3-блок: Демо режим — жасты, рөлді және бастапқы бетті таңдап, бәрі ашық демоны бір басумен бастау
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronRight, GraduationCap, Users, School, Home, Activity, Headphones, Gamepad2, Cat, HeartHandshake, ShieldCheck } from 'lucide-react'
import { useApp } from '../lib/store'
import { LogoMark } from '../components/ui'
import { startDemo, DEMO_NAMES } from '../lib/demo'
import { uiSound, haptic } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import Kitten from '../three/library/Kitten'
import { Lotus, Gamepad, Gift, Sparkle, Float, Marks } from '../three/library/Props'

const AGES = [
  { id: 'kid', t: '7–12 жас', d: 'Жарқын, ойын стилі', c: '#FF8FD2' },
  { id: 'teen', t: '13–17 жас', d: 'Негізгі режим', c: '#6CC9FF' },
  { id: 'adult', t: '18+ ересек', d: 'Сабырлы, премиум', c: '#3CC9B4' },
]
const ROLES = [
  { id: 'student', t: 'Оқушы', icon: GraduationCap },
  { id: 'parent', t: 'Ата-ана', icon: Users },
  { id: 'teacher', t: 'Мұғалім', icon: School },
]
const PAGES = [
  { id: 'home', t: 'Басты бет', icon: Home }, { id: 'scan', t: 'Эмоция сканері', icon: Activity }, { id: 'chat', t: 'AI Assistants', icon: Headphones },
  { id: 'games', t: 'EQ ойындар', icon: Gamepad2 }, { id: 'pet', t: 'My Pet', icon: Cat }, { id: 'friends', t: 'Бірге', icon: HeartHandshake },
]
const INCLUDED = ['Питомецтің барлық кезеңі мен киімдері', '30 күндік күнделік пен талдау', 'Барлық жетістік пен сертификат', 'Ата-ана мен мұғалім кабинеттері', 'Досыңмен ортақ кеңістік']

// Әр жастың 3D көрінісі
function AgeScene({ id, on }) {
  if (id === 'kid') return (
    <>
      <Kitten position={[-0.15, 0, 0]} scale={1.15} rotation-y={0.2} />
      <Float position={[1.15, 0.55, 0.2]} amp={0.08} rot={0.25}><Gift scale={0.42} /></Float>
      <Sparkle position={[-1.1, 1.55, 0]} scale={0.14} color="#FFD45E" />
    </>
  )
  if (id === 'adult') return (
    <>
      <Robot pose="meditate" face="calm" scale={0.82} position={[0, 0.02, 0]} look={false} />
      <Lotus position={[1.12, 0.05, 0.3]} scale={0.6} />
      <Sparkle position={[-1.0, 1.75, 0]} scale={0.1} phase={1} />
    </>
  )
  return (
    <>
      <Robot pose={on ? 'cheer' : 'wave'} face={on ? 'joy' : 'pill'} scale={0.72} position={[-0.1, 0, 0]} />
      <Float position={[1.15, 0.7, 0.2]} amp={0.07} rot={0.2}><Gamepad scale={0.5} rotation-z={-0.2} /><Marks position={[0.28, 0.32, 0]} scale={0.55} /></Float>
    </>
  )
}

export default function DemoMode({ onHome, initialTo = null }) {
  const { set } = useApp()
  const [age, setAge] = useState('teen')
  const [role, setRole] = useState('student')
  const [to, setTo] = useState(initialTo)
  const tap = () => { uiSound('tap'); haptic(6) }
  const go = () => { uiSound('pop'); startDemo(set, { age, role, to: role === 'student' ? to : null }) }

  return (
    <div className="dm relative min-h-[100svh] overflow-x-clip">
      <style>{CSS}</style>
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: 'linear-gradient(115deg, #F1FAFF 0%, #ECFAFF 35%, #DDEDFF 70%, #D6E9FF 100%)' }}>
        <div className="absolute rounded-full" style={{ left: '-8%', top: '-14%', width: '46%', height: '52%', background: 'radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0))' }} />
        <div className="absolute rounded-full" style={{ right: '-10%', bottom: '-20%', width: '55%', height: '60%', background: 'radial-gradient(closest-side, rgba(228, 244, 255,.9), rgba(228, 244, 255,0))' }} />
      </div>

      <header className="dm-head">
        <button onClick={onHome} className="dm-brand" aria-label="Ayala AI басты беті"><span className="dm-logo"><LogoMark size={60} /></span><span className="dm-name">Ayala AI</span></button>
        <button onClick={() => { tap(); onHome?.() }} className="dm-home">Басты бет</button>
      </header>

      <main className="dm-main">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="dm-top">
          <h1 className="dm-h1">Демо режим <span className="dm-pill">ДЕМО</span></h1>
          <p className="dm-sub">Тіркелусіз бәрін көр: барлық мүмкіндік ашық, деректер ойдан алынған.</p>
        </motion.div>

        {/* 1. Жас */}
        <div className="dm-step"><span>1</span>Жасты таңда</div>
        <div className="dm-ages" role="radiogroup" aria-label="Жас">
          {AGES.map((a, i) => {
            const on = age === a.id
            return (
              <motion.button key={a.id} role="radio" aria-checked={on} onClick={() => { tap(); setAge(a.id) }} className={`dm-age ${on ? 'is-on' : ''}`} style={{ '--c': a.c }}
                initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: on ? -6 : 0 }} transition={{ delay: 0.1 + i * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }} whileHover={{ y: -8 }}>
                <Slot className="dm-scene" camera={{ position: [0.15, 1.05, 4.5], fov: 30 }} target={[0.15, 0.85, 0]} label={a.t}><AgeScene id={a.id} on={on} /></Slot>
                <span className="dm-age-t">{a.t}</span>
                <span className="dm-age-d">{a.d} · {DEMO_NAMES[a.id]}</span>
                <span className="dm-check" aria-hidden>{on && <Check size={18} strokeWidth={3} />}</span>
              </motion.button>
            )
          })}
        </div>

        <div className="dm-row">
          {/* 2. Рөл */}
          <div>
            <div className="dm-step"><span>2</span>Рөлді таңда</div>
            <div className="dm-seg" role="radiogroup" aria-label="Рөл">
              {ROLES.map(r => (
                <button key={r.id} role="radio" aria-checked={role === r.id} onClick={() => { tap(); setRole(r.id) }} className={role === r.id ? 'is-on' : ''}>
                  {role === r.id && <motion.span layoutId="dm-seg" className="dm-seg-bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <r.icon size={20} strokeWidth={2} /><span>{r.t}</span>
                </button>
              ))}
            </div>
          </div>
          {/* 3. Бастапқы бет */}
          <div className={role !== 'student' ? 'dm-dim' : ''}>
            <div className="dm-step"><span>3</span>Қай беттен бастаймыз?</div>
            <div className="dm-chips">
              {PAGES.map(pg => (
                <button key={pg.id} disabled={role !== 'student'} onClick={() => { tap(); setTo(to === pg.id ? null : pg.id) }} className={(to || 'home') === pg.id ? 'is-on' : ''}><pg.icon size={17} strokeWidth={2} />{pg.t}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="dm-bottom">
          <motion.button whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} className="dm-go" onClick={go}>Демоны бастау <ChevronRight strokeWidth={2.6} /></motion.button>
          <ul className="dm-inc">{INCLUDED.map(x => <li key={x}><Check size={15} strokeWidth={3} />{x}</li>)}</ul>
        </div>
        <p className="dm-note"><ShieldCheck size={16} /> Демо деректер тек осы құрылғыда, ешқайда жіберілмейді. Кез келген уақытта жоғарғы «ДЕМО» батырмасы арқылы рөлді ауыстырасың немесе шығасың.</p>
      </main>
    </div>
  )
}

const CSS = `
.dm { --u: min(1px, calc(100vw / 1586)); font-family: var(--ff-text); }
.dm-head { display: flex; align-items: center; justify-content: space-between; max-width: 1586px; margin: 0 auto; padding: calc(16 * var(--u)) calc(68 * var(--u)) 0 calc(77 * var(--u)); position: relative; z-index: 40; }
.dm-brand { display: flex; align-items: center; gap: calc(20 * var(--u)); } .dm-logo { width: calc(62 * var(--u)); height: calc(62 * var(--u)); display: block; } .dm-logo svg, .dm-logo img { width: 100% !important; height: 100% !important; }
.dm-name { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(34 * var(--u)); letter-spacing: -0.02em; color: #12242E; }
.dm-home { font-size: calc(23 * var(--u)); font-weight: 500; color: #1B2F3A; } .dm-home:hover { color: #3FA8E3; }
.dm-main { max-width: calc(1440 * var(--u)); margin: 0 auto; padding: calc(18 * var(--u)) calc(40 * var(--u)) calc(40 * var(--u)); position: relative; z-index: 20; }
.dm-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(64 * var(--u)); letter-spacing: -0.035em; color: #12242E; display: flex; align-items: center; gap: calc(18 * var(--u)); margin: 0; }
.dm-pill { font-size: calc(19 * var(--u)); letter-spacing: .06em; font-weight: 800; color: #3FA8E3; background: #DCF2FF; padding: calc(6 * var(--u)) calc(16 * var(--u)); border-radius: 999px; }
.dm-sub { font-size: calc(22 * var(--u)); color: #3A505C; margin-top: calc(8 * var(--u)); }
.dm-step { display: flex; align-items: center; gap: calc(12 * var(--u)); font-weight: 800; font-size: calc(21 * var(--u)); color: #1B2F3A; margin: calc(26 * var(--u)) 0 calc(14 * var(--u)); }
.dm-step span { width: calc(32 * var(--u)); height: calc(32 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: calc(16 * var(--u)); background: linear-gradient(180deg, #6CC9FF, #3FA8E3); }
.dm-ages { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(24 * var(--u)); }
.dm-age { position: relative; text-align: left; border-radius: calc(34 * var(--u)); padding: calc(14 * var(--u)) calc(14 * var(--u)) calc(22 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.72), rgba(255,255,255,.45)); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 calc(18 * var(--u)) calc(44 * var(--u)) calc(-24 * var(--u)) rgba(60, 137, 180,.35); transition: border-color .25s, box-shadow .25s; }
.dm-age.is-on { border-color: var(--c); box-shadow: 0 calc(22 * var(--u)) calc(50 * var(--u)) calc(-22 * var(--u)) color-mix(in srgb, var(--c) 70%, transparent), 0 0 0 calc(4 * var(--u)) color-mix(in srgb, var(--c) 18%, transparent); }
.dm-scene { width: 100%; height: calc(228 * var(--u)); border-radius: calc(26 * var(--u)); background: radial-gradient(120% 90% at 50% 15%, rgba(255,255,255,.9), color-mix(in srgb, var(--c) 14%, #EEFAFF) 70%); }
.dm-age-t { display: block; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(30 * var(--u)); color: #12242E; margin: calc(14 * var(--u)) 0 0 calc(10 * var(--u)); }
.dm-age-d { display: block; font-size: calc(18 * var(--u)); color: #576D78; margin-left: calc(10 * var(--u)); }
.dm-check { position: absolute; right: calc(26 * var(--u)); bottom: calc(30 * var(--u)); width: calc(34 * var(--u)); height: calc(34 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; border: 2px solid #CCE4F3; }
.dm-age.is-on .dm-check { background: var(--c); border-color: var(--c); }
.dm-row { display: grid; grid-template-columns: auto 1fr; gap: calc(48 * var(--u)); align-items: start; }
.dm-seg { position: relative; display: inline-flex; padding: calc(6 * var(--u)); border-radius: calc(22 * var(--u)); background: rgba(255,255,255,.6); border: 1.5px solid #fff; box-shadow: 0 10px 30px -22px rgba(60, 137, 180,.5); }
.dm-seg button { position: relative; display: flex; align-items: center; gap: 8px; height: calc(56 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: calc(17 * var(--u)); font-weight: 700; font-size: calc(19 * var(--u)); color: #3A505C; z-index: 1; }
.dm-seg button.is-on { color: #fff; } .dm-seg button > *:not(.dm-seg-bg) { position: relative; z-index: 1; }
.dm-seg-bg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 10px 20px -10px rgba(63, 168, 227,.8); z-index: 0; }
.dm-chips { display: flex; flex-wrap: wrap; gap: calc(10 * var(--u)); }
.dm-chips button { display: inline-flex; align-items: center; gap: 7px; height: calc(48 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; font-weight: 700; font-size: calc(17 * var(--u)); color: #3A505C; background: rgba(255,255,255,.7); border: 1.5px solid #fff; transition: all .2s; }
.dm-chips button:hover:not(:disabled) { border-color: #B8E5FF; } .dm-chips button.is-on { color: #3FA8E3; background: linear-gradient(90deg, #E0F4FF, #DDE6FF); border-color: #C2E8FF; }
.dm-dim { opacity: .45; } .dm-chips button:disabled { cursor: not-allowed; }
.dm-bottom { display: flex; align-items: center; gap: calc(36 * var(--u)); margin-top: calc(32 * var(--u)); flex-wrap: wrap; }
.dm-go { display: inline-flex; align-items: center; gap: 10px; height: calc(72 * var(--u)); padding: 0 calc(46 * var(--u)); border-radius: calc(24 * var(--u)); color: #fff; font-weight: 800; font-size: calc(27 * var(--u)); background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(18 * var(--u)) calc(34 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.dm-go svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.dm-inc { display: flex; flex-wrap: wrap; gap: calc(8 * var(--u)) calc(22 * var(--u)); max-width: calc(860 * var(--u)); }
.dm-inc li { display: inline-flex; align-items: center; gap: 6px; font-size: calc(17 * var(--u)); font-weight: 600; color: #3A505C; } .dm-inc svg { color: #22B573; }
.dm-note { display: flex; align-items: center; gap: 8px; margin-top: calc(22 * var(--u)); font-size: calc(15.5 * var(--u)); color: #687D88; }

@media (max-width: 1023px) {
  .dm { --u: 1px; }
  .dm-head { padding: 14px 16px 0; } .dm-logo { width: 40px; height: 40px; } .dm-name { font-size: 20px; } .dm-brand { gap: 10px; } .dm-home { font-size: 16px; font-weight: 600; }
  .dm-main { padding: 14px 16px 34px; }
  .dm-h1 { font-size: 36px; } .dm-pill { font-size: 13px; } .dm-sub { font-size: 15.5px; }
  .dm-step { font-size: 16px; margin: 20px 0 10px; } .dm-step span { width: 26px; height: 26px; font-size: 13px; }
  .dm-ages { grid-template-columns: 1fr; gap: 10px; }
  .dm-age { display: grid; grid-template-columns: 130px 1fr; grid-template-rows: auto auto; align-items: center; column-gap: 12px; padding: 8px; border-radius: 24px; }
  .dm-scene { grid-row: 1 / span 2; height: 112px; border-radius: 18px; }
  .dm-age-t { font-size: 20px; margin: 0; align-self: end; } .dm-age-d { font-size: 14px; margin: 0; align-self: start; }
  .dm-check { right: 16px; bottom: auto; top: 50%; margin-top: -14px; width: 28px; height: 28px; }
  .dm-row { grid-template-columns: 1fr; gap: 0; }
  .dm-seg { display: flex; } .dm-seg button { flex: 1; justify-content: center; height: 48px; padding: 0 8px; font-size: 15px; border-radius: 14px; }
  .dm-chips button { height: 40px; font-size: 14px; padding: 0 13px; }
  .dm-bottom { margin-top: 22px; gap: 14px; } .dm-go { width: 100%; justify-content: center; height: 56px; font-size: 19px; border-radius: 18px; } .dm-go svg { width: 22px; height: 22px; }
  .dm-inc li { font-size: 13.5px; } .dm-note { font-size: 12.5px; align-items: flex-start; }
}
`
