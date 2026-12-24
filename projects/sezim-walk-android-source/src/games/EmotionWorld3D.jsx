// 55-блок: Эмоциялар әлемі (12-eq-games-02) — робот жүрек белгілі тас жолмен жүріп, 8 эмоция кристалын жинайды.
// Әр кристалда эмпатия сұрағы бар. Күлгін ағаш, сарқырама, ұшып жүрген аралдар, жүрек-арка — бәрі 3D.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronUp, ChevronDown, ChevronRight, Pause, Play, Gamepad2, RotateCcw } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMOTIONS } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Island, Cloud, Sparkle } from '../three/library/Props'
import { memo, toy, heartGeom, glowTex, tube } from '../three/library/materials'
import { Grass, Flower } from '../three/library/Calm3D'

const ORDER = ['joy', 'calm', 'surprise', 'anxiety', 'fear', 'disappointment', 'sadness', 'anger']
const QS = {
  joy: { q: 'Досың жарыста жеңді! Не дейсің?', o: ['«Құттықтаймын! Сен көп дайындалдың!»', '«Жай ғана сәттілік қой»', 'Үндемеймін'], c: 0 },
  calm: { q: 'Тыныштықты сақтауға не көмектеседі?', o: ['Баяу терең тыныс', 'Айқайлау', 'Тәтті көп жеу'], c: 0 },
  surprise: { q: 'Сыныптасың кенет сыйлық берді. Не сезінуің мүмкін?', o: ['Тек ашу', 'Таңғалу мен қуаныш', 'Ештеңе'], c: 1 },
  anxiety: { q: 'Досың емтиханнан қорқып тұр. Не дейсің?', o: ['«Сен бәрібір құлайсың»', '«Маған бәрібір»', '«Сен дайындалдың, бірге қайталайық»'], c: 2 },
  fear: { q: 'Інің қараңғыдан қорқады. Қалай көмектесесің?', o: ['Шам қосып, қасында отырамын', 'Күлемін', 'Есікті жабамын'], c: 0 },
  disappointment: { q: 'Досың команда ұтылғаннан кейін көңілсіз. Не айтасың?', o: ['«Сен кінәлісің»', '«Сен жақсы ойнадың, келесі жолы бірге жаттығайық»', '«Қойшы, ойын ғой»'], c: 1 },
  sadness: { q: 'Сыныптасыңның мысығы жоғалды, ол жылап отыр.', o: ['«Жаңасын ал»', 'Көрмеген боламын', '«Қатты қайғырып тұрсың ғой. Бірге іздейік пе?»'], c: 2 },
  anger: { q: 'Ашуың келгенде ең жақсы бірінші қадам?', o: ['Тоқтап, 10-ға дейін санау', 'Бірден айқайлау', 'Затты лақтыру'], c: 0 },
}
const SPOTS_U = ORDER.map((_, i) => 0.09 + i * 0.112)

// Жол: төменгі алдыңғы жақтан жоғары, артқы аркаға қарай иреңдейді
const PATH = () => memo('ewPath', () => new THREE.CatmullRomCurve3([[0, 0, 8], [0.6, 0.15, 5.5], [1.8, 0.4, 3], [2.8, 0.8, 0.4], [2.2, 1.2, -2.2], [0.4, 1.6, -4.2], [-1.6, 2.0, -5.8], [-2.6, 2.4, -8], [-1.4, 2.8, -10.4], [0.6, 3.1, -12]].map(p => new THREE.Vector3(...p)), false, 'centripetal'))

