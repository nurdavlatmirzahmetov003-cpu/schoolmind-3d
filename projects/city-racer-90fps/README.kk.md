# City Velocity 3D

Android Studio үшін жасалған native Android машиналық ойын прототипі.

## Мүмкіндіктер

- Native OpenGL ES 3D renderer, MSAA config fallback, high-precision shader және 90 FPS target.
- Лобби: START, SETTINGS, EXIT.
- Қазақша лобби және HUD: БАСТАУ, БАПТАУ, ШЫҒУ, режим, көлік және тапсырма мәтіндері.
- Үлкен 3D road grid, ғимараттар, парк, plaza, zebra crossing, street lights және циклмен жұмыс істейтін бағдаршамдар.
- Street Race, Drift Zone, Police Chase, Taxi Rush, City Mission және Free Roam режимдері.
- Cobalt/Nexia/Camry/Kia/Sport GT стиліндегі жеке силуэтті көліктер және қалада тоқтап тұрған көлікке барып отыру.
- Көлік ішінде руль HUD, AUTO D, газ, тежегіш, drift және nitro; жаяу шыққанда бұл басқарулар жасырылады.
- Көлік физикасы: traction, drag, drift grip, nitro boost, suspension bounce, brake glow, wheel spin және NPC көлік соқтығысуы.
- Бірнеше полиция экипажы, іздеу деңгейі, миссия маркерлері, жаяу NPC, жаяу кейіпкердің басы/көзі/аяқ-қолы және walk animation.
- Жаяу режимге арналған үш бейбіт ойын құралы: электро импульс, шокер және түтін гаджеті; ammo/cooldown/wanted HUD.
- Play Market бағыты: game category, fullscreen landscape, +12 аудиторияға сай зорлықсыз arcade racing.

## Ашу

Android Studio ішінде осы папканы ашыңыз:

`CityRacer90Fps`

Run батырмасын басқанда ойын landscape full-screen болып ашылады.

## Build

Debug APK:

`app\build\outputs\apk\debug\app-debug.apk`

Тексерілген командалар:

`gradlew.bat assembleDebug`

`gradlew.bat :app:lintDebug`

Эмуляторда install/launch және gameplay/walk-mode screenshots тексерілді.
