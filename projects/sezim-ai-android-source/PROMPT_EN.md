# SEZIM AI — Master Build Prompt (English, for AI agents)

> Brand: **SEZIM AI** ("Sezim" = "feeling" in Kazakh)
> Slogan (always shown in Kazakh): **«Сезіміңді таны — әлеміңді түсін»** ("Know your feelings — understand your world")
> Product: a premium, 3D, gamified web platform plus an Android app that helps school students (and adults) recognise, understand, regulate and grow their emotional intelligence (EQ), with AI emotion detection, three safe AI assistants, a growing 3D pet, a best-friend "Together" space, EQ games and an informatics course that adapts to emotions.
> Repository folder: `D:\ЖИН ЖОБА\sezim-ai`. Legacy prototype to mine for logic: `D:\ЖИН ЖОБА\sanaly_ai (1).html` + `sanaly_ai_*.js` + `sanaly_ai_server.py` ("Саналы Ай").

---

## ★ Current status (updated 7 Nov 2026)

| Stage | Status |
|---|---|
| 1. Foundation & UI kit | ✅ Done — `#/ui-kit` (demo) |
| 2. 3D character system | ✅ Done — `#/characters` (demo) |
| 3. 3D Landing | ✅ Done — first screen for new users, `#/landing` in demo |
| 4. Onboarding | ✅ Done — 6 steps, 3D age worlds, live re-theme |
| 5. Home dashboard | ✅ Done — bento, live pet, 3D mood orbs |
| 6. Assistants + Safety | ✅ Done — 3D bots, streaming, crisis protocol, 40/40 safety tests (`npm run test:safety`) |
| 7. Pet home & shop | ✅ Done — 3D room, 4 backgrounds, feed/play/sleep, try-on shop, evolution replay |
| 8. Emotion Scanner | ✅ Done — text/voice/face (face-api 68 landmarks + ONNX + Gemini), fusion, 3D crystal, 16/16 KZ benchmark |
| 9. Together (`Бірге`) | ✅ Done — 3D physics emotion jar (`PhysicsJar.jsx`), 3D shared pet, BroadcastChannel + HTTP sync, safety filter |
| 10. Games world | ✅ Done — 15 playable EQ games + 3D archipelago map (`GamesIslandMap.jsx`) + 3D Starlight Bridge (`Adventure3D.jsx`) |
| 11. Smart Learning | ✅ Done — emotion-adaptive CS lessons, live Python sandbox, 3D AI tutor, embedded Build Your EmoBot |
| 12. Diary, Calm, Achievements | ✅ Done — 28-day heatmap, CSV export, 3D breathing sphere (`BreathingSphere3D.jsx`), 3D tilt SEZIM Bonus card |
| 13. Parent & Teacher cabinets + Backend | ✅ Done — Class Pulse QR + ≥5 anonymity rule, parent withdrawal approval, Telegram alert webhook, IP rate limit |
| 14. Mobile PWA, Android APK, Docs | ✅ Done — Service Worker (`public/sw.js`), Capacitor Android project (`android/`), `DESIGN_SYSTEM.md`, `DEFENSE_PRESENTATION.md`, `README.md` |

**Decisions already made (do not change without the owner):**
- Fonts: **Nunito** (display), **Onest** (text), **Montserrat** (adult display). Tested in-browser: all Kazakh letters render. Unbounded and Manrope were rejected — they lack Ә Ғ Қ Ң Ө Ұ Ү Һ.
- Pet, helpers and bots are **code-built procedural R3F rigs** (`src/three/Character.jsx`), not downloaded models.
- Custom CSS lives in `@layer base` / `@layer components` so Tailwind utilities can override it.
- 3D canvases mount lazily near the viewport and pause off-screen; mood orbs use an orthographic camera (no edge distortion).
- The Gemini key in the legacy folder is **invalid** → app runs in honest demo mode until the owner adds a new key (Settings page or `.env`).

---

## 0. How the agent must work (non-negotiable)

