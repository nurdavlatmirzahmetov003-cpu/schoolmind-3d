# CyberQuest authentication — 2026-11-16

The existing FastAPI application now starts unauthenticated visitors at `/login`. The page uses a new original 16:9 academy illustration and standalone responsive glass/circuit controls. All controls are HTML, CSS and JavaScript. The background contains no rendered interface or text. Existing Dashboard, page and NEXO layouts are preserved.

## Working flows

- Кіру / Тіркелу switch by pointer or arrow/Home/End keys, with semantic tabs, labelled fields, visible focus, password reveal, Kazakh validation and submission states.
- Registration validates name, email and a 15–128-character password, creates an account and signs it in. Login accepts the email case-insensitively. Successful login/registration redirects to `/`.
- Мені есте сақтау extends login from 12 hours to 30 days. Valid sessions open the Dashboard directly, including when `/login` is requested.
- Демо режим signs in a separate guest for eight hours. Every new demo entry creates a distinct profile and cannot read the owner's progress or conversations.
- The existing profile dialog now has Шығу. Logout revokes the server session and deletes its cookie. Expired or invalid sessions require login. Protected APIs return 401; HTML routes redirect to `/login`.
- Shared request identity scopes progress, XP, rewards, lab cases, training sessions, achievements, statistics, preferences and NEXO. Browser preference caches are keyed by profile; auth changes notify other tabs.

## Existing data

The SQLite database is extended with `auth_accounts`, `auth_sessions`, `auth_limits` and `auth_metadata`. No existing student records are deleted or reset. The first registered account on this existing local installation claims profile 1 exactly once, keeping its XP, saved learning, laboratory records, preferences and NEXO conversations. Its name becomes the registered name. This is an owner migration for a local installation; subsequent accounts start from zero. Demo access never claims profile 1. Register the owner's account before making an installation available to others.

Full source/assets/configuration/tests and consistent SQLite backups were verified before each modification batch in the project's sibling `outputs/backups/`. Verification uses isolated databases; it does not register test accounts in `data/demo.sqlite3`.

## Security

Passwords use `hashlib.scrypt` with independent 16-byte random salts, N=32768, r=8, p=3, 32-byte output and constant-time comparison. Raw passwords are never stored. Hash concurrency is bounded; login and account/demo creation attempts are rate limited in SQLite. Unknown-account login performs the same password derivation and returns a generic error.

Session tokens contain 32 random bytes. Only their SHA-256 hashes are stored. Sessions rotate on sign-in and are revocable/expiring. Cookies use HttpOnly, SameSite=Lax, path=/ and Secure on HTTPS. Same-origin checks and JSON content-type restrictions protect mutation endpoints. Auth responses are not cached; the login page has a same-origin Content Security Policy and denies framing.

The hashing parameters follow an [OWASP scrypt configuration](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). Cookie/session handling follows the [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). Local HTTP is supported by the existing localhost launcher; HTTPS deployment must supply the correct scheme through trusted proxy configuration. No email verification, password recovery, account editing or outbound email service is implemented or advertised.

## Verification

Python 3.10: `py -3.10 -B -m unittest discover -s tests` — 79 passing tests. This includes 11 authentication tests for gates, hash/token storage, legacy preservation, concurrent registration, separate students/demo guests, isolated preferences/NEXO/training tokens, invalid credentials, logout revocation, session expiry, HTTPS cookies, CSRF checks, validation, atomic rollback and attempt limits. Existing regression fixtures sign in through the real authentication endpoints.

JavaScript: `node --test tests/preferences-utils.test.mjs tests/ambient-music.test.mjs` — 5 passing tests. Browser verification on a separate copy of the database covers actual registration, bad/correct login, password visibility, remember option, Dashboard redirect, valid-session `/login` redirect, logout, demo and responsive desktop/mobile forms. The migrated copy retains the owner's 230 XP; a demo shows zero.

## Artwork

Asset: `app/static/assets/auth/academy-gate.webp`, 1672×941, generated with the built-in ImageGen tool, with the supplied image used only as a style reference. No account credentials or database content were sent to image generation.

Prompt: Create a premium cinematic environment illustration for CyberQuest Cyber Academy authentication. Original 16:9 panoramic composition, dark navy, violet, pink and cyan premium anime cyberpunk finish. Absolutely no text, letters, logos, buttons, panels, forms or interface. Far-left foreground: adult female academy agent, three-quarter back view, dark violet ponytail, black tech jacket, luminous violet star shoulder insignia, purple/cyan headphones, looking toward the academy. Head at roughly 14% width, 44% height; silhouette in lower-left quarter. Upper-left calm sky for an HTML brand. Center-left: magnificent hovering crystalline academy spires, luminous violet geometric portal, sakura terraces, cyan waterfalls and holographic blue planet with thin orbits. Reflecting obsidian plaza with magenta/cyan floor lines, mist and petals. Sakura branches at upper-left and lower corners. Detail concentrated in left 55%; right 45% clean deep navy-violet negative space with subtle structural shadows. Refined contours, controlled bloom, cinematic lighting. No writing.
