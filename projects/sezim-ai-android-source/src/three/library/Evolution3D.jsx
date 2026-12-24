// 19-блок: питомецтің бес даму кезеңі (макет 03-my-pet-03-evolution).
// Бәрі 3D: жазуы бар тұғырлар, бес түрлі робот (Baby → Legend), жарқыраған уақыт сызығы және «Қайта көру» анимациясы.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, gold, neon, heartGeom, glowTex } from './materials'
import { Sparkle } from './Props'
import { Cape, bodyPart } from './Wardrobe'

// Макет бағандары (бірлік: 1px ≈ 0.00965)
export const EVO = [
  { id: 'baby', name: 'Baby', x: -4.97, r: 0.89 },
  { id: 'mini', name: 'Mini', x: -2.75, r: 0.94 },
  { id: 'teen', name: 'Teen', x: -0.39, r: 1.1 },
  { id: 'hero', name: 'Hero', x: 2.1, r: 1.04 },
  { id: 'legend', name: 'Legend', x: 4.63, r: 1.12 },
]
const PH = 1.4          // тұғыр биіктігі
const LINE_Y = -1.6, LINE_Z = 1.25

// ---------- Тұғыр жазуы (canvas → цилиндр бетіне) ----------
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
const pedTex = (name, lv, cur, locked, r) => memo(`ped|${name}|${lv}|${cur}|${locked}|${r}`, () => {
  const W = 2048, ppu = W / (Math.PI * 2 * r), H = Math.round(PH * ppu)
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')
  const bg = g.createLinearGradient(0, 0, 0, H)
  if (cur) { bg.addColorStop(0, '#E3F6FF'); bg.addColorStop(0.55, '#B9E6FF'); bg.addColorStop(1, '#93D2FF') }
  else { bg.addColorStop(0, '#FFFFFF'); bg.addColorStop(0.6, '#ECF8FF'); bg.addColorStop(1, '#D9F1FF') }
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  const cx = W / 2
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `800 ${Math.round(0.3 * ppu)}px "Noto Sans", system-ui, sans-serif`; g.fillStyle = '#14262F'
  g.fillText(name, cx, H * 0.4)
  const pw = (locked ? 0.98 : 0.74) * ppu, ph = 0.31 * ppu, py = H * 0.72 - ph / 2
  if (cur) { const pg = g.createLinearGradient(0, py, 0, py + ph); pg.addColorStop(0, '#2FA8FF'); pg.addColorStop(1, '#1673F0'); g.fillStyle = pg }
  else g.fillStyle = '#D6F0FF'
  rr(g, cx - pw / 2, py, pw, ph, ph / 2); g.fill()
  g.font = `600 ${Math.round(0.2 * ppu)}px "Noto Sans", system-ui, sans-serif`; g.fillStyle = cur ? '#FFFFFF' : '#2C6B8E'
  g.fillText(`${locked ? '🔒 ' : ''}Lv ${lv}`, cx, py + ph / 2 + 2)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
})

