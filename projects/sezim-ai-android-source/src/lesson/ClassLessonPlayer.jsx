// 03–04-кезең: 45 минуттық сынып режимі + Біріктірілген ішкі оқу үстелі (Web + Android ортақ).
// - 13 үзіліссіз кезең (0–45 мин = 25 мин Ayala + 20 мин мұғалім)
// - Ішкі құралдар үстелі: Ресурстар, Калькулятор, Python терминалы, Жұппен жұмыс, Үй тапсырмасы, Бағалау & Рефлексия
// - Серверлік түсіндірме ашу бақылауы (/api/lessons/explanation, /api/lessons/release): бағаланатын сабақта ашылмаған жауапты оқушы ала алмайды (403)
// - Кеңес / Тексеру / Түсіндірмені ашу бөлек әрекеттер; шығу диалогы жобаның сақталуын түсіндіреді
import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft, ChevronRight, X, BookOpen, MessageCircleQuestion, Volume2, Play, Pause,
  RotateCcw, ExternalLink, Clock, CheckCircle2, WifiOff, Save, Eye, Sparkles, FileText,
  Calculator, TerminalSquare, Users, ClipboardCheck, Award, Lock, Unlock, Lightbulb, HelpCircle,
  ListChecks, QrCode,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { LESSON_MATERIALS } from '../lib/kazakh'
import { liveApi, getDeviceId, loadUnsentQueue, saveUnsentSubmission, clearUnsentSubmission } from '../lib/liveApi'
import { BOOKS, bookUrl, firstPage } from './books'
import { computeAcademicScore } from './classPlans'
import { loadClassCheckpoint, saveClassCheckpoint, clearClassCheckpoint, setReturnContext, clearReturnContext } from './classSession'
import { PracticeWidget, PRACTICE_WIDGET_CSS } from './PracticeWidgets'
import ToolboxCalculator from './ToolboxCalculator'
import LessonPyWorkbench from './LessonPyWorkbench'
import LessonVideoPlayer from './LessonVideoPlayer'
import AyalaCompanion from './AyalaCompanion'
import LessonGameHub from './LessonGameHub'
import { ResourcesPanel, PairWorkPanel, HomeworkPanel, AssessmentReflectionPanel } from './LessonToolbox'
import { speak, stopSpeaking } from '../lib/voice'
import { uiSound, chime } from '../lib/fx'

const DEFAULT_MOODS = [
  { id: 'great', e: '🤩', t: 'Керемет', voice: 'Керемет көңіл күй! Жарайсың, бүгінгі сабақты сенімді әрі қуанышпен бастайық!' },
  { id: 'ok', e: '🙂', t: 'Жақсы', voice: 'Жақсы көңіл күй — табысты сабақтың бастауы! Сенің қолыңнан бәрі келеді!' },
  { id: 'tired', e: '😴', t: 'Шаршадым', voice: 'Шаршағаныңды түсінемін. Өзіңді асықтырма, қажет болса оң жақтан 2 минут тыныс алу жаттығуын қосуға болады.' },
  { id: 'worried', e: '😟', t: 'Уайым', voice: 'Уайымдама, мен жаныңдамын! Қиын жерде Ayala көмекшісін ашсаң, бәрін бірге қадамдап талдаймыз.' },
]

const PULSE_OPTS = [
  { id: 'clear', e: '🟢', t: 'Түсіндім', d: 'Практикаға дайынмын' },
  { id: 'mixed', e: '🟡', t: 'Шатастым', d: 'Тағы 1 жеңіл мысал керек' },
  { id: 'hard', e: '🔴', t: 'Қиын', d: 'Қадамдап бірге қарайық' },
]

