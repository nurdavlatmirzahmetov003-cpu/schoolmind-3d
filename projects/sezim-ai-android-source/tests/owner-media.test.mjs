import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  issueOwnerFreshAuth,
  getOwnerMediaOverview,
  connectOwnerCredential,
  disconnectOwnerCredential,
  updateBudgetPolicy,
  createMediaJob,
  regenerateTranscriptLine,
  cancelMediaJob,
  publishMediaJob,
  getCachedLessonMedia,
  CANONICAL_DOMAIN,
  _resetOwnerMediaForTests,
} from '../server/ownerMediaStudio.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const STORE_PATH = path.join(ROOT, 'server', 'data', 'owner-media.json')

const OWNER = { id: 'owner-1', name: 'Жоба иесі', role: 'owner' }
const SCHOOL_ADMIN = { id: 'admin-1', name: 'Мектеп әкімшісі', role: 'admin' }
const TEACHER = { id: 'teacher-1', name: 'Айгүл апай', role: 'teacher' }
const PARENT = { id: 'parent-1', name: 'Ата-ана', role: 'parent' }
const STUDENT = { id: 'student-1', name: 'Айдар', role: 'student' }

const FAKE_SECRET = 'AIzaSyFAKE_TEST_SECRET_KEY_9876543210'

function makeFakeAdapter({ verifyBehavior = 'ok', failOnceTransient = false } = {}) {
  let verifyCalls = 0
  let genCalls = 0
  return {
    get calls() { return { verifyCalls, genCalls } },
    async verify({ apiKey, providerType }) {
      verifyCalls += 1
      if (verifyBehavior === 'billing_missing') return { ok: false, errorCode: 'billing_required' }
      if (verifyBehavior === 'disabled') return { ok: false, errorCode: 'capability_disabled' }
      if (!apiKey || apiKey.length < 16) return { ok: false, errorCode: 'invalid_key' }
      return {
        ok: true,
        chat: 'ready',
        deepReasoning: 'ready',
        tts: 'ready',
        video: providerType === 'vertex_ai' ? 'ready' : 'ready',
      }
    },
    async generateDraft({ lessonId, transcriptLines }) {
      genCalls += 1
      if (failOnceTransient && genCalls === 1) {
        return { ok: false, transient: true, errorCode: 'temporary_unavailable' }
      }
      return {
        ok: true,
        previewVideoUrl: `/videos/${lessonId}.mp4`,
        previewPosterUrl: `/videos/${lessonId}.jpg`,
        kazakhTranscript: transcriptLines,
        subtitleVersion: 1,
        providerOperationId: `fake-op-${genCalls}`,
      }
    },
  }
}

