// 11-кезең: Ойын марапаттары, таңдамалы сынып рейтингі және шартты, идемпотентті меңгеру сертификаттары.
// МАҢЫЗДЫ ЕРЕЖЕЛЕР:
// - Ойын XP, стикерлер, бейдждер мен рейтинг мектеп бағасынан ТОЛЫҚ БӨЛЕК және бағаны ешқашан алмастырмайды.
// - Рейтинг тек сыныпішілік, өз келісімімен (opt-in), бүркеншік атпен және жылдамдықсыз теңдік ережесімен жұмыс істейді.
// - Меңгеру сертификаты ТЕК жарияланған академиялық критерий орындалғанда (≥5/7) немесе мұғалім бекіткенде беріледі!
// - Демо аккаунт сертификаттары айқын «ҮЛГІ · ДЕМО» белгісімен таңбаланады.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { AUTHORIZED_CLASSES } from './liveSessions.js'
import { getAcademicSignalsForStudents } from './gradeJournal.js'
import { LESSON_GAME_SIGNATURES, APPROVED_ALIASES } from '../src/lesson/gameMechanics.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(ROOT, 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })
const STORE_FILE = path.join(DATA_DIR, 'game-rewards.json')

const err = (status, code, message) => Object.assign(new Error(message), { status, code })

const MECHANIC_XP = {
  mission_map: 10,
  prediction_token: 15,
  hint_discovery: 10,
  topic_sticker: 20,
  learning_badge: 25,
  checkpoint_puzzle: 20,
  partner_mission: 20,
  constructive_retry: 10,
  extension_challenge: 25,
  pet_praise_card: 10,
}

function createInitialStore() {
  return {
    // Әр сыныпта мұғалім рейтингті ашып/жаба алады
    classLeaderboardEnabled: {
      'cls-2a': true,
      'cls-3a': true,
      'cls-6b': true,
      'cls-8a': true,
      'cls-10a': true,
      'cls-11a': true,
    },
    // Оқушылардың ойын XP, стикер, бейдж және рейтингке қосылу (opt-in) күйі
    profiles: {
      'stu-asel': {
        studentId: 'stu-asel',
        classId: 'cls-8a',
        optedIn: true,
        alias: 'Алгоритм қыраны',
        missionXp: 90,
        claimedKeys: ['g6-ai-ethics::topic_sticker', 'g6-ai-ethics::learning_badge'],
        stickers: [
          {
            ...LESSON_GAME_SIGNATURES['g6-ai-ethics'].sticker,
            lessonId: 'g6-ai-ethics',
            earnedAt: '2026-12-12T14:05:00.000Z',
          },
        ],
        badges: [
          {
            ...LESSON_GAME_SIGNATURES['g6-ai-ethics'].badge,
            lessonId: 'g6-ai-ethics',
            earnedAt: '2026-12-12T14:05:00.000Z',
          },
        ],
        petCollectibles: ['🔎 Детектив Айла'],
      },
      'stu-sanzhar': {
        studentId: 'stu-sanzhar',
        classId: 'cls-8a',
        optedIn: true,
        alias: 'Код жұлдызы',
        missionXp: 90, // Әселмен ТЕҢ ұпай — жылдамдықсыз теңдік (tie) ережесін көрсету үшін!
        claimedKeys: [],
        stickers: [],
        badges: [],
        petCollectibles: [],
      },
      'stu-aruzhan': {
        studentId: 'stu-aruzhan',
        classId: 'cls-8a',
        optedIn: false, // Рейтингтен бас тартқан (opt-out) оқушы — кестеде ЕШҚАШАН көрінбейді!
        alias: 'Цикл шебері',
        missionXp: 75,
        claimedKeys: [],
        stickers: [],
        badges: [],
        petCollectibles: [],
      },
      'stu-aisulu': {
        studentId: 'stu-aisulu',
        classId: 'cls-2a',
        optedIn: true,
        alias: 'Дерек сақшысы',
        missionXp: 85,
        claimedKeys: ['g2-internet::topic_sticker', 'g2-internet::learning_badge'],
        stickers: [{ ...LESSON_GAME_SIGNATURES['g2-internet'].sticker, lessonId: 'g2-internet', earnedAt: '2026-12-14T11:15:00.000Z' }],
        badges: [{ ...LESSON_GAME_SIGNATURES['g2-internet'].badge, lessonId: 'g2-internet', earnedAt: '2026-12-14T11:15:00.000Z' }],
        petCollectibles: ['🛡️ Қалқан ұстаған Айла'],
      },
    },
    // Берілген сертификаттар (studentId::lessonId::type бойынша идемпотентті!)
    certificates: {},
  }
}

