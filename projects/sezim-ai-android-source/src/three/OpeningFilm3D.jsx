// 2-кезең · 6.0 секундтық біртұтас Ayala AI 3D ашылу сахнасы
// 0.0–1.1 с: көгілдір-ақ кеңістік, кеңейетін жарық сақинасы, жоғары көтерілетін ұшқындар
// 1.1–2.7 с: жарық мұнар арқылы Ayala роботына камераның жақындауы, күлімсіреу + қол бұлғау, 3 тереңдіктегі эмоция шары
// 2.7–4.4 с: 3 үйлескен бағыт бойынша қозғалыс (Білгір — кітап+код, Сезім — жүрек+пульс, Сергек — қозғалыс толқыны)
// 4.4–6.0 с: үш түсті жарық ізінің Ayala белгісіне тоғысуы және беттің күндізгі фонына жұмсақ өту
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './library/Robot'
import { StudioLights } from './library/Stage'
import { toy, neon, crystal, slab, glowTex, heartGeom } from './library/materials'

const { clamp, lerp } = THREE.MathUtils
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

// 1) Кеңейетін жарық сақинасы және жоғары қалқыған жарық ұшқындары
function RisingLights({ tRef, count = 24 }) {
  const grp = useRef()
  const ring1 = useRef()
  const ring2 = useRef()
  const tex = useMemo(glowTex, [])
  useEffect(() => () => tex.dispose(), [tex])

  const motes = useMemo(() => Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + (i % 3) * 0.4
    const r = 1.1 + ((i * 37) % 100) / 34
    return {
      x: Math.cos(a) * r,
      z: Math.sin(a) * r * 0.7 - 0.8,
      y0: -1.4 + (i % 6) * 0.45,
      speed: 0.45 + (i % 5) * 0.14,
      scale: 0.14 + (i % 4) * 0.06,
      color: ['#FFFFFF', '#9EE4FF', '#C9B6FF', '#8FF2D4'][i % 4],
    }
  }), [count])

  useFrame(() => {
    const t = tRef.current
    const r1 = smooth(0.05, 1.35, t)
    const r2 = smooth(0.25, 1.65, t)
    if (ring1.current) {
      const s = 0.55 + r1 * 3.4
      ring1.current.scale.setScalar(s)
      ring1.current.material.opacity = (1 - r1) * 0.75
    }
    if (ring2.current) {
      const s = 0.4 + r2 * 2.9
      ring2.current.scale.setScalar(s)
      ring2.current.material.opacity = (1 - r2) * 0.55
    }
    if (grp.current) {
      const fadeOut = 1 - smooth(4.9, 5.7, t)
      grp.current.children.forEach((sp, i) => {
        const m = motes[i]
        const y = m.y0 + t * m.speed
        sp.position.set(m.x + Math.sin(t * 1.4 + i) * 0.14, y, m.z)
        sp.material.opacity = clamp(smooth(0.0, 0.7, t) * fadeOut * 0.85, 0, 1)
      })
    }
  })

  return (
    <group position={[0, 1.15, 0]}>
      <mesh ref={ring1} position={[0, 0.1, -0.5]}>
        <ringGeometry args={[0.88, 0.94, 64]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.75} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring2} position={[0, 0.1, -0.6]}>
        <ringGeometry args={[0.86, 0.9, 64]} />
        <meshBasicMaterial color="#A8E6FF" transparent opacity={0.55} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={grp}>
        {motes.map((m, i) => (
          <sprite key={i} scale={m.scale}>
            <spriteMaterial map={tex} color={m.color} transparent opacity={0.7} depthWrite={false} />
          </sprite>
        ))}
      </group>
    </group>
  )
}

// 2) Үш тереңдікте пайда болатын эмоция шарлары (1.1–2.7 с)
function EmotionSpheres({ tRef }) {
  const refs = [useRef(), useRef(), useRef()]
  const specs = useMemo(() => [
    { base: [-1.45, 2.05, 0.55], color: '#FFD45E', sheen: '#FFF5CC', delay: 1.25, scale: 0.28 },
    { base: [1.5, 1.85, -0.45], color: '#58C4FF', sheen: '#DCF5FF', delay: 1.48, scale: 0.32 },
    { base: [0.18, 2.72, -1.25], color: '#B392FF', sheen: '#EFE6FF', delay: 1.72, scale: 0.26 },
  ], [])

  useFrame(() => {
    const t = tRef.current
    const converge = smooth(4.35, 5.35, t)
    specs.forEach((sp, i) => {
      const m = refs[i].current
      if (!m) return
      const appear = smooth(sp.delay, sp.delay + 0.55, t)
      const s = sp.scale * appear * (1 - converge * 0.85)
      m.scale.setScalar(Math.max(0.001, s))
      m.visible = s > 0.004
      const bob = Math.sin(t * 2.6 + i * 2.1) * 0.12
      m.position.set(
        lerp(sp.base[0], 0, converge),
        lerp(sp.base[1] + bob, 1.35, converge),
        lerp(sp.base[2], 0.1, converge),
      )
      m.rotation.y = t * 0.9 + i
    })
  })

  return (
    <group>
      {specs.map((sp, i) => (
        <mesh key={i} ref={refs[i]} material={crystal(sp.color, sp.sheen)}>
          <icosahedronGeometry args={[1, 2]} />
        </mesh>
      ))}
    </group>
  )
}

