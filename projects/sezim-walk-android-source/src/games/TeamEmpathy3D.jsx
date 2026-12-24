// 65-блок: Топтық эмпатия (12-eq-games-12) — 3D бақ алаңы: глициния перголасы, колонналар, ту, тұғырда екі
// жартыдан құралған кристалл пазл-жүрек (қадамдар орындалған сайын жақындап, соңында бірігеді), отырған Airi,
// жапсырмалы тақта. Аяру мен Әли (серіктес) қадамдарды бөліп алып орындайды, ортақ ұпай жиналады.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronDown, Gamepad2, Users, Target, Trophy, Check, Send, Plus, Hand, Ear, HeartHandshake, ScrollText, MessageCircle, HandHeart, X, Loader2, MousePointer2, TrendingUp } from 'lucide-react'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { uiSound, chime, fireworks } from '../lib/fx'
import { Avatar } from '../components/ui'
import Markdown from '../components/Markdown'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Sparkle, Float, Coin } from '../three/library/Props'
import { Flower } from '../three/library/Calm3D'
import { BookStack } from '../three/library/PlayRoom3D'
import { canvasTex } from '../three/library/PetRoom3D'
import { toy, crystal, glowTex, slab } from '../three/library/materials'

const ME = 'Аяру', MATE = 'Әли'
const MISSIONS = [
  { title: 'Жаңа оқушыға қолдау жоспары', steps: [
    { kk: 'Қарсы алу', icon: Hand, q: 'Бірінші күні оны қалай қарсы аламыз?', mate: 'Сабақ алдында есік алдында күтіп, мектепті аралатамын.' },
    { kk: 'Тыңдау', icon: Ear, q: 'Оның қызығушылықтарын қалай білеміз?', mate: 'Үзілісте не ұнайтынын сұрап, мұқият тыңдаймыз.' },
    { kk: 'Бірге ойнау', icon: Gamepad2, q: 'Үзілісте қандай ойынға шақырамыз?', mate: 'Футбол мен үстел ойынына шақырамыз, командаға қосамыз.' }] },
  { title: 'Ренжіскен достарды татуластыру', steps: [
    { kk: 'Тыңдау', icon: Ear, q: 'Екі жақты қалай тыңдаймыз?', mate: 'Әрқайсысымен жеке сөйлесіп, бөлмей тыңдаймыз.' },
    { kk: 'Кешірім', icon: HeartHandshake, q: 'Кешірім сұрауға қалай көмектесеміз?', mate: '«Мен» хабарламасымен сөйлеуді бірге жаттықтырамыз.' },
    { kk: 'Ортақ ереже', icon: ScrollText, q: 'Енді ұрыспау үшін қандай ереже қоямыз?', mate: 'Ашуланса — 10-ға дейін санап, кейін сөйлесу.' }] },
  { title: 'Мұңайған сыныптасқа көмек', steps: [
    { kk: 'Сұрау', icon: MessageCircle, q: 'Не болғанын қалай нәзік сұраймыз?', mate: '«Бәрі жақсы ма? Сөйлескің келсе, мен осындамын» деймін.' },
    { kk: 'Қолдау', icon: HandHeart, q: 'Оны қалай қолдаймыз?', mate: 'Қасында отырып, кішкентай хат жазып береміз.' },
    { kk: 'Бірге ойнау', icon: Gamepad2, q: 'Көңілін көтеру үшін не істейміз?', mate: 'Ұнайтын ойынын бірге ойнаймыз.' }] },
]
const MILES = [100, 200, 400]
const STEP_PTS = 40