1. **Work stage by stage** (Section 12). Build only the current stage. When a stage meets its Definition of Done, **stop and ask the owner in Kazakh**: «N-кезең бітті. (N+1)-кезеңге өтейін бе?» Do not start the next stage without a "yes".
2. **No progress chatter, no screenshots to the owner.** Verify internally (build, console, responsive checks), then report in 1–3 short Kazakh sentences.
3. **Quality over breadth.** Every screen must look like a polished award-level product: rich but tasteful motion, floating 3D elements, soft depth, perfect spacing, no placeholder look. If a detail looks "school-project" cheap, redo it.
4. **All UI text is Kazakh** (correct Cyrillic Kazakh orthography: Ә Ғ Қ Ң Ө Ұ Ү Һ І). Code, comments in code may be English or Kazakh. Never mix Russian into UI.
5. **Honesty about AI.** Never present a fake/random result as AI. When a model is unavailable, label output «Демо талдау (ЖИ емес)» or ask the user to choose manually.
6. **Safety first** (Section 7) overrides every feature, game and design wish.
7. Keep secrets out of git (API keys only in `.env` on the server). Use only assets whose licence allows it (Section 9) and record every asset in `ASSETS.md` with source URL + licence.

---

## 1. The three assignment topics (all must be visibly satisfied)

| # | Topic (Kazakh original) | What the jury must see |
|---|---|---|
| T1 | «Оқушылардың эмоционалды интеллектін дамытуға арналған интерактивті веб-қосымша әзірлеу» | Interactive web app, EQ games and cases, empathy training, gamification (XP, levels, badges), student/teacher/parent cabinets |
| T2 | «Информатиканы оқытуда эмоционалды ЖИ технологияларын пайдалану» | Informatics lessons (Python, number systems, logic, algorithms, AI basics) that adapt to the learner's emotional feedback; AI tutor; teacher analytics; "Build Your EmoBot" (if/then/loop blocks → Python) |
| T3 | Mobile app: detect a person's emotional state with emotional AI and support them | Emotion detection from **text, voice and face**; emotion diary; personalised recommendations (music, breathing, motivation, rest); charts/statistics; simple comfortable UI; Android APK |

Core loop shared by all three: **recognise → understand → analyse → regulate → grow.**

---

## 2. Audiences, age modes, roles

### 2.1 Age modes (chosen at first entry; changeable in settings; whole UI re-themes)
| Mode | Ages | Visual tone | Content |
|---|---|---|---|
| `kid` | 7–12 | Toy-like, warm candy pastels, bigger type & targets, bouncy motion | Fairy-tale cases, simpler words, more pet interaction |
| `teen` | 13–17 | **Primary focus.** Vivid blue→violet→cyan→pink gradients, neon glow accents, social features | School cases, friendships, bullying, exams, Together space |
| `adult` | 18+ | Calm premium (indigo/teal), less bounce, more whitespace | Stress, burnout, work–life balance, workplace cases; no school-only games |

### 2.2 Roles
- **Student / user** — everything except cabinets of others.
- **Parent** — weekly aggregated mood chart (only if the student allows), safety alerts, parenting tips, approvals (e.g. demo withdrawal).
- **Teacher** — Class Pulse dashboard (Section 6.12).
- **Demo mode** — one click, no registration: everything unlocked (all pet stages, all clothes, all achievements, certificates, sample diary of 30 days, sample class, sample alerts), role switcher visible. Must be clearly badged «ДЕМО».

---

## 3. Brand & visual direction

- **Style keywords:** soft 3D / claymorphism, glassmorphism cards with gradient hairline borders, floating objects, gentle parallax, light & bright backgrounds, premium game-like UI (think Duolingo × Apple Vision × Spline showcase).
- **Palette (teen default):** `#6C5CFF` violet, `#22B8F0` sky, `#5FF0C8` mint, `#FF6FA8` pink, `#FFD166` sun; ink `#1D1A3A`; background mesh gradients of `#EEF0FF`, `#E6F7FF`, `#FDF0FF`. Kid and adult palettes derived as in Section 2.1.
- **Typography:** a display font and a text font that **both render all Kazakh letters**; verify glyphs Ә Ғ Қ Ң Ө Ұ Ү Һ І in Stage 1 (candidates: Unbounded / Nunito / Manrope / Inter — pick after a glyph test page).
- **Logo:** gradient rounded square with a smiling white heart + sparkle (`public/logo.svg`); produce a 3D version (extruded heart, glossy) for the landing hero and loading screen.
- **Motion system:** spring physics for UI (Motion/Framer Motion), page transitions (fade + lift + blur), staggered reveals, magnetic buttons on desktop, button shine sweep, cursor-follow soft light on desktop, haptic `navigator.vibrate` on mobile for key moments, confetti/fireworks for wins, `prefers-reduced-motion` respected.
- **Sound design:** soft UI clicks, success chimes, ambient nature loops (CC0 files), Kazakh voice (Section 8.4). Global mute in header.
- **3D look:** physically based materials (clearcoat plastic, soft metal, frosted glass), local light-former environment (no external HDR downloads), soft blob shadows, emissive glows on eyes/antennas, subtle bloom only where cheap.

