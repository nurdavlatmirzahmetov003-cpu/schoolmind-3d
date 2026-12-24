// 07-кезең: Мектеп баға журналы, критериалды рубрика, рөлдік RBAC, аудит және нұсқа сақтау тесттері.
import assert from 'node:assert/strict'
import {
  getJournalOverview,
  getJournalRecordDetail,
  saveRubricDraft,
  publishGrades,
  correctPublishedGrade,
  updateRubricTemplate,
  setMarkingPeriodStatus,
  updateParentLink,
  getJournalNotifications,
  exportJournalCsv,
  buildProgressReport,
  _resetJournalStoreForTests,
} from '../server/gradeJournal.js'

const TEACHER = { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
const OTHER_TEACHER = { id: 'teacher-other', name: 'Басқа мұғалім', role: 'teacher' }
const ADMIN = { id: 'admin', name: 'Әкімші', role: 'admin' }
const STUDENT_ASEL = { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
const STUDENT_SANZHAR = { id: 'stu-sanzhar', name: 'Санжар Төлеген', role: 'student' }
const PARENT_GULMIRA = { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', role: 'parent' }
const PARENT_OTHER = { id: 'parent-other', name: 'Ермек Төлеген', role: 'parent' }
const PARENT_REVOKED = { id: 'parent-revoked', name: 'Кері қайтарылған өкіл', role: 'parent' }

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

console.log('Stage 07 School Grade Journal & Rubric Marking tests:')

_resetJournalStoreForTests()

test('6-lesson synthetic dataset has submitted, late, excused and incomplete states; missing/excused never show 0', () => {
  const ov = getJournalOverview(TEACHER, { classId: 'all' })
  assert.equal(ov.ok, true)
  const lessonCodes = new Set(ov.assignments.map(a => a.lessonCode))
  for (const c of ['D1', 'D2', 'D3', 'D4', 'D5', 'D6']) {
    assert.ok(lessonCodes.has(c), `Expected Appendix D lesson ${c}`)
  }

  const d4 = ov.records.filter(r => r.assignmentId === 'asg-d4')
  const asel = d4.find(r => r.studentId === 'stu-asel')
  const sanzhar = d4.find(r => r.studentId === 'stu-sanzhar')
  const aruzhan = d4.find(r => r.studentId === 'stu-aruzhan')
  const daniyar = d4.find(r => r.studentId === 'stu-daniyar')

  assert.equal(asel.status, 'submitted')
  assert.equal(sanzhar.status, 'late')
  assert.equal(aruzhan.status, 'excused')
  assert.equal(daniyar.status, 'in_progress')

  // Тапсырылмаған және босатылған жұмыс ЕШҚАШАН 0 болмайды!
  assert.equal(aruzhan.displayScore, 'Босатылды')
  assert.equal(aruzhan.published, null)
  assert.equal(daniyar.displayScore, '—')
  assert.equal(daniyar.published, null)
})

test('Teacher assigns 3/4 quiz + 2/3 rubric as draft; student and parent CANNOT see draft or private note', () => {
  const det = getJournalRecordDetail(TEACHER, 'gr-asg-d4-stu-asel')
  assert.equal(det.record.rubricSnapshot.criteria.length, 3)
  assert.ok(det.record.rubricSnapshot.workedSolution.quizKey.length === 4)
  assert.ok(det.record.evidence.code.includes('for i in range(1, 11)'))
  assert.equal(det.record.evidence.pairPartner, 'Санжар Төлеген')

  const saved = saveRubricDraft({
    actor: TEACHER,
    recordId: 'gr-asg-d4-stu-asel',
    quizPoints: 3,
    criterionScores: { r1: 1, r2: 1, r3: 0 },
    studentFeedback: 'Цикл логикасы тамаша! 3-критерийді сәл толықтыр.',
    parentFeedback: 'Әсел сабақта белсенді болды.',
    privateTeacherNote: 'ҚҰПИЯ_МҰҒАЛІМ_ЖАЗБАСЫ_123',
    status: 'reviewed',
    expectedVersion: det.record.version,
    idempotencyKey: 'k-draft-1',
  })
  assert.equal(saved.record.draft.quizPoints, 3)
  assert.equal(saved.record.draft.practicePoints, 2)
  assert.equal(saved.record.draft.totalPoints, 5)
  assert.equal(saved.record.status, 'reviewed')

  // Оқушы жобаны көрмейді!
  const stuView = getJournalOverview(STUDENT_ASEL, { assignmentId: 'asg-d4' })
  const stuRec = stuView.records[0]
  assert.equal(stuRec.published, null)
  assert.equal(stuRec.draft, undefined)
  assert.equal(stuRec.displayScore, '—')
  assert.equal(stuRec.status, 'submitted')
  assert.ok(!JSON.stringify(stuRec).includes('ҚҰПИЯ_МҰҒАЛІМ_ЖАЗБАСЫ_123'))

  // Ата-ана жобаны көрмейді!
  const parView = getJournalOverview(PARENT_GULMIRA, { studentId: 'stu-asel', assignmentId: 'asg-d4' })
  const parRec = parView.records[0]
  assert.equal(parRec.published, null)
  assert.equal(parRec.draft, undefined)
  assert.equal(parRec.displayScore, '—')
  assert.ok(!JSON.stringify(parRec).includes('ҚҰПИЯ_МҰҒАЛІМ_ЖАЗБАСЫ_123'))
})

test('Publishing 5/7 exposes identical grade across Student, Parent, Teacher and Admin Journals + emits notifications', () => {
  const cur = getJournalRecordDetail(TEACHER, 'gr-asg-d4-stu-asel').record
  const pub = publishGrades({
    actor: TEACHER,
    recordIds: ['gr-asg-d4-stu-asel'],
    expectedVersions: { 'gr-asg-d4-stu-asel': cur.version },
    idempotencyKey: 'k-pub-1',
  })
  assert.equal(pub.count, 1)
  assert.equal(pub.records[0].published.totalPoints, 5)
  assert.equal(pub.records[0].published.quizPoints, 3)
  assert.equal(pub.records[0].published.practicePoints, 2)

  for (const [label, actor, q] of [
    ['student', STUDENT_ASEL, { assignmentId: 'asg-d4' }],
    ['parent', PARENT_GULMIRA, { studentId: 'stu-asel', assignmentId: 'asg-d4' }],
    ['teacher', TEACHER, { assignmentId: 'asg-d4' }],
    ['admin', ADMIN, { assignmentId: 'asg-d4' }],
  ]) {
    const ov = getJournalOverview(actor, q)
    const r = ov.records.find(x => x.id === 'gr-asg-d4-stu-asel')
    assert.ok(r && r.published, `${label} must see published grade`)
    assert.equal(r.published.quizPoints, 3)
    assert.equal(r.published.practicePoints, 2)
    assert.equal(r.published.totalPoints, 5)
    assert.equal(r.displayScore, '5/7')
    if (label === 'student' || label === 'parent') {
      assert.ok(!JSON.stringify(r).includes('ҚҰПИЯ_МҰҒАЛІМ_ЖАЗБАСЫ_123'), `${label} must never see private note`)
    }
  }

  // Хабарламалар оқушыға да, расталған ата-анаға да жіберілді
  const stuNotifs = getJournalNotifications(STUDENT_ASEL)
  const parNotifs = getJournalNotifications(PARENT_GULMIRA)
  assert.ok(stuNotifs.some(n => n.type === 'grade_published' && n.recordId === 'gr-asg-d4-stu-asel'))
  assert.ok(parNotifs.some(n => n.type === 'grade_published' && n.recordId === 'gr-asg-d4-stu-asel'))

  // Ата-ана екінші баласына (Айсұлу) ауысқанда оның 7/7 бағасын көреді
  const parChild2 = getJournalOverview(PARENT_GULMIRA, { studentId: 'stu-aisulu' })
  assert.ok(parChild2.records.some(r => r.lessonCode === 'D1' && r.displayScore === '7/7'))
})

test('Grade correction requires reason, preserves before/after versions, emits grade_updated, and blocks stale version (409)', () => {
  const cur = getJournalRecordDetail(TEACHER, 'gr-asg-d4-stu-asel').record

  // Себепсіз түзету → 400
  assert.throws(
    () => correctPublishedGrade({
      actor: TEACHER,
      recordId: 'gr-asg-d4-stu-asel',
      quizPoints: 3,
      criterionScores: { r1: 1, r2: 1, r3: 1 },
      reason: ' ',
      expectedVersion: cur.version,
    }),
    (e) => e.status === 400 && e.code === 'REASON_REQUIRED',
  )

  // Ескі нұсқа → 409 VERSION_CONFLICT
  assert.throws(
    () => correctPublishedGrade({
      actor: TEACHER,
      recordId: 'gr-asg-d4-stu-asel',
      quizPoints: 3,
      criterionScores: { r1: 1, r2: 1, r3: 1 },
      reason: 'Қосымша дәлел көрсетілді',
      expectedVersion: cur.version - 1,
    }),
    (e) => e.status === 409 && e.code === 'VERSION_CONFLICT',
  )

  // Мұғалім себеппен 5/7 → 6/7 түзетеді
  const corr = correctPublishedGrade({
    actor: TEACHER,
    recordId: 'gr-asg-d4-stu-asel',
    quizPoints: 3,
    criterionScores: { r1: 1, r2: 1, r3: 1 },
    reason: 'Оқушы 3-критерий бойынша қосымша код түсіндірмесін ұсынды',
    expectedVersion: cur.version,
    idempotencyKey: 'k-corr-1',
  })
  assert.equal(corr.record.published.totalPoints, 6)
  assert.equal(corr.record.publishedVersions.length, 2)
  assert.equal(corr.record.publishedVersions[0].totalPoints, 5)
  assert.equal(corr.record.publishedVersions[1].totalPoints, 6)
  const aud = corr.record.auditTrail.at(-1)
  assert.equal(aud.before.totalPoints, 5)
  assert.equal(aud.after.totalPoints, 6)

  // Идемпотентті қайталау қосымша нұсқа қоспайды
  const dup = correctPublishedGrade({
    actor: TEACHER,
    recordId: 'gr-asg-d4-stu-asel',
    quizPoints: 3,
    criterionScores: { r1: 1, r2: 1, r3: 1 },
    reason: 'Оқушы 3-критерий бойынша қосымша код түсіндірмесін ұсынды',
    idempotencyKey: 'k-corr-1',
  })
  assert.equal(dup.idempotent, true)
  assert.equal(dup.record.publishedVersions.length, 2)

  // grade_updated хабарламасы түсті
  assert.ok(getJournalNotifications(STUDENT_ASEL).some(n => n.type === 'grade_updated' && n.body.includes('5/7 → 6/7')))

  // Әкімшілік түзету барлық алдыңғы нұсқаларды сақтайды (v3)
  const adm = correctPublishedGrade({
    actor: ADMIN,
    recordId: 'gr-asg-d4-stu-asel',
    quizPoints: 4,
    criterionScores: { r1: 1, r2: 1, r3: 1 },
    reason: 'Апелляция комиссиясының хаттамасы №12',
    expectedVersion: corr.record.version,
  })
  assert.equal(adm.record.published.totalPoints, 7)
  assert.equal(adm.record.publishedVersions.length, 3)
})

test('Server-side RBAC denies out-of-scope teacher, student, parent and handles revoked/relinked parent', () => {
  // Аутентификациясыз → 401
  assert.throws(() => getJournalOverview(null), (e) => e.status === 401)

  // 1) Бөгде оқушы (Санжар) Әселдің журналын сұрайды → 403
  assert.throws(() => getJournalOverview(STUDENT_SANZHAR, { studentId: 'stu-asel' }), (e) => e.status === 403)
  assert.throws(() => getJournalRecordDetail(STUDENT_SANZHAR, 'gr-asg-d4-stu-asel'), (e) => e.status === 403)

  // 2) Бөгде мұғалім (teacher-gulnaz → cls-9v-other, teacher-other → cls-8a) → 403
  assert.throws(() => getJournalOverview(TEACHER, { classId: 'cls-9v-other' }), (e) => e.status === 403)
  assert.throws(() => getJournalRecordDetail(TEACHER, 'gr-other-9v-outsider'), (e) => e.status === 403)
  assert.throws(() => getJournalOverview(OTHER_TEACHER, { classId: 'cls-8a' }), (e) => e.status === 403)

  // 3) Бөгде ата-ана (parent-other) Әселдің журналын сұрайды → 403
  assert.throws(() => getJournalOverview(PARENT_OTHER, { studentId: 'stu-asel' }), (e) => e.status === 403)

  // 4) Кері қайтарылған ата-ана (parent-revoked): 0 жазба + ескерту; тікелей сұраса 403
  const revOv = getJournalOverview(PARENT_REVOKED)
  assert.equal(revOv.records.length, 0)
  assert.ok(revOv.revokedParentNotice.includes('кері қайтарылған'))
  assert.throws(() => getJournalOverview(PARENT_REVOKED, { studentId: 'stu-asel' }), (e) => e.status === 403)

  // Әкімші қайта растайды → қолжетімділік ашылады → қайта үзеді → қайта жабылады
  updateParentLink({ actor: ADMIN, parentId: 'parent-revoked', studentId: 'stu-asel', status: 'verified' })
  const relinkedOv = getJournalOverview(PARENT_REVOKED, { studentId: 'stu-asel' })
  assert.ok(relinkedOv.records.length > 0)

  updateParentLink({ actor: ADMIN, parentId: 'parent-revoked', studentId: 'stu-asel', status: 'revoked' })
  assert.throws(() => getJournalOverview(PARENT_REVOKED, { studentId: 'stu-asel' }), (e) => e.status === 403)
})

test('Bulk publish confirmation, period lock, frozen rubric version, CSV export privacy, legacy record & progress report', () => {
  // Рубрика үлгісін өңдеу: жаңа rev #2, бірақ бұрынғы asg-d4 рев #1 күйінде қалады!
  const beforeRec = getJournalRecordDetail(TEACHER, 'gr-asg-d4-stu-asel').record
  const updatedTpl = updateRubricTemplate({
    actor: TEACHER,
    lessonId: 'g8-for',
    criteria: beforeRec.rubricSnapshot.criteria.map((c, i) => i === 0 ? { ...c, descriptor: 'Жаңартылған дескриптор v2' } : c),
  })
  assert.equal(updatedTpl.template.rubricRevision, 2)
  const afterRec = getJournalRecordDetail(TEACHER, 'gr-asg-d4-stu-asel').record
  assert.equal(afterRec.rubricSnapshot.rubricRevision, 1)
  assert.notEqual(afterRec.rubricSnapshot.criteria[0].descriptor, 'Жаңартылған дескриптор v2')

  // Кезеңді жабу: мұғалім өңдей алмайды (403 PERIOD_CLOSED), әкімші аша алады
  setMarkingPeriodStatus({ actor: ADMIN, term: '3-тоқсан', status: 'closed', reason: 'Тоқсан аяқталды' })
  assert.throws(
    () => saveRubricDraft({
      actor: TEACHER,
      recordId: 'gr-asg-d4-stu-sanzhar',
      quizPoints: 3,
      criterionScores: { r1: 1, r2: 1, r3: 0 },
    }),
    (e) => e.status === 403 && e.code === 'PERIOD_CLOSED',
  )
  setMarkingPeriodStatus({ actor: ADMIN, term: '3-тоқсан', status: 'open' })

  // Жаппай жариялау confirmBulk: true талап етеді
  assert.throws(
    () => publishGrades({ actor: TEACHER, recordIds: ['gr-asg-d4-stu-asel', 'gr-asg-d4-stu-sanzhar'], confirmBulk: false }),
    (e) => e.status === 400 && e.code === 'BULK_CONFIRM_REQUIRED',
  )

  // CSV экспорт: UTF-8 BOM бар, жеке мұғалім жазбасы ЖОҚ
  const csv = exportJournalCsv(TEACHER, { classId: 'cls-8a' })
  assert.ok(csv.startsWith('\uFEFF'))
  assert.ok(csv.includes('Әсел Нұрлан'))
  assert.ok(csv.includes('Босатылды'))
  assert.ok(!csv.includes('ҚҰПИЯ_МҰҒАЛІМ_ЖАЗБАСЫ_123'))

  // Мұрағат бағасы (рубрикасыз) және мектептен кеткен оқушы дәлелі сақталған
  const stuOv = getJournalOverview(STUDENT_ASEL)
  const legacy = stuOv.records.find(r => r.legacyWithoutRubric)
  assert.ok(legacy && legacy.displayScore === '8/10' && legacy.legacyLabel.includes('мұрағат'))

  // Оқу мақсатында дәлел болмаса — "Дәлел жеткіліксіз"
  assert.ok(stuOv.objectiveMastery.some(m => m.status === 'insufficient_evidence' && m.statusLabel === 'Дәлел жеткіліксіз'))

  // Басып шығаруға арналған үлгерім есебі академиялық нәтиже, практика және қолдау саясатын бөлек береді
  const rep = buildProgressReport(PARENT_GULMIRA, 'stu-asel')
  assert.ok(rep.academicResults.length >= 2)
  assert.ok(rep.practiceEngagement.totalAssigned >= 3)
  assert.ok(rep.optionalSupportPolicy.note.includes('академиялық бағаға ЕШҚАШАН қосылмайды'))
})

// Тесттен кейін таза синтетикалық деректі қалпына келтіру (E2E және UI таза күйден басталуы үшін)
_resetJournalStoreForTests()
console.log(`ALL ${passed} Stage 07 Grade Journal tests passed!`)
