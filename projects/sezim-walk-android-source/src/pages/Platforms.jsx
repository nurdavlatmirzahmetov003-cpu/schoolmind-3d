// 9-кезең: практикалық платформалар хабы — Ayala құралдары және сыртқы платформалар, сынып бойынша сүзгі.
import { useMemo, useState } from 'react'
import { platformList } from '../data/platforms'
import PlatformCard from '../components/PlatformCard'
import { LessonTabs } from '../lesson/LessonTabs'

const BANDS = [{ id: 'all', t: 'Барлығы' }, { id: '1-4', t: '1–4', r: [1, 4] }, { id: '5-9', t: '5–9', r: [5, 9] }, { id: '10-11', t: '10–11', r: [10, 11] }]

export default function Platforms() {
  const [band, setBand] = useState('all')
  const list = useMemo(() => {
    const b = BANDS.find(x => x.id === band)
    return platformList().filter(p => !b.r || (p.grades && p.grades[0] <= b.r[1] && p.grades[1] >= b.r[0]))
  }, [band])
  const own = list.filter(p => p.own), ext = list.filter(p => !p.own)
  return (
    <div className="pfh">
      <style>{CSS}</style>
      <header className="pfh-head">
        <h1>Практикалық платформалар</h1>
        <p>Сабақтағы тапсырмаларды осы жерде орындаймыз. «Қалай?» батырмасы 3 қадаммен көрсетеді.</p>
      </header>
      <LessonTabs cur="platforms" />
      <div className="pfh-bands" role="radiogroup" aria-label="Сынып бойынша сүзгі"><span>Сынып:</span>{BANDS.map(b => <button key={b.id} type="button" role="radio" aria-checked={band === b.id} className={band === b.id ? 'on' : ''} onClick={() => setBand(b.id)}>{b.t}</button>)}</div>
      {own.length > 0 && <section><h2>🤖 Ayala құралдары <small>тіркелусіз, сайттың ішінде</small></h2><div className="pfh-grid">{own.map(p => <PlatformCard key={p.id} id={p.id} slim />)}</div></section>}
      {ext.length > 0 && <section><h2>🌐 Сыртқы платформалар <small>жаңа терезеде ашылады</small></h2><div className="pfh-grid">{ext.map(p => <PlatformCard key={p.id} id={p.id} slim />)}</div></section>}
      <p className="pfh-note">Логотиптер — платформалардың өз белгілері; олар тек платформаны тану үшін көрсетіледі. Сыртқы сайттарға жеке деректеріңді ата-анаңның немесе мұғалімнің рұқсатынсыз енгізбе.</p>
    </div>
  )
}

const CSS = `
.pfh { max-width: 1180px; margin: 0 auto; padding: 8px 0 90px; display: flex; flex-direction: column; gap: 14px; }
.pfh-head h1 { font-family: 'Onest', sans-serif; font-size: clamp(24px, 3vw, 34px); font-weight: 800; letter-spacing: -0.02em; color: #17324D; }
.pfh-head p { margin-top: 6px; color: #4A6078; max-width: 720px; }
.pfh-bands { display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 16px; background: #EEF3F9; width: fit-content; max-width: 100%; }
.pfh-bands span { padding: 0 8px 0 6px; font-size: 13px; font-weight: 800; color: #4D6473; }
.pfh-bands button { min-height: 44px; min-width: 52px; padding: 0 12px; border-radius: 12px; border: 0; background: transparent; font-weight: 800; color: #3C5A7A; cursor: pointer; white-space: nowrap; }
.pfh-bands button.on { background: #fff; color: #17324D; box-shadow: 0 2px 8px -4px rgba(30,60,90,.4); }
.pfh h2 { font-size: 19px; font-weight: 800; color: #17324D; margin-bottom: 12px; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.pfh h2 small { font-size: 13px; font-weight: 600; color: #4F6B88; }
.pfh-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; align-items: start; }
.pfh-note { font-size: 12.5px; color: #4F6B88; }
@media (max-width: 560px) { .pfh-grid { grid-template-columns: 1fr; } }
`
