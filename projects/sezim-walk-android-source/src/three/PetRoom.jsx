// Питомецтің 3D бөлмесі: сахна, фондар, тамақ, доп, ұйқы, эволюция
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles, Stars, Html } from '@react-three/drei'
import * as THREE from 'three'
import Character from './Character'
import { petPreset } from './presets'
import { plastic, glow, metal, glowTexture, shadowTexture } from './kit'

const SC = 0.86 // питомец масштабы

// ---------- Сахна ----------
function Platform({ color }) {
  const ring = useRef()
  const ringMat = useMemo(() => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, toneMapped: false }), [color])
  useFrame(({ clock }) => { if (ring.current) ring.current.material.emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 2) * 0.4 })
  return (
    <group>
      <mesh position-y={-0.12} material={plastic('#ffffff', { roughness: 0.35 })}><cylinderGeometry args={[2.25, 2.35, 0.24, 64]} /></mesh>
      <mesh position-y={0.005} rotation-x={-Math.PI / 2} material={plastic(color, { roughness: 0.5 })}><circleGeometry args={[1.9, 64]} /></mesh>
      <mesh ref={ring} position-y={-0.02} rotation-x={Math.PI / 2} material={ringMat}><torusGeometry args={[2.27, 0.03, 8, 96]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.25} scale={3.3}><planeGeometry args={[1.6, 1.6]} /><meshBasicMaterial map={shadowTexture()} transparent opacity={0.5} depthWrite={false} /></mesh>
    </group>
  )
}

function GardenProps() {
  const flowers = useMemo(() => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2 + 0.2, r = 1.55 + (i % 3) * 0.15; return [Math.cos(a) * r, Math.sin(a) * r, ['#ff6fa8', '#ffd166', '#ffffff', '#9CD9FF', '#5fd0ff'][i % 5]] }), [])
  return <group>{flowers.map(([x, z, c], i) => (
    <group key={i} position={[x, 0, z]}>
      <mesh position-y={0.12} material={plastic('#5fc98a')}><cylinderGeometry args={[0.015, 0.015, 0.24, 6]} /></mesh>
      <mesh position-y={0.26} material={plastic(c)}><sphereGeometry args={[0.075, 14, 12]} /></mesh>
    </group>))}
    {[[-2.6, -1.4, '#ff9ac9'], [2.7, -1.6, '#8ff5d2']].map(([x, z, c], i) => <group key={i} position={[x, 0, z]}><mesh position-y={0.4} material={plastic('#b98563')}><cylinderGeometry args={[0.07, 0.1, 0.8, 10]} /></mesh><mesh position-y={1.05} material={plastic(c)}><sphereGeometry args={[0.5, 24, 18]} /></mesh></group>)}
  </group>
}
function SteppeProps() {
  return (
    <group>
      {[[-4, -5, 3.2, '#9fdc8c'], [3.5, -6, 4, '#86cf74'], [0, -8, 5, '#a8e39a']].map(([x, z, r, c], i) => <mesh key={i} position={[x, -r * 0.65, z]} scale={[1.6, 1, 1]} material={plastic(c, { roughness: 0.8, clearcoat: 0 })}><sphereGeometry args={[r, 32, 20]} /></mesh>)}
      {/* Киіз үй */}
      <group position={[-2.55, 0, -1.3]} scale={0.75}>
        <mesh position-y={0.4} material={plastic('#fff8ec', { roughness: 0.7 })}><cylinderGeometry args={[0.75, 0.75, 0.8, 32]} /></mesh>
        <mesh position-y={1.05} material={plastic('#fff8ec', { roughness: 0.7 })}><coneGeometry args={[0.8, 0.5, 32]} /></mesh>
        <mesh position-y={0.62} rotation-x={Math.PI / 2} material={plastic('#c8102e')}><torusGeometry args={[0.76, 0.04, 8, 40]} /></mesh>
        <mesh position-y={1.32} material={plastic('#c8102e')}><cylinderGeometry args={[0.14, 0.14, 0.06, 20]} /></mesh>
        <mesh position={[0, 0.3, 0.74]} material={plastic('#e85d3a')}><boxGeometry args={[0.3, 0.55, 0.04]} /></mesh>
      </group>
      <mesh position={[3, 3.3, -6]} material={glow('#ffd166', 1.5)}><sphereGeometry args={[0.6, 32, 20]} /></mesh>
    </group>
  )
}
function CandyProps() {
  return (
    <group>
      {[[-2.5, -1, '#ff6fb0', 1.2], [2.6, -1.2, '#4fd3ff', 1], [2.2, 1.4, '#ffd166', 0.7]].map(([x, z, c, h], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={h / 2} material={plastic('#ffffff')}><cylinderGeometry args={[0.04, 0.04, h, 8]} /></mesh>
          <mesh position-y={h + 0.25} material={plastic(c)}><sphereGeometry args={[0.32, 24, 18]} /></mesh>
          <mesh position-y={h + 0.25} rotation-x={Math.PI / 2} material={plastic('#ffffff')}><torusGeometry args={[0.24, 0.05, 10, 32]} /></mesh>
        </group>
      ))}
      {[[-1.9, 1.3, '#ff9ac9'], [-2.3, 0.6, '#9CD9FF']].map(([x, z, c], i) => <mesh key={i} position={[x, 0.15, z]} rotation-z={0.5} material={plastic(c)}><capsuleGeometry args={[0.14, 0.3, 8, 16]} /></mesh>)}
    </group>
  )
}
function DefaultProps() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((c, i) => { c.position.y = 1.4 + i * 0.5 + Math.sin(clock.elapsedTime * 0.8 + i * 2) * 0.2; c.rotation.y = clock.elapsedTime * 0.4 + i }) })
  return (
    <group ref={g}>
      <mesh position={[-2.6, 1.4, -1]} material={plastic('#9CD9FF')}><torusGeometry args={[0.3, 0.12, 16, 32]} /></mesh>
      <mesh position={[2.7, 1.9, -1.2]} material={plastic('#8fd8ff')}><icosahedronGeometry args={[0.32, 0]} /></mesh>
      <mesh position={[2.2, 2.4, -2]} material={plastic('#ffb3d4')}><sphereGeometry args={[0.22, 24, 18]} /></mesh>
    </group>
  )
}

