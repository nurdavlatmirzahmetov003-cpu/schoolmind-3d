import { useState } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, Send, Heart, ArrowRight, Download, Trash2, Bell, Star, Volume2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { PageHeader, Card, Button, IconTile, Tabs, Switch, Slider, Progress, Ring, CountUp, EmotionPicker, Badge, Tooltip, Skeleton, Spinner, Empty, ErrorState, Modal, SourceBadge, CrisisCard, Reveal, LogoMark } from '../components/ui'
import { uiSound, chime, haptic, fireworks } from '../lib/fx'
import { BRAND } from '../lib/brand'

const AGES = [{ id: 'kid', label: '🧸 Бала' }, { id: 'teen', label: '🎧 Жасөспірім' }, { id: 'adult', label: '🌿 Ересек' }]
const SWATCH = ['--g1', '--g2', '--g3', '--g4', '--sun', '--ink', '--muted']

function Section({ title, desc, children }) {
  return (
    <Reveal>
      <Card className="p-5 sm:p-7">
        <h2 className="text-xl font-black">{title}</h2>
        {desc && <p className="muted text-sm mt-1">{desc}</p>}
        <div className="mt-5">{children}</div>
      </Card>
    </Reveal>
  )
}

export default function UIKit() {
  const { s, set, toast } = useApp()
  const [tab, setTab] = useState('a')
  const [sw, setSw] = useState(true)
  const [val, setVal] = useState(64)
  const [emo, setEmo] = useState('joy')
  const [modal, setModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [n, setN] = useState(1280)
  const setAge = (age) => set(x => ({ ...x, profile: { ...x.profile, age } }))

  return (
    <div className="grid gap-5">
      <PageHeader icon={<Sparkles size={26} />} eyebrow="1-кезең · Іргетас" title="Дизайн жүйесі" subtitle="Ayala AI-дың барлық негізгі компоненттері бір жерде"
        right={<Tabs value={s.profile.age} onChange={setAge} tabs={AGES} size="sm" />} />

      <Section title="Бренд" desc="Логотип, қанатты сөз, градиенттер">
        <div className="grid md:grid-cols-[auto_1fr] gap-6 items-center">
          <div className="relative w-36 h-36 mx-auto">
            <span className="absolute inset-0 rounded-[40px] grad-bg-3 opacity-30 blur-2xl" />
            <motion.div className="relative" animate={{ y: [0, -8, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}><LogoMark size={144} /></motion.div>
          </div>
          <div>
            <div className="text-5xl sm:text-6xl font-black font-display tracking-tight"><span className="grad-text">Ayala</span> AI</div>
            <div className="text-lg font-display font-extrabold mt-2 text-[var(--ink-2)]">«{BRAND.slogan}»</div>
            <div className="flex flex-wrap gap-2 mt-4">
              {SWATCH.map(v => <div key={v} className="flex items-center gap-2 rounded-full bg-white/80 pl-1 pr-3 py-1 border border-[var(--line)]"><span className="w-7 h-7 rounded-full shadow-inner" style={{ background: `var(${v})` }} /><code className="text-xs">{v}</code></div>)}
            </div>
          </div>
        </div>
      </Section>

      <Section title="Типография" desc="Қазақ әріптері толық: Ә Ғ Қ Ң Ө Ұ Ү Һ І">
        <div className="grid gap-2">
          <div className="text-4xl sm:text-5xl font-black font-display leading-tight">Сезімге қамқор</div>
          <div className="text-2xl font-black font-display">Әлеміңді түсін — ӘҒҚҢӨҰҮҺІ</div>
          <div className="text-lg font-semibold">Эмоционалды интеллект — өзіңді және өзгені түсіну өнері.</div>
          <p className="muted">Қазақ тіліндегі мәтін: әуе, ғылым, қуаныш, таң, өнер, ұшқыр, үміт, жиһаз, іні. Барлық әріп бір шрифтпен, ауыспай көрінеді.</p>
          <div className="eyebrow mt-1">Кіші тақырып · eyebrow</div>
        </div>
      </Section>

      <Section title="Батырмалар" desc="Серпімді басылу, жылтыр сызық, компьютерде магнит әсері, дыбыс пен діріл">
        <div className="flex flex-wrap gap-3 items-center">
          <Button magnetic icon={<Sparkles size={18} />}>Бастау</Button>
          <Button variant="soft" iconRight={<ArrowRight size={18} />}>Келесі</Button>
          <Button variant="ghost">Артқа</Button>
          <Button variant="danger" icon={<Trash2 size={17} />}>Өшіру</Button>
          <Button loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500) }}>{loading ? 'Жүктелуде' : 'Жүктеу'}</Button>
          <Button disabled>Өшірулі</Button>
          <Button size="lg" magnetic icon={<Heart size={20} />}>Үлкен батырма</Button>
          <Button size="sm" variant="soft" icon={<Download size={15} />}>Кіші</Button>
          <Button variant="soft" icon={<Bell size={18} />} aria-label="Хабарлама" />
        </div>
        <div className="mt-4 rounded-[24px] p-5 grad-bg-3 flex flex-wrap gap-3 items-center">
          <Button variant="glass" icon={<Star size={18} />}>Шыны батырма</Button>
          <span className="text-white/90 text-sm font-semibold">түсті фонда</span>
        </div>
      </Section>

      <div className="grid lg:grid-cols-2 gap-5">
        <Section title="Карточкалар" desc="Шыны, градиент жиек, курсор жарығы, 3D еңкею">
          <div className="grid sm:grid-cols-2 gap-3">
            <Card hover className="p-4"><IconTile from="#6CCCFF" to="#22b8f0"><Sparkles size={22} /></IconTile><div className="font-black mt-3">Көтерілетін</div><div className="text-sm muted">Тінтуірді әкел</div></Card>
            <Card tilt className="p-4"><IconTile from="#ff6fa8" to="#ffb340">🎯</IconTile><div className="font-black mt-3">3D еңкею</div><div className="text-sm muted">Курсорға қарай бұрылады</div></Card>
            <Card strong className="p-4 sm:col-span-2 flex items-center gap-3"><IconTile size={52} from="#22c3a6" to="#5ff0c8">🌿</IconTile><div><div className="font-black">Тығыз карточка</div><div className="text-sm muted">Мәтін көп болатын жерге</div></div></Card>
          </div>
        </Section>

        <Section title="Иконка тақталары" desc="Clay стиліндегі жұмсақ 3D">
          <div className="flex flex-wrap gap-3">
            {[['#6CCCFF', '#22b8f0', '🧠'], ['#ff6fa8', '#ffb340', '💜'], ['#22c3a6', '#5ff0c8', '🫧'], ['#ffb020', '#ff7a59', '🏆'], ['#4FBDE8', '#7CD1FF', '📘'], ['#17b3a3', '#7ee0c3', '🏃']].map(([a, b, e], i) => (
              <motion.div key={i} whileHover={{ y: -6, rotate: -6 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}><IconTile size={60} from={a} to={b}>{e}</IconTile></motion.div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 mt-5">
            <Badge>Жаңа</Badge><Badge tone="green">Сәтті</Badge><Badge tone="amber">Демо</Badge><Badge tone="rose">Қауіп</Badge><Badge tone="sky">Ақпарат</Badge><Badge tone="grad">PRO</Badge>
            <SourceBadge source="gemini" /><SourceBadge source="device" /><SourceBadge source="local" />
          </div>
        </Section>
      </div>

      <Section title="Форма элементтері">
        <div className="grid md:grid-cols-2 gap-5">
          <div className="grid gap-3">
            <input className="input" placeholder="Атың кім?" aria-label="Мысал өріс" />
            <textarea className="input" placeholder="Бүгін қалай өтті?" aria-label="Мысал мәтін" />
            <select className="input" aria-label="Мысал тізім"><option>Python негіздері</option><option>Санау жүйелері</option></select>
          </div>
          <div className="grid gap-2 content-start">
            <Tabs value={tab} onChange={setTab} tabs={[{ id: 'a', label: 'Апта' }, { id: 'b', label: 'Ай' }, { id: 'c', label: 'Жыл' }]} />
            <Switch checked={sw} onChange={setSw} label="Дауыспен сөйлеу" desc="Көмекші жауапты дауыстап айтады" />
            <Slider label="Қарқындылық" value={val} onChange={setVal} suffix="%" />
            <div className="flex flex-wrap gap-1.5 mt-1">{['Сабақ', 'Достар', 'Отбасы', 'Спорт'].map((c, i) => <button key={c} className="chip" aria-pressed={i === 1}>{c}</button>)}</div>
          </div>
        </div>
      </Section>

      <Section title="Эмоция таңдау" desc="Жылтыр шарлар — басқанда дыбыс пен діріл">
        <EmotionPicker compact value={emo} onChange={setEmo} />
      </Section>

      <div className="grid lg:grid-cols-2 gap-5">
        <Section title="Прогресс және сандар">
          <div className="grid gap-4">
            <Progress value={val} />
            <div className="flex items-center gap-5">
              <Ring value={val} size={72} stroke={7}><span className="font-black">{val}%</span></Ring>
              <div><div className="text-3xl font-black font-display"><CountUp value={n} /> 🪙</div><Button size="sm" variant="soft" className="mt-2" onClick={() => setN(n + 250)}>+250</Button></div>
            </div>
          </div>
        </Section>
        <Section title="Жүктелу күйлері">
          <div className="grid gap-3"><Spinner /><div className="flex gap-3 items-center"><Skeleton w={48} h={48} round /><div className="flex-1 grid gap-2"><Skeleton h={14} w="70%" /><Skeleton h={12} w="45%" /></div></div><Skeleton h={80} /></div>
        </Section>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Section title="Бос күй"><Empty icon="📝" title="Әзірге жазба жоқ" text="Бүгінгі көңіл күйіңді белгілеп көр" action={<Button size="sm">Жазба қосу</Button>} /></Section>
        <Section title="Қате күйі"><ErrorState onRetry={() => toast('Қайта жүктелді', '🔄', 'success')} /></Section>
      </div>

      <Section title="Терезелер, хабарламалар, эффектілер" desc="Телефонда терезе төменнен шығады және төмен сүйреп жабылады">
        <div className="flex flex-wrap gap-3">
          <Button variant="soft" onClick={() => setModal(true)}>Терезені ашу</Button>
          <Button variant="soft" onClick={() => toast('Күнделікке сақталды', '📔', 'success')}>Сәтті хабарлама</Button>
          <Button variant="soft" onClick={() => toast('Байланыс жоқ', '⚠️', 'error')}>Қате хабарлама</Button>
          <Button variant="soft" onClick={() => toast('+25 XP · EQ тапсырма', '⭐')}>Марапат</Button>
          <Button variant="soft" onClick={() => { fireworks(); chime('win') }}>🎆 Салют</Button>
          <Tooltip text="Дыбыс пен дірілді тексеру"><Button variant="soft" icon={<Volume2 size={17} />} onClick={() => { ['tap', 'pop', 'open', 'close', 'toggle'].forEach((k, i) => setTimeout(() => uiSound(k), i * 220)); haptic([10, 40, 10]) }}>Дыбыстар</Button></Tooltip>
        </div>
        <div className="mt-5"><CrisisCard compact /></div>
      </Section>

      <Modal open={modal} onClose={() => setModal(false)} title="Мысал терезе">
        <p className="muted">Бұл терезе компьютерде ортада ашылады, ал телефонда төменнен шығады. Сыртын басу, Esc немесе төмен сүйреу арқылы жабылады.</p>
        <input className="input mt-4" placeholder="Өріс" aria-label="Мысал" />
        <div className="flex gap-2 mt-4"><Button className="flex-1" icon={<Send size={17} />} onClick={() => { setModal(false); toast('Жіберілді', '✅', 'success') }}>Жіберу</Button><Button variant="soft" onClick={() => setModal(false)}>Бас тарту</Button></div>
      </Modal>
    </div>
  )
}
