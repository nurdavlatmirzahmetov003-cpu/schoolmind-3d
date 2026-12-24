// 08-кезең: Оқушы белсенділігі, деректерді барынша азайту, көріну шегі және 4 рөлдің RBAC тесттері.
import assert from 'node:assert/strict'
import {
  getActivityOverview,
  recordActivityEvent,
  recordMoodCheckin,
  manageStudentShare,
  reviewHelperTopicTag,
  sendParentPraise,
  SCHOOL_TIMEZONE,
  _resetActivityStoreForTests,
} from '../server/studentActivity.js'
import { updateParentLink, _resetJournalStoreForTests } from '../server/gradeJournal.js'

const TEACHER = { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
const OTHER_TEACHER = { id: 'teacher-other', name: 'Басқа мұғалім', role: 'teacher' }
const ADMIN = { id: 'admin', name: 'Әкімші', role: 'admin' }
const STUDENT_ASEL = { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
const STUDENT_SANZHAR = { id: 'stu-sanzhar', name: 'Санжар Төлеген', role: 'student' }
const PARENT_GULMIRA = { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', role: 'parent' }
const PARENT_OTHER = { id: 'parent-other', name: 'Ермек Төлеген', role: 'parent' }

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

console.log('Stage 08 Student Activity & Role Workspaces tests:')

_resetJournalStoreForTests()
_resetActivityStoreForTests()

test('Structured academic events use Asia/Almaty timezone and reject tab-open time or raw free-text chat', () => {
  const ev = recordActivityEvent({
    actor: STUDENT_ASEL,
    eventType: 'ran_task',
    lessonId: 'g8-for',
    meta: { tool: 'Python терминалы' },
  })
  assert.equal(ev.ok, true)

  assert.throws(
    () => recordActivityEvent({ actor: STUDENT_ASEL, eventType: 'ran_task', lessonId: 'g8-for', meta: { tabOpenSeconds: 600 } }),
    (e) => e.status === 400 && e.code === 'DATA_MINIMIZATION_VIOLATION',
  )
  assert.throws(
    () => recordActivityEvent({ actor: STUDENT_ASEL, eventType: 'ran_task', lessonId: 'g8-for', meta: { chatText: 'жеке әңгіме' } }),
    (e) => e.status === 400 && e.code === 'DATA_MINIMIZATION_VIOLATION',
  )

  const ov = getActivityOverview(STUDENT_ASEL, { range: 'today' })
  assert.equal(ov.timezone, SCHOOL_TIMEZONE)
  assert.ok(ov.presence.lastActiveAt)
  assert.ok(ov.presence.joinedTodayCount >= 1)
})

test('Private mood and emotional chats stay strictly hidden; explicit shared check-in visible ONLY to chosen recipient', () => {
  // Жеке көңіл күй
  recordMoodCheckin({
    actor: STUDENT_ASEL,
    mood: 'anxious',
    mode: 'private',
    shortNote: 'ЖЕКЕ_КӨҢІЛ_КҮЙ_ҚҰПИЯ_777',
  })
  // Бөлек, тек мұғаліммен рұқсатпен бөлісілген тексеріс
  const shared = recordMoodCheckin({
    actor: STUDENT_ASEL,
    mood: 'calm',
    mode: 'shared',
    shortNote: 'ТЕК_МҰҒАЛІМГЕ_CHECKIN',
    sharedWith: ['teacher'],
  })

  // Оқушы өзінің жеке көңіл күйін көреді
  const stuOv = getActivityOverview(STUDENT_ASEL)
  assert.ok(stuOv.moodSummary.privateMoods.some(m => m.note === 'ЖЕКЕ_КӨҢІЛ_КҮЙ_ҚҰПИЯ_777'))

  // Мұғалім: бөлісілген тексерісті көреді, жеке көңіл күй мен жеке эмоциялық чатты ЕШҚАШАН көрмейді!
  const teaOv = getActivityOverview(TEACHER, { classId: 'cls-8a', studentId: 'stu-asel' })
  const teaJson = JSON.stringify(teaOv)
  assert.ok(teaJson.includes('ТЕК_МҰҒАЛІМГЕ_CHECKIN'))
  assert.ok(!teaJson.includes('ЖЕКЕ_КӨҢІЛ_КҮЙ_ҚҰПИЯ_777'))
  assert.ok(!teaJson.includes('ЖЕКЕ_ЭМОЦИЯЛЫҚ_ЧАТ_ҚҰПИЯ_999'))
  assert.equal(teaOv.moodSummary.privateMoods, undefined)
  // 8А анонимді жиынтығы (≥5) көрсетіледі, ал 2А (<5) жасырылады!
  assert.equal(teaOv.moodSummary.classAnonymousMood.suppressed, false)
  const tea2a = getActivityOverview(TEACHER, { classId: 'cls-2a' })
  assert.equal(tea2a.moodSummary.classAnonymousMood.suppressed, true)
  assert.equal(tea2a.moodSummary.classAnonymousMood.counts, null)

  // Ата-ана: тек мұғалімге жіберілген check-in-ді де, жеке көңіл күйді де КӨРМЕЙДІ!
  const parOv = getActivityOverview(PARENT_GULMIRA, { studentId: 'stu-asel' })
  const parJson = JSON.stringify(parOv)
  assert.ok(!parJson.includes('ТЕК_МҰҒАЛІМГЕ_CHECKIN'))
  assert.ok(!parJson.includes('ЖЕКЕ_КӨҢІЛ_КҮЙ_ҚҰПИЯ_777'))
  assert.ok(!parJson.includes('ЖЕКЕ_ЭМОЦИЯЛЫҚ_ЧАТ_ҚҰПИЯ_999'))

  // Әкімші де жеке эмоциялық чат пен жеке көңіл күйді көрмейді және иелік шекарасын көреді
  const admOv = getActivityOverview(ADMIN, { classId: 'cls-8a', studentId: 'stu-asel' })
  assert.ok(!JSON.stringify(admOv).includes('ЖЕКЕ_ЭМОЦИЯЛЫҚ_ЧАТ_ҚҰПИЯ_999'))
  assert.ok(admOv.ownerBoundaryNotice.includes('API кілттері'))

  // Оқушы бөлісуді тоқтатқанда мұғалім бірден көрмей қалады
  manageStudentShare({ actor: STUDENT_ASEL, kind: 'checkin', action: 'withdraw', id: shared.sharedCheckin.id })
  const teaAfter = getActivityOverview(TEACHER, { classId: 'cls-8a', studentId: 'stu-asel' })
  assert.ok(!JSON.stringify(teaAfter).includes('ТЕК_МҰҒАЛІМГЕ_CHECKIN'))
})

test('Helper bot topic tags, AI-tag review, shared academic excerpt + withdraw & difficult topic evidence', () => {
  // Python көмекші тақырып тегін тіркеу
  const h = recordActivityEvent({
    actor: STUDENT_ASEL,
    eventType: 'helper_topic_tag',
    lessonId: 'g8-for',
    tagId: 'tag-d4-range-end',
    hintLevel: 2,
    aiSuggested: true,
  })
  assert.equal(h.helperTopicEvent.aiSuggested, true)

  // Қате/ұсынылған тегті мұғалім нақтылайды
  const rev = reviewHelperTopicTag({ actor: TEACHER, helperEventId: h.helperTopicEvent.id, newTagId: 'tag-d4-loop-trace' })
  assert.equal(rev.helperTopicEvent.aiSuggested, false)
  assert.equal(rev.helperTopicEvent.tagId, 'tag-d4-loop-trace')

  // Оқушы бір академиялық сұрақ үзіндісін мұғалім мен ата-анаға бөліседі
  const sh = manageStudentShare({
    actor: STUDENT_ASEL,
    kind: 'excerpt',
    action: 'share',
    tagId: 'tag-d4-range-end',
    excerpt: 'Python range(1, 11, 2) қандай сандар шығарады?',
    sharedWith: ['teacher', 'parent'],
  })
  assert.ok(JSON.stringify(getActivityOverview(TEACHER, { classId: 'cls-8a', studentId: 'stu-asel' })).includes('range(1, 11, 2)'))
  assert.ok(JSON.stringify(getActivityOverview(PARENT_GULMIRA, { studentId: 'stu-asel' })).includes('range(1, 11, 2)'))

  // Қиын тақырыптар дәлелмен көрсетіледі
  const teaOv = getActivityOverview(TEACHER, { classId: 'cls-8a', studentId: 'stu-asel' })
  assert.ok(teaOv.difficultTopics.length > 0)
  assert.ok(teaOv.difficultTopics[0].evidenceItems.length > 0)
  assert.ok(teaOv.difficultTopics[0].nextAction.href.startsWith('#/'))

  // Үзіндіні жасырғанда мұғалім мен ата-ана енді көрмейді
  manageStudentShare({ actor: STUDENT_ASEL, kind: 'excerpt', action: 'withdraw', id: sh.sharedExcerpt.id })
  assert.ok(!JSON.stringify(getActivityOverview(TEACHER, { classId: 'cls-8a', studentId: 'stu-asel' })).includes('range(1, 11, 2)'))
})

test('Strict RBAC across sibling/unrelated student, other teacher, parent praise and parent revocation', () => {
  // Аутентификациясыз → 401
  assert.throws(() => getActivityOverview(null), (e) => e.status === 401)
  // Бөгде оқушы → 403
  assert.throws(() => getActivityOverview(STUDENT_SANZHAR, { studentId: 'stu-asel' }), (e) => e.status === 403)
  // Бөгде мұғалім → 403
  assert.throws(() => getActivityOverview(OTHER_TEACHER, { classId: 'cls-8a' }), (e) => e.status === 403)
  assert.throws(() => getActivityOverview(TEACHER, { classId: 'cls-9v-other' }), (e) => e.status === 403)
  assert.throws(() => getActivityOverview(TEACHER, { studentId: 'stu-outsider' }), (e) => e.status === 403)
  // Бөгде ата-ана → 403
  assert.throws(() => getActivityOverview(PARENT_OTHER, { studentId: 'stu-asel' }), (e) => e.status === 403)

  // Расталған ата-ана баласына мақтау жібереді → оқушы көреді
  sendParentPraise({ actor: PARENT_GULMIRA, studentId: 'stu-asel', message: 'Өте жақсы талпыныс, Әсел!' })
  assert.ok(getActivityOverview(STUDENT_ASEL).parentPraise.some(p => p.message.includes('Өте жақсы талпыныс')))

  // Әкімші ата-ана байланысын кері қайтарған сәтте белсенділік пен мақтау бірден жабылады (403)!
  updateParentLink({ actor: ADMIN, parentId: 'parent-gulmira', studentId: 'stu-asel', status: 'revoked' })
  assert.throws(() => getActivityOverview(PARENT_GULMIRA, { studentId: 'stu-asel' }), (e) => e.status === 403)
  assert.throws(() => sendParentPraise({ actor: PARENT_GULMIRA, studentId: 'stu-asel', message: 'Сәлем' }), (e) => e.status === 403)

  // Қайта қалпына келтіру
  updateParentLink({ actor: ADMIN, parentId: 'parent-gulmira', studentId: 'stu-asel', status: 'verified' })
  assert.equal(getActivityOverview(PARENT_GULMIRA, { studentId: 'stu-asel' }).ok, true)
})

_resetJournalStoreForTests()
_resetActivityStoreForTests()
console.log(`ALL ${passed} Stage 08 Student Activity tests passed!`)
