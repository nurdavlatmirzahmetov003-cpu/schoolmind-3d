// 32–34-блоктар: күнделік үшін 3D бөлшектер — жүрекше дәптер, қалам, ойлы кристалдар шоғыры.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Robot from './Robot'
import { memo, toy, neon, slab, heartGeom, glowTex } from './materials'
import { Sparkle } from './Props'

export function Notebook(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(0.62, 0.8, 0.12, 0.06, 0.025)} material={toy('#7FC8F5', { roughness: 0.35 })} />
      <mesh position={[0.02, 0, -0.005]} geometry={slab(0.58, 0.76, 0.1, 0.05, 0.02)} material={toy('#F8FCFF', { roughness: 0.7 })} />
      {Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[-0.31, 0.3 - i * 0.15, 0.06]} rotation-y={Math.PI / 2} material={toy('#E2F4FF', { roughness: 0.3, metalness: 0.3 })}><torusGeometry args={[0.04, 0.012, 8, 16]} /></mesh>)}
      <mesh position={[0.04, 0.02, 0.165]} geometry={heartGeom(0.08, 0.03)} scale={0.36} material={toy('#B2E1FF', { roughness: 0.4 })} />
    </group>
  )
}
export function Pen(p) {
  return (
    <group {...p}>
      <mesh material={toy('#5CBAF0', { roughness: 0.3 })}><cylinderGeometry args={[0.035, 0.035, 0.6, 16]} /></mesh>
      <mesh position-y={-0.34} material={toy('#E2F4FF', { roughness: 0.3, metalness: 0.4 })}><coneGeometry args={[0.035, 0.09, 16]} /></mesh>
      <mesh position-y={0.31} material={toy('#FF8FC8')}><sphereGeometry args={[0.04, 12, 10]} /></mesh>
    </group>
  )
}
export function WritingBot(props) {
  return <Robot pose="clipboard" face="happy" hold={{ R: <Notebook position={[0, -0.25, 0.08]} rotation={[0.2, -0.5, 0]} scale={0.9} />, L: <Pen position={[0, -0.12, 0.05]} rotation={[0.6, 0, 0.5]} /> }} {...props} />
}

const crystalGeo = () => memo('crystalShard', () => { const g = new THREE.OctahedronGeometry(0.5, 0); g.scale(0.42, 1.25, 0.42); return g })
export function Crystals(p) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 0.5) * 0.35; g.current.position.y = Math.sin(clock.elapsedTime * 1.2) * 0.04 } })
  const m = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.88, iridescence: 1, iridescenceIOR: 1.5, emissive: c, emissiveIntensity: 0.12, envMapIntensity: 1.4 })
  const mats = memo('crystalMats2', () => [m('#8FBFFF'), m('#9BD8FF'), m('#8FE0FF')])
  return (
    <group {...p} ref={g}>
      <mesh geometry={crystalGeo()} material={mats[0]} position={[0, 0.2, 0]} />
      <mesh geometry={crystalGeo()} material={mats[1]} position={[-0.32, -0.05, 0.05]} rotation-z={0.45} scale={0.75} />
      <mesh geometry={crystalGeo()} material={mats[2]} position={[0.3, -0.08, -0.02]} rotation-z={-0.5} scale={0.68} />
      <mesh geometry={crystalGeo()} material={mats[1]} position={[0.12, -0.3, 0.25]} rotation={[0.4, 0, -1.1]} scale={0.42} />
      <Sparkle position={[-0.55, 0.65, 0.2]} scale={0.12} />
      <Sparkle position={[0.5, 0.45, 0.1]} scale={0.07} phase={2} color="#FFE08A" />
      <sprite scale={2.2}><spriteMaterial map={glowTex()} color="#CFE2FF" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
