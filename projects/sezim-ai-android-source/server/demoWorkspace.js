// 13-кезең: 4 рөлді (Оқушы, Мұғалім, Ата-ана, Әкімші) оқшауланған ДЕМО кеңістік (Isolated Demo Namespace).
// МАҢЫЗДЫ ОҚШАУЛАУ ЕРЕЖЕЛЕРІ:
// - Барлық демо әрекеттер ТЕК server/data/demo-workspace.json файлында сақталады.
// - Нақты аккаунттарға, нақты мектеп журналына (grade-journal.json), нақты мектеп хабарландыруларына,
//   WhatsApp жіберіліміне және ақылы AI/Медиа бюджетіне (owner-media.json) ЕШҚАШАН әсер етпейді!
// - Демоны қалпына келтіру (reset) ТЕК осы демо кеңістікті тазартады.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const DEMO_STORE_FILE = path.join(DATA_DIR, 'demo-workspace.json')

const err = (status, code, message) => Object.assign(new Error(message), { status, code })

export const DEMO_NAMESPACE = 'demo-sandbox-v1'
export const DEMO_SAMPLE_BADGE = 'ДЕМО · ҮЛГІ ДЕРЕКТЕР'

function buildInitialDemoStore() {
  const now = new Date().toISOString()
  return {
    namespace: DEMO_NAMESPACE,
    isDemo: true,
    sampleLabel: DEMO_SAMPLE_BADGE,
    paidProviderCalls: 0,
    externalMessagesSent: 0,
    resetCount: 0,
    updatedAt: now,

    // Екі сынып: бастауыш (2А) және жоғары/негізгі (8А, 10А)
    classes: [
      { id: 'demo-cls-2a', code: '2А-ДЕМО', name: '2 «А» сыныбы (Бастауыш · Үлгі)', grade: 2, lessonId: 'g2-internet', lessonCode: 'D1', inviteCode: 'DMO2A1' },
      { id: 'demo-cls-8a', code: '8А-ДЕМО', name: '8 «А» сыныбы (Негізгі · Үлгі)', grade: 8, lessonId: 'g8-for', lessonCode: 'D4', inviteCode: 'DMO8A4' },
      { id: 'demo-cls-10a', code: '10А-ДЕМО', name: '10 «А» сыныбы (Жоғары · Үлгі)', grade: 10, lessonId: 'g10-sort-algos', lessonCode: 'D5', inviteCode: 'DMO105' },
    ],

    // Үлгі оқушылар
    students: [
      { id: 'stu-asel', name: 'Әсел Нұрлан (Үлгі)', classId: 'demo-cls-8a', grade: 8, alias: 'Көк Сұңқар', badges: ['Цикл шебері', 'Қауіпсіз зерттеуші', '2 минут сергіту'] },
      { id: 'stu-aisulu', name: 'Айсұлу Нұрлан (Үлгі)', classId: 'demo-cls-2a', grade: 2, alias: 'Алтын Жұлдыз', badges: ['Интернет қорғаушысы', 'Алғашқы қадам'] },
      { id: 'stu-sanzhar', name: 'Санжар Болат (Үлгі)', classId: 'demo-cls-8a', grade: 8, alias: 'Барыс Кодер', badges: ['Белсенді қатысушы'] },
      { id: 'stu-diana', name: 'Диана Қайрат (Үлгі)', classId: 'demo-cls-8a', grade: 8, alias: 'Жарық Ой', badges: ['Алгоритм іздеуші'] },
    ],

    // Расталған және күші жойылған ата-ана байланыстары (Гүлмира → Әсел + Айсұлу расталған; Санжар байланысы жойылған!)
    parentLinks: [
      { parentId: 'demo-parent', parentName: 'Гүлмира Нұрлан (Үлгі)', studentId: 'stu-asel', status: 'verified', verifiedAt: '2026-12-10T09:00:00.000Z' },
      { parentId: 'demo-parent', parentName: 'Гүлмира Нұрлан (Үлгі)', studentId: 'stu-aisulu', status: 'verified', verifiedAt: '2026-12-10T09:05:00.000Z' },
      { parentId: 'demo-parent', parentName: 'Гүлмира Нұрлан (Үлгі)', studentId: 'stu-sanzhar', status: 'revoked', revokedAt: '2026-12-14T11:30:00.000Z', reason: 'Заңды өкілдік мерзімі аяқталды (үлгі)' },
    ],

    // Тапсырмалар мен баға журналы (күтуде, кешіккен, қайтарылған және жарияланған түрлі күйлер!)
    records: [
      {
        id: 'drec-asel-d4',
        studentId: 'stu-asel',
        studentName: 'Әсел Нұрлан (Үлгі)',
        classId: 'demo-cls-8a',
        lessonId: 'g8-for',
        lessonCode: 'D4',
        topic: 'for циклі (8.3.3.4)',
        status: 'pending_review', // Оқушы тапсырды → Мұғалім тексеріп жариялайды!
        quizPoints: 3,
        practicePoints: 0,
        totalPoints: 3,
        maxPoints: 7,
        descriptors: [
          { id: 'd1', label: 'range(start, stop, step) шекарасын дұрыс жазу', done: true },
          { id: 'd2', label: 'for циклімен қосынды есептеу', done: true },
          { id: 'd3', label: 'Шеткі жағдайды тексеру', done: false },
        ],
        codeSample: 's = 0\nfor i in range(1, 6):\n    s += i\nprint(s)',
        companionResetUsed: false,
        studentFeedback: '',
        parentFeedback: '',
        publishedAt: null,
        updatedAt: now,
      },
      {
        id: 'drec-asel-d5',
        studentId: 'stu-asel',
        studentName: 'Әсел Нұрлан (Үлгі)',
        classId: 'demo-cls-10a',
        lessonId: 'g10-sort-algos',
        lessonCode: 'D5',
        topic: 'Сұрыптау алгоритмдері (10.5.1.1)',
        status: 'published',
        quizPoints: 4,
        practicePoints: 2,
        totalPoints: 6,
        maxPoints: 7,
        studentFeedback: 'Көпіршікті және кірістіріп сұрыптауды дәл салыстырдың!',
        parentFeedback: 'Әсел 10-сыныптың алгоритм тақырыбында өте жақсы нәтиже көрсетті.',
        publishedAt: '2026-12-15T10:20:00.000Z',
        updatedAt: '2026-12-15T10:20:00.000Z',
      },
      {
        id: 'drec-aisulu-d1',
        studentId: 'stu-aisulu',
        studentName: 'Айсұлу Нұрлан (Үлгі)',
        classId: 'demo-cls-2a',
        lessonId: 'g2-internet',
        lessonCode: 'D1',
        topic: 'Интернеттегі қауіпсіздік (2.3.2.1)',
        status: 'published',
        quizPoints: 4,
        practicePoints: 3,
        totalPoints: 7,
        maxPoints: 7,
        studentFeedback: 'Жарайсың, Айсұлу! Жеке ақпарат пен қауіпті сілтемені мүлтіксіз ажыраттың.',
        parentFeedback: 'Айсұлу 2-сыныптың интернет қауіпсіздігі сабағын 7/7 баллмен меңгерді.',
        publishedAt: '2026-12-15T08:40:00.000Z',
        updatedAt: '2026-12-15T08:40:00.000Z',
      },
      {
        id: 'drec-sanzhar-d4',
        studentId: 'stu-sanzhar',
        studentName: 'Санжар Болат (Үлгі)',
        classId: 'demo-cls-8a',
        lessonId: 'g8-for',
        lessonCode: 'D4',
        topic: 'for циклі (8.3.3.4)',
        status: 'late', // 1 кешіккен тапсырма
        quizPoints: 2,
        practicePoints: 2,
        totalPoints: 4,
        maxPoints: 7,
        studentFeedback: 'Мерзімінен кейін тапсырылды, бірақ практикалық қадамы дұрыс.',
        parentFeedback: '',
        publishedAt: null,
        updatedAt: now,
      },
      {
        id: 'drec-diana-d4',
        studentId: 'stu-diana',
        studentName: 'Диана Қайрат (Үлгі)',
        classId: 'demo-cls-8a',
        lessonId: 'g8-for',
        lessonCode: 'D4',
        topic: 'for циклі (8.3.3.4)',
        status: 'returned', // 1 қайта өңдеуге қайтарылған тапсырма
        quizPoints: 3,
        practicePoints: 1,
        totalPoints: 4,
        maxPoints: 7,
        studentFeedback: 'range(1, 5) соңғы саны кірмейтінін ескеріп, кодты қайта жіберіңіз.',
        parentFeedback: '',
        publishedAt: null,
        updatedAt: now,
      },
    ],

    // 1 оқушының рұқсатымен бөлісілген оқу сұрағы (жеке эмоциялық күнделік ЕШҚАШАН бөлісілмейді!)
    sharedQuestions: [
      {
        id: 'dq-1',
        studentId: 'stu-asel',
        studentName: 'Әсел Нұрлан (Үлгі)',
        lessonCode: 'D4',
        question: 'range(1, 5) неге 5 санын шығармайды? Қадамды -1 қылып кері санауға бола ма?',
        sharedWith: ['teacher', 'parent'],
        at: '2026-12-16T09:15:00.000Z',
      },
    ],

    // Ата-ананың демо-мадақтаулары (нақты WhatsApp/SMS-ке ешқашан жіберілмейді!)
    praiseInbox: [
      {
        id: 'dpr-1',
        fromName: 'Гүлмира Нұрлан (Ата-ана · Үлгі)',
        studentId: 'stu-aisulu',
        message: 'Жарайсың, Айсұлу! Интернеттегі қауіпсіздік ережесін өте жақсы меңгеріпсің!',
        at: '2026-12-15T14:00:00.000Z',
      },
    ],

    // Демо қоңырауша хабарламалары (тек осы демо кеңістікке тиесілі)
    notifications: [
      {
        id: 'dn-1',
        role: 'student',
        studentId: 'stu-asel',
        category: 'assignment',
        title: 'D4 · for циклі тапсырмасы мұғалім тексерісінде (Үлгі)',
        preview: 'Мұғалім бағаны жариялағанда, осында бірден хабарлама келеді.',
        read: false,
        at: now,
      },
      {
        id: 'dn-2',
        role: 'teacher',
        category: 'submission',
        title: '8 «А» сыныбынан 1 жаңа жұмыс тексеруді күтуде (Үлгі)',
        preview: 'Әсел Нұрлан · D4 for циклі · дескриптор бойынша бағалау.',
        read: false,
        at: now,
      },
    ],

    // Үлгі сертификаттар (әрқашан ҮЛГІ · ДЕМО таңбасымен!)
    certificates: [
      {
        id: 'dcert-aisulu-d1',
        studentId: 'stu-aisulu',
        studentName: 'Айсұлу Нұрлан (Үлгі)',
        lessonId: 'g2-internet',
        lessonCode: 'D1',
        title: 'Меңгеру сертификаты · D1 (ҮЛГІ · ДЕМО)',
        scoreLabel: '7/7 балл',
        watermark: 'ҮЛГІ · ДЕМО СЕРТИФИКАТ',
        issuedAt: '2026-12-15T08:45:00.000Z',
      },
    ],

    // Мектеп әкімшісінің демо хабарландыру жобалары (нақты school-hub.json-ға түспейді!)
    adminDrafts: [
      {
        id: 'dadm-1',
        title: 'Қысқы информатика апталығы (Демо жоба)',
        body: 'Барлық сыныптар D1–D6 ашық сабақтарын Ayala AI платформасында өткізеді.',
        status: 'draft',
        isDemoOnly: true,
        at: now,
      },
    ],

    // Әкімші үшін симуляцияланған Owner-Media күйі (0 ақылы провайдер сұрауы, нақты кілт жоқ!)
    simulatedMediaStatus: {
      simulated: true,
      note: 'Симуляцияланған демо-көрініс · Нақты провайдер кілттері мен Google Billing бюджетінен толық оқшауланған.',
      canonicalOrigin: 'https://cyberquest.kz',
      models: ['gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-3.8-flash-tts'],
      cachedLessonsReady: 6,
      paidProviderCalls: 0,
    },

    // Демо аудит журналы
    auditLog: [
      { id: 'daud-1', actor: 'Жүйе (Демо)', action: 'demo_seeded', detail: '4 рөлді оқшауланған үлгі деректер қоры дайындалды', at: now },
    ],
  }
}

function loadDemoStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(DEMO_STORE_FILE, 'utf8'))
    if (raw && raw.namespace === DEMO_NAMESPACE && Array.isArray(raw.records)) return raw
  } catch { /* жаңа демо қойма */ }
  const init = buildInitialDemoStore()
  try { fs.writeFileSync(DEMO_STORE_FILE, JSON.stringify(init, null, 2)) } catch { /* */ }
  return init
}

let demoStore = loadDemoStore()

function persistDemo() {
  demoStore.updatedAt = new Date().toISOString()
  try { fs.writeFileSync(DEMO_STORE_FILE, JSON.stringify(demoStore, null, 2)) } catch { /* */ }
}

function pushDemoAudit(actor, action, detail) {
  demoStore.auditLog.unshift({
    id: `daud-${crypto.randomBytes(3).toString('hex')}`,
    actor,
    action,
    detail,
    at: new Date().toISOString(),
  })
  demoStore.auditLog = demoStore.auditLog.slice(0, 60)
}

// =========================================================================
// 1) РӨЛГЕ САЙ ДЕМО КҮЙДІ ОҚУ (GET /api/demo/state)
// =========================================================================
export function getDemoWorkspaceState({ role = 'student', childId = 'stu-asel', includeOwnerPreview = false } = {}) {
  const verifiedChildren = demoStore.parentLinks
    .filter(l => l.status === 'verified')
    .map(l => demoStore.students.find(s => s.id === l.studentId))
    .filter(Boolean)

  const baseMeta = {
    ok: true,
    namespace: DEMO_NAMESPACE,
    isDemo: true,
    sampleLabel: DEMO_SAMPLE_BADGE,
    paidProviderCalls: 0,
    externalMessagesSent: 0,
    resetCount: demoStore.resetCount,
    updatedAt: demoStore.updatedAt,
  }

  if (role === 'parent') {
    const link = demoStore.parentLinks.find(l => l.studentId === childId)
    if (link && link.status === 'revoked') {
      throw err(403, 'PARENT_LINK_REVOKED', 'Бұл оқушымен ата-ана байланысы тоқтатылған (revoked). Деректер жабық.')
    }
    const activeChild = verifiedChildren.find(c => c.id === childId) || verifiedChildren[0]
    const childRecords = demoStore.records.filter(r => r.studentId === activeChild.id && r.status === 'published')
    const sharedOnly = demoStore.sharedQuestions.filter(q => q.studentId === activeChild.id && q.sharedWith.includes('parent'))
    const childCerts = demoStore.certificates.filter(c => c.studentId === activeChild.id)
    const childPraise = demoStore.praiseInbox.filter(p => p.studentId === activeChild.id)
    return {
      ...baseMeta,
      role: 'parent',
      verifiedChildren,
      revokedLinks: demoStore.parentLinks.filter(l => l.status === 'revoked'),
      activeChild,
      publishedGrades: childRecords,
      sharedActivityOnly: sharedOnly,
      certificates: childCerts,
      praiseInbox: childPraise,
    }
  }

  if (role === 'teacher') {
    return {
      ...baseMeta,
      role: 'teacher',
      classes: demoStore.classes,
      students: demoStore.students,
      records: demoStore.records,
      sharedQuestions: demoStore.sharedQuestions.filter(q => q.sharedWith.includes('teacher')),
      notifications: demoStore.notifications.filter(n => n.role === 'teacher'),
    }
  }

  if (role === 'admin') {
    const publishedCount = demoStore.records.filter(r => r.status === 'published').length
    const lateCount = demoStore.records.filter(r => r.status === 'late').length
    const returnedCount = demoStore.records.filter(r => r.status === 'returned').length
    return {
      ...baseMeta,
      role: 'admin',
      classes: demoStore.classes,
      studentsCount: demoStore.students.length,
      summary: {
        publishedCount,
        pendingCount: demoStore.records.filter(r => r.status === 'pending_review').length,
        lateCount,
        returnedCount,
        privacyGuarantee: 'Жеке эмоциялық күнделік пен оқушы хаттары әкімші жиынтығына ешқашан қосылмайды.',
      },
      parentLinks: demoStore.parentLinks,
      adminDrafts: demoStore.adminDrafts,
      auditLog: demoStore.auditLog.slice(0, 20),
      simulatedMediaStatus: includeOwnerPreview ? demoStore.simulatedMediaStatus : null,
    }
  }

  // student (default: Әсел Нұрлан)
  const stu = demoStore.students.find(s => s.id === childId) || demoStore.students[0]
  return {
    ...baseMeta,
    role: 'student',
    student: stu,
    classes: demoStore.classes,
    records: demoStore.records.filter(r => r.studentId === stu.id),
    sharedQuestions: demoStore.sharedQuestions.filter(q => q.studentId === stu.id),
    praiseInbox: demoStore.praiseInbox.filter(p => p.studentId === stu.id),
    notifications: demoStore.notifications.filter(n => n.role === 'student' && (!n.studentId || n.studentId === stu.id)),
    certificates: demoStore.certificates.filter(c => c.studentId === stu.id),
  }
}

