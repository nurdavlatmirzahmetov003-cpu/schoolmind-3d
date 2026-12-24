// 2-кезең · 6.0 секундтық Ayala AI кинематографиялық ашылу фильмі
// 4 біртұтас бөлім:
//   0.0–1.1 с: Көгілдір-ақ бастапқы фон + Ayala AI белгісі + жарық сақинасы
//   1.1–2.7 с: Жарық мұнар арқылы Ayala роботына жақындау, күлімсіреу + 3 эмоция шары
//   2.7–4.4 с: 3 бағытты үйлестіру (Білгір · Сезім · Сергек)
//   4.4–6.0 с: Түстердің Ayala белгісіне тоғысуы + беттің күндізгі фонына жұмсақ өту
// Қайта кіру: 0.85 с ықшам логотип. Reduced motion / WebGL жоқ / баяу желі → жеңіл статикалық нұсқа.
// «Өткізу» 1-кадрдан бастап қолжетімді; Escape және Android Back батырмасы тұйықталмайды.
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, SkipForward } from 'lucide-react'
import { SEEN, SESSION, store, prefersReducedMotion, isSlowOrLite } from './introMode'
import { stopSpeaking } from '../lib/voice'
import { uiSound } from '../lib/fx'

const OpeningFilmCanvas = lazy(() => import('../three/OpeningFilmCanvas'))

function canUseWebGL() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.lite === '1') return false
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}
function isLowEndDevice() {
  if (typeof navigator === 'undefined') return false
  return (navigator.deviceMemory || 4) <= 2 || (navigator.hardwareConcurrency || 4) <= 4
}

export { introMode } from './introMode'

const FULL_MS = 6000
const SHORT_MS = 850
const STATIC_MS = 2200

const BEATS = [
  { id: 'brand', at: 0, caption: 'Ayala AI', sub: 'Сезімге қамқор, білімге серік' },
  { id: 'feel', at: 1100, caption: 'Сезіміңе қамқор болатын ақылды серік', sub: '' },
  { id: 'paths', at: 2700, caption: 'Білім мен көңіл күйді бірге қолдаймыз', sub: 'Білгір · Сезім · Сергек' },
  { id: 'begin', at: 4400, caption: 'Бірге бастайық!', sub: '' },
]

// Ұстамды музыкалық акцент (пайдаланушы дыбыс баптауын құрметтейді; дыбыссыз да толық түсінікті)
function playAccent(audioCtxRef, freq, gainVal = 0.045, dur = 0.55) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(gainVal, ctx.currentTime + 0.06)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + dur + 0.02)
  } catch {
    /* браузер авто-дыбысқа шектеу қойса, үнсіз жалғасады */
  }
}

class GlErrorBoundary extends Component {
  constructor(p) { super(p); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail?.() }
  render() { return this.state.failed ? null : this.props.children }
}

function readInitialSoundPref() {
  try {
    const raw = localStorage.getItem('sezim_ai_v1')
    if (!raw) return false
    const parsed = JSON.parse(raw)
    return parsed?.settings?.sound === true
  } catch {
    return false
  }
}

