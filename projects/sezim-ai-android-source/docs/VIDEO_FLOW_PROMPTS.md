# SEZIM AI — 2 минут 10 секундтық видео: Google Flow-ға арналған толық промпттар

**Формат:** 13 сахна × 10 секунд = **2:10**, 16:9.
**Құрылымы (сен айтқандай):**

| Сахналар | Мазмұны |
|---|---|
| 1–3 | **1-кейс** «Сынып чатындағы мазақ». Мәселе (3 сахна) |
| 4–6 | **2-кейс** «Емтихан алдындағы үрей». Мәселе (3 сахна) |
| 7–9 | **1-кейсті** SEZIM AI арқылы шешу (3 сахна) |
| 10–12 | **2-кейсті** SEZIM AI арқылы шешу (3 сахна) |
| 13 | Қоштасу: «Оқушының қауіпсіздігі мен көңіл күйі әрдайым бірінші орында! Қосымшаны қолданып көр» |

> Егер кейс бойынша «мәселе → шешім» қатарынан көрсеткің келсе, сахналардың ретін 1-2-3 → 7-8-9 → 4-5-6 → 10-11-12 → 13 деп ауыстыр. Промпттарды өзгертудің қажеті жоқ.

---

## 0. Генерацияға дейін: 5 маңызды ереже

1. **Кейіпкерлер бірдей көрінсін.** Flow бір сахнадан екіншісіне кейіпкерді өзі есте сақтамайды. Алдымен §2-дегі *character sheet* суреттерін жаса. Содан кейін оларды әр сахнада **Ingredients to Video** (немесе **Frames to Video**) ретінде қос. Әр промптта кейіпкер сипаттамасы (CHARACTER BIBLE) қайталанады.
2. **Қазақша мәтін мен интерфейс кадрда дұрыс шықпайды.** AI видео әріптерді бұрмалайды. Сондықтан промптта «no readable text» деп жазылған. Қосымшаның нақты экранын `docs/video-assets/` ішіндегі скриншоттардан (немесе экран жазбасынан) монтажда қой. Бұл — мобильді 390×844 скриншоттар.
3. **Дауысты бөлек жаз.** Диалог пен қазақша дикторлық мәтін Flow-да сенімсіз шығады. Сахналарды дыбыссыз (тек ambient) жасап, VO-ны (§4) өзің оқы немесе сайттың TTS-імен жаз.
4. **Клип ұзындығы.** Flow көбіне ~8 секундтық клип береді. 10 с шықпаса, 8 с жасап соңғы кадрын **Extend** жаса, не монтажта 1–2 с баяулат. Әр сахнаның соңғы кадрының сипаттамасы (END FRAME) келесі сахнамен жалғасу үшін жазылған.
5. **Жасөспірімдер қауіпсіз көрсетілсін.** Қорлау, зорлық, қорқытатын сахналар жоқ: тек шынайы психологиялық эпизодтар бар. Ересектердің барлығы мейірімді. Бұл — жобаның қауіпсіздік қағидасына сай.

---

## 1. GLOBAL блоктар (әр промптқа қоса қойылады)

### GLOBAL STYLE
```
Ultra-realistic cinematic live-action footage, 16:9, 24 fps, shot on a full-frame cinema camera with a 35mm lens, shallow depth of field, natural soft daylight through large windows, subtle film grain, gentle color grade with soft lavender and turquoise accents, warm authentic modern school in Kazakhstan. Teenagers aged 14-15 act naturally, documentary-realistic, subtle emotions, no exaggerated acting. Smooth professional camera movement. No readable text anywhere in frame (signs, books, screens show only soft abstract shapes and color).
```

### CHARACTER BIBLE
```
DANA: 15-year-old Kazakh girl, long dark hair in a low ponytail, pale-blue hoodie, white sneakers, lavender school backpack, small silver earrings.
ERLAN: 15-year-old Kazakh boy, short black hair, red-and-white school bomber jacket, white sneakers, energetic and playful, jokes without thinking.
MIRAS: 14-year-old Kazakh boy, round glasses, neat hair, grey knit cardigan over a white shirt, slightly thin, shy and perfectionist.
MS. AIGUL: calm, kind teacher around 35, beige blazer, dark hair in a bun, warm voice and gentle smile.
MIRAS'S MOTHER: warm woman around 40, light-green cardigan, tired but caring eyes.
AIDA: the app's friendly 3D robot mascot: glossy white-and-lavender capsule body, round dark visor face with soft glowing turquoise eyes, a small pink heart glowing on its chest. AIDA exists ONLY as a 3D animation on phone or tablet screens or as a small soft hologram, never as a life-size robot in the real world.
```

