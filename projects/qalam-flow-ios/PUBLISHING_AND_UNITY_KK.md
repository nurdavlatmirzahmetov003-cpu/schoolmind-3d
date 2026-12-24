# Android + Unity + iPhone: жасау және жариялау жоспары

2026-10-10 күні ресми құжаттармен тексерілді. Тарифтер, SDK талаптары және store саясаты өзгеруі мүмкін; жіберерде console-дағы ағымдағы талаптарды қайта тексеріңіз.

## 1. Ойын платформасының құрылымын таңдау

Идея іске асады. Android Studio-дағы Kotlin қосымшасына Unity ойынын **Unity as a Library** ретінде қосуға болады. iPhone үшін сол Unity ойыны iOS build болып экспортталады, ал native мәзір/профиль бөлігі Xcode-та SwiftUI арқылы жасалады. Android APK-ті iOS IPA-ға тікелей айналдыратын батырма жоқ.

| Бөлік | Android | iPhone |
|---|---|---|
| Каталог, аккаунт, профиль, баптаулар | Kotlin / Android Studio | SwiftUI / Xcode |
| Ойын, физика, 3D, анимациялар | Unity C# → Android export | Сол Unity C# → iOS export |
| Native ↔ Unity хабар алмасу | Kotlin/Java bridge | Swift + Objective-C / C bridge |
| Ортақ аккаунт, прогресс, leaderboard | Ортақ backend API | Сол backend API |
| Дүкенге берілетін build | Signed release AAB | Signed archive → App Store Connect |

**Ұсыныс:** платформаның басты құндылығы ойын болса, интерфейстің өзін де Unity-де жасаған тиімді болуы мүмкін. Егер бастысы каталог/күнделік/оқу платформасы болып, ішінде бірнеше ойын ашылса, native shell + Unity Library жақсы келеді. Бұл — жобаға арналған архитектуралық ұсыныс.

