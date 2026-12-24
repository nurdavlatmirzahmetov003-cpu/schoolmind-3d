import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Wand2, RotateCcw, Sprout } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { Spinner, SourceBadge } from '../components/ui'
import Markdown from '../components/Markdown'
import { Companion } from '../pages/Games'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { api } from '../lib/api'
import { chime, fireworks, pop } from '../lib/fx'

// ---------------- Emotion Mixer ----------------
const MIX_NAMES = {
  'anxiety+joy': ['Толқу', 'Жаңа нәрсе алдындағы қуанышты қобалжу — мысалы, сахнаға шығар алдында.'],
  'joy+sadness': ['Сағыныш / ностальгия', 'Жақсы естеліктерді еске алғанда қуаныш пен мұң бірге келеді.'],
  'anger+sadness': ['Ренжу', 'Жақын адам ренжіткенде ашу мен мұң қатар жүреді.'],
  'fear+surprise': ['Шошу', 'Күтпеген қауіпті жағдайда таңғалу мен қорқыныш араласады.'],
  'calm+joy': ['Бақыт', 'Тыныш қуаныш — ең жайлы күй.'],
  'anger+disappointment': ['Наразылық', 'Үміт ақталмағанда ашу пайда болады.'],
  'anxiety+sadness': ['Жабырқау', 'Уайым мен мұң бірге — сенімді адаммен сөйлесу көмектеседі.'],
  'joy+surprise': ['Сүйсіну', 'Күтпеген жақсы жаңалық!'],
}
export function EmotionMixer() {
  const { reward, unlock } = useApp()
  const [mix, setMix] = useState({ joy: 60, anxiety: 40 })
  const [ai, setAi] = useState(null)
  const [busy, setBusy] = useState(false)
  const keys = Object.keys(mix)
  const total = keys.reduce((s, k) => s + mix[k], 0) || 1
  const pct = Object.fromEntries(keys.map(k => [k, Math.round((mix[k] / total) * 100)]))
  const combo = MIX_NAMES[[...keys].sort().slice(0, 2).join('+')] || (keys.length > 1 ? ['Аралас сезім', 'Бір мезгілде бірнеше сезім болуы — мүлдем қалыпты!'] : null)
  const toggle = (k) => setMix(m => { const n = { ...m }; if (n[k] !== undefined) delete n[k]; else if (Object.keys(n).length < 3) n[k] = 50; return n })
  const analyze = async () => {
    setBusy(true)
    const desc = keys.map(k => `${pct[k]}% ${EMOTIONS[k].kk}`).join(', ')
    try { const r = await api('/api/generate', { prompt: `Оқушы қазір мынадай аралас сезімде: ${desc}. Аралас сезімдердің қалыпты екенін жылы түсіндір, бұл қандай жағдайда болатынына 1 мысал келтір, және 1 пайдалы кеңес бер. 4-5 сөйлем.` }); setAi({ text: r.text, source: 'gemini' }) }
    catch { setAi({ text: `**${desc}** — бұл ${combo ? '«' + combo[0] + '»' : 'аралас күй'}. ${combo?.[1] || ''}\n\nАралас сезімдер — миыңның жағдайды жан-жақты бағалап жатқанының белгісі. Әр сезімді атап, қабылдау — эмоционалды интеллекттің маңызды дағдысы 💜`, source: 'local' }) }
    setBusy(false); reward({ xp: 20, coins: 6, reason: 'Сезімдер зертханасы' }); unlock('mixer')
  }
  let acc = 0
  return (
    <div className="grid lg:grid-cols-[1fr_1fr] gap-4">
      <div className="card p-5">
        <div className="font-bold">1. 3 эмоцияға дейін таңда</div>
        <div className="grid grid-cols-4 gap-2 mt-2">{EMO_KEYS.map(k => <button key={k} onClick={() => toggle(k)} className={`rounded-2xl p-2 border-2 transition ${mix[k] !== undefined ? 'bg-white shadow' : 'bg-white/50 border-transparent'}`} style={mix[k] !== undefined ? { borderColor: EMOTIONS[k].color } : undefined}><div className="text-2xl">{EMOTIONS[k].emoji}</div><div className="text-[11px] font-bold">{EMOTIONS[k].kk}</div></button>)}</div>
        <div className="font-bold mt-5">2. Қарқындылығын реттe</div>
        {keys.map(k => <div key={k} className="mt-3"><div className="flex justify-between text-sm font-bold"><span>{EMOTIONS[k].emoji} {EMOTIONS[k].kk}</span><span>{pct[k]}%</span></div><input type="range" min="5" max="100" value={mix[k]} onChange={e => setMix(m => ({ ...m, [k]: +e.target.value }))} className="w-full" style={{ accentColor: EMOTIONS[k].color }} /></div>)}
        <button className="btn btn-primary w-full mt-5" disabled={!keys.length || busy} onClick={analyze}>{busy ? <Spinner label="ЖИ талдап жатыр…" /> : <><Wand2 size={18} /> ЖИ түсіндірмесі</>}</button>
      </div>
      <div className="card p-5 flex flex-col items-center">
        <svg viewBox="0 0 200 240" className="w-48 sm:w-56" role="img" aria-label="Сезім колбасы">
          <defs><clipPath id="flask"><path d="M80 20 h40 v60 l55 120 q8 25 -20 25 h-110 q-28 0 -20 -25 l55 -120z" /></clipPath></defs>
          <g clipPath="url(#flask)">
            <rect x="0" y="0" width="200" height="240" fill="#F2FAFF" />
            {keys.map(k => { const h = (pct[k] / 100) * 150; const y = 225 - acc - h; acc += h; return <motion.rect key={k} x="0" width="200" fill={EMOTIONS[k].color} opacity=".85" initial={false} animate={{ y, height: h }} transition={{ type: 'spring', damping: 18 }} /> })}
            {[0, 1, 2, 3, 4].map(i => <motion.circle key={i} cx={70 + i * 15} r={3 + (i % 3)} fill="#fff" opacity=".7" animate={{ cy: [220, 80], opacity: [0.8, 0] }} transition={{ duration: 2 + i * 0.4, repeat: Infinity, delay: i * 0.5 }} />)}
          </g>
          <path d="M80 20 h40 v60 l55 120 q8 25 -20 25 h-110 q-28 0 -20 -25 l55 -120z" fill="none" stroke="#5CC7FF" strokeWidth="4" />
          <rect x="72" y="12" width="56" height="12" rx="6" fill="#5CC7FF" />
        </svg>
        {combo && <div className="text-center mt-2"><div className="text-2xl font-black grad-text">{combo[0]}</div><p className="text-sm muted">{combo[1]}</p></div>}
        {ai && <div className="mt-3 bg-white/80 rounded-2xl p-3 w-full"><SourceBadge source={ai.source} /><div className="mt-1"><Markdown text={ai.text} /></div></div>}
      </div>
    </div>
  )
}

