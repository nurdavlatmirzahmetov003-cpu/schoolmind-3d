// Бір WebGL канвас, көп 3D «слот» (drei View). Әр бетте ондаған 3D объект — бір контекстпен.
import { createContext, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { View, PerspectiveCamera, OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import { hasWebGL } from '../kit'
import { sharedEnv } from './materials'

// Қолданба түбірінде бір рет орнатылады
export function StageCanvas() {
  const [root, setRoot] = useState(null)
  useEffect(() => { setRoot(document.getElementById('root')) }, [])
  if (!hasWebGL() || !root) return null
  return (
    <Canvas eventSource={root} eventPrefix="client" dpr={[1, 2]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 30 }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.outputColorSpace = THREE.SRGBColorSpace }}>
      <View.Port />
    </Canvas>
  )
}

// Слоттың DOM элементі (кейіпкер курсорға қарау үшін экрандағы орнын біледі)
export const SlotCtx = createContext(null)
export const useSlotEl = () => useContext(SlotCtx)

// Слот сахнасына ортақ орта картасын қосу
function SceneEnv({ intensity = 1 }) {
  const { gl, scene } = useThree()
  useLayoutEffect(() => {
    scene.environment = sharedEnv(gl)
    scene.environmentIntensity = intensity
  }, [gl, scene, intensity])
  return null
}

// Студиялық жарық (макеттегі жұмсақ «ойыншық» көрінісі): жоғары-сол негізгі, суық толтыру, қызғылт контур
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

/**
 * <Slot camera={{ position, fov }} target={[x,y,z]} | ortho={{ zoom }}> 3D </Slot>
 * DOM-да орын алады; 3D мазмұн ортақ канваста дәл осы тіктөртбұрышта салынады.
 */
// Жеңіл режим / WebGL жоқ: 3D орнына жеңіл 2D бейне (жылтыр шар + Ayala жүрегі), анимациясыз
const LiteArt = ({ label, wide }) => (
  <div className={`lite-art ${wide ? 'wide' : ''}`} aria-label={label} role={label ? 'img' : undefined}>
    <svg viewBox="0 0 64 64" aria-hidden><defs><radialGradient id="la" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#EEF8FF" /><stop offset=".6" stopColor="#A2D5F5" /><stop offset="1" stopColor="#55B0E8" /></radialGradient></defs>
      <circle cx="32" cy="32" r="28" fill="url(#la)" /><path d="M32 46C21 39 17.5 31.5 22 26.3 25.6 22.4 30.4 23.7 32 27.6 33.6 23.7 38.4 22.4 42 26.3 46.5 31.5 43 39 32 46Z" fill="#fff" opacity=".95" />
      <path d="M26.2 32.4Q28.6 29.4 31 32.4M33 32.4Q35.4 29.4 37.8 32.4" fill="none" stroke="#47AEE8" strokeWidth="1.8" strokeLinecap="round" transform="translate(0 1)" /></svg>
  </div>
)
export function Slot({ children, className = '', style, camera = { position: [0, 1.4, 7], fov: 28 }, target = [0, 1.2, 0], ortho, lights = true, label, fallback = null, onClick }) {
  const ref = useRef(null)
  if (!hasWebGL()) return <div className={className} style={style}>{fallback ?? <LiteArt label={label} />}</div>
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

/**
 * Беттің АСТЫНДА тұратын толық экранды фон-сахна (жеке канвас, z-index -1, Ambient-тен кейін).
 * Үстіндегі DOM панельдер оны бұлдыратады (backdrop-filter), ал панель ішіндегі слоттар ортақ канваста (z 30) салынады.
 */
function BackdropCam({ position, fov, target }) {
  const { camera } = useThree()
  useLayoutEffect(() => { camera.position.set(...position); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...target) }, [camera, position[0], position[1], position[2], fov, target[0], target[1], target[2]])
  return null
}
export function BackdropScene({ children, camera = { position: [0, 2, 9], fov: 34 }, target = [0, 1.2, 0], style, className = '' }) {
  const [root, setRoot] = useState(null)
  useEffect(() => { setRoot(document.getElementById('root')) }, [])
  if (!hasWebGL() || !root) return null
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

/**
 * Карточка ішіндегі жеке канвас: ата-элементтің border-radius/overflow-ы 3D-ні дұрыс қияды
 * (ортақ канваста слот тік бұрышты болып қалады). Оқиғалар канвастың өзінде.
 */
export function CardScene({ children, camera = { position: [0, 2, 9], fov: 34 }, target = [0, 1.2, 0], lights = true, className = '', style, label }) {
  if (!hasWebGL()) return <div className={className} style={{ position: 'absolute', inset: 0, ...style }}><LiteArt label={label} wide /></div>
  return (
    <div className={className} style={{ position: 'absolute', inset: 0, ...style }} role={label ? 'img' : undefined} aria-label={label}>
      <Canvas dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} camera={{ position: camera.position, fov: camera.fov, near: 0.1, far: 80 }}
        onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.outputColorSpace = THREE.SRGBColorSpace }}>
        <BackdropCam position={camera.position} fov={camera.fov} target={target} />
        {lights && <StudioLights {...(typeof lights === 'object' ? lights : {})} />}
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  )
}
