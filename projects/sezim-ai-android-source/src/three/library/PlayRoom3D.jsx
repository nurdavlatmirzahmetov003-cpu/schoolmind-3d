// 21–22-блоктар: питомецтің ойын бөлмесі (макеттер 03-my-pet-05-feed, 03-my-pet-06-play).
// Дөңгелек/доғал терезе, қуыс-сөре, неон жүрек, шар-шамдар, үлпілдек кілем (мыңдаған талшық), пуф, кітаптар, тамақ пен доп — бәрі 3D.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, gold, neon, slab, starGeom, heartGeom, glowTex, tube } from './materials'
import { HangingPlant, Monstera, skyTex, canvasTex } from './PetRoom3D'
import { Sparkle } from './Props'

const GLOW = (color, scale = 1, opacity = 0.5, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const wallTex = () => canvasTex('pwall', 64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#BEDEF3'); gr.addColorStop(0.55, '#D0E8F7'); gr.addColorStop(1, '#E1F0FA'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
const floorTex = () => canvasTex('pfloor', 512, 512, (g, w, h) => {
  g.fillStyle = '#E8F0F6'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#EDF3F8' : '#E2ECF3'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(140, 176, 200,.18)'; g.fillRect(0, i * 64 + 62, w, 2); g.fillRect((i * 151) % w, i * 64, 2, 62) }
}, [4, 4])

// ---------- Үлпілдек кілем: InstancedMesh талшықтары ----------
export function FluffyRug({ r = 2.3, sy = 0.62, count = 4200, colors = ['#9CD3F6', '#8AC8F0', '#B2DEFA', '#80C3EC'], ...p }) {
  const ref = useRef()
  const geo = useMemo(() => new THREE.CapsuleGeometry(0.028, 0.06, 2, 5), [])
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r
      o.position.set(Math.cos(a) * d, 0.05 + Math.random() * 0.03, Math.sin(a) * d * sy)
      o.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * 3, (Math.random() - 0.5) * 0.9)
      const s = 0.8 + Math.random() * 0.6 - (d / r) * 0.25; o.scale.setScalar(s); o.updateMatrix()
      m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[i % colors.length]))
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [count, r, sy, colors])
  return (
    <group {...p}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} scale={[1, sy, 1]}><circleGeometry args={[r + 0.08, 72]} /><meshStandardMaterial color="#8EC7EB" roughness={1} /></mesh>
      <instancedMesh ref={ref} args={[geo, null, count]}><meshStandardMaterial roughness={0.95} /></instancedMesh>
    </group>
  )
}

