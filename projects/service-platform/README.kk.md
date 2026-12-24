# Stage2ServicePlatform

Бұл Android Studio жобасы кестедегі 2-ші этапқа арналған: **сол проектке Service қосу**.
Қосымша ішінде Service мақсаты, Service түрлері және интернеттен дерек алу тақырыптары карточка түрінде берілген.

## Қай сұраққа қай код тиесілі

- **11-сұрақ:** `ServiceStudyRepository.java`, `BackgroundStartedService.java`, `MainActivity.java`
- **12-сұрақ:** `ServiceStudyRepository.java`, `ServiceTypeGuide.java`, `BackgroundStartedService.java`, `LessonBoundService.java`, `LegacyIntentLessonService.java`, `LessonForegroundService.java`
- **15-сұрақ:** `InternetFetchService.java`, `RemoteArticleParser.java`, `RemoteArticleValidator.java`, `RemoteArticleParserTest.java`
- **29-сұрақ:** `ServiceStudyRepository.java`, `ServiceTypeGuide.java` және барлық service demo сыныптары

## Android Studio-да ашу

1. Android Studio ашыңыз.
2. **Open** басып, осы папканы таңдаңыз: `Stage2ServicePlatform`.
3. Gradle Sync аяқталған соң **Run app** басыңыз.

## Тесттер

- Unit тесттер: `app/src/test/java`
- Instrumentation және UI тесттер: `app/src/androidTest/java`

Командалық тексеру:

```powershell
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
.\gradlew.bat test
```

Егер Windows кирилл жолына байланысты unit test classpath қатесі шықса, осы файлды іске қосыңыз:

```bat
RunUnitTestsAsciiPath.bat
```