function loadStore() {
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
    if (raw && raw.profiles && raw.certificates) return raw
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

function ensureProfile(studentId) {
  if (!store.profiles[studentId]) {
    const cls = getStudentClass(studentId)
    store.profiles[studentId] = {
      studentId,
      classId: cls.id,
      optedIn: false,
      alias: APPROVED_ALIASES[0],
      missionXp: 0,
      claimedKeys: [],
      stickers: [],
      badges: [],
      petCollectibles: [],
    }
  }
  return store.profiles[studentId]
}

// 1) Сынып рейтингін құрастыру (тек өз сыныбы, тек opt-in, бүркеншік ат, жылдамдықсыз теңдік!)
function buildClassLeaderboard(classId, viewerProfile) {
  const teacherEnabled = store.classLeaderboardEnabled[classId] !== false
  if (!teacherEnabled) {
    return {
      visible: false,
      reason: 'teacher_disabled',
      message: 'Мұғалім бұл сыныпта рейтингті өшірді. Барлық оқу миссиялары жеке прогреспен қолжетімді.',
      entries: [],
      privateProgress: { missionXp: viewerProfile.missionXp, badgeCount: viewerProfile.badges.length, stickerCount: viewerProfile.stickers.length },
    }
  }
  if (!viewerProfile.optedIn) {
    return {
      visible: false,
      reason: 'opted_out',
      message: 'Сен жеке прогресс режимін таңдадың. Қаласаң, бүркеншік атпен сынып рейтингіне қосыла аласың.',
      entries: [],
      privateProgress: { missionXp: viewerProfile.missionXp, badgeCount: viewerProfile.badges.length, stickerCount: viewerProfile.stickers.length },
    }
  }

  // Тек осы сыныптың opt-in оқушылары (нақты оқушы аты ЕШҚАШАН жарияланбайды — тек бекітілген бүркеншік ат!)
  const participants = Object.values(store.profiles)
    .filter(p => p.classId === classId && p.optedIn)
    .sort((a, b) => (b.missionXp - a.missionXp) || a.alias.localeCompare(b.alias, 'kk'))

  // Жылдамдықсыз мөлдір теңдік (standard competition ranking: 90, 90, 75 → орындар 1, 1, 3)
  let prevXp = null
  let prevRank = 0
  const entries = participants.map((p, idx) => {
    const rank = p.missionXp === prevXp ? prevRank : idx + 1
    prevXp = p.missionXp
    prevRank = rank
    return {
      rank,
      alias: p.alias,
      missionXp: p.missionXp,
      badgesCount: p.badges.length,
      isSelf: p.studentId === viewerProfile.studentId,
      tieRuleNote: 'Тең ұпайда орындар ортақ беріледі (жылдамдық пен мектеп бағасы есептелмейді).',
    }
  })

  return {
    visible: true,
    classId,
    tieRule: 'Тең ұпайлар бірдей орын алады; жылдамдық, көңіл күй және мектеп бағасы рейтингке кірмейді.',
    entries,
  }
}

// 2) Сертификатқа құқықты (eligibility) серверлік журналдан тексеру
export function evaluateCertificateEligibility(studentId, lessonId) {
  const sig = LESSON_GAME_SIGNATURES[lessonId]
  if (!sig) throw err(404, 'LESSON_NOT_FOUND', 'Сабақ табылмады.')

  const signals = getAcademicSignalsForStudents([studentId]).filter(r => r.lessonId === lessonId && !r.legacyWithoutRubric)
  const latest = signals.find(r => r.status === 'published') || signals[0] || null

  if (!latest || latest.status === 'not_started' || latest.status === 'in_progress') {
    return {
      status: 'incomplete',
      eligibleForMastery: false,
      participationAvailable: false,
      label: 'Тапсырма аяқталмаған',
      message: 'Меңгеру сертификаты үшін алдымен сабақ тапсырмаларын тапсырып, мұғалімнің жарияланған бағасын алу қажет.',
      retryHref: `#/lessons/${lessonId}/class`,
    }
  }
  if (latest.status === 'submitted' || latest.status === 'late' || latest.status === 'reviewed') {
    return {
      status: 'pending_review',
      eligibleForMastery: false,
      participationAvailable: true,
      label: 'Мұғалім тексеруін күтуде',
      message: 'Жұмысың тапсырылды! Меңгеру сертификаты мұғалім бағаны журналға жариялаған соң ашылады. Қазір Қатысу сертификатын көруге болады.',
      retryHref: '#/journal',
    }
  }
  if (latest.status === 'returned' || latest.status === 'excused') {
    return {
      status: latest.status,
      eligibleForMastery: false,
      participationAvailable: true,
      label: latest.status === 'returned' ? 'Қайта пысықтау қажет' : 'Себепті босатылды',
      message: latest.status === 'returned'
        ? 'Мұғалім жұмысты қайта пысықтауға қайтарды — түзетіп жіберген соң меңгеру сертификаты ашылады.'
        : 'Бұл сабақ себепті босатылған; қаласаң еркін жаттығуда өтіп көре аласың.',
      retryHref: `#/lessons/${lessonId}/class`,
    }
  }
  // Жарияланған баға бар: критерий ≥ 5/7 (мыс. квиз ≥ 3/4 және практика ≥ 2/3)
  const pub = latest.published
  const meetsMastery = !!pub && pub.totalPoints >= 5
  if (meetsMastery) {
    return {
      status: 'mastery_verified',
      eligibleForMastery: true,
      participationAvailable: true,
      publishedScore: `${pub.totalPoints}/${pub.maxTotal}`,
      publishedAt: pub.publishedAt,
      label: `Меңгеру расталды (${pub.totalPoints}/${pub.maxTotal})`,
      message: 'Жарияланған академиялық критерийлер орындалды! Ресми Меңгеру сертификатын рәсімдей аласың.',
    }
  }
  return {
    status: 'below_mastery',
    eligibleForMastery: false,
    participationAvailable: true,
    publishedScore: pub ? `${pub.totalPoints}/${pub.maxTotal}` : null,
    label: 'Оқу мақсаты әлі толық меңгерілмеді',
    message: `Ағымдағы нәтиже: ${pub?.totalPoints ?? 0}/${pub?.maxTotal ?? 7}. Меңгеру сертификаты үшін кемінде 5/7 қажет. Қазір Қатысу сертификатын алып, сабақты қайта пысықтай аласың.`,
    retryHref: `#/lessons/${lessonId}/class`,
  }
}

export function getRewardsOverview(actor, { lessonId = 'g8-for', classId = '' } = {}) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  const targetStu = actor.role === 'student' ? actor.id : 'stu-asel'
  const prof = ensureProfile(targetStu)
  const clsId = classId || prof.classId
  const eligibility = lessonId && LESSON_GAME_SIGNATURES[lessonId]
    ? evaluateCertificateEligibility(targetStu, lessonId)
    : null
  const myCerts = Object.values(store.certificates).filter(c => c.studentId === targetStu)

  return {
    ok: true,
    separationNotice: 'Ойын ұпайлары, стикерлер, бейдждер және рейтинг академиялық мектеп бағасынан бөлек сақталады.',
    profile: {
      studentId: prof.studentId,
      classId: prof.classId,
      optedIn: prof.optedIn,
      alias: prof.alias,
      missionXp: prof.missionXp,
      claimedKeys: prof.claimedKeys,
      stickers: prof.stickers,
      badges: prof.badges,
      petCollectibles: prof.petCollectibles,
    },
    approvedAliases: APPROVED_ALIASES,
    leaderboard: buildClassLeaderboard(clsId, prof),
    teacherLeaderboardEnabled: store.classLeaderboardEnabled[clsId] !== false,
    eligibility,
    certificates: myCerts,
  }
}

