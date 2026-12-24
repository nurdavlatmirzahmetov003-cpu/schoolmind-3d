// Құрылғыдағы ЖИ модельдері (On-device AI) және көп сигналды біріктіру (Fusion)
// 1) @vladmandic/face-api (~0.6 МБ, жергілікті /models/face папкасынан автоматты жүктеледі)
// 2) @huggingface/transformers арқылы қосымша ONNX модельдері (қолданушы өзі қаласа жүктейді)
// 3) Көп көзден алынған нәтижелерді адал біріктіру (Fusion)

import { EMOTIONS, EMO_KEYS } from './emotions'

let faceApiMod = null
let faceModelsReady = false
let faceLoadingPromise = null

export function isFaceModelReady() {
  return faceModelsReady
}

export async function loadFaceModels(onStep) {
  if (faceModelsReady && faceApiMod) return faceApiMod
  if (faceLoadingPromise) return faceLoadingPromise

  faceLoadingPromise = (async () => {
    onStep?.('Бет тану кітапханасы қосылуда…', 15)
    const mod = await import('@vladmandic/face-api')
    faceApiMod = mod.default || mod
    const uri = '/models/face'
    onStep?.('TinyFaceDetector жүктелуде…', 40)
    await faceApiMod.nets.tinyFaceDetector.loadFromUri(uri)
    onStep?.('68 бет нүктесі моделі жүктелуде…', 70)
    await faceApiMod.nets.faceLandmark68TinyNet.loadFromUri(uri)
    onStep?.('Мимика нейрожүйесі жүктелуде…', 90)
    await faceApiMod.nets.faceExpressionNet.loadFromUri(uri)
    faceModelsReady = true
    onStep?.('Дайын', 100)
    return faceApiMod
  })().catch((err) => {
    faceLoadingPromise = null
    throw err
  })

  return faceLoadingPromise
}

const dist = (a, b) => Math.hypot((a?.x || 0) - (b?.x || 0), (a?.y || 0) - (b?.y || 0))
const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0)
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v))

function eyeAspect(eye) {
  if (!eye || eye.length < 6) return 0.25
  const v1 = dist(eye[1], eye[5])
  const v2 = dist(eye[2], eye[4])
  const h = Math.max(1, dist(eye[0], eye[3]))
  return (v1 + v2) / (2 * h)
}

function computeLandmarkGesture(det) {
  const lm = det?.landmarks
  const box = det?.detection?.box
  if (!lm || !box) return null
  try {
    const mouth = lm.getMouth()
    const leftEye = lm.getLeftEye()
    const rightEye = lm.getRightEye()
    const leftBrow = lm.getLeftEyeBrow()
    const rightBrow = lm.getRightEyeBrow()

    const mouthWidthPx = Math.max(1, dist(mouth[0], mouth[6]))
    const mouthWidth = mouthWidthPx / Math.max(1, box.width)
    const mouthHeightBox = dist(mouth[3], mouth[9]) / Math.max(1, box.height)
    const innerOpen = mouth[14] && mouth[18] ? dist(mouth[14], mouth[18]) / mouthWidthPx : 0
    const mouthHeight = Math.max(mouthHeightBox * 2.1, innerOpen)

    const mouthCenterY = avg(mouth.map(p => p.y))
    const cornerY = (mouth[0].y + mouth[6].y) / 2
    const cornerLiftRaw = (mouthCenterY - cornerY) / Math.max(1, box.height)
    const smile = clamp((mouthWidth - 0.34) / 0.17, 0, 1) * 0.52 + clamp(cornerLiftRaw / 0.05, 0, 1) * 0.48
    const mouthOpen = clamp((mouthHeight - 0.065) / 0.19, 0, 1)
    const mouthDown = clamp(((cornerY - mouthCenterY) / Math.max(1, box.height)) / 0.032, 0, 1)

    const eyeY = avg([...leftEye, ...rightEye].map(p => p.y))
    const browY = avg([...leftBrow, ...rightBrow].map(p => p.y))
    const browEyeDist = (eyeY - browY) / Math.max(1, box.height)
    const innerBrowY = (leftBrow[4].y + rightBrow[0].y) / 2
    const outerBrowY = (leftBrow[0].y + rightBrow[4].y) / 2
    const innerBrowDrop = clamp(((innerBrowY - outerBrowY) / Math.max(1, box.height) + 0.005) / 0.035, 0, 1)
    const innerBrowLift = clamp(((outerBrowY - innerBrowY) / Math.max(1, box.height) + 0.005) / 0.045, 0, 1)
    const browLow = clamp((0.155 - browEyeDist) / 0.055, 0, 1)
    const browLift = clamp((browEyeDist - 0.17) / 0.065, 0, 1)
    const browTension = clamp(browLow * 0.55 + innerBrowDrop * 0.65, 0, 1)
    const eyeOpenRaw = (eyeAspect(leftEye) + eyeAspect(rightEye)) / 2
    const eyeOpen = clamp((eyeOpenRaw - 0.2) / 0.15, 0, 1)

    return { smile, mouthOpen, mouthDown, browTension, innerBrowLift, browLift, eyeOpen }
  } catch {
    return null
  }
}

