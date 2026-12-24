// 31-блок: Бірге — Бірге уақыт (макет 04-together-08-shared-time)
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Users, MessageCircle, BookOpen, Flower2, Pause, Play, Square, CheckCircle2, Hourglass } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import { TogetherTabs } from './Together'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop } from '../lib/fx'
import { CardScene } from '../three/library/Stage'
import { TimeScene } from '../three/library/Together2_3D'

const MODES = [['talk', 'Сөйлесу', MessageCircle, 'Бір-біріңе бүгінгі күніңді айтып беріңдер.'], ['read', 'Оқу', BookOpen, 'Бір кітапты қатар оқып, ойларыңды бөлісіңдер.'], ['rest', 'Тынығу', Flower2, 'Бірге терең тыныс алып, демалыңдар.']]
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export default function TogetherTime({ R }) {
  const { s, reward } = useApp()
  const [mode, setMode] = useState('talk')
  const [sec, setSec] = useState(272)
  const [run, setRun] = useState(true)
  const [friendIn, setFriendIn] = useState(false)
  const t = useRef()
  const [mobile] = useState(() => matchMedia('(max-width: 1023px)').matches)
  useEffect(() => { const id = setTimeout(() => { setFriendIn(true); chime('tap') }, 4000); return () => clearTimeout(id) }, [])
  useEffect(() => { if (!run) return; t.current = setInterval(() => setSec(x => x + 1), 1000); return () => clearInterval(t.current) }, [run])
  const fr = R.friend
  const finish = () => {
    const minutes = Math.max(1, Math.round(sec / 60))
    R.send('together', { minutes }); setRun(false); chime('win'); pop(0.5, 0.45); haptic(14)
    reward?.({ xp: minutes * 2, coins: minutes, reason: 'Досыңмен бірге уақыт' })
    speak(`Керемет! Бірге ${minutes} минут өткіздіңдер.`)
    setTimeout(() => { setSec(0) }, 600)
  }
  const pickMode = (m) => { setMode(m[0]); uiSound('tap'); speak(m[3]) }
  return (
    <div className="st">
      <style>{CSS}</style>
      <div className="st-tabs"><TogetherTabs active="talk" /></div>
      <motion.section className="st-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <CardScene camera={mobile ? { position: [0, 0.6, 21], fov: 36 } : { position: [0, 1.0, 12.5], fov: 34 }} target={mobile ? [0, 0.2, 0] : [0, 0.35, 0]} label="Екі робот үстел басында, ортада уақыт шары">
          <TimeScene running={run} onPoke={() => speak('Бірге болған уақыт — ең қымбат уақыт!')} />
        </CardScene>
        <h1 className="st-h1"><span><Users strokeWidth={1.8} /></span>Бірге уақыт</h1>
        <div className="st-who">
          <span className="st-p"><Avatar boy={s.profile.gender === "boy"} name={s.profile.name} size={92} variant={1} /><b>{s.profile.name}</b><CheckCircle2 className="ok" fill="#22C55E" color="#fff" strokeWidth={2.4} /></span>
          <i />
          <span className="st-p"><Avatar name={fr?.name} boy={fr?.boy ?? true} size={92} variant={1} /><b>{fr?.name}</b>{friendIn ? <CheckCircle2 className="ok" fill="#22C55E" color="#fff" strokeWidth={2.4} /> : <Hourglass className="wait" strokeWidth={2.2} />}</span>
        </div>
        <div className="st-clock" role="timer" aria-live="off" aria-label={`Бірге уақыт ${fmt(sec)}`}>{fmt(sec)}</div>
        <span className="st-lumi">Lumi</span>
        <div className="st-modes" role="radiogroup" aria-label="Бірге не істейміз">
          {MODES.map((m, i) => (
            <span key={m[0]} className="st-mw">{i > 0 && <i />}
              <button role="radio" aria-checked={mode === m[0]} className={mode === m[0] ? 'on' : ''} onClick={() => pickMode(m)}>
                {mode === m[0] && <motion.span layoutId="st-mode" className="st-mbg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                {(() => { const I = m[2]; return <I strokeWidth={1.8} /> })()}<span>{m[1]}</span>
              </button>
            </span>
          ))}
        </div>
        <div className="st-btns">
          <motion.button className="sec" onClick={() => { setRun(r => !r); uiSound('tap') }} whileTap={{ scale: 0.97 }}>{run ? <Pause fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} />}{run ? 'Кідірту' : 'Жалғастыру'}</motion.button>
          <motion.button className="pri" onClick={finish} disabled={sec < 1} whileTap={{ scale: 0.97 }}><Square fill="currentColor" strokeWidth={0} className="sq" />Аяқтау</motion.button>
        </div>
        <p className="st-total">Барлығы бірге: <b>{R.room?.together || 0} мин</b></p>
      </motion.section>
    </div>
  )
}

