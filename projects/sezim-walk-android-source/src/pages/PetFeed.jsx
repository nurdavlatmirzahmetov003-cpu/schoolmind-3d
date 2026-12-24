// 21-блок: My Pet — Тамақтандыр (макет 03-my-pet-05-feed)
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { X, Check } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { FOOD } from '../data/catalog'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { useFrame } from '@react-three/fiber'
import { Slot, BackdropScene } from '../three/library/Stage'
import Overlay from '../components/Overlay'
import PetMenu from '../components/PetMenu'

const Room = lazy(() => import('../three/library/PlayRoom3D').then(m => ({ default: m.FeedScene })))
const FoodView = lazy(() => import('../three/library/PlayRoom3D').then(m => ({ default: m.Food })))
const SAY = { battery: 'Қуатым толды! Енді жүгіре аламын ⚡', cookie: 'Ммм, тәтті печенье! Рақмет!', baursak: 'Бауырсақ! Әжемнің бауырсағындай жұмсақ екен!' }
export const BowlIcon = (p) => (
  <svg viewBox="0 0 48 32" {...p}><path d="M3 13h42c0 9-8.5 16-21 16S3 22 3 13Z" fill="currentColor" /><path d="M3 13h42" stroke="#fff" strokeOpacity=".5" strokeWidth="2" /><ellipse cx="24" cy="12" rx="17" ry="4" fill="#fff" fillOpacity=".35" /><g fill="#fff"><ellipse cx="24" cy="22" rx="3.2" ry="2.6" /><circle cx="19.5" cy="18.5" r="1.4" /><circle cx="28.5" cy="18.5" r="1.4" /><circle cx="22" cy="16.6" r="1.3" /><circle cx="26" cy="16.6" r="1.3" /></g></svg>
)
const isMobile = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 1023px)').matches

