// 2-блок: Кіру / Тіркелу / Құпиясөзді қалпына келтіру (макет 00-entry-02-sign-in)
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Mail, Lock, Eye, EyeOff, User, KeyRound, Copy, Download, Check, ArrowLeft, Loader2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { LogoMark } from '../components/ui'
import { register, signIn, resetPassword, emailError, passwordError, passwordScore, accountExists, normEmail } from '../lib/auth'
import { clearDemoContext } from '../lib/demo'
import { speak, onSpeaking } from '../lib/voice'
import { fireworks, uiSound, haptic, chime } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Sparkle, Float } from '../three/library/Props'

const TITLES = { signin: 'Қош келдің!', register: 'Тіркелу', forgot: 'Құпиясөзді қалпына келтіру', code: 'Қалпына келтіру коды' }

// Оң жақтағы 3D: үлкен робот + қалқыған тыныш кристалл + жарқылдар
function AuthScene({ pose, face, talking, jumpKey, onPoke }) {
  return (
    <>
      <Robot pose={pose} face={face} talking={talking} jumpKey={jumpKey} onPoke={onPoke} position={[0.15, 0, 0]} />
      <Float position={[-0.82, 2.35, 0.25]} amp={0.1} speed={1.1} rot={0.3}>
        <EmotionGem emotion="calm" tint={['#9ED8FF', '#E8F7FF']} scale={0.5} />
      </Float>
      <Sparkle position={[-1.06, 2.66, 0]} scale={0.16} />
      <Sparkle position={[-1.2, 2.54, 0]} scale={0.05} phase={1.2} />
      <Sparkle position={[-0.92, 1.96, 0]} scale={0.05} phase={2.4} />
      <Sparkle position={[1.42, 1.56, -0.2]} scale={0.05} phase={0.6} />
    </>
  )
}

function Field({ label, icon: Icon, type = 'text', value, onChange, error, autoComplete, onFocus, onBlur, right, inputRef, hint, name }) {
  const id = 'f-' + name
  return (
    <div className="au-field">
      <label htmlFor={id} className="au-label">{label}</label>
      <div className={`au-input ${error ? 'is-err' : ''}`}>
        <Icon className="au-ic" strokeWidth={1.9} />
        <input ref={inputRef} id={id} name={name} type={type} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete}
          onFocus={onFocus} onBlur={onBlur} aria-invalid={!!error} aria-describedby={error ? id + '-e' : undefined} spellCheck={false} />
        {right}
      </div>
      <AnimatePresence initial={false}>
        {error ? <motion.div key="e" id={id + '-e'} role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="au-err">{error}</motion.div>
          : hint ? <motion.div key="h" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="au-hint">{hint}</motion.div> : null}
      </AnimatePresence>
    </div>
  )
}

