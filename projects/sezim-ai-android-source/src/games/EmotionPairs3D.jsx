// 67-блок: Эмоция жұптары (12-eq-games-14) — 4×4 толық 3D карталар: лаванда дөңес тақталар, бетінде бедерлі
// жүрек. Басқанда 3D-да аударылады: артында эмоция асыл тасы (бет-әлпетімен) немесе эмоция атауы. Жұп табылса —
// жасыл жиекпен жарқырайды. Айналада: жарқыраған дөңгелек алаң, тас арка, тасқа отырған Airi, сарқырамалы арал, кристалдар.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, Gamepad2, RefreshCw, Footprints } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { uiSound, chime, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Float, Sparkle } from '../three/library/Props'
import { TreeMini, WaterfallMini } from '../three/library/WorldMap3D'
import { Crystals } from '../three/library/Diary3D'
import { LevelGem } from '../three/library/Ach3D'
import { canvasTex } from '../three/library/PetRoom3D'
import { toy, glowTex, heartGeom, slab, crystal } from '../three/library/materials'

const GAP = 1.78, CW = 1.56
const deal = () => EMO_KEYS.flatMap(k => [{ id: k + '-g', k, gem: true }, { id: k + '-w', k, gem: false }]).sort(() => Math.random() - 0.5)
const wordTex = (k) => canvasTex('ep-word-' + k, 256, 256, (g, w, h) => {
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h)
  g.fillStyle = '#12242E'; g.textAlign = 'center'; g.textBaseline = 'middle'
  const t = EMOTIONS[k].kk; g.font = `700 ${t.length > 9 ? 30 : t.length > 7 ? 36 : 42}px "Noto Sans", system-ui, sans-serif`; g.fillText(t, w / 2, h / 2 + 10)
  g.strokeStyle = EMOTIONS[k].color; g.lineWidth = 7; g.lineCap = 'round'
  ;[[-30, 0.5], [0, 0], [30, -0.5]].forEach(([dx, a]) => { g.beginPath(); g.moveTo(w / 2 + dx + Math.sin(a) * 6, 70); g.lineTo(w / 2 + dx * 1.4 + Math.sin(a) * 14, 50); g.stroke() })
})

