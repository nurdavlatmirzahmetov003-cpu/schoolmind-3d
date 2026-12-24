// Ayala AI 3D кітапханасы — макеттегі «ойыншық» материалдары мен ортақ геометриялар
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const cache = new Map()
export const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key) }

// Макет палитрасы
import { PAL } from './palette'
export { PAL }

// Жылтыр пластик (clearcoat) — роботтар, сыйлық, геймпад
export const toy = (color, o = {}) => memo(`toy|${color}|${JSON.stringify(o)}`, () => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.5, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ffffff'), ...o,
}))
// Резеңке (қолғап, аяқ киім)
export const rubber = (color, o = {}) => memo(`rub|${color}|${JSON.stringify(o)}`, () => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.42, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.8, sheenColor: new THREE.Color('#DDF1FF'), ...o,
}))
// Жарқырайтын (көздер, сақина)
export const neon = (color, intensity = 2.4) => memo(`neon|${color}|${intensity}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, toneMapped: false, roughness: 0.4 }))
// Жартылай мөлдір жұмсақ (жарқыл, көлеңке)
export const veil = (color, opacity = 0.5, additive = false) => memo(`veil|${color}|${opacity}|${additive}`, () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }))
// Алтын (тиын, жұлдыз)
export const gold = (color = PAL.gold) => memo(`gold|${color}`, () => new THREE.MeshPhysicalMaterial({ color, metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#7a4a00', emissiveIntensity: 0.12 }))
// Қырлы кристалл
export const crystal = (color, light = '#ffffff', o = {}) => memo(`cry|${color}|${light}|${JSON.stringify(o)}`, () => new THREE.MeshPhysicalMaterial({
  color, flatShading: true, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
  iridescence: 0.55, iridescenceIOR: 1.5, sheen: 0.7, sheenColor: new THREE.Color(light), emissive: color, emissiveIntensity: 0.16, ...o,
}))

// Визор — тігінен градиент (жоғарысы күлгін, төмені қою)
export const visorMat = () => memo('visor', () => {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256)
  gr.addColorStop(0, '#3F94CB'); gr.addColorStop(0.25, '#186090'); gr.addColorStop(0.5, '#13374F'); gr.addColorStop(0.8, '#0C2434'); gr.addColorStop(1, '#12374F')
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.1, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.9, emissive: '#16405C', emissiveIntensity: 0.35 })
})

// ---------- Текстуралар ----------
export const radialTex = (inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', mid = 0.3) => memo(`rad|${inner}|${outer}|${mid}`, () => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, inner); gr.addColorStop(mid, inner.replace(/[\d.]+\)$/, '0.45)')); gr.addColorStop(1, outer)
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
})
export const glowTex = () => radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 0.25)
export const shadowTex = () => memo('shadow', () => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(45, 111, 150,.42)'); gr.addColorStop(0.45, 'rgba(45, 111, 150,.16)'); gr.addColorStop(1, 'rgba(45, 111, 150,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})

// ---------- Геометриялар ----------
// Суперэллипсоид: дөңгелек-шаршы «шлем» пішіні (p=2 — сфера, p>2 — шаршыға жақын)
export const superEllipsoid = (p = 2.6, q = 2.4, seg = 64) => memo(`se|${p}|${q}|${seg}`, () => {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75))
  const pos = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const sgn = (x) => Math.sign(x) || 1
    // |x|^p + |z|^p = r^p (горизонталь), |r|^q + |y|^q = 1 (тігінен)
    const lenXZ = Math.hypot(v.x, v.z)
    const ry = Math.pow(Math.abs(v.y), 2 / q) * sgn(v.y)
    const rxz = Math.pow(lenXZ, 2 / q)
    if (lenXZ > 1e-6) {
      const cx = v.x / lenXZ, cz = v.z / lenXZ
      const n = Math.pow(Math.pow(Math.abs(cx), p) + Math.pow(Math.abs(cz), p), 1 / p)
      v.x = (cx / n) * rxz; v.z = (cz / n) * rxz
    }
    v.y = ry
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
})

export const heartShape = () => {
  const s = new THREE.Shape()
  s.moveTo(0, -0.42)
  s.bezierCurveTo(-0.1, -0.32, -0.5, -0.05, -0.5, 0.18)
  s.bezierCurveTo(-0.5, 0.4, -0.3, 0.5, -0.17, 0.5)
  s.bezierCurveTo(-0.07, 0.5, 0, 0.42, 0, 0.34)
  s.bezierCurveTo(0, 0.42, 0.07, 0.5, 0.17, 0.5)
  s.bezierCurveTo(0.3, 0.5, 0.5, 0.4, 0.5, 0.18)
  s.bezierCurveTo(0.5, -0.05, 0.1, -0.32, 0, -0.42)
  return s
}
export const heartGeom = (depth = 0.12, bevel = 0.07) => memo(`hrt|${depth}|${bevel}`, () => {
  const g = new THREE.ExtrudeGeometry(heartShape(), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 6, curveSegments: 32 })
  g.center(); g.computeVertexNormals()
  return g
})
export const starShape = (r1 = 0.5, r2 = 0.23, n = 5, round = 0) => {
  const s = new THREE.Shape()
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2
    const p = [Math.cos(a) * r, Math.sin(a) * r]
    i ? s.lineTo(...p) : s.moveTo(...p)
  }
  s.closePath()
  return s
}
export const starGeom = (depth = 0.08, bevel = 0.05) => memo(`star|${depth}|${bevel}`, () => {
  const g = new THREE.ExtrudeGeometry(starShape(), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4 })
  g.center(); g.computeVertexNormals()
  return g
})
export const roundedRectShape = (w, h, r) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
  return s
}
export const slab = (w, h, d, r, bevel = 0.03) => memo(`slab|${w}|${h}|${d}|${r}|${bevel}`, () => {
  const g = new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 16 })
  g.center(); g.computeVertexNormals()
  return g
})
export const tube = (pts, r = 0.04, key = '', closed = false) => memo(`tube|${key}|${r}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), 48, r, 16, closed))

// Бір рет жасалатын ортақ студиялық орта (әр View-де Environment қайта салмас үшін)
const envs = new WeakMap()   // әр WebGL рендерерге өз картасы (канвас қайта құрылса да жұмыс істейді)
export function sharedEnv(gl) {
  if (envs.has(gl)) return envs.get(gl)
  const pm = new THREE.PMREMGenerator(gl)
  const room = new RoomEnvironment()
  const envTex = pm.fromScene(room, 0.035).texture
  envs.set(gl, envTex)
  room.traverse(o => { o.geometry?.dispose?.() })
  pm.dispose()
  return envTex
}
