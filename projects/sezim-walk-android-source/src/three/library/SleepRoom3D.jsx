// 23-блок: питомец ұйықтап жатқан кешкі бөлме (макет 03-my-pet-07-sleep) + қуат жинайтын 3D батарея.
// Бұлт-бас тақтайлы төсек, тоқыма көрпе, ұйықтаған жұлдыз бен ай жастықшалар, сөре, ілмелі гүл, жұлдыз шам,
// қабырғадағы жүрек-жазба мен сурет, кешкі қала терезесі, саңырауқұлақ шам, лаванда — бәрі 3D.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, slab, starGeom, glowTex } from './materials'
import { HangingPlant, Lavender, canvasTex } from './PetRoom3D'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const plush = (c) => toy(c, { roughness: 0.72, clearcoat: 0.05, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(c), envMapIntensity: 0.45 })

// ---------- Текстуралар ----------
const duskTex = () => canvasTex('dusk', 512, 768, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6EBBD8'); gr.addColorStop(0.45, '#9AC7E6'); gr.addColorStop(0.7, '#F2A7C4'); gr.addColorStop(1, '#F7C3B2'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(255,255,255,.25)'; [[90, 160, 70], [330, 240, 90], [200, 330, 60]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); g.fill() })
  for (let i = 0; i < 16; i++) {
    const bw = 30 + (i * 37) % 40, bh = 120 + (i * 71) % 200, x = i * 34 - 10, y = h - bh
    g.fillStyle = i % 2 ? '#3E728F' : '#4B83A3'; g.fillRect(x, y, bw, bh)
    g.fillStyle = '#FFD98A'; for (let k = 0; k < 10; k++) if ((i * 7 + k * 3) % 4 === 0) g.fillRect(x + 6 + (k % 3) * 9, y + 12 + Math.floor(k / 3) * 22, 5, 7)
  }
})
const knit2 = () => canvasTex('knit2', 256, 256, (g, w, h) => {
  g.fillStyle = '#82C4EC'; g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 14) for (let x = 0; x < w; x += 14) {
    g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.ellipse(x + 4, y + 7, 3.5, 6.5, -0.55, 0, Math.PI * 2); g.fill()
    g.fillStyle = 'rgba(30, 98, 140,.2)'; g.beginPath(); g.ellipse(x + 10, y + 7, 3.5, 6.5, 0.55, 0, Math.PI * 2); g.fill()
  }
}, [5, 4])
const sleepFace = () => canvasTex('sleepFace', 256, 128, (g) => {
  g.strokeStyle = '#2A485C'; g.lineWidth = 7; g.lineCap = 'round'
  ;[84, 172].forEach(x => { g.beginPath(); g.arc(x, 50, 18, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke() })
  g.beginPath(); g.arc(128, 70, 16, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke()
  g.fillStyle = 'rgba(255,140,180,.55)'; [56, 200].forEach(x => { g.beginPath(); g.ellipse(x, 86, 16, 9, 0, 0, Math.PI * 2); g.fill() })
})
const noteTex = () => canvasTex('heartNote', 256, 256, (g, w, h) => {
  g.fillStyle = '#F6E3F4'; g.fillRect(0, 0, w, h)
  g.strokeStyle = '#E58AB8'; g.lineWidth = 9; g.lineJoin = 'round'
  g.beginPath(); g.moveTo(128, 196); g.bezierCurveTo(40, 140, 50, 70, 100, 70); g.bezierCurveTo(118, 70, 128, 84, 128, 98); g.bezierCurveTo(128, 84, 138, 70, 156, 70); g.bezierCurveTo(206, 70, 216, 140, 128, 196); g.stroke()
})
const photoTex = () => canvasTex('polaroid', 256, 300, (g, w, h) => {
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h)
  const gr = g.createLinearGradient(0, 18, 0, 230); gr.addColorStop(0, '#5E78D6'); gr.addColorStop(0.55, '#E79BC0'); gr.addColorStop(1, '#F6B98E'); g.fillStyle = gr; g.fillRect(18, 18, w - 36, 212)
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(90, 90, 46, 14, 0, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#3A6D86'; g.beginPath(); g.moveTo(18, 230); g.lineTo(80, 170); g.lineTo(130, 205); g.lineTo(190, 150); g.lineTo(238, 200); g.lineTo(238, 230); g.fill()
})

// ---------- Бөліктер ----------
function Walls() {
  return (
    <group>
      <mesh position={[0, 3.2, -2.4]}><planeGeometry args={[16, 8]} /><meshStandardMaterial color="#92C3DE" roughness={0.95} /></mesh>
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[16, 10]} /><meshStandardMaterial color="#BBDCF0" roughness={0.6} /></mesh>
      {/* Терезе (оң жақ) */}
      <group position={[3.55, 3.0, -2.35]}>
        <mesh position-z={-0.02}><planeGeometry args={[2.4, 3.6]} /><meshBasicMaterial map={duskTex()} toneMapped={false} /></mesh>
        {[-1.2, 0, 1.2].map(x => <mesh key={x} position={[x, 0, 0.03]} material={toy('#E2F1FA', { roughness: 0.4 })}><boxGeometry args={[0.12, 3.7, 0.12]} /></mesh>)}
        <mesh position={[0, -0.2, 0.03]} material={toy('#E2F1FA', { roughness: 0.4 })}><boxGeometry args={[2.4, 0.08, 0.1]} /></mesh>
        <mesh position={[0, -1.85, 0.2]} material={toy('#E6F3FB', { roughness: 0.4 })}><boxGeometry args={[2.8, 0.14, 0.5]} /></mesh>
        {GLOW('#F2B3D2', [5, 6, 1], 0.25, { position: [0, 0, 0.3] })}
      </group>
      {/* Жоғарғы сөре */}
      <group position={[-1.2, 4.55, -2.2]}>
        <mesh geometry={slab(3.6, 0.14, 0.5, 0.04, 0.02)} material={toy('#E6F3FB', { roughness: 0.5 })} />
        {['#7AC0E8', '#A2D5F5', '#68B4DE', '#94CEF0'].map((c, i) => <mesh key={i} position={[0.15 + i * 0.2, 0.42, 0]} material={toy(c, { roughness: 0.5 })}><boxGeometry args={[0.17, 0.72 - (i % 2) * 0.08, 0.4]} /></mesh>)}
        <HangingPlant position={[-1.05, 0.08, 0.05]} scale={1.5} />
        <group position={[1.35, 0.45, 0.1]}>
          <mesh geometry={starGeom(0.2, 0.12)} scale={1.1} material={toy('#FFE08A', { emissive: '#FFC233', emissiveIntensity: 1.1 })} />
          {GLOW('#FFD45E', 2.2, 0.75)}
          <pointLight intensity={2.2} distance={4.5} color="#FFD58A" />
        </group>
      </group>
      {/* Жүрек-жазба мен сурет */}
      <mesh position={[1.25, 3.55, -2.33]} rotation-z={-0.06}><planeGeometry args={[0.75, 0.75]} /><meshStandardMaterial map={noteTex()} roughness={0.9} /></mesh>
      <mesh position={[1.25, 3.95, -2.3]} material={toy('#FF8FB8')}><sphereGeometry args={[0.04, 10, 8]} /></mesh>
      <mesh position={[2.0, 3.0, -2.3]} rotation-z={-0.12}><planeGeometry args={[0.9, 1.05]} /><meshStandardMaterial map={photoTex()} roughness={0.8} /></mesh>
    </group>
  )
}
function CloudHeadboard(p) {
  const geo = useMemo(() => memo('cloudBoard', () => {
    const s = new THREE.Shape(); s.moveTo(-2.1, 0)
    s.lineTo(-2.1, 1.1); s.absarc(-1.45, 1.15, 0.65, Math.PI, Math.PI * 0.25, true); s.absarc(-0.35, 1.55, 0.75, Math.PI * 0.85, Math.PI * 0.15, true)
    s.absarc(0.75, 1.5, 0.7, Math.PI * 0.85, Math.PI * 0.2, true); s.absarc(1.55, 1.05, 0.55, Math.PI * 0.8, 0, true); s.lineTo(2.1, 0); s.lineTo(-2.1, 0)
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 6, curveSegments: 24 })
  }), [])
  const edge = useMemo(() => memo('cloudEdge', () => {
    const pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = Math.PI - t * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * 2.15, 1.2 + Math.sin(a) * 0.75 + Math.sin(t * Math.PI * 4) * 0.12, 0.5)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.025, 6, false)
  }), [])
  return (
    <group {...p}>
      <mesh geometry={geo} material={plush('#A8D9F7')} />
      <mesh geometry={edge} material={neon('#FFE6F6', 1.4)} />
      {GLOW('#FFD9F0', [6, 3, 1], 0.25, { position: [0, 1.6, 0.4] })}
    </group>
  )
}
export function Blanket({ breath, ...p }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(4.3, 3.0, 64, 48); g.rotateX(-Math.PI / 2)
    g.userData.base = g.attributes.position.array.slice(); return g
  }, [])
  useFrame(({ clock }) => {
    const pos = geo.attributes.position, b = geo.userData.base, t = clock.elapsedTime, br = (Math.sin(t * 1.1) + 1) / 2
    for (let i = 0; i < pos.count; i++) {
      const x = b[i * 3], z = b[i * 3 + 2]
      // Аяқтар мен денеге сай бүктемелер, шеттері төмен салбырайды
      const legs = Math.exp(-((x + 0.32) ** 2) / 0.12) * 0.38 + Math.exp(-((x - 0.32) ** 2) / 0.12) * 0.38
      const body = Math.exp(-(x * x) / 0.9 - ((z + 0.7) ** 2) / 0.6) * (0.68 + br * 0.04)
      const edgeX = Math.max(0, Math.abs(x) - 1.6), edgeZ = Math.max(0, z - 1.2)
      const y = 0.28 + Math.max(legs * Math.exp(-((z + 0.2) ** 2) / 2.2), body) - edgeX * 0.55 - edgeZ * 0.6 + Math.sin(x * 6 + z * 3) * 0.015
      pos.setXYZ(i, x, y, z)
    }
    pos.needsUpdate = true; geo.computeVertexNormals()
  })
  return (
    <group {...p}>
      <mesh geometry={geo} frustumCulled={false}><meshStandardMaterial map={knit2()} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0.35, 0.4, 0.75]} rotation={[-1.25, 0, 0.2]} geometry={starGeom(0.2, 0.12)} scale={0.7} material={plush('#FFE3A8')} />
    </group>
  )
}
function StarPlush(p) {
  return (
    <group {...p}>
      <mesh geometry={starGeom(0.34, 0.22)} scale={1.0} material={plush('#FFD15C')} />
      <mesh position={[0, 0.0, 0.24]}><planeGeometry args={[0.7, 0.35]} /><meshBasicMaterial map={sleepFace()} transparent depthWrite={false} /></mesh>
    </group>
  )
}
function MoonPlush(p) {
  const geo = useMemo(() => memo('moonPlush', () => {
    const s = new THREE.Shape(); s.absarc(0, 0, 0.62, Math.PI * 0.35, Math.PI * 1.65, false)
    s.absarc(0.38, 0, 0.5, Math.PI * 1.75, Math.PI * 0.25, true)
    return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 6, curveSegments: 32 })
  }), [])
  return (
    <group {...p}>
      <mesh geometry={geo} material={plush('#CCECFF')} />
      <mesh position={[-0.28, 0.02, 0.36]} rotation-z={0.15}><planeGeometry args={[0.46, 0.23]} /><meshBasicMaterial map={sleepFace()} transparent depthWrite={false} /></mesh>
    </group>
  )
}
function MushroomLamp(p) {
  const l = useRef()
  useFrame(({ clock }) => { if (l.current) l.current.material.opacity = 0.6 + Math.sin(clock.elapsedTime * 1.2) * 0.06 })
  return (
    <group {...p}>
      <mesh position-y={0.32} material={toy('#D9ECFB', { roughness: 0.35 })}><cylinderGeometry args={[0.13, 0.22, 0.64, 32]} /></mesh>
      <mesh position-y={0.62} scale={[1, 0.62, 1]} material={toy('#FFF2D8', { emissive: '#FFD9A0', emissiveIntensity: 1.0, roughness: 0.3 })}><sphereGeometry args={[0.55, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <sprite ref={l} position-y={0.8} scale={2.6}><spriteMaterial map={glowTex()} color="#FFDFA6" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <pointLight position={[0, 0.7, 0.4]} intensity={3.2} distance={5} color="#FFD49A" />
    </group>
  )
}
function Nightstand(p) {
  return (
    <group {...p}>
      <mesh position-y={0.6} geometry={slab(1.4, 1.2, 0.95, 0.12, 0.05)} material={toy('#E6F3FB', { roughness: 0.45 })} />
      <mesh position={[0, 0.55, 0.49]} geometry={slab(1.15, 0.38, 0.04, 0.06, 0.02)} material={toy('#DAECF7', { roughness: 0.45 })} />
      <mesh position={[0.4, 0.55, 0.53]} material={toy('#B6DAF2')}><sphereGeometry args={[0.04, 10, 8]} /></mesh>
    </group>
  )
}
function Zzz() {
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.children.forEach((c, i) => { const t = (clock.elapsedTime * 0.28 + i / 3) % 1; c.position.set(0.5 + t * 0.6 + Math.sin(t * 6) * 0.08, 2.4 + t * 1.2, 0.3); c.material.opacity = Math.sin(t * Math.PI) * 0.9; c.scale.setScalar(0.18 + t * 0.2) })
  })
  const geo = useMemo(() => memo('zGeo', () => {
    const s = new THREE.Shape(); s.moveTo(-0.5, 0.5); s.lineTo(0.5, 0.5); s.lineTo(0.5, 0.32); s.lineTo(-0.18, -0.32); s.lineTo(0.5, -0.32); s.lineTo(0.5, -0.5); s.lineTo(-0.5, -0.5); s.lineTo(-0.5, -0.32); s.lineTo(0.18, 0.32); s.lineTo(-0.5, 0.32); s.closePath()
    return new THREE.ShapeGeometry(s)
  }), [])
  return <group ref={g}>{[0, 1, 2].map(i => <mesh key={i} geometry={geo}><meshBasicMaterial color="#E2F4FF" transparent opacity={0.8} toneMapped={false} depthWrite={false} /></mesh>)}</group>
}

