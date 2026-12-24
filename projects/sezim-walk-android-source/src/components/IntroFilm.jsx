// Кіру фильмі (5-кезең): Ayala роботының логотипі жарқылмен ашылады → камера үш әлемге ұшады
// (Білгір, Сезім, Сергек сәлемдеседі) → «Қай әлемнен бастаймыз?» таңдауы.
// Бірінші рет — толық (~10 с), кейінгі сессияларда — 1 секундтық логотип, бір сессияда — көрсетілмейді.
// «Өткізу» батырмасы бірінші секундтан бар. prefers-reduced-motion → анимациясыз таңдау экраны.
// Өз WebGL канвасы бар: фильм ойнап тұрғанда қолданбаның қалған бөлігі салынбайды (әлсіз телефонға жеңіл).
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Volume2, VolumeX, ChevronRight, SkipForward } from 'lucide-react'
import { StudioLights } from '../three/library/Stage'
import { CamFly, entryProfile } from '../three/library/EntryFx'
import { hasWebGL } from '../three/kit'
import { WORLDS, WORLD_CAM } from '../three/worlds/RobotWorlds'
import { ROBOTS, ROBOT_ORDER } from '../data/robots'
import { speak, stopSpeaking } from '../lib/voice'
import { uiSound } from '../lib/fx'

import { SEEN, SESSION, store } from './introMode'
export { introMode } from './introMode'

const LOGO_MS = { full: 2600, short: 1100 }
const WORLD_MS = 2700
const GREET = {
  study: 'Сәлем! Мен Білгірмін — білімге жол бастаймын.',
  psy: 'Сәлем! Мен Сезіммін — сезіміңді тыңдаймын.',
  sport: 'Сәлем! Мен Сергекпін — бірге сергек боламыз!',
}

