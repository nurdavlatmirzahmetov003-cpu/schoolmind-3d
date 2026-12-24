import { useState } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, Send, Heart, ArrowRight, Download, Trash2, Bell, Star, Volume2 } from 'lucide-react'
import { useApp } from '../lib/store'
import {
  PageHeader, Card, Button, IconTile, Tabs, Switch, Slider, Progress, Ring, CountUp,
  EmotionPicker, Badge, Tooltip, Skeleton, Spinner, Empty, ErrorState, Modal,
  SourceBadge, CrisisCard, Reveal, LogoMark, StatusBanner, LoadingCard,
} from '../components/ui'
import {
  StudentCompanionPreview, TeacherRubricGridPreview, GradeJournalPreview,
  ActivityTimelinePreview, CertificateCeremonyCard, AndroidDownloadCard, NotificationBellList,
} from '../components/StagePrimitives'
import { uiSound, chime, haptic, fireworks } from '../lib/fx'
import { BRAND } from '../lib/brand'

const AGES = [{ id: 'kid', label: '🧸 2–3 сынып' }, { id: 'teen', label: '🎧 6–8 сынып' }, { id: 'adult', label: '🌿 10–11 сынып' }]
const TOKENS = [
  ['--surface', 'Бет негізі', '#FFFFFF'],
  ['--surface-raised', 'Көтеріңкі бет', '#F7FBFF'],
  ['--ink', 'Негізгі мәтін', '#12242E'],
  ['--muted', 'Қосымша мәтін (AA)', '#4A6373'],
  ['--primary', 'Негізгі әрекет (AA)', '#1B6FB8'],
  ['--info', 'Рефлексия / лаванда', '#5B3FA6'],
  ['--success', 'Сәтті / жалбыз', '#0F764A'],
  ['--warning', 'Ескерту / кәріптас', '#8A4F00'],
  ['--danger', 'Қате / жою', '#C2253E'],
]

