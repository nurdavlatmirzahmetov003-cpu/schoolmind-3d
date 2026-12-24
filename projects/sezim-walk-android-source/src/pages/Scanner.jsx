import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Type, Mic, Camera, Upload, Square, Wand2, Save, MessageCircle,
  RefreshCw, ShieldCheck, Cpu, Sparkles, Volume2, Layers, CheckCircle2,
  Download, Eye, AlertCircle, Play, Pause, MessageSquareMore, ScanFace, Activity, ChevronRight, Lock, FileText, ShieldCheck as Shield, MicOff, Keyboard, Video, Power, TriangleAlert, LockOpen, X, BookOpen, Heart, ChevronLeft, Check as CheckIcon
} from 'lucide-react'
import { useApp, uid } from '../lib/store'
import {
  PageHeader, Tabs, EmotionPicker, SourceBadge, CrisisCard, Spinner,
  Progress, Card, Button, Badge, Slider, Modal
} from '../components/ui'
import { EMOTIONS, EMO_KEYS, RECS, REASONS, localAnalyze, evaluateLexiconBenchmark } from '../lib/emotions'
import {
  loadFaceModels, isFaceModelReady, analyzeFaceElement, drawFaceOverlay,
  isTextOnnxReady, loadTextOnnxModel, analyzeTextOnnx,
  isSpeechOnnxReady, loadSpeechOnnxModel, analyzeSpeechOnnx,
  fuseSignals
} from '../lib/models'
import { api, aiStatus, shrinkImage, fileToDataUrl, API_BASE } from '../lib/api'
import { startRecording, browserRecognizer, speak, onSpeaking } from '../lib/voice'
import { pop, chime, uiSound, haptic } from '../lib/fx'
import { detectRisk } from '../../shared/safety.js'
import { HELPERS } from '../data/catalog'

const EmotionCrystal = lazy(() => import('../three/EmotionCrystal'))
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { HoloPedestal, Microphone, Bust, CameraLock, EmotionGem as Gem3D, Lotus, Heart as Heart3D, QuoteBubble, Gamepad, Float } from '../three/library/Props'
import EmotionGemSvg from '../components/EmotionGem'

const TABS = [
  { id: 'text', label: 'Мәтін', icon: MessageSquareMore, lock: 'Мәтінді өзің басқарасың' },
  { id: 'voice', label: 'Дауыс', icon: Mic, lock: 'Жазбаны өзің басқарасың' },
  { id: 'camera', label: 'Бет', icon: ScanFace, lock: 'Камераны өзің басқарасың' },
]
const FACE_OF = { joy: 'joy', sadness: 'sad', fear: 'wow', anger: 'angry', surprise: 'wow', anxiety: 'sad', calm: 'calm', disappointment: 'sad' }

// Оң жақтағы 3D: голограмма тұғырындағы кристалдың үстінде қолын ұстап тұрған робот
function ScanScene({ busy, emotion }) {
  return (
    <>
      <Robot pose={busy ? 'present' : 'present'} face={busy ? 'calm' : emotion ? FACE_OF[emotion] : 'happy'} position={[0, 0.24, -0.55]} shadow={false} />
      <HoloPedestal position={[0, -0.62, 0.45]} scale={1.42} height={1.02} halo emotion={emotion} speed={busy ? 1.1 : 0.32} />
    </>
  )
}

const MODE_META = {
  text: { label: 'Мәтін', icon: '✍️' },
  voice: { label: 'Дауыс', icon: '🎙️' },
  camera: { label: 'Камера', icon: '📷' },
  fusion: { label: 'Көп сигнал (Fusion)', icon: '🔮' },
  manual: { label: 'Қолмен таңдау', icon: '👆' },
}

export default function Scanner() {
  const { s } = useApp()
  const [tab, setTab] = useState('text')
  const [result, setResult] = useState(null)
  const [sessionSignals, setSessionSignals] = useState({})
  const [aiReady, setAiReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [lockInfo, setLockInfo] = useState(false)
  const resRef = useRef(null)
  useEffect(() => { if (result) window.scrollTo({ top: 0, behavior: 'smooth' }) }, [result?.key])

  useEffect(() => {
    aiStatus().then(h => setAiReady(!!h?.ai)).catch(() => {})
  }, [])

  const handleResult = (r) => {
    setResult(r)
    if (r?.mode && ['text', 'voice', 'camera'].includes(r.mode) && r.emotion) {
      setSessionSignals(prev => ({
        ...prev,
        [r.mode]: {
          mode: r.mode,
          modelName: `${MODE_META[r.mode].icon} ${MODE_META[r.mode].label}`,
          emotion: r.emotion,
          secondary: r.secondary || null,
          confidence: r.confidence || 60,
          source: r.source || 'local',
          explanation: r.explanation,
          input: r.input,
          risk: r.risk,
        },
      }))
    }
  }

  const runSessionFusion = () => {
    const list = Object.values(sessionSignals)
    if (list.length < 2) return
    const fused = fuseSignals(list)
    if (!fused) return
    const combinedRisk = list.find(s => s.risk?.level === 'high')?.risk
      || list.find(s => s.risk?.level === 'medium')?.risk
      || { level: 'none' }
    uiSound('win'); haptic(12)
    setResult({
      ...fused,
      mode: 'fusion',
      key: uid(),
      risk: combinedRisk,
      input: list.map(s => s.input).filter(Boolean).join(' · '),
    })
  }

  const pickManualEmotion = (k) => {
    const e = EMOTIONS[k]
    if (!e) return
    uiSound('pop'); haptic(8)
    setResult({
      emotion: k,
      secondary: null,
      confidence: 85,
      source: 'manual',
      mode: 'manual',
      key: uid(),
      explanation: `Сен өз күйіңді «${e.kk}» деп таңдадың. Өз сезіміңді тану — эмоционалды интеллекттің ең маңызды қадамы!`,
      question: 'Осы сезімге не әсер еткенін төменнен белгілеп көр.',
      signals: [{ modelName: '👆 Өз таңдауың', emotion: k, confidence: 100, source: 'manual' }],
    })
  }

  const activeModesCount = Object.keys(sessionSignals).length
  const T = TABS.find(t => t.id === tab)
  const tabsEl = (
    <div className="sc-tabs" role="tablist" aria-label="Сканер түрі">
      {TABS.map(t => (
        <button key={t.id} role="tab" aria-selected={tab === t.id} aria-label={t.label} className={tab === t.id ? 'is-on' : ''} onClick={() => { uiSound('tap'); haptic(6); setTab(t.id) }}>
          {tab === t.id && <motion.span layoutId="sc-tab" className="sc-tab-bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <t.icon strokeWidth={1.8} /><span>{t.label}</span>
        </button>
      ))}
    </div>
  )

  if (result) return (
    <div className="sc">
      <style>{SC_CSS}</style>
      <ResultView key={result.key} r={result} signals={sessionSignals} onBack={() => setResult(null)} onAdd={(m) => { setResult(null); setTab(m) }} onFuse={Object.keys(sessionSignals).length >= 2 ? runSessionFusion : null} />
    </div>
  )

  return (
    <div className="sc">
      <style>{SC_CSS}</style>
      <motion.h1 className="sc-title" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>Эмоция сканері{s.profile.demo && <span className="sc-pill">ДЕМО</span>}</motion.h1>

      {tab === 'voice' ? <VoiceView tabs={tabsEl} onResult={handleResult} result={result} />
        : tab === 'camera' ? <FaceView tabs={tabsEl} onResult={handleResult} result={result} onDecline={() => setTab('text')} /> : <>
      <div className="sc-tabsrow">
        <motion.div className="sc-tabs" role="tablist" aria-label="Сканер түрі" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06, duration: 0.55 }}>
          {TABS.map(t => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => { uiSound('tap'); haptic(6); setTab(t.id) }}>
              {tab === t.id && <motion.span layoutId="sc-tab" className="sc-tab-bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <t.icon strokeWidth={1.8} /><span>{t.label}</span>
            </button>
          ))}
        </motion.div>
        {activeModesCount > 0 && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="sc-signals">
            <Layers size={15} className="text-sky-600" />
            {['text', 'voice', 'camera'].map(m => {
              const sig = sessionSignals[m], em = sig?.emotion ? EMOTIONS[sig.emotion] : null
              return <button key={m} type="button" onClick={() => setTab(m)} className={em ? 'is-on' : ''}>{TABS.find(x => x.id === m).label}{em ? ` · ${em.kk} ${sig.confidence}%` : ' +'}</button>
            })}
            {activeModesCount >= 2 && <button type="button" className="sc-fuse" onClick={runSessionFusion}>Біріктіру ({activeModesCount})</button>}
          </motion.div>
        )}
      </div>

      <motion.section className="sc-card" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        <div className="sc-left">
          {tab === 'text' && <TextInput onResult={handleResult} onBusy={setBusy} />}
        </div>
        <Slot className="sc-stage" camera={{ position: [0, 1.15, 7.4], fov: 30 }} target={[0, 1.15, 0]} label="Кристалды ұстап тұрған робот">
          <ScanScene busy={busy} emotion={result?.emotion || null} />
        </Slot>
        <div className="sc-lock-wrap">
          <button className="sc-lock" onClick={() => { uiSound('open'); setLockInfo(v => !v) }} aria-expanded={lockInfo}><Lock strokeWidth={1.9} />{T.lock}</button>
          <AnimatePresence>{lockInfo && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="sc-lock-pop card card-strong" role="note">
              {tab === 'text' ? 'Мәтінің тек осы талдау үшін қолданылады. Күнделікке сақтау-сақтамауды өзің шешесің.'
                : tab === 'voice' ? 'Дауыс жазбасы құрылғыңда өңделеді. Жібермес бұрын тыңдап, өшіре аласың.'
                  : 'Камера тек сен қосқанда жұмыс істейді. Бейне ешқайда сақталмайды.'}
            </motion.div>)}
          </AnimatePresence>
        </div>
      </motion.section>

      </>}

    </div>
  )
}

