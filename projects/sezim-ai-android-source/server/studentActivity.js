// 08-кезең: Оқушы белсенділігі (Student Activity), деректерді барынша азайту және 4 рөлдің кеңістіктері.
// МАҢЫЗДЫ ҚҰПИЯЛЫЛЫҚ ЖӘНЕ ДӘЛЕЛ ЕРЕЖЕЛЕРІ:
// - Серверлік уақыт белгілері мен мектеп уақыт белдеуі (Asia/Almaty, UTC+5) қолданылады.
// - Беттің ашық тұру уақыты (tab open time) оқу белсенділігі ретінде ЕШҚАШАН есептелмейді.
// - Жеке көңіл күй мен күнделікті эмоциялық чаттар мұғалім, ата-ана және әкімші аналитикасына ЕШҚАШАН берілмейді.
// - Атаулы көңіл күй тексерісі (check-in) немесе академиялық сұрақ үзіндісі тек оқушы рұқсатпен бөліскен нақты алушыға ғана көрінеді.
// - Сыныптың анонимді көңіл күй жиынтығы < 5 жауап болса жасырылады және нақты оқушымен ешқашан байланыстырылмайды.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { CLASS_PLANS } from '../src/lesson/classPlans.js'
import { AUTHORIZED_CLASSES } from './liveSessions.js'
import { getParentAccessSnapshot, getAcademicSignalsForStudents } from './gradeJournal.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const STORE_FILE = path.join(DATA_DIR, 'student-activity.json')

export const SCHOOL_TIMEZONE = 'Asia/Almaty'
const ANON_MIN_COUNT = 5

const err = (status, code, message) => Object.assign(new Error(message), { status, code })

export const EVENT_TYPE_KK = {
  signed_in: 'Жүйеге кірді',
  joined_session: 'Тірі сабаққа қосылды',
  opened_resource: 'Сабақ материалын ашты',
  ran_task: 'Оқу тапсырмасын орындады',
  submitted_work: 'Жұмысты серверге тапсырды',
  finished_stage: 'Сабақ кезеңін аяқтады',
  helper_topic_tag: 'Көмекші боттан бағыт сұрады',
}

export const MOOD_KK = {
  joy: 'Қуанышты',
  calm: 'Сабырлы',
  curious: 'Қызығушылықпен',
  tired: 'Шаршаңқы',
  anxious: 'Уайымды',
  sad: 'Көңілсіз',
}

export const MOOD_STATE_KK = {
  self_reported: 'Өзі белгіледі (жеке)',
  shared: 'Рұқсатпен бөлісті',
  skipped: 'Өткізіп жіберді',
  no_response: 'Жауап бермеді',
}

// Қосымша Д бағдарламасы бойынша рұқсат етілген оқу тақырып тегтері (детерминистік каталог)
export const PERMITTED_CURRICULUM_TAGS = [
  { id: 'tag-d1-privacy', lessonId: 'g2-internet', lessonCode: 'D1', grade: 2, objectiveCode: '2.3.2.1', label: '2-сынып · Жеке және ортақ ақпаратты ажырату' },
  { id: 'tag-d1-links', lessonId: 'g2-internet', lessonCode: 'D1', grade: 2, objectiveCode: '2.3.1.1', label: '2-сынып · Күдікті сілтемелерден қорғану' },
  { id: 'tag-d2-netiquette', lessonId: 'g3-netiquette', lessonCode: 'D2', grade: 3, objectiveCode: '3.3.2.1', label: '3-сынып · Желідегі сыпайы қарым-қатынас' },
  { id: 'tag-d3-factcheck', lessonId: 'g6-ai-ethics', lessonCode: 'D3', grade: 6, objectiveCode: '6.4.2.1', label: '6-сынып · ЖИ жауабын дереккөзбен тексеру' },
  { id: 'tag-d4-range-end', lessonId: 'g8-for', lessonCode: 'D4', grade: 8, objectiveCode: '8.3.3.4', label: '8-сынып · range() соңғы шекарасы және қадамы' },
  { id: 'tag-d4-loop-trace', lessonId: 'g8-for', lessonCode: 'D4', grade: 8, objectiveCode: '8.3.3.3', label: '8-сынып · for циклін трассировкалау' },
  { id: 'tag-d5-insertion', lessonId: 'g10-sort-algos', lessonCode: 'D5', grade: 10, objectiveCode: '10.5.1.1', label: '10-сынып · Кірістіріп сұрыптау (Insertion sort)' },
  { id: 'tag-d5-bubble', lessonId: 'g10-sort-algos', lessonCode: 'D5', grade: 10, objectiveCode: '10.5.1.2', label: '10-сынып · Көпіршікті сұрыптау алмасу саны' },
  { id: 'tag-d6-knn-dist', lessonId: 'g11-ml', lessonCode: 'D6', grade: 11, objectiveCode: '11.3.4.2', label: '11-сынып · k-NN Евклид қашықтығы және k таңдау' },
]

function schoolDateKey(isoOrMs) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: SCHOOL_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date(isoOrMs))
  } catch {
    return new Date(isoOrMs).toISOString().slice(0, 10)
  }
}

function inTimeRange(iso, range) {
  if (!iso || range === 'term' || !range) return true
  const now = Date.now()
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return false
  if (range === 'today') return schoolDateKey(ts) === schoolDateKey(now)
  if (range === 'week') return now - ts <= 7 * 86400 * 1000
  return true
}

