# CyberQuest: ZERO DAY — portable development copy

Read ../START_HERE_KK.md for transfer and setup instructions.
Run START_CYBERQUEST.bat with Windows x64 and Python 3.10 x64 installed.
The launcher creates a new .venv on this computer using the bundled wheelhouse,
then opens http://127.0.0.1:8765/. Do not open index.html directly.

All Python backend code is included, including backend_legacy/database and
backend_legacy/game. No adjacent old CyberQuest directory is required.
All runtime Three.js files, models, textures, collision data and audio are local.
README_HISTORY.md and the integration reports describe earlier development;
their old computer paths and historical feature claims are not setup instructions.

Development: edit src/, server.py, tutor_service.py, assets/ and style.css here.
Stop and restart the server after Python changes; reload the browser after JS edits.
Python tests: .venv\Scripts\python.exe -m unittest discover -s tests
JavaScript tests (Node.js needed only for development): npm test
The current runtime character is Ada Wong. RosaLab is an unapproved separate draft.


## Open publication limits

The Standard-licensed character and Ada model are omitted from this public source edition. They are retained in the owner's encrypted original backup. The current Ada-specific runtime/tests require these assets and are not claimed to pass in the public edition. Nova (CC0), passenger cars and city (CC BY 4.0), and Nexo (CC BY 4.0) retain their original notices in THIRD_PARTY.json and CHARACTER_CREDITS.md. Historical source filenames and credits do not extend the MIT code license to upstream assets.
