// Үш роботтың әлемдері (4-кезең): Білгір — Білім қаласы, Сезім — Эмоция аралдары, Сергек — Сергек алқабы.
// Әр әлем: жүзіп тұрған арал + өз безендіруі + роботы. Робот алдымен қол бұлғап сәлемдеседі, сосын өз позасына ауысады.
// Камера: [0.1, 1.7, 9.4] → [0.1, 1.15, 0] (Landing сахнасымен бірдей масштаб).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { StudyBot, HeartBot, PulseBot } from '../library/BotKits'
import { Island, Cloud, Float, Sparkle, Heart, OrbitRing } from '../library/Props'
import { CodeSnow } from '../library/EntryFx'
import { toy, neon, veil, crystal, gold, slab, glowTex, memo } from '../library/materials'
import { ROBOTS } from '../../data/robots'

export const WORLD_CAM = { position: [0.1, 1.7, 9.4], fov: 30, target: [0.1, 1.15, 0] }

// Сәлемдесу позасынан өз позасына ауысу
function useGreetPose(greet, final, ms = 3800) {
  const [pose, setPose] = useState(greet ? 'wave' : final)
  useEffect(() => {
    if (!greet) { setPose(final); return }
    setPose('wave'); const t = setTimeout(() => setPose(final), ms); return () => clearTimeout(t)
  }, [greet, final, ms])
  return pose
}

// Жұмсақ жарқыл (робот артындағы түсті шуақ)
function Halo({ color, position = [0, 1.4, -1.6], scale = 6, opacity = 0.55 }) {
  const tex = useMemo(glowTex, [])
  useEffect(() => () => tex.dispose(), [tex])
  return <sprite position={position} scale={scale}><spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} /></sprite>
}

// Мәтінді текстураға салу (голограмма тақта, белгілер)
const textTex = (lines, { w = 512, h = 320, color = '#8FF3FF', size = 44, bg = 'rgba(10,40,80,0.0)' } = {}) => memo(`tt|${lines.join('|')}|${w}|${h}|${color}|${size}`, () => {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.font = `700 ${size}px Consolas, "Courier New", monospace`; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 12
  lines.forEach((l, i) => g.fillText(l, 28, 64 + i * size * 1.35))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
})

