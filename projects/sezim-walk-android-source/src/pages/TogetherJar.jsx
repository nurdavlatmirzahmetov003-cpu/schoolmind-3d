// 30-блок: Бірге — Көңіл-күй құтысы (макет 04-together-07-mood-jar)
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Info, Check, ChevronRight, Paperclip, Mic, Send } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import { TogetherTabs, PairChip } from './Together'
import { EMOTIONS } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import { EmotionGem } from '../three/library/Props'
import { MoodJarScene } from '../three/library/Together2_3D'

const PICK = ['joy', 'sadness', 'surprise', 'calm']
const EMOJI2EMO = { '😄': 'joy', '🥰': 'joy', '😌': 'calm', '😲': 'surprise', '😟': 'anxiety', '😢': 'sadness', '😠': 'anger', '😴': 'calm', '🤩': 'joy', '🥳': 'joy', '💜': 'calm' }
const emoOf = (j) => j.emo || EMOJI2EMO[j.emoji] || 'joy'
const sameDay = (t) => new Date(t).toDateString() === new Date().toDateString()

export default function TogetherJar({ R }) {
  const { s, reward, unlock } = useApp()
  const [sel, setSel] = useState('joy')
  const [drop, setDrop] = useState(0)
  const [info, setInfo] = useState(false)
  const [open, setOpen] = useState(null)
  const [text, setText] = useState('')
  const [mobile] = useState(() => matchMedia('(max-width: 1023px)').matches)
  const jar = R.room?.jar || []
  const gems = jar.map(emoOf)
  const fr = R.friend
  const people = [{ name: s.profile.name, boy: false }, { name: fr?.name, boy: fr?.boy ?? true }]
  const add = () => {
    R.send('jar', { emo: sel }); setDrop(d => d + 1); chime('ok'); haptic(10)
    reward?.({ xp: 3, reason: 'Көңіл-күй құтысына тас салдың' })
    if (jar.filter(j => j.from === s.profile.name).length + 1 >= 10) unlock?.('jar_10')
    speak(`${EMOTIONS[sel].kk} құтыға түсті!`)
  }
  const send = () => { const t = text.trim(); if (!t) return; R.send('msg', { text: t }); setText(''); uiSound('pop') }
  return (
    <div className="mj">
      <style>{CSS}</style>
      <motion.h1 className="mj-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Бірге</motion.h1>
      <div className="mj-tabs"><TogetherTabs active="jar" /></div>
      <div className="mj-grid">
        <div className="mj-left">
          <div className="mj-title"><h2>Көңіл‑күй құтысы</h2><button onClick={() => setInfo(i => !i)} aria-expanded={info} aria-label="Түсіндірме"><Info strokeWidth={2.2} /></button></div>
          <AnimatePresence>{info && <motion.p className="mj-info" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>Күн сайын көңіл-күйіңді жарқыраған тас етіп құтыға сал. Апта соңында түстерден екеуіңнің аптасы қалай өткенін көресіңдер 💜</motion.p>}</AnimatePresence>
          <PairChip R={R} className="mj-pair" />
          <Slot className="mj-scene" camera={mobile ? { position: [0, 0.4, 15], fov: 34 } : { position: [0, 0.6, 9.6], fov: 32 }} target={[0, 0.05, 0]} label={`Көңіл-күй құтысы: ${gems.length} тас`}>
            <MoodJarScene gems={gems} dropKey={drop} onPoke={() => speak('Бүгінгі көңіл-күйіңді құтыға сал!')} />
          </Slot>
        </div>
        <aside className="mj-side">
          <h3>Көңіл күйіңді таңда</h3>
          <div className="mj-picks" role="radiogroup" aria-label="Көңіл-күй">
            {PICK.map(k => (
              <button key={k} role="radio" aria-checked={sel === k} aria-label={EMOTIONS[k].kk} className={`mj-pick ${sel === k ? 'on' : ''}`} onClick={() => { setSel(k); uiSound('tap') }}>
                {sel === k && <span className="mj-ok"><Check strokeWidth={3} /></span>}
                <Slot className="mj-g" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[k].kk}><EmotionGem emotion={k} spin={sel === k} scale={1.05} /></Slot>
              </button>
            ))}
          </div>
          <motion.button className="mj-add" onClick={add} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="7" y="9" width="18" height="18" rx="4" /><path d="M9 9V6.5A1.5 1.5 0 0 1 10.5 5h11A1.5 1.5 0 0 1 23 6.5V9M16 14v8M12 18h8" /></svg>
            Құтыға қосу<ChevronRight strokeWidth={2.4} />
          </motion.button>
          <div className="mj-today">
            <h3>Бүгін</h3>
            {people.map((p, i) => {
              const mine = jar.filter(j => j.from === p.name && sameDay(j.t)).map(emoOf)
              const week = jar.filter(j => j.from === p.name && Date.now() - j.t < 7 * 86400000).map(emoOf)
              return (
                <div key={i} className="mj-row">
                  <button className="mj-rowb" onClick={() => setOpen(o => o === i ? null : i)} aria-expanded={open === i}>
                    <Avatar name={p.name} boy={p.boy} size={62} variant={1} /><b>{p.name}</b>
                    <span className="mj-mini">{mine.slice(-3).map((e, k) => <Slot key={k} className="mj-mg" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[e].kk}><EmotionGem emotion={e} spin={false} glow={false} scale={1.1} /></Slot>)}{!mine.length && <em>әлі жоқ</em>}</span>
                    <ChevronRight className={`mj-chev ${open === i ? 'down' : ''}`} strokeWidth={2.4} />
                  </button>
                  <AnimatePresence>{open === i && <motion.p className="mj-week" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                    Осы аптада: {Object.entries(week.reduce((a, e) => ({ ...a, [e]: (a[e] || 0) + 1 }), {})).map(([e, n]) => `${EMOTIONS[e].emoji} ${EMOTIONS[e].kk} ×${n}`).join(' · ') || 'тас жоқ'}
                  </motion.p>}</AnimatePresence>
                </div>
              )
            })}
          </div>
        </aside>
      </div>
      <form className="mj-bar" onSubmit={(e) => { e.preventDefault(); send() }}>
        <a href="#/friends/chat" className="mj-tool" aria-label="Чатқа өту"><Paperclip strokeWidth={2} /></a>
        <a href="#/friends/chat" className="mj-tool" aria-label="Дауыстық хабар"><Mic strokeWidth={2} /></a>
        <i />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Хабарлама жаз" aria-label={`${fr?.name || 'Досыңа'} хабарлама`} maxLength={500} />
        <motion.button whileTap={{ scale: 0.94 }} aria-label="Жіберу" disabled={!text.trim()}><Send strokeWidth={2.2} /></motion.button>
      </form>
    </div>
  )
}

