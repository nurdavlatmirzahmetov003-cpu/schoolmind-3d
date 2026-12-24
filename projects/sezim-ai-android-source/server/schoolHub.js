// 10-кезең: Хабарламалар орталығы (қоңырауша), мұғалімнің сынып/тапсырма басқаруы және әкімшінің мектеп басқаруы.
// МАҢЫЗДЫ ЕРЕЖЕЛЕР:
// - Барлық алушы, рөл, сынып мүшелігі және ата-ана байланысы СЕРВЕРДЕ тексеріледі.
// - Оқылды күйі серверде сақталып, веб пен Android (екінші клиент) арасында синхрондалады.
// - Сынып тізімінен шығару оқушының аккаунтын өшірмейді және тарихи бағаларын жоймайды (retention policy).
// - Демо рөлден жіберілген хабарламалар нақты оқушы/ата-анаға ешқашан бармайды (demoOnly оқшаулауы).
// - Мектеп әкімшісінің хабарландыру/аккаунт құқығы жоба иесінің API құпия кілттерінен бөлек.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { CLASS_PLANS } from '../src/lesson/classPlans.js'
import { AUTHORIZED_CLASSES } from './liveSessions.js'
import { getParentAccessSnapshot, updateParentLink } from './gradeJournal.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const STORE_FILE = path.join(DATA_DIR, 'school-hub.json')

const err = (status, code, message, extra = {}) =>
  Object.assign(new Error(message), { status, code, ...extra })

export const NOTIF_CATEGORIES = {
  assignments: 'Тапсырмалар',
  grades: 'Бағалар',
  praise: 'Мақтау',
  reminders: 'Еске салу',
  class_activity: 'Сынып белсенділігі',
  administration: 'Әкімшілік',
}

export const SENDER_ROLE_KK = {
  teacher: 'Мұғалім',
  parent: 'Ата-ана (отбасы)',
  admin: 'Мектеп әкімшісі',
  system: 'Ayala жүйесі',
}

// Қорлайтын немесе ұятқа қалдыратын ескертулерді сүзу (сындарлы тіл талабы)
const SHAMING_RE = /(ақымақ|жалқау|нашар оқушы|түк білмейсің|ұятсыз|тупой|бездарь|позор)/i

