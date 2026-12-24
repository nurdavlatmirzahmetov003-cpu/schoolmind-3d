// 05-кезең: Ayala AI ішкі қолжетімді бейнеойнатқышы (6 сабақ × 3:00, қазақша дыбыс + WebVTT субтитр + тараулар + транскрипт + офлайн/қате қалпына келтіру).
// Тірі сабақ ашылғанда дыбыс пен бейне ЕШҚАШАН өздігінен (autoplay) қосылмайды!
import { useEffect, useRef, useState } from 'react'
import {
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Subtitles,
  Maximize2, Minimize2, FileText, Info, RefreshCw, AlertTriangle, ArrowLeft
} from 'lucide-react'
import { speak } from '../lib/voice'
import { uiSound } from '../lib/fx'

const CHAPTERS_DEFAULT = [
  { index: 0, start: 0, end: 30, timeLabel: '0:00', label: 'Кіріспе және сұрақ' },
  { index: 1, start: 30, end: 85, timeLabel: '0:30', label: 'Негізгі түсіндіру' },
  { index: 2, start: 85, end: 145, timeLabel: '1:25', label: 'Жағдаят және болжам' },
  { index: 3, start: 145, end: 180, timeLabel: '2:25', label: 'Қорытынды және практика' },
]

function parseVtt(raw) {
  const cues = []
  const blocks = String(raw || '').replace(/\r\n/g, '\n').split(/\n\n+/)
  const toSec = (ts) => {
    const m = ts.trim().match(/(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/)
    if (!m) return 0
    return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000
  }
  for (const blk of blocks) {
    const lines = blk.split('\n').map(l => l.trim()).filter(Boolean)
    const timeIdx = lines.findIndex(l => l.includes('-->'))
    if (timeIdx === -1) continue
    const [a, b] = lines[timeIdx].split('-->')
    const text = lines.slice(timeIdx + 1).join(' ').trim()
    if (text) cues.push({ start: toSec(a), end: toSec(b), text })
  }
  return cues
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

let _manifestPromise = null
function loadManifest() {
  if (!_manifestPromise) {
    _manifestPromise = fetch('/videos/manifest.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
  }
  return _manifestPromise
}

export default function LessonVideoPlayer({ plan, onReturnToLesson }) {
  const lid = plan.lessonId
  const videoRef = useRef(null)
  const wrapRef = useRef(null)

  const [meta, setMeta] = useState(null)
  const [cues, setCues] = useState([])
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [captionsOn, setCaptionsOn] = useState(true)
  const [rate, setRate] = useState(1)
  const [curTime, setCurTime] = useState(0)
  const [duration, setDuration] = useState(180)
  const [isFs, setIsFs] = useState(false)
  const [mediaErr, setMediaErr] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [showTranscript, setShowTranscript] = useState(true)
  const [showProvenance, setShowProvenance] = useState(false)

  const videoSrc = meta?.videoSrc || `/videos/${lid}.mp4`
  const posterSrc = meta?.posterSrc || `/videos/${lid}.jpg`
  const captionsSrc = meta?.captionsSrc || `/videos/${lid}.kk.vtt`
  const chapters = meta?.chapters?.length ? meta.chapters : CHAPTERS_DEFAULT
  const transcriptRows = meta?.transcript?.length
    ? meta.transcript
    : (plan.media?.transcript || []).map((t, i) => ({ id: `t-${i}`, time: fmtTime(i * 45), startSec: i * 45, heading: `${i + 1}-бөлім`, text: t }))

  useEffect(() => {
    let alive = true
    setMediaErr(false)
    setPlaying(false)
    setCurTime(0)
    loadManifest().then(m => {
      if (alive && m?.videos?.[lid]) setMeta(m.videos[lid])
    })
    fetch(`/videos/${lid}.kk.vtt`)
      .then(r => (r.ok ? r.text() : ''))
      .then(txt => { if (alive) setCues(parseVtt(txt)) })
      .catch(() => { if (alive) setCues([]) })
    return () => { alive = false }
  }, [lid])

  useEffect(() => {
    const onFs = () => setIsFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  // Sync native <track> mode with captionsOn
  useEffect(() => {
    const v = videoRef.current
    if (!v || !v.textTracks) return
    for (let i = 0; i < v.textTracks.length; i++) {
      v.textTracks[i].mode = captionsOn ? 'hidden' : 'disabled'
    }
  }, [captionsOn, reloadNonce])

  const togglePlay = async () => {
    const v = videoRef.current
    if (!v || mediaErr) return
    uiSound('tap')
    if (v.paused) {
      try {
        await v.play()
        setPlaying(true)
      } catch {
        setMediaErr(true)
      }
    } else {
      v.pause()
      setPlaying(false)
    }
  }

  const seekTo = (sec) => {
    const v = videoRef.current
    const target = Math.max(0, Math.min(duration || 180, sec))
    if (v) v.currentTime = target
    setCurTime(target)
  }

  const seekBy = (delta) => {
    uiSound('tap')
    seekTo((videoRef.current?.currentTime ?? curTime) + delta)
  }

  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    uiSound('tap')
    v.muted = !v.muted
    setMuted(v.muted)
  }

  const cycleRate = () => {
    uiSound('tap')
    const rates = [0.75, 1, 1.25]
    const next = rates[(rates.indexOf(rate) + 1) % rates.length]
    setRate(next)
    if (videoRef.current) videoRef.current.playbackRate = next
  }

  const toggleFullscreen = async () => {
    uiSound('tap')
    const el = wrapRef.current
    if (!el) return
    try {
      if (!document.fullscreenElement) await el.requestFullscreen?.()
      else await document.exitFullscreen?.()
    } catch {}
  }

  const retryMedia = () => {
    uiSound('tap')
    setMediaErr(false)
    setReloadNonce(n => n + 1)
    setTimeout(() => { videoRef.current?.load() }, 40)
  }

  const onKeyDown = (e) => {
    if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
    const k = e.key.toLowerCase()
    if (k === ' ' || k === 'k') { e.preventDefault(); togglePlay() }
    else if (k === 'arrowleft' || k === 'j') { e.preventDefault(); seekBy(-10) }
    else if (k === 'arrowright' || k === 'l') { e.preventDefault(); seekBy(10) }
    else if (k === 'm') { e.preventDefault(); toggleMute() }
    else if (k === 'c') { e.preventDefault(); setCaptionsOn(v => !v) }
    else if (k === 'f') { e.preventDefault(); toggleFullscreen() }
    else if (k === 'escape' && document.fullscreenElement) { document.exitFullscreen?.() }
  }

  const activeCue = cues.find(c => curTime >= c.start && curTime <= c.end)
    || cues.find(c => curTime >= c.start - 0.9 && curTime <= c.end)
    || (curTime === 0 && cues[0] ? cues[0] : null)

  const activeChapter = [...chapters].reverse().find(c => curTime >= c.start) || chapters[0]

  return (
    <div ref={wrapRef} className={`lvp ${isFs ? 'is-fs' : ''}`} tabIndex={0} onKeyDown={onKeyDown}
      role="region" aria-label={`Бейнесабақ: ${meta?.title || plan.media?.title || plan.topic}`}>
      <style>{CSS}</style>

      {/* Жоғарғы тақырып және толық экраннан шығу / сабаққа оралу жолағы */}
      <div className="lvp-head">
        <div>
          <span className="lvp-badge">🎬 3:00 · 16:9 · Қазақша дыбыс + WebVTT субтитр</span>
          <h3>{plan.code} · {meta?.title || plan.media?.title || plan.topic}</h3>
        </div>
        <div className="lvp-hacts">
          {isFs && (
            <button type="button" className="lvp-btn pri" onClick={toggleFullscreen}>
              <ArrowLeft size={15} />Сабаққа оралу (Esc)
            </button>
          )}
          {!isFs && onReturnToLesson && (
            <button type="button" className="lvp-btn" onClick={onReturnToLesson}>
              <ArrowLeft size={15} />Сабаққа оралу
            </button>
          )}
          <button type="button" className={`lvp-btn ${showProvenance ? 'on' : ''}`}
            onClick={() => setShowProvenance(v => !v)} aria-expanded={showProvenance}>
            <Info size={15} />Медиа дереккөзі
          </button>
        </div>
      </div>

      {/* 16:9 Бейне экраны + Постер + Қате қалпына келтіру */}
      <div className="lvp-stage">
        {!mediaErr ? (
          <video
            key={`${lid}-${reloadNonce}`}
            ref={videoRef}
            className="lvp-video"
            poster={posterSrc}
            preload="metadata"
            playsInline
            controls={false}
            onClick={togglePlay}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration
              if (Number.isFinite(d) && d > 0) setDuration(d)
            }}
            onTimeUpdate={(e) => setCurTime(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onError={() => { setPlaying(false); setMediaErr(true) }}
          >
            <source src={`${videoSrc}${reloadNonce ? `?r=${reloadNonce}` : ''}`} type="video/mp4"
              onError={() => { setPlaying(false); setMediaErr(true) }} />
            <track kind="captions" src={captionsSrc} srcLang="kk" label="Қазақша субтитр" default />
          </video>
        ) : (
          <div className="lvp-fallback" role="alert">
            <img src={posterSrc} alt={`${plan.code} бейнесабақ постері`} className="lvp-poster-img" />
            <div className="lvp-err-box">
              <AlertTriangle size={22} />
              <div>
                <b>Бейне файлды жүктеу сәтсіз аяқталды (желі немесе уақытша үзіліс)</b>
                <p>Уайымдама — постер, қазақша дыбыстап оқу және толық мәтіндік балама (транскрипт) төменде бірден қолжетімді!</p>
              </div>
              <div className="lvp-err-acts">
                <button type="button" className="lvp-btn pri" onClick={retryMedia}>
                  <RefreshCw size={15} />Қайта жүктеу
                </button>
                <button type="button" className="lvp-btn" onClick={() => speak(transcriptRows.map(r => r.text).join(' '), { force: true })}>
                  <Volume2 size={15} />Мәтінді тыңдау
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Бастапқы ойнату батырмасы (autoplay ЖОҚ — оқушы өзі басады) */}
        {!playing && !mediaErr && (
          <button type="button" className="lvp-bigplay" onClick={togglePlay} aria-label="Бейнесабақты ойнату">
            <Play size={34} />
          </button>
        )}

        {/* Синхрондалған қазақша субтитр жолағы (десктопта кадр астында) */}
        {captionsOn && activeCue && !mediaErr && (
          <div className="lvp-cc lvp-cc-desk" aria-live="polite">
            <span>{activeCue.text}</span>
          </div>
        )}
      </div>

      {/* Мобильді экранда субтитр бейнені жаппай, дәл астынан бөлек жолақта көрінеді */}
      {captionsOn && activeCue && !mediaErr && (
        <div className="lvp-cc-mob" aria-live="polite">
          <span>{activeCue.text}</span>
        </div>
      )}

      {/* Басқару панелі (пернетақта: Space/K, J/L, M, C, F) */}
      <div className="lvp-ctrl">
        <div className="lvp-prog-row">
          <span className="lvp-time">{fmtTime(curTime)}</span>
          <input type="range" className="lvp-range" min={0} max={duration || 180} step={0.5}
            value={Math.min(curTime, duration || 180)}
            aria-label="Бейне уақыт шкаласы"
            onChange={e => seekTo(Number(e.target.value))} />
          <span className="lvp-time">{fmtTime(duration || 180)}</span>
        </div>

        <div className="lvp-btns">
          <div className="lvp-grp">
            <button type="button" className="lvp-btn pri" onClick={togglePlay} aria-label={playing ? 'Кідірту' : 'Ойнату'}>
              {playing ? <><Pause size={16} />Кідірту</> : <><Play size={16} />Ойнату</>}
            </button>
            <button type="button" className="lvp-btn" onClick={() => seekBy(-10)} aria-label="10 секунд артқа">
              <RotateCcw size={15} />−10с
            </button>
            <button type="button" className="lvp-btn" onClick={() => seekBy(10)} aria-label="10 секунд алға">
              <RotateCw size={15} />+10с
            </button>
          </div>

          <div className="lvp-grp">
            <button type="button" className={`lvp-btn ${muted ? 'warn' : ''}`} onClick={toggleMute} aria-label={muted ? 'Дыбысты қосу' : 'Дыбысты өшіру'}>
              {muted ? <><VolumeX size={15} />Дыбыссыз</> : <><Volume2 size={15} />Дыбыс</>}
            </button>
            <button type="button" className={`lvp-btn ${captionsOn ? 'on' : ''}`} onClick={() => { uiSound('tap'); setCaptionsOn(v => !v) }}
              aria-pressed={captionsOn} aria-label="Қазақша субтитрді қосу немесе өшіру">
              <Subtitles size={15} />{captionsOn ? 'Субтитр: Қосулы' : 'Субтитр: Өшірулі'}
            </button>
            <button type="button" className="lvp-btn" onClick={cycleRate} aria-label="Ойнату жылдамдығы">
              {rate}×
            </button>
            <button type="button" className="lvp-btn" onClick={toggleFullscreen} aria-label={isFs ? 'Толық экраннан шығу' : 'Толық экран'}>
              {isFs ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </div>

        {/* 4 бекітілген тарау маркері: 0:00, 0:30, 1:25, 2:25 */}
        <div className="lvp-chaps" role="group" aria-label="Бейне тараулары">
          {chapters.map(ch => (
            <button key={ch.timeLabel} type="button"
              className={`lvp-chap ${activeChapter?.index === ch.index ? 'on' : ''}`}
              onClick={() => { uiSound('tap'); seekTo(ch.start) }}>
              <b>{ch.timeLabel}</b>
              <span>{ch.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Медиа шығу тегі (Provenance) */}
      {showProvenance && (
        <div className="lvp-prov">
          <b>Медиа шығу тегі және техникалық деректер:</b>
          <ul>
            <li><b>Пішім:</b> {meta?.resolution || '1280×720'} (16:9), H.264 + AAC, ұзақтығы 3:00 ({meta?.sizeBytes ? `${(meta.sizeBytes / 1048576).toFixed(2)} МБ` : 'жергілікті MP4'})</li>
            <li><b>Қазақша дыбыстау:</b> {meta?.provenance?.voiceSource || 'Gemini 3.8 Flash TTS (kk-KZ)'}</li>
            <li><b>Бейнеқатар:</b> {meta?.provenance?.visualSource || 'Ayala AI оқу анимациясы және қазақша типографика'}</li>
            <li><b>Субтитр:</b> WebVTT (<code>{captionsSrc}</code>) · Оқушы деректері қолданылмаған.</li>
          </ul>
        </div>
      )}

      {/* Мәтіндік балама (Транскрипт) — бейне баяу болса да бірден ашылады! */}
      <div className="lvp-tr-wrap">
        <div className="lvp-tr-bar">
          <button type="button" className={`lvp-btn ${showTranscript ? 'on' : ''}`} onClick={() => setShowTranscript(v => !v)}>
            <FileText size={15} />{showTranscript ? 'Толық транскриптті жасыру' : 'Толық транскриптті ашу'}
          </button>
          <button type="button" className="lvp-btn" onClick={() => speak(transcriptRows.map(r => r.text).join(' '), { force: true })}>
            <Volume2 size={15} />Транскриптті тыңдау
          </button>
          <small className="lvp-kbd">Пернелер: Space — ойнату, ←/→ — 10с, C — субтитр, M — дыбыс, F — толық экран</small>
        </div>

        {showTranscript && (
          <ol className="lvp-tr-list" aria-label="Толық қазақша транскрипт">
            {transcriptRows.map((row, idx) => {
              const isNow = curTime >= (row.startSec ?? -1) && curTime < (row.endSec ?? (row.startSec ?? 0) + 15)
              return (
                <li key={row.id || idx} className={isNow ? 'cur' : ''}>
                  <button type="button" className="lvp-tr-time" onClick={() => seekTo(row.startSec ?? 0)}>
                    {row.time}
                  </button>
                  <div>
                    {row.heading && <b>{row.heading}: </b>}
                    <span>{row.text}</span>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </div>
  )
}

const CSS = `
.lvp { display: grid; gap: 12px; padding: 14px; border-radius: 20px; background: #fff; border: 1.5px solid #dbeafe; outline: none; }
.lvp:focus-visible { box-shadow: 0 0 0 3px rgba(14,165,233,.35); }
.lvp.is-fs { background: #0f172a; color: #f8fafc; padding: 18px; overflow-y: auto; border-radius: 0; }
.lvp-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.lvp-badge { display: inline-block; font-size: 12px; font-weight: 800; color: #0369a1; background: #e0f2fe; padding: 3px 10px; border-radius: 999px; margin-bottom: 4px; }
.lvp-head h3 { margin: 0; font-size: 18px; color: #0f172a; }
.lvp.is-fs .lvp-head h3 { color: #f8fafc; }
.lvp-hacts { display: flex; gap: 8px; flex-wrap: wrap; }

.lvp-stage { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: 16px; overflow: hidden; background: #0f172a; border: 1.5px solid #cbd5e1; }
.lvp-video { width: 100%; height: 100%; object-fit: contain; display: block; cursor: pointer; background: #0f172a; }
.lvp-bigplay { position: absolute; inset: 0; margin: auto; width: 74px; height: 74px; border-radius: 999px; border: 3px solid #fff; background: rgba(14,165,233,.92); color: #fff; display: grid; place-items: center; cursor: pointer; box-shadow: 0 12px 28px rgba(15,23,42,.35); transition: transform .15s; }
.lvp-bigplay:hover { transform: scale(1.07); }
.lvp-cc { position: absolute; left: 16px; right: 16px; bottom: 14px; display: flex; justify-content: center; pointer-events: none; }
.lvp-cc span { background: rgba(15,23,42,.88); color: #f8fafc; padding: 6px 14px; border-radius: 10px; font-size: 14px; font-weight: 700; line-height: 1.4; text-align: center; max-width: 92%; }
.lvp-cc-mob { display: none; }
@media (max-width: 680px) {
  .lvp-cc-desk { display: none; }
  .lvp-cc-mob { display: block; background: #0f172a; color: #f8fafc; padding: 8px 12px; border-radius: 12px; font-size: 13px; font-weight: 700; line-height: 1.4; text-align: center; }
}

.lvp-fallback { position: relative; width: 100%; height: 100%; display: grid; place-items: center; }
.lvp-poster-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .35; }
.lvp-err-box { position: relative; z-index: 2; max-width: 520px; margin: 14px; padding: 16px; border-radius: 16px; background: rgba(255,255,255,.96); color: #0f172a; display: grid; gap: 10px; border: 2px solid #f59e0b; }
.lvp-err-box p { margin: 4px 0 0; font-size: 13.5px; color: #334155; }
.lvp-err-acts { display: flex; gap: 8px; flex-wrap: wrap; }

.lvp-ctrl { display: grid; gap: 10px; padding: 10px 12px; border-radius: 14px; background: #f8fafc; border: 1px solid #e2e8f0; }
.lvp.is-fs .lvp-ctrl { background: #1e293b; border-color: #334155; }
.lvp-prog-row { display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; gap: 8px; }
.lvp-time { font-family: ui-monospace, Consolas, monospace; font-size: 13px; font-weight: 800; color: #334155; text-align: center; }
.lvp.is-fs .lvp-time { color: #e2e8f0; }
.lvp-range { width: 100%; accent-color: #0284c7; cursor: pointer; }
.lvp-btns { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.lvp-grp { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

.lvp-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 6px 12px; border-radius: 10px; border: 1.5px solid #cbd5e1; background: #fff; color: #0f172a; font-size: 13px; font-weight: 700; cursor: pointer; }
.lvp-btn.pri { background: #0284c7; border-color: #0284c7; color: #fff; }
.lvp-btn.on { background: #e0f2fe; border-color: #0284c7; color: #0369a1; }
.lvp-btn.warn { background: #fef3c7; border-color: #f59e0b; color: #92400e; }

.lvp-chaps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
@media (max-width: 680px) { .lvp-chaps { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.lvp-chap { display: grid; gap: 2px; text-align: left; padding: 7px 10px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; cursor: pointer; }
.lvp-chap b { font-size: 12px; color: #0284c7; font-family: ui-monospace, Consolas, monospace; }
.lvp-chap span { font-size: 12px; font-weight: 700; color: #334155; }
.lvp-chap.on { border-color: #0284c7; background: #e0f2fe; }

.lvp-prov { padding: 12px 14px; border-radius: 14px; background: #f0f9ff; border: 1px solid #bae6fd; font-size: 13px; color: #0f172a; }
.lvp-prov ul { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 4px; }

.lvp-tr-wrap { display: grid; gap: 8px; }
.lvp-tr-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.lvp-kbd { font-size: 12px; color: #64748b; }
.lvp-tr-list { margin: 0; padding: 10px 12px; list-style: none; border-radius: 14px; background: #f8fafc; border: 1px solid #e2e8f0; display: grid; gap: 8px; max-height: 240px; overflow-y: auto; }
.lvp-tr-list li { display: grid; grid-template-columns: 52px 1fr; gap: 8px; align-items: start; font-size: 13.5px; line-height: 1.45; padding: 6px 8px; border-radius: 10px; color: #1e293b; }
.lvp-tr-list li.cur { background: #e0f2fe; }
.lvp-tr-time { border: 1px solid #bae6fd; background: #fff; color: #0369a1; font-family: ui-monospace, Consolas, monospace; font-size: 12px; font-weight: 800; border-radius: 8px; padding: 3px 6px; cursor: pointer; }
`
