// Clean background plates from the owner's approved reference screens (reference/final-v52) with the owner's
// Vertex AI key (.env.local). The model removes baked-in UI (text, buttons, menus) and redraws the plate at 2K;
// every real label and control is then built in HTML on top.
//   node tools/plates/make-plate.mjs <name>        (see PLATES below; writes tools/plates/out/<name>.png)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '../..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)
  .filter(l => l.includes('=') && !l.startsWith('#')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const MODEL = 'gemini-3-pro-image';
const KEEP = 'Keep everything else exactly as in the reference: same composition, camera, positions, sizes, colours, lighting, art style and characters. Do not add any new text, letters, logos, watermarks or UI. Output a clean, sharp, high-detail 16:9 image.';

const PLATES = {
  login: {
    ref: '01-Login-and-registration.jpg',
    ask: 'Remove from this login screen the whole central login card (the dark chamfered panel with the tabs "Кіру", "Тіркелу", "Қонақ", the email and password fields, the gradient "Кіру" button, the word "немесе" and the "Демо режим" button) AND the four characters together with the big CYBERQUEST logo at the top. Where they were, continue the scene naturally: soft billowing violet and lilac storm clouds over the night neon city, the tall glowing tower in the top centre, the cherry tree street on the left and the neon bridge on the right, misty clouds rolling over the lower middle. The centre should be an empty cloudy area (a calm place where a card and a logo will be placed later).',
  },
  home: {
    ref: '07-Home-team-facing-front.jpg',
    ask: 'Remove all user-interface elements from this game home screen: the top navigation bar (house icon, the words "Басты бет", "Астрапорт", "Оқу", "Жетістіктер", the gear icon, the vertical divider and the glowing underline), the small CYBERQUEST logo with four characters in the top-left corner, the large title text "Киберәлемге саяхат", the short cyan line under it, and both buttons on the left (the gold "Астрапортты ашу" button and the outlined "Оқуды жалғастыру" button). Repaint those areas as the continuous night background that would be behind them: deep navy-blue sky with soft purple clouds and fog, matching the surrounding painting seamlessly. The left third must become calm dark navy space with soft clouds.',
  },
  learning: {
    ref: '09-Learning-new.jpg',
    ask: 'Remove all user-interface text from this 3D courtyard: the "CYBERQUEST LEARNING" logo and the word "Оқу" at the top-left with its divider, the rounded card with "Phishing Detection", "Фишингті анықтау" and the "Бастауыш" pill, the three level buttons at the top-right ("Бастауыш", "Орта", "Жоғары"), the "Әзірленуде" pill, and the "Сабақты аяқтау" button at the bottom-right. Keep the three ornate gold-framed sign plaques above the presentation alcove, the infographic terrace and the cinema, but make each plaque completely blank (smooth dark navy enamel inside the gold frame, no letters). Repaint the removed areas with the courtyard behind them (flowers, stone, sky, city, floor).',
  },
  achievements: {
    ref: '06-Achievements-rewards-and-daily-XP.jpg',
    ask: 'Remove all user-interface text and the right-hand card from this trophy hall: the big title "Жетістіктер" and its glowing underline, the "Жалпы XP | 240 XP" pill with its laurel branches, and the whole "Күнделікті бонус" card on the right (card frame, title, chest, dots, "3 күн қатарынан" text and the "+20 XP алу" button) — repaint that right area as the continuing hall (marble column, arch, purple flowers, clouds and the neon city behind). On the three pedestals keep the gold key, the book medal and the puzzle medallion, and keep the three label plates under them but make the plates completely blank (no text, no check marks, no gem icons).',
  },
  settings: {
    ref: '08-Settings-new.jpg',
    ask: 'Remove every user-interface element from this settings screen: the CYBERQUEST logo, the "Баптаулар" title frame, the "Профиль" button, and both large panels (theme panel with Tokyo Neon and Sakura Pop pictures, font and text-size controls; the sound panel with toggles, sliders and the learning-direction dropdown). Repaint the whole picture as the uninterrupted neon cyberpunk city street at night behind them: glowing towers, the central tower with rings, shop signs, purple fog at the bottom. No panels, no frames, no text.',
  },
  astraport: {
    ref: '05-Astraport-lesson-gates.jpg', crop: [0, 0, 1600, 522],
    ask: 'This is the top strip of a game map. Turn it into one complete 16:9 map scene by extending the sky above and the clouds below so the whole scene fits naturally (do not stretch). Remove all user-interface elements: the CYBERQUEST logo, the navigation bar ("Басты бет", "Астрапорт", "Оқу", "Жетістіктер" and their icons), the title "Астрапорт" with its ornament, the "Аккаунт" pill, all five round padlock badges on the islands, and the callout card "Алдымен сабақты аяқта" with the gold "Сабаққа өту" button. Keep the five floating islands, the golden swirling portal gate, the boy standing on the round brass landing, the golden orbit ring, the clouds and the neon city exactly as they are.',
  },
};

async function makePlate(name) {
  const p = PLATES[name];
  if (!p) throw Error('unknown plate ' + name);
  let image = fs.readFileSync(path.join(ROOT, 'reference/final-v52', p.ref));
  if (p.crop) {
    const { execFileSync } = await import('node:child_process');
    const tmp = path.join(ROOT, 'tools/plates/out', name + '-src.png');
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    const [x, y, w, h] = p.crop;
    execFileSync(path.join(ROOT, 'tools/ffmpeg/build/bin/ffmpeg.exe'), ['-hide_banner', '-loglevel', 'error', '-y', '-i',
      path.join(ROOT, 'reference/final-v52', p.ref), '-vf', `crop=${w}:${h}:${x}:${y}`, tmp]);
    image = fs.readFileSync(tmp);
  }
  const mime = p.crop ? 'image/png' : 'image/jpeg';
  const body = {
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data: image.toString('base64') } }, { text: p.ask + ' ' + KEEP }] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '16:9', imageSize: '2K' } },
  };
  const url = `https://aiplatform.googleapis.com/v1/publishers/google/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw Error(`${r.status} ${JSON.stringify(j).replaceAll(env.GEMINI_API_KEY, '***').slice(0, 300)}`);
  const part = j.candidates?.[0]?.content?.parts?.find(x => x.inlineData);
  if (!part) throw Error('no image: ' + JSON.stringify(j).slice(0, 300));
  const out = path.join(ROOT, 'tools/plates/out', name + '.png');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(part.inlineData.data, 'base64'));
  console.log(name, out, Math.round(fs.statSync(out).size / 1024) + ' KB', j.usageMetadata?.totalTokenCount);
}

for (const name of process.argv.slice(2)) await makePlate(name).catch(e => console.error(name, 'FAILED', e.message));
