import type { L } from './i18n';
import type { CameraPresetId, PartId } from './components';

/* ------------------------------------------------------------------ */
/* Guided disassembly (visualization only)                             */
/* ------------------------------------------------------------------ */
export const DISASSEMBLY_STAGES: L[] = [
  { kk: 'Жоғарғы шыны қақпақ көтеріледі', ru: 'Поднимается верхняя стеклянная крышка', en: 'Top glass lid lifts away' },
  { kk: 'Алдыңғы есік алынады', ru: 'Снимается передняя дверца', en: 'Front door comes off' },
  { kk: 'Сенсорлы экран алға шығады', ru: 'Сенсорный экран выдвигается вперёд', en: 'Touchscreen moves forward' },
  { kk: 'Бүйір панельдер мен желдеткіштер ажырайды', ru: 'Расходятся боковые панели и вентиляторы', en: 'Side panels and fans separate' },
  { kk: 'Катушка мен PTFE түтік артқа шығады', ru: 'Катушка и PTFE-трубка отходят назад', en: 'Spool and PTFE tube move back' },
  { kk: 'Қозғалыс жүйесі жоғары, үстел төмен', ru: 'Система движения вверх, стол вниз', en: 'Motion system up, bed down' },
];

/* ------------------------------------------------------------------ */
/* Specifications (manufacturer-published; verify before class)         */
/* ------------------------------------------------------------------ */
export const SPECS: { label: L; value: L }[] = [
  { label: { kk: 'Технология', ru: 'Технология', en: 'Technology' }, value: { kk: 'FDM/FFF, CoreXY, жабық корпус', ru: 'FDM/FFF, CoreXY, закрытый корпус', en: 'FDM/FFF, CoreXY, enclosed' } },
  { label: { kk: 'Құрастыру көлемі', ru: 'Область печати', en: 'Build volume' }, value: { kk: '256 × 256 × 256 мм', ru: '256 × 256 × 256 мм', en: '256 × 256 × 256 mm' } },
  { label: { kk: 'Сопло', ru: 'Сопло', en: 'Nozzle' }, value: { kk: 'Шыңдалған болат, 0,4 мм (жиынтықта)', ru: 'Закалённая сталь, 0,4 мм (в комплекте)', en: 'Hardened steel, 0.4 mm (included)' } },
  { label: { kk: 'Макс. сопло температурасы', ru: 'Макс. темп. сопла', en: 'Max hotend temp.' }, value: { kk: '300 °C', ru: '300 °C', en: '300 °C' } },
  { label: { kk: 'Макс. үстел температурасы', ru: 'Макс. темп. стола', en: 'Max bed temp.' }, value: { kk: '110 °C (ресми бетті қараңыз)', ru: '110 °C (см. офиц. страницу)', en: '110 °C (see official page)' } },
  { label: { kk: 'Макс. бас жылдамдығы', ru: 'Макс. скорость головки', en: 'Max toolhead speed' }, value: { kk: '500 мм/с', ru: '500 мм/с', en: '500 mm/s' } },
  { label: { kk: 'Макс. үдеу', ru: 'Макс. ускорение', en: 'Max acceleration' }, value: { kk: '20 м/с²', ru: '20 м/с²', en: '20 m/s²' } },
  { label: { kk: 'Экран', ru: 'Экран', en: 'Display' }, value: { kk: '5 дюйм, сенсорлы, 1280 × 720', ru: '5 дюймов, сенсорный, 1280 × 720', en: '5-inch touchscreen, 1280 × 720' } },
  { label: { kk: 'Байланыс', ru: 'Связь', en: 'Connectivity' }, value: { kk: 'Wi-Fi, Bluetooth, microSD', ru: 'Wi-Fi, Bluetooth, microSD', en: 'Wi-Fi, Bluetooth, microSD' } },
  { label: { kk: 'Сенсорлар', ru: 'Датчики', en: 'Sensors' }, value: { kk: 'LiDAR, камера, филамент бітуі, есік датчигі', ru: 'LiDAR, камера, окончание филамента, датчик двери', en: 'LiDAR, camera, filament run-out, door sensor' } },
  { label: { kk: 'Өлшемдері', ru: 'Габариты', en: 'Dimensions' }, value: { kk: '389 × 389 × 457 мм', ru: '389 × 389 × 457 мм', en: '389 × 389 × 457 mm' } },
  { label: { kk: 'Салмағы', ru: 'Масса', en: 'Net weight' }, value: { kk: '≈ 14 кг', ru: '≈ 14 кг', en: '≈ 14 kg' } },
];

