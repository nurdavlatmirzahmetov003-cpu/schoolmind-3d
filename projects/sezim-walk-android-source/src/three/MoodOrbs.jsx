// Көңіл күйді бір басумен белгілеу: макеттегі 8 қырлы 3D эмоция-кристалл (бет-бейнесімен)
import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Html } from '@react-three/drei'
import * as THREE from 'three'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { glowTexture } from './kit'
import { drawGemFace } from '../lib/gemFaces'

// Қырлы кристалл геометриясы (бір рет жасалады)
let gemGeo
function getGemGeo() {
  if (gemGeo) return gemGeo
  const g = new THREE.DodecahedronGeometry(0.5, 0)
  g.scale(1, 1.06, 0.78)
  g.computeVertexNormals()
  gemGeo = g
  return g
}
const faceTex = new Map()
function faceTexture(k) {
  if (faceTex.has(k)) return faceTex.get(k)
  const c = document.createElement('canvas'); c.width = c.height = 256
  drawGemFace(c.getContext('2d'), k, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  faceTex.set(k, t)
  return t
}

function Gem({ k, pos, selected, onPick, index }) {
  const g = useRef(), body = useRef(), burst = useRef()
  const [hover, setHover] = useState(false)
  const st = useRef({ pop: 0 })
  const e = EMOTIONS[k]
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: e.color, flatShading: true, roughness: 0.14, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.04,
    iridescence: 0.45, iridescenceIOR: 1.4, sheen: 0.6, sheenColor: new THREE.Color(e.light), emissive: e.color, emissiveIntensity: 0.12,
  }), [e.color, e.light])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, s = st.current
    s.pop = Math.max(0, s.pop - dt * 2.2)
    const lift = (hover ? 0.16 : 0) + (selected ? 0.1 : 0) + Math.sin(t * 1.5 + index * 0.9) * 0.05 + Math.sin(s.pop * Math.PI) * 0.32
    g.current.position.y = THREE.MathUtils.lerp(g.current.position.y, pos[1] + lift, 0.2)
    const sc = (selected ? 1.12 : hover ? 1.06 : 1) * (1 + Math.sin(s.pop * Math.PI * 2) * 0.1 * s.pop)
    g.current.scale.setScalar(THREE.MathUtils.lerp(g.current.scale.x, sc, 0.25))
    body.current.rotation.y = Math.sin(t * 0.7 + index) * 0.22 + s.pop * 6.28
    body.current.rotation.z = Math.sin(t * 0.9 + index * 2) * 0.05
    mat.emissiveIntensity = selected ? 0.3 + Math.sin(t * 4) * 0.08 : hover ? 0.22 : 0.12
    if (burst.current) { burst.current.visible = s.pop > 0.02; burst.current.scale.setScalar(0.6 + (1 - s.pop) * 1.9); burst.current.material.opacity = s.pop * 0.8 }
  })
  return (
    <group ref={g} position={pos}>
      <group ref={body}
        onPointerOver={(ev) => { ev.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
        onClick={(ev) => { ev.stopPropagation(); st.current.pop = 1; onPick(k) }}>
        <mesh geometry={getGemGeo()} material={mat} />
        <mesh position={[0, -0.02, 0.4]}><planeGeometry args={[0.62, 0.62]} /><meshBasicMaterial map={faceTexture(k)} transparent depthWrite={false} toneMapped={false} /></mesh>
      </group>
      <sprite ref={burst} visible={false}><spriteMaterial map={glowTexture()} color={e.color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <Html center position-y={-0.74} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap text-[12.5px] font-semibold" style={{ color: selected ? e.dark : 'var(--ink)' }}>{e.kk}</div></Html>
    </group>
  )
}

function Layout({ value, onPick }) {
  const { size, camera } = useThree()
  const cols = size.width < 480 ? 4 : 8
  const rows = Math.ceil(EMO_KEYS.length / cols)
  const gapX = cols === 8 ? 1.32 : 1.2, gapY = 1.6
  const positions = EMO_KEYS.map((_, i) => { const c = i % cols, r = Math.floor(i / cols); return [(c - (cols - 1) / 2) * gapX, ((rows - 1) / 2 - r) * gapY + 0.15, 0] })
  const w = cols * gapX + 0.3, h = rows * gapY + 0.35
  // Ортографиялық камера — шеттерінде созылмайды
  camera.zoom = Math.min(size.width / w, size.height / h)
  camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix()
  return EMO_KEYS.map((k, i) => <Gem key={k} k={k} index={i} pos={positions[i]} selected={value === k} onPick={onPick} />)
}

export default function MoodOrbs({ value, onPick, className = '' }) {
  return (
    <div className={`relative w-full h-[220px] sm:h-[140px] ${className}`}>
      <Canvas orthographic dpr={[1, 2]} camera={{ zoom: 60, position: [0, 0, 10], near: 0.1, far: 50 }} gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.outputColorSpace = THREE.SRGBColorSpace }}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[2, 4, 5]} intensity={1.6} />
        <directionalLight position={[-3, -1, 2]} intensity={0.6} color="#c9e6ff" />
        <Environment resolution={64} frames={1}>
          <Lightformer form="rect" intensity={3} position={[-2, 3, 5]} scale={[6, 2, 1]} />
          <Lightformer form="circle" intensity={1.6} position={[3, -1, 3]} scale={2} />
          <Lightformer form="rect" intensity={1} color="#ffd6ec" position={[0, -3, 3]} scale={[6, 1, 1]} />
        </Environment>
        <Layout value={value} onPick={onPick} />
      </Canvas>
      <div className="sr-only">{EMO_KEYS.map(k => <button key={k} onClick={() => onPick(k)} aria-pressed={value === k}>{EMOTIONS[k].kk}</button>)}</div>
    </div>
  )
}
