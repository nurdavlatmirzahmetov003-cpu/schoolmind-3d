// Ayala AI 3D заттары — макеттердегі әр нысан кодпен құрылған (сурет қиылмаған).
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PAL, memo, toy, rubber, neon, veil, gold, crystal, glowTex, shadowTex, heartGeom, starGeom, starShape, slab, tube, roundedRectShape } from './materials'
import { EMOTIONS } from '../../lib/emotions'
import { drawGemFace } from '../../lib/gemFaces'

const { lerp } = THREE.MathUtils
const useHover = () => {
  const [h, set] = useState(false)
  return [h, { onPointerOver: (e) => { e.stopPropagation(); set(true); document.body.style.cursor = 'pointer' }, onPointerOut: () => { set(false); document.body.style.cursor = '' } }]
}
const Glow = ({ color = '#fff', scale = 1, opacity = 0.5, position }) => (
  <sprite position={position} scale={scale}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
)
export const Shadow = ({ w = 1, d = 0.8, y = 0, opacity = 1 }) => (
  <mesh rotation-x={-Math.PI / 2} position-y={y + 0.002} scale={[w, d, 1]}><planeGeometry /><meshBasicMaterial map={shadowTex()} transparent opacity={opacity} depthWrite={false} /></mesh>
)
// Жайлап қалқу (барлық заттарға)
export function Float({ children, amp = 0.06, speed = 1.4, rot = 0.12, phase = 0, ...p }) {
  const g = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + phase
    g.current.position.y = Math.sin(t) * amp
    g.current.rotation.y = Math.sin(t * 0.6) * rot
    g.current.rotation.z = Math.sin(t * 0.8) * rot * 0.25
  })
  return <group {...p}><group ref={g}>{children}</group></group>
}

// ============ 1. Эмоция кристалы (8 түрі, беті сызылған) ============
const gemGeo = () => memo('gemGeo', () => {
  const g = new THREE.IcosahedronGeometry(0.5, 1)
  // Алдыңғы бетін сәл тегістеп, кристалды «жастық» пішінге келтіру
  const p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.z *= 0.78; v.y *= 0.98; p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals()
  return g
})
const faceTex = (k) => memo('face|' + k, () => {
  const c = document.createElement('canvas'); c.width = c.height = 256
  drawGemFace(c.getContext('2d'), k, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
})
export function EmotionGem({ emotion = 'joy', face = true, spin = true, selected = false, onPick, glow = true, tint, ...p }) {
  const base = EMOTIONS[emotion] || EMOTIONS.joy
  const e = tint ? { ...base, color: tint[0], light: tint[1] || '#ffffff' } : base
  const g = useRef(), body = useRef()
  const [hover, h] = useHover()
  const st = useRef({ pop: 0, ph: Math.random() * 6 })
  const mat = crystal(e.color, e.light, { iridescence: 0.15, sheen: 0.12, emissiveIntensity: 0.22, envMapIntensity: 0.5, clearcoatRoughness: 0.08 })
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime + st.current.ph, s = st.current
    s.pop = Math.max(0, s.pop - dt * 2)
    if (body.current && spin) body.current.rotation.y = Math.sin(t * 0.7) * 0.28 + s.pop * Math.PI * 2
    const sc = (selected ? 1.12 : hover ? 1.07 : 1) * (1 + Math.sin(s.pop * Math.PI) * 0.15)
    g.current.scale.setScalar(lerp(g.current.scale.x, sc, 0.2))
    g.current.position.y = lerp(g.current.position.y, (hover ? 0.08 : 0) + Math.sin(s.pop * Math.PI) * 0.25, 0.2)
    mat.emissiveIntensity = selected ? 0.34 : hover ? 0.28 : 0.2
  })
  return (
    <group {...p}>
      <group ref={g} {...(onPick ? h : {})} onClick={onPick ? (ev) => { ev.stopPropagation(); st.current.pop = 1; onPick(emotion) } : undefined}>
        <group ref={body}>
          <mesh geometry={gemGeo()} material={mat} />
          {face && <mesh position={[0, -0.01, 0.395]}><planeGeometry args={[0.66, 0.66]} /><meshBasicMaterial map={faceTex(emotion)} transparent depthWrite={false} toneMapped={false} /></mesh>}
        </group>
        {glow && <Glow color={e.color} scale={1.6} opacity={selected ? 0.55 : 0.3} position={[0, 0, -0.3]} />}
      </group>
    </group>
  )
}

// ============ 2. Деңгей белгісі: лаванда бесбұрышты кристалл + алтын жұлдыз ============
export function StarBadge({ color = '#80C9F5', ...p }) {
  const geo = useMemo(() => memo('badge', () => {
    const s = new THREE.Shape()
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; const q = [Math.cos(a) * 0.5, Math.sin(a) * 0.5]; i ? s.lineTo(...q) : s.moveTo(...q) }
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 })
    g.center(); g.computeVertexNormals(); return g
  }), [])
  return (
    <Float amp={0.04} {...p}>
      <mesh geometry={geo} material={crystal(color, '#DFF2FF', { iridescence: 0.35, sheen: 0.3, emissiveIntensity: 0.12, envMapIntensity: 0.7 })} />
      <mesh geometry={starGeom(0.05, 0.05)} position-z={0.2} scale={0.46} material={gold('#FFC84A')} />
      <Glow color="#FFE08A" scale={0.8} opacity={0.35} position={[0, 0, 0.3]} />
    </Float>
  )
}

// ============ 3. Тиын ============
export function Coin({ spin = true, ...p }) {
  const g = useRef()
  useFrame(({ clock }) => { if (spin && g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 1.2) * 0.6 })
  return (
    <group {...p}>
      <group ref={g} rotation-x={Math.PI / 2}>
        <mesh material={gold('#FFC23A')}><cylinderGeometry args={[0.5, 0.5, 0.12, 64]} /></mesh>
        <mesh position-y={0.062} material={gold('#FFD15C')}><cylinderGeometry args={[0.4, 0.4, 0.01, 64]} /></mesh>
        <mesh position-y={0.062} rotation-x={-Math.PI / 2} rotation-z={0} material={gold('#FFB21F')}><torusGeometry args={[0.44, 0.03, 10, 64]} /></mesh>
        <mesh position-y={0.08} rotation-x={-Math.PI / 2} geometry={starGeom(0.03, 0.03)} scale={0.5} material={gold('#FFE27A')} />
      </group>
    </group>
  )
}