const CSS = `
.mj { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.mj-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-88 * var(--u)) 0 0 calc(12 * var(--u)); }
.mj-tabs { margin-top: calc(6 * var(--u)); } .mj-tabs .tg-tabs { height: calc(62 * var(--u)); }
.mj-grid { display: grid; grid-template-columns: 1fr calc(460 * var(--u)); gap: calc(14 * var(--u)); margin-top: calc(18 * var(--u)); }
.mj-left { position: relative; }
.mj-title { display: flex; align-items: center; gap: calc(18 * var(--u)); margin: calc(20 * var(--u)) 0 0 calc(12 * var(--u)); }
.mj-title h2 { font-family: 'Onest', sans-serif; font-size: calc(50 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; margin: 0; }
.mj-title button { color: #3FA8E3; } .mj-title button svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); }
.mj-info { position: absolute; z-index: 5; left: calc(12 * var(--u)); top: calc(90 * var(--u)); max-width: 520px; padding: 12px 16px; border-radius: 16px; background: rgba(255,255,255,.96); box-shadow: 0 18px 40px -18px rgba(40, 117, 160,.45); font-size: 14px; color: #273B46; }
.mj-pair { width: calc(586 * var(--u)); margin: calc(20 * var(--u)) 0 0 calc(92 * var(--u)); height: calc(108 * var(--u)); }
.mj-scene { height: calc(486 * var(--u)); margin-top: calc(-6 * var(--u)); }
.mj-side { height: calc(620 * var(--u)); margin-top: calc(28 * var(--u)); border-radius: calc(36 * var(--u)); padding: calc(26 * var(--u)) calc(16 * var(--u)) calc(20 * var(--u)) calc(26 * var(--u));
  background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; display: flex; flex-direction: column; }
.mj-side h3 { font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; margin: 0 0 0 calc(6 * var(--u)); letter-spacing: -0.01em; }
.mj-picks { display: grid; grid-template-columns: repeat(4, 1fr); gap: calc(6 * var(--u)); margin-top: calc(20 * var(--u)); }
.mj-pick { position: relative; height: calc(106 * var(--u)); border-radius: calc(24 * var(--u)); border: 2.5px solid transparent; }
.mj-pick.on { border-color: #5CBAF6; background: rgba(234, 247, 255,.7); }
.mj-ok { position: absolute; right: calc(-6 * var(--u)); top: calc(-8 * var(--u)); z-index: 36; width: calc(34 * var(--u)); height: calc(34 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 0 0 3px #fff; } .mj-ok svg { width: calc(18 * var(--u)); height: calc(18 * var(--u)); }
.mj-g { position: absolute; inset: 0; }
.mj-add { display: flex; align-items: center; justify-content: center; gap: calc(22 * var(--u)); height: calc(60 * var(--u)); margin-top: calc(26 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(26 * var(--u)); font-weight: 500;
  background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(47, 157, 224,.7); }
.mj-add svg:first-child { width: calc(36 * var(--u)); height: calc(36 * var(--u)); } .mj-add svg:last-child { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.mj-today { margin: calc(30 * var(--u)) calc(-6 * var(--u)) 0 calc(-10 * var(--u)); padding: calc(24 * var(--u)) calc(4 * var(--u)) 0; border-top: 1.5px solid rgba(214, 230, 240,.7); }
.mj-today h3 { margin-left: calc(14 * var(--u)); }
.mj-row { margin-top: calc(12 * var(--u)); border-radius: calc(22 * var(--u)); background: rgba(255,255,255,.8); }
.mj-rowb { width: 100%; display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(82 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(12 * var(--u)); }
.mj-rowb b { font-size: calc(22 * var(--u)); color: #12242E; min-width: calc(90 * var(--u)); text-align: left; }
.mj-mini { flex: 1; display: flex; justify-content: flex-end; gap: calc(4 * var(--u)); } .mj-mini em { font-style: normal; font-size: 13px; color: #859AA6; }
.mj-mg { width: calc(56 * var(--u)); height: calc(56 * var(--u)); }
.mj-chev { width: calc(28 * var(--u)); height: calc(28 * var(--u)); color: #3FA8E3; transition: transform .2s; } .mj-chev.down { transform: rotate(90deg); }
.mj-week { overflow: hidden; padding: 0 16px 12px; font-size: 13px; color: #475B66; }
.mj-bar { display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(90 * var(--u)); margin-top: calc(8 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(22 * var(--u)); border-radius: calc(32 * var(--u));
  background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(40 * var(--u)) calc(-26 * var(--u)) rgba(60, 146, 190,.35); }
.mj-tool { width: calc(56 * var(--u)); height: calc(56 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(232, 245, 252,.9); color: #355566; } .mj-tool svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.mj-bar > i { width: 2px; height: calc(46 * var(--u)); background: #D3E5F0; margin: 0 calc(8 * var(--u)); }
.mj-bar input { flex: 1; min-width: 0; height: calc(64 * var(--u)); border: 0; outline: none; background: transparent; font-size: calc(26 * var(--u)); color: #12242E; } .mj-bar input::placeholder { color: #355566; }
.mj-bar button { width: calc(94 * var(--u)); height: calc(56 * var(--u)); border-radius: 999px; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .mj-bar button:disabled { opacity: .65; } .mj-bar button svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
@media (max-width: 1023px) {
  .mj { --u: 1px; }
  .mj-h1 { font-size: 30px; margin: 4px 0 0; } .mj-tabs .tg-tabs { height: 54px; } .mj-tabs { margin-top: 10px; }
  .mj-grid { grid-template-columns: 1fr; gap: 12px; } .mj-title { margin: 6px 0 0; } .mj-title h2 { font-size: 24px; } .mj-title button svg { width: 22px; height: 22px; }
  .mj-pair { width: auto; margin: 10px 0 0; height: 70px; } .mj-scene { height: 340px; margin-top: 4px; }
  .mj-side { height: auto; margin-top: 0; padding: 16px; border-radius: 24px; } .mj-side h3 { font-size: 19px; } .mj-pick { height: 76px; border-radius: 18px; } .mj-ok { width: 22px; height: 22px; } .mj-ok svg { width: 12px; height: 12px; }
  .mj-add { height: 48px; font-size: 16px; gap: 10px; margin-top: 14px; } .mj-add svg:first-child { width: 22px; height: 22px; } .mj-add svg:last-child { width: 18px; height: 18px; }
  .mj-rowb { height: 60px; gap: 8px; } .mj-rowb > span:first-child { width: 40px !important; height: 40px !important; } .mj-rowb svg[viewBox="0 0 100 100"] { width: 40px; height: 40px; } .mj-rowb b { font-size: 15px; min-width: 0; } .mj-mg { width: 38px; height: 38px; } .mj-chev { width: 20px; height: 20px; }
  .mj-bar { height: 60px; gap: 6px; padding: 0 8px; border-radius: 22px; margin-top: 12px; } .mj-tool { width: 40px; height: 40px; } .mj-tool svg { width: 18px; height: 18px; } .mj-bar > i { display: none; } .mj-bar input { font-size: 15px; height: 44px; } .mj-bar button { width: 52px; height: 42px; } .mj-bar button svg { width: 20px; height: 20px; }
}
`