function createInitialStore() {
  const now = Date.now()
  const minsAgo = (m) => new Date(now - m * 60000).toISOString()

  // Синтетикалық мектеп аккаунттары (әкімші басқаруы және мұғалім шақыруы үшін)
  const accounts = [
    { id: 'stu-asel', name: 'Әсел Нұрлан', email: 'asel.demo@ayala.kz', role: 'student', status: 'active', isDemo: true, createdAt: '2026-09-01T08:00:00.000Z' },
    { id: 'stu-sanzhar', name: 'Санжар Төлеген', email: 'sanzhar.demo@ayala.kz', role: 'student', status: 'active', isDemo: true, createdAt: '2026-09-01T08:05:00.000Z' },
    { id: 'stu-aruzhan', name: 'Аружан Қайрат', email: 'aruzhan.demo@ayala.kz', role: 'student', status: 'active', isDemo: true, createdAt: '2026-09-01T08:10:00.000Z' },
    { id: 'stu-daniyar', name: 'Данияр Әлібек', email: 'daniyar.demo@ayala.kz', role: 'student', status: 'active', isDemo: true, createdAt: '2026-09-01T08:15:00.000Z' },
    { id: 'stu-aisulu', name: 'Айсұлу Бекжан', email: 'aisulu.demo@ayala.kz', role: 'student', status: 'active', isDemo: true, createdAt: '2026-09-01T08:20:00.000Z' },
    { id: 'stu-nurali', name: 'Нұрали Ержан (шақыруға дайын)', email: 'nurali.demo@ayala.kz', role: 'student', status: 'active', isDemo: true, createdAt: '2026-12-10T09:00:00.000Z' },
    { id: 'teacher-gulnaz', name: 'Гүлназ Серік', email: 'gulnaz.demo@ayala.kz', role: 'teacher', status: 'active', isDemo: true, createdAt: '2026-09-01T07:30:00.000Z' },
    { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', email: 'gulmira.demo@ayala.kz', role: 'parent', status: 'active', isDemo: true, createdAt: '2026-09-01T07:45:00.000Z' },
  ]

  // Сынып мүшеліктері (AUTHORIZED_CLASSES-тан көшіріліп, толық өмірлік циклі сақталады)
  const enrollments = []
  for (const cls of AUTHORIZED_CLASSES) {
    for (const s of cls.roster) {
      enrollments.push({
        id: `enr-${cls.id}-${s.id}`,
        classId: cls.id,
        className: cls.name,
        studentId: s.id,
        studentName: s.name,
        status: 'active', // pending | active | removed
        joinedAt: '2026-09-02T08:00:00.000Z',
        removedAt: null,
        history: [{ action: 'enrolled', by: 'admin', at: '2026-09-02T08:00:00.000Z', note: 'Бастапқы сынып тізімі' }],
      })
    }
  }
  // Мұғалім мақұлдайтын күтудегі синтетикалық өтінім
  enrollments.push({
    id: 'enr-cls-8a-stu-nurali',
    classId: 'cls-8a',
    className: '8 «А» сыныбы',
    studentId: 'stu-nurali',
    studentName: 'Нұрали Ержан',
    status: 'pending',
    joinedAt: null,
    removedAt: null,
    history: [{ action: 'invited', by: 'teacher-gulnaz', at: minsAgo(30), note: '8А сыныбына қосылу өтінімі' }],
  })

  // Мұғалім басқаратын тапсырмалар (нұсқалау, жоба/жариялау/мұрағат)
  const managedAssignments = [
    {
      id: 'masg-d4-1',
      classId: 'cls-8a',
      className: '8 «А» сыныбы',
      lessonId: 'g8-for',
      lessonCode: 'D4',
      title: 'for циклі · range() шекаралары бойынша практика',
      instructions: 'Python терминалында 1-ден 10-ға дейінгі қосындыны есептейтін for циклін жаз және нәтижесін түсіндір.',
      objectiveCodes: ['8.3.3.3', '8.3.3.4'],
      resourceFiles: ['§4.1 оқулық (78–82-бет)', 'for циклі бейнесабақ (3 мин)'],
      dueAt: '2026-12-20T18:00:00.000Z',
      timezone: 'Asia/Almaty',
      allowResubmission: true,
      status: 'published', // draft | published | archived
      revision: 1,
      rubricRevision: 1,
      submissionsCount: 2,
      createdBy: 'teacher-gulnaz',
      createdAt: '2026-12-15T09:00:00.000Z',
      revisionHistory: [{ revision: 1, at: '2026-12-15T09:00:00.000Z', by: 'Гүлназ Серік', note: 'Бастапқы жариялау' }],
    },
    {
      id: 'masg-d4-draft',
      classId: 'cls-8a',
      className: '8 «А» сыныбы',
      lessonId: 'g8-for',
      lessonCode: 'D4',
      title: 'Қосымша бақылау жұмысы (ЖОБА — әлі жарияланбаған)',
      instructions: 'Мұғалім дайындап жатқан жоба тапсырмасы.',
      objectiveCodes: ['8.3.3.4'],
      resourceFiles: [],
      dueAt: '2026-12-25T18:00:00.000Z',
      timezone: 'Asia/Almaty',
      allowResubmission: false,
      status: 'draft',
      revision: 1,
      rubricRevision: 1,
      submissionsCount: 0,
      createdBy: 'teacher-gulnaz',
      createdAt: '2026-12-16T08:00:00.000Z',
      revisionHistory: [{ revision: 1, at: '2026-12-16T08:00:00.000Z', by: 'Гүлназ Серік', note: 'Жоба құрылды' }],
    },
    {
      id: 'masg-expired-1',
      classId: 'cls-8a',
      className: '8 «А» сыныбы',
      lessonId: 'g8-for',
      lessonCode: 'D4',
      title: 'Өткен айдағы мұрағатталған жаттығу',
      instructions: 'Мұрағатталған тапсырма.',
      objectiveCodes: ['8.3.3.3'],
      resourceFiles: [],
      dueAt: '2026-11-01T18:00:00.000Z',
      timezone: 'Asia/Almaty',
      allowResubmission: false,
      status: 'archived',
      revision: 1,
      rubricRevision: 1,
      submissionsCount: 0,
      createdBy: 'teacher-gulnaz',
      createdAt: '2026-10-25T08:00:00.000Z',
      revisionHistory: [],
    },
  ]

  // Әкімшілік хабарландырулар (draft / scheduled / published / archived)
  const announcements = [
    {
      id: 'ann-1',
      title: '3-тоқсанның ашық информатика апталығы',
      body: 'Барлық 2–11-сынып оқушыларына арналған 6 ҚМЖ сабағы мен Python зертханасы ашық.',
      scope: 'all', // all | students | teachers | parents
      status: 'published',
      scheduledFor: null,
      createdBy: 'admin',
      createdByName: 'Мектеп әкімшісі',
      createdAt: minsAgo(180),
      updatedAt: minsAgo(180),
    },
  ]

  // Серверлік хабарламалар (барлық рөлге, оқылды күйі көп құрылғыда синхрондалады!)
  const notifications = [
    {
      id: 'ntf-seed-1',
      category: 'assignments',
      senderId: 'teacher-gulnaz',
      senderName: 'Гүлназ Серік',
      senderRole: 'teacher',
      recipientIds: ['stu-asel', 'stu-sanzhar', 'stu-aruzhan', 'stu-daniyar'],
      classId: 'cls-8a',
      title: 'Жаңа тапсырма: for циклі · range() практикасы',
      preview: 'Python терминалында 1-ден 10-ға дейінгі қосындыны есептеп тапсыр. Мерзімі: 20 жел.',
      href: '#/lessons/g8-for/class',
      targetType: 'assignment',
      targetId: 'masg-d4-1',
      dedupeKey: 'seed-asg-d4',
      demoOnly: true,
      createdAt: minsAgo(140),
      readBy: {},
    },
    {
      id: 'ntf-seed-2',
      category: 'grades',
      senderId: 'system',
      senderName: 'Ayala жүйесі',
      senderRole: 'system',
      recipientIds: ['stu-asel', 'parent-gulmira'],
      classId: 'cls-6b',
      title: 'Баға жарияланды: D3 · ЖИ этикасы (6/7)',
      preview: 'Мұғалім Гүлназ Серік бағаңды жариялады: квиз 4/4, практика 2/3.',
      href: '#/journal',
      targetType: 'journal',
      targetId: 'gr-asg-d3-stu-asel',
      dedupeKey: 'seed-grade-d3',
      demoOnly: true,
      createdAt: minsAgo(105),
      readBy: {},
    },
    {
      id: 'ntf-seed-3',
      category: 'praise',
      senderId: 'parent-gulmira',
      senderName: 'Гүлмира Қайратқызы',
      senderRole: 'parent',
      recipientIds: ['stu-asel'],
      classId: null,
      title: 'Отбасылық қолдау және мақтау 🌟',
      preview: 'Жарайсың, Әсел! Python сабағындағы талпынысыңа мақтанамын.',
      href: '#/activity',
      targetType: 'praise',
      targetId: 'pr-1',
      dedupeKey: 'seed-praise-1',
      demoOnly: true,
      createdAt: minsAgo(65),
      readBy: {},
    },
    {
      id: 'ntf-seed-4',
      category: 'administration',
      senderId: 'admin',
      senderName: 'Мектеп әкімшісі',
      senderRole: 'admin',
      recipientIds: ['stu-asel', 'stu-sanzhar', 'stu-aisulu', 'teacher-gulnaz', 'parent-gulmira'],
      classId: null,
      title: '3-тоқсанның ашық информатика апталығы',
      preview: 'Барлық 2–11-сынып оқушыларына арналған 6 ҚМЖ сабағы мен Python зертханасы ашық.',
      href: '#/lessons',
      targetType: 'announcement',
      targetId: 'ann-1',
      dedupeKey: 'seed-ann-1',
      demoOnly: true,
      createdAt: minsAgo(45),
      readBy: {},
    },
    {
      id: 'ntf-seed-stale',
      category: 'reminders',
      senderId: 'teacher-gulnaz',
      senderName: 'Гүлназ Серік',
      senderRole: 'teacher',
      recipientIds: ['stu-asel'],
      classId: 'cls-8a',
      title: 'Ескі тапсырма сілтемесі (мұрағатталған)',
      preview: 'Өткен айдағы жаттығу мұрағатқа өтті.',
      href: '#/lessons/g8-for',
      targetType: 'assignment',
      targetId: 'masg-expired-1',
      dedupeKey: 'seed-stale-1',
      demoOnly: true,
      createdAt: minsAgo(300),
      readBy: {},
    },
  ]

  return {
    accounts,
    enrollments,
    managedAssignments,
    announcements,
    notifications,
    userPrefs: {}, // { [userId]: { categories: {...}, sound: true, motion: true } }
    auditLog: [],
  }
}

function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
    if (raw && Array.isArray(raw.notifications) && Array.isArray(raw.enrollments)) return raw
  } catch { /* жаңа қойма */ }
  const init = createInitialStore()
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(init, null, 2)) } catch { /* */ }
  return init
}

