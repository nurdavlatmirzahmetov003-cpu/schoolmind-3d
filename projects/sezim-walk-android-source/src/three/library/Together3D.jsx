// 24–31-блоктар «Бірге»: екі роботтың шыны жүрек арқылы «қосылуы», шолу карточкаларының 3D белгішелері
// (чат көпіршіктері, микрофон, геймпад, робот, көңіл-күй құтысы, жүрек күнтізбе) — бәрі кодпен.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, slab, heartGeom, starGeom, glowTex } from './materials'
import { EmotionGem, Gamepad, Microphone } from './Props'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>

// ---------- Шыны жүрек ----------
const glassHeart = () => memo('glassHeart', () => {
  const s = new THREE.Shape(); s.moveTo(0, -0.62)
  s.bezierCurveTo(-0.15, -0.45, -0.72, -0.12, -0.72, 0.22); s.bezierCurveTo(-0.72, 0.52, -0.46, 0.66, -0.26, 0.66); s.bezierCurveTo(-0.1, 0.66, 0, 0.55, 0, 0.44)
  s.bezierCurveTo(0, 0.55, 0.1, 0.66, 0.26, 0.66); s.bezierCurveTo(0.46, 0.66, 0.72, 0.52, 0.72, 0.22); s.bezierCurveTo(0.72, -0.12, 0.15, -0.45, 0, -0.62)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.16, bevelSegments: 10, curveSegments: 40 }); g.center(); return g
})
export function GlassHeart({ color = '#5EEAC8', ...p }) {
  const g = useRef(), rays = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (g.current) { g.current.rotation.y = Math.sin(t * 0.8) * 0.35; g.current.position.y = Math.sin(t * 1.3) * 0.06; const b = 1 + Math.max(0, Math.sin(t * 2.4)) ** 6 * 0.06; g.current.scale.setScalar(b) }
    if (rays.current) rays.current.children.forEach((r, i) => { r.material.opacity = 0.45 + (Math.sin(t * 3 - i) + 1) * 0.25 })
  })
  return (
    <group {...p}>
      <group ref={g}>
        <mesh geometry={glassHeart()}><meshPhysicalMaterial color={color} emissive="#22D6B0" emissiveIntensity={0.35} roughness={0.05} clearcoat={1} transparent opacity={0.9} iridescence={0.7} iridescenceIOR={1.4} sheen={0.5} sheenColor="#E8FFFA" envMapIntensity={1.2} /></mesh>
        <mesh position={[-0.28, 0.32, 0.26]} rotation-z={0.6} scale={[1, 0.5, 0.4]}><sphereGeometry args={[0.12, 16, 10]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.75} /></mesh>
      </group>
      <group ref={rays} position-y={0.95}>{[-0.5, 0, 0.5].map((a, i) => <mesh key={i} position={[Math.sin(a) * 0.35, Math.cos(a) * 0.2, 0]} rotation-z={-a}><capsuleGeometry args={[0.025, 0.2, 4, 8]} /><meshBasicMaterial color="#FFFFFF" transparent toneMapped={false} /></mesh>)}</group>
      {GLOW('#9CFFE8', 3.2, 0.5)}
      <mesh position-y={-1.25} rotation-x={-Math.PI / 2}><circleGeometry args={[0.9, 48]} /><meshBasicMaterial map={glowTex()} color="#BDEBFF" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>
  )
}

// ---------- 24: Жұптасу сахнасы ----------
export function PairScene({ joined = false, jumpKey = 0, onPoke }) {
  return (
    <>
      <group position={[-2.55, 0, 0]} rotation-y={0.5}>
        <Robot pose={joined ? 'cheer' : 'reach'} face="happy" scale={1.08} shadow jumpKey={jumpKey} onPoke={onPoke} />
      </group>
      <group position={[0.85, 0, 0]} rotation-y={-0.5}>
        <group scale-x={-1}>
          <Robot pose={joined ? 'cheer' : 'reach'} face="happy" scale={1.08} shadow jumpKey={jumpKey} onPoke={onPoke} shell="#DCE7FF" accent="#4F95FF" tip="#5FB0FF" eye="#7FE9FF" />
        </group>
      </group>
      <GlassHeart position={[-0.85, 1.2, 0.35]} scale={0.68} />
    </>
  )
}

