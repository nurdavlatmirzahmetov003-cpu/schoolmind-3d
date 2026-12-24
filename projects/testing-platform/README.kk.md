# Stage3TestingPlatform

Бұл Android Studio жобасы кестедегі 3-ші этапқа арналған: **сол проектті тестілеу**.
Қосымша ішінде 16, 17 және 20 сұрақтарға жауап карточка түрінде көрсетіледі.

## Қай сұраққа қай код тиесілі

- **16-сұрақ:** `LessonRepository.java`, `LessonRepositoryTest.java`, `Stage3InstrumentationTest.java`, `Stage3UiTest.java`
- **17-сұрақ:** `MainActivity.java`, `DebugGuide.java`, `DebugGuideTest.java`
- **20-сұрақ:** `MockLessonServer.java`, `ApiResponseValidator.java`, `ApiResponseValidatorTest.java`

## Android Studio-да ашу

1. Android Studio ашыңыз.
2. **Open** басып, осы папканы таңдаңыз: `Stage3TestingPlatform`.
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

Ол `Stage3TestingPlatform` ASCII жолын жасап, тесттерді сол жерден жүргізеді.
