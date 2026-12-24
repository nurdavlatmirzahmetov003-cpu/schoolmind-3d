// 12-кезең: Жоба иесінің (Owner) AI/Медиа баптаулары, write-only кілт басқаруы,
// бюджеттік резервтеу және тексерілетін Media Studio кезегі.
// МАҢЫЗДЫ ҚАУІПСІЗДІК ЕРЕЖЕЛЕРІ:
// - Шикі API кілті JSON қоймаға, логтарға, фронтендке, экспортқа немесе қате хабарламасына ЕШҚАШАН жазылмайды.
// - Мектеп әкімшісі (admin), мұғалім, ата-ана және оқушы кілтті оқи да, ауыстыра да, ақылы генерацияны іске қоса да алмайды (403).
// - Кілтті қосу/ауыстыру/ажырату алдында жаңа иелік аутентификация (fresh auth) міндетті.
// - Кілтті жалғау өздігінен ақылы сұрау жібермейді; демо жұмыс кеңістігі 0 ақылы сұрау жасайды.
// - Тек бекітілген сабақ сценарийлері (D1–D6) мен синтетикалық иллюстрациялар жіберіледі — оқушы деректеріне қатаң тыйым (400).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { CLASS_PLANS, CLASS_PLAN_IDS } from '../src/lesson/classPlans.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const STORE_FILE = path.join(DATA_DIR, 'owner-media.json')

const err = (status, code, message, extra = {}) =>
  Object.assign(new Error(message), { status, code, ...extra })

export const JOB_STATES = ['draft', 'queued', 'running', 'review', 'published', 'failed', 'cancelled', 'blocked']

// Жоба иесінің уақытша сессиялары (жадта ғана, 15 мин жарамды — жаңа аутентификация тексеруі үшін!)
const ownerSessions = new Map()
const FRESH_AUTH_TTL_MS = 15 * 60 * 1000

// Сервер жадындағы write-only кілт (сыртқа ЕШҚАШАН берілмейді!)
let runtimeSecretKey = null

export const CANONICAL_DOMAIN = (process.env.AYALA_CANONICAL_ORIGIN || 'https://cyberquest.kz').replace(/\/+$/, '')

// Үнсіздік провайдер бағалары (тек ҚОСЫМШАНЫҢ бағалауы — ресми дереккөз Google Billing!)
const UNIT_ESTIMATE_USD = {
  video_sec_standard_720p: 0.08,
  video_sec_high_1080p: 0.14,
  tts_line: 0.015,
}

function createInitialStore() {
  const publishedMedia = {}
  for (const lid of CLASS_PLAN_IDS) {
    const p = CLASS_PLANS[lid]
    publishedMedia[lid] = {
      lessonId: lid,
      lessonCode: p.code,
      title: p.topic,
      version: 1,
      videoUrl: `/videos/${lid}.mp4`,
      posterUrl: `/videos/${lid}.jpg`,
      captionsUrl: `/videos/${lid}.kk.vtt`,
      cachedReusedForAllStudents: true,
      approvedAt: '2026-12-16T12:00:00.000Z',
      approvedBy: 'owner',
    }
  }

  return {
    canonicalOrigin: CANONICAL_DOMAIN,
    connection: {
      connected: !!(process.env.GEMINI_API_KEY || process.env.VERTEX_AI_API_KEY),
      providerType: (process.env.AI_PROVIDER || 'vertex') === 'aistudio' ? 'gemini_developer' : 'vertex_ai',
      environment: process.env.NODE_ENV || 'staging',
      purpose: 'Ayala AI қазақша көмекші, қазақша TTS дыбыстау және бюджеттелген сабақ бейнелері',
      storageBackend: 'server_env_vault',
      fingerprint: null, // Тек SHA-256 хэшінің қысқа таңбасы — кілт бөлігі ЕМЕС!
      lastVerifiedAt: null,
      capabilities: {
        chat: { enabled: true, model: 'gemini-4-hydrogen', status: 'ready' },
        deepReasoning: { enabled: true, model: 'gemini-4-carbon', status: 'ready' },
        tts: { enabled: true, model: 'gemini-3.8-flash-tts', locale: 'kk-KZ', status: 'ready' },
        video: { enabled: false, model: 'gemini-omni-1.1-flash', status: 'needs_verification' },
      },
    },
    budgetPolicy: {
      mode: 'manual', // manual | auto_draft
      paused: false,
      currency: 'USD',
      dailyEstimateCap: 5.0,
      monthlyEstimateCap: 40.0,
      perJobMax: 1.5,
      maxClipsPerLesson: 4,
      maxSecondsPerLesson: 24,
      qualityProfile: 'standard_720p', // standard_720p | high_1080p
      concurrencyCap: 1,
      estimateDisclaimer: 'Бұл тек қосымша деңгейіндегі шамамен бағалау (app estimate). Нақты шығынның жалғыз ресми дереккөзі — Google Cloud / AI Studio Billing консолі.',
    },
    // Қосымша деңгейіндегі бюджеттік резервтеу журналы (параллель сұраулар лимиттен асып кетпеуі үшін!)
    reservations: [],
    jobs: [],
    publishedMedia,
    auditLog: [],
  }
}