---

## 4. Characters (must be top quality, down to small details)

### 4.1 Pet robot (the user's companion)
- Starts as a **tiny chubby baby robot** and **evolves by level** through 5 stages: Нәресте бот (Lv1) → Кіші бот (Lv3, gains arms) → Жасөспірім бот (Lv6, legs, longer antenna) → Батыр бот (Lv10, glowing heart core, shoulder pads) → Аңыз бот (Lv15, holographic wings, halo, aura particles). Each evolution plays a transformation animation (light burst, scale-up, particles, voice line).
- **Face screen** with emissive eyes and mouth; expressions: happy, normal (auto-blink), sad, sleepy, love (heart eyes), wow, angry, thinking. Smooth transitions between expressions.
- **Alive behaviour:** idle float/breathing, random blinks, head follows the cursor/finger, waves on greeting, jumps & heart-eyes when tapped, lip-sync while speaking (audio amplitude from the TTS stream; procedural fallback).
- **Needs:** energy/battery, joy, hunger — decay slowly over real time, restored by feeding (battery, cookie, бауырсақ), playing, petting. Never punish the user for sad emotions.
- **Wardrobe (3D, bought with coins, equipped live):** hats (cap, bow, headphones, wizard hat, crown, Kazakh тақия), face (round glasses, sunglasses, star glasses), body (scarf, hero cape with cloth wave, шапан with gold trim, sports jersey "10"), backgrounds (space, garden, steppe, candy), effects (hearts, sparkles, rainbow aura). Shop shows a rotating 3D preview before buying.
- Gives EQ tips, accompanies the user inside every game (corner companion with speech bubble), celebrates wins.

### 4.2 Helper persona (chosen on onboarding)
Same rig, different "kits": Robot, Cat (ears, whiskers, tail), Owl (ear tufts, eye rings, beak), Fox (tall ears, bushy tail), Unicorn (spiral golden horn, rainbow mane). Each has its own Gemini TTS voice.

### 4.3 Three AI assistants (distinct 3D characters)
| Bot | Kazakh name | Look | Purpose |
|---|---|---|---|
| Study | 📘 Ұстаз-бот | Indigo/sky robot, graduation cap with tassel, round glasses, holds a book | Lessons, informatics, homework (explains, does not just give answers) |
| Health | 🏃 Сергек-бот | Mint/teal sporty robot, red headband, wristbands, whistle, racing stripes | Sport, sleep, nutrition, daily routine, screen time |
| Psychology | 💜 Жүрек-бот | Lavender/pink, extra-rounded, heart antenna, glowing heart core, soft scarf | Emotional support, active listening, CBT-style techniques, never diagnoses |

All three: animated 3D avatar in chat header that smiles, nods and lip-syncs; replies stream token by token; replies can be read aloud in Kazakh.

### 4.4 Implementation of characters
- Primary: **code-built procedural rig in React Three Fiber** (full control over expressions, evolution and accessories; no licence risk).
- Optional enrichment with ready CC0 models (Section 9) for props, environments and game worlds.
- One `<Character3D>` API: `preset`, `stage`, `color`, `equipped`, `mood`, `talking`, `wave`, `onPoke`, `size`. Pauses rendering when off-screen; DPR capped; falls back to an SVG version when WebGL is unavailable.

---

## 5. Information architecture

Landing (public) → Onboarding → App shell. App sections: Басты бет · Эмоция сканері · Көмекші боттар · EQ ойындар · Менің питомецім · Бірге · Эмоция күнделігі · Тыныштық аймағы · Smart Learning · Жетістіктер · Ата-ана кабинеті · Мұғалім (Class Pulse) · Баптау.
Desktop: glass sidebar. Phone/tablet: floating bottom tab bar (5 items + "Тағы" sheet). Deep links via hash routes (e.g. `#/friends?join=ABC123`, `#/learn?class=INF7A2`).