// ===================== Білім қаласы (Білгір) =====================
const BOOK_COLORS = ['#5B8DEF', '#7BC6FF', '#9C8CFF', '#5ED0E8', '#FFC857', '#7FA8FF']
function BookTower({ n = 6, seed = 1, ...p }) {
  const books = useMemo(() => Array.from({ length: n }, (_, i) => {
    const r = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; const f = r - Math.floor(r)
    return { c: BOOK_COLORS[(i + seed) % BOOK_COLORS.length], w: 0.55 + f * 0.25, ry: (f - 0.5) * 0.8, y: i * 0.13 }
  }), [n, seed])
  return (
    <group {...p}>
      {books.map((b, i) => (
        <group key={i} position-y={b.y + 0.065} rotation-y={b.ry}>
          <mesh geometry={slab(b.w, 0.4, 0.11, 0.03, 0.015)} rotation-x={Math.PI / 2} material={toy(b.c, { roughness: 0.35 })} />
          <mesh material={toy('#FFF8EC', { roughness: 0.8, clearcoat: 0 })}><boxGeometry args={[b.w - 0.05, 0.1, 0.36]} /></mesh>
        </group>
      ))}
    </group>
  )
}
function HoloBoard(p) {
  const tex = textTex(['def salem(at):', '  print("Сәлем,", at)', '', 'if bilim > 0:', '  ösu += 1'], { w: 640, h: 400, size: 40 })
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.material.opacity = 0.82 + Math.sin(clock.elapsedTime * 3) * 0.06 })
  return (
    <Float amp={0.05} speed={1.1} rot={0.04} {...p}>
      <mesh geometry={slab(1.7, 1.1, 0.04, 0.12, 0.02)} material={toy('#173E73', { transparent: true, opacity: 0.88, roughness: 0.15, emissive: '#1D5BAA', emissiveIntensity: 0.35 })} />
      <mesh ref={ref} position-z={0.1}><planeGeometry args={[1.6, 1.0]} /><meshBasicMaterial map={tex} transparent opacity={0.85} toneMapped={false} depthWrite={false} /></mesh>
      <mesh position-y={-0.62} material={neon('#7FE6FF', 1.4)}><boxGeometry args={[1.5, 0.02, 0.02]} /></mesh>
    </Float>
  )
}
function Lamp(p) {
  return (
    <Float amp={0.1} speed={1.3} {...p}>
      <mesh material={toy('#FFF3C4', { emissive: '#FFD45C', emissiveIntensity: 0.9, roughness: 0.2 })}><sphereGeometry args={[0.2, 24, 18]} /></mesh>
      <mesh position-y={-0.22} material={gold()}><cylinderGeometry args={[0.09, 0.11, 0.12, 20]} /></mesh>
      <Halo color="#FFE58A" position={[0, 0, -0.1]} scale={1.3} opacity={0.7} />
    </Float>
  )
}
export function KnowledgeWorld({ greet = true, talking = false, codeSnow = 14 }) {
  const pose = useGreetPose(greet, 'teach')
  return (
    <group>
      <Halo color={ROBOTS.study.colors.glow} />
      <Float amp={0.05} speed={0.8} rot={0.02}>
        <Island top="#DCEBFF" sprouts={false} scale={1.06} />
        <BookTower n={7} seed={1} position={[-1.25, 0, -0.35]} />
        <BookTower n={4} seed={3} position={[1.3, 0, -0.25]} scale={0.9} />
        <BookTower n={2} seed={5} position={[0.95, 0, 0.75]} scale={0.7} />
        <StudyBot pose={pose} talking={talking} books={false} position={[0.05, 0.02, 0.15]} />
      </Float>
      <HoloBoard position={[-2.3, 2.15, -0.9]} rotation-y={0.35} scale={0.85} />
      <Lamp position={[2.05, 2.55, -0.4]} />
      <Float amp={0.12} speed={0.6} position={[2.9, 0.9, -2.2]}><Island grass={false} sprouts={false} scale={0.38} /><BookTower n={3} seed={7} scale={0.4} position-y={0.02} /></Float>
      <Float amp={0.1} speed={0.7} phase={2} position={[-3.1, 0.4, -2.6]}><Island grass={false} sprouts={false} scale={0.32} /></Float>
      {codeSnow > 0 && <CodeSnow count={codeSnow} size={[7, 5.5, 3]} center={[0.1, 1.9, -1.4]} />}
      {[[-1.8, 3.1, -0.6], [1.6, 3.4, -1], [2.7, 1.8, 0.2]].map((q, i) => <Sparkle key={i} position={q} phase={i * 1.7} scale={0.6} color="#BFE0FF" />)}
    </group>
  )
}