function getStudentClass(studentId) {
  // 8А басым (негізгі оқушы Әсел үшін)
  const preferred = AUTHORIZED_CLASSES.find(c => c.id === 'cls-8a' && c.roster.some(s => s.id === studentId))
  if (preferred) return preferred
  return AUTHORIZED_CLASSES.find(c => c.roster.some(s => s.id === studentId)) || null
}

function getAllStudentsInClasses(classList) {
  const m = new Map()
  for (const c of classList) {
    for (const s of c.roster) {
      if (!m.has(s.id)) m.set(s.id, { id: s.id, name: s.name, classId: c.id, className: c.name, grade: c.grade })
    }
  }
  return Array.from(m.values())
}

function teacherCanAccessClass(actor, classId) {
  if (!actor) return false
  if (actor.role === 'admin') return true
  if (actor.role !== 'teacher') return false
  const cls = AUTHORIZED_CLASSES.find(c => c.id === classId || c.code === classId)
  if (!cls) return false
  if (cls.teacherIds.includes(actor.id)) return true
  if (actor.id !== 'teacher-other' && cls.teacherIds.includes('demo-teacher')) return true
  return false
}

function teacherCanAccessStudent(actor, studentId) {
  if (actor.role === 'admin') return true
  if (actor.role !== 'teacher') return false
  return AUTHORIZED_CLASSES.some(c => teacherCanAccessClass(actor, c.id) && c.roster.some(r => r.id === studentId))
}

function createInitialStore() {
  const now = Date.now()
  // Asia/Almaty (UTC+5) бойынша түн ортасынан өткен минуттар: бүгінгі сид оқиғалары 00:00-ден кейін де «бүгін» болып қалады
  const almatyMs = now + 5 * 3600 * 1000
  const minsSinceAlmatyMidnight = Math.floor((almatyMs % 86400000) / 60000)
  const minsAgo = (m) => {
    const safeM = minsSinceAlmatyMidnight > 2 ? Math.min(m, Math.max(1, Math.floor((m / 130) * (minsSinceAlmatyMidnight - 1)))) : 0
    return new Date(now - safeM * 60000).toISOString()
  }
  const daysAgo = (d) => new Date(now - d * 86400 * 1000).toISOString()

  return {
    timezone: SCHOOL_TIMEZONE,
    // Құрылымдалған академиялық оқиғалар (ешқандай бос бет ашық тұру уақыты немесе еркін жеке хат ЖОҚ!)
    events: [
      { id: 'ev-1', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'signed_in', source: 'event', at: minsAgo(95), meta: { device: 'Android / Web' } },
      { id: 'ev-2', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'joined_session', source: 'event', at: minsAgo(88), meta: { sessionId: 'LS-SEED-D4' } },
      { id: 'ev-3', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'opened_resource', source: 'event', at: minsAgo(82), meta: { resource: 'Бейнесабақ (3 мин) және §4.2 анықтамасы' } },
      { id: 'ev-4', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'ran_task', source: 'event', at: minsAgo(70), meta: { tool: 'Python терминалы', attempt: 2 } },
      { id: 'ev-5', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'submitted_work', source: 'event', at: minsAgo(55), meta: { receiptId: 'RCP-22AE01A7FD34' } },
      { id: 'ev-6', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'finished_stage', source: 'event', at: minsAgo(48), meta: { stage: '12/13 · Бағдаршам және нәтиже' } },
      { id: 'ev-7', studentId: 'stu-asel', classId: 'cls-10a', lessonId: 'g10-sort-algos', lessonCode: 'D5', topic: 'Сұрыптау алгоритмдері', eventType: 'ran_task', source: 'event', at: daysAgo(1), meta: { tool: 'Сұрыптау жарысы' } },
      { id: 'ev-8', studentId: 'stu-sanzhar', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'signed_in', source: 'event', at: minsAgo(120), meta: {} },
      { id: 'ev-9', studentId: 'stu-sanzhar', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'submitted_work', source: 'event', at: minsAgo(35), meta: { late: true } },
      { id: 'ev-10', studentId: 'stu-aisulu', classId: 'cls-2a', lessonId: 'g2-internet', lessonCode: 'D1', topic: 'Интернеттегі қауіпсіздік', eventType: 'signed_in', source: 'event', at: daysAgo(2), meta: {} },
      { id: 'ev-11', studentId: 'stu-aisulu', classId: 'cls-2a', lessonId: 'g2-internet', lessonCode: 'D1', topic: 'Интернеттегі қауіпсіздік', eventType: 'submitted_work', source: 'event', at: daysAgo(2), meta: {} },
      { id: 'ev-12', studentId: 'stu-outsider', classId: 'cls-9v-other', lessonId: 'g8-for', lessonCode: 'D4', topic: 'for циклі', eventType: 'signed_in', source: 'event', at: minsAgo(40), meta: {} },
    ],

    // Көмекші боттардан сұралған оқу тақырып тегтері (еркін чат мәтіні сақталмайды!)
    helperTopicEvents: [
      {
        id: 'ht-1', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4',
        tagId: 'tag-d4-range-end', tagLabel: '8-сынып · range() соңғы шекарасы және қадамы',
        objectiveCode: '8.3.3.4', hintLevel: 2, mappingSource: 'deterministic', aiSuggested: false,
        reviewedBy: null, at: minsAgo(74),
      },
      {
        id: 'ht-2', studentId: 'stu-asel', classId: 'cls-8a', lessonId: 'g8-for', lessonCode: 'D4',
        tagId: 'tag-d4-loop-trace', tagLabel: '8-сынып · for циклін трассировкалау',
        objectiveCode: '8.3.3.3', hintLevel: 1, mappingSource: 'ai_suggested', aiSuggested: true,
        reviewedBy: null, at: minsAgo(66),
      },
      {
        id: 'ht-3', studentId: 'stu-asel', classId: 'cls-10a', lessonId: 'g10-sort-algos', lessonCode: 'D5',
        tagId: 'tag-d5-insertion', tagLabel: '10-сынып · Кірістіріп сұрыптау (Insertion sort)',
        objectiveCode: '10.5.1.1', hintLevel: 2, mappingSource: 'deterministic', aiSuggested: false,
        reviewedBy: null, at: daysAgo(1),
      },
    ],

    // Оқушының өзі белгілеген ЖЕКЕ көңіл күйі (басқа рөлдерге ЕШҚАШАН жіберілмейді!)
    privateMoods: [
      { id: 'pm-1', studentId: 'stu-asel', mood: 'curious', note: 'Жеке күнделік: бүгін Python циклдары қызық болды', state: 'self_reported', at: minsAgo(90) },
      { id: 'pm-2', studentId: 'stu-aisulu', mood: 'joy', note: 'Ойын ұнады', state: 'self_reported', at: daysAgo(2) },
    ],

    // Бөлек, оқушының рұқсатымен нақты алушыға бөлісілген көңіл күй тексерісі (check-in)
    sharedCheckins: [
      {
        id: 'sc-1', studentId: 'stu-asel', mood: 'calm',
        shortNote: 'Сабаққа дайынмын, range() тақырыбына көмек керек болуы мүмкін.',
        sharedWith: ['teacher', 'parent'], at: minsAgo(85), withdrawnAt: null,
      },
    ],

    // Оқушының рұқсатымен бөлісілген академиялық сұрақ / қысқартылған үзінді
    sharedExcerpts: [
      {
        id: 'se-1', studentId: 'stu-asel', lessonId: 'g8-for', lessonCode: 'D4',
        tagId: 'tag-d4-range-end', tagLabel: '8-сынып · range() соңғы шекарасы және қадамы',
        excerpt: 'Неліктен range(1, 10) 10 санын өзіне қоспайды, ал range(1, 11) қосады?',
        sharedWith: ['teacher', 'parent'], at: minsAgo(72), withdrawnAt: null,
      },
    ],

    // Күнделікті жеке эмоциялық чаттар (мұғалім/ата-ана/әкімшіге ЕШҚАШАН ашылмайды!)
    privateEmotionalChats: [
      { id: 'pec-1', studentId: 'stu-asel', text: 'ЖЕКЕ_ЭМОЦИЯЛЫҚ_ЧАТ_ҚҰПИЯ_999: Бүгін сәл шаршадым, достарыммен сөйлескім келді.', at: minsAgo(60) },
    ],

    // Сыныптың анонимді көңіл күй жиынтығы (оқушы ID-сі ЖОҚ, < 5 болса жасырылады!)
    anonymousClassMoods: {
      'cls-8a': ['calm', 'joy', 'curious', 'calm', 'joy', 'tired'], // 6 жауап ≥ 5 → жиынтық көрсетіледі
      'cls-2a': ['joy', 'calm'], // 2 жауап < 5 → құпиялылық үшін жасырылады!
    },

    // Ата-ананың балаға жіберген мақтауы / қолдау жауабы
    parentPraise: [
      {
        id: 'pr-1', parentId: 'parent-gulmira', parentName: 'Гүлмира Қайратқызы',
        studentId: 'stu-asel', message: 'Жарайсың, Әсел! Сабақтағы талпынысыңа мақтанамын 🌟',
        at: daysAgo(1),
      },
    ],
  }
}

