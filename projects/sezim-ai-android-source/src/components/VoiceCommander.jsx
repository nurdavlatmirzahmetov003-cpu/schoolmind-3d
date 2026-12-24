// Жаһандық дауыспен басқару және ЖИ көмекші батырмасы (барлық 4 рөл + 6 ҚМЖ сабағы)
// Микрофоннан дыбыс қабылдап (Vertex AI native Kazakh audio + браузер SpeechRecognition),
// әрекет орындайды (бет ашу, сабақ қадамын ауыстыру, Python/калькулятор ашу) және қазақша TTS-пен жауап береді.
import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Volume2, VolumeX, Sparkles, X, Send, Navigation, Loader2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { speak, stopSpeaking, startRecording, browserRecognizer, onSpeaking } from '../lib/voice'
import { uiSound, chime } from '../lib/fx'

const QUICK_BY_ROLE = {
  student: [
    '8-сынып for циклі сабағын аш',
    'Тапсырмаларымды көрсет',
    'Бағаларымды аш',
    'Питомеціме өт',
  ],
  teacher: [
    'Баға журналын аш',
    'Қазір өтіп жатқан сабақты аш',
    '8-сынып сабағын аш',
    'Сыныпты басқаруды аш',
  ],
  parent: [
    'Баға журналын аш',
    'Оқушы әрекетін көрсет',
    'Хабарламаларды аш',
  ],
  admin: [
    'Баға журналын аш',
    'Оқушы әрекетін көрсет',
    'Хабарламаларды аш',
  ],
}

const QUICK_IN_LESSON = [
  'Осы тақырыпты қарапайым мысалмен түсіндір',
  'Келесі қадамға өт',
  'Python терминалын аш',
  'Калькуляторды аш',
  '2 минут тыныс алу',
]

