// Бір WebGL канвас, көп 3D «слот» (drei View). Әр бетте ондаған 3D объект — бір контекстпен.
// Ескі тұрақты sezim-walk архитектурасы: tab ауыстырғанда 3D ЕШҚАШАН өшпейді және логотипке ауыспайды.
import { createContext, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { View, PerspectiveCamera, OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import { hasWebGL } from '../kit'
import { sharedEnv } from './materials'

export function useGlAvailable() {
  const [ok, setOk] = useState(() => hasWebGL())
  useEffect(() => {
    const sync = () => setOk(hasWebGL())
    window.addEventListener('sezim:prefs', sync)
    return () => window.removeEventListener('sezim:prefs', sync)
  }, [])
  return ok
}

// Қолданба түбірінде бір рет орнатылады
export function StageCanvas() {
  const [root, setRoot] = useState(null)
  const [rev, setRev] = useState(0)
  const glRef = useRef(null)
  const glOk = useGlAvailable()

  useEffect(() => {
    setRoot(document.getElementById('root'))
    const onVis = () => {
      if (document.hidden) return
      const gl = glRef.current
      if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) {
        setRev(r => r + 1)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  if (!glOk || !root) return null
  return (
    <Canvas
      key={rev}
      eventSource={root}
      eventPrefix="client"
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 30 }}
      onCreated={({ gl }) => {
        glRef.current = gl.getContext?.() || null
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.02
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.domElement?.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
        }, false)
        gl.domElement?.addEventListener('webglcontextrestored', () => {
          setRev(r => r + 1)
        }, false)
      }}
    >
      <View.Port />
    </Canvas>
  )
}

export const SlotCtx = createContext(null)
export const useSlotEl = () => useContext(SlotCtx)

function SceneEnv({ intensity = 1 }) {
  const { gl, scene } = useThree()
  useLayoutEffect(() => {
    scene.environment = sharedEnv(gl)
    scene.environmentIntensity = intensity
  }, [gl, scene, intensity])
  return null
}

export function StudioLights({ rim = '#FFC2E6', fill = '#BFE3FF', intensity = 1, env = 0.7 }) {
  return (
    <>
      <SceneEnv intensity={env} />
      <hemisphereLight args={['#FFFFFF', '#A4DDFF', 0.6 * intensity]} />
      <directionalLight position={[-3, 6, 7]} intensity={1.4 * intensity} />
      <directionalLight position={[6, 2, 3]} intensity={0.55 * intensity} color={fill} />
      <directionalLight position={[2, 4, -6]} intensity={1.25 * intensity} color={rim} />
    </>
  )
}

// Жеңіл режим (тек қолданушы өзі «Әлсіз телефон» режимін қосқанда ғана)
const LiteArt = ({ label, wide }) => (
  <div className={`lite-art ${wide ? 'wide' : ''}`} aria-label={label} role={label ? 'img' : undefined}>
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="la" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#EEF8FF" />
          <stop offset=".6" stopColor="#A2D5F5" />
          <stop offset="1" stopColor="#55B0E8" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="28" fill="url(#la)" />
      <path d="M32 46C21 39 17.5 31.5 22 26.3 25.6 22.4 30.4 23.7 32 27.6 33.6 23.7 38.4 22.4 42 26.3 46.5 31.5 43 39 32 46Z" fill="#fff" opacity=".95" />
    </svg>
  </div>
)

export function Slot({ children, className = '', style, camera = { position: [0, 1.4, 7], fov: 28 }, target = [0, 1.2, 0], ortho, lights = true, label, fallback = null, onClick }) {
  const ref = useRef(null)
  const glOk = useGlAvailable()
  if (!glOk) return <div className={className} style={style} onClick={onClick}>{fallback ?? <LiteArt label={label} />}</div>
  return (
    <View ref={ref} className={className} style={style} aria-label={label} role={label ? 'img' : undefined} onClick={onClick}>
      {ortho
        ? <OrthographicCamera makeDefault position={[0, 0, 10]} zoom={ortho.zoom || 100} />
        : <PerspectiveCamera makeDefault position={camera.position} fov={camera.fov} near={0.1} far={60} onUpdate={(c) => c.lookAt(...target)} />}
      {lights && <StudioLights {...(typeof lights === 'object' ? lights : {})} />}
      <SlotCtx.Provider value={ref}><Suspense fallback={null}>{children}</Suspense></SlotCtx.Provider>
    </View>
  )
}

function BackdropCam({ position, fov, target }) {
  const { camera } = useThree()
  useLayoutEffect(() => { camera.position.set(...position); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...target) }, [camera, position[0], position[1], position[2], fov, target[0], target[1], target[2]])
  return null
}

export function BackdropScene({ children, camera = { position: [0, 2, 9], fov: 34 }, target = [0, 1.2, 0], style, className = '' }) {
  const [root, setRoot] = useState(null)
  const glOk = useGlAvailable()
  useEffect(() => { setRoot(document.getElementById('root')) }, [])
  if (!glOk || !root) return null
  return (
    <Canvas className={className} eventSource={root} eventPrefix="client" dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', ...style }} camera={{ position: camera.position, fov: camera.fov, near: 0.1, far: 80 }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.outputColorSpace = THREE.SRGBColorSpace }}>
      <BackdropCam position={camera.position} fov={camera.fov} target={target} />
      <StudioLights />
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  )
}

export function CardScene({ children, camera = { position: [0, 2, 9], fov: 34 }, target = [0, 1.2, 0], lights = true, className = '', style, label, fallback = null }) {
  const glOk = useGlAvailable()
  if (!glOk) return <div className={className} style={{ position: 'absolute', inset: 0, ...style }}>{fallback ?? <LiteArt label={label} wide />}</div>
  return (
    <div className={className} style={{ position: 'absolute', inset: 0, ...style }} role={label ? 'img' : undefined} aria-label={label}>
      <Canvas dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} camera={{ position: camera.position, fov: camera.fov, near: 0.1, far: 80 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.02
          gl.outputColorSpace = THREE.SRGBColorSpace
          gl.domElement?.addEventListener('webglcontextlost', (e) => { e.preventDefault() }, false)
        }}>
        <BackdropCam position={camera.position} fov={camera.fov} target={target} />
        {lights && <StudioLights {...(typeof lights === 'object' ? lights : {})} />}
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  )
}
