// Дауыспен басқару және сабақ барысындағы ЖИ-әрекет маршрутизаторы (Ayala AI)
import { CLASS_PLANS } from '../src/lesson/classPlans.js'
import { detectRisk, crisisReply } from '../shared/safety.js'

const LESSON_ROUTES = [
  { hash: '#/lessons/g2-internet', grade: 2, topic: 'Интернеттегі қауіпсіздік', rx: /2[\s-]*сынып|интернеттег[іi] қауіпсіз|қауіпсіздік сабағ/i },
  { hash: '#/lessons/g3-netiquette', grade: 3, topic: 'Интернетте қауіпсіз сөйлесу', rx: /3[\s-]*сынып|сөйлесу|нетикет|желідегі әдеп/i },
  { hash: '#/lessons/g6-ai-ethics', grade: 6, topic: 'Жасанды интеллектпен өзара әрекеттесу этикасы', rx: /6[\s-]*сынып|этика|жи этика/i },
  { hash: '#/lessons/g8-for', grade: 8, topic: 'for циклі', rx: /8[\s-]*сынып|\bfor\b|фор цикл|цикл сабағ/i },
  { hash: '#/lessons/g10-sort-algos', grade: 10, topic: 'Негізгі сұрыптау алгоритмдері', rx: /10[\s-]*сынып|сұрыптау|сортиров/i },
  { hash: '#/lessons/g11-ml', grade: 11, topic: 'Машиналық оқыту', rx: /11[\s-]*сынып|машиналық оқыту|machine learning|\bml\b/i },
]

export const ALLOWED_ROUTES_BY_ROLE = {
  student: [
    '#/home', '#/lessons', ...LESSON_ROUTES.map(x => x.hash),
    '#/tasks', '#/journal', '#/activity', '#/chat', '#/chat/study', '#/chat/psy', '#/chat/sport',
    '#/pet', '#/awards', '#/achievements', '#/games', '#/calm', '#/diary', '#/inf', '#/messages', '#/settings', '#/join',
  ],
  teacher: [
    '#/teacher', '#/lessons', ...LESSON_ROUTES.map(x => x.hash),
    '#/teacher/live', '#/teacher/journal', '#/teacher/assign', '#/teacher/manage', '#/teacher/activity',
    '#/messages', '#/settings',
  ],
  parent: [
    '#/parent', '#/parent/tips', '#/parent/journal', '#/parent/activity', '#/messages', '#/settings',
  ],
  admin: [
    '#/admin', '#/admin/users', '#/admin/classes', '#/admin/journal', '#/admin/activity', '#/messages', '#/settings',
  ],
}

export function sanitizeAction(action, role = 'student', inLesson = false) {
  if (!action || typeof action !== 'object') return { type: 'none' }
  const t = String(action.type || 'none')
  if (t === 'navigate') {
    const allowed = ALLOWED_ROUTES_BY_ROLE[role] || ALLOWED_ROUTES_BY_ROLE.student
    const h = String(action.hash || '').trim()
    if (allowed.includes(h)) return { type: 'navigate', hash: h, label: String(action.label || '') }
    return { type: 'none' }
  }
  if (t === 'lesson_step' && inLesson) {
    const delta = Number(action.delta)
    if (delta === 1 || delta === -1) return { type: 'lesson_step', delta, label: delta > 0 ? 'Келесі қадам' : 'Алдыңғы қадам' }
  }
  if (t === 'open_tool' && inLesson) {
    const tool = String(action.tool || '')
    if (['python', 'calc', 'plan', 'resources', 'homework', 'game', 'companion', 'reset', 'video'].includes(tool)) {
      return { type: 'open_tool', tool, label: String(action.label || tool) }
    }
  }
  return { type: 'none' }
}

