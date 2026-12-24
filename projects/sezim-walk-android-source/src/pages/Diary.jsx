// 32–34-блоктар: Эмоция күнделігі — күнтізбе (05-diary-01), «Жазба қосу» терезесі (05-diary-02), көңіл күй талдауы (05-diary-03)
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, ChevronDown, Lock, Pencil, BarChart3, X, Check, Download, GraduationCap, Users, Heart, Dumbbell, Trophy, Moon, Star, Smartphone, Cloud } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid, ReferenceDot } from 'recharts'
import { useApp, uid } from '../lib/store'
import { EMOTIONS, EMO_KEYS, REASONS } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem } from '../three/library/Props'
import { WritingBot, Crystals } from '../three/library/Diary3D'

const MONTHS = ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан']
const MON_S = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел']
const WD = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жс']
const dkey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const levelOf = (e) => Math.max(1, Math.min(5, Math.round(EMOTIONS[e.emotion].valence * (0.5 + e.intensity / 200) + 2.6)))

export function moodSeries(diary, days = 7) {
  const out = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000), k = dkey(d)
    const items = diary.filter(e => dkey(e.date) === k)
    const v = items.length ? items.reduce((s, e) => s + EMOTIONS[e.emotion].valence * (0.5 + e.intensity / 200), 0) / items.length : null
    const top = items.length ? items.at(-1).emotion : null
    out.push({ day: days <= 7 ? WD[(d.getDay() + 6) % 7] : `${d.getDate()} ${MON_S[d.getMonth()]}`, dateKey: k, value: v === null ? null : +(v + 2.5).toFixed(2), emoji: top ? EMOTIONS[top].emoji : '', emotion: top, count: items.length })
  }
  return out
}
export function distribution(diary) {
  return EMO_KEYS.map(k => ({ key: k, name: EMOTIONS[k].kk, value: diary.filter(e => e.emotion === k).length, color: EMOTIONS[k].color })).filter(x => x.value)
}

export default function Diary({ sub }) {
  const { s, set, reward, unlock } = useApp()
  const [modal, setModal] = useState(sub === 'new' ? { date: new Date().toISOString() } : null)
  const save = (entry) => {
    const isNew = !s.diary.some(e => e.id === entry.id)
    set(x => ({ ...x, diary: isNew ? [...x.diary, entry].sort((a, b) => new Date(a.date) - new Date(b.date)) : x.diary.map(e => e.id === entry.id ? entry : e) }))
    if (isNew) {
      reward({ xp: 15, coins: 6, reason: 'Күнделік жазбасы' })
      if (s.diary.length + 1 >= 3) unlock('diary_3')
      if (s.diary.length + 1 >= 7) unlock('diary_7')
    }
    chime('win'); setModal(null)
    speak(`${EMOTIONS[entry.emotion].kk} жазылды. Сезіміңді байқағаның — үлкен қадам!`)
  }
  return (
    <>
      {sub === 'stats' ? <Analytics hide3d={!!modal} /> : <CalendarView hide3d={!!modal} onAdd={(p) => setModal(p)} onSave={save} />}
      <AnimatePresence>{modal && <EntryModal key="m" init={modal} onClose={() => setModal(null)} onSave={save} />}</AnimatePresence>
    </>
  )
}