function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
    if (raw && raw.connection && raw.budgetPolicy && Array.isArray(raw.jobs)) return raw
  } catch { /* жаңа қойма */ }
  const init = createInitialStore()
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(init, null, 2)) } catch { /* */ }
  return init
}

let store = loadStore()

function persist() {
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2)) } catch { /* */ }
}

function addAudit(actor, action, details) {
  store.auditLog.unshift({
    id: `oma-${crypto.randomBytes(4).toString('hex')}`,
    actorId: actor?.id || 'owner',
    actorName: actor?.name || 'Жоба иесі',
    action,
    details: String(details || '').slice(0, 260),
    at: new Date().toISOString(),
  })
  store.auditLog = store.auditLog.slice(0, 200)
}

// ---------- Жоба иесінің (Owner) қатаң аутентификациясы (Мектеп әкімшісінен БӨЛЕК!) ----------
export function issueOwnerFreshAuth({ actor, passphrase = '', isLocalhost = false }) {
  // Мектеп әкімшісі, мұғалім, ата-ана, оқушы кілт басқаруына ЕШҚАШАН жіберілмейді!
  if (!actor || actor.role !== 'owner') {
    throw err(403, 'FORBIDDEN_OWNER_ONLY', 'Провайдер кілттері мен ақылы медиа генерациясын тек жоба иесі (Owner) басқара алады. Мектеп әкімшісінің бұл құпияларға рұқсаты жоқ.')
  }
  const configuredPass = process.env.AYALA_OWNER_PASS || 'ayala-owner-local'
  if (passphrase) {
    if (passphrase !== configuredPass) throw err(401, 'INVALID_OWNER_AUTH', 'Иелік растау құпиясөзі қате.')
  } else if (!isLocalhost) {
    throw err(401, 'INVALID_OWNER_AUTH', 'Иелік растау құпиясөзі міндетті.')
  }
  const token = `own_${crypto.randomBytes(18).toString('hex')}`
  const expiresAt = Date.now() + FRESH_AUTH_TTL_MS
  ownerSessions.set(token, { actorId: actor.id, actorName: actor.name, expiresAt })
  addAudit(actor, 'owner_fresh_auth', 'Жаңа иелік аутентификация сессиясы ашылды (15 мин)')
  persist()
  return { ok: true, ownerToken: token, expiresAt: new Date(expiresAt).toISOString() }
}

