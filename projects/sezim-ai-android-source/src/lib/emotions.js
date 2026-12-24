// 8 негізгі эмоция, жергілікті морфологиялық-сөздік талдау, қазақша эталондық тест жиыны және ұсыныстар

// Түстер мен реті — макеттегі 8 кристалл бойынша
export const EMOTIONS = {
  joy: { kk: 'Қуаныш', emoji: '😄', color: '#3FB8F5', light: '#BFEAFF', dark: '#1E8FD6', grad: 'from-sky-300 to-sky-500', valence: 2 },
  sadness: { kk: 'Мұң', emoji: '😢', color: '#F27FC0', light: '#FFD3EC', dark: '#D9559F', grad: 'from-pink-300 to-pink-500', valence: -2 },
  fear: { kk: 'Қорқыныш', emoji: '😨', color: '#F5A524', light: '#FFE2A8', dark: '#DB7F0B', grad: 'from-amber-300 to-orange-400', valence: -1.5 },
  anger: { kk: 'Ашу', emoji: '😠', color: '#F25A6E', light: '#FFC4CC', dark: '#D3344B', grad: 'from-rose-300 to-red-500', valence: -1.5 },
  surprise: { kk: 'Таңғалу', emoji: '😲', color: '#F7C548', light: '#FFF0BF', dark: '#E0A21A', grad: 'from-yellow-200 to-amber-400', valence: 0.5 },
  anxiety: { kk: 'Мазасыздық', emoji: '😟', color: '#3CC9B4', light: '#BDF2E8', dark: '#169C88', grad: 'from-teal-200 to-teal-400', valence: -1 },
  calm: { kk: 'Тыныштық', emoji: '😌', color: '#8E8CF2', light: '#DCDBFF', dark: '#6764D8', grad: 'from-indigo-200 to-indigo-400', valence: 1 },
  disappointment: { kk: 'Көңілсіздік', emoji: '😞', color: '#A07CE8', light: '#E3D6FF', dark: '#7A52CC', grad: 'from-violet-300 to-violet-500', valence: -1 },
}
export const EMO_KEYS = Object.keys(EMOTIONS)

// Кеңейтілген қазақша + орысша сөздік түбірлер
const LEX = {
  joy: [
    'қуан', 'бақыт', 'керемет', 'тамаша', 'жақсы өтті', 'күлді', 'жеңдік', 'жеңдім', 'ұнады', 'рахат',
    'сүйін', 'көңілді', 'шаттық', 'мақтан', 'бес алдым', 'жоғары балл', 'мереке', 'сыйлық', 'рахмет',
    'қуаныш', 'күшті', 'ғажап', 'арманым орындал', 'рад', 'счастлив', 'супер', 'отлично', 'ура',
  ],
  calm: [
    'тыныш', 'сабыр', 'жайлы', 'жай ғана', 'байсалды', 'демалдым', 'жеңілдеп', 'бейбіт', 'бірқалыпты',
    'жақсы ұйықтадым', 'серуендеп', 'тынығып', 'уайымсыз', 'спокой', 'норм', 'ровно', 'умиротвор',
  ],
  surprise: [
    'таңғал', 'күтпеген', 'кенеттен', 'ойламаппын', 'мүмкін емес', 'вау', 'ойпырмай', 'рас па',
    'сенбей тұрмын', 'тосынсый', 'таң қал', 'шок', 'неожидан', 'удив',
  ],
  anxiety: [
    'мазасыз', 'алаңда', 'қобалж', 'уайым', 'стресс', 'толқып', 'емтихан', 'бақылау жұмыс', 'үлгермей',
    'дедлайн', 'ұйықтай алмай', 'жүрегім соғып', 'тыным жоқ', 'қорқып күтіп', 'не болар екен',
    'тревож', 'волну', 'нервнич', 'пережива',
  ],
  fear: [
    'қорқ', 'қорқыныш', 'үрей', 'сескен', 'қауіп', 'жүрексін', 'шошып', 'қараңғы', 'жалғыз қалудан',
    'тітіркен', 'дірілдеп', 'страш', 'боюсь', 'испуг', 'ужас',
  ],
  disappointment: [
    'көңілсіз', 'көңілім түсті', 'көңілім қалды', 'орындай алмадым', 'нашар', 'жеңілдім', 'жеңіліп',
    'сәтсіз', 'үміт ақтал', 'өкінем', 'өкініш', 'алмадым', 'болмай қалды', 'шаршадым', 'түк шықпады',
    'разочар', 'не получилось', 'обидно', 'жаль',
  ],
  sadness: [
    'мұң', 'жылад', 'жылағым', 'жалғызбын', 'жалғызсыра', 'сағын', 'қайғы', 'ренжі', 'жабырқа',
    'көңілім жоқ', 'ешкім түсінбейді', 'ауыр тиді', 'жүрегім ауыр', 'мұңай', 'груст', 'плач', 'одинок', 'печал',
  ],
  anger: [
    'ашу', 'ашулы', 'ашулан', 'ыза', 'жынды', 'жыным кел', 'әділетсіз', 'жек көр', 'тиісті', 'мазақ',
    'айқайла', 'төзімім таусыл', 'шаршатты бәрі', 'бесит', 'злюсь', 'злость', 'раздраж',
  ],
}

