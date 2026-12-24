// 06-кезең: Тірі сынып сессиялары, QR-шақыру, серверлік авторландыру және ревизия синхрондауы.
// Күй өтулері: draft → waiting → active ↔ paused → ended
// QR және сілтемеде ЕШҚАШАН құпиясөз, токен немесе оқушы дерегі болмайды.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { CLASS_PLANS, SHARED_STAGES_META } from '../src/lesson/classPlans.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const STORE_FILE = path.join(DATA_DIR, 'live-sessions.json')

const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const genCode = () => Array.from({ length: 6 }, () => CODE_ABC[crypto.randomInt(CODE_ABC.length)]).join('')

const err = (status, code, message) => Object.assign(new Error(message), { status, code })

// Авторизацияланған синтетикалық мектеп сыныптары (06-кезең: нақты оқушы дерегі ЖОҚ)
export const AUTHORIZED_CLASSES = [
  {
    id: 'cls-2a', code: '2А', name: '2 «А» сыныбы', grade: 2,
    teacherIds: ['teacher-gulnaz', 'demo-teacher', 'admin'],
    roster: [
      { id: 'stu-aisulu', name: 'Айсұлу Бекжан', role: 'student' },
      { id: 'stu-alikhan', name: 'Әлихан Марат', role: 'student' },
      { id: 'stu-diana', name: 'Диана Нұрлан', role: 'student' },
    ],
  },
  {
    id: 'cls-3a', code: '3Ә', name: '3 «Ә» сыныбы', grade: 3,
    teacherIds: ['teacher-gulnaz', 'demo-teacher', 'admin'],
    roster: [
      { id: 'stu-aisulu', name: 'Айсұлу Бекжан', role: 'student' },
      { id: 'stu-erasyl', name: 'Ерасыл Самат', role: 'student' },
      { id: 'stu-madina', name: 'Мадина Қанат', role: 'student' },
    ],
  },
  {
    id: 'cls-6b', code: '6Б', name: '6 «Б» сыныбы', grade: 6,
    teacherIds: ['teacher-gulnaz', 'demo-teacher', 'admin'],
    roster: [
      { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' },
      { id: 'stu-miras', name: 'Мирас Әбіл', role: 'student' },
      { id: 'stu-aru', name: 'Аружан Серік', role: 'student' },
    ],
  },
  {
    id: 'cls-8a', code: '8А', name: '8 «А» сыныбы', grade: 8,
    teacherIds: ['teacher-gulnaz', 'demo-teacher', 'admin'],
    roster: [
      { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' },
      { id: 'stu-sanzhar', name: 'Санжар Төлеген', role: 'student' },
      { id: 'stu-aruzhan', name: 'Аружан Қайрат', role: 'student' },
      { id: 'stu-daniyar', name: 'Данияр Әлібек', role: 'student' },
    ],
  },
  {
    id: 'cls-10a', code: '10А', name: '10 «А» сыныбы', grade: 10,
    teacherIds: ['teacher-gulnaz', 'demo-teacher', 'admin'],
    roster: [
      { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' },
      { id: 'stu-timur', name: 'Тимур Қуат', role: 'student' },
      { id: 'stu-dana', name: 'Дана Ерлан', role: 'student' },
    ],
  },
  {
    id: 'cls-11a', code: '11А', name: '11 «А» сыныбы', grade: 11,
    teacherIds: ['teacher-gulnaz', 'demo-teacher', 'admin'],
    roster: [
      { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' },
      { id: 'stu-bekzat', name: 'Бекзат Ғалым', role: 'student' },
      { id: 'stu-kamila', name: 'Камила Асқар', role: 'student' },
    ],
  },
  // Бөгде сынып (басқа мұғалімге тиесілі — 403 қолжетімділік шектеуін тексеру үшін)
  {
    id: 'cls-9v-other', code: '9В', name: '9 «В» сыныбы (басқа мұғалім)', grade: 9,
    teacherIds: ['teacher-other'],
    roster: [
      { id: 'stu-outsider', name: 'Нұрбол Бөгде', role: 'student' },
    ],
  },
]

function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
    if (raw && typeof raw === 'object' && raw.sessions) return raw
  } catch { /* жаңа қойма */ }
  return { sessions: {}, codeIndex: {}, revokedIndex: {}, notifications: [] }
}

const store = loadStore()

function persist() {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2))
  } catch { /* тест ортасында өткізіп жіберу */ }
}