// ---------- Шолу белгішелері ----------
const bubbleGeo = () => memo('bubble3', () => {
  const s = new THREE.Shape(); const w = 1.1, h = 0.78, r = 0.38
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(-w / 2 + 0.42, -h / 2); s.lineTo(-w / 2 + 0.18, -h / 2 - 0.22); s.lineTo(-w / 2 + 0.3, -h / 2)
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8, curveSegments: 24 }); g.center(); return g
})
export function ChatBubbles({ colors = ['#A2DCFF', '#7FE3F0'], ...p }) {
  const a = useRef(), b = useRef()
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (a.current) a.current.position.y = 0.3 + Math.sin(t * 1.6) * 0.05; if (b.current) b.current.position.y = -0.25 + Math.sin(t * 1.6 + 1.5) * 0.05 })
  const bub = (c, flip) => (
    <group scale-x={flip ? -1 : 1}>
      <mesh geometry={bubbleGeo()}><meshPhysicalMaterial color={c} roughness={0.12} clearcoat={1} transparent opacity={0.92} iridescence={0.3} /></mesh>
      {[-0.27, 0, 0.27].map(x => <mesh key={x} position={[x, 0.02, 0.2]} material={toy('#FFFFFF', { roughness: 0.2 })}><sphereGeometry args={[0.075, 16, 12]} /></mesh>)}
    </group>
  )
  return <group {...p}><group ref={a} position={[-0.32, 0.3, -0.2]}>{bub(colors[0])}</group><group ref={b} position={[0.38, -0.25, 0.2]}>{bub(colors[1], true)}</group></group>
}
export function Jar({ gems = ['joy', 'anger', 'surprise', 'calm', 'sadness'], ...p }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.6) * 0.25 })
  const pos = [[-0.26, -0.3, 0.12], [0.26, -0.18, 0.15], [0.02, 0.12, 0.05], [-0.2, 0.18, -0.15], [0.24, 0.2, -0.1]]
  return (
    <group {...p} ref={g}>
      <mesh><cylinderGeometry args={[0.72, 0.68, 1.5, 48, 1, true]} /><meshPhysicalMaterial color="#E2F4FF" roughness={0.05} clearcoat={1} transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} iridescence={0.4} /></mesh>
      <mesh position-y={-0.76} material={toy('#D3EFFF', { roughness: 0.2, transparent: true, opacity: 0.7 })}><cylinderGeometry args={[0.68, 0.66, 0.05, 48]} /></mesh>
      <mesh position-y={0.84} material={toy('#86CAF2', { roughness: 0.3 })}><cylinderGeometry args={[0.6, 0.62, 0.2, 48]} /></mesh>
      <mesh position-y={0.76} rotation-x={Math.PI / 2} material={toy('#A6DBFA')}><torusGeometry args={[0.66, 0.05, 10, 48]} /></mesh>
      <mesh position={[0, 1.1, 0]} geometry={heartGeom(0.07, 0.05)} scale={0.42} material={toy('#FF9CCB', { emissive: '#FF6FB0', emissiveIntensity: 0.4 })} />
      {gems.map((e, i) => <EmotionGem key={i} emotion={e} spin={false} glow={false} position={pos[i]} scale={0.42} />)}
      {GLOW('#DCF1FF', 2.6, 0.35)}
    </group>
  )
}
export function CalendarHeart(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(1.5, 1.4, 0.3, 0.2, 0.08)} material={toy('#EDF8FF', { roughness: 0.3 })} />
      <mesh position={[0, 0.5, 0.06]} geometry={slab(1.5, 0.42, 0.34, 0.18, 0.08)} material={toy('#6CC2F5', { roughness: 0.3 })} />
      {[-0.42, 0.42].map(x => <mesh key={x} position={[x, 0.78, 0.05]} material={toy('#4FAAE0', { roughness: 0.3, metalness: 0.2 })}><torusGeometry args={[0.1, 0.035, 8, 20]} /></mesh>)}
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[-0.48 + (i % 4) * 0.32, 0.08 - Math.floor(i / 4) * 0.32, 0.2]} geometry={slab(0.22, 0.2, 0.05, 0.05, 0.02)} material={toy('#CFEDFF', { roughness: 0.4 })} />)}
      <mesh position={[0.32, -0.36, 0.26]} geometry={heartGeom(0.1, 0.07)} scale={0.55} material={toy('#FF79B8', { emissive: '#FF4FA0', emissiveIntensity: 0.35 })} />
    </group>
  )
}
export { Gamepad, Microphone }
