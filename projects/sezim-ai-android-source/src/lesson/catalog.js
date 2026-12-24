// Сабақтар каталогы: әр сынып — ресми оқу жылының 34 аптасы (8 + 8 + 10 + 8) + 2 жылдық апта = 36.
// Апталардың тақырыптары — lesson/curriculum.js (ҰБА бағдарламасы). Толық сабақтар (lesson/data) өз тақырыбының аптасына,
// бұрынғы 39 тақырып (data/informatics.js) атауы сәйкес келетін аптаға «квиз-сабақ» болып қойылады; қалғаны — «дайындалуда».
import { use } from 'react'
import { UNITS, sectionName } from '../data/informatics'
import { CURRICULUM, weeklyPlan, QUARTER_WEEKS, EXTRA_WEEKS, PF } from './curriculum'
// Оқу мақсаттарының мәтіндері (барлық сынып, ~40 KB) — сабақ ашылуын күттірмейді: кейін, кіріспе қадамында жүктеледі
let OBJ = null, OBJ_KK = null, objP = null
export function loadObjectives() {
  return (objP ||= Promise.all([import('./objectives'), import('./objectives.kk')]).then(([a, b]) => { OBJ = a.default; OBJ_KK = b.default; objP.status = 'fulfilled' }, (e) => { objP = null; throw e }))
}

// v3, 7-кезең: сабақ мәтіндері (~800 KB) бір файлда емес — әр сынып өз файлында, тек керек сыныбы жүктеледі.
// Компонент алдымен useGrades([сынып]) шақырады (Suspense), сосын weeksOf / lessonById синхронды жұмыс істейді.
const LOAD = {
  1: () => import('./data/g1'), 2: () => import('./data/g2'), 3: () => import('./data/g3'), 4: () => import('./data/g4'),
  5: () => import('./data/g5'), 6: () => import('./data/g6'),
  7: () => Promise.all([import('./data/g7-bits'), import('./data/g7')]).then(([b, a]) => ({ default: [b.default, ...a.default] })),
  8: () => import('./data/g8'), 9: () => import('./data/g9'), 10: () => import('./data/g10'), 11: () => import('./data/g11'),
}
export const ALL_GRADES = Object.keys(LOAD).map(Number)
const RICH = {}, pending = {}
export function loadGrade(g) {
  g = +g
  if (!LOAD[g]) return DONE
  // Желі үзілсе — келесі әрекетте қайта жүктеледі. status/value — React use() дайын уәдені күттірмей оқиды
  return (pending[g] ||= LOAD[g]().then(m => { if (!m?.default) throw new Error(g + '-сынып деректері жүктелмеді'); RICH[g] = m.default; pending[g].status = 'fulfilled' }, e => { delete pending[g]; throw e }))
}
const DONE = Object.assign(Promise.resolve(), { status: 'fulfilled', value: undefined })
// Құралдар үшін: сыныптар + оқу мақсаттарының мәтіндері
export const loadGrades = (gs = ALL_GRADES) => Promise.all([...gs.map(loadGrade), loadObjectives()])
export const gradeReady = (g) => !LOAD[+g] || !!RICH[+g]
// Сабақ id-інен сынып: g8-bases, g8-bases-2, rev-8-q1
export const gradeOfId = (id) => { const m = /^(?:g|rev-)(\d+)-/.exec(id || ''); return m ? +m[1] : null }
// React: керек сыныптар жүктелгенше күтеді (жоғарыдағы Suspense жүктелу бетін көрсетеді)
// use() әр сынып үшін әрдайым шақырылады (дайын болса — бірден қайтады): React күту алдындағы және кейінгі шақыру санын салыстырады
export function useGrades(gs) { for (const g of new Set(gs.filter(Boolean).map(Number))) use(loadGrade(g)) }
const richOf = (g) => {
  if (!gradeReady(g)) throw new Error(`${g}-сынып деректері әлі жүктелмеді — алдымен useGrades / loadGrade`)
  return RICH[g] || []
}
export const QUARTERS = [QUARTER_WEEKS[0], QUARTER_WEEKS[1], QUARTER_WEEKS[2], QUARTER_WEEKS[3] + EXTRA_WEEKS.length]
export const WEEKS = QUARTERS.reduce((a, b) => a + b, 0)
export { PF }
const GO = { 'lab/binary': 'Екілік код зертханасы', 'lab/maze': 'Робот-лабиринт', 'lab/sort': 'Сұрыптау зертханасы', 'lab/logic': 'Логика зертханасы', 'lab/net': 'Желі зертханасы', 'lab/knn': 'Машиналық оқыту зертханасы', code: 'Ayala Code Coach', 'ai/prompt': 'Промпт зертханасы' }

