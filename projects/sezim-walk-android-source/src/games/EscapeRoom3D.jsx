// 54-блок: Қашу бөлмесі (12-eq-games-01) — 3D мәрмәр зал, неон сегізбұрышты құлыпталған есік,
// эмоция кристалдары тұғырларда, кілт терминалы бар робот; 5 жұмбақ, дұрыс жауапта есік ашылады.
import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, HelpCircle, Maximize2, Minimize2, Backpack, ChevronUp, ChevronDown, RotateCcw, Gamepad2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMOTIONS } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Sparkle } from '../three/library/Props'
import { memo, toy, neon, slab, heartGeom, glowTex, tube } from '../three/library/materials'
import { HangingPlant } from '../three/library/PetRoom3D'

const PUZZLES = [
  { q: 'Қай сезімге қолдау керек?', story: 'Досың бақылау жұмысынан төмен баға алып, жылап отыр.', o: ['joy', 'sadness', 'surprise'], c: 1, hint: 'Көз жасы мен төмен түскен иық — мұңның белгісі.' },
  { q: 'Бұл қай сезім?', story: 'Ертең емтихан. Жүрегің жиі соғып, ұйықтай алмай жатырсың.', o: ['anxiety', 'joy', 'calm'], c: 0, hint: 'Болашақ туралы уайым — мазасыздық.' },
  { q: 'Сенде қай сезім оянады?', story: 'Сыныптасың сені итеріп жіберіп, кешірім сұрамады.', o: ['calm', 'anger', 'joy'], c: 1, hint: 'Әділетсіздік көбіне ашу тудырады — оны атау маңызды.' },
  { q: 'Бұл қай сезім?', story: 'Әжең туған күніңе күтпеген жерден сыйлық әкелді!', o: ['fear', 'sadness', 'surprise'], c: 2, hint: 'Күтпеген жағымды жағдай — таңғалу.' },
  { q: 'Қазір қандай сезім?', story: 'Ұзақ жобаны аяқтадың, енді шай ішіп, тыныш отырсың.', o: ['calm', 'anger', 'fear'], c: 0, hint: 'Бәрі орнында, асығыс жоқ — тыныштық.' },
]

