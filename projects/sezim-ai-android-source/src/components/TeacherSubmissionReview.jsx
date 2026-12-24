// 3-экранды Мұғалім баға журналы · 2-экран: «Тапсырманы тексеру» (#/teacher/journal/review/:recordId)
// Оқушының нақты жұмысы, рубрика мен дескрипторлар, критерий балдары, «Жоба ретінде сақтау» және «Бағаны жариялау».
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, CheckCircle2, ChevronRight, FileText, History, KeyRound,
  Lock, RotateCcw, Save, Send, ShieldCheck, Users,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime } from '../lib/fx'
import { journalApi, STATUS_BADGE_META, fmtKkDate } from '../lib/journalApi'
import { PageBackBar } from './AyalaDashboardKit'

export default function TeacherSubmissionReview({ recordId }) {
  const { s, toast } = useApp()
  const [rec, setRec] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [showKey, setShowKey] = useState(false)

  const [quizPts, setQuizPts] = useState(0)
  const [critScores, setCritScores] = useState({})
  const [stuFb, setStuFb] = useState('')
  const [parFb, setParFb] = useState('')
  const [privNote, setPrivNote] = useState('')
  const [corrReason, setCorrReason] = useState('')

  // Келесі тексерілетін жұмысты анықтау (журнал сүзгісінен сақталған тізім)
  const nextRecordId = useMemo(() => {
    try {
      const list = JSON.parse(sessionStorage.getItem('ayala_journal_queue') || '[]')
      if (!Array.isArray(list) || list.length < 2) return null
      const idx = list.indexOf(recordId)
      if (idx >= 0 && idx + 1 < list.length) return list[idx + 1]
      const firstOther = list.find(id => id !== recordId)
      return firstOther || null
    } catch { return null }
  }, [recordId])

  const load = useCallback(async () => {
    if (!recordId) return
    setLoading(true)
    setErr('')
    setShowKey(false)
    setCorrReason('')
    try {
      const r = await journalApi(`/api/journal/record?id=${encodeURIComponent(recordId)}`, null, {
        profile: s.profile,
        roleOverride: 'teacher',
      })
      const item = r.record
      setRec(item)
      const src = item.draft || item.published || {}
      setQuizPts(src.quizPoints ?? 0)
      const defCrit = {}
      for (const c of item.rubricSnapshot?.criteria || []) {
        defCrit[c.id] = src.criterionScores?.[c.id] ?? 0
      }
      setCritScores(defCrit)
      setStuFb(src.studentFeedback || '')
      setParFb(src.parentFeedback || '')
      setPrivNote(item.draft?.privateTeacherNote || '')
    } catch (e) {
      setErr(e.message || 'Жұмысты жүктеу мүмкін болмады')
    } finally {
      setLoading(false)
    }
  }, [recordId, s.profile])

  useEffect(() => { load() }, [load])

  const practiceTotal = useMemo(
    () => Object.values(critScores).reduce((a, v) => a + Number(v || 0), 0),
    [critScores],
  )
  const maxQuiz = rec?.rubricSnapshot?.quizMax ?? 4
  const maxPractice = rec?.rubricSnapshot?.practiceMax ?? 3
  const maxTotal = maxQuiz + maxPractice
  const grandTotal = Number(quizPts || 0) + practiceTotal
  const isPublished = rec?.status === 'published' && !!rec?.published

  const saveDraft = async (targetStatus = 'reviewed') => {
    if (!rec) return
    setSaving(true)
    try {
      const r = await journalApi('/api/journal/draft', {
        recordId: rec.id,
        quizPoints: Number(quizPts),
        criterionScores: critScores,
        studentFeedback: stuFb,
        parentFeedback: parFb,
        privateTeacherNote: privNote,
        status: targetStatus,
        reason: targetStatus === 'excused' ? (corrReason || 'Себепті босатылды') : '',
        expectedVersion: rec.version,
        idempotencyKey: `draft-${rec.id}-v${rec.version}-${targetStatus}`,
      }, { profile: s.profile, roleOverride: 'teacher' })
      setRec(r.record)
      uiSound('tap')
      toast?.(
        targetStatus === 'returned'
          ? 'Жұмыс қайта пысықтауға жіберілді'
          : targetStatus === 'excused'
            ? 'Себепті босатылды (нөл қойылмады)'
            : 'Жоба ретінде сақталды (оқушы мен ата-ана әлі көрмейді)',
        '📝',
        'success',
      )
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally {
      setSaving(false)
    }
  }

  const publishNow = async () => {
    if (!rec) return
    setSaving(true)
    try {
      const d = await journalApi('/api/journal/draft', {
        recordId: rec.id,
        quizPoints: Number(quizPts),
        criterionScores: critScores,
        studentFeedback: stuFb,
        parentFeedback: parFb,
        privateTeacherNote: privNote,
        status: 'reviewed',
        expectedVersion: rec.version,
      }, { profile: s.profile, roleOverride: 'teacher' })
      const p = await journalApi('/api/journal/publish', {
        recordIds: [rec.id],
        expectedVersions: { [rec.id]: d.record.version },
        idempotencyKey: `pub-${rec.id}-v${d.record.version}`,
      }, { profile: s.profile, roleOverride: 'teacher' })
      setRec(p.records[0])
      chime('ok')
      toast?.(`Баға жарияланды: ${grandTotal}/${maxTotal} (Оқушы мен Ата-ана журналы жаңарды)`, '✅', 'success')
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally {
      setSaving(false)
    }
  }

  const correctNow = async () => {
    if (!rec) return
    if (corrReason.trim().length < 4) {
      toast?.('Түзету себебін жазыңыз (кемінде 4 таңба)', '⚠️', 'error')
      return
    }
    setSaving(true)
    try {
      const r = await journalApi('/api/journal/correct', {
        recordId: rec.id,
        quizPoints: Number(quizPts),
        criterionScores: critScores,
        studentFeedback: stuFb,
        parentFeedback: parFb,
        reason: corrReason.trim(),
        expectedVersion: rec.version,
        idempotencyKey: `corr-${rec.id}-v${rec.version}`,
      }, { profile: s.profile, roleOverride: 'teacher' })
      setRec(r.record)
      setCorrReason('')
      chime('ok')
      toast?.(`Баға түзетілді және аудитке жазылды (${grandTotal}/${maxTotal})`, '✅', 'success')
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally {
      setSaving(false)
    }
  }

  const meta = STATUS_BADGE_META[rec?.status] || STATUS_BADGE_META.not_started

  return (
    <div className="max-w-[1260px] mx-auto space-y-5 pb-12">
      <PageBackBar
        backHref="#/teacher/journal"
        backLabel="Баға журналы"
        title="Тапсырманы тексеру"
        subtitle={rec ? `${rec.studentName} · ${rec.className} · ${rec.lessonCode} — ${rec.lessonTitle}` : ''}
        badge={rec ? `${meta.icon} ${meta.label}` : ''}
        right={(
          <div className="flex items-center gap-2 flex-wrap">
            {rec && (
              <a
                href={`#/teacher/journal/student/${encodeURIComponent(rec.studentId)}`}
                onClick={() => uiSound('tap')}
                className="btn btn-soft btn-sm"
              >
                Оқушының үлгерімі
              </a>
            )}
            {nextRecordId && (
              <a
                href={`#/teacher/journal/review/${encodeURIComponent(nextRecordId)}`}
                onClick={() => uiSound('tap')}
                className="btn btn-soft btn-sm"
              >
                Келесі жұмыс <ChevronRight size={16} />
              </a>
            )}
          </div>
        )}
      />

      {err && (
        <div role="alert" className="status-banner status-banner--danger">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <span>{err}</span>
        </div>
      )}

      {loading && !rec ? (
        <div className="rounded-[24px] bg-white border border-[var(--border)] p-10 text-center text-[var(--muted)] font-semibold">
          Жұмыс деректері жүктелуде…
        </div>
      ) : rec && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* СОЛ БАҒАН (7/12): Оқушының нақты жұмысы мен дәлелі */}
          <div className="lg:col-span-7 space-y-4">
            <section className="rounded-[24px] bg-white border-[1.5px] border-[var(--border)] p-5 shadow-[var(--shadow-1)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <FileText size={20} className="text-[var(--primary)]" /> Оқушының тапсырған жұмысы
                </h2>
                <span className="text-xs font-bold text-[var(--muted)]">
                  Рубрика рев. #{rec.rubricRevision ?? 0} · Нұсқа v{rec.version}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
                <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-3">
                  <div className="text-xs font-bold text-[var(--muted)]">Қатысу</div>
                  <div className="font-extrabold text-[var(--ink)] mt-0.5">{rec.attendanceLabel}</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-3">
                  <div className="text-xs font-bold text-[var(--muted)]">Тапсырылды</div>
                  <div className="font-extrabold text-[var(--ink)] mt-0.5">{fmtKkDate(rec.submittedAt)}</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-3">
                  <div className="text-xs font-bold text-[var(--muted)]">Әрекет саны</div>
                  <div className="font-extrabold text-[var(--ink)] mt-0.5 tabular-nums">{rec.attemptCount}</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-3">
                  <div className="text-xs font-bold text-[var(--muted)]">Растама</div>
                  <div className="font-mono text-xs font-bold text-[var(--ink)] mt-1 truncate">
                    {rec.acknowledgement?.receiptId || '—'}
                  </div>
                </div>
              </div>

              {rec.evidence?.code && (
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">
                    Python коды {rec.evidence.fileName ? `(${rec.evidence.fileName})` : ''}
                  </div>
                  <pre className="rounded-2xl bg-[#0F2537] text-[#E6F4FF] p-4 text-[14px] leading-relaxed overflow-x-auto font-mono">
                    {rec.evidence.code}
                  </pre>
                </div>
              )}

              {rec.evidence?.output && (
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">Іске қосу нәтижесі</div>
                  <pre className="rounded-2xl bg-[#F0F7FF] border border-[var(--border)] text-[var(--ink)] p-3.5 text-[14px] overflow-x-auto font-mono">
                    {rec.evidence.output}
                  </pre>
                </div>
              )}

              {rec.evidence?.responseText && (
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">Жазбаша жауап / түсіндірме</div>
                  <div className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-4 text-[15.5px] leading-relaxed text-[var(--ink)]">
                    {rec.evidence.responseText}
                  </div>
                </div>
              )}

              {!rec.evidence?.code && !rec.evidence?.responseText && (
                <div className="rounded-2xl border-2 border-dashed border-[var(--border)] p-5 text-center text-[var(--muted)] text-sm font-semibold">
                  Оқушы әлі жазбаша жауап немесе код жібермеген.
                </div>
              )}
            </section>

            {/* Жұптық жұмыс және Рефлексия */}
            <div className="grid sm:grid-cols-2 gap-4">
              <section className="rounded-[22px] bg-white border border-[var(--border)] p-4 space-y-1.5">
                <h3 className="text-sm font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                  <Users size={16} className="text-[var(--primary)]" /> Жұптық жұмыс
                </h3>
                {rec.evidence?.pairPartner ? (
                  <p className="text-sm text-[var(--ink-2)]">
                    Серіктес: <b>{rec.evidence.pairPartner}</b> ({rec.evidence.pairRole || 'Рөлі'})
                  </p>
                ) : (
                  <p className="text-sm text-[var(--muted)]">Жұптық жұмыс белгіленбеген.</p>
                )}
              </section>

              <section className="rounded-[22px] bg-white border border-[var(--border)] p-4 space-y-1.5">
                <h3 className="text-sm font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-[#0F764A]" /> Оқушы рефлексиясы
                </h3>
                <p className="text-sm text-[var(--ink-2)]">
                  {rec.evidence?.reflection || 'Рефлексия жазылмаған. (Бағаға әсер етпейді.)'}
                </p>
              </section>
            </div>

            {/* Мұғалімнің жауап кілті (тек сұраныс бойынша ашылады) */}
            {rec.teacherAnswerKey?.length > 0 && (
              <section className="rounded-[22px] bg-white border border-[var(--border)] p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowKey(v => !v)}
                  className="w-full flex items-center justify-between text-sm font-extrabold text-[var(--ink)] min-h-[40px]"
                >
                  <span className="inline-flex items-center gap-2">
                    <KeyRound size={17} className="text-[var(--primary)]" />
                    Мұғалімнің жауап кілті (оқушыға көрінбейді)
                  </span>
                  <span className="text-xs text-[var(--primary)]">{showKey ? 'Жасыру' : 'Көрсету'}</span>
                </button>
                {showKey && (
                  <ul className="space-y-2 border-t border-[var(--border)] pt-3 text-sm text-[var(--ink-2)]">
                    {rec.teacherAnswerKey.map((k, idx) => (
                      <li key={idx} className="rounded-xl bg-[var(--surface-raised)] p-3 border border-[var(--border)]">
                        <b className="text-[var(--ink)]">{idx + 1}. {k.prompt}</b>
                        <div className="text-[#0F764A] font-bold mt-1">Дұрыс жауап: {k.answer}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Түзету және жариялау тарихы */}
            {rec.auditHistory?.length > 0 && (
              <section className="rounded-[22px] bg-white border border-[var(--border)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                  <History size={16} className="text-[var(--muted)]" /> Баға тарихы (аудит)
                </h3>
                <ul className="space-y-1.5 text-xs text-[var(--ink-2)]">
                  {rec.auditHistory.slice(0, 6).map((h, i) => (
                    <li key={i} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[var(--surface-raised)] px-3 py-2 border border-[var(--border)]">
                      <span><b>{h.actorName}</b> · {h.reason || h.action}</span>
                      <span className="text-[var(--muted)]">{fmtKkDate(h.at)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* ОҢ БАҒАН (5/12): Рубрика, дескрипторлар, кері байланыс және жариялау */}
          <aside className="lg:col-span-5 rounded-[24px] bg-white border-[1.5px] border-[var(--border-strong)] p-5 shadow-[var(--shadow-2)] space-y-5 lg:sticky lg:top-24">
            <div
              className="rounded-2xl p-4 text-white flex items-center justify-between gap-3"
              style={{ background: 'var(--ayala-grad)' }}
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-white/85">Қорытынды баға</div>
                <div className="text-3xl font-extrabold tabular-nums mt-0.5">
                  {grandTotal} / {maxTotal} <span className="text-base font-bold">балл</span>
                </div>
              </div>
              <div className="text-right text-xs font-bold text-white/95 space-y-0.5">
                <div>Квиз: {quizPts}/{maxQuiz}</div>
                <div>Рубрика: {practiceTotal}/{maxPractice}</div>
              </div>
            </div>

            {/* Квиз баллы (0–4) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-[var(--ink)]">Квиз баллы (макс. {maxQuiz})</span>
                <span className="text-xs font-bold text-[var(--primary)]">{quizPts} / {maxQuiz}</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: maxQuiz + 1 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { uiSound('tap'); setQuizPts(n) }}
                    className={`min-h-[44px] rounded-xl font-extrabold text-base border transition ${
                      Number(quizPts) === n
                        ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-sm'
                        : 'bg-[var(--surface-raised)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--primary)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* Рубрика дескрипторлары */}
            <div className="space-y-3">
              <div className="text-sm font-extrabold text-[var(--ink)]">Практика дескрипторлары (макс. {maxPractice})</div>
              {(rec.rubricSnapshot?.criteria || []).map((c) => {
                const maxC = c.maxPoints ?? 1
                const cur = Number(critScores[c.id] ?? 0)
                return (
                  <div key={c.id} className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-bold text-[var(--ink)] leading-snug">{c.descriptor || c.label}</div>
                      {c.objectiveCode && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] text-[11px] font-extrabold shrink-0">
                          ОМ {c.objectiveCode}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {Array.from({ length: maxC + 1 }, (_, v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => { uiSound('tap'); setCritScores(prev => ({ ...prev, [c.id]: v })) }}
                          className={`flex-1 min-h-[42px] rounded-xl text-sm font-extrabold border transition ${
                            cur === v
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-white text-[var(--ink-2)] border-[var(--border)] hover:border-[var(--primary)]'
                          }`}
                        >
                          {v === 0 ? '0 · Орындалмады' : `${v} · Орындалды`}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Кері байланыс өрістері */}
            <div className="space-y-3">
              <label className="grid gap-1 text-sm font-bold text-[var(--ink)]">
                Оқушыға пікір
                <textarea
                  value={stuFb}
                  onChange={e => setStuFb(e.target.value)}
                  rows={2}
                  placeholder="Қай қадам сәтті шықты және нені жақсартуға болады…"
                  className="input min-h-[76px] text-[15px]"
                />
              </label>
              <label className="grid gap-1 text-sm font-bold text-[var(--ink)]">
                Ата-анаға қысқаша пікір
                <textarea
                  value={parFb}
                  onChange={e => setParFb(e.target.value)}
                  rows={2}
                  placeholder="Ата-ана журналында көрінетін жылы академиялық пікір…"
                  className="input min-h-[72px] text-[15px]"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-[var(--muted)]">
                <span className="inline-flex items-center gap-1"><Lock size={13} /> Мұғалімнің жеке жазбасы (оқушы мен ата-ана көрмейді)</span>
                <input
                  value={privNote}
                  onChange={e => setPrivNote(e.target.value)}
                  placeholder="Тек өзіңізге арналған белгі…"
                  className="input min-h-[44px] text-sm"
                />
              </label>
            </div>

            {/* Жарияланған болса түзету себебі */}
            {isPublished && (
              <label className="grid gap-1 text-xs font-bold text-[var(--warning)] bg-[var(--warning-soft)] border border-[var(--warning-line)] rounded-2xl p-3">
                Жарияланған бағаны түзету себебі (міндетті):
                <input
                  value={corrReason}
                  onChange={e => setCorrReason(e.target.value)}
                  placeholder="Мысалы: қосымша тест тексеріліп, дескриптор баллы нақтыланды"
                  className="input min-h-[42px] text-sm bg-white mt-1"
                />
              </label>
            )}

            {/* Негізгі батырмалар */}
            <div className="grid gap-2.5 pt-1">
              {isPublished ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={correctNow}
                  className="btn btn-primary w-full"
                >
                  <CheckCircle2 size={18} />
                  {saving ? 'Сақталуда…' : 'Түзетілген бағаны сақтау'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={publishNow}
                    className="btn btn-primary w-full"
                  >
                    <Send size={18} />
                    {saving ? 'Жариялануда…' : 'Бағаны жариялау'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveDraft('reviewed')}
                    className="btn btn-soft w-full"
                  >
                    <Save size={17} /> Жоба ретінде сақтау
                  </button>
                </>
              )}

              {!isPublished && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveDraft('returned')}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning-line)] text-xs font-extrabold inline-flex items-center justify-center gap-1"
                  >
                    <RotateCcw size={14} /> Қайта пысықтауға
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveDraft('excused')}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--surface-subtle)] text-[var(--ink-2)] border border-[var(--border)] text-xs font-extrabold"
                  >
                    Себепті босату
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
