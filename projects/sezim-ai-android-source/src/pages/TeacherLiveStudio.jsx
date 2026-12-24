// 06-кезең: Мұғалімнің тірі сабақ студиясы (#/teacher/live):
// 6 ҚМЖ кітапханасы + сынып сүзгісі + нұсқаулық превью + «Сабақты бастау» + жоғары контрастылы QR + проектор режимі + нақты тізім.
import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import {
  Play, Pause, Square, ChevronRight, ChevronLeft, RefreshCw, Copy, Check,
  Monitor, Eye, Users, Clock, BookOpen, ShieldCheck, X, FileText, Video, Award, Edit3, QrCode, Sparkles
} from 'lucide-react'
import { CLASS_PLANS, CLASS_PLAN_IDS } from '../lesson/classPlans'
import { useApp } from '../lib/store'
import { liveApi, buildInviteUrl } from '../lib/liveApi'
import { LESSON_MATERIALS } from '../lib/kazakh'
import { uiSound, chime } from '../lib/fx'
import { SectionBlock, StatCard, StatusPill } from '../components/AyalaDashboardKit'

const GRADE_FILTERS = [
  { id: 'all', label: 'Барлық сыныптар' },
  { id: 2, label: '2-сынып' },
  { id: 3, label: '3-сынып' },
  { id: 6, label: '6-сынып' },
  { id: 8, label: '8-сынып' },
  { id: 10, label: '10-сынып' },
  { id: 11, label: '11-сынып' },
]

const STATUS_KK = {
  draft: { text: 'Жоба', tone: 'slate' },
  waiting: { text: 'Күту режимі (QR ашық)', tone: 'amber' },
  active: { text: 'Сабақ жүріп жатыр', tone: 'emerald' },
  paused: { text: 'Уақытша кідіртілді', tone: 'amber' },
  ended: { text: 'Аяқталды', tone: 'slate' },
}

const ROSTER_STATUS_META = {
  connected: { label: 'Қосылды', tone: 'emerald' },
  disconnected: { label: 'Үзілді', tone: 'amber' },
  not_joined: { label: 'Әлі қосылмады', tone: 'slate' },
}

