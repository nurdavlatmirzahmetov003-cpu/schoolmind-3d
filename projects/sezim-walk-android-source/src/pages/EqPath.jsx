// «Менің EQ жолым» — бір дағдыны ретімен үйрету: бастапқы жағдаят → Unity миссиясы → «Жауабыңды қайта құрып көр»
// → жаңа жағдаят (көмексіз) → «Бүгін қолданып көр» → бір аптадан кейін. «Дағды картасы» әр кезеңдегі өлшемдерді көрсетеді.
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Route, Check, ChevronRight, Lock, Play, MessageCircle, Sparkles, Map as MapIcon, Gamepad2, PenLine, Lightbulb, CalendarClock, RotateCcw, Box } from 'lucide-react'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { uiSound, chime, fireworks } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { PATH, CRITERIA, analyzeAnswer, scoreOf, reactLocal, TODAY_ACTIONS, TODAY_STATUS } from '../data/eqPath'

const ICON = { case: PenLine, mission: Gamepad2, rewrite: MessageCircle, today: Lightbulb }
const DAY = 864e5
const islandsDone = () => { try { return !!(JSON.parse(localStorage.getItem('sezim-emotion-islands-v2'))?.mask & 1) } catch { return false } }

export function usePath() {
  const { s, set, reward } = useApp()
  const st = s.eqPath?.[PATH.id] || {}
  const save = (fn, rw) => { set(x => ({ ...x, eqPath: { ...(x.eqPath || {}), [PATH.id]: fn(x.eqPath?.[PATH.id] || {}) } })); if (rw) reward(rw) }
  const doneIds = PATH.steps.filter(stp => st[stp.id]?.done).map(stp => stp.id)
  const next = PATH.steps.find(stp => !st[stp.id]?.done) || null
  return { st, save, doneIds, next, demo: !!s.profile.demo }
}

function Criteria({ r, edit, onToggle }) {
  return (
    <ul className="ep-crit">{CRITERIA.map(c => <li key={c.id} className={r[c.id] ? 'ok' : ''}>
      <button type="button" disabled={!edit} onClick={() => onToggle?.(c.id)} aria-pressed={!!r[c.id]}><i>{r[c.id] ? <Check size={14} strokeWidth={3} /> : null}</i><span><b>{c.kk}</b><small>{c.hint}</small></span></button>
    </li>)}</ul>
  )
}

function CaseStep({ step, data, onDone }) {
  const [text, setText] = useState(data?.text || '')
  const [r, setR] = useState(data?.r || null)
  const submit = () => { setR(analyzeAnswer(text)); uiSound('pop') }
  return (
    <div>
      <div className="ep-case"><span>{step.who}</span><p>{step.text}</p></div>
      {!step.noHints && !r && <p className="ep-hint">💡 Жақсы жауапта: екі жақты тыңдау, ашық сұрақ, ортақ шешім, кінәсіз сөз.</p>}
      <textarea className="ep-ta" value={text} onChange={(e) => { setText(e.target.value); setR(null) }} placeholder="Өз сөзіңмен жаз…" maxLength={600} aria-label="Жауабың" />
      {!r ? <button className="ep-btn" disabled={text.trim().length < 6} onClick={submit}>Тексеру<ChevronRight size={18} /></button> : <>
        <h4>Кері байланыс · {scoreOf(r)}/4</h4>
        <p className="ep-muted">Жүйе мәтініңді шамамен талдады. Келіспесең — өзің белгіле.</p>
        <Criteria r={r} edit onToggle={(id) => setR(x => ({ ...x, [id]: !x[id] }))} />
        {!r.open && <p className="ep-tip">🗝 Ашық сұрақ үлгісі: «Сендер не сезіндіңдер?», «Қалай шешкен дұрыс деп ойлайсыңдар?»</p>}
        <button className="ep-btn" onClick={() => onDone({ text, r })}>Сақтап, келесі қадамға<ChevronRight size={18} /></button>
      </>}
    </div>
  )
}