// ============ 4. Жалын (қатарынан күндер) — үш қабатты жалын тілдері ============
const flameShape = (w, h, curl = 0.18) => {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(w * 0.62, 0, w, h * 0.22, w * 0.92, h * 0.46)
  s.bezierCurveTo(w * 0.85, h * 0.66, w * 0.5, h * 0.72, w * 0.42, h * 0.62)
  s.bezierCurveTo(w * 0.5, h * 0.8, w * 0.25 + curl, h * 0.9, curl * 0.6, h)
  s.bezierCurveTo(curl * 0.2, h * 0.86, -w * 0.25, h * 0.78, -w * 0.5, h * 0.64)
  s.bezierCurveTo(-w * 0.6, h * 0.72, -w * 0.78, h * 0.6, -w * 0.82, h * 0.5)
  s.bezierCurveTo(-w * 1.02, h * 0.24, -w * 0.62, 0, 0, 0)
  return s
}
const flameGeo = (w, h, d, key) => memo('flame|' + key, () => {
  const g = new THREE.ExtrudeGeometry(flameShape(w, h), { depth: d, bevelEnabled: true, bevelThickness: d * 0.8, bevelSize: Math.min(w, h) * 0.12, bevelSegments: 8, curveSegments: 28 })
  g.translate(0, 0, -d / 2); g.computeVertexNormals(); return g
})
export function Flame(p) {
  const a = useRef(), b = useRef(), c = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (a.current) { a.current.scale.set(1 + Math.sin(t * 9) * 0.03, 1 + Math.sin(t * 7) * 0.06, 1); a.current.rotation.z = Math.sin(t * 4) * 0.05 }
    if (b.current) b.current.scale.set(1 + Math.sin(t * 10 + 1) * 0.04, 1 + Math.sin(t * 11 + 1) * 0.09, 1)
    if (c.current) c.current.scale.set(1, 1 + Math.sin(t * 13 + 2) * 0.12, 1)
  })
  return (
    <group {...p}>
      <group ref={a} position-y={-0.5}>
        <mesh geometry={flameGeo(0.42, 1.0, 0.16, 'o')} material={toy('#FF3B3B', { emissive: '#F01E2C', emissiveIntensity: 0.45, roughness: 0.3, sheen: 0, clearcoat: 0.6, envMapIntensity: 0.35 })} />
        <group ref={b} position={[0.02, 0.02, 0.12]}><mesh geometry={flameGeo(0.29, 0.72, 0.12, 'm')} material={toy('#FF7A1A', { emissive: '#FF5A00', emissiveIntensity: 0.6, roughness: 0.28, sheen: 0, clearcoat: 0.6, envMapIntensity: 0.35 })} /></group>
        <group ref={c} position={[0.03, 0.04, 0.22]}><mesh geometry={flameGeo(0.16, 0.44, 0.08, 'i')} material={toy('#FFD23A', { emissive: '#FFB800', emissiveIntensity: 0.75, roughness: 0.25, sheen: 0, envMapIntensity: 0.35 })} /></group>
      </group>
      <Glow color="#FF7A3A" scale={1.5} opacity={0.35} />
    </group>
  )
}

// ============ 5. Сыйлық қорабы ============
export function Gift({ open = false, color = '#B2E1FF', ribbon = '#FFFFFF', ...p }) {
  const lid = useRef()
  const [hover, h] = useHover()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (lid.current) {
      const up = open ? 0.55 : hover ? 0.1 + Math.abs(Math.sin(t * 8)) * 0.04 : Math.max(0, Math.sin(t * 2.4)) ** 8 * 0.06
      lid.current.position.y = lerp(lid.current.position.y, 0.36 + up, 0.15)
      lid.current.rotation.z = lerp(lid.current.rotation.z, open ? -0.5 : 0, 0.1)
    }
  })
  const box = toy(color, { roughness: 0.28 }), rib = toy(ribbon, { roughness: 0.25, sheenColor: new THREE.Color('#FFD6F0') })
  return (
    <group {...p} {...h}>
      <mesh geometry={slab(0.84, 0.66, 0.84, 0.08, 0.04)} rotation-x={Math.PI / 2} position-y={0} material={box} />
      <mesh position={[0, 0, 0]} material={rib}><boxGeometry args={[0.2, 0.7, 0.9]} /></mesh>
      <mesh position={[0, 0, 0]} material={rib}><boxGeometry args={[0.9, 0.7, 0.2]} /></mesh>
      <group ref={lid} position-y={0.36}>
        <mesh geometry={slab(0.96, 0.96, 0.18, 0.08, 0.04)} rotation-x={Math.PI / 2} material={box} />
        <mesh material={rib}><boxGeometry args={[0.22, 0.24, 1.0]} /></mesh>
        <mesh material={rib}><boxGeometry args={[1.0, 0.24, 0.22]} /></mesh>
        {/* Бантик */}
        <group position-y={0.18}>
          {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.17, 0.08, 0]} rotation={[0, 0, sx * -0.55]} scale={[1, 0.62, 0.5]} material={rib}><torusGeometry args={[0.16, 0.065, 16, 40]} /></mesh>)}
          <mesh scale={[1, 0.9, 0.9]} material={rib}><sphereGeometry args={[0.09, 20, 16]} /></mesh>
          {[-1, 1].map(sx => <mesh key={'t' + sx} position={[sx * 0.1, -0.08, 0.1]} rotation-z={sx * 0.5} material={rib}><boxGeometry args={[0.09, 0.2, 0.03]} /></mesh>)}
        </group>
      </group>
      <Sparkle position={[0.6, 0.7, 0.2]} scale={0.18} color="#FFD45E" />
      <Sparkle position={[-0.55, 0.8, 0.1]} scale={0.12} color="#FFD45E" phase={1.5} />
    </group>
  )
}

// ============ 6. Геймпад ============
const padShape = () => {
  const s = new THREE.Shape()
  s.moveTo(-0.55, 0.22); s.bezierCurveTo(-0.3, 0.32, 0.3, 0.32, 0.55, 0.22)
  s.bezierCurveTo(0.85, 0.12, 0.95, -0.3, 0.82, -0.42); s.bezierCurveTo(0.68, -0.55, 0.5, -0.36, 0.36, -0.18)
  s.bezierCurveTo(0.2, -0.12, -0.2, -0.12, -0.36, -0.18); s.bezierCurveTo(-0.5, -0.36, -0.68, -0.55, -0.82, -0.42)
  s.bezierCurveTo(-0.95, -0.3, -0.85, 0.12, -0.55, 0.22)
  return s
}
export function Gamepad({ color = '#B4E2FF', marks = false, ...p }) {
  const geo = useMemo(() => memo('pad', () => { const g = new THREE.ExtrudeGeometry(padShape(), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 8, curveSegments: 32 }); g.center(); g.computeVertexNormals(); return g }), [])
  const btn = useRef()
  useFrame(({ clock }) => { if (btn.current) btn.current.children.forEach((b, i) => { b.position.z = 0.19 + (Math.floor(clock.elapsedTime * 2.5) % 4 === i ? -0.015 : 0) }) })
  return (
    <group {...p}>
      <mesh geometry={geo} material={toy(color, { roughness: 0.26 })} />
      {/* Крест */}
      <group position={[-0.42, 0.02, 0.18]}>
        <mesh geometry={slab(0.32, 0.11, 0.04, 0.05, 0.02)} material={toy(PAL.violet)} />
        <mesh geometry={slab(0.11, 0.32, 0.04, 0.05, 0.02)} material={toy(PAL.violet)} />
      </group>
      {/* Түймелер */}
      <group ref={btn} position={[0.42, 0.02, 0]}>
        {[[0, 0.12, '#FFD45E'], [0.12, 0, '#FF7FC8'], [0, -0.12, '#FF6FA8'], [-0.12, 0, '#5FE6C2']].map(([x, y, c], i) => <mesh key={i} position={[x, y, 0.19]} rotation-x={Math.PI / 2} material={toy(c, { roughness: 0.2 })}><cylinderGeometry args={[0.065, 0.065, 0.06, 24]} /></mesh>)}
      </group>
      {marks && <Marks position={[0.5, 0.42, 0]} />}
    </group>
  )
}

