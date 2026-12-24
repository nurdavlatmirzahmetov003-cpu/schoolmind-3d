// 23-блок: Airi демалып жатыр (макет 03-my-pet-07-sleep)
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Power, ArrowLeft } from 'lucide-react'
import { useApp } from '../lib/store'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot, CardScene } from '../three/library/Stage'

const Room = lazy(() => import('../three/library/SleepRoom3D'))
const Battery = lazy(() => import('../three/library/SleepRoom3D').then(m => ({ default: m.ChargeBattery })))

export default function PetSleep() {
  const { s, set } = useApp()
  const pet = s.pet
  const [energy, setEnergy] = useState(Math.round(pet.energy))
  const [awake, setAwake] = useState(false)
  const [jump, setJump] = useState(0)
  const saved = useRef(energy)
  // Ұйықтап жатқанда қуат біртіндеп толады (әр 1.2 с +1%), күйге 4 сайын сақталады
  useEffect(() => {
    if (awake) return
    const id = setInterval(() => setEnergy(e => Math.min(100, e + 1)), 1200)
    return () => clearInterval(id)
  }, [awake])
  useEffect(() => {
    if (Math.abs(energy - saved.current) >= 4 || energy === 100) {
      saved.current = energy
      set(x => ({ ...x, pet: { ...x.pet, energy, lastCare: Date.now() } }))
      if (energy === 100 && !awake) { chime('ok'); speak('Ммм… қуатым толық толды. Мені оятуға болады.') }
    }
  }, [energy])
  const wake = () => {
    setAwake(true); setJump(j => j + 1); haptic(12); chime('win')
    set(x => ({ ...x, pet: { ...x.pet, energy, joy: Math.min(100, x.pet.joy + 3), lastCare: Date.now() } }))
    speak(energy >= 80 ? 'Қайырлы таң! Мен сергекпін — ойнайық па?' : 'Ой… әлі ұйқым қанбады, бірақ сенімен бірге болғым келеді!')
  }

  return (
    <div className="sl">
      <style>{CSS}</style>
      <div className="sl-top">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{awake ? `${pet.name} оянды` : `${pet.name} демалып жатыр`}</motion.h1>
        <a href="#/pet" className="sl-tag" onClick={() => uiSound('tap')}>My Pet</a>
      </div>
      <div className="sl-grid">
        <motion.section className="sl-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <CardScene camera={{ position: [-0.35, 3.75, 6.3], fov: 42 }} target={[-0.45, 1.55, -0.7]} lights={{ intensity: 0.62, env: 0.45, rim: '#FFB8E0', fill: '#9FB6FF' }} label={`${pet.name} төсекте ұйықтап жатыр`}>
            <Room awake={awake} jumpKey={jump} onPoke={() => { if (!awake) speak('Шшш… мен ұйықтап жатырмын 💤') }} />
          </CardScene>
        </motion.section>
        <motion.aside className="sl-side" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
          <Slot className="sl-bat" camera={{ position: [0, 0.2, 5.4], fov: 32 }} target={[0, 0.05, 0]} label={`Қуат ${energy}%`}>
            <Suspense fallback={null}><Battery level={energy / 100} /></Suspense>
          </Slot>
          <h2>{energy >= 100 ? 'Қуат толды!' : awake ? 'Сергек әрі қуанышты' : 'Қуат жиналып жатыр'}</h2>
          <div className="sl-prog">
            <div className="sl-track" role="progressbar" aria-valuenow={energy} aria-valuemin={0} aria-valuemax={100} aria-label="Қуат"><motion.i animate={{ width: `${Math.max(3, energy)}%` }} transition={{ type: 'spring', stiffness: 70, damping: 18 }} /></div>
            <b>{energy}%</b>
          </div>
          <i className="sl-hr" />
          <motion.button className="sl-wake" onClick={wake} disabled={awake} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><Power strokeWidth={2.3} />{awake ? 'Оянды' : 'Ояту'}</motion.button>
          <a href="#/pet" className="sl-back" onClick={() => uiSound('tap')}><ArrowLeft strokeWidth={2.4} />Бөлмеге қайту</a>
        </motion.aside>
      </div>
    </div>
  )
}

const CSS = `
.sl { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.sl-top { display: flex; align-items: center; gap: calc(18 * var(--u)); margin: calc(-6 * var(--u)) 0 0 calc(16 * var(--u)); }
.sl-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(50 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.sl-tag { height: calc(38 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-size: calc(23 * var(--u)); font-weight: 500; }
.sl-grid { display: grid; grid-template-columns: calc(801 * var(--u)) calc(445 * var(--u)); gap: calc(22 * var(--u)); margin-top: calc(34 * var(--u)); }
.sl-card { position: relative; height: calc(729 * var(--u)); border-radius: calc(38 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #7CB6D8, #9FCCE8 60%, #B8DAF0); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-36 * var(--u)) rgba(50, 127, 170,.55); }
.sl-side { height: calc(729 * var(--u)); border-radius: calc(38 * var(--u)); padding: calc(30 * var(--u)) calc(22 * var(--u)); display: flex; flex-direction: column; align-items: center;
  background: linear-gradient(180deg, rgba(255,255,255,.78), rgba(245, 251, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.4), inset 0 1px 0 #fff; }
.sl-bat { width: 100%; height: calc(200 * var(--u)); }
.sl-side h2 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(40 * var(--u)); line-height: 1.12; letter-spacing: -0.02em; color: #12242E; text-align: center; margin: calc(26 * var(--u)) calc(40 * var(--u)) 0; }
.sl-prog { display: flex; align-items: center; gap: calc(18 * var(--u)); width: calc(100% - 40 * var(--u)); margin-top: calc(34 * var(--u)); }
.sl-track { flex: 1; height: calc(24 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; }
.sl-track i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); }
.sl-prog b { font-size: calc(24 * var(--u)); font-weight: 500; color: #12242E; min-width: calc(56 * var(--u)); text-align: right; }
.sl-hr { width: 100%; height: 1.5px; background: #DFECF4; margin: calc(26 * var(--u)) 0; }
.sl-wake { width: 100%; height: calc(72 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); color: #fff; font-size: calc(29 * var(--u)); font-weight: 500;
  background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(28 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7), inset 0 1px 0 rgba(255,255,255,.35); }
.sl-wake:disabled { opacity: .7; } .sl-wake svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.sl-back { margin-top: calc(24 * var(--u)); width: 100%; height: calc(72 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); background: rgba(255,255,255,.9); border: 1.5px solid #DCECF6; font-size: calc(28 * var(--u)); font-weight: 600; color: #12242E; }
.sl-back svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #3FA8E3; }
@media (max-width: 1023px) {
  .sl { --u: 1px; }
  .sl-top { margin: 4px 0 0; gap: 10px; flex-wrap: wrap; } .sl-top h1 { font-size: 24px; } .sl-tag { height: 28px; font-size: 14px; padding: 0 12px; }
  .sl-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 14px; }
  .sl-card { height: 380px; border-radius: 26px; }
  .sl-side { height: auto; border-radius: 26px; padding: 16px; }
  .sl-bat { height: 120px; } .sl-side h2 { font-size: 22px; margin: 8px 0 0; } .sl-prog { margin-top: 14px; width: 100%; gap: 10px; } .sl-track { height: 12px; } .sl-prog b { font-size: 15px; min-width: 40px; }
  .sl-hr { margin: 14px 0; } .sl-wake, .sl-back { height: 50px; font-size: 17px; gap: 10px; } .sl-back { margin-top: 10px; } .sl-wake svg, .sl-back svg { width: 20px; height: 20px; }
}
`
