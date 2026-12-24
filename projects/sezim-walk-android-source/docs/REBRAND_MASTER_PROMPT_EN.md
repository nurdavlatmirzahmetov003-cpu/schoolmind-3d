# Master Prompt: Rebrand, Emotional-AI for Informatics, iOS, Google Cloud, Google Play, Promo Video, Report

> **Chosen name: Ayala AI** («Аяла» — care, gentle support). Android applicationId: `kz.ayala.ai`.
> Curriculum alignment and the final top-5 features: see `docs/AYALA_CURRICULUM_RESEARCH.md` (it supersedes the draft F1–F5 below).
> Working project: the current **SEZIM AI** platform (React 19 + Vite + R3F 3D web app, Node.js API, PostgreSQL, Gemini, Capacitor Android APK).
> Exam course: **"Mobile Application Development"** («Мобильді қосымшаларды дайындау»).
> Exam topic (Kazakh): **«Информатиканы оқытуда эмоционалды ЖИ технологияларын пайдалану»** — *"Using emotional AI technologies in teaching Computer Science (Informatics)"*.
> Team: Айтмырза Марал, Әбдуәлі Аружан, Мәжит Меруерт, Мирзахметов Нурдавлат.

---

## 0. Ground rules (apply to every stage)

1. **Keep everything that works.** Every existing feature stays and keeps working:
   - mood router and support chat, EQ path, skills, 3D games, Unity game, pet, diary, messages;
   - teacher, parent and admin panels, awards and certificate, accessibility modes, safety rules.
   Rebranding never deletes functionality.
2. **One brand source of truth.** Name, slogan, colours and logo paths live in `src/lib/brand.js` and design tokens. No hard-coded old name anywhere: UI, `index.html`, manifest, service worker cache names, Capacitor config, Android `strings.xml`, docs, server logs, admin UI and certificate text.
3. **UI language:** Kazakh first. Prompts and docs for tools are in English.
4. **Privacy and child safety first.** Use on-device processing for camera and voice where possible, with explicit consent, aggregate-only teacher views, 150 / 112 helplines and no diagnosis. Never collect more than needed.
5. **Honesty.** No invented statistics. Results come from real tests; anything planned is labelled as a plan.
6. **Performance budget:**
   - first meaningful paint < 2.5 s on a mid-range Android phone;
   - the 3D entry scene keeps ≥ 45 fps or drops automatically to the lite fallback;
   - APK size target ≤ 45 MB.
7. **Every stage ends with:** build, safety tests, desktop (1440–1920 px) and phone (360–430 px) screenshots, commit and push, live check. A stage is "done" only when its acceptance criteria pass.

---

## Stage 1 — New name and brand identity

**Goal:** a short, memorable name that fits *emotional AI + informatics*, works in Kazakh and English, and is free on Google Play and as a domain.

1. Shortlist 10 names, each with its meaning, the Kazakh/English reading and the risks.
2. The team picks one. Before locking it in, check:
   - a Google Play search;
   - availability as a `*.web.app` subdomain and as a custom domain;
   - an App Store search;
   - basic trademark sanity.
3. Write the brand sheet:
   - name, slogan (Kazakh plus an English subtitle) and tone of voice;
   - a 2-sentence elevator pitch;
   - the Android `applicationId` (for example `kz.<name>.app`). This is permanent once the app is on Google Play.
4. **Logo system** (SVG source first, then exports):
   - the primary logo (mark + wordmark) and a mark-only version;
   - monochrome and white-on-blue variants;
   - a minimum size rule.
   - Concept: a soft rounded mark that combines a **heart/emotion** cue with a **code/informatics** cue, such as `< >` brackets or a cursor. Light-blue gradient, friendly, not childish.
5. **Icon set:**
   - web: favicon 64, PWA icons 192 and 512 (both "any" and "maskable"), Apple touch icon 180;
   - Android adaptive icon: foreground and background layers, plus a monochrome themed icon;
   - splash screen: Android 12+ splash icon, iOS splash images;
   - Google Play: icon 512×512 and feature graphic 1024×500.

**Acceptance:** a search for the old name in `src/`, `public/`, `android/`, `index.html` and `server/` returns nothing; all icons render crisply at every size.

## Stage 2 — Light-blue design system

1. Palette tokens (CSS variables), light and dark:
   - primary sky blue (≈ `#3BA9F5`), ice blue (≈ `#E8F6FF`), aqua (≈ `#5ED6E8`);
   - deep navy text (≈ `#0F2A4A`), soft lilac accent (kept small);
   - success, warning and danger colours.
2. Gradients:
   - hero: sky → ice → white;
   - buttons: sky → aqua;
   - cards: white glass on an ice-blue background;
   - emotion colours stay distinct, because the 8 emotion colours carry meaning.
3. Replace the old violet-first theme across components: buttons, nav, cards, chips, charts, robot shell colours, 3D materials and the certificate.
4. Contrast: text AA (≥ 4.5:1), large text ≥ 3:1. Check dark mode and the existing palette switcher.
5. Motion: consistent easing, `prefers-reduced-motion` respected, lite mode unchanged.

