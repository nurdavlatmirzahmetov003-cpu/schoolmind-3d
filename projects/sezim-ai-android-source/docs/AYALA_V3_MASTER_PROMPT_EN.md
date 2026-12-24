# Ayala AI v3 — Master Prompt (EN): Lessons UX rebuild, real-time helpers, video guide

> **Status:** plan only. Nothing in this document is implemented yet. Every stage below is executed one at a time, verified, shown to the product owner, and approved before the next stage starts.
>
> **Product language:** all UI text, voice and video stay in **Kazakh**. This prompt is in English only so the requirements are precise.
>
> **Why v3:** the owner reviewed the v2 work and judged it low quality. Buttons and interfaces do not fit together and are hard to use on a phone. Too many changes were made at once. v3 rebuilds the **Lessons** experience mobile-first, stage by stage, to a high and consistent standard.

---

## 0. Source of truth — the owner's requests from 2026-11-23 (in order)

1. Write full lesson content for **every topic of every grade (1–11)**, section by section. Add an **"Open the book"** button that opens the **Almatykitap** textbook at that topic's page for the student's grade.
2. Send the latest APK so it can be shown to the teacher. Then continue with the stages.
3. **Stage 8:** AI helpers inside lessons (Bilgir tutor, Sezim emotion monitor, Sergek health), with safety rules.
4. Lesson content was scattered and ugly. Split it into blocks and sections, and make it comfortable to read.
5. **Stage 9:** a hub of practice platforms with **official logos**, plus short review videos for each platform.
6. **Stage 10:** gamification and interactive lessons. Finish all of it (growth page, FAQ) before moving on.
7. **Stage 11:** rest, meditation, games, and "time to check on your friend".
8. The lesson blocks were disliked again: too much text crammed onto one page. Split it into separate blocks that are as comfortable as possible for the student. Send the latest APK. Leave Play Market and anything that needs the owner **to the very end**.
9. Helpers must work **in real time while the student is doing a task**. The app must explain things comfortably, help the student use time well, and keep learning fun with games.
10. **Rushing:** if a student answers too fast, as if not reading, calm them down and bring their focus back to the lesson. **Fatigue:** when the student is tired, offer the app's own features **at the right moment**: games, the pet, the emotion garden, meditation, psychological support.
11. In Python tasks, show a **Python terminal to the right of the code editor**. The student can type and run commands there in real time. Send the final APK.
12. **(Current request)** The work is low quality. Collect all the requests into one detailed English prompt, split into stages. Then implement it stage by stage.
    - Make the **video at the end with no extra sounds**. Place it in the app as a **video guide**, nicely presented.
    - Buttons and interfaces must fit and work well together **on a phone**.
    - Make everything as comfortable and easy to use as possible, **starting with the Lessons section and today's requests**.

