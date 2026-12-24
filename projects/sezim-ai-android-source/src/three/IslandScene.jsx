// Landing 3D сахнасы: ауада қалқыған арал, питомец-робот, эмоция кристалдары, бұлттар
import { Suspense, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles, Html } from '@react-three/drei'
import * as THREE from 'three'
import Character from './Character'
import { petPreset } from './presets'
import { plastic, glow, glowTexture, shadowTexture } from './kit'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { pointer } from './kit'
import { uiSound } from '../lib/fx'

const TOP = 0.42

function Island() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.position.y = Math.sin(clock.elapsedTime * 0.8) * 0.08 })
  const trees = useMemo(() => [[-1.55, 0.35, '#ff9ac9', 1], [1.55, -0.55, '#8ff5d2', 1.15], [-0.6, -1.5, '#ffd27a', 0.85], [1.15, 1.25, '#9CD9FF', 0.9], [-1.75, -0.9, '#8ff5d2', 0.75]], [])
  const flowers = useMemo(() => Array.from({ length: 22 }, (_, i) => { const a = i * 2.39, r = 0.9 + ((i * 37) % 13) / 10; return [Math.cos(a) * r, Math.sin(a) * r, ['#ff6fa8', '#ffd166', '#ffffff', '#7BD1FF', '#5fd0ff'][i % 5]] }).filter(([x, z]) => Math.hypot(x, z) < 2.15 && Math.hypot(x, z) > 0.75), [])
  return (
    <group ref={g}>
      {/* Шөп қабаты */}
      <mesh position-y={TOP - 0.1} material={plastic('#86eab0', { roughness: 0.55, clearcoat: 0.3 })}><cylinderGeometry args={[2.45, 2.4, 0.22, 64]} /></mesh>
      <mesh position-y={TOP + 0.015} material={plastic('#a8f5c6', { roughness: 0.6, clearcoat: 0.2 })}><cylinderGeometry args={[2.32, 2.4, 0.04, 64]} /></mesh>
      {/* Құм және тас қабаттары */}
      <mesh position-y={TOP - 0.34} material={plastic('#ffd8b5', { roughness: 0.7 })}><cylinderGeometry args={[2.4, 2.15, 0.28, 64]} /></mesh>
      <mesh position-y={TOP - 1.65} rotation-x={Math.PI} material={plastic('#B1E2FF', { roughness: 0.6 })}><coneGeometry args={[2.15, 2.35, 64]} /></mesh>
      <mesh position={[0.5, TOP - 1.5, 0.4]} rotation-x={Math.PI} material={plastic('#ffb3d4', { roughness: 0.6 })}><coneGeometry args={[1.1, 1.7, 40]} /></mesh>
      <mesh position={[-0.7, TOP - 1.25, -0.3]} rotation-x={Math.PI} material={plastic('#a5e4ff', { roughness: 0.6 })}><coneGeometry args={[0.9, 1.3, 40]} /></mesh>
      {/* Көл */}
      <mesh position={[-0.95, TOP + 0.045, 0.95]} rotation-x={-Math.PI / 2} material={new THREE.MeshPhysicalMaterial({ color: '#6fd3ff', roughness: 0.05, clearcoat: 1, transmission: 0, metalness: 0.1 })}><circleGeometry args={[0.48, 40]} /></mesh>
      {/* Тас жол */}
      {[[0.35, 0.95], [0.6, 1.4], [0.75, 1.85]].map(([x, z], i) => <mesh key={i} position={[x, TOP + 0.04, z]} scale={[1, 0.25, 0.8]} material={plastic('#ffffff', { roughness: 0.4 })}><sphereGeometry args={[0.16, 16, 12]} /></mesh>)}
      {/* Ағаштар */}
      {trees.map(([x, z, c, s], i) => (
        <group key={i} position={[x, TOP, z]} scale={s}>
          <mesh position-y={0.32} material={plastic('#b98563', { roughness: 0.7 })}><cylinderGeometry args={[0.07, 0.1, 0.64, 12]} /></mesh>
          <mesh position-y={0.85} material={plastic(c)}><sphereGeometry args={[0.42, 28, 20]} /></mesh>
          <mesh position={[0.18, 1.12, 0.05]} material={plastic(c)}><sphereGeometry args={[0.26, 24, 16]} /></mesh>
        </group>
      ))}
      {/* Гүлдер */}
      {flowers.map(([x, z, c], i) => <mesh key={i} position={[x, TOP + 0.08, z]} material={plastic(c)}><sphereGeometry args={[0.065, 12, 10]} /></mesh>)}
      <mesh rotation-x={-Math.PI / 2} position-y={-3.4} scale={4.2}><planeGeometry args={[1.6, 1.6]} /><meshBasicMaterial map={shadowTexture()} transparent opacity={0.35} depthWrite={false} /></mesh>
    </group>
  )
}

function MiniIsland({ position, color, scale = 1, speed = 1 }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.position.y = position[1] + Math.sin(clock.elapsedTime * 0.7 * speed + position[0]) * 0.15 })
  return (
    <group ref={g} position={position} scale={scale}>
      <mesh material={plastic('#9ef0be')}><cylinderGeometry args={[0.6, 0.58, 0.14, 32]} /></mesh>
      <mesh position-y={-0.55} rotation-x={Math.PI} material={plastic(color)}><coneGeometry args={[0.58, 0.95, 32]} /></mesh>
      <mesh position-y={0.32} material={plastic('#ff9ac9')}><sphereGeometry args={[0.24, 20, 16]} /></mesh>
    </group>
  )
}

