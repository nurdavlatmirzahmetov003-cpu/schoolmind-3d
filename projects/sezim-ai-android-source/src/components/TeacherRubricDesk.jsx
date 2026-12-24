// 3-экранды Мұғалім баға журналы · 1-экран: «Баға журналы» (#/teacher/journal)
// Сынып және тоқсан сүзгісі + ықшам жиынтық + бірден көрінетін баға кестесі (телефонда оқылымды тізім).
// Экспорт — қосымша әрекетте; статус аңызы «Мәртебелер» астында; қосымша сүзгілер «Сүзгілер» астында.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, ChevronRight, Download, Filter, Info, Send, ShieldCheck, Users, X,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime } from '../lib/fx'
import { journalApi, downloadJournalCsv, STATUS_BADGE_META, fmtKkDate } from '../lib/journalApi'
import { PageBackBar } from './AyalaDashboardKit'

const FILTER_KEY = 'ayala_teacher_journal_filters_v2'

const STATUS_FILTERS = [
  { id: 'all', label: 'Барлығы' },
  { id: 'pending', label: 'Тексеруді күтуде' },
  { id: 'late', label: 'Кешіктірілді' },
  { id: 'changed', label: 'Түзетілген' },
  { id: 'problem', label: 'Қиын оқу мақсаты' },
]

function loadSavedFilters(initialClassId) {
  try {
    const raw = JSON.parse(sessionStorage.getItem(FILTER_KEY) || '{}')
    return {
      classId: raw.classId || initialClassId || 'cls-8a',
      term: raw.term || 'all',
      lessonId: raw.lessonId || 'all',
      filterMode: raw.filterMode || 'all',
    }
  } catch {
    return { classId: initialClassId || 'cls-8a', term: 'all', lessonId: 'all', filterMode: 'all' }
  }
}

