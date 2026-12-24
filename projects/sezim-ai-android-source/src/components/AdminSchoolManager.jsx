// 10-кезең: Әкімшінің мектепті басқару панелі (аккаунттар, сыныптар, импорт тексеруі, хабарландырулар және аудит).
import { useCallback, useEffect, useState } from 'react'
import { Archive, BookOpen, GraduationCap, History, Lock, Megaphone, Send, ShieldCheck, Upload, UserCheck, UserPlus, UserX, Users } from 'lucide-react'
import { useApp } from '../lib/store'
import { chime, uiSound } from '../lib/fx'
import { hubApi } from '../lib/hubApi'
import { fmtSchoolTime } from '../lib/activityApi'
import { SectionBlock, StatCard, StatusPill } from './AyalaDashboardKit'

const ROLE_KK_MINI = { student: 'Оқушы', teacher: 'Мұғалім', parent: 'Ата-ана', admin: 'Әкімші' }
const ANN_ST_KK = { published: 'Жарияланды', draft: 'Жоба', scheduled: 'Жоспарланды', archived: 'Мұрағат' }
const ANN_SC_KK = { all: 'Барлық рөлдер', students: 'Оқушылар', teachers: 'Мұғалімдер', parents: 'Ата-аналар' }

const SCHOOL_CLASSES = [
  { id: 'cls-2a', name: '2 «А» сынып', lessonId: 'g2-internet', lessonLabel: 'D1 · Интернеттегі қауіпсіздік', grade: 2 },
  { id: 'cls-3a', name: '3 «Ә» сынып', lessonId: 'g3-netiquette', lessonLabel: 'D2 · Желілік этикет', grade: 3 },
  { id: 'cls-6b', name: '6 «Б» сынып', lessonId: 'g6-ai-ethics', lessonLabel: 'D3 · ЖИ этикасы', grade: 6 },
  { id: 'cls-8a', name: '8 «А» сынып', lessonId: 'g8-for', lessonLabel: 'D4 · Python for циклі', grade: 8 },
  { id: 'cls-10a', name: '10 «А» сынып', lessonId: 'g10-sort-algos', lessonLabel: 'D5 · Сұрыптау алгоритмдері', grade: 10 },
  { id: 'cls-11a', name: '11 «А» сынып', lessonId: 'g11-ml', lessonLabel: 'D6 · Машиналық оқыту', grade: 11 },
]

