import { API_BASE, api } from '../lib/api'
import { peekSupport, clearSupport, supportOpener, SUPPORT_CHIPS, moodLabel } from '../data/moodModes'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Flag } from 'lucide-react'
import { Send, Mic, Volume2, VolumeX, Trash2, ShieldCheck, Square, Copy, Check, Wind, BellRing, Sparkles, Paperclip, Play, ClipboardList, ChevronLeft, Footprints, BedDouble, ChevronRight, X } from 'lucide-react'
import { Avatar } from '../components/ui'
import BotFace from '../components/BotFace'
import { Slot } from '../three/library/Stage'
import { StudyBot, PulseBot, HeartBot } from '../three/library/BotKits'
import { HeartPulse, Sneaker, CalmOrb, Float as Float3 } from '../three/library/Props'
import { ArrowLeft, Pause, Heart, Users, Plus, Smile, Phone, ShieldCheck as Shield2 } from 'lucide-react'
import { HELPLINES } from '../../shared/safety.js'
import { Modal } from '../components/ui'
import { useApp, uid } from '../lib/store'
import { Card, IconTile, SourceBadge, CrisisCard, Button, Tooltip } from '../components/ui'
import Markdown from '../components/Markdown'
import { speak, stopSpeaking, onSpeaking, browserRecognizer, startRecording, prewarm } from '../lib/voice'
import { executeVoiceAction } from '../components/VoiceCommander'
import { detectRisk, crisisReply } from '../../shared/safety.js'
import { EMOTIONS } from '../lib/emotions'
import { BOT_PRESETS } from '../three/presets'
import { hasWebGL } from '../three/kit'
import { uiSound, haptic, chime } from '../lib/fx'
import { kkTime } from '../lib/date'

const Character3D = lazy(() => import('../three/Character3D'))

export const BOTS = {
  study: { name: 'Білгір', icon: '📘', c: ['#5BCFFF', '#8fd8ff'], voice: 'Charon', about: 'Сабақ, информатика, үй жұмысы',
    hello: 'Сәлем! Мен Білгірмін 📘 Қай сабақ қиын болып тұр? Python, санау жүйелері, математика — бәрін бірге, қадамдап түсінеміз!',
    quick: ['Python-да цикл деген не?', '101₂ санын ондыққа аударшы', 'Сабаққа зейінімді қалай жинаймын?', 'Алгоритм деген не?'] },
  sport: { name: 'Сергек', icon: '🏃', c: ['#16b892', '#8ff5d2'], voice: 'Puck', about: 'Спорт, ұйқы, тамақ, күн тәртібі',
    hello: 'Сәлем, чемпион! 🏃 Мен Сергекпін. Жаттығу, ұйқы, дұрыс тамақтану және күн тәртібі туралы сұра!',
    quick: ['Үйде 10 минуттық жаттығу', 'Ұйқым қанбай жүр, не істеймін?', 'Күн тәртібін құрып берші', 'Экран уақытын қалай азайтамын?'] },
  psy: { name: 'Сезім', icon: '💜', c: ['#ff6fb0', '#A6DAFF'], voice: 'Leda', about: 'Психологиялық қолдау, тыңдау',
    hello: 'Сәлем 💜 Мен Сезіммін. Мұнда сені ешкім сөкпейді. Қазір көңіл күйің қалай? Не айтқың келсе, тыңдауға дайынмын.',
    quick: ['Қазір мазасызданып тұрмын', 'Досыммен ренжісіп қалдым', 'Өзіме сенімім жоқ', 'Мотивация керек'] },
}

// Әр боттың көрінісі мен жылдам әрекеттері (макеттер 02-ai-assistants-02/03/04)
const THEME = {
  study: { Model: StudyBot, side: 'left', sub: null, chips: [{ icon: Play, t: 'Қарапайым мысал', q: 'Осыны қарапайым мысалмен түсіндірші' }, { icon: ClipboardList, t: 'Тапсырма бер', q: 'Маған осы тақырып бойынша шағын тапсырма берші' }], cam: { position: [0.05, 1.7, 4.4], target: [0.05, 1.5, 0] }, bubble: '#DFF3FF' },
  sport: { Model: PulseBot, modelProps: { pose: 'flex', cuffs: '#7FE8C8' }, header: 'page', badge: 'pulse', tags: [{ icon: Footprints, t: 'Қозғалыс', q: 'Маған бүгінге шағын қозғалыс жоспарын берші' }, { icon: BedDouble, t: 'Ұйқы', q: 'Ұйқым қанбай жүр, не істеймін?' }], voiceIn: 'input', side: 'right', sub: 'Қозғалыс, жақсы тәртіп\nжәне энергия', chips: [{ icon: Footprints, t: 'Қозғалыс', q: 'Маған бүгінге шағын қозғалыс жоспарын берші' }, { icon: BedDouble, t: 'Ұйқы', q: 'Ұйқым қанбай жүр, не істеймін?' }], cam: { position: [0, 1.85, 4.6], target: [0, 1.75, 0] }, bubble: '#D9F6EC' },
  psy: { Model: HeartBot, modelProps: { pose: 'heartHands' }, header: 'page', pageIcon: true, voiceIn: 'top', bigTitle: true, side: 'right', sub: 'Жан жылуын сыйлайтын досың', chips: [{ icon: Wind, t: 'Бірге тыныс алайық', q: 'Маған тыныштануға көмектесші' }, { icon: Sparkles, t: 'Мотивация керек', q: 'Мотивация керек' }], cam: { position: [0.1, 1.75, 4.4], target: [0.1, 1.6, 0] }, bubble: '#E3F4FF' },
}

// ЖИ қолжетімсіз кездегі демо жауаптар («Демо талдау» деп белгіленеді)
function localReply(bot, text) {
  const t = text.toLowerCase()
  if (bot === 'study') {
    if (/цикл|for|while/.test(t)) return 'Цикл — әрекетті қайталау. Мысалы:\n```python\nfor i in range(3):\n    print("Сәлем", i)\n```\nБұл «Сәлем» сөзін 3 рет шығарады (0, 1, 2). Өзің 5 рет шығаратын цикл жазып көресің бе? 🙂'
    if (/екілік|ондық|101|санау/.test(t)) return '**101₂ → ондық:** әр цифрды орын салмағына көбейтеміз: 1·4 + 0·2 + 1·1 = **5**.\n\nЕнді 110₂ санын өзің аударып көр! 💡'
    if (/алгоритм/.test(t)) return 'Алгоритм — нақты қадамдар тізбегі. Мысалы, тіс тазалау:\n1. Щетка ал\n2. Паста жақ\n3. 2 минут тазала\n\nӨз күнделікті алгоритміңді жазып көр!'
    if (/зейін|назар/.test(t)) return 'Зейінді жинаудың 3 тәсілі:\n- **Помидор әдісі:** 25 минут сабақ + 5 минут үзіліс\n- Телефонды басқа бөлмеге қой\n- Бастамас бұрын 3 терең тыныс ал\n\nБүгін біреуін байқап көресің бе? 📘'
    return 'Жақсы сұрақ! Кел, оны кішкене бөліктерге бөлейік. Нені нақты түсінбедің? Тақырыптың атын немесе тапсырманың мәтінін жазшы 📘'
  }
  if (bot === 'sport') {
    if (/ұйқы|ұйықта/.test(t)) return 'Жақсы ұйқы үшін:\n- Күнде бір уақытта жат (оқушыға 8–10 сағат)\n- Ұйқыдан 1 сағат бұрын экранды өшір\n- Бөлмені салқын әрі қараңғы ұста\n\nБүгін кешке осының біреуін байқап көресің бе? 🌙'
    if (/жаттығу|спорт|10 минут/.test(t)) return '**10 минуттық үй жаттығуы** 💪\n1. 1 мин орнында жүгіру\n2. 15 рет отырып-тұру\n3. 10 рет отжимание (тізеден болса да)\n4. 30 с планка\n5. 2 мин созылу\n\nБастамас бұрын су іш!'
    if (/тәртіп|режим/.test(t)) return 'Үлгі күн тәртібі ⏰\n- 07:00 ояну, су, жаттығу\n- 08:00–14:00 мектеп\n- 15:00 демалыс + серуен\n- 16:00–18:00 үй жұмысы (25 мин + 5 мин үзіліс)\n- 21:30 экрансыз уақыт, 22:00 ұйқы'
    if (/экран|телефон/.test(t)) return 'Экран уақытын азайту:\n- Хабарламаларды өшір\n- Әр сағат сайын 5 минут көзіңді демалдыр\n- Ұйықтар алдында телефонды бөлменің сыртында қалдыр\n\nКішкентай қадамнан баста! 📵'
    return 'Денсаулық — эмоцияның негізі! Бүгін 20 минут қозғалып, 6–8 стақан су ішуге тырыс. Қандай спорт түрі ұнайды? 🏃'
  }
  if (/мазасыз|қобалж|уайым/.test(t)) return 'Мазасыздану — денеңнің сені қорғауға тырысуы, бұл түсінікті 💜\n\nКел, **5-4-3-2-1** жасайық: 5 зат көр, 4 дыбыс тыңда, 3 нәрсені ұста, 2 иіс сез, 1 дәм сез.\n\nҚазір не мазалап тұр?'
  if (/ренжіс|дос/.test(t)) return 'Досыңмен ренжісу ауыр, әсіресе ол саған қымбат болса 💜 Не болғанын айтып бересің бе? Кейін «Мен» хабарламасымен сөйлесуді бірге дайындаймыз.'
  if (/сенім/.test(t)) return 'Өзіне сенбейтін кездер әр адамда болады. Бүгін жақсы орындаған **3 кішкентай нәрсені** жазшы — тіпті ең кішкентайын да. Сен ойлағаннан да мықтысың ✨'
  if (/мотивац/.test(t)) return 'Үлкен мақсатты кішкене қадамға бөл: бүгін тек **10 минут** баста. Бастау — ең қиын бөлігі, қалғаны оңайырақ болады 🚀 Қандай мақсатың бар?'
  return 'Мен сені тыңдап тұрмын 💜 Сезіміңді бөліскенің үшін рақмет. Бұл туралы толығырақ айтып бересің бе?'
}

