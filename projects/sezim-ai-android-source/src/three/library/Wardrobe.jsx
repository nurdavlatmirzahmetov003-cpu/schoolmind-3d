// Питомецтің киім шкафы (макет 03-my-pet-02-shop): әр зат роботқа киіледі және дүкен карточкасында жеке көрсетіледі.
// Бас киімдер — бас координатасында (басы y≈0, төбесі y=0.56, визор алды z≈0.64), киімдер — дене координатасында.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, gold, neon, tube, starGeom, heartGeom, slab, glowTex } from './materials'
import { Sparkle } from './Props'

const GOLD = '#F2C14E'
const velvet = (c, sh = '#6BB0D8') => toy(c, { roughness: 0.72, clearcoat: 0.05, sheen: 0.45, sheenRoughness: 0.45, sheenColor: new THREE.Color(sh) })
// Қошқар мүйіз өрнегі — алтын жіппен (canvas текстура)
const ornTex = (bg) => memo('orn|' + bg, () => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d')
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 128)
  g.strokeStyle = '#F6CF62'; g.lineCap = 'round'; g.lineWidth = 7
  g.beginPath(); g.moveTo(0, 10); g.lineTo(1024, 10); g.moveTo(0, 118); g.lineTo(1024, 118); g.stroke()
  for (let i = 0; i < 8; i++) {
    const x = i * 128 + 64
    g.lineWidth = 8; g.beginPath()
    for (const sx of [-1, 1]) {
      g.moveTo(x, 96); g.bezierCurveTo(x, 70, x + sx * 10, 40, x + sx * 30, 36)
      g.bezierCurveTo(x + sx * 52, 32, x + sx * 58, 62, x + sx * 42, 70); g.bezierCurveTo(x + sx * 30, 76, x + sx * 24, 62, x + sx * 32, 56)
      g.moveTo(x + sx * 10, 92); g.bezierCurveTo(x + sx * 34, 96, x + sx * 52, 92, x + sx * 60, 80)
    }
    g.stroke(); g.beginPath(); g.moveTo(x, 24); g.lineTo(x + 9, 40); g.lineTo(x, 56); g.lineTo(x - 9, 40); g.closePath(); g.fillStyle = '#F6CF62'; g.fill()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t
})
const ornMat = (bg) => memo('ornm|' + bg, () => new THREE.MeshPhysicalMaterial({ map: ornTex(bg), roughness: 0.45, metalness: 0.25, clearcoat: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#7BBCE0') }))

// ---------- Бас киімдер ----------
function Takiya() {
  const g = gold(GOLD)
  return (
    <group position-y={0.3} scale={[1, 1, 0.93]}>
      <mesh position-y={0.2} scale={[1, 0.55, 1]} material={velvet('#235B78', '#5FA8D0')}><sphereGeometry args={[0.6, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position-y={0.1} material={ornMat('#26607F')}><cylinderGeometry args={[0.6, 0.68, 0.22, 64, 1, true]} /></mesh>
      <mesh position-y={-0.01} rotation-x={Math.PI / 2} material={g}><torusGeometry args={[0.68, 0.03, 10, 64]} /></mesh>
      <mesh position-y={0.21} rotation-x={Math.PI / 2} material={g}><torusGeometry args={[0.6, 0.018, 8, 64]} /></mesh>
      {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 0.44, 0.38, Math.cos(a) * 0.44]} rotation={[Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7]} material={g}><torusGeometry args={[0.05, 0.011, 6, 16, Math.PI * 1.4]} /></mesh> })}
    </group>
  )
}
function Headphones() {
  const lav = toy('#82D0FF', { roughness: 0.28 }), pad = toy('#B5E3FF', { roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#E6F5FF') })
  return (
    <group>
      <mesh position-y={0.02} scale={[1, 0.92, 1]} material={lav}><torusGeometry args={[0.88, 0.075, 14, 64, Math.PI]} /></mesh>
      {[-1, 1].map(sx => (
        <group key={sx} position={[sx * 0.88, -0.05, 0]} rotation-z={-sx * Math.PI / 2}>
          <mesh material={lav}><cylinderGeometry args={[0.32, 0.32, 0.2, 40]} /></mesh>
          <mesh position-y={-0.12} rotation-x={Math.PI / 2} material={pad}><torusGeometry args={[0.24, 0.07, 12, 36]} /></mesh>
          <mesh position-y={0.115} rotation-x={-Math.PI / 2} material={toy('#5CBCF5', { roughness: 0.25, clearcoat: 1 })}><circleGeometry args={[0.26, 36]} /></mesh>
          <mesh position-y={0.13} rotation-x={-Math.PI / 2} geometry={heartGeom(0.02, 0.02)} scale={0.32} material={neon('#6FF0E0', 1.6)} />
        </group>
      ))}
    </group>
  )
}
function RoundGlasses() {
  const g = gold(GOLD)
  return (
    <group position={[0, 0.0, 0.72]}>
      {[-1, 1].map(sx => <group key={sx} position-x={sx * 0.27}>
        <mesh material={g}><torusGeometry args={[0.19, 0.026, 10, 40]} /></mesh>
        <mesh position-z={-0.005}><circleGeometry args={[0.185, 36]} /><meshPhysicalMaterial color="#95D5FF" transparent opacity={0.62} roughness={0.05} clearcoat={1} /></mesh>
      </group>)}
      <mesh position-y={0.04} material={g}><torusGeometry args={[0.08, 0.02, 8, 16, Math.PI]} /></mesh>
      {[-1, 1].map(sx => <mesh key={'t' + sx} geometry={tube([[sx * 0.46, 0, 0], [sx * 0.62, 0.02, -0.25], [sx * 0.72, 0, -0.55]], 0.016, 'temple' + sx)} material={g} />)}
    </group>
  )
}
function Crown() {
  const g = gold('#F5C24A')
  const pts = 7
  return (
    <group position-y={0.48}>
      <mesh material={g}><cylinderGeometry args={[0.5, 0.55, 0.24, 48, 1, true]} /></mesh>
      <mesh position-y={-0.11} rotation-x={Math.PI / 2} material={g}><torusGeometry args={[0.55, 0.035, 8, 48]} /></mesh>
      {Array.from({ length: pts }, (_, i) => { const a = (i / pts) * Math.PI * 2; return (
        <group key={i} position={[Math.sin(a) * 0.5, 0.2, Math.cos(a) * 0.5]}>
          <mesh material={g}><coneGeometry args={[0.09, 0.26, 4]} /></mesh>
          <mesh position-y={0.16} material={toy('#FFF3E0', { roughness: 0.15, clearcoat: 1 })}><sphereGeometry args={[0.05, 14, 12]} /></mesh>
        </group>) })}
      <mesh position={[0, 0.02, 0.56]} scale={[1, 1.3, 0.6]} material={toy('#4BABE8', { roughness: 0.05, clearcoat: 1, emissive: '#3BA0E0', emissiveIntensity: 0.3 })}><octahedronGeometry args={[0.09, 0]} /></mesh>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.34, 0.0, 0.42]} material={toy('#FF7FC8', { roughness: 0.05, clearcoat: 1, emissive: '#FF5FB8', emissiveIntensity: 0.25 })}><sphereGeometry args={[0.045, 12, 10]} /></mesh>)}
    </group>
  )
}
function Wizard() {
  return (
    <group position-y={0.44}>
      <mesh position-y={0.02} material={velvet('#39A1D8')}><cylinderGeometry args={[0.95, 0.95, 0.05, 48]} /></mesh>
      <mesh position={[0.05, 0.55, -0.05]} rotation-z={-0.14} material={velvet('#48B6F0')}><coneGeometry args={[0.55, 1.1, 40]} /></mesh>
      <mesh position={[0.06, 0.45, 0.38]} geometry={starGeom(0.05, 0.03)} scale={0.28} material={neon('#FFD45E', 1.4)} />
      <mesh position={[-0.2, 0.2, 0.46]} geometry={starGeom(0.04, 0.02)} scale={0.16} material={neon('#FFFFFF', 1.2)} />
    </group>
  )
}
function Cap() {
  return (
    <group position-y={0.34}>
      <mesh scale={[1, 0.62, 0.95]} material={toy('#FF6F9A', { roughness: 0.5 })}><sphereGeometry args={[0.66, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0, 0.02, 0.62]} rotation-x={-0.15} scale={[1, 0.12, 1]} material={toy('#E5507F', { roughness: 0.5 })}><cylinderGeometry args={[0.46, 0.46, 0.2, 32, 1, false, -Math.PI / 2, Math.PI]} /></mesh>
      <mesh position-y={0.42} material={toy('#FFFFFF')}><sphereGeometry args={[0.06, 14, 12]} /></mesh>
    </group>
  )
}
function Bow() {
  const pink = toy('#FF7FB8', { roughness: 0.4 })
  return (
    <group position={[0.48, 0.48, 0.15]} rotation-z={-0.35}>
      {[-1, 1].map(sx => <mesh key={sx} position-x={sx * 0.18} rotation-z={sx * -Math.PI / 2} scale={[1, 1, 0.5]} material={pink}><coneGeometry args={[0.17, 0.34, 24]} /></mesh>)}
      <mesh material={toy('#FF4F98')}><sphereGeometry args={[0.1, 20, 16]} /></mesh>
    </group>
  )
}
function Shades() {
  const m = toy('#12242E', { roughness: 0.05, metalness: 0.3 })
  return (
    <group position={[0, 0.0, 0.72]}>
      {[-1, 1].map(sx => <mesh key={sx} position-x={sx * 0.27} geometry={slab(0.36, 0.24, 0.04, 0.09, 0.015)} material={m} />)}
      <mesh position-y={0.05} material={m}><boxGeometry args={[0.16, 0.035, 0.03]} /></mesh>
      {[-1, 1].map(sx => <mesh key={'h' + sx} position={[sx * 0.27 - 0.08, 0.05, 0.04]} rotation-z={0.6} material={toy('#FFFFFF', { transparent: true, opacity: 0.5 })}><capsuleGeometry args={[0.012, 0.08, 3, 6]} /></mesh>)}
    </group>
  )
}
function StarGlasses() {
  return (
    <group position={[0, 0.0, 0.72]}>
      {[-1, 1].map(sx => <mesh key={sx} position-x={sx * 0.27} geometry={starGeom(0.04, 0.03)} scale={0.42} material={toy('#FFD45E', { emissive: '#FF9F43', emissiveIntensity: 0.25 })} />)}
      <mesh material={toy('#FFD45E')}><boxGeometry args={[0.14, 0.03, 0.03]} /></mesh>
    </group>
  )
}

