# AYU Guide — Менің университетім

Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университетіне арналған Android анықтамалық. Kotlin, Android Views және XML layouts қолданылған. Негізгі мәлімет, суреттер, 81 бакалавриат бағдарламасы және қолда бар шекті бал деректері интернетсіз ашылады. Шекті бал кестесінің толық емес екені қосымшада бөлек ескертіледі.

## Android Studio-да ашу

1. **File → Open** басып, осы `AYUGuide` папкасын таңдаңыз.
2. Gradle Sync аяқталғанын күтіңіз.
3. Эмуляторды немесе Android құрылғысын таңдаңыз.
4. Жоғарғы панельдегі жасыл **Run ▶** батырмасын басыңыз.

Командалық жолдан: `./gradlew assembleDebug`. APK: `app/build/outputs/apk/debug/app-debug.apk`.

## Экрандар

`SplashActivity`, `MainActivity`, `UniversityInfoActivity`, `FacultiesActivity`, `MajorsActivity`, `AdmissionScoresActivity`, `QuizActivity`, `CampusActivity`, `ContactActivity`, `SettingsActivity`.

## Практикалық тапсырма талаптарының орындалуы

| Талап | Қай жерде орындалды |
|---|---|
| Кемінде 3 Activity | AndroidManifest.xml және 10 Activity |
| Activity және explicit Intent | MainActivity батырмаларынан жеке экрандарға өту |
| Implicit Intent | ContactActivity: ACTION_DIAL, ACTION_SENDTO, geo, ACTION_VIEW |
| ConstraintLayout | Әр Activity-дің жеке жарамды XML layout файлы және activity_splash.xml |
| TextView, ImageView, Button | activity_splash.xml; MainActivity және Ui.kt арқылы жасалатын MaterialButton |
| Кемінде 2 сурет | AYU ресми логотипі және ресми сайт/академиялық департамент галереясының суреттері |
| Кемінде 3 батырма | MainActivity: университет туралы, мамандықтар, байланыс |
| RecyclerView | FacultiesActivity, MajorsActivity, AdmissionScoresActivity |
| Material Design | MaterialCardView, MaterialButton, MaterialToolbar, SwitchMaterial |
| Артқа қайту | BaseActivity toolbar back arrow және жүйелік Back |
| Бір стиль | colors.xml, values-night/colors.xml, themes.xml, Ui.kt |
| Splash Screen | SplashActivity, 3D тәрізді rotationY және ParticlesView |
| Dark/Light Theme | SettingsActivity, App.kt, SharedPreferences |
| Admission calculator | AdmissionScoresActivity |
| Бағыт таңдауға көмекші | QuizActivity |

## Деректер және шектеулер

- Факультет атаулары: [AYU ресми сайты](https://ayu.edu.kz/kz/).
- Тарихы: [AYU тарих беті](https://ayu.edu.kz/kz/50/tarihce) және [университет тарихы](https://ayu.edu.kz/en/50/tarihce).
- Байланыс: [AYU байланыс беті](https://ayu.edu.kz/kz/93/iletisim).
- 2025 жылғы студенттер, халықаралық студенттер, факультет пен түлектер саны: [AYU «Университет сандары»](https://ayu.edu.kz/kz/4298/akademik-veriler).
- 2026 жылғы мемлекеттік ҰБТ минимумдары: [ҚР Ғылым және жоғары білім министрлігі](https://www.gov.kz/memleket/entities/sci/press/news/details/1209963).
- 2026–2027 AYU шекті балдары: [ресми PDF сілтемесі](https://talapker.ayu.edu.kz/storage/documents/1780038844_bSfno.pdf). **2026 жылғы 24 қыркүйекте сілтеме 404 қайтарды.** Іздеу индексінде көрінген 33 жол ғана `admission_scores_2026.json` файлына енгізілді. Бұл толық кесте емес. PDF ашылған кезде қалған жолдарды қосып, осы мәндерді түпнұсқамен түгел салыстыру қажет. Бастапқы промпттағы B044/B045/B046 тексеру мәндері іздеу индексіндегі 65 балмен қайшы; қосымша индекстегі мәнді қолданады және оны толық PDF растауы деп есептемейді.
- `MajorsActivity` [AYU ресми бакалавриат каталогында](https://ayu.edu.kz/kz/programlar/) көрсетілген 81 нақты **6B бағдарламаны** кодымен, атауымен, факультетімен және ресми бетінің сілтемесімен көрсетеді. Жеке беттерде бар сипаттама, оқу нәтижелері және кәсіби қызмет саласы да `programs.json` файлына сақталады. Каталог 2026 жылғы 24 қыркүйекте түсірілді; оны `tools/sync_official_programs.py` арқылы жаңартуға болады. Бейіндік пәндер, оқу мерзімі және нақты B топ сәйкестігі каталогтың жалпы тізімінде түгел берілмегендіктен ойдан қосылмады. B топтары мен шекті балдары бөлек экранда көрсетіледі.
- Калькулятор жалпы баллды AYU шегімен салыстырады. Пәндік минимумдарды пайдаланушы бөлек тексеруі керек; нәтиже грантқа түсу кепілі емес.
- Құрылғыда браузер/телефон/email/карта қолданбасы болса, ContactActivity-дегі implicit Intent батырмалары жұмыс істейді.

## Сурет көздері

- `ayu_logo.png`: https://ayu.edu.kz/admin/resimler/logolar/logo_689092a21dcbfAYU_Logo_KAZ.png
- `ayu_student_life.jpg`: https://ayu.edu.kz/assets/images/about/a2.jpg
- `ayu_student_books.jpg`: https://ayu.edu.kz/assets/images/about/a1.jpg
- `ayu_gallery_1.jpg`–`ayu_gallery_6.jpg`: https://students.ayu.edu.kz/ сайтындағы «Университет кампусының өмірі» галереясы (`upload/gallery_2_1-K1ICM66Z_9465-tr.jpg` үлгісіндегі URL).

Суреттер AYU домендерінен алынды. Қазіргі hero суреті студенттерді және артқы планда университет ғимаратын көрсетеді; ол ғимараттың дербес фасад фотосы ретінде белгіленбеген.
