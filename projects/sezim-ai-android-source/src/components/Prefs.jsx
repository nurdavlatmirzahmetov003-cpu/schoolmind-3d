// Дизайн мен арнайы мүмкіндіктер панелі, субтитр, басып тыңдау және сайтқа пікір қалдыру терезесі.
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Square } from 'lucide-react'
import { Sun, Moon, MonitorSmartphone, Check, Captions, Type, Contrast, Zap, Hand, Volume2, Star, Bug, MessageSquareHeart, Send, RotateCcw, Mail } from 'lucide-react'
import { useApp } from '../lib/store'
import { Modal } from './ui'
import { PALETTES, THEMES, FONTS, PRESETS, A11Y_OFF } from '../lib/prefs'
import { speak, stopSpeaking, onSpeaking } from '../lib/voice'
import { api } from '../lib/api'
import { uiSound, chime } from '../lib/fx'

const THEME_IC = { light: Sun, dark: Moon, auto: MonitorSmartphone }
const SIZES = [['sm', 'A', 'Кіші'], ['md', 'A', 'Орташа'], ['lg', 'A', 'Үлкен']]

function Toggle({ on, onClick, icon: Icon, title, hint }) {
  return (
    <button type="button" onClick={onClick} role="switch" aria-checked={on} className={`pf-tg ${on ? 'on' : ''}`}>
      <span className="pf-ti"><Icon size={20} /></span>
      <span className="pf-tt"><b>{title}</b>{hint && <small>{hint}</small>}</span>
      <i className="pf-sw" />
    </button>
  )
}

export function PrefsPanel({ open, onClose }) {
  const { s, set } = useApp()
  const st = s.settings
  const up = (patch) => { uiSound('tap'); set(x => ({ ...x, settings: { ...x.settings, ...patch } })) }
  const active = PRESETS.filter(p => Object.entries(p.set).every(([k, v]) => st[k] === v))
  return (
    <Modal open={open} onClose={onClose} title="Дизайн және арнайы мүмкіндіктер" wide>
      <style>{CSS}</style>
      <div className="pf">
        <section>
          <h4>Тақырып</h4>
          <div className="pf-row3">{THEMES.map(t => { const I = THEME_IC[t.id]; return <button key={t.id} type="button" className={`pf-chip ${(st.theme || 'light') === t.id ? 'on' : ''}`} onClick={() => up({ theme: t.id })}><I size={18} />{t.kk}</button> })}</div>
        </section>
        <section>
          <h4>Түс палитрасы</h4>
          <div className="pf-pals">
            {PALETTES.map(p => (
              <button key={p.id} type="button" className={`pf-pal ${(st.palette || 'lavender') === p.id ? 'on' : ''}`} onClick={() => up({ palette: p.id })} aria-pressed={(st.palette || 'lavender') === p.id}>
                <i style={{ background: `linear-gradient(135deg, ${p.sw.join(', ')})` }}>{(st.palette || 'lavender') === p.id && <Check size={18} strokeWidth={3} />}</i>
                <span>{p.kk}</span>
              </button>
            ))}
          </div>
        </section>
        <section>
          <h4>Арнайы режимдер <small>— бір басумен</small></h4>
          <div className="pf-pres">
            {PRESETS.map(p => { const on = active.includes(p); return (
              <button key={p.id} type="button" className={`pf-pre ${on ? 'on' : ''}`} onClick={() => up(on ? Object.fromEntries(Object.keys(p.set).map(k => [k, A11Y_OFF[k] ?? (k === 'sound' ? true : false)])) : p.set)}>
                <span>{p.emoji}</span>{p.kk}{on && <Check size={16} strokeWidth={3} />}
              </button>) })}
          </div>
        </section>
        <section>
          <h4>Шрифт</h4>
          <div className="pf-fonts">{FONTS.map(f => <button key={f.id} type="button" className={`pf-font ${(st.font || 'default') === f.id ? 'on' : ''}`} data-f={f.id} onClick={() => up({ font: f.id })}><b>Аа Әә</b><span>{f.kk}</span><small>{f.hint}</small></button>)}</div>
          <div className="pf-row3 pf-size">{SIZES.map(([k, a, t]) => <button key={k} type="button" className={`pf-chip ${(st.textSize || 'md') === k ? 'on' : ''}`} onClick={() => up({ textSize: k })}><b data-s={k}>{a}</b>{t}</button>)}</div>
        </section>
        <section className="pf-tgs">
          <Toggle on={!!st.contrast} onClick={() => up({ contrast: !st.contrast })} icon={Contrast} title="Жоғары контраст" hint="Түстер мен жиектер айқынырақ" />
          <Toggle on={!!st.captions} onClick={() => up({ captions: !st.captions })} icon={Captions} title="Субтитр" hint="Барлық дыбыстық жауап мәтінмен шығады" />
          <Toggle on={!!st.readAloud} onClick={() => up({ readAloud: !st.readAloud })} icon={Volume2} title="Басып тыңдау" hint="Кез келген мәтінді бассаң — дауыстап оқиды" />
          <Toggle on={!!st.bigTargets} onClick={() => up({ bigTargets: !st.bigTargets })} icon={Hand} title="Үлкен батырмалар" hint="Басуға оңай" />
          <Toggle on={st.motion === 'reduce'} onClick={() => up({ motion: st.motion === 'reduce' ? 'full' : 'reduce' })} icon={Zap} title="Анимациясыз" hint="Қозғалыс пен әсерлер өшеді" />
          <Toggle on={!!st.lite} onClick={() => up({ lite: !st.lite, motion: !st.lite ? 'reduce' : st.motion })} icon={MonitorSmartphone} title="Жеңіл режим (әлсіз телефон)" hint="3D өшеді, бет 2D түрде жылдам ашылады" />
        </section>
        <button type="button" className="pf-reset" onClick={() => up({ ...A11Y_OFF, theme: 'light', palette: 'lavender', sound: true })}><RotateCcw size={16} />Бастапқы күйге қайтару</button>
      </div>
    </Modal>
  )
}

