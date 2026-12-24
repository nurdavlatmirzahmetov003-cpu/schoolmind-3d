// 28-блок: Бірге — Ойындар лоббиі (макет 04-together-05-coop-lobby)
import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, Check, CheckCircle2, Clock3, Gamepad2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import { TogetherTabs } from './Together'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot, CardScene } from '../three/library/Stage'
import { LobbyScene, MemoryCards, Puzzle, Sprout } from '../three/library/Coop3D'

const GAMES = [
  { id: 'memory', t: 'Эмоция жұптары', d: 'Эмоция карталарын жұпта', Icon: () => <MemoryCards scale={0.95} position-y={-0.1} /> },
  { id: 'team', t: 'Топтық эмпатия', d: 'Бірге қолдау жоспарын құр', Icon: () => <Puzzle scale={0.78} position-y={-0.05} /> },
  { id: 'garden', t: 'Эмоция бағы', d: 'Сезім гүлдерін бірге өсір', Icon: () => <Sprout scale={0.9} position-y={-0.35} /> },
]

export default function TogetherGames({ R }) {
  const { s } = useApp()
  const [sel, setSel] = useState('team')
  const [ready, setReady] = useState(true)
  const [jump, setJump] = useState(0)
  const fr = R.friend
  const play = () => {
    const g = GAMES.find(x => x.id === sel)
    chime('win'); haptic(12); setJump(j => j + 1)
    R.send('msg', { text: `🎮 «${g.t}» ойынын бастадым — қосыл!` })
    speak(`${g.t}! Бірге бастайық.`)
    setTimeout(() => { location.hash = '/games/' + sel }, 700)
  }
  return (
    <div className="gl">
      <style>{CSS}</style>
      <motion.h1 className="gl-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Бірге</motion.h1>
      <div className="gl-tabs"><TogetherTabs active="games" /></div>
      <motion.section className="gl-hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <CardScene camera={{ position: [0, 0.05, 9.4], fov: 25 }} target={[0, -0.12, 0]} label="Екі бала геймпадпен, ортасында Lumi робот">
          <LobbyScene jumpKey={jump} onPoke={() => speak('Мен Lumi! Ойынды таңдаңдар!')} />
        </CardScene>
        <h2>Бірге ойындар</h2>
        <button className="gl-p l" onClick={() => { setReady(r => !r); uiSound('pop') }} aria-pressed={ready}>
          <Avatar boy={s.profile.gender === "boy"} name={s.profile.name} size={108} variant={1} />
          <span><b>{s.profile.name}</b><em className={ready ? 'ok' : ''}>{ready ? <CheckCircle2 fill="#22C55E" color="#fff" strokeWidth={2.4} /> : <Clock3 strokeWidth={2.2} />}{ready ? 'Дайын' : 'Күтуде'}</em></span>
        </button>
        <div className="gl-p r">
          <Avatar name={fr?.name} boy={fr?.boy ?? true} size={108} variant={1} />
          <span><b>{fr?.name}</b><em className="ok"><CheckCircle2 fill="#22C55E" color="#fff" strokeWidth={2.4} />Дайын</em></span>
        </div>
        <span className="gl-lumi">Lumi</span>
      </motion.section>
      <div className="gl-grid" role="radiogroup" aria-label="Ойын таңдау">
        {GAMES.map((g, i) => (
          <motion.button key={g.id} role="radio" aria-checked={sel === g.id} className={`gl-card ${sel === g.id ? 'on' : ''}`} onClick={() => { setSel(g.id); uiSound('tap'); speak(g.d) }}
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }} whileHover={{ y: -3 }}>
            <b>{g.t}</b><ChevronRight className="gl-chev" strokeWidth={2.4} />
            {sel === g.id && <span className="gl-check"><Check strokeWidth={3} /></span>}
            <Slot className="gl-ic" camera={{ position: [0, 0.3, 3.9], fov: 30 }} target={[0, 0, 0]} label={g.t}><g.Icon /></Slot>
          </motion.button>
        ))}
      </div>
      <motion.button className="gl-play" onClick={play} disabled={!ready} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><Gamepad2 strokeWidth={1.8} />{ready ? 'Бірге ойнау' : 'Алдымен «Дайын» бас'}<ChevronRight strokeWidth={2.4} /></motion.button>
    </div>
  )
}