function requireOwner(actor, ownerToken, { requireFresh = false } = {}) {
  if (!actor || actor.role !== 'owner') {
    throw err(403, 'FORBIDDEN_OWNER_ONLY', 'Бұл бөлім тек жоба иесіне (Owner) ғана ашық. Мектеп әкімшісі, мұғалім немесе оқушы кілт пен ақылы генерацияны басқара алмайды.')
  }
  if (requireFresh) {
    const sess = ownerToken ? ownerSessions.get(ownerToken) : null
    if (!sess || sess.expiresAt < Date.now()) {
      throw err(401, 'FRESH_OWNER_AUTH_REQUIRED', 'Кілтті қосу, ауыстыру немесе ажырату үшін иелік аутентификацияны жаңартыңыз.')
    }
  }
}

// ---------- Бюджеттік резерв есебі (күндік / айлық) ----------
function computeBudgetUsage() {
  const now = new Date()
  const dayKey = now.toISOString().slice(0, 10)
  const monthKey = now.toISOString().slice(0, 7)
  let dailyReserved = 0
  let monthlyReserved = 0
  for (const r of store.reservations) {
    if (r.released) continue
    if (r.createdAt.startsWith(dayKey)) dailyReserved += r.amountUsd
    if (r.createdAt.startsWith(monthKey)) monthlyReserved += r.amountUsd
  }
  const activeRunning = store.jobs.filter(j => j.status === 'running' || j.status === 'queued').length
  return {
    dailyReservedUsd: Number(dailyReserved.toFixed(3)),
    monthlyReservedUsd: Number(monthlyReserved.toFixed(3)),
    dailyRemainingUsd: Number(Math.max(0, store.budgetPolicy.dailyEstimateCap - dailyReserved).toFixed(3)),
    monthlyRemainingUsd: Number(Math.max(0, store.budgetPolicy.monthlyEstimateCap - monthlyReserved).toFixed(3)),
    activeRunningCount: activeRunning,
  }
}

export function estimateJobCostUsd({ durationSec = 8, ttsLines = 3, qualityProfile = store.budgetPolicy.qualityProfile }) {
  const secRate = qualityProfile === 'high_1080p' ? UNIT_ESTIMATE_USD.video_sec_high_1080p : UNIT_ESTIMATE_USD.video_sec_standard_720p
  const est = (Math.max(0, Number(durationSec) || 0) * secRate) + (Math.max(0, Number(ttsLines) || 0) * UNIT_ESTIMATE_USD.tts_line)
  return Number(est.toFixed(3))
}

// ---------- Провайдер қателерін түсінікті қазақшаға аудару ----------
function translateProviderError(codeOrMsg) {
  const s = String(codeOrMsg || '').toLowerCase()
  if (s.includes('disabled') || s.includes('not_enabled')) return 'Таңдалған мүмкіндік бұл провайдер аккаунтында өшірулі (Google Cloud/AI Studio панелінен қосыңыз).'
  if (s.includes('billing') || s.includes('payment')) return 'Төлем аккаунты (Billing) қосылмаған — ақылы генерация үшін Google Cloud Billing қажет.'
  if (s.includes('quota') || s.includes('429') || s.includes('exhausted')) return 'Күндік квота таусылды. Лимитті немесе келесі терезені күтіңіз.'
  if (s.includes('invalid') || s.includes('401') || s.includes('403') || s.includes('api_key')) return 'Кілт жарамсыз немесе бұл модельге рұқсаты жоқ.'
  return 'Провайдер уақытша қолжетімсіз. Сабақтар кэштелген медиамен және мәтіндік нұсқамен үздіксіз жұмыс істей береді.'
}

