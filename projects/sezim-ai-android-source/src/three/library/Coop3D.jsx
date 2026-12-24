// 28-блок: Бірге ойындар лоббиі (макет 04-together-05-coop-lobby).
// Геймпад ұстаған 3D балалар (қыз + ұл), ортада Lumi робот пен ойын көпіршігі, бұлттар; ойын карточкаларының 3D белгішелері.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, slab, heartGeom, tube, glowTex } from './materials'
import { Gamepad, EmotionGem, Sparkle } from './Props'

const skinM = (c) => toy(c, { roughness: 0.55, clearcoat: 0.15, sheen: 0.3, sheenColor: new THREE.Color('#FFE8DD'), envMapIntensity: 0.45 })
const hairM = (c) => toy(c, { roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.6 })
const cloth = (c) => toy(c, { roughness: 0.75, clearcoat: 0.05, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#FFFFFF'), envMapIntensity: 0.45 })

const hoodie = () => memo('hoodieBody', () => {
  const pts = [[0, -0.75], [0.58, -0.74], [0.66, -0.55], [0.66, -0.2], [0.6, 0.05], [0.5, 0.2], [0.32, 0.3], [0.16, 0.34], [0, 0.35]].map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(40), 64); g.computeVertexNormals(); return g
})

// Мультфильм стиліндегі бала: girl → құйрық шаш + күлгін худи, әйтпесе — қырпыз шаш + көк худи
export function Kid({ girl = true, skin = '#FFD9C6', hair = girl ? '#4A2A1C' : '#2B1A14', top = girl ? '#A0D4F5' : '#4F7FF0', pad: hasPad = true, mood = 'happy', bag = null, reach = false, ...p }) {
  const sad = mood === 'sad'
  const head = useRef(), arms = useRef(), pad = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + (girl ? 0 : 1.7)
    if (head.current) { head.current.rotation.z = Math.sin(t * 1.1) * 0.06 + (girl ? 0.08 : -0.08); head.current.rotation.x = Math.sin(t * 0.9) * 0.04 + (sad ? 0.32 : -0.05); head.current.position.y = 1.02 + Math.sin(t * 2.2) * 0.012 }
    if (pad.current) { pad.current.rotation.z = Math.sin(t * 6) * 0.04; pad.current.position.y = 0.05 + Math.abs(Math.sin(t * 6)) * 0.015 }
  })
  const sk = skinM(skin), hr = hairM(hair)
  return (
    <group {...p}>
      {/* Худи */}
      <mesh geometry={hoodie()} material={cloth(top)} />
      <mesh position={[0, 0.3, -0.18]} rotation-x={0.35} scale={[1, 0.75, 0.9]} material={cloth(top)}><torusGeometry args={[0.32, 0.13, 14, 40]} /></mesh>
      {[-1, 1].map(sx => <group key={sx}><mesh position={[sx * 0.1, 0.12, 0.43]} rotation-x={0.12} material={toy('#FFFFFF', { roughness: 0.5 })}><cylinderGeometry args={[0.014, 0.014, 0.32, 8]} /></mesh><mesh position={[sx * 0.1, -0.05, 0.45]} material={toy('#FFFFFF')}><sphereGeometry args={[0.025, 10, 8]} /></mesh></group>)}
      <mesh position-y={0.36} material={sk}><cylinderGeometry args={[0.12, 0.14, 0.14, 20]} /></mesh>
      {/* Қолдар мен геймпад */}
      <group ref={arms}>
        {[-1, 1].map(sx => (
          <group key={sx} position={[sx * 0.55, 0.1, 0.05]} rotation={reach ? [-1.5, 0, sx * 0.12] : [-1.1, 0, sx * 0.35]}>
            <mesh position-y={-0.2} material={cloth(top)}><capsuleGeometry args={[0.13, 0.32, 8, 16]} /></mesh>
            <group position-y={-0.42} rotation={reach ? [-0.12, 0, -sx * 0.25] : [-0.4, 0, -sx * 0.9]}>
              <mesh position-y={-0.14} material={cloth(top)}><capsuleGeometry args={[0.12, 0.2, 8, 16]} /></mesh>
              <mesh position-y={-0.3} material={sk}><sphereGeometry args={[0.11, 20, 16]} /></mesh>
            </group>
          </group>
        ))}
        {hasPad && <group ref={pad} position={[0, 0.05, 0.72]} rotation-x={-1.05}><Gamepad scale={0.36} color="#E6F6FF" /></group>}
        {bag && <group position={[0, 0.0, -0.62]}><mesh geometry={slab(0.9, 1.0, 0.4, 0.2, 0.08)} material={cloth(bag)} /><mesh position={[0, -0.15, 0.22]} geometry={slab(0.6, 0.35, 0.12, 0.1, 0.04)} material={cloth(bag)} /></group>}
      </group>
      {/* Бас */}
      <group ref={head} position-y={1.02}>
        <mesh scale={[1, 0.98, 0.94]} material={sk}><sphereGeometry args={[0.52, 48, 36]} /></mesh>
        {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.5, -0.02, -0.02]} scale={[0.5, 0.75, 0.6]} material={sk}><sphereGeometry args={[0.13, 16, 12]} /></mesh>)}
        {/* Көздер */}
        {[-1, 1].map(sx => (
          <group key={'e' + sx} position={[sx * 0.18, 0.0, 0.43]} rotation-y={sx * 0.28}>
            <mesh scale={[0.095, 0.125, 0.06]} material={toy('#3A2216', { roughness: 0.1, clearcoat: 1 })}><sphereGeometry args={[1, 24, 18]} /></mesh>
            <mesh position={[0, -0.02, 0.025]} scale={[0.06, 0.08, 0.04]} material={toy('#7A4A2C', { roughness: 0.1, clearcoat: 1 })}><sphereGeometry args={[1, 18, 14]} /></mesh>
            <mesh position={[0.03, 0.045, 0.055]} material={neon('#FFFFFF', 1.2)}><sphereGeometry args={[0.028, 10, 8]} /></mesh>
            <mesh position={[-0.025, -0.04, 0.05]} material={neon('#FFFFFF', 1)}><sphereGeometry args={[0.013, 8, 6]} /></mesh>
            {girl && [-0.06, 0, 0.06].map(x => <mesh key={x} position={[x, 0.12, 0.02]} rotation-z={-x * 4} material={toy('#2A1A12')}><capsuleGeometry args={[0.008, 0.035, 3, 6]} /></mesh>)}
            <mesh position={[0, 0.2, 0.02]} rotation-z={sx * -0.15} material={hr}><capsuleGeometry args={[0.014, 0.1, 4, 8]} /></mesh>
          </group>
        ))}
        {[-1, 1].map(sx => <mesh key={'c' + sx} position={[sx * 0.3, -0.12, 0.4]} rotation-y={sx * 0.6}><circleGeometry args={[0.07, 20]} /><meshBasicMaterial color="#FF8FA3" transparent opacity={0.4} depthWrite={false} /></mesh>)}
        <mesh position={[0, -0.07, 0.5]} material={sk}><sphereGeometry args={[0.03, 12, 10]} /></mesh>
        {sad && <mesh position={[0, -0.2, 0.47]} rotation={[-0.2, 0, 0]}><torusGeometry args={[0.06, 0.014, 6, 16, Math.PI]} /><meshStandardMaterial color="#8A2235" /></mesh>}
        {/* Ашық күлкі */}
        {!sad && <group position={[0, -0.17, 0.465]} rotation-x={-0.2}>
          <mesh rotation-z={Math.PI} scale={[1, 0.85, 1]}><circleGeometry args={[0.085, 28, 0, Math.PI]} /><meshStandardMaterial color="#8A2235" roughness={0.6} /></mesh>
          <mesh position={[0, -0.05, 0.002]} scale={[1, 0.5, 1]}><circleGeometry args={[0.045, 20]} /><meshStandardMaterial color="#FF7F96" roughness={0.6} /></mesh>
          <mesh position={[0, -0.008, 0.003]} scale={[1, 0.25, 1]}><circleGeometry args={[0.06, 20, 0, Math.PI]} /><meshStandardMaterial color="#FFFFFF" roughness={0.3} /></mesh>
        </group>}
        {/* Шаш */}
        <mesh position={[0, 0.03, -0.02]} scale={[1.06, 1.05, 1.03]} material={hr}><sphereGeometry args={[0.53, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.34]} /></mesh>
        <mesh position={[0, -0.03, -0.04]} scale={[1.05, 1.05, 1.02]} material={hr}><sphereGeometry args={[0.53, 40, 20, Math.PI * 0.82, Math.PI * 1.36, Math.PI * 0.3, Math.PI * (girl ? 0.48 : 0.36)]} /></mesh>
        {girl ? (
          <>
            {[[-0.22, 0.27, 0.44, 0.9], [-0.02, 0.31, 0.47, 0.2], [0.2, 0.28, 0.44, -0.7], [-0.42, 0.08, 0.3, 0.2], [0.42, 0.08, 0.3, -0.2]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} rotation={[0.5, 0, r]} scale={[0.17, 0.1, 0.06]} material={hr}><sphereGeometry args={[1, 18, 14]} /></mesh>)}
            <group position={[-0.32, 0.22, -0.32]}>
              <mesh material={toy('#8CD1FF', { roughness: 0.4 })}><torusGeometry args={[0.06, 0.025, 8, 18]} /></mesh>
              <mesh geometry={tube([[0, 0, 0], [-0.22, -0.15, -0.12], [-0.3, -0.5, -0.05], [-0.18, -0.85, 0.05]], 0.1, 'ponytail')} material={hr} />
              {[[-0.22, -0.15, -0.12, 0.13], [-0.3, -0.5, -0.05, 0.12], [-0.18, -0.82, 0.05, 0.08]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} material={hr}><sphereGeometry args={[r, 16, 12]} /></mesh>)}
            </group>
          </>
        ) : (
          <>
            {Array.from({ length: 11 }, (_, i) => { const a = -1.2 + (i / 10) * 2.4; return <mesh key={i} position={[Math.sin(a) * 0.36, 0.46 + Math.cos(a) * 0.05, Math.cos(a) * 0.12 - 0.05]} rotation={[0.35, 0, -a * 0.7]} scale={[0.11, 0.17, 0.1]} material={hr}><coneGeometry args={[1, 1, 10]} /></mesh> })}
            {[[-0.18, 0.31, 0.4, 0.5], [0.02, 0.34, 0.43, -0.1], [0.2, 0.31, 0.4, -0.6]].map(([x, y, z, r], i) => <mesh key={'f' + i} position={[x, y, z]} rotation={[1.2, 0, r]} scale={[0.1, 0.15, 0.06]} material={hr}><coneGeometry args={[1, 1, 10]} /></mesh>)}
          </>
        )}
      </group>
    </group>
  )
}