export async function analyzeFaceElement(el) {
  const faceapi = await loadFaceModels()
  const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.25 })
  const det = await faceapi.detectSingleFace(el, opts).withFaceLandmarks(true).withFaceExpressions()
  if (!det) {
    return {
      faceFound: false,
      emotion: null,
      confidence: 0,
      source: 'device',
      modelName: 'face-api (TinyFace + 68 нүкте)',
      explanation: 'Кадрдан бет анық табылмады. Камераға тура қарап, жарық жеткілікті екенін тексер.',
    }
  }

  const ex = det.expressions || {}
  const g = computeLandmarkGesture(det) || { smile: 0, mouthOpen: 0, mouthDown: 0, browTension: 0, innerBrowLift: 0, browLift: 0, eyeOpen: 0 }

  // 7 базалық мимика + 68 нүкте геометриясын 8 эмоцияға сәйкестендіру
  const rawScores = {
    joy: (ex.happy || 0) * 0.78 + g.smile * 0.32,
    calm: (ex.neutral || 0) * 0.68 + (1 - Math.max(g.mouthOpen, g.browTension, g.mouthDown)) * 0.18,
    surprise: (ex.surprised || 0) * 0.76 + (g.mouthOpen * 0.65 + g.browLift * 0.35) * 0.34,
    anxiety: (ex.fearful || 0) * 0.48 + (ex.sad || 0) * 0.22 + (g.innerBrowLift * 0.5 + g.browTension * 0.4) * 0.35,
    fear: (ex.fearful || 0) * 0.75 + (g.eyeOpen * 0.5 + g.mouthOpen * 0.3 + g.browLift * 0.2) * 0.3,
    disappointment: (ex.sad || 0) * 0.45 + (ex.disgusted || 0) * 0.35 + (g.mouthDown * 0.65) * 0.3,
    sadness: (ex.sad || 0) * 0.76 + (g.mouthDown * 0.6 + g.innerBrowLift * 0.4) * 0.32,
    anger: Math.max(ex.angry || 0, (ex.disgusted || 0) * 0.85) * 0.76 + g.browTension * 0.36,
  }

  // Егер айқын мимика бар болса, neutral оны басып тастамауы үшін реттеу
  const maxActive = Math.max(rawScores.joy, rawScores.surprise, rawScores.anger, rawScores.sadness, rawScores.fear, rawScores.anxiety, rawScores.disappointment)
  if (maxActive > 0.34) rawScores.calm *= 0.55

  const total = Object.values(rawScores).reduce((a, b) => a + b, 0) || 1
  const normScores = Object.fromEntries(EMO_KEYS.map(k => [k, Math.round((rawScores[k] / total) * 100)]))
  const sorted = Object.entries(rawScores).sort((a, b) => b[1] - a[1])
  const [top, topVal] = sorted[0]
  const second = sorted[1][1] > topVal * 0.45 && sorted[1][1] > 0.14 ? sorted[1][0] : null
  const conf = Math.min(92, Math.max(38, Math.round(42 + (topVal / total) * 58)))

  const cues = []
  if (g.smile > 0.32) cues.push('күлкі мен езудің көтерілуі')
  if (g.mouthOpen > 0.25) cues.push('ауыздың ашылуы')
  if (g.browTension > 0.25) cues.push('қастың жиырылуы')
  if (g.mouthDown > 0.22) cues.push('ерін бұрышының төмендеуі')
  if (g.eyeOpen > 0.55) cues.push('көздің кең ашылуы')
  if (!cues.length) cues.push('бірқалыпты бет бұлшықеттері')

  const e = EMOTIONS[top]
  return {
    faceFound: true,
    emotion: top,
    secondary: second,
    confidence: conf,
    scores: normScores,
    gesture: g,
    box: det.detection.box,
    landmarks: det.landmarks.positions.map(p => ({ x: p.x, y: p.y })),
    dims: { width: det.detection.imageWidth, height: det.detection.imageHeight },
    source: 'device',
    modelName: 'face-api (68 нүкте + мимика торы)',
    explanation: `Құрылғыдағы модель бет мимикасынан ${e.kk.toLowerCase()} белгісін байқады (${cues.join(', ')}). Есіңде болсын: бет көрінісі — ішкі сезімнің толық дәлелі емес.`,
    evidence: `Мимика белгілері: ${cues.join(', ')}`,
    question: 'Сыртқы мимикаң ішкі күйіңмен сәйкес келе ме?',
  }
}

