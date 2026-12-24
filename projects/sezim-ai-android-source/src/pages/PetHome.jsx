// 17-блок: My Pet бөлмесі (макет 03-my-pet-01-room)
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Zap, Smile, Utensils } from 'lucide-react'
import { useApp } from '../lib/store'
import { levelFromXp, xpForLevel } from '../lib/emotions'
import { speak, onSpeaking } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import PetRoom3D from '../three/library/PetRoom3D'
import { StarBadge, Gamepad, Float, Marks } from '../three/library/Props'
import { memo, toy } from '../three/library/materials'
import * as THREE from 'three'

// ---- Әрекет иконкалары (3D) ----
function FoodBowl() {
  const kib = toy('#E8A64F', { roughness: 0.6 })
  const pts = Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = 0.08 + (i % 5) * 0.07; return [Math.cos(a) * r, 0.12 + (i % 3) * 0.04 - r * 0.15, Math.sin(a) * r * 0.8] })
  return (
    <Float amp={0.04} rot={0.2}><group rotation-x={0.55} scale={1.2} position-y={-0.05}>
      <mesh scale={[1, 0.55, 1]} material={toy('#7BC3F0', { roughness: 0.3 })}><cylinderGeometry args={[0.55, 0.42, 0.5, 40, 1, true]} /></mesh>
      <mesh position-y={0.13} rotation-x={Math.PI / 2} material={toy('#9CDAFF', { roughness: 0.3 })}><torusGeometry args={[0.55, 0.05, 12, 48]} /></mesh>
      <mesh position-y={0.05} rotation-x={-Math.PI / 2} material={toy('#4FA5D8')}><circleGeometry args={[0.5, 40]} /></mesh>
      {pts.map((p, i) => <mesh key={i} position={p} rotation={[i, i * 2, 0]} scale={[1, 0.7, 1]} material={kib}><sphereGeometry args={[0.07, 10, 8]} /></mesh>)}
      <group position={[0, -0.06, 0.48]} scale={0.12}>{[[0, 0, 1.1], [-0.9, 0.9, 0.5], [0.9, 0.9, 0.5], [-0.35, 1.45, 0.45], [0.35, 1.45, 0.45]].map(([x, y, r], i) => <mesh key={i} position={[x, y - 0.6, 0]} material={toy('#FFFFFF')}><circleGeometry args={[r * 0.55, 20]} /></mesh>)}</group>
    </group></Float>
  )
}
function SleepMoon() {
  const moonGeo = memo('moonShape', () => {
    const s = new THREE.Shape(); s.absarc(0, 0, 0.45, 0, Math.PI * 2, false)
    const h = new THREE.Path(); h.absarc(0.27, 0.17, 0.34, 0, Math.PI * 2, true); s.holes.push(h)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 6, curveSegments: 40 }); g.center(); return g
  })
  return (
    <Float amp={0.05} rot={0.15}>
      <mesh position={[0, 0.12, 0]} rotation-z={0.4} geometry={moonGeo} material={toy('#A2DCFF', { roughness: 0.3, emissive: '#6BC7FF', emissiveIntensity: 0.15 })} />
      {[[-0.35, -0.32, 0.25], [0, -0.38, 0.3], [0.38, -0.3, 0.22], [0.2, -0.22, 0.2]].map(([x, y, r], i) => <mesh key={i} position={[x, y, 0.05]} material={toy('#FFFFFF', { roughness: 0.6, clearcoat: 0 })}><sphereGeometry args={[r, 20, 16]} /></mesh>)}
      {[[0.32, 0.38, 0.11], [0.48, 0.55, 0.09], [0.62, 0.7, 0.07]].map(([x, y, s], i) => <ZLetter key={i} position={[x, y, 0.1]} s={s} />)}
    </Float>
  )
}
function ZLetter({ position, s }) {
  const m = toy('#68BDF2')
  return <group position={position}>{[[0, s * 0.9, 0], [0, -s * 0.9, 0]].map(([x, y], i) => <mesh key={i} position={[x, y, 0]} material={m}><boxGeometry args={[s * 1.6, s * 0.32, s * 0.3]} /></mesh>)}<mesh rotation-z={0.85} material={m}><boxGeometry args={[s * 0.32, s * 2.1, s * 0.3]} /></mesh></group>
}
function ShopBag() {
  return (
    <Float amp={0.04} rot={0.2}>
      <mesh position-y={-0.08} geometry={memo('bag', () => { const g = new THREE.BoxGeometry(0.82, 0.8, 0.42, 4, 4, 4); return g })} material={toy('#8BD3FF', { roughness: 0.35 })} />
      <mesh position={[0, 0.38, 0]} material={toy('#E8C28A', { roughness: 0.3, metalness: 0.4 })}><torusGeometry args={[0.22, 0.03, 10, 30, Math.PI]} /></mesh>
      <group position={[0, -0.1, 0.22]} scale={0.14}>{[[0, -0.2, 1.1], [-0.95, 0.75, 0.5], [0.95, 0.75, 0.5], [-0.38, 1.35, 0.45], [0.38, 1.35, 0.45]].map(([x, y, r], i) => <mesh key={i} position={[x, y, 0]} material={toy('#FFFFFF')}><circleGeometry args={[r * 0.55, 20]} /></mesh>)}</group>
    </Float>
  )
}