function Card({ c, idx, shown, matched, onFlip }) {
  const g = useRef(), st = useRef({ hover: 0 })
  const x = (idx % 4) * GAP - GAP * 1.5, y = (3 - Math.floor(idx / 4)) * GAP - GAP * 1.5
  const body = toy('#8BC9F0', { roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: new THREE.Color('#E9F6FF') })
  const emb = toy('#A6D7F6', { roughness: 0.3, clearcoat: 0.8 })
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: '#C8FFE6', emissive: '#3FE0A0', emissiveIntensity: 1.6, toneMapped: false }), [])
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    const a = 1 - Math.exp(-dt * 9), s = st.current
    g.current.rotation.y += ((shown ? Math.PI : 0) - g.current.rotation.y) * a
    g.current.position.z += ((shown ? 0.35 : s.hover * 0.18) - g.current.position.z) * a
    if (matched) frame.emissiveIntensity = 1.4 + Math.sin(clock.elapsedTime * 3 + idx) * 0.4
  })
  return (
    <group position={[x, y, 0]}>
      <group ref={g}
        onClick={(e) => { e.stopPropagation(); onFlip(c) }}
        onPointerOver={(e) => { e.stopPropagation(); st.current.hover = 1; document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { st.current.hover = 0; document.body.style.cursor = '' }}>
        <mesh geometry={slab(CW, CW, 0.32, 0.26, 0.08)} material={body} />
        {/* Алдыңғы бет: бедерлі жүрек */}
        <mesh position-z={0.23} geometry={heartGeom(0.05, 0.04)} scale={0.62} material={emb} />
        <mesh position-z={0.205} geometry={slab(CW - 0.22, CW - 0.22, 0.02, 0.2, 0.01)} material={toy('#9AD0F3', { roughness: 0.35 })} />
        {/* Артқы бет: мазмұн */}
        <group rotation-y={Math.PI} position-z={-0.275}>
          <mesh geometry={slab(CW - 0.12, CW - 0.12, 0.02, 0.22, 0.01)} material={toy('#FFFFFF', { roughness: 0.5 })} />
          {c.gem ? <group position-z={0.36} scale={1.25}><EmotionGem emotion={c.k} glow={false} spin={shown} /></group>
            : <mesh position-z={0.03}><planeGeometry args={[CW - 0.3, CW - 0.3]} /><meshBasicMaterial map={wordTex(c.k)} toneMapped={false} /></mesh>}
          {matched && [[0, (CW - 0.06) / 2, CW - 0.1, 0.06], [0, -(CW - 0.06) / 2, CW - 0.1, 0.06], [(CW - 0.06) / 2, 0, 0.06, CW - 0.1], [-(CW - 0.06) / 2, 0, 0.06, CW - 0.1]].map(([fx, fy, w, h], k) => <mesh key={k} position={[fx, fy, 0.04]} material={frame}><boxGeometry args={[w, h, 0.05]} /></mesh>)}
        </group>
      </group>
    </group>
  )
}
function Fit({ aspectRef }) {
  const { camera, size } = useThree()
  useFrame(() => {
    const aspect = size.width / size.height, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const needW = (aspect > 1.2 ? 7.4 : 4.3) / (t * aspect), needH = (aspect > 1.2 ? 5.5 : 4.4) / t
    const d = Math.max(needW, needH), tgt = 0.4
    camera.position.set(aspect > 1.2 ? tgt * 0.4 : tgt, 1.0 + d * 0.08, d); camera.lookAt(tgt, 0.9, 0)
    aspectRef.current = aspect
  })
  return null
}
function Arena({ cards, open, matched, onFlip, win }) {
  const ring = useRef(), aspectRef = useRef(1.6)
  useFrame(({ clock }) => { if (ring.current) ring.current.material.emissiveIntensity = (win ? 3 : 1.8) + Math.sin(clock.elapsedTime * 2) * 0.4 })
  return (
    <>
      <Fit aspectRef={aspectRef} />
      <directionalLight position={[-4, 8, 8]} intensity={1.1} color="#FFF4E6" />
      <mesh position={[0, 4, -16]}><planeGeometry args={[90, 40]} /><meshBasicMaterial color="#C3D8FF" toneMapped={false} /></mesh>
      {/* Алаң */}
      <group position={[0.4, -2.55, 0]}>
        <mesh position-y={-0.3} material={toy('#C8D9E4', { roughness: 0.6 })}><cylinderGeometry args={[8.5, 8.8, 0.6, 72]} /></mesh>
        <mesh ref={ring} position-y={0.03} rotation-x={-Math.PI / 2}><torusGeometry args={[6.8, 0.06, 8, 160]} /><meshStandardMaterial color="#DDF2FF" emissive="#7FC8FF" emissiveIntensity={1.8} toneMapped={false} /></mesh>
        <mesh position-y={0.02} rotation-x={-Math.PI / 2}><circleGeometry args={[6.6, 64]} /><meshBasicMaterial map={glowTex()} color="#DCF1FF" transparent opacity={0.5} depthWrite={false} /></mesh>
      </group>
      {/* Карталар */}
      <group position={[0.4, 1.25, 0]}>{cards.map((c, i) => <Card key={c.id} c={c} idx={i} shown={open.includes(c.id) || matched.includes(c.k)} matched={matched.includes(c.k)} onFlip={onFlip} />)}</group>
      {/* Сол: тас арка мен тасқа отырған Airi */}
      <group position={[-8.6, -2.6, -5]}>
        {[-1.6, 1.6].map(x => <mesh key={x} position={[x, 3, 0]} geometry={slab(1.0, 6, 1.0, 0.1, 0.04)} material={toy('#D2DFE8', { roughness: 0.8 })} />)}
        <mesh position-y={6}><torusGeometry args={[1.6, 0.5, 10, 32, Math.PI]} /><meshStandardMaterial color="#D2DFE8" roughness={0.8} /></mesh>
      </group>
      <group position={[-6.6, -2.6, 1.6]}>
        <mesh position-y={0.5} geometry={slab(2.8, 1.0, 2.0, 0.3, 0.1)} material={crystal('#CCE5F6', '#ffffff', { emissiveIntensity: 0.1, flatShading: true })} />
        <group position={[0, 1.05, 0.1]} rotation-y={0.5}><Robot pose={win ? 'sitCheer' : 'sitWave'} face="joy" shadow={false} scale={1.25} /></group>
      </group>
      {/* Оң: сарқырамалы арал, ағаш, кристалдар */}
      <Float amp={0.12} speed={0.5} position={[9.2, 5.0, -6]}>
        <mesh position-y={-0.8} material={toy('#A9C2D2', { roughness: 0.85, flatShading: true })}><cylinderGeometry args={[2.4, 0.8, 2.2, 10]} /></mesh>
        <mesh position-y={0.32} material={toy('#9FD18F', { roughness: 0.85 })}><cylinderGeometry args={[2.42, 2.4, 0.2, 10]} /></mesh>
        <TreeMini position={[0.4, 0.4, -0.4]} scale={1.3} />
        <WaterfallMini position={[-1.2, -1.2, 1.6]} scale={[1.6, 1.6, 1]} />
      </Float>
      <Crystals position={[8.4, -1.6, 2.2]} scale={1.7} />
      <Sparkle position={[3.8, 4.6, 1]} scale={0.12} /><Sparkle position={[-3.4, 4.2, 1]} scale={0.1} phase={2} color="#FFE08A" />
    </>
  )
}