// Камера/сурет үстіне 68 нүктелі нәзік геометриялық тор салу
export function drawFaceOverlay(canvas, det, mirror = true) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!det?.faceFound || !det.landmarks?.length || !det.dims) return

  const sx = canvas.width / det.dims.width
  const sy = canvas.height / det.dims.height
  const tx = (x) => (mirror ? canvas.width - x * sx : x * sx)
  const ty = (y) => y * sy
  const pts = det.landmarks
  const col = (det.emotion && EMOTIONS[det.emotion]?.color) || '#22B8F0'

  ctx.save()
  // Бет жиегінің бұрыштары
  if (det.box) {
    const bx = mirror ? canvas.width - (det.box.x + det.box.width) * sx : det.box.x * sx
    const by = det.box.y * sy
    const bw = det.box.width * sx
    const bh = det.box.height * sy
    const cLen = Math.min(bw, bh) * 0.16
    ctx.strokeStyle = col
    ctx.lineWidth = 2.5
    ctx.shadowColor = col
    ctx.shadowBlur = 10
    const corners = [
      [[bx, by + cLen], [bx, by], [bx + cLen, by]],
      [[bx + bw - cLen, by], [bx + bw, by], [bx + bw, by + cLen]],
      [[bx, by + bh - cLen], [bx, by + bh], [bx + cLen, by + bh]],
      [[bx + bw - cLen, by + bh], [bx + bw, by + bh], [bx + bw, by + bh - cLen]],
    ]
    for (const [[x1, y1], [x2, y2], [x3, y3]] of corners) {
      ctx.beginPath()
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3)
      ctx.stroke()
    }
  }

  // Сызықтар (жақ, қас, мұрын, көз, ерін)
  const chains = [
    [0, 16, false],   // жақ контуры
    [17, 21, false],  // сол қас
    [22, 26, false],  // оң қас
    [27, 30, false],  // мұрын қыры
    [31, 35, false],  // мұрын ұшы
    [36, 41, true],   // сол көз
    [42, 47, true],   // оң көз
    [48, 59, true],   // сыртқы ерін
    [60, 67, true],   // ішкі ерін
  ]
  ctx.strokeStyle = col + 'AA'
  ctx.lineWidth = 1.4
  ctx.shadowBlur = 6
  for (const [start, end, closed] of chains) {
    ctx.beginPath()
    for (let i = start; i <= end; i++) {
      const p = pts[i]
      if (!p) continue
      if (i === start) ctx.moveTo(tx(p.x), ty(p.y))
      else ctx.lineTo(tx(p.x), ty(p.y))
    }
    if (closed && pts[start]) ctx.lineTo(tx(pts[start].x), ty(pts[start].y))
    ctx.stroke()
  }

  // 68 нүкте
  ctx.fillStyle = '#ffffff'
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    ctx.beginPath()
    ctx.arc(tx(p.x), ty(p.y), i >= 36 ? 2.1 : 1.5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

// ---------- Қосымша ONNX модельдері (@huggingface/transformers) ----------
let textPipe = null
let speechPipe = null

const GO_EMO_MAP = {
  joy: 'joy', amusement: 'joy', excitement: 'joy', gratitude: 'joy', love: 'joy',
  optimism: 'joy', pride: 'joy', relief: 'joy', admiration: 'joy', approval: 'joy', caring: 'joy', desire: 'joy',
  neutral: 'calm',
  surprise: 'surprise', realization: 'surprise', curiosity: 'surprise', confusion: 'surprise',
  nervousness: 'anxiety', embarrassment: 'anxiety',
  fear: 'fear',
  disappointment: 'disappointment', remorse: 'disappointment', grief: 'disappointment',
  sadness: 'sadness',
  anger: 'anger', annoyance: 'anger', disapproval: 'anger', disgust: 'anger',
}

export const isTextOnnxReady = () => !!textPipe
export const isSpeechOnnxReady = () => !!speechPipe

export async function loadTextOnnxModel(onProgress) {
  if (textPipe) return textPipe
  const { pipeline } = await import('@huggingface/transformers')
  textPipe = await pipeline('text-classification', 'jdp8/multilingual_go_emotions-ONNX', {
    dtype: 'int8',
    progress_callback: (p) => {
      if (typeof p?.progress === 'number') onProgress?.(Math.round(p.progress), p.file || '')
    },
  })
  return textPipe
}

export async function analyzeTextOnnx(text) {
  if (!textPipe) return null
  const out = await textPipe(String(text || '').slice(0, 512), { top_k: 6 })
  const scores = Object.fromEntries(EMO_KEYS.map(k => [k, 0]))
  for (const item of out) {
    const mapped = GO_EMO_MAP[item.label] || 'calm'
    scores[mapped] += item.score
  }
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [top, topScore] = sorted[0]
  const second = sorted[1][1] > 0.15 ? sorted[1][0] : null
  const conf = Math.min(90, Math.max(30, Math.round(topScore * 100)))
  return {
    emotion: top,
    secondary: second,
    confidence: conf,
    source: 'device',
    modelName: 'GoEmotions ONNX (көптілді)',
    explanation: `ONNX нейрожүйесі мәтіннен ${EMOTIONS[top].kk.toLowerCase()} белгісін (${conf}%) анықтады.`,
  }
}

const WAV_EMO_MAP = {
  happy: 'joy',
  calm: 'calm',
  neutral: 'calm',
  surprised: 'surprise',
  fearful: 'fear',
  sad: 'sadness',
  angry: 'anger',
  disgust: 'disappointment',
}

export async function loadSpeechOnnxModel(onProgress) {
  if (speechPipe) return speechPipe
  const { pipeline } = await import('@huggingface/transformers')
  speechPipe = await pipeline('audio-classification', 'onnx-community/wav2vec2-emotion-recognition-ONNX', {
    dtype: 'q4f16',
    progress_callback: (p) => {
      if (typeof p?.progress === 'number') onProgress?.(Math.round(p.progress), p.file || '')
    },
  })
  return speechPipe
}

async function blobToFloat32Audio(blob, targetRate = 16000) {
  const arrayBuf = await blob.arrayBuffer()
  const actx = new (window.AudioContext || window.webkitAudioContext)()
  try {
    const decoded = await actx.decodeAudioData(arrayBuf)
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * targetRate), targetRate)
    const src = offline.createBufferSource()
    src.buffer = decoded
    src.connect(offline.destination)
    src.start(0)
    const rendered = await offline.startRendering()
    return rendered.getChannelData(0)
  } finally {
    try { await actx.close() } catch { /* */ }
  }
}

