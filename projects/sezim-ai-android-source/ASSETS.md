# SEZIM AI — Пайдаланылған ресурстар мен лицензиялар (ASSETS)

Барлық графикалық, дыбыстық, шрифттік және ЖИ модельдері ашық лицензиямен немесе процедуралық код арқылы жасалған.

## 1. Шрифттер (Google Fonts — OFL-1.1)
| Ресурс | Мақсаты | Дереккөз | Лицензия |
|---|---|---|---|
| **Nunito** | Негізгі тақырыптық шрифт (қазақ әріптері: Ә Ғ Қ Ң Ө Ұ Ү Һ І толық қолдау) | https://fonts.google.com/specimen/Nunito | SIL Open Font License 1.1 |
| **Onest** | Негізгі мәтін шрифті (Cyrillic-ext, қазақ глифтері толық) | https://fonts.google.com/specimen/Onest | SIL Open Font License 1.1 |
| **Montserrat** | Ересек режимнің тақырыптық шрифті (Cyrillic-ext) | https://fonts.google.com/specimen/Montserrat | SIL Open Font License 1.1 |

## 2. 3D модельдер мен визуалдар
| Ресурс | Мақсаты | Дереккөз | Лицензия |
|---|---|---|---|
| Процедуралық 3D кейіпкерлер (`src/three/Character.jsx`) | Питомец-робот (5 эволюция кезеңі), 5 көмекші (Робот, Мысық, Үкі, Түлкі, Жалғызмүйіз), 3 ЖИ-бот (Ұстаз, Сергек, Жүрек), барлық 3D киімдер мен аксессуарлар | Жоба ішінде React Three Fiber + Three.js геометриясымен код арқылы жасалған | Меншікті код (MIT) |
| 3D арал, бөлме, эмоция шарлары және 3D эмоция кристалы (`src/three/IslandScene.jsx`, `PetRoom.jsx`, `MoodOrbs.jsx`, `EmotionCrystal.jsx`) | Landing, Басты бет, Питомец бөлмесі, Эмоция сканерінің 3D кристалы | Жоба ішінде процедуралық Three.js геометриясы мен шейдер/материалдар | Меншікті код (MIT) |
| Иконкалар (`lucide-react`) | Интерфейс иконкалары | https://github.com/lucide-icons/lucide | ISC License |

## 3. Дыбыстар мен дауыс
| Ресурс | Мақсаты | Дереккөз | Лицензия |
|---|---|---|---|
| Web Audio синтетикалық UI дыбыстары (`src/lib/fx.js`) | Батырма шерту, жеңіс аккордтары, монета, хабарлама дыбыстары | Web Audio API арқылы нақты уақытта генерацияланады | Меншікті код (MIT) |
| Gemini TTS (`gemini-2.5-flash-preview-tts`) + Web Speech API | Кейіпкерлердің қазақша дауысы | Google Gemini API / Браузер синтезаторы | Google API Terms |

## 4. Құрылғыдағы ЖИ модельдері (On-device AI — 8-кезең)
| Модель / кітапхана | Файлдар / ID | Дереккөз | Лицензия |
|---|---|---|---|
| **@vladmandic/face-api** (`tiny_face_detector`, `face_landmark_68_tiny`, `face_expression_model`) | `public/models/face/*` (~600 КБ) — бет-әлпетті, 68 нүктені және 7 базалық мимиканы браузерде тану | https://github.com/vladmandic/face-api | MIT License |
| **@huggingface/transformers** (Transformers.js v4) | Браузердегі ONNX Runtime Web қозғалтқышы | https://github.com/huggingface/transformers.js | Apache-2.0 |
| **jdp8/multilingual_go_emotions-ONNX** (қосымша, қолданушы жүктейді) | Көптілді мәтін эмоциясын тану (28 GoEmotions класы → 8 эмоция) | https://huggingface.co/jdp8/multilingual_go_emotions-ONNX | Apache-2.0 / MIT |
| **onnx-community/wav2vec2-emotion-recognition-ONNX** (қосымша, қолданушы жүктейді) | Дауыс интонациясынан эмоция белгілерін тану (16 кГц аудио) | https://huggingface.co/onnx-community/wav2vec2-emotion-recognition-ONNX | Apache-2.0 |
