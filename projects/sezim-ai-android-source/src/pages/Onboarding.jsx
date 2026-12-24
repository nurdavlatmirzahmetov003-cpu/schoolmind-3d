import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { API_BASE } from '../lib/api'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, Lock, Bell, Camera, Bot, Check, Volume2, VolumeX, Sparkles, Eye } from 'lucide-react'
import { useApp, initialState } from '../lib/store'
import { Logo, Button, IconTile } from '../components/ui'
import { HELPERS, PET_COLORS } from '../data/catalog'
import { HELPER_PRESETS } from '../three/presets'
import { hasWebGL } from '../three/kit'
import { GREETINGS } from '../lib/brand'
import { speak, setVoiceEnabled, onSpeaking } from '../lib/voice'
import { fireworks, uiSound, haptic, chime } from '../lib/fx'
import Pet from '../components/Pet'
import { CardScene } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { setRobotTheme } from '../three/library/robotTheme'

const Character3D = lazy(() => import('../three/Character3D'))
const AgeWorlds = lazy(() => import('../three/AgeWorlds'))

const AGES = [
  { id: 'kid', emoji: '🧸', title: '7–12 жас', text: 'Жарқын ойын әлемі, ертегі кейстер', c: ['#ff6fb0', '#ffa63d'] },
  { id: 'teen', emoji: '🎧', title: '13–17 жас', text: 'Челлендждер, достар, эмпатия', c: ['#5CC7FF', '#22b8f0'] },
  { id: 'adult', emoji: '🌿', title: '18+ ересек', text: 'Стресс, баланс, сана-сезім', c: ['#4FBDE8', '#17b3a3'] },
]
const GENDERS = [
  { id: 'girl', emoji: '👧', title: 'Қызбын', text: 'Көмекшім — лаванда түсті, кеудесінде жүрекше', c: ['#68BDF2', '#FF8FD2'] },
  { id: 'boy', emoji: '👦', title: 'Ұлмын', text: 'Көмекшім — ашық көк, кеудесінде энергия ядросы', c: ['#3E9BEA', '#7FD6FF'] },
]
const ROLES = [
  { id: 'student', emoji: '🎒', title: 'Оқушы / қолданушы', text: 'Ойнаймын, үйренемін, өсемін', c: ['#5CC7FF', '#22b8f0'] },
  { id: 'parent', emoji: '👨‍👩‍👧', title: 'Ата-ана', text: 'Баламның көңіл күйін қолдаймын', c: ['#ff6fa8', '#ffb340'] },
  { id: 'teacher', emoji: '👩‍🏫', title: 'Мұғалім', text: 'Сыныппен Сынып пульсі арқылы жұмыс', c: ['#17b3a3', '#5ff0c8'] },
]
const STEP_META = {
  name: { label: 'Танысу', title: 'Танысайық! 👋', sub: 'Мен сенің жаңа досыңмын. Атың кім?' },
  role: { label: 'Рөл', title: 'Сен кімсің?', sub: 'Платформа рөліңе қарай бейімделеді' },
  age: { label: 'Жас', title: 'Өз әлеміңді таңда', sub: 'Аралды бас — бүкіл сайттың түсі өзгереді' },
  gender: { label: 'Жынысы', title: 'Сен ұлсың ба, қызсың ба?', sub: 'Робот-көмекшің саған сай киінеді' },
  helper: { label: 'Көмекші', title: 'Көмекшіңді таңда', sub: 'Ол ойындарда, чатта қасыңда болады' },
  pet: { label: 'Питомец', title: 'Питомецыңды жаса', sub: 'Кішкентай робот деңгейің өскен сайын үлкейеді' },
  consent: { label: 'Келісім', title: 'Қауіпсіздік пен құпиялық', sub: 'Бастамас бұрын маңызды үш нәрсе' },
}

