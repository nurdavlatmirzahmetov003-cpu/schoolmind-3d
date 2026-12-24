# Prompt: "Bit-Quest" — a gamified number-systems game (Week 12, VibeCoding)

You are an experienced computer-science teacher, a gamification designer and a senior front-end developer.
Build a complete, single-file web game (`index.html`, HTML + CSS + JavaScript inline) for **7th-grade students (12–13 years old)**
on the topic **"Number systems" (Санау жүйелері): binary, octal, decimal and hexadecimal, conversions between them, and binary addition.**
All on-screen text must be in **Kazakh**. The file will be embedded into **Google Sites** (Insert → Embed → Embed code), so it must work inside an iframe.

## 1. Learning outcome (measurable)
"The student correctly converts numbers between the 2-, 8-, 10- and 16-based systems in at least 80% of tasks and explains the method
(division by the base, positional weights, grouping by 3 or 4 bits)."
Every mode reports accuracy, and the results screen compares it to the 80% threshold.

## 2. Story and quest
- Story: the GLITCH virus has encrypted the Cyber City into binary code. The player picks a robot and restores 7 stations, then defeats the Virus Core.
- **Story quest**: 7 chapters, one per station; each finished station unlocks the next one (in demo mode everything is unlocked).
- **Daily quests**: 3 random quests per day (e.g. "Give 10 correct answers", "Beat a robot in the race") with progress bars and a "Claim reward" button.
- **Hidden-bit quest**: 8 glowing hidden bits (0/1) are scattered across different screens. Collecting all 8 builds a secret byte; converting it to decimal unlocks the secret Golden robot.

## 3. Accounts, profiles and leaderboard
- **Sign up**: name, class, starter robot, 4-digit PIN. **Log in**: choose a profile saved on this device, enter the PIN.
- **Demo mode** button: all modes, robots and certificates are unlocked so the teacher can review everything.
- Progress is saved in `localStorage` (wrapped in try/catch, in-memory fallback). State clearly that profiles are stored on this device.
- **Leaderboard** with tabs (XP, race record, meteor record, speed record), showing local players plus clearly labelled robot bots.

## 4. Gamification elements
XP, 10+ levels with Kazakh titles and a level-up celebration with fireworks, bit-coins, 0–3 stars per mode, streaks and combo multipliers,
lives, timers, 18 achievements, the daily/story/hidden quests above, 7 robot characters (each with a perk, unlocked by level),
a **helper character "Профессор Байт"** that is available everywhere: it gives a hint, shows the step-by-step solution and can reveal the
answer (the question then gives no XP but costs no life), plus a number-systems **Lab** (an interactive converter with 8 bit switches).

## 5. Seven game modes (the "top 7" game models)
1. **Bit lamps** (constructor): toggle lamps with weights 128…1 to build a decimal number, or read the number from lit lamps.
2. **Speed conversion** (time attack): 60 seconds, combo ×2/×3/×4, +time for correct answers and −time for mistakes.
3. **Race against a robot**: choose an opponent (easy/medium/turbo); each correct answer moves your robot, and the rival moves on a timer.
4. **Meteor shower** (arcade shooter): shoot only the meteors whose value equals the target, written in any base.
5. **Memory cards**: flip 3D cards to find pairs with the same value in different bases.
6. **Vault quest** (escape room): open 5 locks: an octal dial, a HEX colour lock, a binary keypad, a secret binary message and sorting mixed-base numbers.
7. **Virus boss** battle: type answers on a custom keypad (0–9, A–F); there are 3 boss phases, critical hits, an attack timer and a laser.

## 6. Feedback
- Immediate colour, animation, sound (Web Audio API, no audio files) and particles after every answer.
- **Every wrong answer gets a specific explanation** of the typical mistake (reversed bits, a wrong weight, letters A–F, a forgotten carry, grouping from the wrong side),
  followed by the correct method. Each mode ends with a mistake review.

## 7. Rewards
- A results screen with animated stars, XP and coins.
- A **certificate of merit (мақтау қағазы)** with the player's name, robot, stars and date, shown with fireworks and confetti; there is a separate grand certificate for finishing all 7 stations.
- A **certificate gallery** where all certificates can be viewed (all are visible in demo mode).

## 8. Visual design
- A 3D tilted city map (CSS 3D, rotatable by drag) with 7 station towers on a neon path; the selected robot hops between stations.
- A bright neon "cyber city at night" style for children, smooth animations, and `prefers-reduced-motion` support.
- **Fonts must fully support Kazakh letters** (Ә Ғ Қ Ң Ө Ұ Ү Һ І): use Exo 2 (headings), Nunito (text) and Roboto Mono (numbers/code). Do NOT use fonts without Kazakh glyphs (for example Unbounded or JetBrains Mono), which make letters look "broken".
- Responsive layout for phones, tablets and desktop. No external images or sounds: draw with SVG/CSS/emoji.

## 9. Technical requirements
- One file, no frameworks. Questions are generated procedurally (infinite variety) and stored in clearly separated, teacher-editable config objects.
- No code truncation: deliver the full working file.