let store = loadStore()

function persist() {
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2)) } catch { /* */ }
}

function logAudit(actor, action, target, details = '') {
  store.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    actorId: actor?.id || 'system',
    actorName: actor?.name || 'Жүйе',
    actorRole: actor?.role || 'system',
    action,
    target,
    details: String(details || '').slice(0, 300),
    at: new Date().toISOString(),
  })
  store.auditLog = store.auditLog.slice(0, 300)
}

function teacherOwnsClass(actor, classId) {
  if (!actor) return false
  if (actor.role === 'admin') return true
  if (actor.role !== 'teacher') return false
  const cls = AUTHORIZED_CLASSES.find(c => c.id === classId || c.code === classId)
  if (!cls) return false
  if (cls.teacherIds.includes(actor.id)) return true
  if (actor.id !== 'teacher-other' && cls.teacherIds.includes('demo-teacher')) return true
  return false
}

function getActiveEnrollment(studentId, classId) {
  return store.enrollments.find(e => e.studentId === studentId && e.classId === classId && e.status === 'active')
}

function defaultPrefs() {
  return {
    categories: {
      assignments: true, grades: true, praise: true, reminders: true, class_activity: true, administration: true,
    },
    sound: true,
    motion: true,
  }
}

// =========================================================================
// A) ХАБАРЛАМАЛАР ОРТАЛЫҒЫ (ҚОҢЫРАУША)
// =========================================================================
export function listNotificationsForActor(actor, { category = 'all' } = {}) {
  if (!actor || !actor.id) throw err(401, 'UNAUTHENTICATED', 'Хабарламаларды көру үшін жүйеге кіріңіз.')
  const prefs = store.userPrefs[actor.id] || defaultPrefs()
  const acc = store.accounts.find(a => a.id === actor.id)
  const isRealNonDemoUser = acc && acc.isDemo === false

  const items = store.notifications
    .filter(n => {
      if (!n.recipientIds.includes(actor.id)) return false
      // Демо рөлден жіберілген хабарлама нақты оқушы/ата-анаға ЕШҚАШАН көрсетілмейді!
      if (n.demoOnly && isRealNonDemoUser) return false
      // Егер сынып хабарламасы болса және оқушы сыныптан шығарылған болса — жаңа сынып хабарламаларына қолжетімділік шектеледі
      if (actor.role === 'student' && n.classId && n.category !== 'grades' && !getActiveEnrollment(actor.id, n.classId)) {
        return false
      }
      // Егер ата-ана байланысы үзілсе — отбасылық/бала хабарламалары жабылады
      if (actor.role === 'parent' && n.category === 'grades') {
        const { verified } = getParentAccessSnapshot(actor.id)
        if (!verified.length) return false
      }
      if (category && category !== 'all' && n.category !== category) return false
      if (prefs.categories?.[n.category] === false && category === 'all') return false
      return true
    })
    .map(n => ({
      id: n.id,
      category: n.category,
      categoryLabel: NOTIF_CATEGORIES[n.category] || n.category,
      senderId: n.senderId,
      senderName: n.senderName,
      senderRole: n.senderRole,
      senderRoleLabel: SENDER_ROLE_KK[n.senderRole] || n.senderRole,
      title: n.title,
      preview: n.preview,
      href: n.href,
      targetType: n.targetType,
      targetId: n.targetId,
      createdAt: n.createdAt,
      read: !!n.readBy?.[actor.id],
      readAt: n.readBy?.[actor.id] || null,
    }))

  const unreadCount = items.filter(i => !i.read).length
  return { ok: true, unreadCount, items, prefs, categories: NOTIF_CATEGORIES }
}

export function markNotificationRead({ actor, id, all = false }) {
  if (!actor || !actor.id) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  const now = new Date().toISOString()
  let updated = 0
  for (const n of store.notifications) {
    if (!n.recipientIds.includes(actor.id)) continue
    if (all || n.id === id) {
      if (!n.readBy) n.readBy = {}
      if (!n.readBy[actor.id]) {
        n.readBy[actor.id] = now
        updated += 1
      }
    }
  }
  persist()
  return { ok: true, updated, ...listNotificationsForActor(actor) }
}

