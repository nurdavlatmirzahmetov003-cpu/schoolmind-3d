// EQ дағдылары — ойын емес, эмоционалды интеллектті жүйелі дамытатын қызметтер (CASEL-дің 5 құзыреті):
// 1) EQ тесті + өсу радары, 2) күнделікті 3–5 минуттық жаттығулар (әлсіз дағдыға бейімделеді),
// 3) Сезім сөздігі (эмоцияны дәл атау), 4) Ойды қайта құру (ой тұзақтары, ЖИ көмегі), 5) Алғыс күнделігі.
import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Brain, ClipboardCheck, Dumbbell, BookOpenText, RefreshCcw, HeartHandshake, Check, ChevronRight, ChevronLeft, Sparkles, TrendingUp, Eye, Wind, Heart, Users, Compass, RotateCcw, Wand2, Flame } from 'lucide-react'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { speak } from '../lib/voice'
import { uiSound, chime, fireworks } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { SKILLS, SKILL_KEYS, QUESTIONS, SCALE, levelOf, PRACTICES, LEXICON, TRAPS } from '../data/eqSkills'
import { EMOTIONS } from '../lib/emotions'

const ICONS = { eye: Eye, wind: Wind, heart: Heart, users: Users, compass: Compass }
const TABS = [
  { id: 'test', kk: 'Өзін-өзі бағалау', icon: ClipboardCheck },
  { id: 'practice', kk: 'Бүгінгі жаттығу', icon: Dumbbell },
  { id: 'lexicon', kk: 'Сезім сөздігі', icon: BookOpenText },
  { id: 'reframe', kk: 'Ойды қайта құру', icon: RefreshCcw },
  { id: 'gratitude', kk: 'Алғыс күнделігі', icon: HeartHandshake },
]
const today = () => new Date().toISOString().slice(0, 10)
const fmtD = (d) => new Date(d).toLocaleDateString('kk-KZ', { day: 'numeric', month: 'short' })

// Нәтиже: әр құзырет 0–100
const scoreOf = (ans) => Object.fromEntries(SKILL_KEYS.map(k => { const qs = QUESTIONS.map((q, i) => [q, i]).filter(([q]) => q.s === k); const sum = qs.reduce((a, [, i]) => a + (ans[i] || 0), 0); return [k, Math.round(((sum - qs.length) / (qs.length * 4)) * 100)] }))

// Бесбұрышты радар (SVG): қазіргі және алдыңғы нәтиже
function Radar({ now, prev, size = 300 }) {
  const c = size / 2, R = size * 0.36
  const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v] }
  const poly = (sc) => SKILL_KEYS.map((k, i) => pt(i, Math.max(0.04, (sc[k] || 0) / 100)).join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="sk-radar" role="img" aria-label={'EQ радары: ' + SKILL_KEYS.map(k => `${SKILLS[k].short} ${now[k]}%`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map(r => <polygon key={r} points={SKILL_KEYS.map((_, i) => pt(i, r).join(',')).join(' ')} fill="none" stroke="#D5E8F3" strokeWidth="1.5" />)}
      {SKILL_KEYS.map((_, i) => <line key={i} x1={c} y1={c} x2={pt(i, 1)[0]} y2={pt(i, 1)[1]} stroke="#E0EDF5" />)}
      {prev && <polygon points={poly(prev)} fill="rgba(150, 175, 190,.18)" stroke="#ABBFCB" strokeDasharray="5 4" strokeWidth="2" />}
      <motion.polygon initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: `${c}px ${c}px` }} points={poly(now)} fill="rgba(75, 186, 255,.22)" stroke="#3EADF0" strokeWidth="3" strokeLinejoin="round" />
      {SKILL_KEYS.map((k, i) => { const [x, y] = pt(i, Math.max(0.04, now[k] / 100)); return <circle key={k} cx={x} cy={y} r="6" fill={SKILLS[k].color} stroke="#fff" strokeWidth="2" /> })}
      {SKILL_KEYS.map((k, i) => { const [x, y] = pt(i, 1.24); return <text key={k} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="12.5" fontWeight="700" fill="#273B46">{SKILLS[k].short}</text> })}
    </svg>
  )
}

