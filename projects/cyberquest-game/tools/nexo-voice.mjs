// Records NEXO's lines for a page of the second platform (obb-project/CyberQuest).
//   node tools/nexo-voice.mjs auth                      Gemini voice (paid; the owner chose it on 2026-12-20), changed lines only
//   node tools/nexo-voice.mjs auth --engine=edge        free Kazakh neural voice
//   node tools/nexo-voice.mjs auth --try=Leda,Zephyr --keys=welcome,peek   samples into .cache/obb/voice-try, the page is not touched
// Reads app/static/js/<page>/lines.js and writes app/static/assets/<page>/voice/<key>.mp3 + index.json (key → file version).
// The Gemini key stays inside tools/site-api.mjs and is never printed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { speak, voiceTools } from './site-api.mjs';

const VOICE = 'Laomedeia', YOUNG = 1.2; // a youthful voice, then lifted a little so that a small robot child speaks
const args = process.argv.slice(2), option = name => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1], page = args.find(a => !a.startsWith('--')) ?? 'auth', engine = option('engine') ?? 'gemini';
const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), root = path.join(here, 'obb-project/CyberQuest/app/static');
const { lines } = await import('data:text/javascript;base64,' + fs.readFileSync(path.join(root, `js/${page}/lines.js`)).toString('base64'));

// how each mood sounds, and the lines that need their own acting
const MOOD = { joy: 'bursting with joy, a big smile in the voice, bouncing with excitement', happy: 'cheerful, warm and welcoming, smiling', proud: 'proud and delighted, as if a best friend has just won a prize', wow: 'wide-eyed surprise, a tiny gasp, then playful', calm: 'friendly, soft and curious, still smiling', think: 'thoughtful and curious, slower, as if solving a little riddle together', sad: 'tender and caring, gently comforting a friend, never gloomy, with hope at the end' };
const ACT = {
  welcome: 'meeting a new friend for the first time: a ringing, happy hello, then proudly says its own name', password: 'covering its eyes with its hands and giggling, playful and a bit mischievous', peek: 'a startled little gasp, then playful, funny worry, spoken clearly and not whispered',
  young: 'talking very tenderly to a six-year-old, sweet and kind', poke1: 'tickled and startled, laughing', poke3: 'a wise little detective sharing a secret, slowly and meaningfully', code: 'excited as if a letter is flying through the sky, then mock-serious at the end',
  success: 'triumphant, the great door is opening, a shout of joy', demoGo: 'an adventure begins, a joyful call to run together', strong: 'amazed and very impressed', match: 'quick, happy, like a high five', avatar: 'delighted, like admiring a beautiful toy', wrong: 'warm sympathy, then cheering the friend up', exists: 'a happy surprise at meeting an old friend',
};
const SAY = [['CyberQuest', 'Сайбер Квест'], ['NEXO', 'Нексо'], ['«', ''], ['»', '']]; // Latin names are spelled the way people say them
const notes = (key, emotion, text) => `# AUDIO PROFILE: NEXO
A small, adorable robot child, like a lively nine-year-old girl: a high, light, clear and sparkling young voice. The hero of an animated film, never an announcer, never a teacher and never an adult: even calm or caring lines are said by a child.

### DIRECTOR'S NOTES
Language: Kazakh, natural native pronunciation and living conversational intonation.
Acting: ${ACT[key] ?? MOOD[emotion] ?? MOOD.happy}. Let the melody of the voice rise and fall, with real feeling on the important words.
Pace: lively but clear; every word to the very end.
Speak ONLY the transcript below, exactly as written. Do not read these notes, headings or any English words.

#### TRANSCRIPT
${text}`;

