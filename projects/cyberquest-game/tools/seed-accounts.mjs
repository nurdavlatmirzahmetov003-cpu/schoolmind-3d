// v55 · the base accounts of our school server: 1 admin (the owner), 1 teacher, 10 students of class 7А and their
// 10 parents. Everything goes through the site's own HTTP API — the same code paths the admin panel and the people use:
//   admin registers → becomes admin by ADMIN_EMAILS → admin panel «createUser» for the teacher, students and parents →
//   the teacher creates 7А → every student signs in and joins with the class code → admin panel «adminLink» parent ↔ child
// Idempotent: passwords are kept in private/accounts.json (git-ignored) and reused; accounts that exist are skipped.
// usage: node tools/seed-accounts.mjs [--base http://localhost:8787] [--check]
//   the admin's e-mail is the first of CQ_ADMIN_EMAILS (.env.local / environment) — the server must have the same list.
// Output: private/accounts.json, private/accounts-catalogue.md and .xlsx (built by tools/seed-catalogue.py).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = (arg('--base', 'http://localhost:8787')).replace(/\/$/, '');
const CHECK_ONLY = process.argv.includes('--check');
const envLocal = (() => { try { return fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8'); } catch { return ''; } })();
const ADMIN_EMAIL = (process.env.CQ_ADMIN_EMAILS || /^CQ_ADMIN_EMAILS=(.*)$/m.exec(envLocal)?.[1] || '').split(',')[0].trim().toLowerCase();
if (!ADMIN_EMAIL) { console.log('Set CQ_ADMIN_EMAILS (the owner\'s e-mail) in .env.local first.'); process.exit(1); }
const OUT = path.join(ROOT, 'private'); fs.mkdirSync(OUT, { recursive: true });
const STORE = path.join(OUT, 'accounts.json');

// ---- people (made up; realistic Kazakh full names). Logins on the reserved .test domain: they are sign-in names only,
// no mail is ever sent there — when e-mail codes go live each person's real address replaces it in the cabinet.
const D = 'cyberquest.test';
const ADMIN = { key: 'admin', role: 'admin', name: 'Нұрдәулет Мырзахметов', email: ADMIN_EMAIL, age: 21, note: 'Сайт иесі · әкімші панелі' };
const TEACHER = { key: 'teacher', role: 'teacher', name: 'Әсем Болатқызы Нұрпейісова', email: `asem.nurpeisova@${D}`, age: 34, note: 'Информатика пәнінің мұғалімі · 7А сынып жетекшісі' };
const KIDS = [
  ['Айсұлтан Ерланұлы Жақсыбеков', 'aisultan.zhaksybekov', 13, 'Ерлан Сәбитұлы Жақсыбеков', 'erlan.zhaksybekov', 41, 'әкесі'],
  ['Аружан Нұрланқызы Сейітова', 'aruzhan.seitova', 12, 'Гүлмира Ахметқызы Сейітова', 'gulmira.seitova', 38, 'анасы'],
  ['Дінмұхаммед Асқарұлы Әбенов', 'dinmukhammed.abenov', 13, 'Асқар Тұрарұлы Әбенов', 'askar.abenov', 44, 'әкесі'],
  ['Томирис Бауыржанқызы Қасымова', 'tomiris.kassymova', 12, 'Ләззат Оралқызы Қасымова', 'lazzat.kassymova', 37, 'анасы'],
  ['Нұрасыл Серікұлы Оспанов', 'nurassyl.ospanov', 13, 'Серік Жұмабайұлы Оспанов', 'serik.ospanov', 45, 'әкесі'],
  ['Мадина Ерболқызы Тұрсынбаева', 'madina.tursynbayeva', 12, 'Ербол Мырзахметұлы Тұрсынбаев', 'yerbol.tursynbayev', 40, 'әкесі'],
  ['Ерасыл Қайратұлы Мұқанов', 'yerassyl.mukanov', 13, 'Айгүл Сағатқызы Мұқанова', 'aigul.mukanova', 39, 'анасы'],
  ['Айару Даниярқызы Ахметова', 'ayaru.akhmetova', 12, 'Данияр Болатұлы Ахметов', 'daniyar.akhmetov', 42, 'әкесі'],
  ['Алихан Маратұлы Сүлейменов', 'alikhan.suleimenov', 13, 'Сәуле Әміржанқызы Сүлейменова', 'saule.suleimenova', 40, 'анасы'],
  ['Жансая Талғатқызы Бекова', 'zhansaya.bekova', 12, 'Талғат Нұрғалиұлы Беков', 'talgat.bekov', 43, 'әкесі'],
];
const STUDENTS = KIDS.map(([name, login, age], i) => ({ key: `s${i + 1}`, role: 'student', name, email: `${login}@${D}`, age, note: '7А оқушысы' }));
const PARENTS = KIDS.map(([, , , name, login, age, who], i) => ({ key: `p${i + 1}`, role: 'parent', name, email: `${login}@${D}`, age, child: `s${i + 1}`, note: `${KIDS[i][0].split(' ')[0]} — ${who}` }));
const PEOPLE = [ADMIN, TEACHER, ...STUDENTS, ...PARENTS];

// ---- passwords: 4 syllables + 4 digits + a sign, ~ 70 bits, easy to read aloud to a child
const SYL = ['ka', 'ra', 'ta', 'na', 'sa', 'ma', 'ba', 'qa', 'zhu', 'ly', 'ir', 'tu', 'del', 'kun', 'tau', 'sul', 'bek', 'nur', 'ai', 'ul', 'zhan', 'tal', 'sym', 'oz'];
const SIGN = ['!', '#', '%', '+', '?', '@'];
const pick = a => a[crypto.randomInt(a.length)];
const newPassword = () => { const w = () => { const s = pick(SYL) + pick(SYL); return s[0].toUpperCase() + s.slice(1); }; return `${w()}-${w()}-${crypto.randomInt(1000, 10000)}${pick(SIGN)}`; };
const store = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : { accounts: {} };
for (const p of PEOPLE) store.accounts[p.key] = { ...p, password: store.accounts[p.key]?.password || newPassword(), ...(store.accounts[p.key]?.id ? { id: store.accounts[p.key].id } : {}) };
const save = () => fs.writeFileSync(STORE, JSON.stringify(store, null, 2));
save();

// ---- a tiny HTTP client with its own cookie jar per person
async function call(jar, url, body) {
  const r = await fetch(BASE + url, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), origin: BASE, ...(jar.c ? { cookie: jar.c } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  const set = r.headers.getSetCookie?.() ?? []; for (const s of set) { const [kv] = s.split(';'); if (kv.startsWith('cq_session=')) jar.c = kv; }
  const data = await r.json().catch(() => ({})); return { status: r.status, data };
}
const login = async a => { const jar = {}; const r = await call(jar, '/api/account', { action: 'login', email: a.email, password: a.password }); return r.status === 200 ? { jar, user: r.data.user } : { jar: null, error: `${r.status} ${r.data.error || ''}` }; };
const log = (...m) => console.log(...m);
const A = store.accounts;

if (!CHECK_ONLY) {
  // 1. the admin registers on the site like anyone else, then the server makes the ADMIN_EMAILS account admin
  let adm = await login(A.admin);
  if (!adm.jar) {
    const jar = {}; const r = await call(jar, '/api/account', { action: 'register', email: A.admin.email, password: A.admin.password, name: A.admin.name, age: A.admin.age });
    if (r.status !== 200) { log('admin register failed:', r.status, r.data.error, '\n(if the account already exists with another password, sign in on the site and set the password from private/accounts.json, or delete the account)'); process.exit(1); }
    adm = { jar, user: r.data.user }; log('✓ admin registered');
  } else log('· admin exists');
  const me = await call(adm.jar, '/api/roles');
  if (me.data.me?.role !== 'admin') { log('✗ the server does not treat this account as admin — restart the server after setting CQ_ADMIN_EMAILS'); process.exit(1); }
  A.admin.id = me.data.me.id; const adminId = me.data.me.id;
  // 2. the admin panel creates the teacher, the students and the parents
  for (const p of [TEACHER, ...STUDENTS, ...PARENTS]) {
    const a = A[p.key];
    const r = await call(adm.jar, '/api/roles', { op: 'createUser', ownerId: adminId, name: a.name, email: a.email, password: a.password, role: a.role === 'parent' ? 'parent' : a.role, age: a.age });
    if (r.status === 200) log('✓ created', a.role, a.name); else if (r.status === 409) log('· exists', a.name); else { log('✗', a.name, r.status, r.data.error); process.exit(1); }
  }
  // 3. the teacher opens class 7А (once) and every student joins with its code
  const t = await login(A.teacher); if (!t.jar) { log('✗ teacher login', t.error); process.exit(1); }
  if (!store.class) {
    const r = await call(t.jar, '/api/academy', { op: 'createClass', title: '7А', grade: 7 });
    if (r.status !== 200) { log('✗ createClass', r.status, r.data.error); process.exit(1); }
    store.class = { id: r.data.id, code: r.data.code, title: '7А', grade: 7 }; save(); log('✓ class 7А, code', r.data.code);
  } else log('· class 7А exists, code', store.class.code);
  for (const s of STUDENTS) {
    const l = await login(A[s.key]); if (!l.jar) { log('✗ student login', s.name, l.error); process.exit(1); }
    const r = await call(l.jar, '/api/academy', { op: 'join', code: store.class.code });
    if (r.status !== 200) { log('✗ join', s.name, r.status, r.data.error); process.exit(1); }
  }
  log('✓ 10 students in 7А');
  // 4. the admin panel links every parent to their child
  for (const p of PARENTS) {
    const r = await call(adm.jar, '/api/roles', { op: 'adminLink', ownerId: adminId, parentEmail: A[p.key].email, childEmail: A[p.child].email });
    if (r.status !== 200) { log('✗ link', p.name, r.status, r.data.error); process.exit(1); }
  }
  log('✓ 10 parents linked');
  save();
}

// 5. check: every login works and opens the right cabinet with the right people in it
let bad = 0;
for (const a of Object.values(A)) {
  const l = await login(a); if (!l.jar) { bad++; log('✗ login', a.name, l.error); continue; }
  const v = (await call(l.jar, '/api/roles')).data; a.id = v.me?.id || a.id;
  const role = v.me?.role, ok = role === a.role;
  let detail = '';
  if (a.role === 'parent') { const kids = (v.children || []).map(c => c.name); detail = kids.join(', '); if (!kids.includes(A[a.child].name)) { bad++; detail += ' ✗ child missing'; } }
  if (a.role === 'teacher') { const n = (v.classes || []).reduce((s, c) => s + (c.students?.length || 0), 0); detail = `${(v.classes || []).map(c => c.title).join(', ')} · ${n} оқушы`; if (n < 10) bad++; }
  if (a.role === 'student') { const t = (v.teachers || []).map(x => x.name), ps = (v.parents || []).map(x => x.name); detail = `мұғалімі: ${t.join(', ')} · ата-анасы: ${ps.join(', ')}`; if (!t.includes(A.teacher.name) || !ps.length) { bad++; detail += ' ✗'; } }
  if (!ok) bad++;
  log(ok ? '✓' : '✗', a.role.padEnd(8), a.name.padEnd(32), detail);
}
save();
if (bad) { log(`✗ ${bad} problem(s)`); process.exit(1); }
log('✓ all 22 accounts sign in and open the right cabinet');
execFileSync('python', [path.join(ROOT, 'tools/seed-catalogue.py'), STORE, BASE], { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