export default function AdminSchoolManager({ focusSection = 'school' } = {}) {
  const { s, toast } = useApp()
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)

  // Жаңа синтетикалық аккаунт
  const [accName, setAccName] = useState('')
  const [accEmail, setAccEmail] = useState('')
  const [accRole, setAccRole] = useState('student')
  const [accClass, setAccClass] = useState('cls-8a')

  // Мектеп хабарландыруы
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [annScope, setAnnScope] = useState('all')
  const [annStatus, setAnnStatus] = useState('published')

  // Жаппай CSV импорт алдын ала қарауы
  const [csvText, setCsvText] = useState('Алима Сәбит,alima.demo@ayala.kz,student\nҚайрат Тест,asel.demo@ayala.kz,admin')
  const [importRes, setImportRes] = useState(null)

  const load = useCallback(async () => {
    try {
      const r = await hubApi('/api/school/admin', null, { profile: s.profile, roleOverride: 'admin' })
      setData(r)
    } catch (e) { toast?.(e.message, '⚠️', 'error') }
  }, [s.profile, toast])

  useEffect(() => { load() }, [load])

  const createAcc = async () => {
    setBusy(true)
    try {
      await hubApi('/api/school/admin/accounts', { name: accName, email: accEmail, role: accRole, classId: accClass }, { profile: s.profile, roleOverride: 'admin' })
      setAccName(''); setAccEmail('')
      chime('ok')
      toast?.('Аккаунт тіркелді және аудитке жазылды', '✅', 'success')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const toggleAcc = async (acc) => {
    const next = acc.status === 'active' ? 'suspended' : 'active'
    setBusy(true)
    try {
      await hubApi('/api/school/admin/account-status', { accountId: acc.id, status: next, reason: next === 'suspended' ? 'Әкімшілік шектеу' : 'Қайта белсендірілді' }, { profile: s.profile, roleOverride: 'admin' })
      uiSound('tap')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const runImportPreview = async () => {
    const rows = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
      const [name, email, role] = line.split(',').map(x => (x || '').trim())
      return { name, email, role }
    })
    setBusy(true)
    try {
      const r = await hubApi('/api/school/admin/import-preview', { rows }, { profile: s.profile, roleOverride: 'admin' })
      setImportRes(r)
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const createAnn = async () => {
    setBusy(true)
    try {
      await hubApi('/api/school/admin/announcements', { action: 'create', title: annTitle, body: annBody, scope: annScope, status: annStatus }, { profile: s.profile, roleOverride: 'admin' })
      setAnnTitle(''); setAnnBody('')
      chime('ok')
      toast?.(annStatus === 'published' ? 'Мектеп хабарландыруы жарияланды!' : 'Хабарландыру жобасы сақталды', '📢', 'success')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const actAnn = async (id, action) => {
    setBusy(true)
    try {
      await hubApi('/api/school/admin/announcements', { id, action }, { profile: s.profile, roleOverride: 'admin' })
      uiSound('tap')
      load()
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const activeAccs = (data?.accounts || []).filter(a => a.status === 'active').length

  return (
    <section className="space-y-5" aria-label="Әкімшінің мектепті басқару панелі">
      <div className="status-banner info">
        <Lock size={17} className="shrink-0" />
        <span>{data?.ownerBoundaryNotice || 'Мектеп әкімшісі аккаунттар, сыныптар мен хабарландыруларды басқарады; жоба иесінің API кілттері бөлек қорғалған.'}</span>
      </div>

      {/* Метрикалар */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard label="Барлық аккаунттар" value={`${data?.accounts?.length || 0}`} sub={`${activeAccs} белсенді`} tone="blue" />
        <StatCard label="Мектеп сыныптары" value={`${SCHOOL_CLASSES.length}`} sub="2–11-сыныптар" tone="emerald" />
        <StatCard label="Хабарландырулар" value={`${data?.announcements?.length || 0}`} sub="Рөлдер бойынша" tone="violet" />
        <StatCard label="Аудит жазбалары" value={`${data?.auditLog?.length || 0}`} sub="Тексерілетін із" tone="amber" />
      </div>

      {/* Сыныптар торы (classes фокус режимінде немесе жалпы шолуда) */}
      {(focusSection === 'classes' || focusSection === 'school') && (
        <SectionBlock
          title="Мектеп сыныптары және ҚМЖ бағыттары"
          subtitle="Әр сыныптың негізгі 45 минуттық ҚМЖ модулі, баға журналы және белсенділік парақшасына тікелей өту"
          icon={<GraduationCap size={20} />}
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SCHOOL_CLASSES.map(cls => (
              <article key={cls.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[16px] font-extrabold text-[var(--ink)]">{cls.name}</b>
                  <StatusPill tone="blue">{cls.grade}-сынып</StatusPill>
                </div>
                <div className="text-xs font-bold text-[var(--primary-ink)]">{cls.lessonLabel}</div>
                <div className="mt-auto pt-2.5 border-t border-[var(--border)] flex flex-wrap gap-1.5">
                  <a href="#/admin/journal" className="btn btn-soft btn-sm flex-1">
                    <BookOpen size={13} /> Журнал
                  </a>
                  <a href="#/admin/activity" className="btn btn-soft btn-sm flex-1">
                    <Users size={13} /> Әрекет
                  </a>
                </div>
              </article>
            ))}
          </div>
        </SectionBlock>
      )}

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* 1. Аккаунттарды басқару */}
        {(focusSection === 'school' || focusSection === 'users' || focusSection === 'classes') && (
          <div className="lg:col-span-7">
            <SectionBlock
              title={`Аккаунт тіркеу және басқару (${data?.accounts?.length || 0})`}
              subtitle="Жаңа оқушы, мұғалім немесе ата-ана аккаунтын тіркеу және кіруді басқару"
              icon={<UserPlus size={20} />}
            >
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)]">
                <input className="input bg-white text-sm" value={accName} onChange={e => setAccName(e.target.value)} placeholder="Аты-жөні" />
                <input className="input bg-white text-sm" value={accEmail} onChange={e => setAccEmail(e.target.value)} placeholder="email@ayala.kz" />
                <select className="input bg-white text-sm" value={accRole} onChange={e => setAccRole(e.target.value)}>
                  <option value="student">Оқушы</option>
                  <option value="teacher">Мұғалім</option>
                  <option value="parent">Ата-ана</option>
                </select>
                {accRole === 'student' ? (
                  <select className="input bg-white text-sm" value={accClass} onChange={e => setAccClass(e.target.value)}>
                    {SCHOOL_CLASSES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                ) : (
                  <div className="hidden lg:block" />
                )}
                <button type="button" className="btn btn-primary btn-sm sm:col-span-2 lg:col-span-4" disabled={busy} onClick={createAcc}>
                  <UserPlus size={15} /> Аккаунтты тіркеу
                </button>
              </div>

              <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
                {(data?.accounts || []).map(a => (
                  <div
                    key={a.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                      a.status === 'suspended' ? 'bg-rose-50 border-rose-200 opacity-75' : 'bg-[var(--surface-raised)] border-[var(--border)]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <b className="text-sm font-extrabold text-[var(--ink)]">{a.name}</b>
                        <StatusPill tone="blue">{ROLE_KK_MINI[a.role] || a.role}</StatusPill>
                        <StatusPill tone={a.status === 'active' ? 'emerald' : 'rose'}>
                          {a.status === 'active' ? 'Белсенді' : 'Тоқтатылған'}
                        </StatusPill>
                      </div>
                      <small className="block text-xs text-[var(--muted)] truncate">{a.email}</small>
                    </div>
                    <button type="button" className="btn btn-soft btn-sm shrink-0" disabled={busy} onClick={() => toggleAcc(a)}>
                      {a.status === 'active' ? <><UserX size={14} /> Тоқтату</> : <><UserCheck size={14} /> Қосу</>}
                    </button>
                  </div>
                ))}
              </div>
            </SectionBlock>
          </div>
        )}

        {/* 2. Жаппай CSV импорт алдын ала қарауы */}
        {(focusSection === 'school' || focusSection === 'users' || focusSection === 'classes') && (
          <div className="lg:col-span-5">
            <SectionBlock
              title="Тізімді импорттау алдын ала қарауы"
              subtitle="Дубликат пен рөл шектеуін импорт алдында тексеру"
              icon={<Upload size={20} />}
            >
              <div className="space-y-3">
                <textarea className="input bg-white text-xs font-mono min-h-[100px] py-2.5" rows={4} value={csvText} onChange={e => setCsvText(e.target.value)} />
                <button type="button" className="btn btn-primary btn-sm w-full" disabled={busy} onClick={runImportPreview}>
                  Алдын ала тексеру
                </button>
                {importRes && (
                  <div className="p-3.5 rounded-2xl bg-[#F0F9FF] border border-[#BAE6FD] text-xs space-y-2">
                    <b className="text-[var(--ink)]">Жарамды: {importRes.validCount}/{importRes.total} · Дубликат: {importRes.duplicateCount}</b>
                    <ul className="m-0 pl-4 space-y-1 text-[var(--ink-2)]">
                      {importRes.preview.map(p => (
                        <li key={p.row}>
                          #{p.row} {p.name} ({p.email}) → рөл: <b>{p.assignedRole}</b>
                          {p.roleClamped && ' [рөл шектелді!]'}
                          {p.duplicate && ' [дубликат!]'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </SectionBlock>
          </div>
        )}

        {/* 3. Мектеп хабарландырулары */}
        {(focusSection === 'school' || focusSection === 'announcements') && (
          <div className="lg:col-span-6">
            <SectionBlock
              title="Мектеп хабарландырулары"
              subtitle="Жоба, кейінге жоспарлау немесе бүкіл мектепке жариялау"
              icon={<Megaphone size={20} />}
            >
              <div className="space-y-3">
                <input className="input bg-white text-sm" value={annTitle} onChange={e => setAnnTitle(e.target.value)} placeholder="Хабарландыру тақырыбы" />
                <textarea className="input bg-white text-sm min-h-[80px] py-2" rows={2} value={annBody} onChange={e => setAnnBody(e.target.value)} placeholder="Хабарландыру мәтіні…" />
                <div className="flex flex-wrap gap-2">
                  <select className="input bg-white text-sm flex-1 min-w-[140px]" value={annScope} onChange={e => setAnnScope(e.target.value)}>
                    <option value="all">Барлық рөлдер</option>
                    <option value="students">Тек оқушылар</option>
                    <option value="teachers">Тек мұғалімдер</option>
                    <option value="parents">Тек ата-аналар</option>
                  </select>
                  <select className="input bg-white text-sm flex-1 min-w-[140px]" value={annStatus} onChange={e => setAnnStatus(e.target.value)}>
                    <option value="published">Бірден жариялау</option>
                    <option value="draft">Жоба сақтау</option>
                    <option value="scheduled">Кейінге жоспарлау</option>
                  </select>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={createAnn}>
                    <Send size={14} /> Сақтау
                  </button>
                </div>

                <div className="max-h-[260px] overflow-y-auto space-y-2 pt-2">
                  {(data?.announcements || []).map(an => (
                    <div key={an.id} className="p-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <b className="text-sm font-extrabold text-[var(--ink)]">{an.title}</b>
                          <StatusPill tone="blue">{ANN_ST_KK[an.status] || an.status} · {ANN_SC_KK[an.scope] || an.scope}</StatusPill>
                        </div>
                        <small className="block text-xs text-[var(--muted)]">{an.body}</small>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        {an.status !== 'published' && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => actAnn(an.id, 'publish')}>Жариялау</button>
                        )}
                        {an.status !== 'archived' && (
                          <button type="button" className="btn btn-soft btn-sm" onClick={() => actAnn(an.id, 'archive')} aria-label="Мұрағаттау">
                            <Archive size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </SectionBlock>
          </div>
        )}

        {/* 4. Аудит журналы */}
        <div className="lg:col-span-6">
          <SectionBlock
            title={`Мектеп басқару аудиті (${data?.auditLog?.length || 0})`}
            subtitle="Аккаунт және мүшелік өзгерістерінің толық хронологиясы"
            icon={<History size={20} />}
          >
            {!(data?.auditLog?.length) ? (
              <p className="text-sm text-[var(--muted)] m-0">Әзірге жаңа әкімшілік әрекет тіркелмеген.</p>
            ) : (
              <ul className="m-0 pl-0 list-none space-y-2 max-h-[280px] overflow-y-auto">
                {data.auditLog.slice(0, 12).map(a => (
                  <li key={a.id} className="p-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border)] text-xs text-[var(--ink-2)]">
                    <b className="text-[var(--ink)]">{a.actorName}</b> · {a.action} · {a.details}{' '}
                    <span className="text-[var(--muted)]">({fmtSchoolTime(a.at)})</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
              <ShieldCheck size={14} className="shrink-0" />
              <span>Барлық мүшелік және аккаунт өзгерістері аудитке жазылады.</span>
            </div>
          </SectionBlock>
        </div>
      </div>
    </section>
  )
}
