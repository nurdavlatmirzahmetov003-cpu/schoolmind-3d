// 09-кезең: Ayala көмекшісі, 5 қолдау қызметі, 0–3/39–43 мин тексерістері, ≥5 шегі және оқшауланған қолдау сұрауы тесттері.
import assert from 'node:assert/strict'
import {
  submitWindowCheckin,
  submitUnderstandingPulse,
  getClassWellbeingSummary,
  listPairInvites,
  createPairInvite,
  respondPairInvite,
  createSupportRequest,
  listSupportRequests,
  buildSafeCompanionReply,
  _resetCompanionStoreForTests,
} from '../server/companionSupport.js'
import { getJournalOverview, _resetJournalStoreForTests } from '../server/gradeJournal.js'

const STUDENT = { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
const PEER = { id: 'stu-sanzhar', name: 'Санжар Төлеген', role: 'student' }
const TEACHER = { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
const COUNSELOR = { id: 'counselor-aigul', name: 'Айгүл Маратқызы', role: 'counselor' }
const PARENT = { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', role: 'parent' }
const ADMIN = { id: 'admin', name: 'Әкімші', role: 'admin' }

let passed = 0
function test(name, fn) {
  try {
    fn()
    console.log(`  ✓ ${name}`)
    passed += 1
  } catch (e) {
    console.error(`  ✗ ${name}`)
    throw e
  }
}

console.log('Stage 09 Ayala Companion & Five Wellbeing Services tests:')

_resetJournalStoreForTests()
_resetCompanionStoreForTests()

test('Start (0–3 min) & End (39–43 min) check-ins enforce ≥5 anonymous threshold per window and never alter grades', () => {
  const gradesBefore = JSON.stringify(getJournalOverview(STUDENT).records)

  // Бастапқыда start терезесінде 4 жауап (<5) → жасырылады! end терезесінде 5 (≥5) → ашық
  const sumBefore = getClassWellbeingSummary(TEACHER, { classId: 'cls-8a', lessonId: 'g8-for' })
  assert.equal(sumBefore.startWindow.suppressed, true)
  assert.equal(sumBefore.startWindow.counts, null)
  assert.equal(sumBefore.endWindow.suppressed, false)

  // 5-ші жауап келгенде start терезесі анонимді түрде ашылады
  const chk = submitWindowCheckin({
    actor: STUDENT, lessonId: 'g8-for', window: 'start', mood: 'tired', visibility: 'private',
  })
  assert.equal(chk.checkin.affectsAcademicGrade, false)
  assert.equal(chk.checkin.visibility, 'private')

  const sumAfter = getClassWellbeingSummary(TEACHER, { classId: 'cls-8a', lessonId: 'g8-for' })
  assert.equal(sumAfter.startWindow.suppressed, false)
  assert.equal(sumAfter.startWindow.count, 5)

  // 15–17 мин түсіну пульсі көңіл күйден бөлек сақталады
  const pulse = submitUnderstandingPulse({ actor: STUDENT, lessonId: 'g8-for', level: 'mixed' })
  assert.ok(pulse.pulse.mixed >= 2)

  // Көңіл күй оқиғасы академиялық бағаны ЕШҚАШАН өзгертпейді!
  const gradesAfter = JSON.stringify(getJournalOverview(STUDENT).records)
  assert.equal(gradesBefore, gradesAfter)
})

test('Solve Together sends neutral pair invitation (never revealing reason) and handles accept & decline', () => {
  const inv1 = createPairInvite({ actor: STUDENT, toStudentId: 'stu-sanzhar', lessonId: 'g8-for', activityKind: 'topic_practice' })
  assert.ok(inv1.invite.neutralMessage.includes('for циклі'))
  assert.ok(!inv1.invite.neutralMessage.toLowerCase().includes('уайым'))
  assert.ok(!inv1.invite.neutralMessage.toLowerCase().includes('шарша'))

  const acc = respondPairInvite({ actor: PEER, inviteId: inv1.invite.id, decision: 'accepted' })
  assert.equal(acc.invite.status, 'accepted')

  const inv2 = createPairInvite({ actor: STUDENT, toStudentId: 'stu-aruzhan', lessonId: 'g8-for', activityKind: 'stretch_break' })
  const dec = respondPairInvite({ actor: STUDENT, inviteId: inv2.invite.id, decision: 'declined' })
  assert.equal(dec.invite.status, 'declined')

  const list = listPairInvites(STUDENT, { lessonId: 'g8-for' })
  assert.ok(list.invites.length >= 2)
})

test('Ask a Trusted Adult isolates support request strictly to chosen role and hides it from other dashboards', () => {
  const req = createSupportRequest({
    actor: STUDENT,
    recipientRole: 'counselor',
    note: 'ПСИХОЛОГҚА_ҚҰПИЯ_СҰРАУ_888: бүгін сәл қобалжып тұрмын, сөйлескім келеді.',
    shareLessonTopic: true,
    shareMood: false,
    lessonId: 'g8-for',
  })
  assert.equal(req.request.deliveryStatus, 'delivered')
  assert.equal(req.request.affectsAcademicGrade, false)
  assert.ok(req.honestNotice.includes('111'))

  // Оқушы өзі және таңдалған Психолог көреді
  assert.ok(listSupportRequests(STUDENT).requests.some(r => r.note.includes('ПСИХОЛОГҚА_ҚҰПИЯ_СҰРАУ_888')))
  assert.ok(listSupportRequests(COUNSELOR).requests.some(r => r.note.includes('ПСИХОЛОГҚА_ҚҰПИЯ_СҰРАУ_888')))

  // Мұғалім, Ата-ана және Әкімші панельдерінде ТОЛЫҚ ЖАСЫРЫН!
  assert.ok(!JSON.stringify(listSupportRequests(TEACHER)).includes('ПСИХОЛОГҚА_ҚҰПИЯ_СҰРАУ_888'))
  assert.ok(!JSON.stringify(listSupportRequests(PARENT)).includes('ПСИХОЛОГҚА_ҚҰПИЯ_СҰРАУ_888'))
  assert.ok(!JSON.stringify(listSupportRequests(ADMIN)).includes('ПСИХОЛОГҚА_ҚҰПИЯ_СҰРАУ_888'))
})

test('Debug Coach gives curriculum-aware Python range() tip with consented code without revealing private data', () => {
  const r = buildSafeCompanionReply({
    mode: 'bilgir',
    lessonId: 'g8-for',
    hintLevel: 2,
    userText: '10 саны неге шықпай тұр?',
    consentedCode: 'for i in range(1, 10):\n    print(i)',
  })
  assert.equal(r.assistantName, 'Білгір')
  assert.ok(r.reply.includes('range(1, 10)'))

  const rCalm = buildSafeCompanionReply({ mode: 'sergek', lessonId: 'g8-for' })
  assert.equal(rCalm.suggestedService, 'reset')
})

_resetCompanionStoreForTests()
console.log(`ALL ${passed} Stage 09 Companion & Wellbeing tests passed!`)
