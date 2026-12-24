import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Disc,
  DoorOpen,
  Flame,
  GraduationCap,
  Layers,
  Pause,
  Play,
  Power,
  QrCode,
  RotateCcw,
  Scissors,
  Smartphone,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
import { useApp, useT } from '../app/store';
import { TROUBLESHOOTING } from '../data/content';
import type { L } from '../data/i18n';
import { MATERIALS, MATERIAL_MAP, PALETTE } from '../data/materials';
import { OBJECTS } from '../simulation/objects';
import { simControls, useJob } from '../simulation/useSimulation';
import { PrinterCanvas } from '../scene/PrinterCanvas';
import { phaseName } from '../scene/textures';

interface LessonStepMeta {
  num: number;
  id: string;
  short: L;
  title: L;
  algo: L;
  detail: L;
  tip: L;
}

const LESSON_STEPS: LessonStepMeta[] = [
  {
    num: 1,
    id: 'power',
    short: { kk: '1. Токқа қосу', ru: '1. Питание', en: '1. Power On' },
    title: {
      kk: '1-қадам: Принтерді электр тогына қосу және іске қосу',
      ru: 'Шаг 1: Подключение кабеля питания и включение тумблера',
      en: 'Step 1: Plug into AC Power & Flip Rear Switch',
    },
    algo: {
      kk: 'Алдымен принтердің артқы оң жақ төменгі бөлігіндегі C14 ұяшығына қуат кабелін жалғап, қызыл қосқышты басамыз.',
      ru: 'Подключаем сетевой кабель в разъём сзади справа и нажимаем красный клавишный выключатель.',
      en: 'Insert the grounded AC power cord into the rear inlet and switch on the illuminated main rocker.',
    },
    detail: {
      kk: 'Қосқыш басылған сәтте ішкі жарықдиодты (LED) шам жанады, салқындату жүйесі оянады және алдыңғы 5 дюймдік сенсорлы экран іске қосылады.',
      ru: 'Сразу после включения загорается подсветка камеры и загружается 5-дюймовый сенсорный дисплей.',
      en: 'Powering on illuminates the chamber LED bar, initializes the controller board, and wakes the 5-inch touchscreen.',
    },
    tip: {
      kk: 'Маңызды: Алғаш қосар алдында камера ішіндегі зауыттық тасымалдау бұрандалары мен көбіктері алынғанына көз жеткізіңіз.',
      ru: 'Важно: Перед первым включением убедитесь, что сняты транспортировочные фиксаторы стола и головки.',
      en: 'Tip: Always remove factory shipping brackets and foam blocks before switching on a real printer.',
    },
  },
  {
    num: 2,
    id: 'wifi',
    short: { kk: '2. Wi-Fi қосу', ru: '2. Wi-Fi сеть', en: '2. Join Wi-Fi' },
    title: {
      kk: '2-қадам: Сенсорлы экраннан 2,4 ГГц Wi-Fi желісіне жалғану',
      ru: 'Шаг 2: Подключение к сети Wi-Fi 2,4 ГГц на экране',
      en: 'Step 2: Connect to 2.4 GHz Wi-Fi on the Touchscreen',
    },
    algo: {
      kk: 'Экрандағы желі баптауларынан 2,4 ГГц Wi-Fi нүктесін таңдап, құпиясөзді енгіземіз.',
      ru: 'В меню сети на сенсорном экране выбираем точку доступа 2,4 ГГц и подтверждаем соединение.',
      en: 'Select a 2.4 GHz Wi-Fi network on the 5-inch touchscreen so the printer can receive cloud/LAN jobs.',
    },
    detail: {
      kk: 'Wi-Fi қосылған соң принтер компьютерден (Bambu Studio) және телефоннан (Bambu Handy) сымсыз тапсырма қабылдай алады.',
      ru: 'После подключения принтер сможет принимать задания по воздуху с компьютера и смартфона.',
      en: 'Once online, the printer syncs wirelessly with Bambu Studio on desktop and Bambu Handy on mobile.',
    },
    tip: {
      kk: 'Кеңес: X1-Carbon үшін 2,4 ГГц Wi-Fi диапазоны ең тұрақты байланыс береді.',
      ru: 'Совет: Диапазон Wi-Fi 2,4 ГГц обеспечивает наиболее стабильное первичное подключение.',
      en: 'Tip: 2.4 GHz Wi-Fi provides the most reliable range and compatibility during initial setup.',
    },
  },
  {
    num: 3,
    id: 'qr',
    short: { kk: '3. QR телефон', ru: '3. QR смартфон', en: '3. QR Phone Pair' },
    title: {
      kk: '3-қадам: QR-код арқылы телефонға қосу (Bambu Handy)',
      ru: 'Шаг 3: Привязка телефона по QR-коду в Bambu Handy',
      en: 'Step 3: Pair Your Smartphone via QR Code (Bambu Handy)',
    },
    algo: {
      kk: 'Принтер экранына арнайы QR-код шығады. Телефоннан Bambu Handy қолданбасын ашып, камерамен сол QR-кодты сканерлейміз.',
      ru: 'На экране принтера открывается QR-код. Сканируем его камерой смартфона через приложение Bambu Handy.',
      en: 'Display the pairing QR code on the 3D printer touchscreen and scan it using Bambu Handy on your phone.',
    },
    detail: {
      kk: 'Енді принтер сіздің аккаунтыңызға байланысты! Телефон арқылы басып шығару барысын, температураны және хабарламаларды қашықтан бақылай аласыз.',
      ru: 'Принтер привязан к аккаунту: со смартфона можно следить за прогрессом, температурами и уведомлениями.',
      en: 'Pairing links the printer to your account for remote status monitoring, notifications, and MakerWorld presets.',
    },
    tip: {
      kk: '3D модельдегі сенсорлы экранға жақындап қараңыз — онда нақты QR-код бейнеленген!',
      ru: 'Посмотрите на экран 3D-принтера слева — на нём сейчас отображается QR-код привязки!',
      en: 'Look closely at the 3D printer screen on the left — it renders the live pairing QR code!',
    },
  },
  {
    num: 4,
    id: 'model',
    short: { kk: '4. 3D модель', ru: '4. 3D-модель', en: '4. Model & Slice' },
    title: {
      kk: '4-қадам: Керекті 3D модельді таңдау және қабаттарға кесу (Slice)',
      ru: 'Шаг 4: Создание / выбор 3D-модели и нарезка на слои (Slice)',
      en: 'Step 4: Choose Your 3D Model & Slice into G-code Layers',
    },
    algo: {
      kk: 'Blender/Tinkercad-та жасалған немесе MakerWorld-тан алынған 3D модельді таңдап, Bambu Studio-да жүздеген жұқа қабатқа (G-code) кесеміз.',
      ru: 'Выбираем 3D-модель (.STL / .3MF) и нарезаем её в слайсере Bambu Studio на тонкие горизонтальные слои.',
      en: 'Pick or customize a 3D CAD object (.STL/.3MF) and slice it into horizontal toolpath layers (G-code).',
    },
    detail: {
      kk: 'Принтер тұтас 3D суретті бірден түсінбейді — слайсер оны 0,20 мм қабаттарға бөліп, соплоның әр миллиметрлік жүрісін есептеп береді.',
      ru: 'Принтер понимает команды движения по слоям: слайсер переводит 3D-геометрию в точный маршрут сопла.',
      en: 'Slicing converts triangle meshes into exact X/Y/Z coordinates, speeds, and extrusion amounts per layer.',
    },
    tip: {
      kk: '«Атаулы табличка» моделін таңдасаңыз, өз есіміңізді немесе топ атын жазып шығара аласыз!',
      ru: 'Выберите «Именную табличку», чтобы вписать своё имя прямо на 3D-деталь!',
      en: 'Try the Nameplate object to emboss custom text right onto the 3D build plate!',
    },
  },
  {
    num: 5,
    id: 'filament',
    short: { kk: '5. Лента таңдау', ru: '5. Филамент', en: '5. Load Filament' },
    title: {
      kk: '5-қадам: Филамент лентасын (катушка) таңдау және жүктеу',
      ru: 'Шаг 5: Выбор пластиковой нити (катушки) и подача в экструдер',
      en: 'Step 5: Choose Filament Spool, Colour & Feed into Extruder',
    },
    algo: {
      kk: 'Артқы ұстағышқа керекті пластик катушкасын (мысалы, PLA немесе PETG) іліп, түсін таңдап, PTFE түтік арқылы басқа (экструдерге) жүктейміз.',
      ru: 'Устанавливаем катушку на задний держатель, выбираем материал и цвет и подаём нить по PTFE-трубке к головке.',
      en: 'Mount the filament spool on the rear holder, pick material & colour, and feed it through the PTFE guide tube.',
    },
    detail: {
      kk: 'Тефлон (PTFE) түтік пластик жіптің шатаспай, ең аз үйкеліспен CoreXY басына біркелкі баруын қамтамасыз етеді.',
      ru: 'Скользкая PTFE-трубка направляет пластик от катушки внутрь камеры без заломов и лишнего трения.',
      en: 'Glowing pulses along the PTFE tube show the exact path filament travels from the spool into the extruder gears.',
    },
    tip: {
      kk: 'Алғашқы оқу жұмыстарына PLA ең қолайлы: төмен температурада (~220 °C) иіссіз әрі таза басылады.',
      ru: 'Для первых учебных работ лучше всего подходит PLA: он легко печатается при ~220 °C.',
      en: 'PLA is ideal for classroom prints: low warping, ~220 °C nozzle temp, and crisp dimensional detail.',
    },
  },
  {
    num: 6,
    id: 'calibrate',
    short: { kk: '6. Калибрлеу', ru: '6. Калибровка', en: '6. Auto-Calibrate' },
    title: {
      kk: '6-қадам: Сопло мен үстелді қыздыру және Micro-LiDAR калибрлеу',
      ru: 'Шаг 6: Нагрев сопла и стола + лазерная автокалибровка LiDAR',
      en: 'Step 6: Nozzle/Bed Heating & Micro-LiDAR Auto-Calibration',
    },
    algo: {
      kk: 'Принтер есігін жауып, үстел мен соплоны қыздырады да, лазерлік Micro-LiDAR арқылы үстелдің 9 нүктесін автоматты өлшейді.',
      ru: 'Принтер разогревает стол и хотэнд, после чего лазерный датчик Micro-LiDAR сканирует плоскость стола.',
      en: 'The printer heats the bed and hotend to target temperatures, then scans the PEI plate with Micro-LiDAR.',
    },
    detail: {
      kk: 'Бірінші қабат — ең жауапты сәт! Лазерлік калибрлеу сопло мен үстел арасындағы саңылауды микрондық дәлдікпен теңестіреді.',
      ru: 'Идеальный первый слой держит всю деталь: автокалибровка выравнивает зазор между соплом и пластиной.',
      en: 'Accurate bed levelling guarantees the first layer adheres evenly across the entire 256×256 mm build plate.',
    },
    tip: {
      kk: '3D көріністе бастың үстел үстімен қызыл лазер сәулесін түсіріп өлшеп жатқанына назар аударыңыз.',
      ru: 'Обратите внимание на красный луч лазера под печатающей головкой во время сканирования стола.',
      en: 'Watch the red Micro-LiDAR laser beam under the toolhead probe the golden PEI build surface.',
    },
  },
  {
    num: 7,
    id: 'print',
    short: { kk: '7. Басып шығару', ru: '7. Печать', en: '7. Print Layers' },
    title: {
      kk: '7-қадам: Қабат-қабатымен 3D басып шығару процесі',
      ru: 'Шаг 7: Послойная 3D-печать детали в реальном времени',
      en: 'Step 7: High-Speed Layer-by-Layer CoreXY Printing',
    },
    algo: {
      kk: 'CoreXY басы X–Y жазықтығында жоғары жылдамдықпен балқыған пластикті салады, ал әр қабат біткен сайын үстел Z бұрандаларымен төмен түседі.',
      ru: 'Головка CoreXY стремительно укладывает контуры и заполнение (Infill), а стол плавно опускается по оси Z.',
      en: 'The CoreXY toolhead deposits molten filament along perimeters and infill while the Z-bed steps downward.',
    },
    detail: {
      kk: 'Осылайша жүздеген жазық қабат бірінің үстіне бірі пісіріліп, толыққанды көлемді бұйым пайда болады.',
      ru: 'Сотни тонких слоёв сплавляются друг с другом, формируя прочное объёмное изделие.',
      en: 'Toggle Cutaway below to inspect the internal cross-hatch infill structure while layers accumulate!',
    },
    tip: {
      kk: 'Жылдамдықты 4× етіп тездетуге немесе «Ішкі кесінді (Infill)» батырмасымен бұйымның ішкі торын көруге болады.',
      ru: 'Ускорьте показ до 4× или включите «Разрез (Infill)», чтобы увидеть внутреннюю решётку детали.',
      en: 'Use 4× speed or toggle Cutaway Infill to look inside the growing part.',
    },
  },
  {
    num: 8,
    id: 'finish',
    short: { kk: '8. Дайын бұйым', ru: '8. Готово!', en: '8. Cool & Remove' },
    title: {
      kk: '8-қадам: Салқындату, есіктің ашылуы және дайын бұйымды алу',
      ru: 'Шаг 8: Остывание стола и безопасное снятие готовой детали',
      en: 'Step 8: Cool Down, Open Door & Release Finished Print',
    },
    algo: {
      kk: 'Басып шығару аяқталғанда үстел төмен түседі, сопло мен үстел суыйды (~28 °C). Шыны есікті ашып, иілгіш PEI пластинаны сәл иіп бұйымды аламыз!',
      ru: 'Печать завершена: стол опускается и остывает (~28 °C). Открываем дверцу и легко снимаем готовую деталь с гибкой PEI-пластины!',
      en: 'Once printing completes and the PEI plate cools (~28 °C), open the front door and flex the spring-steel plate to pop the part off!',
    },
    detail: {
      kk: 'Құттықтаймыз! Сіз 3D принтерді токқа қосудан бастап дайын физикалық бұйым шығаруға дейінгі толық циклді меңгердіңіз.',
      ru: 'Поздравляем! Вы прошли полный технологический цикл работы с Bambu Lab X1-Carbon от розетки до готового изделия.',
      en: 'Congratulations! You completed the entire end-to-end Bambu Lab X1-Carbon workflow from AC plug to finished object.',
    },
    tip: {
      kk: 'Қауіпсіздік: Үстел 40 °C-тан төмен суымайынша қолмен ұстамаңыз және пышақ/шпательмен қырмаңыз.',
      ru: 'Безопасность: Дождитесь остывания стола ниже 40 °C и не используйте острые лезвия для снятия детали.',
      en: 'Safety: Let the bed cool below 40 °C before touching; flexing the magnetic PEI sheet releases parts without scrapers.',
    },
  },
];

