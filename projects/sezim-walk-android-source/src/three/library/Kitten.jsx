// «Milo» — лаванда мысық (My Pet карточкасы, көмекшілер). Жұмсақ үлпілдек материал, ^^ көз, жалбыз қарғыбау + жүрек.
import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { memo, toy, heartGeom, tube, shadowTex } from './materials'

const fur = (color) => memo('fur|' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color('#FFFFFF'), clearcoat: 0.08, envMapIntensity: 0.4 }))
const ink = () => memo('kinK', () => new THREE.MeshStandardMaterial({ color: '#254860', roughness: 0.5 }))

export default function Kitten({ color = '#BBE5FF', belly = '#E6F5FF', ear = '#89D2FF', earIn = '#F3B6E6', collar = '#5FE6C2', shadow = true, onPoke, ...p }) {
  const head = useRef(), tail = useRef(), body = useRef(), root = useRef()
  const st = useRef({ hop: 0, blink: 0, next: 2 })
  const [love, setLove] = useState(false)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, s = st.current
    s.hop = Math.max(0, s.hop - dt * 2.4)
    if (root.current) root.current.position.y = Math.sin(s.hop * Math.PI) * 0.3
    if (head.current) { head.current.rotation.z = 0.12 + Math.sin(t * 1.3) * 0.05; head.current.rotation.y = Math.sin(t * 0.7) * 0.12 }
    if (tail.current) tail.current.rotation.z = Math.sin(t * 2.2) * 0.22
    if (body.current) body.current.scale.set(1 + Math.sin(t * 2) * 0.01, 1 - Math.sin(t * 2) * 0.012, 1)
  })
  const poke = (e) => { e.stopPropagation(); st.current.hop = 1; setLove(true); clearTimeout(st.current.to); st.current.to = setTimeout(() => setLove(false), 1200); onPoke?.() }
  const F = fur(color), B = fur(belly)
  return (
    <group {...p}>
      {shadow && <mesh rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[1.8, 1.3]} /><meshBasicMaterial map={shadowTex()} transparent depthWrite={false} /></mesh>}
      <group ref={root} onClick={poke} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
        {/* Құйрық */}
        <group ref={tail} position={[-0.42, 0.22, -0.2]}>
          <mesh geometry={tube([[0, 0, 0], [-0.25, 0.08, 0.05], [-0.36, 0.32, 0.1], [-0.28, 0.55, 0.12]], 0.13, 'ktail')} material={F} />
          <mesh position={[-0.28, 0.55, 0.12]} material={F}><sphereGeometry args={[0.13, 20, 16]} /></mesh>
        </group>
        {/* Дене (отырған) */}
        <group ref={body}>
          <mesh position-y={0.36} scale={[0.5, 0.42, 0.44]} material={F}><sphereGeometry args={[1, 40, 30]} /></mesh>
          <mesh position={[0, 0.34, 0.2]} scale={[0.3, 0.3, 0.26]} material={B}><sphereGeometry args={[1, 32, 24]} /></mesh>
          {/* Артқы аяқтар */}
          {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.33, 0.14, 0.08]} scale={[0.2, 0.15, 0.27]} material={F}><sphereGeometry args={[1, 24, 18]} /></mesh>)}
          {/* Алдыңғы табандар */}
          {[-1, 1].map(sx => <group key={'f' + sx} position={[sx * 0.15, 0.08, 0.36]}>
            <mesh scale={[0.12, 0.1, 0.14]} material={B}><sphereGeometry args={[1, 24, 18]} /></mesh>
            {[-1, 0, 1].map(i => <mesh key={i} position={[i * 0.045, 0.02, 0.12]} rotation-x={Math.PI / 2} material={ink()}><cylinderGeometry args={[0.006, 0.006, 0.03, 6]} /></mesh>)}
          </group>)}
          {/* Қарғыбау + жүрек */}
          <mesh position-y={0.66} rotation-x={Math.PI / 2 - 0.1} scale={[1, 0.9, 1]} material={toy(collar, { roughness: 0.3 })}><torusGeometry args={[0.32, 0.05, 14, 48]} /></mesh>
          <group position={[0, 0.58, 0.36]} rotation-x={-0.2}>
            <mesh geometry={heartGeom(0.04, 0.035)} scale={0.24} material={toy('#7FF5D6', { roughness: 0.15, emissive: '#2FD9AE', emissiveIntensity: 0.35 })} />
          </group>
        </group>
        {/* Бас */}
        <group ref={head} position={[0.02, 0.98, 0.04]}>
          <mesh scale={[0.6, 0.48, 0.48]} material={F}><sphereGeometry args={[1, 48, 36]} /></mesh>
          {/* Бет (ақшыл тұмсық) */}
          <mesh position={[0, -0.13, 0.33]} scale={[0.22, 0.14, 0.14]} material={B}><sphereGeometry args={[1, 28, 20]} /></mesh>
          {/* Құлақтар */}
          {[-1, 1].map(sx => <group key={sx} position={[sx * 0.36, 0.34, -0.02]} rotation={[0, 0, -sx * 0.32]}>
            <mesh scale={[1, 1, 0.55]} material={toy(ear, { roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#ffffff') })}><coneGeometry args={[0.19, 0.36, 24]} /></mesh>
            <mesh position={[0, -0.02, 0.07]} scale={[1, 1, 0.4]} material={toy(earIn, { roughness: 0.5 })}><coneGeometry args={[0.12, 0.26, 20]} /></mesh>
          </group>)}
          {/* Көздер ^^ немесе жүрек */}
          {[-1, 1].map(sx => love
            ? <mesh key={sx} position={[sx * 0.22, 0.04, 0.44]} geometry={heartGeom(0.03, 0.02)} scale={0.16} material={toy('#FF5FAE', { emissive: '#FF3F9E', emissiveIntensity: 0.5 })} />
            : <mesh key={sx} position={[sx * 0.22, 0.02, 0.43]} rotation-x={-0.15} material={ink()}><torusGeometry args={[0.07, 0.018, 8, 24, Math.PI]} /></mesh>)}
          {/* Мұрын, ауыз ω */}
          <mesh position={[0, -0.07, 0.47]} scale={[1.2, 0.8, 0.8]} material={toy('#8BBBE8', { roughness: 0.3 })}><sphereGeometry args={[0.035, 16, 12]} /></mesh>
          {[-1, 1].map(sx => <mesh key={'m' + sx} position={[sx * 0.035, -0.12, 0.465]} rotation-z={Math.PI} material={ink()}><torusGeometry args={[0.035, 0.009, 6, 16, Math.PI]} /></mesh>)}
          {/* Ұялшақ ұрт */}
          {[-1, 1].map(sx => <mesh key={'c' + sx} position={[sx * 0.36, -0.07, 0.34]} rotation-y={sx * 0.7} material={toy('#FFB3DD', { roughness: 0.6, transparent: true, opacity: 0.75 })}><circleGeometry args={[0.06, 20]} /></mesh>)}
          {/* Мұрт */}
          {[-1, 1].map(sx => [0.03, -0.03].map((dy, i) => <mesh key={sx + '' + i} position={[sx * 0.48, -0.08 + dy, 0.3]} rotation={[0, sx * -0.5, sx * (dy * 4)]} material={ink()}><boxGeometry args={[0.2, 0.008, 0.004]} /></mesh>))}
        </group>
      </group>
    </group>
  )
}
