// 15-ойын: WebGL 3D Шытырман саяхат — «Жұлдызды Эмпатия Көпірі»
// Робот-питомецті басқарып, дауыл бұлттарынан айналып өтіп, 5 дос-роботқа көмектесу
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useApp } from '../lib/store'
import { Modal, Button, Progress } from '../components/ui'
import { PET_COLORS } from '../data/catalog'
import { chime, fireworks, pop, haptic } from '../lib/fx'
import { speak } from '../lib/voice'

const CHECKPOINTS = [
  {
    id: 0,
    npc: 'Кіші Бот-1',
    color: '#22B8F0',
    pos: [0, 0, -10],
    q: 'Мен жаңа мектепке ауыстым, ешкімді танымаймын, қорқып тұрмын… Маған не істеуге болады?',
    options: [
      'Алдымен парталасыңа жымиып «Сәлем, менің атым…» деп танысып көр',
      'Ешкіммен сөйлеспей бұрышта отыра бер',
      'Мектепке бармай-ақ қой',
    ],
    correct: 0,
    thanks: 'Рақмет! Бүгін бірінші болып амандасамын! 💙',
  },
  {
    id: 1,
    npc: 'Кіші Бот-2',
    color: '#8BD0FA',
    pos: [-6, 0, -22],
    q: 'Код жазып отыр едім, қате шыға берді! Қазір компьютерді лақтырып жібергім келіп тұр 😠',
    options: [
      '2 минут үзіліс жасап, терең тыныс ал да, қатені жол-жолмен тексер',
      'Пернетақтаны ұр',
      'Бағдарламалауды біржола таста',
    ],
    correct: 0,
    thanks: 'Дұрыс айтасың! Сабыр сақтап қарасам, жақшаны ұмытып кетіппін! 💜',
  },
  {
    id: 2,
    npc: 'Кіші Бот-3',
    color: '#FFB020',
    pos: [6, 0, -34],
    q: 'Досым менің құпиямды басқа біреуге айтып қойыпты. Қатты ренжідім…',
    options: [
      'Оңашада: «Мен саған сенген едім, бұл маған ауыр тиді» деп ашық айт',
      'Оның да құпиясын бәріне жарияла',
      'Онымен төбелес',
    ],
    correct: 0,
    thanks: '«Мен-хабарламасы» — керемет тәсіл! Рақмет саған! 🌟',
  },
  {
    id: 3,
    npc: 'Кіші Бот-4',
    color: '#22C3A6',
    pos: [-4, 0, -46],
    q: 'Ертең сахнада өлең оқуым керек, жүрегім дүрсілдеп, алақаным терлеп тұр…',
    options: [
      '4-7-8 тынысын жасап, «Мен дайындалдым, қолымнан келеді» деп өзіңді қолда',
      'Өзіңді «бәрібір ұятқа қаламын» деп қорқыт',
      'Қашып кет',
    ],
    correct: 0,
    thanks: 'Тынысым жеңілдеп қалды! Сахнаға сенімді шығамын! 🌿',
  },
  {
    id: 4,
    npc: 'Аңыз Маякшы',
    color: '#FF6FA8',
    pos: [0, 0, -58],
    q: 'Соңғы сынақ! Нағыз эмоционалды интеллект шебері қандай қағиданы ұстанады?',
    options: [
      'Барлық эмоция қажет: оларды танып, қабылдап, саналы әрекет ету маңызды',
      'Жағымсыз эмоцияларды мүлдем сезінбеу керек',
      'Тек өз дегеніңді істету керек',
    ],
    correct: 0,
    thanks: 'Жарайсың! Эмпатия маягы толық жанды! 🎆',
  },
]