Unity-дің стандартты Library жолында Android/iOS **толық экранды rendering** қолдайды. Оны шағын карточканың ішіндегі кез келген 3D widget ретінде жоспарламаңыз. Бір процеске бір Unity runtime; unload жасағанда біраз жады қалады; iOS-та `Application.Quit()` кейін сол сессияда runtime-ды қайта ашу мүмкін емес. Ойыннан қайту flow-ын осы шектеулерге сай жобалау қажет. [Unity as a Library](https://docs.unity3d.com/6000.3/Documentation/Manual/UnityasaLibrary.html).

## 2. Алғашқы MVP — қадамдап

1. **Бір ойын таңдаңыз.** Мысалы, 3D логикалық ойын: бір деңгей, бастау/тоқтату, жеңіс, нәтиже. Алдымен бүкіл үлкен платформаны қатар жасамаңыз.
2. **Unity-де ойын loop-ын аяқтаңыз.** C#, loading screen, pause/resume, save checkpoint, touch controls, дыбыс, 30/60 FPS баптауы. Мақсат FPS нақты құрылғыда өлшенеді.
3. **Android Studio shell-ын жасаңыз.** Каталог → ойын карточкасы → «Ойнау» → full-screen ойын → нәтиже → каталогқа қайту.
4. **Unity Android export жасаңыз.** Таңдалған тұрақты Unity нұсқасында Android Build Profile / Export Project; экспорттағы `unityLibrary` модулін Android Studio жобасына қосыңыз. Launcher sample-ын негізгі app орнына қосып жібермеңіз. Unity/JDK/Gradle/AGP/NDK нұсқаларының үйлесімін сол Unity нұсқасының құжатынан тексеріңіз; қазіргі QalamFlow AGP нұсқасын Unity export-қа соқыр көшірмеңіз.
5. **Bridge келісімін жасаңыз.** Мысалы, `{"version":1,"type":"startGame","gameId":"logic-01","level":1}` және жауап `{"version":1,"type":"gameFinished","score":100}`. Android → Unity `UnityPlayer.UnitySendMessage` арқылы; Unity → Android Java bridge арқылы. iOS-та UnityFramework және native bridge қолданылады. Бірдей JSON contract екі платформада жүреді. [Android Library](https://docs.unity3d.com/6000.3/Documentation/Manual/UnityasaLibrary-Android.html), [iOS Library](https://docs.unity3d.com/6000.3/Documentation/Manual/UnityasaLibrary-iOS.html).
6. **Lifecycle тексеріңіз.** Home батырмасы, телефон қоңырауы, экран құлпы, дыбыс тоқтауы, game → menu → game қайта ашылуы, жады, orientation. iOS-та қайта кіру керек flow-та `Application.Quit` қолданбаңыз.
7. **Онлайн прогресс қажет болса backend қосыңыз.** Аккаунт, cloud save, leaderboard, entitlement серверде болсын. Клиенттен келген score-ды бірден шынайы рейтинг деп қабылдамаңыз. Құпия сервер кілттерін APK/IPA ішіне салмаңыз.
8. **iOS build дайындаңыз.** Unity iOS support → iOS export → Mac-та Xcode → UnityFramework интеграциясы → SwiftUI shell. Android-та жасалған UI iOS-қа автоматты көшпейді; Unity ойын логикасы ортақ қалады.
9. **Бір MVP-ді екі нақты телефонда тексеріңіз.** Performance, battery/temperature, crash, әлсіз интернет, offline reconnect, save integrity, сатып алу болса sandbox purchase/restore.
10. **Бета тесттен кейін ғана store release жасаңыз.** Алдымен бір тұрақты ойын, содан кейін каталогты кеңейтіңіз.

## 3. Google Play-ге шығару

1. **Play Console аккаунты.** Жеке немесе ұйым аккаунтын таңдаңыз, identity/contact/device тексерулерін аяқтаңыз. Тіркелу бағасы **US$25 бір рет**. Аккаунт иесі кемінде 18 жаста болуы керек. [Google ресми нұсқаулығы](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en).
2. **Release signing.** Android Studio → Build → Generate Signed App Bundle / APK → **Android App Bundle (AAB)** → upload key жасаңыз. Кілт пен парольді қауіпсіз сақтап, Play App Signing баптаңыз. Бұрынғы debug APK дүкенге арналған release build емес. [App signing](https://developer.android.com/studio/publish/app-signing).
3. **Техникалық release.** Бірегей applicationId, versionCode өсімі, ағымдағы target SDK талабы, 64-bit/ARM64, Unity/native кітапханаларының құрылғы талаптарына үйлесімі, release crash/performance. Native кітапханалар болса ағымдағы 16 KB page-size талабын тексеріңіз. [Page sizes](https://developer.android.com/guide/practices/page-sizes).
4. **Store listing.** Атау, қысқа/толық сипаттама, белгіше, feature graphic, нақты құрылғы скриншоттары, support email және жария privacy policy URL.
5. **App content.** Data safety, ads declaration, content rating, target audience, app access/review нұсқаулығы, аккаунт жою талаптарын толтырыңыз. Analytics/ads SDK қоссаңыз, оның дерек жинауын да мәлімдеңіз. «Offline» сөзі барлық SDK дерек жинамайды дегенді білдірмейді.
6. **Internal test.** Signed release AAB жүктеп, Play арқылы орнатылған build-ті тексеріңіз. Unity кітапханасы, ресурстар, сатып алу, network security release режимінде тексеріледі.
7. **Жаңа жеке аккаунттың closed test-і.** 2023-11-13 күнінен кейін жасалған personal аккаунттарға кемінде **12 tester, үздіксіз 14 күн** opt-in қажет. Одан кейін production access-ке өтініш бересіз; бұл автоматты жариялау кепілдігі емес. [Тестілеу талабы](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en).
8. **Production review және rollout.** Қалған декларацияларды аяқтап, review-ға жіберіңіз. Қабылданған соң staged rollout жасап, crash/ANR және пікірлерді бақылаңыз.

## 4. App Store-ға шығару

1. **Mac/macOS build ортасы.** Native iOS-ты Windows Android Studio ішінде жинап/қол қоя алмайсыз. Қолжетімді Mac, жалға алынған Mac немесе macOS CI runner қолдануға болады; signing пен құрылғы QA бәрібір қажет. [Xcode system requirements](https://developer.apple.com/xcode/system-requirements).
2. **Apple Developer Program.** Apple Account + two-factor authentication, жеке/ұйым enrollment. Бағасы **US$99 жылына**, аймаққа қарай local currency өзгеруі мүмкін. [Enrollment](https://developer.apple.com/programs/enroll/).
3. **App ID және signing.** Өз Bundle ID-іңіз, Developer Team, қажет capabilities. Xcode Automatic Signing-пен құрылғыда тексеріңіз. Сертификаттар/private key-лерді ашық repo немесе чатқа салмаңыз.
4. **App Store Connect-та app жасаңыз.** Bundle ID, атау, SKU, негізгі тіл, жас рейтингі, support URL, privacy policy URL, App Privacy, screenshots, description, review notes. Қолданушы аккаунт жасай алса, қолданба ішінен жою flow-ы болсын.
5. **Release archive.** Apple сол сәтте талап ететін Xcode/SDK нұсқасы → Product → Archive → Validate App → Distribute App → App Store Connect → Upload.
6. **TestFlight.** Build processing аяқталсын, internal testers-ке жіберіңіз. External testing beta review талап етуі мүмкін. Өз iPhone-ыңызға TestFlight арқылы орнату үшін сол build-ке tester ретінде қосыласыз. [TestFlight](https://developer.apple.com/testflight/).
7. **Нақты iPhone QA.** Қайта іске қосу, data persistence, offline, permission denied, screen sizes, Dynamic Type/VoiceOver, delete account, notifications, store purchases/restore. Unity үшін launch/resume/memory/temperature маңызды.
8. **Review-ға жіберу.** Дайын build-ті version-ға тіркеп, review нұсқаулығын толтырыңыз. Қабылданған соң manual release немесе жоспарланған release таңдаңыз. Қабылдану Apple review шешіміне байланысты. [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).

## 5. Ақылы контент, ойындар мен құпиялылық

Ойын ішіндегі цифрлық зат/level/premium жазылым сатылса, әр дүкеннің қолданыстағы payment саясатына сай billing жобалау қажет; аймақ пен app түріне қарай ерекшеліктер бар. Мұны бастапқы MVP-де тегін функциямен бөлек тестілеу оңайырақ. Балаларға бағытталған app, user-generated content, чат, жарнама немесе real-money ойындар қосылса талаптар бөлек қаралады. Нақты monetization моделі анықталмай тұрып бір төлем жолын барлығына дұрыс деп қабылдамаңыз. [Apple Review](https://developer.apple.com/app-store/review/guidelines/), [Google Play policies](https://play.google.com/about/developer-content-policy/).

## 6. Дәл қазіргі QalamFlow үшін келесі әрекет

**Қазір:** Safari HTTPS сілтемесі → жергілікті тіркелу → Add to Home Screen → экспорт көшірмесі → өз iPhone-ыңызда offline тексеру.

**Native release алдында:** Mac-та берілген Xcode жобасын build/test жасау → нақты iPhone QA → privacy/support парақтарын жария дайындау → Developer Program → TestFlight → review. Қазіргі source ZIP App Store-ready деп тексерілген build емес. Дүкен аккаунттары тіркелген жоқ, төлем жасалған жоқ, App Store/Google Play submission орындалған жоқ.

**Android ↔ iPhone sync қажет болса:** алдымен ортақ account/backend немесе Android-ке осы JSON export/import форматын қосу. Қазіргі жергілікті аккаунттар бір серверлік аккаунт болып саналмайды.