---

## 6. Features (every one must actually work, not just look)

### 6.1 Landing (3D)
Floating island hero with the pet robot waving, orbiting emotion crystals, clouds, parallax on scroll, camera fly-through revealing features; sections: why → how it works (recognise→understand→regulate→grow) → for students/parents/teachers → safety & privacy → CTA «Бастау» + «Демо режим». Kazakh voice greeting starts on the first user gesture.

### 6.2 Onboarding
Name → age mode (3 floating 3D worlds; selecting re-themes the whole site) → role → helper persona (3D carousel, each says hello in its voice) → pet name & colour (3D turntable) → consent (privacy rules, safety alert explanation, parent/guardian consent for under-18) → greeting voice + first achievement.

### 6.3 Home dashboard
Bento grid; living 3D pet; one-tap mood check-in with 8 glossy 3D emotion orbs; XP bar, level, streak, coin balance with count-up animation; today's 3 EQ challenges; Mystery Box teaser; personal recommendations based on last emotion; quick tiles to all modules.

### 6.4 Emotion Scanner (Topic 3 core)
- **8 emotions:** қуаныш (joy), мұң (sadness), қорқыныш (fear), ашу (anger), таңғалу (surprise), мазасыздық (anxiety), тыныштық (calm), көңілсіздік (disappointment).
- **Text:** Kazakh/Russian text → Gemini structured JSON (emotion, secondary, confidence %, explanation in gentle Kazakh addressed with «сен», evidence, check-in question). Offline fallback: on-device ensemble (Section 8.2) clearly labelled.
- **Voice:** record (MediaRecorder; works on iOS Safari) with live waveform; Gemini audio → transcript + tone description + emotion; on-device speech-emotion model as second opinion; Web Speech API live transcript where available (kk-KZ).
- **Face (experimental, consent-gated):** live camera with real-time on-device face landmarks + expression scores (MediaPipe Face Landmarker blendshapes and/or face-api/Human expression net) drawn as a subtle mesh overlay; snapshot → Gemini Vision for a second opinion. Always show: «Бет көрінісі — ішкі сезімнің дәлелі емес».
- **Fusion:** when several signals exist, show each source's result and a combined estimate; never claim more certainty than the models give.
- Result card: 3D emotion crystal, confidence bar, explanation, confirm/change, intensity slider, reasons (сабақ, достар, отбасы, денсаулық, спорт, ұйқы, хобби, әлеуметтік желі…), save to diary, send to Жүрек-бот, personalised recommendations (music, breathing, motivation quote, actions).

### 6.5 Three AI assistants + safety (see Section 7)
Chat with history (opt-in saving), quick prompts, voice input, read-aloud, streaming, 3D avatars, crisis protocol.

### 6.6 Mood Diary
Calendar with emoji per day, create/edit/delete entries, reasons, intensity, notes; weekly & monthly animated charts (area trend, emotion share donut, reasons bar, heatmap); AI-generated personal summary; export. Private: never visible to teachers; parents see aggregate only if allowed.

### 6.7 Calm Zone
3D breathing sphere (shader, particles) with box 4-4-4-4, 4-7-8 and 4-6 patterns; 1/3/5-minute sessions; voice cues; nature sounds (rain, sea, forest — real CC0 loops); rotating affirmations; 5-4-3-2-1 grounding; stop anytime; re-check mood after.

### 6.8 Smart Learning (Topic 2 core)
Topics: Python basics, number systems, logic operations, algorithms, AI basics. Before a lesson ask how the learner feels; tired/anxious → short gentle mode. Explanations in 3 levels; buttons «Түсіндім / Түсінбедім / Қиын / Оңай» adapt level; quiz difficulty adapts to streaks; AI tutor gives extra examples / simpler explanations; progress saved; anonymous lesson feedback goes to the class (Section 6.12). Join class by code/QR.

