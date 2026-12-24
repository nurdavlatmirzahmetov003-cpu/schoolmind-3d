# QalamFlow iPhone — тексеру есебі

Күні: 2026-10-10. Орта: Windows, Node.js 24, Chromium, Python 3.10. Бұл есепте нақты орындалған тексеріс пен әлі орындалмаған iOS тексерісі бөлек берілген.

## Safari / PWA

**6 / 6 core test өтті** (`node --test web/tests/core.test.mjs`):

1. PBKDF2/AES-GCM vault serialization round-trip; қате пароль және өзгертілген ciphertext қабылданбайды.
2. Қазақша регистрсіз literal іздеу; бекітілген жазбалар бірінші, favorites/category filter.
3. Бос тақырып validation; импорттағы ID collision бар жазбаны алмастырмайды; жарамсыз күн қабылданбайды.
4. Дүйсенбіден басталатын апта, нақты category/mood/word статистикасы.
5. HTML escaping және Calendar ICS ішіндегі арнайы таңбаларды escaping.
6. Импорттағы жарамсыз ID UUID-ге ауысады; Calendar UID-і жаңа ICS жолдарын енгізуге жол бермейді.

**17 / 17 Chromium сценарийі өтті** (`verification/browser-report.json`):

- Жаңа аккаунт, жеке Welcome, whitespace title validation.
- Категория, көңіл күй, reminder бар жаңа жазбаны сақтау.
- Үш нақты жазба, pinned-first көрсету, қазақша іздеу.
- Таңдаулы және нақты статистика.
- JSON экспорт, басқа аккаунтқа тәуелсіз импорт.
- Анимацияны өшіру, қате құпиясөзді қабылдамау, аккаунт оқшаулығы.
- Update, жоюдан бас тарту, растау арқылы delete.
- 320, 375, 430, 1024 px кезінде көлденең overflow жоқ.
- **Браузер процесін толық жауып қайта іске қосқанда** шифрланған үш жазба сақталған.
- **Офлайн reload → кіру → оқу**, содан кейін **офлайн create** сәтті өтті.
- Uncaught browser error жоқ.

`node --check` арқылы JS синтаксисі тексерілді. Барлық manifest icons және service worker файлдары бар. Nunito Sans ішіндегі 18 қазақша extended uppercase/lowercase glyph тексерілді. Скриншоттар `previews/` ішінде: олар Chromium-дегі iPhone viewport көрінісі, native iOS немесе физикалық Safari түсірілімі емес.

## Native SwiftUI / SwiftData

**Орындалды:**

- 10 app Swift файлы + 1 test файлы tree-sitter Swift parser-ден синтаксис қатесінсіз өтті.
- `.pbxproj` OpenStep parser арқылы оқылды: `QalamFlow`, `QalamFlowTests` target-тері бар.
- Shared scheme XML, privacy manifest және entitlement plist тексерілді.
- 1024×1024 RGB app icon, iOS 17 deployment target, source/resource membership тексерілді.
- Windows ортасына қате IPA немесе жасанды iOS скриншоты шығарылған жоқ.

**Орындалмаған:**

- Xcode compilation, Swift type checking, SwiftData macro expansion.
- iOS Simulator және нақты iPhone UI/notification тесті.
- Developer Team signing, provisioning, Archive/IPA.
- TestFlight немесе App Store submission/review.

Сондықтан native жобаның source structure/syntax тексерісі **build passed** дегенді білдірмейді. Mac-та Xcode → Product → Test орындау қажет. 4 XCTest берілді: password hashing, draft validation, SwiftData persistent reopen/CRUD/account isolation, Safari ISO date decoding. CI workflow берілді, бірақ бұл сессияда іске қосылған жоқ.

## Жариялау

Safari/PWA owner-private HTTPS Sites мекенжайына жарияланды:
(private demo)

Deployment tool status: **succeeded**. Site source commit:
`98cb5fc9b5d7cc541cd8312b174df794a6b67a7a`.

QA IndexedDB profile-дары, JSON fixture экспорты, credentials және браузер cookie-лері deployment/source ZIP-теріне қосылмайды. Сайтта алдын ала production аккаунт/жазба жоқ. Private hosting авторизациясын және офлайн caching-ті физикалық iPhone-да қосымша тексеру керек.

## Қалған практикалық шектеулер

- Native build/test үшін Mac және Xcode қажет.
- Safari нұсқасының background notification-ы жоқ; Calendar ICS flow ұсынылады және нақты iPhone-да тексеріледі.
- PWA сақтау орны браузердің eviction/clear-data саясатына тәуелді. JSON backup маңызды.
- Android, native iOS және Safari арасында автоматты sync жоқ. Жаңа Safari/native JSON форматтары үйлеседі; ескі Android APK-де бұл экспорт әзірше жоқ.
- Native SwiftData мәтіні бөлек app-level шифрланбайды; iOS Data Protection қолданылады.
