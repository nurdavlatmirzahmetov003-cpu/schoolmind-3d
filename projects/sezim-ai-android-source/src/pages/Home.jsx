// 4-блок: Басты бет (макет 00-entry-03-dashboard) — барлық нысан тірі 3D, нақты деректер
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, Route, Play, QrCode, Clock, GraduationCap, ClipboardList, Award, Trophy, Cat, MessageCircleHeart } from 'lucide-react'
import { RoleDashboardHero, FeatureEntryCard } from '../components/AyalaDashboardKit'
import { usePath } from './EqPath'
import { PATH } from '../data/eqPath'
import { isLow, startSupport } from '../data/moodModes'
import { useApp, uid } from '../lib/store'
import { EMOTIONS, EMO_KEYS, RECS, levelFromXp, xpForLevel } from '../lib/emotions'
import { HELPERS } from '../data/catalog'
import { FEATURED_LESSONS } from '../lib/kazakh'
import { speak, onSpeaking } from '../lib/voice'
import { chime, pop, uiSound, haptic } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, StarBadge, Coin, Flame, Float } from '../three/library/Props'
import EmotionGem2D from '../components/EmotionGem'

const Recommendations = lazy(() => import('./Recommendations'))
const Challenges = lazy(() => import('./Challenges'))
const dkey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` }
export const weekKey = () => { const d = new Date(); const j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + '-' + Math.ceil(((d - j) / 86400000 + j.getDay() + 1) / 7) }
const FACE = { joy: 'joy', sadness: 'sad', fear: 'wow', anger: 'angry', surprise: 'wow', anxiety: 'sad', calm: 'calm', disappointment: 'sad' }
const BOTS = [
  { shell: '#96D7FF', pos: [0, 0.66, 0], s: 1 },
  { shell: '#74D7FF', pos: [-1.08, -0.5, 0.3], s: 1.02 },
  { shell: '#55E0B2', pos: [1.08, -0.5, 0.3], s: 1.02 },
]

export default function Home({ sub }) {
  if (sub === 'tasks') return <Suspense fallback={null}><Challenges /></Suspense>
  if (sub === 'recs') return <Suspense fallback={null}><Recommendations /></Suspense>
  return <Dashboard />
}

function Dashboard() {
  const { s, set, reward, unlock } = useApp()
  const p = s.profile
  const helper = HELPERS.find(h => h.id === p.helper) || HELPERS[0]
  const lvl = levelFromXp(s.xp)
  const cur = s.xp - xpForLevel(lvl), need = xpForLevel(lvl + 1) - xpForLevel(lvl)
  const todayKey = dkey(new Date())
  const todayMood = s.diary.filter(d => dkey(d.date) === todayKey).at(-1)
  const [picked, setPicked] = useState(null)
  const [flash, setFlash] = useState(false)
  const [face, setFace] = useState('happy')
  const [jump, setJump] = useState(0)
  const [talking, setTalking] = useState(false)
  const [moodFeedback, setMoodFeedback] = useState(null) // { low, text, emo }
  const emoRef = useRef(null), faceT = useRef()
  useEffect(() => onSpeaking(setTalking), [])
  const selected = picked || todayMood?.emotion

  // Кіру кезінде оқушымен бір рет таза, қабаттаспайтын қазақша сәлемдесу
  useEffect(() => {
    if (s.settings?.voice === false) return
    const key = `ayala_greeted_${p.account || p.name || 'guest'}`
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    const t = setTimeout(() => {
      speak(`Сәлем, ${p.name || 'досым'}! Ayala AI платформасына қош келдің! Бүгін көңіл күйің қалай? Төменнен эмоцияңды таңдап белгіле.`, { voice: 'Sulafat' })
    }, 550)
    return () => clearTimeout(t)
  }, [p.account, p.name, s.settings?.voice])

  const MOOD_VOICE = {
    joy: (n) => `Жарайсың, ${n}! Керемет көңіл күймен бүгінгі сабақтарда үлкен жетістікке жетесің!`,
    calm: (n) => `Өте жақсы, ${n}! Сабырлы әрі зейінді күй — білім алуға ең тамаша сәт!`,
    surprise: (n) => `Тамаша, ${n}! Қызығушылығың жоғары екен — жаңа білімді бірге ашайық!`,
    sadness: (n) => `Көңілің сәл түсіп тұрғанын түсінемін, ${n}. Уайымдама, мен жаныңдамын. Қаласаң Сезім көмекшісімен сөйлесіп, бірге жеңіл қадамнан бастайық.`,
    anxiety: (n) => `Қобалжу — қалыпты сезім, ${n}. Асықпай терең дем ал, мен сенімен біргемін. Бәрін бірге реттейміз.`,
    fear: (n) => `Қорқыныш сезімін бөліскенің дұрыс, ${n}. Сен жалғыз емессің, қасыңда қолдау бар.`,
    anger: (n) => `Ашулануыңды түсінемін, ${n}. Алдымен төрт секунд терең тыныс алып, ойыңды сабырмен жинақтап алайық.`,
    disappointment: (n) => `Кейде бәрі бірден ойдағыдай болмауы мүмкін, ${n}. Сенің қолыңнан келеді, бірге байқап көрейік.`,
  }

  const checkIn = (k) => {
    setPicked(k); pop(0.45, 0.62); chime('ok'); haptic(12)
    setFace(FACE[k] || 'happy'); setJump(j => j + 1)
    clearTimeout(faceT.current); faceT.current = setTimeout(() => setFace('happy'), 4500)
    const first = !todayMood
    set(x => ({ ...x, diary: [...x.diary, { id: uid(), date: new Date().toISOString(), emotion: k, intensity: 60, note: '', reasons: [], source: 'quick' }] }))
    if (first) reward({ xp: 10, coins: 5, reason: 'Көңіл күй белгіленді' })
    if (s.diary.length + 1 >= 3) unlock('diary_3')
    const who = p.name || 'досым'
    const low = isLow(k)
    const line = (MOOD_VOICE[k] && MOOD_VOICE[k](who)) || `${EMOTIONS[k].kk}. ${RECS[k].quote}`
    setMoodFeedback({ low, emo: k, text: line })
    speak(line, { voice: low ? 'Leda' : 'Sulafat', force: s.settings?.voice !== false })
  }
  const goMood = () => {
    uiSound('pop'); setJump(j => j + 1)
    emoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlash(true); setTimeout(() => setFlash(false), 1600)
    speak('Төмендегі кристалдардың бірін таңда — қазір қандай сезімдесің?', { voice: helper.voice })
  }
  const enter = (i) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 + i * 0.07, duration: 0.6, ease: [0.16, 1, 0.3, 1] } })

  return (
    <div className="max-w-[1220px] mx-auto space-y-6 pb-12">
      <style>{CSS}</style>
      <RoleDashboardHero
        badge={`${lvl}-деңгей · ${s.streak || 0} күн серия`}
        title={`Сәлем, ${p.name || 'досым'}!`}
        subtitle="Сабақтарың, тапсырмаларың, бағаларың және питомецің — бәрі бөлек әрі ыңғайлы беттерде."
        mascot="brand"
        stats={[
          { label: 'Жинаған XP', value: s.xp || 0 },
          { label: 'Белсенділік', value: `${s.streak || 0} күн` },
          { label: 'Питомец', value: s.pet?.name || 'Бипи' },
        ]}
        action={(
          <a href="#/join" onClick={() => uiSound('open')} className="btn btn-primary">
            <QrCode size={18} /> QR / Кодпен сабаққа қосылу
          </a>
        )}
      />

      {/* Оқушының 6 негізгі кіру карточкасы (Section 2) */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <FeatureEntryCard
          href="#/lessons"
          icon={GraduationCap}
          title="Менің сабақтарым"
          subtitle="6 ашық ҚМЖ сабағы (45 мин), видеолар, ішкі Python терминалы және калькулятор."
          count="6 ҚМЖ"
          actionLabel="Сабақтарға өту"
          featured
        />
        <FeatureEntryCard
          href="#/tasks"
          icon={ClipboardList}
          title="Тапсырмаларым"
          subtitle="Белсенді сынып тапсырмалары, жұптық практика және үй жұмысы."
          status="D4 · 8-сынып"
          actionLabel="Тапсырмаларды ашу"
          tone="amber"
        />
        <FeatureEntryCard
          href="#/journal"
          icon={Award}
          title="Бағаларым"
          subtitle="Мұғалім жариялаған ресми бағалар, критерий пікірлері және үлгерім есебі."
          status="Журнал"
          actionLabel="Бағаларды көру"
          tone="emerald"
        />
        <FeatureEntryCard
          href="#/awards"
          icon={Trophy}
          title="Жетістіктерім"
          subtitle="Оқу ойын бейдждері, меңгеру сертификаттары және таңдамалы рейтинг."
          count={`${Object.keys(s.achievements || {}).length} бейдж`}
          actionLabel="Марапаттарды ашу"
          tone="violet"
        />
        <FeatureEntryCard
          href="#/pet"
          mascot="psy"
          title="Питомецім"
          subtitle={`${s.pet?.name || 'Бипи'} сені күтіп тұр — тамақтандыр, ойна және бірге дамыт!`}
          count={`${s.xp || 0} XP`}
          actionLabel="Питомецке өту"
          tone="blue"
        />
        <FeatureEntryCard
          href="#/messages"
          icon={MessageCircleHeart}
          title="Хабарламалар"
          subtitle="Мұғалімнің кері байланысы, ата-ананың мадақтауы және сынып хабарлары."
          actionLabel="Хаттарды ашу"
          tone="emerald"
        />
      </div>

      {/* ===== Қысқаша көңіл күй белгілеу ===== */}
      <div className="hd-row2">
        <motion.section ref={emoRef} className={`hd-card hd-emo ${flash ? 'is-flash' : ''}`} {...enter(2)} aria-label="Бүгінгі эмоциялар">
          <h3>Бүгінгі эмоциялар</h3>
          <div className="hd-gems">
            {EMO_KEYS.map((k) => {
              const on = selected === k
              return (
                <button key={k} type="button" className={`hd-gem ${on ? 'is-on' : ''}`} onClick={() => checkIn(k)} aria-pressed={on} aria-label={EMOTIONS[k].kk}>
                  <span className="hd-gem-2d"><EmotionGem2D emotion={k} size={56} glow={on} /></span>
                  <span style={on ? { color: EMOTIONS[k].dark, fontWeight: 800 } : undefined}>{EMOTIONS[k].kk}</span>
                </button>
              )
            })}
          </div>
          {moodFeedback && (
            <div className={`mt-3 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[13.5px] font-semibold ${moodFeedback.low ? 'bg-violet-50 border border-violet-200 text-violet-950' : 'bg-emerald-50 border border-emerald-200 text-emerald-950'}`} role="status">
              <span>{moodFeedback.low ? '💜' : '🌟'} {moodFeedback.text}</span>
              {moodFeedback.low && (
                <button type="button" className="btn btn-sm btn-primary" onClick={() => startSupport(moodFeedback.emo)}>
                  Сезіммен сөйлесу 💜
                </button>
              )}
            </div>
          )}
        </motion.section>

        <motion.a href="#/achievements" onClick={() => uiSound('tap')} className="hd-card hd-level" {...enter(3)} whileHover={{ y: -4 }}>
          <div className="hd-level-top">
            <Slot className="hd-badge" camera={{ position: [0, 0, 2.4], fov: 30 }} target={[0, 0, 0]} label="Деңгей белгісі"><StarBadge /></Slot>
            <div className="hd-level-info">
              <div className="hd-level-t">{lvl}-деңгей</div>
              <div className="hd-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(100, (cur / need) * 100)}%` }} transition={{ duration: 1.3, delay: 0.4, ease: [0.16, 1, 0.3, 1] }} /></div>
            </div>
            <span className="hd-xp">{cur} / {need} XP</span>
          </div>
          <div className="hd-hr" />
          <div className="hd-level-bot">
            <span className="hd-stat"><Slot className="hd-ic" camera={{ position: [0, 0, 2.6], fov: 30 }} target={[0, 0, 0]}><Flame /></Slot><b>{s.streak}</b>&nbsp;күн қатарынан</span>
            <span className="hd-vr" />
            <span className="hd-stat"><Slot className="hd-ic" camera={{ position: [0, 0, 2.5], fov: 30 }} target={[0, 0, 0]}><Coin /></Slot><b className="hd-coins">{p.demo ? '∞' : s.coins}</b></span>
          </div>
        </motion.a>
      </div>

      {/* ===== 3 тақта ===== */}
      <div className="hd-row3">
        <motion.a href="#/scan" onClick={() => uiSound('tap')} className="hd-card hd-tile group" {...enter(4)} whileHover={{ y: -6 }}>
          <Slot className="hd-tile-3d" camera={{ position: [0, 0, 3.1], fov: 30 }} target={[0, -0.05, 0]} label="Эмоция кристалы">
            <Float amp={0.07} rot={0.3}><EmotionGem emotion="calm" tint={['#9ED6FF', '#E6F6FF']} scale={1.35} spin={false} /></Float>
          </Slot>
          <span className="hd-vline" /><span className="hd-tile-t">Эмоция<br />сканері</span><ChevronRight className="hd-chev" strokeWidth={2.4} />
        </motion.a>
        <motion.a href="#/chat" onClick={() => uiSound('tap')} className="hd-card hd-tile group" {...enter(5)} whileHover={{ y: -6 }}>
          <Slot className="hd-tile-3d hd-trio" camera={{ position: [0, 0.1, 6.2], fov: 30 }} target={[0, 0.08, 0]} label="Үш AI көмекші">
            {BOTS.map((b, i) => <Float key={i} position={b.pos} amp={0.06} speed={1.3} phase={i * 1.7} rot={0.15}><Robot headOnly antenna={false} face="happy" shell={b.shell} scale={0.74 * b.s} look={i === 0} /></Float>)}
          </Slot>
          <span className="hd-vline" /><span className="hd-tile-t">ЖИ<br />көмекшілер</span><ChevronRight className="hd-chev" strokeWidth={2.4} />
        </motion.a>
        <motion.a href="#/pet" onClick={() => uiSound('tap')} className="hd-card hd-tile group" {...enter(6)} whileHover={{ y: -6 }}>
          <Slot className="hd-tile-3d hd-petslot" camera={{ position: [0, 1.15, 4.6], fov: 30 }} target={[0, 0.98, 0]} label="Отырған питомец-робот">
            <Robot pose="sitWave" face="happy" shell="#EAF7FF" />
          </Slot>
          <span className="hd-vline" /><span className="hd-tile-t">Питомецім</span><ChevronRight className="hd-chev" strokeWidth={2.4} />
        </motion.a>
      </div>
    </div>
  )
}

