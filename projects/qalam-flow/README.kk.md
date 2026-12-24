# QalamFlow Premium 1.1 — Smart Personal Journal

Қазақ тіліндегі офлайн Android күнделігі. Premium1.1 дизайны: жұмсақ gradient, жергілікті vector иллюстрациялар, Nunito Sans, жылы Welcome және lifecycle бойынша басқарылатын анимациялар. Kotlin + XML + Material Design 3. Жазбалар интерфейс макетінен емес, нақты **Room Database** базасынан оқылады. Compose және сервер қолданылмайды.

## Android Studio-да іске қосу

1. **File → Open → QalamFlow** папкасын таңдаңыз.
2. Gradle Sync аяқталғанын күтіңіз. Алғашқы Sync тәуелділіктерді жүктеу үшін интернетті пайдаланады; қосымшаның өзі офлайн жұмыс істейді.
3. **Gradle JDK: 17** таңдаңыз. Android SDK 36 және Build Tools 36.0.0 орнатылған болуы керек.
4. Android 8.0 / API 26 немесе одан жаңа құрылғыны/эмуляторды таңдаңыз.
5. **Run ▶ app** басыңыз. **Тіркелу** бөлімі арқылы өз аккаунтыңызды жасаңыз. Жеке Welcome экранында **Менің кеңістігімді ашу ✨** басыңыз. Қайта кіру тікелей басты бетке өтеді.

Осы компьютердегі жоба `QalamFlow` жолынан да ашылады. Windows-та кириллицасы бар жолдағы JVM тесттері үшін осы қысқа жолды пайдалану ұсынылады. Басқа компьютерде ZIP-ті `C:\AndroidProjects\QalamFlow` сияқты жолға шығарыңыз. `local.properties` — тек осы компьютерге арналған файл, ZIP-ке қосылмайды; Android Studio оны SDK жолымен өзі жасайды.

## Жаңа дизайн

- Splash, Login/Register, жеке Welcome, Home, Favorites, Editor, Detail, Statistics және Profile бір стильге келтірілді.
- Тәулікке сай header реңкі, күн сайын ауысатын жергілікті жылы ой, pastel карточкалар және қалқымалы navigation.
- Қалқымалы иллюстрациялар, count-up, progress, stagger, heart/pin/category/mood/button micro-анимациялары.
- Анимация баптауы және Android жүйесінің reduced-motion таңдауы сақталады.
- Нақты Android скриншоттары: [дизайн көрінісі](previews/QalamFlow-Premium.png). [Дизайн туралы](DESIGN_NOTES.md).

## Негізгі мүмкіндіктер

- Аккаунт тіркеу, кіру, растау диалогымен шығу.
- Пароль: кездейсоқ 128-bit salt + PBKDF2WithHmacSHA256, 210 000 итерация. Plain text пароль базаға жазылмайды.
- Сессия: Android Keystore AES-GCM кілтімен шифрланған ID, Preferences DataStore.
- Жазба жасау, оқу, өзгерту, растау арқылы өшіру — нақты Room CRUD.
- Әр жазба `userId` және Foreign Key арқылы аккаунтқа тиесілі. Басқа аккаунт жазбалары көрсетілмейді.
- Тақырып пен мәтін бойынша жедел іздеу, қазақша әріптердің регистрін ескеретін іздеу.
- 6 категория, 6 көңіл күй, 6 пастель түсі.
- Ең жаңа/ескі, A–Z/Z–A сұрыптау. Бекітілген жазбалар әрқашан жоғарыда.
- Таңдаулы, статистика, профиль, бос экранның орнына empty state.
- DatePicker + TimePicker, AlarmManager, Android notification.
- Хабарламалар және анимациялар ON/OFF баптаулары.
- RecyclerView ListAdapter + DiffUtil, карточка, жүрекше, FAB, экран ауысуы және splash анимациялары.

## Дерек қалай сақталады?

`qalamflow.db` қолданбаның ішкі сақтау орнында орналасады. Процесті жабу, қайта Run жасау немесе аккаунттан шығу базаны өшірмейді. APK-ті **сол package ID және signing key** арқылы жаңарту деректерді сақтайды. Қосымшаны жою / Clear storage жасау жергілікті аккаунт пен жазбаларды жояды.

`fallbackToDestructiveMigration()` қолданылмайды. `app/schemas/…/1.json` базаның схемасын сақтайды. Кейін database version өзгерсе, `Migration(1, 2)` жасап, `AppDatabase.create()` ішінде `.addMigrations(...)` арқылы қосу қажет.

## Еске салу

