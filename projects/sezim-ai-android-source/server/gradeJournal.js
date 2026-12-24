// 07-кезең: Мектеп баға журналы, критериалды рубрикамен тексеру және рөлдік қолжетімділік (RBAC).
// Төрт рөл (оқушы, мұғалім, ата-ана, әкімші) бір серверлік академиялық дереккөзді пайдаланады.
// МАҢЫЗДЫ ЕРЕЖЕЛЕР:
// - Жоба (draft) бағалары мен мұғалімнің жеке жазбасы оқушы мен ата-анаға ЕШҚАШАН көрінбейді.
// - Тапсырылмаған (not_started / in_progress) немесе себепті босатылған (excused) жұмыс ЕШҚАШАН 0 деп көрсетілмейді.
// - Көңіл күй, чат, сергіту үзілісі және рейтинг академиялық бағаға ЕШҚАШАН әсер етпейді және экспортқа кірмейді.
// - Жарияланған бағаның әр нұсқасы сақталады; түзету міндетті себеппен және дейін/кейін мәндерімен аудитке жазылады.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { CLASS_PLANS, CLASS_PLAN_IDS } from '../src/lesson/classPlans.js'
import { AUTHORIZED_CLASSES } from './liveSessions.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const STORE_FILE = path.join(DATA_DIR, 'grade-journal.json')

const err = (status, code, message, extra = {}) =>
  Object.assign(new Error(message), { status, code, ...extra })

export const RECORD_STATUS_KK = {
  not_started: 'Басталмады',
  in_progress: 'Орындалуда',
  submitted: 'Тапсырылды',
  late: 'Кешіктірілді',
  returned: 'Қайта пысықтау',
  excused: 'Себепті босатылды',
  reviewed: 'Жоба сақталды',
  published: 'Жарияланды',
}

export const ATTENDANCE_KK = {
  present: 'Қатысты',
  late: 'Кешікті',
  absent: 'Қатыспады',
  excused: 'Себепті босатылды',
}

export const MODE_KK = {
  live_class: 'Тірі сынып',
  homework: 'Үй тапсырмасы',
  practice: 'Жеке практика',
}

// Қосымша Д жоспарларынан бастапқы рубрика үлгілерін құру (4 квиз + 3 практика дескрипторы = 7 балл)
function buildDefaultRubricTemplate(lessonId) {
  const plan = CLASS_PLANS[lessonId]
  if (!plan) return null
  return {
    lessonId,
    rubricId: `rub-${lessonId}`,
    rubricRevision: 1,
    scoringPolicyId: 'pol-appendix-d-4-3',
    quizMax: 4,
    practiceMax: 3,
    totalMax: 7,
    conversionRule: null, // Мектеп бекітсе ғана 'kz-10pt' қосылады; түпнұсқа /7 шкаласы әрдайым көрінеді
    updatedAt: '2026-12-10T08:00:00.000Z',
    updatedBy: 'teacher-gulnaz',
    criteria: (plan.practiceRubric || []).map((r, idx) => ({
      id: r.id || `r${idx + 1}`,
      objectiveCode: r.objectiveCode || plan.objectiveCodes?.[0] || '',
      criterion: `Критерий ${idx + 1}`,
      descriptor: r.title,
      maxPoints: Number(r.maxPoints) || 1,
    })),
    workedSolution: {
      summary: `${plan.code} · ${plan.topic}: ${plan.textbook?.ref || ''}`,
      quizKey: (plan.quiz || []).map((q, idx) => ({
        index: idx + 1,
        objectiveCode: q.objectiveCode,
        question: q.q,
        correctIndex: q.correct,
        correctOption: q.options?.[q.correct] || '',
        explanation: q.feedbackOk || '',
      })),
      practiceGuide: plan.assistantHints?.map(h => `${h.title}: ${h.text}`) || [],
    },
  }
}

