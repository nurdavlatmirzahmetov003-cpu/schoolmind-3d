// 20-блок: бес көмекші (макет 03-my-pet-04-helpers) — бәрі бір робот ригіне киілетін 3D бөлшектер:
// Orbit (робот), Milo (мысық құлақ + құйрық), Atlas (үкі: қанат, қауырсын, тұмсық), Ember (түлкі: құлақ, жал, құйрық), Nova (мүйіз, жал).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, gold, tube } from './materials'

const soft = (c, o = {}) => toy(c, { roughness: 0.38, clearcoat: 0.4, envMapIntensity: 0.5, ...o })

// ---------- Құлақтар (бас координатасы: төбесі y≈0.56, бүйірі x≈±0.78) ----------
function Ears({ outer, inner, h = 0.5, w = 0.27, x = 0.5, tilt = 0.36, tip = null }) {
  return (
    <>{[-1, 1].map(sx => (
      <group key={sx} position={[sx * x, 0.36, 0.04]} rotation={[-0.08, 0, -sx * tilt]}>
        <mesh position-y={h / 2} scale={[1, 1, 0.55]} material={soft(outer)}><coneGeometry args={[w, h, 32]} /></mesh>
        <mesh position={[0, h * 0.4, w * 0.32]} scale={[0.5, 0.62, 0.25]} material={soft(inner, { roughness: 0.55 })}><coneGeometry args={[w, h, 24]} /></mesh>
        {tip && <mesh position-y={h * 0.92} scale={[1, 1, 0.55]} material={soft(tip)}><coneGeometry args={[w * 0.32, h * 0.2, 16]} /></mesh>}
      </group>
    ))}</>
  )
}
function Whiskers() {
  return (
    <>{[-1, 1].map(sx => [0.02, -0.06].map((y, i) => (
      <mesh key={sx + '' + i} position={[sx * 0.47, y - 0.06, 0.6]} rotation={[0, -sx * 0.5, sx * (i ? -0.12 : 0.1)]} material={toy('#7FF4E6', { emissive: '#4FE3D3', emissiveIntensity: 0.8 })}>
        <capsuleGeometry args={[0.008, 0.13, 3, 6]} />
      </mesh>
    )))}</>
  )
}
// ---------- Құйрықтар (дене координатасы) ----------
function CatTail({ color = '#A2DCFF' }) {
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.8) * 0.18 })
  return (
    <group position={[-0.32, -0.3, -0.25]} ref={ref}>
      <mesh geometry={tube([[0, 0, 0], [-0.35, -0.05, -0.05], [-0.55, 0.15, 0], [-0.52, 0.45, 0.05], [-0.38, 0.55, 0.1]], 0.075, 'catTail')} material={soft(color)} />
      <mesh position={[-0.38, 0.55, 0.1]} material={soft(color)}><sphereGeometry args={[0.075, 16, 12]} /></mesh>
    </group>
  )
}
function FoxTail() {
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.z = 0.2 + Math.sin(clock.elapsedTime * 1.5) * 0.12 })
  const seg = useMemo(() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [-0.3, 0.1, -0.02], [-0.52, 0.36, 0], [-0.6, 0.66, 0.03], [-0.52, 0.9, 0.05]].map(v => new THREE.Vector3(...v))); return Array.from({ length: 16 }, (_, i) => { const t = i / 15, v = c.getPoint(t); return [v.x, v.y, v.z, 0.12 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.17 + (t > 0.85 ? -0.04 : 0)] }) }, [])
  return (
    <group position={[-0.32, -0.32, -0.12]} ref={ref}>
      {seg.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[1, 1.1, 0.9]} material={soft(i >= seg.length - 4 ? '#FFF6EE' : '#E8743B', { roughness: 0.6 })}><sphereGeometry args={[r, 24, 18]} /></mesh>)}
    </group>
  )
}
function Ruff() {
  return (
    <group position-y={0.34}>
      {Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return (
        <mesh key={i} position={[Math.sin(a) * 0.32, -0.02, Math.cos(a) * 0.29]} rotation={[Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25]} material={soft('#FFF4EA', { roughness: 0.65 })}><coneGeometry args={[0.1, 0.24, 12]} /></mesh>
      ) })}
    </group>
  )
}
// ---------- Үкі ----------
const featherShape = () => memo('featherWing', () => {
  const s = new THREE.Shape(); s.moveTo(0, 0.1)
  s.bezierCurveTo(0.2, 0.18, 0.42, 0.02, 0.5, -0.3)
  s.quadraticCurveTo(0.44, -0.36, 0.38, -0.32); s.quadraticCurveTo(0.36, -0.44, 0.27, -0.42)
  s.quadraticCurveTo(0.22, -0.52, 0.14, -0.46); s.quadraticCurveTo(0.04, -0.4, 0, 0.1)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 24 }); g.center(); return g
})
function OwlWings() {
  const L = useRef(), R = useRef()
  useFrame(({ clock }) => { const a = Math.sin(clock.elapsedTime * 3) * 0.12; if (R.current) R.current.rotation.z = 0.15 + a; if (L.current) L.current.rotation.z = 0.15 + a })
  const wing = (<>
    <mesh geometry={featherShape()} material={soft('#9CD9FF')} />
    <mesh geometry={featherShape()} position={[0.02, 0.05, 0.05]} scale={0.7} material={soft('#C9EAFF')} />
  </>)
  return (
    <>
      <group ref={R} position={[0.5, 0.02, 0.02]} rotation-y={-0.5}><group position={[0.18, -0.1, 0]}>{wing}</group></group>
      <group scale-x={-1}><group ref={L} position={[0.5, 0.02, 0.02]} rotation-y={-0.5}><group position={[0.18, -0.1, 0]}>{wing}</group></group></group>
    </>
  )
}
function OwlTufts() {
  return (
    <>{[-1, 1].map(sx => (
      <group key={sx} position={[sx * 0.38, 0.5, 0]} rotation-z={-sx * 0.75}>
        {[0, 1, 2].map(i => <mesh key={i} position={[(i - 1) * 0.09, 0.14 + (i === 1 ? 0.05 : 0), 0]} rotation-z={(1 - i) * 0.3} scale={[0.5, 1, 0.35]} material={soft(i === 1 ? '#87D2FF' : '#AEE0FF')}><sphereGeometry args={[0.13, 18, 14]} /></mesh>)}
      </group>
    ))}</>
  )
}
function Beak() {
  return <mesh position={[0, -0.12, 0.72]} rotation-x={Math.PI / 2 + 0.35} scale={[1.5, 1.5, 1]} material={toy('#FFB531', { roughness: 0.3, emissive: '#FF9E1A', emissiveIntensity: 0.15 })}><coneGeometry args={[0.07, 0.14, 4]} /></mesh>
}
// ---------- Бірмүйізді ----------
function Horn() {
  const geo = useMemo(() => memo('hornSpiral', () => {
    const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * Math.PI * 7, r = 0.075 * (1 - t) + 0.01; pts.push(new THREE.Vector3(Math.cos(a) * r, t * 0.42, Math.sin(a) * r)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.018, 8, false)
  }), [])
  return (
    <group position={[0.02, 0.5, 0.12]} rotation-x={-0.12}>
      <mesh position-y={0.21} material={toy('#FFE7F6', { roughness: 0.2, clearcoat: 1, iridescence: 0.6 })}><coneGeometry args={[0.08, 0.44, 32]} /></mesh>
      <mesh geometry={geo} material={toy('#9FE6FF', { roughness: 0.2 })} />
      <mesh position-y={0.02} rotation-x={Math.PI / 2} material={gold('#F7CB6A')}><torusGeometry args={[0.085, 0.022, 8, 24]} /></mesh>
    </group>
  )
}
const PASTEL = ['#FF9CCB', '#A6DBFF', '#8FDDFF', '#FFC6E3', '#B9F2E4']
function Mane() {
  return (
    <group position={[0, 0.3, -0.42]}>
      {PASTEL.map((c, i) => <mesh key={c} geometry={tube([[(i - 2) * 0.12, 0.25, 0], [(i - 2) * 0.16, 0.05, -0.12], [(i - 2) * 0.12 - 0.05, -0.25, -0.16], [(i - 2) * 0.08 - 0.12, -0.5, -0.08]], 0.075 - Math.abs(i - 2) * 0.008, 'mane' + i)} material={soft(c)} />)}
    </group>
  )
}
function UniTail() {
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.6) * 0.12 })
  return (
    <group ref={ref} position={[-0.34, -0.25, -0.2]}>
      {PASTEL.slice(0, 4).map((c, i) => <mesh key={c} geometry={tube([[0, 0, 0], [-0.25, 0.05 + i * 0.03, -0.05], [-0.42, 0.3 + i * 0.05, 0], [-0.36, 0.62 + i * 0.04, 0.06 + i * 0.04]], 0.07, 'unitail' + i)} material={soft(c)} />)}
    </group>
  )
}

