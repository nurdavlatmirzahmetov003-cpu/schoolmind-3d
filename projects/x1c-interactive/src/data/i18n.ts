/**
 * Translation layer (Қазақша default, Русский, English).
 */
export type Lang = 'kk' | 'ru' | 'en';
export type L = Record<Lang, string>;

export const LANGS: { id: Lang; label: string; full: string }[] = [
  { id: 'kk', label: 'ҚАЗ', full: 'Қазақша' },
  { id: 'ru', label: 'РУС', full: 'Русский' },
  { id: 'en', label: 'ENG', full: 'English' },
];

export const tr = (l: L, lang: Lang) => l[lang] ?? l.en;

const ui = {
  // Clean concise single-line navigation tabs
  navOverview: { kk: '3D Принтер', ru: '3D-принтер', en: '3D Printer' },
  navDisassembly: { kk: 'Бөлшектеу', ru: 'Разборка', en: 'Disassembly' },
  navLesson: { kk: 'Практикалық сабақ', ru: 'Урок: от и до', en: 'Step-by-Step Lesson' },
  navLab: { kk: 'Басып шығару', ru: 'Лаборатория', en: 'Print Lab' },
  navMaterials: { kk: 'Материалдар', ru: 'Материалы', en: 'Materials' },
  navEcosystem: { kk: 'Бағдарламалар & Сынақ', ru: 'ПО и Тест', en: 'Software & Quiz' },
  navPresentation: { kk: 'Презентация', ru: 'Презентация', en: 'Present' },

  skipToContent: { kk: 'Мазмұнға өту', ru: 'К содержимому', en: 'Skip to content' },
  liteMode: { kk: 'Эко', ru: 'Эко', en: 'Lite' },
  liteModeHint: {
    kk: 'Әлсіз компьютерлерге арналған жеңіл графика режимі',
    ru: 'Облегчённый режим графики для слабых ПК',
    en: 'Lightweight graphics mode for low-power devices',
  },
  demoMode: { kk: 'DEMO', ru: 'DEMO', en: 'DEMO' },

  // Overview / Hero
  heroKicker: {
    kk: 'Интерактивті 3D тренажер · Bambu Lab X1-Carbon',
    ru: 'Интерактивный 3D-тренажёр · Bambu Lab X1-Carbon',
    en: 'Interactive 3D Trainer · Bambu Lab X1-Carbon',
  },
  heroTitle1: { kk: 'X1C', ru: 'X1C', en: 'X1C' },
  heroTitle2: { kk: 'INSIDE THE PRINT', ru: 'INSIDE THE PRINT', en: 'INSIDE THE PRINT' },
  heroLead: {
    kk: 'Принтерді айналдырып қараңыз, есігін ашыңыз немесе кез келген бөлшекті кезек-кезекпен жеке таңдап зерттеңіз — артық жазулар көріністі жаппайды.',
    ru: 'Вращайте принтер, открывайте дверцу и изучайте каждую деталь по очереди без нагромождения надписей.',
    en: 'Orbit the printer, open the door, and inspect every mechanism one at a time without overlapping label clutter.',
  },
  heroCtaLesson: { kk: 'Қадамдық сабақты бастау', ru: 'Начать пошаговый урок', en: 'Start Step-by-Step Lesson' },
  heroCtaDisassembly: { kk: 'Бөлшектеп көру', ru: 'Разобрать по слоям', en: 'Explore Disassembly' },
  heroCtaLab: { kk: '3D басып шығару', ru: 'Запустить 3D-печать', en: 'Open Print Lab' },
  heroStat1: { kk: 'жұмыс көлемі', ru: 'область печати', en: 'build volume' },
  heroStat2: { kk: 'макс. жылдамдық', ru: 'макс. скорость', en: 'max speed' },
  heroStat3: { kk: 'сенсорлы экран', ru: 'сенсорный экран', en: 'touchscreen' },
  reconstructionBadge: {
    kk: 'Оқу реконструкциясы · ресми CAD емес',
    ru: 'Учебная реконструкция · не официальный CAD',
    en: 'Educational reconstruction · not official CAD',
  },

  // Viewer controls
  viewerTitle: { kk: 'Бөлшек төлқұжаты', ru: 'Паспорт детали', en: 'Component Inspector' },
  viewerHint: {
    kk: 'Сол жақ батырма: айналдыру · Дөңгелек: жақындату · Оң жақ: жылжыту · Бөлшекті басыңыз',
    ru: 'ЛКМ: вращение · Колесо: зум · ПКМ: сдвиг · Нажмите на деталь',
    en: 'Left-drag: orbit · Wheel: zoom · Right-drag: pan · Click any part',
  },
  openDoor: { kk: 'Есікті ашу', ru: 'Открыть дверцу', en: 'Open door' },
  closeDoor: { kk: 'Есікті жабу', ru: 'Закрыть дверцу', en: 'Close door' },
  liftTop: { kk: 'Қақпақты ашу', ru: 'Поднять крышку', en: 'Lift top' },
  lowerTop: { kk: 'Қақпақты жабу', ru: 'Опустить крышку', en: 'Lower top' },
  shellSolid: { kk: 'Корпус: толық', ru: 'Корпус: сплошной', en: 'Shell: solid' },
  shellXray: { kk: 'Корпус: рентген', ru: 'Корпус: рентген', en: 'Shell: X-ray' },
  shellHidden: { kk: 'Корпус: ашу', ru: 'Корпус: скрыт', en: 'Shell: hidden' },
  explode: { kk: 'Бөлшектеу', ru: 'Разобрать', en: 'Explode' },
  assemble: { kk: 'Қайта жинау', ru: 'Собрать', en: 'Assemble' },
  pinDots: { kk: 'Нүктелер', ru: 'Точки', en: 'Pin dots' },
  filamentRoute: { kk: 'Филамент жолы', ru: 'Путь пластика', en: 'Filament path' },
  isolate: { kk: 'Тек осы бөлшек', ru: 'Только эта деталь', en: 'Isolate part' },
  resetView: { kk: 'Бастапқы көрініс', ru: 'Сбросить вид', en: 'Reset view' },
  home: { kk: 'Қалпына келтіру', ru: 'Сброс', en: 'Reset' },
  autoRotate: { kk: 'Авто-айналу', ru: 'Автоповорот', en: 'Auto-rotate' },
  cameraViews: { kk: 'Ракурс', ru: 'Ракурс', en: 'Camera' },
  viewExterior: { kk: 'Жалпы', ru: 'Общий', en: 'Exterior' },
  viewFront: { kk: 'Алды', ru: 'Спереди', en: 'Front' },
  viewInterior: { kk: 'Іші', ru: 'Внутри', en: 'Interior' },
  viewRear: { kk: 'Арты', ru: 'Сзади', en: 'Rear' },
  viewPlate: { kk: 'Үстел', ru: 'Стол', en: 'Bed' },
  viewToolhead: { kk: 'Басы (Head)', ru: 'Головка', en: 'Toolhead' },

  stepByStepParts: { kk: 'Бөлшектерді кезекпен таныстыру', ru: 'Изучение деталей по очереди', en: 'One-by-One Part Guide' },
  allPartsList: { kk: 'Барлық 16 бөлшек тізімі', ru: 'Список всех 16 деталей', en: 'All 16 components' },
  partPurpose: { kk: 'Не үшін қажет?', ru: 'Назначение', en: 'Purpose' },
  partStage: { kk: 'Қай кезде жұмыс істейді?', ru: 'Этап работы', en: 'Active stage' },
  partNote: { kk: 'Қауіпсіздік және күтім', ru: 'Безопасность и уход', en: 'Safety & care' },
  close: { kk: 'Жабу', ru: 'Закрыть', en: 'Close' },
  focus: { kk: 'Жақындату', ru: 'Приблизить', en: 'Focus camera' },
  noPartSelected: {
    kk: '3D принтердегі кез келген тетікті басыңыз немесе төмендегі «Кезекпен көрсету» батырмасын басыңыз — әр бөлшекті шатастырмай жеке-жеке көрсетеді.',
    ru: 'Нажмите на любую деталь на 3D-принтере или запустите поочерёдный показ ниже — каждая деталь подсвечивается отдельно без путаницы.',
    en: 'Click any part directly on the 3D printer or use the sequential guide below to inspect one part at a time.',
  },
  seqStart: { kk: '1-бөлшектен бастап кезекпен көрсету', ru: 'Показать по очереди с 1-й детали', en: 'Start 1-by-1 walkthrough' },
  next: { kk: 'Келесі', ru: 'Далее', en: 'Next' },
  prev: { kk: 'Алдыңғы', ru: 'Назад', en: 'Back' },
  finish: { kk: 'Аяқтау', ru: 'Готово', en: 'Finish' },

  // Disassembly Studio page
  disPageTitle: { kk: 'Принтерді қабаттар мен бөлшектерге бөлу', ru: 'Пошаговая разборка на слои и узлы', en: 'Step-by-Step Layer Disassembly' },
  disPageLead: {
    kk: 'Әр қадамда бір ғана қабат ашылып, камера дәл сол бөлшекті түсіндіреді. Соңында «Қайта жинау» арқылы принтерді бастапқы қалпына келтіріңіз.',
    ru: 'На каждом шаге отделяется один узел, а камера показывает именно его. В конце соберите принтер одной кнопкой.',
    en: 'Each step separates a single subassembly, focuses the camera on it, and explains its role before reassembling.',
  },
  disAutoPlay: { kk: 'Авто-бөлшектеу', ru: 'Авто-разборка', en: 'Auto-step' },
  disReassemble: { kk: 'Толық қайта жинау', ru: 'Собрать обратно', en: 'Reassemble all' },
  disLayerFilters: { kk: 'Қабаттарды қосу / өшіру', ru: 'Слои конструкции', en: 'Layer visibility' },
  layerShell: { kk: 'Алюминий корпус', ru: 'Алюминиевый корпус', en: 'Aluminium shell' },
  layerGlass: { kk: 'Шыны есік пен қақпақ', ru: 'Стеклянные панели', en: 'Glass panels' },
  layerMotion: { kk: 'CoreXY және Бас', ru: 'CoreXY и головка', en: 'CoreXY & toolhead' },
  layerBed: { kk: 'Үстел және Z осі', ru: 'Стол и ось Z', en: 'Bed & Z-axis' },
  layerFilament: { kk: 'Катушка және PTFE', ru: 'Катушка и PTFE', en: 'Spool & PTFE' },
  disassembly: { kk: 'Бөлшектеу деңгейі', ru: 'Уровень разборки', en: 'Disassembly slider' },
  disassemblyNote: {
    kk: 'Ескерту: Бұл оқу визуализациясы (жөндеу нұсқаулығы емес). Нақты принтерді ресми нұсқаулықсыз бөлшектемеңіз.',
    ru: 'Примечание: Это учебная визуализация, а не инструкция по ремонту.',
    en: 'Note: Educational visualization only — not repair instructions.',
  },
  stage: { kk: 'Қадам', ru: 'Шаг', en: 'Stage' },
  assembled: { kk: 'Толық жиналған', ru: 'Полностью собран', en: 'Fully assembled' },

  // Lesson page ("От и До")
  lessonKicker: { kk: 'Интерактивті практикалық сабақ · От и До', ru: 'Интерактивный практикум · От и До', en: 'Interactive Hands-On Lesson · End to End' },
  lessonTitle: { kk: 'Токқа қосудан дайын бұйымға дейін — 8 қадам', ru: 'От розетки до готовой детали — 8 шагов', en: 'From Power Plug to Finished Object — 8 Steps' },
  lessonLead: {
    kk: 'Әр қадамдағы әрекетті өзіңіз орындап көріңіз: принтерді токқа қосыңыз, Wi-Fi мен QR арқылы телефонды жалғаңыз, модель мен лентаны таңдап, басып шығарыңыз!',
    ru: 'Выполните каждый шаг сами: включите питание, подключите Wi-Fi и телефон по QR, выберите модель и пластик и напечатайте деталь!',
    en: 'Perform every step interactively: plug in AC power, join Wi-Fi, scan the QR code with your phone, slice a model, load filament, and print!',
  },
  lessonActionDone: { kk: 'Орындалды ✓', ru: 'Выполнено ✓', en: 'Completed ✓' },
  lessonAutoRun: { kk: 'Авто-көрсетілім', ru: 'Авто-показ', en: 'Auto-play lesson' },

  modelSource: { kk: 'Модель', ru: 'Модель', en: 'Model' },
  procedural: { kk: '3D Жоғары дәлдік', ru: '3D Высокая точность', en: 'High-Detail 3D' },
  blenderGlb: { kk: 'Blender GLB', ru: 'Blender GLB', en: 'Blender GLB' },
  glbMissing: {
    kk: 'public/models/x1c.glb әлі генерацияланбаған (README қараңыз).',
    ru: 'Файл public/models/x1c.glb не создан (см. README).',
    en: 'public/models/x1c.glb not generated yet (see README).',
  },
  glbNote: {
    kk: 'GLB режимі қосулы.',
    ru: 'Режим GLB активен.',
    en: 'GLB mode active.',
  },
  keyboard: { kk: 'Пернелер', ru: 'Клавиши', en: 'Shortcuts' },
  keyboardHelp: {
    kk: 'D есік · T қақпақ · E бөлшектеу · X корпус · F филамент · R қалпына · 1–6 ракурс',
    ru: 'D дверца · T крышка · E разборка · X корпус · F филамент · R сброс · 1–6 ракурс',
    en: 'D door · T lid · E explode · X shell · F filament · R reset · 1–6 views',
  },
  loading3d: { kk: '3D студия жүктелуде…', ru: 'Загрузка 3D-студии…', en: 'Loading 3D studio…' },
  webglFail: {
    kk: 'Бұл браузерде WebGL өшірулі. Төменде түпнұсқа фото көрсетілген.',
    ru: 'WebGL недоступен. Показано эталонное фото.',
    en: 'WebGL is unavailable. Showing reference photo.',
  },
  retry: { kk: 'Қайталау', ru: 'Повторить', en: 'Retry' },

  // Specs & comparison
  specsTitle: { kk: 'Техникалық сипаттамалар', ru: 'Технические характеристики', en: 'Technical Specifications' },
  specsNote: {
    kk: 'Өндірушінің жарияланған деректері бойынша.',
    ru: 'По опубликованным данным производителя.',
    en: 'Per manufacturer published specifications.',
  },
  pipelineTitle: { kk: 'Цифрлық файлдан нақты затқа дейін', ru: 'От файла к реальному предмету', en: 'From Digital File to Physical Object' },
  pipelineLead: { kk: '7 кезеңдік өндіріс тізбегі', ru: 'Цепочка из 7 этапов', en: '7-stage workflow pipeline' },
  compareTitle: { kk: 'Түпнұсқа фото мен 3D реконструкция', ru: 'Фото оригинала и 3D-реконструкция', en: 'Reference Photos vs 3D Reconstruction' },
  compareLead: {
    kk: 'Жоба иесі ұсынған нақты X1-Carbon суреттері және біздің интерактивті 3D модель.',
    ru: 'Реальные фотографии X1-Carbon и наша интерактивная 3D-модель.',
    en: 'Owner-supplied reference photos alongside the interactive 3D reconstruction.',
  },
  comparePhotoFront: { kk: 'Алдыңғы көрініс', ru: 'Вид спереди', en: 'Front view' },
  comparePhotoSide: { kk: 'Бүйір / артқы көрініс', ru: 'Вид сбоку / сзади', en: 'Side / rear view' },
  compareModel: { kk: '3D модельде сол бұрыштан ашу', ru: 'Открыть этот ракурс в 3D', en: 'Open matching 3D angle' },
  compareHonest: {
    kk: 'Сыртқы пропорциялар (389×389×457 мм), экран, есік, PEI үстел және катушка фотосуреттерге сәйкес жасалған. Ішкі тораптар оқуға түсінікті болу үшін жеңілдетілген.',
    ru: 'Внешние пропорции (389×389×457 мм), экран, дверца, стол PEI и катушка выполнены по фото. Внутренние узлы упрощены для наглядности.',
    en: 'Exterior proportions (389×389×457 mm), screen, door, PEI plate, and spool follow the photos. Internal mechanisms are simplified for clarity.',
  },

  // Lab
  labKicker: { kk: 'Интерактивті 3D басып шығару симуляторы', ru: 'Интерактивный симулятор 3D-печати', en: 'Interactive 3D Print Simulator' },
  labTitle: { kk: 'Виртуалды басып шығару зертханасы', ru: 'Лаборатория виртуальной печати', en: 'Virtual Printing Lab' },
  labLead: {
    kk: 'Модельді, пластик түрін, түсін және қабат қалыңдығын таңдап, «Бастау» басыңыз — қабаттардың қалай өсетінін өз көзіңізбен бақылаңыз.',
    ru: 'Выберите модель, материал, цвет и толщину слоя и нажмите «Старт» — наблюдайте послойную печать вживую.',
    en: 'Pick an object, filament, colour, and layer height, then press Start to watch real-time layer-by-layer printing.',
  },
  simLabel: {
    kk: 'Симуляция — көрнекі оқу мәндері',
    ru: 'Симуляция — учебные значения',
    en: 'Simulation — illustrative values',
  },
  selectObject: { kk: '3D Модель таңдау', ru: 'Выбор 3D-модели', en: 'Select 3D Model' },
  selectMaterial: { kk: 'Филамент (лента) түрі', ru: 'Тип филамента', en: 'Filament Material' },
  filamentColor: { kk: 'Лента түсі', ru: 'Цвет пластика', en: 'Filament Colour' },
  layerHeight: { kk: 'Қабат қалыңдығы', ru: 'Высота слоя', en: 'Layer Height' },
  demoSpeed: { kk: 'Симуляция жылдамдығы', ru: 'Скорость демо', en: 'Demo Speed' },
  infill: { kk: 'Ішкі тор (Infill)', ru: 'Заполнение (Infill)', en: 'Infill Density' },
  nameText: { kk: 'Табличкадағы жазу (A–Z, А–Я, 0–9)', ru: 'Текст таблички (A–Z, А–Я, 0–9)', en: 'Nameplate text (A–Z, 0–9)' },
  start: { kk: 'Басып шығаруды бастау', ru: 'Запустить печать', en: 'Start Print' },
  pause: { kk: 'Кідірту', ru: 'Пауза', en: 'Pause' },
  resume: { kk: 'Жалғастыру', ru: 'Продолжить', en: 'Resume' },
  restart: { kk: 'Басынан', ru: 'Сначала', en: 'Restart' },
  reset: { kk: 'Тоқтату', ru: 'Сброс', en: 'Reset' },
  timeline: { kk: 'Қабаттар шкаласы (қолмен жылжыту)', ru: 'Шкала слоёв (прокрутка)', en: 'Layer timeline scrubber' },
  showPath: { kk: 'Сопло ізі', ru: 'Путь сопла', en: 'Toolpath' },
  showFinished: { kk: 'Дайын түрі', ru: 'Готовый вид', en: 'Finished part' },
  cutaway: { kk: 'Ішкі кесінді (Infill)', ru: 'Разрез (Infill)', en: 'Cutaway infill' },
  digital: { kk: 'Цифрлық 3D модель', ru: 'Цифровая модель', en: 'Digital CAD' },
  printed: { kk: 'Басылған бұйым', ru: 'Печатная деталь', en: 'Printed part' },
  beforeAfter: { kk: 'Режим', ru: 'Режим', en: 'View mode' },
  phase: { kk: 'Кезең', ru: 'Стадия', en: 'Stage' },
  layer: { kk: 'Қабат', ru: 'Слой', en: 'Layer' },
  progress: { kk: 'Орындалуы', ru: 'Прогресс', en: 'Progress' },
  nozzle: { kk: 'Сопло', ru: 'Сопло', en: 'Nozzle' },
  bed: { kk: 'Үстел', ru: 'Стол', en: 'Bed' },
  speed: { kk: 'Жылдамдық', ru: 'Скорость', en: 'Speed' },
  estimate: { kk: 'Шамамен уақыт', ru: 'Оценка времени', en: 'Est. time' },
  cameraCard: { kk: 'Ішкі камера мониторы', ru: 'Монитор камеры', en: 'Chamber Monitor' },
  demoVisualization: { kk: 'DEMO ВИЗУАЛИЗАЦИЯ — нақты бейнеағын емес', ru: 'DEMO-ВИЗУАЛИЗАЦИЯ — не реальный поток', en: 'DEMO VISUALIZATION — not a live stream' },
  slicingNote: {
    kk: 'Қабаттар осы оқу модельдерінің математикалық қимасынан есептеледі. Кез келген күрделі .STL кесу үшін Bambu Studio қолданылады.',
    ru: 'Слои вычисляются из геометрии учебных моделей. Для произвольных .STL используется Bambu Studio.',
    en: 'Layers are sliced from these demo geometries. Use Bambu Studio for arbitrary .STL files.',
  },
  followCamera: { kk: 'Үстелді жақындату', ru: 'Крупно стол', en: 'Zoom to bed' },
  minutes: { kk: 'мин', ru: 'мин', en: 'min' },
  hours: { kk: 'сағ', ru: 'ч', en: 'h' },

  // Materials
  materialsKicker: { kk: 'Материалтану зертханасы', ru: 'Лаборатория материалов', en: 'Filament Material Lab' },
  materialsTitle: { kk: 'Филамент ленталары және олардың қасиеттері', ru: 'Филаменты и их свойства', en: 'Filaments & Material Properties' },
  materialsLead: {
    kk: 'Катушканы және түсті таңдаңыз — ол принтердегі катушкаға, түтікке және басылатын модельге бірден қолданылады.',
    ru: 'Выберите катушку и цвет — они сразу применятся к принтеру и печатаемой детали.',
    en: 'Select a spool and colour — it syncs immediately with the 3D printer and print lab.',
  },
  ease: { kk: 'Басу жеңілдігі', ru: 'Простота печати', en: 'Ease of printing' },
  flexibility: { kk: 'Иілгіштік', ru: 'Гибкость', en: 'Flexibility' },
  strength: { kk: 'Беріктік', ru: 'Прочность', en: 'Strength' },
  heat: { kk: 'Ыстыққа төзімділік', ru: 'Термостойкость', en: 'Heat resistance' },
  typicalUse: { kk: 'Не жасайды?', ru: 'Применение', en: 'Typical uses' },
  illustrativeTemps: {
    kk: 'Үлгі температуралар (нақты катушка қорабынан тексеріңіз)',
    ru: 'Ориентировочные температуры (сверяйте с катушкой)',
    en: 'Illustrative temperatures (verify with spool profile)',
  },
  safetyTitle: { kk: 'Қауіпсіздік ережелері', ru: 'Правила безопасности', en: 'Safety guidelines' },
  useInLab: { kk: 'Осы материалмен басып көру →', ru: 'Печатать этим материалом →', en: 'Print with this filament →' },
  selected: { kk: 'Белсенді', ru: 'Выбран', en: 'Selected' },

  // Troubleshooting & Ecosystem
  troubleTitle: { kk: 'Жиі кездесетін мәселелерді шешу', ru: 'Решение частых проблем', en: 'Troubleshooting Guide' },
  connectivityNote: {
    kk: 'Ескерту: Жұптастыру қадамдары микробағдарлама нұсқасына қарай сәл өзгеруі мүмкін. Бастапқы қосылуға 2,4 ГГц Wi-Fi ыңғайлы.',
    ru: 'Порядок привязки может отличаться по версии прошивки. Для первичной настройки удобна сеть Wi-Fi 2,4 ГГц.',
    en: 'Pairing flows vary by firmware version; 2.4 GHz Wi-Fi is recommended for initial setup.',
  },
  softwareKicker: { kk: 'Ресми экожүйе және білім тексеру', ru: 'Официальное ПО и проверка знаний', en: 'Software Ecosystem & Assessment' },
  softwareTitle: { kk: 'Бағдарламалар, Салыстыру және Сынып сынағы', ru: 'Программы, Сравнение и Тест', en: 'Software, Photo Comparison & Quiz' },
  softwareLead: {
    kk: '3D модель жасаудан бастап принтерді басқаруға дейінгі ресми құралдар мен қорытынды тест.',
    ru: 'Официальные инструменты от моделирования до отправки на печать и итоговый тест.',
    en: 'Official tools from 3D modelling to slicing, photo comparison, and a classroom quiz.',
  },
  platform: { kk: 'Платформа', ru: 'Платформа', en: 'Platform' },
  tasks: { kk: 'Не істейді?', ru: 'Задачи', en: 'Supported tasks' },
  role: { kk: 'Процестегі орны', ru: 'Роль', en: 'Workflow role' },
  inDemo: { kk: 'Біздің тренажерде', ru: 'В тренажёре', en: 'In this trainer' },
  openSite: { kk: 'Ресми бетке өту', ru: 'Официальный сайт', en: 'Official website' },
  trademark: {
    kk: 'Bambu Lab, X1-Carbon, Bambu Studio, Bambu Handy және MakerWorld — Bambu Lab сауда белгілері. Blender — Blender Foundation, Tinkercad — Autodesk белгісі. Бұл тәуелсіз оқу тренажеры.',
    ru: 'Bambu Lab, X1-Carbon, Bambu Studio, Bambu Handy и MakerWorld — товарные знаки Bambu Lab. Независимый учебный проект.',
    en: 'Bambu Lab, X1-Carbon, Bambu Studio, Bambu Handy and MakerWorld are trademarks of Bambu Lab. Independent educational project.',
  },
  deviceTitle: { kk: 'Жұмыс режимі (Адаптер шекарасы)', ru: 'Режим работы (Граница адаптера)', en: 'Device Mode Boundary' },
  deviceDemo: { kk: 'Demo симуляция', ru: 'Demo-симуляция', en: 'Demo Simulation' },
  deviceReal: { kk: 'Нақты принтер', ru: 'Реальный принтер', en: 'Real Hardware' },
  deviceDemoText: {
    kk: 'Қауіпсіз оқу режимі: барлық қозғалыс пен температура браузерде есептеледі, сыртқы құрылғыға ешқандай сигнал жіберілмейді.',
    ru: 'Безопасный учебный режим: все движения и температуры моделируются в браузере.',
    en: 'Safe classroom mode: all motion and telemetry are simulated locally in the browser.',
  },
  deviceNotConfigured: {
    kk: 'Нақты құрылғы қосылмаған (Адаптер оқшауланған)',
    ru: 'Реальное устройство не настроено (Адаптер изолирован)',
    en: 'Real device integration not configured',
  },
  deviceNotConfiguredText: {
    kk: 'Құпия деректерді қорғау және кездейсоқ команда жібермеу үшін аппараттық басқару өшірілген (src/simulation/deviceAdapter.ts).',
    ru: 'Для защиты учётных данных и исключения случайных команд аппаратное управление изолировано (src/simulation/deviceAdapter.ts).',
    en: 'Hardware control is isolated behind src/simulation/deviceAdapter.ts so demo controls never issue real machine commands.',
  },
  referencesTitle: { kk: 'Ресми дереккөздер мен дәлдік туралы', ru: 'Официальные источники и точность', en: 'Official References & Accuracy' },

  // Presentation & Quiz
  presKicker: { kk: 'Мұғалім мен оқушыға арналған экран режимі', ru: 'Режим для проектора и доски', en: 'Projector & Classroom Mode' },
  presTitle: { kk: 'Толық экранды презентация режимі', ru: 'Полноэкранная презентация', en: 'Full-Screen Guided Presentation' },
  presLead: {
    kk: 'Артық батырмалар жасырылады, 3D принтер өзі бұрылып, ашылып, басып шығаруды көрсетеді, ал төменде дайын баяндама мәтіні шығады.',
    ru: 'Лишние панели скрываются, 3D-принтер сам поворачивается и печатает, а внизу выводятся заметки докладчика.',
    en: 'Hides UI chrome, animates camera & mechanisms automatically, and displays speaker notes for class.',
  },
  presStart: { kk: 'Презентацияны ашу', ru: 'Запустить презентацию', en: 'Launch Presentation' },
  presKeys: {
    kk: '→ / Бос орын — келесі · ← — алдыңғы · A — авто · N — мәтін · Esc — шығу',
    ru: '→ / Пробел — далее · ← — назад · A — авто · N — заметки · Esc — выход',
    en: '→ / Space next · ← back · A auto · N notes · Esc exit',
  },
  presAuto: { kk: 'Авто', ru: 'Авто', en: 'Auto' },
  presNotes: { kk: 'Мұғалім мәтіні', ru: 'Текст спикера', en: 'Speaker notes' },
  presExit: { kk: 'Шығу', ru: 'Выход', en: 'Exit' },
  presScriptTitle: { kk: 'Сабақта айтылатын түсіндірме', ru: 'Пояснение для класса', en: 'Classroom narration' },
  quizTitle: { kk: 'Білімді тексеру (3 сұрақ)', ru: 'Проверка знаний (3 вопроса)', en: 'Classroom Challenge (3 Questions)' },
  quizLead: { kk: 'Сабақты қаншалықты меңгергеніңізді тексеріңіз', ru: 'Проверьте, как вы усвоили тему', en: 'Quick check on slicing, materials, and calibration' },
  quizCorrect: { kk: 'Жарайсың, дұрыс!', ru: 'Отлично, верно!', en: 'Correct!' },
  quizWrong: { kk: 'Қате — түсіндірмені оқыңыз:', ru: 'Не совсем так:', en: 'Not quite:' },
  quizScore: { kk: 'Ұпай', ru: 'Счёт', en: 'Score' },
  quizRestart: { kk: 'Қайта тапсыру', ru: 'Пройти заново', en: 'Reset quiz' },
  checklistTitle: { kk: 'Сабақ алдындағы дайындық тізімі', ru: 'Чек-лист перед уроком', en: 'Pre-class Checklist' },
  footerNote: {
    kk: 'X1C / INSIDE THE PRINT — оқу-танымдық 3D тренажер. Барлық көрсеткіштер симуляция болып табылады.',
    ru: 'X1C / INSIDE THE PRINT — учебный 3D-тренажёр. Все показатели являются симуляцией.',
    en: 'X1C / INSIDE THE PRINT — educational 3D simulator. All telemetry values are illustrative.',
  },
} satisfies Record<string, L>;

export type UIKey = keyof typeof ui;
export const UI: Record<UIKey, L> = ui;
