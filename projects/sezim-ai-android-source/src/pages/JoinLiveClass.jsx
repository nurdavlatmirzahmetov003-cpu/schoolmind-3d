// 06-кезең: Оқушының тірі сыныпқа QR немесе 6 таңбалы код арқылы авторландырылған қосылу беті (#/join?code=XXXXXX).
// Камера рұқсаты тек оқушы «Камерамен QR сканерлеу» батырмасын басқанда ғана сұралады; рұқсат берілмесе қолмен код енгізу әрқашан дайын.
import { useEffect, useRef, useState } from 'react'
import { QrCode, Camera, CameraOff, ArrowRight, ShieldAlert, WifiOff, RefreshCw, Play, CheckCircle2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { liveApi, getDeviceId } from '../lib/liveApi'
import { uiSound, chime } from '../lib/fx'

function extractCodeFromInput(raw) {
  const txt = String(raw || '').trim()
  const mUrl = txt.match(/[?&]code=([A-Z0-9]{6})/i)
  if (mUrl) return mUrl[1].toUpperCase()
  const mHash = txt.match(/\/class\/([A-Z0-9-]{4,12})/i)
  if (mHash) return mHash[1].toUpperCase()
  return txt.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

function readHashCode() {
  try {
    const q = location.hash.split('?')[1] || ''
    const params = new URLSearchParams(q)
    return extractCodeFromInput(params.get('code') || params.get('join') || '')
  } catch {
    return ''
  }
}

export default function JoinLiveClass() {
  const { s } = useApp()
  const profile = s.profile
  const [code, setCode] = useState(() => readHashCode())
  const [lookup, setLookup] = useState(null)
  const [activeList, setActiveList] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))

  // Камера сканері (тек батырма басқанда ғана іске қосылады!)
  const [camOpen, setCamOpen] = useState(false)
  const [camErr, setCamErr] = useState('')
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const scanTimerRef = useRef(null)

  useEffect(() => {
    const onOn = () => setOnline(true)
    const onOff = () => setOnline(false)
    window.addEventListener('online', onOn)
    window.addEventListener('offline', onOff)
    return () => { window.removeEventListener('online', onOn); window.removeEventListener('offline', onOff) }
  }, [])

  // Оқушының өз сыныбындағы ашық тірі сабақтарды жүктеу
  const loadMyLiveSessions = async () => {
    if (!profile?.onboarded) return
    try {
      const r = await liveApi('/api/live/sessions', null, { profile })
      setActiveList(r.sessions || [])
    } catch { /* офлайн немесе бос */ }
  }

  useEffect(() => { loadMyLiveSessions() }, [profile?.role, profile?.name])

  // Код 6 таңба болғанда алдын ала тексеру (оқушы дерегінсіз жеңіл lookup)
  useEffect(() => {
    const c = extractCodeFromInput(code)
    if (c.length !== 6 || !online) { setLookup(null); return }
    let alive = true
    liveApi(`/api/live/lookup?code=${encodeURIComponent(c)}`, null, { profile })
      .then(r => { if (alive) { setLookup(r); setErr('') } })
      .catch(e => { if (alive) { setLookup(null); setErr(e.message) } })
    return () => { alive = false }
  }, [code, online])

  const stopCamera = () => {
    if (scanTimerRef.current) { clearInterval(scanTimerRef.current); scanTimerRef.current = null }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    setCamOpen(false)
  }

  useEffect(() => () => stopCamera(), [])

  const startCamera = async () => {
    uiSound('tap')
    setCamErr('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamErr('Бұл браузерде немесе құрылғыда камера қолжетімсіз. Төмендегі 6 таңбалы код өрісін қолдан!')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setCamOpen(true)
      setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          try { await videoRef.current.play() } catch { /* */ }
        }
        if ('BarcodeDetector' in window) {
          try {
            const det = new window.BarcodeDetector({ formats: ['qr_code'] })
            scanTimerRef.current = setInterval(async () => {
              if (!videoRef.current || videoRef.current.readyState < 2) return
              try {
                const codes = await det.detect(videoRef.current)
                if (codes?.[0]?.rawValue) {
                  const found = extractCodeFromInput(codes[0].rawValue)
                  if (found.length === 6) {
                    setCode(found)
                    chime('ok')
                    stopCamera()
                  }
                }
              } catch { /* */ }
            }, 450)
          } catch {
            setCamErr('Автоматты QR оқу қолжетімсіз — кодты қолмен енгізе аласың.')
          }
        } else {
          setCamErr('Камера ашылды, бірақ бұл браузерде автоматты QR тану жоқ. Тақтадағы 6 таңбалы кодты төменге жаз!')
        }
      }, 120)
    } catch {
      setCamErr('Камераға рұқсат берілмеді. Уайымдама — төмендегі өріске тақтадағы 6 таңбалы кодты қолмен жазып қосыла аласың!')
    }
  }

  const doJoin = async ({ joinCode, sessionId } = {}) => {
    if (!online) {
      setErr('Интернет байланысы жоқ. Қайта қосылған соң әрекетті қайтала.')
      return
    }
    setBusy(true); setErr('')
    uiSound('tap')
    try {
      const r = await liveApi('/api/live/join', {
        code: joinCode || extractCodeFromInput(code),
        sessionId: sessionId || undefined,
        deviceId: getDeviceId(),
      }, { profile })
      chime('ok')
      const sess = r.session
      location.hash = `/lessons/${sess.lessonId}/class/${sess.id}`
    } catch (e) {
      setErr(e.message || 'Сабаққа қосылу сәтсіз аяқталды.')
    }
    setBusy(false)
  }

  return (
    <div className="jlc">
      <style>{CSS}</style>

      <header className="jlc-head">
        <span className="jlc-tag"><QrCode size={15} /> Сыныпқа қосылу QR · Тірі сабақ</span>
        <h1>Тірі сабаққа қосылу</h1>
        <p>Мұғалім тақтада көрсеткен 6 таңбалы кодты енгіз немесе QR-кодты сканерле. QR ішінде құпиясөз бен жеке дерек сақталмайды.</p>
      </header>

      {!online && (
        <div role="alert" className="jlc-err warn">
          <WifiOff size={18} />
          <span>Қазір құрылғы офлайн күйде. Жаңа тірі сабаққа қосылу үшін желіге қосыл; бұрын ашылған сабақтағы жобаң құрылғыда сақталған.</span>
        </div>
      )}

      <section className="jlc-card">
        <form className="jlc-form" onSubmit={(e) => { e.preventDefault(); doJoin() }}>
          <label className="jlc-lbl" htmlFor="jlc-code-in">6 таңбалы сабақ коды (қолмен енгізу):</label>
          <div className="jlc-row">
            <input id="jlc-code-in" className="jlc-in" value={code} maxLength={64}
              placeholder="Мысалы: 8A4K2P"
              onChange={e => setCode(extractCodeFromInput(e.target.value))}
              autoComplete="off" spellCheck={false} />
            <button type="submit" className="jlc-btn pri" disabled={busy || extractCodeFromInput(code).length < 4}>
              Қосылу<ArrowRight size={17} />
            </button>
          </div>
        </form>

        {/* Алдын ала шақыру ақпараты */}
        {lookup && (
          <div role="status" className="jlc-preview">
            <CheckCircle2 size={20} />
            <div>
              <b>{lookup.lessonCode} · {lookup.lessonTitle}</b>
              <small>{lookup.className} · Код: <code>{lookup.code}</code> · Күйі: {lookup.status === 'active' ? 'Сабақ жүріп жатыр' : lookup.status === 'waiting' ? 'Күту режимі' : lookup.status === 'paused' ? 'Кідіртілді' : 'Аяқталды'}</small>
            </div>
          </div>
        )}

        {err && (
          <div role="alert" className="jlc-err">
            <ShieldAlert size={18} />
            <span>{err}</span>
          </div>
        )}

        {/* Камерамен QR сканерлеу (тек оқушы басқанда ғана рұқсат сұрайды!) */}
        <div className="jlc-cam-wrap">
          <div className="jlc-cam-bar">
            {!camOpen ? (
              <button type="button" className="jlc-btn" onClick={startCamera}>
                <Camera size={16} />Камерамен QR сканерлеу
              </button>
            ) : (
              <button type="button" className="jlc-btn warn" onClick={stopCamera}>
                <CameraOff size={16} />Камераны жабу
              </button>
            )}
            <small>Камера тек QR-кодты оқу үшін сұралады; фото не бейне сақталмайды.</small>
          </div>

          {camErr && <div role="status" className="jlc-cam-note">💡 {camErr}</div>}

          {camOpen && (
            <div className="jlc-cam-box">
              <video ref={videoRef} playsInline muted className="jlc-cam-vid" />
              <div className="jlc-cam-frame" aria-hidden="true" />
            </div>
          )}
        </div>
      </section>

      {/* Оқушының сыныбындағы ашық тірі сабақтар тізімі */}
      <section className="jlc-card">
        <div className="jlc-lh">
          <h2>Сенің сыныбыңдағы тірі сабақтар</h2>
          <button type="button" className="jlc-btn sm" onClick={loadMyLiveSessions}><RefreshCw size={14} />Жаңарту</button>
        </div>
        {activeList.length === 0 ? (
          <p className="jlc-empty">Қазір сыныбыңда ашық тірі сабақ жоқ. Мұғалім сабақты бастағанда осы жерде пайда болады немесе код арқылы қосыла аласың.</p>
        ) : (
          <div className="jlc-list">
            {activeList.map(sess => (
              <div key={sess.id} className="jlc-item">
                <div>
                  <span className="jlc-pill">{sess.className} · {sess.lessonCode}</span>
                  <b>{sess.lessonTitle}</b>
                  <small>{sess.status === 'active' ? `Белсенді (${sess.stageIdx + 1}/${sess.totalStages}-кезең)` : sess.status === 'waiting' ? 'Күту режимі' : sess.status === 'paused' ? 'Уақытша кідіртілді' : 'Аяқталды (қайталау ашық)'}</small>
                </div>
                <button type="button" className="jlc-btn pri" disabled={busy}
                  onClick={() => doJoin({ sessionId: sess.id })}>
                  <Play size={15} />Сабаққа кіру
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

const CSS = `
.jlc { max-width: 720px; margin: 0 auto; display: grid; gap: 16px; padding-bottom: 40px; }
.jlc-head { padding: 20px 22px; border-radius: 24px; background: linear-gradient(135deg, #e0f2fe 0%, #ffffff 65%, #ecfdf5 100%); border: 1.5px solid #bae6fd; }
.jlc-tag { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px; background: #0284c7; color: #fff; font-size: 12px; font-weight: 800; margin-bottom: 8px; }
.jlc-head h1 { margin: 0; font-size: 26px; font-weight: 900; color: #0f172a; }
.jlc-head p { margin: 6px 0 0; font-size: 14.5px; color: #475569; line-height: 1.45; }

.jlc-card { padding: 18px 20px; border-radius: 22px; background: #fff; border: 1.5px solid #dbeafe; display: grid; gap: 14px; }
.jlc-form { display: grid; gap: 8px; }
.jlc-lbl { font-size: 14px; font-weight: 800; color: #0f172a; }
.jlc-row { display: flex; gap: 10px; flex-wrap: wrap; }
.jlc-in { flex: 1; min-width: 190px; min-height: 48px; padding: 10px 16px; border-radius: 14px; border: 2px solid #cbd5e1; font-family: ui-monospace, Consolas, monospace; font-size: 22px; font-weight: 900; letter-spacing: .16em; text-transform: uppercase; color: #0f172a; }
.jlc-in:focus { outline: none; border-color: #0284c7; box-shadow: 0 0 0 3px rgba(2,132,199,.18); }

.jlc-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 8px 18px; border-radius: 13px; border: 1.5px solid #cbd5e1; background: #fff; color: #0f172a; font-size: 14px; font-weight: 800; cursor: pointer; }
.jlc-btn.sm { min-height: 34px; padding: 5px 12px; font-size: 12.5px; }
.jlc-btn.pri { background: #0284c7; border-color: #0284c7; color: #fff; }
.jlc-btn.warn { background: #f59e0b; border-color: #f59e0b; color: #fff; }
.jlc-btn:disabled { opacity: .5; cursor: not-allowed; }

.jlc-preview { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; background: #ecfdf5; border: 1.5px solid #6ee7b7; color: #065f46; }
.jlc-preview b { display: block; font-size: 15px; }
.jlc-preview small { font-size: 13px; color: #047857; }
.jlc-err { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; background: #fef2f2; border: 1.5px solid #fca5a5; color: #991b1b; font-size: 14px; font-weight: 700; }
.jlc-err.warn { background: #fffbeb; border-color: #fcd34d; color: #92400e; }

.jlc-cam-wrap { display: grid; gap: 10px; padding-top: 10px; border-top: 1px solid #e2e8f0; }
.jlc-cam-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.jlc-cam-bar small { font-size: 12.5px; color: #64748b; }
.jlc-cam-note { padding: 10px 12px; border-radius: 12px; background: #f0f9ff; border: 1px solid #bae6fd; font-size: 13px; color: #0369a1; font-weight: 600; }
.jlc-cam-box { position: relative; border-radius: 16px; overflow: hidden; background: #0f172a; aspect-ratio: 4 / 3; max-height: 280px; }
.jlc-cam-vid { width: 100%; height: 100%; object-fit: cover; display: block; }
.jlc-cam-frame { position: absolute; inset: 20% 25%; border: 3px solid #38bdf8; border-radius: 16px; box-shadow: 0 0 0 999px rgba(15,23,42,.35); }

.jlc-lh { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.jlc-lh h2 { margin: 0; font-size: 18px; font-weight: 900; color: #0f172a; }
.jlc-empty { margin: 0; font-size: 14px; color: #64748b; }
.jlc-list { display: grid; gap: 10px; }
.jlc-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border-radius: 16px; background: #f8fafc; border: 1.5px solid #e2e8f0; }
.jlc-item b { display: block; font-size: 15.5px; color: #0f172a; margin: 3px 0; }
.jlc-item small { font-size: 12.5px; color: #475569; }
.jlc-pill { display: inline-block; font-size: 11.5px; font-weight: 800; color: #0369a1; background: #e0f2fe; padding: 2px 9px; border-radius: 999px; }
`
