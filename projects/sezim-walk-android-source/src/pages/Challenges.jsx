// 5-блок: Күндік тапсырмалар (макет 00-home-01-challenges) — нақты әрекеттерден есептеледі, күндер бойынша тарих, сыйлық
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, CalendarDays, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { KK_MONTHS } from '../lib/date'
import { speak, onSpeaking } from '../lib/voice'
import { chime, pop, uiSound, haptic, fireworks } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Gamepad, Lotus, Gift, StarBadge, Coin, Clipboard, Marks, Float } from '../three/library/Props'

const dkey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` }
const BONUS = { xp: 50, coins: 30 }

// Бір күннің тапсырмалары (өткен күндер де нақты деректерден)
function tasksFor(s, day) {
  const k = dkey(day)
  const tx = s.tx.filter(t => dkey(t.date) === k)
  const mood = s.diary.some(d => dkey(d.date) === k)
  return [
    { id: 'mood', t: 'Көңіл күйіңді белгіле', xp: 10, done: mood, to: '/home', say: 'Басты беттегі кристалдардың бірін таңда.' },
    { id: 'empathy', t: 'Эмпатия квестін ойна', xp: 50, done: tx.some(t => /мпат/i.test(t.reason)), to: '/games/empathy', say: 'Эмпатия квесті басталады. Кейіпкердің сезімін тап!' },
    { id: 'breath', t: 'Тыныс алу жаттығуы', xp: 30, done: tx.some(t => /тыныс|5-4-3-2-1/i.test(t.reason)), to: '/calm', say: 'Тыныштық аймағына барамыз. Баяу дем алайық.' },
  ]
}

const ICON = {
  mood: <Float amp={0.05} rot={0.25}><EmotionGem emotion="joy" tint={['#7CCBFF', '#E2F4FF']} glow={false} /><Marks position={[0.42, 0.5, 0]} scale={0.6} color="#8FB7FF" /></Float>,
  empathy: <Float amp={0.05} rot={0.2}><Gamepad scale={0.72} rotation={[0.1, 0.25, -0.08]} /><Marks position={[0.25, 0.42, 0]} scale={0.55} color="#8CDAFF" /></Float>,
  breath: <Lotus position-y={-0.42} scale={1.2} />,
}

export default function Challenges() {
  const { s, set, reward, unlock, toast } = useApp()
  const [offset, setOffset] = useState(0)          // 0 = бүгін, -1 = кеше …
  const [talking, setTalking] = useState(false)
  const [jump, setJump] = useState(0)
  const day = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + offset); return d }, [offset])
  const today = offset === 0
  const tasks = tasksFor(s, day)
  const done = tasks.filter(t => t.done).length
  const earned = tasks.filter(t => t.done).reduce((a, t) => a + t.xp, 0)
  const claimedKey = dkey(day)
  const claimed = (s.challenges.claimed || []).includes(claimedKey)
  const prevDone = useRef(done)
  useEffect(() => onSpeaking(setTalking), [])
  useEffect(() => { if (today && done === 3) unlock('challenge_day') }, [today, done]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (done > prevDone.current) { setJump(j => j + 1); chime('ok') } prevDone.current = done }, [done])

  const go = (t) => { uiSound('pop'); haptic(10); speak(t.say); setTimeout(() => { location.hash = t.to }, 350) }
  const claim = () => {
    if (claimed || done < 3 || !today) return
    set(x => ({ ...x, challenges: { ...x.challenges, claimed: [...(x.challenges.claimed || []).slice(-30), claimedKey] } }))
    reward({ xp: BONUS.xp, coins: BONUS.coins, reason: 'Күн сыйлығы' })
    fireworks(); chime('win'); setJump(j => j + 1)
    speak('Керемет! Бүгінгі үш тапсырманы да орындадың. Сыйлығың — сенікі!')
  }
  const shift = (d) => { uiSound('tap'); setOffset(o => Math.min(0, Math.max(-29, o + d))) }
  const label = `${today ? 'Бүгін' : offset === -1 ? 'Кеше' : ''}${today || offset === -1 ? ', ' : ''}${day.getDate()} ${KK_MONTHS[day.getMonth()]}`
  const robotFace = done === 3 ? 'joy' : 'happy'
  const enter = (i) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 + i * 0.07, duration: 0.6, ease: [0.16, 1, 0.3, 1] } })

  return (
    <div className="ch">
      <style>{CSS}</style>
      <div className="ch-top">
        <motion.h1 className="ch-title" {...enter(0)}>Күндік тапсырмалар</motion.h1>
        <motion.div className="ch-date" {...enter(0)} role="group" aria-label="Күнді таңдау">
          <button onClick={() => shift(-1)} aria-label="Алдыңғы күн" disabled={offset <= -29}><ChevronLeft strokeWidth={2.4} /></button>
          <span className="ch-date-l"><CalendarDays strokeWidth={1.8} /><AnimatePresence mode="wait"><motion.span key={label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>{label}</motion.span></AnimatePresence></span>
          <button onClick={() => shift(1)} aria-label="Келесі күн" disabled={today}><ChevronRight strokeWidth={2.4} /></button>
        </motion.div>
      </div>

      {/* ===== Hero: прогресс + планшет ұстаған робот ===== */}
      <motion.section className="ch-hero" {...enter(1)}>
        <div className="ch-hero-bg" aria-hidden>
          <svg viewBox="0 0 1258 248" preserveAspectRatio="none"><path d="M560 248 C 760 170, 1000 175, 1258 140" stroke="#fff" strokeOpacity=".85" strokeWidth="2" fill="none" /><path d="M640 248 C 860 200, 1060 205, 1258 180" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" fill="none" /></svg>
          <span className="ch-cloud" style={{ right: '1%', top: '18%', width: 230, height: 80 }} />
          <span className="ch-cloud" style={{ left: '43%', bottom: '-8%', width: 300, height: 90, opacity: 0.85 }} />
        </div>
        <div className="ch-hero-copy">
          <div className="ch-count" aria-live="polite"><b>{done}</b> / 3 <span>орындалды</span></div>
          <div className="ch-bar" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={done}><motion.i animate={{ width: `${Math.max(done ? 8 : 0, (done / 3) * 100)}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} /></div>
        </div>
        <Slot className="ch-robot" camera={{ position: [0.2, 1.84, 4.6], fov: 30 }} target={[0.2, 1.84, 0]} label="Тапсырмалар тізімі бар робот">
          <Robot pose="board" face={robotFace} talking={talking} jumpKey={jump} shadow={false}
            onPoke={() => speak(`Бүгін ${done} тапсырма орындалды. ${done < 3 ? 'Тағы аздап қалды!' : 'Жарайсың!'}`)} />
          <Float position={[1.16, 1.55, 0.32]} amp={0.03} rot={0.04} speed={1.2}><Clipboard scale={0.9} rotation={[0.05, -0.38, -0.14]} /></Float>
          <Marks position={[0.92, 2.55, 0.2]} scale={0.9} color="#FFFFFF" />
        </Slot>
      </motion.section>

      <div className="ch-row">
        {/* ===== 3 тапсырма ===== */}
        <motion.section className="ch-card ch-list" {...enter(2)} aria-label="Тапсырмалар">
          {tasks.map((t, i) => (
            <motion.div key={t.id} layout className={`ch-task ${t.done ? 'is-done' : ''}`} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.08 }}>
              <Slot className="ch-ic" camera={{ position: [0, 0, 2.05], fov: 30 }} target={[0, 0, 0]}>{ICON[t.id]}</Slot>
              <span className="ch-vl" />
              <span className="ch-task-t">{t.t}</span>
              {t.done
                ? <motion.span className="ch-ok" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }} aria-label="Орындалды"><Check strokeWidth={3.2} /></motion.span>
                : <>
                  <span className="ch-xp"><span className="ch-star" aria-hidden>★</span>+{t.xp} XP</span>
                  <motion.button whileHover={{ scale: 1.07 }} whileTap={{ scale: 0.92 }} className="ch-go" disabled={!today} onClick={() => go(t)} aria-label={`${t.t} — бастау`}><ChevronRight strokeWidth={2.6} /></motion.button>
                </>}
            </motion.div>
          ))}
        </motion.section>

        {/* ===== Сыйлық ===== */}
        <motion.section className="ch-card ch-reward" {...enter(3)}>
          <h2>{claimed ? 'Сыйлық алынды!' : done === 3 ? 'Сыйлық дайын!' : 'Бүгінгі сыйлыққа жақынсың!'}</h2>
          <div className="ch-gift-row">
            <button className="ch-gift" onClick={claim} disabled={claimed || done < 3 || !today} aria-label={done === 3 && !claimed ? 'Сыйлықты ашу' : 'Сыйлық'}>
              <Slot className="ch-gift-3d" camera={{ position: [0, 0.3, 3.2], fov: 30 }} target={[0, 0.1, 0]}>
                <Gift open={claimed} color="#CCECFF" ribbon="#84D1FF" position-y={-0.2} scale={1.05} />
                <Marks position={[-0.62, 0.72, 0]} scale={0.75} rotation-z={1.4} />
              </Slot>
            </button>
            <div className="ch-prog">
              <div className="ch-prog-l">Күндік прогресс</div>
              <div className="ch-prog-n">{done} / 3</div>
              <div className="ch-bar sm"><motion.i animate={{ width: `${Math.max(done ? 8 : 0, (done / 3) * 100)}%` }} transition={{ duration: 0.9 }} /></div>
              {done === 3 && !claimed && today && <motion.button initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} whileTap={{ scale: 0.96 }} className="ch-claim" onClick={claim}>Сыйлықты алу · +{BONUS.xp} XP</motion.button>}
            </div>
          </div>
          <div className="ch-hr" />
          <div className="ch-sum">
            <Slot className="ch-badge" camera={{ position: [0, 0, 2.5], fov: 30 }} target={[0, 0, 0]}><StarBadge /></Slot>
            <span className="ch-sum-l">Жиналған XP</span>
            <Slot className="ch-coin" camera={{ position: [0, 0, 2.5], fov: 30 }} target={[0, 0, 0]}><Coin /></Slot>
            <b className="ch-sum-n">{earned + (claimed ? BONUS.xp : 0)}</b>
          </div>
        </motion.section>
      </div>
    </div>
  )
}