**Acceptance:** before/after screenshots of every main page; no violet leftovers except where intentional; AA contrast verified.

## Stage 3 — New animated 3D entry screen for the mobile app (APK)

**Goal:** the first 5 seconds of the app should feel premium and different from the website.

1. Scene (R3F + drei):
   - a floating light-blue sky island with the robot companion;
   - orbiting emotion crystals, plus code-symbol particles (`{ }`, `</>`, `01`) drifting like snow;
   - soft volumetric glow and gentle camera fly-in.
2. Sequence:
   - 0–1.2 s: logo morph and splash fade;
   - 1.2–3 s: camera glide to the robot, who waves;
   - 3 s onwards: Kazakh headline types in, then buttons appear: «Бастау», «Кіру», «Демо».
3. Interaction: tilt with device orientation (with permission and a fallback), tap the robot to make it react, haptic feedback.
4. Performance: instanced particles, pre-baked lighting, ≤ 60k triangles, DPR cap 1.75, automatic lite fallback (Lottie/CSS) for weak GPUs.
5. Mobile-only: shown when running inside Capacitor or at widths below 768 px; the desktop landing stays separate.

**Acceptance:** recorded on the emulator and a real phone; no jank; works offline for the entry animation.

## Stage 4 — Top 5 new features for "Emotional AI in teaching Informatics"

For each feature define: **goal → relevance → how we achieve it → technologies → success metric → privacy note**.

### F1. Emotion-aware Code Coach (affective tutoring while coding)
- **Goal:** detect frustration or confusion while a student solves informatics tasks, and adapt hints and difficulty.
- **Relevance:** beginners often quit when stuck on syntax and logic errors; timely, empathetic hints keep them in the "flow zone".
- **How:**
  - an in-app editor with Python tasks: algorithms, loops, number systems;
  - affect signals: error streaks, idle time, rapid deletions, run attempts, quick self-report emoji;
  - optional on-device facial expression with consent;
  - a hint ladder: nudge → concept → worked example;
  - a calm-down micro-break when frustration is high.
- **Tech:** CodeMirror 6, Pyodide (Python in the browser via WebAssembly), Gemini for hints, MediaPipe Face Landmarker or TensorFlow.js (on-device).
- **Metric:** task completion rate and time-to-help, compared with hints turned off (pilot).

### F2. Emotion-adaptive learning path for Informatics topics
- **Goal:** choose the next lesson or task from both knowledge and emotional state.
- **How:**
  - knowledge tracing (Bayesian Knowledge Tracing per skill) plus an affect state (from F1 and the mood router);
  - rules: bored → harder task, frustrated → easier step and encouragement, anxious → review mode.
  - Topics: computer basics, number systems, algorithms, Python, networks, safety online.
- **Tech:** client-side BKT model, IndexedDB, existing Smart Learning section.
- **Metric:** mastery growth per topic; fewer drop-offs.

### F3. 3D Algorithm Visualizer with an empathetic robot guide
- **Goal:** make abstract algorithms visible and less stressful.
- **How:**
  - Three.js scenes for sorting (bubble, selection, merge), binary search, BFS/DFS, binary numbers;
  - step controls; the robot narrates in Kazakh (TTS) and reacts to correct or wrong predictions;
  - a "predict the next step" mini-quiz.
- **Tech:** R3F, drei, GSAP or framer-motion timelines, Gemini TTS with static pre-generated audio for fixed lines.
- **Metric:** quiz accuracy before and after the visualization.

### F4. Class Affect Dashboard for the Informatics teacher
- **Goal:** let the teacher see, in real time, whether the class is confused, without exposing individuals.
- **How:**
  - students tap «түсіндім / шатастым / қиын» during the lesson; the affect from F1 is aggregated;
  - live anonymous bars per topic, an exit ticket, and a suggestion for the next lesson;
  - minimum group size 5 before showing data.
- **Tech:** server-sent events or WebSocket, existing Class Pulse, PostgreSQL aggregates.
- **Metric:** teacher-reported usefulness; time to re-explain confusing topics.

### F5. Kazakh voice assistant with emotion in voice (real-time)
- **Goal:** let students ask informatics questions by voice in Kazakh, with an assistant that hears stress in the voice and answers calmly.
- **How:**
  - push-to-talk recording; speech-to-text;
  - prosody features (energy, pace, pitch) already computed in `voice.js`;
  - the reply streams text plus TTS;
  - an interrupt button, so the student can stop the voice instantly.
- **Tech:** Gemini (multimodal audio input; Live API for low-latency audio where available), Web Audio API, the current prosody analyser.
- **Metric:** first-audio latency < 1.5 s on the paid tier; no overlapping speech.

**Acceptance for Stage 4:** each feature reachable from the navigation, works in demo mode, has a Kazakh onboarding tip, and passes phone and desktop screenshots.

## Stage 5 — Voice and AI quality (paid key)

1. Done: no overlapping voices (generation tokens), no late speech (3.2 s deadline, then browser fallback), abort on page change, memory cache.
2. With the **paid Gemini key**:
   - higher-quota TTS;
   - **pre-generate static audio** for all fixed UI lines (welcome, onboarding, mode titles) into `public/voice/*.mp3`, so they play instantly and offline;
   - streaming TTS for long replies.