// Жедел жергілікті команданы тану (офлайн және лезде орындау үшін)
export function matchLocalVoiceAction(text, role = 'student', inLesson = false) {
  const q = String(text || '').toLowerCase().trim()
  if (!q) return null

  // Сабақ ішіндегі басқару командалары
  if (inLesson) {
    if (/келесі\s*(қадам|кезең|бет)|әрі\s*қарай|алға\s*жылжы|следующ/i.test(q)) {
      return { action: { type: 'lesson_step', delta: 1, label: 'Келесі қадам' }, reply: 'Жақсы, келесі сабақ қадамына өттік!' }
    }
    if (/артқа|алдыңғы\s*(қадам|кезең)|кері\s*қайт|назад/i.test(q)) {
      return { action: { type: 'lesson_step', delta: -1, label: 'Алдыңғы қадам' }, reply: 'Алдыңғы қадамға қайтып келдік.' }
    }
    if (/(python|питон|пайтон|код\s*редактор|терминал).*(аш|қос|көрсет)|(аш|қос).*(python|питон|пайтон)/i.test(q)) {
      return { action: { type: 'open_tool', tool: 'python', label: 'Python терминалы' }, reply: 'Python код терминалын ашып бердім! Қажет болса кодыңды бірге тексереміз.' }
    }
    if (/(калькулятор|есептегіш).*(аш|қос|көрсет)|(аш|қос).*(калькулятор|есептегіш)/i.test(q)) {
      return { action: { type: 'open_tool', tool: 'calc', label: 'Калькулятор' }, reply: 'Калькуляторды аштым, сабақ таймерің мен жұмысың сақтаулы.' }
    }
    if (/(сабақ\s*жоспар|жоспарды|кезеңдер).*(аш|көрсет)/i.test(q)) {
      return { action: { type: 'open_tool', tool: 'plan', label: 'Сабақ жоспары' }, reply: 'Сабақтың толық жоспарын аштым.' }
    }
    if (/(үй\s*тапсырма|үй\s*жұмыс).*(аш|көрсет)/i.test(q)) {
      return { action: { type: 'open_tool', tool: 'homework', label: 'Үй тапсырмасы' }, reply: 'Үй тапсырмасы бөлімін аштым.' }
    }
    if (/(тыныс|сергі|демал|2\s*минут)/i.test(q)) {
      return { action: { type: 'open_tool', tool: 'reset', label: '2 минут тыныс алу' }, reply: '2 минуттық тынығу жаттығуын аштым. Терең тыныс алып, сәл сергіп алайық!' }
    }
  }

  // Нақты 6 ҚМЖ сабағын ашу
  if ((role === 'student' || role === 'teacher') && /(аш|кір|баста|өт|көрсет|сабағ|сабақ)/i.test(q)) {
    for (const lr of LESSON_ROUTES) {
      if (lr.rx.test(q)) {
        return {
          action: { type: 'navigate', hash: lr.hash, label: `${lr.grade}-сынып · ${lr.topic}` },
          reply: `Жақсы! ${lr.grade}-сыныптың «${lr.topic}» сабағын ашып жатырмын.`,
        }
      }
    }
  }

  // Жалпы навигация (рөлге сай)
  if (/(баға\s*журнал|бағалар|журнал).*(аш|көрсет|өт)|(аш|көрсет).*(баға|журнал)/i.test(q)) {
    const hash = role === 'teacher' ? '#/teacher/journal' : role === 'parent' ? '#/parent/journal' : role === 'admin' ? '#/admin/journal' : '#/journal'
    return { action: { type: 'navigate', hash, label: 'Баға журналы' }, reply: 'Баға журналын ашып бердім.' }
  }
  if (/(тапсырма|үй\s*жұмыс).*(аш|көрсет|өт)/i.test(q) && (role === 'student' || role === 'teacher')) {
    const hash = role === 'teacher' ? '#/teacher/assign' : '#/tasks'
    return { action: { type: 'navigate', hash, label: 'Тапсырмалар' }, reply: 'Тапсырмалар бөлімін аштым.' }
  }
  if (/(оқушы\s*әрекет|белсенділік).*(аш|көрсет|өт)/i.test(q)) {
    const hash = role === 'teacher' ? '#/teacher/activity' : role === 'parent' ? '#/parent/activity' : role === 'admin' ? '#/admin/activity' : '#/activity'
    return { action: { type: 'navigate', hash, label: 'Оқушы әрекеті' }, reply: 'Оқушы әрекеті мен белсенділік бөлімін аштым.' }
  }
  if (/(сабақтар|қмж).*(аш|көрсет|өт)/i.test(q) && (role === 'student' || role === 'teacher')) {
    return { action: { type: 'navigate', hash: '#/lessons', label: 'Сабақтар (ҚМЖ)' }, reply: 'Барлық 6 ҚМЖ сабақтары тізімін аштым.' }
  }
  if (/(хабарлама|хабар|чат).*(аш|көрсет|өт)/i.test(q) && !/көмекші|білгір|сезім|сергек/i.test(q)) {
    return { action: { type: 'navigate', hash: '#/messages', label: 'Хабарламалар' }, reply: 'Хабарламалар бөлімін аштым.' }
  }
  if (role === 'student' && /(питомец|мысық|дос).*(аш|көрсет|өт)/i.test(q)) {
    return { action: { type: 'navigate', hash: '#/pet', label: 'Питомецім' }, reply: 'Питомец бөлмесін аштым!' }
  }
  if (role === 'student' && /(жетістік|марапат|сертификат|бейдж).*(аш|көрсет|өт)/i.test(q)) {
    return { action: { type: 'navigate', hash: '#/awards', label: 'Жетістіктерім' }, reply: 'Жетістіктер мен марапаттар бөлімін аштым!' }
  }
  if (role === 'teacher' && /(тірі\s*сабақ|қазір\s*өтіп|qr|код\s*аш)/i.test(q)) {
    return { action: { type: 'navigate', hash: '#/teacher/live', label: 'Қазір өтіп жатқан сабақ' }, reply: 'Тірі сабақты басқару бетін аштым.' }
  }
  if (role === 'teacher' && /(сыныпты\s*басқар|оқушылар\s*тізім)/i.test(q)) {
    return { action: { type: 'navigate', hash: '#/teacher/manage', label: 'Сыныпты басқару' }, reply: 'Сыныпты басқару бөлімін аштым.' }
  }
  if (/(басты\s*бет|үйге\s*қайт|главн)/i.test(q)) {
    const hash = role === 'teacher' ? '#/teacher' : role === 'parent' ? '#/parent' : role === 'admin' ? '#/admin' : '#/home'
    return { action: { type: 'navigate', hash, label: 'Басты бет' }, reply: 'Басты бетке оралдық.' }
  }
  return null
}