export function updateNotificationPrefs({ actor, categories, sound, motion }) {
  if (!actor || !actor.id) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  const cur = store.userPrefs[actor.id] || defaultPrefs()
  store.userPrefs[actor.id] = {
    categories: { ...cur.categories, ...(categories || {}) },
    sound: sound !== undefined ? !!sound : cur.sound,
    motion: motion !== undefined ? !!motion : cur.motion,
  }
  persist()
  return { ok: true, prefs: store.userPrefs[actor.id] }
}

// Хабарлама сілтемесін ашқанда серверде тексеру (өшірілген / мұрағатталған / қолжетімсіз)
export function resolveNotificationLink(actor, notificationId) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  const n = store.notifications.find(x => x.id === notificationId)
  if (!n || !n.recipientIds.includes(actor.id)) {
    return { ok: false, status: 'inaccessible', message: 'Бұл хабарлама жойылған немесе оған қолжетімділігіңіз жоқ.' }
  }
  if (n.targetType === 'assignment' && n.targetId) {
    const asg = store.managedAssignments.find(a => a.id === n.targetId)
    if (!asg) return { ok: false, status: 'deleted', message: 'Бұл тапсырма өшірілген.' }
    if (asg.status === 'archived') {
      return { ok: false, status: 'expired', message: 'Бұл тапсырма мұрағатталған немесе мерзімі аяқталған. Баға журналынан тарихын көре аласың.', fallbackHref: '#/journal' }
    }
    if (asg.status === 'draft' && actor.role === 'student') {
      return { ok: false, status: 'inaccessible', message: 'Бұл тапсырма әлі жарияланбаған.' }
    }
    if (actor.role === 'student' && !getActiveEnrollment(actor.id, asg.classId)) {
      return { ok: false, status: 'removed', message: 'Сен бұл сынып тізімінен шығарылғансың. Бұрынғы бағаларың сақталған — Баға журналынан қара.', fallbackHref: '#/journal' }
    }
  }
  return { ok: true, href: n.href || '#/home' }
}

// Хабарлама жіберу (Мұғалім / Ата-ана / Әкімші / Жүйе — серверде қатаң рұқсат пен модерация!)
export function sendScopedNotification({
  actor,
  category,
  title,
  preview,
  classId = '',
  recipientStudentId = '',
  scope = '',
  href = '#/lessons',
  targetType = 'notice',
  targetId = '',
  dedupeKey = '',
  demoOnly = true,
}) {
  if (!actor || !actor.role) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  if (!NOTIF_CATEGORIES[category]) throw err(400, 'INVALID_CATEGORY', 'Жарамды хабарлама санатын таңдаңыз.')

  const cleanTitle = String(title || '').trim().slice(0, 140)
  const cleanPreview = String(preview || '').trim().slice(0, 320)
  if (cleanTitle.length < 3 || cleanPreview.length < 4) {
    throw err(400, 'EMPTY_CONTENT', 'Хабарлама тақырыбы мен мәтінін толтырыңыз.')
  }
  if (SHAMING_RE.test(`${cleanTitle} ${cleanPreview}`)) {
    throw err(400, 'MODERATION_BLOCKED', 'Хабарламада сындарлы, құрметті тіл қолданыңыз (ұятқа қалдыратын сөздерге тыйым салынған).')
  }

  if (dedupeKey) {
    const existing = store.notifications.find(n => n.dedupeKey === dedupeKey)
    if (existing) return { ok: true, deduplicated: true, notification: existing }
  }

  let recipientIds = []
  let resolvedClassId = classId || null

  if (actor.role === 'teacher') {
    if (!['assignments', 'grades', 'praise', 'reminders', 'class_activity'].includes(category)) {
      throw err(403, 'FORBIDDEN_CATEGORY', 'Мұғалім бұл санатта хабарлама жібере алмайды.')
    }
    if (!classId || !teacherOwnsClass(actor, classId)) {
      throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Тек өзіңізге бекітілген сыныпқа ғана хабарлама жібере аласыз.')
    }
    const activeEnrs = store.enrollments.filter(e => e.classId === classId && e.status === 'active')
    if (recipientStudentId) {
      if (!activeEnrs.some(e => e.studentId === recipientStudentId)) {
        throw err(403, 'FORBIDDEN_RECIPIENT', 'Бұл оқушы таңдалған сыныптың белсенді тізімінде жоқ.')
      }
      recipientIds = [recipientStudentId]
    } else {
      recipientIds = activeEnrs.map(e => e.studentId)
    }
  } else if (actor.role === 'parent') {
    if (!['praise', 'reminders'].includes(category)) {
      throw err(403, 'FORBIDDEN_PARENT_CATEGORY', 'Ата-ана тек отбасылық мақтау немесе келісілген еске салу жібере алады.')
    }
    const { verified } = getParentAccessSnapshot(actor.id)
    if (!recipientStudentId || !verified.some(c => c.studentId === recipientStudentId)) {
      throw err(403, 'FORBIDDEN_PARENT_SCOPE', 'Тек өзіңізбен расталған балаңызға ғана хабарлама жібере аласыз.')
    }
    recipientIds = [recipientStudentId]
    resolvedClassId = null
  } else if (actor.role === 'admin') {
    if (scope === 'students') recipientIds = store.accounts.filter(a => a.role === 'student' && a.status === 'active').map(a => a.id)
    else if (scope === 'teachers') recipientIds = store.accounts.filter(a => a.role === 'teacher' && a.status === 'active').map(a => a.id)
    else if (scope === 'parents') recipientIds = store.accounts.filter(a => a.role === 'parent' && a.status === 'active').map(a => a.id)
    else if (recipientStudentId) recipientIds = [recipientStudentId]
    else recipientIds = store.accounts.filter(a => a.status === 'active').map(a => a.id)
  } else {
    throw err(403, 'FORBIDDEN_SENDER', 'Бұл рөлден жаппай хабарлама жіберуге болмайды.')
  }

  const n = {
    id: `ntf-${crypto.randomBytes(4).toString('hex')}`,
    category,
    senderId: actor.id,
    senderName: actor.name,
    senderRole: actor.role,
    recipientIds: [...new Set(recipientIds)],
    classId: resolvedClassId,
    title: cleanTitle,
    preview: cleanPreview,
    href,
    targetType,
    targetId,
    dedupeKey: dedupeKey || null,
    demoOnly: !!demoOnly,
    createdAt: new Date().toISOString(),
    readBy: {},
  }
  store.notifications.unshift(n)
  store.notifications = store.notifications.slice(0, 400)
  logAudit(actor, 'send_notification', n.id, `${category} → ${n.recipientIds.length} алушы`)
  persist()
  return { ok: true, notification: n }
}

