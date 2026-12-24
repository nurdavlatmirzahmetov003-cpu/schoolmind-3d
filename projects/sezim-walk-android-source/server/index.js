// Ayala AI — Node сервері
// Gemini прокси + қауіпсіздік сүзгісі + «Бірге» бөлмелері + қауіп хабарламалары.
// API кілт тек осы жерде (.env) сақталады, браузерге ешқашан берілмейді.

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { detectRisk, crisisReply } from '../shared/safety.js'
import { BOT_PROMPTS, roleplayPrompt } from './prompts.js'
import { initDb, dbMode } from './db.js'
import * as db from './db.js'
import { accountRoutes, needAdmin } from './accounts.js'
import { cleanPcm } from './audio.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
try { process.loadEnvFile(path.join(ROOT, '..', '.env')) } catch { /* .env жоқ — демо режим */ }

const PORT = Number(process.env.PORT || 8787)
// ---------- Gemini кілттер жиыны (бірнеше кілт, лимит біткенде келесісіне ауысу) ----------
// .env: GEMINI_API_KEYS=key1,key2,...  (ескі GEMINI_API_KEY те қолдау табады)
let KEYS = [...new Set(`${process.env.GEMINI_API_KEYS || ''},${process.env.GEMINI_API_KEY || ''}`.split(/[,\s;]+/).map(s => s.trim()).filter(Boolean))]
const keyState = new Map() // key → { bad: true }  |  key|model → { until: ms, reason } (квота әр модельге бөлек)
let keyStatus = null // соңғы тексеру: бар жұмыс істейтін кілт пе
const mask = (k) => k.slice(0, 6) + '…' + k.slice(-4)
// Google күндік квотасы Тынық мұхит уақытымен түн ортасында (≈08:00 UTC) жаңарады
const nextDailyReset = () => { const d = new Date(); const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 8)); if (r <= d) r.setUTCDate(r.getUTCDate() + 1); return r.getTime() }
const activeKeys = (model = MODEL) => { const now = Date.now(); return KEYS.filter(k => { if (keyState.get(k)?.bad) return false; const q = keyState.get(k + '|' + model); return !(q?.until > now) }) }
const anyActive = () => activeKeys(MODEL).length > 0 || activeKeys(FALLBACK_MODEL).length > 0
const keyInfo = () => { const now = Date.now(); return { total: KEYS.length, active: activeKeys().length, fallbackActive: activeKeys(FALLBACK_MODEL).length, list: KEYS.map(k => { const s = keyState.get(k), q = keyState.get(k + '|' + MODEL); return { key: mask(k), state: s?.bad ? 'invalid' : q?.until > now ? q.reason : 'ok', until: q?.until > now ? q.until : null } }) } }
function markKey(k, reason, model = MODEL) {
  if (reason === 'invalid') keyState.set(k, { bad: true })
  else keyState.set(k + '|' + model, { until: reason === 'daily' ? nextDailyReset() : Date.now() + 65000, reason })
  console.log(`[Gemini] ${mask(k)} (${model}) → ${reason}. Қалған кілттер: ${activeKeys(model).length}/${KEYS.length}`)
}
// Барлық Gemini сұраныстары осы арқылы өтеді: қате кілт / квота біткенде келесі кілтпен қайталайды
async function gfetch(pathPart, body, { timeout = 40000 } = {}) {
  const model = (pathPart.match(/models\/([^:?]+)/) || [])[1] || MODEL
  const keys = activeKeys(model)
  if (!keys.length) throw Object.assign(new Error(KEYS.length ? 'Барлық кілттің лимиті бітті' : 'API кілт орнатылмаған'), { code: 'NO_KEY' })
  let lastMsg = ''
  for (const k of keys) {
    let r
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/${pathPart}`, {
        method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
        body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeout),
      })
    } catch (e) {
      // Желі баяу/үзілсе — келесі кілт те көмектеспейді, бірден қайтарамыз (10 кілт × 40 с күтпеу үшін)
      if (e.name === 'TimeoutError' || e.name === 'AbortError') throw Object.assign(new Error('Gemini жауап бермеді (уақыт бітті)'), { code: 'AI_TIMEOUT', status: 504 })
      lastMsg = e.message; continue
    }
    if (r.ok) return r
    const txt = await r.text(); let msg = ''
    try { msg = JSON.parse(txt).error?.message || '' } catch { msg = txt.slice(0, 200) }
    lastMsg = msg
    // Модель ескірген/жабылған (Google «no longer available» немесе күндік лимиті 0) — кілт кінәлі емес, бұғаттамаймыз
    if (r.status === 404 || /no longer available|is not found|limit: 0\b/i.test(msg)) throw Object.assign(new Error(msg || 'Модель қолжетімсіз'), { code: 'MODEL_GONE', status: 502 })
    if (r.status === 429 || /quota|exhaust|rate limit/i.test(msg)) { markKey(k, /per.?day|daily|PerDay/i.test(msg + txt) ? 'daily' : 'minute', model); continue }
    if (/API key not valid|API_KEY_INVALID|permission|PERMISSION_DENIED|API key expired/i.test(msg) || r.status === 403) { markKey(k, 'invalid'); continue }
    throw Object.assign(new Error(msg || `Gemini HTTP ${r.status}`), { code: 'AI_ERROR', status: r.status >= 500 ? 502 : 400 })
  }
  keyStatus = anyActive()
  throw Object.assign(new Error(lastMsg || 'Кілттер жұмыс істемейді'), { code: 'NO_KEY' })
}
// 2026-11: gemini-2.5/2.0 жаңа кілттерге жабық. 3.5 Flash — тұрақты әрі жылдам (~1 с), 3.6 Flash — резерв (екеуі де thinkingBudget: 0 қолдайды)
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash'
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.6-flash'
// Резервке ауысу: модель жабылған, жүктелген, уақыт бітті немесе осы модельдің квотасы барлық кілтте біткен
const shouldFallback = (e) => e.code === 'MODEL_GONE' || (e.code === 'NO_KEY' && KEYS.length > 0) || e.code === 'AI_TIMEOUT' || /high demand|overloaded|UNAVAILABLE|unavailable|уақыт бітті/i.test(e.message)
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts'
const TTS_MODELS = [...new Set([TTS_MODEL, 'gemini-3.1-flash-tts-preview', 'gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts'])]
const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''
const TG_CHAT = process.env.TELEGRAM_CHAT_ID || ''
const DATA = path.join(ROOT, 'data')
const DIST = path.join(ROOT, '..', 'dist')
const TTS_CACHE = path.join(DATA, 'tts-cache')
fs.mkdirSync(TTS_CACHE, { recursive: true })

// ---------- Rate Limiter (IP бойынша қорғаныс) ----------
const ipBuckets = new Map()
// Render/Cloud Run прокси артында нақты клиент мекенжайы X-Forwarded-For-тың бірінші мәні
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'local'
function checkRateLimit(req, maxPerMin = 120) {
  const ip = clientIp(req)
  const now = Date.now()
  const b = ipBuckets.get(ip) || { count: 0, reset: now + 60000 }
  if (now > b.reset) { b.count = 0; b.reset = now + 60000 }
  b.count++
  ipBuckets.set(ip, b)
  if (b.count > maxPerMin) throw Object.assign(new Error('Сұраныс лимиті асты, 1 минут күте тұрыңыз'), { status: 429 })
}

// ---------- Күнделікті ЖИ лимиті (әр пайдаланушыға) ----------
// Ақылы кілт шығынын шектейді. Пайдаланушы — кіру белгісі (токен хэші), болмаса IP.
// Мәндерді .env арқылы өзгертуге болады: AI_DAILY_CHAT, AI_DAILY_TTS, ...
const DAILY = {
  '/api/chat': +process.env.AI_DAILY_CHAT || 200, '/api/chat/stream': +process.env.AI_DAILY_CHAT || 200,
  '/api/tts': +process.env.AI_DAILY_TTS || 400, '/api/code-hint': +process.env.AI_DAILY_HINT || 60,
  '/api/generate': +process.env.AI_DAILY_GEN || 80, '/api/emotion': +process.env.AI_DAILY_EMOTION || 150,
  '/api/vision': +process.env.AI_DAILY_VISION || 40, '/api/voice': +process.env.AI_DAILY_VOICE || 60,
}
const usage = new Map()
let usageDay = ''
function checkDaily(req, pathname) {
  const lim = DAILY[pathname]
  if (!lim) return
  const day = new Date().toISOString().slice(0, 10)
  if (day !== usageDay) { usage.clear(); usageDay = day }
  const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const who = tok ? 'u:' + crypto.createHash('sha256').update(tok).digest('hex').slice(0, 16) : 'ip:' + clientIp(req)
  const k = who + '|' + (pathname === '/api/chat/stream' ? '/api/chat' : pathname)
  const n = (usage.get(k) || 0) + 1
  if (n > lim) throw Object.assign(new Error('Бүгінгі ЖИ лимиті бітті. Ертең қайта көр — ал әзірге Ayala дайын жауаптармен көмектеседі.'), { status: 429, code: 'DAILY_LIMIT' })
  usage.set(k, n)
}

// ---------- JSON файл база ----------
function loadJson(name, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8')) } catch { return fallback }
}
let saveTimers = {}
function saveJson(name, value) {
  clearTimeout(saveTimers[name])
  saveTimers[name] = setTimeout(() => fs.writeFile(path.join(DATA, name), JSON.stringify(value), () => {}), 300)
}
const rooms = loadJson('rooms.json', {})
const alerts = loadJson('alerts.json', [])
const classes = loadJson('classes.json', {})

// ---------- Gemini ----------
async function gemini({ system, contents, json = false, temperature = 0.7, maxTokens = 900, model = MODEL }) {
  const body = {
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      thinkingConfig: { thinkingBudget: 0 },
      ...(json ? { responseMimeType: 'application/json' } : {}),
    },
  }
  if (system) body.system_instruction = { parts: [{ text: system }] }
  let res
  try { res = await gfetch(`models/${model}:generateContent`, body, { timeout: 20000 }) } catch (e) {
    // Модель шамадан тыс жүктелсе — жеңіл резерв модельмен бір рет қайталау
    if (model !== FALLBACK_MODEL && shouldFallback(e)) res = await gfetch(`models/${FALLBACK_MODEL}:generateContent`, body, { timeout: 20000 })
    else throw e
  }
  const data = await res.json().catch(() => ({}))
  if (data.error) throw Object.assign(new Error(data.error.message), { code: 'AI_ERROR' })
  const cand = data.candidates?.[0]
  const text = (cand?.content?.parts || []).map(p => p.text || '').join('').trim()
  if (!text) throw Object.assign(new Error('Бос жауап: ' + (cand?.finishReason || data.promptFeedback?.blockReason || 'unknown')), { code: 'BLOCKED' })
  if (!json) return text
  try { return JSON.parse(text.replace(/^```json|```$/g, '').trim()) } catch { throw new Error('JSON талдау қатесі') }
}

const EMOTIONS = 'joy (қуаныш), sadness (мұң), fear (қорқыныш), anger (ашу), surprise (таңғалу), anxiety (мазасыздық), calm (тыныштық), disappointment (көңілсіздік)'
const EMOTION_SCHEMA = `Return ONLY JSON: {"emotion": one of [joy,sadness,fear,anger,surprise,anxiety,calm,disappointment], "confidence": 0-100 integer (be honest; lower it when the signal is weak or mixed), "secondary": same set or null, "explanation": "1-2 sentences in Kazakh addressed to the user with 'сен', gentle, starting with 'Сен ... болуың мүмкін'", "evidence": "short Kazakh quote/feature you based it on", "question": "a short Kazakh check-in question"}`

// Жұмыс істейтін кілт бар ма (жарамсыздарын тексеріп, шығарып тастайды)
async function checkKey(force = false) {
  if (!anyActive()) return (keyStatus = false)
  if (keyStatus !== null && !force) return keyStatus && anyActive()
  try { await gfetch(`models/${MODEL}`, null, { timeout: 10000 }); keyStatus = true }
  catch { try { await gfetch(`models/${FALLBACK_MODEL}`, null, { timeout: 10000 }); keyStatus = true } catch { keyStatus = false } }
  return keyStatus
}

// ---------- HTTP көмекшілер ----------
function send(res, status, payload, headers = {}) {
  const body = typeof payload === 'string' || Buffer.isBuffer(payload) ? payload : JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    ...headers,
  })
  res.end(body)
}
async function readBody(req, limit = 12 * 1024 * 1024) {
  let size = 0
  const chunks = []
  for await (const c of req) {
    size += c.length
    if (size > limit) throw Object.assign(new Error('Файл тым үлкен'), { status: 413 })
    chunks.push(c)
  }
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
function splitDataUrl(dataUrl = '') {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl)
  if (!m) throw Object.assign(new Error('Файл форматы қате'), { status: 400 })
  return { mime: m[1].split(';')[0], data: m[2] }
}
function pcmToWav(pcm, rate = 24000) {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36)
  h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}
async function notifyTelegram(alert, customChatId = '') {
  const chatId = customChatId || TG_CHAT
  if (!TG_TOKEN || !chatId) return false
  try {
    await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🚨 Ayala AI Қауіпсіздік хабарламасы!\nОқушы: ${alert.student}\nДеңгей: ${alert.level}\nСанат: ${alert.category}\nҮзінді: «${alert.excerpt}»`,
      }),
      signal: AbortSignal.timeout(8000),
    })
    return true
  } catch { return false }
}
function addAlert(a) {
  const alert = { id: crypto.randomUUID(), date: new Date().toISOString(), seen: false, ...a }
  alerts.unshift(alert)
  alerts.length = Math.min(alerts.length, 300)
  saveJson('alerts.json', alerts)
  db.put('alert', alert.id, alert).catch(() => {})
  if (alert.level === 'high') notifyTelegram(alert)
  return alert
}
// Сынып пульсі: тірі сессиялар тек жадта; аяқталған сабақтың жиынтығы ғана сыныпқа сақталады
const PULSE_MIN = 5
const pulses = {}
function pulseCounts(p) {
  const counts = { got: 0, mixed: 0, lost: 0 }
  for (const { v } of p.votes.values()) counts[v]++
  return { n: p.votes.size, counts }
}
function pulseView(code) {
  const c = classes[code]
  if (!c) throw Object.assign(new Error('Сынып табылмады'), { status: 404 })
  const p = pulses[code]
  const hist = (c.pulseHist || []).slice(-20)
  if (!p) return { active: false, min: PULSE_MIN, hist }
  const { n, counts } = pulseCounts(p)
  return { active: true, id: p.id, topic: p.topic, obj: p.obj, started: p.started, n, min: PULSE_MIN, hidden: n < PULSE_MIN, counts: n < PULSE_MIN ? null : counts, hist }
}
const code6 = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('')

