// 04-кезең: Серверлік түсіндірме және жауап кілтін басқару модулі.
// Бағаланатын (тірі сынып) сессияларда мұғалім рұқсат ашпайынша оқушыға жауап кілті мен ресми түсіндірме БЕРІЛМЕЙДІ (HTTP 403).
// Мұғалім ашқаннан кейін түсіндірме қосымша ішінде ашылады және кейінгі әрекетті «тек жаттығу» (practice-only) деп белгілейді.

const EXPLANATIONS = {
  'g2-internet': {
    lessonTitle: 'Интернеттегі қауіпсіздік (D1)',
    items: {
      'd1-q1': { key: 'Үйдің мекенжайы', explanation: 'Үй мекенжайы — жеке ақпарат. Оны бейтаныс адамға немесе ашық чатқа жазуға болмайды (ОМ 2.3.2.1).' },
      'd1-q2': { key: 'Ашпаймыз және сенімді ересекке айтамыз', explanation: 'Күдікті сілтеме фишинг не вирус болуы мүмкін: Тоқта → Баспа → Ересекке көрсет (ОМ 2.3.1.1).' },
      'd1-q3': { key: 'Іздеу немесе мекенжай жолына', explanation: 'Браузердің жоғарғы іздеу/мекенжай жолына қауіпсіз сөз жазып іздейміз (ОМ 2.3.1.1).' },
      'd1-q4': { key: 'Құпия ұстап, бейтаныстарға да, чатқа да жазбау', explanation: 'Құпиясөз — жеке кілт; досыңның құпиясөзін де құпия сақтаймыз (ОМ 2.3.2.1).' },
    },
    workedSummary: 'Үш алтын ереже: Тоқта (күдікті батырманы баспа), Жасыр (мекенжай, телефон, құпиясөз), Ересекке айт.',
  },
  'g3-netiquette': {
    lessonTitle: 'Интернетте қауіпсіз сөйлесу (D2)',
    items: {
      'd2-q1': { key: 'Интернетте сыпайы әрі сыйластықпен сөйлесу ережесі', explanation: 'Нетикет — желідегі әдептілік және сыйластық ережелері (ОМ 3.3.2.1).' },
      'd2-q2': { key: 'Әр қызметтің өз жас ережесі бар — оны ересекпен бірге тексереміз', explanation: 'Платформалардың жас талабы әртүрлі, сондықтан ата-анамен тексеру дұрыс.' },
      'd2-q3': { key: 'Оны жарияламай, жеке түрде сенімді ересекке көрсету', explanation: 'Дәлелді көпшілікке таратпай, тек сенімді ересекке жеке көрсетеміз.' },
      'd2-q4': { key: 'Өтінемін, бүгінгі тапсырманың бетін айта аласың ба? Рақмет!', explanation: 'Сыпайы өтініш «өтінемін», «рақмет» сөздерімен анық әрі мейірімді жазылады.' },
    },
    workedSummary: 'Дөрекі сөйлемді сыпайыға айналдыру: «Өтінемін…», «Рақмет!». Буллингте: жеке қолдау → дәлел сақтау → ересекке көрсету.',
  },
  'g6-ai-ethics': {
    lessonTitle: 'Жасанды интеллектпен өзара әрекеттесу этикасы (D3)',
    items: {
      'd3-q1': { key: 'Адамның келісімі барын және зиян келмейтінін', explanation: 'Келісімсіз сурет жүктеу — жеке дерек пен құқықты бұзу (ОМ 6.3.4.2).' },
      'd3-q2': { key: 'Сенімді ересектен немесе мектептің ресми қолдау арнасынан', explanation: 'Қиын жағдайда сенімді ересек немесе мектеп қолдау арнасы көмектеседі.' },
      'd3-q3': { key: 'Фактіні оқулық не сенімді дереккөз арқылы тексеру', explanation: 'ЖИ сенімді үнмен қателесуі мүмкін, сондықтан факт тексеру міндетті.' },
      'd3-q4': { key: 'Тапсырма ережесіне сай ЖИ көмегін ашық көрсету', explanation: 'Академиялық адалдық: ЖИ үлесін жасырмай, ашық көрсету (ОМ 6.4.1.1).' },
    },
    workedSummary: '3 тірек: Келісім (жеке фото/дерек жоқ) + Дәлел (сенімді дереккөз) + Авторлық (ашық көрсету).',
  },
  'g8-for': {
    lessonTitle: 'for циклі (D4)',
    items: {
      'd4-q1': { key: '4', explanation: 'range(5) тізбегі 0, 1, 2, 3, 4 мәндерін береді; соңғы шекара 5 кірмейді (ОМ 8.3.3.4).' },
      'd4-q2': { key: '[10, 7, 4, 1]', explanation: '10-нан 3-ті азайтып 0-ден үлкендерін аламыз: 10, 7, 4, 1.' },
      'd4-q3': { key: 'False', explanation: '«сәлем» сөзінде «ә» әрпі бар, ал «а» әрпі жоқ → False.' },
      'd4-q4': { key: '10', explanation: 'range(1, 5) = 1, 2, 3, 4; қосындысы 1+2+3+4 = 10 (ОМ 8.3.3.3).' },
    },
    workedSummary: 'Үлгі код (7-ге көбейту): for i in range(1, 11): print(7, "x", i, "=", 7 * i)',
  },
  'g10-sort-algos': {
    lessonTitle: 'Негізгі сұрыптау алгоритмдері (D5)',
    items: {
      'd5-q1': { key: 'O(n²)', explanation: 'Көпіршікті сұрыптауда екі қабатталған цикл ең нашар жағдайда O(n²) уақыт алады (ОМ 10.3.2.1).' },
      'd5-q2': { key: 'Кірістіру сұрыптауы (Insertion)', explanation: 'Дерлік сұрыпталған тізімде Insertion дерлік O(n) жылдамдықпен аяқталады.' },
      'd5-q3': { key: 'Шамамен 100 есе', explanation: 'Квадраттық модельде (10n)² = 100·n² (ОМ 10.3.2.2).' },
      'd5-q4': { key: 'Сұрыпталмаған бөліктің ең кіші элементін таңдап, алдыға қояды', explanation: 'Selection sort әр өтуде минимумды таңдап, 1 рет қана swap жасайды.' },
    },
    workedSummary: '[5, 1, 4, 2, 8] нәтижесі: [1, 2, 4, 5, 8]. Әділ салыстыру үшін a[:] көшірмесінде swap пен shift бөлек есептеледі.',
  },
  'g11-ml': {
    lessonTitle: 'Машиналық оқыту (D6)',
    items: {
      'd6-q1': { key: 'Нысанның өлшенетін сипаттамасы', explanation: 'Feature (белгі) — модель кірісіне берілетін өлшенетін сипаттама (ОМ 11.4.1.1).' },
      'd6-q2': { key: 'Оқыту жиынында нәтиже жоғары, ал тәуелсіз тест жиынында әлсіз', explanation: 'Overfitting — оқыту мысалдарын жаттап алып, жаңа деректерде қателесу.' },
      'd6-q3': { key: 'Шуға және жеке ауытқуларға өте сезімтал болады', explanation: 'Өте кіші k (k=1) бір ғана шулы нүктеге тәуелді болады.' },
      'd6-q4': { key: 'Алдын ала белгіленген (labeled) мысалдарды', explanation: 'Мұғаліммен оқыту (supervised) белгіленген мысалдарды, мұғалімсіз оқыту белгісіз деректерді топтайды (ОМ 11.4.1.2).' },
    },
    workedSummary: 'Q=(5,5): d(A1)=1.0, d(B1)=2.0, d(B2)=3.0, d(A2)=4.0 → k=1 болжамы A, k=3 болжамы B.',
  },
}

