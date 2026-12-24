// 53-блок: EQ ойындар әлемінің 3D картасы — ұшып жүрген аралдар, сарқырамалар, көпірлер,
// 7 белгі (портал, кристалл үңгір, детектив мұнарасы, эмпатия ғибадатханасы, шыны зертхана, құпия сандық, эмоция бағы),
// ортада көрсеткіштері бар робот. DOM белгілері (pin) 3D нүктелерге проекциямен жабысады.
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, slab, heartGeom, glowTex, tube } from './materials'
import { Island, Cloud, Sparkle } from './Props'
import { Grass, Flower } from './Calm3D'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const stone = () => toy('#BED0DD', { roughness: 0.8, clearcoat: 0.05, envMapIntensity: 0.4 })
const stoneD = () => toy('#9CB4C4', { roughness: 0.85, clearcoat: 0, envMapIntensity: 0.35 })

export const SPOTS = [
  { id: 'escape', name: 'Қашу бөлмесі', pos: [-3.6, 1.0, -2.4], pin: [-3.6, 3.3, -2.4] },
  { id: 'world3d', name: 'Эмоциялар әлемі', pos: [0, 0.9, -3.4], pin: [0, 3.0, -3.4] },
  { id: 'detective', name: 'Детектив мұнарасы', pos: [3.7, 1.0, -2.6], pin: [3.7, 4.2, -2.6] },
  { id: 'empathy', name: 'Эмпатия квесті', pos: [-3.9, 0.2, 0.6], pin: [-3.9, 2.3, 0.6] },
  { id: 'mixer', name: 'Шыны зертхана', pos: [3.6, 0.2, 0.4], pin: [3.6, 2.4, 0.4] },
  { id: 'mystery', name: 'Құпия сандық', pos: [-2.6, -0.6, 3.0], pin: [-2.6, 0.9, 3.0] },
  { id: 'garden', name: 'Эмоция бағы', pos: [2.6, -0.6, 3.0], pin: [2.6, 1.9, 3.0] },
]

