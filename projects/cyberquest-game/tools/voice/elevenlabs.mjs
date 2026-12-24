// S7 (owner: «көмекшілерден басқа барлық кейіпкердің дауысы адамдікіндей шынайы болсын — ElevenLabs деңгейінде»).
// Fetches the human characters' lines from ElevenLabs with the owner's own account; tools/voice/generate.py then turns
// them into the game's voice files (loudness, effects such as MASK's, lip-sync frames, Opus) exactly like the Piper
// lines. The companions (PIXEL, FROST, BOLT, SHADOW) stay on Piper with their robot effect.
//
// The API key is the owner's: put it yourself in D:\CyberQuest-Game\.env.local as  ELEVENLABS_API_KEY=...
// (git-ignored; this script never prints it). Usage:
//   node tools/voice/elevenlabs.mjs voices            → lists the account's voices (assets-src/voice-human/voices.json)
//   node tools/voice/elevenlabs.mjs test              → 4 sample lines × 2 models → docs/voice-test/*.mp3 to listen to
//   node tools/voice/elevenlabs.mjs gen [--only id…]  → every line of a character with an "el" voice in cast.json
//                                                        → assets-src/voice-el/<id>.mp3 (unchanged lines are skipped)
//   node tools/voice/elevenlabs.mjs usage             → characters this would send, and the account's quota
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const RAW = path.join(ROOT, 'assets-src', 'voice-human'); // shared with tools/voice/neural.py
const API = 'https://api.elevenlabs.io/v1';
const [cmd = 'usage', ...args] = process.argv.slice(2);

function apiKey() {
  const f = path.join(ROOT, '.env.local');
  const line = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).find(l => l.trim().startsWith('ELEVENLABS_API_KEY=')) : null;
  const k = line?.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '') || process.env.ELEVENLABS_API_KEY;
  if (!k) { console.error('No key: put ELEVENLABS_API_KEY=... into D:\\CyberQuest-Game\\.env.local (it is git-ignored).'); process.exit(1); }
  return k;
}
async function call(p, init = {}) {
  const r = await fetch(API + p, { ...init, headers: { 'xi-api-key': apiKey(), ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers } });
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r;
}
const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'voice', 'script.json'), 'utf8'));
const cast = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'voice', 'cast.json'), 'utf8'));
const charOf = who => cast.characters.find(c => who.startsWith(c.who));
const ROBOTS = /^(PIXEL|FROST|BOLT|SHADOW)/;
const human = script.lines.filter(l => !ROBOTS.test(l.who));

async function tts(text, voice, model, out, settings = {}) {
  const r = await call(`/text-to-speech/${voice}?output_format=mp3_44100_128`, { method: 'POST', body: JSON.stringify({ text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, ...settings } }) });
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
}
async function voices() {
  const v = (await (await call('/voices')).json()).voices.map(x => ({ id: x.voice_id, name: x.name, category: x.category, ...x.labels }));
  fs.mkdirSync(RAW, { recursive: true }); fs.writeFileSync(path.join(RAW, 'voices.json'), JSON.stringify(v, null, 1));
  return v;
}
/** a voice for a character by gender / age labels (for the test, before cast.json has chosen ones) */
const pick = (list, gender, age) => list.find(v => v.gender === gender && (!age || (v.age ?? '').includes(age))) ?? list.find(v => v.gender === gender) ?? list[0];

if (cmd === 'voices') {
  for (const v of await voices()) console.log(`${v.id}  ${v.name.padEnd(22)} ${v.gender ?? ''} ${v.age ?? ''} ${v.accent ?? ''} ${v.description ?? ''}`);
} else if (cmd === 'usage') {
  const el = human.filter(l => charOf(l.who)?.el), chars = n => n.reduce((s, l) => s + l.text.length, 0);
  console.log(`human lines: ${human.length} (${chars(human)} characters); with an "el" voice in cast.json: ${el.length} (${chars(el)} characters)`);
  if (fs.existsSync(path.join(ROOT, '.env.local'))) {
    const s = await (await call('/user/subscription')).json();
    console.log(`account: ${s.tier} plan, ${s.character_count} / ${s.character_limit} characters used this period`);
  }
} else if (cmd === 'test') {
  const list = await voices(), out = path.join(ROOT, 'docs', 'voice-test');
  const take = who => human.find(l => l.who.startsWith(who));
  const samples = [['Капитан Арман', pick(list, 'male', 'middle')], ['Дамир', pick(list.filter(v => v !== pick(list, 'male', 'middle')), 'male', 'middle')], ['Мира', pick(list, 'female', 'young')], ['KAI', pick(list, 'male', 'young')]];
  for (const model of ['eleven_multilingual_v2', 'eleven_v3']) for (const [who, v] of samples) {
    const l = take(who); if (!l || !v) continue;
    const f = path.join(out, `${who.replace(/\s+/g, '_')}-${model}.mp3`);
    try { await tts(l.text, v.id, model, f); console.log(`${path.relative(ROOT, f)}  (${v.name})  «${l.text.slice(0, 60)}»`); }
    catch (e) { console.log(`${who} ${model}: ${e.message}`); }
  }
} else if (cmd === 'gen') {
  const only = args[0] === '--only' ? new Set(args.slice(1)) : null; let made = 0, skip = 0;
  for (const l of human) {
    const c = charOf(l.who); if (!c?.el || (only && !only.has(l.id))) continue;
    const model = c.elModel ?? cast.elModel ?? 'eleven_multilingual_v2', h = crypto.createHash('sha1').update(JSON.stringify([l.text, c.el, model, c.elSettings ?? {}])).digest('hex').slice(0, 10);
    const f = path.join(RAW, `${l.id}.mp3`), meta = f + '.json';
    if (fs.existsSync(f) && fs.existsSync(meta) && JSON.parse(fs.readFileSync(meta, 'utf8')).h === h) { skip++; continue; }
    await tts(l.text, c.el, model, f, c.elSettings); fs.writeFileSync(meta, JSON.stringify({ h, who: l.who, model }));
    console.log(`${++made} ${l.id} ${l.who.slice(0, 14)}  ${l.text.slice(0, 70)}`);
  }
  console.log(`done: ${made} fetched, ${skip} unchanged → assets-src/voice-el; now run tools/voice/generate.py`);
} else console.log('commands: voices · test · gen [--only id…] · usage');