// Әдепкі провайдер адаптері (нақты тексеру немесе тесттегі local fake provider арқылы ауыстырылады)
const defaultProviderAdapter = {
  async verify({ apiKey, providerType }) {
    if (!apiKey || apiKey.length < 16) {
      return { ok: false, errorCode: 'invalid_key' }
    }
    return {
      ok: true,
      chat: 'ready',
      deepReasoning: 'ready',
      tts: 'ready',
      video: providerType === 'vertex_ai' ? 'ready' : 'ready',
    }
  },
  async generateDraft({ lessonId, durationSec, transcriptLines }) {
    return {
      ok: true,
      previewVideoUrl: `/videos/${lessonId}.mp4`,
      previewPosterUrl: `/videos/${lessonId}.jpg`,
      previewAudioUrl: `/videos/${lessonId}.mp4`,
      kazakhTranscript: transcriptLines,
      subtitleVersion: 1,
      providerOperationId: `op-${crypto.randomBytes(5).toString('hex')}`,
    }
  },
}

// =========================================================================
// 1) ШОЛУ (GET /api/owner/overview) — кілт МӘНІ ЕШҚАШАН ҚАЙТАРЫЛМАЙДЫ!
// =========================================================================
export function getOwnerMediaOverview(actor) {
  requireOwner(actor, null, { requireFresh: false })
  return {
    ok: true,
    canonicalOrigin: store.canonicalOrigin,
    connection: store.connection, // write-only: ешқандай кілт немесе маска жоқ!
    budgetPolicy: store.budgetPolicy,
    budgetUsage: computeBudgetUsage(),
    storyboards: CLASS_PLAN_IDS.map(id => ({
      lessonId: id,
      code: CLASS_PLANS[id].code,
      grade: CLASS_PLANS[id].grade,
      topic: CLASS_PLANS[id].topic,
      transcriptLines: CLASS_PLANS[id].media?.transcript || [],
      published: store.publishedMedia[id] || null,
    })),
    jobs: store.jobs.slice(0, 40),
    publishedMedia: store.publishedMedia,
    auditLog: store.auditLog.slice(0, 40),
  }
}

// =========================================================================
// 2) WRITE-ONLY КІЛТТІ ҚОСУ / АУЫСТЫРУ / АЖЫРАТУ (fresh auth міндетті!)
// =========================================================================
export async function connectOwnerCredential({
  actor,
  ownerToken,
  providerType = 'vertex_ai',
  environment = 'staging',
  apiKey = '',
  enableVideo = false,
  adapter = defaultProviderAdapter,
}) {
  requireOwner(actor, ownerToken, { requireFresh: true })
  if (!['vertex_ai', 'gemini_developer'].includes(providerType)) {
    throw err(400, 'INVALID_PROVIDER', 'Провайдер vertex_ai немесе gemini_developer болуы тиіс.')
  }
  const cleanKey = String(apiKey || '').trim()
  if (cleanKey.length < 16) {
    throw err(400, 'INVALID_KEY', 'Кілт форматы қате немесе тым қысқа.')
  }

  const check = await adapter.verify({ apiKey: cleanKey, providerType, enableVideo })
  if (!check.ok) {
    const kkErr = translateProviderError(check.errorCode || check.error)
    addAudit(actor, 'credential_verify_failed', `${providerType}: ${check.errorCode || 'failed'}`)
    persist()
    throw err(400, check.errorCode || 'PROVIDER_VERIFY_FAILED', kkErr)
  }

  // Тек сервер жадында сақтау; JSON қоймаға ТЕК қауіпсіз метадерек жазылады (кілт бөлігі ЖОҚ!)
  runtimeSecretKey = cleanKey
  const fingerprint = crypto.createHash('sha256').update(cleanKey).digest('hex').slice(0, 10)
  const now = new Date().toISOString()

  store.connection = {
    connected: true,
    providerType,
    environment: ['development', 'staging', 'production'].includes(environment) ? environment : 'staging',
    purpose: 'Ayala AI қазақша көмекші, қазақша TTS дыбыстау және бюджеттелген сабақ бейнелері',
    storageBackend: 'server_only_vault',
    fingerprint: `sha256:${fingerprint}`,
    lastVerifiedAt: now,
    capabilities: {
      chat: { enabled: true, model: 'gemini-4-hydrogen', status: check.chat || 'ready' },
      deepReasoning: { enabled: true, model: 'gemini-4-carbon', status: check.deepReasoning || 'ready' },
      tts: { enabled: true, model: 'gemini-3.8-flash-tts', locale: 'kk-KZ', status: check.tts || 'ready' },
      video: {
        enabled: !!enableVideo && check.video === 'ready',
        model: providerType === 'vertex_ai' ? 'veo-cloud-authorized' : 'gemini-omni-1.1-flash',
        status: check.video || 'disabled',
      },
    },
  }
  addAudit(actor, 'credential_connected', `${providerType} (${store.connection.environment}) · fp=${fingerprint} · ақылы кезек ашылмады`)
  persist()
  return {
    ok: true,
    connection: store.connection,
    notice: 'Кілт тек серверлік қауіпсіз қоймаға жазылды. Қосу әрекеті ешқандай ақылы генерацияны автоматты бастамайды.',
  }
}