export default function IntroFilm({ mode, onDone, onPick }) {
  const prof = useRef(entryProfile()).current
  const gl3d = hasWebGL()
  // кезеңдер: logo → study → psy → sport → choose
  const [phase, setPhase] = useState(mode === 'choose' ? 'choose' : 'logo')
  const [sound, setSound] = useState(false)
  const soundRef = useRef(false)
  const timers = useRef([])

  useEffect(() => {
    const at = (ms, fn) => timers.current.push(setTimeout(fn, ms))
    if (mode === 'short') { at(LOGO_MS.short, () => finish()); return clear }
    if (mode !== 'full') return clear
    const worlds = gl3d ? ROBOT_ORDER : []
    at(LOGO_MS.full, () => setPhase(worlds[0] || 'choose'))
    worlds.forEach((id, i) => at(LOGO_MS.full + (i + 1) * WORLD_MS, () => setPhase(worlds[i + 1] || 'choose')))
    return clear
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Дыбыс қосулы болса — әр робот өз әлемінде сәлемдеседі
  useEffect(() => { if (soundRef.current && ROBOTS[phase]) speak(GREET[phase], { voice: ROBOTS[phase].voice }) }, [phase])

  function clear() { timers.current.forEach(clearTimeout); timers.current = [] }
  function finish(pick) {
    clear(); stopSpeaking(); store(SEEN, '1'); store(SESSION, '1', sessionStorage)
    if (pick) onPick?.(pick); onDone()
  }
  const skip = () => { uiSound('tap'); clear(); stopSpeaking(); setPhase('choose') }
  const toggleSound = () => {
    const v = !sound; setSound(v); soundRef.current = v
    if (v && ROBOTS[phase]) speak(GREET[phase], { voice: ROBOTS[phase].voice }); if (!v) stopSpeaking()
  }

  const world = ROBOTS[phase] ? phase : null
  const W = world && WORLDS[world]
  const accent = world ? ROBOTS[world].colors : null

  return (
    <div className="if" role="dialog" aria-label="Ayala AI кіру фильмі">
      <style>{CSS}</style>
      {/* Фон: логотип кезеңінде — терең көк, әлемдерде — роботтың түсі */}
      <motion.div className="if-bg" initial={{ background: mode === 'choose' ? 'radial-gradient(120% 90% at 50% 20%, #EEF7FF, #DCEFFF)' : 'radial-gradient(120% 100% at 50% 40%, #2C8BEA, #0E3F86)' }} animate={{ background: world ? `radial-gradient(120% 90% at 50% 35%, ${accent.bg[0]}, ${accent.bg[1]})` : phase === 'choose' ? 'radial-gradient(120% 90% at 50% 20%, #EEF7FF, #DCEFFF)' : 'radial-gradient(120% 100% at 50% 40%, #2C8BEA, #0E3F86)' }} transition={{ duration: 0.8 }} />

      {/* 3D әлемдер — фильмнің өз канвасы (логотип кезеңінде шейдерлер алдын ала дайындалады) */}
      {gl3d && mode === 'full' && phase !== 'choose' && (
        <div className={'if-3d' + (world ? ' on' : '')}>
          <Canvas dpr={prof.low ? 1 : [1, 1.75]} gl={{ antialias: !prof.low, alpha: true, powerPreference: 'high-performance' }}
            camera={{ position: WORLD_CAM.position, fov: WORLD_CAM.fov, near: 0.1, far: 60 }}
            onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.outputColorSpace = THREE.SRGBColorSpace }}>
            <StudioLights />
            {(W || WORLDS.study) && (() => { const Cur = W || WORLDS.study; const id = world || 'study'; return (
              <group key={id}>
                <CamFly from={[WORLD_CAM.position[0] + 2.4, WORLD_CAM.position[1] + 2.6, WORLD_CAM.position[2] + 7]} to={WORLD_CAM.position} target={WORLD_CAM.target} dur={1.5} swing={0.9} />
                <Cur greet codeSnow={prof.low ? 6 : 14} />
              </group>
            ) })()}
          </Canvas>
        </div>
      )}

      {/* Әлемдер арасындағы ақ жарқыл-ауысу */}
      <AnimatePresence>
        {world && <motion.div key={'flash' + world} className="if-flash" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }} />}
      </AnimatePresence>

      {/* 1) Логотип */}
      <AnimatePresence>
        {phase === 'logo' && (
          <motion.div key="logo" className="if-logo" exit={{ opacity: 0, scale: 1.08, filter: 'blur(6px)' }} transition={{ duration: 0.45 }}>
            <motion.div className="if-ring" initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 3.2, opacity: 0 }} transition={{ duration: 1.6, ease: 'easeOut', delay: 0.15 }} />
            <motion.div className="if-ring b" initial={{ scale: 0.2, opacity: 0.7 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 1.6, ease: 'easeOut', delay: 0.45 }} />
            <motion.img src="/logo-mark.png" alt="" className="if-mark" initial={{ scale: 0.3, opacity: 0, rotate: -12, y: 20 }} animate={{ scale: 1, opacity: 1, rotate: 0, y: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 13, delay: 0.1 }} />
            <motion.h1 className="if-name" initial={{ opacity: 0, y: 18, letterSpacing: '0.3em' }} animate={{ opacity: 1, y: 0, letterSpacing: '-0.02em' }} transition={{ delay: mode === 'short' ? 0.2 : 0.55, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>Ayala AI</motion.h1>
            {mode === 'full' && <motion.p className="if-slogan" initial={{ opacity: 0 }} animate={{ opacity: 0.92 }} transition={{ delay: 1.1, duration: 0.6 }}>Сезімге қамқор, білімге серік</motion.p>}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2) Әлем жазуы */}
      <AnimatePresence mode="wait">
        {world && (
          <motion.div key={'cap' + world} className="if-cap" style={{ '--a': accent.accent, '--ink': accent.ink }}
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.45, delay: 0.25 }}>
            <span className="if-cap-w">{ROBOTS[world].emoji} {ROBOTS[world].world}</span>
            <b>{ROBOTS[world].name}</b>
            <p>{GREET[world]}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3) Таңдау */}
      <AnimatePresence>
        {phase === 'choose' && (
          <motion.div key="choose" className="if-choose" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
            <motion.img src="/logo-mark.png" alt="" className="if-ch-logo" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 16 }} />
            <motion.h2 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>Қай әлемнен бастаймыз?</motion.h2>
            <p className="if-ch-sub">Үш көмекші сені өз әлемінде күтіп тұр. Кейін кез келген уақытта ауыса аласың.</p>
            <div className="if-portals">
              {ROBOT_ORDER.map((id, i) => { const r = ROBOTS[id]; return (
                <motion.button key={id} type="button" className="if-portal" style={{ '--a': r.colors.accent, '--ink': r.colors.ink, '--b1': r.colors.bg[0], '--b2': r.colors.bg[1] }}
                  initial={{ opacity: 0, y: 40, rotateX: 18 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 140, damping: 16 }}
                  whileHover={{ y: -8 }} whileTap={{ scale: 0.97 }} onClick={() => { uiSound('pop'); finish(id) }}>
                  <span className="if-p-img"><img src={`/robots/${id}.webp`} alt="" loading="eager" /></span>
                  <span className="if-p-txt"><b>{r.name}</b><small>{r.world}</small><em>{r.role}</em></span>
                  <ChevronRight className="if-p-go" />
                </motion.button>
              ) })}
            </div>
            <motion.button type="button" className="if-start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} onClick={() => { uiSound('tap'); finish() }}>
              Бастау <ChevronRight size={20} />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Басқару: дыбыс + өткізу */}
      {phase !== 'choose' && mode === 'full' && (
        <div className="if-ctrl">
          <button type="button" onClick={toggleSound} aria-label={sound ? 'Дыбысты өшіру' : 'Дыбысты қосу'} aria-pressed={sound}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}<span>{sound ? 'Дыбыс қосулы' : 'Дыбысты қосу'}</span></button>
          <button type="button" onClick={skip}><SkipForward size={18} /><span>Өткізу</span></button>
        </div>
      )}
      {mode === 'full' && phase !== 'choose' && (
        <div className="if-dots" aria-hidden>{['logo', ...ROBOT_ORDER].map(k => <i key={k} className={k === phase ? 'on' : ''} />)}</div>
      )}
    </div>
  )
}