function getClassById(classId) {
  return AUTHORIZED_CLASSES.find(c => c.id === classId || c.code === classId) || null
}

function isTeacherOf(actor, cls) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) return false
  if (actor.role === 'admin') return true
  if (cls.teacherIds.includes(actor.id)) return true
  // Тіркелген мұғалім демо сыныптарды (cls-9v-other басқасын) жүргізе алады
  if (actor.role === 'teacher' && cls.teacherIds.includes('demo-teacher')) return true
  return false
}

function isStudentEligible(actor, cls) {
  if (!actor || actor.role !== 'student') return false
  if (cls.roster.some(r => r.id === actor.id)) return true
  // Тіркелген нақты оқушы сынып кодымен сәйкес болса (бөгде емес)
  if (actor.classId && (actor.classId === cls.id || actor.classId === cls.code)) return true
  return false
}

function addNotification(type, payload) {
  store.notifications.push({
    id: crypto.randomUUID(),
    type,
    at: Date.now(),
    ...payload,
  })
  store.notifications = store.notifications.slice(-200)
}

function computeRosterView(session, now = Date.now()) {
  const cls = getClassById(session.classId)
  const baseRoster = cls ? cls.roster : []
  const byId = new Map()
  for (const r of baseRoster) {
    byId.set(r.id, {
      userId: r.id,
      name: r.name,
      status: 'not_joined',
      joinedAt: null,
      lastSyncedAt: null,
      lateArrival: false,
      deviceCount: 0,
      submitted: false,
      submissionAt: null,
      quizPoints: null,
      practicePoints: null,
    })
  }
  for (const [uid, att] of Object.entries(session.attendees || {})) {
    const existing = byId.get(uid) || { userId: uid, name: att.name }
    const ageMs = att.lastSyncedAt ? now - att.lastSyncedAt : Infinity
    const connected = ageMs <= 25000 // 25 секундтан асса — байланыс үзілді
    const sub = session.submissions?.[uid] || null
    byId.set(uid, {
      ...existing,
      name: att.name || existing.name,
      status: connected ? 'connected' : 'disconnected',
      joinedAt: att.joinedAt,
      lastSyncedAt: att.lastSyncedAt,
      syncDelayedSec: !connected && att.lastSyncedAt ? Math.round(ageMs / 1000) : 0,
      lateArrival: !!att.lateArrival,
      deviceCount: (att.devices || []).length || 1,
      submitted: !!sub,
      submissionAt: sub?.submittedAt || null,
      quizPoints: sub?.quizPoints ?? null,
      practicePoints: sub?.practicePoints ?? null,
    })
  }
  return [...byId.values()]
}

function makeCatchUpSummary(session) {
  const plan = CLASS_PLANS[session.lessonId]
  if (!plan || session.stageIdx <= 0) return null
  const passed = plan.stages.slice(0, session.stageIdx).map(s => `${s.startMin}–${s.endMin} мин: ${s.label}`)
  const cur = plan.stages[session.stageIdx]
  return {
    missedCount: passed.length,
    passedStages: passed.slice(-3),
    currentLabel: cur ? `${cur.startMin}–${cur.endMin} мин · ${cur.label}` : '',
    tip: `Сен сабаққа ${session.stageIdx + 1}-кезеңнен қосылдың. Қазіргі тапсырманы орындай бер — алдыңғы кезеңдерді кейін де көре аласың.`,
  }
}

export function listTeacherClasses(actor) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Бұл бөлім тек мұғалімдер мен әкімшілерге арналған.')
  }
  return AUTHORIZED_CLASSES.filter(c => isTeacherOf(actor, c)).map(c => ({
    id: c.id, code: c.code, name: c.name, grade: c.grade, studentCount: c.roster.length, roster: c.roster,
  }))
}