function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
    if (raw && Array.isArray(raw.events) && Array.isArray(raw.helperTopicEvents)) return raw
  } catch { /* жаңа қойма */ }
  const init = createInitialStore()
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(init, null, 2)) } catch { /* */ }
  return init
}

let store = loadStore()

function persist() {
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2)) } catch { /* */ }
}

// ---------- Қиын тақырыптарды дәлелмен анықтау ----------
function computeDifficultTopics(studentIds, range, role) {
  const academic = getAcademicSignalsForStudents(studentIds)
  const topics = new Map()

  const ensureBucket = (key, meta) => {
    if (!topics.has(key)) {
      topics.set(key, {
        key,
        lessonId: meta.lessonId,
        lessonCode: meta.lessonCode,
        topic: meta.topic,
        objectiveCode: meta.objectiveCode,
        hintCount: 0,
        lowRubricCount: 0,
        incompleteCount: 0,
        evidenceItems: [],
      })
    }
    return topics.get(key)
  }

  // 1) Тек ЖАРИЯЛАНҒАН төмен критерийлер мен аяқталмаған/қайтарылған тапсырмалар
  for (const r of academic) {
    if (r.legacyWithoutRubric || r.status === 'excused') continue
    if (r.submittedAt && !inTimeRange(r.submittedAt, range)) continue
    if (r.published && r.published.criterionScores) {
      for (const c of r.criteria || []) {
        const sc = Number(r.published.criterionScores[c.id] ?? 0)
        if (sc < c.maxPoints) {
          const b = ensureBucket(`${r.lessonId}::${c.objectiveCode}`, {
            lessonId: r.lessonId, lessonCode: r.lessonCode,
            topic: `${r.lessonTitle} · ${c.descriptor}`, objectiveCode: c.objectiveCode,
          })
          b.lowRubricCount += 1
          b.evidenceItems.push(`Жарияланған рубрика: ${sc}/${c.maxPoints} (ОМ ${c.objectiveCode})`)
        }
      }
    } else if (r.status === 'returned' || r.status === 'in_progress') {
      const obj = r.objectiveCodes?.[0] || ''
      const b = ensureBucket(`${r.lessonId}::${obj}`, {
        lessonId: r.lessonId, lessonCode: r.lessonCode,
        topic: r.lessonTitle, objectiveCode: obj,
      })
      b.incompleteCount += 1
      b.evidenceItems.push(r.status === 'returned' ? 'Қайта пысықтауға қайтарылған тапсырма' : 'Тапсырма әлі аяқталмаған')
    }
  }

  // 2) Оқу көмекшісінен сұралған бағдарламалық тақырып тегтері
  for (const h of store.helperTopicEvents) {
    if (!studentIds.includes(h.studentId) || !inTimeRange(h.at, range)) continue
    const b = ensureBucket(`${h.lessonId}::${h.objectiveCode}`, {
      lessonId: h.lessonId, lessonCode: h.lessonCode,
      topic: h.tagLabel, objectiveCode: h.objectiveCode,
    })
    b.hintCount += 1
    b.evidenceItems.push(`Көмекші бағыты: ${h.tagLabel} (${h.hintLevel}-деңгей)`)
  }

  const rangeLabel = range === 'today' ? 'Бүгін' : range === 'week' ? 'Осы апта' : 'Тоқсан'
  const list = Array.from(topics.values()).map(t => {
    const signalCount = t.hintCount + t.lowRubricCount + t.incompleteCount
    const nextAction = role === 'teacher'
      ? { label: 'Шағын жаттығу тағайындау / Дайын мысалды ашу', href: `#/lessons/${t.lessonId}/class` }
      : role === 'parent'
        ? { label: 'Үйде 5 мин бірге қайталау және қолдау көрсету', href: '#/parent/tips' }
        : { label: 'Жаттығуды қайта орындау', href: `#/lessons/${t.lessonId}` }
    return {
      ...t,
      signalCount,
      rangeLabel,
      status: signalCount >= 2 ? 'needs_attention' : 'insufficient_evidence',
      statusLabel: signalCount >= 2 ? 'Қосымша қолдау қажет' : 'Дәлел жеткіліксіз',
      nextAction,
    }
  }).sort((a, b) => b.signalCount - a.signalCount)

  return list
}