function Pedestal({ r, name, lv, cur, locked }) {
  const glow = useRef()
  useFrame(({ clock }) => { if (glow.current) glow.current.material.opacity = cur ? 0.5 + Math.sin(clock.elapsedTime * 2) * 0.12 : 0.18 })
  const top = toy(cur ? '#CFEFFF' : '#F3FAFF', { roughness: 0.18, clearcoat: 1 })
  return (
    <group>
      <mesh position-y={-PH / 2}>
        <cylinderGeometry args={[r, r * 1.02, PH, 96, 1, true, -Math.PI, Math.PI * 2]} />
        <meshPhysicalMaterial map={pedTex(name, lv, cur, locked, r)} roughness={0.25} clearcoat={0.8} clearcoatRoughness={0.2} />
      </mesh>
      <mesh position-y={-0.02} material={top}><cylinderGeometry args={[r - 0.04, r, 0.04, 96]} /></mesh>
      <mesh position-y={-0.04} rotation-x={Math.PI / 2} material={top}><torusGeometry args={[r - 0.02, 0.045, 12, 96]} /></mesh>
      {cur && <mesh position-y={0.012} rotation-x={-Math.PI / 2} material={neon('#7FDBFF', 1.6)}><torusGeometry args={[r * 0.82, 0.016, 8, 96]} /></mesh>}
      <mesh position-y={-PH} rotation-x={Math.PI / 2} material={toy(cur ? '#9AD6FF' : '#D2EEFF', { roughness: 0.3 })}><torusGeometry args={[r * 1.02, 0.035, 10, 96]} /></mesh>
      <sprite ref={glow} position={[0, 0.25, 0]} scale={[r * 3.2, 1.6, 1]}><spriteMaterial map={glowTex()} color={cur ? '#7FD6FF' : '#CCECFF'} transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}

// ---------- Сауыт (Hero / Legend) ----------
function Armor({ base = '#A8DEFF', plate = '#E2F4FF', trim = '#F2C14E' }) {
  const b = toy(base, { roughness: 0.3, clearcoat: 1 }), pl = toy(plate, { roughness: 0.22, clearcoat: 1 }), g = gold(trim)
  return (
    <group>
      <group scale={[1, 1, 0.84]}>
        <mesh geometry={bodyPart(-0.12, 0.36, 1.08, -0.95, 1.9, 'armor')} material={pl} />
        <mesh geometry={bodyPart(-0.16, -0.1, 1.11, -1.0, 2.0, 'armorTrim')} material={g} />
        <mesh geometry={bodyPart(-0.34, -0.18, 1.07, 0, Math.PI * 2, 'armorBelt')} material={b} />
      </group>
      {/* Иық қорғаныштары */}
      {[-1, 1].map(sx => (
        <group key={sx} position={[sx * 0.44, 0.26, 0]} rotation-z={-sx * 0.35}>
          <mesh scale={[1.15, 0.62, 1.05]} material={b}><sphereGeometry args={[0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
          <mesh rotation-x={Math.PI / 2} scale={[1.15, 1.05, 1]} material={g}><torusGeometry args={[0.22, 0.022, 8, 40]} /></mesh>
          <mesh position-y={0.1} scale={[1.05, 0.5, 0.95]} material={b}><sphereGeometry args={[0.18, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        </group>
      ))}
      {/* Кеудедегі жүрек-кристалл */}
      <group position={[0, 0.05, 0.47]}>
        <mesh geometry={heartGeom(0.05, 0.05)} scale={[0.6, 0.56, 0.7]} material={g} />
        <mesh position-z={0.03} geometry={heartGeom(0.05, 0.06)} scale={[0.46, 0.43, 0.6]} material={toy('#4FF0C8', { roughness: 0.1, clearcoat: 1, emissive: '#22D3A6', emissiveIntensity: 0.55 })} />
      </group>
    </group>
  )
}

// ---------- Қанаттар (Legend) ----------
const wingShapes = () => memo('wingShapes', () => {
  const up = new THREE.Shape(); up.moveTo(0, 0)
  up.bezierCurveTo(0.22, 0.55, 0.78, 0.98, 1.3, 1.12)
  up.quadraticCurveTo(1.26, 0.82, 1.08, 0.7); up.quadraticCurveTo(1.12, 0.46, 0.86, 0.4)
  up.quadraticCurveTo(0.84, 0.16, 0.56, 0.14); up.quadraticCurveTo(0.34, -0.02, 0, 0)
  const lo = new THREE.Shape(); lo.moveTo(0, 0)
  lo.bezierCurveTo(0.3, -0.02, 0.78, -0.08, 0.98, -0.44)
  lo.quadraticCurveTo(0.74, -0.5, 0.62, -0.72); lo.quadraticCurveTo(0.4, -0.5, 0, 0)
  return [up, lo]
})
const wingMat = () => memo('wingMat', () => new THREE.MeshPhysicalMaterial({ color: '#A4DDFF', emissive: '#7BD0FF', emissiveIntensity: 0.4, transparent: true, opacity: 0.72, roughness: 0.15, iridescence: 1, iridescenceIOR: 1.6, sheen: 0.6, sheenColor: new THREE.Color('#BFF3FF'), side: THREE.DoubleSide, depthWrite: false }))
function Wings() {
  const L = useRef(), R = useRef()
  const [up, lo] = wingShapes()
  const geos = useMemo(() => [new THREE.ShapeGeometry(up, 24), new THREE.ShapeGeometry(lo, 24)], [up, lo])
  const lines = useMemo(() => [up, lo].map(s => new THREE.BufferGeometry().setFromPoints(s.getPoints(40))), [up, lo])
  useFrame(({ clock }) => { const a = 0.55 + Math.sin(clock.elapsedTime * 2.2) * 0.16; if (R.current) R.current.rotation.y = -a; if (L.current) L.current.rotation.y = a })
  const wing = (
    <group>
      {geos.map((g, i) => <mesh key={i} geometry={g} material={wingMat()} renderOrder={2} />)}
      {lines.map((g, i) => <lineLoop key={'l' + i} geometry={g}><lineBasicMaterial color="#FFFFFF" transparent opacity={0.85} toneMapped={false} /></lineLoop>)}
      {[[0.7, 0.62], [1.0, 0.86], [0.45, 0.28], [0.62, -0.32]].map(([x, y], i) => <mesh key={'d' + i} position={[x, y, 0.01]} material={neon('#FFFFFF', 1.4)}><sphereGeometry args={[0.022, 8, 6]} /></mesh>)}
    </group>
  )
  return (
    <group position={[0, 0.2, -0.32]} scale={1.22}>
      <group ref={R} position-x={0.12}>{wing}</group>
      <group ref={L} position-x={-0.12} scale-x={-1}>{wing}</group>
    </group>
  )
}
function Halo() {
  const h = useRef()
  useFrame(({ clock }) => { if (h.current) { h.current.position.y = 0.98 + Math.sin(clock.elapsedTime * 1.8) * 0.03; h.current.rotation.z = Math.sin(clock.elapsedTime) * 0.05 } })
  return (
    <group ref={h} position={[0.04, 0.98, -0.02]} rotation-x={-Math.PI / 2 + 0.28}>
      <mesh material={neon('#FFE08A', 1.6)}><torusGeometry args={[0.36, 0.035, 12, 64]} /></mesh>
      <mesh><torusGeometry args={[0.36, 0.09, 10, 64]} /><meshBasicMaterial color="#FFD86B" transparent opacity={0.3} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>
  )
}

// ---------- Бес кезең ----------
function Belly() {
  return (
    <group position={[0, -0.66, 0.04]}>
      <mesh scale={[1, 0.82, 0.92]} material={toy('#F4FBFF', { roughness: 0.24 })}><sphereGeometry args={[0.42, 40, 28]} /></mesh>
      <mesh position-y={0.2} rotation-x={Math.PI / 2} material={toy('#B6E3FF', { roughness: 0.3 })}><torusGeometry args={[0.28, 0.05, 12, 40]} /></mesh>
      <mesh position={[0, -0.04, 0.38]} rotation-x={-0.2} geometry={heartGeom(0.05, 0.05)} scale={[0.36, 0.33, 0.4]} material={toy('#3DE0B4', { roughness: 0.2, emissive: '#18B888', emissiveIntensity: 0.35 })} />
    </group>
  )
}
export function StageBot({ id, onPoke, jumpKey }) {
  const common = { onPoke, jumpKey, shadow: false, face: 'happy' }
  if (id === 'baby') return (
    <group position-y={1.0} scale={0.76}>
      <Robot {...common} headOnly look />
      <Belly />
    </group>
  )
  if (id === 'mini') return <group position-y={-0.08} scale={0.76}><Robot {...common} legs={false} pose="mini" /></group>
  if (id === 'teen') return <group scale={0.87}><Robot {...common} pose="sitWave" /></group>
  if (id === 'hero') return (
    <group scale={0.95}>
      <Robot {...common} pose="power" headScale={1} sleeves={{ color: '#B0E1FF' }} shoe={{ main: '#8BD4FF', sole: '#F1FAFF' }}
        front={<><Armor /><group position-y={0.02}><Cape /></group></>} />
    </group>
  )
  return (
    <group scale={1.0}>
      <Robot {...common} pose="open" headScale={1} sleeves={{ color: '#DBF1FF' }} shoe={{ main: '#B6E3FF', sole: '#FFFFFF' }}
        headwear={<Halo />} front={<><Armor base="#CCECFF" plate="#F9FDFF" /><Wings /></>} />
      {[[-1.1, 1.9, 0.12], [1.15, 1.4, 0.1], [-0.9, 0.7, 0.08], [0.95, 2.4, 0.09]].map(([x, y, s], i) => <Sparkle key={i} position={[x, y, 0.4]} scale={s} phase={i * 1.4} color={i % 2 ? '#FFE08A' : '#FFFFFF'} />)}
    </group>
  )
}

// ---------- Уақыт сызығы ----------
function Timeline({ current, prog }) {
  const pts = useMemo(() => {
    const a = []
    EVO.forEach((e, i) => { a.push(new THREE.Vector3(e.x, LINE_Y, LINE_Z)); if (i < EVO.length - 1) a.push(new THREE.Vector3((e.x + EVO[i + 1].x) / 2, LINE_Y - 0.1, LINE_Z + 0.05)) })
    return a
  }, [])
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts, false, 'centripetal'), [pts])
  const full = useMemo(() => new THREE.TubeGeometry(curve, 200, 0.03, 10, false), [curve])
  const lit = useRef(), comet = useRef(), nodes = useRef()
  // Жарқыраған бөлік: 0…prog аралығы (prog — кезең индексі, бөлшек болуы мүмкін)
  const uAt = (k) => { const i = Math.min(Math.floor(k), EVO.length - 1), f = k - i; return (i * 2 + (i < EVO.length - 1 ? f * 2 : 0)) / (pts.length - 1) }
  const litGeo = useRef(null)
  useFrame(({ clock }) => {
    const k = prog.current, u = Math.max(0.0001, uAt(k))
    const key = Math.round(u * 400)
    if (lit.current && lit.current.userData.key !== key) {
      lit.current.userData.key = key
      const p = []; for (let i = 0; i <= 60; i++) p.push(curve.getPointAt(u * i / 60))
      litGeo.current?.dispose(); litGeo.current = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 120, 0.036, 10, false)
      lit.current.geometry = litGeo.current
    }
    if (comet.current) { comet.current.position.copy(curve.getPointAt(u)); comet.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.12) }
    if (nodes.current) nodes.current.children.forEach((n, i) => {
      const on = k >= i - 0.02, isCur = i === current
      const s = (isCur ? 1.7 : 1) * (on ? 1 : 0.8)
      n.scale.lerp(new THREE.Vector3(s, s, s), 0.15)
      n.children[1].material.opacity = on ? (isCur ? 0.75 : 0.45) : 0.15
    })
  })
  return (
    <group>
      <mesh geometry={full} material={neon('#8BD4FF', 0.7)} />
      <mesh ref={lit} material={neon('#5CC8FF', 1.1)} />
      <group ref={nodes}>
        {EVO.map((e, i) => (
          <group key={e.id} position={[e.x, LINE_Y, LINE_Z]}>
            <mesh material={toy(i === current ? '#E9FBFF' : '#FFFFFF', { roughness: 0.1, clearcoat: 1, emissive: i === current ? '#7FDBFF' : '#C9EAFF', emissiveIntensity: 0.45 })}><sphereGeometry args={[0.075, 28, 20]} /></mesh>
            <sprite scale={0.62}><spriteMaterial map={glowTex()} color={i === current ? '#6FD3FF' : '#B6E3FF'} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
            {i === current && <mesh rotation-x={-0.2}><torusGeometry args={[0.13, 0.012, 8, 40]} /><meshBasicMaterial color="#BDF0FF" toneMapped={false} /></mesh>}
          </group>
        ))}
      </group>
      <group ref={comet}>
        <mesh material={neon('#FFFFFF', 2)}><sphereGeometry args={[0.05, 16, 12]} /></mesh>
        <sprite scale={0.5}><spriteMaterial map={glowTex()} color="#8FE3FF" transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      </group>
    </group>
  )
}

// Жарқыл шашырауы (кезеңге жеткенде)
function Burst({ fire }) {
  const g = useRef()
  const dirs = useMemo(() => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [Math.cos(a), Math.sin(a) * 0.8 + 0.4, (i % 3 - 1) * 0.3] }), [])
  useFrame(() => {
    const t = fire.current
    if (!g.current) return
    g.current.visible = t > 0 && t < 1
    g.current.children.forEach((c, i) => { const d = dirs[i]; c.position.set(d[0] * t * 1.3, 1.2 + d[1] * t * 1.3, d[2]); c.scale.setScalar((1 - t) * 0.09) })
  })
  return <group ref={g}>{dirs.map((_, i) => <mesh key={i} material={neon(i % 2 ? '#FFE08A' : '#9EE6FF', 1.8)}><octahedronGeometry args={[1, 0]} /></mesh>)}</group>
}