**Standing rules from earlier sessions (still apply):**
- Publishing comes **last**: Play Market upload, signed release, GitHub release and the final promo video.
- Reply to the owner in Kazakh, and end each reply by asking whether to continue.
- Secrets:
  - Gemini keys live only in `.env` and Render env; never print or commit them.
  - The admin password is stored only as a hash.
  - The keystore stays only in `D:\ЖИН ЖОБА\ayala-release\`.
  - Never commit `.env`, `*.apk`, `design/`, `*.jks` or the keystore.
- Do not make payments. Do not enter credentials anywhere. Ask before downloading any file.
- **Video:** clear Kazakh voice-over. A **human voice is recommended** over free TTS, because earlier TTS output crackled. No beeps, no SFX, nothing extra. The owner approves the voice track before the final render.

---

## 1. Global quality bar (applies to every stage)

### 1.1 Device matrix — every screen must pass on all of these
| Name | Viewport (CSS px) | Notes |
|---|---|---|
| Small Android | **360 × 780** | primary design target |
| iPhone 12–15 | 390 × 844 | safe-area insets (notch, home bar) |
| Large Android | 412 × 915 | |
| Tablet | 768 × 1024 | portrait |
| Laptop | 1366 × 768 | short height! |
| Desktop | 1440 × 900 | |

Run every screen in the **Capacitor Android APK** as well as the browser. The WebView reports a smaller height when the keyboard is open.

### 1.2 Hard rules for the UI
- **No horizontal scroll** at any width. `documentElement.scrollWidth === innerWidth`.
- **No overlap.** No fixed or floating element (FAB, bottom bar, toast, robot) may cover an interactive element or content. Check it automatically: for every visible button, the element at its centre point must be the button itself.
- **Tap targets ≥ 44 × 44 px** with ≥ 8 px between them.
- **One primary action per screen.** It sits in the same place every time: the bottom action bar on phones. Secondary actions are ghost or text buttons. Never two blue buttons that compete.
- **One navigation model in lessons.** Remove the double navigation (inner "Түсіндім, әрі қарай" plus the outer "Әрі қарай"). There is one bottom bar: `[← back] [progress] [primary →]`.
- **Button labels:**
  - at most 2 words on phones, and must not wrap to two lines (current bug: "Әрі / қарай");
  - icon + label for primary actions;
  - an icon-only button needs an `aria-label`.
- **Content before chrome.** On a 360 × 780 phone, lesson content must start **≤ 140 px** from the top. Today it starts at about 330 px.
- **Reading budget per screen:**
  - grades 1–4: ≤ 40 words plus a visual;
  - grades 5–9: ≤ 70 words;
  - grades 10–11: ≤ 90 words;
  - code blocks ≤ 12 lines;
  - tables ≤ 4 rows on a phone.
- **Typography:**
  - body 16 px on phones (18 px for grades 1–4), line-height 1.5;
  - headings ≤ 2 lines, otherwise truncated with an ellipsis;
  - one font family for UI, monospace for code;
  - three text sizes per card at most.
- **Spacing:** 4-pt scale (4, 8, 12, 16, 24, 32). Card padding is 16 px on phones and 24 px on desktop.
- **Colour and contrast:** WCAG AA (4.5:1 for body text). Do not rely on colour alone: right/wrong needs an icon as well.
- **Motion:**
  - 150–250 ms transitions;
  - respect `prefers-reduced-motion`;
  - nothing animates forever while the student reads, except tiny progress indicators.
- **Sound:**
  - UI sounds are off by default inside lessons and have a mute toggle;
  - TTS plays only on request (🔊) or for grades 1–4 when enabled;
  - never auto-play loud audio.
- **Kazakh copy:** short and friendly. Use "сен" for students. No mixed languages in labels, except platform names and code.

### 1.3 Definition of done for every stage
1. Implement in small commits, each with a clear Kazakh message and the attribution trailer.
2. Run the automated checks: `npm run build`, `npm run test:safety`, `validate([1..11])`, Python checks, and the **layout audit script** (see Stage 0) at all six viewports.
3. Take screenshots: before/after per changed screen at 360 px and 1440 px, sent to the owner.
4. Write a short report in Kazakh: what changed, what was verified, what was not.
5. Wait for the owner's approval before starting the next stage. Only build an APK when the owner asks or at the end of a stage marked *(APK)*.

---

## 2. Stages

### Stage 0 — Baseline, tooling and design audit *(no visible changes)*
**Goal:** make quality measurable before anything else changes.

**Tasks:**
- `tools/layout-audit.mjs` — headless Edge/Chrome via CDP. For a list of routes and lesson steps at the six viewports it reports:
  - horizontal overflow;
  - overlapping interactive elements (the centre-point hit test);
  - tap targets < 44 px;
  - text that wraps where it must not (buttons with `scrollHeight > lineHeight × 1.3`);
  - how far content starts from the top in the lesson player;
  - word count per lesson screen against the budget.
- `tools/lesson-walk.mjs` — reliably walks any lesson to any step: intro → slide pages → checks → blocks → quiz → reflection → finish. It answers correctly or incorrectly on demand. It replaces the fragile ad-hoc EVAL snippets and the old `autoplay.js` (which got stuck when the browser pane was hidden).
- `docs/UI_AUDIT_V3.md` — a findings table with a screenshot per issue.

Known issues found on 2026-11-23 at 360 × 780 (must appear in the audit):
1. The lesson title wraps to 3–4 lines because the timer, combo and XP chips squeeze it.
2. The app header (logo, ДЕМО, bell, avatar), lesson header, progress map, robot dock and help row take about 330 px before the content starts.
3. There are two navigation layers: the inner pager button plus the fixed bottom bar. The bottom "Әрі қарай" wraps to two lines, and the disabled state is unclear.
4. The floating "Пікір" (feedback) FAB covers content and buttons on every screen, including the lesson pager button.
5. The global bottom tab bar (Басты / Сабақ / …) appears under or over the lesson bottom bar in some steps, for example reflection.
6. The robot bubble shows the same old greeting on every step, cut off with "…". Its help row is visual noise.
7. Code task: the editor, terminal and run buttons do not fit. The terminal is below the fold, and the editor is small.
8. On the Lessons map, the grade selector wraps (8 + 3 buttons), the link chips wrap, and the stat cards are large and push the map down.
9. On the Platforms page, the band filters wrap to 2 rows, and every card repeats a long "Ayala ішінде · тіркелусіз" tag.

**Acceptance:** both scripts run in under 3 minutes for the 6 viewports × 12 key screens, and the audit document lists every issue with an ID.

---

### Stage 1 — Lesson design system (tokens and components) *(no behaviour changes)*
**Goal:** one consistent visual language for every lesson screen.

**Tasks:**
- Create `src/lesson/ui/` with CSS custom properties for colour, radius, spacing, type scale, shadow and z-index layers.
- Z-index layers:

  | Element | Layer |
  |---|---|
  | content | 0 |
  | sticky header | 10 |
  | bottom bar | 20 |
  | bottom sheet | 30 |
  | modal | 40 |
  | toast | 50 |

- Build the components and use **only** these in lessons:

  | Component | Variants / notes |
  |---|---|
  | `Button` | primary, secondary, ghost, danger; sm/md/lg; loading state |
  | `IconButton` | |
  | `Chip` | |
  | `Card` | |
  | `Callout` | tip, warn, info |
  | `ProgressDots` | |
  | `BottomSheet` | phones: slides up from the bottom; desktop: side panel |
  | `Modal` | |
  | `Toast` | |
  | `Stat` | |
  | `EmptyState` | |

- Write a short "do and don't" page in `docs/UI_AUDIT_V3.md` with screenshots of each component.

**Acceptance:** the lesson code uses only these components. No ad-hoc button classes (`lc-btn soft`, `lp-say-act`, …) remain inside lessons.

---

### Stage 2 — Lesson player shell (mobile-first) *(APK)*
**Goal:** the frame around every lesson step is calm, compact and predictable.

**Layout on phone (360 × 780):**
```
┌──────────────────────────────┐
│ ✕  for циклі, range()…   ⋯  │  ← 48 px header: close, 1-line title (ellipsis), overflow menu
│ ▓▓▓▓▓▓░░░░░░░░░░  3/9        │  ← 6 px progress bar + step counter (no icon map on phone)
├──────────────────────────────┤
│                              │
│   STEP CONTENT (scrolls)     │  ← starts ≤ 140 px from top
│                              │
├──────────────────────────────┤
│ [←]   ●●○○   [ Әрі қарай → ] │  ← 64 px bottom bar + safe-area inset; the ONLY navigation
└──────────────────────────────┘
          (🤖) ← helper FAB above the bar, right side; never covers the primary button