export default function PetFeed() {
  const { s, set, reward } = useApp()
  const pet = s.pet
  const [sel, setSel] = useState('baursak')
  const [feed, setFeed] = useState(null)
  const [busy, setBusy] = useState(false)
  const [mobile, setMobile] = useState(isMobile)
  const timer = useRef()
  useEffect(() => { const m = matchMedia('(max-width: 1023px)'); const f = () => setMobile(m.matches); m.addEventListener('change', f); return () => { m.removeEventListener('change', f); clearTimeout(timer.current) } }, [])
  const hunger = Math.max(0, Math.min(100, 100 - pet.hunger))

  const give = () => {
    if (busy) return
    const f = FOOD.find(x => x.id === sel)
    if (pet.hunger >= 98) { chime('tap'); speak(`Рақмет, ${s.profile.name || 'досым'}! Мен тоқпын — кейінірек жейін.`); return }
    setBusy(true); setFeed({ id: f.id, key: uid() }); uiSound('pop'); haptic(10)
    timer.current = setTimeout(() => {
      set(x => ({ ...x, pet: { ...x.pet, hunger: Math.min(100, x.pet.hunger + f.hunger), joy: Math.min(100, x.pet.joy + (f.joy || 4)), lastCare: Date.now() } }))
      reward?.({ xp: 2, reason: 'Питомецті тамақтандырдың' })
      chime('ok'); speak(SAY[f.id]); setBusy(false)
    }, 1150)
  }

  return (
    <div className="fd">
      <style>{CSS}</style>
      <Overlay>
        <BackdropScene style={{ left: mobile ? 0 : 265 }} camera={mobile ? { position: [-2.1, 2.4, 9.8], fov: 40 } : { position: [0.55, 2.55, 10.2], fov: 34 }} target={mobile ? [-2.1, 0.15, 0.4] : [0.55, 1.5, 0]}>
          <Room feed={feed} hungry={hunger > 70} onPoke={() => speak('Мен ашпын ба, тоқпын ба — өзің қара!')} />
        </BackdropScene>
      </Overlay>

      <div className="fd-top">
        <motion.h1 className="fd-title" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>My Pet</motion.h1>
        <PetMenu />
      </div>

      <motion.section className="fd-panel" initial={{ opacity: 0, x: 30, scale: 0.98 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 28, delay: 0.1 }} aria-label="Тамақтандыру">
        <h2>Тамақтандыр</h2>
        <a href="#/pet" className="fd-x" aria-label="Жабу" onClick={() => uiSound('tap')}><X strokeWidth={2.4} /></a>
        <div className="fd-foods" role="radiogroup" aria-label="Тамақ">
          {FOOD.map((f, i) => (
            <motion.button key={f.id} role="radio" aria-checked={sel === f.id} className={`fd-food ${sel === f.id ? 'on' : ''}`} onClick={() => { setSel(f.id); uiSound('tap') }}
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 + i * 0.06 }} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}>
              {sel === f.id && <span className="fd-check"><Check strokeWidth={3} /></span>}
              <Slot className="fd-food3d" camera={{ position: [0, 0.75, 3.1], fov: 30 }} target={[0, 0, 0]} label={f.name}>
                <Suspense fallback={null}><Spin on={sel === f.id}><FoodView id={f.id} /></Spin></Suspense>
              </Slot>
              <span className="fd-name">{f.name}</span>
            </motion.button>
          ))}
        </div>
        <div className="fd-meter">
          <BowlIcon className="fd-bowl" />
          <b>Аштық</b>
          <div className="fd-bar" role="progressbar" aria-valuenow={hunger} aria-valuemin={0} aria-valuemax={100} aria-label="Аштық деңгейі"><motion.i animate={{ width: `${Math.max(4, hunger)}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} /></div>
        </div>
        <motion.button className="fd-give" onClick={give} disabled={busy} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
          <BowlIcon className="fd-give-ic" />Беру
        </motion.button>
      </motion.section>
    </div>
  )
}

// Карточкадағы тамақ баяу айналады, таңдалғанда сәл үлкейеді
function Spin({ on, children }) {
  const g = useRef()
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    g.current.rotation.y += dt * (on ? 0.9 : 0.35)
    const k = on ? 1.08 : 0.96; g.current.scale.lerp({ x: k, y: k, z: k }, 0.12)
    g.current.position.y = Math.sin(clock.elapsedTime * 1.6) * 0.05
  })
  return <group ref={g} rotation-x={0.15}>{children}</group>
}

const CSS = `
.fd { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; min-height: calc(100dvh - 140px); }
.fd-top { position: relative; z-index: 35; display: flex; align-items: center; gap: calc(38 * var(--u)); margin: calc(-14 * var(--u)) 0 0 calc(20 * var(--u)); }
.fd-title { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(52 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.fd-panel { position: absolute; z-index: 35; left: calc(548 * var(--u)); top: calc(133 * var(--u)); width: calc(682 * var(--u)); height: calc(570 * var(--u)); padding: calc(34 * var(--u)) calc(32 * var(--u)) 0;
  border-radius: calc(42 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(245, 251, 255,.72)); border: 1.5px solid rgba(255,255,255,.95);
  box-shadow: 0 calc(40 * var(--u)) calc(80 * var(--u)) calc(-36 * var(--u)) rgba(50, 127, 170,.45), inset 0 1px 0 #fff; backdrop-filter: blur(22px) saturate(1.2); -webkit-backdrop-filter: blur(22px) saturate(1.2); }
.fd-panel h2 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(50 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0 0 0 calc(12 * var(--u)); line-height: 1.2; }
.fd-x { position: absolute; right: calc(36 * var(--u)); top: calc(30 * var(--u)); width: calc(44 * var(--u)); height: calc(44 * var(--u)); display: grid; place-items: center; color: #12242E; border-radius: 50%; }
.fd-x:hover { background: rgba(100, 177, 220,.1); } .fd-x svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.fd-foods { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(14 * var(--u)); margin-top: calc(28 * var(--u)); }
.fd-food { position: relative; height: calc(212 * var(--u)); border-radius: calc(28 * var(--u)); display: flex; flex-direction: column; align-items: center; background: linear-gradient(180deg, rgba(255,255,255,.95), rgba(243, 250, 255,.85)); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 calc(14 * var(--u)) calc(30 * var(--u)) calc(-22 * var(--u)) rgba(60, 146, 190,.4); }
.fd-food.on { border: 3px solid #5CBAF6; box-shadow: 0 0 0 1px rgba(92, 186, 246,.3), 0 calc(18 * var(--u)) calc(34 * var(--u)) calc(-20 * var(--u)) rgba(70, 169, 230,.55); }
.fd-check { position: absolute; right: calc(12 * var(--u)); top: calc(12 * var(--u)); z-index: 36; width: calc(40 * var(--u)); height: calc(40 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 0 0 3px #fff; }
.fd-check svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.fd-food3d { width: 100%; height: calc(150 * var(--u)); margin-top: calc(8 * var(--u)); }
.fd-name { font-size: calc(24 * var(--u)); font-weight: 600; color: #12242E; }
.fd-meter { display: flex; align-items: center; height: calc(72 * var(--u)); margin-top: calc(30 * var(--u)); padding: 0 calc(24 * var(--u)) 0 calc(26 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); }
.fd-bowl { width: calc(56 * var(--u)); color: #4FB1EF; }
.fd-meter b { font-size: calc(27 * var(--u)); color: #12242E; margin: 0 calc(26 * var(--u)) 0 calc(12 * var(--u)); }
.fd-bar { flex: 1; height: calc(24 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; }
.fd-bar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); box-shadow: inset 0 1px 0 rgba(255,255,255,.4); }
.fd-give { margin-top: calc(26 * var(--u)); width: 100%; height: calc(72 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(20 * var(--u)); color: #fff; font-size: calc(36 * var(--u)); font-weight: 600;
  background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7), inset 0 1px 0 rgba(255,255,255,.35); }
.fd-give:disabled { opacity: .7; }
.fd-give-ic { width: calc(54 * var(--u)); color: rgba(255,255,255,.95); }
@media (max-width: 1023px) {
  .fd { --u: 0.56px; min-height: calc(100dvh - 120px); }
  .fd-top { margin: 4px 0 0; gap: 12px; } .fd-title { font-size: 28px; }
  .fd-panel { position: fixed; left: 12px; right: 12px; top: auto; bottom: calc(96px + env(safe-area-inset-bottom)); width: auto; height: auto; padding: 18px 16px 16px; border-radius: 28px; }
  .fd-panel h2 { font-size: 24px; margin: 0; } .fd-x { right: 14px; top: 12px; width: 36px; height: 36px; } .fd-x svg { width: 22px; height: 22px; }
  .fd-foods { gap: 8px; margin-top: 12px; } .fd-food { height: 118px; border-radius: 18px; } .fd-food3d { height: 82px; margin-top: 4px; } .fd-name { font-size: 13px; }
  .fd-check { width: 22px; height: 22px; right: 6px; top: 6px; } .fd-check svg { width: 13px; height: 13px; }
  .fd-meter { height: 46px; margin-top: 12px; padding: 0 14px; } .fd-bowl { width: 32px; } .fd-meter b { font-size: 15px; margin: 0 12px 0 8px; } .fd-bar { height: 12px; }
  .fd-give { height: 50px; margin-top: 12px; font-size: 19px; gap: 10px; } .fd-give-ic { width: 32px; }
}
`
