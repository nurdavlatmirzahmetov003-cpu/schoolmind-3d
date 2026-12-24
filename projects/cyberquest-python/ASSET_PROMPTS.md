# Artwork provenance and final prompts


## Achievements Hall — original artwork, 2026-11-03

Built-in imagegen tool used, with fresh generation for the museum and six-cell sprite atlas, then a backdrop-removal edit of the atlas. The screenshot is a design reference only. Final assets: `app/static/assets/achievements/hall.webp` and `app/static/assets/achievements/badges.webp`. Existing artwork was preserved. The optimized badge file retains alpha transparency.

### hall.webp — final generation prompt

Use case: stylized-concept. Asset type: cinematic ultrawide decorative hero illustration for CyberQuest cyber academy achievement hall. Original premium 3D anime-inspired game key art: a futuristic trophy museum in deep midnight navy, refined purple and cyan neon, glossy obsidian floors, detailed glass trophy vitrines, elegant violet hanging banners bearing abstract shield emblems, architectural depth. A majestic central holographic trophy with a star and shield inside a cylindrical glass display on an illuminated round platform toward the right. A stylish adult female cyber defender with long dark hair and a subtle violet shield on black high-collar armor stands at left-center, facing viewer, portrait shoulders visible. Leftmost quarter darker low-detail negative space for real HTML title overlay. Subtle controlled lighting, no excessive brightness, intricate polished museum setting, purple neon reflections and thin cyan accent lights. Wide landscape panorama 3:1, composition designed for a shallow website banner. No text, no letters, no numbers, no charts, no UI, no menus, no logo or watermark.

### badges.webp — generation prompt

Use case: stylized-concept. Asset type: transparent sprite atlas for collectible achievement badges in a cyber academy. A precise THREE columns by TWO rows grid, six separate complete premium 3D game collectible emblems, each fully contained in its equal rectangular cell with wide empty transparent gutters. Top left: faceted violet hexagonal shield badge with a mysterious hooded cyber guardian mask and silver laurel. Top middle: glowing purple crystal open book in a faceted hexagonal silver medal with gold laurel. Top right: luminous cyan and violet laboratory flask held inside a hexagonal high-tech trophy badge. Bottom left: magenta target with arrow in a faceted purple hexagon and silver wings. Bottom middle: five-point amethyst star and tiny gold crown encircled by gold laurel. Bottom right: a stack of three glossy collectible cyber cards in a faceted blue crystal hexagonal medal. Consistent intricate polished metallic edges, jewel-like purple/cyan interiors, detailed gold/silver laurels, refined controlled neon highlights, cinematic 3D videogame item rendering. Front three-quarter view, coherent scale, ample empty gaps. Each emblem includes a small dark round display base within its cell. Transparent background, no filled backdrop, no text, no numbers, no labels, no UI panels, no logos, no watermark. Landscape 3:2 canvas.

### badges.webp — final cutout edit prompt

Use case: background-extraction. Edit target: supplied 3-column by 2-row badge atlas. Remove ONLY the filled gray/purple gradient background and backdrop haze between and around the six emblems. Output genuinely transparent alpha background, not black, not gray and not checkerboard. Preserve all six badges exactly, their metal laurels, bases, crystals, fine edges and icon details, colors, scale, layout and equal cell positions. Keep foreground luminous edges but remove diffuse colored backdrop haze. Do not add or modify any objects, no new text. A true transparent cutout sprite atlas for a dark website.


## Leaderboard — original decorative artwork, 2026-11-02

Generated with the built-in imagegen tool (fresh generation, no input image). The user's screenshot is a visual reference only. Final optimized project paths are listed below; originals remain in the local generated-images directory. Podium, medals, scores, table and controls are real HTML/CSS/JS. Portraits are selectable fictional avatars for future eligible users, never seeded competitors. Empty rankings use labelled SVG holographic silhouettes.

### app/static/assets/leaderboard/arena.webp

Final prompt:

Use case: stylized-concept. Asset type: decorative ultrawide cyberpunk academy ranking arena background, not a UI screenshot. Original premium cinematic game environment key art: midnight navy and luminous violet futuristic university rooftop arena overlooking intricately detailed glass skyscrapers, holographic tower lights, purple neon rails and mist, polished wet obsidian floor, sweeping curved architecture. A stylish female cyber defender with long black hair and a subtle purple shield insignia sits at the far LEFT edge, three-quarter view, looking toward the center. Right two thirds an empty elegant stage with distant city, dark enough for HTML podium components overlay. No podium blocks, no portraits in frames, no menus, no charts, no text, no letters, no numbers, no rankings, no logos, no watermark. Luxurious refined anime-inspired 3D digital painting with realistic lighting, controlled purple/cyan glow and magenta highlights. Wide landscape 2.5:1 composition.

### app/static/assets/leaderboard/agents.webp

Final prompt:

