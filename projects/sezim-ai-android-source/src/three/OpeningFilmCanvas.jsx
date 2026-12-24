// Three.js / R3F канвас қабығы — IntroFilm-нен бөлек lazy chunk (0-кадр мен Өткізу 3D-ні күтпейді)
import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import OpeningFilm3D from './OpeningFilm3D'

export default function OpeningFilmCanvas({ startedAt, low, onContextLost }) {
  return (
    <Canvas
      dpr={low ? 1 : [1, 1.75]}
      gl={{ antialias: !low, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 2.35, 11.4], fov: 30, near: 0.1, far: 60 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.04
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.domElement?.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          onContextLost?.()
        }, false)
      }}>
      <Suspense fallback={null}>
        <OpeningFilm3D startedAt={startedAt} low={low} />
      </Suspense>
    </Canvas>
  )
}