// ---------- Киімдер (дене координатасы) ----------
const PROFILE = [[0, -0.4], [0.2, -0.398], [0.36, -0.36], [0.455, -0.24], [0.49, -0.07], [0.47, 0.1], [0.41, 0.24], [0.32, 0.34], [0.2, 0.4], [0, 0.42]]
export const bodyPart = (y0, y1, grow, phiStart, phiLen, key) => memo('wpart|' + key, () => {
  const curve = new THREE.SplineCurve(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)))
  const pts = curve.getPoints(60).filter(v => v.y >= y0 && v.y <= y1).map(v => new THREE.Vector2(v.x * grow + 0.012, v.y))
  const g = new THREE.LatheGeometry(pts, 64, phiStart, phiLen); g.computeVertexNormals(); return g
})
function Chapan({ card }) {
  const purple = velvet('#64B3E6', '#C2E8FF'), g = gold(GOLD)
  return (
    <group scale={[1, 1, 0.84]}>
      <mesh geometry={bodyPart(-0.42, 0.37, 1.08, 0.42, Math.PI * 2 - 0.84, 'chapan')} material={purple} />
      {[0.42, Math.PI * 2 - 0.46].map((ph, i) => <mesh key={i} geometry={bodyPart(-0.42, 0.37, 1.1, ph, 0.05, 'chtrim' + i)} material={g} />)}
      <mesh position-y={-0.37} rotation-x={Math.PI / 2} scale={[1.08, 1.08, 1]} material={g}><torusGeometry args={[0.37, 0.018, 8, 48]} /></mesh>
      {/* Алтын өрнек */}
      {[[-0.28, 0.05], [0.28, 0.05], [-0.26, -0.2], [0.26, -0.2]].map(([x, y], i) => (
        <group key={i} position={[x, y, 0.47]} rotation-y={x * 0.9}>
          <mesh material={g}><torusGeometry args={[0.07, 0.012, 6, 20, Math.PI * 1.6]} /></mesh>
          <mesh position-y={0.05} material={g}><torusGeometry args={[0.035, 0.01, 6, 14]} /></mesh>
        </group>
      ))}
      <mesh position-y={0.36} rotation-x={Math.PI / 2} scale={[1, 0.86, 1]} material={g}><torusGeometry args={[0.27, 0.03, 10, 48]} /></mesh>
      {/* Өрнекті алдыңғы жиек */}
      {[0, 1].map(i => <mesh key={'o' + i} geometry={bodyPart(-0.42, 0.34, 1.12, i ? Math.PI * 2 - 0.62 : 0.42, 0.2, 'chorn' + i)} material={ornMat('#58ABDE')} />)}
      {card && [-1, 1].map(sx => (
        <group key={sx} position={[sx * 0.46, 0.2, -0.02]} rotation-z={sx * 0.22}>
          <mesh position-y={-0.24} material={purple}><capsuleGeometry args={[0.13, 0.36, 10, 24]} /></mesh>
          <mesh position-y={-0.47} rotation-x={Math.PI / 2} material={g}><torusGeometry args={[0.13, 0.026, 10, 32]} /></mesh>
        </group>
      ))}
    </group>
  )
}
export function Cape() {
  // Иықтан артқа оралып, төменге қарай кеңейетін жамылғы
  const geo = useMemo(() => new THREE.PlaneGeometry(2, 1, 28, 20), [])
  const hem = useMemo(() => new THREE.PlaneGeometry(2, 0.08, 28, 1), [])
  const at = (u, v, t, out) => {
    const R = 0.36 + v * 0.34, a = u * (1.75 + v * 0.35), w = Math.sin(t * 2.4 + v * 4 + u * 3) * 0.05 * v
    out[0] = Math.sin(a) * R * 1.05; out[1] = 0.36 - v * 1.12 + Math.abs(Math.sin(u * 9)) * 0.03 * v; out[2] = -Math.cos(a) * R * 0.92 - v * 0.12 + w
  }
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, o = [0, 0, 0]
    for (const [gg, v0, dv] of [[geo, 0, 1], [hem, 0.96, 0.08]]) {
      const pos = gg.attributes.position, uv = gg.attributes.uv
      for (let i = 0; i < pos.count; i++) { at(uv.getX(i) * 2 - 1, v0 + (1 - uv.getY(i)) * dv, t, o); pos.setXYZ(i, o[0], o[1], o[2]) }
      pos.needsUpdate = true; gg.computeVertexNormals()
    }
  })
  return (
    <group>
      <mesh geometry={geo} frustumCulled={false}><meshPhysicalMaterial color="#3F9BD6" roughness={0.6} sheen={0.6} sheenColor="#9CD9FF" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={hem} frustumCulled={false} material={gold('#F2C14E')} />
      <mesh position-y={0.37} rotation-x={Math.PI / 2} scale={[1, 0.86, 1]} material={velvet('#4FABE6', '#B2E1FF')}><torusGeometry args={[0.31, 0.08, 12, 48]} /></mesh>
      <mesh position-y={0.42} rotation-x={Math.PI / 2} scale={[1, 0.86, 1]} material={gold('#F2C14E')}><torusGeometry args={[0.33, 0.018, 8, 48]} /></mesh>
      <mesh position={[0, 0.33, 0.33]} geometry={starGeom(0.05, 0.03)} scale={0.3} material={gold('#FFD45E')} />
    </group>
  )
}
function Scarf() {
  const red = toy('#FF5F8F', { roughness: 0.65, clearcoat: 0.1, sheen: 1, sheenColor: new THREE.Color('#FFD0E0') })
  return (
    <group position-y={0.36}>
      <mesh rotation-x={Math.PI / 2} scale={[1, 0.86, 1]} material={red}><torusGeometry args={[0.3, 0.11, 14, 40]} /></mesh>
      <mesh position={[0.18, -0.22, 0.33]} rotation-z={0.15} geometry={slab(0.17, 0.42, 0.06, 0.04, 0.02)} material={red} />
    </group>
  )
}
const numTex = () => memo('jersey10', () => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')
  g.font = '900 170px "Noto Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.lineWidth = 16; g.strokeStyle = '#ffffff'; g.strokeText('10', 128, 140); g.fillStyle = '#2F95CF'; g.fillText('10', 128, 140)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
})
function Jersey() {
  return (
    <group scale={[1, 1, 0.84]}>
      <mesh geometry={bodyPart(-0.3, 0.36, 1.05, 0, Math.PI * 2, 'jersey')} material={toy('#FFD23F', { roughness: 0.45 })} />
      <mesh position={[0, -0.02, 0.55]}><planeGeometry args={[0.42, 0.42]} /><meshBasicMaterial map={numTex()} transparent depthWrite={false} /></mesh>
    </group>
  )
}

