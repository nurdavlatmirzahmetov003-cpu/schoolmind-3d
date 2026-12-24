// 11-кезең: демалыс, медитация, мини-ойын, достық, эмоция бөлісу және уақыт балансы (Сергек басты рөлде).
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Wind } from 'lucide-react'
import { speak, stopSpeaking } from '../lib/voice'
import { ROBOTS } from '../data/robots'
import { useApp } from '../lib/store'
import { Button, IconButton, Chip, Card, Callout, Tile, Tiles, Modal, Actions } from './ui'
import { uiSound, chime } from '../lib/fx'

const ymd = (x = new Date()) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0')
const say = (t) => speak(t, { voice: ROBOTS.sport.voice, force: true })

// Үзіліс аралығы: 1–4-сынып 15 мин, 5–9 — 25 мин, 10–11 — 30 мин
export const breakEvery = (grade) => (grade <= 4 ? 15 : grade <= 9 ? 25 : 30) * 60000

// ---------- Фондық табиғат дыбысы (WebAudio: жел мен су сылдыры; файл жүктелмейді) ----------
function useNature(on) {
  const ref = useRef(null)
  useEffect(() => {
    if (!on) return
    let ctx
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
      let last = 0
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2 } // қоңыр шу — жұмсақ жел
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700
      const g = ctx.createGain(); g.gain.value = 0
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 0.025
      lfo.connect(lg).connect(g.gain)
      src.connect(lp).connect(g).connect(ctx.destination)
      src.start(); lfo.start()
      g.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 3)
      ref.current = ctx
    } catch { /* дыбыс жоқ — медитация дыбыссыз да жүреді */ }
    return () => { try { ctx?.close() } catch { /* жабық */ } }
  }, [on])
}

// ---------- Тыныс алу (4-4-4-4 «шаршы тыныс») ----------
function Breath({ seconds = 60, onDone }) {
  const [t, setT] = useState(0)
  useEffect(() => { if (t >= seconds) { onDone?.(); return } const x = setTimeout(() => setT(v => v + 1), 1000); return () => clearTimeout(x) }, [t, seconds, onDone])
  const ph = Math.floor(t / 4) % 4
  const label = ['Дем ал…', 'Ұста…', 'Дем шығар…', 'Ұста…'][ph]
  return (
    <div className="wb-breath">
      <motion.div className="wb-orb" animate={{ scale: ph === 0 ? 1.35 : ph === 2 ? 0.8 : ph === 1 ? 1.35 : 0.8 }} transition={{ duration: 4, ease: 'easeInOut' }} />
      <b>{label}</b><small>{seconds - t} с</small>
    </div>
  )
}