export default function EmotionPairs3D() {
  const { reward } = useApp()
  const [cards, setCards] = useState(deal)
  const [open, setOpen] = useState([])
  const [matched, setMatched] = useState([])
  const [moves, setMoves] = useState(0)
  const [say, setSay] = useState('Карталарды ашып, бірдей эмоцияларды жұптастырайық!')
  const lock = useRef(false)
  const win = matched.length === EMO_KEYS.length

  const flip = (c) => {
    if (lock.current || open.includes(c.id) || matched.includes(c.k)) return
    uiSound('tap')
    const o = [...open, c.id]; setOpen(o)
    if (o.length === 2) {
      lock.current = true; setMoves(m => m + 1)
      const [a, b] = o.map(id => cards.find(x => x.id === id))
      if (a.k === b.k) {
        chime('ok')
        setTimeout(() => {
          setMatched(m => {
            const n = [...m, a.k]
            if (n.length === EMO_KEYS.length) { fireworks(); chime('win'); reward({ xp: 40, coins: 15, reason: 'Эмоция жұптары' }); setSay(`Керемет! Барлық ${EMO_KEYS.length} жұпты таптың!`) }
            else setSay(`«${EMOTIONS[a.k].kk}» — дұрыс! Бұл сезімді соңғы рет қашан сезіндің?`)
            return n
          })
          setOpen([]); lock.current = false
        }, 500)
      } else { setTimeout(() => { setOpen([]); lock.current = false }, 900); setSay('Жұп емес. Асыл тастың бет-әлпетіне мұқият қара!') }
    }
  }
  const restart = () => { setCards(deal()); setOpen([]); setMatched([]); setMoves(0); lock.current = false; setSay('Жаңа ойын! Карталарды ашып, жұптарын тап.'); uiSound('tap') }

  return (
    <div className="ep">
      <style>{CSS}</style>
      <a href="#/games" className="ep-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="ep-head"><span className="ep-ico"><Gamepad2 strokeWidth={2} /></span><h1>Эмоция жұптары</h1></div>
      <section className="ep-panel">
        <CardScene camera={{ position: [0, 1.6, 14], fov: 36 }} target={[0.4, 1.25, 0]} lights={{ intensity: 0.95, env: 0.6 }} label="Эмоция жұптары: 16 карта, тасқа отырған Airi">
          <Arena cards={cards} open={open} matched={matched} onFlip={flip} win={win} />
        </CardScene>
        <motion.div key={say} className="ep-say" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}><b>Airi:</b> {say}</motion.div>
        <aside className="ep-stats">
          <div className="ep-st"><Slot className="ep-gem" camera={{ position: [0, 0, 3.3], fov: 30 }} target={[0, 0, 0]}><LevelGem /></Slot><div><small>Жұптар</small><b>{matched.length} / {EMO_KEYS.length}</b></div></div>
          <div className="ep-st"><span className="ep-feet"><Footprints strokeWidth={2.2} /></span><div><small>Жүріс</small><b>{moves}</b></div></div>
          <button className="ep-re" onClick={restart}><RefreshCw strokeWidth={2.4} />Қайта бастау</button>
        </aside>
        <AnimatePresence>{win && <motion.div className="ep-win" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>{moves} жүрісте бітірдің! <button onClick={() => (location.hash = '#/games/victory?g=memory')}>Нәтиже</button></motion.div>}</AnimatePresence>
      </section>
    </div>
  )
}