// =========================================================================
// 2) ОҚУШЫ ДЕМО ТАПСЫРМАСЫН ТАПСЫРУ (5-минуттық сценарий · 1-қадам)
// =========================================================================
export function demoStudentSubmit({ studentId = 'stu-asel', recordId = 'drec-asel-d4', codeSample = '', companionResetUsed = true } = {}) {
  const rec = demoStore.records.find(r => r.id === recordId && r.studentId === studentId)
  if (!rec) throw err(404, 'DEMO_RECORD_NOT_FOUND', 'Демо тапсырма табылмады.')
  if (codeSample) rec.codeSample = String(codeSample).slice(0, 1200)
  rec.companionResetUsed = !!companionResetUsed
  rec.status = 'pending_review'
  rec.updatedAt = new Date().toISOString()

  demoStore.notifications.unshift({
    id: `dn-${crypto.randomBytes(3).toString('hex')}`,
    role: 'teacher',
    category: 'submission',
    title: `${rec.studentName} · ${rec.lessonCode} жұмысын тапсырды (Үлгі)`,
    preview: companionResetUsed ? '2 минут сергітуден кейін Python кодын серверге жіберді.' : 'Python кодын тексеруге жіберді.',
    read: false,
    at: rec.updatedAt,
  })
  pushDemoAudit(rec.studentName, 'demo_student_submit', `${rec.lessonCode} тапсырмасы тексеруге жіберілді`)
  persistDemo()
  return { ok: true, isDemo: true, record: rec }
}