function RewriteStep({ step, data, onDone }) {
  const [first, setFirst] = useState(data?.first || '')
  const [react, setReact] = useState(data?.react || null)
  const [fin, setFin] = useState(data?.final || '')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    const r = analyzeAnswer(first), loc = reactLocal(r)
    let reply = loc.reply
    try { const g = await api('/api/generate', { prompt: `Сен — 14 жастағы Айда. Сынып чатында сенің суретіңе күлкілі стикер жіберіп мазақтады, бәрі күлді, сен ренжіп үндемей қалдың. Сыныптасың саған жеке хабарлама жазды: «${first}». Айданың атынан 1–2 сөйлеммен шынайы, жасөспірімше жауап бер. Егер хабарлама кінәлау немесе кеңес беру болса — сыпайы түрде жабылып қал; ашық сұрақ болса — сәл ашыл. Тек жауапты жаз.` }); if (g?.text) reply = g.text.trim().replace(/^["«]|["»]$/g, '') } catch { /* ереже бойынша */ }
    setReact({ r, reply, tip: loc.tip, mood: loc.mood }); setBusy(false); uiSound('pop')
  }
  const finR = fin.trim().length > 6 ? analyzeAnswer(fin) : null
  return (
    <div>
      <div className="ep-case"><span>{step.who}</span><p>{step.text}</p></div>
      <label className="ep-lab">1. Алғашқы жауабың</label>
      <textarea className="ep-ta sm" value={first} onChange={(e) => setFirst(e.target.value)} disabled={!!react} placeholder="Айдаға жазатын хабарламаң…" maxLength={500} />
      {!react ? <button className="ep-btn" disabled={first.trim().length < 6 || busy} onClick={send}>{busy ? 'Айда оқып жатыр…' : 'Жіберу'}<ChevronRight size={18} /></button> : <>
        <div className={`ep-reply ${react.mood}`}><b>Айда:</b> {react.reply}</div>
        <p className="ep-tip">💡 Бір нақты кеңес: {react.tip}</p>
        <label className="ep-lab">2. Жауабыңды қайта құрып көр</label>
        <textarea className="ep-ta sm" value={fin} onChange={(e) => setFin(e.target.value)} placeholder="Кеңесті ескеріп, қайта жаз…" maxLength={500} />
        {finR && <><h4>Салыстыру: {scoreOf(react.r)}/4 → {scoreOf(finR)}/4</h4><Criteria r={finR} /></>}
        <button className="ep-btn" disabled={!finR} onClick={() => onDone({ first, react, final: fin, r: finR })}>Сақтау<Check size={18} /></button>
      </>}
    </div>
  )
}

function MissionStep({ onDone }) {
  const [done, setDone] = useState(islandsDone())
  useEffect(() => { const iv = setInterval(() => setDone(islandsDone()), 2500); return () => clearInterval(iv) }, [])
  return (
    <div>
      <div className="ep-case"><span>Unity · Эмоция аралдары</span><p>{PATH.steps[1].text}</p></div>
      <a className="ep-btn alt" href="#/unity" onClick={() => uiSound('open')}><Box size={18} />«Татуласу көпірін» ашу</a>
      {done ? <p className="ep-ok"><Check size={16} />Миссия орындалды — Unity-ден белгі алынды!</p> : <p className="ep-muted">Миссияны орындаған соң осы бетке орал. Белгі өзі есептеледі.</p>}
      <button className="ep-btn" onClick={() => onDone({ auto: done })}>{done ? 'Келесі қадам' : 'Миссияны орындадым'}<ChevronRight size={18} /></button>
    </div>
  )
}

export function TodayStep({ data, onDone, compact }) {
  const [act, setAct] = useState(data?.action || null)
  return (
    <div>
      {!compact && <p className="ep-muted">Өмірде бір шағын әрекет таңда. Жеке оқиғаны жазу міндетті емес.</p>}
      <div className="ep-acts">{TODAY_ACTIONS.map(a => <button key={a} type="button" className={act === a ? 'on' : ''} onClick={() => { setAct(a); uiSound('tap') }}>{a}</button>)}</div>
      {act && <><h4>Кейін белгіле: қалай болды?</h4><div className="ep-stat">{TODAY_STATUS.map(([k, t, e]) => <button key={k} type="button" className={data?.status === k ? 'on' : ''} onClick={() => onDone({ action: act, status: k, at: new Date().toISOString() })}><span>{e}</span>{t}</button>)}</div>
        <button type="button" className="ep-link" onClick={() => onDone({ action: act, status: null, at: new Date().toISOString() }, true)}>Кейін белгілеймін</button></>}
    </div>
  )
}