Use case: stylized-concept. Asset type: three selectable fictional cyber agent avatar portraits in a horizontal atlas for a cybersecurity academy, artwork only. Three equally sized vertical portrait cells side by side, no gutters required, exactly one centered head-and-shoulders character in each third of a wide 3:1 canvas. LEFT: young adult female cyber guardian, long dark hair, refined black armored jacket with luminous violet shield, violet neon rim light. MIDDLE: young adult male cyber guardian, short silver hair, black high collar tech jacket, ice cyan light. RIGHT: young adult female cyber guardian, short black bob, sleek futuristic armor, rose magenta rim light. Premium cinematic anime-inspired 3D game key art, detailed faces, elegant confident expressions, richly textured dark clothes. Near-black navy background in each cell, each portrait fully contained in its equal third, all three at same scale. No text, no labels, no ranking, no numbers, no medals, no frames, no logos, no watermark. Original fictional characters, not photos of real people.

## Part 4 — original Learning Path artwork

Generated with the built-in image tool. The reference screenshot is not stored as an application background. Optimized WebP assets in `app/static/assets/learning/` retain transparent alpha for islands and hub.

- `academy.webp`: cinematic orbital academy, adult dark-haired cyber defender at far left, dark center space, luminous purple holographic Earth and futuristic city at right. Navy/violet/magenta/cyan lighting. No words, UI, or menus. Source `exec-297d6bee-567e-4332-80ee-096d71f6c087.png`.
- `island-1.webp` through `island-8.webp`: original 4×2 atlas of detailed isometric rocky floating islands with pink cherry trees and neon trim. Holograms: shield laptop, servers, code laptop, fingerprint, data vault, hooded investigator, warning laptop, trophy. No labels. Initial source `exec-a99bac61-6d54-4d4d-aa67-f6982ec2526a.png`; background-cleanup edit `exec-9f53ed13-8129-4bb8-9bf0-f2ec640caa0b.png`, preserving all eight subjects and positions. Equal cells cropped and encoded as WebP.
- `hub.webp`: isolated crystal-spire academy, concentric black chrome platform, violet shield/keyhole hologram, magenta beams, cyan circuits, pink cherry trees, transparent background, no text/UI. Source `exec-23a14d61-98a5-4038-be06-f88f04d3d45d.png`.

## Part 3 — app/static/assets/labs/

Eight new card illustrations were generated with the built-in imagegen tool and encoded as WebP. The network card reuses the existing `training-lab.webp`. All original assets remain unchanged.

### phishing.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: A luminous holographic envelope being examined by a cyan magnifying lens on a cyber investigator desk, a violet fishing hook made of light beside suspicious mail, intricate glowing email routing lines, dark futuristic cybersecurity laboratory. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.

### forensics.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: A floating transparent glass hard drive and crystalline digital fingerprint over a cyber forensic workstation, fine luminous hex data traces, evidence chips, meticulously detailed futuristic investigation laboratory. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.

### malware.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: A dangerous-looking abstract red violet digital insect specimen sealed inside a cyan transparent containment cube, cyber analyst laboratory, tiny circuit pathways and isolated server racks, no actual code. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.

### passwords.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: A monumental polished metal vault lock surrounded by floating luminous cryptographic key fragments and intricate violet cyan circuits, premium cybersecurity game environment. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.

### deepfake.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: Two elegant abstract holographic human faces side by side, one cyan pixel grid and one violet fragmented mirror face, a forensic scanning beam revealing visual inconsistencies, dark cyber laboratory. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.

### privacy.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: A luminous cyan protective glass dome covering a miniature digital identity constellation of blank contact cards and personal data symbols, violet surveillance rays deflected away, detailed futuristic privacy fortress. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.

### terminal.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: A futuristic laptop with a dark terminal screen filled with abstract cyan glowing short command-line shapes without readable text, purple neon keyboard and isolated laboratory cables, safe training sandbox atmosphere. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.

### response.webp

Use case: stylized-concept. Asset type: landscape 4:3 illustration for one CyberQuest challenge laboratory card. Primary subject: A futuristic cyber incident command center with a luminous violet emergency beacon, cyan shield hologram and intricate network topology wall, glowing timeline of events, miniature sealed server nodes. Premium detailed cinematic 3D game art, midnight navy background, electric cyan and purple neon rim lighting, polished glass and dark titanium materials, restrained magenta accents, rich visual detail with clear central composition at thumbnail size. No text, no lettering, no logo, no numbers, no percentages, no UI panels, no card borders. This is artwork only, not a screenshot or interface.


## Part 2 — app/static/assets/training-lab.webp

Generated with the built-in imagegen tool as an additional asset. All original Part 1 assets were retained unchanged.

Use case: stylized-concept. Asset type: detailed illustration inside CyberQuest cybersecurity academy learning progress active training card. Create a premium cinematic 3D digital illustration of a futuristic laptop open in a dark cyber defense laboratory, large laptop angled three-quarter view with luminous cyan shield and padlock hologram on its screen, flowing network connection lines, purple code-like abstract shapes without readable text, precision glowing keyboard, purple overhead neon light bar, cyan lit server cabinets in background and subtle violet mist. Navy black palette with vivid violet and electric cyan rim lighting, polished premium gaming art. Composition landscape 4:3, laptop fills frame, tight crop, no people. No lettering, no branding, no logos, no UI panels, no percentages, no dashboard screenshot.

