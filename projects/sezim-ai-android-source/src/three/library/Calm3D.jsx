// 35–37-блоктар: Тыныштық аймағы — табиғат сахнасы (тау, көл, шөп, ағаш, гүлдер, тас үстінде медитация жасаған робот),
// 5-4-3-2-1 белгішелері (көз, қол, құлақ, гүл, кесе), аяқталу белгісі мен жарқыраған алаң — бәрі 3D.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, glowTex, tube } from './materials'
import { canvasTex } from './PetRoom3D'
import { Sparkle } from './Props'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const glass = (c, o = 0.75) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, clearcoat: 1, transparent: true, opacity: o, iridescence: 0.6, envMapIntensity: 1.3 })

// ================= Табиғат =================
const skyTex = () => canvasTex('calmSky', 64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7FB2F0'); gr.addColorStop(0.45, '#B9D6FA'); gr.addColorStop(0.75, '#E2F1FA'); gr.addColorStop(1, '#EEF5FB'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
function Mountains() {
  const peaks = [[-9, 3.6, 3.2, '#7D97D8'], [-5.5, 4.4, 3.8, '#6E88CC'], [-1.5, 3.4, 3, '#86A0DC'], [3.5, 4.0, 3.6, '#7690D2'], [8, 3.2, 3.2, '#8AA2DE'], [12, 3.8, 3.4, '#7B95D6']]
  return (
    <group position={[0, 0, -26]}>
      {peaks.map(([x, h, r, c], i) => (
        <group key={i} position-x={x * 1.6}>
          <mesh position-y={h} material={toy(c, { roughness: 0.9, clearcoat: 0, sheen: 0, envMapIntensity: 0.3 })}><coneGeometry args={[r * 1.7, h * 2.2, 7]} /></mesh>
          <mesh position-y={h * 1.62} material={toy('#F5FCFF', { roughness: 0.8, clearcoat: 0, envMapIntensity: 0.4 })}><coneGeometry args={[r * 0.55, h * 0.75, 7]} /></mesh>
        </group>
      ))}
      <mesh position={[0, 1.2, 4]}><planeGeometry args={[90, 3]} /><meshBasicMaterial color="#9DBE8A" /></mesh>
    </group>
  )
}
function Lake() {
  const m = useRef()
  useFrame(({ clock }) => { if (m.current) m.current.material.opacity = 0.82 + Math.sin(clock.elapsedTime * 0.8) * 0.04 })
  return <mesh ref={m} rotation-x={-Math.PI / 2} position={[0, 0.02, -14]}><planeGeometry args={[70, 16]} /><meshPhysicalMaterial color="#7FBDE6" roughness={0.08} clearcoat={1} transparent opacity={0.85} envMapIntensity={1.4} /></mesh>
}
export function Grass({ count = 7000, area = [44, 14], z = -6, ...p }) {
  const ref = useRef()
  const geo = useMemo(() => { const g = new THREE.ConeGeometry(0.025, 0.28, 3); g.translate(0, 0.14, 0); return g }, [])
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      o.position.set((Math.random() - 0.5) * area[0], 0, z + (Math.random() - 0.5) * area[1])
      o.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.5)
      o.scale.setScalar(0.7 + Math.random() * 0.9); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.set(['#7CC55A', '#8ED46A', '#6BB24C', '#A2DE7C'][i % 4]))
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [count, area, z])
  return <group {...p}><mesh rotation-x={-Math.PI / 2} position={[0, 0, z]}><planeGeometry args={[area[0] + 6, area[1] + 4]} /><meshStandardMaterial color="#86C866" roughness={1} /></mesh><instancedMesh ref={ref} args={[geo, null, count]}><meshStandardMaterial roughness={0.8} /></instancedMesh></group>
}
export function Flower({ color = '#8CC5F0', ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.25} material={toy('#5EA84A')}><cylinderGeometry args={[0.012, 0.016, 0.5, 6]} /></mesh>
      <group position-y={0.52}>
        {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09]} rotation={[Math.PI / 2 - 0.5, 0, a]} scale={[1, 1.5, 0.35]} material={toy(color, { roughness: 0.5 })}><sphereGeometry args={[0.07, 12, 10]} /></mesh> })}
        <mesh material={toy('#FFE08A', { roughness: 0.5 })}><sphereGeometry args={[0.05, 12, 10]} /></mesh>
      </group>
    </group>
  )
}
function Tree(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.012 })
  const leaves = [[0, 5.2, 0, 2.2], [-1.8, 4.6, 0.4, 1.7], [1.7, 4.8, -0.3, 1.8], [-0.6, 6.2, -0.2, 1.6], [1.0, 6.0, 0.5, 1.4], [-2.8, 4.0, 0.2, 1.2]]
  return (
    <group {...p} ref={g}>
      <mesh geometry={tube([[0, 0, 0], [0.2, 1.8, 0], [-0.1, 3.4, 0.1], [0.3, 4.8, 0]], 0.32, 'treeTrunk')} material={toy('#8A6248', { roughness: 0.9, clearcoat: 0 })} />
      <mesh geometry={tube([[0, 3.2, 0], [-1.2, 4.0, 0.2], [-2.6, 4.2, 0.2]], 0.12, 'treeBranch')} material={toy('#8A6248', { roughness: 0.9, clearcoat: 0 })} />
      {leaves.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[1, 0.8, 0.9]} material={toy(['#74BE52', '#86CC60', '#68AE48'][i % 3], { roughness: 0.75, clearcoat: 0, sheen: 0.4, sheenColor: new THREE.Color('#C8F0A0') })}><icosahedronGeometry args={[r, 2]} /></mesh>)}
    </group>
  )
}
function Rock(p) {
  const geo = useMemo(() => memo('calmRock', () => { const g = new THREE.SphereGeometry(1, 28, 20); const pos = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const n = 1 + Math.sin(v.x * 3.1) * 0.07 + Math.sin(v.z * 4.3 + v.y * 2) * 0.06; v.multiplyScalar(n); v.y = Math.max(v.y, -0.25) * 0.62; pos.setXYZ(i, v.x, v.y, v.z) } g.computeVertexNormals(); return g }), [])
  return <group {...p}><mesh geometry={geo} material={toy('#A8A4A0', { roughness: 0.85, clearcoat: 0.05, envMapIntensity: 0.4 })} /><mesh geometry={geo} scale={[0.7, 0.4, 0.7]} position={[0.2, 0.32, 0.1]} material={toy('#93B86E', { roughness: 0.9, clearcoat: 0 })} /></group>
}
function Clouds() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.position.x = Math.sin(clock.elapsedTime * 0.05) * 2 })
  const m = toy('#FFFFFF', { roughness: 0.9, clearcoat: 0, envMapIntensity: 0.5 })
  return <group ref={g}>{[[-14, 9, -24], [-4, 10.5, -26], [9, 9.5, -25], [16, 11, -27]].map(([x, y, z], k) => <group key={k} position={[x, y, z]}>{[[0, 0, 1.0], [1.0, 0.2, 0.8], [-1.0, 0.15, 0.75], [0.4, 0.55, 0.7]].map(([a, b, r], i) => <mesh key={i} position={[a, b, 0]} material={m}><sphereGeometry args={[r, 18, 14]} /></mesh>)}</group>)}</group>
}
export function NatureScene({ onPoke }) {
  return (
    <>
      <mesh position={[0, 8, -40]}><planeGeometry args={[160, 60]} /><meshBasicMaterial map={skyTex()} toneMapped={false} /></mesh>
      <directionalLight position={[6, 10, 6]} intensity={1.2} color="#FFF4E0" />
      <Clouds />
      <Mountains />
      <Lake />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 4]}><planeGeometry args={[140, 40]} /><meshStandardMaterial color="#84C664" roughness={1} /></mesh>
      <Grass />
      <Grass count={3500} area={[30, 8]} z={4} />
      <Tree position={[8.6, 0, -4.5]} scale={1.15} />
      {[[-6.5, 1.2, '#8CC5F0'], [-5.6, 2.6, '#A6D0F5'], [-4.2, 3.4, '#7BBEEA'], [4.8, 3.2, '#9CCEF4'], [6.2, 1.8, '#8CC5F0'], [3.2, 4.0, '#B8D8F7'], [-2.6, 4.2, '#8CC5F0'], [7.4, 3.6, '#A6D0F5']].map(([x, z, c], i) => <Flower key={i} color={c} position={[x, 0, z - 2]} scale={1.6} />)}
      <Rock position={[5.3, 0.1, 0.6]} scale={[2.2, 1.8, 1.8]} />
      <group position={[5.3, 1.25, 0.9]} rotation-y={-0.35}><Robot pose="meditate" face="calm" scale={1.3} shadow={false} onPoke={onPoke} /></group>
    </>
  )
}