// 3) Үш үйлескен мотив (2.7–4.4 с): Білгір (кітап + код), Сезім (жүрек + пульс), Сергек (қозғалыс толқыны)
function AssistantMotifs({ tRef }) {
  const studyRef = useRef()
  const feelRef = useRef()
  const moveRef = useRef()
  const rip1 = useRef()
  const rip2 = useRef()
  const heart = useMemo(() => heartGeom(0.26), [])

  useFrame(() => {
    const t = tRef.current
    const appear = smooth(2.6, 3.25, t)
    const converge = smooth(4.4, 5.3, t)
    const vis = appear * (1 - smooth(5.15, 5.55, t))

    if (studyRef.current) {
      studyRef.current.visible = vis > 0.01
      const s = Math.max(0.001, vis)
      studyRef.current.scale.setScalar(s)
      studyRef.current.position.set(
        lerp(-1.68, 0, converge),
        lerp(1.25 + Math.sin(t * 2.2) * 0.08, 1.3, converge),
        lerp(0.35, 0.2, converge),
      )
      studyRef.current.rotation.y = 0.35 + Math.sin(t * 1.5) * 0.18
    }
    if (feelRef.current) {
      feelRef.current.visible = vis > 0.01
      const s = Math.max(0.001, vis)
      feelRef.current.scale.setScalar(s)
      feelRef.current.position.set(
        lerp(1.68, 0, converge),
        lerp(1.32 + Math.cos(t * 2.4) * 0.08, 1.3, converge),
        lerp(0.32, 0.2, converge),
      )
      feelRef.current.rotation.y = -0.35 + Math.cos(t * 1.5) * 0.18
    }
    if (moveRef.current) {
      moveRef.current.visible = vis > 0.01
      moveRef.current.position.y = lerp(0.08, 1.15, converge)
      const pulse1 = ((t * 1.1) % 1)
      const pulse2 = (((t * 1.1) + 0.5) % 1)
      if (rip1.current) {
        rip1.current.scale.setScalar(0.75 + pulse1 * 1.45)
        rip1.current.material.opacity = (1 - pulse1) * 0.65 * vis
      }
      if (rip2.current) {
        rip2.current.scale.setScalar(0.75 + pulse2 * 1.45)
        rip2.current.material.opacity = (1 - pulse2) * 0.5 * vis
      }
    }
  })

  return (
    <group>
      {/* Білгір: кітап + код призмасы */}
      <group ref={studyRef}>
        <mesh geometry={slab(0.66, 0.46, 0.09, 0.04, 0.02)} rotation={[0.25, 0, -0.08]} material={toy('#2E8EE0')} />
        <mesh position={[0, 0.03, 0.05]} material={toy('#FFFFFF', { roughness: 0.5 })}>
          <boxGeometry args={[0.56, 0.36, 0.04]} />
        </mesh>
        <mesh position={[0, 0.38, 0.08]} rotation={[0.1, 0.2, 0]} material={neon('#7AE7FF', 1.6)}>
          <octahedronGeometry args={[0.14, 0]} />
        </mesh>
      </group>

      {/* Сезім: жүрек + пульс шеңбері */}
      <group ref={feelRef}>
        <mesh geometry={heart} position={[0, 0.08, 0.04]} material={toy('#FF75B5', { emissive: '#FF4F9A', emissiveIntensity: 0.45 })} />
        <mesh rotation={[0.2, 0, 0]} material={neon('#D2B8FF', 1.3)}>
          <torusGeometry args={[0.42, 0.025, 12, 48]} />
        </mesh>
      </group>

      {/* Сергек: жалбыз түсті қозғалыс толқындары */}
      <group ref={moveRef} rotation-x={-Math.PI / 2}>
        <mesh ref={rip1}>
          <ringGeometry args={[0.72, 0.8, 64]} />
          <meshBasicMaterial color="#3AD6A0" transparent opacity={0.65} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={rip2}>
          <ringGeometry args={[0.72, 0.78, 64]} />
          <meshBasicMaterial color="#8FF5D1" transparent opacity={0.5} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

// 4) Соңғы 4.4–6.0 с: үш түсті жарық доғаларының Ayala белгісіне тоғысуы
function ConvergeTrails({ tRef }) {
  const grp = useRef()
  const colors = ['#2F9BEA', '#A584FF', '#24C792']
  useFrame(() => {
    const t = tRef.current
    if (!grp.current) return
    const k = smooth(4.35, 5.45, t)
    const fade = 1 - smooth(5.35, 5.85, t)
    grp.current.visible = k > 0.01 && fade > 0.01
    grp.current.rotation.z = t * 2.2
    grp.current.scale.setScalar(Math.max(0.05, 1.55 - k * 1.15))
    grp.current.children.forEach(m => { m.material.opacity = clamp(k * fade * 0.85, 0, 0.85) })
  })
  return (
    <group ref={grp} position={[0, 1.28, 0.25]}>
      {colors.map((c, i) => (
        <mesh key={c} rotation={[0.4, 0, (i * Math.PI * 2) / 3]}>
          <torusGeometry args={[1.15, 0.032, 10, 48, Math.PI * 0.85]} />
          <meshBasicMaterial color={c} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

// 5) Камера хореографиясы + Ayala роботы (16:9 және тар Android портретіне бейімделген)
export default function OpeningFilm3D({ startedAt, low = false }) {
  const { camera, size } = useThree()
  const tRef = useRef(0)
  const botRef = useRef()
  const haloTex = useMemo(glowTex, [])
  useEffect(() => () => haloTex.dispose(), [haloTex])

  useFrame(() => {
    const t = Math.max(0, (performance.now() - startedAt) / 1000)
    tRef.current = t

    // Портрет телефонда камера сәл артқа шегінеді — робот пен 3 мотив кадрдан шықпайды
    const aspect = size.width / Math.max(1, size.height)
    const portrait = aspect < 0.82
    const zBoost = portrait ? 2.65 : 0
    const targetFov = portrait ? 36 : 30
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = targetFov
      camera.updateProjectionMatrix()
    }

    // 0.0–1.1 с: алыстан жұмсақ бастау → 1.1–2.7 с: роботқа dolly → 2.7–4.4 с: 3 бағытты шолу доғасы → 4.4–6.0 с: ортаға тоғысу
    const dolly = smooth(0.85, 2.55, t)
    const arc = smooth(2.65, 4.35, t)
    const settle = smooth(4.35, 5.45, t)

    const angle = Math.sin(arc * Math.PI) * 0.42 * (1 - settle)
    const dist = lerp(11.4, 6.2, dolly) + lerp(0, 1.0, arc) - settle * 0.7 + zBoost
    const camX = Math.sin(angle) * dist * 0.55
    const camY = lerp(2.35, 1.48, dolly) + Math.sin(arc * Math.PI) * 0.25
    const camZ = Math.cos(angle) * dist

    camera.position.set(camX, camY, camZ)
    camera.lookAt(0, 1.22, 0)

    if (botRef.current) {
      const botIn = smooth(0.9, 1.85, t)
      const botOut = 1 - smooth(4.95, 5.65, t)
      const sc = Math.max(0.001, (0.68 + botIn * 0.34) * (0.45 + botOut * 0.55))
      botRef.current.scale.setScalar(sc)
      botRef.current.position.y = lerp(-0.85, 0.05, botIn) + Math.sin(t * 2.2) * 0.06
      botRef.current.rotation.y = Math.sin(t * 1.1) * 0.12
      botRef.current.visible = botIn > 0.02 && botOut > 0.02
    }
  })

  return (
    <>
      <StudioLights intensity={1.08} env={0.8} fill="#BBE6FF" rim="#D9C6FF" />
      <fog attach="fog" args={['#E6F4FF', 10, 26]} />
      <sprite position={[0, 1.35, -2.4]} scale={[7.5, 7.5, 1]}>
        <spriteMaterial map={haloTex} color="#FFFFFF" transparent opacity={0.55} depthWrite={false} />
      </sprite>
      <RisingLights tRef={tRef} count={low ? 14 : 26} />
      <group ref={botRef}>
        <Robot pose="wave" face="joy" shadow={false} look={false} />
      </group>
      <EmotionSpheres tRef={tRef} />
      <AssistantMotifs tRef={tRef} />
      <ConvergeTrails tRef={tRef} />
    </>
  )
}
