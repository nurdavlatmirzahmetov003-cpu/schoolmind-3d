// Class Pulse · 10 минуттық сынып жаттығуы: мұғалім жағдаят тағайындайды, оқушылар жұппен екі рөлді ойнайды.
// Мұғалім әр өлшем бойынша неше жұп орындағанын белгілейді → жиынтықтан қай дағдыны қайта жаттықтыру керегі шығады.
// Жеке күнделік пен чат мәтіндері есепке кірмейді — тек жұптардың анонимді жиынтық саны.
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, Play, Pause, RotateCcw, Users, Timer, Check, Minus, Plus, Lightbulb, ShieldCheck } from 'lucide-react'
import { useApp } from '../lib/store'
import { CLASS_CASES, CRITERIA } from '../data/eqPath'
import { uiSound, chime } from '../lib/fx'

const PHASES = [['roles', 'Рөл бөлу және оқу', 2], ['play', 'Жұппен ойнау', 5], ['reflect', 'Рөл ауыстырып, ой бөлісу', 3]]
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export default function ClassPractice() {
  const { s, set } = useApp()
  const [cid, setCid] = useState(CLASS_CASES[0].id)
  const [left, setLeft] = useState(600)
  const [run, setRun] = useState(false)
  const [pairs, setPairs] = useState(12)
  const [tally, setTally] = useState(Object.fromEntries(CRITERIA.map(c => [c.id, 0])))
  const C = CLASS_CASES.find(c => c.id === cid)
  useEffect(() => { if (!run) return; const t = setInterval(() => setLeft(l => { if (l <= 1) { setRun(false); chime('win'); return 0 } return l - 1 }), 1000); return () => clearInterval(t) }, [run])
  const elapsed = 600 - left
  const phase = elapsed < 120 ? 0 : elapsed < 420 ? 1 : 2
  const pct = useMemo(() => Object.fromEntries(CRITERIA.map(c => [c.id, pairs ? Math.round((tally[c.id] / pairs) * 100) : 0])), [tally, pairs])
  const weakest = CRITERIA.reduce((a, c) => pct[c.id] < pct[a.id] ? c : a, CRITERIA[0])
  const history = s.classPractice || []
  const saveRun = () => { set(x => ({ ...x, classPractice: [...(x.classPractice || []), { date: new Date().toISOString(), case: cid, pairs, tally, pct }].slice(-50) })); chime('ok') }
  const bump = (id, d) => setTally(t => ({ ...t, [id]: Math.max(0, Math.min(pairs, t[id] + d)) }))
  return (
    <div className="cp">
      <style>{CSS}</style>
      <a href="#/teacher" className="cp-back" onClick={() => uiSound('tap')}><ChevronLeft size={18} />Class Pulse</a>
      <h1 className="cp-h1"><Users />10 минуттық сынып жаттығуы</h1>
      <p className="cp-sub">Бір жағдаятты тағайындаңыз, оқушылар жұппен екі рөлді ойнайды. Соңында әр өлшем бойынша неше жұп орындағанын белгілеңіз.</p>
      <div className="cp-grid">
        <section className="cp-card">
          <h3>1. Жағдаят</h3>
          <div className="cp-cases">{CLASS_CASES.map(c => <button key={c.id} className={cid === c.id ? 'on' : ''} onClick={() => { setCid(c.id); uiSound('tap') }}><b>{c.title}</b><small>{c.text}</small></button>)}</div>
          <div className="cp-roles">{C.roles.map((r, i) => <div key={r}><span>{i === 0 ? 'A' : 'B'}</span><b>{r}</b></div>)}</div>
          <div className="cp-proj"><b>{C.title}</b><p>{C.text}</p><small>Мақсат: екі жақты тыңдау · ашық сұрақ · ортақ шешім · кінәламау</small></div>
        </section>
        <section className="cp-card">
          <h3>2. Таймер</h3>
          <div className="cp-timer"><Timer size={26} /><b>{fmt(left)}</b></div>
          <div className="cp-phases">{PHASES.map(([k, t, m], i) => <div key={k} className={i === phase && (run || elapsed) ? 'on' : i < phase ? 'past' : ''}><i>{m} мин</i>{t}</div>)}</div>
          <div className="cp-ctl"><button onClick={() => { setRun(r => !r); uiSound('tap') }}>{run ? <Pause size={18} /> : <Play size={18} />}{run ? 'Кідірту' : 'Бастау'}</button><button className="ghost" onClick={() => { setRun(false); setLeft(600) }}><RotateCcw size={18} />Қайта</button></div>
          <h3 className="mt">3. Жиынтық нәтиже</h3>
          <div className="cp-pairs"><span>Жұп саны</span><button onClick={() => setPairs(p => Math.max(1, p - 1))} aria-label="Азайту"><Minus size={16} /></button><b>{pairs}</b><button onClick={() => setPairs(p => Math.min(30, p + 1))} aria-label="Көбейту"><Plus size={16} /></button></div>
          {CRITERIA.map(c => <div key={c.id} className="cp-row"><span><b>{c.kk}</b><i><em style={{ width: pct[c.id] + '%' }} /></i></span><div><button onClick={() => bump(c.id, -1)} aria-label="Азайту"><Minus size={14} /></button><b>{tally[c.id]}</b><button onClick={() => bump(c.id, 1)} aria-label="Көбейту"><Plus size={14} /></button></div></div>)}
          <div className="cp-rec"><Lightbulb size={18} /><span><b>Қайта жаттықтыру керек:</b> {weakest.kk} ({pct[weakest.id]}%). {weakest.hint}.</span></div>
          <button className="cp-save" onClick={saveRun}><Check size={18} />Нәтижені сақтау</button>
          <p className="cp-priv"><ShieldCheck size={14} />Тек жұптардың анонимді саны сақталады. Оқушылардың жеке күнделігі мен чаты есепке кірмейді.</p>
        </section>
      </div>
      {history.length > 0 && <section className="cp-card cp-hist"><h3>Өткен жаттығулар</h3>{history.slice(-5).reverse().map((h, i) => { const w = CRITERIA.reduce((a, c) => h.pct[c.id] < h.pct[a.id] ? c : a, CRITERIA[0]); return <div key={i}><small>{new Date(h.date).toLocaleDateString('kk-KZ', { day: 'numeric', month: 'short' })}</small><b>{CLASS_CASES.find(c => c.id === h.case)?.title}</b><span>{h.pairs} жұп · әлсіз: {w.kk} {h.pct[w.id]}%</span></div> })}</section>}
    </div>
  )
}

