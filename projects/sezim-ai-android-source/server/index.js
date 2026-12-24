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
import { accountRoutes, needAdmin, authUser, seedSchoolAccounts } from './accounts.js'
import { cleanPcm } from './audio.js'
import { getReleaseStatus, setReleaseStatus, fetchExplanation } from './lessonExplanations.js'
import {
  listTeacherClasses, createLiveSession, listLiveSessions, lookupInviteCode,
  joinLiveSession, getLiveState, controlLiveSession, submitLiveWork,
  recordScoringCorrection, getLiveNotifications,
} from './liveSessions.js'
import {
  getJournalOverview, getJournalRecordDetail, saveRubricDraft, publishGrades,
  correctPublishedGrade, updateRubricTemplate, setMarkingPeriodStatus,
  updateParentLink, getJournalNotifications, exportJournalCsv,
  buildProgressReport, syncLiveSessionToJournal,
} from './gradeJournal.js'
import {
  getActivityOverview, recordActivityEvent, recordMoodCheckin,
  manageStudentShare, reviewHelperTopicTag, sendParentPraise,
} from './studentActivity.js'
import {
  submitWindowCheckin, submitUnderstandingPulse, getClassWellbeingSummary,
  listPairInvites, createPairInvite, respondPairInvite,
  createSupportRequest, listSupportRequests, buildSafeCompanionReply,
} from './companionSupport.js'
import { runVoiceCommand, runAiCompanionAssist, buildCompanionPromptParts } from './voiceCommand.js'
import {
  listNotificationsForActor, markNotificationRead, updateNotificationPrefs,
  resolveNotificationLink, sendScopedNotification,
  getTeacherRoster, inviteStudentToClass, decideMembership, moveStudentClass, removeStudentFromClass,
  listManagedAssignments, createManagedAssignment, updateManagedAssignment,
  getAdminSchoolOverview, createSchoolAccount, setAccountStatus, previewBulkImport, manageSchoolAnnouncement,
} from './schoolHub.js'
import {
  getRewardsOverview, claimMechanicReward, updateLeaderboardPreference, issueLessonCertificate,
} from './gameRewards.js'
import {
  issueOwnerFreshAuth, getOwnerMediaOverview, connectOwnerCredential, disconnectOwnerCredential,
  updateBudgetPolicy, createMediaJob, regenerateTranscriptLine, cancelMediaJob,
  publishMediaJob, getCachedLessonMedia, CANONICAL_DOMAIN,
} from './ownerMediaStudio.js'
import {
  getDemoWorkspaceState, demoStudentSubmit, demoTeacherGrade,
  demoParentPraise, demoAdminDraft, resetDemoWorkspace,
} from './demoWorkspace.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
try { process.loadEnvFile(path.join(ROOT, '..', '.env')) } catch { /* .env жоқ — демо режим */ }

const PORT = Number(process.env.PORT || 8787)
// ---------- Gemini / Vertex AI кілттері және модельдері ----------
// Тек бекітілген модельдер: автожауап → gemini-4-hydrogen, күрделі талдау → gemini-4-carbon, қазақша озвучка → gemini-3.8-flash-tts
const LEGACY_M = /^gemini-(1\.5|2\.0|2\.5|3\.0|3\.1|3\.5|3\.6|3\.7)/i
const pickModel = (val, def) => (val && !LEGACY_M.test(val) ? val : def)
const MODEL = pickModel(process.env.GEMINI_MODEL, 'gemini-4-hydrogen')
const DEEP_MODEL = pickModel(process.env.GEMINI_DEEP_MODEL || process.env.GEMINI_FALLBACK_MODEL, 'gemini-4-carbon')
const FALLBACK_MODEL = DEEP_MODEL
const TTS_MODEL = process.env.GEMINI_TTS_MODEL === 'gemini-3.8-flash-tts' ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-tts'
const TTS_MODELS = [TTS_MODEL]