### NEGATIVE
```
No text, no letters, no subtitles, no logos, no watermarks, no distorted hands or faces, no extra fingers, no violence, no shouting, no fighting, no cartoon style, no overacting, no flickering, no morphing faces.
```

---

## 2. Алдымен кейіпкер референс суреттері (Flow / Whisk / Imagen)

Төмендегілерді бір-бірден жаса. Сосын сахналарда референс ретінде пайдалан.

### 2.1 Дана
```
Generate EXACTLY ONE ultra-realistic character reference sheet, 16:9, clean light-grey studio background.
Subject: DANA, a 15-year-old Kazakh girl, long dark hair in a low ponytail, pale-blue hoodie, white sneakers, lavender school backpack, small silver earrings.
Layout: three views side by side (front full body, side full body, close-up portrait with a gentle shy smile), identical face and clothes in all three.
Style: natural soft studio light, photorealistic skin texture, calm expression, no text, no props except the backpack.
```

### 2.2 Ерлан
```
Generate EXACTLY ONE ultra-realistic character reference sheet, 16:9, clean light-grey studio background.
Subject: ERLAN, a 15-year-old Kazakh boy, short black hair, red-and-white school bomber jacket, white sneakers, playful confident look.
Layout: front full body, side full body, close-up portrait with a cheeky half-smile, identical face and clothes in all three.
Style: natural soft studio light, photorealistic, no text.
```

### 2.3 Мирас
```
Generate EXACTLY ONE ultra-realistic character reference sheet, 16:9, clean light-grey studio background.
Subject: MIRAS, a 14-year-old Kazakh boy, round glasses, neat hair, grey knit cardigan over a white shirt, slightly thin, shy thoughtful expression.
Layout: front full body, side full body, close-up portrait, identical face and clothes in all three.
Style: natural soft studio light, photorealistic, no text.
```

### 2.4 Айгүл апай және Мирастың анасы
```
Generate EXACTLY ONE ultra-realistic character reference image, 16:9, clean light background, two adults side by side.
Left: MS. AIGUL, a kind teacher around 35, beige blazer, dark hair in a bun, warm gentle smile.
Right: MIRAS'S MOTHER, a caring woman around 40, light-green cardigan, tired but warm eyes.
Style: natural soft light, photorealistic, half-body portraits, no text.
```

### 2.5 Айда (қосымшаның роботы)
```
Generate EXACTLY ONE premium 3D character reference render, 16:9, soft white-to-lavender gradient background.
Subject: AIDA, a friendly AI robot mascot: glossy white-and-lavender capsule-shaped body, round dark visor face with soft glowing turquoise eyes, a small glowing pink heart on the chest, tiny rounded arms, cute and trustworthy.
Layout: front view large in the center, small side view and three-quarter view at the bottom.
Style: Pixar-quality 3D, soft studio lighting, subtle glow, no text, no logos.
```

### 2.6 Телефондағы SEZIM AI (кадрдағы экран үшін)
```
Generate EXACTLY ONE photorealistic close-up of a modern smartphone held by a teenager's hand, 16:9, shallow depth of field, soft classroom light behind.
The phone screen shows a clean lavender-and-turquoise app interface with a friendly white robot character and colorful emotion icons, with only abstract shapes instead of readable text.
Style: premium cinematic product photography, no text, no logos.
```

---

## 3. 13 сахнаның промпттары

> Әр сахнада: **FLOW PROMPT** (көшіріп қой), **REFERENCE** (қоса жүктейтін суреттер), **VO** (дауыстап оқитын мәтін), **ON-SCREEN** (монтажда қосатын мәтін), **END FRAME**.
> Әр FLOW PROMPT ішінде жоғарыдағы *GLOBAL STYLE* + *CHARACTER BIBLE* + *NEGATIVE* қысқаша қайталанған. Ұзынырақ нұсқасы керек болса, §1 блоктарын соңына қоссаң болады.

---

### ▶ 1-КЕЙС: «СЫНЫП ЧАТЫНДАҒЫ МАЗАҚ» (мәселе)