// ---------- Жиынтық ----------
export const HELPER_KIT = {
  robo: { kind: 'робот' },
  cat: { kind: 'мысық' },
  owl: { kind: 'үкі' },
  fox: { kind: 'түлкі' },
  unicorn: { kind: 'бірмүйізді' },
}
export function HelperBot({ id = 'robo', pose = 'sitWave', ...p }) {
  if (id === 'cat') return <Robot pose={pose} antenna={false} shell="#BBE5FF" accent="#84D2FF" shoe={{ main: '#A2DCFF', sole: '#FF9CC8' }}
    headwear={<><Ears outer="#8CD3FF" inner="#FF9CCB" /><Whiskers /></>} front={<CatTail />} {...p} />
  if (id === 'owl') return <Robot pose={pose} antenna={false} arms={false} shell="#B6E3FF" shoe={{ main: '#FFC23D', sole: '#F5A623' }}
    headwear={<><OwlTufts /><Beak /></>} front={<OwlWings />} {...p} />
  if (id === 'fox') return <Robot pose={pose} antenna={false} shell="#FFF3EA" accent="#E8743B" shoe={{ main: '#8A4B2E', sole: '#F6DCC6' }}
    headwear={<Ears outer="#E8743B" inner="#FFF1E4" h={0.5} w={0.26} x={0.44} tilt={0.28} tip="#7A3B22" />} front={<><Ruff /><FoxTail /></>} {...p} />
  if (id === 'unicorn') return <Robot pose={pose} shell="#C3E8FF" accent="#A0DBFF" shoe={{ main: '#B2E2FF', sole: '#FFFFFF' }}
    headwear={<><Ears outer="#ACDFFF" inner="#FF9CCB" h={0.34} w={0.2} x={0.46} tilt={0.42} /><Horn /><Mane /></>} front={<UniTail />} antenna={false} {...p} />
  return <Robot pose={pose} {...p} />
}

// ---------- Баннердегі 3D тісті доңғалақ ----------
const gearGeo = () => memo('gearGeo', () => {
  const s = new THREE.Shape(), n = 8, R = 1, r = 0.8
  for (let i = 0; i < n * 4; i++) {
    const a = (i / (n * 4)) * Math.PI * 2, rad = (i % 4 === 1 || i % 4 === 2) ? R : r
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad
    i ? s.lineTo(x, y) : s.moveTo(x, y)
  }
  s.closePath()
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.36, 0, Math.PI * 2, true); s.holes.push(hole)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 6, curveSegments: 32 }); g.center(); return g
})
export function Gear(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = clock.elapsedTime * 0.35 })
  return (
    <group {...p}>
      <group ref={g}>
        <mesh geometry={gearGeo()}><meshPhysicalMaterial color="#B9CBFF" roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} iridescence={0.35} sheen={0.5} sheenColor="#E4ECFF" transparent opacity={0.92} envMapIntensity={0.8} /></mesh>
      </group>
    </group>
  )
}