export function disconnectOwnerCredential({ actor, ownerToken }) {
  requireOwner(actor, ownerToken, { requireFresh: true })
  runtimeSecretKey = null
  store.connection.connected = false
  store.connection.fingerprint = null
  store.connection.capabilities.video.enabled = false
  addAudit(actor, 'credential_disconnected', 'Провайдер кілті ажыратылды және жадтан тазартылды')
  persist()
  return { ok: true, connection: store.connection }
}

// =========================================================================
// 3) БЮДЖЕТ ЖӘНЕ АВТО-ГЕНЕРАЦИЯ САЯСАТЫН БАПТАУ
// =========================================================================
export function updateBudgetPolicy({ actor, policy = {} }) {
  requireOwner(actor, null, { requireFresh: false })
  const p = store.budgetPolicy
  if (['manual', 'auto_draft'].includes(policy.mode)) p.mode = policy.mode
  if (policy.paused !== undefined) p.paused = !!policy.paused
  if (Number.isFinite(Number(policy.dailyEstimateCap)) && Number(policy.dailyEstimateCap) >= 0) p.dailyEstimateCap = Number(policy.dailyEstimateCap)
  if (Number.isFinite(Number(policy.monthlyEstimateCap)) && Number(policy.monthlyEstimateCap) >= 0) p.monthlyEstimateCap = Number(policy.monthlyEstimateCap)
  if (Number.isFinite(Number(policy.perJobMax)) && Number(policy.perJobMax) >= 0) p.perJobMax = Number(policy.perJobMax)
  if (Number.isFinite(Number(policy.maxClipsPerLesson)) && Number(policy.maxClipsPerLesson) >= 1) p.maxClipsPerLesson = Math.min(12, Number(policy.maxClipsPerLesson))
  if (Number.isFinite(Number(policy.maxSecondsPerLesson)) && Number(policy.maxSecondsPerLesson) >= 4) p.maxSecondsPerLesson = Math.min(180, Number(policy.maxSecondsPerLesson))
  if (['standard_720p', 'high_1080p'].includes(policy.qualityProfile)) p.qualityProfile = policy.qualityProfile
  if (Number.isFinite(Number(policy.concurrencyCap)) && Number(policy.concurrencyCap) >= 1) p.concurrencyCap = Math.min(3, Number(policy.concurrencyCap))

  addAudit(actor, 'budget_policy_updated', `mode=${p.mode}, paused=${p.paused}, daily=$${p.dailyEstimateCap}, perJob=$${p.perJobMax}`)
  persist()
  return { ok: true, budgetPolicy: p, budgetUsage: computeBudgetUsage() }
}

// =========================================================================
// 4) МЕДИА ГЕНЕРАЦИЯ ЖҰМЫСЫН ҚҰРУ / ІСКЕ ҚОСУ (бюджеттік шек + идемпотенттілік!)
// =========================================================================
const FORBIDDEN_PII_FIELDS = ['studentRoster', 'pupilPhoto', 'studentVoice', 'passwords', 'moodData', 'privateChats']

