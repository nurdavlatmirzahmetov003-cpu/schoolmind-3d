// 27-блок: Бірге — Сұхбат / Күн сұрағы (макет 04-together-04-conversation)
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarDays, Lock, Unlock, Paperclip, Send, CheckCircle2, Clock3 } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import { TogetherTabs } from './Together'
import { QUESTIONS } from '../lib/room'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop } from '../lib/fx'
import { detectRisk } from '../../shared/safety.js'
import { CardScene } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { ChatBubbles } from '../three/library/Together3D'

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()
const QIcon = (p) => <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M24 5c10.5 0 19 7.4 19 16.5S34.5 38 24 38c-2 0-4-.3-5.8-.8L9 42l2.3-7.6C7.5 31.4 5 26.7 5 21.5 5 12.4 13.5 5 24 5Z" /><path d="M19.5 17a4.6 4.6 0 0 1 9 1.2c0 3.2-4.5 3.8-4.5 6.6" /><circle cx="24" cy="30" r=".8" fill="currentColor" /></svg>

export default function TogetherTalk({ R }) {
  const { s, reward } = useApp()
  const [text, setText] = useState('')
  const [jump, setJump] = useState(0)
  const dayIdx = Math.floor(Date.now() / 86400000)
  const q = QUESTIONS[R.demo ? 0 : dayIdx % QUESTIONS.length]
  const meId = R.f?.memberId
  const qa = R.events.filter(e => e.type === 'qa' && e.payload?.q === q && (R.demo || sameDay(e.t, Date.now())))
  const mine = qa.filter(e => e.from === meId || e.from === 'me').at(-1)
  const theirs = qa.filter(e => !(e.from === meId || e.from === 'me')).at(-1)
  const open = !!(mine && theirs)
  const fr = R.friend

  const answer = () => {
    const a = text.trim(); if (!a) return
    if (detectRisk(a).level === 'high') speak('Мен сені естимін. Қиын болса, 150 нөміріне тегін қоңырау шалуға болады.')
    R.send('qa', { q, a }); setText(''); chime('ok'); haptic(10); setJump(j => j + 1)
    reward?.({ xp: 8, reason: 'Күн сұрағына жауап бердің' })
    if (!theirs) speak(`Жауабың сақталды! ${fr?.name || 'Досың'} жауап бергенде екеуіңнің жауабың ашылады.`)
  }
  if (open && !sessionStorage.getItem('qa-open-' + q)) { sessionStorage.setItem('qa-open-' + q, '1'); setTimeout(() => { chime('win'); pop(0.6, 0.45) }, 200) }

  return (
    <div className="qt">
      <style>{CSS}</style>
      <motion.h1 className="qt-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Бірге</motion.h1>
      <div className="qt-tabs"><TogetherTabs active="talk" /></div>
      <motion.section className="qt-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <span className="qt-cloud" style={{ right: '-4%', top: '34%', width: '30%', height: '20%' }} /><span className="qt-cloud" style={{ right: '20%', bottom: '18%', width: '26%', height: '18%' }} />
        <div className="qt-3d">
          <CardScene camera={{ position: [0.15, 2.0, 8.0], fov: 30 }} target={[0.15, 1.75, 0]} label="Робот ойланып отыр, үстінде екі сөйлесу көпіршігі">
            <group position={[0.35, 0, 0]} rotation-y={-0.25}><Robot pose="cheeks" face="happy" shadow={false} jumpKey={jump} scale={0.95} onPoke={() => speak(q)} /></group>
            <ChatBubbles position={[0.1, 2.8, -0.6]} scale={0.95} colors={['#ADE0FF', '#8FD3FF']} />
          </CardScene>
        </div>
        <div className="qt-body">
          <h2><span className="qt-ic"><CalendarDays strokeWidth={1.8} /></span>Күн сұрағы</h2>
          <motion.div className="qt-q" initial={{ scale: 0.98, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.12 }}>
            <QIcon className="qt-qi" /><b>{q}</b>
            <button className="qt-say" onClick={() => speak(q)} aria-label="Сұрақты тыңдау">🔊</button>
          </motion.div>
          <div className="qt-who">
            <div className="qt-p"><Avatar boy={s.profile.gender === "boy"} name={s.profile.name} size={108} variant={1} /><b>{s.profile.name}</b>{mine ? <CheckCircle2 className="ok" fill="#22C55E" color="#fff" strokeWidth={2.4} /> : <Clock3 className="wait" strokeWidth={2.2} />}</div>
            <i />
            <div className="qt-p"><Avatar name={fr?.name} boy={fr?.boy ?? true} size={108} variant={1} /><b>{fr?.name}</b>{theirs ? <CheckCircle2 className="ok" fill="#22C55E" color="#fff" strokeWidth={2.4} /> : <Clock3 className="wait" strokeWidth={2.2} />}</div>
          </div>
          <AnimatePresence mode="wait">
            {open ? (
              <motion.div key="ans" className="qt-ans" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <p><Unlock strokeWidth={2} /><b>Сен:</b> {mine.payload.a}</p>
                <p><Unlock strokeWidth={2} /><b>{fr?.name}:</b> {theirs.payload.a}</p>
              </motion.div>
            ) : (
              <motion.p key="lock" className="qt-lock" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Lock strokeWidth={2} />{mine ? `Жауабың сақталды. ${fr?.name || 'Досың'} жауап бергенде екеуіңнің жауабың ашылады.` : 'Жауаптар екеуің де жауап бергенде ашылады.'}</motion.p>
            )}
          </AnimatePresence>
        </div>
        <form className="qt-bar" onSubmit={(e) => { e.preventDefault(); answer() }}>
          <span className="qt-clip"><Paperclip strokeWidth={2} /></span>
          <i />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={mine ? 'Жауабыңды жаңарт' : 'Жауабыңды жаз'} aria-label="Жауап" maxLength={300} />
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} disabled={!text.trim()}><Send strokeWidth={2.2} />Жауап беру</motion.button>
        </form>
      </motion.section>
    </div>
  )
}

