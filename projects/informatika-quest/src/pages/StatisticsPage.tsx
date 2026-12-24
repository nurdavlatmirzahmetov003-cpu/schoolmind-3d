import { Award, BarChart3, Flame, ListChecks, Sparkles, Star, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import AnalyticsCharts from '../charts/AnalyticsCharts'
import { tasks } from '../data/tasks'
import { useAppStore } from '../store/useAppStore'
import { averageScore, levelInfo, prettyDate } from '../utils/score'
import PlannerAnalytics from '../components/PlannerAnalytics'

const icons = { algorithm: '⚙️', code: '⌨️', cyber: '🛡️', data: '💾' } as const

export default function StatisticsPage() {
  const { student, results } = useAppStore()
  const avg = averageScore(results)
  const level = levelInfo(avg)
  const entries = Object.values(results)
  const correct = entries.reduce((s, r) => s + r.correct, 0)
  const all = entries.reduce((s, r) => s + r.correct + r.incorrect, 0)
  const accuracy = all ? Math.round((correct / all) * 100) : 0
  const remaining = tasks.filter(t => !results[t.id])
  const ranked = [...entries].sort((a, b) => b.score - a.score)
  const best = ranked[0]
  const weakest = ranked[ranked.length - 1]
  const title = (id: string) => tasks.find(t => t.id === id)?.title ?? '—'

  const insight = remaining[0]
    ? {
        kicker: 'КЕЛЕСІ ҚАДАМ',
        title: `${remaining[0].title} әлі күтіп тұр`,
        body: `4 тақырыптың ${remaining.length}і аяқталмаған. Оны бітірсең, аналитика толық болады және мақтау қағазы ашылады.`,
        to: `/tasks/${remaining[0].id}`,
        cta: 'Тапсырманы бастау',
      }
    : weakest && weakest.score < 8
      ? {
          kicker: 'ЖАТТЫҒУ',
          title: `${title(weakest.taskId)} — әлсіз тұс`,
          body: `Осы тақырыпта ${weakest.score}/10. Қайта өтіп, орташа баллды көтер.`,
          to: `/tasks/${weakest.taskId}`,
          cta: 'Қайта өту',
        }
      : {
          kicker: 'МАРАПАТ',
          title: 'Барлық тақырып аяқталды',
          body: 'Нәтиже тұрақты. Мақтау қағазын жүктеп, жетістігіңді бөліс.',
          to: '/certificate',
          cta: 'Мақтау қағазын көру',
        }

  const kpis = [
    ['Орташа балл', `${avg.toFixed(1)} / 10`, `${level.number}-деңгей — ${level.name}`, Star],
    ['Дәлдік', all ? `${accuracy}%` : '—', all ? `${correct} дұрыс / ${all - correct} қате` : 'Жауаптар әлі жоқ', Target],
    ['Орындалды', `${entries.length} / 4`, remaining.length ? `${remaining.length} тақырып қалды` : 'Барлығы аяқталды', ListChecks],
    ['Оқу сериясы', `${student.streak} күн`, `${student.xp} XP жиналды`, Flame],
  ] as const

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Оқу аналитикасы</h1>
          <p>Нәтижелеріңді салыстырып, даму бағытыңды анықта.</p>
        </div>
        <span className="status-pill">{entries.length} / 4 ТАҚЫРЫП</span>
      </div>

      <PlannerAnalytics/>
      <div className="section-title assessment-title"><h2>Информатика нәтижелері</h2></div>
      {entries.length === 0 ? (
        <article className="empty-state card" role="status">
          <BarChart3 aria-hidden />
          <h2>Аналитика әлі бос</h2>
          <p>Бірінші тапсырманы аяқтағанда ұпай, дәлдік және тақырыптық салыстыру осында пайда болады.</p>
          <Link className="primary" to="/tasks">Тапсырмаларды бастау</Link>
        </article>
      ) : (
        <>
          <section className="analytics-hero card" aria-labelledby="insight-title">
            <div>
              <span className="eyebrow">{insight.kicker}</span>
              <h2 id="insight-title">{insight.title}</h2>
              <p>{insight.body}</p>
              <div className="level-line">
                <i className="level-dot" style={{ color: level.color, background: level.color }} />
                <span>{level.number}-деңгей — {level.name}</span>
              </div>
              <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level.progress)} aria-label="Деңгей прогресі">
                <span style={{ width: `${level.progress}%` }} />
              </div>
              <small className="level-next">{level.next}</small>
              <Link className="primary insight-cta" to={insight.to}>{insight.cta}</Link>
            </div>
            <ul className="insight-meta">
              <li>
                <Sparkles aria-hidden />
                <div>
                  <span>Ең жақсы</span>
                  <b>{best ? `${title(best.taskId)} · ${best.score}/10` : '—'}</b>
                </div>
              </li>
              <li>
                <Award aria-hidden />
                <div>
                  <span>Әлсіз тақырып</span>
                  <b>{weakest ? `${title(weakest.taskId)} · ${weakest.score}/10` : '—'}</b>
                </div>
              </li>
              <li>
                <Star aria-hidden />
                <div>
                  <span>XP прогресі</span>
                  <b>{student.xp % 500} / 500 келесі шеңберге</b>
                </div>
              </li>
            </ul>
          </section>

          <section className="analytics-kpis" aria-label="Негізгі көрсеткіштер">
            {kpis.map(([label, value, hint, Icon]) => (
              <article className="stat card" key={label}>
                <div className="stat-top"><span>{label}</span><Icon aria-hidden /></div>
                <strong>{value}</strong>
                <small>{hint}</small>
              </article>
            ))}
          </section>

          <section className="analytics-split">
            <article className="section-card card">
              <div className="section-title">
                <h2>Тақырыптар бойынша прогресс</h2>
                <Link className="text-link" to="/tasks">Барлығын көру →</Link>
              </div>
              <ul className="topic-list">
                {tasks.map(t => {
                  const r = results[t.id]
                  return (
                    <li key={t.id}>
                      <Link className="topic-row" to={`/tasks/${t.id}`} aria-label={`${t.title}: ${r ? `${r.score} балл, ${prettyDate(r.completedAt)}` : 'орындалмаған'}`}>
                        <span className="mini-icon" aria-hidden>{icons[t.id]}</span>
                        <div>
                          <b>{t.title}</b>
                          <span>{r ? `Орындалды · ${prettyDate(r.completedAt)}` : 'Сені күтіп тұр'}</span>
                        </div>
                        <strong>{r ? `${r.score}/10` : '—'}</strong>
                      </Link>
                      <div className="bar" aria-hidden="true"><span style={{ width: r ? `${r.score * 10}%` : '0%', background: t.color }} /></div>
                    </li>
                  )
                })}
              </ul>
            </article>
            <AnalyticsCharts results={results} />
          </section>
        </>
      )}
    </>
  )
}