```

**Tasks:**
- Hide the global app header, bottom tab bar and feedback FAB while a lesson is open (full-screen lesson mode). Feedback moves into the ⋯ menu.
- The ⋯ menu holds: timer, XP/combo, the lesson plan, "Open the book", sound on/off, text size A−/A+, «Пікір», "Exit lesson".
- On desktop or tablet (≥ 1024 px):
  - the header can show the timer and XP inline;
  - the step map (icons) is allowed;
  - the helper sits as a right column of 300 px;
  - the content column is ≤ 760 px wide.
- **One navigation model:** sub-pages inside a slide also use the bottom bar. The primary button label changes by context:

  | Context | Label |
  |---|---|
  | Next page | «Әрі қарай» |
  | Check | «Тексеру» |
  | Next question | «Келесі сұрақ» |
  | Finish | «Аяқтау» |

  - The primary button is disabled only with a visible reason (a hint line above the bar, e.g. «Алдымен жауап бер»).
- Make keyboard-safe: when an input is focused on a phone, the bottom bar hides or sits above the keyboard (`visualViewport`).
- Resume: leaving and returning restores the same step **and sub-page**. Quiz progress (question index, hearts) is restored too.

**Acceptance:**
- the layout audit passes at all viewports for all step types;
- content starts at ≤ 140 px on a 360 px phone;
- no overlap with the FAB;
- one navigation bar.

---

### Stage 3 — Step components rebuilt one by one *(APK at the end)*
Each sub-stage ships separately, with screenshots.

**3.1 Explanation slides**
- One idea per screen: a visual or emoji row, then ≤ budget words, then one structured element (term cards, numbered steps, table, or code).
- Term cards: 2 columns on phones when short, 1 column when a description is > 60 characters.
- Tables become row cards on phones (the first column is the title).
- Code blocks: horizontal scroll inside the block only, a «Көшіру» (copy) button, and «Терминалда орында» (send to terminal) for Python.
- «Тыңдау» (TTS) is a small 🔊 in the card header for every grade. It auto-shows for grades 1–4.
- «Түсінбедім» opens a bottom sheet with the alternative explanation plus «Білгірден сұрау». It does not push the content down.
- The check question gets its own screen, and the primary action becomes «Тексеру».

**3.2 Interactive blocks: order, match, fill, binary**
- Large drag handles plus ↑↓ buttons, and one-tap select-then-place for match on phones.
- Instant per-item feedback (✓/✗ icon plus colour). A «Қайта көру» (retry) option after a mistake.
- Fill items stack vertically on phones. Options are chips with ≥ 44 px height.

**3.3 Python task (IDE)**
- Phone: tabs **[Код] [Терминал] [Нәтиже]**.
  - The editor is ≥ 50% of the viewport height.
  - A run bar is pinned above the bottom bar: `▶ Іске қосу` (secondary) and `✓ Тексеру` (primary, in the bottom bar).
  - Hints sit in a bottom sheet.
- Desktop: a split view, editor left and **terminal right** (as requested). Output sits under the editor, with a resizable divider.
- Terminal (REPL), keeping the current features:
  - persistent variables, multi-line blocks, ↑↓ history;
  - «Кодты жүкте» (load the editor code), «Тазалау» (clear);
  - 5-second loop guard.
- Add to the terminal:
  - a tab-to-indent hint;
  - a soft keyboard helper row on phones (`Tab`, `:`, `(`, `)`, `[`, `]`, `"`, `=`);
  - «Білгірге көрсету» (show to Bilgir) when an error appears.