export default function EqPath() {
  const { st, save, doneIds, next, demo } = usePath()
  const [open, setOpen] = useState(next?.id || 'pre')
  const [tab, setTab] = useState('path')
  useEffect(() => { if (next) setOpen(next.id) }, [next?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const applyAt = st.apply?.at ? new Date(st.apply.at).getTime() : null
  const weekOpen = demo || st.weekUnlocked || (applyAt && Date.now() - applyAt >= 7 * DAY)
  const finish = (id, data, keepOpen) => {
    const rw = { pre: { xp: 15, coins: 4 }, mission: { xp: 20, coins: 5 }, rewrite: { xp: 25, coins: 6 }, apply: { xp: 30, coins: 8 }, today: { xp: 10, coins: 3 }, week: { xp: 40, coins: 12 } }[id]
    save(x => ({ ...x, [id]: { ...data, done: !keepOpen || !!data.status, at: new Date().toISOString() }, startedAt: x.startedAt || new Date().toISOString() }), !keepOpen ? { ...rw, reason: 'EQ жолы: ' + PATH.steps.find(s => s.id === id).title } : null)
    chime('win'); if (id === 'week') fireworks()
  }
  const map = [['pre', 'Бастапқы'], ['rewrite', 'Жаттығудан кейін'], ['apply', 'Жаңа жағдаят'], ['week', 'Бір аптадан соң']]
  const openQ = st.apply?.r?.open
  return (
    <div className="ep">
      <style>{CSS}</style>
      <header className="ep-head">
        <div>
          <h1><Route />Менің EQ жолым</h1>
          <p>Ойындар мен жаттығулар бір оқу жолына біріккен: үйрен → жаттық → қолдан → ой жүгірт.</p>
          <div className="ep-skill"><small>Қазіргі дағды</small><b>{PATH.skill}</b><span>Жол: «{PATH.title}» · 13–17 жас</span></div>
        </div>
        <Slot className="ep-bot" camera={{ position: [0, 1.45, 5.6], fov: 30 }} target={[0, 1.3, 0]} label="Робот-жаттықтырушы"><group rotation-y={-0.35}><Robot pose="teach" face="joy" shadow={false} /></group></Slot>
      </header>
      <div className="ep-prog"><i style={{ width: `${(doneIds.length / PATH.steps.length) * 100}%` }} /><span>{doneIds.length}/{PATH.steps.length} қадам</span></div>
      <nav className="ep-tabs"><button className={tab === 'path' ? 'on' : ''} onClick={() => setTab('path')}><Route size={17} />Жол</button><button className={tab === 'map' ? 'on' : ''} onClick={() => setTab('map')}><MapIcon size={17} />Дағды картасы</button></nav>

      {tab === 'path' ? (
        <div className="ep-steps">
          {PATH.steps.map((stp, i) => {
            const I = ICON[stp.kind] || PenLine, done = !!st[stp.id]?.done, locked = stp.id === 'week' && !weekOpen && !done
            const prevDone = i === 0 || !!st[PATH.steps[i - 1].id]?.done || stp.id === 'today' || stp.id === 'mission'
            const isOpen = open === stp.id
            return (
              <section key={stp.id} className={`ep-step ${done ? 'done' : ''} ${isOpen ? 'open' : ''}`}>
                <button className="ep-sh" onClick={() => { setOpen(isOpen ? null : stp.id); uiSound('tap') }} aria-expanded={isOpen}>
                  <i>{done ? <Check size={18} strokeWidth={3} /> : locked ? <Lock size={16} /> : i + 1}</i>
                  <span><b>{stp.title}</b><small>{stp.short}</small></span><I size={20} className="ep-si" />
                </button>
                <AnimatePresence>{isOpen && (
                  <motion.div className="ep-sb" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                    {locked ? <div className="ep-lock"><CalendarClock size={28} /><p>Бұл қадам «Жаңа жағдаяттан» 7 күн өткен соң ашылады — дағдың сақталғанын тексереміз.</p>{applyAt && <small>Ашылады: {new Date(applyAt + 7 * DAY).toLocaleDateString('kk-KZ', { day: 'numeric', month: 'long' })}</small>}</div>
                      : !prevDone && !done ? <p className="ep-muted">Алдымен алдыңғы қадамды орында.</p>
                      : stp.kind === 'case' ? <CaseStep step={stp} data={st[stp.id]} onDone={(d) => finish(stp.id, d)} />
                      : stp.kind === 'rewrite' ? <RewriteStep step={stp} data={st[stp.id]} onDone={(d) => finish(stp.id, d)} />
                      : stp.kind === 'mission' ? <MissionStep onDone={(d) => finish(stp.id, d)} />
                      : <TodayStep data={st.today} onDone={(d, later) => finish('today', d, later)} />}
                  </motion.div>
                )}</AnimatePresence>
              </section>
            )
          })}
          {st.week?.done && <div className="ep-final"><Sparkles size={22} /><div><b>Жол аяқталды!</b><p>{st.week.r?.open ? 'Сен жаңа жағдайда ашық сұрақты көмексіз қоя алдың — басты мақсатқа жеттің.' : 'Жол аяқталды. Ашық сұрақ қоюды тағы жаттықтырайық — жолды қайта өтуге болады.'}</p></div><button onClick={() => { if (confirm('Жолды басынан бастау керек пе? Дағды картасы сақталады.')) save(x => ({ history: [...(x.history || []), { pre: x.pre, rewrite: x.rewrite, apply: x.apply, week: x.week, at: new Date().toISOString() }] })) }}><RotateCcw size={16} />Қайта өту</button></div>}
        </div>
      ) : (
        <div className="ep-map">
          <p className="ep-muted">Бір дағдыны әр кезеңде әртүрлі жағдаятта қалай қолданғаның. EQ радары (Өзін-өзі бағалау) — «EQ дағдылары» бөлімінде бөлек.</p>
          <div className="ep-table" role="table">
            <div className="ep-row hd" role="row"><span>Өлшем</span>{map.map(([k, t]) => <span key={k}>{t}</span>)}</div>
            {CRITERIA.map(c => <div className="ep-row" role="row" key={c.id}><span><b>{c.kk}</b></span>{map.map(([k]) => { const r = st[k]?.r; return <span key={k} className={r ? (r[c.id] ? 'y' : 'n') : 'e'}>{r ? (r[c.id] ? '✓' : '—') : '·'}</span> })}</div>)}
            <div className="ep-row tot" role="row"><span><b>Барлығы</b></span>{map.map(([k]) => <span key={k}>{st[k]?.r ? `${scoreOf(st[k].r)}/4` : '·'}</span>)}</div>
          </div>
          <div className={`ep-goal ${openQ ? 'ok' : ''}`}><b>Негізгі өлшем:</b> {PATH.goal} — {st.apply?.r ? (openQ ? 'орындалды ✓' : 'әлі жаттығу керек') : 'жаңа жағдаятты өткен соң көрінеді'}</div>
          {st.today?.action && <div className="ep-todayl"><Lightbulb size={18} /><span><b>Бүгін қолданып көр:</b> {st.today.action}</span><em>{TODAY_STATUS.find(t => t[0] === st.today.status)?.[1] || 'белгіленбеген'}</em></div>}
        </div>
      )}
    </div>
  )
}

const CSS = `
.ep { font-family: var(--ff-text); }
.ep-head { display: flex; justify-content: space-between; gap: 16px; margin-top: -6px; }
.ep-head h1 { display: flex; align-items: center; gap: 12px; margin: 0; font-family: 'Onest', sans-serif; font-size: clamp(28px, 3.2vw, 46px); font-weight: 800; color: var(--ink); } .ep-head h1 svg { width: 1em; height: 1em; color: #45A6E0; }
.ep-head p { margin: 6px 0 0; color: var(--muted); font-size: 15.5px; }
.ep-skill { display: inline-flex; flex-direction: column; gap: 2px; margin-top: 12px; padding: 12px 16px; border-radius: 18px; background: linear-gradient(135deg, #E6F5FF, #E3F1FF); } .ep-skill small { font-weight: 800; font-size: 12px; color: #45A6E0; } .ep-skill b { font-size: 17px; color: var(--ink); } .ep-skill span { font-size: 12.5px; color: var(--muted); }
.ep-bot { flex: none; width: 150px; height: 150px; }
.ep-prog { position: relative; height: 26px; margin-top: 14px; border-radius: 999px; background: rgba(255,255,255,.75); overflow: hidden; } .ep-prog i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #3EADF0, #3E9BEA); border-radius: inherit; transition: width .4s; } .ep-prog span { position: relative; display: block; text-align: center; line-height: 26px; font-size: 12.5px; font-weight: 800; color: var(--ink); mix-blend-mode: normal; }
.ep-tabs { display: flex; gap: 8px; margin-top: 14px; } .ep-tabs button { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid var(--line); font-weight: 700; color: var(--ink); } .ep-tabs .on { background: linear-gradient(180deg, #56BEFF, #2F9DE0); color: #fff; border-color: transparent; }
.ep-steps { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }
.ep-step { border-radius: 22px; background: rgba(255,255,255,.78); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 14px 30px -26px rgba(50, 141, 190,.6); overflow: hidden; } .ep-step.open { box-shadow: 0 0 0 2px #B3E2FF, 0 18px 36px -26px rgba(50, 141, 190,.7); }
.ep-sh { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 18px; text-align: left; } .ep-sh > i { flex: none; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 800; color: #45A6E0; background: #E6F5FF; } .ep-step.done .ep-sh > i { background: #2FCB98; color: #fff; }
.ep-sh span { flex: 1; min-width: 0; } .ep-sh b { display: block; font-size: 16.5px; color: var(--ink); } .ep-sh small { color: var(--muted); font-size: 13px; } .ep-si { color: #68BDF2; flex: none; }
.ep-sb { padding: 0 18px 18px; overflow: hidden; }
.ep-case { padding: 14px 16px; border-radius: 16px; background: #F4FBFF; border-left: 4px solid #68BDF2; } .ep-case span { font-weight: 800; font-size: 12.5px; color: #45A6E0; } .ep-case p { margin: 4px 0 0; font-size: 15.5px; line-height: 1.5; color: var(--ink); }
.ep-hint, .ep-tip { margin: 10px 0 0; padding: 10px 14px; border-radius: 14px; background: #FFF4DA; color: #6B4A00; font-size: 14px; line-height: 1.4; }
.ep-lab { display: block; margin-top: 14px; font-weight: 800; font-size: 14.5px; color: var(--ink); }
.ep-ta { width: 100%; min-height: 110px; margin-top: 10px; padding: 12px 14px; border-radius: 16px; border: 1.5px solid var(--line); background: #fff; font-size: 15px; line-height: 1.45; resize: vertical; outline: none; color: var(--ink); } .ep-ta.sm { min-height: 80px; } .ep-ta:focus { border-color: #7BCCFF; } .ep-ta:disabled { opacity: .7; }
.ep-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-width: 220px; height: 50px; margin-top: 12px; padding: 0 20px; border-radius: 16px; color: #fff; font-weight: 700; font-size: 15.5px; background: linear-gradient(180deg, #56BEFF, #2F9DE0); } .ep-btn:disabled { opacity: .5; } .ep-btn.alt { background: linear-gradient(90deg, #3E9BEA, #54CEFF); margin-right: 10px; }
.ep-muted { margin: 8px 0 0; font-size: 13.5px; color: var(--muted); } .ep-ok { display: flex; align-items: center; gap: 6px; margin: 10px 0 0; color: #13865E; font-weight: 700; }
.ep-sb h4 { margin: 16px 0 4px; font-size: 15px; color: var(--ink); }
.ep-crit { list-style: none; margin: 8px 0 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .ep-crit button { display: flex; gap: 10px; align-items: flex-start; width: 100%; padding: 10px 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--line); text-align: left; } .ep-crit button:disabled { cursor: default; }
.ep-crit i { flex: none; width: 22px; height: 22px; border-radius: 7px; display: grid; place-items: center; border: 2px solid #C7DAE6; color: #fff; margin-top: 1px; } .ep-crit .ok button { border-color: #2FCB98; background: #F0FBF6; } .ep-crit .ok i { background: #2FCB98; border-color: #2FCB98; }
.ep-crit b { display: block; font-size: 14px; color: var(--ink); } .ep-crit small { font-size: 12px; color: var(--muted); line-height: 1.3; }
.ep-reply { margin-top: 12px; padding: 12px 14px; border-radius: 16px 16px 16px 6px; background: #fff; box-shadow: 0 8px 18px -14px rgba(40, 103, 140,.6); font-size: 15px; } .ep-reply.hurt { border-left: 4px solid #F07A95; } .ep-reply.closed { border-left: 4px solid #F5A524; } .ep-reply.warmer { border-left: 4px solid #3E9BEA; } .ep-reply.ok { border-left: 4px solid #2FCB98; }
.ep-acts { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; } .ep-acts button { padding: 12px 14px; border-radius: 14px; background: #fff; border: 1.5px solid var(--line); text-align: left; font-size: 14.5px; color: var(--ink); } .ep-acts .on { border-color: #3EADF0; background: #F0F9FF; font-weight: 700; }
.ep-stat { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; } .ep-stat button { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 8px; border-radius: 14px; background: #fff; border: 1.5px solid var(--line); font-weight: 700; font-size: 13.5px; color: var(--ink); } .ep-stat span { font-size: 22px; } .ep-stat .on { border-color: #3EADF0; background: #F0F9FF; }
.ep-link { margin-top: 10px; font-size: 13.5px; font-weight: 700; color: #45A6E0; }
.ep-lock { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 16px; text-align: center; color: #45A6E0; } .ep-lock p { margin: 0; color: var(--ink); font-size: 14.5px; } .ep-lock small { color: var(--muted); }
.ep-final { display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 22px; background: linear-gradient(135deg, #E3F8EF, #E3F1FF); color: #0F6B4A; } .ep-final div { flex: 1; } .ep-final b { font-size: 17px; color: var(--ink); } .ep-final p { margin: 4px 0 0; font-size: 14px; color: #273B46; } .ep-final button { display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px; border-radius: 12px; background: #fff; font-weight: 700; color: #2F95CF; }
.ep-map { margin-top: 14px; padding: 18px; border-radius: 24px; background: rgba(255,255,255,.78); border: 1.5px solid rgba(255,255,255,.95); }
.ep-table { margin-top: 12px; border-radius: 16px; overflow: hidden; border: 1.5px solid var(--line); } .ep-row { display: grid; grid-template-columns: 1.6fr repeat(4, 1fr); } .ep-row span { padding: 12px 10px; border-top: 1px solid #E9F2F8; font-size: 14px; color: var(--ink); text-align: center; } .ep-row span:first-child { text-align: left; }
.ep-row.hd span { border-top: 0; background: #F0F9FF; font-weight: 800; font-size: 12.5px; color: #2F95CF; } .ep-row .y { color: #13865E; font-weight: 800; font-size: 17px; background: #F0FBF6; } .ep-row .n { color: #C0284F; } .ep-row .e { color: #C2D3DE; } .ep-row.tot span { font-weight: 800; background: #FAFDFF; }
.ep-goal { margin-top: 12px; padding: 12px 14px; border-radius: 14px; background: #FFF4DA; color: #6B4A00; font-size: 14px; } .ep-goal.ok { background: #E3F8EF; color: #0F6B4A; }
.ep-todayl { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; padding: 12px 14px; border-radius: 14px; background: #F4FBFF; font-size: 14px; color: var(--ink); } .ep-todayl em { margin-left: auto; font-style: normal; font-weight: 800; color: #45A6E0; }
@media (max-width: 1023px) { .ep-bot { display: none; } .ep-crit { grid-template-columns: 1fr; } .ep-row { grid-template-columns: 1.3fr repeat(4, 1fr); } .ep-row span { padding: 10px 4px; font-size: 12px; } .ep-btn { width: 100%; min-width: 0; } .ep-btn.alt { margin-right: 0; } .ep-final { flex-direction: column; align-items: flex-start; } }
`
