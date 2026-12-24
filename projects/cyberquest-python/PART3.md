# Part 3 — Зертханалар (Challenge Labs)

Open **http://127.0.0.1:8010/labs**, or select **Зертханалар** in the existing sidebar. This is another page of the same FastAPI application, with the same shell, NEXO, profile, design system, and SQLite database.

## Implemented

- Nine illustrated cybersecurity cards covering phishing investigation, network defense, digital forensics, malware analysis, password security, deepfake detection, privacy protection, safe terminal use, and incident response.
- Unique Kazakh names, original illustrations, meaningful three-level difficulty indicators, availability labels, and real progress bars.
- Search by lab/title/topic, difficulty filtering, and available/upcoming filters.
- Each card has working **Шолу**, **Тапсырмалар**, and **Нәтижелер** links. Overview gives the original scenario brief, objectives, prerequisites, and artifact plan. Upcoming challenge pages clearly state their unavailable status. Each lab has its own real local-result table, which remains empty until a case is completed.
- One complete playable phishing investigation: **Жалған хаттың ізі**, case CQ-1042.

## The playable investigation

The lab is a deterministic simulation using three fictional emails, raw mail headers, four virtual files, and isolated security tools. No multiple-choice inputs are used. No real website, system terminal, executable sample, or uploaded personal file is needed.

1. **Жіберушінің ізін тап** — inspect emails, run header analysis, and write the suspicious message ID and sender domain into an evidence report. Award: **60 XP once**.
2. **Сілтеменің бағытын қадағала** — analyze the supplied URL, open `redirects.log` and `dns-cache.csv`, correlate their records, and write the final destination domain and IP. Award: **80 XP once**.
3. **Оқшаула және есеп жаса** — quarantine the suspicious email, block the two confirmed malicious web domains in the virtual model, and write an evidence-based report. Award: **110 XP once**.

The server requires the corresponding tool evidence and earlier stages. Guessing the final text without using the tools does not complete a stage. Incorrect findings receive actionable feedback. Normal emails and official domains cannot be accidentally modified by the containment tools.

Progressive NEXO hints are available per stage. The final lab result starts at 100 and deducts 5 per mistake and 2 per newly revealed hint, with a floor of 40. Hints are capped at three unique levels per stage. The total reward remains 250 XP; hints do not reduce earned XP.

The case, tool state, opened artifacts, hints, completed stages, final report, and score persist in SQLite. Refreshing the page resumes the same case. Completed stages cannot award XP twice, including simultaneous submissions. The final result table contains only actual completed local profiles; there are no fabricated competitors.

## Shared progress and data

The additions are additive: `labs`, `lab_runs`, and `lab_events`. Completed stages also use the existing `completions`, `attempts`, and `rewards` tables. Training time uses the existing focused/visible training-session service. Original data and routes remain intact.

- **Dashboard:** shared XP, achievements, overall progress, and completed lab count update after each stage and across open tabs.
- **Statistics:** the new lab summary shows completed labs and confirmed stages. The Social Engineering module reflects real investigation progress (33%, 67%, 100%), unless its existing completed activity already gives it 100%. The current ten-module roadmap is preserved. Reports include actual lab submissions alongside existing learning submissions.
- **Daily mission:** the old phishing exercise stays separate. Finishing the new investigation does not falsely mark the daily mission complete or award its daily XP.
- **New profiles:** all earned counters remain zero. A card's `+250 XP` is the defined available reward, not an earned balance.

Lab result tables currently cover the one shared local profile because account authentication has not yet been implemented. Existing authentication scope is preserved rather than pretending to have a global multi-user leaderboard.

## Original scenarios prepared for later stages

The other eight labs have original briefs, objectives, prerequisites, illustrated cards, and artifact plans. They explicitly show **Жақында / Әзірленуде**. Their start APIs reject attempts, and they cannot produce progress, leaderboard entries, or XP. Their simulations have not been implemented in this stage.

## Verification

```powershell
py -3.10 -m unittest discover -s tests -v
```

All **19 tests** pass, including the original Dashboard and Statistics coverage. Added checks cover the nine cards and all 27 page links, artwork availability, zero-start state, unavailable content, tool/sequence requirements, a full investigation, scoring, hints, persistence, shared totals, reports, leaderboard entries, concurrent reward prevention, and virtual-file/session boundaries.

Browser checks verified search and filters, upcoming views, a complete real investigation (250 XP and 93/100 after one error and one hint), saved reports, page-refresh resume, shared NEXO without losing the lab session, and live Dashboard updates without reload. Statistics showed 1/9 labs and three confirmed stages. A separate fresh profile completed the first evidence stage at a real 390px viewport, with no page-wide overflow and no radio/checkbox quiz inputs.

All browser learning actions used disposable databases under `work/`. The user's actual profile was not used to manufacture test results. Original Part 1 and Part 2 artwork is retained unchanged; eight new optimized WebP illustrations were added, and the network card reuses the existing cyber-lab artwork.

## Remaining work

The other eight lab simulations, real account authentication, global multi-user rankings, generative NEXO integration, the other academy pages, and any outstanding Part 1 visual/functional feedback remain unfinished. No reference branding, navigation, or server-console panel was copied.
