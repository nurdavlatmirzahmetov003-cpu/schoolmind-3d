// 24–31-блоктар: «Бірге» бөлімі. Бұл файл — маршрутизатор + 24 (жұптасу) және 25 (шолу) беттері.
import { lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import QRCode from 'qrcode'
import { Copy, ChevronRight, Heart, LayoutGrid, MessageCircle, Mic, Gamepad2, CalendarHeart, Smile, Zap, BookOpen, Moon, Music, Sparkles, LogOut, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { useRoom, DEMO_CODE } from '../lib/room'
import { Avatar } from '../components/ui'
import { PawIcon } from '../components/PetMenu'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop } from '../lib/fx'
import { Slot, CardScene } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { PairScene, ChatBubbles, Jar, CalendarHeart as Cal3D, Gamepad, Microphone } from '../three/library/Together3D'
import { Sparkle } from '../three/library/Props'

const TogetherChat = lazy(() => import('./TogetherChat'))
const TogetherTalk = lazy(() => import('./TogetherTalk'))
const TogetherGames = lazy(() => import('./TogetherGames'))
const TogetherPet = lazy(() => import('./TogetherPet'))
const TogetherJar = lazy(() => import('./TogetherJar'))
const TogetherTime = lazy(() => import('./TogetherTime'))

export const STATUS = { smile: [Smile, 'Рухым жақсы'], bolt: [Zap, 'Қуатым жоғары'], book: [BookOpen, 'Сабақ оқып жатырмын'], moon: [Moon, 'Шаршап жүрмін'], music: [Music, 'Музыка тыңдап отырмын'], spark: [Sparkles, 'Шабытым тасып тұр'] }
export const TABS = [['', 'Шолу', LayoutGrid], ['chat', 'Чат', MessageCircle], ['talk', 'Сұхбат', Mic], ['games', 'Ойындар', Gamepad2], ['pet', 'My Pet', PawIcon], ['jar', 'Көңіл-күй құтысы', CalendarHeart]]

export default function Together({ sub }) {
  const R = useRoom()
  if (sub === 'invite' || !R.f || (R.room && !R.friend)) return <Pairing R={R} />
  const P = { chat: TogetherChat, talk: TogetherTalk, games: TogetherGames, pet: TogetherPet, jar: TogetherJar, time: TogetherTime }[sub]
  if (P) return <Suspense fallback={null}><P R={R} /></Suspense>
  return <Overview R={R} />
}

// Барлық «Бірге» беттерінің қойындылары
export function TogetherTabs({ active = '' }) {
  return (
    <nav className="tg-tabs" aria-label="Бірге бөлімдері">
      <style>{TABS_CSS}</style>
      {TABS.map(([id, label, Icon], i) => (
        <span key={id} className="tg-tab-wrap">
          {i > 0 && <i className="tg-tab-div" />}
          <a href={'#/friends' + (id ? '/' + id : '')} className={`tg-tab ${active === id ? 'on' : ''}`} aria-current={active === id ? 'page' : undefined} onClick={() => uiSound('tap')}>
            {active === id && <motion.span layoutId="tg-tab-bg" className="tg-tab-bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <Icon className="tg-tab-ic" strokeWidth={1.8} /><span>{label}</span>
          </a>
        </span>
      ))}
    </nav>
  )
}
const TABS_CSS = `
.tg-tabs { display: flex; align-items: center; height: calc(76 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: calc(38 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(14 * var(--u)) calc(34 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.35); overflow-x: auto; scrollbar-width: none; }
.tg-tabs::-webkit-scrollbar { display: none; }
.tg-tab-wrap { display: flex; align-items: center; flex: 1 0 auto; }
.tg-tab-div { width: 1.5px; height: calc(30 * var(--u)); background: #D3E5F0; margin: 0 calc(6 * var(--u)); flex: none; }
.tg-tab { position: relative; flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: calc(12 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: 999px; font-size: calc(22 * var(--u)); font-weight: 500; color: #1B2F3A; white-space: nowrap; }
.tg-tab.on { color: #fff; } .tg-tab > *:not(.tg-tab-bg) { position: relative; z-index: 1; }
.tg-tab-bg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(10 * var(--u)) calc(22 * var(--u)) calc(-10 * var(--u)) rgba(63, 168, 227,.7); }
.tg-tab-ic { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #3FA8E3; } .tg-tab.on .tg-tab-ic { color: #fff; }
@media (max-width: 1023px) { .tg-tabs { height: 54px; padding: 0 8px; border-radius: 27px; } .tg-tab { height: 40px; padding: 0 12px; font-size: 14px; gap: 6px; } .tg-tab-ic { width: 18px; height: 18px; } .tg-tab-div { height: 20px; margin: 0 4px; } }
`

// ================= 24: Жұптасу =================
function Pairing({ R }) {
  const { s, toast } = useApp()
  const [code, setCode] = useState(() => (location.hash.match(/join=([A-Z0-9]{6})/i)?.[1] || sessionStorage.getItem('sezim_join') || '').toUpperCase())
  const [qr, setQr] = useState('')
  const [jumpKey, setJumpKey] = useState(0)
  const my = R.f?.code || ''
  // Код әлі жоқ болса — бөлме ашамыз (сервер жоқ болса, демо ұсынылады)
  useEffect(() => { if (!R.f && !R.busy) R.create() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!my) return
    QRCode.toDataURL(`${location.origin}${location.pathname}#/friends?join=${my}`, { width: 300, margin: 1, color: { dark: '#14262F', light: '#ffffff' } }).then(setQr).catch(() => {})
  }, [my])
  const copy = async () => { try { await navigator.clipboard.writeText(my); toast('Код көшірілді — досыңа жібер!', '📋', 'success') } catch { toast(my, '📋') } uiSound('pop'); haptic(8) }
  const go = async () => {
    uiSound('tap')
    if (await R.join(code)) { chime('win'); pop(0.5, 0.5); setJumpKey(k => k + 1); speak('Керемет! Досың екеуің енді біргесіңдер.'); setTimeout(() => { location.hash = '/friends' }, 900) }
    else chime('bad')
  }
  return (
    <div className="pr">
      <style>{PR_CSS}</style>
      <motion.h1 className="pr-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Бірге</motion.h1>
      <motion.section className="pr-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <span className="pr-cloud" style={{ left: '-2%', top: '36%', width: '22%', height: '16%' }} /><span className="pr-cloud" style={{ right: '4%', top: '52%', width: '22%', height: '14%' }} />
        <CardScene camera={{ position: [-0.85, 2.15, 11.2], fov: 30 }} target={[-0.85, 1.05, 0]} label="Екі робот шыны жүрекке қол созып отыр">
          <PairScene jumpKey={jumpKey} onPoke={() => speak('Досыңның кодын енгіз — бірге ойнаймыз!')} />
        </CardScene>
        <div className="pr-head">
          <span className="pr-rays l" aria-hidden><i /><i /><i /></span>
          <h2>Досыңды шақыр</h2>
          <span className="pr-rays r" aria-hidden><i /><i /><i /></span>
        </div>
        <button className="pr-code" onClick={copy} aria-label={`Менің кодым ${my}. Көшіру`} disabled={!my}>
          <b>{my || (R.busy ? '······' : '— — —')}</b><i /><Copy strokeWidth={2} />
        </button>
        <div className="pr-qr">
          {(R.demo || !R.f) && <span className="pr-demo">ДЕМО</span>}
          {qr ? <img src={qr} alt={`QR-код: ${my}`} /> : <span className="pr-qr-empty" />}
        </div>
        <form className="pr-join" onSubmit={(e) => { e.preventDefault(); go() }}>
          <label className="pr-input">
            <svg viewBox="0 0 32 24" aria-hidden><rect x="1.5" y="3" width="29" height="18" rx="7" fill="none" stroke="currentColor" strokeWidth="2.2" /><circle cx="10" cy="12" r="1.8" fill="currentColor" /><circle cx="16" cy="12" r="1.8" fill="currentColor" /><circle cx="22" cy="12" r="1.8" fill="currentColor" /></svg>
            <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)); R.setErr('') }} placeholder="Досыңның коды" aria-label="Досыңның коды" autoComplete="off" spellCheck={false} />
          </label>
          <motion.button className="pr-go" whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} disabled={R.busy}>Қосылу<ChevronRight strokeWidth={2.6} /></motion.button>
        </form>
        <AnimatePresence>{R.err && <motion.p className="pr-err" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{R.err}{!R.demo && <button onClick={() => { R.startDemo(); location.hash = '/friends' }}>Демо доспен байқау</button>}</motion.p>}</AnimatePresence>
      </motion.section>
      {R.f && R.friend && <a href="#/friends" className="pr-back">← Бірге кеңістігіне оралу</a>}
    </div>
  )
}
const PR_CSS = `
.pr { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.pr-h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-14 * var(--u)) 0 0 calc(22 * var(--u)); }
.pr-card { position: relative; margin-top: calc(26 * var(--u)); height: calc(765 * var(--u)); border-radius: calc(44 * var(--u)); overflow: hidden;
  background: linear-gradient(180deg, #DDE7FF 0%, #E2F5FF 55%, #E6F6FF 100%); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-36 * var(--u)) rgba(60, 146, 190,.42), inset 0 1px 0 #fff; }
.pr-card > * { position: absolute; z-index: 1; } .pr-card > div:first-of-type { z-index: 0; }
.pr-cloud { border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.9), rgba(255,255,255,0)); pointer-events: none; z-index: 0 !important; }
.pr-head { left: 0; right: calc(400 * var(--u)); top: calc(42 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(22 * var(--u)); padding-left: calc(160 * var(--u)); }
.pr-head h2 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(62 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.pr-rays { display: grid; gap: calc(6 * var(--u)); } .pr-rays i { display: block; width: calc(36 * var(--u)); height: calc(5 * var(--u)); border-radius: 9px; background: #fff; box-shadow: 0 0 10px rgba(255,255,255,.9); }
.pr-rays.l i:nth-child(1) { transform: rotate(35deg) translateX(6px); } .pr-rays.l i:nth-child(3) { transform: rotate(-25deg); } .pr-rays.r i:nth-child(1) { transform: rotate(-35deg) translateX(-6px); } .pr-rays.r i:nth-child(3) { transform: rotate(25deg); }
.pr-code { left: calc(260 * var(--u)); top: calc(145 * var(--u)); width: calc(508 * var(--u)); height: calc(108 * var(--u)); border-radius: calc(30 * var(--u)); display: flex; align-items: center; padding: 0 calc(30 * var(--u)) 0 calc(52 * var(--u));
  background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(36 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.4); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.pr-code b { flex: 1; text-align: left; font-family: 'Onest', sans-serif; font-size: calc(74 * var(--u)); font-weight: 800; letter-spacing: .04em; color: #12242E; }
.pr-code i { width: 2px; height: calc(60 * var(--u)); background: #D0E3EE; margin: 0 calc(30 * var(--u)); }
.pr-code svg { width: calc(46 * var(--u)); height: calc(46 * var(--u)); color: #3FA8E3; }
.pr-qr { right: calc(36 * var(--u)); top: calc(82 * var(--u)); width: calc(280 * var(--u)); height: calc(318 * var(--u)); border-radius: calc(30 * var(--u)); display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: calc(28 * var(--u));
  background: rgba(255,255,255,.7); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(36 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.35); }
.pr-demo { position: absolute; top: calc(20 * var(--u)); height: calc(36 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-weight: 700; font-size: calc(22 * var(--u)); }
.pr-qr img, .pr-qr-empty { width: calc(214 * var(--u)); height: calc(214 * var(--u)); border-radius: calc(12 * var(--u)); image-rendering: pixelated; background: #fff; }
.pr-join { left: calc(54 * var(--u)); right: calc(52 * var(--u)); bottom: calc(44 * var(--u)); display: flex; gap: calc(24 * var(--u)); }
.pr-input { flex: 1; display: flex; align-items: center; gap: calc(26 * var(--u)); height: calc(86 * var(--u)); padding: 0 calc(34 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.82); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(14 * var(--u)) calc(30 * var(--u)) calc(-22 * var(--u)) rgba(60, 146, 190,.35); }
.pr-input svg { width: calc(44 * var(--u)); color: #3A5766; flex: none; }
.pr-input input { flex: 1; min-width: 0; background: none; border: 0; outline: none; font-size: calc(30 * var(--u)); color: #12242E; letter-spacing: .02em; } .pr-input input::placeholder { color: #687D88; letter-spacing: 0; }
.pr-input:focus-within { box-shadow: 0 0 0 3px rgba(92, 195, 255,.35); }
.pr-go { width: calc(285 * var(--u)); height: calc(84 * var(--u)); border-radius: calc(28 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(20 * var(--u)); color: #fff; font-size: calc(32 * var(--u)); font-weight: 600;
  background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7), inset 0 1px 0 rgba(255,255,255,.35); }
.pr-go svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.pr-err { left: calc(54 * var(--u)); bottom: calc(140 * var(--u)); display: flex; gap: 12px; align-items: center; padding: 8px 14px; border-radius: 14px; background: rgba(255,240,244,.92); color: #C2264D; font-size: calc(19 * var(--u)); font-weight: 600; }
.pr-err button { color: #2F95CF; text-decoration: underline; }
.pr-back { display: inline-block; margin: 14px 0 0 22px; color: #2F95CF; font-weight: 600; }
@media (max-width: 1023px) {
  .pr { --u: 1px; }
  .pr-h1 { font-size: 30px; margin: 4px 0 0; }
  .pr-card { height: 640px; margin-top: 14px; border-radius: 28px; }
  .pr-head { right: 0; top: 18px; padding: 0; gap: 8px; } .pr-head h2 { font-size: 26px; } .pr-rays i { width: 18px; height: 3px; }
  .pr-code { left: 50%; transform: translateX(-50%); top: 64px; width: min(300px, 86%); height: 66px; border-radius: 20px; padding: 0 16px 0 22px; } .pr-code b { font-size: 34px; } .pr-code i { height: 34px; margin: 0 14px; } .pr-code svg { width: 26px; height: 26px; }
  .pr-qr { right: auto; left: 50%; transform: translateX(-50%); top: auto; bottom: 150px; width: 140px; height: 150px; padding-bottom: 12px; border-radius: 20px; } .pr-qr img, .pr-qr-empty { width: 104px; height: 104px; } .pr-demo { top: 6px; height: 22px; font-size: 12px; padding: 0 10px; }
  .pr-join { left: 12px; right: 12px; bottom: 14px; flex-direction: column; gap: 10px; } .pr-input { height: 56px; border-radius: 18px; padding: 0 16px; gap: 12px; } .pr-input svg { width: 28px; } .pr-input input { font-size: 17px; }
  .pr-go { width: 100%; height: 54px; border-radius: 18px; font-size: 18px; } .pr-go svg { width: 20px; height: 20px; }
  .pr-err { left: 12px; right: 12px; bottom: 136px; font-size: 13px; flex-wrap: wrap; }
}
`

