import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useApp } from '../lib/store'
import { Modal } from '../components/ui'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { PET_COLORS } from '../data/catalog'
import { chime, fireworks, pop } from '../lib/fx'
import { speak } from '../lib/voice'

const QS = {
  joy: { q: 'Досың жарыста жеңді! Не дейсің?', o: ['«Құттықтаймын! Сен көп дайындалдың!»', '«Жай ғана сәттілік қой»', 'Үндемеймін'], c: 0 },
  calm: { q: 'Тыныштықты сақтауға не көмектеседі?', o: ['Баяу терең тыныс', 'Айқайлау', 'Тәтті көп жеу'], c: 0 },
  surprise: { q: 'Сыныптасың кенет сыйлық берді. Не сезінуі мүмкінсің?', o: ['Таңғалу мен қуаныш', 'Тек ашу', 'Ештеңе'], c: 0 },
  anxiety: { q: 'Досың емтиханнан қорқып тұр. Не дейсің?', o: ['«Сен дайындалдың, бірге қайталайық»', '«Сен бәрібір құлайсың»', '«Маған бәрібір»'], c: 0 },
  fear: { q: 'Інің қараңғыдан қорқады. Қалай көмектесесің?', o: ['Шам қосып, қасында отырамын', 'Күлемін', 'Есікті жабамын'], c: 0 },
  disappointment: { q: 'Досың команданы ұтылғаннан кейін көңілсіз. Не айтасың?', o: ['«Сен жақсы ойнадың, келесі жолы бірге жаттығайық»', '«Сен кінәлісің»', '«Қойшы, ойын ғой»'], c: 0 },
  sadness: { q: 'Сыныптасыңның мысығы жоғалды, ол жылап отыр.', o: ['«Қатты қайғырып тұрсың ғой. Бірге іздейік пе?»', '«Жаңасын ал»', 'Көрмеген боламын'], c: 0 },
  anger: { q: 'Ашуың келгенде ең жақсы бірінші қадам?', o: ['Тоқтап, 10-ға дейін санау', 'Бірден айқайлау', 'Затты лақтыру'], c: 0 },
}