Generated using the built-in imagegen tool. The reference screenshot itself is not bundled or displayed by the application.

## Hero — app/static/assets/hero.webp

Use case: stylized-concept. Create an original wide 3:1 website banner illustration for CyberQuest cyber academy. No text, no typography, no UI panels, no buttons, no borders. Premium cinematic game key art, rich dark midnight navy, luminous cyan and violet. A mysterious friendly hooded cyber defender viewed from behind occupies center-right, cyan glowing shield emblem on the back of dark hoodie; enormous fantastical cyber academy castle on right with narrow Gothic spires, cyan crystalline apex, violet illuminated windows, neon glowing shield over main door and thin cyan orbital halo around towers. Night mountains, tiny futuristic city, violet aurora and cyan northern lights overhead. Left 40 percent mostly dark night sky and shadow mountain landscape, suitable for overlaying HTML text. Polished detailed 3D rendered digital painting, matches premium gaming dashboard aesthetic. Landscape extra wide composition.

## Sprite atlas — six individual WebP assets

Use case: stylized-concept. Asset type: transparent game illustration sprite atlas. Create a single clean sprite atlas, canvas 1536 by 1024, transparent background, exactly six separate high-detail 3D game objects with generous empty transparent gutters, laid out in 3 equal columns and 2 equal rows, each object fully contained in its cell and not touching others. No text or labels anywhere, no UI or panels. Consistent polished cute isometric premium cyber fantasy game render with vibrant purple/cyan neon light. Cell top left: grassy floating square island with tiny conifer trees and purple flag and stone path, green luminous edges. Cell top middle: futuristic small cybersecurity academy building with glowing cyan padlock on roof on a floating square island, vivid cyan neon edges. Cell top right: tall violet glowing server tower with multiple slotted server racks on a purple floating island, purple neon edges. Cell bottom left: dark slate blue locked fortress building on a gray floating island with silver padlock, subdued locked-level colors. Cell bottom middle: charming friendly small white and purple cyber robot NEXO with rounded head, black glass face with two cyan eyes, antennae, glowing cyan chest shield, waving with one hand, full body visible. Cell bottom right: an open futuristic laptop with a cyan magnifying glass hologram and abstract email cards over dark screen, violet/cyan glow. Every cell should be a coherent distinct asset and centered in the respective 512 by 512 cell, smaller with at least 30 px margins. No lettering, no watermark.

Final edit: Use case: background-extraction. Edit target: supplied six-cell sprite atlas. Remove all backdrop/background pixels and colored glow haze so the six distinct foreground objects each have genuinely transparent alpha backgrounds. Preserve all six objects and their exact placement in three columns two rows, preserving exact composition and size. Preserve island rocks trees flags, padlocks, server structures, robot body including antenna, and laptop. No new elements. Output true transparent PNG alpha, not black or checkerboard or any solid background. Keep each object separated in its current equal cell.

Final project assets: `island-green.webp`, `island-cyan.webp`, `island-purple.webp`, `island-locked.webp`, `nexo.webp`, `laptop.webp` in `app/static/assets/`.
## Settings — original decorative artwork, 2026-11-02

Generated using the built-in imagegen tool (fresh image generation, no reference input). Optimized as WebP; screenshot/UI text and controls are real HTML. Original source images remain in the local generated-images directory. Existing artwork is retained; the portrait reuses learning/academy.webp.

### app/static/assets/settings/banner.webp

Use case: stylized-concept. Final prompt:

Original ultra-wide cinematic cyberpunk academy illustration, landscape panorama, dark navy and electric purple color palette. Far right a spectacular luminous violet holographic GEAR floating above a circular black chrome pedestal, with circuit rings, tiny cyan sparks. Behind it a richly detailed futuristic neon academy skyline, skyscrapers and reflective wet floor, purple magenta lighting. Left 45 percent very dark uncluttered negative space, center soft architecture. Premium polished 3D gaming art, sophisticated and elegant. No text, no words, no menu, no interface, no branding, no watermark. Intended as a decorative website banner with real HTML text over the left side. Keep the entire glowing gear visible within frame.

### app/static/assets/settings/light.webp

Use case: stylized-concept. Final prompt:

Original landscape illustration for a light-theme thumbnail in a cyber academy application: futuristic elegant white glass academy city, bright ice blue and pale lavender holographic skyscrapers, clean marble terraces, very soft cyan luminous paths, reflective water, blue sky at dawn. Premium polished 3D videogame environment key art, detailed architecture, clean peaceful learning atmosphere. No text, no typography, no interface, no menus, no logos, no watermark. Landscape composition, no characters.

## Virtual Labs reference fidelity — 2026-11-04

Built-in imagegen mode, ten separate generations. Original images remain intact. New files: `app/static/assets/labs/reference-v3/` (9 card illustrations, 750×500 WebP, plus skyline.webp 1600×360). Total 637800 bytes. HTML/SVG provides all text, progress, bevel frames and controls. Illustrations only, no screenshot backgrounds.