const cloudPuff = (seed, n = 7) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * 1.2 * (1 + (seed % 3) * 0.1), Math.sin(a) * 0.18, (i % 2) * 0.2, 0.36 + ((i * 7 + seed) % 4) * 0.07] })
function CloudBank(p) {
  const m = toy('#FFFFFF', { roughness: 0.9, clearcoat: 0, sheen: 0.6, sheenColor: new THREE.Color('#E2F4FF'), envMapIntensity: 0.4 })
  return <group {...p}>{[-4.2, -2.1, 0, 2.1, 4.2].map((x, k) => <group key={x} position={[x, (k % 2) * 0.12, 0]}>{cloudPuff(k).map(([px, py, pz, r], i) => <mesh key={i} position={[px, py, pz]} material={m}><sphereGeometry args={[r, 20, 16]} /></mesh>)}</group>)}</group>
}
const bubbleGeo = () => memo('gbubble', () => {
  const s = new THREE.Shape(), w = 1.15, h = 0.8, r = 0.36
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(-0.1, -h / 2); s.lineTo(0, -h / 2 - 0.2); s.lineTo(0.1, -h / 2)
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 6, curveSegments: 24 }); g.center(); return g
})
function GameBubble(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.position.y = Math.sin(clock.elapsedTime * 1.5) * 0.05 })
  return (
    <group {...p}><group ref={g}>
      <mesh geometry={bubbleGeo()}><meshPhysicalMaterial color="#DCF2FF" roughness={0.1} clearcoat={1} transparent opacity={0.85} emissive="#A6DEFF" emissiveIntensity={0.25} /></mesh>
      <group position-z={0.16} rotation-x={0.25}><Gamepad scale={0.34} color="#6CC2F5" /></group>
      <sprite scale={2.2}><spriteMaterial map={glowTex()} color="#B8E4FF" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group></group>
  )
}

