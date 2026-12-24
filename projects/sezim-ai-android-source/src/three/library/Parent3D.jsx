// 46–47-блоктар: ата-ана кабинеті — шыны қалқан (белгісімен), қоңыраулы күнтізбе, шыны жүрек, монеталы қалқан.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { memo, toy, slab, glowTex, tube } from './materials'
import { Coin } from './Props'
import { CalendarHeart, GlassHeart } from './Together3D'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const Bob = ({ children, amp = 0.3 }) => { const g = useRef(); useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 0.8) * amp; g.current.position.y = Math.sin(clock.elapsedTime * 1.3) * 0.04 } }); return <group ref={g}>{children}</group> }

const shieldGeo = () => memo('glassShield', () => {
  const s = new THREE.Shape(); s.moveTo(0, 0.78); s.bezierCurveTo(0.3, 0.62, 0.55, 0.62, 0.68, 0.6); s.bezierCurveTo(0.7, 0.05, 0.55, -0.45, 0, -0.82)
  s.bezierCurveTo(-0.55, -0.45, -0.7, 0.05, -0.68, 0.6); s.bezierCurveTo(-0.55, 0.62, -0.3, 0.62, 0, 0.78)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 8, curveSegments: 32 }); g.center(); return g
})
export function Shield({ coin = false, ...p }) {
  return (
    <group {...p}>
      <Bob>
        <mesh geometry={shieldGeo()}><meshPhysicalMaterial color="#8CCBFF" emissive="#3F9BF0" emissiveIntensity={0.2} roughness={0.06} clearcoat={1} transparent opacity={0.88} iridescence={0.5} envMapIntensity={1.3} /></mesh>
        <mesh position-z={0.24} geometry={tube([[-0.26, 0.02, 0], [-0.06, -0.2, 0], [0.3, 0.22, 0]], 0.07, 'shieldCheck')} material={toy('#FFFFFF', { roughness: 0.15 })} />
        {coin && <group position={[0.5, -0.5, 0.35]} scale={0.62}><Coin spin={false} /></group>}
      </Bob>
      {GLOW('#9FD3FF', 2.4, 0.35)}
    </group>
  )
}
function Bell(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 5) * 0.18 * Math.max(0, Math.sin(clock.elapsedTime * 0.8)) })
  return (
    <group {...p}><group ref={g}>
      <mesh position-y={-0.15} material={toy('#FFC233', { roughness: 0.2, metalness: 0.4, clearcoat: 1 })}><cylinderGeometry args={[0.16, 0.36, 0.42, 32, 1, true]} /></mesh>
      <mesh position-y={0.06} scale={[1, 0.8, 1]} material={toy('#FFC233', { roughness: 0.2, metalness: 0.4, clearcoat: 1 })}><sphereGeometry args={[0.16, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position-y={-0.38} rotation-x={Math.PI / 2} material={toy('#F5A623', { roughness: 0.3 })}><torusGeometry args={[0.36, 0.04, 10, 32]} /></mesh>
      <mesh position-y={-0.44} material={toy('#E08A10')}><sphereGeometry args={[0.07, 14, 10]} /></mesh>
    </group></group>
  )
}
export function CalendarBell(p) {
  return <group {...p}><Bob amp={0.25}><CalendarHeart rotation={[0.1, 0.3, 0]} /><Bell position={[0.65, -0.35, 0.4]} scale={0.95} /></Bob></group>
}
export { GlassHeart }
