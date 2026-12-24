import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Utensils, Gamepad, Hand, Moon, Lightbulb, Lock, Check, ShoppingBag, Sparkles, Palette, Play, X } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { Card, Button, IconTile, Progress, Tabs, Badge, CountUp } from '../components/ui'
import { SHOP, FOOD, PET_COLORS } from '../data/catalog'
import { LEVELS, levelFromXp, stageFromLevel } from '../lib/emotions'
import { hasWebGL } from '../three/kit'
import { chime, pop, uiSound, haptic, fireworks } from '../lib/fx'
import { speak, onSpeaking } from '../lib/voice'
import Pet from '../components/Pet'

const PetRoom = lazy(() => import('../three/PetRoom'))

const BG_CSS = {
  'bg-space': 'radial-gradient(120% 90% at 30% 10%, #5BC7FF 0%, #1F506B 45%, #0C2533 100%)',
  'bg-garden': 'linear-gradient(180deg, #dff6ff 0%, #fde4f2 60%, #d9f7d0 100%)',
  'bg-steppe': 'linear-gradient(180deg, #bfe6ff 0%, #fff3d6 62%, #f2e2b8 100%)',
  'bg-candy': 'linear-gradient(135deg, #ffd1ec 0%, #d6e9ff 50%, #fff1c1 100%)',
}
const DEFAULT_BG = 'radial-gradient(100% 80% at 50% 20%, #ffffff 0%, color-mix(in srgb, var(--g2) 14%, #F1FAFF) 55%, color-mix(in srgb, var(--g1) 18%, #EAF7FF) 100%)'
const TIPS = [
  'Сезіміңді атап айту — оны басқарудың бірінші қадамы!',
  'Ашуың келсе, 10-ға дейін санап, баяу дем шығар 🫧',
  'Досыңның көңілсіз екенін байқасаң, жай ғана «Қалайсың?» деп сұра.',
  'Қате жіберу — оқудың бөлігі. Мен де кейде сымдарымды шатастырамын 🤖',
  'Бүгін біреуге алғыс айтып көр — екеуіңнің де көңілің көтеріледі!',
  'Ұйқы мен су — эмоцияның жақсы достары 💧',
  '«Мен» хабарламасын қолдан: «Мен … кезде … сезінемін».',
]
const SLOTS = [{ id: 'hat', label: 'Бас киім' }, { id: 'face', label: 'Көзілдірік' }, { id: 'body', label: 'Киім' }, { id: 'bg', label: 'Фон' }, { id: 'effect', label: 'Эффект' }]
const MOODS = [['happy', '😄'], ['love', '🥰'], ['wow', '😲'], ['thinking', '🤔'], ['normal', '🙂'], ['sad', '😢'], ['angry', '😠'], ['sleepy', '😴']]
const SEEN_KEY = 'sezim_pet_stage_seen'

// 18–23-блоктарда жеке беттерге бөлінеді; әзірге дүкен/эволюция/киім осында
const PetHome = lazy(() => import('./PetHome'))
const PetShop = lazy(() => import('./PetShop'))
const PetEvolution = lazy(() => import('./PetEvolution'))
const PetFeed = lazy(() => import('./PetFeed'))
const PetPlay = lazy(() => import('./PetPlay'))
const PetSleep = lazy(() => import('./PetSleep'))
export default function PetPage({ sub }) {
  if (!sub) return <Suspense fallback={null}><PetHome /></Suspense>
  if (sub === 'shop') return <Suspense fallback={null}><PetShop /></Suspense>
  if (sub === 'evo') return <Suspense fallback={null}><PetEvolution /></Suspense>
  if (sub === 'feed') return <Suspense fallback={null}><PetFeed /></Suspense>
  if (sub === 'play') return <Suspense fallback={null}><PetPlay /></Suspense>
  if (sub === 'sleep') return <Suspense fallback={null}><PetSleep /></Suspense>
  return <PetLegacy sub={sub} />
}

