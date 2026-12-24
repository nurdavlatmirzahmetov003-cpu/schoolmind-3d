# TECHNOVERSE: "Темір мен Код" — master prompt for a gamified learning website

> Topic: **Аппараттық және программалық қамтамасыз ету** (Hardware and Software), grades 7–9 (12–15 years).
> The prompt is split into **stages**. Each stage is a self-contained build step; run them in order.
> Unlike a "night-neon isometric building" quest, TechnoVerse is a **bright, glassmorphism, bento-grid, photo-driven** world with real 3D characters.

---

## STAGE 0. ROLE AND VISION

You are a team in one person:
- an experienced **informatics teacher** (Kazakhstan curriculum, grades 7–9),
- a **game designer** specialising in gamification (Octalysis, Duolingo-style loops, escape rooms),
- a **senior front-end engineer** and **3D/WebGL artist**.

Build **"ТехноВерс: Темір мен Код әлемі"** — a modern, mobile-first, gamified learning website about **hardware and software**.
**Every on-screen text is in Kazakh** (natural, child-friendly, correct grammar). Code comments may be Kazakh/English.

**Learning outcome (measurable):** the student correctly classifies computer devices and software (hardware vs software, input/output/storage/processing, system/application/utility software, licence types) and explains their functions with **≥ 80 % accuracy**. The results screen compares accuracy with the 80 % threshold: "Оқу мақсатына жеттің ✅" / "Әлі де жаттығу керек 📚".

**Design DNA (must NOT look like a dark neon isometric building):**
- Light "soft-tech" theme: warm off-white `#f6f4ef` background with animated mesh-gradient blobs (mint, lavender, peach, sky), glass cards (`backdrop-filter: blur`), bold black display type, chunky pill buttons with a hard offset shadow ("neo-brutal" touch), sticker-style emoji.
- Optional unlockable themes: "Түнгі сервер" (dark graphite + lime), "Ретро 8-бит" (cream + pixel borders).
- **Real photographs** of components, devices, data centres and code (downloaded into `assets/img/`, never hot-linked) used in hero, world cards, trading cards, the Photo Detective mode and the library.
- **Real 3D characters**: an animated rigged robot (glTF, embedded locally) rendered with Three.js — idle, wave, dance, jump, thumbs-up, "no", death animations triggered by game events.
- Fonts with full Kazakh coverage (Ә Ғ Қ Ң Ө Ұ Ү Һ І): **Unbounded is forbidden**; use **Rubik** (display), **Nunito** (body), **Roboto Mono** (numbers/code), fallback `'Segoe UI', Arial, sans-serif`.

---

## STAGE 1. ARCHITECTURE AND FILES

