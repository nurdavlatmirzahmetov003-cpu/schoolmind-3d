// 62-блок: Хабарлама реңкі (12-eq-games-09) — қиял әлемі: сакура ағашы, ұшқан аралдар, сарқырама мен
// жүрек-порталы, кристалдар, тас тұғыр. Airi голограмма-капсулада дөрекі хабарламаны (қызғылт бұлт) жылы
// хабарламаға (көгілдір бұлт) айналдырады. 3 раунд + өз хабарламаңды ЖИ-мен түрлендіру.
import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Gamepad2, MessageCircleMore, Check, Wand2, RotateCcw } from 'lucide-react'
import { useApp } from '../lib/store'
import { levelFromXp, xpForLevel } from '../lib/emotions'
import { api } from '../lib/api'
import { uiSound, chime, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Island, Float, Cloud, Sparkle, Coin } from '../three/library/Props'
import { TreeMini, PortalMini, WaterfallMini } from '../three/library/WorldMap3D'
import { Flower } from '../three/library/Calm3D'
import { Crystals } from '../three/library/Diary3D'
import { LevelGem } from '../three/library/Ach3D'
import { canvasTex } from '../three/library/PetRoom3D'
import { toy, glowTex, tube } from '../three/library/materials'

const STYLES = [
  { id: 'polite', kk: 'Сыпайы', color: '#CCECFF', fb: 'Сыпайы реңк — «өтінемін», «рақмет» сияқты сөздер сыйластықты көрсетеді.' },
  { id: 'calm', kk: 'Сабырлы', color: '#8FE6FF', fb: 'Сабырлы реңк — «мен» деп өз қажеттілігіңді анық айтасың, ешкімді кінәламайсың.' },
  { id: 'kind', kk: 'Жанашыр', color: '#FFB8E2', fb: 'Жанашыр реңк — алдымен сезіміңді атайсың. Бұл ең жылы әрі түсінікті жол!' },
]
const ROUNDS = [
  { src: 'Маған кедергі жасама.', v: ['Өтінемін, қазір маған кедергі жасамашы.', 'Маған біраз тыныштық керек.', 'Қазір өзімді жайлы сезінбей тұрмын, маған сәл тыныштық берсең екен.'] },
  { src: 'Сен ешқашан мені тыңдамайсың!', v: ['Өтінемін, мені соңына дейін тыңдап көрші.', 'Маған тыңдағаның маңызды. Қазір айтып берейін бе?', 'Бос емес екеніңді түсінемін, бірақ маған тыңдағаның қатты керек.'] },
  { src: 'Үй жұмысын неге жасамадың, жалқау!', v: ['Үй жұмысын бірге тексеріп көрейік пе?', 'Үй жұмысы әлі бітпеген екен. Не кедергі болды?', 'Шаршаған шығарсың. Үй жұмысын бөліп, бірге бастайық па?'] },
]
const localTone = (t) => {
  const x = t.replace(/!+/g, '.').replace(/ақымақ|жынды|топас|жалқау/gi, '').replace(/\s+/g, ' ').trim()
  const low = x.charAt(0).toLowerCase() + x.slice(1)
  return [`Өтінемін, ${low}`, `Маған мынаны айтқым келеді: ${low} Кейін сабырмен сөйлесейік.`, `Сенің де жағдайыңды түсінгім келеді. Бірақ «${x}» деген ой маған ауыр тиді. Бірге шешейік пе?`]
}