// ---------- Әсерлер ----------
function FxHearts({ card }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((c, i) => { const t = (clock.elapsedTime * 0.32 + i / 7) % 1; c.position.set(Math.sin(i * 2.1 + t * 4) * (0.95 + (i % 3) * 0.1), 0.3 + t * 2.6, Math.cos(i * 1.7) * 0.4); c.scale.setScalar(Math.sin(t * Math.PI) * (card ? 0.55 : 0.28)) }) })
  return <group ref={g}>{Array.from({ length: 7 }, (_, i) => <mesh key={i} geometry={heartGeom(0.06, 0.04)} material={neon(['#FF6FA8', '#FF9AC9', '#FFB3D9'][i % 3], 1.4)} />)}</group>
}
function FxSparkle({ card }) {
  return <group>{[[-1.0, 2.2, 0.3, 0.16], [1.05, 1.8, 0.2, 0.12], [-0.8, 1.1, 0.4, 0.1], [0.9, 2.7, 0, 0.14], [0.2, 3.0, 0.2, 0.08]].map(([x, y, z, s], i) => <Sparkle key={i} position={[x, y, z]} scale={card ? s * 2.3 : s} phase={i * 1.3} color={i % 2 ? '#FFD45E' : '#9CD9FF'} />)}</group>
}
function FxAura() {
  const r = useRef()
  useFrame(({ clock }) => { if (r.current) r.current.rotation.z = clock.elapsedTime * 0.7 })
  return (
    <group>
      <group ref={r} position-y={0.06} rotation-x={-Math.PI / 2}>{['#FF6FA8', '#FFD166', '#5FF0C8', '#22B8F0', '#7BD1FF'].map((c, i) => <mesh key={c} material={neon(c, 1.3)}><torusGeometry args={[0.85 + i * 0.07, 0.014, 6, 64, Math.PI * 1.4]} /></mesh>)}</group>
      <sprite position-y={1.6} scale={[3.4, 3.8, 1]}><spriteMaterial map={glowTex()} color="#B2E1FF" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}

// Тіркелім: зат → компонент, роботтағы орны, карточкада көрсету баптауы
export const WEAR = {
  takiya: { C: Takiya, at: 'head', view: { y: -0.45, s: 1.25, rx: 0.35 } },
  headphones: { C: Headphones, at: 'head', view: { y: -0.05, s: 0.92, rx: 0.15, ry: 1.05 } },
  glasses: { C: RoundGlasses, at: 'head', view: { y: 0, z: -0.72, s: 1.7, rx: 0.15, ry: -0.3 } },
  crown: { C: Crown, at: 'head', view: { y: -0.6, s: 1.25, rx: 0.3 } },
  wizard: { C: Wizard, at: 'head', view: { y: -0.95, s: 0.95, rx: 0.2 } },
  cap: { C: Cap, at: 'head', view: { y: -0.45, s: 1.2, rx: 0.3, ry: 0.5 } },
  bow: { C: Bow, at: 'head', view: { x: -0.48, y: -0.48, s: 2.2, ry: 0.3 } },
  shades: { C: Shades, at: 'head', view: { z: -0.72, s: 1.7, rx: 0.15, ry: -0.3 } },
  stars: { C: StarGlasses, at: 'head', view: { z: -0.72, s: 1.6, ry: -0.25 } },
  chapan: { C: Chapan, at: 'body', sleeves: { color: '#64B3E6' }, view: { y: 0.05, s: 1.55, ry: 0.5 } },
  cape: { C: Cape, at: 'body', view: { y: 0.25, s: 1.15, rx: 0.25, ry: 0.5 } },
  scarf: { C: Scarf, at: 'body', view: { y: -0.3, s: 2.1, rx: 0.4 } },
  jersey: { C: Jersey, at: 'body', view: { s: 1.55, ry: 0.4 } },
  'fx-hearts': { C: FxHearts, at: 'fx', view: { y: -1.5, s: 0.9 } },
  'fx-sparkle': { C: FxSparkle, at: 'fx', view: { y: -1.8, s: 0.75 } },
  'fx-aura': { C: FxAura, at: 'fx', view: { y: -0.6, s: 0.6, rx: 0.6 } },
}

// Карточкадағы жеке көрініс
export function WearItem({ id }) {
  const w = WEAR[id]; const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = (w?.view.ry || 0) + Math.sin(clock.elapsedTime * 0.8) * 0.25; g.current.position.y = Math.sin(clock.elapsedTime * 1.4) * 0.04 } })
  if (!w) return null
  const v = w.view
  if (w.at === 'fx') return <group ref={g}><group position-y={-0.98} scale={0.56}><Robot pose="stand" face="happy" shadow={false} look={false} /><w.C card /></group></group>
  return <group ref={g}><group position={[v.x || 0, v.y || 0, v.z || 0]} rotation-x={v.rx || 0} scale={v.s || 1}><w.C card /></group></group>
}

// Киім киген робот
export function DressedRobot({ outfit = {}, ...p }) {
  const head = [outfit.hat, outfit.face].filter(id => WEAR[id]?.at === 'head').map(id => { const C = WEAR[id].C; return <C key={id} /> })
  const body = outfit.body && WEAR[outfit.body] ? (() => { const C = WEAR[outfit.body].C; return <C /> })() : null
  const fx = outfit.effect && WEAR[outfit.effect] ? (() => { const C = WEAR[outfit.effect].C; return <C /> })() : null
  const hideAntenna = ['crown', 'wizard', 'cap'].includes(outfit.hat)
  const sleeves = outfit.body ? WEAR[outfit.body]?.sleeves : null
  return (
    <group>
      <Robot {...p} antenna={!hideAntenna} headwear={head.length ? <>{head}</> : null} front={body} sleeves={sleeves} />
      {fx}
    </group>
  )
}
