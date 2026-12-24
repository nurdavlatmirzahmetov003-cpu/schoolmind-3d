// APK кіру бетінің 3D әсерлері: камераның ұшып келуі, қардай жауған код белгілері,
// арал артындағы жұмсақ жарқыл және телефонды еңкейткенде параллакс.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// ---------- Өнімділік профилі (әлсіз телефонда жеңілірек) ----------
export function entryProfile() {
  if (typeof window === 'undefined') return { reduce: true, low: true, snow: 0 }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4
  const low = mem <= 2 || cores <= 4
  return { reduce, low, snow: reduce ? 0 : low ? 14 : 32 }
}

// ---------- Телефон еңкеюі (Android-та рұқсат қажет емес; iOS-та сұрамаймыз) ----------
export const tilt = { x: 0, y: 0, t: 0 }
let tiltBound = false
export function bindTilt() {
  if (tiltBound || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return
  if (typeof DeviceOrientationEvent.requestPermission === 'function') return
  tiltBound = true
  let base = null
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return
    base = base == null ? e.beta : base + (e.beta - base) * 0.02 // баяу қайта ортаға келтіру
    tilt.x = THREE.MathUtils.clamp(e.gamma / 28, -1, 1)
    tilt.y = THREE.MathUtils.clamp((e.beta - base) / 28, -1, 1)
    tilt.t = performance.now()
  }, { passive: true })
}

// ---------- Камера: биіктен доға бойымен аралға ұшып келеді, кейін еңкеюге ілеседі ----------
const ease = (k) => 1 - Math.pow(1 - k, 3)
export function CamFly({ from, to, target, delay = 0, dur = 1.9, swing = 1.4, skip = false }) {
  const { camera } = useThree()
  const t0 = useRef(null)
  const v = useMemo(() => new THREE.Vector3(), [])
  const tg = useMemo(() => new THREE.Vector3(...target), [target[0], target[1], target[2]]) // eslint-disable-line react-hooks/exhaustive-deps
  const off = useRef({ x: 0, y: 0 })
  useFrame((state) => {
    const now = state.clock.elapsedTime
    if (t0.current == null) t0.current = now
    const k = skip ? 1 : Math.min(1, Math.max(0, now - t0.current - delay) / dur), e = ease(k)
    v.set(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e, from[2] + (to[2] - from[2]) * e)
    v.x += Math.sin(e * Math.PI) * swing // доға
    const fresh = performance.now() - tilt.t < 2500
    off.current.x += ((fresh ? tilt.x * 0.9 : 0) - off.current.x) * 0.06
    off.current.y += ((fresh ? -tilt.y * 0.5 : 0) - off.current.y) * 0.06
    camera.position.set(v.x + off.current.x * e, v.y + off.current.y * e, v.z)
    camera.lookAt(tg)
  })
  return null
}

// ---------- Код қары: { } </> 01 if def … ----------
const GLYPHS = ['{ }', '</>', '01', '10', 'if', 'AI', 'def', '=>', '( )', '#', 'for', '[ ]', 'print', '1', '0']
const TINTS = ['#2F96DC', '#3FA8E3', '#55BCF2', '#7FD0FA', '#FFFFFF']
function glyphTex(s) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96
  const g = c.getContext('2d')
  g.font = '700 54px "JetBrains Mono", Consolas, "Courier New", monospace'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = 'rgba(255,255,255,.95)'; g.shadowBlur = 14
  g.fillStyle = '#fff'; g.fillText(s, 128, 50)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2
  return t
}
export function CodeSnow({ count = 30, size = [7.5, 6.4, 4.5], center = [0.1, 1.6, -0.6] }) {
  const texs = useMemo(() => GLYPHS.map(glyphTex), [])
  useEffect(() => () => texs.forEach(t => t.dispose()), [texs])
  const items = useMemo(() => Array.from({ length: count }, (_, i) => {
    const z = (Math.random() - 0.5) * size[2]
    return { g: i % GLYPHS.length, x: (Math.random() - 0.5) * size[0], y: Math.random() * size[1], z,
      s: 0.2 + Math.random() * 0.2 + (z + size[2] / 2) * 0.03, v: 0.16 + Math.random() * 0.22,
      ph: Math.random() * 6.28, sw: 0.12 + Math.random() * 0.22, tint: TINTS[i % TINTS.length], a: 0.5 + Math.random() * 0.4 }
  }), [count, size[0], size[1], size[2]]) // eslint-disable-line react-hooks/exhaustive-deps
  const refs = useRef([])
  useFrame((st, dt) => {
    const d = Math.min(dt, 0.05), T = st.clock.elapsedTime
    for (let i = 0; i < items.length; i++) {
      const p = items[i], sp = refs.current[i]
      p.y -= p.v * d
      if (p.y < 0) { p.y = size[1]; p.x = (Math.random() - 0.5) * size[0] }
      if (!sp) continue
      sp.position.set(center[0] + p.x + Math.sin(T * 0.7 + p.ph) * p.sw, center[1] - size[1] / 2 + p.y, center[2] + p.z)
      sp.material.rotation = Math.sin(T * 0.5 + p.ph) * 0.18
      // жоғарыда пайда болып, төменде сөнеді
      const h = p.y / size[1]
      sp.material.opacity = p.a * Math.min(1, h * 4) * Math.min(1, (1 - h) * 5)
    }
  })
  return (
    <group>
      {items.map((p, i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el }} scale={[p.s * 2.67, p.s, 1]} renderOrder={-1}>
          <spriteMaterial map={texs[p.g]} color={p.tint} transparent depthWrite={false} opacity={0} toneMapped={false} />
        </sprite>
      ))}
    </group>
  )
}

// ---------- Арал артындағы жұмсақ «көлемді» жарқыл ----------
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(214,240,255,.75)'); r.addColorStop(1, 'rgba(190,228,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
export function Aura({ position = [0.1, 1.5, -2.2], scale = 7.5 }) {
  const tex = useMemo(glowTex, [])
  useEffect(() => () => tex.dispose(), [tex])
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.material.opacity = 0.7 + Math.sin(clock.elapsedTime * 0.9) * 0.15 })
  return (
    <sprite ref={ref} position={position} scale={[scale, scale, 1]} renderOrder={-2}>
      <spriteMaterial map={tex} transparent depthWrite={false} opacity={0.7} toneMapped={false} />
    </sprite>
  )
}
