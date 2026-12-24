// 69-блок: Жеңіс беті (12-eq-games-16) — 3D бақ фоны (сакура, жүрек-ту, сарқырамалы тас арка, кристалдар,
// жүрек-шеңберлі тас алаң), ортасында шыны карточка: секірген Airi, тұғырдағы кристалл жұлдыз-кубок,
// +XP / +тиын (әр ойынға күніне бір рет), «Картаға қайту» және «Мақтау қағазы».
import { useEffect, useMemo, useRef, useState } from 'react'
import Reflection from '../components/Reflection'
import { motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Award, Heart } from 'lucide-react'
import { useApp } from '../lib/store'
import { levelFromXp, xpForLevel } from '../lib/emotions'
import { uiSound, chime, fireworks } from '../lib/fx'
import { speak } from '../lib/voice'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Float, Sparkle, Coin, Cloud } from '../three/library/Props'
import { TreeMini, WaterfallMini } from '../three/library/WorldMap3D'
import { Crystals } from '../three/library/Diary3D'
import { LevelGem } from '../three/library/Ach3D'
import { canvasTex } from '../three/library/PetRoom3D'
import { toy, gold, crystal, glowTex, heartGeom, starGeom, slab } from '../three/library/materials'

const XP = 120, COINS = 30
const NAMES = { islands: 'Эмоция аралдары', escape: 'Escape Room', world3d: 'Эмоция әлемі', empathy: 'Empathy Quest', detective: 'Эмоция детективі', roleplay: 'AI Role Play', perspective: 'Көзқарасты ауыстыру', memory: 'Эмоция жұптары', adventure: '3D шытырман оқиға', mixer: 'Эмоция араластырғышы', tone: 'Хабарлама реңкі', future: 'Болашақ таңдаулар', team: 'Топтық эмпатия', garden: 'Эмоция бағы', mystery: 'Құпия сандық', botbuilder: 'Build Your EmoBot' }
const today = () => new Date().toISOString().slice(0, 10)

