// Тек dev-құрал: кіру бетіндегі «Orbit» роботын иконка үшін мөлдір фонда 2048×2048 рендерлеу.
// /icon-studio.html?v=head&face=pill&yaw=0.3  →  window.__snap() PNG dataURL қайтарады (немесе ?save=URL-ге POST жібереді)
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import * as THREE from 'three'
import Robot from '../three/library/Robot'
import { StudyBot, HeartBot, PulseBot } from '../three/library/BotKits'
import { sharedEnv } from '../three/library/materials'

const q = new URLSearchParams(location.search)
const V = q.get('v') || 'head', FACE = q.get('face') || 'pill', YAW = +(q.get('yaw') ?? 0.28), PITCH = +(q.get('pitch') ?? 0.06)
const SIZE = +(q.get('size') || 1024), DIST = +(q.get('dist') || 6.4), CY = +(q.get('cy') ?? 0.2)

function Env() {
  const { gl, scene } = useThree()
  useLayoutEffect(() => { scene.environment = sharedEnv(gl); scene.environmentIntensity = 1.05 }, [gl, scene])
  return null
}

// Студиялық «өнім» жарығы: жұмсақ негізгі жарық, суық толтыру, жылы контур — пластикке шынайы жылтыр береді
function Lights() {
  return (
    <>
      <Env />
      <hemisphereLight args={['#FFFFFF', '#9CCDF2', 0.55]} />
      <directionalLight position={[-3.5, 5, 6]} intensity={1.7} />
      <directionalLight position={[5, 1.5, 4]} intensity={0.5} color="#CFE9FF" />
      <directionalLight position={[1.5, 3, -6]} intensity={1.6} color="#FFD3EC" />
      <directionalLight position={[-4, -1, -3]} intensity={0.8} color="#8FE8FF" />
    </>
  )
}

const KITS = { study: StudyBot, psy: HeartBot, sport: PulseBot }
const Kit = KITS[q.get('bot')] || StudyBot
const VIEWS = {
  // Үш роботтың толық бойы (кіру бетіндегі таңдау карталары үшін)
  kit: { cam: [0, 1.3, +(q.get('kd') || 8.2)], fov: 26, target: [0, 1.22, 0], el: <group rotation-y={YAW}><Kit pose={q.get('pose') || 'wave'} face={FACE} books={false} /></group> },
  // Тек бас — кішкентай өлшемде де анық танылады
  head: { cam: [0, CY, DIST], fov: 26, target: [0, CY, 0], el: <Robot headOnly face={FACE} look={false} idle={false} rotation={[PITCH, YAW, 0]} /> },
  // Кеуде деңгейіне дейін, қол бұлғап тұр
  bust: { cam: [0, +(q.get('by') ?? 1.55), +(q.get('bd') || 6.6)], fov: 26, target: [0, +(q.get('by') ?? 1.55), 0], el: <Robot pose="wave" face={FACE} look={false} idle={false} shadow={false} rotation={[0, YAW, 0]} /> },
}

function Aim({ target }) {
  const { camera } = useThree()
  useLayoutEffect(() => { if (target) camera.lookAt(...target) }, [camera, target])
  return null
}

function App() {
  const v = VIEWS[V] || VIEWS.head
  return (
    <div style={{ width: SIZE, height: SIZE, background: 'repeating-conic-gradient(#20323f 0 25%, #182833 0 50%) 0 0/32px 32px' }}>
      <Canvas dpr={2} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }} camera={{ position: v.cam, fov: v.fov, near: 0.1, far: 60 }}
        onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.outputColorSpace = THREE.SRGBColorSpace; gl.setClearColor(0x000000, 0); window.__gl = gl }}>
        <Aim target={v.target} />
        <Lights />
        {v.el}
      </Canvas>
    </div>
  )
}

window.__snap = () => window.__gl.domElement.toDataURL('image/png')
// Сурет шыққанша күту (шейдерлер мен орта картасы бірінші рет құрастырылғанда бірнеше секунд кетеді)
window.__ready = async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms))
  for (let k = 0; k < 120; k++) {
    if (window.__gl) {
      const img = new Image(); img.src = window.__snap(); await img.decode()
      const cv = document.createElement('canvas'); cv.width = cv.height = 64
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 64, 64)
      const d = g.getImageData(0, 0, 64, 64).data; let n = 0
      for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n++
      if (n > 50) { await sleep(1200); return n }
    }
    await sleep(500)
  }
  return 0
}
window.__save = async (name) => {
  const url = q.get('save') || 'http://localhost:5199/'
  const r = await fetch(url + encodeURIComponent(name), { method: 'POST', body: window.__snap() })
  return r.status
}
createRoot(document.getElementById('root')).render(<App />)
