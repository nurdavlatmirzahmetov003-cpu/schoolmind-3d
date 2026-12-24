// 51–52-блоктар: Баптау — құлыпты қалқан мен бұлттар, бұлтқа жүктелетін деректер қоры, бұлтты папка, Gemini жұлдызы, ноутбук.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { memo, toy, slab, glowTex, tube } from './materials'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const Bob = ({ children, amp = 0.3 }) => { const g = useRef(); useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 0.7) * amp; g.current.position.y = Math.sin(clock.elapsedTime * 1.3) * 0.04 } }); return <group ref={g}>{children}</group> }
const cloudM = () => toy('#F1FAFF', { roughness: 0.6, clearcoat: 0.2, sheen: 0.5, sheenColor: new THREE.Color('#DEF3FF') })
export function CloudPuff(p) { return <group {...p}>{[[0, 0, 0.42], [0.42, -0.06, 0.32], [-0.42, -0.08, 0.3], [0.15, 0.22, 0.3]].map(([x, y, r], i) => <mesh key={i} position={[x, y, 0]} material={cloudM()}><sphereGeometry args={[r, 24, 18]} /></mesh>)}</group> }

const shieldGeo = () => memo('lockShield', () => {
  const s = new THREE.Shape(); s.moveTo(0, 0.78); s.bezierCurveTo(0.3, 0.62, 0.55, 0.62, 0.68, 0.6); s.bezierCurveTo(0.7, 0.05, 0.55, -0.45, 0, -0.82); s.bezierCurveTo(-0.55, -0.45, -0.7, 0.05, -0.68, 0.6); s.bezierCurveTo(-0.55, 0.62, -0.3, 0.62, 0, 0.78)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 6, curveSegments: 32 }); g.center(); return g
})
export function LockShield(p) {
  return (
    <group {...p}><Bob amp={0.25}>
      <mesh geometry={shieldGeo()} material={toy('#8CCCF5', { roughness: 0.2, clearcoat: 1 })} />
      <mesh position-z={0.22} scale={0.78} geometry={shieldGeo()}><meshPhysicalMaterial color="#C8EAFF" roughness={0.1} clearcoat={1} transparent opacity={0.9} /></mesh>
      <group position={[0, -0.08, 0.36]}>
        <mesh geometry={slab(0.42, 0.34, 0.12, 0.06, 0.02)} material={toy('#66BBF0', { roughness: 0.25 })} />
        <mesh position-y={0.2} material={toy('#A2D5F5', { roughness: 0.25, metalness: 0.3 })}><torusGeometry args={[0.13, 0.035, 10, 24, Math.PI]} /></mesh>
        <mesh position-z={0.07} material={toy('#EEF8FF')}><sphereGeometry args={[0.045, 12, 10]} /></mesh>
      </group>
    </Bob><CloudPuff position={[-0.75, -0.55, 0.3]} scale={0.6} />{GLOW('#C2E8FF', 2.4, 0.3)}</group>
  )
}
function UpArrow(p) {
  return <group {...p}><mesh position-y={-0.08} material={toy('#66BBF0', { roughness: 0.25 })}><cylinderGeometry args={[0.06, 0.06, 0.28, 16]} /></mesh><mesh position-y={0.12} material={toy('#66BBF0', { roughness: 0.25 })}><coneGeometry args={[0.15, 0.18, 20]} /></mesh></group>
}
export function DataStack(p) {
  return (
    <group {...p}><Bob amp={0.25}>
      {[0, 1, 2].map(i => (
        <group key={i} position-y={-0.45 + i * 0.36}>
          <mesh material={toy(['#7BC6F5', '#9CD5F8', '#B6E0FA'][i], { roughness: 0.25, clearcoat: 1 })}><cylinderGeometry args={[0.6, 0.6, 0.3, 48]} /></mesh>
          <mesh position-y={0.152} rotation-x={-Math.PI / 2} material={toy('#D6EFFF', { roughness: 0.2 })}><circleGeometry args={[0.58, 48]} /></mesh>
        </group>
      ))}
      <group position={[0.55, -0.35, 0.45]} scale={0.7}><CloudPuff /><UpArrow position={[0.02, 0.02, 0.45]} /></group>
    </Bob></group>
  )
}
export function CloudFolder(p) {
  return (
    <group {...p}><Bob amp={0.3}>
      <mesh position={[0, 0.1, -0.08]} geometry={slab(1.3, 0.95, 0.12, 0.12, 0.04)} material={toy('#66BBF0', { roughness: 0.3 })} />
      <mesh position={[-0.35, 0.6, -0.08]} geometry={slab(0.55, 0.2, 0.12, 0.08, 0.03)} material={toy('#66BBF0', { roughness: 0.3 })} />
      <mesh position={[0, -0.02, 0.06]} rotation-x={-0.12} geometry={slab(1.3, 0.85, 0.1, 0.12, 0.04)} material={toy('#9CD5F8', { roughness: 0.25, clearcoat: 1 })} />
      <CloudPuff position={[0.1, 0.0, 0.25]} scale={0.55} />
    </Bob></group>
  )
}
const starShape4 = () => memo('gemStar', () => {
  const s = new THREE.Shape(); const pts = 4
  for (let i = 0; i <= pts * 2; i++) { const a = (i / (pts * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.16 : 0.7; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (!i) s.moveTo(x, y); else s.quadraticCurveTo(Math.cos(a - Math.PI / 8) * r * 0.35, Math.sin(a - Math.PI / 8) * r * 0.35, x, y) }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 6, curveSegments: 16 }); g.center(); return g
})
export function GeminiStar(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.5; g.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2) * 0.03) } })
  return <group {...p}><group ref={g}><mesh geometry={starShape4()}><meshPhysicalMaterial color="#8FA8FF" emissive="#6FD5FF" emissiveIntensity={0.35} roughness={0.08} clearcoat={1} iridescence={0.9} iridescenceIOR={1.6} /></mesh></group>{GLOW('#B9ECFF', 2.2, 0.4)}</group>
}
export function Laptop(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(1.1, 0.05, 0.75, 0.05, 0.02)} material={toy('#BCE1F7', { roughness: 0.3, metalness: 0.2 })} />
      <group position={[0, 0.02, -0.36]} rotation-x={-0.35}>
        <mesh position-y={0.36} geometry={slab(1.1, 0.72, 0.05, 0.06, 0.02)} material={toy('#A6D7F5', { roughness: 0.3, metalness: 0.2 })} />
        <group position={[0, 0.36, 0.06]} scale={0.32}><mesh geometry={starShape4()}><meshStandardMaterial color="#E9FBFF" emissive="#8FE3FF" emissiveIntensity={1.2} toneMapped={false} /></mesh></group>
      </group>
    </group>
  )
}
export function FilesHold(p) {
  return (
    <group {...p}>
      {[0, 1, 2].map(i => <mesh key={i} position={[i * 0.05, i * 0.05, -i * 0.04]} geometry={slab(0.8, 0.62, 0.05, 0.06, 0.02)}><meshPhysicalMaterial color={['#9FD0FF', '#B9DEFF', '#D6EBFF'][i]} roughness={0.1} clearcoat={1} transparent opacity={0.85} /></mesh>)}
      <group position={[0.05, 0.02, 0.06]}><mesh geometry={tube([[-0.18, -0.02, 0], [-0.18, 0.08, 0], [0, 0.16, 0], [0.18, 0.08, 0], [0.18, -0.02, 0]], 0.025, 'fhCloud')}><meshStandardMaterial color="#FFFFFF" emissive="#CFF0FF" emissiveIntensity={1} toneMapped={false} /></mesh></group>
    </group>
  )
}