export default function Onboarding({ startStep = 0, onBack, init }) {
  const { set, unlock } = useApp()
  const [f, setF] = useState({ name: init?.name || '', age: 'teen', gender: 'girl', role: 'student', helper: 'robo', petName: 'Бипи', color: 'sky', consent: false, parentConsent: false })
  const [i, setI] = useState(Math.max(0, startStep - 1))
  const [dir, setDir] = useState(1)
  const [voice, setVoice] = useState(true)
  const [done, setDone] = useState(false)
  const up = (k, v) => setF(x => ({ ...x, [k]: v }))
  const student = f.role === 'student'
  const steps = useMemo(() => (student ? ['name', 'role', 'age', 'gender', 'helper', 'pet', 'consent'] : ['name', 'role', 'consent']), [student])
  const step = steps[Math.min(i, steps.length - 1)]
  const meta = STEP_META[step]
  const webgl = hasWebGL()

  useEffect(() => { document.documentElement.dataset.age = student ? f.age : 'adult' }, [f.age, student])
  useEffect(() => { setRobotTheme({ gender: f.gender, age: student ? f.age : 'adult' }) }, [f.gender, f.age, student])
  useEffect(() => { const t = setTimeout(() => speak(init?.name ? `${init.name}, сен кімсің? Рөліңді таңда.` : 'Сәлем! Танысайық. Атың кім?'), 500); return () => clearTimeout(t) }, [])

  const nameOk = f.name.trim().length >= 2
  const consentOk = f.consent && (f.age === 'adult' || !student || f.parentConsent)
  const canNext = step === 'name' ? nameOk : step === 'consent' ? consentOk : true

  const next = () => {
    if (!canNext) return
    haptic(10)
    if (step === 'name') speak(`Танысқаныма қуаныштымын, ${f.name.trim()}!`)
    if (i >= steps.length - 1) return finish()
    setDir(1); setI(i + 1)
  }
  const back = () => { if (i === 0) { onBack?.(); return } setDir(-1); setI(i - 1) }
  const toggleVoice = () => { setVoice(v => { setVoiceEnabled(!v); return !v }) }

  const finish = () => {
    setDone(true)
    const base = initialState()
    const age = student ? f.age : 'adult'
    fireworks(); chime('win')
    const h = HELPERS.find(x => x.id === f.helper)
    speak(GREETINGS[age](f.name.trim()), { voice: h?.voice })
    setTimeout(() => {
      set({ ...base, profile: { ...base.profile, name: f.name.trim(), age, gender: f.gender, role: f.role, helper: f.helper, consent: true, parentConsent: f.parentConsent, onboarded: true, account: init?.account || null },
        pet: { ...base.pet, name: f.petName.trim() || 'Бипи', color: f.color }, settings: { ...base.settings, voice } })
      if (student) setTimeout(() => unlock('first_step'), 900)
      location.hash = '/' + (f.role === 'parent' ? 'parent' : f.role === 'teacher' ? 'teacher' : 'home')
    }, 2600)
  }

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Жоғарғы жолақ */}
      <div className="px-4 sm:px-8 pt-[max(env(safe-area-inset-top),14px)] pb-2 flex items-center gap-3">
        <Logo size={36} />
        <div className="flex-1 hidden md:flex justify-center"><Stepper steps={steps} i={i} /></div>
        <button className="btn btn-ghost btn-sm btn-icon ml-auto md:ml-0" onClick={toggleVoice} aria-label={voice ? 'Дауысты өшіру' : 'Дауысты қосу'}>{voice ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
      </div>
      <div className="md:hidden px-4"><Stepper steps={steps} i={i} compact /></div>

      <div className="flex-1 grid lg:grid-cols-[1.1fr_1fr] gap-2 lg:gap-6 max-w-[1300px] w-full mx-auto px-3 sm:px-6 pb-4 items-center">
        {/* ===== 3D сахна ===== */}
        <div className="relative h-[34svh] min-h-[230px] lg:h-[min(78svh,700px)]">
          <Stage step={step} f={f} webgl={webgl} done={done} onAge={(a) => { up('age', a); uiSound('pop') }} onHelperSpeak={(h) => speak(`Сәлем! Мен ${HELPER_PRESETS[h].name}!`, { voice: HELPER_PRESETS[h].voice })} />
        </div>

        {/* ===== Форма ===== */}
        <div className="relative">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div key={step + done} custom={dir} initial={{ opacity: 0, x: 50 * dir, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, x: -40 * dir, filter: 'blur(6px)' }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="card card-strong p-5 sm:p-8">
              {done ? <Finish name={f.name} /> : <>
                <div className="eyebrow">{i + 1} / {steps.length} · {meta.label}</div>
                <h1 className="text-[1.9rem] sm:text-4xl font-black mt-1 leading-tight">{meta.title}</h1>
                <p className="muted mt-1.5">{meta.sub}</p>
                <div className="mt-6">
                  {step === 'name' && <NameStep f={f} up={up} onEnter={next} />}
                  {step === 'role' && <Choice items={ROLES} value={f.role} onPick={(v) => up('role', v)} />}
                  {step === 'age' && <Choice items={AGES} value={f.age} onPick={(v) => up('age', v)} row />}
                  {step === 'gender' && <Choice items={GENDERS} value={f.gender} onPick={(v) => { up('gender', v); uiSound('pop') }} />}
                  {step === 'helper' && <HelperStep f={f} up={up} />}
                  {step === 'pet' && <PetStep f={f} up={up} />}
                  {step === 'consent' && <ConsentStep f={f} up={up} student={student} />}
                </div>
                <div className="flex justify-between gap-3 mt-8">
                  <Button variant="ghost" icon={<ChevronLeft size={18} />} onClick={back}>Артқа</Button>
                  <Button magnetic disabled={!canNext} iconRight={i === steps.length - 1 ? <Sparkles size={18} /> : <ArrowRight size={18} />} onClick={next} sound="pop">
                    {i === steps.length - 1 ? 'Бастаймыз!' : 'Келесі'}
                  </Button>
                </div>
              </>}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

// ---------- Қадамдар жолағы ----------
function Stepper({ steps, i, compact }) {
  return (
    <div className={`flex items-center ${compact ? 'gap-1.5' : 'gap-2'}`} aria-label={`Қадам ${i + 1} / ${steps.length}`}>
      {steps.map((s, k) => (
        <div key={s} className="flex items-center gap-2">
          <div className="relative flex items-center gap-1.5">
            <motion.span animate={{ scale: k === i ? 1.1 : 1 }} className={`grid place-items-center rounded-full text-[11px] font-black transition-colors ${compact ? 'w-6 h-6' : 'w-7 h-7'} ${k < i ? 'grad-bg text-white' : k === i ? 'bg-white text-[var(--g1)] ring-2 ring-[var(--g1)]' : 'bg-white/60 text-[var(--muted)]'}`}>
              {k < i ? <Check size={13} strokeWidth={3} /> : k + 1}
            </motion.span>
            {!compact && <span className={`text-xs font-bold hidden xl:inline ${k === i ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}`}>{STEP_META[s].label}</span>}
          </div>
          {k < steps.length - 1 && <span className={`h-[3px] rounded-full overflow-hidden bg-black/[.07] ${compact ? 'w-5' : 'w-8'}`}><motion.span className="block h-full grad-bg" initial={false} animate={{ width: k < i ? '100%' : '0%' }} transition={{ duration: 0.5 }} /></span>}
        </div>
      ))}
    </div>
  )
}

// ---------- 3D сахна ----------
function Stage({ step, f, webgl, done, onAge, onHelperSpeak }) {
  const [talking, setTalking] = useState(false)
  useEffect(() => onSpeaking(setTalking), [])
  const bubble = done ? `Құттықтаймын, ${f.name}! Кеттік! 🚀`
    : step === 'name' ? (f.name.trim().length >= 2 ? `Керемет есім, ${f.name.trim()}! 😊` : 'Сәлем! Атың кім? ✨')
      : step === 'role' ? ({ student: 'Бірге ойнаймыз, бірге өсеміз! 🎒', parent: 'Балаңызға бірге қолдау көрсетеміз 💜', teacher: 'Сыныбыңызбен бірге жұмыс істейміз 📚' })[f.role]
        : step === 'age' ? ({ kid: 'Ойыншықтар әлемі! 🧸', teen: 'Неон әлемі! 🎧', adult: 'Тыныштық әлемі 🌿' })[f.age]
          : step === 'gender' ? (f.gender === 'boy' ? 'Көк түсті батыр робот! ⚡' : 'Жүрекшелі лаванда робот! 💜')
          : step === 'helper' ? `Мен — ${HELPER_PRESETS[f.helper].name}!`
            : step === 'pet' ? `Мен ${f.petName || 'Бипи'}! Мені өсіресің бе? 🤖`
              : 'Сенің қауіпсіздігің — ең маңызды 🛡️'
  let scene
  if (!webgl) scene = <div className="w-full h-full grid place-items-center"><Pet stage={step === 'pet' ? 0 : 2} color={f.color} mood="happy" size={220} /></div>
  else if (step === 'age') scene = <AgeWorlds value={f.age} onPick={onAge} />
  else if (step === 'gender') scene = <CardScene camera={{ position: [0, 1.5, 6.2], fov: 32 }} target={[0, 1.25, 0]} label={f.gender === 'boy' ? 'Ашық көк робот-көмекші' : 'Лаванда робот-көмекші'}><group rotation-y={-0.25}><Robot key={f.gender} pose="wave" face="joy" talking={talking} jumpKey={f.gender === 'boy' ? 1 : 2} /></group></CardScene>
  else if (step === 'helper') scene = <Character3D key={f.helper} preset={f.helper} mood="happy" wave talking={talking} size="100%" height="100%" onPoke={() => onHelperSpeak(f.helper)} label={HELPER_PRESETS[f.helper].name} />
  else if (step === 'pet') scene = <Character3D key="pet" preset="pet" color={f.color} stage={0} mood={talking ? 'happy' : 'love'} talking={talking} spin={0.5} size="100%" height="100%" label="Питомец" />
  else if (step === 'role') scene = <Character3D key={'role' + f.role} preset={f.role === 'teacher' ? 'study' : f.role === 'parent' ? 'psy' : 'robo'} mood="happy" wave talking={talking} size="100%" height="100%" label="Кейіпкер" />
  else scene = <Character3D key={'main' + step} preset="pet" color={f.color} stage={step === 'consent' ? 3 : 2} equipped={step === 'consent' ? { effect: 'fx-hearts' } : {}} mood={done ? 'love' : talking ? 'happy' : step === 'name' && f.name.trim().length >= 2 ? 'love' : 'happy'} wave={step === 'name' || done} talking={talking} size="100%" height="100%" label="Питомец" />

  return (
    <div className="relative w-full h-full">
      <div className="absolute inset-[6%] rounded-full grad-bg-3 opacity-[.16] blur-3xl" />
      <Suspense fallback={<div className="w-full h-full grid place-items-center"><span className="w-32 h-32 rounded-full grad-bg-3 opacity-30 blur-2xl animate-pulse" /></div>}>
        <AnimatePresence mode="wait">
          <motion.div key={step === 'helper' ? 'helper' : step} className="absolute inset-0" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>{scene}</motion.div>
        </AnimatePresence>
      </Suspense>
      <AnimatePresence mode="wait">
        <motion.div key={bubble} initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ type: 'spring', stiffness: 380, damping: 24 }}
          className="absolute top-2 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-[8%] lg:top-[8%] z-10 max-w-[80%] rounded-[20px] rounded-bl-md bg-white px-4 py-2.5 text-sm sm:text-[15px] font-bold shadow-[0_14px_30px_-12px_rgba(30, 82, 110,.35)] pointer-events-none">
          {bubble}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// ---------- Қадам мазмұндары ----------
function NameStep({ f, up, onEnter }) {
  const ref = useRef(null)
  useEffect(() => { setTimeout(() => ref.current?.focus(), 350) }, [])
  return (
    <div>
      <label htmlFor="nm" className="text-sm font-bold">Атың</label>
      <div className="relative mt-2">
        <input id="nm" ref={ref} className="input !min-h-[60px] !text-xl !font-bold !pl-14" value={f.name} maxLength={30} autoComplete="given-name"
          onChange={e => up('name', e.target.value.replace(/[^\p{L}\s-]/gu, ''))} onKeyDown={e => e.key === 'Enter' && onEnter()} placeholder="Мысалы: Айару" />
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl">👋</span>
        <AnimatePresence>{f.name.trim().length >= 2 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-4 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full grad-bg grid place-items-center"><Check size={15} className="text-white" strokeWidth={3} /></motion.span>}</AnimatePresence>
      </div>
      <p className="text-xs muted mt-2">Тек атыңды жаз — тегі мен жеке деректер керек емес.</p>
    </div>
  )
}

function Choice({ items, value, onPick, row }) {
  return (
    <div className={`grid gap-3 ${row ? 'sm:grid-cols-3' : ''}`}>
      {items.map((it, k) => {
        const on = value === it.id
        return (
          <motion.button key={it.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.06 }} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
            onClick={() => { uiSound('pop'); haptic(8); onPick(it.id) }} aria-pressed={on}
            className={`relative rounded-[24px] p-4 text-left flex ${row ? 'sm:flex-col' : ''} items-center ${row ? 'sm:items-start' : ''} gap-3.5 border-2 transition-colors ${on ? 'bg-white border-[var(--g1)] shadow-[0_14px_30px_-14px_var(--g1)]' : 'bg-white/60 border-transparent hover:bg-white'}`}>
            <IconTile size={row ? 52 : 50} from={it.c[0]} to={it.c[1]}><span className="text-2xl">{it.emoji}</span></IconTile>
            <span className="min-w-0"><b className="text-[1.05rem] block">{it.title}</b><span className="text-sm muted">{it.text}</span></span>
            {on && <motion.span layoutId={'chk' + items[0].id} className="absolute top-3 right-3 w-6 h-6 rounded-full grad-bg grid place-items-center"><Check size={13} className="text-white" strokeWidth={3} /></motion.span>}
          </motion.button>
        )
      })}
    </div>
  )
}

function HelperStep({ f, up }) {
  const idx = HELPERS.findIndex(h => h.id === f.helper)
  const pick = (k) => { const h = HELPERS[(k + HELPERS.length) % HELPERS.length]; up('helper', h.id); uiSound('pop'); speak(`Сәлем! Мен ${h.name}! ${h.about}.`, { voice: h.voice }) }
  const h = HELPERS[idx]
  return (
    <div>
      <div className="flex items-center gap-3">
        <Button variant="soft" size="sm" icon={<ChevronLeft size={18} />} aria-label="Алдыңғы" onClick={() => pick(idx - 1)} />
        <div className="flex-1 text-center">
          <AnimatePresence mode="wait"><motion.div key={h.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}><div className="text-2xl font-black">{h.name}</div><div className="text-sm muted">{h.about}</div></motion.div></AnimatePresence>
        </div>
        <Button variant="soft" size="sm" icon={<ChevronRight size={18} />} aria-label="Келесі" onClick={() => pick(idx + 1)} />
      </div>
      <div className="flex justify-center gap-2.5 mt-5">
        {HELPERS.map((x, k) => (
          <motion.button key={x.id} whileHover={{ y: -4 }} whileTap={{ scale: 0.9 }} onClick={() => pick(k)} aria-label={x.name} aria-pressed={x.id === f.helper}
            className={`w-14 h-14 rounded-2xl grid place-items-center text-2xl bg-gradient-to-br ${x.grad} transition ${x.id === f.helper ? 'ring-4 ring-white shadow-[0_0_0_7px_var(--g1)] scale-110' : 'opacity-70 hover:opacity-100'}`}>{x.emoji}</motion.button>
        ))}
      </div>
      <p className="text-xs muted text-center mt-4">Кейіпкерді бас — ол өз дауысымен сөйлейді</p>
    </div>
  )
}

function PetStep({ f, up }) {
  return (
    <div className="grid gap-5">
      <div>
        <label htmlFor="pn" className="text-sm font-bold">Питомец аты</label>
        <input id="pn" className="input mt-2 !text-lg !font-bold" value={f.petName} maxLength={16} onChange={e => up('petName', e.target.value)} placeholder="Бипи" />
        <div className="flex flex-wrap gap-1.5 mt-2">{['Бипи', 'Жұлдыз', 'Батыр', 'Робик', 'Күнім'].map(n => <button key={n} className="chip" aria-pressed={f.petName === n} onClick={() => up('petName', n)}>{n}</button>)}</div>
      </div>
      <div>
        <div className="text-sm font-bold">Түсі</div>
        <div className="flex gap-3 mt-2.5">
          {PET_COLORS.map(c => (
            <motion.button key={c.id} whileHover={{ y: -3 }} whileTap={{ scale: 0.88 }} aria-label={c.name} aria-pressed={f.color === c.id} onClick={() => { up('color', c.id); uiSound('pop') }}
              className={`w-12 h-12 rounded-full transition ${f.color === c.id ? 'ring-4 ring-white shadow-[0_0_0_7px_var(--g1)] scale-110' : ''}`}
              style={{ background: `radial-gradient(circle at 32% 28%, #ffffffcc, transparent 40%), linear-gradient(135deg, ${c.a}, ${c.b})`, boxShadow: f.color === c.id ? undefined : 'inset 0 -4px 8px rgba(0,0,0,.15)' }} />
          ))}
        </div>
      </div>
      <div className="rounded-[20px] bg-[color-mix(in_srgb,var(--g1)_8%,white)] p-4 flex gap-3 items-center">
        <IconTile size={44}><Bot size={22} /></IconTile>
        <p className="text-sm text-[var(--ink-2)]"><b>5 эволюция:</b> Нәресте бот → Кіші бот → Жасөспірім → Батыр → Аңыз. Ойын ойнап, тапсырма орындап XP жинасаң — ол өседі!</p>
      </div>
    </div>
  )
}

function ConsentStep({ f, up, student }) {
  const items = [
    [Lock, 'Күнделік — тек сенікі', 'Жазбаларыңды мұғалім көрмейді. Ата-анаға тек апталық жалпы график (өшіруге болады).'],
    [Bell, 'Қауіп болса — көмек келеді', 'Өміріңе қауіп белгісі байқалса, ата-анаң мен мұғаліміңе хабар барады. Бұл сенің қауіпсіздігің үшін.'],
    [Camera, 'Камера мен микрофон — рұқсатпен', 'ЖИ маман емес, диагноз қоймайды. Суреттер сақталмайды.'],
  ]
  return (
    <div className="grid gap-3">
      {items.map(([I, t, d], k) => (
        <motion.div key={t} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.08 }} className="flex gap-3 rounded-[20px] bg-white/70 p-3.5">
          <IconTile size={42} from={['#5CC7FF', '#ff6fa8', '#17b3a3'][k]} to={['#22b8f0', '#ffb340', '#5ff0c8'][k]}><I size={20} /></IconTile>
          <div><b>{t}</b><p className="text-sm muted mt-0.5">{d}</p></div>
        </motion.div>
      ))}
      <Check3 checked={f.consent} onChange={v => up('consent', v)} label="Ережелермен таныстым және келісемін" />
      <a className="text-[13px] font-semibold text-[#2F8FD0] underline" href={API_BASE + '/privacy.html'} target="_blank" rel="noreferrer">Құпиялылық саясатын оқу</a>
      {student && f.age !== 'adult' && <Check3 checked={f.parentConsent} onChange={v => up('parentConsent', v)} label="Ата-анам (заңды өкілім) платформаны қолдануыма келісім берді" />}
      <p className="text-xs muted flex items-center gap-1.5"><ShieldCheck size={14} /> Сенім телефоны: 150 (тегін, тәулік бойы)</p>
    </div>
  )
}

