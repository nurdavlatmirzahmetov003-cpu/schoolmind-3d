// 42–45-блоктар: жетістіктер — медальдар (тісті алтын, алтыбұрыш, дөңгелек; таспалы), деңгей кристалы,
// мақтау қағазы белгішесі, голографиялық Gold карта, тәж, монета бағаны — бәрі 3D.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { memo, toy, neon, slab, starGeom, heartGeom, glowTex } from './materials'
import { canvasTex } from './PetRoom3D'
import { Coin, Sparkle } from './Props'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const Bob = ({ children, amp = 0.3, speed = 0.8 }) => { const g = useRef(); useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * speed) * amp; g.current.position.y = Math.sin(clock.elapsedTime * 1.3) * 0.04 } }); return <group ref={g}>{children}</group> }

const outline = (shape) => memo('medalShape|' + shape, () => {
  const s = new THREE.Shape()
  if (shape === 'hex') { for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + (i / 6) * Math.PI * 2, r = 0.62; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r) } }
  else if (shape === 'scallop') { const n = 12; for (let i = 0; i <= n * 10; i++) { const a = (i / (n * 10)) * Math.PI * 2, r = 0.6 + Math.cos(a * n) * 0.05; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y) } }
  else s.absarc(0, 0, 0.6, 0, Math.PI * 2, false)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 8, curveSegments: 48 }); g.center(); return g
})
const emblemTex = (emoji, bg) => canvasTex('emb|' + emoji + bg, 256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w * 0.45, h * 0.4, 10, w / 2, h / 2, w * 0.55); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.fill()
  g.font = '150px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, w / 2, h / 2 + 10)
})
const TONES = {
  gold: { rim: '#F2B53A', face: ['#FFE08A', '#F0A928'], ribbon: '#66BBF0' },
  teal: { rim: '#3FB8E8', face: ['#BFF3FF', '#3FC4F0'], ribbon: '#66BBF0' },
  pink: { rim: '#F5C35A', face: ['#FFC4E2', '#F27FC0'], ribbon: '#7BC6F5' },
  violet: { rim: '#7BC6F5', face: ['#D6EFFF', '#8BCBF2'], ribbon: '#55B6F0' },
  silver: { rim: '#B9C6CB', face: ['#F2F6F8', '#C9CCD8'], ribbon: '#B9C6CB' },
}
export function Medal({ shape = 'scallop', tone = 'gold', emoji = '⭐', locked = false, ...p }) {
  const t = TONES[locked ? 'silver' : tone] || TONES.gold
  const rim = toy(t.rim, { roughness: 0.22, metalness: 0.55, clearcoat: 1 })
  const tail = (sx) => memo('ribbonTail', () => { const s = new THREE.Shape(); s.moveTo(-0.13, 0.25); s.lineTo(0.13, 0.25); s.lineTo(0.15, -0.42); s.lineTo(0, -0.3); s.lineTo(-0.15, -0.42); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 }) })
  return (
    <group {...p}>
      <Bob>
        {[-1, 1].map(sx => <mesh key={sx} geometry={tail()} position={[sx * 0.24, -0.5, -0.12]} rotation-z={sx * 0.4} material={toy(t.ribbon, { roughness: 0.4 })} />)}
        <mesh geometry={outline(shape)} material={rim} />
        <mesh position-z={0.15} scale={shape === 'hex' ? 0.82 : 0.84}><circleGeometry args={[0.6, 48]} /><meshStandardMaterial map={emblemTex(emoji, t.face)} roughness={0.35} metalness={0.05} transparent /></mesh>
        {locked && <mesh position-z={0.16} scale={0.84}><circleGeometry args={[0.6, 48]} /><meshBasicMaterial color="#C9CCD8" transparent opacity={0.55} /></mesh>}
      </Bob>
      {!locked && GLOW(t.face[1], 2.2, 0.25)}
    </group>
  )
}

