// 03-кезең модульдік тестілері: 6 сабақтың Қосымша Д сәйкестігі, 0–45 мин үзіліссіздігі,
// академиялық бағалау моделі (4+3=7), бөлек сессия контекстері, D5 сұрыптау және D6 kNN.
import assert from 'node:assert/strict'
import {
  CLASS_PLANS,
  CLASS_PLAN_IDS,
  computeAcademicScore,
  generateSortSteps,
  evaluateKnn,
  D6_KNN_DATASET,
} from '../src/lesson/classPlans.js'
import {
  contextKey,
  saveClassCheckpoint,
  loadClassCheckpoint,
  clearClassCheckpoint,
  setReturnContext,
  getReturnContext,
  clearReturnContext,
} from '../src/lesson/classSession.js'

// Жадтағы localStorage / sessionStorage имитациясы (Node ортасы үшін)
const makeStore = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  }
}
globalThis.localStorage = makeStore()
globalThis.sessionStorage = makeStore()

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`✓ ${name}`)
}

const EXPECTED = [
  { id: 'g2-internet', code: 'D1', grade: 2, term: '1-тоқсан', objs: ['2.3.1.1', '2.3.2.1'] },
  { id: 'g3-netiquette', code: 'D2', grade: 3, term: '1-тоқсан', objs: ['3.3.2.1'] },
  { id: 'g6-ai-ethics', code: 'D3', grade: 6, term: '1-тоқсан', objs: ['6.3.4.2', '6.4.1.1'] },
  { id: 'g8-for', code: 'D4', grade: 8, term: '3-тоқсан', objs: ['8.3.3.3', '8.3.3.4'] },
  { id: 'g10-sort-algos', code: 'D5', grade: 10, term: '2-тоқсан', objs: ['10.3.2.1', '10.3.2.2'] },
  { id: 'g11-ml', code: 'D6', grade: 11, term: '1-тоқсан', objs: ['11.4.1.1', '11.4.1.2'] },
]

test('All 6 Appendix D lessons exist with exact grades, terms, and objective codes', () => {
  assert.equal(CLASS_PLAN_IDS.length, 6)
  for (const exp of EXPECTED) {
    const plan = CLASS_PLANS[exp.id]
    assert.ok(plan, `Missing ${exp.id}`)
    assert.equal(plan.code, exp.code)
    assert.equal(plan.grade, exp.grade)
    assert.equal(plan.term, exp.term)
    assert.deepEqual(plan.objectiveCodes, exp.objs)
    assert.ok(plan.textbook?.ref && plan.homework?.task)
    assert.ok(plan.media?.title && plan.media?.transcript?.length >= 3)
    assert.equal(plan.assistantHints.length, 3)
  }
})

test('Every lesson timeline covers 0–45 minutes continuously with 25 min Ayala + 20 min Teacher', () => {
  for (const id of CLASS_PLAN_IDS) {
    const plan = CLASS_PLANS[id]
    assert.equal(plan.stages.length, 13, `${id} must have 13 stages`)
    let cursor = 0
    let ayala = 0
    let teacher = 0
    for (const st of plan.stages) {
      assert.equal(st.startMin, cursor, `${id}:${st.id} gap at ${cursor}`)
      assert.ok(st.endMin > st.startMin, `${id}:${st.id} non-positive duration`)
      const dur = st.endMin - st.startMin
      assert.equal(st.minutes, dur)
      if (st.owner === 'ayala') ayala += dur
      else if (st.owner === 'teacher') teacher += dur
      else assert.fail(`Unknown owner ${st.owner}`)
      assert.ok(st.learnerPrompt && st.teacherGuide && st.teacherResponse)
      cursor = st.endMin
    }
    assert.equal(cursor, 45, `${id} must end at 45`)
    assert.equal(ayala, 25, `${id} Ayala time must be 25`)
    assert.equal(teacher, 20, `${id} Teacher time must be 20`)
  }
})

test('Every lesson has 4 quiz items + 3 practice rubric items mapped to objective codes', () => {
  for (const id of CLASS_PLAN_IDS) {
    const plan = CLASS_PLANS[id]
    assert.equal(plan.quiz.length, 4, `${id} quiz count`)
    assert.equal(plan.practiceRubric.length, 3, `${id} rubric count`)
    for (const q of plan.quiz) {
      assert.ok(plan.objectiveCodes.includes(q.objectiveCode), `${id} quiz objective ${q.objectiveCode}`)
      assert.ok(q.feedbackOk && q.feedbackBad)
    }
    for (const r of plan.practiceRubric) {
      assert.ok(plan.objectiveCodes.includes(r.objectiveCode), `${id} rubric objective ${r.objectiveCode}`)
      assert.equal(r.maxPoints, 1)
    }
  }
})