// ---------- 3D зал ----------
const marbleTex = () => memo('marble', () => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')
  g.fillStyle = '#E6F0F7'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${170 + i % 40},${150 + i % 50},210,${0.12 + (i % 5) * 0.03})`; g.lineWidth = 1 + (i % 3); g.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.4) * 120; y += (Math.random() - 0.5) * 120; g.lineTo(x, y) } g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t
})
const octShape = (r) => { const s = new THREE.Shape(); for (let i = 0; i <= 8; i++) { const a = Math.PI / 8 + (i / 8) * Math.PI * 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r) } return s }
function Door({ open }) {
  const L = useRef(), R = useRef(), ring = useRef(), k = useRef(0)
  useFrame(({ clock }, dt) => {
    k.current += ((open ? 1 : 0) - k.current) * Math.min(1, dt * 2.5)
    if (L.current) L.current.position.x = -0.62 - k.current * 1.3
    if (R.current) R.current.position.x = 0.62 + k.current * 1.3
    if (ring.current) ring.current.material.emissiveIntensity = 1.4 + Math.sin(clock.elapsedTime * 2) * 0.3 + k.current
  })
  const frame = memo('octFrame', () => { const s = octShape(2.2); s.holes.push(new THREE.Path(octShape(1.9).getPoints())); return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 }) })
  const neonRing = memo('octNeon', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(octShape(1.85).getPoints().map(p => new THREE.Vector3(p.x, p.y, 0)), true, 'catmullrom', 0), 64, 0.05, 8, true))
  const half = (sx) => memo('doorHalf' + sx, () => { const s = new THREE.Shape(); const pts = octShape(1.84).getPoints(); const keep = pts.filter(p => sx * p.x >= -0.001); s.moveTo(0, 1.84); keep.sort((a, b) => Math.atan2(b.y, sx * b.x) - Math.atan2(a.y, sx * a.x)).forEach(p => s.lineTo(p.x, p.y)); s.lineTo(0, -1.84); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); g.translate(-sx * 0.62, 0, 0); return g })
  return (
    <group position={[0, 2.4, -4.6]}>
      <mesh geometry={frame} material={toy('#D3E5F0', { roughness: 0.4 })} />
      <mesh ref={ring} geometry={neonRing} position-z={0.34}><meshStandardMaterial color="#C9F4FF" emissive="#5FD8FF" emissiveIntensity={1.6} toneMapped={false} /></mesh>
      <mesh position-z={-0.3}><circleGeometry args={[1.9, 8]} /><meshBasicMaterial color="#BFE9FF" toneMapped={false} /></mesh>
      <group ref={L} position-x={-0.62}><mesh geometry={half(-1)} position-z={0.05}><meshPhysicalMaterial color="#5E7FD0" roughness={0.15} clearcoat={1} transparent opacity={0.85} emissive="#3F6FD8" emissiveIntensity={0.2} /></mesh></group>
      <group ref={R} position-x={0.62}><mesh geometry={half(1)} position-z={0.05}><meshPhysicalMaterial color="#5E7FD0" roughness={0.15} clearcoat={1} transparent opacity={0.85} emissive="#3F6FD8" emissiveIntensity={0.2} /></mesh></group>
      {!open && <group position-z={0.25}><mesh geometry={slab(0.4, 0.34, 0.08, 0.06, 0.02)} position-y={-0.08}><meshStandardMaterial color="#E9FBFF" emissive="#8FE6FF" emissiveIntensity={1.2} toneMapped={false} /></mesh><mesh position-y={0.14}><torusGeometry args={[0.12, 0.03, 8, 20, Math.PI]} /><meshStandardMaterial color="#E9FBFF" emissive="#8FE6FF" emissiveIntensity={1.2} toneMapped={false} /></mesh></group>}
      <sprite position-z={0.4} scale={[6, 6, 1]}><spriteMaterial map={glowTex()} color="#7FDBFF" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
function Column({ x }) {
  return (
    <group position={[x, 0, -3.6]}>
      <mesh position-y={2.3} material={toy('#E2EDF5', { roughness: 0.4 })}><cylinderGeometry args={[0.38, 0.42, 4.6, 24]} /></mesh>
      {[0.25, 4.45].map(y => <mesh key={y} position-y={y} material={toy('#F2C14E', { roughness: 0.25, metalness: 0.6 })}><cylinderGeometry args={[0.5, 0.5, 0.18, 24]} /></mesh>)}
      <group position={[0, 2.6, 0.45]}>
        <mesh geometry={slab(0.55, 1.3, 0.04, 0.04, 0.01)} material={toy('#66BBF0', { roughness: 0.5 })} />
        <mesh position-z={0.04} geometry={heartGeom(0.08, 0.02)} scale={0.6} material={neon('#FFD6F2', 1.2)} />
      </group>
    </group>
  )
}
function Pedestal({ x, emo, active, onClick }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.position.y = 1.55 + Math.sin(clock.elapsedTime * 1.6 + x) * 0.06 })
  return (
    <group position={[x, 0, -0.6]} onClick={(e) => { e.stopPropagation(); onClick() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      <mesh position-y={0.45} material={toy('#E8F1F7', { roughness: 0.35 })}><cylinderGeometry args={[0.5, 0.56, 0.9, 32]} /></mesh>
      {[0.05, 0.9].map(y => <mesh key={y} position-y={y} material={toy('#F2C14E', { roughness: 0.25, metalness: 0.6 })}><cylinderGeometry args={[0.6, 0.6, 0.1, 32]} /></mesh>)}
      <group ref={g} position-y={1.55}><EmotionGem emotion={emo} spin={active} scale={active ? 1.0 : 0.85} /></group>
      {active && <mesh position-y={0.97} rotation-x={-Math.PI / 2}><torusGeometry args={[0.55, 0.03, 8, 48]} /><meshBasicMaterial color="#A2DCFF" toneMapped={false} /></mesh>}
    </group>
  )
}
function Terminal(p) {
  const tex = memo('keyScreen', () => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#1E3A8A'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#7FE6FF'; g.lineWidth = 8; g.beginPath(); g.arc(80, 80, 26, 0, Math.PI * 2); g.moveTo(106, 80); g.lineTo(200, 80); g.moveTo(170, 80); g.lineTo(170, 104); g.moveTo(190, 80); g.lineTo(190, 100); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })
  return (
    <group {...p}>
      <mesh position-y={0.4} geometry={slab(1.0, 0.8, 0.7, 0.1, 0.04)} material={toy('#E8F1F7', { roughness: 0.4 })} />
      <mesh position={[0, 0.88, 0.05]} rotation-x={-0.6} geometry={slab(1.0, 0.65, 0.1, 0.08, 0.03)} material={toy('#D3E5F0', { roughness: 0.4 })} />
      <mesh position={[0, 0.9, 0.12]} rotation-x={-0.6}><planeGeometry args={[0.82, 0.5]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  )
}
function Hall({ sel, setSel, opts, open, onPoke }) {
  return (
    <>
      <directionalLight position={[3, 8, 5]} intensity={0.9} color="#FFF4E2" />
      <pointLight position={[0, 3, -2]} intensity={6} distance={9} color="#9FE3FF" />
      <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[9, 64]} /><meshPhysicalMaterial map={marbleTex()} roughness={0.15} clearcoat={0.8} /></mesh>
      {[2.4, 3.6].map(r => <mesh key={r} rotation-x={-Math.PI / 2} position-y={0.01}><torusGeometry args={[r, 0.03, 6, 96]} /><meshStandardMaterial color="#F2C14E" metalness={0.6} roughness={0.3} /></mesh>)}
      <mesh position={[0, 0.02, 1.6]} rotation-x={-Math.PI / 2} geometry={memo('floorHeart', () => { const pts = []; for (let i = 0; i <= 64; i++) { const t = (i / 64) * Math.PI * 2; pts.push(new THREE.Vector3(16 * Math.sin(t) ** 3 / 16, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16, 0)) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.04, 6, true) })} scale={0.9}><meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.6} toneMapped={false} /></mesh>
      <mesh position={[0, 4, -5]}><planeGeometry args={[20, 9]} /><meshStandardMaterial color="#CFE3F0" roughness={0.9} /></mesh>
      {[-4.8, 4.8].map(x => <mesh key={x} position={[x, 3.6, -3.4]} rotation-y={x < 0 ? 0.6 : -0.6}><planeGeometry args={[4, 8]} /><meshStandardMaterial color="#C6DEEE" roughness={0.9} /></mesh>)}
      <Door open={open} />
      <Column x={-2.9} /><Column x={2.9} />
      {opts.map((e, i) => <Pedestal key={i + e} x={(i - 1) * 1.7} emo={e} active={sel === i} onClick={() => setSel(i)} />)}
      <group position={[-4.0, 0, 0.2]} rotation-y={0.55}><Robot pose="invite" face="joy" shadow={false} onPoke={onPoke} /></group>
      <Terminal position={[-2.9, 0, 1.4]} rotation-y={0.5} scale={0.85} />
      <HangingPlant position={[-4.2, 6.4, -2.6]} scale={2.6} /><HangingPlant position={[4.2, 6.4, -2.6]} scale={2.6} />
      {[[-1.6, 3.5, -2], [1.8, 4.2, -2.4], [0.4, 5.2, -3]].map((p, i) => <Sparkle key={i} position={p} scale={0.12} phase={i} />)}
    </>
  )
}

export default function EscapeRoom3D() {
  const { set, unlock, reward } = useApp()
  const [i, setI] = useState(0)
  const [sel, setSel] = useState(null)
  const [open, setOpen] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [hint, setHint] = useState(false)
  const [full, setFull] = useState(false)
  const [keys, setKeys] = useState(0)
  const [yaw, setYaw] = useState(0)
  const box = useRef(null)
  const done = i >= PUZZLES.length
  const P = PUZZLES[Math.min(i, PUZZLES.length - 1)]
  const answer = () => {
    if (sel === null) { speak('Алдымен бір кристалды таңда'); return }
    if (sel === P.c) {
      chime('win'); pop(0.5, 0.45); haptic(12); setOpen(true); setKeys(k => k + 1); setWrong(false)
      reward({ xp: 20, coins: 8, reason: `Қашу бөлмесі: ${i + 1}-есік` })
      speak('Дұрыс! Есік ашылды.')
      setTimeout(() => {
        setOpen(false); setSel(null); setHint(false)
        if (i + 1 >= PUZZLES.length) { fireworks(); unlock('escape'); set(x => ({ ...x, games: { ...x.games, escape: { done: true } } })) }
        setI(i + 1)
      }, 1800)
    } else { chime('bad'); haptic(30); setWrong(true); speak('Тағы ойланып көр. ' + P.hint) }
  }
  const toggleFull = async () => { try { if (!document.fullscreenElement) { await box.current.requestFullscreen(); setFull(true) } else { await document.exitFullscreen(); setFull(false) } } catch { setFull(f => !f) } }
  return (
    <div className="er">
      <style>{CSS}</style>
      <a href="#/games" className="er-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="er-top">
        <span className="er-ic"><Gamepad2 strokeWidth={1.8} /></span><h1>Қашу бөлмесі</h1>
        <span className="er-cnt">{Math.min(i + 1, PUZZLES.length)} / {PUZZLES.length}</span>
        <div className="er-steps">{PUZZLES.map((_, k) => <span key={k} className={k < i ? 'done' : k === i ? 'on' : ''}>{k > 0 && <i className={k <= i ? 'on' : ''} />}<b /></span>)}</div>
      </div>
      <motion.section ref={box} className={`er-stage ${full ? 'full' : ''}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <CardScene camera={{ position: [Math.sin(yaw) * 11.5, 3.6, Math.cos(yaw) * 11.5], fov: 40 }} target={[0, 2.1, -1]} lights={{ intensity: 0.8, env: 0.55 }} label="Мәрмәр зал, құлыпталған неон есік және эмоция кристалдары">
          <Hall sel={sel} setSel={(k) => { setSel(k); setWrong(false); uiSound('tap'); speak(EMOTIONS[P.o[k]].kk) }} opts={P.o} open={open || done} onPoke={() => speak(P.story)} />
        </CardScene>
        <svg className="er-mini" viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="48" fill="rgba(255,255,255,.55)" stroke="#fff" strokeWidth="2" /><path d="M24 30h22v14h18v-14h12v40H24Z" fill="none" stroke="#649BB8" strokeWidth="3" />{PUZZLES.map((_, k) => <circle key={k} cx={30 + k * 10} cy="60" r="3" fill={k < i ? '#22C55E' : k === i ? '#3BA8EB' : '#C3D7E3'} />)}<path d="M50 74 l-6 10 l6 -3 l6 3z" fill="#3BA8EB" transform={`rotate(${-yaw * 57} 50 80)`} /><circle cx="70" cy="36" r="5" fill="#3BA8EB" /></svg>
        <div className="er-tools"><button onClick={() => { setHint(h => !h); if (!hint) speak(P.hint) }} aria-label="Кеңес"><HelpCircle strokeWidth={2} /></button><button onClick={toggleFull} aria-label="Толық экран">{full ? <Minimize2 strokeWidth={2} /> : <Maximize2 strokeWidth={2} />}</button></div>
        <div className="er-pad" aria-label="Камераны бұру">
          <button className="u" onClick={() => setYaw(0)} aria-label="Ортаға"><ChevronUp strokeWidth={2.4} /></button>
          <button className="l" onClick={() => setYaw(y => Math.max(-0.6, y - 0.2))} aria-label="Солға"><ChevronLeft strokeWidth={2.4} /></button>
          <button className="r" onClick={() => setYaw(y => Math.min(0.6, y + 0.2))} aria-label="Оңға"><ChevronRight strokeWidth={2.4} /></button>
          <button className="d" onClick={() => setYaw(0)} aria-label="Ортаға"><ChevronDown strokeWidth={2.4} /></button><i />
        </div>
        <button className="er-bag" aria-label={`Кілттер: ${keys}`} onClick={() => speak(`Сенде ${keys} кілт бар`)}><Backpack strokeWidth={1.8} />{keys > 0 && <em>{keys}</em>}</button>
        <AnimatePresence mode="wait">
          {done ? (
            <motion.div key="done" className="er-q win" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
              <span className="er-gem">🌈</span><h2>Сен бөлмеден шықтың!</h2><p>Барлық 5 эмоциялық жұмбақ шешілді. +100 XP</p>
              <a href="#/games/victory?g=escape" className="er-go">Жеңіс!<ChevronRight strokeWidth={2.4} /></a>
              <button className="er-again" onClick={() => { setI(0); setKeys(0); setSel(null) }}><RotateCcw strokeWidth={2} />Қайта ойнау</button>
            </motion.div>
          ) : (
            <motion.div key={i} className={`er-q ${wrong ? 'shake' : ''}`} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <Slot className="er-lock" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label="Құлып кристалы"><EmotionGem emotion="calm" spin glow={false} scale={0.9} /></Slot>
              <p className="er-story">{P.story}</p>
              <h2>{P.q}</h2>
              <div className="er-opts" role="radiogroup" aria-label="Жауаптар">
                {P.o.map((e, k) => (
                  <button key={e} role="radio" aria-checked={sel === k} className={sel === k ? 'on' : ''} onClick={() => { setSel(k); setWrong(false); uiSound('tap') }}>
                    <i /><Slot className="er-og" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[e].kk}><EmotionGem emotion={e} spin={false} glow={false} scale={1.1} /></Slot><b>{EMOTIONS[e].kk}</b>
                  </button>
                ))}
              </div>
              <AnimatePresence>{hint && <motion.p className="er-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>💡 {P.hint}</motion.p>}</AnimatePresence>
              <motion.button className="er-go" onClick={answer} disabled={open} whileTap={{ scale: 0.97 }}>Жауап беру<ChevronRight strokeWidth={2.4} /></motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </div>
  )
}