// ---------------- 3D ----------------
const skyTex = () => canvasTex('tt-sky', 64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9FC2FF'); gr.addColorStop(0.55, '#CFE0FF'); gr.addColorStop(1, '#E4F4FF'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
const stoneTex = () => canvasTex('tt-stone', 512, 512, (g, w, h) => {
  g.fillStyle = '#C6D7E2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(100, 143, 170,.35)'; g.lineWidth = 3
  for (let r = 40; r < 256; r += 52) { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke() }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(256 + Math.cos(a) * 40, 256 + Math.sin(a) * 40); g.lineTo(256 + Math.cos(a) * 256, 256 + Math.sin(a) * 256); g.stroke() }
})
function Platform() {
  const ring = useRef()
  useFrame(({ clock }) => { if (ring.current) ring.current.material.emissiveIntensity = 2 + Math.sin(clock.elapsedTime * 2.2) * 0.5 })
  const side = toy('#AEC5D3', { roughness: 0.8, clearcoat: 0.05 })
  return (
    <group position={[0, -0.6, 0.4]}>
      <mesh position-y={-0.2} material={side}><cylinderGeometry args={[4.6, 4.8, 0.5, 64]} /></mesh>
      <mesh position-y={0.25} material={side}><cylinderGeometry args={[3.6, 3.75, 0.4, 64]} /></mesh>
      <mesh position-y={0.46} rotation-x={-Math.PI / 2}><circleGeometry args={[3.6, 64]} /><meshStandardMaterial map={stoneTex()} roughness={0.75} /></mesh>
      <mesh position-y={0.05} rotation-x={-Math.PI / 2}><ringGeometry args={[3.75, 4.6, 64]} /><meshStandardMaterial map={stoneTex()} roughness={0.8} /></mesh>
      <mesh ref={ring} position-y={0.5} rotation-x={-Math.PI / 2}><torusGeometry args={[2.6, 0.05, 8, 120]} /><meshStandardMaterial color="#DCF1FF" emissive="#8CD1FF" emissiveIntensity={2} toneMapped={false} /></mesh>
      <mesh position-y={0.49} rotation-x={-Math.PI / 2}><circleGeometry args={[2.9, 64]} /><meshBasicMaterial map={glowTex()} color="#C2E6FF" transparent opacity={0.45} depthWrite={false} /></mesh>
    </group>
  )
}
// Сөйлеу бұлты: дөңгелек денесі + құйрығы
const bubbleGeo = () => {
  const s = new THREE.Shape(); s.absellipse(0, 0, 0.9, 0.62, 0, Math.PI * 2, false)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.12, bevelSegments: 10, curveSegments: 48 }); g.center(); return g
}
const tailGeo = () => { const t = new THREE.Shape(); t.moveTo(-0.1, 0); t.quadraticCurveTo(-0.15, -0.35, -0.42, -0.5); t.quadraticCurveTo(0.05, -0.42, 0.25, 0); const g = new THREE.ExtrudeGeometry(t, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4 }); return g }
function Bubble({ color, smile = false, flip = false, ...p }) {
  const geo = useMemo(() => bubbleGeo(), []), tg = useMemo(() => tailGeo(), [])
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, emissive: color, emissiveIntensity: 0.35, transparent: true, opacity: 0.92, iridescence: 0.4 }), [color])
  const ink = smile ? '#2A738F' : '#E86FA8'
  return (
    <group {...p}>
      <mesh geometry={geo} material={mat} />
      <mesh geometry={tg} material={mat} position={[flip ? 0.35 : -0.35, -0.45, -0.08]} scale={[flip ? -1 : 1, 1, 1]} />
      {smile ? <>
        {[-0.3, 0.3].map(x => <mesh key={x} position={[x, 0.08, 0.27]} rotation-z={Math.PI}><torusGeometry args={[0.1, 0.03, 8, 20, Math.PI]} /><meshStandardMaterial color={ink} /></mesh>)}
        <mesh position={[0, -0.12, 0.27]} rotation-z={Math.PI}><torusGeometry args={[0.18, 0.032, 8, 24, Math.PI]} /><meshStandardMaterial color={ink} /></mesh>
      </> : [-0.3, 0, 0.3].map(x => <mesh key={x} position={[x, 0, 0.28]}><sphereGeometry args={[0.085, 16, 12]} /><meshStandardMaterial color={ink} emissive={ink} emissiveIntensity={0.3} /></mesh>)}
    </group>
  )
}
function Capsule({ color, morphKey }) {
  const src = useRef(), dst = useRef(), arr = useRef(), st = useRef({ k: 0, last: morphKey })
  const shell = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#EEF8FF', transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.4, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }), [])
  useFrame(({ clock }, dt) => {
    const s = st.current, t = clock.elapsedTime
    if (s.last !== morphKey) { s.last = morphKey; s.k = 1 }
    s.k = Math.max(0, s.k - dt * 0.8)
    const m = s.k > 0 ? 1 - s.k : 1           // 0 → 1 жүру
    if (src.current) { const fly = s.k > 0 ? Math.sin(m * Math.PI) : 0; src.current.position.x = -1.45 + fly * 2.6 * m; src.current.scale.setScalar(1 - fly * 0.5); src.current.position.y = Math.sin(t * 1.6) * 0.06 }
    if (dst.current) { const pop = s.k > 0 ? Math.sin(m * Math.PI) * 0.25 : 0; dst.current.scale.setScalar(1.05 + pop); dst.current.position.y = Math.sin(t * 1.6 + 1) * 0.06; dst.current.rotation.z = Math.sin(t * 1.2) * 0.04 }
    if (arr.current) arr.current.position.x = Math.sin(t * 3) * 0.06
  })
  const arrow = useMemo(() => tube([[-0.45, 0, 0], [0.4, 0, 0]], 0.05, 'ttArrow'), [])
  return (
    <group position={[-0.3, 4.15, 0.4]} scale={0.78}>
      <mesh rotation-z={Math.PI / 2} scale={[1, 1, 0.55]} material={shell}><capsuleGeometry args={[1.25, 3.6, 16, 48]} /></mesh>
      <group ref={src} position={[-1.45, 0, 0]} scale={0.8}><Bubble color="#FFC4E1" /></group>
      <group ref={arr} position={[0.05, -0.05, 0.3]}>
        <mesh geometry={arrow}><meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.6} /></mesh>
        {[1, -1].map(s => <mesh key={s} position={[0.32, s * 0.13, 0]} rotation-z={s * 0.8}><capsuleGeometry args={[0.05, 0.22, 4, 8]} /><meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.6} /></mesh>)}
      </group>
      <group ref={dst} position={[1.5, 0, 0]}><Bubble color={color} smile flip /></group>
      <Sparkle position={[-2.4, 1.0, 0.3]} scale={0.12} /><Sparkle position={[2.6, 1.1, 0.3]} scale={0.14} phase={2} /><Sparkle position={[0.4, -1.2, 0.4]} scale={0.1} phase={1} />
      <sprite scale={[7, 3.6, 1]}><spriteMaterial map={glowTex()} color="#D8EFFF" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
