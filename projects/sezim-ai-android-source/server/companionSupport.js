// 09-кезең: Ayala көмекшісі, 5 қолдау қызметі, сабақ басы/соңы көңіл күй тексерісі,
// бейтарап жұптық шақыру және сенімді ересекке арналған оқшауланған қолдау сұрауы.
// МАҢЫЗДЫ ЕРЕЖЕЛЕР:
// - Көңіл күй, сергіту үзілісі, көмекші чаты және қолдау сұрауы академиялық бағаға ЕШҚАШАН әсер етпейді.
// - Сыныптың анонимді көңіл күй жиынтығы әр терезеде (0–3 мин және 39–43 мин) кемінде 5 жауаптан кейін ғана ашылады.
// - Сенімді ересекке жіберілген сұрау тек таңдалған рөлге (және оқушының өзіне) ғана көрінеді; басқа панельдерде ЖАСЫРЫЛАДЫ.
// - Жұптық шақыру әрдайым бейтарап мәтінде болады (оқушының неліктен көмек сұрағаны серіктесіне айтылмайды).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { CLASS_PLANS } from '../src/lesson/classPlans.js'
import { AUTHORIZED_CLASSES } from './liveSessions.js'
import { getParentAccessSnapshot } from './gradeJournal.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const STORE_FILE = path.join(DATA_DIR, 'companion-support.json')

const MIN_WELLBEING_AGG = 5
const err = (status, code, message) => Object.assign(new Error(message), { status, code })

export const SUPPORT_RECIPIENTS = [
  { id: 'teacher-gulnaz', role: 'teacher', label: 'Пән мұғалімі · Гүлназ Серік', availability: 'Сабақ уақытында және мектеп күндері 08:30–17:30' },
  { id: 'counselor-aigul', role: 'counselor', label: 'Мектеп психологы · Айгүл Маратқызы', availability: 'Дс–Жм 09:00–17:00 · құпия кеңес' },
  { id: 'parent-gulmira', role: 'parent', label: 'Ата-ана / Заңды өкіл', availability: 'Отбасылық қолдау (расталған байланыс арқылы)' },
]

function createInitialStore() {
  return {
    // 0–3 мин (start) және 39–43 мин (end) анонимді көңіл күй пулдары (оқушы ID-сі ЖОҚ!)
    windowPools: {
      'cls-8a::g8-for::start': ['ok', 'great', 'ok', 'tired'], // 4 жауап (<5) — 5-ші жауап келгенде ғана ашылады!
      'cls-8a::g8-for::end': ['great', 'ok', 'great', 'ok', 'great'], // 5 жауап (≥5) — ашық
    },
    // 15–17 мин оқу түсіну пульсі (көңіл күйден бөлек академиялық өлшем!)
    pulsePools: {
      'cls-8a::g8-for': { clear: 3, mixed: 1, hard: 1 },
    },
    // Оқушының жеке / бөлісілген тексерістері
    checkins: [],
    // 4-қызмет: Бірге шешейік (бейтарап жұптық шақырулар)
    pairInvites: [
      {
        id: 'pi-seed-1',
        classId: 'cls-8a',
        lessonId: 'g8-for',
        fromStudentId: 'stu-sanzhar',
        fromStudentName: 'Санжар Төлеген',
        toStudentId: 'stu-asel',
        toStudentName: 'Әсел Нұрлан',
        activityKind: 'topic_practice',
        neutralMessage: '«for циклі» тақырыбын бірге талқылап, 1 тапсырманы жұппен орындап көрейік пе?',
        status: 'pending', // pending | accepted | declined | solo_fallback
        createdAt: new Date().toISOString(),
        respondedAt: null,
      },
    ],
    // 5-қызмет: Сенімді ересекке жүгіну (академиялық бағалар мен жалпы чаттан ТОЛЫҚ ОҚШАУЛАНҒАН!)
    supportRequests: [],
  }
}

