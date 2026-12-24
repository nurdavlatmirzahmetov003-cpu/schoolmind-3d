// 38–41-блоктар: Smart Learning — Білгір (шапка, көзілдірік, кітап, нұсқау), Python логотипі тұғырда,
// тақырып белгішелері (1010 монитор, шам, блок-схема, ЖИ чип), Білгір куәлігі — бәрі 3D.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, slab, heartGeom, glowTex, tube } from './materials'
import { GradCap, Glasses } from './BotKits'
import { canvasTex } from './PetRoom3D'
import { Sparkle } from './Props'

const GLOW = (color, scale, opacity, p = {}) => <sprite scale={scale} {...p}><spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
const Spin = ({ children, amp = 0.35, speed = 0.7 }) => { const g = useRef(); useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * speed) * amp; g.current.position.y = Math.sin(clock.elapsedTime * 1.3) * 0.04 } }); return <group ref={g}>{children}</group> }

export function OpenBook(p) {
  const page = toy('#F8FCFF', { roughness: 0.75 })
  return (
    <group {...p}>
      {[-1, 1].map(sx => (
        <group key={sx} rotation-y={sx * 0.38}>
          <mesh position={[sx * 0.3, 0, 0]} geometry={slab(0.6, 0.78, 0.05, 0.04, 0.015)} material={toy('#66BBF0', { roughness: 0.35 })} />
          <mesh position={[sx * 0.29, 0.0, 0.05]} geometry={slab(0.55, 0.72, 0.06, 0.02, 0.01)} material={page} />
          {[0.18, 0.06, -0.06, -0.18].map(y => <mesh key={y} position={[sx * 0.29, y, 0.115]}><planeGeometry args={[0.36, 0.025]} /><meshBasicMaterial color="#CCE5F5" /></mesh>)}
        </group>
      ))}
      <mesh position={[0, -0.02, 0.1]} geometry={heartGeom(0.04, 0.02)} scale={0.25} material={toy('#FFB3D6')} />
    </group>
  )
}
// Мұғалім-бот: шапка + көзілдірік; pose: teach (саусақ жоғары) | read | thumbs
export function TeacherBot({ pose = 'teach', holdL = null, holdR = null, ...p }) {
  return <Robot pose={pose} face="joy" headwear={<><GradCap /><Glasses /></>} hold={{ L: holdL, R: holdR }} {...p} />
}

// ---------- Python логотипі тұғырда ----------
const snakeShape = () => memo('pySnake', () => {
  const s = new THREE.Shape()
  s.moveTo(-0.1, 0.95); s.lineTo(0.35, 0.95); s.quadraticCurveTo(0.6, 0.95, 0.6, 0.7); s.lineTo(0.6, 0.18); s.quadraticCurveTo(0.6, -0.02, 0.4, -0.02)
  s.lineTo(-0.2, -0.02); s.quadraticCurveTo(-0.42, -0.02, -0.42, -0.24); s.lineTo(-0.42, -0.5); s.lineTo(-0.62, -0.5); s.quadraticCurveTo(-0.88, -0.5, -0.88, -0.2)
  s.lineTo(-0.88, 0.25); s.quadraticCurveTo(-0.88, 0.48, -0.62, 0.48); s.lineTo(0.1, 0.48); s.lineTo(0.1, 0.62); s.lineTo(-0.36, 0.62); s.lineTo(-0.36, 0.72); s.quadraticCurveTo(-0.36, 0.95, -0.1, 0.95)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 6, curveSegments: 16 }); g.center(); return g
})
export function PythonLogo(p) {
  return (
    <group {...p}>
      <Spin amp={0.4}>
        <group position-y={0.55} scale={0.62}>
          <mesh geometry={snakeShape()} position={[-0.12, 0.26, 0]} material={toy('#3B7BE0', { roughness: 0.2, clearcoat: 1 })} />
          <mesh geometry={snakeShape()} position={[0.12, -0.26, 0.02]} rotation-z={Math.PI} material={toy('#FFCB3D', { roughness: 0.2, clearcoat: 1 })} />
          <mesh position={[-0.3, 0.72, 0.2]} material={toy('#FFFFFF')}><sphereGeometry args={[0.07, 14, 12]} /></mesh>
          <mesh position={[0.3, -0.72, 0.2]} material={toy('#FFFFFF')}><sphereGeometry args={[0.07, 14, 12]} /></mesh>
        </group>
      </Spin>
      <mesh position-y={-0.32} material={toy('#E7F6FF', { roughness: 0.2, clearcoat: 1 })}><cylinderGeometry args={[0.85, 0.95, 0.2, 64]} /></mesh>
      <mesh position-y={-0.21} rotation-x={-Math.PI / 2} material={neon('#8BD3FF', 1.5)}><torusGeometry args={[0.72, 0.02, 8, 80]} /></mesh>
      <mesh position-y={-0.2} rotation-x={-Math.PI / 2}><circleGeometry args={[0.7, 48]} /><meshBasicMaterial map={glowTex()} color="#B8E4FF" transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>
  )
}

