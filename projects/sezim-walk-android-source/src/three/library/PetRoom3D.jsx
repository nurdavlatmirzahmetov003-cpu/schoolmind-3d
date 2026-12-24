// My Pet бөлмесі (макет 03-my-pet-01-room): ағаш еден, лаванда қабырға, доғал қуыс-сөре, үлкен терезе, төсек,
// үлпілдек кілем, монстера мен лаванда гүлдері — бәрі кодпен құрылған 3D.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, slab, starGeom, tube, glowTex, roundedRectShape } from './materials'
import { Cloud as CloudProp, Sparkle } from './Props'

export const canvasTex = (key, w, h, draw, repeat) => memo('rt|' + key, () => {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
})
export const woodTex = () => canvasTex('wood', 512, 512, (g, w, h) => {
  g.fillStyle = '#EEDFDB'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 8; i++) {
    const y = i * 64
    g.fillStyle = i % 2 ? '#F1E4E1' : '#F6ECEA'; g.fillRect(0, y, w, 62)
    g.fillStyle = 'rgba(190,160,160,.25)'; g.fillRect(0, y + 62, w, 2)
    const off = (i * 173) % w; g.fillRect(off, y, 2, 62)
    g.strokeStyle = 'rgba(200,170,170,.12)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, y + 10 + k * 9); g.bezierCurveTo(w * 0.3, y + 6 + k * 9, w * 0.6, y + 14 + k * 9, w, y + 9 + k * 9); g.stroke() }
  }
}, [3, 3])
export const skyTex = () => canvasTex('sky', 512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7FB8F2'); gr.addColorStop(0.55, '#B9DBFF'); gr.addColorStop(1, '#DDEFFF')
  g.fillStyle = gr; g.fillRect(0, 0, w, h)
  const cloud = (x, y, s) => { g.fillStyle = 'rgba(255,255,255,.92)'; [[0, 0, 1], [0.8, -0.3, 0.8], [1.6, 0, 0.9], [0.8, 0.25, 0.9]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(x + dx * 30 * s, y + dy * 30 * s, 30 * s * r, 0, Math.PI * 2); g.fill() }) }
  cloud(60, 110, 1.1); cloud(300, 70, 0.9); cloud(380, 220, 0.8); cloud(140, 260, 0.7)
  g.fillStyle = 'rgba(150,175,215,.55)'
  for (let i = 0; i < 14; i++) { const bw = 20 + (i * 37) % 30, bh = 40 + (i * 53) % 90; g.fillRect(i * 38, h * 0.78 - bh, bw, bh) }
  g.fillStyle = '#8FC47A'; for (let i = 0; i < 20; i++) { g.beginPath(); g.arc(i * 28, h * 0.82, 22 + (i % 3) * 8, 0, Math.PI * 2); g.fill() }
  g.fillStyle = '#A9D58F'; g.fillRect(0, h * 0.84, w, h * 0.16)
})
export const knitTex = () => canvasTex('knit', 256, 256, (g, w, h) => {
  g.fillStyle = '#78BCE6'; g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(x + 5, y + 8, 4, 7, -0.5, 0, Math.PI * 2); g.fill()
    g.fillStyle = 'rgba(40, 108, 150,.18)'; g.beginPath(); g.ellipse(x + 11, y + 8, 4, 7, 0.5, 0, Math.PI * 2); g.fill()
  }
}, [4, 3])
export const rugTex = () => canvasTex('rug', 512, 512, (g, w, h) => {
  g.fillStyle = '#8EC7EC'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 9000; i++) { const x = Math.random() * w, y = Math.random() * h; g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(60, 128, 170,.14)'; g.fillRect(x, y, 2, 3) }
})