// Макет: контент x 295–1562 (1586 енде), «u» = мазмұн енінің 1/1267 бөлігі
const CSS = `
.hd { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.hd-title { font-family: var(--ff-display); font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.035em; color: #12242E; display: flex; align-items: center; gap: calc(22 * var(--u)); margin: calc(-2 * var(--u)) 0 0 calc(20 * var(--u)); line-height: 1.1; }
.hd-pill { font-size: calc(22 * var(--u)); font-weight: 600; letter-spacing: .02em; color: #1B67A0; background: #DBF2FF; padding: calc(4 * var(--u)) calc(17 * var(--u)); border-radius: 999px; }
.hd-hero { position: relative; margin-top: calc(34 * var(--u)); margin-left: calc(2 * var(--u)); height: calc(237 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.hd-hero-bg { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; background: linear-gradient(100deg, #F0FAFF 0%, #E8EDFF 40%, #D4E6FF 100%); }
.hd-hero-bg svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.hd-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); filter: blur(2px); }
.hd-hero-copy { position: relative; z-index: 2; padding: calc(64 * var(--u)) 0 0 calc(52 * var(--u)); }
.hd-hero-copy h2 { font-size: calc(36 * var(--u)); font-weight: 500; color: #1B2F3A; letter-spacing: -0.01em; margin: 0; }
.hd-btn { display: inline-flex; align-items: center; white-space: nowrap; gap: calc(14 * var(--u)); margin-top: calc(34 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(30 * var(--u)) 0 calc(40 * var(--u)); border-radius: calc(18 * var(--u)); color: #fff; font-size: calc(23 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #1C77C2, #1762A3); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) #3EA8E3, inset 0 1px 0 rgba(255,255,255,.35); }
.hd-btn svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.hd-robot { position: absolute; left: calc(620 * var(--u)); width: calc(440 * var(--u)); top: calc(-100 * var(--u)); bottom: 0; z-index: 3; }
.hd-row2 { display: grid; grid-template-columns: calc(792 * var(--u)) 1fr; gap: calc(22 * var(--u)); margin-top: calc(26 * var(--u)); }
.hd-card { position: relative; display: block; border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(248, 252, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(54 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); transition: box-shadow .4s; }
.hd-emo { min-height: calc(209 * var(--u)); padding: calc(20 * var(--u)) calc(16 * var(--u)) calc(18 * var(--u)) calc(23 * var(--u)); }
.hd-emo.is-flash { box-shadow: 0 0 0 calc(5 * var(--u)) rgba(108, 201, 255,.35), 0 22px 54px -30px rgba(60, 146, 190,.35); }
.hd-emo h3 { font-size: calc(24 * var(--u)); font-weight: 700; color: #12242E; margin: 0; }
.hd-gems { display: grid; grid-template-columns: repeat(8, 1fr); margin-top: calc(8 * var(--u)); }
.hd-gem { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 76px; padding: 6px 4px; border-radius: 18px; font-size: 13px; font-weight: 600; color: var(--ink-2); transition: transform .2s, background .2s; }
.hd-gem:hover { transform: translateY(-3px); background: rgba(255,255,255,.75); }
.hd-gem.is-on { background: #fff; box-shadow: 0 8px 20px -12px rgba(27,111,184,.45); }
.hd-gem-2d { width: 56px; height: 56px; display: grid; place-items: center; }
.hd-next { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-top: 14px; padding: 16px 20px; border-radius: 26px; background: var(--surface); border: 1.5px solid var(--border-strong); box-shadow: var(--shadow-1); }
.hd-next-l { display: flex; align-items: center; gap: 14px; min-width: 0; flex: 1 1 260px; }
.hd-next-ic { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; font-size: 28px; background: var(--primary-soft); flex: none; }
.hd-next-l small { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 800; color: var(--primary-soft-ink); text-transform: uppercase; letter-spacing: .04em; }
.hd-next-l b { display: block; font-size: 17px; font-weight: 800; color: var(--ink); line-height: 1.28; margin-top: 2px; }
.hd-next-meta { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; color: var(--muted); font-weight: 600; margin-top: 3px; }
.hd-next-acts { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.hd-level { height: calc(209 * var(--u)); padding: calc(18 * var(--u)) calc(22 * var(--u)) 0 calc(24 * var(--u)); color: #12242E; }
.hd-level-top { display: flex; align-items: flex-start; gap: calc(12 * var(--u)); }
.hd-badge { width: calc(96 * var(--u)); height: calc(96 * var(--u)); flex-shrink: 0; margin-top: calc(-6 * var(--u)); }
.hd-level-info { flex: 1; padding-top: calc(16 * var(--u)); }
.hd-level-t { font-size: calc(28 * var(--u)); font-weight: 700; letter-spacing: -0.01em; }
.hd-bar { height: calc(15 * var(--u)); margin-top: calc(14 * var(--u)); border-radius: 999px; background: #E5F3FB; overflow: hidden; width: calc(195 * var(--u)); }
.hd-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #4EB5F0, #6DCAFF); }
.hd-xp { font-size: calc(15 * var(--u)); color: #3A505C; margin-top: calc(64 * var(--u)); white-space: nowrap; }
.hd-hr { height: 1.5px; background: #E0EDF5; margin: calc(8 * var(--u)) 0 calc(4 * var(--u)); }
.hd-level-bot { display: flex; align-items: center; }
.hd-stat { display: flex; align-items: center; font-size: calc(20 * var(--u)); color: #12242E; }
.hd-stat b { font-size: calc(24 * var(--u)); font-weight: 700; }
.hd-stat b.hd-coins { font-size: calc(26 * var(--u)); margin-left: calc(4 * var(--u)); }
.hd-ic { width: calc(64 * var(--u)); height: calc(64 * var(--u)); flex-shrink: 0; }
.hd-vr { width: 1.5px; height: calc(42 * var(--u)); background: #E0EDF5; margin: 0 calc(30 * var(--u)); }
.hd-row3 { display: grid; grid-template-columns: calc(391 * var(--u)) calc(422 * var(--u)) 1fr; gap: calc(21 * var(--u)); margin-top: calc(36 * var(--u)); }
.hd-tile { height: calc(234 * var(--u)); display: flex; align-items: center; padding: 0 calc(24 * var(--u)) 0 calc(14 * var(--u)); }
.hd-tile-3d { width: calc(170 * var(--u)); height: calc(200 * var(--u)); flex-shrink: 0; }
.hd-trio { width: calc(218 * var(--u)); }
.hd-petslot { width: calc(204 * var(--u)); height: calc(226 * var(--u)); margin-top: calc(6 * var(--u)); }
.hd-vline { width: 1.5px; align-self: stretch; margin: calc(78 * var(--u)) calc(16 * var(--u)) calc(78 * var(--u)) calc(4 * var(--u)); background: #DCECF5; }
.hd-tile-t { flex: 1; font-size: calc(30 * var(--u)); font-weight: 700; line-height: 1.13; color: #12242E; letter-spacing: -0.01em; }
.hd-chev { color: #3FA8E3; width: calc(28 * var(--u)); height: calc(28 * var(--u)); transition: transform .2s; } .group:hover .hd-chev { transform: translateX(4px); }

@media (max-width: 1023px) {
  .hd { --u: 1px; }
  .hd-title { font-size: 30px; margin: 4px 0 0 2px; gap: 6px 12px; flex-wrap: wrap; } .hd-pill { font-size: 13px; padding: 3px 12px; }
  .hd-hero { height: auto; min-height: 158px; margin-top: 18px; border-radius: 24px; }
  .hd-hero-copy { padding: 18px 112px 18px 16px; max-width: none; } .hd-hero-copy h2 { font-size: 18.5px; font-weight: 700; line-height: 1.24; }
  .hd-btn { height: 44px; font-size: 13px; padding: 0 10px 0 12px; margin-top: 14px; border-radius: 14px; gap: 4px; } .hd-btn svg { width: 16px; height: 16px; }
  .hd-robot { left: auto; right: -8px; width: 112px; top: -18px; bottom: 0; pointer-events: none; }
  .hd-row2, .hd-row3 { grid-template-columns: 1fr; gap: 14px; margin-top: 14px; }
  .hd-card { border-radius: 26px; }
  .hd-emo { height: auto; padding: 16px 10px 12px 14px; } .hd-emo h3 { font-size: 18px; }
  .hd-gems { grid-template-columns: repeat(4, 1fr); row-gap: 6px; } .hd-gem { font-size: 12px; } .hd-gem-2d { width: 48px; height: 48px; }
  .hd-next { padding: 14px; border-radius: 22px; } .hd-next-acts { width: 100%; } .hd-next-acts > a { flex: 1; justify-content: center; }
  .hd-level { height: auto; padding: 14px 16px 10px; } .hd-badge { width: 76px; height: 76px; } .hd-level-info { padding-top: 10px; } .hd-level-t { font-size: 22px; }
  .hd-bar { width: auto; height: 12px; margin-top: 10px; } .hd-xp { font-size: 13px; margin-top: 46px; }
  .hd-stat { font-size: 15px; } .hd-stat b { font-size: 19px; } .hd-ic { width: 50px; height: 50px; } .hd-vr { margin: 0 14px; height: 34px; }
  .hd-tile { height: 132px; padding: 0 16px 0 6px; } .hd-tile-3d { width: 120px; height: 124px; } .hd-trio { width: 140px; } .hd-petslot { width: 124px; height: 130px; }
  .hd-vline { margin: 36px 12px 36px 2px; } .hd-tile-t { font-size: 21px; } .hd-chev { width: 22px; height: 22px; }
}
`