/* ------------------------------------------------------------------ */
/* From File to Object pipeline                                        */
/* ------------------------------------------------------------------ */
export const PIPELINE: { id: string; title: L; text: L }[] = [
  { id: 'design', title: { kk: 'Жобалау', ru: 'Дизайн', en: 'Design' }, text: { kk: 'Blender немесе Tinkercad-та 3D модель жасаймыз немесе MakerWorld-тан дайын модель аламыз.', ru: 'Создаём 3D-модель в Blender или Tinkercad либо берём готовую на MakerWorld.', en: 'Create a 3D model in Blender or Tinkercad, or take a ready one from MakerWorld.' } },
  { id: 'export', title: { kk: 'Экспорт', ru: 'Экспорт', en: 'Export' }, text: { kk: 'Модельді .STL немесе .3MF форматында сақтаймыз — бұл үшбұрыштардан тұратын бет.', ru: 'Сохраняем модель в .STL или .3MF — это поверхность из треугольников.', en: 'Save as .STL or .3MF — a surface made of triangles.' } },
  { id: 'slice', title: { kk: 'Кесу (Slice)', ru: 'Нарезка', en: 'Slice' }, text: { kk: 'Bambu Studio модельді жүздеген жұқа қабатқа бөліп, әр қабатқа сопло жолын (G-code) есептейді.', ru: 'Bambu Studio делит модель на сотни слоёв и рассчитывает путь сопла (G-code).', en: 'Bambu Studio cuts the model into hundreds of layers and computes the nozzle path (G-code).' } },
  { id: 'transfer', title: { kk: 'Жіберу', ru: 'Передача', en: 'Transfer' }, text: { kk: 'Тапсырма Wi-Fi/бұлт арқылы немесе microSD картамен принтерге жіберіледі.', ru: 'Задание отправляется на принтер по Wi-Fi/облаку или через microSD.', en: 'The job is sent via Wi-Fi/cloud or a microSD card.' } },
  { id: 'print', title: { kk: 'Басып шығару', ru: 'Печать', en: 'Print' }, text: { kk: 'Принтер қызады, калибрленеді де, пластикті қабат-қабатымен салады.', ru: 'Принтер нагревается, калибруется и укладывает пластик слой за слоем.', en: 'The printer heats up, calibrates and lays plastic layer by layer.' } },
  { id: 'cool', title: { kk: 'Салқындату', ru: 'Охлаждение', en: 'Cool' }, text: { kk: 'Үстел суығанша күтеміз — сонда бұйым оңай ажырайды.', ru: 'Ждём остывания стола — тогда деталь легко снимается.', en: 'Wait for the plate to cool — the part then releases easily.' } },
  { id: 'inspect', title: { kk: 'Тексеру', ru: 'Проверка', en: 'Inspect' }, text: { kk: 'Сапасын тексеріп, не сәтті болғанын, нені жақсартуға болатынын жазамыз.', ru: 'Проверяем качество и записываем, что удалось и что улучшить.', en: 'Check quality and note what worked and what to improve.' } },
];

/* ------------------------------------------------------------------ */
/* Setup wizard                                                        */
/* ------------------------------------------------------------------ */
export type DiagramKind = 'place' | 'power' | 'wifi' | 'phone' | 'laptop' | 'spool' | 'slice' | 'finish';

export interface SetupStep {
  id: string;
  diagram: DiagramKind;
  title: L;
  see: L;
  click: L;
  hint: L;
}

