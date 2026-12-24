// Дауыс: 0) алдын ала жазылған файлдар  1) Gemini TTS (сервер арқылы, кэштеледі, ұзын мәтін — бөліктермен)  2) браузердің дауысы (қазақ → түрік → орыс)
// Сонымен бірге: микрофоннан жазу (MediaRecorder + нақты уақыттағы толқын мен акустика) және браузерде сөзді тану.

import { aiStatus, API_BASE } from './api'

let current = null
let enabled = true
let speakingNow = false
// Әр speak() шақыруына жаңа нөмір беріледі. Кешігіп келген дыбыс (басқа бетке өтіп кеткенде,
// не жаңа сөз басталғанда) ойнатылмайды — дауыстар бір-бірінің үстіне ЕШҚАШАН түспейді.
let gen = 0
const pendings = new Set() // ағымдағы TTS сұраныстары (тоқтатуға болады)
// Gemini 3.8 Flash TTS қазақша сапалы дыбысты жасап үлгеруі үшін жеткілікті күту уақыты
const DEADLINE_MS = 18000
// Бір рет алынған дауыс жадта сақталады: қайталанған фраза бірден ойнайды
const memo = new Map()
const MEMO_MAX = 60
// Егер браузер алғашқы басуға дейін autoplay-ді бұғаттаса — бірінші түртуде бір рет таза ойнатамыз
let pendingAutoplay = null

// 0..1 — кейіпкердің аузы осыған қарай ашылады (AudioContext-сіз таза әрі іркіліссіз)
export function getVoiceLevel(t = performance.now()) {
  if (!speakingNow) return 0
  return 0.34 + 0.38 * Math.abs(Math.sin(t / 85)) * Math.abs(Math.sin(t / 210))
}
export const isSpeaking = () => speakingNow
const listeners = new Set()
export const onSpeaking = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
const emit = (v) => { speakingNow = v; listeners.forEach(f => f(v)) }

export function setVoiceEnabled(v) { enabled = v; if (!v) stopSpeaking() }

export function stopSpeaking() {
  gen++
  pendingAutoplay = null
  pendings.forEach(c => { try { c.abort() } catch { /* */ } }); pendings.clear()
  if (current) { try { current.pause(); current.removeAttribute('src'); current.load() } catch { /* */ } current = null }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) { try { speechSynthesis.cancel() } catch { /* */ } }
  emit(false)
}
// Қосымша фонға кеткенде немесе басқа бетке ауысқанда ескі дауыс бірден тоқтайды (үстіне түспейді)
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeaking() })
}
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => stopSpeaking())
  const unlock = (ev) => {
    if (!pendingAutoplay) return
    // Егер қолданушы батырманы басса, батырманың өз дыбысы басталуы мүмкін — тек бос жерді не кез келген түртуді 60мс тексереміз
    const item = pendingAutoplay
    pendingAutoplay = null
    if (ev?.target?.closest?.('button, a')) return
    speak(item.text, { voice: item.voice, force: true })
  }
  window.addEventListener('pointerdown', unlock, { passive: true })
}