// Келесі сабақ / тікелей сыныпқа қосылу карточкасы (3D жүктелгенше де басты оқу әрекеті бірден көрінеді)
function NextLessonSlot({ age }) {
  const rec = FEATURED_LESSONS.find(l => l.ageBand === age) || FEATURED_LESSONS[3]
  return (
    <section className="hd-next" aria-label="Келесі сабақ">
      <div className="hd-next-l">
        <div className="hd-next-ic" aria-hidden="true">{rec.icon}</div>
        <div>
          <small>Келесі сабақ · {rec.grade}-сынып · {rec.code}</small>
          <b>{rec.title}</b>
          <span className="hd-next-meta"><Clock size={14} />{rec.minutes} мин ({rec.split})</span>
        </div>
      </div>
      <div className="hd-next-acts">
        <a href={'#/lessons/' + rec.id + '/class'} onClick={() => uiSound('open')} className="btn btn-primary btn-sm"><Play size={16} fill="currentColor" />Сабақты бастау (45 мин)</a>
        <a href="#/learn/class" onClick={() => uiSound('tap')} className="btn btn-soft btn-sm"><QrCode size={16} />Сыныпқа қосылу</a>
      </div>
    </section>
  )
}

// «Менің EQ жолым»: бір дағды + келесі нақты қадам
function PathCard() {
  const { doneIds, next } = usePath()
  const pct = Math.round((doneIds.length / PATH.steps.length) * 100)
  return (
    <a href="#/path" className="hd-path" onClick={() => uiSound('tap')}>
      <style>{`.hd-path { display: flex; align-items: center; gap: 16px; margin-top: 14px; padding: 16px 20px; border-radius: 24px; background: linear-gradient(120deg, rgba(255,255,255,.88), #E6F5FF 55%, #E3F1FF); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 16px 34px -26px rgba(50, 141, 190,.7); color: var(--ink); transition: transform .2s; } .hd-path:hover { transform: translateY(-2px); }
.hd-path > i { flex: none; width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; color: #fff; background: linear-gradient(160deg, #56BEFF, #3E9BEA); }
.hd-path div { flex: 1; min-width: 0; } .hd-path small { font-weight: 800; font-size: 12px; color: #1F6FA8; letter-spacing: .02em; } .hd-path b { display: block; font-size: 17px; line-height: 1.3; } .hd-path span { display: block; margin-top: 2px; font-size: 13.5px; color: var(--muted); }
.hd-path em { flex: none; font-style: normal; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; font-weight: 800; color: #2F95CF; font-size: 14px; } .hd-path em i { width: 110px; height: 8px; border-radius: 999px; background: rgba(255,255,255,.9); overflow: hidden; } .hd-path em i u { display: block; height: 100%; background: linear-gradient(90deg, #3EADF0, #3E9BEA); }
@media (max-width: 640px) { .hd-path { flex-wrap: wrap; padding: 14px; } .hd-path em { flex-direction: row; align-items: center; width: 100%; } .hd-path em i { flex: 1; } }`}</style>
      <i><Route size={26} /></i>
      <div><small>МЕНІҢ EQ ЖОЛЫМ · ДАҒДЫ</small><b>{PATH.skill}</b><span>{next ? 'Келесі қадам: ' + next.title + ' — ' + next.short : 'Жол аяқталды! Дағды картаңды қара.'}</span></div>
      <em>{pct}%<i><u style={{ width: pct + '%' }} /></i><ChevronRight size={20} /></em>
    </a>
  )
}
