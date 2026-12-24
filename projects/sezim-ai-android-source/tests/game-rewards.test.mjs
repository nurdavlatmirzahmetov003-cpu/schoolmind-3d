// 11-кезең: 12 оқу ойын механикасы, D1–D6 бейдж шығу тегі, таңдамалы рейтинг, теңдік ережесі және шартты сертификат тесттері.
import assert from 'node:assert/strict'
import { TWELVE_MECHANICS, LESSON_GAME_SIGNATURES } from '../src/lesson/gameMechanics.js'
import {
  getRewardsOverview,
  claimMechanicReward,
  updateLeaderboardPreference,
  issueLessonCertificate,
  _resetRewardsStoreForTests,
} from '../server/gameRewards.js'
import { getJournalOverview, _resetJournalStoreForTests } from '../server/gradeJournal.js'

const STU_ASEL = { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
const TEACHER = { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
const OTHER_TEACHER = { id: 'teacher-other', name: 'Басқа мұғалім', role: 'teacher' }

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

console.log('Stage 11 Twelve Learning Game Mechanics & Certificates tests:')

_resetJournalStoreForTests()
_resetRewardsStoreForTests()

test('All 12 mechanics and 6 lesson signatures (D1–D6) exist with Kazakh labels, badge provenance and 3 skills', () => {
  assert.equal(TWELVE_MECHANICS.length, 12)
  const ids = ['g2-internet', 'g3-netiquette', 'g6-ai-ethics', 'g8-for', 'g10-sort-algos', 'g11-ml']
  for (const id of ids) {
    const sig = LESSON_GAME_SIGNATURES[id]
    assert.ok(sig, `Missing signature for ${id}`)
    assert.ok(sig.sticker.title && sig.sticker.meaning)
    assert.ok(sig.badge.title && sig.badge.origin && sig.badge.objectiveCodes.length >= 1)
    assert.equal(sig.puzzle.options.length, 3)
    assert.equal(sig.skills.length, 3)
  }
})

test('Claiming mission mechanics across 6 lessons is idempotent and NEVER modifies school grades', () => {
  const gradesBefore = JSON.stringify(getJournalOverview(STU_ASEL).records)

  const c1 = claimMechanicReward({ actor: STU_ASEL, lessonId: 'g8-for', mechanicId: 'prediction_token', detail: 'range(1,11) себебі' })
  assert.equal(c1.alreadyClaimed, false)
  assert.equal(c1.xpAdded, 15)

  // Қайталау XP қоспайды (идемпотентті!)
  const c1Dup = claimMechanicReward({ actor: STU_ASEL, lessonId: 'g8-for', mechanicId: 'prediction_token' })
  assert.equal(c1Dup.alreadyClaimed, true)
  assert.equal(c1Dup.xpAdded, 0)

  claimMechanicReward({ actor: STU_ASEL, lessonId: 'g8-for', mechanicId: 'topic_sticker' })
  claimMechanicReward({ actor: STU_ASEL, lessonId: 'g8-for', mechanicId: 'learning_badge' })
  claimMechanicReward({ actor: STU_ASEL, lessonId: 'g8-for', mechanicId: 'partner_mission', detail: 'solo' })
  claimMechanicReward({ actor: STU_ASEL, lessonId: 'g8-for', mechanicId: 'extension_challenge' })
  claimMechanicReward({ actor: STU_ASEL, lessonId: 'g8-for', mechanicId: 'pet_praise_card' })

  const ov = getRewardsOverview(STU_ASEL, { lessonId: 'g8-for' })
  assert.ok(ov.profile.badges.some(b => b.id === 'bdg-d4-loop' && b.origin.includes('D4')))
  assert.ok(ov.profile.stickers.some(s => s.id === 'stk-d4-range'))
  assert.equal(JSON.stringify(getJournalOverview(STU_ASEL).records), gradesBefore)
})

test('Opt-in/out leaderboard uses approved aliases only, non-speed ties, class isolation, and teacher visibility toggle', () => {
  _resetRewardsStoreForTests()
  const ov = getRewardsOverview(STU_ASEL, { lessonId: 'g8-for', classId: 'cls-8a' })
  assert.equal(ov.leaderboard.visible, true)
  // Әсел (90) және Санжар (90) — екеуі де 1-орын (жылдамдықсыз теңдік!), Аружан (opt-out) мен Айсұлу (2А) КӨРІНБЕЙДІ!
  assert.equal(ov.leaderboard.entries.length, 2)
  assert.equal(ov.leaderboard.entries[0].rank, 1)
  assert.equal(ov.leaderboard.entries[1].rank, 1)
  assert.ok(!JSON.stringify(ov.leaderboard).includes('Әсел Нұрлан'))
  assert.ok(!JSON.stringify(ov.leaderboard).includes('Цикл шебері'))
  assert.ok(!JSON.stringify(ov.leaderboard).includes('Дерек сақшысы'))

  // Оқушы өзі рейтингтен шыққанда жеке прогресс көрсетіледі
  const optOut = updateLeaderboardPreference({ actor: STU_ASEL, optedIn: false })
  assert.equal(optOut.leaderboard.visible, false)
  assert.equal(optOut.leaderboard.reason, 'opted_out')

  // Қайта қосылу + Мұғалім рейтингті өшіру (басқа мұғалім 403!)
  updateLeaderboardPreference({ actor: STU_ASEL, optedIn: true })
  assert.throws(() => updateLeaderboardPreference({ actor: OTHER_TEACHER, classId: 'cls-8a', teacherEnabled: false }), (e) => e.status === 403)
  updateLeaderboardPreference({ actor: TEACHER, classId: 'cls-8a', teacherEnabled: false })
  const disabled = getRewardsOverview(STU_ASEL, { lessonId: 'g8-for', classId: 'cls-8a' })
  assert.equal(disabled.leaderboard.visible, false)
  assert.equal(disabled.leaderboard.reason, 'teacher_disabled')
})

test('Conditional certificate eligibility blocks unmastered/pending mastery certs and issues idempotent Mastery Cert on verified 6/7', () => {
  // D4 (g8-for) әлі жарияланбаған (pending_review) → Меңгеру сертификаты 409, бірақ Қатысу сертификаты ашық!
  assert.throws(
    () => issueLessonCertificate({ actor: STU_ASEL, lessonId: 'g8-for', requestedType: 'mastery', isDemo: true }),
    (e) => e.status === 409 && e.code === 'MASTERY_NOT_VERIFIED',
  )
  const part = issueLessonCertificate({ actor: STU_ASEL, lessonId: 'g8-for', requestedType: 'participation', isDemo: true })
  assert.equal(part.certificate.type, 'participation')
  assert.equal(part.certificate.isSample, true)

  // D5 (g10-sort-algos) қайта пысықтауда → Меңгеру сертификаты 409!
  assert.throws(
    () => issueLessonCertificate({ actor: STU_ASEL, lessonId: 'g10-sort-algos', requestedType: 'mastery', isDemo: true }),
    (e) => e.status === 409,
  )

  // D3 (g6-ai-ethics) жарияланған 6/7 (≥5/7) → Меңгеру сертификаты идемпотентті беріледі!
  const m1 = issueLessonCertificate({ actor: STU_ASEL, lessonId: 'g6-ai-ethics', requestedType: 'mastery', isDemo: true })
  assert.equal(m1.certificate.type, 'mastery')
  assert.ok(m1.certificate.id.startsWith('AYL-2026-D3-'))
  assert.equal(m1.certificate.skills.length, 3)
  assert.equal(m1.certificate.sampleLabel, 'ҮЛГІ · ДЕМО')

  const m2 = issueLessonCertificate({ actor: STU_ASEL, lessonId: 'g6-ai-ethics', requestedType: 'mastery', isDemo: true })
  assert.equal(m2.idempotent, true)
  assert.equal(m2.certificate.id, m1.certificate.id)
})

_resetRewardsStoreForTests()
console.log(`ALL ${passed} Stage 11 Learning Game Mechanics & Certificates tests passed!`)