// ---------------- 3D ----------------
const pavingTex = () => canvasTex('vc-pave', 512, 512, (g, w, h) => {
  g.fillStyle = '#C7D6E0'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(100, 136, 160,.45)'; g.lineWidth = 4
  for (let r = 60; r < 256; r += 50) { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke() }
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; g.beginPath(); g.moveTo(256 + Math.cos(a) * 60, 256 + Math.sin(a) * 60); g.lineTo(256 + Math.cos(a) * 256, 256 + Math.sin(a) * 256); g.stroke() }
})
const flagTex = () => canvasTex('vc-flag', 128, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8BC9F0'); gr.addColorStop(1, '#58AADC'); g.fillStyle = gr
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h * 0.85); g.lineTo(0, h); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 7; g.beginPath(); g.moveTo(64, 150); g.bezierCurveTo(28, 120, 34, 84, 64, 102); g.bezierCurveTo(94, 84, 100, 120, 64, 150); g.stroke()
})
function Backdrop() {
  const ring = useRef()
  useFrame(({ clock }) => { if (ring.current) ring.current.material.emissiveIntensity = 1.8 + Math.sin(clock.elapsedTime * 2) * 0.5 })
  return (
    <>
      <directionalLight position={[-5, 9, 7]} intensity={1.1} color="#FFF3E2" />
      <mesh position={[0, 6, -24]}><planeGeometry args={[120, 50]} /><meshBasicMaterial color="#BFD6FF" toneMapped={false} /></mesh>
      <Cloud position={[-6, 8, -18]} scale={3} /><Cloud position={[8, 9.5, -20]} scale={3.4} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02}><circleGeometry args={[40, 64]} /><meshStandardMaterial color="#9BCB86" roughness={0.9} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 1]}><circleGeometry args={[7.5, 64]} /><meshStandardMaterial map={pavingTex()} roughness={0.8} /></mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.04, 1]}><torusGeometry args={[5.4, 0.07, 8, 120]} /><meshStandardMaterial color="#DDEFFF" emissive="#7FC8FF" emissiveIntensity={1.8} toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.05, 1.6]} geometry={heartGeom(0.01, 0.01)} scale={3.2}><meshBasicMaterial color="#F7B6E2" transparent opacity={0.45} toneMapped={false} /></mesh>
      {/* Сол: сакура мен жүрек-ту */}
      <TreeMini position={[-9.5, 0, -6]} scale={3.4} />
      <group position={[-7.6, 0, -1.6]}><mesh position-y={2.4} material={toy('#8A6248')}><cylinderGeometry args={[0.12, 0.14, 4.8, 10]} /></mesh><mesh position={[0.5, 4.5, 0]} rotation-z={Math.PI / 2} material={toy('#8A6248')}><cylinderGeometry args={[0.07, 0.07, 1.4, 8]} /></mesh><mesh position={[0.65, 3.6, 0.05]}><planeGeometry args={[1.1, 1.8]} /><meshStandardMaterial map={flagTex()} transparent side={THREE.DoubleSide} /></mesh></group>
      <Crystals position={[-7.4, 1.0, 3.4]} scale={1.8} />
      {/* Оң: тас арка, жүрек-портал, сарқырама */}
      <group position={[8.4, 0, -6]}>
        <mesh position-y={2.2} geometry={slab(6, 4.4, 2.8, 0.4, 0.1)} material={toy('#B3C8D6', { roughness: 0.85 })} />
        {[-1.7, 1.7].map(x => <mesh key={x} position={[x, 5.6, 0.8]} geometry={slab(0.9, 3.2, 0.9, 0.1, 0.04)} material={toy('#C0D1DC', { roughness: 0.8 })} />)}
        <mesh position={[0, 7.2, 0.8]}><torusGeometry args={[1.7, 0.45, 10, 32, Math.PI]} /><meshStandardMaterial color="#C0D1DC" roughness={0.8} /></mesh>
        <mesh position={[0, 5.9, 0.8]}><planeGeometry args={[2.5, 3.6]} /><meshStandardMaterial color="#BFE4FF" emissive="#8FCBFF" emissiveIntensity={0.8} transparent opacity={0.85} /></mesh>
        <mesh position={[0, 6.0, 0.9]} geometry={heartGeom(0.04, 0.03)} scale={0.9}><meshStandardMaterial color="#F2FBFF" emissive="#BFE8FF" emissiveIntensity={1.4} toneMapped={false} /></mesh>
        <WaterfallMini position={[-0.6, 2.2, 1.45]} scale={[3, 1.8, 1]} />
      </group>
      <mesh position={[7.6, 0.03, -2.4]} rotation-x={-Math.PI / 2}><circleGeometry args={[2.4, 40]} /><meshPhysicalMaterial color="#86CCF2" roughness={0.05} clearcoat={1} transparent opacity={0.9} /></mesh>
      {[[-6, 5, 0.9], [-4.4, 6.2, 0.8], [5.6, 5.4, 0.9], [7.2, 3.6, 1]].map(([x, z, s], k) => <mesh key={k} position={[x, 0.55 * s, z]} scale={[1.2 * s, 0.75 * s, 1 * s]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={k % 2 ? '#8CC3EB' : '#A6D1F2'} roughness={0.8} /></mesh>)}
    </>
  )
}
function Trophy() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.35; g.current.position.y = 1.35 + Math.sin(clock.elapsedTime * 1.6) * 0.06 } })
  const star = useMemo(() => crystal('#9CC4FF', '#E6F5FF', { transparent: true, opacity: 0.9, emissiveIntensity: 0.45, iridescence: 1 }), [])
  return (
    <group>
      <mesh position-y={0.18} material={toy('#B8DBF2', { roughness: 0.3, clearcoat: 0.8 })}><cylinderGeometry args={[0.95, 1.05, 0.36, 48]} /></mesh>
      <mesh position-y={0.4} material={toy('#D8EDFA', { roughness: 0.25 })}><cylinderGeometry args={[0.78, 0.88, 0.12, 48]} /></mesh>
      <mesh position-y={0.47} rotation-x={-Math.PI / 2}><torusGeometry args={[0.8, 0.03, 8, 64]} /><meshStandardMaterial color="#DDF1FF" emissive="#9CDAFF" emissiveIntensity={2} toneMapped={false} /></mesh>
      <group ref={g} position-y={1.35}>
        <mesh geometry={starGeom(0.28, 0.12)} scale={1.25} material={star} />
        <mesh position-z={0.22} geometry={starGeom(0.05, 0.03)} scale={0.45} material={gold('#FFD24A')} />
        <sprite scale={2.8}><spriteMaterial map={glowTex()} color="#DEF2FF" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      </group>
      <Sparkle position={[-0.8, 2.2, 0.2]} scale={0.1} /><Sparkle position={[0.85, 1.9, 0.3]} scale={0.08} phase={2} color="#FFE08A" />
    </group>
  )
}
function JumpBot() {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) g.current.position.y = Math.abs(Math.sin(clock.elapsedTime * 2.6)) * 0.22 })
  return <group ref={g}><Robot pose="cheer" face="joy" shadow={false} /></group>
}