// =========================================================================
// B) МҰҒАЛІМНІҢ СЫНЫПТЫ БАСҚАРУЫ (ROSTER MANAGEMENT)
// =========================================================================
export function getTeacherRoster(actor, { classId = 'cls-8a' } = {}) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Сынып тізімін тек мұғалім немесе әкімші басқара алады.')
  }
  const classes = AUTHORIZED_CLASSES.filter(c => teacherOwnsClass(actor, c.id))
  if (classId && classId !== 'all' && !teacherOwnsClass(actor, classId)) {
    throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сыныпқа қолжетімділігіңіз жоқ.')
  }
  const enrollments = store.enrollments.filter(e =>
    (classId === 'all' ? classes.some(c => c.id === e.classId) : e.classId === classId),
  )
  // Шақыруға болатын синтетикалық оқушылар
  const activeInCls = new Set(enrollments.filter(e => e.status !== 'removed').map(e => e.studentId))
  const eligibleCandidates = store.accounts.filter(a => a.role === 'student' && a.status === 'active' && !activeInCls.has(a.id))
  const openAssignmentsCount = store.managedAssignments.filter(a => a.classId === classId && a.status === 'published').length

  return {
    ok: true,
    classes: classes.map(c => ({ id: c.id, code: c.code, name: c.name, grade: c.grade })),
    enrollments,
    eligibleCandidates,
    openAssignmentsCount,
  }
}

export function inviteStudentToClass({ actor, classId, studentId }) {
  if (!actor || !teacherOwnsClass(actor, classId)) {
    throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сыныпқа оқушы шақыруға рұқсатыңыз жоқ.')
  }
  const stu = store.accounts.find(a => a.id === studentId && a.role === 'student' && a.status === 'active')
  if (!stu) throw err(404, 'STUDENT_NOT_FOUND', 'Сәйкес белсенді оқушы табылмады.')
  const cls = AUTHORIZED_CLASSES.find(c => c.id === classId)
  let enr = store.enrollments.find(e => e.classId === classId && e.studentId === studentId)
  const now = new Date().toISOString()
  if (enr) {
    if (enr.status === 'active') return { ok: true, alreadyActive: true, enrollment: enr }
    enr.status = 'pending'
    enr.removedAt = null
    enr.history.push({ action: 'reinvited', by: actor.name, at: now, note: 'Қайта шақырылды' })
  } else {
    enr = {
      id: `enr-${classId}-${studentId}`,
      classId,
      className: cls.name,
      studentId: stu.id,
      studentName: stu.name,
      status: 'pending',
      joinedAt: null,
      removedAt: null,
      history: [{ action: 'invited', by: actor.name, at: now, note: 'Сыныпқа шақыру жіберілді' }],
    }
    store.enrollments.push(enr)
  }
  logAudit(actor, 'roster_invite', enr.id, `${stu.name} → ${cls.name}`)
  persist()
  return { ok: true, enrollment: enr }
}

export function decideMembership({ actor, enrollmentId, decision }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) throw err(403, 'FORBIDDEN', 'Рұқсат жоқ.')
  const enr = store.enrollments.find(e => e.id === enrollmentId)
  if (!enr) throw err(404, 'ENROLLMENT_NOT_FOUND', 'Мүшелік жазбасы табылмады.')
  if (!teacherOwnsClass(actor, enr.classId)) throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сыныпқа рұқсат жоқ.')
  const now = new Date().toISOString()
  if (decision === 'accept') {
    enr.status = 'active'
    enr.joinedAt = now
    enr.removedAt = null
    enr.history.push({ action: 'accepted', by: actor.name, at: now, note: 'Сынып тізіміне қабылданды' })
    // Оқушыға сыныпқа қабылданғаны туралы хабарлама
    store.notifications.unshift({
      id: `ntf-${crypto.randomBytes(4).toString('hex')}`,
      category: 'class_activity',
      senderId: actor.id,
      senderName: actor.name,
      senderRole: actor.role,
      recipientIds: [enr.studentId],
      classId: enr.classId,
      title: `${enr.className}: сыныпқа қосылдың!`,
      preview: `${actor.name} сенің «${enr.className}» мүшелігіңді растады.`,
      href: '#/lessons',
      targetType: 'enrollment',
      targetId: enr.id,
      dedupeKey: `enr-acc-${enr.id}-${now.slice(0, 16)}`,
      demoOnly: true,
      createdAt: now,
      readBy: {},
    })
  } else {
    enr.status = 'removed'
    enr.removedAt = now
    enr.history.push({ action: 'declined', by: actor.name, at: now, note: 'Өтінім кері қайтарылды' })
  }
  logAudit(actor, `roster_${decision}`, enr.id, enr.studentName)
  persist()
  return { ok: true, enrollment: enr }
}