// ================= 5-4-3-2-1 белгішелері =================
function Waves({ color = '#A6DEFF' }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((c, i) => { c.material.opacity = 0.35 + (Math.sin(clock.elapsedTime * 2.4 - i) + 1) * 0.25 }) })
  return <group ref={g}>{[0, 1].map(i => [-1, 1].map(sx => <mesh key={i + '' + sx} rotation-z={sx > 0 ? 0 : Math.PI} position-x={0}><torusGeometry args={[1.25 + i * 0.25, 0.025, 6, 40, 1.1]} /><meshBasicMaterial color={color} transparent toneMapped={false} /></mesh>))}</group>
}
export function SenseIcon({ kind = 'see' }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 0.8) * 0.3; g.current.position.y = Math.sin(clock.elapsedTime * 1.4) * 0.04 } })
  let body = null
  if (kind === 'see') body = (
    <group scale={[1, 0.62, 0.5]}>
      <mesh material={glass('#D6EDFF', 0.8)}><sphereGeometry args={[1, 48, 32]} /></mesh>
      <mesh position-z={0.72} scale={[0.58, 0.9, 0.5]} material={toy('#7FB4FF', { roughness: 0.1, clearcoat: 1 })}><sphereGeometry args={[0.6, 32, 24]} /></mesh>
      <mesh position-z={0.92} scale={[0.34, 0.54, 0.3]} material={toy('#2D58D8', { roughness: 0.05, clearcoat: 1 })}><sphereGeometry args={[0.6, 28, 20]} /></mesh>
      <mesh position={[0.12, 0.2, 1.02]} scale={[0.5, 0.8, 0.5]} material={neon('#FFFFFF', 1.2)}><sphereGeometry args={[0.08, 12, 10]} /></mesh>
    </group>
  )
  if (kind === 'touch') body = (
    <group scale={1.1}>
      <mesh position-y={-0.15} scale={[0.62, 0.62, 0.3]} material={toy('#FFD3B8', { roughness: 0.45 })}><sphereGeometry args={[0.6, 32, 24]} /></mesh>
      {[-0.27, -0.09, 0.09, 0.27].map((x, i) => <mesh key={i} position={[x, 0.42 - Math.abs(x) * 0.25, 0]} rotation-z={-x * 0.6} material={toy('#FFD3B8', { roughness: 0.45 })}><capsuleGeometry args={[0.08, 0.36 - Math.abs(x) * 0.25, 8, 12]} /></mesh>)}
      <mesh position={[-0.42, -0.12, 0.05]} rotation-z={0.95} material={toy('#FFD3B8', { roughness: 0.45 })}><capsuleGeometry args={[0.085, 0.28, 8, 12]} /></mesh>
      <mesh position={[0, -0.12, 0.2]} scale={0.18} material={neon('#FF8FC8', 1.2)}><sphereGeometry args={[1, 16, 12]} /></mesh>
    </group>
  )
  if (kind === 'hear') body = (
    <group scale={1.0}>
      <mesh rotation-z={0.2} scale={[0.75, 1.05, 0.5]} material={toy('#FFD3B8', { roughness: 0.45 })}><torusGeometry args={[0.55, 0.2, 16, 40, Math.PI * 1.6]} /></mesh>
      <mesh position={[0.05, -0.05, 0]} scale={[0.6, 0.8, 0.4]} material={toy('#F7B9A0', { roughness: 0.5 })}><sphereGeometry args={[0.3, 20, 16]} /></mesh>
    </group>
  )
  if (kind === 'smell') body = (
    <group scale={1.4} position-y={-0.55}>
      <mesh position-y={0.3} material={toy('#5EA84A')}><cylinderGeometry args={[0.03, 0.04, 0.6, 8]} /></mesh>
      <group position-y={0.65}>{Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17]} rotation={[Math.PI / 2 - 0.35, 0, a]} scale={[1, 1.6, 0.35]} material={toy('#A8CDF5', { roughness: 0.45 })}><sphereGeometry args={[0.12, 14, 10]} /></mesh> })}<mesh material={toy('#FFD45E')}><sphereGeometry args={[0.09, 14, 10]} /></mesh></group>
    </group>
  )
  if (kind === 'taste') body = (
    <group position-y={-0.2}>
      <mesh material={toy('#EEF8FF', { roughness: 0.25 })}><cylinderGeometry args={[0.5, 0.38, 0.75, 40, 1, true]} /></mesh>
      <mesh position-y={-0.37} material={toy('#EEF8FF', { roughness: 0.25 })}><cylinderGeometry args={[0.38, 0.38, 0.02, 40]} /></mesh>
      <mesh position-y={0.28} rotation-x={-Math.PI / 2}><circleGeometry args={[0.47, 40]} /><meshStandardMaterial color="#C98A5A" roughness={0.3} /></mesh>
      <mesh position={[0.56, 0, 0]} rotation-z={Math.PI / 2} material={toy('#EEF8FF', { roughness: 0.25 })}><torusGeometry args={[0.17, 0.05, 10, 24, Math.PI]} /></mesh>
      {[-0.15, 0.12].map((x, i) => <mesh key={i} position={[x, 0.75, 0]} geometry={tube([[0, -0.3, 0], [0.08, -0.1, 0], [-0.06, 0.1, 0], [0.04, 0.3, 0]], 0.025, 'steam' + i)}><meshBasicMaterial color="#FFFFFF" transparent opacity={0.7} toneMapped={false} /></mesh>)}
    </group>
  )
  return (
    <group>
      <group ref={g}>{body}</group>
      <Waves />
      {GLOW('#CFE3FF', 3.2, 0.45)}
    </group>
  )
}

