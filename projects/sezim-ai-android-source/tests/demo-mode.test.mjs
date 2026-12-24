import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  DEMO_NAMESPACE,
  getDemoWorkspaceState,
  demoStudentSubmit,
  demoTeacherGrade,
  demoParentPraise,
  demoAdminDraft,
  resetDemoWorkspace,
} from '../server/demoWorkspace.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = path.join(ROOT, 'server', 'data')

function shaOrNull(file) {
  const p = path.join(DATA_DIR, file)
  if (!fs.existsSync(p)) return null
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
}

test('13.1 Coherent 4-role fixture: primary & upper-secondary classes, late/returned tasks, verified & revoked parent links', () => {
  resetDemoWorkspace()

  const teacher = getDemoWorkspaceState({ role: 'teacher' })
  assert.equal(teacher.isDemo, true)
  assert.equal(teacher.namespace, DEMO_NAMESPACE)
  assert.equal(teacher.paidProviderCalls, 0)
  assert.ok(teacher.classes.some(c => c.grade === 2))
  assert.ok(teacher.classes.some(c => c.grade === 8))
  assert.ok(teacher.classes.some(c => c.grade === 10))
  assert.ok(teacher.records.some(r => r.status === 'late'))
  assert.ok(teacher.records.some(r => r.status === 'returned'))
  assert.ok(teacher.sharedQuestions.length >= 1)

  // Ата-ана: расталған балалар (Әсел + Айсұлу) арасында ауыса алады, бірақ тоқтатылған (Санжар) 403 қайтарады!
  const parentAsel = getDemoWorkspaceState({ role: 'parent', childId: 'stu-asel' })
  assert.equal(parentAsel.verifiedChildren.length, 2)
  assert.equal(parentAsel.activeChild.id, 'stu-asel')
  assert.ok(parentAsel.sharedActivityOnly.length >= 1)

  const parentAisulu = getDemoWorkspaceState({ role: 'parent', childId: 'stu-aisulu' })
  assert.equal(parentAisulu.activeChild.id, 'stu-aisulu')
  assert.ok(parentAisulu.publishedGrades.some(g => g.lessonCode === 'D1' && g.totalPoints === 7))
  assert.ok(parentAisulu.certificates.some(c => /ҮЛГІ/.test(c.watermark)))

  assert.throws(
    () => getDemoWorkspaceState({ role: 'parent', childId: 'stu-sanzhar' }),
    (e) => e.status === 403 && e.code === 'PARENT_LINK_REVOKED',
  )
})

test('13.2 Five-minute teacher demo cross-role sync + zero external/paid side effects', () => {
  resetDemoWorkspace()

  // 1) Оқушы D4 тапсырмасын тапсырады
  const sub = demoStudentSubmit({ studentId: 'stu-asel', recordId: 'drec-asel-d4', companionResetUsed: true })
  assert.equal(sub.record.status, 'pending_review')

  // 2) Мұғалім алдымен қайтаруды тексереді, сосын 6/7 бағалап жариялайды
  const ret = demoTeacherGrade({ recordId: 'drec-asel-d4', action: 'return', quizPoints: 3, practicePoints: 1 })
  assert.equal(ret.record.status, 'returned')

  const pub = demoTeacherGrade({ recordId: 'drec-asel-d4', action: 'publish', quizPoints: 3, practicePoints: 3 })
  assert.equal(pub.record.status, 'published')
  assert.equal(pub.record.totalPoints, 6)
  assert.ok(pub.certificate && /ҮЛГІ/.test(pub.certificate.watermark))

  // 3) Ата-ана жарияланған 6/7 бағаны бірден көреді және демо мадақтау жібереді (0 WhatsApp/SMS!)
  const parentAfter = getDemoWorkspaceState({ role: 'parent', childId: 'stu-asel' })
  assert.ok(parentAfter.publishedGrades.some(g => g.id === 'drec-asel-d4' && g.totalPoints === 6))
  const praise = demoParentPraise({ studentId: 'stu-asel', message: 'Керемет жетістік, Әсел!' })
  assert.equal(praise.externalMessagesSent, 0)

  // Тоқтатылған балаға мадақтау жіберуге тыйым (403)
  assert.throws(
    () => demoParentPraise({ studentId: 'stu-sanzhar', message: 'Сәлем' }),
    (e) => e.status === 403 && e.code === 'PARENT_LINK_REVOKED',
  )

  // 4) Оқушы қоңыраушасында баға + мадақтау және ҮЛГІ сертификаты көрінеді
  const studentAfter = getDemoWorkspaceState({ role: 'student', childId: 'stu-asel' })
  assert.ok(studentAfter.notifications.some(n => n.category === 'grade' && n.title.includes('6/7')))
  assert.ok(studentAfter.notifications.some(n => n.category === 'praise'))
  assert.ok(studentAfter.certificates.some(c => c.lessonCode === 'D4' && /ҮЛГІ/.test(c.watermark)))

  // 5) Әкімші жиынтығы, демо жоба және симуляцияланған медиа күйі (0 ақылы сұрау!)
  const draft = demoAdminDraft({ title: 'Информатика күні', body: 'Демо хабарландыру' })
  assert.equal(draft.draft.isDemoOnly, true)
  const adminView = getDemoWorkspaceState({ role: 'admin', includeOwnerPreview: true })
  assert.equal(adminView.simulatedMediaStatus.simulated, true)
  assert.equal(adminView.simulatedMediaStatus.paidProviderCalls, 0)
  assert.ok(adminView.adminDrafts.some(d => d.title.includes('Информатика күні')))
})

test('13.3 Demo reset purges ONLY demo-workspace.json and never touches live stores or budgets', () => {
  const beforeLive = {
    journal: shaOrNull('grade-journal.json'),
    owner: shaOrNull('owner-media.json'),
    hub: shaOrNull('school-hub.json'),
  }

  demoTeacherGrade({ recordId: 'drec-asel-d4', action: 'publish', quizPoints: 4, practicePoints: 3 })
  demoParentPraise({ studentId: 'stu-asel', message: 'Сынақ мадақтау' })
  demoAdminDraft({ title: 'Уақытша жоба' })

  const r = resetDemoWorkspace()
  assert.equal(r.ok, true)
  assert.ok(r.resetCount >= 1)

  // Демо күйі бастапқы қалпына оралды
  const studentFresh = getDemoWorkspaceState({ role: 'student', childId: 'stu-asel' })
  const d4 = studentFresh.records.find(x => x.id === 'drec-asel-d4')
  assert.equal(d4.status, 'pending_review')
  assert.equal(studentFresh.praiseInbox.length, 0)

  // Нақты сервер файлдары бір байтқа да өзгермеді!
  assert.equal(shaOrNull('grade-journal.json'), beforeLive.journal)
  assert.equal(shaOrNull('owner-media.json'), beforeLive.owner)
  assert.equal(shaOrNull('school-hub.json'), beforeLive.hub)
})