const CSS = `
.gl { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.gl-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(52 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-88 * var(--u)) 0 0 calc(12 * var(--u)); }
.gl-tabs { margin-top: calc(14 * var(--u)); } .gl-tabs .tg-tabs { height: calc(68 * var(--u)); }
.gl-hero { position: relative; height: calc(357 * var(--u)); margin-top: calc(20 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden;
  background: linear-gradient(180deg, #D3E2FF 0%, #DCF3FF 60%, #E0F3FF 100%); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.42), inset 0 1px 0 #fff; }
.gl-hero > *:not(:first-child) { position: absolute; z-index: 1; }
.gl-hero h2 { left: calc(28 * var(--u)); top: calc(22 * var(--u)); margin: 0; font-family: 'Onest', sans-serif; font-size: calc(44 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; }
.gl-p { top: calc(125 * var(--u)); display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(122 * var(--u)); padding: 0 calc(34 * var(--u)) 0 calc(8 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); text-align: left; }
.gl-p.l { left: calc(22 * var(--u)); } .gl-p.r { right: calc(22 * var(--u)); }
.gl-p b { display: block; font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; }
.gl-p em { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); margin-top: calc(6 * var(--u)); font-style: normal; font-size: calc(22 * var(--u)); color: #273B46; }
.gl-p em svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #3FA8E3; }
.gl-lumi { left: 50%; transform: translateX(-50%); margin-left: calc(-6 * var(--u)); bottom: calc(10 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: rgba(255,255,255,.9); font-family: 'Onest', sans-serif; font-weight: 700; font-size: calc(22 * var(--u)); color: #12242E; }
.gl-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(18 * var(--u)); margin-top: calc(20 * var(--u)); }
.gl-card { position: relative; height: calc(268 * var(--u)); border-radius: calc(32 * var(--u)); display: block; text-align: left; padding: calc(20 * var(--u)) calc(28 * var(--u)) 0 calc(32 * var(--u));
  background: linear-gradient(180deg, rgba(255,255,255,.85), rgba(243, 250, 255,.7)); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(44 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.4), inset 0 1px 0 #fff; }
.gl-card.on { border: 3px solid #5CBAF6; box-shadow: 0 0 0 1px rgba(92, 186, 246,.3), 0 calc(22 * var(--u)) calc(44 * var(--u)) calc(-26 * var(--u)) rgba(70, 169, 230,.55); }
.gl-card b { position: absolute; left: calc(32 * var(--u)); top: calc(20 * var(--u)); z-index: 1; font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.01em; }
.gl-chev { position: absolute; right: calc(28 * var(--u)); top: calc(24 * var(--u)); width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #3FA8E3; } .gl-card.on .gl-chev { top: calc(52 * var(--u)); }
.gl-check { position: absolute; right: calc(-6 * var(--u)); top: calc(-8 * var(--u)); z-index: 2; width: calc(50 * var(--u)); height: calc(50 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 0 0 4px #fff; } .gl-check svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.gl-ic { position: absolute; left: 0; right: 0; top: calc(66 * var(--u)); bottom: calc(4 * var(--u)); }
.gl-play { display: flex; align-items: center; justify-content: center; gap: calc(20 * var(--u)); margin: calc(28 * var(--u)) auto 0; width: calc(500 * var(--u)); height: calc(84 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(36 * var(--u)); font-weight: 500;
  background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(18 * var(--u)) calc(34 * var(--u)) calc(-14 * var(--u)) rgba(47, 157, 224,.7), inset 0 1px 0 rgba(255,255,255,.35); }
.gl-play:disabled { opacity: .65; } .gl-play svg:first-child { width: calc(56 * var(--u)); height: calc(56 * var(--u)); } .gl-play svg:last-child { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
@media (max-width: 1023px) {
  .gl { --u: 1px; }
  .gl-h1 { font-size: 30px; margin: 4px 0 0; } .gl-tabs { margin-top: 10px; } .gl-tabs .tg-tabs { height: 54px; }
  .gl-hero { height: 360px; margin-top: 12px; border-radius: 26px; } .gl-hero h2 { font-size: 22px; left: 14px; top: 12px; }
  .gl-p { top: auto; bottom: 10px; height: 56px; padding: 0 12px 0 4px; gap: 6px; } .gl-p.l { left: 8px; } .gl-p.r { right: 8px; } .gl-p > span:first-child { width: 46px !important; height: 46px !important; } .gl-p svg[viewBox="0 0 100 100"] { width: 46px; height: 46px; }
  .gl-p b { font-size: 15px; } .gl-p em { font-size: 12px; gap: 4px; margin: 0; } .gl-p em svg { width: 16px; height: 16px; } .gl-lumi { display: none; }
  .gl-grid { grid-template-columns: 1fr; gap: 10px; } .gl-card { height: 190px; padding: 14px 16px 0; border-radius: 22px; } .gl-card b { font-size: 18px; left: 16px; top: 14px; } .gl-chev { right: 16px; top: 14px; width: 20px; height: 20px; } .gl-card.on .gl-chev { top: 14px; right: 40px; } .gl-check { width: 30px; height: 30px; right: 6px; top: 6px; } .gl-check svg { width: 16px; height: 16px; }
  .gl-ic { top: 44px; bottom: 4px; } .gl-play { width: 100%; height: 56px; font-size: 18px; gap: 10px; } .gl-play svg:first-child { width: 28px; height: 28px; } .gl-play svg:last-child { width: 20px; height: 20px; }
}
`
