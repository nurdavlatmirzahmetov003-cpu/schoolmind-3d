// 48–50-блоктар: Class Pulse — бағаналы өсу диаграммасы, кітаптар, жүрек-портал (Эмпатия квесті), планшет.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { memo, toy, neon, slab, heartGeom, glowTex, tube } from './materials'
import { Sparkle } from './Props'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const Bob = ({ children, amp = 0.3 }) => { const g = useRef(); useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 0.7) * amp; g.current.position.y = Math.sin(clock.elapsedTime * 1.3) * 0.04 } }); return <group ref={g}>{children}</group> }
const glassM = (c) => memo('tglass|' + c, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.85, emissive: c, emissiveIntensity: 0.15, iridescence: 0.4, envMapIntensity: 1.3 }))

export function GrowthBars(p) {
  const bars = useRef()
  useFrame(({ clock }) => { if (bars.current) bars.current.children.forEach((b, i) => { b.scale.y = 1 + Math.sin(clock.elapsedTime * 1.5 + i) * 0.05 }) })
  return (
    <group {...p}><Bob amp={0.35}>
      <mesh position-y={-0.55} material={toy('#E2F4FF', { roughness: 0.2, clearcoat: 1 })}><cylinderGeometry args={[1.05, 1.15, 0.16, 48]} /></mesh>
      <group ref={bars}>{[0.5, 0.85, 1.15].map((h, i) => <mesh key={i} position={[-0.5 + i * 0.5, -0.47 + h / 2, 0]} geometry={slab(0.36, h, 0.36, 0.06, 0.03)} material={glassM(['#7FD3FF', '#5FB8F5', '#3FA0F0'][i])} />)}</group>
      <mesh geometry={tube([[-0.8, 0.25, 0.2], [-0.3, 0.55, 0.2], [0.2, 0.75, 0.2], [0.7, 1.15, 0.2]], 0.05, 'growArrow')} material={neon('#7FE8F5', 1.2)} />
      <mesh position={[0.78, 1.22, 0.2]} rotation-z={-0.75} material={neon('#7FE8F5', 1.2)}><coneGeometry args={[0.12, 0.24, 16]} /></mesh>
    </Bob>{GLOW('#AEE3FF', 2.6, 0.35)}</group>
  )
}
export function Books(p) {
  return (
    <group {...p}><Bob amp={0.3}>
      {[['#7BC6F5', 0], ['#7FD8F0', 0.32], ['#A2D5F5', 0.62]].map(([c, y], i) => (
        <group key={i} position-y={y - 0.4} rotation-y={(i - 1) * 0.2}>
          <mesh geometry={slab(1.2, 0.28, 0.85, 0.05, 0.02)} material={toy(c, { roughness: 0.35 })} />
          <mesh position={[0.02, 0, 0.01]} geometry={slab(1.12, 0.2, 0.83, 0.02, 0.01)} material={toy('#F8FCFF', { roughness: 0.7 })} />
        </group>
      ))}
      <mesh position={[0.15, 0.55, 0.3]} rotation-x={-0.4} geometry={heartGeom(0.12, 0.05)} scale={0.6} material={toy('#FF8FC8', { roughness: 0.3 })} />
    </Bob></group>
  )
}
export function HeartPortal(p) {
  const h = useRef()
  useFrame(({ clock }) => { if (h.current) h.current.scale.setScalar(0.9 + Math.max(0, Math.sin(clock.elapsedTime * 2.2)) ** 4 * 0.08) })
  const arch = memo('heartArch', () => {
    const pts = []; for (let i = 0; i <= 80; i++) { const t = (i / 80) * Math.PI * 2; pts.push(new THREE.Vector3(16 * Math.sin(t) ** 3 / 16, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16, 0)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.16, 16, true)
  })
  return (
    <group {...p}><Bob amp={0.2}>
      <mesh position-y={-1.05} material={toy('#D2EEFF', { roughness: 0.2, clearcoat: 1 })}><cylinderGeometry args={[1.1, 1.2, 0.2, 48]} /></mesh>
      <mesh position-y={-0.94} rotation-x={-Math.PI / 2} material={neon('#B8DDFF', 1.2)}><torusGeometry args={[0.95, 0.02, 8, 80]} /></mesh>
      <mesh geometry={arch} material={toy('#B6DAF2', { roughness: 0.4 })} />
      <group ref={h} position-z={0.1}><mesh geometry={heartGeom(0.5, 0.25)} scale={1.25} position={[0, -0.1, -0.1]}><meshStandardMaterial color="#FFB8E8" emissive="#FF7FD0" emissiveIntensity={0.9} toneMapped={false} /></mesh></group>
      {[[-1.1, -0.8, 0.2, '#7FE3C8'], [1.1, -0.85, 0.1, '#7FE3C8'], [-0.9, -0.3, -0.2, '#A8DBFF'], [1.0, -0.2, -0.1, '#A8DBFF']].map(([x, y, z, c], i) => <mesh key={i} position={[x, y, z]} rotation-z={i} material={glassM(c)}><octahedronGeometry args={[0.18, 0]} /></mesh>)}
      <Sparkle position={[0.8, 0.9, 0.3]} scale={0.1} /><Sparkle position={[-0.9, 0.6, 0.3]} scale={0.07} phase={2} color="#FFE08A" />
    </Bob>{GLOW('#B6D9FF', 3.2, 0.55)}</group>
  )
}
export function Tablet(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(0.7, 0.9, 0.06, 0.08, 0.02)} material={toy('#7BC6F5', { roughness: 0.3 })} />
      <mesh position-z={0.05} geometry={slab(0.6, 0.78, 0.02, 0.05, 0.01)} material={toy('#A2D5F5', { roughness: 0.2, emissive: '#66BBF0', emissiveIntensity: 0.2 })} />
      <mesh position={[0, 0.02, 0.08]} scale={[0.22, 0.08, 0.22]} rotation-x={Math.PI / 2} material={toy('#EEF8FF')}><coneGeometry args={[1, 1, 4]} /></mesh>
    </group>
  )
}
