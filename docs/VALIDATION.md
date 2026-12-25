# Verified publication checks

- MAX Voice Calculator: local Gradle `testDebugUnitTest assembleDebug` passed; 71 tests, zero failures/errors. Debug APK generated. Device microphone and physical-device accessibility are not newly verified.
- Digital Expo: 5 existing database/form tests passed in an isolated PySide6 environment.
- CyberQuest Game source: 10 existing Node unit tests passed. Asset-dependent gameplay/build is not certified; restricted assets are absent.
- Portfolio: 8 HTTP integration tests passed, including authentication, missing/private paths, previews and HEAD responses.
- Secret scan of public source: two manually reviewed false positives: upstream Three.js Chevrotain (`ae.MismatchedTokenException`, line 84) and a SEZIM session/localStorage return-context key (classSession.js line 5). Neither is an authentication credential. No confirmed exposed secret in this collection. Pattern scanners do not prove absence of all sensitive data.
- AYU Guide: the public vector-artwork edition successfully built with Gradle `assembleDebug`; a debug preview APK was produced. No device UI validation is claimed.
- Other imported projects are source snapshots with individual limitations; no unsupported production-readiness or usage claims are made.

- The synthetic Informatika Quest classroom fixtures passed the existing classroom integration suite: QR decoding, password and QR login, role checks, encrypted enrollment, update round-trip and tamper rejection. No cryptographic attack or hardness assessment was performed.
- Live Render preview: eight HTTP checks passed; campus and SchoolMind rendered canvases with zero browser page errors.

- Restored 14 Kotlin/TypeScript source files from data-layer packages that a broad runtime-data filter had wrongly omitted; each copy matched its source bytes.
- Informatika Quest full npm test run: planner/focus/quest/protocol assertions passed, then stopped because the provided source snapshot lacks the generated Unity WebGL build manifest. Full Unity runtime validation is not claimed.
- MAX public Git history scan: zero findings. Collection history scan: 27 reviewed fixture/storage/upstream findings at eight known paths; no confirmed live API secret.

- Informatika Quest independent auth, classroom and Study Studio suites passed; Study Studio reported 13 checks including real DOCX/PDF/PPTX round-trips and Kazakh text preservation. Generated QA exports are ignored.
- The recovered Grade 7 Worker bundle built locally; its build is included in portfolio CI.
