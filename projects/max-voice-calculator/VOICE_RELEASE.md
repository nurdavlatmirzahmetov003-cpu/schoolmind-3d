# MAX Voice Calculator 1.1

## Қазақша

Бұл нұсқада есеп пен жауаптың қазақша, орысша және ағылшынша аудиосы APK-ның
ішіне енгізілген. Жауапты дыбыстауға интернет, API кілті, жүйелік TTS қозғалтқышы
немесе бөлек тіл пакеті қажет емес. Сандар, теріс сандар, бөлшектер, ғылыми
жазылым және негізгі математикалық қателер дауысталады. Қосу, азайту, көбейту,
бөлу, түбір сияқты амалдарда есептің өзі мен нәтижесі бірге айтылады.
Басқа күрделі функцияларда сандық нәтиже айтылады.

«Дауыс» экранындағы ҚАЗ / РУС / ENG тану тілін таңдайды. АВТО режимінде
сөйлем сөздері және Android хабарлаған тіл ескеріледі. Егер танылған мәтін
тек «8 + 10» сияқты символдардан тұрса, тану сеансының тілі, ол болмаса
қолданба/құрылғы тілі алынады. Символдардан адамның қай тілде сөйлегенін
өздігінен анықтау мүмкін емес. Android-тің автоматты тіл анықтауы барлық
сөйлеу қызметінде қолжетімді емес; мұндай құрылғыда тіл батырмасын таңдаңыз.

Қолданба ішінде дауыстау офлайн жұмыс істейді. Микрофоннан сөйлеуді тану
әлі де Android сөйлеу қызметімен орындалады; оған интернет немесе оның
сөйлеу үлгілері қажет болуы мүмкін. Бұл екі бөлек мүмкіндік.

Орнату: MAXVoiceCalculator.apk. Алдыңғы нұсқаның үстінен жаңартуға болады
(бірдей debug қолтаңбасымен жасалған). Медиа дыбысын көтеріңіз. «Дауыстау»
түймесі жауапты қайта айтады, «Тоқтату» тоқтатады. Микрофон басталғанда
бұрынғы жауаптың дыбысы бірден тоқтайды. Дыбысты автоматты айту өшірілсе де,
«Дауыстау» түймесін қолмен басуға болады.

## Android Studio / build

Open this project root in Android Studio and use the project's Gradle wrapper.
The 415 speech clips in app/src/main/assets/speech are already generated.
Normal Android builds do not need Python, Piper, or downloaded ONNX models.

    gradlew.bat testDebugUnitTest assembleDebug

Instrumentation test (Android device or emulator required):

    gradlew.bat connectedDebugAndroidTest

Audio integrity verification:

    python tools/verify_voice_assets.py

Verified for this release: 71 JVM unit tests passed; 415 audio clips passed
PCM length, amplitude and SHA-256 validation; 2 Android instrumentation tests
passed on the API 36.1 emulator. Android tests exercise all three languages,
actual AudioTrack playback, repeat/cancel/replace, muted-media feedback and
the real voice-screen Calculate → result → playback flow.

When Gradle's Unified Test Platform component is not cached, the same Android
tests can be run using the Android SDK adb after assembling the test APK:

    gradlew.bat assembleDebug assembleDebugAndroidTest
    adb install -r app/build/outputs/apk/debug/app-debug.apk
    adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
    adb shell am instrument -w -r -e class com.example.voicecalculator.OfflineSpeechTest com.example.voicecalculator.test/androidx.test.runner.AndroidJUnitRunner

The optional tools/build_voice_assets.py script recreates the clips using
Piper 1.3.0. It downloads public models into .voice-build/models, outside the
Android assets. See the speech NOTICE.txt for attribution and model sources.

## Changes

- Removed the TTS-language-pack gate from calculator answers.
- Added bundled PCM playback, audio focus, visible playback/mute errors, and cancellation.
- Added spoken equations for common operators and roots, with full displayed decimal precision.
- Fixed numeric-only transcripts incorrectly selecting Kazakh in AUTO mode.
- Corrected Android language detection extras and recognition language error codes.
- Manual Speak works independently of the automatic-speech preference.
- Added number/audio coverage tests and real Android audio playback regression tests.

Speech recognition accuracy still depends on microphone input and Android's
recognition service. Software tests cannot guarantee perfect recognition of
every accent, recording environment or device.