export const subjectOf = (g) => CURRICULUM[g]?.subject || 'Информатика'
export const curriculumOf = (g) => CURRICULUM[g]
// Қазақша аударма бар болса — сол, әйтпесе бағдарламаның түпнұсқасы (орысша, lang: 'ru')
// Мәтін оқылған сәтте алынады (мақсаттар жүктелмей тұрып апталар құрылса да, кейін дұрыс мәтін көрінеді)
const objectivesFor = (codes = []) => codes.map(code => ({
  code,
  get text() { return OBJ_KK?.[code] || OBJ?.[code] || null },
  get lang() { return OBJ_KK?.[code] ? undefined : 'ru' },
}))

// Бұрынғы тақырыпты сабаққа айналдыру: кіріспе → (зертхана) → квиз → рефлексия
function fromUnit(u, topic) {
  return {
    id: u.id, grade: u.g, title: u.title, icon: u.icon, unit: true, minutes: 20,
    section: topic?.sec || sectionName(u.g, u.sec),
    objectives: topic?.codes?.length ? objectivesFor(topic.codes) : [{ code: u.code || null, text: u.title }],
    goal: [`«${topic?.title || u.title}» тақырыбы бойынша білімімді тексеремін`],
    blocks: u.go ? [{ t: 'platform', platform: 'ayala-lab', title: GO[u.go] || 'Ayala зертханасы', task: 'Алдымен зертханада өзің байқап көр, сосын квизге өт.', href: `#/inf/${u.go}` }] : [],
    quiz: u.qs,
  }
}

// Тақырыптың 2-, 3-сабағы: өз практикасы болса — сол, болмаса платформа тапсырмасы + квиздің басқа ретпен қайталануы
function practiceOf(l, k) {
  const plat = l.blocks.filter(b => b.t === 'platform')
  return { ...l, id: `${l.id}-${k}`, practiceOf: l.id, sample: false, title: `${l.title} — ${k}-сабақ: практика`, hook: null,
    goal: ['Өткен сабақта үйренгенімді практикада қолданамын', 'Қиын жерлерін қайталаймын'],
    blocks: l.practice || plat, quiz: [...(l.quiz || [])].reverse() }
}