export function createLiveSession({ actor, classId, lessonId, initialStatus = 'waiting', allowRecap = true }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Сабақты тек мұғалім бастай алады.')
  }
  const cls = getClassById(classId)
  if (!cls) throw err(404, 'CLASS_NOT_FOUND', 'Таңдалған сынып табылмады.')
  if (!isTeacherOf(actor, cls)) {
    throw err(403, 'CLASS_FORBIDDEN', 'Бұл сыныпқа сабақ бастауға рұқсатың жоқ.')
  }
  const plan = CLASS_PLANS[lessonId]
  if (!plan) throw err(404, 'LESSON_NOT_FOUND', 'Сабақ жоспары табылмады.')

  const allowedInit = ['draft', 'waiting', 'active'].includes(initialStatus) ? initialStatus : 'waiting'
  let joinCode = genCode()
  while (store.codeIndex[joinCode] || store.revokedIndex[joinCode]) joinCode = genCode()

  const now = Date.now()
  const sessionId = `LS-${genCode()}`
  const session = {
    id: sessionId,
    classId: cls.id,
    classCode: cls.code,
    className: cls.name,
    grade: cls.grade,
    lessonId: plan.lessonId,
    lessonCode: plan.code,
    lessonTitle: plan.topic,
    teacherId: actor.id,
    teacherName: actor.name || 'Мұғалім',
    status: allowedInit, // draft | waiting | active | paused | ended
    stageIdx: 0,
    totalStages: SHARED_STAGES_META.length,
    joinCode,
    revokedCodes: [],
    allowRecap: !!allowRecap,
    revision: 1,
    createdAt: now,
    startedAt: allowedInit === 'active' ? now : null,
    endedAt: null,
    updatedAt: now,
    attendees: {},
    submissions: {}, // userId -> authoritative live submission
    submissionKeys: {}, // idempotencyKey -> submission snapshot
    scoringAudit: [],
  }

  store.sessions[sessionId] = session
  store.codeIndex[joinCode] = sessionId
  addNotification('session_started', {
    sessionId, classId: cls.id, className: cls.name, lessonId: plan.lessonId, lessonTitle: plan.topic,
  })
  persist()
  return formatSessionForRole(session, actor)
}

export function listLiveSessions(actor) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен аккаунтқа кіріңіз.')
  const all = Object.values(store.sessions).sort((a, b) => b.createdAt - a.createdAt)
  if (['teacher', 'admin'].includes(actor.role)) {
    const owned = all.filter(s => {
      const cls = getClassById(s.classId)
      return cls ? isTeacherOf(actor, cls) : s.teacherId === actor.id
    })
    return owned.map(s => formatSessionForRole(s, actor))
  }
  // Оқушы тек өзі тиесілі сыныптың белсенді немесе күту режиміндегі сабақтарын көреді
  return all
    .filter(s => {
      if (!['waiting', 'active', 'paused'].includes(s.status) && !(s.status === 'ended' && s.allowRecap)) return false
      const cls = getClassById(s.classId)
      return cls && isStudentEligible(actor, cls)
    })
    .map(s => formatSessionForRole(s, actor))
}

// Жеңіл шақыру тексерісі — оқушы дерегі мен құпиясөз МҮЛДЕМ берілмейді!
export function lookupInviteCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase()
  if (!code || code.length < 4) throw err(400, 'INVALID_CODE', 'Шақыру коды 6 таңбадан тұруы керек.')
  if (store.revokedIndex[code]) {
    throw err(410, 'CODE_ROTATED', 'Бұл шақыру коды жаңартылды. Тақтадағы жаңа QR немесе кодты пайдалан.')
  }
  const sid = store.codeIndex[code]
  if (!sid || !store.sessions[sid]) {
    throw err(404, 'INVALID_CODE', 'Мұндай сабақ коды табылмады. Кодты тексеріп қайта енгіз.')
  }
  const s = store.sessions[sid]
  return {
    ok: true,
    sessionId: s.id,
    code: s.joinCode,
    className: s.className,
    lessonId: s.lessonId,
    lessonCode: s.lessonCode,
    lessonTitle: s.lessonTitle,
    status: s.status,
    allowRecap: s.allowRecap,
    requiresAuth: true,
  }
}