const ACTIONS = [
  { id: 'feed', t: 'Тамақтандыр', Icon: FoodBowl, cam: 2.6 },
  { id: 'play', t: 'Ойна', Icon: () => <Float rot={0.2}><Gamepad scale={0.6} /></Float>, cam: 2.6 },
  { id: 'sleep', t: 'Ұйықтат', Icon: SleepMoon, cam: 2.6 },
  { id: 'shop', t: 'Pet Shop', Icon: ShopBag, cam: 2.5 },
]

export default function PetHome() {
  const { s } = useApp()
  const pet = s.pet
  const lvl = levelFromXp(s.xp)
  const cur = s.xp - xpForLevel(lvl), need = xpForLevel(lvl + 1) - xpForLevel(lvl)
  const [talking, setTalking] = useState(false)
  const [jump, setJump] = useState(0)
  const greeted = useRef(false)
  useEffect(() => onSpeaking(setTalking), [])
  const hungry = 100 - (pet.hunger ?? 70)
  const face = pet.energy < 20 ? 'sleepy' : hungry > 75 ? 'sad' : pet.joy > 70 ? 'happy' : 'pill'
  const poke = () => { setJump(j => j + 1); chime('tap'); haptic(10); speak(hungry > 60 ? 'Қарным ашты… Тамақтандырасың ба?' : pet.energy < 30 ? 'Сәл шаршадым, ұйықтап алайықшы.' : `Сәлем! Мен ${pet.name}пын. Бірге ойнайық!`) }
  useEffect(() => { if (greeted.current) return; greeted.current = true }, [])
  const stats = [
    { t: 'Қуат', v: pet.energy ?? 80, icon: Zap, c: ['#6CC9FF', '#4EB5F0'], tile: '#E9F7FF', ic: '#5CBAF0' },
    { t: 'Қуаныш', v: pet.joy ?? 70, icon: Smile, c: ['#3FD7F0', '#22B8E0'], tile: '#DDF6FC', ic: '#1FB8D8' },
    { t: 'Аштық', v: hungry, icon: Utensils, c: ['#FFC23A', '#F5A524'], tile: '#FFF1D6', ic: '#F5A524' },
  ]
  const go = (id) => { uiSound('pop'); haptic(8); location.hash = '/pet/' + id }
  const enter = (i) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 + i * 0.07, duration: 0.6, ease: [0.16, 1, 0.3, 1] } })

  return (
    <div className="ph">
      <style>{CSS}</style>
      <motion.h1 className="ph-title" {...enter(0)}>Питомецім<span className="ph-pill">{pet.name}</span></motion.h1>
      <div className="ph-row">
        <motion.section className="ph-room" {...enter(1)}>
          <Slot className="ph-3d" lights={{ intensity: 0.72, env: 0.45 }} camera={{ position: [0.2, 2.55, 7.6], fov: 36 }} target={[0.2, 1.45, -0.4]} label={`${pet.name} бөлмесі`}>
            <PetRoom3D face={face} talking={talking} jumpKey={jump} onPoke={poke} />
          </Slot>
        </motion.section>
        <motion.section className="ph-stats" {...enter(2)}>
          <a href="#/pet/evo" className="ph-lvl" onClick={() => uiSound('tap')}>
            <Slot className="ph-badge" camera={{ position: [0, 0, 2.4], fov: 30 }} target={[0, 0, 0]}><StarBadge /></Slot>
            <span className="ph-lvl-r"><b>{lvl}-деңгей</b><span className="ph-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(100, (cur / need) * 100)}%` }} transition={{ duration: 1.2, delay: 0.3 }} style={{ background: 'linear-gradient(90deg,#6CC9FF,#4EB5F0)' }} /></span></span>
          </a>
          {stats.map((st, i) => (
            <motion.div key={st.t} className="ph-stat" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.07 }}>
              <span className="ph-ic" style={{ background: st.tile, color: st.ic }}><st.icon strokeWidth={2} /></span>
              <span className="ph-stat-r">
                <span className="ph-stat-h"><b>{st.t}</b><small>{Math.round(st.v)} / 100</small></span>
                <span className="ph-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${st.v}%` }} transition={{ duration: 1.1, delay: 0.35 + i * 0.08 }} style={{ background: `linear-gradient(90deg,${st.c[0]},${st.c[1]})` }} /></span>
              </span>
            </motion.div>
          ))}
        </motion.section>
      </div>
      <div className="ph-acts">
        {ACTIONS.map((a, i) => (
          <motion.button key={a.id} className="ph-act" onClick={() => go(a.id)} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.07, duration: 0.5 }} whileHover={{ y: -6 }} whileTap={{ scale: 0.97 }}>
            <Slot className="ph-act-3d" camera={{ position: [0, 0, a.cam], fov: 30 }} target={[0, 0, 0]}><a.Icon /></Slot>
            <span>{a.t}</span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}

