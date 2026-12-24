// 51–52-блоктар: Баптау (11-settings-01) және Деректер мен ЖИ (11-settings-02)
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { User, Bot, ShieldCheck, Database, Camera, ChevronDown, ChevronRight, Mic, Info, BookOpen, MessageSquareMore, Download, Trash2, CloudUpload, Lock, CheckCircle2, XCircle, LogOut, Smartphone, Volume2, Check, Film } from 'lucide-react'
import { useApp, initialState } from '../lib/store'
import { Avatar, Spinner, Modal } from '../components/ui'
import { AndroidDownloadCard } from '../components/StagePrimitives'
import { deleteAccount } from '../lib/auth'
import { HELPERS } from '../data/catalog'
import { aiStatus, api, resetAiStatus } from '../lib/api'
import { CANONICAL_ORIGIN } from '../lib/origin'
import { speak } from '../lib/voice'
import { BRAND } from '../lib/brand'
import { uiSound, chime } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { HelperBot } from '../three/library/Helpers3D'
import { LockShield, DataStack, CloudFolder, GeminiStar, Laptop, FilesHold } from '../three/library/Settings3D'

const Helpers = lazy(() => import('./Helpers'))
const AGES = [['kid', '7 – 12'], ['teen', '13 – 17'], ['adult', '18+']]
const VOICES = [['kk-f', 'Қазақша (әйел дауысы)'], ['kk-m', 'Қазақша (ер дауысы)'], ['off', 'Дауыссыз']]
const SIZES = [['sm', 14], ['md', 18], ['lg', 24]]

export default function Settings({ sub }) {
  if (sub === 'helper') return <Suspense fallback={null}><Helpers /></Suspense>
  if (sub === 'data') return <DataAI />
  return <Main />
}

