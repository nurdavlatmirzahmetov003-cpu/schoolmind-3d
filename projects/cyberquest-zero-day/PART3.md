# Part 3 — CY-BOT companion

CY-BOT is integrated into the same city and the existing Nova controller. Start `START_CYBERQUEST.bat`, or visit http://127.0.0.1:8765 while the local service runs. The character inspector is not the game entry point.

## Controls

- **F** opens/closes the tutor, including during a mission. Closing it restores the existing mission or city controls.
- **Next hint** asks a guiding question first; repeated hints add explanation and a practical next step.
- **Explain my mistake** examines the current mission choices.
- **Real-life practice** connects the operation to a practical cybersecurity habit.
- **My progress** reads saved results and XP from the game database.
- Questions about MFA, passwords, phishing, backups, hashes/media, network boundaries and sessions use an authored topic catalog. Unsupported questions are identified honestly.
- **Voice controls** offer English speech, volume, speed and a soft robot effect; Replay and Stop are available. The existing sound button also works.
- **Esc** retains the existing pause behavior. Pausing also pauses speech; all previous movement/interactions remain available.

## Speech and subtitles

The greeting appears when the game starts. Browsers require a first user action to permit audio: click the game or press F. The greeting is queued until then. English Windows SAPI synthesis uses an installed English voice (Zira is preferred on this computer), without a cloud service or API key. A small Web Audio chorus, filtered tone and slightly higher playback pitch give it a soft robotic sound. It does not impersonate a human speaker.

The tutor splits speech into sentences. Each subtitle appears when its matching audio sentence starts; facial speaking animation follows playback. This is sentence synchronization, not phoneme-level lip sync or claimed word-perfect alignment. Real audio playback time is visible in the voice status. If local synthesis fails, browser English TTS is tried; if no voice exists, dialogue and subtitles remain usable and the status explains the limitation.

Audio clips are cached under `data/voice-cache` (or next to a custom tutor database); the cache is limited to 120 files. No microphone recording is used.

## Actual gameplay analysis

`tutor_service.py` runs a **FastAPI** application via Uvicorn on a private random loopback port. The existing local host exposes same-origin `/api/tutor` and `/api/speech` bridges. No external account or AI service is required.

The mission system sends mission-open events, evidence/option changes, network switches, timeline actions, shields/interceptions and resets. The existing grading endpoint records the actual submission and its server-calculated score. Progress responses use a fresh server database snapshot; browser-supplied XP/score cannot manufacture success.

`assets/tutor-lessons.json` contains the seven lessons, risks, questions and next steps. State analysis replays the recovery timeline including rewind, evaluates actual arena waves, checks measured DNA skills and evaluates evidence/control choices. A SQLite event log stores state and feedback, with independent agent/demo profiles and hint escalation within the current attempt. These are transparent rules, **not a pretend generative AI**. The UI identifies the mode.

If FastAPI cannot be reached, the browser uses the same lesson/topic catalog through `src/tutor-rules.js`. Gameplay remains functional. Browser fallback events are not presented as server-persisted events.

## 3D and performance

The original rounded model is authored procedurally in `src/companion.js`: curved beveled ears, white-purple shell, dark face screen, cyan eyes, thruster, articulated arms, collar and ring. It uses no downloaded third-party robot model and needs no Blender. Its geometry totals **8,274 triangles / 39 meshes**, including the normally hidden scanner and hologram. Shared materials/geometries avoid textures or a separate character loader.

Existing collision-aware follow navigation is retained across streets, bridges, teleports and interiors. Hover, blink, head tilt, eye/brow expressions, mouth, arms and core react to dialogue. Scan/hologram effects respond to tutor events and speech. Low graphics hides the scan cone; no new dynamic lights, full-screen effects or per-frame network calls are added. Rendering/input do not wait for tutor or speech requests. Performance depends on the laptop/GPU and viewport; a Core i5 class CPU alone does not guarantee a specific FPS.

## Setup and validation

Dependencies are pinned in `requirements.txt` and installed in the existing sibling `CyberQuest/.venv`. The launcher installs missing FastAPI/Uvicorn dependencies, logs installation errors and restarts an older Part 1/2 host before opening the same city URL.

```powershell
& '../CyberQuest/.venv/Scripts/python.exe' -m unittest discover -s tests -p 'test_*.py' -v
node --no-warnings --loader ./tests/three-loader.mjs --test tests/city.test.js tests/player.test.js tests/tutor.test.js
```

Python tests also use `httpx` with FastAPI TestClient (`pip install httpx` for developer checks). Tests cover all seven feedback paths, changed policies, progressively deeper hints, resets, profile isolation, persisted event state, rewind/wave/DNA analysis, invalid requests, server-trusted scores/progress, the real HTTP-to-FastAPI bridge and actual local WAV generation. Node tests cover fallback behavior, geometry/expressions and the existing movement/camera/collision/navigation systems. Browser checks exercise F, mission mistake explanations, voice playback, service-outage fallback and all seven original building/mission paths.
