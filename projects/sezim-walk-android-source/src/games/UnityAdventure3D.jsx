// 68-блок: 3D шытырман оқиға (12-eq-games-15) — үшінші тұлғадан басқарылатын Airi (WASD / джойстик):
// бұлттар үстіндегі тас көпір, шамдар, жұлдызды тулар, кристалдар, сакура, сарқырамалы ұшқан аралдар,
// соңында күмбезді обсерватория мен жұлдыз-портал. Көпірдегі 3 жұлдыз-алаңда досқа көмектес (E — өзара әрекет).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ArrowLeft, Box, Star, Maximize, Minimize, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { speak } from '../lib/voice'
import { uiSound, chime, fireworks } from '../lib/fx'
import { CardScene } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Kid } from '../three/library/Coop3D'
import { Island, Float, Cloud, Sparkle } from '../three/library/Props'
import { TreeMini, PortalMini, WaterfallMini } from '../three/library/WorldMap3D'
import { Crystals } from '../three/library/Diary3D'
import { canvasTex } from '../three/library/PetRoom3D'
import { toy, gold, glowTex, heartGeom, slab, starGeom } from '../three/library/materials'

const STARS = [
  { z: -8, x: 1.2, q: 'Сыныпқа жаңа келген Інжу ешкімді танымайды, үзілісте жалғыз отыр. Не істейсің?', opts: ['Қасына барып: «Бізбен ойнағың келе ме?» деп шақырамын', 'Ол өзі танысар деп күтемін', 'Достарыма оның киімі туралы әзілдеймін'], ok: 0, fb: 'Шақыру — ең жылы көпір! Інжу күлімсіреді.' },
  { z: -26, x: -1.2, q: 'Досың бақылаудан нашар баға алып, жылап отыр. Оған не айтасың?', opts: ['«Бұл түк емес, жылама» деймін', '«Ренжігеніңді түсінемін. Келесіге бірге дайындалайық па?» деймін', 'Өз бағамды мақтанып айтамын'], ok: 1, fb: 'Сезімін мойындап, көмек ұсындың — нағыз эмпатия!' },
  { z: -44, x: 1.0, q: 'Екі досың ойын ережесі үшін ұрысып жатыр. Сен…', opts: ['Біреуінің жағына шығамын', 'Кетіп қаламын', 'Екеуін де тыңдап, ортақ ереже ұсынамын'], ok: 2, fb: 'Екі жақты тыңдап, ортақ шешім таптың. Бейбітшілік!' },
]
const BRIDGE = { start: 6, end: -56, half: 2.35 }
const PORTAL_Z = -64