// ---------- Шамдар ----------
export function HeartOrb(p) {
  const h = useRef()
  useFrame(({ clock }) => { if (h.current) h.current.scale.setScalar(0.5 + Math.max(0, Math.sin(clock.elapsedTime * 2.4)) ** 4 * 0.06) })
  const heartLine = useMemo(() => memo('heartLine', () => {
    const pts = []; for (let i = 0; i <= 64; i++) { const t = (i / 64) * Math.PI * 2; pts.push(new THREE.Vector3(16 * Math.sin(t) ** 3 / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17, 0)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.06, 8, true)
  }), [])
  return (
    <group {...p}>
      <mesh position-y={0.08} material={gold('#E9C47E')}><cylinderGeometry args={[0.36, 0.42, 0.16, 40]} /></mesh>
      <mesh position-y={0.62}><sphereGeometry args={[0.52, 40, 32]} /><meshPhysicalMaterial color="#FFF1FA" transparent opacity={0.32} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      <group ref={h} position-y={0.62}><mesh geometry={heartLine} material={neon('#FF8FC8', 1.8)} /></group>
      {GLOW('#FFB3DA', 1.8, 0.55, { position: [0, 0.62, 0] })}
      <pointLight position={[0, 0.7, 0.3]} intensity={1.6} distance={3} color="#FFB8DC" />
    </group>
  )
}
export function StarOrb(p) {
  const s = useRef()
  useFrame(({ clock }) => { if (s.current) s.current.rotation.y = clock.elapsedTime * 0.8 })
  return (
    <group {...p}>
      <mesh position-y={0.05} material={toy('#A2D5F5', { roughness: 0.3 })}><cylinderGeometry args={[0.3, 0.34, 0.1, 32]} /></mesh>
      <mesh position-y={0.38}><sphereGeometry args={[0.34, 32, 24]} /><meshPhysicalMaterial color="#FFF8E6" transparent opacity={0.35} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      <group ref={s} position-y={0.38}>{[0, 1, 2].map(i => <mesh key={i} position={[(i - 1) * 0.12, (i % 2) * 0.08 - 0.03, (i - 1) * 0.05]} geometry={starGeom(0.05, 0.03)} scale={0.16 - (i % 2) * 0.04} material={neon('#FFD45E', 1.6)} />)}</group>
      {GLOW('#FFE19A', 1.3, 0.6, { position: [0, 0.38, 0] })}
    </group>
  )
}
export function NeonHeart(p) {
  const geo = useMemo(() => memo('neonHeart', () => {
    const pts = []; for (let i = 0; i <= 80; i++) { const t = (i / 80) * Math.PI * 2; pts.push(new THREE.Vector3(16 * Math.sin(t) ** 3 / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17, 0)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.05, 10, true)
  }), [])
  const m = useRef()
  useFrame(({ clock }) => { if (m.current) m.current.material.emissiveIntensity = 1.6 + Math.sin(clock.elapsedTime * 2) * 0.3 })
  return <group {...p}><mesh ref={m} geometry={geo}><meshStandardMaterial color="#FFE6F4" emissive="#FF9ED2" emissiveIntensity={1.6} toneMapped={false} /></mesh>{GLOW('#FF9ED2', 2.6, 0.5)}</group>
}

// ---------- Жиһаз ----------
export function BookStack({ colors = ['#9CD3F5', '#8FD6E8', '#B5E3FF'], ...p }) {
  return (
    <group {...p}>
      {colors.map((c, i) => (
        <group key={i} position={[(i % 2) * 0.06, 0.1 + i * 0.2, 0]} rotation-y={(i - 1) * 0.12}>
          <mesh geometry={slab(1.1, 0.18, 0.78, 0.03, 0.015)} material={toy(c, { roughness: 0.45 })} />
          <mesh position={[0.02, 0, 0.01]} geometry={slab(1.06, 0.13, 0.76, 0.01, 0.005)} material={toy('#F8FCFF', { roughness: 0.8 })} />
        </group>
      ))}
    </group>
  )
}
export function Beanbag({ color = '#9AD0F2', pillow = 'star', ...p }) {
  const geo = useMemo(() => memo('beanbag', () => {
    const g = new THREE.SphereGeometry(1, 48, 32); const pos = g.attributes.position, v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const k = v.y < 0 ? 1 + 0.12 * (1 + v.y) : 1; v.x *= k; v.z *= k; v.y = v.y * 0.62 + (v.y > 0.2 && v.z < 0 ? 0.25 * v.y : 0) - Math.max(0, v.z) * Math.max(0, v.y) * 0.35; pos.setXYZ(i, v.x, v.y, v.z) }
    g.computeVertexNormals(); return g
  }), [])
  return (
    <group {...p}>
      <mesh position-y={0.6} geometry={geo} material={toy(color, { roughness: 0.62, clearcoat: 0.1, sheen: 0.5, sheenColor: new THREE.Color('#E0F3FF') })} />
      {pillow === 'star' && <mesh position={[0.05, 0.92, 0.25]} rotation={[-0.5, 0, 0.15]} geometry={starGeom(0.18, 0.12)} scale={0.95} material={toy('#FFF2D6', { roughness: 0.7 })} />}
      {pillow === 'heart' && <mesh position={[0.05, 0.95, 0.25]} rotation={[-0.4, 0, 0]} geometry={heartGeom(0.16, 0.12)} scale={0.65} material={toy('#D9EFFF', { roughness: 0.7 })} />}
    </group>
  )
}
export function Sofa(p) {
  const m = toy('#ADD9F5', { roughness: 0.6, clearcoat: 0.08, sheen: 0.4, sheenColor: new THREE.Color('#E8F6FF') })
  return (
    <group {...p}>
      <mesh position-y={0.42} geometry={slab(3.6, 0.7, 1.6, 0.34, 0.16)} material={m} />
      <mesh position={[0, 0.95, -0.62]} geometry={slab(3.6, 1.1, 0.5, 0.25, 0.14)} material={m} />
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 1.75, 0.75, 0]} geometry={slab(0.5, 0.9, 1.6, 0.24, 0.12)} material={m} />)}
      <mesh position={[0.4, 1.0, -0.2]} rotation={[-0.3, -0.2, 0.08]} geometry={heartGeom(0.16, 0.14)} scale={0.95} material={toy('#D5EEFF', { roughness: 0.7 })} />
    </group>
  )
}
export function RoundWindow(p) {
  return (
    <group {...p}>
      <mesh position-z={-0.04}><circleGeometry args={[1.5, 64]} /><meshBasicMaterial map={skyTex()} toneMapped={false} /></mesh>
      <mesh material={toy('#FFFFFF', { roughness: 0.3 })}><torusGeometry args={[1.5, 0.12, 16, 80]} /></mesh>
      <mesh position-z={-0.02} material={toy('#DCEEFB', { roughness: 0.6 })}><ringGeometry args={[1.6, 2.05, 80]} /></mesh>
      {GLOW('#FFFFFF', [4.5, 4.5, 1], 0.25)}
    </group>
  )
}
export function ArchWindow(p) {
  const frame = toy('#FFFFFF', { roughness: 0.35 })
  const glass = useMemo(() => memo('archGlass', () => {
    const s = new THREE.Shape(), w = 3.6, h = 4.6, r = 1.8
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-w / 2, 0)
    const g = new THREE.ShapeGeometry(s, 48); const uv = g.attributes.uv, pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, pos.getY(i) / h)
    return g
  }), [])
  const archLine = useMemo(() => memo('archLine', () => { const pts = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * 1.8, 2.8 + Math.sin(a) * 1.8, 0)) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.09, 10, false) }), [])
  return (
    <group {...p}>
      <mesh geometry={glass} position-z={-0.03}><meshBasicMaterial map={skyTex()} toneMapped={false} /></mesh>
      <mesh geometry={archLine} material={frame} />
      {[-1.8, 1.8].map(x => <mesh key={x} position={[x, 1.4, 0]} material={frame}><boxGeometry args={[0.18, 2.8, 0.18]} /></mesh>)}
      <mesh position={[0, 1.6, 0]} material={frame}><boxGeometry args={[0.1, 3.2, 0.12]} /></mesh>
      <mesh position={[0, 2.0, 0]} material={frame}><boxGeometry args={[3.6, 0.08, 0.1]} /></mesh>
      <mesh position={[0, 0, 0.12]} material={frame}><boxGeometry args={[4.0, 0.14, 0.5]} /></mesh>
      {GLOW('#FFFFFF', [6, 6, 1], 0.2, { position: [0, 2.3, 0.2] })}
    </group>
  )
}
export function Niche({ books = true, plant = true, star = false, ...p }) {
  const geo = useMemo(() => memo('niche', () => {
    const s = new THREE.Shape(), w = 2.2, h = 2.6, r = 1.1
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-w / 2, 0)
    return new THREE.ShapeGeometry(s, 40)
  }), [])
  return (
    <group {...p}>
      <mesh geometry={geo} material={toy('#E7F3FB', { roughness: 0.9, clearcoat: 0, emissive: '#E6F4FF', emissiveIntensity: 0.15 })} />
      <mesh position={[0, 1.05, 0.2]} geometry={slab(2.2, 0.12, 0.4, 0.04, 0.02)} material={toy('#F1F8FD', { roughness: 0.5 })} />
      {books && ['#A2D5F5', '#8FD0EA', '#B8E4FF', '#68B4DE', '#94CEF0'].map((c, i) => <mesh key={i} position={[-0.6 + i * 0.13, 1.37 + (i % 2) * 0.03, 0.2]} rotation-z={i === 4 ? -0.18 : 0} material={toy(c, { roughness: 0.5 })}><boxGeometry args={[0.11, 0.55 - (i % 3) * 0.06, 0.32]} /></mesh>)}
      {plant && <HangingPlant position={[0.55, 1.12, 0.22]} scale={1.25} />}
      {star && <mesh position={[0.1, 0.35, 0.3]} rotation-y={-0.2} geometry={starGeom(0.2, 0.14)} scale={0.95} material={toy('#FFF0CC', { roughness: 0.7 })} />}
    </group>
  )
}
export function Shell({ width = 22 }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[width, 14]} /><meshStandardMaterial map={floorTex()} roughness={0.4} /></mesh>
      <mesh position={[0, 4, -3.6]}><planeGeometry args={[width, 8]} /><meshStandardMaterial map={wallTex()} roughness={0.95} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[1.5, 0.008, -0.5]}><planeGeometry args={[7, 3]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.28} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  )
}