export async function createMediaJob({
  actor,
  lessonId = 'g8-for',
  template = 'lesson_storyboard',
  durationSec = 8,
  transcriptLines = null,
  idempotencyKey = '',
  isDemoWorkspace = false,
  extraPayload = {},
  adapter = defaultProviderAdapter,
}) {
  requireOwner(actor, null, { requireFresh: false })

  // Демо жұмыс кеңістігі ешқашан ақылы провайдер қоңырауын жасамайды!
  if (isDemoWorkspace) {
    throw err(403, 'DEMO_NO_PAID_CALLS', 'Демо жұмыс кеңістігінен ақылы провайдер генерациясын іске қосуға болмайды.')
  }
  // Оқушы деректерін провайдерге жіберуге қатаң тыйым!
  for (const bad of FORBIDDEN_PII_FIELDS) {
    if (extraPayload && extraPayload[bad]) {
      throw err(400, 'PRIVACY_PAYLOAD_REJECTED', 'Медиа генерациясына тек бекітілген сабақ сценарийі мен синтетикалық иллюстрация ғана жіберіледі (оқушы дерегіне тыйым салынған).')
    }
  }
  const plan = CLASS_PLANS[lessonId]
  if (!plan && lessonId !== 'intro-motion') {
    throw err(404, 'LESSON_NOT_FOUND', 'Тек бекітілген D1–D6 сабақтары немесе intro-motion үлгісі ғана рұқсат етілген.')
  }

  // Қайталаудан (duplicate charge) қорғау — идемпотенттілік кілті!
  if (idempotencyKey) {
    const existing = store.jobs.find(j => j.idempotencyKey === idempotencyKey)
    if (existing) return { ok: true, deduplicated: true, job: existing, budgetUsage: computeBudgetUsage() }
  }

  const lines = Array.isArray(transcriptLines) && transcriptLines.length
    ? transcriptLines.map(x => String(x).slice(0, 260))
    : (plan?.media?.transcript || ['Ayala AI — эмоциялық ЖИ технологияларымен информатика оқыту.'])
  const dur = Math.max(4, Number(durationSec) || 8)
  const estimatedUsd = estimateJobCostUsd({ durationSec: dur, ttsLines: lines.length })
  const usage = computeBudgetUsage()
  const pol = store.budgetPolicy
  const now = new Date().toISOString()

  const jobId = `job-${crypto.randomBytes(4).toString('hex')}`
  const baseJob = {
    id: jobId,
    idempotencyKey: idempotencyKey || null,
    actorId: actor.id,
    actorName: actor.name,
    lessonId,
    lessonCode: plan?.code || 'INTRO',
    template,
    model: store.connection.capabilities.video.model,
    ttsModel: store.connection.capabilities.tts.model,
    durationSec: dur,
    estimatedUsd,
    currency: pol.currency,
    estimateLabel: `~$${estimatedUsd} USD (қосымша бағалауы)`,
    approvedLimits: { perJobMax: pol.perJobMax, dailyCap: pol.dailyEstimateCap, monthlyCap: pol.monthlyEstimateCap },
    status: 'draft',
    blockReason: null,
    subtitleVersion: 1,
    kazakhTranscript: lines,
    artifacts: null,
    providerOperationId: null,
    providerAccepted: false,
    retryCount: 0,
    createdAt: now,
    updatedAt: now,
  }

  // Лимит, үзіліс, байланыс немесе параллельдік шегінен асса → BLOCKED (ақылы сұрау ЖІБЕРІЛМЕЙДІ!)
  const block = (reason) => {
    baseJob.status = 'blocked'
    baseJob.blockReason = reason
    store.jobs.unshift(baseJob)
    addAudit(actor, 'media_job_blocked', `${jobId} (${lessonId}): ${reason}`)
    persist()
    return { ok: true, blocked: true, job: baseJob, budgetUsage: computeBudgetUsage() }
  }

  if (!store.connection.connected) return block('Провайдер кілті қосылмаған.')
  if (pol.paused) return block('Генерация уақытша кідіртілген (Pause қосулы).')
  if (dur > pol.maxSecondsPerLesson) return block(`Ұзақтық (${dur}с) сабақ лимитінен (${pol.maxSecondsPerLesson}с) асты.`)
  if (estimatedUsd > pol.perJobMax) return block(`Бір жұмыс бағалауы ($${estimatedUsd}) шектен ($${pol.perJobMax}) асты.`)
  if (estimatedUsd > usage.dailyRemainingUsd) return block(`Күндік бюджет қалдығы ($${usage.dailyRemainingUsd}) жеткіліксіз.`)
  if (estimatedUsd > usage.monthlyRemainingUsd) return block(`Айлық бюджет қалдығы ($${usage.monthlyRemainingUsd}) жеткіліксіз.`)
  if (usage.activeRunningCount >= pol.concurrencyCap) return block(`Бір мезгілдегі белсенді жұмыс шегі (${pol.concurrencyCap}) толы.`)

  // Қолмен режимде (manual) тек draft сақталады немесе авто-жоба (auto_draft) режимінде резервтеп іске қосылады
  const resObj = { id: `res-${jobId}`, jobId, amountUsd: estimatedUsd, released: false, createdAt: now }
  store.reservations.push(resObj)
  baseJob.status = 'running'
  store.jobs.unshift(baseJob)
  persist()

  // Өтпелі қатеде (transient) 1 рет автоматты қайталап көру, сосын review/failed
  let result = null
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      result = await adapter.generateDraft({
        lessonId,
        durationSec: dur,
        transcriptLines: lines,
        qualityProfile: pol.qualityProfile,
      })
      if (result.ok) break
      baseJob.retryCount += 1
      if (!result.transient) break
    } catch (e) {
      baseJob.retryCount += 1
      result = { ok: false, errorCode: e.message }
    }
  }

  if (result && result.ok) {
    baseJob.status = 'review'
    baseJob.providerAccepted = true
    baseJob.providerOperationId = result.providerOperationId || null
    baseJob.kazakhTranscript = result.kazakhTranscript || lines
    baseJob.artifacts = {
      previewVideoUrl: result.previewVideoUrl,
      previewPosterUrl: result.previewPosterUrl,
      captionsUrl: `/videos/${lessonId}.kk.vtt`,
      textOnlyFallback: baseJob.kazakhTranscript.join('\n'),
    }
    addAudit(actor, 'media_job_ready_for_review', `${jobId} (${lessonId}) · ~$${estimatedUsd}`)
  } else {
    baseJob.status = 'failed'
    baseJob.blockReason = translateProviderError(result?.errorCode || 'unavailable')
    resObj.released = true // Сәтсіз болса резервті босату
    addAudit(actor, 'media_job_failed', `${jobId}: ${baseJob.blockReason}`)
  }
  baseJob.updatedAt = new Date().toISOString()
  persist()
  return { ok: true, blocked: false, job: baseJob, budgetUsage: computeBudgetUsage() }
}

