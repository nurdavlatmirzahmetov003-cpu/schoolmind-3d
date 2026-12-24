// 08-кезең: 4 рөлге арналған серверлік «Оқушы белсенділігі» (Student Activity) беті.
// Деректерді барынша азайту, көріну бақылауы, анонимді < 5 қорғанысы және рөлдік шекаралар сақталған.
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, AlertTriangle, BarChart3, BookOpen, CalendarClock, CheckCircle2, Clock,
  EyeOff, Heart, HelpCircle, Lock, MessageSquareHeart, Monitor, RefreshCw, Send,
  ShieldCheck, Sparkles, Tag, Users, X, ChevronLeft, ChevronRight, User,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime } from '../lib/fx'
import { activityApi, fmtSchoolTime } from '../lib/activityApi'
import { hubApi } from '../lib/hubApi'
import { SectionBlock, StatCard, StatusPill } from './AyalaDashboardKit'

const RANGES = [
  { id: 'today', label: 'Бүгін' },
  { id: 'week', label: 'Осы апта' },
  { id: 'term', label: 'Тоқсан' },
]

const MOOD_OPTS = [
  { id: 'joy', label: 'Қуанышты', icon: '😊' },
  { id: 'calm', label: 'Сабырлы', icon: '😌' },
  { id: 'curious', label: 'Қызығушылықпен', icon: '🧐' },
  { id: 'tired', label: 'Шаршаңқы', icon: '😴' },
  { id: 'anxious', label: 'Уайымды', icon: '😟' },
]