function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
    if (raw && raw.windowPools && Array.isArray(raw.supportRequests)) return raw
  } catch { /* жаңа қойма */ }
  const init = createInitialStore()
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(init, null, 2)) } catch { /* */ }
  return init
}

let store = loadStore()

function persist() {
  try { fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2)) } catch { /* */ }
}

function getStudentClass(studentId) {
  return AUTHORIZED_CLASSES.find(c => c.id === 'cls-8a' && c.roster.some(s => s.id === studentId))
    || AUTHORIZED_CLASSES.find(c => c.roster.some(s => s.id === studentId))
    || AUTHORIZED_CLASSES.find(c => c.id === 'cls-8a')
}

// 1) Сабақ басы (0–3 мин) және соңы (39–43 мин) көңіл күй тексерісі
export function submitWindowCheckin({ actor, lessonId = 'g8-for', classId = '', window = 'start', mood = null, skipped = false, visibility = 'private', sharedWith = [] }) {
  if (!actor || actor.role !== 'student') {
    throw err(403, 'STUDENT_ONLY', 'Көңіл күй тексерісін тек оқушы өзі белгілей алады.')
  }
  if (!['start', 'end'].includes(window)) throw err(400, 'INVALID_WINDOW', 'Терезе start немесе end болуы тиіс.')
  const cls = classId ? (AUTHORIZED_CLASSES.find(c => c.id === classId) || getStudentClass(actor.id)) : getStudentClass(actor.id)
  const key = `${cls.id}::${lessonId}::${window}`
  const now = new Date().toISOString()

  if (!skipped && mood) {
    // Анонимді сынып жиынтығына тек көңіл күй коды қосылады (оқушы ID-сі ЖОҚ!)
    store.windowPools[key] = [...(store.windowPools[key] || []), String(mood).slice(0, 20)].slice(-200)
  }

  const cleanRecips = visibility === 'shared'
    ? [...new Set((sharedWith || []).filter(r => ['teacher', 'parent', 'counselor'].includes(r)))]
    : []

  const entry = {
    id: `chk-${crypto.randomBytes(4).toString('hex')}`,
    studentId: actor.id,
    classId: cls.id,
    lessonId,
    window,
    mood: skipped ? null : mood,
    skipped: !!skipped,
    visibility: cleanRecips.length ? 'shared' : 'private',
    sharedWith: cleanRecips,
    affectsAcademicGrade: false,
    at: now,
  }
  store.checkins.unshift(entry)
  store.checkins = store.checkins.slice(0, 300)
  persist()
  return { ok: true, checkin: entry }
}

// 2) 15–17 мин оқу түсіну пульсі (көңіл күйден бөлек!)
export function submitUnderstandingPulse({ actor, lessonId = 'g8-for', classId = '', level = 'clear' }) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  if (!['clear', 'mixed', 'hard'].includes(level)) throw err(400, 'INVALID_PULSE', 'Жарамды түсіну деңгейін таңдаңыз.')
  const cls = classId ? (AUTHORIZED_CLASSES.find(c => c.id === classId) || getStudentClass(actor.id)) : getStudentClass(actor.id)
  const key = `${cls.id}::${lessonId}`
  const cur = store.pulsePools[key] || { clear: 0, mixed: 0, hard: 0 }
  cur[level] = (cur[level] || 0) + 1
  store.pulsePools[key] = cur
  persist()
  return { ok: true, pulse: cur }
}