function Room() {
  const wall = toy('#D6E9F6', { roughness: 0.9, clearcoat: 0, sheen: 0 })
  const wall2 = toy('#CCE3F3', { roughness: 0.9, clearcoat: 0, sheen: 0 })
  const frame = toy('#FFFFFF', { roughness: 0.4, clearcoat: 0.3 })
  const archGeo = useMemo(() => memo('arch', () => {
    const s = new THREE.Shape(); const w = 2.3, h = 3.2, r = 1.15
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-w / 2, 0)
    return new THREE.ShapeGeometry(s, 40)
  }), [])
  return (
    <group>
      {/* Еден */}
      <mesh rotation-x={-Math.PI / 2} position={[0.5, 0, 0]}><planeGeometry args={[14, 10]} /><meshStandardMaterial map={woodTex()} roughness={0.55} /></mesh>
      {/* Артқы қабырға (терезе ойығымен) */}
      <mesh position={[-2.7, 2.6, -2.6]} material={wall}><planeGeometry args={[6.4, 5.2]} /></mesh>
      <mesh position={[3.6, 4.7, -2.6]} material={wall}><planeGeometry args={[6, 1.0]} /></mesh>
      <mesh position={[3.6, 0.45, -2.6]} material={wall}><planeGeometry args={[6, 0.9]} /></mesh>
      {/* Сол қабырға */}
      <mesh position={[-5.0, 2.6, 1]} rotation-y={Math.PI / 2} material={wall2}><planeGeometry args={[8, 5.2]} /></mesh>
      {/* Доғал қуыс + жылы жарық */}
      <group position={[-2.7, 1.25, -2.58]}>
        <mesh material={toy('#EDF5FB', { roughness: 0.9, clearcoat: 0, emissive: '#FFE6D2', emissiveIntensity: 0.22 })} geometry={archGeo} />
        <sprite position={[0, 2.2, 0.2]} scale={[3.2, 2.2, 1]}><spriteMaterial map={glowTex()} color="#FFE2C2" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
        {/* Сөре + кітаптар + ілмелі гүл + жұлдыз шам */}
        <mesh position={[0, 1.55, 0.18]} geometry={slab(2.2, 0.12, 0.36, 0.04, 0.02)} material={toy('#E9F3FA', { roughness: 0.5 })} />
        {['#A2D5F5', '#7AC0E8', '#B8E4FF', '#68B4DE', '#94CEF0'].map((c, i) => <mesh key={i} position={[0.25 + i * 0.12, 1.85 + (i % 2) * 0.03, 0.2]} material={toy(c, { roughness: 0.5 })}><boxGeometry args={[0.1, 0.52 - (i % 3) * 0.06, 0.3]} /></mesh>)}
        <HangingPlant position={[-0.55, 1.62, 0.22]} />
        <mesh position={[0.92, 1.8, 0.26]} geometry={starGeom(0.1, 0.06)} scale={0.36} material={toy('#FFD45E', { emissive: '#FFC233', emissiveIntensity: 0.9 })} />
        <sprite position={[0.92, 1.8, 0.35]} scale={0.8}><spriteMaterial map={glowTex()} color="#FFD45E" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      </group>
      {/* Терезе */}
      <group position={[3.6, 2.6, -2.62]}>
        <mesh position-z={-0.05}><planeGeometry args={[6, 3.4]} /><meshBasicMaterial map={skyTex()} toneMapped={false} /></mesh>
        {[-3, -1, 1, 3].map(x => <mesh key={x} position={[x * 0.75 - 0.0, 0, 0.02]} material={frame}><boxGeometry args={[0.1, 3.4, 0.12]} /></mesh>)}
        <mesh position={[0, 0.3, 0.02]} material={frame}><boxGeometry args={[6, 0.08, 0.1]} /></mesh>
        <mesh position={[0, -1.72, 0.12]} material={frame}><boxGeometry args={[6.2, 0.12, 0.4]} /></mesh>
        <mesh position={[0, 1.72, 0.02]} material={frame}><boxGeometry args={[6.2, 0.12, 0.14]} /></mesh>
      </group>
      <Curtain position={[0.85, 2.7, -2.3]} />
      {/* Күн сәулесі еденде */}
      <mesh rotation-x={-Math.PI / 2} position={[1.8, 0.01, -0.4]}><planeGeometry args={[4.5, 3.2]} /><meshBasicMaterial color="#FFF4DD" transparent opacity={0.35} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  )
}

export function Curtain(p) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.1, 4.6, 30, 8); const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin(x * 14) * 0.06) }
    g.computeVertexNormals(); return g
  }, [])
  return <mesh {...p} geometry={geo}><meshPhysicalMaterial color="#CCE5F6" transparent opacity={0.6} roughness={0.8} side={THREE.DoubleSide} sheen={1} sheenColor="#ffffff" /></mesh>
}

export function HangingPlant(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.9) * 0.03 })
  const leaf = toy('#3A9A4E', { roughness: 0.45, clearcoat: 0.3, sheen: 0, envMapIntensity: 0.4 }), leaf2 = toy('#55B361', { roughness: 0.45, clearcoat: 0.3, sheen: 0, envMapIntensity: 0.4 })
  const vines = useMemo(() => [[-0.18, 0.8], [0, 1.05], [0.17, 0.7], [-0.05, 0.55]], [])
  return (
    <group {...p} ref={g}>
      <mesh position-y={0.12} material={toy('#F1F6FA', { roughness: 0.4 })}><cylinderGeometry args={[0.2, 0.15, 0.26, 24]} /></mesh>
      {Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return <mesh key={'t' + i} position={[Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.14 + 0.05]} rotation={[0.3 * Math.sin(a), a, 0.5]} scale={[0.09, 0.03, 0.12]} material={i % 2 ? leaf : leaf2}><sphereGeometry args={[1, 12, 8]} /></mesh> })}
      {vines.map(([x, len], v) => (
        <group key={v} position={[x, 0.05, 0.12]}>
          <mesh geometry={tube([[0, 0, 0], [x * 0.3, -len * 0.4, 0.05], [x * 0.5, -len, 0.08]], 0.008, 'vine' + v)} material={toy('#3E8F48')} />
          {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[x * (0.1 + i * 0.08), -len * (i + 1) / 6.5, 0.06 + (i % 2) * 0.02]} rotation-z={(i % 2 ? 1 : -1) * 0.6} scale={[0.07, 0.045, 0.025]} material={i % 2 ? leaf : leaf2}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
        </group>
      ))}
    </group>
  )
}