function makeReceipt(assignmentId, studentId, submittedAt) {
  if (!submittedAt) return null
  const digest = crypto
    .createHash('sha256')
    .update(`${assignmentId}|${studentId}|${submittedAt}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase()
  return {
    receiptId: `RCP-${digest}`,
    verifiedAt: submittedAt,
    status: 'verified',
  }
}

function convertScale(total, maxTotal, rule) {
  if (total === null || total === undefined || !rule) return null
  if (rule === 'kz-10pt') {
    const pct = total / Math.max(1, maxTotal)
    const ten = Math.max(1, Math.min(10, Math.round(pct * 10)))
    return { rule: 'kz-10pt', label: `${ten}/10 (мектеп шәкілі)`, value: ten, max: 10 }
  }
  return null
}

function createInitialStore() {
  const rubricTemplates = {}
  for (const lid of CLASS_PLAN_IDS) {
    rubricTemplates[lid] = buildDefaultRubricTemplate(lid)
  }

  const parentLinks = [
    { id: 'pl-1', parentId: 'parent-gulmira', parentName: 'Гүлмира Қайратқызы', studentId: 'stu-asel', studentName: 'Әсел Нұрлан', classId: 'cls-8a', status: 'verified', verifiedAt: '2026-09-02T09:00:00.000Z' },
    { id: 'pl-2', parentId: 'parent-gulmira', parentName: 'Гүлмира Қайратқызы', studentId: 'stu-aisulu', studentName: 'Айсұлу Бекжан', classId: 'cls-2a', status: 'verified', verifiedAt: '2026-09-02T09:05:00.000Z' },
    { id: 'pl-3', parentId: 'parent-other', parentName: 'Ермек Төлеген', studentId: 'stu-sanzhar', studentName: 'Санжар Төлеген', classId: 'cls-8a', status: 'verified', verifiedAt: '2026-09-03T10:00:00.000Z' },
    { id: 'pl-4', parentId: 'parent-revoked', parentName: 'Бұрынғы өкіл (кері қайтарылған)', studentId: 'stu-asel', studentName: 'Әсел Нұрлан', classId: 'cls-8a', status: 'revoked', verifiedAt: '2026-09-01T08:00:00.000Z', revokedAt: '2026-11-15T12:00:00.000Z' },
    { id: 'pl-5', parentId: 'parent-gulmira', parentName: 'Гүлмира Қайратқызы', studentId: 'stu-erasyl', studentName: 'Ерасыл Самат', classId: 'cls-3a', status: 'verified', verifiedAt: '2026-09-02T09:10:00.000Z' },
    { id: 'pl-6', parentId: 'parent-gulmira', parentName: 'Гүлмира Қайратқызы', studentId: 'stu-miras', studentName: 'Мирас Әбіл', classId: 'cls-6b', status: 'verified', verifiedAt: '2026-09-02T09:15:00.000Z' },
    { id: 'pl-7', parentId: 'parent-gulmira', parentName: 'Гүлмира Қайратқызы', studentId: 'stu-timur', studentName: 'Тимур Қуат', classId: 'cls-10a', status: 'verified', verifiedAt: '2026-09-02T09:20:00.000Z' },
    { id: 'pl-8', parentId: 'parent-gulmira', parentName: 'Гүлмира Қайратқызы', studentId: 'stu-bekzat', studentName: 'Бекзат Ғалым', classId: 'cls-11a', status: 'verified', verifiedAt: '2026-09-02T09:25:00.000Z' },
  ]

  const markingPeriods = [
    { id: 'mp-1', term: '1-тоқсан', status: 'open', updatedAt: '2026-09-01T08:00:00.000Z', updatedBy: 'admin' },
    { id: 'mp-2', term: '2-тоқсан', status: 'open', updatedAt: '2026-11-01T08:00:00.000Z', updatedBy: 'admin' },
    { id: 'mp-3', term: '3-тоқсан', status: 'open', updatedAt: '2026-12-01T08:00:00.000Z', updatedBy: 'admin' },
    { id: 'mp-4', term: '4-тоқсан', status: 'open', updatedAt: '2026-12-01T08:00:00.000Z', updatedBy: 'admin' },
  ]

  const classMap = {
    'g2-internet': 'cls-2a',
    'g3-netiquette': 'cls-3a',
    'g6-ai-ethics': 'cls-6b',
    'g8-for': 'cls-8a',
    'g10-sort-algos': 'cls-10a',
    'g11-ml': 'cls-11a',
  }

  const assignments = {}
  const records = {}

  const makeAsg = (lessonId, idx) => {
    const plan = CLASS_PLANS[lessonId]
    const cls = AUTHORIZED_CLASSES.find(c => c.id === classMap[lessonId])
    const tpl = structuredClone(rubricTemplates[lessonId])
    const id = `asg-${plan.code.toLowerCase()}`
    const dueIso = new Date(Date.UTC(2026, 11, 16, 15 + idx, 0, 0)).toISOString()
    const resubIso = new Date(Date.UTC(2026, 11, 20, 18, 0, 0)).toISOString()
    assignments[id] = {
      id,
      sessionId: `LS-SEED-${plan.code}`,
      classId: cls.id,
      classCode: cls.code,
      className: cls.name,
      grade: plan.grade,
      term: plan.term,
      subject: plan.subject,
      lessonId,
      lessonCode: plan.code,
      lessonTitle: plan.topic,
      objectiveCodes: [...plan.objectiveCodes],
      mode: 'live_class',
      dueAt: dueIso,
      resubmissionUntil: resubIso,
      scoringPolicyId: tpl.scoringPolicyId,
      rubricRevision: tpl.rubricRevision,
      rubricSnapshot: tpl,
      autoPublishQuiz: false,
      createdBy: 'teacher-gulnaz',
      createdAt: '2026-12-16T08:00:00.000Z',
    }
    return { asg: assignments[id], cls, plan }
  }

  // Барлық 6 ҚМЖ (D1–D6) бойынша синтетикалық академиялық жазбалар
  CLASS_PLAN_IDS.forEach((lid, idx) => {
    const { asg, cls, plan } = makeAsg(lid, idx)
    cls.roster.forEach((stu, sIdx) => {
      const recId = `gr-${asg.id}-${stu.id}`
      const base = {
        id: recId,
        assignmentId: asg.id,
        sessionId: asg.sessionId,
        classId: cls.id,
        className: cls.name,
        grade: plan.grade,
        term: plan.term,
        subject: plan.subject,
        lessonId: lid,
        lessonCode: plan.code,
        lessonTitle: plan.topic,
        studentId: stu.id,
        studentName: stu.name,
        studentLeftRoster: false,
        legacyWithoutRubric: false,
        legacyMark: null,
        version: 1,
        attendance: 'present',
        status: 'not_started',
        submittedAt: null,
        isLate: false,
        attemptCount: 0,
        attempts: [],
        evidence: {
          responseText: '',
          code: '',
          output: '',
          fileName: '',
          pairPartner: '',
          pairRole: '',
          pairEvidence: '',
          reflectionText: '',
          reflectionLight: '',
        },
        acknowledgement: null,
        draft: null,
        published: null,
        publishedVersions: [],
        auditTrail: [],
        idempotencyKeys: [],
        updatedAt: '2026-12-16T09:00:00.000Z',
      }

      // D4 · 8А · for циклі — 4 оқушы 4 түрлі нақты күйде (тапсырылды / кешікті / босатылды / орындалуда)
      if (lid === 'g8-for') {
        if (stu.id === 'stu-asel') {
          const subAt = '2026-12-16T10:28:00.000Z'
          base.status = 'submitted'
          base.submittedAt = subAt
          base.attemptCount = 2
          base.attempts = [
            { attemptNo: 1, at: '2026-12-16T10:20:00.000Z', mode: 'live_class', code: 'for i in range(1, 10):\n    print(i)', output: '1..9', quizPoints: 2 },
            { attemptNo: 2, at: subAt, mode: 'live_class', code: 's = 0\nfor i in range(1, 11):\n    s += i\nprint("Қосынды:", s)', output: 'Қосынды: 55', quizPoints: 3 },
          ]
          base.evidence = {
            responseText: 'range(1, 11) функциясы 1-ден 10-ға дейінгі сандарды қамтиды, себебі соңғы мән кірмейді.',
            code: 's = 0\nfor i in range(1, 11):\n    s += i\nprint("Қосынды:", s)',
            output: 'Қосынды: 55',
            fileName: 'for_sum_asel.py',
            pairPartner: 'Санжар Төлеген',
            pairRole: 'Код жазушы',
            pairEvidence: 'Жұппен range(1, 11) шекарасын салыстырып, 10 саны неліктен кіретінін тексердік.',
            reflectionText: 'range() соңғы шекарасын түсіндім, бірақ қадам параметрін (step) тағы жаттықтырғым келеді.',
            reflectionLight: 'green',
          }
          base.acknowledgement = makeReceipt(asg.id, stu.id, subAt)
          base.draft = {
            quizPoints: 3,
            practicePoints: null,
            criterionScores: { r1: 0, r2: 0, r3: 0 },
            studentFeedback: '',
            parentFeedback: '',
            privateTeacherNote: 'Тексеруге дайын: квиз 3/4, код таза, 3-критерийді нақтылап бағалау керек.',
            updatedAt: subAt,
            updatedBy: 'system',
          }
        } else if (stu.id === 'stu-sanzhar') {
          const subAt = '2026-12-16T19:45:00.000Z'
          base.status = 'late'
          base.attendance = 'late'
          base.isLate = true
          base.submittedAt = subAt
          base.attemptCount = 1
          base.attempts = [
            { attemptNo: 1, at: subAt, mode: 'live_class', code: 'for k in range(2, 11, 2):\n    print(k)', output: '2 4 6 8 10', quizPoints: 3 },
          ]
          base.evidence = {
            responseText: 'Жұп сандарды шығару үшін 2 қадаммен range(2, 11, 2) қолдандым.',
            code: 'for k in range(2, 11, 2):\n    print(k)',
            output: '2\n4\n6\n8\n10',
            fileName: 'even_loop.py',
            pairPartner: 'Әсел Нұрлан',
            pairRole: 'Бақылаушы және тестер',
            pairEvidence: 'Код нәтижесін Python терминалында тексерді.',
            reflectionText: 'Кешігіп тапсырдым, бірақ цикл қадамын түсіндім.',
            reflectionLight: 'yellow',
          }
          base.acknowledgement = makeReceipt(asg.id, stu.id, subAt)
        } else if (stu.id === 'stu-aruzhan') {
          base.status = 'excused'
          base.attendance = 'excused'
          base.evidence.responseText = ''
          base.auditTrail.push({
            id: 'aud-seed-exc',
            action: 'excuse',
            actorId: 'teacher-gulnaz',
            actorRole: 'teacher',
            actorName: 'Гүлназ Серік',
            reason: 'Мектеп олимпиадасына қатысуына байланысты себепті босатылды',
            at: '2026-12-16T09:15:00.000Z',
          })
        } else {
          // Данияр — аяқталмаған / орындалуда (0 деп көрсетілмейді!)
          base.status = 'in_progress'
          base.attemptCount = 0
          base.evidence.code = 'for i in range(5):\n    # жалғастыру керек'
        }
      } else if (lid === 'g2-internet' && stu.id === 'stu-aisulu') {
        // D1 · Айсұлу — жарияланған баға (7/7), ата-ана екінші баласына ауысқанда көрінеді
        const subAt = '2026-12-14T09:25:00.000Z'
        const pubAt = '2026-12-14T11:10:00.000Z'
        base.status = 'published'
        base.submittedAt = subAt
        base.attemptCount = 1
        base.attempts = [{ attemptNo: 1, at: subAt, mode: 'live_class', quizPoints: 4 }]
        base.evidence = {
          responseText: 'Үй мекенжайы мен телефон нөмірі — жеке ақпарат, бейтаныс адамға айтпаймын.',
          code: '', output: 'Барлық 6 карточка дұрыс бөлінді', fileName: '',
          pairPartner: 'Әлихан Марат', pairRole: 'Қауіпсіздік сарапшысы',
          pairEvidence: 'Жұппен күдікті сілтемеден бас тарту жолын көрсетті.',
          reflectionText: 'Маған Қауіпсіздік қалқаны ойыны қатты ұнады!', reflectionLight: 'green',
        }
        base.acknowledgement = makeReceipt(asg.id, stu.id, subAt)
        const pub = {
          versionNo: 1, quizPoints: 4, practicePoints: 3, totalPoints: 7,
          maxQuiz: 4, maxPractice: 3, maxTotal: 7,
          criterionScores: { r1: 1, r2: 1, r3: 1 },
          studentFeedback: 'Жарайсың, Айсұлу! Жеке ақпаратты өте дұрыс ажыраттың.',
          parentFeedback: 'Айсұлу интернет қауіпсіздігі ережелерін толық меңгерді (7/7).',
          publishedAt: pubAt, publishedBy: 'teacher-gulnaz', publishedByName: 'Гүлназ Серік',
          rubricRevision: 1, conversion: null,
        }
        base.draft = { ...pub, privateTeacherNote: 'Үлгілі жұмыс.' }
        base.published = pub
        base.publishedVersions = [pub]
      } else if (lid === 'g6-ai-ethics' && stu.id === 'stu-asel') {
        // D3 · Әсел — жарияланған баға (6/7)
        const subAt = '2026-12-12T10:25:00.000Z'
        const pubAt = '2026-12-12T14:00:00.000Z'
        base.status = 'published'
        base.submittedAt = subAt
        base.attemptCount = 1
        base.attempts = [{ attemptNo: 1, at: subAt, mode: 'live_class', quizPoints: 4 }]
        base.evidence = {
          responseText: 'ЖИ жауабын кемінде 2 сенімді дереккөзден тексеріп, авторлық құқықты сақтау қажет.',
          code: '', output: 'Детектив тексеруі: 3/3 жағдай талданды', fileName: '',
          pairPartner: 'Мирас Әбіл', pairRole: 'Факті тексеруші',
          pairEvidence: 'Жалған дәйексөзді анықтап, түзету жолын ұсынды.',
          reflectionText: 'ЖИ-дің галлюцинациясын тексеруді үйрендім.', reflectionLight: 'green',
        }
        base.acknowledgement = makeReceipt(asg.id, stu.id, subAt)
        const pub = {
          versionNo: 1, quizPoints: 4, practicePoints: 2, totalPoints: 6,
          maxQuiz: 4, maxPractice: 3, maxTotal: 7,
          criterionScores: { r1: 1, r2: 1, r3: 0 },
          studentFeedback: 'Квиз 4/4! Дереккөз дәлелін тағы бір сөйлеммен толықтырсаң 7/7 болады.',
          parentFeedback: 'Әсел ЖИ этикасы тақырыбын жақсы меңгерді (6/7).',
          publishedAt: pubAt, publishedBy: 'teacher-gulnaz', publishedByName: 'Гүлназ Серік',
          rubricRevision: 1, conversion: null,
        }
        base.draft = { ...pub, privateTeacherNote: 'Келесі сабақта дереккөзге сілтеме жазуға назар аудару.' }
        base.published = pub
        base.publishedVersions = [pub]
      } else if (lid === 'g10-sort-algos' && stu.id === 'stu-asel') {
        // D5 · Әсел — қайта пысықтауға қайтарылған жұмыс (баға жарияланбаған)
        const subAt = '2026-12-15T11:30:00.000Z'
        base.status = 'returned'
        base.submittedAt = subAt
        base.attemptCount = 1
        base.attempts = [{ attemptNo: 1, at: subAt, mode: 'live_class', code: 'arr = [5, 2, 9, 1]\narr.sort()\nprint(arr)', output: '[1, 2, 5, 9]', quizPoints: 3 }]
        base.evidence = {
          responseText: 'Тізімді сұрыптау үшін Python-дағы sort() әдісін қолдандым.',
          code: 'arr = [5, 2, 9, 1]\narr.sort()\nprint(arr)',
          output: '[1, 2, 5, 9]',
          fileName: 'sort_attempt1.py',
          pairPartner: 'Тимур Қуат', pairRole: 'Алгоритм талдаушы',
          pairEvidence: 'Көпіршікті сұрыптаудың алмасу санын салыстыру әлі аяқталмады.',
          reflectionText: 'Көпіршікті сұрыптау циклін қолмен жазып көремін.', reflectionLight: 'yellow',
        }
        base.acknowledgement = makeReceipt(asg.id, stu.id, subAt)
        base.draft = {
          quizPoints: 3, practicePoints: 1,
          criterionScores: { r1: 1, r2: 0, r3: 0 },
          studentFeedback: 'Дайын sort() орнына көпіршікті сұрыптау циклін өзің жазып қайта жіберші — жақсы шығады!',
          parentFeedback: 'Қайта пысықтауға жіберілді (мерзімі 20 желтоқсанға дейін).',
          privateTeacherNote: 'Ішкі цикл шекарасын тексеру керек.',
          updatedAt: '2026-12-15T14:20:00.000Z', updatedBy: 'teacher-gulnaz',
        }
      } else if (lid === 'g11-ml' && stu.id === 'stu-bekzat') {
        // Мектептен кеткен оқушының сақталған дәлелі (retention policy)
        const subAt = '2026-12-11T12:15:00.000Z'
        base.status = 'published'
        base.studentLeftRoster = true
        base.submittedAt = subAt
        base.attemptCount = 1
        base.evidence.responseText = 'k=3 көршілері бойынша жаңа нүкте 1-класқа жатады.'
        base.acknowledgement = makeReceipt(asg.id, stu.id, subAt)
        const pub = {
          versionNo: 1, quizPoints: 3, practicePoints: 3, totalPoints: 6,
          maxQuiz: 4, maxPractice: 3, maxTotal: 7,
          criterionScores: { r1: 1, r2: 1, r3: 1 },
          studentFeedback: 'k-NN қашықтық есептеуі дәл орындалды.',
          parentFeedback: 'Жұмыс сәтті бағаланды (6/7).',
          publishedAt: '2026-12-11T15:00:00.000Z', publishedBy: 'teacher-gulnaz', publishedByName: 'Гүлназ Серік',
          rubricRevision: 1, conversion: null,
        }
        base.draft = { ...pub, privateTeacherNote: 'Басқа мектепке ауысты; академиялық дәлел мұрағатта сақталды.' }
        base.published = pub
        base.publishedVersions = [pub]
      } else if (sIdx === 0 && (lid === 'g3-netiquette' || lid === 'g11-ml')) {
        const subAt = '2026-12-15T10:15:00.000Z'
        base.status = 'submitted'
        base.submittedAt = subAt
        base.attemptCount = 1
        base.evidence.responseText = `${plan.topic} бойынша тәжірибелік тапсырма орындалды.`
        base.acknowledgement = makeReceipt(asg.id, stu.id, subAt)
      }

      records[recId] = base
    })
  })

  // Рубрика енгізілгенге дейінгі мұрағат бағасы (legacy record without rubric — honest label!)
  const legacyAsgId = 'asg-legacy-2025'
  assignments[legacyAsgId] = {
    id: legacyAsgId,
    sessionId: null,
    classId: 'cls-8a',
    classCode: '8А',
    className: '8 «А» сыныбы',
    grade: 8,
    term: '1-тоқсан',
    subject: 'Информатика және жасанды интеллект',
    lessonId: 'g8-for',
    lessonCode: 'МҰР',
    lessonTitle: 'Санау жүйелері (рубрикаға дейінгі мұрағат)',
    objectiveCodes: ['8.2.1.1'],
    mode: 'practice',
    dueAt: '2026-10-15T15:00:00.000Z',
    resubmissionUntil: null,
    scoringPolicyId: 'legacy-10pt',
    rubricRevision: 0,
    rubricSnapshot: null,
    autoPublishQuiz: false,
    createdBy: 'teacher-gulnaz',
    createdAt: '2026-10-10T08:00:00.000Z',
  }
  records['gr-legacy-asel'] = {
    id: 'gr-legacy-asel',
    assignmentId: legacyAsgId,
    sessionId: null,
    classId: 'cls-8a',
    className: '8 «А» сыныбы',
    grade: 8,
    term: '1-тоқсан',
    subject: 'Информатика және жасанды интеллект',
    lessonId: 'g8-for',
    lessonCode: 'МҰР',
    lessonTitle: 'Санау жүйелері (рубрикаға дейінгі мұрағат)',
    studentId: 'stu-asel',
    studentName: 'Әсел Нұрлан',
    studentLeftRoster: false,
    legacyWithoutRubric: true,
    legacyMark: { score: 8, max: 10, label: '8/10' },
    version: 1,
    attendance: 'present',
    status: 'published',
    submittedAt: '2026-10-15T11:00:00.000Z',
    isLate: false,
    attemptCount: 1,
    attempts: [],
    evidence: { responseText: '', code: '', output: '', fileName: '', pairPartner: '', pairRole: '', pairEvidence: '', reflectionText: '', reflectionLight: '' },
    acknowledgement: makeReceipt(legacyAsgId, 'stu-asel', '2026-10-15T11:00:00.000Z'),
    draft: null,
    published: {
      versionNo: 1,
      quizPoints: null,
      practicePoints: null,
      totalPoints: 8,
      maxQuiz: null,
      maxPractice: null,
      maxTotal: 10,
      criterionScores: null,
      studentFeedback: 'Рубрика енгізілгенге дейінгі мұрағат бағасы сақталды (дескриптор дәлелі жоқ).',
      parentFeedback: 'Рубрикаға дейінгі кезең бағасы: 8/10.',
      publishedAt: '2026-10-16T09:00:00.000Z',
      publishedBy: 'teacher-gulnaz',
      publishedByName: 'Гүлназ Серік',
      rubricRevision: 0,
      conversion: null,
    },
    publishedVersions: [],
    auditTrail: [],
    idempotencyKeys: [],
    updatedAt: '2026-10-16T09:00:00.000Z',
  }

  // Бөгде сынып (cls-9v-other) жазбасы — бөгде мұғалім/оқушы рұқсатын (403) тексеру үшін
  assignments['asg-other-9v'] = {
    id: 'asg-other-9v',
    sessionId: 'LS-OTHER-9V',
    classId: 'cls-9v-other',
    classCode: '9В',
    className: '9 «В» сыныбы (басқа мұғалім)',
    grade: 9,
    term: '3-тоқсан',
    subject: 'Информатика және жасанды интеллект',
    lessonId: 'g8-for',
    lessonCode: 'D4',
    lessonTitle: 'for циклі (басқа мұғалім сыныбы)',
    objectiveCodes: ['8.3.3.3', '8.3.3.4'],
    mode: 'live_class',
    dueAt: '2026-12-16T18:00:00.000Z',
    resubmissionUntil: null,
    scoringPolicyId: 'pol-appendix-d-4-3',
    rubricRevision: 1,
    rubricSnapshot: structuredClone(rubricTemplates['g8-for']),
    autoPublishQuiz: false,
    createdBy: 'teacher-other',
    createdAt: '2026-12-16T08:00:00.000Z',
  }
  records['gr-other-9v-outsider'] = {
    id: 'gr-other-9v-outsider',
    assignmentId: 'asg-other-9v',
    sessionId: 'LS-OTHER-9V',
    classId: 'cls-9v-other',
    className: '9 «В» сыныбы (басқа мұғалім)',
    grade: 9,
    term: '3-тоқсан',
    subject: 'Информатика және жасанды интеллект',
    lessonId: 'g8-for',
    lessonCode: 'D4',
    lessonTitle: 'for циклі (басқа мұғалім сыныбы)',
    studentId: 'stu-outsider',
    studentName: 'Нұрбол Бөгде',
    studentLeftRoster: false,
    legacyWithoutRubric: false,
    legacyMark: null,
    version: 1,
    attendance: 'present',
    status: 'submitted',
    submittedAt: '2026-12-16T11:00:00.000Z',
    isLate: false,
    attemptCount: 1,
    attempts: [],
    evidence: { responseText: 'Құпия сынып жұмысы', code: '', output: '', fileName: '', pairPartner: '', pairRole: '', pairEvidence: '', reflectionText: '', reflectionLight: '' },
    acknowledgement: null,
    draft: null,
    published: null,
    publishedVersions: [],
    auditTrail: [],
    idempotencyKeys: [],
    updatedAt: '2026-12-16T11:00:00.000Z',
  }

  return {
    rubricTemplates,
    parentLinks,
    markingPeriods,
    assignments,
    records,
    notifications: [],
  }
}

function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
    if (raw && raw.assignments && raw.records && raw.rubricTemplates) return raw
  } catch { /* жаңа журнал қоймасы */ }
  const init = createInitialStore()
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(init, null, 2)) } catch { /* */ }
  return init
}

let store = loadStore()

function persist() {
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2)) } catch { /* */ }
}

// ---------- Рөлдік қолжетімділікті (RBAC) тексеру ----------
function getClassById(classId) {
  return AUTHORIZED_CLASSES.find(c => c.id === classId || c.code === classId) || null
}

function teacherCanAccessClass(actor, classId) {
  if (!actor) return false
  if (actor.role === 'admin') return true
  if (actor.role !== 'teacher') return false
  const cls = getClassById(classId)
  if (!cls) return false
  if (cls.teacherIds.includes(actor.id)) return true
  // Тек демо-сыныптарға (cls-9v-other емес) негізгі мұғалім рұқсат алады
  if (actor.id !== 'teacher-other' && cls.teacherIds.includes('demo-teacher')) return true
  return false
}

function getVerifiedParentChildren(parentId) {
  return store.parentLinks
    .filter(l => l.parentId === parentId && l.status === 'verified')
    .map(l => ({ studentId: l.studentId, studentName: l.studentName, classId: l.classId, verifiedAt: l.verifiedAt }))
}

function parentCanAccessStudent(actor, studentId) {
  if (!actor || actor.role !== 'parent') return false
  return store.parentLinks.some(l => l.parentId === actor.id && l.studentId === studentId && l.status === 'verified')
}

function ensurePeriodOpen(term, actor) {
  const mp = store.markingPeriods.find(p => p.term === term)
  if (mp && mp.status === 'closed' && actor.role !== 'admin') {
    throw err(403, 'PERIOD_CLOSED', `«${term}» бағалау кезеңі жабық. Түзету үшін мектеп әкімшісіне жүгініңіз.`)
  }
}

function pushNotification({ recipientId, recipientRole, type, title, body, recordId, assignmentId, lessonId }) {
  const n = {
    id: `jn-${crypto.randomBytes(5).toString('hex')}`,
    recipientId,
    recipientRole,
    type,
    title,
    body,
    recordId,
    assignmentId,
    lessonId,
    read: false,
    createdAt: new Date().toISOString(),
  }
  store.notifications.unshift(n)
  store.notifications = store.notifications.slice(0, 300)
  return n
}

// ---------- Көріністі рөл бойынша тазарту (privacy + draft barrier!) ----------
function sanitizeRecordForRole(rec, actor, { includeDetail = false } = {}) {
  const asg = store.assignments[rec.assignmentId]
  const isStaff = actor.role === 'teacher' || actor.role === 'admin'

  // Оқушы мен ата-ана үшін: жоба бағасы (draft) мен жеке жазба (privateTeacherNote) ТОЛЫҚ АЛЫНЫП ТАСТАЛАДЫ!
  const isPublished = rec.status === 'published' && !!rec.published
  const publicStatus = !isStaff && rec.status === 'reviewed' ? 'submitted' : rec.status

  const out = {
    id: rec.id,
    assignmentId: rec.assignmentId,
    sessionId: rec.sessionId,
    classId: rec.classId,
    className: rec.className,
    grade: rec.grade,
    term: rec.term,
    subject: rec.subject,
    lessonId: rec.lessonId,
    lessonCode: rec.lessonCode,
    lessonTitle: rec.lessonTitle,
    objectiveCodes: asg?.objectiveCodes || [],
    mode: asg?.mode || 'live_class',
    modeLabel: MODE_KK[asg?.mode || 'live_class'] || 'Тірі сынып',
    dueAt: asg?.dueAt || null,
    resubmissionUntil: asg?.resubmissionUntil || null,
    rubricRevision: asg?.rubricRevision ?? 0,
    studentId: rec.studentId,
    studentName: rec.studentName,
    studentLeftRoster: !!rec.studentLeftRoster,
    legacyWithoutRubric: !!rec.legacyWithoutRubric,
    legacyLabel: rec.legacyWithoutRubric ? 'Рубрика енгізілгенге дейінгі мұрағат бағасы (дескриптор дәлелі жоқ)' : null,
    version: rec.version,
    attendance: rec.attendance,
    attendanceLabel: ATTENDANCE_KK[rec.attendance] || rec.attendance,
    status: publicStatus,
    statusLabel: RECORD_STATUS_KK[publicStatus] || publicStatus,
    submittedAt: rec.submittedAt,
    isLate: !!rec.isLate,
    attemptCount: rec.attemptCount || 0,
    acknowledgement: rec.acknowledgement || null,
    updatedAt: rec.updatedAt,
    // Жарияланған баға (барлық рұқсат етілген рөлдерге бірдей!)
    published: isPublished
      ? {
          versionNo: rec.published.versionNo,
          quizPoints: rec.published.quizPoints,
          practicePoints: rec.published.practicePoints,
          totalPoints: rec.published.totalPoints,
          maxQuiz: rec.published.maxQuiz,
          maxPractice: rec.published.maxPractice,
          maxTotal: rec.published.maxTotal,
          criterionScores: rec.published.criterionScores,
          feedback: actor.role === 'parent'
            ? (rec.published.parentFeedback || rec.published.studentFeedback || '')
            : (rec.published.studentFeedback || ''),
          studentFeedback: isStaff || actor.role === 'student' ? (rec.published.studentFeedback || '') : undefined,
          parentFeedback: isStaff || actor.role === 'parent' ? (rec.published.parentFeedback || '') : undefined,
          publishedAt: rec.published.publishedAt,
          publishedBy: rec.published.publishedBy,
          publishedByName: rec.published.publishedByName,
          rubricRevision: rec.published.rubricRevision,
          conversion: rec.published.conversion || null,
        }
      : null,
    // Қайта пысықтау сұралғанда ғана бағасыз мұғалім пікірін оқушы/ата-анаға көрсету
    revisionNotice: !isPublished && rec.status === 'returned'
      ? (actor.role === 'parent'
          ? (rec.draft?.parentFeedback || rec.draft?.studentFeedback || 'Жұмыс қайта пысықтауға жіберілді.')
          : (rec.draft?.studentFeedback || 'Мұғалім жұмысты қайта пысықтауға жіберді.'))
      : null,
    // Тапсырылмаған/босатылған күйде НӨЛ емес екенін айқын көрсету
    displayScore: isPublished
      ? (rec.legacyWithoutRubric ? `${rec.published.totalPoints}/${rec.published.maxTotal}` : `${rec.published.totalPoints}/${rec.published.maxTotal}`)
      : (rec.status === 'excused' ? 'Босатылды' : '—'),
    hasPublishedCorrection: (rec.publishedVersions || []).length > 1,
  }

  // Тек мұғалім мен әкімшіге: жоба бағасы (draft), жеке жазба, аудит, нұсқалар тарихы және жауап кілті!
  if (isStaff) {
    out.draft = rec.draft ? { ...rec.draft } : null
    out.publishedVersions = rec.publishedVersions || []
    out.auditTrail = rec.auditTrail || []
    out.hasPendingReview = ['submitted', 'late', 'reviewed'].includes(rec.status)
  } else {
    // Оқушы/ата-анаға да жарияланған критерий сипаттамалары (жауап кілтінсіз!)
    out.rubricCriteria = (asg?.rubricSnapshot?.criteria || []).map(c => ({
      id: c.id,
      objectiveCode: c.objectiveCode,
      criterion: c.criterion,
      descriptor: c.descriptor,
      maxPoints: c.maxPoints,
    }))
    out.remediationRoute = `#/lessons/${rec.lessonId}`
  }

  if (includeDetail) {
    out.evidence = { ...rec.evidence }
    out.attempts = rec.attempts || []
    out.rubricSnapshot = asg?.rubricSnapshot
      ? {
          rubricId: asg.rubricSnapshot.rubricId,
          rubricRevision: asg.rubricSnapshot.rubricRevision,
          scoringPolicyId: asg.rubricSnapshot.scoringPolicyId,
          quizMax: asg.rubricSnapshot.quizMax,
          practiceMax: asg.rubricSnapshot.practiceMax,
          totalMax: asg.rubricSnapshot.totalMax,
          conversionRule: asg.rubricSnapshot.conversionRule,
          criteria: asg.rubricSnapshot.criteria,
          // Мұғалімнің дайын шешімі ТЕК мұғалім мен әкімшіге!
          workedSolution: isStaff ? asg.rubricSnapshot.workedSolution : null,
        }
      : null
  }
  return out
}

