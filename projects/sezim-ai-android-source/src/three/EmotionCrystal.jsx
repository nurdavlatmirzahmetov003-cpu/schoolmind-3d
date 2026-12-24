// 3D Эмоция кристалы — Сканердің бос күйінде (8 орбиталық кристалл) және нәтиже карточкасында (таңдалған эмоция кристалы)
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, Html } from '@react-three/drei'
import * as THREE from 'three'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { glowTexture, shadowTexture, hasWebGL } from './kit'

function ActiveCrystal({ emotion = 'joy', intensity = 70 }) {
  const root = useRef()
  const core = useRef()
  const ring1 = useRef()
  const ring2 = useRef()
  const shards = useRef()
  const e = EMOTIONS[emotion] || EMOTIONS.joy
  const col = useMemo(() => new THREE.Color(e.color), [e.color])

  const outerMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: e.color,
    roughness: 0.1,
    metalness: 0.08,
    transmission: 0.55,
    thickness: 1.4,
    ior: 1.6,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    emissive: e.color,
    emissiveIntensity: 0.25,
  }), [e.color])

  const coreMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: e.color,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    toneMapped: false,
  }), [e.color])

  const wireMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#ffffff',
    wireframe: true,
    transparent: true,
    opacity: 0.28,
  }), [])

  const shardData = useMemo(() => Array.from({ length: 14 }, (_, i) => ({
    angle: (i / 14) * Math.PI * 2,
    radius: 1.25 + (i % 3) * 0.22,
    yOff: ((i % 5) - 2) * 0.28,
    speed: 0.6 + (i % 4) * 0.2,
    scale: 0.07 + (i % 3) * 0.035,
  })), [])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const pwr = 0.4 + (intensity / 100) * 0.9
    if (root.current) {
      const tremble = emotion === 'anger' || emotion === 'anxiety' ? Math.sin(t * 22) * 0.015 * pwr : 0
      root.current.position.y = Math.sin(t * (1.4 + pwr * 0.6)) * 0.12 + tremble
      root.current.rotation.y += dt * (0.55 + pwr * 0.45)
      root.current.rotation.z = Math.sin(t * 0.9) * 0.08
    }
    if (core.current) {
      const pulse = 0.52 + Math.sin(t * (2.5 + pwr * 1.5)) * 0.08
      core.current.scale.setScalar(pulse)
      core.current.rotation.x -= dt * 0.8
    }
    if (ring1.current) {
      ring1.current.rotation.z = t * 0.6 * pwr
      ring1.current.rotation.x = Math.PI / 2.4 + Math.sin(t * 0.8) * 0.15
    }
    if (ring2.current) {
      ring2.current.rotation.z = -t * 0.45 * pwr
      ring2.current.rotation.y = Math.sin(t * 0.7) * 0.35
    }
    if (shards.current) {
      shards.current.children.forEach((m, i) => {
        const d = shardData[i]
        const a = d.angle + t * d.speed * pwr
        m.position.set(
          Math.cos(a) * d.radius,
          d.yOff + Math.sin(t * 1.8 + i) * 0.18,
          Math.sin(a) * d.radius
        )
        m.rotation.x = t * 1.5 + i
        m.rotation.y = t * 1.1 + i
      })
    }
  })

  return (
    <group>
      <group ref={root}>
        {/* Негізгі қырлы кристалл */}
        <mesh material={outerMat} scale={[0.92, 1.32, 0.92]}>
          <octahedronGeometry args={[1, 0]} />
        </mesh>
        <mesh material={wireMat} scale={[0.94, 1.34, 0.94]}>
          <octahedronGeometry args={[1, 0]} />
        </mesh>
        {/* Ішкі жарқыраған өзек */}
        <mesh ref={core} material={coreMat}>
          <icosahedronGeometry args={[0.7, 1]} />
        </mesh>
        {/* Энергия сақиналары */}
        <mesh ref={ring1}>
          <torusGeometry args={[1.28, 0.018, 12, 64]} />
          <meshBasicMaterial color={col} transparent opacity={0.55} toneMapped={false} />
        </mesh>
        <mesh ref={ring2} rotation={[0.8, 0.4, 0]}>
          <torusGeometry args={[1.48, 0.012, 10, 64]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.35} toneMapped={false} />
        </mesh>
      </group>

      {/* Айнала ұшқан жарық бөлшектері */}
      <group ref={shards}>
        {shardData.map((d, i) => (
          <mesh key={i} scale={d.scale} material={coreMat}>
            <octahedronGeometry args={[1, 0]} />
          </mesh>
        ))}
      </group>

      {/* Жарқыл ореолы */}
      <sprite scale={[3.4, 3.4, 1]} position={[0, 0, -0.4]}>
        <spriteMaterial map={glowTexture()} color={e.color} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <mesh position={[0, -1.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, 2.2]} />
        <meshBasicMaterial map={shadowTexture()} transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  )
}

