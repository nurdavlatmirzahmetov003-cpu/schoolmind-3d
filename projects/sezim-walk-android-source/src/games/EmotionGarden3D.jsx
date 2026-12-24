// 66-блок: Эмоция бағы (12-eq-games-13) — 3D бақ: тас жиекті 6 егістік, суаратын шәйнекпен тізерлеген Airi,
// тас баспалдақ, шырмауықты арка, жапырақ-ту, шамдар, сарқырама мен лотосты тоған, сакура, гүлдер.
// Егістікті таңда → тұқым (Тыныштық / Қуаныш / Сенімділік) → Отырғызу → Су құю (өскін → бүршік → гүл).
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, Gamepad2, Sprout, Droplet, Check, RotateCcw } from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Float, Sparkle } from '../three/library/Props'
import { TreeMini, WaterfallMini } from '../three/library/WorldMap3D'
import { Flower } from '../three/library/Calm3D'
import { canvasTex } from '../three/library/PetRoom3D'
import { toy, glowTex, heartGeom, slab, veil } from '../three/library/materials'

const SEEDS = [
  { id: 'calm', kk: 'Тыныштық тұқымы', color: '#7FE3C4', petal: '#8FE8C8', msg: 'Терең дем алдың — тыныштық тұқымы топыраққа түсті.' },
  { id: 'joy', kk: 'Қуаныш тұқымы', color: '#FFB592', petal: '#FFB59A', msg: 'Бүгінгі бір қуанышты есіңе алшы — ол да осы тұқымдай өседі.' },
  { id: 'conf', kk: 'Сенімділік тұқымы', color: '#8BC9F0', petal: '#9BD2F5', msg: '«Мен қолымнан келеді» деп айт — сенімділік тамыр жайды.' },
]
const STAGE_KK = ['Өскін', 'Бүршік', 'Гүл']
const PLOTS = 6
const fresh = () => ({ plots: Array(PLOTS).fill(null), seeds: { calm: 3, joy: 3, conf: 3 }, blooms: 0 })