// Серверден біртіндеп жауап алу
async function streamChat(body, { onMeta, onDelta }) {
  const res = await fetch(API_BASE + '/api/chat/stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok || !res.body) throw new Error('stream')
  const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i).trim(); buf = buf.slice(i + 2)
      if (!chunk.startsWith('data:')) continue
      const ev = JSON.parse(chunk.slice(5))
      if (ev.type === 'meta') onMeta(ev)
      else if (ev.type === 'delta') onDelta(ev.text)
      else if (ev.type === 'error') throw Object.assign(new Error(ev.code), { code: ev.code })
    }
  }
}
const typeOut = async (text, onDelta) => { for (const part of text.match(/.{1,4}/gs) || []) { onDelta(part); await new Promise(r => setTimeout(r, 14)) } }

function useWide() {
  const q = '(min-width: 1024px)'
  const [w, setW] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q); const f = () => setW(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return w
}

// Бот таңдалмаса — көмекшілер тізімі (12-блок)
export default function Chat(props) {
  return props.bot ? <ChatRoom {...props} /> : <Suspense fallback={null}><Assistants /></Suspense>
}
const Assistants = lazy(() => import('./Assistants'))

function ChatRoom({ bot: botParam }) {
  const { s, set, unlock, toast } = useApp()
  const bot = BOTS[botParam] ? botParam : 'psy'
  const B = BOTS[bot]
  const msgs = s.chats[bot] || []
  const [text, setText] = useState(() => { const p = sessionStorage.getItem('sezim_prefill') || ''; sessionStorage.removeItem('sezim_prefill'); return p })
  const [live, setLive] = useState(null) // ағымдағы жауап
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [autoVoice, setAutoVoice] = useState(s.settings.voice)
  const [listening, setListening] = useState(null)
  const [wave, setWave] = useState(1)
  const scroller = useRef(null)
  const input = useRef(null)
  const wide = useWide()
  const webgl = hasWebGL()
  const lastMood = s.diary.at(-1)?.emotion
  // Көңіл күй төмен болып келсе — Сезім бірден, бірінші болып қолдау сөзін жазады
  const [supMood, setSupMood] = useState(() => (bot === 'psy' ? peekSupport() : null))
  const opened = useRef(false)
  useEffect(() => {
    if (!supMood || opened.current) return
    opened.current = true; clearSupport()
    const t = supportOpener(supMood, s.profile.name)
    set(x => ({ ...x, chats: { ...x.chats, psy: [...(x.chats.psy || []), { id: uid(), role: 'assistant', text: t, source: 'support', date: new Date().toISOString() }].slice(-80) } }))
    setWave(w => w + 1); chime('ok')
    if (s.settings.voice) setTimeout(() => speak(t, { voice: B.voice }), 500)
  }, [supMood]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onSpeaking(setSpeaking), [])
  useEffect(() => { setWave(w => w + 1); stopSpeaking() }, [bot])
  useEffect(() => { const go = () => { const el = scroller.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }) }; go(); const t = setTimeout(go, 350); return () => clearTimeout(t) }, [msgs.length, live?.text, busy])
  useEffect(() => { const el = input.current; if (!el) return; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 140) + 'px' }, [text])

  const push = (m) => set(x => ({ ...x, chats: { ...x.chats, [bot]: (x.saveChats ? [...(x.chats[bot] || []), m] : [...(x.chats[bot] || []), m].slice(-20)).slice(-80) } }))

  const send = async (t = text) => {
    const q = t.trim()
    if (!q || busy) return
    setText(''); uiSound('pop'); haptic(8); stopSpeaking()
    const userMsg = { id: uid(), role: 'user', text: q, date: new Date().toISOString() }
    push(userMsg)
    setBusy(true); unlock('chat_1')
    const local = detectRisk(q)
    const cur = { id: uid(), role: 'assistant', text: '', source: null, risk: null, date: new Date().toISOString() }
    setLive({ ...cur })
    let warmed = false
    const onDelta = (d) => {
      cur.text += d
      setLive({ ...cur })
      if (autoVoice && !warmed && cur.text.length > 35 && /[.!?…]/.test(cur.text)) {
        warmed = true
        const firstSent = cur.text.match(/^[^.!?…]+[.!?…]/)?.[0]
        if (firstSent) prewarm(firstSent, B.voice)
      }
    }
    const onMeta = (m) => { cur.source = m.source; if (m.risk?.level && m.risk.level !== 'none') cur.risk = m.risk.level; if (m.alert) cur.alerted = true; setLive({ ...cur }) }
    try {
      await streamChat({ bot, text: q, history: msgs.slice(-12), name: s.profile.name, age: s.profile.age, mood: lastMood ? EMOTIONS[lastMood].kk : '', pet: s.pet.name }, { onMeta, onDelta })
    } catch {
      cur.text = ''
      if (local.level === 'high') { cur.source = 'safety'; cur.risk = 'high'; await typeOut(crisisReply(s.profile.name, local.category, s.profile.age), onDelta) }
      else { cur.source = 'local'; if (local.level === 'medium') cur.risk = 'medium'; await typeOut(localReply(bot, q), onDelta) }
      if (local.level !== 'none') fetch(API_BASE + '/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ student: s.profile.name, level: local.level, category: local.category, excerpt: q, bot }) }).then(() => { cur.alerted = true }).catch(() => {})
    }
    // Қауіп болса — ата-ана кабинетіне де жергілікті жазба
    const lvl = cur.risk || (local.level !== 'none' ? local.level : null)
    if (lvl) {
      cur.alerted = true
      set(x => ({ ...x, alerts: [{ id: uid(), date: new Date().toISOString(), level: lvl, category: local.category || 'distress', excerpt: q.slice(0, 120), bot, student: x.profile.name, seen: false }, ...x.alerts] }))
      if (lvl === 'high') toast('Ата-ана мен мұғалімге хабар жіберілді', '🛡️')
    }
    push({ ...cur })
    setLive(null); setBusy(false); setWave(w => w + 1)
    if (autoVoice) speak(cur.text, { voice: B.voice })
  }

  const recRef = useRef(null)
  const mic = async () => {
    if (listening) {
      if (listening === 'rec' && recRef.current) {
        const rec = recRef.current
        recRef.current = null
        setListening(null)
        uiSound('pop')
        setBusy(true)
        try {
          const out = await rec.stop()
          const res = await api('/api/voice-command', {
            audio: out?.dataUrl,
            role: s.profile.role || 'student',
            route: `chat/${bot}`,
            name: s.profile.name,
            age: s.profile.age,
            bot,
          })
          if (res.transcript) push({ id: uid(), role: 'user', text: res.transcript, date: new Date().toISOString() })
          if (res.reply) {
            push({ id: uid(), role: 'assistant', text: res.reply, source: res.source || 'gemini', date: new Date().toISOString() })
            if (autoVoice) speak(res.reply, { voice: B.voice, force: true })
          }
          if (res.action && res.action.type !== 'none') {
            executeVoiceAction(res.action)
            toast(`Орындалды: ${res.action.label || 'команда'}`, '🎙️', 'success')
          }
        } catch {
          toast('Дауысты тану мүмкін болмады, қайта байқап көр.', '🎙️', 'error')
        } finally {
          setBusy(false)
        }
        return
      }
      listening.stop(); setListening(null); return
    }
    stopSpeaking()
    try {
      const rec = await startRecording()
      recRef.current = rec
      setListening('rec')
      uiSound('open')
      return
    } catch { /* fallback to browser SpeechRecognition */ }
    const r = browserRecognizer(setText)
    if (!r) { toast('Микрофонға рұқсат беріңіз немесе мәтінмен жазыңыз.', '🎙️', 'error'); return }
    r.onend = () => setListening(null)
    try { r.start(); setListening(r); uiSound('open') } catch { /* */ }
  }
  const clear = () => { if (confirm('Бұл боттың чат тарихын өшіресің бе?')) { set(x => ({ ...x, chats: { ...x.chats, [bot]: [] } })); uiSound('close') } }

  const status = busy && !live?.text ? 'Ойланып жатыр…' : busy ? 'Жазып жатыр…' : speaking ? 'Сөйлеп тұр…' : 'Тыңдап тұр'
  const avatarMood = busy && !live?.text ? 'thinking' : live?.risk === 'high' || msgs.at(-1)?.risk === 'high' ? 'love' : 'happy'
  const avatar = (props) => webgl
    ? <Suspense fallback={<div style={{ width: props.size, height: props.height ?? props.size }} />}><Character3D key={bot + props.framing} preset={bot} mood={avatarMood} talking={speaking || (busy && !!live?.text)} wave={wave} label={B.name} {...props} /></Suspense>
    : <div className="grid place-items-center text-5xl" style={{ width: props.size, height: props.height ?? props.size }}>{B.icon}</div>

  const T = THEME[bot]
  const lastRisk = msgs.filter(m => m.role === 'assistant').at(-1)?.risk
  const [supportOff, setSupportOff] = useState(null)
  const support = lastRisk === 'high' && supportOff !== msgs.length
  const [adultSheet, setAdultSheet] = useState(false)
  const toggleVoice = () => { setAutoVoice(v => !v); stopSpeaking(); uiSound('toggle') }
  if (support) return (
    <div className={`ct ct-${bot} ct-support`}>
      <style>{CT_CSS}</style>
      <SupportView bot={bot} B={B} demo={s.profile.demo} alerted={!!msgs.at(-1)?.alerted} onBack={() => setSupportOff(msgs.length)} onAdult={() => setAdultSheet(true)}
        text={text} setText={setText} send={(q) => { setSupportOff(msgs.length + 2); send(q) }} busy={busy} />
      <AdultSheet open={adultSheet} onClose={() => setAdultSheet(false)} alerted={!!msgs.at(-1)?.alerted} onNotify={() => {
        const q = msgs.filter(m => m.role === 'user').at(-1)?.text || ''
        fetch(API_BASE + '/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ student: s.profile.name, level: 'high', category: 'help_request', excerpt: q.slice(0, 160), bot }) }).catch(() => {})
        set(x => ({ ...x, alerts: [{ id: uid(), date: new Date().toISOString(), level: 'high', category: 'help_request', excerpt: 'Оқушы сенімді ересекпен байланысуды сұрады', bot, student: x.profile.name, seen: false }, ...x.alerts] }))
        toast('Ата-анаң мен мұғаліміңе хабар жіберілді', '🛡️', 'success')
      }} />
    </div>
  )

  return (
    <div className={`ct ct-${bot}`}>
      <style>{CT_CSS}</style>
      {T.header === 'page' && (
        <motion.div className="ct-ph" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <a href="#/chat" className="ct-ph-back" onClick={() => uiSound('tap')} aria-label="Көмекшілер тізіміне қайту"><ArrowLeft strokeWidth={2.2} /></a>
          {T.pageIcon && <span className="ct-ph-ic"><Heart strokeWidth={2} /></span>}
          <h1 className="ct-ph-t">{B.name}{s.profile.demo && <span className="ct-pill">ДЕМО</span>}</h1>
          <span className="ct-status ct-ph-st"><i className={busy || speaking ? 'on' : ''} />{status}</span>
          {T.voiceIn === 'top' && <button className={`ct-ph-spk ${autoVoice ? 'on' : ''}`} onClick={toggleVoice} aria-pressed={autoVoice} aria-label={autoVoice ? 'Дауысты өшіру' : 'Жауапты дауыстап оқу'}>{autoVoice ? <Volume2 strokeWidth={1.9} /> : <VolumeX strokeWidth={1.9} />}</button>}
        </motion.div>
      )}
      <motion.section className={`ct-hero is-${T.side} ${T.header === 'page' ? 'is-tall' : ''}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
        <div className="ct-hero-bg" aria-hidden><svg viewBox="0 0 1258 208" preserveAspectRatio="none"><path d="M480 208 C 700 130, 950 140, 1258 50" stroke="#fff" strokeOpacity=".8" strokeWidth="2" fill="none" /></svg><span className="ct-cloud" style={{ right: '3%', top: '20%', width: 260, height: 90 }} /><span className="ct-cloud" style={{ left: '40%', bottom: '-14%', width: 300, height: 90 }} /></div>
        {T.header !== 'page' && <a href="#/chat" className="ct-back" onClick={() => uiSound('tap')} aria-label="Көмекшілер тізіміне қайту"><ChevronLeft strokeWidth={2.4} /></a>}
        {T.header === 'page' ? (
          <div className="ct-head2">
            {T.badge === 'pulse' && <Slot className="ct-badge" camera={{ position: [0, 0, 2.3], fov: 30 }} target={[0, 0, 0]}><Float3 amp={0.04} rot={0.2}><HeartPulse /></Float3></Slot>}
            <div>
              <h2 className={`ct-name2 ${T.bigTitle ? 'is-big' : ''}`}>{B.name}</h2>
              {T.sub && <p className={`ct-sub2 ${T.bigTitle ? 'is-big' : ''}`}>{T.sub.split('\n').map((l, i) => <span key={i} className="block">{l}</span>)}</p>}
              {T.tags && <div className="ct-tags">{T.tags.map(t => <button key={t.t} onClick={() => send(t.q)} disabled={busy}><t.icon strokeWidth={1.9} />{t.t}</button>)}</div>}
            </div>
          </div>
        ) : (
          <div className="ct-head">
            <h1 className="ct-name">{B.name}{s.profile.demo && <span className="ct-pill">ДЕМО</span>}</h1>
            {T.sub && <p className="ct-sub">{T.sub}</p>}
            <div className="ct-tools">
              <button className="ct-voice" onClick={toggleVoice} role="switch" aria-checked={autoVoice}><Mic strokeWidth={1.9} />Дауыс<span className={`ct-sw ${autoVoice ? 'on' : ''}`}><i /></span></button>
              <span className="ct-status"><i className={busy || speaking ? 'on' : ''} />{status}</span>
              <button className="ct-icon" onClick={clear} aria-label="Тарихты өшіру" title="Тарихты өшіру"><Trash2 strokeWidth={1.9} /></button>
            </div>
          </div>
        )}
        <Slot className="ct-bot" camera={{ position: T.cam.position, fov: 30 }} target={T.cam.target} label={B.name}
          fallback={<img src={`/robots/${bot}.webp`} alt={B.name} style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 8 }} draggable={false} />}>
          <T.Model {...(T.modelProps || {})} face={busy && !live?.text ? 'calm' : 'happy'} talking={speaking || (busy && !!live?.text)} />
        </Slot>
      </motion.section>

      {supMood && <motion.div className="ct-sup" role="status" initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
        <style>{SUP_CSS}</style>
        <motion.span className="ct-sup-heart" animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 1.6, repeat: Infinity }}>💜</motion.span>
        <div className="ct-sup-t"><b>Қолдау режимі · {moodLabel(supMood)}</b><small>Сезім қасыңда. Өте қиын болса: сенім телефоны <a href="tel:150">150</a> (тегін, тәулік бойы), қауіп болса — <a href="tel:112">112</a>.</small></div>
        <a className="ct-sup-go" href={'#/mood/' + supMood} onClick={() => uiSound('tap')}>Режим тапсырмалары →</a>
        <button type="button" className="ct-sup-x" onClick={() => setSupMood(null)} aria-label="Жабу">✕</button>
      </motion.div>}

      {/* ===== Чат ===== */}
      <motion.section className="ct-panel" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.6 }}>
        <div ref={scroller} className="ct-msgs" aria-live="polite">
          <Bubble m={{ role: 'assistant', text: B.hello }} B={B} bot={bot} />
          {msgs.map(m => <Bubble key={m.id} m={m} B={B} bot={bot} name={s.profile.name} onSpeak={() => speak(m.text, { voice: B.voice, force: true })} />)}
          {live && (live.text ? <Bubble m={live} B={B} bot={bot} streaming /> : <Typing B={B} bot={bot} />)}
          {bot === 'sport' && !busy && <ActivityCard key={msgs.length} q={msgs.filter(m => m.role === 'user').at(-1)?.text || ''} />}
          {bot === 'psy' && !busy && msgs.length > 0 && <BreathCard key={msgs.length} />}
          {!busy && <div className="ct-chips">
            {supMood && SUPPORT_CHIPS.map((c, k) => <motion.button key={'sup' + k} className="is-sup" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + k * 0.05 }} onClick={() => (c.focus ? input.current?.focus() : send(c.q))}>{c.t}</motion.button>)}
            {T.chips.map((c, k) => <motion.button key={c.t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + k * 0.05 }} onClick={() => send(c.q)}><c.icon strokeWidth={1.9} />{c.t}</motion.button>)}
            {msgs.length === 0 && B.quick.slice(0, 2).map(q => <button key={q} className="is-soft" onClick={() => send(q)}>{q}</button>)}
          </div>}
        </div>
        <form className="ct-input" onSubmit={e => { e.preventDefault(); send() }}>
          <button type="button" className="ct-clip" aria-label="Мысал сұрақтар" onClick={() => setText(B.quick[Math.floor(Math.random() * B.quick.length)])}><Paperclip strokeWidth={1.9} /></button>
          <textarea ref={input} rows={1} value={text} onChange={e => setText(e.target.value)} placeholder="Хабарлама жаз" maxLength={2000} aria-label="Хабарлама"
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
          {listening && <span className="ct-rec">{[0, 1, 2, 3].map(i => <motion.i key={i} animate={{ height: [6, 18, 6] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }} />)}</span>}
          <span className="ct-sep" />
          <button type="button" onClick={mic} className={`ct-mic ${listening ? 'on' : ''}`} aria-label={listening ? 'Тоқтату' : 'Дауыспен жазу'}>{listening ? <Square strokeWidth={2} /> : <Mic strokeWidth={1.9} />}</button>
          {T.voiceIn === 'input' && <button type="button" className={`ct-spk ${autoVoice ? 'on' : ''}`} onClick={toggleVoice} aria-pressed={autoVoice} aria-label={autoVoice ? 'Дауысты өшіру' : 'Жауапты дауыстап оқу'}>{autoVoice ? <Volume2 strokeWidth={1.9} /> : <VolumeX strokeWidth={1.9} />}</button>}
          <motion.button whileTap={{ scale: 0.94 }} type="submit" className="ct-send" disabled={!text.trim() || busy} aria-label="Жіберу"><Send strokeWidth={2} /></motion.button>
        </form>
        <p className="ct-note"><ShieldCheck size={13} /> Қауіпсіз режим қосулы · ЖИ маманның орнын баспайды · Сенім телефоны 150 · 112{T.header === 'page' && msgs.length > 0 && <button onClick={clear} className="ct-clear"><Trash2 size={12} /> Тарихты өшіру</button>}</p>
      </motion.section>
    </div>
  )
}

// «Серуенге 10 минут» — Сергек ұсынатын нақты әрекет: басқанда таймер қосылады, біткенде марапат
function ActivityCard({ q }) {
  const { reward, toast } = useApp()
  const sleep = /ұйқ|ұйықта/i.test(q)
  const total = sleep ? 5 * 60 : 10 * 60
  const [left, setLeft] = useState(null)
  const [run, setRun] = useState(false)
  useEffect(() => {
    if (!run) return
    const id = setInterval(() => setLeft(l => {
      if (l <= 1) { clearInterval(id); setRun(false); chime('win'); reward({ xp: 15, coins: 5, reason: sleep ? 'Ұйқыға дайындық' : 'Қозғалыс: серуен' }); toast('Жарайсың! +15 XP', '🏅', 'success'); return 0 }
      return l - 1
    }), 1000)
    return () => clearInterval(id)
  }, [run]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => { uiSound('pop'); haptic(10); if (left === null || left === 0) { setLeft(total); setRun(true); speak(sleep ? 'Ұйқыға дайындықты бастаймыз. Экранды өшіріп, баяу тыныс ал.' : 'Серуенді бастадық! Он минут жүріп кел.') } else setRun(v => !v) }
  const mm = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`
  return (
    <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="ct-act" onClick={toggle}>
      <Slot className="ct-act-3d" camera={{ position: [0, 0, 2.6], fov: 30 }} target={[0, 0, 0]}>{sleep ? <Float3><mesh><sphereGeometry args={[0.4, 32, 24]} /><meshStandardMaterial color="#A6DFFF" /></mesh></Float3> : <Sneaker />}</Slot>
      <span className="ct-act-vl" />
      <span className="ct-act-t">{sleep ? 'Ұйқыға дайындық 5 минут' : 'Серуенге 10 минут'}{left !== null && <small>{left === 0 ? 'Орындалды ✓' : `${mm(left)} ${run ? '' : '· кідірді'}`}</small>}</span>
      <span className="ct-act-go">{run ? <Pause strokeWidth={2.4} /> : <ChevronRight strokeWidth={2.4} />}</span>
      {left !== null && left > 0 && <i className="ct-act-bar" style={{ width: `${(1 - left / total) * 100}%` }} />}
    </motion.button>
  )
}

// ===== 16-блок: Қолдау күйі (макет 02-ai-assistants-05-support-state) =====
function SupportView({ bot, B, demo, alerted, onBack, onAdult, text, setText, send, busy }) {
  useEffect(() => { const t = setTimeout(() => speak('Қолдау керек пе? Қазір қауіпсіз жердесің бе?', { voice: 'Leda', force: true }), 500); return () => clearTimeout(t) }, [])
  return (
    <>
      <motion.div className="sp-head" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <button className="sp-back" onClick={() => { uiSound('tap'); onBack() }} aria-label="Чатқа оралу"><ChevronLeft strokeWidth={2.4} /></button>
        <span className="sp-ava"><BotFace bot="psy" size={100} /></span>
        <div>
          <h1 className="sp-name">{B.name}{demo && <span className="ct-pill">ДЕМО</span>}</h1>
          <span className="sp-st"><i />Қолдау және қамқорлық</span>
        </div>
      </motion.div>
      <motion.section className="sp-sky" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06, duration: 0.6 }}>
        <span className="ct-cloud" style={{ right: '3%', top: '6%', width: 240, height: 70 }} /><span className="ct-cloud" style={{ left: '2%', bottom: '8%', width: 300, height: 90 }} /><span className="ct-cloud" style={{ right: '8%', bottom: '2%', width: 260, height: 80 }} />
        <motion.div className="sp-card" initial={{ opacity: 0, scale: 0.97, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6, ease: [0.16, 1, 0.3, 1] }} role="alertdialog" aria-labelledby="sp-t" aria-describedby="sp-q">
          <Slot className="sp-bot" camera={{ position: [0.05, 1.15, 4.9], fov: 30 }} target={[0.05, 1.0, 0]} label="Қамқор робот"><HeartBot face="happy" /></Slot>
          <div className="sp-body">
            <h2 id="sp-t">Қолдау керек пе?</h2>
            <p id="sp-q" className="sp-bubble">Қазір қауіпсіз жердесің бе?</p>
            <div className="sp-btns">
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="sp-yes" onClick={() => { uiSound('pop'); onAdult() }}><Users strokeWidth={1.9} />Сенімді ересекке хабарлас<ChevronRight strokeWidth={2.4} /></motion.button>
              <motion.a whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} href="#/calm" className="sp-calm" onClick={() => uiSound('pop')}><Wind strokeWidth={1.9} />Бірге тыныс алу<ChevronRight strokeWidth={2.4} /></motion.a>
            </div>
            <div className="sp-mini">
              {alerted && <span className="sp-ok"><BellRing size={15} /> Ата-анаң мен мұғаліміңе хабар жіберілді</span>}
              <button onClick={() => { uiSound('tap'); onBack() }}>Мен қауіпсізбін, чатқа оралу</button>
            </div>
          </div>
        </motion.div>
      </motion.section>
      <form className="sp-input" onSubmit={e => { e.preventDefault(); if (text.trim()) send(text) }}>
        <button type="button" className="sp-plus" aria-label="Жылдам жауаптар" onClick={() => setText('Иә, мен қауіпсіз жердемін, бірақ маған ауыр')}><Plus strokeWidth={2.2} /></button>
        <label className="sp-field"><input value={text} onChange={e => setText(e.target.value)} placeholder="Хабарлама жаз..." aria-label="Хабарлама" /><Smile strokeWidth={1.8} /></label>
        <motion.button whileTap={{ scale: 0.94 }} type="submit" className="sp-send" disabled={!text.trim() || busy} aria-label="Жіберу"><Send strokeWidth={2} /></motion.button>
      </form>
    </>
  )
}

