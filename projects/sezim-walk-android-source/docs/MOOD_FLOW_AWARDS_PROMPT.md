# SEZIM AI — Master Prompt: Mood Router, Mood Flowchart, Awards & Features

> Task from the teacher, written as an English master prompt and split into build steps.
> Platform: SEZIM AI (React 19 + Vite + R3F 3D, Kazakh UI, students 13–17, teachers, parents).

---

## Goal

When a student enters SEZIM AI, the site must **ask how they feel first** and then **route them to the right mode**:

* If the mood is **low** (sadness, anxiety, fear, anger, disappointment), do not just play a voice line. **Open the support chat immediately** (Heart Bot), where the bot speaks first, warmly, and offers concrete help.
* If the mood is **good** (joy, surprise), send them to a playful mode (play with the pet, explore games).
* If the mood is **calm**, send them to a growth mode (EQ path, daily practice, lessons).
* Every mood has its **own mode** with its own **tasks and games**.
* The routing logic is shown as a beautiful, animated **flowchart** ("блок-схема") with 3D objects.
* At the end of the course the student gets a **certificate**. A new block **«Марапаттау және ерекшеліктер»** (Awards & Features) explains:
  * which skills the student learns on the site;
  * how to use them in real life, especially in **bullying** and other difficult situations;
  * how a student who completed the course differs from one who did not, and what the advantages are;
  * all of it with polished visuals, 3D objects and animation.

---

## Global rules

1. All UI text is in **Kazakh**. The code and comments may be in Kazakh or English.
2. Visual style: soft lavender → sky-blue gradients, glassy white cards, rounded 20–28px corners, Onest font, smooth framer-motion entrances, live 3D objects through the shared `<Slot>` + `StageCanvas` system (EmotionGem, Robot, Medal, Crown, Heart, Lotus, Gamepad, Sparkle…).
3. Respect existing accessibility modes (lite mode without WebGL, reduced motion, big targets). Never block the student: every gate has a «Кейін» (later) option.
4. **Safety:** the support chat keeps the existing risk detection, the 150 / 112 helplines and the "trusted adult" flow. The bot never diagnoses; it listens, validates and suggests small steps.
5. **Honesty:** never invent statistics. Before/after comparisons use the student's **own** self-assessment results; when there is no data yet, the visual is clearly labelled as an example.
6. Mobile first: 375–390px width without horizontal scroll; desktop 1280–1600px.
7. State lives in the existing app store (`useApp`) and syncs to the cloud account like the rest of the progress.

---

## Step 1 — Mood data model (`src/data/moodModes.js`)

Define one mode per emotion (8 emotions: joy, sadness, fear, anger, surprise, anxiety, calm, disappointment):

| Emotion | Mode | Group | First action |
|---|---|---|---|
| Joy | «Қуаныш режимі» | good | play with the pet |
| Surprise | «Зерттеу режимі» | good | explore games and the emotion scanner |
| Calm | «Даму режимі» | calm | next step of «Менің EQ жолым» |
| Sadness | «Қолдау режимі» | low | **support chat immediately** |
| Anxiety | «Тыныштық режимі» | low | **support chat immediately**, then breathing |
| Fear | «Қауіпсіздік режимі» | low | **support chat immediately**, then trusted adult |
| Anger | «Салқындау режимі» | low | **support chat immediately**, then cool-down |
| Disappointment | «Қайта қуат режимі» | low | **support chat immediately**, then reframing |

Each mode contains: title, tagline, colour, a warm **opener** message for Heart Bot, 3–4 **tasks** (each links to an existing feature) and 2–3 **games** (links to existing 3D games). Export helpers `isLow(emotion)`, `startSupport(emotion)`, `supportOpener(emotion, name)`.

## Step 2 — Entry check-in and flowchart page (`#/mood`)