const CSS = `
.if { position: fixed; inset: 0; z-index: 1000; overflow: hidden; font-family: var(--ff-text); color: #12242E; }
.if-bg { position: absolute; inset: 0; }
.if-3d { position: absolute; inset: 0; opacity: 0; transition: opacity .5s; }
.if-3d.on { opacity: 1; }
.if-flash { position: absolute; inset: 0; background: #fff; pointer-events: none; }
.if-logo { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; }
.if-ring { position: absolute; width: 180px; height: 180px; border-radius: 50%; border: 3px solid rgba(255,255,255,.7); box-shadow: 0 0 40px rgba(140,230,255,.6); }
.if-ring.b { border-color: rgba(160,240,255,.6); }
.if-mark { width: clamp(120px, 22vmin, 190px); height: auto; border-radius: 24%; filter: drop-shadow(0 18px 40px rgba(0,20,60,.45)) drop-shadow(0 0 30px rgba(140,230,255,.55)); }
.if-name { margin-top: 22px; font-family: 'Onest', sans-serif; font-weight: 900; font-size: clamp(40px, 8vmin, 72px); text-shadow: 0 6px 30px rgba(0,30,80,.4); }
.if-slogan { margin-top: 6px; font-size: clamp(16px, 2.4vmin, 21px); font-weight: 600; }
.if-cap { position: absolute; left: 16px; right: 16px; bottom: max(env(safe-area-inset-bottom), 28px); margin: 0 auto; max-width: 560px; padding: 16px 22px; border-radius: 22px; background: rgba(255,255,255,.88); backdrop-filter: blur(10px); box-shadow: 0 20px 50px -24px rgba(20,50,90,.5); text-align: center; }
.if-cap-w { display: inline-block; font-size: 13px; font-weight: 700; color: var(--ink); background: color-mix(in srgb, var(--a) 16%, white); padding: 5px 12px; border-radius: 999px; }
.if-cap b { display: block; margin-top: 6px; font-family: 'Onest', sans-serif; font-size: 30px; font-weight: 800; color: var(--ink); letter-spacing: -0.02em; }
.if-cap p { margin-top: 2px; font-size: 16px; color: #2D4656; }
.if-ctrl { position: absolute; top: max(env(safe-area-inset-top), 16px); right: 16px; display: flex; gap: 8px; }
.if-ctrl button { display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px; border-radius: 999px; background: rgba(255,255,255,.85); color: #18405E; font-weight: 600; font-size: 14px; box-shadow: 0 8px 20px -12px rgba(0,30,70,.5); backdrop-filter: blur(6px); }
.if-dots { position: absolute; top: max(env(safe-area-inset-top), 16px); left: 16px; display: flex; gap: 6px; padding: 14px 4px; }
.if-dots i { width: 22px; height: 4px; border-radius: 4px; background: rgba(255,255,255,.45); transition: background .3s, width .3s; }
.if-dots i.on { width: 34px; background: #fff; box-shadow: 0 0 8px rgba(255,255,255,.8); }
.if-choose { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; align-items: center; padding: max(env(safe-area-inset-top), 28px) 16px max(env(safe-area-inset-bottom), 28px); }
.if-ch-logo { width: 72px; height: 72px; border-radius: 22%; margin-top: 2vh; filter: drop-shadow(0 12px 24px rgba(40,120,200,.35)); }
.if-choose h2 { margin-top: 14px; font-family: 'Onest', sans-serif; font-weight: 800; font-size: clamp(28px, 4.4vw, 46px); letter-spacing: -0.03em; text-align: center; }
.if-ch-sub { margin-top: 6px; font-size: clamp(14px, 1.6vw, 17px); color: #3B5566; text-align: center; max-width: 520px; }
.if-portals { margin-top: 26px; width: min(1080px, 100%); display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; perspective: 900px; }
.if-portal { position: relative; display: flex; flex-direction: column; align-items: center; padding: 18px 16px 20px; border-radius: 30px; background: radial-gradient(120% 90% at 50% 25%, var(--b1), var(--b2)); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 26px 50px -30px var(--a), inset 0 1px 0 #fff; text-align: center; }
.if-portal::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 2px transparent; transition: box-shadow .25s; }
.if-portal:hover::after, .if-portal:focus-visible::after { box-shadow: inset 0 0 0 3px var(--a); }
.if-p-img { display: block; height: clamp(170px, 30vh, 280px); }
.if-p-img img { height: 100%; width: auto; filter: drop-shadow(0 16px 24px rgba(30,60,100,.25)); }
.if-p-txt b { display: block; margin-top: 10px; font-family: 'Onest', sans-serif; font-size: 28px; font-weight: 800; color: var(--ink); letter-spacing: -0.02em; }
.if-p-txt small { display: block; font-size: 14px; font-weight: 600; color: #2D4656; }
.if-p-txt em { display: inline-block; margin-top: 8px; font-style: normal; font-size: 12.5px; font-weight: 700; color: var(--ink); background: rgba(255,255,255,.8); padding: 4px 10px; border-radius: 999px; }
.if-p-go { position: absolute; top: 18px; right: 18px; width: 34px; height: 34px; padding: 7px; border-radius: 50%; background: rgba(255,255,255,.85); color: var(--ink); }
.if-start { margin-top: 26px; display: inline-flex; align-items: center; gap: 8px; height: 54px; padding: 0 34px; border-radius: 999px; color: #fff; font-size: 18px; font-weight: 700; background: linear-gradient(180deg, #5CC3FF, #2F95E6); box-shadow: 0 18px 34px -16px rgba(47,149,230,.85); }
@media (max-width: 760px) {
  .if-portals { grid-template-columns: 1fr; gap: 12px; }
  .if-portal { flex-direction: row; text-align: left; padding: 10px 14px; border-radius: 24px; gap: 12px; }
  .if-p-img { height: 120px; flex: 0 0 auto; }
  .if-p-txt b { margin-top: 0; font-size: 24px; }
  .if-p-go { position: static; margin-left: auto; flex: 0 0 auto; }
  .if-cap b { font-size: 24px; } .if-cap p { font-size: 15px; }
  .if-ctrl span { display: none; } .if-ctrl button { width: 40px; padding: 0; justify-content: center; }
}
`
