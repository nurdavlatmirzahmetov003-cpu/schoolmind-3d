import assert from 'node:assert/strict'
import { CLASS_PLANS } from '../src/lesson/classPlans.js'
import {
  listTeacherClasses, createLiveSession, lookupInviteCode, joinLiveSession,
  getLiveState, controlLiveSession, submitLiveWork, recordScoringCorrection,
  _resetLiveStoreForTests,
} from '../server/liveSessions.js'

_resetLiveStoreForTests()

const TEACHER = { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
const STU_ASEL = { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
const STU_SANZHAR = { id: 'stu-sanzhar', name: 'Санжар Төлеген', role: 'student' }
const STU_OUTSIDER = { id: 'stu-outsider', name: 'Нұрбол Бөгде', role: 'student' }

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log('Stage 06 Live Classroom Sessions & Authenticated QR tests:')

let sess = null

test('Teacher lists authorized classes only (excludes other teacher class cls-9v-other)', () => {
  const cls = listTeacherClasses(TEACHER)
  assert.ok(cls.length >= 6)
  assert.ok(cls.some(c => c.id === 'cls-8a'))
  assert.ok(!cls.some(c => c.id === 'cls-9v-other'))
  assert.throws(() => listTeacherClasses(STU_ASEL), e => e.status === 403)
})

test('Teacher starts durable live session; unauthorized class or student role denied (403)', () => {
  assert.throws(
    () => createLiveSession({ actor: TEACHER, classId: 'cls-9v-other', lessonId: 'g8-for' }),
    e => e.status === 403 && e.code === 'CLASS_FORBIDDEN'
  )
  assert.throws(
    () => createLiveSession({ actor: STU_ASEL, classId: 'cls-8a', lessonId: 'g8-for' }),
    e => e.status === 403 && e.code === 'FORBIDDEN'
  )
  sess = createLiveSession({ actor: TEACHER, classId: 'cls-8a', lessonId: 'g8-for', initialStatus: 'draft' })
  assert.equal(sess.status, 'draft')
  assert.equal(sess.revision, 1)
  assert.equal(sess.joinCode.length, 6)
})

test('Invite lookup exposes NO student records or credentials', () => {
  const info = lookupInviteCode(sess.joinCode)
  assert.equal(info.ok, true)
  assert.equal(info.requiresAuth, true)
  assert.equal(info.lessonId, 'g8-for')
  assert.equal('roster' in info, false)
  assert.equal('submissions' in info, false)
})

test('Lifecycle draft → waiting → active ↔ paused, and student control denied (403)', () => {
  assert.throws(() => controlLiveSession({ actor: STU_ASEL, sessionId: sess.id, action: 'start' }), e => e.status === 403)
  sess = controlLiveSession({ actor: TEACHER, sessionId: sess.id, action: 'open_waiting' })
  assert.equal(sess.status, 'waiting')
  assert.equal(sess.revision, 2)

  sess = controlLiveSession({ actor: TEACHER, sessionId: sess.id, action: 'start' })
  assert.equal(sess.status, 'active')
  assert.equal(sess.revision, 3)

  sess = controlLiveSession({ actor: TEACHER, sessionId: sess.id, action: 'pause' })
  assert.equal(sess.status, 'paused')
  sess = controlLiveSession({ actor: TEACHER, sessionId: sess.id, action: 'resume' })
  assert.equal(sess.status, 'active')
})

test('Join enforces authentication (401) and class membership (403); deduplicates 1 roster row across 2 devices', () => {
  assert.throws(() => joinLiveSession({ actor: null, code: sess.joinCode }), e => e.status === 401)
  assert.throws(() => joinLiveSession({ actor: STU_OUTSIDER, code: sess.joinCode }), e => e.status === 403 && e.code === 'NOT_IN_CLASS')

  const j1 = joinLiveSession({ actor: STU_ASEL, code: sess.joinCode, deviceId: 'browser-1' })
  assert.equal(j1.lateArrival, false)
  // Same student joins on a second browser/device -> STILL ONE roster row!
  joinLiveSession({ actor: STU_ASEL, code: sess.joinCode, deviceId: 'browser-2' })
  const tv = getLiveState({ actor: TEACHER, sessionId: sess.id })
  const aselRows = tv.roster.filter(r => r.userId === STU_ASEL.id)
  assert.equal(aselRows.length, 1)
  assert.equal(aselRows[0].deviceCount, 2)
  assert.equal(aselRows[0].status, 'connected')
})

test('Teacher advances stage; late arrival sees active stage and catch-up summary', () => {
  sess = controlLiveSession({ actor: TEACHER, sessionId: sess.id, action: 'goto', stageIdx: 3 })
  assert.equal(sess.stageIdx, 3)
  const late = joinLiveSession({ actor: STU_SANZHAR, code: sess.joinCode, deviceId: 'phone-1' })
  assert.equal(late.lateArrival, true)
  assert.ok(late.catchUp)
  assert.equal(late.catchUp.missedCount, 3)
})

test('Idempotent live submission prevents duplicates across retries & computes score server-side', () => {
  const correctAnswers = Object.fromEntries(CLASS_PLANS['g8-for'].quiz.map(q => [q.id, q.correct]))
  const payload = {
    quizAnswers: correctAnswers,
    rubricScores: { r1: 1, r2: 1, r3: 0 },
    practiceNote: 'range(1, 5) соңғы 5 шекарасын қоспайды',
  }
  const r1 = submitLiveWork({ actor: STU_ASEL, sessionId: sess.id, clientSubmissionKey: 'k-asel-1', payload })
  assert.equal(r1.ok, true)
  assert.equal(r1.idempotent, false)
  assert.equal(r1.submission.quizPoints, 4)
  assert.equal(r1.submission.practicePoints, 2)
  assert.equal(r1.submission.totalPoints, 6)

  const r2 = submitLiveWork({ actor: STU_ASEL, sessionId: sess.id, clientSubmissionKey: 'k-asel-1', payload })
  assert.equal(r2.ok, true)
  assert.equal(r2.idempotent, true)
})

test('Code rotation invalidates old code (410) without removing attendees or answers', () => {
  const oldCode = sess.joinCode
  sess = controlLiveSession({ actor: TEACHER, sessionId: sess.id, action: 'rotate' })
  assert.notEqual(sess.joinCode, oldCode)

  assert.throws(() => lookupInviteCode(oldCode), e => e.status === 410 && e.code === 'CODE_ROTATED')
  assert.throws(() => joinLiveSession({ actor: STU_SANZHAR, code: oldCode }), e => e.status === 410 && e.code === 'CODE_ROTATED')

  // Enrolled attendees and Asel's submission remain intact!
  const tv = getLiveState({ actor: TEACHER, sessionId: sess.id })
  assert.equal(tv.attendance.connected, 2)
  assert.equal(tv.attendance.submitted, 1)
})

test('Ending session preserves historical grades on practice reruns & logs explicit teacher correction in audit', () => {
  sess = controlLiveSession({ actor: TEACHER, sessionId: sess.id, action: 'finish' })
  assert.equal(sess.status, 'ended')

  // Practice rerun after end MUST NOT overwrite Asel's 6/7 grade!
  const rerun = submitLiveWork({
    actor: STU_ASEL,
    sessionId: sess.id,
    clientSubmissionKey: 'k-rerun',
    payload: { quizAnswers: {}, rubricScores: {} },
  })
  assert.equal(rerun.practiceOnly, true)
  assert.equal(rerun.preservedHistoricalGrade, true)

  let tv = getLiveState({ actor: TEACHER, sessionId: sess.id })
  assert.equal(tv.submissions.find(x => x.userId === STU_ASEL.id).totalPoints, 6)

  // Explicit teacher correction logged in scoringAudit
  const corr = recordScoringCorrection({
    actor: TEACHER,
    sessionId: sess.id,
    studentId: STU_ASEL.id,
    field: 'practicePoints',
    newValue: 3,
    reason: 'Ауызша қорғауда трассировканы толық дәлелдеді',
  })
  assert.equal(corr.submission.totalPoints, 7)
  assert.equal(corr.entry.oldVal, 2)
  assert.equal(corr.entry.newVal, 3)

  tv = getLiveState({ actor: TEACHER, sessionId: sess.id })
  assert.equal(tv.scoringAudit.length, 1)
})

console.log(`ALL ${passed} Stage 06 live-class tests passed!`)