export async function runVoiceCommand({ body, gemini, splitDataUrl, addAlert }) {
  const role = ['student', 'teacher', 'parent', 'admin'].includes(body.role) ? body.role : 'student'
  const route = String(body.route || 'home')
  const lessonId = String(body.lessonId || '')
  const plan = lessonId ? CLASS_PLANS[lessonId] : null
  const inLesson = !!plan || route.startsWith('lessons/')
  const name = String(body.name || (role === 'teacher' ? 'Мұғалім' : role === 'parent' ? 'Ата-ана' : role === 'admin' ? 'Әкімші' : 'Оқушы')).slice(0, 40)
  const rawText = String(body.text || '').trim().slice(0, 1500)
  const hasAudio = typeof body.audio === 'string' && body.audio.startsWith('data:')

  // Мәтін бар болса — алдымен қауіпсіздік сүзгісі
  if (rawText) {
    const risk = detectRisk(rawText)
    if (risk.level === 'high') {
      const alert = addAlert({ student: name, level: 'high', category: risk.category, excerpt: rawText.slice(0, 160), bot: 'voice-command' })
      return { transcript: rawText, reply: crisisReply(name, risk.category, body.age || 'teen'), action: { type: 'none' }, risk, alert, source: 'safety' }
    }
    // Егер нақты жылдам навигация/құрал командасы болса, бірден әрі дәл орындаймыз
    const quick = matchLocalVoiceAction(rawText, role, inLesson)
    if (quick) {
      return { transcript: rawText, reply: quick.reply, action: sanitizeAction(quick.action, role, inLesson), risk, source: 'command' }
    }
  }

  const allowedRoutes = ALLOWED_ROUTES_BY_ROLE[role] || ALLOWED_ROUTES_BY_ROLE.student
  const lessonCtx = plan
    ? `Ағымдағы сабақ: ${plan.grade}-сынып, «${plan.topic}» (${plan.section}). Оқу мақсаттары: ${(plan.objectives || []).join('; ')}. Қазіргі кезең: ${body.stageLabel || ''} (${body.stagePrompt || ''}).${body.consentedCode ? ` Оқушының Python коды:\n${String(body.consentedCode).slice(0, 600)}` : ''}`
    : `Ағымдағы бет: #/${route}`

  const system = [
    `Сен Ayala AI білім беру платформасының дауыстық ЖИ көмекшісісің. Пайдаланушы аты: ${name}, рөлі: ${role}.`,
    lessonCtx,
    `Міндетің:`,
    `1) Егер аудио берілсе, қазақ тіліндегі сөзін дәл транскрипцияла ("transcript"). Егер мәтін берілсе, соны "transcript" өрісіне жаз.`,
    `2) Пайдаланушының ниетін түсін: егер бетке өту, сабақ ашу, келесі/алдыңғы қадамға өту, Python/калькулятор/жоспар/тыныс жаттығуын ашуды сұраса — "action" өрісін толтыр; егер сабақ тақырыбы, Python, алгоритм, үй жұмысы немесе көңіл күй туралы сұраса — "action": {"type":"none"} қой да, "reply" өрісінде нақты, түсінікті, жылы, қазақша 2–4 сөйлеммен (дауыстап оқуға ыңғайлы!) жауап бер.`,
    `3) Рұқсат етілген бағыттар (тек осы рөл үшін): ${allowedRoutes.join(', ')}.`,
    inLesson
      ? `4) Сабақ ішіндегі арнайы әрекеттер: {"type":"lesson_step","delta":1|-1,"label":"..."} немесе {"type":"open_tool","tool":"python"|"calc"|"plan"|"resources"|"homework"|"game"|"reset","label":"..."}.`
      : `4) Тек рұқсат етілген маршруттарға {"type":"navigate","hash":"...","label":"..."} немесе {"type":"none"} қайтар.`,
    `5) Дайын үй тапсырмасының толық көшірме жауабын бермей, бағыт-бағдар мен қысқа мысал арқылы үйрет.`,
    `Тек таза JSON қайтар: {"transcript": string, "reply": string, "action": {"type": "none"|"navigate"|"lesson_step"|"open_tool", "hash"?: string, "delta"?: number, "tool"?: string, "label"?: string}}`,
  ].join('\n')

  const parts = []
  if (hasAudio) {
    const { mime, data } = splitDataUrl(body.audio)
    parts.push({ inline_data: { mime_type: mime, data } })
  }
  parts.push({ text: rawText ? `Пайдаланушы айтты: ${rawText}` : 'Аудионы тыңда, қазақша транскрипцияла, әрекетті анықта және жауап бер.' })

  const out = await gemini({
    system,
    contents: [{ role: 'user', parts }],
    json: true,
    temperature: 0.2,
    maxTokens: 380,
    deep: false,
  })

  const transcript = String(out?.transcript || rawText || '').trim()
  const risk = detectRisk(transcript)
  if (risk.level === 'high') {
    const alert = addAlert({ student: name, level: 'high', category: risk.category, excerpt: transcript.slice(0, 160), bot: 'voice-command' })
    return { transcript, reply: crisisReply(name, risk.category, body.age || 'teen'), action: { type: 'none' }, risk, alert, source: 'safety' }
  }
  if (risk.level === 'medium') {
    addAlert({ student: name, level: 'medium', category: risk.category, excerpt: transcript.slice(0, 160), bot: 'voice-command' })
  }

  let action = sanitizeAction(out?.action, role, inLesson)
  let reply = String(out?.reply || '').trim()
  // Егер Gemini транскрипциялап, бірақ локал команданы байқамай қалса — тексеріп аламыз
  if (action.type === 'none' && transcript) {
    const localHit = matchLocalVoiceAction(transcript, role, inLesson)
    if (localHit) {
      action = sanitizeAction(localHit.action, role, inLesson)
      if (!reply) reply = localHit.reply
    }
  }
  if (!reply) reply = 'Түсіндім! Қалай көмектесейін?'

  return { transcript, reply, action, risk, source: 'gemini' }
}