// ===================== Эмоция аралдары (Сезім) =====================
function CrystalCluster({ color = '#C9A8FF', ...p }) {
  const m = crystal(color, '#FFE6FA')
  return (
    <group {...p}>
      {[[0, 0.32, 0, 0.32, 0], [0.22, 0.2, 0.08, 0.2, 0.4], [-0.2, 0.18, 0.05, 0.18, -0.35], [0.05, 0.14, 0.24, 0.14, 0.2]].map(([x, y, z, s, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation-z={rz} scale={[s * 0.6, s * 1.5, s * 0.6]} material={m}><octahedronGeometry args={[1, 0]} /></mesh>
      ))}
    </group>
  )
}
function FloatHearts() {
  const g = useRef()
  const items = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: (i - 3) * 0.95 + Math.sin(i * 3.1) * 0.3, z: -1.2 - (i % 3) * 0.5, v: 0.18 + (i % 4) * 0.05, ph: i * 1.3, s: 0.12 + (i % 3) * 0.05, c: ['#FF8FD2', '#C9A8FF', '#FFB6E3'][i % 3] })), [])
  useFrame(({ clock }) => {
    const T = clock.elapsedTime
    g.current?.children.forEach((h, i) => { const it = items[i], y = ((T * it.v + it.ph) % 4); h.position.set(it.x + Math.sin(T + it.ph) * 0.15, y, it.z); h.scale.setScalar(it.s * Math.min(1, y * 2) * Math.min(1, (4 - y) * 1.5)) })
  })
  return <group ref={g}>{items.map((it, i) => <Heart key={i} color={it.c} />)}</group>
}
const EMO_GEMS = ['joy', 'calm', 'surprise', 'sadness', 'anger']
export function EmotionWorld({ greet = true, talking = false, onGem, selected }) {
  const pose = useGreetPose(greet, 'heartHands')
  return (
    <group>
      <Halo color={ROBOTS.psy.colors.glow} opacity={0.6} />
      <Float amp={0.06} speed={0.7} rot={0.02}>
        <Island top="#F4E4FF" grass={false} sprouts={false} scale={1.06} />
        <CrystalCluster position={[-1.2, 0, -0.2]} color="#C9A8FF" />
        <CrystalCluster position={[1.25, 0, 0.1]} scale={0.8} color="#FFB6E3" />
        <CrystalCluster position={[0.8, 0, -0.75]} scale={0.6} color="#9FD8FF" />
        <HeartBot pose={pose} talking={talking} position={[0.05, 0.02, 0.15]} />
        <OrbitRing position={[0.1, 1.5, 0.1]} radius={2.25} depth={0.6} tilt={0.4} roll={-0.03} gems={EMO_GEMS} gemScale={0.5} speed={0.12} onPick={onGem} selected={selected} />
      </Float>
      <Cloud position={[-2.4, 2.9, -1.6]} scale={0.7} tint="#F3D9FF" />
      <Cloud position={[2.6, 0.8, -1.4]} scale={0.55} tint="#FFD9EF" />
      <Float amp={0.12} speed={0.6} position={[-3.0, 0.6, -2.4]}><Island grass={false} sprouts={false} top="#FFE2F3" scale={0.35} /><CrystalCluster scale={0.35} color="#FFB6E3" /></Float>
      <Float amp={0.1} speed={0.8} phase={1.5} position={[3.0, 2.3, -2.6]}><Island grass={false} sprouts={false} top="#E9DCFF" scale={0.3} /></Float>
      <FloatHearts />
    </group>
  )
}