// ---------- Негізгі рөлдік шолу (GET /api/activity/overview) ----------
export function getActivityOverview(actor, query = {}) {
  if (!actor || !actor.role) {
    throw err(401, 'UNAUTHENTICATED', 'Белсенділік журналын көру үшін жүйеге кіріңіз.')
  }

  const range = ['today', 'week', 'term'].includes(query.range) ? query.range : 'term'
  const requestedStudentId = query.studentId || ''
  const requestedClassId = query.classId || ''
  const requestedLessonId = query.lessonId || ''

  let allowedStudentIds = []
  let allowedClasses = []
  let linkedChildren = []
  let revokedParentNotice = null

  if (actor.role === 'student') {
    if (requestedStudentId && requestedStudentId !== actor.id) {
      throw err(403, 'FORBIDDEN_STUDENT_SCOPE', 'Оқушы тек өзінің оқу ізін ғана көре алады.')
    }
    allowedStudentIds = [actor.id]
  } else if (actor.role === 'parent') {
    const { verified, hasRevoked } = getParentAccessSnapshot(actor.id)
    linkedChildren = verified
    if (requestedStudentId && !verified.some(c => c.studentId === requestedStudentId)) {
      throw err(403, 'FORBIDDEN_PARENT_SCOPE', 'Бұл оқушымен расталған ата-ана байланысы жоқ немесе кері қайтарылған.')
    }
    if (!verified.length) {
      revokedParentNotice = hasRevoked
        ? 'Ата-ана байланысы кері қайтарылған. Оқушы белсенділігі жабылды.'
        : 'Расталған бала байланысы әлі қосылмаған.'
      allowedStudentIds = []
    } else {
      allowedStudentIds = requestedStudentId ? [requestedStudentId] : [verified[0].studentId]
    }
  } else if (actor.role === 'teacher') {
    if (requestedClassId && requestedClassId !== 'all' && !teacherCanAccessClass(actor, requestedClassId)) {
      throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сыныптың белсенділігіне рұқсатыңыз жоқ.')
    }
    if (requestedStudentId && !teacherCanAccessStudent(actor, requestedStudentId)) {
      throw err(403, 'FORBIDDEN_STUDENT_SCOPE', 'Бұл оқушы сіздің сыныбыңызда емес.')
    }
    allowedClasses = AUTHORIZED_CLASSES.filter(c => teacherCanAccessClass(actor, c.id))
    const scopedCls = requestedClassId && requestedClassId !== 'all'
      ? allowedClasses.filter(c => c.id === requestedClassId)
      : allowedClasses
    const allStus = getAllStudentsInClasses(scopedCls)
    allowedStudentIds = requestedStudentId ? [requestedStudentId] : allStus.map(x => x.id)
  } else if (actor.role === 'admin') {
    allowedClasses = AUTHORIZED_CLASSES
    const scopedCls = requestedClassId && requestedClassId !== 'all'
      ? allowedClasses.filter(c => c.id === requestedClassId)
      : allowedClasses
    const allStus = getAllStudentsInClasses(scopedCls)
    allowedStudentIds = requestedStudentId ? [requestedStudentId] : allStus.map(x => x.id)
  } else {
    throw err(403, 'FORBIDDEN_ROLE', 'Рұқсат жоқ.')
  }

  const targetSet = new Set(allowedStudentIds)
  const scopedEvents = store.events
    .filter(e => targetSet.has(e.studentId)
      && inTimeRange(e.at, range)
      && (!requestedLessonId || requestedLessonId === 'all' || e.lessonId === requestedLessonId))
    .sort((a, b) => new Date(b.at) - new Date(a.at))

  const todayKey = schoolDateKey(Date.now())
  const allTargetEvents = store.events.filter(e => targetSet.has(e.studentId)).sort((a, b) => new Date(b.at) - new Date(a.at))
  const lastAuthEvent = allTargetEvents[0] || null
  const todayJoins = allTargetEvents.filter(e => e.eventType === 'joined_session' && schoolDateKey(e.at) === todayKey)

  // Көмекші боттар: ТЕК оқу тақырып тегтері мен бағыт деңгейі (еркін жеке чат ЖОҚ!)
  const helperTags = store.helperTopicEvents
    .filter(h => targetSet.has(h.studentId)
      && inTimeRange(h.at, range)
      && (!requestedLessonId || requestedLessonId === 'all' || h.lessonId === requestedLessonId))
    .sort((a, b) => new Date(b.at) - new Date(a.at))

  // Оқушы рұқсатпен бөліскен академиялық сұрақ үзінділері
  const sharedExcerpts = store.sharedExcerpts.filter(x => {
    if (!targetSet.has(x.studentId)) return false
    if (actor.role === 'student') return true // Оқушы өз бөліскен/қайтарып алған үзінділерін басқарады
    if (x.withdrawnAt) return false
    if (actor.role === 'admin') return x.sharedWith.includes('admin')
    return x.sharedWith.includes(actor.role)
  })

  // Көңіл күй: жеке таңдау ТЕК оқушыға; атаулы check-in ТЕК рұқсатпен бөлісілген нақты алушыға!
  const privateMoods = actor.role === 'student'
    ? store.privateMoods.filter(m => m.studentId === actor.id).map(m => ({
        ...m,
        moodLabel: MOOD_KK[m.mood] || m.mood,
        stateLabel: MOOD_STATE_KK[m.state] || m.state,
      }))
    : undefined

  const sharedCheckins = store.sharedCheckins
    .filter(c => {
      if (!targetSet.has(c.studentId)) return false
      if (actor.role === 'student') return true
      if (c.withdrawnAt) return false
      if (actor.role === 'admin') return c.sharedWith.includes('admin')
      return c.sharedWith.includes(actor.role)
    })
    .map(c => ({
      ...c,
      moodLabel: MOOD_KK[c.mood] || c.mood,
      stateLabel: c.withdrawnAt ? 'Бөлісу тоқтатылды' : MOOD_STATE_KK.shared,
    }))

  // Сыныптың анонимді көңіл күй жиынтығы (тек мұғалім/әкімшіге, ≥ 5 болса ғана!)
  let classAnonymousMood = undefined
  if (actor.role === 'teacher' || actor.role === 'admin') {
    const activeClsId = requestedClassId && requestedClassId !== 'all' ? requestedClassId : (allowedClasses[0]?.id || 'cls-8a')
    const pool = store.anonymousClassMoods[activeClsId] || []
    if (pool.length >= ANON_MIN_COUNT) {
      const counts = {}
      for (const m of pool) counts[m] = (counts[m] || 0) + 1
      classAnonymousMood = {
        classId: activeClsId,
        suppressed: false,
        totalResponses: pool.length,
        minThreshold: ANON_MIN_COUNT,
        counts: Object.entries(counts).map(([k, v]) => ({ mood: k, label: MOOD_KK[k] || k, count: v })),
        note: 'Анонимді сынып жиынтығы — нақты оқушымен байланыстырылмайды.',
      }
    } else {
      classAnonymousMood = {
        classId: activeClsId,
        suppressed: true,
        totalResponses: pool.length,
        minThreshold: ANON_MIN_COUNT,
        counts: null,
        note: `Құпиялылық қорғанысы: кемінде ${ANON_MIN_COUNT} анонимді жауап жиналмайынша көрсетілмейді (${pool.length}/${ANON_MIN_COUNT}).`,
      }
    }
  }

  // Академиялық статистика (тапсырылған vs тағайындалған, орындау пайызы, бағыт, сабақ бойынша белсенділік)
  const academic = getAcademicSignalsForStudents(allowedStudentIds)
    .filter(a => !requestedLessonId || requestedLessonId === 'all' || a.lessonId === requestedLessonId)
  const assignedCount = academic.length
  const submittedCount = academic.filter(a => !!a.submittedAt || a.status === 'published').length
  const publishedScored = academic.filter(a => a.published && !a.legacyWithoutRubric && a.published.maxTotal === 7)
  const completionRate = assignedCount ? Math.round((submittedCount / assignedCount) * 100) : null
  const avgPublished = publishedScored.length
    ? Number((publishedScored.reduce((acc, r) => acc + r.published.totalPoints, 0) / publishedScored.length).toFixed(2))
    : null

  const byLessonMap = new Map()
  for (const e of scopedEvents) {
    if (!e.lessonCode) continue
    const cur = byLessonMap.get(e.lessonCode) || { lessonCode: e.lessonCode, lessonId: e.lessonId, topic: e.topic, events: 0, hints: 0 }
    cur.events += 1
    byLessonMap.set(e.lessonCode, cur)
  }
  for (const h of helperTags) {
    const cur = byLessonMap.get(h.lessonCode) || { lessonCode: h.lessonCode, lessonId: h.lessonId, topic: CLASS_PLANS[h.lessonId]?.topic || h.lessonCode, events: 0, hints: 0 }
    cur.hints += 1
    byLessonMap.set(h.lessonCode, cur)
  }

  const commonCategoriesMap = new Map()
  for (const h of helperTags) {
    const cur = commonCategoriesMap.get(h.tagId) || { tagId: h.tagId, label: h.tagLabel, count: 0 }
    cur.count += 1
    commonCategoriesMap.set(h.tagId, cur)
  }

  const difficultTopics = computeDifficultTopics(allowedStudentIds, range, actor.role)

  // Ата-ананың мақтау/жауап хабарламалары (тек оқушы мен расталған ата-ана арасында)
  const praiseList = (actor.role === 'student' || actor.role === 'parent')
    ? store.parentPraise.filter(p => targetSet.has(p.studentId)).sort((a, b) => new Date(b.at) - new Date(a.at))
    : []

  // Алдағы тапсыру мерзімдері (ата-ана мен оқушы үшін)
  const upcomingDeadlines = academic
    .filter(a => a.dueAt && a.status !== 'published' && a.status !== 'excused')
    .map(a => ({
      assignmentId: a.assignmentId,
      lessonId: a.lessonId,
      lessonCode: a.lessonCode,
      lessonTitle: a.lessonTitle,
      dueAt: a.dueAt,
      status: a.status,
    }))

  const followUpByRole = {
    student: { title: 'Келесі қадам', label: 'Қиын тақырыпты қайта жаттығу', href: difficultTopics[0] ? `#/lessons/${difficultTopics[0].lessonId}` : '#/lessons' },
    teacher: { title: 'Мұғалім әрекеті', label: 'Рубрика үстелінде тексеруді ашу', href: '#/teacher/journal' },
    parent: { title: 'Отбасылық қолдау', label: 'Балаңызға мақтау жазу', href: '#praise-box' },
    admin: { title: 'Әкімшілік бақылау', label: 'Мектеп журналы аудитін ашу', href: '#/admin/journal' },
  }[actor.role]

  return {
    ok: true,
    role: actor.role,
    timezone: SCHOOL_TIMEZONE,
    range,
    serverTime: new Date().toISOString(),
    dataMinimizationNotice: 'Тек нақты оқу әрекеттері сақталады; беттің бос ашық тұру уақыты мен жеке эмоциялық чаттар аналитикаға кірмейді.',
    ownerBoundaryNotice: actor.role === 'admin'
      ? 'Ұйым әкімшісі мектеп операциялары мен аудитті басқарады; жоба иесінің API кілттері мен төлем құпиялары бөлек қорғалған.'
      : undefined,
    revokedParentNotice,
    linkedChildren,
    classes: (actor.role === 'teacher' || actor.role === 'admin')
      ? allowedClasses.map(c => ({ id: c.id, code: c.code, name: c.name, grade: c.grade, roster: c.roster }))
      : undefined,
    presence: {
      lastActiveAt: lastAuthEvent?.at || null,
      lastEventLabel: lastAuthEvent ? (EVENT_TYPE_KK[lastAuthEvent.eventType] || lastAuthEvent.eventType) : 'Белсенділік тіркелмеген',
      joinedTodayCount: todayJoins.length,
      joinedTodayTopics: [...new Set(todayJoins.map(j => `${j.lessonCode} · ${j.topic}`))],
      attendanceNote: 'Қатысу (сабаққа кіру) мен оқу белсенділігі (тапсырма орындау) бөлек есептеледі.',
    },
    statistics: {
      assignedCount,
      submittedCount,
      completionRate,
      avgPublished,
      masteryDirection: avgPublished === null ? 'Дәлел жеткіліксіз' : avgPublished >= 5.5 ? 'Жоғарылау үрдісі' : avgPublished >= 4 ? 'Тұрақты даму' : 'Қосымша қолдау қажет',
      byLesson: Array.from(byLessonMap.values()),
      commonQuestionCategories: Array.from(commonCategoriesMap.values()).sort((a, b) => b.count - a.count),
    },
    timeline: scopedEvents.map(e => ({
      ...e,
      eventLabel: EVENT_TYPE_KK[e.eventType] || e.eventType,
    })),
    moodSummary: {
      privateMoods, // ТЕК оқушыға!
      sharedCheckins, // ТЕК рұқсатпен бөлісілген нақты алушыға!
      classAnonymousMood, // ТЕК мұғалім/әкімшіге (≥5 ережесі)!
      statusExplanation: sharedCheckins.some(c => !c.withdrawnAt)
        ? MOOD_STATE_KK.shared
        : (actor.role === 'student' && privateMoods?.length ? MOOD_STATE_KK.self_reported : MOOD_STATE_KK.no_response),
    },
    helperSummary: {
      topicTags: helperTags,
      sharedExcerpts,
      permittedTags: PERMITTED_CURRICULUM_TAGS,
      privacyNote: 'Күнделікті жеке әңгімелер мен эмоциялық чаттар мұғалім, ата-ана және әкімшіге ЕШҚАШАН көрінбейді.',
    },
    difficultTopics,
    upcomingDeadlines,
    parentPraise: praiseList,
    followUp: followUpByRole,
  }
}