### phishing

Output: `app/static/assets/labs/reference-v3/phishing.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: A premium three-quarter view laptop with a large glowing purple email envelope hovering above its screen, a curved magenta fishing hook above the envelope, tiny floating envelopes and a vivid pink triangular warning hologram by the keyboard.

### network

Output: `app/static/assets/labs/reference-v3/network.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: A large upright blue/cyan faceted transparent shield with a luminous padlock in its center, resting over concentric holographic purple circles on a circular black-metal pedestal. Floating cyan network nodes surround the shield.

### forensics

Output: `app/static/assets/labs/reference-v3/forensics.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: An angled premium laptop displaying a large cyan fingerprint hologram, a beautiful oversized magnifying glass leaning across its screen and holographic forensic data fragments floating around.

### malware

Output: `app/static/assets/labs/reference-v3/malware.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: A luminous magenta stylized virus with many round-tipped spikes, suspended inside a futuristic transparent cylindrical glass containment capsule on a wide purple chrome holographic pedestal, small floating analysis panes.

### passwords

Output: `app/static/assets/labs/reference-v3/passwords.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: A large elegant chrome padlock with electric violet glowing arch, three luminous asterisk symbols across its body, sitting on a circular layered purple holographic platform, tiny cyan security particles.

### deepfake

Output: `app/static/assets/labs/reference-v3/deepfake.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: A mysterious stylized anime hooded cyber investigator with face concealed in shadow except subtle pink eyes, typing on a laptop, layered holographic translucent face-profile scan panels behind the figure, neon violet edged cloak. Small nonthreatening illustrative educational scene.

### privacy

Output: `app/static/assets/labs/reference-v3/privacy.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: A radiant translucent cyan cloud with a large chrome padlock in front of it, beside a small cylindrical encrypted database, levitating above purple concentric holographic discs on a black chrome pedestal. Elegant cloud privacy collectible.

### terminal

Output: `app/static/assets/labs/reference-v3/terminal.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: An angled premium slim laptop, screen facing viewer, with readable-looking abstract cyan and green terminal code lines and a bright prompt chevron but no actual letters or words. Violet glowing keyboard, holographic command fragments, polished purple laboratory platform.

### response

Output: `app/static/assets/labs/reference-v3/response.webp`

Prompt:

Use case: stylized-concept. Asset type: standalone cybersecurity laboratory card illustration for CyberQuest. Create a detailed polished 3D anime-game cyberpunk collectible illustration, wide landscape 3:2 composition. Subject centered on the RIGHT HALF, occupying 60% of image, fully visible with generous edge space. LEFT THIRD mostly quiet dark plum with faint circuit traces, reserved for real HTML text. Dark futuristic cyber academy lab, precise chrome edges, violet/pink neon trims, elegant cyan holograms, controlled luminous highlights, saturated colors, crisp clear silhouette readable at 400px. A little reflective floor. Match luxurious Japanese cyberpunk gaming interface art, clean studio prop lighting, NOT photorealistic. No text, labels, UI panels, cards, borders, typography, percentages, logos, watermarks. Do not draw a website. Subject: A futuristic transparent emergency dome enclosing a vivid pink warning triangle with an exclamation mark, on a layered round purple holographic pedestal, a few floating alert chart panes, controlled bright pink light against dark purple.

### skyline

Output: `app/static/assets/labs/reference-v3/skyline.webp`

Prompt:

Use case: stylized-concept. Asset type: decorative panorama for a real HTML CyberQuest laboratory gallery, NOT a website screenshot. Very wide landscape composition, designed to crop to 5:1. A premium luminous purple Japanese anime cyberpunk city at night, intricate violet and cyan skyscrapers, beautiful full glowing violet moon near middle, violet reflective ground, restrained tiny sakura blossoms along far left and far right corners. On RIGHT third, a close-up elegant original anime young adult female cyber-agent with dark purple ponytail, subtle magenta highlights, black technical jacket, looking left toward the city, shoulders and head fully framed. LEFT third has quieter dark purple skyline/sky for real HTML heading. Clear vivid pink-purple rim lighting, cyan accent windows, rich sophisticated saturation, detailed polished anime-game key art, crisp and luminous but not blown out. No text, logos, letters, branding, UI, panels, cards, buttons, border, watermark. Only scenic artwork.

## Virtual Labs surrounding decor — 2026-11-04

Built-in imagegen, three separate transparent generations. Alpha channels verified (0–255, transparent corners), transparent padding trimmed, resized and encoded as WebP without background removal. Combined optimized size: 147336 bytes. Files in `app/static/assets/labs/decor-v1/`. The stage frame, petals, perspective floor and reflections are code-native SVG/CSS, not a full-page image.

### sakura

Output: `app/static/assets/labs/decor-v1/sakura.webp`

Prompt:

Use case: stylized-concept. Asset type: transparent decorative corner overlay for a purple cyberpunk academy website. A gorgeous detailed Japanese sakura branch arrangement growing from the TOP LEFT corner and trailing DOWN along the LEFT edge, clustered luminous lilac and pink five-petal cherry blossoms, a few deep purple leaves, elegant dark branches, a handful of detached pink petals. Dense upper-left corner, asymmetrical L shaped silhouette, center and lower-right largely empty. Bright soft magenta rim light and subtle cyan highlights, glossy polished 3D anime-game illustration matching luxurious cyberpunk collectible cards. Portrait 3:4 composition. ISOLATED ON A GENUINELY TRANSPARENT BACKGROUND. No filled background, no rectangle, no vignette, no frame, no text or logo. Entire branch grouping fits inside the image without clipping flowers.

### books

Output: `app/static/assets/labs/decor-v1/books.webp`

Prompt:

Use case: stylized-concept. Asset type: transparent lower-left decoration for a purple cyberpunk learning laboratory website. A beautiful compact stack of three chunky futuristic hardcover textbooks on a little low black chrome display platform, violet luminous page edges, black/navy covers with magenta and cyan metallic circuit corner protectors; a small slim laptop open on top displaying a simple violet shield symbol, and two pink sakura blossoms resting beside the stack. Three-quarter front view, perspective consistent with a polished cyberpunk tiled floor. Detailed premium 3D anime-game collectible illustration, bright purple/pink edge lighting and cyan accent glow, elegant high quality. Landscape 4:3. ISOLATED ON GENUINELY TRANSPARENT BACKGROUND. Full object with margin, no setting/background, no floor extending to a rectangle, no words, no watermark, no website UI.

### headphones

Output: `app/static/assets/labs/decor-v1/headphones.webp`

Prompt:

Use case: stylized-concept. Asset type: transparent lower-right decoration for a purple cyberpunk academy website. A beautiful premium over-ear gaming headset resting on a small low glossy black chrome display platform, deep navy shells with luminous violet/magenta concentric earcup rings, one earcup displays a simple tiny glowing shield emblem, cushioned headband arcing above, attached subtle microphone, tiny pink sakura blossom beside it. Front three-quarter perspective, matching reflective purple cyberpunk floor. Detailed polished 3D anime-game collectible render, luxurious precise surfaces, bright pink rim lighting and cyan highlights. Landscape 4:3. ISOLATED ON A GENUINELY TRANSPARENT BACKGROUND. Full object with ample margin, no scene background, no enclosing rectangle, no text, no logos, no website UI.

## Six-mode Settings reference — 2026-11-04

Built-in imagegen mode, nine separate generations; no CLI/API fallback. Optimized project assets: `app/static/assets/settings/reference-v3/` (236226 bytes total). Scene files use WebP; transparent holograms/crystals retain verified alpha. Hero artwork is decorative; all text, controls, cards and state are real HTML/CSS/JS. Existing light/dark previews, sakura overlay and headphones are reused from preserved project assets. The small moon and floor are CSS graphics.

### hero

Output: `app/static/assets/settings/reference-v3/hero.webp`

Prompt:

Use case: stylized-concept. Asset type: cinematic decorative hero banner for CyberQuest settings, not a website screenshot. Ultra wide 5:1 purple cyberpunk anime fantasy academy landscape at night. On the RIGHT half, magnificent luminous violet academy castle with cyan-tipped spires, a small simple glowing shield on central gate, an orbital holographic ring surrounding towers, violet full moon above. Branches of luminous pink sakura blossoms arc across TOP CENTER and upper RIGHT corner; a few petals drifting. LEFT 40% is quiet very dark purple sky and distant rocks, reserved for real HTML heading. Elegant magical sci-fi architecture, soft vivid neon, polished premium anime-game 3D key art, precise cinematic glow without white glare, subtle starfield. No text, letters, logos, user interface, controls, panels, cards, watermark. Actual illustration only.

### calm

Output: `app/static/assets/settings/reference-v3/calm.webp`

Prompt:

Use case: stylized-concept. Asset type: small landscape theme preview. Quiet pristine turquoise mountain lake at twilight, layered cyan mountains, a tiny soft moon, clean calm sky with a few clouds, subtle reflected light. Elegant polished anime-game environment art. Wide 2:1 landscape, simple readable at 160px, muted blue/teal hues, soothing, no characters, no text, labels, borders, logos or UI.

### pastel

Output: `app/static/assets/settings/reference-v3/pastel.webp`

Prompt:

Use case: stylized-concept. Asset type: small landscape theme preview. Dreamy soft pink and lavender mountain valley, cherry blossom trees framing edges, a distant elegant crystal academy, gentle pale rose sky and clouds, delicate pink reflections on water. Premium polished anime-game environment art. Wide 2:1 landscape, clean readable at 160px, no characters, text, labels, borders, logos or UI.

### focus

Output: `app/static/assets/settings/reference-v3/focus.webp`

Prompt:

Use case: stylized-concept. Asset type: small landscape theme preview. Minimal uncluttered snowy alpine peaks, clean pale blue sky, soft white clouds, navy and powder blue mountain silhouettes, serene clear light. Premium polished anime-game environment art. Wide 2:1 landscape, clean readable at 160px, no characters, text, labels, borders, logos or UI.