- Error panel in Kazakh: error type, line, and a one-line plain explanation (for example, `NameError` → «Бұл атпен айнымалы жоқ»).

**3.4 Platform task**
- A compact platform card: logo, name, «Ашу», «Қалай істейді?» (opens a sheet with the 3 steps or the video guide), and «Орындадым».
- The 13+ warning shows only for platforms that need sign-up.

**3.5 Quiz arena**
- The header row fits one line on a 360 px phone: `⚔️ 3/10 · ❤️❤️❤️ · 🛡️`.
- Feedback appears as a bottom toast, not inline text that shifts the layout.
- The "fast answer" bonus is kept only for answers given after 2.5 s or more (anti-rush).

**3.6 Reflection**
- Four short screens: traffic light → "I can…" checklist → write (choose one method) → anonymous question → finish.
- Text areas use auto-grow and stay above the keyboard.

**3.7 Finish**
- Stars, XP, combo, hearts and badges, plus at most 3 actions: «Келесі сабақ» (primary), «Сабақтар картасы», «🎮 Ойын үзілісі».
- Mood share and the friend card collapse into one card.

**Acceptance:**
- every step type passes the layout audit;
- every screen fits the word budget (the audit script flags any page over budget; content is edited until 0 flags remain, or the page is split automatically);
- `lesson-walk` completes every lesson in grades 1–11 at 360 px without a stuck step.

---

### Stage 4 — Real-time helpers, rush and fatigue care *(APK)*
**Goal:** helpers are useful at the moment of need, never noisy.

**Tasks:**
- **Helper FAB (🤖 avatar)** opens a **bottom sheet** on phones or a side panel on desktop:
  - tabs: «Білгір» (tutor) · «Сезім» (feelings) · «Сергек» (break);
  - replaces the permanent dock and the help row on phones;
  - a red dot appears on the FAB when a helper has a new suggestion.
- **Bilgir tutor** (keep the existing behaviour and improve the UI):
  - streaming answers;
  - live context (current code, last error, chosen answer);
  - Socratic rules;
  - 3 hint levels;
  - FAQ for the topic;
  - per-lesson limit and PII filter;
  - preset chips only for grades 1–4.
