// 56-блок: Эмпатия квесті (12-eq-games-03) — 3D мектеп ауласы: ғимарат, гүлдеген ағаш, тас орындық,
// жалғыз отырған оқушы және оған қараған кейіпкер. Таңдаудың салдары кейіпкердің көңіл күйін өзгертеді.
import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Star, Gift, Gamepad2, Users, Clock3, UserRound, Check, RotateCcw, HeartHandshake } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMPATHY } from '../data/content'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop, fireworks } from '../lib/fx'
import { CardScene } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Kid } from '../three/library/Coop3D'
import { TreeMini } from '../three/library/WorldMap3D'
import { Sparkle } from '../three/library/Props'
import { memo, toy, slab, heartGeom } from '../three/library/materials'
import { canvasTex } from '../three/library/PetRoom3D'
import { Flower } from '../three/library/Calm3D'

const fits = (a, age) => a === 'all' || a.includes(age)
const ICONS = [Users, Clock3, UserRound]
const facadeTex = () => canvasTex('schoolFacade', 1024, 512, (g, w, h) => {
  g.fillStyle = '#E6EEF4'; g.fillRect(0, 0, w, h)
  for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) { const x = 30 + c * 110, y = 40 + r * 150; g.fillStyle = '#4C5A8C'; g.fillRect(x, y, 90, 110); g.fillStyle = 'rgba(190,215,255,.55)'; g.fillRect(x + 6, y + 6, 37, 98); g.fillRect(x + 47, y + 6, 37, 98); g.fillStyle = '#F2F7FB'; g.fillRect(x - 4, y + 112, 98, 8) }
})
function School() {
  return (
    <group position={[0, 0, -9]}>
      <mesh position-y={3.2}><boxGeometry args={[22, 6.4, 1]} /><meshStandardMaterial map={facadeTex()} roughness={0.8} /></mesh>
      <mesh position={[0, 6.55, 0.1]}><boxGeometry args={[22.4, 0.3, 1.3]} /><meshStandardMaterial color="#D3E0EA" /></mesh>
      {[-4, 3].map(x => <group key={x} position={[x, 3.6, 0.6]}><mesh geometry={slab(0.9, 2.6, 0.06, 0.04, 0.01)} material={toy('#56A9D8', { roughness: 0.5 })} /><mesh position={[0, 0.3, 0.05]} material={toy('#FFFFFF')}><boxGeometry args={[0.4, 0.3, 0.02]} /></mesh></group>)}
      <mesh position={[0, 0.9, 0.55]} geometry={slab(3.2, 1.8, 0.2, 0.1, 0.04)} material={toy('#4C5A8C', { roughness: 0.4 })} />
      {[0, 1, 2].map(i => <mesh key={i} position={[0, 0.1 + i * 0.12, 1.2 + i * -0.25]} geometry={slab(4.4, 0.12, 0.5, 0.04, 0.02)} material={toy('#DAE3EA', { roughness: 0.8 })} />)}
    </group>
  )
}
function Bench(p) {
  const geo = memo('curvedBench', () => new THREE.CylinderGeometry(3.4, 3.4, 0.6, 48, 1, false, Math.PI * 1.1, Math.PI * 0.8))
  const top = memo('curvedBenchTop', () => new THREE.CylinderGeometry(3.45, 3.45, 0.12, 48, 1, false, Math.PI * 1.1, Math.PI * 0.8))
  return <group {...p}><mesh position-y={0.3} geometry={geo} material={toy('#AEB8C0', { roughness: 0.85 })} /><mesh position-y={0.66} geometry={top} material={toy('#9C6B4E', { roughness: 0.6 })} /></group>
}
function Bush({ color = '#7BC1E8', ...p }) {
  return <group {...p}>{[[0, 0.4, 0, 0.6], [0.55, 0.3, 0.1, 0.45], [-0.5, 0.32, 0.05, 0.48]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} material={toy(i ? '#5FA84A' : '#6BB552', { roughness: 0.8 })}><icosahedronGeometry args={[r, 1]} /></mesh>)}{Array.from({ length: 10 }, (_, i) => <mesh key={'f' + i} position={[Math.cos(i * 2.4) * 0.5, 0.5 + Math.sin(i * 1.3) * 0.25, 0.35 + Math.sin(i) * 0.15]} material={toy(color)}><sphereGeometry args={[0.07, 8, 6]} /></mesh>)}</group>
}
function Petals() {
  const g = useRef()
  const seeds = useMemo(() => Array.from({ length: 24 }, (_, i) => [((i * 37) % 20) - 10, ((i * 13) % 6), ((i * 7) % 8) - 6, i]), [])
  useFrame(({ clock }) => { if (g.current) g.current.children.forEach((m, i) => { const [x, y, z, k] = seeds[i], t = clock.elapsedTime * 0.3 + k; m.position.set(x + Math.sin(t) * 0.8, 6 - ((y + clock.elapsedTime * 0.6 + k) % 7), z + Math.cos(t * 0.7) * 0.5); m.rotation.set(t, t * 1.3, 0) }) })
  return <group ref={g}>{seeds.map((_, i) => <mesh key={i} scale={[0.08, 0.05, 0.02]} material={toy('#FFB3D6')}><sphereGeometry args={[1, 6, 4]} /></mesh>)}</group>
}
function Yard({ happy, jumpKey }) {
  return (
    <>
      <fog attach="fog" args={['#E8EEFF', 16, 34]} />
      <directionalLight position={[-6, 10, 6]} intensity={1.0} color="#FFF4E2" />
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[40, 30]} /><meshStandardMaterial color="#D3D9DE" roughness={0.9} /></mesh>
      <School />
      <group position={[7, 0, -2]} scale={1.4}><TreeMini /></group>
      <group position={[1.0, 0, 1.6]} rotation-y={-0.2}><mesh position-y={0.32} geometry={slab(3.6, 0.64, 1.0, 0.1, 0.04)} material={toy('#AEB8C0', { roughness: 0.85 })} /><mesh position-y={0.7} geometry={slab(3.7, 0.12, 1.1, 0.05, 0.02)} material={toy('#9C6B4E', { roughness: 0.6 })} /></group>
      {[[1.2, 0, -0.6, '#7BC1E8'], [6.2, 0, 3.6, '#9CD2F5'], [-6, 0, 0, '#7BC1E8'], [8.4, 0, 1.6, '#7FA8F0']].map(([x, y, z, c], i) => <Bush key={i} position={[x, y, z]} color={c} scale={1.2} />)}
      {[[5, 0, 4.4], [5.6, 0, 4.0], [7.2, 0, 3.4]].map((p, i) => <Flower key={i} position={p} scale={2} color={['#9CCEF4', '#9FB4FF', '#FFB3D6'][i]} />)}
      {/* Фондағы оқушылар */}
      {[[-3.5, -5.5, '#7FA8F0', false], [-1.8, -6.2, '#E7A8C8', true], [1.2, -5.8, '#9FD3B8', false]].map(([x, z, c, g], i) => <Kid key={i} girl={g} pad={false} top={c} position={[x, 0.75, z]} rotation-y={0.3 * i} scale={0.55} />)}
      {/* Басты кейіпкерлер */}
      <Kid girl pad={false} bag="#DDECF7" position={[-3.4, 1.9, 2.6]} rotation-y={0.7} scale={1.6} />
      <Kid girl pad={false} mood={happy ? 'happy' : 'sad'} bag="#8FA8D8" top="#F3EDE4" hair="#5A3A2A" position={[0.8, 1.6, 1.65]} rotation-y={-0.35} scale={1.15} />
      <group position={[-4.3, 0, 5.4]} rotation-y={0.5}><Robot pose="wave" face="joy" shadow={false} jumpKey={jumpKey} scale={0.85} /></group>
      <Petals />
      {happy && [[0.6, 3.6, 1.8], [1.2, 3.2, 2.0], [0.0, 3.3, 1.6]].map((p, i) => <mesh key={i} position={p} geometry={heartGeom(0.1, 0.05)} scale={0.5}><meshStandardMaterial color="#FF8FC0" emissive="#FF6FB0" emissiveIntensity={1.2} toneMapped={false} /></mesh>)}
      <Sparkle position={[-1, 4, 1]} scale={0.1} />
    </>
  )
}