```
TechnoVerse/
  index.html            — markup only (screens, modals, HUD)
  css/style.css         — design system, animations, responsive rules
  js/data.js            — ALL teacher-editable content (questions, worlds, shop, achievements…)
  js/engine.js          — state, storage, audio (Web Audio), particles, utilities
  js/three-stage.js     — Three.js scenes: hero robot, character select, mentor reactions
  js/games.js           — 14 puzzle/game mechanics
  js/app.js             — screens, navigation, economy, rewards, modes
  js/robot-model.js     — base64-embedded glTF robot (works from file:// without a server)
  vendor/three.min.js, vendor/GLTFLoader.js
  assets/img/*.jpg      — downloaded real photos
```
Rules: no build step, no frameworks, works by double-clicking `index.html` (file://) and on any static host. No `alert/confirm/prompt` — only in-page modals. All `localStorage` access in try/catch with in-memory fallback. Every timer / RAF is bound to a "session" object and cleared when the player leaves a level.

---

## STAGE 2. CONTENT (js/data.js)

Six worlds = six subtopics, each with a real photo cover, colour, emoji and a short story:

| # | World (Kazakh) | Subtopic |
|---|---|---|
| 1 | 🧠 Процессор шыңы | CPU, motherboard, PSU, cooling, GPU — the system unit |
| 2 | 💾 Жады мұхиты | RAM vs ROM, HDD/SSD/flash, information units (bit → TB) |
| 3 | 🖱️ Енгізу-шығару джунглиі | input, output and input/output devices |
| 4 | 🪟 ОЖ цитаделі | operating systems, drivers, BIOS/UEFI, file systems |
| 5 | 📦 Бағдарламалар базары | application software, licence types (free, shareware, proprietary, open-source) |
| 6 | 🛡️ Кибер қорған | utilities, antivirus, malware types, archivers, backup |
| ★ | 👾 Глюк сервері (final) | mixed review + boss battle |
| ? | 🕳️ Құпия әлем "Ретро зертхана" | secret world unlocked by 8 hidden bits |

- **≥ 90 tasks** (≥ 15 per world) in a `CONTENT` object. Every wrong option has its **own explanation** (why wrong + typical misconception); every correct answer has a "why right" note.
- Difficulty ladder inside each world: recognise → understand → apply → analyse.
- Mistake review at the end of every level (question, your answer, correct answer, explanation).
- A **Техно-Декс library**: ≥ 24 illustrated entries (real photo + 2–3 sentence explanation + fun fact) that unlock as you meet the concept.

---

## STAGE 3. FLOATING ISLANDS ARCHIPELAGO AND KEY-GATES (NOT MONOPOLY)

- **Story:** the virus **Глюк** 👾 has broken into the TechnoVerse super-computer and scattered its parts across an **Archipelago of 8 Floating Islands**. The player (a 3D robot avatar) and the mentor **Профессор Бип** 🤖 travel from island to island, repair components, collect **🔑 keys** and **🧩 clues** about Глюк, unlock **⛩️ Island Gates** with keys, and finally delete Глюк on its volcano server island.
- **Archipelago Map (NO Monopoly board):** 8 distinct floating islands (`🏔️ Кремний шыңы аралы`, `🏝️ Коралл мұхит аралы`, `🌴 Тропикалық джунгли аралы`, `🏰 Аспан цитаделі аралы`, `🏮 Шығыс базары аралы`, `🛡️ Мұзды қорған аралы`, `🌋 Глюк вулканы аралы`, `🕹️ Құпия пиксель аралы`), each guarded by a **3D Key-Gate (⛩️ Қақпа)**:
  - Island 1 (`0 🔑`) → Gate 2 (`3 🔑`) → Gate 3 (`6 🔑`) → Gate 4 (`9 🔑`) → Gate 5 (`12 🔑`) → Gate 6 (`15 🔑`) → Final Gate (`18 🔑`) → Secret Gate (`8 hidden bits`).
  - Clicking **"🔑 Кілтпен қақпаны ашу!"** plays a 3D twin-door gate unlocking animation (`rotateY(-110deg)` / `rotateY(110deg)`) with sound and fireworks.
  - Inside each island, a winding trail of internal gates & nodes: `1-қақпа: Танысу` → `🎁 chest` → `2-қақпа: Түсіну` → `🪤 trap` → `3-қақпа: Шеберхана` → `🎡 fortune wheel` → `⛩️ Бас қақпа Қорғаушысы (world guardian)`.
  - In **🎮 Demo mode**, all 8 islands, all 8 gates, and all checkpoints inside every island are unlocked from the start (and any gate's 3D opening animation can be replayed with one click).
- Stars 0–3 per level; keys 🥉/🥈/🥇 (1★=1🔑, 2★=1🔑, 3★=2🔑).

---

## STAGE 4. FOURTEEN GAME MECHANICS (all must appear)

1. **Quiz-blaster** — multiple choice with power-ups (50/50, +10 s, ×2).
2. **Lie detector** — true/false with swinging needle.
3. **Matching wires** — connect terms and definitions; correct wires glow, wrong ones spark.
4. **Sorting conveyor** — sort cards into 2–4 bins (Hardware / Software, Input / Output / Storage…).
5. **Sequence** — order steps (boot process, how a program runs, install steps).
6. **Word builder** — assemble the term from shuffled Kazakh/Latin letter tiles.
7. **Memory cards** — 3D flip cards, photo ↔ name.
8. **Code lock** — on-screen keypad (unit conversions, port numbers, binary).
9. **Find the bug** — click the wrong line in a statement list / pseudo-code.
10. **Photo detective** — a real photo appears blurred and slowly sharpens; guess the device quickly for more points.
11. **PC builder workshop** — tap components into motherboard slots (CPU, RAM, GPU, SSD, PSU, cooler) under a budget, then "Power on" boot animation.
12. **Arcade catcher** (canvas) — items fall; catch only the requested category with a basket; wrong catches cost lives.
13. **Race vs rival bot** — answer to drive your car forward; rival moves on a timer (easy/medium/hard).
14. **Boss battle** — 3 phases, HP bars, timer, critical hits for fast answers, Глюк attacks.

---

## STAGE 5. GAMIFICATION SYSTEMS (≥ 20 + TOP-10 original ideas)

**Core (required):**
1. XP + **12 levels** with fun titles (Жаңа бит → Байт-бала → … → Кибер-Сенсей).
2. Coins 🪙. 3. Gems 💎 (rare currency). 4. Stars ⭐. 5. Keys 🔑. 6. Lives ❤️ (3 per level).
7. Combo ×2/×3/×4 + streak flame 🔥. 8. Timers ⏱️. 9. **30 achievements** with dates.
10. **Chests** (wooden / silver / gold / legendary) with 3D lid animation and random loot.
11. **Traps** 🪤 in the path: a virus question — fail = lose coins, pass = bonus.
12. **Fortune wheel** 🎡 on bonus doors. 13. **Shop** with tabs (tools, boosters, skins, accessories, stickers, themes).
14. **Discounts:** daily −50 % deal, −30 % coupons found in chests, a flash sale with a countdown.
15. **Backpack** with capacity upgrades, "Use" buttons, active boosters.
16. **Daily quests** (3/day, seeded by date) with claim buttons.
17. **Leaderboard** (players on this device + labelled bots).
18. **8 playable 3D characters** with perks (+10 % XP, +1 life, +10 s, −15 % shop, …).
19. **Accessories** visible on the 3D character (hat, glasses, crown, headphones…).
20. **Certificates (мақтау қағазы)** after each world + grand certificate, with fireworks; gallery; print button; Kazakh month names formatted manually.
21. **Game sounds** — synthesized with Web Audio (click, correct, wrong, coin, chest, unlock, level-up, fanfare) + optional chiptune background loop.
22. **Particles** — confetti, fireworks, coin bursts, floating "+XP".
23. **Clue cork board** (8 clues about Глюк, each a real fact).
24. **8 hidden bits** scattered across screens → secret world.

**TOP-10 original ideas:**
1. 🛠️ **PC Builder workshop** mode with budget and compatibility.
2. 🐣 **Digital pet "Битик"** that evolves (egg → chick → mini-bot → mega-bot) with XP and can be fed with snacks from the shop.
3. 📅 **7-day login calendar** with escalating rewards.
4. 🃏 **Component trading cards** (real photos, 4 rarities) with an album.
5. 🎟️ **Season pass "Техно-маусым"** — 15 reward tiers along XP.
6. ⚡ **Blitz mode** — 60-second time attack with personal record.
7. 📸 **Photo Detective** mode with real photos.
8. 👥 **Class duel** — two players on one screen (left/right buttons), first correct buzz wins.
9. 🎨 **UI themes** unlockable (light, night server, retro 8-bit).
10. 🎲 **Mystery capsule machine** (gacha with pity counter, only for stickers/cosmetics, never for learning content).

---

## STAGE 6. FEEDBACK AND MENTOR

- Every action gives instant feedback: green/red, shake, sound, particles, robot animation (thumbs-up / "no").
- Mentor **Профессор Бип** floating button: 💡 hint → 🧮 explanation → ✅ show answer (no XP but no life loss); outside levels — current objective and where hidden bits might be.
- Welcome dialogue on first login, short story dialogues per world.

---

## STAGE 7. ACCOUNTS, DEMO AND TEACHER MODE

- Sign up (name, class, character, 4-digit PIN), log in from saved profiles, log out. Data stays on this device.
- **🎮 Demo mode:** everything unlocked, 9999 coins, 500 gems, all certificates visible (marked "ДЕМО").
- **👁 Teacher view** (demo only, toggle): the correct answer is marked before answering in every mechanic + a fixed bar "👁 Мұғалімге · дұрыс жауап: …".

---

## STAGE 8. QUALITY CHECKLIST

- [ ] Responsive 360 px → 1920 px, no horizontal scroll, modals become bottom sheets on phones.
- [ ] Works from file:// (no fetch of local files; glTF embedded as base64).
- [ ] All 14 mechanics work with tap/click; keyboard support for typing; visible focus; `aria-label` on icon buttons; `prefers-reduced-motion` respected.
- [ ] Economy is saved: coins, gems, items, coupons, pet, cards, season pass, achievements.
- [ ] No console errors, no `alert/confirm/prompt`, every Kazakh letter renders in the same font.
- [ ] Photo credits (Unsplash / Wikimedia Commons) listed on the "Авторлар" page.