- **Proactive nudges, each rate-limited** (at most 1 nudge per 2 minutes, at most 1 modal per 10 minutes):

  | Trigger | Response |
  |---|---|
  | First mistake in a block | small toast «Неге қате? Білгірден сұра» with a button (not a modal) |
  | Code fails twice | the FAB pulses, and the sheet opens with «Кодыңды бірге қарайық» |
  | **Rushing** (answers faster than the reading-time threshold, 3 times in 2 minutes, or 2 fast answers plus 1 wrong) | Sezim **focus sheet**: 3 guided breaths (8 s minimum), 3 tips; then options unlock 1.8 s after each question for 3 minutes, and a subtle «👀 Оқып шық» line is shown |
  | **Fatigue** (scored from: mood "tired", time over plan, 3 wrong in a row, "Қиын" twice, idle, rushing) | Sergek **care sheet** (see the options below) |
  | Night (22:00–06:00) or more than 60 minutes today | gentle balance card on the Lessons map |

  Fatigue care sheet options:
  - stay in the lesson: 1-minute binary game, 1-minute breathing;
  - leave and resume later: meditation, pet, emotion garden, emotion pairs, 5-4-3-2-1, talk to Sezim.
- All helper texts are short (≤ 25 words) and in Kazakh. Voice plays only on tap.

**Acceptance:**
- a scripted test triggers each nudge, and its cooldown is verified;
- no nudge ever covers the primary button;
- resume works after visiting every linked feature.

---

### Stage 5 — Lessons hub pages *(APK)*
**Lessons map (`#/lessons`)**
- Compact header:
  - grade picker as a horizontal scroll strip (one row) or a select;
  - links (Growth, Platforms, FAQ) moved to a small tab row.
- The stats card shrinks to one row (rank, stars, streak).
- «Келесі сабақ» becomes a big primary card at the top.
- Quarter accordions. Week nodes are compact list rows on phones: icon, title, status, platform chip. Two-hour weeks (grades 10–11) show as «1-сағат / 2-сағат» sub-rows.

**Other hub pages**
- **Growth:** charts fit 360 px; the history list is collapsible; badges are in a 3-column grid.
- **Platforms:**
  - the band filter becomes a single-row segmented control;
  - cards are shorter (logo, name, grade chip, «Ашу», «Қалай?»);
  - each card links to its video guide when it exists.
- **FAQ:** a searchable accordion, with links into lessons.

**Acceptance:** the layout audit passes, and the map is usable with one thumb on a 360 px phone.

---

### Stage 6 — Content quality pass *(APK)*
**Tasks:**
- Run the word-budget audit on all slides of grades 1–11:
  - split overlong slides into extra sub-pages;
  - shorten text that is still too wordy;
  - keep the meaning and the objective codes.
- Check every quiz and check for answer quality: options are shuffled, there are ≥ 3 quiz questions, explanations exist, and no option gives the answer away by its length.
- Check every Almatykitap reference opens the right page. Python tasks: the solution passes, and the starter code fails.

**Acceptance:**
- 0 over-budget screens;
- `validate([1..11])` is clean;
- 100% of Python checks pass.

---

### Stage 7 — Accessibility, performance and offline
**Tasks:**
- Text size control (A−/A+) persists.
- `prefers-reduced-motion` is respected.
- Screen-reader labels exist.
- Focus order is logical.
- Colour contrast passes AA.
- Lazy-load heavy parts: CodeMirror, Pyodide, 3D.
- Lesson screens are interactive in under 2.5 s on a mid-range Android phone over 4G.
- Pyodide loads only on code steps, with a progress indicator.
- Lesson text works offline (the service worker caches the lesson chunks). AI features degrade gracefully with offline hints.

**Acceptance:**
- Lighthouse mobile score ≥ 85 for performance and ≥ 95 for accessibility on the Lessons map and the lesson player;
- the APK passes a manual smoke test on a real phone.

---

### Stage 8 — Full regression QA *(APK — candidate)*
**Tasks:**
- Run `lesson-walk` for **every** lesson of grades 1–11 at 360 px and 1366 px:
  - right path, wrong path, rush path and fatigue path;
  - zero stuck steps, zero console errors, zero overlaps.