const CSS = `
.ch { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ch-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.ch-title { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: calc(-6 * var(--u)) 0 0 calc(16 * var(--u)); line-height: 1.1; }
.ch-date { display: flex; align-items: center; justify-content: space-between; width: calc(375 * var(--u)); height: calc(60 * var(--u)); padding: 0 calc(14 * var(--u)); margin: calc(8 * var(--u)) calc(6 * var(--u)) 0 0; border-radius: 999px; background: rgba(255,255,255,.72); border: 1.5px solid #fff; box-shadow: 0 calc(14 * var(--u)) calc(34 * var(--u)) calc(-22 * var(--u)) rgba(60, 146, 190,.45); backdrop-filter: blur(12px); }
.ch-date button { width: calc(40 * var(--u)); height: calc(40 * var(--u)); display: grid; place-items: center; border-radius: 50%; color: #3FA8E3; transition: background .2s; } .ch-date button:hover:not(:disabled) { background: #E9F7FF; } .ch-date button:disabled { opacity: .3; cursor: default; }
.ch-date button svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.ch-date-l { display: flex; align-items: center; gap: calc(12 * var(--u)); font-size: calc(23 * var(--u)); color: #1B2F3A; border-left: 1.5px solid #DFEDF6; border-right: 1.5px solid #DFEDF6; padding: 0 calc(24 * var(--u)); height: calc(32 * var(--u)); }
.ch-date-l svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); color: #3A505C; }
.ch-hero { position: relative; margin-top: calc(22 * var(--u)); height: calc(248 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.ch-hero-bg { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; background: linear-gradient(100deg, #EFF9FF 0%, #E6ECFF 45%, #CFE3FF 100%); }
.ch-hero-bg svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.ch-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); }
.ch-hero-copy { position: relative; z-index: 2; padding: calc(60 * var(--u)) 0 0 calc(45 * var(--u)); }
.ch-count { font-family: 'Onest', sans-serif; font-weight: 700; font-size: calc(54 * var(--u)); color: #12242E; letter-spacing: -0.02em; line-height: 1; }
.ch-count b { font-size: calc(70 * var(--u)); font-weight: 800; }
.ch-count span { font-size: calc(44 * var(--u)); font-weight: 600; }
.ch-bar { position: relative; width: calc(431 * var(--u)); height: calc(34 * var(--u)); margin-top: calc(30 * var(--u)); border-radius: 999px; background: linear-gradient(180deg, #F0FAFF, #E8F7FF); box-shadow: inset 0 1px 2px rgba(60, 137, 180,.15); overflow: hidden; }
.ch-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #6DCAFF, #3EA8E3); box-shadow: 0 6px 14px -6px #3EA8E3; }
.ch-bar.sm { width: calc(243 * var(--u)); height: calc(21 * var(--u)); margin-top: calc(14 * var(--u)); }
.ch-robot { position: absolute; left: calc(448 * var(--u)); width: calc(535 * var(--u)); top: calc(-90 * var(--u)); bottom: 0; z-index: 3; }
.ch-row { display: grid; grid-template-columns: calc(764 * var(--u)) 1fr; gap: calc(21 * var(--u)); margin-top: calc(32 * var(--u)); }
.ch-card { border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(248, 252, 255,.6)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(54 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.ch-list { padding: calc(27 * var(--u)) calc(18 * var(--u)) calc(27 * var(--u)) calc(20 * var(--u)); display: grid; gap: calc(25 * var(--u)); }
.ch-task { display: flex; align-items: center; height: calc(114 * var(--u)); border-radius: calc(28 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(6 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.92), rgba(244, 251, 255,.8)); border: 1.5px solid #fff; box-shadow: 0 calc(14 * var(--u)) calc(30 * var(--u)) calc(-22 * var(--u)) rgba(60, 146, 190,.35); }
.ch-task.is-done { background: linear-gradient(100deg, #E9FBF4 0%, #DDF6EE 55%, #E6F4FF 100%); }
.ch-ic { width: calc(140 * var(--u)); height: calc(112 * var(--u)); flex-shrink: 0; }
.ch-vl { width: 1.5px; height: calc(56 * var(--u)); background: #D6E8F2; margin: 0 calc(24 * var(--u)) 0 calc(4 * var(--u)); }
.ch-task-t { flex: 1; font-size: calc(30 * var(--u)); font-weight: 700; color: #12242E; letter-spacing: -0.01em; }
.ch-ok { width: calc(58 * var(--u)); height: calc(46 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #4ED6A0, #22B57E); box-shadow: 0 calc(10 * var(--u)) calc(20 * var(--u)) calc(-10 * var(--u)) #22B57E; }
.ch-ok svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.ch-xp { display: inline-flex; align-items: center; gap: calc(8 * var(--u)); height: calc(47 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(12 * var(--u)); border-radius: 999px; background: #E7F6FF; color: #3FA8E3; font-size: calc(20 * var(--u)); font-weight: 500; margin-right: calc(16 * var(--u)); }
.ch-star { color: #FFC23A; font-size: calc(30 * var(--u)); line-height: 1; text-shadow: 0 2px 4px rgba(255,170,0,.4); }
.ch-go { width: calc(58 * var(--u)); height: calc(52 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 calc(10 * var(--u)) calc(22 * var(--u)) calc(-10 * var(--u)) #3FA8E3; }
.ch-go svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); } .ch-go:disabled { opacity: .45; }
.ch-reward { padding: calc(36 * var(--u)) calc(26 * var(--u)) calc(20 * var(--u)) calc(30 * var(--u)); }
.ch-reward h2 { font-family: 'Onest', sans-serif; font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.015em; margin: 0; white-space: nowrap; }
.ch-gift-row { display: flex; align-items: center; margin-top: calc(14 * var(--u)); }
.ch-gift { flex-shrink: 0; } .ch-gift:disabled { cursor: default; }
.ch-gift-3d { width: calc(190 * var(--u)); height: calc(190 * var(--u)); }
.ch-prog { margin-left: calc(-4 * var(--u)); }
.ch-prog-l { font-size: calc(21 * var(--u)); color: #1B2F3A; }
.ch-prog-n { font-size: calc(33 * var(--u)); font-weight: 800; color: #12242E; margin-top: calc(10 * var(--u)); }
.ch-claim { margin-top: calc(14 * var(--u)); height: calc(44 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: calc(14 * var(--u)); color: #fff; font-weight: 700; font-size: calc(17 * var(--u)); background: linear-gradient(180deg, #4ED6A0, #22B57E); box-shadow: 0 10px 20px -10px #22B57E; }
.ch-hr { height: 1.5px; background: #DEECF4; margin: calc(14 * var(--u)) 0 calc(10 * var(--u)); }
.ch-sum { display: flex; align-items: center; }
.ch-badge { width: calc(96 * var(--u)); height: calc(96 * var(--u)); flex-shrink: 0; margin-left: calc(-12 * var(--u)); }
.ch-sum-l { flex: 1; font-size: calc(22 * var(--u)); color: #1B2F3A; margin-left: calc(4 * var(--u)); }
.ch-coin { width: calc(70 * var(--u)); height: calc(70 * var(--u)); flex-shrink: 0; }
.ch-sum-n { font-size: calc(33 * var(--u)); font-weight: 800; color: #12242E; margin: 0 calc(12 * var(--u)) 0 calc(4 * var(--u)); }

@media (max-width: 1023px) {
  .ch { --u: 1px; }
  .ch-top { flex-direction: column; align-items: stretch; gap: 10px; }
  .ch-title { font-size: 30px; margin: 4px 0 0 2px; }
  .ch-date { width: 100%; height: 50px; margin: 0; } .ch-date-l { font-size: 16px; padding: 0 14px; height: 26px; } .ch-date-l svg { width: 20px; height: 20px; } .ch-date button svg { width: 22px; height: 22px; } .ch-date button { width: 36px; height: 36px; }
  .ch-hero { height: 176px; margin-top: 56px; border-radius: 28px; }
  .ch-hero-copy { padding: 32px 0 0 20px; } .ch-count { font-size: 30px; } .ch-count b { font-size: 42px; } .ch-count span { font-size: 22px; display: block; margin-top: 4px; }
  .ch-bar { width: 46vw; height: 18px; margin-top: 16px; }
  .ch-robot { left: auto; right: 0; width: 60%; top: -58px; }
  .ch-row { grid-template-columns: 1fr; gap: 14px; margin-top: 14px; }
  .ch-card { border-radius: 26px; }
  .ch-list { padding: 12px; gap: 10px; }
  .ch-task { height: 78px; border-radius: 20px; padding: 0 10px 0 0; } .ch-ic { width: 82px; height: 74px; } .ch-vl { height: 36px; margin: 0 12px 0 0; }
  .ch-task-t { font-size: 15.5px; line-height: 1.2; } .ch-xp { height: 32px; font-size: 12.5px; padding: 0 9px 0 7px; margin-right: 8px; gap: 4px; } .ch-star { font-size: 17px; }
  .ch-go, .ch-ok { width: 42px; height: 38px; border-radius: 12px; } .ch-go svg, .ch-ok svg { width: 20px; height: 20px; }
  .ch-reward { padding: 18px 16px 12px; } .ch-reward h2 { font-size: 19px; white-space: normal; }
  .ch-gift-3d { width: 130px; height: 130px; } .ch-prog-l { font-size: 15px; } .ch-prog-n { font-size: 24px; } .ch-bar.sm { width: 150px; height: 14px; }
  .ch-claim { height: 38px; font-size: 14px; } .ch-badge { width: 70px; height: 70px; } .ch-sum-l { font-size: 16px; } .ch-coin { width: 52px; height: 52px; } .ch-sum-n { font-size: 24px; }
}
`