const CSS = `
.qt { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.qt-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-20 * var(--u)) 0 0 calc(18 * var(--u)); }
.qt-tabs { margin-top: calc(18 * var(--u)); }
.qt-card { position: relative; margin-top: calc(34 * var(--u)); height: calc(657 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden;
  background: linear-gradient(110deg, rgba(255,255,255,.72), rgba(233, 247, 255,.6) 50%, rgba(214,228,255,.72)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.4), inset 0 1px 0 #fff; }
.qt-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); pointer-events: none; }
.qt-3d { position: absolute; right: 0; top: 0; width: calc(480 * var(--u)); height: calc(500 * var(--u)); }
.qt-body { position: relative; padding: calc(36 * var(--u)) 0 0 calc(40 * var(--u)); width: calc(800 * var(--u)); }
.qt-body h2 { display: flex; align-items: center; gap: calc(20 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(40 * var(--u)); font-weight: 800; color: #12242E; margin: 0; letter-spacing: -0.02em; }
.qt-ic { width: calc(58 * var(--u)); height: calc(58 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; background: rgba(218, 241, 255,.9); color: #2F95CF; } .qt-ic svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.qt-q { position: relative; display: flex; align-items: center; gap: calc(30 * var(--u)); margin-top: calc(26 * var(--u)); height: calc(148 * var(--u)); padding: 0 calc(48 * var(--u)); border-radius: calc(30 * var(--u));
  background: linear-gradient(180deg, rgba(243, 250, 255,.92), rgba(230, 246, 255,.85)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(34 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.35); }
.qt-qi { width: calc(72 * var(--u)); height: calc(72 * var(--u)); color: #3BA8EB; flex: none; }
.qt-q b { font-family: 'Onest', sans-serif; font-size: calc(46 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; line-height: 1.15; }
.qt-say { position: absolute; right: calc(16 * var(--u)); top: calc(12 * var(--u)); font-size: calc(20 * var(--u)); opacity: .55; } .qt-say:hover { opacity: 1; }
.qt-who { display: flex; align-items: center; gap: calc(26 * var(--u)); margin-top: calc(24 * var(--u)); }
.qt-who > i { width: 2px; height: calc(60 * var(--u)); background: #CCE0EC; }
.qt-p { display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(88 * var(--u)); padding: 0 calc(28 * var(--u)) 0 0; border-radius: 999px; background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); }
.qt-p b { font-size: calc(28 * var(--u)); color: #12242E; } .qt-p .ok { width: calc(40 * var(--u)); height: calc(40 * var(--u)); } .qt-p .wait { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #3FA8E3; }
.qt-lock, .qt-ans p { display: flex; align-items: center; gap: calc(20 * var(--u)); margin: calc(30 * var(--u)) 0 0 calc(10 * var(--u)); font-size: calc(23 * var(--u)); color: #273B46; }
.qt-lock svg, .qt-ans svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #355566; flex: none; }
.qt-ans { margin-top: calc(16 * var(--u)); } .qt-ans p { margin-top: calc(10 * var(--u)); padding: calc(12 * var(--u)) calc(18 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(255,255,255,.75); } .qt-ans svg { color: #22A060; }
.qt-bar { position: absolute; left: calc(18 * var(--u)); right: calc(18 * var(--u)); bottom: calc(26 * var(--u)); display: flex; align-items: center; gap: calc(18 * var(--u)); height: calc(118 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(26 * var(--u)); border-radius: calc(34 * var(--u));
  background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(14 * var(--u)) calc(34 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.35); }
.qt-clip { width: calc(58 * var(--u)); height: calc(58 * var(--u)); border-radius: calc(18 * var(--u)); display: grid; place-items: center; background: #fff; color: #355566; } .qt-clip svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.qt-bar > i { width: 2px; height: calc(52 * var(--u)); background: #D3E5F0; }
.qt-bar input { flex: 1; min-width: 0; height: calc(100 * var(--u)); border: 0; outline: none; background: transparent; font-size: calc(29 * var(--u)); color: #12242E; } .qt-bar input::placeholder { color: #5A727E; }
.qt-bar button { height: calc(66 * var(--u)); padding: 0 calc(34 * var(--u)); border-radius: 999px; display: flex; align-items: center; gap: calc(18 * var(--u)); color: #fff; font-size: calc(28 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(47, 157, 224,.7); }
.qt-bar button:disabled { opacity: .7; } .qt-bar button svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
@media (max-width: 1023px) {
  .qt { --u: 1px; }
  .qt-h1 { font-size: 30px; margin: 4px 0 0; } .qt-tabs { margin-top: 10px; }
  .qt-card { height: auto; margin-top: 12px; border-radius: 26px; padding-bottom: 12px; }
  .qt-3d { position: relative; width: 100%; height: 230px; }
  .qt-body { width: auto; padding: 0 14px; } .qt-body h2 { font-size: 22px; gap: 10px; } .qt-ic { width: 40px; height: 40px; border-radius: 12px; } .qt-ic svg { width: 22px; height: 22px; }
  .qt-q { height: auto; padding: 16px; gap: 12px; margin-top: 12px; border-radius: 20px; } .qt-qi { width: 40px; height: 40px; } .qt-q b { font-size: 21px; } .qt-say { font-size: 16px; right: 10px; top: 6px; }
  .qt-who { gap: 8px; margin-top: 12px; flex-wrap: wrap; } .qt-who > i { display: none; } .qt-p { height: 56px; gap: 8px; padding-right: 12px; } .qt-p > span { width: 56px !important; height: 56px !important; } .qt-p svg[viewBox="0 0 100 100"] { width: 56px; height: 56px; }
  .qt-p b { font-size: 16px; } .qt-p .ok { width: 24px; height: 24px; } .qt-p .wait { width: 22px; height: 22px; }
  .qt-lock, .qt-ans p { font-size: 14px; gap: 8px; margin-top: 12px; } .qt-lock svg, .qt-ans svg { width: 20px; height: 20px; }
  .qt-bar { position: relative; left: auto; right: auto; bottom: auto; margin: 14px 12px 0; height: auto; flex-wrap: wrap; padding: 10px; gap: 8px; border-radius: 22px; }
  .qt-clip, .qt-bar > i { display: none; } .qt-bar input { flex: 1 1 100%; height: 46px; font-size: 16px; padding: 0 8px; background: rgba(255,255,255,.8); border-radius: 14px; }
  .qt-bar button { width: 100%; justify-content: center; height: 48px; font-size: 17px; } .qt-bar button svg { width: 20px; height: 20px; }
}
`