export default function EmpathyQuest3D() {
  const { s, set, reward, unlock, toast } = useApp()
  const items = useMemo(() => EMPATHY.filter(x => fits(x.a, s.profile.age)), [s.profile.age])
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const [jump, setJump] = useState(0)
  const done = i >= items.length
  const it = items[Math.min(i, items.length - 1)]
  const level = it.level
  const levels = [...new Set(items.map(x => x.level))]
  const res = pick !== null ? it.options[pick] : null
  const choose = (k) => {
    if (pick !== null) return
    const o = it.options[k]; setPick(k); setScore(x => x + o.score); haptic(10)
    if (o.score === 3) { chime('win'); pop(0.5, 0.4); setJump(j => j + 1); reward({ xp: 15 * it.level, coins: 5 * it.level, reason: 'Эмпатиялық шешім' }) } else chime(o.score ? 'tap' : 'bad')
    speak(o.out + ' ' + o.why)
  }
  const next = () => {
    uiSound('tap')
    const nl = items[i + 1]?.level
    if (level >= 3) unlock('empathy_3')
    if (i + 1 >= items.length) { fireworks(); set(x => ({ ...x, games: { ...x.games, empathy: { level: 4, best: Math.max(score, x.games.empathy?.best || 0), done: true } } })) }
    else if (nl > level) set(x => ({ ...x, games: { ...x.games, empathy: { level: nl, best: score } } }))
    setPick(null); setI(i + 1)
  }
  const situation = it.s.replace(/ Сен не істейсің\?$/, '')
  return (
    <div className="eq">
      <style>{CSS}</style>
      <header className="eq-bar">
        <a href="#/games" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a><i />
        <h1>Эмпатия квесті</h1>
        <span className="eq-lv"><Star strokeWidth={2} />{done ? 'Аяқталды' : `${level}-деңгей`}</span>
        <div className="eq-steps">{levels.map((l, k) => <span key={l} className={l < level || done ? 'done' : l === level ? 'on' : ''}>{k > 0 && <i />}<b>{(l < level || done) && <Check strokeWidth={3.4} />}</b></span>)}</div>
        <button className="eq-gift" onClick={() => { uiSound('pop'); toast(`Эмпатия ұпайың: ${score}`, '🎁') }} aria-label="Сыйлық"><Gift strokeWidth={1.8} /></button>
      </header>
      <motion.section className="eq-stage" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <CardScene camera={{ position: [0.4, 4.0, 15.5], fov: 36 }} target={[0.8, 2.0, 0]} lights={{ intensity: 0.85, env: 0.55 }} label="Мектеп ауласы: оқушы жалғыз отырған сыныптасына қарап тұр">
          <Yard happy={res?.score === 3} jumpKey={jump} />
        </CardScene>
        <span className="eq-tag"><Gamepad2 strokeWidth={1.8} />Эмпатия квесті</span>
        <span className="eq-tag r"><Star fill="#FFD45E" color="#F2B531" strokeWidth={1.6} />{level}-деңгей</span>
        <AnimatePresence mode="wait">
          {done ? (
            <motion.div key="end" className="eq-panel" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
              <HeartHandshake className="eq-big" strokeWidth={1.6} /><h2>Квест аяқталды!</h2>
              <p>Эмпатия ұпайың: <b>{score}</b> / {items.length * 3}</p>
              <p className="eq-why">{score >= items.length * 2.5 ? 'Сен — нағыз эмпатия батырысың! 💜' : 'Жақсы нәтиже! Қайта ойнап, басқа таңдаулардың салдарын көр.'}</p>
              <a href="#/games/victory?g=empathy" className="eq-opt pri">Жеңіс<ChevronRight strokeWidth={2.4} /></a>
              <button className="eq-opt" onClick={() => { setI(0); setScore(0) }}><RotateCcw strokeWidth={2} />Қайта ойнау<ChevronRight strokeWidth={2.4} /></button>
            </motion.div>
          ) : (
            <motion.div key={i} className="eq-panel" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <p className="eq-sit">{situation}</p>
              <h2>Не істейсің?</h2>
              {it.options.map((o, k) => { const I = ICONS[k % 3]; const st = pick === null ? '' : o.score === 3 ? 'good' : k === pick ? 'bad' : 'dim'; return (
                <motion.button key={k} className={`eq-opt ${pick === null && k === 0 ? '' : ''} ${st}`} onClick={() => choose(k)} disabled={pick !== null} whileHover={pick === null ? { x: 3 } : {}}>
                  <I strokeWidth={1.9} /><span>{o.t}</span><ChevronRight strokeWidth={2.4} />
                </motion.button>
              ) })}
              {res && <motion.button className="eq-next" onClick={next} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{i + 1 >= items.length ? 'Аяқтау' : 'Келесі жағдай'}<ChevronRight strokeWidth={2.4} /></motion.button>}
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div className="eq-bubble" key={pick === null ? 'h' + i : 'r' + i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <b>Airi</b><span>{res ? res.out : 'Жақсы таңдау жасауға көмектесемін!'}</span>{res && <small>{res.why}</small>}
        </motion.div>
      </motion.section>
    </div>
  )
}

const CSS = `
.eq { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.eq-bar { display: flex; align-items: center; gap: calc(26 * var(--u)); height: calc(96 * var(--u)); margin-top: calc(-14 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(28 * var(--u)); border-radius: calc(34 * var(--u)) calc(34 * var(--u)) 0 0; background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); border-bottom: 0; }
.eq-bar > a { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); font-size: calc(21 * var(--u)); color: #2F95CF; font-weight: 500; } .eq-bar > a svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); } .eq-bar > i { width: 2px; height: calc(48 * var(--u)); background: #D0E3EE; }
.eq-bar h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(40 * var(--u)); color: #12242E; margin: 0; }
.eq-lv { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(46 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: 999px; background: #D8F0FF; color: #2F95CF; font-size: calc(23 * var(--u)); font-weight: 600; } .eq-lv svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.eq-steps { margin-left: auto; display: flex; align-items: center; } .eq-steps span { display: flex; align-items: center; } .eq-steps i { width: calc(60 * var(--u)); height: calc(8 * var(--u)); background: #D0E8F7; } .eq-steps span.done i, .eq-steps span.on i { background: #5CC0FF; }
.eq-steps b { width: calc(34 * var(--u)); height: calc(34 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #D0E8F7; border: 3px solid #fff; color: #fff; } .eq-steps span.done b { background: #3BA8EB; } .eq-steps span.on b { background: #5CC0FF; box-shadow: 0 0 0 5px rgba(92, 192, 255,.25); } .eq-steps b svg { width: calc(18 * var(--u)); height: calc(18 * var(--u)); }
.eq-gift { width: calc(62 * var(--u)); height: calc(62 * var(--u)); border-radius: calc(18 * var(--u)); display: grid; place-items: center; background: #fff; color: #4FB2F0; box-shadow: 0 8px 20px -12px rgba(60, 146, 190,.5); } .eq-gift svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.eq-stage { position: relative; height: calc(750 * var(--u)); border-radius: 0 0 calc(34 * var(--u)) calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #CFE0FF, #EEF4F8); border: 1.5px solid rgba(255,255,255,.95); border-top: 0; box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.42); }
.eq-stage > *:not(:first-child) { position: absolute; z-index: 2; }
.eq-tag { left: calc(26 * var(--u)); top: calc(22 * var(--u)); display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(60 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.45); border: 2px solid rgba(255,255,255,.85); backdrop-filter: blur(8px); font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 700; color: #1E6286; background: rgba(255,255,255,.7); } .eq-tag svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); }
.eq-tag.r { left: auto; right: calc(24 * var(--u)); font-size: calc(22 * var(--u)); height: calc(52 * var(--u)); } .eq-tag.r svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.eq-panel { right: calc(24 * var(--u)); top: calc(140 * var(--u)); width: calc(444 * var(--u)); padding: calc(28 * var(--u)) calc(22 * var(--u)) calc(26 * var(--u)); border-radius: calc(32 * var(--u)); background: rgba(248, 252, 255,.84); border: 1.5px solid #fff; box-shadow: 0 20px 50px -24px rgba(40, 117, 160,.5); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
.eq-sit { font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 700; color: #12242E; margin: 0 calc(6 * var(--u)); line-height: 1.25; } .eq-panel h2 { font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; margin: calc(4 * var(--u)) calc(6 * var(--u)) calc(16 * var(--u)); }
.eq-opt { display: flex; align-items: center; gap: calc(18 * var(--u)); width: 100%; min-height: calc(64 * var(--u)); margin-top: calc(14 * var(--u)); padding: calc(10 * var(--u)) calc(18 * var(--u)) calc(10 * var(--u)) calc(24 * var(--u)); border-radius: calc(20 * var(--u)); background: rgba(255,255,255,.92); border: 1.5px solid #E0EFF8; font-size: calc(21 * var(--u)); color: #12242E; text-align: left; transition: background .2s, opacity .2s; }
.eq-opt svg:first-child { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #355566; flex: none; } .eq-opt span { flex: 1; line-height: 1.25; } .eq-opt > svg:last-child { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #3FA8E3; flex: none; }
.eq-opt.pri, .eq-opt:not(:disabled):hover { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); border-color: transparent; } .eq-opt.pri svg, .eq-opt:not(:disabled):hover svg { color: #fff !important; }
.eq-opt.good { background: linear-gradient(180deg, #34D399, #10B981); color: #fff; border-color: transparent; } .eq-opt.good svg { color: #fff !important; } .eq-opt.bad { background: #FFE4EA; border-color: #FFC2D0; } .eq-opt.dim { opacity: .55; }
.eq-next { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: calc(56 * var(--u)); margin-top: calc(16 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(22 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .eq-next svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.eq-big { width: calc(70 * var(--u)); height: calc(70 * var(--u)); color: #3BA8EB; } .eq-panel p { font-size: calc(21 * var(--u)); color: #273B46; } .eq-panel p b { color: #3BA8EB; font-size: calc(28 * var(--u)); } .eq-why { font-size: calc(18 * var(--u)) !important; color: #475B66 !important; }
.eq-bubble { left: calc(250 * var(--u)); bottom: calc(40 * var(--u)); max-width: calc(380 * var(--u)); padding: calc(16 * var(--u)) calc(26 * var(--u)); border-radius: calc(28 * var(--u)) calc(28 * var(--u)) calc(28 * var(--u)) calc(6 * var(--u)); background: rgba(255,255,255,.92); box-shadow: 0 12px 30px -16px rgba(40, 117, 160,.5); }
.eq-bubble b { display: block; font-family: 'Onest', sans-serif; font-size: calc(24 * var(--u)); color: #3BA8EB; } .eq-bubble span { display: block; font-size: calc(20 * var(--u)); color: #12242E; line-height: 1.3; } .eq-bubble small { display: block; margin-top: 4px; font-size: calc(16 * var(--u)); color: #475B66; }
@media (max-width: 1023px) {
  .eq { --u: 1px; } .eq-bar { height: auto; flex-wrap: wrap; gap: 8px; padding: 10px 12px; margin-top: 4px; border-radius: 22px 22px 0 0; } .eq-bar > a { font-size: 13px; } .eq-bar > i { display: none; } .eq-bar h1 { font-size: 20px; } .eq-lv { height: 30px; font-size: 12px; padding: 0 10px; } .eq-steps i { width: 24px; height: 5px; } .eq-steps b { width: 20px; height: 20px; } .eq-gift { width: 38px; height: 38px; } .eq-gift svg { width: 20px; height: 20px; }
  .eq-stage { height: auto; padding-top: 340px; border-radius: 0 0 22px 22px; } .eq-stage > div:first-child { height: 340px !important; bottom: auto !important; }
  .eq-tag { height: 36px; font-size: 14px; left: 10px; top: 10px; padding: 0 12px; } .eq-tag svg { width: 20px; height: 20px; } .eq-tag.r { right: 10px; height: 32px; font-size: 12px; }
  .eq-panel { position: relative !important; right: auto; top: auto; width: auto; margin: 10px; padding: 14px; border-radius: 22px; } .eq-sit { font-size: 17px; } .eq-panel h2 { font-size: 18px; } .eq-opt { font-size: 14px; min-height: 52px; gap: 10px; } .eq-opt svg:first-child { width: 20px; height: 20px; }
  .eq-next { height: 46px; font-size: 15px; } .eq-bubble { left: 10px; right: 10px; top: 250px; bottom: auto; max-width: none; padding: 8px 12px; } .eq-bubble b { font-size: 14px; } .eq-bubble span { font-size: 13px; } .eq-bubble small { font-size: 11px; }
}
`