### cubes

Output: `app/static/assets/settings/reference-v3/cubes.webp`

Prompt:

Use case: stylized-concept. Asset type: small isolated holographic illustration for premium purple cyberpunk settings card. Polished detailed 3D anime-game collectible, elegant bright violet/cyan edges, luminous translucent glass, subtle orbital rings, studio render with generous margin. Object fills 75% of image, square composition. GENUINELY TRANSPARENT BACKGROUND. No scene backdrop, no text, letters, cards, user interface, logo or watermark. Subject: three stacked transparent glowing violet/cyan cubes floating at staggered angles, a thin violet orbital ellipse around their base.

### book

Output: `app/static/assets/settings/reference-v3/book.webp`

Prompt:

Use case: stylized-concept. Asset type: small isolated holographic illustration for premium purple cyberpunk settings card. Polished detailed 3D anime-game collectible, elegant bright violet/cyan edges, luminous translucent glass, subtle orbital rings, studio render with generous margin. Object fills 75% of image, square composition. GENUINELY TRANSPARENT BACKGROUND. No scene backdrop, no text, letters, cards, user interface, logo or watermark. Subject: a beautiful open holographic book, glowing lilac pages with fine abstract line engravings, thin magenta orbital ring, angled three-quarter view.

### access

Output: `app/static/assets/settings/reference-v3/access.webp`

Prompt:

Use case: stylized-concept. Asset type: small isolated holographic illustration for premium purple cyberpunk settings card. Polished detailed 3D anime-game collectible, elegant bright violet/cyan edges, luminous translucent glass, subtle orbital rings, studio render with generous margin. Object fills 75% of image, square composition. GENUINELY TRANSPARENT BACKGROUND. No scene backdrop, no text, letters, cards, user interface, logo or watermark. Subject: a small transparent beveled hexagonal prism containing a luminous universal accessibility human figure with outstretched arms, violet edge lights and subtle sparkles.

### globe

Output: `app/static/assets/settings/reference-v3/globe.webp`

Prompt:

Use case: stylized-concept. Asset type: small isolated holographic illustration for premium purple cyberpunk settings card. Polished detailed 3D anime-game collectible, elegant bright violet/cyan edges, luminous translucent glass, subtle orbital rings, studio render with generous margin. Object fills 75% of image, square composition. GENUINELY TRANSPARENT BACKGROUND. No scene backdrop, no text, letters, cards, user interface, logo or watermark. Subject: a beautiful small holographic purple terrestrial globe with defined continent silhouettes, two thin luminous pink/cyan orbital rings around the globe.

### crystals

Output: `app/static/assets/settings/reference-v3/crystals.webp`

Prompt:

Use case: stylized-concept. Asset type: transparent lower-left foreground prop for a purple cyberpunk academy settings page. A low rocky outcrop with a cluster of luminous amethyst crystal shards, soft purple and magenta leaves and tiny glowing blue crystals, one large crystal catching pink light. Elegant polished anime-game 3D illustration, controlled vivid purple/cyan glow, front three-quarter ground perspective, wide landscape silhouette 3:1, upper half mostly transparent. Full grouping with margins, isolated on a GENUINELY TRANSPARENT background. No scene, no text, no logo, no UI, no enclosing rectangle.


## Settings academy banner reference detail correction

Built-in imagegen, opaque illustration. Source: `C:/Users/HUAWEI MM/.codex/generated_images/01a19330-7494-72e3-89f4-b3c51d372284/exec-de13cca9-1d24-487e-bfea-d2c139f5b194.png`. Optimized copy: `app/static/assets/settings/reference-v4/academy-banner.webp` (119,746 bytes). No UI screenshot used as a page background.

Exact prompt:

Create ONLY an ornamental banner illustration for a functioning web interface, NOT a screenshot, no text, no letters, no UI, no icons or controls. Very wide panoramic 5:1 composition. Elegant polished anime 3D fantasy cyberpunk art. Deep midnight navy and purple environment, a luminous violet cyan cyber academy castle with pointed turrets and a glowing shield-shaped doorway on the RIGHT THIRD, small enough so all towers fit within the banner, purple orbital holographic rings, rocky mountain silhouettes under a starry sky. Large lavender full moon above-left of castle around 65% across the frame, delicate warm pink sakura tree branches hanging from top middle and upper right corners, a few petals. LEFT 45% remains low detail dark purple negative space for separately rendered HTML heading. A bright thin pink/lavender horizontal reflection along bottom. Match premium reference with soft readable lighting, well-defined objects, restrained bloom, detailed clean shapes, vivid lavender pink and cyan accents. No white background, no realistic photography. Entire scene is a single decorative background illustration, not an interface.


## Virtual Labs final gold-frame reference — 2026-11-06

Built-in imagegen mode. Original illustrative assets only; all frames, text, badges, buttons and data are live HTML/CSS/JS. Earlier assets remain preserved.

### phishing

