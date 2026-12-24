// 58-блок: AI Role Play (12-eq-games-05) — 3D сынып: терезе, сөре, глобус, тақта, парталар, ноутбук,
// алдыңғы жоспарда роботтың иығы, қарсы отырған сыныптас. Кейіпкердің көңіл күйі сенің сөзіңе қарай өзгереді.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronDown, Pencil, Send, Mic, Volume2, VolumeX, Maximize2, Minimize2, Lightbulb, Users, Flag, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { ROLEPLAYS } from '../data/content'
import { fits } from './Quests'
import { localRole, POLITE } from './AiGames'
import { api } from '../lib/api'
import { speak } from '../lib/voice'
import { uiSound, chime, fireworks } from '../lib/fx'
import { detectRisk } from '../../shared/safety.js'
import { Avatar } from '../components/ui'
import Markdown from '../components/Markdown'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Kid } from '../three/library/Coop3D'
import { Laptop } from '../three/library/Settings3D'
import { Notebook } from '../three/library/Diary3D'
import { HangingPlant, canvasTex } from '../three/library/PetRoom3D'
import { memo, toy, slab } from '../three/library/materials'

const ROLE_KK = { classmate: 'Сыныптас', teacher: 'Мұғалім', friend: 'Дос', leader: 'Топ жетекшісі', parent: 'Ата-ана', colleague: 'Әріптес' }
const FIRST_SHORT = { classmate: 'Топтық жұмысты қалай бөлісеміз?' }

const boardTex = () => canvasTex('chalkboard', 512, 320, (g, w, h) => {
  g.fillStyle = '#2F4A4A'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 5
  g.strokeRect(150, 70, 210, 150); [[210, 140], [255, 125], [300, 140]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, y + 55, 30, Math.PI, 0); g.stroke() })
  ;[[400, 90, '#FFE38A'], [430, 160, '#FFB3D6'], [380, 220, '#FFE38A']].forEach(([x, y, c]) => { g.fillStyle = c; g.fillRect(x, y, 56, 56) })
})
function Globe(p) { return <group {...p}><mesh position-y={0.55}><sphereGeometry args={[0.42, 32, 24]} /><meshStandardMaterial color="#5FA8E8" roughness={0.4} /></mesh><mesh position-y={0.55} rotation-z={0.4}><torusGeometry args={[0.5, 0.025, 8, 40, Math.PI * 1.4]} /><meshStandardMaterial color="#C9A04A" metalness={0.6} roughness={0.3} /></mesh><mesh position-y={0.06} material={toy('#C9A04A', { metalness: 0.6, roughness: 0.3 })}><cylinderGeometry args={[0.2, 0.26, 0.12, 20]} /></mesh></group> }
function Desk(p) { return <group {...p}><mesh position-y={1.0} geometry={slab(3.2, 0.12, 1.6, 0.06, 0.03)} material={toy('#EDE3D6', { roughness: 0.5 })} />{[-1.4, 1.4].map(x => <mesh key={x} position={[x, 0.5, 0]} material={toy('#9CB4C4')}><boxGeometry args={[0.08, 1.0, 1.4]} /></mesh>)}</group> }
function Classroom({ mood, onPoke }) {
  return (
    <>
      <directionalLight position={[-6, 6, 4]} intensity={1.0} color="#FFF4E0" />
      <mesh position={[0, 3.5, -5]}><planeGeometry args={[20, 9]} /><meshStandardMaterial color="#D3E3EE" roughness={0.95} /></mesh>
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[20, 16]} /><meshStandardMaterial color="#BBCDDB" roughness={0.8} /></mesh>
      <group position={[-5.5, 3.4, -4.9]}>{[-1, 0, 1].map(i => <mesh key={i} position-x={i * 1.25}><planeGeometry args={[1.15, 4.2]} /><meshBasicMaterial color="#D4F0C8" /></mesh>)}{[-1.9, -0.62, 0.62, 1.9].map(x => <mesh key={x} position-x={x}><boxGeometry args={[0.1, 4.3, 0.12]} /><meshStandardMaterial color="#8FB3C8" /></mesh>)}</group>
      <mesh position={[3.2, 3.6, -4.9]} geometry={slab(4.2, 2.6, 0.1, 0.06, 0.02)} material={toy('#8A6248')} />
      <mesh position={[3.2, 3.6, -4.83]}><planeGeometry args={[3.9, 2.35]} /><meshStandardMaterial map={boardTex()} roughness={0.9} /></mesh>
      <group position={[-1.2, 0, -4.4]}>{[1.2, 2.2, 3.2].map(y => <mesh key={y} position-y={y} geometry={slab(2.2, 0.08, 0.5, 0.02, 0.01)} material={toy('#6CAED8')} />)}{Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[-0.9 + (i % 6) * 0.34, 1.52 + Math.floor(i / 6) * 1.0, 0]} material={toy(['#66BBF0', '#9CD5F8', '#5FA8E8', '#FFB3D6'][i % 4])}><boxGeometry args={[0.24, 0.55, 0.36]} /></mesh>)}<Globe position={[0.3, 3.24, 0]} scale={0.9} /></group>
      <HangingPlant position={[-2.6, 6, -4]} scale={2.2} />
      {[[-4, -2.4, '#A0D4F5', true], [5.6, -1.8, '#E7A8C8', true]].map(([x, z, c, g], i) => <group key={i}><Desk position={[x, 0, z - 0.6]} scale={0.8} /><Kid girl={g} pad={false} top={c} position={[x, 1.4, z - 1.4]} rotation-y={0.4 - i * 0.8} scale={0.7} /></group>)}
      <Desk position={[0.8, 0, 0.3]} />
      <Kid girl={false} pad={false} mood={mood} position={[0.8, 1.75, -0.6]} scale={1.25} onClick={onPoke} />
      <Laptop position={[1.9, 1.08, 0.5]} rotation-y={-0.6} scale={1.1} />
      <Notebook position={[0.2, 1.12, 0.6]} rotation={[-Math.PI / 2 + 0.1, 0, 0.3]} scale={1.2} />
      {[0, 1].map(i => <mesh key={i} position={[2.6, 1.15 + i * 0.16, 1.3]} rotation-y={0.2 * i} geometry={slab(1.0, 0.15, 0.7, 0.03, 0.01)} material={toy(['#8FD0EA', '#9CD5F8'][i])} />)}
      <group position={[-3.3, -0.5, 4.4]} rotation-y={2.6}><Robot pose="stand" face="happy" shadow={false} look={false} scale={1.35} /></group>
    </>
  )
}