function Stones() {
  const curve = PATH(), n = 34
  const stoneGeo = memo('ewStone', () => { const g = new THREE.CylinderGeometry(1, 1.08, 0.35, 10); const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + Math.sin(Math.atan2(v.z, v.x) * 3 + v.y) * 0.06; v.x *= k; v.z *= k; p.setXYZ(i, v.x, v.y, v.z) } g.computeVertexNormals(); return g })
  const heart = memo('ewHeartLine', () => { const pts = []; for (let i = 0; i <= 48; i++) { const t = (i / 48) * Math.PI * 2; pts.push(new THREE.Vector3(16 * Math.sin(t) ** 3 / 16, 0, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16)) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.035, 6, true) })
  const mat = toy('#A8B5BE', { roughness: 0.85, clearcoat: 0.05, envMapIntensity: 0.4 })
  return (
    <group>
      {Array.from({ length: n }, (_, i) => { const u = i / (n - 1), p = curve.getPointAt(u), s = 0.95 - u * 0.25; return (
        <group key={i} position={[p.x, p.y - 0.18, p.z]} rotation-y={i * 0.7}>
          <mesh geometry={stoneGeo} scale={[s, 1, s * 0.92]} material={mat} />
          {i % 3 === 1 && <mesh position-y={0.19} geometry={heart} scale={s * 0.42}><meshStandardMaterial color="#C9FFF6" emissive="#5FF0D8" emissiveIntensity={1.2} toneMapped={false} /></mesh>}
        </group>
      ) })}
    </group>
  )
}
function PurpleTree(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.5) * 0.01 })
  return (
    <group {...p} ref={g}>
      <mesh geometry={tube([[0, 0, 0], [0.4, 2.2, 0], [1.4, 4.2, 0.2], [3.4, 5.4, 0.4]], 0.5, 'ewTrunk')} material={toy('#7A5A48', { roughness: 0.9, clearcoat: 0 })} />
      <mesh geometry={tube([[0.6, 3.0, 0], [-0.8, 4.4, 0.4], [-1.6, 5.2, 0.8]], 0.22, 'ewBranch')} material={toy('#7A5A48', { roughness: 0.9, clearcoat: 0 })} />
      {[[3.4, 5.8, 0.4, 1.8], [1.6, 6.2, 0, 1.6], [-1.4, 5.8, 0.8, 1.4], [5.2, 5.4, 0.6, 1.4], [0.2, 5.0, 1.2, 1.2], [4.0, 6.8, -0.4, 1.3]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[1, 0.7, 1]} material={toy(['#8CC6F0', '#A8D6F7', '#76BAE8'][i % 3], { roughness: 0.7, sheen: 0.5, sheenColor: new THREE.Color('#E0F1FF') })}><icosahedronGeometry args={[r, 2]} /></mesh>)}
    </group>
  )
}
function Waterfall(p) {
  const m = useRef()
  const tex = memo('ewFall', () => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#9FDFFF'; g.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 3) { g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`; g.fillRect(Math.random() * 64, y, 4 + Math.random() * 14, 2) } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t })
  useFrame(({ clock }) => { tex.offset.y = -clock.elapsedTime * 0.8 })
  return <group {...p}><mesh ref={m}><planeGeometry args={[2.2, 6]} /><meshBasicMaterial map={tex} transparent opacity={0.92} toneMapped={false} /></mesh><mesh position={[0, -3.1, 0.3]} rotation-x={-Math.PI / 2}><circleGeometry args={[1.6, 24]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.6} /></mesh></group>
}
function HeartArch(p) {
  const h = useRef()
  useFrame(({ clock }) => { if (h.current) h.current.scale.setScalar(0.6 + Math.max(0, Math.sin(clock.elapsedTime * 2)) ** 4 * 0.06) })
  const arch = memo('ewArch', () => { const pts = [new THREE.Vector3(-1.3, 0, 0)]; for (let i = 0; i <= 30; i++) { const a = Math.PI - (i / 30) * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * 1.3, 2.2 + Math.sin(a) * 1.3, 0)) } pts.push(new THREE.Vector3(1.3, 0, 0)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.35, 8, false) })
  return (
    <group {...p}>
      <mesh geometry={arch} material={toy('#B4C2CC', { roughness: 0.85 })} />
      <group ref={h} position-y={2.0}><mesh geometry={heartGeom(0.6, 0.2)} position-y={-0.25}><meshStandardMaterial color="#C9FFF6" emissive="#4FE0F0" emissiveIntensity={1.2} toneMapped={false} /></mesh></group>
      {[-2.4, 2.4].map(x => <mesh key={x} position={[x, 1.1, -0.4]} material={toy('#B4C2CC', { roughness: 0.85 })}><boxGeometry args={[0.7, 2.2 + (x > 0 ? 0.8 : 0), 0.7]} /></mesh>)}
    </group>
  )
}
function Crystal({ u, emo, got, near }) {
  const g = useRef(), ring = useRef(), p = PATH().getPointAt(u)
  useFrame(({ clock }, dt) => {
    if (g.current) { g.current.position.y = p.y + 1.25 + Math.sin(clock.elapsedTime * 1.6 + u * 10) * 0.12; g.current.rotation.y += dt * (near ? 2 : 0.6); const s = g.current.scale.x + ((got ? 0 : near ? 0.85 : 0.6) - g.current.scale.x) * 0.12; g.current.scale.setScalar(Math.max(0.0001, s)) }
    if (ring.current) ring.current.rotation.z += dt * 1.5
  })
  return (
    <group>
      <group ref={g} position={[p.x, p.y + 1.25, p.z]}>
        <EmotionGem emotion={emo} spin={false} glow={false} />
        <group ref={ring} rotation-x={Math.PI / 2 - 0.3}><mesh><torusGeometry args={[0.9, 0.02, 6, 64]} /><meshBasicMaterial color="#FFE08A" transparent opacity={near ? 1 : 0.5} toneMapped={false} /></mesh></group>
        <sprite scale={2.4}><spriteMaterial map={glowTex()} color={EMOTIONS[emo].color} transparent opacity={near ? 0.7 : 0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      </group>
    </group>
  )
}
// Робот + камера жолмен қозғалады
function Walker({ uRef, side, moving }) {
  const bot = useRef(), { camera } = useThree(), tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const curve = PATH(), u = uRef.current
    const p = curve.getPointAt(u), t = curve.getTangentAt(u), nrm = new THREE.Vector3(-t.z, 0, t.x).normalize()
    if (bot.current) { bot.current.position.set(p.x + nrm.x * side.current, p.y, p.z + nrm.z * side.current); bot.current.rotation.y = Math.atan2(t.x, t.z) }
    tmp.set(p.x - t.x * 5.2 + nrm.x * side.current * 0.5, p.y + 3.3, p.z - t.z * 5.2)
    camera.position.lerp(tmp, Math.min(1, dt * 3))
    camera.lookAt(p.x + t.x * 4, p.y + 1.4, p.z + t.z * 4)
  })
  return <group ref={bot}><Robot pose={moving ? 'run' : 'stand'} face="joy" shadow={false} look={false} scale={0.9} /><mesh position-y={0.03} rotation-x={-Math.PI / 2}><torusGeometry args={[0.65, 0.03, 6, 48, Math.PI * 1.5]} /><meshBasicMaterial color="#7FF0E0" toneMapped={false} /></mesh></group>
}
function World({ uRef, side, moving, got, near }) {
  return (
    <>
      <fog attach="fog" args={['#DCEBFF', 18, 42]} />
      <directionalLight position={[6, 12, 6]} intensity={1.1} color="#FFF4E0" />
      <mesh position={[0, 6, -40]}><planeGeometry args={[160, 60]} /><meshBasicMaterial color="#B9D6FF" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.3, 0]}><circleGeometry args={[30, 48]} /><meshStandardMaterial color="#8CCB6A" roughness={1} /></mesh>
      <Grass count={5000} area={[22, 22]} z={0} position-y={-0.28} />
      <Stones />
      {ORDER.map((e, i) => <Crystal key={e} u={SPOTS_U[i]} emo={e} got={got.includes(e)} near={near === e} />)}
      <PurpleTree position={[-7, -0.3, 1]} />
      <Waterfall position={[-4.5, 2.6, -7]} rotation-y={0.4} />
      <HeartArch position={[1.2, 3.0, -13]} />
      {[[-9, 4, -14, 1.5], [9, 6, -16, 1.3], [12, 3, -6, 1.0], [-12, 7, -8, 1.1]].map(([x, y, z, s], i) => <group key={i} position={[x, y, z]} scale={s * 1.6}><Island sprouts={false} top="#9ED67E" /></group>)}
      {[[-3.2, 0, 4], [3.6, 0, 2], [-2.4, 0.6, -1], [4.5, 1, -4], [-4.2, 1.2, -5], [2.8, 0.4, 5.6]].map(([x, y, z], i) => <Flower key={i} position={[x, y - 0.3, z]} scale={1.8} color={['#9CCEF4', '#FFB3D6', '#FFE08A'][i % 3]} />)}
      {[[-6, 9, -20], [6, 10, -22], [0, 12, -26]].map((p, i) => <Cloud key={i} position={p} scale={2.2} />)}
      {[[1.4, 5, -6], [-2, 6, -9], [3, 4, -2]].map((p, i) => <Sparkle key={i} position={p} scale={0.15} phase={i} color="#FFE08A" />)}
      <Walker uRef={uRef} side={side} moving={moving} />
    </>
  )
}

