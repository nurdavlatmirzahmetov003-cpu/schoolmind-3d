# QalamFlow for iPhone

Қазақ тіліндегі QalamFlow Premium күнделігінің екі нұсқасы дайындалды:

1. **Safari / PWA** — Windows + iPhone бар қолданушыға арналған, HTTPS сілтемесімен ашылады.
2. **SwiftUI + SwiftData iOS жобасы** — Xcode арқылы native iPhone қосымшасын жинауға арналған бастапқы код. Windows-та iOS SDK жоқ болғандықтан native build, Simulator және signing тексерілген жоқ; дайын IPA ретінде ұсынылмайды.

## Қазір iPhone-да ашу

Мекенжай: **(private demo)**

1. Сілтемені iPhone-да **Safari** арқылы ашыңыз. Sites иесіне жеке қолжетімділік сақталған: сұралса, осы сайт жасалған ChatGPT аккаунтыңызбен кіріңіз.
2. Қосымшаның ішінде **Тіркелу** арқылы жергілікті QalamFlow аккаунтын жасаңыз. Бұл ChatGPT аккаунтынан бөлек.
3. Safari → **Бөлісу / Share ↑ → Басты экранға қосу / Add to Home Screen → Add**. Жүйе «Open as Web App» көрсетсе, қосыңыз.
4. Қосылған QalamFlow белгішесін ашыңыз. Safari мен басты экрандағы web app сақтау орындары жүйеге қарай бөлек болуы мүмкін: қажет болса, сол жерде қайта тіркеліп, JSON импорттаңыз.
5. Алғаш интернетпен ашып, **«Құралдар офлайн ашуға дайын»** хабарын күтіңіз. Одан кейін airplane mode кезінде ашуды өз iPhone-ыңызда тексеріңіз.

Safari немесе басты экрандағы нұсқа — **App Store-дан орнатылған native қолданба емес**. Private hosting авторизациясы, браузер саясаты және кэштің сақталуы нақты iPhone-да қосымша тексеріледі. Chromium-дегі офлайн тест сәтті өтті, физикалық Safari бұл компьютерде қолжетімсіз.

## Мүмкіндіктер

Екі нұсқада: қазақша тіркелу/кіру, жеке аккаунт жазбалары, CRUD, бос тақырыпты қабылдамау, жоюды растау, іздеу, 6 категория, 6 түс, 6 көңіл күй, таңдаулы, бекіту, сұрыптау, нақты статистика, профиль, анимация баптауы, аккаунтты жою, JSON экспорт/импорт.

| | Safari / PWA | Native iOS бастапқы коды |
|---|---|---|
| Сақтау | IndexedDB, AES-256-GCM шифрланған vault | SwiftData, iOS Data Protection |
| Құпиясөз | PBKDF2-SHA256, 210 000 итерация, кездейсоқ salt | PBKDF2-SHA256, 210 000 итерация, кездейсоқ salt |
| Сессия | Кілт тек жедел жадта; қайта ашқанда пароль сұралады | Keychain-дегі ағымдағы user ID |
| Еске салу | Жазбадағы күн/уақыт + Calendar `.ics` экспорты | UNUserNotificationCenter жергілікті хабарламалары |
| Офлайн | Алғашқы HTTPS ашылу + сәтті service worker кэші қажет | Орнатылғаннан кейін интернет қажет емес |
| Орнату | Safari → Add to Home Screen | Mac + Xcode немесе TestFlight/App Store |

PWA фондық notification жібермейді: Safari жабық кезде таймер жұмыс істемейді. Еске салуы бар жазбаның ішіндегі **Calendar-ға қосу** батырмасын қолданыңыз; файлды Calendar-да ашып, оқиғаны растау қажет. Native iOS ең жақын **60** болашақ еске салуды жоспарлап, әр ашылу/сақтау кезінде тізімді жаңартады. Focus, рұқсат және жүйе баптаулары жеткізілуіне әсер етеді.

## Деректерді сақтау және көшіру