// ---------- Тақырып белгішелері ----------
const binTex = () => canvasTex('bin1010', 256, 192, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#20536A'); gr.addColorStop(1, '#2A6D8E'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.font = '800 64px "Noto Sans", Consolas, monospace'; g.textAlign = 'center'; g.fillStyle = '#7FE6FF'; g.shadowColor = '#7FE6FF'; g.shadowBlur = 14
  g.fillText('1010', w / 2, 82); g.fillText('0101', w / 2, 150)
})
export function Monitor(p) {
  return (
    <group {...p}><Spin>
      <mesh rotation-x={0.05} geometry={slab(1.5, 1.12, 0.22, 0.16, 0.06)} material={toy('#A2D5F5', { roughness: 0.3 })} position={[0, 0.25, -0.1]} />
      <mesh position={[0, 0.25, 0.18]}><planeGeometry args={[1.22, 0.86]} /><meshBasicMaterial map={binTex()} toneMapped={false} /></mesh>
      <mesh position={[0, -0.45, 0]} material={toy('#82C7F0', { roughness: 0.3 })}><cylinderGeometry args={[0.1, 0.14, 0.4, 20]} /></mesh>
      <mesh position={[0, -0.66, 0]} scale={[1, 0.25, 0.7]} material={toy('#A2D5F5', { roughness: 0.3 })}><sphereGeometry args={[0.45, 32, 16]} /></mesh>
    </Spin></group>
  )
}
export function Bulb(p) {
  const rays = useRef()
  useFrame(({ clock }) => { if (rays.current) rays.current.children.forEach((r, i) => { r.material.opacity = 0.45 + (Math.sin(clock.elapsedTime * 3 - i) + 1) * 0.27 }) })
  return (
    <group {...p}><Spin amp={0.25}>
      <mesh position-y={0.2}><sphereGeometry args={[0.55, 40, 32]} /><meshPhysicalMaterial color="#FFE27A" emissive="#FFC233" emissiveIntensity={0.7} roughness={0.15} clearcoat={1} transparent opacity={0.92} /></mesh>
      <mesh position-y={0.2} geometry={tube([[-0.14, -0.2, 0], [-0.1, 0.05, 0], [0, 0.12, 0], [0.1, 0.05, 0], [0.14, -0.2, 0]], 0.025, 'bulbFil')} material={neon('#FF9F1A', 1.6)} />
      {[0, 1, 2].map(i => <mesh key={i} position-y={-0.42 - i * 0.12} material={toy(i % 2 ? '#82C7F0' : '#A2D5F5', { roughness: 0.3, metalness: 0.2 })}><cylinderGeometry args={[0.24 - i * 0.02, 0.24 - i * 0.02, 0.1, 24]} /></mesh>)}
      {GLOW('#FFE08A', 2.2, 0.55, { position: [0, 0.2, 0] })}
    </Spin>
      <group ref={rays} position-y={0.2}>{[-1.0, -0.5, 0, 0.5, 1.0].map((a, i) => <mesh key={i} position={[Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0]} rotation-z={-a}><capsuleGeometry args={[0.04, 0.16, 4, 8]} /><meshBasicMaterial color="#FFC233" transparent toneMapped={false} /></mesh>)}</group>
    </group>
  )
}
export function Flowchart(p) {
  const box = toy('#A2D5F5', { roughness: 0.3 }), arrow = toy('#82C7F0', { roughness: 0.3 })
  return (
    <group {...p}><Spin amp={0.3}>
      <mesh position={[0, 0.75, 0]} geometry={slab(0.8, 0.32, 0.2, 0.08, 0.04)} material={box} />
      <mesh position={[0, 0.12, 0]} rotation-z={Math.PI / 4} geometry={slab(0.42, 0.42, 0.2, 0.06, 0.03)} material={toy('#5FE3C8', { roughness: 0.25 })} />
      <mesh position={[-0.75, -0.62, 0]} geometry={slab(0.62, 0.3, 0.2, 0.08, 0.04)} material={box} />
      <mesh position={[0.75, -0.62, 0]} geometry={slab(0.62, 0.3, 0.2, 0.08, 0.04)} material={box} />
      <mesh geometry={tube([[0, 0.58, 0.1], [0, 0.42, 0.1]], 0.03, 'fc0')} material={arrow} />
      <mesh geometry={tube([[-0.3, 0.12, 0.1], [-0.75, 0.12, 0.1], [-0.75, -0.42, 0.1]], 0.03, 'fc1')} material={arrow} />
      <mesh geometry={tube([[0.3, 0.12, 0.1], [0.75, 0.12, 0.1], [0.75, -0.42, 0.1]], 0.03, 'fc2')} material={arrow} />
    </Spin></group>
  )
}
const aiTex = () => canvasTex('aiChip', 256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3FA4D8'); gr.addColorStop(1, '#5CBDF5'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.font = '900 120px "Noto Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#9FF3FF'; g.shadowColor = '#7FE6FF'; g.shadowBlur = 18; g.fillText('AI', w / 2, h / 2 + 6)
})
export function AIChip(p) {
  return (
    <group {...p}><Spin amp={0.35}>
      <mesh rotation-x={0.25} geometry={slab(1.15, 1.15, 0.24, 0.16, 0.05)} material={toy('#6CC2F5', { roughness: 0.3 })} />
      <mesh rotation-x={0.25} position={[0, 0.06, 0.24]}><planeGeometry args={[0.9, 0.9]} /><meshBasicMaterial map={aiTex()} toneMapped={false} /></mesh>
      {[-0.36, -0.12, 0.12, 0.36].map(x => [-1, 1].map(sy => <mesh key={x + '' + sy} rotation-x={0.25} position={[x, sy * 0.68, 0.06]} material={toy('#A2D5F5', { roughness: 0.25, metalness: 0.4 })}><boxGeometry args={[0.1, 0.22, 0.12]} /></mesh>))}
      {[-0.36, -0.12, 0.12, 0.36].map(y => [-1, 1].map(sx => <mesh key={'s' + y + sx} rotation-x={0.25} position={[sx * 0.68, y, 0.06]} material={toy('#A2D5F5', { roughness: 0.25, metalness: 0.4 })}><boxGeometry args={[0.22, 0.1, 0.12]} /></mesh>))}
      {GLOW('#9FE3FF', 2.2, 0.35)}
    </Spin></group>
  )
}
const cardTex = () => canvasTex('studyCard', 256, 320, (g, w, h) => {
  g.fillStyle = 'rgba(220,240,255,.9)'; g.fillRect(0, 0, w, h)
  g.fillStyle = '#3F9FD0'; g.beginPath(); g.moveTo(128, 70); g.lineTo(196, 100); g.lineTo(128, 130); g.lineTo(60, 100); g.closePath(); g.fill(); g.fillRect(96, 110, 64, 30)
  g.fillStyle = '#236180'; g.font = '800 40px "Noto Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.save(); g.translate(128, 196); g.rotate(-0.08); g.fillText('Білгір', 0, 0); g.restore()
  g.fillStyle = '#6BBBE6'; [[70, 236, 120], [70, 262, 90]].forEach(([x, y, ww]) => { g.beginPath(); g.roundRect(x, y, ww, 12, 6); g.fill() })
})
export function StudyCard(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(0.8, 1.0, 0.06, 0.08, 0.02)}><meshPhysicalMaterial color="#DDF1FF" transparent opacity={0.7} roughness={0.1} clearcoat={1} /></mesh>
      <mesh position-z={0.085}><planeGeometry args={[0.72, 0.92]} /><meshBasicMaterial map={cardTex()} transparent toneMapped={false} /></mesh>
      <mesh position={[0, 0.56, 0.02]} geometry={slab(0.22, 0.14, 0.05, 0.03, 0.01)} material={toy('#A2D5F5')} />
    </group>
  )
}
export { Sparkle }