export default function Victory3D() {
  const { s, set, reward } = useApp()
  const g = (location.hash.match(/[?&]g=([a-z0-9]+)/i) || [])[1] || 'game'
  const claimedRef = useRef(null)
  if (claimedRef.current === null) claimedRef.current = s.games?.victory?.[g] === today()
  const claimed = claimedRef.current
  const lvl = levelFromXp(s.xp), cur = s.xp - xpForLevel(lvl), need = xpForLevel(lvl + 1) - xpForLevel(lvl)
  const [refl, setRefl] = useState(false)
  useEffect(() => { const t = setTimeout(() => setRefl(true), 3200); return () => clearTimeout(t) }, [])
  const conf = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ l: (i * 53) % 100, t: (i * 37) % 100, r: (i * 47) % 180, c: ['#9AD2F6', '#7FE3D4', '#FFB8D6', '#8BC9F0'][i % 4], d: (i % 5) * 0.4 })), [])

  useEffect(() => {
    fireworks(); chime('win'); speak('Жарайсың! Сен керемет ойнадың!')
    if (!claimedRef.current) {
      reward({ xp: XP, coins: COINS, reason: `Жеңіс: ${NAMES[g] || 'ойын'}` })
      set(x => ({ ...x, games: { ...x.games, victory: { ...(x.games?.victory || {}), [g]: today() } } }))
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="vc">
      <style>{CSS}</style>
      <div className="vc-top"><a href="#/games" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a><i /><b>EQ ойындар</b></div>
      <section className="vc-panel">
        <CardScene camera={{ position: [0, 5.2, 21], fov: 40 }} target={[0, 3.2, 0]} lights={{ intensity: 0.95, env: 0.6 }} label="Жеңіс бағы: сакура, жүрек-портал, сарқырама, жарқыраған тас алаң">
          <Backdrop />
        </CardScene>
        <div className="vc-hearts"><span><Heart strokeWidth={0} fill="#fff" /></span>{[0, 1, 2].map(i => <Heart key={i} strokeWidth={0} fill="#FF5FAE" />)}</div>
        <div className="vc-lvl">
          <Slot className="vc-gem" camera={{ position: [0, 0, 3.3], fov: 30 }} target={[0, 0, 0]}><LevelGem /></Slot>
          <div><b>{lvl}-деңгей</b><i><em style={{ width: `${Math.min(100, (cur / need) * 100)}%` }} /></i></div>
          <small>{cur} / {need} XP</small>
        </div>

        <motion.div className="vc-card" initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16 }}>
          {conf.map((c, i) => <i key={i} className="vc-conf" style={{ left: `${c.l}%`, top: `${c.t}%`, background: c.c, transform: `rotate(${c.r}deg)`, animationDelay: `${c.d}s` }} />)}
          <Slot className="vc-bot" camera={{ position: [0, 1.5, 6.6], fov: 30 }} target={[0, 1.45, 0]} label="Airi қуанып секіріп жатыр"><group rotation-y={0.35}><JumpBot /></group></Slot>
          <Slot className="vc-star" camera={{ position: [0, 1.5, 6.4], fov: 30 }} target={[0, 1.05, 0]} label="Кристалл жұлдыз-кубок"><Trophy /></Slot>
          <div className="vc-right">
            <h1>Жарайсың!</h1>
            <p className="vc-game">{NAMES[g] || 'Ойын'} аяқталды</p>
            <div className="vc-rew"><span className="vc-st">★</span><b>+{XP} XP</b></div>
            <div className="vc-rew"><Slot className="vc-coin" camera={{ position: [0, 0, 3], fov: 30 }} target={[0, 0, 0]}><Coin /></Slot><b>+{COINS} тиын</b></div>
            <button className="vc-refl" onClick={() => setRefl(true)}>💭 Ой жүгірту</button>
            {claimed && <small className="vc-note">Бұл ойынның бүгінгі сыйлығы бұрын алынған</small>}
          </div>
          <div className="vc-btns">
            <a href="#/games" className="vc-b main" onClick={() => uiSound('tap')}>Картаға қайту<ChevronRight strokeWidth={2.6} /></a>
            <a href="#/achievements/cert" className="vc-b" onClick={() => uiSound('tap')}><Award strokeWidth={2} />Мақтау қағазы</a>
          </div>
        </motion.div>
      </section>
      <Reflection open={refl} onClose={() => setRefl(false)} game={g} />
    </div>
  )
}