// Сенімді ересекпен байланыс: сенім телефондары (бір басумен қоңырау) + ата-ана/мұғалімге хабар
function AdultSheet({ open, onClose, alerted, onNotify }) {
  const [sent, setSent] = useState(alerted)
  return (
    <Modal open={open} onClose={onClose} title="Сенімді ересекке хабарлас">
      <p className="text-[15px] text-[var(--ink-2)] mb-4">Сен жалғыз емессің 💜 Қазір сөйлесуге болатын адамдар бар. Қоңырау тегін әрі анонимді.</p>
      <div className="grid gap-2.5">
        {HELPLINES.map(h => (
          <a key={h.num} href={'tel:' + h.num} className="flex items-center gap-3.5 rounded-[20px] bg-white/90 border border-[var(--line)] p-3.5 hover:bg-white transition">
            <span className="w-12 h-12 rounded-[15px] grid place-items-center text-white font-black text-lg" style={{ background: h.num === '112' ? 'linear-gradient(180deg,#FF7A8A,#E0435E)' : 'linear-gradient(180deg,#64C7FF,#3FA8E3)' }}>{h.num}</span>
            <span className="flex-1"><span className="block font-extrabold text-[15.5px]">{h.title}</span><span className="block text-[13px] muted">{h.note}</span></span>
            <Phone size={20} className="text-[var(--primary)]" />
          </a>
        ))}
      </div>
      <button disabled={sent} onClick={() => { setSent(true); onNotify() }} className={'mt-4 w-full flex items-center justify-center gap-2 h-12 rounded-[16px] font-bold transition ' + (sent ? 'bg-emerald-50 text-emerald-700' : 'bg-[#E9F7FF] text-[#2F95CF] hover:bg-[#DEF3FF]')}>
        {sent ? <><Shield2 size={18} /> Ата-анаңа және мұғаліміңе хабар жіберілді</> : <><BellRing size={18} /> Ата-анама және мұғаліміме хабар жіберу</>}
      </button>
    </Modal>
  )
}