// ============ 7. Лотос ============
const petalGeo = (len, w) => memo(`petal|${len}|${w}`, () => {
  const g = new THREE.SphereGeometry(1, 32, 20)
  const p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const t = (v.y + 1) / 2                                    // 0 түбі → 1 ұшы
    const taper = Math.sin(Math.PI * Math.pow(t, 0.75)) * (1 - Math.pow(t, 6) * 0.6)
    const x = v.x * w * taper, z = v.z * w * 0.35 * taper - Math.pow(Math.abs(v.x), 2) * 0.05
    p.setXYZ(i, x, t * len, z + Math.pow(t, 2) * len * 0.18)
  }
  g.computeVertexNormals(); return g
})
export function Lotus({ ...p }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { const k = 1 + Math.sin(clock.elapsedTime * 1.2) * 0.04; g.current.scale.set(k, 1 / k, k) } })
  const ring = (n, len, w, tilt, mat, off = 0) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + off
    return <group key={i} rotation-y={a}><mesh geometry={petalGeo(len, w)} rotation-x={tilt} material={mat} /></group>
  })
  return (
    <group {...p}>
      <group ref={g}>
        {ring(8, 0.6, 0.22, 1.0, toy('#8AD2FF', { roughness: 0.35, emissive: '#5BC2FF', emissiveIntensity: 0.12, envMapIntensity: 0.4 }), 0.2)}
        {ring(7, 0.64, 0.22, 0.55, toy('#8ECBFF', { roughness: 0.32, emissive: '#6BBEFF', emissiveIntensity: 0.16, envMapIntensity: 0.4 }))}
        {ring(5, 0.58, 0.2, 0.18, toy('#F58FD8', { roughness: 0.3, emissive: '#FF6CC8', emissiveIntensity: 0.2, envMapIntensity: 0.4 }), 0.6)}
        <mesh position-y={0.12} material={neon('#FFE38A', 1.1)}><sphereGeometry args={[0.1, 20, 16]} /></mesh>
      </group>
      <Glow color="#B8DEFF" scale={1.8} opacity={0.35} position={[0, 0.25, 0]} />
    </group>
  )
}

// ============ 8. Құлаққап ============
export function Headphones({ color = '#AEE0FF', ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.05} material={toy(color)}><torusGeometry args={[0.5, 0.065, 16, 48, Math.PI]} /></mesh>
      {[-1, 1].map(sx => (
        <group key={sx} position={[sx * 0.5, -0.05, 0]}>
          <mesh rotation-z={Math.PI / 2} material={toy(color)}><cylinderGeometry args={[0.26, 0.26, 0.2, 40]} /></mesh>
          <mesh position-x={sx * 0.105} rotation-z={Math.PI / 2} material={toy('#7BCDFF')}><cylinderGeometry args={[0.2, 0.2, 0.02, 40]} /></mesh>
          <mesh position-x={sx * -0.12} rotation-y={Math.PI / 2} material={rubber('#E5F5FF')}><torusGeometry args={[0.18, 0.07, 16, 36]} /></mesh>
          <mesh position-x={sx * 0.118} rotation-y={sx * Math.PI / 2} material={neon('#7EF0FF', 1.3)}><torusGeometry args={[0.15, 0.018, 8, 36]} /></mesh>
        </group>
      ))}
    </group>
  )
}

// ============ 9. Тыныс шары (иридесцентті) ============
export function BreathOrb({ breath = null, vivid = false, ...p }) {
  const outer = useRef(), layers = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const k = breath != null ? (typeof breath === 'object' ? breath.current : breath) : (Math.sin(t * 0.9) + 1) / 2
    if (outer.current) outer.current.scale.setScalar(0.88 + k * 0.18)
    if (layers.current) layers.current.children.forEach((m, i) => { m.rotation.y = t * (0.2 + i * 0.12) * (i % 2 ? -1 : 1); m.rotation.z = Math.sin(t * 0.5 + i) * 0.3 })
  })
  const shell = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#DDE9FF', roughness: 0.04, metalness: 0, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 800], transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.4 }), [])
  const cols = vivid ? ['#5DD4FF', '#6BC3FF', '#3FC4FF', '#7BC2FF'] : ['#9FB4FF', '#A6DCFF', '#8FD8FF', '#B6DDFF']
  return (
    <group {...p}>
      <group ref={outer}>
        <group ref={layers}>
          {cols.map((c, i) => <mesh key={i} scale={[0.86 - i * 0.12, 0.36 - i * 0.04, 0.86 - i * 0.12]} position-y={-0.15 + i * 0.1} material={veil(c, vivid ? 0.62 : 0.42)}><sphereGeometry args={[1, 40, 24]} /></mesh>)}
        </group>
        <mesh material={shell}><sphereGeometry args={[1, 64, 48]} /></mesh>
        <mesh position={[-0.38, 0.42, 0.7]} rotation-z={0.7} material={veil('#ffffff', 0.55)}><capsuleGeometry args={[0.05, 0.28, 4, 12]} /></mesh>
      </group>
      <Glow color="#AFC4FF" scale={3} opacity={0.35} />
    </group>
  )
}

// ============ 10. Дәйексөз көпіршігі «66» ============
export function QuoteBubble({ color = '#BBE5FF', ...p }) {
  const geo = useMemo(() => memo('bubble', () => {
    const s = new THREE.Shape()
    s.absellipse(0, 0, 0.62, 0.46, 0, Math.PI * 2, false)
    const tail = new THREE.Shape(); tail.moveTo(-0.38, -0.28); tail.quadraticCurveTo(-0.5, -0.6, -0.62, -0.66); tail.quadraticCurveTo(-0.3, -0.56, -0.12, -0.4)
    const g1 = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 10, curveSegments: 48 })
    const g2 = new THREE.ExtrudeGeometry(tail, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.06, bevelSegments: 6 })
    return [g1, g2]
  }), [])
  const qm = toy(PAL.violetDeep, { roughness: 0.25 })
  return (
    <Float amp={0.05} {...p}>
      <group position-z={-0.1}>
        <mesh geometry={geo[0]} material={toy(color, { roughness: 0.25 })} />
        <mesh geometry={geo[1]} material={toy(color, { roughness: 0.25 })} />
      </group>
      {[-0.17, 0.17].map(x => (
        <group key={x} position={[x, 0.04, 0.27]}>
          <mesh position-y={-0.04} material={qm}><sphereGeometry args={[0.115, 24, 16]} /></mesh>
          <mesh geometry={tube([[0.1, -0.02, 0], [0.09, 0.1, 0], [0.0, 0.2, 0], [-0.07, 0.23, 0]], 0.048, 'quoteTail2')} material={qm} />
        </group>
      ))}
    </Float>
  )
}

// ============ 11. Бұлт ============
const PUFFS = [[0, 0.12, 0, 0.42], [-0.42, -0.02, 0.02, 0.32], [0.44, 0, 0, 0.34], [-0.2, 0.32, -0.05, 0.3], [0.22, 0.3, -0.04, 0.32], [-0.72, -0.1, 0, 0.2], [0.76, -0.08, 0, 0.22]]
export function Cloud({ tint = '#C9D9FF', speed = 0.25, drift = 0.25, ...p }) {
  const g = useRef(), ph = useRef(Math.random() * 6)
  useFrame(({ clock }) => { if (g.current) { const t = clock.elapsedTime * speed + ph.current; g.current.position.x = Math.sin(t) * drift; g.current.position.y = Math.sin(t * 1.7) * 0.04 } })
  const mat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.7, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color('#E7EEFF') })
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTint = { value: new THREE.Color(tint) }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWy = (modelMatrix * vec4(transformed,1.0)).y - (modelMatrix * vec4(0.,0.,0.,1.)).y;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWy;\nuniform vec3 uTint;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( mix(uTint, diffuse, smoothstep(-0.35, 0.25, vWy)), opacity );')
    }
    return m
  }, [tint])
  return (
    <group {...p}>
      <group ref={g}>{PUFFS.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[1, 0.92, 0.85]} material={mat}><sphereGeometry args={[r, 32, 24]} /></mesh>)}</group>
    </group>
  )
}