export function joinLiveSession({ actor, code, sessionId, deviceId = 'web' }) {
  if (!actor || !actor.id) {
    throw err(401, 'UNAUTHENTICATED', 'Тірі сабаққа қосылу үшін алдымен аккаунтыңа кір.')
  }
  const cleanCode = String(code || '').trim().toUpperCase()
  let sid = sessionId
  if (cleanCode) {
    if (store.revokedIndex[cleanCode]) {
      // Егер оқушы бұрын осы сессияға тіркеліп қойған болса, ескі код арқылы да қайта оралса — жаңа код ескертіледі
      throw err(410, 'CODE_ROTATED', 'Бұл шақыру коды жаңартылды. Тақтадағы жаңа QR немесе кодты енгіз.')
    }
    sid = store.codeIndex[cleanCode]
  }
  const s = sid && store.sessions[sid]
  if (!s) throw err(404, 'INVALID_CODE', 'Сабақ сессиясы немесе шақыру коды табылмады.')

  // Мұғалім өз сессиясын көре алады
  const cls = getClassById(s.classId)
  if (['teacher', 'admin'].includes(actor.role)) {
    if (!cls || !isTeacherOf(actor, cls)) throw err(403, 'CLASS_FORBIDDEN', 'Бұл сыныпқа кіруге рұқсатың жоқ.')
    return formatSessionForRole(s, actor)
  }

  // Оқушы сынып мүшесі екенін серверде тексеру
  if (!cls || !isStudentEligible(actor, cls)) {
    throw err(403, 'NOT_IN_CLASS', `Кіру шектелген: сен «${s.className}» тізімінде жоқсың. Мұғалімнен дұрыс сынып кодын сұра.`)
  }
  if (s.status === 'draft') {
    throw err(409, 'SESSION_DRAFT', 'Мұғалім бұл сабақты әлі ашқан жоқ. Сәл күте тұр.')
  }
  if (s.status === 'ended' && !s.allowRecap) {
    throw err(409, 'SESSION_ENDED', 'Бұл тірі сабақ аяқталды. Қайталау материалы ашық емес.')
  }

  const now = Date.now()
  const prev = s.attendees[actor.id]
  const isLate = !prev && (s.status === 'active' && s.stageIdx > 0)
  const devSet = new Set(prev?.devices || [])
  devSet.add(String(deviceId || 'web').slice(0, 40))

  s.attendees[actor.id] = {
    userId: actor.id,
    name: actor.name || prev?.name || 'Оқушы',
    joinedAt: prev?.joinedAt || now,
    lastSyncedAt: now,
    lateArrival: prev ? prev.lateArrival : isLate,
    devices: [...devSet].slice(-5),
  }
  s.updatedAt = now
  persist()

  return {
    ...formatSessionForRole(s, actor),
    lateArrival: s.attendees[actor.id].lateArrival,
    catchUp: s.attendees[actor.id].lateArrival ? makeCatchUpSummary(s) : null,
  }
}

export function getLiveState({ actor, sessionId, deviceId = 'web' }) {
  if (!actor || !actor.id) throw err(401, 'UNAUTHENTICATED', 'Алдымен аккаунтқа кір.')
  const s = store.sessions[sessionId] || store.sessions[store.codeIndex[String(sessionId || '').toUpperCase()]]
  if (!s) throw err(404, 'NOT_FOUND', 'Сабақ сессиясы табылмады.')

  const cls = getClassById(s.classId)
  const isTeacher = cls && isTeacherOf(actor, cls)
  if (!isTeacher) {
    if (!cls || !isStudentEligible(actor, cls)) {
      throw err(403, 'NOT_IN_CLASS', 'Бұл сабаққа қолжетімің жоқ.')
    }
    // Автоматты жүрек соғысы (heartbeat) — бір оқушыға 1 ғана тізім жолы!
    const now = Date.now()
    const prev = s.attendees[actor.id]
    const devSet = new Set(prev?.devices || [])
    devSet.add(String(deviceId || 'web').slice(0, 40))
    s.attendees[actor.id] = {
      userId: actor.id,
      name: actor.name || prev?.name || 'Оқушы',
      joinedAt: prev?.joinedAt || now,
      lastSyncedAt: now,
      lateArrival: prev ? prev.lateArrival : (s.status === 'active' && s.stageIdx > 0),
      devices: [...devSet].slice(-5),
    }
    persist()
  }

  return formatSessionForRole(s, actor)
}

