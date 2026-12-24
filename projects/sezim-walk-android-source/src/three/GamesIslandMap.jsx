// 3D Ойындар аралы — әр ойын қалқымалы аралдағы жарқыраған 3D портал/мұнара ретінде орналасады
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, Html } from '@react-three/drei'
import * as THREE from 'three'
import { hasWebGL, shadowTexture, glowTexture } from './kit'

const PORTAL_COLORS = [
  '#5CB9F6', '#0ea5e9', '#ec4899', '#f59e0b', '#63C5F1',
  '#06b6d4', '#10b981', '#55AFF7', '#f43f5e', '#84cc16',
  '#eab308', '#4695EF', '#22c55e', '#fb923c', '#38bdf8',
]

function PortalNode({ game, index, total, done, onSelect }) {
  const g = useRef()
  const crystal = useRef()
  const [hover, setHover] = useState(false)
  const col = PORTAL_COLORS[index % PORTAL_COLORS.length]

  // Екі сақиналы архипелаг орналасуы
  const pos = useMemo(() => {
    if (index < 6) {
      const a = (index / 6) * Math.PI * 2
      return [Math.cos(a) * 2.5, 0.25, Math.sin(a) * 1.95]
    }
    const rem = total - 6
    const a = ((index - 6) / rem) * Math.PI * 2 + 0.3
    return [Math.cos(a) * 4.45, 0.1, Math.sin(a) * 3.25]
  }, [index, total])

  const baseMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: col,
    roughness: 0.2,
    metalness: 0.1,
    clearcoat: 1,
    emissive: col,
    emissiveIntensity: done ? 0.35 : 0.15,
  }), [col, done])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (g.current) {
      const targetY = pos[1] + (hover ? 0.22 : 0) + Math.sin(t * 1.6 + index) * 0.06
      g.current.position.y = THREE.MathUtils.lerp(g.current.position.y, targetY, 0.18)
      const sc = hover ? 1.18 : 1
      g.current.scale.setScalar(THREE.MathUtils.lerp(g.current.scale.x, sc, 0.2))
    }
    if (crystal.current) {
      crystal.current.rotation.y += dt * (hover ? 2.4 : 1.1)
      crystal.current.position.y = 0.72 + Math.sin(t * 2.4 + index) * 0.08
    }
  })

  return (
    <group
      ref={g}
      position={pos}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
      onClick={(e) => { e.stopPropagation(); onSelect?.(game.id) }}
    >
      {/* Портал тұғыры */}
      <mesh position={[0, 0.12, 0]} material={baseMat}>
        <cylinderGeometry args={[0.42, 0.52, 0.24, 24]} />
      </mesh>
      {/* Портал аркасы */}
      <mesh position={[0, 0.55, 0]} material={baseMat}>
        <torusGeometry args={[0.36, 0.055, 12, 32]} />
      </mesh>
      {/* Ортадағы 3D кристалл */}
      <mesh ref={crystal} position={[0, 0.72, 0]} material={baseMat} scale={[0.2, 0.28, 0.2]}>
        <octahedronGeometry args={[1, 0]} />
      </mesh>

      {/* Аяқталған белгісі (алтын сақина) */}
      {done && (
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.54, 0.62, 32]} />
          <meshBasicMaterial color="#10b981" toneMapped={false} />
        </mesh>
      )}

      {/* Үстіндегі белгі */}
      <Html center position={[0, 1.25, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`px-2 py-0.5 rounded-full text-[10.5px] font-black whitespace-nowrap shadow-md transition-transform ${
          hover ? 'bg-[#1A2F3A] text-white scale-110' : 'bg-white/90 text-[#1A2F3A]'
        }`}>
          <span>{game.icon}</span>{' '}
          <span className={hover ? '' : 'hidden sm:inline'}>{game.title}</span>
          {done && <span className="ml-1 text-emerald-500">✓</span>}
        </div>
      </Html>
    </group>
  )
}

function IslandWorld({ games, doneMap, onSelect }) {
  const islandRef = useRef()
  useFrame(({ clock }) => {
    if (islandRef.current) {
      islandRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.22) * 0.12
    }
  })

  return (
    <group ref={islandRef}>
      {/* Негізгі жасыл арал */}
      <mesh position={[0, -0.35, 0]}>
        <cylinderGeometry args={[5.4, 4.6, 0.65, 48]} />
        <meshStandardMaterial color="#8ce08a" roughness={0.85} />
      </mesh>
      {/* Ішкі жота */}
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[3.1, 3.4, 0.25, 40]} />
        <meshStandardMaterial color="#a6f09e" roughness={0.8} />
      </mesh>
      {/* Төменгі жартас конусы */}
      <mesh position={[0, -1.65, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[4.5, 2.1, 36]} />
        <meshStandardMaterial color="#87CDF5" roughness={0.95} />
      </mesh>

      {/* Орталық кристалды мұнара */}
      <group position={[0, 0.35, 0]}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.35, 0.5, 0.7, 8]} />
          <meshPhysicalMaterial color="#5CC7FF" clearcoat={1} roughness={0.2} />
        </mesh>
        <mesh position={[0, 1.05, 0]} scale={[0.38, 0.55, 0.38]}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#ffffff" emissive="#22b8f0" emissiveIntensity={1.8} toneMapped={false} />
        </mesh>
        <sprite scale={[2.2, 2.2, 1]} position={[0, 1.05, 0]}>
          <spriteMaterial map={glowTexture()} color="#22b8f0" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>

      {/* Порталдар */}
      {games.map((g, i) => (
        <PortalNode
          key={g.id}
          game={g}
          index={i}
          total={games.length}
          done={!!doneMap?.[g.id]?.done}
          onSelect={onSelect}
        />
      ))}

      <mesh position={[0, -2.75, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11, 8]} />
        <meshBasicMaterial map={shadowTexture()} transparent opacity={0.32} depthWrite={false} />
      </mesh>
    </group>
  )
}

export default function GamesIslandMap({ games = [], doneMap = {}, onSelect }) {
  const box = useRef(null)
  const [visible, setVisible] = useState(true)
  const webgl = hasWebGL()

  useEffect(() => {
    if (!box.current || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '150px' })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])

  if (!webgl) return null

  return (
    <div ref={box} className="card overflow-hidden relative mb-5 h-[340px] sm:h-[390px]" style={{ background: 'linear-gradient(180deg, #dff3ff 0%, #ECF7FF 65%, #e8f8ee 100%)' }}>
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, 1.75]}
        camera={{ fov: 38, position: [0, 5.4, 9.4], near: 0.1, far: 40 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl, camera }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.outputColorSpace = THREE.SRGBColorSpace
          camera.lookAt(0, 0.2, 0)
        }}
      >
        <ambientLight intensity={0.9} />
        <directionalLight position={[5, 8, 6]} intensity={1.7} />
        <directionalLight position={[-5, 3, -4]} intensity={0.8} color="#5CC7FF" />
        <Environment resolution={64} frames={1}>
          <Lightformer form="rect" intensity={2.4} position={[0, 5, 4]} scale={[8, 3, 1]} />
          <Lightformer form="circle" intensity={1.5} color="#22b8f0" position={[-4, 2, 2]} scale={3} />
        </Environment>
        <IslandWorld games={games} doneMap={doneMap} onSelect={onSelect} />
      </Canvas>
      <div className="absolute top-3 left-3.5 bg-white/85 backdrop-blur px-3 py-1 rounded-full text-xs font-extrabold shadow-xs">
        🏝️ 3D Ойындар архипелагы · порталды басып ойынға кір
      </div>
    </div>
  )
}