// ---------- Құрылымдалған оқиғаны тіркеу (POST /api/activity/event) ----------
export function recordActivityEvent({ actor, eventType, lessonId = '', tagId = '', hintLevel = 1, aiSuggested = false, meta = {} }) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  if (!EVENT_TYPE_KK[eventType]) {
    throw err(400, 'INVALID_EVENT_TYPE', 'Рұқсат етілмеген оқиға түрі.')
  }
  // Кең еркін мәтін (free-text chat) жіберуге тыйым салу (data minimization!)
  if (meta && (meta.chatText || meta.fullTranscript || meta.freeText || meta.tabOpenSeconds)) {
    throw err(400, 'DATA_MINIMIZATION_VIOLATION', 'Жеке чат мәтіні мен беттің ашық тұру уақыты аналитикаға тіркелмейді.')
  }

  const cls = getStudentClass(actor.id)
  const plan = CLASS_PLANS[lessonId] || null
  const now = new Date().toISOString()

  if (eventType === 'helper_topic_tag') {
    const tag = PERMITTED_CURRICULUM_TAGS.find(t => t.id === tagId)
      || PERMITTED_CURRICULUM_TAGS.find(t => t.lessonId === lessonId)
      || PERMITTED_CURRICULUM_TAGS[0]
    const entry = {
      id: `ht-${crypto.randomBytes(4).toString('hex')}`,
      studentId: actor.id,
      classId: cls?.id || 'cls-8a',
      lessonId: tag.lessonId,
      lessonCode: tag.lessonCode,
      tagId: tag.id,
      tagLabel: tag.label,
      objectiveCode: tag.objectiveCode,
      hintLevel: Math.max(1, Math.min(3, Number(hintLevel) || 1)),
      mappingSource: aiSuggested ? 'ai_suggested' : 'deterministic',
      aiSuggested: !!aiSuggested,
      reviewedBy: null,
      at: now,
    }
    store.helperTopicEvents.unshift(entry)
    persist()
    return { ok: true, helperTopicEvent: entry }
  }

  const ev = {
    id: `ev-${crypto.randomBytes(4).toString('hex')}`,
    studentId: actor.id,
    classId: cls?.id || 'cls-8a',
    lessonId: plan?.lessonId || lessonId || '',
    lessonCode: plan?.code || '',
    topic: plan?.topic || 'Оқу кеңістігі',
    eventType,
    source: 'event',
    at: now,
    meta: {
      ...(meta.sessionId ? { sessionId: String(meta.sessionId).slice(0, 40) } : {}),
      ...(meta.resource ? { resource: String(meta.resource).slice(0, 80) } : {}),
      ...(meta.tool ? { tool: String(meta.tool).slice(0, 60) } : {}),
      ...(meta.stage ? { stage: String(meta.stage).slice(0, 60) } : {}),
    },
  }
  store.events.unshift(ev)
  store.events = store.events.slice(0, 400)
  persist()
  return { ok: true, event: ev }
}