// ---------------- 3D ----------------
const bannerTex = () => canvasTex('te-banner', 256, 384, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8BC9F0'); gr.addColorStop(1, '#58AADC'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 9; g.lineCap = 'round'
  ;[[78, 120], [128, 105], [178, 120]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, y + 60, 32, Math.PI * 1.1, Math.PI * 1.9); g.stroke() })
  g.beginPath(); g.moveTo(128, 300); g.bezierCurveTo(70, 260, 80, 210, 128, 235); g.bezierCurveTo(176, 210, 186, 260, 128, 300); g.stroke()
})
const boardTex = () => canvasTex('te-board', 512, 384, (g, w, h) => {
  g.fillStyle = '#F3FAFF'; g.fillRect(0, 0, w, h)
  ;[[40, 40, '#FFE38A'], [400, 50, '#FFB8D6'], [60, 270, '#BFE6FF'], [390, 260, '#FFE38A']].forEach(([x, y, c]) => { g.fillStyle = c; g.fillRect(x, y, 80, 80) })
  g.strokeStyle = '#6CB8E8'; g.lineWidth = 8; g.lineCap = 'round'
  ;[[200, 140], [256, 120], [312, 140]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, y + 58, 30, Math.PI * 1.1, Math.PI * 1.9); g.stroke() })
  g.beginPath(); g.moveTo(256, 300); g.bezierCurveTo(205, 262, 215, 222, 256, 244); g.bezierCurveTo(297, 222, 307, 262, 256, 300); g.stroke()
})
const plazaTex = () => canvasTex('te-plaza', 512, 512, (g, w, h) => {
  g.fillStyle = '#D5E2EA'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120, 156, 180,.35)'; g.lineWidth = 3
  for (let r = 50; r < 256; r += 46) { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke() }
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; g.beginPath(); g.moveTo(256 + Math.cos(a) * 50, 256 + Math.sin(a) * 50); g.lineTo(256 + Math.cos(a) * 256, 256 + Math.sin(a) * 256); g.stroke() }
})
// Пазл-жүректің екі жартысы: ортақ жиекте дөңес «құлақша»
const halfShape = (left) => {
  const s = new THREE.Shape(), sx = left ? -1 : 1
  s.moveTo(0, -0.95)
  s.bezierCurveTo(sx * 0.25, -0.62, sx * 1.05, -0.2, sx * 1.05, 0.32)
  s.bezierCurveTo(sx * 1.05, 0.86, sx * 0.42, 1.02, 0, 0.58)
  s.lineTo(0, 0.26)
  s.bezierCurveTo(0.08, 0.3, 0.3, 0.32, 0.3, 0.08); s.bezierCurveTo(0.3, -0.16, 0.08, -0.14, 0, -0.1)
  s.lineTo(0, -0.95)
  return s
}
function PuzzleHeart({ progress = 0, joined = false }) {
  const L = useRef(), R = useRef(), glow = useRef()
  const geo = useMemo(() => [true, false].map(l => { const g = new THREE.ExtrudeGeometry(halfShape(l), { depth: 0.36, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 24 }); g.translate(0, 0, -0.18); return g }), [])
  const mats = useMemo(() => [crystal('#6FB8FF', '#DDF2FF', { flatShading: true, transparent: true, opacity: 0.92, emissiveIntensity: 0.6, iridescence: 0.9 }), crystal('#86D1FF', '#E6F5FF', { flatShading: true, transparent: true, opacity: 0.92, emissiveIntensity: 0.6, iridescence: 0.9 })], [])
  useFrame(({ clock }, dt) => {
    const gap = joined ? 0 : 0.55 * (1 - progress) + 0.06, t = clock.elapsedTime, a = 1 - Math.exp(-dt * 3)
    if (L.current) { L.current.position.x += (-gap - L.current.position.x) * a; L.current.rotation.y = joined ? 0 : Math.sin(t * 0.8) * 0.12 }
    if (R.current) { R.current.position.x += (gap - R.current.position.x) * a; R.current.rotation.y = joined ? 0 : -Math.sin(t * 0.8) * 0.12 }
    if (glow.current) glow.current.material.opacity = (joined ? 0.75 : 0.35) + Math.sin(t * 2) * 0.08
  })
  return (
    <Float amp={0.08} speed={1.2} rot={0.06}>
      <group ref={L}><mesh geometry={geo[0]} material={mats[0]} /></group>
      <group ref={R}><mesh geometry={geo[1]} material={mats[1]} /></group>
      <sprite ref={glow} scale={4.2}><spriteMaterial map={glowTex()} color={joined ? '#D8EFFF' : '#BFD8FF'} transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </Float>
  )
}
function Wisteria({ n = 8, ...p }) {
  const items = useMemo(() => Array.from({ length: n }, (_, i) => ({ x: (i - n / 2) * 0.55 + (i % 2) * 0.15, l: 0.9 + ((i * 7) % 5) * 0.22 })), [n])
  return (
    <group {...p}>
      {items.map((it, i) => <group key={i} position-x={it.x}>{Array.from({ length: 10 }, (_, k) => <mesh key={k} position={[Math.sin(k * 2.3 + i) * 0.09, -k * it.l / 10, Math.cos(k * 1.7 + i) * 0.08]} scale={(1 - k / 12) * 0.15}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color={['#A6D2F2', '#8CC3EB', '#BEDEF7'][(i + k) % 3]} roughness={0.7} /></mesh>)}</group>)}
    </group>
  )
}
function Column(p) {
  const m = toy('#EAF0F5', { roughness: 0.6 })
  return <group {...p}><mesh position-y={0.2} material={m}><boxGeometry args={[0.9, 0.4, 0.9]} /></mesh><mesh position-y={2.6} material={m}><cylinderGeometry args={[0.32, 0.36, 4.4, 20]} /></mesh><mesh position-y={4.95} material={m}><boxGeometry args={[0.85, 0.3, 0.85]} /></mesh></group>
}
function Garden({ progress, joined }) {
  const leaf = toy('#8FC77E', { roughness: 0.8 }), leaf2 = toy('#A9D68E', { roughness: 0.8 })
  return (
    <>
      <directionalLight position={[-5, 9, 6]} intensity={1.1} color="#FFF4E6" />
      <mesh position={[0, 6, -18]}><planeGeometry args={[80, 30]} /><meshBasicMaterial color="#CFE0FF" toneMapped={false} /></mesh>
      {/* Алыс ағаштар мен күмбез */}
      {[-9, -6, -2.5, 3, 7, 10].map((x, i) => <mesh key={i} position={[x, 2.6 + (i % 2) * 0.8, -12]} material={i % 2 ? leaf : leaf2}><sphereGeometry args={[2.2 + (i % 3) * 0.4, 18, 14]} /></mesh>)}
      <group position={[4.5, 3.2, -14]}><mesh material={toy('#E6F0F7')}><cylinderGeometry args={[1.2, 1.2, 2.4, 20]} /></mesh><mesh position-y={1.6} material={toy('#7FA0E8', { roughness: 0.3 })}><sphereGeometry args={[1.25, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh></group>
      <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[22, 64]} /><meshStandardMaterial color="#A9CF96" roughness={0.9} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}><circleGeometry args={[7.5, 64]} /><meshStandardMaterial map={plazaTex()} roughness={0.8} /></mesh>
      {/* Пергола */}
      {[-6, -3.4, 3.4, 6].map(x => <Column key={x} position={[x, 0, -4.5]} />)}
      {[-6, 6].map(x => <Column key={'f' + x} position={[x * 1.05, 0, -1.2]} />)}
      <mesh position={[0, 5.25, -4.5]} material={toy('#EEF4F8')}><boxGeometry args={[13.5, 0.35, 0.6]} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 6.2, 5.25, -2.85]} material={toy('#EEF4F8')}><boxGeometry args={[0.5, 0.35, 3.8]} /></mesh>)}
      <Wisteria n={22} position={[0, 5.05, -4.3]} />
      {[-1, 1].map(s => <Wisteria key={s} n={6} position={[s * 6.2, 5.05, -2.6]} rotation-y={Math.PI / 2} />)}
      <group position={[-4.7, 4.0, -4.2]}><mesh><planeGeometry args={[1.4, 2.1]} /><meshStandardMaterial map={bannerTex()} side={THREE.DoubleSide} /></mesh><mesh position-y={1.1} rotation-z={Math.PI / 2} material={toy('#C9A04A', { metalness: 0.6 })}><cylinderGeometry args={[0.05, 0.05, 1.7, 10]} /></mesh></group>
      {/* Тұғыр мен пазл-жүрек */}
      <group position={[0, 0, -1.2]}>
        <mesh position-y={0.25} material={toy('#E1EBF2', { roughness: 0.5 })}><cylinderGeometry args={[2.3, 2.5, 0.5, 48]} /></mesh>
        <mesh position-y={0.65} material={toy('#ECF3F8', { roughness: 0.4 })}><cylinderGeometry args={[1.8, 1.95, 0.3, 48]} /></mesh>
        <mesh position-y={0.81} rotation-x={-Math.PI / 2}><torusGeometry args={[1.6, 0.04, 8, 96]} /><meshStandardMaterial color="#DCEBFF" emissive="#8FB8FF" emissiveIntensity={2} toneMapped={false} /></mesh>
        <group position-y={2.9} scale={1.7}><PuzzleHeart progress={progress} joined={joined} /></group>
      </group>
      {/* Сол: тас блокта отырған Airi */}
      <mesh position={[-4.3, 0.6, 0.8]} geometry={slab(2.4, 1.2, 1.8, 0.2, 0.05)} material={toy('#DEE8EF', { roughness: 0.6 })} />
      <group position={[-4.3, 1.25, 0.9]} rotation-y={0.5}><Robot pose={joined ? 'sitCheer' : 'sitWave'} face="joy" shadow={false} scale={1.05} /></group>
      {/* Оң: тақта, рюкзак, кітаптар, орындық */}
      <group position={[4.6, 0, -0.6]} rotation-y={-0.5}>
        {[-0.8, 0.8].map(x => <mesh key={x} position={[x, 1.6, 0]} rotation-z={x * -0.08} material={toy('#C9A57A')}><boxGeometry args={[0.1, 3.2, 0.1]} /></mesh>)}
        <mesh position={[0, 2.4, 0.06]} geometry={slab(2.4, 1.8, 0.08, 0.06, 0.02)} material={toy('#FFFFFF')} />
        <mesh position={[0, 2.4, 0.135]}><planeGeometry args={[2.25, 1.65]} /><meshStandardMaterial map={boardTex()} /></mesh>
      </group>
      <mesh position={[3.9, 0.5, 1.4]} geometry={slab(2.8, 0.18, 0.9, 0.05, 0.02)} material={toy('#E3ECF2')} />
      <mesh position={[3.4, 0.95, 1.4]} geometry={slab(0.8, 0.85, 0.42, 0.16, 0.06)} material={toy('#A0D4F5', { roughness: 0.6 })} />
      <BookStack position={[4.4, 0.62, 1.4]} scale={0.6} />
      {/* Гүлдер */}
      {[[-6.5, 2.8], [-5.6, 3.6], [-3.2, 3.9], [5.8, 3.2], [6.6, 2.2], [2.8, 4.2], [-7.2, 1.2], [7.4, 0.6]].map(([x, z], i) => <Flower key={i} position={[x, 0, z]} scale={0.38 + (i % 3) * 0.06} color={['#8CC5F0', '#A8CDF0', '#F0B8E0'][i % 3]} />)}
      {[[-7.6, -1.5], [7.8, -2.2], [-8.2, 3], [8.4, 3.4]].map(([x, z], i) => <mesh key={'b' + i} position={[x, 0.7, z]} scale={[1.5, 1, 1.3]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color={i % 2 ? '#A3CEEE' : '#8EC2E6'} roughness={0.8} /></mesh>)}
      <Sparkle position={[1.2, 4.2, -0.8]} scale={0.12} /><Sparkle position={[-1.3, 3.8, -0.6]} scale={0.1} phase={2} color="#FFE08A" />
    </>
  )
}