export function moveStudentClass({ actor, enrollmentId, targetClassId }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) throw err(403, 'FORBIDDEN', 'Рұқсат жоқ.')
  const enr = store.enrollments.find(e => e.id === enrollmentId)
  if (!enr) throw err(404, 'ENROLLMENT_NOT_FOUND', 'Жазба табылмады.')
  if (!teacherOwnsClass(actor, enr.classId) || !teacherOwnsClass(actor, targetClassId)) {
    throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Екі сыныпқа да рұқсатыңыз болуы тиіс.')
  }
  const targetCls = AUTHORIZED_CLASSES.find(c => c.id === targetClassId)
  const now = new Date().toISOString()
  const oldName = enr.className
  enr.classId = targetCls.id
  enr.className = targetCls.name
  enr.history.push({ action: 'moved', by: actor.name, at: now, note: `${oldName} → ${targetCls.name}` })
  logAudit(actor, 'roster_move', enr.id, `${enr.studentName}: ${oldName} → ${targetCls.name}`)
  persist()
  return { ok: true, enrollment: enr }
}

// Сынып тізімінен шығару — аккаунтты ӨШІРМЕЙДІ және бағалар тарихын САҚТАЙДЫ!
export function removeStudentFromClass({ actor, enrollmentId, reason = '', confirmed = false }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) throw err(403, 'FORBIDDEN', 'Рұқсат жоқ.')
  const enr = store.enrollments.find(e => e.id === enrollmentId)
  if (!enr) throw err(404, 'ENROLLMENT_NOT_FOUND', 'Жазба табылмады.')
  if (!teacherOwnsClass(actor, enr.classId)) throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сыныпқа рұқсат жоқ.')

  const openAssignments = store.managedAssignments.filter(a => a.classId === enr.classId && a.status === 'published').length
  if (openAssignments > 0 && !confirmed) {
    return {
      ok: false,
      needsConfirmation: true,
      warning: `Бұл сыныпта ${openAssignments} ашық тапсырма бар. Оқушыны шығару сыныпқа қолжетімділікті тоқтатады, бірақ аккаунтын өшірмейді және барлық баға тарихын сақтайды.`,
    }
  }
  const now = new Date().toISOString()
  enr.status = 'removed'
  enr.removedAt = now
  enr.history.push({
    action: 'removed_preserved_history',
    by: actor.name,
    at: now,
    note: String(reason || 'Сынып тізімінен шығарылды (тарихи бағалар сақталды)').slice(0, 200),
  })
  logAudit(actor, 'roster_remove', enr.id, `${enr.studentName} (${enr.className}) · аккаунт пен баға сақталды`)
  persist()
  return { ok: true, enrollment: enr, accountPreserved: true, academicHistoryPreserved: true }
}

// =========================================================================
// C) МҰҒАЛІМНІҢ ТАПСЫРМА БАСҚАРУЫ (ASSIGNMENT MANAGEMENT)
// =========================================================================
export function listManagedAssignments(actor, { classId = 'all' } = {}) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  if (actor.role === 'student') {
    // Оқушы ТЕК белсенді мүше болып тұрған сыныптарының ЖАРИЯЛАНҒАН тапсырмаларын ғана көреді (draft КӨРІНБЕЙДІ!)
    const myClasses = new Set(store.enrollments.filter(e => e.studentId === actor.id && e.status === 'active').map(e => e.classId))
    return {
      ok: true,
      assignments: store.managedAssignments.filter(a => a.status === 'published' && myClasses.has(a.classId)),
    }
  }
  if (actor.role === 'teacher' || actor.role === 'admin') {
    if (classId !== 'all' && !teacherOwnsClass(actor, classId)) {
      throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сынып тапсырмаларына рұқсатыңыз жоқ.')
    }
    return {
      ok: true,
      assignments: store.managedAssignments.filter(a =>
        (classId === 'all' ? teacherOwnsClass(actor, a.classId) : a.classId === classId),
      ),
    }
  }
  throw err(403, 'FORBIDDEN', 'Рұқсат жоқ.')
}

export function createManagedAssignment({
  actor,
  classId,
  lessonId = 'g8-for',
  title,
  instructions,
  dueAt,
  timezone = 'Asia/Almaty',
  allowResubmission = true,
  status = 'draft',
}) {
  if (!actor || !teacherOwnsClass(actor, classId)) {
    throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сыныпқа тапсырма құруға рұқсатыңыз жоқ.')
  }
  const plan = CLASS_PLANS[lessonId]
  if (!plan) throw err(404, 'LESSON_NOT_FOUND', 'ҚМЖ сабағы табылмады.')
  const cls = AUTHORIZED_CLASSES.find(c => c.id === classId)
  const now = new Date().toISOString()

  const asg = {
    id: `masg-${crypto.randomBytes(4).toString('hex')}`,
    classId: cls.id,
    className: cls.name,
    lessonId: plan.lessonId,
    lessonCode: plan.code,
    title: String(title || `${plan.topic} · практикалық тапсырма`).trim().slice(0, 140),
    instructions: String(instructions || plan.homework?.task || 'Сабақ тапсырмасын орындап жібер.').trim().slice(0, 600),
    objectiveCodes: [...plan.objectiveCodes],
    resourceFiles: [plan.textbook?.ref || '', `${plan.code} бейнесабақ (3 мин)`].filter(Boolean),
    dueAt: dueAt || new Date(Date.now() + 3 * 86400 * 1000).toISOString(),
    timezone,
    allowResubmission: !!allowResubmission,
    status: status === 'published' ? 'published' : 'draft',
    revision: 1,
    rubricRevision: 1,
    submissionsCount: 0,
    createdBy: actor.id,
    createdAt: now,
    revisionHistory: [{ revision: 1, at: now, by: actor.name, note: status === 'published' ? 'Жарияланды' : 'Жоба сақталды' }],
  }
  store.managedAssignments.unshift(asg)
  logAudit(actor, 'assignment_create', asg.id, `${asg.title} (${asg.status})`)

  if (asg.status === 'published') {
    sendScopedNotification({
      actor,
      category: 'assignments',
      classId: asg.classId,
      title: `Жаңа тапсырма: ${asg.title}`,
      preview: `${asg.lessonCode} · ОМ ${asg.objectiveCodes.join(', ')}. ${asg.instructions.slice(0, 120)}`,
      href: `#/lessons/${asg.lessonId}/class`,
      targetType: 'assignment',
      targetId: asg.id,
      dedupeKey: `asg-pub-${asg.id}-r1`,
    })
  }
  persist()
  return { ok: true, assignment: asg }
}