export default function TeacherRubricDesk({ initialClassId = 'cls-8a' }) {
  const { s, toast } = useApp()
  const initF = useMemo(() => loadSavedFilters(initialClassId), [initialClassId])

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  const [classId, setClassId] = useState(initF.classId)
  const [term, setTerm] = useState(initF.term)
  const [lessonId, setLessonId] = useState(initF.lessonId)
  const [filterMode, setFilterMode] = useState(initF.filterMode)

  const [showFilters, setShowFilters] = useState(false)
  const [showLegend, setShowLegend] = useState(false)
  const [mobileGroup, setMobileGroup] = useState('student') // student | assignment
  const [bulkModal, setBulkModal] = useState(false)
  const [saving, setSaving] = useState(false)

  const cellRefs = useRef({})

  // Сүзгі күйін сақтау (Тексеру немесе Үлгерім бетінен артқа қайтқанда дәл сол сүзгі сақталады!)
  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_KEY, JSON.stringify({ classId, term, lessonId, filterMode }))
    } catch { /* ignore */ }
  }, [classId, term, lessonId, filterMode])

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const qs = new URLSearchParams()
      if (classId && classId !== 'all') qs.set('classId', classId)
      if (term && term !== 'all') qs.set('term', term)
      if (lessonId && lessonId !== 'all') qs.set('lessonId', lessonId)
      if (filterMode === 'pending' || filterMode === 'late' || filterMode === 'changed') {
        qs.set('filterMode', filterMode)
      }
      const res = await journalApi(`/api/journal/overview?${qs.toString()}`, null, {
        profile: s.profile,
        roleOverride: 'teacher',
      })
      setData(res)
    } catch (e) {
      setErr(e.message || 'Журналды жүктеу мүмкін болмады')
    } finally {
      setLoading(false)
    }
  }, [classId, term, lessonId, filterMode, s.profile])

  useEffect(() => { load() }, [load])

  const problemObjectives = useMemo(
    () => new Set((data?.objectiveMastery || []).filter(m => m.needsRemediation).map(m => m.code)),
    [data],
  )

  const visibleRecords = useMemo(() => {
    const list = data?.records || []
    if (filterMode === 'problem') {
      return list.filter(r => (r.objectiveCodes || []).some(c => problemObjectives.has(c)) || (r.published && r.published.totalPoints < 5))
    }
    return list
  }, [data, filterMode, problemObjectives])

  const { students, columns, cellMap } = useMemo(() => {
    const stuMap = new Map()
    const colMap = new Map()
    const cells = new Map()
    for (const r of visibleRecords) {
      if (!stuMap.has(r.studentId)) {
        stuMap.set(r.studentId, { id: r.studentId, name: r.studentName, className: r.className, left: r.studentLeftRoster })
      }
      if (!colMap.has(r.assignmentId)) {
        colMap.set(r.assignmentId, {
          id: r.assignmentId,
          lessonCode: r.lessonCode,
          lessonTitle: r.lessonTitle,
          lessonId: r.lessonId,
          term: r.term,
        })
      }
      cells.set(`${r.studentId}::${r.assignmentId}`, r)
    }
    return { students: Array.from(stuMap.values()), columns: Array.from(colMap.values()), cellMap: cells }
  }, [visibleRecords])

  const publishableDrafts = useMemo(
    () => (data?.records || []).filter(r => r.status === 'reviewed' && r.draft && r.draft.practicePoints !== null),
    [data],
  )

  const extraFilterCount = (lessonId !== 'all' ? 1 : 0) + (filterMode !== 'all' ? 1 : 0)

  const openReviewScreen = (recId) => {
    uiSound('open')
    try {
      const queue = visibleRecords.map(r => r.id)
      sessionStorage.setItem('ayala_journal_queue', JSON.stringify(queue))
    } catch { /* ignore */ }
    location.hash = `/teacher/journal/review/${encodeURIComponent(recId)}`
  }

  const confirmBulkPublish = async () => {
    if (!publishableDrafts.length) return
    setSaving(true)
    try {
      const expectedVersions = Object.fromEntries(publishableDrafts.map(r => [r.id, r.version]))
      const r = await journalApi('/api/journal/publish', {
        recordIds: publishableDrafts.map(x => x.id),
        confirmBulk: true,
        expectedVersions,
        idempotencyKey: `bulk-${publishableDrafts.map(x => `${x.id}:${x.version}`).join('|')}`,
      }, { profile: s.profile, roleOverride: 'teacher' })
      setBulkModal(false)
      chime('ok')
      toast?.(`${r.count} оқушының бағасы жарияланды`, '✅', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally {
      setSaving(false)
    }
  }

  const onCellKeyDown = (e, rowIdx, colIdx, rec) => {
    let nr = rowIdx, nc = colIdx
    if (e.key === 'ArrowRight') nc = Math.min(columns.length - 1, colIdx + 1)
    else if (e.key === 'ArrowLeft') nc = Math.max(0, colIdx - 1)
    else if (e.key === 'ArrowDown') nr = Math.min(students.length - 1, rowIdx + 1)
    else if (e.key === 'ArrowUp') nr = Math.max(0, rowIdx - 1)
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (rec) openReviewScreen(rec.id)
      return
    } else return
    e.preventDefault()
    cellRefs.current[`${nr}:${nc}`]?.focus()
  }

  const cellStyle = (status) => {
    if (status === 'published') return 'bg-[#ECFBF3] border-[#9CE0BE] text-[#0E6A43]'
    if (status === 'reviewed') return 'bg-[#E9F5FF] border-[#9FD0FB] text-[#0E5094]'
    if (status === 'submitted') return 'bg-[#FFF7E6] border-[#FCD487] text-[#8A4F00]'
    if (status === 'late') return 'bg-[#FFF0F2] border-[#F6B4C0] text-[#B6223C]'
    if (status === 'returned') return 'bg-[#F4EEFF] border-[#D3C1F8] text-[#5B3FA6]'
    return 'bg-[var(--surface-raised)] border-[var(--border)] text-[var(--muted)]'
  }

  return (
    <div className="max-w-[1320px] mx-auto space-y-4 pb-12">
      {/* 1. Ықшам тақырып және қосымша әрекеттер */}
      <PageBackBar
        backHref="#/teacher"
        backLabel="Мұғалім беті"
        title="Баға журналы"
        right={(
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => { uiSound('tap'); setShowFilters(v => !v); setShowLegend(false) }}
              aria-expanded={showFilters}
              className={`btn btn-sm ${showFilters || extraFilterCount > 0 ? 'btn-primary' : 'btn-soft'}`}
            >
              <Filter size={16} />
              Сүзгілер{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => { uiSound('tap'); setShowLegend(v => !v); setShowFilters(false) }}
              aria-expanded={showLegend}
              className={`btn btn-sm ${showLegend ? 'btn-primary' : 'btn-soft'}`}
            >
              <Info size={16} /> Мәртебелер
            </button>
            <button
              type="button"
              onClick={() => downloadJournalCsv({ classId, term, lessonId }, { profile: s.profile, roleOverride: 'teacher', filename: `ayala-journal-${classId}.csv` })}
              className="btn btn-soft btn-sm"
            >
              <Download size={16} /> Экспорт
            </button>
            {publishableDrafts.length > 0 && (
              <button type="button" onClick={() => setBulkModal(true)} className="btn btn-primary btn-sm">
                <Send size={15} /> Жариялау ({publishableDrafts.length})
              </button>
            )}
          </div>
        )}
      />

      {/* 2. Сынып және тоқсан сүзгісі + бір жолдық ықшам жиынтық */}
      <div className="rounded-[22px] bg-white border-[1.5px] border-[var(--border)] p-3.5 sm:p-4 shadow-[var(--shadow-1)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={classId}
            onChange={e => setClassId(e.target.value)}
            aria-label="Сыныпты таңдау"
            className="input min-h-[44px] w-auto min-w-[165px] py-2 text-[15px] font-bold"
          >
            <option value="all">Барлық сыныптар</option>
            {(data?.classes || []).map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={term}
            onChange={e => setTerm(e.target.value)}
            aria-label="Тоқсанды таңдау"
            className="input min-h-[44px] w-auto min-w-[165px] py-2 text-[15px] font-bold"
          >
            <option value="all">Барлық тоқсандар</option>
            {(data?.markingPeriods || []).map(p => (
              <option key={p.id} value={p.term}>{p.term}{p.status === 'closed' ? ' (жабық)' : ''}</option>
            ))}
          </select>
        </div>

        {data?.summary && (
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px] font-extrabold tabular-nums">
            <span className="px-3 py-1.5 rounded-full bg-[var(--surface-subtle)] text-[var(--ink)]">
              Барлығы: {data.summary.total}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-[#FFF4DC] text-[#8A4F00]">
              Күтуде: {data.summary.pending}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-[#E4F8EE] text-[#0F764A]">
              Жарияланды: {data.summary.published}
            </span>
            {data.summary.avgPublished !== null && (
              <span className="px-3 py-1.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary-soft-ink)]">
                Орташа: {data.summary.avgPublished}/7
              </span>
            )}
          </div>
        )}
      </div>

      {/* Қосымша «Сүзгілер» панелі (тек сұраныс бойынша ашылады) */}
      {showFilters && (
        <div className="rounded-[22px] bg-white border-[1.5px] border-[var(--border-strong)] p-4 shadow-[var(--shadow-2)] space-y-3">
          <div className="flex items-center justify-between">
            <b className="text-sm text-[var(--ink)]">Қосымша сүзгілер</b>
            <button type="button" onClick={() => setShowFilters(false)} aria-label="Сүзгілерді жабу" className="p-1.5 rounded-full hover:bg-[var(--surface-subtle)]">
              <X size={18} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={lessonId}
              onChange={e => setLessonId(e.target.value)}
              aria-label="Сабақты таңдау"
              className="input min-h-[44px] w-auto min-w-[230px] text-sm font-bold"
            >
              <option value="all">Барлық 6 ҚМЖ сабағы</option>
              <option value="g2-internet">D1 · 2-сынып · Интернет қауіпсіздігі</option>
              <option value="g3-netiquette">D2 · 3-сынып · Желілік этикет</option>
              <option value="g6-ai-ethics">D3 · 6-сынып · ЖИ этикасы</option>
              <option value="g8-for">D4 · 8-сынып · for циклі</option>
              <option value="g10-sort-algos">D5 · 10-сынып · Сұрыптау алгоритмдері</option>
              <option value="g11-ml">D6 · 11-сынып · Машиналық оқыту</option>
            </select>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Жазба күйі">
              {STATUS_FILTERS.map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { uiSound('tap'); setFilterMode(f.id) }}
                  aria-pressed={filterMode === f.id}
                  className="chip text-xs min-h-[40px]"
                >
                  {f.label}
                </button>
              ))}
            </div>
            {extraFilterCount > 0 && (
              <button
                type="button"
                onClick={() => { setLessonId('all'); setFilterMode('all') }}
                className="text-xs font-extrabold text-[var(--primary)] hover:underline ml-auto"
              >
                Сүзгіні тазарту
              </button>
            )}
          </div>
        </div>
      )}

      {/* «Мәртебелер» аңызы (тек сұраныс бойынша ашылады) */}
      {showLegend && (
        <div className="rounded-[22px] bg-white border-[1.5px] border-[var(--border-strong)] p-4 shadow-[var(--shadow-2)] space-y-3">
          <div className="flex items-center justify-between">
            <b className="text-sm text-[var(--ink)]">Баға мәртебелерінің түсіндірмесі</b>
            <button type="button" onClick={() => setShowLegend(false)} aria-label="Жабу" className="p-1.5 rounded-full hover:bg-[var(--surface-subtle)]">
              <X size={18} />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(STATUS_BADGE_META).map(([k, m]) => (
              <span key={k} className={`px-3 py-1.5 rounded-full text-xs font-extrabold border ${cellStyle(k)}`}>
                {m.icon} {m.label}
              </span>
            ))}
          </div>
          <p className="text-xs text-[var(--muted)] font-semibold flex items-center gap-1.5">
            <ShieldCheck size={15} className="text-[var(--primary)] shrink-0" />
            Көңіл күй, жеке чат, сергіту үзілісі және рейтинг академиялық бағаға кірмейді. Тапсырылмаған және босатылған жұмыс нөл болмайды.
          </p>
        </div>
      )}

      {err && (
        <div role="alert" className="status-banner status-banner--danger">
          <AlertTriangle size={18} /> <span>{err}</span>
        </div>
      )}

      {/* 3. БАҒА КЕСТЕСІ — бірден жоғарғы аймақта көрінеді! */}
      {loading ? (
        <div className="rounded-[24px] bg-white border border-[var(--border)] p-10 text-center text-[var(--muted)] font-semibold">
          Журнал деректері жүктелуде…
        </div>
      ) : students.length === 0 ? (
        <div className="rounded-[24px] bg-white border border-[var(--border)] p-10 text-center space-y-2">
          <div className="text-base font-extrabold text-[var(--ink)]">Таңдалған сүзгі бойынша жазба табылмады</div>
          <p className="text-sm text-[var(--muted)]">Басқа сыныпты немесе барлық тоқсандарды таңдап көріңіз.</p>
        </div>
      ) : (
        <>
          {/* Десктоп және Планшет: Таза баға кестесі */}
          <div className="hidden md:block rounded-[24px] bg-white border-[1.5px] border-[var(--border)] shadow-[var(--shadow-1)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[var(--surface-raised)] flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[var(--ink)] inline-flex items-center gap-2">
                <Users size={17} className="text-[var(--primary)]" />
                {students.length} оқушы · {columns.length} тапсырма
              </span>
              <span className="text-xs font-semibold text-[var(--muted)]">
                Оқушы атын басып үлгерімін, ұяшықты басып «Тапсырманы тексеру» экранын ашыңыз
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-white">
                    <th className="py-3.5 px-5 text-xs font-extrabold uppercase tracking-wide text-[var(--muted)] w-[220px]">
                      Оқушы
                    </th>
                    {columns.map(col => (
                      <th key={col.id} className="py-3.5 px-3 text-xs font-extrabold text-[var(--ink)] min-w-[168px]">
                        <div className="text-[var(--primary)]">{col.lessonCode}</div>
                        <div className="font-bold text-[13px] line-clamp-1">{col.lessonTitle}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--surface-subtle)]">
                  {students.map((stu, rIdx) => (
                    <tr key={stu.id} className="hover:bg-[var(--surface-raised)]/60 transition">
                      <td className="py-3 px-5 align-middle">
                        <a
                          href={`#/teacher/journal/student/${encodeURIComponent(stu.id)}`}
                          onClick={() => uiSound('tap')}
                          className="group inline-flex flex-col focus-visible:outline-none"
                        >
                          <span className="font-extrabold text-[15px] text-[var(--ink)] group-hover:text-[var(--primary)] inline-flex items-center gap-1">
                            {stu.name}
                            <ChevronRight size={15} className="opacity-0 group-hover:opacity-100 transition" />
                          </span>
                          <span className="text-xs font-semibold text-[var(--muted)]">{stu.className}</span>
                        </a>
                      </td>
                      {columns.map((col, cIdx) => {
                        const rec = cellMap.get(`${stu.id}::${col.id}`)
                        if (!rec) return <td key={col.id} className="py-3 px-3 text-center text-[var(--muted)]">—</td>
                        const meta = STATUS_BADGE_META[rec.status] || STATUS_BADGE_META.not_started
                        const isPub = rec.status === 'published' && rec.published
                        const isDraft = !isPub && rec.draft && rec.draft.practicePoints !== null
                        return (
                          <td key={col.id} className="py-2.5 px-3 align-middle">
                            <button
                              ref={el => { cellRefs.current[`${rIdx}:${cIdx}`] = el }}
                              type="button"
                              data-record-id={rec.id}
                              onClick={() => openReviewScreen(rec.id)}
                              onKeyDown={e => onCellKeyDown(e, rIdx, cIdx, rec)}
                              className={`w-full text-left rounded-2xl border p-2.5 transition hover:shadow-sm hover:-translate-y-0.5 ${cellStyle(rec.status)}`}
                            >
                              <div className="flex items-center justify-between gap-1 text-[11.5px] font-extrabold">
                                <span className="truncate">{meta.icon} {meta.label}</span>
                                <ChevronRight size={13} className="shrink-0 opacity-60" />
                              </div>
                              <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                                {isPub ? (
                                  <>
                                    <b className="text-base font-extrabold">{rec.published.totalPoints}/{rec.published.maxTotal}</b>
                                    <span className="text-[11px] opacity-80">
                                      ({rec.published.quizPoints}+{rec.published.practicePoints})
                                    </span>
                                  </>
                                ) : isDraft ? (
                                  <b className="text-sm font-extrabold">
                                    Жоба: {(rec.draft.quizPoints ?? 0) + (rec.draft.practicePoints ?? 0)}/7
                                  </b>
                                ) : rec.status === 'excused' ? (
                                  <span className="text-xs font-bold">Босатылды</span>
                                ) : (
                                  <span className="text-xs font-semibold opacity-75">Тексеру</span>
                                )}
                              </div>
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Телефон (< 768px): Оқылымды тізім (оқушы немесе тапсырма бойынша топтау) */}
          <div className="md:hidden space-y-3">
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setMobileGroup('student')}
                className={`flex-1 min-h-[42px] rounded-xl text-sm font-extrabold transition ${mobileGroup === 'student' ? 'bg-white text-[var(--primary)] shadow-xs' : 'text-[var(--ink-2)]'}`}
              >
                Оқушы бойынша
              </button>
              <button
                type="button"
                onClick={() => setMobileGroup('assignment')}
                className={`flex-1 min-h-[42px] rounded-xl text-sm font-extrabold transition ${mobileGroup === 'assignment' ? 'bg-white text-[var(--primary)] shadow-xs' : 'text-[var(--ink-2)]'}`}
              >
                Тапсырма бойынша
              </button>
            </div>

            {mobileGroup === 'student' ? (
              students.map(stu => {
                const rows = columns.map(col => cellMap.get(`${stu.id}::${col.id}`)).filter(Boolean)
                return (
                  <article key={stu.id} className="rounded-[22px] bg-white border-[1.5px] border-[var(--border)] p-4 space-y-3 shadow-[var(--shadow-1)]">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`#/teacher/journal/student/${encodeURIComponent(stu.id)}`}
                        onClick={() => uiSound('tap')}
                        className="font-extrabold text-base text-[var(--ink)] hover:text-[var(--primary)] inline-flex items-center gap-1"
                      >
                        {stu.name} <ChevronRight size={16} />
                      </a>
                      <span className="text-xs font-bold text-[var(--muted)]">{stu.className}</span>
                    </div>
                    <div className="space-y-2">
                      {rows.map(rec => {
                        const meta = STATUS_BADGE_META[rec.status] || STATUS_BADGE_META.not_started
                        const isPub = rec.status === 'published' && rec.published
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => openReviewScreen(rec.id)}
                            className={`w-full text-left rounded-2xl border p-3 flex items-center justify-between gap-2 ${cellStyle(rec.status)}`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold truncate">{rec.lessonCode} · {rec.lessonTitle}</div>
                              <div className="text-xs font-bold opacity-85 mt-0.5">
                                {meta.icon} {meta.label}{rec.submittedAt ? ` · ${fmtKkDate(rec.submittedAt)}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 font-extrabold text-sm tabular-nums">
                              <span>{isPub ? `${rec.published.totalPoints}/${rec.published.maxTotal}` : 'Тексеру'}</span>
                              <ChevronRight size={16} />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </article>
                )
              })
            ) : (
              columns.map(col => {
                const rows = students.map(stu => cellMap.get(`${stu.id}::${col.id}`)).filter(Boolean)
                return (
                  <article key={col.id} className="rounded-[22px] bg-white border-[1.5px] border-[var(--border)] p-4 space-y-3 shadow-[var(--shadow-1)]">
                    <div>
                      <span className="text-xs font-extrabold text-[var(--primary)]">{col.lessonCode}</span>
                      <h3 className="text-base font-extrabold text-[var(--ink)]">{col.lessonTitle}</h3>
                    </div>
                    <div className="space-y-2">
                      {rows.map(rec => {
                        const meta = STATUS_BADGE_META[rec.status] || STATUS_BADGE_META.not_started
                        const isPub = rec.status === 'published' && rec.published
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => openReviewScreen(rec.id)}
                            className={`w-full text-left rounded-2xl border p-3 flex items-center justify-between gap-2 ${cellStyle(rec.status)}`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold truncate">{rec.studentName}</div>
                              <div className="text-xs font-bold opacity-85">{meta.icon} {meta.label}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 font-extrabold text-sm tabular-nums">
                              <span>{isPub ? `${rec.published.totalPoints}/${rec.published.maxTotal}` : 'Тексеру'}</span>
                              <ChevronRight size={16} />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </>
      )}

      {/* Жаппай жариялау растау терезесі */}
      {bulkModal && (
        <div className="fixed inset-0 z-[90] bg-slate-900/40 backdrop-blur-[2px] grid place-items-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-[440px] rounded-[24px] bg-white border border-[var(--border-strong)] p-5 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-[var(--ink)]">Жаппай жариялау ({publishableDrafts.length} жұмыс)</h3>
            <p className="text-sm text-[var(--ink-2)]">
              Тексерілген {publishableDrafts.length} жоба бағасы оқушылар мен расталған ата-аналардың журналдарында бірден көрінеді.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBulkModal(false)} className="btn btn-soft btn-sm">Бас тарту</button>
              <button type="button" disabled={saving} onClick={confirmBulkPublish} className="btn btn-primary btn-sm">
                {saving ? 'Жариялануда…' : 'Жариялауды растау'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