// ================= 25: Шолу =================
const CARDS = [
  { to: 'chat', t: 'Чат', icon: () => <ChatBubbles scale={0.95} /> },
  { to: 'talk', t: 'Сұхбат', icon: () => <Microphone scale={0.6} position-y={-0.38} /> },
  { to: 'games', t: 'Бірге ойындар', icon: () => <group rotation-x={0.35}><Gamepad scale={1.05} marks /><Sparkle position={[0.25, 0.75, 0.2]} scale={0.18} color="#FFD45E" /></group> },
  { to: 'pet', t: 'Ортақ My Pet', icon: () => <group position-y={-0.95} scale={0.66}><Robot pose="sit" face="happy" shadow={false} look={false} /></group> },
  { to: 'jar', t: 'Көңіл‑күй құтысы', icon: () => <Jar scale={0.82} position-y={-0.1} /> },
  { to: 'time', t: 'Бірге уақыт', icon: () => <Cal3D scale={0.95} rotation={[0.1, 0.35, 0]} /> },
]
function Overview({ R }) {
  const { s, reward } = useApp()
  const [jump, setJump] = useState(0)
  const [hearts, setHearts] = useState([])
  const [pick, setPick] = useState(false)
  const me = R.me, fr = R.friend
  const sendHeart = () => {
    R.send('hug', { kind: '💜' }); setJump(j => j + 1); chime('ok'); haptic(12)
    const id = Date.now(); setHearts(h => [...h, id]); setTimeout(() => setHearts(h => h.filter(x => x !== id)), 1600)
    reward?.({ xp: 2, reason: 'Досыңа жүрек жібердің' })
  }
  const setStatus = (k) => { R.send('status', { icon: k, text: STATUS[k][1] }); setPick(false); uiSound('pop') }
  return (
    <div className="ov">
      <style>{OV_CSS}</style>
      <div className="ov-top">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Бірге</motion.h1>
        <span className={`ov-online ${fr?.online === false ? 'off' : ''}`}><i />{fr ? 'Досың қосылды' : 'Досыңды күтудеміз'}</span>
        <a href="#/friends/invite" className="ov-invite" onClick={() => uiSound('tap')}>Шақыру коды</a>
      </div>
      <motion.section className="ov-banner" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <span className="ov-cloud" style={{ left: '44%', bottom: '-30%', width: '30%', height: '70%' }} /><span className="ov-cloud" style={{ right: '0%', top: '-20%', width: '24%', height: '60%' }} />
        <div className="ov-person">
          <Avatar name={me?.name || s.profile.name} size={128} variant={1} />
          <div><b>{me?.name || s.profile.name}</b>
            <button className="ov-status" onClick={() => setPick(p => !p)} aria-expanded={pick}>{(() => { const [I, t] = STATUS[me?.status?.icon] || STATUS.smile; return <><I strokeWidth={2} />{me?.status?.text || t}</> })()}</button>
            <AnimatePresence>{pick && (
              <motion.div className="ov-pick" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                {Object.entries(STATUS).map(([k, [I, t]]) => <button key={k} onClick={() => setStatus(k)}><I strokeWidth={2} />{t}{me?.status?.icon === k && <Check className="ok" strokeWidth={3} />}</button>)}
              </motion.div>)}</AnimatePresence>
          </div>
        </div>
        <i className="ov-div" />
        <div className="ov-person">
          <Avatar name={fr?.name || 'Дос'} size={128} boy={fr?.boy ?? true} variant={1} />
          <div><b>{fr?.name || '…'}</b>
            <span className="ov-status fr">{(() => { const [I, t] = STATUS[fr?.status?.icon] || STATUS.bolt; return <><I strokeWidth={2} className="bolt" />{fr?.status?.text || t}</> })()}</span>
          </div>
        </div>
        <motion.button className="ov-heart" onClick={sendHeart} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><Heart strokeWidth={2.2} />Жүрек жіберу</motion.button>
        <AnimatePresence>{hearts.map(id => <motion.span key={id} className="ov-fly" initial={{ opacity: 0, y: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 0], y: -110, scale: 1.2 }} transition={{ duration: 1.5 }}>💜</motion.span>)}</AnimatePresence>
      </motion.section>
      <Slot className="ov-bot" camera={{ position: [0, 1.4, 5.5], fov: 30 }} target={[0, 1.3, 0]} label="Робот қолымен жүрек жасап тұр">
        <Robot pose="heartHands" face="happy" shadow={false} jumpKey={jump} onPoke={sendHeart} />
      </Slot>
      <div className="ov-tabs"><TogetherTabs active="" /></div>
      <div className="ov-grid">
        {CARDS.map((c, i) => (
          <motion.a key={c.to} href={'#/friends/' + c.to} className="ov-card" onClick={() => uiSound('tap')} initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }} whileHover={{ y: -4 }}>
            <Slot className="ov-ic" camera={{ position: [0, 0.15, 4.2], fov: 30 }} target={[0, 0, 0]} label={c.t}>{c.icon()}</Slot>
            <i className="ov-cdiv" />
            <b>{c.t}</b>
            <ChevronRight className="ov-chev" strokeWidth={2.4} />
          </motion.a>
        ))}
      </div>
      <button className="ov-leave" onClick={() => { if (confirm('Бөлмеден шығасың ба? Код арқылы қайта қосыла аласың.')) R.leave() }}><LogOut strokeWidth={2} />Бөлмеден шығу</button>
    </div>
  )
}
const OV_CSS = `
.ov { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; }
.ov-top { display: flex; align-items: center; gap: calc(28 * var(--u)); margin: calc(-22 * var(--u)) 0 0 calc(18 * var(--u)); }
.ov-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: 0; }
.ov-online { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: 999px; background: #DDF7E8; color: #1E6B44; font-size: calc(22 * var(--u)); font-weight: 500; }
.ov-online i { width: calc(14 * var(--u)); height: calc(14 * var(--u)); border-radius: 50%; background: #22C55E; box-shadow: 0 0 0 3px rgba(34,197,94,.2); } .ov-online.off { background: #EEF4F8; color: #687D88; } .ov-online.off i { background: #B2C2CC; box-shadow: none; }
.ov-invite { margin-left: calc(6 * var(--u)); font-size: calc(18 * var(--u)); color: #3FA8E3; font-weight: 600; opacity: .8; }
.ov-banner { position: relative; height: calc(192 * var(--u)); margin-top: calc(22 * var(--u)); border-radius: calc(38 * var(--u)); display: flex; align-items: center; padding: 0 calc(22 * var(--u)) 0 calc(34 * var(--u));
  background: linear-gradient(100deg, rgba(255,255,255,.8), rgba(232, 249, 255,.75) 50%, rgba(214,226,255,.8)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.4), inset 0 1px 0 #fff; }
.ov-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); pointer-events: none; }
.ov-person { position: relative; display: flex; align-items: center; gap: calc(16 * var(--u)); }
.ov-person b { display: block; font-family: 'Onest', sans-serif; font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; }
.ov-status { margin-top: calc(10 * var(--u)); display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: 999px; background: rgba(230, 246, 255,.9); color: #273B46; font-size: calc(20 * var(--u)); white-space: nowrap; }
.ov-status svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #46B1F0; } .ov-status.fr { background: rgba(224,238,255,.95); } .ov-status .bolt { color: #2F7BFF; fill: #2F7BFF; }
button.ov-status:hover { background: #D9F1FF; }
.ov-pick { position: absolute; left: calc(140 * var(--u)); top: 100%; z-index: 45; width: 250px; padding: 6px; border-radius: 16px; background: rgba(255,255,255,.96); box-shadow: 0 20px 44px -18px rgba(40, 117, 160,.45); }
.ov-pick button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 10px; border-radius: 10px; font-size: 14px; font-weight: 600; color: #273B46; } .ov-pick button:hover { background: #EDF8FF; } .ov-pick svg { width: 18px; height: 18px; color: #46B1F0; } .ov-pick .ok { margin-left: auto; color: #22A060; }
.ov-div { width: 2px; height: calc(70 * var(--u)); background: #CCE0EC; margin: 0 calc(30 * var(--u)); }
.ov-heart { position: absolute; right: calc(22 * var(--u)); top: calc(96 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; gap: calc(14 * var(--u)); color: #fff; font-size: calc(23 * var(--u)); font-weight: 500;
  background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(47, 157, 224,.7); }
.ov-heart svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.ov-fly { position: absolute; right: calc(130 * var(--u)); top: calc(70 * var(--u)); font-size: 30px; pointer-events: none; }
.ov-bot { position: absolute; left: calc(730 * var(--u)); top: calc(-46 * var(--u)); width: calc(320 * var(--u)); height: calc(312 * var(--u)); }
.ov-tabs { margin-top: calc(26 * var(--u)); }
.ov-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(20 * var(--u)) calc(16 * var(--u)); margin-top: calc(22 * var(--u)); }
.ov-card { position: relative; height: calc(206 * var(--u)); border-radius: calc(36 * var(--u)); display: flex; align-items: center; padding: 0 calc(30 * var(--u)) 0 calc(16 * var(--u));
  background: linear-gradient(180deg, rgba(255,255,255,.85), rgba(243, 250, 255,.72)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(44 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.42), inset 0 1px 0 #fff; }
.ov-card:hover { box-shadow: 0 calc(26 * var(--u)) calc(50 * var(--u)) calc(-28 * var(--u)) rgba(60, 146, 190,.55), inset 0 1px 0 #fff; }
.ov-ic { width: calc(186 * var(--u)); height: calc(190 * var(--u)); flex: none; }
.ov-cdiv { width: 2px; height: calc(66 * var(--u)); background: #D3E5F0; margin: 0 calc(20 * var(--u)) 0 calc(4 * var(--u)); }
.ov-card b { flex: 1; font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; line-height: 1.12; letter-spacing: -0.02em; }
.ov-chev { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #3FA8E3; }
.ov-leave { display: inline-flex; align-items: center; gap: 8px; margin: 18px 0 0 6px; font-size: 13px; color: #859AA6; } .ov-leave svg { width: 15px; height: 15px; }
@media (max-width: 1023px) {
  .ov { --u: 1px; }
  .ov-top { margin: 4px 0 0; gap: 10px; flex-wrap: wrap; } .ov-top h1 { font-size: 30px; } .ov-online { height: 28px; font-size: 13px; padding: 0 10px; } .ov-invite { margin-right: 0; font-size: 13px; }
  .ov-banner { height: auto; flex-wrap: wrap; padding: 16px; gap: 12px; border-radius: 26px; margin-top: 12px; }
  .ov-person { gap: 10px; } .ov-person > span { width: 64px !important; height: 64px !important; } .ov-person svg[viewBox="0 0 100 100"] { width: 64px; height: 64px; }
  .ov-person b { font-size: 18px; } .ov-status { height: 28px; font-size: 12px; padding: 0 10px; margin-top: 4px; } .ov-status svg { width: 15px; height: 15px; }
  .ov-div { display: none; } .ov-heart { position: static; width: 100%; justify-content: center; height: 46px; font-size: 16px; } .ov-heart svg { width: 20px; height: 20px; }
  .ov-pick { left: 0; }
  .ov-bot { display: none; }
  .ov-tabs { margin-top: 14px; }
  .ov-grid { grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
  .ov-card { flex-direction: column; justify-content: center; height: 170px; padding: 10px; border-radius: 22px; text-align: center; } .ov-ic { width: 100%; height: 100px; } .ov-cdiv, .ov-chev { display: none; } .ov-card b { font-size: 16px; flex: none; margin-top: 4px; }
}
`

