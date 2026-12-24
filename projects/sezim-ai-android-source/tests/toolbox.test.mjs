import assert from 'node:assert/strict'
import { evaluateExpression } from '../src/lesson/calc.js'
import { runPythonSubset } from '../src/lesson/pySubset.js'
import { LESSON_RESOURCES } from '../src/lesson/lessonResources.js'
import { CLASS_PLAN_IDS } from '../src/lesson/classPlans.js'
import { getReleaseStatus, setReleaseStatus, fetchExplanation } from '../server/lessonExplanations.js'

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log('Stage 04 Toolbox, Python Runner & Explanation Gating tests:')

test('Calculator evaluates 2 × (3 + 4) === 14 with kk-KZ formatting', () => {
  const r = evaluateExpression('2 × (3 + 4)')
  assert.equal(r.ok, true)
  assert.equal(r.value, 14)
  assert.equal(r.formatted, '14')
})

test('Calculator evaluates D6 Euclidean distance √((5-7)^2 + (5-5)^2) === 2', () => {
  const r = evaluateExpression('√((5 - 7)^2 + (5 - 5)^2)')
  assert.equal(r.ok, true)
  assert.equal(r.value, 2)
})

test('Calculator handles decimals with comma and floating point rounding', () => {
  const r = evaluateExpression('0,1 + 0,2')
  assert.equal(r.ok, true)
  assert.equal(r.value, 0.3)
})

test('Calculator returns recoverable Kazakh errors for division by zero, bad syntax, and code injection', () => {
  const div0 = evaluateExpression('10 ÷ 0')
  assert.equal(div0.ok, false)
  assert.match(div0.error, /Нөлге бөлу/i)

  const badParen = evaluateExpression('2 + (3 * 4')
  assert.equal(badParen.ok, false)
  assert.match(badParen.error, /жақша/i)

  const inject = evaluateExpression('process.exit(1)')
  assert.equal(inject.ok, false)
  assert.match(inject.error, /Түсініксіз таңба/i)
})

test('Isolated Python runner executes D4 for-loop starter code accurately', () => {
  const code = `s = 0
for i in range(1, 5):
    s = s + i
print("Қосынды:", s)`
  const r = runPythonSubset(code)
  assert.equal(r.ok, true)
  assert.equal(r.engine, 'offline')
  assert.match(r.stdout, /Қосынды: 10/)
  assert.equal(typeof r.elapsedMs, 'number')
})

test('Isolated Python runner executes D5 sorting swap & comparison accurately', () => {
  const code = `a = [5, 1, 4, 2, 8]
n = len(a)
swaps = 0
for i in range(n):
    for j in range(0, n - i - 1):
        if a[j] > a[j + 1]:
            a[j], a[j + 1] = a[j + 1], a[j]
            swaps += 1
print(a)
print("swaps:", swaps)`
  const r = runPythonSubset(code)
  assert.equal(r.ok, true, r.error || '')
  assert.match(r.stdout, /\[1, 2, 4, 5, 8\]/)
  assert.match(r.stdout, /swaps: 4/)
})

test('Isolated Python runner supports input() via stdinLines', () => {
  const code = `name = input()
print("Сәлем,", name)`
  const r = runPythonSubset(code, ['Аружан'])
  assert.equal(r.ok, true, r.error || '')
  assert.match(r.stdout, /Сәлем, Аружан/)
})

test('Isolated Python runner reports readable SyntaxError with exact 1-based line number', () => {
  const code = `x = 5
for i in range(5)
    print(i)`
  const r = runPythonSubset(code)
  assert.equal(r.ok, false)
  assert.equal(r.line, 2)
  assert.match(r.error, /қос нүкте|SyntaxError|:/i)
})

test('Isolated Python runner stops infinite loop cleanly without hanging', () => {
  const code = `x = 0
while True:
    x = x + 1`
  const r = runPythonSubset(code)
  assert.equal(r.ok, false)
  assert.match(r.etype + ' ' + r.error, /Timeout|шексіз|шек/i)
})

test('All 6 lessons have offline resources, glossary, and downloadable files', () => {
  assert.equal(CLASS_PLAN_IDS.length, 6)
  for (const id of CLASS_PLAN_IDS) {
    const res = LESSON_RESOURCES[id]
    assert.ok(res, `Missing resources for ${id}`)
    assert.ok(res.readingBody?.length >= 3, `Short reading for ${id}`)
    assert.ok(res.glossary?.length >= 3, `Short glossary for ${id}`)
    assert.ok(res.downloads?.length >= 1, `Missing downloads for ${id}`)
    assert.ok(res.downloads[0].content.length > 40, `Empty download content for ${id}`)
  }
})

test('Server explanation gating blocks graded session before teacher release, allows after release', () => {
  const sid = 'TEST-INF8A'
  assert.equal(getReleaseStatus('g8-for', sid).released, false)

  // Student blocked before release
  assert.throws(
    () => fetchExplanation({ lessonId: 'g8-for', sessionId: sid, itemId: 'd4-q1', role: 'student', attempted: true }),
    (err) => err.status === 403 && err.code === 'NOT_RELEASED'
  )

  // Student cannot release
  assert.throws(
    () => setReleaseStatus({ lessonId: 'g8-for', sessionId: sid, released: true, actorRole: 'student' }),
    (err) => err.status === 403 && err.code === 'FORBIDDEN'
  )

  // Teacher releases
  const rel = setReleaseStatus({ lessonId: 'g8-for', sessionId: sid, released: true, actorRole: 'teacher' })
  assert.equal(rel.released, true)

  // Student can now view explanation in-app, marked practice-only after reveal
  const exp = fetchExplanation({ lessonId: 'g8-for', sessionId: sid, itemId: 'd4-q1', role: 'student', attempted: true })
  assert.equal(exp.ok, true)
  assert.equal(exp.key, '4')
  assert.equal(exp.practiceOnlyAfterReveal, true)
  assert.match(exp.explanation, /range\(5\)/)
})

test('Free practice requires an attempt before revealing explanation', () => {
  assert.throws(
    () => fetchExplanation({ lessonId: 'g2-internet', sessionId: 'practice', itemId: 'd1-q1', role: 'student', attempted: false }),
    (err) => err.status === 403 && err.code === 'ATTEMPT_REQUIRED'
  )
  const exp = fetchExplanation({ lessonId: 'g2-internet', sessionId: 'practice', itemId: 'd1-q1', role: 'student', attempted: true })
  assert.equal(exp.ok, true)
  assert.equal(exp.practiceOnlyAfterReveal, true)
})

console.log(`ALL ${passed} Stage 04 tests passed!`)