let AI_PROVIDER = (process.env.AI_PROVIDER || (process.env.VERTEX_AI_API_KEY ? 'vertex' : 'aistudio')).toLowerCase()
let VERTEX_PROJECT = (process.env.VERTEX_AI_PROJECT || '').trim()
let VERTEX_LOCATION = (process.env.VERTEX_AI_LOCATION || 'global').trim() || 'global'
let KEYS = [...new Set(`${process.env.VERTEX_AI_API_KEY || ''},${process.env.GEMINI_API_KEYS || ''},${process.env.GEMINI_API_KEY || ''}`.split(/[,\s;]+/).map(s => s.trim()).filter(Boolean))]
const keyState = new Map() // key → { bad: true }  |  key|model → { until: ms, reason }
let keyStatus = null
const keyFingerprint = (k) => 'sha256:' + crypto.createHash('sha256').update(String(k || '')).digest('hex').slice(0, 8)
const nextDailyReset = () => { const d = new Date(); const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 8)); if (r <= d) r.setUTCDate(r.getUTCDate() + 1); return r.getTime() }
const activeKeys = (model = MODEL) => { const now = Date.now(); return KEYS.filter(k => { if (keyState.get(k)?.bad) return false; const q = keyState.get(k + '|' + model); return !(q?.until > now) }) }
const anyActive = () => activeKeys(MODEL).length > 0 || activeKeys(FALLBACK_MODEL).length > 0
const keyInfo = () => { const now = Date.now(); return { total: KEYS.length, active: activeKeys().length, fallbackActive: activeKeys(FALLBACK_MODEL).length, provider: AI_PROVIDER, project: VERTEX_PROJECT, location: VERTEX_LOCATION, list: KEYS.map((k, idx) => { const s = keyState.get(k), q = keyState.get(k + '|' + MODEL); return { id: `key-${idx + 1}`, fingerprint: keyFingerprint(k), state: s?.bad ? 'invalid' : q?.until > now ? q.reason : 'ok', until: q?.until > now ? q.until : null } }) } }
function markKey(k, reason, model = MODEL) {
  if (reason === 'invalid') keyState.set(k, { bad: true })
  else keyState.set(k + '|' + model, { until: reason === 'daily' ? nextDailyReset() : Date.now() + 65000, reason })
  console.log(`[AI/${AI_PROVIDER}] ${keyFingerprint(k)} (${model}) → ${reason}. Қалған кілттер: ${activeKeys(model).length}/${KEYS.length}`)
}
function endpointUrl(pathPart, provider = AI_PROVIDER, project = VERTEX_PROJECT, location = VERTEX_LOCATION) {
  if (provider === 'vertex') {
    const clean = pathPart.replace(/^\/+/, '')
    if (project) {
      const host = location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`
      return `https://${host}/v1/projects/${encodeURIComponent(project)}/locations/${encodeURIComponent(location)}/publishers/google/${clean}`
    }
    return `https://aiplatform.googleapis.com/v1/publishers/google/${clean}`
  }
  return `https://generativelanguage.googleapis.com/v1beta/${pathPart.replace(/^\/+/, '')}`
}
// Барлық Gemini / Vertex AI сұраныстары осы арқылы өтеді
async function gfetch(pathPart, body, { timeout = 45000, provider = AI_PROVIDER } = {}) {
  const model = (pathPart.match(/models\/([^:?]+)/) || [])[1] || MODEL
  const keys = activeKeys(model)
  if (!keys.length) throw Object.assign(new Error(KEYS.length ? 'Барлық кілттің лимиті бітті' : 'API кілт орнатылмаған'), { code: 'NO_KEY' })
  let lastMsg = ''
  for (const k of keys) {
    let r
    try {
      r = await fetch(endpointUrl(pathPart, provider), {
        method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
        body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeout),
      })
    } catch (e) {
      if (e.name === 'TimeoutError' || e.name === 'AbortError') throw Object.assign(new Error('ЖИ жауап бермеді (уақыт бітті)'), { code: 'AI_TIMEOUT', status: 504 })
      lastMsg = e.message; continue
    }
    if (r.ok) { keyStatus = true; return r }
    const txt = await r.text(); let msg = ''
    try { msg = JSON.parse(txt).error?.message || '' } catch { msg = txt.slice(0, 200) }
    lastMsg = msg
    if (r.status === 404 || /no longer available|is not found|limit: 0\b/i.test(msg)) throw Object.assign(new Error(msg || 'Модель қолжетімсіз'), { code: 'MODEL_GONE', status: 502 })
    if (r.status === 429 || /quota|exhaust|rate limit/i.test(msg)) { markKey(k, /per.?day|daily|PerDay/i.test(msg + txt) ? 'daily' : 'minute', model); continue }
    if (/API key not valid|API_KEY_INVALID|permission|PERMISSION_DENIED|API key expired|UNAUTHENTICATED/i.test(msg) || r.status === 401 || r.status === 403) { markKey(k, 'invalid'); continue }
    throw Object.assign(new Error(msg || `AI HTTP ${r.status}`), { code: 'AI_ERROR', status: r.status >= 500 ? 502 : 400 })
  }
  keyStatus = anyActive()
  throw Object.assign(new Error(lastMsg || 'Кілттер жұмыс істемейді'), { code: 'NO_KEY' })
}
const shouldFallback = (e) => e.code === 'MODEL_GONE' || (e.code === 'NO_KEY' && KEYS.length > 0) || e.code === 'AI_TIMEOUT' || /high demand|overloaded|UNAVAILABLE|unavailable|уақыт бітті/i.test(e.message)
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
  '/api/voice-command': +process.env.AI_DAILY_VOICE || 160,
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

// ---------- Gemini 4 (Hydrogen / Carbon) — жылдам minimal thinking режимі ----------
function makeGenConfig({ json = false, maxTokens = 600, deep = false } = {}) {
  return {
    maxOutputTokens: deep ? Math.max(maxTokens, 1200) : Math.max(maxTokens, 380),
    thinkingConfig: { thinkingLevel: deep ? 'low' : 'minimal' },
    ...(json ? { responseMimeType: 'application/json' } : {}),
  }
}
async function gemini({ system, contents, json = false, maxTokens = 2048, model = MODEL, deep = false }) {
  const chosen = deep ? DEEP_MODEL : model
  const body = {
    contents,
    generationConfig: makeGenConfig({ json, maxTokens, deep }),
  }
  if (system) body.system_instruction = { parts: [{ text: system }] }
  let res
  try { res = await gfetch(`models/${chosen}:generateContent`, body, { timeout: deep ? 45000 : 25000 }) } catch (e) {
    const alt = chosen === MODEL ? DEEP_MODEL : MODEL
    if (alt !== chosen && shouldFallback(e)) res = await gfetch(`models/${alt}:generateContent`, body, { timeout: 30000 })
    else throw e
  }
  const data = await res.json().catch(() => ({}))
  if (data.error) throw Object.assign(new Error(data.error.message), { code: 'AI_ERROR' })
  const cand = data.candidates?.[0]
  const text = (cand?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim()
  if (!text) throw Object.assign(new Error('Бос жауап: ' + (cand?.finishReason || data.promptFeedback?.blockReason || 'unknown')), { code: 'BLOCKED' })
  if (!json) return text
  try { return JSON.parse(text.replace(/^```json|```$/g, '').trim()) } catch { throw new Error('JSON талдау қатесі') }
}

const EMOTIONS = 'joy (қуаныш), sadness (мұң), fear (қорқыныш), anger (ашу), surprise (таңғалу), anxiety (мазасыздық), calm (тыныштық), disappointment (көңілсіздік)'
const EMOTION_SCHEMA = `Return ONLY JSON: {"emotion": one of [joy,sadness,fear,anger,surprise,anxiety,calm,disappointment], "confidence": 0-100 integer (be honest; lower it when the signal is weak or mixed), "secondary": same set or null, "explanation": "1-2 sentences in Kazakh addressed to the user with 'сен', gentle, starting with 'Сен ... болуың мүмкін'", "evidence": "short Kazakh quote/feature you based it on", "question": "a short Kazakh check-in question"}`

// Жұмыс істейтін кілт бар ма (Vertex AI немесе AI Studio арқылы тексереді)
async function pingModel(model, key, provider, project = VERTEX_PROJECT, location = VERTEX_LOCATION, timeout = 8000) {
  const url = endpointUrl(`models/${model}:generateContent`, provider, project, location)
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'OK' }] }], generationConfig: { maxOutputTokens: 16, thinkingConfig: { thinkingLevel: 'minimal' } } }),
    signal: AbortSignal.timeout(timeout),
  })
  if (r.ok || r.status === 429) return { ok: true, status: r.status }
  const txt = await r.text().catch(() => '')
  let msg = txt.slice(0, 180)
  try { msg = JSON.parse(txt).error?.message || msg } catch {}
  return { ok: false, status: r.status, msg }
}
async function checkKey(force = false) {
  if (!anyActive()) return (keyStatus = false)
  if (keyStatus === true && !force) return anyActive()
  const sample = activeKeys(MODEL).slice(0, 2)
  for (const k of sample) {
    try {
      const p1 = await pingModel(MODEL, k, AI_PROVIDER, VERTEX_PROJECT, VERTEX_LOCATION, 9000)
      if (p1.ok) { keyStatus = true; return true }
      if (p1.status === 401 || p1.status === 403) { markKey(k, 'invalid'); continue }
      const p2 = await pingModel(DEEP_MODEL, k, AI_PROVIDER, VERTEX_PROJECT, VERTEX_LOCATION, 9000)
      if (p2.ok) { keyStatus = true; return true }
      if (p2.status === 401 || p2.status === 403) { markKey(k, 'invalid'); continue }
    } catch {}
  }
  // Уақытша timeout кезінде keyStatus = false деп мәңгілікке бұғаттамаймыз
  return anyActive()
}

