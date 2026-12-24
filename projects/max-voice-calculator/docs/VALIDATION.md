# Public release validation

- Windows build command: `gradlew.bat --no-daemon --max-workers=2 testDebugUnitTest assembleDebug`.
- Result: build succeeded, 71 unit tests, 0 failures/errors.
- The APK was built from the source snapshot prepared for this release.
- Gitleaks 8.30.1 directory scan before documentation changes: 0 findings.
- Bundled speech has language-specific hashes and an attribution NOTICE.
- New public Git history is checked again before publishing.

The automated unit tests cover calculation, number systems, solvers, voice
parsing, and speech planning. Device-specific microphone recognition and a new
physical-device installation were not exercised in this publication pass.