function Test({ sk, save }) {
  const [i, setI] = useState(-1)
  const [ans, setAns] = useState({})
  const last = sk.tests?.at(-1), prev = sk.tests?.at(-2)
  if (i === -1) return (
    <div className="sk-grid2">
      <section className="sk-card">
        <h3>EQ өзін-өзі бағалау</h3>
        <p className="sk-muted">15 тұжырым, 3 минут. Дұрыс не бұрыс жауап жоқ — өзіңе адал бол. Тестті айына бір рет қайталап, өсуіңді көр.</p>
        <ul className="sk-list">{SKILL_KEYS.map(k => { const I = ICONS[SKILLS[k].icon]; return <li key={k}><span style={{ background: SKILLS[k].color }}><I size={16} /></span><b>{SKILLS[k].kk}</b><small>{SKILLS[k].what}</small></li> })}</ul>
        <button className="sk-btn" onClick={() => { setAns({}); setI(0); uiSound('tap') }}>{last ? 'Тестті қайта тапсыру' : 'Тестті бастау'}<ChevronRight size={18} /></button>
      </section>
      <section className="sk-card">
        <h3>Менің EQ радарым</h3>
        {last ? <>
          <Radar now={last.scores} prev={prev?.scores} />
          <p className="sk-muted c">{fmtD(last.date)}{prev ? ` · сұр сызық — ${fmtD(prev.date)}` : ''}</p>
          <div className="sk-bars">{SKILL_KEYS.map(k => { const d = prev ? last.scores[k] - prev.scores[k] : 0; return <div key={k}><span>{SKILLS[k].short}</span><i><em style={{ width: last.scores[k] + '%', background: SKILLS[k].color }} /></i><b>{last.scores[k]}%</b>{d !== 0 && <small className={d > 0 ? 'up' : 'dn'}>{d > 0 ? '+' : ''}{d}</small>}</div> })}</div>
        </> : <p className="sk-empty">Тестті тапсырған соң мұнда бес дағдыңның радары шығады.</p>}
      </section>
    </div>
  )
  if (i >= QUESTIONS.length) {
    const scores = scoreOf(ans), weak = SKILL_KEYS.reduce((a, k) => scores[k] < scores[a] ? k : a, SKILL_KEYS[0]), strong = SKILL_KEYS.reduce((a, k) => scores[k] > scores[a] ? k : a, SKILL_KEYS[0])
    return (
      <section className="sk-card sk-result">
        <h3><Sparkles size={22} />Нәтижең дайын!</h3>
        <Radar now={scores} prev={last?.scores} />
        <div className="sk-two">
          <div className="good"><small>Күшті жағың</small><b>{SKILLS[strong].kk}</b><p>{levelOf(scores[strong])} — {scores[strong]}%</p></div>
          <div className="grow"><small>Өсу аймағың</small><b>{SKILLS[weak].kk}</b><p>«Бүгінгі жаттығу» бөлімі саған осы дағдыны дамытатын жаттығуды ұсынады.</p></div>
        </div>
        <button className="sk-btn" onClick={() => { save(x => ({ ...x, tests: [...(x.tests || []), { date: new Date().toISOString(), scores }].slice(-24) }), { xp: 40, coins: 10, reason: 'EQ тесті' }); setI(-1); fireworks() }}>Нәтижені сақтау<Check size={18} /></button>
      </section>
    )
  }
  const q = QUESTIONS[i], S = SKILLS[q.s], I = ICONS[S.icon]
  return (
    <section className="sk-card sk-q">
      <div className="sk-qtop"><button onClick={() => setI(Math.max(-1, i - 1))} aria-label="Артқа"><ChevronLeft size={20} /></button><span style={{ color: S.color }}><I size={16} />{S.kk}</span><b>{i + 1} / {QUESTIONS.length}</b></div>
      <div className="sk-prog"><i style={{ width: `${(i / QUESTIONS.length) * 100}%` }} /></div>
      <AnimatePresence mode="wait"><motion.h2 key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>{q.t}</motion.h2></AnimatePresence>
      <div className="sk-scale" role="radiogroup" aria-label="Жауап">
        {SCALE.map((t, k) => <button key={k} role="radio" aria-checked={ans[i] === k + 1} className={ans[i] === k + 1 ? 'on' : ''} onClick={() => { setAns(a => ({ ...a, [i]: k + 1 })); uiSound('pop'); setTimeout(() => setI(n => n + 1), 220) }}><i>{k + 1}</i>{t}</button>)}
      </div>
    </section>
  )
}