// ================= 37: Аяқталу =================
const badgeGeo = () => memo('scallopBadge', () => {
  const s = new THREE.Shape(), n = 14
  for (let i = 0; i <= n * 8; i++) { const a = (i / (n * 8)) * Math.PI * 2, r = 0.62 + Math.cos(a * n) * 0.05; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y) }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 6, curveSegments: 8 }); g.center(); return g
})
export function DoneBadge(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 1.2) * 0.3; const b = 1 + Math.max(0, Math.sin(clock.elapsedTime * 2.2)) ** 8 * 0.08; g.current.scale.setScalar(b) } })
  return (
    <group {...p}>
      <group ref={g}>
        <mesh geometry={badgeGeo()} material={toy('#7BCDFF', { roughness: 0.25, clearcoat: 1, emissive: '#55B6F0', emissiveIntensity: 0.25 })} />
        <mesh position-z={0.17} geometry={tube([[-0.24, 0.0, 0], [-0.06, -0.18, 0], [0.28, 0.2, 0]], 0.06, 'checkMark')} material={toy('#FFFFFF', { roughness: 0.2 })} />
      </group>
      {[-0.7, -0.35, 0, 0.35, 0.7].map((a, i) => <mesh key={i} position={[Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0]} rotation-z={-a}><capsuleGeometry args={[0.025, 0.16, 4, 8]} /><meshBasicMaterial color="#FFFFFF" toneMapped={false} /></mesh>)}
      {GLOW('#B6E3FF', 2.6, 0.5)}
    </group>
  )
}
export function CalmPlatform(p) {
  const r = useRef()
  useFrame(({ clock }) => { if (r.current) r.current.children.forEach((c, i) => { c.material.opacity = 0.35 + Math.sin(clock.elapsedTime * 1.2 + i) * 0.15 }) })
  return (
    <group {...p}>
      <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[5, 64]} /><meshBasicMaterial map={glowTex()} color="#DCF1FF" transparent opacity={0.7} depthWrite={false} /></mesh>
      <group ref={r}>{[2.2, 3.2, 4.3].map((rad, i) => <mesh key={i} rotation-x={-Math.PI / 2} position-y={0.01}><torusGeometry args={[rad, 0.018, 6, 120]} /><meshBasicMaterial color="#FFFFFF" transparent toneMapped={false} /></mesh>)}</group>
      <Sparkle position={[-3, 1.6, 0.5]} scale={0.1} /><Sparkle position={[3.4, 2.4, 0]} scale={0.08} phase={2} color="#FFE08A" />
    </group>
  )
}