// ---------- Алдын ала жазылған дауыстар (public/voice) ----------
// Тұрақты фразалар серверсіз, бірден және интернетсіз ойнайды (tools/gen-voice.mjs жасайды)
const STATIC_BASE = (import.meta.env?.BASE_URL || '/') + 'voice/'
let staticIdx = null
function loadStatic() {
  if (!staticIdx) staticIdx = fetch(STATIC_BASE + 'index.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}))
  return staticIdx
}
if (typeof window !== 'undefined') setTimeout(loadStatic, 0)

// Дауысты алдын ала дайындау (ойнатпай): жиі айтылатын фразалар бірден шығуы үшін
export async function prewarm(text, voice = 'Kore') {
  const t = clean(text).slice(0, 600)
  if (!t || memo.has(voice + '|' + t)) return
  try { await fetchUrl(t, voice) } catch { /* желі жоқ */ }
}
function remember(key, blob) {
  if (memo.size >= MEMO_MAX) { const [k, v] = memo.entries().next().value; URL.revokeObjectURL(v); memo.delete(k) }
  memo.set(key, URL.createObjectURL(blob))
}

const clean = (t) => String(t).replace(/[*_#`>]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim()

// Бір бөліктің дыбыс URL-ы: жад → алдын ала жазылған файл → тікелей сервер TTS (Gemini 3.8 Flash TTS)
async function fetchUrl(t, voice, signal) {
  const key = voice + '|' + t
  if (memo.has(key)) return memo.get(key)
  const idx = await loadStatic()
  if (idx[key]) return STATIC_BASE + idx[key]
  const r = await fetch(API_BASE + '/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t, voice }), signal })
  if (!r.ok) throw new Error('tts')
  remember(key, await r.blob())
  return memo.get(key)
}
// Ұзын жауапты сөйлемдер бойынша бөлеміз: алғашқы бөлік тез дайын болады, қалғандары ойнап жатқанда жүктеледі
const CHUNK = 220
export function splitChunks(t) {
  const parts = t.match(/[^.!?…]+[.!?…]+["»)]*\s*|[^.!?…]+$/g) || [t]
  const out = []
  let cur = ''
  for (const p of parts.map(x => x.trim()).filter(Boolean)) {
    if ((cur + ' ' + p).trim().length <= CHUNK || !cur) cur = (cur + ' ' + p).trim()
    else { out.push(cur); cur = p }
    while (cur.length > CHUNK * 1.6) { const cut = cur.lastIndexOf(' ', CHUNK) > 60 ? cur.lastIndexOf(' ', CHUNK) : CHUNK; out.push(cur.slice(0, cut).trim()); cur = cur.slice(cut).trim() }
  }
  if (cur) out.push(cur)
  return out
}
const caption = (text) => { if (text && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sezim:caption', { detail: { text } })) }
function track(ctrl) { pendings.add(ctrl); return () => pendings.delete(ctrl) }
// Бір бөлікті ойнату: тікелей Audio арқылы (AudioContext-сіз, қателіксіз әрі таза)
function playUrl(url, my) {
  return new Promise((resolve, reject) => {
    if (my !== gen) return reject(new Error('stopped'))
    const audio = new Audio(url)
    audio.preload = 'auto'
    current = audio
    audio.onended = () => { if (current === audio) current = null; resolve() }
    audio.onerror = () => { if (current === audio) current = null; reject(new Error('audio')) }
    const p = audio.play()
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (current === audio) current = null
        reject(err)
      })
    }
  })
}

/**
 * Жалғыз дауыс кезегі: жаңа speak() алдыңғысын бірден тоқтатады (gen белгісі),
 * кешіккен бөліктер ойнатылмайды, орысша бұрмаланған браузер дауысына ЕШҚАШАН түспейді.
 */
export async function speak(text, { voice = 'Sulafat', force = false } = {}) {
  const t = clean(text).slice(0, 2400)
  if (!t) return
  if (!enabled && !force) { caption(t.slice(0, 600)); return }
  stopSpeaking() // алдыңғы дауысты және оның күтіліп тұрған сұраныстарын тоқтатады
  const my = gen
  const chunks = splitChunks(t)
  emit(true)
  const get = (i) => {
    const ctrl = new AbortController(), done = track(ctrl)
    const p = fetchUrl(chunks[i], voice, ctrl.signal).finally(done)
    p.catch(() => {})
    return { p, ctrl }
  }
  let i = 0
  try {
    const first = get(0)
    const timer = setTimeout(() => first.ctrl.abort(), DEADLINE_MS)
    let url
    try { url = await first.p } finally { clearTimeout(timer) }
    let next = chunks.length > 1 ? get(1) : null
    for (i = 0; i < chunks.length; i++) {
      if (my !== gen) return
      caption(chunks[i])
      await playUrl(url, my)
      if (i + 1 >= chunks.length) break
      url = await next.p
      next = i + 2 < chunks.length ? get(i + 2) : null
    }
    if (my === gen) { current = null; emit(false) }
  } catch (err) {
    if (my !== gen) return
    // Браузер autoplay-ді бұғаттаса — келесі бос басуда таза ойнауға сақтаймыз (орысша дауысқа түспейді!)
    if (err?.name === 'NotAllowedError') {
      pendingAutoplay = { text: t, voice }
      caption(t.slice(0, 600))
      emit(false)
      return
    }
    // Тек нақты қазақша (kk) жүйелік дауыс бар болса ғана офлайн резервке өтеміз; әйтпесе тек таза субтитр
    browserSpeakKazakhOnly(chunks.slice(i).join(' '), my)
  }
}

function pickKazakhVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const vs = speechSynthesis.getVoices()
  return vs.find(v => /^kk/i.test(v.lang)) || null
}
function browserSpeakKazakhOnly(t, my = gen) {
  caption(t.slice(0, 600))
  const v = pickKazakhVoice()
  if (!v || my !== gen) return emit(false)
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(t)
  u.voice = v; u.lang = v.lang
  u.rate = 0.98; u.pitch = 1.05
  u.onend = () => { if (my === gen) emit(false) }
  u.onerror = () => { if (my === gen) emit(false) }
  speechSynthesis.speak(u)
}

// ---------- Микрофон + нақты уақыттағы толқын мен акустикалық талдау ----------
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => window.MediaRecorder?.isTypeSupported?.(m)) || ''
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
  const chunks = []
  const startedAt = performance.now()
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)

  let actx = null, micAnalyser = null, timeData = null, freqData = null, sampler = null
  const rmsSamples = []
  const zcrSamples = []
  let voicedFrames = 0, totalFrames = 0

  try {
    actx = new (window.AudioContext || window.webkitAudioContext)()
    const source = actx.createMediaStreamSource(stream)
    micAnalyser = actx.createAnalyser()
    micAnalyser.fftSize = 256
    micAnalyser.smoothingTimeConstant = 0.75
    source.connect(micAnalyser)
    timeData = new Uint8Array(micAnalyser.fftSize)
    freqData = new Uint8Array(micAnalyser.frequencyBinCount)

    sampler = setInterval(() => {
      if (!micAnalyser) return
      micAnalyser.getByteTimeDomainData(timeData)
      let sumSq = 0, zc = 0
      for (let i = 0; i < timeData.length; i++) {
        const v = (timeData[i] - 128) / 128
        sumSq += v * v
        if (i > 0) {
          const prev = (timeData[i - 1] - 128) / 128
          if ((v >= 0 && prev < 0) || (v < 0 && prev >= 0)) zc++
        }
      }
      const rms = Math.sqrt(sumSq / timeData.length)
      totalFrames++
      if (rms > 0.025) {
        voicedFrames++
        rmsSamples.push(rms)
        zcrSamples.push(zc / timeData.length)
      }
    }, 80)
  } catch { /* AudioContext қолжетімсіз болса */ }

  const getBars = (count = 28) => {
    if (!micAnalyser || !freqData) return Array.from({ length: count }, () => 0.08)
    micAnalyser.getByteFrequencyData(freqData)
    const step = Math.max(1, Math.floor((freqData.length * 0.65) / count))
    return Array.from({ length: count }, (_, i) => {
      let s = 0
      for (let j = 0; j < step; j++) s += freqData[Math.min(freqData.length - 1, i * step + j)] || 0
      return Math.min(1, Math.max(0.06, (s / step) / 210))
    })
  }

  const summarizeAcoustics = (durSec) => {
    const avgRms = rmsSamples.length ? rmsSamples.reduce((a, b) => a + b, 0) / rmsSamples.length : 0
    const maxRms = rmsSamples.length ? Math.max(...rmsSamples) : 0
    const avgZcr = zcrSamples.length ? zcrSamples.reduce((a, b) => a + b, 0) / zcrSamples.length : 0
    const voiceRatio = totalFrames ? voicedFrames / totalFrames : 0

    let energyLabel = 'орташа қаттылық'
    if (avgRms > 0.14 || maxRms > 0.28) energyLabel = 'жоғары қарқынды (екпінді)'
    else if (avgRms < 0.055) energyLabel = 'бәсең, жұмсақ'

    let paceLabel = 'бірқалыпты қарқын'
    if (voiceRatio > 0.72) paceLabel = 'жиі, үзіліссіз сөйлеу'
    else if (voiceRatio < 0.35) paceLabel = 'кідірістері көп, баяу қарқын'

    let pitchLabel = 'қалыпты тембр'
    if (avgZcr > 0.14) pitchLabel = 'жоғарырақ жиілік'
    else if (avgZcr > 0 && avgZcr < 0.065) pitchLabel = 'төменгі салмақты тембр'

    let toneHint = 'calm'
    if (avgRms > 0.15 && avgZcr > 0.12) toneHint = 'surprise'
    else if (avgRms > 0.16 && voiceRatio > 0.65) toneHint = 'anger'
    else if (avgRms > 0.10 && voiceRatio > 0.55) toneHint = 'joy'
    else if (avgRms < 0.055 && voiceRatio < 0.42) toneHint = 'sadness'
    else if (voiceRatio > 0.68 && avgZcr > 0.11) toneHint = 'anxiety'

    return {
      durationSec: Math.round(durSec * 10) / 10,
      avgRms: +avgRms.toFixed(3),
      voiceRatio: Math.round(voiceRatio * 100),
      toneHint,
      toneKk: `${energyLabel}, ${paceLabel}, ${pitchLabel} (белсенді дыбыс үлесі: ${Math.round(voiceRatio * 100)}%)`,
    }
  }

  const cleanupAudio = () => {
    clearInterval(sampler)
    try { actx?.close?.() } catch { /* */ }
  }

  rec.start()
  return {
    getBars,
    stop: () => new Promise(ok => {
      rec.onstop = () => {
        const durSec = (performance.now() - startedAt) / 1000
        const acoustics = summarizeAcoustics(durSec)
        cleanupAudio()
        stream.getTracks().forEach(t => t.stop())
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' })
        const fr = new FileReader()
        fr.onload = () => ok({ blob, dataUrl: fr.result, mime: blob.type, acoustics })
        fr.readAsDataURL(blob)
      }
      rec.stop()
    }),
    cancel: () => { cleanupAudio(); try { rec.stop() } catch { /* */ } stream.getTracks().forEach(t => t.stop()) },
  }
}

// Браузердің тікелей сөз тануы (Chrome/Edge/Android, қазақ тілін қолдайды)
export function browserRecognizer(onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SR) return null
  const r = new SR()
  r.lang = 'kk-KZ'; r.interimResults = true; r.continuous = true
  let finalText = ''
  r.onresult = (e) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '
      else interim += e.results[i][0].transcript
    }
    onText((finalText + interim).trim())
  }
  return r
}