// ---------- Оқу мақсаттары бойынша меңгеру (Objective Mastery + Дәлел жеткіліксіз) ----------
function computeObjectiveMastery(records, onlyPublished = true) {
  const byObj = new Map()
  // Барлық 6 ҚМЖ оқу мақсаттарын тіркеу
  for (const lid of CLASS_PLAN_IDS) {
    const plan = CLASS_PLANS[lid]
    for (const obj of plan.objectives || []) {
      if (!byObj.has(obj.code)) {
        byObj.set(obj.code, {
          code: obj.code,
          text: obj.text,
          lessonId: lid,
          lessonCode: plan.code,
          lessonTitle: plan.topic,
          grade: plan.grade,
          remediationRoute: `#/lessons/${lid}`,
          earned: 0,
          possible: 0,
          assessedCount: 0,
          items: [],
        })
      }
    }
  }

  for (const rec of records) {
    if (rec.status === 'excused' || rec.legacyWithoutRubric) continue
    const scored = onlyPublished ? rec.published : (rec.published || rec.draft)
    if (!scored || !scored.criterionScores) continue
    const asg = store.assignments[rec.assignmentId]
    const criteria = asg?.rubricSnapshot?.criteria || []
    for (const c of criteria) {
      const bucket = byObj.get(c.objectiveCode)
      if (!bucket) continue
      const pts = Number(scored.criterionScores[c.id] ?? 0)
      bucket.earned += pts
      bucket.possible += Number(c.maxPoints || 1)
      bucket.assessedCount += 1
      bucket.items.push({ recordId: rec.id, studentName: rec.studentName, descriptor: c.descriptor, pts, max: c.maxPoints })
    }
  }

  return Array.from(byObj.values()).map(b => {
    if (b.assessedCount === 0 || b.possible === 0) {
      return {
        ...b,
        status: 'insufficient_evidence',
        statusLabel: 'Дәлел жеткіліксіз',
        percent: null,
        needsRemediation: false,
      }
    }
    const pct = Math.round((b.earned / b.possible) * 100)
    const status = pct >= 80 ? 'mastered' : pct >= 50 ? 'developing' : 'needs_support'
    const statusLabel = status === 'mastered' ? 'Меңгерді' : status === 'developing' ? 'Даму үстінде' : 'Қолдау қажет'
    return {
      ...b,
      status,
      statusLabel,
      percent: pct,
      needsRemediation: pct < 70,
    }
  })
}