// ============ 12. Ұшатын арал (лаванда тас + шөп + өскіндер) ============
function rockGeo() {
  return memo('rock2', () => {
    const prof = [[0.001, -1.05], [0.35, -1.0], [0.7, -0.86], [1.05, -0.62], [1.32, -0.38], [1.5, -0.16], [1.58, -0.04], [1.6, 0]].map(([x, y]) => new THREE.Vector2(x, y))
    const g = new THREE.LatheGeometry(prof, 22)
    const p = g.attributes.position, v = new THREE.Vector3()
    const n = (x, y, z) => Math.sin(x * 2.3 + z * 1.9) * 0.5 + Math.sin(z * 3.7 - y * 2.9) * 0.3 + Math.sin(x * 6.1 + y * 4.3 + z) * 0.2
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const t = Math.min(1, -v.y / 1.05)
      const k = 1 + n(v.x, v.y, v.z) * 0.08 * Math.min(1, t * 3)
      v.x *= k; v.z *= k * 0.74
      v.y += n(v.z, v.x, v.y) * 0.05 * t
      v.x += Math.sin(v.y * 22) * 0.012 * t; v.z += Math.sin(v.y * 22) * 0.009 * t
      p.setXYZ(i, v.x, v.y, v.z)
    }
    const ng = g.toNonIndexed(); ng.computeVertexNormals()
    return ng
  })
}
function grassGeo() {
  return memo('grass', () => {
    const g = new THREE.ConeGeometry(0.028, 0.15, 4, 1)
    g.translate(0, 0.075, 0)
    return g
  })
}
function Sprout({ s = 1, ...p }) {
  const g = useRef(), ph = useRef(Math.random() * 6)
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 1.6 + ph.current) * 0.08 })
  const leaf = toy('#7BD86A', { roughness: 0.35, sheenColor: new THREE.Color('#D8FFB8') })
  return (
    <group {...p} scale={s}>
      <group ref={g}>
        <mesh geometry={tube([[0, 0, 0], [0.02, 0.25, 0], [0, 0.5, 0]], 0.025, 'stem')} material={toy('#5FC25A')} />
        {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.13, 0.5, 0]} rotation={[0, 0, -sx * 0.95]} scale={[0.085, 0.18, 0.03]} material={leaf}><sphereGeometry args={[1, 20, 14]} /></mesh>)}
        <mesh position={[0, 0.62, 0]} scale={[0.07, 0.15, 0.03]} material={leaf}><sphereGeometry args={[1, 16, 12]} /></mesh>
      </group>
    </group>
  )
}
export function Island({ grass = true, sprouts = true, top = '#DCF1FF', ...p }) {
  const blades = useMemo(() => {
    const arr = []; let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 260; i++) {
      const a = rnd() * Math.PI * 2, edge = rnd() < 0.7
      const r = edge ? 1.3 + rnd() * 0.28 : rnd() * 1.25
      if (!edge && rnd() < 0.75) continue
      arr.push({ x: Math.cos(a) * r, z: Math.sin(a) * r * 0.74, s: 0.55 + rnd() * 0.75, ry: rnd() * 6, rz: (rnd() - 0.5) * 0.7 })
    }
    return arr
  }, [])
  const blade = toy('#69C94A', { roughness: 0.5, clearcoat: 0.2, emissive: '#3E9A2A', emissiveIntensity: 0.08 })
  return (
    <group {...p}>
      <mesh geometry={rockGeo()} position-y={-0.01} material={rockMat()} />
      {/* Үстіңгі шөп қабаты */}
      {grass && <mesh position-y={0.012} rotation-x={-Math.PI / 2} scale={[1, 0.72, 1]} material={toy('#93DB72', { roughness: 0.65, clearcoat: 0.1 })}><circleGeometry args={[1.58, 48]} /></mesh>}
      {grass && <mesh position-y={0.016} rotation-x={-Math.PI / 2} scale={[1, 0.72, 1]} material={toy(top, { roughness: 0.55 })}><circleGeometry args={[1.32, 48]} /></mesh>}
      {grass && <instancedMesh ref={(m) => {
        if (!m) return
        const o = new THREE.Object3D()
        blades.forEach((b, i) => { o.position.set(b.x, 0, b.z); o.rotation.set(0, b.ry, b.rz); o.scale.setScalar(b.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
        m.instanceMatrix.needsUpdate = true
      }} args={[grassGeo(), blade, blades.length]} />}
      {sprouts && <>
        <Sprout position={[-1.05, 0, 0.35]} s={1.25} />
        <Sprout position={[1.15, 0, 0.2]} s={0.9} />
        <Sprout position={[0.3, 0, 0.85]} s={0.55} />
      </>}
      {/* Ұсақ тастар */}
      {[[0.7, 0.62], [-0.5, 0.8], [1.25, -0.4]].map(([x, z], i) => <mesh key={i} position={[x, 0.03, z]} scale={[0.09, 0.05, 0.07]} material={rockMat()}><dodecahedronGeometry args={[1, 0]} /></mesh>)}
    </group>
  )
}
const rockMat = () => memo('rockMat', () => {
  const m = new THREE.MeshPhysicalMaterial({ color: '#8DCCF2', roughness: 0.7, flatShading: true, sheen: 0.2, sheenColor: new THREE.Color('#DAF1FF'), clearcoat: 0.1, envMapIntensity: 0.3 })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLy = position.y;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLy;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( mix(vec3(0.42,0.33,0.82), diffuse, smoothstep(-0.95, -0.05, vLy)), opacity );')
  }
  return m
})

// ============ 13. Орбита сақинасы (көлбеу жазықтықта айналатын кристалдар) ============
// gems: [{ emotion, tint?, face? }] немесе эмоция кілттері
export function OrbitRing({ radius = 2.2, tilt = 0.3, roll = -0.04, gems = ['calm', 'joy', 'disappointment'], speed = 0.18, gemScale = 0.55, start = 0, depth = 1, sway = 0, onPick, selected, ...p }) {
  const g = useRef(), t0 = useRef(null)
  const list = gems.map(x => typeof x === 'string' ? { emotion: x } : x)
  useFrame(({ clock }) => {
    if (!g.current) return
    if (t0.current == null) t0.current = clock.elapsedTime
    const el = clock.elapsedTime - t0.current
    const t = start + (speed ? el * speed : Math.sin(el * 0.32) * sway)
    g.current.children.forEach((c, i) => {
      const a = t + (list[i].a ?? (i / list.length) * Math.PI * 2)
      c.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius * depth)
      const front = (Math.sin(a) + 1) / 2
      c.scale.setScalar(gemScale * (0.9 + front * 0.12))
    })
  })
  return (
    <group {...p}>
      <group rotation={[tilt, 0, roll]}>
        <mesh rotation-x={Math.PI / 2} scale={[1, depth, 1]}><torusGeometry args={[radius, 0.011, 8, 200]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.92} toneMapped={false} /></mesh>
        <mesh rotation-x={Math.PI / 2} scale={[1, depth, 1]}><torusGeometry args={[radius, 0.045, 8, 200]} /><meshBasicMaterial color="#ECF8FF" transparent opacity={0.25} depthWrite={false} toneMapped={false} /></mesh>
        <group ref={g}>{list.map((x, i) => (
          <group key={i}><group rotation-x={-tilt}><EmotionGem emotion={x.emotion} tint={x.tint} face={x.face !== false} selected={selected === x.emotion} onPick={onPick} /></group></group>
        ))}</group>
      </group>
    </group>
  )
}