// Атау ұқсастығы: 4+ әріпті сөздердің алғашқы 5 әрпі бойынша
// Әр атаудың түбірлері бір рет есептеледі: карта құрылғанда бір атау жүздеген рет салыстырылады (әлсіз телефонда ~0,5 с кететін)
const STEMS = new Map()
const stems = (s) => {
  let r = STEMS.get(s)
  if (!r) STEMS.set(s, r = new Set(s.toLowerCase().replace(/[«»"(),.:;?!–-]/g, ' ').split(/\s+/).filter(w => w.length >= 4).map(w => w.slice(0, 5))))
  return r
}
const overlap = (a, b) => { const A = stems(a), B = stems(b); let n = 0; A.forEach(w => { if (B.has(w)) n++ }); return n }

const cache = new Map()
export function weeksOf(grade) {
  if (cache.has(grade)) return cache.get(grade)
  const C = CURRICULUM[grade], per = C?.perWeek || 1
  const plan = weeklyPlan(grade)
  const weeks = []
  let n = 1
  QUARTER_WEEKS.forEach((W, qi) => {
    const q = qi + 1, items = plan.filter(p => p.q === q)
    const chunks = []
    for (let i = 0; i < items.length; i += per) chunks.push(items.slice(i, i + per))
    while (chunks.length > W) { const last = chunks.pop(); chunks[chunks.length - 1].push(...last) }
    for (let w = 0; w < W; w++) {
      const topics = chunks[w] || []
      const note = topics.length ? null
        : grade === 1 && q <= 2 ? '1-сыныпта пән 2-жартыжылдықтан басталады'
          : grade === 1 && q === 3 ? '1-сыныптардың қосымша демалысы (ақпан)' : 'Резерв апта: қайталау'
      // Аптасына 2+ сағат (10–11-сынып): әр сағат — жеке сабақ түйіні (апта нөмірі ортақ, slot = 1, 2)
      if (per > 1 && topics.length > 1) topics.forEach((t, k) => weeks.push({ week: n, slot: k + 1, quarter: q, topics: [t], note, lesson: null }))
      else weeks.push({ week: n, quarter: q, topics, note, lesson: null })
      n++
    }
  })
  EXTRA_WEEKS.forEach(x => weeks.push({ week: n++, quarter: 4, topics: [{ q: 4, title: x.t, icon: x.icon, codes: [], extra: true }], note: null, lesson: null, extra: true }))

  // Толық сабақтар — өз тақырыбының аптасына; тақырып 2+ аптаға созылса, келесі апталарға практика-сабақ
  const place = (l, topicTitle) => {
    const ws = weeks.filter(w => !w.lesson && w.topics.some(t => t.title === topicTitle))
    ws.forEach((w, k) => {
      const base = { ...l, section: w.topics[0].sec || l.section, objectives: objectivesFor(w.topics.flatMap(t => t.codes)) }
      w.lesson = k === 0 ? base : practiceOf(base, k + 1)
    })
    return ws.length > 0
  }
  for (const l of richOf(grade)) place(l, l.topic)
  // Бұрынғы тақырыптар — атауы ең ұқсас бос аптаға (ұқсастық ≥ 2 сөз, немесе ортақ оқу мақсатының коды)
  for (const u of UNITS.filter(x => x.g === grade)) {
    let best = null, score = 0
    for (const w of weeks) {
      if (w.lesson || !w.topics.length || w.extra || w.topics[0].review) continue
      const s = Math.max(...w.topics.map(t => overlap(u.title, t.title) + (u.code && t.codes.includes(u.code) ? 3 : 0)))
      if (s > score) { score = s; best = w }
    }
    if (best && score >= 2) place(fromUnit(u, best.topics[0]), best.topics[0].title)
  }
  // Тоқсан қорытындысы мен жылдық қайталау — сол кезеңнің сабақтарының сұрақтарынан
  for (const w of weeks) {
    if (w.lesson) continue
    const yearly = w.extra && w.topics[0]?.title.startsWith('Жылдық қайталау')
    if (!w.topics[0]?.review && !yearly) continue
    const src = weeks.filter(x => x.lesson && !x.lesson.review && !x.lesson.practiceOf && (yearly || x.quarter === w.quarter))
    const quiz = src.flatMap(x => (x.lesson.quiz || []).slice(0, yearly ? 1 : 2)).slice(0, yearly ? 14 : 10)
    if (quiz.length >= 3) w.lesson = { id: `rev-${grade}-${yearly ? 'year' : 'q' + w.quarter}`, grade, review: true, icon: yearly ? '🔁' : '📝', minutes: 20,
      title: w.topics[0].title, section: yearly ? 'Жылдық қайталау' : `${w.quarter}-тоқсан`, objectives: [], blocks: [], quiz,
      goal: [yearly ? 'Бір жылда үйренгенімді еске түсіремін' : 'Тоқсанда үйренгенімді өзім тексеремін', 'Қай тақырыпты қайталау керегін білемін'] }
  }
  cache.set(grade, weeks)
  return weeks
}

export function lessonById(id) {
  const base = id.replace(/-\d$/, '')
  const u = UNITS.find(x => x.id === id || x.id === base)
  const grade = gradeOfId(id) || u?.g
  // Сыныбы жүктелмеген (белгісіз үлгідегі) id — бет құламасын, «табылмады» деп қайтарамыз
  if (!grade || !gradeReady(grade)) return null
  const rich = richOf(grade).find(l => l.id === id || l.id === base)
  return weeksOf(grade).find(w => w.lesson?.id === id)?.lesson || (rich?.id === id ? rich : null) || (u?.id === id ? fromUnit(u) : null)
}
