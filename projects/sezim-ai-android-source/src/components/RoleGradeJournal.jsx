// 07-кезең: Оқушы, Ата-ана және Әкімші рөлдеріне арналған нақты серверлік Баға журналы.
// Барлық 4 рөл бір серверлік академиялық дереккөзді қолданады; жоба (draft) мен жеке жазбалар серверде сүзіледі.
import { useCallback, useEffect, useState } from 'react'
import {
  Award, Bell, CheckCircle2, Clock, Download, Edit3, Lock, Printer, RefreshCw,
  RotateCcw, ShieldCheck, Unlock, Users, AlertTriangle, BookOpen, History, X, SlidersHorizontal,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime } from '../lib/fx'
import {
  journalApi, downloadJournalCsv, openPrintableReport, STATUS_BADGE_META, fmtKkDate,
} from '../lib/journalApi'
import { SectionBlock, StatCard, StatusPill } from './AyalaDashboardKit'

function toneForStatusCls(cls) {
  if (cls === 'st-pub') return 'emerald'
  if (cls === 'st-ret') return 'rose'
  if (cls === 'st-exc') return 'violet'
  if (cls === 'st-sub' || cls === 'st-late') return 'amber'
  return 'slate'
}

export default function RoleGradeJournal({ role = 'student' }) {
  const { s, toast } = useApp()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  const [term, setTerm] = useState('all')
  const [subject, setSubject] = useState('all')
  const [lessonId, setLessonId] = useState('all')
  const [classId, setClassId] = useState('all')
  const [selectedChildId, setSelectedChildId] = useState('')

  // Әкімшінің жеке бағаны себеппен түзету модалы
  const [adminCorr, setAdminCorr] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const qs = new URLSearchParams()
      if (term !== 'all') qs.set('term', term)
      if (subject !== 'all') qs.set('subject', subject)
      if (lessonId !== 'all') qs.set('lessonId', lessonId)
      if (role === 'admin' && classId !== 'all') qs.set('classId', classId)
      if (role === 'parent' && selectedChildId) qs.set('studentId', selectedChildId)
      const res = await journalApi(`/api/journal/overview?${qs.toString()}`, null, {
        profile: s.profile,
        roleOverride: role,
      })
      setData(res)
      if (role === 'parent' && !selectedChildId && res.linkedChildren?.length) {
        setSelectedChildId(res.linkedChildren[0].studentId)
      }
    } catch (e) {
      setErr(e.message || 'Журнал деректерін жүктеу мүмкін болмады')
    } finally {
      setLoading(false)
    }
  }, [term, subject, lessonId, classId, selectedChildId, role, s.profile])

  useEffect(() => { load() }, [load])

  const printReport = async (stuId) => {
    try {
      const rep = await journalApi(
        `/api/journal/report${stuId ? `?studentId=${encodeURIComponent(stuId)}` : ''}`,
        null,
        { profile: s.profile, roleOverride: role },
      )
      openPrintableReport(rep)
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    }
  }

  const togglePeriod = async (mp) => {
    const next = mp.status === 'open' ? 'closed' : 'open'
    if (next === 'closed' && !window.confirm(`«${mp.term}» бағалау кезеңін жабуды растайсыз ба? Мұғалімдер жабық кезеңді өзгерте алмайды.`)) {
      return
    }
    setSaving(true)
    try {
      await journalApi('/api/journal/period', {
        term: mp.term,
        status: next,
        reason: next === 'closed' ? 'Тоқсандық қорытынды бекітілді' : 'Кезең қайта ашылды',
      }, { profile: s.profile, roleOverride: 'admin' })
      chime('ok')
      toast?.(`${mp.term}: ${next === 'closed' ? 'жабылды' : 'ашылды'}`, '🔒', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally {
      setSaving(false)
    }
  }

  const toggleParentLink = async (pl) => {
    const next = pl.status === 'verified' ? 'revoked' : 'verified'
    setSaving(true)
    try {
      await journalApi('/api/journal/parent-links', {
        parentId: pl.parentId,
        studentId: pl.studentId,
        status: next,
      }, { profile: s.profile, roleOverride: 'admin' })
      uiSound('tap')
      toast?.(`Байланыс күйі: ${next === 'verified' ? 'Расталды' : 'Кері қайтарылды'}`, '✅', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally {
      setSaving(false)
    }
  }

  const openAdminCorrection = async (recId) => {
    try {
      const r = await journalApi(`/api/journal/record?id=${encodeURIComponent(recId)}`, null, { profile: s.profile, roleOverride: 'admin' })
      const rec = r.record
      setAdminCorr({
        rec,
        quizPoints: rec.published?.quizPoints ?? 0,
        criterionScores: { ...(rec.published?.criterionScores || {}) },
        reason: '',
      })
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    }
  }

  const submitAdminCorrection = async () => {
    if (!adminCorr) return
    if (adminCorr.reason.trim().length < 4) {
      toast?.('Әкімшілік түзету себебі міндетті (кемінде 4 таңба)', '⚠️', 'error')
      return
    }
    setSaving(true)
    try {
      await journalApi('/api/journal/correct', {
        recordId: adminCorr.rec.id,
        quizPoints: Number(adminCorr.quizPoints),
        criterionScores: adminCorr.criterionScores,
        reason: adminCorr.reason.trim(),
        expectedVersion: adminCorr.rec.version,
      }, { profile: s.profile, roleOverride: 'admin' })
      setAdminCorr(null)
      chime('ok')
      toast?.('Әкімшілік түзету сақталды, бұрынғы нұсқа тарихта қалды', '✅', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally {
      setSaving(false)
    }
  }

  const titles = {
    student: {
      eyebrow: 'ОҚУШЫНЫҢ БАҒА ЖУРНАЛЫ',
      title: 'Менің баға журналым',
      sub: 'Тек мұғалім жариялаған ресми бағалар, критерий пікірлері, қайта пысықтау жолы және тапсыру растамасы.',
    },
    parent: {
      eyebrow: 'АТА-АНА БАҒА ЖУРНАЛЫ',
      title: 'Баланың оқу үлгерімі журналы',
      sub: 'Расталған балаңыздың жарияланған бағалары, тапсыру мерзімдері және отбасыға арналған мұғалім пікірі.',
    },
    admin: {
      eyebrow: 'МЕКТЕП ӘКІМШІСІНІҢ ЖУРНАЛЫ',
      title: 'Мектеп баға журналы және аудит',
      sub: 'Сыныптар бойынша журнал толымдылығы, бағалау кезеңдерін басқару, ата-ана байланысы және рұқсатпен түзету аудиті.',
    },
  }[role] || {}

  const activeChild = role === 'parent'
    ? (data?.linkedChildren || []).find(c => c.studentId === selectedChildId) || data?.linkedChildren?.[0]
    : null

  return (
    <section className="space-y-5" aria-label={titles.title}>
      {/* Жоғарғы панель */}
      <div className="bg-white border border-[var(--border)] rounded-[24px] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <StatusPill tone="blue">{titles.eyebrow}</StatusPill>
          <p className="text-[14.5px] text-[var(--muted)] font-medium m-0 max-w-2xl">{titles.sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(role === 'student' || (role === 'parent' && activeChild)) && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => printReport(role === 'parent' ? activeChild?.studentId : '')}
            >
              <Printer size={15} /> Үлгерім есебі (PDF)
            </button>
          )}
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => downloadJournalCsv(
              { term, subject, lessonId, classId, studentId: role === 'parent' ? selectedChildId : '' },
              { profile: s.profile, roleOverride: role, filename: `ayala-journal-${role}.csv` },
            )}
          >
            <Download size={15} /> CSV экспорт
          </button>
          <button type="button" className="btn btn-soft btn-sm" onClick={load} aria-label="Жаңарту">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Академиялық шекара хабарламасы */}
      <div className="status-banner ok">
        <ShieldCheck size={17} className="shrink-0" />
        <span>{data?.privacyNotice || 'Көңіл күй, жеке чат, сергіту үзілісі және рейтинг академиялық бағаға кірмейді.'}</span>
      </div>

      {/* Статистика */}
      {data?.summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard label="Барлық жазба" value={`${data?.records?.length || 0}`} sub="ҚМЖ журнал жолы" tone="blue" />
          <StatCard label="Жарияланды" value={`${data.summary.published ?? 0}`} sub="Ресми бағаланған" tone="emerald" />
          <StatCard label="Тексерілуде" value={`${data.summary.pending ?? 0}`} sub="Мұғалім қарауында" tone="amber" />
          <StatCard label="Орташа балл" value={data.summary.avgPublished !== null ? `${data.summary.avgPublished}/7` : '—'} sub="Жарияланған бойынша" tone="violet" />
        </div>
      )}

      {/* Ата-ана: баланы ауыстыру немесе кері қайтарылған байланыс */}
      {role === 'parent' && data?.revokedParentNotice && (
        <div role="alert" className="status-banner err">
          <Lock size={17} className="shrink-0" />
          <span>{data.revokedParentNotice}</span>
        </div>
      )}

      {role === 'parent' && (data?.linkedChildren?.length || 0) > 0 && (
        <div className="bg-white border border-[var(--border)] rounded-[20px] p-3.5 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--muted)]">
            <Users size={15} className="text-[var(--primary)]" /> Расталған балалар:
          </span>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Расталған балаларды таңдау">
            {data.linkedChildren.map(ch => {
              const on = selectedChildId === ch.studentId
              return (
                <button
                  key={ch.studentId}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className={`min-h-[38px] px-4 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                    on ? 'text-white border-transparent shadow-xs' : 'bg-[var(--surface-raised)] text-[var(--ink)] border-[var(--border)]'
                  }`}
                  style={on ? { background: 'var(--ayala-grad)' } : undefined}
                  onClick={() => { uiSound('tap'); setSelectedChildId(ch.studentId) }}
                >
                  {ch.studentName}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Сүзгілер */}
      <SectionBlock title="Сүзгілер" icon={<SlidersHorizontal size={18} />}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
            Тоқсан
            <select className="input bg-white text-sm" value={term} onChange={e => setTerm(e.target.value)}>
              <option value="all">Барлық тоқсандар</option>
              {(data?.markingPeriods || []).map(p => (
                <option key={p.id} value={p.term}>{p.term}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
            Пән
            <select className="input bg-white text-sm" value={subject} onChange={e => setSubject(e.target.value)}>
              <option value="all">Барлық пәндер</option>
              <option value="Цифрлық сауаттылық және жасанды интеллект">Цифрлық сауаттылық + ЖИ</option>
              <option value="Информатика және жасанды интеллект">Информатика + ЖИ</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
            Сабақ
            <select className="input bg-white text-sm" value={lessonId} onChange={e => setLessonId(e.target.value)}>
              <option value="all">Барлық сабақтар</option>
              <option value="g2-internet">D1 · Интернет қауіпсіздігі</option>
              <option value="g3-netiquette">D2 · Желілік этикет</option>
              <option value="g6-ai-ethics">D3 · ЖИ этикасы</option>
              <option value="g8-for">D4 · for циклі</option>
              <option value="g10-sort-algos">D5 · Сұрыптау алгоритмдері</option>
              <option value="g11-ml">D6 · Машиналық оқыту</option>
            </select>
          </label>
          {role === 'admin' && (
            <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
              Сынып
              <select className="input bg-white text-sm" value={classId} onChange={e => setClassId(e.target.value)}>
                <option value="all">Барлық сыныптар</option>
                {(data?.classes || []).map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </SectionBlock>

      {/* Соңғы журнал хабарламалары */}
      {(data?.notifications?.length || 0) > 0 && (
        <SectionBlock
          title={`Соңғы журнал хабарламалары (${data.notifications.length})`}
          icon={<Bell size={18} />}
          tone="tint"
        >
          <div className="grid sm:grid-cols-2 gap-2.5">
            {data.notifications.slice(0, 4).map(n => (
              <div key={n.id} className="p-3 rounded-2xl bg-white border border-[#DBEAFE] space-y-1">
                <b className="text-sm font-extrabold text-[var(--ink)] block">{n.title}</b>
                <p className="text-xs text-[var(--ink-2)] m-0">{n.body}</p>
                <small className="text-[11px] font-bold text-[var(--muted)]">{fmtKkDate(n.createdAt)}</small>
              </div>
            ))}
          </div>
        </SectionBlock>
      )}

      {err && <div role="alert" className="status-banner err"><AlertTriangle size={16} />{err}</div>}

      {/* Әкімшілік басқару: кезеңдер, мектеп толымдылығы және ата-ана байланыстары */}
      {role === 'admin' && data && (
        <div className="grid lg:grid-cols-2 gap-5 items-start">
          <SectionBlock title="Бағалау кезеңдерін басқару" icon={<Lock size={19} />}>
            <div className="space-y-2.5">
              {(data.markingPeriods || []).map(mp => (
                <div
                  key={mp.id}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    mp.status === 'closed' ? 'bg-rose-50 border-rose-200' : 'bg-[var(--surface-raised)] border-[var(--border)]'
                  }`}
                >
                  <div>
                    <b className="text-sm font-extrabold text-[var(--ink)] block">{mp.term}</b>
                    <small className="text-xs text-[var(--muted)]">
                      {mp.status === 'open' ? 'Ашық (мұғалімдер бағалай алады)' : 'Жабық (тек әкімші түзетеді)'}
                    </small>
                  </div>
                  <button type="button" className="btn btn-soft btn-sm shrink-0" disabled={saving} onClick={() => togglePeriod(mp)}>
                    {mp.status === 'open' ? <><Lock size={14} /> Жабу</> : <><Unlock size={14} /> Ашу</>}
                  </button>
                </div>
              ))}
            </div>
          </SectionBlock>

          <SectionBlock title="Сыныптар бойынша журнал толымдылығы" icon={<Award size={19} />}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[var(--surface-raised)] text-left text-xs font-extrabold uppercase text-[var(--muted)] border-b border-[var(--border)]">
                    <th className="py-2.5 px-3">Сынып</th>
                    <th className="py-2.5 px-3">Жарияланды</th>
                    <th className="py-2.5 px-3">Күтуде</th>
                    <th className="py-2.5 px-3">Толымдылық</th>
                    <th className="py-2.5 px-3">Орташа</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {(data.completenessByClass || []).map(c => (
                    <tr key={c.classId}>
                      <td className="py-2.5 px-3 font-extrabold text-[var(--ink)]">{c.className}</td>
                      <td className="py-2.5 px-3">{c.published}/{c.totalRecords}</td>
                      <td className="py-2.5 px-3">{c.pending}</td>
                      <td className="py-2.5 px-3 font-extrabold">{c.completenessPct}%</td>
                      <td className="py-2.5 px-3">{c.avgPoints !== null ? `${c.avgPoints}/7` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionBlock>

          <div className="lg:col-span-2">
            <SectionBlock title="Ата-ана байланыстарын басқару (растау / кері қайтару)" icon={<Users size={19} />}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-raised)] text-left text-xs font-extrabold uppercase text-[var(--muted)] border-b border-[var(--border)]">
                      <th className="py-2.5 px-3">Ата-ана</th>
                      <th className="py-2.5 px-3">Оқушы</th>
                      <th className="py-2.5 px-3">Күйі</th>
                      <th className="py-2.5 px-3 text-right">Әрекет</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {(data.parentLinks || []).map(pl => (
                      <tr key={pl.id}>
                        <td className="py-2.5 px-3"><b>{pl.parentName}</b> <small className="text-[var(--muted)]">({pl.parentId})</small></td>
                        <td className="py-2.5 px-3 font-semibold">{pl.studentName}</td>
                        <td className="py-2.5 px-3">
                          <StatusPill tone={pl.status === 'verified' ? 'emerald' : 'rose'}>
                            {pl.status === 'verified' ? 'Расталған' : 'Кері қайтарылған'}
                          </StatusPill>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button type="button" className="btn btn-soft btn-sm" disabled={saving} onClick={() => toggleParentLink(pl)}>
                            {pl.status === 'verified' ? 'Байланысты үзу' : 'Қайта растау'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionBlock>
          </div>
        </div>
      )}

      {/* Негізгі жазбалар тізімі */}
      <SectionBlock
        title={`Академиялық бағалар тізімі (${data?.records?.length || 0})`}
        subtitle={data?.summary ? `Жарияланды: ${data.summary.published} · Күтуде: ${data.summary.pending}${data.summary.avgPublished !== null ? ` · Орташа: ${data.summary.avgPublished}/7` : ''}` : ''}
        icon={<Award size={20} />}
      >
        {loading ? (
          <p className="text-center py-6 text-sm font-bold text-[var(--muted)] m-0">Журнал жүктелуде…</p>
        ) : !data?.records?.length ? (
          <p className="text-center py-6 text-sm font-bold text-[var(--muted)] m-0">Бұл сүзгі бойынша жарияланған немесе белсенді жазба жоқ.</p>
        ) : (
          <div className="space-y-3">
            {data.records.map(r => {
              const meta = STATUS_BADGE_META[r.status] || STATUS_BADGE_META.not_started
              const isPub = r.status === 'published' && !!r.published
              return (
                <article
                  key={r.id}
                  data-record-id={r.id}
                  className={`p-4 sm:p-5 rounded-2xl border-[1.5px] flex flex-col sm:flex-row justify-between items-start gap-4 ${
                    meta.cls === 'st-pub'
                      ? 'bg-[#F4FDF7] border-emerald-200'
                      : meta.cls === 'st-ret'
                        ? 'bg-rose-50/70 border-rose-200'
                        : meta.cls === 'st-exc'
                          ? 'bg-violet-50/70 border-violet-200'
                          : 'bg-[var(--surface-raised)] border-[var(--border)]'
                  }`}
                >
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill tone={toneForStatusCls(meta.cls)}>{meta.icon} {meta.label}</StatusPill>
                      <StatusPill tone="blue">{r.lessonCode} · {r.term}</StatusPill>
                      {role === 'admin' && <StatusPill tone="slate">{r.className} · {r.studentName}</StatusPill>}
                      {r.legacyWithoutRubric && <StatusPill tone="amber">Мұрағат (рубрикасыз)</StatusPill>}
                      {r.hasPublishedCorrection && <StatusPill tone="blue">Түзетілген (v{r.published?.versionNo})</StatusPill>}
                    </div>

                    <h4 className="text-[16.5px] font-extrabold text-[var(--ink)] m-0">{r.lessonTitle}</h4>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[var(--muted)]">
                      <span>{r.subject}</span>
                      <span>· Қатысу: {r.attendanceLabel}</span>
                      {r.dueAt && <span>· Мерзімі: {fmtKkDate(r.dueAt)}</span>}
                      {r.acknowledgement?.receiptId && (
                        <span>· Растама: <code className="px-1.5 py-0.5 rounded bg-[var(--primary-soft)] text-[var(--primary-soft-ink)]">{r.acknowledgement.receiptId}</code></span>
                      )}
                    </div>

                    {/* Жарияланған критерий бөлінісі */}
                    {isPub && (
                      <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2">
                        {!r.legacyWithoutRubric && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--ink)]">
                            <span>Квиз: <b>{r.published.quizPoints}/{r.published.maxQuiz}</b></span>
                            <span>Практика (рубрика): <b>{r.published.practicePoints}/{r.published.maxPractice}</b></span>
                            <span>Қорытынды: <b>{r.published.totalPoints}/{r.published.maxTotal}</b></span>
                            {r.published.conversion && <StatusPill tone="blue">{r.published.conversion.label}</StatusPill>}
                          </div>
                        )}
                        {r.published.feedback && (
                          <p className="text-sm text-[var(--ink)] m-0">💬 <b>Мұғалім пікірі:</b> «{r.published.feedback}»</p>
                        )}
                        {r.rubricCriteria?.length > 0 && r.published.criterionScores && (
                          <ul className="m-0 pl-0 list-none space-y-1">
                            {r.rubricCriteria.map(c => (
                              <li key={c.id} className="flex items-center justify-between gap-3 text-xs px-2.5 py-1.5 rounded-lg bg-[var(--surface-raised)]">
                                <span>{c.descriptor} <small className="text-[var(--muted)]">(ОМ {c.objectiveCode})</small></span>
                                <b className="shrink-0">{r.published.criterionScores[c.id] ?? 0}/{c.maxPoints}</b>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                          <CheckCircle2 size={13} /> Жариялаған: {r.published.publishedByName} · {fmtKkDate(r.published.publishedAt)}
                        </div>
                      </div>
                    )}

                    {/* Қайта пысықтау немесе күту */}
                    {!isPub && r.status === 'returned' && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-900 space-y-1.5">
                        <p className="m-0 flex items-center gap-1.5"><RotateCcw size={14} /> <b>Қайта пысықтау:</b> {r.revisionNotice}</p>
                        {role === 'student' && (
                          <a className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--primary-ink)] hover:underline" href={r.remediationRoute || `#/lessons/${r.lessonId}`}>
                            <BookOpen size={14} /> Сабақты ашып қайта тапсыру →
                          </a>
                        )}
                      </div>
                    )}
                    {!isPub && (r.status === 'submitted' || r.status === 'late') && (
                      <p className="m-0 inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                        <Clock size={14} /> Мұғалім тексеріп жатыр. Ресми баға жарияланған соң осында көрсетіледі.
                      </p>
                    )}
                    {r.status === 'excused' && (
                      <p className="m-0 text-xs font-bold text-violet-800">🛡️ Бұл сабақтан себепті босатылған (нөл баға қойылмайды).</p>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--border)]">
                    <b className={`text-2xl font-extrabold ${isPub ? 'text-emerald-700' : 'text-[var(--muted)]'}`}>{r.displayScore}</b>
                    {isPub && !r.legacyWithoutRubric && (
                      <small className="text-xs font-bold text-[var(--muted)]">
                        {r.published.quizPoints}/{r.published.maxQuiz} + {r.published.practicePoints}/{r.published.maxPractice}
                      </small>
                    )}
                    {role === 'admin' && isPub && !r.legacyWithoutRubric && (
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => openAdminCorrection(r.id)}>
                        <Edit3 size={13} /> Түзету (аудит)
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </SectionBlock>

      {/* Оқу мақсаттары бойынша меңгеру */}
      {(data?.objectiveMastery?.length || 0) > 0 && (
        <SectionBlock
          title="Оқу мақсаттарын меңгеру"
          subtitle="Тек жарияланған академиялық дәлелдер негізінде есептеледі"
          icon={<CheckCircle2 size={20} />}
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.objectiveMastery.map(m => (
              <div
                key={m.code}
                className={`p-3.5 rounded-2xl border space-y-1.5 ${
                  m.status === 'mastered'
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : m.status === 'needs_support'
                      ? 'bg-amber-50/80 border-amber-200'
                      : 'bg-[var(--surface-raised)] border-[var(--border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <b className="font-extrabold text-[var(--ink)]">ОМ {m.code} · {m.lessonCode}</b>
                  <StatusPill tone={m.status === 'mastered' ? 'emerald' : m.status === 'needs_support' ? 'amber' : 'slate'}>
                    {m.statusLabel}{m.percent !== null ? ` (${m.percent}%)` : ''}
                  </StatusPill>
                </div>
                <p className="text-xs text-[var(--ink-2)] m-0 leading-snug">{m.text}</p>
                {m.needsRemediation && role === 'student' && (
                  <a className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--primary-ink)] hover:underline" href={m.remediationRoute}>
                    Жаттығуға өту →
                  </a>
                )}
              </div>
            ))}
          </div>
        </SectionBlock>
      )}

      {/* Әкімшінің себеппен түзету модалы */}
      {adminCorr && (
        <div className="fixed inset-0 z-[95] bg-slate-900/55 backdrop-blur-xs grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Әкімшілік баға түзету">
          <div className="w-full max-w-lg bg-white rounded-[24px] border border-[var(--border)] p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-[var(--ink)] m-0 flex items-center gap-2">
                <History size={18} className="text-[var(--primary)]" /> Әкімшілік баға түзету — {adminCorr.rec.studentName}
              </h3>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setAdminCorr(null)} aria-label="Жабу"><X size={17} /></button>
            </div>
            <p className="text-sm text-[var(--muted)] m-0">
              Ағымдағы жарияланған нұсқа v{adminCorr.rec.published?.versionNo}: <b>{adminCorr.rec.published?.totalPoints}/{adminCorr.rec.published?.maxTotal}</b>. Барлық алдыңғы нұсқалар аудит тарихында сақталады.
            </p>
            <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
              Квиз балы (0..4)
              <input
                type="number"
                className="input bg-white text-sm"
                min={0} max={4}
                value={adminCorr.quizPoints}
                onChange={e => setAdminCorr({ ...adminCorr, quizPoints: Math.max(0, Math.min(4, Number(e.target.value) || 0)) })}
              />
            </label>
            <div className="space-y-2">
              {(adminCorr.rec.rubricSnapshot?.criteria || []).map(c => (
                <label key={c.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border)] text-xs font-bold">
                  <span>{c.descriptor} (0..{c.maxPoints})</span>
                  <input
                    type="number"
                    className="input bg-white text-sm w-20 text-center"
                    min={0} max={c.maxPoints}
                    value={adminCorr.criterionScores[c.id] ?? 0}
                    onChange={e => setAdminCorr({
                      ...adminCorr,
                      criterionScores: { ...adminCorr.criterionScores, [c.id]: Math.max(0, Math.min(c.maxPoints, Number(e.target.value) || 0)) },
                    })}
                  />
                </label>
              ))}
            </div>
            <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
              Әкімшілік түзету себебі (міндетті)
              <textarea
                className="input bg-white text-sm py-2"
                rows={2}
                value={adminCorr.reason}
                onChange={e => setAdminCorr({ ...adminCorr, reason: e.target.value })}
                placeholder="Мысалы: Апелляциялық комиссия шешімі бойынша балл қайта қаралды"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn btn-soft" onClick={() => setAdminCorr(null)}>Бас тарту</button>
              <button type="button" className="btn btn-primary" disabled={saving} onClick={submitAdminCorrection}>
                Түзетуді сақтау және жариялау
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