// ============ 14. Планшет (ЭКГ немесе тізім) ============
export function Clipboard({ variant = 'checklist', color = '#B6E3FF', badge = true, ...p }) {
  const ekg = useMemo(() => [[-0.3, -0.02], [-0.16, -0.02], [-0.1, 0.1], [-0.04, -0.16], [0.03, 0.12], [0.08, -0.02], [0.3, -0.02]].map(([x, y]) => [x, y, 0]), [])
  const line = useRef()
  const lineMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#36D6B8', emissive: '#22C9A8', emissiveIntensity: 1.1, toneMapped: false }), [])
  useFrame(({ clock }) => { if (line.current) line.current.material.emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 4) * 0.6 })
  const board = toy(color, { roughness: 0.3 })
  return (
    <group {...p}>
      <mesh geometry={slab(0.92, 1.18, 0.07, 0.12, 0.03)} material={board} />
      <mesh geometry={slab(0.76, 0.98, 0.01, 0.06, 0.01)} position={[0, -0.05, 0.065]} material={toy('#FFFFFF', { roughness: 0.5, clearcoat: 0.2 })} />
      {/* Қысқыш */}
      <group position={[0, 0.58, 0.08]}>
        <mesh geometry={slab(0.42, 0.18, 0.06, 0.07, 0.025)} material={toy(PAL.violet)} />
        <mesh position-y={0.1} rotation-x={Math.PI / 2} material={toy(PAL.violet)}><torusGeometry args={[0.07, 0.025, 10, 24]} /></mesh>
      </group>
      {variant === 'ekg' ? <group position={[0, 0.02, 0.09]}>
        <mesh ref={line} geometry={tube(ekg, 0.022, 'ekg')} material={lineMat} />
        {badge && <Smiley position={[0.4, -0.5, 0.1]} scale={0.36} />}
      </group> : <group position={[0, -0.02, 0.08]}>
        {[0.24, 0, -0.24].map((y, i) => (
          <group key={i} position-y={y}>
            <mesh geometry={slab(0.16, 0.16, 0.02, 0.04, 0.01)} position-x={-0.24} material={i === 0 ? toy('#4ED6A0') : toy('#DCF1FF')} />
            {i === 0 && <mesh position={[-0.24, 0, 0.03]} geometry={tube([[-0.05, 0, 0], [-0.01, -0.04, 0], [0.06, 0.05, 0]], 0.016, 'tick')} material={toy('#FFFFFF')} />}
            <mesh position={[0.08, 0.03, 0.01]} material={toy('#A6DEFF')}><boxGeometry args={[0.36, 0.035, 0.01]} /></mesh>
            <mesh position={[0.02, -0.04, 0.01]} material={toy('#D2EEFF')}><boxGeometry args={[0.24, 0.03, 0.01]} /></mesh>
          </group>
        ))}
      </group>}
    </group>
  )
}

// ============ 15. Голограмма тұғыры: шыны цилиндр ішінде кристалл (Эмоция сканері) ============
export function HoloPedestal({ color = '#7CC8FF', scanning = true, emotion = null, height = 1.25, speed = 0.32, halo = false, ...p }) {
  const rings = useRef(), gem = useRef(), glass = useRef()
  const e = emotion ? EMOTIONS[emotion] : null
  const c = e ? e.color : color
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (rings.current) rings.current.children.forEach((r, i) => { const k = (t * speed + i / 3) % 1; r.position.y = 0.16 + k * (height - 0.2); r.material.opacity = Math.sin(k * Math.PI) * 0.75 })
    if (gem.current) { gem.current.rotation.y = t * 0.5; gem.current.position.y = height * 0.58 + Math.sin(t * 1.4) * 0.05 }
    if (glass.current) glass.current.material.opacity = 0.2 + Math.sin(t * 2.2) * 0.04
  })
  const crystalGeo = useMemo(() => memo('holoGem', () => { const g = new THREE.OctahedronGeometry(0.5, 0); g.scale(0.8, 1.2, 0.8); return g }), [])
  return (
    <group {...p}>
      <mesh position-y={0.07} material={toy('#E9F7FF', { roughness: 0.22 })}><cylinderGeometry args={[0.78, 0.84, 0.14, 64]} /></mesh>
      <mesh position-y={0.145} rotation-x={-Math.PI / 2} material={neon(c, 1.8)}><torusGeometry args={[0.66, 0.022, 10, 80]} /></mesh>
      <mesh position-y={0.15} rotation-x={-Math.PI / 2} material={veil(c, 0.45, true)}><circleGeometry args={[0.64, 64]} /></mesh>
      <mesh ref={glass} position-y={0.15 + height / 2}><cylinderGeometry args={[0.6, 0.62, height, 64, 1, true]} /><meshPhysicalMaterial color={c} transparent opacity={0.2} roughness={0.05} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} emissive={c} emissiveIntensity={0.25} /></mesh>
      <mesh position-y={0.15 + height} rotation-x={-Math.PI / 2} material={neon(c, 1.2)}><torusGeometry args={[0.6, 0.016, 8, 80]} /></mesh>
      {scanning && <group ref={rings}>{[0, 1, 2].map(i => <mesh key={i} rotation-x={-Math.PI / 2}><torusGeometry args={[0.6, 0.012, 8, 80]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.5} toneMapped={false} depthWrite={false} /></mesh>)}</group>}
      <group ref={gem} position-y={height * 0.58}>
        <mesh geometry={crystalGeo} material={crystal(e ? c : '#4FB2FF', '#D6EEFF', { emissiveIntensity: 0.22, iridescence: 0.3, sheen: 0.2, envMapIntensity: 0.6 })} />
      </group>
      {halo && <group position-y={0.15 + height * 0.55}>
        <mesh rotation-x={-Math.PI / 2}><torusGeometry args={[0.74, 0.022, 10, 96]} /><meshBasicMaterial color="#FFFFFF" toneMapped={false} /></mesh>
        <mesh rotation-x={-Math.PI / 2}><torusGeometry args={[0.74, 0.07, 10, 96]} /><meshBasicMaterial color={c} transparent opacity={0.45} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
      </group>}
      <Glow color={c} scale={2.2} opacity={0.45} position={[0, height * 0.58, 0]} />
    </group>
  )
}

// ============ 16. Жарқыл (4 сәулелі жұлдызша) ============
const sparkGeo = () => memo('spark', () => { const g = new THREE.ShapeGeometry(starShape(0.5, 0.11, 4)); return g })
export function Sparkle({ color = '#FFFFFF', phase = 0, ...p }) {
  const m = useRef()
  useFrame(({ clock }) => { if (m.current) { const k = (Math.sin(clock.elapsedTime * 2.2 + phase) + 1) / 2; m.current.scale.setScalar(0.5 + k * 0.6); m.current.rotation.z = clock.elapsedTime * 0.4 + phase } })
  return <group {...p}><mesh ref={m} geometry={sparkGeo()} material={neon(color, 1.6)} /></group>
}

// ============ 17. Жылтыр жүрек (сүйікті, бонус) ============
export function Heart({ color = '#FF5FAE', ...p }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.scale.setScalar(1 + Math.max(0, Math.sin(clock.elapsedTime * 3)) ** 6 * 0.12) })
  return <group {...p}><group ref={g}><mesh geometry={heartGeom(0.12, 0.08)} material={toy(color, { roughness: 0.22, emissive: '#E8358C', emissiveIntensity: 0.2, envMapIntensity: 0.6 })} /></group></group>
}