// ---------- Тамақ ----------
const crumbTex = () => canvasTex('cookie', 256, 256, (g, w, h) => {
  g.fillStyle = '#E3A65A'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,220,150,.35)' : 'rgba(150,80,20,.22)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2) }
})
const sugarTex = () => canvasTex('baursak', 256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#F7C574'); gr.addColorStop(1, '#D9832E'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 380; i++) { const y = Math.random() ** 2.6 * h; g.fillStyle = `rgba(255,255,255,${0.75 - y / h * 0.6})`; g.beginPath(); g.arc(Math.random() * w, y, 1.6 + Math.random() * 1.6, 0, Math.PI * 2); g.fill() }
})
const lumpy = (key, k = 0.08) => memo('lumpy|' + key, () => {
  const g = new THREE.SphereGeometry(1, 48, 32); const pos = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const n = 1 + Math.sin(v.x * 7 + v.y * 3) * k * 0.5 + Math.sin(v.z * 9 - v.y * 5) * k * 0.5; v.multiplyScalar(n); pos.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals(); return g
})
const boltGeo = () => memo('bolt', () => {
  const s = new THREE.Shape(); s.moveTo(0.05, 0.32); s.lineTo(-0.16, -0.02); s.lineTo(-0.01, -0.02); s.lineTo(-0.07, -0.32); s.lineTo(0.16, 0.06); s.lineTo(0.01, 0.06); s.lineTo(0.05, 0.32)
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 3 })
})
export function Food({ id, ...p }) {
  if (id === 'battery') return (
    <group {...p}>
      <mesh><cylinderGeometry args={[0.36, 0.36, 0.86, 48]} /><meshPhysicalMaterial color="#13A9E6" emissive="#0B8FD8" emissiveIntensity={0.55} roughness={0.1} clearcoat={1} envMapIntensity={0.5} /></mesh>
      <mesh position-y={0.47} material={toy('#86CCF5', { roughness: 0.25, metalness: 0.3 })}><cylinderGeometry args={[0.38, 0.38, 0.12, 48]} /></mesh>
      <mesh position-y={0.58} material={toy('#A3DAFA', { roughness: 0.25, metalness: 0.3 })}><cylinderGeometry args={[0.16, 0.18, 0.1, 32]} /></mesh>
      <mesh position-y={-0.47} material={toy('#86CCF5', { roughness: 0.25, metalness: 0.3 })}><cylinderGeometry args={[0.38, 0.38, 0.12, 48]} /></mesh>
      <mesh position={[0, 0, 0.36]} geometry={boltGeo()} material={neon('#FFFFFF', 1.6)} />
      {GLOW('#7FE6FF', 1.6, 0.4)}
    </group>
  )
  if (id === 'cookie') return (
    <group {...p}>
      <mesh scale={[0.62, 0.22, 0.62]} geometry={lumpy('cookie', 0.06)}><meshStandardMaterial map={crumbTex()} color="#D08A3C" roughness={0.72} /></mesh>
      {[[0.2, 0.3], [-0.25, 0.12], [0.05, -0.2], [-0.1, 0.38], [0.35, -0.12], [-0.32, -0.25], [0.12, 0.05], [-0.42, 0.08]].map(([x, z], i) => <mesh key={i} position={[x, 0.2 - (x * x + z * z) * 0.38, z]} rotation-y={i} scale={[0.08, 0.055, 0.075]} geometry={lumpy('chip', 0.25)} material={toy('#5A2E14', { roughness: 0.5 })} />)}
    </group>
  )
  return (
    <group {...p}>
      {[[-0.28, 0, 0.12, 0.34], [0.3, 0.02, 0.08, 0.33], [0.02, 0.06, -0.22, 0.36]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[r, r * 0.92, r]} rotation-y={i} geometry={lumpy('baursak' + i, 0.1)}><meshStandardMaterial map={sugarTex()} color="#EFA24A" roughness={0.75} /></mesh>
      ))}
    </group>
  )
}