const CSS = `
.ph { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ph-title { font-family: var(--ff-display); font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: calc(-6 * var(--u)) 0 0 calc(15 * var(--u)); line-height: 1.1; display: flex; align-items: center; }
.ph-pill { margin-left: calc(22 * var(--u)); font-family: var(--ff-text); font-size: calc(28 * var(--u)); font-weight: 600; color: #3FA8E3; background: #DBF2FF; padding: calc(2 * var(--u)) calc(22 * var(--u)); border-radius: 999px; letter-spacing: 0; }
.ph-row { display: grid; grid-template-columns: calc(902 * var(--u)) 1fr; gap: calc(18 * var(--u)); margin-top: calc(26 * var(--u)); }
.ph-room { position: relative; height: calc(590 * var(--u)); border-radius: calc(36 * var(--u)); overflow: hidden; border: calc(3 * var(--u)) solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.4); background: linear-gradient(180deg, #E6F2FA, #F4ECEA); }
.ph-3d { position: absolute; inset: 0; }
.ph-stats { border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(248, 252, 255,.6)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; padding: calc(26 * var(--u)) calc(12 * var(--u)) calc(20 * var(--u)); display: flex; flex-direction: column; gap: calc(16 * var(--u)); }
.ph-lvl { display: flex; align-items: center; gap: calc(14 * var(--u)); padding: 0 calc(14 * var(--u)) calc(20 * var(--u)); }
.ph-badge { width: calc(110 * var(--u)); height: calc(110 * var(--u)); flex-shrink: 0; }
.ph-lvl-r { flex: 1; } .ph-lvl-r b { display: block; font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.015em; margin-bottom: calc(12 * var(--u)); }
.ph-bar { display: block; height: calc(17 * var(--u)); border-radius: 999px; background: #E5F3FB; overflow: hidden; } .ph-bar i { display: block; height: 100%; border-radius: 999px; }
.ph-stat { display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(98 * var(--u)); padding: 0 calc(20 * var(--u)) 0 calc(14 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.85); border: 1.5px solid #fff; box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-18 * var(--u)) rgba(60, 146, 190,.45); }
.ph-ic { width: calc(62 * var(--u)); height: calc(62 * var(--u)); border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; } .ph-ic svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.ph-stat-r { flex: 1; } .ph-stat-h { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: calc(10 * var(--u)); }
.ph-stat-h b { font-size: calc(24 * var(--u)); font-weight: 700; color: #12242E; } .ph-stat-h small { font-size: calc(17 * var(--u)); color: #3A505C; }
.ph-acts { display: grid; grid-template-columns: calc(348 * var(--u)) calc(260 * var(--u)) calc(307 * var(--u)) 1fr; gap: calc(17 * var(--u)); margin-top: calc(20 * var(--u)); }
.ph-act { display: flex; align-items: center; justify-content: center; gap: calc(8 * var(--u)); height: calc(131 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.85), rgba(248, 252, 255,.65)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(18 * var(--u)) calc(44 * var(--u)) calc(-28 * var(--u)) rgba(60, 146, 190,.4), inset 0 1px 0 #fff; padding: 0 calc(16 * var(--u)); }
.ph-act-3d { width: calc(130 * var(--u)); height: calc(120 * var(--u)); flex-shrink: 0; }
.ph-act > span:last-child { font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.015em; white-space: nowrap; }
@media (max-width: 1023px) {
  .ph { --u: 1px; }
  .ph-title { font-size: 32px; margin: 4px 0 0 2px; } .ph-pill { font-size: 16px; padding: 2px 12px; margin-left: 10px; }
  .ph-row { grid-template-columns: 1fr; gap: 12px; margin-top: 14px; }
  .ph-room { height: 330px; border-radius: 26px; }
  .ph-stats { padding: 12px; gap: 8px; border-radius: 26px; } .ph-lvl { padding: 0 6px 6px; } .ph-badge { width: 70px; height: 70px; } .ph-lvl-r b { font-size: 22px; margin-bottom: 8px; } .ph-bar { height: 12px; }
  .ph-stat { height: 70px; gap: 10px; padding: 0 12px 0 10px; border-radius: 20px; } .ph-ic { width: 44px; height: 44px; } .ph-ic svg { width: 22px; height: 22px; } .ph-stat-h b { font-size: 16px; } .ph-stat-h small { font-size: 13px; }
  .ph-acts { grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
  .ph-act { height: 96px; border-radius: 22px; padding: 0 8px; gap: 2px; } .ph-act-3d { width: 70px; height: 70px; } .ph-act > span:last-child { font-size: 15.5px; }
}
`