export default function SleepRoom({ awake = false, onPoke, jumpKey = 0 }) {
  return (
    <>
      <hemisphereLight args={['#B8E4FF', '#4B86A8', 0.35]} />
      <Walls />
      {/* Төсек */}
      <group position={[-0.6, 0, -0.4]}>
        <CloudHeadboard position={[0, 0.2, -1.55]} />
        <mesh position-y={0.3} geometry={slab(4.4, 0.6, 3.6, 0.2, 0.1)} material={plush('#91CBEE')} />
        <mesh position-y={0.68} geometry={slab(4.1, 0.3, 3.4, 0.14, 0.08)} material={plush('#F0F9FF')} />
        {[-1.0, 1.0].map(x => <mesh key={x} position={[x, 1.15, -1.15]} rotation-x={-0.5} geometry={slab(1.7, 0.95, 0.4, 0.3, 0.16)} material={plush('#AEDAF6')} />)}
        <Robot pose={awake ? 'sitWave' : 'tuck'} face={awake ? 'happy' : 'sleepy'} onPoke={onPoke} jumpKey={jumpKey} position={[0, 0.72, -0.55]} scale={1.15} shadow={false} look={awake} />
        <Blanket position={[0, 0.72, 0.3]} />
        <StarPlush position={[-1.55, 1.35, 0.35]} rotation={[-0.25, 0.35, 0.15]} />
        <MoonPlush position={[1.65, 1.45, -0.55]} rotation={[-0.15, -0.4, -0.25]} scale={0.85} />
        {!awake && <Zzz />}
      </group>
      <Nightstand position={[3.2, 0, -1.2]} />
      <MushroomLamp position={[3.05, 1.2, -1.25]} />
      <Lavender position={[3.65, 1.2, -0.95]} scale={0.55} />
    </>
  )
}

