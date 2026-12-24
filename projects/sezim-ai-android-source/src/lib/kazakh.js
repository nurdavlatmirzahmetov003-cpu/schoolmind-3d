// Қазақ тілінің грамматикалық және локализация көмекшілері (kk-KZ)
// Қазақ әріптері: Ә Ғ Қ Ң Ө Ұ Ү Һ І / ә ғ қ ң ө ұ ү һ і

const FRONT_VOWELS = /[әеіөүэ]/i
const ALL_VOWELS = /[аәеёиоөуұүыіэюя]/gi
const VOICELESS_OR_HARD = /[пфкқтсшщхцчһбвгд]$/i
const VOWEL_OR_NASAL = /[аәеёиоөуұүыіэюямнң]$/i

/**
 * Сөздің соңғы буынына сай ілік септігінің жалғауын дұрыс қосады:
 * Әсел → Әселдің, Айару → Айарудың, Нұрали → Нұралидің, Дәулет → Дәулеттің
 */
export function genitive(raw) {
  const name = String(raw || 'Бала').trim()
  if (!name) return 'Баланың'
  const vowels = name.match(ALL_VOWELS)
  const lastVowel = vowels ? vowels[vowels.length - 1] : 'а'
  const isFront = FRONT_VOWELS.test(lastVowel) && !/[и]$/i.test(name) ? true : /[әеіөүэ]/i.test(lastVowel)
  // «Нұрали», «Әли» сияқты соңғы дауыстысы «и» болатын есімдер жіңішке жалғанады
  const soft = isFront || /и$/i.test(lastVowel)
  if (VOICELESS_OR_HARD.test(name)) return name + (soft ? 'тің' : 'тың')
  if (VOWEL_OR_NASAL.test(name)) return name + (soft ? 'нің' : 'ның')
  return name + (soft ? 'дің' : 'дың')
}

export const ROLE_KK = {
  student: 'Оқушы',
  teacher: 'Мұғалім',
  parent: 'Ата-ана',
  admin: 'Әкімші',
}

export const AGE_KK = {
  kid: '7–12 жас',
  teen: '13–17 жас',
  adult: '18+',
}

