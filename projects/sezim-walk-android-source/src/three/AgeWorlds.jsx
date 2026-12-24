// Жас таңдау: үш қалқымалы 3D әлем — 🧸 бала, 🎧 жасөспірім, 🌿 ересек
import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { plastic, glow, shadowTexture, glowTexture } from './kit'

const WORLDS = [
  { id: 'kid', grass: '#ffd2e6', top: '#ffe6f1', rock: '#ffc29a', ring: '#ff6fb0' },
  { id: 'teen', grass: '#B9ECFF', top: '#D6F4FF', rock: '#7CD1FF', ring: '#22b8f0' },
  { id: 'adult', grass: '#a6ead6', top: '#c9f4e6', rock: '#7fb7c9', ring: '#17b3a3' },
]

function KidDecor() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((c, i) => { c.position.y = 1.3 + i * 0.12 + Math.sin(clock.elapsedTime * 1.4 + i) * 0.12 }) })
  return (
    <group>
      <group ref={g}>
        {[['#ff6fb0', -0.45, 0.1], ['#ffd166', 0.05, -0.25], ['#4fd3ff', 0.5, 0.15]].map(([c, x, z], i) => (
          <group key={i} position={[x, 1.3, z]}>
            <mesh scale={[1, 1.15, 1]} material={plastic(c)}><sphereGeometry args={[0.28, 24, 20]} /></mesh>
            <mesh position-y={-0.55} material={plastic('#ffffff')}><cylinderGeometry args={[0.008, 0.008, 0.75, 6]} /></mesh>
          </group>
        ))}
      </group>
      {/* Ойыншық аю */}
      <group position={[0.55, 0.38, 0.55]} scale={0.7}>
        <mesh material={plastic('#e0a36b')}><sphereGeometry args={[0.32, 24, 20]} /></mesh>
        <mesh position-y={0.42} material={plastic('#e0a36b')}><sphereGeometry args={[0.25, 24, 20]} /></mesh>
        {[-1, 1].map(s => <mesh key={s} position={[s * 0.18, 0.62, 0]} material={plastic('#c98a52')}><sphereGeometry args={[0.09, 16, 12]} /></mesh>)}
        <mesh position={[0, 0.38, 0.22]} material={plastic('#f6d2ae')}><sphereGeometry args={[0.1, 16, 12]} /></mesh>
      </group>
      {/* Кәмпит */}
      <group position={[-0.6, 0.3, 0.5]}>
        <mesh position-y={0.25} material={plastic('#ffffff')}><cylinderGeometry args={[0.025, 0.025, 0.5, 8]} /></mesh>
        <mesh position-y={0.58} rotation-x={Math.PI / 2} material={plastic('#ff6fb0')}><torusGeometry args={[0.15, 0.07, 16, 32]} /></mesh>
        <mesh position-y={0.58} material={plastic('#ffd166')}><sphereGeometry args={[0.1, 16, 12]} /></mesh>
      </group>
    </group>
  )
}
function TeenDecor() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = clock.elapsedTime * 0.8; g.current.position.y = 1.05 + Math.sin(clock.elapsedTime * 1.6) * 0.08 } })
  return (
    <group>
      <group ref={g} position-y={1.05}>
        <mesh material={plastic('#254C60')}><torusGeometry args={[0.36, 0.05, 12, 40, Math.PI]} /></mesh>
        {[-1, 1].map(s => <mesh key={s} position={[s * 0.37, -0.05, 0]} rotation-z={Math.PI / 2} material={plastic('#6CCCFF')}><cylinderGeometry args={[0.13, 0.13, 0.12, 24]} /></mesh>)}
      </group>
      {[[-0.55, 0.45, 0.35, '#22b8f0'], [0.6, 0.5, -0.2, '#ff6fa8'], [0.15, 0.42, 0.6, '#5ff0c8']].map(([x, y, z, c], i) => (
        <mesh key={i} position={[x, y, z]} rotation-y={i} material={new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.1, clearcoat: 1, flatShading: true })}><octahedronGeometry args={[0.2, 0]} /></mesh>
      ))}
      <mesh position={[0, 0.2, 0]} rotation-x={Math.PI / 2} material={glow('#22b8f0', 1.6)}><torusGeometry args={[0.9, 0.02, 8, 64]} /></mesh>
    </group>
  )
}
function AdultDecor() {
  return (
    <group>
      {/* Бонсай */}
      <group position={[-0.2, 0.28, -0.1]}>
        <mesh position-y={0.32} rotation-z={0.2} material={plastic('#8a6247')}><cylinderGeometry args={[0.05, 0.08, 0.65, 10]} /></mesh>
        <mesh position={[0.12, 0.72, 0]} scale={[1.3, 0.7, 1]} material={plastic('#5fc9a0')}><sphereGeometry args={[0.32, 24, 16]} /></mesh>
        <mesh position={[-0.2, 0.56, 0.05]} scale={[1.2, 0.6, 1]} material={plastic('#7ee0c3')}><sphereGeometry args={[0.22, 20, 14]} /></mesh>
      </group>
      {/* Тас мұнара */}
      {[0.22, 0.17, 0.12].map((r, i) => <mesh key={i} position={[0.55, 0.32 + i * 0.15, 0.35]} scale={[1, 0.45, 1]} material={plastic(['#d9e2ea', '#c6d2dc', '#b4c2ce'][i], { roughness: 0.6 })}><sphereGeometry args={[r, 20, 14]} /></mesh>)}
      <mesh position={[-0.55, 0.3, 0.5]} rotation-x={-Math.PI / 2} material={new THREE.MeshPhysicalMaterial({ color: '#8fd3e8', roughness: 0.05, clearcoat: 1 })}><circleGeometry args={[0.28, 32]} /></mesh>
    </group>
  )
}

