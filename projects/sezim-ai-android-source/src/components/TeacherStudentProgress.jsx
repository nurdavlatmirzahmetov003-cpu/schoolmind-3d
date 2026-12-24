// 3-экранды Мұғалім баға журналы · 3-экран: «Оқушының үлгерімі» (#/teacher/journal/student/:studentId)
// Тапсыру тарихы, жарияланған бағалар (оқушы мен ата-ана журналымен бір серверлік дереккөз!) және назар аударатын оқу мақсаттары.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, Award, ChevronRight, Printer, ShieldCheck, Sparkles } from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound } from '../lib/fx'
import { journalApi, openPrintableReport, STATUS_BADGE_META, fmtKkDate } from '../lib/journalApi'
import { PageBackBar } from './AyalaDashboardKit'

export default function TeacherStudentProgress({ studentId }) {
  const { s, toast } = useApp()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const res = await journalApi('/api/journal/overview?classId=all', null, {
        profile: s.profile,
        roleOverride: 'teacher',
      })
      setData(res)
    } catch (e) {
      setErr(e.message || 'Оқушы үлгерімін жүктеу мүмкін болмады')
    } finally {
      setLoading(false)
    }
  }, [s.profile])

  useEffect(() => { load() }, [load])

  const studentRecords = useMemo(
    () => (data?.records || []).filter(r => r.studentId === studentId),
    [data, studentId],
  )
  const studentName = studentRecords[0]?.studentName || 'Оқушы'
  const className = studentRecords[0]?.className || ''

  const stats = useMemo(() => {
    const published = studentRecords.filter(r => r.status === 'published' && r.published)
    const pending = studentRecords.filter(r => ['submitted', 'late', 'reviewed'].includes(r.status))
    const avg = published.length
      ? (published.reduce((sum, r) => sum + (r.published.totalPoints || 0), 0) / published.length).toFixed(1)
      : null
    return { total: studentRecords.length, published: published.length, pending: pending.length, avg }
  }, [studentRecords])

  // Назар аударуды қажет ететін оқу мақсаттары
  const attentionObjectives = useMemo(() => {
    const out = []
    for (const r of studentRecords) {
      const lowPub = r.status === 'published' && r.published && r.published.totalPoints < 5
      const needsWork = r.status === 'returned' || r.status === 'late' || lowPub
      if (needsWork) {
        out.push({
          id: r.id,
          lessonCode: r.lessonCode,
          lessonTitle: r.lessonTitle,
          objectives: r.objectiveCodes || [],
          reason: lowPub
            ? `Жарияланған балл төмен (${r.published.totalPoints}/7)`
            : r.status === 'returned'
              ? 'Қайта пысықтауға жіберілген'
              : 'Кешігіп тапсырылған',
        })
      }
    }
    return out
  }, [studentRecords])

  const printPdf = async () => {
    try {
      const rep = await journalApi(`/api/journal/report?studentId=${encodeURIComponent(studentId)}`, null, {
        profile: s.profile,
        roleOverride: 'teacher',
      })
      openPrintableReport(rep)
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    }
  }

  return (
    <div className="max-w-[1140px] mx-auto space-y-5 pb-12">
      <PageBackBar
        backHref="#/teacher/journal"
        backLabel="Баға журналы"
        title="Оқушының үлгерімі"
        subtitle={`${studentName}${className ? ` · ${className}` : ''}`}
        right={(
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={`#/teacher/activity/${encodeURIComponent(studentId)}`}
              onClick={() => uiSound('tap')}
              className="btn btn-soft btn-sm"
            >
              <Activity size={16} /> Оқушы әрекеті
            </a>
            <button type="button" onClick={printPdf} className="btn btn-primary btn-sm">
              <Printer size={16} /> Үлгерім есебі (PDF)
            </button>
          </div>
        )}
      />

      {err && (
        <div role="alert" className="status-banner status-banner--danger">
          <AlertTriangle size={18} />
          <span>{err}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-[24px] bg-white border border-[var(--border)] p-10 text-center text-[var(--muted)] font-semibold">
          Жүктелуде…
        </div>
      ) : (
        <>
          {/* Қысқаша статистика */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-[20px] bg-white border border-[var(--border)] p-4">
              <div className="text-xs font-bold text-[var(--muted)]">Барлық тапсырма</div>
              <div className="text-2xl font-extrabold text-[var(--ink)] tabular-nums mt-1">{stats.total}</div>
            </div>
            <div className="rounded-[20px] bg-[#E8FAF1] border border-[#A7E3C6] p-4">
              <div className="text-xs font-bold text-[#0F764A]">Жарияланған баға</div>
              <div className="text-2xl font-extrabold text-[#0F764A] tabular-nums mt-1">{stats.published}</div>
            </div>
            <div className="rounded-[20px] bg-[#FFF5DF] border border-[#FFD68A] p-4">
              <div className="text-xs font-bold text-[#8A4F00]">Тексерісте / Күтуде</div>
              <div className="text-2xl font-extrabold text-[#8A4F00] tabular-nums mt-1">{stats.pending}</div>
            </div>
            <div className="rounded-[20px] bg-[var(--primary-soft)] border border-[var(--border-strong)] p-4">
              <div className="text-xs font-bold text-[var(--primary-soft-ink)]">Орташа балл</div>
              <div className="text-2xl font-extrabold text-[var(--primary-soft-ink)] tabular-nums mt-1">
                {stats.avg ? `${stats.avg} / 7` : '—'}
              </div>
            </div>
          </div>

          <div className="status-banner status-banner--info">
            <ShieldCheck size={18} className="shrink-0 mt-0.5" />
            <span>
              Жарияланған бағалар оқушы мен расталған ата-ана журналында дәл осы серверлік жазбадан бірдей көрсетіледі.
              Жоба бағалар тек мұғалім тексерісінде қалады.
            </span>
          </div>

          {/* Назар аударуды қажет ететін оқу мақсаттары */}
          <section className="rounded-[24px] bg-white border border-[var(--border)] p-5 space-y-3 shadow-[var(--shadow-1)]">
            <h2 className="text-lg font-extrabold text-[var(--ink)] flex items-center gap-2">
              <Sparkles size={19} className="text-[#D98A00]" /> Назар аударуды қажет ететін оқу мақсаттары
            </h2>
            {attentionObjectives.length === 0 ? (
              <p className="text-sm text-[var(--muted)] font-semibold">
                Қазіргі таңда қосымша пысықтауды қажет ететін оқу мақсаты жоқ — оқушы барлық тексерілген тақырыпты жақсы меңгерген.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {attentionObjectives.map((item) => (
                  <a
                    key={item.id}
                    href={`#/teacher/journal/review/${encodeURIComponent(item.id)}`}
                    onClick={() => uiSound('tap')}
                    className="rounded-2xl bg-[#FFF8EA] border border-[#FFD68A] p-4 flex items-center justify-between gap-3 hover:border-[#D98A00] transition"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-sm font-extrabold text-[var(--ink)] truncate">
                        {item.lessonCode} · {item.lessonTitle}
                      </div>
                      <div className="text-xs font-bold text-[#8A4F00]">{item.reason}</div>
                      {item.objectives.length > 0 && (
                        <div className="text-xs text-[var(--muted)] font-semibold">ОМ {item.objectives.join(', ')}</div>
                      )}
                    </div>
                    <ChevronRight size={18} className="text-[#8A4F00] shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </section>

          {/* Тапсыру тарихы және жарияланған бағалар */}
          <section className="rounded-[24px] bg-white border border-[var(--border)] p-5 space-y-3 shadow-[var(--shadow-1)]">
            <h2 className="text-lg font-extrabold text-[var(--ink)] flex items-center gap-2">
              <Award size={19} className="text-[var(--primary)]" /> Тапсыру тарихы және бағалар ({studentRecords.length})
            </h2>
            <div className="space-y-2.5">
              {studentRecords.map((r) => {
                const meta = STATUS_BADGE_META[r.status] || STATUS_BADGE_META.not_started
                const isPub = r.status === 'published' && r.published
                const isDraft = !isPub && r.draft && r.draft.practicePoints !== null
                return (
                  <a
                    key={r.id}
                    href={`#/teacher/journal/review/${encodeURIComponent(r.id)}`}
                    onClick={() => uiSound('tap')}
                    className="group rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] hover:border-[var(--primary)] p-4 flex flex-wrap items-center justify-between gap-3 transition"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-[15.5px] text-[var(--ink)]">
                          {r.lessonCode} · {r.lessonTitle}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-white border border-[var(--border)] text-[var(--ink-2)]">
                          {meta.icon} {meta.label}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[var(--muted)]">
                        {r.term} · {r.attendanceLabel}{r.submittedAt ? ` · Тапсырылды: ${fmtKkDate(r.submittedAt)}` : ''}
                      </div>
                      {isPub && r.published.studentFeedback && (
                        <div className="text-sm text-[var(--ink-2)] pt-0.5">«{r.published.studentFeedback}»</div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isPub ? (
                        <div className="text-right">
                          <div className="text-lg font-extrabold text-[#0F764A] tabular-nums">
                            {r.published.totalPoints}/{r.published.maxTotal}
                          </div>
                          <div className="text-[11px] font-bold text-[var(--muted)]">
                            {r.published.quizPoints}/{r.published.maxQuiz} + {r.published.practicePoints}/{r.published.maxPractice}
                          </div>
                        </div>
                      ) : isDraft ? (
                        <span className="px-3 py-1 rounded-full bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] text-xs font-extrabold">
                          Жоба: {(r.draft.quizPoints ?? 0) + (r.draft.practicePoints ?? 0)}/7
                        </span>
                      ) : (
                        <span className="text-sm font-bold text-[var(--muted)]">—</span>
                      )}
                      <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[var(--primary)]">
                        Тексеру <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </a>
                )
              })}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