// ---------- Stage 06 Тірі сессиясынан журналға тікелей синхрондау ----------
export function syncLiveSessionToJournal(session, { studentId, submission } = {}) {
  if (!session || !session.id) return null
  const plan = CLASS_PLANS[session.lessonId]
  const cls = getClassById(session.classId)
  if (!plan || !cls) return null

  const asgId = `asg-live-${session.id}`
  if (!store.assignments[asgId]) {
    const tpl = structuredClone(store.rubricTemplates[session.lessonId] || buildDefaultRubricTemplate(session.lessonId))
    const due = new Date(Date.now() + 2 * 3600 * 1000).toISOString()
    const resub = new Date(Date.now() + 4 * 86400 * 1000).toISOString()
    store.assignments[asgId] = {
      id: asgId,
      sessionId: session.id,
      classId: cls.id,
      classCode: cls.code,
      className: cls.name,
      grade: plan.grade,
      term: plan.term,
      subject: plan.subject,
      lessonId: session.lessonId,
      lessonCode: plan.code,
      lessonTitle: `${plan.topic} (Тірі сессия ${session.id})`,
      objectiveCodes: [...plan.objectiveCodes],
      mode: 'live_class',
      dueAt: due,
      resubmissionUntil: resub,
      scoringPolicyId: tpl.scoringPolicyId,
      rubricRevision: tpl.rubricRevision,
      rubricSnapshot: tpl,
      autoPublishQuiz: false,
      createdBy: session.teacherId || 'teacher-gulnaz',
      createdAt: new Date(session.createdAt || Date.now()).toISOString(),
    }
    for (const stu of cls.roster) {
      const recId = `gr-${asgId}-${stu.id}`
      if (!store.records[recId]) {
        const att = session.attendees?.[stu.id]
        store.records[recId] = {
          id: recId,
          assignmentId: asgId,
          sessionId: session.id,
          classId: cls.id,
          className: cls.name,
          grade: plan.grade,
          term: plan.term,
          subject: plan.subject,
          lessonId: session.lessonId,
          lessonCode: plan.code,
          lessonTitle: `${plan.topic} (Тірі сессия ${session.id})`,
          studentId: stu.id,
          studentName: stu.name,
          studentLeftRoster: false,
          legacyWithoutRubric: false,
          legacyMark: null,
          version: 1,
          attendance: att ? (att.lateArrival ? 'late' : 'present') : 'absent',
          status: att ? 'in_progress' : 'not_started',
          submittedAt: null,
          isLate: false,
          attemptCount: 0,
          attempts: [],
          evidence: { responseText: '', code: '', output: '', fileName: '', pairPartner: '', pairRole: '', pairEvidence: '', reflectionText: '', reflectionLight: '' },
          acknowledgement: null,
          draft: null,
          published: null,
          publishedVersions: [],
          auditTrail: [],
          idempotencyKeys: [],
          updatedAt: new Date().toISOString(),
        }
      }
    }
  }

  // Барлық тірі жауаптарды жазбаларға көшіру (егер бұрын жарияланбаған болса)
  const subs = submission && studentId ? [[studentId, submission]] : Object.entries(session.submissions || {})
  for (const [sid, sub] of subs) {
    const recId = `gr-${asgId}-${sid}`
    const rec = store.records[recId]
    if (!rec) continue
    const att = session.attendees?.[sid]
    rec.attendance = att?.lateArrival ? 'late' : 'present'
    const subIso = new Date(sub.submittedAt || Date.now()).toISOString()
    rec.submittedAt = subIso
    rec.attemptCount = Math.max(rec.attemptCount, sub.attemptCount || 1)
    if (rec.status !== 'published') rec.status = 'submitted'
    rec.acknowledgement = makeReceipt(asgId, sid, subIso)
    rec.evidence = {
      ...rec.evidence,
      code: sub.code || rec.evidence.code,
      responseText: sub.note || rec.evidence.responseText || 'Тірі сабақ барысында тапсырылды.',
      reflectionLight: sub.reflectionLight || rec.evidence.reflectionLight,
    }
    if (!rec.draft) {
      rec.draft = {
        quizPoints: sub.quizPoints ?? 0,
        practicePoints: null,
        criterionScores: { r1: 0, r2: 0, r3: 0 },
        studentFeedback: '',
        parentFeedback: '',
        privateTeacherNote: '',
        updatedAt: subIso,
        updatedBy: 'live_sync',
      }
    } else if (rec.status !== 'published') {
      rec.draft.quizPoints = sub.quizPoints ?? rec.draft.quizPoints
    }
    rec.updatedAt = new Date().toISOString()
  }
  persist()
  return store.assignments[asgId]
}

