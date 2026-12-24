// 3D кейіпкерлерге ортақ пішіндер, материалдар, текстуралар
import * as THREE from 'three'

const cache = new Map()
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key) }

// ---------- Материалдар ----------
export const plastic = (color, o = {}) => memo(`pl|${color}|${JSON.stringify(o)}`, () => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.32, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.18, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.5, ...o,
}))
export const matte = (color, o = {}) => memo(`mt|${color}|${JSON.stringify(o)}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o }))
export const metal = (color, o = {}) => memo(`me|${color}|${JSON.stringify(o)}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, metalness: 0.85, clearcoat: 0.6, ...o }))
export const glow = (color, intensity = 2.2) => memo(`gl|${color}|${intensity}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, toneMapped: false, roughness: 0.4 }))
export const glass = (color = '#122C3A') => memo(`gs|${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#245670', emissiveIntensity: 0.25 }))
export const soft = (color, opacity = 0.6) => memo(`sf|${color}|${opacity}`, () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }))

// ---------- Пішіндер ----------
export const heartGeo = (s = 1, depth = 0.08) => memo(`heart|${s}|${depth}`, () => {
  const sh = new THREE.Shape()
  sh.moveTo(0, 0.25); sh.bezierCurveTo(0, 0.25, -0.05, 0, -0.25, 0); sh.bezierCurveTo(-0.55, 0, -0.55, 0.35, -0.55, 0.35)
  sh.bezierCurveTo(-0.55, 0.55, -0.35, 0.77, 0, 0.95); sh.bezierCurveTo(0.35, 0.77, 0.55, 0.55, 0.55, 0.35)
  sh.bezierCurveTo(0.55, 0.35, 0.55, 0, 0.25, 0); sh.bezierCurveTo(0.1, 0, 0, 0.25, 0, 0.25)
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: 0.06, bevelSegments: 4, curveSegments: 18 })
  g.center(); g.rotateZ(Math.PI); g.scale(s, s, s)
  return g
})
export const starGeo = (s = 1, depth = 0.06) => memo(`star|${s}|${depth}`, () => {
  const sh = new THREE.Shape()
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1; const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const p = [Math.cos(a) * r, Math.sin(a) * r]; i ? sh.lineTo(...p) : sh.moveTo(...p) }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: 0.05, bevelSegments: 3 })
  g.center(); g.scale(s, s, s)
  return g
})
export const wingGeo = () => memo('wing', () => {
  const sh = new THREE.Shape()
  sh.moveTo(0, 0); sh.bezierCurveTo(0.3, 0.55, 0.9, 0.85, 1.25, 0.7); sh.bezierCurveTo(1.05, 0.5, 1.15, 0.35, 0.95, 0.25)
  sh.bezierCurveTo(1.05, 0.1, 0.95, -0.05, 0.75, -0.05); sh.bezierCurveTo(0.8, -0.2, 0.6, -0.3, 0.45, -0.22); sh.bezierCurveTo(0.3, -0.3, 0.1, -0.2, 0, 0)
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 3, curveSegments: 20 })
  return g
})
export const tubeGeo = (points, radius = 0.08, key) => memo(`tube|${key}|${radius}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 40, radius, 14, false))

// ---------- Текстуралар ----------
export const glowTexture = () => memo('glowTex', () => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
})
export const shadowTexture = () => memo('shadowTex', () => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(30, 82, 110,.55)'); gr.addColorStop(0.5, 'rgba(30, 82, 110,.18)'); gr.addColorStop(1, 'rgba(30, 82, 110,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})
export const numberTexture = (text, color = '#ff4f7a') => memo(`num|${text}|${color}`, () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256
  const g = c.getContext('2d'); g.clearRect(0, 0, 256, 256)
  g.font = '900 170px "Noto Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.lineWidth = 18; g.strokeStyle = '#ffffff'; g.strokeText(text, 128, 140); g.fillStyle = color; g.fillText(text, 128, 140)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
})

// Эмоция → мимика
export const moodFromEmotion = (e) => ({ joy: 'happy', calm: 'normal', surprise: 'wow', anxiety: 'sad', fear: 'wow', disappointment: 'sad', sadness: 'sad', anger: 'angry' }[e] || 'happy')

// WebGL бар ма? (қатені мәңгілікке кэштемейміз — тек расталған true мәнін сақтаймыз)
let webgl = false
export function hasWebGL() {
  // «Жеңіл режим» (әлсіз телефондар): 3D мүлдем өшеді, барлық бет 2D нұсқасында ойналады
  if (typeof document !== 'undefined' && document.documentElement.dataset.lite === '1') return false
  if (webgl) return true
  try {
    const c = document.createElement('canvas')
    const ok = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
    if (ok) webgl = true
    return ok
  } catch { return false }
}

// Бүкіл экрандағы тінтуір/саусақ орны (кейіпкерлер қарап тұруы үшін)
export const pointer = { x: 0, y: 0, t: 0 }
if (typeof window !== 'undefined') {
  const up = (e) => { const p = e.touches?.[0] || e; pointer.x = p.clientX; pointer.y = p.clientY; pointer.t = performance.now() }
  window.addEventListener('pointermove', up, { passive: true })
  window.addEventListener('touchstart', up, { passive: true })
}