#### Сахна 1 — 0:00–0:10 · Чатқа салынған сурет
**REFERENCE:** Дана, Ерлан, телефон.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, natural morning light, a bright modern school corridor in Kazakhstan, teenagers walking and chatting.
DANA (15-year-old Kazakh girl, long dark ponytail, pale-blue hoodie, lavender backpack) smiles shyly at her phone, proud of a photo she just shared in the class group chat.
0-3s: handheld camera follows Dana along the corridor, warm natural light, she smiles at the phone screen (screen shows only soft abstract chat bubbles, no readable text).
3-6s: across the classroom door, ERLAN (15-year-old boy, short black hair, red-and-white bomber jacket) smirks at his phone and taps it quickly. Close-up of several classmates' phones lighting up one after another.
6-10s: classmates glance at Dana and cover their mouths, snickering. Dana's smile slowly freezes. Slow push-in on her face.
AUDIO: gentle school ambience, distant chatter, soft phone notification sounds, quiet low-key piano begins. No spoken dialogue.
Subtle emotions, documentary realism, shallow depth of field, soft lavender and turquoise color grade. No readable text, no logos, no distorted faces.
```
**VO:** «Дана сынып чатына өзінің суретін салды. Бірнеше минутта астына күлкі стикерлері мен мазақ жазулар келе бастады.»
**ON-SCREEN:** «1-кейс» (сол жақ төменде, кішкентай).
**END FRAME:** Данының қатып қалған жүзі, фонда бұлыңғыр дәліз.

#### Сахна 2 — 0:10–0:20 · Әзіл мен ұят
**REFERENCE:** Дана, Ерлан, Айгүл апай.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot inside a bright modern classroom with wooden desks and large windows, a lesson in progress.
MS. AIGUL (calm teacher, beige blazer, hair in a bun) writes on the board with her back to the class.
DANA (pale-blue hoodie, dark ponytail) sits at her desk, her phone buzzes under the desk. She reads it, her eyes slowly fill with embarrassment.
0-4s: wide shot of the quiet classroom, classmates whispering and glancing at Dana. Slow dolly in.
4-7s: ERLAN (red-and-white bomber jacket) laughs with friends, then glances at Dana and his laugh falters for a moment, confusion on his face.
7-10s: extreme close-up of Dana's hand turning the phone face down on the desk, her breathing is shaky, a single tear stays unfallen. Rack focus from the phone to her eyes.
AUDIO: muffled classroom ambience, soft ticking clock, low emotional piano. No dialogue.
Documentary realism, shallow depth of field, soft light, lavender-turquoise color grade. No readable text, no logos, no distorted faces.
```
**VO:** «Ерлан үшін бұл — әзіл. Ал Дана үшін — ұят. Сынып үнсіз, ал Дана ешкімге ештеңе айтпайды.»
**ON-SCREEN:** жоқ.
**END FRAME:** Данының көзі, телефон үстелде төңкерулі.

#### Сахна 3 — 0:20–0:30 · Үнсіздік
**REFERENCE:** Дана, Ерлан.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, a quiet school corridor during break, soft overcast daylight through tall windows.
DANA (pale-blue hoodie, dark ponytail) stands alone by a window holding her phone, shoulders slightly down.
0-4s: a friend (teenage girl in a yellow cardigan) approaches and gently touches Dana's arm; Dana forces a small fake smile and nods as if saying "I'm fine". Medium shot, slow push-in.
4-7s: close-up on the phone in Dana's hand, the screen shows a big soft badge of unread notifications (abstract, no readable text). She locks the phone.
7-10s: rack focus past Dana to ERLAN far away at the end of the corridor, he stands with his friends but looks back at her, uncertain. Freeze on the unanswered distance between them.
AUDIO: faint corridor echoes, distant bell, emotional piano holds a single unresolved note. No dialogue.
Documentary realism, shallow depth of field, soft lavender-turquoise color grade. No readable text, no logos, no distorted faces.
```
**VO:** «Кейде мазақ ойыннан басталады, ал үнсіздікпен аяқталады. Сен Дананың орнында не істер едің?»
**ON-SCREEN:** «Сен не істер едің?»
**END FRAME:** Дана мен Ерлан арасындағы қашықтық, дәліз ұзын.

---

### ▶ 2-КЕЙС: «ЕМТИХАН АЛДЫНДАҒЫ ҮРЕЙ» (мәселе)

#### Сахна 4 — 0:30–0:40 · Түнгі қорқыныш
**REFERENCE:** Мирас, Мирастың анасы.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, a teenager's bedroom late at night, warm desk lamp, textbooks and notebooks stacked, an analog wall clock showing almost midnight (clock face has no numbers, only marks).
MIRAS (14-year-old Kazakh boy, round glasses, grey knit cardigan) sits at his desk, tapping a pen nervously, rubbing his eyes.
0-3s: slow push-in through the dark room to Miras's tired face lit by the warm lamp.
3-6s: macro shot of his hand shaking slightly over the notebook, then a soft glow pulses at his chest to suggest a racing heartbeat (subtle visual effect, no gore).
6-10s: MIRAS'S MOTHER (light-green cardigan) opens the door slightly and looks in with concern; Miras quickly smiles and nods "OK", but his eyes betray him. Door closes, he is alone again.
AUDIO: quiet room tone, ticking clock, a soft heartbeat rhythm, low piano. No dialogue.
Documentary realism, shallow depth of field, warm lamp light with cool shadows. No readable text, no logos, no distorted faces.
```
**VO:** «Мирастың ертең маңызды емтиханы бар. Түн ортасы, жүрегі қатты соғады, ал ойында бір ғана ой: «Мен үлгермеймін».»
**ON-SCREEN:** «2-кейс».
**END FRAME:** Мирастың жалғыз қалған жүзі, шам жарығы.