// ---------------- 3D ----------------
const soilTex = () => canvasTex('eg-soil', 256, 256, (g, w, h) => {
  g.fillStyle = '#6E4A35'; g.fillRect(0, 0, w, h); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 700; i++) { g.fillStyle = ['#5A3A28', '#82593F', '#4C3022', '#946B4E'][i % 4]; g.globalAlpha = 0.7; g.beginPath(); g.arc(rnd() * w, rnd() * h, 2 + rnd() * 5, 0, Math.PI * 2); g.fill() }
  g.globalAlpha = 1
})
const pavingTex = () => canvasTex('eg-pave', 512, 512, (g, w, h) => {
  g.fillStyle = '#D2E1EA'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120, 156, 180,.4)'; g.lineWidth = 4
  for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? -48 : 0; x < w; x += 96) g.strokeRect(x + 3, y + 3, 90, 58)
})
function Leaf({ color = '#5FBF6A', ...p }) { return <mesh {...p} scale={[0.16, 0.04, 0.3]} material={toy(color, { roughness: 0.45 })}><sphereGeometry args={[1, 14, 10]} /></mesh> }
function Bloom({ color = '#9BD2F5', center = '#FFE08A' }) {
  const m = toy(color, { roughness: 0.35, clearcoat: 0.6 }), m2 = toy(center, { roughness: 0.5 })
  return (
    <group>
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2]} rotation={[Math.PI / 2 - 0.45, 0, -a + Math.PI / 2]} scale={[0.13, 0.22, 0.05]} material={m}><sphereGeometry args={[1, 14, 10]} /></mesh> })}
      {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.3; return <mesh key={'b' + i} position={[Math.cos(a) * 0.1, 0.06, Math.sin(a) * 0.1]} rotation={[Math.PI / 2 - 0.9, 0, -a + Math.PI / 2]} scale={[0.1, 0.16, 0.05]} material={m}><sphereGeometry args={[1, 12, 8]} /></mesh> })}
      <mesh position-y={0.06} material={m2}><sphereGeometry args={[0.08, 14, 10]} /></mesh>
    </group>
  )
}
function Bush({ color = '#8CC5F0', ...p }) {
  return (
    <group {...p}>
      {[[0, 0.25, 0, 0.6], [0.45, 0.2, 0.1, 0.45], [-0.45, 0.2, 0.05, 0.45], [0.1, 0.18, 0.4, 0.4]].map(([x, y, z, r], k) => <mesh key={k} position={[x, y, z]} scale={[r, r * 0.75, r]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={k % 2 ? '#7FC46E' : '#6AB85E'} roughness={0.85} /></mesh>)}
      {[[0, 0.75, 0], [0.45, 0.6, 0.25], [-0.42, 0.6, 0.2], [0.2, 0.55, -0.35], [-0.25, 0.62, -0.3]].map(([x, y, z], k) => <group key={k} position={[x, y, z]} rotation={[0.3, k, 0.2]} scale={0.9}><Bloom color={color} /></group>)}
    </group>
  )
}
function Plant({ seed, stage }) {
  const g = useRef(), S = SEEDS.find(x => x.id === seed)
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 1.4 + seed.length) * 0.05 })
  const grow = useRef(0)
  useFrame((_, dt) => { if (g.current) { grow.current = Math.min(1, grow.current + dt * 1.5); g.current.scale.setScalar(0.4 + grow.current * 0.6) } })
  useEffect(() => { grow.current = 0 }, [stage])
  return (
    <group ref={g}>
      <mesh position-y={0.22 + stage * 0.12} material={toy('#4FA85C', { roughness: 0.5 })}><cylinderGeometry args={[0.03, 0.04, 0.44 + stage * 0.24, 8]} /></mesh>
      <Leaf position={[-0.14, 0.32 + stage * 0.06, 0]} rotation={[0, 0, 0.6]} color="#62C46E" />
      <Leaf position={[0.14, 0.38 + stage * 0.06, 0]} rotation={[0, 0, -0.6]} color="#4FB35E" />
      {stage >= 1 && stage < 2 && <mesh position-y={0.62} scale={[0.14, 0.2, 0.14]} material={toy(S.petal, { roughness: 0.4 })}><sphereGeometry args={[1, 16, 12]} /></mesh>}
      {stage >= 2 && <group position-y={0.72} scale={1.25}><Bloom color={S.petal} /></group>}
      {stage >= 2 && <sprite position-y={0.9} scale={1.4}><spriteMaterial map={glowTex()} color={S.color} transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>}
    </group>
  )
}
function Plot({ i, data, selected, onPick }) {
  const glow = useRef()
  useFrame(({ clock }) => { if (glow.current) glow.current.children.forEach(c => { c.material.emissiveIntensity = 2.2 + Math.sin(clock.elapsedTime * 3) * 0.6 }) })
  const stone = toy('#C1D3DE', { roughness: 0.75 }), W = 2.3, D = 1.8
  const gm = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFE7A0', emissive: '#FFC43A', emissiveIntensity: 2.4, toneMapped: false }), [])
  return (
    <group onClick={(e) => { e.stopPropagation(); onPick(i) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      {[[0, -D / 2, W + 0.3, 0.3], [0, D / 2, W + 0.3, 0.3]].map(([x, z, w, d], k) => <mesh key={k} position={[x, 0.18, z]} geometry={slab(w, 0.36, d, 0.06, 0.03)} material={stone} />)}
      {[-1, 1].map(s => <mesh key={s} position={[s * W / 2, 0.18, 0]} geometry={slab(0.3, 0.36, D, 0.06, 0.03)} material={stone} />)}
      <mesh position-y={0.24} rotation-x={-Math.PI / 2}><planeGeometry args={[W - 0.25, D - 0.25]} /><meshStandardMaterial map={soilTex()} roughness={1} /></mesh>
      {[-0.5, 0.2, 0.6].map((x, k) => <mesh key={k} position={[x, 0.27, (k - 1) * 0.35]} scale={[0.35, 0.07, 0.22]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#7A533B" roughness={1} /></mesh>)}
      {selected && <group ref={glow} position-y={0.38}>
        {[[0, -D / 2 + 0.2, W - 0.3, 0.06], [0, D / 2 - 0.2, W - 0.3, 0.06], [-W / 2 + 0.2, 0, 0.06, D - 0.34], [W / 2 - 0.2, 0, 0.06, D - 0.34]].map(([x, z, w, d], k) => <mesh key={k} position={[x, 0, z]} material={gm}><boxGeometry args={[w, 0.06, d]} /></mesh>)}
        <sprite position-y={0.3} scale={[3.2, 2, 1]}><spriteMaterial map={glowTex()} color="#FFD36A" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      </group>}
      {data && <group position-y={0.26}><Plant seed={data.seed} stage={data.stage} /></group>}
    </group>
  )
}
function Can(p) {
  const m = toy('#A0D4F5', { roughness: 0.3 })
  return (
    <group {...p}>
      <mesh material={m}><cylinderGeometry args={[0.26, 0.3, 0.46, 24]} /></mesh>
      <mesh position={[0.36, 0.08, 0]} rotation-z={-1.0} material={m}><cylinderGeometry args={[0.04, 0.07, 0.6, 12]} /></mesh>
      <mesh position={[0.62, 0.28, 0]} rotation-z={-1.0} material={toy('#7BC2EF')}><cylinderGeometry args={[0.09, 0.05, 0.08, 12]} /></mesh>
      <mesh position={[-0.12, 0.3, 0]} rotation-x={Math.PI / 2} material={m}><torusGeometry args={[0.2, 0.035, 8, 20, Math.PI]} /></mesh>
      <mesh position={[0, 0.02, 0.29]} geometry={heartGeom(0.02, 0.01)} scale={0.24}><meshStandardMaterial color="#8FF0E0" emissive="#3FD8C0" emissiveIntensity={0.5} /></mesh>
    </group>
  )
}
function Water({ on, to }) {
  const g = useRef()
  const drops = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ ph: i / 18, dx: (i % 3 - 1) * 0.05, dz: ((i * 7) % 3 - 1) * 0.05 })), [])
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.visible = on
    g.current.children.forEach((c, i) => { const d = drops[i], k = (clock.elapsedTime * 1.6 + d.ph) % 1; c.position.set(d.dx + k * 0.5, -k * k * 1.6, d.dz); c.material.opacity = 0.9 * (1 - k * 0.6) })
  })
  return <group ref={g} position={to}>{drops.map((_, i) => <mesh key={i} scale={[0.04, 0.07, 0.04]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#9FE6FF" emissive="#6FD0FF" emissiveIntensity={0.7} transparent /></mesh>)}</group>
}
const PLOT_POS = [[-1.4, 0, -1.3], [1.3, 0, -1.3], [4.0, 0, -1.3], [-1.4, 0, 0.9], [1.3, 0, 0.9], [4.0, 0, 0.9]]
function GardenScene({ plots, sel, onPick, watering }) {
  const lamp = useRef()
  const sp = PLOT_POS[sel] || PLOT_POS[0]
  return (
    <>
      <directionalLight position={[-6, 10, 6]} intensity={1.1} color="#FFF4E6" />
      <mesh position={[0, 8, -20]}><planeGeometry args={[80, 30]} /><meshBasicMaterial color="#CFE2FF" toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.04}><planeGeometry args={[60, 40]} /><meshStandardMaterial color="#9ACB86" roughness={0.9} /></mesh>
      <mesh position={[1.2, -0.02, -1.0]} rotation-x={-Math.PI / 2}><planeGeometry args={[13, 8.5]} /><meshStandardMaterial map={pavingTex()} roughness={0.85} /></mesh>
      {/* Артқы жоспар: баспалдақ, арка, ту, шамдар */}
      <group position={[-4.5, 0, -6.5]}>{[0, 1, 2, 3, 4].map(k => <mesh key={k} position={[0, 0.3 + k * 0.6, -k * 0.9]} geometry={slab(4.4, 0.6, 1.2, 0.08, 0.03)} material={toy('#C6D7E2', { roughness: 0.75 })} />)}</group>
      <group position={[0.8, 0, -7.5]}>
        {[-1.6, 1.6].map(x => <mesh key={x} position={[x, 2.2, 0]} geometry={slab(0.8, 4.4, 0.8, 0.08, 0.03)} material={toy('#C0D1DC', { roughness: 0.8 })} />)}
        <mesh position-y={4.4}><torusGeometry args={[1.6, 0.4, 10, 32, Math.PI]} /><meshStandardMaterial color="#C0D1DC" roughness={0.8} /></mesh>
        {Array.from({ length: 14 }, (_, k) => <mesh key={k} position={[Math.cos(k / 13 * Math.PI) * 1.6, 4.4 + Math.sin(k / 13 * Math.PI) * 1.6 + 0.2, 0.35]} scale={0.32}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={k % 2 ? '#7FC46E' : '#62B35E'} roughness={0.8} /></mesh>)}
        <group position={[0, 3.6, 0.5]}><mesh><planeGeometry args={[1.1, 1.6]} /><meshStandardMaterial color="#7BC2EF" side={THREE.DoubleSide} /></mesh><mesh position-z={0.02} rotation-z={0.6} scale={[0.18, 0.32, 0.05]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#DEF2FF" /></mesh></group>
      </group>
      {[[-3.4, -4.2], [3.6, -5.2]].map(([x, z], k) => <group key={k} position={[x, 0, z]}><mesh position-y={0.9} material={toy('#C0D1DC')}><cylinderGeometry args={[0.18, 0.24, 1.8, 12]} /></mesh><mesh ref={k ? undefined : lamp} position-y={2.0}><sphereGeometry args={[0.35, 20, 14]} /><meshStandardMaterial color="#FFF2C8" emissive="#FFD87A" emissiveIntensity={1.6} toneMapped={false} /></mesh><sprite position-y={2.0} scale={1.3}><spriteMaterial map={glowTex()} color="#FFE6A0" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite></group>)}
      {/* Оң жақ: сарқырама, тоған, лотос, сакура */}
      <group position={[8.0, 0, -5]}>
        <mesh position-y={1.8} geometry={slab(4.2, 3.6, 2.4, 0.3, 0.1)} material={toy('#B3C8D6', { roughness: 0.85 })} />
        <WaterfallMini position={[-0.4, 1.7, 1.25]} scale={[2.6, 1.5, 1]} />
      </group>
      <mesh position={[7.6, 0.03, -1.6]} rotation-x={-Math.PI / 2}><circleGeometry args={[3.0, 48]} /><meshPhysicalMaterial color="#7FC6F0" roughness={0.05} clearcoat={1} transparent opacity={0.88} /></mesh>
      {[[6.6, -1.0], [8.2, -0.6], [7.4, -2.6]].map(([x, z], k) => <mesh key={k} position={[x, 0.06, z]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.4, 20, 0.3, Math.PI * 1.8]} /><meshStandardMaterial color="#7CC46E" /></mesh>)}
      <group position={[8.0, 0.12, -1.4]} scale={1.6}><Bloom color="#F7A8D0" /></group>
      <TreeMini position={[9.5, 0, -9]} scale={2.6} />
      {/* Гүлдер мен бұталар */}
      {[[-5.8, 2.6, '#8CC5F0'], [-6.6, 1.0, '#A8CDF0'], [-5.2, 4.0, '#FFB59A'], [6.2, 3.4, '#FFFFFF'], [6.9, 2.6, '#F9E3B0'], [-4.6, -3.2, '#A0CFF2'], [2.6, -4.6, '#FFC2A8'], [-1.4, -4.4, '#8CC5F0']].map(([x, z, c], k) => <Bush key={k} position={[x, 0, z]} scale={1.1 + (k % 3) * 0.2} color={c} />)}
      {[[-7.8, -1.5], [-7.5, 4.6], [9.4, 3.6]].map(([x, z], k) => <mesh key={k} position={[x, 0.8, z]} scale={[1.6, 1.1, 1.4]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color={k % 2 ? '#8CC3EB' : '#8FC77E'} roughness={0.8} /></mesh>)}
      {/* Егістіктер */}
      {PLOT_POS.map((p, i) => <group key={i} position={p}><Plot i={i} data={plots[i]} selected={sel === i} onPick={onPick} /></group>)}
      {/* Тізерлеп суарып отырған Airi */}
      <group position={[-3.5, 0, -1.0]} rotation-y={1.15} scale={0.85}>
        <Robot pose="reach" face="joy" shadow={false} scale={1.2} hold={{ R: <group position={[0.1, -0.2, 0.25]} rotation={[0, -1.4, 0.3]}><Can scale={1.2} /></group> }} />
      </group>
      <Water on={watering} to={[sp[0] - 0.4, 1.2, sp[2]]} />
      <Sparkle position={[sp[0], 1.2, sp[2]]} scale={0.12} /><Sparkle position={[2, 3, -3]} scale={0.1} phase={2} color="#FFE08A" />
    </>
  )
}
function SeedIcon({ id }) {
  if (id === 'joy') return <group><mesh position-y={0.05} scale={[0.5, 0.62, 0.5]}><sphereGeometry args={[1, 24, 18]} /><meshPhysicalMaterial color="#FFB59A" roughness={0.3} clearcoat={0.8} /></mesh>{[0, 1, 2].map(k => <mesh key={k} position={[Math.cos(k * 2.1) * 0.22, 0.32, Math.sin(k * 2.1) * 0.22]} rotation={[Math.sin(k * 2.1) * 0.5, 0, -Math.cos(k * 2.1) * 0.5]} scale={[0.22, 0.4, 0.1]}><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#FFC9AE" roughness={0.3} /></mesh>)}<Leaf position={[-0.4, -0.45, 0.1]} rotation={[0, 0, 0.9]} /><Leaf position={[0.4, -0.45, 0.1]} rotation={[0, 0, -0.9]} /></group>
  if (id === 'conf') return <group rotation-x={0.9} scale={2.2}><Bloom color="#8BC9F0" /><Leaf position={[-0.2, -0.12, 0.1]} rotation={[0, 0, 0.5]} /></group>
  return <group><mesh scale={[0.42, 0.55, 0.36]} rotation-z={-0.5}><sphereGeometry args={[1, 24, 18]} /><meshPhysicalMaterial color="#7FE3C4" roughness={0.25} clearcoat={1} /></mesh><Leaf position={[0.2, 0.55, 0]} rotation={[0, 0, -0.7]} color="#5FC46E" /><Leaf position={[0.45, 0.5, 0]} rotation={[0, 0, -1.4]} color="#4FB35E" /></group>
}

// ---------------- UI ----------------
export default function EmotionGarden3D() {
  const { s, set, reward, unlock } = useApp()
  const g = s.games?.garden2 || fresh()
  const save = (fn) => set(x => { const cur = x.games?.garden2 || fresh(); return { ...x, games: { ...x.games, garden2: fn(cur) } } })
  const [sel, setSel] = useState(() => Math.max(0, g.plots.findIndex(p => !p)))
  const [seed, setSeed] = useState('calm')
  const [watering, setWatering] = useState(false)
  const [toast, setToast] = useState(null)
  const plot = g.plots[sel]
  const level = 1 + Math.floor(g.blooms / 3), prog = (g.blooms % 3) / 3
  const allBloom = g.plots.every(p => p && p.stage >= 2)
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t) }, [toast])

  const plant = () => {
    if (plot) { setToast('Бұл егістік бос емес — басқасын таңда немесе суар.'); chime('tap'); return }
    if ((g.seeds[seed] || 0) <= 0) { setToast('Бұл тұқым таусылды — гүл өсіріп, жаңа тұқым ал!'); chime('tap'); return }
    save(c => ({ ...c, plots: c.plots.map((p, i) => i === sel ? { seed, stage: 0 } : p), seeds: { ...c.seeds, [seed]: c.seeds[seed] - 1 } }))
    setToast(SEEDS.find(x => x.id === seed).msg); chime('ok')
  }
  const water = () => {
    if (!plot) { setToast('Алдымен тұқым отырғыз.'); chime('tap'); return }
    if (plot.stage >= 2 || watering) { if (plot.stage >= 2) setToast('Гүл толық ашылды! Басқа егістікті суар.'); return }
    setWatering(true); uiSound('tap')
    setTimeout(() => {
      setWatering(false)
      const ns = plot.stage + 1
      save(c => {
        const bloom = ns >= 2, gift = SEEDS[(c.blooms + sel) % 3].id
        return { ...c, plots: c.plots.map((p, i) => i === sel ? { ...p, stage: ns } : p), blooms: c.blooms + (bloom ? 1 : 0), seeds: bloom ? { ...c.seeds, [gift]: (c.seeds[gift] || 0) + 1 } : c.seeds }
      })
      if (ns >= 2) { chime('win'); fireworks(); reward({ xp: 15, coins: 5, reason: 'Эмоция гүлі ашылды' }); setToast(`${STAGE_KK[2]} ашылды! +1 жаңа тұқым.`); if (g.blooms + 1 >= 5) unlock('garden_5') }
      else { chime('ok'); setToast(`${STAGE_KK[ns]} пайда болды — тағы суар!`) }
    }, 1800)
  }
  const newSeason = () => { save(c => ({ ...c, plots: Array(PLOTS).fill(null) })); setSel(0); uiSound('tap') }

  return (
    <div className="eg">
      <style>{CSS}</style>
      <a href="#/games" className="eg-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="eg-head"><span className="eg-ico"><Gamepad2 strokeWidth={2} /></span><h1>Эмоция бағы</h1></div>

      <section className="eg-panel">
        <CardScene camera={{ position: [0.0, 6.2, 10.4], fov: 40 }} target={[0.9, 0.9, -1.6]} lights={{ intensity: 0.95, env: 0.6 }} label="Эмоция бағы: тас жиекті егістіктер, суарып жатқан Airi, тоған мен сарқырама">
          <GardenScene plots={g.plots} sel={sel} onPick={(i) => { setSel(i); uiSound('tap') }} watering={watering} />
        </CardScene>

        <div className="eg-lvl">
          <Slot className="eg-sprout" camera={{ position: [0, 0.6, 2.4], fov: 30 }} target={[0, 0.4, 0]}><group scale={1.2}><mesh position-y={0.05} scale={[0.5, 0.14, 0.5]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#7A533B" roughness={1} /></mesh><Plant seed="calm" stage={0} /></group></Slot>
          <div><b>Эмоция бағы</b><small>{level}-деңгей</small><i><em style={{ width: `${Math.max(6, prog * 100)}%` }} /></i></div>
        </div>

        <aside className="eg-seeds">
          <h3><Sprout strokeWidth={2} />Тұқымдар</h3>
          {SEEDS.map(x => (
            <button key={x.id} className={`eg-seed ${seed === x.id ? 'on' : ''}`} onClick={() => { setSeed(x.id); uiSound('tap') }} aria-pressed={seed === x.id}>
              <Slot className="eg-s3d" camera={{ position: [0, 0.2, 3.2], fov: 30 }} target={[0, 0.05, 0]}><Float amp={0.04} speed={1.4}><SeedIcon id={x.id} /></Float></Slot>
              <b>{x.kk}</b>
              <span className="eg-cnt"><Sprout strokeWidth={2.4} />{g.seeds[x.id] || 0}</span>
              {seed === x.id && <i className="eg-ck"><Check strokeWidth={3.4} /></i>}
            </button>
          ))}
        </aside>

        <AnimatePresence>{toast && <motion.div className="eg-toast" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}</AnimatePresence>
        <div className="eg-plotinfo">{sel + 1}-егістік · {plot ? `${SEEDS.find(x => x.id === plot.seed).kk.split(' ')[0]} — ${STAGE_KK[plot.stage]}` : 'бос'}</div>

        <div className="eg-btns">
          {allBloom ? <button className="eg-b main" onClick={newSeason}><RotateCcw strokeWidth={2.4} />Жаңа маусым</button>
            : <button className="eg-b main" onClick={plant} disabled={!!plot}><Sprout strokeWidth={2.2} />Отырғызу</button>}
          <button className="eg-b" onClick={water} disabled={watering || !plot || plot.stage >= 2}><Droplet strokeWidth={2.2} />{watering ? 'Суарылуда…' : 'Су құю'}</button>
        </div>
      </section>
    </div>
  )
}

const CSS = `
.eg { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.eg-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(12 * var(--u)); height: calc(46 * var(--u)); padding: 0 calc(22 * var(--u)) 0 calc(16 * var(--u)); margin: calc(-84 * var(--u)) 0 0 calc(18 * var(--u)); border-radius: 999px; border: 1.5px solid #D3E9F6; background: rgba(255,255,255,.6); font-size: calc(20 * var(--u)); color: #2282B8; font-weight: 500; } .eg-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.eg-head { display: flex; align-items: center; gap: calc(20 * var(--u)); margin: calc(26 * var(--u)) 0 0 calc(16 * var(--u)); }
.eg-ico { width: calc(64 * var(--u)); height: calc(64 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #9AD9FF, #57B7F0); box-shadow: 0 calc(8 * var(--u)) calc(18 * var(--u)) calc(-6 * var(--u)) rgba(70, 169, 230,.6); } .eg-ico svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); }
.eg-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(50 * var(--u)); color: #12242E; }
.eg-panel { position: relative; margin-top: calc(22 * var(--u)); height: calc(782 * var(--u)); border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #CFE2FF, #D3E2EC); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 146, 190,.5); }
.eg-lvl { position: absolute; z-index: 2; left: calc(18 * var(--u)); top: calc(18 * var(--u)); display: flex; align-items: center; gap: calc(12 * var(--u)); width: calc(300 * var(--u)); height: calc(94 * var(--u)); white-space: nowrap; padding: 0 calc(20 * var(--u)) 0 calc(10 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.75); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(10px); }
.eg-sprout { flex: none; width: calc(76 * var(--u)); height: calc(76 * var(--u)); } .eg-lvl > div { flex: 1; min-width: 0; } .eg-lvl b { display: block; font-size: calc(20 * var(--u)); font-weight: 700; color: #12242E; } .eg-lvl small { display: block; font-size: calc(16 * var(--u)); color: #475B66; } .eg-lvl i { display: block; height: calc(12 * var(--u)); margin-top: calc(8 * var(--u)); border-radius: 999px; background: #E0EDF5; overflow: hidden; } .eg-lvl em { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #3EADF0, #7BCCFF); }
.eg-seeds { position: absolute; z-index: 2; right: calc(14 * var(--u)); top: calc(22 * var(--u)); width: calc(316 * var(--u)); padding: calc(22 * var(--u)) calc(10 * var(--u)) calc(14 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.72); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(12px); display: flex; flex-direction: column; gap: calc(12 * var(--u)); }
.eg-seeds h3 { display: flex; align-items: center; gap: calc(16 * var(--u)); margin: 0 0 calc(6 * var(--u)) calc(22 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; } .eg-seeds h3 svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #68BDF2; }
.eg-seed { position: relative; display: grid; grid-template-columns: calc(110 * var(--u)) 1fr; grid-template-rows: 1fr auto; align-items: center; height: calc(124 * var(--u)); padding: calc(6 * var(--u)) calc(14 * var(--u)) calc(10 * var(--u)) calc(4 * var(--u)); border-radius: calc(24 * var(--u)); background: rgba(255,255,255,.85); border: 2px solid transparent; text-align: left; transition: border-color .2s, box-shadow .2s; }
.eg-seed.on { border-color: #68BDF2; box-shadow: 0 10px 24px -14px #45A6E0; } .eg-s3d { grid-row: 1 / span 2; width: calc(110 * var(--u)); height: calc(110 * var(--u)); }
.eg-seed b { align-self: end; font-size: calc(19 * var(--u)); font-weight: 600; color: #12242E; line-height: 1.2; padding-right: calc(18 * var(--u)); }
.eg-cnt { justify-self: end; display: inline-flex; align-items: center; gap: 6px; height: calc(34 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: 999px; background: #EEF4F8; font-size: calc(21 * var(--u)); font-weight: 700; color: #12242E; } .eg-cnt svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); color: #3FAE5A; }
.eg-ck { position: absolute; right: calc(-6 * var(--u)); top: calc(-6 * var(--u)); width: calc(30 * var(--u)); height: calc(30 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: #57B7F0; border: 2px solid #fff; } .eg-ck svg { width: 60%; height: 60%; }
.eg-toast { position: absolute; z-index: 3; left: calc(330 * var(--u)); top: calc(26 * var(--u)); max-width: calc(560 * var(--u)); padding: calc(12 * var(--u)) calc(20 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(255,255,255,.92); box-shadow: 0 12px 30px -16px rgba(50, 127, 170,.6); font-size: calc(17 * var(--u)); font-weight: 600; color: #1E6286; text-align: center; }
.eg-plotinfo { position: absolute; z-index: 2; left: calc(18 * var(--u)); bottom: calc(40 * var(--u)); padding: calc(8 * var(--u)) calc(16 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.75); font-size: calc(16 * var(--u)); font-weight: 600; color: #2F95CF; backdrop-filter: blur(8px); }
.eg-btns { position: absolute; z-index: 2; left: 50%; bottom: calc(36 * var(--u)); transform: translateX(-50%); display: flex; gap: calc(16 * var(--u)); }
.eg-b { display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); width: calc(294 * var(--u)); height: calc(76 * var(--u)); border-radius: 999px; font-size: calc(28 * var(--u)); font-weight: 600; color: #1E6286; background: rgba(255,255,255,.88); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(8px); box-shadow: 0 14px 30px -18px rgba(50, 141, 190,.6); white-space: nowrap; } .eg-b:disabled { opacity: .55; }
.eg-b.main { color: #fff; background: linear-gradient(180deg, #56BEFF, #2F9DE0); border-color: #62C3FF; box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); } .eg-b svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
@media (max-width: 1023px) {
  .eg { --u: 1px; } .eg-back { margin: 4px 0 0; height: 34px; font-size: 14px; } .eg-head { margin: 10px 0 0; gap: 10px; } .eg-ico { width: 40px; height: 40px; border-radius: 12px; } .eg-ico svg { width: 24px; height: 24px; } .eg-head h1 { font-size: 24px; }
  .eg-panel { height: auto; display: flex; flex-direction: column; gap: 10px; padding: 400px 10px 12px; border-radius: 24px; } .eg-panel > div:first-child { bottom: auto !important; height: 470px; }
  .eg-lvl { left: 10px; top: 10px; width: 200px; height: 64px; border-radius: 18px; } .eg-sprout { width: 52px; height: 52px; } .eg-lvl b { font-size: 14px; } .eg-lvl small { font-size: 12px; }
  .eg-toast { left: 10px; right: 10px; top: 82px; max-width: none; font-size: 13px; } .eg-plotinfo { left: 10px; bottom: auto; top: 356px; font-size: 12px; }
  .eg-btns { position: relative; left: auto; bottom: auto; transform: none; order: -1; } .eg-b { flex: 1; width: auto; height: 50px; font-size: 17px; } .eg-b svg { width: 20px; height: 20px; }
  .eg-seeds { position: relative; right: auto; top: auto; width: auto; padding: 14px 8px 10px; border-radius: 22px; background: rgba(255,255,255,.85); } .eg-seeds h3 { font-size: 18px; margin-left: 10px; } .eg-seed { grid-template-columns: 76px 1fr; height: 84px; } .eg-s3d { width: 76px; height: 76px; } .eg-seed b { font-size: 15px; } .eg-cnt { height: 28px; font-size: 15px; }
}
`