function fmtMinSec(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function ClassLessonPlayer({ plan, sessionId = 'practice', onExit }) {
  const { s: app } = useApp()
  const userRole = app?.profile?.role || 'student'
  const isTeacherAccount = userRole === 'teacher' || userRole === 'admin'
  const isGradedSession = sessionId && sessionId !== 'practice'
  const [teacherMode, setTeacherMode] = useState(isTeacherAccount)
  const showTeacher = isTeacherAccount && teacherMode

  const saved = useMemo(() => loadClassCheckpoint(plan.lessonId, 'class', sessionId), [plan.lessonId, sessionId])
  // Deep-link step параметрін оқу (?step=1..13)
  const initialStepFromHash = useMemo(() => {
    try {
      const qIdx = location.hash.indexOf('?')
      if (qIdx < 0) return null
      const sp = new URLSearchParams(location.hash.slice(qIdx + 1))
      const n = Number(sp.get('step'))
      if (Number.isInteger(n) && n >= 1 && n <= plan.stages.length) return n - 1
    } catch { /* ignore */ }
    return null
  }, [plan.stages.length])

  const [viewMode, setViewMode] = useState(() => (
    initialStepFromHash !== null || (isGradedSession && /^LS-/i.test(String(sessionId || '')))
      ? 'step'
      : 'overview'
  ))
  const [stageIdx, setStageIdx] = useState(() => (
    initialStepFromHash !== null
      ? initialStepFromHash
      : Math.min(plan.stages.length - 1, Math.max(0, saved?.stageIdx || 0))
  ))
  const [planDrawerOpen, setPlanDrawerOpen] = useState(false)
  const [companionOpen, setCompanionOpen] = useState(false)

  // Deep-link немесе браузер Артқа/Алға арқылы ?step=N өзгерсе бірден сәйкес қадамды ашу
  useEffect(() => {
    const syncStep = () => {
      try {
        const qIdx = location.hash.indexOf('?')
        if (qIdx < 0) return
        const sp = new URLSearchParams(location.hash.slice(qIdx + 1))
        const n = Number(sp.get('step'))
        if (Number.isInteger(n) && n >= 1 && n <= plan.stages.length) {
          setStageIdx(n - 1)
          setViewMode('step')
        }
      } catch { /* ignore */ }
    }
    window.addEventListener('hashchange', syncStep)
    return () => window.removeEventListener('hashchange', syncStep)
  }, [plan.stages.length])
  const [draft, setDraft] = useState(() => ({
    moodStart: saved?.moodStart || null,
    moodSkipped: !!saved?.moodSkipped,
    recallText: saved?.recallText || '',
    problemPick: saved?.problemPick || '',
    problemReason: saved?.problemReason || '',
    videoCheck: saved?.videoCheck || '',
    pulse: saved?.pulse || '',
    pairRole: saved?.pairRole || plan.practiceConfig?.pairRoles?.[0] || '',
    pair: saved?.pair || null,
    practiceData: saved?.practiceData || {},
    practiceNote: saved?.practiceNote || '',
    rubricScores: saved?.rubricScores || {},
    quizPicks: saved?.quizPicks || saved?.quizAnswers || {},
    quizAnswers: saved?.quizAnswers || {},
    quizRetries: saved?.quizRetries || {},
    revealedItems: saved?.revealedItems || {},
    practiceOnlyItems: saved?.practiceOnlyItems || {},
    calcExpr: saved?.calcExpr || '',
    pyCode: saved?.pyCode || '',
    pySubmission: saved?.pySubmission || null,
    homeworkWork: saved?.homeworkWork || null,
    lessonStars: saved?.lessonStars || 0,
    helpfulPart: saved?.helpfulPart || '',
    teacherComment: saved?.teacherComment || '',
    traffic: saved?.traffic || '',
    reflectText: saved?.reflectText || '',
    moodEnd: saved?.moodEnd || null,
    waitingReview: !!saved?.waitingReview,
  }))

  // Офлайн + сақтау индикаторы + шығу диалогы
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  const [savedNotice, setSavedNotice] = useState(false)
  const [exitModal, setExitModal] = useState(false)
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  useEffect(() => () => stopSpeaking(), [])

  // Толық экранды сабақ режимі
  useEffect(() => {
    clearReturnContext()
    document.documentElement.classList.add('lesson-mode')
    return () => document.documentElement.classList.remove('lesson-mode')
  }, [])

  // Жергілікті жобаны үздіксіз сақтау (жаңарту, желі үзілу, құрал ашу/жабу, Back кезінде жоғалмайды!)
  useEffect(() => {
    saveClassCheckpoint(plan.lessonId, 'class', sessionId, { ...draft, stageIdx })
    setSavedNotice(true)
    const t = setTimeout(() => setSavedNotice(false), 1600)
    return () => clearTimeout(t)
  }, [plan.lessonId, sessionId, draft, stageIdx])

  // Құралдар үстелі (Desktop: оң бағанда қойындылар; Mobile: толық экранды/төменгі парақ + «Сабаққа оралу»)
  // Оқушы экранында Ayala көмекшісі мен питомец бірінші қойындыда; мұғалім көрінісінде тек мұғалім құралдары!
  const hasPython = plan.grade >= 8
  const TOOL_TABS = useMemo(() => [
    ...(!showTeacher ? [{ id: 'companion', label: 'Ayala көмекші', icon: Sparkles }] : []),
    ...(!showTeacher ? [{ id: 'game', label: 'Миссия & Сертификат', icon: Award }] : []),
    { id: 'resources', label: 'Ресурстар', icon: BookOpen },
    { id: 'calc', label: 'Калькулятор', icon: Calculator },
    ...(hasPython ? [{ id: 'python', label: 'Python', icon: TerminalSquare }] : []),
    { id: 'pair', label: 'Жұп', icon: Users },
    { id: 'homework', label: 'Үй жұмысы', icon: ClipboardCheck },
    { id: 'grade', label: 'Баға & Рефлексия', icon: Award },
  ], [hasPython, showTeacher])
  const [deskTab, setDeskTab] = useState(() => (!showTeacher ? 'companion' : 'resources'))
  const [mobileSheet, setMobileSheet] = useState(null) // null | tabId
  const [moodShareStart, setMoodShareStart] = useState(false)
  const [moodShareEnd, setMoodShareEnd] = useState(false)

  useEffect(() => {
    if (showTeacher && deskTab === 'companion') setDeskTab('resources')
  }, [showTeacher, deskTab])

  const sendCheckin = (windowKind, moodVal, skipped, shareOpt) => {
    if (showTeacher) return
    liveApi('/api/companion/checkin', {
      lessonId: plan.lessonId,
      window: windowKind,
      mood: moodVal,
      skipped: !!skipped,
      visibility: shareOpt ? 'shared' : 'private',
      sharedWith: shareOpt ? ['teacher'] : [],
    }, { profile: app?.profile }).catch(() => { /* офлайн кезде жергілікті жоба сақталады */ })
  }

  const sendPulse = (lvl) => {
    if (showTeacher) return
    liveApi('/api/companion/pulse', {
      lessonId: plan.lessonId,
      level: lvl,
    }, { profile: app?.profile }).catch(() => { /* офлайн */ })
  }

  // Серверлік түсіндірме ашу күйі
  const [serverReleased, setServerReleased] = useState(!isGradedSession)
  const [explainErr, setExplainErr] = useState({})
  useEffect(() => {
    if (!isGradedSession) { setServerReleased(true); return }
    api(`/api/lessons/release-status?lessonId=${encodeURIComponent(plan.lessonId)}&sessionId=${encodeURIComponent(sessionId)}`)
      .then(r => setServerReleased(!!r.released))
      .catch(() => {})
  }, [plan.lessonId, sessionId, isGradedSession])

  const toggleTeacherRelease = async () => {
    uiSound('tap')
    try {
      const r = await api('/api/lessons/release', {
        lessonId: plan.lessonId,
        sessionId,
        released: !serverReleased,
        role: userRole,
      })
      setServerReleased(!!r.released)
      chime('ok')
    } catch { /* офлайн */ }
  }

  const requestExplanation = async (item) => {
    uiSound('tap')
    const attempted = draft.quizAnswers[item.id] !== undefined && draft.quizAnswers[item.id] !== null
    setExplainErr(e => ({ ...e, [item.id]: '' }))
    try {
      const q = new URLSearchParams({
        lessonId: plan.lessonId,
        sessionId,
        itemId: item.id,
        role: showTeacher ? userRole : 'student',
        attempted: attempted ? '1' : '0',
      })
      const r = await api(`/api/lessons/explanation?${q.toString()}`)
      patchDraft(prev => ({
        ...prev,
        revealedItems: { ...prev.revealedItems, [item.id]: { key: r.key, explanation: r.explanation } },
        practiceOnlyItems: r.practiceOnlyAfterReveal ? { ...prev.practiceOnlyItems, [item.id]: true } : prev.practiceOnlyItems,
      }))
      chime('ok')
    } catch (e) {
      setExplainErr(err => ({ ...err, [item.id]: e.message || 'Түсіндірме әзірге жабық.' }))
    }
  }

  // 06-кезең: Тірі сынып синхрондауы (ревизия, мұғалім кідірісі, кешігіп қосылу, офлайн кезек және идемпотентті тапсыру)
  const isLiveRoom = isGradedSession && /^LS-/i.test(String(sessionId || ''))
  const [liveState, setLiveState] = useState(null)
  const [liveSyncNotice, setLiveSyncNotice] = useState('')
  const [catchUpDismissed, setCatchUpDismissed] = useState(false)
  const [syncBadge, setSyncBadge] = useState(() => (loadUnsentQueue()[sessionId] ? 'unsent' : 'idle'))

  const flushLiveSubmission = async (customDraft = draft, keyOverride = '') => {
    if (!isLiveRoom || showTeacher) return
    const clientSubmissionKey = keyOverride || `${sessionId}-${Date.now()}`
    const payload = {
      stageIdx,
      quizAnswers: customDraft.quizAnswers,
      rubricScores: customDraft.rubricScores,
      practiceNote: customDraft.practiceNote,
      pyCode: customDraft.pyCode,
      homeworkSubmitted: !!customDraft.homeworkWork?.submitted,
      traffic: customDraft.traffic,
      lessonStars: customDraft.lessonStars,
    }
    if (!navigator.onLine) {
      saveUnsentSubmission(sessionId, { clientSubmissionKey, payload, savedAt: Date.now() })
      setSyncBadge('unsent')
      return
    }
    setSyncBadge('sending')
    try {
      const r = await liveApi('/api/live/submit', {
        sessionId,
        clientSubmissionKey,
        payload,
      }, { profile: app?.profile })
      clearUnsentSubmission(sessionId)
      setSyncBadge(r.practiceOnly ? 'practice' : 'synced')
      chime('ok')
    } catch {
      saveUnsentSubmission(sessionId, { clientSubmissionKey, payload, savedAt: Date.now() })
      setSyncBadge('unsent')
    }
  }

  useEffect(() => {
    if (!isLiveRoom) return
    let alive = true
    let lastRev = 0
    const poll = async () => {
      if (!navigator.onLine) return
      try {
        const r = await liveApi(`/api/live/state?sessionId=${encodeURIComponent(sessionId)}&deviceId=${encodeURIComponent(getDeviceId())}`, null, { profile: app?.profile })
        if (!alive || !r.session) return
        setLiveState(r.session)
        if (!showTeacher && r.session.revision > lastRev) {
          lastRev = r.session.revision
          if (typeof r.session.stageIdx === 'number' && r.session.stageIdx !== stageIdx) {
            saveClassCheckpoint(plan.lessonId, 'class', sessionId, { ...draft, stageIdx })
            setStageIdx(r.session.stageIdx)
            setLiveSyncNotice(`Мұғалім кезеңді жаңартты (Рев. #${r.session.revision}) — сенің жобаң сақталды.`)
            setTimeout(() => setLiveSyncNotice(''), 3500)
          }
        }
        const pending = loadUnsentQueue()[sessionId]
        if (pending && !showTeacher) {
          try {
            await liveApi('/api/live/submit', {
              sessionId,
              clientSubmissionKey: pending.clientSubmissionKey,
              payload: pending.payload,
            }, { profile: app?.profile })
            clearUnsentSubmission(sessionId)
            if (alive) setSyncBadge('synced')
          } catch { /* кейін қайталайды */ }
        }
      } catch { /* уақытша офлайн */ }
    }
    poll()
    const t = setInterval(poll, 2500)
    return () => { alive = false; clearInterval(t) }
  }, [isLiveRoom, sessionId, showTeacher, online])

  // Сынып таймері (ешқашан жобаны өшірмейді!)
  const [timerSec, setTimerSec] = useState(0)
  const [timerOn, setTimerOn] = useState(false)
  useEffect(() => {
    if (!timerOn) return
    const t = setInterval(() => setTimerSec(v => v + 1), 1000)
    return () => clearInterval(t)
  }, [timerOn])

  const [showTranscript, setShowTranscript] = useState(false)
  const [breakSec, setBreakSec] = useState(120)
  const [breakOn, setBreakOn] = useState(false)
  useEffect(() => {
    if (!breakOn || breakSec <= 0) return
    const t = setInterval(() => setBreakSec(v => Math.max(0, v - 1)), 1000)
    return () => clearInterval(t)
  }, [breakOn, breakSec])

  const [assistOpen, setAssistOpen] = useState(false)
  const [hintLevel, setHintLevel] = useState(1)
  const [aiQ, setAiQ] = useState('')
  const [aiReply, setAiReply] = useState('')
  const [aiBusy, setAiBusy] = useState(false)

  const stage = plan.stages[stageIdx]
  const tbPage = firstPage(plan.textbook?.ref || '')
  const tbUrl = bookUrl(plan.textbook?.bookId, tbPage)
  const tbInfo = BOOKS[plan.textbook?.bookId]
  const score = useMemo(() => computeAcademicScore(plan, draft), [plan, draft])

  // Жаһандық дауыс ЖИ көмекшісіне ағымдағы сабақ контекстін беру және дауыс командаларын орындау
  useEffect(() => {
    window.__ayalaLessonCtx = {
      lessonId: plan.lessonId,
      topic: plan.topic,
      grade: plan.grade,
      stageIdx,
      stageCount: plan.stages.length,
      stageLabel: stage?.label || '',
      stagePrompt: stage?.learnerPrompt || stage?.teacherCue || '',
      consentedCode: draft?.pyCode || '',
    }
    return () => {
      if (window.__ayalaLessonCtx?.lessonId === plan.lessonId) window.__ayalaLessonCtx = null
    }
  }, [plan.lessonId, plan.topic, plan.grade, plan.stages.length, stageIdx, stage?.label, stage?.learnerPrompt, stage?.teacherCue, draft?.pyCode])

  useEffect(() => {
    const onVoiceAction = (ev) => {
      const a = ev?.detail
      if (!a) return
      if (a.type === 'lesson_step') {
        const nextIdx = Math.max(0, Math.min(plan.stages.length - 1, stageIdx + (Number(a.delta) || 0)))
        setStageIdx(nextIdx)
        setViewMode('step')
        setPlanDrawerOpen(false)
        setMobileSheet(null)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (a.type === 'open_tool') {
        if (a.tool === 'plan') setPlanDrawerOpen(true)
        else if (a.tool === 'companion' || a.tool === 'reset') {
          if (!showTeacher) setCompanionOpen(true)
          if (a.tool === 'reset') window.dispatchEvent(new CustomEvent('ayala:companion-service', { detail: 'reset' }))
        } else if (['python', 'calc', 'resources', 'homework', 'game'].includes(a.tool)) {
          setCompanionOpen(false)
          setMobileSheet(a.tool)
        }
      }
    }
    window.addEventListener('ayala:voice-action', onVoiceAction)
    return () => window.removeEventListener('ayala:voice-action', onVoiceAction)
  }, [plan.stages.length, stageIdx, showTeacher])

  const patchDraft = (fn) => setDraft(prev => (typeof fn === 'function' ? fn(prev) : { ...prev, ...fn }))

  // Сыртқы құрал/зертханаға өткенде оралу контекстін сақтау
  const openLinkedTool = (href) => {
    uiSound('open')
    saveClassCheckpoint(plan.lessonId, 'class', sessionId, { ...draft, stageIdx })
    const selfHref = sessionId && sessionId !== 'practice'
      ? `#/lessons/${plan.lessonId}/class/${encodeURIComponent(sessionId)}`
      : `#/lessons/${plan.lessonId}/class`
    setReturnContext({
      lessonId: plan.lessonId,
      title: `${plan.code} · ${plan.topic}`,
      mode: 'class',
      sessionId,
      stageIdx,
      stageLabel: `${stage.startMin}–${stage.endMin} мин · ${stage.label}`,
      href: selfHref,
    })
    location.hash = href.replace(/^#/, '')
  }

  const goStage = (idx) => {
    uiSound('tap')
    const clamped = Math.max(0, Math.min(plan.stages.length - 1, idx))
    setStageIdx(clamped)
    setViewMode('step')
    setPlanDrawerOpen(false)
    try {
      const basePath = sessionId && sessionId !== 'practice'
        ? `#/lessons/${plan.lessonId}/class/${encodeURIComponent(sessionId)}`
        : `#/lessons/${plan.lessonId}/class`
      window.history.replaceState(null, '', `${basePath}?step=${clamped + 1}`)
    } catch { /* ignore */ }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onPracticeUpdate = (updater) => {
    patchDraft(prev => {
      const nextData = typeof updater === 'function' ? updater(prev.practiceData || {}) : updater
      const nextRubric = { ...prev.rubricScores }
      if (nextData.r1) nextRubric.r1 = 1
      if (nextData.r2) nextRubric.r2 = 1
      if (nextData.r3) nextRubric.r3 = 1
      return { ...prev, practiceData: nextData, rubricScores: nextRubric }
    })
  }

  const onPracticeNoteChange = (text) => {
    patchDraft(prev => {
      const hasReason = text.trim().length >= 12
      const nextRubric = { ...prev.rubricScores }
      if (hasReason) nextRubric.r3 = 1
      return { ...prev, practiceNote: text, rubricScores: nextRubric, waitingReview: hasReason }
    })
  }

  // Квизде бөлек таңдау + Тексеру (Check) әрекеті
  const pickQuizOption = (item, optIdx) => {
    uiSound('tap')
    patchDraft(prev => ({ ...prev, quizPicks: { ...prev.quizPicks, [item.id]: optIdx } }))
  }
  const checkQuizItem = (item) => {
    const optIdx = draft.quizPicks[item.id]
    if (optIdx === undefined || optIdx === null) return
    uiSound('tap')
    const ok = optIdx === item.correct
    if (ok) chime('ok')
    patchDraft(prev => ({
      ...prev,
      quizAnswers: { ...prev.quizAnswers, [item.id]: optIdx },
      quizRetries: ok ? prev.quizRetries : { ...prev.quizRetries, [item.id]: (prev.quizRetries[item.id] || 0) + 1 },
    }))
  }

  const askAssistantLive = async (e) => {
    e.preventDefault()
    const q = aiQ.trim()
    if (!q || aiBusy) return
    setAiBusy(true); setAiReply('')
    try {
      const r = await api('/api/chat', {
        bot: 'tutor', text: q, age: plan.ageBand, name: app?.profile?.name || 'Оқушы',
        lesson: { grade: plan.grade, subject: plan.subject, title: plan.topic, stepKind: stage.id, step: `${stage.startMin}–${stage.endMin} мин · ${stage.label}: ${stage.learnerPrompt || ''}` },
      })
      setAiReply(r.reply || r.text || plan.assistantHints[Math.min(2, hintLevel - 1)]?.text || '')
    } catch {
      setAiReply(`Офлайн кеңес (${hintLevel}-деңгей): ${plan.assistantHints[Math.min(2, hintLevel - 1)]?.text || ''}`)
    }
    setAiBusy(false); setAiQ('')
  }

  const resetAttempt = () => {
    clearClassCheckpoint(plan.lessonId, 'class', sessionId)
    setStageIdx(0)
    setDraft({
      moodStart: null, moodSkipped: false, recallText: '', problemPick: '', problemReason: '',
      videoCheck: '', pulse: '', pairRole: plan.practiceConfig?.pairRoles?.[0] || '', pair: null,
      practiceData: {}, practiceNote: '', rubricScores: {}, quizPicks: {}, quizAnswers: {}, quizRetries: {},
      revealedItems: {}, practiceOnlyItems: {}, calcExpr: '', pyCode: '', pySubmission: null,
      homeworkWork: null, lessonStars: 0, helpfulPart: '', teacherComment: '',
      traffic: '', reflectText: '', moodEnd: null, waitingReview: false,
    })
    setTimerSec(0); setTimerOn(false)
  }

  const renderToolContent = (tabId) => {
    if (tabId === 'companion' && !showTeacher) {
      return (
        <AyalaCompanion
          plan={plan}
          stage={stage}
          draft={draft}
          online={online}
          isVisible={deskTab === 'companion' || mobileSheet === 'companion'}
          onJumpStage={(idx) => { goStage(idx); setMobileSheet(null) }}
          onOpenTool={(tid) => openDeskTool(tid)}
          onReturnToTask={() => setMobileSheet(null)}
        />
      )
    }
    if (tabId === 'game' && !showTeacher) {
      return <LessonGameHub plan={plan} draft={draft} stageIdx={stageIdx} onJumpStage={(idx) => { goStage(idx); setMobileSheet(null) }} />
    }
    if (tabId === 'resources') return <ResourcesPanel plan={plan} tbUrl={tbUrl} tbPage={tbPage} />
    if (tabId === 'calc') return <ToolboxCalculator lessonId={plan.lessonId} grade={plan.grade} value={draft.calcExpr} onChange={v => patchDraft({ calcExpr: v })} />
    if (tabId === 'python') {
      return (
        <LessonPyWorkbench
          lessonId={plan.lessonId}
          savedCode={draft.pyCode}
          onSaveCode={c => patchDraft({ pyCode: c })}
          onSubmitCode={sub => patchDraft(prev => ({
            ...prev,
            pySubmission: sub,
            waitingReview: true,
            rubricScores: sub.ok ? { ...prev.rubricScores, r2: 1 } : prev.rubricScores,
          }))}
        />
      )
    }
    if (tabId === 'pair') return <PairWorkPanel plan={plan} draft={draft} onPatch={patchDraft} />
    if (tabId === 'homework') return <HomeworkPanel plan={plan} draft={draft} onPatch={patchDraft} showTeacher={showTeacher} />
    if (tabId === 'grade') return <AssessmentReflectionPanel plan={plan} draft={draft} score={score} onPatch={patchDraft} showTeacher={showTeacher} />
    return null
  }

  const openDeskTool = (tabId) => {
    uiSound('open')
    if (tabId === 'companion') {
      setCompanionOpen(true)
      setMobileSheet(null)
      return
    }
    setDeskTab(tabId)
    setMobileSheet(tabId)
  }

  const moodChoices = stage.moodChoices || DEFAULT_MOODS
  const isFirst = stageIdx === 0
  const isLast = stageIdx === plan.stages.length - 1
  const progressPct = Math.round(((stageIdx + 1) / plan.stages.length) * 100)

  // === САБАҚ ШОЛУЫ (Lesson Overview): сынып, бөлім, тақырып, оқу мақсаттары, ұзақтық ===
  if (viewMode === 'overview') {
    const resumeStep = saved?.stageIdx > 0 ? saved.stageIdx + 1 : 0
    const overviewMat = LESSON_MATERIALS[plan.lessonId]
    return (
      <div className="min-h-dvh px-4 sm:px-6 py-5 sm:py-8 max-w-[920px] mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => { uiSound('tap'); onExit?.() }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-white border-[1.5px] border-[var(--border)] hover:border-[var(--primary)] text-[var(--ink)] text-sm font-extrabold shadow-xs transition cursor-pointer"
          >
            <ChevronLeft size={18} /> Сабақтарға оралу
          </button>
          <span className="px-3.5 py-1.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] text-xs font-extrabold border border-[var(--border-strong)]">
            {plan.code} · {plan.grade}-сынып · {plan.term}
          </span>
        </div>

        <section className="rounded-[28px] bg-white border-[1.5px] border-[var(--border)] overflow-hidden shadow-[var(--shadow-2)]">
          <div className="p-6 sm:p-8 space-y-6">
          <div className={`grid gap-6 items-center ${overviewMat?.img ? 'md:grid-cols-[1fr_340px]' : ''}`}>
          <div className="space-y-2.5 min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--primary)]">
              <span>{plan.subject}</span>
              <span>·</span>
              <span>{plan.section}</span>
            </div>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-[var(--ink)] tracking-tight leading-tight flex items-center gap-3">
              <span className="w-12 h-12 rounded-2xl bg-[var(--primary-soft)] grid place-items-center text-2xl shrink-0" aria-hidden>{plan.icon}</span>
              <span>{plan.topic}</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-sm font-bold text-[var(--ink-2)]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border)]">
                <Clock size={16} className="text-[var(--primary)]" /> 45 минут ({plan.ayalaMinutes} мин Ayala · {plan.teacherMinutes} мин мұғалім)
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border)]">
                <BookOpen size={16} className="text-[var(--primary)]" /> {plan.textbook.title} ({plan.textbook.ref})
              </span>
            </div>
          </div>

          {overviewMat?.img && (
            <div className="space-y-2">
              <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden border-[1.5px] border-[var(--border)] bg-gradient-to-br from-[#EAF6FF] to-[#F3FAFF] shadow-xs">
                <img
                  src={overviewMat.img}
                  alt={`${plan.grade}-сынып · ${plan.topic}`}
                  className="w-full h-full object-contain"
                />
              </div>
              {overviewMat.pdf && (
                <a
                  href={overviewMat.pdf}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-soft btn-sm w-full text-xs"
                >
                  <ExternalLink size={14} /> Flow презентация (10 слайд PDF)
                </a>
              )}
            </div>
          )}
          </div>

          <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-4 sm:p-5 space-y-2.5">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--muted)]">Оқу мақсаттары</h2>
            <ul className="space-y-2 text-[15.5px] text-[var(--ink)]">
              {plan.objectives.map(o => (
                <li key={o.code} className="flex items-start gap-2.5">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] font-mono text-xs font-extrabold shrink-0 mt-0.5">
                    {o.code}
                  </span>
                  <span className="leading-snug font-medium">{o.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {isTeacherAccount ? (
              <>
                <button type="button" onClick={() => goStage(saved?.stageIdx || 0)} className="btn btn-primary btn-lg">
                  <Play size={19} fill="currentColor" /> Сабақты бастау
                </button>
                <a href="#/teacher/live" onClick={() => uiSound('tap')} className="btn btn-soft btn-lg">
                  <QrCode size={18} /> Тірі сабақ (QR / Код)
                </a>
              </>
            ) : (
              <>
                <button type="button" onClick={() => goStage(saved?.stageIdx || 0)} className="btn btn-primary btn-lg">
                  <Play size={19} fill="currentColor" /> {resumeStep > 0 ? `Жалғастыру (${resumeStep} / 13)` : 'Сабақты бастау'}
                </button>
                <a href="#/join" onClick={() => uiSound('tap')} className="btn btn-soft btn-lg">
                  <QrCode size={18} /> Сабаққа қосылу (QR / Код)
                </a>
              </>
            )}
          </div>

          <details className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3">
            <summary className="cursor-pointer font-extrabold text-sm text-[var(--ink)] flex items-center justify-between list-none">
              <span className="inline-flex items-center gap-2"><ListChecks size={17} className="text-[var(--primary)]" /> 13 кезеңдік сабақ жоспарын қарау (0–45 мин)</span>
              <span className="text-xs font-bold text-[var(--primary)]">Ашу</span>
            </summary>
            <ol className="mt-3 grid sm:grid-cols-2 gap-2 pt-3 border-t border-[var(--border)]">
              {plan.stages.map((st, i) => (
                <li key={st.id}>
                  <button
                    type="button"
                    onClick={() => goStage(i)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-[var(--surface-raised)] hover:bg-[var(--primary-soft)] border border-[var(--border)] transition flex items-center justify-between gap-2 text-xs font-bold cursor-pointer"
                  >
                    <span className="truncate text-[var(--ink)]"><b>{i + 1}.</b> {st.label}</span>
                    <span className="font-mono text-[var(--primary)] shrink-0">{st.startMin}–{st.endMin} мин</span>
                  </button>
                </li>
              ))}
            </ol>
          </details>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className={`cp cp-focused ${plan.grade <= 3 ? 'is-kid' : ''}`}>
      <style>{CSS + PRACTICE_WIDGET_CSS}</style>

      {/* 1. Таза, минималды сабақ тақырыбы: Атау · «4 / 13» · Таймер · «Сабақ жоспары» */}
      <header className="cp-head cp-head-clean">
        <div className="cp-hrow-clean">
          <button type="button" className="cp-icon-btn" onClick={() => { uiSound('tap'); setExitModal(true) }} aria-label="Сабақтан шығу">
            <X size={20} />
          </button>

          <div className="cp-title-clean">
            <div className="cp-title-top">
              <span className="cp-step-pill" aria-label={`Қадам ${stageIdx + 1} / ${plan.stages.length}`}>
                {stageIdx + 1} / {plan.stages.length}
              </span>
              <h1>{plan.icon} {plan.topic}</h1>
            </div>
            <div className="cp-sub-clean">
              <span>{plan.code} · {plan.grade}-сынып</span>
              {!online && <span className="cp-badge warn"><WifiOff size={12} /> Офлайн</span>}
              {savedNotice && <span className="cp-badge ok"><Save size={12} /> Сақталды</span>}
              {isLiveRoom && syncBadge === 'synced' && <span className="cp-badge ok">✅ Синхрондалды</span>}
            </div>
          </div>

          <div className="cp-h-controls">
            <div className="cp-timer" aria-label="Сабақ таймері">
              <b>{fmtMinSec(timerSec)}</b>
              <button type="button" className="cp-mini-btn" onClick={() => setTimerOn(v => !v)} aria-label={timerOn ? 'Таймерді кідірту' : 'Таймерді бастау'}>
                {timerOn ? <Pause size={14} /> : <Play size={14} />}
              </button>
            </div>
            <button
              type="button"
              className="cp-pill-btn"
              onClick={() => { uiSound('tap'); setPlanDrawerOpen(true) }}
            >
              <ListChecks size={16} /> <span>Сабақ жоспары</span>
            </button>
            {isTeacherAccount && (
              <button type="button" className={`cp-pill-btn ${showTeacher ? 'on' : ''}`}
                onClick={() => { uiSound('tap'); setTeacherMode(v => !v) }}>
                <Eye size={16} /><span>{showTeacher ? 'Мұғалім' : 'Оқушы'}</span>
              </button>
            )}
          </div>
        </div>
        <div className="cp-prog-track" aria-hidden="true">
          <div className="cp-prog-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      {/* 2. Бір ғана оқу бағаны — дәл осы сәтте ТЕК 1 кезең көрсетіледі! */}
      <div className="cp-single-col">
        <main className="cp-main">
          {isLiveRoom && !showTeacher && liveState?.status === 'paused' && (
            <div role="status" className="cp-live-banner warn">
              <b>⏸️ Мұғалім сабақты уақытша кідіртті</b> — сенің барлық жобаң сақталды. Жалғастыруды күте тұр!
            </div>
          )}
          {isLiveRoom && !showTeacher && liveState?.status === 'ended' && (
            <div role="status" className="cp-live-banner ok">
              <b>✅ Тірі сабақ аяқталды (Қайталау режимі)</b> — тарихи бағаларың сақталды, кейінгі әрекеттер тек жаттығу ретінде өтеді.
            </div>
          )}
          {isLiveRoom && !showTeacher && liveState?.catchUp && !catchUpDismissed && (
            <div role="status" className="cp-live-banner info">
              <div>
                <b>🕒 Кешігіп қосылу бойынша қысқаша мазмұн:</b> {liveState.catchUp.tip}
                {liveState.catchUp.passedStages?.length > 0 && (
                  <small style={{ display: 'block', marginTop: 4 }}>Өтілгендер: {liveState.catchUp.passedStages.join(' · ')}</small>
                )}
              </div>
              <button type="button" className="cp-pill-btn" onClick={() => setCatchUpDismissed(true)}>Түсінікті</button>
            </div>
          )}
          {liveSyncNotice && (
            <div role="status" className="cp-live-banner info">📡 {liveSyncNotice}</div>
          )}
          {isLiveRoom && !showTeacher && liveState?.status !== 'ended' && (
            <div className="cp-live-submit-bar">
              <span>Тірі сабақ: <b>{liveState?.className || sessionId}</b> · Код: <code>{liveState?.joinCode || '—'}</code></span>
              <button type="button" className="cp-pri-btn" onClick={() => flushLiveSubmission()}>
                {syncBadge === 'sending' ? 'Жіберілуде…' : syncBadge === 'unsent' ? 'Қайта жіберу (кезекте)' : 'Жауапты серверге тапсыру'}
              </button>
            </div>
          )}

          {showTeacher && (
            <aside className="cp-teacher-card" aria-label="Мұғалім нұсқаулығы">
              <div className="cp-tc-top">
                <span className="cp-tc-tag">Мұғалім панелі · {stage.startMin}–{stage.endMin} мин ({stage.minutes} мин)</span>
                <div className="cp-inline-row">
                  {isGradedSession && (
                    <button type="button" className={`cp-mini-pill ${serverReleased ? 'ok' : ''}`} onClick={toggleTeacherRelease}>
                      {serverReleased ? <><Unlock size={13} />Түсіндірме ашық (жабу)</> : <><Lock size={13} />Түсіндірмені сыныпқа ашу</>}
                    </button>
                  )}
                  <span className="cp-tc-own">{stage.owner === 'ayala' ? '🟢 Ayala' : '📘 Мұғалім'}</span>
                </div>
              </div>
              <p className="cp-tc-inst"><b>Қазіргі нұсқау:</b> {stage.teacherGuide}</p>
              <p className="cp-tc-resp"><b>Ұсынылатын жауап / кілт (тек мұғалімге):</b> {stage.teacherResponse}</p>
            </aside>
          )}

          <section className="cp-card">
            <div className="cp-stage-top">
              <div>
                <span className={`cp-owner-pill ${stage.owner}`}>
                  {stage.owner === 'ayala' ? `🟢 Ayala · ${stage.startMin}–${stage.endMin} мин (${stage.minutes} мин)` : `📘 Мұғалім · ${stage.startMin}–${stage.endMin} мин (${stage.minutes} мин)`}
                </span>
                <h2>{stageIdx + 1}/13 · {stage.label}</h2>
              </div>
              <button type="button" className="cp-speak-btn"
                onClick={() => speak(`${stage.label}. ${stage.learnerPrompt || ''}`, { force: true })}
                aria-label="Осы кезеңді дауыстап оқу">
                <Volume2 size={18} /><span>Тыңдау</span>
              </button>
            </div>

            <p className="cp-lead">{stage.learnerPrompt}</p>

            {/* --- 1. Сәлемдесу және көңіл күй (0–3 мин) --- */}
            {stage.id === 'welcome' && (
              <div className="cp-block">
                <div className="cp-obj-box">
                  <b>Сабақтың оқу мақсаттары:</b>
                  <ul>{plan.objectives.map(o => <li key={o.code}><code>{o.code}</code> — {o.text}</li>)}</ul>
                  <small>📗 {plan.textbook.publisher}: {plan.textbook.title} ({plan.textbook.ref})</small>
                </div>
                <p className="cp-field-lbl">Қазір көңіл күйің қалай? (міндетті емес · академиялық бағаға әсер етпейді)</p>
                <div className="cp-mood-grid">
                  {moodChoices.map(m => (
                    <button key={m.id} type="button"
                      className={`cp-mood-btn ${draft.moodStart === m.id ? 'on' : ''}`}
                      aria-pressed={draft.moodStart === m.id}
                      onClick={() => {
                        uiSound('tap')
                        patchDraft({ moodStart: m.id, moodSkipped: false })
                        sendCheckin('start', m.id, false, moodShareStart)
                        const say = m.voice || (DEFAULT_MOODS.find(x => x.id === m.id)?.voice) || `${m.t}! Сабақты бірге бастайық!`
                        if (!showTeacher && app?.settings?.voice !== false) speak(say, { voice: m.id === 'tired' || m.id === 'worried' ? 'Leda' : 'Sulafat' })
                      }}>
                      <span>{m.e}</span><b>{m.t}</b>
                    </button>
                  ))}
                </div>
                {!showTeacher && (
                  <label className="cp-inline-row" style={{ fontSize: 12.5, color: '#3B566A', fontWeight: 700 }}>
                    <input type="checkbox" checked={moodShareStart} onChange={e => { setMoodShareStart(e.target.checked); if (draft.moodStart) sendCheckin('start', draft.moodStart, false, e.target.checked) }} />
                    <span>Мұғаліммен рұқсатпен бөлісу (өшірулі болса — тек өзіңе сақталады, сыныпта ≥5 анонимді жиынтық)</span>
                  </label>
                )}
                <div className="cp-inline-row">
                  <button type="button" className="cp-ghost-btn"
                    onClick={() => { uiSound('tap'); patchDraft({ moodStart: null, moodSkipped: true }); sendCheckin('start', null, true, false); goStage(stageIdx + 1) }}>
                    Көңіл күйді өткізу →
                  </button>
                  {draft.moodStart && <span className="cp-ok-pill"><CheckCircle2 size={15} />{moodShareStart ? 'Рұқсатпен бөлісілді!' : 'Жеке сақталды!'} Бастауға дайынбыз.</span>}
                </div>
              </div>
            )}

            {/* --- 2. Алдыңғы білім (3–5 мин) --- */}
            {stage.id === 'recall' && (
              <div className="cp-block">
                <label className="cp-field">
                  <span>Қысқа жауабың немесе мысалың (жергілікті жобада сақталады):</span>
                  <textarea rows={3} value={draft.recallText} maxLength={300}
                    placeholder="Мысалыңды осында жаз…"
                    onChange={e => patchDraft({ recallText: e.target.value })} />
                </label>
              </div>
            )}

            {/* --- 3. Ашылу мәселесі (5–7 мин) --- */}
            {stage.id === 'problem' && (
              <div className="cp-block">
                <div className="cp-choice-list">
                  {(stage.options || []).map(opt => {
                    const picked = draft.problemPick === opt.id
                    return (
                      <button key={opt.id} type="button"
                        className={`cp-choice ${picked ? (opt.safe ? 'ok' : 'warn') : ''}`}
                        onClick={() => { uiSound('tap'); if (opt.safe) chime('ok'); patchDraft({ problemPick: opt.id }) }}>
                        {opt.text}
                      </button>
                    )
                  })}
                </div>
                {draft.problemPick && (
                  <div role="status" className={`cp-fb ${stage.options.find(o => o.id === draft.problemPick)?.safe ? 'ok' : 'warn'}`}>
                    {stage.options.find(o => o.id === draft.problemPick)?.safe
                      ? '✅ Керемет болжам! Енді себебін бір сөйлеммен жазып, сабақ мақсатымен байланыстыр.'
                      : '💡 Қызық болжам — енді тағы бір нұсқаны салыстырып, неге екенін төменге жазып көр.'}
                  </div>
                )}
                <label className="cp-field">
                  <span>1 себеп жаз:</span>
                  <textarea rows={2} value={draft.problemReason} maxLength={240}
                    placeholder={stage.reasonPlaceholder || 'Себебін қысқа жаз…'}
                    onChange={e => patchDraft({ problemReason: e.target.value })} />
                </label>
              </div>
            )}

            {/* --- 4. Бейнесабақ (7–11 мин) --- */}
            {stage.id === 'video' && (
              <div className="cp-block">
                <LessonVideoPlayer plan={plan} />

                <label className="cp-field">
                  <span>1 минуттық бақылау сұрағы: {plan.media.checkpointQuestion}</span>
                  <textarea rows={2} value={draft.videoCheck} maxLength={240}
                    placeholder="Болжамыңды немесе жауабыңды жаз…"
                    onChange={e => patchDraft({ videoCheck: e.target.value })} />
                </label>
                {showTeacher && (
                  <div className="cp-key-box">🔑 <b>Тек мұғалімге арналған үлгі жауап:</b> {plan.media.checkpointAnswer}</div>
                )}
              </div>
            )}

            {/* --- 5. Мұғалім мысалы және оқулық (11–15 мин) --- */}
            {stage.id === 'example' && (
              <div className="cp-block">
                <div className="cp-book-card">
                  <div>
                    <span className="cp-eyebrow">Ішкі оқу материалы + библиография</span>
                    <h3>{tbInfo?.title || plan.textbook.title}</h3>
                    <p>Беттер: <b>{plan.textbook.ref}</b>{tbInfo ? ` · ${tbInfo.authors}, ${tbInfo.year}` : ''}</p>
                  </div>
                  <div className="cp-inline-row">
                    <button type="button" className="cp-pri-btn" onClick={() => openDeskTool('resources')}>
                      <BookOpen size={17} />Ішкі ресурстарды ашу
                    </button>
                    {showTeacher && tbUrl && (
                      <a className="cp-pill-btn" href={tbUrl} target="_blank" rel="noreferrer">
                        PDF ({tbPage}-бет) <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                </div>
                <div className="cp-obj-box">
                  <b>Сабақтың негізгі қадамдары:</b>
                  <ul>{plan.media.transcript.map((t, i) => <li key={i}>{t}</li>)}</ul>
                </div>
              </div>
            )}

            {/* --- 6. Сынып пульсі (15–17 мин) --- */}
            {stage.id === 'pulse' && (
              <div className="cp-block">
                <p className="cp-field-lbl">Түсіну пульсі (15–17 мин · оқу өлшемі, көңіл күй мен бағадан бөлек):</p>
                <div className="cp-pulse-grid">
                  {PULSE_OPTS.map(o => (
                    <button key={o.id} type="button"
                      className={`cp-pulse-btn ${draft.pulse === o.id ? 'on' : ''}`}
                      aria-pressed={draft.pulse === o.id}
                      onClick={() => { uiSound('tap'); patchDraft({ pulse: o.id }); sendPulse(o.id) }}>
                      <span>{o.e}</span><b>{o.t}</b><small>{o.d}</small>
                    </button>
                  ))}
                </div>
                {(draft.pulse === 'mixed' || draft.pulse === 'hard') && (
                  <div role="status" className="cp-fb warn">
                    <b>💡 Жеңілірек мысал (қолдау):</b> {plan.assistantHints[2]?.text}
                  </div>
                )}
                {draft.pulse === 'clear' && (
                  <div role="status" className="cp-fb ok">✅ Тамаша! Анонимді белгің сақталды — келесі жұптық практикаға дайынсың.</div>
                )}
              </div>
            )}

            {/* --- 7. Жұптық практика 1+6+1 мин (17–25 мин) --- */}
            {stage.id === 'practice' && (
              <div className="cp-block">
                <div className="cp-pair-bar">
                  <span><b>1 мин · Жұптық рөл:</b></span>
                  <div className="cp-inline-row">
                    {(plan.practiceConfig?.pairRoles || []).map(roleName => (
                      <button key={roleName} type="button"
                        className={`cp-pill-btn ${draft.pairRole === roleName ? 'on' : ''}`}
                        onClick={() => { uiSound('tap'); patchDraft({ pairRole: roleName }) }}>
                        {roleName}
                      </button>
                    ))}
                    <button type="button" className="cp-pill-btn" onClick={() => openDeskTool('pair')}>
                      <Users size={15} />Жұп панелі
                    </button>
                  </div>
                </div>

                <PracticeWidget kind={plan.practiceConfig?.widget} value={draft.practiceData} onChange={onPracticeUpdate} />

                {/* 8–11-сыныптарда Python терминалын тікелей сабақ үстелінен ашу */}
                <div className="cp-tools-box">
                  <b>Ішкі құралдар және байланысты зертханалар (сыртқы сайтсыз):</b>
                  <div className="cp-inline-row">
                    {hasPython && (
                      <button type="button" className="cp-tool-btn" onClick={() => openDeskTool('python')}>
                        <TerminalSquare size={15} />Python терминалы (ішкі)
                      </button>
                    )}
                    <button type="button" className="cp-tool-btn" onClick={() => openDeskTool('calc')}>
                      <Calculator size={15} />Калькулятор (ішкі)
                    </button>
                    <button type="button" className="cp-tool-btn" onClick={() => openDeskTool('resources')}>
                      <BookOpen size={15} />Ресурстар және файлдар
                    </button>
                    {(plan.practiceConfig?.tools || []).map(tl => (
                      <button key={tl.href} type="button"
                        className={`cp-tool-btn ${tl.extension ? 'ext' : ''}`}
                        onClick={() => openLinkedTool(tl.href)}>
                        <span>{tl.label}</span><ExternalLink size={14} />
                      </button>
                    ))}
                  </div>
                  {plan.practiceConfig?.stretchPrompt && <p className="cp-stretch">⭐ {plan.practiceConfig.stretchPrompt}</p>}
                </div>

                <label className="cp-field">
                  <span>1 мин · Жеке түсіндірмеңді сақта (тексеруге жіберіледі):</span>
                  <textarea rows={2} value={draft.practiceNote} maxLength={400}
                    placeholder="Жұбыңмен таңдаған шешімді және неге дұрыс екенін 1–2 сөйлеммен жаз…"
                    onChange={e => onPracticeNoteChange(e.target.value)} />
                </label>

                {draft.waitingReview && (
                  <div role="status" className="cp-status-pill">
                    ⏳ Жұмыс жобасы жергілікті сақталды · Мұғалім тексеруін күтуде ({score.practicePoints}/{score.practiceMax} дескриптор)
                  </div>
                )}
              </div>
            )}

            {/* --- 8. Жұптық қорғау (25–27 мин) --- */}
            {stage.id === 'share' && (
              <div className="cp-block">
                <div className="cp-obj-box">
                  <b>Жұптық ортақ дәлел:</b>
                  <p>{draft.pair?.sharedEvidence || '«Жұп» қойындысында ортақ дәлел жазсаң, ол осында көрінеді.'}</p>
                  <b>Жеке түсіндірмең ({draft.pairRole || 'Жұп'}):</b>
                  <p>{draft.practiceNote || 'Алдыңғы кезеңде қысқа жазба қалдырсаң, ол дәл осында көрінеді.'}</p>
                </div>
                <div className="cp-obj-box">
                  <b>Табыс критерийлерімен салыстыр:</b>
                  <ul>{plan.practiceRubric.map(r => <li key={r.id}><code>{r.objectiveCode}</code> — {r.title}</li>)}</ul>
                </div>
              </div>
            )}

            {/* --- 9. 2 минуттық сергіту (27–29 мин) --- */}
            {stage.id === 'break' && (
              <div className="cp-block">
                <div className="cp-break-card">
                  <div className="cp-break-top">
                    <b>🌿 Экранға қарамай орындалатын 2 минуттық сергіту</b>
                    <div className="cp-timer">
                      <b>{fmtMinSec(breakSec)}</b>
                      <button type="button" className="cp-mini-btn" onClick={() => setBreakOn(v => !v)} aria-label={breakOn ? 'Кідірту' : 'Бастау'}>
                        {breakOn ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                      <button type="button" className="cp-mini-btn" onClick={() => { setBreakOn(false); setBreakSec(120) }} aria-label="Қайта бастау">
                        <RotateCcw size={14} />
                      </button>
                    </div>
                  </div>
                  <ol className="cp-break-steps">{(stage.steps || []).map((st, i) => <li key={i}>{st}</li>)}</ol>
                  {stage.seatedAlt && <p className="cp-seated">🪑 <b>Отырып орындау баламасы:</b> {stage.seatedAlt}</p>}
                </div>
              </div>
            )}

            {/* --- 10. Квиз-арена: Кеңес / Тексеру / Түсіндірмені ашу бөлек әрекеттер (29–33 мин) --- */}
            {stage.id === 'quiz' && (
              <div className="cp-block">
                <div className="cp-score-strip">
                  <span><b>Квиз нәтижесі:</b> {score.quizPoints} / {score.quizMax}</span>
                  <span>Мақсат: кемінде 3 / 4 {score.quizTargetMet ? '✅ Орындалды!' : ''}</span>
                  {isGradedSession && (
                    <span className="cp-rel-pill">
                      {serverReleased ? '🔓 Түсіндірмелер ашық' : '🔒 Түсіндірмені мұғалім ашады'}
                    </span>
                  )}
                </div>
                <div className="cp-quiz-list">
                  {plan.quiz.map((item, qIdx) => {
                    const picked = draft.quizPicks[item.id]
                    const checked = draft.quizAnswers[item.id]
                    const hasChecked = checked !== undefined && checked !== null
                    const isOk = checked === item.correct
                    const rev = draft.revealedItems[item.id]
                    const practiceOnly = !!draft.practiceOnlyItems[item.id]
                    return (
                      <article key={item.id} className={`cp-qcard ${hasChecked ? (isOk ? 'is-ok' : 'is-bad') : ''}`}>
                        <div className="cp-qtop">
                          <b>{qIdx + 1}-сұрақ</b>
                          <code>ОМ {item.objectiveCode}</code>
                          {practiceOnly && <span className="cp-po-tag">Жауап ашылды · тек жаттығу</span>}
                        </div>
                        <p className="cp-qt">{item.q}</p>
                        <div className="cp-qopts">
                          {item.options.map((opt, oIdx) => (
                            <button key={oIdx} type="button"
                              className={`cp-qopt ${picked === oIdx ? 'sel' : ''} ${hasChecked && checked === oIdx ? (oIdx === item.correct ? 'ok' : 'bad') : ''}`}
                              aria-pressed={picked === oIdx}
                              onClick={() => pickQuizOption(item, oIdx)}>
                              <span>{String.fromCharCode(65 + oIdx)}</span>{opt}
                            </button>
                          ))}
                        </div>

                        {/* Бөлек 3 әрекет: Кеңес (Hint) · Тексеру (Check) · Түсіндірмені ашу (Show explanation) */}
                        <div className="cp-inline-row">
                          <button type="button" className="cp-pill-btn" onClick={() => { uiSound('open'); setAssistOpen(true) }}>
                            <Lightbulb size={15} />Кеңес
                          </button>
                          <button type="button" className="cp-pri-btn" disabled={picked === undefined || picked === null}
                            onClick={() => checkQuizItem(item)}>
                            Тексеру
                          </button>
                          <button type="button" className="cp-pill-btn" onClick={() => requestExplanation(item)}>
                            <HelpCircle size={15} />Түсіндірмені ашу
                          </button>
                        </div>

                        {hasChecked && (
                          <div role="status" className={`cp-fb ${isOk ? 'ok' : 'warn'}`}>
                            {isOk ? `✅ ${item.feedbackOk}` : `💡 ${item.feedbackBad}`}
                          </div>
                        )}
                        {explainErr[item.id] && (
                          <div role="status" className="cp-fb warn">🔒 {explainErr[item.id]}</div>
                        )}
                        {rev && (
                          <div role="status" className="cp-key-box">
                            📖 <b>Ресми түсіндірме:</b> {rev.key ? `${rev.key} — ` : ''}{rev.explanation}
                            {practiceOnly && <small className="cp-po-note"> (Бұл сұрақ бойынша кейінгі әрекет тек жаттығу есебінде саналады.)</small>}
                          </div>
                        )}
                        {showTeacher && !rev && (
                          <div className="cp-key-box">🔑 <b>Кілт (тек мұғалімге):</b> {String.fromCharCode(65 + item.correct)} — {item.options[item.correct]}</div>
                        )}
                      </article>
                    )
                  })}
                </div>
              </div>
            )}

            {/* --- 11. Жиі қателерді талдау (33–39 мин) --- */}
            {stage.id === 'errors' && (
              <div className="cp-block">
                <div className="cp-obj-box">
                  <b>Оқулық дәлелімен салыстыру ({plan.textbook.ref}):</b>
                  <p>{stage.learnerPrompt}</p>
                  <button type="button" className="cp-pill-btn" onClick={() => openDeskTool('resources')}>
                    <BookOpen size={15} />Ішкі оқу ресурсын ашу
                  </button>
                </div>
                {score.quizAnswered > 0 && (
                  <div className="cp-score-strip">
                    <span>Сенің квиз нәтижең: <b>{score.quizPoints} / {score.quizMax}</b></span>
                    <button type="button" className="cp-pill-btn" onClick={() => goStage(plan.stages.findIndex(x => x.id === 'quiz'))}>
                      Қателерді түзету үшін квизге оралу
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* --- 12. Сабақты бағалау + Кеңейтілген Рефлексия (39–43 мин) --- */}
            {stage.id === 'reflect' && (
              <div className="cp-block">
                <p className="cp-field-lbl">Сабақ соңындағы көңіл күйің (39–43 мин · міндетті емес, бағаға әсер етпейді):</p>
                <div className="cp-mood-grid">
                  {DEFAULT_MOODS.map(m => (
                    <button key={m.id} type="button"
                      className={`cp-mood-btn ${draft.moodEnd === m.id ? 'on' : ''}`}
                      onClick={() => {
                        uiSound('tap')
                        patchDraft({ moodEnd: m.id })
                        sendCheckin('end', m.id, false, moodShareEnd)
                        const say = m.id === 'great' || m.id === 'ok'
                          ? 'Жарайсың! Бүгінгі сабақта тамаша еңбек еттің!'
                          : 'Сен бәрібір жарадың! Кішкентай демалыс алып, өзіңді мақтап қой.'
                        if (!showTeacher && app?.settings?.voice !== false) speak(say, { voice: m.id === 'tired' || m.id === 'worried' ? 'Leda' : 'Sulafat' })
                      }}>
                      <span>{m.e}</span><b>{m.t}</b>
                    </button>
                  ))}
                </div>
                {!showTeacher && (
                  <div className="cp-inline-row" style={{ fontSize: 12.5, color: '#3B566A', fontWeight: 700 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <input type="checkbox" checked={moodShareEnd} onChange={e => { setMoodShareEnd(e.target.checked); if (draft.moodEnd) sendCheckin('end', draft.moodEnd, false, e.target.checked) }} />
                      <span>Мұғаліммен рұқсатпен бөлісу (әдепкіде жеке)</span>
                    </label>
                    <button type="button" className="cp-ghost-btn" onClick={() => { patchDraft({ moodEnd: null }); sendCheckin('end', null, true, false) }}>
                      Өткізу
                    </button>
                  </div>
                )}
                <AssessmentReflectionPanel plan={plan} draft={draft} score={score} onPatch={patchDraft} showTeacher={showTeacher} />
              </div>
            )}

            {/* --- 13. Үй тапсырмасы: қосымша ішінде орындау және тапсыру (43–45 мин) --- */}
            {stage.id === 'homework' && (
              <div className="cp-block">
                <HomeworkPanel plan={plan} draft={draft} onPatch={patchDraft} showTeacher={showTeacher} />
                <div className="cp-inline-row">
                  <button type="button" className="cp-pri-btn" onClick={() => setExitModal(true)}><Sparkles size={17} />Сабақты аяқтау</button>
                  <button type="button" className="cp-ghost-btn" onClick={resetAttempt}><RotateCcw size={16} />Осы әрекетті қайта бастау</button>
                </div>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Десктоптағы оң жақ ықшам Ayala көмекші & питомец батырмасы (сұраныс бойынша ашылады!) */}
      {!showTeacher && !companionOpen && (
        <button
          type="button"
          onClick={() => { uiSound('open'); setCompanionOpen(true) }}
          aria-label="Ayala көмекшісі мен питомецті ашу"
          className="cp-comp-fab"
        >
          <span className="cp-comp-fab-ava" aria-hidden="true">
            <img src="/robots/psy.webp" alt="" className="w-full h-full object-contain rounded-full" />
          </span>
          <span className="cp-comp-fab-tx">
            <b>Ayala көмекші</b>
            <small>Қолдау &amp; 2 мин сергіту</small>
          </span>
        </button>
      )}

      {/* «Сабақ жоспары» толық 13 кезеңдік жылжымалы панель */}
      {planDrawerOpen && (
        <div className="cp-drawer-bg" role="dialog" aria-modal="true" aria-label="Сабақ жоспары" onClick={e => { if (e.target === e.currentTarget) setPlanDrawerOpen(false) }}>
          <aside className="cp-drawer">
            <div className="cp-drawer-h">
              <div>
                <b>Сабақ жоспары (45 мин)</b>
                <small>{plan.ayalaMinutes} мин Ayala · {plan.teacherMinutes} мин мұғалім</small>
              </div>
              <button type="button" className="cp-icon-btn" onClick={() => setPlanDrawerOpen(false)} aria-label="Жабу"><X size={18} /></button>
            </div>
            <div className="cp-drawer-body">
              <button type="button" onClick={() => { setPlanDrawerOpen(false); setViewMode('overview') }} className="cp-plan-ov-btn">
                ← Сабақ шолуына оралу
              </button>
              <ol className="cp-plan-list">
                {plan.stages.map((st, idx) => (
                  <li key={st.id}>
                    <button
                      type="button"
                      className={`cp-plan-item ${idx === stageIdx ? 'cur' : idx < stageIdx ? 'done' : ''}`}
                      aria-current={idx === stageIdx ? 'step' : undefined}
                      onClick={() => goStage(idx)}
                    >
                      <span className="cp-plan-num">{idx + 1}</span>
                      <span className="cp-plan-mid">
                        <b>{st.label}</b>
                        <small>{st.startMin}–{st.endMin} мин · {st.owner === 'ayala' ? 'Ayala' : 'Мұғалім'}</small>
                      </span>
                      {idx < stageIdx && <CheckCircle2 size={16} className="text-[#0F764A] shrink-0" />}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      )}

      {/* Ayala көмекші & питомец жылжымалы панелі (Desktop: оң жақ; Mobile: төменгі парақ) */}
      {!showTeacher && companionOpen && (
        <div className="cp-drawer-bg" role="dialog" aria-modal="true" aria-label="Ayala көмекшісі" onClick={e => { if (e.target === e.currentTarget) setCompanionOpen(false) }}>
          <aside className="cp-drawer cp-drawer-wide">
            <div className="cp-drawer-h">
              <div className="flex items-center gap-2.5">
                <img src="/robots/psy.webp" alt="Ayala көмекші" className="w-9 h-9 rounded-xl bg-[#EAF6FF] border border-[var(--border)] object-contain p-0.5" />
                <div>
                  <b>Ayala көмекші &amp; питомец</b>
                  <small>Таймер мен жауап жобаң сақталады</small>
                </div>
              </div>
              <button type="button" className="cp-icon-btn" onClick={() => setCompanionOpen(false)} aria-label="Жабу"><X size={18} /></button>
            </div>
            <div className="cp-drawer-body">
              <AyalaCompanion
                plan={plan}
                stage={stage}
                draft={draft}
                online={online}
                isVisible={companionOpen}
                onJumpStage={(idx) => { goStage(idx); setCompanionOpen(false) }}
                onOpenTool={(tid) => { setCompanionOpen(false); openDeskTool(tid) }}
                onReturnToTask={() => setCompanionOpen(false)}
              />
            </div>
          </aside>
        </div>
      )}

      {/* Толық экранды ішкі құрал парағы (Python, Калькулятор, Ресурстар, Жұп, Үй жұмысы) */}
      {mobileSheet && (
        <div className="cp-sheet-bg" role="dialog" aria-modal="true" aria-label="Сабақ құралы">
          <div className="cp-sheet">
            <div className="cp-sheet-h">
              <button type="button" className="cp-pri-btn" onClick={() => { uiSound('tap'); setMobileSheet(null) }}>
                ← Сабаққа оралу ({stageIdx + 1} / {plan.stages.length})
              </button>
              <b>{TOOL_TABS.find(t => t.id === mobileSheet)?.label}</b>
              <button type="button" className="cp-icon-btn" onClick={() => setMobileSheet(null)} aria-label="Жабу"><X size={18} /></button>
            </div>
            <div className="cp-sheet-body">
              {renderToolContent(mobileSheet)}
            </div>
          </div>
        </div>
      )}

      {/* Шығу растау терезесі: жобаның қалай сақталатынын анық түсіндіреді */}
      {exitModal && (
        <div className="cp-modal-bg" role="dialog" aria-modal="true" aria-label="Сабақтан шығу">
          <div className="cp-modal">
            <div className="cp-modal-h">
              <b>Сабақтан шығасың ба?</b>
              <button type="button" className="cp-icon-btn" onClick={() => setExitModal(false)} aria-label="Жабу"><X size={18} /></button>
            </div>
            <p className="cp-modal-sub">
              💾 Сенің барлық жауаптарың, Python кодың, үй тапсырмаң және рефлексия жобаң құрылғыда автоматты сақталды.
              Кейін дәл осы <b>{stageIdx + 1}/13</b> кезеңінен жалғастыра аласың!
            </p>
            <div className="cp-inline-row">
              <button type="button" className="cp-pri-btn" onClick={() => setExitModal(false)}>Сабаққа оралу</button>
              <button type="button" className="cp-ghost-btn" onClick={onExit}>Сабақтар тізіміне шығу</button>
            </div>
          </div>
        </div>
      )}

      {/* 3 деңгейлі Білгір оқу көмекшісі */}
      {assistOpen && (
        <div className="cp-modal-bg" role="dialog" aria-modal="true" aria-label="Білгір оқу көмекшісі">
          <div className="cp-modal">
            <div className="cp-modal-h">
              <b>🤖 Білгір · 3 деңгейлі қолдау</b>
              <button type="button" className="cp-icon-btn" onClick={() => setAssistOpen(false)} aria-label="Жабу"><X size={18} /></button>
            </div>
            <p className="cp-modal-sub">Көмек сұрау академиялық бағаны төмендетпейді. Деңгейді ретімен аш:</p>
            <div className="cp-inline-row">
              {plan.assistantHints.map(h => (
                <button key={h.level} type="button"
                  className={`cp-pill-btn ${hintLevel >= h.level ? 'on' : ''}`}
                  onClick={() => { uiSound('tap'); setHintLevel(h.level) }}>
                  {h.level}. {h.title}
                </button>
              ))}
            </div>
            <div className="cp-hints">
              {plan.assistantHints.filter(h => h.level <= hintLevel).map(h => (
                <div key={h.level} className="cp-hint-item">
                  <b>{h.level}-деңгей · {h.title}</b>
                  <p>{h.text}</p>
                </div>
              ))}
            </div>
            {plan.grade >= 5 && (
              <form className="cp-ai-form" onSubmit={askAssistantLive}>
                <input value={aiQ} maxLength={240} onChange={e => setAiQ(e.target.value)}
                  placeholder="Білгірге осы қадам бойынша сұрақ қой…" aria-label="Білгірге сұрақ" />
                <button type="submit" className="cp-pri-btn" disabled={aiBusy || !aiQ.trim()}>
                  {aiBusy ? '…' : 'Сұрау'}
                </button>
              </form>
            )}
            {aiReply && <div className="cp-fb ok">{aiReply}</div>}
          </div>
        </div>
      )}

      {/* Бір ғана төменгі әрекет жолағы */}
      <nav className="cp-bar" aria-label="45 минуттық сабақ басқару жолағы">
        <div className="cp-bar-in">
          <button type="button" className="cp-bar-btn" disabled={isFirst} onClick={() => goStage(stageIdx - 1)}>
            <ChevronLeft size={18} /><span>Артқа</span>
          </button>
          <div className="cp-bar-mid">
            {hasPython && (
              <button type="button" className="cp-bar-btn" onClick={() => openDeskTool('python')}>
                <TerminalSquare size={17} /><span>Python</span>
              </button>
            )}
            <button type="button" className="cp-bar-btn" onClick={() => openDeskTool('calc')}>
              <Calculator size={17} /><span>Кальк.</span>
            </button>
            <button type="button" className="cp-bar-btn" onClick={() => openDeskTool('resources')}>
              <BookOpen size={17} /><span>Ресурс</span>
            </button>
            <button type="button" className="cp-bar-btn" onClick={() => !showTeacher ? setCompanionOpen(true) : setAssistOpen(true)}>
              <MessageCircleQuestion size={17} /><span>{showTeacher ? 'Білгір' : 'Көмекші'}</span>
            </button>
          </div>
          {isLast ? (
            <button type="button" className="cp-bar-pri" onClick={() => setExitModal(true)}>
              <span>Аяқтау</span><ChevronRight size={18} />
            </button>
          ) : (
            <button type="button" className="cp-bar-pri" onClick={() => goStage(stageIdx + 1)}>
              <span>Әрі қарай</span><ChevronRight size={18} />
            </button>
          )}
        </div>
      </nav>
    </div>
  )
}

const CSS = `
.cp { min-height: 100dvh; padding: calc(env(safe-area-inset-top, 0px) + 12px) 16px calc(env(safe-area-inset-bottom, 0px) + 96px); max-width: 960px; margin: 0 auto; font-family: var(--ff-text, 'Noto Sans', sans-serif); color: var(--ink, #0F2537); display: grid; gap: 16px; align-content: start; }
.cp-head-clean { display: grid; gap: 0; padding: 0; border-radius: 22px; background: #fff; border: 1.5px solid var(--border); box-shadow: var(--shadow-1); overflow: hidden; }
.cp-hrow-clean { display: flex; align-items: center; gap: 12px; padding: 12px 14px; flex-wrap: wrap; }
.cp-title-clean { flex: 1 1 240px; min-width: 0; }
.cp-title-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
.cp-step-pill { flex: none; padding: 4px 11px; border-radius: 999px; background: var(--ayala-grad); color: #fff; font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
.cp-title-clean h1 { margin: 0; font-family: var(--ff-display); font-weight: 800; font-size: clamp(17px, 2.2vw, 22px); line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp-sub-clean { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 3px; font-size: 12.5px; color: var(--muted); font-weight: 700; }
.cp-h-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cp-prog-track { height: 5px; width: 100%; background: var(--surface-subtle); }
.cp-prog-fill { height: 100%; background: var(--ayala-grad); transition: width .28s ease; }
.cp-single-col { max-width: 860px; width: 100%; margin: 0 auto; }
.cp-comp-fab { position: fixed; right: 20px; bottom: 88px; z-index: 60; display: none; align-items: center; gap: 10px; padding: 10px 16px 10px 10px; border-radius: 999px; background: var(--ayala-grad); color: #fff; border: 2px solid rgba(255,255,255,.55); box-shadow: 0 18px 36px -14px rgba(22,115,214,.75); cursor: pointer; transition: transform .2s ease; }
.cp-comp-fab:hover { transform: translateY(-2px); }
@media (min-width: 1024px) { .cp-comp-fab { display: inline-flex; } }
.cp-comp-fab-ava { width: 40px; height: 40px; border-radius: 50%; background: #fff; padding: 2px; display: grid; place-items: center; overflow: hidden; box-shadow: 0 2px 6px rgba(15,37,55,.15); }
.cp-comp-fab-tx { display: flex; flex-direction: column; text-align: left; line-height: 1.15; }
.cp-comp-fab-tx b { font-size: 13.5px; font-weight: 800; }
.cp-comp-fab-tx small { font-size: 11px; opacity: .9; font-weight: 600; }
.cp-drawer-bg { position: fixed; inset: 0; z-index: 95; background: rgba(15, 37, 55, .42); backdrop-filter: blur(2px); display: flex; justify-content: flex-end; }
.cp-drawer { width: min(420px, 100vw); height: 100%; background: #fff; display: flex; flex-direction: column; box-shadow: -12px 0 40px rgba(15, 37, 55, .24); }
.cp-drawer-wide { width: min(480px, 100vw); }
.cp-drawer-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 16px; border-bottom: 1.5px solid var(--border); background: var(--surface-raised); }
.cp-drawer-h b { display: block; font-size: 16px; color: var(--ink); }
.cp-drawer-h small { display: block; font-size: 12.5px; color: var(--muted); font-weight: 600; }
.cp-drawer-body { flex: 1; overflow-y: auto; padding: 14px; display: grid; gap: 10px; align-content: start; }
.cp-plan-ov-btn { width: 100%; min-height: 44px; padding: 0 14px; border-radius: 14px; background: var(--primary-soft); color: var(--primary-soft-ink); font-size: 13.5px; font-weight: 800; text-align: left; border: 1px solid var(--border-strong); }
.cp-plan-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.cp-plan-item { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 16px; background: var(--surface-raised); border: 1.5px solid var(--border); text-align: left; transition: border-color .16s; }
.cp-plan-item.cur { background: var(--primary-soft); border-color: var(--primary); }
.cp-plan-item.done { background: #F1FBF6; border-color: #A7E3C6; }
.cp-plan-num { width: 30px; height: 30px; border-radius: 10px; background: #fff; border: 1px solid var(--border); display: grid; place-items: center; font-size: 13px; font-weight: 800; color: var(--primary); flex: none; }
.cp-plan-item.cur .cp-plan-num { background: var(--primary); color: #fff; border-color: var(--primary); }
.cp-plan-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.cp-plan-mid b { font-size: 14px; color: var(--ink); line-height: 1.25; }
.cp-plan-mid small { font-size: 12px; color: var(--muted); font-weight: 600; }
.cp-head { display: grid; gap: 10px; padding: 14px; border-radius: 22px; background: var(--surface, #fff); border: 1.5px solid var(--border, #D6E4F0); box-shadow: var(--shadow-1); }
.cp-hrow { display: flex; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
.cp-icon-btn { width: 44px; height: 44px; border-radius: 14px; background: var(--surface-raised, #F7FBFF); border: 1.5px solid var(--border, #D6E4F0); display: grid; place-items: center; color: var(--ink, #12242E); flex: none; cursor: pointer; }
.cp-title-wrap { flex: 1 1 240px; min-width: 0; }
.cp-meta-line { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 4px; }
.cp-badge { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 800; background: var(--primary-soft, #E6F2FC); color: var(--primary-soft-ink, #135085); }
.cp-badge.soft { background: #F1F5F9; color: #334E60; }
.cp-badge.warn { background: #FFF4DC; color: #8A4F00; }
.cp-badge.ok { background: #E6F7EF; color: #0F764A; }
.cp-title-wrap h1 { margin: 0; font-family: var(--ff-display, 'Noto Sans', sans-serif); font-weight: 800; font-size: clamp(20px, 2.6vw, 27px); line-height: 1.25; }
.cp-sub { margin: 3px 0 0; font-size: 13px; color: var(--muted, #4A6373); font-weight: 600; }
.cp-h-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.cp-pill-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 13px; border-radius: 999px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); color: var(--ink, #12242E); font-size: 13px; font-weight: 800; text-decoration: none; cursor: pointer; }
.cp-pill-btn.on { background: var(--ayala-grad); border-color: transparent; color: #fff; box-shadow: 0 6px 16px -8px rgba(14,165,233,.7); }
.cp-mini-pill { display: inline-flex; align-items: center; gap: 5px; min-height: 34px; padding: 0 10px; border-radius: 999px; border: 1.5px solid #D9AA4A; background: #fff; color: #6B4200; font-size: 12px; font-weight: 800; cursor: pointer; }
.cp-mini-pill.ok { background: #E6F7EF; border-color: #0F764A; color: #0B5937; }
.cp-rail-wrap { display: grid; gap: 8px; }
.cp-rail { display: flex; gap: 6px; overflow-x: auto; list-style: none; margin: 0; padding: 2px 0 6px; scrollbar-width: thin; }
.cp-rail li { flex: none; }
.cp-step { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-width: 112px; min-height: 54px; padding: 7px 10px; border-radius: 14px; background: var(--surface-raised, #F7FBFF); border: 1.5px solid var(--border, #D6E4F0); color: var(--ink, #12242E); text-align: left; cursor: pointer; }
.cp-step.done { background: #F1FBF6; border-color: #9BD7BD; }
.cp-step.cur { background: #E6F2FC; border-color: var(--primary, #1B6FB8); box-shadow: 0 0 0 2px rgba(27,111,184,.2); }
.cp-step-min { font: 800 11.5px var(--ff-mono, monospace); color: var(--primary, #1B6FB8); }
.cp-step-lbl { font-size: 12px; font-weight: 800; line-height: 1.2; max-width: 136px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp-step-own { font-style: normal; font-size: 10.5px; font-weight: 700; color: var(--muted, #4A6373); }
.cp-pace { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding-top: 6px; border-top: 1px solid var(--border, #D6E4F0); }
.cp-pace-meta { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 700; color: var(--muted, #4A6373); }
.cp-timer { display: inline-flex; align-items: center; gap: 6px; }
.cp-timer b { font: 800 14px var(--ff-mono, monospace); padding: 4px 8px; border-radius: 8px; background: #F1F5F9; }
.cp-mini-btn { width: 36px; height: 36px; border-radius: 10px; border: 1.5px solid var(--border-strong, #B7CFE2); background: #fff; display: grid; place-items: center; cursor: pointer; color: var(--ink, #12242E); }
.cp-mob-tools { display: flex; gap: 6px; overflow-x: auto; padding-top: 6px; border-top: 1px solid var(--border, #D6E4F0); }
.cp-mtool { flex: none; display: inline-flex; align-items: center; gap: 5px; min-height: 42px; padding: 0 11px; border-radius: 12px; border: 1.5px solid var(--border-strong, #B7CFE2); background: #F7FBFF; color: var(--ink, #12242E); font-size: 12.5px; font-weight: 800; cursor: pointer; }
.cp-mtool.on { background: var(--primary, #1B6FB8); border-color: var(--primary, #1B6FB8); color: #fff; }
/* Сынып үстелі: 2 баған (≥1080px), тар экранда 1 баған + парақ */
.cp-desk { display: grid; grid-template-columns: minmax(0, 1.38fr) minmax(340px, 0.92fr); gap: 14px; align-items: start; }
.cp-live-banner { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 12px 16px; border-radius: 16px; font-size: 13.5px; line-height: 1.4; }
.cp-live-banner.warn { background: #fffbeb; border: 1.5px solid #f59e0b; color: #92400e; }
.cp-live-banner.ok { background: #ecfdf5; border: 1.5px solid #34d399; color: #065f46; }
.cp-live-banner.info { background: #eff6ff; border: 1.5px solid #60a5fa; color: #1e40af; }
.cp-live-submit-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 14px; border-radius: 14px; background: #fff; border: 1.5px solid #bae6fd; font-size: 13.5px; color: #0f172a; }
.cp-aside { position: sticky; top: 12px; max-height: calc(100dvh - 104px); display: flex; flex-direction: column; border-radius: 22px; background: var(--surface-raised, #F7FBFF); border: 1.5px solid var(--border, #D6E4F0); box-shadow: var(--shadow-1); overflow: hidden; }
.cp-aside-tabs { display: flex; flex-wrap: wrap; gap: 5px; padding: 10px; background: #fff; border-bottom: 1px solid var(--border, #D6E4F0); }
.cp-atab { display: inline-flex; align-items: center; gap: 5px; min-height: 38px; padding: 0 10px; border-radius: 10px; border: 1.5px solid var(--border, #D6E4F0); background: #F7FBFF; color: var(--ink-2, #2B4251); font-size: 12px; font-weight: 800; cursor: pointer; }
.cp-atab.on { background: var(--primary, #1B6FB8); border-color: var(--primary, #1B6FB8); color: #fff; }
.cp-aside-body { padding: 12px; overflow-y: auto; flex: 1; }
@media (min-width: 1080px) { .cp-mob-tools { display: none; } }
@media (max-width: 1079px) { .cp-desk { grid-template-columns: 1fr; } .cp-aside { display: none; } }

.cp-main { display: grid; gap: 12px; }
.cp-teacher-card { padding: 14px 16px; border-radius: 18px; background: #FFFBF0; border: 1.5px solid #EBC779; display: grid; gap: 6px; }
.cp-tc-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; font-weight: 800; color: #7A4600; }
.cp-tc-inst, .cp-tc-resp { margin: 0; font-size: 14px; line-height: 1.45; color: #2D220A; }
.cp-card { padding: 22px 24px; border-radius: 24px; background: var(--surface, #fff); border: 1.5px solid var(--border, #D6E4F0); box-shadow: var(--shadow-2); display: grid; gap: 16px; }
.cp-stage-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.cp-stage-top h2 { margin: 6px 0 0; font-family: var(--ff-display, 'Noto Sans', sans-serif); font-weight: 800; font-size: clamp(20px, 2.3vw, 25px); color: var(--ink); }
.cp-owner-pill { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 800; }
.cp-owner-pill.ayala { background: #E6F7EF; color: #0F764A; }
.cp-owner-pill.teacher { background: #E6F2FC; color: #135085; }
.cp-speak-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border-radius: 14px; background: var(--primary-soft, #E6F2FC); color: var(--primary-soft-ink, #135085); border: 1.5px solid #BFDDF7; font-weight: 800; font-size: 13.5px; cursor: pointer; }
.cp-lead { margin: 0; font-size: 15.5px; line-height: 1.55; color: var(--ink-2, #2B4251); font-weight: 600; }
.cp.is-kid .cp-lead { font-size: 17.5px; }
.cp-block { display: grid; gap: 12px; }
.cp-obj-box { padding: 12px 14px; border-radius: 16px; background: var(--surface-raised, #F7FBFF); border: 1.5px solid var(--border, #D6E4F0); display: grid; gap: 6px; font-size: 14px; }
.cp-obj-box ul { margin: 0; padding-left: 18px; display: grid; gap: 4px; }
.cp-obj-box code { font-family: var(--ff-mono, monospace); font-weight: 800; color: var(--primary, #1B6FB8); background: #E6F2FC; padding: 1px 6px; border-radius: 6px; }
.cp-field-lbl { margin: 0; font-size: 14px; font-weight: 800; }
.cp-mood-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; }
.cp-mood-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; min-height: 78px; padding: 12px; border-radius: 18px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); cursor: pointer; transition: border-color .15s, background .15s, transform .15s; }
.cp-mood-btn:hover { border-color: var(--primary); transform: translateY(-1px); }
.cp-mood-btn span { font-size: 28px; }
.cp-mood-btn b { font-size: 14px; font-weight: 800; color: var(--ink, #0F2537); }
.cp-mood-btn.on { background: var(--primary-soft, #E6F2FC); border-color: var(--primary, #0EA5E9); box-shadow: 0 0 0 3px rgba(14,165,233,.18); }
.cp-inline-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.cp-ghost-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 15px; border-radius: 14px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); font-weight: 800; font-size: 14px; color: var(--ink, #0F2537); cursor: pointer; }
.cp-pri-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 0 18px; border-radius: 14px; background: var(--ayala-grad); color: #fff; font-weight: 800; font-size: 14px; border: 0; text-decoration: none; cursor: pointer; box-shadow: 0 8px 20px -10px rgba(14,165,233,.65); }
.cp-pri-btn:disabled { opacity: .45; cursor: not-allowed; }
.cp-ok-pill { display: inline-flex; align-items: center; gap: 5px; font-size: 13.5px; font-weight: 800; color: #0F764A; }
.cp-field { display: grid; gap: 6px; font-size: 14px; font-weight: 800; }
.cp-field textarea { width: 100%; border-radius: 14px; border: 1.5px solid var(--border-strong, #B7CFE2); padding: 10px 12px; font: 600 14.5px/1.45 inherit; color: var(--ink, #12242E); background: #fff; }
.cp-choice-list, .cp-quiz-list, .cp-qopts { display: grid; gap: 8px; }
.cp-choice { min-height: 48px; padding: 12px 14px; border-radius: 14px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); text-align: left; font-size: 15px; font-weight: 700; color: var(--ink, #12242E); cursor: pointer; }
.cp-choice.ok { background: #E6F7EF; border-color: #0F764A; color: #0B5937; }
.cp-choice.warn { background: #FFF6E5; border-color: #C77A00; color: #7A4600; }
.cp-fb { padding: 11px 14px; border-radius: 14px; font-size: 13.5px; font-weight: 700; line-height: 1.45; }
.cp-fb.ok { background: #E6F7EF; border: 1.5px solid #9BD7BD; color: #0B5937; }
.cp-fb.warn { background: #FFF6E5; border: 1.5px solid #F0CC8C; color: #7A4600; }
.cp-video-card { border-radius: 18px; overflow: hidden; border: 1.5px solid var(--border, #D6E4F0); background: #fff; }
.cp-video-stage { padding: 18px; background: linear-gradient(135deg, #163C63, #1B6FB8); color: #fff; display: grid; gap: 8px; }
.cp-video-tag { font-size: 12px; font-weight: 800; opacity: .9; }
.cp-video-stage h3 { margin: 0; font-size: 20px; font-weight: 900; }
.cp-video-stage p { margin: 0; font-size: 14px; opacity: .92; }
.cp-caption-bar { padding: 10px 14px; background: #12242E; color: #fff; font-size: 13.5px; line-height: 1.45; }
.cp-transcript { padding: 12px 14px; background: #F7FBFF; font-size: 13.5px; display: grid; gap: 6px; }
.cp-transcript ul { margin: 0; padding-left: 18px; display: grid; gap: 4px; }
.cp-key-box { padding: 10px 12px; border-radius: 12px; background: #FFF8E1; border: 1.5px solid #EBC779; font-size: 13.5px; color: #5C3A00; }
.cp-po-tag { margin-left: auto; font-size: 11.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px; background: #FFF4DC; color: #8A4F00; }
.cp-po-note { display: block; margin-top: 3px; font-size: 12px; font-weight: 700; opacity: .85; }
.cp-book-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px; border-radius: 16px; background: #F3FBF7; border: 1.5px solid #9BD7BD; }
.cp-book-card h3 { margin: 4px 0; font-size: 17px; font-weight: 900; }
.cp-book-card p { margin: 0; font-size: 13.5px; color: var(--ink-2, #2B4251); }
.cp-eyebrow { font-size: 11.5px; font-weight: 900; text-transform: uppercase; letter-spacing: .04em; color: var(--primary, #1B6FB8); }
.cp-pulse-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.cp-pulse-btn { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; padding: 14px 10px; border-radius: 16px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); cursor: pointer; min-height: 92px; }
.cp-pulse-btn span { font-size: 28px; }
.cp-pulse-btn b { font-size: 15px; font-weight: 900; color: var(--ink, #12242E); }
.cp-pulse-btn small { font-size: 12.5px; color: var(--muted, #4A6373); }
.cp-pulse-btn.on { background: var(--primary-soft, #E6F2FC); border-color: var(--primary, #0EA5E9); box-shadow: 0 0 0 3px rgba(14,165,233,.18); }
.cp-pair-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 12px; border-radius: 14px; background: #F0F8FF; border: 1px solid #BFDDF7; font-size: 13.5px; }
.cp-tools-box { padding: 12px 14px; border-radius: 16px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); display: grid; gap: 8px; font-size: 13.5px; }
.cp-tool-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 13px; border-radius: 12px; background: #E6F2FC; color: #135085; border: 1.5px solid #BFDDF7; font-size: 13px; font-weight: 800; cursor: pointer; }
.cp-tool-btn.ext { background: #F7FBFF; color: var(--ink-2, #2B4251); border-color: var(--border, #D6E4F0); }
.cp-stretch { margin: 0; font-size: 13px; color: var(--muted, #4A6373); font-weight: 600; }
.cp-status-pill { padding: 10px 12px; border-radius: 12px; background: #FFF6E5; border: 1.5px solid #F0CC8C; color: #7A4600; font-size: 13.5px; font-weight: 800; }
.cp-break-card { padding: 16px; border-radius: 18px; background: linear-gradient(135deg, #EFFCF6, #F2F9FF); border: 1.5px solid #9BD7BD; display: grid; gap: 10px; }
.cp-break-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.cp-break-steps { margin: 0; padding-left: 20px; display: grid; gap: 8px; font-size: 15px; font-weight: 700; }
.cp-seated { margin: 0; padding: 10px 12px; border-radius: 12px; background: #fff; border: 1px solid #CBE7DA; font-size: 13.5px; }
.cp-score-strip { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 10px 14px; border-radius: 14px; background: #E6F2FC; color: #123D66; font-size: 13.5px; font-weight: 700; }
.cp-rel-pill { padding: 3px 9px; border-radius: 999px; background: #fff; font-size: 12px; font-weight: 800; }
.cp-qcard { padding: 14px; border-radius: 16px; background: var(--surface-raised, #F7FBFF); border: 1.5px solid var(--border, #D6E4F0); display: grid; gap: 10px; }
.cp-qcard.is-ok { background: #F3FCF7; border-color: #9BD7BD; }
.cp-qcard.is-bad { background: #FFF8F0; border-color: #F0CC8C; }
.cp-qtop { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; }
.cp-qtop code { font-family: var(--ff-mono, monospace); font-weight: 800; color: var(--primary, #1B6FB8); background: #E6F2FC; padding: 2px 7px; border-radius: 6px; }
.cp-qt { margin: 0; font-size: 15.5px; font-weight: 800; color: var(--ink, #12242E); }
.cp-qopt { display: flex; align-items: center; gap: 10px; min-height: 46px; padding: 10px 12px; border-radius: 12px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); text-align: left; font-size: 14px; font-weight: 700; color: var(--ink, #12242E); cursor: pointer; }
.cp-qopt.sel { border-color: var(--primary, #1B6FB8); background: #EEF7FF; }
.cp-qopt > span { width: 28px; height: 28px; border-radius: 8px; background: #E6F2FC; color: #135085; font-weight: 900; display: grid; place-items: center; flex: none; }
.cp-qopt.ok { background: #E6F7EF; border-color: #0F764A; color: #0B5937; }
.cp-qopt.bad { background: #FCECEF; border-color: #C2253E; color: #961C30; }
.cp-modal-bg, .cp-sheet-bg { position: fixed; inset: 0; z-index: 90; background: rgba(18, 36, 46, .52); display: grid; place-items: center; padding: 14px; }
.cp-modal { width: min(520px, 100%); max-height: 85dvh; overflow-y: auto; padding: 18px; border-radius: 22px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); box-shadow: 0 24px 60px rgba(18,36,46,.32); display: grid; gap: 12px; }
.cp-sheet-bg { align-items: end; padding: 0; }
.cp-sheet { width: 100%; max-height: 92dvh; background: #F7FBFF; border-radius: 24px 24px 0 0; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 -16px 48px rgba(18,36,46,.34); }
.cp-sheet-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 14px; background: #fff; border-bottom: 1px solid var(--border, #D6E4F0); }
.cp-sheet-body { padding: 14px; overflow-y: auto; padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 20px); }
.cp-modal-h { display: flex; align-items: center; justify-content: space-between; font-size: 17px; }
.cp-modal-sub { margin: 0; font-size: 13.5px; color: var(--muted, #4A6373); line-height: 1.5; }
.cp-hints { display: grid; gap: 8px; }
.cp-hint-item { padding: 10px 12px; border-radius: 14px; background: #F7FBFF; border: 1px solid #D6E4F0; font-size: 14px; }
.cp-hint-item b { display: block; color: var(--primary, #1B6FB8); margin-bottom: 3px; font-size: 13px; }
.cp-hint-item p { margin: 0; white-space: pre-line; }
.cp-ai-form { display: flex; gap: 8px; }
.cp-ai-form input { flex: 1; min-width: 0; min-height: 44px; border-radius: 12px; border: 1.5px solid var(--border-strong, #B7CFE2); padding: 0 12px; font-size: 14px; }
.cp-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; padding: 10px 14px calc(env(safe-area-inset-bottom, 0px) + 10px); background: rgba(255,255,255,.96); backdrop-filter: blur(14px); border-top: 1.5px solid var(--border, #D6E4F0); }
.cp-bar-in { max-width: 1360px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cp-bar-mid { display: flex; gap: 6px; }
.cp-bar-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 44px; min-width: 44px; padding: 0 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); color: var(--ink, #12242E); font-weight: 800; font-size: 13.5px; text-decoration: none; cursor: pointer; }
.cp-bar-btn:disabled { opacity: .45; cursor: not-allowed; }
.cp-bar-pri { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 20px; border-radius: 14px; background: var(--ayala-grad); color: #fff; font-weight: 800; font-size: 14.5px; border: 0; cursor: pointer; box-shadow: 0 10px 22px -12px rgba(14,165,233,.7); }
@media (max-width: 640px) {
  .cp-pulse-grid { grid-template-columns: 1fr; }
  .cp-bar-btn span { display: none; }
}
`