// Екі достың «жұп» белгісі (ортақ питомец, құты беттері)
export function PairChip({ R, className = '' }) {
  const { s } = useApp()
  const fr = R.friend
  return (
    <div className={`tg-pair ${className}`}>
      <style>{PAIR_CSS}</style>
      <span className="tg-pp"><Avatar boy={s.profile.gender === "boy"} name={s.profile.name} size={108} variant={1} /><span><b>{s.profile.name}</b><i className="on" /></span></span>
      <span className="tg-link" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg></span>
      <span className="tg-pp"><Avatar name={fr?.name} boy={fr?.boy ?? true} size={108} variant={1} /><span><b>{fr?.name}</b><i className={fr?.online === false ? '' : 'on'} /></span></span>
    </div>
  )
}
const PAIR_CSS = `
.tg-pair { display: flex; align-items: center; justify-content: center; gap: calc(40 * var(--u)); height: calc(118 * var(--u)); padding: 0 calc(40 * var(--u)); border-radius: calc(36 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(14 * var(--u)) calc(34 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.3); }
.tg-pp { display: flex; align-items: center; gap: calc(20 * var(--u)); }
.tg-pp b { display: block; font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; }
.tg-pp i { display: block; width: calc(16 * var(--u)); height: calc(16 * var(--u)); margin-top: calc(10 * var(--u)); border-radius: 50%; background: #B2C2CC; } .tg-pp i.on { background: #22C55E; }
.tg-link { width: calc(64 * var(--u)); height: calc(64 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(216, 241, 255,.9); color: #3FA8E3; } .tg-link svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
@media (max-width: 1023px) { .tg-pair { height: 70px; gap: 12px; padding: 0 12px; border-radius: 22px; } .tg-pp { gap: 8px; } .tg-pp > span:first-child { width: 48px !important; height: 48px !important; } .tg-pp svg[viewBox="0 0 100 100"] { width: 48px; height: 48px; } .tg-pp b { font-size: 16px; } .tg-pp i { width: 10px; height: 10px; margin-top: 4px; } .tg-link { width: 38px; height: 38px; } .tg-link svg { width: 18px; height: 18px; } }
`