function Portal(p) {
  const r = useRef()
  useFrame(({ clock }) => { if (r.current) r.current.rotation.z = clock.elapsedTime * 1.4 })
  const arch = memo('portalArch', () => { const pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * (i / 40); pts.push(new THREE.Vector3(Math.cos(a) * 1.0, 1.0 + Math.sin(a) * 1.0, 0)) } pts.unshift(new THREE.Vector3(1, 0, 0)); pts.push(new THREE.Vector3(-1, 0, 0)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.22, 12, false) })
  return (
    <group {...p}>
      <mesh geometry={arch} material={stone()} />
      {[0.15, 0.6, 1.2, 1.7].map((y, i) => <mesh key={i} position={[(i % 2 ? 1 : -1) * (i < 2 ? 1 : 0.62), y + (i > 1 ? 0.15 : 0), 0.18]} material={neon('#FFB86B', 1.6)}><sphereGeometry args={[0.06, 10, 8]} /></mesh>)}
      <group ref={r} position={[0, 1.0, 0]}>{[0.85, 0.65, 0.45, 0.25].map((rad, i) => <mesh key={i} rotation-z={i}><torusGeometry args={[rad, 0.07, 10, 48, Math.PI * 1.6]} /><meshStandardMaterial color={['#8CD1FF', '#7FC8FF', '#A8D5FF', '#FFFFFF'][i]} emissive={['#5CBFFF', '#4FA8FF', '#7BC2FF', '#FFFFFF'][i]} emissiveIntensity={1.3} toneMapped={false} /></mesh>)}</group>
      <mesh position={[0, 2.15, 0.1]} material={neon('#FFD08A', 1.4)}><torusGeometry args={[0.16, 0.035, 8, 24]} /></mesh>
      {GLOW('#8CD1FF', 3, 0.5, { position: [0, 1, 0.2] })}
      {[0, 1, 2].map(i => <mesh key={'s' + i} position={[0, 0.06 + i * 0.1, 0.5 + i * 0.25]} geometry={slab(1.4 - i * 0.1, 0.1, 0.3, 0.04, 0.02)} material={stoneD()} />)}
    </group>
  )
}
function CrystalCave(p) {
  const m = (c) => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9 })
  const mats = memo('caveMats', () => [m('#6FC8FF'), m('#9FB4FF'), m('#7FE6FF')])
  return (
    <group {...p}>
      <mesh position-y={0.6} scale={[1.6, 1.0, 1.1]} material={stone()}><sphereGeometry args={[1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0, 0.5, 0.9]} scale={[0.75, 0.7, 0.3]}><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color="#1E3A8A" /></mesh>
      {GLOW('#4FC8FF', 1.8, 0.8, { position: [0, 0.5, 1.05] })}
      {[[-1.1, 0.3, 0.8, 0.9, 0.3], [-0.7, 0.2, 1.1, 0.6, -0.2], [0.9, 0.25, 0.9, 0.8, -0.3], [1.3, 0.2, 0.5, 0.55, 0.4], [0.2, 1.3, 0.3, 0.7, 0], [-0.4, 1.2, 0.2, 0.5, 0.3]].map(([x, y, z, s, rz], i) => <mesh key={i} position={[x, y, z]} rotation-z={rz} scale={[s * 0.35, s, s * 0.35]} material={mats[i % 3]}><octahedronGeometry args={[1, 0]} /></mesh>)}
    </group>
  )
}
function Tower(p) {
  const tel = useRef()
  useFrame(({ clock }) => { if (tel.current) tel.current.rotation.y = Math.sin(clock.elapsedTime * 0.4) * 0.6 })
  return (
    <group {...p}>
      <mesh position-y={1.3} material={stone()}><cylinderGeometry args={[0.75, 0.95, 2.6, 24]} /></mesh>
      {[0.6, 1.4, 2.1].map(y => <mesh key={y} position={[0, y, 0.82]} geometry={slab(0.24, 0.36, 0.08, 0.1, 0.02)} material={neon('#FFD08A', 0.9)} />)}
      <mesh position={[0, 1.3, 0.9]} geometry={slab(0.55, 0.8, 0.06, 0.06, 0.02)} material={toy('#66BBF0', { roughness: 0.4 })} />
      <mesh position={[0, 1.38, 0.95]} material={toy('#FFFFFF')}><torusGeometry args={[0.13, 0.035, 8, 24]} /></mesh>
      <mesh position={[0, 2.75, 0]} material={stoneD()}><cylinderGeometry args={[0.95, 0.85, 0.3, 24]} /></mesh>
      <mesh position={[0, 3.05, 0]} scale={[1, 0.75, 1]} material={toy('#56A9D8', { roughness: 0.3 })}><sphereGeometry args={[0.85, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <group ref={tel} position={[0, 3.35, 0]}><mesh position={[0.4, 0.25, 0]} rotation-z={-0.7} material={toy('#D9A441', { roughness: 0.2, metalness: 0.7 })}><cylinderGeometry args={[0.12, 0.16, 1.1, 16]} /></mesh></group>
    </group>
  )
}
function Temple(p) {
  const h = useRef()
  useFrame(({ clock }) => { if (h.current) h.current.scale.setScalar(0.55 + Math.max(0, Math.sin(clock.elapsedTime * 2.2)) ** 4 * 0.05) })
  return (
    <group {...p}>
      <mesh position-y={0.1} material={toy('#E9F0F7', { roughness: 0.6 })}><cylinderGeometry args={[1.6, 1.7, 0.2, 32]} /></mesh>
      {[-1.25, -0.45, 0.45, 1.25].map((x, i) => <mesh key={i} position={[x, 1.0, -0.4]} material={toy('#E9F0F7', { roughness: 0.5 })}><cylinderGeometry args={[0.13, 0.15, 1.6, 16]} /></mesh>)}
      <mesh position={[0, 1.85, -0.4]} geometry={slab(3.0, 0.22, 0.5, 0.06, 0.03)} material={toy('#EEF3F9', { roughness: 0.5 })} />
      <group ref={h} position={[0, 1.1, -0.35]}><mesh geometry={heartGeom(0.6, 0.2)} position-y={-0.2}><meshStandardMaterial color="#FFC2DA" emissive="#FF8FC0" emissiveIntensity={1.2} toneMapped={false} /></mesh></group>
      {GLOW('#FFB3D6', 2.4, 0.5, { position: [0, 1.0, -0.2] })}
      {[-0.7, 0.7].map(x => <mesh key={x} position={[x, 0.32, 0.5]} geometry={slab(0.9, 0.24, 0.4, 0.1, 0.04)} material={toy('#DDEAF5', { roughness: 0.6 })} />)}
    </group>
  )
}
function GlassLab(p) {
  return (
    <group {...p}>
      <mesh position-y={0.25} material={stone()}><cylinderGeometry args={[1.45, 1.55, 0.5, 32]} /></mesh>
      <mesh position-y={0.5}><sphereGeometry args={[1.3, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#DFF3FF" roughness={0.05} clearcoat={1} transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI; return <mesh key={i} position-y={0.5} rotation-y={a}><torusGeometry args={[1.3, 0.025, 6, 40, Math.PI]} /><meshStandardMaterial color="#A6D7F5" /></mesh> })}
      <group position={[0, 1.15, 0.9]}><mesh material={toy('#B9F5FF', { emissive: '#4FE3F0', emissiveIntensity: 0.9 })}><coneGeometry args={[0.18, 0.32, 20]} /></mesh>{GLOW('#7FF0FF', 1.0, 0.7)}</group>
      <mesh position={[0, 0.8, 1.2]} geometry={slab(0.4, 0.55, 0.06, 0.15, 0.02)} material={neon('#FFD08A', 0.8)} />
    </group>
  )
}
function Chest(p) {
  const lid = useRef()
  useFrame(({ clock }) => { if (lid.current) lid.current.rotation.x = -0.12 - Math.max(0, Math.sin(clock.elapsedTime * 0.8)) * 0.25 })
  const gold = toy('#F2C14E', { roughness: 0.25, metalness: 0.6, clearcoat: 1 })
  return (
    <group {...p}>
      <mesh position-y={0.35} geometry={slab(1.3, 0.7, 0.85, 0.08, 0.04)} material={toy('#66BBF0', { roughness: 0.4 })} />
      <group ref={lid} position={[0, 0.7, -0.42]}><mesh position={[0, 0.0, 0.42]} rotation-z={Math.PI / 2} scale={[1, 1, 1]} material={toy('#7BC6F5', { roughness: 0.4 })}><cylinderGeometry args={[0.42, 0.42, 1.3, 24, 1, false, 0, Math.PI]} /></mesh></group>
      {[-0.5, 0.5].map(x => <mesh key={x} position={[x, 0.55, 0.0]} geometry={slab(0.1, 1.0, 0.9, 0.03, 0.01)} material={gold} />)}
      <mesh position={[0, 0.62, 0.45]} geometry={slab(0.24, 0.3, 0.08, 0.06, 0.02)} material={gold} />
      {GLOW('#FFE08A', 1.8, 0.45, { position: [0, 0.9, 0.3] })}
    </group>
  )
}
function BlossomTree(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.015 })
  return (
    <group {...p} ref={g}>
      <mesh geometry={tube([[0, 0, 0], [0.1, 0.8, 0], [-0.05, 1.5, 0.05], [0.1, 2.0, 0]], 0.2, 'blossomTrunk')} material={toy('#8A6248', { roughness: 0.9, clearcoat: 0 })} />
      {[[0, 2.4, 0, 0.9], [-0.8, 2.1, 0.2, 0.7], [0.8, 2.2, -0.1, 0.75], [-0.3, 2.9, -0.1, 0.65], [0.5, 2.8, 0.3, 0.6]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} material={toy(['#FFB3D6', '#FF9CCB', '#FFC8E2'][i % 3], { roughness: 0.7, sheen: 0.5, sheenColor: new THREE.Color('#FFFFFF') })}><icosahedronGeometry args={[r, 2]} /></mesh>)}
      <mesh position={[1.2, 0.03, 0.6]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.7, 32]} /><meshPhysicalMaterial color="#7FC8F0" roughness={0.05} clearcoat={1} /></mesh>
      {[[-1.1, 0.5], [-0.8, 0.9], [1.6, -0.2], [0.5, 1.0]].map(([x, z], i) => <Flower key={i} position={[x, 0, z]} color={['#FF9CCB', '#9CCEF4', '#FFE08A', '#8CC5F0'][i]} scale={1.4} />)}
    </group>
  )
}
function Signpost({ dir = 1, ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.5} material={toy('#8A6248', { roughness: 0.8 })}><cylinderGeometry args={[0.05, 0.06, 1.0, 10]} /></mesh>
      <group position-y={0.95} rotation-y={dir * 0.4}>
        <mesh geometry={slab(0.7, 0.26, 0.08, 0.1, 0.03)} material={toy('#66BBF0', { roughness: 0.35 })} />
        <mesh position={[dir * 0.05, 0, 0.06]} rotation-z={dir > 0 ? -Math.PI / 2 : Math.PI / 2} material={toy('#FFFFFF')}><coneGeometry args={[0.08, 0.2, 3]} /></mesh>
      </group>
    </group>
  )
}
function Waterfall(p) {
  const m = useRef()
  useFrame(({ clock }) => { if (m.current) m.current.material.map && (m.current.material.map.offset.y = -clock.elapsedTime * 0.6) })
  const tex = memo('fallTex', () => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); for (let y = 0; y < 256; y += 4) { g.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.5})`; g.fillRect(Math.random() * 64, y, 6 + Math.random() * 18, 3) } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t })
  return <mesh ref={m} {...p}><planeGeometry args={[0.55, 2.4]} /><meshBasicMaterial map={tex} color="#BFE6FF" transparent opacity={0.85} depthWrite={false} toneMapped={false} /></mesh>
}

// Белгілерді DOM-ға проекциялау
function Pins({ pinRefs }) {
  const { camera, size } = useThree(), v = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    SPOTS.forEach((s, i) => {
      const el = pinRefs.current[i]; if (!el) return
      v.set(...s.pin).project(camera)
      el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`
    })
  })
  return null
}