- Manual checklist on a real Android phone using the APK: install, sign-in or demo, lessons, a code task with the terminal, quiz, reflection, resume after a break, «Кітапты ашу», and every platform link.
- Fix everything found, and write a QA report in Kazakh with screenshots.

---

### Stage 9 — Video guide (in-app) and platform videos
**Content:**
- **App video guide**, 2–4 minutes, split into chapters of 20–45 s each:
  1. «Ayala-ға қош келдің» (welcome);
  2. «Сабақ қалай өтеді» (how a lesson works);
  3. «Python тапсырмасы және терминал» (Python task and terminal);
  4. «Білгір, Сезім, Сергек көмекшілері» (the helpers);
  5. «Квиз-арена мен рефлексия» (quiz arena and reflection);
  6. «Демалыс, медитация, ойындар» (rest, meditation, games);
  7. «Менің өсуім және платформалар» (my growth and platforms).
- **Platform review videos**, 30–60 s each, as «1-қадам, 2-қадам, 3-қадам» (step 1, 2, 3). They show only public pages, unless the owner signs in and allows more.

**Production rules:**
- Record the **final v3 UI** with the headless capture tool at 390 × 844 (phone frame) and 1440 × 900.
- Remotion composition: a clean phone mockup, callout highlights, Kazakh captions, and the Ayala robot intro (≤ 3 s).
- **Audio:**
  - clear Kazakh voice-over only;
  - **no beeps, no SFX, no UI click sounds**;
  - optional very quiet background melody only if the owner approves (default: **none**);
  - normalised to −16 LUFS, peaks ≤ −1 dBTP;
  - no clipping or crackle: check the waveform and listen through every chapter.
- **Voice:** a human recording is recommended. If TTS is used, render at 48 kHz, trim artefacts, and the owner approves the voice track **before** the final render.
- **Export:** 720p, H.264 MP4 plus WebM, ≤ 15 MB per chapter, a poster image per chapter, and a Kazakh `.vtt` subtitle file.

**In-app placement:**
- a new **«Видео нұсқаулық»** (video guide) page `#/guide`:
  - chapter list with posters and durations;
  - a player with captions on by default;
  - «Келесі тарау» (next chapter);
  - progress saved;
- a «Видео нұсқаулық» entry in the menu and on the Lessons map;
- a first-run prompt «Қысқа нұсқаулықты көресің бе?» (want to watch the short guide?), skippable;
- each platform card's «Қалай істейді?» plays its own video, falling back to the 3 steps if the video is missing.
- Videos load lazily and are not bundled in the APK if larger than 25 MB in total. They stream from the site instead, with offline fallback text.

**Acceptance:** the owner approves the voice track, the chapters play on a phone with no extra sounds, and the guide page passes the layout audit.

---

### Stage 10 — Release (needs the owner — **always last**)
**Tasks:**
- Bump `versionCode` and `versionName`, build the signed release AAB/APK with the existing keystore (never printed or committed), and write the release notes in Kazakh.
- Play Console:
  - store listing texts (KK/RU/EN);
  - screenshots from the v3 UI;
  - privacy policy URL;
  - data safety form;
  - content rating;
  - closed testing → production.

  The owner does the sign-ins and the payment ($25 fee, if not paid). The assistant never enters credentials or pays.
- Final promo video (per `docs/AYALA_V2_VIDEO_PROMPT.md`, updated to v3), with the same audio rules as Stage 9.
- Update the teacher report (`docs`), using the final screenshots.

---

## 3. Execution order and checkpoints

| # | Stage | Owner checkpoint | APK |
|---|---|---|---|
| 0 | Baseline and audit tools | review the audit list | — |
| 1 | Design system | approve the component sheet | — |
| 2 | Lesson player shell | approve screenshots at 360/1440 | ✓ |
| 3 | Step components (3.1–3.7) | approve each sub-stage | ✓ (end) |
| 4 | Real-time helpers, rush and fatigue | approve on a real phone | ✓ |
| 5 | Lessons hub pages | approve screenshots | ✓ |
| 6 | Content quality pass | approve sample lessons | ✓ |
| 7 | Accessibility, performance, offline | — | — |
| 8 | Full regression QA | approve the QA report | ✓ candidate |
| 9 | Video guide and platform videos | **approve the voice track first** | ✓ |
| 10 | Release (owner present) | Play Console steps | signed |

**Never** start the next stage before the owner approves the current one. **Never** batch several stages into one change.
