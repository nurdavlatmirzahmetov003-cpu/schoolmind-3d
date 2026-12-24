// Seeds a demo class for the teacher view: node tools/tests/m10-seed-class.mjs <CLASS-CODE> [base]
// Four throw-away students (…@cq.local) with different progress; prints their emails (password Test-pass-2040).
const [code, BASE = 'http://127.0.0.1:5190'] = process.argv.slice(2);
if (!code) { console.error('usage: m10-seed-class.mjs <CLASS-CODE>'); process.exit(1); }
const tag = Date.now().toString(36).slice(-4);
const kids = [
  { nick: 'Айару', age: 9, stars: [3, 3, 2, 3, 2, 3, 2, 3, 3, 3], codex: 10 },
  { nick: 'Ерасыл', age: 12, stars: [3, 2, 2, 1, 2, 0, 0, 0, 0, 0], codex: 4 },
  { nick: 'Дана', age: 13, stars: [3, 3, 3, 3, 3, 2, 3, 0, 0, 0], codex: 7 },
  { nick: 'Нұрлан', age: 11, stars: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0], codex: 1 },
];
const CODEX = ['sms', 'phishing', 'password', 'code', 'gamescam', 'voice', 'privacy', 'malware', 'stranger', 'incident'];
for (const k of kids) {
  let cookie = '';
  const call = async (path, method, body) => { const r = await fetch(BASE + '/api' + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }); const s = r.headers.get('set-cookie'); if (s) cookie = s.split(';')[0]; return r.json(); };
  const email = `seed-${tag}-${k.nick.length}${k.age}@cq.local`;
  const r = await call('/auth/register', 'POST', { nickname: `${k.nick}_${tag}`, email, password: 'Test-pass-2040', age: k.age, classCode: code });
  if (!r.profile) { console.log('failed', k.nick, r); continue; }
  const p = r.profile, tier = r.user.tier, stars = Object.fromEntries(k.stars.map((v, i) => [i + 1, v]).filter(([, v]) => v > 0));
  p.chapters = { [tier]: { unlocked: Object.keys(stars).length + 1, stars } }; p.codexRead = CODEX.slice(0, k.codex);
  p.evidence = ['ev_bracelet', 'ev_phone', 'ev_usb', 'ev_keycard', 'ev_qr', 'ev_recorder', 'ev_photo', 'ev_chip', 'ev_router', 'ev_token'].slice(0, Object.keys(stars).length);
  p.stats.playSeconds = 600 + Object.keys(stars).length * 900; p.level = 2 + Object.keys(stars).length * 2;
  await call('/profile', 'PUT', { profile: p, rev: r.rev });
  console.log(`${k.nick}_${tag}  ${email}`);
}