Output: `app/static/assets/labs/reference-v5/phishing.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: a luminous violet translucent envelope with a small gold phishing hook caught in its upper edge, delicate smaller floating envelopes, pink warning triangle with exclamation mark on lower right, elegant polished metal. Do not use a laptop.

### network

Output: `app/static/assets/labs/reference-v5/network.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: a compact futuristic violet black Wi-Fi router with two slender antennas, three cyan wireless arcs above it, and a translucent violet cybersecurity shield on the right, cyan edge highlights.

### forensics

Output: `app/static/assets/labs/reference-v5/forensics.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: a bright cyan fingerprint hologram standing upright on a glossy oval scanning pedestal, a small blue padlock to its lower right and tiny evidence panels in the background. No magnifying glass.

### malware

Output: `app/static/assets/labs/reference-v5/malware.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: a slim violet futuristic laptop showing a bright pink malicious virus particle hologram, a magnifying glass angled across its lower right corner, cyan blue screen edges, pink detection light.

### passwords

Output: `app/static/assets/labs/reference-v5/passwords.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: a faceted transparent violet crystal security cube with a luminous cyan padlock inside, thin orange gold orbital rings around it, tiny holographic data cards next to the pedestal. Clear exquisite glass facets.

### deepfake

Output: `app/static/assets/labs/reference-v5/deepfake.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: an elegant adult anime woman's floating face with one half realistic purple anime shading and the other half a cyan 3D wireframe mesh, a violet scanning bracket and a tiny triangular video hologram lower left; no body, shoulders, or gore.

### privacy

Output: `app/static/assets/labs/reference-v5/privacy.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: a mysterious friendly stylized hooded cyber guardian with a fully shadowed face and two cyan glowing eyes, gloved hands held above a holographic data protection ring, small translucent user profile cards and small locks floating beside them. Educational cartoon, no weapons, not scary.

### terminal

Output: `app/static/assets/labs/reference-v5/terminal.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: an angled floating slim black virtual terminal screen with mint green command-line strokes and a small command prompt symbol, a large polished silver violet gear at its bottom right; no readable text, just abstract green code lines, vivid cyan aura.

### response

Output: `app/static/assets/labs/reference-v5/response.webp`.

Exact prompt:

A decorative illustration asset for ONE cybersecurity lab card, no text, no labels, no numbers, no frame, no buttons, no UI screenshot. Very wide landscape 3:1. Premium detailed glossy 3D holographic cyberpunk collectible art, sharp violet and electric cyan neon accents, restrained magenta glow, dark midnight purple. LEFT 48 percent completely quiet dark navy purple negative space. RIGHT 48 percent contains the subject fully visible at a three-quarter angle, sitting on a thin luminous concentric oval hologram pedestal. Background has subtle fine cyber circuits and large sweeping curved glass-panel arcs, no room interior, no furniture beyond specified objects. Avoid overbright white and visual noise. Subject: a luminous cyan violet wireframe globe floating above a thin purple concentric pedestal, red magenta incident paths circling it, a bright pink red warning triangle with exclamation mark in the lower right and a small forensic magnifier at the lower left.


## Virtual Labs academy/agent banner — 2026-11-06

Built-in imagegen mode. Optimized illustration: `app/static/assets/labs/reference-v4/academy-arena.webp` (189,350 bytes). Source and output are versioned; existing skyline preserved. Exact prompt:

Create a wide panoramic decorative banner illustration for a real HTML cybersecurity academy page, not a screenshot or UI. No text, no letters, no menus, no controls. Premium polished anime cyberpunk environment in midnight navy, vivid violet, soft neon magenta and electric cyan. Composition matches this specification exactly: left 40 percent mostly quiet dark navy space for separately rendered heading; center around 63 percent a futuristic academy gate with purple shield doorway, illuminated geometric towers, a violet holographic moon above and to the right, thin cyber city skyscrapers, small hovering drone, pink cherry blossom trees framing the gate; on far RIGHT 25 percent an elegant adult anime female cyber-agent portrait, long black purple hair in a high ponytail, purple headphones, dark armored jacket, three-quarter view looking left toward the gate, head fully visible, shoulder and upper torso visible. Blossoms at upper left and far right edges, delicate petals, clean stars. Hero objects are entirely within the panoramic image, balanced lighting, no overblown whites. The bottom ends in a dark navy gradient, architectural gate has a glowing violet road. Illustration only, not any UI layout, not reference screenshot. Wide 4:1 composition.


## Strict reference corrections — 2026-11-06

Built-in imagegen EDIT mode with the user-supplied reference `codex-clipboard-7e4225f1-2b91-4235-9241-5c2995d1cc16.png`. Only decorative artwork is derived; HTML renders all text, card bodies, filters, badges, profile values and controls. No complete screenshot is used as the interface or background.

### banner

Saved: `app/static/assets/labs/reference-v6/academy-scene.webp`.

Exact prompt:

