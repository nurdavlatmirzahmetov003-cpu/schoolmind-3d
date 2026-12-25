import type { L } from './i18n';

export type Vec3 = [number, number, number];

export interface CameraPreset {
  position: Vec3;
  target: Vec3;
}

/** Scene units: 1 unit = 100 mm. Printer is centred on X/Z, floor at Y = 0. */
export const CAMERA_PRESETS = {
  exterior: { position: [6.4, 5.1, 7.8], target: [0, 2.25, 0] },
  front: { position: [0, 2.6, 8.9], target: [0, 2.3, 0] },
  interior: { position: [2.1, 3.2, 5.3], target: [0, 2.2, 0] },
  rear: { position: [-4.9, 5.0, -7.0], target: [-0.4, 2.9, -1.4] },
  plate: { position: [0.7, 4.2, 4.4], target: [0, 2.25, 0] },
  toolhead: { position: [1.5, 3.8, 3.1], target: [0, 3.15, 0] },
  powerRear: { position: [3.2, 2.1, -5.8], target: [1.1, 0.65, -1.9] },
  screenClose: { position: [-1.05, 4.15, 4.15], target: [-0.95, 4.0, 1.95] },
  compareFront: { position: [1.4, 3.5, 8.8], target: [0, 2.25, 0] },
  compareSide: { position: [-8.0, 6.2, 3.3], target: [0, 2.0, 0] },
  presentationIntro: { position: [7.2, 4.2, 7.4], target: [0, 2.3, 0] },
} satisfies Record<string, CameraPreset>;

export type CameraPresetId = keyof typeof CAMERA_PRESETS;

export type PartId =
  | 'body_shell'
  | 'glass_front_door'
  | 'glass_top'
  | 'touchscreen'
  | 'build_plate'
  | 'print_head'
  | 'nozzle'
  | 'extruder'
  | 'motion_system'
  | 'z_axis'
  | 'spool'
  | 'ptfe_tube'
  | 'fan_left'
  | 'chamber_fan'
  | 'chamber_camera'
  | 'frame';

export interface PartInfo {
  id: PartId;
  name: L;
  short: L;
  purpose: L;
  stage: L;
  note: L;
  camera: CameraPreset;
  /** disassembly stage (1..6) in which this part moves out; 0 = never */
  stage3d: number;
}