const CSS = `
.cp { font-family: var(--ff-text); }
.cp-back { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #2F95CF; font-size: 15px; }
.cp-h1 { display: flex; align-items: center; gap: 12px; margin: 8px 0 0; font-family: 'Onest', sans-serif; font-size: clamp(26px, 3vw, 42px); font-weight: 800; color: var(--ink); } .cp-h1 svg { width: 1em; height: 1em; color: #45A6E0; }
.cp-sub { margin: 6px 0 0; color: var(--muted); font-size: 15px; }
.cp-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; margin-top: 16px; }
.cp-card { padding: 20px; border-radius: 24px; background: rgba(255,255,255,.78); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 16px 34px -28px rgba(50, 141, 190,.6); min-width: 0; } .cp-card h3 { margin: 0 0 10px; font-size: 18px; color: var(--ink); } .cp-card h3.mt { margin-top: 18px; }
.cp-cases { display: flex; flex-direction: column; gap: 8px; } .cp-cases button { padding: 12px 14px; border-radius: 16px; background: #fff; border: 1.5px solid var(--line); text-align: left; } .cp-cases .on { border-color: #3EADF0; background: #F0F9FF; } .cp-cases b { display: block; font-size: 15px; color: var(--ink); } .cp-cases small { font-size: 13px; color: var(--muted); }
.cp-roles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; } .cp-roles div { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; background: #F4FBFF; } .cp-roles span { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-weight: 800; background: linear-gradient(160deg, #56BEFF, #3E9BEA); flex: none; } .cp-roles b { font-size: 14px; color: var(--ink); }
.cp-proj { margin-top: 12px; padding: 18px; border-radius: 18px; color: #fff; background: linear-gradient(140deg, #4BBAFF, #54CEFF 60%, #38C8F2); } .cp-proj b { font-size: 20px; } .cp-proj p { margin: 6px 0; font-size: 16px; line-height: 1.45; } .cp-proj small { opacity: .9; }
.cp-timer { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 14px; border-radius: 18px; background: #F0F9FF; color: #2F95CF; } .cp-timer b { font-family: 'Onest', sans-serif; font-size: 46px; font-variant-numeric: tabular-nums; }
.cp-phases { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 10px; } .cp-phases div { padding: 8px; border-radius: 12px; background: #fff; border: 1.5px solid var(--line); font-size: 12.5px; font-weight: 700; color: var(--muted); text-align: center; } .cp-phases i { display: block; font-style: normal; font-size: 11px; } .cp-phases .on { border-color: #3EADF0; color: #2F95CF; background: #F0F9FF; } .cp-phases .past { opacity: .5; }
.cp-ctl { display: flex; gap: 8px; margin-top: 10px; } .cp-ctl button { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 46px; border-radius: 14px; color: #fff; font-weight: 700; background: linear-gradient(180deg, #56BEFF, #2F9DE0); } .cp-ctl .ghost { background: #E6F5FF; color: #2F95CF; }
.cp-pairs { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; } .cp-pairs span { flex: 1; font-weight: 700; color: var(--ink); } .cp-pairs b { min-width: 28px; text-align: center; font-size: 18px; } .cp-pairs button, .cp-row button { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; background: #EDF8FF; color: #2F95CF; }
.cp-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid #E9F2F8; } .cp-row > span { flex: 1; min-width: 0; } .cp-row > span b { display: block; font-size: 14px; color: var(--ink); } .cp-row i { display: block; height: 7px; margin-top: 5px; border-radius: 999px; background: #E9F2F8; overflow: hidden; } .cp-row em { display: block; height: 100%; background: linear-gradient(90deg, #3EADF0, #3E9BEA); }
.cp-row > div { display: flex; align-items: center; gap: 6px; } .cp-row > div b { min-width: 22px; text-align: center; }
.cp-rec { display: flex; gap: 8px; align-items: flex-start; margin-top: 12px; padding: 12px 14px; border-radius: 14px; background: #FFF4DA; color: #6B4A00; font-size: 14px; line-height: 1.4; } .cp-rec svg { flex: none; margin-top: 2px; }
.cp-save { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 48px; margin-top: 12px; border-radius: 14px; color: #fff; font-weight: 700; background: linear-gradient(180deg, #2FCB98, #17A57A); }
.cp-priv { display: flex; align-items: center; gap: 6px; margin: 10px 0 0; font-size: 12.5px; color: var(--muted); }
.cp-hist { margin-top: 16px; } .cp-hist div { display: flex; flex-wrap: wrap; gap: 10px; align-items: baseline; padding: 8px 0; border-top: 1px solid #E9F2F8; } .cp-hist small { color: var(--muted); } .cp-hist b { color: var(--ink); } .cp-hist span { color: var(--muted); font-size: 13.5px; }
@media (max-width: 1023px) { .cp-grid { grid-template-columns: minmax(0, 1fr); } .cp-roles { grid-template-columns: 1fr; } }
`