// 3) Мұғалімнің анонимді сынып әл-ауқат жиынтығы (≥5 шегі әр терезеде бөлек!) + 15–17 мин түсіну пульсі
export function getClassWellbeingSummary(actor, { classId = 'cls-8a', lessonId = 'g8-for' } = {}) {
  if (!actor || !['teacher', 'admin'].includes(actor.role)) {
    throw err(403, 'FORBIDDEN', 'Сынып жиынтығын тек мұғалім немесе әкімші көре алады.')
  }
  const summarize = (win) => {
    const arr = store.windowPools[`${classId}::${lessonId}::${win}`] || []
    if (arr.length < MIN_WELLBEING_AGG) {
      return {
        window: win,
        suppressed: true,
        count: arr.length,
        minThreshold: MIN_WELLBEING_AGG,
        counts: null,
        note: `Кемінде ${MIN_WELLBEING_AGG} жауап жиналмайынша жасырылады (${arr.length}/${MIN_WELLBEING_AGG}).`,
      }
    }
    const counts = {}
    for (const m of arr) counts[m] = (counts[m] || 0) + 1
    return { window: win, suppressed: false, count: arr.length, minThreshold: MIN_WELLBEING_AGG, counts, note: 'Анонимді жиынтық (оқушы аты мен бағасымен байланыстырылмайды).' }
  }
  return {
    ok: true,
    classId,
    lessonId,
    startWindow: summarize('start'),
    endWindow: summarize('end'),
    understandingPulse: store.pulsePools[`${classId}::${lessonId}`] || { clear: 0, mixed: 0, hard: 0 },
  }
}

// 4) 4-қызмет: Бірге шешейік — бейтарап жұптық шақырулар
export function listPairInvites(actor, { lessonId = 'g8-for' } = {}) {
  if (!actor || actor.role !== 'student') {
    throw err(403, 'STUDENT_ONLY', 'Жұптық шақырулар тек оқушы кеңістігінде қолжетімді.')
  }
  const cls = getStudentClass(actor.id)
  const classmates = (cls?.roster || []).filter(s => s.id !== actor.id)
  const invites = store.pairInvites.filter(p =>
    p.classId === cls.id
    && (!lessonId || p.lessonId === lessonId)
    && (p.fromStudentId === actor.id || p.toStudentId === actor.id),
  )
  return { ok: true, classId: cls.id, classmates, invites }
}

export function createPairInvite({ actor, toStudentId, lessonId = 'g8-for', activityKind = 'topic_practice' }) {
  if (!actor || actor.role !== 'student') throw err(403, 'STUDENT_ONLY', 'Тек оқушы шақыру жібере алады.')
  const cls = getStudentClass(actor.id)
  const peer = (cls?.roster || []).find(s => s.id === toStudentId && s.id !== actor.id)
  if (!peer) throw err(404, 'PEER_NOT_IN_CLASS', 'Таңдалған сыныптас осы сынып тізімінен табылмады.')
  const plan = CLASS_PLANS[lessonId]
  // ӘРДАЙЫМ бейтарап мәтін — неге сұрағаны серіктесіне ЕШҚАШАН жарияланбайды!
  const neutralMessage = activityKind === 'stretch_break'
    ? '2 минуттық жеңіл сергіту жасап, сосын тапсырманы жалғастырайық па?'
    : `«${plan?.topic || 'Сабақ'}» тақырыбы бойынша бір тапсырманы бірге орындап көрейік пе?`

  const inv = {
    id: `pi-${crypto.randomBytes(4).toString('hex')}`,
    classId: cls.id,
    lessonId,
    fromStudentId: actor.id,
    fromStudentName: actor.name,
    toStudentId: peer.id,
    toStudentName: peer.name,
    activityKind,
    neutralMessage,
    status: 'pending',
    createdAt: new Date().toISOString(),
    respondedAt: null,
  }
  store.pairInvites.unshift(inv)
  persist()
  return { ok: true, invite: inv }
}

export function respondPairInvite({ actor, inviteId, decision }) {
  if (!actor || actor.role !== 'student') throw err(403, 'STUDENT_ONLY', 'Тек оқушы жауап бере алады.')
  if (!['accepted', 'declined', 'solo_fallback'].includes(decision)) {
    throw err(400, 'INVALID_DECISION', 'Жарамды таңдау жасаңыз.')
  }
  const inv = store.pairInvites.find(p => p.id === inviteId)
  if (!inv) throw err(404, 'INVITE_NOT_FOUND', 'Шақыру табылмады.')
  if (inv.toStudentId !== actor.id && inv.fromStudentId !== actor.id) {
    throw err(403, 'FORBIDDEN', 'Бұл шақыру сізге тиесілі емес.')
  }
  inv.status = decision
  inv.respondedAt = new Date().toISOString()
  persist()
  return { ok: true, invite: inv }
}