// ---------- Негізгі API операциялары ----------

export function getJournalOverview(actor, query = {}) {
  if (!actor || !actor.role) {
    throw err(401, 'UNAUTHENTICATED', 'Баға журналын көру үшін жүйеге кіріңіз.')
  }

  const { term, classId, subject, lessonId, assignmentId, studentId, status, filterMode, dateFrom, dateTo } = query

  // Рөл бойынша қолжетімді жазбаларды серверде қатаң сүзу
  let scopedRecords = []
  let linkedChildren = []
  let revokedParentNotice = null

  if (actor.role === 'student') {
    if (studentId && studentId !== actor.id) {
      throw err(403, 'FORBIDDEN_STUDENT_SCOPE', 'Оқушы тек өзінің баға журналын ғана көре алады.')
    }
    scopedRecords = Object.values(store.records).filter(r => r.studentId === actor.id)
  } else if (actor.role === 'parent') {
    linkedChildren = getVerifiedParentChildren(actor.id)
    const hasRevoked = store.parentLinks.some(l => l.parentId === actor.id && l.status === 'revoked')
    if (studentId && !parentCanAccessStudent(actor, studentId)) {
      throw err(403, 'FORBIDDEN_PARENT_SCOPE', 'Бұл оқушымен расталған ата-ана байланысы жоқ немесе кері қайтарылған.')
    }
    if (!linkedChildren.length) {
      revokedParentNotice = hasRevoked
        ? 'Ата-ана байланысы кері қайтарылған. Оқушы журналын көру үшін мектеп арқылы қайта растау қажет.'
        : 'Расталған бала байланысы әлі қосылмаған.'
      scopedRecords = []
    } else {
      const targetIds = studentId ? [studentId] : linkedChildren.map(c => c.studentId)
      scopedRecords = Object.values(store.records).filter(r => targetIds.includes(r.studentId))
    }
  } else if (actor.role === 'teacher') {
    if (classId && classId !== 'all' && !teacherCanAccessClass(actor, classId)) {
      throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сынып журналына қолжетімділігіңіз жоқ.')
    }
    scopedRecords = Object.values(store.records).filter(r => teacherCanAccessClass(actor, r.classId))
  } else if (actor.role === 'admin') {
    scopedRecords = Object.values(store.records)
  } else {
    throw err(403, 'FORBIDDEN_ROLE', 'Журналға рұқсат жоқ.')
  }

  // Пайдаланушы сүзгілері
  const filtered = scopedRecords.filter(r => {
    if (term && term !== 'all' && r.term !== term) return false
    if (classId && classId !== 'all' && r.classId !== classId) return false
    if (subject && subject !== 'all' && r.subject !== subject) return false
    if (lessonId && lessonId !== 'all' && r.lessonId !== lessonId) return false
    if (assignmentId && assignmentId !== 'all' && r.assignmentId !== assignmentId) return false
    if (status && status !== 'all') {
      const eff = (actor.role === 'teacher' || actor.role === 'admin') ? r.status : (r.status === 'reviewed' ? 'submitted' : r.status)
      if (eff !== status) return false
    }
    if (filterMode === 'pending' && !['submitted', 'late', 'reviewed'].includes(r.status)) return false
    if (filterMode === 'late' && !r.isLate && r.status !== 'late') return false
    if (filterMode === 'changed' && (r.publishedVersions || []).length <= 1) return false
    if (dateFrom && r.submittedAt && r.submittedAt < dateFrom) return false
    if (dateTo && r.submittedAt && r.submittedAt > dateTo) return false
    return true
  })

  const sanitized = filtered.map(r => sanitizeRecordForRole(r, actor, { includeDetail: false }))

  // Сыныптар мен тапсырмалар тізімі (тек рұқсат етілген аймақ)
  const allowedClasses = actor.role === 'admin'
    ? AUTHORIZED_CLASSES
    : actor.role === 'teacher'
      ? AUTHORIZED_CLASSES.filter(c => teacherCanAccessClass(actor, c.id))
      : []

  const assignmentIdsInScope = new Set(scopedRecords.map(r => r.assignmentId))
  const assignments = Object.values(store.assignments)
    .filter(a => assignmentIdsInScope.has(a.id) && (!classId || classId === 'all' || a.classId === classId))
    .map(a => ({
      id: a.id,
      sessionId: a.sessionId,
      classId: a.classId,
      classCode: a.classCode,
      className: a.className,
      grade: a.grade,
      term: a.term,
      subject: a.subject,
      lessonId: a.lessonId,
      lessonCode: a.lessonCode,
      lessonTitle: a.lessonTitle,
      objectiveCodes: a.objectiveCodes,
      mode: a.mode,
      dueAt: a.dueAt,
      resubmissionUntil: a.resubmissionUntil,
      rubricRevision: a.rubricRevision,
    }))

  const objectiveMastery = computeObjectiveMastery(
    scopedRecords.filter(r => (!studentId || r.studentId === studentId) && (!classId || classId === 'all' || r.classId === classId)),
    !(actor.role === 'teacher' || actor.role === 'admin'),
  )

  // Әкімшілік және мектептік толымдылық есебі
  const completenessByClass = allowedClasses.map(cls => {
    const cRecs = scopedRecords.filter(r => r.classId === cls.id)
    const published = cRecs.filter(r => r.status === 'published').length
    const pending = cRecs.filter(r => ['submitted', 'late', 'reviewed'].includes(r.status)).length
    const excused = cRecs.filter(r => r.status === 'excused').length
    const scored = cRecs.filter(r => r.status === 'published' && r.published && !r.legacyWithoutRubric)
    const avgPoints = scored.length
      ? Number((scored.reduce((acc, r) => acc + (r.published.totalPoints || 0), 0) / scored.length).toFixed(2))
      : null
    return {
      classId: cls.id,
      classCode: cls.code,
      className: cls.name,
      grade: cls.grade,
      totalRecords: cRecs.length,
      published,
      pending,
      excused,
      completenessPct: cRecs.length ? Math.round(((published + excused) / cRecs.length) * 100) : 0,
      avgPoints,
    }
  })

  // Жарияланған орташа балл (тек жарияланған /7 жазбалар — босатылған мен тапсырылмаған 0 болып есептелмейді!)
  const pubScored = sanitized.filter(r => r.published && !r.legacyWithoutRubric && r.published.maxTotal === 7)
  const avgPublished = pubScored.length
    ? Number((pubScored.reduce((a, r) => a + r.published.totalPoints, 0) / pubScored.length).toFixed(2))
    : null

  return {
    ok: true,
    role: actor.role,
    actor: { id: actor.id, name: actor.name, role: actor.role },
    privacyNotice: 'Көңіл күй, жеке чат, сергіту үзілісі және рейтинг академиялық бағаға кірмейді.',
    revokedParentNotice,
    linkedChildren,
    classes: allowedClasses.map(c => ({ id: c.id, code: c.code, name: c.name, grade: c.grade, roster: c.roster })),
    assignments,
    records: sanitized,
    objectiveMastery,
    markingPeriods: store.markingPeriods,
    rubricTemplates: (actor.role === 'teacher' || actor.role === 'admin') ? store.rubricTemplates : undefined,
    parentLinks: actor.role === 'admin' ? store.parentLinks : undefined,
    completenessByClass: (actor.role === 'teacher' || actor.role === 'admin') ? completenessByClass : undefined,
    summary: {
      total: sanitized.length,
      published: sanitized.filter(r => r.status === 'published').length,
      pending: sanitized.filter(r => ['submitted', 'late', 'reviewed'].includes(r.status)).length,
      returned: sanitized.filter(r => r.status === 'returned').length,
      excused: sanitized.filter(r => r.status === 'excused').length,
      late: sanitized.filter(r => r.isLate || r.status === 'late').length,
      avgPublished,
    },
    notifications: getJournalNotifications(actor),
  }
}

