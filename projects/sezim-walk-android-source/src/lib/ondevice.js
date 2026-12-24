// Құрылғыда жұмыс істейтін ЖИ модельдері (интернетке тек модельді бір рет жүктеу үшін шығады).
// Бет: @vladmandic/face-api (≈0,5 МБ) · Мәтін: multilingual GoEmotions ONNX (≈179 МБ) · Дауыс: wav2vec2 emotion ONNX (≈66 МБ)
import { EMO_KEYS } from './emotions'

const FACE_MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model/'
export const TEXT_MODEL = { id: 'jdp8/multilingual_go_emotions-ONNX', dtype: 'q8', mb: 179 }
export const VOICE_MODEL = { id: 'onnx-community/wav2vec2-emotion-recognition-ONNX', dtype: 'q4f16', mb: 66 }

// ---------- Белгілерді біздің 8 эмоцияға келтіру ----------
const FACE_MAP = { happy: 'joy', sad: 'sadness', angry: 'anger', fearful: 'fear', surprised: 'surprise', disgusted: 'disappointment', neutral: 'calm' }
const VOICE_MAP = { happy: 'joy', sad: 'sadness', angry: 'anger', fearful: 'fear', surprised: 'surprise', disgust: 'disappointment', calm: 'calm' }
const GO_MAP = {
  admiration: 'joy', amusement: 'joy', approval: 'joy', caring: 'calm', desire: 'joy', excitement: 'joy', gratitude: 'joy', joy: 'joy', love: 'joy', optimism: 'joy', pride: 'joy', relief: 'calm',
  anger: 'anger', annoyance: 'anger', disapproval: 'anger', disgust: 'anger',
  confusion: 'surprise', curiosity: 'surprise', realization: 'surprise', surprise: 'surprise',
  disappointment: 'disappointment', remorse: 'disappointment', embarrassment: 'disappointment',
  fear: 'fear', nervousness: 'anxiety', grief: 'sadness', sadness: 'sadness', neutral: 'calm',
}
const toDist = (pairs, map) => {
  const d = Object.fromEntries(EMO_KEYS.map(k => [k, 0]))
  for (const [label, score] of pairs) { const k = map[label]; if (k) d[k] += score }
  const sum = Object.values(d).reduce((a, b) => a + b, 0) || 1
  for (const k in d) d[k] /= sum
  return d
}
export const topOf = (dist) => {
  const e = Object.entries(dist).sort((a, b) => b[1] - a[1])
  return { emotion: e[0][0], confidence: Math.round(e[0][1] * 100), secondary: e[1][1] > 0.15 ? e[1][0] : null }
}

// ---------- БЕТ ----------
let faceapi, facePromise
export function loadFace() {
  if (facePromise) return facePromise
  facePromise = (async () => {
    faceapi = await import('@vladmandic/face-api')
    await faceapi.tf.setBackend('webgl').catch(() => faceapi.tf.setBackend('cpu'))
    await faceapi.tf.ready()
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODEL_URL),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(FACE_MODEL_URL),
      faceapi.nets.faceExpressionNet.loadFromUri(FACE_MODEL_URL),
    ])
    return faceapi
  })().catch(e => { facePromise = null; throw e })
  return facePromise
}
export async function detectFace(input) {
  const api = await loadFace()
  const r = await api.detectSingleFace(input, new api.TinyFaceDetectorOptions({ inputSize: 256, scoreThreshold: 0.45 })).withFaceLandmarks(true).withFaceExpressions()
  if (!r) return null
  const dist = toDist(Object.entries(r.expressions), FACE_MAP)
  return { box: r.detection.box, score: r.detection.score, points: r.landmarks.positions, dist, raw: r.expressions }
}

// ---------- Transformers.js (мәтін, дауыс) ----------
let tfjs
async function hf() {
  if (tfjs) return tfjs
  tfjs = await import('@huggingface/transformers')
  tfjs.env.allowLocalModels = false
  return tfjs
}
const pipes = {}
export async function isCached(model) {
  try {
    const c = await caches.open('transformers-cache')
    const keys = await c.keys()
    return keys.some(k => k.url.includes(model.id) && k.url.endsWith('.onnx'))
  } catch { return false }
}
async function getPipe(task, model, onProgress) {
  if (pipes[model.id]) return pipes[model.id]
  const { pipeline } = await hf()
  const files = {}
  pipes[model.id] = pipeline(task, model.id, {
    dtype: model.dtype,
    device: 'wasm',
    progress_callback: (p) => {
      if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total]; const L = Object.values(files).reduce((a, [l]) => a + l, 0), T = Object.values(files).reduce((a, [, t]) => a + t, 0); onProgress?.(Math.round((L / T) * 100)) }
      if (p.status === 'ready') onProgress?.(100)
    },
  }).catch(e => { delete pipes[model.id]; throw e })
  return pipes[model.id]
}
export const loadTextModel = (onProgress) => getPipe('text-classification', TEXT_MODEL, onProgress)
export const loadVoiceModel = (onProgress) => getPipe('audio-classification', VOICE_MODEL, onProgress)
export const isLoaded = (model) => !!pipes[model.id]

export async function classifyText(text) {
  const p = await loadTextModel()
  const out = await p(text, { top_k: null })
  const list = Array.isArray(out[0]) ? out[0] : out
  return { dist: toDist(list.map(o => [o.label, o.score]), GO_MAP), raw: list.slice(0, 5) }
}

// Аудио файлды 16 кГц моно Float32Array-ге айналдыру
export async function decodeTo16k(blob) {
  const buf = await blob.arrayBuffer()
  const AC = window.AudioContext || window.webkitAudioContext
  const ctx = new AC()
  const audio = await ctx.decodeAudioData(buf)
  ctx.close?.()
  const off = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000)
  const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start()
  const r = await off.startRendering()
  return r.getChannelData(0)
}
export async function classifyVoice(blob) {
  const p = await loadVoiceModel()
  const pcm = await decodeTo16k(blob)
  const out = await p(pcm, { top_k: 7 })
  return { dist: toDist(out.map(o => [o.label, o.score]), VOICE_MAP), raw: out }
}

// ---------- Біріктіру (fusion) ----------
export function fuse(sources) {
  const d = Object.fromEntries(EMO_KEYS.map(k => [k, 0]))
  let w = 0
  for (const s of sources) { if (!s?.dist) continue; for (const k of EMO_KEYS) d[k] += (s.dist[k] || 0) * s.weight; w += s.weight }
  if (!w) return null
  for (const k of EMO_KEYS) d[k] /= w
  return d
}
// Бір эмоция + сенімділіктен үлестірім жасау (Gemini немесе сөздік нәтижесі үшін)
export function distFrom(emotion, confidence = 60, secondary) {
  const d = Object.fromEntries(EMO_KEYS.map(k => [k, 0]))
  if (!d.hasOwnProperty(emotion)) emotion = 'calm'
  const c = Math.max(0.2, Math.min(0.95, confidence / 100))
  d[emotion] = c
  const rest = 1 - c
  if (secondary && secondary !== emotion && d.hasOwnProperty(secondary)) { d[secondary] += rest * 0.6; const other = EMO_KEYS.filter(k => k !== emotion && k !== secondary); other.forEach(k => { d[k] += (rest * 0.4) / other.length }) }
  else { const other = EMO_KEYS.filter(k => k !== emotion); other.forEach(k => { d[k] += rest / other.length }) }
  return d
}
