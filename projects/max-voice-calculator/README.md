# MAX Voice Calculator (MAX Дауыстық Калькулятор)

Multilingual voice-first calculator for Android — Kotlin + Jetpack Compose
(Material 3), minSdk 24.

Version 1.1 includes offline spoken calculator answers in all three languages.
No TTS language pack is required. See [VOICE_RELEASE.md](VOICE_RELEASE.md) for
Kazakh usage instructions, build commands and the speech recognition limitations.

## Features

- **Voice calculation in Kazakh, Russian, English** ("жиырма беске он үшті қос",
  "пятнадцать процентов от двухсот восьмидесяти", "two to the power of eight"),
  AUTO language hints on supported Android 14+ recognizers, partial results,
  waveform, editable input, and bundled offline spoken equations and answers.
- **Standard + Scientific calculator** — deterministic engine: BigInteger/BigDecimal,
  operator precedence, parentheses, percent (15%×280 = 42; 200+10% = 220),
  powers, exact integer roots, factorial, modulo, trig/ln/log, DEG/RAD,
  configurable precision, clean output (never "5.0").
- **Number systems** — BIN/OCT/DEC/HEX conversion with step-by-step expansion,
  base arithmetic, bitwise AND/OR/XOR/NOT/shifts with 8/16/32/64-bit widths.
  Also driven by voice: "екілік 1010 мен 1101 санын қос", "переведи 255 из
  десятичной в шестнадцатеричную", "convert binary 101101 to decimal".
- **Solve** — linear & quadratic equations (with discriminant steps),
  proportions, percent problems, statistics (mean/median/min/max/σ).
- **History** — Room database, search, filter, favorites, reuse, clear.
- **AI Math Tutor** — local deterministic tutor with a knowledge base in three
  languages; a separately documented Firebase integration path (see AI_TUTOR_SETUP.md).
- **Settings** — app language (KK/RU/EN/system), voice language (AUTO/KK/RU/EN),
  theme, voice answers, haptics, angle mode, precision, default mode,
  on-device recognition preference. DataStore-persisted.

## Build

Open the project in Android Studio (Hedgehog or newer, AGP 9.x compatible),
or from the command line:

```
gradlew.bat assembleDebug
gradlew.bat testDebugUnitTest
```

The APK is produced at `app/build/outputs/apk/debug/app-debug.apk`.

## Project layout

```
app/src/main/java/com/example/voicecalculator/
  math/        tokenizer, parser, evaluator, formatter (pure Kotlin)
  voice/       spoken numbers, voice parser (pure Kotlin), speech + TTS
  numbersystem/ base conversion + bitwise
  solve/       equation/stat solvers
  chat/        local AI tutor
  data/        Room (history + chat) and DataStore settings
  ui/          Compose screens (calculator, voice, systems, solve,
               history, chat, settings), theme, common components
app/src/test/  unit tests: math engine, voice parser (KK/RU/EN),
               number systems, solvers
```


## Why this project exists

Students who switch between Kazakh, Russian, and English need calculator input
and spoken results that fit their language. MAX combines deterministic
arithmetic, number-system exercises, and local spoken answers in one Android app.

## Architecture

Compose screens call Kotlin calculation, number-system, solver, voice-parser,
and speech-planning components. Room persists local history and DataStore
persists settings. Android speech recognition supplies recognized input;
pre-generated audio assets supply spoken calculator answers.

## Validation and releases

Run `./gradlew testDebugUnitTest assembleDebug`. The first public preparation
passed 71 unit tests with 0 failures/errors. Details are in
[docs/VALIDATION.md](docs/VALIDATION.md).

Download the Android preview APK from [GitHub Releases](https://github.com/nurdavlatmirzahmetov003-cpu/schoolmind-3d/releases/tag/max-v1.1.0-preview).
The APK requires Android 7.0 or later. Review Android's installation prompt
before installing a downloaded preview build.

## Roadmap

- Add more language regression cases based on reproducible user reports.
- Improve accessibility and expand device coverage.
- Evaluate the optional cloud tutor separately from the deterministic local tutor.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md),
and [SECURITY.md](SECURITY.md).

## Maintainer and license

Maintained by [nurdavlatmirzahmetov003-cpu](https://github.com/nurdavlatmirzahmetov003-cpu).
Project-authored code is available under the [MIT license](LICENSE).
[Third-party notices](THIRD_PARTY_NOTICES.md) cover bundled upstream materials.