#### Сахна 5 — 0:40–0:50 · «Жақсы» деген жауап
**REFERENCE:** Мирас, Мирастың анасы.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, a bright modern apartment kitchen in the morning, warm daylight.
MIRAS'S MOTHER (light-green cardigan) pours tea and looks at MIRAS (round glasses, grey cardigan, school bag on his shoulder) with a gentle questioning look.
0-4s: two-shot at the kitchen table. Mother asks something softly (no audible words), Miras gives a bright, forced smile and a quick nod "I'm fine".
4-7s: cut to the school entrance, MIRAS stands with other students chatting confidently around him, he squeezes the strap of his bag, looks at his trembling fingers.
7-10s: close-up of his hand holding a pen, slight tremor, the sound around fades into a muffled hum, background students blur.
AUDIO: morning kitchen sounds, then muffled school ambience dropping to a soft hum, low piano. No dialogue.
Documentary realism, shallow depth of field, warm natural light. No readable text, no logos, no distorted faces.
```
**VO:** «Анасы сұрағанда, ол «жақсы» деп жауап берді. Өйткені өз қорқынышын айтуға ұялды. Бірақ қолдары дірілдеп тұр.»
**ON-SCREEN:** жоқ.
**END FRAME:** Мирастың дірілдеген қолы, бұлыңғыр фон.

#### Сахна 6 — 0:50–1:00 · Жалғыздық
**REFERENCE:** Мирас, Айгүл апай.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, a quiet school corridor outside an exam room, soft daylight, a wooden bench along the wall.
MIRAS (round glasses, grey cardigan) sits alone on the bench with his notebook closed on his knees, breathing fast, looking at the floor.
0-4s: slow orbit around Miras, other students laugh in the far background (out of focus), he is isolated in the frame.
4-7s: MS. AIGUL (beige blazer) walks past with papers, notices him for a second, he lowers his head and she keeps walking, slightly worried.
7-10s: close-up of Miras's face, eyes closed for a moment, a long uneasy breath. Slow pull-back leaves him small in the empty corridor.
AUDIO: faint echoes, ticking clock, low piano holding a tense note. No dialogue.
Documentary realism, shallow depth of field, soft cool light. No readable text, no logos, no distorted faces.
```
**VO:** «Үрей — әлсіздік емес. Бірақ айтпаса, ол үлкейе береді. Мирасқа кім көмектесе алады?»
**ON-SCREEN:** «Кім көмектесе алады?»
**END FRAME:** Мирас бос дәлізде кішкентай болып отыр.

---

### ▶ 1-КЕЙСТІ ШЕШУ: SEZIM AI

> Осы жерден музыка жарқын болады: пианоға жұмсақ синтезатор мен жеңіл ритм қосылады.