export function getJournalRecordDetail(actor, recordId) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  const rec = store.records[recordId]
  if (!rec) throw err(404, 'RECORD_NOT_FOUND', 'Журнал жазбасы табылмады.')

  if (actor.role === 'student' && rec.studentId !== actor.id) {
    throw err(403, 'FORBIDDEN_RECORD', 'Басқа оқушының жұмысына қолжетімділік жоқ.')
  }
  if (actor.role === 'parent' && !parentCanAccessStudent(actor, rec.studentId)) {
    throw err(403, 'FORBIDDEN_RECORD', 'Бұл оқушымен расталған ата-ана байланысы жоқ.')
  }
  if (actor.role === 'teacher' && !teacherCanAccessClass(actor, rec.classId)) {
    throw err(403, 'FORBIDDEN_RECORD', 'Бұл сынып жазбасына мұғалім рұқсаты жоқ.')
  }
  return { ok: true, record: sanitizeRecordForRole(rec, actor, { includeDetail: true }) }
}

function validateAndComputePoints(asg, { quizPoints, criterionScores }) {
  const tpl = asg?.rubricSnapshot
  const maxQuiz = tpl?.quizMax ?? 4
  const criteria = tpl?.criteria || []
  const q = Number(quizPoints)
  if (!Number.isFinite(q) || q < 0 || q > maxQuiz) {
    throw err(400, 'INVALID_QUIZ_POINTS', `Квиз балы 0 мен ${maxQuiz} аралығында болуы тиіс.`)
  }
  const cleanCriteria = {}
  let practicePoints = 0
  for (const c of criteria) {
    const val = Number(criterionScores?.[c.id] ?? 0)
    if (!Number.isFinite(val) || val < 0 || val > c.maxPoints) {
      throw err(400, 'INVALID_CRITERION_POINTS', `«${c.descriptor}» балы 0 мен ${c.maxPoints} аралығында болуы тиіс.`)
    }
    cleanCriteria[c.id] = val
    practicePoints += val
  }
  const maxPractice = criteria.reduce((a, c) => a + Number(c.maxPoints || 1), 0) || 3
  return {
    quizPoints: q,
    practicePoints,
    totalPoints: q + practicePoints,
    maxQuiz,
    maxPractice,
    maxTotal: maxQuiz + maxPractice,
    criterionScores: cleanCriteria,
  }
}

export function saveRubricDraft({
  actor,
  recordId,
  quizPoints,
  criterionScores,
  studentFeedback = '',
  parentFeedback = '',
  privateTeacherNote = '',
  status = 'reviewed',
  reason = '',
  expectedVersion,
  idempotencyKey,
}) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  if (!['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Тек мұғалім немесе әкімші рубрика жобасын сақтай алады.')
  }
  const rec = store.records[recordId]
  if (!rec) throw err(404, 'RECORD_NOT_FOUND', 'Журнал жазбасы табылмады.')
  if (!teacherCanAccessClass(actor, rec.classId)) {
    throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сынып жазбасын өңдеуге рұқсатыңыз жоқ.')
  }
  ensurePeriodOpen(rec.term, actor)

  if (idempotencyKey && rec.idempotencyKeys.includes(idempotencyKey)) {
    return { ok: true, idempotent: true, record: sanitizeRecordForRole(rec, actor, { includeDetail: true }) }
  }
  if (expectedVersion !== undefined && expectedVersion !== null && Number(expectedVersion) !== rec.version) {
    throw err(409, 'VERSION_CONFLICT', 'Бұл жазбаны басқа тексеруші жаңартып үлгерді. Соңғы нұсқаны жүктеп қайта тексеріңіз.', {
      currentVersion: rec.version,
    })
  }

  const allowedStatuses = new Set(['reviewed', 'returned', 'excused'])
  if (!allowedStatuses.has(status)) {
    throw err(400, 'INVALID_STATUS', 'Жоба күйі жарамсыз.')
  }

  const asg = store.assignments[rec.assignmentId]
  const now = new Date().toISOString()

  if (status === 'excused') {
    rec.status = 'excused'
    rec.attendance = 'excused'
    rec.draft = {
      quizPoints: null,
      practicePoints: null,
      criterionScores: null,
      studentFeedback: String(studentFeedback || 'Себепті босатылды').slice(0, 600),
      parentFeedback: String(parentFeedback || 'Себепті босатылды').slice(0, 600),
      privateTeacherNote: String(privateTeacherNote || reason || '').slice(0, 600),
      updatedAt: now,
      updatedBy: actor.id,
    }
    rec.auditTrail.push({
      id: `aud-${crypto.randomBytes(4).toString('hex')}`,
      action: 'excuse',
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.name,
      reason: String(reason || 'Себепті босатылды').slice(0, 300),
      at: now,
    })
  } else {
    const pts = validateAndComputePoints(asg, { quizPoints: quizPoints ?? rec.draft?.quizPoints ?? 0, criterionScores: criterionScores || rec.draft?.criterionScores || {} })
    rec.draft = {
      quizPoints: pts.quizPoints,
      practicePoints: pts.practicePoints,
      totalPoints: pts.totalPoints,
      criterionScores: pts.criterionScores,
      studentFeedback: String(studentFeedback || '').slice(0, 800),
      parentFeedback: String(parentFeedback || '').slice(0, 800),
      privateTeacherNote: String(privateTeacherNote || '').slice(0, 800),
      updatedAt: now,
      updatedBy: actor.id,
    }
    // Егер әлі жарияланбаған болса ғана күйін reviewed/returned етіп қою; жарияланған бағаны жасырын өзгертпеу!
    if (rec.status !== 'published') {
      rec.status = status
    }
    rec.auditTrail.push({
      id: `aud-${crypto.randomBytes(4).toString('hex')}`,
      action: status === 'returned' ? 'return_for_revision' : 'save_draft',
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.name,
      summary: `${pts.quizPoints}/${pts.maxQuiz} квиз + ${pts.practicePoints}/${pts.maxPractice} практика`,
      at: now,
    })
    if (status === 'returned') {
      pushNotification({
        recipientId: rec.studentId,
        recipientRole: 'student',
        type: 'revision_requested',
        title: `Қайта пысықтау: ${rec.lessonTitle}`,
        body: rec.draft.studentFeedback || 'Мұғалім жұмысты қайта пысықтауға қайтарды.',
        recordId: rec.id,
        assignmentId: rec.assignmentId,
        lessonId: rec.lessonId,
      })
    }
  }

  rec.version += 1
  rec.updatedAt = now
  if (idempotencyKey) rec.idempotencyKeys = [...rec.idempotencyKeys.slice(-20), idempotencyKey]
  persist()
  return { ok: true, record: sanitizeRecordForRole(rec, actor, { includeDetail: true }) }
}