// ---------- Тамақ құлауы ----------
const FOOD_MESH = {
  battery: (p) => <group {...p}><mesh material={plastic('#22c3a6')}><cylinderGeometry args={[0.13, 0.13, 0.36, 24]} /></mesh><mesh position-y={0.2} material={metal('#d9dee8')}><cylinderGeometry args={[0.05, 0.05, 0.05, 16]} /></mesh><mesh position-y={0.05} material={glow('#fff36b', 1.4)}><boxGeometry args={[0.04, 0.16, 0.27]} /></mesh></group>,
  cookie: (p) => <group {...p}><mesh scale={[1, 0.35, 1]} material={plastic('#d9a066', { roughness: 0.6 })}><sphereGeometry args={[0.22, 24, 16]} /></mesh>{[[0.08, 0.05, 0.05], [-0.07, 0.06, -0.06], [0, 0.07, 0.1]].map((q, i) => <mesh key={i} position={q} material={plastic('#5a3a24')}><sphereGeometry args={[0.035, 8, 8]} /></mesh>)}</group>,
  baursak: (p) => <group {...p}><mesh material={plastic('#e8b05a', { roughness: 0.55 })}><sphereGeometry args={[0.2, 24, 18]} /></mesh><mesh position={[0.07, 0.1, 0.1]} material={plastic('#f6cf86')}><sphereGeometry args={[0.07, 12, 10]} /></mesh></group>,
}
function FoodDrop({ kind, mouthY, onEat }) {
  const g = useRef()
  const t0 = useRef(null)
  const fired = useRef(false)
  useFrame(({ clock }) => {
    if (t0.current === null) t0.current = clock.elapsedTime
    const t = clock.elapsedTime - t0.current
    if (!g.current) return
    if (t < 0.9) { const k = t / 0.9; g.current.position.set(0.9 - k * 0.9, 4.2 - (4.2 - mouthY) * (k * k), 0.9); g.current.rotation.z = k * 6; g.current.scale.setScalar(1) }
    else { const k = Math.min(1, (t - 0.9) / 0.35); g.current.position.set(0, mouthY, 0.95); g.current.scale.setScalar(1 - k); if (!fired.current && k >= 1) { fired.current = true; onEat?.() } }
  })
  const F = FOOD_MESH[kind] || FOOD_MESH.cookie
  return <group ref={g}><F /></group>
}

