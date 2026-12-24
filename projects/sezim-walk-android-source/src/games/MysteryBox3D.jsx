// 64-блок: Құпия сандық (12-eq-games-11) — ұшқан тас аралдар: бірінде руна-шеңберлі алаңда Airi, екіншісінде
// кристалл-панельді алтын сандық (жүрек құлпы). Сандық сілкініп ашылады, ішінен жарық пен кристалдар ұшады,
// «Бүгінгі тапсырма» карточкасында эмоциялық тапсырма шығады (тыныс жаттығуы / іс / сұрақ) — орында, сыйлық ал.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, Play, Pause, Volume2, VolumeX, Wind, Heart, HelpCircle, Check, RotateCcw, Sparkles } from 'lucide-react'
import { useApp } from '../lib/store'
import { levelFromXp, xpForLevel } from '../lib/emotions'
import { MYSTERY } from '../data/content'
import { speak } from '../lib/voice'
import { uiSound, chime, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Island, Float, Cloud, Sparkle, Coin } from '../three/library/Props'
import { TreeMini, PortalMini, WaterfallMini } from '../three/library/WorldMap3D'
import { Flower } from '../three/library/Calm3D'
import { LevelGem } from '../three/library/Ach3D'
import { canvasTex } from '../three/library/PetRoom3D'
import { toy, gold, crystal, glowTex, heartGeom, veil } from '../three/library/materials'

const REWARD = 30
const ICON = { breath: Wind, task: Heart, quiz: HelpCircle }
const today = () => new Date().toISOString().slice(0, 10)