const CSS = `
.vc { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.vc-top { position: relative; z-index: 2; display: flex; align-items: center; gap: calc(30 * var(--u)); margin: calc(-78 * var(--u)) 0 0 calc(22 * var(--u)); } .vc-top a { display: flex; align-items: center; gap: calc(12 * var(--u)); font-size: calc(22 * var(--u)); color: #2282B8; font-weight: 500; } .vc-top a svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); } .vc-top i { width: 1.5px; height: calc(40 * var(--u)); background: #CCE2F0; } .vc-top b { font-family: 'Onest', sans-serif; font-size: calc(40 * var(--u)); font-weight: 800; color: #12242E; }
.vc-panel { position: relative; margin-top: calc(26 * var(--u)); height: calc(850 * var(--u)); border-radius: calc(36 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #BFD6FF, #DCEBD0); border: 3px solid rgba(255,255,255,.9); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 146, 190,.5); }
.vc-hearts { position: absolute; z-index: 2; left: calc(38 * var(--u)); top: calc(36 * var(--u)); display: flex; align-items: center; gap: calc(8 * var(--u)); height: calc(64 * var(--u)); padding: 0 calc(22 * var(--u)) 0 calc(10 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.45); border: 2px solid rgba(255,255,255,.85); backdrop-filter: blur(10px); }
.vc-hearts > span { width: calc(48 * var(--u)); height: calc(48 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 40% 35%, #FFC3E6, #E46AB8); box-shadow: 0 0 14px rgba(255,120,200,.7); } .vc-hearts > span svg { width: 60%; height: 60%; } .vc-hearts > svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); filter: drop-shadow(0 2px 4px rgba(255,80,160,.45)); }
.vc-lvl { position: absolute; z-index: 2; right: calc(30 * var(--u)); top: calc(30 * var(--u)); display: flex; align-items: center; gap: calc(14 * var(--u)); width: calc(390 * var(--u)); height: calc(74 * var(--u)); padding: 0 calc(22 * var(--u)) 0 calc(8 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.7); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(10px); }
.vc-gem { width: calc(70 * var(--u)); height: calc(70 * var(--u)); flex: none; } .vc-lvl > div { flex: 1; } .vc-lvl b { font-size: calc(21 * var(--u)); font-weight: 700; color: #12242E; } .vc-lvl i { display: block; height: calc(12 * var(--u)); margin-top: 6px; border-radius: 999px; background: #DCEDF8; overflow: hidden; } .vc-lvl em { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #3EADF0, #7BCCFF); } .vc-lvl small { align-self: flex-end; margin-bottom: calc(16 * var(--u)); font-size: calc(15 * var(--u)); color: #273B46; white-space: nowrap; }
.vc-card { position: absolute; z-index: 2; left: 50%; top: calc(176 * var(--u)); width: calc(880 * var(--u)); height: calc(540 * var(--u)); margin-left: calc(-440 * var(--u)); border-radius: calc(46 * var(--u)); background: rgba(247, 252, 255,.7); border: 2.5px solid rgba(255,255,255,.95); backdrop-filter: blur(14px); box-shadow: 0 30px 70px -30px rgba(40, 117, 160,.55); }
.vc-conf { position: absolute; width: calc(12 * var(--u)); height: calc(26 * var(--u)); border-radius: 3px; opacity: .85; animation: vcConf 3.2s ease-in-out infinite; } @keyframes vcConf { 50% { translate: 0 calc(10 * var(--u)); rotate: 25deg; } }
.vc-bot { position: absolute; left: calc(10 * var(--u)); top: calc(-120 * var(--u)); width: calc(400 * var(--u)); height: calc(520 * var(--u)); }
.vc-star { position: absolute; left: calc(318 * var(--u)); top: calc(196 * var(--u)); width: calc(230 * var(--u)); height: calc(210 * var(--u)); }
.vc-right { position: absolute; left: calc(540 * var(--u)); right: calc(40 * var(--u)); top: calc(60 * var(--u)); display: flex; flex-direction: column; align-items: flex-start; gap: calc(14 * var(--u)); }
.vc-right h1 { margin: 0 0 0 calc(-120 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(70 * var(--u)); font-weight: 900; color: #12242E; letter-spacing: -.01em; white-space: nowrap; }
.vc-game { margin: calc(-6 * var(--u)) 0 calc(6 * var(--u)) calc(-110 * var(--u)); font-size: calc(18 * var(--u)); color: #45A6E0; font-weight: 600; }
.vc-rew { display: flex; align-items: center; gap: calc(16 * var(--u)); width: calc(260 * var(--u)); height: calc(74 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.75); box-shadow: 0 10px 24px -18px rgba(50, 127, 170,.6); } .vc-rew b { font-family: 'Onest', sans-serif; font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; white-space: nowrap; }
.vc-st { width: calc(48 * var(--u)); height: calc(48 * var(--u)); display: grid; place-items: center; font-size: calc(46 * var(--u)); color: #FFC83A; text-shadow: 0 2px 6px rgba(220,150,0,.5); } .vc-coin { width: calc(52 * var(--u)); height: calc(52 * var(--u)); flex: none; }
.vc-refl { height: calc(46 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: #fff; border: 2px solid #B6E3FF; color: #2F95CF; font-weight: 700; font-size: calc(18 * var(--u)); }
.vc-note { font-size: calc(14 * var(--u)); color: #859AA6; }
.vc-btns { position: absolute; left: calc(80 * var(--u)); right: calc(70 * var(--u)); bottom: calc(44 * var(--u)); display: grid; grid-template-columns: 1fr 1fr; gap: calc(26 * var(--u)); }
.vc-b { display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); height: calc(72 * var(--u)); border-radius: 999px; font-size: calc(26 * var(--u)); font-weight: 600; color: #1E6286; background: rgba(255,255,255,.7); border: 2px solid #45A6E0; } .vc-b svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.vc-b.main { color: #fff; border-color: transparent; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); }
@media (max-width: 1023px) {
  .vc { --u: 1px; } .vc-top { margin: 4px 0 0; gap: 12px; } .vc-top a { font-size: 14px; } .vc-top b { font-size: 20px; }
  .vc-panel { height: 760px; margin-top: 12px; border-radius: 24px; } .vc-hearts { left: 10px; top: 10px; height: 44px; } .vc-hearts > span { width: 32px; height: 32px; } .vc-hearts > svg { width: 22px; height: 22px; }
  .vc-lvl { right: 10px; top: 62px; width: auto; height: 52px; left: 10px; } .vc-gem { width: 46px; height: 46px; } .vc-lvl b { font-size: 14px; } .vc-lvl small { font-size: 12px; margin-bottom: 10px; }
  .vc-card { left: 10px; right: 10px; width: auto; margin-left: 0; top: 140px; height: 590px; border-radius: 28px; }
  .vc-bot { left: -10px; top: -30px; width: 190px; height: 250px; } .vc-star { left: auto; right: 10px; top: 40px; width: 150px; height: 160px; }
  .vc-right { left: 20px; right: 20px; top: 220px; align-items: center; } .vc-right h1 { margin: 0; font-size: 40px; } .vc-game { margin: 0; font-size: 14px; } .vc-rew { width: 100%; height: 54px; justify-content: center; } .vc-rew b { font-size: 22px; } .vc-st { font-size: 30px; } .vc-coin { width: 36px; height: 36px; }
  .vc-btns { left: 16px; right: 16px; bottom: 18px; grid-template-columns: 1fr; gap: 10px; } .vc-b { height: 52px; font-size: 17px; }
}
`
