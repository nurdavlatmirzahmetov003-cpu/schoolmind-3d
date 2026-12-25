import type { L } from './i18n';

export type MaterialId = 'PLA' | 'PETG' | 'ABS' | 'ASA' | 'TPU' | 'PA' | 'CF';

export interface MaterialProfile {
  id: MaterialId;
  name: string;
  full: L;
  /** 1..5 educational scales */
  ease: number;
  flexibility: number;
  strength: number;
  heat: number;
  /** illustrative temperatures, °C — NOT verified per brand */
  nozzle: number;
  bed: number;
  /** relative demo speed factor */
  speedFactor: number;
  use: L;
  warning: L;
  defaultColor: string;
  /** visual finish */
  roughness: number;
  sheen: 'matte' | 'gloss' | 'satin';
}

export const MATERIALS: MaterialProfile[] = [
  {
    id: 'PLA',
    name: 'PLA',
    full: { kk: 'Полилактид — бастаушыларға', ru: 'Полилактид — для новичков', en: 'Polylactic acid — beginner friendly' },
    ease: 5, flexibility: 1, strength: 3, heat: 1,
    nozzle: 220, bed: 55, speedFactor: 1,
    use: { kk: 'Макеттер, оқу модельдері, сувенирлер, прототиптер', ru: 'Макеты, учебные модели, сувениры, прототипы', en: 'Models, classroom projects, gifts, prototypes' },
    warning: {
      kk: 'Ыстық көлікте немесе күн астында деформацияланады. Бөлмені желдетіңіз.',
      ru: 'Деформируется в жаркой машине или на солнце. Проветривайте.',
      en: 'Softens in a hot car or direct sun. Keep the room ventilated.',
    },
    defaultColor: '#2f7de1', roughness: 0.55, sheen: 'satin',
  },
  {
    id: 'PETG',
    name: 'PETG',
    full: { kk: 'Гликольмен модификацияланған PET', ru: 'PET, модифицированный гликолем', en: 'Glycol-modified PET' },
    ease: 4, flexibility: 2, strength: 4, heat: 2,
    nozzle: 250, bed: 70, speedFactor: 0.85,
    use: { kk: 'Берік тұрмыстық бұйымдар, ыдыс-қақпақтар, механикалық бөлшектер', ru: 'Прочные бытовые изделия, крышки, механические детали', en: 'Durable household parts, containers, mechanical parts' },
    warning: {
      kk: 'Үстелге қатты жабысуы мүмкін — пластинаға арналған бөлгіш қабатты қолданыңыз. Ылғалды сіңіреді: құрғатып сақтаңыз.',
      ru: 'Может слишком сильно прилипать — используйте разделительный слой. Гигроскопичен: сушите.',
      en: 'Can bond too strongly to some plates — use a release agent as recommended. Absorbs moisture: dry it.',
    },
    defaultColor: '#16b39a', roughness: 0.25, sheen: 'gloss',
  },
  {
    id: 'ABS',
    name: 'ABS',
    full: { kk: 'Акрилонитрил-бутадиен-стирол', ru: 'Акрилонитрил-бутадиен-стирол', en: 'Acrylonitrile butadiene styrene' },
    ease: 2, flexibility: 2, strength: 4, heat: 4,
    nozzle: 260, bed: 90, speedFactor: 0.9,
    use: { kk: 'Корпустар, ыстыққа төзімді бөлшектер, LEGO тәрізді бұйымдар', ru: 'Корпуса, термостойкие детали, изделия как LEGO', en: 'Housings, heat-tolerant parts, LEGO-like items' },
    warning: {
      kk: 'Иісі мен бөлшектері шығады — есік пен қақпақты жабық ұстап, бөлмені міндетті түрде желдетіңіз. Жарылуға бейім.',
      ru: 'Выделяет запах и частицы — держите камеру закрытой и обязательно проветривайте. Склонен к расслоению.',
      en: 'Emits fumes and particles — keep the enclosure closed and ventilate the room. Prone to warping.',
    },
    defaultColor: '#e8e4dc', roughness: 0.6, sheen: 'matte',
  },
  {
    id: 'ASA',
    name: 'ASA',
    full: { kk: 'Акрилонитрил-стирол-акрилат', ru: 'Акрилонитрил-стирол-акрилат', en: 'Acrylonitrile styrene acrylate' },
    ease: 2, flexibility: 2, strength: 4, heat: 4,
    nozzle: 260, bed: 90, speedFactor: 0.9,
    use: { kk: 'Күн сәулесіне төзімді сыртқы бұйымдар', ru: 'Уличные изделия, устойчивые к УФ', en: 'UV-resistant outdoor parts' },
    warning: {
      kk: 'ABS сияқты желдетуді талап етеді. Жабық камерада басқан дұрыс.',
      ru: 'Как и ABS, требует вентиляции. Лучше печатать в закрытой камере.',
      en: 'Needs ventilation like ABS. Print with the enclosure closed.',
    },
    defaultColor: '#3c4048', roughness: 0.7, sheen: 'matte',
  },
  {
    id: 'TPU',
    name: 'TPU',
    full: { kk: 'Термопластикалық полиуретан — иілгіш', ru: 'Термопластичный полиуретан — гибкий', en: 'Thermoplastic polyurethane — flexible' },
    ease: 2, flexibility: 5, strength: 3, heat: 2,
    nozzle: 230, bed: 35, speedFactor: 0.45,
    use: { kk: 'Телефон қаптары, тығыздағыштар, аяқ тіректері', ru: 'Чехлы, уплотнители, ножки', en: 'Phone cases, seals, feet and bumpers' },
    warning: {
      kk: 'Баяу басылады. Жұмсақ түрлері беру жүйесіне сәйкес келмеуі мүмкін — ресми үйлесімділікті тексеріңіз.',
      ru: 'Печатается медленно. Мягкие марки могут не подойти к системе подачи — проверьте совместимость.',
      en: 'Prints slowly. Very soft grades may not suit the feed system — check official compatibility.',
    },
    defaultColor: '#f05a3c', roughness: 0.8, sheen: 'matte',
  },
  {
    id: 'PA',
    name: 'PA / Nylon',
    full: { kk: 'Полиамид (нейлон)', ru: 'Полиамид (нейлон)', en: 'Polyamide (nylon)' },
    ease: 1, flexibility: 3, strength: 5, heat: 4,
    nozzle: 280, bed: 100, speedFactor: 0.7,
    use: { kk: 'Тісті доңғалақтар, ілмектер, жүктелетін бөлшектер', ru: 'Шестерни, крепления, нагруженные детали', en: 'Gears, clips and load-bearing parts' },
    warning: {
      kk: 'Ылғалды өте тез сіңіреді — басар алдында міндетті түрде кептіріңіз. Жоғары температура: сопло ыстық!',
      ru: 'Очень гигроскопичен — обязательно сушите перед печатью. Высокая температура: сопло горячее!',
      en: 'Absorbs moisture very fast — always dry before printing. High temperatures: hot nozzle!',
    },
    defaultColor: '#d9cfb0', roughness: 0.5, sheen: 'satin',
  },
  {
    id: 'CF',
    name: 'PLA-CF / PA-CF',
    full: { kk: 'Көміртек талшықпен күшейтілген', ru: 'Армированные углеволокном', en: 'Carbon-fibre reinforced' },
    ease: 2, flexibility: 1, strength: 5, heat: 3,
    nozzle: 250, bed: 60, speedFactor: 0.75,
    use: { kk: 'Қатты, жеңіл кронштейндер мен дрон бөлшектері', ru: 'Жёсткие лёгкие кронштейны, детали дронов', en: 'Stiff, light brackets and drone parts' },
    warning: {
      kk: 'Абразивті! Тек шыңдалған болат соплоны қолданыңыз. Шаңын жұтпаңыз, кесу/тегістеу кезінде маска киіңіз.',
      ru: 'Абразивный! Только сопло из закалённой стали. Не вдыхайте пыль, при шлифовке используйте маску.',
      en: 'Abrasive! Use a hardened-steel nozzle only. Avoid inhaling dust; wear a mask when sanding.',
    },
    defaultColor: '#26292e', roughness: 0.9, sheen: 'matte',
  },
];