// ---------------- 3D ----------------
const skyTex = () => canvasTex('ua-sky', 64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6E8FE8'); gr.addColorStop(0.45, '#A9C4FF'); gr.addColorStop(0.75, '#DCF1FF'); gr.addColorStop(1, '#EEF8FF'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
const deckTex = () => canvasTex('ua-deck', 256, 512, (g, w, h) => {
  g.fillStyle = '#C8D8E2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(105, 146, 170,.45)'; g.lineWidth = 3
  for (let y = 0; y < h; y += 40) for (let x = (y / 40) % 2 ? -32 : 0; x < w; x += 64) { g.fillStyle = ['#CFDEE8', '#C3D5E0', '#CADBE6'][(x + y) % 3 < 1 ? 0 : (x + y) % 3 < 2 ? 1 : 2]; g.fillRect(x + 2, y + 2, 60, 36); g.strokeRect(x + 2, y + 2, 60, 36) }
}, [1, 10])
const bannerTex = () => canvasTex('ua-banner', 128, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7BC2EF'); gr.addColorStop(1, '#45A6E0'); g.fillStyle = gr
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.82); g.lineTo(w / 2, h); g.lineTo(0, h * 0.82); g.closePath(); g.fill()
  g.strokeStyle = '#F2C14E'; g.lineWidth = 6; g.stroke()
  g.fillStyle = '#FFE08A'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 10 : 30; g.lineTo(w / 2 + Math.cos(a) * r, h * 0.42 + Math.sin(a) * r) } g.closePath(); g.fill()
})
const Lantern = (p) => (
  <group {...p}>
    <mesh position-y={1.0} geometry={slab(0.7, 2.0, 0.7, 0.08, 0.03)} material={toy('#C8D8E2', { roughness: 0.7 })} />
    <mesh position-y={2.1} material={gold()}><boxGeometry args={[0.8, 0.12, 0.8]} /></mesh>
    <mesh position-y={2.5}><boxGeometry args={[0.5, 0.6, 0.5]} /><meshStandardMaterial color="#FFF3C8" emissive="#FFC860" emissiveIntensity={1.6} toneMapped={false} /></mesh>
    <mesh position-y={2.88} material={gold()}><coneGeometry args={[0.42, 0.3, 4]} /></mesh>
    <sprite position-y={2.5} scale={1.8}><spriteMaterial map={glowTex()} color="#FFD98A" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
  </group>
)
function Bridge() {
  const rail = toy('#CCDCE6', { roughness: 0.7 }), goldLine = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFE3A0', emissive: '#FFC24A', emissiveIntensity: 1.2, toneMapped: false }), [])
  const L = BRIDGE.start - BRIDGE.end, mid = (BRIDGE.start + BRIDGE.end) / 2
  return (
    <group>
      <mesh position={[0, -0.3, mid]} geometry={slab(6.2, 0.6, L, 0.1, 0.04)} material={toy('#B4C9D6', { roughness: 0.8 })} />
      <mesh position={[0, 0.02, mid]} rotation-x={-Math.PI / 2}><planeGeometry args={[5.4, L]} /><meshStandardMaterial map={deckTex()} roughness={0.8} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 2.1, 0.03, mid]} rotation-x={-Math.PI / 2} material={goldLine}><planeGeometry args={[0.08, L]} /></mesh>)}
      {[-1, 1].map(s => (
        <group key={s} position-x={s * 3.0}>
          <mesh position={[0, 1.05, mid]} geometry={slab(0.5, 0.22, L, 0.06, 0.02)} material={rail} />
          {Array.from({ length: Math.floor(L / 2.2) }, (_, i) => <group key={i} position-z={BRIDGE.start - 1 - i * 2.2}>
            <mesh position-y={0.45} material={rail}><boxGeometry args={[0.42, 0.9, 0.42]} /></mesh>
            <mesh position={[0, 0.62, -1.1]} rotation-y={Math.PI / 2}><torusGeometry args={[0.7, 0.14, 8, 16, Math.PI]} /><meshStandardMaterial color="#C8D8E2" roughness={0.7} /></mesh>
          </group>)}
          {[2, -10, -22, -34, -46].map(z => <Lantern key={z} position={[0, 0, z]} />)}
          {[-4, -28, -50].map(z => <group key={'b' + z} position={[s * -0.05, 2.0, z]}><mesh position-y={0.85} rotation-z={Math.PI / 2} material={gold()}><cylinderGeometry args={[0.04, 0.04, 1.1, 8]} /></mesh><mesh rotation-y={s < 0 ? 0.25 : -0.25}><planeGeometry args={[0.9, 1.7]} /><meshStandardMaterial map={bannerTex()} transparent side={THREE.DoubleSide} /></mesh></group>)}
        </group>
      ))}
    </group>
  )
}
function StarPlate({ z, x, done, near }) {
  const s = useRef()
  useFrame(({ clock }) => { if (s.current) { s.current.rotation.z = clock.elapsedTime * 0.4; s.current.parent.children[0].material.emissiveIntensity = (done ? 2.4 : near ? 1.8 : 0.9) + Math.sin(clock.elapsedTime * 3) * 0.3 } })
  const ring = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFE7A8', emissive: '#FFC24A', emissiveIntensity: 1, toneMapped: false }), [])
  return (
    <group position={[x * 0.6, 0.05, z]}>
      <mesh rotation-x={-Math.PI / 2} material={ring}><torusGeometry args={[1.2, 0.06, 8, 64]} /></mesh>
      <group ref={s} rotation-x={-Math.PI / 2} position-y={0.02}><mesh geometry={starGeom(0.04, 0.03)} scale={1.5} material={gold(done ? '#FFD34A' : '#E9C46A')} /></group>
      <mesh position-y={0.01} rotation-x={-Math.PI / 2}><circleGeometry args={[1.2, 48]} /><meshStandardMaterial color="#BED2DF" roughness={0.6} /></mesh>
      {(done || near) && <sprite position-y={0.5} scale={[3, 1.5, 1]}><spriteMaterial map={glowTex()} color="#FFE08A" transparent opacity={done ? 0.6 : 0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>}
    </group>
  )
}
function Observatory({ open }) {
  const stone = toy('#CFDEE8', { roughness: 0.65 }), dome = toy('#A6D1EC', { roughness: 0.35, clearcoat: 0.6 })
  return (
    <group position={[0, 0, -70]}>
      {Array.from({ length: 6 }, (_, k) => <mesh key={k} position={[0, -0.2 + k * 0.4, 10.2 - k * 0.9]} geometry={slab(6.2 - k * 0.2, 0.4, 1.0, 0.04, 0.02)} material={stone} />)}
      <mesh position={[0, 1.5, 0]} material={toy('#B4C9D6', { roughness: 0.8 })}><cylinderGeometry args={[13, 13.5, 4, 40]} /></mesh>
      <mesh position={[0, 6.5, -2]} material={stone}><cylinderGeometry args={[6.2, 6.6, 6, 40]} /></mesh>
      {Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + (k - 4.5) * 0.3; return <mesh key={k} position={[Math.cos(a) * 6.4, 6.6, -2 - Math.sin(a) * -6.4]} rotation-y={-a - Math.PI / 2}><planeGeometry args={[0.9, 2.4]} /><meshStandardMaterial color="#4A86A8" emissive="#6BB3E0" emissiveIntensity={0.4} /></mesh> })}
      <mesh position={[0, 9.5, -2]} material={gold()}><torusGeometry args={[6.3, 0.18, 10, 64]} /></mesh>
      <mesh position={[0, 9.5, -2]} material={dome}><sphereGeometry args={[6.1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {Array.from({ length: 8 }, (_, k) => <mesh key={k} position={[0, 9.5, -2]} rotation-y={(k / 8) * Math.PI * 2} material={gold()}><torusGeometry args={[6.15, 0.08, 6, 48, Math.PI / 2]} /></mesh>)}
      <mesh position={[0, 12.5, 1.4]} rotation-x={-0.5}><planeGeometry args={[2.6, 4.2]} /><meshStandardMaterial color="#163C50" emissive="#2C698A" emissiveIntensity={0.6} /></mesh>
      <group position={[0.4, 13.6, 1.8]} rotation={[0.7, 0.2, -0.5]}><mesh material={toy('#E6EDF2', { metalness: 0.6, roughness: 0.25 })}><cylinderGeometry args={[0.35, 0.5, 3.4, 20]} /></mesh><mesh position-y={1.75} material={gold()}><torusGeometry args={[0.4, 0.08, 8, 24]} /></mesh></group>
      <group position={[0, 3.5, 4.2]} scale={2.4}><PortalMini /></group>
      {open && <sprite position={[0, 6, 5]} scale={9}><spriteMaterial map={glowTex()} color="#C2E6FF" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>}
      {[[-9, 4.2, 4], [9, 4.2, 4]].map(([x, y, z], k) => <group key={k} position={[x, y - 0.6, z]}><mesh position-y={2} material={stone}><cylinderGeometry args={[1.4, 1.5, 4, 20]} /></mesh><mesh position-y={4.4} material={dome}><sphereGeometry args={[1.45, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh></group>)}
      {[-11, -7, 7, 11].map(x => <mesh key={x} position={[x, 5.2, -5]} material={toy('#5FA868', { roughness: 0.8 })}><coneGeometry args={[0.8, 3.2, 10]} /></mesh>)}
    </group>
  )
}
function World({ starsDone, nearIdx, portalOpen }) {
  return (
    <>
      <directionalLight position={[-8, 14, 10]} intensity={1.15} color="#FFF2E0" />
      <mesh position={[0, 10, -120]}><planeGeometry args={[400, 140]} /><meshBasicMaterial map={skyTex()} toneMapped={false} /></mesh>
      {[[-40, -6, -90, 16], [30, -4, -100, 14], [-12, -8, -60, 9], [24, -7, -30, 10], [-26, -6, -20, 10], [10, -9, 4, 8]].map(([x, y, z, s], k) => <Cloud key={k} position={[x, y, z]} scale={s} tint={k % 2 ? '#ECF7FF' : '#FFFFFF'} />)}
      {[[-26, 12, -70, 3.6], [18, 16, -95, 3.0], [34, 8, -60, 2.4]].map(([x, y, z, s], k) => <Float key={k} amp={0.3} speed={0.4} phase={k} position={[x, y, z]}><Island scale={s} top="#BFE3B4" /><WaterfallMini position={[0.3 * s, -2.2 * s * 0.4, 1.4 * s * 0.4]} scale={[s * 0.6, s * 0.9, 1]} /></Float>)}
      {[[-60, -4, -130, 30], [-20, -4, -140, 24], [40, -4, -135, 32]].map(([x, y, z, r], k) => <mesh key={k} position={[x, y + r * 0.4, z]}><coneGeometry args={[r, r * 1.1, 6]} /><meshStandardMaterial color="#B2D2E2" roughness={0.9} /></mesh>)}
      <Bridge />
      {STARS.map((s, i) => <StarPlate key={i} z={s.z} x={s.x} done={starsDone[i]} near={nearIdx === i} />)}
      {STARS.map((s, i) => <group key={'k' + i} position={[s.x * 2.2 + (s.x > 0 ? 0.4 : -0.4), 1.25, s.z - 1.2]} rotation-y={s.x > 0 ? -0.8 : 0.8}><Kid girl={i !== 1} pad={false} mood={starsDone[i] ? 'happy' : 'sad'} top={['#F4B6D2', '#8FB6F0', '#B6E3FF'][i]} scale={0.85} /></group>)}
      <Observatory open={portalOpen} />
      {/* Бастау маңы: сакура, кристалдар, тас */}
      <TreeMini position={[-9.5, -0.6, 0]} scale={2.8} />
      <Crystals position={[-4.3, 0.6, 3.6]} scale={1.5} />
      <Crystals position={[4.3, 0.6, -14]} scale={1.2} />
      <mesh position={[-4.8, 0.2, 6]} geometry={slab(2.4, 1.6, 2.2, 0.5, 0.2)} material={toy('#C1D1DC', { roughness: 0.85, flatShading: true })} />
      <Sparkle position={[2, 3, -16]} scale={0.14} /><Sparkle position={[-2, 3.5, -38]} scale={0.12} phase={2} color="#FFE08A" />
    </>
  )
}
function Player({ ctrl, posRef, onTick }) {
  const g = useRef(), [moving, setMoving] = useState(false)
  const { camera } = useThree()
  const look = useRef(new THREE.Vector3(0, 1.5, -6)), want = useMemo(() => new THREE.Vector3(), []), lw = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => { camera.position.set(0, 3.6, posRef.current.z + 7.4) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1), c = ctrl.current, p = posRef.current
    const ix = (c.right ? 1 : 0) - (c.left ? 1 : 0) + (c.jx || 0), iz = (c.down ? 1 : 0) - (c.up ? 1 : 0) + (c.jy || 0)
    const len = Math.hypot(ix, iz), sp = 5.2
    if (len > 0.08) {
      const nx = ix / Math.max(1, len), nz = iz / Math.max(1, len)
      p.x = THREE.MathUtils.clamp(p.x + nx * sp * dt, -BRIDGE.half, BRIDGE.half)
      const onStairs = p.z < BRIDGE.end + 2
      p.z = THREE.MathUtils.clamp(p.z + nz * sp * dt, PORTAL_Z - 1, BRIDGE.start - 0.5)
      p.y = onStairs ? Math.min(2.2, (BRIDGE.end + 2 - p.z) * 0.42) : 0
      p.ry = Math.atan2(nx, nz)
    }
    if ((len > 0.08) !== moving) setMoving(len > 0.08)
    if (g.current) {
      g.current.position.set(p.x, p.y, p.z)
      let d = p.ry - g.current.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.current.rotation.y += d * Math.min(1, dt * 10)
    }
    want.set(p.x * 0.55, 3.4 + p.y, p.z + 7.2); camera.position.lerp(want, 1 - Math.exp(-dt * 4))
    lw.set(p.x * 0.4, 1.4 + p.y, p.z - 6); look.current.lerp(lw, 1 - Math.exp(-dt * 5)); camera.lookAt(look.current)
    onTick(p)
  })
  return (
    <group ref={g} rotation-y={Math.PI}>
      <Robot pose={moving ? 'run' : 'stand'} face="happy" shadow={false} look={false} scale={0.95} />
      <group position={[0, 1.45, -0.42]}>
        <mesh geometry={slab(0.62, 0.66, 0.3, 0.14, 0.05)} material={toy('#AEDAF6', { roughness: 0.4 })} />
        <mesh position-z={-0.17} rotation-y={Math.PI} geometry={heartGeom(0.04, 0.02)} scale={0.36}><meshStandardMaterial color="#9FF5E2" emissive="#4FE0C0" emissiveIntensity={0.9} /></mesh>
      </group>
    </group>
  )
}

// ---------------- UI ----------------
function Joystick({ ctrl }) {
  const base = useRef(), [k, setK] = useState({ x: 0, y: 0 }), active = useRef(false)
  const move = (e) => {
    if (!active.current) return
    const r = base.current.getBoundingClientRect(), R = r.width / 2
    let x = e.clientX - (r.left + R), y = e.clientY - (r.top + R); const l = Math.hypot(x, y), m = R * 0.55
    if (l > m) { x = (x / l) * m; y = (y / l) * m }
    setK({ x, y }); ctrl.current.jx = x / m; ctrl.current.jy = y / m
  }
  const end = () => { active.current = false; setK({ x: 0, y: 0 }); ctrl.current.jx = 0; ctrl.current.jy = 0 }
  return (
    <div ref={base} className="ua-joy" onPointerDown={(e) => { active.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e) }} onPointerMove={move} onPointerUp={end} onPointerCancel={end} role="application" aria-label="Джойстик: Airi-ді жүргізу">
      <ChevronUp className="u" strokeWidth={3} /><ChevronDown className="d" strokeWidth={3} /><ChevronLeft className="l" strokeWidth={3} /><ChevronRight className="r" strokeWidth={3} />
      <i style={{ transform: `translate(${k.x}px, ${k.y}px)` }} />
    </div>
  )
}
export default function UnityAdventure3D() {
  const { set, reward, unlock } = useApp()
  const ctrl = useRef({}), posRef = useRef({ x: 0, y: 0, z: 4, ry: Math.PI })
  if (import.meta.env.DEV) window.__ua = { ctrl, posRef }
  const [done, setDone] = useState([false, false, false])
  const [near, setNear] = useState(-1)
  const [ask, setAsk] = useState(null)
  const [fb, setFb] = useState(null)
  const [atPortal, setAtPortal] = useState(false)
  const [won, setWon] = useState(false)
  const [full, setFull] = useState(false)
  const stage = useRef(null)
  const count = done.filter(Boolean).length, portalOpen = count === STARS.length

  const onTick = useCallback((p) => {
    let n = -1
    STARS.forEach((s, i) => { if (Math.hypot(p.x - s.x * 0.6, p.z - s.z) < 2.0) n = i })
    setNear(v => v === n ? v : n)
    const ap = p.z < PORTAL_Z + 3
    setAtPortal(v => v === ap ? v : ap)
  }, [])
  const interact = useCallback(() => {
    if (ask) return
    if (near >= 0 && !done[near]) { setAsk(near); setFb(null); ctrl.current = {}; uiSound('tap'); speak(STARS[near].q) }
    else if (atPortal && portalOpen && !won) {
      setWon(true); fireworks(); chime('win'); speak('Жарайсың! Обсерваторияның есігі ашылды!')
      reward({ xp: 50, coins: 20, reason: '3D шытырман оқиға' }); unlock('world3d'); set(x => ({ ...x, games: { ...x.games, adventure: { done: true } } }))
    }
  }, [ask, near, done, atPortal, portalOpen, won, reward, unlock, set])
  useEffect(() => {
    const map = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' }
    const dn = (e) => { if (e.target.closest?.('input,textarea')) return; if (map[e.code]) { ctrl.current[map[e.code]] = true; e.preventDefault() } if (e.code === 'KeyE') interact() }
    const up = (e) => { if (map[e.code]) ctrl.current[map[e.code]] = false }
    addEventListener('keydown', dn); addEventListener('keyup', up)
    return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up) }
  }, [interact])
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  const answer = (k) => {
    const s = STARS[ask]
    if (k === s.ok) { chime('ok'); setFb({ ok: true, t: s.fb }); setDone(d => d.map((v, i) => i === ask ? true : v)); reward({ xp: 15, coins: 5, reason: 'Досқа көмектестің' }) }
    else { chime('bad'); setFb({ ok: false, t: 'Ойланып көр: досыңның сезімін ескеретін жауап қайсы?' }) }
  }
  const toggleFull = async () => { try { if (!document.fullscreenElement) await stage.current.requestFullscreen(); else await document.exitFullscreen() } catch { /* қолдамайды */ } }
  const hint = won ? 'Обсерватория ашылды!' : near >= 0 && !done[near] ? 'Досыңа көмектес' : atPortal ? (portalOpen ? 'Порталға кіру' : `Тағы ${STARS.length - count} жұлдыз керек`) : null

  return (
    <div className="ua">
      <style>{CSS}</style>
      <a href="#/games" className="ua-back" onClick={() => uiSound('tap')}><ArrowLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="ua-head"><h1>3D шытырман оқиға</h1><span className="ua-tag"><Box strokeWidth={2} />3D веб-нұсқа</span></div>
      <section className="ua-stage" ref={stage}>
        <CardScene camera={{ position: [0, 3.6, 11.4], fov: 52 }} target={[0, 1.4, -2]} lights={{ intensity: 0.95, env: 0.6 }} label="3D әлем: тас көпір, шамдар, обсерватория; Airi-ді WASD немесе джойстикпен жүргіз">
          <World starsDone={done} nearIdx={near} portalOpen={portalOpen} />
          <Player ctrl={ctrl} posRef={posRef} onTick={onTick} />
        </CardScene>
        <div className="ua-stars"><Star strokeWidth={0} fill="#FFC83A" /><b>{count} / {STARS.length}</b></div>
        <button className="ua-full" onClick={toggleFull} aria-label="Толық экран">{full ? <Minimize strokeWidth={2.4} /> : <Maximize strokeWidth={2.4} />}</button>
        <Joystick ctrl={ctrl} />
        <div className="ua-keys" aria-hidden><span className="w">W</span><span>A</span><span>S</span><span>D</span></div>
        <button className={`ua-act ${hint ? 'on' : ''}`} onClick={interact} disabled={!hint || won}><kbd>E</kbd>{hint || 'Өзара әрекет'}</button>

        <AnimatePresence>{ask !== null && (
          <div className="ua-wrap" key="ask"><motion.div className="ua-modal" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
            <button className="ua-x" onClick={() => setAsk(null)} aria-label="Жабу"><X strokeWidth={2.6} /></button>
            <small>{ask + 1}-жұлдыз</small>
            <p>{STARS[ask].q}</p>
            <div className="ua-opts">{STARS[ask].opts.map((o, k) => <button key={k} disabled={fb?.ok} className={fb && k === STARS[ask].ok && fb.ok ? 'ok' : ''} onClick={() => answer(k)}>{o}</button>)}</div>
            {fb && <div className={`ua-fb ${fb.ok ? 'ok' : ''}`}>{fb.t}</div>}
            {fb?.ok && <button className="ua-go" onClick={() => setAsk(null)}>Жолды жалғастыру</button>}
          </motion.div></div>
        )}</AnimatePresence>
        <AnimatePresence>{won && (
          <div className="ua-wrap" key="won"><motion.div className="ua-modal win" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
            <Star strokeWidth={0} fill="#FFC83A" className="ua-bigstar" />
            <p>Барлық достарға көмектесіп, жұлдыз порталын аштың!</p>
            <button className="ua-go" onClick={() => (location.hash = '#/games/victory?g=adventure')}>Нәтижені көру</button>
          </motion.div></div>
        )}</AnimatePresence>
      </section>
    </div>
  )
}

