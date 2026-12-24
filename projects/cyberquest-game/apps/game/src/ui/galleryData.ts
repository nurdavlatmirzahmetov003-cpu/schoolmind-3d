// The gallery's catalogue (A19): every model the game uses, by category. Shared by the gallery panel and the
// portrait renderer (S4, src/dev/thumbs.ts) that draws each card's picture.
import { content } from '../app/content';
import { EVIDENCE_ART } from './kit';

export interface Entry { model: string; name: string; desc: string; emoji: string; front?: boolean }
export interface Category { id: string; name: string; emoji: string; color: string; items: Entry[] }

const HERO_EMOJI: Record<string, string> = { kai: '🕵️', aiko: '💻', ren: '⚡', yuna: '🛠️' };
export const CATEGORIES = (): Category[] => [
  { id: 'heroes', name: 'Детективтер', emoji: '🕵️', color: '#22d3ee', items: content.heroes.map(h => ({ model: h.id, name: h.name, desc: h.bio, emoji: HERO_EMOJI[h.id] ?? '🕵️', front: true })) },
  { id: 'villains', name: 'MASK және оның көмекшілері', emoji: '🎭', color: '#f472b6', items: [
    { model: 'mask', name: 'MASK', desc: 'Қаланың «СЕНІМ» торабын басып алған бетперделі хакер. Жалған хабар, фишинг пен бот-армияның қожайыны.', emoji: '🎭', front: true },
    { model: 'damir', name: 'Дамир Сейітқали', desc: 'MASK-тың бетпердесінің астындағы адам: «СЕНІМ» торабының бұрынғы бас инженері. Бес жыл бұрын оның атынан жалған хат таратылған.', emoji: '🧑‍💻', front: true },
    { model: 'drone', name: '«Фишер» дрондары', desc: 'Фишер, барлаушы және бомба-дрондар: жалған хаттар таратады, топпен шабуылдайды.', emoji: '🛸' },
    { model: 'robot-police', name: 'Бұзылған күзет-роботтар', desc: 'MASK вирус жұқтырған патруль-роботтар және «Брутфорс» — арқасындағы ядросы әлсіз.', emoji: '🤖', front: true },
    { model: 'scifi-male', name: '«Клон» андроиды', desc: 'Үш голограмма — біреуі ғана нағыз. Сканер нағызының жүрегін көрсетеді.', emoji: '👥', front: true },
    { model: 'mech', name: 'MASK мех-костюмі', desc: 'Финалдағы алып мех: «Жаңғырық» дыбыс толқындары, қалқан, ядросы ашылғанда әлсіз.', emoji: '🦾' },
  ] },
  { id: 'companions', name: 'Көмекшілер', emoji: '🤖', color: '#a78bfa', items: content.companions.map(c => ({ model: ({ ayu: 'robo-pixel', barys: 'robo-frost', kyran: 'robo-bolt', tulki: 'robo-shadow' } as Record<string, string>)[c.id] ?? 'robo-pixel', name: c.name, desc: c.desc, emoji: ({ ayu: '🤖', barys: '❄️', kyran: '🦅', tulki: '🦊' } as Record<string, string>)[c.id] ?? '🤖', front: true })) },
  { id: 'citizens', name: 'Қала тұрғындары', emoji: '🏙️', color: '#4ade80', items: [
    { model: 'arman', name: 'Капитан Арман', desc: 'Кибер-полиция капитаны: детективтерге тапсырма береді, соңында MASK-ты тұтқындайды.', emoji: '👮', front: true },
    { model: 'mira', name: 'Мира', desc: '«СЕНІМ» торабының инженері — MASK ұрлап кеткен; 10-тарауда босатылады.', emoji: '👩‍💻', front: true },
    { model: 'rp-carla', name: 'Гүлнұр апай / Айжан апай', desc: 'Kira Mall кассирі және кафе иесі: фишинг хаттың құрбаны болуға шақ қалды.', emoji: '🛍️', front: true },
    { model: 'rp-claudia', name: 'Әсел апай / Гүлмира апай', desc: 'Банк қызметкері және мектеп мұғалімі — куәгерлер.', emoji: '👩‍🏫', front: true },
    { model: 'rp-eric', name: 'Нұрлан', desc: 'Банк маманы: SMS-кодты ешкімге айтпау керегін түсіндіреді.', emoji: '🏦', front: true },
    { model: 'rp-manuel', name: 'Бекзат', desc: 'Wi-Fi ашық желісі туралы куә болған инженер.', emoji: '📶', front: true },
    { model: 'rp-nathan', name: 'Әлішер', desc: 'Онлайн-бұзақылыққа тап болған оқушы.', emoji: '🎒', front: true },
    { model: 'face-male', name: 'Ерлан аға', desc: 'Зауыт шебері: қосымшаларды қауіпсіз орнату туралы.', emoji: '🔧', front: true },
    { model: 'rp-sophia', name: 'Қала тұрғындары', desc: 'Тротуарда жүретін фотосканерленген адамдар — тоқтап, қол бұлғайды, сөйлеседі.', emoji: '🚶', front: true },
  ] },
  { id: 'court', name: 'Сот залы · финал', emoji: '⚖️', color: '#eab308', items: [
    { model: 'court-judge', name: 'Судья', desc: 'Алматы қалалық сотының судьясы: финалда MASK-тың — Дамир Сейітқалидың — ісін қарап, Қазақстан Республикасының атынан үкім шығарады. (Модель: «a judge», sitisaidah1981, CC BY)', emoji: '👨‍⚖️', front: true },
    { model: 'court-desk', name: 'Судья үстелі', desc: 'Сот залының төріндегі ағаш үстел: судья осы жерден айыптауды оқиды. (Модель: «Courtroom Judge Desk», clarkelsmith, CC BY)', emoji: '🪑', front: true },
    { model: 'court-gavel', name: 'Сот балғасы', desc: 'Отырыс ашылғанда және үкім жарияланғанда соғылатын балға. (Модель: «Judge\'s Gavel», rynnytry, CC BY)', emoji: '🔨' },
  ] },
  { id: 'weapons', name: 'Қару-жарақ', emoji: '🔫', color: '#f43f5e', items: content.weapons.map(w => ({ model: `wpn-${w.id}`, name: w.name, desc: (w as { desc?: string }).desc ?? 'Арсеналда жақсартылады, полигонда сыналады.', emoji: '🔫' })) },
  { id: 'items', name: 'Заттар мен бронь', emoji: '🎒', color: '#fbbf24', items: [...content.items.map(i => ({ model: `item-${i.id}`, name: i.name, desc: i.desc, emoji: '🎒' })), ...content.petItems.map(i => ({ model: `item-${i.id}`, name: i.name, desc: i.desc, emoji: i.kind === 'food' ? '🍪' : '🧸' }))] },
  { id: 'evidence', name: 'Дәлелдер', emoji: '🧩', color: '#f472b6', items: EVIDENCE_ART.map((e, i) => ({ model: `item-${e}`, name: `${i + 1}-бөлім · ${content.chapters[i]?.title ?? ''}`, desc: 'Осы тараудағы істің басты дәлелі: 360° айналдырып, жан-жағынан қара.', emoji: '🧩' })) },
  { id: 'vehicles', name: 'Көліктер', emoji: '🚗', color: '#60a5fa', items: [
    { model: 'player-car', name: 'Детективтердің көлігі', desc: 'Қала бойынша жылдам жету үшін: F — отыру / түсу, Shift — үдеу.', emoji: '🚙', front: true },
    { model: 'car-hover', name: 'Полиция ховеркары', desc: 'Капитан Арманның ұшатын көлігі: финалда MASK-ты алып кетеді.', emoji: '🚓', front: true },
    { model: 'car-cyber', name: 'Кибер-көлік', desc: 'Қала көшелеріндегі болашақ көліктері.', emoji: '🚗', front: true },
    { model: 'hovercar', name: 'Ховеркар', desc: 'Жерден сәл көтеріліп жүретін қала көлігі.', emoji: '🛸', front: true },
    { model: 'sf-skycab', name: 'Sky Cab аэротаксиі', desc: 'Мұнаралар арасында ұшатын такси.', emoji: '🚁', front: true },
    { model: 'sf-cargo', name: 'Жүк кемесі', desc: 'Қала үстімен өтетін жүк кемесі.', emoji: '🚀', front: true },
    { model: 'sf-fighter', name: 'Күзет жойғышы', desc: 'Аспанды күзететін жылдам кеме.', emoji: '✈️', front: true },
    { model: 'sf-luminaris', name: '«Луминарис» лайнері', desc: 'Үлкен жолаушылар кемесі.', emoji: '🛳️', front: true },
    { model: 'sf-wayfarer', name: '«Уэйфарер» кемесі', desc: 'Алыс сапарға арналған кеме.', emoji: '🌌', front: true },
    { model: 'aircraft', name: 'Ұшақ', desc: 'Алматы аспанындағы ұшақ.', emoji: '🛩️', front: true },
  ] },
  { id: 'places', name: 'Ғимараттар мен нысандар', emoji: '🗼', color: '#5eead4', items: [
    { model: 'mask-tower', name: 'MASK мұнарасы', desc: 'Орталық қиылыстағы MASK-тың басқару діңгегі — финалда құлайды.', emoji: '🗼' },
    { model: 'signal-tower', name: 'Сигнал мұнарасы', desc: 'Бес мұнараның бірі: әр тарауда біреуі қайта жанады.', emoji: '📡' },
    { model: 'prop-kiosk', name: 'Ақпарат киоскі', desc: 'Қала карталары мен хабарландырулар.', emoji: '🏧' },
    { model: 'prop-camera', name: 'Бақылау камерасы', desc: 'Дәлел іздегенде жазбасы көмектеседі.', emoji: '📹' },
    { model: 'prop-qrstand', name: 'QR-стенд', desc: 'QR-кодты сканерлемес бұрын тексер!', emoji: '🔳' },
    { model: 'breakable-support-v1', name: 'MASK тірегі', desc: 'Мұнараны ұстап тұрған тірек: атып құлату керек.', emoji: '🧱' },
  ] },
];