export function controlLiveSession({ actor, sessionId, action, stageIdx, allowRecap }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Сабақты тек мұғалім басқара алады.')
  }
  const s = store.sessions[sessionId]
  if (!s) throw err(404, 'NOT_FOUND', 'Сабақ сессиясы табылмады.')
  const cls = getClassById(s.classId)
  if (!cls || !isTeacherOf(actor, cls)) {
    throw err(403, 'CLASS_FORBIDDEN', 'Бұл сыныпты басқаруға рұқсатың жоқ.')
  }

  const now = Date.now()
  if (action === 'open_waiting') {
    if (s.status !== 'draft') throw err(409, 'BAD_TRANSITION', 'Күту режиміне тек жоба (draft) күйінен өтуге болады.')
    s.status = 'waiting'
  } else if (action === 'start') {
    if (!['draft', 'waiting', 'paused'].includes(s.status)) {
      throw err(409, 'BAD_TRANSITION', 'Сабақты тек күту немесе кідіріс күйінен бастауға болады.')
    }
    s.status = 'active'
    if (!s.startedAt) s.startedAt = now
  } else if (action === 'pause') {
    if (s.status !== 'active') throw err(409, 'BAD_TRANSITION', 'Тек белсенді сабақты кідіртуге болады.')
    s.status = 'paused'
  } else if (action === 'resume') {
    if (s.status !== 'paused') throw err(409, 'BAD_TRANSITION', 'Тек кідіртілген сабақты жалғастыруға болады.')
    s.status = 'active'
  } else if (action === 'advance') {
    if (!['waiting', 'active', 'paused'].includes(s.status)) throw err(409, 'BAD_TRANSITION', 'Аяқталған сабақта кезең ауыстырылмайды.')
    if (s.status === 'waiting') { s.status = 'active'; if (!s.startedAt) s.startedAt = now }
    s.stageIdx = Math.min(s.totalStages - 1, s.stageIdx + 1)
  } else if (action === 'prev') {
    if (!['active', 'paused'].includes(s.status)) throw err(409, 'BAD_TRANSITION', 'Артқа өту тек белсенді сабақта мүмкін.')
    s.stageIdx = Math.max(0, s.stageIdx - 1)
  } else if (action === 'goto') {
    if (!['waiting', 'active', 'paused'].includes(s.status)) throw err(409, 'BAD_TRANSITION', 'Аяқталған сабақта кезең ауыстырылмайды.')
    const idx = Number(stageIdx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= s.totalStages) throw err(400, 'BAD_STAGE', 'Жарамсыз кезең нөмірі.')
    if (s.status === 'waiting') { s.status = 'active'; if (!s.startedAt) s.startedAt = now }
    s.stageIdx = idx
  } else if (action === 'finish') {
    if (s.status === 'ended') return formatSessionForRole(s, actor)
    s.status = 'ended'
    s.endedAt = now
    addNotification('session_finished', {
      sessionId: s.id, classId: s.classId, className: s.className, lessonTitle: s.lessonTitle,
      submittedCount: Object.keys(s.submissions || {}).length,
    })
  } else if (action === 'rotate') {
    if (s.status === 'ended') throw err(409, 'SESSION_ENDED', 'Аяқталған сабақтың коды жаңартылмайды.')
    const oldCode = s.joinCode
    let newCode = genCode()
    while (store.codeIndex[newCode] || store.revokedIndex[newCode] || newCode === oldCode) newCode = genCode()
    delete store.codeIndex[oldCode]
    store.revokedIndex[oldCode] = s.id
    s.revokedCodes.push(oldCode)
    s.joinCode = newCode
    store.codeIndex[newCode] = s.id
    addNotification('code_rotated', { sessionId: s.id, classId: s.classId })
  } else if (action === 'set_recap') {
    s.allowRecap = !!allowRecap
  } else {
    throw err(400, 'UNKNOWN_ACTION', `Белгісіз әрекет: ${action}`)
  }

  s.revision += 1
  s.updatedAt = now
  persist()
  return formatSessionForRole(s, actor)
}

