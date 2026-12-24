// 63-блок: Болашақ таңдаулар (12-eq-games-10) — 3D мектеп дәлізі: шкафтар, сакура көрінген терезелер,
// орындықта мұңайып отырған дос, алдыңғы жоспарда рюкзак асынған Аяру, ортада Airi. Әр таңдау сахнаны өзгертеді
// (қасына барады / телефонмен хабарлама жібереді / ересек келеді), оң жақта «Оқиға жолы» ағашы ашылады.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Gamepad2, GitBranch, HeartHandshake, BarChart3, Users, MessageCircleMore, Play, Heart, Sparkles, RotateCcw, Share2, LifeBuoy, HandHeart } from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Kid } from '../three/library/Coop3D'
import { Heart as Heart3D, Sparkle, Float } from '../three/library/Props'
import { Monstera, canvasTex } from '../three/library/PetRoom3D'
import { toy, slab, glowTex } from '../three/library/materials'

const STORY = {
  start: { text: 'Сабақтан кейін дәлізде досыңның жалғыз отырғанын көрдің. Ол сәл мұңлы сияқты. Сен не істейсің?', choices: [{ t: 'Қасына барамын', to: 'go', icon: Users }, { t: 'Хабарлама жазамын', to: 'msg', icon: MessageCircleMore }] },
  go: { text: 'Қасына барып отырдың. Ол ақырын: «Бақылаудан нашар баға алдым, үйдегілер ренжиді-ау», — деді. Енді не істейсің?', choices: [{ t: 'Үндемей тыңдап, қолдау айтамын', to: 'happy', icon: Heart }, { t: 'Мұғалімге бірге барайық деймін', to: 'help', icon: LifeBuoy }] },
  msg: { text: 'Телефонды алып, досыңа хабарлама жаза бастадың. Не деп жазасың?', choices: [{ t: '«Не болды? Сөйлескің келсе, мен барамын»', to: 'talk', icon: MessageCircleMore }, { t: 'Өзімнің де мұңайған кезімді жазамын', to: 'support', icon: HandHeart }, { t: 'Сынып жетекшісіне де хабарлаймын', to: 'help', icon: LifeBuoy }] },
  happy: { end: true, title: 'Досың қуанды', text: 'Ол сенің жанында екеніңе қуанып, күлімсіреді. Кейде жай ғана қасында болу — ең үлкен қолдау.', color: '#5FE3C4' },
  talk: { end: true, title: 'Әңгіме ашылды', text: 'Досың не болғанын айтып берді. Ашық сұрақ қойып, тыңдағаның оған жеңілдік әкелді.', color: '#FFC24A' },
  help: { end: true, title: 'Басқа көмек керек болды', text: 'Мәселе үлкен болып шықты — сенімді ересекке бірге бардыңдар. Көмек сұрау — күштіліктің белгісі.', color: '#6FB8FF' },
  support: { end: true, title: 'Сен де қолдау алдың', text: 'Өз тәжірибеңмен бөліскенің үшін досың да саған жылы сөз айтты. Қолдау — екі жақты!', color: '#FF8FB8' },
}
const ENDS = ['happy', 'talk', 'help', 'support']
// Ағаш: түйін орындары (u бірлігі, панель ішінде)
const POS = { start: [76, 300], go: [250, 200], msg: [250, 392], happy: [452, 128], talk: [452, 262], help: [452, 392], support: [452, 534] }
const EDGES = [['start', 'go'], ['start', 'msg'], ['go', 'happy'], ['go', 'help'], ['msg', 'talk'], ['msg', 'help'], ['msg', 'support']]
const NODE_UI = { start: { label: 'Бастау', icon: Play }, go: { label: 'Қасына барамын', icon: Users }, msg: { label: 'Хабарлама жазамын', icon: MessageCircleMore }, happy: { label: 'Досың қуанды', icon: Heart }, talk: { label: 'Әңгіме ашылды', icon: Users }, help: { label: 'Басқа көмек керек болды', icon: Sparkles }, support: { label: 'Сен де қолдау алдың', icon: HandHeart } }