// ================= 1. МӘТІН АРҚЫЛЫ ТАЛДАУ =================
function TextInput({ onResult, onBusy }) {
  const { s } = useApp()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [onnxReady, setOnnxReady] = useState(() => isTextOnnxReady())
  const [onnxLoading, setOnnxLoading] = useState(false)
  const [onnxProgress, setOnnxProgress] = useState(0)
  const [onnxError, setOnnxError] = useState('')

  useEffect(() => {
    const applySample = () => {
      const sample = sessionStorage.getItem('sezim_scan_sample')
      if (sample) {
        setText(sample)
        sessionStorage.removeItem('sezim_scan_sample')
      }
    }
    applySample()
    window.addEventListener('sezim_scan_sample', applySample)
    return () => window.removeEventListener('sezim_scan_sample', applySample)
  }, [])

  const examples = s.profile.age === 'adult'
    ? [
        'Жұмыста дедлайн көп, ұйықтай алмай мазасызданып жүрмін',
        'Бүгін ұзақ күткен жобамыз сәтті аяқталды, қуанып тұрмын!',
        'Кешкі серуеннен кейін жаным тынышталып, демалып қалдым',
        'Көп күш салсам да нәтиже шықпады, көңілім түсіп кетті',
      ]
    : [
        'Бүгін сабақта тапсырманы орындай алмадым, көңілім түсіп тұр',
        'Информатикадан олимпиадада жеңдік, керемет күн! 😄',
        'Ертең бақылау жұмысы, үлгермеймін бе деп қобалжып жүрмін',
        'Ойламаппын! Достарым кенеттен тосынсый жасап таңғалдырды!',
        'Сыныптасым әділетсіз сөйледі, қатты ашуым келді',
        'Саябақта серуендеп, өзімді өте тыныш әрі жайлы сезіндім',
      ]

  const downloadOnnx = async () => {
    setOnnxLoading(true); setOnnxError(''); setOnnxProgress(5)
    try {
      await loadTextOnnxModel((pct) => setOnnxProgress(pct))
      setOnnxReady(true)
    } catch {
      setOnnxError('Модельді Hugging Face желісінен жүктеу мүмкін болмады (интернетті тексер). Кіріктірілген қазақша сөздік талдағыш толық жұмыс істеп тұр.')
    }
    setOnnxLoading(false)
  }

  const go = async () => {
    const cleanText = text.trim()
    if (cleanText.length < 3) return
    setBusy(true); onBusy?.(true); uiSound('open'); haptic(10)
    const risk = detectRisk(cleanText)
    const signals = []

    // 1) Жергілікті қазақша морфологиялық-сөздік талдағыш (әрқашан лезде жұмыс істейді)
    const lex = localAnalyze(cleanText)
    signals.push({ ...lex, modelName: 'Қазақша сөздік алгоритм' })

    // 2) Қосымша ONNX моделі (егер қолданушы жүктеп қойған болса)
    if (onnxReady) {
      try {
        const ox = await analyzeTextOnnx(cleanText)
        if (ox) signals.unshift(ox)
      } catch { /* */ }
    }

    // 3) Бұлттық Gemini ЖИ (егер серверде кілт орнатылған болса)
    try {
      // Gemini 9 секундта жауап бермесе — құрылғыдағы нәтижемен жалғастырамыз
      const gem = await Promise.race([api('/api/emotion', { text: cleanText, name: s.profile.name }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 9000))])
      if (gem?.emotion) signals.unshift({ ...gem, modelName: 'Gemini 2.5 Flash ЖИ' })
    } catch { /* офлайн немесе демо режим */ }

    const fused = fuseSignals(signals) || lex
    await new Promise(res => setTimeout(res, 900))   // сканер анимациясы көрінсін
    setBusy(false); onBusy?.(false)
    uiSound('pop')
    onResult({
      ...fused,
      risk: fused.risk || risk,
      input: cleanText,
      mode: 'text',
      key: uid(),
    })
  }

  return (
    <div className="sc-text">
      <label htmlFor="feel" className="sc-q">Не сезіп тұрсың?</label>
      <textarea id="feel" className="sc-area" value={text} onChange={e => setText(e.target.value.slice(0, 300))} maxLength={300}
        placeholder="Мысалы: Ертеңгі емтиханды ойласам, қобалжимын."
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go() }} />
      <div className="sc-foot">
        <span className="sc-count" aria-live="polite">{text.length} / 300</span>
        <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="sc-go" disabled={text.trim().length < 3 || busy} onClick={go} aria-busy={busy}>
          <Activity strokeWidth={2.2} />{busy ? 'Талдануда…' : 'Талдау'}<ChevronRight strokeWidth={2.4} />
        </motion.button>
      </div>
    </div>
  )
}

