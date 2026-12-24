// 3D кейіпкерді бетке қою: жарық, камера, экраннан тыс кезде тоқтау, WebGL жоқ кезде SVG
import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import Character from './Character'
import { hasWebGL } from './kit'
import { petPreset, HELPER_PRESETS, BOT_PRESETS } from './presets'
import { onSpeaking } from '../lib/voice'
import Pet from '../components/Pet'

export function resolvePreset(preset, color) {
  if (typeof preset === 'object') return preset
  if (preset === 'pet') return petPreset(color)
  return HELPER_PRESETS[preset] || BOT_PRESETS[preset] || petPreset(color)
}

function Rig({ framing }) {
  const { camera } = useThree()
  useEffect(() => {
    if (framing === 'bust') { camera.position.set(0, 2.55, 4.6); camera.lookAt(0, 2.25, 0) }
    else if (framing === 'face') { camera.position.set(0, 2.45, 4.1); camera.lookAt(0, 2.35, 0) }
    else { camera.position.set(0, 1.85, 7.5); camera.lookAt(0, 1.6, 0) }
    camera.updateProjectionMatrix()
  }, [camera, framing])
  return null
}

// Айналмалы көрме (turntable)
function Spin({ speed = 0, children }) {
  const g = useRef()
  useFrame((_, dt) => { if (g.current && speed) g.current.rotation.y += dt * speed })
  return <group ref={g}>{children}</group>
}

function Lights({ rim = '#22b8f0', fill = '#ff6fa8' }) {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 6, 5]} intensity={1.7} />
      <directionalLight position={[-5, 3, -3]} intensity={1.3} color={rim} />
      <directionalLight position={[4, 1, -4]} intensity={0.8} color={fill} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[0, 4, 5]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.6} color={rim} position={[-5, 2, 0]} rotation-y={Math.PI / 2} scale={[5, 5, 1]} />
        <Lightformer form="rect" intensity={1.2} color={fill} position={[5, 2, 0]} rotation-y={-Math.PI / 2} scale={[5, 5, 1]} />
        <Lightformer form="circle" intensity={1.4} position={[0, -4, 2]} rotation-x={-Math.PI / 2} scale={4} />
      </Environment>
    </>
  )
}

/**
 * <Character3D preset="pet"|'robo'|'cat'|'owl'|'fox'|'unicorn'|'study'|'sport'|'psy' stage color equipped mood talking="auto"|bool wave onPoke size height framing="full"|"bust"|"face" />
 */
export default function Character3D({ preset = 'pet', color = 'sky', stage = 3, equipped, mood = 'happy', talking = false, wave = false, onPoke, size = 260, height, framing = 'full', className = '', style, lookAt = true, label = '3D кейіпкер', spin = 0 }) {
  const box = useRef(null)
  const [visible, setVisible] = useState(false)
  const [mounted, setMounted] = useState(false) // экранға жақындағанда ғана жүктеледі
  const [speaking, setSpeaking] = useState(false)
  const [lost, setLost] = useState(false)
  const webgl = hasWebGL()
  const h = height ?? (framing === 'full' ? size * 1.18 : size)

  useEffect(() => {
    if (!box.current || !('IntersectionObserver' in window)) { setVisible(true); setMounted(true); return }
    const io = new IntersectionObserver(([e]) => { setVisible(e.isIntersecting); if (e.isIntersecting) setMounted(true) }, { rootMargin: '200px' })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])
  useEffect(() => (talking === 'auto' ? onSpeaking(setSpeaking) : undefined), [talking])

  const p = resolvePreset(preset, color)
  const isTalking = talking === 'auto' ? speaking : !!talking
  const fallback = <div className="grid place-items-center w-full h-full"><Pet stage={Math.min(4, stage)} color={color} equipped={equipped || {}} mood={['happy', 'love', 'wow', 'sad', 'sleepy'].includes(mood) ? mood : 'normal'} size={Math.min(size, h) * 0.85} talking={isTalking} /></div>

  return (
    <div ref={box} role="img" aria-label={label} className={`relative select-none ${className}`} style={{ width: size === '100%' ? '100%' : size, height: h, touchAction: 'pan-y', ...style }}>
      {!webgl || lost ? fallback : !mounted ? <div className="w-full h-full grid place-items-center"><span className="w-1/2 aspect-square rounded-full grad-bg-3 opacity-20 blur-2xl" /></div> : (
        <Canvas frameloop={visible ? 'always' : 'never'} dpr={[1, 1.75]} camera={{ fov: 30, near: 0.1, far: 50, position: [0, 1.9, 8.2] }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.92; gl.outputColorSpace = THREE.SRGBColorSpace
            gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true) })
          }}>
          <Rig framing={framing} />
          <Lights rim={p.b} fill={p.a} />
          <Suspense fallback={null}>
            <Spin speed={spin}><Character preset={p} stage={stage} equipped={equipped || {}} mood={mood} talking={isTalking} wave={wave} onPoke={onPoke} lookAt={lookAt && !spin} /></Spin>
          </Suspense>
        </Canvas>
      )}
    </div>
  )
}