export function WorkflowLessonPage() {
  const { t, tl, lang } = useT();

  const poweredOn = useApp((s) => s.poweredOn);
  const powerPlugged = useApp((s) => s.powerPlugged);
  const wifiConnected = useApp((s) => s.wifiConnected);
  const objectId = useApp((s) => s.objectId);
  const materialId = useApp((s) => s.materialId);
  const color = useApp((s) => s.color);
  const layerHeight = useApp((s) => s.layerHeight);
  const nameText = useApp((s) => s.nameText);
  const demoSpeed = useApp((s) => s.demoSpeed);
  const cutaway = useApp((s) => s.cutaway);
  const viewMode = useApp((s) => s.viewMode);
  const simSnap = useApp((s) => s.sim);
  const presentationOpen = useApp((s) => s.presentationOpen);

  const set = useApp((s) => s.set);
  const setPage = useApp((s) => s.setPage);
  const setMaterial = useApp((s) => s.setMaterial);
  const goCamera = useApp((s) => s.goCamera);

  const job = useJob((s) => s.job);
  const mat = MATERIAL_MAP[materialId];

  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [phoneScanning, setPhoneScanning] = useState(false);
  const [phonePaired, setPhonePaired] = useState(false);
  const [slicedDone, setSlicedDone] = useState(false);
  const [filamentLoaded, setFilamentLoaded] = useState(false);
  const [openTrouble, setOpenTrouble] = useState<number | null>(null);

  // Synchronize 3D printer scene & camera whenever stepIdx changes
  const enterStep = useCallback((idx: number, autoCompleteForTour = false) => {
    const clamped = Math.max(0, Math.min(LESSON_STEPS.length - 1, idx));
    setStepIdx(clamped);
    const st = useApp.getState();

    if (clamped === 0) {
      simControls.reset();
      st.set({
        disassembly: 0,
        shellMode: 'solid',
        doorOpen: false,
        topOpen: false,
        filamentRoute: false,
        selectedPart: null,
        qrScreen: false,
        showFinished: false,
        powerPlugged: autoCompleteForTour,
        poweredOn: autoCompleteForTour,
        wifiConnected: false,
      });
      st.goCamera('powerRear');
    } else if (clamped === 1) {
      st.set({
        powerPlugged: true,
        poweredOn: true,
        qrScreen: false,
        doorOpen: false,
        filamentRoute: false,
        selectedPart: 'touchscreen',
        wifiConnected: autoCompleteForTour,
      });
      st.goCamera('screenClose');
    } else if (clamped === 2) {
      st.set({
        powerPlugged: true,
        poweredOn: true,
        wifiConnected: true,
        qrScreen: true,
        doorOpen: false,
        filamentRoute: false,
        selectedPart: 'touchscreen',
      });
      if (autoCompleteForTour) setPhonePaired(true);
      st.goCamera('screenClose');
    } else if (clamped === 3) {
      simControls.reset();
      st.set({
        powerPlugged: true,
        poweredOn: true,
        wifiConnected: true,
        qrScreen: false,
        doorOpen: true,
        filamentRoute: false,
        selectedPart: null,
        showFinished: false,
        viewMode: autoCompleteForTour ? 'printed' : 'digital',
      });
      setSlicedDone(autoCompleteForTour);
      st.goCamera('plate');
    } else if (clamped === 4) {
      st.set({
        powerPlugged: true,
        poweredOn: true,
        wifiConnected: true,
        qrScreen: false,
        doorOpen: false,
        filamentRoute: true,
        selectedPart: 'spool',
        viewMode: 'printed',
      });
      setFilamentLoaded(autoCompleteForTour);
      st.goCamera('rear');
    } else if (clamped === 5) {
      st.set({
        powerPlugged: true,
        poweredOn: true,
        wifiConnected: true,
        qrScreen: false,
        doorOpen: false,
        filamentRoute: false,
        selectedPart: 'print_head',
        viewMode: 'printed',
        showFinished: false,
        demoSpeed: 1.4,
      });
      simControls.restart();
      st.goCamera('interior');
    } else if (clamped === 6) {
      st.set({
        powerPlugged: true,
        poweredOn: true,
        wifiConnected: true,
        qrScreen: false,
        doorOpen: true,
        filamentRoute: true,
        selectedPart: null,
        viewMode: 'printed',
        showFinished: false,
        demoSpeed: 2.5,
      });
      const curPhase = st.sim.phase;
      if (curPhase === 'idle' || curPhase === 'complete') {
        simControls.restart();
        simControls.scrub(0.08);
        simControls.resume();
      } else if (
        curPhase === 'preparing' ||
        curPhase === 'heating' ||
        curPhase === 'calibration'
      ) {
        simControls.scrub(0.08);
        simControls.resume();
      } else if (!st.sim.running) {
        simControls.resume();
      }
      st.goCamera('plate');
    } else if (clamped === 7) {
      simControls.finish();
      st.set({
        powerPlugged: true,
        poweredOn: true,
        wifiConnected: true,
        qrScreen: false,
        doorOpen: true,
        filamentRoute: false,
        selectedPart: 'build_plate',
        viewMode: 'printed',
      });
      st.goCamera('interior');
    }
  }, []);

  // Initialize Step 1 on mount & restore clean hardware flags on unmount
  useEffect(() => {
    enterStep(0, false);
    return () => {
      useApp.getState().set({
        powerPlugged: true,
        poweredOn: true,
        wifiConnected: true,
        qrScreen: false,
        selectedPart: null,
        filamentRoute: false,
      });
    };
  }, [enterStep]);

  // Auto-play guided lesson mode
  useEffect(() => {
    if (!autoPlay) return;
    // Perform current step's interactive effect shortly after entering
    const actionTimer = setTimeout(() => {
      const st = useApp.getState();
      if (stepIdx === 0) {
        st.set({ powerPlugged: true });
        setTimeout(() => useApp.getState().set({ poweredOn: true }), 450);
      } else if (stepIdx === 1) {
        st.set({ wifiConnected: true });
      } else if (stepIdx === 2) {
        setPhoneScanning(true);
        setTimeout(() => {
          setPhoneScanning(false);
          setPhonePaired(true);
        }, 900);
      } else if (stepIdx === 3) {
        st.set({ viewMode: 'printed' });
        setSlicedDone(true);
      } else if (stepIdx === 4) {
        setFilamentLoaded(true);
      }
    }, 800);

    const stepDuration = stepIdx === 6 ? 7000 : stepIdx === 5 ? 5800 : 4800;
    const nextTimer = setTimeout(() => {
      if (stepIdx >= LESSON_STEPS.length - 1) {
        setAutoPlay(false);
      } else {
        enterStep(stepIdx + 1, false);
      }
    }, stepDuration);

    return () => {
      clearTimeout(actionTimer);
      clearTimeout(nextTimer);
    };
  }, [autoPlay, stepIdx, enterStep]);

  // Interactive handlers for each step
  const handlePlugAndPower = () => {
    if (!powerPlugged) {
      set({ powerPlugged: true });
      setTimeout(() => {
        useApp.getState().set({ poweredOn: true });
      }, 380);
    } else {
      set({ poweredOn: !poweredOn });
    }
  };

  const handleConnectWifi = () => {
    set({ wifiConnected: true });
  };

  const handleScanQr = () => {
    setPhoneScanning(true);
    setTimeout(() => {
      setPhoneScanning(false);
      setPhonePaired(true);
    }, 950);
  };

  const handleSliceModel = () => {
    set({ viewMode: 'printed', showFinished: false });
    setSlicedDone(true);
  };

  const handleLoadFilament = () => {
    set({ filamentRoute: true });
    setFilamentLoaded(true);
  };

  const step = LESSON_STEPS[stepIdx];

  const isStepCompleted = (i: number): boolean => {
    if (i < stepIdx) return true;
    if (i === 0) return powerPlugged && poweredOn;
    if (i === 1) return wifiConnected;
    if (i === 2) return phonePaired;
    if (i === 3) return slicedDone;
    if (i === 4) return filamentLoaded;
    if (i === 5) return simSnap.phase === 'printing' || simSnap.phase === 'complete';
    if (i === 6) return simSnap.progress > 0.2 || simSnap.phase === 'complete';
    if (i === 7) return simSnap.phase === 'complete';
    return false;
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Header Banner */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-r from-[#111926] via-[#0e1520] to-[#101f24] p-5 sm:p-6 lg:flex-row lg:items-center">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-400/12 px-3 py-0.5 text-xs font-semibold text-teal-200">
            <GraduationCap className="h-3.5 w-3.5 text-teal-300" />
            {t('lessonKicker')}
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {t('lessonTitle')}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">{t('lessonLead')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!autoPlay && stepIdx === LESSON_STEPS.length - 1) {
                setPhonePaired(false);
                setSlicedDone(false);
                setFilamentLoaded(false);
                enterStep(0, false);
              }
              setAutoPlay((v) => !v);
            }}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
              autoPlay
                ? 'bg-amber-400 text-slate-950'
                : 'bg-teal-400 text-slate-950 shadow-lg shadow-teal-400/20 hover:bg-teal-300'
            }`}
          >
            {autoPlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {t('lessonAutoRun')}
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoPlay(false);
              setPhonePaired(false);
              setSlicedDone(false);
              setFilamentLoaded(false);
              enterStep(0, false);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/15"
          >
            <RotateCcw className="h-3.5 w-3.5 text-teal-300" />
            {t('restart')}
          </button>
        </div>
      </div>

      {/* Horizontal 8-Step Interactive Progress Rail */}
      <div className="mb-5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0f151f] p-2.5">
        <div className="flex min-w-[760px] items-center gap-1.5">
          {LESSON_STEPS.map((s, idx) => {
            const active = idx === stepIdx;
            const done = isStepCompleted(idx);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  enterStep(idx, false);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-teal-400 text-slate-950 shadow-md shadow-teal-400/20'
                    : done
                      ? 'bg-teal-400/15 text-teal-200 hover:bg-teal-400/25'
                      : 'bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {done && !active ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                ) : (
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                      active ? 'bg-slate-950 text-teal-300' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {s.num}
                  </span>
                )}
                <span>{tl(s.short)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left 3D Animated Printer | Right Step-by-Step Interactive Lesson Card */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Live 3D Stage */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#0c1017] shadow-2xl lg:col-span-7">
          {/* Quick Camera & Hardware Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#101620] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                  poweredOn
                    ? 'bg-emerald-400/15 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                <Power className="h-3 w-3" />
                {poweredOn ? 'AC ON' : 'OFF'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                  wifiConnected
                    ? 'bg-teal-400/15 text-teal-200'
                    : 'bg-white/8 text-slate-400'
                }`}
              >
                <Wifi className="h-3 w-3" />
                {wifiConnected ? '2.4 GHz ✓' : 'Wi-Fi —'}
              </span>
              {phonePaired && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/15 px-2.5 py-0.5 font-bold text-sky-200">
                  <Smartphone className="h-3 w-3" />
                  Handy ✓
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => goCamera('powerRear')}
                className="rounded-lg bg-white/6 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/12 hover:text-white"
              >
                ⚡ AC
              </button>
              <button
                type="button"
                onClick={() => goCamera('screenClose')}
                className="rounded-lg bg-white/6 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/12 hover:text-white"
              >
                🖥 LCD
              </button>
              <button
                type="button"
                onClick={() => goCamera('rear')}
                className="rounded-lg bg-white/6 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/12 hover:text-white"
              >
                {t('viewRear')}
              </button>
              <button
                type="button"
                onClick={() => goCamera('plate')}
                className="rounded-lg bg-white/6 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/12 hover:text-white"
              >
                {t('viewPlate')}
              </button>
              <button
                type="button"
                onClick={() => goCamera('exterior')}
                className="rounded-lg bg-white/6 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/12 hover:text-white"
              >
                {t('viewExterior')}
              </button>
            </div>
          </div>

          {/* 3D Viewport */}
          <div className="relative h-[430px] w-full sm:h-[510px]">
            <PrinterCanvas defaultPreset="powerRear" paused={presentationOpen} />

            {/* Top-left Current Lesson Step Pill */}
            <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
              <span className="hud-glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-400 text-[11px] font-black text-slate-950">
                  {step.num}
                </span>
                {tl(step.short)}
              </span>
              <span className="hud-glass rounded-full px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                {t('simLabel')}
              </span>
            </div>

            {/* Bottom Live Telemetry Pill during steps 6-8 */}
            {stepIdx >= 5 && (
              <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[#0b1018]/90 px-4 py-2.5 backdrop-blur-md">
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-bold text-teal-300">
                    {phaseName(simSnap.phase, lang)}
                  </span>
                  <span className="font-mono text-slate-200">
                    {t('layer')} {simSnap.layer}/{simSnap.totalLayers || job?.totalLayers || 0}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className="text-orange-300">
                    <Flame className="mr-1 inline h-3.5 w-3.5" />
                    {Math.round(simSnap.nozzle)}°/{mat.nozzle}°C
                  </span>
                  <span className="text-sky-300">
                    {t('bed')} {Math.round(simSnap.bed)}°/{mat.bed}°C
                  </span>
                  <span className="rounded-md bg-teal-400/20 px-2 py-0.5 font-bold text-teal-200">
                    {Math.round(simSnap.progress * 100)}%
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Porcelain Interactive Lesson Panel */}
        <div className="porcelain-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={step.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Step Badge */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-extrabold text-teal-300">
                  {t('stage')} {step.num} / {LESSON_STEPS.length}
                </span>
                {isStepCompleted(stepIdx) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t('lessonActionDone')}
                  </span>
                )}
              </div>

              <h2 className="text-lg font-black leading-snug text-slate-900 sm:text-xl">
                {tl(step.title)}
              </h2>

              <p className="rounded-2xl bg-slate-900 p-3.5 text-xs leading-relaxed font-semibold text-slate-100 sm:text-sm">
                {tl(step.algo)}
              </p>

              <p className="text-xs leading-relaxed text-slate-600">{tl(step.detail)}</p>

              {/* ================= INTERACTIVE ACTION WIDGET PER STEP ================= */}
              {stepIdx === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>⚡ AC 220V · C14 қуат блогы</span>
                    <span className={poweredOn ? 'text-emerald-600' : 'text-rose-600'}>
                      {poweredOn
                        ? lang === 'kk'
                          ? 'Қосулы ✓'
                          : lang === 'ru'
                            ? 'Включено ✓'
                            : 'Powered ON ✓'
                        : lang === 'kk'
                          ? 'Өшірулі'
                          : lang === 'ru'
                            ? 'Выключено'
                            : 'Powered OFF'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handlePlugAndPower}
                    className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition ${
                      poweredOn
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-900 text-teal-300 shadow-md hover:bg-slate-800'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                    {poweredOn
                      ? lang === 'kk'
                        ? 'Ток қосылды! Қайта өшіріп/қосып көру'
                        : lang === 'ru'
                          ? 'Питание включено! Переключить тумблер'
                          : 'Power ON! Click to toggle switch'
                      : lang === 'kk'
                        ? 'Кабельді розеткаға сұғып, қосқышты басу ⚡'
                        : lang === 'ru'
                          ? 'Вставить кабель и включить тумблер ⚡'
                          : 'Plug AC Cord & Flip Power Switch ⚡'}
                  </button>
                </div>
              )}

              {stepIdx === 1 && (
                <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs font-extrabold text-slate-700">
                    📶 {lang === 'kk' ? 'Қолжетімді Wi-Fi желілері:' : lang === 'ru' ? 'Доступные сети Wi-Fi:' : 'Available Wi-Fi Networks:'}
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectWifi}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs font-bold transition ${
                      wifiConnected
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                        : 'border-teal-500 bg-teal-50/70 text-slate-900 hover:bg-teal-100/70'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Wifi className="h-4 w-4 text-teal-600" />
                      <span>
                        Lab_X1C_2.4GHz
                        <span className="ml-2 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] text-white">
                          2.4 GHz
                        </span>
                      </span>
                    </span>
                    <span className="font-extrabold text-teal-700">
                      {wifiConnected
                        ? t('lessonActionDone')
                        : lang === 'kk'
                          ? 'Қосылу →'
                          : lang === 'ru'
                            ? 'Подключить →'
                            : 'Connect →'}
                    </span>
                  </button>
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-400">
                    <span>Office_Fast_5GHz</span>
                    <span>5 GHz (2.4 GHz таңдаңыз)</span>
                  </div>
                </div>
              )}

              {stepIdx === 2 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    {/* Mini Smartphone Scanner Frame */}
                    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-slate-900 bg-slate-950 p-2">
                      <QrCode className="h-16 w-16 text-white" />
                      {phoneScanning && (
                        <motion.div
                          initial={{ top: '8%' }}
                          animate={{ top: ['10%', '85%', '10%'] }}
                          transition={{ duration: 0.9, repeat: Infinity }}
                          className="absolute right-1 left-1 h-0.5 bg-teal-400 shadow-[0_0_8px_#2ee6d6]"
                        />
                      )}
                      {phonePaired && !phoneScanning && (
                        <div className="absolute inset-0 flex items-center justify-center bg-emerald-500/90">
                          <Check className="h-10 w-10 text-white" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-xs font-extrabold text-slate-900">
                        📱 Bambu Handy · QR Scanner
                      </div>
                      <p className="text-[11px] leading-snug text-slate-600">
                        {phonePaired
                          ? lang === 'kk'
                            ? 'X1-Carbon смартфоныңызға сәтті байланыстырылды!'
                            : lang === 'ru'
                              ? 'Принтер X1-Carbon успешно привязан к смартфону!'
                              : 'X1-Carbon is now paired with Bambu Handy!'
                          : lang === 'kk'
                            ? 'Сол жақтағы принтер экранында тұрған QR-кодты сканерлеңіз.'
                            : lang === 'ru'
                              ? 'Отсканируйте QR-код на экране 3D-принтера.'
                              : 'Scan the QR code displayed on the 3D touchscreen.'}
                      </p>
                      <button
                        type="button"
                        onClick={handleScanQr}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                          phonePaired
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900 text-teal-300 hover:bg-slate-800'
                        }`}
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        {phonePaired
                          ? t('lessonActionDone')
                          : lang === 'kk'
                            ? 'QR-кодты сканерлеу'
                            : lang === 'ru'
                              ? 'Сканировать QR-код'
                              : 'Scan QR with Phone'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {stepIdx === 3 && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="grid grid-cols-2 gap-1.5">
                    {OBJECTS.map((o) => {
                      const active = objectId === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => {
                            set({ objectId: o.id, viewMode: 'digital' });
                            setSlicedDone(false);
                          }}
                          className={`rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-500'
                          }`}
                        >
                          <div>{tl(o.name)}</div>
                        </button>
                      );
                    })}
                  </div>

                  {objectId === 'nameplate' && (
                    <input
                      type="text"
                      maxLength={10}
                      value={nameText}
                      onChange={(e) => set({ nameText: e.target.value })}
                      aria-label={t('nameText')}
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-xs font-bold uppercase text-slate-900"
                    />
                  )}

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">{t('layerHeight')}:</span>
                    <div className="flex gap-1">
                      {[0.12, 0.2, 0.28].map((lh) => (
                        <button
                          key={lh}
                          type="button"
                          onClick={() => set({ layerHeight: lh })}
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                            layerHeight === lh
                              ? 'bg-teal-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {lh.toFixed(2)} мм
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSliceModel}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                      slicedDone && viewMode === 'printed'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-teal-300 hover:bg-slate-800'
                    }`}
                  >
                    <Layers className="h-4 w-4" />
                    {slicedDone && viewMode === 'printed'
                      ? `${t('lessonActionDone')} · ${job?.totalLayers ?? 0} ${t('layer').toLowerCase()} (G-code)`
                      : lang === 'kk'
                        ? 'Модельді қабаттарға кесу (Slice → G-code)'
                        : lang === 'ru'
                          ? 'Нарезать модель на слои (Slice → G-code)'
                          : 'Slice Model into G-code Layers'}
                  </button>
                </div>
              )}

              {stepIdx === 4 && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap gap-1.5">
                    {MATERIALS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMaterial(m.id)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          materialId === m.id
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {PALETTE.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => set({ color: sw.hex })}
                        title={tl(sw.name)}
                        aria-label={tl(sw.name)}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          color.toLowerCase() === sw.hex.toLowerCase()
                            ? 'scale-110 border-slate-950 ring-2 ring-teal-400'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleLoadFilament}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                      filamentLoaded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-teal-300 hover:bg-slate-800'
                    }`}
                  >
                    <Disc className="h-4 w-4" />
                    {filamentLoaded
                      ? `${mat.name} экструдерге жүктелді ✓`
                      : lang === 'kk'
                        ? `${mat.name} лентасын PTFE түтікпен жүктеу`
                        : lang === 'ru'
                          ? `Загрузить нить ${mat.name} в экструдер`
                          : `Feed ${mat.name} Spool into Extruder`}
                  </button>
                </div>
              )}

              {stepIdx === 5 && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-orange-50 p-2.5">
                      <span className="text-[10px] font-bold text-orange-700">{t('nozzle')}</span>
                      <div className="mt-0.5 font-mono text-sm font-black text-orange-950">
                        {Math.round(simSnap.nozzle)}° / {mat.nozzle}°C
                      </div>
                    </div>
                    <div className="rounded-xl bg-sky-50 p-2.5">
                      <span className="text-[10px] font-bold text-sky-700">{t('bed')}</span>
                      <div className="mt-0.5 font-mono text-sm font-black text-sky-950">
                        {Math.round(simSnap.bed)}° / {mat.bed}°C
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      set({ doorOpen: false, demoSpeed: 1.5 });
                      simControls.restart();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-teal-300 hover:bg-slate-800"
                  >
                    <Cpu className="h-4 w-4" />
                    {lang === 'kk'
                      ? 'Қыздыру мен LiDAR сканерлеуді қайта көру'
                      : lang === 'ru'
                        ? 'Повторить нагрев и сканирование LiDAR'
                        : 'Replay Heating & Micro-LiDAR Scan'}
                  </button>
                </div>
              )}

              {stepIdx === 6 && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>
                      {t('layer')} {simSnap.layer} / {simSnap.totalLayers || job?.totalLayers || 0}
                    </span>
                    <span className="font-mono text-teal-700">
                      {Math.round(simSnap.progress * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={0.5}
                    value={Math.round(simSnap.progress * 1000) / 10}
                    onChange={(e) => {
                      set({ showFinished: false, viewMode: 'printed' });
                      simControls.scrub(Number(e.target.value) / 100);
                    }}
                    className="w-full cursor-pointer"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1">
                      {[1, 2.5, 4].map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => set({ demoSpeed: sp })}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                            demoSpeed === sp
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {sp}×
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => set({ cutaway: !cutaway })}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                        cutaway
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      {t('cutaway')}
                    </button>
                  </div>
                </div>
              )}

              {stepIdx === 7 && (
                <div className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    {lang === 'kk'
                      ? 'Бұйым дайын! Есік ашық, үстел 28 °C-қа дейін суыды.'
                      : lang === 'ru'
                        ? 'Деталь готова! Дверца открыта, стол остыл до 28 °C.'
                        : 'Print Complete! Door open, PEI plate cooled to 28 °C.'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPage('lab')}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-extrabold text-teal-300 hover:bg-slate-800"
                    >
                      {t('heroCtaLab')} →
                    </button>
                    <button
                      type="button"
                      onClick={() => set({ doorOpen: !useApp.getState().doorOpen })}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800"
                    >
                      <DoorOpen className="h-3.5 w-3.5" />
                      {t('openDoor')}
                    </button>
                  </div>
                </div>
              )}

              {/* Helpful Tip Box */}
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{tl(step.tip)}</span>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Prev / Next Step Footer */}
          <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => {
                setAutoPlay(false);
                enterStep(stepIdx - 1, false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              {t('prev')}
            </button>

            <span className="font-mono text-xs font-bold text-slate-500">
              {stepIdx + 1} / {LESSON_STEPS.length}
            </span>

            {stepIdx < LESSON_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  enterStep(stepIdx + 1, false);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-extrabold text-teal-300 shadow-sm transition hover:bg-slate-800"
              >
                {t('next')}
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPage('lab')}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-teal-400"
              >
                {t('finish')} →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Troubleshooting Accordion Below Lesson */}
      <div className="mt-6 rounded-3xl border border-white/10 bg-[#101620] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-white sm:text-lg">{t('troubleTitle')}</h3>
          <span className="text-xs text-slate-400">{t('connectivityNote')}</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TROUBLESHOOTING.map((trItem, i) => {
            const isOpen = openTrouble === i;
            return (
              <div
                key={i}
                className="rounded-2xl border border-white/10 bg-[#0b1017] p-3.5 transition"
              >
                <button
                  type="button"
                  onClick={() => setOpenTrouble(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-white"
                >
                  <span>{tl(trItem.title)}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-teal-300 transition ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-300">
                    {trItem.steps.map((stLine, j) => (
                      <li key={j}>{tl(stLine)}</li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
