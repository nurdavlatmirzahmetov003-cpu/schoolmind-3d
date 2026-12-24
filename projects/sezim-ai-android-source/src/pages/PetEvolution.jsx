// 19-блок: My Pet — Даму кезеңдері (макет 03-my-pet-03-evolution)
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, RefreshCw } from 'lucide-react'
import { useApp } from '../lib/store'
import { LEVELS, levelFromXp, stageFromLevel, xpForLevel } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot } from '../three/library/Stage'

const EvolutionScene = lazy(() => import('../three/library/Evolution3D'))
const SAY = [
  'Мен енді ғана пайда болдым! Сенімен бірге өсемін.',
  'Қолдарым шықты — енді саған қол бұлғай аламын!',
  'Аяқтарым бар, сезімдерді жақсырақ түсінемін.',
  'Батыр сауыты — сенің табандылығыңның белгісі!',
  'Қанат пен гало — сен нағыз эмоция шеберісің!',
]
const NAMES = ['Baby', 'Mini', 'Teen', 'Hero', 'Legend']

export default function PetEvolution() {
  const { s, toast } = useApp()
  const lvl = levelFromXp(s.xp)
  const cur = stageFromLevel(lvl).stage
  const [playKey, setPlayKey] = useState(0)
  const scroller = useRef(null)
  // Телефонда — ағымдағы кезеңді ортаға айналдыру
  useEffect(() => { const el = scroller.current; if (el && el.scrollWidth > el.clientWidth + 4) el.scrollLeft = [122, 352, 597, 855, 1117][cur] / 1274 * el.scrollWidth - el.clientWidth / 2 }, [cur])

  const pick = (i) => {
    haptic(8)
    const need = LEVELS[i].min
    if (lvl < need) { chime('tap'); toast(`${NAMES[i]} — Lv ${need}-да ашылады. Тағы ${xpForLevel(need) - s.xp} XP жина!`, '🔒'); return }
    uiSound('pop'); speak(SAY[i])
  }
  const replay = () => { uiSound('tap'); chime('win'); setPlayKey(k => k + 1); speak('Қарашы, мен қалай өстім!') }

  return (
    <div className="ev">
      <style>{CSS}</style>
      <motion.a href="#/pet" className="ev-back" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} onClick={() => uiSound('tap')}>
        <span className="ev-back-ic"><ChevronLeft strokeWidth={2.2} /></span>Питомецім
      </motion.a>
      <motion.h1 className="ev-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>Даму кезеңдері</motion.h1>

      <div className="ev-wrap">
      <div className="ev-scroll" ref={scroller}>
        <motion.section className="ev-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <span className="ev-cloud" style={{ left: '-3%', top: '9%', width: '26%', height: '18%' }} />
          <span className="ev-cloud" style={{ right: '-2%', top: '3%', width: '30%', height: '20%' }} />
          <span className="ev-cloud" style={{ left: '-4%', bottom: '-4%', width: '30%', height: '22%' }} />
          <span className="ev-cloud" style={{ right: '-5%', bottom: '2%', width: '28%', height: '24%' }} />
          <Slot className="ev-stage" camera={{ position: [0, 1.65, 16], fov: 24.4 }} target={[0, -0.12, 0]} label={`Питомецтің бес даму кезеңі. Қазір: ${NAMES[cur]}, Lv ${lvl}`}>
            <Suspense fallback={null}><EvolutionScene current={cur} level={lvl} playKey={playKey} onPick={pick} /></Suspense>
          </Slot>
        </motion.section>
      </div>
        <motion.button className="ev-replay" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={replay}>
          <RefreshCw strokeWidth={2.2} />Қайта көру
        </motion.button>
      </div>
    </div>
  )
}

const CSS = `
.ev { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ev-back { display: inline-flex; align-items: center; gap: calc(22 * var(--u)); font-size: calc(28 * var(--u)); font-weight: 500; color: #172933; margin: calc(-20 * var(--u)) 0 0 calc(14 * var(--u)); }
.ev-back-ic { width: calc(50 * var(--u)); height: calc(44 * var(--u)); border-radius: calc(14 * var(--u)); display: grid; place-items: center; background: linear-gradient(180deg, #E8F6FF, #DAF2FF); color: #245670; }
.ev-back-ic svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.ev-title { font-family: var(--ff-display); font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: calc(14 * var(--u)) 0 0 calc(14 * var(--u)); line-height: 1.1; }
.ev-wrap { position: relative; margin-top: calc(22 * var(--u)); }
.ev-card { position: relative; width: calc(1274 * var(--u)); height: calc(718 * var(--u)); margin-left: calc(-7 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden;
  background: linear-gradient(180deg, #D8E4FF 0%, #E0F4FF 45%, #E6F5FF 100%); border: 1.5px solid rgba(255,255,255,.95);
  box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-36 * var(--u)) rgba(60, 146, 190,.45), inset 0 1px 0 #fff; }
.ev-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.9), rgba(255,255,255,0)); pointer-events: none; }
.ev-stage { position: absolute; inset: 0; }
.ev-replay { position: absolute; left: calc(405 * var(--u)); bottom: calc(40 * var(--u)); width: calc(380 * var(--u)); height: calc(74 * var(--u)); border-radius: 999px; z-index: 31;
  display: inline-flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); color: #fff; font-size: calc(32 * var(--u)); font-weight: 500;
  background: linear-gradient(180deg, #62C3FF, #2F9DE0); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7), inset 0 1px 0 rgba(255,255,255,.35); }
.ev-replay svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); }
@media (max-width: 1023px) {
  .ev { --u: 0.62px; }
  .ev-back { font-size: 17px; margin: 4px 0 0; gap: 10px; } .ev-back-ic { width: 36px; height: 32px; border-radius: 10px; } .ev-back-ic svg { width: 18px; height: 18px; }
  .ev-title { font-size: 30px; margin: 10px 0 0; }
  .ev-wrap { margin-top: 14px; }
  .ev-scroll { overflow-x: auto; overscroll-behavior-x: contain; margin: 0 -16px; width: calc(100% + 32px); max-width: 100vw; box-sizing: border-box; padding: 0 16px 6px; scrollbar-width: none; }
  .ev-scroll::-webkit-scrollbar { display: none; }
  .ev-card { margin-left: 0; }
  .ev-replay { position: relative; left: auto; bottom: auto; display: flex; margin: 12px auto 0; width: 240px; height: 50px; font-size: 17px; gap: 10px; } .ev-replay svg { width: 22px; height: 22px; }
}
`
