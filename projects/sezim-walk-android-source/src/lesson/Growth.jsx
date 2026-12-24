// 10-кезең: «Менің өсуім» — апталар бойынша белсенділік, бөлімдер бойынша меңгеру деңгейі, рефлексия тарихы, белгілер.
// Деректер тек осы құрылғыда (s.lessons): сабақтың ең жақсы квиз нәтижесі (best), жұлдыз, күн, рефлексия.
import { useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft } from 'lucide-react'
import { weeksOf, lessonById, curriculumOf, subjectOf, useGrades, gradeOfId } from './catalog'
import { useLessonGame, totalStars, streakOf, BADGES, rankOf } from './game'
import { FAQ, faqFor } from '../data/faq'
import { Button } from './ui'
import { LessonTabs } from './LessonTabs'

const LIGHT = { green: '🟢', yellow: '🟡', red: '🔴' }
const THUMB = { up: '👍', side: '👌', down: '👎' }
const level = (v) => v >= 0.85 ? { t: 'Шебер', c: '#1E9E62' } : v >= 0.7 ? { t: 'Жақсы', c: '#2F7BEA' } : v >= 0.4 ? { t: 'Дамуда', c: '#E0A100' } : { t: 'Бастау', c: '#E0645A' }
// Дүйсенбіден басталатын апта
const ymd = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0')
const weekStart = (d) => { const x = new Date(d + 'T00:00:00'); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return ymd(x) }
const fmt = (iso) => { const d = new Date(iso + 'T00:00:00'); return d.getDate() + '.' + String(d.getMonth() + 1).padStart(2, '0') }