// «Бірге тыныс алайық» — Сезім ұсынатын карточка: Тыныштық аймағын ашады
function BreathCard() {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="ct-breath">
      <Slot className="ct-breath-3d" camera={{ position: [0, 0, 2.5], fov: 30 }} target={[0, -0.05, 0]} label="Тыныс шары"><CalmOrb /></Slot>
      <span className="ct-act-vl" />
      <span className="ct-breath-t">Бірге тыныс алайық</span>
      <motion.a whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} href="#/calm" className="ct-breath-go" onClick={() => { uiSound('pop'); speak('Тыныштық аймағына барамыз. Баяу дем алайық.') }}>Ашу<ChevronRight strokeWidth={2.4} /></motion.a>
    </motion.div>
  )
}

function Typing({ bot }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="ct-row">
      <BotFace bot={bot} size={64} />
      <div className="ct-bub ct-bot-b ct-typing"><span className="dot" /> <span className="dot" /> <span className="dot" /></div>
    </motion.div>
  )
}

function Bubble({ m, B, bot, name, onSpeak, streaming }) {
  const me = m.role === 'user'
  const [copied, setCopied] = useState(false)
  const copy = () => { navigator.clipboard?.writeText(m.text); setCopied(true); chime('tap'); setTimeout(() => setCopied(false), 1200) }
  // ЖИ жауабына шағым (Google Play: ЖИ мазмұны саясаты) — әкімшіге «ақау» ретінде жетеді
  const [flag, setFlag] = useState(m.flagged ? 'done' : '')
  const report = async () => {
    if (flag || !confirm('Бұл ЖИ жауабы орынсыз, қате не қауіпті ме? Әкімшіге шағым жіберейін бе?')) return
    setFlag('…')
    try { await api('/api/feedback', { kind: 'bug', text: 'ЖИ жауабына шағым (' + bot + '): ' + String(m.text).slice(0, 1500), page: 'chat/' + bot }); setFlag('done') } catch { setFlag(''); alert('Жіберілмеді. Интернетті тексеріп, қайта көр.') }
  }
  return (
    <motion.div initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
      <div className={`ct-row ${me ? 'is-me' : ''}`}>
        {!me && <BotFace bot={bot} size={64} />}
        <div className={`ct-bub ${me ? 'ct-me-b' : 'ct-bot-b'} ${m.risk === 'high' ? 'is-risk' : ''}`}>
          {me ? <div className="whitespace-pre-wrap break-words">{m.text}</div> : <div className="break-words"><Markdown text={m.text} />{streaming && <span className="ct-caret" />}</div>}
          {!me && m.date && !streaming && (
            <div className="ct-meta">
              <SourceBadge source={m.source} />
              {onSpeak && <button onClick={onSpeak}><Volume2 size={13} /> Тыңдау</button>}
              <button onClick={copy}>{copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'Көшірілді' : 'Көшіру'}</button>
              {m.source !== 'safety' && <button onClick={report} disabled={!!flag} aria-label="ЖИ жауабына шағым жасау"><Flag size={13} />{flag === 'done' ? 'Шағым жіберілді' : 'Шағым'}</button>}
            </div>
          )}
        </div>
        {me && <Avatar name={name} size={64} />}
      </div>
      {m.date && <div className={`ct-stamp ${me ? 'is-me' : ''}`}>{kkTime(m.date)}{me && <span className="ct-ticks">✓✓</span>}</div>}
      <AnimatePresence>
        {!me && m.risk === 'high' && !streaming && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="ct-risk">
            {m.alerted && <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2"><BellRing size={15} /> Ата-анаң мен мұғаліміңе хабар жіберілді. Сен жалғыз емессің.</div>}
            <CrisisCard compact />
            <a href="#/calm" className="btn btn-soft btn-sm w-fit"><Wind size={15} /> Менімен бірге 1 минут тыныс ал</a>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

const CT_CSS = `
.sp-head { display: flex; align-items: center; gap: calc(20 * var(--u)); margin-top: calc(-50 * var(--u)); position: relative; z-index: 41; width: calc(100% - 420px); }
.sp-back { width: calc(48 * var(--u)); height: calc(48 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.85); border: 1.5px solid #fff; color: #3A505C; box-shadow: 0 6px 16px -10px rgba(60, 146, 190,.5); } .sp-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.sp-ava { width: calc(104 * var(--u)); height: calc(104 * var(--u)); border-radius: 50%; overflow: hidden; display: block; border: 3px solid #fff; box-shadow: 0 10px 24px -14px rgba(63, 168, 227,.6); } .sp-ava svg { width: 100%; height: 100%; }
.sp-name { font-family: var(--ff-display); font-size: calc(40 * var(--u)); font-weight: 800; letter-spacing: -0.03em; color: #12242E; margin: 0; display: flex; align-items: center; line-height: 1.1; }
.sp-st { display: inline-flex; align-items: center; gap: 8px; font-size: calc(21 * var(--u)); color: #3A505C; margin-top: calc(4 * var(--u)); } .sp-st i { width: calc(14 * var(--u)); height: calc(14 * var(--u)); border-radius: 50%; background: #3CC9A0; box-shadow: 0 0 0 4px rgba(60,201,160,.18); }
.sp-sky { position: relative; margin-top: calc(22 * var(--u)); height: calc(657 * var(--u)); border-radius: calc(40 * var(--u)); background: linear-gradient(180deg, #DCEBFF 0%, #E3E9FF 55%, #E6F6FF 100%); border: 1.5px solid rgba(255,255,255,.9); box-shadow: inset 0 1px 0 #fff, 0 calc(22 * var(--u)) calc(54 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.3); overflow: hidden; display: grid; place-items: center; }
.sp-card { position: relative; display: flex; align-items: center; width: calc(1176 * var(--u)); height: calc(419 * var(--u)); border-radius: calc(40 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.75), rgba(243, 250, 255,.6)); border: 1.5px solid #fff; box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.4); backdrop-filter: blur(14px); }
.sp-bot { width: calc(330 * var(--u)); height: calc(400 * var(--u)); flex-shrink: 0; margin-left: calc(10 * var(--u)); }
.sp-body { flex: 1; padding-right: calc(24 * var(--u)); }
.sp-body h2 { font-family: var(--ff-display); font-size: calc(58 * var(--u)); font-weight: 800; letter-spacing: -0.035em; color: #12242E; margin: 0 0 calc(24 * var(--u)) calc(30 * var(--u)); }
.sp-bubble { position: relative; display: inline-block; margin: 0 0 calc(38 * var(--u)) calc(28 * var(--u)); padding: calc(16 * var(--u)) calc(34 * var(--u)); border-radius: calc(36 * var(--u)); background: #E3F5FF; font-size: calc(30 * var(--u)); color: #1B2F3A; }
.sp-bubble::before { content: ''; position: absolute; left: calc(-12 * var(--u)); bottom: calc(6 * var(--u)); width: calc(26 * var(--u)); height: calc(22 * var(--u)); background: #E3F5FF; clip-path: polygon(100% 0, 100% 100%, 0 100%); border-radius: 0 0 0 6px; }
.sp-btns { display: flex; gap: calc(24 * var(--u)); }
.sp-yes, .sp-calm { display: inline-flex; align-items: center; white-space: nowrap; gap: calc(16 * var(--u)); height: calc(73 * var(--u)); padding: 0 calc(28 * var(--u)); border-radius: calc(24 * var(--u)); font-size: calc(26 * var(--u)); }
.sp-yes { color: #fff; font-weight: 500; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.sp-calm { color: #12242E; font-weight: 600; background: linear-gradient(180deg, #ECF8FF, #DFF3FF); border: 1.5px solid #D2EEFF; }
.sp-yes svg, .sp-calm svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); } .sp-yes svg:last-child, .sp-calm svg:last-child { width: calc(24 * var(--u)); } .sp-calm svg:first-child { color: #3FA8E3; }
.sp-mini { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin: calc(20 * var(--u)) 0 0 calc(30 * var(--u)); font-size: 13.5px; } .sp-mini button { font-weight: 700; color: #687D88; text-decoration: underline; text-underline-offset: 3px; } .sp-ok { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #158A62; }
.sp-input { display: flex; align-items: center; gap: calc(22 * var(--u)); margin-top: calc(18 * var(--u)); height: calc(106 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(18 * var(--u)); border-radius: calc(36 * var(--u)); background: rgba(255,255,255,.75); border: 1.5px solid #fff; box-shadow: 0 calc(16 * var(--u)) calc(40 * var(--u)) calc(-26 * var(--u)) rgba(60, 146, 190,.45); }
.sp-plus { width: calc(60 * var(--u)); height: calc(60 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #E9F7FF; color: #3FA8E3; flex-shrink: 0; } .sp-plus svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.sp-field { flex: 1; min-width: 0; display: flex; align-items: center; height: calc(68 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(36 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.92); border: 1.5px solid #DEEDF6; }
.sp-field input { flex: 1; min-width: 0; width: 100%; border: 0; outline: 0; background: transparent; font: inherit; font-size: calc(26 * var(--u)); color: #12242E; } .sp-field input::placeholder { color: #8A9EA8; } .sp-field svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); color: #576D78; }
.sp-send { width: calc(78 * var(--u)); height: calc(68 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(63, 168, 227,.75); flex-shrink: 0; } .sp-send svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); } .sp-send:disabled { opacity: .6; }

.ct { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); display: flex; flex-direction: column; }
.ct-hero { position: relative; margin-top: calc(28 * var(--u)); height: calc(208 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; flex-shrink: 0; }
.ct-hero-bg { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; background: linear-gradient(100deg, #E9EEFF 0%, #DCE8FF 50%, #CDE2FF 100%); } .ct-hero-bg svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.ct-sport .ct-hero-bg { background: linear-gradient(100deg, #EAF4FF 0%, #DDEFFF 50%, #D3E9FF 100%); }
.ct-psy .ct-hero-bg { background: linear-gradient(100deg, #ECF8FF 0%, #E6F7FF 50%, #DCE6FF 100%); }
.ct-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); }
.ct-back { position: absolute; left: calc(18 * var(--u)); top: calc(18 * var(--u)); z-index: 5; width: calc(44 * var(--u)); height: calc(44 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.7); color: #3FA8E3; } .ct-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.ct-head { position: absolute; z-index: 4; top: calc(34 * var(--u)); }
.is-left .ct-head { left: calc(504 * var(--u)); } .is-right .ct-head { left: calc(80 * var(--u)); }
.ct-name { font-family: var(--ff-display); font-size: calc(56 * var(--u)); font-weight: 800; letter-spacing: -0.035em; color: #12242E; margin: 0; display: flex; align-items: center; line-height: 1.1; }
.ct-pill { margin-left: calc(26 * var(--u)); font-family: var(--ff-text); font-size: calc(22 * var(--u)); font-weight: 600; color: #3FA8E3; background: #DBF2FF; padding: calc(4 * var(--u)) calc(17 * var(--u)); border-radius: 999px; letter-spacing: .02em; }
.ct-sub { font-size: calc(22 * var(--u)); color: #273B46; margin: calc(4 * var(--u)) 0 0; }
.ct-tools { display: flex; align-items: center; gap: calc(16 * var(--u)); margin-top: calc(22 * var(--u)); }
.ct-voice { display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(62 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(24 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #fff; box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-16 * var(--u)) rgba(60, 146, 190,.5); font-size: calc(22 * var(--u)); color: #1B2F3A; }
.ct-voice > svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #3FA8E3; }
.ct-sw { position: relative; width: calc(70 * var(--u)); height: calc(38 * var(--u)); border-radius: 999px; background: #D0E5F2; transition: background .2s; margin-left: calc(6 * var(--u)); } .ct-sw.on { background: linear-gradient(180deg, #64C7FF, #3FA8E3); }
.ct-sw i { position: absolute; top: calc(4 * var(--u)); left: calc(4 * var(--u)); width: calc(30 * var(--u)); height: calc(30 * var(--u)); border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.2); transition: transform .25s cubic-bezier(.2,1.4,.4,1); } .ct-sw.on i { transform: translateX(calc(32 * var(--u))); }
.ct-status { display: inline-flex; align-items: center; gap: 8px; font-size: calc(16 * var(--u)); font-weight: 600; color: #576D78; } .ct-status i { width: 8px; height: 8px; border-radius: 50%; background: #22B573; } .ct-status i.on { background: #6CC9FF; animation: pulse 1s infinite; }
.ct-icon { width: calc(44 * var(--u)); height: calc(44 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #687D88; background: rgba(255,255,255,.6); } .ct-icon svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); } .ct-icon:hover { color: #E0435E; }
.ct-ph { display: flex; align-items: center; gap: calc(26 * var(--u)); margin-top: calc(-42 * var(--u)); position: relative; z-index: 41; width: calc(100% - 420px); }
.ct-ph-back { width: calc(57 * var(--u)); height: calc(50 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; background: rgba(224, 244, 255,.85); color: #2A678A; } .ct-ph-back svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.ct-ph-t { font-family: var(--ff-display); font-size: calc(50 * var(--u)); font-weight: 800; letter-spacing: -0.035em; color: #12242E; margin: 0; display: flex; align-items: center; line-height: 1.1; }
.ct-ph-st { margin-left: 8px; }
.ct-ph-ic { width: calc(57 * var(--u)); height: calc(57 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; background: rgba(224, 244, 255,.9); color: #3FA8E3; } .ct-ph-ic svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.ct-ph-spk { margin-left: auto; width: calc(64 * var(--u)); height: calc(57 * var(--u)); border-radius: calc(18 * var(--u)); display: grid; place-items: center; background: rgba(255,255,255,.85); border: 1.5px solid #fff; color: #5B91B0; box-shadow: 0 8px 20px -14px rgba(60, 146, 190,.5); } .ct-ph-spk svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .ct-ph-spk.on { color: #3FA8E3; }
.ct-psy .ct-ph { margin-top: calc(10 * var(--u)); width: 100%; }
.ct-psy .ct-ph-back { background: rgba(255,255,255,.85); border: 1.5px solid #fff; color: #3A505C; }
.ct-psy .ct-ph-t { font-size: calc(42 * var(--u)); }
.ct-psy .ct-hero.is-tall { height: calc(232 * var(--u)); margin-top: calc(22 * var(--u)); }
.ct-name2.is-big { font-size: calc(50 * var(--u)); } .ct-sub2.is-big { font-size: calc(28 * var(--u)); margin-top: calc(8 * var(--u)); }
.ct-psy .ct-head2 { left: calc(56 * var(--u)); top: calc(50 * var(--u)); }
.ct-psy .ct-panel { background: none; border: 0; box-shadow: none; backdrop-filter: none; margin-top: calc(10 * var(--u)); }
.ct-psy .ct-msgs { padding-left: calc(28 * var(--u)); padding-right: calc(28 * var(--u)); }
.ct-psy .ct-me-b { background: #DEF3FF; border: 1.5px solid #CBEBFF; }
.ct-psy .ct-bot-b { background: rgba(255,255,255,.95); }
.ct-psy .ct-input { margin: 0; }
.ct-breath { display: flex; align-items: center; width: calc(958 * var(--u)); height: calc(168 * var(--u)); margin-left: calc(110 * var(--u)); padding: 0 calc(40 * var(--u)) 0 calc(20 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.82), rgba(243, 250, 255,.66)); border: 1.5px solid #fff; box-shadow: 0 calc(16 * var(--u)) calc(36 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.45); flex-shrink: 0; }
.ct-breath-3d { width: calc(260 * var(--u)); height: calc(160 * var(--u)); flex-shrink: 0; }
.ct-breath-t { flex: 1; font-size: calc(36 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.015em; }
.ct-breath-go { display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(42 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(26 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-12 * var(--u)) rgba(63, 168, 227,.75); } .ct-breath-go svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.ct-clear { display: inline-flex; align-items: center; gap: 4px; margin-left: 10px; font-weight: 700; color: #8A9EA8; } .ct-clear:hover { color: #E0435E; }
.ct-hero.is-tall { height: calc(244 * var(--u)); margin-top: calc(26 * var(--u)); }
.ct-head2 { position: absolute; z-index: 4; left: calc(36 * var(--u)); top: calc(40 * var(--u)); display: flex; gap: calc(22 * var(--u)); align-items: flex-start; }
.ct-badge { width: calc(96 * var(--u)); height: calc(96 * var(--u)); flex-shrink: 0; margin-top: calc(-2 * var(--u)); }
.ct-name2 { font-family: var(--ff-display); font-size: calc(42 * var(--u)); font-weight: 800; letter-spacing: -0.03em; color: #12242E; margin: 0; line-height: 1.1; }
.ct-sub2 { font-size: calc(22 * var(--u)); color: #273B46; margin: calc(4 * var(--u)) 0 0; line-height: 1.2; }
.ct-tags { display: flex; gap: calc(14 * var(--u)); margin: calc(22 * var(--u)) 0 0 calc(-100 * var(--u)); }
.ct-tags button { display: inline-flex; align-items: center; gap: calc(12 * var(--u)); height: calc(51 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #fff; box-shadow: 0 calc(8 * var(--u)) calc(20 * var(--u)) calc(-14 * var(--u)) rgba(30,120,100,.5); font-size: calc(20 * var(--u)); color: #12242E; }
.ct-tags button svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); color: #1E9B6B; }
.ct-stamp { font-size: calc(17 * var(--u)); color: #576D78; margin: calc(6 * var(--u)) 0 0 calc(104 * var(--u)); }
.ct-stamp.is-me { text-align: right; margin: calc(6 * var(--u)) calc(104 * var(--u)) 0 0; }
.ct-ticks { margin-left: 6px; color: #22B573; letter-spacing: -3px; font-weight: 700; }
.ct-meta { opacity: 0; transition: opacity .2s; } .ct-bub:hover .ct-meta { opacity: 1; }
.ct-sport .ct-bot-b, .ct-psy .ct-bot-b { background: #EAF7FF; border-color: #F0F9FF; }
.ct-act { position: relative; flex-shrink: 0; display: flex; align-items: center; width: calc(576 * var(--u)); height: calc(119 * var(--u)); margin-left: calc(104 * var(--u)); padding: 0 calc(24 * var(--u)) 0 calc(10 * var(--u)); border-radius: calc(28 * var(--u)); background: linear-gradient(100deg, #EFFCF7, #DDF6EE 60%, #E6F7F4); border: 1.5px solid #fff; box-shadow: 0 calc(16 * var(--u)) calc(34 * var(--u)) calc(-22 * var(--u)) rgba(30,140,110,.5); text-align: left; overflow: hidden; transition: transform .2s; } .ct-act:hover { transform: translateY(-2px); }
.ct-act-3d { width: calc(170 * var(--u)); height: calc(112 * var(--u)); flex-shrink: 0; }
.ct-act-vl { width: 1.5px; height: calc(56 * var(--u)); background: #C4E9DC; margin: 0 calc(24 * var(--u)) 0 calc(6 * var(--u)); }
.ct-act-t { flex: 1; font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; display: flex; flex-direction: column; } .ct-act-t small { font-size: calc(16 * var(--u)); font-weight: 600; color: #1E9B6B; font-variant-numeric: tabular-nums; }
.ct-act-go { width: calc(54 * var(--u)); height: calc(54 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #C9F2E4; color: #158A62; } .ct-act-go svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.ct-act-bar { position: absolute; left: 0; bottom: 0; height: 4px; background: linear-gradient(90deg, #3CC9A0, #22B57E); transition: width 1s linear; }
.ct-spk { width: calc(78 * var(--u)); height: calc(62 * var(--u)); border-radius: 999px; display: grid; place-items: center; background: #E9F7FF; color: #5B91B0; } .ct-spk svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .ct-spk.on { color: #3FA8E3; background: #DAF1FF; }
.ct-sport .ct-mic { background: #D7F5EA; color: #1E9B6B; }
.ct-bot { position: absolute; z-index: 3; top: calc(-100 * var(--u)); bottom: 0; width: calc(420 * var(--u)); }
.is-left .ct-bot { left: calc(50 * var(--u)); } .is-right .ct-bot { right: calc(330 * var(--u)); }
.ct-panel { position: relative; margin-top: calc(25 * var(--u)); height: calc(600 * var(--u)); min-height: 420px; border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.72), rgba(246, 252, 255,.55)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(54 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; display: flex; flex-direction: column; overflow: hidden; }
.ct-msgs > * { flex-shrink: 0; }
.ct-msgs { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: calc(38 * var(--u)) calc(30 * var(--u)) calc(10 * var(--u)) calc(36 * var(--u)); display: flex; flex-direction: column; gap: calc(28 * var(--u)); }
.ct-row { display: flex; align-items: flex-start; gap: calc(24 * var(--u)); } .ct-row.is-me { justify-content: flex-end; align-items: center; }
.ct-row > svg, .ct-row > span { width: calc(80 * var(--u)) !important; height: calc(80 * var(--u)) !important; } .ct-row > span svg { width: 100%; height: 100%; }
.ct-bub { max-width: calc(700 * var(--u)); border-radius: calc(30 * var(--u)); padding: calc(20 * var(--u)) calc(28 * var(--u)); font-size: calc(24 * var(--u)); line-height: 1.5; color: #12242E; }
.ct-me-b { background: var(--me, #DFF3FF); border-bottom-right-radius: calc(10 * var(--u)); box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-18 * var(--u)) rgba(63, 168, 227,.5); }
.ct-sport .ct-me-b { --me: #D9F6EC; } .ct-psy .ct-me-b { --me: #E3F4FF; }
.ct-bot-b { background: rgba(255,255,255,.95); border: 1.5px solid #fff; box-shadow: 0 calc(14 * var(--u)) calc(30 * var(--u)) calc(-20 * var(--u)) rgba(60, 146, 190,.4); border-top-left-radius: calc(12 * var(--u)); }
.ct-bub.is-risk { box-shadow: 0 0 0 2px #FFC2CF; }
.ct-bot-b .prose-chat pre { margin: calc(16 * var(--u)) 0 calc(4 * var(--u)); background: linear-gradient(180deg, #EEF6FB, #E8F2F8); border: 1.5px solid #fff; border-radius: calc(18 * var(--u)); padding: calc(18 * var(--u)) calc(24 * var(--u)); font-size: calc(24 * var(--u)); line-height: 1.6; color: #1B2F3A; overflow-x: auto; }
.tk-k { color: #3F9EE0; } .tk-f { color: #2F6BE6; } .tk-n { color: #2F6BE6; } .tk-s { color: #1E9B6B; } .tk-c { color: #889CA6; font-style: italic; }
.ct-caret { display: inline-block; width: 8px; height: 18px; margin-left: 3px; vertical-align: middle; border-radius: 2px; background: #6CC9FF; animation: pulse 1s infinite; }
.ct-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 10px; font-size: 12.5px; color: #687D88; } .ct-meta button { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; } .ct-meta button:hover { color: #3FA8E3; }
.ct-time { font-size: 12px; color: #687D88; text-align: right; margin-top: 4px; }
.ct-typing { padding: calc(22 * var(--u)) calc(28 * var(--u)); }
.ct-risk { margin: 10px 0 0 calc(104 * var(--u)); display: grid; gap: 8px; max-width: 640px; }
.ct-chips { display: flex; flex-wrap: wrap; gap: calc(16 * var(--u)); padding-left: calc(2 * var(--u)); }
.ct-chips button { display: inline-flex; align-items: center; gap: calc(14 * var(--u)); height: calc(61 * var(--u)); padding: 0 calc(28 * var(--u)); border-radius: 999px; background: linear-gradient(180deg, #EFF9FF, #E3F5FF); border: 1.5px solid #CFEDFF; font-size: calc(23 * var(--u)); font-weight: 600; color: #12242E; transition: transform .15s; } .ct-chips button:hover { transform: translateY(-2px); }
.ct-chips button svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); color: #3FA8E3; }
.ct-chips button.is-soft { background: rgba(255,255,255,.7); border-color: #E7F6FF; font-weight: 500; font-size: calc(19 * var(--u)); }
.ct-sport .ct-chips button:not(.is-soft) { background: linear-gradient(180deg, #E5FAF2, #D7F5EA); border-color: #B8EBD7; } .ct-sport .ct-chips button svg { color: #1E9B6B; }
.ct-input { position: relative; display: flex; align-items: center; gap: calc(14 * var(--u)); margin: calc(10 * var(--u)) calc(24 * var(--u)) 0; min-height: calc(95 * var(--u)); padding: calc(10 * var(--u)) calc(16 * var(--u)) calc(10 * var(--u)) calc(30 * var(--u)); border-radius: calc(48 * var(--u)); background: rgba(255,255,255,.95); border: 1.5px solid #fff; box-shadow: 0 calc(14 * var(--u)) calc(34 * var(--u)) calc(-22 * var(--u)) rgba(60, 146, 190,.5); }
.ct-clip { color: #849BA8; } .ct-clip svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); } .ct-clip:hover { color: #3FA8E3; }
.ct-input textarea { flex: 1; border: 0; outline: 0; resize: none; background: transparent; font: inherit; font-size: calc(28 * var(--u)); color: #12242E; max-height: 140px; padding: calc(8 * var(--u)) calc(10 * var(--u)); }
.ct-input textarea::placeholder { color: #8A9EA8; }
.ct-rec { display: flex; align-items: center; gap: 3px; } .ct-rec i { display: block; width: 4px; border-radius: 3px; background: #FF6F8E; }
.ct-sep { width: 1.5px; height: calc(46 * var(--u)); background: #DCEAF3; }
.ct-mic { width: calc(62 * var(--u)); height: calc(62 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #E9F7FF; color: #3FA8E3; } .ct-mic svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .ct-mic.on { background: #FFE3E8; color: #E0435E; }
.ct-send { width: calc(84 * var(--u)); height: calc(58 * var(--u)); border-radius: 999px; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(63, 168, 227,.75); } .ct-send svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); } .ct-send:disabled { opacity: .55; }
.ct-note { display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 11.5px; color: #8A9EA8; padding: 8px 12px 10px; }
@media (max-width: 1023px) {
  .ct { --u: 1px; }
  .sp-head { margin-top: 2px; width: 100%; gap: 10px; } .sp-back { width: 36px; height: 36px; } .sp-ava { width: 52px; height: 52px; } .sp-name { font-size: 24px; } .sp-st { font-size: 13px; }
  .sp-sky { height: auto; padding: 14px; margin-top: 12px; border-radius: 26px; }
  .sp-card { flex-direction: column; width: 100%; height: auto; padding: 10px 14px 18px; border-radius: 24px; } .sp-bot { width: 100%; height: 200px; margin: 0; } .sp-body { padding: 0; text-align: center; }
  .sp-body h2 { font-size: 28px; margin: 0 0 12px; } .sp-bubble { font-size: 17px; margin: 0 0 16px; padding: 10px 18px; } .sp-bubble::before { display: none; }
  .sp-btns { flex-direction: column; gap: 10px; } .sp-yes, .sp-calm { white-space: normal; text-align: center; min-width: 0; height: 52px; font-size: 16px; justify-content: center; gap: 8px; border-radius: 18px; } .sp-yes svg, .sp-calm svg { width: 20px; height: 20px; } .sp-yes svg:last-child, .sp-calm svg:last-child { width: 16px; }
  .sp-mini { justify-content: center; margin: 12px 0 0; text-align: center; } .sp-sky, .sp-card { max-width: 100%; min-width: 0; }
  .sp-input { height: 64px; gap: 8px; padding: 0 8px; border-radius: 26px; margin-top: 12px; } .sp-plus { width: 42px; height: 42px; } .sp-plus svg { width: 20px; height: 20px; } .sp-field { height: 46px; padding: 0 12px 0 16px; } .sp-field input { font-size: 16px; } .sp-field svg { width: 22px; height: 22px; } .sp-send { width: 48px; height: 46px; } .sp-send svg { width: 20px; height: 20px; }
  .ct-hero { height: 150px; margin-top: 60px; border-radius: 26px; }
  .ct-head, .is-left .ct-head, .is-right .ct-head { left: 18px; right: auto; top: 24px; max-width: 58%; }
  .ct-name { font-size: 28px; } .ct-pill { font-size: 12px; padding: 2px 9px; margin-left: 8px; } .ct-sub { font-size: 13.5px; }
  .ct-tools { margin-top: 12px; gap: 8px; } .ct-voice { height: 40px; font-size: 14px; gap: 6px; padding: 0 8px 0 12px; } .ct-voice > svg { width: 18px; height: 18px; } .ct-sw { width: 42px; height: 24px; } .ct-sw i { width: 18px; height: 18px; top: 3px; left: 3px; } .ct-sw.on i { transform: translateX(18px); }
  .ct-status { display: none; } .ct-icon { width: 34px; height: 34px; } .ct-icon svg { width: 16px; height: 16px; }
  .ct-back { left: auto; right: 10px; top: 10px; width: 34px; height: 34px; } .ct-back svg { width: 18px; height: 18px; }
  .ct-ph { margin-top: 2px; width: 100%; gap: 10px; } .ct-ph-back { width: 38px; height: 36px; border-radius: 12px; } .ct-ph-back svg { width: 20px; height: 20px; } .ct-ph-t { font-size: 26px; } .ct-ph-st { display: none; }
  .ct-hero.is-tall { height: 170px; margin-top: 60px; } .ct-head2 { left: 14px; top: 16px; gap: 8px; max-width: 60%; } .ct-badge { width: 48px; height: 48px; } .ct-name2 { font-size: 22px; } .ct-sub2 { font-size: 13px; }
  .ct-tags { margin: 10px 0 0 -56px; gap: 6px; } .ct-tags button { height: 34px; font-size: 13px; padding: 0 10px; gap: 5px; } .ct-tags button svg { width: 16px; height: 16px; }
  .ct-stamp { font-size: 11px; margin-left: 48px; } .ct-stamp.is-me { margin-right: 48px; }
  .ct-act { width: auto; height: 80px; margin-left: 48px; padding: 0 12px 0 0; border-radius: 20px; } .ct-act-3d { width: 96px; height: 76px; } .ct-act-vl { height: 36px; margin: 0 10px 0 0; } .ct-act-t { font-size: 15px; } .ct-act-t small { font-size: 12px; } .ct-act-go { width: 36px; height: 36px; } .ct-act-go svg { width: 18px; height: 18px; }
  .ct-spk { width: 40px; height: 40px; } .ct-spk svg { width: 18px; height: 18px; }
  .ct-ph-ic { width: 36px; height: 36px; border-radius: 12px; } .ct-ph-ic svg { width: 18px; height: 18px; } .ct-psy .ct-ph-t { font-size: 24px; }
  .ct-ph-spk { position: static; margin-left: auto; width: 40px; height: 38px; border-radius: 12px; } .ct-ph-spk svg { width: 18px; height: 18px; }
  .ct-psy .ct-hero.is-tall { height: 150px; margin-top: 60px; } .ct-name2.is-big { font-size: 26px; } .ct-sub2.is-big { font-size: 14px; } .ct-psy .ct-head2 { left: 16px; top: 34px; }
  .ct-breath { width: auto; height: 90px; margin-left: 48px; padding: 0 12px 0 0; border-radius: 20px; } .ct-breath-3d { width: 96px; height: 86px; } .ct-breath-t { font-size: 15px; } .ct-breath-go { height: 38px; font-size: 14px; padding: 0 10px 0 14px; gap: 4px; } .ct-breath-go svg { width: 16px; height: 16px; }
  .ct-bot, .is-left .ct-bot, .is-right .ct-bot { left: auto; right: 0; width: 42%; top: -64px; }
  .ct-panel { height: calc(100dvh - 330px); border-radius: 26px; margin-top: 12px; }
  .ct-sport .ct-panel, .ct-psy .ct-panel { height: calc(100dvh - 390px); min-height: 360px; }
  .ct-msgs { padding: 16px 12px 8px; gap: 14px; } .ct-row { gap: 8px; }
  .ct-row > svg, .ct-row > span { width: 40px !important; height: 40px !important; }
  .ct-bub { max-width: 80%; font-size: 15px; padding: 10px 14px; border-radius: 20px; } .ct-bot-b .prose-chat pre { font-size: 13px; padding: 10px 12px; border-radius: 12px; }
  .ct-risk { margin-left: 48px; }
  .ct-chips { gap: 8px; } .ct-chips button { height: 40px; font-size: 14px; padding: 0 14px; gap: 6px; } .ct-chips button svg { width: 18px; height: 18px; } .ct-chips button.is-soft { font-size: 13px; }
  .ct-input { margin: 6px 10px 0; min-height: 56px; padding: 6px 8px 6px 14px; gap: 6px; border-radius: 28px; } .ct-clip svg { width: 22px; height: 22px; } .ct-input textarea { font-size: 16px; } .ct-sep { display: none; }
  .ct-mic { width: 40px; height: 40px; } .ct-mic svg { width: 19px; height: 19px; } .ct-send { width: 52px; height: 40px; } .ct-send svg { width: 19px; height: 19px; }
}
`

export { BOT_PRESETS }

const SUP_CSS = `
.ct-sup { display: flex; align-items: center; gap: 14px; margin: 0 0 14px; padding: 14px 18px; border-radius: 22px; background: linear-gradient(120deg, #FFE6F2, #EAF7FF 60%, #E6F2FF); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 14px 30px -22px rgba(200,60,140,.6); position: relative; z-index: 2; }
.ct-sup-heart { flex: none; width: 46px; height: 46px; border-radius: 16px; display: grid; place-items: center; font-size: 24px; background: #fff; }
.ct-sup-t { flex: 1; min-width: 0; } .ct-sup-t b { display: block; font-size: 16px; color: #8A1F5E; } .ct-sup-t small { display: block; margin-top: 2px; font-size: 13px; color: #4A5E6E; line-height: 1.4; } .ct-sup-t a { font-weight: 800; color: #C2185B; }
.ct-sup-go { flex: none; padding: 10px 14px; border-radius: 999px; background: #fff; color: #3EADF0; font-weight: 800; font-size: 13.5px; white-space: nowrap; }
.ct-sup-x { flex: none; width: 32px; height: 32px; border-radius: 50%; background: rgba(255,255,255,.7); color: #5A7080; }
.ct-chips .is-sup { background: linear-gradient(120deg, #FFE3F1, #E7F5FF) !important; border-color: #F5B8D8 !important; color: #8A1F5E !important; font-weight: 700; }
@media (max-width: 640px) { .ct-sup { flex-wrap: wrap; padding: 12px 14px; } .ct-sup-go { order: 3; width: 100%; text-align: center; } .ct-sup-x { position: absolute; top: 8px; right: 8px; } }
`