// ================= 2. ДАУЫС АРҚЫЛЫ ТАЛДАУ =================
function VoiceView({ tabs, onResult, result }) {
  const { s } = useApp()
  const [rec, setRec] = useState(null)
  const [live, setLive] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [secs, setSecs] = useState(0)
  const [audioUrl, setAudioUrl] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [perm, setPerm] = useState('prompt')
  const [talking, setTalking] = useState(false)
  const wavReady = isSpeechOnnxReady()
  const srRef = useRef(null), canvas = useRef(null), rafRef = useRef(null), player = useRef(null), level = useRef(0), recRef = useRef(null)
  recRef.current = rec
  const shownText = rec ? live : (text || live)

  useEffect(() => onSpeaking(setTalking), [])
  useEffect(() => {
    navigator.permissions?.query({ name: 'microphone' }).then(st => { setPerm(st.state); st.onchange = () => setPerm(st.state) }).catch(() => {})
  }, [])
  useEffect(() => { if (!rec) return; const t = setInterval(() => setSecs(x => { if (x + 1 >= 60) stop(); return x + 1 }), 1000); return () => clearInterval(t) }, [rec]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { recRef.current?.cancel?.(); srRef.current?.stop?.() }, [])
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl) }, [audioUrl])

  // Толқын: 56 жолақ, көгілдірден күлгінге (макеттегідей), ортасы биік
  useEffect(() => {
    const c = canvas.current; if (!c) return
    const ctx = c.getContext('2d'), N = 56
    let smooth = new Array(N).fill(0.1)
    const draw = () => {
      const dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h)
      const t = performance.now() / 1000
      const raw = rec?.getBars ? rec.getBars(N) : null
      let sum = 0
      smooth = smooth.map((v, i) => {
        const env = 0.35 + 0.65 * Math.sin((i / (N - 1)) * Math.PI)
        const target = raw ? Math.min(1, raw[(i * 7) % N] * 1.6) * env + 0.06 : busy ? (0.25 + 0.2 * Math.sin(t * 6 + i * 0.5)) * env : (0.16 + 0.1 * Math.sin(t * 1.6 + i * 0.45)) * env
        const nv = v + (target - v) * 0.3; sum += nv; return nv
      })
      level.current = raw ? Math.min(1, (sum / N) * 2.2) : 0
      const gap = w / N, bw = Math.max(3, gap * 0.42)
      const grad = ctx.createLinearGradient(0, 0, w, 0)
      grad.addColorStop(0, '#5FD8FF'); grad.addColorStop(0.45, '#7ED9FF'); grad.addColorStop(1, '#7CC9FF')
      ctx.fillStyle = grad; ctx.globalAlpha = rec || busy ? 1 : 0.55
      smooth.forEach((v, i) => { const bh = Math.max(bw, v * (h - 6)); ctx.beginPath(); ctx.roundRect(i * gap + (gap - bw) / 2, (h - bh) / 2, bw, bh, bw / 2); ctx.fill() })
      rafRef.current = requestAnimationFrame(draw)
    }
    rafRef.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafRef.current)
  }, [rec, busy])

  const start = async () => {
    setErr(''); setLive(''); setText(''); setSecs(0)
    if (audioUrl) { URL.revokeObjectURL(audioUrl); setAudioUrl(null) }
    try {
      const r = await startRecording()
      setRec(r); setPerm('granted'); uiSound('open'); haptic(10)
      const sr = browserRecognizer(setLive)
      if (sr) { try { sr.start() } catch { /* */ } srRef.current = sr }
    } catch {
      setPerm('denied')
      setErr('Микрофонға рұқсат берілмеді. Браузер баптауынан рұқсат бер немесе оң жақтағы өріске сөзіңді жаз.')
    }
  }
  const restart = async () => { uiSound('tap'); if (rec) { rec.cancel?.(); srRef.current?.stop?.(); setRec(null) } setTimeout(start, 120) }

  const stop = async () => {
    const cur = recRef.current; if (!cur) return
    srRef.current?.stop?.()
    setRec(null); setBusy(true); uiSound('close')
    try {
      const audio = await cur.stop()
      setAudioUrl(URL.createObjectURL(audio.blob))
      const signals = []
      let transcript = (live || text).trim()
      let toneDesc = audio.acoustics?.toneKk || 'Дауыс ырғағы: бірқалыпты'
      if (audio.acoustics?.toneHint) signals.push({ emotion: audio.acoustics.toneHint, confidence: audio.acoustics.voiceRatio > 15 ? 58 : 35, source: 'device', modelName: 'WebAudio акустикалық талдағыш', explanation: `Микрофон акустикасы бойынша дауыс ырғағы: ${audio.acoustics.toneKk}.` })
      if (wavReady) { try { const wv = await analyzeSpeechOnnx(audio.blob); if (wv) signals.unshift(wv) } catch { /* */ } }
      try {
        const gem = await Promise.race([api('/api/voice', { audio: audio.dataUrl, name: s.profile.name }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000))])
        if (gem?.emotion) { transcript = gem.transcript || transcript; toneDesc = gem.tone || toneDesc; signals.unshift({ ...gem, modelName: 'Gemini Audio ЖИ' }) }
      } catch { /* офлайн */ }
      if (transcript) { setText(transcript); signals.unshift({ ...localAnalyze(transcript), modelName: 'Транскрипция сөздік талдауы' }) }
      const fused = fuseSignals(signals)
      if (fused) onResult({ ...fused, input: transcript || `Дауыс жазбасы (${audio.acoustics?.durationSec || secs} с)`, tone: toneDesc, risk: fused.risk || detectRisk(transcript), mode: 'voice', key: uid() })
      else setErr('Дауыс тым қысқа болды. Кемінде 2–3 секунд анық сөйлеп көр.')
    } catch { setErr('Дауысты өңдеу кезінде қате шықты. Қайта жазып көр.') }
    setBusy(false)
  }
  const analyzeTyped = () => {
    const t = text.trim(); if (t.length < 3) return
    uiSound('pop')
    const lex = localAnalyze(t)
    onResult({ ...lex, input: t, tone: 'Жазылған мәтін негізінде бағаланды', risk: detectRisk(t), mode: 'voice', key: uid(), signals: [{ ...lex, modelName: 'Транскрипция сөздік талдауы' }] })
  }
  const togglePlay = () => { const a = player.current; if (!a) return; if (playing) { a.pause(); setPlaying(false) } else { a.play(); setPlaying(true) } }
  const mm = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`
  const status = busy ? 'Талдануда…' : rec ? 'Жазылуда…' : result?.mode === 'voice' ? 'Дайын — нәтиже төменде' : 'Жазуға дайын'
  const robotFace = rec ? 'pill' : busy ? 'calm' : result?.mode === 'voice' ? FACE_OF[result.emotion] : 'happy'

  return (
    <div className="vc">
      {/* Hero */}
      <motion.section className="vc-hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.6 }}>
        <div className="vc-hero-bg" aria-hidden><svg viewBox="0 0 1254 227" preserveAspectRatio="none"><path d="M560 227 C 760 150, 990 160, 1254 70" stroke="#fff" strokeOpacity=".85" strokeWidth="2" fill="none" /><path d="M640 227 C 860 180, 1050 185, 1254 120" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" fill="none" /></svg><span className="vc-cloud" style={{ right: '2%', top: '16%', width: 230, height: 80 }} /><span className="vc-cloud" style={{ left: '40%', bottom: '-8%', width: 300, height: 90 }} /></div>
        <h2 className="vc-hero-t">Даусыңнан эмоцияңды<br />анықта!</h2>
        <Slot className="vc-robot" camera={{ position: [0, 1.95, 4.7], fov: 30 }} target={[0, 1.9, 0]} label="Тыңдап тұрған робот">
          <Robot pose={rec ? 'stand' : 'wave'} face={robotFace} talking={talking} shadow={false} onPoke={() => speak('Микрофонды бас та, көңіл күйіңді айтып бер!')} />
        </Slot>
      </motion.section>

      <motion.div className="vc-tabs" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>{tabs}</motion.div>

      <div className="vc-grid">
        <div>
          <motion.section className="vc-card vc-rec" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} aria-label="Дауыс жазу">
            <div className="vc-status" aria-live="polite"><motion.i animate={rec ? { opacity: [1, 0.3, 1], scale: [1, 0.85, 1] } : { opacity: 1 }} transition={{ duration: 1.1, repeat: rec ? Infinity : 0 }} className={rec ? 'on' : busy ? 'busy' : ''} />{status}</div>
            <canvas ref={canvas} className="vc-wave" aria-hidden />
            <div className="vc-mid">
              <div className="vc-big-wrap">
                {rec && [0, 1].map(i => <motion.span key={i} className="vc-pulse" initial={{ scale: 1, opacity: 0.45 }} animate={{ scale: 1.7, opacity: 0 }} transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.8 }} />)}
                <motion.button whileTap={{ scale: 0.92 }} className="vc-big" onClick={rec ? stop : start} disabled={busy} aria-label={rec ? 'Жазуды тоқтату' : 'Жазуды бастау'}>
                  {rec ? <span className="vc-sq" /> : busy ? <motion.span className="vc-spin" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} /> : <Mic />}
                </motion.button>
              </div>
              <span className="vc-time">{mm(secs)}</span>
            </div>
            <div className="vc-btns">
              <motion.button whileTap={{ scale: 0.97 }} className="vc-primary" onClick={rec ? stop : start} disabled={busy}>{rec ? <><span className="vc-sq sm" />Тоқтату</> : <><Mic />{audioUrl ? 'Жаңа жазба' : 'Жазуды бастау'}</>}</motion.button>
              {audioUrl && !rec && !busy
                ? <motion.button whileTap={{ scale: 0.97 }} className="vc-ghost" onClick={togglePlay}>{playing ? <Pause /> : <Play />}{playing ? 'Тоқтату' : 'Тыңдау'}</motion.button>
                : <motion.button whileTap={{ scale: 0.97 }} className="vc-ghost" onClick={restart} disabled={busy || (!rec && !audioUrl)}><RefreshCw />Қайта жазу</motion.button>}
              {audioUrl && <audio ref={player} src={audioUrl} onEnded={() => setPlaying(false)} className="hidden" />}
            </div>
            {err && <p className="vc-err" role="alert">{err}</p>}
          </motion.section>
          <motion.div className="vc-card vc-bar" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            {perm === 'denied' ? <span><MicOff className="text-rose-500" />Микрофонға рұқсат жоқ</span> : <span><Shield className={perm === 'granted' ? 'text-emerald-500' : 'text-[#8EC3E0]'} />{perm === 'granted' ? 'Микрофонға рұқсат берілген' : 'Бастағанда рұқсат сұралады'}</span>}
            <i />
            <span><Mic className="text-[#3FA8E3]" />{rec ? 'Микрофон қолданылады' : 'Микрофон өшірулі'}</span>
          </motion.div>
        </div>

        <motion.section className="vc-card vc-tr" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <h3><FileText strokeWidth={1.8} />Мәтінге айналдыру</h3>
          <div className="vc-box">
            <textarea value={shownText} onChange={(e) => !rec && setText(e.target.value.slice(0, 300))} readOnly={!!rec} rows={2}
              placeholder={rec ? 'Тыңдап тұрмын…' : 'Сөйлегеніңде мәтін осында шығады. Қаласаң, өзің жаз.'} aria-label="Транскрипция" />
            {!rec && !busy && text.trim().length >= 3 && <button className="vc-an" onClick={analyzeTyped}><Keyboard size={16} /> Мәтінді талдау</button>}
          </div>
          <Slot className="vc-mic" camera={{ position: [0, 1.75, 4.6], fov: 30 }} target={[0, 1.6, 0]} label="3D микрофон"><Microphone level={level} /></Slot>
        </motion.section>
      </div>
    </div>
  )
}

// ================= 3. КАМЕРА (БЕТ-ӘЛПЕТ + 68 НҮКТЕ) =================
function FaceView({ tabs, onResult, result, onDecline }) {
  const [consent, setConsent] = useState(() => sessionStorage.getItem('sezim_cam_ok') === '1')
  const [stream, setStream] = useState(null)
  const [shot, setShot] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [perm, setPerm] = useState('prompt')
  const [modelReady, setModelReady] = useState(isFaceModelReady())
  const [modelPct, setModelPct] = useState(0)
  const [liveDet, setLiveDet] = useState(null)
  const [talking, setTalking] = useState(false)
  const videoRef = useRef(null), overlayRef = useRef(null), shotImgRef = useRef(null), fileRef = useRef(null)

  useEffect(() => onSpeaking(setTalking), [])
  useEffect(() => { navigator.permissions?.query({ name: 'camera' }).then(st => { setPerm(st.state); st.onchange = () => setPerm(st.state) }).catch(() => {}) }, [])
  useEffect(() => () => stream?.getTracks().forEach(t => t.stop()), [stream])
  useEffect(() => { if (videoRef.current && stream) videoRef.current.srcObject = stream }, [stream])
  useEffect(() => {
    if (!consent || modelReady) return
    loadFaceModels((_, pct) => setModelPct(pct)).then(() => setModelReady(true)).catch(() => {})
  }, [consent, modelReady])
  // Тірі ағында 68 нүкте мен мимиканы нақты уақытта есептеу
  useEffect(() => {
    if (!stream || !modelReady) return
    let on = true
    const id = setInterval(async () => {
      const v = videoRef.current, c = overlayRef.current
      if (!on || !v || v.readyState < 2 || !v.videoWidth) return
      try { const det = await analyzeFaceElement(v); if (!on) return; setLiveDet(det); if (c) { c.width = v.clientWidth || 640; c.height = v.clientHeight || 480; drawFaceOverlay(c, det, true) } } catch { /* */ }
    }, 260)
    return () => { on = false; clearInterval(id) }
  }, [stream, modelReady])

  const openCamera = async () => {
    setErr(''); setShot(null); setLiveDet(null)
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } } })
      setStream(media); setPerm('granted'); uiSound('open'); haptic(10)
    } catch { setPerm('denied'); setErr('Камераға рұқсат жоқ немесе камера табылмады. Суретті файлдан жүктеп көр.') }
  }
  const closeCamera = () => { stream?.getTracks().forEach(t => t.stop()); setStream(null); setLiveDet(null); uiSound('close') }
  const grab = () => {
    const v = videoRef.current; if (!v || !v.videoWidth) return null
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight
    const ctx = c.getContext('2d'); ctx.translate(c.width, 0); ctx.scale(-1, 1); ctx.drawImage(v, 0, 0)
    return c.toDataURL('image/jpeg', 0.88)
  }
  const capture = () => { const d = grab(); if (!d) return; uiSound('pop'); haptic(14); setShot(d); closeCamera(); setTimeout(() => analyze(d), 60) }
  const upload = async (e) => { const f = e.target.files?.[0]; if (!f) return; setErr(''); const d = await fileToDataUrl(f); closeCamera(); setShot(d); setTimeout(() => analyze(d), 60) }

  const analyze = async (img64) => {
    const src = img64 || shot; if (!src) return
    setBusy(true); setErr('')
    const signals = []; let localFace = null
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
      localFace = await analyzeFaceElement(img)
      if (localFace?.faceFound && localFace.emotion) signals.push(localFace)
    } catch { /* */ }
    try {
      const gem = await Promise.race([api('/api/vision', { image: await shrinkImage(src) }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000))])
      if (gem?.faceFound !== false && gem?.emotion) signals.unshift({ ...gem, modelName: 'Gemini Vision ЖИ' })
    } catch { /* */ }
    if (!signals.length && liveDet?.faceFound && liveDet.emotion) signals.push(liveDet)
    setBusy(false)
    if (!signals.length) {
      setErr('Суретте бет анық танылмады. Жарық жерде камераға тура қарап қайта түсір.')
      onResult({ emotion: null, confidence: 0, explanation: 'Кадрдан бет анық табылмады. Біз жалған нәтиже көрсетпейміз — өз сезіміңді таңдай аласың.', mode: 'camera', key: uid(), source: 'device', photo: src })
      return
    }
    uiSound('pop')
    onResult({ ...fuseSignals(signals), mode: 'camera', key: uid(), photo: src, gesture: localFace?.gesture })
  }

  const accept = () => { sessionStorage.setItem('sezim_cam_ok', '1'); setConsent(true); uiSound('pop'); haptic(12); setTimeout(openCameraAfterConsent, 80) }
  if (!consent) return <ConsentView tabs={tabs} onAccept={accept} onDecline={() => { uiSound('close'); onDecline?.() }} />

  const liveEmo = liveDet?.faceFound && liveDet.emotion ? EMOTIONS[liveDet.emotion] : null
  const robotFace = busy ? 'calm' : liveEmo ? FACE_OF[liveDet.emotion] : result?.mode === 'camera' && result.emotion ? FACE_OF[result.emotion] : 'happy'
  const pill = stream || perm === 'granted' ? ['ok', LockOpen, 'Камераға рұқсат берілді'] : perm === 'denied' ? ['no', Lock, 'Камераға рұқсат жоқ'] : ['idle', Lock, 'Камера өшірулі']

  return (
    <div className="fc">
      <motion.section className="fc-hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.6 }}>
        <div className="vc-hero-bg" aria-hidden><svg viewBox="0 0 1256 138" preserveAspectRatio="none"><path d="M560 138 C 760 80, 990 90, 1256 30" stroke="#fff" strokeOpacity=".85" strokeWidth="2" fill="none" /></svg><span className="vc-cloud" style={{ right: '2%', top: '20%', width: 220, height: 70 }} /><span className="vc-cloud" style={{ left: '42%', bottom: '-14%', width: 280, height: 80 }} /></div>
        <h2 className="fc-hero-t">Сезім күйіңді<br />ыңғайлы тәсілмен зертте!</h2>
        <Slot className="fc-robot" camera={{ position: [0, 2.05, 4.6], fov: 30 }} target={[0, 2.0, 0]} label="Сәлем беретін робот">
          <Robot pose="wave" face={robotFace} talking={talking} shadow={false} onPoke={() => speak('Камераға тура қарап, күліп көрші!')} />
        </Slot>
      </motion.section>

      <motion.div className="fc-tabs" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>{tabs}</motion.div>

      <div className="fc-grid">
        <motion.section className="fc-cam" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} aria-label="Камера кадры">
          {stream && <video ref={videoRef} autoPlay playsInline muted className="fc-media -scale-x-100" />}
          {shot && !stream && <img ref={shotImgRef} src={shot} alt="Түсірілген кадр" className="fc-media" />}
          {(stream || shot) && <canvas ref={overlayRef} className="fc-media fc-overlay" />}
          {!stream && !shot && <Slot className="fc-bust" camera={{ position: [0, -0.3, 5.9], fov: 30 }} target={[0, -0.42, 0]} label="Бет нүктелерінің үлгісі"><Bust /></Slot>}
          <span className="fc-badge"><Video strokeWidth={1.9} />Бет сканері (тәжірибелік)</span>
          <span className="fc-corners" aria-hidden><i /><i /><i /><i /></span>
          {stream && <div className="fc-live" aria-live="polite">{liveEmo ? <><b style={{ color: liveEmo.color }}>{liveEmo.kk}</b> {liveDet.confidence}%</> : modelReady ? 'Камераға тура қара — 68 нүкте ізделуде…' : `Модель жүктелуде… ${modelPct}%`}</div>}
          {busy && <div className="fc-busy"><motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />Мимика талдануда…</div>}
        </motion.section>

        <motion.section className="fc-side" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <span className={`fc-pill is-${pill[0]}`}>{(() => { const I = pill[1]; return <I strokeWidth={2} /> })()}{pill[2]}</span>
          {stream ? <>
            <motion.button whileTap={{ scale: 0.97 }} className="fc-primary" onClick={capture}><Camera strokeWidth={1.9} />Кадр түсіру</motion.button>
            <motion.button whileTap={{ scale: 0.97 }} className="fc-ghost" onClick={closeCamera}><Power strokeWidth={2} />Камераны өшіру</motion.button>
          </> : <>
            <motion.button whileTap={{ scale: 0.97 }} className="fc-primary" onClick={openCamera} disabled={busy}><Camera strokeWidth={1.9} />{shot ? 'Қайта түсіру' : 'Камераны қосу'}</motion.button>
            <motion.button whileTap={{ scale: 0.97 }} className="fc-ghost" onClick={() => fileRef.current?.click()} disabled={busy}><Upload strokeWidth={2} />Фото жүктеу</motion.button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
          </>}
          {err && <p className="fc-err" role="alert">{err}</p>}
        </motion.section>
      </div>

      <motion.div className="fc-warn" role="note" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}><TriangleAlert strokeWidth={2} />Бет көрінісі — ішкі сезімнің дәлелі емес</motion.div>

    </div>
  )
  function openCameraAfterConsent() { navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } } }).then(m => { setStream(m); setPerm('granted') }).catch(() => { setPerm('denied'); setErr('Камераға рұқсат жоқ немесе камера табылмады. Суретті файлдан жүктеп көр.') }) }
}

// ================= 3а. КАМЕРАҒА КЕЛІСІМ (макет 01-scanner-05-camera-consent) =================
function ConsentView({ tabs, onAccept, onDecline }) {
  useEffect(() => { const t = setTimeout(() => speak('Камераны қоспас бұрын рұқсатыңды сұраймын. Кадр сақталмайды.'), 400); return () => clearTimeout(t) }, [])
  return (
    <div className="cs">
      <motion.div className="cs-tabs" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>{tabs}</motion.div>
      <motion.section className="cs-card" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        <div className="cs-view">
          <span className="fc-corners cs-corners" aria-hidden><i /><i /><i /><i /></span>
          <Slot className="cs-cam" camera={{ position: [0, 0.1, 4.2], fov: 30 }} target={[0, 0.1, 0]} label="Құлыпталған камера"><CameraLock /></Slot>
          <motion.div className="cs-dlg" role="dialog" aria-modal="false" aria-labelledby="cs-t" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.25, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <span className="cs-ic"><Camera strokeWidth={1.9} /></span>
            <h2 id="cs-t">Камераға рұқсат</h2>
            <div className="cs-warn"><TriangleAlert strokeWidth={1.9} />Бет көрінісі — ішкі сезімнің дәлелі емес</div>
            <p>Кадр сақталмайды.</p>
            <div className="cs-btns">
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="cs-yes" onClick={onAccept} autoFocus><Camera strokeWidth={1.9} />Рұқсат беру</motion.button>
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="cs-no" onClick={onDecline}><X strokeWidth={2.2} />Бас тарту</motion.button>
            </div>
          </motion.div>
        </div>
        <Slot className="cs-robot" camera={{ position: [0, 1.3, 6.4], fov: 30 }} target={[0, 1.25, 0]} label="Рұқсатты көрсетіп тұрған робот">
          <Robot pose="invite" face="happy" shadow={false} rotation-y={-0.35} onPoke={() => speak('Рұқсат берсең, бетіңдегі мимиканы құрылғыңда ғана талдаймын.')} />
        </Slot>
      </motion.section>
    </div>
  )
}

// ================= 4. НӘТИЖЕ КАРТОЧКАСЫ + 3D КРИСТАЛЛ + ҰСЫНЫСТАР =================
const SRC_KK = (r) => r.source === 'gemini' ? `Gemini ЖИ талдауы · ${r.confidence}%` : r.source === 'manual' ? 'Өз таңдауың' : r.mode === 'fusion' ? `Көп сигнал · ${r.confidence}%` : r.source === 'device' || r.source === 'onnx' ? `Құрылғыдағы ЖИ · ${r.confidence}%` : 'Сөздік талдау (ЖИ емес)'
const LEVELS = [['Төмен', 30], ['Орташа', 60], ['Жоғары', 90]]
const NEXT = {
  anxiety: ['Тыныс алу', '/calm', 'lotus'], fear: ['Тыныс алу', '/calm', 'lotus'], anger: ['Тыныс алу', '/calm', 'lotus'],
  sadness: ['Сезіммен сөйлес', '/chat/psy', 'heart'], disappointment: ['Саған ұсыныс', '/home/recs', 'quote'],
  joy: ['Қуанышыңды бөліс', '/friends', 'heart'], calm: ['Саған ұсыныс', '/home/recs', 'quote'], surprise: ['EQ ойын ойна', '/games', 'pad'],
}
const ROW_IC = { text: FileText, voice: Mic, camera: ScanFace }

function ResultView({ r, signals, onBack, onAdd, onFuse }) {
  const { s, set, reward, unlock, toast } = useApp()
  const [emotion, setEmotion] = useState(r.emotion)
  const [level, setLevel] = useState((r.confidence || 60) >= 80 ? 2 : (r.confidence || 60) >= 45 ? 1 : 0)
  const [pick, setPick] = useState(!r.emotion)
  const [why, setWhy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [talking, setTalking] = useState(false)
  const e = emotion ? EMOTIONS[emotion] : null
  const helper = HELPERS.find(h => h.id === s.profile.helper) || HELPERS[0]
  const risky = r.risk && r.risk.level && r.risk.level !== 'none'
  const next = NEXT[emotion] || NEXT.calm
  useEffect(() => onSpeaking(setTalking), [])

  // Дауыстап айту + қауіп болса ата-ана/мұғалімге хабар (бұрынғыдай)
  useEffect(() => {
    if (r.emotion && r.explanation) speak(r.explanation, { voice: helper.voice })
    else if (r.emotion) speak(`${EMOTIONS[r.emotion].kk}. Нәтижені өзің растай аласың.`, { voice: helper.voice })
    if (risky && r.source !== 'gemini') fetch(API_BASE + '/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ student: s.profile.name, level: r.risk.level, category: r.risk.category, excerpt: r.input, bot: 'scanner' }) }).catch(() => {})
    if (risky) set(x => ({ ...x, alerts: [{ id: uid(), date: new Date().toISOString(), level: r.risk.level, category: r.risk.category, excerpt: (r.input || '').slice(0, 120), bot: 'scanner', student: x.profile.name, seen: false }, ...x.alerts] }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (!emotion || saved) return
    set(x => ({ ...x,
      diary: [...x.diary, { id: uid(), date: new Date().toISOString(), emotion, intensity: LEVELS[level][1], note: (r.input || '').slice(0, 500), reasons: [], source: r.mode, ai: r.source === 'gemini' || r.source === 'device', aiEmotion: r.emotion, confidence: r.confidence }],
      scans: [...x.scans, { date: new Date().toISOString(), mode: r.mode, emotion }] }))
    setSaved(true); pop(0.75, 0.5); chime('ok')
    reward({ xp: 20, coins: 8, reason: 'Эмоцияны таныдың' })
    unlock('first_scan'); if (s.diary.length + 1 >= 3) unlock('diary_3'); if (s.diary.length + 1 >= 7) unlock('diary_7')
    toast('Күнделікке сақталды (+20 XP · +8 тиын)', '📔', 'success')
  }
  const toBot = () => { uiSound('tap'); sessionStorage.setItem('sezim_prefill', r.input || `Мен қазір ${e?.kk.toLowerCase()} сезініп тұрмын`); location.hash = '/chat/psy' }
  const choose = (k) => { setEmotion(k); setPick(false); uiSound('pop'); haptic(10); speak(EMOTIONS[k].kk) }
  const enter = (i) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 + i * 0.07, duration: 0.6, ease: [0.16, 1, 0.3, 1] } })

  return (
    <div className="rs">
      <div className="rs-top">
        <motion.h1 className="sc-title" {...enter(0)}>Талдау нәтижесі</motion.h1>
        <motion.button {...enter(0)} className="rs-back" onClick={() => { uiSound('tap'); onBack() }}><ChevronLeft strokeWidth={2.4} />Қайта талдау</motion.button>
      </div>
      {risky && <motion.div {...enter(1)} className="mb-4"><CrisisCard compact={r.risk.level !== 'high'} /></motion.div>}

      <div className="rs-grid">
        <motion.section className="rs-main" {...enter(1)}>
          <Slot className="rs-gem" camera={{ position: [0, 0, 2.7], fov: 30 }} target={[0, 0, 0]} label={e ? e.kk + ' кристалы' : 'Кристалл'}>
            <Float amp={0.06} rot={0.25} key={emotion || 'none'}>{emotion ? <Gem3D emotion={emotion} scale={0.98} selected /> : <Gem3D emotion="calm" face={false} scale={1.1} />}</Float>
          </Slot>
          <div className="rs-info">
            <span className="rs-src">{SRC_KK(r)}</span>
            <AnimatePresence mode="wait"><motion.h2 key={emotion || 'none'} className="rs-name" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} style={e ? { color: '#12242E' } : undefined}>{e ? e.kk : 'Бет танылмады'}</motion.h2></AnimatePresence>
            <p className="rs-sub">Нәтижені өзің растай аласың.{r.explanation && <button className="rs-why" onClick={() => setWhy(v => !v)}>{why ? 'Жасыру' : 'Неге?'}</button>}</p>
            <AnimatePresence>{why && r.explanation && <motion.p className="rs-exp" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>{r.explanation}{r.tone ? ` · ${r.tone}` : ''}</motion.p>}</AnimatePresence>
            <div className="rs-hr" />
            <div className="rs-lab">Қарқын</div>
            <div className="rs-seg" role="radiogroup" aria-label="Қарқын">
              {LEVELS.map(([t], i) => <button key={t} role="radio" aria-checked={level === i} className={level === i ? 'is-on' : ''} onClick={() => { uiSound('tap'); setLevel(i) }}>{level === i && <motion.span layoutId="rs-seg" className="rs-seg-bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}<span>{t}</span></button>)}
            </div>
          </div>
          <div className="rs-change-wrap">
            <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="rs-change" onClick={() => { uiSound('open'); setPick(v => !v) }} aria-expanded={pick}><RefreshCw strokeWidth={2.2} />Сезімді өзгерту<ChevronRight strokeWidth={2.4} /></motion.button>
            <AnimatePresence>{pick && (
              <motion.div className="rs-pick card card-strong" initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }}>
                {EMO_KEYS.map(k => <button key={k} onClick={() => choose(k)} className={k === emotion ? 'is-on' : ''}><EmotionGemSvg emotion={k} size={46} /><span>{EMOTIONS[k].kk}</span></button>)}
              </motion.div>)}
            </AnimatePresence>
          </div>
        </motion.section>

        <motion.section className="rs-side" {...enter(2)}>
          {['text', 'voice', 'camera'].map(m => {
            const sig = signals[m], Ic = ROW_IC[m], em = sig?.emotion ? EMOTIONS[sig.emotion] : null
            return (
              <button key={m} className={`rs-row ${r.mode === m ? 'is-cur' : ''}`} onClick={() => { uiSound('tap'); onAdd(m) }}>
                <span className="rs-row-ic"><Ic strokeWidth={1.8} /></span>
                <span className="rs-row-t">{TABS.find(t => t.id === m).label}</span>
                {em && <span className="rs-row-v" style={{ color: em.dark }}><CheckIcon size={16} strokeWidth={3} />{em.kk} {sig.confidence}%</span>}
                <ChevronRight className="rs-row-ch" strokeWidth={2.2} />
              </button>
            )
          })}
          {onFuse && <button className="rs-fuse" onClick={onFuse}>Сигналдарды біріктіру ({Object.keys(signals).length})</button>}
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className={`rs-save ${saved ? 'is-done' : ''}`} onClick={save} disabled={!emotion || saved}>{saved ? <><CheckIcon strokeWidth={2.6} />Сақталды</> : <><BookOpen strokeWidth={1.9} />Күнделікке сақтау</>}</motion.button>
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="rs-bot" onClick={toBot}><Heart strokeWidth={2} />Сезіммен сөйлес</motion.button>
        </motion.section>
      </div>

      <motion.a href={'#' + next[1]} onClick={() => uiSound('pop')} className="rs-next group" {...enter(3)}>
        <div className="vc-hero-bg" aria-hidden><svg viewBox="0 0 1264 200" preserveAspectRatio="none"><path d="M520 200 C 720 120, 960 130, 1264 60" stroke="#fff" strokeOpacity=".85" strokeWidth="2" fill="none" /></svg><span className="vc-cloud" style={{ right: '4%', top: '20%', width: 240, height: 80 }} /><span className="vc-cloud" style={{ left: '44%', bottom: '-10%', width: 320, height: 100 }} /></div>
        <span className="rs-next-ic"><Slot className="rs-next-3d" camera={{ position: [0, 0, 2.6], fov: 30 }} target={[0, 0, 0]}>{next[2] === 'lotus' ? <Lotus position-y={-0.4} scale={1.25} /> : next[2] === 'heart' ? <Float><Heart3D scale={0.85} /></Float> : next[2] === 'pad' ? <Float><Gamepad scale={0.72} /></Float> : <QuoteBubble scale={0.9} />}</Slot></span>
        <span className="rs-vl" />
        <span className="rs-next-t">{next[0]}<ChevronRight strokeWidth={2.6} /></span>
        <Slot className="rs-robot" camera={{ position: [0, 1.0, 5.4], fov: 30 }} target={[0, 0.82, 0]} label="Медитация жасап отырған робот">
          <Robot pose="meditate" face={emotion === 'joy' ? 'joy' : 'calm'} talking={talking} shadow={false} />
        </Slot>
      </motion.a>
    </div>
  )
}

function BenchmarkModal({ open, onClose, onPickSample }) {
  const bench = evaluateLexiconBenchmark()
  return (
    <Modal open={open} onClose={onClose} title="Қазақша эмоция талдағышының дәлдік тесті" wide>
      <p className="text-sm muted">
        8.2-бөлім талабына сәйкес, құрылғыдағы қазақша морфологиялық-сөздік талдағыш 8 эмоция бойынша {bench.total} эталондық сөйлемде тексерілді. Кез келген сөйлемді басып, сканерде тікелей тексере аласың:
      </p>
      <div className="mt-3 flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
        <div className="text-2xl font-black text-emerald-700">{bench.accuracy}%</div>
        <div className="text-xs">
          <b>Дәлдік көрсеткіші: {bench.correct} / {bench.total} дұрыс</b>
          <div className="muted">8 эмоция класы × 2 қазақша сөйлем (болымсыз рай мен контекст ескерілген)</div>
        </div>
      </div>
      <div className="mt-3 grid gap-2 max-h-[52vh] overflow-y-auto pr-1">
        {bench.details.map((d, i) => {
          const exp = EMOTIONS[d.expected]
          const pred = EMOTIONS[d.predicted]
          return (
            <button
              key={i}
              type="button"
              onClick={() => onPickSample(d.text)}
              className="text-left rounded-2xl bg-white/80 hover:bg-white border border-black/[.06] p-3 transition flex items-center justify-between gap-3"
            >
              <div className="text-xs min-w-0">
                <div className="font-semibold text-[var(--ink)]">«{d.text}»</div>
                <div className="muted mt-0.5">Күтілген: {exp.emoji} {exp.kk} · Танылды: {pred.emoji} {pred.kk} ({d.confidence}%)</div>
              </div>
              <Badge tone={d.ok ? 'green' : 'rose'}>{d.ok ? '✓ Дәл' : '×'}</Badge>
            </button>
          )
        })}
      </div>
    </Modal>
  )
}

const SC_CSS = `
.rs-top { display: flex; align-items: center; justify-content: space-between; }
.rs-back { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; flex-shrink: 0; height: calc(48 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.75); border: 1.5px solid #fff; font-weight: 700; font-size: calc(17 * var(--u)); color: #3FA8E3; margin-top: calc(10 * var(--u)); } .rs-back svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
.rs-grid { display: grid; grid-template-columns: calc(748 * var(--u)) 1fr; gap: calc(17 * var(--u)); margin-top: calc(34 * var(--u)); }
.rs-main, .rs-side { border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(248, 252, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(54 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.rs-main { position: relative; min-height: calc(533 * var(--u)); display: grid; grid-template-columns: calc(310 * var(--u)) 1fr; padding: calc(42 * var(--u)) calc(26 * var(--u)) calc(26 * var(--u)) calc(18 * var(--u)); }
.rs-gem { width: calc(310 * var(--u)); height: calc(330 * var(--u)); margin-top: calc(14 * var(--u)); }
.rs-info { padding-left: calc(8 * var(--u)); }
.rs-src { display: inline-flex; align-items: center; height: calc(41 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: 999px; background: #DEF3FF; color: #2F95CF; font-size: calc(21 * var(--u)); font-weight: 500; }
.rs-name { font-family: 'Onest', sans-serif; font-size: calc(54 * var(--u)); font-weight: 800; letter-spacing: -0.03em; color: #12242E; margin: calc(18 * var(--u)) 0 calc(6 * var(--u)); line-height: 1.1; }
.rs-sub { font-size: calc(22 * var(--u)); color: #576D78; margin: 0; }
.rs-why { margin-left: 10px; font-weight: 700; color: #3FA8E3; font-size: calc(18 * var(--u)); }
.rs-exp { margin-top: 8px; font-size: calc(17 * var(--u)); line-height: 1.5; color: #3A505C; background: rgba(255,255,255,.7); border-radius: 14px; padding: 10px 12px; overflow: hidden; }
.rs-hr { height: 1.5px; background: #DEECF4; margin: calc(26 * var(--u)) 0 calc(22 * var(--u)); }
.rs-lab { font-size: calc(24 * var(--u)); font-weight: 700; color: #12242E; margin-bottom: calc(14 * var(--u)); }
.rs-seg { display: inline-flex; padding: calc(4 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #E7F6FF; }
.rs-seg button { position: relative; width: calc(132 * var(--u)); height: calc(46 * var(--u)); border-radius: 999px; font-size: calc(20 * var(--u)); font-weight: 500; color: #273B46; } .rs-seg button.is-on { color: #fff; } .rs-seg button > span:not(.rs-seg-bg) { position: relative; z-index: 1; }
.rs-seg-bg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 8px 18px -8px #3FA8E3; }
.rs-change-wrap { grid-column: 1 / -1; display: flex; justify-content: center; position: relative; margin-top: calc(30 * var(--u)); }
.rs-change { display: inline-flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); width: calc(496 * var(--u)); height: calc(63 * var(--u)); border-radius: 999px; background: linear-gradient(180deg, #ECF8FF, #E0F3FF); border: 1.5px solid #D2EEFF; font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; }
.rs-change svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #3FA8E3; } .rs-change svg:last-child { width: calc(24 * var(--u)); }
.rs-pick { position: absolute; bottom: calc(100% + 12px); left: 50%; transform: translateX(-50%); width: min(560px, 92vw); padding: 12px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; z-index: 40; }
.rs-pick button { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 4px; border-radius: 16px; font-size: 13px; font-weight: 700; color: #273B46; } .rs-pick button:hover, .rs-pick button.is-on { background: #ECF8FF; }
.rs-side { padding: calc(26 * var(--u)) calc(27 * var(--u)) calc(26 * var(--u)) calc(30 * var(--u)); display: flex; flex-direction: column; gap: calc(11 * var(--u)); }
.rs-row { display: flex; align-items: center; gap: calc(22 * var(--u)); height: calc(69 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(14 * var(--u)); border-radius: calc(22 * var(--u)); background: rgba(255,255,255,.85); border: 1.5px solid #fff; box-shadow: 0 calc(8 * var(--u)) calc(20 * var(--u)) calc(-14 * var(--u)) rgba(60, 146, 190,.4); text-align: left; transition: transform .15s; } .rs-row:hover { transform: translateX(3px); }
.rs-row.is-cur { border-color: #C2E8FF; }
.rs-row-ic { width: calc(64 * var(--u)); height: calc(52 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; background: #E9F7FF; color: #2F95CF; } .rs-row-ic svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.rs-row-t { flex: 1; font-size: calc(26 * var(--u)); font-weight: 500; color: #12242E; }
.rs-row-v { display: inline-flex; align-items: center; gap: 4px; font-size: calc(15 * var(--u)); font-weight: 700; }
.rs-row-ch { width: calc(26 * var(--u)); height: calc(26 * var(--u)); color: #3FA8E3; }
.rs-fuse { font-size: 14px; font-weight: 700; color: #3FA8E3; align-self: center; }
.rs-save, .rs-bot { display: flex; align-items: center; justify-content: center; gap: calc(22 * var(--u)); height: calc(67 * var(--u)); border-radius: calc(24 * var(--u)); font-size: calc(26 * var(--u)); }
.rs-save { margin-top: calc(22 * var(--u)); color: #fff; font-weight: 500; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.rs-save.is-done { background: linear-gradient(180deg, #4ED6A0, #22B57E); box-shadow: 0 12px 24px -12px #22B57E; }
.rs-bot { color: #12242E; font-weight: 600; background: linear-gradient(180deg, #ECF8FF, #E0F3FF); border: 1.5px solid #D8F0FF; }
.rs-save svg, .rs-bot svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); } .rs-bot svg { color: #3FA8E3; }
.rs-next { position: relative; display: flex; align-items: center; margin-top: calc(22 * var(--u)); height: calc(200 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(54 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35); padding-left: calc(42 * var(--u)); }
.rs-next-ic { position: relative; z-index: 2; width: calc(130 * var(--u)); height: calc(118 * var(--u)); border-radius: calc(28 * var(--u)); background: rgba(255,255,255,.75); border: 1.5px solid #fff; box-shadow: 0 10px 24px -16px rgba(60, 146, 190,.5); }
.rs-next-3d { width: 100%; height: 100%; }
.rs-vl { position: relative; width: 1.5px; height: calc(64 * var(--u)); background: #D0E3EE; margin: 0 calc(26 * var(--u)) 0 calc(30 * var(--u)); }
.rs-next-t { position: relative; z-index: 2; display: inline-flex; align-items: center; gap: calc(22 * var(--u)); font-family: 'Onest', sans-serif; font-size: calc(44 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; }
.rs-next-t svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #3FA8E3; transition: transform .2s; } .rs-next:hover .rs-next-t svg { transform: translateX(5px); }
.rs-robot { position: absolute; right: calc(160 * var(--u)); width: calc(320 * var(--u)); top: calc(-80 * var(--u)); bottom: 0; z-index: 3; }

.cs-tabs { margin-top: calc(26 * var(--u)); position: relative; z-index: 32; }
.cs-tabs .sc-tabs { display: inline-flex; padding: calc(6 * var(--u)) calc(8 * var(--u)); border-radius: calc(34 * var(--u)); }
.cs-tabs .sc-tabs button { width: calc(268 * var(--u)); height: calc(54 * var(--u)); font-size: calc(24 * var(--u)); border-radius: calc(28 * var(--u)); }
.cs-tabs .sc-tabs button:not(:last-child):not(.is-on)::after { content: ''; position: absolute; right: calc(-4 * var(--u)); top: 25%; height: 50%; width: 1.5px; background: #D6E8F2; }
.cs-tabs .sc-tabs button svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.cs-card { position: relative; margin-top: calc(27 * var(--u)); height: calc(683 * var(--u)); border-radius: calc(40 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.75), rgba(246, 252, 255,.55)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.cs-view { position: absolute; left: calc(23 * var(--u)); top: calc(29 * var(--u)); width: calc(886 * var(--u)); height: calc(631 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(160deg, #8EA2D8 0%, #A3B5E6 55%, #B4C1EE 100%); box-shadow: inset 0 2px 12px rgba(40, 97, 120,.18); }
.cs-corners { left: calc(48 * var(--u)); right: calc(46 * var(--u)); top: calc(36 * var(--u)); bottom: calc(36 * var(--u)); } .cs-view .cs-corners i { border-color: rgba(255,255,255,.92); filter: none; }
.cs-cam { position: absolute; left: calc(250 * var(--u)); width: calc(400 * var(--u)); top: calc(20 * var(--u)); height: calc(220 * var(--u)); }
.cs-dlg { position: absolute; left: calc(96 * var(--u)); top: calc(211 * var(--u)); width: calc(812 * var(--u)); height: calc(398 * var(--u)); border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.88), rgba(244, 251, 255,.8)); border: 1.5px solid #fff; box-shadow: 0 calc(24 * var(--u)) calc(50 * var(--u)) calc(-24 * var(--u)) rgba(40, 108, 140,.35); backdrop-filter: blur(16px); display: flex; flex-direction: column; align-items: center; padding-top: calc(30 * var(--u)); z-index: 2; }
.cs-ic { width: calc(90 * var(--u)); height: calc(66 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: linear-gradient(180deg, #E6F6FF, #D8F1FF); color: #2F95CF; } .cs-ic svg { width: calc(40 * var(--u)); height: calc(40 * var(--u)); }
.cs-dlg h2 { font-family: 'Onest', sans-serif; font-size: calc(38 * var(--u)); font-weight: 800; color: #12242E; margin: calc(10 * var(--u)) 0 calc(20 * var(--u)); letter-spacing: -0.02em; }
.cs-warn { display: flex; align-items: center; gap: calc(16 * var(--u)); height: calc(58 * var(--u)); padding: 0 calc(36 * var(--u)); border-radius: 999px; background: #E6F6FF; font-size: calc(23 * var(--u)); color: #273B46; } .cs-warn svg { width: calc(40 * var(--u)); height: calc(40 * var(--u)); color: #2A678A; }
.cs-dlg p { font-size: calc(22 * var(--u)); color: #576D78; margin: calc(18 * var(--u)) 0 calc(34 * var(--u)); }
.cs-btns { display: flex; gap: calc(20 * var(--u)); }
.cs-yes, .cs-no { display: inline-flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); height: calc(66 * var(--u)); border-radius: calc(22 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 600; }
.cs-yes { width: calc(316 * var(--u)); color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.cs-no { width: calc(289 * var(--u)); color: #12242E; background: rgba(255,255,255,.9); border: 1.5px solid #E7F6FF; }
.cs-yes svg, .cs-no svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.cs-robot { position: absolute; right: calc(20 * var(--u)); width: calc(460 * var(--u)); top: calc(60 * var(--u)); height: calc(560 * var(--u)); z-index: 3; }

.sc-pill { margin-left: calc(18 * var(--u)); font-family: var(--ff-text); font-size: calc(22 * var(--u)); font-weight: 600; letter-spacing: .02em; color: #3FA8E3; background: #DBF2FF; padding: calc(4 * var(--u)) calc(17 * var(--u)); border-radius: 999px; vertical-align: middle; }
.fc-hero { position: relative; margin-top: calc(24 * var(--u)); height: calc(138 * var(--u)); border-radius: calc(32 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.fc-hero-t { position: relative; z-index: 2; margin: 0; padding: calc(24 * var(--u)) 0 0 calc(52 * var(--u)); font-size: calc(32 * var(--u)); font-weight: 600; line-height: 1.24; color: #12242E; letter-spacing: -0.01em; }
.fc-robot { position: absolute; left: calc(690 * var(--u)); width: calc(360 * var(--u)); top: calc(-95 * var(--u)); bottom: 0; z-index: 3; }
.fc-tabs { margin-top: calc(24 * var(--u)); position: relative; z-index: 32; }
.fc-tabs .sc-tabs { display: flex; padding: calc(6 * var(--u)) calc(8 * var(--u)); border-radius: calc(34 * var(--u)); }
.fc-tabs .sc-tabs button { flex: 1; width: auto; height: calc(56 * var(--u)); font-size: calc(24 * var(--u)); border-radius: calc(28 * var(--u)); }
.fc-tabs .sc-tabs button svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.fc-grid { display: grid; grid-template-columns: calc(743 * var(--u)) 1fr; gap: calc(22 * var(--u)); margin-top: calc(24 * var(--u)); }
.fc-cam { position: relative; height: calc(420 * var(--u)); border-radius: calc(30 * var(--u)); overflow: hidden; border: calc(4 * var(--u)) solid rgba(255,255,255,.95); background: radial-gradient(90% 90% at 50% 40%, #B9D4FF, #8FB3EE 70%, #7FA4E6); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-28 * var(--u)) rgba(60, 151, 190,.45); }
.fc-media { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.fc-overlay { pointer-events: none; }
.fc-bust { position: absolute; left: 0; right: 0; bottom: 0; top: calc(64 * var(--u)); }
.fc-badge { position: absolute; left: calc(18 * var(--u)); top: calc(16 * var(--u)); display: inline-flex; align-items: center; gap: calc(12 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(40, 76, 90,.35); backdrop-filter: blur(8px); color: #fff; font-size: calc(18 * var(--u)); z-index: 2; }
.fc-badge svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.fc-corners { position: absolute; left: 16%; right: 15%; top: 18%; bottom: 16%; z-index: 2; pointer-events: none; }
.fc-corners i { position: absolute; width: calc(34 * var(--u)); height: calc(34 * var(--u)); border: calc(5 * var(--u)) solid #8FF6FF; filter: drop-shadow(0 0 6px #5FF0FF); }
.fc-corners i:nth-child(1) { left: 0; top: 0; border-right: 0; border-bottom: 0; border-radius: 12px 0 0 0; } .fc-corners i:nth-child(2) { right: 0; top: 0; border-left: 0; border-bottom: 0; border-radius: 0 12px 0 0; }
.fc-corners i:nth-child(3) { left: 0; bottom: 0; border-right: 0; border-top: 0; border-radius: 0 0 0 12px; } .fc-corners i:nth-child(4) { right: 0; bottom: 0; border-left: 0; border-top: 0; border-radius: 0 0 12px 0; }
.fc-live, .fc-busy { position: absolute; left: 50%; bottom: calc(16 * var(--u)); transform: translateX(-50%); z-index: 3; padding: 8px 16px; border-radius: 999px; background: rgba(26, 47, 58,.65); color: #fff; font-size: 14px; font-weight: 600; backdrop-filter: blur(8px); white-space: nowrap; display: flex; align-items: center; gap: 8px; }
.fc-busy span { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255,255,255,.35); border-top-color: #fff; }
.fc-side { height: calc(420 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.82), rgba(248, 252, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(28 * var(--u)); padding: 0 calc(28 * var(--u)); }
.fc-pill { display: inline-flex; align-items: center; gap: calc(18 * var(--u)); height: calc(64 * var(--u)); padding: 0 calc(26 * var(--u)); border-radius: 999px; font-size: calc(24 * var(--u)); font-weight: 700; color: #12242E; }
.fc-pill svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.fc-pill.is-ok { background: linear-gradient(90deg, #DDF7EA, #E8FAF1); } .fc-pill.is-ok svg { color: #22B573; }
.fc-pill.is-idle { background: #ECF5FA; } .fc-pill.is-idle svg { color: #80A4B8; } .fc-pill.is-no { background: #FFE6EA; } .fc-pill.is-no svg { color: #E0435E; }
.fc-primary, .fc-ghost { display: flex; align-items: center; justify-content: center; gap: calc(26 * var(--u)); width: 100%; border-radius: calc(26 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 500; }
.fc-primary { height: calc(76 * var(--u)); color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.fc-ghost { height: calc(74 * var(--u)); color: #1B2F3A; background: rgba(255,255,255,.7); border: 2px solid #BBDFF5; }
.fc-primary svg, .fc-ghost svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); } .fc-primary:disabled, .fc-ghost:disabled { opacity: .55; }
.fc-err { font-size: 13px; font-weight: 700; color: #E0435E; text-align: center; }
.fc-warn { margin-top: calc(24 * var(--u)); height: calc(81 * var(--u)); border-radius: calc(32 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(22 * var(--u)); font-size: calc(32 * var(--u)); font-weight: 700; color: #12242E; background: linear-gradient(90deg, #E8F5FF, #FCE8F4 50%, #E9F6FF); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(40 * var(--u)) calc(-28 * var(--u)) rgba(190,70,140,.4); }
.fc-warn svg { width: calc(50 * var(--u)); height: calc(50 * var(--u)); color: #E5336A; }

.vc-hero { position: relative; margin-top: calc(34 * var(--u)); height: calc(227 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; }
.vc-hero-bg { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; background: linear-gradient(100deg, #EFF9FF 0%, #E6ECFF 45%, #CFE3FF 100%); } .vc-hero-bg svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.vc-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); }
.vc-hero-t { position: relative; z-index: 2; margin: 0; padding: calc(58 * var(--u)) 0 0 calc(54 * var(--u)); font-size: calc(36 * var(--u)); font-weight: 500; line-height: 1.32; color: #12242E; letter-spacing: -0.01em; }
.vc-robot { position: absolute; left: calc(620 * var(--u)); width: calc(430 * var(--u)); top: calc(-95 * var(--u)); bottom: 0; z-index: 3; }
.vc-tabs { margin-top: calc(20 * var(--u)); position: relative; z-index: 32; }
.vc-tabs .sc-tabs { display: inline-flex; padding: calc(5 * var(--u)) calc(6 * var(--u)); border-radius: calc(32 * var(--u)); }
.vc-tabs .sc-tabs button { width: calc(218 * var(--u)); height: calc(50 * var(--u)); font-size: calc(22 * var(--u)); border-radius: calc(24 * var(--u)); gap: calc(14 * var(--u)); }
.vc-tabs .sc-tabs button svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.vc-grid { display: grid; grid-template-columns: calc(762 * var(--u)) 1fr; gap: calc(24 * var(--u)); margin-top: calc(20 * var(--u)); }
.vc-card { border-radius: calc(32 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(248, 252, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.vc-rec { height: calc(367 * var(--u)); padding: calc(20 * var(--u)) calc(34 * var(--u)) 0; display: flex; flex-direction: column; align-items: center; }
.vc-status { display: flex; align-items: center; gap: calc(14 * var(--u)); font-size: calc(22 * var(--u)); font-weight: 700; color: #12242E; }
.vc-status i { width: calc(18 * var(--u)); height: calc(18 * var(--u)); border-radius: 50%; background: #C2DAE8; } .vc-status i.on { background: #FF6F8E; box-shadow: 0 0 0 4px rgba(255,111,142,.2); } .vc-status i.busy { background: #6CC9FF; }
.vc-wave { width: 100%; height: calc(118 * var(--u)); margin-top: calc(16 * var(--u)); }
.vc-mid { display: flex; align-items: center; gap: calc(22 * var(--u)); margin-top: calc(10 * var(--u)); }
.vc-big-wrap { position: relative; width: calc(90 * var(--u)); height: calc(90 * var(--u)); display: grid; place-items: center; border-radius: 50%; background: radial-gradient(closest-side, rgba(186, 229, 255,.55), rgba(186, 229, 255,0)); }
.vc-pulse { position: absolute; inset: calc(12 * var(--u)); border-radius: 50%; background: #9CDAFF; }
.vc-big { position: relative; width: calc(66 * var(--u)); height: calc(66 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: radial-gradient(circle at 35% 30%, #8BCDFF, #4BA8EA 60%, #3898D8); box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-8 * var(--u)) rgba(60, 154, 220,.8), 0 0 0 calc(6 * var(--u)) rgba(255,255,255,.75); }
.vc-big svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.vc-sq { display: block; width: calc(22 * var(--u)); height: calc(22 * var(--u)); border-radius: calc(5 * var(--u)); background: #fff; } .vc-sq.sm { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
.vc-spin { width: calc(26 * var(--u)); height: calc(26 * var(--u)); border-radius: 50%; border: 3px solid rgba(255,255,255,.4); border-top-color: #fff; }
.vc-time { min-width: calc(122 * var(--u)); height: calc(50 * var(--u)); display: grid; place-items: center; border-radius: 999px; background: rgba(255,255,255,.75); font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; font-variant-numeric: tabular-nums; }
.vc-btns { display: flex; gap: calc(30 * var(--u)); margin-top: calc(22 * var(--u)); }
.vc-primary, .vc-ghost { display: inline-flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); width: calc(274 * var(--u)); height: calc(57 * var(--u)); border-radius: calc(20 * var(--u)); font-size: calc(22 * var(--u)); font-weight: 500; }
.vc-primary { color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) rgba(63, 168, 227,.75); }
.vc-ghost { width: calc(277 * var(--u)); color: #1B2F3A; background: rgba(255,255,255,.85); border: 1.5px solid #E7F6FF; }
.vc-primary svg, .vc-ghost svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); } .vc-ghost:disabled, .vc-primary:disabled { opacity: .5; }
.vc-err { margin-top: 8px; font-size: 13px; font-weight: 700; color: #E0435E; text-align: center; }
.vc-bar { margin-top: calc(15 * var(--u)); height: calc(57 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); font-size: calc(18 * var(--u)); color: #1B2F3A; border-radius: calc(26 * var(--u)); }
.vc-bar span { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); } .vc-bar svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); } .vc-bar i { width: 1.5px; height: calc(26 * var(--u)); background: #D6E8F2; }
.vc-tr { position: relative; height: calc(439 * var(--u)); padding: calc(26 * var(--u)) calc(22 * var(--u)) 0 calc(24 * var(--u)); overflow: hidden; }
.vc-tr h3 { display: flex; align-items: center; gap: calc(14 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; margin: 0 0 calc(16 * var(--u)) calc(14 * var(--u)); } .vc-tr h3 svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
.vc-box { position: relative; z-index: 2; border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.92); border: 1.5px solid #fff; box-shadow: 0 calc(10 * var(--u)) calc(26 * var(--u)) calc(-18 * var(--u)) rgba(60, 146, 190,.4); padding: calc(18 * var(--u)) calc(26 * var(--u)); min-height: calc(105 * var(--u)); }
.vc-box textarea { width: 100%; border: 0; outline: 0; resize: none; background: transparent; font: inherit; font-size: calc(28 * var(--u)); font-weight: 500; color: #12242E; line-height: 1.35; }
.vc-box textarea::placeholder { color: #9FB4BF; font-size: calc(20 * var(--u)); font-weight: 400; }
.vc-an { display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; font-weight: 700; font-size: 14px; color: #3FA8E3; }
.vc-mic { position: absolute; left: 0; right: 0; bottom: 0; height: calc(290 * var(--u)); z-index: 1; }

.sc { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.sc-title { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(58 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: calc(-6 * var(--u)) 0 0 calc(19 * var(--u)); line-height: 1.1; }
.sc-tabsrow { display: flex; align-items: center; gap: calc(24 * var(--u)); margin-top: calc(40 * var(--u)); position: relative; z-index: 32; }
.sc-tabs { display: flex; gap: calc(8 * var(--u)); padding: calc(7 * var(--u)) calc(8 * var(--u)); border-radius: calc(44 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid #fff; box-shadow: 0 calc(18 * var(--u)) calc(40 * var(--u)) calc(-26 * var(--u)) rgba(60, 146, 190,.45), inset 0 1px 0 #fff; backdrop-filter: blur(14px); }
.sc-tabs button { position: relative; display: flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); width: calc(232 * var(--u)); height: calc(74 * var(--u)); border-radius: calc(30 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 500; color: #1B2F3A; transition: background .2s; }
.sc-tabs button:not(.is-on):hover { background: rgba(232, 247, 255,.8); }
.sc-tabs button.is-on { color: #fff; }
.sc-tabs button > svg, .sc-tabs button > span:not(.sc-tab-bg) { position: relative; z-index: 1; }
.sc-tabs button svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); }
.sc-tab-bg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.sc-signals { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 999px; background: rgba(255,255,255,.75); border: 1px solid #fff; font-size: 13px; }
.sc-signals button { padding: 4px 10px; border-radius: 999px; font-weight: 700; background: rgba(0,0,0,.04); color: #475B66; } .sc-signals button.is-on { background: #E6F5FF; color: #2F95CF; }
.sc-signals .sc-fuse { background: linear-gradient(180deg, #64C7FF, #3FA8E3); color: #fff; }
.sc-card { position: relative; margin-top: calc(33 * var(--u)); min-height: calc(574 * var(--u)); border-radius: calc(40 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.8), rgba(248, 252, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; display: grid; grid-template-columns: calc(745 * var(--u)) 1fr; }
.sc-card::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: radial-gradient(60% 70% at 85% 45%, rgba(207,227,255,.75), rgba(207,227,255,0)); }
.sc-left { position: relative; z-index: 2; padding: calc(46 * var(--u)) calc(30 * var(--u)) calc(40 * var(--u)) calc(41 * var(--u)); }
.sc-q { display: block; font-size: calc(40 * var(--u)); font-weight: 700; color: #12242E; letter-spacing: -0.015em; margin-bottom: calc(34 * var(--u)); }
.sc-area { display: block; width: calc(662 * var(--u)); height: calc(311 * var(--u)); resize: none; border-radius: calc(30 * var(--u)); border: 2px solid #BBE5FF; background: rgba(255,255,255,.92); padding: calc(24 * var(--u)) calc(26 * var(--u)); font: inherit; font-size: calc(26 * var(--u)); line-height: 1.45; color: #1B2F3A; outline: none; transition: border-color .2s, box-shadow .2s; box-shadow: inset 0 1px 3px rgba(60, 137, 180,.06); }
.sc-area:focus { border-color: #6CC9FF; box-shadow: 0 0 0 calc(5 * var(--u)) rgba(108, 201, 255,.15); }
.sc-area::placeholder { color: #9AAEB8; }
.sc-foot { display: flex; align-items: center; justify-content: space-between; width: calc(665 * var(--u)); margin-top: calc(24 * var(--u)); }
.sc-count { font-size: calc(24 * var(--u)); color: #687D88; font-variant-numeric: tabular-nums; margin-left: calc(6 * var(--u)); }
.sc-go { display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(69 * var(--u)); padding: 0 calc(42 * var(--u)) 0 calc(52 * var(--u)); border-radius: calc(24 * var(--u)); color: #fff; font-size: calc(30 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); }
.sc-go svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); } .sc-go:disabled { opacity: .55; cursor: not-allowed; }
.sc-ex { display: flex; flex-wrap: wrap; gap: 8px; margin-top: calc(16 * var(--u)); }
.sc-ex button { font-size: calc(15 * var(--u)); padding: calc(7 * var(--u)) calc(14 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.8); border: 1px solid #E0F0FA; color: #475B66; }
.sc-ex button:hover { border-color: #B8E5FF; color: #3FA8E3; }
.sc-legacy { max-width: calc(662 * var(--u)); }
.sc-stage { position: absolute; right: 0; width: calc(560 * var(--u)); top: calc(-160 * var(--u)); height: calc(640 * var(--u)); z-index: 3; }
.sc-lock-wrap { position: absolute; right: calc(102 * var(--u)); bottom: calc(36 * var(--u)); z-index: 4; }
.sc-lock { display: flex; align-items: center; gap: calc(12 * var(--u)); height: calc(54 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #E7F6FF; box-shadow: 0 calc(10 * var(--u)) calc(26 * var(--u)) calc(-18 * var(--u)) rgba(60, 146, 190,.45); font-size: calc(21 * var(--u)); color: #273B46; }
.sc-lock svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.sc-lock-pop { position: absolute; right: 0; bottom: calc(100% + 10px); width: 300px; padding: 14px 16px; font-size: 14px; line-height: 1.5; color: #3A505C; }

@media (max-width: 1023px) {
  .sc { --u: 1px; }
  .rs-back { height: 38px; font-size: 13.5px; padding: 0 12px; } .rs-back svg { width: 16px; height: 16px; }
  .rs-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 14px; }
  .rs-main { grid-template-columns: 1fr; min-height: 0; padding: 14px 16px 18px; border-radius: 26px; } .rs-gem { width: 100%; height: 200px; margin: 0; }
  .rs-info { padding: 0; text-align: center; } .rs-src { height: 32px; font-size: 13.5px; padding: 0 14px; } .rs-name { font-size: 34px; margin: 10px 0 4px; } .rs-sub { font-size: 15px; } .rs-why { font-size: 14px; } .rs-exp { font-size: 14px; text-align: left; }
  .rs-hr { margin: 16px 0 12px; } .rs-lab { font-size: 17px; margin-bottom: 8px; } .rs-seg button { width: 96px; height: 40px; font-size: 15px; }
  .rs-change-wrap { margin-top: 18px; } .rs-change { width: 100%; height: 52px; font-size: 17px; gap: 10px; } .rs-change svg { width: 22px; height: 22px; } .rs-change svg:last-child { width: 18px; }
  .rs-side { padding: 14px; gap: 8px; border-radius: 26px; } .rs-row { height: 58px; gap: 12px; padding: 0 14px 0 8px; border-radius: 18px; } .rs-row-ic { width: 46px; height: 40px; border-radius: 12px; } .rs-row-ic svg { width: 22px; height: 22px; } .rs-row-t { font-size: 17px; } .rs-row-v { font-size: 12.5px; } .rs-row-ch { width: 20px; height: 20px; }
  .rs-save, .rs-bot { height: 54px; font-size: 17px; border-radius: 18px; gap: 10px; } .rs-save { margin-top: 8px; } .rs-save svg, .rs-bot svg { width: 22px; height: 22px; }
  .rs-next { height: 120px; padding-left: 14px; border-radius: 26px; margin-top: 12px; } .rs-next-ic { width: 82px; height: 76px; border-radius: 20px; } .rs-vl { height: 40px; margin: 0 14px; } .rs-next-t { font-size: 21px; gap: 8px; max-width: 45%; } .rs-next-t svg { width: 20px; height: 20px; flex-shrink: 0; }
  .rs-robot { right: 0; width: 34%; top: -40px; }
  .cs-tabs { margin-top: 14px; } .cs-tabs .sc-tabs { display: flex; } .cs-tabs .sc-tabs button { flex: 1; width: auto; height: 46px; font-size: 15px; gap: 6px; } .cs-tabs .sc-tabs button svg { width: 20px; height: 20px; }
  .cs-card { height: auto; padding: 12px; border-radius: 26px; margin-top: 160px; }
  .cs-view { position: relative; left: 0; top: 0; width: 100%; height: auto; padding: 150px 12px 14px; border-radius: 20px; }
  .cs-corners { left: 14px; right: 14px; top: 14px; bottom: 14px; } .cs-corners i { width: 22px; height: 22px; border-width: 3px; }
  .cs-cam { left: 0; right: 0; width: auto; top: 6px; height: 150px; }
  .cs-dlg { position: relative; left: 0; top: 0; width: 100%; height: auto; padding: 20px 14px; border-radius: 24px; }
  .cs-ic { width: 60px; height: 46px; border-radius: 14px; } .cs-ic svg { width: 26px; height: 26px; }
  .cs-dlg h2 { font-size: 24px; margin: 8px 0 12px; } .cs-warn { height: auto; padding: 10px 14px; font-size: 13.5px; gap: 8px; border-radius: 16px; text-align: left; } .cs-warn svg { width: 22px; height: 22px; flex-shrink: 0; }
  .cs-dlg p { font-size: 14.5px; margin: 10px 0 16px; }
  .cs-btns { width: 100%; gap: 8px; } .cs-yes, .cs-no { flex: 1; width: auto; height: 50px; font-size: 16px; border-radius: 16px; gap: 8px; } .cs-yes svg, .cs-no svg { width: 20px; height: 20px; }
  .cs-robot { right: 0; left: 0; width: auto; top: -150px; height: 150px; }
  .sc-pill { font-size: 13px; padding: 3px 10px; margin-left: 8px; }
  .fc-hero { height: 130px; margin-top: 56px; border-radius: 26px; } .fc-hero-t { font-size: 18px; padding: 26px 0 0 18px; max-width: 60%; }
  .fc-robot { left: auto; right: 0; width: 42%; top: -54px; }
  .fc-tabs { margin-top: 14px; } .fc-tabs .sc-tabs button { height: 46px; font-size: 15px; gap: 6px; } .fc-tabs .sc-tabs button svg { width: 20px; height: 20px; }
  .fc-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; }
  .fc-cam { height: 300px; border-radius: 24px; border-width: 3px; } .fc-badge { font-size: 12.5px; height: 30px; padding: 0 12px; gap: 6px; } .fc-badge svg { width: 16px; height: 16px; } .fc-corners i { width: 26px; height: 26px; border-width: 4px; }
  .fc-side { height: auto; padding: 18px 14px; gap: 12px; border-radius: 24px; }
  .fc-pill { height: 46px; font-size: 15.5px; gap: 10px; padding: 0 16px; } .fc-pill svg { width: 22px; height: 22px; }
  .fc-primary, .fc-ghost { height: 54px; font-size: 17px; border-radius: 18px; gap: 12px; } .fc-primary svg, .fc-ghost svg { width: 24px; height: 24px; }
  .fc-warn { height: auto; padding: 14px 16px; font-size: 15.5px; gap: 10px; border-radius: 22px; } .fc-warn svg { width: 26px; height: 26px; flex-shrink: 0; }
  .vc-hero { height: 170px; margin-top: 60px; border-radius: 28px; } .vc-hero-t { font-size: 21px; font-weight: 600; padding: 34px 0 0 20px; max-width: 58%; }
  .vc-robot { left: auto; right: 0; width: 46%; top: -58px; }
  .vc-tabs { margin-top: 14px; } .vc-tabs .sc-tabs { display: flex; } .vc-tabs .sc-tabs button { flex: 1; width: auto; height: 46px; font-size: 15px; gap: 6px; } .vc-tabs .sc-tabs button svg { width: 20px; height: 20px; }
  .vc-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; }
  .vc-card { border-radius: 24px; } .vc-rec { height: auto; padding: 16px 14px 18px; } .vc-status { font-size: 16px; } .vc-wave { height: 80px; }
  .vc-big-wrap { width: 76px; height: 76px; } .vc-big { width: 58px; height: 58px; } .vc-big svg { width: 24px; height: 24px; } .vc-time { min-width: 96px; height: 42px; font-size: 21px; }
  .vc-btns { gap: 10px; width: 100%; } .vc-primary, .vc-ghost { width: auto; flex: 1; height: 50px; font-size: 15.5px; border-radius: 16px; gap: 8px; } .vc-primary svg, .vc-ghost svg { width: 18px; height: 18px; }
  .vc-bar { height: auto; padding: 12px; font-size: 13px; flex-wrap: wrap; gap: 8px; } .vc-bar svg { width: 17px; height: 17px; }
  .vc-tr { height: 380px; padding: 18px 14px 0; } .vc-tr h3 { font-size: 19px; margin-left: 4px; } .vc-tr h3 svg { width: 22px; height: 22px; }
  .vc-box { padding: 12px 14px; min-height: 80px; } .vc-box textarea { font-size: 18px; } .vc-box textarea::placeholder { font-size: 15px; } .vc-mic { height: 230px; }
  .sc-title { font-size: 30px; margin: 4px 0 0 2px; }
  .sc-tabsrow { flex-direction: column; align-items: stretch; gap: 10px; margin-top: 14px; }
  .sc-tabs { padding: 5px; border-radius: 22px; } .sc-tabs button { flex: 1; width: auto; height: 50px; font-size: 16px; gap: 8px; border-radius: 17px; } .sc-tabs button svg { width: 22px; height: 22px; }
  .sc-card { grid-template-columns: 1fr; margin-top: 210px; min-height: 0; border-radius: 28px; }
  .sc-stage { left: 0; right: 0; width: auto; top: -205px; height: 230px; }
  .sc-left { padding: 26px 16px 70px; }
  .sc-q { font-size: 24px; margin-bottom: 14px; }
  .sc-area, .sc-foot, .sc-legacy { width: 100%; max-width: none; } .sc-area { height: 170px; font-size: 16px; border-radius: 20px; padding: 14px 16px; }
  .sc-foot { margin-top: 14px; } .sc-count { font-size: 15px; }
  .sc-go { height: 52px; font-size: 18px; padding: 0 20px 0 24px; border-radius: 18px; gap: 8px; } .sc-go svg { width: 20px; height: 20px; }
  .sc-ex button { font-size: 13px; padding: 6px 12px; }
  .sc-lock-wrap { right: auto; left: 16px; bottom: 16px; } .sc-lock { height: 40px; font-size: 14px; padding: 0 14px; gap: 8px; } .sc-lock svg { width: 17px; height: 17px; }
  .sc-lock-pop { left: 0; right: auto; width: min(300px, 80vw); }
}
`