// 5) 5-қызмет: Сенімді ересекке жүгіну (қатаң рөлдік оқшаулау!)
export function createSupportRequest({ actor, recipientRole, note, shareLessonTopic = false, shareMood = false, lessonId = '', mood = '', urgent = false }) {
  if (!actor || actor.role !== 'student') {
    throw err(403, 'STUDENT_ONLY', 'Қолдау сұрауын тек оқушы өзі жібере алады.')
  }
  if (!['teacher', 'counselor', 'parent'].includes(recipientRole)) {
    throw err(400, 'INVALID_RECIPIENT', 'Қолжетімді сенімді ересек рөлін таңдаңыз.')
  }
  const cleanNote = String(note || '').trim().slice(0, 500)
  if (cleanNote.length < 4) {
    throw err(400, 'NOTE_REQUIRED', 'Қысқаша немен көмектесу керегін жазыңыз (кемінде 4 таңба).')
  }
  const cls = getStudentClass(actor.id)
  const plan = CLASS_PLANS[lessonId]
  const recMeta = SUPPORT_RECIPIENTS.find(r => r.role === recipientRole)

  const reqObj = {
    id: `sup-${crypto.randomBytes(4).toString('hex')}`,
    studentId: actor.id,
    studentName: actor.name,
    classId: cls.id,
    recipientRole,
    recipientLabel: recMeta?.label || recipientRole,
    note: cleanNote,
    sharedContext: {
      lessonTopic: shareLessonTopic && plan ? `${plan.code} · ${plan.topic}` : null,
      mood: shareMood && mood ? String(mood).slice(0, 30) : null,
    },
    urgent: !!urgent,
    deliveryStatus: 'delivered',
    deliveryLabel: 'Жеткізілді · таңдалған сенімді ересекке жіберілді',
    affectsAcademicGrade: false,
    createdAt: new Date().toISOString(),
  }
  store.supportRequests.unshift(reqObj)
  store.supportRequests = store.supportRequests.slice(0, 200)
  persist()
  return {
    ok: true,
    request: reqObj,
    honestNotice: 'Бұл сұрау автоматты диагноз қоймайды және бірден жауап беруге кепілдік бермейді. Шұғыл жағдайда жаныңдағы сенімді ересекке, мұғалімге немесе 111 / 150 сенім телефонына тікелей хабарлас.',
  }
}

export function listSupportRequests(actor) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  // Оқушы өзі жіберген сұрауларды көреді
  if (actor.role === 'student') {
    return {
      ok: true,
      recipients: SUPPORT_RECIPIENTS,
      requests: store.supportRequests.filter(r => r.studentId === actor.id),
    }
  }
  // Мұғалім ТЕК өзіне бағытталған (`recipientRole === 'teacher'`) және өз сыныбының сұрауларын көреді (психолог/ата-анаға жіберілгендер ЖАСЫРЫН!)
  if (actor.role === 'teacher') {
    const myClasses = new Set(
      AUTHORIZED_CLASSES
        .filter(c => c.teacherIds.includes(actor.id) || (actor.id !== 'teacher-other' && c.teacherIds.includes('demo-teacher')))
        .map(c => c.id),
    )
    return {
      ok: true,
      requests: store.supportRequests.filter(r => r.recipientRole === 'teacher' && myClasses.has(r.classId)),
    }
  }
  // Ата-ана ТЕК расталған баласы өзіне (`recipientRole === 'parent'`) жіберген сұрауларды ғана көреді!
  if (actor.role === 'parent') {
    const { verified } = getParentAccessSnapshot(actor.id)
    const childIds = new Set(verified.map(c => c.studentId))
    return {
      ok: true,
      requests: store.supportRequests.filter(r => r.recipientRole === 'parent' && childIds.has(r.studentId)),
    }
  }
  // Психолог ТЕК `recipientRole === 'counselor'` сұрауларын көреді
  if (actor.role === 'counselor') {
    return {
      ok: true,
      requests: store.supportRequests.filter(r => r.recipientRole === 'counselor'),
    }
  }
  // Әкімші (жалпы мектеп панелі): жеке қолдау сұрауының мәтінін КӨРМЕЙДІ — тек жабық саясат!
  return {
    ok: true,
    requests: [],
    privacyNote: 'Жеке қолдау сұраулары тек оқушы таңдаған сенімді ересекке ғана көрінеді.',
  }
}

