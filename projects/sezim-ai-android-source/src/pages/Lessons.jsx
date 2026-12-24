// Сабақтар: 6 бекітілген ҚМЖ (45 мин) және 34 апталық оқу бағдарламасы (4 тоқсан).
// #/lessons — каталог, #/lessons/<id>/class — 45 минуттық сынып режимі, #/lessons/<id> — жеке сабақ.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Flame, Star, Check, ExternalLink, ChevronRight, Play, Clock, QrCode, BookOpen, Sparkles, GraduationCap, FileText, Download, Eye } from 'lucide-react'
import LessonPlayer from '../lesson/LessonPlayer'
import ClassLessonPlayer from '../lesson/ClassLessonPlayer'
import { getClassPlan, CLASS_PLANS } from '../lesson/classPlans'
import { firstPage, bookUrl } from '../lesson/books'
import { loadClassCheckpoint } from '../lesson/classSession'
import { FEATURED_LESSONS, LESSON_MATERIALS } from '../lib/kazakh'
import { loadResume } from '../lesson/nav'
import { useApp } from '../lib/store'
import { PageBackBar, SectionBlock, StatusPill } from '../components/AyalaDashboardKit'
import { QmjViewerModal, QmjAndBooksShelf, QMJ_DOCX } from '../components/QmjLibraryModal'

const Growth = lazy(() => import('../lesson/Growth'))
const Faq = lazy(() => import('../lesson/Faq'))
const Showcase = lazy(() => import('../lesson/ui/Showcase'))
const Wait = () => <div role="status" aria-label="Жүктелуде" style={{ minHeight: '60vh' }} />

import { BalanceNote } from '../lesson/Wellbeing'
import { weeksOf, lessonById, subjectOf, curriculumOf, QUARTERS, PF, useGrades, gradeOfId, loadGrade } from '../lesson/catalog'
import { useLessonGame, rankOf, nextRank, totalStars, streakOf, dailyQuests, BADGES } from '../lesson/game'
import { useInf } from '../lib/inf'
import { uiSound } from '../lib/fx'
import { LessonTabs, GradeStrip } from '../lesson/LessonTabs'

function Quarter({ open: open0, summary, children }) {
  const [open, setOpen] = useState(open0)
  return <details className="ls-q" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>{summary}{open && children}</details>
}

