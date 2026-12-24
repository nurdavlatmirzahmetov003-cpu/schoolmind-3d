// Жиі қойылатын сұрақтар (v3, 5-кезең): іздеу жолы бар ашылатын тізім; әр жауаптың астында — осы сыныптың сәйкес сабақтары.
import { useMemo, useState } from 'react'
import { Search, X, ChevronRight } from 'lucide-react'
import { FAQ } from '../data/faq'
import { weeksOf, useGrades } from './catalog'
import { LessonTabs } from './LessonTabs'
import { IconButton, EmptyState } from './ui'

const norm = (s) => String(s || '').toLowerCase()

export default function Faq({ grade }) {
  const [q, setQ] = useState('')
  useGrades([grade])
  // Сұрақтың тегтері осы сыныптың қай сабақтарына сай келеді (ең көбі 2 сілтеме)
  const links = useMemo(() => {
    const seen = new Set()
    const ls = weeksOf(grade).map(w => w.lesson).filter(l => l && !seen.has(l.id) && seen.add(l.id))
    return FAQ.map(f => {
      const tags = f.tags.filter(t => t !== '*')
      if (!tags.length) return []
      return ls.filter(l => { const t = norm([l.title, l.topic, l.section].join(' ')); return tags.some(tag => t.includes(tag)) }).slice(0, 2)
    })
  }, [grade])
  const words = norm(q).split(/\s+/).filter(Boolean)
  const list = FAQ.map((f, i) => ({ f, i })).filter(({ f }) => !words.length || words.every(w => norm(f.q + ' ' + f.a + ' ' + f.tags.join(' ')).includes(w)))
  return (
    <div className="fq">
      <style>{CSS}</style>
      <header className="fq-head"><h1>❓ Жиі қойылатын сұрақтар</h1><p>{FAQ.length} сұрақ · жауаптың астында {grade}-сыныптың сәйкес сабағы</p></header>
      <LessonTabs cur="faq" />
      <label className="fq-search"><Search size={18} aria-hidden="true" />
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Сұрақ іздеу: цикл, екілік, Python…" aria-label="Сұрақ іздеу" />
        {q && <IconButton label="Іздеуді тазалау" onClick={() => setQ('')}><X size={18} /></IconButton>}
      </label>
      {list.length === 0 ? <EmptyState icon="🔍" title="Ештеңе табылмады" text="Басқа сөзбен іздеп көр немесе сабақтағы Білгірден сұра." />
        : <div className="fq-list">{list.map(({ f, i }) => (
          <details key={i} open={words.length > 0 && list.length <= 3}>
            <summary><span>{f.q}</span><ChevronRight size={18} aria-hidden="true" /></summary>
            <p>{f.a}</p>
            {links[i]?.length > 0 && <div className="fq-links">{links[i].map(l => <a key={l.id} href={'#/lessons/' + l.id}><span aria-hidden="true">{l.icon}</span>{l.title}</a>)}</div>}
          </details>))}</div>}
    </div>
  )
}

const CSS = `
.fq { max-width: 860px; margin: 0 auto; padding: 4px 0 90px; display: flex; flex-direction: column; gap: 12px; color: #17324D; }
.fq-head h1 { font-family: 'Onest', sans-serif; font-size: clamp(24px, 3vw, 32px); font-weight: 800; letter-spacing: -0.02em; }
.fq-head p { margin-top: 4px; color: #4D6473; font-size: 13.5px; }
.fq-search { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 0 6px 0 14px; border-radius: 16px; background: #fff; border: 1.5px solid #DCE7F5; color: #4F6B88; }
.fq-search:focus-within { border-color: #2F7BEA; box-shadow: 0 0 0 3px rgba(47,123,234,.28); }
.fq-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: 600 16px var(--ff-text, sans-serif); color: #17324D; min-height: 48px; }
.fq-list { display: grid; gap: 8px; }
.fq-list details { border-radius: 16px; background: rgba(255,255,255,.94); border: 1px solid #E3ECF7; }
.fq-list summary { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 52px; padding: 8px 14px; cursor: pointer; font-weight: 800; font-size: 15px; color: #1D4F9A; list-style: none; }
.fq-list summary::-webkit-details-marker { display: none; } .fq-list summary svg { flex: none; color: #5D7699; transition: transform .2s; } .fq-list details[open] summary svg { transform: rotate(90deg); }
.fq-list p { margin: 0; padding: 0 14px 12px; font-size: 15px; line-height: 1.55; color: #33475C; }
.fq-links { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 14px 14px; }
.fq-links a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border-radius: 12px; background: #EEF5FF; color: #1D4F9A; font-weight: 700; font-size: 13.5px; text-decoration: none; }
`