function OrbitConstellation({ onSelect }) {
  const ring = useRef()
  const center = useRef()
  const [hovered, setHovered] = useState(null)

  const mats = useMemo(() => Object.fromEntries(
    EMO_KEYS.map(k => [
      k,
      new THREE.MeshPhysicalMaterial({
        color: EMOTIONS[k].color,
        roughness: 0.14,
        metalness: 0.06,
        clearcoat: 1,
        emissive: EMOTIONS[k].color,
        emissiveIntensity: 0.3,
      }),
    ])
  ), [])

  const centerMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#7BD1FF',
    roughness: 0.1,
    metalness: 0.15,
    transmission: 0.5,
    thickness: 1.2,
    clearcoat: 1,
    emissive: '#5CC7FF',
    emissiveIntensity: 0.35,
  }), [])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (ring.current) ring.current.rotation.y = t * 0.28
    if (center.current) {
      center.current.rotation.y -= dt * 0.5
      center.current.rotation.x = Math.sin(t * 0.7) * 0.2
      center.current.position.y = Math.sin(t * 1.4) * 0.1
    }
  })

  return (
    <group>
      {/* Орталық сканер призмасы */}
      <group ref={center}>
        <mesh material={centerMat} scale={[0.72, 1.02, 0.72]}>
          <octahedronGeometry args={[1, 0]} />
        </mesh>
        <mesh scale={[0.74, 1.04, 0.74]}>
          <octahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.3} />
        </mesh>
      </group>

      {/* 8 эмоция кристалының орбитасы */}
      <group ref={ring}>
        {EMO_KEYS.map((k, i) => {
          const a = (i / EMO_KEYS.length) * Math.PI * 2
          const r = 1.85
          const x = Math.cos(a) * r
          const z = Math.sin(a) * r
          const y = Math.sin(a * 2) * 0.22
          const isHov = hovered === k
          return (
            <group key={k} position={[x, y, z]}>
              <mesh
                material={mats[k]}
                scale={isHov ? [0.36, 0.5, 0.36] : [0.27, 0.38, 0.27]}
                onPointerOver={(ev) => { ev.stopPropagation(); setHovered(k); document.body.style.cursor = 'pointer' }}
                onPointerOut={() => { setHovered(null); document.body.style.cursor = '' }}
                onClick={(ev) => { ev.stopPropagation(); onSelect?.(k) }}
              >
                <octahedronGeometry args={[1, 0]} />
              </mesh>
              {isHov && (
                <Html center position={[0, 0.65, 0]} style={{ pointerEvents: 'none' }}>
                  <div className="px-2 py-0.5 rounded-full bg-[#1A2F3A] text-white text-[11px] font-bold whitespace-nowrap shadow-md">
                    {EMOTIONS[k].emoji} {EMOTIONS[k].kk}
                  </div>
                </Html>
              )}
            </group>
          )
        })}
      </group>

      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.85, 0.01, 8, 72]} />
        <meshBasicMaterial color="#5CC7FF" transparent opacity={0.22} />
      </mesh>

      <sprite scale={[3.2, 3.2, 1]} position={[0, 0, -0.5]}>
        <spriteMaterial map={glowTexture()} color="#5CC7FF" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  )
}

export default function EmotionCrystal({ emotion = null, intensity = 70, height = 220, onSelect, className = '' }) {
  const box = useRef(null)
  const [visible, setVisible] = useState(true)
  const webgl = hasWebGL()
  const e = emotion ? EMOTIONS[emotion] : null

  useEffect(() => {
    if (!box.current || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '150px' })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])

  if (!webgl) {
    return (
      <div className={`grid place-items-center ${className}`} style={{ height }}>
        <div className="text-7xl floaty">{e ? e.emoji : '💎'}</div>
      </div>
    )
  }

  return (
    <div ref={box} className={`relative w-full select-none ${className}`} style={{ height }}>
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, 1.75]}
        camera={{ fov: 36, position: [0, 0.35, 4.6], near: 0.1, far: 30 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.outputColorSpace = THREE.SRGBColorSpace
        }}
      >
        <ambientLight intensity={0.85} />
        <directionalLight position={[3, 5, 4]} intensity={1.8} />
        <directionalLight position={[-4, -2, -3]} intensity={0.9} color={e ? e.color : '#22b8f0'} />
        <Environment resolution={64} frames={1}>
          <Lightformer form="rect" intensity={2.8} position={[0, 4, 4]} scale={[6, 2, 1]} />
          <Lightformer form="circle" intensity={1.8} color={e ? e.color : '#5CC7FF'} position={[-3, 1, 2]} scale={2.5} />
          <Lightformer form="circle" intensity={1.5} color="#ffffff" position={[3, -2, 3]} scale={2} />
        </Environment>
        {emotion ? <ActiveCrystal emotion={emotion} intensity={intensity} /> : <OrbitConstellation onSelect={onSelect} />}
      </Canvas>
    </div>
  )
}