test('12.1 Write-only credentials, fresh auth, zero secret leakage, and strict Owner vs School Admin RBAC', async () => {
  _resetOwnerMediaForTests()

  // Мектеп әкімшісі, мұғалім, ата-ана, оқушы кілт пен медиа студияға кіре алмайды (403)
  for (const nonOwner of [SCHOOL_ADMIN, TEACHER, PARENT, STUDENT]) {
    assert.throws(() => getOwnerMediaOverview(nonOwner), (e) => e.status === 403 && e.code === 'FORBIDDEN_OWNER_ONLY')
    assert.throws(() => issueOwnerFreshAuth({ actor: nonOwner, passphrase: 'ayala-owner-local', isLocalhost: true }), (e) => e.status === 403)
  }

  // Қате құпиясөз → 401
  assert.throws(() => issueOwnerFreshAuth({ actor: OWNER, passphrase: 'wrong-pass', isLocalhost: true }), (e) => e.status === 401)

  // Fresh auth жоқ кезде кілт қосу → 401
  const fake = makeFakeAdapter()
  await assert.rejects(
    () => connectOwnerCredential({ actor: OWNER, ownerToken: '', apiKey: FAKE_SECRET, adapter: fake }),
    (e) => e.status === 401 && e.code === 'FRESH_OWNER_AUTH_REQUIRED',
  )

  // Fresh auth алу және кілтті қосу (ақылы генерация басталмайды!)
  const auth = issueOwnerFreshAuth({ actor: OWNER, passphrase: 'ayala-owner-local', isLocalhost: true })
  assert.ok(auth.ownerToken.startsWith('own_'))

  const connected = await connectOwnerCredential({
    actor: OWNER,
    ownerToken: auth.ownerToken,
    providerType: 'vertex_ai',
    environment: 'staging',
    apiKey: FAKE_SECRET,
    enableVideo: true,
    adapter: fake,
  })
  assert.equal(connected.ok, true)
  assert.equal(fake.calls.verifyCalls, 1)
  assert.equal(fake.calls.genCalls, 0) // Қосу ешқашан ақылы генерация бастамайды!

  // Шикі кілт еш жерде сақталмағанын тексеру (overview, JSON файл, аудит лог)
  const ov = getOwnerMediaOverview(OWNER)
  const serializedOverview = JSON.stringify(ov)
  const serializedFile = fs.readFileSync(STORE_PATH, 'utf8')
  assert.equal(serializedOverview.includes(FAKE_SECRET), false)
  assert.equal(serializedOverview.includes('FAKE_TEST_SECRET'), false)
  assert.equal(serializedFile.includes(FAKE_SECRET), false)
  assert.equal(serializedFile.includes('FAKE_TEST_SECRET'), false)
  assert.ok(ov.connection.fingerprint.startsWith('sha256:'))

  // Провайдер қателерін түсінікті қазақшаға аудару (billing / disabled)
  await assert.rejects(
    () => connectOwnerCredential({
      actor: OWNER,
      ownerToken: auth.ownerToken,
      apiKey: FAKE_SECRET,
      adapter: makeFakeAdapter({ verifyBehavior: 'billing_missing' }),
    }),
    (e) => e.status === 400 && /Billing/i.test(e.message) && !e.message.includes(FAKE_SECRET),
  )
  await assert.rejects(
    () => connectOwnerCredential({
      actor: OWNER,
      ownerToken: auth.ownerToken,
      apiKey: FAKE_SECRET,
      adapter: makeFakeAdapter({ verifyBehavior: 'disabled' }),
    }),
    (e) => e.status === 400 && /өшірулі/.test(e.message),
  )

  // Ажырату
  const disc = disconnectOwnerCredential({ actor: OWNER, ownerToken: auth.ownerToken })
  assert.equal(disc.connection.connected, false)
  assert.equal(disc.connection.fingerprint, null)
})

test('12.2 Bounded budget caps, pause, idempotent retries, transient retry, demo & PII guards', async () => {
  _resetOwnerMediaForTests()
  const auth = issueOwnerFreshAuth({ actor: OWNER, passphrase: 'ayala-owner-local', isLocalhost: true })
  const fake = makeFakeAdapter({ failOnceTransient: true })

  await connectOwnerCredential({
    actor: OWNER,
    ownerToken: auth.ownerToken,
    providerType: 'vertex_ai',
    apiKey: FAKE_SECRET,
    enableVideo: true,
    adapter: fake,
  })

  // Демо кеңістікте ақылы генерацияға тыйым
  await assert.rejects(
    () => createMediaJob({ actor: OWNER, lessonId: 'g8-for', isDemoWorkspace: true, adapter: fake }),
    (e) => e.status === 403 && e.code === 'DEMO_NO_PAID_CALLS',
  )

  // Оқушы деректерін провайдерге жіберуге тыйым
  await assert.rejects(
    () => createMediaJob({ actor: OWNER, lessonId: 'g8-for', extraPayload: { studentRoster: ['Айдар'] }, adapter: fake }),
    (e) => e.status === 400 && e.code === 'PRIVACY_PAYLOAD_REJECTED',
  )

  // Тар бюджет шегін орнату
  updateBudgetPolicy({
    actor: OWNER,
    policy: { mode: 'auto_draft', dailyEstimateCap: 1.0, monthlyEstimateCap: 5.0, perJobMax: 0.9, maxSecondsPerLesson: 12 },
  })

  // 1) Шектен асатын жұмыс → BLOCKED (провайдерге 0 қоңырау!)
  const overCap = await createMediaJob({ actor: OWNER, lessonId: 'g8-for', durationSec: 12, adapter: fake })
  assert.equal(overCap.blocked, true)
  assert.equal(overCap.job.status, 'blocked')
  assert.equal(fake.calls.genCalls, 0)

  // 2) Шекке сай жұмыс (8с ≈ $0.685) → өтпелі қатеде 1 рет қайталап, сәтті review күйіне өтеді!
  const okJob = await createMediaJob({
    actor: OWNER,
    lessonId: 'g8-for',
    durationSec: 8,
    idempotencyKey: 'idem-d4-v1',
    adapter: fake,
  })
  assert.equal(okJob.blocked, false)
  assert.equal(okJob.job.status, 'review')
  assert.equal(okJob.job.retryCount, 1)
  assert.equal(fake.calls.genCalls, 2) // 1 өтпелі қате + 1 сәтті қайталау

  // 3) Дәл сол idempotencyKey қайталанса → қосарланған шығын ЖОҚ (deduplicated: true)
  const dup = await createMediaJob({
    actor: OWNER,
    lessonId: 'g8-for',
    durationSec: 8,
    idempotencyKey: 'idem-d4-v1',
    adapter: fake,
  })
  assert.equal(dup.deduplicated, true)
  assert.equal(dup.job.id, okJob.job.id)
  assert.equal(fake.calls.genCalls, 2)

  // 4) Күндік қалдық жетпейтін екінші жұмыс → BLOCKED (күндік шек $1.0, қалдық ~$0.315)
  const secondOverDaily = await createMediaJob({ actor: OWNER, lessonId: 'g6-ai-ethics', durationSec: 8, adapter: fake })
  assert.equal(secondOverDaily.blocked, true)
  assert.match(secondOverDaily.job.blockReason, /Күндік бюджет/)
  assert.equal(fake.calls.genCalls, 2)

  // 5) Pause қосулы кезде бәрі бұғатталады
  updateBudgetPolicy({ actor: OWNER, policy: { dailyEstimateCap: 10.0, paused: true } })
  const pausedJob = await createMediaJob({ actor: OWNER, lessonId: 'g6-ai-ethics', durationSec: 6, adapter: fake })
  assert.equal(pausedJob.blocked, true)
  assert.match(pausedJob.job.blockReason, /Pause/)
})