// ---------------- Emotion Garden ----------------
const PLANTS = [{ e: '🌷', n: 'Қызғалдақ' }, { e: '🌻', n: 'Күнбағыс' }, { e: '🌸', n: 'Сакура' }, { e: '🌳', n: 'Емен' }, { e: '🍀', n: 'Жоңышқа' }, { e: '🌵', n: 'Кактус' }, { e: '🌺', n: 'Гибискус' }, { e: '🍄', n: 'Саңырауқұлақ' }]
export function Garden() {
  const { s, set, unlock } = useApp()
  const [type, setType] = useState(0)
  const seeds = Math.max(0, Math.floor(s.xp / 120) + Object.keys(s.achievements).length - s.garden.length)
  const plant = (e) => {
    if (seeds <= 0 && !s.profile.demo) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100
    if (y < 25) return
    set(st => ({ ...st, garden: [...st.garden, { id: uid(), type, x, y, date: new Date().toISOString() }] }))
    chime('ok'); pop(e.clientX / innerWidth, e.clientY / innerHeight)
    if (s.garden.length + 1 >= 5) unlock('garden_5')
  }
  const sorted = useMemo(() => [...s.garden].sort((a, b) => a.y - b.y), [s.garden])
  return (
    <div className="grid lg:grid-cols-[1fr_280px] gap-4">
      <div className="card overflow-hidden">
        <div onClick={plant} className="relative h-[380px] sm:h-[460px] cursor-pointer select-none" style={{ background: 'linear-gradient(#bfe9ff 0%, #e6f7ff 24%, #b9f0a6 25%, #8fdc7e 100%)' }} role="button" aria-label="Бақшаға отырғызу">
          <motion.div className="absolute top-6 right-10 text-5xl" animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}>☀️</motion.div>
          <motion.div className="absolute top-8 text-4xl" animate={{ x: ['-10%', '110%'] }} transition={{ duration: 30, repeat: Infinity, ease: 'linear' }} style={{ left: 0 }}>☁️</motion.div>
          {sorted.map(p => <motion.div key={p.id} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: p.x + '%', top: p.y + '%', fontSize: 26 + p.y / 3 }} initial={{ scale: 0, y: 10 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 9 }}>{PLANTS[p.type % PLANTS.length].e}</motion.div>)}
          {!s.garden.length && <div className="absolute inset-0 grid place-items-center pointer-events-none"><div className="bg-white/80 rounded-2xl px-4 py-2 font-bold">Шөпке басып, алғашқы өсімдігіңді отырғыз 🌱</div></div>}
        </div>
      </div>
      <div className="card p-4 self-start">
        <div className="flex items-center gap-2 font-black"><Sprout className="text-emerald-500" /> Тұқымдар: {s.profile.demo ? '∞' : seeds}</div>
        <p className="text-xs muted mt-1">Тұқым XP мен жетістіктер үшін беріледі. Мұңайғаның немесе мазасызданғаның үшін ешқашан ұпай кемімейді 💚</p>
        <div className="grid grid-cols-4 gap-2 mt-3">{PLANTS.map((p, i) => <button key={i} onClick={() => setType(i)} className={`rounded-2xl p-2 text-2xl transition ${type === i ? 'bg-white shadow ring-2 ring-emerald-400' : 'bg-white/50'}`} title={p.n}>{p.e}</button>)}</div>
        <p className="text-sm mt-3">🌼 Бақта: <b>{s.garden.length}</b> өсімдік</p>
        {s.garden.length > 0 && <button className="btn btn-ghost btn-sm mt-2" onClick={() => set(st => ({ ...st, garden: st.garden.slice(0, -1) }))}><RotateCcw size={14} /> Соңғысын алу</button>}
      </div>
    </div>
  )
}