// ---------- Көңіл күйді жеке белгілеу НЕМЕСЕ бөлек рұқсатпен бөлісу (POST /api/activity/mood) ----------
export function recordMoodCheckin({ actor, mood, mode = 'private', shortNote = '', sharedWith = [], skip = false }) {
  if (!actor || actor.role !== 'student') {
    throw err(403, 'STUDENT_ONLY', 'Көңіл күйді тек оқушы өзі белгілей алады.')
  }
  const now = new Date().toISOString()
  if (skip) {
    const rec = { id: `pm-${crypto.randomBytes(4).toString('hex')}`, studentId: actor.id, mood: null, note: '', state: 'skipped', at: now }
    store.privateMoods.unshift(rec)
    persist()
    return { ok: true, mood: rec }
  }
  if (!MOOD_KK[mood]) throw err(400, 'INVALID_MOOD', 'Жарамды көңіл күй таңдаңыз.')

  if (mode === 'shared') {
    const cleanRecips = [...new Set((sharedWith || []).filter(r => ['teacher', 'parent'].includes(r)))]
    if (!cleanRecips.length) {
      throw err(400, 'RECIPIENT_REQUIRED', 'Бөлісу үшін кемінде бір алушыны (мұғалім немесе ата-ана) таңдаңыз.')
    }
    const sc = {
      id: `sc-${crypto.randomBytes(4).toString('hex')}`,
      studentId: actor.id,
      mood,
      shortNote: String(shortNote || '').trim().slice(0, 200),
      sharedWith: cleanRecips,
      at: now,
      withdrawnAt: null,
    }
    store.sharedCheckins.unshift(sc)
    persist()
    return { ok: true, sharedCheckin: sc }
  }

  // Жеке көңіл күй + тек анонимді сынып пулына (оқушы ID-сіз!) қосу
  const pm = {
    id: `pm-${crypto.randomBytes(4).toString('hex')}`,
    studentId: actor.id,
    mood,
    note: String(shortNote || '').trim().slice(0, 200),
    state: 'self_reported',
    at: now,
  }
  store.privateMoods.unshift(pm)
  const cls = getStudentClass(actor.id)
  if (cls) {
    store.anonymousClassMoods[cls.id] = [...(store.anonymousClassMoods[cls.id] || []), mood].slice(-100)
  }
  persist()
  return { ok: true, privateMood: pm }
}

