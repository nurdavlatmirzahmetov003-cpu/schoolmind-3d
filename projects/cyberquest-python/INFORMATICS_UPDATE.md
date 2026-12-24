# Learning Path — Informatics curriculum update

## Implemented

The existing `/learning-path` now presents these eight modules using the supplied purple academy reference and retained floating artwork:

1. Компьютер және ақпарат негіздері
2. Компьютерлік желілер
3. Ақпараттық қауіпсіздік
4. Ақпаратты қорғау әдістері
5. Интернет және веб-қауіпсіздік
6. Пайдаланушыны сәйкестендіру әдістері
7. Зиянды бағдарламалардан қорғау
8. Қорытынды жоба

Each module retains four dedicated lesson URLs. Existing route IDs remain stable for bookmarks and stored reading state. All 32 lessons now have their own short Kazakh educational material, a prepared video area, and an independent interactive practice interface. The five main page tabs, module/lesson filtering, keyboard navigation, current lesson, and actual progress indicators remain available.

Practice includes calculations, virtual text/log inspection, editable policy fields, step ordering, document redaction, and small structured planning editors. These are working introductory exercises with deterministic server checks, hints, mistake feedback, local previews, and saved results. They are not the later complex exercises or a full capstone assessment. Video URLs remain empty and the interface clearly shows that video content is being prepared.

## Separation from Virtual Labs

Learning Path no longer contains exercise links, buttons, redirects, `lab_id` fields, external lab content keys, or callbacks into the old mission/Firewall dialogs. Every practice is submitted to `POST /api/learning-path/lessons/{lesson_id}/practice` and stays on the lesson page. There are no exercise dependencies on `/labs`.

The canonical sidebar still contains the user's existing **Виртуалды зертханалар** navigation link; it is part of the preserved platform shell. The original nine Virtual Labs, artwork, cards, templates, CSS, JavaScript, API/router, service, data, and reward behavior are unchanged. Shared NEXO and other platform pages are retained.

## Real data and preservation

- The platform still uses one FastAPI app, profile, SQLite database, and common XP wallet. New profiles begin at zero.
- Existing completion, reward, attempt, profile, and run records are not deleted or overwritten.
- One-time `informatics-v2` migration snapshots the previous course's module progress and copies only already-earned historical lesson credits to stable course keys. Original rows and earned XP remain intact. This preserves earlier readings and assessed results without making future outside activities course exercises.
- Future Virtual Lab completions do not change this curriculum's lesson or practice completion, module progress, or skill coverage. The shared platform XP balance can still reflect rewards earned elsewhere.
- Course progress is the mean of its eight module reading percentages, with previous module results kept as a minimum. The earlier ten-module academy metric remains on Dashboard/Statistics. Different denominators can produce different labeled percentages; neither uses sample screenshot values.
- Reading acknowledgments and verified practice completions are tracked separately. Current small exercises award **0 XP**, as clearly displayed. Complex exercise XP and certificate issuance are not implemented in this stage.
- Practice attempts and submitted values persist in `learning_practice_attempts`; unique practice completion keys remain in the shared `completions` ledger. A correct result is counted once, even after retrying.

## Files

- `app/services/curriculum.py`: eight modules, 32 lesson materials, 32 individual practice specifications.
- `app/services/learning_catalog.py`: retained import compatibility.
- `app/services/learning_migration.py`: one-time historical credit preservation.
- `app/services/learning.py`, `app/api/learning.py`: independent course summaries, lesson state, reading acknowledgments, practice validation.
- `app/static/pages/learning.html`, `app/static/js/learning.js`, `app/static/css/learning.css`: updated content area only. Learning asset URLs are versioned to refresh prior browser caches.

## Verification

All **27 isolated-database tests** pass: the original 19 Dashboard/Statistics/Virtual Labs checks and eight curriculum tests. Coverage includes all 32 lesson practice specifications, zero-start state, invalid answers/sessions, persistence, idempotency, previous-result migration, absence of lab dependencies, preserved shared wallet, all lesson routes, and the canonical shell.

Browser verification covered working arithmetic, incorrect feedback, hints, saved answers after reload, step ordering, a mobile project-planning exercise, main tabs, dedicated lesson tabs, and local-only practice actions. Tests used `work/informatics-browser.sqlite3`; no artificial test progress was added to the user's profile. Desktop and mobile layouts were inspected. Complex exercises, videos, and complete project/certificate assessment remain future work.
