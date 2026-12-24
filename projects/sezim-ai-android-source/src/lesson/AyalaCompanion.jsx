// 09-кезең: Сабақ ішіндегі Ayala көмекшісі, питомец және 5 эмоциялық/оқу қолдау қызметі.
// - Тек оқушы сабақ экранында (мұғалім проекторы мен басқа рөлдерде КӨРСЕТІЛМЕЙДІ)
// - Мәтінге басымдық береді; ашылғанда камера немесе микрофонды ЕШҚАШАН автоматты қоспайды
// - Барлық 5 қызмет оқушының Python кодын, жауап жобасын және сабақ таймерін сақтайды, бағаны төмендетпейді
// - prefers-reduced-motion режимінде толық статикалық жұмыс істейді; офлайн кезінде де тоқтамайды

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Sparkles, Heart, Wind, Lightbulb, Users, ShieldAlert, Play, Pause, RotateCcw,
  Volume2, VolumeX, Mic, Square, Send, CheckCircle2, Lock, ArrowLeft, Eye, HandHeart, WifiOff,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { liveApi } from '../lib/liveApi'
import { api, API_BASE } from '../lib/api'
import { speak, stopSpeaking, startRecording, browserRecognizer, prewarm } from '../lib/voice'
import { executeVoiceAction } from '../components/VoiceCommander'
import { uiSound, chime } from '../lib/fx'

const MODES = [
  { id: 'bilgir', name: 'Білгір', role: 'Оқу бағыты', icon: Sparkles, desc: 'Тапсырма, ұғым және Python коды бойынша қадамдық бағыт.' },
  { id: 'sezim', name: 'Сезім', role: 'Қолдау тексерісі', icon: Heart, desc: 'Көңіл күйді байыппен тыңдап, ыңғайлы келесі қадам ұсынады.' },
  { id: 'sergek', name: 'Сергек', role: 'Қимыл & сергіту', icon: Wind, desc: 'Көзге және тынысқа арналған 2 минуттық жеңіл үзіліс.' },
]

const SERVICES = [
  { id: 'reset', label: '2 минут тыныс алу', icon: Wind },
  { id: 'mood_step', label: 'Сергіп алайық', icon: Heart },
  { id: 'solve_together', label: 'Тапсырманы бірге талдайық', icon: Users },
  { id: 'hint_ladder', label: 'Кішкентай қадамнан бастайық', icon: Lightbulb },
  { id: 'adult', label: 'Мұғалімнен көмек сұрау', icon: ShieldAlert },
]

const QUICK_INTENTS = [
  { id: 'stuck', label: 'Қиналдым', mode: 'bilgir', service: 'hint_ladder', text: 'Осы тапсырмада тоқтап қалдым, кішкентай бағыт берші.' },
  { id: 'confused', label: 'Шатастым', mode: 'bilgir', service: 'hint_ladder', text: 'Ұғымды сәл шатастырып алдым, қарапайым түсіндірші.' },
  { id: 'tired', label: 'Шаршадым', mode: 'sergek', service: 'reset', text: 'Сәл шаршадым, 2 минут тынығып алайын.' },
  { id: 'upset', label: 'Көңілім түсті', mode: 'sezim', service: 'mood_step', text: 'Көңіл күйім төмен, жеңілірек қадамнан бастайықшы.' },
  { id: 'ready', label: 'Жалғастыруға дайынмын', mode: 'bilgir', service: null, text: 'Жалғастыруға дайынмын!' },
  { id: 'adult', label: 'Ересек адам керек', mode: 'sezim', service: 'adult', text: 'Маған сенімді ересек адаммен сөйлесу керек.' },
]

const PET_POSES = {
  idle: { face: '🤖', label: 'Айла тыныш күйде жаныңда тұр' },
  listening: { face: '🎧', label: 'Айла сені мұқият тыңдап тұр' },
  explaining: { face: '💡', label: 'Айла қадамдап түсіндіріп тұр' },
  resting: { face: '🌿', label: 'Айла сенімен бірге тынығып, терең тыныс алып тұр' },
  celebrating: { face: '🌟', label: 'Айла сенің талпынысыңа қуанып тұр' },
}