export function publishGrades({
  actor,
  recordIds = [],
  confirmBulk = false,
  expectedVersions = {},
  idempotencyKey,
}) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  if (!['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Бағаны тек мұғалім немесе әкімші жариялай алады.')
  }
  const ids = Array.isArray(recordIds) ? [...new Set(recordIds)] : []
  if (!ids.length) throw err(400, 'EMPTY_RECORDS', 'Жариялайтын жазба таңдалмады.')
  if (ids.length > 1 && !confirmBulk) {
    throw err(400, 'BULK_CONFIRM_REQUIRED', 'Бүкіл сыныпты жаппай жариялау үшін нақты растау қажет.')
  }

  // Алдын ала барлық рұқсаттар мен нұсқаларды тексеру (атомдылық!)
  const targets = ids.map(id => {
    const rec = store.records[id]
    if (!rec) throw err(404, 'RECORD_NOT_FOUND', `Жазба табылмады: ${id}`)
    if (!teacherCanAccessClass(actor, rec.classId)) {
      throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бөтен сынып бағасын жариялауға болмайды.')
    }
    ensurePeriodOpen(rec.term, actor)
    if (rec.status === 'excused' || rec.status === 'not_started') {
      throw err(400, 'CANNOT_PUBLISH_UNSCORED', `«${rec.studentName}» жұмысы тапсырылмаған немесе босатылған — нөлмен жариялауға болмайды.`)
    }
    if (idempotencyKey && rec.idempotencyKeys.includes(idempotencyKey)) return { rec, skip: true }
    if (expectedVersions[id] !== undefined && Number(expectedVersions[id]) !== rec.version) {
      throw err(409, 'VERSION_CONFLICT', `«${rec.studentName}» жазбасы басқа сессияда өзгерген.`)
    }
    if (!rec.draft || rec.draft.quizPoints === null || rec.draft.practicePoints === null) {
      throw err(400, 'DRAFT_REQUIRED', `«${rec.studentName}» үшін алдымен квиз және рубрика балын толтырыңыз.`)
    }
    return { rec, skip: false }
  })

  const now = new Date().toISOString()
  const publishedList = []

  for (const { rec, skip } of targets) {
    if (skip) {
      publishedList.push(sanitizeRecordForRole(rec, actor, { includeDetail: true }))
      continue
    }
    const asg = store.assignments[rec.assignmentId]
    const pts = validateAndComputePoints(asg, rec.draft)
    const conv = convertScale(pts.totalPoints, pts.maxTotal, asg?.rubricSnapshot?.conversionRule)
    const versionNo = (rec.publishedVersions?.length || 0) + 1
    const pubObj = {
      versionNo,
      quizPoints: pts.quizPoints,
      practicePoints: pts.practicePoints,
      totalPoints: pts.totalPoints,
      maxQuiz: pts.maxQuiz,
      maxPractice: pts.maxPractice,
      maxTotal: pts.maxTotal,
      criterionScores: pts.criterionScores,
      studentFeedback: rec.draft.studentFeedback || '',
      parentFeedback: rec.draft.parentFeedback || rec.draft.studentFeedback || '',
      publishedAt: now,
      publishedBy: actor.id,
      publishedByName: actor.name,
      rubricRevision: asg?.rubricRevision ?? 1,
      conversion: conv,
    }
    rec.published = pubObj
    rec.publishedVersions = [...(rec.publishedVersions || []), pubObj]
    rec.status = 'published'
    rec.version += 1
    rec.updatedAt = now
    rec.auditTrail.push({
      id: `aud-${crypto.randomBytes(4).toString('hex')}`,
      action: 'publish',
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.name,
      versionNo,
      after: { quizPoints: pts.quizPoints, practicePoints: pts.practicePoints, totalPoints: pts.totalPoints },
      at: now,
    })
    if (idempotencyKey) rec.idempotencyKeys = [...rec.idempotencyKeys.slice(-20), idempotencyKey]

    // Тек сәтті сақталған соң ғана хабарлама жіберу (оқушыға + расталған ата-аналарға)
    pushNotification({
      recipientId: rec.studentId,
      recipientRole: 'student',
      type: 'grade_published',
      title: `Баға жарияланды: ${rec.lessonTitle}`,
      body: `Нәтиже: ${pts.totalPoints}/${pts.maxTotal} (квиз ${pts.quizPoints}/${pts.maxQuiz}, практика ${pts.practicePoints}/${pts.maxPractice}).`,
      recordId: rec.id,
      assignmentId: rec.assignmentId,
      lessonId: rec.lessonId,
    })
    for (const pl of store.parentLinks.filter(l => l.studentId === rec.studentId && l.status === 'verified')) {
      pushNotification({
        recipientId: pl.parentId,
        recipientRole: 'parent',
        type: 'grade_published',
        title: `${rec.studentName}: жаңа баға жарияланды`,
        body: `${rec.lessonTitle} — ${pts.totalPoints}/${pts.maxTotal} (${pts.quizPoints}/${pts.maxQuiz} + ${pts.practicePoints}/${pts.maxPractice}).`,
        recordId: rec.id,
        assignmentId: rec.assignmentId,
        lessonId: rec.lessonId,
      })
    }

    publishedList.push(sanitizeRecordForRole(rec, actor, { includeDetail: true }))
  }

  persist()
  return { ok: true, count: publishedList.length, records: publishedList }
}

export function correctPublishedGrade({
  actor,
  recordId,
  quizPoints,
  criterionScores,
  studentFeedback,
  parentFeedback,
  reason,
  expectedVersion,
  idempotencyKey,
}) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  if (!['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Тек мұғалім немесе әкімші жарияланған бағаны түзете алады.')
  }
  const cleanReason = String(reason || '').trim()
  if (cleanReason.length < 4) {
    throw err(400, 'REASON_REQUIRED', 'Бағаны түзету себебін нақты жазыңыз (кемінде 4 таңба).')
  }
  const rec = store.records[recordId]
  if (!rec) throw err(404, 'RECORD_NOT_FOUND', 'Журнал жазбасы табылмады.')
  if (!teacherCanAccessClass(actor, rec.classId)) {
    throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сынып бағасын түзетуге рұқсатыңыз жоқ.')
  }
  ensurePeriodOpen(rec.term, actor)
  if (rec.status !== 'published' || !rec.published) {
    throw err(400, 'NOT_PUBLISHED', 'Түзету тек жарияланған бағаға қолданылады.')
  }
  if (idempotencyKey && rec.idempotencyKeys.includes(idempotencyKey)) {
    return { ok: true, idempotent: true, record: sanitizeRecordForRole(rec, actor, { includeDetail: true }) }
  }
  if (expectedVersion !== undefined && expectedVersion !== null && Number(expectedVersion) !== rec.version) {
    throw err(409, 'VERSION_CONFLICT', 'Жазба нұсқасы ескірген. Соңғы деректі жүктеп қайта әрекет жасаңыз.', {
      currentVersion: rec.version,
    })
  }

  const asg = store.assignments[rec.assignmentId]
  const pts = validateAndComputePoints(asg, {
    quizPoints: quizPoints ?? rec.published.quizPoints,
    criterionScores: criterionScores || rec.published.criterionScores,
  })
  const conv = convertScale(pts.totalPoints, pts.maxTotal, asg?.rubricSnapshot?.conversionRule)
  const now = new Date().toISOString()

  const before = {
    versionNo: rec.published.versionNo,
    quizPoints: rec.published.quizPoints,
    practicePoints: rec.published.practicePoints,
    totalPoints: rec.published.totalPoints,
  }
  const versionNo = (rec.publishedVersions?.length || 1) + 1
  const nextPub = {
    versionNo,
    quizPoints: pts.quizPoints,
    practicePoints: pts.practicePoints,
    totalPoints: pts.totalPoints,
    maxQuiz: pts.maxQuiz,
    maxPractice: pts.maxPractice,
    maxTotal: pts.maxTotal,
    criterionScores: pts.criterionScores,
    studentFeedback: studentFeedback !== undefined ? String(studentFeedback).slice(0, 800) : rec.published.studentFeedback,
    parentFeedback: parentFeedback !== undefined ? String(parentFeedback).slice(0, 800) : rec.published.parentFeedback,
    publishedAt: now,
    publishedBy: actor.id,
    publishedByName: actor.name,
    rubricRevision: asg?.rubricRevision ?? 1,
    conversion: conv,
    correctionReason: cleanReason,
    correctedByRole: actor.role,
  }

  rec.published = nextPub
  rec.publishedVersions = [...(rec.publishedVersions || []), nextPub]
  rec.draft = {
    ...(rec.draft || {}),
    quizPoints: pts.quizPoints,
    practicePoints: pts.practicePoints,
    totalPoints: pts.totalPoints,
    criterionScores: pts.criterionScores,
    studentFeedback: nextPub.studentFeedback,
    parentFeedback: nextPub.parentFeedback,
    updatedAt: now,
    updatedBy: actor.id,
  }
  rec.version += 1
  rec.updatedAt = now
  rec.auditTrail.push({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    action: actor.role === 'admin' ? 'admin_correction' : 'teacher_correction',
    actorId: actor.id,
    actorRole: actor.role,
    actorName: actor.name,
    reason: cleanReason,
    before,
    after: { versionNo, quizPoints: pts.quizPoints, practicePoints: pts.practicePoints, totalPoints: pts.totalPoints },
    at: now,
  })
  if (idempotencyKey) rec.idempotencyKeys = [...rec.idempotencyKeys.slice(-20), idempotencyKey]

  pushNotification({
    recipientId: rec.studentId,
    recipientRole: 'student',
    type: 'grade_updated',
    title: `Баға жаңартылды: ${rec.lessonTitle}`,
    body: `${before.totalPoints}/${pts.maxTotal} → ${pts.totalPoints}/${pts.maxTotal}. Себебі: ${cleanReason}`,
    recordId: rec.id,
    assignmentId: rec.assignmentId,
    lessonId: rec.lessonId,
  })
  for (const pl of store.parentLinks.filter(l => l.studentId === rec.studentId && l.status === 'verified')) {
    pushNotification({
      recipientId: pl.parentId,
      recipientRole: 'parent',
      type: 'grade_updated',
      title: `${rec.studentName}: баға нақтыланды`,
      body: `${rec.lessonTitle}: ${before.totalPoints}/${pts.maxTotal} → ${pts.totalPoints}/${pts.maxTotal} (${cleanReason}).`,
      recordId: rec.id,
      assignmentId: rec.assignmentId,
      lessonId: rec.lessonId,
    })
  }

  persist()
  return { ok: true, record: sanitizeRecordForRole(rec, actor, { includeDetail: true }) }
}