export function LobbyScene({ jumpKey = 0, onPoke }) {
  return (
    <>
      <Kid girl position={[-2.3, -1.3, 0]} rotation-y={0.38} scale={1.42} />
      <Kid girl={false} position={[2.15, -1.3, 0]} rotation-y={-0.38} scale={1.42} />
      <group position={[-0.12, -1.7, 0.3]} scale={0.95}><Robot pose="cheer" face="joy" shadow={false} jumpKey={jumpKey} onPoke={onPoke} /></group>
      <GameBubble position={[-0.1, 0.98, -0.3]} scale={0.72} />
      <CloudBank position={[0, -2.25, 1.1]} />
    </>
  )
}

// ---------- Ойын карточкаларының белгішелері ----------
const cardTex = (kind) => memo('mcard|' + kind, () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 256, 320)
  if (kind === 'joy') { gr.addColorStop(0, '#A8E6FF'); gr.addColorStop(1, '#5CC4F5') } else if (kind === 'sad') { gr.addColorStop(0, '#FFC4E2'); gr.addColorStop(1, '#F58CC4') } else { gr.addColorStop(0, '#D0EDFF'); gr.addColorStop(1, '#A6D7F5') }
  g.fillStyle = gr; g.fillRect(0, 0, 256, 320)
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 10; g.strokeRect(10, 10, 236, 300)
  g.strokeStyle = kind === 'back' ? 'rgba(255,255,255,.75)' : '#2A485C'; g.lineWidth = 9; g.lineCap = 'round'
  if (kind === 'back') { g.beginPath(); g.moveTo(128, 200); g.bezierCurveTo(60, 150, 70, 100, 105, 100); g.bezierCurveTo(118, 100, 128, 110, 128, 122); g.bezierCurveTo(128, 110, 138, 100, 151, 100); g.bezierCurveTo(186, 100, 196, 150, 128, 200); g.stroke() }
  else {
    ;[92, 164].forEach(x => { g.beginPath(); if (kind === 'joy') g.arc(x, 150, 16, Math.PI * 1.1, Math.PI * 1.9); else g.arc(x, 140, 16, Math.PI * 0.15, Math.PI * 0.85); g.stroke() })
    g.beginPath(); if (kind === 'joy') g.arc(128, 175, 30, Math.PI * 0.15, Math.PI * 0.85); else g.arc(128, 215, 26, Math.PI * 1.2, Math.PI * 1.8); g.stroke()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
})
function Card({ kind, ...p }) {
  return (
    <group {...p}>
      <mesh geometry={slab(0.8, 1.0, 0.06, 0.08, 0.025)} material={toy('#FFFFFF', { roughness: 0.3 })} />
      <mesh position-z={0.092}><planeGeometry args={[0.74, 0.94]} /><meshStandardMaterial map={cardTex(kind)} roughness={0.35} /></mesh>
    </group>
  )
}
export function MemoryCards(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.7) * 0.18 })
  return (
    <group {...p} ref={g}>
      <Card kind="back" position={[0.75, 0.25, -0.5]} rotation={[0, -0.3, -0.18]} />
      <Card kind="back" position={[0.2, 0.32, -0.35]} rotation={[0, -0.1, 0.05]} />
      <Card kind="joy" position={[-0.55, -0.05, 0.1]} rotation={[0, 0.25, 0.12]} />
      <Card kind="sad" position={[0.18, -0.15, 0.35]} rotation={[0, -0.15, -0.08]} />
      <Sparkle position={[-0.95, 0.65, 0.3]} scale={0.1} color="#A6DEFF" />
    </group>
  )
}
const pieceGeo = (tabs) => memo('piece|' + tabs, () => {
  // tabs: [top,right,bottom,left] → 1 шығыңқы, -1 ойық, 0 тегіс
  const s = new THREE.Shape(), w = 1, k = 0.18, n = 0.22
  const edge = (x0, y0, x1, y1, t) => {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, nx = -dy, ny = dx
    if (!t) { s.lineTo(x1, y1); return }
    s.lineTo(mx - dx * k, my - dy * k)
    s.bezierCurveTo(mx - dx * k + nx * n * t, my - dy * k + ny * n * t, mx + dx * k + nx * n * t, my + dy * k + ny * n * t, mx + dx * k, my + dy * k)
    s.lineTo(x1, y1)
  }
  s.moveTo(-w / 2, -w / 2)
  edge(-w / 2, -w / 2, w / 2, -w / 2, -tabs[2]); edge(w / 2, -w / 2, w / 2, w / 2, -tabs[1]); edge(w / 2, w / 2, -w / 2, w / 2, -tabs[0]); edge(-w / 2, w / 2, -w / 2, -w / 2, -tabs[3])
  return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 5, curveSegments: 16 })
})
export function Puzzle(p) {
  const g = useRef(), h = useRef()
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (g.current) g.current.rotation.z = Math.sin(t * 0.7) * 0.06; if (h.current) h.current.scale.setScalar(0.3 + Math.max(0, Math.sin(t * 2.4)) ** 6 * 0.04) })
  return (
    <group {...p}>
      <group ref={g} rotation={[-0.75, 0, 0.35]}>
        <mesh position={[-0.52, 0.52, 0]} geometry={pieceGeo('0,1,-1,0')} material={toy('#3DB8EE', { roughness: 0.35 })} />
        <mesh position={[0.52, 0.52, 0.04]} geometry={pieceGeo('0,0,1,1')} material={toy('#FFC233', { roughness: 0.35 })} />
        <mesh position={[-0.52, -0.52, 0.02]} geometry={pieceGeo('1,-1,0,0')} material={toy('#7EC8F7', { roughness: 0.35 })} />
        <mesh position={[0.52, -0.52, 0]} geometry={pieceGeo('-1,0,0,1')} material={toy('#66BBF0', { roughness: 0.35 })} />
        <group ref={h} position={[0, 0, 0.4]}><mesh geometry={heartGeom(0.6, 0.2)} material={neon('#FFFFFF', 1.3)} /></group>
      </group>
    </group>
  )
}
export function Sprout(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 1.3) * 0.05 })
  const leaf = useMemo(() => memo('sproutLeaf', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.35, 0.05, 0.6, 0.35, 0.7, 0.55); s.bezierCurveTo(0.4, 0.6, 0.1, 0.4, 0, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }) }), [])
  return (
    <group {...p}>
      <mesh position-y={-0.15} scale={[1, 0.35, 1]}><sphereGeometry args={[0.85, 8, 6]} /><meshPhysicalMaterial color="#CCECFF" roughness={0.1} clearcoat={1} transparent opacity={0.75} iridescence={0.6} flatShading /></mesh>
      <mesh position-y={0.1} scale={[1, 0.3, 1]} material={toy('#6B4A33', { roughness: 0.9 })}><sphereGeometry args={[0.7, 24, 12]} /></mesh>
      <group ref={g} position-y={0.15}>
        <mesh position-y={0.4} material={toy('#4FB54A')}><cylinderGeometry args={[0.035, 0.05, 0.8, 10]} /></mesh>
        <mesh position={[0.02, 0.75, 0]} rotation-y={0.3} geometry={leaf} scale={1.05} material={toy('#5CC94F', { roughness: 0.4 })} />
        <mesh position={[-0.02, 0.7, 0]} rotation={[0, Math.PI - 0.3, 0]} geometry={leaf} scale={0.95} material={toy('#6FD65C', { roughness: 0.4 })} />
      </group>
      <EmotionGem emotion="joy" spin={false} glow={false} position={[-0.95, 0.35, 0.2]} scale={0.32} />
      <EmotionGem emotion="calm" spin={false} glow={false} position={[0.95, 0.5, -0.1]} scale={0.3} />
      <EmotionGem emotion="surprise" spin={false} glow={false} position={[1.0, -0.15, 0.35]} scale={0.26} />
      <Sparkle position={[0.3, 1.3, 0.2]} scale={0.08} color="#FFE08A" />
    </group>
  )
}
