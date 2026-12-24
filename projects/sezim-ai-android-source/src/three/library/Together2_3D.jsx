// 29–31-блоктар: ортақ питомец бөлмесі, көңіл-күй құтысы, «Бірге уақыт» сахнасы — бәрі 3D.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, slab, heartGeom, starGeom, glowTex, tube } from './materials'
import { EmotionGem, Sparkle } from './Props'
import { FluffyRug, Beanbag, StarOrb, ArchWindow, Niche, Food, Ball, BookStack } from './PlayRoom3D'
import { HangingPlant, Monstera } from './PetRoom3D'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const wallM = () => toy('#CEE7F6', { roughness: 0.95, clearcoat: 0, sheen: 0, envMapIntensity: 0.3 })
const floorM = () => toy('#E8F1F8', { roughness: 0.45, clearcoat: 0.2, envMapIntensity: 0.4 })

function Burst({ fire, at = [0, 2, 0], colors = ['#FF7EB6', '#FFB0D8', '#A8DBFF'], heart = true }) {
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = fire.current ? (clock.elapsedTime - fire.current) / 1.4 : 2
    g.current.visible = t >= 0 && t < 1
    g.current.children.forEach((c, i) => { const a = (i / 8) * Math.PI * 2; c.position.set(at[0] + Math.cos(a) * t * 1.1, at[1] + t * 1.2 + Math.sin(a) * 0.25, at[2] + 0.3); c.scale.setScalar(Math.sin(Math.min(1, t) * Math.PI) * 0.45) })
  })
  return <group ref={g}>{Array.from({ length: 8 }, (_, i) => <mesh key={i} geometry={heart ? heartGeom(0.08, 0.05) : starGeom(0.08, 0.05)} material={neon(colors[i % colors.length], 1.5)} />)}</group>
}
function NeonCloud(p) {
  const geo = useMemo(() => memo('neonCloud', () => {
    const pts = []; const lobes = [[-0.55, 0, 0.32], [-0.18, 0.22, 0.4], [0.28, 0.16, 0.36], [0.6, -0.02, 0.26]]
    for (let i = 0; i <= 120; i++) { const t = i / 120, x = -0.85 + t * 1.7; let y = -0.25; lobes.forEach(([cx, cy, r]) => { const d = r * r - (x - cx) ** 2; if (d > 0) y = Math.max(y, cy + Math.sqrt(d)) }); pts.push(new THREE.Vector3(x, y, 0)) }
    pts.push(new THREE.Vector3(0.85, -0.25, 0), new THREE.Vector3(-0.85, -0.25, 0))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 200, 0.035, 8, true)
  }), [])
  return <group {...p}><mesh geometry={geo}><meshStandardMaterial color="#F2FBFF" emissive="#9EE4FF" emissiveIntensity={1.6} toneMapped={false} /></mesh>{GLOW('#9EE4FF', [3, 2, 1], 0.4)}</group>
}