export async function analyzeSpeechOnnx(blob) {
  if (!speechPipe || !blob) return null
  const pcm = await blobToFloat32Audio(blob, 16000)
  const out = await speechPipe(pcm, { top_k: 4 })
  const scores = Object.fromEntries(EMO_KEYS.map(k => [k, 0]))
  for (const item of out) {
    const k = WAV_EMO_MAP[String(item.label).toLowerCase()] || 'calm'
    scores[k] += item.score
  }
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [top, topScore] = sorted[0]
  const conf = Math.min(85, Math.max(25, Math.round(topScore * 100)))
  return {
    emotion: top,
    confidence: conf,
    source: 'device',
    modelName: 'Wav2Vec2 ONNX (дауыс ырғағы)',
    explanation: `Аудио-нейрожүйе дауыс ырғағынан ${EMOTIONS[top].kk.toLowerCase()} интонациясын (${conf}%) байқады.`,
  }
}

// ---------- Көп сигналды біріктіру (Multi-source Fusion) ----------
const SOURCE_WEIGHT = {
  gemini: 1.0,
  device: 0.82,
  local: 0.55,
}

export function fuseSignals(signals = []) {
  const valid = signals.filter(s => s && s.emotion && EMOTIONS[s.emotion])
  if (!valid.length) return null
  if (valid.length === 1) {
    const only = valid[0]
    return {
      ...only,
      signals: valid,
    }
  }

  const tally = Object.fromEntries(EMO_KEYS.map(k => [k, 0]))
  let weightSum = 0

  for (const s of valid) {
    const w = (SOURCE_WEIGHT[s.source] || 0.6) * (Math.max(25, s.confidence || 50) / 100)
    weightSum += w
    tally[s.emotion] += w
    if (s.secondary && EMOTIONS[s.secondary]) tally[s.secondary] += w * 0.32
  }

  const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1])
  const [top, topScore] = sorted[0]
  const second = sorted[1][1] > topScore * 0.35 ? sorted[1][0] : null
  const agreement = topScore / Math.max(0.01, weightSum)

  // Біріктірілген сенімділік: модельдер келіссе жоғарырақ, келіспесе адал төмендейді
  const avgConf = valid.reduce((acc, s) => acc + (s.confidence || 50), 0) / valid.length
  const fusedConf = Math.min(94, Math.max(30, Math.round(avgConf * (0.72 + agreement * 0.32))))

  const primary = valid.find(s => s.source === 'gemini') || valid.find(s => s.source === 'device') || valid[0]
  const uniqueEmos = [...new Set(valid.map(s => s.emotion))]
  const agreed = uniqueEmos.length === 1

  let explanation = primary.explanation || `Сен қазір ${EMOTIONS[top].kk.toLowerCase()} сезінуің мүмкін.`
  if (valid.length >= 2) {
    if (agreed) {
      explanation += ` (${valid.length} тәуелсіз талдау көзі де ${EMOTIONS[top].kk.toLowerCase()} эмоциясын көрсетті.)`
    } else if (second) {
      explanation += ` (Дереккөздерде ${EMOTIONS[top].kk.toLowerCase()} басым, сондай-ақ ${EMOTIONS[second].kk.toLowerCase()} белгісі де байқалды.)`
    }
  }

  return {
    ...primary,
    emotion: top,
    secondary: second || primary.secondary || null,
    confidence: fusedConf,
    source: valid.some(s => s.source === 'gemini') ? 'gemini' : valid.some(s => s.source === 'device') ? 'device' : 'local',
    explanation,
    signals: valid,
    agreed,
  }
}