#### Сахна 7 — 1:00–1:10 · Сезімді атау
**REFERENCE:** Дана, Айда, телефон экраны. Монтаждағы экран: `docs/video-assets/02_emotion_scanner.png`.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, evening in DANA's bedroom (15-year-old Kazakh girl, long dark ponytail, pale-blue hoodie), warm lamp light, a window with city lights behind.
0-3s: Dana sits on her bed, hesitates, then opens an app on her phone. Soft lavender-turquoise glow lights her face from the phone.
3-7s: over-the-shoulder shot of the phone: a friendly 3D robot AIDA (glossy white-and-lavender capsule body, round dark visor face with turquoise eyes, small pink heart on the chest) appears with a gentle wave; colorful emotion icons float and Dana taps one (abstract shapes only, no readable text).
7-10s: close-up of Dana's face, she exhales with relief, a small real smile for the first time. Warm light, soft bokeh of fairy lights.
AUDIO: warm hopeful piano begins to lift, soft UI chime sounds, gentle breathing. No dialogue.
Realistic skin, shallow depth of field, soft lavender-turquoise glow. No readable text, no logos, no distorted faces.
```
**VO:** «Сол кеште Дана SEZIM AI қосымшасын ашты. Эмоция сканері оған сезімін атауға көмектесті: бұл — мұң және ұят.»
**ON-SCREEN:** «SEZIM AI · Эмоция сканері» (қосымшаның нақты экраны телефон үстіне қойылады).
**END FRAME:** Дананың жеңілдеген жүзі.

#### Сахна 8 — 1:10–1:20 · Жауабыңды қайта құр
**REFERENCE:** Дана, Ерлан, Айгүл апай, Айда. Монтаждағы экран: `04_my_eq_path.png`, `08_class_practice.png`.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action sequence, two linked moments.
0-4s: DANA (pale-blue hoodie, dark ponytail) types calmly on her phone at her desk at home; the phone screen shows AIDA, a friendly white-and-lavender 3D robot with a pink heart, and four soft check marks lighting up one by one (abstract shapes, no readable text).
4-10s: next day, bright classroom, MS. AIGUL (beige blazer, bun) smiles as a projector shows a simple colorful timer. Students sit in pairs. DANA and ERLAN (red-and-white bomber jacket) sit across from each other; Dana speaks calmly and looks at him, Erlan listens, his playful grin becomes serious and thoughtful. Medium two-shot, shallow depth of field, warm daylight.
AUDIO: warm hopeful music grows, soft chime, classroom ambience. No dialogue.
Documentary realism, subtle emotions, lavender-turquoise color grade. No readable text, no logos, no distorted faces.
```
**VO:** ««Менің EQ жолым» бөлімінде Айда оған жауабын қайта құруға көмектесті: тыңдау, ашық сұрақ, кінәламау. Келесі күні сыныпта оқушылар жұптасып жаттығу жасады.»
**ON-SCREEN:** «Менің EQ жолым» · «10 минуттық жаттығу».
**END FRAME:** Ерлан Данаға ойланып қарап тұр.

#### Сахна 9 — 1:20–1:30 · Татуласу көпірі
**REFERENCE:** Дана, Ерлан, Айда, планшет. Монтаждағы экран: `07_reflection.png`.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, a bright classroom corner with a big tablet on a desk, golden afternoon light.
DANA (pale-blue hoodie, dark ponytail) and ERLAN (red-and-white bomber jacket) sit side by side looking at a tablet where a colorful 3D game shows a glowing bridge being built plank by plank between two floating islands (abstract game visuals, no readable text).
0-4s: over-the-shoulder shot of the tablet, each choice they make adds a glowing plank; Dana and Erlan exchange small smiles.
4-7s: Erlan turns to Dana, embarrassed but sincere, says sorry (no audible words); Dana nods with a soft smile. They bump fists.
7-10s: classmates in the background clap softly; on the tablet a gentle reflection screen appears with calm icons. Slow pull-back through warm light.
AUDIO: hopeful uplifting music, soft game chimes, light applause. No dialogue.
Documentary realism, shallow depth of field, warm golden light with lavender accents. No readable text, no logos, no distorted faces.
```
**VO:** «Татуласу көпірі ойынында олар бірге көпір салды. Ерлан кешірім сұрады, ал ойыннан кейінгі рефлексия бұл дағдыны өмірде қолдануға көмектесті.»
**ON-SCREEN:** «Татуласу көпірі» · «Ой жүгірту».
**END FRAME:** Қалған сыныптың шағын қошеметі, жылы жарық.

---

### ▶ 2-КЕЙСТІ ШЕШУ: SEZIM AI

#### Сахна 10 — 1:30–1:40 · Тыныс алу
**REFERENCE:** Мирас, Айда. Монтаждағы экран: `02_emotion_scanner.png`.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, MIRAS's bedroom in the evening (14-year-old Kazakh boy, round glasses, grey knit cardigan), soft warm lamp.
0-3s: Miras lies on his bed with his phone, hesitates, opens an app; a lavender-turquoise glow appears on his face.
3-7s: over-the-shoulder shot: AIDA (glossy white-and-lavender capsule robot, visor face, pink heart on chest) appears on screen with a calm gesture; a soft glowing circle slowly expands and shrinks as a breathing guide (abstract, no readable text).
7-10s: close-up of Miras breathing in sync with the circle, eyes closing, shoulders dropping, the tension leaves his face. Slow push-in.
AUDIO: calm piano and soft synth pad, gentle breath sounds, soft chime. No dialogue.
Realistic skin, shallow depth of field, warm light with turquoise glow. No readable text, no logos, no distorted faces.
```
**VO:** «Мирас қосымшаны ашып, «үрей» сезімін таңдады. Айда оған баяу тыныс алуды үйретті: төрт санап дем ал, баяу шығар.»
**ON-SCREEN:** «Тыныс алу жаттығуы».
**END FRAME:** Мирастың тыныштанған жүзі.

