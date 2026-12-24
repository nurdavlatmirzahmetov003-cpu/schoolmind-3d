import { lazy, Suspense, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, Volume2, Gamepad2, MapPin, Signpost, ChevronRight, Play } from 'lucide-react'
import { uiSound } from '../lib/fx'
import { Slot, CardScene } from '../three/library/Stage'
import WorldMapScene, { SPOTS, PortalMini, TempleMini, TreeMini } from '../three/library/WorldMap3D'
import { useApp } from '../lib/store'
import { PageHeader, Spinner } from '../components/ui'
import Character3D from '../three/Character3D'
import { levelFromXp, stageFromLevel } from '../lib/emotions'
import { speak } from '../lib/voice'

const Q = () => import('../games/Quests')
const A = () => import('../games/AiGames')
const P = () => import('../games/Playful')
const G = {
  empathy: lazy(() => import('../games/EmpathyQuest3D')),
  detective: lazy(() => import('../games/Detective3D')),
  escape: lazy(() => import('../games/EscapeRoom3D')),
  perspective: lazy(() => import('../games/PerspectiveSwitch3D')),
  future: lazy(() => import('../games/FutureChoices3D')),
  mystery: lazy(() => import('../games/MysteryBox3D')),
  roleplay: lazy(() => import('../games/RolePlay3D')),
  tone: lazy(() => import('../games/ToneTransformer3D')),
  botbuilder: lazy(() => import('../games/EmoBotBuilder3D')),
  team: lazy(() => import('../games/TeamEmpathy3D')),
  mixer: lazy(() => import('../games/EmotionMixer3D')),
  garden: lazy(() => import('../games/EmotionGarden3D')),
  memory: lazy(() => import('../games/EmotionPairs3D')),
  world3d: lazy(() => import('../games/EmotionWorld3D')),
  adventure: lazy(() => import('../games/StarBridgeGame')),
  victory: lazy(() => import('../games/Victory3D')),
}

const FULL = ['escape', 'world3d', 'empathy', 'detective', 'roleplay', 'botbuilder', 'mixer', 'perspective', 'tone', 'future', 'mystery', 'team', 'garden', 'memory', 'adventure', 'victory']
export const GAME_LIST = [
  { id: 'escape', icon: '🚪', title: 'EQ Escape Room', desc: '5 эмоциялық жұмбақты шешіп, бөлмеден шық', tag: 'Өте қызықты', cat: 'quest', grad: 'from-sky-500 to-fuchsia-500', ages: 'all' },
  { id: 'world3d', icon: '🌍', title: '3D Эмоция әлемі', desc: 'Питомеціңмен 3D аралда кристалл жина', tag: '3D', cat: '3d', grad: 'from-sky-500 to-sky-600', ages: 'all' },
  { id: 'adventure', icon: '🌌', title: '3D Жұлдыз көпірі', desc: '3D шытырман оқиға: эмпатия арқылы көпірлерді аш', tag: 'WebGL 3D', cat: '3d', grad: 'from-sky-600 to-sky-700', ages: 'all' },
  { id: 'empathy', icon: '🤝', title: 'Empathy Quest', desc: 'Өмірлік жағдайлар, шешім және салдар', cat: 'quest', grad: 'from-pink-400 to-rose-500', ages: 'all' },
  { id: 'detective', icon: '🕵️', title: 'Эмоция детективі', desc: 'Кейіпкердің ішкі сезімін тап', cat: 'quest', grad: 'from-amber-400 to-orange-500', ages: 'all' },
  { id: 'roleplay', icon: '🎭', title: 'AI Role Play', desc: 'ЖИ-мен рөлдік диалог: дос, мұғалім, әріптес', tag: 'ЖИ', cat: 'ai', grad: 'from-sky-400 to-sky-500', ages: 'all' },
  { id: 'botbuilder', icon: '🧩', title: 'Build Your EmoBot', desc: 'Блоктармен өз ЖИ көмекшіңді құрастыр', tag: 'Информатика', cat: 'ai', grad: 'from-cyan-400 to-blue-600', ages: 'all' },
  { id: 'mixer', icon: '🧪', title: 'Emotion Mixer', desc: 'Сезімдер зертханасы: аралас эмоциялар', cat: 'play', grad: 'from-teal-400 to-emerald-500', ages: 'all' },
  { id: 'perspective', icon: '🔄', title: 'Perspective Switch', desc: 'Жағдайды екі адамның көзімен көр', cat: 'quest', grad: 'from-sky-400 to-sky-500', ages: 'all' },
  { id: 'tone', icon: '💬', title: 'Tone Transformer', desc: 'Дөрекі сөзді сыпайы етіп өзгерт', tag: 'ЖИ', cat: 'ai', grad: 'from-rose-400 to-pink-500', ages: 'all' },
  { id: 'future', icon: '🌳', title: 'Future Choices', desc: 'Шешімдер ағашы: 4 түрлі аяқталу', cat: 'quest', grad: 'from-emerald-400 to-lime-500', ages: 'kid,teen' },
  { id: 'team', icon: '🏆', title: 'Team Empathy', desc: 'Командалық миссия: бірге қолдау жоспары', tag: 'ЖИ', cat: 'ai', grad: 'from-yellow-400 to-amber-500', ages: 'all' },
  { id: 'mystery', icon: '🎁', title: 'EQ Mystery Box', desc: 'Құпия сандық: тапсырма + сыйлық', cat: 'play', grad: 'from-fuchsia-400 to-pink-500', ages: 'all' },
  { id: 'garden', icon: '🌷', title: 'Эмоция бағы', desc: 'Жетістіктеріңмен бақ өсір', cat: 'play', grad: 'from-lime-400 to-green-500', ages: 'all' },
  { id: 'memory', icon: '🃏', title: 'Эмоция жұптары', desc: 'Эмодзи мен атауды жұпта', cat: 'play', grad: 'from-orange-300 to-pink-400', ages: 'kid,teen' },
]

