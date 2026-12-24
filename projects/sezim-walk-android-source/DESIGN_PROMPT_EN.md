# SEZIM AI — Mockup-to-Site Build Prompt (block by block)

> Source of truth: the 68 mockups in `design/` (1586×992 each). The site must look like these images — layout, spacing, colours, typography, character art — and then come **alive** (3D, motion, sound, real data).
> **No cropped images from the mockups.** Every object (robots, crystals, gift, gamepad, lotus, island…) is rebuilt as a real-time **3D model in React Three Fiber**, styled to match the mockup render.
> Work **one block at a time**. A block = one mockup screen (or one shared foundation). After each block: compare with the mockup, fix, then ask the owner in Kazakh «N-блок бітті. Келесіге өтейін бе?».

---

## How every block is built (fixed procedure)

1. **Read the mockup** at full size. Write down: every text string (exact Kazakh/English as in the image), every component, sizes, spacing, colours, icon set, states.
2. **Inventory the 3D objects** in that screen. Reuse from the 3D library (Block 0) or add a new model to it.
3. **Build the layout** in React + Tailwind at the mockup's proportions (design width 1586px; content area starts at x≈297 when the sidebar is shown). Use real text, real buttons, real inputs — never a picture of UI.
4. **Bring it to life**: idle animations (float, breathe, blink, bob), hover/press micro-interactions, entrance choreography (stagger 60–90 ms), sound + haptics, robot reactions (look at cursor, wave, talk with lip-sync).
5. **Wire real behaviour**: data from the store / server, Gemini AI where relevant (10-key rotation already in the server), safety filter for any free text.
6. **Responsive**: desktop 1586×992 must match the mockup; tablet 820 px and phone 375 px get a faithful re-flow (same components, stacked).
7. **QA**: side-by-side screenshot vs mockup at 1586×992; no horizontal scroll at 375 px; no console errors; 60 fps idle.
8. **Ask** to continue.

---

## Global visual rules (from all mockups)
- Background: very light sky → lavender (`#F3F0FF → #E7F0FF → #DCEBFF`), soft white clouds in hero areas, faint curved white light-lines.
- Sidebar (desktop, x 0–265): no card; logo 64px rounded-square gradient (violet→blue→pink) + white heart with smile + sparkle; «SEZIM AI» 30px black. Items 17–18px: Басты бет · Эмоция сканері · AI Assistants · EQ ойындар · My Pet · Бірге · Күнделік · Smart Learning · Баптау. Active item = lavender pill `#E6E0FF→#DDE6FF`, text/icon `#5B3FE3`. Icons: thin outline (1.8 stroke).
- Top-right: bell with pink dot · thin divider · round avatar (illustrated girl) · name · chevron.
- Page title: 56–60px heavy (Nunito 900), optional «ДЕМО» lavender pill.
- Cards: white glass, radius 32–36, 1.5px white border, soft violet shadow.
- Primary button: violet gradient `#7E62FF → #5A3EE3`, white text, pill or 18px radius, chevron `›`.
- Secondary: white with 1.5px violet border, violet text.
- Fonts: Nunito (display) + Onest (text) — both verified for Kazakh letters.

## 3D look rules
- Physically based "toy" materials: glossy white-lavender plastic (clearcoat), deep violet glass visor, emissive cyan eyes, mint glossy heart, pink glossy antenna ball, violet rubber hands/feet.
- Crystals: faceted gems (flat-shaded, iridescent), each with a face drawn on the front.
- Lighting: soft studio (key from top-left, cool fill, pink rim), local light-formers (no HDR downloads), soft contact shadows.
- One shared WebGL canvas per page using drei `<View>` slots (many 3D spots, one context); pause when off-screen; SVG fallback when WebGL is missing.

---

## Blocks

### Foundation
| # | Block | Mockup(s) | Output |
|---|---|---|---|
| 0 | **3D library + master robot** | all | `three/library/*`: Robot «Orbit» rebuilt to match the mockups (helmet head, large violet visor, eyes: pill ovals ⟷ ^^ arcs, small smile, headphone ears with cyan ring, curved antenna + pink ball, white body with lavender collar, mint heart, chunky arms with violet mitten hands, short legs with violet shoes). Poses: stand-wave, thumbs-up, hold-clipboard, sit, meditate, read-book, run. Props: 8 emotion gems, star badge, coin, flame, gift, gamepad, lotus, headphones, breath orb, quote bubble, cloud, floating island (lavender rock + grass + sprouts), orbit ring, clipboard-EKG, hologram crystal pedestal. Shared `<View>` canvas. A showcase page to review every model. |

### Entry
| # | Block | Mockup | Notes |
|---|---|---|---|
| 1 | Welcome / landing | `00-entry-01-welcome` | Top nav (logo · Мүмкіндіктер · Қауіпсіздік · Кіру). Headline «Сезіміңді таны — / әлеміңді түсін» (2nd line violet→blue gradient). Sub «Эмоцияңды түсін. Өзіңмен бірге өс.» Buttons Бастау / Демо режим. Right: 3D floating island with robot waving, 3 gems orbiting on a glowing ring, clouds. Bottom 4 feature cards (clipboard-EKG, assistant head, kitten, gamepad 3D icons). |
| 2 | Sign-in | `00-entry-02-sign-in` | Glass form «Қош келдің!»: email, password (show/hide), «Құпиясөзді ұмыттың ба?», Кіру, Демо режим, Тіркелу. Right: large robot waving + floating calm gem + sparkles + soft arc. Real local accounts (hashed password) + registration flow. |
| 3 | Demo mode | (uses 1–2 styles) | Demo picker (age 7–12 / 13–17 / 18+), seeded data, «ДЕМО» badges everywhere, one-click role switch (student / parent / teacher). |