export default function Auth({ initialMode = 'signin', onHome, onRegistered, onDemo }) {
  const { set } = useApp()
  const [mode, setMode] = useState(initialMode)
  const [f, setF] = useState({ name: '', email: '', pass: '', pass2: '', code: '' })
  const [err, setErr] = useState({})
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState(null)        // { code, next } — жаңа қалпына келтіру коды
  const [copied, setCopied] = useState(false)
  const [over, setOver] = useState(null)   // уақытша реакция { pose, face }
  const [focus, setFocus] = useState(null)
  const [talking, setTalking] = useState(false)
  const [jump, setJump] = useState(0)
  const flash = useRef()
  const up = (k) => (v) => { setF(x => ({ ...x, [k]: v })); if (err[k] || err.form) setErr(e => ({ ...e, [k]: '', form: '' })) }

  useEffect(() => onSpeaking(setTalking), [])
  useEffect(() => { window.scrollTo({ top: 0 }); setErr({}); setShow(false) }, [mode])

  // Роботтың реакциясы: құпиясөз жасырын → көзін жұмады, көрсетілсе → көз қысады; қате → басын шайқайды
  const react = (pose, face, ms) => { clearTimeout(flash.current); setOver({ pose, face }); if (ms) flash.current = setTimeout(() => setOver(null), ms) }
  useEffect(() => () => clearTimeout(flash.current), [])
  const base = focus === 'pass' || focus === 'pass2' ? { pose: 'peek', face: show ? 'wink' : 'calm' }
    : focus ? { pose: 'stand', face: 'happy' } : { pose: 'wave', face: mode === 'signin' ? 'pill' : 'happy' }
  const { pose, face } = over || base

  const fail = (e) => { setErr(e); uiSound('error'); haptic([20, 40, 20]); react('no', 'sad', 1300) }
  const go = (m) => { uiSound('tap'); setMode(m) }

  const submit = async (ev) => {
    ev?.preventDefault()
    if (busy) return
    // Email емес, логин жазылса (мысалы, sezim-admin) — админ панеліне кіру
    if (mode === 'signin' && f.email.trim() && !f.email.includes('@')) {
      if (!f.pass) return fail({ pass: 'Құпиясөзді жаз' })
      setBusy(true)
      try { const { adminLogin } = await import('./Admin'); await adminLogin(f.email.trim(), f.pass); clearDemoContext(); chime('win'); location.hash = '/admin' }
      catch (x) { fail({ email: x.status ? x.message : 'Серверге қосылу мүмкін болмады' }) }
      setBusy(false); return
    }
    const e = {}
    if (mode === 'register' && f.name.trim().length < 2) e.name = 'Атыңды жаз (кемінде 2 әріп)'
    const em = emailError(f.email); if (em) e.email = em
    if (mode === 'signin') { if (!f.pass) e.pass = 'Құпиясөзді жаз' }
    else if (mode === 'register' || mode === 'forgot') {
      const pe = passwordError(f.pass); if (pe) e.pass = pe
      if (f.pass2 !== f.pass) e.pass2 = 'Құпиясөздер сәйкес емес'
      if (mode === 'forgot' && f.code.replace(/[^A-Za-z0-9]/g, '').length < 12) e.code = 'Тіркелгенде берілген 12 таңбалы кодты жаз'
      if (mode === 'register' && !em && accountExists(f.email)) e.email = 'Бұл поштамен аккаунт бар — «Кіру» бетіне өт'
    }
    if (Object.keys(e).length) return fail(e)
    setBusy(true); react('think', 'happy')
    try {
      if (mode === 'signin') {
        const acc = await signIn(f.email, f.pass)
        clearDemoContext()
        react('cheer', 'joy'); chime('win'); fireworks()
        setTimeout(() => {
          if (acc.snapshot) {
            const st = acc.snapshot
            const nextInf = st.profile?.grade ? { ...(st.inf || {}), grade: st.profile.grade } : st.inf
            set({ ...st, ...(nextInf ? { inf: nextInf } : {}), profile: { ...st.profile, onboarded: true, account: acc.email, demo: false, demoNamespace: null } })
            const r = st.profile?.role
            location.hash = '/' + (r === 'admin' ? 'admin' : r === 'parent' ? 'parent' : r === 'teacher' ? 'teacher' : 'home')
          } else onRegistered?.({ name: acc.name, account: acc.email })
        }, 700)
      } else if (mode === 'register') {
        const acc = await register({ name: f.name, email: f.email, password: f.pass })
        clearDemoContext()
        react('cheer', 'joy'); chime('win')
        speak(`Тіркелдің, ${acc.name}! Енді қалпына келтіру кодын сақтап қой.`)
        setCode({ code: acc.code, next: () => onRegistered?.({ name: acc.name, account: acc.email }) })
        setMode('code')
      } else if (mode === 'forgot') {
        const r = await resetPassword(f.email, f.code, f.pass)
        react('cheer', 'joy'); chime('win')
        setCode({ code: r.code, next: () => { setF(x => ({ ...x, pass: '', pass2: '', code: '' })); setMode('signin') } })
        setMode('code')
      }
    } catch (x) {
      const msg = x.message || 'Қате шықты'
      fail(/табылмады|поштамен/.test(msg) ? { email: msg } : /код/.test(msg) ? { code: msg } : /Құпиясөз/.test(msg) ? { pass: msg } : { form: msg })
    } finally { setBusy(false); setTimeout(() => setOver(o => (o?.pose === 'think' ? null : o)), 0) }
  }

  const copy = async () => { try { await navigator.clipboard.writeText(code.code); setCopied(true); uiSound('pop'); setTimeout(() => setCopied(false), 1800) } catch { /* көшіру рұқсаты жоқ */ } }
  const save = () => {
    const blob = new Blob([`Ayala AI — қалпына келтіру коды\nПошта: ${normEmail(f.email)}\nКод: ${code.code}\n\nБұл кодты ешкімге берме. Құпиясөзді ұмытсаң, осы код арқылы жаңасын қоясың.\n`], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Ayala-AI-recovery-code.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const score = passwordScore(f.pass)
  const strength = ['Өте әлсіз', 'Әлсіз', 'Орташа', 'Жақсы', 'Мықты'][score]
  const eye = (
    <button type="button" className="au-eye" onClick={() => { setShow(v => !v); uiSound('tap') }} aria-label={show ? 'Құпиясөзді жасыру' : 'Құпиясөзді көрсету'} aria-pressed={show}>
      {show ? <EyeOff strokeWidth={1.9} /> : <Eye strokeWidth={1.9} />}
    </button>
  )
  const fp = (k) => ({ onFocus: () => setFocus(k), onBlur: () => setFocus(null) })

  return (
    <div className="au relative min-h-[100svh] overflow-x-clip">
      <style>{CSS}</style>
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden" style={{ background: 'linear-gradient(110deg, #EEF9FF 0%, #E9EEFF 30%, #D9ECFF 62%, #CFE6FF 100%)' }}>
        <div className="au-halo" />
        <div className="absolute rounded-full" style={{ left: '-10%', bottom: '-20%', width: '50%', height: '60%', background: 'radial-gradient(closest-side, rgba(238, 248, 255,.95), rgba(238, 248, 255,0))' }} />
        <div className="au-floor" />
      </div>

      <motion.header initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5 }} className="au-head">
        <button onClick={onHome} className="au-brand" aria-label="Ayala AI басты беті"><span className="au-logo"><LogoMark size={64} /></span><span className="au-name">Ayala AI</span></button>
        <button onClick={() => { uiSound('tap'); onHome?.() }} className="au-home">Басты бет</button>
      </motion.header>

      <main className="au-main">
        <motion.section layout className={`au-card ${mode === 'signin' ? '' : 'is-compact'}`} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28 }}>
              {mode !== 'signin' && mode !== 'code' && <button className="au-back" onClick={() => go('signin')}><ArrowLeft size={18} /> Кіру</button>}
              <h1 className={`au-title ${mode === 'forgot' || mode === 'code' ? 'is-small' : ''}`}>{TITLES[mode]}</h1>

              {mode === 'code' ? (
                <div>
                  <p className="au-p">Бұл кодты сақтап қой. Құпиясөзді ұмытсаң, осы код арқылы жаңасын қоясың. Код тек бір рет көрсетіледі.</p>
                  <div className="au-code" aria-label="Қалпына келтіру коды">{code?.code}</div>
                  <div className="au-row">
                    <button type="button" className="au-ghost" onClick={copy}>{copied ? <><Check size={20} /> Көшірілді</> : <><Copy size={20} /> Көшіру</>}</button>
                    <button type="button" className="au-ghost" onClick={save}><Download size={20} /> Файлға сақтау</button>
                  </div>
                  <button type="button" className="au-primary" onClick={() => { uiSound('pop'); code?.next?.() }}>Жалғастыру</button>
                </div>
              ) : (
                <form onSubmit={submit} noValidate>
                  {mode === 'register' && <Field name="name" label="Атың" icon={User} value={f.name} onChange={up('name')} error={err.name} autoComplete="name" {...fp('name')} />}
                  <Field name="email" label="Электрондық пошта" icon={Mail} type="email" value={f.email} onChange={up('email')} error={err.email} autoComplete="email" {...fp('email')} />
                  {mode === 'forgot' && <Field name="code" label="Қалпына келтіру коды" icon={KeyRound} value={f.code} onChange={(v) => up('code')(v.toUpperCase())} error={err.code} autoComplete="one-time-code" {...fp('code')} />}
                  <Field name="pass" label={mode === 'forgot' ? 'Жаңа құпиясөз' : 'Құпиясөз'} icon={Lock} type={show ? 'text' : 'password'} value={f.pass} onChange={up('pass')} error={err.pass}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} right={eye} {...fp('pass')}
                    hint={mode !== 'signin' && f.pass ? <span className="au-meter"><span className="au-bars">{[0, 1, 2, 3].map(i => <i key={i} className={i < score ? `on s${score}` : ''} />)}</span>{strength}</span> : null} />
                  {mode !== 'signin' && <Field name="pass2" label="Құпиясөзді қайтала" icon={Lock} type={show ? 'text' : 'password'} value={f.pass2} onChange={up('pass2')} error={err.pass2} autoComplete="new-password" {...fp('pass2')} />}
                  {mode === 'signin' && <button type="button" className="au-link au-forgot" onClick={() => go('forgot')}>Құпиясөзді ұмыттың ба?</button>}
                  {err.form && <div role="alert" className="au-err au-form-err">{err.form}</div>}

                  <motion.button whileTap={{ scale: 0.98 }} type="submit" className="au-primary" disabled={busy} aria-busy={busy}>
                    {busy ? <Loader2 className="animate-spin" /> : mode === 'signin' ? 'Кіру' : mode === 'register' ? 'Тіркелу' : 'Жаңа құпиясөз қою'}
                  </motion.button>
                  {mode !== 'forgot' && <motion.button whileTap={{ scale: 0.98 }} type="button" className="au-ghost au-demo" onClick={() => { uiSound('open'); onDemo?.() }}>Демо режим (4 рөл · тіркелусіз)</motion.button>}
                  <div className="au-div" />
                  <div className="au-switch">
                    {mode === 'signin' ? <span className="flex flex-wrap justify-center gap-x-6 gap-y-2"><button type="button" className="au-link" onClick={() => go('register')}>Тіркелу</button><a className="au-link" href="#/admin" onClick={() => uiSound('tap')}>Админ кіруі</a></span>
                      : <span>Аккаунтың бар ма? <button type="button" className="au-link" onClick={() => go('signin')}>Кіру</button></span>}
                  </div>
                </form>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.section>

        <Slot className="au-stage" camera={{ position: [0, 1.55, 8.4], fov: 30 }} target={[0, 1.3, 0]} label="Orbit роботы сәлем береді">
          <AuthScene pose={pose} face={face} talking={talking} jumpKey={jump} onPoke={() => { setJump(j => j + 1); speak('Сәлем! Мен Orbit-пын. Кіруге көмектесейін бе?') }} />
        </Slot>
      </main>

    </div>
  )
}