export const MATERIAL_MAP = Object.fromEntries(MATERIALS.map((m) => [m.id, m])) as Record<MaterialId, MaterialProfile>;

export const PALETTE: { hex: string; name: L }[] = [
  { hex: '#2f7de1', name: { kk: 'Көк', ru: 'Синий', en: 'Blue' } },
  { hex: '#16b39a', name: { kk: 'Көгілдір', ru: 'Бирюзовый', en: 'Teal' } },
  { hex: '#f05a3c', name: { kk: 'Қызғылт сары', ru: 'Оранжевый', en: 'Orange' } },
  { hex: '#e8c547', name: { kk: 'Сары', ru: 'Жёлтый', en: 'Yellow' } },
  { hex: '#d6336c', name: { kk: 'Таңқурай', ru: 'Малиновый', en: 'Raspberry' } },
  { hex: '#7b5cff', name: { kk: 'Күлгін', ru: 'Фиолетовый', en: 'Violet' } },
  { hex: '#e8e4dc', name: { kk: 'Ақ', ru: 'Белый', en: 'White' } },
  { hex: '#26292e', name: { kk: 'Қара', ru: 'Чёрный', en: 'Black' } },
];

export const GENERAL_WARNINGS: L[] = [
  {
    kk: 'Желдету: бөлмені үнемі желдетіңіз; ABS/ASA/PA басқанда корпусты жабық ұстаңыз.',
    ru: 'Вентиляция: регулярно проветривайте; при ABS/ASA/PA держите корпус закрытым.',
    en: 'Ventilation: air the room regularly; keep the enclosure closed for ABS/ASA/PA.',
  },
  {
    kk: 'Ыстық беттер: сопло және үстел басып шығарудан кейін де ыстық болады.',
    ru: 'Горячие поверхности: сопло и стол остаются горячими после печати.',
    en: 'Hot surfaces: nozzle and plate stay hot after printing.',
  },
  {
    kk: 'Үстелге жабысу: пластинаны таза ұстаңыз, материалға сай пластина мен желімді таңдаңыз.',
    ru: 'Адгезия: держите пластину чистой, подбирайте пластину и клей под материал.',
    en: 'Bed adhesion: keep the plate clean; match plate type and glue to the material.',
  },
  {
    kk: 'Құрғату: PETG, TPU, PA ылғал сіңіреді — кептіргіште сақтаңыз.',
    ru: 'Сушка: PETG, TPU, PA впитывают влагу — храните в сушилке.',
    en: 'Drying: PETG, TPU and PA absorb moisture — store them dry.',
  },
  {
    kk: 'Сопло үйлесімділігі: абразивті (CF/GF) пластиктерге тек шыңдалған сопло.',
    ru: 'Совместимость сопла: для абразивных (CF/GF) — только закалённое сопло.',
    en: 'Nozzle compatibility: abrasive (CF/GF) filaments need a hardened nozzle.',
  },
];
