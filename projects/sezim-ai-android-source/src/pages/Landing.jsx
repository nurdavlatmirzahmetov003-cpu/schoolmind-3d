// 1-блок: Кіру беті (макет 00-entry-01-welcome) — 1586×992 өлшемінде макетпен бірдей, барлық нысан тірі 3D
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronRight, Download, ShieldCheck, Lock, Bell, HeartHandshake, ScanFace, Bot, Gamepad2, BookHeart, Wind, Users, GraduationCap, Phone } from 'lucide-react'
import { LogoMark, Modal } from '../components/ui'
import { AndroidDownloadCard } from '../components/StagePrimitives'
import { EMOTIONS } from '../lib/emotions'
import { BRAND } from '../lib/brand'
import { speak, stopSpeaking, onSpeaking } from '../lib/voice'
import { uiSound, haptic } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import Kitten from '../three/library/Kitten'
import { Island, OrbitRing, Cloud, Clipboard, Gamepad, Marks, RobotHeadset, Float } from '../three/library/Props'
import { pointer } from '../three/kit'
import { CamFly, CodeSnow, Aura, bindTilt, entryProfile } from '../three/library/EntryFx'

const EMO_TEXT = {
  joy: 'Қуаныш — жақсы нәрсе болғанда пайда болады. Оны бөліссең, еселенеді!',
  calm: 'Тыныштық — ішкі күштің белгісі. Ойың анық, жүрегің жайлы.',
  disappointment: 'Көңілсіздік — үмітің ақталмағанда келеді. Бұл да үйренудің бөлігі.',
}
const FACE_OF = { joy: 'joy', calm: 'calm', disappointment: 'sad' }
// Макеттегі үш кристалл: көгілдір (тыныш), күлгін (тыныш), көгілдір (қуаныш)
const HERO_GEMS = [
  { emotion: 'calm', tint: ['#8FD0FF', '#E2F4FF'], a: -2.62 },
  { emotion: 'joy', tint: ['#7FC6FF', '#DDF1FF'], a: 0.12 },
  { emotion: 'disappointment', tint: ['#9BD9FF', '#E6F5FF'], a: 2.55 },
]

// Үстіңгі 3D сахна: ұшатын арал + сәлем беретін робот + орбитадағы кристалдар + бұлттар
function HeroScene({ face, talking, onGem, picked, jumpKey, onPoke, entry = null }) {
  const root = useRef(), intro = useRef(0)
  useFrame((_, dt) => {
    intro.current = Math.min(1, intro.current + dt * 0.75)
    const k = 1 - Math.pow(1 - intro.current, 3)
    if (!root.current) return
    root.current.position.y = (1 - k) * -1.6
    root.current.scale.setScalar(0.86 + k * 0.14)
    // тінтуірге қарай жеңіл параллакс
    const fresh = performance.now() - pointer.t < 6000
    const tx = fresh ? (pointer.x / innerWidth - 0.5) : 0, ty = fresh ? (pointer.y / innerHeight - 0.5) : 0
    root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, tx * 0.16, 0.05)
    root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x, ty * 0.05, 0.05)
  })
  return (
    <>
      {entry && <CamFly from={[3.4, 6.2, 17]} to={[0.1, 1.75, 9.6]} target={[0.15, 1.15, 0]} delay={entry.delay} skip={entry.reduce} />}
      {entry && <Aura />}
      {entry?.snow > 0 && <CodeSnow count={entry.snow} />}
      <group ref={root}>
        <Float amp={0.07} speed={0.8} rot={0.03}>
          <Island scale={1.06} position={[-0.25, 0, 0]} />
          <Robot pose="wave" face={face} talking={talking} position={[0.12, 0.02, 0.12]} shadow={false} jumpKey={jumpKey} onPoke={onPoke} />
          <OrbitRing position={[0.3, 1.55, 0.1]} radius={2.2} depth={0.6} tilt={0.42} roll={-0.03} gems={HERO_GEMS} gemScale={0.64} start={0} speed={0} sway={0.38} onPick={onGem} selected={picked} />
        </Float>
      </group>
      <Cloud position={[-2.0, 2.65, -1.6]} scale={0.72} />
      <Cloud position={[2.85, 0.75, -1.2]} scale={0.58} />
      <Cloud position={[-2.75, 0.35, -0.6]} scale={0.55} drift={0.15} />
    </>
  )
}