// ---------- Доп ----------
function Ball({ onBounce }) {
  const g = useRef(); const t0 = useRef(null); const last = useRef(-1)
  useFrame(({ clock }) => {
    if (t0.current === null) t0.current = clock.elapsedTime
    const t = clock.elapsedTime - t0.current
    if (!g.current) return
    const k = Math.min(1, t / 2.4)
    const x = -2 + k * 4, bounce = Math.abs(Math.sin(t * 4.2)) * (1.6 * (1 - k * 0.6))
    g.current.position.set(x, 0.22 + bounce, 1.1)
    g.current.rotation.z = -t * 6
    const n = Math.floor(t * 4.2 / Math.PI)
    if (n !== last.current) { last.current = n; onBounce?.(n) }
    g.current.visible = t < 2.6
  })
  return (
    <group ref={g}>
      <mesh material={plastic('#ff4f7a')}><sphereGeometry args={[0.22, 32, 24]} /></mesh>
      <mesh rotation-x={Math.PI / 2} material={plastic('#ffffff')}><torusGeometry args={[0.222, 0.03, 8, 40]} /></mesh>
    </group>
  )
}

function Zzz() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((c, i) => { const t = (clock.elapsedTime * 0.5 + i / 3) % 1; c.position.set(0.6 + t * 0.6, 2.9 + t * 1.2, 0.3); c.scale.setScalar(0.6 + t * 0.8) }) })
  return <group ref={g}>{[0, 1, 2].map(i => <group key={i}><Html center style={{ pointerEvents: 'none', fontSize: 22, fontWeight: 900, color: '#6CCCFF' }}>Z</Html></group>)}</group>
}

function Lights({ night }) {
  const amb = useRef(), key = useRef()
  useFrame(() => {
    if (amb.current) amb.current.intensity = THREE.MathUtils.lerp(amb.current.intensity, night ? 0.25 : 0.7, 0.05)
    if (key.current) key.current.intensity = THREE.MathUtils.lerp(key.current.intensity, night ? 0.5 : 1.7, 0.05)
  })
  return <>
    <ambientLight ref={amb} intensity={0.7} />
    <directionalLight ref={key} position={[3, 6, 5]} intensity={1.7} />
    <directionalLight position={[-5, 3, -3]} intensity={1.1} color="#8fd8ff" />
    <directionalLight position={[4, 1, -4]} intensity={0.8} color="#ffb3d4" />
  </>
}

function CameraFit() {
  const { camera, size } = useThree()
  useEffect(() => {
    const narrow = size.width / size.height < 0.9
    camera.position.set(0, narrow ? 2.7 : 2.4, narrow ? 10.5 : 8.6); camera.lookAt(0, 1.45, 0)
  }, [camera, size.width, size.height])
  return null
}

export default function PetRoom({ color, stage, equipped, mood, talking, bg, action, onActionDone, onPoke, waveKey }) {
  const [jump, setJump] = useState(0)
  const preset = useMemo(() => petPreset(color), [color])
  const mouthY = (stage >= 2 ? 2.15 : 1.95) * SC
  const night = action?.type === 'sleep'
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 32, position: [0, 2.4, 8.6] }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.06; gl.outputColorSpace = THREE.SRGBColorSpace }}>
      <CameraFit />
      <Lights night={night} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[0, 4, 5]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#8fd8ff" position={[-5, 2, 0]} rotation-y={Math.PI / 2} scale={[5, 5, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#ffb3d4" position={[5, 2, 0]} rotation-y={-Math.PI / 2} scale={[5, 5, 1]} />
      </Environment>

      {bg === 'bg-space' && <><Stars radius={40} depth={20} count={1500} factor={3} fade speed={0.6} /><Sparkles count={50} scale={[10, 6, 6]} position-y={2} size={3} color="#B8E4FF" /></>}
      {bg === 'bg-garden' && <GardenProps />}
      {bg === 'bg-steppe' && <SteppeProps />}
      {bg === 'bg-candy' && <CandyProps />}
      {!bg && <DefaultProps />}

      <Platform color={preset.b} />
      <group scale={SC}>
        <Character preset={preset} stage={stage} equipped={equipped} mood={mood} talking={talking} wave={waveKey} onPoke={onPoke} jumpKey={jump} />
      </group>

      {action?.type === 'feed' && <FoodDrop key={action.id} kind={action.food} mouthY={mouthY} onEat={() => onActionDone?.(action)} />}
      {action?.type === 'play' && <Ball key={action.id} onBounce={(n) => { if (n === 1 || n === 3) setJump(j => j + 1); if (n === 4) onActionDone?.(action) }} />}
      {night && <Zzz />}
      {action?.type === 'evolve' && <group key={action.id}>
        <mesh position-y={2} material={new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false })}><cylinderGeometry args={[0.9, 1.4, 6, 32, 1, true]} /></mesh>
        <Sparkles count={120} scale={[3.5, 5, 3.5]} position-y={2} size={8} speed={2} color="#ffe27a" />
        <sprite position-y={1.8} scale={6}><spriteMaterial map={glowTexture()} color="#ffffff" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      </group>}
    </Canvas>
  )
}