// ===================== Сергек алқабы (Сергек) =====================
function Tree({ s = 1, c = '#4FC97A', ...p }) {
  return (
    <group {...p} scale={s}>
      <mesh position-y={0.18} material={toy('#C98F5A', { roughness: 0.6, clearcoat: 0.1 })}><cylinderGeometry args={[0.05, 0.07, 0.36, 10]} /></mesh>
      {[[0.5, 0.32], [0.74, 0.25], [0.95, 0.17]].map(([y, r], i) => <mesh key={i} position-y={y} material={toy(c, { roughness: 0.45 })}><coneGeometry args={[r, 0.36, 18]} /></mesh>)}
    </group>
  )
}
function Sun(p) {
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.z = clock.elapsedTime * 0.2 })
  return (
    <group {...p}>
      <Halo color="#FFE27A" position={[0, 0, -0.1]} scale={2.6} opacity={0.8} />
      <mesh material={toy('#FFE066', { emissive: '#FFC93C', emissiveIntensity: 0.9, roughness: 0.3 })}><sphereGeometry args={[0.42, 32, 24]} /></mesh>
      <group ref={ref}>{Array.from({ length: 10 }, (_, i) => <mesh key={i} rotation-z={(i / 10) * Math.PI * 2} position={[Math.cos((i / 10) * Math.PI * 2) * 0.62, Math.sin((i / 10) * Math.PI * 2) * 0.62, 0]} material={toy('#FFD84D', { emissive: '#FFC93C', emissiveIntensity: 0.6 })}><capsuleGeometry args={[0.035, 0.12, 4, 8]} /></mesh>)}</group>
    </group>
  )
}
function Waterfall(p) {
  const strips = useRef()
  useFrame(({ clock }) => { strips.current?.children.forEach((m, i) => { const y = -(((clock.elapsedTime * 0.9 + i * 0.25) % 1)) * 1.4; m.position.y = y; m.material.opacity = 0.75 * (1 + y / 1.4) }) })
  return (
    <group {...p}>
      <mesh position-y={-0.7} material={veil('#9FE6FF', 0.45)}><planeGeometry args={[0.42, 1.4]} /></mesh>
      <group ref={strips}>{Array.from({ length: 4 }, (_, i) => <mesh key={i} position-x={(i - 1.5) * 0.09}><planeGeometry args={[0.05, 0.35]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.7} depthWrite={false} toneMapped={false} /></mesh>)}</group>
    </group>
  )
}
function Bottle(p) {
  return (
    <group {...p}>
      <mesh position-y={0.2} material={new THREE.MeshPhysicalMaterial({ color: '#8FD8FF', transmission: 0.6, roughness: 0.08, thickness: 0.2, transparent: true, opacity: 0.85 })}><cylinderGeometry args={[0.09, 0.09, 0.38, 20]} /></mesh>
      <mesh position-y={0.42} material={toy('#20C997')}><cylinderGeometry args={[0.06, 0.06, 0.07, 16]} /></mesh>
    </group>
  )
}
function Dumbbell(p) {
  const w = toy('#2FB98C', { roughness: 0.3 })
  return (
    <group {...p} rotation-z={Math.PI / 2}>
      <mesh material={toy('#DDE7EE', { roughness: 0.2, metalness: 0.4 })}><cylinderGeometry args={[0.025, 0.025, 0.4, 12]} /></mesh>
      {[-0.17, 0.17].map(y => <mesh key={y} position-y={y} material={w}><cylinderGeometry args={[0.08, 0.08, 0.08, 20]} /></mesh>)}
    </group>
  )
}
export function HealthWorld({ greet = true, talking = false }) {
  const pose = useGreetPose(greet, 'flex')
  return (
    <group>
      <Sun position={[2.3, 3.2, -2.2]} />
      <Halo color={ROBOTS.sport.colors.glow} opacity={0.5} />
      <Float amp={0.05} speed={0.8} rot={0.02}>
        <Island top="#C9F2B8" scale={1.06} />
        {/* жүгіру жолы */}
        <mesh position-y={0.025} rotation-x={-Math.PI / 2} scale={[1, 0.72, 1]} material={toy('#FF9F80', { roughness: 0.7, clearcoat: 0 })}><ringGeometry args={[1.05, 1.2, 64]} /></mesh>
        <Tree position={[-1.3, 0, -0.35]} s={1.25} />
        <Tree position={[-0.9, 0, -0.85]} s={0.85} c="#6AD88E" />
        <Tree position={[1.35, 0, -0.5]} s={1.05} c="#3FBF6F" />
        <Bottle position={[0.85, 0.02, 0.65]} />
        <Dumbbell position={[-0.75, 0.1, 0.75]} />
        <PulseBot pose={pose} talking={talking} position={[0.05, 0.02, 0.15]} />
        <Waterfall position={[1.5, -0.02, 0.3]} rotation-y={-0.6} scale={[1, 0.65, 1]} />
      </Float>
      {/* артқы жасыл төбелер */}
      {[[-3.4, -2.0, -5.5, 1.3, '#8EE0A0'], [3.6, -2.1, -5.8, 1.5, '#7AD693'], [0.2, -2.6, -7, 2.2, '#A6EBB5']].map(([x, y, z, s, c], i) => (
        <mesh key={i} position={[x, y, z]} scale={[s * 1.3, s, s * 0.6]} material={toy(c, { roughness: 0.6, clearcoat: 0.1 })}><sphereGeometry args={[1, 32, 20]} /></mesh>
      ))}
      <Cloud position={[-2.3, 3.0, -1.8]} scale={0.6} tint="#E6F7FF" />
      {[[-2.0, 2.2, 0.3], [2.4, 1.6, 0.4]].map((q, i) => <Sparkle key={i} position={q} phase={i * 2} scale={0.5} color="#DFFFF1" />)}
    </group>
  )
}

export const WORLDS = { study: KnowledgeWorld, psy: EmotionWorld, sport: HealthWorld }
