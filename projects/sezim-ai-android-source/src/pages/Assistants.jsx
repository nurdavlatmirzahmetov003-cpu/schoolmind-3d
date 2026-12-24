// 12-блок: AI Assistants тізімі (макет 02-ai-assistants-01-directory)
import { motion } from 'framer-motion'
import { ChevronRight, GraduationCap, CalendarDays, Heart } from 'lucide-react'
import { useApp } from '../lib/store'
import { speak } from '../lib/voice'
import { uiSound, haptic } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import { StudyBot, PulseBot, HeartBot } from '../three/library/BotKits'
import { ROBOTS } from '../data/robots'

const CARDS = [
  { id: 'study', name: ROBOTS.study.name, tag: 'Білім', icon: GraduationCap, img: '/robots/study.webp', bg: 'linear-gradient(180deg, #EEFAFF 0%, #E4F7FF 60%, #E6F6FF 100%)', glow: '#C3EBFF', Model: StudyBot, hello: ROBOTS.study.hello, cam: { position: [0.05, 1.3, 6.6], target: [0.05, 1.12, 0] } },
  { id: 'sport', name: ROBOTS.sport.name, tag: 'Денсаулық', icon: CalendarDays, img: '/robots/sport.webp', bg: 'linear-gradient(180deg, #E9F7F7 0%, #E3EEFF 60%, #E9F3FF 100%)', glow: '#9FF0DA', Model: PulseBot, hello: ROBOTS.sport.hello, cam: { position: [0, 1.4, 7.0], target: [0, 1.28, 0] } },
  { id: 'psy', name: ROBOTS.psy.name, tag: 'Эмоция', icon: Heart, img: '/robots/psy.webp', bg: 'linear-gradient(180deg, #EBF6FF 0%, #E6F5FF 60%, #E8F5FF 100%)', glow: '#F5B8E8', Model: HeartBot, hello: ROBOTS.psy.hello, cam: { position: [0.1, 1.3, 6.6], target: [0.1, 1.12, 0] } },
]

export default function Assistants() {
  const { s } = useApp()
  const open = (id) => { uiSound('pop'); haptic(10); location.hash = '/chat/' + id }
  return (
    <div className="as">
      <style>{CSS}</style>
      <motion.h1 className="as-title" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>ЖИ көмекшілер</motion.h1>
      <motion.p className="as-sub" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>Өзіңе қажет көмекшіні таңда</motion.p>
      <div className="as-grid">
        {CARDS.map((c, i) => (
          <motion.article key={c.id} className="as-card" style={{ background: c.bg, '--glow': c.glow }}
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 + i * 0.09, duration: 0.6, ease: [0.16, 1, 0.3, 1] }} whileHover={{ y: -8 }}>
            <Slot
              className="as-scene"
              camera={{ position: c.cam.position, fov: 30 }}
              target={c.cam.target}
              label={c.name}
              fallback={<div className="as-fb"><img src={c.img} alt={c.name} draggable={false} /></div>}
              onClick={() => { uiSound('pop'); speak(c.hello) }}
            >
              <c.Model />
            </Slot>
            <h2 className="as-name">{c.name}</h2>
            <span className="as-tag"><c.icon strokeWidth={1.8} />{c.tag}</span>
            <motion.button whileTap={{ scale: 0.97 }} className="as-btn" onClick={() => open(c.id)}>Чат ашу<ChevronRight strokeWidth={2.4} /></motion.button>
          </motion.article>
        ))}
      </div>
    </div>
  )
}

const CSS = `
.as { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.as-title { font-family: var(--ff-display); font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: calc(-6 * var(--u)) 0 0 calc(22 * var(--u)); line-height: 1.1; display: flex; align-items: center; }
.as-pill { margin-left: calc(22 * var(--u)); font-family: var(--ff-text); font-size: calc(22 * var(--u)); font-weight: 600; letter-spacing: .02em; color: #3FA8E3; background: #DBF2FF; padding: calc(4 * var(--u)) calc(17 * var(--u)); border-radius: 999px; }
.as-sub { font-size: calc(30 * var(--u)); color: #1B2F3A; margin: calc(8 * var(--u)) 0 0 calc(22 * var(--u)); }
.as-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(18 * var(--u)); margin-top: calc(34 * var(--u)); }
.as-fb { width: 100%; height: 100%; display: grid; place-items: center; padding: 14px; }
.as-fb img { max-width: 82%; max-height: 88%; object-fit: contain; filter: drop-shadow(0 18px 26px rgba(18, 52, 80, .2)); }
.as-card { position: relative; height: calc(697 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; display: flex; flex-direction: column; align-items: center; overflow: hidden; }
.as-card::before { content: ''; position: absolute; left: 10%; right: 10%; top: 36%; height: 30%; border-radius: 50%; background: radial-gradient(closest-side, var(--glow), transparent); opacity: .55; filter: blur(10px); pointer-events: none; }
.as-scene { position: relative; width: 100%; height: calc(450 * var(--u)); margin-top: calc(10 * var(--u)); cursor: pointer; }
.as-name { position: relative; font-family: var(--ff-display); font-size: calc(36 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; margin: calc(6 * var(--u)) 0 calc(14 * var(--u)); }
.as-tag { position: relative; display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(50 * var(--u)); padding: 0 calc(30 * var(--u)) 0 calc(36 * var(--u)); border-radius: 999px; background: rgba(218, 241, 255,.85); color: #2F95CF; font-size: calc(24 * var(--u)); }
.as-tag svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.as-btn { position: relative; display: flex; align-items: center; justify-content: center; gap: calc(26 * var(--u)); width: calc(345 * var(--u)); height: calc(62 * var(--u)); margin-top: auto; margin-bottom: calc(36 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(28 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.as-btn svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
@media (max-width: 1023px) {
  .as { --u: 1px; }
  .as-title { font-size: 32px; margin: 4px 0 0 2px; } .as-pill { font-size: 13px; padding: 3px 10px; margin-left: 10px; } .as-sub { font-size: 17px; margin: 6px 0 0 2px; }
  .as-grid { grid-template-columns: 1fr; gap: 14px; margin-top: 18px; }
  .as-card { height: auto; display: grid; grid-template-columns: 150px 1fr; grid-template-rows: auto auto auto; align-items: center; column-gap: 8px; padding: 10px 14px 14px 4px; border-radius: 26px; }
  .as-scene { grid-row: 1 / span 3; height: 190px; margin: 0; }
  .as-name { font-size: 24px; margin: 6px 0 6px; } .as-tag { justify-self: start; height: 36px; font-size: 15px; padding: 0 14px; gap: 6px; } .as-tag svg { width: 20px; height: 20px; }
  .as-btn { width: 100%; height: 48px; font-size: 17px; margin: 10px 0 0; gap: 8px; } .as-btn svg { width: 20px; height: 20px; }
}
`