const COMP_CACHE = new Map()
const COMP_TTL = 10 * 60 * 1000

export function buildCompanionPromptParts(body = {}) {
  const mode = body.mode || 'bilgir'
  const lessonId = body.lessonId || 'g8-for'
  const plan = CLASS_PLANS[lessonId]
  const userText = String(body.userText || '').trim().slice(0, 1500)
  const consentedCode = String(body.consentedCode || '').slice(0, 800)
  const stageLabel = String(body.stageLabel || '')
  const stagePrompt = String(body.stagePrompt || '')
  const hintLevel = Number(body.hintLevel || 1)

  const assistantName = mode === 'sergek' ? 'Сергек' : mode === 'sezim' ? 'Сезім' : 'Білгір'
  const pose = mode === 'sergek' ? 'resting' : mode === 'sezim' ? 'listening' : 'explaining'
  const roleDesc = mode === 'sergek'
    ? 'Сен «Сергек» — сабақ үстінде көзге, арқаға және тынысқа 2 минуттық жеңіл үзіліс ұсынатын қамқор көмекшісің.'
    : mode === 'sezim'
      ? 'Сен «Сезім» — оқушының көңіл күйін тыңдап, сабырлы, жылы қолдау беретін көмекшісің. Диагноз қойма.'
      : 'Сен «Білгір» — информатика мен Python сабағында тақырыпқа сай қадамдап, қарапайым қазақша мысалмен түсіндіретін ЖИ тәлімгерсің. Дайын бақылау жауабын көшіріп берме, бірақ нақты мысал мен келесі шағын қадам бер.'

  const lessonSummary = plan
    ? `Сабақ: ${plan.grade}-сынып · «${plan.topic}» (${plan.section}). Кезең: ${stageLabel || 'сабақ барысы'}${stagePrompt ? ` — ${stagePrompt.slice(0, 180)}` : ''}. Бағыт деңгейі: ${hintLevel}/3.`
    : `Сабақ: ${lessonId}.`

  const system = `${roleDesc}\n${lessonSummary}\nЕреже: Тек табиғи қазақ тілінде, өте жинақы 2–4 қысқа сөйлеммен жауап бер.`
  const userPart = consentedCode
    ? `${userText || 'Осы кодымды тексеріп, қатені табуға бағыт берші.'}\n\nPython коды:\n\`\`\`python\n${consentedCode}\n\`\`\``
    : (userText || 'Осы тақырыпты қысқаша түсіндіріп, бағыт берші.')

  return { mode, lessonId, plan, userText, consentedCode, hintLevel, assistantName, pose, system, userPart }
}