// Төменгі 4 карточканың 3D иконкалары
const ICONS = {
  scan: { cam: [0, 0, 2.75], el: <Float amp={0.04} rot={0.18}><Clipboard variant="ekg" scale={0.92} rotation={[0, 0.25, -0.06]} position={[-0.1, 0.02, 0]} /></Float> },
  chat: { cam: [0, 0, 4.3], el: <Float amp={0.04} rot={0.1}><group rotation={[0.05, 0.38, 0]}><Robot headOnly face="happy" look={false} headwear={<RobotHeadset />} scale={0.92} /></group><Marks position={[0.72, 0.62, 0]} scale={0.95} /></Float> },
  pet: { cam: [0, 0.75, 3.6], target: [0, 0.68, 0], el: <Kitten rotation-y={0.25} scale={1.08} shadow={false} color="#BBE5FF" belly="#E6F5FF" ear="#89D2FF" /> },
  games: { cam: [0, 0.1, 4.1], el: <Float amp={0.04} rot={0.15}><Gamepad scale={1.05} rotation={[0.12, 0.2, 0]} /><Marks position={[0.42, 0.62, 0]} scale={0.95} /></Float> },
}
const CARDS = [
  { id: 'scan', t: ['Эмоция', 'сканері'], to: 'scan' },
  { id: 'chat', t: ['ЖИ', 'көмекшілер'], to: 'chat' },
  { id: 'pet', t: ['Питомецім'], to: 'pet' },
  { id: 'games', t: ['EQ', 'ойындар'], to: 'games' },
]

// Splash-тағы ұшатын код белгілері: [мәтін, сол жақтан %, кідіріс]
const SPLASH_CODE = [['{ }', '12%', '0s'], ['</>', '78%', '.15s'], ['01', '30%', '.35s'], ['if', '86%', '.5s'], ['AI', '6%', '.6s'], ['def', '60%', '.25s'], ['10', '44%', '.7s'], ['=>', '22%', '.9s']]

const FEATURES = [
  [ScanFace, 'Эмоция сканері', 'Мәтін, дауыс және бет арқылы сезімді танып, кеңес береді.'],
  [Bot, '3 ЖИ көмекші', 'Білгір, Сезім, Сергек — қазақша, дауыспен.'],
  [Gamepad2, '17 EQ ойын', 'Құпия бөлме, эмпатия квесті, детектив, эмоция бағы…'],
  [HeartHandshake, 'Питомецім', 'Бірге өсетін 3D робот-досың: тамақтандыр, ойна, киіндір.'],
  [Users, 'Бірге', 'Досыңмен код/QR арқылы жалғасып, көңіл күй құмырасын толтыр.'],
  [BookHeart, 'Күнделік', 'Күнтізбе, жылу картасы және апталық талдау.'],
  [Wind, 'Тыныштық аймағы', 'Тыныс алу шары, 5-4-3-2-1 жаттығуы, табиғат дыбыстары.'],
  [GraduationCap, 'Ақылды оқу', 'Көңіл күйге бейімделетін информатика сабақтары.'],
]
const SAFETY = [
  [ShieldCheck, 'Қауіпсіз AI', 'Әр хабарлама қауіпсіздік сүзгісінен өтеді. Боттар диагноз қоймайды.'],
  [Bell, 'Ата-ана мен мұғалімге хабар', 'Қауіпті сөз байқалса, ересектерге жедел ескерту жіберіледі.'],
  [Phone, 'Сенім телефондары', '150 — балаларға көмек, 111 — отбасы, 112 — шұғыл қызмет.'],
  [Lock, 'Құпиялылық', 'Камера мен микрофон тек сенің рұқсатыңмен. Деректер құрылғыңда сақталады.'],
]