// ================= 29: Ортақ питомец бөлмесі =================
export function SharedPetRoom({ act = null, onPoke, face = 'happy' }) {
  const fire = useRef(0), food = useRef(), ball = useRef(), st = useRef({ t0: -1, kind: null })
  const [pose, setPose] = useState({ p: 'sitCheer', f: face, j: 0 })
  useEffect(() => { if (!act) return; st.current = { t0: -1, kind: act.kind }; setPose(s => ({ ...s, f: 'wow' })) }, [act])
  useFrame(({ clock }) => {
    const s = st.current, t = clock.elapsedTime
    if (s.kind && s.t0 < 0) s.t0 = t
    const k = s.kind ? (t - s.t0) / 1.1 : -1
    if (food.current) food.current.visible = s.kind === 'feed' && k < 1
    if (ball.current) ball.current.visible = s.kind === 'play' && k < 1.6
    if (s.kind === 'feed' && k < 1 && food.current) { const e = k * k * (3 - 2 * k); food.current.position.set(2.2 - 2.2 * e, 2.6 - 0.95 * e + Math.sin(e * Math.PI) * 0.8, 1.6 - 1.0 * e); food.current.scale.setScalar(0.5 * (1 - Math.max(0, k - 0.8) * 5)); food.current.rotation.y = t * 4 }
    if (s.kind === 'play' && k < 1.6 && ball.current) { const x = -2.4 + k * 3; ball.current.position.set(x, 0.35 + Math.abs(Math.sin(k * Math.PI * 2.2)) * 1.2, 0.9); ball.current.rotation.z = -k * 8 }
    if (s.kind && k >= (s.kind === 'play' ? 1.6 : s.kind === 'heart' ? 0 : 1)) {
      st.current = { t0: -1, kind: null }; fire.current = t
      setPose(p => ({ p: 'sitCheer', f: 'joy', j: p.j + 1 })); setTimeout(() => setPose(p => ({ ...p, f: face })), 1500)
    }
  })
  return (
    <>
      <directionalLight position={[-5, 6, 4]} intensity={0.8} color="#FFF3E2" />
      <mesh rotation-x={-Math.PI / 2} material={floorM()}><planeGeometry args={[20, 12]} /></mesh>
      <mesh position={[0, 4, -3.6]} material={wallM()}><planeGeometry args={[20, 8]} /></mesh>
      <ArchWindow position={[0.2, 0.55, -3.5]} scale={0.95} />
      <Niche position={[-3.6, 0.9, -3.55]} scale={1.05} books={false} />
      <group position={[-3.2, 0, -1.4]}><mesh position-y={0.55} geometry={slab(1.6, 1.1, 1.0, 0.12, 0.05)} material={toy('#EBF5FC', { roughness: 0.5 })} /><StarOrb position={[0, 1.12, 0]} scale={1.3} /></group>
      <group position={[3.6, 1.9, -3.4]}><NeonCloud scale={0.9} position={[0, 1.2, 0]} /><mesh geometry={slab(2.0, 0.1, 0.5, 0.04, 0.02)} material={toy('#EBF5FC', { roughness: 0.5 })} />{['#A2D5F5', '#8FD0EA', '#B8E4FF', '#F5B3D2'].map((c, i) => <mesh key={i} position={[-0.5 + i * 0.16, 0.32, 0]} material={toy(c, { roughness: 0.5 })}><boxGeometry args={[0.13, 0.52 - (i % 2) * 0.08, 0.36]} /></mesh>)}</group>
      <Beanbag position={[3.3, 0, -0.6]} pillow={null} scale={1.2} />
      <FluffyRug position={[0, 0, 0.6]} r={2.4} sy={0.45} count={3600} colors={['#E6F5FF', '#D8F0FF', '#F2FAFF', '#CEE9FA']} />
      <Robot pose={pose.p} face={pose.f} jumpKey={pose.j} onPoke={onPoke} position={[0, 0.05, 0.6]} scale={1.15} shadow={false} />
      <group ref={food} visible={false}><Food id="baursak" /></group>
      <group ref={ball} visible={false}><Ball scale={0.6} /></group>
      <Burst fire={fire} at={[0, 2.4, 0.6]} />
      <Sparkle position={[1.6, 3.2, 0]} scale={0.1} phase={1} />
    </>
  )
}