export async function runAiCompanionAssist({ body, gemini, fallbackFn, addAlert }) {
  const { mode, lessonId, plan, userText, consentedCode, hintLevel, assistantName, pose, system, userPart } = buildCompanionPromptParts(body)

  const risk = detectRisk(userText)
  if (risk.level === 'high') {
    addAlert({ student: body.name || 'Оқушы', level: 'high', category: risk.category, excerpt: userText.slice(0, 160), bot: `companion-${mode}` })
    return {
      mode,
      assistantName: 'Сезім',
      pose: 'listening',
      reply: crisisReply(body.name || 'Оқушы', risk.category, plan?.ageBand || 'teen'),
      source: 'safety',
      risk,
    }
  }

  // Жиі қайталанатын сұрақтарға 10 минуттық жылдам кэш (< 20 мс)
  const cacheKey = !consentedCode ? `${mode}|${lessonId}|${hintLevel}|${userText.toLowerCase()}` : ''
  if (cacheKey) {
    const hit = COMP_CACHE.get(cacheKey)
    if (hit && Date.now() - hit.at < COMP_TTL) {
      return { mode, assistantName, pose, reply: hit.reply, source: 'gemini', cached: true, risk }
    }
  }

  try {
    const reply = await gemini({
      system,
      contents: [{ role: 'user', parts: [{ text: userPart }] }],
      temperature: 0.4,
      maxTokens: 420,
      deep: false,
    })
    if (cacheKey && reply) {
      if (COMP_CACHE.size > 120) COMP_CACHE.delete(COMP_CACHE.keys().next().value)
      COMP_CACHE.set(cacheKey, { reply, at: Date.now() })
    }
    return { mode, assistantName, pose, reply, source: 'gemini', risk }
  } catch {
    return { ...fallbackFn({ mode, lessonId, hintLevel, userText, consentedCode }), source: 'fallback', risk }
  }
}
