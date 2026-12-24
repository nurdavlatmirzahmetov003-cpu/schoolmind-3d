// S4 G1: render the 3D gallery's card portraits → public/thumbs/<model>.webp (repo root public, the game's publicDir)
// Needs the dev server (npm run dev, :5180) and a Chrome with remote debugging, e.g.
//   chrome --headless=new --remote-debugging-port=9333 --user-data-dir=<temp> --use-angle=d3d11 --enable-gpu http://localhost:5180/
// usage: node tools/pipeline/thumbs.mjs [model ...]   (no models: all of them)   [--port 9333]
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), pi = args.indexOf('--port'), port = pi >= 0 ? Number(args.splice(pi, 2)[1]) : 9333;
const only = new Set(args);
const out = path.resolve('public/thumbs'); fs.mkdirSync(out, { recursive: true });

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find(t => t.type === 'page' && t.url.includes('localhost:5180'));
if (!page) throw new Error('open http://localhost:5180/ in the debug Chrome first');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const evaluate = async expr => {
  const i = ++id; const r = await new Promise(res => { pend.set(i, res); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: `(async () => (${expr}))()`, awaitPromise: true, returnByValue: true, timeout: 120000 } })); });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'page error');
  return r.result?.result?.value;
};

const models = (await evaluate(`(await import('/src/dev/thumbs.ts')).thumbList()`)).filter(([m]) => !only.size || only.has(m));
console.log(`${models.length} models`);
let n = 0;
for (const [model, front] of models) {
  const r = await evaluate(`(await import('/src/dev/thumbs.ts')).renderThumb(${JSON.stringify(model)}, ${front})`);
  const buf = Buffer.from(r.url.split(',')[1], 'base64');
  fs.writeFileSync(path.join(out, `${model}.webp`), buf);
  console.log(`${++n}/${models.length} ${model} ${r.kind} ${(buf.length / 1024).toFixed(0)} KB`);
}
ws.close();