// ============ 18. Құлаққап-гарнитура (AI көмекші карточкасы) ============
export function Headset({ ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.02} rotation-z={0} material={toy('#9CDAFF')}><torusGeometry args={[0.84, 0.05, 12, 64, Math.PI]} /></mesh>
      <mesh geometry={tube([[0.84, -0.12, 0.05], [0.8, -0.35, 0.35], [0.45, -0.45, 0.62]], 0.025, 'mic')} material={toy('#9CDAFF')} />
      <mesh position={[0.42, -0.45, 0.64]} material={toy(PAL.violet)}><sphereGeometry args={[0.06, 16, 12]} /></mesh>
    </group>
  )
}

// ============ 19. Сары смайлик-шар ============
export function Smiley(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 1.8) * 0.12 })
  const ink = toy('#254860', { roughness: 0.5, clearcoat: 0 })
  return (
    <group {...p}><group ref={g}>
      <mesh material={toy('#FFCF3F', { roughness: 0.25, emissive: '#FFB000', emissiveIntensity: 0.15 })}><sphereGeometry args={[0.5, 40, 30]} /></mesh>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.17, 0.08, 0.47]} rotation-x={-0.15} material={ink}><torusGeometry args={[0.07, 0.025, 8, 20, Math.PI]} /></mesh>)}
      <mesh position={[0, -0.1, 0.47]} rotation={[0.2, 0, Math.PI]} material={ink}><torusGeometry args={[0.14, 0.028, 8, 24, Math.PI]} /></mesh>
      {[-1, 1].map(sx => <mesh key={'c' + sx} position={[sx * 0.3, -0.06, 0.4]} rotation-y={sx * 0.6} material={toy('#FF9EB5', { transparent: true, opacity: 0.7 })}><circleGeometry args={[0.07, 20]} /></mesh>)}
    </group></group>
  )
}

// ============ 20. Сары «///» белгілері (назар аудару) ============
export function Marks({ color = '#FFCB45', ...p }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((m, i) => { const k = (Math.sin(clock.elapsedTime * 4 - i * 0.8) + 1) / 2; m.scale.set(1, 0.7 + k * 0.45, 1) }) })
  return (
    <group {...p}><group ref={g}>
      {[0, 1, 2].map(i => { const a = 0.35 + i * 0.42; return <mesh key={i} position={[Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0]} rotation-z={a - Math.PI / 2} material={toy(color, { emissive: '#FFB000', emissiveIntensity: 0.3 })}><capsuleGeometry args={[0.028, 0.1, 6, 12]} /></mesh> })}
    </group></group>
  )
}

// ============ 21. Гарнитура (роботтың басына) ============
export function RobotHeadset({ color = '#A6DDFF', ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.0} scale={[1, 0.86, 1]} material={toy(color, { roughness: 0.28 })}><torusGeometry args={[0.86, 0.06, 14, 64, Math.PI]} /></mesh>
      {[-1, 1].map(sx => (
        <group key={sx} position={[sx * 0.86, -0.04, -0.02]} rotation-z={-sx * Math.PI / 2}>
          <mesh material={toy(color, { roughness: 0.28 })}><cylinderGeometry args={[0.25, 0.25, 0.16, 40]} /></mesh>
          <mesh position-y={0.085} rotation-x={-Math.PI / 2} material={toy('#7BCDFF', { roughness: 0.3 })}><circleGeometry args={[0.18, 32]} /></mesh>
        </group>
      ))}
      <mesh geometry={tube([[0.9, -0.18, 0.08], [0.82, -0.45, 0.3], [0.55, -0.6, 0.5], [0.3, -0.62, 0.55]], 0.026, 'mic2')} material={toy(color)} />
      <mesh position={[0.28, -0.62, 0.56]} material={toy('#68BDF2')}><sphereGeometry args={[0.065, 16, 12]} /></mesh>
    </group>
  )
}

// ============ 22. Студиялық микрофон (дауыс сканері) — торлы басы, орбита сақинасы, дауысқа қарай жарқырайды ============
const meshTex = () => memo('micMesh', () => {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#7EDBFF'); gr.addColorStop(1, '#4EB9E6')
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256)
  g.fillStyle = 'rgba(225,232,255,.7)'
  for (let y = 4; y < 256; y += 9) for (let x = (y / 9) % 2 ? 8 : 3.5; x < 256; x += 9) { g.beginPath(); g.arc(x, y, 1.9, 0, Math.PI * 2); g.fill() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2)
  return t
})
export function Microphone({ level = null, ...p }) {
  const head = useRef(), ring = useRef(), glowRef = useRef()
  const headMat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: meshTex(), roughness: 0.35, clearcoat: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#E2E8FF'), emissive: '#5ACFFF', emissiveIntensity: 0.12 }), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const lv = level && typeof level === 'object' ? level.current || 0 : 0
    if (head.current) head.current.scale.setScalar(1 + lv * 0.08)
    headMat.emissiveIntensity = 0.12 + lv * 0.9
    if (ring.current) { ring.current.rotation.z = t * 0.35; ring.current.rotation.x = 1.2 + Math.sin(t * 0.6) * 0.06 }
    if (glowRef.current) glowRef.current.material.opacity = 0.25 + lv * 0.6
  })
  const lav = toy('#BDE6FF', { roughness: 0.28 }), lav2 = toy('#A5DEFF', { roughness: 0.3 })
  return (
    <group {...p}>
      {/* Табан мен тірек */}
      <mesh position-y={0.06} material={lav}><cylinderGeometry args={[0.62, 0.68, 0.12, 64]} /></mesh>
      <mesh position-y={0.13} material={toy('#DEF2FF')}><cylinderGeometry args={[0.5, 0.58, 0.04, 64]} /></mesh>
      <mesh position-y={0.42} material={lav2}><cylinderGeometry args={[0.07, 0.09, 0.6, 24]} /></mesh>
      <mesh position-y={0.74} material={lav}><sphereGeometry args={[0.13, 24, 16]} /></mesh>
      {/* U-ұстағыш */}
      <mesh position-y={1.12} rotation-z={Math.PI} material={lav}><torusGeometry args={[0.48, 0.07, 16, 48, Math.PI]} /></mesh>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.48, 1.18, 0]} rotation-z={Math.PI / 2} material={lav2}><cylinderGeometry args={[0.1, 0.1, 0.1, 24]} /></mesh>)}
      {/* Торлы бас */}
      <group ref={head} position-y={1.42}>
        <mesh material={headMat}><capsuleGeometry args={[0.4, 0.5, 16, 40]} /></mesh>
        <mesh position-y={-0.2} rotation-x={Math.PI / 2} material={toy('#DAF1FF')}><torusGeometry args={[0.405, 0.035, 10, 48]} /></mesh>
        {/* Алдыңғы белгі: микрофон иконкасы */}
        <group position={[0, 0.05, 0.4]}>
          <mesh material={toy('#FFFFFF', { emissive: '#C7F0FF', emissiveIntensity: 0.4 })}><capsuleGeometry args={[0.05, 0.1, 8, 16]} /></mesh>
          <mesh position-y={-0.03} rotation-z={Math.PI} material={toy('#FFFFFF')}><torusGeometry args={[0.1, 0.018, 8, 24, Math.PI]} /></mesh>
          <mesh position-y={-0.16} material={toy('#FFFFFF')}><cylinderGeometry args={[0.016, 0.016, 0.07, 8]} /></mesh>
        </group>
      </group>
      {/* Шыны орбита сақинасы */}
      <group position-y={1.3}>
        <mesh ref={ring} rotation-x={1.2}><torusGeometry args={[0.95, 0.045, 16, 96]} /><meshPhysicalMaterial color="#C9E6FF" transparent opacity={0.55} roughness={0.05} clearcoat={1} iridescence={0.8} emissive="#9CC8FF" emissiveIntensity={0.25} depthWrite={false} /></mesh>
      </group>
      <sprite ref={glowRef} position-y={1.42} scale={2.2}><spriteMaterial map={glowTex()} color="#8FA8FF" transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}