// ---------------- 3D: мектеп дәлізі ----------------
const blossomTex = () => canvasTex('fc-blossom', 512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#D8E8FF'); gr.addColorStop(1, '#E6F4FF'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(140, 179, 200,.35)'; [[60, 120, 50, 260], [150, 80, 40, 300], [330, 140, 60, 240], [420, 100, 44, 280]].forEach(([x, y, ww, hh]) => g.fillRect(x, y, ww, hh))
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 240; i++) { g.fillStyle = ['#F7B6D8', '#EFA0CB', '#FBD0E6', '#E79AD0'][i % 4]; g.globalAlpha = 0.75; g.beginPath(); g.arc(rnd() * w, h * 0.1 + rnd() * h * 0.55, 8 + rnd() * 24, 0, Math.PI * 2); g.fill() }
  g.globalAlpha = 1; g.fillStyle = '#A9D69A'; g.fillRect(0, h * 0.78, w, h * 0.22)
})
const posterTex = () => canvasTex('fc-poster', 256, 360, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#86C8F0'); gr.addColorStop(1, '#55A8D8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(w / 2, h * 0.42, 50, 0, Math.PI * 2); g.fill(); g.fillRect(40, h * 0.72, w - 80, 14); g.fillRect(60, h * 0.8, w - 120, 10) })
function Corridor() {
  const locker = toy('#B8DBF2', { roughness: 0.45, clearcoat: 0.4 }), lockerD = toy('#A0CBE6', { roughness: 0.5 })
  return (
    <>
      <directionalLight position={[6, 8, 2]} intensity={1.15} color="#FFF0DC" />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -8]}><planeGeometry args={[12, 40]} /><meshPhysicalMaterial color="#D3E2EC" roughness={0.16} clearcoat={0.8} clearcoatRoughness={0.15} /></mesh>
      <mesh position={[0, 7, -8]} rotation-x={Math.PI / 2}><planeGeometry args={[12, 40]} /><meshStandardMaterial color="#EEF5FA" /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[0, 6.95, 2 - i * 3.2]} rotation-x={Math.PI / 2}><planeGeometry args={[2.6, 0.5]} /><meshBasicMaterial color="#FFFFFF" toneMapped={false} /></mesh>)}
      <mesh position={[-5.5, 3.5, -8]} rotation-y={Math.PI / 2}><planeGeometry args={[40, 7]} /><meshStandardMaterial color="#DEECF6" /></mesh>
      {/* Шкафтар */}
      {Array.from({ length: 16 }, (_, i) => (
        <group key={i} position={[-5.2, 0, 2.2 - i * 1.15]}>
          <mesh position-y={2.0} material={i % 2 ? locker : lockerD}><boxGeometry args={[0.6, 4.0, 1.1]} /></mesh>
          {[2.9, 3.1, 3.3].map(y => <mesh key={y} position={[0.31, y, 0]} material={toy('#88BAD8')}><boxGeometry args={[0.02, 0.05, 0.6]} /></mesh>)}
          <mesh position={[0.32, 2.2, 0.38]} material={toy('#E6F5FF', { metalness: 0.5 })}><boxGeometry args={[0.04, 0.3, 0.06]} /></mesh>
        </group>
      ))}
      {/* Терезелер */}
      <mesh position={[5.5, 3.5, -8]} rotation-y={-Math.PI / 2}><planeGeometry args={[40, 7]} /><meshStandardMaterial color="#EAF2F8" /></mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} position={[5.45, 3.3, 0.5 - i * 4.2]} rotation-y={-Math.PI / 2}>
          <mesh><planeGeometry args={[3.8, 4.8]} /><meshBasicMaterial map={blossomTex()} toneMapped={false} /></mesh>
          {[-1.9, 0, 1.9].map(x => <mesh key={x} position={[x, 0, 0.04]}><boxGeometry args={[0.12, 4.9, 0.1]} /><meshStandardMaterial color="#F4FBFF" /></mesh>)}
          {[-2.4, 0.4, 2.4].map(y => <mesh key={y} position={[0, y, 0.04]}><boxGeometry args={[3.9, 0.12, 0.1]} /><meshStandardMaterial color="#F4FBFF" /></mesh>)}
        </group>
      ))}
      <sprite position={[4.2, 3.4, -2]} scale={[5, 7, 1]}><spriteMaterial map={glowTex()} color="#FFF3E2" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <mesh position={[-4.88, 4.4, -6]} rotation-y={Math.PI / 2}><planeGeometry args={[1.1, 1.5]} /><meshStandardMaterial map={posterTex()} /></mesh>
      <mesh position={[0, 3.5, -26]}><planeGeometry args={[12, 7]} /><meshStandardMaterial color="#E3EFF7" /></mesh>
      <Monstera position={[2.2, 0, -5.4]} scale={1.3} />
    </>
  )
}
function Bench(p) {
  const wood = toy('#C99E73', { roughness: 0.55 }), metal = toy('#B0C1CC', { metalness: 0.5, roughness: 0.3 })
  return (
    <group {...p}>
      <mesh position-y={0.95} geometry={slab(2.8, 0.12, 0.8, 0.04, 0.02)} material={wood} />
      {[-1.2, 1.2].map(x => <mesh key={x} position={[x, 0.45, 0]} material={metal}><boxGeometry args={[0.1, 0.9, 0.7]} /></mesh>)}
    </group>
  )
}
function Phone({ on, ...p }) {
  const g = useRef()
  useFrame(({ clock }) => { if (g.current) { g.current.visible = on; g.current.rotation.z = Math.sin(clock.elapsedTime * 1.5) * 0.05 } })
  return (
    <group ref={g} {...p}>
      <mesh geometry={slab(0.5, 0.9, 0.06, 0.08, 0.02)} material={toy('#324F60', { roughness: 0.3 })} />
      <mesh position-z={0.045}><planeGeometry args={[0.42, 0.8]} /><meshStandardMaterial color="#B9D4FF" emissive="#8FB6FF" emissiveIntensity={0.8} /></mesh>
      {[0.22, 0.02, -0.18].map((y, i) => <mesh key={y} position={[i % 2 ? 0.06 : -0.06, y, 0.05]}><planeGeometry args={[0.26, 0.12]} /><meshBasicMaterial color={i % 2 ? '#FFFFFF' : '#8BD3FF'} /></mesh>)}
    </group>
  )
}
function Flyers({ on }) {
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.visible = on
    g.current.children.forEach((c, i) => { const k = (clock.elapsedTime * 0.45 + i / 3) % 1; c.position.set(-1.6 + k * 4.3, 2.6 + Math.sin(k * Math.PI) * 1.2, 1.8 - k * 4.0); c.scale.setScalar(0.3 + Math.sin(k * Math.PI) * 0.15) })
  })
  return <group ref={g}>{[0, 1, 2].map(i => <mesh key={i}><sphereGeometry args={[0.5, 20, 14]} /><meshStandardMaterial color="#B6E3FF" emissive="#8BD3FF" emissiveIntensity={0.6} transparent opacity={0.85} /></mesh>)}</group>
}
const lerpTo = (obj, [x, y, z], ry, dt, k = 2.4) => { if (!obj) return; const a = 1 - Math.exp(-dt * k); obj.position.x += (x - obj.position.x) * a; obj.position.y += (y - obj.position.y) * a; obj.position.z += (z - obj.position.z) * a; obj.rotation.y += (ry - obj.rotation.y) * a }
const CAM = {
  start: { p: [-0.6, 3.0, 8.4], t: [0.7, 1.9, -1.0] },
  go: { p: [-0.6, 2.7, 4.6], t: [2.0, 1.8, -1.3] },
  msg: { p: [-1.4, 3.0, 7.0], t: [0.8, 2.1, -1.2] },
}
function Rig({ node }) {
  const { camera } = useThree()
  const tgt = useRef(new THREE.Vector3(...CAM.start.t)), P = useMemo(() => new THREE.Vector3(), []), T = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const c = CAM[node] || (STORY[node]?.end ? CAM.go : CAM.start)
    P.set(...c.p); T.set(...c.t); const a = 1 - Math.exp(-dt * 2)
    camera.position.lerp(P, a); tgt.current.lerp(T, a); camera.lookAt(tgt.current)
  })
  return null
}
function Story({ node, path }) {
  const me = useRef(), adult = useRef(), bot = useRef()
  const went = path.includes('go'), texted = path.includes('msg'), end = STORY[node]?.end ? node : null
  const friendMood = end && end !== 'help' ? 'happy' : end === 'help' ? 'happy' : 'sad'
  useFrame((_, dt) => {
    lerpTo(me.current, went ? [1.15, 1.38, -1.05] : [-2.25, 0.85, 4.7], went ? 1.25 : 2.6, dt)
    if (me.current) { const s = went ? 1.0 : 1.6; me.current.scale.setScalar(me.current.scale.x + (s - me.current.scale.x) * (1 - Math.exp(-dt * 2.4))) }
    lerpTo(adult.current, end === 'help' ? [3.4, 1.95, 0.4] : [4.2, 1.95, -11], end === 'help' ? -2.2 : 0, dt, 1.4)
    lerpTo(bot.current, went ? [-0.6, 0, -2.4] : [0.1, 0, 0.9], went ? 1.1 : 0.55, dt)
  })
  return (
    <>
      <Rig node={node} />
      <Corridor />
      <Bench position={[2.4, 0, -1.4]} rotation-y={-Math.PI / 2} />
      <group position={[2.65, 1.42, -1.75]} rotation-y={-1.25}><Kid girl mood={friendMood} pad={false} top="#EDE4D6" hair="#3A2418" /></group>
      <mesh position={[2.95, 0.45, 0.1]} geometry={slab(0.8, 0.9, 0.45, 0.16, 0.06)} material={toy('#A0D4F5', { roughness: 0.6 })} />
      <group ref={me} position={[-2.25, 0.85, 4.7]} rotation-y={2.6} scale={1.6}>
        <Kid girl pad={false} bag="#EDE3D2" top="#A0D4F5" />
        <Phone on={texted && !went} position={[0, 0.25, 0.78]} rotation-x={-0.4} />
      </group>
      <group ref={adult} position={[4.2, 1.95, -11]}><group scale={1.45}><Kid girl={false} pad={false} top="#7FA8E8" hair="#4A3020" /></group></group>
      <group ref={bot} position={[-0.1, 0, 0.9]} rotation-y={0.55}><Robot pose={end ? 'cheer' : went ? 'heartHands' : 'invite'} face={end ? 'joy' : 'happy'} shadow={false} scale={0.75} /></group>
      <Flyers on={texted && !end} />
      {[[-1.2, 0, -9, '#F4B6D2'], [0.6, 0, -12, '#8FB6F0'], [-0.2, 0, -15, '#B6E3FF']].map(([x, y, z, c], i) => <Float key={i} amp={0.05} speed={3} phase={i} position={[x, 1.6 + y, z]}><Kid girl={i !== 1} pad={false} bag="#88BAD8" top={c} rotation-y={Math.PI} scale={0.9} /></Float>)}
      {end && end !== 'help' && <group position={[1.9, 3.3, -1.4]}>{[[-0.5, 0], [0.4, 0.4], [0.1, 0.9]].map(([x, y], i) => <Float key={i} amp={0.12} speed={1.5} phase={i} position={[x, y, 0]}><Heart3D scale={0.35} color={end === 'support' ? '#FF7FB0' : '#FF5FAE'} /></Float>)}</group>}
      {end && <><Sparkle position={[2.8, 3.8, -2]} scale={0.14} /><Sparkle position={[1.2, 3.4, -2.2]} scale={0.1} phase={2} color="#FFE08A" /></>}
    </>
  )
}