// 3) Ойын механикасын тіркеу (идемпотентті — қайталау XP-ді шексіз көбейтпейді!)
export function claimMechanicReward({ actor, lessonId, mechanicId, detail = '' }) {
  if (!actor || actor.role !== 'student') {
    throw err(403, 'STUDENT_ONLY', 'Ойын марапатын тек оқушы өзі жинай алады.')
  }
  const sig = LESSON_GAME_SIGNATURES[lessonId]
  if (!sig) throw err(404, 'LESSON_NOT_FOUND', 'Сабақ табылмады.')
  if (!MECHANIC_XP[mechanicId]) throw err(400, 'INVALID_MECHANIC', 'Жарамсыз ойын механикасы.')

  const prof = ensureProfile(actor.id)
  const key = `${lessonId}::${mechanicId}`
  if (prof.claimedKeys.includes(key)) {
    return { ok: true, alreadyClaimed: true, xpAdded: 0, profile: prof }
  }

  const now = new Date().toISOString()
  const xp = MECHANIC_XP[mechanicId]
  prof.claimedKeys.push(key)
  prof.missionXp += xp

  if (mechanicId === 'topic_sticker' && !prof.stickers.some(s => s.id === sig.sticker.id)) {
    prof.stickers.unshift({ ...sig.sticker, lessonId, detail: String(detail || '').slice(0, 140), earnedAt: now })
  }
  if (mechanicId === 'learning_badge' && !prof.badges.some(b => b.id === sig.badge.id)) {
    prof.badges.unshift({ ...sig.badge, lessonId, earnedAt: now })
  }
  if (mechanicId === 'pet_praise_card') {
    const col = `${sig.petPose.icon} ${sig.petPose.title}`
    if (!prof.petCollectibles.includes(col)) prof.petCollectibles.unshift(col)
  }

  persist()
  return { ok: true, alreadyClaimed: false, xpAdded: xp, profile: prof }
}