export const SETUP_STEPS: SetupStep[] = [
  {
    id: 'place', diagram: 'place',
    title: { kk: 'Орналастыру және тексеру', ru: 'Размещение и осмотр', en: 'Place and inspect' },
    see: { kk: 'Тегіс, берік үстел; принтердің айналасында бос орын; ішіндегі тасымалдау бекіткіштері.', ru: 'Ровная прочная поверхность; свободное место вокруг; транспортные фиксаторы внутри.', en: 'A flat sturdy surface, free space around the printer, transport restraints inside.' },
    click: { kk: 'Ресми нұсқаулық бойынша тасымалдау бекіткіштерін алыңыз; үстел пластинасы мен қуат кабелін тексеріңіз.', ru: 'Снимите транспортные фиксаторы по официальной инструкции; осмотрите пластину и кабель питания.', en: 'Remove transport restraints per the official manual; inspect the plate and the power cable.' },
    hint: { kk: 'Бекіткіштің бірі қалып кетсе, бас немесе үстел қозғалмайды — алғашқы қосудан бұрын тексеріңіз.', ru: 'Если один фиксатор остался, головка или стол не смогут двигаться — проверьте до включения.', en: 'If a restraint is left in, the toolhead or bed cannot move — check before powering on.' },
  },
  {
    id: 'power', diagram: 'power',
    title: { kk: 'Қуатқа қосу және алғашқы іске қосу', ru: 'Питание и первый запуск', en: 'Power on and first start' },
    see: { kk: 'Экранда тіл таңдау және алғашқы баптау мастері пайда болады.', ru: 'На экране появляется выбор языка и мастер первого запуска.', en: 'The screen shows language selection and the first-start wizard.' },
    click: { kk: 'Кабельді жерге қосылған розеткаға қосып, артқы қосқышты басыңыз. Экрандағы нұсқауларды орындаңыз.', ru: 'Подключите кабель к заземлённой розетке, включите задний выключатель. Следуйте подсказкам на экране.', en: 'Plug into a grounded outlet and switch on at the rear. Follow the on-screen prompts.' },
    hint: { kk: 'Экран жанбаса — қосқышты, кабельді және розетканы тексеріңіз.', ru: 'Экран не загорается — проверьте выключатель, кабель и розетку.', en: 'Screen stays dark? Check the switch, cable and outlet.' },
  },
  {
    id: 'wifi', diagram: 'wifi',
    title: { kk: 'Wi-Fi желісіне қосылу', ru: 'Подключение к Wi-Fi', en: 'Join Wi-Fi' },
    see: { kk: 'Қолжетімді желілер тізімі және құпиясөз енгізу терезесі.', ru: 'Список доступных сетей и окно ввода пароля.', en: 'A list of networks and a password field.' },
    click: { kk: 'Қолдау көрсетілетін 2,4 ГГц желіні таңдап, құпиясөзді енгізіңіз. Интернет байланысын растаңыз.', ru: 'Выберите поддерживаемую сеть 2,4 ГГц, введите пароль и подтвердите доступ в интернет.', en: 'Choose a supported 2.4 GHz network, enter the password and confirm internet access.' },
    hint: { kk: 'Желі көрінбесе — роутерде 2,4 ГГц қосулы ма, атауында ерекше таңбалар жоқ па, тексеріңіз.', ru: 'Сети нет в списке — проверьте, включён ли 2,4 ГГц на роутере и нет ли спецсимволов в имени.', en: 'Network missing? Make sure 2.4 GHz is enabled on the router and the SSID has no unusual characters.' },
  },
  {
    id: 'phone', diagram: 'phone',
    title: { kk: 'Bambu Handy және байланыстыру', ru: 'Bambu Handy и привязка', en: 'Bambu Handy and binding' },
    see: { kk: 'Принтер экранында QR коды; телефонда Bambu Handy қолданбасы.', ru: 'QR-код на экране принтера; приложение Bambu Handy на телефоне.', en: 'A QR code on the printer screen; the Bambu Handy app on the phone.' },
    click: { kk: 'Bambu Handy орнатып, аккаунтқа кіріңіз, «Принтер қосу» арқылы экрандағы QR кодты сканерлеңіз.', ru: 'Установите Bambu Handy, войдите в аккаунт и через «Добавить принтер» отсканируйте QR-код.', en: 'Install Bambu Handy, sign in and scan the on-screen QR code via “Add printer”.' },
    hint: { kk: 'Байланыстыру сәтсіз болса — принтер мен телефонда интернет бар ма, микробағдарлама жаңартылған ба, тексеріңіз.', ru: 'Привязка не удалась — проверьте интернет на принтере и телефоне и обновление прошивки.', en: 'Binding failed? Check internet on both devices and update the firmware.' },
  },
  {
    id: 'studio', diagram: 'laptop',
    title: { kk: 'Bambu Studio орнату', ru: 'Установка Bambu Studio', en: 'Install Bambu Studio' },
    see: { kk: 'Компьютерде принтер, сопло, пластина және филамент таңдау терезесі.', ru: 'На компьютере окно выбора принтера, сопла, пластины и филамента.', en: 'On the computer: printer, nozzle, plate and filament selection.' },
    click: { kk: 'Windows үшін Bambu Studio жүктеп, сол аккаунтпен кіріңіз. X1-Carbon, нақты сопло (0,4 мм), пластина және филамент түрін таңдаңыз.', ru: 'Скачайте Bambu Studio для Windows, войдите тем же аккаунтом. Выберите X1-Carbon, фактическое сопло (0,4 мм), пластину и филамент.', en: 'Download Bambu Studio for Windows and sign in with the same account. Select X1-Carbon and your actual nozzle (0.4 mm), plate and filament.' },
    hint: { kk: 'Принтер тізімде жоқ па? Аккаунттың бірдей екенін және принтердің онлайн екенін тексеріңіз.', ru: 'Принтера нет в списке? Проверьте, что аккаунт тот же и принтер онлайн.', en: 'Printer not listed? Check it is the same account and the printer is online.' },
  },
  {
    id: 'load', diagram: 'spool',
    title: { kk: 'Филаментті жүктеу', ru: 'Загрузка филамента', en: 'Load filament' },
    see: { kk: 'Артқы ұстағыштағы катушка; экрандағы «Жүктеу» мәзірі.', ru: 'Катушка на заднем держателе; меню «Загрузка» на экране.', en: 'The spool on the rear holder; the “Load” menu on screen.' },
    click: { kk: 'Катушканы орнатып, филаментті беру жолына енгізіңіз. Экрандағы жүктеу функциясын қолданыңыз — күшпен итермеңіз.', ru: 'Установите катушку и вставьте филамент в тракт подачи. Используйте функцию загрузки — не проталкивайте силой.', en: 'Mount the spool and insert filament into the feed path. Use the on-printer load function — do not force it.' },
    hint: { kk: 'Филамент кірмесе — ұшын қиғаш кесіп, түтіктің бүгілмегенін тексеріңіз.', ru: 'Не проходит — срежьте кончик наискось и проверьте трубку на перегибы.', en: 'Won’t feed? Cut the tip at an angle and check the tube for kinks.' },
  },
  {
    id: 'slice', diagram: 'slice',
    title: { kk: 'Калибрлеу, кесу, жіберу', ru: 'Калибровка, нарезка, отправка', en: 'Calibrate, slice, send' },
    see: { kk: 'Калибрлеу аяқталғаны туралы хабар; Bambu Studio-да қабаттардың алдын ала көрінісі.', ru: 'Сообщение о завершении калибровки; предпросмотр слоёв в Bambu Studio.', en: 'A calibration-complete message; layer preview in Bambu Studio.' },
    click: { kk: 'Ұсынылған калибрлеуді іске қосыңыз. .STL/.3MF файлын ашып, «Slice» басыңыз, алдын ала көріністі тексеріп, «Print» арқылы жіберіңіз.', ru: 'Запустите рекомендуемую калибровку. Откройте .STL/.3MF, нажмите «Slice», проверьте предпросмотр и отправьте «Print».', en: 'Run the recommended calibration. Open an .STL/.3MF, press “Slice”, review the preview and send with “Print”.' },
    hint: { kk: 'Филамент параметрлері қате деген ескерту шықса — Studio-дағы филамент түрі мен катушканың сәйкестігін тексеріңіз.', ru: 'Предупреждение о неверных настройках филамента — сверьте тип в Studio с реальной катушкой.', en: 'Invalid filament settings warning? Match the filament type in Studio to the real spool.' },
  },
  {
    id: 'finish', diagram: 'finish',
    title: { kk: 'Бақылау және бұйымды алу', ru: 'Наблюдение и извлечение', en: 'Observe and remove' },
    see: { kk: 'Экранда «Аяқталды» хабары; үстелдегі дайын бұйым.', ru: 'Сообщение «Готово» на экране; готовая деталь на столе.', en: 'A “Finished” message; the part on the plate.' },
    click: { kk: 'Қауіпсіз қашықтықтан бақылаңыз. Үстел суыған соң пластинаны алып, сәл иіп бұйымды ажыратыңыз. Нәтижені жазып қойыңыз.', ru: 'Наблюдайте с безопасного расстояния. После остывания снимите пластину и слегка согните её. Запишите результат.', en: 'Watch from a safe distance. After cooling, remove the plate and flex it gently to release the part. Record the result.' },
    hint: { kk: 'Бұйым ажырамаса — толық суығанын күтіңіз; өткір құралдармен қырмаңыз.', ru: 'Не отделяется — дождитесь полного остывания; не соскабливайте острыми предметами.', en: 'Stuck? Wait until fully cool; never pry with sharp tools.' },
  },
];

