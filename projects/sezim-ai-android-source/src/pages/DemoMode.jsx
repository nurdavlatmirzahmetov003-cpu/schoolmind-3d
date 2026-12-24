// 3-блок: Демо режим — жасты, рөлді және бастапқы бетті таңдап, бәрі ашық демоны бір басумен бастау
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronRight, GraduationCap, Users, School, Home, Activity, Headphones, Gamepad2, Cat, HeartHandshake, ShieldCheck, BookOpen } from 'lucide-react'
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
  { id: 'student', t: 'Оқушы', icon: GraduationCap, desc: '6 ҚМЖ сабағы, QR қосылу, Python/калькулятор, 5 көмекші қызмет, журнал және ҮЛГІ сертификат.' },
  { id: 'teacher', t: 'Мұғалім', icon: School, desc: 'Тірі сессия, QR/код, дескриптормен бағалау, қайтару/жариялау және сынып басқару.' },
  { id: 'parent', t: 'Ата-ана', icon: Users, desc: 'Тек расталған балалар (Әсел ↔ Айсұлу), жарияланған баға, рұқсатты белсенділік және мадақтау.' },
  { id: 'admin', t: 'Әкімші', icon: ShieldCheck, desc: 'Мектеп жиынтығы, құпиялылық шекарасы, аудит, хабарландыру жобасы және симуляцияланған медиа.' },
]
const PAGES = [
  { id: 'home', t: 'Басты бет', icon: Home },
  { id: 'lessons', t: 'Сабақтар', icon: BookOpen },
  { id: 'scan', t: 'Эмоция сканері', icon: Activity },
  { id: 'chat', t: 'ЖИ көмекшілер', icon: Headphones },
  { id: 'games', t: 'EQ ойындар', icon: Gamepad2 },
  { id: 'pet', t: 'Питомецім', icon: Cat },
  { id: 'friends', t: 'Бірге', icon: HeartHandshake },
]
const INCLUDED = ['6 ашық сабақ (2, 3, 6, 8, 10, 11-сынып · 45 мин)', '30 күндік күнделік пен көңіл күй талдауы', 'Барлық жетістік пен сертификат', 'Мұғалім, ата-ана және әкімші кабинеттері', 'Питомецтің барлық кезеңі мен киімдері']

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
  const goFiveMin = () => { uiSound('pop'); startDemo(set, { age: 'teen', role: 'student', to: 'lessons/g8-for', openTour: true }) }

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
                <span className="dm-age-info">
                  <span className="dm-age-t">{a.t}</span>
                  <span className="dm-age-d">{a.d} · {DEMO_NAMES[a.id]}</span>
                </span>
                <span className="dm-check" aria-hidden>{on && <Check size={17} strokeWidth={3} />}</span>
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
            <p className="mt-2.5 text-sm font-semibold text-[var(--ink-2)] max-w-[520px]">
              {ROLES.find(r => r.id === role)?.desc}
            </p>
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
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} type="button" onClick={goFiveMin}
            className="min-h-[58px] px-5 rounded-[20px] bg-white border-2 border-[var(--primary)] text-[var(--primary-soft-ink)] font-extrabold text-[17px] inline-flex items-center gap-2 shadow-sm hover:bg-sky-50 transition">
            5 минуттық мұғалім демонстрациясы
          </motion.button>
          <ul className="dm-inc">{INCLUDED.map(x => <li key={x}><Check size={15} strokeWidth={3} />{x}</li>)}</ul>
        </div>
        <p className="dm-note"><ShieldCheck size={16} /> Оқшауланған демо кеңістік: нақты аккаунттарға, мектеп журналына, WhatsApp-қа және AI бюджетіне әсер етпейді. Кез келген сәтте «ДЕМО» мәзірінен рөлді ауыстырып немесе тазарта аласыз.</p>
      </main>
    </div>
  )
}