export default function Games({ game }) {
  const { s } = useApp()
  const [showMap, setShowMap] = useState(true)
  const [cat, setCat] = useState('all')
  const Comp = G[game]
  if (FULL.includes(game) && Comp) return <Suspense fallback={null}><Comp /></Suspense>
  const meta = GAME_LIST.find(g => g.id === game)
  if (Comp) return (
    <div>
      <a href="#/games" className="btn btn-ghost mb-2"><ArrowLeft size={18} /> Ойындар</a>
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${meta.grad} grid place-items-center text-2xl shadow-lg`}>{meta.icon}</div>
        <div><h1 className="text-2xl sm:text-3xl font-black leading-tight">{meta.title}</h1><p className="muted text-sm">{meta.desc}</p></div>
      </div>
      <Suspense fallback={<div className="py-16 grid place-items-center"><Spinner label="Ойын жүктелуде…" /></div>}><Comp /></Suspense>
    </div>
  )
  const baseList = GAME_LIST.filter(g => g.ages === 'all' || g.ages.includes(s.profile.age) || s.profile.demo)
  return <WorldMap list={baseList} />
}

// ================= 53: EQ ойындар әлемі (картасы) =================
const DIR_ICON = { escape: () => <Portal3 />, world3d: () => <CrystalIcon />, empathy: () => <HeartIcon3 />, garden: () => <TreeIcon /> }
function WorldMap({ list }) {
  const { s } = useApp()
  const pinRefs = useRef([])
  const [active, setActive] = useState('escape')
  const [all, setAll] = useState(false)
  const [mobile] = useState(() => matchMedia('(max-width: 1023px)').matches)
  const pick = (id) => { setActive(id); uiSound('pop'); const g = GAME_LIST.find(x => x.id === id) || SPOT_GAME[id]; speak(SPOTS.find(x => x.id === id)?.name || g?.title || '') }
  const go = (id) => { uiSound('tap'); location.hash = '/games/' + id }
  const dirs = all ? list : list.filter(g => ['escape', 'world3d', 'empathy', 'garden', 'adventure'].includes(g.id)).sort((a, b) => ['escape', 'world3d', 'empathy', 'garden', 'adventure'].indexOf(a.id) - ['escape', 'world3d', 'empathy', 'garden', 'adventure'].indexOf(b.id))
  const done = list.filter(g => s.games[g.id]?.done).length
  return (
    <div className="wm">
      <style>{WM_CSS}</style>
      <div className="wm-top"><span className="wm-ic"><Gamepad2 strokeWidth={1.8} /></span><motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>EQ ойындар</motion.h1><span className="wm-done">🏆 {done}/{list.length}</span></div>
      <div className="wm-grid">
        <motion.section className="wm-map" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <CardScene camera={mobile ? { position: [0, 9.5, 15], fov: 46 } : { position: [0, 8.2, 11.5], fov: 44 }} target={[0, 0, -0.2]} label="EQ ойындар әлемінің 3D картасы" lights={{ intensity: 0.75, env: 0.45 }}>
            <WorldMapScene pinRefs={pinRefs} onPick={pick} active={active} />
          </CardScene>
          {SPOTS.map((sp, i) => <button key={sp.id} ref={el => { pinRefs.current[i] = el }} className={`wm-pin ${active === sp.id ? 'on' : ''}`} onClick={() => pick(sp.id)}><MapPin strokeWidth={0} fill="currentColor" />{sp.name}</button>)}
        </motion.section>
        <aside className="wm-side">
          <h2><Signpost strokeWidth={1.8} />Бағыттар<button onClick={() => setAll(a => !a)}>{all ? 'Жасыру' : 'Барлығы'}</button></h2>
          <div className="wm-dirs">
            {dirs.map(g => { const I = DIR_ICON[g.id]; const sp = SPOTS.find(x => x.id === g.id); return (
              <motion.button key={g.id} layout className={`wm-dir ${active === g.id ? 'on' : ''}`} onClick={() => setActive(g.id)} onDoubleClick={() => go(g.id)} whileHover={{ x: 2 }}>
                {I ? <Slot className="wm-di" camera={{ position: [0, 0.1, 3.4], fov: 30 }} target={[0, 0, 0]} label={g.title}><I /></Slot> : <span className="wm-emo">{g.icon}</span>}
                <b>{sp?.name || g.title}</b>{s.games[g.id]?.done && <em>✓</em>}<ChevronRight strokeWidth={2.4} />
              </motion.button>
            ) })}
          </div>
          <motion.button className="wm-play" onClick={() => go(active === 'mixer' ? 'mixer' : active)} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><Play fill="currentColor" strokeWidth={0} />Ойнау</motion.button>
        </aside>
      </div>
    </div>
  )
}
const SPOT_GAME = {}
function Portal3() { return <group scale={0.55} position-y={-0.55}><PortalMini /></group> }
function CrystalIcon() { const m = (c) => <meshPhysicalMaterial color={c} emissive={c} emissiveIntensity={0.3} roughness={0.05} clearcoat={1} transparent opacity={0.9} />; return <group position-y={-0.35}>{[[0, 0.35, 0, 0.7], [-0.4, 0.15, 0.1, 0.45], [0.42, 0.12, 0, 0.5]].map(([x, y, z, sc], i) => <mesh key={i} position={[x, y, z]} scale={[sc * 0.4, sc, sc * 0.4]}><octahedronGeometry args={[1, 0]} />{m(['#6FC8FF', '#9FB4FF', '#7FE6FF'][i])}</mesh>)}</group> }
function HeartIcon3() { return <group scale={0.5} position-y={-0.45}><TempleMini /></group> }
function TreeIcon() { return <group scale={0.4} position-y={-0.9}><TreeMini /></group> }

// Ойын ішіндегі 3D питомец-серік
export function Companion({ text, mood = 'happy' }) {
  const { s } = useApp()
  const lvl = levelFromXp(s.xp)
  return (
    <div className="flex items-end gap-2">
      <div className="shrink-0 -mb-2">
        <Character3D preset="pet" stage={stageFromLevel(lvl).stage} color={s.pet.color} equipped={s.pet.equipped} mood={mood} size={84} interactive={false} />
      </div>
      <motion.div key={text} initial={{ opacity: 0, scale: 0.9, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="bg-white rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm font-semibold shadow-md mb-5 flex items-center gap-2">
        <span>{text}</span>
        <button type="button" onClick={() => speak(text)} title="Дауыспен оқу" className="text-sky-500 hover:text-sky-700 shrink-0">
          <Volume2 size={15} />
        </button>
      </motion.div>
    </div>
  )
}

const WM_CSS = `
.wm { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.wm-top { display: flex; align-items: center; gap: calc(22 * var(--u)); margin: calc(-90 * var(--u)) 0 0 calc(10 * var(--u)); } .wm-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.wm-ic svg { width: calc(62 * var(--u)); height: calc(62 * var(--u)); color: #245670; } .wm-done { margin-left: calc(10 * var(--u)); height: calc(38 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: rgba(255,255,255,.75); font-size: calc(19 * var(--u)); font-weight: 600; color: #2F95CF; }
.wm-grid { display: grid; grid-template-columns: calc(946 * var(--u)) 1fr; gap: calc(14 * var(--u)); margin-top: calc(70 * var(--u)); }
.wm-map { position: relative; height: calc(778 * var(--u)); border-radius: calc(36 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #BFD6FF, #DCE6FF 50%, #E2F4FF); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.42); }
.wm-pin { position: absolute; left: 0; top: 0; z-index: 2; display: inline-flex; align-items: center; gap: calc(8 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(10 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.92); box-shadow: 0 6px 16px -8px rgba(60, 146, 190,.5); font-size: calc(18 * var(--u)); font-weight: 600; color: #12242E; white-space: nowrap; will-change: transform; }
.wm-pin svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #55B6F0; } .wm-pin.on { background: linear-gradient(180deg, #5CC0FF, #2F9DE0); color: #fff; } .wm-pin.on svg { color: #fff; }
.wm-side { min-width: 0; height: calc(778 * var(--u)); border-radius: calc(36 * var(--u)); padding: calc(24 * var(--u)) calc(14 * var(--u)) calc(24 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); display: flex; flex-direction: column; }
.wm-side h2 { display: flex; align-items: center; gap: calc(14 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; margin: 0 0 calc(14 * var(--u)) calc(14 * var(--u)); } .wm-side h2 svg { width: calc(42 * var(--u)); height: calc(42 * var(--u)); color: #2F95CF; } .wm-side h2 button { margin-left: auto; margin-right: calc(10 * var(--u)); font-family: var(--ff-text); font-size: calc(17 * var(--u)); font-weight: 600; color: #2F95CF; }
.wm-dirs { flex: 1; display: flex; flex-direction: column; gap: calc(14 * var(--u)); overflow-y: auto; padding: 2px; }
.wm-dir { flex: none; display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(108 * var(--u)); padding: 0 calc(20 * var(--u)) 0 calc(6 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.88); border: 2px solid transparent; box-shadow: 0 8px 22px -16px rgba(60, 146, 190,.5); text-align: left; }
.wm-dir.on { border-color: #5CBAF6; } .wm-di { width: calc(120 * var(--u)); height: calc(100 * var(--u)); flex: none; } .wm-emo { width: calc(120 * var(--u)); text-align: center; font-size: calc(48 * var(--u)); flex: none; }
.wm-dir b { flex: 1; font-family: 'Onest', sans-serif; font-size: calc(24 * var(--u)); font-weight: 800; color: #12242E; line-height: 1.1; } .wm-dir em { font-style: normal; color: #1E9B6B; font-weight: 800; } .wm-dir > svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); color: #3FA8E3; }
.wm-play { display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); height: calc(66 * var(--u)); margin-top: calc(16 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(30 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 28px -12px rgba(47, 157, 224,.7); } .wm-play svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.wm-dir b { min-width: 0; overflow-wrap: anywhere; }
/* Ноутбук / iPad жатық (1024–1439): бүйір тізімге тұрақты ен, әйтпесе атаулар қиылады */
@media (min-width: 1024px) and (max-width: 1439px) {
  .wm-grid { grid-template-columns: minmax(0, 1fr) 290px; }
  .wm-side { padding: 18px 12px; } .wm-side h2 { font-size: 22px; } .wm-side h2 svg { width: 28px; height: 28px; } .wm-side h2 button { font-size: 14px; }
  .wm-dir { height: 84px; gap: 10px; padding: 0 12px 0 4px; border-radius: 20px; } .wm-di { width: 76px; height: 72px; } .wm-emo { width: 64px; font-size: 34px; } .wm-dir b { font-size: 16px; } .wm-dir > svg { width: 18px; height: 18px; }
  .wm-play { height: 54px; font-size: 20px; }
}
@media (max-width: 1023px) {
  .wm { --u: 1px; } .wm-top { margin: 4px 0 0; gap: 10px; } .wm-top h1 { font-size: 28px; } .wm-ic svg { width: 32px; height: 32px; } .wm-done { height: 28px; font-size: 12px; }
  .wm-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 14px; } .wm-map { height: 460px; border-radius: 24px; } .wm-pin { height: 28px; font-size: 11px; padding: 0 10px 0 6px; } .wm-pin svg { width: 14px; height: 14px; }
  .wm-side { height: auto; padding: 14px; border-radius: 24px; } .wm-side h2 { font-size: 20px; } .wm-side h2 svg { width: 24px; height: 24px; } .wm-side h2 button { font-size: 13px; }
  .wm-dirs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .wm-dir { height: 74px; border-radius: 18px; gap: 6px; } .wm-di { width: 64px; height: 64px; } .wm-emo { width: 56px; font-size: 30px; } .wm-dir b { font-size: 14px; } .wm-dir > svg { display: none; }
  .wm-play { height: 52px; font-size: 18px; } .wm-play svg { width: 20px; height: 20px; }
}
`
