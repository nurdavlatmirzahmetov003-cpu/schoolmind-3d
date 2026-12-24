// Сабақтар: сынып таңдау → 34 апталық жол (4 тоқсан) → сабақ ойнатқышы.
// #/lessons — карта, #/lessons/<lessonId> — сабақ, #/lessons/growth — «Менің өсуім», #/lessons/faq — жиі сұрақтар.
// v3 5-кезең: ықшам тақырып (сынып таспасы бір жолда, бөлімдер қойындысы), «Келесі сабақ» — үлкен басты карточка,
// статистика бір жолда, тоқсандар — ашылатын бөлімдер, апталар телефонда — ықшам тізім жолдары.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Flame, Star, Check, ExternalLink, ChevronRight, Play } from 'lucide-react'
import LessonPlayer from '../lesson/LessonPlayer'
// Сабақ ойнатқышына керек емес беттер — бөлек жүктеледі (сабақ тезірек ашылады)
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

// Тоқсан: жабық тұрғанда апталарын салмаймыз — картада 34–36 апта, әлсіз телефонда бірінші ашылу баяулайтын
function Quarter({ open: open0, summary, children }) {
  const [open, setOpen] = useState(open0)
  return <details className="ls-q" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>{summary}{open && children}</details>
}

export default function Lessons({ sub }) {
  const { L } = useLessonGame()
  const { inf, patch } = useInf()
  const grade = inf.grade
  const [busy, setBusy] = useState(null)
  // Таңдалған сыныптың деректері фонда (15 KB): сабақтан картаға оралғанда күтпейді, интернет үзілсе де карта ашылады
  useEffect(() => { const t = setTimeout(() => loadGrade(grade).catch(() => {}), 2500); return () => clearTimeout(t) }, [grade])
  const isGrowth = !!sub?.startsWith('growth')
  const isFaq = sub === 'faq'
  const isUi = sub === 'ui'
  const lid = sub && !isGrowth && !isUi && !isFaq ? sub : null
  // Сабақ ашық болса — тек сол сабақтың сыныбы керек («келесі сабақ» та сол сыныптан); әйтпесе — таңдалған сынып
  const wg = (lid && gradeOfId(lid)) || grade
  useGrades([wg])
  const weeks = useMemo(() => weeksOf(wg), [wg])
  const lesson = lid ? lessonById(lid) : null
  if (isGrowth) return <Suspense fallback={<Wait />}><Growth grade={grade} /></Suspense>
  if (isFaq) return <Suspense fallback={<Wait />}><Faq grade={grade} /></Suspense>
  if (isUi) return <Suspense fallback={<Wait />}><Showcase /></Suspense>

  if (lesson) {
    const idx = weeks.findIndex(w => w.lesson?.id === lesson.id)
    const next = weeks.slice(idx + 1).find(w => w.lesson)?.lesson
    return <LessonPlayer key={lesson.id} lesson={lesson} onExit={() => { location.hash = '/lessons' }} onNext={next ? () => { location.hash = '/lessons/' + next.id } : null} />
  }

  const stars = totalStars(L), rank = rankOf(stars), nr = nextRank(stars)
  const streak = streakOf(L.days), quests = dailyQuests(L)
  const avail = weeks.filter(w => w.lesson)
  const doneN = avail.filter(w => L.done[w.lesson.id]).length
  const nextUp = avail.find(w => !L.done[w.lesson.id])
  let start = 0
  const quarters = QUARTERS.map((n, q) => { const part = weeks.slice(start, start + n); start += n; return { q: q + 1, weeks: part } })
  // 10–11-сыныпта аптасына 2 сағат: бір аптаның жазбалары бір топқа жиналады
  const byWeek = (ws) => ws.reduce((a, w) => { const last = a[a.length - 1]; if (last && last[0].week === w.week) last.push(w); else a.push([w]); return a }, [])
  const C = curriculumOf(grade)

  return (
    <div className="ls">
      <style>{CSS}</style>
      <header className="ls-head">
        <div className="ls-h1"><h1 className="ls-title">Сабақтар</h1><p className="ls-sub">«{subjectOf(grade)}» · {C?.hours}{C?.stream ? ` · ${C.stream}` : ''}</p></div>
        <GradeStrip grade={grade} busy={busy} onPick={(n) => { const go = () => { setBusy(null); patch({ grade: n }) }; setBusy(n); loadGrade(n).then(go, go) }} />
        <LessonTabs cur="map" />
      </header>

      {nextUp ? <a className="ls-next" href={'#/lessons/' + nextUp.lesson.id} onClick={() => uiSound('open')}>
        <span className="ls-next-i" aria-hidden="true">{nextUp.lesson.icon}</span>
        <span className="ls-next-t"><small>Келесі сабақ · {nextUp.week}-апта{nextUp.slot ? ` · ${nextUp.slot}-сағат` : ''}</small><b>{nextUp.lesson.title}</b>
          <span className="ls-next-p"><i style={{ width: `${avail.length ? (doneN / avail.length) * 100 : 0}%` }} /></span><em>{doneN} / {avail.length} сабақ өтілді</em></span>
        <span className="ls-next-go"><Play size={18} fill="currentColor" />Бастау</span>
      </a> : avail.length > 0 && <div className="ls-next done"><span className="ls-next-i">🏆</span><span className="ls-next-t"><b>{grade}-сыныптың барлық сабағы өтілді!</b><em>Жұлдыздарды жақсарту үшін кез келген сабақты қайта өтуге болады.</em></span></div>}

      {/* Статистика — бір жол: атақ · жұлдыз · серия; бүгінгі тапсырмалар — ашылатын */}
      <section className="ls-stats" aria-label="Жетістіктер">
        <div className="ls-s ls-s-rank" title={nr ? `«${nr.t}» атағына дейін ${nr.min - stars} жұлдыз` : 'Ең жоғары атақ'}><span aria-hidden="true">{rank.e}</span><b>{rank.t}</b>
          <i className="ls-rbar"><i style={{ width: nr ? `${Math.min(100, ((stars - rank.min) / (nr.min - rank.min)) * 100)}%` : '100%' }} /></i></div>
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

      <section className="ls-badges">
        <h2 className="ls-h2">Белгілерің <small>{L.badges.length} / {Object.keys(BADGES).length}</small></h2>
        <div>{Object.entries(BADGES).map(([id, b]) => { const has = L.badges.includes(id); return <div key={id} className={'ls-b' + (has ? ' on' : '')} title={b.d}><span>{b.e}</span><b>{b.t}</b></div> })}</div>
      </section>
      <p className="ls-note">Апталардың тақырыптары мен оқу мақсаттарының кодтары — Ы. Алтынсарин атындағы ҰБА бағдарламасы бойынша (1–9: 2025 жоба, 10–11: 2023 нұсқаулық). 2026–2027 оқу жылы — 34 апта (8 + 8 + 10 + 8), соңғы 2 апта — жылдық қайталау мен жоба. Сағаттың тақырыптарға бөлінісін мұғалім өзгерте алады.</p>
    </div>
  )
}

