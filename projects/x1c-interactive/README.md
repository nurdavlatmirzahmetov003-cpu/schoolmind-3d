<!-- release-readme -->
<div align="center">

# X1C / Inside the Print

**An interactive 3D lesson about how a 3D printer works**

3D принтердің жұмысын түсіндіретін интерактивті сабақ

![React](https://img.shields.io/badge/React-61DAFB?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square) ![Three.js](https://img.shields.io/badge/Three.js-111111?style=flat-square) [![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

</div>

<p align="center">
  <img src="docs/screenshots/preview.png" alt="X1C / Inside the Print screenshot 1" width="760">
</p>

## Features

- An explorable model of an enclosed CoreXY printer
- Simulated print process, temperatures and chamber camera
- Works offline after it is built
- A photo fallback when WebGL is not available

## Getting started

```bash
git clone https://github.com/nurdavlatmirzahmetov003-cpu/x1c-interactive.git
cd x1c-interactive
```

Requires Node.js 18+.

```bash
npm install
npm run dev
```

Production build: `npm run build`. Type check: `npm run typecheck`.

## Tests

The production build succeeds.

## Good to know

Independent educational project. It is not affiliated with or endorsed by Bambu Lab, and the model is not official CAD.

## More documentation

Detailed notes: [DETAILS.md](DETAILS.md). They were written during development and may mention files that are not part of this release.

## Contributing

Bug reports and pull requests are welcome. Please open an issue first for larger changes.

## License

The source code is released under the [MIT License](LICENSE).