#### Сахна 11 — 1:40–1:50 · Ойды қайта құру және хабарлама
**REFERENCE:** Мирас, Айгүл апай, Мирастың анасы. Монтаждағы экран: `05_eq_skills.png`, `06_messages.png`.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action sequence, three linked moments.
0-3s: MIRAS (round glasses, grey cardigan) types on his phone at his desk; the phone screen shows a soft card turning a heavy dark bubble into a light bubble (abstract shapes, no readable text), he smiles slightly.
3-7s: he sends a message; cut to MS. AIGUL (beige blazer) in a bright teachers' room reading her phone, her face softens, she nods warmly and starts to reply.
7-10s: in the kitchen MIRAS'S MOTHER (light-green cardigan) reads her phone, puts it down, walks to Miras and hugs him gently. Soft warm light, shallow depth of field.
AUDIO: warm piano with light rhythm, soft message chime, gentle ambience. No dialogue.
Documentary realism, subtle emotions, warm natural light with lavender accents. No readable text, no logos, no distorted faces.
```
**VO:** «Ол ойын басқаша құрды, ал «Хабарлар» арқылы мұғалімі мен анасына шынымен қалай сезінетінін жазды. Көмек сұрау — батылдық.»
**ON-SCREEN:** «Ойды қайта құру» · «Хабарлар».
**END FRAME:** Ана мен баланың құшағы.

#### Сахна 12 — 1:50–2:00 · Тыныш емтихан
**REFERENCE:** Мирас, Айгүл апай, Мирастың анасы. Монтаждағы экран: `04_my_eq_path.png` (дағды картасы).

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action sequence, bright morning to afternoon.
0-3s: exam day, quiet bright classroom; MS. AIGUL (beige blazer) gives MIRAS (round glasses, grey cardigan) an encouraging smile from the front; Miras takes a calm breath and starts writing confidently.
3-7s: exit from the school, golden afternoon light; MIRAS'S MOTHER (light-green cardigan) waits outside, Miras walks up smiling and she hugs him proudly.
7-10s: close-up of Miras's phone with abstract soft cards: a check mark glows beside a small "applied today" icon and a radar chart grows slightly (abstract shapes, no readable text). He looks up at the sky and smiles.
AUDIO: uplifting piano and strings swell, soft chime, light wind. No dialogue.
Documentary realism, warm golden light, shallow depth of field, lavender-turquoise accents. No readable text, no logos, no distorted faces.
```
**VO:** «Емтихан күні Мирас тыныш болды. Кешке «Қолдандым» деп белгілеп, өзінің өсуін EQ картасынан көрді.»
**ON-SCREEN:** «Қолдандым ✓» · «Дағды картасы».
**END FRAME:** Мирастың жарқын күлкісі, аспан.

---

### ▶ ҚОШТАСУ

#### Сахна 13 — 2:00–2:10 · Қауіпсіздік пен көңіл күй әрдайым бірінші орында
**REFERENCE:** Дана, Ерлан, Мирас, Айда, телефон.