### Home
| 4 | Dashboard | `00-entry-03-dashboard` | Hero «Бүгін көңіл күйің қалай?» + robot waving; 8 gems row; level card (star badge, XP bar, streak flame, coins); 3 tiles (crystal / three bot heads / sitting robot). |
| 5 | Daily challenges | `00-home-01-challenges` | «Күндік тапсырмалар», date pill, «1 / 3 орындалды» hero + robot with clipboard, 3 task rows (gem / gamepad / lotus), reward card (gift, progress, XP, coins). |
| 6 | Recommendations | `00-home-02-recommendations` | «Саған ұсыныс» hero (emotion chip + robot), rows: music player (headphones), breathing (orb), quote (bubble), rest (cloud). |

### Emotion Scanner
| 7 | Text | `01-scanner-01-text` | Tabs Мәтін/Дауыс/Бет, textarea 0/300, «Талдау», robot holding a crystal over a hologram pedestal, «Мәтінді өзің басқарасың». |
| 8 | Voice | `01-scanner-02-voice` | Real mic + waveform + transcript + tone analysis. |
| 9 | Face | `01-scanner-03-face` | Live camera with landmark mesh, on-device face model + Gemini. |
| 10 | Camera consent | `01-scanner-05-camera-consent` | Consent screen exactly as mockup. |
| 11 | Result | `01-scanner-04-result` | Fused result, crystal, recommendations, save to diary. |

### AI Assistants
| 12 | Directory | `02-ai-assistants-01-directory` | Study Bot / Pulse Bot / Heart Bot 3D cards. |
| 13 | Study chat | `02-ai-assistants-02-study-chat` | |
| 14 | Pulse chat | `02-ai-assistants-03-pulse-chat` | |
| 15 | Heart chat | `02-ai-assistants-04-heart-chat` | |
| 16 | Support state (crisis) | `02-ai-assistants-05-support-state` | Safety protocol UI (150/111/112, parent/teacher alert). |

### My Pet
| 17 | Room | `03-my-pet-01-room` | 18 | Shop | `03-my-pet-02-shop` | 19 | Evolution | `03-my-pet-03-evolution` |
| 20 | Helpers (Orbit, Milo, Atlas, Ember, Nova) | `03-my-pet-04-helpers` | 21 | Feed | `03-my-pet-05-feed` | 22 | Play | `03-my-pet-06-play` |
| 23 | Sleep | `03-my-pet-07-sleep` | | | | | |

### Together (Бірге)
| 24 Pairing `04-together-01` | 25 Shared space `04-together-02` | 26 Chat `04-together-03` | 27 Conversation `04-together-04` |
| 28 Co-op lobby `04-together-05` | 29 Shared pet `04-together-06` | 30 Mood jar `04-together-07` | 31 Shared time `04-together-08` |

### Diary · Calm · Learning · Achievements
| 32 Calendar `05-diary-01` | 33 Entry `05-diary-02` | 34 Analytics `05-diary-03` |
| 35 Breathing `06-calm-01` | 36 Grounding `06-calm-02` | 37 Mood re-check `06-calm-03` |
| 38 Catalog `07-learning-01` | 39 Lesson `07-learning-02` | 40 Quiz `07-learning-03` | 41 Join class `07-learning-04` |
| 42 Badges `08-achievements-01` | 43 Certificate `08-achievements-02` | 44 Bonus card `08-achievements-03` | 45 Demo receipt `08-achievements-04` |

### Parent · Teacher · Settings
| 46 Parent cabinet `09-parent-01` | 47 Approval `09-parent-02` |
| 48 Class Pulse `10-teacher-01` | 49 Class management `10-teacher-02` | 50 Assign task `10-teacher-03` |
| 51 Settings `11-settings-01` | 52 Data & AI (10 keys) `11-settings-02` |

### EQ Games
| 53 World map `12-eq-games-00` | 54 Escape room `-01` | 55 Emotion world `-02` | 56 Empathy quest `-03` | 57 Emotion detective `-04` |
| 58 AI role play `-05` | 59 EmoBot builder `-06` | 60 Emotion mixer `-07` | 61 Perspective switch `-08` | 62 Tone transformer `-09` |
| 63 Future choices `-10` | 64 Mystery box `-11` | 65 Team empathy `-12` | 66 Emotion garden `-13` | 67 Emotion pairs `-14` |
| 68 Unity adventure `-15` | 69 Victory `-16` | | | |

### Release
| 70 | Mobile pass (all pages), PWA, Android APK, GitHub, deploy |

---

## Definition of done for every block
- Desktop screenshot at 1586×992 is visually the same composition as the mockup (positions within ~2%, same texts, same colours).
- All 3D objects are live models (not images), animated, and react to the user.
- All buttons/inputs work with real data; AI calls use the key pool; free text passes the safety filter.
- Phone 375 px: no horizontal scroll, readable, same components stacked.
- No console errors.

## Notes
- Existing code (store, server, safety, games logic, Gemini key rotation) is reused; only presentation is rebuilt per block.
- Temporary crops currently in `public/art/` are removed as each block replaces them with 3D models.