// =========================================================================
// 3) МҰҒАЛІМ ДЕМО БАҒАЛАУЫ / ҚАЙТАРУЫ / ЖАРИЯЛАУЫ (5-минуттық сценарий · 2-қадам)
// =========================================================================
export function demoTeacherGrade({
  recordId = 'drec-asel-d4',
  action = 'publish', // publish | return
  quizPoints = 3,
  practicePoints = 3,
  studentFeedback = 'Тамаша! range() шекарасын және for циклінің қосындысын дәл шығардың.',
  parentFeedback = 'Әсел 8-сыныптың Python for циклі сабағын жоғары деңгейде меңгерді.',
} = {}) {
  const rec = demoStore.records.find(r => r.id === recordId)
  if (!rec) throw err(404, 'DEMO_RECORD_NOT_FOUND', 'Демо тапсырма табылмады.')

  const qp = Math.max(0, Math.min(4, Number(quizPoints) || 0))
  const pp = Math.max(0, Math.min(3, Number(practicePoints) || 0))
  const now = new Date().toISOString()
  rec.quizPoints = qp
  rec.practicePoints = pp
  rec.totalPoints = qp + pp
  rec.studentFeedback = String(studentFeedback || '').slice(0, 300)
  rec.parentFeedback = String(parentFeedback || '').slice(0, 300)
  rec.updatedAt = now

  let issuedCert = null
  if (action === 'return') {
    rec.status = 'returned'
    rec.publishedAt = null
    demoStore.notifications.unshift({
      id: `dn-${crypto.randomBytes(3).toString('hex')}`,
      role: 'student',
      studentId: rec.studentId,
      category: 'grade',
      title: `${rec.lessonCode} жұмысы қайта өңдеуге жіберілді (Үлгі)`,
      preview: rec.studentFeedback || 'Мұғалім түсініктемесін қарап, қайта тапсырыңыз.',
      read: false,
      at: now,
    })
    pushDemoAudit('Гүлназ Серікқызы (Мұғалім · Үлгі)', 'demo_return_task', `${rec.studentName} · ${rec.lessonCode} қайтарылды`)
  } else {
    rec.status = 'published'
    rec.publishedAt = now
    demoStore.notifications.unshift({
      id: `dn-${crypto.randomBytes(3).toString('hex')}`,
      role: 'student',
      studentId: rec.studentId,
      category: 'grade',
      title: `${rec.lessonCode} бағасы жарияланды: ${rec.totalPoints}/${rec.maxPoints} балл (Үлгі)`,
      preview: rec.studentFeedback,
      read: false,
      at: now,
    })
    if (rec.totalPoints >= 6) {
      const existing = demoStore.certificates.find(c => c.studentId === rec.studentId && c.lessonId === rec.lessonId)
      if (!existing) {
        issuedCert = {
          id: `dcert-${rec.studentId}-${rec.lessonCode.toLowerCase()}`,
          studentId: rec.studentId,
          studentName: rec.studentName,
          lessonId: rec.lessonId,
          lessonCode: rec.lessonCode,
          title: `Меңгеру сертификаты · ${rec.lessonCode} (ҮЛГІ · ДЕМО)`,
          scoreLabel: `${rec.totalPoints}/${rec.maxPoints} балл`,
          watermark: 'ҮЛГІ · ДЕМО СЕРТИФИКАТ',
          issuedAt: now,
        }
        demoStore.certificates.unshift(issuedCert)
      } else {
        issuedCert = existing
      }
    }
    pushDemoAudit('Гүлназ Серікқызы (Мұғалім · Үлгі)', 'demo_publish_grade', `${rec.studentName} · ${rec.lessonCode} = ${rec.totalPoints}/${rec.maxPoints}`)
  }

  persistDemo()
  return { ok: true, isDemo: true, record: rec, certificate: issuedCert }
}