// Рубрика үлгісін өңдеу: тек ЖАҢА тапсырмаларға әсер етеді, бұрынғыларда rubricSnapshot сақталады!
export function updateRubricTemplate({ actor, lessonId, criteria, conversionRule }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Рубрика үлгісін тек мұғалім немесе әкімші өзгерте алады.')
  }
  const tpl = store.rubricTemplates[lessonId]
  if (!tpl) throw err(404, 'TEMPLATE_NOT_FOUND', 'Рубрика үлгісі табылмады.')
  if (!Array.isArray(criteria) || !criteria.length) {
    throw err(400, 'INVALID_CRITERIA', 'Кемінде бір критерий болуы шарт.')
  }
  const cleaned = criteria.map((c, idx) => ({
    id: String(c.id || `r${idx + 1}`),
    objectiveCode: String(c.objectiveCode || ''),
    criterion: String(c.criterion || `Критерий ${idx + 1}`).slice(0, 80),
    descriptor: String(c.descriptor || '').trim().slice(0, 240),
    maxPoints: Math.max(1, Math.min(5, Number(c.maxPoints) || 1)),
  }))
  if (cleaned.some(c => !c.descriptor)) {
    throw err(400, 'EMPTY_DESCRIPTOR', 'Әр критерийдің қазақша дескрипторы толтырылуы тиіс.')
  }
  tpl.criteria = cleaned
  tpl.practiceMax = cleaned.reduce((a, c) => a + c.maxPoints, 0)
  tpl.totalMax = tpl.quizMax + tpl.practiceMax
  if (conversionRule !== undefined) {
    tpl.conversionRule = conversionRule === 'kz-10pt' ? 'kz-10pt' : null
  }
  tpl.rubricRevision += 1
  tpl.updatedAt = new Date().toISOString()
  tpl.updatedBy = actor.id
  persist()
  return { ok: true, template: tpl }
}

export function setMarkingPeriodStatus({ actor, term, status, reason = '' }) {
  if (!actor || actor.role !== 'admin') {
    throw err(403, 'FORBIDDEN_ADMIN', 'Бағалау кезеңін тек мектеп әкімшісі ашып/жаба алады.')
  }
  if (!['open', 'closed'].includes(status)) throw err(400, 'INVALID_STATUS', 'Күй open немесе closed болуы тиіс.')
  const mp = store.markingPeriods.find(p => p.term === term)
  if (!mp) throw err(404, 'PERIOD_NOT_FOUND', 'Бағалау кезеңі табылмады.')
  mp.status = status
  mp.updatedAt = new Date().toISOString()
  mp.updatedBy = actor.id
  mp.reason = String(reason || '').slice(0, 200)
  persist()
  return { ok: true, period: mp, markingPeriods: store.markingPeriods }
}

export function updateParentLink({ actor, parentId, studentId, status, parentName, studentName, classId }) {
  if (!actor || !['admin', 'teacher'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Ата-ана байланысын тек әкімші немесе мұғалім басқара алады.')
  }
  if (!['verified', 'revoked'].includes(status)) throw err(400, 'INVALID_STATUS', 'Байланыс күйі жарамсыз.')
  const now = new Date().toISOString()
  let link = store.parentLinks.find(l => l.parentId === parentId && l.studentId === studentId)
  if (!link) {
    link = {
      id: `pl-${crypto.randomBytes(4).toString('hex')}`,
      parentId,
      parentName: parentName || parentId,
      studentId,
      studentName: studentName || studentId,
      classId: classId || 'cls-8a',
      status,
      verifiedAt: status === 'verified' ? now : null,
      revokedAt: status === 'revoked' ? now : null,
    }
    store.parentLinks.push(link)
  } else {
    link.status = status
    if (status === 'verified') { link.verifiedAt = now; link.revokedAt = null }
    else link.revokedAt = now
  }
  persist()
  return { ok: true, link, parentLinks: store.parentLinks }
}

export function getJournalNotifications(actor) {
  if (!actor) return []
  if (actor.role === 'admin') return store.notifications.slice(0, 50)
  return store.notifications.filter(n => n.recipientId === actor.id && n.recipientRole === actor.role).slice(0, 50)
}

// 08-кезеңмен ортақ серверлік рұқсат және академиялық дерек көпірлері
export function getParentAccessSnapshot(parentId) {
  const verified = store.parentLinks
    .filter(l => l.parentId === parentId && l.status === 'verified')
    .map(l => ({ studentId: l.studentId, studentName: l.studentName, classId: l.classId, verifiedAt: l.verifiedAt }))
  const hasRevoked = store.parentLinks.some(l => l.parentId === parentId && l.status === 'revoked')
  return { verified, hasRevoked }
}

export function getAcademicSignalsForStudents(studentIds = []) {
  const set = new Set(studentIds)
  return Object.values(store.records)
    .filter(r => set.has(r.studentId))
    .map(r => {
      const asg = store.assignments[r.assignmentId]
      return {
        id: r.id,
        assignmentId: r.assignmentId,
        studentId: r.studentId,
        studentName: r.studentName,
        classId: r.classId,
        className: r.className,
        lessonId: r.lessonId,
        lessonCode: r.lessonCode,
        lessonTitle: r.lessonTitle,
        term: r.term,
        dueAt: asg?.dueAt || null,
        status: r.status,
        submittedAt: r.submittedAt,
        isLate: r.isLate,
        legacyWithoutRubric: !!r.legacyWithoutRubric,
        objectiveCodes: asg?.objectiveCodes || [],
        criteria: asg?.rubricSnapshot?.criteria || [],
        published: r.status === 'published' && r.published ? {
          totalPoints: r.published.totalPoints,
          maxTotal: r.published.maxTotal,
          quizPoints: r.published.quizPoints,
          practicePoints: r.published.practicePoints,
          criterionScores: r.published.criterionScores,
          publishedAt: r.published.publishedAt,
        } : null,
      }
    })
}

// Рөл бойынша CSV экспорты (UTF-8 BOM, көңіл күй/чат/жеке жазба ЕШҚАШАН кірмейді!)
export function exportJournalCsv(actor, query = {}) {
  const ov = getJournalOverview(actor, query)
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const header = [
    'Сынып', 'Тоқсан', 'Пән', 'Сабақ', 'Оқушы', 'Қатысу', 'Күйі',
    'Квиз балы', 'Практика балы', 'Жарияланған қорытынды', 'Жарияланған уақыты', 'Пікір',
  ]
  const rows = ov.records.map(r => [
    r.className,
    r.term,
    r.subject,
    `${r.lessonCode} · ${r.lessonTitle}`,
    r.studentName,
    r.attendanceLabel,
    r.statusLabel,
    r.published?.quizPoints !== null && r.published?.quizPoints !== undefined ? `${r.published.quizPoints}/${r.published.maxQuiz}` : '—',
    r.published?.practicePoints !== null && r.published?.practicePoints !== undefined ? `${r.published.practicePoints}/${r.published.maxPractice}` : '—',
    r.displayScore,
    r.published?.publishedAt ? new Date(r.published.publishedAt).toLocaleString('kk-KZ') : '—',
    r.published?.feedback || '',
  ])
  return '\uFEFF' + [header, ...rows].map(row => row.map(esc).join(',')).join('\r\n')
}

// Басып шығаруға дайын оқу үлгерімі есебі (академиялық нәтиже, практика белсенділігі және бөлек қолдау бөлімі)
export function buildProgressReport(actor, studentId) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  const targetId = studentId || (actor.role === 'student' ? actor.id : getVerifiedParentChildren(actor.id)[0]?.studentId)
  if (!targetId) throw err(400, 'STUDENT_REQUIRED', 'Оқушы таңдалмады.')

  if (actor.role === 'student' && targetId !== actor.id) throw err(403, 'FORBIDDEN', 'Басқа оқушының есебі жабық.')
  if (actor.role === 'parent' && !parentCanAccessStudent(actor, targetId)) throw err(403, 'FORBIDDEN', 'Расталған ата-ана байланысы жоқ.')
  const stuRecs = Object.values(store.records).filter(r => r.studentId === targetId)
  if (actor.role === 'teacher' && stuRecs.length && !stuRecs.some(r => teacherCanAccessClass(actor, r.classId))) {
    throw err(403, 'FORBIDDEN', 'Бұл оқушы сіздің сыныбыңызда емес.')
  }

  const sanitized = stuRecs.map(r => sanitizeRecordForRole(r, actor, { includeDetail: false }))
  const published = sanitized.filter(r => r.status === 'published' && r.published)
  const mastery = computeObjectiveMastery(stuRecs, true)

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    studentId: targetId,
    studentName: stuRecs[0]?.studentName || targetId,
    className: stuRecs[0]?.className || '',
    academicResults: published.map(r => ({
      lessonCode: r.lessonCode,
      lessonTitle: r.lessonTitle,
      term: r.term,
      score: r.displayScore,
      breakdown: r.legacyWithoutRubric
        ? 'Мұрағат бағасы (рубрикасыз)'
        : `Квиз ${r.published.quizPoints}/${r.published.maxQuiz} · Практика ${r.published.practicePoints}/${r.published.maxPractice}`,
      publishedAt: r.published.publishedAt,
      publishedByName: r.published.publishedByName,
      feedback: r.published.feedback,
      receiptId: r.acknowledgement?.receiptId || null,
    })),
    practiceEngagement: {
      totalAssigned: sanitized.length,
      submittedOrPublished: sanitized.filter(r => !!r.submittedAt).length,
      excused: sanitized.filter(r => r.status === 'excused').length,
      pendingRevision: sanitized.filter(r => r.status === 'returned').length,
      totalAttempts: sanitized.reduce((a, r) => a + (r.attemptCount || 0), 0),
    },
    objectiveMastery: mastery,
    optionalSupportPolicy: {
      note: 'Эмоциялық қолдау, көңіл күй күнделігі және сергіту үзілістері оқушының жеке кеңістігі болып саналады және академиялық бағаға ЕШҚАШАН қосылмайды.',
    },
  }
}

export function _resetJournalStoreForTests() {
  store = createInitialStore()
  persist()
  return store
}
