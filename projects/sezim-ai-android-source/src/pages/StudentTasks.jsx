// Оқушының жеке «Тапсырмаларым» беті (#/tasks)
// Сервердегі тағайындалған тапсырмалар + 6 ҚМЖ практикалық тапсырмалары бөлек, таза блоктарда.
import { useEffect, useState } from 'react'
import { CalendarClock, ChevronRight, ClipboardList, Play, QrCode, Sparkles } from 'lucide-react'
import { useApp } from '../lib/store'
import { hubApi } from '../lib/hubApi'
import { fmtSchoolTime } from '../lib/activityApi'
import { FEATURED_LESSONS } from '../lib/kazakh'
import { loadClassCheckpoint } from '../lesson/classSession'
import { uiSound } from '../lib/fx'
import { PageBackBar, SectionBlock, StatusPill } from '../components/AyalaDashboardKit'

export default function StudentTasks() {
  const { s } = useApp()
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    hubApi('/api/school/assignments?classId=all', null, { profile: s.profile, roleOverride: 'student' })
      .then(r => setAssignments((r.assignments || []).filter(a => a.status === 'published')))
      .catch(() => setAssignments([]))
      .finally(() => setLoading(false))
  }, [s.profile])

  return (
    <div className="max-w-[1160px] mx-auto space-y-5 pb-14">
      <PageBackBar
        backHref="#/home"
        backLabel="Басты бет"
        title="Тапсырмаларым"
        subtitle="Мұғалім берген белсенді тапсырмалар және 6 ҚМЖ сабағының практикалық кезеңдері"
        right={(
          <a href="#/join" onClick={() => uiSound('open')} className="btn btn-primary btn-sm">
            <QrCode size={16} /> QR / Кодпен сабаққа қосылу
          </a>
        )}
      />

      <SectionBlock
        title="Мұғалім тағайындаған тапсырмалар"
        subtitle="Жарияланған тапсырмалар мен мерзімдер (Asia/Almaty уақытымен)"
        icon={ClipboardList}
        badge={<StatusPill tone="amber">{assignments.length} белсенді</StatusPill>}
      >
        {loading ? (
          <p className="text-sm text-[var(--muted)] font-semibold py-4">Тапсырмалар жүктелуде…</p>
        ) : assignments.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface-raised)] p-6 text-center space-y-2">
            <div className="font-extrabold text-[var(--ink)]">Қазір қосымша сынып тапсырмасы жоқ</div>
            <p className="text-sm text-[var(--muted)]">Төмендегі 6 ҚМЖ сабағының кез келгенін ашып, практикалық тапсырмаларды орындай аласың.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3.5">
            {assignments.map(a => (
              <a
                key={a.id}
                href={`#/lessons/${a.lessonId || 'g8-for'}/class`}
                onClick={() => uiSound('open')}
                className="group rounded-[20px] bg-[var(--surface-raised)] hover:bg-white border-[1.5px] border-[var(--border)] hover:border-[var(--primary)] p-4 flex flex-col justify-between gap-3 transition shadow-xs hover:shadow-[var(--shadow-1)]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <StatusPill tone="blue">{a.lessonCode || 'ҚМЖ'}</StatusPill>
                    {a.dueAt && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--muted)]">
                        <CalendarClock size={14} /> {fmtSchoolTime(a.dueAt)}
                      </span>
                    )}
                  </div>
                  <h3 className="text-[16.5px] font-extrabold text-[var(--ink)]">{a.title}</h3>
                  {a.instructions && <p className="text-sm text-[var(--ink-2)] line-clamp-2">{a.instructions}</p>}
                </div>
                <div className="inline-flex items-center gap-1 text-sm font-extrabold text-[var(--primary)]">
                  <span>Орындауды бастау</span>
                  <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
              </a>
            ))}
          </div>
        )}
      </SectionBlock>

      <SectionBlock
        title="6 ҚМЖ практикалық тапсырмалары"
        subtitle="Сабақ ішіндегі Python, калькулятор, ойын және рефлексия жобаларың осы жерден жалғасады"
        icon={Sparkles}
        badge={<StatusPill tone="emerald">6 ашық сабақ</StatusPill>}
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {FEATURED_LESSONS.map(f => {
            const saved = loadClassCheckpoint(f.id, 'class', 'practice')
            const step = saved?.stageIdx > 0 ? saved.stageIdx + 1 : 0
            return (
              <a
                key={f.id}
                href={`#/lessons/${f.id}/class`}
                onClick={() => uiSound('open')}
                className="group rounded-[20px] bg-white border-[1.5px] border-[var(--border)] hover:border-[var(--primary)] p-4 flex flex-col justify-between gap-3 shadow-xs hover:shadow-[var(--shadow-1)] transition"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill tone="blue">{f.code} · {f.grade}-сынып</StatusPill>
                    {step > 0 ? (
                      <StatusPill tone="amber">{step} / 13</StatusPill>
                    ) : (
                      <StatusPill tone="slate">45 мин</StatusPill>
                    )}
                  </div>
                  <h3 className="text-[16px] font-extrabold text-[var(--ink)] leading-snug">{f.icon} {f.title}</h3>
                  <p className="text-xs font-semibold text-[var(--muted)]">{f.section}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--primary)]">
                  <Play size={15} fill="currentColor" />
                  <span>{step > 0 ? `Жалғастыру (${step}/13)` : 'Тапсырманы ашу'}</span>
                </div>
              </a>
            )
          })}
        </div>
      </SectionBlock>
    </div>
  )
}