export function executeVoiceAction(action) {
  if (!action || action.type === 'none') return false
  if (action.type === 'navigate' && action.hash) {
    location.hash = action.hash.replace(/^#/, '')
    return true
  }
  if (action.type === 'lesson_step' || action.type === 'open_tool') {
    window.dispatchEvent(new CustomEvent('ayala:voice-action', { detail: action }))
    return true
  }
  return false
}

export default function VoiceCommander({ route = 'home', inLesson = false }) {
  const { s, toast } = useApp()
  const role = s?.profile?.role || 'student'
  const [open, setOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(s?.settings?.voice !== false)
  const [liveText, setLiveText] = useState('')
  const [typed, setTyped] = useState('')
  const [lastResult, setLastResult] = useState(null)
  const [err, setErr] = useState('')
  const [bars, setBars] = useState(() => Array(14).fill(0.15))

  const recRef = useRef(null)
  const srRef = useRef(null)
  const barTimerRef = useRef(null)
  const liveTextRef = useRef('')

  useEffect(() => onSpeaking(setSpeaking), [])
  useEffect(() => () => {
    clearInterval(barTimerRef.current)
    try { recRef.current?.cancel?.() } catch { /* */ }
    try { srRef.current?.stop?.() } catch { /* */ }
  }, [])

  const submitVoice = async ({ audio, text }) => {
    setBusy(true); setErr('')
    const ctx = window.__ayalaLessonCtx || null
    try {
      const res = await api('/api/voice-command', {
        audio: audio || undefined,
        text: text || undefined,
        role,
        route,
        name: s?.profile?.name || 'Қолданушы',
        age: s?.profile?.age || 'teen',
        lessonId: ctx?.lessonId || undefined,
        lessonTopic: ctx?.topic || undefined,
        stageLabel: ctx?.stageLabel || undefined,
        stagePrompt: ctx?.stagePrompt || undefined,
        consentedCode: ctx?.consentedCode || undefined,
      })
      setLastResult(res)
      const acted = executeVoiceAction(res.action)
      if (acted) {
        chime('ok')
        if (res.action?.label) toast?.(`Орындалды: ${res.action.label}`, '🎙️', 'success')
      }
      if (autoSpeak && res.reply) {
        speak(res.reply, { voice: 'Sulafat', force: true })
      }
    } catch (e) {
      setErr(e?.message || 'Дауыс сұранысын өңдеу мүмкін болмады')
    } finally {
      setBusy(false)
    }
  }

  const startMic = async () => {
    setOpen(true); setErr(''); setLiveText(''); liveTextRef.current = ''
    stopSpeaking()
    try {
      const rec = await startRecording()
      recRef.current = rec
      setRecording(true)
      uiSound('open')
      barTimerRef.current = setInterval(() => {
        if (recRef.current?.getBars) setBars(recRef.current.getBars(14))
      }, 90)
      // Қосымша: браузер сөзді тани алса, тікелей мәтінін экранда көрсетеміз
      const sr = browserRecognizer((t) => { liveTextRef.current = t; setLiveText(t) })
      if (sr) {
        srRef.current = sr
        try { sr.start() } catch { /* */ }
      }
    } catch {
      // Микрофон болмаса — тек SpeechRecognition байқап көреміз
      const sr = browserRecognizer((t) => { liveTextRef.current = t; setLiveText(t) })
      if (sr) {
        srRef.current = sr
        setRecording(true)
        uiSound('open')
        try { sr.start() } catch { setRecording(false); setErr('Микрофонға рұқсат беріңіз.') }
      } else {
        setErr('Микрофонға рұқсат жоқ. Төменге мәтінмен де жазуға болады.')
      }
    }
  }

  const stopMic = async () => {
    clearInterval(barTimerRef.current)
    setBars(Array(14).fill(0.15))
    setRecording(false)
    uiSound('pop')
    try { srRef.current?.stop?.() } catch { /* */ }
    srRef.current = null
    const rec = recRef.current
    recRef.current = null
    const previewText = liveTextRef.current.trim()
    if (rec) {
      const out = await rec.stop()
      await submitVoice({ audio: out?.dataUrl, text: previewText || undefined })
    } else if (previewText) {
      await submitVoice({ text: previewText })
    }
  }

  const sendTyped = async (e) => {
    e?.preventDefault?.()
    const q = typed.trim()
    if (!q || busy) return
    setTyped('')
    await submitVoice({ text: q })
  }

  const chips = inLesson ? QUICK_IN_LESSON : (QUICK_BY_ROLE[role] || QUICK_BY_ROLE.student)

  return (
    <>
      <style>{VC_CSS}</style>
      <div className={`vc-wrap ${inLesson ? 'in-lesson' : ''}`}>
        {open && (
          <section className="vc-card" role="dialog" aria-label="Ayala дауыспен басқару">
            <header className="vc-head">
              <div className="vc-title">
                <span className="vc-ic"><Sparkles size={16} /></span>
                <div>
                  <b>Ayala Дауыс ЖИ</b>
                  <small>{inLesson ? 'Сабақ көмекшісі · дауыспен басқару' : 'Айтыңыз — ашып, түсіндіріп беремін'}</small>
                </div>
              </div>
              <div className="vc-hbtns">
                <button
                  type="button"
                  className={`vc-ib ${autoSpeak ? 'on' : ''}`}
                  onClick={() => { setAutoSpeak(v => !v); stopSpeaking() }}
                  aria-label={autoSpeak ? 'Дауыстап оқуды өшіру' : 'Дауыстап оқуды қосу'}
                  title={autoSpeak ? 'Авто-дауыс қосулы' : 'Авто-дауыс өшірулі'}
                >
                  {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button type="button" className="vc-ib" onClick={() => { stopSpeaking(); setOpen(false) }} aria-label="Жабу">
                  <X size={16} />
                </button>
              </div>
            </header>

            {/* Негізгі микрофон батырмасы */}
            <div className="vc-mic-area">
              <button
                type="button"
                className={`vc-mic ${recording ? 'rec' : ''}`}
                disabled={busy}
                onClick={recording ? stopMic : startMic}
                aria-label={recording ? 'Жазуды тоқтатып жіберу' : 'Дауыспен сөйлеу'}
              >
                {busy ? <Loader2 size={24} className="vc-spin" /> : recording ? <Square size={22} /> : <Mic size={24} />}
              </button>
              <div className="vc-mic-meta">
                <b>{recording ? 'Тыңдап тұрмын… Тоқтату үшін басыңыз' : busy ? 'ЖИ талдап жатыр…' : 'Басып, қазақша айтыңыз'}</b>
                {recording ? (
                  <div className="vc-bars" aria-hidden="true">
                    {bars.map((v, i) => <i key={i} style={{ height: `${Math.max(5, Math.round(v * 26))}px` }} />)}
                  </div>
                ) : (
                  <small>Мысалы: «8-сынып сабағын аш» немесе «for циклін түсіндір»</small>
                )}
                {liveText && <div className="vc-live">«{liveText}»</div>}
              </div>
            </div>

            {/* Жылдам командалар */}
            <div className="vc-chips">
              {chips.map(c => (
                <button key={c} type="button" disabled={busy || recording} onClick={() => submitVoice({ text: c })}>
                  {c}
                </button>
              ))}
            </div>

            {err && <div className="vc-err" role="alert">{err}</div>}

            {lastResult && (
              <div className="vc-res" aria-live="polite">
                {lastResult.transcript && <div className="vc-q"><b>Сіз:</b> {lastResult.transcript}</div>}
                <div className="vc-a">
                  <div className="vc-ah">
                    <b>Ayala AI</b>
                    <div className="vc-ah-r">
                      {lastResult.action && lastResult.action.type !== 'none' && (
                        <span className="vc-act"><Navigation size={11} /> {lastResult.action.label || 'Орындалды'}</span>
                      )}
                      <button
                        type="button"
                        className="vc-spk"
                        onClick={() => speaking ? stopSpeaking() : speak(lastResult.reply, { voice: 'Sulafat', force: true })}
                        aria-label={speaking ? 'Тоқтату' : 'Қайта тыңдау'}
                      >
                        {speaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      </button>
                    </div>
                  </div>
                  <p>{lastResult.reply}</p>
                </div>
              </div>
            )}

            <form className="vc-form" onSubmit={sendTyped}>
              <input
                value={typed}
                onChange={e => setTyped(e.target.value)}
                placeholder="Немесе команда/сұрақ жазыңыз…"
                aria-label="Дауыс көмекшісіне мәтінмен сұрау"
                disabled={busy || recording}
              />
              <button type="submit" disabled={busy || recording || !typed.trim()} aria-label="Жіберу">
                <Send size={15} />
              </button>
            </form>
          </section>
        )}

        <button
          type="button"
          className={`vc-fab ${recording ? 'rec' : ''} ${speaking ? 'spk' : ''}`}
          onClick={() => {
            if (recording) stopMic()
            else if (!open) { setOpen(true); uiSound('open') }
            else setOpen(false)
          }}
          aria-label="Дауыспен басқару (Ayala AI)"
          title="Дауыспен басқару (Ayala AI)"
        >
          {recording ? <Square size={19} /> : <Mic size={20} />}
          <span>{recording ? 'Тоқтату' : speaking ? 'Сөйлеп тұр…' : 'Дауыс ЖИ'}</span>
        </button>
      </div>
    </>
  )
}

const VC_CSS = `
.vc-wrap { position: fixed; right: 18px; bottom: 20px; z-index: 65; display: flex; flex-direction: column; align-items: flex-end; gap: 10px; font-family: var(--ff-text); }
@media (max-width: 1023px) { .vc-wrap:not(.in-lesson) { bottom: calc(82px + env(safe-area-inset-bottom)); right: 14px; } }
@media (max-width: 1023px) { .vc-wrap.in-lesson { bottom: calc(74px + env(safe-area-inset-bottom)); right: 12px; } }
.vc-fab { display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 18px; border-radius: 999px; border: 0; color: #fff; font-weight: 800; font-size: 14.5px; background: linear-gradient(135deg, #1673D6 0%, #2B9BF4 60%, #4CC8FF 100%); box-shadow: 0 14px 30px -10px rgba(22, 115, 214, .75), 0 0 0 2px rgba(255,255,255,.85); transition: transform .18s, box-shadow .18s; }
.vc-fab:hover { transform: translateY(-2px); box-shadow: 0 18px 34px -10px rgba(22, 115, 214, .85), 0 0 0 2px #fff; }
.vc-fab.rec { background: linear-gradient(135deg, #DC2626, #F97316); animation: vcPulse 1.2s infinite; }
.vc-fab.spk { background: linear-gradient(135deg, #0F764A, #24B47E); }
@keyframes vcPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, .5); } 50% { box-shadow: 0 0 0 10px rgba(220, 38, 38, 0); } }
.vc-card { width: min(370px, calc(100vw - 28px)); border-radius: 24px; background: #FFFFFF; border: 1.5px solid #B6D8F6; box-shadow: 0 24px 54px -16px rgba(14, 42, 68, .42); padding: 14px; display: grid; gap: 11px; color: #0F2537; }
.vc-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.vc-title { display: flex; align-items: center; gap: 10px; min-width: 0; }
.vc-ic { width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, #1673D6, #4CC8FF); flex: none; }
.vc-title b { display: block; font-size: 14.5px; font-weight: 800; line-height: 1.2; }
.vc-title small { display: block; font-size: 11.5px; color: #526B80; }
.vc-hbtns { display: flex; gap: 6px; }
.vc-ib { width: 32px; height: 32px; border-radius: 10px; border: 1px solid #D2E4F5; background: #F6FAFF; color: #2B455B; display: grid; place-items: center; }
.vc-ib.on { background: #E3F3FF; border-color: #7AC9F8; color: #0F5BB0; }
.vc-mic-area { display: flex; align-items: center; gap: 12px; padding: 11px; border-radius: 18px; background: linear-gradient(135deg, #F0F8FF, #E6F4FF); border: 1px solid #C8E3FA; }
.vc-mic { width: 54px; height: 54px; border-radius: 50%; border: 0; flex: none; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, #1673D6, #34B0FF); box-shadow: 0 10px 22px -8px rgba(22, 115, 214, .7); }
.vc-mic.rec { background: linear-gradient(135deg, #DC2626, #EF4444); animation: vcPulse 1.1s infinite; }
.vc-spin { animation: vcSpin 1s linear infinite; }
@keyframes vcSpin { to { transform: rotate(360deg); } }
.vc-mic-meta { min-width: 0; flex: 1; }
.vc-mic-meta b { display: block; font-size: 13.5px; font-weight: 800; color: #0F2537; }
.vc-mic-meta small { display: block; font-size: 11.5px; color: #526B80; margin-top: 2px; line-height: 1.3; }
.vc-bars { display: flex; align-items: center; gap: 3px; height: 28px; margin-top: 4px; }
.vc-bars i { width: 4px; border-radius: 99px; background: #1673D6; transition: height .08s linear; }
.vc-live { margin-top: 4px; font-size: 12.5px; font-weight: 700; color: #0F5BB0; }
.vc-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.vc-chips button { padding: 5px 10px; border-radius: 999px; border: 1px solid #C8E2F8; background: #F6FAFF; color: #163754; font-size: 11.5px; font-weight: 700; text-align: left; }
.vc-chips button:hover { border-color: #1673D6; background: #E3F3FF; }
.vc-err { padding: 8px 10px; border-radius: 12px; background: #FDECEF; border: 1px solid #F5B8C2; color: #9F1239; font-size: 12px; font-weight: 700; }
.vc-res { display: grid; gap: 6px; padding: 10px; border-radius: 14px; background: #F8FBFF; border: 1px solid #D2E4F5; font-size: 12.5px; }
.vc-q { color: #2B455B; }
.vc-a p { margin: 4px 0 0; line-height: 1.45; color: #0F2537; }
.vc-ah { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.vc-ah-r { display: flex; align-items: center; gap: 6px; }
.vc-act { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: #E4F8EE; color: #0F764A; font-size: 11px; font-weight: 800; }
.vc-spk { width: 28px; height: 28px; border-radius: 8px; border: 1px solid #C8E2F8; background: #fff; color: #1673D6; display: grid; place-items: center; }
.vc-form { display: flex; gap: 6px; }
.vc-form input { flex: 1; height: 38px; padding: 0 12px; border-radius: 12px; border: 1.5px solid #D2E4F5; font-size: 13px; background: #fff; color: #0F2537; }
.vc-form button { width: 38px; height: 38px; border-radius: 12px; border: 0; background: #1673D6; color: #fff; display: grid; place-items: center; flex: none; }
.vc-form button:disabled { opacity: .5; }
`
