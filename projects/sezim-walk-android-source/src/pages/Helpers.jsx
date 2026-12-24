// 20-блок: Көмекшіңді таңда (макет 03-my-pet-04-helpers)
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Settings as Gear2, Volume2, ChevronRight, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { HELPERS } from '../data/catalog'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import { HelperBot, Gear } from '../three/library/Helpers3D'
import Robot from '../three/library/Robot'

const HELLO = {
  robo: 'Сәлем! Мен Orbit — ақылды әрі көңілді роботпын. Бірге сезімдерді зерттейік!',
  cat: 'Мияу! Мен Milo. Мен сені жұмсақ тыңдаймын — не айтсаң да.',
  owl: 'Ху-ху! Мен Atlas, дана үкімін. Қиын сәтте ақыл-кеңес беремін.',
  fox: 'Сәлем, досым! Мен Ember — батыл түлкімін. Ойнап, үйренейік!',
  unicorn: 'Сәлем! Мен Nova. Армандауға және өзіңе сенуге көмектесемін!',
}

export default function Helpers() {
  const { s, set, toast } = useApp()
  const chosen = s.profile.helper || 'robo'
  const [focus, setFocus] = useState(chosen)
  const [jump, setJump] = useState({})

  const hello = (h) => { uiSound('pop'); haptic(8); setJump(j => ({ ...j, [h.id]: (j[h.id] || 0) + 1 })); speak(HELLO[h.id], { voice: h.voice }) }
  const choose = (h) => {
    set(x => ({ ...x, profile: { ...x.profile, helper: h.id } }))
    chime('win'); pop(0.5, 0.6); setJump(j => ({ ...j, [h.id]: (j[h.id] || 0) + 1 }))
    speak(`Керемет! Енді мен — ${h.name}, сенің көмекшіңмін.`, { voice: h.voice })
    toast(`${h.name} — сенің көмекшің`, '💜', 'success')
  }

  return (
    <div className="hp">
      <style>{CSS}</style>
      <motion.h1 className="hp-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>Көмекшіңді таңда</motion.h1>

      <motion.section className="hp-banner" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <span className="hp-cloud" style={{ left: '36%', bottom: '-18%', width: '30%', height: '50%' }} />
        <span className="hp-cloud" style={{ right: '-6%', bottom: '-10%', width: '26%', height: '46%' }} />
        <a href="#/settings" className="hp-gear" onClick={() => uiSound('tap')} aria-label="Баптауға қайту"><Gear2 strokeWidth={1.8} /></a>
        <b className="hp-crumb">Баптау</b><i className="hp-div" />
        <a href="#/chat" className="hp-pill" onClick={() => uiSound('tap')}>AI Assistants</a>
      </motion.section>
      <Slot className="hp-hero" camera={{ position: [0, 0, 10], fov: 30 }} target={[0, 0, 0]} label="Orbit бас бармағын көрсетіп тұр">
        <group position={[-2.06, -3.81, 0]} scale={2.3}><Robot pose="thumbs" face="happy" shadow={false} /></group>
        <Gear position={[2.97, -1.04, -0.5]} rotation={[0.35, -0.45, 0]} scale={1.32} />
      </Slot>

      <div className="hp-grid">
        {HELPERS.map((h, i) => {
          const on = focus === h.id, mine = chosen === h.id
          return (
            <motion.article key={h.id} className={`hp-card ${on ? 'is-on' : ''}`} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.05 }}
              onClick={() => { if (!on) { setFocus(h.id); hello(h) } }} role="button" tabIndex={0} aria-pressed={on}
              onKeyDown={(e) => { if (e.key === 'Enter') { setFocus(h.id); hello(h) } }}>
              <button className="hp-say" onClick={(e) => { e.stopPropagation(); hello(h) }} aria-label={`${h.name} дауысын тыңдау`}><Volume2 strokeWidth={2} /></button>
              {mine && <span className="hp-mine"><Check strokeWidth={3} /></span>}
              <Slot className="hp-bot" camera={{ position: [0, 1.15, 6.3], fov: 30 }} target={[0, 0.95, 0]} label={`${h.name} — ${h.kind}`}>
                <HelperBot id={h.id} face="happy" shadow={false} jumpKey={jump[h.id] || 0} pose={on ? 'sitWave' : 'sit'} onPoke={() => hello(h)} />
              </Slot>
              <h3>{h.name}</h3>
              <span className="hp-kind">{h.kind}</span>
              {on && (mine
                ? <span className="hp-done"><Check strokeWidth={2.6} />Таңдалды</span>
                : <motion.button initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} whileTap={{ scale: 0.97 }} className="hp-pick" onClick={(e) => { e.stopPropagation(); choose(h) }}>Таңдау<ChevronRight strokeWidth={2.4} /></motion.button>)}
            </motion.article>
          )
        })}
      </div>
    </div>
  )
}