// 6) Қауіпсіз оқу/қолдау көмекшісінің жергілікті + провайдерлік жауабы (жеке көңіл күй, баға мен жауап кілтін ЕШҚАШАН жібермейді!)
export function buildSafeCompanionReply({ mode = 'bilgir', lessonId = 'g8-for', hintLevel = 1, userText = '', consentedCode = '' }) {
  const plan = CLASS_PLANS[lessonId]
  const text = String(userText || '').toLowerCase()
  const code = String(consentedCode || '').slice(0, 600)

  if (mode === 'sergek') {
    return {
      mode: 'sergek',
      assistantName: 'Сергек',
      pose: 'resting',
      reply: 'Көзің мен иығың сәл демалсын: 4 секунд терең дем ал, 4 секунд ұстап тұр, 4 секунд баяу шығар. Қаласаң «2 минуттық тынығуды» ашып, сосын тапсырмаға ораламыз!',
      suggestedService: 'reset',
    }
  }
  if (mode === 'sezim') {
    return {
      mode: 'sezim',
      assistantName: 'Сезім',
      pose: 'listening',
      reply: 'Осындай күйді байқап айтқаның өте дұрыс. Өзіңді асықтырма — бірге кішкентай 1 қадамнан бастай аламыз, 2 минут тыныға аламыз немесе сенімді ересекке жаза аласың. Қайсысы ыңғайлы?',
      suggestedService: text.includes('ересек') || text.includes('адам') ? 'adult' : 'mood_step',
    }
  }

  // Білгір (Оқу бағыты + Python код тәлімгері — дайын шешімді бермей, келесі қадамға бағыттайды)
  const hint = plan?.assistantHints?.[Math.max(0, Math.min(2, Number(hintLevel) - 1))]
  let codeTip = ''
  if (code) {
    if (/for\s+\w+\s+in\s+range\([^)]+\)\s*$/m.test(code) && !/for\s+.*:/m.test(code)) {
      codeTip = ' Кодыңда `for` жолының соңында қос нүкте (`:`) жетіспейтін сияқты — соны тексеріп көр!'
    } else if (/range\(\s*1\s*,\s*10\s*\)/.test(code)) {
      codeTip = ' `range(1, 10)` соңғы 10 санын қоспайды (9-да тоқтайды). 10-ды қосу үшін екінші санды +1 үлкейтіп көр!'
    } else if (/while\s+True/.test(code) && !/break/.test(code)) {
      codeTip = ' Шексіз цикл болмас үшін тоқтау шартын (`break`) немесе `for` циклін қолданып көр!'
    } else {
      codeTip = ' Кодыңды қарап шықтым: айнымалының цикл ішінде қалай өзгеретінін 1–2 қадамға `print()` арқылы тексеріп көр!'
    }
  }
  return {
    mode: 'bilgir',
    assistantName: 'Білгір',
    pose: 'explaining',
    reply: `${hint ? `${hint.title}: ${hint.text}` : 'Тапсырманы кішкентай қадамдарға бөліп көрейік.'}${codeTip}`,
    suggestedService: 'hint_ladder',
  }
}

export function _resetCompanionStoreForTests() {
  store = createInitialStore()
  persist()
  return store
}