export default function IntroFilm({ mode = 'full', onDone }) {
  const lowDev = useRef(isLowEndDevice()).current
  const reduced = prefersReducedMotion()
  const [glFailed, setGlFailed] = useState(() => !canUseWebGL() || reduced || isSlowOrLite())
  const use3D = mode === 'full' && !glFailed

  const [beat, setBeat] = useState(0)
  const [washing, setWashing] = useState(false)
  const [soundOn, setSoundOn] = useState(readInitialSoundPref)
  const soundRef = useRef(soundOn)
  soundRef.current = soundOn

  const startedAt = useRef(performance.now()).current
  const timers = useRef([])
  const audioCtx = useRef(null)
  const doneRef = useRef(false)

  const cleanup = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    stopSpeaking()
    if (audioCtx.current) {
      try { audioCtx.current.close() } catch { /* */ }
      audioCtx.current = null
    }
  }, [])

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    cleanup()
    store(SEEN, '1')
    store(SESSION, '1', sessionStorage)
    onDone?.()
  }, [cleanup, onDone])

  const skip = useCallback(() => {
    if (soundRef.current) uiSound('tap')
    finish()
  }, [finish])

  // Уақыт кестесі: full = 6.0 с, short = 0.85 с, static = 2.2 с
  useEffect(() => {
    const at = (ms, fn) => timers.current.push(setTimeout(fn, ms))

    if (mode === 'short') {
      at(SHORT_MS - 180, () => setWashing(true))
      at(SHORT_MS, finish)
      return cleanup
    }

    if (mode === 'static' || !use3D) {
      at(950, () => setBeat(3))
      at(STATIC_MS - 260, () => setWashing(true))
      at(STATIC_MS, finish)
      return cleanup
    }

    // 6.0 секундтық 4 бөлімді хореография
    if (soundRef.current) playAccent(audioCtx, 523.25, 0.035, 0.5)
    at(1100, () => {
      setBeat(1)
      if (soundRef.current) playAccent(audioCtx, 659.25, 0.04, 0.55)
    })
    at(2700, () => {
      setBeat(2)
      if (soundRef.current) playAccent(audioCtx, 783.99, 0.04, 0.55)
    })
    at(4400, () => {
      setBeat(3)
      if (soundRef.current) playAccent(audioCtx, 1046.5, 0.045, 0.7)
    })
    at(5550, () => setWashing(true))
    at(FULL_MS, finish)

    return cleanup
  }, [mode, use3D, finish, cleanup])

  // Пернетақта (Escape) және Android Back батырмасы тұйықталмасын
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') skip() }
    addEventListener('keydown', onKey)

    let capHandle = null
    const capApp = window.Capacitor?.Plugins?.App
    if (capApp?.addListener) {
      Promise.resolve(capApp.addListener('backButton', () => skip())).then(h => { capHandle = h }).catch(() => {})
    }

    return () => {
      removeEventListener('keydown', onKey)
      try { capHandle?.remove?.() } catch { /* */ }
    }
  }, [skip])

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    soundRef.current = next
    if (next) playAccent(audioCtx, 659.25, 0.04, 0.35)
    try {
      const raw = localStorage.getItem('sezim_ai_v1')
      if (raw) {
        const parsed = JSON.parse(raw)
        parsed.settings = { ...(parsed.settings || {}), sound: next }
        localStorage.setItem('sezim_ai_v1', JSON.stringify(parsed))
      }
    } catch { /* */ }
  }

  const cur = BEATS[beat] || BEATS[0]
  const showLogoCenter = mode === 'short' || !use3D || beat === 0 || beat === 3

  return (
    <div className={`if ${washing ? 'is-wash' : ''}`} role="dialog" aria-modal="true" aria-label="Ayala AI ашылу фильмі">
      <style>{CSS}</style>

      {/* 1. Негізгі фон: native splash (#2F9BEA) → жұмсақ бұлт-көгілдір → қолданба фоны (#EEF7FF) */}
      <div className={`if-bg beat-${beat} mode-${mode}`} aria-hidden="true" />

      {/* 2. 3D сахна (тек full + WebGL бар болса; 0.0–1.1 с жасырын дайындалып, 1.1 с-та ашылады) */}
      {use3D && (
        <div className={`if-3d ${beat >= 1 ? 'on' : ''}`} aria-hidden="true">
          <GlErrorBoundary onFail={() => setGlFailed(true)}>
            <Suspense fallback={null}>
              <OpeningFilmCanvas startedAt={startedAt} low={lowDev} onContextLost={() => setGlFailed(true)} />
            </Suspense>
          </GlErrorBoundary>
        </div>
      )}

      {/* 3. Логотип және кеңейетін жарық сақинасы (0.0–1.1 с, 4.4–6.0 с, short және static балама) */}
      {showLogoCenter && (
        <div key={beat === 3 ? 'end-mark' : 'start-mark'} className={`if-center ${beat === 3 ? 'is-end' : ''}`}>
          {!reduced && <span className="if-ring r1" aria-hidden="true" />}
          {!reduced && <span className="if-ring r2" aria-hidden="true" />}
          <img src="/logo-160.png" alt="Ayala AI" width="128" height="128" className="if-mark" draggable={false} />
          {(beat === 0 || mode === 'short' || !use3D) && <div className="if-brand">Ayala AI</div>}
        </div>
      )}

      {/* 4. Жоғарғы басқару жолағы: прогресс сызығы + дыбыс + «Өткізу» (1-кадрдан бастап белсенді) */}
      <div className="if-top">
        {mode === 'full' && use3D ? (
          <div className="if-prog" aria-hidden="true">
            {BEATS.map((b, i) => <i key={b.id} className={i < beat ? 'done' : i === beat ? 'on' : ''} />)}
          </div>
        ) : <span />}
        <div className="if-ctrl">
          {mode === 'full' && (
            <button type="button" className="if-btn" onClick={toggleSound} aria-label={soundOn ? 'Дыбысты өшіру' : 'Дыбысты қосу'} aria-pressed={soundOn}>
              {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
              <span className="if-btn-lbl">{soundOn ? 'Дыбыс қосулы' : 'Дыбыссыз'}</span>
            </button>
          )}
          <button type="button" className="if-btn if-skip" onClick={skip} aria-label="Ашылу фильмін өткізу">
            <SkipForward size={18} /><span>Өткізу</span>
          </button>
        </div>
      </div>

      {/* 5. Қолжетімді қазақша субтитрлер (төменгі қауіпсіз аймақта, жүйелік жолақтан жоғары; үзіліссіз көрінеді) */}
      {mode !== 'short' && (
        <div className="if-cap-wrap" role="region" aria-live="polite" aria-label="Ашылу фильмінің субтитрлері">
          <div key={cur.id} className={`if-cap ${beat === 0 ? 'on-blue' : ''}`}>
            <p className="if-cap-main">{cur.caption}</p>
            {cur.sub && <small className="if-cap-sub">{cur.sub}</small>}
          </div>
        </div>
      )}

      {/* 6. Қолданба фонына жұмсақ жарық өтуі */}
      <div className={`if-wash ${washing ? 'on' : ''}`} aria-hidden="true" />
    </div>
  )
}