export default function Landing({ onStart, preview = false }) {
  const [face, setFace] = useState('pill')
  const [picked, setPicked] = useState(null)
  const [talking, setTalking] = useState(false)
  const [jump, setJump] = useState(0)
  const [info, setInfo] = useState(null)       // 'features' | 'safety'
  const greeted = useRef(false)
  const [narrow, setNarrow] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 767px)').matches)
  const native = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.()
  // 2-кезең: бірыңғай IntroFilm (6 с) ойнайтындықтан, қайталанатын екінші мобильді splash өшірілді
  const splash = false
  useEffect(() => { const m = matchMedia('(max-width: 767px)'); const f = () => setNarrow(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const prof = useMemo(entryProfile, [])
  useEffect(() => { if (narrow) bindTilt() }, [narrow])
  const base = 0.05
  const mword = (i) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: base + i * 0.04, duration: 0.35, ease: [0.16, 1, 0.3, 1] } })

  useEffect(() => onSpeaking(setTalking), [])
  // Алғашқы бос орынды басқанда қазақша амандасу (батырма не сілтеме басқанда үстіне түспейді!)
  useEffect(() => {
    const greet = (e) => {
      if (greeted.current) return
      if (e?.target?.closest?.('button, a, input, select')) return
      greeted.current = true
      setJump(j => j + 1)
      speak(`Сәлем! ${BRAND.name} әлеміне қош келдің! ${BRAND.slogan}.`, { voice: 'Sulafat' })
    }
    addEventListener('pointerdown', greet)
    return () => { removeEventListener('pointerdown', greet); stopSpeaking() }
  }, [])

  const pickGem = (k) => {
    uiSound('pop'); haptic(10)
    setPicked(k); setFace(FACE_OF[k] || 'happy'); setJump(j => j + 1)
    greeted.current = true
    speak(`${EMOTIONS[k].kk}. ${EMO_TEXT[k] || ''}`)
    clearTimeout(pickGem.t); pickGem.t = setTimeout(() => { setFace('pill'); setPicked(null) }, 5200)
  }
  const poke = () => { greeted.current = true; uiSound('pop'); speak('Сәлем! Мен Orbit-пын. Бірге сезімдерімізді танимыз ба?') }
  const start = () => { uiSound('pop'); haptic(12); if (preview) location.hash = '/home'; else onStart?.('register') }
  const login = () => { uiSound('tap'); if (preview) location.hash = '/home'; else onStart?.('signin') }
  const openDemo = (to = null) => { uiSound('open'); if (preview) location.hash = '/demo'; else onStart?.('demo', to) }

  // Сөздер бірінен соң бірі шығады
  const word = (i) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.08 + i * 0.05, duration: 0.45, ease: [0.16, 1, 0.3, 1] } })

  // ===== Телефон / Android қосымшасы: қарсы алу экраны (макет: мобильді welcome) =====
  if (narrow) return (
    <div className="mw">
      <style>{MW_CSS}</style>
      <div aria-hidden className="mw-bg"><i className="b1" /><i className="b2" /><i className="b3" /></div>
      <AnimatePresence>{splash && (
        <motion.div className="mw-splash" key="splash" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.55 } }}>
          <i aria-hidden className="mw-code">{SPLASH_CODE.map((g, i) => <span key={i} style={{ '--x': g[1], '--d': g[2] }}>{g[0]}</span>)}</i>
          <motion.div layoutId="ayala-mark" transition={{ type: 'spring', damping: 20, stiffness: 120 }}>
            <motion.div initial={{ scale: 0.4, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', damping: 11, stiffness: 140 }}><LogoMark size={128} /></motion.div>
          </motion.div>
          <motion.i className="mw-ring" initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 2.6, opacity: 0 }} transition={{ duration: 1.3, ease: 'easeOut', delay: 0.25 }} />
          <motion.b initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.5 }}>Ayala AI</motion.b>
          <motion.small initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75, duration: 0.5 }}>Информатика · Эмоционалды ЖИ</motion.small>
        </motion.div>
      )}</AnimatePresence>
      <header className="mw-head">
        {splash ? <i className="mw-mark-slot" /> : <motion.div layoutId="ayala-mark" className="mw-mark" transition={{ type: 'spring', damping: 20, stiffness: 120 }}><LogoMark size={56} /></motion.div>}
        <motion.span initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: splash ? 1.9 : 0.15, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>Ayala AI</motion.span>
      </header>
      {!splash && <Slot className="mw-stage" camera={{ position: [0.1, 1.75, 9.6], fov: 34 }} target={[0.15, 1.15, 0]} label="Orbit роботы ұшатын аралда сәлем береді">
        <HeroScene face={face} talking={talking} onGem={pickGem} picked={picked} jumpKey={jump} onPoke={poke} entry={{ delay: 0.05, reduce: prof.reduce, snow: prof.snow }} />
      </Slot>}
      {splash && <div className="mw-stage" />}
      <h1 className="mw-h1">
        <span>{['Сезімге', 'қамқор', '–'].map((w, i) => <motion.span key={i} {...mword(i)} className="inline-block mr-[0.22em]">{w}</motion.span>)}</span>
        <span className="mw-grad">{['білімге', 'серік'].map((w, i) => <motion.span key={i} {...mword(i + 3)} className="inline-block mr-[0.22em]">{w}</motion.span>)}</span>
      </h1>
      <motion.p className="mw-sub" {...mword(5.5)}>Эмоцияңды түсін. Өзіңмен бірге өс.</motion.p>
      <motion.ul className="mw-chips" aria-label="Ayala AI туралы" {...mword(6.3)}>
        <li><b>1–11</b> сынып</li><li><code>{'</>'}</code> Python</li><li><i>♥</i> Эмоция + ЖИ</li>
      </motion.ul>
      <motion.button className="mw-start" onClick={start} {...mword(7)} whileTap={{ scale: 0.97 }}><span>Бастау</span><i /></motion.button>
      <motion.div className="mw-links" {...mword(8)}>
        <button onClick={login}>Кіру</button><i /><button onClick={() => openDemo()}>Демо режим</button>
      </motion.div>
      {!native && (
        <a href="/ayala-ai.apk" download="Ayala-AI.apk" className="mw-apk">
          <Download size={19} strokeWidth={2.4} />
          <span>Android APK жүктеу · v1.2.1</span>
        </a>
      )}
    </div>
  )

  return (
    <div className="wl relative min-h-[100svh] overflow-x-clip">
      <style>{CSS}</style>
      {/* Фон: аспан градиенті, бұлт дақтары, ақ жарық сызықтары */}
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden" style={{ background: 'linear-gradient(115deg, #F1FAFF 0%, #ECFAFF 32%, #DDEDFF 62%, #D6E9FF 100%)' }}>
        <div className="absolute rounded-full" style={{ left: '-8%', top: '-12%', width: '46%', height: '52%', background: 'radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0))' }} />
        <div className="absolute rounded-full" style={{ left: '20%', top: '55%', width: '40%', height: '45%', background: 'radial-gradient(closest-side, rgba(240, 249, 255,.9), rgba(240, 249, 255,0))' }} />
        <div className="absolute rounded-full" style={{ right: '-6%', top: '8%', width: '42%', height: '48%', background: 'radial-gradient(closest-side, rgba(255,255,255,.7), rgba(255,255,255,0))' }} />
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1586 992" preserveAspectRatio="none">
          <path d="M-20 760 C 300 640, 620 700, 900 560 S 1400 380, 1620 300" stroke="white" strokeOpacity=".75" strokeWidth="2" fill="none" />
          <path d="M-20 820 C 360 700, 700 760, 1000 640 S 1450 520, 1620 470" stroke="white" strokeOpacity=".45" strokeWidth="1.5" fill="none" />
        </svg>
      </div>

      {/* ===== Жоғарғы мәзір ===== */}
      <motion.header initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="wl-head">
        <a href="#/" className="wl-brand" aria-label={BRAND.name}>
          <span className="wl-logo"><LogoMark size={80} /></span>
          <span className="wl-name">Ayala AI</span>
        </a>
        <nav className="wl-nav" aria-label="Негізгі">
          <button onClick={() => { uiSound('open'); setInfo('features') }}>Мүмкіндіктер</button>
          <button onClick={() => { uiSound('open'); setInfo('safety') }}>Қауіпсіздік</button>
          {!native && (
            <a href="/ayala-ai.apk" download="Ayala-AI.apk" className="wl-apk-top" aria-label="Android APK жүктеу">
              <Download size={18} strokeWidth={2.4} />
              <span>APK жүктеу</span>
            </a>
          )}
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} className="wl-login" onClick={login}>Кіру</motion.button>
        </nav>
      </motion.header>

      {/* ===== HERO ===== */}
      <section className="wl-hero">
        <div className="wl-copy">
          <h1 className="wl-h1">
            <span className="wl-line">{['Сезімге', 'қамқор', '–'].map((w, i) => <motion.span key={i} {...word(i)} className="inline-block mr-[0.24em]">{w}</motion.span>)}</span>
            <span className="wl-line wl-grad">{['білімге', 'серік'].map((w, i) => <motion.span key={i} {...word(i + 3)} className="inline-block mr-[0.24em]">{w}</motion.span>)}</span>
          </h1>
          <motion.p className="wl-sub" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75, duration: 0.6 }}>Эмоцияңды түсін. Өзіңмен бірге өс.</motion.p>
          <motion.div className="wl-btns" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.6 }}>
            <motion.button whileHover={{ y: -3, boxShadow: '0 22px 40px -14px rgba(63, 168, 227,.75)' }} whileTap={{ scale: 0.97 }} className="wl-primary" onClick={start}>Бастау</motion.button>
            <motion.button whileHover={{ y: -3, backgroundColor: '#FFFFFF' }} whileTap={{ scale: 0.97 }} className="wl-ghost" onClick={() => openDemo()}>Демо режим</motion.button>
          </motion.div>
          {!native && (
            <motion.div className="wl-apk-row" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.0, duration: 0.55 }}>
              <a href="/ayala-ai.apk" download="Ayala-AI.apk" className="wl-apk-hero">
                <Download size={20} strokeWidth={2.4} />
                <span>Android APK жүктеу</span>
                <small>v1.2.1 · тегін</small>
              </a>
            </motion.div>
          )}
        </div>

        <Slot className="wl-stage" camera={{ position: [0.1, 1.7, 8.3], fov: 30 }} target={[0.1, 1.08, 0]} label="Orbit роботы ұшатын аралда сәлем береді">
          <HeroScene face={face} talking={talking} onGem={pickGem} picked={picked} jumpKey={jump} onPoke={poke} />
        </Slot>
      </section>

      {/* ===== 4 карточка ===== */}
      <section className="wl-cards" aria-label="Негізгі бөлімдер">
        {CARDS.map((c, i) => (
          <motion.button key={c.id} className="wl-card group" onClick={() => openDemo(c.to)}
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.0 + i * 0.08, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -6 }} whileTap={{ scale: 0.98 }}>
            <Slot className="wl-icon" camera={{ position: ICONS[c.id].cam, fov: 28 }} target={ICONS[c.id].target || [0, 0, 0]} label={c.t.join(' ')}>{ICONS[c.id].el}</Slot>
            <span className="wl-card-t">{c.t.map((l, j) => <span key={j} className="block">{l}</span>)}</span>
            <ChevronRight className="wl-chev transition-transform group-hover:translate-x-1" strokeWidth={2.4} />
          </motion.button>
        ))}
      </section>

      {!native && (
        <div className="max-w-[960px] mx-auto px-4 sm:px-8 mt-6 pb-10">
          <AndroidDownloadCard apkAvailable version="1.2.1" />
        </div>
      )}

      {/* ===== Мүмкіндіктер / Қауіпсіздік ===== */}
      <Modal open={!!info} onClose={() => setInfo(null)} wide title={info === 'safety' ? 'Қауіпсіздік' : 'Мүмкіндіктер'}>
        <div className="grid sm:grid-cols-2 gap-3">
          {(info === 'safety' ? SAFETY : FEATURES).map(([Icon, t, d], i) => (
            <motion.div key={t} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex gap-3.5 rounded-[22px] bg-white/85 border border-[var(--line)] p-4">
              <span className="w-11 h-11 shrink-0 rounded-[14px] grid place-items-center text-white" style={{ background: 'linear-gradient(180deg,#6CC9FF,#3FA8E3)' }}><Icon size={21} /></span>
              <span><span className="block font-extrabold text-[16px] text-[var(--ink)]">{t}</span><span className="block text-[14px] text-[var(--muted)] mt-0.5">{d}</span></span>
            </motion.div>
          ))}
        </div>
        {!native && <div className="mt-4"><AndroidDownloadCard compact apkAvailable version="1.2.1" /></div>}
        <div className="mt-5 flex flex-wrap gap-3">
          <button className="wl-primary !h-12 !text-[17px] !px-7" onClick={() => { setInfo(null); start() }}>Бастау</button>
          <button className="wl-ghost !h-12 !text-[17px] !px-7" onClick={() => { setInfo(null); openDemo() }}>Демо режим</button>
        </div>
      </Modal>
    </div>
  )
}