export default function EvolutionScene({ current = 2, level = 1, playKey = 0, onPick }) {
  const prog = useRef(current), play = useRef({ key: playKey, t0: null })
  const pops = useRef(EVO.map(() => ({ current: 0 }))), groups = useRef([])
  const jumps = useRef(EVO.map(() => 0))
  const [fontOk, setFontOk] = useState(() => document.fonts?.check?.('800 40px "Noto Sans"') ?? true)
  useEffect(() => { if (!fontOk) Promise.all([document.fonts.load('800 40px "Noto Sans"'), document.fonts.load('600 40px "Noto Sans"')]).finally(() => setFontOk(true)) }, [fontOk])
  useFrame(({ clock }, dt) => {
    const p = play.current
    if (p.key !== playKey) { p.key = playKey; p.t0 = clock.elapsedTime; prog.current = 0; pops.current.forEach(x => { x.current = 0 }); p.hit = -1 }
    if (p.t0 !== null) {
      const k = Math.min(current, (clock.elapsedTime - p.t0) * 1.15)
      prog.current = k
      const reached = Math.floor(k + 0.001)
      if (reached > p.hit) { for (let i = p.hit + 1; i <= reached; i++) pops.current[i].current = 0.001; p.hit = reached }
      if (k >= current && clock.elapsedTime - p.t0 > current / 1.15 + 1.2) p.t0 = null
    } else prog.current = current
    pops.current.forEach((x, i) => {
      if (x.current > 0) x.current = Math.min(1, x.current + dt * 1.3)
      const gg = groups.current[i]; if (!gg) return
      const bump = x.current > 0 && x.current < 1 ? Math.sin(x.current * Math.PI) * 0.18 : 0
      gg.scale.setScalar(1 + bump); gg.position.y = bump * 0.6
    })
  })
  return (
    <group>
      {EVO.map((e, i) => {
        const lv = [1, 3, 6, 10, 15][i]
        return (
          <group key={e.id} position-x={e.x}>
            <group rotation-y={Math.atan2(-e.x, 16) * 0.9}>{fontOk && <Pedestal r={e.r} name={e.name} lv={lv} cur={i === current} locked={level < lv} />}</group>
            <group ref={el => { groups.current[i] = el }}>
              <StageBot id={e.id} jumpKey={jumps.current[i]} onPoke={() => onPick?.(i)} />
            </group>
            <Burst fire={pops.current[i]} />
          </group>
        )
      })}
      <Timeline current={current} prog={prog} />
    </group>
  )
}