export default function RoleActivityView({ role = 'student', compact = false, initialStudentId = '' }) {
  const { s, toast } = useApp()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  const [range, setRange] = useState('term')
  const [classId, setClassId] = useState(role === 'teacher' && !initialStudentId ? 'cls-8a' : 'all')
  const [studentId, setStudentId] = useState(initialStudentId || '')

  useEffect(() => {
    if (initialStudentId && initialStudentId !== studentId) {
      setStudentId(initialStudentId)
      setClassId('all')
    } else if (!initialStudentId && studentId && role !== 'parent') {
      setStudentId('')
    }
  }, [initialStudentId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Оқушының көңіл күй және үзінді бөлісу формалары
  const [shareMood, setShareMood] = useState('calm')
  const [shareMoodNote, setShareMoodNote] = useState('')
  const [shareMoodTo, setShareMoodTo] = useState({ teacher: true, parent: true })
  const [excerptText, setExcerptText] = useState('')
  const [excerptTagId, setExcerptTagId] = useState('tag-d4-range-end')
  const [excerptTo, setExcerptTo] = useState({ teacher: true, parent: false })

  // Ата-ананың мақтау формасы
  const [praiseText, setPraiseText] = useState('')
  const [busy, setBusy] = useState(false)

  // Тақырып тегін нақтылау күйі
  const [reviewingTagId, setReviewingTagId] = useState('')
  const [newTagId, setNewTagId] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const qs = new URLSearchParams({ range })
      if ((role === 'teacher' || role === 'admin') && classId && classId !== 'all') qs.set('classId', classId)
      if (studentId) qs.set('studentId', studentId)
      const res = await activityApi(`/api/activity/overview?${qs.toString()}`, null, {
        profile: s.profile,
        roleOverride: role,
      })
      setData(res)
      if (role === 'parent' && !studentId && res.linkedChildren?.length) {
        setStudentId(res.linkedChildren[0].studentId)
      }
    } catch (e) {
      setErr(e.message || 'Белсенділік деректерін жүктеу мүмкін болмады')
    } finally {
      setLoading(false)
    }
  }, [range, classId, studentId, role, s.profile])

  useEffect(() => { load() }, [load])

  const studentsInSelectedClass = useMemo(() => {
    if (!data?.classes?.length) return []
    const cls = classId !== 'all' ? data.classes.filter(c => c.id === classId) : data.classes
    const m = new Map()
    for (const c of cls) {
      for (const st of c.roster || []) {
        if (!m.has(st.id)) m.set(st.id, { ...st, className: c.name })
      }
    }
    return Array.from(m.values())
  }, [data, classId])

  const activeStudentObj = useMemo(() => {
    const id = initialStudentId || studentId
    if (!id || !data?.classes?.length) return null
    for (const c of data.classes) {
      const found = (c.roster || []).find(st => st.id === id)
      if (found) return { ...found, className: c.name }
    }
    return null
  }, [data, initialStudentId, studentId])

  const submitSharedCheckin = async () => {
    const recips = Object.entries(shareMoodTo).filter(([, on]) => on).map(([k]) => k)
    if (!recips.length) { toast?.('Кемінде бір алушыны таңда', '⚠️', 'error'); return }
    setBusy(true)
    try {
      await activityApi('/api/activity/mood', {
        mood: shareMood,
        mode: 'shared',
        shortNote: shareMoodNote,
        sharedWith: recips,
      }, { profile: s.profile, roleOverride: 'student' })
      setShareMoodNote('')
      chime('ok')
      toast?.('Таңдалған алушылармен көңіл күй тексерісі бөлісілді', '✅', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally { setBusy(false) }
  }

  const submitPrivateMood = async (moodId) => {
    setBusy(true)
    try {
      await activityApi('/api/activity/mood', {
        mood: moodId,
        mode: 'private',
      }, { profile: s.profile, roleOverride: 'student' })
      uiSound('tap')
      toast?.('Жеке көңіл күйің сақталды (басқа рөлдерге көрінбейді)', '🔒', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally { setBusy(false) }
  }

  const submitSharedExcerpt = async () => {
    const recips = Object.entries(excerptTo).filter(([, on]) => on).map(([k]) => k)
    if (excerptText.trim().length < 5) { toast?.('Сұрақ үзіндісін жаз (кемінде 5 таңба)', '⚠️', 'error'); return }
    if (!recips.length) { toast?.('Алушыны таңда', '⚠️', 'error'); return }
    setBusy(true)
    try {
      await activityApi('/api/activity/share', {
        kind: 'excerpt',
        action: 'share',
        tagId: excerptTagId,
        excerpt: excerptText.trim(),
        sharedWith: recips,
      }, { profile: s.profile, roleOverride: 'student' })
      setExcerptText('')
      chime('ok')
      toast?.('Академиялық сұрақ үзіндісі рұқсатпен бөлісілді', '✅', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally { setBusy(false) }
  }

  const withdrawShare = async (kind, id) => {
    setBusy(true)
    try {
      await activityApi('/api/activity/share', { kind, action: 'withdraw', id }, { profile: s.profile, roleOverride: 'student' })
      uiSound('tap')
      toast?.('Бөлісу тоқтатылды — басқа рөлдер енді көрмейді', '🔒', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally { setBusy(false) }
  }

  const submitTagReview = async (helperEventId) => {
    if (!newTagId) return
    setBusy(true)
    try {
      await activityApi('/api/activity/tag-review', { helperEventId, newTagId }, { profile: s.profile, roleOverride: role })
      setReviewingTagId('')
      uiSound('tap')
      toast?.('Оқу тақырыбының тегі нақтыланды', '✅', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally { setBusy(false) }
  }

  const submitPraise = async () => {
    const targetStu = studentId || data?.linkedChildren?.[0]?.studentId
    if (!targetStu || praiseText.trim().length < 3) {
      toast?.('Қысқа қолдау немесе мақтау жазыңыз', '⚠️', 'error')
      return
    }
    setBusy(true)
    try {
      await activityApi('/api/activity/praise', { studentId: targetStu, message: praiseText.trim() }, { profile: s.profile, roleOverride: 'parent' })
      await hubApi('/api/notifications/send', {
        category: 'praise',
        recipientStudentId: targetStu,
        title: 'Отбасылық мақтау және қолдау 🌟',
        preview: praiseText.trim(),
        href: '#/activity',
      }, { profile: s.profile, roleOverride: 'parent' }).catch(() => {})
      setPraiseText('')
      chime('ok')
      toast?.('Мақтау хабарламасы балаңызға жіберілді!', '🌟', 'success')
      load()
    } catch (e) {
      toast?.(e.message, '⚠️', 'error')
    } finally { setBusy(false) }
  }

  const headerMeta = {
    student: {
      eye: 'МЕНІҢ ОҚУ ІЗІМ ЖӘНЕ КӨРІНУ БАҚЫЛАУЫ',
      title: 'Оқу белсенділігім',
      sub: 'Қай әрекетің сақталғанын, қорытынды қалай құрылатынын және мұғалім мен ата-анаға не көрінетінін өзің басқар.',
    },
    teacher: {
      eye: 'МҰҒАЛІМ АНАЛИТИКАСЫ · ОҚУ БЕЛСЕНДІЛІГІ',
      title: activeStudentObj ? `${activeStudentObj.name} — жеке белсенділік хронологиясы` : 'Оқушы әрекеті және қиын тақырыптар',
      sub: 'Сервер растаған оқу оқиғалары, бағдарламалық сұрақ тегтері және нақты дәлелге сүйенген қиын тақырыптар.',
    },
    parent: {
      eye: 'АТА-АНА ШОЛУЫ · БАЛАНЫҢ ОҚУ БЕЛСЕНДІЛІГІ',
      title: 'Баланың оқу белсенділігі',
      sub: 'Расталған балаңыздың сабаққа қатысуы, тапсырма орындауы, мерзімдері және рұқсатпен бөлісілген хабарламалары.',
    },
    admin: {
      eye: 'МЕКТЕП ОПЕРАЦИЯЛАРЫ · БЕЛСЕНДІЛІК АУДИТІ',
      title: activeStudentObj ? `${activeStudentObj.name} — жеке белсенділік хронологиясы` : 'Мектеп бойынша оқушы әрекеті',
      sub: 'Сыныптар бойынша расталған академиялық белсенділік және деректерді барынша азайту бақылауы.',
    },
  }[role] || {}

  const maxLessonEvents = Math.max(1, ...(data?.statistics?.byLesson || []).map(x => x.events + x.hints))

  return (
    <section className="space-y-5" aria-label={headerMeta.title}>
      {/* Жоғарғы тақырып пен уақыт белдеуі */}
      {!compact && (
        <div className="bg-white border border-[var(--border)] rounded-[24px] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <StatusPill tone="blue">{headerMeta.eye}</StatusPill>
            <h2 className="text-xl font-extrabold text-[var(--ink)] m-0">{headerMeta.title}</h2>
            <p className="text-[14px] text-[var(--muted)] font-medium m-0 max-w-2xl">{headerMeta.sub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <StatusPill tone="slate" icon={<Clock size={13} />}>{data?.timezone || 'Asia/Almaty'} (UTC+5)</StatusPill>
            {role === 'teacher' && (
              <a className="btn btn-primary btn-sm" href="#/teacher/live">
                <Monitor size={14} /> Тірі бөлме / Проектор
              </a>
            )}
            <button type="button" className="btn btn-soft btn-sm" onClick={load} aria-label="Жаңарту">
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Жеке оқушы хронологиясы режимінің навигациясы */}
      {initialStudentId && (role === 'teacher' || role === 'admin') && (
        <div className="bg-[#EAF6FF] border border-[#BAE6FD] rounded-[20px] p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <a href={`#/${role}/activity`} className="btn btn-soft btn-sm">
              <ChevronLeft size={15} /> Барлық оқушылар
            </a>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-white grid place-items-center text-[var(--primary)] border border-[#BAE6FD]">
                <User size={16} />
              </span>
              <div>
                <b className="text-sm font-extrabold text-[var(--ink)] block leading-tight">
                  {activeStudentObj?.name || initialStudentId}
                </b>
                <small className="text-xs font-semibold text-[var(--primary-ink)]">
                  {activeStudentObj?.className || 'Жеке оқушы хронологиясы'}
                </small>
              </div>
            </div>
          </div>
          {role === 'teacher' && (
            <a href={`#/teacher/journal/student/${initialStudentId}`} className="btn btn-primary btn-sm">
              Оқушының үлгерімі <ChevronRight size={15} />
            </a>
          )}
        </div>
      )}

      {/* Деректерді барынша азайту және әкімші/ие шекарасы */}
      <div className="status-banner ok">
        <ShieldCheck size={17} className="shrink-0" />
        <span>{data?.dataMinimizationNotice || 'Тек нақты оқу әрекеттері сақталады; беттің бос ашық тұру уақыты мен жеке чаттар кірмейді.'}</span>
      </div>
      {data?.ownerBoundaryNotice && (
        <div className="status-banner info">
          <Lock size={16} className="shrink-0" />
          <span>{data.ownerBoundaryNotice}</span>
        </div>
      )}

      {/* Ата-ана: кері қайтарылған байланыс немесе расталған бала таңдау */}
      {role === 'parent' && data?.revokedParentNotice && (
        <div role="alert" className="status-banner err"><Lock size={16} />{data.revokedParentNotice}</div>
      )}
      {role === 'parent' && (data?.linkedChildren?.length || 0) > 0 && (
        <div className="bg-white border border-[var(--border)] rounded-[20px] p-3.5 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--muted)]">
            <Users size={15} className="text-[var(--primary)]" /> Расталған бала:
          </span>
          <div className="flex flex-wrap gap-2">
            {data.linkedChildren.map(ch => {
              const on = studentId === ch.studentId
              return (
                <button
                  key={ch.studentId}
                  type="button"
                  className={`min-h-[38px] px-4 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                    on ? 'text-white border-transparent shadow-xs' : 'bg-[var(--surface-raised)] text-[var(--ink)] border-[var(--border)]'
                  }`}
                  style={on ? { background: 'var(--ayala-grad)' } : undefined}
                  onClick={() => { uiSound('tap'); setStudentId(ch.studentId) }}
                >
                  {ch.studentName}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Уақыт аралығы және мұғалім/әкімші сынып-оқушы сүзгісі */}
      <div className="bg-white border border-[var(--border)] rounded-[20px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Уақыт аралығы">
          {RANGES.map(r => {
            const on = range === r.id
            return (
              <button
                key={r.id}
                type="button"
                className={`min-h-[38px] px-4 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                  on ? 'text-white border-transparent shadow-xs' : 'bg-[var(--surface-raised)] text-[var(--ink)] border-[var(--border)]'
                }`}
                style={on ? { background: 'var(--ayala-grad)' } : undefined}
                onClick={() => { uiSound('tap'); setRange(r.id) }}
              >
                {r.label}
              </button>
            )
          })}
        </div>

        {(role === 'teacher' || role === 'admin') && (
          <div className="flex flex-wrap gap-2">
            <select
              className="input bg-white text-sm w-auto min-w-[160px]"
              value={classId}
              onChange={e => { setClassId(e.target.value); setStudentId('') }}
              aria-label="Сынып"
            >
              <option value="all">Барлық сыныптар</option>
              {(data?.classes || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select
              className="input bg-white text-sm w-auto min-w-[200px]"
              value={studentId}
              onChange={e => setStudentId(e.target.value)}
              aria-label="Оқушы"
            >
              <option value="">Барлық оқушылар</option>
              {studentsInSelectedClass.map(st => <option key={st.id} value={st.id}>{st.name} ({st.className})</option>)}
            </select>
          </div>
        )}
      </div>

      {err && <div role="alert" className="status-banner err"><AlertTriangle size={16} />{err}</div>}

      {/* Мұғалім/Әкімші үшін: Жеке хронологияны бір батырмамен ашатын оқушылар тізімі */}
      {(role === 'teacher' || role === 'admin') && !initialStudentId && studentsInSelectedClass.length > 0 && !compact && (
        <SectionBlock
          title="Оқушылар тізімі — жеке хронологияны ашу"
          subtitle="Әр оқушының кіру тарихы, сабақ кезеңдері, тапсырулары және рұқсатпен бөлісілген жазбалары бөлек бетте"
          icon={<Users size={20} />}
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {studentsInSelectedClass.map(st => (
              <a
                key={st.id}
                href={`#/${role}/activity/${st.id}`}
                onClick={() => uiSound('tap')}
                className="group p-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] hover:bg-[#EAF6FF] hover:border-[var(--primary)] transition flex items-center justify-between gap-3 no-underline text-[var(--ink)]"
              >
                <div className="min-w-0">
                  <b className="text-sm font-extrabold block truncate">{st.name}</b>
                  <small className="text-xs font-semibold text-[var(--muted)]">{st.className}</small>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--primary-ink)] shrink-0">
                  Хронология <ChevronRight size={14} className="transition group-hover:translate-x-0.5" />
                </span>
              </a>
            ))}
          </div>
        </SectionBlock>
      )}

      {/* 1. Қатысу және негізгі көрсеткіштер */}
      {data && !data.revokedParentNotice && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <StatCard
              label="Соңғы белсенділік"
              value={fmtSchoolTime(data.presence?.lastActiveAt)}
              sub={data.presence?.lastEventLabel || 'Белсенді оқиға'}
              tone="blue"
            />
            <StatCard
              label="Бүгін сабаққа қосылды"
              value={`${data.presence?.joinedTodayCount || 0}`}
              sub={data.presence?.joinedTodayTopics?.[0] || 'Бүгін тірі қосылу жоқ'}
              tone="violet"
            />
            <StatCard
              label="Орындау көрсеткіші"
              value={data.statistics?.completionRate !== null ? `${data.statistics.completionRate}%` : '—'}
              sub={`Тапсырылды: ${data.statistics?.submittedCount || 0} / ${data.statistics?.assignedCount || 0}`}
              tone="emerald"
            />
            <StatCard
              label="Меңгеру бағыты"
              value={data.statistics?.avgPublished !== null ? `${data.statistics.avgPublished}/7` : '—'}
              sub={data.statistics?.masteryDirection || 'Дәлел негізінде'}
              tone="amber"
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-5 items-start">
            {/* 2. Нақты уақыт хронологиясы */}
            <SectionBlock
              title="Оқу әрекеттерінің хронологиясы"
              subtitle={data.presence?.attendanceNote || ''}
              icon={<Activity size={19} />}
            >
              {loading ? (
                <p className="text-center py-4 text-sm font-bold text-[var(--muted)] m-0">Жүктелуде…</p>
              ) : !data.timeline?.length ? (
                <p className="text-center py-4 text-sm font-bold text-[var(--muted)] m-0">Таңдалған аралықта расталған оқу оқиғасы жоқ.</p>
              ) : (
                <ul className="m-0 pl-0 list-none space-y-2">
                  {data.timeline.slice(0, compact ? 5 : 12).map(ev => (
                    <li key={ev.id} className="p-3 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <b className="font-extrabold text-[var(--ink)]">{ev.eventLabel}</b>
                        <time className="text-xs font-bold text-[var(--muted)] shrink-0">{fmtSchoolTime(ev.at)}</time>
                      </div>
                      <span className="block text-xs font-medium text-[var(--ink-2)]">
                        {ev.lessonCode ? `${ev.lessonCode} · ` : ''}{ev.topic}
                        {ev.meta?.resource ? ` · ${ev.meta.resource}` : ''}
                        {ev.meta?.tool ? ` · ${ev.meta.tool}` : ''}
                        {ev.meta?.receiptId ? ` · Растама: ${ev.meta.receiptId}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionBlock>

            {/* 3. Қиын тақырыптар (нақты академиялық дәлелмен) */}
            <SectionBlock
              title="Қиын тақырыптар (дәлел негізінде)"
              subtitle="Жарияланған рубрика нәтижесі мен сұралған бағдарламалық бағыттарға негізделеді"
              icon={<Sparkles size={19} />}
            >
              {!data.difficultTopics?.length ? (
                <p className="text-center py-4 text-sm font-bold text-[var(--muted)] m-0">Дәлел жеткіліксіз — әзірге қиындық белгісі тіркелмеген.</p>
              ) : (
                <div className="space-y-3">
                  {data.difficultTopics.slice(0, 5).map(d => (
                    <div
                      key={d.key}
                      className={`p-3.5 rounded-2xl border space-y-1.5 ${
                        d.status === 'needs_attention'
                          ? 'bg-amber-50/80 border-amber-200'
                          : 'bg-[var(--surface-raised)] border-[var(--border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <b className="font-extrabold text-[var(--ink)]">{d.topic}</b>
                        <StatusPill tone={d.status === 'needs_attention' ? 'amber' : 'slate'}>
                          {d.statusLabel} ({d.signalCount})
                        </StatusPill>
                      </div>
                      <small className="block text-xs font-bold text-[var(--muted)]">ОМ {d.objectiveCode} · Аралық: {d.rangeLabel}</small>
                      <ul className="m-0 pl-4 space-y-0.5 text-xs text-[var(--ink-2)]">
                        {d.evidenceItems.slice(0, 3).map((it, idx) => <li key={idx}>{it}</li>)}
                      </ul>
                      {d.nextAction && (
                        <a className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--primary-ink)] hover:underline pt-1" href={d.nextAction.href}>
                          <BookOpen size={13} /> {d.nextAction.label} →
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SectionBlock>

            {/* 4. Көңіл күй және рұқсатпен бөлісу */}
            <SectionBlock
              title="Көңіл күй және көріну шегі"
              subtitle={`Күйі: ${data.moodSummary?.statusExplanation || ''}`}
              icon={<Heart size={19} />}
            >
              {role === 'student' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] space-y-2.5">
                    <b className="text-xs font-extrabold text-[var(--ink)] block">🔒 Менің жеке көңіл күйім (басқа рөлдерге КӨРІНБЕЙДІ):</b>
                    <div className="flex flex-wrap gap-2">
                      {MOOD_OPTS.map(m => (
                        <button key={m.id} type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => submitPrivateMood(m.id)}>
                          {m.icon} {m.label}
                        </button>
                      ))}
                    </div>
                    {(data.moodSummary?.privateMoods?.length || 0) > 0 && (
                      <small className="block text-xs text-[var(--muted)]">
                        Соңғы жеке белгілеу: <b>{data.moodSummary.privateMoods[0].moodLabel}</b> ({fmtSchoolTime(data.moodSummary.privateMoods[0].at)})
                      </small>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                    <b className="text-xs font-extrabold text-emerald-950 block">🤝 Бөлек тексерісті рұқсатпен бөлісу:</b>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <select className="input bg-white text-sm" value={shareMood} onChange={e => setShareMood(e.target.value)} aria-label="Көңіл күй">
                        {MOOD_OPTS.map(m => <option key={m.id} value={m.id}>{m.icon} {m.label}</option>)}
                      </select>
                      <input className="input bg-white text-sm" value={shareMoodNote} onChange={e => setShareMoodNote(e.target.value)} placeholder="Қысқа хабарлама (міндетті емес)…" />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={shareMoodTo.teacher} onChange={e => setShareMoodTo(p => ({ ...p, teacher: e.target.checked }))} /> Мұғалімге</label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={shareMoodTo.parent} onChange={e => setShareMoodTo(p => ({ ...p, parent: e.target.checked }))} /> Ата-анаға</label>
                      <button type="button" className="btn btn-primary btn-sm ml-auto" disabled={busy} onClick={submitSharedCheckin}><Send size={13} /> Бөлісу</button>
                    </div>
                  </div>
                </div>
              )}

              {data.moodSummary?.classAnonymousMood && (
                <div className={`p-3.5 rounded-2xl border space-y-2 ${
                  data.moodSummary.classAnonymousMood.suppressed ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#EFF6FF] border-[#BFDBFE]'
                }`}>
                  <b className="text-xs font-extrabold text-[var(--ink)] block">Сыныптың анонимді көңіл күй жиынтығы</b>
                  <small className="block text-xs">{data.moodSummary.classAnonymousMood.note}</small>
                  {!data.moodSummary.classAnonymousMood.suppressed && (
                    <div className="flex flex-wrap gap-1.5">
                      {data.moodSummary.classAnonymousMood.counts.map(c => (
                        <StatusPill key={c.mood} tone="blue">{c.label}: {c.count}</StatusPill>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <small className="text-xs font-extrabold text-[var(--muted)] block">Рұқсатпен бөлісілген тексерістер:</small>
                {!data.moodSummary?.sharedCheckins?.length ? (
                  <p className="p-3 rounded-xl bg-[var(--surface-raised)] text-xs font-semibold text-[var(--muted)] flex items-center gap-2 m-0">
                    <EyeOff size={14} className="shrink-0" /> Бөлісілген атаулы көңіл күй хабарламасы жоқ (жеке дерек жасырылған).
                  </p>
                ) : (
                  data.moodSummary.sharedCheckins.map(sc => (
                    <div
                      key={sc.id}
                      className={`p-3 rounded-2xl border flex items-start justify-between gap-3 text-xs ${
                        sc.withdrawnAt ? 'bg-slate-100 border-slate-200 opacity-60' : 'bg-[var(--surface-raised)] border-[var(--border)]'
                      }`}
                    >
                      <div className="space-y-1">
                        <b>{sc.moodLabel}</b> · <span className="text-[var(--muted)]">{sc.stateLabel} · {fmtSchoolTime(sc.at)}</span>
                        {sc.shortNote && <p className="m-0 text-sm text-[var(--ink)]">«{sc.shortNote}»</p>}
                        {role === 'student' && <small className="block text-[var(--muted)]">Көрінеді: {sc.sharedWith.map(r => r === 'teacher' ? 'Мұғалім' : 'Ата-ана').join(', ')}</small>}
                      </div>
                      {role === 'student' && !sc.withdrawnAt && (
                        <button type="button" className="btn btn-soft btn-sm shrink-0" disabled={busy} onClick={() => withdrawShare('checkin', sc.id)}>
                          <X size={12} /> Тоқтату
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </SectionBlock>

            {/* 5. Көмекші боттар: бағдарламалық тақырып тегтері */}
            <SectionBlock
              title="Көмекші боттар · Тақырып тегтері"
              subtitle={data.helperSummary?.privacyNote || ''}
              icon={<HelpCircle size={19} />}
            >
              {(data.helperSummary?.topicTags?.length || 0) === 0 ? (
                <p className="p-3 rounded-xl bg-[var(--surface-raised)] text-xs font-semibold text-[var(--muted)] m-0">
                  Таңдалған аралықта оқу бағыттары сұралмаған.
                </p>
              ) : (
                <ul className="m-0 pl-0 list-none space-y-2">
                  {data.helperSummary.topicTags.map(t => (
                    <li key={t.id} className="p-3 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <Tag size={12} className="text-[var(--primary)]" />
                          <b className="text-sm font-extrabold text-[var(--ink)]">{t.tagLabel}</b>
                          <StatusPill tone="blue">{t.hintLevel}-деңгей</StatusPill>
                          {t.aiSuggested && <StatusPill tone="amber">Ұсынылған тақырып</StatusPill>}
                        </div>
                        <small className="block text-xs text-[var(--muted)]">
                          ОМ {t.objectiveCode} · {fmtSchoolTime(t.at)}{t.reviewedBy ? ` · Нақтылаған: ${t.reviewedBy}` : ''}
                        </small>
                      </div>

                      {(role === 'student' || role === 'teacher') && (
                        reviewingTagId === t.id ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <select className="input bg-white text-xs py-1 px-2 min-h-[34px] w-auto" value={newTagId} onChange={e => setNewTagId(e.target.value)} aria-label="Дұрыс тақырып">
                              {(data.helperSummary.permittedTags || []).map(pt => (
                                <option key={pt.id} value={pt.id}>{pt.label}</option>
                              ))}
                            </select>
                            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => submitTagReview(t.id)}>Сақтау</button>
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => setReviewingTagId('')}>×</button>
                          </div>
                        ) : (
                          <button type="button" className="btn btn-soft btn-sm" onClick={() => { setReviewingTagId(t.id); setNewTagId(t.tagId) }}>
                            Тегті нақтылау
                          </button>
                        )
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <div className="space-y-2 pt-1">
                <small className="text-xs font-extrabold text-[var(--muted)] block">Рұқсатпен бөлісілген академиялық сұрақ үзінділері:</small>
                {!data.helperSummary?.sharedExcerpts?.length ? (
                  <p className="p-3 rounded-xl bg-[var(--surface-raised)] text-xs font-semibold text-[var(--muted)] m-0">Бөлісілген сұрақ үзіндісі жоқ.</p>
                ) : (
                  data.helperSummary.sharedExcerpts.map(ex => (
                    <div
                      key={ex.id}
                      className={`p-3 rounded-2xl border flex items-start justify-between gap-3 text-xs ${
                        ex.withdrawnAt ? 'bg-slate-100 border-slate-200 opacity-60' : 'bg-[var(--surface-raised)] border-[var(--border)]'
                      }`}
                    >
                      <div className="space-y-1">
                        <small className="text-[var(--muted)]"><b>{ex.tagLabel}</b> · {fmtSchoolTime(ex.at)}</small>
                        <p className="m-0 text-sm text-[var(--ink)]">«{ex.excerpt}»</p>
                      </div>
                      {role === 'student' && !ex.withdrawnAt && (
                        <button type="button" className="btn btn-soft btn-sm shrink-0" disabled={busy} onClick={() => withdrawShare('excerpt', ex.id)}>
                          <X size={12} /> Жасыру
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {role === 'student' && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                  <b className="text-xs font-extrabold text-emerald-950 block">📤 Нақты бір академиялық сұрақты бөлісу:</b>
                  <select className="input bg-white text-sm" value={excerptTagId} onChange={e => setExcerptTagId(e.target.value)} aria-label="Сабақ тақырыбы">
                    {(data.helperSummary?.permittedTags || []).map(pt => (
                      <option key={pt.id} value={pt.id}>{pt.label}</option>
                    ))}
                  </select>
                  <textarea
                    className="input bg-white text-sm py-2"
                    rows={2}
                    value={excerptText}
                    onChange={e => setExcerptText(e.target.value)}
                    placeholder="Мысалы: range(1, 11) функциясында 11 неге кірмейтінін тағы түсіндірсеңіз?"
                  />
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={excerptTo.teacher} onChange={e => setExcerptTo(p => ({ ...p, teacher: e.target.checked }))} /> Мұғалімге</label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={excerptTo.parent} onChange={e => setExcerptTo(p => ({ ...p, parent: e.target.checked }))} /> Ата-анаға</label>
                    <button type="button" className="btn btn-primary btn-sm ml-auto" disabled={busy} onClick={submitSharedExcerpt}><Send size={13} /> Үзіндіні бөлісу</button>
                  </div>
                </div>
              )}
            </SectionBlock>
          </div>

          {/* 6. Сабақтар бойынша белсенділік + мерзімдер + ата-ана мақтауы */}
          <div className="grid lg:grid-cols-2 gap-5 items-start">
            <SectionBlock title="Сабақтар бойынша белсенділік" icon={<BarChart3 size={19} />}>
              {!data.statistics?.byLesson?.length ? (
                <p className="p-3 rounded-xl bg-[var(--surface-raised)] text-xs font-semibold text-[var(--muted)] m-0">Таңдалған аралықта сабақ статистикасы жоқ.</p>
              ) : (
                <div className="space-y-3">
                  {data.statistics.byLesson.map(b => {
                    const tot = b.events + b.hints
                    const pct = Math.round((tot / maxLessonEvents) * 100)
                    return (
                      <div key={b.lessonCode} className="space-y-1">
                        <div className="flex justify-between gap-2 text-xs font-bold">
                          <b className="text-[var(--ink)]">{b.lessonCode} · {b.topic}</b>
                          <span className="text-[var(--muted)] shrink-0">{b.events} оқиға · {b.hints} бағыт</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[#E2EEF8] overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--ayala-grad)' }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              {data.followUp && (
                <a className="btn btn-soft w-full justify-start text-sm mt-2" href={data.followUp.href}>
                  <CheckCircle2 size={16} className="text-[var(--primary)]" />
                  <span><b>{data.followUp.title}:</b> {data.followUp.label} →</span>
                </a>
              )}
            </SectionBlock>

            {(role === 'parent' || role === 'student') && (
              <div id="praise-box">
                <SectionBlock
                  title={role === 'parent' ? 'Мақтау және алдағы мерзімдер' : 'Ата-ана қолдауы мен мерзімдер'}
                  icon={<MessageSquareHeart size={19} />}
                >
                  {(data.upcomingDeadlines?.length || 0) > 0 && (
                    <div className="space-y-1.5">
                      <small className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                        <CalendarClock size={14} /> Алдағы тапсыру мерзімдері:
                      </small>
                      {data.upcomingDeadlines.slice(0, 3).map(dl => (
                        <div key={dl.assignmentId} className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap justify-between gap-2 text-xs">
                          <b className="text-amber-950">{dl.lessonCode} · {dl.lessonTitle}</b>
                          <span className="text-amber-800 font-semibold">Мерзім: {fmtSchoolTime(dl.dueAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {role === 'parent' && (
                    <div className="space-y-2">
                      <textarea
                        className="input bg-white text-sm py-2"
                        rows={2}
                        value={praiseText}
                        onChange={e => setPraiseText(e.target.value)}
                        placeholder="Балаңызға қолдау немесе мақтау сөз жазыңыз…"
                      />
                      <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={submitPraise}>
                        <Send size={14} /> Мақтау жіберу
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    {!(data.parentPraise?.length) ? (
                      <p className="p-3 rounded-xl bg-[var(--surface-raised)] text-xs font-semibold text-[var(--muted)] m-0">Әзірге мақтау хабарламасы жоқ.</p>
                    ) : (
                      data.parentPraise.slice(0, 4).map(p => (
                        <div key={p.id} className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs">
                          <b className="text-emerald-950">{p.parentName}</b> <small className="text-emerald-800">· {fmtSchoolTime(p.at)}</small>
                          <p className="m-0 mt-1 text-sm text-emerald-900">«{p.message}»</p>
                        </div>
                      ))
                    )}
                  </div>
                </SectionBlock>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