### 6.9 EQ Games world (Topic 1 core)
A 3D island map where each game is a building/portal. Games:
1. **EQ Escape Room** — 3D room, 5 emotional puzzles, each opens a door; final reward.
2. **3D Emotion World** — walk the pet across an island, collect 8 emotion crystals by answering empathy questions (keyboard + touch joystick).
3. **Empathy Quest** — life situations, 3 choices, animated consequences, AI explanation of other viewpoints, levels.
4. **Emotion Detective** — stories + clues, multiple valid answers, outward sign vs inner cause.
5. **AI Role Play** — AI plays teacher/classmate/friend/team lead/parent/colleague; feedback tips after each turn; final style summary.
6. **Build Your EmoBot** — drag IF (emotion) → THEN (action) → LOOP blocks; live Python code view; test chat.
7. **Emotion Mixer** — mix up to 3 emotions with sliders in an animated flask; AI explains mixed feelings are normal.
8. **Perspective Switch** — same event through two characters' eyes; guess feelings; choose a shared solution.
9. **Tone Transformer** — rude message → polite / calm / empathetic versions; compare.
10. **Future Choices** — branching story, 4 endings, endings tree, replay.
11. **EQ Mystery Box** — open chest → random task/quiz/breathing → accessory or coins.
12. **Team Empathy** — group mission (e.g. support plan for a new student); points for collaboration.
13. **Emotion Garden** — plant flowers/trees with seeds earned by actions (never lose points for sad feelings).
14. **Emotion Pairs** — memory card game (emoji ↔ name).
15. **Unity WebGL adventure** — embedded block (later stage).
Every win: fireworks/confetti, pet pops up smiling and congratulates with voice, certificate where applicable.

### 6.10 Together (best-friend space; Widgetable/Togetherly-style for students)
Pair by 6-character code or QR (deep link). Real-time sync. Live status cards with beautiful backgrounds («қазір не істеп жатырмын»); **3D emotion jar** where emoji fall with physics; photo (camera/upload), voice notes, messages; hugs/hearts nudges with vibration; shared pet; "time together" sessions; daily «Бір-біріңді таны» questions (answer revealed when both answered); play games together. Messages pass through the safety filter.

### 6.11 Achievements & economy
XP, levels, streaks, 24+ badges, printable/PDF certificates («Мақтау қағазы»), coin balance, **3D bonus card** (Silver/Gold/Platinum, tilt & shine), transaction history, **demo withdrawal flow** (parent approval → receipt clearly marked «ДЕМО · НАҚТЫ ТӨЛЕМ ЕМЕС»). No real payment and no collection of card numbers.

### 6.12 Class Pulse (teacher) & Parent cabinet
Teacher: create classes, code + QR, student list with progress (not diaries), assign games/tasks, completion stats, lesson clarity chart, anonymous emotional climate (**shown only when ≥5 responses**), hardest topics, AI lesson recommendations. Parent: weekly aggregated chart, alerts with severity, tips, approvals, helplines.

### 6.13 Settings
Profile, age mode, helper, voice on/off, text size, sharing toggles, chat-history toggle, Gemini key setup (server-side only), export data, delete all data, logout.

---

## 7. Safety & privacy (highest priority)

- **Two-layer risk detection** on every user text (chat, scanner, voice transcript, Together messages): (1) deterministic Kazakh/Russian/English lexicon (suicide, self-harm, abuse, danger; plus medium-risk distress, bullying, running away), (2) LLM safety classification server-side.
- **High risk →** stop normal flow; warm, clear crisis reply in Kazakh explaining that self-harm is irreversible and that help exists; breathing step; ask if they are safe now; show helplines **150** (free children & youth trust line), **111** (family & child-rights centre), **112** (emergency) as tap-to-call; **notify parent and teacher** (alerts panel now; Telegram/email channel in Stage 13). Medium risk → supportive reply + gentle suggestion + low-priority alert.
- Bots: never diagnose, no medication advice, age-appropriate language, never ask for personal data, refuse harmful content.
- Privacy: diary and chats belong to the student; teacher sees only anonymous aggregates (≥5); parent sees aggregates only if the student allows (safety alerts excepted and explained up front); under-18 needs guardian consent; camera/mic only with explicit consent; images not stored; data export & delete.
- Keys only on the server; rate limiting; input size limits; no secrets in git.

---

## 8. AI stack