Edit the supplied reference image to derive ONLY its upper decorative scenery as a clean web illustration asset. This is an art extraction/reconstruction task, not a redesign. Output a wide 5:1 banner showing the EXACT same anime female cyber-agent on the far right, same face, same pose, hair and black purple outfit, same purple academy gate in the center-right at the SAME relative scale, same small moon above the gate, same skyline, drone, sakura and blue-violet starry sky. Preserve the reference's original artistic style, vivid colors and proportions as faithfully as possible. The source region is the TOP 0–325 pixels of the reference: discard the entire lower nine-card area. Remove and inpaint ALL UI in that upper region: logo, words, title, flask icon, search bar, XP/profile controls, filters, buttons, so only the original illustrative scenery remains. LEFT 45% should be quiet dark navy/purple space where the removed HTML text was, with the original decorative futuristic room wall at the left edge. Do not enlarge the gate: in the reference it occupies only about 28% of the width. Female agent occupies the far right 25%, head and upper torso fully visible inside the banner. Do not add any new objects, text, labels, menu, cards, icons, border or controls. DO NOT output a screenshot or a web mockup; output an illustration asset for a real separately constructed HTML page.

### nexo

Saved: `app/static/assets/labs/reference-v6/nexo.webp`.

Exact prompt:

Using the provided reference image, isolate and faithfully reproduce ONLY the little NEXO robot mascot at the LOWER LEFT, on a genuinely transparent background. Match its exact look: cute glossy white lavender robotic cat ears, dark shiny rounded visor, two expressive cyan glowing eyes and small smile, small purple shield on chest, short rounded limbs, sitting/standing on the same layered black-violet neon circular pedestal. Preserve its original silhouette, pose, materials, proportions and reference color palette. The mascot should fill a vertical portrait image from top ears to base of pedestal, with small transparent padding. No surrounding webpage, no text, no LAB cards, no city, no flowers, no frame. Do not redesign the character, just cleanly recover this exact decorative robot-and-pedestal asset.

### frame

Saved: `app/static/assets/labs/reference-v6/frame.webp`.

Exact prompt:

From the supplied reference, extract/reconstruct ONLY the outer ornamental FRAME of the first laboratory card (the left card in the first row), as a genuinely transparent PNG asset. Preserve its EXACT beveled layered violet titanium and glass frame style, thin glowing magenta/lavender edge lines, gold/copper metallic cap on the upper left and lower right, and the small raised violet panel with three tiny white glowing marks at the upper right. Same wide card proportions, about 2.75:1. Outer silhouette has small angled corner cuts. All center space must be TRANSPARENT. Remove ALL text (including LAB-01), all badges, the entire envelope illustration, and all three buttons from the card; do not leave empty label/button shapes. Output only the metal/glass outer frame and corner ornamentation, no central background, no webpage, no city, no flowers, no character, no shadow rectangle. Keep the frame thin: around 3–7 percent of card height at each edge. This is a decorative border asset layered over real HTML components, not a screenshot or complete card mockup. Do not invent any new embellishment.


## Home reference correction — 2026-11-16



Built-in ImageGen was used. The supplied Dashboard image served as the visual reference. Generated assets were resized and encoded as WebP, preserving NEXO transparency.

### NEXO tablet

Saved file

`C:/Users/HUAWEI MM/Documents/Codex/2026-11-01/build-part-1-the-main-dashboard/outputs/CyberQuest/app/static/assets/home/nexo-tablet-v3.webp`

Prompt

Use case: background-extraction. Create a faithful isolated cutout of ONLY the smiling NEXO robot and the blue-purple holographic tablet in the bottom-left of the supplied CyberQuest reference. Reproduce its actual design and pose extremely closely: round white and violet metallic head, glossy black smiling face with two cyan curved happy eyes, purple and cyan large headphones and two short antennae, white-and-purple torso and arms, robot looking right and holding a transparent angled cyan glass holographic tablet in its raised right hand. Three-quarter view from left. Upper body in foreground, cropped around waist, as in the reference. Keep the same purple, hot pink and cyan rim lighting. Transparent background, no scenery, no flowers, no podium, no text, no NEXO sign, no plaque, no frame. This will overlay a real functional HTML assistant button. Keep the robot large, centered, fully within canvas including tablet. Landscape canvas aspect about 1.2:1.

### Mission scene

Saved file

`C:/Users/HUAWEI MM/Documents/Codex/2026-11-01/build-part-1-the-main-dashboard/outputs/CyberQuest/app/static/assets/home/mission-hood-v3.webp`

Prompt

Use case: stylized-concept. Asset type: illustration inside the middle bottom mission card in a real HTML web dashboard. Use the supplied reference ONLY to faithfully recreate the artwork INSIDE the bottom center 'Қазіргі миссия' card. Render just that scene, without its frame, any letters, captions, buttons or UI overlays. Panoramic 3:1 landscape. In the center a mysterious adult cyber agent in a dark black hood with violet glowing eyes, focused gaze straight at the viewer. Hood covers most of his face, mysterious and cinematic. Around him detailed tilted transparent futuristic computer monitors covered in nontextual magenta/cyan graphical circuits and email symbols, hot pink screens lighting his hood, deep midnight navy background, purple neon cyberpunk anime style matching reference precisely. Figure framed chest up, head centered upper half, intense pink-violet rim light. Absolutely no text, no labels, no words, no card border.