function fmt2(sec) {
  const m = Math.floor(sec / 60), s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function AyalaCompanion({
  plan,
  stage,
  draft,
  online = true,
  isVisible = true,
  onJumpStage,
  onOpenTool,
  onReturnToTask,
}) {
  const { s: app, toast } = useApp()
  const petName = app?.pet?.name || 'Айла'

  const [mode, setMode] = useState('bilgir')
  const [pose, setPose] = useState('idle')
  const [activeService, setActiveService] = useState(null) // null | reset | mood_step | hint_ladder | solve_together | adult

  // Мәтіндік + дауыстық ЖИ чат (офлайн кезінде де жұмыс істейді)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(app?.settings?.voice !== false)
  const [recording, setRecording] = useState(false)
  const recRef = useRef(null)
  const srRef = useRef(null)
  const liveVoiceText = useRef('')
  const [messages, setMessages] = useState(() => [{
    id: 'm0',
    from: 'bot',
    who: 'Білгір · ЖИ',
    text: `Сәлем! Қазір «${plan.topic}» сабағының «${stage?.label || ''}» кезеңіндеміз. Дауыспен немесе мәтінмен сұрақ қой — тақырыпты түсіндіремін, Python/калькулятор ашып беремін немесе 2 минут тынығу жасаймыз!`,
  }])

  // 1-қызмет: 2 минуттық тынығу (Two-Minute Reset)
  const [resetSec, setResetSec] = useState(120)
  const [resetOn, setResetOn] = useState(false)
  const [resetStyle, setResetStyle] = useState('breathing') // breathing | eye_rest

  // 2-қызмет: Көңіл күйден келесі қадамға (Mood-to-Next-Step)
  const [moodChoice, setMoodChoice] = useState('example') // example | warmup | checkin | keep_pace
  const [moodApplied, setMoodApplied] = useState('')

  // 3-қызмет: Бағыт баспалдағы және код тәлімгері (Hint Ladder & Debug Coach)
  const [hintLvl, setHintLvl] = useState(1)
  const [consentCode, setConsentCode] = useState(false)
  const [coachTip, setCoachTip] = useState('')

  // 4-қызмет: Бірге шешейік (Solve Together)
  const [pairData, setPairData] = useState({ classmates: [], invites: [] })
  const [pairPeer, setPairPeer] = useState('')
  const [pairKind, setPairKind] = useState('topic_practice')
  const [pairMsg, setPairMsg] = useState('')

  // 5-қызмет: Сенімді ересекке жүгіну (Ask a Trusted Adult)
  const [recipients, setRecipients] = useState([
    { id: 'teacher-gulnaz', role: 'teacher', label: 'Пән мұғалімі · Гүлназ Серік', availability: 'Сабақ уақытында 08:30–17:30' },
    { id: 'counselor-aigul', role: 'counselor', label: 'Мектеп психологы · Айгүл Маратқызы', availability: 'Дс–Жм 09:00–17:00 · құпия кеңес' },
    { id: 'parent-gulmira', role: 'parent', label: 'Ата-ана / Заңды өкіл', availability: 'Отбасылық қолдау' },
  ])
  const [adultRole, setAdultRole] = useState('counselor')
  const [adultNote, setAdultNote] = useState('')
  const [shareTopic, setShareTopic] = useState(true)
  const [shareMoodOpt, setShareMoodOpt] = useState(false)
  const [adultReceipt, setAdultReceipt] = useState(null)

  // 2 минуттық таймер (тек көрініп тұрғанда жүреді)
  useEffect(() => {
    if (!resetOn || !isVisible) return
    const id = setInterval(() => {
      setResetSec(v => {
        if (v <= 1) {
          setResetOn(false)
          setPose('celebrating')
          return 0
        }
        return v - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [resetOn, isVisible])

  useEffect(() => {
    const onSvc = (ev) => {
      if (ev?.detail) { setActiveService(ev.detail); if (ev.detail === 'reset') setPose('resting') }
    }
    window.addEventListener('ayala:companion-service', onSvc)
    return () => {
      window.removeEventListener('ayala:companion-service', onSvc)
      stopSpeaking()
      try { recRef.current?.cancel?.() } catch { /* */ }
      try { srRef.current?.stop?.() } catch { /* */ }
    }
  }, [])

  const loadPairAndSupport = useCallback(async () => {
    if (!online) return
    try {
      const p = await liveApi(`/api/companion/pair-list?lessonId=${encodeURIComponent(plan.lessonId)}`, null, { profile: app?.profile })
      setPairData({ classmates: p.classmates || [], invites: p.invites || [] })
      if (!pairPeer && p.classmates?.length) setPairPeer(p.classmates[0].id)
    } catch { /* офлайн немесе демо */ }
    try {
      const s = await liveApi('/api/companion/support-requests', null, { profile: app?.profile })
      if (s.recipients?.length) setRecipients(s.recipients)
    } catch { /* офлайн */ }
  }, [online, plan.lessonId, app?.profile, pairPeer])

  useEffect(() => {
    if (activeService === 'solve_together' || activeService === 'adult') loadPairAndSupport()
  }, [activeService, loadPairAndSupport])

  const sendChat = async (textOverride, modeOverride) => {
    const text = String(textOverride ?? input).trim()
    if (!text) return
    const m = modeOverride || mode
    setInput('')
    setPose('listening')
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, from: 'user', who: 'Сен', text }])
    setBusy(true)

    const localFallback = () => {
      const hint = plan.assistantHints?.[Math.max(0, Math.min(2, hintLvl - 1))]
      if (m === 'sergek') {
        return { assistantName: 'Сергек', pose: 'resting', reply: 'Офлайн күйде де 2 минуттық тынығу қолжетімді: 4-4-4 тыныс жаттығуын жасап, сосын тапсырмаға ораламыз!' }
      }
      if (m === 'sezim') {
        return { assistantName: 'Сезім', pose: 'listening', reply: 'Сезіміңді бөліскенің дұрыс. Өзіңді асықтырма — «Көңіл күй → қадам» арқылы кішкентай 1 қадам таңдап көрейік.' }
      }
      return {
        assistantName: 'Білгір (офлайн)',
        pose: 'explaining',
        reply: `${hint ? `${hint.title}: ${hint.text}` : 'Тапсырманы шағын қадамдарға бөліп қарастыр.'}${consentCode && draft?.pyCode ? ' Кодыңда цикл шекарасы мен шегіністерді (4 бос орын) тексеріп көр.' : ''}`,
      }
    }

    const botMsgId = `b-${Date.now()}`
    let botWho = m === 'sergek' ? 'Сергек' : m === 'sezim' ? 'Сезім' : 'Білгір'
    let fullReply = ''
    let prewarmed = false
    try {
      if (!online) {
        const ans = localFallback()
        setPose(ans.pose || 'explaining')
        setMessages(prev => [...prev, { id: botMsgId, from: 'bot', who: ans.assistantName || botWho, text: ans.reply }])
        if (activeService === 'hint_ladder') setCoachTip(ans.reply)
        if (autoSpeak && ans.reply) speak(ans.reply, { voice: 'Sulafat', force: true })
      } else {
        setMessages(prev => [...prev, { id: botMsgId, from: 'bot', who: botWho, text: '…' }])
        const res = await fetch(API_BASE + '/api/companion/assist/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: m,
            lessonId: plan.lessonId,
            hintLevel: hintLvl,
            userText: text,
            stageLabel: stage?.label || '',
            stagePrompt: stage?.learnerPrompt || '',
            name: app?.profile?.name || 'Оқушы',
            consentedCode: consentCode ? (draft?.pyCode || '').slice(0, 800) : '',
          }),
        })
        if (!res.ok || !res.body) throw new Error('stream')
        const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          let idx
          while ((idx = buf.indexOf('\n\n')) >= 0) {
            const chunk = buf.slice(0, idx).trim(); buf = buf.slice(idx + 2)
            if (!chunk.startsWith('data:')) continue
            try {
              const ev = JSON.parse(chunk.slice(5))
              if (ev.type === 'meta') {
                if (ev.assistantName) botWho = ev.assistantName
                setPose(ev.pose || 'explaining')
              } else if (ev.type === 'delta' && ev.text) {
                fullReply += ev.text
                setMessages(prev => prev.map(x => (x.id === botMsgId ? { ...x, who: botWho, text: fullReply } : x)))
                if (autoSpeak && !prewarmed && fullReply.length > 35 && /[.!?…]/.test(fullReply)) {
                  prewarmed = true
                  const firstSent = fullReply.match(/^[^.!?…]+[.!?…]/)?.[0]
                  if (firstSent) prewarm(firstSent, 'Sulafat')
                }
              }
            } catch { /* */ }
          }
        }
        if (!fullReply) throw new Error('empty')
        if (activeService === 'hint_ladder') setCoachTip(fullReply)
        if (autoSpeak && fullReply) speak(fullReply, { voice: 'Sulafat', force: true })
      }
    } catch {
      const fb = localFallback()
      setPose(fb.pose)
      setMessages(prev => {
        const has = prev.some(x => x.id === botMsgId)
        return has
          ? prev.map(x => (x.id === botMsgId ? { ...x, who: fb.assistantName, text: fb.reply } : x))
          : [...prev, { id: botMsgId, from: 'bot', who: fb.assistantName, text: fb.reply }]
      })
      if (activeService === 'hint_ladder') setCoachTip(fb.reply)
      if (autoSpeak && fb.reply) speak(fb.reply, { voice: 'Sulafat', force: true })
    } finally {
      setBusy(false)
    }
  }

  const toggleVoiceCommand = async () => {
    if (recording) {
      setRecording(false)
      uiSound('pop')
      try { srRef.current?.stop?.() } catch { /* */ }
      srRef.current = null
      const rec = recRef.current
      recRef.current = null
      const preview = liveVoiceText.current.trim()
      setBusy(true); setPose('listening')
      try {
        let audioData = null
        if (rec) {
          const out = await rec.stop()
          audioData = out?.dataUrl || null
        }
        if (!audioData && !preview) { setBusy(false); return }
        const res = await api('/api/voice-command', {
          audio: audioData || undefined,
          text: preview || undefined,
          role: app?.profile?.role || 'student',
          route: `lessons/${plan.lessonId}/class`,
          lessonId: plan.lessonId,
          stageLabel: stage?.label || '',
          stagePrompt: stage?.learnerPrompt || '',
          consentedCode: consentCode ? (draft?.pyCode || '').slice(0, 800) : '',
          name: app?.profile?.name || 'Оқушы',
          age: plan.ageBand || 'teen',
        })
        if (res.transcript) setMessages(prev => [...prev, { id: `u-${Date.now()}`, from: 'user', who: '🎙️ Сен', text: res.transcript }])
        setMessages(prev => [...prev, { id: `b-${Date.now()}`, from: 'bot', who: 'Ayala ЖИ', text: res.reply }])
        setPose('explaining')
        if (res.action && res.action.type !== 'none') {
          if (res.action.type === 'open_tool' && res.action.tool === 'reset') {
            setActiveService('reset'); setPose('resting')
          } else {
            executeVoiceAction(res.action)
          }
          chime('ok')
        }
        if (res.reply) speak(res.reply, { voice: 'Sulafat', force: true })
      } catch (e) {
        toast?.(e?.message || 'Дауысты өңдеу мүмкін болмады', '🎙️', 'error')
      } finally {
        setBusy(false)
      }
      return
    }
    stopSpeaking()
    liveVoiceText.current = ''
    try {
      const rec = await startRecording()
      recRef.current = rec
      setRecording(true); setPose('listening'); uiSound('open')
      const sr = browserRecognizer((t) => { liveVoiceText.current = t; setInput(t) })
      if (sr) { srRef.current = sr; try { sr.start() } catch { /* */ } }
    } catch {
      const sr = browserRecognizer((t) => { liveVoiceText.current = t; setInput(t) })
      if (sr) {
        srRef.current = sr; setRecording(true); setPose('listening'); uiSound('open')
        try { sr.start() } catch { setRecording(false); toast?.('Микрофонға рұқсат беріңіз', '🎙️', 'error') }
      } else {
        toast?.('Микрофон қолжетімсіз. Сұрақты мәтінмен жазып көр.', '🎙️', 'error')
      }
    }
  }

  const triggerQuickIntent = (q) => {
    uiSound('tap')
    setMode(q.mode)
    if (q.service) {
      setActiveService(q.service)
      if (q.service === 'reset') setPose('resting')
    }
    if (q.id === 'ready') {
      setPose('celebrating')
      setActiveService(null)
    }
    sendChat(q.text, q.mode)
  }

  const applyMoodStep = () => {
    uiSound('tap')
    if (moodChoice === 'example') {
      const idx = plan.stages.findIndex(st => st.id === 'example')
      if (idx >= 0 && onJumpStage) onJumpStage(idx)
      setMoodApplied('Дайын мысал кезеңі ашылды. Оқу мақсаты мен бағалау ережесі өзгермейді.')
    } else if (moodChoice === 'warmup') {
      setActiveService('hint_ladder')
      setHintLvl(1)
      setMoodApplied('1-деңгейлі жеңіл бағыт ашылды — алғашқы шағын қадамнан бастаймыз.')
    } else if (moodChoice === 'checkin') {
      setActiveService('reset')
      setPose('resting')
      setMoodApplied('2 минуттық тынығуға көштік — қалаған сәтте орала аласың.')
    } else {
      setActiveService(null)
      setPose('celebrating')
      setMoodApplied('Қазіргі қарқынмен жалғастырамыз!')
      onReturnToTask?.()
    }
  }

  const runDebugCoach = async () => {
    uiSound('tap')
    await sendChat(
      consentCode && draft?.pyCode
        ? 'Менің Python кодымдағы қатені табуға бағыт берші (дайын жауапсыз).'
        : `${plan.topic} бойынша ${hintLvl}-деңгейлі бағыт берші.`,
      'bilgir',
    )
  }

  const sendPairInvite = async () => {
    if (!pairPeer) return
    setBusy(true)
    try {
      const r = await liveApi('/api/companion/pair-invite', {
        toStudentId: pairPeer,
        lessonId: plan.lessonId,
        activityKind: pairKind,
      }, { profile: app?.profile })
      setPairMsg(`Бейтарап шақыру жіберілді: «${r.invite.neutralMessage}»`)
      chime('ok')
      loadPairAndSupport()
    } catch (e) {
      setPairMsg(e.message || 'Офлайн күйде жеке орындауға көшуге болады.')
    } finally { setBusy(false) }
  }

  const respondInvite = async (inviteId, decision) => {
    setBusy(true)
    try {
      await liveApi('/api/companion/pair-respond', { inviteId, decision }, { profile: app?.profile })
      setPairMsg(
        decision === 'accepted'
          ? 'Жұптық шақыру қабылданды! Бірге талқылап, сосын негізгі тапсырманы жалғастыр.'
          : decision === 'declined'
            ? 'Шақыру сыпайы түрде қабылданбады — жеке қарқыныңмен жалғастыра бер.'
            : 'Жеке орындау нұсқасы таңдалды.',
      )
      uiSound('tap')
      loadPairAndSupport()
    } catch (e) {
      setPairMsg(e.message)
    } finally { setBusy(false) }
  }

  const sendSupportRequest = async () => {
    if (adultNote.trim().length < 4) {
      toast?.('Қысқаша немен көмектесу керегін жаз (кемінде 4 таңба)', '⚠️', 'error')
      return
    }
    setBusy(true)
    try {
      const r = await liveApi('/api/companion/support-request', {
        recipientRole: adultRole,
        note: adultNote.trim(),
        shareLessonTopic: shareTopic,
        shareMood: shareMoodOpt,
        lessonId: plan.lessonId,
        mood: draft?.moodStart || '',
      }, { profile: app?.profile })
      setAdultReceipt({ ...r.request, honestNotice: r.honestNotice })
      setAdultNote('')
      chime('ok')
    } catch (e) {
      setAdultReceipt({
        offlineFallback: true,
        deliveryLabel: 'Желі қолжетімсіз — тікелей ересекке жүгін',
        honestNotice: e.message || 'Қазір серверге жеткізу мүмкін болмады. Жаныңдағы мұғалімге, ата-анаңа немесе 111 / 150 нөміріне тікелей хабарлас.',
      })
    } finally { setBusy(false) }
  }

  const activeMode = MODES.find(m => m.id === mode) || MODES[0]
  const petMeta = PET_POSES[pose] || PET_POSES.idle

  return (
    <section className={`ac ${!isVisible ? 'is-paused' : ''}`} aria-label="Ayala көмекшісі және питомец">
      <style>{CSS}</style>

      {/* Жоғарғы бөлік: Питомец + Ассистент режимі */}
      <div className="ac-top">
        <div className="ac-pet" role="img" aria-label={petMeta.label}>
          <span className={`ac-pet-bob pose-${pose}`} aria-hidden="true">{petMeta.face}</span>
          <div>
            <b>{petName} · {activeMode.name}</b>
            <small>{activeMode.role} · {plan.code}</small>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`ac-btn sm ${autoSpeak ? 'pri' : ''}`}
            onClick={() => { setAutoSpeak(v => !v); stopSpeaking(); uiSound('toggle') }}
            aria-label={autoSpeak ? 'Авто-дауысты өшіру' : 'Авто-дауысты қосу'}
            title="Жауапты қазақша дауыстап оқу"
          >
            {autoSpeak ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span>{autoSpeak ? 'Дауыс' : 'Үнсіз'}</span>
          </button>
          {!online && <span className="ac-off"><WifiOff size={12} />Офлайн</span>}
        </div>
      </div>

      {/* Тақырыпқа сай жылдам ЖИ көмек батырмалары */}
      <div className="ac-ai-bar" aria-label="Сабаққа сай ЖИ көмегі">
        <button type="button" disabled={busy} onClick={() => sendChat(`«${plan.topic}» тақырыбын қарапайым өмірлік мысалмен түсіндіріп берші.`, 'bilgir')}>
          ✨ Тақырыпты түсіндір
        </button>
        <button type="button" disabled={busy} onClick={() => sendChat(`«${plan.topic}» бойынша 1 қысқа мысал және келесі шағын қадам көрсетші.`, 'bilgir')}>
          💡 Мысал көрсет
        </button>
        <button type="button" disabled={busy} onClick={() => sendChat(`«${plan.topic}» тақырыбы бойынша маған 1 тексеру сұрағын қойшы (жауабын айтпа).`, 'bilgir')}>
          🧠 Өзімді тексер
        </button>
      </div>

      {/* 3 көмекшіні қолмен ауыстыру (Білгір / Сезім / Сергек) */}
      <div className="ac-modes" role="tablist" aria-label="Көмекші режимін таңдау">
        {MODES.map(m => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            className={`ac-mode ${mode === m.id ? 'on' : ''}`}
            onClick={() => { uiSound('tap'); setMode(m.id); setPose(m.id === 'sergek' ? 'resting' : m.id === 'sezim' ? 'listening' : 'idle') }}
          >
            <m.icon size={13} /><span>{m.name}</span>
          </button>
        ))}
      </div>

      {/* Жылдам ниет чиптері (оқушы өзі айтады — бет-әлпет не қатеден болжанбайды!) */}
      <div className="ac-intents" aria-label="Қазіргі күйіңді таңда">
        {QUICK_INTENTS.map(q => (
          <button key={q.id} type="button" className="ac-chip" onClick={() => triggerQuickIntent(q)}>
            {q.label}
          </button>
        ))}
      </div>

      {/* 5 нақты қолдау қызметі */}
      <div className="ac-svcs" role="group" aria-label="Бес қолдау қызметі">
        {SERVICES.map(sv => (
          <button
            key={sv.id}
            type="button"
            data-service-btn={sv.id}
            className={`ac-svc ${activeService === sv.id ? 'on' : ''}`}
            onClick={() => { uiSound('tap'); setActiveService(cur => cur === sv.id ? null : sv.id) }}
          >
            <sv.icon size={13} /><span>{sv.label}</span>
          </button>
        ))}
      </div>

      {/* --- 1-ҚЫЗМЕТ: 2 минуттық тынығу (Two-Minute Reset) --- */}
      {activeService === 'reset' && (
        <div className="ac-panel" data-service-panel="reset">
          <div className="ac-ph">
            <b>🌿 2 минуттық тынығу</b>
            <span className="ac-timer">{fmt2(resetSec)}</span>
          </div>
          <div className="ac-seg">
            <button type="button" className={resetStyle === 'breathing' ? 'on' : ''} onClick={() => setResetStyle('breathing')}>Отырып тыныс алу</button>
            <button type="button" className={resetStyle === 'eye_rest' ? 'on' : ''} onClick={() => setResetStyle('eye_rest')}>Көзді демалдыру</button>
          </div>
          <div className="ac-prog"><i style={{ width: `${Math.round(((120 - resetSec) / 120) * 100)}%` }} /></div>
          {resetStyle === 'breathing' ? (
            <p className="ac-p">Арқаңды түзеп отыр: 4 секунд мұрынмен терең дем ал → 4 секунд ұста → 4 секунд баяу шығар. Кодың мен таймерің сақталған!</p>
          ) : (
            <p className="ac-p">Экраннан көзіңді алып, 6 метр қашықтыққа 20 секунд қара, көзіңді 5 рет баяу жыпылықтат, иығыңды босат.</p>
          )}
          <div className="ac-row">
            <button type="button" className="ac-btn pri" onClick={() => { uiSound('tap'); setResetOn(v => !v); setPose('resting') }}>
              {resetOn ? <><Pause size={13} />Кідірту</> : <><Play size={13} />Бастау</>}
            </button>
            <button type="button" className="ac-btn" onClick={() => { setResetOn(false); setResetSec(120) }}><RotateCcw size={13} />Қайта</button>
            <button type="button" className="ac-btn" onClick={() => speak(resetStyle === 'breathing' ? 'Төрт секунд терең дем ал, төрт секунд ұста, төрт секунд баяу шығар.' : 'Көзіңді экраннан алып алысқа қара, иығыңды босат.', { force: true })}>
              <Volume2 size={13} />Дауыс
            </button>
            <button type="button" className="ac-btn ok" onClick={() => { setResetOn(false); setActiveService(null); setPose('idle'); onReturnToTask?.() }}>
              <ArrowLeft size={13} />Тапсырмаға оралу
            </button>
          </div>
        </div>
      )}

      {/* --- 2-ҚЫЗМЕТ: Көңіл күйден келесі қадамға (Mood-to-Next-Step) --- */}
      {activeService === 'mood_step' && (
        <div className="ac-panel" data-service-panel="mood_step">
          <b>💛 Көңіл күйден келесі қадамға (жеке режим)</b>
          <p className="ac-p">Қобалжу немесе шаршау қалыпты. Қолданбас бұрын не өзгеретінін қара — оқу мақсаты мен бағалау ережесі өзгермейді:</p>
          <div className="ac-rad">
            {[
              ['example', '1 дайын мысалды оқу', 'Мұғалім мысалы кезеңін ашады (бағаға әсер етпейді)'],
              ['warmup', '1 сұрақтық жеңіл бастау', '1-деңгейлі қарапайым бағытты ашады'],
              ['checkin', 'Алдымен 2 минут тынығу', 'Тыныс жаттығуын ашып, сосын оралады'],
              ['keep_pace', 'Қазіргі қарқынмен жалғастыру', 'Ештеңені өзгертпей тапсырмаға қайтады'],
            ].map(([id, title, preview]) => (
              <label key={id} className={moodChoice === id ? 'on' : ''}>
                <input type="radio" name="moodStep" checked={moodChoice === id} onChange={() => setMoodChoice(id)} />
                <span><b>{title}</b><small>{preview}</small></span>
              </label>
            ))}
          </div>
          {moodApplied && <div role="status" className="ac-ok"><CheckCircle2 size={14} />{moodApplied}</div>}
          <div className="ac-row">
            <button type="button" className="ac-btn pri" onClick={applyMoodStep}>Таңдалған қадамды қолдану</button>
            <button type="button" className="ac-btn" onClick={() => setActiveService(null)}>Өткізу</button>
          </div>
        </div>
      )}

      {/* --- 3-ҚЫЗМЕТ: Бағыт баспалдағы және код тәлімгері (Hint Ladder & Debug Coach) --- */}
      {activeService === 'hint_ladder' && (
        <div className="ac-panel" data-service-panel="hint_ladder">
          <b>💡 Бағыт баспалдағы және код тәлімгері</b>
          <div className="ac-seg">
            {(plan.assistantHints || []).map(h => (
              <button key={h.level} type="button" className={hintLvl === h.level ? 'on' : ''} onClick={() => { uiSound('tap'); setHintLvl(h.level) }}>
                {h.level}. {h.title}
              </button>
            ))}
          </div>
          <div className="ac-hint-box">
            {(plan.assistantHints || []).filter(h => h.level <= hintLvl).map(h => (
              <p key={h.level}><b>{h.level}-деңгей ({h.title}):</b> {h.text}</p>
            ))}
          </div>
          {plan.grade >= 8 && (
            <label className="ac-chk">
              <input type="checkbox" checked={consentCode} onChange={e => setConsentCode(e.target.checked)} />
              <span>Тек ағымдағы Python терминалындағы кодымның үзіндісін тәлімгерге көрсетуге рұқсат беремін</span>
            </label>
          )}
          {coachTip && <div role="status" className="ac-ok">{coachTip}</div>}
          <div className="ac-row">
            <button type="button" className="ac-btn pri" disabled={busy} onClick={runDebugCoach}>Бағыт алу</button>
            {plan.grade >= 8 && onOpenTool && (
              <button type="button" className="ac-btn" onClick={() => onOpenTool('python')}>Python терминалына оралу</button>
            )}
            <button type="button" className="ac-btn" onClick={() => setActiveService(null)}>Жабу</button>
          </div>
        </div>
      )}

      {/* --- 4-ҚЫЗМЕТ: Бірге шешейік (Solve Together) --- */}
      {activeService === 'solve_together' && (
        <div className="ac-panel" data-service-panel="solve_together">
          <b>🤝 Бірге шешейік (бейтарап жұптық шақыру)</b>
          <p className="ac-p">Серіктесіңе тек бейтарап оқу шақыруы барады — неге шақырғаның айтылмайды. Қаласаң жеке орындай аласың.</p>

          {(pairData.invites || []).length > 0 && (
            <div className="ac-inv-list">
              {pairData.invites.slice(0, 3).map(inv => (
                <div key={inv.id} className="ac-inv">
                  <div>
                    <small><b>{inv.fromStudentName} → {inv.toStudentName}</b> · {inv.status === 'pending' ? 'Күтуде' : inv.status === 'accepted' ? 'Қабылданды' : inv.status === 'declined' ? 'Қабылданбады' : 'Жеке нұсқа'}</small>
                    <p>«{inv.neutralMessage}»</p>
                  </div>
                  {inv.status === 'pending' && (
                    <div className="ac-row">
                      <button type="button" className="ac-btn ok sm" disabled={busy} onClick={() => respondInvite(inv.id, 'accepted')}>Қабылдау</button>
                      <button type="button" className="ac-btn sm" disabled={busy} onClick={() => respondInvite(inv.id, 'declined')}>Бас тарту</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {pairData.classmates?.length > 0 && (
            <div className="ac-form-col">
              <select value={pairPeer} onChange={e => setPairPeer(e.target.value)} aria-label="Сыныптас таңдау">
                {pairData.classmates.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={pairKind} onChange={e => setPairKind(e.target.value)} aria-label="Әрекет түрі">
                <option value="topic_practice">Тақырыпты бірге орындау</option>
                <option value="stretch_break">2 мин бірге сергіту</option>
              </select>
              <div className="ac-row">
                <button type="button" className="ac-btn pri" disabled={busy || !online} onClick={sendPairInvite}>Бейтарап шақыру жіберу</button>
                <button type="button" className="ac-btn" onClick={() => { setPairMsg('Жеке орындау нұсқасы таңдалды — тапсырмаң сақталған.'); setActiveService(null) }}>
                  Жеке орындаймын
                </button>
              </div>
            </div>
          )}
          {pairMsg && <div role="status" className="ac-ok">{pairMsg}</div>}
        </div>
      )}

      {/* --- 5-ҚЫЗМЕТ: Сенімді ересекке жүгіну (Ask a Trusted Adult) --- */}
      {activeService === 'adult' && (
        <div className="ac-panel warn" data-service-panel="adult">
          <b><HandHeart size={15} /> Сенімді ересекке жүгіну</b>
          <p className="ac-p">Бұл хабарлама бағалар мен жалпы чаттан бөлек сақталады және тек сен таңдаған ересекке ғана барады.</p>

          <label className="ac-f">
            <span>Кімге жібергің келеді?</span>
            <select value={adultRole} onChange={e => setAdultRole(e.target.value)}>
              {recipients.map(r => (
                <option key={r.role} value={r.role}>{r.label} ({r.availability})</option>
              ))}
            </select>
          </label>
          <label className="ac-f">
            <span>Қысқаша хабарламаң (жібермес бұрын тексер):</span>
            <textarea rows={2} value={adultNote} onChange={e => setAdultNote(e.target.value)} placeholder="Мысалы: Маған сабақ бойынша сөйлесіп, қолдау алу керек…" />
          </label>
          <div className="ac-chks">
            <label><input type="checkbox" checked={shareTopic} onChange={e => setShareTopic(e.target.checked)} /> Қазіргі сабақ тақырыбын қосу</label>
            <label><input type="checkbox" checked={shareMoodOpt} onChange={e => setShareMoodOpt(e.target.checked)} /> Көңіл күйімді қосу</label>
          </div>
          <div className="ac-row">
            <button type="button" className="ac-btn pri" disabled={busy} onClick={sendSupportRequest}>
              <Send size={13} />Сұрау жіберу
            </button>
            <button type="button" className="ac-btn" onClick={() => setActiveService(null)}>Жабу</button>
          </div>
          {adultReceipt && (
            <div role="status" className="ac-ok">
              <b><CheckCircle2 size={14} /> {adultReceipt.deliveryLabel}</b>
              <small style={{ display: 'block', marginTop: 4 }}>{adultReceipt.honestNotice}</small>
            </div>
          )}
          <small className="ac-safe-note">
            <Lock size={11} /> Автоматты диагноз қойылмайды. Шұғыл жағдайда жаныңдағы сенімді ересекке, мұғалімге немесе <b>111 / 150</b> нөміріне тікелей хабарлас.
          </small>
        </div>
      )}

      {/* Ықшам мәтіндік чат тарихы + енгізу өрісі */}
      <div className="ac-chat" aria-live="polite">
        {messages.slice(-4).map(m => (
          <div key={m.id} className={`ac-msg ${m.from}`}>
            <div className="ac-mh">
              <b>{m.who}</b>
              {m.from === 'bot' && (
                <button type="button" className="ac-spk" onClick={() => speak(m.text, { force: true })} aria-label="Жауапты тыңдау">
                  <Volume2 size={12} />
                </button>
              )}
            </div>
            <p>{m.text}</p>
          </div>
        ))}
      </div>

      <form className="ac-in" onSubmit={e => { e.preventDefault(); sendChat() }}>
        <button
          type="button"
          className={`ac-btn ${recording ? 'rec' : ''}`}
          disabled={busy}
          onClick={toggleVoiceCommand}
          aria-label={recording ? 'Дауыс жазуды тоқтату' : 'Дауыспен сұрау немесе басқару'}
          title={recording ? 'Тоқтатып жіберу' : 'Дауыспен сөйлеу (қазақша)'}
        >
          {recording ? <Square size={14} /> : <Mic size={14} />}
        </button>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          maxLength={280}
          placeholder={recording ? 'Тыңдап тұрмын… тоқтату үшін ⏹ бас' : `${activeMode.name} көмекшісіне жаз не 🎙️ бас…`}
          aria-label="Ayala көмекшісіне хабарлама"
        />
        <button type="submit" className="ac-btn pri" disabled={busy || !input.trim()} aria-label="Жіберу">
          <Send size={14} />
        </button>
      </form>
      <small className="ac-foot">
        <Eye size={11} /> Микрофон тек өзің 🎙️ басқанда ғана қосылады · Көмек сұрау бағаны төмендетпейді.
      </small>
    </section>
  )
}

const CSS = `
.ac { display: grid; gap: 10px; color: #17324D; font-size: 13px; }
.ac-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 16px; background: linear-gradient(135deg, #EFF8FF 0%, #F5F3FF 100%); border: 1px solid #CFE6F7; }
.ac-pet { display: flex; align-items: center; gap: 10px; }
.ac-pet-bob { width: 40px; height: 40px; border-radius: 14px; background: #fff; border: 1px solid #D3E6F6; display: grid; place-items: center; font-size: 22px; animation: acBob 3.2s ease-in-out infinite; }
.ac-pet-bob.pose-resting { animation-duration: 5.2s; }
.ac-pet-bob.pose-celebrating { animation-duration: 1.8s; }
.ac.is-paused .ac-pet-bob { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { .ac-pet-bob { animation: none !important; } }
@keyframes acBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
.ac-pet b { display: block; font-size: 14px; font-weight: 900; color: #0F2940; }
.ac-pet small { font-size: 11.5px; color: #546E82; }
.ac-off { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; background: #FEF3C7; color: #92400E; font-size: 11px; font-weight: 800; }
.ac-modes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
.ac-mode { display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 7px 6px; border-radius: 11px; border: 1.5px solid #D4E4F2; background: #F8FBFF; color: #2D4A60; font-size: 12px; font-weight: 800; cursor: pointer; }
.ac-mode.on { background: #0284C7; border-color: #0284C7; color: #fff; }
.ac-intents { display: flex; flex-wrap: wrap; gap: 5px; }
.ac-chip { padding: 4px 9px; border-radius: 999px; border: 1px solid #CBE0F2; background: #fff; color: #1E3A54; font-size: 11.5px; font-weight: 700; cursor: pointer; }
.ac-chip:hover { border-color: #0284C7; background: #F0F9FF; }
.ac-svcs { display: flex; flex-wrap: wrap; gap: 5px; }
.ac-svc { display: inline-flex; align-items: center; gap: 4px; padding: 6px 9px; border-radius: 10px; border: 1.5px solid #D4E4F2; background: #FAFDFE; color: #17324D; font-size: 11.5px; font-weight: 800; cursor: pointer; }
.ac-svc.on { background: #0F2940; border-color: #0F2940; color: #fff; }
.ac-panel { padding: 12px; border-radius: 15px; background: #F8FBFF; border: 1.5px solid #BAE6FD; display: grid; gap: 8px; }
.ac-panel.warn { background: #FFFBF5; border-color: #FDBA74; }
.ac-ph { display: flex; justify-content: space-between; align-items: center; }
.ac-timer { font-family: Consolas, monospace; font-size: 18px; font-weight: 900; color: #0284C7; }
.ac-prog { height: 7px; border-radius: 999px; background: #E2EEF8; overflow: hidden; }
.ac-prog i { display: block; height: 100%; background: linear-gradient(90deg, #0EA5E9, #22C55E); transition: width .6s linear; }
@media (prefers-reduced-motion: reduce) { .ac-prog i { transition: none; } }
.ac-seg { display: flex; flex-wrap: wrap; gap: 5px; }
.ac-seg button { padding: 5px 9px; border-radius: 9px; border: 1px solid #CBD5E1; background: #fff; font-size: 11.5px; font-weight: 800; cursor: pointer; color: #334155; }
.ac-seg button.on { background: #0284C7; border-color: #0284C7; color: #fff; }
.ac-p { margin: 0; font-size: 12.5px; color: #334155; line-height: 1.45; }
.ac-rad { display: grid; gap: 6px; }
.ac-rad label { display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; border-radius: 10px; border: 1px solid #D5E4F2; background: #fff; cursor: pointer; }
.ac-rad label.on { border-color: #0284C7; background: #F0F9FF; }
.ac-rad small { display: block; font-size: 11px; color: #64748B; }
.ac-hint-box { display: grid; gap: 5px; padding: 9px; border-radius: 10px; background: #fff; border: 1px solid #E2EEF8; }
.ac-hint-box p { margin: 0; font-size: 12.5px; }
.ac-chk { display: flex; gap: 7px; align-items: flex-start; font-size: 12px; font-weight: 700; color: #1E3A54; }
.ac-chks { display: grid; gap: 5px; font-size: 12px; font-weight: 700; }
.ac-chks label { display: flex; align-items: center; gap: 6px; }
.ac-inv-list { display: grid; gap: 6px; }
.ac-inv { padding: 8px 10px; border-radius: 10px; background: #fff; border: 1px solid #DCEAF6; display: grid; gap: 5px; }
.ac-inv p { margin: 2px 0 0; font-size: 12px; }
.ac-form-col { display: grid; gap: 6px; }
.ac-form-col select, .ac-f select, .ac-f textarea { padding: 7px 9px; border-radius: 9px; border: 1px solid #CBD5E1; font-family: inherit; font-size: 12.5px; background: #fff; }
.ac-f { display: grid; gap: 4px; font-size: 12px; font-weight: 700; }
.ac-row { display: flex; flex-wrap: wrap; gap: 6px; }
.ac-btn { display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 10px; border: 1px solid #C8DFF2; background: #fff; color: #163754; font-size: 12px; font-weight: 800; cursor: pointer; }
.ac-btn.pri { background: #0284C7; border-color: #0284C7; color: #fff; }
.ac-btn.rec { background: #DC2626; border-color: #DC2626; color: #fff; }
.ac-btn.ok { background: #16A34A; border-color: #16A34A; color: #fff; }
.ac-ai-bar { display: flex; flex-wrap: wrap; gap: 5px; }
.ac-ai-bar button { padding: 5px 10px; border-radius: 10px; border: 1.5px solid #93C5FD; background: linear-gradient(135deg, #EFF6FF, #E0F2FE); color: #0F4C81; font-size: 11.5px; font-weight: 800; cursor: pointer; }
.ac-ai-bar button:hover { background: #DBEAFE; border-color: #1673D6; }
.ac-btn.sm { padding: 4px 8px; font-size: 11.5px; }
.ac-btn:disabled { opacity: .55; cursor: not-allowed; }
.ac-ok { padding: 8px 10px; border-radius: 10px; background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; font-size: 12px; }
.ac-safe-note { display: flex; align-items: flex-start; gap: 5px; font-size: 11px; color: #7C2D12; }
.ac-chat { display: grid; gap: 6px; max-height: 220px; overflow-y: auto; }
.ac-msg { padding: 8px 10px; border-radius: 12px; font-size: 12.5px; line-height: 1.45; }
.ac-msg.bot { background: #F1F7FE; border: 1px solid #DBEAFE; }
.ac-msg.user { background: #E0F2FE; border: 1px solid #BAE6FD; justify-self: end; max-width: 90%; }
.ac-mh { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #475569; margin-bottom: 2px; }
.ac-msg p { margin: 0; }
.ac-spk { border: none; background: transparent; cursor: pointer; color: #0284C7; padding: 2px; }
.ac-in { display: flex; gap: 6px; }
.ac-in input { flex: 1; padding: 8px 10px; border-radius: 11px; border: 1px solid #CBD5E1; font-size: 12.5px; }
.ac-foot { display: flex; align-items: center; gap: 4px; font-size: 11px; color: #64748B; }
`
