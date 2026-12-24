// Үш AI көмекшінің «киімдері» — макет 02-ai-assistants-01-directory бойынша.
// Білгір: түлек қалпағы + көзілдірік + кітап, қасында кітаптар. Сергек: таңғыш, жалбыз костюм, ысқырық, кроссовка.
// Сезім: жүрек антенна, ұшып тұрған орамал, айналасында жүрекшелер.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, gold, tube, slab, heartGeom } from './materials'
import { Marks, Float } from './Props'
import { ROBOTS } from '../../data/robots'
// Әр роботтың өз түсі (қолғап, аяқ киім, антенна, көз) — data/robots.js
const C = { study: ROBOTS.study.colors, psy: ROBOTS.psy.colors, sport: ROBOTS.sport.colors }

// Дене профилі (Robot.jsx-тегі денемен бірдей) — костюм бөліктерін одан «кесіп» аламыз
const PROFILE = [[0, -0.4], [0.2, -0.398], [0.36, -0.36], [0.455, -0.24], [0.49, -0.07], [0.47, 0.1], [0.41, 0.24], [0.32, 0.34], [0.2, 0.4], [0, 0.42]]
const bodyPart = (y0, y1, grow, phiStart = 0, phiLen = Math.PI * 2, key) => memo('part|' + key, () => {
  const curve = new THREE.SplineCurve(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)))
  const pts = curve.getPoints(60).filter(v => v.y >= y0 && v.y <= y1).map(v => new THREE.Vector2(v.x * grow + 0.012, v.y))
  const g = new THREE.LatheGeometry(pts, 64, phiStart, phiLen); g.computeVertexNormals(); return g
})

// ---------- Білгір ----------
export function GradCap() {
  const tassel = useRef()
  useFrame(({ clock }) => { if (tassel.current) tassel.current.rotation.z = Math.sin(clock.elapsedTime * 2.2) * 0.18 })
  const navy = toy('#2A576E', { roughness: 0.5, clearcoat: 0.3 })
  return (
    <group position={[0, 0.5, -0.02]} rotation={[0.12, 0, -0.1]}>
      <mesh position-y={0.04} material={navy}><cylinderGeometry args={[0.46, 0.52, 0.2, 40]} /></mesh>
      <mesh geometry={slab(1.15, 1.15, 0.05, 0.03, 0.02)} position-y={0.17} rotation={[Math.PI / 2, 0, Math.PI / 4]} material={navy} />
      <mesh position-y={0.21} material={gold()}><sphereGeometry args={[0.05, 16, 12]} /></mesh>
      <group ref={tassel} position={[0, 0.21, 0]}>
        <mesh geometry={tube([[0, 0, 0], [-0.3, -0.01, 0.12], [-0.52, -0.05, 0.22], [-0.56, -0.3, 0.24]], 0.013, 'tasselcord')} material={gold('#F5B83A')} />
        <mesh position={[-0.56, -0.42, 0.24]} material={gold('#F5B83A')}><coneGeometry args={[0.07, 0.24, 14]} /></mesh>
      </group>
    </group>
  )
}
export function Glasses() {
  const frame = toy('#254C60', { roughness: 0.3 })
  return (
    <group position={[0, -0.0, 0.67]}>
      {[-1, 1].map(sx => <group key={sx} position={[sx * 0.27, 0, sx * 0.0]} rotation-y={sx * 0.12}>
        <mesh material={frame}><torusGeometry args={[0.15, 0.022, 10, 40]} /></mesh>
        <mesh position-z={-0.004} material={new THREE.MeshPhysicalMaterial({ color: '#BFE6FF', transparent: true, opacity: 0.18, roughness: 0.05 })}><circleGeometry args={[0.145, 32]} /></mesh>
      </group>)}
      <mesh position-y={0.03} material={frame}><torusGeometry args={[0.06, 0.016, 8, 16, Math.PI]} /></mesh>
    </group>
  )
}
function BookStack(p) {
  return (
    <group {...p}>
      {[['#A8E7FF', 0, 0.62], ['#B2E2FF', 0.13, 0.56], ['#9FC3FF', 0.255, 0.5]].map(([c, y, w], i) => (
        <group key={i} position={[i * 0.03, y, 0]} rotation-y={0.25 - i * 0.18}>
          <mesh geometry={slab(w, 0.42, 0.1, 0.03, 0.015)} rotation-x={Math.PI / 2} material={toy(c, { roughness: 0.35 })} />
          <mesh position={[0.012, 0, 0]} material={toy('#FFF8EC', { roughness: 0.8, clearcoat: 0 })}><boxGeometry args={[w - 0.04, 0.09, 0.4]} /></mesh>
        </group>
      ))}
    </group>
  )
}
export function StudyBot({ face = 'happy', talking, pose = 'read', books = true, robot, ...p }) {
  return (
    <group {...p}>
      <Robot pose={pose} face={face} talking={talking} accent={C.study.accent} eye={C.study.eye} headwear={<><GradCap /><Glasses /></>} {...robot} />
      {books && <BookStack position={[-0.92, 0.05, 0.25]} scale={1.05} />}
      <Marks position={[0.95, 2.45, 0.2]} scale={0.95} color="#FFFFFF" />
    </group>
  )
}