export default function Lessons({ sub, mode, session }) {
  const { s } = useApp()
  const { L } = useLessonGame()
  const { inf, patch } = useInf()
  const grade = inf.grade
  const [busy, setBusy] = useState(null)
  const [tab, setTab] = useState('kmz')
  const [qmjViewId, setQmjViewId] = useState(null)

  useEffect(() => { const t = setTimeout(() => loadGrade(grade).catch(() => {}), 2500); return () => clearTimeout(t) }, [grade])

  const isGrowth = !!sub?.startsWith('growth')
  const isFaq = sub === 'faq'
  const isUi = sub === 'ui'
  const lid = sub && !isGrowth && !isUi && !isFaq ? sub : null
  const classPlan = lid && mode === 'class' ? getClassPlan(lid) : null
  const wg = (lid && gradeOfId(lid)) || grade
  useGrades([wg])
  const weeks = useMemo(() => weeksOf(wg), [wg])
  const lesson = lid ? lessonById(lid) : null

  if (isGrowth) return <Suspense fallback={<Wait />}><Growth grade={grade} /></Suspense>
  if (isFaq) return <Suspense fallback={<Wait />}><Faq grade={grade} /></Suspense>
  if (isUi) return <Suspense fallback={<Wait />}><Showcase /></Suspense>
  if (classPlan) {
    return <ClassLessonPlayer key={`${classPlan.lessonId}-${session || 'practice'}`} plan={classPlan} sessionId={session || 'practice'} onExit={() => { location.hash = '/lessons' }} />
  }
  if (lesson) {
    const idx = weeks.findIndex(w => w.lesson?.id === lesson.id)
    const next = weeks.slice(idx + 1).find(w => w.lesson)?.lesson
    return <LessonPlayer key={lesson.id} lesson={lesson} onExit={() => { location.hash = '/lessons' }} onNext={next ? () => { location.hash = '/lessons/' + next.id } : null} />
  }

  const role = s.profile?.role || 'student'
  const backHref = role === 'teacher' ? '#/teacher' : role === 'parent' ? '#/parent' : role === 'admin' ? '#/admin' : '#/home'
  const isTeacher = role === 'teacher' || role === 'admin'

  const stars = totalStars(L), rank = rankOf(stars), nr = nextRank(stars)
  const streak = streakOf(L.days), quests = dailyQuests(L)
  const avail = weeks.filter(w => w.lesson)
  const doneN = avail.filter(w => L.done[w.lesson.id]).length
  const nextUp = avail.find(w => !L.done[w.lesson.id])
  let start = 0
  const quarters = QUARTERS.map((n, q) => { const part = weeks.slice(start, start + n); start += n; return { q: q + 1, weeks: part } })
  const byWeek = (ws) => ws.reduce((a, w) => { const last = a[a.length - 1]; if (last && last[0].week === w.week) last.push(w); else a.push([w]); return a }, [])
  const C = curriculumOf(grade)

  return (
    <div className="max-w-[1160px] mx-auto space-y-5 pb-14">
      <style>{CSS}</style>

      <PageBackBar
        backHref={backHref}
        backLabel="Басты бет"
        title={isTeacher ? 'Сабақтар (ҚМЖ)' : 'Менің сабақтарым'}
        subtitle="45 минуттық 6 бекітілген ҚМЖ (25 мин Ayala + 20 мин мұғалім) және 34 апталық бағдарлама"
        badge="ҚМЖ · 45 МИН"
        right={
          <div className="flex flex-wrap items-center gap-2">
            <a href={isTeacher ? '#/teacher/live' : '#/join'} onClick={() => uiSound('tap')} className="btn btn-soft btn-sm">
              <QrCode size={16} />
              {isTeacher ? 'Тірі сабақ (QR / Код)' : 'Сабаққа қосылу (QR)'}
            </a>
            <a href={role === 'teacher' ? '#/teacher/journal' : '#/journal'} onClick={() => uiSound('tap')} className="btn btn-soft btn-sm">
              📘 Баға журналы
            </a>
          </div>
        }
      />

      {/* Негізгі 2 қойынды + ықшам статистика */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[var(--border)] rounded-[22px] p-3 sm:px-4 shadow-xs">
        <div role="tablist" aria-label="Сабақ каталогы бөлімдері" className="inline-flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'kmz'}
            onClick={() => { setTab('kmz'); uiSound('tap') }}
            className={`min-h-[44px] px-4 py-2 rounded-2xl text-sm font-extrabold transition inline-flex items-center gap-2 cursor-pointer ${
              tab === 'kmz'
                ? 'text-white shadow-sm'
                : 'bg-[var(--surface-raised)] text-[var(--ink-2)] hover:bg-[var(--primary-soft)]'
            }`}
            style={tab === 'kmz' ? { background: 'var(--ayala-grad)' } : undefined}
          >
            <GraduationCap size={17} />
            6 негізгі ҚМЖ (45 мин)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'books'}
            onClick={() => { setTab('books'); uiSound('tap') }}
            className={`min-h-[44px] px-4 py-2 rounded-2xl text-sm font-extrabold transition inline-flex items-center gap-2 cursor-pointer ${
              tab === 'books'
                ? 'text-white shadow-sm'
                : 'bg-[var(--surface-raised)] text-[var(--ink-2)] hover:bg-[var(--primary-soft)]'
            }`}
            style={tab === 'books' ? { background: 'var(--ayala-grad)' } : undefined}
          >
            <FileText size={17} />
            ҚМЖ & Алматыкітап
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'curriculum'}
            onClick={() => { setTab('curriculum'); uiSound('tap') }}
            className={`min-h-[44px] px-4 py-2 rounded-2xl text-sm font-extrabold transition inline-flex items-center gap-2 cursor-pointer ${
              tab === 'curriculum'
                ? 'text-white shadow-sm'
                : 'bg-[var(--surface-raised)] text-[var(--ink-2)] hover:bg-[var(--primary-soft)]'
            }`}
            style={tab === 'curriculum' ? { background: 'var(--ayala-grad)' } : undefined}
          >
            <BookOpen size={17} />
            34 апталық оқу бағдарламасы
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="amber" icon={<Star size={14} className="fill-amber-400 text-amber-500" />}>{stars} жұлдыз</StatusPill>
          <StatusPill tone="rose" icon={<Flame size={14} className="text-orange-500" />}>{streak} күн серия</StatusPill>
          <StatusPill tone="blue" icon={<Sparkles size={14} />}>{rank.e} {rank.t}</StatusPill>
        </div>
      </div>

      {tab === 'books' ? (
        <QmjAndBooksShelf onViewQmj={(id) => setQmjViewId(id)} />
      ) : tab === 'kmz' ? (
        <SectionBlock
          title="Негізгі 6 ашық сабақ (D1–D6)"
          subtitle="2, 3, 6, 8, 10 және 11-сыныптарға арналған 45 минуттық толық ҚМЖ маршруттары"
          icon={<GraduationCap size={20} />}
          badge={<StatusPill tone="blue">Қосымша Д</StatusPill>}
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURED_LESSONS.map(f => {
              const done = L.done[f.id]
              const classSaved = loadClassCheckpoint(f.id, 'class', 'practice')
              const resumed = !done && (!!loadResume(f.id) || (classSaved && classSaved.stageIdx > 0))
              const active = f.grade === grade
              const mat = LESSON_MATERIALS[f.id]
              return (
                <article
                  key={f.id}
                  className={`group flex flex-col rounded-[24px] overflow-hidden border-[1.5px] bg-white transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-2)] ${
                    active ? 'border-[var(--primary)] ring-2 ring-sky-100' : done ? 'border-emerald-300' : 'border-[var(--border)]'
                  }`}
                >
                  {/* 16:9 инфографика мұқабасы */}
                  <div className="relative aspect-[16/9] bg-gradient-to-br from-[#EAF6FF] to-[#F3FAFF] overflow-hidden border-b border-[var(--border)]">
                    {mat?.img ? (
                      <img
                        src={mat.img}
                        alt={`${f.grade}-сынып · ${f.title}`}
                        loading="lazy"
                        className="w-full h-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full grid place-items-center text-4xl">{f.icon}</div>
                    )}
                    <div className="absolute inset-x-0 top-0 p-3 flex items-center justify-between gap-2 bg-gradient-to-b from-slate-900/55 via-slate-900/20 to-transparent">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 text-[#0F2537] text-xs font-extrabold shadow-xs">
                        <span aria-hidden="true">{f.icon}</span>
                        <span>{f.code} · {f.grade}-сынып</span>
                      </span>
                      {done ? (
                        <StatusPill tone="emerald">Өтілді ✓</StatusPill>
                      ) : resumed ? (
                        <StatusPill tone="amber">Жалғастыру</StatusPill>
                      ) : (
                        <StatusPill tone="solid">{f.minutes} мин</StatusPill>
                      )}
                    </div>
                  </div>

                  {/* Карточка мазмұны */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col gap-2.5">
                    <div className="text-xs font-bold text-[var(--primary-ink)]">
                      {f.term} · {f.subject}
                    </div>
                    <h3 className="text-[17px] font-extrabold text-[var(--ink)] leading-snug m-0">
                      {f.title}
                    </h3>
                    <p className="text-[13.5px] font-medium text-[var(--muted)] leading-snug m-0">
                      {f.section}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold text-[var(--ink-2)]">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--surface-raised)] border border-[var(--border)]">
                        <Clock size={13} className="text-[var(--primary)]" /> {f.split}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] font-mono font-extrabold">
                        ОМ {f.objectives.join(', ')}
                      </span>
                    </div>

                    {(() => {
                      const plan = CLASS_PLANS[f.id]
                      const pg = firstPage(plan?.textbook?.ref || f.textbookRef)
                      const bUrl = plan?.textbook?.bookId ? bookUrl(plan.textbook.bookId, pg) : null
                      const docxUrl = QMJ_DOCX[f.id]
                      return (
                        <div className="space-y-2 pt-1">
                          {bUrl ? (
                            <a
                              href={bUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => uiSound('open')}
                              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 rounded-xl transition"
                            >
                              <BookOpen size={13} />
                              <span>{f.textbookRef} ({pg}-бетті ашу)</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <div className="text-xs font-medium text-[var(--muted)]">📗 {f.textbookRef}</div>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => { uiSound('open'); setQmjViewId(f.id) }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--surface-raised)] hover:bg-[var(--primary-soft)] border border-[var(--border)] text-[var(--ink)] text-xs font-extrabold transition cursor-pointer"
                            >
                              <Eye size={13} /> ҚМЖ қарау
                            </button>
                            {docxUrl && (
                              <a
                                href={docxUrl}
                                download={`${f.code}_${f.grade}-synyp_QMJ.docx`}
                                onClick={() => uiSound('pop')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--surface-raised)] hover:bg-[var(--primary-soft)] border border-[var(--border)] text-[var(--primary-strong)] text-xs font-extrabold transition"
                              >
                                <Download size={13} /> ҚМЖ (.docx)
                              </a>
                            )}
                          </div>
                        </div>
                      )
                    })()}

                    {/* Әрекеттер */}
                    <div className="mt-auto pt-3 border-t border-[var(--border)] flex flex-wrap items-center gap-2">
                      <a
                        href={`#/lessons/${f.id}/class`}
                        onClick={() => uiSound('open')}
                        className="btn btn-primary btn-sm flex-1 min-w-[155px]"
                      >
                        <Play size={15} fill="currentColor" />
                        {classSaved?.stageIdx > 0 ? `Жалғастыру (${classSaved.stageIdx + 1}/13)` : 'Сабақ шолуын ашу'}
                      </a>
                      <a
                        href={`#/lessons/${f.id}`}
                        onClick={() => uiSound('open')}
                        className="btn btn-soft btn-sm"
                      >
                        Жеке режим <ChevronRight size={14} />
                      </a>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </SectionBlock>
      ) : (
        <div className="ls">
          <header className="ls-head bg-white border border-[var(--border)] rounded-[24px] p-4 sm:p-5 shadow-xs">
            <div className="ls-h1">
              <h2 className="ls-title">34 апталық жол</h2>
              <p className="ls-sub">«{subjectOf(grade)}» · {C?.hours}{C?.stream ? ` · ${C.stream}` : ''}</p>
            </div>
            <GradeStrip grade={grade} busy={busy} onPick={(n) => { const go = () => { setBusy(null); patch({ grade: n }) }; setBusy(n); loadGrade(n).then(go, go) }} />
            <LessonTabs cur="map" />
          </header>

          {nextUp ? (
            <a className="ls-next" href={'#/lessons/' + nextUp.lesson.id} onClick={() => uiSound('open')}>
              <span className="ls-next-i" aria-hidden="true">{nextUp.lesson.icon}</span>
              <span className="ls-next-t">
                <small>Келесі сабақ · {nextUp.week}-апта{nextUp.slot ? ` · ${nextUp.slot}-сағат` : ''}</small>
                <b>{nextUp.lesson.title}</b>
                <span className="ls-next-p"><i style={{ width: `${avail.length ? (doneN / avail.length) * 100 : 0}%` }} /></span>
                <em>{doneN} / {avail.length} сабақ өтілді</em>
              </span>
              <span className="ls-next-go"><Play size={18} fill="currentColor" />Бастау</span>
            </a>
          ) : avail.length > 0 && (
            <div className="ls-next done">
              <span className="ls-next-i">🏆</span>
              <span className="ls-next-t">
                <b>{grade}-сыныптың барлық сабағы өтілді!</b>
                <em>Жұлдыздарды жақсарту үшін кез келген сабақты қайта өтуге болады.</em>
              </span>
            </div>
          )}

          <section className="ls-stats" aria-label="Жетістіктер">
            <div className="ls-s ls-s-rank" title={nr ? `«${nr.t}» атағына дейін ${nr.min - stars} жұлдыз` : 'Ең жоғары атақ'}>
              <span aria-hidden="true">{rank.e}</span>
              <b>{rank.t}</b>
              <i className="ls-rbar"><i style={{ width: nr ? `${Math.min(100, ((stars - rank.min) / (nr.min - rank.min)) * 100)}%` : '100%' }} /></i>
            </div>
            <div className="ls-s"><Star size={18} className="y" /><b>{stars}</b><small>жұлдыз</small></div>
            <div className="ls-s"><Flame size={18} className="o" /><b>{streak}</b><small>күн</small></div>
          </section>

          <details className="ls-quests">
            <summary><span>Бүгінгі тапсырмалар</span><b>{quests.filter(q => q.ok).length} / {quests.length}</b></summary>
            {quests.map(q => <p key={q.id} className={q.ok ? 'ok' : ''}><span>{q.ok ? <Check size={14} /> : ''}</span>{q.t}</p>)}
          </details>

          <BalanceNote />

          {quarters.map(({ q, weeks: ws }) => {
            const ls = ws.filter(w => w.lesson), qd = ls.filter(w => L.done[w.lesson.id]).length
            const hasNext = nextUp && ws.some(w => w.lesson?.id === nextUp.lesson.id)
            const rest = ws.every(w => !w.topics.length)
            return (
              <Quarter key={grade + '-' + q} open={hasNext || (!nextUp && q === 1)} summary={<summary><span className="ls-qt">{q}-тоқсан</span>
                  {!rest && <span className="ls-qp" aria-label={`${qd} / ${ls.length} сабақ өтілді`}><i><i style={{ width: `${ls.length ? (qd / ls.length) * 100 : 0}%` }} /></i>{qd}/{ls.length}</span>}
                  <ChevronRight size={20} className="ls-qchev" aria-hidden="true" /></summary>}>
                {rest ? <p className="ls-qnote">🌙 {ws[0].week}–{ws[ws.length - 1].week}-апталар: {ws[0].note}</p> : <ol className="ls-list">
                  {byWeek(ws).map(group => {
                    const multi = group.length > 1
                    return <li key={group[0].week} className={'ls-wkg' + (multi ? ' multi' : '')}>
                      {multi && <p className="ls-wkh">{group[0].week}-апта</p>}
                      {group.map(w => <WeekRow key={w.week + '-' + (w.slot || 0)} w={w} L={L} next={nextUp?.lesson?.id} multi={multi} />)}
                    </li>
                  })}
                </ol>}
              </Quarter>
            )
          })}

          <section className="ls-badges bg-white border border-[var(--border)] rounded-[22px] p-5">
            <h2 className="ls-h2">Белгілерің <small>{L.badges.length} / {Object.keys(BADGES).length}</small></h2>
            <div>{Object.entries(BADGES).map(([id, b]) => { const has = L.badges.includes(id); return <div key={id} className={'ls-b' + (has ? ' on' : '')} title={b.d}><span>{b.e}</span><b>{b.t}</b></div> })}</div>
          </section>

          <p className="ls-note">
            Апталардың тақырыптары мен оқу мақсаттарының кодтары — Ы. Алтынсарин атындағы ҰБА бағдарламасы бойынша (1–9: 2025 жоба, 10–11: 2023 нұсқаулық). 2026–2027 оқу жылы — 34 апта (8 + 8 + 10 + 8), соңғы 2 апта — жылдық қайталау мен жоба. Сағаттың тақырыптарға бөлінісін мұғалім өзгерте алады.
          </p>
        </div>
      )}
      <QmjViewerModal lessonId={qmjViewId} onClose={() => setQmjViewId(null)} />
    </div>
  )
}

function WeekRow({ w, L, next, multi }) {
  const l = w.lesson, d = l && L.done[l.id], t0 = w.topics[0]
  const isNext = l && next === l.id
  const pf = t0?.pf && PF[t0.pf]
  const icon = l ? l.icon : w.extra ? t0.icon : t0?.review ? '📝' : w.topics.length ? '📘' : '🌙'
  const title = t0 ? t0.title : w.note
  const meta = multi ? `${w.slot}-сағат` : `${w.week}-апта`
  const cls = 'ls-row' + (d ? ' done' : '') + (isNext ? ' next' : '') + (!w.topics.length ? ' empty' : '') + (!l && w.topics.length ? ' soon' : '') + (w.extra || t0?.review ? ' extra' : '')
  const inner = <>
    <span className="ls-ic" aria-hidden="true">{d ? '✓' : icon}</span>
    <span className="ls-tx"><b>{title}{t0?.part ? <em> · {t0.part}-сабақ</em> : null}</b>
      <small>{meta}{w.topics.length > 1 ? ` · + ${w.topics.length - 1} тақырып` : ''}{isNext ? ' · келесі' : ''}{!l && w.topics.length > 0 && !w.extra && !t0?.review ? ' · дайындалуда' : ''}</small></span>
    {d && <span className="ls-st" aria-label={`${d.stars} жұлдыз`}>{[1, 2, 3].map(n => <i key={n} className={n <= d.stars ? 'on' : ''}>★</i>)}</span>}
    {!d && pf && <span className="ls-pf">{pf.name}</span>}
    {l && <ChevronRight size={18} className="ls-go" aria-hidden="true" />}
  </>
  if (l) return <a className={cls} href={'#/lessons/' + l.id} onClick={() => uiSound('open')} title={[...w.topics.map(t => t.title), ...(t0?.codes || [])].join(' · ')}>{inner}</a>
  if (pf && /^https?:/.test(pf.url)) return <a className={cls} href={pf.url} target="_blank" rel="noreferrer" title={w.topics.map(t => t.title).join(' · ')}>{inner}<ExternalLink size={15} className="ls-go" aria-hidden="true" /></a>
  return <div className={cls} title={w.topics.map(t => t.title).join(' · ')}>{inner}</div>
}

const CSS = `
.ls { font-family: var(--ff-text); color: var(--ink); display: flex; flex-direction: column; gap: 14px; }
.ls-head { display: flex; flex-direction: column; gap: 12px; }
.ls-h1 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; }
.ls-title { font-family: var(--ff-display); font-weight: 800; font-size: clamp(22px, 2.8vw, 30px); margin: 0; color: var(--ink); }
.ls-sub { font-size: 14px; font-weight: 600; color: var(--muted); margin: 0; }
.ls-next { display: grid; grid-template-columns: 54px minmax(0, 1fr) auto; align-items: center; gap: 14px; padding: 16px 20px; border-radius: 24px; color: #fff; text-decoration: none; background: var(--ayala-grad); box-shadow: 0 16px 34px -18px rgba(14, 165, 233, .7); transition: transform .15s; }
.ls-next:hover { transform: translateY(-2px); }
.ls-next.done { background: linear-gradient(135deg, #10B981, #059669); }
.ls-next-i { width: 54px; height: 54px; border-radius: 18px; background: rgba(255,255,255,.22); display: grid; place-items: center; font-size: 30px; }
.ls-next-t { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ls-next-t small { font-size: 12px; font-weight: 700; opacity: .92; }
.ls-next-t b { font-family: var(--ff-display); font-size: 19px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ls-next-t em { font-style: normal; font-size: 12px; opacity: .9; }
.ls-next-p { height: 6px; border-radius: 99px; background: rgba(255,255,255,.28); overflow: hidden; margin-top: 4px; max-width: 240px; }
.ls-next-p i { display: block; height: 100%; background: #fff; border-radius: inherit; }
.ls-next-go { display: inline-flex; align-items: center; gap: 6px; padding: 10px 18px; border-radius: 16px; background: #fff; color: var(--primary-ink); font-family: var(--ff-display); font-weight: 800; font-size: 14px; }
.ls-stats { display: flex; gap: 10px; flex-wrap: wrap; }
.ls-s { display: flex; align-items: center; gap: 8px; padding: 10px 15px; border-radius: 18px; background: #fff; border: 1.5px solid var(--border); box-shadow: var(--shadow-1); }
.ls-s b { font-family: var(--ff-display); font-size: 17px; }
.ls-s small { font-size: 13px; color: var(--muted); font-weight: 700; }
.ls-s .y { color: #E8960C; fill: #FFC933; }
.ls-s .o { color: #EF6024; }
.ls-s-rank { flex: 1 1 200px; flex-wrap: wrap; }
.ls-rbar { flex: 1; min-width: 64px; height: 7px; border-radius: 99px; background: #E3F1FC; overflow: hidden; }
.ls-rbar i { display: block; height: 100%; background: var(--ayala-grad); border-radius: inherit; }
.ls-quests { padding: 12px 16px; border-radius: 20px; background: #fff; border: 1.5px solid var(--border); }
.ls-quests summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; font-family: var(--ff-display); font-weight: 800; font-size: 15px; }
.ls-quests summary::-webkit-details-marker { display: none; }
.ls-quests summary b { padding: 3px 10px; border-radius: 99px; background: var(--primary-soft); color: var(--primary-soft-ink); font-size: 13px; }
.ls-quests p { display: flex; align-items: center; gap: 8px; margin: 8px 0 0; font-size: 14px; font-weight: 600; color: var(--ink-2); }
.ls-quests p span { width: 20px; height: 20px; border-radius: 7px; border: 1.5px solid #B5DDF5; display: grid; place-items: center; flex: none; }
.ls-quests p.ok { color: var(--success); }
.ls-quests p.ok span { background: #10B981; border-color: #10B981; color: #fff; }
.ls-q { border-radius: 22px; background: #fff; border: 1.5px solid var(--border); box-shadow: var(--shadow-1); }
.ls-q > summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 12px; padding: 14px 18px; }
.ls-q > summary::-webkit-details-marker { display: none; }
.ls-qt { font-family: var(--ff-display); font-weight: 800; font-size: 17px; color: var(--ink); }
.ls-qp { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; color: var(--primary-ink); }
.ls-qp > i { width: 58px; height: 7px; border-radius: 99px; background: #E3F1FC; overflow: hidden; display: block; }
.ls-qp > i > i { display: block; height: 100%; background: #10B981; border-radius: inherit; }
.ls-qchev { color: var(--primary); transition: transform .2s; }
.ls-q[open] .ls-qchev { transform: rotate(90deg); }
.ls-qnote { margin: 0; padding: 0 18px 16px; color: var(--muted); font-size: 14px; }
.ls-list { list-style: none; margin: 0; padding: 0 14px 14px; display: flex; flex-direction: column; gap: 7px; }
.ls-wkg { display: flex; flex-direction: column; gap: 6px; }
.ls-wkg.multi { padding: 8px; border-radius: 16px; background: var(--surface-raised); }
.ls-wkh { margin: 0 4px; font-size: 12px; font-weight: 800; color: var(--primary-ink); }
.ls-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto auto auto; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 15px; background: #fff; border: 1.5px solid var(--border); color: var(--ink); text-decoration: none; }
a.ls-row:hover { border-color: var(--primary); background: var(--primary-soft); }
.ls-ic { width: 42px; height: 42px; border-radius: 12px; background: var(--primary-soft); display: grid; place-items: center; font-size: 20px; }
.ls-tx { min-width: 0; }
.ls-tx b { display: block; font-size: 14.5px; line-height: 1.3; }
.ls-tx em { font-style: normal; color: var(--primary-ink); font-size: 13px; }
.ls-tx small { display: block; font-size: 12px; color: var(--muted); font-weight: 600; }
.ls-st { display: inline-flex; gap: 1px; font-size: 14px; color: #D7E5EF; }
.ls-st .on { color: #FFB703; }
.ls-pf { padding: 3px 9px; border-radius: 99px; background: var(--primary-soft); color: var(--primary-soft-ink); font-size: 11.5px; font-weight: 800; }
.ls-go { color: var(--primary); }
.ls-row.done { background: #F4FCF8; border-color: #CBEEDC; }
.ls-row.done .ls-ic { background: #DDF5E9; }
.ls-row.next { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(14,165,233,.16); }
.ls-row.extra { background: #FFFBEE; }
.ls-row.soon, .ls-row.empty { background: rgba(255,255,255,.7); }
.ls-row.empty { border-style: dashed; color: var(--muted); }
.ls-h2 { font-family: var(--ff-display); font-weight: 800; font-size: 18px; display: flex; align-items: baseline; gap: 8px; margin: 0; }
.ls-h2 small { font-size: 13px; color: var(--muted); font-weight: 700; }
.ls-badges > div { margin-top: 10px; display: grid; grid-template-columns: repeat(auto-fill, minmax(115px, 1fr)); gap: 8px; }
.ls-b { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 10px 6px; border-radius: 16px; background: var(--surface-raised); filter: grayscale(1); opacity: .6; text-align: center; }
.ls-b.on { filter: none; opacity: 1; background: #FFF8E1; border: 1px solid #FDE68A; }
.ls-b span { font-size: 26px; }
.ls-b b { font-size: 12.5px; line-height: 1.25; }
.ls-note { font-size: 12.5px; color: var(--muted); }
@media (max-width: 560px) {
  .ls-next { grid-template-columns: auto minmax(0, 1fr); padding: 14px; gap: 12px; }
  .ls-next-go { grid-column: 1 / -1; justify-content: center; }
  .ls-next-i { width: 46px; height: 46px; font-size: 26px; }
  .ls-next-t b { font-size: 16px; }
  .ls-badges > div { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ls-row { grid-template-columns: 40px minmax(0, 1fr) auto; }
  .ls-row .ls-pf { display: none; }
}
`