// ---------------- UI ----------------
const initSteps = () => [{ by: MATE, st: 'done', text: MISSIONS[0].steps[0].mate }, { by: ME, st: 'doing', text: '' }, { by: null, st: 'free', text: '' }]
export default function TeamEmpathy3D() {
  const { reward, unlock } = useApp()
  const [mi, setMi] = useState(0)
  const [steps, setSteps] = useState(initSteps)
  const [edit, setEdit] = useState(null)
  const [draft, setDraft] = useState('')
  const [menu, setMenu] = useState(false)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [gain, setGain] = useState(40)
  const mateTimer = useRef(null)
  const M = MISSIONS[mi]
  const done = steps.filter(x => x.st === 'done').length
  const both = steps.some(x => x.st === 'done' && x.by === ME) && steps.some(x => x.st === 'done' && x.by === MATE)
  const score = 200 + done * STEP_PTS + (both ? STEP_PTS : 0)
  const all = done === steps.length
  const mateSlot = steps.findIndex(x => x.by === MATE && x.st === 'doing')
  const freeSlot = steps.findIndex(x => x.st === 'free')

  // Серіктес: бос қадамды алып, біраздан кейін орындайды
  useEffect(() => {
    clearTimeout(mateTimer.current)
    if (result) return
    if (mateSlot >= 0) { mateTimer.current = setTimeout(() => { setSteps(ss => ss.map((x, i) => i === mateSlot ? { ...x, st: 'done', text: M.steps[i].mate } : x)); setGain(STEP_PTS); chime('ok') }, 5200) }
    else if (freeSlot >= 0 && !steps.some(x => x.by === ME && x.st === 'doing')) { mateTimer.current = setTimeout(() => setSteps(ss => ss.map((x, i) => i === freeSlot && x.st === 'free' ? { ...x, by: MATE, st: 'doing' } : x)), 7000) }
    return () => clearTimeout(mateTimer.current)
  }, [steps, result, mi]) // eslint-disable-line react-hooks/exhaustive-deps

  const take = (i) => { setSteps(ss => ss.map((x, j) => j === i ? { ...x, by: ME, st: 'doing' } : x)); setEdit(i); setDraft(''); uiSound('tap') }
  const save = () => {
    const t = draft.trim(); if (t.length < 3) return
    setSteps(ss => ss.map((x, j) => j === edit ? { ...x, st: 'done', text: t } : x)); setEdit(null); setGain(STEP_PTS); chime('ok')
  }
  const pickMission = (k) => { setMi(k); setMenu(false); setResult(null); setEdit(null); setSteps(k === 0 ? initSteps() : [{ by: null, st: 'free', text: '' }, { by: null, st: 'free', text: '' }, { by: null, st: 'free', text: '' }]); uiSound('tap') }
  const submit = async () => {
    if (!all || busy) return
    setBusy(true)
    const plan = steps.map((x, i) => `${M.steps[i].kk} — ${x.by}: ${x.text}`).join('\n')
    let fb
    try { fb = (await api('/api/generate', { prompt: `Командалық эмпатия миссиясы: «${M.title}». Команданың жоспары:\n${plan}\nЖоспарды мейірімді бағала: 2 күшті жағы, 1 ұсыныс. Қысқа, қазақша.` })).text }
    catch { fb = `**Тамаша жоспар!**\n- ${steps.length} қадамның бәрі орындалды\n- ${both ? 'Екеуің де үлес қостыңдар — нағыз команда!' : 'Келесіде жұмысты тең бөліңдер.'}\n\n**Ұсыныс:** жоспарды нақты күнге бөліп, кім жауапты екенін белгілеңдер.` }
    setResult(fb); setBusy(false); fireworks(); chime('win')
    reward({ xp: score / 8, coins: Math.round(score / 20), reason: 'Командалық миссия' }); unlock('team')
  }
  const status = (x) => x.st === 'done' ? 'done' : x.st === 'doing' ? 'doing' : 'wait'
  const STATUS_KK = { done: 'дайын', doing: 'орындалуда', wait: 'күтілуде' }

  return (
    <div className="te">
      <style>{CSS}</style>
      <div className="te-top"><a href="#/games" className="te-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a><i /><b>EQ ойындар</b></div>
      <div className="te-head">
        <span className="te-ico"><Gamepad2 strokeWidth={2} /></span>
        <h1>Топтық эмпатия</h1>
        <span className="te-team"><Users strokeWidth={2.2} /></span>
        <div className="te-players">
          {[ME, MATE].map((n, i) => <div key={n} className="te-pl"><Avatar name={n} boy={i === 1} size={64} variant={i ? 1 : 2} /><div><b>{n}</b><small><i />Онлайн</small></div></div>)}
        </div>
      </div>

      <div className="te-grid">
        <section className="te-stage">
          <CardScene camera={{ position: [0, 3.4, 15.0], fov: 38 }} target={[0, 1.5, -1]} lights={{ intensity: 0.9, env: 0.6 }} label="Бақ алаңы: тұғырдағы пазл-жүрек, отырған Airi және жоспар тақтасы">
            <Garden progress={done / steps.length} joined={all && !!result} />
          </CardScene>
          <div className="te-title">
            <button onClick={() => setMenu(m => !m)} aria-expanded={menu}><span><Target strokeWidth={2.2} /></span>{M.title}<ChevronDown strokeWidth={2.4} /></button>
            <AnimatePresence>{menu && <motion.div className="te-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{MISSIONS.map((m, k) => <button key={k} className={k === mi ? 'on' : ''} onClick={() => pickMission(k)}>{m.title}{k === mi && <Check strokeWidth={3} />}</button>)}</motion.div>}</AnimatePresence>
          </div>

          <div className="te-cards">
            {steps.map((x, i) => {
              const S = M.steps[i], st = status(x)
              return (
                <motion.div key={`${mi}-${i}`} className={`te-card ${st} ${x.by === ME && st === 'doing' ? 'mine' : ''}`} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                  {x.by === ME && st === 'doing' && <span className="te-tag me">{ME}<MousePointer2 strokeWidth={0} fill="currentColor" /></span>}
                  <span className="te-ci"><S.icon strokeWidth={1.8} /></span>
                  <b>{S.kk}</b>
                  {st === 'wait' ? <button className="te-free" onClick={() => take(i)}><Plus strokeWidth={2.6} />Бос — алу</button>
                    : <button className="te-who" onClick={() => x.by === ME && st === 'doing' && (setEdit(i), setDraft(''))} title={x.text || S.q}>
                        <Avatar name={x.by} boy={x.by === MATE} size={34} variant={x.by === MATE ? 1 : 2} /><span>{x.by}</span>
                        {st === 'done' ? <i className="ok"><Check strokeWidth={3.4} /></i> : <i className="spin"><Loader2 strokeWidth={2.6} /></i>}
                      </button>}
                  {i < steps.length - 1 && <em className="te-link" />}
                </motion.div>
              )
            })}
            {mateSlot >= 0 && <motion.span className="te-tag mate" initial={{ opacity: 0 }} animate={{ opacity: 1, left: `${mateSlot * 33.3 + 22}%` }} transition={{ type: 'spring', damping: 18 }}><MousePointer2 strokeWidth={0} fill="currentColor" />{MATE}</motion.span>}
          </div>

          <AnimatePresence>{edit !== null && (
            <motion.div className="te-edit" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
              <div className="te-eh"><b>{M.steps[edit].kk}</b><button onClick={() => setEdit(null)} aria-label="Жабу"><X strokeWidth={2.6} /></button></div>
              <p>{M.steps[edit].q}</p>
              <form onSubmit={(e) => { e.preventDefault(); save() }}><input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Идеяңды жаз…" maxLength={160} aria-label="Идея" /><button disabled={draft.trim().length < 3}><Check strokeWidth={3} />Дайын</button></form>
            </motion.div>
          )}</AnimatePresence>
        </section>

        <aside className="te-side">
          <h3><span className="te-tr"><Trophy strokeWidth={2} /></span>Ортақ ұпай</h3>
          <div className="te-score">
            <Slot className="te-coin" camera={{ position: [0, 0, 3], fov: 30 }} target={[0, 0, 0]}><Coin /></Slot>
            <motion.b key={score} initial={{ scale: 1.2 }} animate={{ scale: 1 }}>{score}</motion.b>
            <span className="te-gain">+{gain}<TrendingUp strokeWidth={2.6} /></span>
          </div>
          <div className="te-miles">
            <i><em style={{ width: `${Math.min(100, score >= 400 ? 100 : score >= 200 ? 50 + ((score - 200) / 200) * 50 : ((score - 100) / 100) * 50)}%` }} /></i>
            {MILES.map((v, k) => <span key={v} style={{ left: `${k * 50}%` }} className={score >= v ? 'on' : ''}>{score >= v && <Check strokeWidth={3.4} />}<small>{v}</small></span>)}
          </div>
          <h4><Users strokeWidth={2.2} />Топтық прогресс</h4>
          <ul className="te-prog">
            {steps.map((x, i) => { const st = status(x); return <li key={i} className={st}><i>{st === 'done' ? <Check strokeWidth={3.4} /> : st === 'doing' ? <Loader2 strokeWidth={2.6} /> : null}</i>{M.steps[i].kk} {STATUS_KK[st]}</li> })}
          </ul>
          <AnimatePresence>{result && <motion.div className="te-fb" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}><Markdown text={result} /></motion.div>}</AnimatePresence>
          {result ? <button className="te-send" onClick={() => pickMission((mi + 1) % MISSIONS.length)}>Келесі миссия</button>
            : <button className="te-send" onClick={submit} disabled={!all || busy}><Send strokeWidth={2.2} />{busy ? 'Бағалануда…' : 'Жоспарды жіберу'}</button>}
        </aside>
      </div>
    </div>
  )
}