### 8.1 Cloud (primary, best for Kazakh)
Google **Gemini** via our Node server proxy (`/api/chat`, `/api/emotion`, `/api/vision`, `/api/voice`, `/api/generate`, `/api/tts`). Model `gemini-2.5-flash` (configurable). Structured JSON for emotion results. Streaming for chat. The previous key in the legacy folder is **invalid**; the owner must supply a new key (Settings page or `.env`).

### 8.2 On-device models (offline fallback + second opinion; pull from GitHub/Hugging Face)
| Signal | Model / library | Notes |
|---|---|---|
| Face landmarks + expression blendshapes | **MediaPipe Tasks Vision – Face Landmarker** (`@mediapipe/tasks-vision`) | Real-time, in-browser, 52 blendshapes → map to emotions |
| Face expressions (7 classes) | **@vladmandic/face-api** 1.7.x (GitHub: vladmandic) | neutral, happy, sad, angry, fearful, disgusted, surprised; tiny detector + expression net ≈ **0.5 MB** → loads automatically when the camera opens |
| Text emotion (multilingual) | **jdp8/multilingual_go_emotions-ONNX** via **Transformers.js** (`@huggingface/transformers` 4.x) | 28 GoEmotions labels → map to our 8; `model_int8.onnx` ≈ **179 MB** → optional, user-initiated download with progress; Kazakh quality unverified → ensemble with Kazakh lexicon |
| Speech emotion (tone) | **onnx-community/wav2vec2-emotion-recognition-ONNX** via Transformers.js | labels: angry, calm, disgust, fearful, happy, sad, surprised; 16 kHz; `model_q4f16.onnx` ≈ **66 MB** → optional download; English-trained → tone hint only |
| Speech-to-text | Web Speech API (kk-KZ) where available; Gemini audio otherwise | |
Load models lazily (only when the user opens that mode), cache with the browser cache, show download progress, and measure accuracy on a small Kazakh test set before claiming results.

### 8.3 Fusion & honesty
Show per-source results + combined estimate with confidence; let the user confirm/change; never show random results.

### 8.4 Voice (TTS)
Gemini TTS (`gemini-2.5-flash-preview-tts`, prebuilt voices per character), cached server-side as WAV; fallback to the best available browser voice (kk → tr → ru). Lip-sync from an AnalyserNode on the audio element.

---

## 9. Ready-made assets (pull, verify licence, log in ASSETS.md)