**FLOW PROMPT**
```
Ultra-realistic cinematic 16:9 live-action shot, golden hour in a beautiful modern school yard in Kazakhstan, warm sunset light, soft lens flare.
0-4s: DANA (pale-blue hoodie, dark ponytail), ERLAN (red-and-white bomber jacket) and MIRAS (round glasses, grey cardigan) walk together laughing with other classmates, they hold phones that glow softly with a lavender-turquoise light (the same app icon, abstract, no readable text). Tracking shot, shallow depth of field.
4-7s: close-up of the three of them looking at one phone and smiling; a small soft hologram of AIDA (white-and-lavender capsule robot with a pink heart) appears above the phone and waves at the camera.
7-10s: slow drone-style pull-up and back over the schoolyard with the friends walking toward the sunset, the image gently dissolves into a clean soft lavender-turquoise gradient with a glowing heart shape in the center (space left for a logo and text to be added in the editor).
AUDIO: emotional uplifting orchestral music resolves into a warm final chord, soft chime. No dialogue.
Cinematic, hopeful, premium, realistic skin tones, no readable text, no logos, no distorted faces.
```
**VO:** «Оқушының қауіпсіздігі мен көңіл күйі әрдайым бірінші орында! SEZIM AI қосымшасын қолданып көр: сезімді түсін, бірге өс.»
**ON-SCREEN:** «SEZIM AI» логотипі · «Қауіпсіздік пен көңіл күй әрдайым бірінші орында» · «sezim-ai.onrender.com» (монтажда қосылады).
**END FRAME:** Градиент фон, ортада жарқыраған жүрек (логотип үшін орын).

#### Бонус: соңғы кадр (end card), суретті түрде
Сенің жоғарыдағы слайд промптың үлгісімен жазылған. Видеоның соңына қоюға арналған 16:9 сурет.
```
Generate EXACTLY ONE premium cinematic 16:9 closing end card for SEZIM AI.
TITLE IN KAZAKH: "SEZIM AI"
VISUAL STYLE: elegant ultra-realistic cinematic photography, golden-hour schoolyard softly blurred in the background, luxurious white-to-lavender-to-turquoise gradient overlay, refined dark navy typography and subtle turquoise decorative accents.
LEFT SIDE: three Kazakh teenagers (a girl with a long dark ponytail in a pale-blue hoodie, a boy in a red-and-white bomber jacket, a boy with round glasses in a grey cardigan) laughing together and looking at one phone that glows softly. A small friendly 3D white-and-lavender robot hologram with a pink heart waves above the phone.
RIGHT SIDE: the strongest typographic element: "Оқушының қауіпсіздігі мен көңіл күйі әрдайым бірінші орында!"
Below it four small elegant icon cards: "Қауіпсіздік", "Эмоцияны тану", "EQ дағдылары", "Бірге өсу".
BOTTOM: a thin modern strip: "Тыңдау · Түсіну · Татуласу" and the final line "Қосымшаны қолданып көр!"
DESIGN REQUIREMENTS: extremely clean visual hierarchy, premium typography, photorealism, light gradient background, balanced spacing, no unnecessary paragraphs, no unrealistic claims, no collage.
Create one complete 16:9 end card image.
```

---

## 4. Дикторлық мәтін толық (VO), реті бойынша

| № | Уақыт | Мәтін |
|---|---|---|
| 1 | 0:00 | Дана сынып чатына өзінің суретін салды. Бірнеше минутта астына күлкі стикерлері мен мазақ жазулар келе бастады. |
| 2 | 0:10 | Ерлан үшін бұл — әзіл. Ал Дана үшін — ұят. Сынып үнсіз, ал Дана ешкімге ештеңе айтпайды. |
| 3 | 0:20 | Кейде мазақ ойыннан басталады, ал үнсіздікпен аяқталады. Сен Дананың орнында не істер едің? |
| 4 | 0:30 | Мирастың ертең маңызды емтиханы бар. Түн ортасы, жүрегі қатты соғады, ал ойында бір ғана ой: «Мен үлгермеймін». |
| 5 | 0:40 | Анасы сұрағанда, ол «жақсы» деп жауап берді. Өйткені өз қорқынышын айтуға ұялды. Бірақ қолдары дірілдеп тұр. |
| 6 | 0:50 | Үрей — әлсіздік емес. Бірақ айтпаса, ол үлкейе береді. Мирасқа кім көмектесе алады? |
| 7 | 1:00 | Сол кеште Дана SEZIM AI қосымшасын ашты. Эмоция сканері оған сезімін атауға көмектесті: бұл — мұң және ұят. |
| 8 | 1:10 | «Менің EQ жолым» бөлімінде Айда оған жауабын қайта құруға көмектесті: тыңдау, ашық сұрақ, кінәламау. Келесі күні сыныпта оқушылар жұптасып жаттығу жасады. |
| 9 | 1:20 | Татуласу көпірі ойынында олар бірге көпір салды. Ерлан кешірім сұрады, ал ойыннан кейінгі рефлексия бұл дағдыны өмірде қолдануға көмектесті. |
| 10 | 1:30 | Мирас қосымшаны ашып, «үрей» сезімін таңдады. Айда оған баяу тыныс алуды үйретті: төрт санап дем ал, баяу шығар. |
| 11 | 1:40 | Ол ойын басқаша құрды, ал «Хабарлар» арқылы мұғалімі мен анасына шынымен қалай сезінетінін жазды. Көмек сұрау — батылдық. |
| 12 | 1:50 | Емтихан күні Мирас тыныш болды. Кешке «Қолдандым» деп белгілеп, өзінің өсуін EQ картасынан көрді. |
| 13 | 2:00 | Оқушының қауіпсіздігі мен көңіл күйі әрдайым бірінші орында! SEZIM AI қосымшасын қолданып көр: сезімді түсін, бірге өс. |