export function updateManagedAssignment({ actor, assignmentId, action = 'edit', title, instructions, dueAt, allowResubmission }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) throw err(403, 'FORBIDDEN', 'Рұқсат жоқ.')
  const asg = store.managedAssignments.find(a => a.id === assignmentId)
  if (!asg) throw err(404, 'ASSIGNMENT_NOT_FOUND', 'Тапсырма табылмады.')
  if (!teacherOwnsClass(actor, asg.classId)) throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сынып тапсырмасына рұқсат жоқ.')
  const now = new Date().toISOString()

  if (action === 'copy') {
    const copy = {
      ...structuredClone(asg),
      id: `masg-${crypto.randomBytes(4).toString('hex')}`,
      title: `${asg.title} (көшірме)`,
      status: 'draft',
      revision: 1,
      submissionsCount: 0,
      createdAt: now,
      revisionHistory: [{ revision: 1, at: now, by: actor.name, note: `${asg.id} көшірмесі` }],
    }
    store.managedAssignments.unshift(copy)
    persist()
    return { ok: true, assignment: copy }
  }

  if (action === 'publish') {
    asg.status = 'published'
    asg.revisionHistory.push({ revision: asg.revision, at: now, by: actor.name, note: 'Жарияланды' })
    sendScopedNotification({
      actor,
      category: 'assignments',
      classId: asg.classId,
      title: `Тапсырма жарияланды: ${asg.title}`,
      preview: `${asg.lessonCode} · Мерзімі жаңартылды. Сабақты ашып орында.`,
      href: `#/lessons/${asg.lessonId}/class`,
      targetType: 'assignment',
      targetId: asg.id,
      dedupeKey: `asg-pub-${asg.id}-r${asg.revision}`,
    })
  } else if (action === 'archive') {
    asg.status = 'archived'
    asg.revisionHistory.push({ revision: asg.revision, at: now, by: actor.name, note: 'Мұрағатталды' })
  } else if (action === 'restore') {
    asg.status = 'draft'
    asg.revisionHistory.push({ revision: asg.revision, at: now, by: actor.name, note: 'Жоба ретінде қалпына келтірілді' })
  } else {
    // Тапсырманы өзгерту: бұрынғы нұсқа сақталады, revision өседі, оқушылар хабарландырылады (тарихи баға ӨЗГЕРМЕЙДІ!)
    if (title) asg.title = String(title).trim().slice(0, 140)
    if (instructions) asg.instructions = String(instructions).trim().slice(0, 600)
    if (dueAt) asg.dueAt = dueAt
    if (allowResubmission !== undefined) asg.allowResubmission = !!allowResubmission
    asg.revision += 1
    asg.revisionHistory.push({
      revision: asg.revision,
      at: now,
      by: actor.name,
      note: 'Тапсырма жаңартылды (тарихи бағалар мен алдыңғы нұсқа сақталды)',
    })
    if (asg.status === 'published') {
      sendScopedNotification({
        actor,
        category: 'assignments',
        classId: asg.classId,
        title: `Тапсырма жаңартылды (рев. #${asg.revision}): ${asg.title}`,
        preview: 'Нұсқаулық немесе мерзімі нақтыланды. Бұрынғы бағалар сақталған.',
        href: `#/lessons/${asg.lessonId}/class`,
        targetType: 'assignment',
        targetId: asg.id,
        dedupeKey: `asg-rev-${asg.id}-r${asg.revision}`,
      })
    }
  }
  logAudit(actor, `assignment_${action}`, asg.id, `rev #${asg.revision}`)
  persist()
  return { ok: true, assignment: asg }
}

// =========================================================================
// D) ӘКІМШІНІҢ МЕКТЕПТІ БАСҚАРУЫ (ADMIN SCHOOL MANAGEMENT)
// =========================================================================
export function getAdminSchoolOverview(actor) {
  if (!actor || actor.role !== 'admin') {
    throw err(403, 'FORBIDDEN_ADMIN', 'Мектеп басқаруы тек мектеп әкімшісіне қолжетімді.')
  }
  return {
    ok: true,
    ownerBoundaryNotice: 'Мектеп әкімшісі аккаунттар, сыныптар, хабарландырулар мен аудитті басқарады; жоба иесінің API кілттері бөлек қорғалған.',
    accounts: store.accounts,
    announcements: store.announcements,
    enrollments: store.enrollments,
    auditLog: store.auditLog.slice(0, 50),
  }
}