- **Профиль → Жазбаларды экспорттау** арқылы Files-қа көшірме сақтаңыз. JSON — ашық мәтін; құпия дерек ретінде сақтаңыз.
- **Импорттау** бар жазбаларды алмастырмай, ағымдағы аккаунтқа қосады. 10 MB, 5000 жазба шегі бар.
- Құпиясөзді қалпына келтіру сервері жоқ. Құпиясөзді ұмытпау қажет.
- Safari деректерін тазалау, браузер сақтау орнын босатуы немесе native қолданбаны жою жергілікті жазбаларды жоя алады. Экспорт — сақтық көшірме.
- **Android Room, iPhone SwiftData және Safari IndexedDB — бөлек базалар. Автоматты синхрондау жоқ.**
- JSON пішімі осы жаңа Safari және SwiftUI нұсқалары арасында үйлеседі. Қазіргі Android APK-де JSON экспорт/импорт жоқ; Android-тен автоматты көшіру осы өзгеріске кірмейді. Болашақта Android-ке осы форматты қосуға немесе ортақ backend жасауға болады.

## Mac қолжетімді болғанда native iOS іске қосу

1. `ios/QalamFlow.xcodeproj` файлын қолдау көрсетілетін macOS-тағы **Xcode 16 немесе жаңарақ** нұсқасында ашыңыз. Store-ға жіберерде Apple талап ететін ағымдағы Xcode/SDK қолданыңыз.
2. **QalamFlow** scheme → iPhone Simulator → **Run**. Deployment target: **iOS 17.0**, iPhone.
3. **Product → Test** арқылы 4 XCTest-ті орындаңыз: hashing, validation, SwiftData persistence/CRUD/isolation, portable JSON dates.
4. Нақты iPhone үшін: Xcode → Settings → Accounts → Apple Account; target → Signing & Capabilities → Team; bundle ID-ді өзіңізге тиесілі бірегей ID-ге ауыстырыңыз.
5. iPhone-ды қосыңыз, Trust беріңіз; қажет болса **Settings → Privacy & Security → Developer Mode**. Құрылғыны таңдаңыз → Run.
6. Тегін Personal Team жеке құрылғыда тестілеуге жарайды, provisioning мерзімі шектеулі. TestFlight/App Store үшін Apple Developer Program қажет.
7. Release алдында барлық экранды, Dynamic Type, VoiceOver, қайта ашылғандағы сақтау, екі аккаунт, notification permission denied/allowed, logout және экспорт/импортты нақты құрылғыда тексеріңіз.

Terminal: `bash verify-on-mac.sh` generic Simulator build жасайды. Тест үшін script көрсеткен қолжетімді simulator UUID-ін пайдаланыңыз.

Native iOS деректерінде бөлек қолданбалық AES шифрлау жасалмаған; мәтін SwiftData ішінде, iOS Data Protection қорғанысымен сақталады. Мұны end-to-end encryption немесе бұлттық резервтік көшірме деп атауға болмайды. SwiftData schema өзгерсе migration жоспарлап, қолда бар базаны өшірмей тексеру қажет.

## Құрылым

```text
web/dist/                 HTML/CSS/JS, original SVG, local Nunito Sans, service worker
web/tests/core.test.mjs    Қауіпсіз сақтау, іздеу, validation, статистика, calendar tests
web/tools/browser-qa.mjs   Chromium iPhone viewport сценарийі
ios/QalamFlow/             SwiftUI экрандары, SwiftData, Keychain, PBKDF2, notifications
ios/QalamFlowTests/        Mac-та орындалатын XCTest
ios/QalamFlow.xcodeproj/   Дайын shared scheme бар Xcode жобасы
previews/                 Нақты браузер скриншоттары (native iOS скриншоты емес)
verification/             Тексеру нәтижелері (архивке жеке QA аккаунттары қосылмайды)
PUBLISHING_AND_UNITY_KK.md Store-ларға шығару және Unity интеграциясының қадамдары
```

Windows жергілікті preview: `cd web`, `node tools/serve.mjs`, кейін `http://127.0.0.1:4173`. Бұл localhost мекенжайы басқа iPhone-да ашылмайды; iPhone үшін жоғарыдағы HTTPS сілтемесін пайдаланыңыз.

## Тексеру шекарасы

Safari/PWA: 6 core test, 17 браузер сценарийі, 320/375/430/1024 px layout, браузер процесін қайта ашу, офлайн read/create. Native: 11 Swift файлы tree-sitter синтаксисінен өтті; PBX жобасы екі target ретінде оқылды, plist/XML ресурстары тексерілді. **Бұл Xcode compilation немесе физикалық iPhone QA орнына жүрмейді.** Толық есеп: `TEST_REPORT.md`.

Дизайн: QalamFlow Premium пастель палитрасы, жергілікті original journal SVG / SwiftUI иллюстрациясы, жұмсақ қозғалыс, reduced motion. Nunito Sans SIL OFL лицензиясы `web/licenses/` ішінде. Native iOS жүйелік rounded қаріпті қолданады.