async function record(key, line, voiceName, lift) {
  const env = voiceTools.readEnv(), text = SAY.reduce((t, [a, b]) => t.replaceAll(a, b), line.text); if (!env.GEMINI_API_KEY) throw new Error('Gemini кілті жоқ (AYU-KEY.cmd)');
  const data = await voiceTools.gemini(env.AYU_TTS_MODEL, { contents: [{ role: 'user', parts: [{ text: notes(key, line.emotion, text) }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } } }, env.GEMINI_API_KEY, 60000);
  const sound = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data; if (!sound) throw new Error('no audio');
  const pcm = voiceTools.cleanSpeech(Buffer.from(sound, 'base64')), seconds = pcm.length / 48000, u = data.usageMetadata ?? {}; used.in += u.promptTokenCount ?? 0; used.out += u.candidatesTokenCount ?? 0;
  if (seconds < text.length / 30 || seconds > text.length / 6 + 2) throw new Error(`odd length ${seconds.toFixed(1)} s for ${text.length} letters`); // cut short, or the notes were read aloud
  const filter = `asetrate=${Math.round(24000 * lift)},aresample=44100:resampler=swr,atempo=${(1 / lift * 1.02).toFixed(4)},highpass=f=110,treble=g=2:f=6500,loudnorm=I=-16:TP=-1.5:LRA=9,aresample=44100`;
  return voiceTools.run(voiceTools.ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', '-af', filter, '-codec:a', 'libmp3lame', '-b:a', '96k', '-f', 'mp3', 'pipe:1'], pcm);
}
async function patient(...a) {for (let n = 0; ; n++) try {return await record(...a);} catch (e) {if (n === 3) throw e; console.log(`  ${a[0]}: ${e.message.slice(0, 160)} — again`); await new Promise(r => setTimeout(r, 4000 * (n + 1)));}}
const used = { in: 0, out: 0 }, keys = option('keys')?.split(',') ?? Object.keys(lines);

if (option('try')) {
  const out = path.join(here, '.cache/obb/voice-try'); fs.mkdirSync(out, { recursive: true });
  for (const name of option('try').split(',')) for (const key of keys) {fs.writeFileSync(path.join(out, `${name}-${key}.mp3`), await patient(key, lines[key], name, Number(option('lift') ?? YOUNG))); console.log(name, key);}
} else {
  const out = path.join(root, `assets/${page}/voice`); fs.mkdirSync(out, { recursive: true }); const voice = option('voice') ?? VOICE, file = path.join(out, 'index.json'), index = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; let made = 0;
  const queue = Object.entries(lines), worker = async () => {for (let next; (next = queue.shift());) {
    const [key, line] = next;
    const id = crypto.createHash('sha1').update(engine === 'edge' ? 'edge' + line.emotion + line.text : [voice, YOUNG, notes(key, line.emotion, line.text)].join('|')).digest('hex').slice(0, 8), target = path.join(out, key + '.mp3');
    if (args.includes('--again') && option('keys') && !keys.includes(key)) continue;
    if (index[key]?.startsWith(id) && fs.existsSync(target) && !(option('keys') && keys.includes(key) && args.includes('--again'))) continue;
    fs.writeFileSync(target, engine === 'edge' ? (await speak(SAY.reduce((t, [a, b]) => t.replaceAll(a, b), line.text), 'explain', { force: 'edge', gender: 'female' })).audio : await patient(key, line, voice, YOUNG));
    index[key] = id; fs.writeFileSync(file, JSON.stringify(index)); made++; // saved after every line: a stop loses nothing that was paid for
  }};
  await Promise.all(Array.from({ length: Number(option('jobs') ?? 1) }, worker)); // --jobs=5 records several lines side by side
  for (const key of Object.keys(index)) if (!lines[key]) {delete index[key]; fs.rmSync(path.join(out, key + '.mp3'), { force: true });}
  for (const key of Object.keys(index)) index[key] = `${index[key].slice(0, 8)}-${crypto.createHash('sha1').update(fs.readFileSync(path.join(out, key + '.mp3'))).digest('hex').slice(0, 6)}`; // another take is another address: no stale sound from the browser cache
  fs.writeFileSync(file, JSON.stringify(index)); console.log(`${page}: ${Object.keys(lines).length} lines, ${made} recorded`);
}
if (used.out) console.log(`tokens: ${used.in} in, ${used.out} out`);