export function submitLiveWork({ actor, sessionId, clientSubmissionKey, payload = {}, mode = 'live' }) {
  if (!actor || actor.role !== 'student') {
    throw err(403, 'FORBIDDEN', 'Жұмысты тек оқушы аккаунты тапсыра алады.')
  }
  const s = store.sessions[sessionId]
  if (!s) throw err(404, 'NOT_FOUND', 'Сабақ сессиясы табылмады.')
  const cls = getClassById(s.classId)
  if (!cls || !isStudentEligible(actor, cls)) {
    throw err(403, 'NOT_IN_CLASS', 'Сен бұл сыныптың тізімінде жоқсың.')
  }

  // Аяқталған сессиядағы қайта жаттығу тарихи бағаны ӨШІРМЕЙДІ!
  if (s.status === 'ended' || mode === 'practice') {
    return {
      ok: true,
      practiceOnly: true,
      preservedHistoricalGrade: !!s.submissions[actor.id],
      serverTime: Date.now(),
      revision: s.revision,
      message: 'Сабақ аяқталғандықтан бұл әрекет тек жаттығу ретінде есептелді — тарихи баға сақталды.',
    }
  }
  if (!['waiting', 'active', 'paused'].includes(s.status)) {
    throw err(409, 'SESSION_CLOSED', 'Сабақ тапсыруға жабық.')
  }

  // Идемпотенттілік: қайта жіберу, refresh немесе 2 құрылғы қайталанбауы керек!
  const idemKey = clientSubmissionKey ? `${actor.id}::${String(clientSubmissionKey).slice(0, 80)}` : null
  if (idemKey && s.submissionKeys[idemKey]) {
    return {
      ok: true,
      idempotent: true,
      submission: s.submissionKeys[idemKey],
      serverTime: Date.now(),
      revision: s.revision,
    }
  }

  // Серверлік академиялық балл есебі (клиенттен келген дайын балға сенбейміз — нақты жауаптардан есептейміз!)
  const plan = CLASS_PLANS[s.lessonId]
  const quizAnswers = payload.quizAnswers || {}
  let quizPoints = 0
  for (const item of plan?.quiz || []) {
    if (quizAnswers[item.id] === item.correct) quizPoints++
  }
  const rubric = payload.rubricScores || {}
  const practicePoints = ['r1', 'r2', 'r3'].reduce((acc, k) => acc + (rubric[k] ? 1 : 0), 0)

  const now = Date.now()
  const rec = {
    userId: actor.id,
    name: actor.name || 'Оқушы',
    submittedAt: now,
    stageIdx: Number(payload.stageIdx ?? s.stageIdx),
    quizAnswers,
    quizPoints,
    quizMax: (plan?.quiz || []).length || 4,
    rubricScores: { r1: rubric.r1 ? 1 : 0, r2: rubric.r2 ? 1 : 0, r3: rubric.r3 ? 1 : 0 },
    practicePoints,
    practiceMax: 3,
    totalPoints: quizPoints + practicePoints,
    totalMax: ((plan?.quiz || []).length || 4) + 3,
    practiceNote: String(payload.practiceNote || '').slice(0, 500),
    pyCode: String(payload.pyCode || '').slice(0, 2000),
    homeworkSubmitted: !!payload.homeworkSubmitted,
    traffic: String(payload.traffic || ''),
    lessonStars: Number(payload.lessonStars || 0),
    channel: 'live_class', // демо мен жеке жаттығудан бөлек!
  }

  s.submissions[actor.id] = rec
  if (idemKey) s.submissionKeys[idemKey] = rec
  // Қатысушыны да жаңарту
  const prevAtt = s.attendees[actor.id]
  s.attendees[actor.id] = {
    userId: actor.id,
    name: actor.name || prevAtt?.name || 'Оқушы',
    joinedAt: prevAtt?.joinedAt || now,
    lastSyncedAt: now,
    lateArrival: !!prevAtt?.lateArrival,
    devices: prevAtt?.devices || ['web'],
  }
  s.updatedAt = now
  persist()

  return {
    ok: true,
    idempotent: false,
    submission: rec,
    serverTime: now,
    revision: s.revision,
  }
}