export function Bed(p) {
  const lav = toy('#9CD0F0', { roughness: 0.55, envMapIntensity: 0.5 }), white = toy('#F9FDFF', { roughness: 0.7, clearcoat: 0 })
  const blanket = useMemo(() => {
    const g = new THREE.BoxGeometry(2.3, 0.22, 2.0, 40, 4, 36); const pos = g.attributes.position, v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.y > 0) v.y += Math.sin(v.x * 9) * 0.015 + Math.sin(v.z * 7) * 0.02; if (Math.abs(v.z) > 0.95 && v.y < 0) v.y -= 0.18; pos.setXYZ(i, v.x, v.y, v.z) }
    g.computeVertexNormals(); return g
  }, [])
  return (
    <group {...p}>
      <mesh position-y={0.25} geometry={slab(2.5, 0.42, 2.7, 0.16, 0.08)} material={lav} />
      <mesh position={[0, 0.95, -1.32]} geometry={slab(2.55, 1.35, 0.26, 0.4, 0.1)} material={lav} />
      <mesh position-y={0.58} geometry={slab(2.3, 0.28, 2.5, 0.12, 0.06)} material={white} />
      <mesh position={[0, 0.78, 0.25]} geometry={blanket}><meshStandardMaterial map={knitTex()} roughness={0.85} /></mesh>
      {/* Жастықтар */}
      {[-0.62, 0.62].map(x => <mesh key={x} position={[x, 0.98, -0.95]} rotation-x={-0.35} geometry={slab(0.95, 0.6, 0.22, 0.2, 0.1)} material={toy('#A0D3F2', { roughness: 0.6, clearcoat: 0.1, sheen: 1, sheenColor: new THREE.Color('#ffffff') })} />)}
      <group position={[-0.2, 0.95, -0.55]} scale={0.42}>
        <CloudProp drift={0} tint="#E4F5FF" />
        <mesh position={[0, 0.1, 0.42]}><planeGeometry args={[0.6, 0.3]} /><meshBasicMaterial map={pillowFace()} transparent depthWrite={false} /></mesh>
      </group>
      <mesh position={[0.55, 1.0, -0.6]} rotation={[-0.3, -0.25, 0.25]} geometry={starGeom(0.18, 0.12)} scale={0.62} material={toy('#FFD66B', { roughness: 0.6, clearcoat: 0.1, sheen: 1, sheenColor: new THREE.Color('#FFF6D8') })} />
    </group>
  )
}
const pillowFace = () => canvasTex('pface', 128, 64, (g) => {
  g.strokeStyle = '#2A485C'; g.lineWidth = 4; g.lineCap = 'round'
  ;[44, 84].forEach(x => { g.beginPath(); g.arc(x, 26, 8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke() })
  g.beginPath(); g.arc(64, 34, 9, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke()
  g.fillStyle = 'rgba(255,150,190,.6)'; [30, 98].forEach(x => { g.beginPath(); g.ellipse(x, 40, 8, 5, 0, 0, Math.PI * 2); g.fill() })
})

export function Nightstand(p) {
  const lamp = useRef()
  useFrame(({ clock }) => { if (lamp.current) lamp.current.material.opacity = 0.55 + Math.sin(clock.elapsedTime * 1.3) * 0.06 })
  return (
    <group {...p}>
      <mesh position-y={0.42} material={toy('#CCE6F7', { roughness: 0.4 })}><cylinderGeometry args={[0.5, 0.5, 0.84, 40]} /></mesh>
      <mesh position-y={0.86} material={toy('#DCEEFA', { roughness: 0.4 })}><cylinderGeometry args={[0.52, 0.52, 0.06, 40]} /></mesh>
      <mesh position-y={0.98} material={toy('#E8C28A', { roughness: 0.3, metalness: 0.4 })}><cylinderGeometry args={[0.12, 0.16, 0.2, 20]} /></mesh>
      <mesh position-y={1.32} material={toy('#FFF4D6', { emissive: '#FFE2A0', emissiveIntensity: 1.1, roughness: 0.3 })}><sphereGeometry args={[0.34, 32, 24]} /></mesh>
      <sprite ref={lamp} position-y={1.32} scale={2.2}><spriteMaterial map={glowTex()} color="#FFE4A8" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <pointLight position={[0, 1.35, 0.3]} intensity={3} distance={4} color="#FFD9A0" />
    </group>
  )
}

export function Rug(p) {
  return (
    <group {...p}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} scale={[1, 0.62, 1]}><circleGeometry args={[2.4, 64]} /><meshStandardMaterial map={rugTex()} roughness={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.04} scale={[1, 0.62, 1]}><torusGeometry args={[2.38, 0.07, 10, 80]} /><meshStandardMaterial color="#B0DBF6" roughness={1} /></mesh>
    </group>
  )
}

export function Monstera(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.7) * 0.02 })
  const leafGeo = useMemo(() => memo('monstera', () => {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.45, 0.1, 0.6, 0.55, 0, 1.0); s.bezierCurveTo(-0.6, 0.55, -0.45, 0.1, 0, 0)
    const gg = new THREE.ShapeGeometry(s, 24); return gg
  }), [])
  const leaf = toy('#2C8A45', { roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.4, sheen: 0 }), leaf2 = toy('#3FA055', { roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.4, sheen: 0 })
  const leaves = [[-0.5, 1.9, 0.2, 0.7, 1.05], [0.45, 2.15, -0.2, -0.6, 1.1], [0.05, 2.5, 0.1, 0.1, 1.2], [-0.3, 2.3, -0.3, 0.4, 0.9], [0.6, 1.75, 0.3, -0.9, 0.85]]
  return (
    <group {...p}>
      <mesh position-y={0.55} material={toy('#F1F6FA', { roughness: 0.35 })}><cylinderGeometry args={[0.46, 0.36, 1.1, 40]} /></mesh>
      <group ref={g} position-y={1.1}>
        {leaves.map(([x, y, z, rz, sc], i) => (
          <group key={i}>
            <mesh geometry={tube([[0, 0, 0], [x * 0.3, (y - 1.1) * 0.5, z * 0.3], [x, y - 1.1, z]], 0.018, 'mstem' + i)} material={toy('#3E8F48')} />
            <mesh position={[x, y - 1.1, z]} rotation={[-0.3, z, rz]} scale={sc} geometry={leafGeo} material={i % 2 ? leaf : leaf2} />
          </group>
        ))}
      </group>
    </group>
  )
}