function World({ w, x, selected, hovered, onPick, onHover, index }) {
  const g = useRef()
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    const t = clock.elapsedTime
    const ty = (selected ? 0.45 : hovered ? 0.2 : 0) + Math.sin(t * 0.9 + index * 2) * 0.1
    const ts = selected ? 1.12 : hovered ? 1.02 : 0.92
    g.current.position.y = THREE.MathUtils.lerp(g.current.position.y, ty, 0.08)
    const s = THREE.MathUtils.lerp(g.current.scale.x, ts, 0.1)
    g.current.scale.setScalar(s)
    g.current.rotation.y += dt * (selected ? 0.5 : 0.15)
  })
  return (
    <group position-x={x}>
      <group ref={g} onClick={(e) => { e.stopPropagation(); onPick(w.id) }} onPointerOver={(e) => { e.stopPropagation(); onHover(w.id); document.body.style.cursor = 'pointer' }} onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}>
        <mesh position-y={0.12} material={plastic(w.grass, { roughness: 0.5 })}><cylinderGeometry args={[1.05, 1.02, 0.2, 48]} /></mesh>
        <mesh position-y={0.23} material={plastic(w.top, { roughness: 0.5 })}><cylinderGeometry args={[0.98, 1.02, 0.03, 48]} /></mesh>
        <mesh position-y={-0.62} rotation-x={Math.PI} material={plastic(w.rock, { roughness: 0.55 })}><coneGeometry args={[1.02, 1.3, 48]} /></mesh>
        {w.id === 'kid' && <KidDecor />}
        {w.id === 'teen' && <TeenDecor />}
        {w.id === 'adult' && <AdultDecor />}
        {selected && <>
          <mesh position-y={-1.45} rotation-x={Math.PI / 2} material={glow(w.ring, 1.8)}><torusGeometry args={[0.55, 0.03, 8, 48]} /></mesh>
          <sprite position-y={0.6} scale={3.4}><spriteMaterial map={glowTexture()} color={w.ring} transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
          <Sparkles count={24} scale={[2.4, 2.4, 2.4]} position-y={0.8} size={4} speed={0.6} color={w.ring} />
        </>}
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={-2.05} scale={2.2}><planeGeometry args={[1.6, 1.6]} /><meshBasicMaterial map={shadowTexture()} transparent opacity={selected ? 0.5 : 0.3} depthWrite={false} /></mesh>
    </group>
  )
}

function Layout({ value, onPick }) {
  const { size, camera } = useThree()
  const [hover, setHover] = useState(null)
  const narrow = size.width < 520
  const gap = narrow ? 2.35 : 2.9
  useEffect(() => { const ar = size.width / size.height; const z = Math.max(8.2, 0.78 * (3 * gap + 2.6) / (2 * Math.tan(THREE.MathUtils.degToRad(16)) * ar)); camera.position.set(0, 2.3, z); camera.lookAt(0, 0.15, 0) }, [camera, narrow, gap, size.width, size.height])
  return WORLDS.map((w, i) => <World key={w.id} w={w} index={i} x={(i - 1) * gap} selected={value === w.id} hovered={hover === w.id} onPick={onPick} onHover={setHover} />)
}

export default function AgeWorlds({ value, onPick }) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 32, position: [0, 2.2, 8.6] }} gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.outputColorSpace = THREE.SRGBColorSpace }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 6, 5]} intensity={1.6} />
      <directionalLight position={[-5, 2, -3]} intensity={1} color="#8fd8ff" />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 5]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffb3d4" position={[5, 1, 0]} rotation-y={-Math.PI / 2} scale={[5, 5, 1]} />
      </Environment>
      <Layout value={value} onPick={onPick} />
    </Canvas>
  )
}