// =========================================================================
// 4) АТА-АНА ДЕМО МАДАҚТАУЫ (5-минуттық сценарий · 3-қадам · 0 сыртқы хабарлама!)
// =========================================================================
export function demoParentPraise({ studentId = 'stu-asel', message = 'Жарайсың, қызым! Python тапсырмасын тамаша орындапсың!' } = {}) {
  const link = demoStore.parentLinks.find(l => l.studentId === studentId && l.status === 'verified')
  if (!link) {
    throw err(403, 'PARENT_LINK_REVOKED', 'Тек расталған (verified) балаға ғана демо мадақтау жіберуге болады.')
  }
  const cleanMsg = String(message || '').trim().slice(0, 260)
  if (!cleanMsg) throw err(400, 'EMPTY_PRAISE', 'Мадақтау мәтінін жазыңыз.')
  const now = new Date().toISOString()
  const item = {
    id: `dpr-${crypto.randomBytes(3).toString('hex')}`,
    fromName: `${link.parentName}`,
    studentId,
    message: cleanMsg,
    externalMessagesSent: 0,
    at: now,
  }
  demoStore.praiseInbox.unshift(item)
  demoStore.notifications.unshift({
    id: `dn-${crypto.randomBytes(3).toString('hex')}`,
    role: 'student',
    studentId,
    category: 'praise',
    title: 'Ата-анаңнан жаңа мадақтау келді! (Үлгі)',
    preview: cleanMsg,
    read: false,
    at: now,
  })
  pushDemoAudit(link.parentName, 'demo_parent_praise', `${studentId} баласына демо мадақтау жіберілді (сыртқы WhatsApp: 0)`)
  persistDemo()
  return { ok: true, isDemo: true, externalMessagesSent: 0, praise: item }
}