// Жүрекшелер шашырауы
function Hearts({ fire, at }) {
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = fire.current ? (clock.elapsedTime - fire.current) / 1.4 : 2
    g.current.visible = t >= 0 && t < 1
    g.current.children.forEach((c, i) => { const a = (i / 7) * Math.PI * 2; c.position.set(at[0] + Math.cos(a) * t * 0.9, at[1] + t * 1.2 + Math.sin(a) * 0.2, at[2] + 0.3); c.scale.setScalar(Math.sin(Math.min(1, t) * Math.PI) * 0.4) })
  })
  return <group ref={g}>{Array.from({ length: 7 }, (_, i) => <mesh key={i} geometry={heartGeom(0.08, 0.05)} material={neon(['#FF7EB6', '#FFB0D8', '#A8DBFF'][i % 3], 1.5)} />)}</group>
}

// ---------- Тамақтандыру сахнасы ----------
const ROBOT_AT = [-2.15, 0, 0.4]
export function FeedScene({ feed = null, hungry = false, onPoke }) {
  const food = useRef(), fire = useRef(0), fly = useRef(null)
  const [state, setState] = useState({ pose: 'sitWave', face: hungry ? 'sad' : 'happy', jump: 0 })
  useEffect(() => { setState(s => ({ ...s, face: hungry ? 'sad' : 'happy' })) }, [hungry])
  useEffect(() => {
    if (!feed) return
    fly.current = { t0: null, id: feed.id }
    setState(s => ({ ...s, pose: 'present', face: 'wow' }))
  }, [feed])
  useFrame(({ clock }) => {
    const f = fly.current, m = food.current
    if (!m) return
    if (!f) { m.visible = false; return }
    if (f.t0 === null) f.t0 = clock.elapsedTime
    const t = Math.min(1, (clock.elapsedTime - f.t0) / 1.1)
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
    const from = [1.2, 2.6, 2.2], to = [ROBOT_AT[0] + 0.05, 1.55, ROBOT_AT[2] + 0.75]
    m.visible = true
    m.position.set(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e + Math.sin(e * Math.PI) * 0.9, from[2] + (to[2] - from[2]) * e)
    m.rotation.set(t * 4, t * 6, 0); m.scale.setScalar(0.55 * (1 - Math.max(0, t - 0.8) * 5))
    if (t >= 1) {
      fly.current = null; m.visible = false; fire.current = clock.elapsedTime
      setState(s => ({ pose: 'cheer', face: 'joy', jump: s.jump + 1 }))
      setTimeout(() => setState(s => ({ ...s, pose: 'sitWave', face: 'love' })), 1300)
      setTimeout(() => setState(s => ({ ...s, face: 'happy' })), 3200)
    }
  })
  return (
    <>
      <directionalLight position={[-6, 7, 4]} intensity={0.9} color="#FFF3E2" />
      <Shell />
      <RoundWindow position={[-6.6, 2.7, -3.5]} scale={0.95} />
      <Niche position={[-1.9, 1.75, -3.55]} scale={0.95} />
      <NeonHeart position={[-0.75, 2.75, -3.45]} scale={0.4} />
      <group position={[-0.3, 1.75, -3.35]}>
        <mesh geometry={slab(1.4, 0.1, 0.5, 0.04, 0.02)} material={toy('#EDF6FC', { roughness: 0.5 })} />
        <StarOrb position={[0, 0.05, 0]} />
      </group>
      <FluffyRug position={[ROBOT_AT[0] + 0.2, 0, ROBOT_AT[2] + 0.2]} r={2.5} />
      <HeartOrb position={[-3.45, 0, 1.3]} scale={0.9} />
      <BookStack position={[-3.0, 0, 3.4]} rotation-y={0.35} scale={1.0} />
      <Robot pose={state.pose} face={state.face} jumpKey={state.jump} onPoke={onPoke} position={ROBOT_AT} scale={1.08} shadow={false} />
      <group ref={food} visible={false}>{feed && <Food id={feed.id} />}</group>
      <Hearts fire={fire} at={[ROBOT_AT[0], 2.2, ROBOT_AT[2]]} />
      <Beanbag position={[5.4, 0, -1.6]} pillow={null} scale={1.1} />
      <Sofa position={[3.6, 0, 3.0]} rotation-y={-0.25} />
      <Monstera position={[6.2, 0, 2.6]} scale={1.1} />
      <Sparkle position={[-0.6, 3.1, -1]} scale={0.1} phase={1} />
      <Sparkle position={[-3.4, 3.6, -1]} scale={0.08} phase={2.4} color="#FFE08A" />
    </>
  )
}