// ---------- Қуат батареясы (оң панель) ----------
export function ChargeBattery({ level = 0.78 }) {
  const fill = useRef(), rays = useRef(), bolt = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (fill.current) { fill.current.scale.x += (Math.max(0.04, level) - fill.current.scale.x) * 0.08; fill.current.position.x = -0.82 + fill.current.scale.x * 0.82 }
    if (rays.current) rays.current.children.forEach((r, i) => { const k = (Math.sin(t * 3 - i * 0.6) + 1) / 2; r.material.opacity = 0.35 + k * 0.6; r.scale.y = 0.8 + k * 0.35 })
    if (bolt.current) bolt.current.material.emissiveIntensity = 0.5 + (Math.sin(t * 4) + 1) * 0.25
  })
  const boltGeo = useMemo(() => memo('chargeBolt', () => {
    const s = new THREE.Shape(); s.moveTo(0.06, 0.42); s.lineTo(-0.22, -0.03); s.lineTo(-0.02, -0.03); s.lineTo(-0.1, -0.42); s.lineTo(0.22, 0.08); s.lineTo(0.02, 0.08); s.lineTo(0.06, 0.42)
    return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3 })
  }), [])
  return (
    <group>
      <mesh geometry={slab(2.1, 1.2, 0.9, 0.28, 0.08)}><meshPhysicalMaterial color="#C9F7EA" transparent opacity={0.22} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      <mesh position={[1.12, 0, 0]} geometry={slab(0.18, 0.5, 0.5, 0.08, 0.03)} material={toy('#B6E9F5', { roughness: 0.3 })} />
      <mesh ref={fill} position={[-0.2, 0, 0]} scale={[0.75, 1, 1]} geometry={slab(1.64, 0.92, 0.66, 0.16, 0.05)} material={toy('#1FD39A', { emissive: '#0FB57F', emissiveIntensity: 0.55, roughness: 0.2 })} />
      <mesh ref={bolt} position={[0, 0, 0.42]} geometry={boltGeo} material={toy('#FFFFFF', { emissive: '#CFFFF0', emissiveIntensity: 0.7 })} />
      <group ref={rays}>
        {[-1.0, -0.6, -0.2, 0.2, 0.6, 1.0].map((a, i) => <mesh key={i} position={[Math.sin(a * 1.1) * 1.75, 0.35 + Math.cos(a * 1.1) * 0.95, 0]} rotation-z={-a * 1.1}><capsuleGeometry args={[0.035, 0.28, 4, 8]} /><meshBasicMaterial color="#8BCCF2" transparent toneMapped={false} /></mesh>)}
      </group>
      {[[-1.1, -0.65, 0.45], [-0.55, -0.75, 0.38], [0.9, -0.68, 0.42], [1.4, -0.62, 0.32]].map(([x, y, r], i) => <mesh key={i} position={[x, y, 0.2]} scale={[1, 0.7, 0.8]} material={plush('#E4F4FF')}><sphereGeometry args={[r, 24, 18]} /></mesh>)}
      {GLOW('#7CF2C8', [4, 2.6, 1], 0.45)}
    </group>
  )
}
