// 26-блок: Бірге — Чат (макет 04-together-03-chat)
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, Phone, Video, MoreHorizontal, Play, Pause, Paperclip, Camera, Mic, Send, Heart, Image as ImageIcon, CheckCheck, Square, Smile } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import { TogetherTabs } from './Together'
import { speak, startRecording } from '../lib/voice'
import { fileToDataUrl, shrinkImage } from '../lib/api'
import { uiSound, haptic, chime } from '../lib/fx'
import { detectRisk, HELPLINES } from '../../shared/safety.js'
import { CardScene } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Gamepad } from '../three/library/Props'

const hhmm = (t) => new Date(t).toLocaleTimeString('kk-KZ', { hour: '2-digit', minute: '2-digit' })
const STICKERS = { gamer: 'Ойнайық!', heart: 'Жақсы көремін', wave: 'Сәлем!' }

// Ортақ медиадағы демо суреттер — SVG иллюстрациялар (кесілген сурет емес)
export function MediaArt({ kind }) {
  if (kind === 'picnic') return (
    <svg viewBox="0 0 330 190" preserveAspectRatio="xMidYMid slice" aria-label="Пикник" role="img">
      <defs><linearGradient id="pk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#CFE8C4" /><stop offset="1" stopColor="#8FCB6E" /></linearGradient>
        <pattern id="pk-cloth" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)"><rect width="28" height="28" fill="#EFF9FF" /><rect width="14" height="28" fill="#B6E3FF" opacity=".75" /><rect width="28" height="14" fill="#A0DBFF" opacity=".55" /></pattern></defs>
      <rect width="330" height="190" fill="url(#pk-sky)" />
      {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={(i * 37) % 330} cy={30 + (i * 13) % 40} r={14 + (i % 3) * 5} fill={i % 2 ? '#7DBB5E' : '#9ED67E'} opacity=".7" />)}
      <path d="M-10 120 L 340 92 L 340 200 L -10 200 Z" fill="url(#pk-cloth)" />
      <g><rect x="62" y="70" width="40" height="62" rx="8" fill="#B8E3FF" /><rect x="62" y="70" width="40" height="12" rx="6" fill="#9CDAFF" /><rect x="84" y="40" width="6" height="36" rx="3" fill="#E7A3D0" /><path d="M72 104 q10 -10 20 0 q-10 14 -20 0" fill="#FFF" opacity=".55" /></g>
      <g><rect x="112" y="60" width="44" height="72" rx="9" fill="#A8DEFF" /><rect x="112" y="60" width="44" height="14" rx="7" fill="#8DCDF5" /><rect x="138" y="28" width="6" height="38" rx="3" fill="#F2A3D0" /></g>
      <ellipse cx="196" cy="140" rx="44" ry="16" fill="#E2F4FF" /><path d="M152 132 q44 34 88 0" fill="#F0F9FF" />
      {[[178, 128], [192, 122], [206, 128], [186, 134], [200, 135], [214, 130]].map(([x, y], i) => <g key={i}><path d={`M${x} ${y} q7 -9 14 0 q-7 10 -14 0`} fill="#E33B4B" /><circle cx={x + 7} cy={y - 6} r="2" fill="#4FA34A" /></g>)}
      <g transform="translate(234 92) rotate(-8)"><rect width="78" height="44" rx="6" fill="#73BCE8" /><rect x="4" y="4" width="70" height="30" rx="4" fill="#92CEF2" /><rect y="34" width="78" height="10" rx="4" fill="#F5FBFF" /></g>
    </svg>
  )
  return (
    <svg viewBox="0 0 330 190" preserveAspectRatio="xMidYMid slice" aria-label="Тау көлі" role="img">
      <defs><linearGradient id="mt-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5AA8F0" /><stop offset="1" stopColor="#BFE3FF" /></linearGradient>
        <linearGradient id="mt-lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3DA3C8" /><stop offset="1" stopColor="#7FD0E8" /></linearGradient></defs>
      <rect width="330" height="190" fill="url(#mt-sky)" />
      <g fill="#fff" opacity=".9"><ellipse cx="60" cy="34" rx="30" ry="10" /><ellipse cx="80" cy="28" rx="20" ry="10" /><ellipse cx="250" cy="26" rx="34" ry="10" /><ellipse cx="275" cy="22" rx="18" ry="9" /></g>
      <path d="M0 110 L 60 62 L 100 88 L 160 36 L 215 84 L 255 54 L 330 104 L 330 130 L 0 130 Z" fill="#7C8FB8" />
      <path d="M140 54 L 160 36 L 182 56 L 170 52 L 162 60 L 152 52 Z M 245 62 L 255 54 L 268 64 L 258 62 Z M 52 70 L 60 62 L 70 70 Z" fill="#FFFFFF" />
      {Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${i * 11 - 4} 128 l6 -${18 + (i * 7) % 14} l6 ${18 + (i * 7) % 14} z`} fill={i % 2 ? '#2F7A4F' : '#3E8F5C'} />)}
      <rect y="126" width="330" height="40" fill="url(#mt-lake)" />
      <path d="M0 132 h330 M20 142 h120 M180 150 h110" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
      <path d="M0 166 Q 80 156 170 166 T 330 162 V190 H0 Z" fill="#6BAF5A" />
      {Array.from({ length: 16 }, (_, i) => <g key={i} transform={`translate(${200 + i * 8} ${150 + (i % 3) * 5})`}><rect x="-1" y="0" width="2" height="26" fill="#4F8F45" />{[0, 5, 10, 15].map(k => <circle key={k} cx="0" cy={k} r="3" fill={i % 2 ? '#7BBAE6' : '#9CCEF4'} />)}</g>)}
    </svg>
  )
}

function Wave({ id, prog = 0 }) {
  const bars = useMemo(() => { let h = [...String(id)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0; return Array.from({ length: 34 }, () => { h = (h * 1103515245 + 12345) >>> 0; return 0.25 + ((h >> 8) % 100) / 133 }) }, [id])
  return <span className="ch-wave">{bars.map((b, i) => <i key={i} style={{ height: `${b * 100}%`, opacity: i / bars.length <= prog ? 1 : 0.55 }} />)}</span>
}
function AudioMsg({ e, mine }) {
  const [prog, setProg] = useState(0), [on, setOn] = useState(false), a = useRef(null), raf = useRef(0)
  const dur = e.payload?.dur || 8
  const play = () => {
    if (on) { a.current?.pause(); cancelAnimationFrame(raf.current); setOn(false); return }
    setOn(true); uiSound('tap')
    const t0 = performance.now()
    if (e.payload?.src) { a.current = new Audio(e.payload.src); a.current.play().catch(() => {}) } else speak('Сәлем! Бүгін бірге жұптар ойынын ойнайық па?')
    const tick = () => { const p = (performance.now() - t0) / 1000 / dur; setProg(Math.min(1, p)); if (p < 1) raf.current = requestAnimationFrame(tick); else { setOn(false); setTimeout(() => setProg(0), 400) } }
    raf.current = requestAnimationFrame(tick)
  }
  useEffect(() => () => { cancelAnimationFrame(raf.current); a.current?.pause() }, [])
  const left = Math.max(0, Math.round(dur * (1 - prog)))
  return (
    <div className={`ch-audio ${mine ? 'me' : ''}`}>
      <button className="ch-play" onClick={play} aria-label={on ? 'Тоқтату' : 'Тыңдау'}>{on ? <Pause fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} />}</button>
      <Wave id={e.id} prog={prog} />
      <span className="ch-dur">0:{String(on ? left : dur).padStart(2, '0')}</span>
    </div>
  )
}
function Sticker({ kind, live = true }) {
  if (!live) return <div className="ch-sticker ch-stk-flat" role="img" aria-label={STICKERS[kind] || 'Стикер'}>🤖🎮</div>
  return (
    <div className="ch-sticker"><CardScene camera={{ position: [0, 1.2, 5.6], fov: 30 }} target={[0, 0.95, 0]} label={STICKERS[kind] || 'Стикер'}>
      <group rotation-y={-0.25}><Robot pose={kind === 'wave' ? 'sitWave' : 'heartHands'} face="joy" shadow={false} />
        {kind === 'gamer' && <Gamepad position={[0, 1.05, 0.62]} rotation-x={-0.9} scale={0.42} />}</group>
    </CardScene></div>
  )
}

export default function TogetherChat({ R }) {
  const { s, reward } = useApp()
  const [text, setText] = useState('')
  const [rec, setRec] = useState(null)
  const [menu, setMenu] = useState(false)
  const [risk, setRisk] = useState(null)
  const list = useRef(null), file = useRef(null), cam = useRef(null)
  const fr = R.friend, meId = R.f?.memberId
  const evs = R.events.filter(e => ['msg', 'photo', 'audio', 'sticker', 'hug', 'jar', 'join', 'qa'].includes(e.type))
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }) }, [evs.length])
  const isMine = (e) => e.from === meId || e.from === 'me'
  const stickerIds = evs.filter(e => e.type === 'sticker').map(e => e.id)
  const media = [...R.events.filter(e => e.type === 'photo').map(e => ({ src: e.payload.src })).reverse(), ...(R.room?.media || [])]

  const sendText = () => {
    const t = text.trim(); if (!t) return
    const r = detectRisk(t)
    if (r.level === 'high') { setRisk(r); chime('bad') }
    R.send('msg', { text: t }); setText(''); uiSound('pop'); haptic(6)
    reward?.({ xp: 1, reason: 'Досыңа хабарлама жаздың' })
  }
  const sendPhoto = async (f) => { if (!f) return; const src = await shrinkImage(await fileToDataUrl(f), 900, 0.8); R.send('photo', { src }); chime('ok') }
  const toggleRec = async () => {
    if (rec) { const r = await rec.stop(); setRec(null); R.send('audio', { src: r.dataUrl, dur: Math.max(1, Math.round(r.acoustics.durationSec)) }); chime('ok'); return }
    try { setRec(await startRecording()); uiSound('tap') } catch { chime('bad'); alert('Микрофонға рұқсат керек') }
  }
  const react = (e) => { R.send('react', { id: e.id, emoji: e.react ? null : '💜' }); haptic(6) }
  const heart = () => { R.send('hug', { kind: '💜' }); chime('ok'); haptic(10) }

  return (
    <div className="ch">
      <style>{CSS}</style>
      <motion.h1 className="ch-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Бірге</motion.h1>
      <div className="ch-tabs"><TogetherTabs active="chat" /></div>
      <div className="ch-grid">
        <section className="ch-card">
          <header className="ch-head">
            <a href="#/friends" className="ch-tile" aria-label="Шолуға қайту" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} /></a>
            <Avatar name={fr?.name} boy={fr?.boy ?? true} size={100} variant={1} />
            <div className="ch-who"><b>{fr?.name}</b><span><i />{fr?.online === false ? 'Желіде жоқ' : 'Онлайн'}</span></div>
            <div className="ch-acts">
              <button className="ch-tile" aria-label="Қоңырау" onClick={() => { uiSound('tap'); alert('Қоңырау — ата-ана рұқсат бергенде ғана қосылады 🔒') }}><Phone strokeWidth={2} /></button>
              <button className="ch-tile" aria-label="Бейнеқоңырау" onClick={() => { uiSound('tap'); alert('Бейнеқоңырау — ата-ана рұқсат бергенде ғана қосылады 🔒') }}><Video strokeWidth={2} /></button>
              <a href="#/friends/invite" className="ch-tile" aria-label="Тағы"><MoreHorizontal strokeWidth={2.4} /></a>
            </div>
          </header>
          <div className="ch-list" ref={list} role="log" aria-live="polite">
            <span className="ch-cloud" />
            {evs.map(e => {
              const mine = isMine(e)
              if (['jar', 'join', 'qa'].includes(e.type)) return <div key={e.id} className="ch-sys">{e.type === 'jar' ? `${mine ? 'Сен' : e.name} құтыға ${e.payload.emoji} салды` : e.type === 'qa' ? `${mine ? 'Сен' : e.name} күн сұрағына жауап берді` : e.payload?.text}</div>
              if (e.type === 'hug') return <motion.div key={e.id} className={`ch-hug ${mine ? 'me' : ''}`} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>💜<small>{mine ? 'Жүрек жібердің' : `${e.name} жүрек жіберді`}</small></motion.div>
              return (
                <motion.div key={e.id} className={`ch-row ${mine ? 'me' : ''}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} onDoubleClick={() => react(e)}>
                  <Avatar name={mine ? s.profile.name : fr?.name} boy={!mine && (fr?.boy ?? true)} size={74} variant={1} />
                  <div className="ch-col">
                    {e.type === 'msg' && <div className="ch-bub">{e.payload.text}<span className="ch-time">{hhmm(e.t)}{mine && <CheckCheck strokeWidth={2.2} />}</span></div>}
                    {e.type === 'photo' && <img className="ch-photo" src={e.payload.src} alt="Фото" />}
                    {e.type === 'audio' && <AudioMsg e={e} mine={mine} />}
                    {e.type === 'sticker' && <div className="ch-stk"><Sticker kind={e.payload.kind} live={stickerIds.slice(-3).includes(e.id)} /><span className="ch-time">{hhmm(e.t)}{mine && <CheckCheck strokeWidth={2.2} />}</span></div>}
                    {e.type === 'audio' && <span className="ch-t2">{hhmm(e.t)}</span>}
                    {e.react && <button className="ch-react" onClick={() => react(e)} aria-label="Реакцияны алу">{e.react}</button>}
                  </div>
                </motion.div>
              )
            })}
          </div>
          <AnimatePresence>{risk && (
            <motion.div className="ch-risk" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <b>Сен жалғыз емессің 💜</b><span>Қиын болса, қазір қоңырау шал: {HELPLINES.slice(0, 2).map(h => <a key={h.num} href={`tel:${h.num}`}>{h.num}</a>)}</span>
              <button onClick={() => setRisk(null)}>Жабу</button>
            </motion.div>)}</AnimatePresence>
        </section>
        <aside className="ch-media">
          <h3><ImageIcon strokeWidth={1.8} />Ортақ медиа</h3>
          <div className="ch-pics">{media.slice(0, 4).map((m, i) => <div key={i} className="ch-pic">{m.src ? <img src={m.src} alt="Ортақ фото" /> : <MediaArt kind={m.kind} />}</div>)}</div>
          <motion.button className="ch-heart" onClick={heart} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><Heart strokeWidth={2.2} />Жүрек жіберу</motion.button>
        </aside>
      </div>
      <form className="ch-bar" onSubmit={(e) => { e.preventDefault(); sendText() }}>
        <div className="ch-plus">
          <button type="button" className="ch-tool" aria-label="Тіркеме" onClick={() => setMenu(m => !m)}><Paperclip strokeWidth={2} /></button>
          <AnimatePresence>{menu && <motion.div className="ch-menu" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
            <button type="button" onClick={() => { setMenu(false); file.current?.click() }}><ImageIcon strokeWidth={2} />Фото жіберу</button>
            {Object.entries(STICKERS).map(([k, t]) => <button type="button" key={k} onClick={() => { setMenu(false); R.send('sticker', { kind: k }); uiSound('pop') }}><Smile strokeWidth={2} />Стикер: {t}</button>)}
          </motion.div>}</AnimatePresence>
        </div>
        <button type="button" className="ch-tool" aria-label="Камера" onClick={() => cam.current?.click()}><Camera strokeWidth={2} /></button>
        <button type="button" className={`ch-tool ${rec ? 'rec' : ''}`} aria-label={rec ? 'Жазуды тоқтатып жіберу' : 'Дауыс жазу'} onClick={toggleRec}>{rec ? <Square fill="currentColor" strokeWidth={0} /> : <Mic strokeWidth={2} />}</button>
        <i className="ch-bdiv" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={rec ? 'Дауыс жазылып жатыр… тоқтату үшін ■ бас' : 'Хабарлама жаз'} aria-label="Хабарлама" maxLength={500} />
        <motion.button className="ch-send" whileTap={{ scale: 0.94 }} aria-label="Жіберу" disabled={!text.trim()}><Send strokeWidth={2.2} /></motion.button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => sendPhoto(e.target.files?.[0])} />
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => sendPhoto(e.target.files?.[0])} />
      </form>
    </div>
  )
}

