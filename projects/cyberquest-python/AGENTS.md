# CyberQuest global project rules

These user-authored rules apply to this workspace and the existing application in `./`.

- CyberQuest: Cyber Academy is ONE interconnected platform. The 13 reference images describe pages of that platform, not separate websites.
- Part 1 (Dashboard) is implemented only in part and remains unfinished. Do not treat a previous completion message as proof that all Dashboard requirements are complete.
- Extend the current project incrementally. Preserve existing code, layouts, assets, routes, stored data, and working functionality. Do not rebuild or replace previous pages or start a separate application for a new section.
- Keep Python 3.10 + FastAPI as the main backend, with HTML/CSS/JavaScript for the frontend.
- Use a shared design system, application shell, sidebar, navigation, NEXO assistant, authentication state, and SQLite database across all sections. Authentication is not implemented yet; when adding it, introduce one shared session/identity system and migrate existing data without resetting it.
- Synchronize user progress, XP, achievements, and completed missions across sections using the common backend and database. Do not create independent per-page profiles, databases, reward totals, or authentication states.
- Each reference image is a design reference for a real interactive page. Do not substitute static screenshots, wireframes, schematic placeholders, or screenshot backgrounds for functional components. Keep interface text in correct Kazakh except the brand and technical terms.
- BEFORE EVERY CHANGE, create and verify a timestamped project backup outside the application directory, normally in `outputs/backups/`. Include source, layouts, assets, configuration, tests, and current SQLite data. Use SQLite's backup API for a consistent copy of an active database. Do not modify project files until the backup is verified. Take a new backup before each subsequent modification batch; do not overwrite earlier backups.
- After each stage, test existing and new functionality, fix regressions, and report what was implemented and what remains unfinished. Preserve baseline progress during tests by using isolated databases.
- Keep changes within the user's currently authorized stage. Do not infer permission to implement the other sections from these architecture rules alone.

## Existing project

- `app/main.py`: FastAPI entry point and existing routes.
- `app/api/dashboard.py`: Dashboard APIs, lesson and mission checks, search, NEXO reference responses.
- `app/services/store.py`: Shared local profile in `data/demo.sqlite3`.
- `app/static/`: Existing HTML, design styles, JavaScript, and artwork.
- `tests/`: Tests that use isolated SQLite databases.
- `PROJECT_STATUS.md`: Implemented behavior and unfinished scope.

Read the current source and status before making changes. Retain existing route compatibility while adding shared components and future page routers to the same FastAPI application.
