import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Play, Hand, Volume2, Sparkles } from 'lucide-react'
import { PageHeader, Card, Button, Tabs, Badge } from '../components/ui'
import Character3D from '../three/Character3D'
import { HELPER_PRESETS, BOT_PRESETS } from '../three/presets'
import { HELPERS, PET_COLORS, SHOP } from '../data/catalog'
import { LEVELS } from '../lib/emotions'
import { speak } from '../lib/voice'
import { chime, pop } from '../lib/fx'

const MOODS = [['happy', '😄', 'Қуанышты'], ['normal', '🙂', 'Тыныш'], ['love', '🥰', 'Махаббат'], ['wow', '😲', 'Таңғалу'], ['thinking', '🤔', 'Ойлануда'], ['sad', '😢', 'Мұңды'], ['angry', '😠', 'Ашулы'], ['sleepy', '😴', 'Ұйқылы']]
const SLOTS = [['hat', 'Бас киім'], ['face', 'Көзілдірік'], ['body', 'Киім'], ['effect', 'Эффект']]
const BOT_INFO = {
  study: { icon: '📘', role: 'Сабаққа көмектеседі: информатика, Python, үй жұмысы', hello: 'Сәлем! Мен Білгірмін. Кез келген сабақты бірге, қадамдап түсінеміз!' },
  sport: { icon: '🏃', role: 'Спорт, ұйқы, тамақтану, күн тәртібі', hello: 'Сәлем, чемпион! Мен Сергекпін. Бүгін бірге қозғаламыз ба?' },
  psy: { icon: '💜', role: 'Психологиялық қолдау, тыңдау, тыныштандыру', hello: 'Сәлем, жаным. Мен Сезіммін. Мұнда сені ешкім сөкпейді, мен тыңдауға дайынмын.' },
}

function useWidth(ref) {
  const [w, setW] = useState(360)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [ref])
  return w
}

export default function Characters() {
  const [tab, setTab] = useState('pet')
  return (
    <div>
      <PageHeader icon={<Sparkles size={26} />} eyebrow="2-кезең · 3D кейіпкерлер" title="Кейіпкерлер әлемі" subtitle="Питомец-робот, 5 көмекші және 3 ЖИ бот — бәрі 3D, тірі және сезімтал"
        right={<Tabs value={tab} onChange={setTab} tabs={[{ id: 'pet', label: '🤖 Питомец' }, { id: 'helpers', label: '🐾 Көмекшілер' }, { id: 'bots', label: '💬 Боттар' }]} />} />
      {tab === 'pet' && <PetLab />}
      {tab === 'helpers' && <Helpers />}
      {tab === 'bots' && <Bots />}
    </div>
  )
}