Редактордағы **Еске салу** қосқышын қосып, болашақ күн мен уақытты таңдаңыз. Android 13+ жүйесінде хабарлама рұқсаты сұралады. Android 12+ жүйесінде **Профиль → Дәл уақытта еске салу** арқылы exact alarm рұқсатын беруге болады. Рұқсат жоқ болса, inexact alarm жұмыс істейді және Android хабарламаны кешіктіруі мүмкін.

Телефон қайта жүктелгенде және APK жаңарғанда болашақ еске салулар қайта жоспарланады. Құпиялылық үшін хабарламалар тек ағымдағы аккаунтқа көрсетіледі. Logout еске салуларды тоқтатады, қайта кіру болашақ еске салуларды қалпына келтіреді. Жүйелік Force stop фондық alarm жұмысын келесі ашуға дейін тоқтатады.

## Жоба құрылымы

```text
app/src/main/java/kz/qalamflow/
  data/local/       AppDatabase, entity/, dao/
  repository/       JournalRepository
  viewmodel/        JournalViewModel + StateFlow
  adapter/          NoteAdapter + DiffUtil
  ui/auth/          Splash, Login / Registration, First Welcome
  ui/components/    Native gradient PremiumChip
  ui/home/          Home + shared note list
  ui/favorite/      Favorite notes
  ui/note/          Editor, Detail
  ui/statistics/    Counts, mood, category bars
  ui/profile/       Account, settings, logout
  notification/     Alarm scheduling, notification, reboot receiver
  utils/            Hashing, encrypted session, lifecycle motion, UI helpers
app/src/main/res/   XML layouts, strings, themes, vectors, menus, navigation
app/src/test/       Password hashing unit test
app/src/androidTest/ Room persistence, CRUD, isolation, session, UI journey, pickers, selections, reminders
```

## Тесттерді іске қосу

```powershell
.\gradlew.bat :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
.\gradlew.bat :app:connectedDebugAndroidTest
```

ReminderInstrumentedTest эмуляторға notification және exact alarm рұқсаттарын тест ішінде өзі береді. Қолмен тексеру үшін:

```powershell
adb shell pm grant kz.qalamflow android.permission.POST_NOTIFICATIONS
adb shell appops set kz.qalamflow SCHEDULE_EXACT_ALARM allow
```

UI тесті өз аккаунтын жасап, Welcome арқылы өтеді, 3 жазба қосады, logout және Activity қайта ашуды тексереді, қате парольді қабылдамайды, қайта кіргенде 3 жазбаны көреді, іздеу/таңдаулы/бекіту/өңдеу/өшіруді орындайды. Room тесті базаны нақты жауып қайта ашады және деректердің сақталғанын тексереді.

`FeatureSelectionsTest` қазақша мәтінді, категорияны, mood пен түсті сақтауды, native DatePicker/TimePicker терезелерін, категория сүзгісін, A–Z сұрыптауды, Таңдаулы экранын және жиі mood статистикасын UI арқылы тексереді. Соңғы тексеру нәтижелері `TEST_REPORT.md` және `verification/` ішінде.

## Қорғау кезінде түсіндіру

`Fragment → ViewModel → Repository → DAO → Room` — негізгі бағыт. DAO `suspend` функциялары IO coroutine ішінде орындалады. DAO `Flow` базада өзгеріс болса жаңа тізім береді; ViewModel `StateFlow` арқылы UI-ға жібереді. `ListAdapter` жаңа тізімді `DiffUtil` арқылы салыстырады, сондықтан CRUD әрекеттерінен кейін карточкалар автоматты жаңарады.

`NoteEntity` — жазба моделі, `UserEntity` — аккаунт моделі. Insert жаңа жазба жасайды, Query оқиды, Update өзгертеді, Delete тек диалогтағы растаудан кейін жояды. Бос тақырып UI және repository деңгейінде тексеріледі.

Құрастыру нұсқалары мен alarm мінез-құлқы: [AGP ресми құжаттамасы](https://developer.android.com/build/releases/agp-9-0-0-release-notes), [Room](https://developer.android.com/training/data-storage/room), [AlarmManager](https://developer.android.com/develop/background-work/services/alarms).

`PremiumExperienceTest` жеке есімді, Welcome recreation, анимация баптауын сақтау және қайта кіруде Welcome қайталанбауын тексереді. `PreviewCaptureTest` өз тест аккаунтындағы нақты Room деректерімен 12 экран көрінісін сақтайды. Қосымша таза орнатылғанда тест жазбалары жоқ.

XML ресурстар қолмен өңделеді. `python tools/verify_design.py` оларды өзгертпей тексереді. Қаріп лицензиясы: `licenses/NunitoSans-OFL.txt`.