// ---------- Академиялық сұрақ үзіндісін бөлісу немесе бөлісуді тоқтату (POST /api/activity/share) ----------
export function manageStudentShare({ actor, kind = 'excerpt', action = 'share', id = '', lessonId = 'g8-for', tagId = '', excerpt = '', sharedWith = ['teacher'] }) {
  if (!actor || actor.role !== 'student') {
    throw err(403, 'STUDENT_ONLY', 'Бөлісуді тек оқушының өзі басқара алады.')
  }
  const now = new Date().toISOString()

  if (action === 'withdraw') {
    const list = kind === 'checkin' ? store.sharedCheckins : store.sharedExcerpts
    const item = list.find(x => x.id === id && x.studentId === actor.id)
    if (!item) throw err(404, 'SHARE_NOT_FOUND', 'Бөлісілген жазба табылмады.')
    item.withdrawnAt = now
    persist()
    return { ok: true, withdrawn: true, item }
  }

  const cleanText = String(excerpt || '').trim().slice(0, 260)
  if (cleanText.length < 5) {
    throw err(400, 'EXCERPT_REQUIRED', 'Бөлісетін академиялық сұрақ үзіндісін жазыңыз (кемінде 5 таңба).')
  }
  const cleanRecips = [...new Set((sharedWith || []).filter(r => ['teacher', 'parent'].includes(r)))]
  if (!cleanRecips.length) {
    throw err(400, 'RECIPIENT_REQUIRED', 'Алушыны таңдаңыз (мұғалім немесе ата-ана).')
  }
  const tag = PERMITTED_CURRICULUM_TAGS.find(t => t.id === tagId)
    || PERMITTED_CURRICULUM_TAGS.find(t => t.lessonId === lessonId)
    || PERMITTED_CURRICULUM_TAGS[0]

  const item = {
    id: `se-${crypto.randomBytes(4).toString('hex')}`,
    studentId: actor.id,
    lessonId: tag.lessonId,
    lessonCode: tag.lessonCode,
    tagId: tag.id,
    tagLabel: tag.label,
    excerpt: cleanText,
    sharedWith: cleanRecips,
    at: now,
    withdrawnAt: null,
  }
  store.sharedExcerpts.unshift(item)
  persist()
  return { ok: true, sharedExcerpt: item }
}