const CSS = `
.te { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.te-top { position: relative; z-index: 2; display: flex; align-items: center; gap: calc(26 * var(--u)); margin: calc(-90 * var(--u)) 0 0 calc(10 * var(--u)); } .te-top i { width: 1.5px; height: calc(36 * var(--u)); background: #CCE2F0; } .te-top b { font-family: 'Onest', sans-serif; font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; }
.te-back { display: flex; align-items: center; gap: calc(10 * var(--u)); height: calc(42 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(14 * var(--u)); border-radius: 999px; background: rgba(202, 235, 255,.55); font-size: calc(18 * var(--u)); color: #2282B8; font-weight: 500; } .te-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.te-head { display: flex; align-items: center; gap: calc(26 * var(--u)); margin-top: calc(42 * var(--u)); height: calc(110 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(34 * var(--u)); border-radius: calc(32 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 16px 40px -28px rgba(50, 141, 190,.5); }
.te-ico { width: calc(80 * var(--u)); height: calc(80 * var(--u)); border-radius: calc(24 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #9AD9FF, #57B7F0); box-shadow: 0 calc(10 * var(--u)) calc(22 * var(--u)) calc(-8 * var(--u)) rgba(70, 169, 230,.6), inset 0 2px 0 rgba(255,255,255,.4); } .te-ico svg { width: calc(44 * var(--u)); height: calc(44 * var(--u)); }
.te-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(44 * var(--u)); color: #12242E; white-space: nowrap; }
.te-team { width: calc(66 * var(--u)); height: calc(54 * var(--u)); border-radius: calc(18 * var(--u)); display: grid; place-items: center; color: #45A6E0; background: #DEF2FF; } .te-team svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.te-players { margin-left: auto; display: flex; gap: calc(30 * var(--u)); }
.te-pl { display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(84 * var(--u)); padding: 0 calc(36 * var(--u)) 0 calc(8 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); } .te-pl > span:first-child { width: calc(68 * var(--u)) !important; height: calc(68 * var(--u)) !important; }
.te-pl b { display: block; font-size: calc(24 * var(--u)); font-weight: 600; color: #12242E; } .te-pl small { display: flex; align-items: center; gap: 6px; font-size: calc(18 * var(--u)); color: #475B66; } .te-pl small i { width: calc(12 * var(--u)); height: calc(12 * var(--u)); border-radius: 50%; background: #2FCB6E; }
.te-grid { display: grid; grid-template-columns: calc(960 * var(--u)) minmax(0, 1fr); gap: calc(16 * var(--u)); margin-top: calc(20 * var(--u)); height: calc(738 * var(--u)); }
.te-stage { position: relative; border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #CFE0FF, #DAEBF6); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.45); }
.te-title { position: absolute; z-index: 3; left: 50%; top: calc(56 * var(--u)); transform: translateX(-50%); }
.te-title > button { display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(76 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(20 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.82); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(10px); font-size: calc(27 * var(--u)); font-weight: 700; color: #12242E; white-space: nowrap; box-shadow: 0 14px 30px -20px rgba(50, 141, 190,.6); }
.te-title > button > span { width: calc(52 * var(--u)); height: calc(52 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #8BD3FF, #45A6E0); } .te-title > button > span svg { width: 60%; height: 60%; } .te-title > button > svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); color: #45A6E0; }
.te-menu { position: absolute; left: 50%; top: calc(100% + 8px); transform: translateX(-50%); width: 320px; padding: 6px; border-radius: 16px; background: #fff; box-shadow: 0 18px 40px -14px rgba(40, 117, 160,.5); } .te-menu button { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 9px 12px; border-radius: 10px; font-size: 14px; color: #273B46; text-align: left; } .te-menu button:hover, .te-menu button.on { background: #EDF8FF; } .te-menu svg { width: 16px; height: 16px; color: #22A060; }
.te-cards { position: absolute; z-index: 2; left: calc(92 * var(--u)); right: calc(96 * var(--u)); bottom: calc(52 * var(--u)); display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(36 * var(--u)); }
.te-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: calc(8 * var(--u)); padding: calc(16 * var(--u)) calc(14 * var(--u)) calc(16 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.88); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 16px 34px -20px rgba(50, 141, 190,.6); backdrop-filter: blur(8px); }
.te-card.mine { transform: rotate(-3deg) translateY(calc(-34 * var(--u))); box-shadow: 0 26px 44px -18px rgba(60, 162, 220,.7), 0 0 0 calc(3 * var(--u)) #9AD9FF; }
.te-ci { width: calc(78 * var(--u)); height: calc(78 * var(--u)); border-radius: calc(24 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(160deg, #FFC8A8, #F59A7A); box-shadow: inset 0 2px 0 rgba(255,255,255,.5), 0 8px 16px -8px rgba(240,140,110,.8); } .te-card:nth-child(2) .te-ci { background: linear-gradient(160deg, #FFD3B5, #F2A07E); } .te-card:nth-child(3) .te-ci { background: linear-gradient(160deg, #B2E1FF, #68BDF2); box-shadow: inset 0 2px 0 rgba(255,255,255,.5), 0 8px 16px -8px rgba(80, 173, 230,.8); } .te-ci svg { width: 58%; height: 58%; }
.te-card > b { font-size: calc(25 * var(--u)); font-weight: 700; color: #12242E; }
.te-who { display: flex; align-items: center; gap: calc(10 * var(--u)); width: 100%; height: calc(52 * var(--u)); padding: 0 calc(10 * var(--u)) 0 calc(6 * var(--u)); border-radius: 999px; background: #EEF6FB; } .te-who > span:first-child { width: calc(38 * var(--u)) !important; height: calc(38 * var(--u)) !important; } .te-who > span:nth-child(2) { flex: 1; text-align: left; font-size: calc(19 * var(--u)); font-weight: 500; color: #273B46; }
.te-who i { width: calc(30 * var(--u)); height: calc(30 * var(--u)); border-radius: 50%; display: grid; place-items: center; } .te-who i.ok { color: #fff; background: #2FCB6E; } .te-who i.spin { color: #45A6E0; } .te-who i svg { width: 70%; height: 70%; } .te-who i.spin svg { width: 100%; height: 100%; animation: teSpin 1.2s linear infinite; } @keyframes teSpin { to { transform: rotate(360deg) } }
.te-free { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: calc(52 * var(--u)); border-radius: calc(18 * var(--u)); border: 2px dashed #A8CEE6; color: #2F95CF; font-size: calc(18 * var(--u)); font-weight: 600; background: rgba(241, 250, 255,.7); } .te-free svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
.te-link { position: absolute; right: calc(-36 * var(--u)); top: 50%; width: calc(36 * var(--u)); height: 3px; background: linear-gradient(90deg, #fff, #DAF1FF); } .te-link::before, .te-link::after { content: ''; position: absolute; top: -5px; width: 12px; height: 12px; border-radius: 50%; background: #fff; box-shadow: 0 0 8px #B3E2FF; } .te-link::before { left: -6px; } .te-link::after { right: -6px; }
.te-tag { position: absolute; z-index: 4; display: inline-flex; align-items: center; gap: 4px; padding: 3px calc(12 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(17 * var(--u)); font-weight: 600; white-space: nowrap; } .te-tag svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.te-tag.me { right: calc(-18 * var(--u)); top: calc(-16 * var(--u)); background: #4DBBFF; } .te-tag.me svg { color: #4DBBFF; margin-right: calc(-30 * var(--u)); transform: translate(0, calc(22 * var(--u))) rotate(-20deg); }
.te-tag.mate { bottom: calc(-30 * var(--u)); background: #22C3B5; flex-direction: row; } .te-tag.mate svg { color: #22C3B5; margin-top: calc(-30 * var(--u)); }
.te-edit { position: absolute; z-index: 5; left: 50%; bottom: calc(280 * var(--u)); transform: translateX(-50%); width: min(92%, calc(560 * var(--u)) ); padding: calc(16 * var(--u)) calc(18 * var(--u)); border-radius: calc(22 * var(--u)); background: rgba(255,255,255,.95); box-shadow: 0 24px 50px -24px rgba(40, 124, 170,.7); }
.te-eh { display: flex; align-items: center; justify-content: space-between; } .te-eh b { font-size: calc(20 * var(--u)); color: #2F95CF; } .te-eh button { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 50%; color: #859AA6; } .te-eh svg { width: 18px; height: 18px; }
.te-edit p { margin: 4px 0 0; font-size: calc(18 * var(--u)); color: #273B46; } .te-edit form { display: flex; gap: 8px; margin-top: 10px; } .te-edit input { flex: 1; min-width: 0; height: calc(48 * var(--u)); padding: 0 14px; border-radius: 14px; border: 1.5px solid #D6E6F0; font-size: calc(17 * var(--u)); outline: none; } .te-edit input:focus { border-color: #7BCCFF; }
.te-edit form button { display: inline-flex; align-items: center; gap: 6px; padding: 0 calc(18 * var(--u)); border-radius: 14px; color: #fff; font-weight: 600; font-size: calc(17 * var(--u)); background: linear-gradient(180deg, #56BEFF, #2F9DE0); } .te-edit form button:disabled { opacity: .5; } .te-edit form svg { width: 16px; height: 16px; }
.te-side { display: flex; flex-direction: column; min-width: 0; padding: calc(30 * var(--u)) calc(24 * var(--u)) calc(30 * var(--u)); border-radius: calc(32 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); overflow-y: auto; }
.te-side h3 { display: flex; align-items: center; gap: calc(16 * var(--u)); margin: 0; font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; } .te-tr { width: calc(52 * var(--u)); height: calc(52 * var(--u)); border-radius: calc(14 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(160deg, #B2E1FF, #57B7F0); } .te-tr svg { width: 62%; height: 62%; }
.te-score { display: flex; align-items: center; gap: calc(14 * var(--u)); margin-top: calc(14 * var(--u)); } .te-coin { width: calc(52 * var(--u)); height: calc(52 * var(--u)); } .te-score > b { font-family: 'Onest', sans-serif; font-size: calc(48 * var(--u)); font-weight: 800; color: #12242E; }
.te-gain { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; height: calc(38 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: 999px; background: #DDF7EA; color: #17945F; font-size: calc(19 * var(--u)); font-weight: 700; } .te-gain svg { width: calc(18 * var(--u)); height: calc(18 * var(--u)); }
.te-miles { position: relative; height: calc(70 * var(--u)); margin: calc(24 * var(--u)) calc(18 * var(--u)) 0; } .te-miles > i { position: absolute; left: 0; right: 0; top: calc(15 * var(--u)); height: calc(8 * var(--u)); border-radius: 999px; background: #DCEDF8; } .te-miles > i em { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #3EADF0, #7BCCFF); }
.te-miles span { position: absolute; top: 0; transform: translateX(-50%); width: calc(38 * var(--u)); height: calc(38 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #fff; border: calc(3 * var(--u)) solid #D0E5F2; color: #fff; } .te-miles span.on { background: #3EADF0; border-color: #B3E2FF; } .te-miles span svg { width: 60%; height: 60%; }
.te-miles small { position: absolute; top: calc(44 * var(--u)); font-size: calc(17 * var(--u)); color: #273B46; font-weight: 500; }
.te-side h4 { display: flex; align-items: center; gap: calc(14 * var(--u)); margin: calc(22 * var(--u)) 0 0; padding-top: calc(22 * var(--u)); border-top: 1.5px solid rgba(212, 233, 245,.9); font-size: calc(22 * var(--u)); font-weight: 700; color: #12242E; } .te-side h4 svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #57B7F0; }
.te-prog { list-style: none; margin: calc(16 * var(--u)) 0 0; padding: 0; display: flex; flex-direction: column; gap: calc(18 * var(--u)); } .te-prog li { display: flex; align-items: center; gap: calc(16 * var(--u)); font-size: calc(19 * var(--u)); color: #273B46; }
.te-prog li i { flex: none; width: calc(32 * var(--u)); height: calc(32 * var(--u)); border-radius: 50%; display: grid; place-items: center; border: calc(3 * var(--u)) solid #CEDFEA; color: #45A6E0; } .te-prog li.done i { background: #2FCB6E; border-color: #2FCB6E; color: #fff; } .te-prog li.doing i { border-color: transparent; } .te-prog li i svg { width: 70%; height: 70%; } .te-prog li.doing i svg { width: 100%; height: 100%; animation: teSpin 1.2s linear infinite; }
.te-fb { margin-top: calc(16 * var(--u)); padding: calc(12 * var(--u)) calc(14 * var(--u)); border-radius: calc(16 * var(--u)); background: #F0F9FF; font-size: calc(15 * var(--u)); line-height: 1.4; overflow: hidden; }
.te-send { display: flex; align-items: center; justify-content: center; gap: calc(12 * var(--u)); width: 100%; height: calc(62 * var(--u)); margin-top: auto; border-radius: 999px; color: #fff; font-size: calc(21 * var(--u)); white-space: nowrap; font-weight: 600; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); flex: none; } .te-send:disabled { opacity: .55; } .te-send svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.te-prog + .te-send, .te-fb + .te-send { margin-top: calc(26 * var(--u)); }
@media (max-width: 1023px) {
  .te { --u: 1px; } .te-top { margin: 4px 0 0; gap: 10px; } .te-top b { font-size: 18px; } .te-back { height: 34px; font-size: 13px; }
  .te-head { flex-wrap: wrap; height: auto; gap: 10px; padding: 12px; margin-top: 10px; border-radius: 22px; } .te-ico { width: 44px; height: 44px; border-radius: 14px; } .te-ico svg { width: 24px; height: 24px; } .te-head h1 { font-size: 22px; } .te-team { width: 40px; height: 36px; } .te-team svg { width: 20px; height: 20px; }
  .te-players { margin-left: 0; width: 100%; gap: 8px; } .te-pl { flex: 1; height: 52px; padding: 0 10px 0 4px; gap: 8px; } .te-pl > span:first-child { width: 42px !important; height: 42px !important; } .te-pl b { font-size: 15px; } .te-pl small { font-size: 12px; }
  .te-grid { grid-template-columns: minmax(0, 1fr); height: auto; gap: 12px; margin-top: 12px; }
  .te-stage { height: 560px; border-radius: 24px; } .te-title { top: 12px; width: calc(100% - 20px); } .te-title > button { height: 48px; font-size: 14px; gap: 8px; padding: 0 12px 0 8px; width: 100%; white-space: normal; text-align: left; } .te-title > button > span { width: 32px; height: 32px; flex: none; } .te-menu { width: 280px; }
  .te-cards { left: 8px; right: 8px; bottom: 30px; gap: 10px; } .te-card { padding: 10px 6px; border-radius: 18px; } .te-card.mine { transform: rotate(-2deg) translateY(-14px); } .te-ci { width: 46px; height: 46px; border-radius: 14px; } .te-card > b { font-size: 14px; } .te-who { height: 34px; gap: 4px; } .te-who > span:first-child { width: 24px !important; height: 24px !important; } .te-who > span:nth-child(2) { font-size: 11px; } .te-who i { width: 18px; height: 18px; } .te-free { height: 34px; font-size: 11px; } .te-link { display: none; } .te-tag { font-size: 11px; } .te-tag.mate { bottom: -24px; }
  .te-edit { bottom: 170px; width: 94%; } .te-edit p, .te-edit input, .te-edit form button { font-size: 14px; } .te-edit input { height: 42px; }
  .te-side { padding: 16px; border-radius: 24px; } .te-side h3 { font-size: 18px; } .te-score > b { font-size: 34px; } .te-coin { width: 38px; height: 38px; } .te-gain { font-size: 14px; height: 30px; } .te-miles { height: 60px; } .te-miles span { width: 28px; height: 28px; } .te-miles small { top: 34px; font-size: 12px; } .te-side h4 { font-size: 16px; } .te-prog li { font-size: 14px; } .te-prog li i { width: 24px; height: 24px; } .te-send { height: 50px; font-size: 17px; margin-top: 16px; }
}
`