function Section({ title, desc, children }) {
  return (
    <Reveal>
      <Card className="p-5 sm:p-7">
        <h2 className="text-xl font-black text-[var(--ink)]">{title}</h2>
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
  const [emptyJournal, setEmptyJournal] = useState(false)
  const [n, setN] = useState(1280)
  const setAge = (age) => set(x => ({ ...x, profile: { ...x.profile, age } }))

  return (
    <div className="grid gap-5">
      <PageHeader eyebrow="1-кезең · Android-first дизайн жүйесі" title="Дизайн жүйесі" subtitle="Ортақ токендер, қазақ типографиясы, күйлер және барлық рөл компоненттері"
        right={<Tabs value={s.profile.age} onChange={setAge} tabs={AGES} size="sm" />} />

      <Section title="Бренд және семантикалық токендер" desc="Бұлт-ақ пен мұз-көгілдір негіз, WCAG AA ≥ 4.5:1 мәтін контрасты">
        <div className="grid md:grid-cols-[auto_1fr] gap-6 items-center">
          <div className="relative w-32 h-32 mx-auto grid place-items-center">
            <motion.div className="relative" animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
              <LogoMark size={116} />
            </motion.div>
          </div>
          <div>
            <div className="text-4xl sm:text-5xl font-black font-display tracking-tight"><span className="grad-text">Ayala</span> AI</div>
            <div className="text-base font-display font-extrabold mt-1.5 text-[var(--ink-2)]">«{BRAND.slogan}»</div>
            <div className="grid sm:grid-cols-3 gap-2 mt-4">
              {TOKENS.map(([v, label, hex]) => (
                <div key={v} className="flex items-center gap-2.5 rounded-2xl bg-[var(--surface)] px-2.5 py-2 border border-[var(--border)]">
                  <span className="w-8 h-8 rounded-xl shrink-0 border border-black/10" style={{ background: `var(${v})` }} />
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-extrabold text-[var(--ink)] truncate">{label}</div>
                    <code className="text-[11px] muted">{v} · {hex}</code>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title="Қазақ типографиясы және код" desc="Onest + Nunito + моноенді код: Ә Ғ Қ Ң Ө Ұ Ү Һ І (400 / 600 / 800)">
        <div className="grid gap-3">
          <div className="text-3xl sm:text-4xl font-extrabold font-display leading-tight">Сезімге қамқор — білімге серік (800)</div>
          <div className="text-xl font-semibold">Ә Ғ Қ Ң Ө Ұ Ү Һ І · ә ғ қ ң ө ұ ү һ і (600)</div>
          <p className="text-base font-normal text-[var(--ink-2)] max-w-2xl">Қазақша негізгі мәтін (400): әуе, ғылым, қуаныш, таң, өнер, ұшқыр, үміт, жиһаз, іні. Ұзын сөздер тар экранда сыймай қалмайды.</p>
          <pre className="p-3.5 rounded-2xl bg-[#132533] text-[#E7F7FF] text-sm overflow-x-auto font-mono"><code>{`for i in range(1, 6):\n    print("Қадам №", i, "→", i * i)`}</code></pre>
        </div>
      </Section>

      <Section title="Батырмалар мен күйлер" desc="Ең кіші басу аймағы 44×44 CSS px · фокус, басылу, жүктелу, өшірулі күйлері">
        <div className="flex flex-wrap gap-3 items-center">
          <Button magnetic icon={<Sparkles size={18} />}>Бастау</Button>
          <Button variant="soft" iconRight={<ArrowRight size={18} />}>Келесі</Button>
          <Button variant="ghost">Артқа</Button>
          <Button variant="success">Қабылдау</Button>
          <Button variant="danger" icon={<Trash2 size={17} />}>Өшіру</Button>
          <Button loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500) }}>{loading ? 'Жүктелуде' : 'Жүктеу күйі'}</Button>
          <Button disabled>Өшірулі</Button>
          <Button size="sm" variant="soft" icon={<Download size={15} />}>Кіші (44 px)</Button>
          <Button variant="soft" icon={<Bell size={18} />} aria-label="Хабарлама" />
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <Badge tone="sky">Тікелей сабақ</Badge>
          <Badge tone="green">Өтілді</Badge>
          <Badge tone="amber">Мерзімі жақын</Badge>
          <Badge tone="violet">Пікір бар</Badge>
          <Badge tone="rose">Қате</Badge>
          <Badge tone="grad">Белсенді</Badge>
          <SourceBadge source="gemini" /><SourceBadge source="device" /><SourceBadge source="local" />
        </div>
        <div className="grid sm:grid-cols-2 gap-3 mt-5">
          <StatusBanner tone="info" title="Ақпарат" text="Сабақ 45 минутқа жоспарланған: 25 мин Ayala + 20 мин мұғалім." />
          <StatusBanner tone="lavender" title="Рефлексия" text="Бүгінгі ең пайдалы идеяны бір сөйлеммен жазып көр." />
          <StatusBanner tone="success" title="Сәтті сақталды" text="Жауаптарың мен прогресің жаңартылды." />
          <StatusBanner tone="warning" title="Назар аудар" text="Демо деректер — нақты сервер 7–8 кезеңде қосылады." />
          <StatusBanner tone="danger" title="Қате анықталды" text="Кодта тырнақша жабылмаған. Қайта тексеріп көр." />
          <StatusBanner tone="offline" title="Офлайн режим" text="Интернет жоқ, бірақ сақталған сабақтар жұмыс істейді." />
        </div>
      </Section>

      <Section title="Келесі кезеңдердің ерте визуалды құрылымдары (1-кезең)" desc="Оң жақ оқушы көмекшісі, рубрика торы, 4 рөлдің баға журналы, хронология, қоңырау, сертификат, Android APK">
        <div className="grid lg:grid-cols-2 gap-4">
          <StudentCompanionPreview />
          <TeacherRubricGridPreview demo />
        </div>
        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <div className="grid gap-2">
            <div className="flex justify-end">
              <button type="button" className="chip" aria-pressed={emptyJournal} onClick={() => setEmptyJournal(v => !v)}>
                {emptyJournal ? 'Демо жолдарды көрсету' : 'Бос күйді көру'}
              </button>
            </div>
            <GradeJournalPreview showSwitcher emptyMode={emptyJournal} />
          </div>
          <div className="grid gap-4">
            <ActivityTimelinePreview role={s.profile.role || 'student'} />
            <section className="sp-card">
              <div className="sp-head">
                <div><span className="sp-eyebrow">Қоңырау панелі</span><h3 className="sp-title">Оқушы хабарламалары</h3></div>
              </div>
              <NotificationBellList notes={[
                { icon: '🏆', t: 'Жаңа баға жарияланды · 9/10', sub: '8-сынып · for циклі', href: '#/lessons/g8-for' },
                { icon: '📣', t: 'Мұғалім тікелей сабақ ашты', sub: 'Кодпен қосылу дайын', href: '#/learn/class' },
              ]} />
            </section>
          </div>
        </div>
        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <CertificateCeremonyCard />
          <AndroidDownloadCard apkAvailable={false} />
        </div>
      </Section>

      <Section title="Форма элементтері және эмоция таңдау">
        <div className="grid md:grid-cols-2 gap-5">
          <div className="grid gap-3">
            <input className="input" placeholder="Атың кім?" aria-label="Мысал өріс" />
            <input className="input" aria-invalid="true" defaultValue="Қате енгізілген код" aria-label="Қате өріс" />
            <select className="input" aria-label="Мысал тізім"><option>Python: for циклі</option><option>Сұрыптау алгоритмдері</option></select>
          </div>
          <div className="grid gap-2 content-start">
            <Tabs value={tab} onChange={setTab} tabs={[{ id: 'a', label: 'Апта' }, { id: 'b', label: 'Ай' }, { id: 'c', label: 'Жыл' }]} />
            <Switch checked={sw} onChange={setSw} label="Дауыспен сөйлеу" desc="Көмекші жауапты қазақша оқиды" />
            <Slider label="Қарқындылық" value={val} onChange={setVal} suffix="%" />
            <div className="flex flex-wrap gap-2 mt-1">{['Сабақ', 'Достар', 'Отбасы', 'Спорт'].map((c, i) => <button key={c} type="button" className="chip" aria-pressed={i === 1}>{c}</button>)}</div>
          </div>
        </div>
        <div className="mt-5"><EmotionPicker compact value={emo} onChange={setEmo} /></div>
      </Section>

      <div className="grid lg:grid-cols-2 gap-5">
        <Section title="Прогресс және жүктелу"><div className="grid gap-4">
          <Progress value={val} />
          <div className="flex items-center gap-5">
            <Ring value={val} size={72} stroke={7}><span className="font-black num">{val}%</span></Ring>
            <div><div className="text-3xl font-black font-display"><CountUp value={n} /> 🪙</div><Button size="sm" variant="soft" className="mt-2" onClick={() => setN(n + 250)}>+250</Button></div>
          </div>
          <Spinner />
          <LoadingCard lines={2} />
        </div></Section>
        <div className="grid gap-5">
          <Section title="Бос күй"><Empty icon="📝" title="Әзірге жазба жоқ" text="Бүгінгі көңіл күйіңді белгілеп көр" action={<Button size="sm">Жазба қосу</Button>} /></Section>
          <Section title="Қате күйі"><ErrorState onRetry={() => toast('Қайта жүктелді', '🔄', 'success')} /></Section>
        </div>
      </div>

      <Section title="Терезелер, хабарламалар және қауіпсіздік">
        <div className="flex flex-wrap gap-3">
          <Button variant="soft" onClick={() => setModal(true)}>Терезені ашу</Button>
          <Button variant="soft" onClick={() => toast('Күнделікке сақталды', '📔', 'success')}>Сәтті хабарлама</Button>
          <Button variant="soft" onClick={() => toast('Байланыс жоқ', '⚠️', 'error')}>Қате хабарлама</Button>
          <Button variant="soft" onClick={() => { fireworks(); chime('win') }}>🎆 Салют</Button>
          <Tooltip text="Дыбыс пен дірілді тексеру"><Button variant="soft" icon={<Volume2 size={17} />} onClick={() => { ['tap', 'pop', 'open'].forEach((k, i) => setTimeout(() => uiSound(k), i * 220)); haptic([10, 40, 10]) }}>Дыбыстар</Button></Tooltip>
        </div>
        <div className="mt-5"><CrisisCard compact /></div>
      </Section>

      <Modal open={modal} onClose={() => setModal(false)} title="Мысал терезе">
        <p className="muted">Бұл терезе компьютерде ортада ашылады, ал телефонда төменнен шығады.</p>
        <input className="input mt-4" placeholder="Өріс" aria-label="Мысал" />
        <div className="flex gap-2 mt-4">
          <Button className="flex-1" icon={<Send size={17} />} onClick={() => { setModal(false); toast('Жіберілді', '✅', 'success') }}>Жіберу</Button>
          <Button variant="soft" onClick={() => setModal(false)}>Бас тарту</Button>
        </div>
      </Modal>
    </div>
  )
}