export default function Adventure3D() {
  const { s, set, reward, unlock } = useApp()
  const mountRef = useRef(null)
  const ctrlRef = useRef({ up: false, down: false, left: false, right: false })
  const apiRef = useRef({})
  const [rescued, setRescued] = useState(0)
  const [energy, setEnergy] = useState(100)
  const [activeNpc, setActiveNpc] = useState(null)
  const [pick, setPick] = useState(null)
  const [won, setWon] = useState(false)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return
    const W = () => el.clientWidth || 640
    const H = () => el.clientHeight || 420
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.setSize(W(), H())
    renderer.shadowMap.enabled = true
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x1b1542, 0.018)
    const camera = new THREE.PerspectiveCamera(52, W() / H(), 0.1, 160)

    scene.add(new THREE.HemisphereLight(0xa5b4fc, 0x312e81, 1.5))
    const dir = new THREE.DirectionalLight(0xffffff, 1.6)
    dir.position.set(8, 18, 10)
    scene.add(dir)

    // Жұлдызды көпір платформалары
    const pathGeo = new THREE.BoxGeometry(16, 1.2, 74)
    const pathMat = new THREE.MeshStandardMaterial({ color: 0x3b2f88, roughness: 0.5, metalness: 0.2 })
    const bridge = new THREE.Mesh(pathGeo, pathMat)
    bridge.position.set(0, -0.6, -28)
    scene.add(bridge)

    // Жарқыраған жол жиектері
    const railGeo = new THREE.BoxGeometry(0.3, 0.35, 74)
    const railMat = new THREE.MeshBasicMaterial({ color: 0x22b8f0 })
    const leftRail = new THREE.Mesh(railGeo, railMat); leftRail.position.set(-7.85, 0.15, -28)
    const rightRail = new THREE.Mesh(railGeo, railMat); rightRail.position.set(7.85, 0.15, -28)
    scene.add(leftRail, rightRail)

    // Ойыншы роботы
    const pc = PET_COLORS.find(p => p.id === s.pet.color) || PET_COLORS[0]
    const player = new THREE.Group()
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.65, 0.55, 8, 16),
      new THREE.MeshStandardMaterial({ color: pc.a, roughness: 0.3, metalness: 0.25 })
    )
    body.position.y = 1.0
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 1.0, 1.1),
      new THREE.MeshStandardMaterial({ color: pc.b, roughness: 0.25 })
    )
    head.position.y = 2.15
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.65, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x7df9ff })
    )
    visor.position.set(0, 2.15, -0.56)
    player.add(body, head, visor)
    player.position.set(0, 0, 4)
    scene.add(player)

    // Құтқарылатын NPC роботтар мен маяктар
    const npcs = []
    CHECKPOINTS.forEach((cp) => {
      const g = new THREE.Group()
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 1.8, 0.25, 24),
        new THREE.MeshStandardMaterial({ color: cp.color, emissive: cp.color, emissiveIntensity: 0.45 })
      )
      pad.position.y = 0.12
      const bot = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshStandardMaterial({ color: cp.color, emissive: cp.color, emissiveIntensity: 0.7, roughness: 0.2 })
      )
      bot.position.y = 1.5
      g.add(pad, bot)
      g.position.set(cp.pos[0], cp.pos[1], cp.pos[2])
      g.userData = { cp, rescued: false, bot }
      scene.add(g)
      npcs.push(g)
    })

    // Стресс бұлттары (қозғалмалы кедергілер)
    const clouds = []
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.95, 1),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x881337, emissiveIntensity: 0.5, roughness: 0.6 })
      )
      c.position.set((i % 2 === 0 ? -4 : 4), 1.1, -16 - i * 11)
      c.userData = { baseZ: c.position.z, phase: i * 1.4, speed: 1.8 + i * 0.25 }
      scene.add(c)
      clouds.push(c)
    }

    const keys = {}
    const kd = (e) => { keys[e.key.toLowerCase()] = true; if (e.key.startsWith('Arrow')) e.preventDefault() }
    const ku = (e) => { keys[e.key.toLowerCase()] = false }
    addEventListener('keydown', kd); addEventListener('keyup', ku)

    let paused = false
    let raf = 0
    let last = performance.now()

    apiRef.current = {
      pause: (v) => { paused = v },
      markRescued: (id) => {
        const found = npcs.find(n => n.userData.cp.id === id)
        if (found) {
          found.userData.rescued = true
          found.userData.bot.material.color.setHex(0x10b981)
          found.userData.bot.material.emissive.setHex(0x10b981)
        }
      },
      reset: () => {
        player.position.set(0, 0, 4)
        npcs.forEach(n => {
          n.userData.rescued = false
          n.userData.bot.material.color.set(n.userData.cp.color)
          n.userData.bot.material.emissive.set(n.userData.cp.color)
        })
        paused = false
      },
    }

    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t

      if (!paused) {
        const c = ctrlRef.current
        const dx = ((keys.d || keys.arrowright || c.right) ? 1 : 0) - ((keys.a || keys.arrowleft || c.left) ? 1 : 0)
        const dz = ((keys.s || keys.arrowdown || c.down) ? 1 : 0) - ((keys.w || keys.arrowup || c.up) ? 1 : 0)
        if (dx !== 0 || dz !== 0) {
          const len = Math.hypot(dx, dz) || 1
          player.position.x = Math.max(-6.8, Math.min(6.8, player.position.x + (dx / len) * 8.5 * dt))
          player.position.z = Math.max(-62, Math.min(6, player.position.z + (dz / len) * 8.5 * dt))
          player.rotation.y = Math.atan2(-dx, -dz)
          body.position.y = 1.0 + Math.abs(Math.sin(t / 85)) * 0.14
        }

        // Кедергі бұлттар қозғалысы
        clouds.forEach((cl) => {
          cl.position.x = Math.sin(t / 700 * cl.userData.speed + cl.userData.phase) * 5.6
          cl.rotation.y += dt * 1.5
          if (cl.position.distanceTo(player.position) < 1.55) {
            player.position.z = Math.min(6, player.position.z + 2.4)
            haptic(20)
            setEnergy(e => Math.max(20, e - 5))
          }
        })

        // NPC-ге жақындау
        for (const n of npcs) {
          if (!n.userData.rescued && n.position.distanceTo(player.position) < 2.2) {
            paused = true
            window.dispatchEvent(new CustomEvent('adventure_npc', { detail: n.userData.cp }))
            break
          }
        }
      }

      npcs.forEach((n, i) => {
        n.userData.bot.rotation.y += dt * 1.8
        n.userData.bot.position.y = 1.5 + Math.sin(t / 400 + i) * 0.2
      })

      camera.position.lerp(new THREE.Vector3(player.position.x * 0.5, 6.2, player.position.z + 10.5), 0.1)
      camera.lookAt(player.position.x * 0.3, 1.2, player.position.z - 4)
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(loop)

    const onResize = () => {
      renderer.setSize(W(), H())
      camera.aspect = W() / H()
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(el)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      removeEventListener('keydown', kd); removeEventListener('keyup', ku)
      scene.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()) })
      renderer.dispose()
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
    }
  }, [s.pet.color])

  useEffect(() => {
    const onNpc = (e) => {
      setActiveNpc(e.detail)
      setPick(null)
      speak(e.detail.q)
    }
    window.addEventListener('adventure_npc', onNpc)
    return () => window.removeEventListener('adventure_npc', onNpc)
  }, [])

  const answer = (idx) => {
    if (!activeNpc) return
    setPick(idx)
    if (idx === activeNpc.correct) {
      chime('win'); pop()
      apiRef.current.markRescued?.(activeNpc.id)
      const nextCount = rescued + 1
      setRescued(nextCount)
      setEnergy(e => Math.min(100, e + 15))
      reward({ xp: 25, coins: 10, reason: `${activeNpc.npc} құтқарылды` })
      speak(activeNpc.thanks)
      if (nextCount >= CHECKPOINTS.length) {
        fireworks()
        unlock('world3d')
        set(x => ({ ...x, games: { ...x.games, adventure: { done: true } } }))
        setTimeout(() => setWon(true), 900)
      }
    } else {
      chime('bad')
    }
  }

  const closeNpc = () => {
    setActiveNpc(null)
    apiRef.current.pause?.(false)
  }

  const setDir = (k, v) => { ctrlRef.current[k] = v }

  return (
    <div className="card overflow-hidden relative">
      <div
        ref={mountRef}
        className="h-[calc(100dvh-260px)] min-h-[430px] w-full"
        style={{ background: 'radial-gradient(circle at 50% 15%, #2D6685 0%, #122D3B 70%, #091A24 100%)' }}
      />

      {/* Жоғарғы панель */}
      <div className="absolute top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 bg-white/90 backdrop-blur px-3 py-1.5 rounded-full text-xs font-black shadow-md">
          <span>🤖 Құтқарылды: {rescued}/{CHECKPOINTS.length}</span>
        </div>
        <div className="flex items-center gap-2 bg-white/90 backdrop-blur px-3 py-1.5 rounded-full text-xs font-black shadow-md w-44">
          <span>⚡ Энергия</span>
          <Progress value={energy} className="flex-1" />
        </div>
      </div>

      {/* Экрандық джойстик (телефон мен планшет үшін) */}
      <div className="absolute bottom-4 right-4 grid grid-cols-3 gap-1.5 w-32 select-none">
        <div />
        <button
          type="button"
          onPointerDown={() => setDir('up', true)}
          onPointerUp={() => setDir('up', false)}
          onPointerLeave={() => setDir('up', false)}
          className="h-10 rounded-xl bg-white/80 active:bg-sky-500 active:text-white font-black shadow-md"
        >
          ▲
        </button>
        <div />
        <button
          type="button"
          onPointerDown={() => setDir('left', true)}
          onPointerUp={() => setDir('left', false)}
          onPointerLeave={() => setDir('left', false)}
          className="h-10 rounded-xl bg-white/80 active:bg-sky-500 active:text-white font-black shadow-md"
        >
          ◀
        </button>
        <button
          type="button"
          onPointerDown={() => setDir('down', true)}
          onPointerUp={() => setDir('down', false)}
          onPointerLeave={() => setDir('down', false)}
          className="h-10 rounded-xl bg-white/80 active:bg-sky-500 active:text-white font-black shadow-md"
        >
          ▼
        </button>
        <button
          type="button"
          onPointerDown={() => setDir('right', true)}
          onPointerUp={() => setDir('right', false)}
          onPointerLeave={() => setDir('right', false)}
          className="h-10 rounded-xl bg-white/80 active:bg-sky-500 active:text-white font-black shadow-md"
        >
          ▶
        </button>
      </div>

      <div className="absolute bottom-4 left-4 hidden sm:block bg-white/85 backdrop-blur rounded-2xl px-3.5 py-2 text-xs font-semibold max-w-xs shadow">
        🌌 <b>Мақсат:</b> Қызыл дауыл шарларынан айналып өтіп, көпір бойындағы 5 кристалды маякқа жет!
      </div>

      {/* NPC сұрақ модалы */}
      <Modal open={!!activeNpc} onClose={closeNpc} title={activeNpc ? `🤖 ${activeNpc.npc}` : ''}>
        {activeNpc && (
          <div>
            <p className="text-base font-bold bg-sky-50 rounded-2xl p-3.5">«{activeNpc.q}»</p>
            <div className="grid gap-2 mt-3">
              {activeNpc.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={pick === activeNpc.correct}
                  onClick={() => answer(idx)}
                  className={`text-left rounded-2xl p-3 border-2 font-semibold text-sm transition ${
                    pick === null
                      ? 'bg-white border-transparent hover:border-sky-300'
                      : idx === activeNpc.correct && pick === idx
                      ? 'bg-emerald-50 border-emerald-400'
                      : pick === idx
                      ? 'bg-rose-50 border-rose-300'
                      : 'bg-white/60 border-transparent'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            {pick !== null && (
              <p className={`mt-3 font-bold text-sm ${pick === activeNpc.correct ? 'text-emerald-600' : 'text-amber-600'}`}>
                {pick === activeNpc.correct ? activeNpc.thanks : 'Басқа эмпатиялық нұсқаны байқап көр 🤔'}
              </p>
            )}
            {pick === activeNpc.correct && (
              <Button variant="primary" className="w-full mt-4" onClick={closeNpc}>
                Саяхатты жалғастыру →
              </Button>
            )}
          </div>
        )}
      </Modal>

      {/* Жеңіс модалы */}
      <Modal open={won} onClose={() => setWon(false)} title="🎆 Жұлдызды көпір бағындырылды!">
        <div className="text-center py-4">
          <div className="text-6xl">🏆</div>
          <h3 className="text-2xl font-black mt-2">Барлық 5 маяк іске қосылды!</h3>
          <p className="muted text-sm mt-1">Сен қиын жағдайдағы достарға эмпатиямен көмектесіп, шытырман саяхатты толық аяқтадың!</p>
          <Button
            variant="primary"
            className="w-full mt-5"
            onClick={() => {
              setWon(false)
              setRescued(0)
              setEnergy(100)
              apiRef.current.reset?.()
            }}
          >
            Қайта ойнау
          </Button>
        </div>
      </Modal>
    </div>
  )
}
