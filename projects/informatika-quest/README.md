<!-- release-readme -->
<div align="center">

# Informatika Quest

**An informatics learning platform for the web and Android, with 3D games**

Информатика пәніне арналған оқу платформасы

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square) ![React](https://img.shields.io/badge/React-61DAFB?style=flat-square) ![Capacitor](https://img.shields.io/badge/Capacitor-4B5563?style=flat-square) ![Unity](https://img.shields.io/badge/Unity-4B5563?style=flat-square) [![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

</div>

<p align="center">
  <img src="public/media/unity-arena.png" alt="Informatika Quest screenshot 1" width="390">
  <img src="public/media/unity-islands.png" alt="Informatika Quest screenshot 2" width="390">
</p>

## Features

- Student planner, study studio and achievement map
- Teacher panel: attendance by QR code, timetable, homework, grades and CSV reports
- Local student accounts with QR sign-in
- Android app built with Capacitor
- Source code of the Unity mini-games

## Getting started

```bash
git clone https://github.com/nurdavlatmirzahmetov003-cpu/informatika-quest.git
cd informatika-quest
```

Requires Node.js 20+ and [pnpm](https://pnpm.io) 10.

```bash
pnpm install
pnpm run dev
```

Production build: `pnpm run build`.

Android: `pnpm run android:sync`, then `pnpm run android:open`.

## Tests

The production web build succeeds and five of the six test files pass. `unity.test.mjs` fails because it needs the compiled Unity build, which is not part of this repository. The Android app was not rebuilt for this release.

## Good to know

This repository contains source code only. The `Car` and `Artillery` models were left out because their licence does not allow redistribution, and large voice models and compiled Unity builds are also not included. Games and speech that need them will not work until you add your own files. The ten sample students are fictional.

## More documentation

Detailed notes in Kazakh: [README.kk.md](README.kk.md). They were written during development and may mention files that are not part of this release.

## Contributing

Bug reports and pull requests are welcome. Please open an issue first for larger changes.

## License

The source code is released under the [MIT License](LICENSE).

**Third-party materials:** Photos are from Pexels (`ASSETS.md`). Unity models are credited in `unity/MODEL-CREDITS.json`; some are CC BY 4.0 and CC BY-SA 4.0. Bundled speech and OCR components (Piper/eSpeak NG, ONNX Runtime, Tesseract) keep their own licences; eSpeak NG is GPL-3.0. These materials keep their own licences.


## Public classroom fixtures

This collection edition uses ten synthetic `Demo Student` identities and newly generated demonstration credentials. Passwords follow `DemoStudent01!` through `DemoStudent10!`; these are deliberately public examples, not private service credentials. Create your own teacher/student accounts for real use. Original classroom identifiers and enrollment credentials are retained only in the owner's private backups.


## Collection validation limits

The collection source includes the original TypeScript curriculum data. Planner, focus, quest and Unity message-protocol assertions ran successfully. The full `npm test` command currently stops at the absent `public/unity/build/manifest.json`; this generated Unity WebGL export is also absent from the provided original project folder. The source edition does not claim a complete verified Unity runtime. Classroom integration is validated separately; see the collection validation record.