const CSS = `
.ch { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ch-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-66 * var(--u)) 0 0 calc(18 * var(--u)); }
.ch-tabs { margin-top: calc(10 * var(--u)); } .ch-tabs .tg-tabs { height: calc(68 * var(--u)); }
.ch-grid { display: grid; grid-template-columns: calc(878 * var(--u)) 1fr; gap: calc(22 * var(--u)); margin-top: calc(26 * var(--u)); }
.ch-card { position: relative; height: calc(624 * var(--u)); border-radius: calc(36 * var(--u)); display: flex; flex-direction: column; overflow: hidden;
  background: linear-gradient(180deg, rgba(255,255,255,.62), rgba(236, 248, 255,.5)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; }
.ch-head { display: flex; align-items: center; gap: calc(24 * var(--u)); padding: calc(10 * var(--u)) calc(24 * var(--u)) calc(10 * var(--u)) calc(28 * var(--u)); border-bottom: 1.5px solid rgba(214, 230, 240,.8); }
.ch-tile { width: calc(52 * var(--u)); height: calc(52 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; background: rgba(224, 244, 255,.85); color: #2F95CF; flex: none; }
.ch-tile svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); } .ch-tile:hover { background: #D2EEFF; }
.ch-who b { display: block; font-family: 'Onest', sans-serif; font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; }
.ch-who span { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); font-size: calc(20 * var(--u)); color: #273B46; } .ch-who i { width: calc(16 * var(--u)); height: calc(16 * var(--u)); border-radius: 50%; background: #22C55E; }
.ch-acts { margin-left: auto; display: flex; gap: calc(18 * var(--u)); }
.ch-list { position: relative; flex: 1; overflow-y: auto; padding: calc(22 * var(--u)) calc(24 * var(--u)); display: flex; flex-direction: column; gap: calc(22 * var(--u)); scrollbar-width: thin; }
.ch-list > * { flex-shrink: 0; }
.ch-cloud { position: absolute; left: 0; bottom: 0; width: 40%; height: 30%; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.8), rgba(255,255,255,0)); pointer-events: none; }
.ch-row { position: relative; display: flex; align-items: flex-start; gap: calc(16 * var(--u)); max-width: 82%; }
.ch-row.me { flex-direction: row-reverse; margin-left: auto; }
.ch-col { position: relative; display: flex; flex-direction: column; align-items: flex-start; } .ch-row.me .ch-col { align-items: flex-end; }
.ch-bub { display: flex; align-items: flex-end; gap: calc(28 * var(--u)); padding: calc(16 * var(--u)) calc(22 * var(--u)) calc(14 * var(--u)) calc(28 * var(--u)); border-radius: calc(26 * var(--u)) calc(26 * var(--u)) calc(26 * var(--u)) calc(8 * var(--u)); background: rgba(255,255,255,.92); font-size: calc(25 * var(--u)); color: #12242E; box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-16 * var(--u)) rgba(60, 146, 190,.4); word-break: break-word; }
.ch-row.me .ch-bub { color: #fff; border-radius: calc(26 * var(--u)) calc(26 * var(--u)) calc(8 * var(--u)) calc(26 * var(--u)); background: linear-gradient(180deg, #62C3FF, #35A4E8); }
.ch-time { display: inline-flex; align-items: center; gap: 4px; font-size: calc(17 * var(--u)); opacity: .75; white-space: nowrap; flex: none; } .ch-time svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ch-t2 { margin: calc(8 * var(--u)) 0 0 calc(12 * var(--u)); font-size: calc(17 * var(--u)); color: #53656F; }
.ch-audio { display: flex; align-items: center; gap: calc(18 * var(--u)); padding: calc(14 * var(--u)) calc(30 * var(--u)) calc(14 * var(--u)) calc(22 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.92); box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-16 * var(--u)) rgba(60, 146, 190,.4); }
.ch-play { width: calc(50 * var(--u)); height: calc(50 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #62C3FF, #35A4E8); } .ch-play svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); margin-left: 2px; }
.ch-wave { display: flex; align-items: center; gap: calc(3 * var(--u)); height: calc(40 * var(--u)); width: calc(200 * var(--u)); } .ch-wave i { flex: 1; border-radius: 9px; background: #52B5F2; transition: opacity .15s; }
.ch-dur { font-size: calc(20 * var(--u)); color: #12242E; margin-left: calc(10 * var(--u)); }
.ch-react { position: absolute; right: calc(-34 * var(--u)); bottom: calc(14 * var(--u)); width: calc(54 * var(--u)); height: calc(54 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #fff; box-shadow: 0 6px 16px -8px rgba(60, 146, 190,.5); font-size: calc(26 * var(--u)); }
.ch-row.me .ch-react { right: auto; left: calc(-34 * var(--u)); }
.ch-photo { max-width: calc(320 * var(--u)); border-radius: calc(22 * var(--u)); box-shadow: 0 10px 24px -16px rgba(60, 146, 190,.5); }
.ch-stk { position: relative; display: flex; align-items: flex-end; gap: calc(8 * var(--u)); } .ch-stk .ch-time { color: #53656F; opacity: 1; } .ch-stk .ch-time svg { color: #3FA8E3; }
.ch-sticker { position: relative; width: calc(230 * var(--u)); height: calc(230 * var(--u)); } .ch-stk-flat { display: grid; place-items: center; font-size: calc(70 * var(--u)); background: rgba(255,255,255,.6); border-radius: 24px; }
.ch-sys { align-self: center; font-size: calc(17 * var(--u)); color: #687D88; background: rgba(255,255,255,.7); padding: 4px 14px; border-radius: 999px; }
.ch-hug { align-self: flex-start; display: flex; flex-direction: column; align-items: center; font-size: calc(48 * var(--u)); } .ch-hug.me { align-self: flex-end; } .ch-hug small { font-size: calc(15 * var(--u)); color: #687D88; }
.ch-risk { position: absolute; left: 16px; right: 16px; bottom: 16px; z-index: 5; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 16px; border-radius: 18px; background: #FFF5F8; border: 1px solid #FFD0DE; font-size: 14px; color: #223140; }
.ch-risk a { font-weight: 800; color: #C2264D; margin: 0 4px; } .ch-risk button { margin-left: auto; color: #3FA8E3; font-weight: 700; }
.ch-media { height: calc(624 * var(--u)); border-radius: calc(36 * var(--u)); padding: calc(26 * var(--u)) calc(22 * var(--u)); display: flex; flex-direction: column;
  background: linear-gradient(180deg, rgba(255,255,255,.7), rgba(243, 250, 255,.55)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.ch-media h3 { display: flex; align-items: center; gap: calc(16 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; margin: 0 0 calc(22 * var(--u)) calc(4 * var(--u)); } .ch-media h3 svg { width: calc(40 * var(--u)); height: calc(40 * var(--u)); color: #355566; }
.ch-pics { flex: 1; display: grid; gap: calc(14 * var(--u)); align-content: start; overflow: hidden; }
.ch-pic { height: calc(188 * var(--u)); border-radius: calc(20 * var(--u)); overflow: hidden; box-shadow: 0 10px 24px -16px rgba(60, 146, 190,.5); } .ch-pic svg, .ch-pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ch-heart { height: calc(60 * var(--u)); border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); color: #fff; font-size: calc(26 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(47, 157, 224,.7); }
.ch-heart svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.ch-bar { display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(94 * var(--u)); margin-top: calc(22 * var(--u)); padding: 0 calc(20 * var(--u)) 0 calc(22 * var(--u)); border-radius: calc(32 * var(--u));
  background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(40 * var(--u)) calc(-26 * var(--u)) rgba(60, 146, 190,.35); }
.ch-plus { position: relative; }
.ch-tool { width: calc(56 * var(--u)); height: calc(56 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(232, 245, 252,.9); color: #355566; } .ch-tool svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.ch-tool.rec { background: #FF4F7A; color: #fff; animation: chPulse 1.2s ease-in-out infinite; } @keyframes chPulse { 50% { box-shadow: 0 0 0 8px rgba(255,79,122,.2) } }
.ch-menu { position: absolute; left: 0; bottom: calc(100% + 12px); z-index: 40; width: 240px; padding: 6px; border-radius: 16px; background: rgba(255,255,255,.97); box-shadow: 0 20px 44px -18px rgba(40, 117, 160,.45); }
.ch-menu button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 10px; border-radius: 10px; font-size: 14px; font-weight: 600; color: #273B46; } .ch-menu button:hover { background: #EDF8FF; } .ch-menu svg { width: 18px; height: 18px; color: #46B1F0; }
.ch-bdiv { width: 2px; height: calc(46 * var(--u)); background: #D3E5F0; margin: 0 calc(10 * var(--u)); }
.ch-bar input[aria-label="Хабарлама"] { flex: 1; min-width: 0; height: calc(68 * var(--u)); border: 0; outline: none; background: transparent; font-size: calc(27 * var(--u)); color: #12242E; } .ch-bar input::placeholder { color: #355566; }
.ch-send { width: calc(94 * var(--u)); height: calc(56 * var(--u)); border-radius: 999px; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(10 * var(--u)) calc(22 * var(--u)) calc(-10 * var(--u)) rgba(47, 157, 224,.7); }
.ch-send:disabled { opacity: .65; } .ch-send svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
@media (max-width: 1023px) {
  .ch { --u: 1px; }
  .ch-h1 { font-size: 30px; margin: 4px 0 0; } .ch-tabs { margin-top: 10px; } .ch-tabs .tg-tabs { height: 54px; }
  .ch-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; }
  .ch-card { height: 62dvh; border-radius: 24px; } .ch-head { gap: 10px; padding: 8px 10px; } .ch-head > span { width: 48px !important; height: 48px !important; } .ch-head svg[viewBox="0 0 100 100"] { width: 48px; height: 48px; }
  .ch-tile { width: 38px; height: 38px; border-radius: 12px; } .ch-tile svg { width: 18px; height: 18px; } .ch-who b { font-size: 18px; } .ch-who span { font-size: 12px; } .ch-acts { gap: 6px; }
  .ch-list { padding: 12px; gap: 12px; } .ch-row { max-width: 92%; gap: 8px; } .ch-row > span { width: 36px !important; height: 36px !important; } .ch-row svg[viewBox="0 0 100 100"] { width: 36px; height: 36px; }
  .ch-bub { font-size: 15px; padding: 10px 12px; gap: 10px; border-radius: 18px 18px 18px 6px; } .ch-row.me .ch-bub { border-radius: 18px 18px 6px 18px; } .ch-time { font-size: 11px; } .ch-time svg { width: 14px; height: 14px; }
  .ch-audio { padding: 8px 14px 8px 8px; gap: 8px; } .ch-play { width: 36px; height: 36px; } .ch-wave { width: 120px; height: 28px; } .ch-dur { font-size: 13px; } .ch-react { width: 34px; height: 34px; font-size: 16px; right: -18px; } .ch-row.me .ch-react { left: -18px; }
  .ch-sticker { width: 150px; height: 150px; } .ch-sys { font-size: 12px; }
  .ch-media { height: auto; padding: 14px; border-radius: 24px; } .ch-media h3 { font-size: 18px; } .ch-media h3 svg { width: 22px; height: 22px; } .ch-pics { grid-template-columns: 1fr 1fr; gap: 8px; } .ch-pic { height: 110px; border-radius: 14px; }
  .ch-heart { height: 46px; font-size: 16px; margin-top: 12px; } .ch-heart svg { width: 20px; height: 20px; }
  .ch-t2 { font-size: 11px; } .ch-bar { position: sticky; bottom: calc(92px + env(safe-area-inset-bottom)); z-index: 41; background: rgba(255,255,255,.97); height: 62px; gap: 6px; padding: 0 8px; border-radius: 24px; margin-top: 12px; }
  .ch-tool { width: 40px; height: 40px; } .ch-tool svg { width: 18px; height: 18px; } .ch-bdiv { display: none; } .ch-bar input[aria-label="Хабарлама"] { font-size: 15px; height: 44px; } .ch-send { width: 52px; height: 42px; } .ch-send svg { width: 20px; height: 20px; }
}
`