// ---------- Ойын сахнасы ----------
const ballMat = () => memo('ballMat', () => new THREE.MeshPhysicalMaterial({ color: '#3FE6B0', emissive: '#14C995', emissiveIntensity: 0.6, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.92, iridescence: 0.4 }))
export function Ball({ ...p }) {
  return (
    <group {...p}>
      <mesh material={ballMat()}><sphereGeometry args={[0.42, 48, 36]} /></mesh>
      <mesh rotation={[0.4, 0, 0.6]}><torusGeometry args={[0.42, 0.03, 10, 64, Math.PI * 1.2]} /><meshStandardMaterial color="#E9FFF7" emissive="#BFFFEA" emissiveIntensity={0.6} /></mesh>
      <mesh position={[-0.14, 0.18, 0.34]} scale={[1, 0.6, 0.4]}><sphereGeometry args={[0.08, 12, 8]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.85} /></mesh>
      {GLOW('#7FFFD8', 1.8, 0.45)}
    </group>
  )
}
// Доп траекториясы: робот қолынан → жоғары → қайта қолына (throwKey сайын)
export function PlayScene({ throwKey = 0, onCatch, onPoke, mood = 'happy' }) {
  const ball = useRef(), trail = useRef(), st = useRef({ t0: -1, key: 0 })
  const [rob, setRob] = useState({ pose: 'leap', face: mood, jump: 0 })
  const ROB = [-1.9, -0.05, 0.6]
  useFrame(({ clock }) => {
    const s = st.current, b = ball.current; if (!b) return
    const t = clock.elapsedTime
    if (s.key !== throwKey) { s.key = throwKey; s.t0 = t; setRob(r => ({ ...r, pose: 'invite', face: 'wow' })) }
    const k = s.t0 < 0 ? -1 : (t - s.t0) / 2.2
    if (k < 0 || k >= 1) {
      // Тыныш күйде доп ауада қалқып тұрады
      b.position.set(1.15, 3.55 + Math.sin(t * 1.6) * 0.12, 0.6); b.rotation.y = t * 0.6
      if (k >= 1 && s.t0 > 0) { s.t0 = -1; setRob(r => ({ pose: 'cheer', face: 'joy', jump: r.jump + 1 })); onCatch?.(); setTimeout(() => setRob(r => ({ ...r, pose: 'leap', face: mood })), 1600) }
    } else {
      const x = 1.15 + Math.sin(k * Math.PI * 2) * 2.6, y = 3.55 + Math.sin(k * Math.PI) * 1.4 - Math.sin(k * Math.PI * 2) * 0.6, z = 0.6 + Math.sin(k * Math.PI) * -1.2
      b.position.set(x, y, z); b.rotation.set(t * 3, t * 4, 0)
    }
    if (trail.current) trail.current.visible = k < 0 || k >= 1
  })
  const trailGeo = useMemo(() => memo('ballTrail', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.4, 2.2, 0.8], [-0.1, 2.9, 0.75], [0.35, 3.35, 0.65], [0.85, 3.5, 0.6]].map(v => new THREE.Vector3(...v))), 60, 0.012, 6, false)), [])
  return (
    <>
      <directionalLight position={[6, 7, 2]} intensity={1.0} color="#FFF4E4" />
      <Shell width={26} />
      <ArchWindow position={[4.6, 0.55, -3.5]} scale={1.05} />
      <Niche position={[-5.0, 1.0, -3.55]} scale={1.15} star />
      <FluffyRug position={[-0.6, 0, 0.6]} r={3.3} sy={0.42} count={5200} />
      <Beanbag position={[4.0, 0, -1.2]} pillow="star" scale={1.15} />
      <BookStack position={[4.1, 0, 0.6]} rotation-y={-0.2} scale={0.95} colors={['#9CD3F5', '#B5E3FF']} />
      <Monstera position={[6.3, 0, -2.2]} scale={1.05} />
      <Robot pose={rob.pose} face={rob.face} jumpKey={rob.jump} onPoke={onPoke} position={ROB} rotation-y={0.4} scale={1.42} shadow />
      <group ref={ball}><Ball /></group>
      <mesh ref={trail} geometry={trailGeo}><meshBasicMaterial color="#FFFFFF" transparent opacity={0.65} toneMapped={false} depthWrite={false} /></mesh>
    </>
  )
}