// ---------- HTTP көмекшілер ----------
function send(res, status, payload, headers = {}) {
  const body = typeof payload === 'string' || Buffer.isBuffer(payload) ? payload : JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Ayala-Actor, X-Ayala-Owner-Token',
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
  'GET /api/health': async () => ({ ok: true, ai: await checkKey(), canonicalOrigin: CANONICAL_DOMAIN, provider: AI_PROVIDER, model: MODEL, deepModel: DEEP_MODEL, tts: TTS_MODEL, db: dbMode(), keys: keyInfo() }),

  // Барлық ескі кілттерді тазалау (тек жергілікті компьютерден)
  'POST /api/config/clear': async (_b, _url, req) => {
    const ip = req.socket.remoteAddress || ''
    if (!/^(::1|127.0.0.1|::ffff:127.0.0.1)$/.test(ip)) throw Object.assign(new Error('Кілтті тек сервер тұрған компьютерден басқаруға болады'), { status: 403 })
    KEYS = []; keyState.clear(); keyStatus = false
    const envPath = path.join(ROOT, '..', '.env')
    if (fs.existsSync(envPath)) {
      let env = fs.readFileSync(envPath, 'utf8')
      env = env.replace(/^(GEMINI_API_KEY|GEMINI_API_KEYS|VERTEX_AI_API_KEY)=.*\r?\n?/gm, '')
      fs.writeFileSync(envPath, env)
    }
    return { ok: true, ai: false, keys: keyInfo() }
  },

  // Vertex AI / Gemini API кілтін орнату (ескі кілттерді өшіріп, тек жаңасын және бекітілген модельдерді сақтайды)
  'POST /api/config': async (b, _url, req) => {
    const ip = req.socket.remoteAddress || ''
    if (!/^(::1|127.0.0.1|::ffff:127.0.0.1)$/.test(ip)) throw Object.assign(new Error('Кілтті тек сервер тұрған компьютерден орнатуға болады'), { status: 403 })
    const incoming = [...new Set(String(b.keys || b.key || '').split(/[,\s;]+/).map(x => x.trim()).filter(x => /^[A-Za-z0-9_.-]{16,}$/.test(x)))]
    if (!incoming.length) throw Object.assign(new Error('Кілт форматы қате немесе тым қысқа'), { status: 400 })
    const reqProv = String(b.provider || 'auto').toLowerCase()
    const proj = String(b.project || '').trim()
    const loc = String(b.location || 'global').trim() || 'global'
    const provList = reqProv === 'vertex' ? ['vertex'] : reqProv === 'aistudio' ? ['aistudio'] : ['vertex', 'aistudio']

    let detectedProv = reqProv === 'aistudio' ? 'aistudio' : 'vertex'
    const results = []
    let modelStatus = { [MODEL]: null, [DEEP_MODEL]: null, [TTS_MODEL]: null }
    for (const k of incoming) {
      let ok = false, errMsg = ''
      for (const prov of provList) {
        try {
          const pH = await pingModel(MODEL, k, prov, proj, loc)
          if (pH.ok) {
            ok = true; detectedProv = prov; modelStatus[MODEL] = 'ok'
            const pC = await pingModel(DEEP_MODEL, k, prov, proj, loc).catch(e => ({ ok: false, msg: e.message }))
            modelStatus[DEEP_MODEL] = pC.ok ? 'ok' : (pC.msg || `HTTP ${pC.status}`)
            break
          }
          errMsg = `${prov}: ${pH.msg || 'HTTP ' + pH.status}`
        } catch (e) { errMsg = `${prov}: ${e.message}` }
      }
      results.push({ fingerprint: keyFingerprint(k), ok, err: ok ? '' : errMsg, raw: k })
    }
    const good = results.filter(x => x.ok).map(x => x.raw)
    if (!good.length && !b.forceSave) throw Object.assign(new Error('Кілт тексеруден өтпеді: ' + (results[0]?.err || 'Google қабылдамады')), { status: 400 })
    const finalKeys = good.length ? good : incoming

    // TTS тексеру (gemini-3.8-flash-tts)
    try {
      const tr = await fetch(endpointUrl(`models/${TTS_MODEL}:generateContent`, detectedProv, proj, loc), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': finalKeys[0] },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Сәлем!' }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }),
        signal: AbortSignal.timeout(15000),
      })
      modelStatus[TTS_MODEL] = tr.ok || tr.status === 429 ? 'ok' : `HTTP ${tr.status}`
    } catch (e) { modelStatus[TTS_MODEL] = e.message }

    // Әдепкі бойынша ескі кілттерді толығымен өшіріп, жаңа кілтпен ауыстырамыз
    AI_PROVIDER = detectedProv
    VERTEX_PROJECT = proj
    VERTEX_LOCATION = loc
    KEYS = b.replace === false ? [...new Set([...KEYS, ...finalKeys])] : finalKeys
    keyState.clear()
    keyStatus = good.length > 0 ? true : null

    const envPath = path.join(ROOT, '..', '.env')
    let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : ''
    const eol = env.includes('\r\n') ? '\r\n' : '\n'
    // Ескі кілттер мен ескі модельдерді өшіреміз
    env = env.replace(/^(GEMINI_API_KEY|GEMINI_API_KEYS|VERTEX_AI_API_KEY|AI_PROVIDER|VERTEX_AI_PROJECT|VERTEX_AI_LOCATION|GEMINI_MODEL|GEMINI_DEEP_MODEL|GEMINI_FALLBACK_MODEL|GEMINI_TTS_MODEL)=.*\r?\n?/gm, '')
    const block = [
      `AI_PROVIDER=${AI_PROVIDER}`,
      AI_PROVIDER === 'vertex' ? `VERTEX_AI_API_KEY=${KEYS.join(',')}` : `GEMINI_API_KEYS=${KEYS.join(',')}`,
      ...(VERTEX_PROJECT ? [`VERTEX_AI_PROJECT=${VERTEX_PROJECT}`] : []),
      `VERTEX_AI_LOCATION=${VERTEX_LOCATION}`,
      `GEMINI_MODEL=${MODEL}`,
      `GEMINI_DEEP_MODEL=${DEEP_MODEL}`,
      `GEMINI_TTS_MODEL=${TTS_MODEL}`,
    ].join(eol)
    env = env.replace(/\s*$/, '') + (env.trim() ? eol : '') + block + eol
    fs.writeFileSync(envPath, env, 'utf8')
    return { ok: true, ai: !!good.length, provider: AI_PROVIDER, models: modelStatus, checked: results.map(({ fingerprint, ok, err }) => ({ fingerprint, ok, err })), keys: keyInfo() }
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
      reply = await gemini({ system, contents, maxTokens: b.deep ? 1600 : 520, deep: !!b.deep })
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

  // Дауыспен басқару + сабақ ЖИ көмекшісі (аудио не мәтін → әрекет + қазақша жауап)
  'POST /api/voice-command': async (b) => runVoiceCommand({ body: b, gemini, splitDataUrl, addAlert }),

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

  // ---------- 04-кезең: Сабақ түсіндірмесі мен жауап кілтін серверлік бақылау ----------
  'GET /api/lessons/release-status': async (_b, url) => getReleaseStatus(
    url.searchParams.get('lessonId') || '',
    url.searchParams.get('sessionId') || 'practice',
  ),
  'POST /api/lessons/release': async (b) => setReleaseStatus({
    lessonId: String(b.lessonId || ''),
    sessionId: String(b.sessionId || 'practice'),
    released: b.released !== false,
    actorRole: String(b.role || 'student'),
  }),
  'GET /api/lessons/explanation': async (_b, url) => fetchExplanation({
    lessonId: url.searchParams.get('lessonId') || '',
    sessionId: url.searchParams.get('sessionId') || 'practice',
    itemId: url.searchParams.get('itemId') || '',
    role: url.searchParams.get('role') || 'student',
    attempted: url.searchParams.get('attempted') === '1',
  }),

  // ---------- 06-кезең: Тірі сынып сессиялары және авторландырылған QR-қосылу ----------
  'GET /api/live/classes': async (_b, _url, req) => ({ ok: true, classes: listTeacherClasses(resolveLiveActor(req)) }),
  'POST /api/live/sessions': async (b, _url, req) => ({
    ok: true,
    session: createLiveSession({
      actor: resolveLiveActor(req),
      classId: b.classId,
      lessonId: b.lessonId,
      initialStatus: b.initialStatus || 'waiting',
      allowRecap: b.allowRecap !== false,
    }),
  }),
  'GET /api/live/sessions': async (_b, _url, req) => ({ ok: true, sessions: listLiveSessions(resolveLiveActor(req)) }),
  'GET /api/live/lookup': async (_b, url) => lookupInviteCode(url.searchParams.get('code') || ''),
  'POST /api/live/join': async (b, _url, req) => ({
    ok: true,
    session: joinLiveSession({
      actor: resolveLiveActor(req),
      code: b.code,
      sessionId: b.sessionId,
      deviceId: b.deviceId || 'web',
    }),
  }),
  'GET /api/live/state': async (_b, url, req) => ({
    ok: true,
    session: getLiveState({
      actor: resolveLiveActor(req),
      sessionId: url.searchParams.get('sessionId') || url.searchParams.get('code') || '',
      deviceId: url.searchParams.get('deviceId') || 'web',
    }),
  }),
  'POST /api/live/control': async (b, _url, req) => {
    const session = controlLiveSession({
      actor: resolveLiveActor(req),
      sessionId: b.sessionId,
      action: b.action,
      stageIdx: b.stageIdx,
      allowRecap: b.allowRecap,
    })
    if (b.action === 'finish') syncLiveSessionToJournal(session)
    return { ok: true, session }
  },
  'POST /api/live/submit': async (b, _url, req) => {
    const actor = resolveLiveActor(req)
    const result = submitLiveWork({
      actor,
      sessionId: b.sessionId,
      clientSubmissionKey: b.clientSubmissionKey,
      payload: b.payload || {},
      mode: b.mode || 'live',
    })
    try {
      const liveState = getLiveState({ actor, sessionId: b.sessionId, deviceId: 'journal-sync' })
      syncLiveSessionToJournal(liveState, { studentId: actor?.id, submission: result.submission })
    } catch { /* синхрондау қосымша */ }
    return result
  },
  'POST /api/live/correct': async (b, _url, req) => recordScoringCorrection({
    actor: resolveLiveActor(req),
    sessionId: b.sessionId,
    studentId: b.studentId,
    field: b.field,
    newValue: b.newValue,
    reason: b.reason,
  }),
  'GET /api/live/notifications': async (_b, _url, req) => {
    const a = resolveLiveActor(req)
    if (!a) throw Object.assign(new Error('Алдымен аккаунтқа кіріңіз'), { status: 401, code: 'UNAUTHENTICATED' })
    return { ok: true, notifications: getLiveNotifications() }
  },

  // ---------- 07-кезең: Мектеп баға журналы, рубрикамен тексеру және рөлдік RBAC ----------
  'GET /api/journal/overview': async (_b, url, req) => getJournalOverview(
    resolveLiveActor(req),
    Object.fromEntries(url.searchParams.entries()),
  ),
  'GET /api/journal/record': async (_b, url, req) => getJournalRecordDetail(
    resolveLiveActor(req),
    url.searchParams.get('id') || '',
  ),
  'POST /api/journal/draft': async (b, _url, req) => saveRubricDraft({
    actor: resolveLiveActor(req),
    recordId: b.recordId,
    quizPoints: b.quizPoints,
    criterionScores: b.criterionScores,
    studentFeedback: b.studentFeedback,
    parentFeedback: b.parentFeedback,
    privateTeacherNote: b.privateTeacherNote,
    status: b.status || 'reviewed',
    reason: b.reason || '',
    expectedVersion: b.expectedVersion,
    idempotencyKey: b.idempotencyKey,
  }),
  'POST /api/journal/publish': async (b, _url, req) => publishGrades({
    actor: resolveLiveActor(req),
    recordIds: b.recordIds || (b.recordId ? [b.recordId] : []),
    confirmBulk: !!b.confirmBulk,
    expectedVersions: b.expectedVersions || {},
    idempotencyKey: b.idempotencyKey,
  }),
  'POST /api/journal/correct': async (b, _url, req) => correctPublishedGrade({
    actor: resolveLiveActor(req),
    recordId: b.recordId,
    quizPoints: b.quizPoints,
    criterionScores: b.criterionScores,
    studentFeedback: b.studentFeedback,
    parentFeedback: b.parentFeedback,
    reason: b.reason,
    expectedVersion: b.expectedVersion,
    idempotencyKey: b.idempotencyKey,
  }),
  'POST /api/journal/rubric-template': async (b, _url, req) => updateRubricTemplate({
    actor: resolveLiveActor(req),
    lessonId: b.lessonId,
    criteria: b.criteria,
    conversionRule: b.conversionRule,
  }),
  'POST /api/journal/period': async (b, _url, req) => setMarkingPeriodStatus({
    actor: resolveLiveActor(req),
    term: b.term,
    status: b.status,
    reason: b.reason,
  }),
  'POST /api/journal/parent-links': async (b, _url, req) => updateParentLink({
    actor: resolveLiveActor(req),
    parentId: b.parentId,
    studentId: b.studentId,
    status: b.status,
    parentName: b.parentName,
    studentName: b.studentName,
    classId: b.classId,
  }),
  'GET /api/journal/notifications': async (_b, _url, req) => {
    const a = resolveLiveActor(req)
    if (!a) throw Object.assign(new Error('Алдымен аккаунтқа кіріңіз'), { status: 401, code: 'UNAUTHENTICATED' })
    return { ok: true, notifications: getJournalNotifications(a) }
  },
  'GET /api/journal/report': async (_b, url, req) => buildProgressReport(
    resolveLiveActor(req),
    url.searchParams.get('studentId') || '',
  ),

  // ---------- 08-кезең: Оқушы белсенділігі (Student Activity) және 4 рөлдің кеңістіктері ----------
  'GET /api/activity/overview': async (_b, url, req) => getActivityOverview(
    resolveLiveActor(req),
    Object.fromEntries(url.searchParams.entries()),
  ),
  'POST /api/activity/event': async (b, _url, req) => recordActivityEvent({
    actor: resolveLiveActor(req),
    eventType: b.eventType,
    lessonId: b.lessonId,
    tagId: b.tagId,
    hintLevel: b.hintLevel,
    aiSuggested: !!b.aiSuggested,
    meta: b.meta || {},
  }),
  'POST /api/activity/mood': async (b, _url, req) => recordMoodCheckin({
    actor: resolveLiveActor(req),
    mood: b.mood,
    mode: b.mode || 'private',
    shortNote: b.shortNote || '',
    sharedWith: b.sharedWith || [],
    skip: !!b.skip,
  }),
  'POST /api/activity/share': async (b, _url, req) => manageStudentShare({
    actor: resolveLiveActor(req),
    kind: b.kind || 'excerpt',
    action: b.action || 'share',
    id: b.id || '',
    lessonId: b.lessonId || 'g8-for',
    tagId: b.tagId || '',
    excerpt: b.excerpt || '',
    sharedWith: b.sharedWith || ['teacher'],
  }),
  'POST /api/activity/tag-review': async (b, _url, req) => reviewHelperTopicTag({
    actor: resolveLiveActor(req),
    helperEventId: b.helperEventId,
    newTagId: b.newTagId,
  }),
  'POST /api/activity/praise': async (b, _url, req) => sendParentPraise({
    actor: resolveLiveActor(req),
    studentId: b.studentId,
    message: b.message,
  }),

  // ---------- 09-кезең: Ayala көмекшісі, 5 қолдау қызметі және сынып тексерістері ----------
  'POST /api/companion/checkin': async (b, _url, req) => submitWindowCheckin({
    actor: resolveLiveActor(req),
    lessonId: b.lessonId,
    classId: b.classId,
    window: b.window || 'start',
    mood: b.mood,
    skipped: !!b.skipped,
    visibility: b.visibility || 'private',
    sharedWith: b.sharedWith || [],
  }),
  'POST /api/companion/pulse': async (b, _url, req) => submitUnderstandingPulse({
    actor: resolveLiveActor(req),
    lessonId: b.lessonId,
    classId: b.classId,
    level: b.level,
  }),
  'GET /api/companion/class-summary': async (_b, url, req) => getClassWellbeingSummary(
    resolveLiveActor(req),
    Object.fromEntries(url.searchParams.entries()),
  ),
  'GET /api/companion/pair-list': async (_b, url, req) => listPairInvites(
    resolveLiveActor(req),
    Object.fromEntries(url.searchParams.entries()),
  ),
  'POST /api/companion/pair-invite': async (b, _url, req) => createPairInvite({
    actor: resolveLiveActor(req),
    toStudentId: b.toStudentId,
    lessonId: b.lessonId,
    activityKind: b.activityKind || 'topic_practice',
  }),
  'POST /api/companion/pair-respond': async (b, _url, req) => respondPairInvite({
    actor: resolveLiveActor(req),
    inviteId: b.inviteId,
    decision: b.decision,
  }),
  'POST /api/companion/support-request': async (b, _url, req) => createSupportRequest({
    actor: resolveLiveActor(req),
    recipientRole: b.recipientRole,
    note: b.note,
    shareLessonTopic: !!b.shareLessonTopic,
    shareMood: !!b.shareMood,
    lessonId: b.lessonId,
    mood: b.mood,
    urgent: !!b.urgent,
  }),
  'GET /api/companion/support-requests': async (_b, _url, req) => listSupportRequests(resolveLiveActor(req)),
  'POST /api/companion/assist': async (b) => ({
    ok: true,
    ...(await runAiCompanionAssist({ body: b, gemini, fallbackFn: buildSafeCompanionReply, addAlert })),
  }),

  // ---------- 10-кезең: Хабарламалар орталығы (қоңырауша) және мектепті басқару ----------
  'GET /api/notifications': async (_b, url, req) => listNotificationsForActor(
    resolveLiveActor(req),
    { category: url.searchParams.get('category') || 'all' },
  ),
  'POST /api/notifications/read': async (b, _url, req) => markNotificationRead({
    actor: resolveLiveActor(req),
    id: b.id,
    all: !!b.all,
  }),
  'POST /api/notifications/prefs': async (b, _url, req) => updateNotificationPrefs({
    actor: resolveLiveActor(req),
    categories: b.categories,
    sound: b.sound,
    motion: b.motion,
  }),
  'GET /api/notifications/resolve': async (_b, url, req) => resolveNotificationLink(
    resolveLiveActor(req),
    url.searchParams.get('id') || '',
  ),
  'POST /api/notifications/send': async (b, _url, req) => sendScopedNotification({
    actor: resolveLiveActor(req),
    category: b.category,
    title: b.title,
    preview: b.preview,
    classId: b.classId,
    recipientStudentId: b.recipientStudentId,
    scope: b.scope,
    href: b.href,
    targetType: b.targetType,
    targetId: b.targetId,
    dedupeKey: b.dedupeKey,
  }),
  'GET /api/school/roster': async (_b, url, req) => getTeacherRoster(
    resolveLiveActor(req),
    { classId: url.searchParams.get('classId') || 'cls-8a' },
  ),
  'POST /api/school/roster/invite': async (b, _url, req) => inviteStudentToClass({
    actor: resolveLiveActor(req),
    classId: b.classId,
    studentId: b.studentId,
  }),
  'POST /api/school/roster/membership': async (b, _url, req) => decideMembership({
    actor: resolveLiveActor(req),
    enrollmentId: b.enrollmentId,
    decision: b.decision,
  }),
  'POST /api/school/roster/move': async (b, _url, req) => moveStudentClass({
    actor: resolveLiveActor(req),
    enrollmentId: b.enrollmentId,
    targetClassId: b.targetClassId,
  }),
  'POST /api/school/roster/remove': async (b, _url, req) => removeStudentFromClass({
    actor: resolveLiveActor(req),
    enrollmentId: b.enrollmentId,
    reason: b.reason,
    confirmed: !!b.confirmed,
  }),
  'GET /api/school/assignments': async (_b, url, req) => listManagedAssignments(
    resolveLiveActor(req),
    { classId: url.searchParams.get('classId') || 'all' },
  ),
  'POST /api/school/assignments': async (b, _url, req) => createManagedAssignment({
    actor: resolveLiveActor(req),
    classId: b.classId,
    lessonId: b.lessonId,
    title: b.title,
    instructions: b.instructions,
    dueAt: b.dueAt,
    timezone: b.timezone,
    allowResubmission: b.allowResubmission,
    status: b.status,
  }),
  'POST /api/school/assignments/update': async (b, _url, req) => updateManagedAssignment({
    actor: resolveLiveActor(req),
    assignmentId: b.assignmentId,
    action: b.action,
    title: b.title,
    instructions: b.instructions,
    dueAt: b.dueAt,
    allowResubmission: b.allowResubmission,
  }),
  'GET /api/school/admin': async (_b, _url, req) => getAdminSchoolOverview(resolveLiveActor(req)),
  'POST /api/school/admin/accounts': async (b, _url, req) => createSchoolAccount({
    actor: resolveLiveActor(req),
    name: b.name,
    email: b.email,
    role: b.role,
    classId: b.classId,
  }),
  'POST /api/school/admin/account-status': async (b, _url, req) => setAccountStatus({
    actor: resolveLiveActor(req),
    accountId: b.accountId,
    status: b.status,
    reason: b.reason,
  }),
  'POST /api/school/admin/import-preview': async (b, _url, req) => previewBulkImport({
    actor: resolveLiveActor(req),
    rows: b.rows,
  }),
  'POST /api/school/admin/announcements': async (b, _url, req) => manageSchoolAnnouncement({
    actor: resolveLiveActor(req),
    id: b.id,
    action: b.action,
    title: b.title,
    body: b.body,
    scope: b.scope,
    status: b.status,
    scheduledFor: b.scheduledFor,
  }),

  // ---------- 11-кезең: 12 оқу ойын механикасы, таңдамалы рейтинг және шартты сертификаттар ----------
  'GET /api/rewards/overview': async (_b, url, req) => getRewardsOverview(
    resolveLiveActor(req),
    { lessonId: url.searchParams.get('lessonId') || 'g8-for', classId: url.searchParams.get('classId') || '' },
  ),
  'POST /api/rewards/claim': async (b, _url, req) => claimMechanicReward({
    actor: resolveLiveActor(req),
    lessonId: b.lessonId,
    mechanicId: b.mechanicId,
    detail: b.detail || '',
  }),
  'POST /api/rewards/leaderboard-pref': async (b, _url, req) => updateLeaderboardPreference({
    actor: resolveLiveActor(req),
    optedIn: b.optedIn,
    alias: b.alias,
    classId: b.classId,
    teacherEnabled: b.teacherEnabled,
  }),
  'POST /api/rewards/certificate/issue': async (b, _url, req) => issueLessonCertificate({
    actor: resolveLiveActor(req),
    lessonId: b.lessonId,
    requestedType: b.requestedType || 'mastery',
    isDemo: b.isDemo !== false,
    teacherApproved: !!b.teacherApproved,
  }),

  // ---------- 12-кезең: Жоба иесінің (Owner) AI/Медиа баптаулары және Media Studio ----------
  'POST /api/owner/auth': async (b, _url, req) => {
    const ip = req.socket?.remoteAddress || ''
    const isLocalhost = /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(ip)
    return issueOwnerFreshAuth({
      actor: resolveLiveActor(req),
      passphrase: String(b.passphrase || ''),
      isLocalhost,
    })
  },
  'GET /api/owner/overview': async (_b, _url, req) => getOwnerMediaOverview(resolveLiveActor(req)),
  'POST /api/owner/credential/connect': async (b, _url, req) => connectOwnerCredential({
    actor: resolveLiveActor(req),
    ownerToken: String(req.headers['x-ayala-owner-token'] || b.ownerToken || ''),
    providerType: b.providerType || 'vertex_ai',
    environment: b.environment || 'staging',
    apiKey: String(b.apiKey || ''),
    enableVideo: !!b.enableVideo,
  }),
  'POST /api/owner/credential/disconnect': async (b, _url, req) => disconnectOwnerCredential({
    actor: resolveLiveActor(req),
    ownerToken: String(req.headers['x-ayala-owner-token'] || b.ownerToken || ''),
  }),
  'POST /api/owner/budget': async (b, _url, req) => updateBudgetPolicy({
    actor: resolveLiveActor(req),
    policy: b.policy || b,
  }),
  'POST /api/owner/media/jobs': async (b, _url, req) => createMediaJob({
    actor: resolveLiveActor(req),
    lessonId: b.lessonId || 'g8-for',
    template: b.template || 'lesson_storyboard',
    durationSec: b.durationSec || 8,
    transcriptLines: b.transcriptLines || null,
    idempotencyKey: b.idempotencyKey || '',
    isDemoWorkspace: !!b.isDemoWorkspace,
    extraPayload: b.extraPayload || {},
  }),
  'POST /api/owner/media/regenerate-line': async (b, _url, req) => regenerateTranscriptLine({
    actor: resolveLiveActor(req),
    jobId: b.jobId,
    lineIndex: Number(b.lineIndex),
    newText: b.newText,
  }),
  'POST /api/owner/media/cancel': async (b, _url, req) => cancelMediaJob({
    actor: resolveLiveActor(req),
    jobId: b.jobId,
  }),
  'POST /api/owner/media/publish': async (b, _url, req) => publishMediaJob({
    actor: resolveLiveActor(req),
    jobId: b.jobId,
  }),
  'GET /api/media/lesson': async (_b, url) => getCachedLessonMedia(url.searchParams.get('lessonId') || 'g8-for'),

  // ---------- 13-кезең: 4 рөлді оқшауланған ДЕМО кеңістік (Isolated Demo Namespace) ----------
  'GET /api/demo/state': async (_b, url) => getDemoWorkspaceState({
    role: url.searchParams.get('role') || 'student',
    childId: url.searchParams.get('childId') || 'stu-asel',
    includeOwnerPreview: url.searchParams.get('ownerPreview') === '1',
  }),
  'POST /api/demo/student-submit': async (b) => demoStudentSubmit({
    studentId: b.studentId || 'stu-asel',
    recordId: b.recordId || 'drec-asel-d4',
    codeSample: b.codeSample || '',
    companionResetUsed: b.companionResetUsed !== false,
  }),
  'POST /api/demo/teacher-grade': async (b) => demoTeacherGrade({
    recordId: b.recordId || 'drec-asel-d4',
    action: b.action || 'publish',
    quizPoints: b.quizPoints,
    practicePoints: b.practicePoints,
    studentFeedback: b.studentFeedback,
    parentFeedback: b.parentFeedback,
  }),
  'POST /api/demo/parent-praise': async (b) => demoParentPraise({
    studentId: b.studentId || 'stu-asel',
    message: b.message,
  }),
  'POST /api/demo/admin-draft': async (b) => demoAdminDraft({
    title: b.title,
    body: b.body,
  }),
  'POST /api/demo/reset': async () => resetDemoWorkspace(),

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