function Practice({ sk, save }) {
  const last = sk.tests?.at(-1)?.scores
  const weak = last ? SKILL_KEYS.reduce((a, k) => last[k] < last[a] ? k : a, SKILL_KEYS[0]) : null
  const doneToday = sk.done?.[today()] || []
  const dayIdx = Math.floor(Date.now() / 864e5)
  const pick = useMemo(() => { const pool = weak ? PRACTICES.filter(p => p.s === weak) : PRACTICES; return pool[dayIdx % pool.length] }, [weak, dayIdx])
  const [cur, setCur] = useState(pick.id)
  const [txt, setTxt] = useState('')
  const [im, setIm] = useState({ feel: '', why: '', need: '' })
  const P = PRACTICES.find(p => p.id === cur), S = SKILLS[P.s]
  const total = Object.values(sk.done || {}).reduce((a, l) => a + l.length, 0)
  const streak = (() => { let n = 0; for (let d = 0; d < 60; d++) { const k = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); if (sk.done?.[k]?.length) n++; else if (d > 0) break } return n })()
  const finish = () => {
    const note = P.builder ? `Мен ${im.feel} сезінемін, себебі ${im.why}. Маған ${im.need} керек.` : txt.trim()
    save(x => ({ ...x, done: { ...(x.done || {}), [today()]: [...new Set([...(x.done?.[today()] || []), P.id])] }, notes: [...(x.notes || []), { id: P.id, date: new Date().toISOString(), text: note }].slice(-200), ...(P.toGratitude && note ? { gratitude: [...(x.gratitude || []), { date: new Date().toISOString(), items: note.split(/\n|;/).map(s => s.trim()).filter(Boolean).slice(0, 3) }] } : {}) }), { xp: 15, coins: 4, reason: 'EQ жаттығуы' })
    setTxt(''); setIm({ feel: '', why: '', need: '' }); chime('win')
  }
  const okToFinish = P.builder ? im.feel && im.why && im.need : txt.trim().length >= 3
  return (
    <div className="sk-grid2 wide">
      <section className="sk-card">
        <div className="sk-pt"><span className="sk-chip" style={{ background: S.color }}>{S.kk}</span><span className="sk-muted">⏱ {P.min} мин</span>{doneToday.includes(P.id) && <span className="sk-ok"><Check size={14} />Бүгін орындалды</span>}</div>
        <h2 className="sk-h2">{P.title}</h2>
        {cur === pick.id && <p className="sk-muted">{weak ? `Бүгін саған «${SKILLS[weak].kk}» дағдысын дамытатын жаттығу таңдалды.` : 'EQ тестін тапсырсаң, жаттығулар әлсіз дағдыңа бейімделеді.'}</p>}
        <ol className="sk-steps">{P.steps.map((t, k) => <li key={k}><i>{k + 1}</i><span>{t}</span></li>)}</ol>
        <button className="sk-listen" onClick={() => speak(P.title + '. ' + P.steps.join(' '), { force: true })}>🔊 Тыңдау</button>
        <label className="sk-lab">{P.ask}</label>
        {P.builder ? (
          <div className="sk-im">
            <div><span>Мен</span><input value={im.feel} onChange={(e) => setIm(v => ({ ...v, feel: e.target.value }))} placeholder="ренжігенімді" aria-label="Сезім" /><span>сезінемін,</span></div>
            <div><span>себебі</span><input value={im.why} onChange={(e) => setIm(v => ({ ...v, why: e.target.value }))} placeholder="уәде еткен уақытта келмедің" aria-label="Себеп" /></div>
            <div><span>Маған</span><input value={im.need} onChange={(e) => setIm(v => ({ ...v, need: e.target.value }))} placeholder="алдын ала ескертуің" aria-label="Қажеттілік" /><span>керек.</span></div>
            {im.feel && im.why && im.need && <p className="sk-preview">«Мен {im.feel} сезінемін, себебі {im.why}. Маған {im.need} керек.»</p>}
          </div>
        ) : <textarea className="sk-ta" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Осында жаз… (тек өзіңе көрінеді)" maxLength={1200} />}
        <button className="sk-btn" disabled={!okToFinish} onClick={finish}>Орындадым<Check size={18} /></button>
      </section>
      <aside className="sk-card">
        <div className="sk-stats"><div><Flame size={20} /><b>{streak}</b><small>күн қатарынан</small></div><div><Dumbbell size={20} /><b>{total}</b><small>жаттығу</small></div></div>
        <h4>Барлық жаттығулар</h4>
        <div className="sk-plist">{PRACTICES.map(p => { const s = SKILLS[p.s]; return <button key={p.id} className={cur === p.id ? 'on' : ''} onClick={() => { setCur(p.id); setTxt(''); uiSound('tap') }}><i style={{ background: s.color }} /><span><b>{p.title}</b><small>{s.short} · {p.min} мин</small></span>{doneToday.includes(p.id) && <Check size={16} className="dn" />}</button> })}</div>
      </aside>
    </div>
  )
}