export const TROUBLESHOOTING: { title: L; steps: L[] }[] = [
  {
    title: { kk: 'Wi-Fi қосылмайды', ru: 'Не подключается Wi-Fi', en: 'Wi-Fi will not connect' },
    steps: [
      { kk: 'Роутерде 2,4 ГГц диапазоны қосулы екенін тексеріңіз.', ru: 'Проверьте, что на роутере включён диапазон 2,4 ГГц.', en: 'Make sure the 2.4 GHz band is enabled on the router.' },
      { kk: 'Құпиясөзді қайта енгізіңіз (бас/кіші әріптер).', ru: 'Введите пароль заново (регистр букв).', en: 'Re-enter the password (case-sensitive).' },
      { kk: 'Принтерді роутерге жақындатыңыз немесе қайта іске қосыңыз.', ru: 'Поставьте принтер ближе к роутеру или перезагрузите его.', en: 'Move the printer closer to the router or restart it.' },
    ],
  },
  {
    title: { kk: 'Құрылғы байланыстырылмайды', ru: 'Устройство не привязывается', en: 'Device binding fails' },
    steps: [
      { kk: 'Handy және Studio-да бір аккаунт қолданылғанын тексеріңіз.', ru: 'Убедитесь, что в Handy и Studio один аккаунт.', en: 'Use the same account in Handy and Studio.' },
      { kk: 'Принтер басқа аккаунтқа байланыспаған ба — тексеріңіз.', ru: 'Проверьте, не привязан ли принтер к другому аккаунту.', en: 'Check the printer isn’t bound to another account.' },
      { kk: 'Қолданба мен микробағдарламаны жаңартыңыз.', ru: 'Обновите приложение и прошивку.', en: 'Update the app and firmware.' },
    ],
  },
  {
    title: { kk: 'Принтер «офлайн»', ru: 'Принтер «офлайн»', en: 'Printer shows offline' },
    steps: [
      { kk: 'Принтер экранында желі белгішесін тексеріңіз.', ru: 'Проверьте значок сети на экране принтера.', en: 'Check the network icon on the printer screen.' },
      { kk: 'Роутер мен принтерді қайта іске қосыңыз.', ru: 'Перезагрузите роутер и принтер.', en: 'Restart the router and the printer.' },
      { kk: 'Мектеп желісінде құрылғыларға шектеу болуы мүмкін — IT маманынан сұраңыз.', ru: 'В школьной сети могут быть ограничения — спросите IT-специалиста.', en: 'School networks may restrict devices — ask your IT administrator.' },
    ],
  },
  {
    title: { kk: 'Филамент параметрлері қате', ru: 'Неверные настройки филамента', en: 'Invalid filament settings' },
    steps: [
      { kk: 'Studio-да таңдалған материал катушкадағы жазуға сәйкес келе ме?', ru: 'Совпадает ли материал в Studio с надписью на катушке?', en: 'Does the material in Studio match the spool label?' },
      { kk: 'Абразивті материалға шыңдалған сопло таңдалған ба?', ru: 'Для абразивного материала выбрано закалённое сопло?', en: 'Is a hardened nozzle selected for abrasive filament?' },
      { kk: 'Пластина түрі материалға сай ма (мысалы, PETG үшін)?', ru: 'Подходит ли тип пластины материалу (например, для PETG)?', en: 'Is the plate type suitable (e.g. for PETG)?' },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Software ecosystem                                                  */
/* ------------------------------------------------------------------ */
export interface SoftwareCard {
  id: string;
  name: string;
  vendor: string;
  url: string;
  accent: string;
  platform: L;
  tasks: L;
  role: L;
  demo: L;
}

export const SOFTWARE: SoftwareCard[] = [
  {
    id: 'studio', name: 'Bambu Studio', vendor: 'Bambu Lab', url: 'https://bambulab.com/en-us/download/studio', accent: '#2ee6d6',
    platform: { kk: 'Windows, macOS, Linux', ru: 'Windows, macOS, Linux', en: 'Windows, macOS, Linux' },
    tasks: { kk: 'Модельді ашу, орналастыру, кесу, алдын ала көру, принтерге жіберу', ru: 'Открытие, размещение, нарезка, предпросмотр, отправка на принтер', en: 'Open, arrange, slice, preview and send models' },
    role: { kk: 'Кесу бағдарламасы (slicer) — 3D модельді G-code-қа айналдырады', ru: 'Слайсер — превращает 3D-модель в G-code', en: 'Slicer — turns a 3D model into G-code' },
    demo: { kk: 'Зертханадағы «қабат биіктігі» мен «infill» баптаулары соның жеңілдетілген нұсқасы.', ru: 'Настройки «высота слоя» и «infill» в лаборатории — упрощённая версия.', en: 'The lab’s layer-height and infill controls are a simplified version of it.' },
  },
  {
    id: 'handy', name: 'Bambu Handy', vendor: 'Bambu Lab', url: 'https://bambulab.com/download', accent: '#7fd3ff',
    platform: { kk: 'iOS, Android', ru: 'iOS, Android', en: 'iOS, Android' },
    tasks: { kk: 'Принтерді тіркеу, күйін бақылау, хабарламалар, камера', ru: 'Регистрация принтера, мониторинг, уведомления, камера', en: 'Register the printer, monitor status, notifications, camera' },
    role: { kk: 'Мобильді байланыстыру және бақылау', ru: 'Мобильная привязка и мониторинг', en: 'Mobile binding and monitoring' },
    demo: { kk: 'Баптау шеберінің 4-қадамы; демодағы камера карточкасы — тек визуализация.', ru: 'Шаг 4 мастера; карточка камеры в демо — только визуализация.', en: 'Wizard step 4; the demo camera card is a visualization only.' },
  },
  {
    id: 'makerworld', name: 'MakerWorld', vendor: 'Bambu Lab', url: 'https://makerworld.com/', accent: '#9be564',
    platform: { kk: 'Веб, Bambu Studio және Handy ішінде', ru: 'Веб, внутри Bambu Studio и Handy', en: 'Web, inside Bambu Studio and Handy' },
    tasks: { kk: 'Дайын модельдер мен басып шығару профильдерін табу, бөлісу', ru: 'Поиск и публикация моделей и профилей печати', en: 'Find and share models and print profiles' },
    role: { kk: 'Модельдер кітапханасы', ru: 'Библиотека моделей', en: 'Model library' },
    demo: { kk: 'Демодағы қайық пен тұғыр — осындай кітапханадағы типтік модельдердің жеңілдетілген нұсқасы.', ru: 'Лодка и подставка в демо — упрощённые аналоги типичных моделей.', en: 'The demo boat and stand mimic typical library models.' },
  },
  {
    id: 'blender', name: 'Blender', vendor: 'Blender Foundation', url: 'https://www.blender.org/', accent: '#f5a142',
    platform: { kk: 'Windows, macOS, Linux (тегін, ашық)', ru: 'Windows, macOS, Linux (бесплатно, открыто)', en: 'Windows, macOS, Linux (free, open source)' },
    tasks: { kk: '3D модельдеу, мүсіндеу, рендер, STL/GLB экспорт', ru: '3D-моделирование, скульптинг, рендер, экспорт STL/GLB', en: '3D modelling, sculpting, rendering, STL/GLB export' },
    role: { kk: 'Модель жасау құралы', ru: 'Инструмент создания моделей', en: 'Model creation tool' },
    demo: { kk: 'blender/generate_x1c.py скрипті осы сайттың X1C моделін GLB-ге экспорттайды.', ru: 'Скрипт blender/generate_x1c.py экспортирует модель X1C этого сайта в GLB.', en: 'blender/generate_x1c.py exports this site’s X1C model to GLB.' },
  },
  {
    id: 'tinkercad', name: 'Tinkercad', vendor: 'Autodesk', url: 'https://www.tinkercad.com/', accent: '#ff6b8b',
    platform: { kk: 'Браузерде (тегін)', ru: 'В браузере (бесплатно)', en: 'In the browser (free)' },
    tasks: { kk: 'Қарапайым пішіндерден модель құрастыру, STL экспорт', ru: 'Сборка моделей из простых фигур, экспорт STL', en: 'Build models from simple shapes, export STL' },
    role: { kk: 'Бастаушыларға арналған қосымша құрал', ru: 'Дополнительный инструмент для новичков', en: 'Optional beginner tool' },
    demo: { kk: 'Демодағы атау табличкасын Tinkercad-та да оңай жасауға болады.', ru: 'Табличку из демо легко сделать и в Tinkercad.', en: 'The demo nameplate is easy to build in Tinkercad too.' },
  },
];

/* ------------------------------------------------------------------ */
/* References & accuracy                                               */
/* ------------------------------------------------------------------ */
export const REFERENCES: { label: string; url: string; note: L }[] = [
  { label: 'Bambu Lab — official site', url: 'https://bambulab.com/', note: { kk: 'Өндіруші', ru: 'Производитель', en: 'Manufacturer' } },
  { label: 'Bambu Lab X1-Carbon — product page', url: 'https://bambulab.com/en/x1', note: { kk: 'Сипаттамалар', ru: 'Характеристики', en: 'Specifications' } },
  { label: 'Bambu Lab Wiki — X1 series', url: 'https://wiki.bambulab.com/en/x1', note: { kk: 'Нұсқаулықтар мен күтім', ru: 'Инструкции и обслуживание', en: 'Manuals and maintenance' } },
  { label: 'Bambu Lab — downloads', url: 'https://bambulab.com/download', note: { kk: 'Handy және Studio', ru: 'Handy и Studio', en: 'Handy and Studio' } },
  { label: 'Bambu Studio', url: 'https://bambulab.com/en-us/download/studio', note: { kk: 'Кесу бағдарламасы', ru: 'Слайсер', en: 'Slicer' } },
  { label: 'MakerWorld', url: 'https://makerworld.com/', note: { kk: 'Модельдер', ru: 'Модели', en: 'Models' } },
  { label: 'Blender', url: 'https://www.blender.org/', note: { kk: '3D модельдеу', ru: '3D-моделирование', en: '3D modelling' } },
  { label: 'Tinkercad', url: 'https://www.tinkercad.com/', note: { kk: 'Бастаушыларға', ru: 'Для новичков', en: 'For beginners' } },
];

export const ACCURACY_NOTES: L[] = [
  { kk: '3D модель — фотосуреттер негізінде жасалған оқу реконструкциясы. Ол ресми CAD емес және механикалық тұрғыдан дәл емес.', ru: '3D-модель — учебная реконструкция по фотографиям. Это не официальная CAD-модель и она не точна механически.', en: 'The 3D model is an educational reconstruction from photographs — not official CAD and not mechanically exact.' },
  { kk: 'Барлық температура, жылдамдық және уақыт — көрнекі мәндер. Нақты баптауларды өндірушінің профильдерінен алыңыз.', ru: 'Все температуры, скорости и время — иллюстративные значения. Реальные настройки берите из профилей производителя.', en: 'All temperatures, speeds and durations are illustrative. Use manufacturer profiles for real settings.' },
  { kk: 'Сипаттамалар өндірушінің жарияланған беттерінен алынды; нұсқаға қарай өзгеруі мүмкін, сабақ алдында тексеріңіз.', ru: 'Характеристики взяты с опубликованных страниц производителя; могут меняться — проверьте перед уроком.', en: 'Specs come from manufacturer pages and may change between revisions — verify before class.' },
  { kk: 'Камера карточкасы мен телеметрия — симуляция; сайт нақты принтерге ешқандай команда жібермейді.', ru: 'Карточка камеры и телеметрия — симуляция; сайт не отправляет команд на реальный принтер.', en: 'The camera card and telemetry are simulated; the site never sends commands to a real printer.' },
];

/* ------------------------------------------------------------------ */
/* Classroom challenge                                                 */
/* ------------------------------------------------------------------ */
export const QUIZ: { q: L; options: L[]; correct: number; explain: L }[] = [
  {
    q: { kk: 'Кесу бағдарламасы (slicer) не істейді?', ru: 'Что делает слайсер?', en: 'What does a slicer do?' },
    options: [
      { kk: 'Пластикті балқытады', ru: 'Плавит пластик', en: 'Melts the plastic' },
      { kk: '3D модельді қабаттарға бөліп, сопло жолын (G-code) жасайды', ru: 'Делит модель на слои и создаёт путь сопла (G-code)', en: 'Cuts the model into layers and generates the nozzle path (G-code)' },
      { kk: 'Модельдің түсін таңдайды', ru: 'Выбирает цвет модели', en: 'Chooses the model colour' },
    ],
    correct: 1,
    explain: { kk: 'Slicer — модель мен принтер арасындағы «аудармашы».', ru: 'Слайсер — «переводчик» между моделью и принтером.', en: 'The slicer is the “translator” between model and printer.' },
  },
  {
    q: { kk: 'Неліктен филамент түрі маңызды?', ru: 'Почему важен тип филамента?', en: 'Why does filament type matter?' },
    options: [
      { kk: 'Әр материалдың температурасы, беріктігі және қауіпсіздік талаптары әртүрлі', ru: 'У каждого материала свои температуры, прочность и требования безопасности', en: 'Each material has different temperatures, strength and safety needs' },
      { kk: 'Тек түсі үшін', ru: 'Только ради цвета', en: 'Only for colour' },
      { kk: 'Маңызды емес — бәрі бірдей', ru: 'Не важен — все одинаковые', en: 'It doesn’t — they’re all the same' },
    ],
    correct: 0,
    explain: { kk: 'Мысалы, TPU иілгіш, ал CF абразивті және шыңдалған соплоны қажет етеді.', ru: 'Например, TPU гибкий, а CF абразивен и требует закалённого сопла.', en: 'E.g. TPU is flexible, while CF is abrasive and needs a hardened nozzle.' },
  },
  {
    q: { kk: 'Калибрлеу не үшін керек?', ru: 'Зачем нужна калибровка?', en: 'Why is calibration important?' },
    options: [
      { kk: 'Принтер әдемірек көрінуі үшін', ru: 'Чтобы принтер выглядел красивее', en: 'To make the printer look nicer' },
      { kk: 'Бірінші қабат үстелге дұрыс жабысып, бұйым дәл шығуы үшін', ru: 'Чтобы первый слой хорошо лёг и деталь получилась точной', en: 'So the first layer sticks properly and the part comes out accurate' },
      { kk: 'Wi-Fi жылдамдығын арттыру үшін', ru: 'Чтобы ускорить Wi-Fi', en: 'To speed up Wi-Fi' },
    ],
    correct: 1,
    explain: { kk: 'Үстел биіктігі мен діріл өлшенеді — сәтті басып шығарудың негізі.', ru: 'Измеряются высота стола и вибрации — основа удачной печати.', en: 'Bed height and vibration are measured — the foundation of a good print.' },
  },
];

export const EXHIBITION_CHECKLIST: L[] = [
  { kk: 'npm run build орындап, dist/ қалтасын флешкаға көшіріңіз (интернетсіз жұмыс істейді).', ru: 'Выполните npm run build и скопируйте dist/ на флешку (работает офлайн).', en: 'Run npm run build and copy dist/ to a USB stick (works offline).' },
  { kk: 'Проектор браузерінде алдын ала ашып, тілді (ҚАЗ/РУС) таңдаңыз.', ru: 'Заранее откройте в браузере проектора и выберите язык.', en: 'Open it in the projector browser beforehand and pick the language.' },
  { kk: 'Әлсіз компьютерде «Жеңіл режимді» қосыңыз.', ru: 'На слабом компьютере включите «Лёгкий режим».', en: 'Enable Lite mode on a weak computer.' },
  { kk: 'Презентацияны бір рет толық өтіп шығыңыз (→ пернесі).', ru: 'Один раз пройдите презентацию целиком (клавиша →).', en: 'Rehearse the presentation once (→ key).' },
  { kk: 'Оқушыларға барлық мәндер симуляция екенін ескертіңіз.', ru: 'Предупредите учеников, что все значения — симуляция.', en: 'Remind students that all values are simulated.' },
];

/* ------------------------------------------------------------------ */
/* Presentation mode                                                   */
/* ------------------------------------------------------------------ */
export interface SlideAction {
  camera: CameraPresetId;
  door?: boolean;
  top?: boolean;
  shell?: 'solid' | 'xray' | 'hidden';
  disassembly?: number;
  hotspots?: boolean;
  route?: boolean;
  select?: PartId | null;
  print?: 'start' | 'reset' | 'finish';
}

export interface Slide {
  id: string;
  title: L;
  subtitle: L;
  script: L;
  action: SlideAction;
}

export const SLIDES: Slide[] = [
  {
    id: 'intro',
    title: { kk: 'Bambu Lab X1-Carbon', ru: 'Bambu Lab X1-Carbon', en: 'Bambu Lab X1-Carbon' },
    subtitle: { kk: 'Жабық корпусты, жоғары жылдамдықты FDM 3D принтер', ru: 'Закрытый высокоскоростной FDM 3D-принтер', en: 'An enclosed, high-speed FDM 3D printer' },
    script: { kk: 'Сәлеметсіздер ме! Бүгін біз 3D принтердің ішіне үңілеміз. Экрандағы — Bambu Lab X1-Carbon принтерінің оқу мақсатындағы 3D реконструкциясы. Ол балқытылған пластикті қабат-қабатымен салып, нақты зат жасайды.', ru: 'Здравствуйте! Сегодня мы заглянем внутрь 3D-принтера. На экране — учебная 3D-реконструкция Bambu Lab X1-Carbon. Он укладывает расплавленный пластик слой за слоем и создаёт реальный предмет.', en: 'Hello! Today we look inside a 3D printer. On screen is an educational 3D reconstruction of the Bambu Lab X1-Carbon. It lays molten plastic layer by layer to make real objects.' },
    action: { camera: 'presentationIntro', door: false, top: false, shell: 'solid', disassembly: 0, hotspots: false, route: false, select: null, print: 'reset' },
  },
  {
    id: 'enclosure',
    title: { kk: 'Жабық корпус', ru: 'Закрытый корпус', en: 'The enclosure' },
    subtitle: { kk: 'Жылуды сақтайды, шу мен шаңнан қорғайды', ru: 'Сохраняет тепло, защищает от шума и пыли', en: 'Keeps heat in, keeps noise and dust out' },
    script: { kk: 'Принтер алюминий мен шыныдан жасалған жабық қорапқа ұқсайды. Жабық камера ішіндегі ауаны жылы ұстайды — бұл ABS сияқты пластиктер үшін маңызды, әйтпесе бұйым жарылып кетуі мүмкін.', ru: 'Принтер похож на закрытый короб из алюминия и стекла. Камера удерживает тёплый воздух — это важно для пластиков вроде ABS, иначе деталь может треснуть.', en: 'The printer is a closed box of aluminium and glass. The chamber holds warm air — important for plastics like ABS, which may otherwise crack.' },
    action: { camera: 'exterior', hotspots: true, select: 'body_shell' },
  },
  {
    id: 'screen',
    title: { kk: 'Сенсорлы экран', ru: 'Сенсорный экран', en: 'The touchscreen' },
    subtitle: { kk: 'Желі, филамент, калибрлеу, бақылау', ru: 'Сеть, филамент, калибровка, контроль', en: 'Network, filament, calibration, monitoring' },
    script: { kk: 'Сол жақ жоғарыдағы 5 дюймдік экран арқылы принтерді Wi-Fi-ға қосамыз, филамент жүктейміз және калибрлеуді іске қосамыз. Ал модельді компьютерде Bambu Studio бағдарламасында дайындаймыз.', ru: 'Через 5-дюймовый экран слева вверху мы подключаем принтер к Wi-Fi, загружаем филамент и запускаем калибровку. А модель готовим на компьютере в Bambu Studio.', en: 'With the 5-inch screen at the top left we join Wi-Fi, load filament and start calibration. The model itself is prepared on a computer in Bambu Studio.' },
    action: { camera: 'front', select: 'touchscreen', hotspots: false },
  },
  {
    id: 'inside',
    title: { kk: 'Есікті ашамыз', ru: 'Открываем дверцу', en: 'Opening the door' },
    subtitle: { kk: 'Үстел, бас, Z осінің бұрандалары', ru: 'Стол, головка, винты оси Z', en: 'Bed, toolhead and Z lead screws' },
    script: { kk: 'Есікті ашсақ, ішінде басып шығару үстелін көреміз. Ол 256×256 мм. Басып шығару кезінде үстел әр қабаттан кейін сәл төмен түседі, ал бас жоғарыда қалады.', ru: 'Открыв дверцу, видим печатный стол 256×256 мм. Во время печати стол после каждого слоя немного опускается, а головка остаётся наверху.', en: 'Open the door and we see the 256×256 mm build plate. During printing the bed drops slightly after each layer while the toolhead stays on top.' },
    action: { camera: 'interior', door: true, select: 'build_plate', hotspots: true },
  },
  {
    id: 'motion',
    title: { kk: 'CoreXY қозғалысы', ru: 'Движение CoreXY', en: 'CoreXY motion' },
    subtitle: { kk: 'Екі мотор, екі белдік, жеңіл көміртек өзектер', ru: 'Два мотора, два ремня, лёгкие карбоновые стержни', en: 'Two motors, two belts, light carbon rods' },
    script: { kk: 'Жоғарыда бас X пен Y бағытында қозғалады. Оны екі қозғалтқыш екі белдік арқылы тартады — бұл CoreXY схемасы. Жеңіл болғандықтан бас өте жылдам қозғала алады.', ru: 'Наверху головка движется по X и Y. Её тянут два мотора через два ремня — это схема CoreXY. Благодаря лёгкости головка движется очень быстро.', en: 'At the top the toolhead moves in X and Y, pulled by two motors and two belts — the CoreXY layout. Being light, it can move very fast.' },
    action: { camera: 'toolhead', top: false, shell: 'xray', select: 'motion_system', hotspots: false },
  },
  {
    id: 'route',
    title: { kk: 'Филамент жолы', ru: 'Путь филамента', en: 'The filament route' },
    subtitle: { kk: 'Катушка → PTFE түтік → экструдер → сопло', ru: 'Катушка → PTFE-трубка → экструдер → сопло', en: 'Spool → PTFE tube → extruder → nozzle' },
    script: { kk: 'Пластик жіп — филамент — артқы катушкадан басталады. Ол тефлон түтік арқылы экструдерге барады, экструдер оны ыстық соплоға итереді. Сопло 300 градусқа дейін қызуы мүмкін.', ru: 'Пластиковая нить — филамент — начинается на задней катушке. По тефлоновой трубке она идёт к экструдеру, который подаёт её в горячее сопло. Сопло нагревается до 300 градусов.', en: 'The plastic thread — filament — starts on the rear spool, travels through a PTFE tube to the extruder, which pushes it into the hot nozzle. The nozzle can reach 300 °C.' },
    action: { camera: 'rear', shell: 'xray', route: true, select: 'spool' },
  },
  {
    id: 'exploded',
    title: { kk: 'Бөлшектелген машина', ru: 'Разобранная машина', en: 'The exploded machine' },
    subtitle: { kk: 'Тек визуализация — жөндеу нұсқаулығы емес', ru: 'Только визуализация — не инструкция по ремонту', en: 'Visualization only — not repair instructions' },
    script: { kk: 'Енді принтерді виртуалды түрде бөлшектейік: қақпақ, есік, экран, бүйір панельдер, катушка, қозғалыс жүйесі. Нақты принтерді ешқашан нұсқаулықсыз бөлшектемеңдер!', ru: 'Теперь разберём принтер виртуально: крышка, дверца, экран, панели, катушка, система движения. Реальный принтер без инструкции не разбирайте!', en: 'Let’s take the printer apart virtually: lid, door, screen, panels, spool, motion system. Never disassemble a real printer without the manual!' },
    action: { camera: 'exterior', shell: 'solid', route: false, disassembly: 6, hotspots: false, select: null, door: false },
  },
  {
    id: 'print',
    title: { kk: 'Қабат-қабатымен', ru: 'Слой за слоем', en: 'Layer by layer' },
    subtitle: { kk: 'Қыздыру → калибрлеу → басып шығару (симуляция)', ru: 'Нагрев → калибровка → печать (симуляция)', en: 'Heat → calibrate → print (simulation)' },
    script: { kk: 'Енді виртуалды басып шығаруды бастаймыз. Алдымен сопло мен үстел қызады, содан кейін принтер калибрленеді. Қараңыздар: бас жолды сызады, үстел төмен түседі, бұйым өсіп келеді. Барлық сандар — көрнекі симуляция.', ru: 'Запускаем виртуальную печать. Сначала нагреваются сопло и стол, затем калибровка. Смотрите: головка рисует путь, стол опускается, деталь растёт. Все числа — иллюстративная симуляция.', en: 'Now we start a virtual print. First nozzle and bed heat, then calibration. Watch: the toolhead draws a path, the bed lowers, the object grows. All numbers are an illustrative simulation.' },
    action: { camera: 'plate', disassembly: 0, door: false, shell: 'solid', print: 'start' },
  },
  {
    id: 'materials',
    title: { kk: 'Материал және қауіпсіздік', ru: 'Материал и безопасность', en: 'Materials & safety' },
    subtitle: { kk: 'PLA, PETG, ABS, TPU… әрқайсысының өз ережесі бар', ru: 'PLA, PETG, ABS, TPU… у каждого свои правила', en: 'PLA, PETG, ABS, TPU… each has its own rules' },
    script: { kk: 'PLA — бастаушыларға ең оңай материал. ABS ыстыққа төзімді, бірақ желдетуді қажет етеді. TPU иілгіш. Көміртек талшықты пластиктерге шыңдалған сопло керек. Сопло мен үстел ыстық — басып шығарудан кейін суығанын күтеміз.', ru: 'PLA — самый простой для новичков. ABS термостойкий, но требует проветривания. TPU гибкий. Углеволоконным пластикам нужно закалённое сопло. Сопло и стол горячие — ждём остывания.', en: 'PLA is the easiest. ABS resists heat but needs ventilation. TPU is flexible. Carbon-fibre filaments need a hardened nozzle. Nozzle and bed are hot — wait for them to cool.' },
    action: { camera: 'interior' },
  },
  {
    id: 'summary',
    title: { kk: 'Файлдан затқа дейін', ru: 'От файла к предмету', en: 'From file to object' },
    subtitle: { kk: 'Жобалау → Экспорт → Кесу → Жіберу → Басу → Салқындату → Тексеру', ru: 'Дизайн → Экспорт → Нарезка → Передача → Печать → Охлаждение → Проверка', en: 'Design → Export → Slice → Transfer → Print → Cool → Inspect' },
    script: { kk: 'Қорытынды: идея → 3D модель → кесу → принтер → дайын зат. Енді сынып сынағына көшейік: үш сұраққа жауап берейік!', ru: 'Итог: идея → 3D-модель → нарезка → принтер → готовый предмет. Переходим к классному челленджу — ответим на три вопроса!', en: 'Summary: idea → 3D model → slicing → printer → finished object. Now on to the Classroom Challenge — three questions!' },
    action: { camera: 'presentationIntro', print: 'finish', door: true, hotspots: false, select: null },
  },
];