3. Voice auto-replies (assistant voice answers): one queue, one speaker at a time, interruptible, a caption always visible.
4. Keys only in server environment / Secret Manager; key rotation; usage limits per user per day.

**Acceptance:** opening the app, the welcome line starts in < 1 s; switching pages never leaves two voices playing.

**Status (22.11.2026):** done in code. Fixed lines are pre-recorded by `node tools/gen-voice.mjs` into `public/voice/` (MP3 48 kbps + index.json) and played without the server; long replies are voiced sentence by sentence with the next chunk prefetched; one interruptible voice queue; the caption bar is always visible while Ayala speaks and has a stop button; per-user daily AI limits (`AI_DAILY_*` env). With the free key only 22 of 74 lines were recorded before the daily quota ended — rerun the script after the paid key is set.

## Stage 6 — iOS access (iPhone)

1. **PWA first:**
   - iOS meta tags: `apple-mobile-web-app-capable`, status bar style, touch icons, splash images;
   - safe-area insets; an install guide page («Бөлісу → Басты экранға қосу»);
   - test in Safari for WebGL, audio unlock on first tap, and the microphone permission flow.
2. **Native iOS (optional):**
   - Capacitor iOS project; requires macOS with Xcode and an Apple Developer account (paid yearly);
   - TestFlight, then App Store review.

**Acceptance:** the app installs from Safari to the home screen and runs full-screen with working 3D, audio and chat.

## Stage 7 — Google Cloud hosting and domain

1. **Front end:** Firebase Hosting (free `*.web.app` domain, CDN, HTTPS).
2. **API:** Cloud Run (container from the existing Node server), min instances 1 to avoid cold starts if budget allows.
3. **Secrets:** Secret Manager (Gemini key, admin hash, DB URL).
4. **Database:** move from the expiring Render free Postgres. Options: Cloud SQL for PostgreSQL, or keep Postgres on a stable provider. Migration script plus a backup.
5. Custom domain optional later; keep the Render deployment as a fallback until DNS is switched.

**Acceptance:** the live URL on a Google domain, health check OK, chat/TTS/DB working, and the APK pointing at the new API base URL.

## Stage 8 — Google Play release

1. A Play Console developer account (one-time fee), app signing by Google Play, and an upload key kept safe.
2. Build an **AAB** (not only an APK): target the current required API level, versionCode/versionName, ProGuard/R8, `applicationId` from Stage 1.
3. Store listing:
   - Kazakh and English text, the icon, feature graphic, phone screenshots and a short video (Stage 9);
   - a privacy policy URL.
4. Policy forms: Data safety, content rating (IARC), target audience (includes minors, so Families policy rules apply), ads (none).
5. Testing track: new personal developer accounts must run a **closed test with a minimum number of testers for a continuous period** before production. Check the current Play policy and plan the testers (classmates and teachers).

**Acceptance:** the app is approved on a testing track, then on production.

## Stage 9 — Promo video (made with code)

1. 30–45 s vertical (9:16) and 16:9 versions.
2. Storyboard:
   - the problem (a stressed student stuck on code);
   - the logo reveal;
   - 5 feature beats (F1–F5) with real screen recordings;
   - the support chat;
   - the teacher dashboard;
   - a call to action with Play badge and URL.
3. Build: Remotion (React-based video) or HTML/CSS animation rendered frame-by-frame in a headless browser, then encoded with FFmpeg.
   - Kazakh voiceover via TTS; royalty-free music; captions burned in.
4. Assets come only from our own app screenshots, recordings, the logo and 3D renders. No third-party brands.

**Acceptance:** MP4 files (1080×1920 and 1920×1080, ≤ 50 MB) with readable captions and audio levels around −14 LUFS.

## Stage 10 — Final report (exam documentation)

1. The structure follows the university guideline:
   - title page (university, logo, programme, topic, authors, «Қабылдаған»);
   - annotation (Kazakh, English, Turkish);
   - contents (ЖОСПАР) and introduction (relevance, goal, tasks, object, subject, methods, novelty, practical value);
   - chapter 1 (theory: affective computing, emotional AI in education, informatics didactics);
   - chapter 2 (practice: architecture, rebrand, the 5 features, mobile app, iOS, cloud, Play release, tests);
   - conclusion, references (≥ 15 real sources) and appendices.
2. Formatting: Times New Roman 12, single spacing, margins 30/10/20/20 mm, numbered figures and tables, page numbers bottom-centre.
3. **Originality:**
   - written from scratch about our own system, with our own screenshots, measurements and diagrams;
   - no copied passages; citations for every borrowed idea.
   - An external plagiarism checker must still be run by the team; no tool can promise 100% in advance.

---

## Execution order

`1 Name → 2 Design → 3 APK entry 3D → 4 Top-5 features → 5 Voice/AI (paid key) → 6 iOS PWA → 7 Google Cloud → 8 Google Play → 9 Promo video → 10 Report`

Each stage begins with a short plan and ends with screenshots, a commit and push, a live check, and the next step.