// Субтитр: speak() шақырылған сайын мәтін экранның төменгі жағында көрінеді
// Субтитр: Ayala сөйлеп тұрғанда әрқашан көрінеді (тоқтату батырмасымен); тыныш кезде — тек баптауда қосылса
export function CaptionBar() {
  const { s } = useApp()
  const [cap, setCap] = useState(null)
  const [talk, setTalk] = useState(false)
  useEffect(() => onSpeaking(setTalk), [])
  useEffect(() => {
    let t
    const f = (e) => { setCap(e.detail.text); clearTimeout(t); t = setTimeout(() => setCap(null), Math.min(14000, 2500 + e.detail.text.length * 70)) }
    addEventListener('sezim:caption', f)
    return () => { removeEventListener('sezim:caption', f); clearTimeout(t) }
  }, [])
  const show = cap && (talk || s.settings.captions)
  return <AnimatePresence>{show && <motion.div className="pf-cap" role="status" aria-live="polite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><style>{CSS}</style><Captions size={18} /><span>{cap}</span>{talk && <button className="pf-cap-stop" onClick={() => { stopSpeaking(); setCap(null) }} aria-label="Дауысты тоқтату"><Square size={14} fill="currentColor" /></button>}</motion.div>}</AnimatePresence>
}

// Басып тыңдау: интерактивті емес мәтінді басқанда дауыстап оқиды
export function ReadAloud() {
  const { s } = useApp()
  useEffect(() => {
    if (!s.settings.readAloud) return
    const f = (e) => {
      if (e.target.closest('button, a, input, textarea, select, [role=button], canvas')) return
      const el = e.target.closest('main p, main h1, main h2, main h3, main h4, main li, main b, main span, main small, main label, main div')
      const text = el?.innerText?.trim()
      if (text && text.length < 700) speak(text, { force: true })
    }
    addEventListener('click', f)
    return () => removeEventListener('click', f)
  }, [s.settings.readAloud])
  return null
}

// Сайтқа пікір: 5 жұлдыз + түсініктеме немесе «ақау бар»
export function FeedbackModal({ open, onClose }) {
  const { s } = useApp()
  const [rating, setRating] = useState(0)
  const [kind, setKind] = useState('review')
  const [text, setText] = useState('')
  const [contact, setContact] = useState('')
  const [st, setSt] = useState(null)
  useEffect(() => { if (open) { setSt(null) } }, [open])
  const send = async () => {
    if (kind === 'message' ? !text.trim() : (!rating && !text.trim())) return
    setSt('busy')
    try {
      await api('/api/feedback', { rating: kind === 'message' ? 0 : rating, kind, text, contact, page: location.hash.slice(0, 80), ua: navigator.userAgent, name: s.profile.name, role: s.profile.role })
      setSt('ok'); chime('ok'); setRating(0); setText('')
    } catch (e) { setSt(e.status ? e.message : 'Интернет жоқ сияқты. Кейін қайталап көр.') }
  }
  return (
    <Modal open={open} onClose={onClose} title="Сайтқа пікір қалдыру">
      <style>{CSS}</style>
      {st === 'ok' ? <div className="fb-ok"><MessageSquareHeart size={44} /><b>Рақмет! Пікірің жіберілді.</b><p>Біз оны міндетті түрде оқимыз 💜</p><button type="button" className="fb-send" onClick={onClose}>Жабу</button></div> : <>
        <div className="fb-kind">
          <button type="button" className={kind === 'review' ? 'on' : ''} onClick={() => setKind('review')}><Star size={18} />Баға</button>
          <button type="button" className={kind === 'bug' ? 'on bug' : ''} onClick={() => setKind('bug')}><Bug size={18} />Ақау</button>
          <button type="button" className={kind === 'message' ? 'on' : ''} onClick={() => setKind('message')}><Mail size={18} />Админге</button>
        </div>
        {kind === 'message' ? <p className="fb-hint">Сайт әкімшілігіне хабарлама: сұрақ, ұсыныс немесе өтініш.</p> : <><div className="fb-stars" role="radiogroup" aria-label="Баға">
          {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} жұлдыз`} onClick={() => { setRating(n); uiSound('pop') }}><Star size={38} fill={n <= rating ? '#FFC83A' : 'none'} color={n <= rating ? '#F5A524' : '#C2D3DE'} strokeWidth={1.8} /></button>)}
        </div>
        <p className="fb-hint">{['Жұлдыз қой', 'Ұнамады', 'Жаман емес', 'Жақсы', 'Өте жақсы', 'Керемет!'][rating]}</p></>}
        <textarea className="fb-ta" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={kind === 'bug' ? 'Қай бетте, не болды? Мысалы: «Ойын қатып қалды»' : kind === 'message' ? 'Хабарламаңызды жазыңыз…' : 'Не ұнады, нені жақсартайық?'} aria-label="Түсініктеме" />
        {kind === 'message' && <input className="fb-ta fb-contact" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={80} placeholder="Жауап үшін байланыс (email немесе телефон, міндетті емес)" aria-label="Байланыс" />}
        {st && st !== 'busy' && <p className="fb-err">{st}</p>}
        <button type="button" className="fb-send" onClick={send} disabled={st === 'busy' || (kind === 'message' ? !text.trim() : (!rating && !text.trim()))}><Send size={18} />{st === 'busy' ? 'Жіберілуде…' : 'Жіберу'}</button>
      </>}
    </Modal>
  )
}

const CSS = `
.pf { display: flex; flex-direction: column; gap: 18px; }
.pf h4 { margin: 0 0 8px; font-size: 15px; font-weight: 800; color: var(--ink); } .pf h4 small { font-weight: 600; color: var(--muted); }
.pf-row3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.pf-chip { display: flex; align-items: center; justify-content: center; gap: 8px; height: 46px; border-radius: 14px; background: rgba(255,255,255,.8); border: 1.5px solid var(--line); font-weight: 700; color: var(--ink); font-size: 14px; } .pf-chip.on { background: linear-gradient(180deg, #56BEFF, #2F9DE0); color: #fff; border-color: transparent; }
.pf-size b[data-s='sm'] { font-size: 13px; } .pf-size b[data-s='md'] { font-size: 17px; } .pf-size b[data-s='lg'] { font-size: 22px; }
.pf-pals { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; } .pf-pal { display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; color: var(--ink); }
.pf-pal i { width: 54px; height: 54px; border-radius: 18px; display: grid; place-items: center; color: #fff; box-shadow: 0 8px 16px -10px rgba(27, 82, 113,.6); border: 3px solid transparent; } .pf-pal.on i { border-color: #fff; box-shadow: 0 0 0 3px #2F9DE0, 0 8px 16px -10px rgba(27, 82, 113,.6); }
.pf-pres { display: flex; flex-wrap: wrap; gap: 8px; } .pf-pre { display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px; border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid var(--line); font-weight: 700; font-size: 14px; color: var(--ink); } .pf-pre span { font-size: 18px; } .pf-pre.on { background: #E6F5FF; border-color: #68BDF2; color: #2F95CF; }
.pf-fonts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 8px; } .pf-font { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border-radius: 14px; background: rgba(255,255,255,.85); border: 1.5px solid var(--line); text-align: left; color: var(--ink); } .pf-font.on { border-color: #68BDF2; box-shadow: 0 0 0 2px #B6E3FF; }
.pf-font b { font-size: 20px; } .pf-font[data-f='readable'] b { font-family: 'Atkinson Hyperlegible', sans-serif !important; } .pf-font[data-f='dyslexia'] b { font-family: 'Lexend', sans-serif !important; } .pf-font span { font-weight: 700; font-size: 13px; } .pf-font small { font-size: 11px; color: var(--muted); line-height: 1.25; }
.pf-tgs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pf-tg { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 16px; background: rgba(255,255,255,.85); border: 1.5px solid var(--line); text-align: left; color: var(--ink); } .pf-ti { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; background: #ECF8FF; color: #45A6E0; flex: none; }
.pf-tt { flex: 1; min-width: 0; } .pf-tt b { display: block; font-size: 14px; } .pf-tt small { display: block; font-size: 11.5px; color: var(--muted); line-height: 1.25; }
.pf-sw { flex: none; width: 42px; height: 24px; border-radius: 999px; background: #D3E1EA; position: relative; transition: background .2s; } .pf-sw::after { content: ''; position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 2px 4px rgba(0,0,0,.2); }
.pf-tg.on .pf-sw { background: #3EADF0; } .pf-tg.on .pf-sw::after { transform: translateX(18px); }
.pf-reset { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; color: var(--muted); }
.pf-cap { position: fixed; z-index: 90; left: 0; right: 0; margin: 0 auto; width: fit-content; bottom: calc(env(safe-area-inset-bottom) + 96px); max-width: min(720px, 92vw); display: flex; gap: 10px; align-items: flex-start; padding: 12px 18px; border-radius: 16px; background: rgba(14, 37, 50,.92); color: #fff; font-size: 17px; line-height: 1.4; font-weight: 600; box-shadow: 0 18px 40px -16px rgba(0,0,0,.5); } .pf-cap > svg { flex: none; margin-top: 3px; color: #FFD66B; } .pf-cap-stop { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.16); color: #fff; margin: -3px -6px -3px 4px; } .pf-cap-stop:hover { background: rgba(255,255,255,.28); }
@media (min-width: 1024px) { .pf-cap { bottom: 28px; } }
.fb-kind { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; } .fb-contact { min-height: 46px !important; height: 46px; resize: none; } .fb-kind button { display: flex; align-items: center; justify-content: center; gap: 8px; height: 46px; border-radius: 14px; background: rgba(255,255,255,.85); border: 1.5px solid var(--line); font-weight: 700; color: var(--ink); } .fb-kind .on { background: #E6F5FF; border-color: #68BDF2; color: #2F95CF; } .fb-kind .on.bug { background: #FFE9EE; border-color: #F07A95; color: #C0284F; }
.fb-stars { display: flex; justify-content: center; gap: 6px; margin-top: 16px; } .fb-stars button { padding: 4px; border-radius: 12px; transition: transform .15s; } .fb-stars button:hover { transform: scale(1.12); }
.fb-hint { margin: 4px 0 0; text-align: center; font-weight: 700; color: var(--muted); font-size: 14px; }
.fb-ta { width: 100%; min-height: 110px; margin-top: 12px; padding: 12px 14px; border-radius: 16px; border: 1.5px solid var(--line); background: rgba(255,255,255,.9); font-size: 15px; resize: vertical; outline: none; } .fb-ta:focus { border-color: #7BCCFF; }
.fb-err { margin: 8px 0 0; color: #C0284F; font-size: 13px; font-weight: 600; }
.fb-send { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 50px; margin-top: 12px; border-radius: 16px; color: #fff; font-weight: 700; font-size: 16px; background: linear-gradient(180deg, #56BEFF, #2F9DE0); } .fb-send:disabled { opacity: .55; }
.fb-ok { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 0; text-align: center; color: #45A6E0; } .fb-ok b { font-size: 18px; color: var(--ink); } .fb-ok p { margin: 0; color: var(--muted); }
@media (max-width: 560px) { .pf-pals { grid-template-columns: repeat(3, 1fr); } .pf-fonts, .pf-tgs { grid-template-columns: 1fr; } }
`