export function Lavender(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((c, i) => { c.rotation.z = Math.sin(clock.elapsedTime * 1.2 + i) * 0.04 }) })
  const sprigs = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ a: (i / 11) * Math.PI * 2, r: 0.05 + (i % 3) * 0.06, h: 0.7 + (i % 4) * 0.12, tilt: 0.15 + (i % 3) * 0.08 })), [])
  return (
    <group {...p}>
      <mesh position-y={0.32} scale={[1, 0.95, 1]} material={toy('#EEF3F7', { roughness: 0.4 })}><sphereGeometry args={[0.4, 32, 24, 0, Math.PI * 2, 0.35, Math.PI * 0.65]} /></mesh>
      <group ref={g} position-y={0.55}>
        {sprigs.map((s, i) => (
          <group key={i} rotation={[Math.sin(s.a) * s.tilt, 0, Math.cos(s.a) * s.tilt]}>
            <mesh position-y={s.h / 2} material={toy('#6FA86A')}><cylinderGeometry args={[0.008, 0.01, s.h, 6]} /></mesh>
            {Array.from({ length: 7 }, (_, k) => <mesh key={k} position={[0, s.h - k * 0.045, 0]} material={toy(k % 2 ? '#7BBFEA' : '#94CCF2', { roughness: 0.6 })}><sphereGeometry args={[0.03 - k * 0.002, 8, 6]} /></mesh>)}
          </group>
        ))}
      </group>
    </group>
  )
}

export default function PetRoom3D({ face = 'happy', pose = 'wave', talking, jumpKey, onPoke, shell }) {
  return (
    <>
      <directionalLight position={[6, 6, -3]} intensity={1.1} color="#FFF1DA" />
      <Room />
      <Bed position={[-2.75, 0, -1.25]} />
      <Nightstand position={[-4.35, 0, 0.1]} />
      <Rug position={[0.25, 0, 0.4]} />
      <Monstera position={[3.6, 0, -1.45]} scale={1.05} />
      <Lavender position={[3.55, 0, 0.75]} scale={1.15} />
      <Robot pose={pose} face={face} talking={talking} jumpKey={jumpKey} onPoke={onPoke} shell={shell} position={[0.3, 0.05, 0.35]} scale={1.25} />
      <Sparkle position={[1.6, 3.0, 0.3]} scale={0.1} phase={1} />
    </>
  )
}