const CSS = `
.ep { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ep-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(10 * var(--u)); height: calc(42 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(14 * var(--u)); margin: calc(-86 * var(--u)) 0 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(202, 235, 255,.6); font-size: calc(19 * var(--u)); color: #2282B8; font-weight: 500; } .ep-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ep-head { display: flex; align-items: center; gap: calc(26 * var(--u)); margin: calc(34 * var(--u)) 0 0 calc(18 * var(--u)); }
.ep-ico { width: calc(74 * var(--u)); height: calc(74 * var(--u)); border-radius: calc(22 * var(--u)); display: grid; place-items: center; color: #45A6E0; background: linear-gradient(180deg, #EEF8FF, #D0EDFF); box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(60, 162, 220,.5), inset 0 2px 0 #fff; } .ep-ico svg { width: calc(42 * var(--u)); height: calc(42 * var(--u)); }
.ep-head h1 { margin: 0; font-family: var(--ff-display); font-weight: 800; font-size: calc(50 * var(--u)); color: #12242E; }
.ep-panel { position: relative; margin-top: calc(22 * var(--u)); height: calc(782 * var(--u)); border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #B9CEFF, #DAECF8); border: 3px solid rgba(255,255,255,.9); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 146, 190,.5); }
.ep-say { position: absolute; z-index: 2; left: calc(34 * var(--u)); top: calc(180 * var(--u)); width: calc(278 * var(--u)); padding: calc(16 * var(--u)) calc(22 * var(--u)); border-radius: calc(26 * var(--u)) calc(26 * var(--u)) calc(26 * var(--u)) calc(6 * var(--u)); background: rgba(255,255,255,.85); backdrop-filter: blur(10px); font-size: calc(21 * var(--u)); line-height: 1.3; color: #12242E; box-shadow: 0 14px 30px -18px rgba(50, 141, 190,.6); }
.ep-say b { display: block; color: #3EADF0; font-size: calc(24 * var(--u)); }
.ep-say::after { content: ''; position: absolute; left: calc(40 * var(--u)); bottom: calc(-18 * var(--u)); border: calc(10 * var(--u)) solid transparent; border-top: calc(18 * var(--u)) solid rgba(255,255,255,.85); border-left-width: calc(4 * var(--u)); }
.ep-stats { position: absolute; z-index: 2; right: calc(18 * var(--u)); top: calc(196 * var(--u)); width: calc(250 * var(--u)); display: flex; flex-direction: column; gap: calc(22 * var(--u)); }
.ep-st { display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(96 * var(--u)); padding: 0 calc(20 * var(--u)) 0 calc(12 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.8); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(10px); box-shadow: 0 12px 28px -18px rgba(50, 141, 190,.6); }
.ep-gem { width: calc(76 * var(--u)); height: calc(76 * var(--u)); flex: none; } .ep-st small { display: block; font-size: calc(19 * var(--u)); color: #273B46; } .ep-st b { font-family: var(--ff-display); font-size: calc(36 * var(--u)); font-weight: 800; color: #12242E; line-height: 1.1; }
.ep-feet { width: calc(76 * var(--u)); height: calc(76 * var(--u)); flex: none; display: grid; place-items: center; color: #57B7F0; } .ep-feet svg { width: 62%; height: 62%; }
.ep-re { display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); height: calc(62 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(22 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); white-space: nowrap; } .ep-re svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.ep-win { position: absolute; z-index: 3; left: 50%; bottom: calc(26 * var(--u)); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: calc(12 * var(--u)) calc(14 * var(--u)) calc(12 * var(--u)) calc(22 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.92); font-weight: 700; font-size: calc(19 * var(--u)); color: #12242E; box-shadow: 0 14px 30px -16px rgba(50, 141, 190,.6); white-space: nowrap; }
.ep-win button { height: calc(40 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; color: #fff; background: #2FCB98; font-weight: 700; }
@media (max-width: 1023px) {
  .ep { --u: 1px; } .ep-back { margin: 4px 0 0; height: 34px; font-size: 14px; } .ep-head { margin: 10px 0 0; gap: 10px; } .ep-ico { width: 42px; height: 42px; border-radius: 12px; } .ep-ico svg { width: 24px; height: 24px; } .ep-head h1 { font-size: 24px; }
  .ep-panel { height: auto; display: flex; flex-direction: column; gap: 10px; padding: 440px 10px 12px; border-radius: 24px; } .ep-panel > div:first-child { bottom: auto !important; height: 430px; }
  .ep-say { position: relative; left: auto; top: auto; width: auto; font-size: 14px; padding: 10px 14px; border-radius: 18px; } .ep-say b { font-size: 15px; display: inline; } .ep-say::after { display: none; }
  .ep-stats { position: relative; right: auto; top: auto; width: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .ep-st { height: 64px; border-radius: 20px; padding: 0 10px 0 4px; } .ep-gem, .ep-feet { width: 50px; height: 50px; } .ep-st small { font-size: 13px; } .ep-st b { font-size: 22px; } .ep-re { grid-column: span 2; height: 48px; font-size: 16px; }
  .ep-win { position: relative; left: auto; bottom: auto; transform: none; justify-content: center; font-size: 14px; white-space: normal; }
}
`
