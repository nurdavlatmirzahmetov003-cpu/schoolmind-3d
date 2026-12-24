# QalamFlow • iPhone Safari

Buildless HTML/CSS/JavaScript күнделік. Негізгі нұсқаулық: `../README.md`.

- `node --test tests/core.test.mjs` — қауіпсіз сақтау және core logic.
- `node tools/serve.mjs` — localhost preview, 4173 порт.
- `dist/` — жарияланатын файлдар; серверге журнал деректері жіберілмейді.
- Local Nunito Sans, original SVG, offline service worker.
- JSON export/import форматы SwiftUI iOS жобасымен үйлеседі.
- Safari фондық notification жоқ; еске салу Calendar `.ics` арқылы экспортталады.

Private HTTPS hosting: (private demo)
Сайт иесінің ChatGPT аккаунты қажет. Алғаш жүктеу/авторизация интернетпен жасалады.

IndexedDB-дегі vault PBKDF2-SHA256 210000 + AES-256-GCM. Кілт тек жедел жадта, пароль сақталмайды. Құпиясөзді қалпына келтіру жоқ. Браузер дерегін тазалау жазбаны жояды; сақтық JSON экспортын жасаңыз. Экспорт ашық мәтін.

Браузер тесттері QA аккаунттарын тек жергілікті оқшау Playwright profile-да жасайды; олар deploy архивіне кірмейді. Физикалық iPhone Safari бұл ортада тексерілген жоқ.