function useDataActions() {
  const { s, set } = useApp()
  const exportData = () => { const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sezim-ai-${new Date().toISOString().slice(0, 10)}.json`; a.click(); uiSound('tap') }
  const wipe = () => { if (confirm('Барлық деректерің (күнделік, чат, прогресс) осы құрылғыдан біржола өшіріледі. Бұл әрекетті қайтару мүмкін емес. Жалғастырасың ба?')) { try { localStorage.removeItem('sezim_demo_room_v2') } catch { /* */ } set(initialState()); location.hash = '/' } }
  return { exportData, wipe }
}
// Google Play талабы: аккаунт пен бұлттағы деректерді қолданба ішінен біржола өшіру
function DeleteAccount({ open, onClose, email, onDone }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const go = async () => {
    setBusy(true); setErr('')
    try { await deleteAccount(email, pw); onClose(); onDone() } catch (e) { setErr(e.message || 'Өшіру мүмкін болмады') } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="Аккаунтты біржола өшіру">
      <p className="st-del-p">Аккаунтың (<b>{email}</b>), бұлттағы прогресс, күнделік, чаттар, ата-ана/мұғалім байланыстары және хабарламалар біржола өшіріледі. Бұл әрекетті қайтару мүмкін емес.</p>
      <label className="st-del-l">Растау үшін құпиясөзіңді жаз<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
      {err && <p className="st-del-e">{err}</p>}
      <div className="st-del-b"><button onClick={onClose}>Бас тарту</button><button className="dan" disabled={!pw || busy} onClick={go}>{busy ? 'Өшірілуде…' : 'Біржола өшіру'}</button></div>
    </Modal>
  )
}
function Toggle({ on, onChange, label }) {
  return <button role="switch" aria-checked={!!on} aria-label={label} className={`st-sw ${on ? 'on' : ''}`} onClick={() => { onChange(!on); uiSound('tap') }}><i /></button>
}

// ================= 51: Баптау =================
function Main() {
  const { s, set } = useApp()
  const p = s.profile
  const [sec, setSec] = useState('profile')
  // APK сайтта бар болса ғана сілтеме көрсетеміз (Render-де файл жоқ — git-ке APK салынбайды)
  const [delOpen, setDelOpen] = useState(false)
  const native = !!window.Capacitor?.isNativePlatform?.()
  const [apk, setApk] = useState(false)
  useEffect(() => { if (native) return; fetch('/ayala-ai.apk', { method: 'HEAD' }).then(r => setApk(r.ok && /android|octet/.test(r.headers.get('content-type') || ''))).catch(() => {}) }, [native])
  const [helperOpen, setHelperOpen] = useState(false)
  const refs = { profile: useRef(null), helper: useRef(null), privacy: useRef(null), data: useRef(null) }
  const { exportData, wipe } = useDataActions()
  const up = (k, v) => set(x => ({ ...x, profile: { ...x.profile, [k]: v } }))
  const upS = (k, v) => set(x => ({ ...x, settings: { ...x.settings, [k]: v } }))
  const H = HELPERS.find(h => h.id === p.helper) || HELPERS[0]
  const voice = s.settings.voice === false ? 'off' : (s.settings.voiceKind || 'kk-f')
  const size = s.settings.textSize || 'md'
  const go = (k) => { setSec(k); uiSound('tap'); refs[k].current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
  useEffect(() => { document.documentElement.dataset.textSize = size }, [size])
  const NAV = [['profile', 'Профиль', User], ['helper', 'Көмекші', Bot], ['privacy', 'Құпиялық', ShieldCheck], ['data', 'Деректер', Database]]
  return (
    <div className="st">
      <style>{CSS}</style>
      <motion.h1 className="st-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Баптау</motion.h1>
      <div className="st-grid">
        <nav className="st-nav" aria-label="Баптау бөлімдері">
          {NAV.map(([k, t, I]) => <button key={k} className={sec === k ? 'on' : ''} onClick={() => go(k)}><I strokeWidth={1.8} />{t}</button>)}
          <a href="#/settings/data" onClick={() => uiSound('tap')}><CloudUpload strokeWidth={1.8} />Деректер мен ЖИ</a>
          <button className="st-out" onClick={() => { if (confirm('Шығасың ба? Деректерің осы құрылғыда сақталады.')) set(x => ({ ...x, profile: { ...x.profile, onboarded: false } })) }}><LogOut strokeWidth={1.8} />Шығу</button>
        </nav>
        <div className="st-main">
          <section ref={refs.profile} className="st-card st-prof">
            <h2>Профиль</h2>
            <div className="st-row">
              <span className="st-ava"><Avatar boy={p.gender === "boy"} name={p.name} size={130} variant={1} /><button aria-label="Аватарды өзгерту" onClick={() => up('avatarVariant', ((p.avatarVariant || 0) + 1) % 8)}><Camera strokeWidth={2} /></button></span>
              <i className="st-vr" />
              <label className="st-f"><small>Атыңыз</small><input value={p.name} maxLength={30} onChange={(e) => up('name', e.target.value)} /></label>
              <label className="st-f"><small>Жас санаты</small><div className="st-select"><select value={p.age} onChange={(e) => up('age', e.target.value)}>{AGES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><ChevronDown strokeWidth={2.2} /></div></label>
              <label className="st-f"><small>Жынысы</small><div className="st-select"><select value={p.gender || 'girl'} onChange={(e) => up('gender', e.target.value)}><option value="girl">Қыз</option><option value="boy">Ұл</option></select><ChevronDown strokeWidth={2.2} /></div></label>
            </div>
          </section>
          <section ref={refs.helper} className="st-card st-help">
            <div className="st-hl">
              <h2>Көмекші</h2>
              <Slot className="st-bot" camera={{ position: [0, 1.15, 5.4], fov: 30 }} target={[0, 1.0, 0]} label={H.name}><group rotation-y={0.3}><HelperBot id={H.id} pose="sitWave" face="joy" shadow={false} onPoke={() => speak(`Сәлем! Мен ${H.name}!`, { voice: H.voice })} /></group></Slot>
              <label className="st-f st-hf"><small>Көмекшіңіз</small>
                <div className="st-select"><button className="st-dd" onClick={() => setHelperOpen(o => !o)} aria-expanded={helperOpen}>{H.name}</button><ChevronDown strokeWidth={2.2} /></div>
                <AnimatePresence>{helperOpen && <motion.div className="st-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{HELPERS.map(h => <button key={h.id} onClick={() => { up('helper', h.id); setHelperOpen(false); speak(`Сәлем! Мен ${h.name}!`, { voice: h.voice }) }}>{h.name}<small>{h.kind}</small>{p.helper === h.id && <Check strokeWidth={3} />}</button>)}<a href="#/settings/helper">Барлығын 3D-да көру →</a></motion.div>}</AnimatePresence>
              </label>
            </div>
            <i className="st-vr" />
            <div className="st-acc">
              <h2>Қолжетімділік</h2>
              <div className="st-ar"><Mic strokeWidth={1.8} /><span>Дауыс</span><div className="st-select sm"><select value={voice} onChange={(e) => { const v = e.target.value; upS('voice', v !== 'off'); if (v !== 'off') { upS('voiceKind', v); speak('Сәлем! Дауыс осындай болады.', { force: true }) } }}>{VOICES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><ChevronDown strokeWidth={2.2} /></div></div>
              <div className="st-ar"><span className="st-aa">ᴀA</span><span>Мәтін өлшемі</span><div className="st-sizes" role="radiogroup" aria-label="Мәтін өлшемі">{SIZES.map(([k, px]) => <button key={k} role="radio" aria-checked={size === k} className={size === k ? 'on' : ''} style={{ fontSize: `calc(${px} * var(--u))` }} onClick={() => upS('textSize', k)}>A</button>)}</div></div>
              <div className="st-ar"><Volume2 strokeWidth={1.8} /><span>Интерфейс дыбыстары</span><Toggle on={s.settings.sound !== false} onChange={(v) => upS('sound', v)} label="Интерфейс дыбыстары" /></div>
              <button type="button" className="st-prefs" onClick={() => dispatchEvent(new Event('sezim:open-prefs'))}>🎨 Тақырып, түнгі режим, шрифт және арнайы режимдер</button>
              <button type="button" className="st-prefs" style={{ marginTop: 8 }} onClick={() => { uiSound('open'); dispatchEvent(new Event('sezim:replay-intro')) }}><Film size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }} />Ашылу фильмін қайта көру (6 с)</button>
            </div>
          </section>
          <section ref={refs.privacy} className="st-card st-priv">
            <h2>Құпиялық</h2>
            <Slot className="st-sh" camera={{ position: [0, 0, 3.8], fov: 30 }} target={[0, -0.05, 0]} label="Құлыпты қалқан"><LockShield /></Slot>
            <i className="st-vr" />
            <div className="st-tg">
              <div><BookOpen strokeWidth={1.8} /><span>Күнделік жиынтығын бөлісу</span><Info strokeWidth={1.8} className="st-i" title="Ата-анаға тек жинақталған көңіл күй көрсетіледі, жазба мәтіні көрінбейді" /><Toggle on={s.sharing?.parent !== false} onChange={(v) => set(x => ({ ...x, sharing: { ...x.sharing, parent: v } }))} label="Күнделік жиынтығын бөлісу" /></div>
              <div><MessageSquareMore strokeWidth={1.8} /><span>Чат тарихын сақтау</span><Info strokeWidth={1.8} className="st-i" title="Өшірсең, бұрынғы чат тарихы тазаланады" /><Toggle on={s.saveChats !== false} onChange={(v) => set(x => ({ ...x, saveChats: v, chats: v ? x.chats : { study: [], sport: [], psy: [] } }))} label="Чат тарихын сақтау" /></div>
            </div>
          </section>
          <section ref={refs.data} className="st-card st-data">
            <h2>Деректер</h2>
            <Slot className="st-db" camera={{ position: [0, 0, 3.8], fov: 30 }} target={[0, -0.05, 0]} label="Деректер қоры"><DataStack /></Slot>
            <i className="st-vr" />
            <div className="st-db-b"><button className="pri" onClick={exportData}><Download strokeWidth={2} />Деректерді жүктеу</button><button className="dan" onClick={wipe}><Trash2 strokeWidth={2} />Деректерді өшіру</button></div>
            {p.account && !p.demo && <button className="st-delacc" onClick={() => setDelOpen(true)}><Trash2 strokeWidth={2} />Аккаунтты біржола өшіру</button>}
          </section>
          {!native && <AndroidDownloadCard apkAvailable={apk} version={BRAND.version} />}
          <DeleteAccount open={delOpen} onClose={() => setDelOpen(false)} email={p.account} onDone={() => { set(initialState()); location.hash = '/' }} />
          <p className="st-ver">{BRAND.name} v{BRAND.version} · «{BRAND.slogan}»{!native && <> · <button className="st-inst" onClick={() => dispatchEvent(new Event('sezim:install'))}><Smartphone strokeWidth={2} />iPhone, iPad, компьютерге орнату</button></>}{apk && <> · <a href="/ayala-ai.apk" download="Ayala-AI.apk"><Smartphone strokeWidth={2} />Android APK</a></>} · <a href={(native ? CANONICAL_ORIGIN : '') + '/privacy.html'} target="_blank" rel="noreferrer"><ShieldCheck strokeWidth={2} />Құпиялылық саясаты</a></p>
        </div>
      </div>
    </div>
  )
}

// ================= 52: Деректер мен ЖИ (Vertex AI / Gemini 4 кілт панелі) =================
function DataAI() {
  const { toast } = useApp()
  const [ai, setAi] = useState(null)
  const [open, setOpen] = useState(true)
  const [key, setKey] = useState('')
  const [provider, setProvider] = useState('auto')
  const [project, setProject] = useState('')
  const [location, setLocation] = useState('global')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState(null)
  const { exportData, wipe } = useDataActions()
  const check = async () => { setAi(null); uiSound('tap'); const r = await aiStatus(true); setAi(r); chime(r?.ai ? 'ok' : 'tap') }
  useEffect(() => { aiStatus(true).then(r => { setAi(r); if (r?.keys?.project) setProject(r.keys.project); if (r?.keys?.location) setLocation(r.keys.location) }) }, [])
  const saveKey = async (forceSave = false) => {
    setBusy(true); setReport(null)
    try {
      const r = await api('/api/config', { key: key.trim(), provider, project: project.trim(), location: location.trim() || 'global', replace: true, forceSave })
      resetAiStatus()
      const fresh = await aiStatus(true)
      setAi(fresh); setKey(''); setReport(r)
      toast(`Ескі кілттер өшіріліп, жаңа кілт сақталды (${r.provider === 'vertex' ? 'Vertex AI' : 'AI Studio'})`, '✨', 'success')
      chime('ok')
    } catch (e) {
      setReport({ error: e.message })
      toast(e.message, '⚠️')
    }
    setBusy(false)
  }
  const clearKeys = async () => {
    if (!confirm('Сервердегі барлық ескі API кілттерін өшірейін бе?')) return
    setBusy(true)
    try {
      await api('/api/config/clear', {})
      resetAiStatus(); setAi(await aiStatus(true)); setReport(null)
      toast('Барлық ескі кілттер өшірілді', '🗑️', 'success')
    } catch (e) { toast(e.message, '⚠️') }
    setBusy(false)
  }
  return (
    <div className="st">
      <style>{CSS}</style>
      <motion.h1 className="st-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Деректер мен ЖИ · API кілт панелі</motion.h1>
      <motion.section className="da-card ai" style={{ height: 'auto', minHeight: '420px', paddingBottom: '28px' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <span className="da-cloud" style={{ right: '20%', top: '6%', width: '26%', height: '40%' }} />
        <div className="da-h"><Slot className="da-ic sm" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label="Gemini"><GeminiStar /></Slot><i /><h2>Vertex AI · Gemini 4</h2>
          <span className={`da-st ${ai?.ai ? 'ok' : ''}`}>{ai === null ? 'Тексерілуде…' : ai.ai ? `Қосулы (${ai.provider === 'vertex' ? 'Vertex AI' : 'AI Studio'})` : 'Кілт күтілуде'}</span></div>
        <div className="da-models">
          <span>🤖 Автожауап: <b>{ai?.model || 'gemini-4-hydrogen'}</b></span>
          <span>🧠 Күрделі талдау: <b>{ai?.deepModel || 'gemini-4-carbon'}</b></span>
          <span>🔊 Қазақша озвучка: <b>{ai?.tts || 'gemini-3.8-flash-tts'}</b></span>
        </div>
        <button className="da-srv" onClick={() => setOpen(o => !o)} aria-expanded={open}><Lock strokeWidth={0} fill="url(#daLock)" className="da-lk" /><svg width="0" height="0" aria-hidden><defs><linearGradient id="daLock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7FC8FF" /><stop offset="1" stopColor="#2F86F0" /></linearGradient></defs></svg><b>Vertex AI кілтін енгізу (тек осы компьютерде)</b><ChevronRight strokeWidth={2.4} className={open ? 'down' : ''} /></button>
        <AnimatePresence>{open && (
          <motion.div className="da-cfg" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <p>Кілт тек сервердегі <code>.env</code> файлына сақталады, браузерге және git-ке ешқашан берілмейді. Сақтаған кезде <b>ескі кілттер автоматты өшіріледі</b>.</p>
            <div className="da-prov">
              {[['auto', 'Автоанықтау'], ['vertex', 'Vertex AI (Google Cloud)'], ['aistudio', 'Google AI Studio']].map(([id, label]) => (
                <button key={id} type="button" className={provider === id ? 'on' : ''} onClick={() => setProvider(id)}>{label}</button>
              ))}
            </div>
            <input type="password" className="da-inp" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="new-password" spellCheck={false} placeholder="Vertex AI немесе Gemini API кілтін осында қойыңыз…" aria-label="Vertex AI API кілті" />
            <div className="da-meta">
              <input value={project} onChange={(e) => setProject(e.target.value)} placeholder="Google Cloud Project ID (міндетті емес)" aria-label="Google Cloud Project ID" />
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Аймақ (әдепкі: global)" aria-label="Аймақ" />
            </div>
            <div className="da-acts">
              <button type="button" className="da-save" onClick={() => saveKey(false)} disabled={key.trim().length < 16 || busy}>{busy ? 'Тексерілуде…' : 'Ескіні өшіріп, тексеру және сақтау'}</button>
              <button type="button" className="da-clr" onClick={clearKeys} disabled={busy}>Ескі кілттерді өшіру</button>
              <button type="button" className="da-tts" onClick={() => speak('Сәлем! Мен Ayala AI көмекшісімін. Қазақша дауыс Gemini 3.8 Flash TTS арқылы сәтті қосылды!', { force: true })} disabled={busy}>🔊 Озвучканы тексеру</button>
            </div>
            {report?.error && (
              <div className="da-err">
                <b>⚠️ {report.error}</b>
                <button type="button" onClick={() => saveKey(true)} disabled={key.trim().length < 16 || busy}>Тексерусіз сақтау</button>
              </div>
            )}
            {report?.models && (
              <ul className="da-mstat">
                {Object.entries(report.models).map(([m, st]) => (
                  <li key={m}><code>{m}</code><em className={st === 'ok' ? 'ok' : 'invalid'}>{st === 'ok' ? '✅ Дайын' : st || 'Тексерілмеді'}</em></li>
                ))}
              </ul>
            )}
            {ai?.keys?.list?.length > 0 && <ul>{ai.keys.list.map((k, i) => <li key={i}><code>{k.fingerprint || k.id || `key-${i + 1}`}</code><em className={k.state}>{k.state === 'ok' ? 'Белсенді' : k.state === 'invalid' ? 'Жарамсыз' : k.state === 'daily' ? 'Күндік лимит' : 'Минуттық лимит'}</em></li>)}</ul>}
            <div style={{ marginTop: 12 }}>
              <a href="#/owner/media" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#2563EB', fontSize: 13 }}>
                🔐 Жоба иесінің (Owner) AI баптаулары және Media Studio →
              </a>
            </div>
          </motion.div>
        )}</AnimatePresence>
        <button className="da-chk" onClick={check}>{ai === null ? <Spinner /> : ai.ai ? <CheckCircle2 strokeWidth={2} /> : <XCircle strokeWidth={2} />}Күйін тексеру<ChevronRight strokeWidth={2.4} /></button>
        {ai && <p className="da-msg">{ai.ai ? `Қосулы · ${ai.provider === 'vertex' ? 'Vertex AI' : 'AI Studio'} · ${ai.model} / ${ai.deepModel} · TTS: ${ai.tts}` : ai.ok ? 'Белсенді кілт жоқ — жоғарыдағы өріске Vertex AI кілтіңізді қойып сақтаңыз.' : 'Сервер іске қосылмаған.'}</p>}
      </motion.section>
      <motion.section className="da-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }}>
        <span className="da-cloud" style={{ left: '40%', bottom: '-10%', width: '26%', height: '50%' }} />
        <div className="da-h"><Slot className="da-ic" camera={{ position: [0, 0.1, 3.4], fov: 30 }} target={[0, 0.1, 0]} label="Бұлтты папка"><CloudFolder /></Slot><i /><h2>Деректер</h2></div>
        <div className="da-b"><button className="pri" onClick={exportData}><CloudUpload strokeWidth={2} />Деректерді жүктеу<ChevronRight strokeWidth={2.4} /></button><button className="sec" onClick={wipe}><Trash2 strokeWidth={2} />Деректерді өшіру<ChevronRight strokeWidth={2.4} /></button></div>
        <Slot className="da-bot" camera={{ position: [0, 1.35, 5.6], fov: 30 }} target={[0, 1.3, 0]} label="Робот құжаттар ұстап тұр"><group rotation-y={-0.25}><Robot pose="present" face="joy" shadow={false} hold={{ R: <FilesHold position={[-0.35, -0.1, 0.25]} rotation={[0.2, 0.3, 0]} /> }} /></group></Slot>
      </motion.section>
    </div>
  )
}

const CSS = `
.st-prefs { margin-top: 10px; width: 100%; height: 46px; border-radius: 14px; font-weight: 700; color: #fff; background: linear-gradient(90deg, #56BEFF, #3E9BEA); }
.st { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; }
.st-h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-26 * var(--u)) 0 0 calc(10 * var(--u)); }
.st-grid { display: grid; grid-template-columns: calc(224 * var(--u)) 1fr; gap: calc(20 * var(--u)); margin-top: calc(22 * var(--u)); }
.st-nav { align-self: start; position: sticky; top: 100px; min-height: calc(790 * var(--u)); padding: calc(22 * var(--u)) calc(12 * var(--u)); border-radius: calc(34 * var(--u)); background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); display: flex; flex-direction: column; gap: calc(14 * var(--u)); }
.st-nav button, .st-nav a { display: flex; align-items: center; gap: calc(22 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: calc(16 * var(--u)); font-size: calc(22 * var(--u)); color: #12242E; text-align: left; }
.st-nav svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #355566; } .st-nav .on { background: rgba(218, 241, 255,.9); color: #2F95CF; } .st-nav .on svg { color: #2F95CF; } .st-nav a { font-size: calc(19 * var(--u)); color: #2F95CF; } .st-out { margin-top: auto; color: #859AA6 !important; font-size: calc(19 * var(--u)) !important; }
.st-main { display: flex; flex-direction: column; gap: calc(16 * var(--u)); }
.st-card { position: relative; border-radius: calc(34 * var(--u)); padding: calc(18 * var(--u)) calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.82), rgba(243, 250, 255,.7)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.33); }
.st-card h2 { font-family: var(--ff-display); font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; margin: 0; }
.st-vr { width: 2px; align-self: stretch; background: #D6E6F0; margin: calc(14 * var(--u)) calc(34 * var(--u)); flex: none; }
.st-row { display: flex; align-items: center; } .st-ava { position: relative; margin-left: calc(44 * var(--u)); } .st-ava > button { position: absolute; right: calc(-10 * var(--u)); bottom: calc(-4 * var(--u)); width: calc(52 * var(--u)); height: calc(52 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #fff; color: #46B1F0; box-shadow: 0 6px 16px -8px rgba(60, 146, 190,.5); } .st-ava > button svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.st-f { flex: 1; display: block; margin-right: calc(30 * var(--u)); } .st-f small { display: block; margin-bottom: calc(12 * var(--u)); font-size: calc(19 * var(--u)); color: #273B46; }
.st-f input { width: 100%; height: calc(50 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: calc(16 * var(--u)); border: 1.5px solid #D6E6F0; background: rgba(255,255,255,.85); font-size: calc(23 * var(--u)); font-weight: 600; color: #12242E; outline: none; } .st-f input:focus { border-color: #7BCDFF; }
.st-select { position: relative; display: flex; align-items: center; height: calc(50 * var(--u)); border-radius: calc(16 * var(--u)); border: 1.5px solid #D6E6F0; background: rgba(255,255,255,.85); } .st-select select, .st-dd { flex: 1; height: 100%; padding: 0 calc(46 * var(--u)) 0 calc(22 * var(--u)); border: 0; background: transparent; appearance: none; -webkit-appearance: none; font-size: calc(23 * var(--u)); font-weight: 600; color: #12242E; outline: none; text-align: left; font-family: inherit; cursor: pointer; }
.st-select > svg { position: absolute; right: calc(16 * var(--u)); width: calc(24 * var(--u)); height: calc(24 * var(--u)); pointer-events: none; color: #355566; } .st-select.sm select { font-size: calc(19 * var(--u)); font-weight: 500; }
.st-help { display: flex; align-items: stretch; } .st-hl { position: relative; width: calc(390 * var(--u)); height: calc(166 * var(--u)); } .st-bot { position: absolute; left: calc(-10 * var(--u)); top: calc(30 * var(--u)); width: calc(200 * var(--u)); height: calc(150 * var(--u)); }
.st-hf { position: absolute; left: calc(200 * var(--u)); top: calc(56 * var(--u)); width: calc(206 * var(--u)); margin: 0; } .st-dd { font-size: calc(26 * var(--u)); }
.st-menu { position: absolute; left: 0; top: calc(100% + 6px); z-index: 40; width: 220px; padding: 6px; border-radius: 14px; background: #fff; box-shadow: 0 18px 40px -16px rgba(40, 117, 160,.45); } .st-menu button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 9px 10px; border-radius: 10px; font-size: 14px; font-weight: 600; color: #273B46; } .st-menu button small { color: #859AA6; font-weight: 500; } .st-menu button svg { margin-left: auto; width: 16px; height: 16px; color: #22A060; } .st-menu button:hover { background: #EDF8FF; } .st-menu a { display: block; padding: 8px 10px; font-size: 13px; color: #2F95CF; font-weight: 600; }
.st-acc { flex: 1; } .st-ar { display: flex; align-items: center; gap: calc(14 * var(--u)); margin-top: calc(14 * var(--u)); font-size: calc(20 * var(--u)); color: #12242E; } .st-ar > svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #355566; } .st-ar > span:nth-of-type(1) { min-width: calc(150 * var(--u)); } .st-ar .st-select, .st-sizes { margin-left: auto; width: calc(296 * var(--u)); }
.st-aa { font-size: calc(26 * var(--u)); color: #355566; min-width: 0 !important; width: calc(30 * var(--u)); }
.st-sizes { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(10 * var(--u)); } .st-sizes button { height: calc(42 * var(--u)); border-radius: calc(14 * var(--u)); background: rgba(232, 245, 252,.9); color: #273B46; font-weight: 500; } .st-sizes button.on { color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); }
.st-sw { position: relative; margin-left: auto; width: calc(74 * var(--u)); height: calc(40 * var(--u)); border-radius: 999px; background: #D3E4EE; transition: background .2s; flex: none; } .st-sw i { position: absolute; left: calc(4 * var(--u)); top: calc(4 * var(--u)); width: calc(32 * var(--u)); height: calc(32 * var(--u)); border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.2); transition: transform .2s; } .st-sw.on { background: linear-gradient(90deg, #5CC0FF, #3BA8EB); } .st-sw.on i { transform: translateX(calc(34 * var(--u))); }
.st-priv, .st-data { display: flex; align-items: center; } .st-priv h2, .st-data h2 { position: absolute; left: calc(30 * var(--u)); top: calc(16 * var(--u)); }
.st-sh, .st-db { width: calc(230 * var(--u)); height: calc(150 * var(--u)); flex: none; margin-top: calc(34 * var(--u)); }
.st-tg { flex: 1; } .st-tg > div { display: flex; align-items: center; gap: calc(22 * var(--u)); padding: calc(12 * var(--u)) 0; font-size: calc(22 * var(--u)); color: #12242E; } .st-tg > div + div { border-top: 1.5px solid #E1EDF5; } .st-tg svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #355566; flex: none; } .st-tg .st-i { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #90B4C8; }
.st-db-b { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: calc(24 * var(--u)); } .st-db-b button { height: calc(54 * var(--u)); border-radius: calc(18 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); font-size: calc(22 * var(--u)); font-weight: 500; } .st-db-b svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); }
.st-db-b .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 12px 24px -12px rgba(47, 157, 224,.7); } .st-db-b .dan { background: rgba(255,255,255,.85); border: 1.5px solid #DCECF6; color: #12242E; } .st-db-b .dan svg { color: #E5484D; }
.st-delacc { display: flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 13px; font-weight: 700; color: #C24242; } .st-delacc svg { width: 15px; height: 15px; }
.st-del-p { font-size: 15px; color: #34495A; line-height: 1.5; } .st-del-l { display: flex; flex-direction: column; gap: 6px; margin-top: 14px; font-weight: 700; font-size: 14px; } .st-del-l input { height: 48px; border-radius: 14px; border: 1.5px solid #F2C4C4; padding: 0 12px; font-size: 16px; }
.st-del-e { color: #C24242; font-weight: 700; margin-top: 8px; } .st-del-b { display: flex; gap: 8px; margin-top: 16px; } .st-del-b button { flex: 1; height: 48px; border-radius: 14px; font-weight: 800; background: #F0F7FC; color: #2F8FD0; } .st-del-b .dan { background: #E04848; color: #fff; } .st-del-b .dan:disabled { opacity: .5; }
.st-ver { font-size: 12px; color: #859AA6; margin: 4px 0 0 8px; } .st-ver a, .st-inst { display: inline-flex; align-items: center; gap: 4px; color: #2F95CF; font-weight: 600; } .st-ver svg { width: 13px; height: 13px; }
:root[data-text-size="lg"] body { font-size: 17.5px; } :root[data-text-size="sm"] body { font-size: 14px; }
/* 52 */
.da-card { position: relative; height: calc(318 * var(--u)); margin-top: calc(32 * var(--u)); padding: calc(36 * var(--u)) calc(34 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden; background: linear-gradient(100deg, rgba(255,255,255,.82), rgba(233, 247, 255,.66) 55%, rgba(214,228,255,.75)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38); }
.da-card.ai { height: calc(398 * var(--u)); }
.da-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); pointer-events: none; }
.da-h { position: relative; display: flex; align-items: center; gap: calc(32 * var(--u)); } .da-h > i { width: 2px; height: calc(70 * var(--u)); background: #D0E3EE; }
.da-ic { width: calc(140 * var(--u)); height: calc(120 * var(--u)); } .da-ic.sm { width: calc(110 * var(--u)); height: calc(110 * var(--u)); }
.da-h h2 { font-family: var(--ff-display); font-size: calc(46 * var(--u)); font-weight: 800; color: #12242E; margin: 0; }
.da-st { height: calc(42 * var(--u)); padding: 0 calc(20 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-size: calc(24 * var(--u)); font-weight: 500; } .da-st.ok { background: #DDF7EA; color: #1E6B44; }
.da-b { position: relative; display: flex; gap: calc(28 * var(--u)); margin-top: calc(34 * var(--u)); }
.da-b button { display: flex; align-items: center; gap: calc(18 * var(--u)); height: calc(76 * var(--u)); padding: 0 calc(28 * var(--u)); border-radius: calc(22 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 500; } .da-b svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); } .da-b svg:last-child { width: calc(26 * var(--u)); height: calc(26 * var(--u)); margin-left: calc(10 * var(--u)); }
.da-b .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 28px -12px rgba(47, 157, 224,.7); } .da-b .sec { background: rgba(255,255,255,.85); border: 1.5px solid #fff; color: #12242E; } .da-b .sec svg { color: #273B46; }
.da-bot { position: absolute; right: calc(50 * var(--u)); top: 0; width: calc(390 * var(--u)); height: calc(318 * var(--u)); } .da-bot2 { position: absolute; right: calc(60 * var(--u)); bottom: 0; width: calc(380 * var(--u)); height: calc(398 * var(--u)); }
.da-srv { position: relative; display: flex; align-items: center; gap: calc(30 * var(--u)); width: calc(660 * var(--u)); height: calc(84 * var(--u)); margin-top: calc(26 * var(--u)); padding: 0 calc(32 * var(--u)); border-radius: calc(22 * var(--u)); background: rgba(255,255,255,.88); border: 1.5px solid #fff; box-shadow: 0 8px 20px -14px rgba(60, 146, 190,.5); } .da-srv b { flex: 1; text-align: left; font-family: var(--ff-display); font-size: calc(28 * var(--u)); color: #12242E; }
.da-lk { width: calc(52 * var(--u)); height: calc(52 * var(--u)); } .da-srv > svg:last-child { width: calc(30 * var(--u)); height: calc(30 * var(--u)); color: #2F95CF; transition: transform .2s; } .da-srv > svg.down { transform: rotate(90deg); }
.da-cfg { position: relative; z-index: 5; max-width: 780px; width: 100%; overflow: hidden; } .da-cfg p { font-size: 13.5px; color: #355566; margin: 10px 0 10px; line-height: 1.45; } .da-cfg a { color: #2F95CF; font-weight: 600; text-decoration: underline; }
.da-models { position: relative; z-index: 5; display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; } .da-models span { font-size: 13.5px; padding: 6px 12px; border-radius: 999px; background: rgba(255,255,255,.88); border: 1px solid #D6E6F0; color: #273B46; } .da-models b { color: #1B67A0; font-family: monospace; }
.da-prov { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; } .da-prov button { height: 38px; padding: 0 14px; border-radius: 12px; background: rgba(255,255,255,.85); border: 1.5px solid #D6E6F0; color: #273B46; font-size: 13px; font-weight: 700; } .da-prov button.on { background: linear-gradient(180deg, #5CC0FF, #2F9DE0); color: #fff; border-color: transparent; }
.da-inp { width: 100%; height: 48px; border-radius: 14px; border: 1.5px solid #B7DAF0; background: #fff; padding: 0 14px; font-family: monospace; font-size: 14px; color: #12242E; outline: none; } .da-inp:focus { border-color: #2F9DE0; box-shadow: 0 0 0 3px rgba(47,157,224,.18); }
.da-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; } .da-meta input { height: 42px; border-radius: 12px; border: 1.5px solid #D6E6F0; background: rgba(255,255,255,.9); padding: 0 12px; font-size: 13.5px; color: #12242E; outline: none; }
.da-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; } .da-acts button { height: 44px; padding: 0 16px; border-radius: 14px; font-size: 14px; font-weight: 700; }
.da-save { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 10px 20px -10px rgba(47,157,224,.8); } .da-save:disabled { opacity: .55; }
.da-clr { background: #FFF2F2; color: #C2264D; border: 1.5px solid #F5C2CE; }
.da-tts { background: #E9F9F1; color: #157A4F; border: 1.5px solid #BCEAD3; }
.da-err { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: #FFF2F2; border: 1px solid #F5C2CE; color: #9E1F3E; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; } .da-err button { height: 34px; padding: 0 12px; border-radius: 10px; background: #C2264D; color: #fff; font-weight: 700; font-size: 12.5px; }
.da-cfg ul { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 5px; } .da-cfg li { display: flex; justify-content: space-between; align-items: center; padding: 7px 12px; border-radius: 10px; background: rgba(255,255,255,.85); font-size: 13px; } .da-cfg em { font-style: normal; font-weight: 700; color: #B7791F; } .da-cfg em.ok { color: #1E9B6B; } .da-cfg em.invalid { color: #C2264D; }
.da-chk { position: relative; display: flex; align-items: center; gap: calc(26 * var(--u)); height: calc(74 * var(--u)); margin-top: calc(34 * var(--u)); padding: 0 calc(38 * var(--u)); border-radius: calc(22 * var(--u)); color: #fff; font-size: calc(28 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 28px -12px rgba(47, 157, 224,.7); } .da-chk svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); } .da-chk svg:last-child { width: calc(28 * var(--u)); height: calc(28 * var(--u)); margin-left: calc(20 * var(--u)); }
.da-msg { position: relative; font-size: calc(18 * var(--u)); color: #355566; margin: calc(12 * var(--u)) 0 0 calc(4 * var(--u)); }
@media (max-width: 1023px) {
  .st { --u: 1px; } .st-h1 { font-size: 28px; margin: 4px 0 0; }
  .st-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; } .st-nav { position: static; min-height: 0; flex-direction: row; overflow-x: auto; padding: 8px; gap: 6px; border-radius: 22px; } .st-nav button, .st-nav a { flex: none; height: 40px; font-size: 13px; gap: 6px; padding: 0 10px; } .st-nav svg { width: 18px; height: 18px; } .st-out { margin: 0 !important; }
  .st-card { padding: 14px; border-radius: 22px; } .st-card h2 { font-size: 19px; } .st-vr { display: none; }
  .st-row { flex-wrap: wrap; gap: 12px; } .st-ava { margin: 10px 0 0; } .st-ava > span:first-child { width: 80px !important; height: 80px !important; } .st-ava svg[viewBox="0 0 100 100"] { width: 80px; height: 80px; } .st-ava > button { width: 34px; height: 34px; } .st-ava > button svg { width: 18px; height: 18px; } .st-f { flex: 1 1 100%; margin: 0; } .st-f small { font-size: 12px; margin-bottom: 6px; } .st-f input, .st-select { height: 46px; } .st-f input, .st-select select, .st-dd { font-size: 16px; } .st-select > svg { width: 18px; height: 18px; }
  .st-help { flex-direction: column; } .st-hl { width: auto; height: 150px; } .st-bot { width: 140px; height: 120px; top: 30px; } .st-hf { left: 150px; right: 0; top: 50px; width: auto; }
  .st-ar { flex-wrap: wrap; font-size: 14px; } .st-ar > svg { width: 20px; height: 20px; } .st-ar .st-select, .st-sizes { width: 100%; margin: 4px 0 0; } .st-sizes button { height: 40px; } .st-sw { width: 50px; height: 28px; } .st-sw i { width: 22px; height: 22px; left: 3px; top: 3px; } .st-sw.on i { transform: translateX(22px); }
  .st-priv, .st-data { flex-direction: column; align-items: stretch; } .st-priv h2, .st-data h2 { position: static; } .st-sh, .st-db { width: 100%; height: 120px; margin: 0; } .st-tg > div { font-size: 14px; gap: 10px; } .st-tg svg { width: 20px; height: 20px; }
  .st-db-b { grid-template-columns: 1fr; gap: 8px; } .st-db-b button { height: 46px; font-size: 15px; } .st-db-b svg { width: 20px; height: 20px; }
  .da-card, .da-card.ai { height: auto; padding: 16px 16px 200px; border-radius: 24px; margin-top: 14px; } .da-ic { width: 80px; height: 70px; } .da-ic.sm { width: 64px; height: 64px; } .da-h { gap: 12px; flex-wrap: wrap; } .da-h > i { display: none; } .da-h h2 { font-size: 24px; } .da-st { height: 28px; font-size: 12px; }
  .da-b { flex-direction: column; gap: 8px; margin-top: 14px; } .da-b button { height: 50px; font-size: 15px; } .da-b svg { width: 20px; height: 20px; }
  .da-bot, .da-bot2 { right: 0; left: 0; top: auto; bottom: 0; width: auto; height: 190px; } .da-srv, .da-cfg { width: 100%; } .da-srv { height: 56px; padding: 0 14px; gap: 12px; } .da-srv b { font-size: 16px; } .da-lk { width: 30px; height: 30px; } .da-chk { height: 50px; font-size: 16px; padding: 0 18px; gap: 10px; } .da-chk svg { width: 22px; height: 22px; } .da-msg { font-size: 12px; }
}
`