export function fmtDateKK(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('kk-KZ', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function fmtDateTimeKK(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('kk-KZ', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function fmtNumKK(n) {
  return Number(n || 0).toLocaleString('kk-KZ')
}

// Баяндаманың Қосымша Д бөліміндегі 6 негізгі 45 минуттық ашық сабақ (D1–D6)
export const FEATURED_LESSONS = [
  {
    id: 'g2-internet',
    grade: 2,
    code: 'D1',
    icon: '🛡️',
    title: 'Интернеттегі қауіпсіздік',
    existingTitle: 'Интернетте қауіпсіз іздеу',
    subject: 'Цифрлық сауаттылық және жасанды интеллект',
    term: '1-тоқсан',
    section: 'Компьютерлер мен бағдарламалар',
    textbookRef: 'Алматыкітап · 2-сабақ, 21–23-беттер',
    objectives: ['2.3.1.1', '2.3.2.1'],
    minutes: 45,
    split: '25 мин Ayala · 20 мин мұғалім',
    ageBand: 'kid',
  },
  {
    id: 'g3-netiquette',
    grade: 3,
    code: 'D2',
    icon: '💬',
    title: 'Интернетте қауіпсіз сөйлесу',
    existingTitle: 'Желіде сыпайы әрі қауіпсіз сөйлесу',
    subject: 'Цифрлық сауаттылық және жасанды интеллект',
    term: '1-тоқсан',
    section: 'Компьютер қалай жұмыс істейді',
    textbookRef: 'Алматыкітап · 6–7-тақырып, 21–28-беттер',
    objectives: ['3.3.2.1'],
    minutes: 45,
    split: '25 мин Ayala · 20 мин мұғалім',
    ageBand: 'kid',
  },
  {
    id: 'g6-ai-ethics',
    grade: 6,
    code: 'D3',
    icon: '🤖',
    title: 'Жасанды интеллектпен өзара әрекеттесу этикасы',
    existingTitle: 'ЖИ этикасы және онлайн қауіптер',
    subject: 'Информатика және жасанды интеллект',
    term: '1-тоқсан',
    section: 'Аппараттық және бағдарламалық қамтамасыз ету',
    textbookRef: 'Алматыкітап · §1.2, 10–13-беттер',
    objectives: ['6.3.4.2', '6.4.1.1'],
    minutes: 45,
    split: '25 мин Ayala · 20 мин мұғалім',
    ageBand: 'teen',
  },
  {
    id: 'g8-for',
    grade: 8,
    code: 'D4',
    icon: '🔂',
    title: 'for циклі',
    existingTitle: 'for циклі, range() және in',
    subject: 'Информатика және жасанды интеллект',
    term: '3-тоқсан',
    section: 'Python тілінде циклдік алгоритмдерді бағдарламалау',
    textbookRef: 'Алматыкітап · §4.1, 78–82-беттер',
    objectives: ['8.3.3.3', '8.3.3.4'],
    minutes: 45,
    split: '25 мин Ayala · 20 мин мұғалім',
    ageBand: 'teen',
  },
  {
    id: 'g10-sort-algos',
    grade: 10,
    code: 'D5',
    icon: '🫧',
    title: 'Негізгі сұрыптау алгоритмдері',
    existingTitle: 'Көпіршікті, таңдау және кірістіру сұрыптауы',
    subject: 'Информатика',
    term: '2-тоқсан',
    section: 'Алгоритмдеу және бағдарламалау',
    textbookRef: 'Алматыкітап · §3.11–3.12, 92–97-беттер',
    objectives: ['10.3.2.1', '10.3.2.2'],
    minutes: 45,
    split: '25 мин Ayala · 20 мин мұғалім',
    ageBand: 'adult',
  },
  {
    id: 'g11-ml',
    grade: 11,
    code: 'D6',
    icon: '📈',
    title: 'Машиналық оқыту',
    existingTitle: 'Машиналық оқыту: деректерден үйрену',
    subject: 'Информатика',
    term: '1-тоқсан',
    section: 'Жасанды интеллект',
    textbookRef: 'Алматыкітап · §1.3–1.6, 16–29-беттер',
    objectives: ['11.4.1.1', '11.4.1.2'],
    minutes: 45,
    split: '25 мин Ayala · 20 мин мұғалім',
    ageBand: 'adult',
  },
]

// 6 ҚМЖ сабағына арналған Flow презентация PDF және 16:9 инфографика суреттері
export const LESSON_MATERIALS = {
  'g2-internet': { pdf: '/materials/D1_2-synyp_Flow_10slayd.pdf', img: '/materials/D1_2-synyp_Internet_kauipsizdik_Infografika_16x9.jpg' },
  'g3-netiquette': { pdf: '/materials/D2_3-synyp_Flow_10slayd.pdf', img: '/materials/D2_3-synyp_Netiket_Infografika_16x9.jpg' },
  'g6-ai-ethics': { pdf: '/materials/D3_6-synyp_Flow_10slayd.pdf', img: '/materials/D3_6-synyp_ZHI_etikasy_Infografika_16x9.jpg' },
  'g8-for': { pdf: '/materials/D4_8-synyp_Flow_10slayd.pdf', img: '/materials/D4_8-synyp_Python_for_cikli_Infografika_16x9.jpg' },
  'g10-sort-algos': { pdf: '/materials/D5_10-synyp_Flow_10slayd.pdf', img: '/materials/D5_10-synyp_Suryptau_algoritmderi_Infografika_16x9.jpg' },
  'g11-ml': { pdf: '/materials/D6_11-synyp_Flow_10slayd.pdf', img: '/materials/D6_11-synyp_Mashinalyk_okytu_kNN_Infografika_16x9.jpg' },
}
