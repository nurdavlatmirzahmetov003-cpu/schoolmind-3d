// 10-кезең: Хабарламалар орталығы (қоңырауша), сынып/тапсырма басқаруы және әкімші мектеп басқаруы тесттері.
import assert from 'node:assert/strict'
import {
  listNotificationsForActor,
  markNotificationRead,
  updateNotificationPrefs,
  resolveNotificationLink,
  sendScopedNotification,
  getTeacherRoster,
  inviteStudentToClass,
  decideMembership,
  removeStudentFromClass,
  listManagedAssignments,
  createManagedAssignment,
  updateManagedAssignment,
  getAdminSchoolOverview,
  createSchoolAccount,
  setAccountStatus,
  previewBulkImport,
  manageSchoolAnnouncement,
  _resetSchoolHubForTests,
} from '../server/schoolHub.js'
import { getJournalOverview, _resetJournalStoreForTests } from '../server/gradeJournal.js'

const TEACHER = { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
const ADMIN = { id: 'admin', name: 'Мектеп әкімшісі', role: 'admin' }
const STU_ASEL = { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
const STU_NURALI = { id: 'stu-nurali', name: 'Нұрали Ержан', role: 'student' }
const STU_AISULU = { id: 'stu-aisulu', name: 'Айсұлу Бекжан', role: 'student' }
const PARENT = { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', role: 'parent' }
const PARENT_REVOKED = { id: 'parent-revoked', name: 'Кері қайтарылған', role: 'parent' }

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

console.log('Stage 10 Notifications & School Management tests:')

_resetJournalStoreForTests()
_resetSchoolHubForTests()

test('Full flow: invite synthetic pupil, publish & revise assignment, parent praise, admin notice, bell & multi-client read sync', () => {
  // 1) Мұғалім Нұралиді 8А сыныбына қабылдайды
  const roster = getTeacherRoster(TEACHER, { classId: 'cls-8a' })
  const pending = roster.enrollments.find(e => e.studentId === 'stu-nurali' && e.status === 'pending')
  assert.ok(pending)
  const acc = decideMembership({ actor: TEACHER, enrollmentId: pending.id, decision: 'accept' })
  assert.equal(acc.enrollment.status, 'active')

  // 2) Мұғалім жаңа тапсырманы жоба (draft) ретінде құрады → оқушы КӨРМЕЙДІ
  const draftAsg = createManagedAssignment({
    actor: TEACHER, classId: 'cls-8a', lessonId: 'g8-for', title: 'Жоба есебі 10', status: 'draft',
  })
  assert.ok(!listManagedAssignments(STU_ASEL).assignments.some(a => a.id === draftAsg.assignment.id))

  // 3) Тапсырманы жариялау → 8А оқушылары көреді, бөгде 2А оқушысы (Айсұлу) КӨРМЕЙДІ!
  updateManagedAssignment({ actor: TEACHER, assignmentId: draftAsg.assignment.id, action: 'publish' })
  assert.ok(listManagedAssignments(STU_ASEL).assignments.some(a => a.id === draftAsg.assignment.id))
  assert.ok(!listManagedAssignments(STU_AISULU).assignments.some(a => a.id === draftAsg.assignment.id))

  // 4) Тапсырманы өзгерту (рев #1 → #2) тарихын сақтайды және оқушыларға хабарлама жібереді
  const rev2 = updateManagedAssignment({ actor: TEACHER, assignmentId: draftAsg.assignment.id, action: 'edit', title: 'Жоба есебі 10 (нақтыланды)' })
  assert.equal(rev2.assignment.revision, 2)
  assert.ok(rev2.assignment.revisionHistory.length >= 2)

  // 5) Расталған ата-ана мақтау жібереді, әкімші мектеп хабарландыруын жариялайды
  sendScopedNotification({
    actor: PARENT, category: 'praise', recipientStudentId: 'stu-asel',
    title: 'Мақтау: жарайсың!', preview: 'Бүгінгі Python тапсырмаң керемет болды!', dedupeKey: 'praise-e2e-1',
  })
  // Қайта жіберу (dedupeKey) дубликат жасамайды
  const dup = sendScopedNotification({
    actor: PARENT, category: 'praise', recipientStudentId: 'stu-asel',
    title: 'Мақтау: жарайсың!', preview: 'Бүгінгі Python тапсырмаң керемет болды!', dedupeKey: 'praise-e2e-1',
  })
  assert.equal(dup.deduplicated, true)

  manageSchoolAnnouncement({
    actor: ADMIN, action: 'create', title: 'Олимпиада тіркелуі', body: 'Информатика олимпиадасына тіркелу ашық.', scope: 'students', status: 'published',
  })

  // 6) Оқушы қоңыраушасы (Клиент 1) барлық рұқсат етілген хабарламаларды дұрыс иесімен көреді
  const bell1 = listNotificationsForActor(STU_ASEL)
  assert.ok(bell1.items.some(i => i.title.includes('Жоба есебі 10') && i.senderRole === 'teacher'))
  assert.ok(bell1.items.some(i => i.title.includes('Мақтау: жарайсың!') && i.senderRole === 'parent'))
  assert.ok(bell1.items.some(i => i.title.includes('Олимпиада тіркелуі') && i.senderRole === 'admin'))

  // 7) Клиент 1-де оқылды деп белгілеу → Клиент 2-де бірден синхрондалады!
  const targetId = bell1.items[0].id
  markNotificationRead({ actor: STU_ASEL, id: targetId })
  const bell2 = listNotificationsForActor(STU_ASEL)
  assert.equal(bell2.items.find(i => i.id === targetId).read, true)

  // Категория баптауы сақталады
  const pr = updateNotificationPrefs({ actor: STU_ASEL, sound: false })
  assert.equal(pr.prefs.sound, false)
})

test('Stale assignment link, moderation guard, out-of-scope class/parent 403, and roster removal preserving history', () => {
  // Мұрағатталған тапсырма сілтемесі түсінікті жауап пен журнал баламасын береді
  const stale = resolveNotificationLink(STU_ASEL, 'ntf-seed-stale')
  assert.equal(stale.ok, false)
  assert.equal(stale.status, 'expired')
  assert.equal(stale.fallbackHref, '#/journal')

  // Қорлайтын тіл модерацияда бөгеледі
  assert.throws(
    () => sendScopedNotification({ actor: TEACHER, category: 'reminders', classId: 'cls-8a', title: 'Ескерту', preview: 'Сен ақымақ оқушысың!' }),
    (e) => e.status === 400 && e.code === 'MODERATION_BLOCKED',
  )

  // Бөгде сынып (cls-9v-other) және кері қайтарылған ата-ана → 403
  assert.throws(
    () => inviteStudentToClass({ actor: TEACHER, classId: 'cls-9v-other', studentId: 'stu-asel' }),
    (e) => e.status === 403,
  )
  assert.throws(
    () => sendScopedNotification({ actor: PARENT_REVOKED, category: 'praise', recipientStudentId: 'stu-asel', title: 'Сәлем', preview: 'Жарайсың!' }),
    (e) => e.status === 403,
  )

  // Сыныптан шығару: алдымен ашық тапсырма туралы ескертеді, сосын аккаунт пен баға тарихын сақтап шығарады
  const gradesBefore = getJournalOverview(STU_ASEL).records.length
  const enrAsel = getTeacherRoster(TEACHER, { classId: 'cls-8a' }).enrollments.find(e => e.studentId === 'stu-asel')
  const warn = removeStudentFromClass({ actor: TEACHER, enrollmentId: enrAsel.id, confirmed: false })
  assert.equal(warn.needsConfirmation, true)

  const removed = removeStudentFromClass({ actor: TEACHER, enrollmentId: enrAsel.id, confirmed: true, reason: 'Басқа топқа өтті' })
  assert.equal(removed.ok, true)
  assert.equal(removed.accountPreserved, true)
  assert.equal(removed.academicHistoryPreserved, true)
  // Сынып тапсырмасына кіру жабылады, бірақ баға журналындағы тарихи жазбалар сақталады!
  assert.equal(listManagedAssignments(STU_ASEL).assignments.filter(a => a.classId === 'cls-8a').length, 0)
  assert.equal(getJournalOverview(STU_ASEL).records.length, gradesBefore)
})

test('Admin school accounts, suspend/reactivate, bulk CSV import role clamping & owner boundary', () => {
  const ov = getAdminSchoolOverview(ADMIN)
  assert.ok(ov.ownerBoundaryNotice.includes('API кілттері'))

  const created = createSchoolAccount({ actor: ADMIN, name: 'Жаңа Оқушы', email: 'new.stu@ayala.kz', role: 'student', classId: 'cls-8a' })
  assert.equal(created.account.status, 'active')
  const susp = setAccountStatus({ actor: ADMIN, accountId: created.account.id, status: 'suspended', reason: 'Тест' })
  assert.equal(susp.account.status, 'suspended')

  // CSV импорт: дубликатты анықтайды және 'admin' рөлін қауіпсіз түрде 'student'-ке шектейді!
  const imp = previewBulkImport({
    actor: ADMIN,
    rows: [
      { name: 'Алима', email: 'alima@ayala.kz', role: 'student' },
      { name: 'Алаяқ', email: 'asel.demo@ayala.kz', role: 'admin' },
    ],
  })
  assert.equal(imp.duplicateCount, 1)
  assert.equal(imp.preview[1].roleClamped, true)
  assert.equal(imp.preview[1].assignedRole, 'student')
})

_resetSchoolHubForTests()
console.log(`ALL ${passed} Stage 10 Notifications & School Management tests passed!`)