// ============ 23. Манекен-бюст + бет нүктелерінің торы (бет сканері, камера өшірулі кезде) ============
const FACE_PTS = [[0, 0.62], [-0.3, 0.5], [0.3, 0.5], [-0.46, 0.22], [0.46, 0.22], [-0.24, 0.24], [0.24, 0.24], [0, 0.22], [-0.44, -0.06], [0.44, -0.06], [-0.14, -0.06], [0.14, -0.06], [0, -0.02], [-0.38, -0.36], [0.38, -0.36], [0, -0.3], [-0.2, -0.56], [0.2, -0.56], [0, -0.66]]
const FACE_LINKS = [[0, 1], [0, 2], [1, 3], [2, 4], [1, 5], [2, 6], [5, 7], [6, 7], [0, 7], [3, 8], [4, 9], [5, 10], [6, 11], [10, 12], [11, 12], [7, 12], [8, 13], [9, 14], [8, 10], [9, 11], [12, 15], [13, 15], [14, 15], [13, 16], [14, 17], [16, 18], [17, 18], [15, 18], [3, 5], [4, 6]]
export function Bust({ scanning = true, ...p }) {
  const head = useRef(), scan = useRef(), dots = useRef()
  const skin = toy('#D9D2DA', { roughness: 0.55, clearcoat: 0.12, sheen: 0.25, sheenColor: new THREE.Color('#FFFFFF'), envMapIntensity: 0.5 })
  const hair = toy('#9890A0', { roughness: 0.6, clearcoat: 0.1, envMapIntensity: 0.5 })
  // Бет бетіндегі нүктелер (эллипсоидқа проекция)
  const pts = useMemo(() => FACE_PTS.map(([x, y]) => { const a = 0.6, b = 0.78, c = 0.62; const z = c * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2)) + 0.02; return new THREE.Vector3(x, y, z) }), [])
  const lineGeo = useMemo(() => new THREE.BufferGeometry().setFromPoints(FACE_LINKS.flatMap(([i, j]) => [pts[i], pts[j]])), [pts])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (head.current) { head.current.rotation.y = Math.sin(t * 0.5) * 0.12; head.current.rotation.x = Math.sin(t * 0.37) * 0.04 }
    if (scan.current) { scan.current.position.y = 0.75 - ((t * 0.45) % 1) * 1.55; scan.current.visible = scanning }
    if (dots.current) dots.current.children.forEach((d, i) => d.scale.setScalar(0.8 + Math.max(0, Math.sin(t * 3 - i * 0.6)) * 0.7))
  })
  return (
    <group {...p}>
      {/* Иық пен мойын (жемпір) */}
      <mesh position-y={-1.45} scale={[1.55, 0.62, 0.78]} material={toy('#E2E6EA', { roughness: 0.85, clearcoat: 0, sheen: 0.6, sheenColor: new THREE.Color('#FFFFFF'), envMapIntensity: 0.5 })}><sphereGeometry args={[1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position-y={-1.0} material={skin}><cylinderGeometry args={[0.27, 0.32, 0.6, 32]} /></mesh>
      <group ref={head}>
        <mesh scale={[0.6, 0.78, 0.62]} material={skin}><sphereGeometry args={[1, 64, 48]} /></mesh>
        {/* Иек пен жақ */}
        <mesh position={[0, -0.48, 0.12]} scale={[0.36, 0.3, 0.42]} material={skin}><sphereGeometry args={[1, 32, 24]} /></mesh>
        {/* Шаш */}
        <mesh position={[0, 0.2, -0.04]} scale={[0.66, 0.68, 0.68]} material={hair}><sphereGeometry args={[1, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.46]} /></mesh>
        {[[-0.25, 0.72, 0.28, 0.3], [0.05, 0.8, 0.3, 0.32], [0.33, 0.7, 0.22, 0.26], [-0.45, 0.45, 0.12, 0.22], [0.48, 0.42, 0.1, 0.2]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} material={hair}><sphereGeometry args={[r, 24, 16]} /></mesh>)}
        {/* Құлақ, мұрын, қас, көз, ауыз */}
        {[-1, 1].map(sx => <mesh key={'e' + sx} position={[sx * 0.6, 0.0, 0]} scale={[0.07, 0.16, 0.1]} material={skin}><sphereGeometry args={[1, 16, 12]} /></mesh>)}
        <mesh position={[0, -0.08, 0.62]} rotation-x={0.25} material={skin}><coneGeometry args={[0.08, 0.24, 16]} /></mesh>
        {[-1, 1].map(sx => <group key={'f' + sx} position={[sx * 0.22, 0.12, 0.52]}>
          <mesh position-y={0.13} rotation-z={sx * -0.12} scale={[0.15, 0.03, 0.03]} material={toy('#8F7F86', { roughness: 0.7, clearcoat: 0 })}><sphereGeometry args={[1, 16, 8]} /></mesh>
          <mesh scale={[0.07, 0.055, 0.04]} material={toy('#FFFFFF', { roughness: 0.3 })}><sphereGeometry args={[1, 20, 14]} /></mesh>
          <mesh position-z={0.03} material={toy('#222A30', { roughness: 0.2 })}><sphereGeometry args={[0.035, 16, 12]} /></mesh>
        </group>)}
        <mesh position={[0, -0.33, 0.55]} rotation-z={Math.PI / 2} material={toy('#C9AFB4', { roughness: 0.6, clearcoat: 0 })}><capsuleGeometry args={[0.012, 0.16, 4, 8]} /></mesh>
        {/* Көгілдір тор */}
        <lineSegments geometry={lineGeo}><lineBasicMaterial color="#5FF6FF" transparent opacity={0.85} toneMapped={false} /></lineSegments>
        <group ref={dots}>{pts.map((v, i) => <mesh key={i} position={v} material={neon('#7DF9FF', 2)}><sphereGeometry args={[0.018, 10, 8]} /></mesh>)}</group>
        {/* Сканер сызығы */}
        <mesh ref={scan} position-z={0.3}><planeGeometry args={[1.4, 0.02]} /><meshBasicMaterial color="#7DF9FF" transparent opacity={0.6} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      </group>
    </group>
  )
}