function Cloud({ position, scale = 1, speed = 0.2 }) {
  const g = useRef()
  useFrame((_, dt) => { if (!g.current) return; g.current.position.x += dt * speed; if (g.current.position.x > 11) g.current.position.x = -11 })
  const m = plastic('#ffffff', { roughness: 0.9, clearcoat: 0, sheen: 1 })
  return (
    <group ref={g} position={position} scale={scale}>
      {[[0, 0, 0, 0.6], [0.6, 0.1, 0, 0.5], [-0.6, -0.05, 0, 0.45], [0.25, 0.35, 0, 0.42], [-0.25, 0.25, 0.1, 0.4]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} material={m}><sphereGeometry args={[r, 24, 18]} /></mesh>)}
    </group>
  )
}

function Crystal({ k, index, onPick, active }) {
  const g = useRef(), mesh = useRef()
  const [hover, setHover] = useState(false)
  const e = EMOTIONS[k]
  const radius = 3.25, base = (index / EMO_KEYS.length) * Math.PI * 2, h = 1.3 + (index % 3) * 0.55
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const a = base + t * 0.18
    if (g.current) g.current.position.set(Math.cos(a) * radius, h + Math.sin(t * 1.3 + index) * 0.22, Math.sin(a) * radius)
    if (mesh.current) {
      mesh.current.rotation.y = t * 1.2 + index
      const target = hover || active ? 1.45 : 1
      mesh.current.scale.lerp(new THREE.Vector3(target, target, target), 0.15)
    }
  })
  return (
    <group ref={g}>
      <mesh ref={mesh} onPointerOver={(ev) => { ev.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }} onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
        onClick={(ev) => { ev.stopPropagation(); uiSound('pop'); onPick(k) }}>
        <octahedronGeometry args={[0.27, 0]} />
        <meshPhysicalMaterial color={e.color} emissive={e.color} emissiveIntensity={active ? 1.1 : 0.45} roughness={0.12} metalness={0.15} clearcoat={1} flatShading />
      </mesh>
      <sprite scale={active || hover ? 1.6 : 1.1}><spriteMaterial map={glowTexture()} color={e.color} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      {(hover || active) && <Html center position-y={0.55} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap rounded-full bg-white/95 px-3 py-1 text-xs font-black shadow-lg" style={{ color: e.color }}>{e.emoji} {e.kk}</div></Html>}
    </group>
  )
}

function CameraRig({ progress }) {
  const { camera, size } = useThree()
  const narrow = size.width < 640
  useFrame(() => {
    const p = progress.current
    const px = performance.now() - pointer.t < 6000 ? (pointer.x / innerWidth - 0.5) : 0
    const py = performance.now() - pointer.t < 6000 ? (pointer.y / innerHeight - 0.5) : 0
    const ang = -0.25 + p * 0.9 + px * 0.25
    const dist = (narrow ? 13.2 : 13.6) - p * 3
    const y = 3.4 + p * 1.8 - py * 0.6
    camera.position.lerp(new THREE.Vector3(Math.sin(ang) * dist, y, Math.cos(ang) * dist), 0.06)
    camera.lookAt(0, narrow ? 1.2 : 0.9, 0)
  })
  return null
}

export default function IslandScene({ progress, mood, onMood, waveKey, talking, activeKey }) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 34, position: [0, 3, 10.4] }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.06; gl.outputColorSpace = THREE.SRGBColorSpace }}>
      <CameraRig progress={progress} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 8, 6]} intensity={1.8} />
      <directionalLight position={[-6, 3, -4]} intensity={1.2} color="#22b8f0" />
      <directionalLight position={[6, 2, -5]} intensity={0.9} color="#ff6fa8" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[0, 5, 6]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#8fd8ff" position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[6, 6, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffb3d4" position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[6, 6, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Island />
        <group position-y={TOP + 0.02} scale={0.78}>
          <Character preset={petPreset('sky')} stage={3} equipped={{ effect: 'fx-sparkle' }} mood={mood} wave={waveKey} talking={talking} />
        </group>
        {EMO_KEYS.map((k, i) => <Crystal key={k} k={k} index={i} active={activeKey === k} onPick={onMood} />)}
        <MiniIsland position={[-5.2, 2.6, -3]} color="#ffb3d4" scale={0.9} />
        <MiniIsland position={[5.4, 3.4, -4]} color="#a5e4ff" scale={0.75} speed={1.3} />
        <MiniIsland position={[4.6, -0.6, -2]} color="#B1E2FF" scale={0.55} speed={0.8} />
        <Cloud position={[-6, 4.2, -2]} scale={1.1} />
        <Cloud position={[3, 5.2, -5]} scale={1.4} speed={0.14} />
        <Cloud position={[7, 1.2, -6]} scale={0.9} speed={0.25} />
        <Sparkles count={60} scale={[14, 8, 8]} position-y={2.5} size={3} speed={0.35} color="#ffffff" />
      </Suspense>
    </Canvas>
  )
}