// ---------------- UI ----------------
export default function FutureChoices3D() {
  const { s, set, reward, unlock } = useApp()
  const [node, setNode] = useState('start')
  const [path, setPath] = useState(['start'])
  const seen = s.games?.future2?.endings || []
  const n = STORY[node]

  const choose = (c) => {
    uiSound('tap'); setNode(c.to); setPath(p => [...p, c.to])
    const nx = STORY[c.to]
    if (nx.end) {
      chime('win')
      if (!seen.includes(c.to)) {
        const all = [...seen, c.to]
        set(x => ({ ...x, games: { ...x.games, future2: { endings: all } } }))
        reward({ xp: 20, coins: 8, reason: 'Жаңа аяқталу ашылды' })
        if (all.length >= 3) unlock('future')
        if (all.length === ENDS.length) fireworks()
      }
    }
  }
  const restart = () => { setNode('start'); setPath(['start']); uiSound('tap') }
  const onPath = (a, b) => { const i = path.indexOf(a); return i >= 0 && path[i + 1] === b }

  return (
    <div className="fc">
      <style>{CSS}</style>
      <a href="#/games" className="fc-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="fc-head">
        <Gamepad2 className="fc-gp" strokeWidth={2} />
        <div>
          <h1>Болашақ таңдаулар</h1>
          <div className="fc-tags"><span><GitBranch strokeWidth={2.2} />Интерактивті оқиға</span><i /><span>Әлеуметтік қолдау</span><i /><span><BarChart3 strokeWidth={2.4} />Эмпатия</span></div>
        </div>
        <Slot className="fc-hero" camera={{ position: [0, 1.5, 6.2], fov: 30 }} target={[0, 1.35, 0]} label="Airi қол бұлғап тұр"><group rotation-y={-0.3}><Robot pose="wave" face="joy" shadow={false} /></group></Slot>
      </div>

      <div className="fc-grid">
        <section className="fc-story">
          <div className="fc-stage">
            <CardScene camera={{ position: CAM.start.p, fov: 42 }} target={CAM.start.t} lights={{ intensity: 0.9, env: 0.6 }} label={n.text}>
              <Story node={node} path={path} />
            </CardScene>
            {n.end && <motion.div className="fc-badge" style={{ '--c': n.color }} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><Sparkles strokeWidth={2.2} />{n.title}</motion.div>}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={node} className="fc-body" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <p>{n.text}</p>
              <div className={`fc-ch n${n.end ? 1 : n.choices.length}`}>
                {n.end ? <button className="fc-btn main" onClick={restart}><RotateCcw strokeWidth={2.4} /><span>Басқа жолды көру</span><ChevronRight strokeWidth={2.6} /></button>
                  : n.choices.map((c, i) => <motion.button key={c.t} className={`fc-btn ${i === 0 ? 'main' : ''}`} onClick={() => choose(c)} whileTap={{ scale: 0.97 }}><c.icon strokeWidth={2.2} /><span>{c.t}</span><ChevronRight strokeWidth={2.6} /></motion.button>)}
              </div>
            </motion.div>
          </AnimatePresence>
        </section>

        <aside className="fc-tree">
          <h3><Share2 strokeWidth={2.2} />Оқиға жолы</h3>
          <div className="fc-map">
            <svg viewBox="0 0 520 620" preserveAspectRatio="none" aria-hidden>
              {EDGES.map(([a, b]) => {
                const [x1, y1] = POS[a], [x2, y2] = POS[b], on = onPath(a, b)
                const sx = x1 + (a === 'start' ? 46 : 58), ex = x2 - 60, mx = (sx + ex) / 2
                return <path key={a + b} d={`M${sx} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${ex} ${y2}`} className={on ? 'on' : ''} />
              })}
              {EDGES.filter(([a, b]) => onPath(a, b)).map(([a, b]) => { const [x2, y2] = POS[b]; return <circle key={'d' + b} cx={x2 - 60} cy={y2} r="7" className="dot" /> })}
            </svg>
            {Object.entries(POS).map(([k, [x, y]]) => {
              const N = NODE_UI[k], isEnd = ENDS.includes(k), visited = path.includes(k), opened = isEnd && seen.includes(k)
              return (
                <div key={k} className={`fc-node ${k === 'start' ? 'st' : isEnd ? 'end' : 'mid'} ${visited ? 'vis' : ''} ${node === k ? 'cur' : ''} ${opened ? 'open' : ''}`} style={{ left: `${(x / 520) * 100}%`, top: `${(y / 620) * 100}%`, '--c': STORY[k]?.color || '#9AD2F6' }}>
                  <N.icon strokeWidth={2.2} /><span>{N.label}</span>
                </div>
              )
            })}
          </div>
          <p className="fc-count">{seen.length}/{ENDS.length} аяқталу ашылды</p>
          <button className="fc-again" onClick={restart}><RotateCcw strokeWidth={2.4} />Қайта ойнау</button>
        </aside>
      </div>
    </div>
  )
}

