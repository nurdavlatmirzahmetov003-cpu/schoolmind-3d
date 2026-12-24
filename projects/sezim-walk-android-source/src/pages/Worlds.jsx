// Роботтар әлемі (4-кезең): Білгір, Сезім, Сергек — әрқайсысы өз 3D әлемінде күтіп алады.
// #/worlds немесе #/worlds/study | psy | sport. Кіру беті (5-кезең) осы әлемдерді қолданады.
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, MessageCircle, Sparkles, Heart, Gamepad2, Wind, Users, Volume2, ChevronLeft, ChevronRight } from 'lucide-react'
import { Slot } from '../three/library/Stage'
import { WORLDS, WORLD_CAM } from '../three/worlds/RobotWorlds'
import { ROBOTS, ROBOT_ORDER, randomPhrase } from '../data/robots'
import { speak, stopSpeaking, onSpeaking } from '../lib/voice'
import { uiSound, haptic } from '../lib/fx'

const ICONS = { book: BookOpen, chat: MessageCircle, spark: Sparkles, heart: Heart, game: Gamepad2, wind: Wind, users: Users }

export default function Worlds({ sub }) {
  const [id, setId] = useState(ROBOTS[sub] ? sub : 'study')
  const [line, setLine] = useState(ROBOTS[id].hello)
  const [talking, setTalking] = useState(false)
  const [greetKey, setGreetKey] = useState(0)
  const r = ROBOTS[id], World = WORLDS[id]
  useEffect(() => onSpeaking(setTalking), [])
  useEffect(() => () => stopSpeaking(), [])
  useEffect(() => { if (ROBOTS[sub] && sub !== id) setId(sub) }, [sub]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (next) => {
    if (next === id) return
    uiSound('pop'); haptic(8); stopSpeaking()
    setId(next); setLine(ROBOTS[next].hello); setGreetKey(k => k + 1)
    history.replaceState(null, '', '#/worlds/' + next)
  }
  const step = (d) => go(ROBOT_ORDER[(ROBOT_ORDER.indexOf(id) + d + ROBOT_ORDER.length) % ROBOT_ORDER.length])
  const say = (text = randomPhrase(id)) => { uiSound('tap'); setLine(text); speak(text, { voice: r.voice }) }

  return (
    <div className="wd" style={{ '--a': r.colors.accent, '--ink': r.colors.ink, '--bg1': r.colors.bg[0], '--bg2': r.colors.bg[1], '--glow': r.colors.glow }}>
      <style>{CSS}</style>
      <header className="wd-head">
        <div>
          <h1 className="wd-title">Роботтар әлемі</h1>
          <p className="wd-sub">Үш көмекші — үш әлем: білім, эмоция және салауатты өмір.</p>
        </div>
        <nav className="wd-tabs" aria-label="Әлемді таңда">
          {ROBOT_ORDER.map(k => (
            <button key={k} type="button" className={'wd-tab' + (k === id ? ' on' : '')} style={{ '--c': ROBOTS[k].colors.accent }} onClick={() => go(k)} aria-pressed={k === id}>
              <span className="wd-tab-e" aria-hidden>{ROBOTS[k].emoji}</span>
              <span><b>{ROBOTS[k].name}</b><small>{ROBOTS[k].world}</small></span>
            </button>
          ))}
        </nav>
      </header>

      <section className="wd-stage">
        <div className="wd-left">
        <div className="wd-scene">
          <Slot key={id + greetKey} className="wd-canvas" camera={{ position: WORLD_CAM.position, fov: WORLD_CAM.fov }} target={WORLD_CAM.target}
            label={`${r.name} — ${r.world}: ${r.worldAbout}`} onClick={() => say()}>
            <World greet talking={talking} />
          </Slot>
          <button type="button" className="wd-arrow l" onClick={() => step(-1)} aria-label="Алдыңғы әлем"><ChevronLeft /></button>
          <button type="button" className="wd-arrow r" onClick={() => step(1)} aria-label="Келесі әлем"><ChevronRight /></button>
        </div>
          <AnimatePresence mode="wait">
            <motion.div key={line} className="wd-bubble" initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>
              <b>{r.name}:</b> {line}
            </motion.div>
          </AnimatePresence>
        </div>

        <aside className="wd-panel">
          <motion.div key={id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
            <span className="wd-role">{r.emoji} {r.role}</span>
            <h2 className="wd-name">{r.name}</h2>
            <p className="wd-world"><b>{r.world}.</b> {r.worldAbout}</p>
            <p className="wd-char">{r.character}</p>
            <button type="button" className="wd-say" onClick={() => say()}><Volume2 size={18} />Тағы бір сөз айтшы</button>
            <div className="wd-acts">
              {r.actions.map(a => { const I = ICONS[a.ic] || Sparkles; return (
                <a key={a.href} href={a.href} className="wd-act" onClick={() => { uiSound('tap'); stopSpeaking() }}>
                  <span className="wd-act-i"><I size={20} /></span><span><b>{a.t}</b><small>{a.d}</small></span><ChevronRight size={18} className="wd-act-go" />
                </a>
              ) })}
            </div>
          </motion.div>
        </aside>
      </section>
    </div>
  )
}

const CSS = `
.wd { font-family: var(--ff-text); color: #12242E; }
.wd-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; }
.wd-title { font-family: 'Onest', sans-serif; font-weight: 800; font-size: clamp(28px, 3.2vw, 46px); letter-spacing: -0.03em; line-height: 1.1; }
.wd-sub { margin-top: 6px; font-size: clamp(14px, 1.2vw, 17px); color: #3B5566; }
.wd-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
.wd-tab { display: flex; align-items: center; gap: 10px; padding: 8px 16px 8px 10px; border-radius: 18px; background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 10px 24px -18px rgba(40,90,140,.6); text-align: left; transition: transform .2s, box-shadow .2s, background .2s; }
.wd-tab:hover { transform: translateY(-2px); }
.wd-tab.on { background: #fff; border-color: var(--c); box-shadow: 0 14px 30px -18px var(--c); }
.wd-tab-e { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 12px; font-size: 20px; background: color-mix(in srgb, var(--c) 16%, white); }
.wd-tab b { display: block; font-size: 15px; } .wd-tab small { display: block; font-size: 12px; color: #5A7282; }
.wd-stage { display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr); gap: 18px; margin-top: 18px; }
.wd-scene { position: relative; border-radius: 30px; overflow: hidden; min-height: 520px; background: radial-gradient(120% 90% at 50% 30%, var(--bg1), var(--bg2)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 30px 60px -36px rgba(40,90,140,.55), inset 0 1px 0 #fff; transition: background .6s; }
.wd-canvas { position: absolute; inset: 0; cursor: pointer; }
.wd-left { min-width: 0; }
.wd-bubble { position: relative; margin-top: 12px; padding: 14px 20px; border-radius: 20px; background: rgba(255,255,255,.9); border: 1.5px solid #fff; font-size: 15.5px; line-height: 1.45; box-shadow: 0 12px 30px -18px rgba(30,60,90,.5); pointer-events: none; }
.wd-bubble b { color: var(--ink); }
.wd-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.8); color: var(--ink); box-shadow: 0 8px 20px -12px rgba(30,60,90,.6); }
.wd-arrow.l { left: 12px; } .wd-arrow.r { right: 12px; }
.wd-panel { border-radius: 30px; padding: 26px; background: rgba(255,255,255,.82); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 24px 50px -34px rgba(40,90,140,.5); }
.wd-role { display: inline-block; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; color: var(--ink); background: color-mix(in srgb, var(--a) 14%, white); }
.wd-name { font-family: 'Onest', sans-serif; font-weight: 800; font-size: 38px; letter-spacing: -0.03em; margin: 10px 0 6px; color: var(--ink); }
.wd-world { font-size: 15px; color: #2D4656; line-height: 1.5; }
.wd-char { margin-top: 10px; font-size: 14.5px; color: #4A6372; line-height: 1.55; }
.wd-say { margin-top: 16px; display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; border-radius: 999px; color: #fff; font-weight: 600; background: var(--a); box-shadow: 0 12px 24px -14px var(--a); }
.wd-acts { margin-top: 18px; display: grid; gap: 10px; }
.wd-act { display: grid; grid-template-columns: 44px 1fr 20px; align-items: center; gap: 12px; padding: 12px; border-radius: 18px; background: #fff; border: 1px solid #E5EEF5; transition: transform .2s, border-color .2s; }
.wd-act:hover { transform: translateX(3px); border-color: var(--a); }
.wd-act-i { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; color: var(--ink); background: color-mix(in srgb, var(--a) 14%, white); }
.wd-act b { display: block; font-size: 15px; } .wd-act small { display: block; font-size: 12.5px; color: #5A7282; }
.wd-act-go { color: #9AB0BF; }
@media (max-width: 1023px) {
  .wd-stage { grid-template-columns: 1fr; }
  .wd-scene { min-height: 430px; }
}
@media (max-width: 560px) {
  .wd-tabs { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); }
  .wd-tab { flex-direction: column; gap: 4px; padding: 8px 4px; text-align: center; }
  .wd-tab small { display: none; }
  .wd-scene { min-height: 380px; border-radius: 24px; }
  .wd-bubble { font-size: 14px; padding: 12px 16px; }
  .wd-panel { padding: 20px; border-radius: 24px; } .wd-name { font-size: 30px; }
}
@media (prefers-reduced-motion: reduce) { .wd-tab, .wd-act { transition: none; } }
`