const CSS = `
.dm { --u: min(1px, calc(100vw / 1586)); font-family: var(--ff-text); }
.dm-head { display: flex; align-items: center; justify-content: space-between; max-width: 1586px; margin: 0 auto; padding: max(env(safe-area-inset-top), calc(18 * var(--u))) calc(68 * var(--u)) 0 calc(77 * var(--u)); position: relative; z-index: 40; }
.dm-brand { display: flex; align-items: center; gap: calc(18 * var(--u)); min-height: 44px; } .dm-logo { width: calc(60 * var(--u)); height: calc(60 * var(--u)); display: block; } .dm-logo svg, .dm-logo img { width: 100% !important; height: 100% !important; }
.dm-name { font-family: var(--ff-display); font-weight: 800; font-size: calc(34 * var(--u)); letter-spacing: -0.02em; color: var(--ink); }
.dm-home { min-height: 44px; padding: 0 14px; border-radius: 999px; font-size: calc(21 * var(--u)); font-weight: 700; color: var(--ink-2); background: rgba(255,255,255,.78); border: 1.5px solid var(--border); } .dm-home:hover { color: var(--primary); border-color: var(--border-strong); }
.dm-main { max-width: calc(1440 * var(--u)); margin: 0 auto; padding: calc(18 * var(--u)) calc(40 * var(--u)) calc(40 * var(--u) + env(safe-area-inset-bottom)); position: relative; z-index: 20; }
.dm-h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(62 * var(--u)); letter-spacing: -0.035em; color: var(--ink); display: flex; align-items: center; flex-wrap: wrap; gap: calc(16 * var(--u)); margin: 0; }
.dm-pill { font-size: calc(18 * var(--u)); letter-spacing: .06em; font-weight: 800; color: var(--primary-soft-ink); background: var(--primary-soft); border: 1px solid var(--border-strong); padding: calc(6 * var(--u)) calc(16 * var(--u)); border-radius: 999px; }
.dm-sub { font-size: calc(21 * var(--u)); color: var(--ink-2); margin-top: calc(8 * var(--u)); }
.dm-step { display: flex; align-items: center; gap: calc(12 * var(--u)); font-weight: 800; font-size: calc(20 * var(--u)); color: var(--ink); margin: calc(24 * var(--u)) 0 calc(14 * var(--u)); }
.dm-step span { width: calc(32 * var(--u)); height: calc(32 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: calc(16 * var(--u)); background: linear-gradient(180deg, var(--primary-2), var(--primary)); }
.dm-ages { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(22 * var(--u)); }
.dm-age { position: relative; display: flex; flex-direction: column; text-align: left; border-radius: calc(30 * var(--u)); padding: calc(14 * var(--u)) calc(14 * var(--u)) calc(20 * var(--u)); background: var(--surface); border: 2px solid var(--border); box-shadow: var(--shadow-1); transition: border-color .22s, box-shadow .22s; }
.dm-age.is-on { border-color: var(--primary); box-shadow: 0 18px 42px -22px color-mix(in srgb, var(--primary) 65%, transparent), 0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent); }
.dm-scene { width: 100%; height: calc(216 * var(--u)); border-radius: calc(22 * var(--u)); background: radial-gradient(120% 90% at 50% 15%, rgba(255,255,255,.95), color-mix(in srgb, var(--c) 14%, #EEFAFF) 70%); }
.dm-age-info { display: block; padding-right: calc(44 * var(--u)); min-width: 0; }
.dm-age-t { display: block; font-family: var(--ff-display); font-weight: 800; font-size: calc(28 * var(--u)); color: var(--ink); margin: calc(14 * var(--u)) 0 0 calc(8 * var(--u)); }
.dm-age-d { display: block; font-size: calc(17 * var(--u)); color: var(--muted); margin: 2px 0 0 calc(8 * var(--u)); line-height: 1.35; }
.dm-check { position: absolute; right: calc(20 * var(--u)); bottom: calc(24 * var(--u)); width: calc(32 * var(--u)); height: calc(32 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; border: 2px solid var(--border-strong); background: var(--surface); flex: none; }
.dm-age.is-on .dm-check { background: var(--primary); border-color: var(--primary); }
.dm-row { display: grid; grid-template-columns: auto 1fr; gap: calc(40 * var(--u)); align-items: start; }
.dm-seg { position: relative; display: inline-grid; grid-template-columns: repeat(4, auto); gap: 4px; padding: 6px; border-radius: 20px; background: var(--surface); border: 1.5px solid var(--border); box-shadow: var(--shadow-1); }
.dm-seg button { position: relative; display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 48px; padding: 0 calc(20 * var(--u)); border-radius: 14px; font-weight: 700; font-size: calc(17 * var(--u)); color: var(--ink-2); z-index: 1; }
.dm-seg button.is-on { color: #fff; } .dm-seg button > *:not(.dm-seg-bg) { position: relative; z-index: 1; }
.dm-seg-bg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, var(--primary-2), var(--primary)); box-shadow: 0 8px 18px -10px var(--primary); z-index: 0; }
.dm-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.dm-chips button { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; padding: 0 16px; border-radius: 999px; font-weight: 700; font-size: 15px; color: var(--ink-2); background: var(--surface); border: 1.5px solid var(--border); transition: all .2s; }
.dm-chips button:hover:not(:disabled) { border-color: var(--border-strong); } .dm-chips button.is-on { color: var(--primary-soft-ink); background: var(--primary-soft); border-color: var(--primary); }
.dm-dim { opacity: .45; } .dm-chips button:disabled { cursor: not-allowed; }
.dm-bottom { display: flex; align-items: center; gap: calc(32 * var(--u)); margin-top: calc(30 * var(--u)); flex-wrap: wrap; }
.dm-go { display: inline-flex; align-items: center; gap: 10px; min-height: 58px; padding: 0 calc(42 * var(--u)); border-radius: 20px; color: #fff; font-weight: 800; font-size: calc(24 * var(--u)); background: linear-gradient(180deg, var(--primary-2), var(--primary)); box-shadow: 0 14px 30px -12px var(--primary), inset 0 1px 0 rgba(255,255,255,.35); }
.dm-go svg { width: 24px; height: 24px; }
.dm-inc { display: flex; flex-wrap: wrap; gap: 8px 20px; max-width: calc(860 * var(--u)); list-style: none; padding: 0; margin: 0; }
.dm-inc li { display: inline-flex; align-items: center; gap: 6px; font-size: 15px; font-weight: 600; color: var(--ink-2); } .dm-inc svg { color: var(--success); flex: none; }
.dm-note { display: flex; align-items: center; gap: 8px; margin-top: 20px; font-size: 14px; color: var(--muted); }

@media (max-width: 1023px) {
  .dm { --u: 1px; }
  .dm-head { padding: calc(env(safe-area-inset-top) + 14px) 16px 0; } .dm-logo { width: 40px; height: 40px; } .dm-name { font-size: 20px; } .dm-brand { gap: 10px; } .dm-home { font-size: 14.5px; }
  .dm-main { padding: 14px 16px calc(34px + env(safe-area-inset-bottom)); }
  .dm-h1 { font-size: 32px; gap: 10px; } .dm-pill { font-size: 12.5px; padding: 4px 12px; } .dm-sub { font-size: 15px; }
  .dm-step { font-size: 16px; margin: 20px 0 10px; } .dm-step span { width: 26px; height: 26px; font-size: 13px; }
  .dm-ages { grid-template-columns: 1fr; gap: 10px; }
  .dm-age { display: grid; grid-template-columns: 104px minmax(0, 1fr) 32px; align-items: center; column-gap: 12px; padding: 10px 12px 10px 10px; border-radius: 22px; }
  .dm-scene { height: 96px; border-radius: 16px; }
  .dm-age-info { padding-right: 0; }
  .dm-age-t { font-size: 18px; margin: 0; } .dm-age-d { font-size: 13.5px; margin: 3px 0 0; }
  .dm-check { position: static; width: 28px; height: 28px; }
  .dm-row { grid-template-columns: 1fr; gap: 4px; }
  .dm-seg { display: grid; grid-template-columns: repeat(2, 1fr); width: 100%; } .dm-seg button { min-height: 46px; padding: 0 10px; font-size: 14.5px; }
  .dm-chips button { min-height: 44px; font-size: 14px; padding: 0 14px; }
  .dm-bottom { margin-top: 22px; gap: 14px; } .dm-go { width: 100%; justify-content: center; height: 54px; font-size: 18px; border-radius: 18px; }
  .dm-inc li { font-size: 13.5px; } .dm-note { font-size: 13px; align-items: flex-start; }
}
`