test('D4 Kazakh membership question renders real Kazakh characters ("а" in "сәлем" → False)', () => {
  const q3 = CLASS_PLANS['g8-for'].quiz[2]
  assert.ok(q3.q.includes('сәлем'))
  assert.equal(q3.options[q3.correct], 'False')
})

test('Academic scoring keeps quiz (0–4) and practice (0–3) separate and excludes non-academic fields', () => {
  const plan = CLASS_PLANS['g2-internet']
  const partial = computeAcademicScore(plan, {
    quizAnswers: { 'd1-q1': 0, 'd1-q2': 0, 'd1-q3': 0, 'd1-q4': 1 },
    rubricScores: { r1: 1, r2: 1 }, // r3 not judged yet
    moodStart: 'tired',
    helpUsed: 99,
    speedMs: 500,
  })
  assert.equal(partial.quizPoints, 3)
  assert.equal(partial.quizMax, 4)
  assert.equal(partial.quizTargetMet, true)
  assert.equal(partial.practicePoints, 2)
  assert.equal(partial.practiceMax, 3)
  assert.equal(partial.combinedReady, false)
  assert.equal(partial.combinedPoints, null)

  const complete = computeAcademicScore(plan, {
    quizAnswers: { 'd1-q1': 0, 'd1-q2': 0, 'd1-q3': 0, 'd1-q4': 0 },
    rubricScores: { r1: 1, r2: 1, r3: 1 },
  })
  assert.equal(complete.combinedReady, true)
  assert.equal(complete.combinedPoints, 7)
  assert.equal(complete.combinedMax, 7)
})

test('Free practice and live class session keep distinct checkpoints + return context works', () => {
  assert.notEqual(contextKey('g8-for', 'class', 'practice'), contextKey('g8-for', 'class', 'INF8A1'))
  saveClassCheckpoint('g8-for', 'class', 'practice', { stageIdx: 2, practiceNote: 'free' })
  saveClassCheckpoint('g8-for', 'class', 'INF8A1', { stageIdx: 6, practiceNote: 'live' })
  assert.equal(loadClassCheckpoint('g8-for', 'class', 'practice').stageIdx, 2)
  assert.equal(loadClassCheckpoint('g8-for', 'class', 'INF8A1').stageIdx, 6)
  clearClassCheckpoint('g8-for', 'class', 'practice')
  assert.equal(loadClassCheckpoint('g8-for', 'class', 'practice'), null)
  assert.equal(loadClassCheckpoint('g8-for', 'class', 'INF8A1').stageIdx, 6)

  setReturnContext({ lessonId: 'g8-for', mode: 'class', sessionId: 'INF8A1', stageIdx: 6, href: '#/lessons/g8-for/class/INF8A1', title: 'D4' })
  const ctx = getReturnContext()
  assert.equal(ctx.lessonId, 'g8-for')
  assert.equal(ctx.stageIdx, 6)
  clearReturnContext()
  assert.equal(getReturnContext(), null)
})

test('D5 Sorting Race: Bubble, Selection, and Insertion all sort [5, 1, 4, 2, 8] accurately', () => {
  for (const algo of ['bubble', 'selection', 'insertion']) {
    const steps = generateSortSteps(algo, [5, 1, 4, 2, 8])
    const last = steps[steps.length - 1]
    assert.equal(last.done, true)
    assert.deepEqual(last.arr, [1, 2, 4, 5, 8], `${algo} failed to sort`)
    assert.ok(last.comparisons > 0)
  }
  const insLast = generateSortSteps('insertion', [5, 1, 4, 2, 8]).at(-1)
  assert.equal(insLast.swaps, 0)
  assert.ok(insLast.shifts > 0)
})

test('D6 Find the Neighbors: Q=(5,5) predicts A for k=1 and B for k=3 with Euclidean distance', () => {
  const k1 = evaluateKnn({ x: 5, y: 5 }, 1, D6_KNN_DATASET)
  const k3 = evaluateKnn({ x: 5, y: 5 }, 3, D6_KNN_DATASET)
  assert.equal(k1.prediction, 'A')
  assert.equal(k1.neighbors[0].id, 'A1')
  assert.equal(k1.neighbors[0].dist, 1)
  assert.equal(k3.prediction, 'B')
  assert.deepEqual(k3.neighbors.map(n => n.label), ['A', 'B', 'B'])
})

console.log(`\nALL ${passed} STAGE 03 TESTS PASSED!`)