test('12.3 Per-line Kazakh regeneration, cancellation notice, human publish, cached reuse & canonical domain', async () => {
  _resetOwnerMediaForTests()
  const auth = issueOwnerFreshAuth({ actor: OWNER, passphrase: 'ayala-owner-local', isLocalhost: true })
  const fake = makeFakeAdapter()
  await connectOwnerCredential({ actor: OWNER, ownerToken: auth.ownerToken, apiKey: FAKE_SECRET, enableVideo: true, adapter: fake })

  const created = await createMediaJob({ actor: OWNER, lessonId: 'g8-for', durationSec: 8, adapter: fake })
  assert.equal(created.job.status, 'review')

  // Жеке бір қазақша жолды қайта дыбыстау → subtitleVersion 1 → 2
  const regen = regenerateTranscriptLine({
    actor: OWNER,
    jobId: created.job.id,
    lineIndex: 0,
    newText: 'Сәлем! Бүгін Python-дағы for циклін практикада меңгереміз.',
  })
  assert.equal(regen.job.subtitleVersion, 2)
  assert.match(regen.job.artifacts.textOnlyFallback, /for циклін практикада/)

  // Адам тексергеннен кейін жариялау
  const pub = publishMediaJob({ actor: OWNER, jobId: created.job.id })
  assert.equal(pub.job.status, 'published')
  assert.equal(pub.published.version, 2)
  assert.equal(pub.published.cachedReusedForAllStudents, true)

  // Екі түрлі оқушы құрылғысы кэштелген медианы оқиды → 0 ақылы провайдер қоңырауы!
  const dev1 = getCachedLessonMedia('g8-for')
  const dev2 = getCachedLessonMedia('g8-for')
  assert.equal(dev1.paidProviderCalls, 0)
  assert.equal(dev2.paidProviderCalls, 0)
  assert.equal(dev1.media.version, 2)
  assert.equal(dev2.media.version, 2)

  // Провайдер қабылдап қойған жұмыстан бас тарту → анық ескерту
  const toCancel = await createMediaJob({ actor: OWNER, lessonId: 'g10-sort-algos', durationSec: 6, adapter: fake })
  const cancelled = cancelMediaJob({ actor: OWNER, jobId: toCancel.job.id })
  assert.equal(cancelled.job.status, 'cancelled')
  assert.match(cancelled.cancellationNote, /Google Billing/)

  // Бірыңғай ресми домен тексерісі (https://cyberquest.kz; ескі onrender жоқ!)
  assert.equal(CANONICAL_DOMAIN, 'https://cyberquest.kz')
  for (const rel of ['src/lib/origin.js', 'src/lib/api.js', 'src/lib/liveApi.js', 'src/pages/Settings.jsx']) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    assert.equal(txt.includes('onrender.com'), false, `${rel} still contains legacy onrender.com`)
  }
})