const CSS = `
.er { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.er-back { display: flex; width: fit-content; align-items: center; gap: calc(12 * var(--u)); margin: calc(-30 * var(--u)) 0 0 calc(10 * var(--u)); font-size: calc(21 * var(--u)); color: #12242E; } .er-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #2F95CF; }
.er-top { display: flex; align-items: center; gap: calc(20 * var(--u)); margin: calc(14 * var(--u)) 0 0 calc(4 * var(--u)); }
.er-ic { width: calc(72 * var(--u)); height: calc(68 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: rgba(218, 241, 255,.92); color: #2F95CF; } .er-ic svg { width: calc(40 * var(--u)); height: calc(40 * var(--u)); }
.er-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); color: #12242E; margin: 0; }
.er-cnt { margin-left: auto; height: calc(48 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: rgba(255,255,255,.75); font-family: 'Onest', sans-serif; font-size: calc(26 * var(--u)); font-weight: 800; color: #12242E; }
.er-steps { margin-right: calc(330 * var(--u)); display: flex; align-items: center; height: calc(48 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.6); }
.er-steps span { display: flex; align-items: center; } .er-steps b { width: calc(22 * var(--u)); height: calc(22 * var(--u)); border-radius: 50%; background: #D2E6F2; } .er-steps span.on b, .er-steps span.done b { background: #3BA8EB; box-shadow: 0 0 0 4px rgba(59, 168, 235,.2); } .er-steps i { width: calc(40 * var(--u)); height: 3px; background: #D2E6F2; } .er-steps i.on { background: #3BA8EB; }
.er-stage { position: relative; height: calc(712 * var(--u)); margin-top: calc(18 * var(--u)); border-radius: calc(36 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #CFDCFF, #DEF3FF); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.45); }
.er-stage.full { position: fixed; inset: 0; z-index: 70; height: auto; border-radius: 0; margin: 0; }
.er-stage > *:not(:first-child) { position: absolute; z-index: 2; }
.er-mini { left: calc(26 * var(--u)); top: calc(26 * var(--u)); width: calc(132 * var(--u)); height: calc(132 * var(--u)); }
.er-tools { right: calc(22 * var(--u)); top: calc(26 * var(--u)); display: flex; gap: calc(14 * var(--u)); } .er-tools button { width: calc(54 * var(--u)); height: calc(54 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.55); border: 2px solid rgba(255,255,255,.9); color: #245670; backdrop-filter: blur(6px); } .er-tools svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.er-pad { left: calc(26 * var(--u)); bottom: calc(26 * var(--u)); width: calc(134 * var(--u)); height: calc(134 * var(--u)); border-radius: 50%; background: rgba(255,255,255,.5); border: 2px solid rgba(255,255,255,.9); backdrop-filter: blur(6px); }
.er-pad button { position: absolute; width: calc(40 * var(--u)); height: calc(40 * var(--u)); display: grid; place-items: center; color: #245670; } .er-pad svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); } .er-pad .u { left: 50%; top: 4%; transform: translateX(-50%); } .er-pad .d { left: 50%; bottom: 4%; transform: translateX(-50%); } .er-pad .l { left: 4%; top: 50%; transform: translateY(-50%); } .er-pad .r { right: 4%; top: 50%; transform: translateY(-50%); }
.er-pad i { position: absolute; left: 50%; top: 50%; width: calc(50 * var(--u)); height: calc(50 * var(--u)); transform: translate(-50%, -50%); border-radius: 50%; background: rgba(255,255,255,.85); box-shadow: 0 4px 10px rgba(60, 146, 190,.25); pointer-events: none; }
.er-bag { right: calc(22 * var(--u)); bottom: calc(22 * var(--u)); width: calc(70 * var(--u)); height: calc(70 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.55); border: 2px solid rgba(255,255,255,.9); color: #245670; } .er-bag svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); } .er-bag em { position: absolute; right: -2px; top: -2px; min-width: 22px; height: 22px; border-radius: 999px; display: grid; place-items: center; background: #FF5F8F; color: #fff; font-style: normal; font-size: 12px; font-weight: 800; }
.er-q { right: calc(18 * var(--u)); top: calc(96 * var(--u)); width: calc(352 * var(--u)); padding: calc(20 * var(--u)) calc(18 * var(--u)) calc(22 * var(--u)); border-radius: calc(32 * var(--u)); background: rgba(248, 252, 255,.86); border: 1.5px solid #fff; box-shadow: 0 20px 50px -24px rgba(40, 117, 160,.5); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); text-align: center; }
.er-q.shake { animation: erShake .4s; } @keyframes erShake { 25% { transform: translateX(-8px) } 50% { transform: translateX(8px) } 75% { transform: translateX(-5px) } }
.er-lock { width: calc(70 * var(--u)); height: calc(56 * var(--u)); margin: 0 auto; }
.er-story { font-size: calc(17 * var(--u)); color: #475B66; margin: calc(6 * var(--u)) 0 0; line-height: 1.35; }
.er-q h2 { font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; margin: calc(8 * var(--u)) 0 0; line-height: 1.2; }
.er-opts { display: grid; gap: calc(12 * var(--u)); margin-top: calc(18 * var(--u)); }
.er-opts button { position: relative; display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(76 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: calc(20 * var(--u)); background: rgba(255,255,255,.92); border: 2px solid transparent; box-shadow: 0 6px 16px -12px rgba(60, 146, 190,.5); }
.er-opts button.on { border-color: #5CBAF6; background: #E9F7FF; }
.er-opts i { width: calc(30 * var(--u)); height: calc(30 * var(--u)); flex: none; border-radius: 50%; border: 2.5px solid #C3D7E3; background: #fff; position: relative; } .er-opts button.on i { border-color: #3BA8EB; } .er-opts button.on i::after { content: ''; position: absolute; inset: 22%; border-radius: 50%; background: #3BA8EB; }
.er-og { width: calc(64 * var(--u)); height: calc(64 * var(--u)); flex: none; } .er-opts b { font-family: 'Onest', sans-serif; font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; }
.er-hint { font-size: calc(16 * var(--u)); color: #5A3A00; background: #FFF4D6; border-radius: 12px; padding: 8px 10px; margin: calc(10 * var(--u)) 0 0; }
.er-go { display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); width: 100%; height: calc(56 * var(--u)); margin-top: calc(18 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(25 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 12px 24px -12px rgba(47, 157, 224,.7); } .er-go svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); } .er-go:disabled { opacity: .7; }
.er-q.win .er-gem { font-size: calc(70 * var(--u)); } .er-q.win p { font-size: calc(18 * var(--u)); color: #475B66; } .er-again { display: inline-flex; align-items: center; gap: 6px; margin-top: 12px; font-size: 14px; color: #2F95CF; font-weight: 600; } .er-again svg { width: 16px; height: 16px; }
@media (max-width: 1023px) {
  .er { --u: 1px; } .er-back { margin: 4px 0 0; font-size: 14px; } .er-back svg { width: 18px; height: 18px; }
  .er-top { flex-wrap: wrap; gap: 8px; margin-top: 8px; } .er-ic { width: 44px; height: 42px; border-radius: 14px; } .er-ic svg { width: 24px; height: 24px; } .er-top h1 { font-size: 24px; } .er-cnt { height: 34px; font-size: 16px; padding: 0 12px; } .er-steps { height: 34px; padding: 0 10px; } .er-steps b { width: 14px; height: 14px; } .er-steps i { width: 18px; }
  .er-stage { height: auto; padding-top: 360px; border-radius: 24px; } .er-stage > div:first-child { height: 360px !important; bottom: auto !important; }
  .er-mini { width: 80px; height: 80px; left: 12px; top: 12px; } .er-tools { right: 12px; top: 12px; } .er-tools button { width: 40px; height: 40px; } .er-tools svg { width: 20px; height: 20px; }
  .er-pad { width: 96px; height: 96px; left: 12px; top: 250px; bottom: auto; } .er-pad button { width: 30px; height: 30px; } .er-pad svg { width: 18px; height: 18px; } .er-pad i { width: 34px; height: 34px; }
  .er-bag { right: 12px; top: 296px; bottom: auto; width: 50px; height: 50px; } .er-bag svg { width: 24px; height: 24px; }
  .er-q { position: relative !important; right: auto; top: auto; width: auto; margin: 10px; padding: 14px; border-radius: 22px; } .er-lock { width: 60px; height: 52px; } .er-story { font-size: 13px; } .er-q h2 { font-size: 20px; } .er-opts { gap: 8px; margin-top: 12px; } .er-opts button { height: 58px; gap: 10px; } .er-opts i { width: 22px; height: 22px; } .er-og { width: 48px; height: 48px; } .er-opts b { font-size: 17px; } .er-go { height: 48px; font-size: 17px; } .er-go svg { width: 20px; height: 20px; } .er-hint { font-size: 13px; }
}
`
