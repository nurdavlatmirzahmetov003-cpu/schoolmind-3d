# QUEST ACADEMY: a universal prompt for a gamified quest game on any topic

> **Қалай қолдану керек (досыңызға):**
> 1. Төмендегі «0. ТОЛТЫРАТЫН ЖЕРЛЕР» бөлімінде `{{...}}` деген жерлерді өз тақырыбыңызға ауыстырыңыз (пән, сынып, тақырып, 6 бөлім, оқу нәтижесі).
> 2. Бүкіл мәтінді көшіріп, Claude-қа (немесе басқа AI-ға) жіберіңіз.
> 3. Код бір хабарламаға сыймаса, «жалғастыр» деп жазыңыз. AI бөліктерді нөмірлеп береді, оларды ретімен бір `index.html` файлына қосасыз.
> 4. Дайын файлды Google Sites-қа «Кірістіру → Ендіру → Ендіру коды» арқылы қосасыз.

---

## 0. PLACEHOLDERS (fill these in before sending)

| Placeholder | Meaning | Example |
|---|---|---|
| `{{SUBJECT}}` | School subject | Биология |
| `{{GRADE}}` | Grade and age | 8-сынып (13–14 жас) |
| `{{TOPIC}}` | Main topic | Жасуша құрылысы |
| `{{SUBTOPIC_1}}` … `{{SUBTOPIC_6}}` | 6 subtopics, one per floor wing | Жасуша қабығы; Ядро; Митохондрия; Хлоропласт; Өсімдік пен жануар жасушасы; Жасушаның бөлінуі |
| `{{OUTCOME}}` | One measurable learning outcome | Оқушы жасуша органоидтарын және олардың қызметін кемінде 80% дұрыс анықтайды |
| `{{VILLAIN}}` | Story antagonist | Хаос-вирус |
| `{{HERO_WORLD}}` | Setting of the quest | Ғылым академиясының құпия ғимараты |

---

## 1. ROLE
You are an experienced {{SUBJECT}} teacher, a professional game designer specialising in gamification and escape-room design, and a senior front-end developer.
Build a **complete single-file web quest game** called **"{{TOPIC}}: Құпия академия"** (you may invent a better Kazakh title) for {{GRADE}} students.
**All on-screen text must be in Kazakh**, with correct grammar and natural phrasing for children.