const CSS = `
.fc { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.fc-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(12 * var(--u)); height: calc(44 * var(--u)); padding: 0 calc(20 * var(--u)) 0 calc(16 * var(--u)); margin: calc(-82 * var(--u)) 0 0 calc(12 * var(--u)); border-radius: 999px; border: 1.5px solid #D3E9F6; background: rgba(255,255,255,.6); font-size: calc(19 * var(--u)); color: #2282B8; font-weight: 500; } .fc-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.fc-head { position: relative; display: flex; align-items: flex-start; gap: calc(20 * var(--u)); margin: calc(32 * var(--u)) 0 0 calc(16 * var(--u)); }
.fc-gp { flex: none; width: calc(66 * var(--u)); height: calc(66 * var(--u)); color: #45A6E0; margin-top: calc(4 * var(--u)); }
.fc-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); color: #12242E; line-height: 1.1; }
.fc-tags { display: flex; align-items: center; gap: calc(14 * var(--u)); margin-top: calc(14 * var(--u)); } .fc-tags span { display: inline-flex; align-items: center; gap: calc(8 * var(--u)); height: calc(36 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.6); color: #2282B8; font-size: calc(18 * var(--u)); font-weight: 500; white-space: nowrap; } .fc-tags svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); } .fc-tags i { width: 1.5px; height: calc(24 * var(--u)); background: #CCE2F0; }
.fc-hero { position: absolute; left: calc(1000 * var(--u)); top: calc(-8 * var(--u)); width: calc(240 * var(--u)); height: calc(260 * var(--u)); z-index: 3; }
.fc-grid { display: grid; grid-template-columns: calc(730 * var(--u)) minmax(0, 1fr); gap: calc(14 * var(--u)); margin-top: calc(28 * var(--u)); height: calc(718 * var(--u)); }
.fc-story { display: flex; flex-direction: column; min-width: 0; border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(56 * var(--u)) calc(-36 * var(--u)) rgba(60, 146, 190,.45); overflow: hidden; }
.fc-stage { position: relative; flex: none; height: calc(515 * var(--u)); border-radius: calc(30 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #E1EEF7, #CCDFEC); }
.fc-badge { position: absolute; z-index: 2; left: 50%; top: calc(20 * var(--u)); transform: translateX(-50%); display: inline-flex; align-items: center; gap: 8px; padding: calc(10 * var(--u)) calc(20 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.9); color: #12242E; font-weight: 700; font-size: calc(20 * var(--u)); box-shadow: 0 0 0 3px var(--c), 0 10px 26px -12px var(--c); white-space: nowrap; } .fc-badge svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); color: var(--c); }
.fc-body { flex: 1; display: flex; flex-direction: column; padding: calc(22 * var(--u)) calc(16 * var(--u)) calc(22 * var(--u)) calc(26 * var(--u)); min-height: 0; }
.fc-body p { margin: 0; font-size: calc(22 * var(--u)); line-height: 1.38; color: #12242E; font-weight: 500; }
.fc-ch { display: grid; gap: calc(16 * var(--u)); margin-top: auto; padding-top: calc(14 * var(--u)); } .fc-ch.n2 { grid-template-columns: 1fr 1fr; } .fc-ch.n3 { grid-template-columns: 1fr 1fr 1fr; gap: calc(10 * var(--u)); } .fc-ch.n1 { grid-template-columns: minmax(0, calc(380 * var(--u))); }
.fc-btn { display: flex; align-items: center; gap: calc(14 * var(--u)); min-height: calc(64 * var(--u)); padding: calc(8 * var(--u)) calc(18 * var(--u)); border-radius: calc(18 * var(--u)); background: linear-gradient(180deg, #EBF7FF, #D7F0FF); color: #1E6286; font-size: calc(21 * var(--u)); font-weight: 600; text-align: left; box-shadow: inset 0 2px 0 #fff, 0 8px 18px -12px rgba(60, 148, 200,.6); } .fc-btn span { flex: 1; line-height: 1.2; }
.fc-btn svg { flex: none; width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .fc-btn > svg:last-child { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.fc-btn.main { color: #fff; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); }
.fc-ch.n3 .fc-btn { font-size: calc(16 * var(--u)); padding: calc(8 * var(--u)) calc(12 * var(--u)); gap: 8px; } .fc-ch.n3 .fc-btn > svg:first-child { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.fc-tree { position: relative; display: flex; flex-direction: column; min-width: 0; padding: calc(24 * var(--u)) calc(20 * var(--u)) calc(28 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); }
.fc-tree h3 { display: flex; align-items: center; gap: calc(14 * var(--u)); margin: 0; padding: 0 calc(6 * var(--u)) calc(16 * var(--u)); border-bottom: 1.5px solid rgba(212, 233, 245,.9); font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; } .fc-tree h3 svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #45A6E0; }
.fc-map { position: relative; flex: 1; min-height: 0; margin-top: calc(8 * var(--u)); }
.fc-map > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; } .fc-map path { fill: none; stroke: #A2B1BA; stroke-width: 2.5; stroke-dasharray: 6 7; } .fc-map path.on { stroke: #3EADF0; stroke-width: 5; stroke-dasharray: none; stroke-linecap: round; } .fc-map .dot { fill: #3EADF0; }
.fc-node { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(4 * var(--u)); border-radius: 50%; text-align: center; color: #12242E; font-size: calc(16 * var(--u)); font-weight: 500; line-height: 1.12; background: rgba(255,255,255,.9); box-shadow: 0 10px 26px -14px rgba(50, 127, 170,.55); transition: box-shadow .3s, opacity .3s; }
.fc-node svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #45A6E0; } .fc-node span { padding: 0 calc(8 * var(--u)); }
.fc-node.st { width: calc(92 * var(--u)); height: calc(92 * var(--u)); } .fc-node.st svg { fill: #45A6E0; }
.fc-node.mid { width: calc(116 * var(--u)); height: calc(116 * var(--u)); } .fc-node.mid.vis { background: linear-gradient(180deg, #FFFFFF, #E8F6FF); box-shadow: 0 0 0 calc(4 * var(--u)) #B3E2FF, 0 0 24px rgba(120, 202, 255,.6); }
.fc-node.end { width: calc(120 * var(--u)); height: calc(120 * var(--u)); background: radial-gradient(circle at 50% 40%, #fff 40%, color-mix(in srgb, var(--c) 30%, #fff)); box-shadow: 0 0 0 calc(4 * var(--u)) color-mix(in srgb, var(--c) 55%, #fff), 0 0 26px color-mix(in srgb, var(--c) 60%, transparent); opacity: .55; } .fc-node.end svg { color: color-mix(in srgb, var(--c) 80%, #2A6180); }
.fc-node.end.open, .fc-node.end.vis { opacity: 1; } .fc-node.end.cur { transform: translate(-50%, -50%) scale(1.08); } .fc-node.end span { font-size: calc(15 * var(--u)); }
.fc-count { margin: calc(4 * var(--u)) 0 0; text-align: center; font-size: calc(15 * var(--u)); color: #758A96; }
.fc-again { display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); width: calc(254 * var(--u)); height: calc(54 * var(--u)); margin: calc(10 * var(--u)) auto 0; border-radius: 999px; border: 1.5px solid #CCE8FA; background: linear-gradient(180deg, #FFFFFF, #ECF8FF); color: #2282B8; font-size: calc(22 * var(--u)); font-weight: 500; } .fc-again svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
@media (max-width: 1023px) {
  .fc { --u: 1px; } .fc-back { margin: 4px 0 0; height: 34px; font-size: 14px; } .fc-head { margin: 10px 0 0; gap: 10px; } .fc-gp { width: 34px; height: 34px; } .fc-head h1 { font-size: 22px; }
  .fc-tags { flex-wrap: wrap; gap: 6px; margin-top: 8px; } .fc-tags span { height: 26px; font-size: 11px; padding: 0 8px; } .fc-tags i { display: none; } .fc-tags svg { width: 13px; height: 13px; }
  .fc-hero { left: auto; right: -12px; top: -54px; width: 90px; height: 100px; }
  .fc-grid { grid-template-columns: minmax(0, 1fr); height: auto; gap: 12px; margin-top: 12px; }
  .fc-stage { height: 300px; border-radius: 24px; } .fc-badge { font-size: 13px; padding: 6px 12px; } .fc-body { padding: 14px; } .fc-body p { font-size: 16px; }
  .fc-ch.n2, .fc-ch.n3 { grid-template-columns: 1fr; gap: 8px; } .fc-ch.n1 { grid-template-columns: 1fr; } .fc-btn, .fc-ch.n3 .fc-btn { min-height: 48px; font-size: 15px; padding: 8px 14px; } .fc-btn svg { width: 20px; height: 20px; }
  .fc-tree { padding: 14px; border-radius: 24px; } .fc-tree h3 { font-size: 18px; } .fc-tree h3 svg { width: 22px; height: 22px; }
  .fc-map { height: 400px; flex: none; } .fc-node { font-size: 10.5px; } .fc-node svg { width: 18px; height: 18px; } .fc-node.st { width: 60px; height: 60px; } .fc-node.mid { width: 76px; height: 76px; } .fc-node.end { width: 80px; height: 80px; } .fc-node.end span { font-size: 10px; } .fc-node span { padding: 0 4px; }
  .fc-again { width: 200px; height: 44px; font-size: 15px; } .fc-count { font-size: 12px; }
}
`