const CSS = `
.ua { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ua-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(12 * var(--u)); height: calc(46 * var(--u)); padding: 0 calc(22 * var(--u)) 0 calc(18 * var(--u)); margin: calc(-82 * var(--u)) 0 0 calc(10 * var(--u)); border-radius: 999px; border: 1.5px solid #D3E9F6; background: rgba(255,255,255,.7); font-size: calc(20 * var(--u)); color: #2282B8; font-weight: 500; box-shadow: 0 8px 20px -14px rgba(50, 141, 190,.5); } .ua-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ua-head { display: flex; align-items: center; gap: calc(30 * var(--u)); margin: calc(36 * var(--u)) 0 0 calc(10 * var(--u)); }
.ua-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); color: #12242E; white-space: nowrap; }
.ua-tag { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(42 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: #D9F0FF; color: #2282B8; font-size: calc(19 * var(--u)); font-weight: 500; white-space: nowrap; } .ua-tag.lite { background: rgba(255,255,255,.7); border: 1.5px solid #D3E9F6; margin-left: calc(-12 * var(--u)); } .ua-tag svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.ua-stage { position: relative; margin-top: calc(26 * var(--u)); height: calc(744 * var(--u)); border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #8FB0F2, #DEF2FF); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 146, 190,.5); user-select: none; touch-action: none; }
.ua-stage:fullscreen { border-radius: 0; }
.ua-stars { position: absolute; z-index: 2; left: calc(26 * var(--u)); top: calc(26 * var(--u)); display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(60 * var(--u)); padding: 0 calc(24 * var(--u)) 0 calc(16 * var(--u)); border-radius: calc(20 * var(--u)); background: rgba(30, 69, 90,.32); border: 1.5px solid rgba(255,255,255,.6); backdrop-filter: blur(8px); color: #fff; } .ua-stars svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); filter: drop-shadow(0 2px 4px rgba(200,140,0,.5)); } .ua-stars b { font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 800; letter-spacing: .04em; }
.ua-full { position: absolute; z-index: 2; right: calc(22 * var(--u)); top: calc(22 * var(--u)); width: calc(56 * var(--u)); height: calc(56 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; color: #fff; background: rgba(30, 69, 90,.32); border: 1.5px solid rgba(255,255,255,.6); backdrop-filter: blur(8px); } .ua-full svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.ua-joy { position: absolute; z-index: 2; left: calc(28 * var(--u)); bottom: calc(30 * var(--u)); width: calc(156 * var(--u)); height: calc(156 * var(--u)); border-radius: 50%; background: rgba(255,255,255,.28); border: 2px solid rgba(255,255,255,.7); backdrop-filter: blur(6px); touch-action: none; cursor: grab; }
.ua-joy > svg { position: absolute; width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #fff; } .ua-joy .u { left: 50%; top: calc(10 * var(--u)); transform: translateX(-50%); } .ua-joy .d { left: 50%; bottom: calc(10 * var(--u)); transform: translateX(-50%); } .ua-joy .l { top: 50%; left: calc(10 * var(--u)); transform: translateY(-50%); } .ua-joy .r { top: 50%; right: calc(10 * var(--u)); transform: translateY(-50%); }
.ua-joy i { position: absolute; left: calc(50% - 30 * var(--u)); top: calc(50% - 30 * var(--u)); width: calc(60 * var(--u)); height: calc(60 * var(--u)); border-radius: 50%; background: radial-gradient(circle at 40% 35%, #fff, #E0EDF5); box-shadow: 0 6px 14px rgba(30, 69, 90,.3); transition: transform .05s; }
.ua-keys { position: absolute; z-index: 2; left: calc(196 * var(--u)); bottom: calc(42 * var(--u)); display: grid; grid-template-columns: repeat(3, calc(32 * var(--u))); gap: calc(5 * var(--u)); } .ua-keys span { height: calc(32 * var(--u)); border-radius: calc(8 * var(--u)); display: grid; place-items: center; background: rgba(255,255,255,.18); border: 1.5px solid rgba(255,255,255,.85); color: #fff; font-weight: 700; font-size: calc(17 * var(--u)); } .ua-keys .w { grid-column: 2; grid-row: 1; } .ua-keys span:not(.w) { grid-row: 2; }
.ua-act { position: absolute; z-index: 2; right: calc(22 * var(--u)); bottom: calc(40 * var(--u)); display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(60 * var(--u)); padding: 0 calc(28 * var(--u)) 0 calc(14 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(21 * var(--u)); font-weight: 600; background: linear-gradient(180deg, rgba(86, 190, 255,.75), rgba(47, 157, 224,.75)); border: 1.5px solid rgba(255,255,255,.5); backdrop-filter: blur(8px); opacity: .8; transition: opacity .2s, box-shadow .2s; } .ua-act.on { opacity: 1; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 0 0 4px rgba(255,255,255,.4), 0 14px 30px -12px #2F9DE0; }
.ua-act kbd { width: calc(36 * var(--u)); height: calc(36 * var(--u)); border-radius: calc(9 * var(--u)); display: grid; place-items: center; border: 2px solid #fff; font-family: inherit; font-size: calc(17 * var(--u)); }
.ua-wrap { position: absolute; z-index: 5; inset: 0; display: grid; place-items: center; pointer-events: none; padding: 12px; } .ua-modal { position: relative; pointer-events: auto; width: min(92%, calc(620 * var(--u))); padding: calc(24 * var(--u)) calc(26 * var(--u)); border-radius: calc(28 * var(--u)); background: rgba(255,255,255,.95); box-shadow: 0 30px 70px -30px rgba(30, 89, 120,.8); }
.ua-modal small { font-size: calc(15 * var(--u)); font-weight: 700; color: #B98A10; text-transform: uppercase; letter-spacing: .06em; } .ua-modal p { margin: 6px 0 0; font-size: calc(21 * var(--u)); font-weight: 600; color: #12242E; line-height: 1.35; }
.ua-x { position: absolute; right: 12px; top: 12px; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: #859AA6; } .ua-x svg { width: 20px; height: 20px; }
.ua-opts { display: flex; flex-direction: column; gap: 8px; margin-top: calc(14 * var(--u)); } .ua-opts button { padding: calc(12 * var(--u)) calc(16 * var(--u)); border-radius: calc(16 * var(--u)); background: #F2FAFF; border: 1.5px solid #D9EDFA; text-align: left; font-size: calc(17 * var(--u)); color: #273B46; } .ua-opts button:hover { border-color: #8BD3FF; } .ua-opts button.ok { background: #E3F8EF; border-color: #2FCB98; }
.ua-fb { margin-top: 10px; padding: 10px 14px; border-radius: 14px; background: #FFF1F4; color: #A03050; font-size: calc(16 * var(--u)); } .ua-fb.ok { background: #E3F8EF; color: #136C4C; }
.ua-go { display: block; width: 100%; height: calc(52 * var(--u)); margin-top: 12px; border-radius: 999px; color: #fff; font-weight: 600; font-size: calc(19 * var(--u)); background: linear-gradient(180deg, #56BEFF, #2F9DE0); }
.ua-modal.win { text-align: center; } .ua-bigstar { width: 72px; height: 72px; margin: 0 auto; filter: drop-shadow(0 6px 12px rgba(220,160,0,.5)); }
@media (max-width: 1023px) {
  .ua { --u: 1px; } .ua-back { margin: 4px 0 0; height: 34px; font-size: 14px; } .ua-head { flex-wrap: wrap; gap: 8px; margin: 10px 0 0; } .ua-head h1 { font-size: 23px; width: 100%; } .ua-tag { height: 30px; font-size: 13px; } .ua-tag.lite { margin-left: 0; } .ua-tag svg { width: 16px; height: 16px; }
  .ua-stage { height: 520px; border-radius: 24px; margin-top: 12px; } .ua-stars { height: 42px; left: 10px; top: 10px; border-radius: 14px; } .ua-stars svg { width: 22px; height: 22px; } .ua-stars b { font-size: 18px; } .ua-full { width: 42px; height: 42px; right: 10px; top: 10px; }
  .ua-joy { width: 120px; height: 120px; left: 12px; bottom: 14px; } .ua-joy i { width: 48px; height: 48px; left: calc(50% - 24px); top: calc(50% - 24px); } .ua-keys { display: none; }
  .ua-act { right: 10px; bottom: 30px; height: 48px; font-size: 14px; padding: 0 14px 0 8px; max-width: 52%; } .ua-act kbd { width: 28px; height: 28px; font-size: 13px; }
  .ua-modal p { font-size: 16px; } .ua-opts button { font-size: 14px; } .ua-fb { font-size: 13px; } .ua-go { height: 44px; font-size: 15px; }
}
`