const CSS = `
.au { --u: min(1px, calc(100vw / 1586)); font-family: var(--ff-text); }
.au-halo { position: absolute; left: calc(760 * var(--u)); top: calc(150 * var(--u)); width: calc(1000 * var(--u)); height: calc(1000 * var(--u)); border-radius: 50%; background: radial-gradient(closest-side, rgba(214,236,255,.0) 55%, rgba(200,228,255,.55) 80%, rgba(255,255,255,.0) 100%), radial-gradient(closest-side, rgba(190,224,255,.55), rgba(190,224,255,0)); border: 2px solid rgba(255,255,255,.75); box-shadow: inset 0 0 calc(80 * var(--u)) rgba(255,255,255,.55); }
.au-floor { position: absolute; left: calc(820 * var(--u)); top: calc(700 * var(--u)); width: calc(800 * var(--u)); height: calc(220 * var(--u)); border-radius: 50%; background: radial-gradient(closest-side, rgba(255,255,255,.85), rgba(225, 243, 255,.4) 55%, rgba(225, 243, 255,0)); }
.au-head { position: relative; z-index: 40; display: flex; align-items: center; justify-content: space-between; max-width: 1586px; margin: 0 auto; padding: calc(14 * var(--u)) calc(68 * var(--u)) 0 calc(77 * var(--u)); }
.au-brand { display: flex; align-items: center; gap: calc(22 * var(--u)); }
.au-logo { width: calc(66 * var(--u)); height: calc(66 * var(--u)); display: block; } .au-logo svg, .au-logo img { width: 100% !important; height: 100% !important; }
.au-name { font-family: var(--ff-display); font-weight: 800; font-size: calc(36 * var(--u)); letter-spacing: -0.02em; color: #12242E; }
.au-home { font-size: calc(24 * var(--u)); font-weight: 500; color: #1B2F3A; } .au-home:hover { color: #3FA8E3; }
.au-main { position: relative; max-width: 1586px; margin: 0 auto; min-height: calc(916 * var(--u)); }
.au-card { position: relative; z-index: 31; margin-left: calc(66 * var(--u)); margin-top: calc(48 * var(--u)); width: calc(681 * var(--u)); min-height: calc(796 * var(--u)); padding: calc(52 * var(--u)) calc(62 * var(--u)) calc(36 * var(--u)) calc(66 * var(--u)); border-radius: calc(40 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.66), rgba(255,255,255,.42)); border: 2px solid rgba(255,255,255,.9); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-30 * var(--u)) rgba(70, 147, 190,.35), inset 0 1px 0 #fff; backdrop-filter: blur(22px); -webkit-backdrop-filter: blur(22px); }
.au-title { font-family: var(--ff-display); font-weight: 800; font-size: calc(74 * var(--u)); letter-spacing: -0.035em; line-height: 1.1; color: #12242E; margin: 0 0 calc(30 * var(--u)) calc(2 * var(--u)); }
.au-title.is-small { font-size: calc(46 * var(--u)); }
.au-back { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #3FA8E3; font-size: calc(18 * var(--u)); margin-bottom: calc(10 * var(--u)); }
.au-p { color: #475B66; font-size: calc(19 * var(--u)); line-height: 1.5; margin-bottom: calc(20 * var(--u)); }
.au-field { margin-bottom: calc(18 * var(--u)); }
.au-label { display: block; font-size: calc(23 * var(--u)); font-weight: 500; color: #1B2F3A; margin: 0 0 calc(14 * var(--u)) calc(2 * var(--u)); }
.au-input { position: relative; display: flex; align-items: center; height: calc(69 * var(--u)); width: calc(550 * var(--u)); border-radius: calc(20 * var(--u)); background: rgba(255,255,255,.72); border: 1.5px solid #D3E8F5; transition: border-color .2s, box-shadow .2s, background .2s; margin-left: calc(1 * var(--u)); }
.au-input:focus-within { border-color: #6CC9FF; background: #fff; box-shadow: 0 0 0 calc(4 * var(--u)) rgba(108, 201, 255,.16); }
.au-input.is-err { border-color: #F2617A; box-shadow: 0 0 0 calc(4 * var(--u)) rgba(242,97,122,.12); }
.au-ic { width: calc(34 * var(--u)); height: calc(34 * var(--u)); color: #5CBAF0; margin-left: calc(28 * var(--u)); flex-shrink: 0; }
.au-input input { flex: 1; height: 100%; border: 0; outline: 0; background: transparent; font: inherit; font-size: calc(21 * var(--u)); color: #1B2F3A; padding: 0 calc(16 * var(--u)) 0 calc(18 * var(--u)); min-width: 0; }
.au-eye { width: calc(64 * var(--u)); height: 100%; display: grid; place-items: center; color: #5B91B0; } .au-eye svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); } .au-eye:hover { color: #3FA8E3; }
.au-err { color: #E0435E; font-size: calc(16 * var(--u)); font-weight: 600; margin: calc(8 * var(--u)) 0 0 calc(4 * var(--u)); }
.au-form-err { margin-bottom: calc(8 * var(--u)); }
.au-hint { margin: calc(8 * var(--u)) 0 0 calc(4 * var(--u)); font-size: calc(15 * var(--u)); color: #687D88; font-weight: 600; }
.au-meter { display: inline-flex; align-items: center; gap: 10px; } .au-bars { display: inline-flex; gap: 4px; }
.au-bars i { display: block; width: calc(34 * var(--u)); height: 6px; border-radius: 4px; background: #E0EEF7; }
.au-bars i.on.s1 { background: #F2617A; } .au-bars i.on.s2 { background: #F5A524; } .au-bars i.on.s3 { background: #3CC9B4; } .au-bars i.on.s4 { background: #22B573; }
.au-link { color: #3FA6E6; font-weight: 700; } .au-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.au-forgot { font-size: calc(22 * var(--u)); margin: calc(2 * var(--u)) 0 calc(34 * var(--u)) calc(3 * var(--u)); display: block; }
.au-primary { display: flex; align-items: center; justify-content: center; gap: 10px; width: calc(559 * var(--u)); height: calc(68 * var(--u)); margin-left: calc(-6 * var(--u)); border-radius: calc(22 * var(--u)); color: #fff; font-weight: 700; font-size: calc(30 * var(--u)); background: linear-gradient(180deg, #5CC3FF 0%, #37A6E6 100%); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) rgba(63, 168, 227,.75), inset 0 1px 0 rgba(255,255,255,.35); transition: transform .15s, box-shadow .2s, filter .2s; }
.au-primary:hover { filter: brightness(1.06); transform: translateY(-2px); } .au-primary:disabled { opacity: .8; cursor: progress; }
.au-primary svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.au-ghost { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: calc(64 * var(--u)); border-radius: calc(22 * var(--u)); color: #3FA8E3; font-weight: 700; font-size: calc(26 * var(--u)); background: rgba(255,255,255,.5); border: 2px solid #84CBF5; transition: background .2s, transform .15s; padding: 0 calc(24 * var(--u)); }
.au-ghost:hover { background: #fff; transform: translateY(-2px); }
.au-demo { width: calc(563 * var(--u)); margin: calc(22 * var(--u)) 0 0 calc(-8 * var(--u)); }
.au-div { height: 1.5px; background: #DCEAF3; width: calc(558 * var(--u)); margin: calc(47 * var(--u)) 0 calc(24 * var(--u)) calc(-6 * var(--u)); }
.au-switch { width: calc(550 * var(--u)); text-align: center; font-size: calc(24 * var(--u)); color: #475B66; }
.au-code { font-family: ui-monospace, Consolas, monospace; font-weight: 800; letter-spacing: .12em; font-size: calc(40 * var(--u)); text-align: center; color: #2282B8; background: linear-gradient(180deg, #EEF8FF, #E1F4FF); border: 2px dashed #92D7FF; border-radius: calc(22 * var(--u)); padding: calc(26 * var(--u)) 0; width: calc(550 * var(--u)); margin-bottom: calc(18 * var(--u)); user-select: all; }
.au-row { display: flex; gap: calc(14 * var(--u)); width: calc(550 * var(--u)); margin-bottom: calc(26 * var(--u)); } .au-row > * { flex: 1; font-size: calc(21 * var(--u)); white-space: nowrap; padding: 0 calc(12 * var(--u)); }
.au-stage { position: absolute; left: calc(760 * var(--u)); right: 0; top: calc(-60 * var(--u)); height: calc(940 * var(--u)); }

.au-card.is-compact .au-title { font-size: calc(58 * var(--u)); margin-bottom: calc(18 * var(--u)); }
.au-card.is-compact .au-title.is-small { font-size: calc(42 * var(--u)); }
.au-card.is-compact .au-field { margin-bottom: calc(10 * var(--u)); }
.au-card.is-compact .au-label { margin-bottom: calc(8 * var(--u)); font-size: calc(21 * var(--u)); }
.au-card.is-compact .au-input { height: calc(62 * var(--u)); }
.au-card.is-compact .au-primary { margin-top: calc(18 * var(--u)); }
.au-card.is-compact .au-div { margin: calc(26 * var(--u)) 0 calc(18 * var(--u)) calc(-6 * var(--u)); }
.au-card.is-compact { padding-top: calc(36 * var(--u)); }

@media (max-width: 1023px) {
  .au { --u: 1px; }
  .au-head { padding: 14px 16px 0; } .au-logo { width: 42px; height: 42px; } .au-name { font-size: 21px; } .au-brand { gap: 10px; } .au-home { font-size: 16px; font-weight: 600; }
  .au-halo { left: 10%; top: 40px; width: 90vw; height: 90vw; } .au-floor { display: none; }
  .au-main { display: flex; flex-direction: column; min-height: 0; padding-bottom: 28px; }
  .au-stage { position: relative; left: 0; top: 0; order: 1; width: 100%; height: 250px; margin-bottom: -40px; }
  .au-card { order: 2; margin: 0 16px; width: auto; min-height: 0; padding: 26px 20px 22px; border-radius: 30px; }
  .au-title { font-size: 38px; margin-bottom: 18px; } .au-title.is-small { font-size: 28px; }
  .au-label { font-size: 15px; margin-bottom: 8px; } .au-field { margin-bottom: 14px; }
  .au-input, .au-primary, .au-demo, .au-div, .au-switch, .au-code, .au-row { width: 100%; margin-left: 0; }
  .au-input { height: 54px; border-radius: 16px; } .au-ic { width: 22px; height: 22px; margin-left: 16px; } .au-input input { font-size: 16px; padding-left: 12px; }
  .au-eye { width: 48px; } .au-eye svg { width: 22px; height: 22px; }
  .au-forgot { font-size: 15px; margin: 2px 0 20px; }
  .au-primary { height: 54px; border-radius: 18px; font-size: 19px; } .au-primary svg { width: 22px; height: 22px; }
  .au-ghost { height: 52px; border-radius: 18px; font-size: 17px; } .au-demo { margin-top: 12px; }
  .au-div { margin: 22px 0 14px; } .au-switch { font-size: 16px; }
  .au-err { font-size: 13px; } .au-hint { font-size: 12.5px; } .au-bars i { width: 26px; }
  .au-p { font-size: 15px; } .au-code { font-size: 24px; padding: 18px 0; } .au-back { font-size: 15px; }
}
`