function resolveLiveActor(req) {
  const real = authUser(req)
  if (real) {
    return { id: real.id, name: real.name, role: real.role, classId: real.classId || '' }
  }
  try {
    needAdmin(req)
    return { id: 'admin', name: 'Әкімші', role: 'admin', classId: '' }
  } catch { /* әкімші токені емес */ }
  const h = req.headers['x-ayala-actor']
  if (!h) return null
  try {
    const parsed = JSON.parse(decodeURIComponent(String(h)))
    if (parsed && parsed.id && ['student', 'teacher', 'parent', 'admin', 'owner'].includes(parsed.role)) {
      return {
        id: String(parsed.id).slice(0, 60),
        name: String(parsed.name || 'Пайдаланушы').slice(0, 60),
        role: parsed.role,
        classId: String(parsed.classId || '').slice(0, 40),
      }
    }
  } catch { /* жарамсыз тақырып */ }
  return null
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

  if (!anyActive()) { sendEv({ type: 'error', code: 'NO_KEY', risk }); return res.end() }

  const system = b.bot === 'roleplay' ? roleplayPrompt(b.role, b.scenario, b.age) : BOT_PROMPTS(b.bot, { name: b.name, age: b.age, mood: b.mood, pet: b.pet, lesson: b.lesson })
  const contents = (b.history || []).slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text).slice(0, 900) }] }))
  contents.push({ role: 'user', parts: [{ text }] })
  sendEv({ type: 'meta', source: 'gemini', risk })
  let got = ''
  try {
    const chosen = b.deep ? DEEP_MODEL : MODEL
    const alt = chosen === MODEL ? DEEP_MODEL : MODEL
    const sbody = { system_instruction: { parts: [{ text: system }] }, contents, generationConfig: makeGenConfig({ maxTokens: b.deep ? 1600 : 560, deep: !!b.deep }) }
    let r
    try { r = await gfetch(`models/${chosen}:streamGenerateContent?alt=sse`, sbody, { timeout: 22000 }) }
    catch (e) { if (alt === chosen || !shouldFallback(e)) throw e; r = await gfetch(`models/${alt}:streamGenerateContent?alt=sse`, sbody, { timeout: 25000 }) }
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
          const t = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('')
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

// ---------- Сабақ ішіндегі Ayala көмекшісі: лезде ағындық жауап (SSE) ----------
async function companionStream(req, res) {
  const b = await readBody(req)
  const { mode, lessonId, plan, userText, consentedCode, hintLevel, assistantName, pose, system, userPart } = buildCompanionPromptParts(b)
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', 'Access-Control-Allow-Origin': '*' })
  const sendEv = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`)
  const risk = detectRisk(userText)
  if (risk.level === 'high') {
    addAlert({ student: b.name || 'Оқушы', level: 'high', category: risk.category, excerpt: userText.slice(0, 160), bot: `companion-${mode}` })
    sendEv({ type: 'meta', assistantName: 'Сезім', pose: 'listening', source: 'safety', risk })
    sendEv({ type: 'delta', text: crisisReply(b.name || 'Оқушы', risk.category, plan?.ageBand || 'teen') })
    sendEv({ type: 'done' }); return res.end()
  }
  if (!anyActive()) {
    const fb = buildSafeCompanionReply({ mode, lessonId, hintLevel, userText, consentedCode })
    sendEv({ type: 'meta', assistantName: fb.assistantName, pose: fb.pose, source: 'fallback', risk })
    sendEv({ type: 'delta', text: fb.reply })
    sendEv({ type: 'done' }); return res.end()
  }
  sendEv({ type: 'meta', assistantName, pose, source: 'gemini', risk })
  let got = ''
  try {
    const sbody = {
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: userPart }] }],
      generationConfig: makeGenConfig({ maxTokens: 420, deep: false }),
    }
    const r = await gfetch(`models/${MODEL}:streamGenerateContent?alt=sse`, sbody, { timeout: 20000 })
    if (!r.ok || !r.body) throw new Error('HTTP ' + r.status)
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ''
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
          const t = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('')
          if (t) { got += t; sendEv({ type: 'delta', text: t }) }
        } catch { /* бөлшек жол */ }
      }
    }
    if (!got) {
      const fb = buildSafeCompanionReply({ mode, lessonId, hintLevel, userText, consentedCode })
      sendEv({ type: 'delta', text: fb.reply })
    }
    sendEv({ type: 'done' })
  } catch {
    if (!got) {
      const fb = buildSafeCompanionReply({ mode, lessonId, hintLevel, userText, consentedCode })
      sendEv({ type: 'delta', text: fb.reply })
    }
    sendEv({ type: 'done' })
  }
  res.end()
}

// ---------- TTS (Gemini 3.8 Flash TTS — қазақша дауыс) ----------
async function tts(req, res) {
  const b = await readBody(req)
  const text = String(b.text || '').slice(0, 600)
  const voice = String(b.voice || 'Kore').replace(/[^A-Za-z0-9_-]/g, '')
  const hash = crypto.createHash('sha1').update('v3-3.8|' + voice + '|' + text).digest('hex')
  const file = path.join(TTS_CACHE, hash + '.wav')
  if (fs.existsSync(file)) return send(res, 200, fs.readFileSync(file), { 'Content-Type': 'audio/wav', 'Cache-Control': 'max-age=86400' })
  checkDaily(req, '/api/tts') // кэштен берілген дауыс лимитке кірмейді
  const models = TTS_MODELS.filter(m => activeKeys(m).length)
  if (!models.length) return send(res, 503, { error: 'NO_KEY' })
  const body = { contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }
  let r, lastErr = ''
  for (const m of models) { try { r = await gfetch(`models/${m}:generateContent`, body, { timeout: 45000 }); break } catch (e) { lastErr = e.message; if (e.code === 'AI_TIMEOUT') break } }
  if (!r) return send(res, 503, { error: lastErr || 'TTS қолжетімсіз' })
  const data = await r.json().catch(() => ({}))
  const inline = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData
  const b64 = inline?.data
  if (!r.ok || !b64) return send(res, 502, { error: data.error?.message || 'TTS қатесі' })
  const raw = Buffer.from(b64, 'base64')
  // Gemini 3.8 Flash TTS әдепкі бойынша дайын RIFF/WAV қайтаруы мүмкін — екі рет орамау үшін тексереміз
  const isWav = raw.length >= 12 && raw.subarray(0, 4).toString('ascii') === 'RIFF'
  const wav = isWav ? raw : pcmToWav(cleanPcm(raw))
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
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
function serveStatic(req, res, url) {
  const apkUrl = process.env.AYALA_APK_URL || ''
  if (apkUrl && (url.pathname === '/ayala-ai.apk' || url.pathname === '/Ayala-AI.apk')) {
    res.writeHead(302, { Location: apkUrl, 'Cache-Control': 'no-store' })
    return res.end()
  }
  let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '')
  let file = path.join(DIST, p)
  const missing = !file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()
  // Жоқ файл (ескі нұсқаның JS/CSS-і, сурет) — нақты 404; бетті тек «бет» сұрауларына береміз
  if (missing && path.extname(p) && !p.endsWith('.html')) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
  if (missing) file = path.join(DIST, 'index.html')
  if (!fs.existsSync(file)) return send(res, 404, 'Алдымен `npm run build` іске қосыңыз', { 'Content-Type': 'text/plain; charset=utf-8' })
  const ext = path.extname(file)
  const stat = fs.statSync(file)
  // index.html мен sw.js ешқашан кэштелмейді; хэшті /assets/ — бір жылға
  const pp = p.split(path.sep).join('/')
  const cache = ext === '.html' || pp === 'sw.js' ? 'no-cache, no-store, must-revalidate' : (pp.startsWith('assets/') || pp.startsWith('fonts/')) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cache,
    ...(ext === '.apk' ? { 'Content-Disposition': 'attachment; filename="Ayala-AI.apk"' } : {}),
  }
  res.writeHead(200, headers)
  if (req.method === 'HEAD') return res.end()
  fs.createReadStream(file).pipe(res)
}

await initDb(DATA)
await seedSchoolAccounts()
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  if (req.method === 'OPTIONS') return send(res, 204, '')
  if (!url.pathname.startsWith('/api/')) return serveStatic(req, res, url)
  try {
    checkRateLimit(req)
    if (req.method === 'POST' && url.pathname !== '/api/tts') checkDaily(req, url.pathname)
    if (url.pathname === '/api/tts' && req.method === 'POST') return await tts(req, res)
    if (url.pathname === '/api/chat/stream' && req.method === 'POST') return await chatStream(req, res)
    if (url.pathname === '/api/companion/assist/stream' && req.method === 'POST') return await companionStream(req, res)
    if (url.pathname === '/api/journal/export' && req.method === 'GET') {
      const csv = exportJournalCsv(resolveLiveActor(req), Object.fromEntries(url.searchParams.entries()))
      return send(res, 200, csv, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="ayala-grade-journal.csv"',
      })
    }
    const handler = routes[`${req.method} ${url.pathname}`]
    if (!handler) return send(res, 404, { error: 'Белгісіз API' })
    const body = req.method === 'POST' ? await readBody(req) : {}
    send(res, 200, await handler(body, url, req))
  } catch (e) {
    send(res, e.status || (e.code === 'NO_KEY' ? 503 : 500), { error: e.message, code: e.code })
  }
}).listen(PORT, () => console.log(`Ayala AI сервері: http://localhost:${PORT}  (Gemini кілттері: ${KEYS.length ? KEYS.length + ' дана' : 'жоқ — демо режим'})`))