export function recordScoringCorrection({ actor, sessionId, studentId, field, newValue, reason }) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Түзетуді тек мұғалім енгізе алады.')
  }
  const s = store.sessions[sessionId]
  if (!s) throw err(404, 'NOT_FOUND', 'Сессия табылмады.')
  const cls = getClassById(s.classId)
  if (!cls || !isTeacherOf(actor, cls)) throw err(403, 'CLASS_FORBIDDEN', 'Рұқсат жоқ.')
  const sub = s.submissions[studentId]
  if (!sub) throw err(404, 'SUBMISSION_NOT_FOUND', 'Оқушының тапсырған жұмысы табылмады.')
  if (!reason || String(reason).trim().length < 3) {
    throw err(400, 'REASON_REQUIRED', 'Түзету себебін міндетті түрде көрсет.')
  }

  const oldVal = sub[field]
  sub[field] = newValue
  if (field === 'quizPoints' || field === 'practicePoints') {
    sub.totalPoints = Number(sub.quizPoints || 0) + Number(sub.practicePoints || 0)
  }
  const entry = {
    id: crypto.randomUUID(),
    at: Date.now(),
    actorId: actor.id,
    actorName: actor.name || 'Мұғалім',
    studentId,
    field,
    oldVal,
    newVal: newValue,
    reason: String(reason).trim().slice(0, 240),
  }
  s.scoringAudit.push(entry)
  s.revision += 1
  s.updatedAt = Date.now()
  persist()
  return { ok: true, entry, submission: sub, revision: s.revision }
}

function formatSessionForRole(session, actor) {
  const now = Date.now()
  const cls = getClassById(session.classId)
  const isTeacher = actor && cls && isTeacherOf(actor, cls)
  const plan = CLASS_PLANS[session.lessonId]
  const curStage = plan?.stages?.[session.stageIdx] || SHARED_STAGES_META[session.stageIdx] || SHARED_STAGES_META[0]

  const base = {
    id: session.id,
    classId: session.classId,
    classCode: session.classCode,
    className: session.className,
    grade: session.grade,
    lessonId: session.lessonId,
    lessonCode: session.lessonCode,
    lessonTitle: session.lessonTitle,
    teacherName: session.teacherName,
    status: session.status,
    stageIdx: session.stageIdx,
    totalStages: session.totalStages,
    currentStage: {
      idx: session.stageIdx,
      id: curStage.id,
      label: curStage.label,
      startMin: curStage.startMin,
      endMin: curStage.endMin,
      owner: curStage.owner,
      learnerPrompt: curStage.learnerPrompt || '',
    },
    joinCode: session.joinCode,
    allowRecap: session.allowRecap,
    revision: session.revision,
    serverTime: now,
    createdAt: session.createdAt,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
  }

  if (isTeacher) {
    const roster = computeRosterView(session, now)
    return {
      ...base,
      roleView: 'teacher',
      roster,
      attendance: {
        total: roster.length,
        connected: roster.filter(r => r.status === 'connected').length,
        disconnected: roster.filter(r => r.status === 'disconnected').length,
        notJoined: roster.filter(r => r.status === 'not_joined').length,
        submitted: roster.filter(r => r.submitted).length,
      },
      submissions: Object.values(session.submissions || {}),
      scoringAudit: session.scoringAudit || [],
      revokedCodeCount: (session.revokedCodes || []).length,
    }
  }

  const myAtt = session.attendees?.[actor?.id] || null
  const mySub = session.submissions?.[actor?.id] || null
  return {
    ...base,
    roleView: 'student',
    myAttendance: myAtt ? { joinedAt: myAtt.joinedAt, lastSyncedAt: myAtt.lastSyncedAt, lateArrival: myAtt.lateArrival } : null,
    mySubmission: mySub,
    catchUp: myAtt?.lateArrival ? makeCatchUpSummary(session) : null,
  }
}

export function getLiveNotifications() {
  return store.notifications.slice(-50)
}

export function _resetLiveStoreForTests() {
  store.sessions = {}
  store.codeIndex = {}
  store.revokedIndex = {}
  store.notifications = []
}
