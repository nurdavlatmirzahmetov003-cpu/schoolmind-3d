// M10 server check: teacher + class code, students, friends, leaderboard (all / week / friends / class), mail, teacher
// view, certificate issue + verify, and that a client cannot write its own score. Run with the server up:
//   node tools/tests/m10-server-check.mjs [http://127.0.0.1:5190]
// Creates throw-away accounts (m10-…@cq.local).
const BASE = process.argv[2] || 'http://127.0.0.1:5190';
const out = []; const ok = (name, cond, info = '') => out.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`);
const tag = Date.now().toString(36).slice(-5);

function client() {
  let cookie = '';
  return async (path, method = 'GET', body) => {
    const r = await fetch(BASE + '/api' + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
}
const reg = async (c, nick, age, extra = {}) => c('/auth/register', 'POST', { nickname: nick, email: `m10-${nick.toLowerCase()}@cq.local`, password: 'Test-pass-2040', age, ...extra });

const teacher = client(), a = client(), b = client();
let r = await reg(teacher, `T${tag}`, 35, { role: 'teacher' });
ok('teacher registers', r.status === 200 && r.data.user.role === 'teacher' && /^CQ-[0-9A-F]{6}$/.test(r.data.user.classCode), r.data.user?.classCode);
const code = r.data.user.classCode;
r = await reg(client(), `Kid${tag}`, 12, { role: 'teacher' }); ok('a child cannot register as teacher', r.status === 400);
r = await reg(client(), `Bad${tag}`, 12, { classCode: 'CQ-000000' }); ok('unknown class code is refused', r.status === 400);
r = await reg(a, `Aru${tag}`, 12, { classCode: code.toLowerCase() }); ok('student A joins the class', r.status === 200 && r.data.user.classCode === code);
let profA = r.data.profile, revA = r.data.rev;
r = await reg(b, `Bek${tag}`, 13); ok('student B without class', r.status === 200); let profB = r.data.profile, revB = r.data.rev;

// progress: A clears chapters 1–10 (tier 2), B clears 1–3
profA.chapters = { 2: { unlocked: 11, stars: Object.fromEntries([...Array(10)].map((_, i) => [i + 1, 3])) } }; profA.evidence = ['ev_phone', 'ev_usb']; profA.codexRead = ['sms', 'phishing']; profA.achievements = ['first_case'];
r = await a('/profile', 'PUT', { profile: { ...profA, score: 999999 }, rev: revA }); ok('A saves progress', r.status === 200); revA = r.data.rev;
profB.chapters = { 2: { unlocked: 4, stars: { 1: 2, 2: 2, 3: 1 } } };
r = await b('/profile', 'PUT', { profile: profB, rev: revB }); ok('B saves progress', r.status === 200);

r = await a('/leaderboard?scope=all'); const meA = r.data.me;
ok('leaderboard computes A from the profile (not the sent «score»)', meA && meA.points === 30 * 100 + 2 * 150 + 2 * 40 + 1 * 25, `points ${meA?.points}`);
ok('leaderboard has no emails', r.status === 200 && !JSON.stringify(r.data).includes('@'));
r = await a('/leaderboard?scope=week'); ok('weekly board: a new player\'s gain this week counts', r.status === 200 && r.data.me?.points === meA.points, `week ${r.data.me?.points}`);
r = await a('/leaderboard?scope=class'); ok('class board shows only A', r.data.rows.length === 1 && r.data.rows[0].nickname === `Aru${tag}`);
r = await b('/leaderboard?scope=class'); ok('B (no class) gets a note', r.data.rows.length === 0 && !!r.data.note);
r = await teacher('/leaderboard?scope=all'); ok('teacher is not on the board', !r.data.rows.some(x => x.nickname === `T${tag}`));

// friends
r = await a('/friends', 'POST', { nickname: `bek${tag}` }); ok('A sends a friend request (nickname case-insensitive)', r.status === 200 && r.data.status === 'pending');
r = await a('/friends', 'POST', { nickname: `Bek${tag}` }); ok('duplicate request refused', r.status === 409);
r = await a('/friends', 'POST', { nickname: `T${tag}` }); ok('teachers cannot be added as friends', r.status === 404);
r = await b('/mail'); ok('B gets the friend-request mail + news', r.data.mail.some(m => m.kind === 'friend') && r.data.mail.some(m => m.kind === 'news'));
r = await b('/friends'); const inc = r.data.incoming[0]; ok('B sees the incoming request', inc?.nickname === `Aru${tag}`);
r = await b(`/friends/${inc.id}/accept`, 'POST'); ok('B accepts', r.status === 200);
r = await a('/friends'); ok('A sees B as a friend, online', r.data.friends.length === 1 && r.data.friends[0].online === true);
r = await a('/leaderboard?scope=friends'); ok('friends board has A and B', r.data.rows.length === 2);

// teacher view
r = await a('/teacher/class'); ok('students cannot open the teacher view', r.status === 403);
r = await teacher('/teacher/class'); const st = r.data.students?.[0];
ok('teacher sees A with stars and codex, no email', r.status === 200 && r.data.students.length === 1 && st.stars[10] === 3 && st.codexRead.length === 2 && !JSON.stringify(r.data).includes('@'));
ok('teacher sees the certificate flag', st?.certificate === true);

// certificates
r = await b('/certificates', 'POST', { tier: 2 }); ok('no certificate before chapter 10', r.status === 403);
r = await a('/certificates', 'POST', { tier: 2 }); const cert = r.data.code; ok('A gets a certificate code', r.status === 200 && /^CQ-2-[0-9A-F]{8}$/.test(cert), cert);
r = await a('/certificates', 'POST', { tier: 2 }); ok('same code on a second request', r.data.code === cert);
r = await client()(`/verify/${cert}`); ok('anyone can verify the code', r.data.valid === true && r.data.nickname === `Aru${tag}` && r.data.tier === 2);
r = await client()('/verify/CQ-2-00000000'); ok('a fake code is not valid', r.data.valid === false);
r = await client()('/leaderboard'); ok('leaderboard needs sign-in', r.status === 401);

console.log(out.join('\n'));
const fails = out.filter(l => l.startsWith('FAIL')).length;
console.log(`\n${out.length - fails}/${out.length} passed`);
process.exit(fails ? 1 : 0);