function Check3({ checked, onChange, label }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={() => { uiSound('toggle'); haptic(8); onChange(!checked) }}
      className={`flex items-start gap-3 rounded-[20px] p-3.5 text-left border-2 transition ${checked ? 'border-[var(--g1)] bg-white' : 'border-transparent bg-white/60 hover:bg-white'}`}>
      <span className={`mt-0.5 w-6 h-6 shrink-0 rounded-lg grid place-items-center transition ${checked ? 'grad-bg' : 'bg-white border-2 border-[var(--line)]'}`}>
        <AnimatePresence>{checked && <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }}><Check size={15} className="text-white" strokeWidth={3.2} /></motion.span>}</AnimatePresence>
      </span>
      <span className="font-semibold">{label}</span>
    </button>
  )
}

function Finish({ name }) {
  return (
    <div className="text-center py-6">
      <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 10 }} className="text-7xl">🎉</motion.div>
      <h2 className="text-3xl sm:text-4xl font-black mt-4">Қош келдің, <span className="grad-text">{name.trim()}</span>!</h2>
      <p className="muted mt-2">Сенің әлемің дайындалып жатыр…</p>
      <div className="mt-6 h-2 rounded-full bg-black/[.06] overflow-hidden max-w-xs mx-auto"><motion.div className="h-full grad-bg" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 2.4, ease: 'easeInOut' }} /></div>
      <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--g1)]"><Eye size={15} /> Алғашқы жетістік: «Алғашқы қадам» 👣</div>
    </div>
  )
}