// ---------------- 3D ----------------
const skyTex = () => canvasTex('mb-sky', 64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#93B8FF'); gr.addColorStop(0.5, '#C9DBFF'); gr.addColorStop(1, '#DFF2FF'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
const runeTex = () => canvasTex('mb-rune', 1024, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.font = '700 74px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = '#5FE8FF'; g.shadowBlur = 18; g.fillStyle = '#E9FDFF'
  ;['◎', 'A', '7', '◇', '◎', 'Ж', '△', '◇', 'A', '7'].forEach((c, i) => g.fillText(c, 50 + i * 102, h / 2))
})
const facetTex = () => canvasTex('mb-facet', 256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#D8EFFF'); gr.addColorStop(0.5, '#96D6FF'); gr.addColorStop(1, '#6CBEF0'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  const tri = (pts, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach(q => g.lineTo(...q)); g.closePath(); g.fill() }
  tri([[0, 0], [w * 0.6, 0], [w * 0.25, h * 0.45]], 'rgba(255,255,255,.35)'); tri([[w, h * 0.3], [w, h], [w * 0.55, h * 0.7]], 'rgba(255,255,255,.22)')
  tri([[0, h], [w * 0.4, h * 0.55], [w * 0.7, h]], 'rgba(80, 166, 220,.35)'); tri([[w * 0.6, 0], [w, 0], [w, h * 0.3], [w * 0.55, h * 0.45]], 'rgba(200,240,255,.35)')
  g.fillStyle = 'rgba(255,255,255,.9)'; [[60, 40], [190, 150], [120, 200]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill() })
})
function RockIsland({ r = 3, h = 2.2, ...p }) {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(r, r * 0.35, h, 14, 4); const pos = g.attributes.position
    let seed = Math.round(r * 100); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < h / 2 - 0.01) { const k = 0.85 + rnd() * 0.3; pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); pos.setY(i, y - rnd() * 0.25) } }
    g.computeVertexNormals(); return g
  }, [r, h])
  return (
    <group {...p}>
      <mesh geometry={geo} position-y={-h / 2} material={toy('#A2BAC8', { roughness: 0.85, clearcoat: 0, flatShading: true })} />
      <mesh position-y={0.02}><cylinderGeometry args={[r * 1.0, r * 1.0, 0.12, 28]} /><meshStandardMaterial color="#B0C8D6" roughness={0.8} flatShading /></mesh>
      {Array.from({ length: 10 }, (_, i) => { const a = i * 0.63, rr = r * (0.8 + (i % 3) * 0.06); return <mesh key={i} position={[Math.cos(a) * rr, 0.08, Math.sin(a) * rr]} scale={[0.32, 0.12, 0.26]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={i % 2 ? '#8FCF7A' : '#A6DC8E'} roughness={0.9} /></mesh> })}
    </group>
  )
}
function RuneRing({ r = 3.05, y = -0.35 }) {
  const ring = useRef()
  useFrame(({ clock }) => { if (ring.current) ring.current.rotation.y = clock.elapsedTime * 0.25 })
  return (
    <group position-y={y}>
      <mesh rotation-x={-Math.PI / 2}><torusGeometry args={[r, 0.035, 8, 120]} /><meshStandardMaterial color="#CFFBFF" emissive="#4FE0FF" emissiveIntensity={2.2} toneMapped={false} /></mesh>
      <mesh ref={ring}><cylinderGeometry args={[r + 0.02, r + 0.02, 0.45, 96, 1, true]} /><meshBasicMaterial map={runeTex()} transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    </group>
  )
}
function Chest({ open, shake }) {
  const lid = useRef(), root = useRef(), beam = useRef(), gems = useRef()
  const panel = useMemo(() => new THREE.MeshPhysicalMaterial({ map: facetTex(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.8, iridescenceIOR: 1.5, emissive: '#55B0E8', emissiveIntensity: 0.12, side: THREE.DoubleSide }), [])
  const g = gold()
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (lid.current) lid.current.rotation.x += ((open ? -1.75 : 0) - lid.current.rotation.x) * (1 - Math.exp(-dt * 4))
    if (root.current) { root.current.rotation.z = shake ? Math.sin(t * 40) * 0.05 : 0; root.current.position.y = shake ? Math.abs(Math.sin(t * 20)) * 0.08 : 0 }
    if (beam.current) { const o = open ? 0.18 + Math.sin(t * 3) * 0.04 : 0; beam.current.material.opacity += (o - beam.current.material.opacity) * 0.08 }
    if (gems.current) gems.current.children.forEach((c, i) => { const k = open ? 1 : 0; c.position.y += ((1.6 + i * 0.55 + Math.sin(t * 1.5 + i) * 0.15) * k + 0.4 * (1 - k) - c.position.y) * 0.05; c.rotation.y = t * (0.8 + i * 0.2); c.visible = c.position.y > 0.6 })
  })
  const W = 2.9, H = 1.5, D = 1.9
  const frame = (w, h, d, pos) => <mesh position={pos} material={g}><boxGeometry args={[w, h, d]} /></mesh>
  return (
    <group ref={root}>
      {/* Корпус: кристалл панельдер + алтын жиектер */}
      <mesh position-y={H / 2} material={panel}><boxGeometry args={[W, H, D]} /></mesh>
      {[-1, 1].map(sx => [-1, 1].map(sz => <group key={`${sx}${sz}`}>{frame(0.18, H + 0.06, 0.18, [sx * W / 2, H / 2, sz * D / 2])}</group>))}
      {frame(W + 0.16, 0.16, D + 0.16, [0, 0.06, 0])}{frame(W + 0.16, 0.14, D + 0.16, [0, H, 0])}
      {[-0.55, 0.55].map(x => <group key={x}>{frame(0.12, H, 0.06, [x * W / 2 * 1.3, H / 2, D / 2 + 0.03])}</group>)}
      {/* Жүрек құлпы */}
      <group position={[0, H * 0.62, D / 2 + 0.12]}>
        <mesh geometry={heartGeom(0.12, 0.06)} scale={0.62} material={g} position-y={-0.08} />
        <mesh geometry={heartGeom(0.05, 0.03)} scale={0.44} position={[0, -0.04, 0.1]}><meshStandardMaterial color="#8FF0E0" emissive="#3FD8C0" emissiveIntensity={0.6} /></mesh>
        {[-0.09, 0.09].map(x => <mesh key={x} position={[x, 0.02, 0.17]} rotation-z={Math.PI}><torusGeometry args={[0.04, 0.012, 6, 12, Math.PI]} /><meshBasicMaterial color="#1F5E62" /></mesh>)}
        <mesh position={[0, -0.07, 0.17]}><torusGeometry args={[0.06, 0.012, 6, 14, Math.PI]} /><meshBasicMaterial color="#1F5E62" /></mesh>
      </group>
      {/* Қақпақ (артқы жиектен ашылады) */}
      <group ref={lid} position={[0, H, -D / 2]}>
        <group position={[0, 0, D / 2]}>
          <mesh rotation-z={Math.PI / 2} material={panel}><cylinderGeometry args={[D / 2, D / 2, W, 32, 1, false, 0, Math.PI]} /></mesh>
          {[-1, -0.33, 0.33, 1].map(x => <mesh key={x} position-x={x * W / 2} rotation-z={Math.PI / 2} material={g}><cylinderGeometry args={[D / 2 + 0.05, D / 2 + 0.05, 0.16, 32, 1, true, 0, Math.PI]} /></mesh>)}
          {frame(W + 0.16, 0.14, 0.16, [0, 0, D / 2])}
        </group>
      </group>
      {/* Жарық пен ұшқан кристалдар */}
      <mesh ref={beam} position-y={H + 1.6} material={veil('#DDF1FF', 0, true)}><cylinderGeometry args={[1.5, 0.9, 2.6, 40, 1, true]} /></mesh>
      <group ref={gems}>
        {[[-0.7, 0.1, '#B6E2FF'], [0.6, 0.2, '#B9D8FF'], [0.0, -0.2, '#C6E5FF'], [-1.2, 0.3, '#C9F0FF']].map(([x, z, c], i) => <mesh key={i} position={[x, 0.4, z]} scale={[0.22, 0.34, 0.22]} material={crystal(c, '#ffffff', { emissiveIntensity: 0.4 })}><octahedronGeometry args={[1, 0]} /></mesh>)}
      </group>
      <sprite position-y={H + 0.5} scale={open ? 4 : 2.6}><spriteMaterial map={glowTex()} color={open ? '#CFEFFF' : '#C6E8FF'} transparent opacity={open ? 0.5 : 0.3} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
function Sky({ open, shake, onChest, done }) {
  return (
    <>
      <directionalLight position={[-5, 9, 6]} intensity={1.1} color="#FFF4E6" />
      <mesh position={[0, 5, -30]}><planeGeometry args={[140, 60]} /><meshBasicMaterial map={skyTex()} toneMapped={false} /></mesh>
      <Cloud position={[-12, -4.5, -10]} scale={4} /><Cloud position={[9, -5, -8]} scale={4.6} tint="#E6ECFF" /><Cloud position={[2, 9, -22]} scale={3} /><Cloud position={[-4, -6, 2]} scale={3.6} />
      {/* Фон: руина-портал пен сарқырама */}
      <Float amp={0.12} speed={0.4} position={[-9.5, 3.2, -10]}>
        <RockIsland r={3.4} h={4} />
        <PortalMini position={[-0.4, 0.1, -0.6]} scale={1.5} />
        <WaterfallMini position={[1.2, -2.2, 3.2]} scale={[2.2, 2.4, 1]} />
      </Float>
      <Float amp={0.1} speed={0.5} phase={2} position={[-5.6, 0.8, -14]}><RockIsland r={1.6} h={2} /></Float>
      <Float amp={0.1} speed={0.6} phase={1} position={[5.5, -5.5, -6]}><RockIsland r={1.0} h={1.2} /></Float>
      <TreeMini position={[12.5, 1.5, -10]} scale={2.4} />
      {/* Робот аралы */}
      <group position={[-4.6, -2.7, 1.4]}>
        <RockIsland r={3.0} h={2.6} />
        <RuneRing r={3.05} y={-0.4} />
        {[[-2.1, 0.8, '#8CC5F0'], [-1.5, 1.6, '#A8CDF0'], [1.8, 1.4, '#A0D0F5'], [2.2, 0.3, '#B8D6F5']].map(([x, z, c], i) => <Flower key={i} position={[x, 0.1, z]} scale={0.32} color={c} />)}
        <group position={[0.2, 0.08, 0.2]} rotation-y={0.55}><Robot pose={done ? 'cheer' : open ? 'wave' : 'invite'} face="joy" shadow={false} scale={1.35} /></group>
      </group>
      {/* Сандық аралы */}
      <group position={[0.9, -1.6, -0.8]}>
        <RockIsland r={3.1} h={2.4} />
        <mesh position={[0, -0.2, 0]} rotation-x={-Math.PI / 2}><torusGeometry args={[3.15, 0.03, 8, 100, Math.PI]} /><meshStandardMaterial color="#CFFBFF" emissive="#4FE0FF" emissiveIntensity={2} toneMapped={false} /></mesh>
        {[[-2.2, 1.2], [2.0, 1.0]].map(([x, z], i) => <Flower key={i} position={[x, 0.1, z]} scale={0.28} color="#A8CDF0" />)}
        <group position={[0.1, 0.06, 0]} rotation-y={-0.3} scale={1.45} onClick={(e) => { e.stopPropagation(); onChest() }}><Chest open={open} shake={shake} /></group>
      </group>
      <Sparkle position={[0.4, 3.2, 1]} scale={0.14} /><Sparkle position={[4.8, 3.4, 0]} scale={0.1} phase={2} color="#FFE08A" /><Sparkle position={[-1, 1.5, 2]} scale={0.08} phase={1} />
    </>
  )
}

// ---------------- UI ----------------
function Breath({ onDone, paused }) {
  const [phase, setPhase] = useState({ n: 0, inhale: true, left: 4 })
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => setPhase(p => {
      if (p.left > 1) return { ...p, left: p.left - 1 }
      if (p.inhale) return { ...p, inhale: false, left: 6 }
      if (p.n + 1 >= 3) { clearInterval(t); setTimeout(onDone, 300); return { ...p, left: 0 } }
      return { n: p.n + 1, inhale: true, left: 4 }
    }), 1000)
    return () => clearInterval(t)
  }, [paused]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mb-breath">
      <motion.div className="mb-orb" animate={{ scale: phase.inhale ? 1.25 : 0.8 }} transition={{ duration: phase.inhale ? 4 : 6, ease: 'easeInOut' }}><b>{phase.left}</b></motion.div>
      <p>{phase.inhale ? 'Дем ал…' : 'Баяу шығар…'} <small>{Math.min(phase.n + 1, 3)}/3</small></p>
    </div>
  )
}
export default function MysteryBox3D() {
  const { s, set, reward } = useApp()
  const [stage, setStage] = useState('closed')   // closed | shaking | open | doing | done
  const [item, setItem] = useState(null)
  const [pick, setPick] = useState(null)
  const [voice, setVoice] = useState(true)
  const [paused, setPaused] = useState(false)
  const lvl = levelFromXp(s.xp), cur = s.xp - xpForLevel(lvl), need = xpForLevel(lvl + 1) - xpForLevel(lvl)
  const claimed = s.games?.mystery?.date === today()
  const say = (t) => { if (voice) speak(t) }

  const openChest = () => {
    if (stage !== 'closed') return
    setStage('shaking'); uiSound('tap')
    setTimeout(() => {
      const list = MYSTERY.filter(m => m !== item)
      const it = list[Math.floor(Math.random() * list.length)]
      setItem(it); setPick(null); setStage('open'); chime('win'); say(it.text)
    }, 1300)
  }
  const finish = () => {
    setStage('done'); fireworks(); say('Керемет! Тапсырма орындалды!')
    if (!claimed) { reward({ xp: 25, coins: REWARD, reason: 'Құпия сандық' }); set(x => ({ ...x, games: { ...x.games, mystery: { date: today() } } })) }
    else reward({ xp: 5, reason: 'Құпия сандық (жаттығу)' })
  }
  const again = () => { setStage('closed'); setItem(null); setPick(null); uiSound('tap') }
  const Icon = item ? ICON[item.type] || Sparkles : Sparkles

  return (
    <div className="mb">
      <style>{CSS}</style>
      <a href="#/games" className="mb-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="mb-head">
        <Slot className="mb-ico" camera={{ position: [0.6, 1.6, 6.4], fov: 30 }} target={[0, 1.0, 0]} label="Сандық белгішесі"><group rotation-y={-0.5} scale={0.95}><Chest open={false} shake={false} /></group></Slot>
        <h1>Құпия сандық</h1>
        <div className="mb-lvl">
          <Slot className="mb-gem" camera={{ position: [0, 0, 3.4], fov: 30 }} target={[0, 0, 0]}><LevelGem /></Slot>
          <div className="mb-lv"><b>{lvl}-деңгей</b><i><em style={{ width: `${Math.min(100, (cur / need) * 100)}%` }} /></i></div>
          <small>{cur} / {need} XP</small>
          <span className="mb-sep" />
          <Slot className="mb-coin" camera={{ position: [0, 0, 3], fov: 30 }} target={[0, 0, 0]}><Coin /></Slot>
          <b className="mb-coins">{s.coins}</b>
        </div>
        <button className="mb-round" onClick={() => { setVoice(v => !v); try { speechSynthesis.cancel() } catch { /* жоқ */ } }} aria-label={voice ? 'Дыбысты өшіру' : 'Дыбысты қосу'}>{voice ? <Volume2 strokeWidth={2.2} /> : <VolumeX strokeWidth={2.2} />}</button>
        <button className="mb-round" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Жалғастыру' : 'Кідірту'}>{paused ? <Play strokeWidth={2.4} /> : <Pause strokeWidth={2.6} />}</button>
      </div>

      <section className="mb-panel">
        <CardScene className="mb-3d" camera={{ position: [0, 1.6, 14.5], fov: 38 }} target={[0.2, 0.6, 0]} lights={{ intensity: 0.95, env: 0.6 }} label="Ұшқан аралдар: Airi мен алтын құпия сандық">
          <Sky open={['open', 'doing', 'done'].includes(stage)} shake={stage === 'shaking'} done={stage === 'done'} onChest={openChest} />
        </CardScene>
        {stage === 'closed' && <motion.button className="mb-tap" onClick={openChest} initial={{ opacity: 0 }} animate={{ opacity: 1, y: [0, -6, 0] }} transition={{ y: { repeat: Infinity, duration: 1.6 } }}><Sparkles strokeWidth={2.2} />Сандықты басып аш</motion.button>}

        <aside className="mb-card">
          <h3>Бүгінгі тапсырма</h3>
          <div className="mb-inner">
            <AnimatePresence mode="wait">
              {stage === 'closed' || stage === 'shaking' ? (
                <motion.div key="c" className="mb-st" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <span className="mb-oct"><Sparkles strokeWidth={2} /></span>
                  <p>{stage === 'shaking' ? 'Сандық ашылып жатыр…' : 'Сандықтың ішінде бүгінгі эмоциялық тапсырма жасырынған.'}</p>
                  <span className="mb-rew"><i />{claimed ? 'Бүгін алынды' : `+${REWARD}`}</span>
                  <button className="mb-go" onClick={openChest} disabled={stage === 'shaking'}>Ашу<Play strokeWidth={0} fill="currentColor" /></button>
                </motion.div>
              ) : stage === 'open' ? (
                <motion.div key="o" className="mb-st" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                  <span className="mb-oct"><Icon strokeWidth={2} /></span>
                  <p>{item.text}</p>
                  <span className="mb-rew"><i />{claimed ? '+5 XP' : `+${REWARD}`}</span>
                  <button className="mb-go" onClick={() => { setStage('doing'); uiSound('tap') }}>Бастау<Play strokeWidth={0} fill="currentColor" /></button>
                </motion.div>
              ) : stage === 'doing' ? (
                <motion.div key="d" className="mb-st" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {item.type === 'breath' ? <Breath onDone={finish} paused={paused} />
                    : item.type === 'quiz' ? <>
                      <p className="mb-q">{item.text}</p>
                      <div className="mb-opts">{item.options.map((o, k) => <button key={k} disabled={pick === item.correct} className={pick === k ? (k === item.correct ? 'ok' : 'no') : ''} onClick={() => { setPick(k); if (k === item.correct) { chime('ok'); setTimeout(finish, 700) } else chime('bad') }}>{o}</button>)}</div>
                    </> : <>
                      <span className="mb-oct"><Icon strokeWidth={2} /></span>
                      <p>{item.text}</p>
                      <button className="mb-go" onClick={finish}><Check strokeWidth={3} />Орындадым</button>
                    </>}
                </motion.div>
              ) : (
                <motion.div key="f" className="mb-st" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                  <span className="mb-oct ok"><Check strokeWidth={3} /></span>
                  <p>Жарайсың! {claimed ? 'Бүгінгі сыйлық есептелді.' : ''}</p>
                  <span className="mb-rew"><i />+{REWARD}</span>
                  <button className="mb-go" onClick={again}><RotateCcw strokeWidth={2.4} />Тағы ашу</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>
      </section>
    </div>
  )
}

const CSS = `
.mb { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.mb-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(10 * var(--u)); margin: calc(-32 * var(--u)) 0 0 calc(18 * var(--u)); font-size: calc(21 * var(--u)); color: #2282B8; font-weight: 500; } .mb-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.mb-head { display: flex; align-items: center; gap: calc(16 * var(--u)); margin: calc(18 * var(--u)) 0 0 calc(10 * var(--u)); }
.mb-ico { width: calc(84 * var(--u)); height: calc(84 * var(--u)); }
.mb-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(50 * var(--u)); color: #12242E; white-space: nowrap; }
.mb-lvl { margin-left: calc(40 * var(--u)); display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(84 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(14 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.7); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 12px 30px -20px rgba(50, 141, 190,.5); }
.mb-gem { width: calc(70 * var(--u)); height: calc(70 * var(--u)); } .mb-coin { width: calc(50 * var(--u)); height: calc(50 * var(--u)); }
.mb-lv b { font-size: calc(21 * var(--u)); font-weight: 700; color: #12242E; } .mb-lv i { display: block; width: calc(170 * var(--u)); height: calc(12 * var(--u)); margin-top: 6px; border-radius: 999px; background: #DCEDF8; overflow: hidden; } .mb-lv em { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #3EADF0, #7BCCFF); }
.mb-lvl small { white-space: nowrap; align-self: flex-end; margin-bottom: calc(20 * var(--u)); font-size: calc(16 * var(--u)); color: #2F95CF; font-weight: 500; } .mb-sep { width: 1.5px; height: calc(44 * var(--u)); background: #D8E9F4; margin: 0 calc(8 * var(--u)); } .mb-coins { font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; }
.mb-round { flex: none; width: calc(62 * var(--u)); height: calc(62 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #2F95CF; background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 10px 24px -16px rgba(50, 141, 190,.6); } .mb-round + .mb-round { margin-left: calc(4 * var(--u)); } .mb-lvl + .mb-round { margin-left: calc(10 * var(--u)); } .mb-round svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.mb-panel { position: relative; margin-top: calc(20 * var(--u)); height: calc(740 * var(--u)); border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #A9C6FF, #DCF1FF); border: 3px solid rgba(255,255,255,.9); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 146, 190,.5); }
.mb-tap { position: absolute; z-index: 2; left: calc(390 * var(--u)); bottom: calc(40 * var(--u)); display: inline-flex; align-items: center; gap: 8px; padding: calc(12 * var(--u)) calc(22 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); color: #2F95CF; font-weight: 700; font-size: calc(18 * var(--u)); backdrop-filter: blur(8px); box-shadow: 0 10px 24px -14px rgba(50, 141, 190,.6); } .mb-tap svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
.mb-card { position: absolute; z-index: 2; right: calc(18 * var(--u)); top: calc(126 * var(--u)); width: calc(372 * var(--u)); padding: calc(26 * var(--u)) calc(16 * var(--u)) calc(16 * var(--u)); border-radius: calc(34 * var(--u)); background: rgba(255,255,255,.5); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(14px); box-shadow: 0 20px 50px -30px rgba(50, 141, 190,.6); }
.mb-card h3 { margin: 0; text-align: center; font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; }
.mb-inner { margin-top: calc(18 * var(--u)); padding: calc(18 * var(--u)) calc(16 * var(--u)) calc(22 * var(--u)); border-radius: calc(28 * var(--u)); background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); min-height: calc(340 * var(--u)); display: grid; }
.mb-st { display: flex; flex-direction: column; align-items: center; text-align: center; gap: calc(14 * var(--u)); }
.mb-oct { width: calc(104 * var(--u)); height: calc(104 * var(--u)); display: grid; place-items: center; color: #57B7F0; clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%); background: linear-gradient(160deg, #EEF8FF, #B4E2FF 60%, #8BCCF5); filter: drop-shadow(0 8px 14px rgba(80, 168, 220,.4)); } .mb-oct svg { width: 52%; height: 52%; } .mb-oct.ok { color: #fff; background: linear-gradient(160deg, #A6F5D8, #2FCB98); }
.mb-st p { margin: 0; font-size: calc(22 * var(--u)); line-height: 1.35; font-weight: 500; color: #12242E; }
.mb-rew { display: inline-flex; align-items: center; gap: calc(12 * var(--u)); height: calc(52 * var(--u)); padding: 0 calc(22 * var(--u)) 0 calc(12 * var(--u)); border-radius: 999px; background: #FFF4DA; font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; } .mb-rew i { width: calc(36 * var(--u)); height: calc(36 * var(--u)); border-radius: 50%; background: radial-gradient(circle at 35% 30%, #FFE68A, #F5B21E 70%); box-shadow: inset 0 -2px 0 rgba(160,90,0,.35); }
.mb-go { display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); width: 100%; height: calc(64 * var(--u)); border-radius: calc(22 * var(--u)); color: #fff; font-size: calc(28 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); } .mb-go:disabled { opacity: .7; } .mb-go svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.mb-breath { display: flex; flex-direction: column; align-items: center; gap: calc(18 * var(--u)); padding: calc(10 * var(--u)) 0; } .mb-orb { width: calc(150 * var(--u)); height: calc(150 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 40% 35%, #F2FBFF, #9FDCFF 55%, #7BA8FF); box-shadow: 0 0 40px rgba(120,190,255,.7); } .mb-orb b { font-size: calc(44 * var(--u)); color: #fff; text-shadow: 0 2px 6px rgba(40,80,160,.4); }
.mb-breath small { color: #859AA6; font-weight: 600; }
.mb-q { font-size: calc(20 * var(--u)) !important; } .mb-opts { display: flex; flex-direction: column; gap: 8px; width: 100%; } .mb-opts button { padding: calc(10 * var(--u)) calc(14 * var(--u)); border-radius: calc(14 * var(--u)); background: #fff; border: 1.5px solid #DEEFFA; font-size: calc(16 * var(--u)); text-align: left; color: #273B46; } .mb-opts button.ok { background: #E3F8EF; border-color: #2FCB98; } .mb-opts button.no { background: #FFE9EE; border-color: #F07A95; }
@media (max-width: 1023px) {
  .mb { --u: 1px; } .mb-back { margin: 4px 0 0; font-size: 14px; } .mb-head { flex-wrap: wrap; gap: 8px; margin: 8px 0 0; } .mb-ico { width: 52px; height: 52px; } .mb-head h1 { font-size: 24px; }
  .mb-lvl { order: 3; margin-left: 0; flex: 1; height: 54px; gap: 6px; padding: 0 10px 0 4px; border-radius: 20px; } .mb-gem { width: 44px; height: 44px; } .mb-coin { width: 32px; height: 32px; } .mb-lv b { font-size: 14px; } .mb-lv i { width: 70px; } .mb-lvl small { display: none; } .mb-coins { font-size: 16px; }
  .mb-round { order: 2; width: 40px; height: 40px; } .mb-head h1 + .mb-lvl ~ .mb-round { margin-left: 0; } .mb-round svg { width: 18px; height: 18px; } .mb-round:first-of-type { margin-left: auto; }
  .mb-panel { height: auto; display: flex; flex-direction: column; padding: 380px 10px 12px; border-radius: 24px; } .mb-3d { bottom: auto !important; height: 420px; }
  .mb-tap { left: 0; right: 0; margin: 0 auto; width: fit-content; bottom: auto; top: 330px; font-size: 13px; padding: 8px 14px; }
  .mb-card { position: relative; right: auto; top: auto; width: auto; padding: 14px 12px 12px; border-radius: 24px; background: rgba(255,255,255,.8); } .mb-card h3 { font-size: 20px; } .mb-inner { min-height: 0; padding: 14px; } .mb-oct { width: 72px; height: 72px; } .mb-st p { font-size: 16px; } .mb-rew { height: 40px; font-size: 18px; } .mb-rew i { width: 26px; height: 26px; } .mb-go { height: 50px; font-size: 19px; } .mb-orb { width: 110px; height: 110px; } .mb-orb b { font-size: 32px; } .mb-opts button { font-size: 14px; }
}
`