// Апта жолы: иконка · тақырып (+ апта, күй) · платформа белгісі · ›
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
.ls { font-family: var(--ff-text); color: #12242E; max-width: 1040px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.ls-head { display: flex; flex-direction: column; gap: 10px; }
.ls-h1 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; }
.ls-title { font-family: 'Onest', sans-serif; font-weight: 800; font-size: clamp(26px, 3vw, 40px); letter-spacing: -0.03em; }
.ls-sub { color: #3B5566; font-size: 14px; }
/* Келесі сабақ — басты әрекет */
.ls-next { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 24px; color: #fff; text-decoration: none; background: linear-gradient(120deg, #1F74C4, #0B7F66); box-shadow: 0 18px 34px -20px rgba(31,116,196,.9); }
.ls-next.done { background: linear-gradient(120deg, #F5B83D, #F08A3C); }
.ls-next-i { font-size: 34px; width: 52px; height: 52px; display: grid; place-items: center; border-radius: 16px; background: rgba(255,255,255,.2); }
.ls-next-t { min-width: 0; display: flex; flex-direction: column; gap: 3px; } .ls-next-t small { font-size: 12.5px; opacity: .92; font-weight: 700; }
.ls-next-t b { font-family: 'Onest', sans-serif; font-size: 19px; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ls-next-p { display: block; height: 6px; border-radius: 6px; background: rgba(255,255,255,.3); overflow: hidden; margin-top: 4px; } .ls-next-p i { display: block; height: 100%; background: #fff; border-radius: 6px; }
.ls-next-t em { font-style: normal; font-size: 12px; opacity: .9; }
.ls-next-go { display: inline-flex; align-items: center; gap: 6px; min-height: 48px; padding: 0 18px; border-radius: 16px; background: #fff; color: #1D6FD0; font-weight: 800; white-space: nowrap; }
/* Статистика — бір жол */
.ls-stats { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
.ls-s { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 52px; padding: 6px 10px; border-radius: 16px; background: rgba(255,255,255,.9); border: 1px solid #E3ECF7; }
.ls-s b { font-family: 'Onest', sans-serif; font-size: 17px; } .ls-s small { font-size: 12px; color: #4D6473; } .ls-s .y { color: #FFB800; } .ls-s .o { color: #FF7A45; }
.ls-s-rank { justify-content: flex-start; flex-wrap: wrap; row-gap: 2px; } .ls-s-rank span { font-size: 22px; } .ls-s-rank b { font-size: 14px; line-height: 1.2; min-width: 0; flex: 1; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ls-rbar { display: block; width: 100%; height: 5px; border-radius: 5px; background: #E3EDF6; overflow: hidden; } .ls-rbar i { display: block; height: 100%; background: linear-gradient(90deg, #FFC233, #FF8F5A); }
.ls-quests { border-radius: 16px; background: rgba(255,255,255,.75); border: 1px solid #E3ECF7; padding: 0 14px; }
.ls-quests summary { display: flex; align-items: center; justify-content: space-between; min-height: 48px; cursor: pointer; font-weight: 800; font-size: 14.5px; color: #24364A; list-style: none; } .ls-quests summary::-webkit-details-marker { display: none; }
.ls-quests summary b { font-size: 13px; padding: 3px 10px; border-radius: 999px; background: #E7F7EF; color: #1E7A4C; }
.ls-quests p { display: flex; gap: 8px; align-items: center; padding-bottom: 10px; font-size: 14px; color: #3B5566; }
.ls-quests p span { width: 20px; height: 20px; border-radius: 6px; border: 2px solid #C9DCEC; display: grid; place-items: center; flex: none; } .ls-quests p.ok { color: #0E6B4A; } .ls-quests p.ok span { background: #34C38F; border-color: #34C38F; color: #fff; }
/* Тоқсандар — ашылатын бөлімдер */
.ls-q { border-radius: 20px; background: rgba(255,255,255,.6); border: 1px solid #E3ECF7; }
.ls-q > summary { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 0 16px; cursor: pointer; list-style: none; } .ls-q > summary::-webkit-details-marker { display: none; }
.ls-qt { font-family: 'Onest', sans-serif; font-weight: 800; font-size: 18px; }
.ls-qp { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; color: #3B5566; font-variant-numeric: tabular-nums; }
.ls-qp > i { width: 70px; height: 6px; border-radius: 6px; background: #E3EDF6; overflow: hidden; display: block; } .ls-qp > i > i { display: block; height: 100%; background: linear-gradient(90deg, #4BBAFF, #20C997); }
.ls-qchev { color: #7C93A8; transition: transform .2s; flex: none; } .ls-q[open] > summary .ls-qchev { transform: rotate(90deg); }
.ls-q:not(:has(.ls-qp)) > summary .ls-qchev { margin-left: auto; }
.ls-qnote { margin: 0 12px 12px; padding: 12px 14px; border-radius: 14px; background: #fff; border: 2px dashed #D5E3EF; color: #4D6473; font-weight: 600; font-size: 14px; }
.ls-list { margin: 0; padding: 0 8px 10px; list-style: none; display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
@media (min-width: 900px) { .ls-list { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.ls-wkg.multi { border-radius: 16px; background: rgba(255,255,255,.55); padding: 6px; display: grid; gap: 4px; }
.ls-wkh { margin: 2px 6px 0; font-size: 12px; font-weight: 800; color: #4D6473; }
.ls-row { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-height: 60px; padding: 8px 10px; border-radius: 14px; background: #fff; border: 1.5px solid #EAF0F7; color: inherit; text-decoration: none; }
a.ls-row:hover { border-color: #BFDDF7; }
.ls-ic { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; background: #F2F7FC; font-size: 22px; font-weight: 900; color: #1E7A4C; }
.ls-tx { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ls-tx b { font-size: 14.5px; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .ls-tx b em { font-style: normal; font-weight: 600; color: #4D6473; }
.ls-tx small { font-size: 12px; color: #5B6B79; font-weight: 600; }
.ls-st { white-space: nowrap; } .ls-st i { font-style: normal; color: #DCE6EF; font-size: 14px; } .ls-st i.on { color: #FFC233; }
.ls-pf { font-size: 11.5px; font-weight: 700; color: #1F6FB0; background: #E8F5FF; padding: 4px 8px; border-radius: 999px; white-space: nowrap; max-width: 110px; overflow: hidden; text-overflow: ellipsis; }
.ls-go { color: #9AB0C4; }
.ls-row.done { background: #F4FCF8; border-color: #CBEEDC; } .ls-row.done .ls-ic { background: #DDF5E9; }
.ls-row.next { border-color: #4BBAFF; box-shadow: 0 0 0 3px rgba(75,186,255,.18); }
.ls-row.extra { background: #FFFBEE; }
.ls-row.soon, .ls-row.empty { background: rgba(255,255,255,.5); } .ls-row.empty { border-style: dashed; color: #8AA0B0; }
.ls-h2 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: 18px; display: flex; align-items: baseline; gap: 8px; } .ls-h2 small { font-size: 13px; color: #5B6B79; font-weight: 700; }
.ls-badges > div { margin-top: 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 8px; }
.ls-b { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 6px; border-radius: 16px; background: rgba(255,255,255,.6); filter: grayscale(1); opacity: .55; text-align: center; } .ls-b.on { filter: none; opacity: 1; background: #FFF8E1; }
.ls-b span { font-size: 26px; } .ls-b b { font-size: 12.5px; line-height: 1.25; }
.ls-note { font-size: 12.5px; color: #5B6B79; }
@media (max-width: 560px) {
  .ls-next { grid-template-columns: auto minmax(0, 1fr); padding: 14px; gap: 12px; } .ls-next-go { grid-column: 1 / -1; justify-content: center; }
  .ls-next-i { width: 46px; height: 46px; font-size: 28px; } .ls-next-t b { font-size: 17px; }
  .ls-badges > div { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ls-row { grid-template-columns: 40px minmax(0, 1fr) auto; } .ls-row .ls-pf { display: none; }
}
`
