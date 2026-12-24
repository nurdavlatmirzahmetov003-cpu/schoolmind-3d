# LAB-01: realistic call and Telegram workspace

The three-case LAB-01 remains inside the existing CyberQuest OS at
/labs/phishing-trace?view=challenges. The room, LAB catalog, shared sidebar,
Kaspi case UI, Python/FastAPI/SQLite backend and existing student records are retained.

## Implemented
- Compact illustrated investigation banner with three real completion indicators.
- A functional phone with incoming/active/ended call states, uploaded iPhone
  ringtone, original three spoken clips, local microphone recording/playback,
  a masked training SMS, independent bank-support verification and blocking.
- A native-style Telegram workspace with two selectable chats, profile panel,
  distinct account handles, a prepared verification message, scripted local reply,
  blocking and an educational report action. Profile/menu panels close with Escape.
- Three guided stages per case; contextual NEXO hints; correct and incorrect
  actions use the existing server checks.
- Evidence archive, case plan, action journal and downloadable UTF-8 TXT report
  use real per-student SQLite actions. Their OS windows retain dragging,
  resizing, maximize/minimize and closing.
- The former email-report form remains available as a separate technical-report
  window from the investigation report.
- Lightweight CSS animations respect reduced-motion and saved animation settings.
  No extra JavaScript package or external runtime request was added.

## Verification
- Nine isolated laboratory backend tests pass.
- Browser exercises cover the uploaded ringtone and all three spoken files,
  recording/replaying a response with a fake microphone, capture cleanup,
  incoming/declined/active/ended calls, the SMS inspector, support verification,
  account/profile comparison, wrong choices, blocking, reporting, saved evidence,
  movable tool windows, report downloads, fresh 0/3, saved/reloaded progress and replay.
- Total XP remains 250 for the three cases, awarded once (60 / 80 / 110).
- Layouts checked at 1366x768, 1920x1080, 768x1024 and 390x844.
  Vertical scrolling remains available; measured containers have no horizontal overflow.
- QA uses a separate SQLite database on port 8011. Production data is not used
  for interactive tests.

## Scope and limits
Call voices remain the user's prerecorded three-part dialogue. Microphone responses
are temporarily stored and replayed in the browser; no speech recognition,
AI reply generation, server audio upload or automatic scoring of spoken words is claimed.
Telegram conversations are a local educational scenario, not the real Telegram service.
The prepared verification message is intentionally guided for beginners.
The report is a text evidence export, not a PDF certificate.
The 3D room is unchanged in this stage; the other laboratory interiors are not implemented here.