// ---------- Маршруттар ----------
const routes = {
  ...accountRoutes,
  'GET /api/admin/alerts': async (_b, _u, req) => { needAdmin(req); return { alerts: db.all('alert').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300) } },
  'POST /api/admin/alerts/seen': async (b, _u, req) => { needAdmin(req); for (const a of db.all('alert')) if (!b.id || a.id === b.id) { a.seen = true; await db.put('alert', a.id, a) } return { ok: true } },
  'GET /api/health': async () => ({ ok: true, ai: await checkKey(), model: MODEL, tts: TTS_MODEL, db: dbMode(), keys: (({ list, ...k }) => k)(keyInfo()) }),

  // API кілтті сайттың «Баптау» бетінен орнату (тек осы компьютерден)
  'POST /api/config': async (b, _url, req) => {
    const ip = req.socket.remoteAddress || ''
    if (!/^(::1|127.0.0.1|::ffff:127.0.0.1)$/.test(ip)) throw Object.assign(new Error('Кілтті тек сервер тұрған компьютерден орнатуға болады'), { status: 403 })
    const incoming = [...new Set(String(b.keys || b.key || '').split(/[,s;]+/).map(x => x.trim()).filter(x => /^[A-Za-z0-9_.-]{20,}$/.test(x)))]
    if (!incoming.length) throw Object.assign(new Error('Кілт форматы қате'), { status: 400 })
    // Әр кілтті тексереміз
    const results = []
    for (const k of incoming) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}`, { headers: { 'x-goog-api-key': k }, signal: AbortSignal.timeout(10000) })
        results.push({ key: mask(k), ok: r.ok || r.status === 429, raw: k })
      } catch { results.push({ key: mask(k), ok: false, raw: k }) }
    }
    const good = results.filter(x => x.ok).map(x => x.raw)
    if (!good.length) throw Object.assign(new Error('Google бұл кілттердің ешқайсысын қабылдамады'), { status: 400 })
    KEYS = b.replace ? good : [...new Set([...KEYS, ...good])]
    good.forEach(k => keyState.delete(k)); keyStatus = null
    const envPath = path.join(ROOT, '..', '.env')
    let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : ''
    env = env.replace(/^GEMINI_API_KEY=.*\r?\n?/m, '')
    env = /^GEMINI_API_KEYS=.*$/m.test(env) ? env.replace(/^GEMINI_API_KEYS=.*$/m, 'GEMINI_API_KEYS=' + KEYS.join(',')) : env.trimEnd() + `\nGEMINI_API_KEYS=${KEYS.join(',')}\n`
    fs.writeFileSync(envPath, env)
    return { ok: true, ai: true, checked: results.map(({ key, ok }) => ({ key, ok })), keys: keyInfo() }
  },

  // 3 бот + рөлдік ойын
  'POST /api/chat': async (b) => {
    const text = String(b.text || '').slice(0, 2000)
    const risk = detectRisk(text)
    if (risk.level === 'high') {
      const alert = addAlert({ student: b.name || 'Оқушы', level: 'high', category: risk.category, excerpt: text.slice(0, 160), bot: b.bot })
      return { reply: crisisReply(b.name, risk.category, b.age), risk, alert, source: 'safety' }
    }
    const system = b.bot === 'roleplay' ? roleplayPrompt(b.role, b.scenario, b.age) : BOT_PROMPTS(b.bot, { name: b.name, age: b.age, mood: b.mood, pet: b.pet, lesson: b.lesson })
    const contents = (b.history || []).slice(-12).map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text).slice(0, 1200) }] }))
    contents.push({ role: 'user', parts: [{ text }] })
    let reply
    try {
      reply = await gemini({ system, contents, temperature: 0.75, maxTokens: 900 })
    } catch (e) {
      if (e.code === 'BLOCKED') {
        addAlert({ student: b.name || 'Оқушы', level: 'medium', category: 'blocked', excerpt: text.slice(0, 160), bot: b.bot })
        return { reply: crisisReply(b.name, 'distress', b.age), risk: { level: 'medium' }, source: 'safety' }
      }
      throw e
    }
    if (risk.level === 'medium') addAlert({ student: b.name || 'Оқушы', level: 'medium', category: risk.category, excerpt: text.slice(0, 160), bot: b.bot })
    return { reply, risk, source: 'gemini' }
  },

  // Мәтіннен эмоция
  'POST /api/emotion': async (b) => {
    const text = String(b.text || '').slice(0, 2000)
    const risk = detectRisk(text)
    const result = await gemini({
      system: `You are a careful emotion-recognition assistant for a Kazakh school wellbeing app. Detect the most likely emotion expressed in the user's Kazakh (or Russian) text. Emotions: ${EMOTIONS}. Never diagnose. ${EMOTION_SCHEMA}`,
      contents: [{ role: 'user', parts: [{ text }] }], json: true, temperature: 0.2, maxTokens: 400,
    })
    if (risk.level !== 'none') addAlert({ student: b.name || 'Оқушы', level: risk.level, category: risk.category, excerpt: text.slice(0, 160), bot: 'scanner' })
    return { ...result, risk, source: 'gemini' }
  },

  // Фотодан эмоция
  'POST /api/vision': async (b) => {
    const { mime, data } = splitDataUrl(b.image)
    const result = await gemini({
      system: `You analyse a single photo for a school wellbeing app with the user's consent. Describe the visible facial expression only — a face is not proof of inner feelings. If no clear face, set "faceFound": false and confidence 0. Emotions: ${EMOTIONS}. ${EMOTION_SCHEMA.replace('{"emotion"', '{"faceFound": boolean, "emotion"')}`,
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data } }, { text: 'Талда.' }] }],
      json: true, temperature: 0.1, maxTokens: 400,
    })
    return { ...result, source: 'gemini' }
  },

  // Дауыстан: транскрипция + интонация
  'POST /api/voice': async (b) => {
    const { mime, data } = splitDataUrl(b.audio)
    const result = await gemini({
      system: `You receive a short voice recording (usually Kazakh). 1) Transcribe it exactly in its language as "transcript". 2) Estimate the emotion using BOTH the words and the voice tone (pace, pitch, energy), describe tone in Kazakh as "tone". Emotions: ${EMOTIONS}. ${EMOTION_SCHEMA.replace('{"emotion"', '{"transcript": string, "tone": string, "emotion"')}`,
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data } }, { text: 'Тыңда және талда.' }] }],
      json: true, temperature: 0.1, maxTokens: 600,
    })
    const risk = detectRisk(result.transcript || '')
    if (risk.level !== 'none') addAlert({ student: b.name || 'Оқушы', level: risk.level, category: risk.category, excerpt: String(result.transcript).slice(0, 160), bot: 'voice' })
    return { ...result, risk, source: 'gemini' }
  },

  // Ұсыныс / сабақ түсіндіру (бір реттік генерация)
  'POST /api/generate': async (b) => {
    const text = await gemini({
      system: 'Сен Ayala AI платформасының көмекшісісің. Тек қазақ тілінде, қысқа, нақты, жасқа сай жаз. Markdown тізімдерін қолдануға болады.',
      contents: [{ role: 'user', parts: [{ text: String(b.prompt || '').slice(0, 4000) }] }],
      temperature: 0.6, maxTokens: 900,
    })
    return { text, source: 'gemini' }
  },

  'POST /api/safety': async (b) => detectRisk(String(b.text || '')),

  // ---------- Қауіп хабарламалары (ата-ана / мұғалім) ----------
  'GET /api/alerts': async () => ({ alerts }),
  'POST /api/alerts': async (b) => ({ alert: addAlert({ student: b.student, level: b.level || 'high', category: b.category || 'manual', excerpt: String(b.excerpt || '').slice(0, 160), bot: b.bot || 'client' }) }),
  'POST /api/alerts/seen': async (b) => { alerts.forEach(a => { if (!b.id || a.id === b.id) a.seen = true }); saveJson('alerts.json', alerts); return { ok: true } },
  'POST /api/alerts/notify': async (b) => {
    const sent = await notifyTelegram({ student: b.student || 'Оқушы', level: 'medium', category: 'manual', excerpt: 'Ата-ана кабинетінен тест хабарлама' }, b.chatId)
    return { ok: true, sent }
  },

  // ---------- Class Pulse: сыныптар ----------
  'POST /api/classes': async (b) => {
    let code = code6()
    while (classes[code]) code = code6()
    classes[code] = { code, name: String(b.name || 'Сынып').slice(0, 40), teacher: String(b.teacher || 'Мұғалім').slice(0, 40), created: Date.now(), students: {}, tasks: [], feedback: [] }
    saveJson('classes.json', classes)
    return { cls: classView(classes[code]) }
  },
  'POST /api/classes/join': async (b) => {
    const c = classes[String(b.code || '').toUpperCase().trim()]
    if (!c) throw Object.assign(new Error('Сынып коды табылмады'), { status: 404 })
    const id = b.studentId && c.students[b.studentId] ? b.studentId : crypto.randomUUID()
    c.students[id] = { id, name: String(b.name || 'Оқушы').slice(0, 30), progress: c.students[id]?.progress || 0, joined: Date.now() }
    saveJson('classes.json', classes)
    return { code: c.code, name: c.name, studentId: id, tasks: c.tasks }
  },
  'GET /api/classes/view': async (_b, url) => {
    const c = classes[url.searchParams.get('code')]
    if (!c) throw Object.assign(new Error('Сынып табылмады'), { status: 404 })
    return { cls: classView(c) }
  },
  'POST /api/classes/task': async (b) => {
    const c = classes[b.code]
    if (!c) throw Object.assign(new Error('Сынып табылмады'), { status: 404 })
    c.tasks.push({ id: crypto.randomUUID(), title: String(b.title || '').slice(0, 80), type: b.type || 'game', due: b.due || '', done: [] })
    saveJson('classes.json', classes)
    return { cls: classView(c) }
  },
  'POST /api/classes/done': async (b) => {
    const c = classes[b.code]; const t = c?.tasks.find(x => x.id === b.taskId)
    if (t && !t.done.includes(b.studentId)) { t.done.push(b.studentId); if (c.students[b.studentId]) c.students[b.studentId].progress += 10; saveJson('classes.json', classes) }
    return { ok: true }
  },
  // Анонимді кері байланыс — оқушы ID-сы сақталмайды
  'POST /api/classes/feedback': async (b) => {
    const c = classes[b.code]
    if (!c) throw Object.assign(new Error('Сынып табылмады'), { status: 404 })
    let question = String(b.question || '').slice(0, 200).trim()
    if (question) { const risk = detectRisk(question); if (risk.level !== 'none') { addAlert({ student: 'Анонимді оқушы', level: risk.level, category: risk.category, excerpt: question.slice(0, 160), bot: 'lesson' }); question = '' } }
    const light = ['green', 'yellow', 'red'].includes(b.light) ? b.light : null
    c.feedback.push({ lesson: String(b.lesson || 'Сабақ').slice(0, 80), clarity: Math.max(1, Math.min(5, Number(b.clarity) || 3)), mood: String(b.mood || 'calm').slice(0, 20), hard: String(b.hard || '').slice(0, 120), light, question, t: Date.now() })
    c.feedback = c.feedback.slice(-2000)
    saveJson('classes.json', classes)
    return { ok: true }
  },

  // ---------- F5 · Сынып пульсі (информатика сабағы) ----------
  // Оқушы аты мен ID-сы сақталмайды: тек кездейсоқ анонимді белгі (бір оқушы — бір дауыс, өзгертуге болады).
  // Мұғалім үлестірімді кемінде PULSE_MIN оқушы жауап бергенде ғана көреді.
  'POST /api/pulse/start': async (b) => {
    const c = classes[String(b.code || '')]
    if (!c) throw Object.assign(new Error('Сынып табылмады'), { status: 404 })
    pulses[c.code] = { id: crypto.randomUUID().slice(0, 8), topic: String(b.topic || 'Сабақ').slice(0, 80), obj: String(b.obj || '').slice(0, 16), grade: Number(b.grade) || null, started: Date.now(), votes: new Map() }
    return pulseView(c.code)
  },
  'POST /api/pulse/stop': async (b) => {
    const c = classes[String(b.code || '')], p = pulses[b.code]
    if (!c || !p) return { ok: true }
    const s = pulseCounts(p)
    if (s.n >= PULSE_MIN) { c.pulseHist = [...(c.pulseHist || []), { topic: p.topic, obj: p.obj, ...s, t: Date.now() }].slice(-60); saveJson('classes.json', classes) }
    delete pulses[b.code]
    return { ok: true, saved: s.n >= PULSE_MIN }
  },
  'GET /api/pulse/state': async (_b, url) => {
    const p = pulses[url.searchParams.get('code')]
    return p ? { active: true, id: p.id, topic: p.topic, obj: p.obj } : { active: false }
  },
  'POST /api/pulse/vote': async (b) => {
    const p = pulses[String(b.code || '')]
    if (!p || p.id !== b.id) throw Object.assign(new Error('Сабақ пульсі қазір жабық'), { status: 404 })
    if (!['got', 'mixed', 'lost'].includes(b.v)) throw Object.assign(new Error('Жауап қате'), { status: 400 })
    const tok = String(b.token || '')
    if (!/^[a-z0-9]{12,40}$/.test(tok)) throw Object.assign(new Error('Белгі қате'), { status: 400 })
    if (!p.votes.has(tok) && p.votes.size >= 200) throw Object.assign(new Error('Тым көп жауап'), { status: 429 })
    p.votes.set(tok, { v: b.v, t: Date.now() })
    return { ok: true }
  },
  'GET /api/pulse/view': async (_b, url) => pulseView(url.searchParams.get('code')),

  // ---------- F1 · Code Coach: шешімсіз ЖИ кеңесі ----------
  'POST /api/code-hint': async (b) => {
    const code = String(b.code || '').slice(0, 3000), task = String(b.task || '').slice(0, 600), err = String(b.error || '').slice(0, 400)
    const risk = detectRisk(code + ' ' + err)
    if (risk.level === 'high') { addAlert({ student: 'Code Coach', level: 'high', category: risk.category, excerpt: code.slice(0, 160), bot: 'code' }); return { text: crisisReply('', risk.category, 'teen'), source: 'safety' } }
    const level = Math.max(1, Math.min(3, Number(b.level) || 1))
    const tone = { frustrated: 'Оқушы қиналып жүр: алдымен бір сөйлеммен жылы қолда, сосын ең кішкентай келесі қадамды айт.', confused: 'Оқушы шатасып тұр: ұғымды қарапайым түсіндір.', bored: 'Оқушыға тым оңай: қысқа айтып, қосымша сынақ ұсын.' }[b.affect] || ''
    const text = await gemini({
      system: `Сен Ayala AI-дың Python бойынша мейірімді тәлімгерісің. ${Number(b.grade) || 8}-сынып оқушысымен тек қазақ тілінде сөйлес.
ЕРЕЖЕЛЕР: толық шешімді ЕШҚАШАН жазба; тапсырманың дайын кодын берме. Ең көбі 2 жолдық үзінді, ол да басқа мысалда.
Кеңес деңгейі ${level}: 1 — бағыттаушы сұрақ; 2 — қажетті ұғымды шағын мысалмен түсіндір; 3 — қатенің қай жолда екенін және не өзгерту керегін айт, бірақ дайын код жазба.
${tone} Жауап 4 сөйлемнен аспасын. Оқушының жеке деректерін сұрама.`,
      contents: [{ role: 'user', parts: [{ text: `Тапсырма: ${task}\nОқушының коды:\n${code}\nНәтиже/қате: ${err || 'жоқ'}` }] }],
      temperature: 0.4, maxTokens: 320,
    })
    return { text, source: 'gemini' }
  },

  // ---------- «Бірге» бөлмелері ----------
  'POST /api/rooms': async (b) => {
    let code = code6()
    while (rooms[code]) code = code6()
    const memberId = crypto.randomUUID()
    rooms[code] = {
      code, created: Date.now(),
      members: { [memberId]: { id: memberId, name: String(b.name || 'Дос').slice(0, 30), avatar: b.avatar || '🤖', status: null } },
      events: [], jar: [], pet: { xp: 0, hunger: 60, joy: 60, name: 'Біргебот' }, together: 0,
    }
    saveJson('rooms.json', rooms)
    return { code, memberId, room: publicRoom(rooms[code]) }
  },
  'POST /api/rooms/join': async (b) => {
    const room = rooms[String(b.code || '').toUpperCase().trim()]
    if (!room) throw Object.assign(new Error('Мұндай код табылмады'), { status: 404 })
    if (Object.keys(room.members).length >= 2 && !room.members[b.memberId]) throw Object.assign(new Error('Бөлмеде 2 дос бар'), { status: 409 })
    const memberId = b.memberId && room.members[b.memberId] ? b.memberId : crypto.randomUUID()
    room.members[memberId] = room.members[memberId] || { id: memberId, name: String(b.name || 'Дос').slice(0, 30), avatar: b.avatar || '🐱', status: null }
    pushEvent(room, memberId, 'join', { text: `${room.members[memberId].name} қосылды 🎉` })
    return { code: room.code, memberId, room: publicRoom(room) }
  },
  'GET /api/rooms/state': async (_b, url) => {
    const room = rooms[url.searchParams.get('code')]
    if (!room) throw Object.assign(new Error('Бөлме табылмады'), { status: 404 })
    const since = Number(url.searchParams.get('since') || 0)
    const me = url.searchParams.get('me')
    if (me && room.members[me]) room.members[me].seen = Date.now()
    return { room: publicRoom(room), events: room.events.filter(e => e.t > since) }
  },
  'POST /api/rooms/event': async (b) => {
    const room = rooms[b.code]
    if (!room || !room.members[b.memberId]) throw Object.assign(new Error('Бөлме табылмады'), { status: 404 })
    const m = room.members[b.memberId]
    const p = b.payload || {}
    if (b.type === 'status') m.status = { text: String(p.text || '').slice(0, 80), emoji: p.emoji, icon: String(p.icon || '').slice(0, 12), bg: p.bg, t: Date.now() }
    if (b.type === 'jar') { room.jar.push({ emoji: p.emoji, emo: String(p.emo || '').slice(0, 16), from: m.name, t: Date.now(), note: String(p.note || '').slice(0, 60) }); room.jar = room.jar.slice(-60) }
    if (b.type === 'react') { const e = room.events.find(x => x.id === p.id); if (e) e.react = p.emoji ? String(p.emoji).slice(0, 4) : null; return { room: publicRoom(room) } }
    if (b.type === 'pet' && p.action === 'sleep') room.pet.energy = Math.min(100, (room.pet.energy ?? 60) + 25)
    if (b.type === 'pet') {
      if (p.action === 'feed') room.pet.hunger = Math.min(100, room.pet.hunger + 20)
      if (p.action === 'play') room.pet.joy = Math.min(100, room.pet.joy + 20)
      room.pet.xp += 10
    }
    if (b.type === 'together') room.together += Math.min(Number(p.minutes) || 0, 60)
    if (b.type === 'msg') {
      const risk = detectRisk(String(p.text || ''))
      if (risk.level === 'high') addAlert({ student: m.name, level: 'high', category: risk.category, excerpt: String(p.text).slice(0, 160), bot: 'friends' })
      p.text = String(p.text || '').slice(0, 1000)
    }
    if ((b.type === 'photo' || b.type === 'audio') && String(p.data || p.src || '').length > 3_000_000) throw Object.assign(new Error('Файл 2 МБ-тан аспауы керек'), { status: 413 })
    pushEvent(room, b.memberId, b.type, p)
    return { ok: true, room: publicRoom(room) }
  },
}