export default function World3D() {
  const { s, reward, unlock } = useApp()
  const mount = useRef(null)
  const api = useRef({})
  const dpad = useRef({ x: 0, y: 0 })
  const [q, setQ] = useState(null)
  const [pick, setPick] = useState(null)
  const [got, setGot] = useState(0)
  const [hint, setHint] = useState(true)

  useEffect(() => {
    const el = mount.current
    const W = () => el.clientWidth, H = () => el.clientHeight
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W(), H()); renderer.shadowMap.enabled = true
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0xdff3ff, 30, 70)
    const camera = new THREE.PerspectiveCamera(55, W() / H(), 0.1, 200)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb4a8ff, 1.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(10, 20, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 }); scene.add(sun)

    // Арал
    const island = new THREE.Mesh(new THREE.CylinderGeometry(20, 14, 4, 48), new THREE.MeshStandardMaterial({ color: 0x8fdc7e, roughness: 0.9 }))
    island.position.y = -2; island.receiveShadow = true; scene.add(island)
    const rock = new THREE.Mesh(new THREE.ConeGeometry(14, 10, 48), new THREE.MeshStandardMaterial({ color: 0xb59bff, roughness: 1 }))
    rock.position.y = -9; rock.rotation.x = Math.PI; scene.add(rock)
    // Ағаштар мен бұлттар
    const rand = (a, b) => a + Math.random() * (b - a)
    for (let i = 0; i < 14; i++) {
      const a = rand(0, Math.PI * 2), r = rand(9, 18)
      const t = new THREE.Group()
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6), new THREE.MeshStandardMaterial({ color: 0xa0704a })); trunk.position.y = 0.8
      const top = new THREE.Mesh(new THREE.SphereGeometry(rand(0.9, 1.4), 16, 12), new THREE.MeshStandardMaterial({ color: [0x5fd38d, 0x7ce0a0, 0xff9fc6][i % 3], roughness: 0.8 })); top.position.y = 2.1
      trunk.castShadow = top.castShadow = true; t.add(trunk, top); t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); scene.add(t)
    }
    const clouds = []
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
      for (let j = 0; j < 4; j++) { const p = new THREE.Mesh(new THREE.SphereGeometry(rand(1, 1.8), 12, 10), m); p.position.set(j * 1.4, rand(-0.3, 0.3), rand(-0.5, 0.5)); c.add(p) }
      c.position.set(rand(-30, 30), rand(10, 16), rand(-30, 10)); scene.add(c); clouds.push(c)
    }

    // Робот ойыншы
    const pc = PET_COLORS.find(p => p.id === s.pet.color) || PET_COLORS[0]
    const player = new THREE.Group()
    const bodyMat = new THREE.MeshStandardMaterial({ color: pc.a, roughness: 0.35, metalness: 0.2 })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 0.6, 8, 16), bodyMat); body.position.y = 1.1
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: pc.b, roughness: 0.3 })); head.position.y = 2.4
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.05), new THREE.MeshStandardMaterial({ color: 0x1d1a3a })); screen.position.set(0, 2.4, 0.61)
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x7df9ff })
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), eyeM); e1.position.set(-0.3, 2.47, 0.65)
    const e2 = e1.clone(); e2.position.x = 0.3
    const ant = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), new THREE.MeshStandardMaterial({ color: 0xff6fa8, emissive: 0xff6fa8, emissiveIntensity: 0.6 })); ant.position.y = 3.25
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4), bodyMat); stick.position.y = 3.05
    ;[body, head].forEach(m => (m.castShadow = true))
    player.add(body, head, screen, e1, e2, ant, stick); scene.add(player)

    // Кристалдар
    const crystals = []
    const place = () => { let a, r, p; do { a = rand(0, Math.PI * 2); r = rand(4, 16); p = new THREE.Vector3(Math.cos(a) * r, 1.4, Math.sin(a) * r) } while (crystals.some(c => c.position.distanceTo(p) < 4)); return p }
    EMO_KEYS.forEach(k => {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.75), new THREE.MeshStandardMaterial({ color: EMOTIONS[k].color, emissive: EMOTIONS[k].color, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.3 }))
      m.position.copy(place()); m.castShadow = true; m.userData.k = k; scene.add(m); crystals.push(m)
      const glow = new THREE.PointLight(EMOTIONS[k].color, 4, 5); m.add(glow)
    })

    // Басқару
    const keys = {}
    const kd = (e) => { keys[e.key.toLowerCase()] = true; if (e.key.startsWith('Arrow')) e.preventDefault() }
    const ku = (e) => { keys[e.key.toLowerCase()] = false }
    addEventListener('keydown', kd); addEventListener('keyup', ku)
    const touch = { x: 0, y: 0, on: false, sx: 0, sy: 0 }
    const pd = (e) => { touch.on = true; touch.sx = e.clientX; touch.sy = e.clientY; renderer.domElement.setPointerCapture(e.pointerId) }
    const pm = (e) => { if (!touch.on) return; touch.x = Math.max(-1, Math.min(1, (e.clientX - touch.sx) / 50)); touch.y = Math.max(-1, Math.min(1, (e.clientY - touch.sy) / 50)) }
    const pu = () => { touch.on = false; touch.x = touch.y = 0 }
    renderer.domElement.addEventListener('pointerdown', pd); renderer.domElement.addEventListener('pointermove', pm); renderer.domElement.addEventListener('pointerup', pu); renderer.domElement.addEventListener('pointercancel', pu)
    renderer.domElement.style.touchAction = 'none'

    let paused = false, raf, last = performance.now()
    api.current = { pause: (v) => { paused = v }, collect: (m) => { scene.remove(m); crystals.splice(crystals.indexOf(m), 1) } }
    const camOffset = new THREE.Vector3(0, 7, 11)
    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - last) / 1000); last = t
      if (!paused) {
        let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + touch.x + dpad.current.x
        let dz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + touch.y + dpad.current.y
        const len = Math.hypot(dx, dz)
        if (len > 0.1) {
          dx /= Math.max(1, len); dz /= Math.max(1, len)
          player.position.x += dx * 7 * dt; player.position.z += dz * 7 * dt
          const r = Math.hypot(player.position.x, player.position.z)
          if (r > 18) { player.position.x *= 18 / r; player.position.z *= 18 / r }
          player.rotation.y = Math.atan2(dx, dz)
          body.position.y = 1.1 + Math.abs(Math.sin(t / 90)) * 0.15
        }
        for (const c of crystals) {
          if (c.position.distanceTo(new THREE.Vector3(player.position.x, 1.4, player.position.z)) < 1.6) { paused = true; window.dispatchEvent(new CustomEvent('crystal', { detail: c })); break }
        }
      }
      crystals.forEach((c, i) => { c.rotation.y += dt * 1.5; c.position.y = 1.4 + Math.sin(t / 500 + i) * 0.3 })
      clouds.forEach((c, i) => { c.position.x += dt * (0.5 + i * 0.1); if (c.position.x > 40) c.position.x = -40 })
      ant.material.emissiveIntensity = 0.4 + Math.sin(t / 200) * 0.3
      camera.position.lerp(player.position.clone().add(camOffset), 0.08)
      camera.lookAt(player.position.x, 1.5, player.position.z)
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(loop)
    const onResize = () => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix() }
    const ro = new ResizeObserver(onResize); ro.observe(el)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect()
      removeEventListener('keydown', kd); removeEventListener('keyup', ku)
      scene.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()) })
      renderer.dispose(); el.removeChild(renderer.domElement)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const f = (e) => { const k = e.detail.userData.k; setQ({ k, mesh: e.detail, ...QS[k] }); setPick(null); setHint(false); speak(QS[k].q) }
    window.addEventListener('crystal', f)
    return () => window.removeEventListener('crystal', f)
  }, [])

  const answer = (i) => {
    setPick(i)
    if (i === q.c) {
      chime('win'); pop()
      api.current.collect(q.mesh)
      const n = got + 1; setGot(n)
      reward({ xp: 15, coins: 6, reason: `${EMOTIONS[q.k].kk} кристалы` })
      if (n === 5) { unlock('world3d'); fireworks() }
      if (n === EMO_KEYS.length) speak('Сен барлық кристалдарды жинадың! Сен эмоциялар шеберісің!')
    } else chime('bad')
  }
  const close = () => {
    if (pick !== q?.c) { q.mesh.position.x += 3; q.mesh.position.z += 3 }
    setQ(null); api.current.pause(false)
  }

  return (
    <div className="card overflow-hidden relative">
      <div ref={mount} className="h-[calc(100dvh-270px)] min-h-[420px] w-full" style={{ background: 'linear-gradient(#a8dcff, #E9F6FF)' }} />
      <div className="absolute top-3 left-3 flex gap-2">
        <span className="chip !bg-white/90">💎 {got}/{EMO_KEYS.length}</span>
      </div>
      {hint && <div className="absolute bottom-4 left-4 card !bg-white/90 p-3 text-sm max-w-xs hidden sm:block">🎮 <b>Басқару:</b> WASD / бағыт пернелері немесе экранды саусақпен сүйре. Кристалға жақында — эмоция сұрағы шығады!</div>}

      {/* Mobile Touch D-Pad */}
      <div className="absolute bottom-4 right-4 grid grid-cols-3 gap-1.5 w-32 h-32 select-none">
        <div />
        <button
          onPointerDown={() => { dpad.current.y = -1; setHint(false) }}
          onPointerUp={() => { dpad.current.y = 0 }}
          onPointerLeave={() => { dpad.current.y = 0 }}
          className="rounded-xl bg-white/80 hover:bg-white text-sky-900 font-black grid place-items-center shadow border border-sky-200 active:scale-95"
        >▲</button>
        <div />
        <button
          onPointerDown={() => { dpad.current.x = -1; setHint(false) }}
          onPointerUp={() => { dpad.current.x = 0 }}
          onPointerLeave={() => { dpad.current.x = 0 }}
          className="rounded-xl bg-white/80 hover:bg-white text-sky-900 font-black grid place-items-center shadow border border-sky-200 active:scale-95"
        >◀</button>
        <div className="rounded-xl bg-white/50 grid place-items-center text-xs text-sky-700 font-black">3D</div>
        <button
          onPointerDown={() => { dpad.current.x = 1; setHint(false) }}
          onPointerUp={() => { dpad.current.x = 0 }}
          onPointerLeave={() => { dpad.current.x = 0 }}
          className="rounded-xl bg-white/80 hover:bg-white text-sky-900 font-black grid place-items-center shadow border border-sky-200 active:scale-95"
        >▶</button>
        <div />
        <button
          onPointerDown={() => { dpad.current.y = 1; setHint(false) }}
          onPointerUp={() => { dpad.current.y = 0 }}
          onPointerLeave={() => { dpad.current.y = 0 }}
          className="rounded-xl bg-white/80 hover:bg-white text-sky-900 font-black grid place-items-center shadow border border-sky-200 active:scale-95"
        >▼</button>
        <div />
      </div>

      <Modal open={!!q} onClose={close} title={q ? `${EMOTIONS[q.k].emoji} ${EMOTIONS[q.k].kk} кристалы` : ''}>
        {q && <>
          <p className="text-lg font-semibold">{q.q}</p>
          <div className="grid gap-2 mt-3">{q.o.map((o, i) => <button key={i} disabled={pick === q.c} onClick={() => answer(i)} className={`text-left rounded-2xl p-3 border-2 font-semibold ${pick === null ? 'bg-white border-transparent hover:border-sky-300' : i === q.c && pick === i ? 'bg-emerald-50 border-emerald-400' : pick === i ? 'bg-rose-50 border-rose-300' : 'bg-white border-transparent'}`}>{o}</button>)}</div>
          {pick !== null && <p className={`mt-3 font-bold ${pick === q.c ? 'text-emerald-600' : 'text-amber-600'}`}>{pick === q.c ? 'Дұрыс! Кристалл жиналды 💎' : 'Тағы ойланып көр 🤔'}</p>}
          <button className="btn btn-primary w-full mt-4" onClick={close}>{pick === q.c ? 'Саяхатты жалғастыру →' : 'Кейінірек'}</button>
        </>}
      </Modal>
    </div>
  )
}