* On the first screen of every new visit (once per browser session), a student is taken to `#/mood` instead of the home page.
* Top: a waving 3D robot and «Сәлем, {name}! Бүгін көңіл күйің қалай?».
* Eight 3D emotion gems to pick from, plus a «Кейін» link to the home page.
* Below: an **animated flowchart**:
  `Кіру → ◇ Көңіл күйің қандай? → three branches (Жақсы / Тыныш / Төмен) → their modes → Рефлексия → Сертификат`.
  The connecting lines flow with animated dashes. Picking an emotion highlights its branch, then navigates after a short animation.
* Low mood → save the mood to the diary, then go straight to the support chat.
* Good or calm mood → go to `#/mood/{emotion}`, the mode page.

## Step 3 — Mode page (`#/mood/{emotion}`)

* Hero: a big 3D emotion gem, the mode name and its tagline.
* For low moods: a large «Қолдау чатына қайта өту» button, plus the 150 / 112 helplines.
* «Бүгінгі тапсырмалар»: 3–4 task cards. Opening a task marks it done for today and rewards XP once per day.
* «Ойындар»: 2–3 game cards with a 3D gamepad.
* Progress ring: tasks done today out of the total.
* Link back to the flowchart.

## Step 4 — Immediate support chat (Heart Bot)

* `startSupport(emotion)` stores the mood for the chat and opens `#/chat/psy`.
* On open, Heart Bot **writes first** (instant local message, voiced only if voice is on), for example: «Айару, сенің қазір мазасызданып тұрғаныңды көрдім. Мен осындамын. Не болғанын айтқың келе ме?».
* A support banner above the chat shows the mood, the mode tasks link, a breathing shortcut and the 150 / 112 helplines.
* Support quick replies: «Не болғанын айтайын», «Бірге тыныс алайық», «Ересекке хабарласқым келеді», «Жай ғана сөйлескім келеді».
* The home page quick check-in uses the same rule: a low mood redirects to the support chat.

## Step 5 — Awards & Features page (`#/awards`, «Марапаттау және ерекшеліктер»)

1. **Hero:** a 3D award scene (crown, medal, sparkles, robot) plus a course progress ring.
2. **EQ course: six modules.** Each module is computed from real progress and has a «Өту» button:
   1. Өзін-өзі тану: mood marked at least 3 times.
   2. Өзін-өзі бағалау: the self-assessment test is taken.
   3. Өзін-өзі басқару: a breathing exercise or a reframe is done.
   4. Эмпатия ойындары: at least 3 EQ games are completed.
   5. «Менің EQ жолым»: 4 path steps are done.
   6. Рефлексия: at least one post-game reflection is written.
3. **Certificate:** unlocked when all six modules are done (demo shows a preview). It shows the student name and «SEZIM AI EQ курсын толық аяқтады». Download as PDF or print.
4. **Five skills you learn:** CASEL skills. For each skill: what it is, where on the site it is trained, and a real-life example. 3D gem in the skill colour.
5. **Bullying and difficult situations:** an interactive tab set with:
   * mocking in the class chat;
   * name-calling in the corridor;
   * a friend is being bullied (bystander);
   * conflict in a group project;
   * exam panic;
   * an online threat.
   Each tab gives 3–4 concrete steps that use what was learned on the site, the site feature that trains it, and a short "what to say" phrase.
6. **Difference and advantages:**
   * A «Курсқа дейін» vs «Курстан кейін» comparison of behaviours (animated cards).
   * A bar visual from the student's own first and last self-assessment, or a clearly labelled example.
   * Advantage chips.
7. **Call to action:** continue the course or open the certificate.

## Step 6 — Navigation and admin

* Add «Көңіл күй жолы» (`mood`) and «Марапаттау және ерекшеліктер» (`awards`) to the main navigation.
* Add both sections to the admin "hide section" list.

## Step 7 — Quality check and release

* Test desktop (1586px) and mobile (390px): no overflow; the 3D renders above the shared canvas; lite mode is safe.
* `vite build`, safety tests, commit (no `.env` or APK) and push.
* Wait for the Render deploy, then verify live routes and APIs.
* Build the Android APK, upload it to GitHub release v1.0.0 and send it to the user.
