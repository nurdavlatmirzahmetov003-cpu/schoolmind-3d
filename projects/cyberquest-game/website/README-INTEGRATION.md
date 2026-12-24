# CyberQuest website + «3D ойын» (integration notes)

Base site: `CyberQuest-v51/` (friend's build, unpacked from `CyberQuest-v51.zip`; original files backed up in `backup-v51/`).

## What was added
- **New top-level section «3D ойын»** in the site's main navigation, next to Басты · Оқу · Миссиялар · Астрапорт ·
  Жетістіктер (desktop header and the mobile bottom bar): `dist/client/shell/navigation.js` (`PRIMARY_NAV`).
- The section page: `dist/client/shell/game3d.js` + `game3d.css` — title «Кибер Квест: Алматы 2040», features, controls,
  a poster and the game in an iframe that only loads on «Ойынды бастау» (plus full screen / new tab).
  Route: `/play.html?screen=game3d`. Hooked into `dist/client/shell/app.js` (`render()`), CSS linked in `play.html`.
- The game build lives in `dist/client/game3d/` (≈135 MB: build + optimized models, audio, skies, icons, data, photos).
  Rebuild and repack with `node tools/pipeline/pack-site.mjs` from `D:\CyberQuest-Game`.
- `source/public` is assembled from `dist/client` by the site's `prepare-public.mjs`, so the changes flow into the source build.

## Local preview
`node website/dev-server.mjs 5200` → http://localhost:5200/play.html?screen=home (static files + a stub account API that
answers like a site without a database, so the site's demo mode works). On the real hosting (Cloudflare + D1) the
site's own API is used. The game's own accounts (its Fastify server) are not deployed yet: inside the site the game runs
in Guest / Demo mode.

## The engine
The 3D game is a web game (Babylon.js 9 + Havok, TypeScript/React), not Unity — it runs directly in the browser and is
embedded as a page of the site.