function Fantasy({ color, morphKey }) {
  return (
    <>
      <directionalLight position={[-6, 9, 6]} intensity={1.1} color="#FFF4E6" />
      <mesh position={[0, 6, -26]}><planeGeometry args={[120, 50]} /><meshBasicMaterial map={skyTex()} toneMapped={false} /></mesh>
      <Cloud position={[-9, 9, -18]} scale={3.2} /><Cloud position={[10, 10.5, -20]} scale={3.6} tint="#E3EAFF" /><Cloud position={[3, 12, -22]} scale={2.6} />
      {/* Төмендегі алыс тау-аралдар */}
      {[[-14, 1, -16, 2.6], [13, 0.5, -15, 2.2], [-4, -1.5, -18, 3.4], [6, 7, -17, 1.0], [-7, 7.5, -15, 0.8]].map(([x, y, z, s], i) => <Float key={i} amp={0.12} speed={0.4 + i * 0.1} phase={i} position={[x, y, z]}><Island scale={s} top="#BFE3B4" /></Float>)}
      <mesh rotation-x={-Math.PI / 2} position={[0, -1.4, -2]}><circleGeometry args={[16, 64]} /><meshStandardMaterial color="#C6DAE6" roughness={0.9} /></mesh>
      {/* Сол жақ: сакура ағашы мен гүлдер */}
      <TreeMini position={[-9.6, -1.4, -5.5]} scale={2.3} />
      {[[-7.4, 2.4], [-6.2, 3.4], [-8.2, 3.8], [-5.4, 4.6], [-9, 1.4], [-4.6, 3.2]].map(([x, z], i) => <Flower key={i} position={[x - 1.2, -1.4, z - 0.6]} scale={0.32 + (i % 3) * 0.08} color={['#F49ACD', '#F7B6D8', '#E58AC8'][i % 3]} />)}
      {/* Оң жақ: жартас, портал, сарқырама */}
      <group position={[8.6, -1.4, -6]}>
        <mesh position-y={2.6} material={toy('#A7BFCF', { roughness: 0.85 })}><cylinderGeometry args={[2.6, 3.4, 5.2, 9]} /></mesh>
        <mesh position-y={5.25} material={toy('#9FD18F', { roughness: 0.8 })}><cylinderGeometry args={[2.62, 2.6, 0.2, 9]} /></mesh>
        <PortalMini position={[-0.4, 5.35, 0.4]} scale={1.3} />
        <WaterfallMini position={[-2.2, 2.7, 1.9]} scale={[2.2, 2.2, 1]} />
        <WaterfallMini position={[1.8, 2.5, 2.3]} scale={[1.6, 2.0, 1]} />
      </group>
      <Crystals position={[8.0, -0.6, 3.2]} scale={1.8} />
      {[[6.8, 4.2], [5.6, 3.6], [7.6, 2.4]].map(([x, z], i) => <Flower key={'r' + i} position={[x + 1, -1.4, z]} scale={0.3} color="#F7B6D8" />)}
      <Platform />
      <group position={[0, -0.12, 0.6]}><Robot pose="present" face="happy" shadow={false} scale={1.4} /></group>
      <Capsule color={color} morphKey={morphKey} />
    </>
  )
}