function PetLab() {
  const [stage, setStage] = useState(3)
  const [color, setColor] = useState('lavender')
  const [mood, setMood] = useState('happy')
  const [eq, setEq] = useState({ hat: 'crown', face: undefined, body: 'cape', effect: undefined })
  const [wave, setWave] = useState(0)
  const [evolving, setEvolving] = useState(false)
  const box = useRef(null)
  const w = useWidth(box)
  const timer = useRef()
  useEffect(() => () => clearInterval(timer.current), [])

  const evolve = () => {
    setEvolving(true); let s = 0; setStage(0); setEq({})
    timer.current = setInterval(() => {
      s += 1
      if (s > 4) { clearInterval(timer.current); setEvolving(false); speak('Мен Аңыз ботқа айналдым! Рақмет саған!'); return }
      setStage(s); chime('win'); pop(0.3, 0.5)
    }, 1700)
  }
  const toggle = (slot, id) => setEq(e => ({ ...e, [slot]: e[slot] === id ? undefined : id }))

  return (
    <div className="grid lg:grid-cols-[1.15fr_1fr] gap-5">
      <Card className="overflow-hidden">
        <div ref={box} className="relative grid place-items-center pt-4" style={{ background: 'radial-gradient(120% 90% at 50% 15%, rgba(255,255,255,.9), transparent 60%), linear-gradient(170deg, color-mix(in srgb, var(--g1) 14%, transparent), color-mix(in srgb, var(--g2) 12%, transparent))' }}>
          <div className="absolute top-4 left-4 flex gap-2 flex-wrap z-10"><Badge tone="grad">{LEVELS[stage].kk}</Badge><Badge tone="sky">Lv {LEVELS[stage].min}+</Badge></div>
          <Character3D preset="pet" color={color} stage={stage} equipped={eq} mood={mood} wave={wave} talking="auto" size={Math.min(w, 520)} height={Math.min(w, 520) * 1.08} onPoke={() => chime('ok')} label="Питомец-робот" />
          <p className="absolute bottom-3 text-xs muted font-semibold">Басып көр · курсорға қарайды</p>
        </div>
        <div className="p-4 grid gap-3 border-t border-white/70">
          <div className="grid grid-cols-5 gap-1.5">
            {LEVELS.map(l => (
              <button key={l.stage} disabled={evolving} onClick={() => setStage(l.stage)} className={`rounded-2xl py-2 px-1 text-center transition ${stage === l.stage ? 'grad-bg text-white shadow-[var(--glow)]' : 'bg-white/70 hover:bg-white'}`}>
                <div className="text-[11px] font-black">{l.stage + 1}-кезең</div><div className="text-[10px] opacity-80 leading-tight">{l.kk}</div>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<Play size={15} />} loading={evolving} onClick={evolve}>Эволюцияны көрсету</Button>
            <Button size="sm" variant="soft" icon={<Hand size={15} />} onClick={() => setWave(w => w + 1)}>Қол бұлғау</Button>
            <Button size="sm" variant="soft" icon={<Volume2 size={15} />} onClick={() => speak('Сәлем! Мен сенің питомецыңмын. Бірге өсеміз, бірге ойнаймыз!', { force: true })}>Сөйлету</Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 content-start">
        <Card className="p-5">
          <h3 className="font-black">Мимика</h3>
          <div className="grid grid-cols-4 gap-2 mt-3">
            {MOODS.map(([id, e, kk]) => <motion.button key={id} whileTap={{ scale: 0.9 }} onClick={() => setMood(id)} className={`rounded-2xl py-2 flex flex-col items-center transition ${mood === id ? 'bg-white shadow-[0_8px_20px_-10px_rgba(30, 82, 110,.4)] ring-2 ring-[var(--g1)]' : 'bg-white/55 hover:bg-white'}`}><span className="text-2xl">{e}</span><span className="text-[10.5px] font-bold">{kk}</span></motion.button>)}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-black">Түсі</h3>
          <div className="flex gap-2.5 mt-3">{PET_COLORS.map(c => <button key={c.id} aria-label={c.name} onClick={() => setColor(c.id)} className={`w-11 h-11 rounded-full transition ${color === c.id ? 'ring-4 ring-white shadow-[0_0_0_6px_var(--g1)] scale-110' : 'hover:scale-105'}`} style={{ background: `linear-gradient(135deg, ${c.a}, ${c.b})`, boxShadow: color === c.id ? undefined : 'inset 0 -3px 6px rgba(0,0,0,.15), inset 0 2px 2px rgba(255,255,255,.6)' }} />)}</div>
        </Card>
        <Card className="p-5">
          <h3 className="font-black">3D гардероб</h3>
          {SLOTS.map(([slot, kk]) => (
            <div key={slot} className="mt-3">
              <div className="eyebrow mb-1.5">{kk}</div>
              <div className="flex flex-wrap gap-1.5">{SHOP.filter(i => i.slot === slot).map(i => <button key={i.id} className="chip" aria-pressed={eq[slot] === i.id} onClick={() => toggle(slot, i.id)}>{i.emoji} {i.name}</button>)}</div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

function Helpers() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
      {Object.entries(HELPER_PRESETS).map(([id, p], i) => {
        const h = HELPERS.find(x => x.id === id)
        return (
          <motion.div key={id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card hover className="overflow-hidden h-full flex flex-col">
              <div className="grid place-items-center" style={{ background: `linear-gradient(170deg, ${p.a}55, ${p.b}22)` }}>
                <Character3D preset={id} mood="happy" size={220} height={230} talking="auto" onPoke={() => speak(`Сәлем! Мен ${p.name}!`, { voice: p.voice, force: true })} label={p.name} />
              </div>
              <div className="p-4"><div className="font-black text-lg">{p.name}</div><div className="text-sm muted">{h?.about}</div></div>
            </Card>
          </motion.div>
        )
      })}
    </div>
  )
}

function Bots() {
  const [talk, setTalk] = useState(null)
  return (
    <div className="grid md:grid-cols-3 gap-5">
      {Object.entries(BOT_PRESETS).map(([id, p], i) => {
        const info = BOT_INFO[id]
        return (
          <motion.div key={id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <Card hover className="overflow-hidden h-full flex flex-col">
              <div className="grid place-items-center relative" style={{ background: `radial-gradient(90% 70% at 50% 20%, #ffffffcc, transparent), linear-gradient(170deg, ${p.a}66, ${p.b}33)` }}>
                <Character3D preset={id} mood={talk === id ? 'happy' : 'normal'} talking={talk === id ? 'auto' : false} wave={talk === id} size={280} height={300} label={p.name} />
              </div>
              <div className="p-5 flex flex-col gap-3 flex-1">
                <div><div className="font-black text-xl">{info.icon} {p.name}</div><div className="text-sm muted mt-0.5">{info.role}</div></div>
                <Button className="mt-auto" variant="soft" icon={<Volume2 size={17} />} onClick={() => { setTalk(id); speak(info.hello, { voice: p.voice, force: true }) }}>Сәлемдесу</Button>
              </div>
            </Card>
          </motion.div>
        )
      })}
    </div>
  )
}
