// 29-блок: Бірге — Ортақ My Pet (макет 04-together-06-shared-pet)
import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, Heart, Gamepad2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import { TogetherTabs, PairChip } from './Together'
import { BowlIcon } from './PetFeed'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot, CardScene } from '../three/library/Stage'
import { EmotionGem } from '../three/library/Props'
import { SharedPetRoom } from '../three/library/Together2_3D'

const ACT = { feed: ['тамақтандырды', BowlIcon], play: ['ойнады', Gamepad2], heart: ['жүрек жіберді', Heart], sleep: ['ұйықтатты', Heart] }
const MON = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел']
export const when = (t) => { const d = new Date(t), n = new Date(), y = new Date(n.getTime() - 86400000); const day = d.toDateString() === n.toDateString() ? 'Бүгін' : d.toDateString() === y.toDateString() ? 'Кеше' : `${d.getDate()} ${MON[d.getMonth()]}`; return `${day}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

export default function TogetherPet({ R }) {
  const { s, reward } = useApp()
  const [act, setAct] = useState(null)
  const [all, setAll] = useState(false)
  const pet = R.room?.pet || { joy: 60, name: 'Lumi' }
  const meId = R.f?.memberId
  const log = R.events.filter(e => e.type === 'pet' || (e.type === 'hug' && e.payload?.pet)).slice().reverse()
  const doAct = (kind) => {
    setAct({ kind, id: Date.now() }); haptic(10); uiSound('pop')
    if (kind === 'heart') R.send('hug', { kind: '💜', pet: true }); else R.send('pet', { action: kind })
    setTimeout(() => chime('ok'), 900)
    reward?.({ xp: 3, reason: 'Ортақ питомецке қамқорлық' })
    speak(kind === 'feed' ? `Ммм, рақмет! ${R.friend?.name || 'Досың'} екеуің маған қамқорсыңдар!` : kind === 'play' ? 'Уһу, доп! Тағы лақтыршы!' : 'Мен де сендерді жақсы көремін!')
  }
  return (
    <div className="sp">
      <style>{CSS}</style>
      <motion.h1 className="sp-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Бірге</motion.h1>
      <div className="sp-tabs"><TogetherTabs active="pet" /></div>
      <motion.section className="sp-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <h2>Ортақ My Pet</h2>
        <div className="sp-grid">
          <div className="sp-left">
            <PairChip R={R} className="sp-pair" />
            <div className="sp-room">
              <CardScene camera={{ position: [0, 2.35, 8.4], fov: 32 }} target={[0, 1.55, 0]} label={`${pet.name} ортақ бөлмеде отыр`}>
                <SharedPetRoom act={act} onPoke={() => doAct('heart')} />
              </CardScene>
              <span className="sp-name"><svg viewBox="0 0 40 40" aria-hidden><ellipse cx="20" cy="22" rx="15" ry="12" fill="#B6E3FF" /><ellipse cx="20" cy="22" rx="11" ry="7.5" fill="#225570" /><path d="M14 22.5q2-2.5 4 0M22 22.5q2-2.5 4 0" stroke="#7FF4E6" strokeWidth="1.8" fill="none" strokeLinecap="round" /><circle cx="20" cy="6" r="3" fill="#FF8FC8" /><path d="M20 9v4" stroke="#A2DCFF" strokeWidth="2" /></svg>{pet.name}</span>
            </div>
          </div>
          <div className="sp-right">
            <div className="sp-log">
              <div className="sp-log-h"><b>Белсенділік</b><button onClick={() => setAll(a => !a)}>{all ? 'Жасыру' : 'Барлығы'}<ChevronRight strokeWidth={2.4} /></button></div>
              <div className={`sp-log-list ${all ? 'all' : ''}`}>
                {log.length === 0 && <p className="sp-empty">Әзірге белсенділік жоқ — {pet.name}-ге қамқор бол!</p>}
                {(all ? log : log.slice(0, 2)).map(e => {
                  const mine = e.from === meId || e.from === 'me', [verb, Icon] = ACT[e.type === 'hug' ? 'heart' : e.payload?.action] || ACT.play
                  return (
                    <div key={e.id} className="sp-item">
                      <Avatar name={mine ? s.profile.name : R.friend?.name} boy={!mine && (R.friend?.boy ?? true)} size={70} variant={1} />
                      <div><b>{mine ? s.profile.name : e.name} {verb}</b><span className="sp-badge"><Icon className="sp-bi" strokeWidth={2} /></span></div>
                      <time>{when(e.t)}</time>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="sp-joy">
              <Slot className="sp-gem" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label="Қуаныш"><EmotionGem emotion="joy" spin={false} scale={1.1} /></Slot>
              <div className="sp-jtxt"><b>Қуаныш</b><div className="sp-bar"><div role="progressbar" aria-valuenow={pet.joy} aria-valuemin={0} aria-valuemax={100} aria-label="Қуаныш"><motion.i animate={{ width: `${pet.joy}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} /></div><span>{pet.joy} / 100</span></div></div>
            </div>
          </div>
        </div>
        <div className="sp-acts">
          <motion.button className="pri" onClick={() => doAct('feed')} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><BowlIcon className="sp-bowl" />Тамақтандыр</motion.button>
          <motion.button onClick={() => doAct('play')} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><Gamepad2 strokeWidth={1.8} />Ойна</motion.button>
          <motion.button onClick={() => doAct('heart')} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><Heart strokeWidth={1.8} />Жүрек жіберу</motion.button>
        </div>
      </motion.section>
    </div>
  )
}