const CSS = `
.if { position: fixed; inset: 0; min-height: 100lvh; z-index: 1000; overflow: hidden; font-family: var(--ff-text); color: #12242E; user-select: none; }
.if-bg { position: absolute; inset: 0; transition: background 0.9s cubic-bezier(.16,1,.3,1);
  background: radial-gradient(110% 95% at 50% 34%, #52BEFF 0%, #2F9BEA 48%, #1D75C8 100%); }
.if-bg.beat-1 { background: radial-gradient(120% 95% at 50% 35%, #F2FAFF 0%, #C9EBFF 52%, #8BD0FA 100%); }
.if-bg.beat-2 { background: radial-gradient(120% 95% at 50% 35%, #F6FBFF 0%, #DFEEFF 52%, #D7F3EC 100%); }
.if-bg.beat-3 { background: radial-gradient(120% 95% at 50% 42%, #FFFFFF 0%, #ECF7FF 62%, #E2F0FF 100%); }
.if-bg.mode-short { background: radial-gradient(110% 95% at 50% 36%, #4CBAFF 0%, #2F9BEA 54%, #1E7FE6 100%); }

.if-3d { position: absolute; inset: 0; opacity: 0; transition: opacity 0.65s ease; pointer-events: none; }
.if-3d.on { opacity: 1; }

.if-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; padding: 24px; }
.if-mark { width: clamp(104px, 20vmin, 152px); height: clamp(104px, 20vmin, 152px); border-radius: 26%; object-fit: contain;
  filter: drop-shadow(0 18px 34px rgba(15, 62, 115, .32)); }
.if-brand { margin-top: 16px; font-family: var(--ff-display); font-weight: 900; font-size: clamp(32px, 6.5vmin, 54px); letter-spacing: -0.025em; color: #FFFFFF; text-shadow: 0 6px 24px rgba(12, 52, 102, .32); }
.if-center.is-end .if-brand { color: #12242E; text-shadow: none; }

.if-ring { position: absolute; width: 148px; height: 148px; border-radius: 50%; border: 3px solid rgba(255,255,255,.78); animation: ifRing 1.5s cubic-bezier(.16,1,.3,1) forwards; }
.if-ring.r2 { border-color: rgba(168,236,255,.7); animation-delay: 0.25s; }
@keyframes ifRing { from { transform: scale(.55); opacity: .9; } to { transform: scale(2.8); opacity: 0; } }

.if-top { position: absolute; top: max(env(safe-area-inset-top) + 12px, 16px); left: 16px; right: 16px; z-index: 20; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.if-prog { display: flex; gap: 6px; padding: 6px 10px; border-radius: 999px; background: rgba(16, 42, 66, .24); backdrop-filter: blur(8px); }
.if-prog i { width: 20px; height: 4px; border-radius: 999px; background: rgba(255,255,255,.42); transition: width .35s ease, background .35s ease; }
.if-prog i.done { background: rgba(255,255,255,.88); }
.if-prog i.on { width: 36px; background: #FFFFFF; }

.if-ctrl { display: flex; align-items: center; gap: 8px; }
.if-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; min-width: 44px; padding: 0 14px; border-radius: 999px;
  background: rgba(255,255,255,.94); color: #12242E; border: 1.5px solid rgba(27, 111, 184, .22); font-weight: 800; font-size: 14px;
  box-shadow: 0 8px 20px -12px rgba(14, 42, 68, .48); transition: transform .15s, background .15s; }
.if-btn:hover { background: #FFFFFF; }
.if-btn:active { transform: scale(.97); }
.if-btn:focus-visible { outline: 3px solid #FFB000; outline-offset: 2px; }
.if-skip { color: #135085; }

.if-cap-wrap { position: absolute; left: 16px; right: 16px; bottom: max(env(safe-area-inset-bottom) + 26px, 32px); z-index: 20; display: flex; justify-content: center; pointer-events: none; }
.if-cap { max-width: min(560px, 100%); padding: 13px 22px; border-radius: 20px; background: rgba(255,255,255,.95); border: 1.5px solid #CEE1F1;
  box-shadow: 0 16px 36px -18px rgba(14, 42, 68, .38); text-align: center; animation: ifCapIn .28s ease-out both; }
@keyframes ifCapIn { from { opacity: .68; transform: translateY(5px); } to { opacity: 1; transform: none; } }
.if-cap.on-blue { background: rgba(14, 42, 74, .42); border-color: rgba(255,255,255,.38); color: #FFFFFF; backdrop-filter: blur(10px); }
.if-cap-main { margin: 0; font-family: var(--ff-display); font-weight: 800; font-size: clamp(16px, 2.5vmin, 22px); line-height: 1.3; }
.if-cap-sub { display: block; margin-top: 3px; font-size: 13px; font-weight: 700; opacity: .82; }

.if-wash { position: absolute; inset: 0; z-index: 30; background: #EEF7FF; opacity: 0; pointer-events: none; transition: opacity 0.42s ease-out; }
.if-wash.on { opacity: 1; }

@media (max-width: 520px) {
  .if-btn-lbl { display: none; }
  .if-prog i { width: 14px; } .if-prog i.on { width: 26px; }
  .if-cap { padding: 11px 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .if-ring, .if-bg, .if-3d, .if-wash { animation: none !important; transition: none !important; }
}
`