- 3D: **Quaternius** (CC0; e.g. animated robot pack https://quaternius.itch.io/lowpoly-robot — check archive format, convert FBX→GLB with Blender/gltf-transform), **Kenney** (CC0), **Poly Pizza** (CC0/CC-BY, check each), Sketchfab (CC-BY only with credit). Optimise with `gltf-transform` (Draco/Meshopt, texture resize). Budget ≤ 1.5 MB per scene on mobile.
- Images/illustrations: generate or use CC0 (unDraw-style SVG, Open Peeps) — no copyrighted characters, no recreation of existing games' art.
- Sounds: CC0 (Kenney audio, freesound CC0).
- Fonts: Google Fonts with Cyrillic-ext.

---

## 10. Architecture & tech

- Frontend: React 19 + Vite, Tailwind CSS v4, Motion (Framer Motion), React Three Fiber + Drei (+ Rapier physics for jar/crystals), GSAP ScrollTrigger + Lenis (landing), Recharts, lucide-react, canvas-confetti, qrcode.
- Backend: Node server (`server/index.js`): Gemini proxy, safety filter (`shared/safety.js`), Together rooms, Class Pulse, alerts; later Supabase (auth, Postgres with RLS, Realtime) — Stage 13.
- State: localStorage store (versioned key) → Supabase sync later.
- Mobile: PWA (iPhone/iPad "Add to Home Screen"), Android via Capacitor (APK).
- Design: Figma file mirroring tokens and key screens.
- Hosting: Vercel (web) + Render (Node API); GitHub public repo without secrets.

**Performance budgets:** LCP < 2.5 s on mid phone; 60 FPS animations; 3D canvases pause off-screen; DPR ≤ 1.75; lazy-load every 3D scene and AI model; total JS for first view < 350 KB gz (3D chunks split).
**Accessibility:** focus rings, aria labels in Kazakh, 44 px touch targets, contrast AA, reduced-motion, text-size setting.
**Responsive QA matrix (every stage):** iPhone SE 375×667, iPhone 15 393×852, iPad 820×1180 (portrait & landscape), laptop 1366×768, desktop 1920×1080; Chrome, Safari (iOS), Edge; no horizontal scroll; no console errors.

---

## 11. Data model (localStorage now → Supabase later)
`profile{name, age, role, helper, demo, consent, parentConsent}`, `pet{name, color, stage via xp, hunger, joy, energy, owned[], equipped{hat,face,body,bg,effect}}`, `xp, coins, streak, activeDays[]`, `diary[{id,date,emotion,intensity,note,reasons[],source,ai,confidence}]`, `chats{study,psy,sport}`, `achievements{id:date}`, `certificates[]`, `tx[]`, `learn{topic:{level,correct,wrong,done}}`, `games{}`, `challenges{date,done[]}`, `garden[]`, `bots[]`, `sharing{parent}`, `alerts[]`, `friends{code,memberId}`, `myClass`, `teacherClasses[]`, `settings{voice,textSize}`.

---

## 12. Stages (build in this order; stop and ask after each)

Each stage: brief → design → code → QA matrix → Definition of Done → **ask** «N-кезең бітті. Келесіге өтейін бе?»

| Stage | Scope | Definition of Done |
|---|---|---|
| **1. Foundation & UI kit** | Fresh app shell, tokens for 3 age themes, font glyph test, glass/gradient components (buttons with shine + spring, cards, modals/sheets, tabs, toasts, inputs, skeletons, empty/error states), page transitions, cursor light, navigation (sidebar + bottom bar), sound & haptics helpers, UI-kit showcase page | Every component polished on all QA sizes; zero console errors |
| **2. 3D character system** | Pet rig with 5 stages, 8 expressions, blink, look-at, wave, poke, lip-sync, all wardrobe items in 3D, helper kits (robot/cat/owl/fox/unicorn), 3 bot characters, off-screen pause, SVG fallback, character showcase page | Characters look premium up close; 60 FPS on laptop, smooth on phone |
| **3. 3D Landing** | Island hero, crystals, scroll camera journey, feature sections, voice greeting, CTAs | "Wow" first impression; LCP budget met |
| **4. Onboarding** | Age worlds, role, helper carousel, pet turntable, consent, demo mode seed | Full flow works; theme switches live |
| **5. Home dashboard** | Bento, live pet, 3D mood orbs, XP/streak/coins, daily challenges, Mystery Box teaser, recommendations | All interactions persist |
| **6. Assistants + Safety** | 3 bots with 3D avatars, streaming, TTS, history, crisis protocol, alerts, 30+ safety test sentences | All safety tests pass |
| **7. Pet home & shop** | Pet room scene, needs, feeding/play/pet, evolution animation, 3D shop preview, Emo Avatar moods | Buying/equipping works; evolution plays |
| **8. Emotion Scanner** | Text/voice/face with Gemini + on-device models, fusion, result card, recommendations | Real models run; honest labels |
| **9. Together** | Pairing (code/QR), realtime, status, physics jar, media, nudges, shared pet, together time, daily questions | Two devices sync |
| **10. Games world** | 3D map + games 1–14 polished (split into 10a/10b/10c), celebrations, certificates | Each game completes with rewards |
| **11. Smart Learning + EmoBot builder** | Adaptive lessons, AI tutor, class join & anonymous feedback, drag blocks → Python | Adaptation demonstrably works |
| **12. Diary, Calm, Achievements** | Charts, heatmap, AI summary, 3D breathing, sounds, badges, 3D bonus card, PDF certificates, demo withdrawal | Data correct, visuals premium |
| **13. Cabinets + Backend** | Parent & teacher dashboards, Supabase auth/RLS/realtime, alert channel (Telegram/email), rate limits | Separate accounts linked securely |
| **14. Mobile, Figma, Release** | PWA, Capacitor Android APK, Figma file, GitHub repo, Vercel/Render deploy, README, defense presentation | Public URL + APK |

---

## 13. Reuse from the current prototype
Keep and improve: `server/index.js`, `shared/safety.js`, `server/prompts.js`, content data (`src/data/content.js`, `lessons.js`, `catalog.js`), store logic. Rebuild all UI and visuals to the standard above.
