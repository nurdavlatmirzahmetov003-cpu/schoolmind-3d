// Ойыннан кейінгі рефлексия: не сезіндім → не қиын болды → өзім туралы не білдім → қайда қолданамын →
// «Бүгін қолданып көр» шағын әрекеті. Жауаптар тек оқушының өз құрылғысы/аккаунтында (мұғалім есебіне кірмейді).
import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, Check, Lightbulb } from 'lucide-react'
import { useApp } from '../lib/store'
import { Modal } from './ui'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { REFLECT_Q, TODAY_ACTIONS } from '../data/eqPath'
import { uiSound, chime } from '../lib/fx'

export default function Reflection({ open, onClose, game = '' }) {
  const { set, reward } = useApp()
  const [i, setI] = useState(0)
  const [a, setA] = useState({})
  const [act, setAct] = useState(null)
  const total = REFLECT_Q.length + 1
  const q = REFLECT_Q[i]
  const up = (k, v) => setA(x => ({ ...x, [k]: v }))
  const toggle = (k, v) => setA(x => { const l = x[k] || []; return { ...x, [k]: l.includes(v) ? l.filter(y => y !== v) : [...l, v] } })
  const done = () => {
    set(x => ({ ...x, skills: { ...(x.skills || {}), reflections: [...(x.skills?.reflections || []), { game, date: new Date().toISOString(), ...a, action: act }].slice(-200), applyLog: act ? [...(x.skills?.applyLog || []), { action: act, game, date: new Date().toISOString(), status: null }].slice(-200) : x.skills?.applyLog } }))
    reward({ xp: 15, coins: 4, reason: 'Ойыннан кейінгі рефлексия' }); chime('win'); onClose()
    setI(0); setA({}); setAct(null)
  }
  const can = i < REFLECT_Q.length ? (q.type === 'text' ? true : (a[q.id] || []).length > 0) : !!act
  return (
    <Modal open={open} onClose={onClose} title="Ой жүгірту · рефлексия">
      <style>{CSS}</style>
      <div className="rf-prog">{Array.from({ length: total }, (_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</div>
      <motion.div key={i} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}>
        {i < REFLECT_Q.length ? <>
          <h3 className="rf-q">{q.q}</h3>
          {q.type === 'emotions' && <div className="rf-emo">{EMO_KEYS.map(k => <button key={k} type="button" className={(a.feel || []).includes(k) ? 'on' : ''} onClick={() => { toggle('feel', k); uiSound('pop') }}><span>{EMOTIONS[k].emoji}</span>{EMOTIONS[k].kk}</button>)}</div>}
          {q.type === 'text' && <><textarea className="rf-ta" value={a[q.id] || ''} onChange={(e) => up(q.id, e.target.value)} placeholder={q.ph} maxLength={600} /><p className="rf-note">Міндетті емес — қаласаң өткізіп жібер.</p></>}
          {q.type === 'chips' && <div className="rf-chips">{q.opts.map(o => <button key={o} type="button" className={(a[q.id] || []).includes(o) ? 'on' : ''} onClick={() => { toggle(q.id, o); uiSound('tap') }}>{o}</button>)}</div>}
        </> : <>
          <h3 className="rf-q"><Lightbulb size={22} />Бүгін қолданып көр</h3>
          <p className="rf-note">Ойында үйренгенді өмірде қолдануға бір шағын әрекет таңда. Кейін «Менің EQ жолым» бетінде белгілейсің.</p>
          <div className="rf-acts">{TODAY_ACTIONS.map(t => <button key={t} type="button" className={act === t ? 'on' : ''} onClick={() => { setAct(t); uiSound('tap') }}>{t}</button>)}</div>
        </>}
      </motion.div>
      <div className="rf-nav">
        {i > 0 && <button type="button" className="rf-back" onClick={() => setI(i - 1)}>Артқа</button>}
        {i < total - 1 ? <button type="button" className="rf-next" disabled={!can} onClick={() => setI(i + 1)}>Келесі<ChevronRight size={18} /></button>
          : <button type="button" className="rf-next" disabled={!can} onClick={done}>Аяқтау<Check size={18} /></button>}
      </div>
    </Modal>
  )
}

const CSS = `
.rf-prog { display: flex; gap: 6px; } .rf-prog i { flex: 1; height: 6px; border-radius: 999px; background: #E4EFF7; } .rf-prog i.on { background: linear-gradient(90deg, #56BEFF, #3E9BEA); }
.rf-q { display: flex; align-items: center; gap: 8px; margin: 16px 0 10px; font-family: 'Onest', sans-serif; font-size: 20px; font-weight: 800; color: var(--ink); line-height: 1.3; }
.rf-emo { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; } .rf-emo button { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 4px; border-radius: 14px; background: #fff; border: 1.5px solid var(--line); font-size: 12.5px; font-weight: 700; color: var(--ink); } .rf-emo span { font-size: 26px; } .rf-emo .on { border-color: #3EADF0; background: #F0F9FF; }
.rf-chips { display: flex; flex-wrap: wrap; gap: 8px; } .rf-chips button { padding: 10px 14px; border-radius: 999px; background: #fff; border: 1.5px solid var(--line); font-weight: 700; font-size: 14px; color: var(--ink); } .rf-chips .on { background: #3EADF0; color: #fff; border-color: transparent; }
.rf-ta { width: 100%; min-height: 110px; padding: 12px 14px; border-radius: 16px; border: 1.5px solid var(--line); background: #fff; font-size: 15px; resize: vertical; outline: none; color: var(--ink); } .rf-ta:focus { border-color: #7BCCFF; }
.rf-note { margin: 6px 0 0; font-size: 13px; color: var(--muted); }
.rf-acts { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; } .rf-acts button { padding: 12px 14px; border-radius: 14px; background: #fff; border: 1.5px solid var(--line); text-align: left; font-size: 14.5px; color: var(--ink); } .rf-acts .on { border-color: #3EADF0; background: #F0F9FF; font-weight: 700; }
.rf-nav { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; } .rf-back { height: 46px; padding: 0 16px; border-radius: 14px; background: #EDF8FF; color: #2F95CF; font-weight: 700; }
.rf-next { display: inline-flex; align-items: center; gap: 6px; height: 46px; padding: 0 20px; border-radius: 14px; color: #fff; font-weight: 700; background: linear-gradient(180deg, #56BEFF, #2F9DE0); } .rf-next:disabled { opacity: .5; }
@media (max-width: 560px) { .rf-emo { grid-template-columns: repeat(2, 1fr); } }
`
