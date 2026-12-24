// 22-блок: Airi-мен ойна (макет 03-my-pet-06-play)
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { useApp } from '../lib/store'
import { levelFromXp, xpForLevel } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot, CardScene } from '../three/library/Stage'
import { EmotionGem } from '../three/library/Props'

const Scene = lazy(() => import('../three/library/PlayRoom3D').then(m => ({ default: m.PlayScene })))
const CHEER = ['Ұстадым! Тағы лақтыршы!', 'Уһу! Мен ең жылдам роботпын!', 'Қандай қызық! Сенімен ойнаған ұнайды!', 'Тағы бір рет! Бұл жолы жоғарырақ!']
const BallIcon = (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" {...p}><circle cx="12" cy="12" r="9.2" /><path d="M5.6 5.6c3.4 2.4 3.6 9.9 0 12.8M18.4 5.6c-3.4 2.4-3.6 9.9 0 12.8" /></svg>

export default function PetPlay() {
  const { s, set, reward } = useApp()
  const pet = s.pet
  const [throwKey, setThrowKey] = useState(0)
  const [flying, setFlying] = useState(false)
  const n = useRef(0)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 1023px)').matches)
  useEffect(() => { const m = matchMedia('(max-width: 1023px)'); const f = () => setMobile(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const lvl = levelFromXp(s.xp), lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1)
  const cur = s.xp - lo, need = hi - lo
  const tired = pet.energy < 12

  const toss = () => {
    if (flying) return
    if (tired) { chime('tap'); speak('Мен шаршадым… Алдымен ұйықтап, қуат жинайыншы.'); return }
    setFlying(true); setThrowKey(k => k + 1); uiSound('pop'); haptic(10)
  }
  const caught = () => {
    setFlying(false); chime('win')
    set(x => ({ ...x, pet: { ...x.pet, joy: Math.min(100, x.pet.joy + 8), energy: Math.max(0, x.pet.energy - 6), lastCare: Date.now() } }))
    reward?.({ xp: 5, reason: 'Питомецпен доп ойнадың' })
    speak(CHEER[n.current++ % CHEER.length])
  }

  return (
    <div className="pl">
      <style>{CSS}</style>
      <div className="pl-top">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{pet.name}-мен ойна</motion.h1>
        <a href="#/pet" className="pl-tag" onClick={() => uiSound('tap')}>Питомецім</a>
      </div>
      <motion.section className="pl-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }}>
        <CardScene className="pl-scene" camera={mobile ? { position: [-0.45, 2.6, 11.4], fov: 38 } : { position: [0.2, 2.75, 10.4], fov: 33 }} target={mobile ? [-0.45, 1.65, 0] : [0.2, 1.75, 0]} label={`${pet.name} допты қуып ойнап жүр`}>
          <Scene throwKey={throwKey} onCatch={caught} onPoke={() => speak('Хи-хи, қытығым келеді!')} mood={tired ? 'sleepy' : 'happy'} />
        </CardScene>
        <div className="pl-bar">
          <Slot className="pl-gem" camera={{ position: [0, 0, 3.2], fov: 30 }} target={[0, 0, 0]} label="Қуаныш"><EmotionGem emotion="joy" spin={false} scale={1.05} /></Slot>
          <div className="pl-joy">
            <b>Қуаныш</b>
            <div className="pl-prog">
              <div className="pl-track" role="progressbar" aria-valuenow={cur} aria-valuemin={0} aria-valuemax={need} aria-label="Деңгей тәжірибесі"><motion.i animate={{ width: `${Math.max(3, Math.min(100, (cur / need) * 100))}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} /></div>
              <span>{cur} / {need} XP</span>
            </div>
          </div>
          <i className="pl-div" />
          <motion.button className="pl-throw" onClick={toss} disabled={flying} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
            <BallIcon className="pl-ball" />{tired ? 'Шаршады' : 'Доп лақтыру'}<ChevronRight strokeWidth={2.4} />
          </motion.button>
          <a href="#/pet" className="pl-end" onClick={() => { uiSound('tap'); speak('Рақмет, керемет ойнадық!') }}>Аяқтау</a>
        </div>
      </motion.section>
    </div>
  )
}

const CSS = `
.pl { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.pl-top { display: flex; align-items: center; gap: calc(22 * var(--u)); margin: calc(-36 * var(--u)) 0 0 calc(10 * var(--u)); }
.pl-top h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(50 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.pl-tag { height: calc(38 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-size: calc(23 * var(--u)); font-weight: 500; }
.pl-card { position: relative; margin: calc(20 * var(--u)) 0 0 calc(-10 * var(--u)); width: calc(1275 * var(--u)); height: calc(810 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden;
  background: linear-gradient(180deg, #D8ECF8 0%, #E1EFF8 70%, #EAF3F9 82%, #EFF6FA 100%); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-36 * var(--u)) rgba(60, 146, 190,.45); }
.pl-scene { position: absolute; left: 0; top: 0; right: 0; bottom: 0; }
.pl-bar { position: absolute; left: calc(12 * var(--u)); right: calc(12 * var(--u)); bottom: calc(16 * var(--u)); height: calc(120 * var(--u)); border-radius: calc(32 * var(--u)); display: flex; align-items: center; padding: 0 calc(16 * var(--u)) 0 calc(22 * var(--u));
  background: rgba(255,255,255,.78); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(40 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.35); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.pl-gem { width: calc(96 * var(--u)); height: calc(96 * var(--u)); flex: none; }
.pl-joy { margin-left: calc(14 * var(--u)); width: calc(400 * var(--u)); }
.pl-joy b { font-size: calc(25 * var(--u)); color: #12242E; }
.pl-prog { display: flex; align-items: center; gap: calc(16 * var(--u)); margin-top: calc(10 * var(--u)); }
.pl-track { flex: 1; height: calc(20 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; }
.pl-track i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); }
.pl-prog span { font-size: calc(19 * var(--u)); color: #273B46; white-space: nowrap; }
.pl-div { width: 2px; height: calc(62 * var(--u)); background: #D6E8F2; margin: 0 calc(32 * var(--u)) 0 calc(36 * var(--u)); }
.pl-throw { flex: 1; height: calc(78 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(20 * var(--u)); color: #fff; font-size: calc(34 * var(--u)); font-weight: 600;
  background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(28 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7), inset 0 1px 0 rgba(255,255,255,.35); }
.pl-throw:disabled { opacity: .75; }
.pl-throw svg:last-child { width: calc(28 * var(--u)); height: calc(28 * var(--u)); } .pl-ball { width: calc(46 * var(--u)); height: calc(46 * var(--u)); }
.pl-end { margin-left: calc(28 * var(--u)); width: calc(205 * var(--u)); height: calc(74 * var(--u)); border-radius: 999px; display: grid; place-items: center; background: #fff; border: 1.5px solid #DCECF6; font-size: calc(27 * var(--u)); font-weight: 500; color: #12242E; }
@media (max-width: 1023px) {
  .pl { --u: 1px; }
  .pl-top { margin: 4px 0 0; gap: 10px; flex-wrap: wrap; } .pl-top h1 { font-size: 26px; } .pl-tag { height: 28px; font-size: 14px; padding: 0 12px; }
  .pl-card { width: auto; margin: 14px 0 0; height: 560px; border-radius: 28px; }
  .pl-bar { height: auto; flex-wrap: wrap; padding: 12px; gap: 10px; left: 8px; right: 8px; bottom: 8px; border-radius: 24px; }
  .pl-gem { width: 54px; height: 54px; } .pl-joy { flex: 1; width: auto; margin: 0; } .pl-joy b { font-size: 16px; } .pl-prog { gap: 8px; margin-top: 6px; } .pl-track { height: 12px; } .pl-prog span { font-size: 12px; }
  .pl-div { display: none; }
  .pl-throw { flex: 1 1 100%; height: 50px; font-size: 18px; gap: 10px; } .pl-ball { width: 26px; height: 26px; } .pl-throw svg:last-child { width: 20px; height: 20px; }
  .pl-end { flex: 1 1 100%; margin: 0; width: auto; height: 44px; font-size: 16px; }
}
`