const CSS = `
.st { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.st-tabs { margin-top: calc(-6 * var(--u)); } .st-tabs .tg-tabs { height: calc(66 * var(--u)); }
.st-card { position: relative; margin-top: calc(18 * var(--u)); height: calc(776 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #D7E3FF, #DCF2FF 60%, #E6F5FF); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.4); }
.st-card > *:not(:first-child) { position: absolute; z-index: 1; }
.st-h1 { left: 0; right: 0; top: calc(22 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(22 * var(--u)); margin: 0; font-family: 'Onest', sans-serif; font-size: calc(60 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; }
.st-h1 span { width: calc(80 * var(--u)); height: calc(70 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: rgba(218, 241, 255,.92); color: #2F95CF; } .st-h1 span svg { width: calc(44 * var(--u)); height: calc(44 * var(--u)); }
.st-who { left: 0; right: 0; top: calc(108 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(44 * var(--u)); }
.st-who > i { width: 2px; height: calc(48 * var(--u)); background: rgba(140, 179, 200,.5); }
.st-p { display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(88 * var(--u)); padding: 0 calc(22 * var(--u)) 0 calc(2 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.7); border: 1.5px solid rgba(255,255,255,.95); }
.st-p b { font-size: calc(28 * var(--u)); color: #12242E; } .st-p .ok { width: calc(36 * var(--u)); height: calc(36 * var(--u)); } .st-p .wait { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #1E9BEA; }
.st-clock { left: 50%; top: calc(352 * var(--u)); transform: translateX(-50%); margin-left: calc(-15 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(76 * var(--u)); font-weight: 800; color: #fff; letter-spacing: .02em; text-shadow: 0 4px 18px rgba(40, 139, 200,.55); font-variant-numeric: tabular-nums; pointer-events: none; }
.st-lumi { left: calc(428 * var(--u)); top: calc(522 * var(--u)); height: calc(32 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: calc(8 * var(--u)); display: inline-flex; align-items: center; background: rgba(255,255,255,.92); font-size: calc(19 * var(--u)); font-weight: 600; color: #273B46; }
.st-modes { left: calc(196 * var(--u)); right: calc(266 * var(--u)); top: calc(578 * var(--u)); height: calc(74 * var(--u)); display: flex; align-items: center; padding: 0 calc(10 * var(--u)) 0 calc(48 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
.st-mw { flex: 1; display: flex; align-items: center; } .st-mw > i { width: 2px; height: calc(34 * var(--u)); background: #D3E5F0; margin: 0 calc(22 * var(--u)); }
.st-modes button { position: relative; flex: 1; height: calc(50 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); font-size: calc(24 * var(--u)); font-weight: 500; color: #12242E; }
.st-modes button.on { color: #fff; } .st-modes button > *:not(.st-mbg) { position: relative; z-index: 1; } .st-modes button svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #2F95CF; } .st-modes button.on svg { color: #fff; }
.st-mbg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); }
.st-btns { left: 0; right: 0; top: calc(680 * var(--u)); display: flex; justify-content: center; gap: calc(26 * var(--u)); margin-left: calc(-30 * var(--u)); }
.st-btns button { height: calc(70 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(24 * var(--u)); font-size: calc(28 * var(--u)); font-weight: 500; }
.st-btns .sec { width: calc(296 * var(--u)); background: rgba(255,255,255,.88); border: 1.5px solid #DCECF6; color: #12242E; } .st-btns .sec svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); color: #12242E; }
.st-btns .pri { width: calc(306 * var(--u)); color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(28 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7); } .st-btns .pri:disabled { opacity: .7; } .st-btns .sq { width: calc(26 * var(--u)); height: calc(26 * var(--u)); border-radius: 3px; }
.st-total { right: calc(26 * var(--u)); bottom: calc(18 * var(--u)); font-size: calc(17 * var(--u)); color: #475B66; } .st-total b { color: #2F95CF; }
@media (max-width: 1023px) {
  .st { --u: 1px; } .st-tabs { margin-top: 4px; } .st-tabs .tg-tabs { height: 54px; }
  .st-card { height: 640px; margin-top: 12px; border-radius: 26px; }
  .st-h1 { font-size: 26px; gap: 10px; top: 14px; } .st-h1 span { width: 44px; height: 40px; border-radius: 12px; } .st-h1 span svg { width: 24px; height: 24px; }
  .st-who { top: 66px; gap: 8px; } .st-who > i { display: none; } .st-p { height: 52px; gap: 6px; padding-right: 10px; } .st-p > span:first-child { width: 50px !important; height: 50px !important; } .st-p svg[viewBox="0 0 100 100"] { width: 50px; height: 50px; } .st-p b { font-size: 15px; } .st-p .ok, .st-p .wait { width: 20px; height: 20px; }
  .st-clock { top: 210px; font-size: 40px; margin-left: 0; } .st-lumi { display: none; }
  .st-modes { left: 10px; right: 10px; top: auto; bottom: 86px; height: 56px; padding: 0 6px; } .st-mw > i { margin: 0 4px; height: 24px; } .st-modes button { height: 42px; font-size: 14px; gap: 6px; } .st-modes button svg { width: 18px; height: 18px; }
  .st-btns { top: auto; bottom: 18px; gap: 10px; margin: 0; padding: 0 10px; } .st-btns button { height: 52px; font-size: 16px; gap: 10px; } .st-btns .sec, .st-btns .pri { flex: 1; width: auto; } .st-btns svg, .st-btns .sq { width: 18px !important; height: 18px !important; }
  .st-total { display: none; }
}
`