// Макет өлшемдері: 1586 px енге «u» бірлігі (кіші экранда пропорционал кішірейеді)
const CSS = `
.wl { --u: min(1px, calc(100vw / 1586)); font-family: var(--ff-text); }
.wl-head { position: relative; z-index: 40; display: flex; align-items: center; justify-content: space-between; padding: calc(18 * var(--u)) calc(50 * var(--u)) 0 calc(65 * var(--u)); max-width: 1586px; margin: 0 auto; }
.wl-brand { display: flex; align-items: center; gap: calc(28 * var(--u)); }
.wl-logo { display: block; width: calc(80 * var(--u)); height: calc(80 * var(--u)); }
.wl-logo svg, .wl-logo img { width: 100% !important; height: 100% !important; }
.wl-name { font-family: var(--ff-display); font-weight: 800; font-size: calc(40 * var(--u)); letter-spacing: -0.02em; color: #12242E; }
.wl-nav { display: flex; align-items: center; gap: calc(44 * var(--u)); }
.wl-nav > button:not(.wl-login) { font-size: calc(24 * var(--u)); font-weight: 500; color: #1B2F3A; transition: color .2s; }
.wl-nav > button:not(.wl-login):hover { color: #3FA8E3; }
.wl-apk-top { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(54 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: calc(18 * var(--u)); background: #FFFFFF; border: 2px solid #7AC9F8; color: #0F5BB0; font-weight: 800; font-size: calc(21 * var(--u)); text-decoration: none; box-shadow: 0 calc(10 * var(--u)) calc(22 * var(--u)) calc(-14 * var(--u)) rgba(22, 115, 214, .45); transition: transform .18s, background .18s, box-shadow .18s; white-space: nowrap; }
.wl-apk-top:hover { transform: translateY(-2px); background: #EDF7FF; box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) rgba(22, 115, 214, .55); }
.wl-login { height: calc(54 * var(--u)); padding: 0 calc(52 * var(--u)); border-radius: calc(18 * var(--u)); color: #fff; font-weight: 700; font-size: calc(25 * var(--u)); background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(63, 168, 227,.7), inset 0 1px 0 rgba(255,255,255,.35); margin-left: calc(6 * var(--u)); }
.wl-apk-row { margin-top: calc(18 * var(--u)); display: flex; }
.wl-apk-hero { display: inline-flex; align-items: center; gap: calc(12 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(255,255,255,.88); border: 2px solid #88D2FF; color: #0F5BB0; font-weight: 800; font-size: calc(21 * var(--u)); text-decoration: none; box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-14 * var(--u)) rgba(22,115,214,.42); transition: transform .18s, background .18s; }
.wl-apk-hero:hover { transform: translateY(-2px); background: #FFFFFF; }
.wl-apk-hero small { padding: calc(4 * var(--u)) calc(10 * var(--u)); border-radius: 999px; background: #E3F3FF; color: #1673D6; font-size: calc(15 * var(--u)); font-weight: 800; }
.wl-hero { position: relative; max-width: 1586px; margin: 0 auto; height: calc(660 * var(--u)); }
.wl-copy { position: absolute; left: calc(72 * var(--u)); top: calc(140 * var(--u)); z-index: 31; }
.wl-h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(89 * var(--u)); line-height: 1.06; letter-spacing: -0.035em; color: #12242E; margin: 0; }
.wl-line { display: block; white-space: nowrap; }
.wl-grad { background: linear-gradient(90deg, #3CA7F0 0%, #55BBF2 45%, #2F9BF2 100%); -webkit-background-clip: text; background-clip: text; color: transparent; padding-bottom: .08em; }
.wl-grad > span { background: inherit; -webkit-background-clip: text; background-clip: text; }
.wl-sub { font-size: calc(30 * var(--u)); color: #283C46; margin-top: calc(34 * var(--u)); font-weight: 450; }
.wl-btns { display: flex; gap: calc(25 * var(--u)); margin-top: calc(56 * var(--u)); }
.wl-primary { height: calc(73 * var(--u)); min-width: calc(259 * var(--u)); padding: 0 calc(40 * var(--u)); border-radius: calc(24 * var(--u)); color: #fff; font-weight: 800; font-size: calc(28 * var(--u)); background: linear-gradient(180deg, #5CC3FF 0%, #36A5E6 100%); box-shadow: 0 calc(18 * var(--u)) calc(34 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.7), inset 0 1px 0 rgba(255,255,255,.35); }
.wl-ghost { height: calc(70 * var(--u)); min-width: calc(270 * var(--u)); padding: 0 calc(40 * var(--u)); border-radius: calc(24 * var(--u)); color: #3FA8E3; font-weight: 800; font-size: calc(28 * var(--u)); background: rgba(255,255,255,.55); border: 2px solid #92D7FF; backdrop-filter: blur(8px); }
.wl-stage { position: absolute; left: calc(640 * var(--u)); right: 0; top: calc(-20 * var(--u)); height: calc(690 * var(--u)); }
.wl-cards { position: relative; z-index: 20; max-width: 1586px; margin: 0 auto; display: grid; grid-template-columns: 1.04fr 1fr 1fr 1.06fr; gap: calc(17 * var(--u)); padding: 0 calc(43 * var(--u)) calc(40 * var(--u)); }
.wl-card { display: flex; align-items: center; height: calc(164 * var(--u)); border-radius: calc(28 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.78), rgba(255,255,255,.55)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(40 * var(--u)) calc(-22 * var(--u)) rgba(60, 137, 180,.35); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); text-align: left; padding: 0 calc(26 * var(--u)) 0 calc(14 * var(--u)); }
.wl-icon { width: calc(150 * var(--u)); height: calc(150 * var(--u)); flex-shrink: 0; }
.wl-card-t { font-family: var(--ff-display); font-weight: 800; font-size: calc(26 * var(--u)); line-height: 1.12; color: #12242E; margin-left: calc(12 * var(--u)); letter-spacing: -0.01em; }
.wl-chev { margin-left: auto; color: #4BB4F0; width: calc(26 * var(--u)); height: calc(26 * var(--u)); }

@media (max-width: 1023px) {
  .wl { --u: 1px; }
  .wl-head { padding: 14px 16px 0; }
  .wl-logo { width: 44px; height: 44px; }
  .wl-brand { gap: 10px; }
  .wl-name { font-size: 22px; }
  .wl-nav { gap: 8px; }
  .wl-nav > button:not(.wl-login) { display: none; }
  .wl-apk-top { height: 42px; padding: 0 14px; border-radius: 14px; font-size: 14px; gap: 6px; }
  .wl-apk-row { justify-content: center; margin-top: 14px; }
  .wl-apk-hero { height: 48px; padding: 0 18px; border-radius: 16px; font-size: 15.5px; gap: 8px; }
  .wl-apk-hero small { font-size: 12px; padding: 2px 8px; }
  .wl-login { height: 42px; padding: 0 22px; border-radius: 14px; font-size: 16px; }
  .wl-hero { height: auto; display: flex; flex-direction: column; }
  .wl-copy { position: relative; left: 0; top: 0; order: 2; text-align: center; padding: 0 16px; margin-top: -10px; }
  .wl-h1 { font-size: clamp(34px, 9.6vw, 64px); }
  .wl-line { white-space: normal; }
  .wl-sub { font-size: 17px; margin-top: 14px; }
  .wl-btns { justify-content: center; margin-top: 22px; gap: 10px; }
  .wl-primary, .wl-ghost { height: 54px; min-width: 0; flex: 1; max-width: 220px; padding: 0 16px; border-radius: 18px; font-size: 18px; }
  .wl-stage { position: relative; left: 0; top: 0; order: 1; width: 100%; height: min(78vw, 460px); }
  .wl-cards { grid-template-columns: 1fr 1fr; gap: 10px; padding: 26px 16px 28px; }
  .wl-card { height: 92px; border-radius: 22px; padding: 0 12px 0 4px; }
  .wl-icon { width: 84px; height: 84px; }
  .wl-card-t { font-size: 15px; margin-left: 2px; }
  .wl-chev { width: 18px; height: 18px; }
}
@media (max-width: 380px) {
  .wl-card { height: 84px; } .wl-icon { width: 70px; height: 70px; } .wl-card-t { font-size: 14px; }
}
`