// ================= 30: Көңіл-күй құтысы =================
const jarBody = () => memo('bigJar', () => {
  const pts = [[0, -1.6], [1.15, -1.6], [1.38, -1.4], [1.48, -0.8], [1.48, 0.6], [1.35, 1.15], [1.05, 1.35], [0.98, 1.5], [0.98, 1.62]].map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(60), 72); g.computeVertexNormals(); return g
})
// Құтыдағы тастардың орны (төменнен жоғары қабаттап)
const slotPos = (i) => { const layer = Math.floor(i / 4), k = i % 4, a = k * Math.PI / 2 + layer * 0.7 + 0.4, r = layer % 2 ? 0.72 : 0.62; return [Math.cos(a) * r, -1.05 + layer * 0.78, Math.sin(a) * r * 0.7] }
export function MoodJarScene({ gems = [], dropKey = 0, onPoke }) {
  const drop = useRef(), st = useRef({ key: dropKey, t0: -1 }), fire = useRef(0)
  const shown = gems.slice(-12)
  const last = shown.length - 1
  useFrame(({ clock }) => {
    const s = st.current, t = clock.elapsedTime
    if (s.key !== dropKey) { s.key = dropKey; s.t0 = t }
    if (!drop.current) return
    const k = s.t0 < 0 ? 1 : Math.min(1, (t - s.t0) / 0.9)
    const to = slotPos(last)
    const e = k < 1 ? 1 - Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k) : 1
    drop.current.position.set(to[0], 2.6 + (to[1] - 2.6) * Math.min(1, k * 1.2) + (k < 1 ? (1 - e) * 0.3 : 0), to[2])
    if (k >= 1 && s.t0 > 0) { s.t0 = -1; fire.current = t }
  })
  return (
    <>
      {/* Құты */}
      <group position={[0, 0.1, 0]}>
        <mesh geometry={jarBody()} renderOrder={2}><meshPhysicalMaterial color="#F2FAFF" roughness={0.03} clearcoat={1} transparent opacity={0.16} side={THREE.FrontSide} depthWrite={false} iridescence={0.5} iridescenceIOR={1.3} envMapIntensity={1.4} /></mesh>
        <mesh position-y={1.62} rotation-x={Math.PI / 2} material={toy('#D7F0FF', { roughness: 0.2, transparent: true, opacity: 0.8 })}><torusGeometry args={[1.0, 0.06, 12, 64]} /></mesh>
        <group position-y={1.85}>
          <mesh material={toy('#A2D6F7', { roughness: 0.3, clearcoat: 0.6 })}><cylinderGeometry args={[1.12, 1.12, 0.36, 64]} /></mesh>
          <mesh position-y={0.2} scale={[1, 0.3, 1]} material={toy('#B6E0FA', { roughness: 0.3 })}><sphereGeometry args={[1.08, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
          <mesh position={[0, 0.0, 1.14]} geometry={heartGeom(0.12, 0.04)} scale={0.32} material={neon('#FFD6EF', 1.5)} />
          {GLOW('#FFD3F0', 0.8, 0.35, { position: [0, 0.05, 1.2] })}
        </group>
        {shown.map((g, i) => i === last ? null : <EmotionGem key={i} emotion={g} spin={false} glow={false} position={slotPos(i)} scale={0.74} rotation-y={(i * 0.7) % 1 - 0.5} />)}
        {last >= 0 && <group ref={drop}><EmotionGem emotion={shown[last]} spin={false} glow={false} scale={0.78} /></group>}
        {[[0.5, 1.2], [-0.6, 0.4], [0.2, -0.5], [-0.3, 1.0]].map(([x, y], i) => <Sparkle key={i} position={[x, y, 0.9]} scale={0.07} phase={i} />)}
        <pointLight position={[0, 0, 0.5]} intensity={1.6} distance={4} color="#D8EBFF" />
        {GLOW('#D2EBFF', [4.5, 5, 1], 0.2)}
        <Burst fire={fire} at={[0, 1.4, 0]} heart={false} colors={['#FFE08A', '#FFFFFF', '#BDEBFF']} />
      </group>
      <group position={[-2.9, -1.5, 0.4]} rotation-y={0.5}><Robot pose="sitWave" face="happy" scale={0.95} shadow={false} onPoke={onPoke} /></group>
      <group position={[2.55, -1.5, 0.6]} rotation-y={-0.55}><Robot pose="cheeks" face="happy" scale={0.72} shadow={false} onPoke={onPoke} /></group>
      <NamePlate position={[2.45, -1.25, 1.55]} rotation={[-0.15, -0.35, 0]} scale={0.75} />
      <mesh position={[0, -1.52, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[4.5, 48]} /><meshBasicMaterial map={glowTex()} color="#CCECFF" transparent opacity={0.55} depthWrite={false} /></mesh>
    </>
  )
}

// ================= 31: Бірге уақыт =================
function TimerOrb({ running }) {
  const ring = useRef(), ticks = useRef()
  useFrame(({ clock }, dt) => {
    if (ring.current) ring.current.rotation.z += dt * (running ? 0.6 : 0.12)
    if (ticks.current) ticks.current.children.forEach((c, i) => { c.material.opacity = 0.35 + (Math.sin(clock.elapsedTime * (running ? 3 : 1) - i * 0.5) + 1) * 0.3 })
  })
  return (
    <group>
      <mesh position-y={-1.25} material={toy('#E2F4FF', { roughness: 0.2, clearcoat: 1 })}><cylinderGeometry args={[1.05, 1.25, 0.42, 64]} /></mesh>
      <mesh position-y={-1.03} rotation-x={-Math.PI / 2} material={neon('#B4E2FF', 1.2)}><torusGeometry args={[1.0, 0.02, 8, 80]} /></mesh>
      <mesh position={[0, -1.22, 1.05]} geometry={slab(0.62, 0.36, 0.06, 0.12, 0.02)} material={toy('#80C9F5', { roughness: 0.3 })} />
      <mesh><sphereGeometry args={[1.18, 64, 48]} /><meshPhysicalMaterial color="#A6DEFF" emissive="#4FAAE0" emissiveIntensity={0.35} roughness={0.05} clearcoat={1} transparent opacity={0.55} iridescence={0.9} iridescenceIOR={1.4} envMapIntensity={1.3} /></mesh>
      <group ref={ticks} position-z={0.95}>{Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 0.82, Math.cos(a) * 0.82, 0]} rotation-z={-a}><capsuleGeometry args={[0.025, i % 3 ? 0.06 : 0.14, 4, 8]} /><meshBasicMaterial color="#FFFFFF" transparent toneMapped={false} /></mesh> })}</group>
      <group ref={ring} rotation={[1.2, 0.3, 0]}><mesh><torusGeometry args={[1.62, 0.025, 8, 120]} /><meshStandardMaterial color="#E9FBFF" emissive="#8FE4FF" emissiveIntensity={1.4} toneMapped={false} /></mesh></group>
      {GLOW('#A6DEFF', 4.2, 0.55)}
    </group>
  )
}
function Laptop(p) {
  return (
    <group {...p}>
      <mesh position-z={-0.55} geometry={slab(1.7, 0.08, 1.1, 0.04, 0.02)} material={toy('#CFE8F7', { roughness: 0.3, metalness: 0.2 })} />
      <group position={[0, 0.04, -0.52]} rotation-x={-0.32}>
        <mesh position-y={0.55} geometry={slab(1.7, 1.1, 0.06, 0.08, 0.02)} material={toy('#C3E2F5', { roughness: 0.3, metalness: 0.2 })} />
        <mesh position={[0, 0.55, 0.09]} geometry={heartGeom(0.1, 0.02)} scale={0.3} material={neon('#FFFFFF', 1.2)} />
      </group>
    </group>
  )
}
function PencilCup(p) {
  return (
    <group {...p}>
      <mesh position-y={0.25} material={toy('#EEF8FF', { roughness: 0.3, transparent: true, opacity: 0.85 })}><cylinderGeometry args={[0.24, 0.22, 0.5, 32, 1, true]} /></mesh>
      {[['#8FD0EA', -0.08, 0.2], ['#F5B3D2', 0.06, -0.15], ['#FFC66B', 0.1, 0.1]].map(([c, x, r], i) => <mesh key={i} position={[x, 0.55, (i - 1) * 0.06]} rotation-z={r} material={toy(c, { roughness: 0.4 })}><cylinderGeometry args={[0.035, 0.035, 0.75, 10]} /></mesh>)}
    </group>
  )
}
export function TimeScene({ running = true, onPoke }) {
  return (
    <>
      <directionalLight position={[-5, 6, 4]} intensity={0.8} color="#FFF3E2" />
      <mesh position={[0, 3.5, -4]} material={wallM()}><planeGeometry args={[24, 10]} /></mesh>
      <ArchWindow position={[-5.0, -0.6, -3.9]} scale={1.05} />
      <HangingPlant position={[-6.5, 4.2, -2.5]} scale={2.2} />
      <group position={[5.0, 1.6, -3.5]}>
        {[0, 1.1].map(y => <mesh key={y} position-y={y} geometry={slab(2.6, 0.12, 0.6, 0.04, 0.02)} material={toy('#EBF5FC', { roughness: 0.5 })} />)}
        <mesh position={[-0.3, 1.45, 0]} material={toy('#FFF2D8', { emissive: '#FFD9A0', emissiveIntensity: 1 })}><sphereGeometry args={[0.32, 32, 24]} /></mesh>{GLOW('#FFE0A6', 2, 0.6, { position: [-0.3, 1.45, 0.2] })}
        {['#A2D5F5', '#8FD0EA', '#B8E4FF'].map((c, i) => <mesh key={i} position={[-0.6 + i * 0.16, 0.36, 0]} material={toy(c, { roughness: 0.5 })}><boxGeometry args={[0.13, 0.5, 0.4]} /></mesh>)}
        <mesh position={[0.65, 0.38, 0.1]} geometry={starGeom(0.2, 0.12)} scale={0.9} material={toy('#FFF0C8', { roughness: 0.7 })} />
        <HangingPlant position={[1.0, 1.2, 0]} scale={1.8} />
      </group>
      {/* Үстел */}
      <mesh position={[0, -1.88, -1.4]} geometry={slab(16, 0.25, 4.2, 0.2, 0.08)} material={toy('#F1F8FD', { roughness: 0.25, clearcoat: 0.6 })} />
      <group position={[0, 0.25, 0]}><TimerOrb running={running} /></group>
      <group position={[-3.3, -1.95, 0.6]} rotation-y={0.45}><Robot pose="cheeks" face="happy" scale={1.15} shadow={false} onPoke={onPoke} /></group>
      <group position={[3.25, -1.95, 0.6]} rotation-y={-0.45}><Robot pose="cheeks" face="happy" scale={1.15} shadow={false} onPoke={onPoke} /></group>
      <group position={[-1.55, -1.62, 1.2]} rotation-y={0.2}><Robot pose="sitWave" face="happy" scale={0.42} shadow={false} onPoke={onPoke} /></group>
      <BookStack position={[-5.2, -1.62, 1.0]} rotation-y={0.2} scale={1.25} colors={['#8FB4F0', '#9CD3F5']} />
      <PencilCup position={[-4.6, -1.2, 0.4]} />
      <Laptop position={[5.0, -1.6, 0.9]} rotation-y={-0.5} />
    </>
  )
}

// Кішкентай «Lumi» тақтайшасы (canvas жазу)
const plateTex = (text) => memo('plate|' + text, () => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d')
  g.fillStyle = '#F9FDFF'; g.fillRect(0, 0, 512, 160)
  g.fillStyle = '#5EEAC8'; g.beginPath(); g.moveTo(96, 112); g.bezierCurveTo(50, 84, 54, 46, 78, 46); g.bezierCurveTo(88, 46, 96, 54, 96, 62); g.bezierCurveTo(96, 54, 104, 46, 114, 46); g.bezierCurveTo(138, 46, 142, 84, 96, 112); g.fill()
  g.fillStyle = '#14262F'; g.font = '800 84px "Noto Sans", system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText(text, 160, 84)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
})
export function NamePlate({ text = 'Lumi', ...p }) {
  return (
    <group {...p}>
      <mesh geometry={slab(1.3, 0.42, 0.12, 0.12, 0.04)} material={toy('#EFF9FF', { roughness: 0.3 })} />
      <mesh position-z={0.17}><planeGeometry args={[1.18, 0.37]} /><meshStandardMaterial map={plateTex(text)} roughness={0.4} /></mesh>
    </group>
  )
}