## 2. LEARNING DESIGN
- **Measurable learning outcome:** {{OUTCOME}}.
- Every room tracks accuracy. The results screen compares it with the **80% threshold** and shows "Оқу мақсатына жеттің ✅" or "Әлі жетпеді 📚".
- Content covers {{SUBTOPIC_1}}, {{SUBTOPIC_2}}, {{SUBTOPIC_3}}, {{SUBTOPIC_4}}, {{SUBTOPIC_5}} and {{SUBTOPIC_6}}.
- Difficulty grows: floor 1 = recognise and remember, floor 2 = understand and compare, floor 3 = apply and analyse, final floor = mixed review.
- **Content bank:** write at least **60 questions/tasks** (10 per subtopic) in a clearly separated, teacher-editable `CONTENT` object at the top of the script. Where the topic allows, also add procedural generators so tasks never repeat exactly.
- **Every wrong option must have its own specific explanation:** why it is wrong, what the typical misconception is, and the correct way of thinking. Correct answers also get a short "why it is right" text.
- Every room ends with a **mistake review** (question, the student's answer, the correct answer, the explanation).

## 3. STORY AND WORLD STRUCTURE (quest of rooms)
- **Story:** {{VILLAIN}} has locked every room of {{HERO_WORLD}} and scrambled the knowledge inside. The player chooses a character and must pass room after room, collect **keys**, open **new floors**, gather **clues** about the villain and finally defeat it in the **final room**.
- **Building map:** a 3D isometric cross-section of a building (pure CSS 3D, rotatable by mouse or finger drag):
  - **Floor 1 (Basement): 4 rooms.** Open from the start.
  - **Floor 2: 4 rooms.** Unlocks with 5 keys.
  - **Floor 3: 4 rooms.** Unlocks with 10 keys.
  - **Roof / Final hall: boss room.** Unlocks with 15 keys and all 8 clues *or* 18 keys.
  - **2 secret rooms**, opened by hidden collectibles (see §8).
- **Rooms:**
  - Each room is a 3D box with its own colour, icon and name connected to its subtopic.
  - Locked rooms show a padlock and the requirement. Completed rooms show 0–3 stars.
  - The player's character walks or hops along corridors between rooms with animation.
  - Doors open with a 3D rotate animation and a sound.
- **Keys:** finishing a room gives 1 key (🥉 bronze for 1★, 🥈 silver for 2★, 🥇 gold for 3★). Gold keys count double.
- **Room loop:** enter the room → short story line from the helper → 3–6 puzzles inside the room → exit door opens → reward screen → back to the map.

## 4. TWELVE PUZZLE MECHANICS (each room uses 1–3 of them; all 12 must appear in the game)
Adapt every mechanic to {{TOPIC}}:
1. **Code lock:** type the answer on a custom on-screen keypad (digits/letters) to open a lock with a dial animation.
2. **Matching wires:** connect terms to definitions by tapping pairs. Correct links light up and a wrong link sparks.
3. **Sorting machine:** sort 6–8 cards into 2–4 labelled bins.
4. **Sequence / timeline:** put steps or events in the correct order by tapping (drag is optional; tapping must work on phones).
5. **Lie detector:** true/false statements with a swinging needle animation.
6. **Find the error:** click the wrong part of a text, diagram or SVG scheme.
7. **Word builder:** assemble the key term from shuffled letter tiles (including Kazakh letters).
8. **Memory cards:** 3D flip cards; pairs are a term and its meaning, or an image and its name.
9. **Hidden-object room:** an SVG room scene; click the objects related to the task and find clues hidden in drawers or behind pictures.
10. **Race against a rival character:** pick an easy/medium/hard rival; correct answers move you forward and the rival moves on a timer.
11. **Arcade catcher/shooter:** answers fall or fly. Catch or shoot only the correct ones; wrong hits cost a life.
12. **Boss battle (final room):** 3 boss phases (one per floor's subtopics), HP bar, laser attacks, critical hit for fast answers, attack timer, typed and multiple-choice answers mixed.

## 5. FEEDBACK (immediate, every action)
- Green/red highlight, shake on error, confetti/particles on success (canvas particle system), short **Web Audio API** sounds (no audio files): click, correct, wrong, unlock, coin, level-up, fanfare.
- A floating "+XP" number, a combo counter, a streak flame.
- A wrong answer shows the specific explanation immediately, plus the correct answer and a step-by-step reasoning block.

## 6. HELPER CHARACTER (available everywhere)
- A friendly mentor character (for example "Профессор Білгір") with a floating button in the corner.
- Inside a puzzle it offers three levels of help: **💡 hint → 🧮 step-by-step solution → ✅ show the answer.**
- If the answer is revealed, the task gives no XP but costs no life.
- Outside puzzles it gives story tips, the current quest objective, where hidden items may be, and links to a **"Library" theory page** with short illustrated notes for every subtopic.
- A welcome dialogue appears on the first login.

## 7. GAMIFICATION SYSTEMS (all required)
- **XP and 11 levels** with fun Kazakh titles related to {{TOPIC}}. Each level-up shows a full-screen celebration: big number, fireworks, sound, newly unlocked items.
- **Coins** earned in rooms, quests and chests; spent in the shop.
- **Stars** per room (0–3), **keys**, **lives** (3 per room), timers in timed puzzles, combo ×2/×3/×4, a correct-answer streak.
- **30 achievements** (first answer, streak ×5/×10, every floor completed, all stars, secret rooms, collector, detective, rich, fast, no-help room, and so on), each with an icon and a date.
- **8 playable characters** with different perks (+10% XP, +1 life, +10 s time, cheaper shop, faster combo, and so on). They unlock by level or with coins. One secret character is unlocked by the hidden-items quest.
- **Cosmetic accessories** (hats, glasses, capes) that are visibly drawn on the character everywhere.
- **Leaderboard** with tabs (XP, room records, race time, arcade score): local players plus clearly labelled AI bots.

## 8. QUESTS AND COLLECTIONS
- **Story quest chain:** one chapter per room with short dialogue.
- **Daily quests:** 3 per day, seeded by date (for example "Open 2 chests", "Answer 10 correctly", "Win the race"), with progress bars and a claim-reward button.
- **8 clues (айғақтар)** about {{VILLAIN}}. They are found in chests, hidden-object rooms and 3★ results. They are displayed on a **detective cork board** in the backpack, and each clue contains a real fact about {{TOPIC}}. Collecting all 8 "closes the case" for a big reward.
- **8 hidden collectibles** (glowing symbols related to the topic) scattered across different screens. Finding all 8 reveals a code word that opens a **secret room** and the secret character.
- **Chests in rooms and corridors:** a 3D chest with an opening-lid animation and random loot (coins, items, toys, clues).
- **Traps in corridors** (a question to escape) and **bonus doors** (a fortune wheel).

## 9. SHOP AND BACKPACK
- **Shop** with tabs:
  - **Useful tools:** 🔍 magnifier (removes 2 wrong options), 🔦 flashlight (highlights hidden objects), 🗝️ master key (skips one puzzle), 🛡️ shield (one mistake costs no life), ⏱️ hourglass (+15 s).
  - **Boosters:** XP ×2 or coins ×2 for the next room.
  - **Collectible toys:** 12 items of 4 rarities; 2 can be obtained only from chests.
  - **Accessories.**
  - A **daily deal at −50%** and **−30% coupons** found in the building.
- **Backpack (рюкзак):**
  - limited capacity, which can be upgraded;
  - item counts and "Use" buttons;
  - active boosters;
  - an accessory wardrobe with a character preview;
  - a toy shelf (silhouettes for missing toys);
  - the clue cork board;
  - an item flies into the backpack icon on purchase.

## 10. ACCOUNTS, DEMO AND TEACHER MODE
- **Sign up:** name, class, starting character, 4-digit PIN. **Log in:** choose a profile saved on this device and enter the PIN. **Log out.**
- Progress is saved in `localStorage` (every access wrapped in try/catch, with an in-memory fallback). The UI states that profiles are stored on this device.
- **🎮 Demo mode button:**
  - everything is unlocked: all floors, rooms, secret rooms, characters, accessories, achievements displayed as earned, and all certificates viewable;
  - starting coins 5000 and a starter backpack.
- **👁 Teacher answer view (demo mode only, on by default, toggle button):**
  - the correct answer is marked **before** answering (dashed green outline and a "✓ жауап" badge on the right option, the right object or wire);
  - a fixed bar at the bottom shows "👁 Мұғалімге · дұрыс жауап: …" for every task in every mechanic.

## 11. CERTIFICATES (мақтау қағазы)
- After every completed room: a certificate of merit with the player's name, character (with accessory), room name, stars, date (Kazakh month names, formatted manually, not via `toLocaleDateString`), a seal SVG and the mentor's signature. It is shown with **fireworks and confetti**.
- **A grand certificate** "{{TOPIC}} шебері" after the boss room.
- A **certificates gallery** with locked/unlocked thumbnails (all visible in demo mode, marked "ДЕМО").

## 12. VISUAL AND UX DESIGN
- A bright, child-friendly style: deep night-blue background with neon accents (or another bold palette that suits {{TOPIC}}), rounded cards, chunky 3D buttons, smooth animations, `prefers-reduced-motion` support.
- **Fonts must fully support Kazakh letters (Ә Ғ Қ Ң Ө Ұ Ү Һ І).**
  - Use **Exo 2** or **Rubik** for headings, **Nunito** for text and **Roboto Mono** for codes/numbers (Google Fonts), with fallbacks `'Segoe UI', Arial, sans-serif`.
  - **Do not use** Unbounded, JetBrains Mono or other fonts without Kazakh glyphs: they make letters look broken.
- **Responsive:**
  - works on phones (≈375 px), tablets and desktops;
  - no horizontal scrolling;
  - modals become bottom sheets on phones;
  - 3D scenes scale with the viewport.
- HUD: character avatar, name, level badge and XP bar, coins, keys, stars, backpack button, sound toggle, teacher toggle (demo), log-out. Tabs: Map, Shop, Backpack, Quests, Leaders, Achievements, Certificates, Characters, Library.
- Draw all graphics with inline SVG, CSS and emoji. No external images or audio files.

## 13. TECHNICAL REQUIREMENTS
- **One file `index.html`** (HTML + CSS + JavaScript inline), no frameworks and no build step. The only allowed external resource is Google Fonts.
- **Must work inside a Google Sites embed (iframe):** no `alert`/`confirm`/`prompt` (use in-page modals), no downloads, no pop-ups. Layout must work at an iframe height of about 800 px.
- Clean structure:
  - config objects at the top (`CONTENT`, `ROOMS`, `FLOORS`, `CHARACTERS`, `ITEMS`, `TOYS`, `ACCESSORIES`, `CLUES`, `ACHIEVEMENTS`, `DAILY_QUESTS`, `LEVELS`), with Kazakh comments so a teacher can edit them;
  - then utilities, audio, particles, state/storage, screens and puzzle renderers.
- Every timer, `setTimeout` and animation frame must be bound to the current room session and cleared when leaving the room (prevent stale callbacks).
- Keyboard support for typed answers, visible focus states, `aria-label`s on icon buttons.
- **Never truncate the code** with "..." or "the rest is the same". If the answer is too long, split it into numbered parts that simply concatenate into one file, and say so.

## 14. DELIVERABLES (answer structure)
1. A short description: audience, learning outcome, game loop table (Goal → Action → Feedback → Progress).
2. The building map as a text diagram: floors, rooms, mechanics per room, unlock rules, secret rooms, final room.
3. The full `index.html`.
4. A teacher table showing where each requirement (learning outcome, feedback, levels, demo/teacher mode, certificates, and so on) is implemented.
5. A 5-step guide for embedding into Google Sites.

## 15. SELF-CHECK BEFORE ANSWERING
- [ ] All 12 mechanics are used and work by tap/click on a phone.
- [ ] Every wrong option has its own explanation; every room has a mistake review.
- [ ] Keys open floors; secret rooms open by hidden collectibles; the boss room opens by the rule.
- [ ] The shop, backpack, items, boosters, toys, accessories, clues and coupons all work and are saved.
- [ ] Demo mode unlocks everything; the teacher view shows answers before answering in every mechanic.
- [ ] Certificates with fireworks; the gallery works; dates are in Kazakh.
- [ ] All Kazakh letters render in one consistent font.
- [ ] No console errors, no horizontal scroll on phones, no `alert`/`confirm`/`prompt`.