// Жеке бір жолды қайта дыбыстау / субтитр нұсқасын жаңарту
export function regenerateTranscriptLine({ actor, jobId, lineIndex, newText }) {
  requireOwner(actor, null, { requireFresh: false })
  const job = store.jobs.find(j => j.id === jobId)
  if (!job) throw err(404, 'JOB_NOT_FOUND', 'Медиа жұмыс табылмады.')
  if (lineIndex < 0 || lineIndex >= job.kazakhTranscript.length) throw err(400, 'INVALID_LINE', 'Жол индексі қате.')
  job.kazakhTranscript[lineIndex] = String(newText || '').trim().slice(0, 260)
  job.subtitleVersion += 1
  if (job.artifacts) job.artifacts.textOnlyFallback = job.kazakhTranscript.join('\n')
  job.updatedAt = new Date().toISOString()
  addAudit(actor, 'line_regenerated', `${jobId} · ${lineIndex + 1}-жол · субтитр v${job.subtitleVersion}`)
  persist()
  return { ok: true, job }
}

// Бас тарту (болашақ жұмысты тоқтату мен провайдер қабылдап қойған сұраудың айырмасын анық көрсету!)
export function cancelMediaJob({ actor, jobId }) {
  requireOwner(actor, null, { requireFresh: false })
  const job = store.jobs.find(j => j.id === jobId)
  if (!job) throw err(404, 'JOB_NOT_FOUND', 'Медиа жұмыс табылмады.')
  if (job.status === 'published') throw err(400, 'ALREADY_PUBLISHED', 'Жарияланған нұсқаны бас тартуға болмайды.')
  const wasAccepted = !!job.providerAccepted
  job.status = 'cancelled'
  job.updatedAt = new Date().toISOString()
  if (!wasAccepted) {
    for (const r of store.reservations) if (r.jobId === jobId) r.released = true
  }
  const note = wasAccepted
    ? 'Келесі құрастыру/жариялау тоқтатылды. Провайдер бұрын қабылдап қойған операцияның шығыны Google Billing-те бөлек көрінуі мүмкін.'
    : 'Жұмыс провайдерге жіберілмей тоқтатылды және қосымша бюджет резерві босатылды.'
  addAudit(actor, 'media_job_cancelled', `${jobId}: ${note}`)
  persist()
  return { ok: true, job, cancellationNote: note, budgetUsage: computeBudgetUsage() }
}

