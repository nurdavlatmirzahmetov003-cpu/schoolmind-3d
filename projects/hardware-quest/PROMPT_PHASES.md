# TECHNO-ACADEMY 3D: HARDWARE QUEST — Phased Master Prompt

> **Target Topic:** Компьютердің құрылғылары (Computer Hardware & Devices)  
> **Target Audience:** 7th–8th Grade Informatics Students (12–15 years old), **100% Kazakh-language UI**  
> **Core Directive:** Build a brand-new, ultra-modern, tactile hardware-engineering web experience completely distinct in layout, palette, and mechanics from the dark-purple Monopoly-board reference (`Бит-Квест`), combining **downloaded real hardware photographs**, **emojis**, **interactive 3D characters**, **4 themed hardware worlds**, **25+ gamification mechanics**, **procedural + curated quests**, **varied chests & traps**, **synthesized Web Audio effects**, **certificates**, **shop & discounts**, and **10 original signature features/services**.

---

## 0. DOMAIN & LEARNING SPECIFICATIONS

- **Subject:** Информатика (Computer Science / Hardware)
- **Topic:** Компьютердің құрылғылары (Input, Output, Processing, Memory, Storage, Peripherals, Graphics, Networking & Diagnostics)
- **6 Core Subtopics (Knowledge Pillars):**
  1. **Орталық процессор және аналық тақша** (CPU, Clock/Cores, Socket, Motherboard, Chipset, Cooling, PSU)
  2. **Ішкі және сыртқы жады** (RAM, ROM/BIOS, Cache, HDD vs SSD NVMe, Flash drives)
  3. **Енгізу құрылғылары** (Keyboard, Mouse, Scanner, Microphone, Webcam, Touchpad/Graphics Tablet)
  4. **Шығару құрылғылары** (Monitor/Refresh Rate/Resolution, Laser/Inkjet/3D Printer, Speakers, Projector)
  5. **Графика, желі және интерфейстер** (GPU/VRAM, Network Card/Wi-Fi Router, USB-C, HDMI, DisplayPort, PCIe, Audio Jack)
  6. **Компьютерді құрастыру және ақауларды диагностикалау** (Compatibility, Bottlenecks, Wattage, Thermal Throttling, POST Beep Codes, Troubleshooting)
- **Measurable Learning Outcome:** Students identify real hardware devices from photographs, classify Input/Output/Memory/Processing roles, match ports and specs, assemble a virtual PC safely, and diagnose faults with **≥ 80% accuracy**.
- **Antagonist:** **ТЕРМО-ҚҰРТ (OVERHEAT-WORM)** — a thermal-glitch malware sabotaging the Mega-Supercomputer of Techno-Academy.
- **Mentor Character:** **Профессор Кремний** — an eccentric hardware engineer with 3-tier adaptive help (💡 Hint → 🧮 Step-by-Step Analysis → ✅ Show Solution).

---

## PHASE 1 — Visual Identity, Architecture & Asset Acquisition (Distinct Modern Aesthetic)

1. **Anti-Similarity Visual Guarantee:**
   - **DO NOT** copy the dark purple night palette (`#0c0a26`), square 28-tile Monopoly loop, or top-only layout of `Бит-Квест`.
   - Use an **Aerospace Titanium & Precision Blueprint Bento Studio** aesthetic:
     - Crisp light-ceramic engineering canvas (`#f1f5f9` / `#ffffff`) with subtle millimeter blueprint gridlines, frosted glass panels, deep graphite ink (`#0f172a`), electric cobalt (`#0284c7`), silicon emerald (`#10b981`), copper-gold (`#f59e0b`), and thermal coral (`#f43f5e`).
     - Dynamic atmospheric accents that morph per selected **Hardware World** (System Core Blue, Memory Violet-Teal, Peripherals Amber-Mint, GPU Neon-Slate).
     - **Adaptive Command Sidebar** on desktop + **Floating Pill Dock** on mobile (`375px+`), zero horizontal scroll.
     - **Fonts with full Kazakh glyph support (`Ә Ғ Қ Ң Ө Ұ Ү Һ І`):** `Exo 2` (display), `Nunito` (body), `Roboto Mono` (technical specs/codes), with `'Segoe UI', Arial, sans-serif` fallbacks.
2. **Real Hardware Photo Downloading (Internet Acquisition):**
   - Download **16+ verified, real-world photographs** of hardware devices from Wikimedia Commons (free/CC licenses) into `assets/photos/`, plus record attributions in `assets/PHOTO_CREDITS.txt`.
   - Required photos: CPU, Motherboard, RAM sticks, Graphics Card (GPU), NVMe/SATA SSD, HDD, Power Supply (PSU), CPU Cooler/Fan, Keyboard, Mouse, Monitor, Printer, Scanner/Webcam, Wi-Fi Router/NIC, PC Case Interior, USB Flash Drive.
   - Pair every real photo seamlessly with expressive emojis, rarity badges, and interactive hover/X-ray overlays.