function fmtClock(ts) {
  if (!ts) return '—'
  try {
    return new Date(ts).toLocaleTimeString('kk-KZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return '—'
  }
}

export default function TeacherLiveStudio() {
  const { s } = useApp()
  const profile = s.profile

  const [classes, setClasses] = useState([])
  const [sessions, setSessions] = useState([])
  const [activeId, setActiveId] = useState('')
  const [gradeFilter, setGradeFilter] = useState('all')
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedLessonId, setSelectedLessonId] = useState('g8-for')
  const [previewLessonId, setPreviewLessonId] = useState('')
  const [projector, setProjector] = useState(false)
  const [qrUrl, setQrUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [auditModal, setAuditModal] = useState(null)

  const activeSession = useMemo(() => sessions.find(x => x.id === activeId) || null, [sessions, activeId])
  const activePlan = activeSession ? CLASS_PLANS[activeSession.lessonId] : null
  const inviteUrl = activeSession ? buildInviteUrl(activeSession.joinCode) : ''

  const refreshAll = async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        liveApi('/api/live/classes', null, { profile }),
        liveApi('/api/live/sessions', null, { profile }),
      ])
      setClasses(cRes.classes || [])
      if (!selectedClassId && cRes.classes?.length) {
        const match = cRes.classes.find(c => c.grade === (CLASS_PLANS[selectedLessonId]?.grade || 8)) || cRes.classes[0]
        setSelectedClassId(match.id)
      }
      setSessions(sRes.sessions || [])
      if (!activeId && sRes.sessions?.length) {
        const open = sRes.sessions.find(x => x.status !== 'ended') || sRes.sessions[0]
        setActiveId(open.id)
      }
      setErr('')
    } catch (e) {
      setErr(e.message || 'Сервермен байланыс орнамады')
    }
  }

  useEffect(() => { refreshAll() }, [])

  useEffect(() => {
    if (!activeId) return
    let alive = true
    const poll = async () => {
      try {
        const r = await liveApi(`/api/live/state?sessionId=${encodeURIComponent(activeId)}`, null, { profile })
        if (!alive || !r.session) return
        setSessions(prev => prev.some(x => x.id === r.session.id)
          ? prev.map(x => x.id === r.session.id ? r.session : x)
          : [r.session, ...prev])
      } catch { /* уақытша үзіліс */ }
    }
    const t = setInterval(poll, 2500)
    return () => { alive = false; clearInterval(t) }
  }, [activeId])

  useEffect(() => {
    if (!inviteUrl) { setQrUrl(''); return }
    QRCode.toDataURL(inviteUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0B1F33', light: '#FFFFFF' },
    }).then(setQrUrl).catch(() => {})
  }, [inviteUrl])

  const selectLesson = (lid) => {
    uiSound('tap')
    setSelectedLessonId(lid)
    const g = CLASS_PLANS[lid]?.grade
    const match = classes.find(c => c.grade === g)
    if (match) setSelectedClassId(match.id)
  }

  const startNewSession = async () => {
    if (!selectedClassId || !selectedLessonId || busy) return
    setBusy(true); setErr('')
    try {
      const r = await liveApi('/api/live/sessions', {
        classId: selectedClassId,
        lessonId: selectedLessonId,
        initialStatus: 'waiting',
        allowRecap: true,
      }, { profile })
      chime('ok')
      setSessions(prev => [r.session, ...prev])
      setActiveId(r.session.id)
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  const sendControl = async (action, extra = {}) => {
    if (!activeSession || busy) return
    setBusy(true); setErr('')
    uiSound('tap')
    try {
      const r = await liveApi('/api/live/control', {
        sessionId: activeSession.id,
        action,
        ...extra,
      }, { profile })
      setSessions(prev => prev.map(x => x.id === r.session.id ? r.session : x))
      if (action === 'finish') chime('ok')
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  const copyInvite = async () => {
    if (!inviteUrl) return
    uiSound('tap')
    try { await navigator.clipboard?.writeText(inviteUrl) } catch { /* */ }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const submitAuditCorrection = async (e) => {
    e.preventDefault()
    if (!auditModal || !activeSession) return
    setBusy(true); setErr('')
    try {
      await liveApi('/api/live/correct', {
        sessionId: activeSession.id,
        studentId: auditModal.studentId,
        field: auditModal.field,
        newValue: Number(auditModal.value),
        reason: auditModal.reason,
      }, { profile })
      setAuditModal(null)
      await refreshAll()
      chime('ok')
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  const filteredPlans = CLASS_PLAN_IDS
    .map(id => CLASS_PLANS[id])
    .filter(p => gradeFilter === 'all' || p.grade === gradeFilter)

  const previewPlan = previewLessonId ? CLASS_PLANS[previewLessonId] : null
  const stMeta = activeSession ? (STATUS_KK[activeSession.status] || { text: activeSession.status, tone: 'slate' }) : null

  return (
    <section className="space-y-5" aria-label="Тірі сынып және QR сабақ студиясы">
      {/* Сессия таңдағыш және жылдам метрикалар */}
      <div className="bg-white border border-[var(--border)] rounded-[24px] p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <StatusPill tone="blue" icon={<QrCode size={14} />}>ТІРІ СЫНЫП ЖӘНЕ АВТОРЛАНДЫРЫЛҒАН QR</StatusPill>
          <p className="text-[14.5px] text-[var(--muted)] font-medium m-0">
            Авторизацияланған сынып пен 6 ҚМЖ сабағының бірін таңдап бастаңыз — оқушылар QR немесе 6 таңбалы кодпен қосылады.
          </p>
        </div>

        {sessions.length > 0 && (
          <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)] min-w-[260px]">
            Белсенді / өткен сессиялар
            <select
              className="input bg-white text-sm font-bold"
              value={activeId}
              onChange={e => setActiveId(e.target.value)}
            >
              {sessions.map(x => (
                <option key={x.id} value={x.id}>
                  {x.classCode} · {x.lessonCode} ({STATUS_KK[x.status]?.text || x.status})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {err && (
        <div role="alert" className="status-banner err">
          ⚠️ {err}
        </div>
      )}

      {/* 1. БЕЛСЕНДІ ТІРІ БӨЛМЕ ПАНЕЛІ */}
      {activeSession && (
        <SectionBlock
          title={`${activePlan?.icon || '📘'} ${activeSession.lessonTitle}`}
          subtitle={`Қазіргі кезең (${activeSession.stageIdx + 1}/${activeSession.totalStages}): ${activeSession.currentStage?.startMin}–${activeSession.currentStage?.endMin} мин · ${activeSession.currentStage?.label || ''}`}
          icon={<Monitor size={20} />}
          badge={
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusPill tone={stMeta.tone}>{stMeta.text}</StatusPill>
              <StatusPill tone="blue">{activeSession.className}</StatusPill>
              <StatusPill tone="slate">{activeSession.lessonCode} · {activeSession.grade}-сынып</StatusPill>
            </div>
          }
          right={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { uiSound('open'); setProjector(true) }}>
                <Monitor size={16} /> Проектор режимі
              </button>
              <a className="btn btn-soft btn-sm" href={`#/lessons/${activeSession.lessonId}/class/${activeSession.id}`}>
                <BookOpen size={16} /> Сабақ экранын ашу
              </a>
            </div>
          }
        >
          {/* Прогресс жолағы мен қатысу KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Қосылған оқушылар" value={`${activeSession.attendance?.connected || 0} / ${activeSession.attendance?.total || 0}`} sub="Тірі қатысу" tone="blue" />
            <StatCard label="Тапсырғандар" value={`${activeSession.attendance?.submitted || 0}`} sub="ҚМЖ жұмысы" tone="emerald" />
            <StatCard label="Кезең" value={`${activeSession.stageIdx + 1} / ${activeSession.totalStages}`} sub={`Рев. #${activeSession.revision}`} tone="violet" />
            <StatCard label="Сервер уақыты" value={fmtClock(activeSession.serverTime)} sub="Нақты синхрон" tone="amber" />
          </div>

          <div className="grid lg:grid-cols-[330px_1fr] gap-5 items-start">
            {/* Сол баған: Жоғары контрастылы QR + Код */}
            <div className="rounded-[22px] bg-[#F4FAFF] border border-[#CBE4FA] p-5 flex flex-col items-center text-center gap-3.5">
              <div className="flex flex-col items-center gap-0.5 text-[var(--ink)]">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
                  <ShieldCheck size={16} className="text-[var(--primary)]" /> Сыныпқа қосылу QR-коды
                </span>
                <small className="text-xs font-semibold text-[var(--muted)]">(Құпиясөзсіз · тек сабаққа кіру)</small>
              </div>

              {qrUrl && (
                <img
                  src={qrUrl}
                  alt={`Сыныпқа қосылу QR коды: ${activeSession.joinCode}`}
                  className="w-48 h-48 rounded-2xl border-2 border-[var(--ink)] bg-white p-1 shadow-xs"
                />
              )}

              <div
                className="font-mono text-3xl font-black tracking-[0.18em] text-[#0F2537] bg-white border border-[#BAE6FD] px-5 py-2 rounded-2xl shadow-xs"
                aria-label="Қосылу коды"
              >
                {activeSession.joinCode}
              </div>

              <div className="w-full flex items-center gap-2">
                <input
                  readOnly
                  value={inviteUrl}
                  aria-label="Қосылу сілтемесі"
                  className="input bg-white text-xs font-semibold py-2 px-3 min-h-[40px]"
                />
                <button type="button" className="btn btn-soft btn-sm shrink-0" onClick={copyInvite}>
                  {copied ? <><Check size={14} /> Көшірілді</> : <><Copy size={14} /> Көшіру</>}
                </button>
              </div>

              <a
                className="btn w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(`Сәлеметсіздер ме! Ayala AI тірі сабағы басталды: «${activeSession.lessonTitle}» (${activeSession.className}). Қосылу коды: ${activeSession.joinCode}. Сілтеме: ${inviteUrl}`)}`}
              >
                💬 WhatsApp арқылы шақыруды бөлісу
              </a>

              <div className="w-full pt-2 border-t border-[#CBE4FA] flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  className="btn btn-soft btn-sm w-full"
                  disabled={busy || activeSession.status === 'ended'}
                  onClick={() => sendControl('rotate')}
                >
                  <RefreshCw size={14} /> Кодты жаңарту
                </button>
                <small className="text-[11.5px] text-[var(--muted)] leading-snug">
                  Ескі код жарамсыз болады, ал қосылған оқушылар мен жауаптар сақталады.
                </small>
              </div>
            </div>

            {/* Оң баған: Басқару + Нақты оқушылар тізімі */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)]" role="group" aria-label="Тірі сабақты басқару">
                {activeSession.status === 'waiting' && (
                  <button type="button" className="btn bg-emerald-600 hover:bg-emerald-700 text-white btn-sm" disabled={busy} onClick={() => sendControl('start')}>
                    <Play size={15} /> Сабақты іске қосу
                  </button>
                )}
                {activeSession.status === 'active' && (
                  <button type="button" className="btn bg-amber-500 hover:bg-amber-600 text-white btn-sm" disabled={busy} onClick={() => sendControl('pause')}>
                    <Pause size={15} /> Кідірту
                  </button>
                )}
                {activeSession.status === 'paused' && (
                  <button type="button" className="btn bg-emerald-600 hover:bg-emerald-700 text-white btn-sm" disabled={busy} onClick={() => sendControl('resume')}>
                    <Play size={15} /> Жалғастыру
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  disabled={busy || activeSession.status === 'ended' || activeSession.stageIdx <= 0}
                  onClick={() => sendControl('prev')}
                >
                  <ChevronLeft size={15} /> Алдыңғы кезең
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy || activeSession.status === 'ended' || activeSession.stageIdx >= activeSession.totalStages - 1}
                  onClick={() => sendControl('advance')}
                >
                  Келесі кезең <ChevronRight size={15} />
                </button>
                {activeSession.status !== 'ended' && (
                  <button type="button" className="btn bg-rose-600 hover:bg-rose-700 text-white btn-sm ml-auto" disabled={busy} onClick={() => sendControl('finish')}>
                    <Square size={14} /> Сабақты аяқтау
                  </button>
                )}
              </div>

              {/* Оқушылар тізімі */}
              <div className="rounded-2xl border border-[var(--border)] bg-white overflow-hidden">
                <div className="px-4 py-3 bg-[var(--surface-raised)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--ink)]">
                    <Users size={16} className="text-[var(--primary)]" /> Сынып тізімі ({activeSession.attendance?.connected || 0} қосылды / {activeSession.attendance?.total || 0} оқушы)
                  </span>
                  <StatusPill tone="emerald">Тапсырды: {activeSession.attendance?.submitted || 0}</StatusPill>
                </div>

                {/* Desktop кесте */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-[var(--surface-raised)] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--muted)] border-b border-[var(--border)]">
                        <th className="py-3 px-4">Оқушы</th>
                        <th className="py-3 px-4">Күйі</th>
                        <th className="py-3 px-4">Синхрондау</th>
                        <th className="py-3 px-4 text-right">Нәтиже</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {(activeSession.roster || []).map(row => {
                        const rMeta = ROSTER_STATUS_META[row.status] || { label: row.status, tone: 'slate' }
                        return (
                          <tr key={row.userId} className="hover:bg-[#F7FBFF] transition">
                            <td className="py-3 px-4 font-bold text-[var(--ink)]">
                              <span>{row.name}</span>
                              {row.lateArrival && <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold">Кешікті</span>}
                              {row.deviceCount > 1 && <span className="ml-1.5 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-extrabold">{row.deviceCount} құрылғы</span>}
                            </td>
                            <td className="py-3 px-4">
                              <StatusPill tone={rMeta.tone}>
                                {row.status === 'disconnected' ? `Үзілді (${row.syncDelayedSec || 0}с)` : rMeta.label}
                              </StatusPill>
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold text-[var(--muted)]">{fmtClock(row.lastSyncedAt)}</td>
                            <td className="py-3 px-4 text-right">
                              {row.submitted ? (
                                <span className="inline-flex items-center gap-2">
                                  <b className="font-extrabold text-[var(--ink)]">{(row.quizPoints || 0) + (row.practicePoints || 0)}/7</b>
                                  <button
                                    type="button"
                                    className="w-8 h-8 rounded-lg border border-[var(--border)] bg-white hover:bg-[var(--primary-soft)] inline-grid place-items-center cursor-pointer"
                                    title="Аудитпен балды түзету"
                                    onClick={() => setAuditModal({ studentId: row.userId, name: row.name, field: 'practicePoints', value: row.practicePoints ?? 0, reason: '' })}
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                </span>
                              ) : <span className="text-[var(--muted)]">—</span>}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile карточкалар */}
                <div className="md:hidden divide-y divide-[var(--border)]">
                  {(activeSession.roster || []).map(row => {
                    const rMeta = ROSTER_STATUS_META[row.status] || { label: row.status, tone: 'slate' }
                    return (
                      <div key={row.userId} className="p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="font-bold text-sm text-[var(--ink)] truncate">{row.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusPill tone={rMeta.tone}>
                              {row.status === 'disconnected' ? `Үзілді (${row.syncDelayedSec || 0}с)` : rMeta.label}
                            </StatusPill>
                            <span className="text-[11px] font-semibold text-[var(--muted)]">{fmtClock(row.lastSyncedAt)}</span>
                          </div>
                        </div>
                        {row.submitted ? (
                          <button
                            type="button"
                            className="btn btn-soft btn-sm shrink-0"
                            onClick={() => setAuditModal({ studentId: row.userId, name: row.name, field: 'practicePoints', value: row.practicePoints ?? 0, reason: '' })}
                          >
                            {(row.quizPoints || 0) + (row.practicePoints || 0)}/7 <Edit3 size={12} />
                          </button>
                        ) : <span className="text-xs text-[var(--muted)]">—</span>}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Аяқталған сабақ қорытындысы */}
              {activeSession.status === 'ended' && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="font-extrabold text-sm text-emerald-950">
                      ✅ Сабақ аяқталды — Қатысу: {(activeSession.attendance?.connected || 0) + (activeSession.attendance?.disconnected || 0)}/{activeSession.attendance?.total || 0} · Тапсырды: {activeSession.attendance?.submitted || 0}
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!activeSession.allowRecap}
                        onChange={e => sendControl('set_recap', { allowRecap: e.target.checked })}
                      />
                      Оқушыларға аяқталған сабақты қайталау материалын ашық қалдыру
                    </label>
                    {(activeSession.scoringAudit || []).length > 0 && (
                      <div className="text-xs font-semibold text-emerald-800">
                        Түзету аудиті: {activeSession.scoringAudit.length} жазба сақталды.
                      </div>
                    )}
                  </div>
                  <a className="btn bg-emerald-600 hover:bg-emerald-700 text-white btn-sm shrink-0" href="#/teacher/journal">
                    <Award size={15} /> Аяқтау және журналда тексеру →
                  </a>
                </div>
              )}
            </div>
          </div>
        </SectionBlock>
      )}

      {/* 2. АЛТЫ ҚМЖ КІТАПХАНАСЫ + СЫНЫП СҮЗГІСІ + «САБАҚТЫ БАСТАУ» */}
      <SectionBlock
        title="6 негізгі ҚМЖ кітапханасы (Қосымша Д)"
        subtitle="Сынып бойынша сүзгіден өткізіп, нұсқаулықты алдын ала қараңыз немесе тікелей тірі сабақ ашыңыз"
        icon={<Sparkles size={20} />}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input bg-white text-sm font-bold min-w-[200px]"
              value={selectedClassId}
              onChange={e => setSelectedClassId(e.target.value)}
              aria-label="Сыныпты таңдау"
            >
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.studentCount} оқушы)</option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !selectedClassId}
              onClick={startNewSession}
            >
              <Play size={16} /> Сабақты бастау ({CLASS_PLANS[selectedLessonId]?.code})
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap gap-2" role="group" aria-label="Сынып бойынша сүзгі">
          {GRADE_FILTERS.map(f => (
            <button
              key={String(f.id)}
              type="button"
              onClick={() => { uiSound('tap'); setGradeFilter(f.id) }}
              className={`min-h-[38px] px-4 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                gradeFilter === f.id
                  ? 'text-white border-transparent shadow-xs'
                  : 'bg-white text-[var(--ink-2)] border-[var(--border)] hover:border-[var(--primary)]'
              }`}
              style={gradeFilter === f.id ? { background: 'var(--ayala-grad)' } : undefined}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPlans.map(plan => {
            const picked = selectedLessonId === plan.lessonId
            const mat = LESSON_MATERIALS[plan.lessonId]
            return (
              <article
                key={plan.lessonId}
                className={`flex flex-col rounded-[22px] overflow-hidden border-[1.5px] transition ${
                  picked
                    ? 'border-[var(--primary)] bg-[#F0F8FF] ring-2 ring-sky-100 shadow-sm'
                    : 'border-[var(--border)] bg-white hover:border-[#93C5FD]'
                }`}
              >
                {mat?.img && (
                  <div className="relative aspect-[16/9] overflow-hidden border-b border-[var(--border)] bg-[#EAF6FF]">
                    <img src={mat.img} alt={plan.topic} loading="lazy" className="w-full h-full object-cover" />
                    <div className="absolute inset-x-0 top-0 p-2.5 flex justify-between gap-2 bg-gradient-to-b from-slate-900/50 to-transparent">
                      <StatusPill tone={picked ? 'solid' : 'blue'}>{plan.code} · {plan.grade}-сынып</StatusPill>
                      <StatusPill tone="slate">45 мин</StatusPill>
                    </div>
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="text-xs font-bold text-[var(--primary-ink)]">{plan.term} · {plan.subject}</div>
                  <h4 className="text-[16px] font-extrabold text-[var(--ink)] m-0 leading-snug">{plan.icon} {plan.topic}</h4>
                  <p className="text-xs font-semibold text-[var(--muted)] m-0">ОМ {plan.objectiveCodes.join(', ')}</p>
                  <p className="text-xs text-[var(--muted)] m-0">📗 {plan.textbook.publisher} · {plan.textbook.ref}</p>

                  <div className="mt-auto pt-3 border-t border-[var(--border)] flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={`btn btn-sm flex-1 ${picked ? 'btn-primary' : 'btn-soft'}`}
                      onClick={() => selectLesson(plan.lessonId)}
                    >
                      {picked ? '✓ Таңдалды' : 'Таңдау'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => { uiSound('open'); setPreviewLessonId(plan.lessonId) }}
                    >
                      <Eye size={14} /> Нұсқаулық &amp; Кілт
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </SectionBlock>

      {/* 3. ПРОЕКТОР РЕЖИМІ (ТЕК ҚОСЫЛУ QR + БЕЛСЕНДІ КЕЗЕҢ — БАҒАЛАУ ДЕРЕГІ КӨРІНБЕЙДІ) */}
      {projector && activeSession && (
        <div className="fixed inset-0 z-[90] bg-[#0B192C] text-slate-50 p-6 sm:p-10 grid grid-rows-[auto_1fr] gap-6 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Сынып проекторы режимі">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700 pb-4">
            <div className="space-y-1">
              <StatusPill tone="solid">{activeSession.className} · {activeSession.lessonCode}</StatusPill>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white m-0">{activePlan?.icon} {activeSession.lessonTitle}</h2>
            </div>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setProjector(false)}>
              <X size={18} /> Проекторды жабу
            </button>
          </div>
          <div className="grid lg:grid-cols-[400px_1fr] gap-8 items-center max-w-6xl mx-auto w-full">
            <div className="bg-white text-[var(--ink)] p-6 rounded-[28px] text-center grid gap-3 justify-items-center shadow-2xl">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--primary)]">Сыныпқа қосылу QR-коды</span>
              {qrUrl && <img src={qrUrl} alt="Проектор QR коды" className="w-72 h-72" />}
              <div className="font-mono text-4xl sm:text-5xl font-black tracking-[0.18em] bg-[#E0F2FE] px-6 py-2 rounded-2xl">
                {activeSession.joinCode}
              </div>
              <p className="text-xs text-[var(--muted)] break-all m-0">{inviteUrl}</p>
            </div>
            <div className="space-y-4">
              <StatusPill tone={stMeta.tone}>{stMeta.text}</StatusPill>
              <h3 className="text-2xl sm:text-4xl font-extrabold text-white m-0">
                {activeSession.stageIdx + 1}/{activeSession.totalStages} · {activeSession.currentStage?.label}
              </h3>
              <p className="text-lg sm:text-2xl leading-relaxed text-slate-200 m-0">
                {activeSession.currentStage?.learnerPrompt || 'Тақтадағы код арқылы қосылып, нұсқауды күт!'}
              </p>
              {activePlan?.stages?.[activeSession.stageIdx + 1] && (
                <div className="p-4 rounded-2xl bg-sky-500/15 border border-sky-400 text-base sm:text-lg text-sky-100">
                  <b>Келесі қадам:</b> {activePlan.stages[activeSession.stageIdx + 1].startMin}–{activePlan.stages[activeSession.stageIdx + 1].endMin} мин · {activePlan.stages[activeSession.stageIdx + 1].label}
                </div>
              )}
              <small className="block text-slate-400 text-sm">🔒 Проектор режимінде оқушы бағалары мен жеке жауаптары жасырылады.</small>
            </div>
          </div>
        </div>
      )}

      {/* 4. НҰСҚАУЛЫҚ ПЕН КІЛТ ПРЕВЬЮ МОДАЛЫ (ТЕК МҰҒАЛІМГЕ) */}
      {previewPlan && (
        <div className="fixed inset-0 z-[95] bg-slate-900/55 backdrop-blur-xs grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="ҚМЖ нұсқаулығы">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-white rounded-[26px] border border-[var(--border)] p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <StatusPill tone="blue">{previewPlan.code} · {previewPlan.grade}-сынып · {previewPlan.term}</StatusPill>
                <h3 className="text-xl font-extrabold text-[var(--ink)] m-0">{previewPlan.icon} {previewPlan.topic}</h3>
              </div>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setPreviewLessonId('')}>
                <X size={16} /> Жабу
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <a className="btn btn-soft btn-sm" href={`/videos/${previewPlan.lessonId}.mp4`} target="_blank" rel="noreferrer">
                <Video size={15} /> 3:00 Бейнесабақ
              </a>
              {LESSON_MATERIALS[previewPlan.lessonId] && (
                <>
                  <a className="btn btn-soft btn-sm" href={LESSON_MATERIALS[previewPlan.lessonId].pdf} target="_blank" rel="noreferrer">
                    <FileText size={15} /> 10 слайд PDF
                  </a>
                  <a className="btn btn-soft btn-sm" href={LESSON_MATERIALS[previewPlan.lessonId].img} target="_blank" rel="noreferrer">
                    <Eye size={15} /> 16:9 Инфографика
                  </a>
                </>
              )}
              <a className="btn btn-primary btn-sm ml-auto" href={`#/lessons/${previewPlan.lessonId}/class`} onClick={() => setPreviewLessonId('')}>
                Сабаққа өту →
              </a>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] text-sm space-y-2">
              <b className="text-[var(--ink)]">45 минуттық жоспар және мұғалім нұсқаулығы:</b>
              <ol className="m-0 pl-5 space-y-1.5 text-[var(--ink-2)]">
                {previewPlan.stages.map(st => (
                  <li key={st.id}>
                    <b>{st.startMin}–{st.endMin} мин ({st.owner === 'ayala' ? 'Ayala' : 'Мұғалім'}) · {st.label}:</b> {st.teacherGuide}
                  </li>
                ))}
              </ol>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm space-y-2 text-amber-950">
              <b>🔑 Квиз жауап кілттері (тек мұғалімге):</b>
              <ul className="m-0 pl-5 space-y-1.5">
                {previewPlan.quiz.map((q, i) => (
                  <li key={q.id}>
                    <b>{i + 1}. {q.q}</b> → <span className="text-emerald-700 font-extrabold">{q.options[q.correct]}</span> (ОМ {q.objectiveCode})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. БАЛДЫ АУДИТПЕН ТҮЗЕТУ МОДАЛЫ */}
      {auditModal && (
        <div className="fixed inset-0 z-[95] bg-slate-900/55 backdrop-blur-xs grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Балды түзету">
          <form className="w-full max-w-md bg-white rounded-[24px] border border-[var(--border)] p-5 sm:p-6 space-y-4 shadow-2xl" onSubmit={submitAuditCorrection}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-[var(--ink)] m-0">Балды аудитпен түзету · {auditModal.name}</h3>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setAuditModal(null)}><X size={16} /></button>
            </div>
            <label className="grid gap-1.5 text-sm font-bold text-[var(--ink)]">
              Практика балы (0–3):
              <input
                type="number"
                className="input bg-white"
                min={0}
                max={3}
                value={auditModal.value}
                onChange={e => setAuditModal(m => ({ ...m, value: e.target.value }))}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold text-[var(--ink)]">
              Түзету себебі (аудит журналына жазылады):
              <input
                required
                className="input bg-white"
                minLength={3}
                maxLength={200}
                value={auditModal.reason}
                placeholder="Мысалы: ауызша қорғауда толық дәлелдеді"
                onChange={e => setAuditModal(m => ({ ...m, reason: e.target.value }))}
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-soft" onClick={() => setAuditModal(null)}>Болдырмау</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>Сақтау</button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
