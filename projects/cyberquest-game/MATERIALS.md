# CyberQuest-Game — жиналған материалдар (2026-11-14)

**Платформа:** Babylon.js 9 + Havok физика + Vite + TypeScript (веб, локалды). **Blender 4.5 LTS:** `D:\Blender\blender.exe`.

| Папка | Мазмұны |
|---|---|
| `public/models/` | Draco-сыз GLB: KAI, AIKO, REN, YUNA, MASK, 6 азамат, қару, дрон, мех, көліктер, қала (cyberpunk-city), гараж, метро, сауда орталығы, шеберхана, мұнара |
| `public/data/` | collision JSON, қала навигациясы, manifest (bone map, масштаб) |
| `public/audio/` | 5 авторлық саундтрек WAV |
| `reference/` | дизайн v5 (7 тақта), ойын жолы, ескі промпттар, миссиялар JSON, кейіпкер дизайндары, лицензиялар |
| `source-blender/` | .blend файлдар мен Blender скрипттері (1.3 ГБ) |
| `tools/` | prepare-models.mjs (Draco ашу), bones.mjs (қаңқа тізімі) |
| `src/` | бастапқы Babylon кодының негізі (input); ойын коды әлі жазылған жоқ |

Анимация: тек MASK (Idle/Walk/Run/Threat/Hit) және YUNA-да дайын клип бар; KAI/AIKO/REN үшін жүру, секіру, тұру анимациясын жаңадан жасау керек.