---

## PHASE 2 — 3D Characters, 4 Worlds & Branching Expedition Map

1. **8 Playable 3D Hardware Characters (Pure CSS 3D / Multi-layer Interactive Avatars):**
   - Each character features a rotatable/hover-responsive **3D chassis** (front/depth/visor/antenna/legs + animated floating/breathing motion) and visible **equipped cosmetic accessories** (🎧 Headphones, 👓 Cyber-Glasses, 👑 Gold Crown, 🧢 Tech Cap, 🎓 Master Cap).
   - Examples: *Кремний-Bot*, *Пиксель-X*, *Винт-Pro*, *Турбо-Кулер*, *Неон-Тек*, *Сервер-Титан*, *Матрица-S*, plus secret *Алтын Процессор* (unlocked via hidden microchip hunt).
   - Unique gameplay perks per character (+15% XP, +20% Coins, +1 Shield, +10s Timer, Shop Discount, Faster Overclock Combo, etc.).
2. **4 Distinct Unlockable Worlds:**
   - **1-Әлем: Жүйелік Блок Зауыты** (CPU, Motherboard, PSU, Cooling)
   - **2-Әлем: Жады Қоймасы** (RAM, ROM, SSD, HDD, Flash)
   - **3-Әлем: Порттар Архипелагы** (Input & Output Peripherals)
   - **4-Әлем: Графика және Желі Шыңы** (GPU, Routers, Interfaces, Diagnostics)
3. **3D Branching Expedition Board (Not Monopoly!):**
   - An interactive CSS-3D isometric **Circuit-Board Expedition Path** with **risk/reward forks** (Safe Data Bus vs Overclock Shortcut with double chests and traps), glowing data traces, animated 3D hardware monuments, and a dice/energy movement mechanic where the player's 3D robot hops along circuit pads!

---

## PHASE 3 — Varied Treasure Chests, Dynamic Traps & 25+ Gamification Elements

1. **4 Distinct Treasure Chest Types (Interactive 3D Lid-Open + Particle Loot):**
   - 🪵 **Қола Жәшік (Bronze Crate):** Coins, energy, common hardware cards.
   - 🧰 **Күміс Контейнер (Silver Tech-Vault):** Rare cards, tools, −20%/−30% coupons.
   - 👑 **Алтын Сервер-Сандығы (Gold Server Chest):** Legendary toys, big XP, Quantum Chips, rare evidence.
   - ☣️ **Мимик-Сандық (Glitch Mimic Chest):** High-stakes mystery chest — 50% mega jackpot, 50% surprise ambush trap!
2. **4 Distinct Hardware Traps (Interactive Escape Mini-Challenges):**
   - 🔥 **Термалдық Тұзақ (Overheat Trap):** Temperature climbs rapidly to 100°C; solve a cooling/hardware question in 15s to vent heat!
   - ⚡ **Қысқа Тұйықталу (Short-Circuit Trap):** Cut/select the safe voltage rail using binary/hardware knowledge before sparks fly.
   - 🕸️ **Брандмауэр Құлыпы (Firewall Lockout):** Escape via a quick hardware cipher or expend a 🗝️ Master Keycard.
   - 🧲 **Магниттік Вирус (Data-Corruption Trap):** Protects against coin/card loss via 🛡️ Antivirus Shield or fast diagnosis.
3. **25+ Gamification Elements Integrated End-to-End:**
   - XP & 12 Kazakh Engineering Ranks, Dual Currency (🪙 Silicon Coins + 💎 Quantum Chips), Energy Cells (🔋), Lives (❤️), Overclock Combos (🔥 ×2..×5), 7-Day Daily Streak Calendar, 32 Tiered Achievements, Daily & Weekly Quests, Story Campaign Chapters, 8 Secret Hidden Microchips, Detective Evidence Cork Board (8 clues), 16-Card Real Photo Hardware Atlas, 12 Collectible Toys (4 rarities), Fortune Turbine Wheel, Shop with −50% Daily Flash Deal + Coupons + Level-based VIP Discounts, Upgradeable Backpack with fly-to-bag animations, Stars (0–3★), 80% Learning Mastery Bar, Mistake Review Breakdown, Certificates Gallery + Fireworks, Leaderboard (XP, Build Speed, Arcade, Accuracy), Demo/Teacher Mode with live answer badges.

---

## PHASE 4 — 8 Exciting Gamified Play Modes