function pushEvent(room, memberId, type, payload) {
  room.events.push({ id: crypto.randomUUID(), t: Date.now(), from: memberId, name: room.members[memberId]?.name, type, payload })
  let media = 0
  for (let i = room.events.length - 1; i >= 0; i--) {
    if (['photo', 'audio'].includes(room.events[i].type) && ++media > 20) room.events[i].payload = { removed: true }
  }
  room.events = room.events.slice(-200)
  saveJson('rooms.json', rooms)
}
// Мұғалімге тек жинақталған дерек: кемінде 5 жауап болмаса, эмоциялар көрсетілмейді
function classView(c) {
  const byLesson = {}
  for (const f of c.feedback) (byLesson[f.lesson] ||= []).push(f)
  const lessons = Object.entries(byLesson).map(([lesson, list]) => {
    const enough = list.length >= 5
    const moods = {}
    if (enough) for (const f of list) moods[f.mood] = (moods[f.mood] || 0) + 1
    const hard = {}
    if (enough) for (const f of list) if (f.hard) hard[f.hard] = (hard[f.hard] || 0) + 1
    const lights = { green: 0, yellow: 0, red: 0 }
    if (enough) for (const f of list) if (f.light) lights[f.light]++
    const questions = enough ? list.filter(f => f.question).slice(-10).map(f => f.question) : []
    return { lesson, count: list.length, enough, lights: enough ? lights : null, questions, clarity: enough ? +(list.reduce((s, f) => s + f.clarity, 0) / list.length).toFixed(2) : null, moods: enough ? moods : null, hard: enough ? Object.entries(hard).sort((a, b) => b[1] - a[1]).slice(0, 5) : null }
  })
  return { code: c.code, name: c.name, teacher: c.teacher, students: Object.values(c.students).map(({ id, name, progress }) => ({ id, name, progress })), tasks: c.tasks.map(t => ({ ...t, done: t.done.length })), lessons }
}