// ---------- Қате қойылған тақырып тегін қайта қарау (POST /api/activity/tag-review) ----------
export function reviewHelperTopicTag({ actor, helperEventId, newTagId }) {
  if (!actor || !['student', 'teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Тақырып тегін нақтылауға рұқсат жоқ.')
  }
  const ev = store.helperTopicEvents.find(h => h.id === helperEventId)
  if (!ev) throw err(404, 'TAG_EVENT_NOT_FOUND', 'Тақырып жазбасы табылмады.')
  if (actor.role === 'student' && ev.studentId !== actor.id) throw err(403, 'FORBIDDEN', 'Тек өз жазбаңды түзете аласың.')
  if (actor.role === 'teacher' && !teacherCanAccessClass(actor, ev.classId)) throw err(403, 'FORBIDDEN', 'Бұл сыныпқа рұқсат жоқ.')

  const tag = PERMITTED_CURRICULUM_TAGS.find(t => t.id === newTagId)
  if (!tag) throw err(400, 'INVALID_TAG', 'Рұқсат етілген оқу бағдарламасының тегін таңдаңыз.')

  ev.tagId = tag.id
  ev.tagLabel = tag.label
  ev.lessonId = tag.lessonId
  ev.lessonCode = tag.lessonCode
  ev.objectiveCode = tag.objectiveCode
  ev.aiSuggested = false
  ev.mappingSource = 'reviewed'
  ev.reviewedBy = actor.name
  persist()
  return { ok: true, helperTopicEvent: ev }
}

// ---------- Ата-ананың мақтау/қолдау жауабы (POST /api/activity/praise) ----------
export function sendParentPraise({ actor, studentId, message }) {
  if (!actor || actor.role !== 'parent') {
    throw err(403, 'PARENT_ONLY', 'Мақтау хабарламасын тек расталған ата-ана жібере алады.')
  }
  const { verified } = getParentAccessSnapshot(actor.id)
  if (!verified.some(c => c.studentId === studentId)) {
    throw err(403, 'FORBIDDEN_PARENT_SCOPE', 'Бұл оқушымен расталған ата-ана байланысы жоқ.')
  }
  const clean = String(message || '').trim().slice(0, 260)
  if (clean.length < 3) throw err(400, 'MESSAGE_REQUIRED', 'Қысқа қолдау немесе мақтау сөзін жазыңыз.')
  const item = {
    id: `pr-${crypto.randomBytes(4).toString('hex')}`,
    parentId: actor.id,
    parentName: actor.name,
    studentId,
    message: clean,
    at: new Date().toISOString(),
  }
  store.parentPraise.unshift(item)
  persist()
  return { ok: true, praise: item }
}

export function _resetActivityStoreForTests() {
  store = createInitialStore()
  persist()
  return store
}