1. **🔍 Фото-Сканер (Photo X-Ray Quiz):** Real hardware photo progressively unblurs/scans; identify the device, category, and purpose (with specific misconception explanations for every wrong choice).
2. **🧩 Жүйелік Блокты Құрастыр (Interactive PC Slot Builder):** Tap real hardware photos into the Motherboard & Chassis blueprint slots in proper installation sequence.
3. **🔌 Порттар мен Кабельдер (Wire & Connector Match):** Connect real peripherals/connectors (HDMI, USB-C, RJ-45, M.2, SATA, Jack 3.5) to ports with glowing animated cables.
4. **🗂️ Конвейер Сұрыптаушысы (4-Bin Factory Sorter):** Sort real hardware photos rolling along a live animated conveyor belt into *Енгізу*, *Шығару*, *Өңдеу*, and *Жады*.
5. **🏎️ Деректер Тасжолы Жарысы (System Bus Race vs 3D Rivals):** Pick Easy/Medium/Hard 3D robot rivals and race to 100% bandwidth by answering fast!
6. **☄️ Брандмауэр Қорғанысы (Hardware Defense Arcade):** Shoot down incoming thermal bugs matching the target hardware specification using a laser cannon.
7. **🃏 3D Жады Карталары (Photo ↔ Spec Memory Match):** Flip 3D cards pairing real hardware photos with their exact Kazakh technical specifications.
8. **☠️ ТЕРМО-ҚҰРТ Боссымен Шайқас (3-Phase Boss Battle):** Multi-phase battle combining visual diagnosis, port/spec typing, critical speed-hits, laser beams, and mistake logs.

---

## PHASE 5 — Author's TOP 10 Signature Elements & Services

1. **🖥️ Live PC Builder & Wattage/Bottleneck Sandbox:** Assemble real CPU + RAM + GPU + SSD + PSU photos and see live Watts, FPS estimate, Temperature, and Bottleneck alerts.
2. **🩺 "Компьютер Дәрігері" Repair Clinic Service:** Diagnose realistic student/office PC failures ("Қара экран", "3 рет дыбыс", "Өте баяу жүктелу"), inspect hardware photos, replace the faulty part, and earn fees.
3. **💼 Тапсырыстар Биржасы (PC Configurator Contract Board):** Fulfill client build requests (Gamer, Designer, Office) within a strict coin/budget limit.
4. **🎰 Промокод Терминалы (Secret Promo-Code Vault):** Redeem secret hardware promo codes hidden across the Encyclopedia and Clues for bonus coins, coupons, and items.
5. **⚔️ Құрылғылар Жекпе-Жегі (Hardware Top-Trumps Stat Duel):** 1v1 card stat duel comparing real devices across Speed, Capacity, Power, and Value.
6. **🔬 Аналық Тақша Рентген-Лупасы (Interactive Motherboard Hotspot X-Ray):** Click glowing pins on a real motherboard/PC interior photo to inspect CPU socket, RAM DIMM, PCIe, CMOS battery, VRM, and SATA ports live.
7. **⚖️ Жылдамдық Таразысы (Live Boot/Load Simulator):** Real-time visual race comparing HDD vs SATA SSD vs NVMe SSD and 4GB vs 16GB RAM multitasking.
8. **👥 Сыныптық Жекпе-Жек (2-Player Classroom Pass-and-Play Buzzer):** Local 2-player buzzer duel on one screen for classroom competitions!
9. **📊 Дағдылар Радары & Ақылды Жаттығу (SVG 6-Axis Skill Radar + Weak-Spot Drill):** Tracks mastery across all 6 hardware pillars and launches targeted practice on the student's weakest skill.
10. **🌟 Тікелей 3D Фото-Атлас + PDF-Дайын Мақтау Қағаздары (Interactive Real-Photo Encyclopedia & Printable Ceremonial Certificates):** Rich hardware atlas with search/filter + ceremonial certificates with Kazakh dates, stamps, and confetti.

---

## PHASE 6 — Audio Synthesis, Particle Effects & Responsive UX

- **Web Audio API Synthesizer (`audio-fx.js`):** Zero external audio dependencies; tactile mechanical key clicks, coin chimes, chest creak + sparkle, laser zap, short-circuit buzz, overheat siren, fan hum, level-up fanfare.
- **Canvas Particle System:** Directional bursts, confetti rains, firework launchers, floating `+XP` / `+Coins` popups, screen shake on traps/damage.
- **Accessibility & Google Sites / Local Ready:** Pure vanilla HTML/CSS/JS, `localStorage` with in-memory fallback, zero `alert`/`confirm`/`prompt`, `prefers-reduced-motion` support, full keyboard + mobile touch ergonomics.

---

## PHASE 7 — Automated Verification & Classroom Readiness

- Validate all downloaded hardware photographs (`> 0 bytes`, real raster formats, zero broken `<img>` tags).
- Run headless browser verification (desktop `1440x900` + mobile `390x844`) checking: zero console/page errors, Kazakh font rendering, every tab & modal, Demo/Teacher mode, all 8 game modes, shop/coupons/chests/traps, and TOP 10 services.
