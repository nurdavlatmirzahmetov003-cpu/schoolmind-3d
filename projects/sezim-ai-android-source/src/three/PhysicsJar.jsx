// 3D Эмоция баночкасы — шыны ыдыс ішіне эмодзи шарлары гравитация және серпіліс физикасымен құлап жиналады
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { hasWebGL, shadowTexture } from './kit'

const texCache = new Map()
function emojiBallTexture(emoji) {
  if (texCache.has(emoji)) return texCache.get(emoji)
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(42, 38, 6, 64, 64, 62)
  gr.addColorStop(0, '#ffffff')
  gr.addColorStop(0.35, '#fff6d6')
  gr.addColorStop(1, '#ffd166')
  g.fillStyle = gr
  g.beginPath()
  g.arc(64, 64, 60, 0, Math.PI * 2)
  g.fill()
  g.font = '72px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(emoji, 64, 68)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  texCache.set(emoji, t)
  return t
}

const BALL_R = 0.22
const JAR_R = 0.92
const FLOOR_Y = -1.18

function PhysicsScene({ items, impulse }) {
  const groupRef = useRef()
  const bodies = useRef([])
  const meshes = useRef([])

  // Ыдыс материалдары
  const glassMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#dff4ff',
    roughness: 0.08,
    metalness: 0.02,
    transmission: 0.82,
    thickness: 0.6,
    ior: 1.45,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1,
  }), [])

  const lidMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#ffb020',
    roughness: 0.25,
    metalness: 0.65,
    clearcoat: 0.8,
  }), [])

  // Жаңа шарлар қосылғанда физикалық денелерді синхрондау
  useEffect(() => {
    const list = items.slice(-32)
    while (bodies.current.length < list.length) {
      const idx = bodies.current.length
      const item = list[idx]
      const angle = idx * 2.399
      const rad = Math.min(JAR_R - BALL_R - 0.08, (idx % 5) * 0.14)
      const isRecent = Date.now() - (item.t || 0) < 2500
      bodies.current.push({
        emoji: item.emoji || '😄',
        x: Math.cos(angle) * rad,
        y: isRecent ? 1.45 : FLOOR_Y + BALL_R + Math.floor(idx / 5) * (BALL_R * 1.85),
        z: Math.sin(angle) * rad,
        vx: (Math.random() - 0.5) * 0.8,
        vy: isRecent ? -1.2 : 0,
        vz: (Math.random() - 0.5) * 0.8,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
      })
    }
    if (bodies.current.length > list.length) {
      bodies.current.length = list.length
    }
    list.forEach((it, i) => {
      if (bodies.current[i]) bodies.current[i].emoji = it.emoji || '😄'
    })
  }, [items])

  // Шайқау импульсі
  useEffect(() => {
    if (!impulse) return
    bodies.current.forEach(b => {
      b.vy += 2.6 + Math.random() * 1.8
      b.vx += (Math.random() - 0.5) * 3.2
      b.vz += (Math.random() - 0.5) * 3.2
    })
  }, [impulse])

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.033, rawDt)
    const bs = bodies.current
    const n = bs.length

    for (let i = 0; i < n; i++) {
      const b = bs[i]
      b.vy -= 9.8 * dt
      b.vx *= 0.985
      b.vy *= 0.99
      b.vz *= 0.985
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.z += b.vz * dt

      // Түбімен соқтығысу
      if (b.y < FLOOR_Y + BALL_R) {
        b.y = FLOOR_Y + BALL_R
        b.vy = -b.vy * 0.42
        b.vx *= 0.88
        b.vz *= 0.88
      }
      // Қақпақпен соқтығысу
      if (b.y > 1.55) {
        b.y = 1.55
        b.vy = -Math.abs(b.vy) * 0.4
      }
      // Цилиндр қабырғасымен соқтығысу
      const r = Math.hypot(b.x, b.z)
      const maxR = JAR_R - BALL_R
      if (r > maxR && r > 0.0001) {
        const nx = b.x / r
        const nz = b.z / r
        b.x = nx * maxR
        b.z = nz * maxR
        const dot = b.vx * nx + b.vz * nz
        if (dot > 0) {
          b.vx -= 1.45 * dot * nx
          b.vz -= 1.45 * dot * nz
        }
      }
    }

    // Шарлардың өзара серпілісі
    const minDist = BALL_R * 2
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = bs[i], b = bs[j]
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
          const d = Math.hypot(dx, dy, dz)
          if (d > 0.0001 && d < minDist) {
            const overlap = (minDist - d) * 0.5
            const nx = dx / d, ny = dy / d, nz = dz / d
            a.x -= nx * overlap; a.y -= ny * overlap; a.z -= nz * overlap
            b.x += nx * overlap; b.y += ny * overlap; b.z += nz * overlap
            const rvx = b.vx - a.vx, rvy = b.vy - a.vy, rvz = b.vz - a.vz
            const vn = rvx * nx + rvy * ny + rvz * nz
            if (vn < 0) {
              const imp = -0.65 * vn
              a.vx -= imp * nx; a.vy -= imp * ny; a.vz -= imp * nz
              b.vx += imp * nx; b.vy += imp * ny; b.vz += imp * nz
            }
          }
        }
      }
    }

    for (let i = 0; i < n; i++) {
      const m = meshes.current[i]
      const b = bs[i]
      if (m && b) {
        m.position.set(b.x, b.y, b.z)
        m.rotation.y = Math.atan2(b.x, b.z + 0.5)
        m.rotation.z += b.vx * dt * 1.5
      }
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.45) * 0.14
    }
  })

  const shown = items.slice(-32)

  return (
    <group ref={groupRef}>
      {/* Ішіндегі эмодзи шарлары */}
      {shown.map((it, i) => (
        <mesh
          key={i}
          ref={el => (meshes.current[i] = el)}
          position={[0, FLOOR_Y + BALL_R, 0]}
        >
          <sphereGeometry args={[BALL_R, 24, 24]} />
          <meshPhysicalMaterial
            map={emojiBallTexture(it.emoji || '😄')}
            roughness={0.18}
            clearcoat={0.9}
          />
        </mesh>
      ))}

      {/* Шыны баночка корпусы */}
      <mesh material={glassMat} position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.96, 0.96, 2.35, 40, 1, true]} />
      </mesh>
      {/* Баночка түбі */}
      <mesh material={glassMat} position={[0, -1.22, 0]}>
        <cylinderGeometry args={[0.96, 0.9, 0.1, 40]} />
      </mesh>
      {/* Баночка мойны */}
      <mesh material={glassMat} position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.78, 0.94, 0.2, 40]} />
      </mesh>
      {/* Алтын қақпақ */}
      <mesh material={lidMat} position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.82, 0.82, 0.22, 40]} />
      </mesh>

      {/* Жұмсақ көлеңке */}
      <mesh position={[0, -1.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.6, 2.6]} />
        <meshBasicMaterial map={shadowTexture()} transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  )
}

