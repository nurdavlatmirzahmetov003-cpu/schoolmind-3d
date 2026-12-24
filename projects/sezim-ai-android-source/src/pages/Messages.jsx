// Хабарлар: оқушы ↔ ата-ана / мұғалім. Оқушы өз мәселесін немесе досының мәселесін сенімді ересекпен бөліседі.
// Байланыс: оқушының 6 таңбалы коды → ата-ана/мұғалім енгізеді. Деректер бұлттағы серверде (аккаунтпен кіргенде).
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { MessageCircleHeart, Send, Copy, Check, UserPlus, ShieldAlert, Phone, Users, ChevronLeft, LogIn, Lock } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar } from '../components/ui'
import { detectRisk } from '../../shared/safety.js'
import { uiSound, chime } from '../lib/fx'
import { ABOUT, ROLE_KK, cloudReady, getMe, getLinks, joinLink, getThreads, getThread, sendMessage, demoData } from '../lib/messages'
import { PageBackBar } from '../components/AyalaDashboardKit'

const fmt = (iso) => { const d = new Date(iso); const today = new Date().toDateString() === d.toDateString(); return today ? d.toLocaleTimeString('kk-KZ', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('kk-KZ', { day: 'numeric', month: 'short' }) }

export default function Messages() {
  const { s } = useApp()
  const p = s.profile, demo = !!p.demo, cloud = cloudReady()
  const student = p.role === 'student'
  const [me, setMe] = useState(null)
  const [people, setPeople] = useState([])
  const [threads, setThreads] = useState([])
  const [sel, setSel] = useState(null)
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [about, setAbout] = useState('me')
  const [urgent, setUrgent] = useState(false)
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const demoDb = useMemo(() => demoData(p.role === 'student' ? 'student' : 'adult'), [p.role])
  const [demoThreads, setDemoThreads] = useState(() => demoDb.threads)
  const end = useRef(null)

  const reload = async () => {
    if (!cloud) return
    try { const [m, ppl, th] = await Promise.all([getMe(), getLinks(), getThreads()]); setMe(m.user); setPeople(ppl); setThreads(th); if (!sel && ppl[0]) setSel(ppl[0].id) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { if (demo) { setPeople(demoDb.people); setSel(demoDb.people[0]?.id) } else reload() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sel || demo || !cloud) return
    let alive = true
    const load = () => getThread(sel).then(m => { if (alive) { setMsgs(m); dispatchEvent(new Event('sezim:msgs-read')) } }).catch(() => {})
    load(); const iv = setInterval(load, 8000)
    return () => { alive = false; clearInterval(iv) }
  }, [sel, demo, cloud])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, demoThreads, sel])

  const risk = text.length > 6 ? detectRisk(text) : { level: 'none' }
  const list = demo ? (demoThreads[sel] || []) : msgs.map(m => ({ ...m, mine: m.from === me?.id }))
  const unread = (id) => threads.find(t => t.id === id)?.unread || 0
  const person = people.find(x => x.id === sel)

  const send = async () => {
    const t = text.trim(); if (!t || !sel) return
    const urg = urgent || risk.level === 'high'
    if (demo) { setDemoThreads(d => ({ ...d, [sel]: [...(d[sel] || []), { id: Date.now(), mine: true, about, urgent: urg, text: t, at: new Date().toISOString() }] })); setText(''); chime('ok'); return }
    setBusy(true); setErr('')
    try { const m = await sendMessage({ to: sel, text: t, about: student ? about : 'other', urgent: urg }); setMsgs(x => [...x, m]); setText(''); setUrgent(false); chime('ok') }
    catch (e) { setErr(e.message) }
    setBusy(false)
  }
  const join = async () => {
    setErr(''); setBusy(true)
    try { const r = await joinLink(code); setCode(''); chime('win'); await reload(); setSel(r.child.id) } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  const myCode = demo ? 'K7M2QX' : me?.linkCode
  const role = p.role || 'student'
  const backHref = role === 'teacher' ? '#/teacher' : role === 'parent' ? '#/parent' : role === 'admin' ? '#/admin' : '#/home'

  if (!demo && !cloud) return (
    <div className="ms max-w-[1160px] mx-auto space-y-5 pb-10"><style>{CSS}</style>
      <PageBackBar
        backHref={backHref}
        backLabel="Басты бет"
        title="Хабарламалар"
        subtitle="Оқушы, ата-ана және мұғалім арасындағы қауіпсіз байланыс"
      />
      <div className="ms-lock"><Lock size={40} /><b>Ата-ана мен мұғаліммен чат үшін аккаунтпен кір</b><p>Хабарлар бұлттағы серверде сақталады — сондықтан кез келген құрылғыдан ашылады. Шығып, «Кіру» арқылы email мен құпиясөзіңді енгіз.</p><a className="ms-btn" href="#/settings"><LogIn size={18} />Баптауларға өту</a></div>
    </div>
  )

  return (
    <div className="ms max-w-[1160px] mx-auto space-y-5 pb-10">
      <style>{CSS}</style>
      <PageBackBar
        backHref={backHref}
        backLabel="Басты бет"
        title="Хабарламалар"
        subtitle={student ? 'Өзіңде немесе досыңда мәселе болса — сенімді ересекпен бөліс. Сен жалғыз емессің.' : 'Балаңыз / оқушыңыз жазған хабарлар. Байланыс үшін оқушының кодын енгізіңіз.'}
        badge={demo ? 'ҮЛГІ · ДЕМО' : 'ХАБАРЛАМАЛАР'}
      />
      <div className="ms-grid">
        <aside className="ms-side">
          {student ? (
            <div className="ms-code">
              <small>Сенің байланыс кодың</small>
              <div><b>{myCode || '……'}</b><button onClick={() => { navigator.clipboard?.writeText(myCode || ''); setCopied(true); setTimeout(() => setCopied(false), 1500) }} aria-label="Кодты көшіру">{copied ? <Check size={18} /> : <Copy size={18} />}</button></div>
              <p>Осы кодты анаңа, әкеңе немесе мұғаліміңе бер. Олар өз аккаунтында «Хабарлар» бетіне енгізеді.</p>
            </div>
          ) : (
            <div className="ms-code">
              <small>Оқушымен байланысу</small>
              <form className="ms-join" onSubmit={(e) => { e.preventDefault(); if (!demo) join() }}><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="Мысалы: K7M2QX" aria-label="Оқушы коды" /><button disabled={code.length < 6 || busy || demo}><UserPlus size={18} /></button></form>
              <p>Код оқушының «Хабарлар» бетінде тұр.</p>
            </div>
          )}
          <div className="ms-people">
            <h4><Users size={16} />{student ? 'Сенімді ересектер' : 'Оқушылар'}</h4>
            {people.length === 0 && <p className="ms-empty">{student ? 'Әзірге ешкім қосылмаған. Кодыңды ата-анаңа бер.' : 'Әзірге оқушы жоқ. Кодты енгізіңіз.'}</p>}
            {people.map(x => (
              <button key={x.id} className={`ms-p ${sel === x.id ? 'on' : ''}`} onClick={() => { setSel(x.id); uiSound('tap') }}>
                <Avatar name={x.name} boy={x.gender === 'boy'} size={44} variant={x.role === 'teacher' ? 3 : x.role === 'parent' ? 0 : 1} />
                <span><b>{x.name}</b><small>{ROLE_KK[x.role]}</small></span>
                {unread(x.id) > 0 && <i className="ms-badge">{unread(x.id)}</i>}
              </button>
            ))}
          </div>
          <div className="ms-help"><Phone size={16} /><span><b>150</b> — балаларға сенім телефоны (тегін, тәулік бойы). Қауіп болса — <b>112</b>.</span></div>
        </aside>

        <section className="ms-chat">
          {!person ? <div className="ms-pick"><MessageCircleHeart size={46} /><p>Сол жақтан адамды таңда</p></div> : <>
            <header className="ms-ch"><button className="ms-backm" onClick={() => setSel(null)} aria-label="Артқа"><ChevronLeft size={20} /></button><Avatar name={person.name} boy={person.gender === 'boy'} size={42} variant={person.role === 'teacher' ? 3 : person.role === 'parent' ? 0 : 1} /><div><b>{person.name}</b><small>{ROLE_KK[person.role]}</small></div></header>
            <div className="ms-list">
              {list.length === 0 && <p className="ms-empty c">{student ? 'Алғашқы хабарламаңды жаз. Сені тыңдайды 💜' : 'Хабар әлі жоқ.'}</p>}
              {list.map(m => (
                <motion.div key={m.id} className={`ms-m ${m.mine ? 'me' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                  {(m.about && m.about !== 'other') || m.urgent ? <span className={`ms-tag ${m.urgent ? 'urg' : ''}`}>{m.urgent ? 'Шұғыл · ' : ''}{ABOUT[m.about] || ''}</span> : null}
                  <p>{m.text}</p><time>{fmt(m.at)}</time>
                </motion.div>
              ))}
              <div ref={end} />
            </div>
            <div className="ms-comp">
              {student && <div className="ms-about">{Object.entries(ABOUT).map(([k, v]) => <button key={k} type="button" className={about === k ? 'on' : ''} onClick={() => setAbout(k)}>{v}</button>)}<button type="button" className={`urg ${urgent ? 'on' : ''}`} onClick={() => setUrgent(u => !u)}><ShieldAlert size={15} />Шұғыл</button></div>}
              <AnimatePresence>{risk.level === 'high' && <motion.div className="ms-risk" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}><ShieldAlert size={18} />Бұл маңызды. Хабар «шұғыл» болып жіберіледі. Қазір қауіп болса — <b>112</b>, сөйлескің келсе — <b>150</b>.</motion.div>}</AnimatePresence>
              {about === 'friend' && student && <p className="ms-note">Досың туралы жазғанда — оған көмектесу үшін жазып отырғаныңды айтуға болады. Ересек құпияны сақтайды.</p>}
              <form onSubmit={(e) => { e.preventDefault(); send() }}>
                <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={student ? 'Не болды? Өз сөзіңмен жаз…' : 'Жауап жазыңыз…'} aria-label="Хабарлама" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
                <button disabled={!text.trim() || busy} aria-label="Жіберу"><Send size={20} /></button>
              </form>
              {err && <p className="ms-err">{err}</p>}
            </div>
          </>}
        </section>
      </div>
    </div>
  )
}

const CSS = `
.ms { font-family: var(--ff-text); }
.ms-top { margin-top: -6px; } .ms-h1 { display: flex; align-items: center; gap: 12px; margin: 0; font-family: var(--ff-display, 'Noto Sans', sans-serif); font-size: clamp(24px, 3vw, 34px); font-weight: 800; color: var(--ink); } .ms-h1 svg { width: 1em; height: 1em; color: #45A6E0; }
.ms-sub { margin: 6px 0 0; color: var(--muted); font-size: 15px; }
.ms-grid { display: grid; grid-template-columns: 330px minmax(0, 1fr); gap: 16px; margin-top: 4px; height: min(72dvh, 690px); }
.ms-side { display: flex; flex-direction: column; gap: 12px; min-height: 0; }
.ms-code { padding: 16px; border-radius: 22px; background: linear-gradient(135deg, rgba(255,255,255,.96), #E9F7FF); border: 1.5px solid var(--border); box-shadow: var(--shadow-1); }
.ms-code small { font-weight: 700; color: var(--muted); font-size: 12.5px; } .ms-code > div { display: flex; align-items: center; gap: 10px; margin-top: 4px; } .ms-code b { font-family: var(--ff-display, 'Noto Sans', sans-serif); font-size: 32px; letter-spacing: .14em; color: var(--primary-ink); }
.ms-code > div button { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: #fff; color: #45A6E0; } .ms-code p { margin: 6px 0 0; font-size: 12.5px; color: var(--muted); line-height: 1.35; }
.ms-join { display: flex; gap: 8px; margin-top: 6px; } .ms-join input { flex: 1; min-width: 0; height: 46px; padding: 0 14px; border-radius: 14px; border: 1.5px solid var(--line); font-size: 18px; letter-spacing: .12em; font-weight: 700; text-transform: uppercase; outline: none; } .ms-join button { width: 46px; border-radius: 14px; color: #fff; background: linear-gradient(180deg, #56BEFF, #2F9DE0); display: grid; place-items: center; } .ms-join button:disabled { opacity: .5; }
.ms-people { flex: 1; min-height: 0; overflow-y: auto; padding: 12px; border-radius: 22px; background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); }
.ms-people h4 { display: flex; align-items: center; gap: 6px; margin: 2px 4px 8px; font-size: 13px; color: var(--muted); }
.ms-p { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px; border-radius: 16px; text-align: left; } .ms-p:hover { background: rgba(255,255,255,.8); } .ms-p.on { background: #E6F5FF; } .ms-p b { display: block; font-size: 15px; color: var(--ink); } .ms-p small { color: var(--muted); font-size: 12.5px; }
.ms-badge { margin-left: auto; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; display: grid; place-items: center; font-style: normal; font-size: 12px; font-weight: 800; color: #fff; background: #FF5FA8; }
.ms-empty { margin: 6px; font-size: 13.5px; color: var(--muted); } .ms-empty.c { text-align: center; margin-top: 30px; }
.ms-help { display: flex; gap: 8px; align-items: flex-start; padding: 12px 14px; border-radius: 18px; background: #FFF4DA; color: #6B4A00; font-size: 13px; line-height: 1.35; } .ms-help svg { flex: none; margin-top: 2px; }
.ms-chat { display: flex; flex-direction: column; min-height: 0; border-radius: 26px; background: rgba(255,255,255,.66); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 20px 50px -34px rgba(50, 141, 190,.6); overflow: hidden; }
.ms-pick { flex: 1; display: grid; place-content: center; justify-items: center; gap: 8px; color: #68BDF2; } .ms-pick p { margin: 0; color: var(--muted); }
.ms-ch { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1.5px solid rgba(212, 233, 245,.8); background: rgba(255,255,255,.6); } .ms-ch b { display: block; font-size: 16px; color: var(--ink); } .ms-ch small { color: var(--muted); font-size: 12.5px; } .ms-backm { display: none; }
.ms-list { flex: 1; min-height: 0; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.ms-m { max-width: 78%; align-self: flex-start; padding: 10px 14px; border-radius: 18px 18px 18px 6px; background: #fff; box-shadow: 0 6px 16px -12px rgba(40, 103, 140,.6); } .ms-m.me { align-self: flex-end; border-radius: 18px 18px 6px 18px; color: #fff; background: linear-gradient(180deg, #62C3FF, #35A4E8); }
.ms-m p { margin: 0; font-size: 15px; line-height: 1.4; white-space: pre-wrap; } .ms-m time { display: block; margin-top: 4px; font-size: 11px; opacity: .65; text-align: right; }
.ms-tag { display: inline-block; margin-bottom: 4px; padding: 1px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; background: rgba(104, 189, 242,.15); color: #3FA8E3; } .ms-m.me .ms-tag { background: rgba(255,255,255,.22); color: #fff; } .ms-tag.urg { background: #FF5F8F !important; color: #fff !important; }
.ms-comp { padding: 10px 12px 12px; border-top: 1.5px solid rgba(212, 233, 245,.8); background: rgba(255,255,255,.7); }
.ms-about { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; } .ms-about button { height: 32px; padding: 0 12px; border-radius: 999px; font-size: 12.5px; font-weight: 700; background: #EDF8FF; color: #2F95CF; } .ms-about button.on { background: #3EADF0; color: #fff; } .ms-about .urg { display: inline-flex; align-items: center; gap: 4px; background: #FFE9EE; color: #C0284F; } .ms-about .urg.on { background: #FF5F8F; color: #fff; }
.ms-risk { display: flex; gap: 8px; align-items: flex-start; margin-bottom: 8px; padding: 10px 12px; border-radius: 14px; background: #FFE9EE; color: #9B1C3D; font-size: 13px; line-height: 1.35; overflow: hidden; } .ms-risk svg { flex: none; }
.ms-note { margin: 0 0 8px; font-size: 12px; color: var(--muted); }
.ms-comp form { display: flex; gap: 8px; align-items: flex-end; } .ms-comp textarea { flex: 1; min-width: 0; min-height: 48px; max-height: 140px; padding: 12px 14px; border-radius: 16px; border: 1.5px solid var(--line); font-size: 15px; resize: vertical; outline: none; background: #fff; } .ms-comp textarea:focus { border-color: #7BCCFF; }
.ms-comp form button { flex: none; width: 50px; height: 50px; border-radius: 16px; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #56BEFF, #2F9DE0); } .ms-comp form button:disabled { opacity: .5; }
.ms-err { margin: 6px 0 0; color: #C0284F; font-size: 13px; font-weight: 600; }
.ms-lock { margin-top: 18px; padding: 30px; border-radius: 26px; background: rgba(255,255,255,.7); display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; color: #45A6E0; } .ms-lock b { font-size: 19px; color: var(--ink); } .ms-lock p { margin: 0; max-width: 520px; color: var(--muted); }
.ms-btn { display: inline-flex; align-items: center; gap: 8px; height: 46px; padding: 0 18px; border-radius: 14px; color: #fff; font-weight: 700; background: linear-gradient(180deg, #56BEFF, #2F9DE0); }
@media (max-width: 1023px) {
  .ms-grid { grid-template-columns: minmax(0, 1fr); height: auto; } .ms-side { order: 0; } .ms-people { max-height: 260px; }
  .ms-chat { height: 70dvh; } .ms-backm { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; }
}
`