export function createSchoolAccount({ actor, name, email, role = 'student', classId = '' }) {
  if (!actor || actor.role !== 'admin') throw err(403, 'FORBIDDEN_ADMIN', 'Тек әкімші аккаунт құра алады.')
  const cleanEmail = String(email || '').trim().toLowerCase()
  const cleanName = String(name || '').trim().slice(0, 80)
  if (!cleanName || !cleanEmail.includes('@')) throw err(400, 'INVALID_ACCOUNT', 'Аты-жөні мен жарамды email енгізіңіз.')
  if (!['student', 'teacher', 'parent'].includes(role)) throw err(400, 'INVALID_ROLE', 'Рөл student, teacher немесе parent болуы тиіс.')
  if (store.accounts.some(a => a.email === cleanEmail)) {
    throw err(409, 'DUPLICATE_EMAIL', 'Бұл email мекенжайы жүйеде тіркелген.')
  }
  const id = `${role === 'student' ? 'stu' : role === 'teacher' ? 'teacher' : 'parent'}-${crypto.randomBytes(3).toString('hex')}`
  const now = new Date().toISOString()
  const acc = { id, name: cleanName, email: cleanEmail, role, status: 'active', isDemo: true, createdAt: now }
  store.accounts.unshift(acc)
  if (role === 'student' && classId) {
    const cls = AUTHORIZED_CLASSES.find(c => c.id === classId)
    if (cls) {
      store.enrollments.push({
        id: `enr-${cls.id}-${id}`,
        classId: cls.id,
        className: cls.name,
        studentId: id,
        studentName: cleanName,
        status: 'active',
        joinedAt: now,
        removedAt: null,
        history: [{ action: 'enrolled_by_admin', by: actor.name, at: now, note: 'Әкімші тіркеді' }],
      })
    }
  }
  logAudit(actor, 'account_create', id, `${cleanName} (${role})`)
  persist()
  return { ok: true, account: acc }
}

export function setAccountStatus({ actor, accountId, status, reason = '' }) {
  if (!actor || actor.role !== 'admin') throw err(403, 'FORBIDDEN_ADMIN', 'Тек әкімші аккаунт күйін өзгерте алады.')
  if (!['active', 'suspended'].includes(status)) throw err(400, 'INVALID_STATUS', 'Күй active немесе suspended болуы тиіс.')
  const acc = store.accounts.find(a => a.id === accountId)
  if (!acc) throw err(404, 'ACCOUNT_NOT_FOUND', 'Аккаунт табылмады.')
  acc.status = status
  logAudit(actor, status === 'suspended' ? 'account_suspend' : 'account_reactivate', accountId, reason || acc.name)
  persist()
  return { ok: true, account: acc }
}

export function previewBulkImport({ actor, rows = [] }) {
  if (!actor || actor.role !== 'admin') throw err(403, 'FORBIDDEN_ADMIN', 'Тек әкімші импорт алдын ала қарауын орындай алады.')
  const seenEmails = new Set(store.accounts.map(a => a.email.toLowerCase()))
  const preview = (rows || []).slice(0, 100).map((r, idx) => {
    const email = String(r.email || '').trim().toLowerCase()
    const name = String(r.name || '').trim()
    const duplicate = !email || seenEmails.has(email)
    if (email) seenEmails.add(email)
    // Импорт файлындағы 'admin' сияқты рөл белгісін ешқашан соқыр сеніммен бермеу (әрқашан тек student/parent/teacher тексеріледі!)
    const requestedRole = String(r.role || 'student').toLowerCase()
    const assignedRole = ['student', 'teacher', 'parent'].includes(requestedRole) ? requestedRole : 'student'
    return {
      row: idx + 1,
      name,
      email,
      assignedRole,
      roleClamped: requestedRole !== assignedRole,
      duplicate,
      valid: !!name && email.includes('@') && !duplicate,
    }
  })
  return { ok: true, total: preview.length, validCount: preview.filter(p => p.valid).length, duplicateCount: preview.filter(p => p.duplicate).length, preview }
}

export function manageSchoolAnnouncement({ actor, id = '', action = 'create', title = '', body = '', scope = 'all', status = 'draft', scheduledFor = null }) {
  if (!actor || actor.role !== 'admin') throw err(403, 'FORBIDDEN_ADMIN', 'Мектеп хабарландыруын тек әкімші басқара алады.')
  const now = new Date().toISOString()

  if (action === 'create') {
    const ann = {
      id: `ann-${crypto.randomBytes(4).toString('hex')}`,
      title: String(title || '').trim().slice(0, 140),
      body: String(body || '').trim().slice(0, 400),
      scope: ['all', 'students', 'teachers', 'parents'].includes(scope) ? scope : 'all',
      status: ['draft', 'scheduled', 'published'].includes(status) ? status : 'draft',
      scheduledFor: scheduledFor || null,
      createdBy: actor.id,
      createdByName: actor.name,
      createdAt: now,
      updatedAt: now,
    }
    if (ann.title.length < 3 || ann.body.length < 4) throw err(400, 'EMPTY_ANNOUNCEMENT', 'Тақырып пен мәтінді толтырыңыз.')
    store.announcements.unshift(ann)
    if (ann.status === 'published') {
      sendScopedNotification({
        actor,
        category: 'administration',
        scope: ann.scope,
        title: ann.title,
        preview: ann.body,
        href: '#/lessons',
        targetType: 'announcement',
        targetId: ann.id,
        dedupeKey: `ann-pub-${ann.id}`,
      })
    }
    logAudit(actor, 'announcement_create', ann.id, `${ann.status} (${ann.scope})`)
    persist()
    return { ok: true, announcement: ann }
  }

  const ann = store.announcements.find(a => a.id === id)
  if (!ann) throw err(404, 'ANNOUNCEMENT_NOT_FOUND', 'Хабарландыру табылмады.')
  if (action === 'publish') {
    ann.status = 'published'
    ann.updatedAt = now
    sendScopedNotification({
      actor,
      category: 'administration',
      scope: ann.scope,
      title: ann.title,
      preview: ann.body,
      href: '#/lessons',
      targetType: 'announcement',
      targetId: ann.id,
      dedupeKey: `ann-pub-${ann.id}`,
    })
  } else if (action === 'archive') {
    ann.status = 'archived'
    ann.updatedAt = now
  }
  logAudit(actor, `announcement_${action}`, ann.id, ann.title)
  persist()
  return { ok: true, announcement: ann }
}

export function _resetSchoolHubForTests() {
  store = createInitialStore()
  persist()
  return store
}