// ---------------- UI ----------------
export default function ToneTransformer3D() {
  const { s, reward } = useApp()
  const [ri, setRi] = useState(0)
  const [pick, setPick] = useState(1)
  const [done, setDone] = useState([])            // аяқталған раундтардың стилі
  const [fb, setFb] = useState(null)
  const [morph, setMorph] = useState(0)
  const [custom, setCustom] = useState(null)       // { src, v } — өз хабарламаң
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const lvl = levelFromXp(s.xp), cur = s.xp - xpForLevel(lvl), need = xpForLevel(lvl + 1) - xpForLevel(lvl)
  const freeMode = ri >= ROUNDS.length
  const round = freeMode ? custom : ROUNDS[ri]
  const answered = fb !== null

  const choose = () => {
    if (!round || answered) return
    setFb(STYLES[pick].fb); setMorph(m => m + 1); chime('ok')
    reward({ xp: 10, coins: 3, reason: `Хабарлама реңкі: ${STYLES[pick].kk}` })
    if (!freeMode) { setDone(d => [...d, pick]); if (ri === ROUNDS.length - 1) fireworks() }
  }
  const next = () => { setFb(null); setPick(1); uiSound('tap'); if (!freeMode) setRi(ri + 1); else setCustom(null) }
  const transform = async () => {
    const t = draft.trim(); if (t.length < 3) return
    setBusy(true)
    let v
    try {
      const r = await api('/api/generate', { prompt: `Мына хабарламаның мағынасын сақтап, 3 нұсқаға өзгерт. Тек JSON массиві қайтар: ["сыпайы нұсқа","сабырлы нұсқа","жанашыр нұсқа"]. Әрқайсысы 1 сөйлем, қазақша. Хабарлама: «${t}»` })
      v = JSON.parse(r.text.match(/\[[\s\S]*\]/)[0]).slice(0, 3).map(String)
      if (v.length < 3) throw new Error('short')
    } catch { v = localTone(t) }
    setCustom({ src: t, v }); setDraft(''); setBusy(false); setFb(null); setPick(1); chime('ok')
  }

  return (
    <div className="tt">
      <style>{CSS}</style>
      <a href="#/games" className="tt-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="tt-head">
        <span className="tt-ico"><Gamepad2 strokeWidth={2} /></span>
        <h1>EQ ойындар</h1>
        <div className="tt-lvl">
          <Slot className="tt-gem" camera={{ position: [0, 0, 3.4], fov: 30 }} target={[0, 0, 0]}><LevelGem /></Slot>
          <div className="tt-lv"><b>{lvl}-деңгей</b><i><em style={{ width: `${Math.min(100, (cur / need) * 100)}%` }} /></i></div>
          <small>{cur} / {need} XP</small>
          <span className="tt-sep" />
          <Slot className="tt-coin" camera={{ position: [0, 0, 3], fov: 30 }} target={[0, 0, 0]}><Coin /></Slot>
          <b className="tt-coins">{s.coins}</b>
        </div>
      </div>

      <section className="tt-panel">
        <CardScene className="tt-3d" camera={{ position: [0, 3.0, 13.5], fov: 38 }} target={[0, 2.4, 0]} lights={{ intensity: 0.9, env: 0.6 }} label="Қиял әлемі: Airi тас тұғырда, үстінде хабарламаны түрлендіретін голограмма-капсула">
          <Fantasy color={STYLES[pick].color} morphKey={morph} />
        </CardScene>
        <div className="tt-title">
          <div className="tt-pill"><span><MessageCircleMore strokeWidth={2.2} /></span>Хабарлама реңкі</div>
          <div className="tt-steps" aria-label={`${Math.min(ri + 1, 3)}/3 раунд`}>
            {ROUNDS.map((_, i) => <i key={i} className={i < done.length ? 'done' : i === ri ? 'on' : ''}>{i < done.length && <Check strokeWidth={3.4} />}</i>)}
          </div>
        </div>
        <div className="tt-name">Airi</div>

        <div className="tt-src">
          <h3>{freeMode ? 'Өз хабарламаң' : 'Бастапқы хабарлама'}</h3>
          {round ? <motion.div key={round.src} className="tt-bub" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}>{round.src}</motion.div>
            : <form className="tt-own" onSubmit={(e) => { e.preventDefault(); transform() }}>
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} placeholder="Мысалы: Тоқтат, сен мені ашуландырдың!" aria-label="Түрлендіретін хабарлама" />
                <button disabled={draft.trim().length < 3 || busy}><Wand2 strokeWidth={2.2} />{busy ? 'ЖИ ойланып жатыр…' : 'Түрлендіру'}</button>
              </form>}
        </div>

        <div className="tt-opts">
          {round ? <>
            <div className="tt-list" role="radiogroup" aria-label="Реңкті таңда">
              {STYLES.map((st, i) => (
                <button key={st.id} role="radio" aria-checked={pick === i} className={`tt-opt ${pick === i ? 'on' : ''}`} onClick={() => { if (!answered) { setPick(i); uiSound('tap') } }} disabled={answered && pick !== i}>
                  <span className="tt-radio" /><b>{st.kk}</b>
                  <p>{round.v[i]}</p>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              {answered ? (
                <motion.div key="fb" className="tt-fb" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                  <p><Check strokeWidth={3} />{fb}</p>
                  <button className="tt-go" onClick={next}>{freeMode ? 'Тағы түрлендіру' : ri === ROUNDS.length - 1 ? 'Өз хабарламаң' : 'Келесі'}<ChevronRight strokeWidth={2.6} /></button>
                </motion.div>
              ) : <motion.button key="go" className="tt-go" onClick={choose} whileTap={{ scale: 0.97 }}>Таңдау<ChevronRight strokeWidth={2.6} /></motion.button>}
            </AnimatePresence>
          </> : <div className="tt-empty"><p>Үш раунд аяқталды! Енді өз хабарламаңды жаз — ЖИ оны үш реңкке түрлендіреді.</p><button className="tt-again" onClick={() => { setRi(0); setDone([]); setFb(null); setPick(1) }}><RotateCcw strokeWidth={2.2} />Қайта ойнау</button></div>}
        </div>
      </section>
    </div>
  )
}

const CSS = `
.tt { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.tt-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(10 * var(--u)); margin: calc(-50 * var(--u)) 0 0 calc(18 * var(--u)); font-size: calc(21 * var(--u)); color: #2282B8; font-weight: 500; } .tt-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.tt-head { display: flex; align-items: center; gap: calc(22 * var(--u)); margin: calc(30 * var(--u)) 0 0 calc(14 * var(--u)); }
.tt-ico { width: calc(74 * var(--u)); height: calc(74 * var(--u)); border-radius: calc(22 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #9AD9FF, #57B7F0); box-shadow: 0 calc(10 * var(--u)) calc(22 * var(--u)) calc(-8 * var(--u)) rgba(70, 169, 230,.6), inset 0 2px 0 rgba(255,255,255,.4); } .tt-ico svg { width: calc(42 * var(--u)); height: calc(42 * var(--u)); }
.tt-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(38 * var(--u)); color: #12242E; }
.tt-lvl { margin-left: auto; display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(78 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(14 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.7); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 12px 30px -20px rgba(50, 141, 190,.5); }
.tt-gem { width: calc(70 * var(--u)); height: calc(70 * var(--u)); } .tt-coin { width: calc(48 * var(--u)); height: calc(48 * var(--u)); }
.tt-lv b { font-size: calc(21 * var(--u)); font-weight: 700; color: #12242E; } .tt-lv i { display: block; width: calc(156 * var(--u)); height: calc(10 * var(--u)); margin-top: 6px; border-radius: 999px; background: #DCEDF8; overflow: hidden; } .tt-lv em { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #3EADF0, #7BCCFF); }
.tt-lvl small { align-self: flex-end; margin-bottom: calc(18 * var(--u)); font-size: calc(16 * var(--u)); color: #2F95CF; font-weight: 500; }
.tt-sep { width: 1.5px; height: calc(40 * var(--u)); background: #D8E9F4; margin: 0 calc(10 * var(--u)); } .tt-coins { font-size: calc(24 * var(--u)); font-weight: 700; color: #12242E; }
.tt-panel { position: relative; margin-top: calc(22 * var(--u)); height: calc(748 * var(--u)); border-radius: calc(32 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #A9C8FF, #DEF2FF); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 146, 190,.5); }
.tt-title { position: absolute; z-index: 2; left: 50%; top: calc(22 * var(--u)); transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: calc(14 * var(--u)); }
.tt-pill { display: flex; align-items: center; gap: calc(20 * var(--u)); height: calc(74 * var(--u)); padding: 0 calc(36 * var(--u)) 0 calc(24 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.72); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(10px); font-family: 'Onest', sans-serif; font-size: calc(38 * var(--u)); font-weight: 800; color: #12242E; white-space: nowrap; box-shadow: 0 14px 30px -20px rgba(50, 141, 190,.6); }
.tt-pill span { width: calc(52 * var(--u)); height: calc(52 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #8BD3FF, #45A6E0); } .tt-pill svg { width: 62%; height: 62%; }
.tt-steps { display: flex; align-items: center; } .tt-steps i { position: relative; width: calc(30 * var(--u)); height: calc(30 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.6); border: calc(3 * var(--u)) solid #fff; } .tt-steps i + i { margin-left: calc(50 * var(--u)); } .tt-steps i + i::before { content: ''; position: absolute; right: 100%; width: calc(50 * var(--u)); height: calc(3 * var(--u)); background: #fff; }
.tt-steps i.done { background: #2FCB98; } .tt-steps i.on { background: #3EADF0; box-shadow: 0 0 0 calc(4 * var(--u)) rgba(255,255,255,.7); } .tt-steps svg { width: 70%; height: 70%; color: #fff; }
.tt-name { position: absolute; z-index: 2; left: 50%; bottom: calc(66 * var(--u)); transform: translateX(-50%); height: calc(48 * var(--u)); padding: 0 calc(30 * var(--u)); border-radius: 999px; display: grid; place-items: center; background: rgba(255,255,255,.75); border: 2px solid #fff; backdrop-filter: blur(8px); font-size: calc(24 * var(--u)); font-weight: 600; color: #12242E; }
.tt-src { position: absolute; z-index: 2; left: calc(22 * var(--u)); top: calc(202 * var(--u)); width: calc(362 * var(--u)); padding: calc(28 * var(--u)) calc(24 * var(--u)) calc(30 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.55); border: 2px solid rgba(255,255,255,.9); backdrop-filter: blur(12px); }
.tt-src h3 { margin: 0 0 0 calc(12 * var(--u)); font-size: calc(25 * var(--u)); font-weight: 700; color: #12242E; }
.tt-bub { position: relative; margin-top: calc(26 * var(--u)); padding: calc(30 * var(--u)) calc(34 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, #FFF2FA, #FFDDF0); box-shadow: 0 10px 24px -14px rgba(230,110,170,.6), inset 0 2px 0 #fff; font-family: 'Onest', sans-serif; font-size: calc(34 * var(--u)); font-weight: 500; line-height: 1.35; color: #1E3D50; }
.tt-bub::after { content: ''; position: absolute; left: calc(40 * var(--u)); bottom: calc(-22 * var(--u)); border: calc(14 * var(--u)) solid transparent; border-top: calc(24 * var(--u)) solid #FFDDF0; border-left-width: calc(6 * var(--u)); }
.tt-own textarea { width: 100%; height: calc(130 * var(--u)); margin-top: calc(18 * var(--u)); padding: calc(14 * var(--u)) calc(16 * var(--u)); border-radius: calc(20 * var(--u)); border: 1.5px solid #F3C9E2; background: #FFF6FB; font-size: calc(19 * var(--u)); resize: none; outline: none; } .tt-own textarea:focus { border-color: #E07AB4; }
.tt-own button { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: calc(52 * var(--u)); margin-top: calc(12 * var(--u)); border-radius: calc(16 * var(--u)); color: #fff; font-weight: 600; font-size: calc(19 * var(--u)); background: linear-gradient(180deg, #F08CC4, #D55BA2); } .tt-own button:disabled { opacity: .55; } .tt-own svg { width: 18px; height: 18px; }
.tt-opts { position: absolute; z-index: 2; right: calc(28 * var(--u)); top: calc(156 * var(--u)); width: calc(460 * var(--u)); padding: calc(18 * var(--u)) calc(14 * var(--u)) calc(24 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.6); border: 2px solid rgba(255,255,255,.95); backdrop-filter: blur(12px); }
.tt-list { display: flex; flex-direction: column; } .tt-opt { position: relative; display: grid; grid-template-columns: calc(34 * var(--u)) 1fr; align-items: center; column-gap: calc(12 * var(--u)); row-gap: calc(6 * var(--u)); padding: calc(12 * var(--u)) calc(14 * var(--u)) calc(14 * var(--u)); border-radius: calc(22 * var(--u)); border: 2px solid transparent; text-align: left; transition: background .2s, border-color .2s; }
.tt-opt + .tt-opt { margin-top: calc(6 * var(--u)); } .tt-opt:not(.on) + .tt-opt:not(.on)::before { content: ''; position: absolute; left: calc(14 * var(--u)); right: calc(14 * var(--u)); top: calc(-4 * var(--u)); height: 1.5px; background: rgba(200, 225, 240,.8); }
.tt-opt.on { background: linear-gradient(180deg, rgba(220, 241, 255,.95), rgba(198, 233, 255,.9)); border-color: #8BD3FF; box-shadow: 0 10px 24px -16px #57B7F0; } .tt-opt:disabled { opacity: .45; }
.tt-radio { width: calc(28 * var(--u)); height: calc(28 * var(--u)); border-radius: 50%; border: calc(3 * var(--u)) solid #B2C2CC; background: #fff; } .tt-opt.on .tt-radio { border-color: #3EADF0; box-shadow: inset 0 0 0 calc(5 * var(--u)) #fff; background: #3EADF0; }
.tt-opt b { font-size: calc(24 * var(--u)); font-weight: 700; color: #12242E; }
.tt-opt p { grid-column: 2; margin: 0; padding: calc(8 * var(--u)) calc(16 * var(--u)); border-radius: calc(16 * var(--u)); background: rgba(255,255,255,.85); font-size: calc(17 * var(--u)); line-height: 1.32; color: #273B46; }
.tt-go { display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); width: calc(370 * var(--u)); max-width: 100%; height: calc(58 * var(--u)); margin: calc(20 * var(--u)) auto 0; border-radius: 999px; color: #fff; font-size: calc(26 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); } .tt-go svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.tt-fb p { display: flex; gap: 8px; margin: calc(14 * var(--u)) calc(6 * var(--u)) 0; padding: calc(10 * var(--u)) calc(14 * var(--u)); border-radius: calc(16 * var(--u)); background: #E3F8EF; color: #136C4C; font-size: calc(16 * var(--u)); line-height: 1.35; } .tt-fb p svg { flex: none; width: 18px; height: 18px; margin-top: 2px; } .tt-fb .tt-go { margin-top: calc(12 * var(--u)); }
.tt-empty { padding: calc(20 * var(--u)); text-align: center; } .tt-empty p { margin: 0; font-size: calc(19 * var(--u)); line-height: 1.4; color: #273B46; }
.tt-again { display: inline-flex; align-items: center; gap: 8px; margin-top: calc(16 * var(--u)); height: calc(44 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: #E6F5FF; color: #2F95CF; font-weight: 600; font-size: calc(17 * var(--u)); } .tt-again svg { width: 18px; height: 18px; }
@media (max-width: 1023px) {
  .tt { --u: 1px; } .tt-back { margin: 4px 0 0; font-size: 14px; } .tt-head { flex-wrap: wrap; gap: 10px; margin: 10px 0 0; } .tt-ico { width: 44px; height: 44px; border-radius: 14px; } .tt-ico svg { width: 26px; height: 26px; } .tt-head h1 { font-size: 22px; }
  .tt-lvl { margin-left: 0; width: 100%; height: 56px; gap: 8px; padding: 0 14px 0 6px; } .tt-gem { width: 48px; height: 48px; } .tt-coin { width: 34px; height: 34px; } .tt-lv b { font-size: 15px; } .tt-lv i { width: 90px; } .tt-lvl small { font-size: 12px; margin-bottom: 12px; } .tt-coins { font-size: 17px; }
  .tt-panel { height: auto; display: flex; flex-direction: column; padding: 330px 10px 12px; gap: 12px; border-radius: 24px; } .tt-3d { bottom: auto !important; height: 400px; }
  .tt-title { top: 12px; } .tt-pill { height: 46px; font-size: 20px; gap: 10px; padding: 0 18px 0 8px; } .tt-pill span { width: 32px; height: 32px; border-radius: 10px; } .tt-steps i { width: 20px; height: 20px; } .tt-steps i + i { margin-left: 30px; } .tt-steps i + i::before { width: 30px; }
  .tt-name { bottom: auto; top: 296px; height: 30px; font-size: 15px; padding: 0 16px; }
  .tt-src, .tt-opts { position: relative; left: auto; right: auto; top: auto; width: auto; border-radius: 22px; background: rgba(255,255,255,.82); }
  .tt-src { padding: 16px; } .tt-src h3 { font-size: 17px; margin: 0; } .tt-bub { margin-top: 12px; padding: 16px 18px; font-size: 20px; border-radius: 20px; } .tt-own textarea { height: 90px; font-size: 15px; } .tt-own button { height: 44px; font-size: 15px; }
  .tt-opts { padding: 10px 8px 14px; } .tt-opt { grid-template-columns: 26px 1fr; padding: 10px; } .tt-radio { width: 22px; height: 22px; } .tt-opt b { font-size: 17px; } .tt-opt p { font-size: 14px; padding: 8px 10px; }
  .tt-go { height: 48px; font-size: 18px; width: 100%; } .tt-fb p { font-size: 14px; } .tt-empty p { font-size: 15px; } .tt-again { height: 40px; font-size: 14px; }
}
`