const EMOJI_MAP = {
  joy: ['😄', '😊', '🥳', '🎉', '😁', '🤩', '❤️', '✨'],
  calm: ['😌', '🌿', '🧘', '☀️', '🍃'],
  surprise: ['😲', '😮', '🤯', '😱', '❗'],
  anxiety: ['😟', '😰', '😥', '⏳'],
  fear: ['😨', '😰', '🫣'],
  disappointment: ['😞', '😔', '😕', '🥀'],
  sadness: ['😢', '😭', '💔', '🥺'],
  anger: ['😠', '😡', '🤬', '💢'],
}

// Болымсыз тіркестер (мысалы: «қуанбадым» -> disappointment/sadness, «жақсы емес» -> disappointment)
const NEGATIONS = [
  { re: /қуанбад|қуана алмад|көңілді емес|жақсы емес|ұнамады/i, to: 'disappointment', drop: 'joy' },
  { re: /тыныш емес|сабыр сақтай алмад|ұйықтай алмад/i, to: 'anxiety', drop: 'calm' },
  { re: /қорықпайм/i, to: 'calm', drop: 'fear' },
]

export function localAnalyze(text) {
  const raw = String(text || '')
  const t = raw.toLowerCase()
  const scores = Object.fromEntries(EMO_KEYS.map(k => [k, 0]))
  const matched = []

  for (const [k, words] of Object.entries(LEX)) {
    for (const w of words) {
      if (t.includes(w)) {
        const weight = w.includes(' ') ? 2.6 : w.length > 5 ? 2 : 1.2
        scores[k] += weight
        matched.push({ k, w })
      }
    }
  }

  for (const [k, list] of Object.entries(EMOJI_MAP)) {
    for (const em of list) if (raw.includes(em)) scores[k] += 1.5
  }

  for (const n of NEGATIONS) {
    if (n.re.test(t)) {
      scores[n.drop] = Math.max(0, scores[n.drop] - 2.5)
      scores[n.to] += 2.4
      matched.push({ k: n.to, w: t.match(n.re)?.[0] || '' })
    }
  }

  if (/!{2,}/.test(t)) {
    if (scores.anger > 0) scores.anger += 0.8
    else if (scores.surprise > 0) scores.surprise += 0.8
    else if (scores.joy > 0) scores.joy += 0.6
  }
  if (/\?{2,}|!\?/.test(t)) {
    scores.surprise += 0.7
    scores.anxiety += 0.4
  }

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [top, topScore] = sorted[0]
  const total = sorted.reduce((s, [, v]) => s + v, 0)

  if (!topScore) {
    return {
      emotion: 'calm',
      confidence: 28,
      secondary: null,
      scores,
      explanation: 'Мәтінде айқын эмоция белгісі аз болды, сондықтан сабырлы күй ретінде бағаланды. Өз сезіміңді төменнен нақтылап таңдай аласың.',
      evidence: '—',
      question: 'Қазір ішкі күйің қандай эмоцияға жақынырақ?',
      source: 'local',
    }
  }

  const second = sorted[1][1] >= topScore * 0.35 && sorted[1][1] > 0 ? sorted[1][0] : null
  const dominance = topScore / Math.max(topScore, total)
  const conf = Math.min(82, Math.round(44 + dominance * 34 + Math.min(6, topScore * 1.5)))
  const e = EMOTIONS[top]
  const evWord = matched.find(m => m.k === top)?.w || LEX[top].find(w => t.includes(w)) || ''

  return {
    emotion: top,
    secondary: second,
    confidence: conf,
    scores,
    source: 'local',
    explanation: `Сен қазір ${e.kk.toLowerCase()} сезінуің мүмкін${second ? `, сондай-ақ аздап ${EMOTIONS[second].kk.toLowerCase()} байқалады` : ''}. Бұл — сөздік талдау болжамы, соңғы шешім өзіңде.`,
    evidence: evWord ? `«${evWord}…»` : '—',
    question: 'Осы бағалау ішкі сезіміңмен сәйкес келе ме?',
  }
}