// ---------- Мини-ойын: «Екілік санды тез тап» (60 секунд) ----------
function BinaryRush({ onDone }) {
  const [left, setLeft] = useState(60)
  const [score, setScore] = useState(0)
  const [n, setN] = useState(() => 1 + Math.floor(Math.random() * 15))
  const opts = useMemo(() => {
    const s = new Set([n]); while (s.size < 4) s.add(1 + Math.floor(Math.random() * 15))
    return [...s].sort(() => Math.random() - 0.5)
  }, [n])
  useEffect(() => { if (left <= 0) { onDone?.(score); return } const x = setTimeout(() => setLeft(v => v - 1), 1000); return () => clearTimeout(x) }, [left]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (v) => { if (left <= 0) return; if (v === n) { chime('ok'); setScore(s => s + 1) } else chime('bad'); setN(1 + Math.floor(Math.random() * 15)) }
  return (
    <div className="wb-game">
      <p className="wb-gq">Қай екілік сан <b>{n}</b>-ге тең?</p>
      <Tiles min={120} className="wb-gopts">{opts.map(v => <Tile key={v} className="wb-bin" disabled={left <= 0} title={v.toString(2).padStart(4, '0')} onClick={() => pick(v)} />)}</Tiles>
      <p className="wb-gs">⏱️ {left} с · ✅ {score}</p>
    </div>
  )
}

// ---------- Ақылды үзіліс ----------
const ACTS = [
  { id: 'breath', e: '🌬️', t: 'Тыныс алу', d: '1 минут' },
  { id: 'eyes', e: '👀', t: 'Көзге 20-20-20', d: '20 секунд' },
  { id: 'move', e: '🙆', t: 'Иық пен мойын', d: '1 минут' },
  { id: 'water', e: '💧', t: 'Су ішу', d: '30 секунд' },
  { id: 'game', e: '🎮', t: 'Екілік санды тап', d: '1 минут ойын' },
  { id: 'calm', e: '🧘', t: 'Медитация', d: '1 · 3 · 5 мин' },
]
const MOVES = ['Иығыңды артқа 5 рет айналдыр', 'Басыңды оңға-солға ақырын еңкейт', 'Қолыңды жоғары созып, 3 рет терең дем ал', 'Орныңнан тұрып, 10 рет аяқ ұшына көтеріл']

export function BreakCard({ onClose, reason }) {
  const [act, setAct] = useState(reason === 'fun' ? 'game' : reason === 'breath' ? 'breath' : null)
  const [left, setLeft] = useState(0)
  const [result, setResult] = useState(null)
  const start = (a) => {
    uiSound('tap'); setAct(a); setResult(null)
    const sec = { eyes: 20, move: 60, water: 30 }[a]
    if (sec) setLeft(sec)
    if (a === 'eyes') say('Терезеден алыстағы бір затқа жиырма секунд қара. Көзің демалады.')
    if (a === 'move') say('Бірге бір минут қозғалайық!')
    if (a === 'water') say('Бір стақан су ішіп ал. Миға су керек!')
    if (a === 'breath') say('Төрт санаймыз: дем ал, ұста, дем шығар, ұста.')
  }
  useEffect(() => { if (!left) return; const x = setTimeout(() => setLeft(v => v - 1), 1000); return () => clearTimeout(x) }, [left])
  useEffect(() => () => stopSpeaking(), [])
  const timed = ['eyes', 'move', 'water'].includes(act)
  return (
    <Modal open onClose={onClose} label="Үзіліс" className="wb-card wb-break">
      <style>{CSS}</style>
      <div className="wb-head"><img src="/robots/sport.webp" alt="" /><div><h3>Үзіліс уақыты! <Wind size={18} /></h3>
        <p>{reason === 'fun' ? 'Сергек: «Сабақ бітті — енді 1 минут ойнап, миды жаттықтырайық!»' : reason === 'hard' ? 'Сергек: «Қиындау болды ғой — 1 минут демалсақ, ми жаңарып шығады.»' : 'Сергек: «Миың жақсы жұмыс істеуі үшін қысқа үзіліс жасайық. Біреуін таңда!»'}</p></div></div>
      {!act && <Tiles min={130} className="wb-acts">{ACTS.map(a => <Tile key={a.id} icon={a.e} title={a.t} sub={a.d} onClick={() => a.id === 'calm' ? (location.hash = '/calm/meditate') : start(a.id)} />)}</Tiles>}
      {act === 'breath' && <Breath seconds={60} onDone={() => setResult('Жарайсың! Тыныс тынышталды.')} />}
      {act === 'game' && !result && <BinaryRush onDone={(sc) => setResult(`Ойын бітті! ${sc} дұрыс жауап 🎉`)} />}
      {timed && <div className="wb-timer"><b>{left}</b><p>{left > 0 ? (act === 'move' ? MOVES[Math.min(3, Math.floor((60 - left) / 15))] : act === 'eyes' ? '6 метр алыстағы затқа қара, көзіңді жыпылықтат' : 'Бір стақан су іш — асықпай') : 'Жарайсың! Енді жалғастырамыз.'}</p></div>}
      {result && <Callout tone="ok" className="wb-res">{result}</Callout>}
      <Actions align="center" className="wb-b">
        {act && <Button variant="secondary" onClick={() => { setAct(null); setLeft(0); setResult(null) }}>Басқасын таңдау</Button>}
        <Button onClick={onClose}>{act ? 'Сабаққа оралу' : 'Кейінірек'}</Button>
      </Actions>
    </Modal>
  )
}

// ---------- Медитация (1, 3, 5 минут; қазақша дауыс + табиғат дыбысы) ----------
const SCRIPT = [
  'Ыңғайлы отыр. Иығыңды босат. Көзіңді жұмсаң да болады.',
  'Мұрыныңмен баяу дем ал… және ауызыңмен ақырын шығар.',
  'Тынысыңды бақыла. Ол өз-өзінен келіп-кетіп жатыр.',
  'Ой келсе — ештеңе етпейді. Оны бұлт сияқты өткізіп жібер де, тынысыңа орал.',
  'Табандарыңның еденге тиіп тұрғанын сез. Сен осы жердесің, қауіпсізсің.',
  'Иығың, қолың, бетің жұмсарып келеді.',
  'Өзіңе жылы сөз айт: мен тырысып жүрмін, мен жақсы адаммын.',
  'Тағы бір рет терең дем ал… және шығар.',
]
export function Meditation() {
  const [min, setMin] = useState(null)
  const [t, setT] = useState(0)
  const total = (min || 0) * 60
  useNature(!!min && t < total)
  useEffect(() => {
    if (!min) return
    if (t >= total) { say('Медитация аяқталды. Көзіңді ақырын аш. Жарайсың!'); return }
    const step = Math.max(20, Math.floor(total / SCRIPT.length))
    if (t % step === 0) say(t === 0 ? 'Бастаймыз. ' + SCRIPT[0] : SCRIPT[Math.min(SCRIPT.length - 1, Math.floor(t / step))])
    const x = setTimeout(() => setT(v => v + 1), 1000); return () => clearTimeout(x)
  }, [min, t, total])
  useEffect(() => () => stopSpeaking(), [])
  const mm = Math.floor((total - t) / 60), ss = String((total - t) % 60).padStart(2, '0')
  return (
    <div className="wb-med">
      <style>{CSS}</style>
      <img src="/robots/sport.webp" alt="" className="wb-med-r" />
      <h1>🧘 Медитация</h1>
      <p>Сергекпен бірге тыныштал. Қазақша дауыс жетелейді, фонда жеңіл жел мен табиғат дыбысы.</p>
      {!min ? <Tiles min={90} className="wb-mins">{[1, 3, 5].map(m => <Tile key={m} icon={m} title="минут" onClick={() => { uiSound('tap'); setT(0); setMin(m) }} />)}</Tiles> : <>
        <motion.div className="wb-orb big" animate={{ scale: [0.85, 1.3, 0.85] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} />
        <p className="wb-med-t">{t < total ? `${mm}:${ss}` : 'Аяқталды ✨'}</p>
        <Actions align="center" className="wb-b"><Button variant="secondary" onClick={() => { stopSpeaking(); setMin(null); setT(0) }}>{t < total ? 'Тоқтату' : 'Тағы бір рет'}</Button><Button href="#/lessons">Сабақтарға</Button></Actions>
      </>}
    </div>
  )
}

// ---------- «Досыңнан хабар алатын уақыт келді!» (күніне бір рет) ----------
const FRIEND = [
  'Бүгін досыңа бір жылы сөз жаз 💌',
  'Сыныптасыңнан «Көмек керек пе?» деп сұра 🤝',
  'Бүгін үйренген бір қызық нәрсені досыңа айтып бер 💡',
  'Ұзақ сөйлеспеген досыңа «Қалайсың?» деп жаз 👋',
  'Досыңның бір жетістігін байқап, мақта 🌟',
  'Отбасыңнан біреуге бүгін алғыс айт 🙏',
  'Досыңмен бірге 5 минут серуенде 🚶',
]
export function FriendCard({ compact = false }) {
  const { s, set, reward } = useApp()
  const today = ymd()
  const wb = s.wellbeing || {}
  const idx = useMemo(() => { const d = new Date(); return (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % FRIEND.length }, [])
  if (wb.friendDone === today) return compact ? null : <Callout tone="ok" icon="💚">Бүгінгі достық тапсырмасы орындалды. Жарайсың!</Callout>
  const done = () => { uiSound('tap'); chime('win'); set(x => ({ ...x, wellbeing: { ...(x.wellbeing || {}), friendDone: today } })); reward({ xp: 10, coins: 2, reason: 'Достық тапсырмасы', showCelebration: false }) }
  return (
    <Card className="wb-fr">
      <style>{CSS}</style>
      <span className="wb-fr-e" aria-hidden="true">🤗</span>
      <div><Chip tone="info">Досыңнан хабар алатын уақыт келді!</Chip><b>{FRIEND[idx]}</b>
        <Actions className="wb-fr-b"><Button size="sm" variant="secondary" href="#/messages" onClick={() => uiSound('open')}>Хабар жазу</Button><Button size="sm" variant="secondary" href="#/friends" onClick={() => uiSound('open')}>Бірге</Button><Button size="sm" variant="ok" onClick={done}>Орындадым +10 XP</Button></Actions></div>
    </Card>
  )
}

// ---------- Сабақтан кейін эмоция бөлісу (тек оқушының өз әрекетімен) ----------
const FEEL = [{ e: '🤩', t: 'Керемет' }, { e: '😊', t: 'Жақсы' }, { e: '😐', t: 'Қалыпты' }, { e: '😕', t: 'Қиын болды' }, { e: '😴', t: 'Шаршадым' }]
export function MoodShare({ lesson }) {
  const [f, setF] = useState(null)
  const [msg, setMsg] = useState('')
  const share = async () => {
    const text = `Бүгін Ayala AI-да «${lesson.title}» сабағын өттім ${f.e} — ${f.t.toLowerCase()}!`
    try { if (navigator.share) { await navigator.share({ text }); setMsg('Бөлістің 💙'); return } } catch { return }
    try { await navigator.clipboard.writeText(text); setMsg('Мәтін көшірілді — досыңа жібере аласың.') } catch { setMsg(text) }
  }
  return (
    <Card tone="tint" className="wb-ms" title="Бүгін сабақ қалай болды?">
      <style>{CSS}</style>
      <Tiles min={64} className="wb-ms-o">{FEEL.map(x => <Tile key={x.e} icon={x.e} title={x.t} on={f === x} onClick={() => { uiSound('tap'); setF(x); setMsg('') }} />)}</Tiles>
      {f && <Actions align="between" className="wb-ms-p"><span>{f.t === 'Қиын болды' || f.t === 'Шаршадым' ? 'Түсінікті. Демалып алсаң, ертең оңайырақ болады 💜' : 'Тамаша! Қаласаң, досыңмен бөліс.'}</span><Button size="sm" variant="soft" onClick={share}>Бөлісу</Button></Actions>}
      {msg && <small>{msg}</small>}
    </Card>
  )
}

// Сабақтың соңы (3.7): көңіл күйімен бөлісу және достық тапсырмасы — бір карточкада
export function FinishShare({ lesson }) {
  const { s, set, reward } = useApp()
  const today = ymd()
  const idx = useMemo(() => { const d = new Date(); return (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % FRIEND.length }, [])
  const friendDone = (s.wellbeing || {}).friendDone === today
  const [f, setF] = useState(null)
  const [msg, setMsg] = useState('')
  const share = async () => {
    const text = `Бүгін Ayala AI-да «${lesson.title}» сабағын өттім ${f.e} — ${f.t.toLowerCase()}!`
    try { if (navigator.share) { await navigator.share({ text }); setMsg('Бөлістің 💙'); return } } catch { return }
    try { await navigator.clipboard.writeText(text); setMsg('Мәтін көшірілді — досыңа жібере аласың.') } catch { setMsg(text) }
  }
  const done = () => { uiSound('tap'); chime('win'); set(x => ({ ...x, wellbeing: { ...(x.wellbeing || {}), friendDone: today } })); reward({ xp: 10, coins: 2, reason: 'Достық тапсырмасы', showCelebration: false }) }
  return (
    <Card tone="tint" className="wb-fs" title="Бүгін сабақ қалай болды?">
      <style>{CSS}</style>
      <Tiles min={60} className="wb-ms-o">{FEEL.map(x => <Tile key={x.e} icon={x.e} title={x.t} on={f === x} onClick={() => { uiSound('tap'); setF(x); setMsg('') }} />)}</Tiles>
      {f && <Actions align="between" className="wb-ms-p"><span>{f.t === 'Қиын болды' || f.t === 'Шаршадым' ? 'Түсінікті. Демалсаң, ертең оңайырақ болады 💜' : 'Тамаша! Досыңмен бөліс.'}</span><Button size="sm" variant="soft" onClick={share}>Бөлісу</Button></Actions>}
      {msg && <small>{msg}</small>}
      {!friendDone && <div className="wb-fs-fr"><span aria-hidden="true">🤗</span><p>{FRIEND[idx]}</p><Button size="sm" variant="ok" onClick={done}>Орындадым +10 XP</Button></div>}
    </Card>
  )
}

// ---------- Уақыт балансы: бүгінгі сабақ уақыты және түнгі еске салу ----------
const KEY = 'ayala_screen_v1'
export function useLessonClock(active) {
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => {
      try { const r = JSON.parse(localStorage.getItem(KEY) || '{}'); const d = ymd(); const m = r.d === d ? (r.m || 0) + 1 : 1; localStorage.setItem(KEY, JSON.stringify({ d, m })) } catch { /* жоқ */ }
    }, 60000)
    return () => clearInterval(t)
  }, [active])
}
export function minutesToday() { try { const r = JSON.parse(localStorage.getItem(KEY) || '{}'); return r.d === ymd() ? r.m || 0 : 0 } catch { return 0 } }
export function BalanceNote() {
  const h = new Date().getHours(), m = minutesToday()
  const night = h >= 22 || h < 6
  if (!night && m < 60) return null
  return (
    <Callout tone={night ? 'info' : 'warn'} icon={night ? '🌙' : '⏳'} className="wb-bal">
      {night ? 'Ұйықтайтын уақыт жақындады. Жақсы ұйқы — ертеңгі сабақтың жартысы. Қалғанын ертең жалғастырайық!' : `Бүгін ${m} минут оқыдың — керемет! Енді көзіңе және денеңе демалыс бер: серуенде немесе досыңмен сөйлес.`}
    </Callout>
  )
}

// ---------- Фокус: оқушы сұрақты оқымай тым жылдам басып жатса ----------
// focus.until — осы уақытқа дейін жауап нұсқалары сұрақ шыққаннан кейін 1,8 с бұғатталып тұрады («алдымен оқы»)
export const focus = { until: 0 }
export function FocusCard({ onClose }) {
  const [t, setT] = useState(0)
  // Дауыс тек 🔊 басылғанда (сабақта автоматты дыбыс жоқ)
  useEffect(() => { const x = setInterval(() => setT(v => v + 1), 1000); return () => { clearInterval(x); stopSpeaking() } }, [])
  const ph = Math.floor(t / 4) % 2
  return (
    <Modal open closable={false} label="Фокус" className="wb-card wb-focus">
      <style>{CSS}</style>
      <div className="wb-head"><img src="/robots/psy.webp" alt="" /><div><h3>Сәл асықпайық 💜 <IconButton className="wb-say" label="Дауыстап оқу" onClick={() => speak('Асықпайық. Бірге үш рет терең дем алайық.', { voice: ROBOTS.psy.voice, force: true })}>🔊</IconButton></h3>
        <p>Сезім: «Сен жауаптарды өте жылдам басып жатырсың — сұрақты оқып үлгермей қалуың мүмкін. Бұл қалыпты. Келесі 3 минутта нұсқалар сәл кешірек ашылады.»</p></div></div>
      <div className="wb-breath"><motion.div className="wb-orb" animate={{ scale: ph === 0 ? 1.3 : 0.85 }} transition={{ duration: 4, ease: 'easeInOut' }} /><b>{ph === 0 ? 'Дем ал…' : 'Дем шығар…'}</b><small>{Math.min(3, Math.floor(t / 8) + 1)} / 3 тыныс</small></div>
      <ul className="wb-tips"><li>👀 Сұрақты соңына дейін оқы</li><li>🤔 Әр нұсқаны бір секунд ойла</li><li>🎯 Жылдамдық емес, түсіну маңызды</li></ul>
      <Actions align="center" className="wb-b"><Button block disabled={t < 8} onClick={onClose}>{t < 8 ? `Тыныс аламыз… ${8 - t}` : 'Дайынмын, жалғастырамын'}</Button></Actions>
    </Modal>
  )
}

// ---------- Шаршау: Ayala-ның өз мүмкіндіктерін дер кезінде ұсыну ----------
export const HERE = [
  { id: 'game', e: '🎮', t: '1 минут ойын', d: 'Екілік санды тап' },
  { id: 'breath', e: '🌬️', t: '1 минут тыныс', d: 'Шаршы тыныс' },
]
export const AWAY = [
  { href: '#/calm/meditate', e: '🧘', t: 'Медитация', d: '1–5 минут, дауыспен' },
  { href: '#/pet/play', e: '🐾', t: 'Питомецпен ойна', d: 'My Pet' },
  { href: '#/games/garden', e: '🌷', t: 'Эмоция бағы', d: 'Гүл өсір' },
  { href: '#/games/memory', e: '🧠', t: 'Эмоция жұптары', d: 'Жеңіл ойын' },
  { href: '#/calm/ground', e: '🖐️', t: '5-4-3-2-1', d: 'Тынышталу әдісі' },
  { href: '#/chat/psy', e: '💜', t: 'Сезіммен сөйлес', d: 'Көңіл күй туралы' },
]
export function TiredCard({ why, onClose, onHere, onAway }) {
  useEffect(() => () => stopSpeaking(), [])
  return (
    <Modal open onClose={onClose} label="Демалыс ұсынысы" className="wb-card wb-tired">
      <style>{CSS}</style>
      <div className="wb-head"><img src="/robots/sport.webp" alt="" /><div><h3>Шаршаған сияқтысың 🌿 <IconButton className="wb-say" label="Дауыстап оқу" onClick={() => say('Шаршаған сияқтысың. Кішкене демалып алайық па?')}>🔊</IconButton></h3>
        <p>Сергек: «{why} Ми демалса, тезірек үйренеді. Біреуін таңда — сабағың сақталады.»</p></div></div>
      <p className="wb-sub">Осы жерде, сабақтан шықпай</p>
      <Tiles min={130} className="wb-acts">{HERE.map(a => <Tile key={a.id} icon={a.e} title={a.t} sub={a.d} onClick={() => onHere(a.id)} />)}</Tiles>
      <p className="wb-sub">Ayala-ның басқа бөлімдері</p>
      <Tiles min={130} className="wb-acts">{AWAY.map(a => <Tile key={a.href} icon={a.e} title={a.t} sub={a.d} onClick={() => onAway(a.href)} />)}</Tiles>
      <Actions align="center" className="wb-b"><Button variant="secondary" onClick={onClose}>Жоқ, жалғастырамын 💪</Button></Actions>
    </Modal>
  )
}

// ---------- Сабақты кейін жалғастыру (басқа бөлімге шыққанда) ----------
const RES = 'ayala_resume_v1'
export const saveResume = (o) => { try { sessionStorage.setItem(RES, JSON.stringify({ ...o, t: Date.now() })) } catch { /* жоқ */ } }
export function takeResume(id) {
  try { const r = JSON.parse(sessionStorage.getItem(RES) || 'null'); if (r && r.id === id && Date.now() - r.t < 3 * 3600000) { sessionStorage.removeItem(RES); return r } } catch { /* жоқ */ }
  return null
}

const CSS = `
.wb-say { margin-left: 4px; vertical-align: middle; }
.wb-card { width: min(560px, 100%); }
.wb-head { display: flex; gap: 12px; align-items: center; padding-right: 36px; } .wb-head img { width: 72px; height: auto; flex: none; }
.wb-head h3 { font: 800 var(--ui-fs-xl)/1.25 var(--ui-font-head); display: flex; gap: 6px; align-items: center; color: var(--ui-ink); }
.wb-head p { font-size: var(--ui-fs-sm); color: var(--ui-ink-2); margin-top: 4px; }
.wb-acts { margin-top: 12px; }
.wb-breath { margin-top: 16px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.wb-orb { width: 120px; height: 120px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #CFF5E7, #5BC8A8 60%, #2E9E84); box-shadow: 0 0 40px rgba(91,200,168,.5); }
.wb-orb.big { width: 170px; height: 170px; margin: 18px auto 0; }
.wb-breath b { font-size: 20px; } .wb-breath small { color: var(--ui-muted); }
.wb-timer { margin-top: 16px; text-align: center; } .wb-timer b { font-size: 48px; font-weight: 900; color: var(--ui-ok); } .wb-timer p { font-size: var(--ui-fs-md); font-weight: 700; }
.wb-res { margin-top: 12px; }
.wb-game { margin-top: 14px; text-align: center; } .wb-gq { font-size: var(--ui-fs-lg); } .wb-gq b { font-size: 26px; color: var(--ui-primary); }
.wb-gopts { margin-top: 10px; } .wb-bin { font-family: var(--ui-mono); font-size: 22px; letter-spacing: .12em; min-height: 60px; }
.wb-gs { margin-top: 8px; font-weight: 800; color: var(--ui-ink-2); }
.wb-b { margin-top: 16px; }
.wb-med { max-width: 640px; margin: 0 auto; padding: 10px 0 90px; text-align: center; color: var(--ui-ink); }
.wb-med-r { width: 110px; height: auto; } .wb-med h1 { font: 800 clamp(24px, 3vw, 32px)/1.2 var(--ui-font-head); } .wb-med > p { color: var(--ui-ink-2); margin-top: 6px; }
.wb-mins { margin: 18px auto 0; max-width: 360px; } .wb-mins .ui-tile-i { font-size: 30px; font-weight: 900; color: var(--ui-ok); }
.wb-med-t { margin-top: 18px; font-size: 34px; font-weight: 900; color: var(--ui-ok); font-variant-numeric: tabular-nums; }
.wb-fr { display: flex; gap: 12px; align-items: flex-start; } .wb-fr-e { font-size: 32px; line-height: 1; }
.wb-fr b { display: block; margin-top: 6px; font-size: var(--ui-fs-md); color: var(--ui-ink); } .wb-fr-b { margin-top: 10px; }
.wb-ms, .wb-fs { margin: 16px auto 0; max-width: 560px; }
.wb-fs-fr { margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--ui-line-2); display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 10px; align-items: center; } .wb-fs-fr > span { font-size: 26px; } .wb-fs-fr p { margin: 0; font-size: var(--ui-fs-sm); font-weight: 700; color: var(--ui-ink); } .wb-fs-fr .ui-btn { grid-column: 2; justify-self: start; } .wb-ms-p { margin-top: 10px; font-size: var(--ui-fs-sm); } .wb-ms small { display: block; margin-top: 6px; color: var(--ui-muted); }
.wb-sub { margin-top: 14px; font-size: var(--ui-fs-xs); font-weight: 800; color: var(--ui-muted); text-transform: uppercase; letter-spacing: .04em; }
.wb-tips { margin: 12px 0 0; padding: 0; list-style: none; display: grid; gap: 6px; } .wb-tips li { padding: 8px 12px; border-radius: var(--ui-r-sm); background: var(--ui-info-soft); color: var(--ui-info); font-weight: 700; font-size: var(--ui-fs-sm); }
@media (max-width: 560px) { .wb-head img { width: 52px; } }
`