function PetLegacy({ sub }) {
  const { s, set, reward, unlock, toast, celebrate } = useApp()
  const pet = s.pet
  const lvl = levelFromXp(s.xp)
  const realStage = stageFromLevel(lvl)
  const coins = s.profile.demo ? Infinity : s.coins
  const webgl = hasWebGL()

  const [tab, setTab] = useState(sub === 'evo' ? 'evo' : sub === 'look' ? 'look' : 'shop')
  const [slot, setSlot] = useState('hat')
  const [mood, setMood] = useState(null)
  const [talking, setTalking] = useState(false)
  const [tip, setTip] = useState(null)
  const [action, setAction] = useState(null)
  const [wave, setWave] = useState(1)
  const [trying, setTrying] = useState(null)
  const [previewStage, setPreviewStage] = useState(null)
  const [stageShown, setStageShown] = useState(() => {
    const raw = localStorage.getItem(SEEN_KEY)
    const seen = raw === null ? realStage.stage : Number(raw) // алғаш кіргенде анимация жоқ
    return Number.isFinite(seen) && seen < realStage.stage ? seen : realStage.stage
  })
  const [foodOpen, setFoodOpen] = useState(false)
  const tipTimer = useRef()
  useEffect(() => onSpeaking(setTalking), [])

  // Жаңа кезеңге жеткен болса — эволюция анимациясы
  useEffect(() => {
    if (stageShown < realStage.stage) {
      const t = setTimeout(() => {
        setAction({ type: 'evolve', id: uid() }); setStageShown(realStage.stage); fireworks(); chime('win')
        speak(`Уау! Мен ${realStage.kk} болдым! Рақмет саған!`)
        celebrate({ type: 'level', level: lvl, title: realStage.kk, text: `${pet.name} жаңа кезеңге көтерілді!` })
        setTimeout(() => setAction(null), 3200)
      }, 1200)
      localStorage.setItem(SEEN_KEY, String(realStage.stage))
      return () => clearTimeout(t)
    }
    localStorage.setItem(SEEN_KEY, String(realStage.stage))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const say = (t, voice = true) => {
    setTip(t); clearTimeout(tipTimer.current); tipTimer.current = setTimeout(() => setTip(null), 5000)
    if (voice) speak(t)
  }
  const flashMood = (m, ms = 1600) => { setMood(m); setTimeout(() => setMood(x => (x === m ? null : x)), ms) }
  const care = (patch) => set(x => ({ ...x, pet: { ...x.pet, ...patch(x.pet), lastCare: Date.now() } }))

  // ----- Әрекеттер -----
  const feed = (f) => {
    setFoodOpen(false)
    if (coins < f.price) { toast('Монета жеткіліксіз — ойын ойнап жина!', '🪙', 'error'); return }
    set(x => ({ ...x, coins: x.profile.demo ? x.coins : x.coins - f.price }))
    setAction({ type: 'feed', food: f.id, id: uid() }); uiSound('open')
  }
  const play = () => { if (pet.energy < 15) { say('Мен шаршадым… Алдымен ұйықтап алайықшы 😴'); return } setAction({ type: 'play', id: uid() }); flashMood('wow', 2600); uiSound('pop') }
  const petIt = () => { care(p => ({ joy: Math.min(100, p.joy + 5) })); flashMood('love', 1300); chime('tap'); haptic(10) }
  const sleep = () => {
    if (action?.type === 'sleep') { setAction(null); setMood(null); say('Қайырлы таң! Мен сергекпін ⚡', false); return }
    setAction({ type: 'sleep', id: uid() }); setMood('sleepy'); uiSound('close')
    care(p => ({ energy: Math.min(100, p.energy + 35) }))
    say('Ұйықтайын… Түнің тыныш болсын 🌙', false)
  }
  const actionDone = (a) => {
    if (a.type === 'feed') {
      const f = FOOD.find(x => x.id === a.food)
      care(p => ({ hunger: Math.min(100, p.hunger + f.hunger), joy: Math.min(100, p.joy + (f.joy || 0)) }))
      flashMood('love', 1800); chime('ok'); pop(0.3, 0.45)
      say(f.id === 'baursak' ? 'Ммм, бауырсақ! Әжемнің бауырсағындай!' : f.id === 'battery' ? 'Қуатым толды! ⚡' : 'Тәтті екен, рақмет!')
      setTimeout(() => setAction(null), 400)
    }
    if (a.type === 'play') {
      care(p => ({ joy: Math.min(100, p.joy + 15), energy: Math.max(5, p.energy - 12) }))
      reward({ xp: 5, reason: 'Питомецпен ойнадың' }); chime('win')
      say('Тағы ойнайықшы! 😄', false); setTimeout(() => setAction(null), 600)
    }
  }

  // ----- Дүкен -----
  const tryOn = (item) => {
    if (pet.owned.includes(item.id)) {
      const on = pet.equipped[item.slot] === item.id
      set(x => ({ ...x, pet: { ...x.pet, equipped: { ...x.pet.equipped, [item.slot]: on ? undefined : item.id } } }))
      setTrying(null); uiSound('toggle'); if (!on) { flashMood('love'); setWave(w => w + 1) }
      return
    }
    setTrying(item); uiSound('pop'); flashMood('wow', 1200)
  }
  const buy = () => {
    const item = trying
    if (coins < item.price) { toast(`Тағы ${item.price - s.coins} 🪙 керек — ойын ойнап жина!`, '🪙', 'error'); chime('bad'); return }
    set(x => ({ ...x, coins: x.profile.demo ? x.coins : x.coins - item.price, tx: [{ id: uid(), date: new Date().toISOString(), amount: -item.price, reason: `${item.name} сатып алынды` }, ...x.tx], pet: { ...x.pet, owned: [...x.pet.owned, item.id], equipped: { ...x.pet.equipped, [item.slot]: item.id } } }))
    setTrying(null); chime('win'); pop(0.35, 0.4); flashMood('love', 2000); setWave(w => w + 1)
    unlock('shopper'); say(`Уау! Маған ${item.name} өте жарасады! Рақмет!`)
  }

  const viewStage = previewStage ?? stageShown
  const equippedView = trying ? { ...pet.equipped, [trying.slot]: trying.id } : pet.equipped
  const bg = equippedView.bg
  const autoMood = pet.hunger < 25 ? 'sad' : pet.energy < 20 ? 'sleepy' : pet.joy < 30 ? 'normal' : 'happy'
  const shownMood = mood || autoMood
  const nextStage = LEVELS.find(l => l.min > lvl)

  return (
    <div className="grid xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 sm:gap-5">
      {/* ===== 3D бөлме ===== */}
      <div className="grid gap-3">
        <Card className="relative overflow-hidden !p-0">
          <div className="relative h-[52svh] min-h-[340px] sm:h-[480px] xl:h-[560px] transition-[background] duration-700" style={{ background: bg ? BG_CSS[bg] : DEFAULT_BG }}>
            {webgl ? <Suspense fallback={<div className="w-full h-full grid place-items-center"><span className="w-40 h-40 rounded-full grad-bg-3 opacity-30 blur-2xl animate-pulse" /></div>}>
              <PetRoom color={pet.color} stage={viewStage} equipped={equippedView} mood={action?.type === 'sleep' ? 'sleepy' : shownMood} talking={talking} bg={bg} action={action} onActionDone={actionDone} onPoke={petIt} waveKey={wave} />
            </Suspense> : <div className="w-full h-full grid place-items-center"><Pet stage={viewStage} color={pet.color} equipped={equippedView} mood={['happy', 'love', 'wow', 'sad', 'sleepy'].includes(shownMood) ? shownMood : 'normal'} size={260} /></div>}

            {/* Жоғарғы тақта: аты мен қажеттіліктер */}
            <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
              <div className="card card-strong !rounded-[18px] px-3 py-2 pointer-events-auto">
                <div className="font-black leading-tight">{pet.name}</div>
                <div className="text-[11px] font-bold" style={{ color: 'var(--g1)' }}>{LEVELS[viewStage].kk} · Lv {lvl}</div>
              </div>
              <div className="card card-strong !rounded-[18px] px-3 py-2 w-[150px] sm:w-[180px] grid gap-1.5 text-[11px] font-bold pointer-events-auto">
                {[['🔋', 'Тоқ', pet.hunger, 'from-amber-300 to-orange-400'], ['💖', 'Қуаныш', pet.joy, 'from-pink-300 to-rose-400'], ['⚡', 'Күш', pet.energy, 'from-sky-300 to-sky-400']].map(([e, l, v, g]) => (
                  <div key={l} className="grid grid-cols-[16px_1fr_24px] items-center gap-1.5"><span>{e}</span><Progress value={v} grad={`bg-gradient-to-r ${g}`} className="!h-2" /><span className="text-right">{v}</span></div>
                ))}
              </div>
            </div>

            {/* Сөз көпіршігі */}
            <AnimatePresence>{tip && <motion.div key={tip} initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} className="absolute top-[22%] left-1/2 -translate-x-1/2 max-w-[80%] bg-white rounded-[20px] px-4 py-2.5 text-sm font-bold shadow-[0_14px_30px_-12px_rgba(30, 82, 110,.35)] text-center pointer-events-none">{tip}</motion.div>}</AnimatePresence>

            {/* Киіп көру тақтасы */}
            <AnimatePresence>
              {trying && (
                <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="absolute bottom-3 left-3 right-3 card card-strong !rounded-[22px] p-3 flex items-center gap-3">
                  <span className="text-3xl">{trying.emoji}</span>
                  <div className="min-w-0 flex-1"><div className="font-black leading-tight truncate">{trying.name}</div><div className="text-xs muted">Алдын ала көру · {trying.price} 🪙</div></div>
                  <Button size="sm" variant="ghost" icon={<X size={16} />} aria-label="Бас тарту" onClick={() => { setTrying(null); uiSound('close') }} />
                  <Button size="sm" icon={<ShoppingBag size={16} />} onClick={buy} sound={null}>Сатып алу</Button>
                </motion.div>
              )}
            </AnimatePresence>
            {previewStage !== null && !trying && <div className="absolute bottom-3 left-1/2 -translate-x-1/2 card card-strong !rounded-full px-4 py-2 text-xs font-bold flex items-center gap-2">👀 Алдын ала көру: {LEVELS[previewStage].kk}<button className="text-[var(--g1)]" onClick={() => setPreviewStage(null)}>Жабу</button></div>}
          </div>
        </Card>

        {/* Әрекет панелі */}
        <div className="grid grid-cols-5 gap-2 relative">
          {[
            [Utensils, 'Тамақ', () => setFoodOpen(o => !o), ['#ffb340', '#ff7a59']],
            [Gamepad, 'Ойнау', play, ['#6CCCFF', '#22b8f0']],
            [Hand, 'Сипау', petIt, ['#ff6fa8', '#ffb3d4']],
            [Moon, action?.type === 'sleep' ? 'Ояту' : 'Ұйықтау', sleep, ['#4FBDE8', '#7CD1FF']],
            [Lightbulb, 'Кеңес', () => { say(TIPS[Math.floor(Math.random() * TIPS.length)]); setWave(w => w + 1) }, ['#17b3a3', '#5ff0c8']],
          ].map(([I, l, fn, c]) => (
            <motion.button key={l} whileHover={{ y: -3 }} whileTap={{ scale: 0.92 }} onClick={fn} disabled={action && action.type !== 'sleep' && l !== 'Ояту'}
              className="card !rounded-[20px] py-3 flex flex-col items-center gap-1.5 disabled:opacity-60">
              <IconTile size={40} from={c[0]} to={c[1]}><I size={19} /></IconTile><span className="text-[11.5px] font-bold">{l}</span>
            </motion.button>
          ))}
          <AnimatePresence>
            {foodOpen && (
              <motion.div initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} className="absolute bottom-full left-0 mb-2 card card-strong !rounded-[22px] p-2 flex gap-2 z-10">
                {FOOD.map(f => <button key={f.id} onClick={() => feed(f)} className="rounded-2xl px-3 py-2 bg-white/80 hover:bg-white text-center transition"><div className="text-2xl">{f.emoji}</div><div className="text-[11px] font-bold">{f.name}</div><div className="text-[11px] font-black text-amber-600">{f.price} 🪙</div></button>)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ===== Оң жақ: дүкен / эволюция / келбет ===== */}
      <Card className="p-4 sm:p-5 self-start w-full">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Tabs value={tab} onChange={setTab} tabs={[{ id: 'shop', label: 'Дүкен', icon: <ShoppingBag size={15} /> }, { id: 'evo', label: 'Эволюция', icon: <Sparkles size={15} /> }, { id: 'look', label: 'Келбет', icon: <Palette size={15} /> }]} />
          <span className="chip !py-1.5 font-black">🪙 {s.profile.demo ? '∞' : <CountUp value={s.coins} />}</span>
        </div>

        {tab === 'shop' && <div className="mt-4">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">{SLOTS.map(x => <button key={x.id} className="chip shrink-0" aria-pressed={slot === x.id} onClick={() => { setSlot(x.id); uiSound('tap') }}>{x.label}</button>)}</div>
          <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-3 2xl:grid-cols-4 gap-2.5 mt-3">
            {SHOP.filter(i => i.slot === slot).map((i, k) => {
              const owned = pet.owned.includes(i.id), on = pet.equipped[i.slot] === i.id, tryingThis = trying?.id === i.id
              const afford = coins >= i.price
              return (
                <motion.button key={i.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.03 }} whileHover={{ y: -4 }} whileTap={{ scale: 0.93 }} onClick={() => tryOn(i)}
                  className={`relative rounded-[20px] p-3 flex flex-col items-center gap-1 border-2 transition ${on || tryingThis ? 'bg-white border-[var(--g1)] shadow-[0_12px_26px_-14px_var(--g1)]' : 'bg-white/65 border-transparent hover:bg-white'}`}>
                  <span className="w-12 h-12 rounded-2xl grid place-items-center text-3xl" style={{ background: 'radial-gradient(circle at 35% 30%, #fff, color-mix(in srgb, var(--g2) 18%, #F1FAFF))' }}>{i.emoji}</span>
                  <span className="text-[11.5px] font-bold leading-tight text-center">{i.name}</span>
                  {on ? <Badge tone="green"><Check size={11} /> Киюлі</Badge> : owned ? <Badge tone="sky">Бар · кию</Badge> : <Badge tone={afford ? 'amber' : 'rose'}>{i.price} 🪙</Badge>}
                </motion.button>
              )
            })}
          </div>
          <p className="text-xs muted mt-3">Затты бас — питомецке киіп көр. Ұнаса — сатып ал. Монетаны ойындар мен тапсырмалардан жинайсың.</p>
        </div>}

        {tab === 'evo' && <div className="mt-4 grid gap-2.5">
          {LEVELS.map((l, k) => {
            const open = lvl >= l.min || s.profile.demo
            const cur = realStage.stage === l.stage
            return (
              <motion.div key={l.stage} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.05 }}
                className={`flex items-center gap-3 rounded-[20px] p-3 border-2 ${cur ? 'bg-white border-[var(--g1)]' : 'bg-white/60 border-transparent'}`}>
                <span className={`w-11 h-11 rounded-2xl grid place-items-center font-black text-white ${open ? 'grad-bg' : 'bg-black/20'}`}>{open ? l.stage + 1 : <Lock size={17} />}</span>
                <div className="flex-1 min-w-0"><div className="font-black">{l.kk}</div><div className="text-xs muted">{l.min}-деңгейден бастап · {['кішкентай, ұшатын табан', 'қолдары пайда болады', 'аяқтар мен ұзын антенна', 'жарқыраған жүрек өзегі', 'қанаттар, гало, аура'][l.stage]}</div></div>
                {cur ? <Badge tone="grad">Қазір</Badge> : <Button size="sm" variant="soft" icon={<Play size={14} />} onClick={() => { setPreviewStage(l.stage); setAction({ type: 'evolve', id: uid() }); chime('win'); setTimeout(() => setAction(null), 2600) }}>Көру</Button>}
              </motion.div>
            )
          })}
          {nextStage && <p className="text-xs muted">Келесі кезең «{nextStage.kk}» — {nextStage.min}-деңгейде. XP жинау үшін ойын ойна, тапсырма орында.</p>}
        </div>}

        {tab === 'look' && <div className="mt-4 grid gap-5">
          <div>
            <div className="text-sm font-bold">Аты</div>
            <input className="input mt-2 !font-bold" value={pet.name} maxLength={16} onChange={e => set(x => ({ ...x, pet: { ...x.pet, name: e.target.value } }))} />
          </div>
          <div>
            <div className="text-sm font-bold">Түсі</div>
            <div className="flex gap-3 mt-2.5">{PET_COLORS.map(c => <motion.button key={c.id} whileTap={{ scale: 0.88 }} aria-label={c.name} aria-pressed={pet.color === c.id} onClick={() => { set(x => ({ ...x, pet: { ...x.pet, color: c.id } })); uiSound('pop'); flashMood('love') }} className={`w-11 h-11 rounded-full ${pet.color === c.id ? 'ring-4 ring-white shadow-[0_0_0_7px_var(--g1)] scale-110' : ''}`} style={{ background: `radial-gradient(circle at 32% 28%, #ffffffcc, transparent 40%), linear-gradient(135deg, ${c.a}, ${c.b})` }} />)}</div>
          </div>
          <div>
            <div className="text-sm font-bold">My Emo Avatar — мимика</div>
            <p className="text-xs muted">Қазіргі көңіл күйіңді таңда — питомец соны көрсетеді</p>
            <div className="grid grid-cols-8 gap-1.5 mt-2">{MOODS.map(([m, e]) => <motion.button key={m} whileTap={{ scale: 0.88 }} onClick={() => { setMood(mood === m ? null : m); uiSound('pop') }} aria-pressed={mood === m} className={`aspect-square rounded-2xl text-2xl grid place-items-center transition ${mood === m ? 'bg-white ring-2 ring-[var(--g1)] shadow' : 'bg-white/55 hover:bg-white'}`}>{e}</motion.button>)}</div>
          </div>
        </div>}
      </Card>
    </div>
  )
}