function publicRoom(r) {
  return { code: r.code, members: Object.values(r.members).map(({ id, name, avatar, status, seen }) => ({ id, name, avatar, status, online: seen && Date.now() - seen < 15000 })), jar: r.jar, pet: r.pet, together: r.together }
}

// ---------- Чат: жауап біртіндеп жазылады (SSE) ----------
async function chatStream(req, res) {
  const b = await readBody(req)
  const text = String(b.text || '').slice(0, 2000)
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', 'Access-Control-Allow-Origin': '*' })
  const sendEv = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`)
  const streamText = async (t) => { for (const part of t.match(/.{1,6}/gs) || []) { sendEv({ type: 'delta', text: part }); await new Promise(r => setTimeout(r, 18)) } }
  const risk = detectRisk(text)

  if (risk.level === 'high') {
    const alert = addAlert({ student: b.name || 'Оқушы', level: 'high', category: risk.category, excerpt: text.slice(0, 160), bot: b.bot })
    sendEv({ type: 'meta', source: 'safety', risk, alert: alert.id })
    await streamText(crisisReply(b.name, risk.category, b.age))
    sendEv({ type: 'done' }); return res.end()
  }
  if (risk.level === 'medium') addAlert({ student: b.name || 'Оқушы', level: 'medium', category: risk.category, excerpt: text.slice(0, 160), bot: b.bot })

  if (!(await checkKey())) { sendEv({ type: 'error', code: 'NO_KEY', risk }); return res.end() }

  const system = b.bot === 'roleplay' ? roleplayPrompt(b.role, b.scenario, b.age) : BOT_PROMPTS(b.bot, { name: b.name, age: b.age, mood: b.mood, pet: b.pet, lesson: b.lesson })
  const contents = (b.history || []).slice(-12).map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text).slice(0, 1200) }] }))
  contents.push({ role: 'user', parts: [{ text }] })
  sendEv({ type: 'meta', source: 'gemini', risk })
  let got = ''
  try {
    const sbody = { system_instruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.75, maxOutputTokens: 900, thinkingConfig: { thinkingBudget: 0 } } }
    let r
    try { r = await gfetch(`models/${MODEL}:streamGenerateContent?alt=sse`, sbody, { timeout: 25000 }) }
    catch (e) { if (!shouldFallback(e)) throw e; r = await gfetch(`models/${FALLBACK_MODEL}:streamGenerateContent?alt=sse`, sbody, { timeout: 30000 }) }
    if (!r.ok || !r.body) throw new Error('HTTP ' + r.status)
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ''
    let blocked = false
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1)
        if (!line.startsWith('data:')) continue
        try {
          const j = JSON.parse(line.slice(5))
          const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('')
          if (t) { got += t; sendEv({ type: 'delta', text: t }) }
          if (j.promptFeedback?.blockReason || j.candidates?.[0]?.finishReason === 'SAFETY') blocked = true
        } catch { /* бөлшек жол */ }
      }
    }
    if (!got || blocked) {
      addAlert({ student: b.name || 'Оқушы', level: 'medium', category: 'blocked', excerpt: text.slice(0, 160), bot: b.bot })
      sendEv({ type: 'meta', source: 'safety', risk: { level: 'medium', category: 'distress' } })
      await streamText((got ? '\n\n' : '') + crisisReply(b.name, 'distress', b.age))
    }
    sendEv({ type: 'done' })
  } catch (e) {
    if (!got) sendEv({ type: 'error', code: 'AI_ERROR', message: e.message, risk })
    else sendEv({ type: 'done' })
  }
  res.end()
}

// ---------- TTS (Gemini дауысы) ----------
async function tts(req, res) {
  const b = await readBody(req)
  const text = String(b.text || '').slice(0, 600)
  const voice = String(b.voice || 'Kore').replace(/[^A-Za-z]/g, '')
  const hash = crypto.createHash('sha1').update('v2|' + voice + '|' + text).digest('hex')
  const file = path.join(TTS_CACHE, hash + '.wav')
  if (fs.existsSync(file)) return send(res, 200, fs.readFileSync(file), { 'Content-Type': 'audio/wav', 'Cache-Control': 'max-age=86400' })
  checkDaily(req, '/api/tts') // кэштен берілген дауыс лимитке кірмейді
  // Тегін лимит әр TTS моделіне бөлек (кілтке күніне ~10) — біреуі біткенде келесі модельге ауысамыз
  const models = TTS_MODELS.filter(m => activeKeys(m).length)
  if (!models.length) return send(res, 503, { error: 'NO_KEY' })
  const body = { contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }
  let r, lastErr = ''
  for (const m of models) { try { r = await gfetch(`models/${m}:generateContent`, body, { timeout: 45000 }); break } catch (e) { lastErr = e.message; if (e.code === 'AI_TIMEOUT') break } }
  if (!r) return send(res, 503, { error: lastErr || 'TTS қолжетімсіз' })
  const data = await r.json().catch(() => ({}))
  const b64 = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data
  if (!r.ok || !b64) return send(res, 502, { error: data.error?.message || 'TTS қатесі' })
  const wav = pcmToWav(cleanPcm(Buffer.from(b64, 'base64')))
  fs.writeFile(file, wav, () => {})
  send(res, 200, wav, { 'Content-Type': 'audio/wav', 'Cache-Control': 'max-age=86400' })
}

// ---------- Статикалық файлдар (production) ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.apk': 'application/vnd.android.package-archive',
  '.mp3': 'audio/mpeg',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.wav': 'audio/wav',
}
function serveStatic(req, res, url) {
  let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '')
  let file = path.join(DIST, p)
  const missing = !file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()
  // Жоқ файл (ескі нұсқаның JS/CSS-і, сурет) — нақты 404; бетті тек «бет» сұрауларына береміз
  if (missing && path.extname(p) && !p.endsWith('.html')) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
  if (missing) file = path.join(DIST, 'index.html')
  if (!fs.existsSync(file)) return send(res, 404, 'Алдымен `npm run build` іске қосыңыз', { 'Content-Type': 'text/plain; charset=utf-8' })
  const ext = path.extname(file)
  // index.html мен sw.js ешқашан кэштелмейді; хэшті /assets/ — бір жылға
  const pp = p.split(path.sep).join('/')
  const cache = ext === '.html' || pp === 'sw.js' ? 'no-cache, no-store, must-revalidate' : pp.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache })
  fs.createReadStream(file).pipe(res)
}

await initDb(DATA)
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  if (req.method === 'OPTIONS') return send(res, 204, '')
  if (!url.pathname.startsWith('/api/')) return serveStatic(req, res, url)
  try {
    checkRateLimit(req)
    if (req.method === 'POST' && url.pathname !== '/api/tts') checkDaily(req, url.pathname)
    if (url.pathname === '/api/tts' && req.method === 'POST') return await tts(req, res)
    if (url.pathname === '/api/chat/stream' && req.method === 'POST') return await chatStream(req, res)
    const handler = routes[`${req.method} ${url.pathname}`]
    if (!handler) return send(res, 404, { error: 'Белгісіз API' })
    const body = req.method === 'POST' ? await readBody(req) : {}
    send(res, 200, await handler(body, url, req))
  } catch (e) {
    send(res, e.status || (e.code === 'NO_KEY' ? 503 : 500), { error: e.message, code: e.code })
  }
}).listen(PORT, () => console.log(`Ayala AI сервері: http://localhost:${PORT}  (Gemini кілттері: ${KEYS.length ? KEYS.length + ' дана' : 'жоқ — демо режим'})`))