// ============ 24. Құлыпты камера (камераға келісім беті) ============
export function CameraLock(p) {
  const blades = useRef(), lock = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (blades.current) blades.current.rotation.z = t * 0.6
    if (lock.current) lock.current.rotation.z = Math.sin(t * 2.2) * 0.06
  })
  const body = toy('#7F98EC', { roughness: 0.32, envMapIntensity: 0.45, sheen: 0.2 }), bodyTop = toy('#93A9F2', { roughness: 0.32, envMapIntensity: 0.45, sheen: 0.2 })
  return (
    <group {...p}>
      <Float amp={0.05} rot={0.12}>
        <mesh geometry={slab(1.9, 1.3, 0.55, 0.32, 0.12)} material={body} />
        <mesh geometry={slab(0.7, 0.32, 0.4, 0.14, 0.08)} position={[-0.05, 0.72, -0.02]} material={bodyTop} />
        <mesh geometry={slab(0.26, 0.12, 0.2, 0.05, 0.03)} position={[0.62, 0.7, 0]} material={toy('#8FA5EE')} />
        {/* Объектив */}
        <group position={[-0.05, -0.04, 0.34]}>
          <mesh rotation-x={Math.PI / 2} material={toy('#93A8F0', { roughness: 0.25 })}><cylinderGeometry args={[0.56, 0.6, 0.14, 64]} /></mesh>
          <mesh position-z={0.07} material={toy('#D7E0FF', { roughness: 0.2 })}><torusGeometry args={[0.5, 0.06, 16, 64]} /></mesh>
          <group ref={blades} position-z={0.08}>
            {Array.from({ length: 7 }, (_, i) => <mesh key={i} rotation-z={(i / 7) * Math.PI * 2} position={[0, 0, 0]} material={toy(i % 2 ? '#7F94E6' : '#8A9EEC', { roughness: 0.35 })}><circleGeometry args={[0.46, 3, 0.2, 0.9]} /></mesh>)}
          </group>
          <mesh position-z={0.1} material={new THREE.MeshPhysicalMaterial({ color: '#C9D7FF', transparent: true, opacity: 0.35, roughness: 0.02, clearcoat: 1 })}><circleGeometry args={[0.46, 48]} /></mesh>
          <mesh position={[-0.16, 0.16, 0.12]} rotation-z={0.7} material={veil('#ffffff', 0.6)}><capsuleGeometry args={[0.03, 0.14, 4, 8]} /></mesh>
        </group>
        {/* Құлып */}
        <group ref={lock} position={[0.78, -0.5, 0.5]}>
          <mesh position-y={0.3} material={toy('#E4F5FF', { roughness: 0.25 })}><torusGeometry args={[0.18, 0.06, 14, 40, Math.PI]} /></mesh>
          {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.18, 0.2, 0]} material={toy('#E4F5FF', { roughness: 0.25 })}><cylinderGeometry args={[0.06, 0.06, 0.2, 16]} /></mesh>)}
          <mesh geometry={slab(0.56, 0.46, 0.2, 0.1, 0.05)} material={toy('#BCE7FF', { roughness: 0.28 })} />
          <mesh position={[0, 0.03, 0.14]} material={toy('#2A546E')}><circleGeometry args={[0.055, 20]} /></mesh>
          <mesh position={[0, -0.06, 0.14]} material={toy('#2A546E')}><planeGeometry args={[0.04, 0.12]} /></mesh>
        </group>
      </Float>
      <Marks position={[0.95, 1.05, 0]} scale={0.95} color="#FFFFFF" />
    </group>
  )
}

// ============ 25. Кроссовка (Сергек — «Серуенге 10 минут») ============
export function Sneaker(p) {
  const mint = toy('#5FE0B8', { roughness: 0.35 }), white = toy('#FFFFFF', { roughness: 0.3 })
  return (
    <group {...p}>
      <Float amp={0.04} rot={0.15}>
        <group rotation={[0.1, -0.5, 0]}>
          {/* Табан */}
          <mesh position-y={-0.2} scale={[1.05, 0.2, 0.42]} material={white}><sphereGeometry args={[0.6, 40, 20]} /></mesh>
          <mesh position={[0, -0.27, 0]} scale={[1.07, 0.06, 0.44]} material={toy('#E9FBF5')}><sphereGeometry args={[0.6, 40, 12]} /></mesh>
          {/* Үсті */}
          <mesh position={[-0.12, 0.02, 0]} scale={[0.85, 0.42, 0.38]} material={mint}><sphereGeometry args={[0.6, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.62]} /></mesh>
          <mesh position={[0.32, -0.06, 0]} scale={[0.5, 0.26, 0.36]} material={mint}><sphereGeometry args={[0.6, 32, 20]} /></mesh>
          {/* Өкше мен тіл */}
          <mesh position={[-0.52, 0.12, 0]} scale={[0.22, 0.34, 0.3]} material={mint}><sphereGeometry args={[0.6, 24, 16]} /></mesh>
          <mesh position={[-0.2, 0.3, 0]} rotation-z={0.5} scale={[0.18, 0.28, 0.2]} material={toy('#8BEBCB')}><sphereGeometry args={[0.6, 20, 14]} /></mesh>
          {/* Ақ «свуш» және бау */}
          <mesh position={[0.02, -0.02, 0.22]} rotation-z={0.25} scale={[1, 0.6, 1]} material={white}><torusGeometry args={[0.24, 0.035, 8, 24, Math.PI * 0.9]} /></mesh>
          {[0, 1, 2].map(i => <mesh key={i} position={[0.08 - i * 0.13, 0.24 - i * 0.02, 0.02]} rotation-x={Math.PI / 2} material={white}><capsuleGeometry args={[0.022, 0.2, 4, 8]} /></mesh>)}
        </group>
      </Float>
      <Marks position={[0.58, 0.48, 0]} scale={0.7} color="#3CC9A0" />
    </group>
  )
}

// ============ 26. Жүрек + ЭКГ белгісі (Сергек) ============
export function HeartPulse(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.scale.setScalar(1 + Math.max(0, Math.sin(clock.elapsedTime * 3.2)) ** 6 * 0.1) })
  const ekg = [[-0.42, 0.02, 0], [-0.18, 0.02, 0], [-0.1, 0.16, 0], [0.0, -0.14, 0], [0.08, 0.1, 0], [0.14, 0.02, 0], [0.42, 0.02, 0]]
  return (
    <group {...p}>
      <group ref={g}>
        <mesh geometry={heartGeom(0.16, 0.1)} material={toy('#5FE6BE', { roughness: 0.2, emissive: '#22C99A', emissiveIntensity: 0.25 })} />
        <mesh position-z={0.17} geometry={tube(ekg, 0.035, 'hpEkg')} material={toy('#FFFFFF', { emissive: '#E8FFF7', emissiveIntensity: 0.4 })} />
      </group>
    </group>
  )
}

// ============ 27. Тыныш шар (Сезім — «Бірге тыныс алайық») — жылтыр шар, тыныш бет, астында толқындар ============
export function CalmOrb(p) {
  const orb = useRef(), rings = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, k = (Math.sin(t * 0.9) + 1) / 2
    if (orb.current) { orb.current.scale.setScalar(0.92 + k * 0.1); orb.current.position.y = 0.12 + k * 0.05 }
    if (rings.current) rings.current.children.forEach((r, i) => { const s = ((t * 0.35 + i / 3) % 1); r.scale.setScalar(0.6 + s * 0.9); r.material.opacity = (1 - s) * 0.7 })
  })
  const shell = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#76B8FF', roughness: 0.08, clearcoat: 1, envMapIntensity: 0.6, iridescence: 0.3, iridescenceIOR: 1.4, emissive: '#6FAEFF', emissiveIntensity: 0.18, sheen: 0.5, sheenColor: new THREE.Color('#E0F3FF') }), [])
  return (
    <group {...p}>
      <group ref={orb}>
        <mesh material={shell}><sphereGeometry args={[0.5, 64, 48]} /></mesh>
        <mesh position-z={0.49}><planeGeometry args={[0.62, 0.62]} /><meshBasicMaterial map={faceTex('calm')} transparent depthWrite={false} toneMapped={false} /></mesh>
        <mesh position={[-0.2, 0.24, 0.42]} rotation-z={0.7} material={veil('#ffffff', 0.55)}><capsuleGeometry args={[0.035, 0.14, 4, 8]} /></mesh>
      </group>
      <group ref={rings} position-y={-0.42}>
        {[0, 1, 2].map(i => <mesh key={i} rotation-x={-Math.PI / 2}><torusGeometry args={[0.55, 0.012, 8, 64]} /><meshBasicMaterial color="#8FC8FF" transparent opacity={0.5} toneMapped={false} depthWrite={false} /></mesh>)}
      </group>
      <Glow color="#9CC8FF" scale={1.8} opacity={0.35} position={[0, 0.1, -0.2]} />
    </group>
  )
}