export default function PhysicsJar({ items = [], onShake }) {
  const box = useRef(null)
  const [visible, setVisible] = useState(true)
  const [impulse, setImpulse] = useState(0)
  const webgl = hasWebGL()

  useEffect(() => {
    if (!box.current || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '150px' })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])

  const shake = () => {
    setImpulse(x => x + 1)
    onShake?.()
  }

  if (!webgl) {
    return (
      <div className="relative mx-auto mt-3 w-52 h-64 rounded-3xl border-4 border-white bg-gradient-to-b from-sky-100/60 to-sky-200/60 p-3 flex flex-wrap-reverse content-start justify-center gap-1 overflow-hidden">
        {items.slice(-30).map((j, i) => <span key={i} className="text-2xl">{j.emoji}</span>)}
      </div>
    )
  }

  return (
    <div
      ref={box}
      onClick={shake}
      title="Шайқау үшін баночканы бас!"
      className="relative w-full h-[270px] cursor-pointer select-none"
    >
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, 1.75]}
        camera={{ fov: 34, position: [0, 0.35, 5.1], near: 0.1, far: 30 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.outputColorSpace = THREE.SRGBColorSpace
        }}
      >
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 5, 4]} intensity={1.8} />
        <directionalLight position={[-3, 2, -3]} intensity={0.9} color="#5CC7FF" />
        <Environment resolution={64} frames={1}>
          <Lightformer form="rect" intensity={2.6} position={[-2, 3, 4]} scale={[5, 3, 1]} />
          <Lightformer form="circle" intensity={1.6} color="#22b8f0" position={[3, 1, 2]} scale={2.5} />
        </Environment>
        <PhysicsScene items={items} impulse={impulse} />
      </Canvas>
      <div className="absolute bottom-1 inset-x-0 text-center text-[11px] font-bold muted pointer-events-none">
        🫙 {items.length} эмодзи · шайқау үшін баночканы бас
      </div>
    </div>
  )
}