// Деңгей кристалы (бесбұрыш, ішінде жұлдыз)
const pentaGeo = () => memo('pentaGem', () => { const s = new THREE.Shape(); for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 + (i / 5) * Math.PI * 2; i ? s.lineTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6) : s.moveTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6) } const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 }); g.center(); return g })
export function LevelGem(p) {
  return (
    <group {...p}><Bob amp={0.4}>
      <mesh geometry={pentaGeo()}><meshPhysicalMaterial color="#A6DEFF" roughness={0.08} clearcoat={1} transparent opacity={0.9} iridescence={0.8} flatShading envMapIntensity={1.3} /></mesh>
      <mesh position-z={0.3} geometry={starGeom(0.16, 0.08)} scale={0.62} material={toy('#FFD45E', { emissive: '#FFB020', emissiveIntensity: 0.35 })} />
    </Bob>{GLOW('#B8E4FF', 2, 0.4)}</group>
  )
}
// Мақтау қағазы белгішесі
const certTex = () => canvasTex('certIcon', 256, 192, (g, w, h) => {
  g.fillStyle = '#F4FBFF'; g.fillRect(0, 0, w, h); g.strokeStyle = '#B8E4FF'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16)
  g.fillStyle = '#A6D7F5'; [[40, 50, 176], [40, 82, 140], [40, 114, 110]].forEach(([x, y, ww]) => g.fillRect(x, y, ww, 12))
})
export function CertIcon(p) {
  return (
    <group {...p}><Bob amp={0.35}>
      <group rotation-z={0.12}>
        <mesh geometry={slab(1.3, 0.95, 0.06, 0.08, 0.02)} material={toy('#B8E4FF', { roughness: 0.4 })} />
        <mesh position-z={0.07}><planeGeometry args={[1.2, 0.86]} /><meshStandardMaterial map={certTex()} roughness={0.6} /></mesh>
      </group>
      <Medal shape="scallop" tone="gold" emoji="🏅" position={[0.42, -0.36, 0.2]} scale={0.38} />
    </Bob></group>
  )
}
// Голографиялық Gold карта
const goldCardTex = () => canvasTex('goldCard', 1024, 640, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#B6E3FF'); gr.addColorStop(0.35, '#9CD9FF'); gr.addColorStop(0.6, '#C6E9FF'); gr.addColorStop(1, '#8CCAF2'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 6; i++) { const lg = g.createLinearGradient(0, i * 120, w, i * 120 + 300); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(${180 + i * 10},${220 - i * 10},255,.25)`); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(0, 200 + i * 90); g.bezierCurveTo(w * 0.3, 120 + i * 90, w * 0.6, 320 + i * 90, w, 220 + i * 90); g.lineTo(w, 260 + i * 90); g.bezierCurveTo(w * 0.6, 360 + i * 90, w * 0.3, 160 + i * 90, 0, 240 + i * 90); g.fill() }
  const lgo = g.createLinearGradient(110, 120, 230, 240); lgo.addColorStop(0, '#5CC3FF'); lgo.addColorStop(1, '#FF6FB5'); g.fillStyle = lgo; g.beginPath(); g.roundRect(110, 120, 120, 120, 30); g.fill()
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(170, 215); g.bezierCurveTo(130, 190, 130, 150, 153, 150); g.bezierCurveTo(163, 150, 170, 158, 170, 166); g.bezierCurveTo(170, 158, 177, 150, 187, 150); g.bezierCurveTo(210, 150, 210, 190, 170, 215); g.fill()
  g.fillStyle = 'rgba(255,255,255,.95)'; g.font = '800 70px "Noto Sans", system-ui, sans-serif'; g.fillText('Ayala AI', 260, 205)
  const gt = g.createLinearGradient(0, 300, 0, 470); gt.addColorStop(0, '#FFF6DA'); gt.addColorStop(1, '#F3C86B'); g.fillStyle = gt; g.font = 'italic 900 170px Georgia, serif'; g.shadowColor = 'rgba(120,70,0,.35)'; g.shadowBlur = 12; g.shadowOffsetY = 6; g.fillText('Gold', 120, 470)
})
export function GoldCard(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = -0.35 + Math.sin(clock.elapsedTime * 0.6) * 0.12; g.current.rotation.x = 0.12 + Math.sin(clock.elapsedTime * 0.8) * 0.05 } })
  return (
    <group {...p}>
      <group ref={g} rotation-z={0.12}>
        <mesh geometry={slab(3.4, 2.1, 0.08, 0.28, 0.06)}><meshPhysicalMaterial color="#B4E2FF" roughness={0.12} clearcoat={1} iridescence={0.9} iridescenceIOR={1.5} envMapIntensity={1.0} /></mesh>
        <mesh position-z={0.1}><planeGeometry args={[3.25, 1.95]} /><meshBasicMaterial map={goldCardTex()} toneMapped={false} /></mesh>
        <group position={[0.85, 0.15, 0.2]} scale={0.55}><Crown /></group>
        {[-1, 1].map(sx => <group key={sx} position={[0.85 + sx * 0.62, 0.05, 0.15]} scale={[sx * 0.55, 0.55, 0.55]}><Laurel /></group>)}
      </group>
      {GLOW('#D4EEFF', [6, 4, 1], 0.35)}
    </group>
  )
}
function Laurel() {
  const leaf = toy('#E6F4FF', { roughness: 0.3 })
  return <group>{Array.from({ length: 6 }, (_, i) => { const a = -0.6 + i * 0.28; return <mesh key={i} position={[Math.cos(a) * 0.55, Math.sin(a) * 0.55 + 0.2, 0]} rotation-z={a + 0.6} scale={[0.07, 0.18, 0.05]} material={leaf}><sphereGeometry args={[1, 12, 8]} /></mesh> })}</group>
}
export function Crown(p) {
  const geo = useMemo(() => memo('crownBand', () => {
    const s = new THREE.Shape(); s.moveTo(-0.7, -0.3); s.lineTo(0.7, -0.3); s.lineTo(0.75, 0.35); s.lineTo(0.38, 0.0); s.lineTo(0, 0.5); s.lineTo(-0.38, 0.0); s.lineTo(-0.75, 0.35); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 5 }); g.center(); return g
  }), [])
  return (
    <group {...p}>
      <mesh geometry={geo}><meshPhysicalMaterial color="#FFF0C8" roughness={0.12} clearcoat={1} transparent opacity={0.92} iridescence={0.6} emissive="#FFD27A" emissiveIntensity={0.18} /></mesh>
      {[-0.75, 0, 0.75].map((x, i) => <mesh key={i} position={[x, i === 1 ? 0.55 : 0.4, 0]} material={toy('#FFE7A8', { roughness: 0.2 })}><sphereGeometry args={[0.07, 14, 10]} /></mesh>)}
    </group>
  )
}
export function CoinStack(p) {
  return (
    <group {...p}><Bob amp={0.25}>
      {[0, 1, 2].map(i => <mesh key={i} position={[0.15 - i * 0.05, -0.45 + i * 0.12, 0]} rotation-x={Math.PI / 2 - 0.2} material={toy('#E7B13A', { roughness: 0.25, metalness: 0.6, clearcoat: 1 })}><cylinderGeometry args={[0.5, 0.5, 0.11, 48]} /></mesh>)}
      <group position={[0.05, 0.2, 0.2]} rotation-x={-0.1}><Coin spin={false} scale={1.1} /></group>
    </Bob></group>
  )
}
export { Sparkle }
