# Part 4 — Оқу жолы

**Updated 2026-11-02:** the curriculum is now eight Informatics modules with 32 independent lesson practices. Previous links to external lab/mission content have been removed. See [INFORMATICS_UPDATE.md](INFORMATICS_UPDATE.md) for the current implementation, preservation migration, and verification. The text below records the earlier Part 4 baseline and is superseded where it describes linked practical content, eight readings, or 21 unavailable lessons.

The existing FastAPI application now serves `/learning-path` and dedicated lesson interfaces at `/learning-path/{module_id}/{1..4}`. All pages reuse the canonical sidebar, topbar, branding, NEXO, dialogs, profile, SQLite database, completion ledger, training timer, and cross-tab update channel.

## Implemented

- Cinematic original academy banner, eight distinct holographic floating islands, an original central academy, SVG glowing pathways, subtle animations, and reduced-motion support. All labels, routes, tabs, progress indicators, and interactions are real HTML/CSS/JavaScript. The reference screenshot is not used as a background.
- Five functioning tabs: **Оқу картасы**, **Модульдер**, **Сабақтар**, **Прогресс**, **Сертификаттар**, including keyboard navigation and reloadable tab URLs.
- Current lesson, shared academy progress ring, actual XP, eight-direction completion counts, lesson counts, and a data-driven SVG skill radar. The radar visualizes completed learning coverage, not an invented proficiency assessment.
- Thirty-two dedicated lesson pages, including eight substantive Kazakh introductory readings, links to the existing Firewall lesson, daily phishing exercise, and playable phishing investigation. The remaining 21 lessons are explicitly upcoming.
- Each lesson interface has material, video, and practice tabs, a four-lesson module outline, contextual NEXO guidance, and links to related existing Virtual Labs. Unfinished labs open their honest overview state. Native HTML video controls render when a future video URL is configured; no videos are currently supplied.
- Reading acknowledgments persist in the existing `completions` table. They award **0 XP** and do not masquerade as assessed exercises. They contribute to the same module progress shown by Dashboard and Statistics. Previous assessed results and XP are preserved. Eight intro readings cannot finish the whole course or manufacture a certificate.
- An additive `learning_state` SQLite table saves the last lesson opened. No separate identity, database, or reward total was introduced.

## One academy, eight curated directions

Statistics retains its ten module IDs. This page presents eight of those directions: fundamentals, network, web, forensics, crypto/data protection, social engineering, incident response, and defense/capstone. Linux and threat analysis remain in Statistics for later development.

The **Жалпы прогресс** ring and XP use the same ten-module academy summary as Dashboard and Statistics. The Progress tab labels the eight-direction subset's percentage separately. Module percentages are shared across all pages.

Each selected direction has four planned lessons. A reading acknowledgment contributes one quarter to its module; previous verified module results remain the maximum and are never reset or reduced. Thus an older completed Firewall module can still show 100% while its newly added introduction is unread. The earlier completion criterion is deliberately preserved; lesson counts show only actual recorded completions.

XP remains in the existing reward ledger: Firewall awards 80 once, the old daily phishing mission 150 per day, and the complete phishing lab 250 once. Reading does not create a reward entry. New profiles start at 0 XP, 0% progress, and no certificates.

## APIs and files

- `GET /api/learning-path`
- `GET /api/learning-path/lessons/{lesson_id}`
- `POST /api/learning-path/lessons/{lesson_id}/visit`
- `POST /api/learning-path/lessons/{lesson_id}/read` with a matching active reading session

Catalog/content: `app/services/learning_catalog.py`; views: `app/services/learning.py`; router: `app/api/learning.py`; frontend: `pages/learning*.html`, `css/learning.css`, `js/learning.js`. Original optimized artwork is in `assets/learning/`, approximately 616 KiB total. Learning-specific CSS loads only on the new pages.

## Verification

All **25 isolated-database tests** pass. Six new Learning Path tests cover zero-start values, eight directions/32 lesson routes, shell reuse, artwork, reading persistence/idempotency, invalid sessions, future content protection, preserved old progress/XP, lab integration, and last-lesson resume. Original Dashboard, Statistics, and lab tests pass. JavaScript syntax checks pass.

Browser checks cover all five tabs, keyboard selection, lesson search/filtering, island navigation, reading persistence, NEXO continuity, honest video/upcoming states, and navigation to the existing phishing lab. Marking a reading updated an already-open Dashboard to 25% for its module while keeping XP at zero. Desktop 1672px, laptop 1366px, tablet 900px, and phone 390px views were checked; no page-wide horizontal overflow was found. Mobile navigation and the two-column mobile map were verified. Learning actions used `work/part4-browser.sqlite3`, preserving the user's actual earned records.

## Still unfinished

Video production/upload, the 21 upcoming lessons, complex new exercises, final project assessment, and certificate issuance remain future work. The Certificates tab explains requirements and availability without sample documents. Real authentication, generative NEXO, the other eight lab simulations, other academy sections, and unresolved Part 1 feedback remain outside this stage.