// Қазақша 16 сөйлемнен тұратын эталондық тексеру жиыны (8 эмоция × 2)
export const KAZAKH_TEST_SET = [
  { text: 'Бүгін информатикадан олимпиадада бірінші орын алдым, қатты қуанып тұрмын!', expected: 'joy' },
  { text: 'Достарыммен футбол ойнап, керемет көңілді демалдық 😄', expected: 'joy' },
  { text: 'Саябақта жайлы серуендеп, жаным тынышталып қалды.', expected: 'calm' },
  { text: 'Бүгін бәрі бірқалыпты, ешқандай уайым жоқ, сабырлымын.', expected: 'calm' },
  { text: 'Ойламаппын! Мұғалім кенеттен бізге тосынсый жасады, таңғалдым!', expected: 'surprise' },
  { text: 'Вау, мына кодтың бір секундта жұмыс істегеніне сенбей тұрмын!', expected: 'surprise' },
  { text: 'Ертең қорытынды бақылау жұмысы, үлгермеймін бе деп қатты қобалжып жүрмін.', expected: 'anxiety' },
  { text: 'Дедлайн жақындап қалды, ұйықтай алмай мазасызданып отырмын.', expected: 'anxiety' },
  { text: 'Қараңғы көшеде жалғыз жүргенде қатты қорқып кеттім.', expected: 'fear' },
  { text: 'Сахнаға шығар алдында жүрегім дірілдеп, үрей билеп тұр.', expected: 'fear' },
  { text: 'Бүгін есепті орындай алмадым, көңілім түсіп кетті.', expected: 'disappointment' },
  { text: 'Көп дайындалсам да жеңіліп қалдым, үмітім ақталмады.', expected: 'disappointment' },
  { text: 'Ең жақын досым басқа қалаға көшіп кетті, қатты сағынып мұңайып отырмын.', expected: 'sadness' },
  { text: 'Бүгін мені ешкім түсінбеді, жалғызсырап жылағым келді.', expected: 'sadness' },
  { text: 'Мені бекерден-бекер кінәлағаны әділетсіз, қатты ашуым келді!', expected: 'anger' },
  { text: 'Сыныптасым мазақ қылғанда жыным келіп, ашуландым.', expected: 'anger' },
]

let cachedBench = null
export function evaluateLexiconBenchmark() {
  if (cachedBench) return cachedBench
  let correct = 0
  const details = KAZAKH_TEST_SET.map(item => {
    const r = localAnalyze(item.text)
    const ok = r.emotion === item.expected
    if (ok) correct++
    return { ...item, predicted: r.emotion, confidence: r.confidence, ok }
  })
  cachedBench = {
    total: KAZAKH_TEST_SET.length,
    correct,
    accuracy: Math.round((correct / KAZAKH_TEST_SET.length) * 100),
    details,
  }
  return cachedBench
}