// ---------- Сергек ----------
function Headband() {
  const coral = toy('#FF8F8F', { roughness: 0.75, clearcoat: 0.05, sheen: 1, sheenColor: new THREE.Color('#FFD6D6') })
  return (
    <group position-y={0.4} rotation-x={-0.1}>
      <mesh rotation-x={Math.PI / 2} scale={[1, 0.78, 1]} material={coral}><torusGeometry args={[0.6, 0.085, 14, 64]} /></mesh>
      {/* Алдындағы гантель белгісі */}
      <group position={[0, 0, 0.47]} rotation-x={0.1}>
        <mesh rotation-z={Math.PI / 2} material={toy('#FFFFFF')}><cylinderGeometry args={[0.018, 0.018, 0.2, 10]} /></mesh>
        {[-1, 1].map(sx => <mesh key={sx} position-x={sx * 0.09} rotation-z={Math.PI / 2} material={toy('#FFFFFF')}><cylinderGeometry args={[0.05, 0.05, 0.04, 16]} /></mesh>)}
      </group>
      {[-0.05, 0.05].map(dy => <mesh key={dy} position-y={dy} rotation-x={Math.PI / 2} scale={[1.005, 0.785, 1]} material={toy('#FFC2C2', { roughness: 0.8, clearcoat: 0 })}><torusGeometry args={[0.66, 0.018, 8, 64]} /></mesh>)}
    </group>
  )
}
function SportSuit() {
  const mint = toy('#7FE8C8', { roughness: 0.45, clearcoat: 0.3 })
  const white = toy('#FFFFFF', { roughness: 0.35 })
  return (
    <group scale={[1, 1, 0.84]}>
      {/* Куртка (алды ашық, ақ футболка мен жүрек көрініп тұр) */}
      <mesh geometry={bodyPart(-0.12, 0.36, 1.05, 0.55, Math.PI * 2 - 1.1, 'jacket')} material={mint} />
      {/* Ақ жолақтар */}
      {[-1, 1].map(sx => <mesh key={sx} geometry={bodyPart(-0.11, 0.34, 1.07, sx > 0 ? 0.55 : Math.PI * 2 - 0.62, 0.07, 'stripe' + sx)} material={white} />)}
      {/* Шорты */}
      <mesh geometry={bodyPart(-0.4, -0.16, 1.06, 0, Math.PI * 2, 'shorts')} material={mint} />
      <mesh position-y={-0.16} rotation-x={Math.PI / 2} material={white}><torusGeometry args={[0.47, 0.02, 8, 48]} /></mesh>
    </group>
  )
}
function Whistle() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 3) * 0.12 })
  return (
    <group>
      <mesh geometry={tube([[-0.24, 0.36, 0.2], [-0.16, 0.12, 0.38], [0, -0.04, 0.42], [0.16, 0.12, 0.38], [0.24, 0.36, 0.2]], 0.012, 'lanyard')} material={toy('#2B353A', { roughness: 0.5 })} />
      <group ref={g} position={[0.02, -0.1, 0.44]}>
        <mesh rotation-z={Math.PI / 2} material={gold('#F7C23A')}><cylinderGeometry args={[0.055, 0.055, 0.14, 20]} /></mesh>
        <mesh position={[-0.09, 0, 0]} rotation-z={Math.PI / 2} material={gold('#F7C23A')}><boxGeometry args={[0.05, 0.06, 0.05]} /></mesh>
      </group>
    </group>
  )
}
export function PulseBot({ face = 'happy', talking, pose = 'run', cuffs = '#FF8F8F', robot, ...p }) {
  return (
    <group {...p}>
      <Robot pose={pose} face={face} talking={talking} accent={C.sport.accent} eye={C.sport.eye} headwear={<Headband />} front={<><SportSuit /><Whistle /></>} cuffs={cuffs} shoe={{ main: '#7FE8C8', sole: '#FFFFFF' }} {...robot} />
      <Marks position={[0.9, 2.5, 0.2]} scale={0.95} color="#FFFFFF" />
    </group>
  )
}