// sessionId::lessonId → { released: boolean, releasedAt: number, releasedBy: string }
const releaseState = new Map()

const rKey = (sessionId, lessonId) => `${String(sessionId || 'practice').trim()}::${String(lessonId || '').trim()}`

export function getReleaseStatus(lessonId, sessionId = 'practice') {
  const isPractice = !sessionId || sessionId === 'practice'
  const rec = releaseState.get(rKey(sessionId, lessonId))
  return {
    ok: true,
    lessonId,
    sessionId: sessionId || 'practice',
    graded: !isPractice,
    released: isPractice ? true : !!rec?.released,
    releasedAt: rec?.releasedAt || null,
  }
}

export function setReleaseStatus({ lessonId, sessionId = 'practice', released = true, actorRole = 'teacher' }) {
  if (!['teacher', 'admin'].includes(String(actorRole || ''))) {
    throw Object.assign(new Error('Түсіндірмені тек мұғалім немесе әкімші аша алады'), { status: 403, code: 'FORBIDDEN' })
  }
  if (!EXPLANATIONS[lessonId]) {
    throw Object.assign(new Error('Сабақ табылмады'), { status: 404, code: 'NOT_FOUND' })
  }
  const key = rKey(sessionId, lessonId)
  releaseState.set(key, { released: !!released, releasedAt: released ? Date.now() : null, releasedBy: actorRole })
  return getReleaseStatus(lessonId, sessionId)
}

export function fetchExplanation({ lessonId, sessionId = 'practice', itemId = '', role = 'student', attempted = false }) {
  const pack = EXPLANATIONS[lessonId]
  if (!pack) throw Object.assign(new Error('Сабақ табылмады'), { status: 404, code: 'NOT_FOUND' })
  const isTeacher = ['teacher', 'admin'].includes(String(role || ''))
  const isPractice = !sessionId || sessionId === 'practice'
  const rec = releaseState.get(rKey(sessionId, lessonId))

  if (!isTeacher) {
    if (!isPractice && !rec?.released) {
      throw Object.assign(
        new Error('Бұл бағаланатын сабақ: мұғалім түсіндірмені әлі ашқан жоқ.'),
        { status: 403, code: 'NOT_RELEASED' }
      )
    }
    if (isPractice && !attempted) {
      throw Object.assign(
        new Error('Алдымен өз жауабыңды белгілеп көр, содан кейін түсіндірмені аша аласың.'),
        { status: 403, code: 'ATTEMPT_REQUIRED' }
      )
    }
  }

  const item = itemId ? pack.items[itemId] : null
  return {
    ok: true,
    lessonId,
    sessionId: sessionId || 'practice',
    released: isTeacher || isPractice || !!rec?.released,
    practiceOnlyAfterReveal: !isTeacher,
    itemId: itemId || null,
    key: item?.key || null,
    explanation: item?.explanation || pack.workedSummary,
    workedSummary: pack.workedSummary,
  }
}