const CSS = `
.hp { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; }
.hp-title { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(54 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: calc(4 * var(--u)) 0 0 calc(24 * var(--u)); line-height: 1.1; }
.hp-banner { position: relative; height: calc(204 * var(--u)); margin-top: calc(28 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden; display: flex; align-items: center; padding-left: calc(54 * var(--u));
  background: linear-gradient(100deg, rgba(255,255,255,.85) 0%, rgba(232, 249, 255,.75) 45%, rgba(205,222,255,.8) 100%); border: 1.5px solid rgba(255,255,255,.95);
  box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.4), inset 0 1px 0 #fff; }
.hp-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); pointer-events: none; }
.hp-gear { width: calc(76 * var(--u)); height: calc(76 * var(--u)); border-radius: calc(22 * var(--u)); display: grid; place-items: center; background: #fff; color: #3FA8E3; box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-12 * var(--u)) rgba(60, 146, 190,.45); }
.hp-gear svg { width: calc(44 * var(--u)); height: calc(44 * var(--u)); }
.hp-crumb { font-size: calc(28 * var(--u)); font-weight: 700; color: #12242E; margin-left: calc(20 * var(--u)); }
.hp-div { width: 2px; height: calc(42 * var(--u)); background: #C2DCEA; margin: 0 calc(24 * var(--u)); }
.hp-pill { height: calc(42 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-size: calc(26 * var(--u)); font-weight: 500; }
.hp-hero { position: absolute; left: calc(585 * var(--u)); top: calc(-32 * var(--u)); width: calc(670 * var(--u)); height: calc(325 * var(--u)); }
.hp-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: calc(16 * var(--u)); margin: calc(32 * var(--u)) calc(-6 * var(--u)) 0 calc(-6 * var(--u)); }
.hp-card { position: relative; height: calc(506 * var(--u)); border-radius: calc(30 * var(--u)); display: flex; flex-direction: column; align-items: center; cursor: pointer;
  background: linear-gradient(180deg, rgba(255,255,255,.88), rgba(243, 250, 255,.75)); border: 2px solid rgba(255,255,255,.95);
  box-shadow: 0 calc(20 * var(--u)) calc(44 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.45), inset 0 1px 0 #fff; transition: transform .25s, border-color .25s; }
.hp-card:hover { transform: translateY(-4px); }
.hp-card.is-on { border-color: #63BCF5; box-shadow: 0 0 0 1px #63BCF5, 0 calc(24 * var(--u)) calc(50 * var(--u)) calc(-28 * var(--u)) rgba(70, 169, 230,.55); }
.hp-say { position: absolute; right: calc(14 * var(--u)); top: calc(16 * var(--u)); z-index: 32; width: calc(54 * var(--u)); height: calc(54 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #fff; color: #3FA8E3; box-shadow: 0 calc(8 * var(--u)) calc(18 * var(--u)) calc(-8 * var(--u)) rgba(60, 146, 190,.5); }
.hp-say svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.hp-mine { position: absolute; left: calc(16 * var(--u)); top: calc(18 * var(--u)); z-index: 32; width: calc(34 * var(--u)); height: calc(34 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 0 0 3px #fff; }
.hp-mine svg { width: calc(18 * var(--u)); height: calc(18 * var(--u)); }
.hp-bot { width: 100%; height: calc(300 * var(--u)); margin-top: calc(18 * var(--u)); }
.hp-card h3 { font-family: 'Onest', sans-serif; font-size: calc(34 * var(--u)); font-weight: 800; color: #12242E; margin: calc(14 * var(--u)) 0 0; letter-spacing: -0.02em; }
.hp-kind { margin-top: calc(8 * var(--u)); height: calc(36 * var(--u)); padding: 0 calc(32 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #E1F4FF; color: #4B8CB0; font-size: calc(21 * var(--u)); }
.hp-pick, .hp-done { margin-top: auto; margin-bottom: calc(20 * var(--u)); width: calc(100% - 36 * var(--u)); height: calc(54 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; gap: calc(10 * var(--u)); font-size: calc(24 * var(--u)); font-weight: 500; }
.hp-pick { color: #fff; background: linear-gradient(180deg, #5CC3FF, #289BE0); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.75); }
.hp-done { color: #2F95CF; background: #E9F7FF; }
.hp-pick svg, .hp-done svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
@media (max-width: 1023px) {
  .hp { --u: 1px; }
  .hp-title { font-size: 28px; margin: 6px 0 0; }
  .hp-banner { height: 120px; margin-top: 14px; border-radius: 26px; padding-left: 16px; }
  .hp-gear { width: 48px; height: 48px; border-radius: 14px; } .hp-gear svg { width: 26px; height: 26px; }
  .hp-crumb { font-size: 17px; margin-left: 10px; } .hp-div { height: 26px; margin: 0 10px; } .hp-pill { height: 30px; font-size: 14px; padding: 0 10px; }
  .hp-hero { display: none; }
  .hp-banner { height: 84px; background: linear-gradient(100deg, rgba(255,255,255,.9), rgba(214,226,255,.85)); }
  .hp-grid { grid-template-columns: 1fr 1fr; gap: 10px; margin: 16px 0 0; }
  .hp-card { height: 300px; border-radius: 22px; } .hp-bot { height: 170px; margin-top: 8px; }
  .hp-card h3 { font-size: 20px; margin-top: 4px; } .hp-kind { height: 26px; font-size: 13px; padding: 0 14px; }
  .hp-say { width: 38px; height: 38px; right: 8px; top: 8px; } .hp-say svg { width: 18px; height: 18px; }
  .hp-mine { width: 24px; height: 24px; left: 10px; top: 10px; } .hp-mine svg { width: 13px; height: 13px; }
  .hp-pick, .hp-done { height: 40px; font-size: 15px; margin-bottom: 12px; width: calc(100% - 20px); }
}
`