const MW_CSS = `
.mw { position: relative; min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; align-items: center; padding: calc(env(safe-area-inset-top) + 22px) 22px calc(env(safe-area-inset-bottom) + 24px); overflow: hidden; font-family: var(--ff-text); }
.mw-bg { position: fixed; inset: 0; z-index: -1; background: linear-gradient(180deg, #EBF7FF 0%, #E2ECFF 38%, #DCEBFF 55%, #E8F6FF 100%); }
.mw-bg i { position: absolute; border-radius: 50%; filter: blur(30px); animation: mwBlob 9s ease-in-out infinite alternate; }
.mw-bg .b1 { left: -20%; top: 6%; width: 70%; height: 30%; background: rgba(255,255,255,.9); }
.mw-bg .b2 { right: -25%; top: 30%; width: 75%; height: 32%; background: rgba(196,226,255,.85); animation-delay: -3s; }
.mw-bg .b3 { left: 10%; bottom: -8%; width: 80%; height: 30%; background: rgba(222, 242, 255,.9); animation-delay: -6s; }
@keyframes mwBlob { to { transform: translate(18px, -22px) scale(1.08); } }
.mw-splash { position: fixed; inset: 0; z-index: 80; display: grid; place-content: center; justify-items: center; gap: 18px; background: linear-gradient(160deg, #3A99F2 0%, #4BBAFF 42%, #54CEFF 70%, #38E3F2 100%); }
.mw-splash b { font-family: var(--ff-display); font-size: 32px; font-weight: 800; color: #fff; letter-spacing: .01em; text-shadow: 0 6px 20px rgba(25, 74, 105,.35); }
.mw-ring { position: absolute; left: 50%; top: 50%; width: 140px; height: 140px; margin: -96px 0 0 -70px; border-radius: 50%; border: 3px solid rgba(255,255,255,.85); }
.mw-head { display: flex; align-items: center; gap: 12px; min-height: 56px; } .mw-mark, .mw-mark-slot { width: 56px; height: 56px; display: block; } .mw-mark svg { width: 100%; height: 100%; }
.mw-splash small { font-size: 14px; font-weight: 600; letter-spacing: .06em; color: rgba(255,255,255,.9); margin-top: -8px; }
.mw-code { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.mw-code span { position: absolute; left: var(--x); bottom: -40px; font: 700 22px 'JetBrains Mono', Consolas, monospace; color: rgba(255,255,255,.75); text-shadow: 0 0 12px rgba(255,255,255,.8); animation: mwCode 1.9s cubic-bezier(.2,.7,.3,1) var(--d) both; }
@keyframes mwCode { 0% { transform: translateY(0) scale(.7); opacity: 0 } 25% { opacity: 1 } 100% { transform: translateY(-62vh) scale(1.1); opacity: 0 } }
.mw-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 14px 0 0; padding: 0; list-style: none; }
.mw-chips li { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 11px; border-radius: 999px; font-size: 12.5px; white-space: nowrap; font-weight: 600; color: #1E5F86; background: rgba(255,255,255,.72); border: 1px solid #CDEBFF; box-shadow: 0 6px 14px -10px rgba(47,155,234,.6); }
.mw-chips b { color: #2F9BEA; } .mw-chips code { font: 700 12px 'JetBrains Mono', Consolas, monospace; color: #2F9BEA; } .mw-chips i { font-style: normal; color: #3FA8E3; }
@media (prefers-reduced-motion: reduce) { .mw-code { display: none } } .mw-head span { font-family: var(--ff-display); font-size: 30px; font-weight: 800; color: #12242E; letter-spacing: -.01em; }
.mw-stage { flex: none; width: calc(100% + 44px); margin: 4px -22px 0; height: min(50svh, 420px); }
.mw-h1 { margin: 6px 0 0; text-align: center; font-family: var(--ff-display); font-weight: 800; font-size: clamp(31px, 9.2vw, 40px); line-height: 1.12; letter-spacing: -.02em; color: #12242E; }
.mw-h1 > span { display: block; }
.mw-grad { background: linear-gradient(90deg, #3DA6F5, #5AC4F2 55%, #3BA4F2); -webkit-background-clip: text; background-clip: text; color: transparent; padding-bottom: 4px; }
.mw-grad > span { background: inherit; -webkit-background-clip: text; background-clip: text; color: transparent; padding-bottom: 4px; }
.mw-sub { margin: 14px 0 0; text-align: center; font-size: 16px; color: #273B46; }
.mw-start { position: relative; overflow: hidden; width: 100%; max-width: 420px; height: 62px; margin-top: auto; border-radius: 26px; color: #fff; font-size: 22px; font-weight: 600; background: linear-gradient(180deg, #5BBFFF, #32A1E6); box-shadow: 0 18px 34px -14px #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); }
.mw-start span { position: relative; z-index: 1; } .mw-sub + .mw-start { margin-top: max(26px, auto); }
.mw-start i { position: absolute; top: 0; left: -40%; width: 30%; height: 100%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent); transform: skewX(-20deg); animation: mwSheen 3.2s ease-in-out 2.6s infinite; }
@keyframes mwSheen { 0% { left: -40% } 45%, 100% { left: 130% } }
.mw-links { display: flex; align-items: center; gap: 28px; margin-top: 18px; } .mw-links button { font-size: 18px; font-weight: 600; color: #3FA8E3; padding: 6px 4px; } .mw-links i { width: 1.5px; height: 26px; background: #BEDDF0; }
.mw-apk { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; max-width: 420px; min-height: 50px; margin-top: 14px; padding: 0 18px; border-radius: 20px; background: #FFFFFF; border: 2px solid #7AC9F8; color: #0F5BB0; font-size: 16px; font-weight: 800; text-decoration: none; box-shadow: 0 12px 24px -16px rgba(22, 115, 214, .45); }
@media (max-height: 700px) { .mw-stage { height: 42svh; } .mw-h1 { font-size: 29px; } .mw-chips { display: none; } }
`