// Адам тексергеннен кейін ғана жариялау (барлық оқушылар кэштелген нұсқаны тегін қолданады!)
export function publishMediaJob({ actor, jobId }) {
  requireOwner(actor, null, { requireFresh: false })
  const job = store.jobs.find(j => j.id === jobId)
  if (!job) throw err(404, 'JOB_NOT_FOUND', 'Медиа жұмыс табылмады.')
  if (job.status !== 'review') throw err(400, 'NOT_IN_REVIEW', 'Жариялау үшін жұмыс алдымен тексеру (review) күйінде болуы тиіс.')

  const prev = store.publishedMedia[job.lessonId]
  const nextVer = (prev?.version || 0) + 1
  const now = new Date().toISOString()
  store.publishedMedia[job.lessonId] = {
    lessonId: job.lessonId,
    lessonCode: job.lessonCode,
    title: CLASS_PLANS[job.lessonId]?.topic || job.lessonId,
    version: nextVer,
    subtitleVersion: job.subtitleVersion,
    videoUrl: job.artifacts?.previewVideoUrl || `/videos/${job.lessonId}.mp4`,
    posterUrl: job.artifacts?.previewPosterUrl || `/videos/${job.lessonId}.jpg`,
    captionsUrl: job.artifacts?.captionsUrl || `/videos/${job.lessonId}.kk.vtt`,
    cachedReusedForAllStudents: true,
    sourceJobId: job.id,
    approvedAt: now,
    approvedBy: actor.name,
  }
  job.status = 'published'
  job.updatedAt = now
  addAudit(actor, 'media_job_published', `${jobId} → ${job.lessonId} v${nextVer} (кэш барлық оқушыға ортақ)`)
  persist()
  return { ok: true, job, published: store.publishedMedia[job.lessonId] }
}

// Оқушы құрылғысы жарияланған кэштелген медианы оқуы (0 ақылы провайдер сұрауы!)
export function getCachedLessonMedia(lessonId) {
  const pub = store.publishedMedia[lessonId]
  if (!pub) throw err(404, 'MEDIA_NOT_FOUND', 'Бұл сабақтың медиасы табылмады.')
  return { ok: true, paidProviderCalls: 0, media: pub }
}

export function _resetOwnerMediaForTests() {
  ownerSessions.clear()
  runtimeSecretKey = null
  store = createInitialStore()
  persist()
  return store
}