export default function Growth({ grade }) {
  const { L } = useLessonGame()
  const done = L.done
  useEffect(() => { if (location.hash.includes('faq')) setTimeout(() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }), 300) }, [])
  const ids = Object.keys(done)
  useGrades([grade, ...ids.map(gradeOfId)])

  // Соңғы 8 апта: сабақ саны және орташа нәтиже
  const weeks = useMemo(() => {
    const now = weekStart(ymd(new Date()))
    const list = []
    for (let k = 7; k >= 0; k--) { const d = new Date(now + 'T00:00:00'); d.setDate(d.getDate() - 7 * k); list.push({ start: ymd(d), n: 0, sum: 0 }) }
    for (const id of ids) { const e = done[id]; if (!e.at) continue; const w = list.find(x => x.start === weekStart(e.at)); if (w) { w.n++; w.sum += e.best || 0 } }
    return list
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const maxN = Math.max(1, ...weeks.map(w => w.n))

  // Бөлімдер бойынша меңгеру (таңдалған сынып)
  const sections = useMemo(() => {
    const C = curriculumOf(grade)
    const all = weeksOf(grade).map(w => w.lesson).filter(l => l && !l.review && !l.practiceOf)
    return (C?.sections || []).map(sec => {
      const ls = all.filter(l => l.section === sec)
      const got = ls.filter(l => done[l.id])
      const m = got.length ? got.reduce((a, l) => a + (done[l.id].best || 0), 0) / got.length : 0
      return { sec, total: ls.length, done: got.length, m }
    }).filter(x => x.total)
  }, [grade, done])

  const history = useMemo(() => ids.map(id => ({ id, ...done[id], l: lessonById(id) })).filter(x => x.refl).sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 12), [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const stars = totalStars(L), rank = rankOf(stars)
  const lights = history.reduce((a, h) => { if (h.refl.light) a[h.refl.light] = (a[h.refl.light] || 0) + 1; return a }, {})
  const asked = history.filter(h => h.refl.question).slice(0, 5)

  return (
    <div className="gr">
      <style>{CSS}</style>
      <header className="gr-head"><h1>📈 Менің өсуім</h1><p>{grade}-сынып · «{subjectOf(grade)}». Деректер тек сенің құрылғыңда сақталады.</p></header>
      <LessonTabs cur="growth" />

      <section className="gr-kpi">
        <div><span>🎓</span><b>{ids.length}</b><small>өткен сабақ</small></div>
        <div><span>⭐</span><b>{stars}</b><small>жұлдыз</small></div>
        <div><span>🔥</span><b>{streakOf(L.days)}</b><small>күн қатарынан</small></div>
        <div><span>{rank.e}</span><b>{rank.t}</b><small>атағың</small></div>
      </section>

      <div className="gr-grid">
        <section className="gr-card">
          <h2>Апталар бойынша</h2>
          <p className="gr-note">Бағанның биіктігі — сабақ саны, түсі — квиздің орташа нәтижесі.</p>
          <div className="gr-weeks">{weeks.map(w => {
            const avg = w.n ? w.sum / w.n : 0, lv = level(avg)
            return <div key={w.start} className="gr-w" title={`${w.n} сабақ · ${Math.round(avg * 100)}%`}>
              <small>{w.n || ''}</small>
              <motion.i initial={{ height: 0 }} animate={{ height: `${(w.n / maxN) * 100}%` }} style={{ background: w.n ? lv.c : '#E6EEF8' }} />
              <span>{fmt(w.start)}</span></div>
          })}</div>
        </section>

        <section className="gr-card">
          <h2>Бөлімдер бойынша меңгеру</h2>
          <p className="gr-note">Меңгеру — өткен сабақтардың квиз нәтижесі; толтырылуы — бөлімнің қанша сабағы өтілгені.</p>
          <div className="gr-secs">{sections.map(x => {
            const lv = level(x.m)
            return <div key={x.sec} className="gr-sec"><p><b>{x.sec}</b><em style={{ color: x.done ? lv.c : '#5D7699' }}>{x.done ? `${lv.t} · ${Math.round(x.m * 100)}%` : 'әлі басталмады'}</em></p>
              <div className="gr-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${(x.done / x.total) * 100}%` }} style={{ background: x.done ? lv.c : '#CFDCF0' }} /></div>
              <small>{x.done} / {x.total} сабақ</small></div>
          })}</div>
        </section>
      </div>

      <section className="gr-card">
        <h2>Рефлексия тарихы</h2>
        {history.length === 0 ? <p className="gr-note">Сабақты аяқтап, рефлексия жасасаң — осында сақталады.</p> : <>
          <p className="gr-note">Соңғы сабақтарда: 🟢 {lights.green || 0} · 🟡 {lights.yellow || 0} · 🔴 {lights.red || 0}</p>
          <ol className="gr-hist">{history.slice(0, 3).map(h => <HistItem key={h.id} h={h} />)}</ol>
          {history.length > 3 && <details className="gr-more"><summary>Тағы {history.length - 3} жазба</summary><ol className="gr-hist">{history.slice(3).map(h => <HistItem key={h.id} h={h} />)}</ol></details>}
        </>}
      </section>

      <section className="gr-card">
        <h2>Белгілерім</h2>
        <div className="gr-badges">{Object.entries(BADGES).map(([id, b]) => <div key={id} className={L.badges.includes(id) ? 'on' : ''}><span>{b.e}</span><b>{b.t}</b><small>{b.d}</small></div>)}</div>
      </section>

      <section className="gr-card gr-faqlink" id="faq">
        <h2>❓ Жиі қойылатын сұрақтар</h2>
        {asked.length > 0 && <p className="gr-note">Сенің соңғы сұрақтарың: {asked.map(h => `«${h.refl.question}»`).join(', ')}.</p>}
        <Button variant="secondary" href="#/lessons/faq">Сұрақтарды іздеу ({FAQ.length})</Button>
      </section>
    </div>
  )
}

// Рефлексия тарихының бір жазбасы
function HistItem({ h }) {
  return <li><span className="gr-l">{LIGHT[h.refl.light] || '⚪'}</span><div>
    <p><b>{h.l?.title || h.id}</b><small> · {h.at ? fmt(h.at) : ''} · {'★'.repeat(h.stars || 0)}</small></p>
    {h.refl.stars && <p>⭐⭐ {h.refl.stars}</p>}{h.refl.wish && <p>🙏 {h.refl.wish}</p>}
    {h.refl.three?.some(Boolean) && <p>3-2-1: {h.refl.three.filter(Boolean).join(' · ')}</p>}
    {h.refl.thumb && <p>{THUMB[h.refl.thumb]} Басбармақ</p>}
    {h.refl.can?.length > 0 && h.l?.goal && <p>✅ {h.refl.can.map(k => h.l.goal[k]).filter(Boolean).join('; ')}</p>}
  </div></li>
}

export function FaqList({ items, compact = false }) {
  return <div className={'gr-faq' + (compact ? ' compact' : '')}>{items.map((f, i) => (
    <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>))}</div>
}
export { faqFor }

const CSS = `
.gr { max-width: 1120px; margin: 0 auto; padding: 4px 0 90px; display: flex; flex-direction: column; gap: 16px; color: #17324D; }
.gr-back { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; color: #2F7BEA; text-decoration: none; width: fit-content; }
.gr-head h1 { font-family: 'Onest', sans-serif; font-size: clamp(24px, 3vw, 32px); font-weight: 800; letter-spacing: -0.02em; }
.gr-head p, .gr-note { color: #4D6473; font-size: 13.5px; margin-top: 4px; }
.gr-kpi { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.gr-kpi div { display: flex; flex-direction: column; align-items: center; padding: 14px 8px; border-radius: 20px; background: #fff; border: 1px solid #E3ECF7; }
.gr-kpi span { font-size: 24px; } .gr-kpi b { font-size: 20px; text-align: center; } .gr-kpi small { font-size: 12px; color: #4D6473; }
.gr-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; }
.gr-card { padding: 18px; border-radius: 24px; background: rgba(255,255,255,.94); border: 1px solid #E3ECF7; }
.gr-card h2 { font-size: 18px; font-weight: 800; }
.gr-weeks { margin-top: 14px; height: 170px; display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; align-items: end; }
.gr-w { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; }
.gr-w i { width: 100%; max-width: 34px; min-height: 4px; border-radius: 8px 8px 4px 4px; display: block; }
.gr-w small { font-size: 12px; font-weight: 800; color: #3B5566; } .gr-w span { font-size: 11px; color: #4F6B88; }
.gr-secs { margin-top: 12px; display: grid; gap: 12px; }
.gr-sec p { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; } .gr-sec em { font-style: normal; font-weight: 800; font-size: 12.5px; white-space: nowrap; }
.gr-bar { margin-top: 5px; height: 10px; border-radius: 8px; background: #EEF3FA; overflow: hidden; } .gr-bar i { display: block; height: 100%; border-radius: 8px; }
.gr-sec small { font-size: 12px; color: #4F6B88; }
.gr-hist { margin: 12px 0 0; padding: 0; list-style: none; display: grid; gap: 8px; }
.gr-hist li { display: flex; gap: 10px; padding: 10px 12px; border-radius: 16px; background: #F7FAFE; border: 1px solid #E6EEF8; }
.gr-hist .gr-l { font-size: 20px; } .gr-hist p { font-size: 14px; margin-top: 2px; } .gr-hist small { color: #4F6B88; }
.gr-badges { margin-top: 12px; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.gr-badges div { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 12px 8px; border-radius: 16px; background: #F3F6FA; opacity: .45; filter: grayscale(1); }
.gr-badges div.on { opacity: 1; filter: none; background: #FFF8E1; border: 1px solid #FFE3A3; }
.gr-badges span { font-size: 28px; } .gr-badges b { font-size: 13.5px; } .gr-badges small { font-size: 11.5px; color: #4D6473; }
.gr-faq { margin-top: 10px; display: grid; gap: 6px; }
.gr-faq details { border-radius: 14px; background: #F7FAFE; border: 1px solid #E6EEF8; padding: 10px 14px; }
.gr-faq summary { cursor: pointer; font-weight: 700; font-size: 14.5px; color: #1D4F9A; }
.gr-faq p { margin-top: 6px; font-size: 14px; line-height: 1.5; color: #33475C; }
.gr-faq.compact details { padding: 8px 10px; } .gr-faq.compact summary { font-size: 13.5px; } .gr-faq.compact p { font-size: 13px; }
@media (max-width: 760px) { .gr-grid { grid-template-columns: 1fr; } .gr-kpi { grid-template-columns: repeat(2, 1fr); } .gr-weeks { gap: 4px; } }

/* v3 5-кезең: 360 px-ке сыю */
.gr-more { margin-top: 8px; } .gr-more summary { display: flex; align-items: center; min-height: 44px; cursor: pointer; font-weight: 800; font-size: 14px; color: #2F7BEA; }
.gr-faqlink .ui-btn { margin-top: 10px; }
@media (max-width: 560px) {
  .gr-kpi { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; } .gr-kpi div { padding: 10px 4px; border-radius: 16px; }
  .gr-kpi span { font-size: 20px; } .gr-kpi b { font-size: 15px; line-height: 1.2; } .gr-kpi small { font-size: 10.5px; text-align: center; }
  .gr-card { padding: 14px; border-radius: 20px; }
  .gr-weeks { height: 140px; gap: 3px; } .gr-w span { font-size: 9.5px; } .gr-w:nth-child(even) span { visibility: hidden; }
  .gr-badges { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; } .gr-badges div { padding: 10px 4px; } .gr-badges small { display: none; } .gr-badges b { font-size: 12px; line-height: 1.25; }
  .gr-sec p { flex-direction: column; gap: 2px; } .gr-sec em { white-space: normal; }
}
`