function Lexicon() {
  const keys = Object.keys(LEXICON)
  const [k, setK] = useState(keys[0])
  const L = LEXICON[k], E = EMOTIONS[k]
  return (
    <div className="sk-grid2 wide">
      <section className="sk-card">
        <h3>Сезім сөздігі</h3>
        <p className="sk-muted">Сезімді дәл атай алсаң, оны басқару оңайырақ. «Жаман» орнына «ренжідім» немесе «уайымдап тұрмын» деп айтып көр.</p>
        <div className="sk-emos">{keys.map(x => <button key={x} className={k === x ? 'on' : ''} style={{ '--c': EMOTIONS[x]?.color || '#68BDF2' }} onClick={() => { setK(x); uiSound('tap') }}><span>{EMOTIONS[x]?.emoji}</span>{LEXICON[x].kk}</button>)}</div>
      </section>
      <section className="sk-card">
        <AnimatePresence mode="wait">
          <motion.div key={k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <h2 className="sk-h2" style={{ color: E?.dark || '#2F95CF' }}>{E?.emoji} {L.kk}</h2>
            <p className="sk-body"><b>Денеде:</b> {L.body}</p>
            <div className="sk-words">{L.words.map(([w, d]) => <button key={w} onClick={() => speak(`${w}. ${d}`, { force: true })}><b>{w}</b><span>{d}</span></button>)}</div>
            <p className="sk-muted">Сөзді бассаң — дауыстап оқиды.</p>
          </motion.div>
        </AnimatePresence>
      </section>
    </div>
  )
}

function Reframe({ sk, save }) {
  const [sit, setSit] = useState('')
  const [thought, setThought] = useState('')
  const [trap, setTrap] = useState(null)
  const [alt, setAlt] = useState('')
  const [ai, setAi] = useState('')
  const [busy, setBusy] = useState(false)
  const T = TRAPS.find(t => t.id === trap)
  const askAi = async () => {
    setBusy(true)
    try { const r = await api('/api/generate', { prompt: `Оқушы когнитивтік қайта құру жаттығуын жасап жатыр. Жағдай: «${sit}». Автоматты ой: «${thought}». ${T ? `Ой тұзағы: ${T.kk}.` : ''} Осы ойдың орнына теңгерімді, шынайы, мейірімді 2 балама ой ұсын (әрқайсысы 1 сөйлем, «мен» деп бастап). Диагноз қойма. Қазақша, қысқа.` }); setAi(r.text) }
    catch { setAi(`Балама ой үшін сұрақтар:\n- Бұл ойдың дәлелі бар ма?\n- Досым осылай ойласа, мен оған не айтар едім?\n- ${T ? T.fix : 'Ең шынайы нәтиже қандай?'}`) }
    setBusy(false)
  }
  const done = () => { save(x => ({ ...x, reframes: [...(x.reframes || []), { date: new Date().toISOString(), sit, thought, trap, alt }].slice(-100) }), { xp: 20, coins: 5, reason: 'Ойды қайта құру' }); setSit(''); setThought(''); setTrap(null); setAlt(''); setAi(''); chime('win') }
  return (
    <div className="sk-grid2 wide">
      <section className="sk-card">
        <h3>Ойды қайта құру</h3>
        <p className="sk-muted">Сезімімізді көбіне жағдай емес, сол туралы ойымыз тудырады. Ойды тексеріп, теңгерімдірек ойға ауыстырып көр.</p>
        <label className="sk-lab">1. Не болды?</label>
        <textarea className="sk-ta sm" value={sit} onChange={(e) => setSit(e.target.value)} placeholder="Мысалы: Тақтаға шыққанда қатты қателестім" maxLength={400} />
        <label className="sk-lab">2. Сол сәтте басыңа қандай ой келді?</label>
        <textarea className="sk-ta sm" value={thought} onChange={(e) => setThought(e.target.value)} placeholder="Мысалы: Бәрі мені ақымақ деп ойлайды" maxLength={400} />
        <label className="sk-lab">3. Бұл қандай ой тұзағына ұқсайды?</label>
        <div className="sk-traps">{TRAPS.map(t => <button key={t.id} className={trap === t.id ? 'on' : ''} onClick={() => { setTrap(t.id); uiSound('tap') }}><b>{t.kk}</b><small>{t.ex}</small></button>)}</div>
        {T && <p className="sk-hint">💡 {T.fix}</p>}
      </section>
      <section className="sk-card">
        <label className="sk-lab">4. Теңгерімді балама ой</label>
        <textarea className="sk-ta" value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Мысалы: Мен бір рет қателестім, бірақ көп нәрсені дұрыс білемін. Келесіде алдын ала дайындаламын." maxLength={600} />
        <button className="sk-ghost" disabled={!sit.trim() || !thought.trim() || busy} onClick={askAi}><Wand2 size={17} />{busy ? 'ЖИ ойланып жатыр…' : 'ЖИ-ден кеңес алу'}</button>
        {ai && <div className="sk-ai">{ai.split('\n').map((l, i) => <p key={i}>{l.replace(/^[-*]\s*/, '• ')}</p>)}</div>}
        <button className="sk-btn" disabled={alt.trim().length < 5} onClick={done}>Сақтау<Check size={18} /></button>
        {sk.reframes?.length > 0 && <><h4>Соңғы жазбаларым</h4><div className="sk-hist">{sk.reframes.slice(-3).reverse().map((r, i) => <div key={i}><small>{fmtD(r.date)}</small><s>{r.thought}</s><b>→ {r.alt}</b></div>)}</div></>}
      </section>
    </div>
  )
}

function Gratitude({ sk, save }) {
  const [items, setItems] = useState(['', '', ''])
  const list = sk.gratitude || []
  const todayDone = list.some(g => g.date.slice(0, 10) === today())
  const add = () => { const it = items.map(s => s.trim()).filter(Boolean); if (!it.length) return; save(x => ({ ...x, gratitude: [...(x.gratitude || []), { date: new Date().toISOString(), items: it }].slice(-365) }), todayDone ? { xp: 3 } : { xp: 15, coins: 5, reason: 'Алғыс күнделігі' }); setItems(['', '', '']); chime('win') }
  return (
    <div className="sk-grid2 wide">
      <section className="sk-card">
        <h3>Алғыс күнделігі</h3>
        <p className="sk-muted">Күн сайын 3 жақсы нәрсені жазу — көңіл күйді жақсартып, оң нәрсені байқауға үйретеді.</p>
        {items.map((v, i) => <div key={i} className="sk-gi"><i>{i + 1}</i><input value={v} onChange={(e) => setItems(a => a.map((x, j) => j === i ? e.target.value : x))} placeholder={['Бүгін мені қуантқан нәрсе…', 'Маған көмектескен адам…', 'Өзім мақтан тұтатын нәрсе…'][i]} maxLength={160} aria-label={`${i + 1}-жақсы нәрсе`} /></div>)}
        <button className="sk-btn" onClick={add} disabled={!items.some(s => s.trim())}>Жазу<Check size={18} /></button>
        {todayDone && <p className="sk-ok big"><Check size={16} />Бүгін жазылды — жарайсың!</p>}
      </section>
      <section className="sk-card">
        <h3><TrendingUp size={20} />Жазбаларым · {list.length}</h3>
        {list.length === 0 ? <p className="sk-empty">Әзірге жазба жоқ.</p> : <div className="sk-glist">{list.slice(-12).reverse().map((g, i) => <div key={i}><small>{fmtD(g.date)}</small><ul>{g.items.map((t, k) => <li key={k}>{t}</li>)}</ul></div>)}</div>}
      </section>
    </div>
  )
}

export default function Skills({ sub }) {
  const { s, set, reward } = useApp()
  const tab = TABS.some(t => t.id === sub) ? sub : 'test'
  const sk = s.skills || {}
  const save = (fn, rw) => { set(x => ({ ...x, skills: fn(x.skills || {}) })); if (rw) reward(rw) }
  const last = sk.tests?.at(-1)?.scores
  return (
    <div className="sk">
      <style>{CSS}</style>
      <header className="sk-head">
        <div>
          <h1><Brain />EQ дағдылары</h1>
          <p>Эмоционалды интеллектті күн сайын 5 минутта дамыт: өзіңді тану, сезімді басқару, эмпатия, қарым-қатынас және дұрыс шешім.</p>
        </div>
        <Slot className="sk-bot" camera={{ position: [0, 1.45, 5.6], fov: 30 }} target={[0, 1.3, 0]} label="Көмекші робот"><group rotation-y={-0.35}><Robot pose="thumbs" face="joy" shadow={false} /></group></Slot>
      </header>
      {last && <div className="sk-mini">{SKILL_KEYS.map(k => <div key={k}><span style={{ background: SKILLS[k].color }} /><b>{last[k]}%</b><small>{SKILLS[k].short}</small></div>)}</div>}
      <nav className="sk-tabs" role="tablist">{TABS.map(t => <a key={t.id} role="tab" aria-selected={tab === t.id} href={'#/skills/' + t.id} className={tab === t.id ? 'on' : ''} onClick={() => uiSound('tap')}><t.icon size={18} />{t.kk}</a>)}</nav>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          {tab === 'test' && <Test sk={sk} save={save} />}
          {tab === 'practice' && <Practice sk={sk} save={save} />}
          {tab === 'lexicon' && <Lexicon />}
          {tab === 'reframe' && <Reframe sk={sk} save={save} />}
          {tab === 'gratitude' && <Gratitude sk={sk} save={save} />}
        </motion.div>
      </AnimatePresence>
      <p className="sk-note"><RotateCcw size={14} />Бағыт: CASEL — әлеуметтік-эмоционалдық оқытудың 5 құзыреті. Бұл тест медициналық диагноз емес, өзіңді түсінуге арналған құрал.</p>
    </div>
  )
}

const CSS = `
.sk { font-family: var(--ff-text); }
.sk-head { position: relative; display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-top: -6px; }
.sk-head h1 { display: flex; align-items: center; gap: 12px; margin: 0; font-family: 'Onest', sans-serif; font-size: clamp(28px, 3.2vw, 46px); font-weight: 800; color: var(--ink); } .sk-head h1 svg { width: 1em; height: 1em; color: #45A6E0; }
.sk-head p { margin: 6px 0 0; max-width: 720px; color: var(--muted); font-size: 15.5px; line-height: 1.45; }
.sk-bot { flex: none; width: 140px; height: 140px; margin-top: 4px; }
.sk-mini { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-top: 14px; } .sk-mini div { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 16px; background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); } .sk-mini span { width: 10px; height: 10px; border-radius: 50%; flex: none; } .sk-mini b { font-size: 18px; color: var(--ink); } .sk-mini small { font-size: 12px; color: var(--muted); font-weight: 700; }
.sk-tabs { display: flex; gap: 8px; margin-top: 16px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; } .sk-tabs::-webkit-scrollbar { display: none; }
.sk-tabs a { flex: none; display: inline-flex; align-items: center; gap: 8px; height: 46px; padding: 0 18px; border-radius: 999px; background: rgba(255,255,255,.8); border: 1.5px solid var(--line); font-weight: 700; font-size: 15px; color: var(--ink); } .sk-tabs a.on { background: linear-gradient(180deg, #56BEFF, #2F9DE0); color: #fff; border-color: transparent; box-shadow: 0 10px 22px -12px #2F9DE0; }
.sk-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; } .sk-grid2.wide { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); }
.sk-card { padding: 20px; border-radius: 26px; background: rgba(255,255,255,.75); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 18px 40px -30px rgba(50, 141, 190,.6); min-width: 0; }
.sk-card h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-family: 'Onest', sans-serif; font-size: 21px; font-weight: 800; color: var(--ink); } .sk-card h4 { margin: 16px 0 8px; font-size: 14px; color: var(--muted); }
.sk-h2 { margin: 6px 0 0; font-family: 'Onest', sans-serif; font-size: 26px; font-weight: 800; color: var(--ink); }
.sk-muted { margin: 6px 0 0; font-size: 14px; color: var(--muted); line-height: 1.45; } .sk-muted.c { text-align: center; } .sk-empty { margin: 30px 0; text-align: center; color: var(--muted); }
.sk-list { list-style: none; margin: 14px 0 0; padding: 0; display: flex; flex-direction: column; gap: 10px; } .sk-list li { display: grid; grid-template-columns: 30px 1fr; column-gap: 10px; } .sk-list li span { grid-row: span 2; width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center; color: #fff; } .sk-list b { font-size: 14.5px; color: var(--ink); } .sk-list small { font-size: 12.5px; color: var(--muted); line-height: 1.35; }
.sk-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 52px; margin-top: 16px; border-radius: 16px; color: #fff; font-weight: 700; font-size: 16px; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 12px 24px -14px #2F9DE0; } .sk-btn:disabled { opacity: .5; box-shadow: none; }
.sk-ghost { display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px; margin-top: 10px; border-radius: 12px; background: #E6F5FF; color: #2F95CF; font-weight: 700; font-size: 14px; } .sk-ghost:disabled { opacity: .5; }
.sk-radar { display: block; width: min(100%, 320px); margin: 6px auto 0; }
.sk-bars { display: flex; flex-direction: column; gap: 7px; margin-top: 8px; } .sk-bars div { display: grid; grid-template-columns: 110px 1fr 40px 34px; align-items: center; gap: 8px; font-size: 13px; color: var(--ink); font-weight: 600; } .sk-bars i { height: 9px; border-radius: 999px; background: #E9F2F8; overflow: hidden; } .sk-bars em { display: block; height: 100%; border-radius: inherit; } .sk-bars small { font-weight: 800; font-size: 12px; } .sk-bars .up { color: #16A06A; } .sk-bars .dn { color: #D04466; }
.sk-q { max-width: 760px; margin: 16px auto 0; } .sk-qtop { display: flex; align-items: center; gap: 10px; } .sk-qtop button { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; background: #EDF8FF; color: #2F95CF; } .sk-qtop span { display: inline-flex; align-items: center; gap: 6px; font-weight: 800; font-size: 14px; } .sk-qtop b { margin-left: auto; color: var(--muted); font-size: 14px; }
.sk-prog { height: 8px; margin-top: 12px; border-radius: 999px; background: #E9F2F8; overflow: hidden; } .sk-prog i { display: block; height: 100%; background: linear-gradient(90deg, #3EADF0, #7BCCFF); border-radius: inherit; transition: width .3s; }
.sk-q h2 { margin: 22px 0 18px; font-family: 'Onest', sans-serif; font-size: clamp(20px, 2.2vw, 27px); font-weight: 700; line-height: 1.35; color: var(--ink); text-align: center; }
.sk-scale { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; } .sk-scale button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px; border-radius: 16px; background: #fff; border: 1.5px solid var(--line); font-size: 13px; font-weight: 700; color: var(--ink); } .sk-scale i { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-style: normal; background: #EDF8FF; color: #2F95CF; font-size: 15px; } .sk-scale .on { border-color: #3EADF0; background: #F0F9FF; } .sk-scale .on i { background: #3EADF0; color: #fff; }
.sk-result { max-width: 760px; margin: 16px auto 0; } .sk-result h3 { justify-content: center; color: #2F95CF; }
.sk-two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; } .sk-two div { padding: 14px; border-radius: 18px; } .sk-two .good { background: #E3F8EF; } .sk-two .grow { background: #FFF4DA; } .sk-two small { font-weight: 700; font-size: 12px; color: var(--muted); } .sk-two b { display: block; font-size: 17px; color: var(--ink); margin-top: 2px; } .sk-two p { margin: 4px 0 0; font-size: 13px; color: #475B66; line-height: 1.4; }
.sk-pt { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; } .sk-chip { padding: 4px 12px; border-radius: 999px; color: #fff; font-size: 12.5px; font-weight: 800; }
.sk-ok { display: inline-flex; align-items: center; gap: 4px; color: #13865E; font-weight: 700; font-size: 13px; } .sk-ok.big { margin-top: 10px; font-size: 14px; }
.sk-steps { list-style: none; padding: 0; margin: 14px 0 0; display: flex; flex-direction: column; gap: 8px; } .sk-steps li { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: 14px; background: #F4FBFF; font-size: 15px; line-height: 1.4; color: var(--ink); } .sk-steps i { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 800; font-size: 13px; color: #fff; background: #68BDF2; }
.sk-listen { margin-top: 10px; height: 36px; padding: 0 14px; border-radius: 999px; background: #E6F5FF; color: #2F95CF; font-weight: 700; font-size: 13.5px; }
.sk-lab { display: block; margin-top: 16px; font-weight: 800; font-size: 14.5px; color: var(--ink); }
.sk-ta { width: 100%; min-height: 110px; margin-top: 8px; padding: 12px 14px; border-radius: 16px; border: 1.5px solid var(--line); background: #fff; font-size: 15px; line-height: 1.45; resize: vertical; outline: none; color: var(--ink); } .sk-ta.sm { min-height: 70px; } .sk-ta:focus, .sk-gi input:focus, .sk-im input:focus { border-color: #7BCCFF; }
.sk-im { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; } .sk-im div { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-weight: 700; color: var(--ink); } .sk-im input { flex: 1; min-width: 160px; height: 44px; padding: 0 12px; border-radius: 12px; border: 1.5px solid var(--line); font-size: 15px; outline: none; background: #fff; color: var(--ink); }
.sk-preview { margin: 4px 0 0; padding: 12px 14px; border-radius: 14px; background: linear-gradient(135deg, #E6F5FF, #E3F1FF); font-weight: 600; color: #1E6286; }
.sk-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .sk-stats div { display: grid; grid-template-columns: auto 1fr; column-gap: 8px; align-items: center; padding: 12px; border-radius: 16px; background: #FFF4DA; color: #C26A00; } .sk-stats div:last-child { background: #E6F5FF; color: #45A6E0; } .sk-stats svg { grid-row: span 2; } .sk-stats b { font-size: 22px; color: var(--ink); } .sk-stats small { font-size: 12px; color: var(--muted); font-weight: 700; }
.sk-plist { display: flex; flex-direction: column; gap: 4px; max-height: 470px; overflow-y: auto; } .sk-plist button { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 14px; text-align: left; } .sk-plist button:hover { background: #F4FBFF; } .sk-plist button.on { background: #E6F5FF; } .sk-plist i { width: 10px; height: 30px; border-radius: 999px; flex: none; } .sk-plist b { display: block; font-size: 14.5px; color: var(--ink); } .sk-plist small { font-size: 12px; color: var(--muted); } .sk-plist .dn { margin-left: auto; color: #13865E; }
.sk-emos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 14px; } .sk-emos button { display: flex; align-items: center; gap: 10px; height: 52px; padding: 0 14px; border-radius: 16px; background: #fff; border: 1.5px solid var(--line); font-weight: 700; color: var(--ink); } .sk-emos span { font-size: 24px; } .sk-emos .on { border-color: var(--c); box-shadow: 0 0 0 2px var(--c); }
.sk-body { margin: 10px 0 0; padding: 10px 14px; border-radius: 14px; background: #F4FBFF; font-size: 14.5px; color: var(--ink); }
.sk-words { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; } .sk-words button { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 12px 14px; border-radius: 16px; background: #fff; border: 1.5px solid var(--line); text-align: left; } .sk-words button:hover { border-color: #7BCCFF; } .sk-words b { font-size: 16px; color: var(--ink); } .sk-words span { font-size: 13px; color: var(--muted); line-height: 1.35; }
.sk-traps { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; } .sk-traps button { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--line); text-align: left; } .sk-traps .on { border-color: #3EADF0; background: #F0F9FF; } .sk-traps b { font-size: 14px; color: var(--ink); } .sk-traps small { font-size: 12px; color: var(--muted); line-height: 1.3; }
.sk-hint { margin: 10px 0 0; padding: 10px 14px; border-radius: 14px; background: #FFF4DA; color: #6B4A00; font-size: 14px; }
.sk-ai { margin-top: 10px; padding: 12px 14px; border-radius: 14px; background: linear-gradient(135deg, #E6F5FF, #E3F1FF); font-size: 14.5px; color: #1E6286; } .sk-ai p { margin: 2px 0; }
.sk-hist { display: flex; flex-direction: column; gap: 8px; } .sk-hist div { padding: 10px 12px; border-radius: 14px; background: #F4FBFF; font-size: 13.5px; display: flex; flex-direction: column; gap: 3px; } .sk-hist small { color: var(--muted); } .sk-hist s { color: #94A8B3; } .sk-hist b { color: #1E6286; font-weight: 700; }
.sk-gi { display: flex; align-items: center; gap: 10px; margin-top: 10px; } .sk-gi i { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 800; color: #fff; background: linear-gradient(180deg, #FFC24A, #F5A524); } .sk-gi input { flex: 1; min-width: 0; height: 48px; padding: 0 14px; border-radius: 14px; border: 1.5px solid var(--line); font-size: 15px; outline: none; background: #fff; color: var(--ink); }
.sk-glist { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; max-height: 460px; overflow-y: auto; } .sk-glist div { padding: 12px 14px; border-radius: 16px; background: #FFFBEF; border: 1.5px solid #FFE9B3; } .sk-glist small { font-weight: 800; color: #B97A00; font-size: 12px; } .sk-glist ul { margin: 6px 0 0; padding-left: 18px; font-size: 14.5px; color: var(--ink); line-height: 1.45; }
.sk-note { display: flex; align-items: center; gap: 6px; margin: 16px 0 0; font-size: 12.5px; color: var(--muted); }
@media (max-width: 1023px) {
  .sk-bot { width: 96px; height: 96px; margin-top: -10px; } .sk-mini { grid-template-columns: repeat(3, 1fr); } .sk-mini div:nth-child(n+4) { display: none; }
  .sk-grid2, .sk-grid2.wide { grid-template-columns: minmax(0, 1fr); } .sk-card { padding: 16px; border-radius: 22px; }
  .sk-scale { grid-template-columns: 1fr; } .sk-scale button { flex-direction: row; justify-content: flex-start; padding: 10px 14px; font-size: 15px; }
  .sk-words, .sk-traps, .sk-two { grid-template-columns: 1fr; } .sk-bars div { grid-template-columns: 96px 1fr 38px 30px; font-size: 12.5px; }
}
`