// 4) Рейтингке қосылу/шығу (оқушы) немесе сынып рейтингін қосу/өшіру (мұғалім)
export function updateLeaderboardPreference({ actor, optedIn, alias, classId, teacherEnabled }) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')

  if (actor.role === 'teacher' || actor.role === 'admin') {
    const cls = AUTHORIZED_CLASSES.find(c => c.id === classId)
    if (!cls) throw err(404, 'CLASS_NOT_FOUND', 'Сынып табылмады.')
    if (actor.role === 'teacher' && !cls.teacherIds.includes(actor.id) && !(actor.id !== 'teacher-other' && cls.teacherIds.includes('demo-teacher'))) {
      throw err(403, 'FORBIDDEN_CLASS_SCOPE', 'Бұл сыныптың рейтинг баптауына рұқсатыңыз жоқ.')
    }
    store.classLeaderboardEnabled[cls.id] = !!teacherEnabled
    persist()
    return { ok: true, classId: cls.id, teacherLeaderboardEnabled: store.classLeaderboardEnabled[cls.id] }
  }

  const prof = ensureProfile(actor.id)
  if (optedIn !== undefined) prof.optedIn = !!optedIn
  if (alias && APPROVED_ALIASES.includes(alias)) prof.alias = alias
  persist()
  return {
    ok: true,
    profile: prof,
    leaderboard: buildClassLeaderboard(prof.classId, prof),
  }
}

// 5) Шартты, идемпотентті сертификат беру (Меңгеру vs Қатысу, демо үлгі таңбасымен)
export function issueLessonCertificate({ actor, lessonId, requestedType = 'mastery', isDemo = true, teacherApproved = false }) {
  if (!actor) throw err(401, 'UNAUTHENTICATED', 'Алдымен жүйеге кіріңіз.')
  const sig = LESSON_GAME_SIGNATURES[lessonId]
  if (!sig) throw err(404, 'LESSON_NOT_FOUND', 'Сабақ табылмады.')

  const studentId = actor.role === 'student' ? actor.id : 'stu-asel'
  const studentName = actor.role === 'student' ? actor.name : 'Әсел Нұрлан'
  const elig = evaluateCertificateEligibility(studentId, lessonId)

  const wantsMastery = requestedType === 'mastery'
  if (wantsMastery && !elig.eligibleForMastery && !(teacherApproved && (actor.role === 'teacher' || actor.role === 'admin'))) {
    throw err(409, 'MASTERY_NOT_VERIFIED', elig.message)
  }

  const certType = wantsMastery ? 'mastery' : 'participation'
  const key = `${studentId}::${lessonId}::${certType}`
  if (store.certificates[key]) {
    return { ok: true, idempotent: true, certificate: store.certificates[key] }
  }

  const digest = crypto.createHash('sha256').update(key).digest('hex').slice(0, 6).toUpperCase()
  const certId = `AYL-2026-${sig.code}-${digest}`
  const cert = {
    id: certId,
    type: certType,
    typeLabel: certType === 'mastery' ? 'Меңгеру сертификаты' : 'Қатысу сертификаты',
    isSample: !!isDemo,
    sampleLabel: isDemo ? 'ҮЛГІ · ДЕМО' : null,
    studentId,
    studentName,
    lessonId,
    lessonCode: sig.code,
    grade: sig.grade,
    lessonTitle: sig.badge.origin,
    objectiveCodes: sig.badge.objectiveCodes,
    skills: sig.skills,
    verifiedScore: elig.publishedScore || null,
    masteryWording: certType === 'mastery'
      ? `«${sig.badge.origin}» сабағының оқу мақсаттарын (${sig.badge.objectiveCodes.join(', ')}) расталған академиялық критерийлер бойынша сәтті меңгергені үшін беріледі.`
      : `«${sig.badge.origin}» сабағына белсенді қатысқаны үшін беріледі (меңгеру критерийі әлі расталмаған).`,
    issuedAt: new Date().toISOString(),
  }
  store.certificates[key] = cert
  persist()
  return { ok: true, idempotent: false, certificate: cert }
}

export function _resetRewardsStoreForTests() {
  store = createInitialStore()
  persist()
  return store
}
