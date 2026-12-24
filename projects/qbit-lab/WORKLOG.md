# Continuation checkpoint — 2026-10-03

Implemented new Studio main page with catalog, budget assistant, compatibility, colour/RGB, 16-second assembly, 360 orbit and zoom. Previous educational lab retained. Most recent user requested finishing animation checks and final site. Fixed hash routing so internal lab anchors do not exit the lab.

Current status: production build passed; 10 tests passed. Browser checked budget proposal, application, animation beginning/middle/final, colours, exploded PC, undersized PSU blocked, mobile, lab navigation and algorithm scoring. Last polish includes PBR oak+HDR, correct mouse normals, smooth explosion and glass movement, reduced motion handling, mobile framing. See README and ASSETS for limitations and sources.

Services: production 127.0.0.1:4173 via hidden node serve.cjs; dev 5173 via hidden Vite. If stopped, double-click Start-QbitLab.cmd. Never claim published internet deployment. Code and built dist are on disk. Do not delete user localStorage scores.

Resume by reading this file, README.md, src/Studio.jsx, src/catalog.js, src/Scene.jsx. npm test; npm run build after changes. No API credentials. Budget helper is deterministic catalog-based, not LLM. Prices are estimates; all exact-brand CAD assets remain a future improvement, not delivered.
