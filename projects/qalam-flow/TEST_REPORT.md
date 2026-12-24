# QalamFlow Premium 1.1 — тексеру нәтижелері

Тексеру: 2026-10-08, Android16 / API36 native эмуляторы, JDK17.

**BUILD SUCCESSFUL.** Debug APK, Android test APK, unit test және lint құрастырылды. Lint: 0 error, 88 warning. Ескертулер негізінен unused ресурстар, dependency нұсқалары және minor style/API ұсыныстары; fatal мәселе жоқ.

## Функционалдық тексеріс

Unit: **1 PASS** (`PasswordHasherTest`). Android instrumentation толық жинағы: **7 PASS** — оның6-сы функционалдық,1-і native visual capture.

| Тест | Нақты тексерілген әрекет |
|---|---|
| DatabaseInstrumentedTest (2) | Room CRUD, базаны жауып ашу, user isolation, қазақша және literal wildcard search; шифрланған сессия мен баптаулар |
| JournalJourneyTest | Register → Welcome → 3 жазба → Logout → қайта ашу → қате/дұрыс password → search/favorite/pin/edit/delete cancel+confirm → нақты статистика |
| FeatureSelectionsTest | Қазақша жазба, category/mood/color, native date/time picker, болашақ reminder, сүзгі, A–Z, Favorites, нақты100% mood distribution |
| PremiumExperienceTest | Нақты қазақша есіммен Welcome, recreation, анимация OFF баптауын сақтау, қайта Login кезінде Home |
| ReminderInstrumentedTest | Нақты4 секундтық alarm және notification; хабарламалар OFF кезінде жеткізілмеуі |
| PreviewCaptureTest | Өз аккаунтындағы нақты Room деректерімен12 native PNG: auth/register/welcome/home/cards/editor/detail/favorites/statistics/moods/profile |

Соңғы gradient/icon/typography түзетулерінен кейін `FeatureSelectionsTest` және `PreviewCaptureTest` қайта іске қосылды. Дәлелі: `verification/premium-polish.txt`.

## Экран өлшемдері

- 320×640dp (560×1120px): native visual/UI сценарий PASS.
- 360×780dp (630×1365px): native visual/UI сценарий PASS.
- Шамамен411×891dp (720×1560px): толық жинақ және соңғы visual/UI сценарий PASS.

Шағын экрандарда ұзын формалар мен Welcome мазмұны scroll арқылы ашылады. Keyboard ашылып-жабылғаннан кейін fields/Save қолжетімділігі native сценариймен тексерілді. Үш өлшемнің PNG кадрлары workspace previews папкасында. Архивте негізгі12 PNG, дизайн көрінісі және шағын экран QA көрінісі бар.

## Дерек сақталуы

`tools/verify_process_persistence.py` нақты Android force-stop және relaunch орындады. Соңғы Journey аккаунтының2 жазбасы сақталды; барлық DB өрісінің SHA-256 нәтижесі бірдей. Дәлел: `verification/process-persistence.json`. Room schema1 сақталды; redesign DAO/Entity/Repository/PBKDF2/Keystore құрылымын өзгертпейді.

## Жергілікті визуалдар

XML ресурс parse және18 қазақша әріптің font cmap тексерісі PASS. `verification/design-validation.json`. Nunito Sans APK ішінде; SIL OFL лицензиясы жобада. Иллюстрациялар — жергілікті native vectors. Runtime INTERNET permission жоқ.

Анимациялар экран жабылғанда тоқтайды; preference OFF және system animation duration zero ескеріледі. 60FPS benchmark жүргізілген жоқ. Alarm дәлдігі жүйелік permission мен Android power management тәртібіне байланысты; inexact fallback сақталды.

Тест аккаунттары тек тест эмуляторында жасалды. Орнатылатын APK құрамында алдын ала толтырылған database жоқ.
