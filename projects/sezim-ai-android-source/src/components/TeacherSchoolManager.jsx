// 10-кезең: Мұғалімнің сынып тізімін (Roster) және тапсырмаларды (Assignments) басқару панельдері.
import { useCallback, useEffect, useState } from 'react'
import {
  Archive, ArrowRightLeft, Bell, Check, ClipboardList, Copy, Edit3, Plus, Printer,
  RotateCcw, Send, ShieldCheck, Trash2, UserPlus, Users, AlertTriangle, Activity, BookOpen,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime } from '../lib/fx'
import { hubApi, openPrintableAssignmentSheet } from '../lib/hubApi'
import { fmtSchoolTime } from '../lib/activityApi'
import { SectionBlock, StatusPill } from './AyalaDashboardKit'

export default function TeacherSchoolManager({ mode = 'roster' }) {
  const { s, toast } = useApp()
  const [classId, setClassId] = useState('cls-8a')
  const [rosterData, setRosterData] = useState(null)
  const [asgs, setAsgs] = useState([])
  const [busy, setBusy] = useState(false)

  // Шақыру және хабарлама формасы
  const [inviteStuId, setInviteStuId] = useState('')
  const [noticeCat, setNoticeCat] = useState('reminders')
  const [noticeTitle, setNoticeTitle] = useState('')
  const [noticeText, setNoticeText] = useState('')
  const [noticeTargetStu, setNoticeTargetStu] = useState('')
  const [removeWarn, setRemoveWarn] = useState(null)

  // Жаңа тапсырма формасы
  const [lessonId, setLessonId] = useState('g8-for')
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueDate, setDueDate] = useState('2026-12-24T18:00')
  const [allowResub, setAllowResub] = useState(true)
  const [editingAsg, setEditingAsg] = useState(null)

  const load = useCallback(async () => {
    try {
      const [r, a] = await Promise.all([
        hubApi(`/api/school/roster?classId=${encodeURIComponent(classId)}`, null, { profile: s.profile, roleOverride: 'teacher' }),
        hubApi(`/api/school/assignments?classId=${encodeURIComponent(classId)}`, null, { profile: s.profile, roleOverride: 'teacher' }),
      ])
      setRosterData(r)
      setAsgs(a.assignments || [])
      if (!inviteStuId && r.eligibleCandidates?.length) setInviteStuId(r.eligibleCandidates[0].id)
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    }
  }, [classId, s.profile, inviteStuId, toast])

  useEffect(() => { load() }, [load])

  const doInvite = async () => {
    if (!inviteStuId) return
    setBusy(true)
    try {
      await hubApi('/api/school/roster/invite', { classId, studentId: inviteStuId }, { profile: s.profile, roleOverride: 'teacher' })
      chime('ok')
      toast?.('Сыныпқа шақыру жіберілді', '✅', 'success')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const doMembership = async (enrollmentId, decision) => {
    setBusy(true)
    try {
      await hubApi('/api/school/roster/membership', { enrollmentId, decision }, { profile: s.profile, roleOverride: 'teacher' })
      uiSound('tap')
      toast?.(decision === 'accept' ? 'Оқушы сыныпқа қабылданды' : 'Өтінім кері қайтарылды', '✅', 'success')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const doMove = async (enrollmentId, targetClassId) => {
    if (!targetClassId) return
    setBusy(true)
    try {
      await hubApi('/api/school/roster/move', { enrollmentId, targetClassId }, { profile: s.profile, roleOverride: 'teacher' })
      toast?.('Оқушы басқа сыныпқа ауыстырылды', '✅', 'success')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const doRemove = async (enr, confirmed = false) => {
    setBusy(true)
    try {
      const r = await hubApi('/api/school/roster/remove', { enrollmentId: enr.id, confirmed }, { profile: s.profile, roleOverride: 'teacher' })
      if (r.needsConfirmation) {
        setRemoveWarn({ enr, warning: r.warning })
      } else {
        setRemoveWarn(null)
        toast?.('Сынып тізімінен шығарылды (аккаунт пен тарихи бағалар сақталды)', '🛡️', 'success')
        load()
      }
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const sendNotice = async () => {
    if (noticeTitle.trim().length < 3 || noticeText.trim().length < 4) {
      toast?.('Тақырып пен хабарлама мәтінін толтырыңыз', '⚠️', 'error')
      return
    }
    setBusy(true)
    try {
      await hubApi('/api/notifications/send', {
        category: noticeCat,
        classId,
        recipientStudentId: noticeTargetStu || '',
        title: noticeTitle.trim(),
        preview: noticeText.trim(),
        href: '#/lessons',
      }, { profile: s.profile, roleOverride: 'teacher' })
      setNoticeTitle(''); setNoticeText('')
      chime('ok')
      toast?.('Хабарлама рұқсат етілген алушыларға жіберілді!', '🔔', 'success')
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const createAsg = async (status) => {
    setBusy(true)
    try {
      await hubApi('/api/school/assignments', {
        classId,
        lessonId,
        title: title.trim() || undefined,
        instructions: instructions.trim() || undefined,
        dueAt: new Date(dueDate).toISOString(),
        timezone: 'Asia/Almaty',
        allowResubmission: allowResub,
        status,
      }, { profile: s.profile, roleOverride: 'teacher' })
      setTitle(''); setInstructions('')
      chime('ok')
      toast?.(status === 'published' ? 'Тапсырма жарияланды және оқушыларға хабарлама кетті!' : 'Тапсырма жобасы сақталды', '✅', 'success')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const actAsg = async (assignmentId, action, payload = {}) => {
    setBusy(true)
    try {
      await hubApi('/api/school/assignments/update', { assignmentId, action, ...payload }, { profile: s.profile, roleOverride: 'teacher' })
      setEditingAsg(null)
      uiSound('tap')
      toast?.('Тапсырма жаңартылды (алдыңғы нұсқа тарихта сақталды)', '✅', 'success')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const activeMembers = (rosterData?.enrollments || []).filter(e => e.status === 'active')

  return (
    <section className="space-y-5" aria-label={mode === 'roster' ? 'Сыныпты басқару' : 'Тапсырмаларды басқару'}>
      {/* Сынып таңдау жолағы */}
      <div className="bg-white border border-[var(--border)] rounded-[22px] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <StatusPill tone="blue">
            {mode === 'roster' ? 'СЫНЫП МҮШЕЛІГІ ЖӘНЕ ХАБАРЛАМАЛАР' : 'ТАПСЫРМА БАСҚАРУЫ ЖӘНЕ НҰСҚАЛАУ'}
          </StatusPill>
          <p className="text-[14.5px] text-[var(--muted)] font-medium m-0">
            {mode === 'roster'
              ? 'Оқушы шақыру, өтінімді растау, сынып ауыстыру және тарихи бағаны жоймай тізімнен шығару.'
              : '6 ҚМЖ негізінде тапсырма құру, жоба/жариялау, нұсқа сақтау және оқушыларға еске салу жіберу.'}
          </p>
        </div>

        <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)] min-w-[200px]">
          Сынып таңдау
          <select
            value={classId}
            onChange={e => setClassId(e.target.value)}
            className="input bg-white text-sm font-bold"
            aria-label="Сынып таңдау"
          >
            {(rosterData?.classes || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      </div>

      {mode === 'roster' ? (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* 1. Оқушы шақыру және мүшелік тізімі */}
          <div className="lg:col-span-7">
            <SectionBlock
              title={`Сынып мүшелері (${activeMembers.length} белсенді)`}
              subtitle="Әр оқушының сынып мәртебесі, үлгерімі және әрекет тарихына жылдам өту"
              icon={<Users size={20} />}
            >
              {rosterData?.eligibleCandidates?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)]">
                  <select
                    value={inviteStuId}
                    onChange={e => setInviteStuId(e.target.value)}
                    aria-label="Шақырылатын оқушы"
                    className="input bg-white text-sm flex-1 min-w-[210px]"
                  >
                    {rosterData.eligibleCandidates.map(c => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
                  </select>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={doInvite}>
                    <UserPlus size={15} /> Шақыру
                  </button>
                </div>
              )}

              {removeWarn && (
                <div role="alert" className="status-banner warn flex-col sm:flex-row items-start">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p className="m-0 text-sm font-bold">{removeWarn.warning}</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn btn-sm bg-rose-600 hover:bg-rose-700 text-white" disabled={busy} onClick={() => doRemove(removeWarn.enr, true)}>
                        Иә, тізімнен шығару (тарих сақталады)
                      </button>
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => setRemoveWarn(null)}>Бас тарту</button>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {(rosterData?.enrollments || []).map(enr => {
                  const stTone = enr.status === 'active' ? 'emerald' : enr.status === 'pending' ? 'amber' : 'slate'
                  const stLabel = enr.status === 'active' ? 'Белсенді' : enr.status === 'pending' ? 'Күтуде' : 'Шығарылды (мұрағат)'
                  return (
                    <div
                      key={enr.id}
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        enr.status === 'removed' ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-[var(--surface-raised)] border-[var(--border)]'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="text-[15px] font-extrabold text-[var(--ink)]">{enr.studentName}</b>
                          <StatusPill tone={stTone}>{stLabel}</StatusPill>
                        </div>
                        <div className="text-xs font-medium text-[var(--muted)]">
                          {enr.history?.at(-1)?.note || ''} · {fmtSchoolTime(enr.history?.at(-1)?.at)}
                        </div>
                        {enr.status === 'active' && (
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-extrabold">
                            <a href={`#/teacher/activity/${enr.studentId}`} className="inline-flex items-center gap-1 text-[var(--primary-ink)] hover:underline">
                              <Activity size={13} /> Әрекеті →
                            </a>
                            <a href={`#/teacher/journal/student/${enr.studentId}`} className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                              <BookOpen size={13} /> Үлгерімі →
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {enr.status === 'pending' && (
                          <>
                            <button type="button" className="btn btn-sm bg-emerald-600 text-white" disabled={busy} onClick={() => doMembership(enr.id, 'accept')}>
                              <Check size={14} /> Қабылдау
                            </button>
                            <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => doMembership(enr.id, 'decline')}>
                              Бас тарту
                            </button>
                          </>
                        )}
                        {enr.status === 'active' && (
                          <>
                            <select
                              aria-label="Басқа сыныпқа ауыстыру"
                              defaultValue=""
                              className="input bg-white text-xs font-bold min-h-[36px] py-1 px-2.5 w-auto"
                              onChange={e => { if (e.target.value) doMove(enr.id, e.target.value); e.target.value = '' }}
                            >
                              <option value="">Ауыстыру…</option>
                              {(rosterData?.classes || []).filter(c => c.id !== enr.classId).map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                            <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => doRemove(enr, false)} title="Тізімнен шығару">
                              <Trash2 size={14} /> Шығару
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                <ShieldCheck size={15} className="shrink-0" />
                <span>Сыныптан шығару оқушы аккаунтын өшірмейді және баға тарихын сақтайды.</span>
              </div>
            </SectionBlock>
          </div>

          {/* 2. Сындарлы хабарлама / Мақтау / Еске салу жіберу */}
          <div className="lg:col-span-5">
            <SectionBlock
              title="Сыныпқа немесе оқушыға хабарлама"
              subtitle="Таңдалған сынып оқушыларына сындарлы еске салу немесе мақтау жіберіңіз"
              icon={<Bell size={20} />}
            >
              <div className="space-y-3.5">
                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Санат
                  <select className="input bg-white text-sm" value={noticeCat} onChange={e => setNoticeCat(e.target.value)}>
                    <option value="reminders">Еске салу (сындарлы)</option>
                    <option value="praise">Тапсырма бойынша мақтау</option>
                    <option value="assignments">Тапсырма хабарламасы</option>
                    <option value="class_activity">Сынып белсенділігі</option>
                  </select>
                </label>

                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Алушы
                  <select className="input bg-white text-sm" value={noticeTargetStu} onChange={e => setNoticeTargetStu(e.target.value)}>
                    <option value="">Бүкіл белсенді сынып ({activeMembers.length} оқушы)</option>
                    {activeMembers.map(m => <option key={m.studentId} value={m.studentId}>Тек {m.studentName} (жеке)</option>)}
                  </select>
                </label>

                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Тақырып
                  <input className="input bg-white text-sm" value={noticeTitle} onChange={e => setNoticeTitle(e.target.value)} placeholder="Мысалы: for циклі практикасын тапсыруды еске саламын" />
                </label>

                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Сындарлы мәтін
                  <textarea className="input bg-white text-sm min-h-[96px] py-2.5" rows={3} value={noticeText} onChange={e => setNoticeText(e.target.value)} placeholder="Жұмысыңды мерзіміне дейін аяқтап жіберуге болады — қиындық болса Ayala көмекшісін аш!" />
                </label>

                <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={sendNotice}>
                  <Send size={15} /> Хабарлама жіберу
                </button>
              </div>
            </SectionBlock>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* 1. Жаңа тапсырма құру */}
          <div className="lg:col-span-5">
            <SectionBlock
              title="ҚМЖ бойынша жаңа тапсырма"
              subtitle="Жоба ретінде сақтаңыз немесе бірден сыныпқа жариялаңыз"
              icon={<Plus size={20} />}
            >
              <div className="space-y-3.5">
                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Негізгі сабақ (Қосымша Д)
                  <select className="input bg-white text-sm" value={lessonId} onChange={e => setLessonId(e.target.value)}>
                    <option value="g2-internet">D1 · 2-сынып · Интернеттегі қауіпсіздік</option>
                    <option value="g3-netiquette">D2 · 3-сынып · Желілік этикет</option>
                    <option value="g6-ai-ethics">D3 · 6-сынып · ЖИ этикасы</option>
                    <option value="g8-for">D4 · 8-сынып · for циклі</option>
                    <option value="g10-sort-algos">D5 · 10-сынып · Сұрыптау алгоритмдері</option>
                    <option value="g11-ml">D6 · 11-сынып · Машиналық оқыту (k-NN)</option>
                  </select>
                </label>

                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Тапсырма атауы
                  <input className="input bg-white text-sm" value={title} onChange={e => setTitle(e.target.value)} placeholder="Мысалы: range() қадамдары бойынша 2 есеп" />
                </label>

                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Нұсқаулық
                  <textarea className="input bg-white text-sm min-h-[96px] py-2.5" rows={3} value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="Оқушыға нақты нұсқаулық пен тексеру критерийі…" />
                </label>

                <label className="grid gap-1 text-xs font-extrabold text-[var(--muted)]">
                  Тапсыру мерзімі (Asia/Almaty)
                  <input className="input bg-white text-sm" type="datetime-local" value={dueDate} onChange={e => setDueDate(e.target.value)} />
                </label>

                <label className="inline-flex items-center gap-2 text-sm font-bold text-[var(--ink)] cursor-pointer">
                  <input type="checkbox" checked={allowResub} onChange={e => setAllowResub(e.target.checked)} />
                  <span>Қайта тапсыруға рұқсат беру</span>
                </label>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" className="btn btn-soft flex-1" disabled={busy} onClick={() => createAsg('draft')}>Жоба сақтау</button>
                  <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => createAsg('published')}>
                    <Send size={15} /> Жариялау
                  </button>
                </div>
              </div>
            </SectionBlock>
          </div>

          {/* 2. Тапсырмалар тізімі */}
          <div className="lg:col-span-7">
            <SectionBlock
              title={`Сынып тапсырмалары (${asgs.length})`}
              subtitle="Нұсқалау, көшіру, басып шығару және баға журналына өту"
              icon={<ClipboardList size={20} />}
            >
              <div className="space-y-3">
                {asgs.map(a => {
                  const stTone = a.status === 'published' ? 'emerald' : a.status === 'draft' ? 'amber' : 'slate'
                  const stLabel = a.status === 'published' ? 'Жарияланды' : a.status === 'draft' ? 'Жоба (жабық)' : 'Мұрағат'
                  return (
                    <article
                      key={a.id}
                      data-asg-id={a.id}
                      className={`p-4 rounded-2xl border space-y-2 ${
                        a.status === 'published'
                          ? 'bg-[#F4FDF7] border-emerald-200'
                          : a.status === 'archived'
                            ? 'bg-slate-50 border-slate-200 opacity-80'
                            : 'bg-[var(--surface-raised)] border-[var(--border)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusPill tone="blue">{a.lessonCode} · Рев. #{a.revision}</StatusPill>
                          <StatusPill tone={stTone}>{stLabel}</StatusPill>
                        </div>
                        <small className="text-xs font-bold text-[var(--muted)]">Мерзім: {fmtSchoolTime(a.dueAt)}</small>
                      </div>

                      <h4 className="text-[16px] font-extrabold text-[var(--ink)] m-0">{a.title}</h4>
                      <p className="text-sm text-[var(--ink-2)] m-0 leading-relaxed">{a.instructions}</p>
                      <div className="text-xs font-bold text-[var(--muted)]">
                        ОМ: {(a.objectiveCodes || []).join(', ')} · Тапсырды: {a.submissionsCount}
                      </div>

                      {editingAsg?.id === a.id ? (
                        <div className="pt-2 space-y-2 border-t border-[var(--border)]">
                          <input className="input bg-white text-sm" value={editingAsg.title} onChange={e => setEditingAsg({ ...editingAsg, title: e.target.value })} />
                          <textarea className="input bg-white text-sm py-2" rows={2} value={editingAsg.instructions} onChange={e => setEditingAsg({ ...editingAsg, instructions: e.target.value })} />
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => actAsg(a.id, 'edit', { title: editingAsg.title, instructions: editingAsg.instructions })}>
                              Сақтау (рев. #{a.revision + 1})
                            </button>
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditingAsg(null)}>Жабу</button>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-[var(--border)] flex flex-wrap gap-1.5">
                          {a.status === 'draft' && (
                            <button type="button" className="btn btn-sm bg-emerald-600 text-white" disabled={busy} onClick={() => actAsg(a.id, 'publish')}>
                              Жариялау
                            </button>
                          )}
                          {a.status !== 'archived' && (
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditingAsg({ id: a.id, title: a.title, instructions: a.instructions })}>
                              <Edit3 size={13} /> Өзгерту
                            </button>
                          )}
                          <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => actAsg(a.id, 'copy')}>
                            <Copy size={13} /> Көшіру
                          </button>
                          <button type="button" className="btn btn-soft btn-sm" onClick={() => openPrintableAssignmentSheet(a)}>
                            <Printer size={13} /> Парақ
                          </button>
                          {a.status !== 'archived' ? (
                            <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => actAsg(a.id, 'archive')}>
                              <Archive size={13} /> Мұрағат
                            </button>
                          ) : (
                            <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => actAsg(a.id, 'restore')}>
                              <RotateCcw size={13} /> Қалпына келтіру
                            </button>
                          )}
                          <a className="btn btn-soft btn-sm ml-auto" href="#/teacher/journal">
                            <ArrowRightLeft size={13} /> Журнал
                          </a>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </SectionBlock>
          </div>
        </div>
      )}
    </section>
  )
}