// ================= 32: Күнтізбе =================
function CalendarView({ hide3d, onAdd, onSave }) {
  const { s } = useApp()
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [sel, setSel] = useState(dkey(new Date()))
  const [weekly, setWeekly] = useState(false)
  const [menu, setMenu] = useState(false)
  const byDay = useMemo(() => { const m = {}; s.diary.forEach(e => { (m[dkey(e.date)] ||= []).push(e) }); return m }, [s.diary])
  const offset = (month.getDay() + 6) % 7, daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  let cells = Array.from({ length: 42 }, (_, i) => { const n = i - offset + 1; return n >= 1 && n <= daysIn ? new Date(month.getFullYear(), month.getMonth(), n) : null })
  if (weekly) { const sd = new Date(sel); const st = new Date(sd); st.setDate(sd.getDate() - (sd.getDay() + 6) % 7); cells = Array.from({ length: 7 }, (_, i) => new Date(st.getFullYear(), st.getMonth(), st.getDate() + i)) }
  const items = byDay[sel] || [], top = items.at(-1)
  const [note, setNote] = useState(top?.note || '')
  useEffect(() => { setNote(top?.note || '') }, [sel, top?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const selD = new Date(sel)
  const shift = (k) => { uiSound('tap'); setMonth(m => new Date(m.getFullYear(), m.getMonth() + k, 1)) }
  const saveNote = () => { if (top && note !== top.note) onSave({ ...top, note: note.slice(0, 200) }) }
  return (
    <div className="dy">
      <style>{CSS}</style>
      <motion.h1 className="dy-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Эмоция күнделігі</motion.h1>
      <p className="dy-sub">Күн сайынғы көңіл күйіңді белгілеп,<br />өз өзгерістеріңді бақыла.</p>
      {!hide3d && <Slot className="dy-bot" camera={{ position: [0, 1.75, 4.6], fov: 30 }} target={[0, 1.55, 0]} label="Робот күнделікке жазып тұр"><group rotation-y={-0.2}><WritingBot shadow={false} onPoke={() => speak('Бүгін қандай сезімде болдың? Жазып қояйық!')} /></group></Slot>}
      <div className="dy-grid">
        <motion.section className="dy-cal" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <div className="dy-nav">
            <button className="dy-tile" onClick={() => shift(-1)} aria-label="Алдыңғы ай"><ChevronLeft strokeWidth={2.4} /></button>
            <b>{MONTHS[month.getMonth()]} {month.getFullYear()}</b>
            <button className="dy-tile" onClick={() => shift(1)} aria-label="Келесі ай"><ChevronRight strokeWidth={2.4} /></button>
            <div className="dy-view">
              <button onClick={() => setMenu(m => !m)} aria-expanded={menu}>{weekly ? 'Апталық көрініс' : 'Айлық көрініс'}<ChevronDown strokeWidth={2.4} /></button>
              <AnimatePresence>{menu && <motion.div className="dy-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {[[false, 'Айлық көрініс'], [true, 'Апталық көрініс']].map(([w, t]) => <button key={t} onClick={() => { setWeekly(w); setMenu(false) }}>{t}{weekly === w && <Check strokeWidth={3} />}</button>)}
              </motion.div>}</AnimatePresence>
            </div>
          </div>
          <div className="dy-wd">{WD.map(w => <span key={w}>{w}</span>)}</div>
          <div className={`dy-cells ${weekly ? 'wk' : ''}`}>
            {cells.map((d, i) => {
              if (!d) return <span key={i} className="dy-cell empty" />
              const k = dkey(d), it = byDay[k], e = it?.at(-1), on = k === sel, future = d > new Date()
              return (
                <button key={i} className={`dy-cell ${on ? 'on' : ''} ${future ? 'fut' : ''}`} onClick={() => { setSel(k); uiSound('tap') }} aria-label={`${d.getDate()} ${MONTHS[d.getMonth()]}${e ? ' — ' + EMOTIONS[e.emotion].kk : ''}`} aria-pressed={on}>
                  <span className="dy-n">{d.getDate()}</span>
                  {e && (hide3d ? <span className="dy-flat">{EMOTIONS[e.emotion].emoji}</span> : <Slot className="dy-g" camera={{ position: [0, 0, 3.2], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[e.emotion].kk}><EmotionGem emotion={e.emotion} spin={false} glow={false} scale={1.05} /></Slot>)}
                </button>
              )
            })}
          </div>
        </motion.section>
        <motion.aside className="dy-day" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="dy-dh"><h2>{selD.getDate()} {MONTHS[selD.getMonth()].toLowerCase()}</h2><span className="dy-lock"><Lock strokeWidth={2} />Жеке күнделік</span></div>
          <div className="dy-emo">
            {top ? <>
              {!hide3d && <Slot className="dy-big" camera={{ position: [0, 0, 3.1], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[top.emotion].kk}><EmotionGem emotion={top.emotion} scale={1.05} /></Slot>}
              {hide3d && <span className="dy-big dy-flat">{EMOTIONS[top.emotion].emoji}</span>}
              <i />
              <div><small>Эмоция</small><b>{EMOTIONS[top.emotion].kk}</b><small>Қарқындылығы</small>
                <span className="dy-int" aria-label={`Қарқындылығы ${top.intensity}%`}>{[0, 1, 2, 3, 4].map(k => <i key={k} className={k < Math.ceil(top.intensity / 20) ? 'on' : ''} />)}</span></div>
            </> : <p className="dy-none">Бұл күні жазба жоқ. Сезіміңді белгілеп көр!</p>}
          </div>
          <label className="dy-lbl" htmlFor="dy-note">Бүгінгі жазба</label>
          <textarea id="dy-note" className="dy-note" value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} onBlur={saveNote} placeholder="Ойыңды жаз…" />
          <div className="dy-btns">
            <motion.button className="pri" whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={() => { uiSound('open'); onAdd({ date: new Date(sel + 'T' + new Date().toTimeString().slice(0, 8)).toISOString(), note: top ? '' : note }) }}><Pencil strokeWidth={2} />Жазба қосу</motion.button>
            <a href="#/diary/stats" className="sec" onClick={() => uiSound('tap')}><BarChart3 strokeWidth={2} />Талдау</a>
          </div>
        </motion.aside>
      </div>
    </div>
  )
}

// ================= 33: Жазба қосу =================
const PICK_REASONS = ['Сабақ', 'Достар', 'Ұйқы', 'Отбасы', 'Денсаулық', 'Спорт', 'Хобби', 'Басқа'].filter(r => REASONS.includes(r))
function EntryModal({ init, onClose, onSave }) {
  const [e, setE] = useState(() => ({ id: uid(), date: init.date || new Date().toISOString(), emotion: 'calm', intensity: 70, reasons: ['Сабақ', 'Достар'], note: init.note || '', source: 'manual' }))
  const up = (k, v) => setE(x => ({ ...x, [k]: v }))
  useEffect(() => { const f = (ev) => ev.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [onClose])
  return (
    <motion.div className="em-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <style>{CSS}</style>
      <motion.div className="em" role="dialog" aria-modal="true" aria-labelledby="em-t" initial={{ opacity: 0, y: 30, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.98 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} onClick={(ev) => ev.stopPropagation()}>
        <h2 id="em-t">Жазба қосу</h2>
        <button className="em-x" onClick={onClose} aria-label="Жабу"><X strokeWidth={2.4} /></button>
        <h3>Эмоцияңды таңда</h3>
        <div className="em-emos" role="radiogroup" aria-label="Эмоция">
          {EMO_KEYS.map(k => (
            <button key={k} role="radio" aria-checked={e.emotion === k} className={`em-emo ${e.emotion === k ? 'on' : ''}`} onClick={() => { up('emotion', k); uiSound('tap'); haptic(6) }}>
              {e.emotion === k && <span className="em-ok"><Check strokeWidth={3} /></span>}
              <Slot className="em-g" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label={EMOTIONS[k].kk}><EmotionGem emotion={k} spin={e.emotion === k} glow={false} scale={1.1} /></Slot>
              <span>{EMOTIONS[k].kk}</span>
            </button>
          ))}
        </div>
        <div className="em-int">
          <h3>Қарқын</h3>
          <input type="range" min="5" max="100" value={e.intensity} onChange={(ev) => up('intensity', +ev.target.value)} style={{ '--p': `${(e.intensity - 5) / 95 * 100}%` }} aria-label="Қарқын" />
          <b>{e.intensity}%</b>
        </div>
        <h3>Себебін таңда</h3>
        <div className="em-chips">{PICK_REASONS.map(r => { const on = e.reasons.includes(r); return <button key={r} className={on ? 'on' : ''} aria-pressed={on} onClick={() => up('reasons', on ? e.reasons.filter(x => x !== r) : [...e.reasons, r])}>{on && <Check strokeWidth={2.6} />}{r}</button> })}</div>
        <label className="em-note"><textarea value={e.note} onChange={(ev) => up('note', ev.target.value.slice(0, 200))} placeholder="Ойыңды жаз" aria-label="Жазба" /><span>{e.note.length} / 200</span></label>
        <motion.button className="em-save" whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={() => onSave(e)}>Сақтау</motion.button>
      </motion.div>
    </motion.div>
  )
}

// ================= 34: Талдау =================
const R_ICON = { 'Сабақ': GraduationCap, 'Достар': Users, 'Отбасы': Heart, 'Денсаулық': Dumbbell, 'Спорт': Trophy, 'Ұйқы': Moon, 'Хобби': Star, 'Әлеуметтік желі': Smartphone, 'Ауа райы': Cloud, 'Басқа': Cloud }
const LV = ['#FFFFFF', '#E9F7FF', '#D2EEFF', '#B0E1FF', '#86CFFA', '#57B8F2']
function Analytics({ hide3d }) {
  const { s, toast } = useApp()
  const [range, setRange] = useState('month')
  const [hm, setHm] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const days = range === 'week' ? 7 : 31
  const recent = useMemo(() => s.diary.filter(e => Date.now() - new Date(e.date) < days * 86400000), [s.diary, days])
  const series = useMemo(() => moodSeries(s.diary, days).map((p, i) => ({ ...p, i, v: p.value === null ? null : Math.max(1, Math.min(5, +(p.value).toFixed(1))) })), [s.diary, days])
  const filled = useMemo(() => {
    let last = 3; const f = series.map(p => { if (p.v !== null) last = p.v; return { ...p, v: p.v ?? last } })
    if (range === 'week') return f
    // Айлық көріністе 5 күндік жылжымалы орта — тренд анық көрінеді
    return f.map((p, i) => { const w = f.slice(Math.max(0, i - 2), i + 3); return { ...p, v: +(w.reduce((a, x) => a + x.v, 0) / w.length).toFixed(1) } })
  }, [series, range])
  const peak = filled.reduce((a, p) => (p.v > a.v ? p : a), filled[0] || { v: 0, i: 0 })
  const dist = useMemo(() => { const d = distribution(recent).sort((a, b) => b.value - a.value), n = recent.length || 1; return d.map(x => ({ ...x, pct: Math.round((x.value / n) * 100) })) }, [recent])
  const reasons = useMemo(() => { const n = Math.max(1, recent.reduce((a, e) => a + (e.reasons?.length || 0), 0)); return REASONS.map(r => ({ name: r, pct: Math.round(recent.filter(e => e.reasons?.includes(r)).length / n * 100) })).filter(x => x.pct).sort((a, b) => b.pct - a.pct).slice(0, 6) }, [recent])
  const byDay = useMemo(() => { const m = {}; s.diary.forEach(e => { const k = dkey(e.date); m[k] = Math.max(m[k] || 0, levelOf(e)) }); return m }, [s.diary])
  const off = (hm.getDay() + 6) % 7, dIn = new Date(hm.getFullYear(), hm.getMonth() + 1, 0).getDate()
  const exportCsv = () => {
    const rows = s.diary.map(e => `"${new Date(e.date).toLocaleString('kk-KZ')}","${EMOTIONS[e.emotion]?.kk}",${e.intensity},"${(e.reasons || []).join('; ')}","${(e.note || '').replace(/"/g, '""')}"`).join('\n')
    const blob = new Blob(['﻿Күні,Эмоция,Қарқындылығы(%),Себептері,Жазба\n' + rows], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sezim-diary-${dkey(new Date())}.csv`; a.click(); URL.revokeObjectURL(a.href)
    toast('Күнделік CSV форматында жүктелді', '📥', 'success')
  }
  const tick = (v, i) => (range === 'week' ? v : [0, 6, 13, 20, 27, 30].includes(i) ? v : '')
  return (
    <div className="an">
      <style>{CSS}</style>
      <div className="an-top">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Көңіл күй талдауы</motion.h1>
        {!hide3d && <Slot className="an-cr" camera={{ position: [0, 0, 4.2], fov: 30 }} target={[0, 0, 0]} label="Кристалдар"><Crystals scale={1.1} /></Slot>}
      </div>
      <div className="an-bar">
        <div className="an-seg" role="tablist">{[['week', 'Апта'], ['month', 'Ай']].map(([k, t]) => <button key={k} role="tab" aria-selected={range === k} className={range === k ? 'on' : ''} onClick={() => { setRange(k); uiSound('tap') }}>{range === k && <motion.span layoutId="an-seg" className="an-segbg" />}<span>{t}</span></button>)}</div>
        <span className="an-priv"><Lock strokeWidth={2} />Тек өзіңе көрінеді</span>
        <motion.button className="an-dl" onClick={exportCsv} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}><Download strokeWidth={2.2} />Жүктеу</motion.button>
      </div>
      {!hide3d && <Slot className="an-bot" camera={{ position: [0, 1.75, 4.6], fov: 30 }} target={[0, 1.6, 0]} label="Робот қол бұлғап тұр"><group rotation-y={-0.15}><Robot pose="wave" face="happy" shadow={false} /></group></Slot>}
      <div className="an-grid">
        <section className="an-card an-line">
          <h3>Көңіл күй өзгерісі</h3>
          <div className="an-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={filled} margin={{ top: 34, right: 18, left: -18, bottom: 4 }}>
                <defs><linearGradient id="anFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4FA3F7" stopOpacity={0.45} /><stop offset="1" stopColor="#B9DCFF" stopOpacity={0.05} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="#E0EBF2" strokeDasharray="4 6" />
                <XAxis dataKey="day" tickFormatter={tick} interval={0} tick={{ fontSize: 13, fill: '#355566' }} tickLine={false} axisLine={{ stroke: '#C3D7E3' }} />
                <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 13, fill: '#355566' }} tickLine={false} axisLine={{ stroke: '#C3D7E3' }} />
                <Area type="monotone" dataKey="v" stroke="#2F86F0" strokeWidth={3} fill="url(#anFill)" dot={(p) => (p.index % (range === 'week' ? 1 : 6) === 0 ? <circle key={p.index} cx={p.cx} cy={p.cy} r={5} fill="#fff" stroke="#9CC7F5" strokeWidth={2} /> : <g key={p.index} />)} isAnimationActive />
                {peak && <ReferenceDot x={peak.day} y={peak.v} r={8} fill="#5B8BF0" stroke="#fff" strokeWidth={3} label={({ viewBox }) => <g><rect x={viewBox.x - 30} y={viewBox.y - 50} width="60" height="32" rx="10" fill="#3BA8EB" /><path d={`M${viewBox.x - 6} ${viewBox.y - 18} l6 7 l6 -7z`} fill="#3BA8EB" /><text x={viewBox.x} y={viewBox.y - 28} textAnchor="middle" fill="#fff" fontSize="17" fontWeight="700">{peak.v.toFixed(1)}</text></g>} />}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="an-card an-pie">
          <h3>Эмоциялар үлесі</h3>
          <div className="an-pie-in">
            <div className="an-donut">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={dist} dataKey="value" innerRadius="56%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive>{dist.map(d => <Cell key={d.key} fill={d.color} />)}</Pie></PieChart></ResponsiveContainer>
              <span>Көңіл күй<br />({range === 'week' ? 'апта' : 'ай'})</span>
            </div>
            <ul className="an-leg">{dist.slice(0, 7).map(d => <li key={d.key}><i style={{ background: d.color }} />{d.name}<b>{d.pct}%</b></li>)}{!dist.length && <li>Жазба жоқ</li>}</ul>
          </div>
        </section>
        <section className="an-card an-rs">
          <h3>Себептер</h3>
          {reasons.map(r => { const I = R_ICON[r.name] || Cloud; return <div key={r.name} className="an-r"><I strokeWidth={1.8} /><span>{r.name}</span><div><motion.i initial={{ width: 0 }} animate={{ width: `${r.pct}%` }} transition={{ duration: 0.8 }} /></div><b>{r.pct}%</b></div> })}
          {!reasons.length && <p className="an-empty">Себептер әлі белгіленбеген</p>}
        </section>
        <section className="an-card an-hm">
          <div className="an-hmh"><h3>Белсенділік</h3>
            <div className="an-mnav"><button onClick={() => setHm(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))} aria-label="Алдыңғы ай"><ChevronLeft strokeWidth={2.4} /></button><span>{MONTHS[hm.getMonth()]} {hm.getFullYear()}</span><button onClick={() => setHm(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))} aria-label="Келесі ай"><ChevronRight strokeWidth={2.4} /></button></div>
          </div>
          <div className="an-hmb">
            <div className="an-cal">
              {WD.map(w => <span key={w} className="an-w">{w === 'Сб' ? 'Сн' : w}</span>)}
              {Array.from({ length: off }, (_, i) => <span key={'o' + i} />)}
              {Array.from({ length: dIn }, (_, i) => { const lv = byDay[dkey(new Date(hm.getFullYear(), hm.getMonth(), i + 1))] || 0; return <span key={i} className={`an-d ${lv >= 5 ? 'hi' : ''}`} style={{ background: LV[lv] }} title={lv ? `Деңгей ${lv}` : 'Жазба жоқ'}>{i + 1}</span> })}
            </div>
            <ul className="an-lv"><li className="t">Көңіл күй<br />деңгейі</li>{[[5, 'Өте жақсы'], [4, 'Жақсы'], [3, 'Қалыпты'], [2, 'Төмен'], [1, 'Нашар']].map(([n, t]) => <li key={n}><i style={{ background: LV[n] }} />{n} — {t}</li>)}</ul>
          </div>
        </section>
      </div>
    </div>
  )
}

const CSS = `
.dy, .an, .em-back { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.dy { position: relative; }
.dy-h1, .an-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-22 * var(--u)) 0 0 calc(20 * var(--u)); line-height: 1.15; }
.dy-sub { margin: calc(14 * var(--u)) 0 0 calc(24 * var(--u)); font-size: calc(23 * var(--u)); color: #273B46; line-height: 1.4; }
.dy-bot { position: absolute; left: calc(640 * var(--u)); top: calc(-38 * var(--u)); width: calc(280 * var(--u)); height: calc(222 * var(--u)); }
.dy-grid { display: grid; grid-template-columns: calc(724 * var(--u)) 1fr; gap: calc(22 * var(--u)); margin-top: calc(40 * var(--u)); }
.dy-cal, .dy-day { height: calc(645 * var(--u)); border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.72), rgba(243, 250, 255,.6)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; }
.dy-cal { padding: calc(24 * var(--u)) calc(16 * var(--u)) calc(20 * var(--u)) calc(18 * var(--u)); }
.dy-nav { display: flex; align-items: center; gap: calc(30 * var(--u)); padding-left: calc(10 * var(--u)); }
.dy-nav > b { font-family: 'Onest', sans-serif; font-size: calc(36 * var(--u)); font-weight: 800; color: #12242E; letter-spacing: -0.02em; min-width: calc(220 * var(--u)); text-align: center; }
.dy-tile { width: calc(52 * var(--u)); height: calc(50 * var(--u)); border-radius: calc(14 * var(--u)); display: grid; place-items: center; background: rgba(220, 242, 255,.9); color: #2F95CF; } .dy-tile svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.dy-view { position: relative; margin-left: auto; margin-right: calc(10 * var(--u)); }
.dy-view > button { display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(52 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: 999px; background: #fff; border: 1.5px solid #DCECF6; font-size: calc(20 * var(--u)); color: #12242E; } .dy-view > button svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.dy-menu { position: absolute; right: 0; top: calc(100% + 6px); z-index: 20; width: 200px; padding: 6px; border-radius: 14px; background: #fff; box-shadow: 0 18px 40px -16px rgba(40, 117, 160,.45); }
.dy-menu button { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 9px 10px; border-radius: 10px; font-size: 14px; font-weight: 600; color: #273B46; } .dy-menu button:hover { background: #EDF8FF; } .dy-menu svg { width: 16px; height: 16px; color: #22A060; }
.dy-wd { display: grid; grid-template-columns: repeat(7, 1fr); margin-top: calc(24 * var(--u)); } .dy-wd span { text-align: center; font-size: calc(21 * var(--u)); color: #273B46; }
.dy-cells { display: grid; grid-template-columns: repeat(7, 1fr); grid-auto-rows: calc(79 * var(--u)); margin-top: calc(14 * var(--u)); border-radius: calc(16 * var(--u)); overflow: hidden; gap: 1.5px; background: #E1EDF5; border: 1.5px solid #E1EDF5; }
.dy-cells.wk { grid-auto-rows: calc(200 * var(--u)); }
.dy-cell { position: relative; background: rgba(255,255,255,.92); text-align: left; transition: background .15s; } .dy-cell:hover:not(.empty) { background: #F2FAFF; }
.dy-cell.empty { background: rgba(255,255,255,.7); } .dy-cell.fut .dy-n { color: #95AAB5; }
.dy-cell.on { background: #EBF7FF; box-shadow: inset 0 0 0 3px #55B7F2; border-radius: calc(12 * var(--u)); z-index: 1; }
.dy-n { position: absolute; left: calc(14 * var(--u)); top: calc(8 * var(--u)); font-size: calc(21 * var(--u)); font-weight: 500; color: #12242E; }
.dy-g { position: absolute; left: 22%; top: 18%; width: 64%; height: 82%; }
.dy-flat { position: absolute; left: 0; right: 0; bottom: 8%; text-align: center; font-size: calc(30 * var(--u)); }
.dy-day { padding: calc(30 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u)) calc(30 * var(--u)); display: flex; flex-direction: column; }
.dy-dh { display: flex; align-items: center; justify-content: space-between; } .dy-dh h2 { font-family: 'Onest', sans-serif; font-size: calc(38 * var(--u)); font-weight: 800; color: #12242E; margin: 0; }
.dy-lock { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(42 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(226, 244, 255,.9); font-size: calc(19 * var(--u)); color: #273B46; } .dy-lock svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); color: #2F95CF; }
.dy-emo { display: flex; align-items: center; gap: calc(24 * var(--u)); height: calc(170 * var(--u)); margin-top: calc(18 * var(--u)); }
.dy-big { width: calc(170 * var(--u)); height: calc(150 * var(--u)); flex: none; } .dy-big.dy-flat { position: static; display: grid; place-items: center; font-size: 60px; }
.dy-emo > i { width: 2px; height: calc(130 * var(--u)); background: #D6E6F0; }
.dy-emo small { display: block; font-size: calc(17 * var(--u)); color: #273B46; } .dy-emo b { display: block; font-family: 'Onest', sans-serif; font-size: calc(34 * var(--u)); font-weight: 800; color: #12242E; margin: calc(4 * var(--u)) 0 calc(16 * var(--u)); }
.dy-int { display: flex; gap: calc(6 * var(--u)); margin-top: calc(10 * var(--u)); } .dy-int i { width: calc(44 * var(--u)); height: calc(16 * var(--u)); border-radius: 999px; background: #DCEEF8; } .dy-int i.on { background: linear-gradient(90deg, #5CBFFF, #3BA8EB); }
.dy-none { font-size: calc(20 * var(--u)); color: #687D88; }
.dy-lbl { margin-top: calc(36 * var(--u)); font-size: calc(23 * var(--u)); font-weight: 700; color: #12242E; }
.dy-note { margin-top: calc(14 * var(--u)); height: calc(166 * var(--u)); resize: none; border-radius: calc(22 * var(--u)); border: 1.5px solid #D6E6F0; background: rgba(255,255,255,.8); padding: calc(16 * var(--u)) calc(22 * var(--u)); font-size: calc(20 * var(--u)); color: #12242E; outline: none; font-family: inherit; }
.dy-note:focus { border-color: #7BCDFF; box-shadow: 0 0 0 3px rgba(92, 195, 255,.2); }
.dy-btns { display: grid; grid-template-columns: 250fr 206fr; gap: calc(16 * var(--u)); margin-top: auto; }
.dy-btns .pri, .dy-btns .sec { height: calc(68 * var(--u)); border-radius: calc(22 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); font-size: calc(25 * var(--u)); font-weight: 500; }
.dy-btns .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(28 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7); }
.dy-btns .sec { background: rgba(230, 246, 255,.9); border: 1.5px solid #fff; color: #12242E; } .dy-btns svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .dy-btns .sec svg { color: #2F95CF; }
/* ----- Модал ----- */
.em-back { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 16px; background: rgba(208, 232, 245,.45); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.em { position: relative; width: min(calc(766 * var(--u)), 100%); max-height: calc(100dvh - 32px); overflow-y: auto; padding: calc(30 * var(--u)) calc(34 * var(--u)) calc(36 * var(--u)) calc(40 * var(--u)); border-radius: calc(42 * var(--u));
  background: linear-gradient(180deg, rgba(255,255,255,.94), rgba(244, 251, 255,.92)); border: 1.5px solid #fff; box-shadow: 0 40px 90px -30px rgba(40, 117, 160,.55); }
.em h2 { font-family: 'Onest', sans-serif; font-size: calc(46 * var(--u)); font-weight: 800; color: #12242E; margin: 0; letter-spacing: -0.02em; }
.em-x { position: absolute; right: calc(40 * var(--u)); top: calc(36 * var(--u)); color: #273B46; } .em-x svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.em h3 { font-size: calc(25 * var(--u)); font-weight: 700; color: #12242E; margin: calc(26 * var(--u)) 0 0; }
.em-emos { display: grid; grid-template-columns: repeat(8, 1fr); gap: calc(2 * var(--u)); margin: calc(16 * var(--u)) calc(-12 * var(--u)) 0; }
.em-emo { position: relative; height: calc(120 * var(--u)); border-radius: calc(18 * var(--u)); border: 2px solid transparent; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: calc(6 * var(--u)); }
.em-emo.on { border-color: #7BCDFF; background: rgba(234, 247, 255,.8); }
.em-emo span { font-size: calc(16 * var(--u)); color: #273B46; white-space: nowrap; letter-spacing: -0.02em; } .em-emo.on span { color: #2F95CF; font-weight: 600; }
.em-g { position: absolute; left: 0; right: 0; top: calc(2 * var(--u)); height: calc(88 * var(--u)); }
.em-ok { position: absolute; right: calc(-8 * var(--u)); top: calc(-10 * var(--u)); z-index: 2; width: calc(30 * var(--u)); height: calc(30 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 0 0 3px #fff; } .em-ok svg { width: calc(16 * var(--u)); height: calc(16 * var(--u)); }
.em-int { display: flex; align-items: center; gap: calc(40 * var(--u)); margin-top: calc(26 * var(--u)); } .em-int h3 { margin: 0; }
.em-int input { flex: 1; -webkit-appearance: none; appearance: none; height: calc(18 * var(--u)); border-radius: 999px; background: linear-gradient(90deg, #5CBFFF 0, #3BA8EB var(--p), #DEF0FA var(--p)); outline: none; }
.em-int input::-webkit-slider-thumb { -webkit-appearance: none; width: calc(36 * var(--u)); height: calc(36 * var(--u)); border-radius: 50%; background: #fff; box-shadow: 0 2px 10px rgba(50, 145, 200,.45); border: 2px solid #E9F7FF; cursor: pointer; }
.em-int input::-moz-range-thumb { width: calc(32 * var(--u)); height: calc(32 * var(--u)); border-radius: 50%; background: #fff; border: 2px solid #E9F7FF; box-shadow: 0 2px 10px rgba(50, 145, 200,.45); }
.em-int b { font-size: calc(25 * var(--u)); color: #12242E; min-width: calc(60 * var(--u)); text-align: right; }
.em-chips { display: flex; flex-wrap: wrap; gap: calc(14 * var(--u)); margin-top: calc(16 * var(--u)); }
.em-chips button { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(50 * var(--u)); padding: 0 calc(30 * var(--u)); border-radius: 999px; border: 1.5px solid #D2E6F2; background: #fff; font-size: calc(21 * var(--u)); color: #12242E; }
.em-chips button.on { background: #E6F5FF; border-color: #55B7F2; color: #1F81B8; } .em-chips svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.em-note { position: relative; display: block; margin-top: calc(24 * var(--u)); } .em-note textarea { width: 100%; height: calc(142 * var(--u)); resize: none; border-radius: calc(24 * var(--u)); border: 1.5px solid #D6E6F0; background: rgba(255,255,255,.85); padding: calc(18 * var(--u)) calc(22 * var(--u)); font-size: calc(21 * var(--u)); outline: none; font-family: inherit; color: #12242E; }
.em-note textarea:focus { border-color: #7BCDFF; } .em-note span { position: absolute; right: calc(20 * var(--u)); bottom: calc(14 * var(--u)); font-size: calc(18 * var(--u)); color: #53656F; }
.em-save { width: 100%; height: calc(64 * var(--u)); margin-top: calc(26 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(27 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(28 * var(--u)) calc(-12 * var(--u)) rgba(47, 157, 224,.7); }
/* ----- Талдау ----- */
.an { position: relative; }
.an-top { position: relative; display: flex; align-items: center; } .an-top h1 { margin-top: calc(-30 * var(--u)); }
.an-cr { position: absolute; left: calc(500 * var(--u)); top: calc(-80 * var(--u)); width: calc(160 * var(--u)); height: calc(150 * var(--u)); }
.an-bar { display: flex; align-items: center; gap: calc(36 * var(--u)); margin: calc(4 * var(--u)) 0 0 calc(22 * var(--u)); }
.an-seg { display: flex; height: calc(48 * var(--u)); padding: 0; border-radius: 999px; background: rgba(255,255,255,.8); border: 1.5px solid #fff; box-shadow: 0 8px 20px -14px rgba(60, 146, 190,.4); }
.an-seg button { position: relative; width: calc(128 * var(--u)); border-radius: 999px; font-size: calc(23 * var(--u)); color: #273B46; } .an-seg button.on { color: #fff; } .an-seg button > span:not(.an-segbg) { position: relative; z-index: 1; }
.an-segbg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC3FF, #36A5E6); }
.an-priv { display: inline-flex; align-items: center; gap: calc(12 * var(--u)); height: calc(48 * var(--u)); padding: 0 calc(24 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.75); border: 1.5px solid #DCECF6; font-size: calc(20 * var(--u)); color: #273B46; } .an-priv svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #2F95CF; }
.an-dl { margin-left: auto; margin-right: calc(-12 * var(--u)); display: inline-flex; align-items: center; gap: calc(16 * var(--u)); height: calc(50 * var(--u)); padding: 0 calc(28 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(23 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC8FF, #36A6E0); box-shadow: 0 12px 24px -12px rgba(54, 166, 224,.7); } .an-dl svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.an-bot { position: absolute; left: calc(720 * var(--u)); top: calc(-30 * var(--u)); width: calc(250 * var(--u)); height: calc(178 * var(--u)); }
.an-grid { display: grid; grid-template-columns: calc(632 * var(--u)) 1fr; grid-template-rows: calc(320 * var(--u)) calc(338 * var(--u)); gap: calc(22 * var(--u)) calc(20 * var(--u)); margin-top: calc(32 * var(--u)); }
.an-card { border-radius: calc(34 * var(--u)); padding: calc(20 * var(--u)) calc(24 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.75), rgba(243, 250, 255,.62)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.35), inset 0 1px 0 #fff; min-width: 0; }
.an-card h3 { font-family: 'Onest', sans-serif; font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; margin: 0; letter-spacing: -0.01em; }
.an-chart { height: calc(250 * var(--u)); }
.an-pie-in { display: flex; align-items: center; gap: calc(40 * var(--u)); margin-top: calc(10 * var(--u)); }
.an-donut { position: relative; width: calc(230 * var(--u)); height: calc(230 * var(--u)); flex: none; margin-left: calc(26 * var(--u)); } .an-donut > span { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; font-size: calc(21 * var(--u)); font-weight: 700; color: #12242E; line-height: 1.3; pointer-events: none; }
.an-leg { flex: 1; list-style: none; margin: 0; padding: 0; display: grid; gap: calc(3 * var(--u)); } .an-leg li { display: flex; align-items: center; gap: calc(16 * var(--u)); font-size: calc(18 * var(--u)); color: #273B46; }
.an-leg i { width: calc(24 * var(--u)); height: calc(20 * var(--u)); border-radius: 6px; } .an-leg b { margin-left: auto; font-weight: 500; font-size: calc(21 * var(--u)); color: #12242E; }
.an-rs { grid-column: 1; } .an-r { display: grid; grid-template-columns: calc(40 * var(--u)) calc(160 * var(--u)) 1fr calc(56 * var(--u)); align-items: center; gap: calc(14 * var(--u)); margin-top: calc(13 * var(--u)); }
.an-rs h3 { margin-bottom: calc(10 * var(--u)); } .an-r svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #355566; } .an-r span { font-size: calc(20 * var(--u)); color: #12242E; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.an-r div { height: calc(18 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; } .an-r i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #7CC9FF, #4FB2F0); }
.an-r b { font-size: calc(20 * var(--u)); font-weight: 500; color: #12242E; text-align: right; } .an-empty { font-size: 14px; color: #687D88; margin-top: 14px; }
.an-hmh { display: flex; align-items: center; justify-content: space-between; }
.an-mnav { display: flex; align-items: center; gap: calc(18 * var(--u)); height: calc(48 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #DCECF6; font-size: calc(20 * var(--u)); color: #12242E; } .an-mnav svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.an-hmb { display: flex; gap: calc(18 * var(--u)); margin-top: calc(12 * var(--u)); }
.an-cal { display: grid; grid-template-columns: repeat(7, calc(48 * var(--u))); grid-auto-rows: calc(32 * var(--u)); gap: calc(4 * var(--u)); padding-left: calc(4 * var(--u)); }
.an-w { display: grid; place-items: center; font-size: calc(16 * var(--u)); color: #273B46; }
.an-d { display: grid; place-items: center; border-radius: calc(9 * var(--u)); font-size: calc(17 * var(--u)); color: #273B46; border: 1px solid rgba(214, 230, 240,.8); } .an-d.hi { color: #fff; }
.an-lv { list-style: none; margin: 0; padding: 0 0 0 calc(24 * var(--u)); border-left: 1.5px solid #DCECF6; display: grid; gap: calc(8 * var(--u)); align-content: start; } .an-lv li { display: flex; align-items: center; gap: calc(14 * var(--u)); font-size: calc(17 * var(--u)); color: #12242E; white-space: nowrap; }
.an-lv li.t { font-weight: 700; font-size: calc(19 * var(--u)); margin-bottom: calc(6 * var(--u)); } .an-lv i { width: calc(26 * var(--u)); height: calc(24 * var(--u)); border-radius: 6px; border: 1px solid #DCECF6; }
@media (max-width: 1023px) {
  .dy, .an, .em-back { --u: 1px; }
  .dy-h1, .an-top h1 { font-size: 28px; margin: 4px 0 0; } .dy-sub { font-size: 14px; margin: 6px 0 0; } .dy-bot { display: none; }
  .dy-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 14px; } .dy-cal, .dy-day { height: auto; border-radius: 24px; } .dy-cal { padding: 12px; }
  .dy-nav { gap: 8px; padding: 0; flex-wrap: wrap; } .dy-nav > b { font-size: 20px; min-width: 0; } .dy-tile { width: 38px; height: 36px; } .dy-view { margin: 0 0 0 auto; } .dy-view > button { height: 36px; font-size: 13px; padding: 0 12px; }
  .dy-wd span { font-size: 12px; } .dy-cells { grid-auto-rows: 52px; } .dy-n { font-size: 12px; left: 6px; top: 4px; } .dy-flat { font-size: 18px; }
  .dy-day { padding: 16px; } .dy-dh h2 { font-size: 22px; } .dy-lock { height: 30px; font-size: 12px; padding: 0 10px; } .dy-emo { height: 110px; gap: 12px; } .dy-big { width: 100px; height: 100px; } .dy-emo > i { height: 80px; }
  .dy-emo small { font-size: 12px; } .dy-emo b { font-size: 20px; margin: 2px 0 8px; } .dy-int i { width: 28px; height: 10px; } .dy-lbl { font-size: 15px; margin-top: 12px; } .dy-note { height: 100px; font-size: 15px; padding: 10px 12px; border-radius: 16px; }
  .dy-btns { margin-top: 12px; gap: 8px; } .dy-btns .pri, .dy-btns .sec { height: 48px; font-size: 15px; gap: 8px; border-radius: 16px; } .dy-btns svg { width: 18px; height: 18px; }
  .em { padding: 18px 16px 20px; border-radius: 26px; } .em h2 { font-size: 24px; } .em-x { right: 14px; top: 14px; } .em-x svg { width: 24px; height: 24px; } .em h3 { font-size: 16px; margin-top: 14px; }
  .em-emos { grid-template-columns: repeat(4, 1fr); margin: 10px 0 0; gap: 4px; } .em-emo { height: 84px; } .em-g { height: 58px; } .em-emo span { font-size: 11px; } .em-ok { width: 20px; height: 20px; right: 0; top: 0; } .em-ok svg { width: 11px; height: 11px; }
  .em-int { gap: 12px; margin-top: 14px; } .em-int input { height: 10px; } .em-int input::-webkit-slider-thumb { width: 24px; height: 24px; } .em-int b { font-size: 15px; min-width: 40px; }
  .em-chips { gap: 6px; margin-top: 8px; } .em-chips button { height: 36px; font-size: 13px; padding: 0 14px; gap: 4px; } .em-chips svg { width: 14px; height: 14px; }
  .em-note textarea { height: 90px; font-size: 15px; padding: 10px 12px; border-radius: 16px; } .em-note span { font-size: 12px; right: 12px; bottom: 8px; } .em-save { height: 50px; font-size: 17px; margin-top: 14px; }
  .an-cr { position: static; width: 70px; height: 70px; margin: 0 0 0 4px; } .an-bot { display: none; }
  .an-bar { flex-wrap: wrap; gap: 8px; margin: 10px 0 0; } .an-seg { height: 38px; } .an-seg button { width: 80px; font-size: 14px; } .an-priv { height: 36px; font-size: 12px; padding: 0 12px; } .an-priv svg { width: 16px; height: 16px; }
  .an-dl { margin: 0; height: 38px; font-size: 14px; padding: 0 14px; gap: 6px; } .an-dl svg { width: 18px; height: 18px; }
  .an-grid { grid-template-columns: 1fr; grid-template-rows: none; gap: 12px; margin-top: 14px; } .an-card { padding: 14px; border-radius: 22px; } .an-card h3 { font-size: 18px; } .an-chart { height: 210px; }
  .an-pie-in { flex-direction: column; gap: 12px; } .an-donut { width: 180px; height: 180px; margin: 0; } .an-donut > span { font-size: 14px; } .an-leg { width: 100%; } .an-leg li { font-size: 13px; gap: 8px; } .an-leg b { font-size: 13px; } .an-leg i { width: 16px; height: 14px; }
  .an-r { grid-template-columns: 26px 110px 1fr 40px; gap: 8px; margin-top: 8px; } .an-r svg { width: 20px; height: 20px; } .an-r span, .an-r b { font-size: 13px; } .an-r div { height: 10px; }
  .an-mnav { height: 34px; font-size: 13px; gap: 8px; } .an-hmb { flex-direction: column; } .an-cal { grid-template-columns: repeat(7, 1fr); grid-auto-rows: 30px; padding: 0; gap: 4px; } .an-w, .an-d { font-size: 11px; }
  .an-lv { border: 0; padding: 0; grid-template-columns: repeat(3, auto); } .an-lv li { font-size: 11px; gap: 6px; } .an-lv li.t { grid-column: 1 / -1; font-size: 13px; } .an-lv i { width: 16px; height: 14px; }
}
`