export const PARTS: PartInfo[] = [
  {
    id: 'body_shell',
    name: { kk: 'Корпус (қабық)', ru: 'Корпус', en: 'Enclosure shell' },
    short: { kk: 'Алюминий мен болаттан жасалған жабық корпус', ru: 'Закрытый корпус из алюминия и стали', en: 'Closed aluminium-and-steel enclosure' },
    purpose: {
      kk: 'Механизмді қорғайды, ішкі ауаны жылы ұстап, ABS/ASA сияқты пластиктердің жарылуын азайтады, шу мен шаңды төмендетеді.',
      ru: 'Защищает механику, удерживает тёплый воздух внутри (меньше трещин у ABS/ASA), снижает шум и пыль.',
      en: 'Protects the mechanics, keeps warm air inside (less warping for ABS/ASA) and reduces noise and dust.',
    },
    stage: { kk: 'Бүкіл басып шығару бойы', ru: 'Весь процесс печати', en: 'Entire print' },
    note: {
      kk: 'Желдету саңылауларын жаппаңыз. Корпусты құрғақ шүберекпен сүртіңіз.',
      ru: 'Не перекрывайте вентиляцию. Протирайте корпус сухой тканью.',
      en: 'Do not block ventilation openings. Wipe with a dry cloth.',
    },
    camera: { position: [6.6, 5.6, 8.2], target: [0, 2.25, 0] },
    stage3d: 4,
  },
  {
    id: 'glass_front_door',
    name: { kk: 'Алдыңғы шыны есік', ru: 'Передняя стеклянная дверца', en: 'Front glass door' },
    short: { kk: 'Сол жақ топсадағы күңгірт шыны', ru: 'Тонированное стекло на левой петле', en: 'Tinted glass on a left-side hinge' },
    purpose: {
      kk: 'Басып шығаруды көруге мүмкіндік береді және камера ішіндегі жылуды сақтайды. Дайын бұйымды алу үшін ашылады.',
      ru: 'Позволяет наблюдать за печатью и сохраняет тепло камеры. Открывается, чтобы забрать готовую деталь.',
      en: 'Lets you watch the print while keeping chamber heat in. Opens to remove the finished part.',
    },
    stage: { kk: 'Дайындық және бұйымды алу', ru: 'Подготовка и извлечение детали', en: 'Preparation and part removal' },
    note: {
      kk: 'Басып шығару кезінде есікті ашпаңыз: ішіндегі бөлшектер ыстық және қозғалыста болады.',
      ru: 'Не открывайте во время печати: детали внутри горячие и движутся.',
      en: 'Avoid opening during printing: parts inside are hot and moving.',
    },
    camera: { position: [3.2, 3.0, 8.4], target: [0, 2.0, 1.9] },
    stage3d: 2,
  },
  {
    id: 'glass_top',
    name: { kk: 'Үстіңгі шыны қақпақ', ru: 'Верхняя стеклянная крышка', en: 'Top glass lid' },
    short: { kk: 'Көтерілетін жоғарғы панель', ru: 'Поднимаемая верхняя панель', en: 'Lift-off top panel' },
    purpose: {
      kk: 'Камераны жоғарыдан жабады. PLA басқанда артық жылуды шығару үшін кейде көтеріледі (нұсқаулыққа сәйкес).',
      ru: 'Закрывает камеру сверху. При печати PLA её иногда приподнимают для отвода тепла (по рекомендации).',
      en: 'Closes the chamber from above. Sometimes lifted for PLA to release excess heat (follow official guidance).',
    },
    stage: { kk: 'Камера температурасын басқару', ru: 'Управление температурой камеры', en: 'Chamber temperature control' },
    note: {
      kk: 'Қақпақтың үстіне зат қоймаңыз. Шыны — абайлап ұстаңыз.',
      ru: 'Не кладите предметы на крышку. Стекло — обращайтесь бережно.',
      en: 'Do not place objects on the lid. Handle the glass carefully.',
    },
    camera: { position: [3.8, 8.2, 5.0], target: [0, 4.3, 0] },
    stage3d: 1,
  },
  {
    id: 'touchscreen',
    name: { kk: '5 дюймдік сенсорлы экран', ru: '5-дюймовый сенсорный экран', en: '5-inch touchscreen' },
    short: { kk: 'Принтердің басқару панелі', ru: 'Панель управления принтером', en: 'On-printer control panel' },
    purpose: {
      kk: 'Желіге қосылу, филаментті жүктеу, калибрлеу, файлды таңдау және басып шығаруды бақылау осы жерден жасалады.',
      ru: 'Подключение к сети, загрузка филамента, калибровка, выбор файла и контроль печати.',
      en: 'Network setup, filament loading, calibration, file selection and print monitoring.',
    },
    stage: { kk: 'Баптау, жүктеу, бақылау', ru: 'Настройка, загрузка, контроль', en: 'Setup, loading, monitoring' },
    note: {
      kk: 'Экранды тек құрғақ, жұмсақ матамен тазалаңыз.',
      ru: 'Чистите экран только сухой мягкой тканью.',
      en: 'Clean the screen only with a soft dry cloth.',
    },
    camera: { position: [-1.4, 4.2, 4.6], target: [-1.0, 3.95, 1.9] },
    stage3d: 3,
  },
  {
    id: 'build_plate',
    name: { kk: 'Басып шығару үстелі', ru: 'Печатный стол', en: 'Build plate' },
    short: { kk: '256 × 256 мм, магнитті алмалы пластина', ru: '256 × 256 мм, съёмная магнитная пластина', en: '256 × 256 mm removable magnetic plate' },
    purpose: {
      kk: 'Бұйым осы бетте қабат-қабатымен өседі. Үстел жылытылады, ал Z осі бойынша әр қабаттан кейін төмен түседі.',
      ru: 'На этой поверхности деталь растёт слой за слоем. Стол нагревается и после каждого слоя опускается по оси Z.',
      en: 'The object grows on this surface layer by layer. The bed is heated and moves down along Z after every layer.',
    },
    stage: { kk: 'Қыздыру, калибрлеу, басып шығару', ru: 'Нагрев, калибровка, печать', en: 'Heating, calibration, printing' },
    note: {
      kk: 'Басып шығарудан кейін үстел ыстық! Суығанын күтіп, пластинаны майлы саусақпен ұстамаңыз.',
      ru: 'После печати стол горячий! Дождитесь остывания и не трогайте поверхность жирными пальцами.',
      en: 'The plate is hot after printing! Let it cool and avoid touching the surface with greasy fingers.',
    },
    camera: { position: [0.6, 4.6, 4.6], target: [0, 2.3, 0] },
    stage3d: 6,
  },
  {
    id: 'print_head',
    name: { kk: 'Басып шығару басы (toolhead)', ru: 'Печатающая головка', en: 'Toolhead' },
    short: { kk: 'Экструдер, ыстық ұш, желдеткіштер, сенсорлар', ru: 'Экструдер, хотэнд, вентиляторы, датчики', en: 'Extruder, hotend, fans and sensors' },
    purpose: {
      kk: 'XY жазықтығында қозғалып, балқыған пластикті жіңішке жолақ етіп салады. Ішінде салқындату желдеткіштері және LiDAR сияқты сенсорлар бар.',
      ru: 'Движется в плоскости XY и укладывает расплавленный пластик тонкой линией. Внутри — вентиляторы охлаждения и датчики, включая LiDAR.',
      en: 'Travels in the XY plane laying molten plastic in thin lines. Houses cooling fans and sensors including LiDAR.',
    },
    stage: { kk: 'Басып шығару', ru: 'Печать', en: 'Printing' },
    note: {
      kk: 'Жұмыс кезінде қолмен ұстамаңыз — жоғары жылдамдықпен қозғалады.',
      ru: 'Не трогайте во время работы — движется на высокой скорости.',
      en: 'Do not touch during operation — it moves at high speed.',
    },
    camera: { position: [1.6, 4.0, 3.2], target: [0, 3.1, 0] },
    stage3d: 6,
  },
  {
    id: 'nozzle',
    name: { kk: 'Ыстық ұш және сопло', ru: 'Хотэнд и сопло', en: 'Hotend & nozzle' },
    short: { kk: 'Шыңдалған болат сопло, 0,4 мм', ru: 'Сопло из закалённой стали, 0,4 мм', en: 'Hardened-steel nozzle, 0.4 mm' },
    purpose: {
      kk: 'Филаментті балқытып, жіңішке тесік арқылы сығып шығарады. Шыңдалған болат абразивті (көміртек талшықты) пластиктерге төзімдірек.',
      ru: 'Плавит филамент и выдавливает его через узкое отверстие. Закалённая сталь устойчивее к абразивным (углеволоконным) пластикам.',
      en: 'Melts the filament and extrudes it through a small opening. Hardened steel tolerates abrasive (carbon-fibre) filaments better.',
    },
    stage: { kk: 'Қыздыру және басып шығару', ru: 'Нагрев и печать', en: 'Heating and printing' },
    note: {
      kk: 'Сопло 300 °C-қа дейін қызуы мүмкін. Ауыстыруды тек суыған кезде, ресми нұсқаулық бойынша жасаңыз.',
      ru: 'Сопло нагревается до 300 °C. Меняйте только на остывшем принтере по официальной инструкции.',
      en: 'The nozzle can reach 300 °C. Replace only when cold, following the official guide.',
    },
    camera: { position: [0.9, 3.2, 2.2], target: [0, 2.95, 0] },
    stage3d: 0,
  },
  {
    id: 'extruder',
    name: { kk: 'Экструдер (беру аймағы)', ru: 'Экструдер (зона подачи)', en: 'Extruder feed area' },
    short: { kk: 'Филаментті тартып беретін тісті доңғалақтар', ru: 'Шестерни, подающие филамент', en: 'Gears that push the filament' },
    purpose: {
      kk: 'PTFE түтікпен келген филаментті ұстап, ыстық ұшқа нақты мөлшерде итереді. Шығару дәлдігі осыған байланысты.',
      ru: 'Захватывает филамент из PTFE-трубки и подаёт его в хотэнд точными порциями. От этого зависит точность подачи.',
      en: 'Grips the filament arriving through the PTFE tube and pushes precise amounts into the hotend.',
    },
    stage: { kk: 'Жүктеу және басып шығару', ru: 'Загрузка и печать', en: 'Loading and printing' },
    note: {
      kk: 'Филаментті күшпен итермеңіз; экрандағы «жүктеу» функциясын қолданыңыз.',
      ru: 'Не проталкивайте филамент силой; используйте функцию «загрузка» на экране.',
      en: 'Never force filament; use the on-screen load function.',
    },
    camera: { position: [1.2, 4.3, 2.4], target: [0, 3.5, 0] },
    stage3d: 0,
  },
  {
    id: 'motion_system',
    name: { kk: 'CoreXY қозғалыс жүйесі', ru: 'Система движения CoreXY', en: 'CoreXY motion system' },
    short: { kk: 'Көміртек өзектер, белдіктер, қозғалтқыштар', ru: 'Карбоновые стержни, ремни, моторы', en: 'Carbon rods, belts and motors' },
    purpose: {
      kk: 'Екі қозғалтқыш екі белдік арқылы басты X және Y бағытында жылдам әрі дәл жылжытады. Жеңіл көміртек өзектер жоғары үдеуге мүмкіндік береді.',
      ru: 'Два мотора через два ремня быстро и точно двигают головку по X и Y. Лёгкие карбоновые стержни позволяют высокие ускорения.',
      en: 'Two motors drive two belts to move the toolhead quickly and precisely in X and Y. Light carbon rods allow high acceleration.',
    },
    stage: { kk: 'Калибрлеу және басып шығару', ru: 'Калибровка и печать', en: 'Calibration and printing' },
    note: {
      kk: 'Белдіктердің керілуін тек ресми нұсқаулық бойынша тексеріңіз. Өзектерді майламаңыз, егер нұсқаулықта айтылмаса.',
      ru: 'Натяжение ремней проверяйте только по официальной инструкции. Не смазывайте стержни без указаний.',
      en: 'Check belt tension only via the official guide. Do not lubricate rods unless instructed.',
    },
    camera: { position: [3.4, 6.2, 3.6], target: [0, 3.4, 0] },
    stage3d: 6,
  },
  {
    id: 'z_axis',
    name: { kk: 'Z осі (бұрандалы біліктер)', ru: 'Ось Z (ходовые винты)', en: 'Z axis lead screws' },
    short: { kk: 'Үстелді жоғары-төмен жылжытады', ru: 'Двигают стол вверх-вниз', en: 'Move the bed up and down' },
    purpose: {
      kk: 'Әр қабат аяқталған сайын үстел бір қабат биіктігіне (мысалы 0,2 мм) төмен түседі. Үш бұранда үстелді тегіс ұстайды.',
      ru: 'После каждого слоя стол опускается на высоту слоя (например, 0,2 мм). Три винта держат стол ровно.',
      en: 'After each layer the bed drops by one layer height (e.g. 0.2 mm). Three screws keep it level.',
    },
    stage: { kk: 'Калибрлеу және басып шығару', ru: 'Калибровка и печать', en: 'Calibration and printing' },
    note: {
      kk: 'Бұрандалар арасына зат түсірмеңіз. Күтім — ресми кесте бойынша.',
      ru: 'Не допускайте попадания предметов. Обслуживание — по официальному графику.',
      en: 'Keep objects away from the screws. Maintain per the official schedule.',
    },
    camera: { position: [3.6, 2.6, 4.4], target: [1.2, 1.8, 0.8] },
    stage3d: 0,
  },
  {
    id: 'spool',
    name: { kk: 'Артқы катушка ұстағышы', ru: 'Задний держатель катушки', en: 'Rear spool holder' },
    short: { kk: 'Филамент катушкасы принтердің артында', ru: 'Катушка филамента на задней стенке', en: 'Filament spool on the rear panel' },
    purpose: {
      kk: 'Филамент катушкасы осы жерде айналады. Басып шығару кезінде пластик осы жерден тартылады.',
      ru: 'Здесь вращается катушка филамента; во время печати пластик тянется отсюда.',
      en: 'The filament spool turns here; plastic is pulled from it during printing.',
    },
    stage: { kk: 'Жүктеу және басып шығару', ru: 'Загрузка и печать', en: 'Loading and printing' },
    note: {
      kk: 'Филаменттің ұшын катушка жиегіндегі тесікке бекітіңіз — шатасып қалмасын. Ылғал сіңіретін материалдарды құрғақ сақтаңыз.',
      ru: 'Закрепляйте конец филамента в отверстии катушки, чтобы не запутался. Храните гигроскопичные материалы сухими.',
      en: 'Secure the filament end in the spool rim so it does not tangle. Keep hygroscopic materials dry.',
    },
    camera: { position: [-5.2, 5.4, -7.4], target: [-0.6, 3.0, -2.2] },
    stage3d: 5,
  },
  {
    id: 'ptfe_tube',
    name: { kk: 'PTFE бағыттаушы түтік', ru: 'Направляющая PTFE-трубка', en: 'PTFE guide tube' },
    short: { kk: 'Филаментті басқа дейін жеткізеді', ru: 'Доставляет филамент к головке', en: 'Guides filament to the toolhead' },
    purpose: {
      kk: 'Тайғақ тефлон түтік филаментті катушкадан қозғалып жүрген басқа дейін аз үйкеліспен жеткізеді.',
      ru: 'Скользкая тефлоновая трубка доставляет филамент от катушки к движущейся головке с минимальным трением.',
      en: 'A slippery PTFE tube carries filament from the spool to the moving toolhead with low friction.',
    },
    stage: { kk: 'Жүктеу және басып шығару', ru: 'Загрузка и печать', en: 'Loading and printing' },
    note: {
      kk: 'Түтікті сындырмаңыз және қатты бүкпеңіз — филамент кептеліп қалуы мүмкін.',
      ru: 'Не перегибайте трубку — филамент может застрять.',
      en: 'Do not kink the tube — the filament can jam.',
    },
    camera: { position: [-3.6, 6.6, -4.6], target: [-0.3, 3.8, -1.2] },
    stage3d: 5,
  },
  {
    id: 'fan_left',
    name: { kk: 'Қосалқы бүйір желдеткіші', ru: 'Боковой вспомогательный вентилятор', en: 'Auxiliary side fan' },
    short: { kk: 'Бұйымды сол жақтан салқындатады', ru: 'Охлаждает деталь сбоку', en: 'Cools the part from the side' },
    purpose: {
      kk: 'PLA сияқты материалдарда қабаттарды тез салқындатып, асып тұрған бөліктердің сапасын жақсартады.',
      ru: 'Быстро охлаждает слои у PLA и подобных материалов, улучшая нависающие элементы.',
      en: 'Rapidly cools layers for PLA-like materials, improving overhangs.',
    },
    stage: { kk: 'Басып шығару', ru: 'Печать', en: 'Printing' },
    note: {
      kk: 'Желдеткіш торына саусақ салмаңыз; шаңнан тазалауды өшірілген күйде жасаңыз.',
      ru: 'Не просовывайте пальцы в решётку; чистите от пыли на выключенном принтере.',
      en: 'Keep fingers out of the grille; clean dust only with the printer off.',
    },
    camera: { position: [2.6, 3.4, 4.2], target: [-1.6, 2.6, 0] },
    stage3d: 4,
  },
  {
    id: 'chamber_fan',
    name: { kk: 'Камера желдеткіші', ru: 'Вентилятор камеры', en: 'Chamber exhaust fan' },
    short: { kk: 'Артқы панельдегі ауа шығару', ru: 'Вытяжка на задней панели', en: 'Exhaust on the rear panel' },
    purpose: {
      kk: 'Камера ішіндегі температураны реттейді және ауаны сүзгі арқылы сыртқа шығарады.',
      ru: 'Регулирует температуру в камере и выводит воздух через фильтр.',
      en: 'Regulates chamber temperature and exhausts air through a filter.',
    },
    stage: { kk: 'Басып шығару және салқындату', ru: 'Печать и охлаждение', en: 'Printing and cooling' },
    note: {
      kk: 'Бөлмені желдетіңіз, әсіресе ABS/ASA басқанда.',
      ru: 'Проветривайте помещение, особенно при печати ABS/ASA.',
      en: 'Ventilate the room, especially with ABS/ASA.',
    },
    camera: { position: [3.8, 4.4, -6.8], target: [0.8, 3.0, -1.9] },
    stage3d: 4,
  },
  {
    id: 'chamber_camera',
    name: { kk: 'Камера (бақылау)', ru: 'Камера наблюдения', en: 'Chamber camera' },
    short: { kk: 'Басып шығаруды бақылауға арналған', ru: 'Для наблюдения за печатью', en: 'For monitoring the print' },
    purpose: {
      kk: 'Басып шығаруды қолданба арқылы бақылауға және таймлапс жазуға көмектеседі. Бұл сайттағы камера — тек демо визуализация.',
      ru: 'Помогает наблюдать за печатью через приложение и снимать таймлапсы. Камера на этом сайте — только демо-визуализация.',
      en: 'Helps monitor prints in the app and record time-lapses. The camera on this site is a demo visualization only.',
    },
    stage: { kk: 'Бақылау', ru: 'Мониторинг', en: 'Monitoring' },
    note: {
      kk: 'Нысананы саусақпен ұстамаңыз. Құпиялылықты сақтаңыз: бейнені кім көретінін бақылаңыз.',
      ru: 'Не трогайте объектив. Соблюдайте приватность: контролируйте, кто видит поток.',
      en: 'Do not touch the lens. Mind privacy: control who can view the stream.',
    },
    camera: { position: [0.6, 3.6, 4.2], target: [-1.5, 3.3, 1.4] },
    stage3d: 0,
  },
  {
    id: 'frame',
    name: { kk: 'Ішкі рама', ru: 'Внутренняя рама', en: 'Internal frame' },
    short: { kk: 'Қатты болат негіз', ru: 'Жёсткое стальное основание', en: 'Rigid steel chassis' },
    purpose: {
      kk: 'Барлық осьтерді бір-біріне қатысты дәл ұстайды. Қатты рама жоғары жылдамдықта дірілді азайтады.',
      ru: 'Точно удерживает все оси относительно друг друга. Жёсткая рама снижает вибрации на высокой скорости.',
      en: 'Holds all axes precisely relative to each other. A stiff frame reduces vibration at high speed.',
    },
    stage: { kk: 'Бүкіл басып шығару бойы', ru: 'Весь процесс печати', en: 'Entire print' },
    note: {
      kk: 'Принтерді тегіс, берік үстелге қойыңыз. Тасымалдау бекіткіштерін ресми нұсқаулық бойынша алыңыз.',
      ru: 'Ставьте принтер на ровную прочную поверхность. Транспортные фиксаторы снимайте по инструкции.',
      en: 'Place on a flat sturdy surface. Remove transport restraints per the official manual.',
    },
    camera: { position: [4.6, 3.2, 5.4], target: [0, 2.0, 0] },
    stage3d: 0,
  },
];

export const PART_MAP = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, PartInfo>;

/** Seven-stop Anatomy Explorer tour */
export const TOUR_STOPS: PartId[] = [
  'body_shell',
  'touchscreen',
  'glass_front_door',
  'build_plate',
  'print_head',
  'motion_system',
  'spool',
];