export default function RolePlay3D() {
  const { s, reward, unlock } = useApp()
  const list = useMemo(() => ROLEPLAYS.filter(r => fits(r.a, s.profile.age)), [s.profile.age])
  const [sc, setSc] = useState(list[0])
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [tip, setTip] = useState('Алдымен оның ойын сұра.')
  const [mood, setMood] = useState('sad')
  const [menu, setMenu] = useState(false)
  const [voice, setVoice] = useState(true)
  const [full, setFull] = useState(false)
  const [rec, setRec] = useState(false)
  const box = useRef(null), end = useRef(null)
  const first = FIRST_SHORT[sc.role] || sc.first
  useEffect(() => { setMsgs([{ role: 'assistant', text: first }]); setTip('Алдымен оның ойын сұра.'); setMood('sad'); if (voice) speak(first) }, [sc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, busy])
  const send = async (finish = false) => {
    const t = finish ? 'аяқтау' : text.trim()
    if (!t || busy) return
    if (detectRisk(t).level === 'high') setTip('Қиын болса, 150 сенім телефонына хабарлас — сен жалғыз емессің 💜')
    setText(''); uiSound('pop')
    const next = [...msgs, { role: 'user', text: t }]
    setMsgs(next); setBusy(true)
    let reply
    try { const r = await Promise.race([api('/api/chat', { bot: 'roleplay', role: sc.role, scenario: sc.scenario, text: t, history: msgs, age: s.profile.age, name: s.profile.name }), new Promise((_, j) => setTimeout(() => j(new Error('t')), 12000))]); reply = r.reply }
    catch {
      if (finish) { const user = next.filter(m => m.role === 'user' && m.text !== 'аяқтау'); const p = user.filter(m => POLITE.test(m.text)).length; reply = `**Қорытынды** 🎭\n- Хабарламалар: ${user.length}\n- Сыпайы, эмпатиялық жауаптар: ${p}\n\n💡 Сезімді атап, нақты шешім ұсын.` }
      else reply = localRole(t, next.length)
    }
    const [body, adv] = reply.split('💡')
    setMsgs(m => [...m, { role: 'assistant', text: body.trim() }])
    if (adv) setTip(adv.replace(/^\s*Кеңес:\s*/, '').trim())
    setMood(POLITE.test(t) ? 'happy' : /ақымақ|жынды|сен кінәлі/i.test(t) ? 'sad' : mood)
    setBusy(false)
    if (voice) speak(body.slice(0, 280))
    if (finish) { reward({ xp: 40, coins: 15, reason: 'Рөлдік ойын' }); unlock('roleplay'); fireworks(); chime('win') }
  }
  const dictate = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { setTip('Бұл браузер дауыспен жазуды қолдамайды — мәтінмен жаз.'); return }
    const r = new SR(); r.lang = 'kk-KZ'; r.interimResults = false
    r.onresult = (e) => setText(t => (t ? t + ' ' : '') + e.results[0][0].transcript); r.onend = () => setRec(false)
    setRec(true); r.start()
  }
  const toggleFull = async () => { try { if (!document.fullscreenElement) { await box.current.requestFullscreen(); setFull(true) } else { await document.exitFullscreen(); setFull(false) } } catch { setFull(f => !f) } }
  return (
    <div className="rp">
      <style>{CSS}</style>
      <a href="#/games" className="rp-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="rp-top"><h1>AI Role Play</h1>{s.profile.demo && <span>ДЕМО</span>}</div>
      <div className="rp-grid">
        <motion.section ref={box} className="rp-stage" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <CardScene camera={{ position: [-1.0, 3.3, 8.6], fov: 40 }} target={[0.6, 2.2, -0.6]} lights={{ intensity: 0.85, env: 0.55 }} label={`Сыныпта ${ROLE_KK[sc.role]} сенімен сөйлесіп отыр`}>
            <Classroom mood={mood} onPoke={() => speak(msgs.filter(m => m.role === 'assistant').at(-1)?.text || first)} />
          </CardScene>
          <div className="rp-ctl">
            <button className={rec ? 'on' : ''} onClick={dictate} aria-label="Дауыспен жазу"><Mic strokeWidth={2} /></button>
            <button onClick={() => { setVoice(v => !v); uiSound('tap') }} aria-label={voice ? 'Дыбысты өшіру' : 'Дыбысты қосу'}>{voice ? <Volume2 strokeWidth={2} /> : <VolumeX strokeWidth={2} />}</button>
            <button onClick={toggleFull} aria-label="Толық экран">{full ? <Minimize2 strokeWidth={2} /> : <Maximize2 strokeWidth={2} />}</button>
          </div>
        </motion.section>
        <div className="rp-side">
          <section className="rp-chat">
            <div className="rp-ch">
              <span className="rp-ri"><Users strokeWidth={2} /></span>
              <button className="rp-who" onClick={() => setMenu(m => !m)} aria-expanded={menu}>{ROLE_KK[sc.role]}<ChevronDown strokeWidth={2.4} /></button>
              <button className="rp-end" onClick={() => send(true)} disabled={busy || msgs.length < 3}><Flag strokeWidth={2} />Аяқтау</button>
              <AnimatePresence>{menu && <motion.div className="rp-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{list.map(r => <button key={r.id} onClick={() => { setSc(r); setMenu(false) }}><span>{r.icon}</span><div><b>{r.title}</b><small>{ROLE_KK[r.role]}</small></div>{sc.id === r.id && <Check strokeWidth={3} />}</button>)}</motion.div>}</AnimatePresence>
            </div>
            <div className="rp-msgs">
              {msgs.map((m, i) => (
                <motion.div key={i} className={`rp-m ${m.role === 'user' ? 'me' : ''}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  {m.role !== 'user' && <Avatar name="Әли" boy size={56} variant={1} />}
                  <div className="rp-b">{m.role === 'user' ? m.text : <Markdown text={m.text} />}</div>
                </motion.div>
              ))}
              {busy && <div className="rp-m"><Avatar name="Әли" boy size={56} variant={1} /><div className="rp-b rp-typing"><i /><i /><i /></div></div>}
              <div ref={end} />
            </div>
            <form className="rp-in" onSubmit={(e) => { e.preventDefault(); send() }}>
              <label><Pencil strokeWidth={2} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Жауабыңды жаз" aria-label="Жауабың" maxLength={400} /></label>
              <button disabled={!text.trim() || busy}><Send strokeWidth={2.2} />Жіберу</button>
            </form>
          </section>
          <section className="rp-tip">
            <h3><span><Lightbulb strokeWidth={2} /></span>Кеңес</h3>
            <motion.p key={tip} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>{tip}</motion.p>
            <Slot className="rp-bot" camera={{ position: [0, 1.45, 4.6], fov: 30 }} target={[0, 1.35, 0]} label="Робот кеңес беріп тұр"><group rotation-y={-0.4}><Robot pose="teach" face="joy" shadow={false} /></group></Slot>
          </section>
        </div>
      </div>
    </div>
  )
}

const CSS = `
.rp { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.rp-back { display: flex; width: fit-content; align-items: center; gap: calc(12 * var(--u)); margin: calc(-62 * var(--u)) 0 0 calc(14 * var(--u)); font-size: calc(21 * var(--u)); color: #2F95CF; } .rp-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.rp-top { display: flex; align-items: center; gap: calc(18 * var(--u)); margin: calc(14 * var(--u)) 0 0 calc(22 * var(--u)); } .rp-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(54 * var(--u)); color: #12242E; margin: 0; } .rp-top span { height: calc(40 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-weight: 600; font-size: calc(22 * var(--u)); }
.rp-grid { display: grid; grid-template-columns: calc(724 * var(--u)) minmax(0, 1fr); gap: calc(16 * var(--u)); margin-top: calc(22 * var(--u)); }
.rp-stage { position: relative; height: calc(712 * var(--u)); border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #E0EDF5, #CFE2EF); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.42); }
.rp-stage:fullscreen { border-radius: 0; }
.rp-ctl { position: absolute; z-index: 2; left: 50%; bottom: calc(18 * var(--u)); transform: translateX(-50%); display: flex; gap: calc(34 * var(--u)); }
.rp-ctl button { width: calc(68 * var(--u)); height: calc(68 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.4); border: 2px solid rgba(255,255,255,.9); color: #fff; backdrop-filter: blur(8px); } .rp-ctl button.on { background: #FF5F8F; } .rp-ctl svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.rp-side { display: flex; flex-direction: column; gap: calc(22 * var(--u)); }
.rp-chat { position: relative; height: calc(430 * var(--u)); padding: calc(20 * var(--u)) calc(14 * var(--u)) calc(14 * var(--u)) calc(16 * var(--u)); border-radius: calc(34 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); display: flex; flex-direction: column; }
.rp-ch { position: relative; display: flex; align-items: center; gap: calc(16 * var(--u)); padding: 0 calc(14 * var(--u)); }
.rp-ri { width: calc(56 * var(--u)); height: calc(56 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #8BD0FA, #5CB9F0); } .rp-ri svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.rp-who { display: inline-flex; align-items: center; gap: 8px; font-family: 'Onest', sans-serif; font-size: calc(34 * var(--u)); font-weight: 800; color: #12242E; } .rp-who svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #3FA8E3; }
.rp-end { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; height: calc(40 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: 999px; background: #E6F5FF; color: #2F95CF; font-size: calc(17 * var(--u)); font-weight: 600; } .rp-end:disabled { opacity: .5; } .rp-end svg { width: calc(18 * var(--u)); height: calc(18 * var(--u)); }
.rp-menu { position: absolute; left: calc(70 * var(--u)); top: calc(100% + 6px); z-index: 10; width: 280px; padding: 6px; border-radius: 16px; background: #fff; box-shadow: 0 18px 40px -16px rgba(40, 117, 160,.45); }
.rp-menu button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 10px; border-radius: 10px; text-align: left; } .rp-menu button:hover { background: #EDF8FF; } .rp-menu span { font-size: 22px; } .rp-menu b { display: block; font-size: 14px; color: #273B46; } .rp-menu small { font-size: 12px; color: #859AA6; } .rp-menu svg { margin-left: auto; width: 16px; height: 16px; color: #22A060; }
.rp-msgs { flex: 1; overflow-y: auto; margin-top: calc(14 * var(--u)); padding: calc(18 * var(--u)) calc(14 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.65); display: flex; flex-direction: column; gap: calc(14 * var(--u)); }
.rp-m { display: flex; align-items: flex-start; gap: calc(14 * var(--u)); } .rp-m.me { justify-content: flex-end; } .rp-m > span { width: calc(74 * var(--u)) !important; height: calc(74 * var(--u)) !important; flex: none; } .rp-m svg[viewBox="0 0 100 100"] { width: calc(74 * var(--u)); height: calc(74 * var(--u)); }
.rp-b { max-width: 80%; padding: calc(14 * var(--u)) calc(22 * var(--u)); border-radius: calc(24 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u)) calc(6 * var(--u)); background: #E0F3FF; font-size: calc(23 * var(--u)); color: #12242E; line-height: 1.35; } .rp-m.me .rp-b { color: #fff; background: linear-gradient(180deg, #62C3FF, #35A4E8); border-radius: calc(24 * var(--u)) calc(24 * var(--u)) calc(6 * var(--u)) calc(24 * var(--u)); }
.rp-typing { display: flex; gap: 5px; } .rp-typing i { width: 8px; height: 8px; border-radius: 50%; background: #66BBF0; animation: rpDot 1s infinite; } .rp-typing i:nth-child(2) { animation-delay: .15s; } .rp-typing i:nth-child(3) { animation-delay: .3s; } @keyframes rpDot { 50% { transform: translateY(-4px); opacity: .5 } }
.rp-in { display: flex; gap: calc(14 * var(--u)); margin-top: calc(18 * var(--u)); } .rp-in label { flex: 1; min-width: 0; display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(62 * var(--u)); padding: 0 calc(20 * var(--u)); border-radius: calc(20 * var(--u)); background: rgba(255,255,255,.92); border: 1.5px solid #D6E6F0; } .rp-in label svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); color: #355566; }
.rp-in input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font-size: calc(21 * var(--u)); color: #12242E; } .rp-in button { flex-shrink: 0; display: inline-flex; align-items: center; gap: 10px; height: calc(56 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: calc(16 * var(--u)); color: #fff; font-size: calc(21 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .rp-in button:disabled { opacity: .6; } .rp-in button svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.rp-tip { position: relative; flex: 1; padding: calc(26 * var(--u)) calc(22 * var(--u)); border-radius: calc(34 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); overflow: hidden; }
.rp-tip h3 { display: flex; align-items: center; gap: calc(16 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; margin: 0; } .rp-tip h3 span { width: calc(54 * var(--u)); height: calc(54 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #8BD0FA, #5CB9F0); } .rp-tip h3 svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.rp-tip p { position: relative; z-index: 1; max-width: calc(300 * var(--u)); margin: calc(22 * var(--u)) 0 0; padding: calc(16 * var(--u)) calc(22 * var(--u)); border-radius: calc(24 * var(--u)); background: rgba(255,255,255,.9); font-size: calc(21 * var(--u)); color: #12242E; line-height: 1.35; }
.rp-bot { position: absolute; right: calc(6 * var(--u)); bottom: 0; width: calc(200 * var(--u)); height: calc(230 * var(--u)); }
@media (max-width: 1023px) {
  .rp { --u: 1px; } .rp-back { margin: 4px 0 0; font-size: 14px; } .rp-top { margin: 8px 0 0; } .rp-top h1 { font-size: 26px; } .rp-top span { height: 26px; font-size: 12px; }
  .rp-grid { grid-template-columns: minmax(0, 1fr); gap: 12px; margin-top: 12px; } .rp-stage { height: 320px; border-radius: 24px; } .rp-ctl { gap: 12px; bottom: 10px; } .rp-ctl button { width: 44px; height: 44px; } .rp-ctl svg { width: 20px; height: 20px; }
  .rp-chat { height: 440px; padding: 12px; border-radius: 24px; } .rp-ri { width: 38px; height: 38px; } .rp-ri svg { width: 20px; height: 20px; } .rp-who { font-size: 20px; } .rp-end { height: 32px; font-size: 12px; }
  .rp-m > span { width: 40px !important; height: 40px !important; } .rp-m svg[viewBox="0 0 100 100"] { width: 40px; height: 40px; } .rp-b { font-size: 14px; padding: 10px 12px; } .rp-in label { height: 46px; } .rp-in label svg { width: 18px; height: 18px; } .rp-in input { font-size: 15px; } .rp-in button { height: 46px; font-size: 14px; padding: 0 12px; } .rp-in button svg { width: 18px; height: 18px; }
  .rp-tip { padding: 14px; border-radius: 24px; min-height: 180px; } .rp-tip h3 { font-size: 20px; } .rp-tip h3 span { width: 36px; height: 36px; } .rp-tip p { font-size: 14px; max-width: 62%; } .rp-bot { width: 130px; height: 170px; }
}
`