export default function WorldMapScene({ pinRefs, onPick, active }) {
  const hover = (id) => (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }
  const out = () => { document.body.style.cursor = '' }
  const pick = (id) => (e) => { e.stopPropagation(); onPick?.(id) }
  const L = { escape: Portal, world3d: CrystalCave, detective: Tower, empathy: Temple, mixer: GlassLab, mystery: Chest, garden: BlossomTree }
  return (
    <>
      <fog attach="fog" args={['#DCE6FF', 20, 40]} />
      <directionalLight position={[5, 9, 6]} intensity={1.1} color="#FFF4E2" />
      {/* Негізгі аралдар */}
      <group scale={[3.4, 2.2, 3.0]} position={[0, -1.2, 0]}><Island sprouts={false} top="#9ED67E" /></group>
      <group scale={[1.9, 1.6, 1.6]} position={[-3.6, -0.15, -2.4]}><Island sprouts={false} top="#9ED67E" /></group>
      <group scale={[1.8, 1.6, 1.6]} position={[0, -0.25, -3.4]}><Island sprouts={false} top="#9ED67E" /></group>
      <group scale={[1.8, 1.6, 1.6]} position={[3.7, -0.15, -2.6]}><Island sprouts={false} top="#9ED67E" /></group>
      <group scale={[1.6, 1.4, 1.4]} position={[-2.6, -1.4, 3.0]}><Island sprouts={false} top="#9ED67E" /></group>
      <group scale={[1.8, 1.4, 1.5]} position={[2.6, -1.4, 3.0]}><Island sprouts={false} top="#9ED67E" /></group>
      {[[-7, 2.5, -6, 0.6], [6.8, 3.0, -5.5, 0.5], [-6.5, -0.5, 1, 0.45], [7.0, 0, 2, 0.5]].map(([x, y, z, s], i) => <group key={i} position={[x, y, z]} scale={s * 2.2}><Island sprouts={false} top="#9ED67E" /></group>)}
      <Waterfall position={[-1.7, -0.4, -1.4]} rotation-y={0.3} /><Waterfall position={[0.4, -2.3, 3.6]} scale={[1, 0.8, 1]} /><Waterfall position={[1.6, 0.4, -2.6]} scale={0.6} />
      {/* Жолдар мен көпірлер */}
      {[[[-0.5, -0.95, 0.4], [-2.2, -0.2, -1.0], [-3.4, 0.9, -2.0]], [[0, -0.95, 0.2], [0, 0.0, -1.6], [0, 0.9, -3.0]], [[0.5, -0.95, 0.4], [2.2, -0.2, -1.0], [3.5, 0.9, -2.2]], [[-0.6, -1.0, 1.2], [-1.8, -1.0, 2.2], [-2.4, -0.62, 2.8]], [[0.6, -1.0, 1.2], [1.8, -1.0, 2.2], [2.4, -0.62, 2.8]]].map((pts, i) => <mesh key={i} geometry={tube(pts, 0.16, 'mapPath' + i)} scale={[1, 0.15, 1]} material={toy('#EAF1F7', { roughness: 0.7 })} />)}
      {/* Белгілер */}
      {SPOTS.map(s => { const C = L[s.id]; return (
        <group key={s.id} position={s.pos} onClick={pick(s.id)} onPointerOver={hover(s.id)} onPointerOut={out} scale={active === s.id ? 1.08 : 1}>
          <C scale={s.id === 'detective' ? 0.75 : 0.85} />
          {active === s.id && <mesh position-y={0.05} rotation-x={-Math.PI / 2}><torusGeometry args={[1.5, 0.04, 8, 64]} /><meshBasicMaterial color="#A2DCFF" toneMapped={false} /></mesh>}
        </group>
      ) })}
      {/* Орталық алаң мен робот */}
      <mesh position={[0, -0.93, 0.6]} rotation-x={-Math.PI / 2}><circleGeometry args={[1.2, 40]} /><meshStandardMaterial color="#E3ECF3" roughness={0.6} /></mesh>
      <mesh position={[0, -0.92, 0.6]} rotation-x={-Math.PI / 2}><torusGeometry args={[1.2, 0.05, 8, 64]} /><meshBasicMaterial color="#B6E3FF" /></mesh>
      <group position={[0, -0.95, 0.7]} scale={0.7}><Robot pose="wave" face="joy" shadow={false} /></group>
      <Signpost dir={-1} position={[-1.1, -0.95, 0.9]} scale={0.9} /><Signpost dir={1} position={[1.1, -0.95, 0.9]} scale={0.9} />
      {[[-6, 5, -8], [-1, 6, -10], [5, 5.5, -9], [8, 3, -4]].map((p, i) => <Cloud key={i} position={p} scale={1.6} />)}
      {[[-1.8, 2.5, 1], [2.2, 3, 0.5], [0.5, 1.5, 2.4]].map((p, i) => <Sparkle key={i} position={p} scale={0.12} phase={i} />)}
      <Pins pinRefs={pinRefs} />
    </>
  )
}

export const PortalMini = Portal
export const TempleMini = Temple
export const TreeMini = BlossomTree
export const WaterfallMini = Waterfall