Мәтіндерді жай, жылы дауыспен оқы. Әр блок ~10 секундқа сыятын етіп жазылған. Сыймаса, VO-ны сәл жылдамдат.

---

## 5. Музыка промпты (Suno / Lyria / Udio)
```
Emotional cinematic instrumental, 130 seconds, 16:9 short film score. 0:00-0:60: sparse soft piano with low strings and quiet tension, no drums, melancholic and intimate (two teenagers struggling quietly). 1:00: a gentle turn, warm synth pad and light plucked guitar join, hopeful. 1:00-2:00: gradually building warm uplifting orchestral pop with soft rhythm, strings and subtle chimes, feeling of relief and friendship. 2:00-2:10: swells into a bright, warm final chord and a soft glowing tail. No vocals, no lyrics, no aggressive percussion.
```

---

## 6. Монтаж кестесі (CapCut / DaVinci / Premiere)

| Сахна | Уақыт | Экранға қойылатын қосымша скриншот | Мәтін (ON-SCREEN) |
|---|---|---|---|
| 1 | 0:00–0:10 | — | «1-кейс» |
| 2 | 0:10–0:20 | — | — |
| 3 | 0:20–0:30 | — | «Сен не істер едің?» |
| 4 | 0:30–0:40 | — | «2-кейс» |
| 5 | 0:40–0:50 | — | — |
| 6 | 0:50–1:00 | — | «Кім көмектесе алады?» |
| 7 | 1:00–1:10 | `02_emotion_scanner.png` | «SEZIM AI · Эмоция сканері» |
| 8 | 1:10–1:20 | `04_my_eq_path.png`, `08_class_practice.png` | «Менің EQ жолым» · «10 минуттық жаттығу» |
| 9 | 1:20–1:30 | `07_reflection.png` | «Татуласу көпірі» · «Ой жүгірту» |
| 10 | 1:30–1:40 | `02_emotion_scanner.png` | «Тыныс алу жаттығуы» |
| 11 | 1:40–1:50 | `05_eq_skills.png`, `06_messages.png` | «Ойды қайта құру» · «Хабарлар» |
| 12 | 1:50–2:00 | `04_my_eq_path.png` | «Қолдандым ✓» · «Дағды картасы» |
| 13 | 2:00–2:10 | `01_home.png` (соңында) | Логотип · ұран · сайт адресі |

Скриншоттар: `docs/video-assets/` ішінде (01 басты бет, 02 эмоция сканері, 03 AI көмекші, 04 менің EQ жолым, 05 EQ дағдылары, 06 хабарлар, 07 рефлексия, 08 сынып жаттығуы). Бұл — «демо» профилімен түсірілген, шынайы оқушы деректері жоқ.

## 7. Тексеру тізімі
- [ ] Алдымен 6 референс сурет жасалды (§2).
- [ ] Әр сахнада кейіпкерлердің киімі мен бет-әлпеті бірдей.
- [ ] Кадрда оқылатын мәтін жоқ (қажет мәтін монтажда қойылады).
- [ ] VO қазақша, бір дауыспен жазылды.
- [ ] Соңында логотип пен сайт адресі көрінеді.
- [ ] Видеоның жалпы ұзындығы 2:10.