// ---------------- Memory Match ----------------
export function MemoryMatch() {
  const { reward } = useApp()
  const make = () => EMO_KEYS.flatMap(k => [{ id: k + 'e', k, face: EMOTIONS[k].emoji, big: true }, { id: k + 'n', k, face: EMOTIONS[k].kk }]).sort(() => Math.random() - 0.5)
  const [cards, setCards] = useState(make)
  const [open, setOpen] = useState([])
  const [matched, setMatched] = useState([])
  const [moves, setMoves] = useState(0)
  const flip = (c) => {
    if (open.length === 2 || open.includes(c.id) || matched.includes(c.k)) return
    const o = [...open, c.id]; setOpen(o)
    if (o.length === 2) {
      setMoves(m => m + 1)
      const [a, b] = o.map(id => cards.find(x => x.id === id))
      if (a.k === b.k) { chime('ok'); setTimeout(() => { setMatched(m => { const n = [...m, a.k]; if (n.length === EMO_KEYS.length) { fireworks(); reward({ xp: 40, coins: 15, reason: 'Эмоция жұптары' }) } return n }); setOpen([]) }, 400) }
      else { setTimeout(() => setOpen([]), 800) }
    }
  }
  const win = matched.length === EMO_KEYS.length
  return (
    <div className="grid lg:grid-cols-[1fr_260px] gap-4">
      <div className="card p-4">
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {cards.map(c => {
            const shown = open.includes(c.id) || matched.includes(c.k)
            return (
              <motion.button key={c.id} onClick={() => flip(c)} className="aspect-square [perspective:600px]" whileTap={{ scale: 0.94 }} aria-label={shown ? c.face : 'Жабық карта'}>
                <motion.div className="relative w-full h-full [transform-style:preserve-3d]" animate={{ rotateY: shown ? 180 : 0 }} transition={{ duration: 0.4 }}>
                  <div className="absolute inset-0 rounded-2xl grad-bg-3 grid place-items-center text-white text-2xl font-black [backface-visibility:hidden]">?</div>
                  <div className={`absolute inset-0 rounded-2xl grid place-items-center [backface-visibility:hidden] [transform:rotateY(180deg)] ${matched.includes(c.k) ? 'bg-emerald-50 ring-2 ring-emerald-300' : 'bg-white'}`}><span className={c.big ? 'text-4xl sm:text-5xl' : 'text-xs sm:text-sm font-black'}>{c.face}</span></div>
                </motion.div>
              </motion.button>
            )
          })}
        </div>
      </div>
      <div className="card p-4 self-start">
        <div className="font-black">Жүрістер: {moves} · Жұптар: {matched.length}/8</div>
        <div className="mt-3"><Companion text={win ? `Жеңіс! ${moves} жүрісте! 🏆` : 'Эмодзи мен оның атауын жұпта!'} mood={win ? 'love' : 'happy'} /></div>
        <button className="btn btn-soft w-full" onClick={() => { setCards(make()); setOpen([]); setMatched([]); setMoves(0) }}><RotateCcw size={16} /> Жаңа ойын</button>
      </div>
    </div>
  )
}