// Эмоцияға сай ұсыныстар
export const RECS = {
  joy: { music: 'Көңілді әуен — «Күн нұры» плейлисті', breath: 'Қуанышты сақтау: 3 терең тыныс және алғыс айту', quote: 'Қуаныш бөліскенде еселенеді!', actions: ['Досыңа жақсы жаңалықты айт', 'Күнделікке жеңісіңді жаз', 'Біреуге жылы сөз айт'] },
  calm: { music: 'Табиғат дыбыстары — орман', breath: '4-4-4-4 «шаршы» тыныс', quote: 'Тыныштық — ішкі күштің белгісі.', actions: ['Жаңа нәрсе үйрен', 'Кітап оқы', 'Жоспар құр'] },
  surprise: { music: 'Қызықты lo-fi', breath: '1 минут баяу тыныс', quote: 'Таңғалу — жаңа білімнің есігі.', actions: ['Неге таңғалғаныңды жаз', 'Досыңмен талқыла', 'Сұрақ қой'] },
  anxiety: { music: 'Жаңбыр дыбысы', breath: '4-7-8 тыныс: 4 дем ал, 7 ұста, 8 шығар', quote: 'Бір қадам — үлкен жолдың басы. Бәрін бірден шешпей-ақ қой.', actions: ['5-4-3-2-1 жаттығуы', 'Тапсырманы 3 кішкене бөлікке бөл', 'Сенімді адаммен сөйлес'] },
  fear: { music: 'Теңіз толқыны', breath: '«Шаршы» тыныс 2 минут', quote: 'Батылдық — қорқыныштың жоқтығы емес, оған қарамай қадам басу.', actions: ['Қорқынышыңды атап жаз', 'Қауіпсіз жерде екеніңді тексер', 'Ересек адамға айт'] },
  disappointment: { music: 'Жұмсақ фортепиано', breath: '3 минут баяу тыныс', quote: 'Қате — оқудың бір бөлігі. Келесі жолы жақсырақ болады.', actions: ['Не үйренгеніңді жаз', 'Тапсырманы Білгірмен бірге талда', 'Өзіңді мақта: тырыстың!'] },
  sadness: { music: 'Жылы акустика', breath: '4-6 тыныс: 4 дем ал, 6 шығар', quote: 'Мұң мәңгі емес. Бұлттың ар жағында күн бар.', actions: ['Жақын адамыңмен сөйлес', 'Серуенге шық', 'Сезімге жаз'] },
  anger: { music: 'Сабырлы барабан ырғағы', breath: '10-ға дейін санап, баяу тыныс', quote: 'Ашу — дауыл, сабыр — кеме.', actions: ['Қағазға ашуыңды жаз да, жыртып таста', '20 рет секір', 'Кейін сабырмен сөйлес'] },
}

export const REASONS = ['Сабақ', 'Достар', 'Отбасы', 'Денсаулық', 'Спорт', 'Ұйқы', 'Хобби', 'Әлеуметтік желі', 'Ауа райы', 'Басқа']

export const LEVELS = [
  { stage: 0, min: 1, kk: 'Нәресте бот', scale: 0.7 },
  { stage: 1, min: 3, kk: 'Кіші бот', scale: 0.8 },
  { stage: 2, min: 6, kk: 'Жасөспірім бот', scale: 0.9 },
  { stage: 3, min: 10, kk: 'Батыр бот', scale: 1 },
  { stage: 4, min: 15, kk: 'Аңыз бот', scale: 1.08 },
]
export const levelFromXp = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 40)) + 1
export const xpForLevel = (lvl) => (lvl - 1) ** 2 * 40
export const stageFromLevel = (lvl) => [...LEVELS].reverse().find(s => lvl >= s.min) || LEVELS[0]