// =========================================================================
// 5) ӘКІМШІ ДЕМО ХАБАРЛАНДЫРУ ЖОБАСЫ (нақты мектеп хабарландыруына әсер ЕТПЕЙДІ!)
// =========================================================================
export function demoAdminDraft({ title = '', body = '' } = {}) {
  const cleanTitle = String(title || '').trim().slice(0, 120)
  if (!cleanTitle) throw err(400, 'EMPTY_TITLE', 'Хабарландыру тақырыбын жазыңыз.')
  const now = new Date().toISOString()
  const draft = {
    id: `dadm-${crypto.randomBytes(3).toString('hex')}`,
    title: `${cleanTitle} (Демо жоба)`,
    body: String(body || '').trim().slice(0, 400),
    status: 'draft',
    isDemoOnly: true,
    at: now,
  }
  demoStore.adminDrafts.unshift(draft)
  pushDemoAudit('Мектеп әкімшісі (Үлгі)', 'demo_admin_draft', draft.title)
  persistDemo()
  return { ok: true, isDemo: true, draft }
}

// =========================================================================
// 6) ОҚШАУЛАНҒАН ДЕМО ҚАЛПЫНА КЕЛТІРУ (Reset — ТЕК demo-workspace.json!)
// =========================================================================
export function resetDemoWorkspace() {
  const prevResets = demoStore.resetCount || 0
  demoStore = buildInitialDemoStore()
  demoStore.resetCount = prevResets + 1
  pushDemoAudit('Жүйе (Демо)', 'demo_reset', `Демо деректер қалпына келтірілді (#${demoStore.resetCount}) — нақты деректер өзгермеді`)
  persistDemo()
  return { ok: true, namespace: DEMO_NAMESPACE, resetCount: demoStore.resetCount, isDemo: true }
}