// ---------- Сезім ----------
function Scarf() {
  const tail = useRef()
  const geo = useMemo(() => new THREE.PlaneGeometry(1.1, 0.3, 24, 4), [])
  const base = useMemo(() => geo.attributes.position.array.slice(), [geo])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], k = (x + 0.55) / 1.1
      pos.setXYZ(i, x, y + Math.sin(t * 3 + k * 5) * 0.06 * k, Math.sin(t * 2.4 + k * 4) * 0.08 * k)
    }
    pos.needsUpdate = true; geo.computeVertexNormals()
  })
  const pink = toy('#A6CFF4', { roughness: 0.7, clearcoat: 0.05, sheen: 1, sheenColor: new THREE.Color('#FFE6FA'), side: THREE.DoubleSide })
  return (
    <group position-y={0.36}>
      <mesh rotation-x={Math.PI / 2} scale={[1, 0.86, 1]} material={pink}><torusGeometry args={[0.31, 0.13, 14, 40]} /></mesh>
      <group ref={tail} position={[0.62, -0.06, 0.16]} rotation={[0, -0.3, -0.25]}><mesh geometry={geo} material={pink} /></group>
      <mesh position={[0.2, -0.16, 0.3]} rotation-z={-0.3} scale={[0.9, 1, 0.5]} material={pink}><capsuleGeometry args={[0.07, 0.16, 6, 12]} /></mesh>
    </group>
  )
}
function FloatingHearts() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((h, i) => { h.position.y = 2.15 + i * 0.35 + Math.sin(clock.elapsedTime * 1.5 + i) * 0.08 }) })
  const line = toy('#FFFFFF', { emissive: '#FFB6E3', emissiveIntensity: 0.4, transparent: true, opacity: 0.85 })
  return (
    <group ref={g}>
      <mesh position={[1.0, 2.15, 0.1]} geometry={heartGeom(0.02, 0.02)} scale={0.36} material={line} />
      <mesh position={[1.25, 2.6, 0]} geometry={heartGeom(0.02, 0.02)} scale={0.2} material={line} />
    </group>
  )
}
export function HeartBot({ face = 'happy', talking, pose = 'meditate', robot, ...p }) {
  return (
    <group {...p}>
      <Robot pose={pose} face={face} talking={talking} accent={C.psy.accent} eye={C.psy.eye} antennaTip="heart" front={<Scarf />} {...robot} />
      <FloatingHearts />
      <Marks position={[1.0, 2.6, 0.1]} scale={0.8} color="#FFFFFF" />
    </group>
  )
}

export const BOT_MODELS = { study: StudyBot, sport: PulseBot, psy: HeartBot }