export default function EmotionWorld3D() {
  const { reward, unlock, set } = useApp()
  const uRef = useRef(0.02), side = useRef(0), held = useRef(0)
  const [moving, setMoving] = useState(false)
  const [got, setGot] = useState([])
  const [near, setNear] = useState(null)
  const [q, setQ] = useState(null)
  const [pick, setPick] = useState(null)
  const [paused, setPaused] = useState(false)
  // Қозғалыс циклі
  useEffect(() => {
    let raf, last = performance.now()
    const step = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t
      if (!paused && !q && held.current) {
        uRef.current = Math.max(0.01, Math.min(0.99, uRef.current + held.current * dt * 0.05))
        const n = ORDER.find((e, i) => !got.includes(e) && Math.abs(SPOTS_U[i] - uRef.current) < 0.025) || null
        setNear(x => (x === n ? x : n))
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf)
  }, [paused, q, got])
  const press = (v) => { held.current = v; setMoving(!!v) }
  const strafe = (d) => { side.current = Math.max(-0.6, Math.min(0.6, side.current + d)); uiSound('tap') }
  const collect = () => { if (!near) { speak('Кристалға жақындап кел'); return } setQ(near); setPick(null); uiSound('pop'); speak(QS[near].q) }
  useEffect(() => {
    const kd = (e) => { if (e.repeat) return; const k = e.key.toLowerCase(); if (k === 'arrowup' || k === 'w') press(1); else if (k === 'arrowdown' || k === 's') press(-1); else if (k === 'arrowleft' || k === 'a') strafe(-0.3); else if (k === 'arrowright' || k === 'd') strafe(0.3); else if (k === 'e' || k === 'у') collect(); else if (k === 'escape') setPaused(p => !p) }
    const ku = (e) => { const k = e.key.toLowerCase(); if (['arrowup', 'w', 'arrowdown', 's'].includes(k)) press(0) }
    addEventListener('keydown', kd); addEventListener('keyup', ku); return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku) }
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const answer = () => {
    if (pick === null) return
    const Q = QS[q]
    if (pick === Q.c) {
      chime('win'); pop(0.4, 0.4); haptic(12)
      const next = [...got, q]; setGot(next); setQ(null); setNear(null)
      reward({ xp: 10, coins: 4, reason: `Эмоциялар әлемі: ${EMOTIONS[q].kk}` })
      speak(`${EMOTIONS[q].kk} кристалы сенде!`)
      if (next.length >= ORDER.length) { fireworks(); unlock('world3d'); set(x => ({ ...x, games: { ...x.games, world3d: { done: true } } })) }
    } else { chime('bad'); haptic(30); speak('Тағы ойланып көр: досың не сезінеді?') }
  }
  const pad = (v) => ({ onPointerDown: (e) => { e.preventDefault(); press(v) }, onPointerUp: () => press(0), onPointerLeave: () => press(0), onPointerCancel: () => press(0) })
  const done = got.length >= ORDER.length
  return (
    <div className="ew">
      <style>{CSS}</style>
      <a href="#/games" className="ew-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="ew-top"><span className="ew-ic"><Gamepad2 strokeWidth={1.8} /></span><h1>Эмоциялар әлемі</h1></div>
      <motion.section className="ew-stage" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <CardScene camera={{ position: [0, 3, 10], fov: 50 }} target={[0, 1.5, 4]} lights={{ intensity: 0.85, env: 0.55 }} label="Робот жүрек белгілі тас жолмен эмоция кристалдарын жинап жүр">
          <World uRef={uRef} side={side} moving={moving} got={got} near={near} />
        </CardScene>
        <div className="ew-hud"><Slot className="ew-hg" camera={{ position: [0, 0, 3], fov: 30 }} target={[0, 0, 0]} label="Кристалл"><EmotionGem emotion="surprise" spin glow={false} scale={1.1} /></Slot><b>{got.length} / {ORDER.length}</b></div>
        <button className="ew-pause" onClick={() => { setPaused(p => !p); uiSound('tap') }} aria-label={paused ? 'Жалғастыру' : 'Үзіліс'}>{paused ? <Play fill="currentColor" strokeWidth={0} /> : <Pause fill="currentColor" strokeWidth={0} />}</button>
        <div className="ew-pad">
          <button className="u" {...pad(1)} aria-label="Алға"><ChevronUp strokeWidth={2.6} /></button>
          <button className="l" onClick={() => strafe(-0.3)} aria-label="Солға"><ChevronLeft strokeWidth={2.6} /></button>
          <button className="d" {...pad(-1)} aria-label="Артқа"><ChevronDown strokeWidth={2.6} /></button>
          <button className="r" onClick={() => strafe(0.3)} aria-label="Оңға"><ChevronRight strokeWidth={2.6} /></button>
        </div>
        <motion.button className={`ew-get ${near ? 'on' : ''}`} onClick={collect} animate={near ? { scale: [1, 1.05, 1] } : {}} transition={{ repeat: near ? Infinity : 0, duration: 1.2 }}><kbd>E</kbd>Жинау</motion.button>
        <AnimatePresence>
          {(q || paused || done) && (
            <motion.div className="ew-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="ew-box" initial={{ y: 20, scale: 0.96 }} animate={{ y: 0, scale: 1 }}>
                {done ? <>
                  <h2>Барлық кристалл жиналды! 🌈</h2><p>Сен 8 эмоцияның бәрін таныдың. +80 XP</p>
                  <div className="ew-row"><a href="#/games/victory?g=world3d" className="pri">Жеңіс<ChevronRight strokeWidth={2.4} /></a><button className="sec" onClick={() => { setGot([]); uRef.current = 0.02 }}><RotateCcw strokeWidth={2} />Қайта</button></div>
                </> : paused && !q ? <>
                  <h2>Үзіліс</h2><p>Басқару: ↑↓ немесе W/S — жүру, ←→ — бұрылу, E — жинау.</p>
                  <div className="ew-row"><button className="pri" onClick={() => setPaused(false)}><Play fill="currentColor" strokeWidth={0} />Жалғастыру</button><a className="sec" href="#/games">Картаға</a></div>
                </> : <>
                  <div className="ew-qh"><Slot className="ew-qg" camera={{ position: [0, 0, 3], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[q].kk}><EmotionGem emotion={q} scale={1.1} /></Slot><span>{EMOTIONS[q].kk} кристалы</span></div>
                  <h2>{QS[q].q}</h2>
                  <div className="ew-opts">{QS[q].o.map((o, k) => <button key={k} className={pick === k ? 'on' : ''} onClick={() => { setPick(k); uiSound('tap') }}><i />{o}</button>)}</div>
                  <div className="ew-row"><button className="pri" disabled={pick === null} onClick={answer}>Жауап беру<ChevronRight strokeWidth={2.4} /></button><button className="sec" onClick={() => setQ(null)}>Кейін</button></div>
                </>}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </div>
  )
}

const CSS = `
.ew { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ew-back { display: flex; width: fit-content; align-items: center; gap: calc(10 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(18 * var(--u)); margin: calc(-56 * var(--u)) 0 0 calc(10 * var(--u)); border-radius: 999px; background: rgba(218, 241, 255,.85); font-size: calc(20 * var(--u)); color: #2F95CF; font-weight: 500; } .ew-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ew-top { display: flex; align-items: center; gap: calc(26 * var(--u)); margin: calc(18 * var(--u)) 0 0 calc(14 * var(--u)); } .ew-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(50 * var(--u)); color: #12242E; margin: 0; }
.ew-ic { width: calc(76 * var(--u)); height: calc(70 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: rgba(218, 241, 255,.92); color: #2F95CF; } .ew-ic svg { width: calc(42 * var(--u)); height: calc(42 * var(--u)); }
.ew-stage { position: relative; height: calc(752 * var(--u)); margin-top: calc(26 * var(--u)); border-radius: calc(36 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #A9CCFF, #DCEBFF); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.45); touch-action: none; }
.ew-stage > *:not(:first-child) { position: absolute; z-index: 2; }
.ew-hud { left: calc(30 * var(--u)); top: calc(28 * var(--u)); display: flex; align-items: center; gap: calc(10 * var(--u)); height: calc(62 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(8 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.6); border: 2px solid rgba(255,255,255,.9); backdrop-filter: blur(8px); }
.ew-hg { width: calc(56 * var(--u)); height: calc(56 * var(--u)); } .ew-hud b { font-family: 'Onest', sans-serif; font-size: calc(32 * var(--u)); color: #12242E; }
.ew-pause { right: calc(28 * var(--u)); top: calc(28 * var(--u)); width: calc(60 * var(--u)); height: calc(60 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.5); border: 2px solid rgba(255,255,255,.9); color: #fff; backdrop-filter: blur(8px); } .ew-pause svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.ew-pad { left: calc(36 * var(--u)); bottom: calc(40 * var(--u)); width: calc(220 * var(--u)); height: calc(140 * var(--u)); }
.ew-pad button { position: absolute; width: calc(66 * var(--u)); height: calc(64 * var(--u)); border-radius: calc(14 * var(--u)); display: grid; place-items: center; background: rgba(255,255,255,.4); border: 2px solid rgba(255,255,255,.85); color: #fff; backdrop-filter: blur(6px); user-select: none; -webkit-user-select: none; touch-action: none; } .ew-pad button:active { background: rgba(255,255,255,.7); color: #2F95CF; }
.ew-pad svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .ew-pad .u { left: calc(76 * var(--u)); top: 0; } .ew-pad .l { left: 0; bottom: 0; } .ew-pad .d { left: calc(76 * var(--u)); bottom: 0; } .ew-pad .r { left: calc(152 * var(--u)); bottom: 0; }
.ew-get { right: calc(28 * var(--u)); bottom: calc(36 * var(--u)); display: flex; align-items: center; gap: calc(26 * var(--u)); height: calc(76 * var(--u)); padding: 0 calc(40 * var(--u)) 0 calc(28 * var(--u)); border-radius: calc(22 * var(--u)); color: #fff; font-size: calc(32 * var(--u)); font-weight: 600; background: linear-gradient(180deg, rgba(92, 192, 255,.75), rgba(47, 157, 224,.75)); border: 2px solid rgba(255,255,255,.7); opacity: .75; }
.ew-get.on { opacity: 1; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 30px -10px rgba(47, 157, 224,.8); }
.ew-get kbd { width: calc(46 * var(--u)); height: calc(46 * var(--u)); border-radius: calc(10 * var(--u)); display: grid; place-items: center; border: 2.5px solid #fff; font-family: 'Onest', sans-serif; font-size: calc(26 * var(--u)); font-weight: 700; }
.ew-modal { inset: 0; z-index: 5 !important; display: grid; place-items: center; background: rgba(30, 69, 90,.25); backdrop-filter: blur(4px); }
.ew-box { width: min(calc(560 * var(--u)), 92%); padding: calc(26 * var(--u)) calc(30 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(248, 252, 255,.96); box-shadow: 0 30px 70px -30px rgba(40, 117, 160,.6); }
.ew-box h2 { font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; margin: calc(8 * var(--u)) 0 0; line-height: 1.2; } .ew-box p { font-size: calc(19 * var(--u)); color: #475B66; }
.ew-qh { display: flex; align-items: center; gap: calc(12 * var(--u)); } .ew-qg { width: calc(64 * var(--u)); height: calc(64 * var(--u)); } .ew-qh span { font-size: calc(18 * var(--u)); font-weight: 600; color: #46B1F0; }
.ew-opts { display: grid; gap: calc(10 * var(--u)); margin-top: calc(16 * var(--u)); }
.ew-opts button { display: flex; align-items: center; gap: calc(14 * var(--u)); min-height: calc(58 * var(--u)); padding: calc(8 * var(--u)) calc(16 * var(--u)); border-radius: calc(18 * var(--u)); background: #fff; border: 2px solid #E6F6FF; font-size: calc(19 * var(--u)); color: #12242E; text-align: left; }
.ew-opts button.on { border-color: #5CBAF6; background: #ECF8FF; } .ew-opts i { width: calc(24 * var(--u)); height: calc(24 * var(--u)); flex: none; border-radius: 50%; border: 2.5px solid #C3D7E3; position: relative; } .ew-opts button.on i { border-color: #3BA8EB; } .ew-opts button.on i::after { content: ''; position: absolute; inset: 20%; border-radius: 50%; background: #3BA8EB; }
.ew-row { display: flex; gap: 10px; margin-top: calc(18 * var(--u)); } .ew-row .pri, .ew-row .sec { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: calc(56 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: 999px; font-size: calc(21 * var(--u)); font-weight: 600; }
.ew-row .pri { flex: 1; color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .ew-row .pri:disabled { opacity: .55; } .ew-row .sec { background: #fff; border: 1.5px solid #DCECF6; color: #12242E; } .ew-row svg { width: 20px; height: 20px; }
@media (max-width: 1023px) {
  .ew { --u: 1px; } .ew-back { margin: 4px 0 0; height: 32px; font-size: 13px; } .ew-top { margin-top: 8px; gap: 10px; } .ew-top h1 { font-size: 24px; } .ew-ic { width: 44px; height: 42px; } .ew-ic svg { width: 24px; height: 24px; }
  .ew-stage { height: 560px; border-radius: 24px; margin-top: 12px; } .ew-hud { left: 12px; top: 12px; height: 44px; } .ew-hg { width: 40px; height: 40px; } .ew-hud b { font-size: 20px; } .ew-pause { right: 12px; top: 12px; width: 44px; height: 44px; }
  .ew-pad { left: 12px; bottom: 14px; width: 168px; height: 108px; } .ew-pad button { width: 52px; height: 50px; } .ew-pad .u, .ew-pad .d { left: 58px; } .ew-pad .r { left: 116px; } .ew-pad svg { width: 24px; height: 24px; }
  .ew-get { right: 12px; bottom: 14px; height: 54px; font-size: 18px; padding: 0 18px 0 12px; gap: 10px; } .ew-get kbd { width: 32px; height: 32px; font-size: 16px; }
  .ew-box { padding: 16px; } .ew-box h2 { font-size: 19px; } .ew-box p { font-size: 13px; } .ew-opts button { font-size: 14px; min-height: 48px; } .ew-row .pri, .ew-row .sec { height: 46px; font-size: 15px; }
}
`