const CSS = `
.sp { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.sp-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(52 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-88 * var(--u)) 0 0 calc(12 * var(--u)); }
.sp-tabs { margin-top: calc(10 * var(--u)); } .sp-tabs .tg-tabs { height: calc(68 * var(--u)); }
.sp-card { position: relative; margin-top: calc(22 * var(--u)); height: calc(762 * var(--u)); border-radius: calc(40 * var(--u)); padding: calc(20 * var(--u)) calc(16 * var(--u)) 0 calc(20 * var(--u));
  background: linear-gradient(180deg, rgba(255,255,255,.6), rgba(236, 248, 255,.5)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; }
.sp-card h2 { font-family: 'Onest', sans-serif; font-size: calc(50 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; margin: 0 0 0 calc(14 * var(--u)); }
.sp-grid { display: grid; grid-template-columns: calc(722 * var(--u)) 1fr; gap: calc(26 * var(--u)); margin-top: calc(20 * var(--u)); }
.sp-pair { height: calc(118 * var(--u)); }
.sp-room { position: relative; height: calc(418 * var(--u)); margin-top: calc(12 * var(--u)); border-radius: calc(32 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #CFE0FF, #DCF2FF); }
.sp-name { position: absolute; z-index: 1; left: calc(32 * var(--u)); top: calc(22 * var(--u)); display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(64 * var(--u)); padding: 0 calc(28 * var(--u)) 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.72); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(32 * var(--u)); color: #12242E; }
.sp-name svg { width: calc(46 * var(--u)); height: calc(46 * var(--u)); }
.sp-right { display: flex; flex-direction: column; gap: calc(22 * var(--u)); }
.sp-log { border-radius: calc(30 * var(--u)); padding: calc(16 * var(--u)) calc(6 * var(--u)) calc(6 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); }
.sp-log-h { display: flex; align-items: center; justify-content: space-between; padding: 0 calc(22 * var(--u)) calc(14 * var(--u)); }
.sp-log-h b { font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; }
.sp-log-h button { display: inline-flex; align-items: center; gap: 4px; font-size: calc(19 * var(--u)); font-weight: 600; color: #2F95CF; } .sp-log-h button svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.sp-log-list { border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.75); max-height: calc(232 * var(--u)); overflow-y: auto; } .sp-log-list.all { max-height: calc(232 * var(--u)); }
.sp-item { display: grid; grid-template-columns: auto 1fr auto; gap: calc(16 * var(--u)); align-items: start; padding: calc(16 * var(--u)) calc(20 * var(--u)); } .sp-item + .sp-item { border-top: 1.5px solid #E1EDF5; }
.sp-item b { display: block; font-size: calc(21 * var(--u)); font-weight: 600; color: #12242E; margin-top: calc(4 * var(--u)); }
.sp-badge { display: inline-grid; place-items: center; margin-top: calc(8 * var(--u)); width: calc(86 * var(--u)); height: calc(46 * var(--u)); border-radius: 999px; background: #DEF3FF; } .sp-bi { width: calc(40 * var(--u)); height: calc(32 * var(--u)); color: #4FB1EF; }
.sp-item time { font-size: calc(16 * var(--u)); color: #53656F; margin-top: calc(10 * var(--u)); white-space: nowrap; }
.sp-empty { padding: 18px; font-size: 14px; color: #687D88; }
.sp-joy { display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(172 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(8 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); }
.sp-gem { width: calc(120 * var(--u)); height: calc(130 * var(--u)); flex: none; }
.sp-jtxt { flex: 1; } .sp-joy b { font-family: 'Onest', sans-serif; font-size: calc(34 * var(--u)); font-weight: 800; color: #12242E; }
.sp-bar { display: flex; align-items: center; gap: calc(14 * var(--u)); margin-top: calc(12 * var(--u)); } .sp-bar > div { flex: 1; height: calc(24 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; }
.sp-bar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); } .sp-bar span { font-size: calc(21 * var(--u)); color: #12242E; white-space: nowrap; }
.sp-acts { display: grid; grid-template-columns: 384fr 362fr 400fr; gap: calc(24 * var(--u)); margin: calc(22 * var(--u)) calc(20 * var(--u)) 0 calc(20 * var(--u)); }
.sp-acts button { height: calc(78 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(20 * var(--u)); font-size: calc(30 * var(--u)); font-weight: 500; color: #12242E; background: rgba(234, 247, 255,.85); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-16 * var(--u)) rgba(60, 146, 190,.4); }
.sp-acts button svg { width: calc(46 * var(--u)); height: calc(46 * var(--u)); color: #3FA8E3; }
.sp-acts .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(28 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7), inset 0 1px 0 rgba(255,255,255,.35); } .sp-acts .pri svg { color: #fff; }
.sp-bowl { width: calc(58 * var(--u)) !important; }
@media (max-width: 1023px) {
  .sp { --u: 1px; }
  .sp-h1 { font-size: 30px; margin: 4px 0 0; } .sp-tabs { margin-top: 10px; } .sp-tabs .tg-tabs { height: 54px; }
  .sp-card { height: auto; margin-top: 12px; border-radius: 26px; padding: 14px 12px; } .sp-card h2 { font-size: 24px; margin: 0; }
  .sp-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; } .sp-pair { height: 70px; } .sp-room { height: 300px; border-radius: 22px; } .sp-name { height: 40px; font-size: 18px; left: 12px; top: 12px; } .sp-name svg { width: 28px; height: 28px; }
  .sp-log-h b { font-size: 18px; } .sp-log-h button { font-size: 13px; } .sp-item { gap: 10px; padding: 10px; } .sp-item > span:first-child { width: 42px !important; height: 42px !important; } .sp-item svg[viewBox="0 0 100 100"] { width: 42px; height: 42px; }
  .sp-item b { font-size: 14px; } .sp-badge { width: 54px; height: 30px; } .sp-bi { width: 24px; height: 20px; } .sp-item time { font-size: 11px; } .sp-log-list { max-height: 200px; }
  .sp-joy { height: 100px; } .sp-gem { width: 80px; height: 90px; } .sp-joy b { font-size: 20px; } .sp-bar > div { height: 12px; } .sp-bar span { font-size: 13px; }
  .sp-acts { grid-template-columns: 1fr; gap: 8px; margin: 12px 0 0; } .sp-acts button { height: 50px; font-size: 17px; gap: 10px; } .sp-acts button svg { width: 24px; height: 24px; } .sp-bowl { width: 32px !important; }
}
`
