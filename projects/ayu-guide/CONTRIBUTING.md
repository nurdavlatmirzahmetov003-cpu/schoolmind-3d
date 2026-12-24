# Contributing

Open an issue describing the user problem before a large change. For a fix,
include the calculation, language, expected result, and actual result. Remove
personal history, microphone recordings, API keys, and account details from reports.

Create a branch and keep calculation behavior covered by the existing tests.
Run `./gradlew testDebugUnitTest assembleDebug` and
`python tools/verify_voice_assets.py` before proposing a change. Explain any
behavior change and attach a screenshot when changing a screen.

Contributions to project-authored code are accepted under the MIT license.
Keep third-party attributions and the bundled speech NOTICE intact.
