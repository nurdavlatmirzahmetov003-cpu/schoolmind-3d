// v53 · one-time sign-in codes by e-mail or SMS (docs/V53-PROMPT-EN.md phase 10).
// Real delivery needs the owner's sender keys (AUTH_EMAIL_* / AUTH_SMS_* in .env.local). Until they exist the server runs in
// TEST mode: the code is printed to THIS server's console only and is never returned to the browser.
// Codes: 6 digits, stored as a salted SHA-256, 10 minutes, 5 tries, one send per 60 s per address, 8 sends per hour per IP.
import crypto from 'node:crypto';
import tls from 'node:tls';
import { readEnv } from './site-api.mjs';
import { env as cfEnv } from './site-cf-env.mjs';
import { initSiteCf } from './site-cf.mjs';

const TTL = 10 * 60_000, RESEND = 60_000, TRIES = 5;
const codes = new Map(), sends = new Map();
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
const norm = (channel, to) => {
  const v = String(to || '').trim();
  if (channel === 'email') return EMAIL.test(v) && v.length <= 254 ? v.toLowerCase() : '';
  if (channel === 'phone') { const d = v.replace(/[^\d+]/g, ''); const e = d.startsWith('+') ? d : d.startsWith('8') && d.length === 11 ? '+7' + d.slice(1) : '+' + d; return /^\+\d{10,15}$/.test(e) ? e : ''; }
  return '';
};
export const mask = (channel, to) => channel === 'email' ? to.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + '•'.repeat(Math.min(6, b.length)) + c) : to.slice(0, 2) + ' ' + to.slice(2, 5) + ' ••• •• ' + to.slice(-2);
const hash = (code, salt) => crypto.createHash('sha256').update(salt + ':' + code).digest('hex');

export function authConfig(env = readEnv()) {
  const live = { email: !!(env.AUTH_SMTP_USER && env.AUTH_SMTP_PASS), phone: !!env.AUTH_SMS_API_KEY };
  return {
    mode: live.email || live.phone ? 'live' : 'test',
    channels: { email: true, phone: true },
    providers: { google: !!env.AUTH_GOOGLE_CLIENT_ID, facebook: !!env.AUTH_FACEBOOK_APP_ID, telegram: !!env.AUTH_TELEGRAM_BOT, vk: !!env.AUTH_VK_APP_ID },
    googleClientId: env.AUTH_GOOGLE_CLIENT_ID || '', facebookAppId: env.AUTH_FACEBOOK_APP_ID || '', telegramBot: env.AUTH_TELEGRAM_BOT || '', vkAppId: env.AUTH_VK_APP_ID || ''
  };
}

export async function sendCode({ channel, to }, ip = 'local', now = Date.now()) {
  const addr = norm(channel, to);
  if (!addr) return { status: 400, body: { error: channel === 'phone' ? 'Телефон нөмірін +7 700 000 00 00 түрінде жаз.' : 'Пошта мекенжайын тексер.' } };
  const k = channel + ':' + addr, prev = codes.get(k);
  if (prev && now - prev.sentAt < RESEND) return { status: 429, body: { error: 'Кодты қайта жіберуге әлі ерте.', retryIn: Math.ceil((RESEND - (now - prev.sentAt)) / 1000) } };
  const hour = (sends.get(ip) || []).filter(t => now - t < 3_600_000);
  if (hour.length >= 8) return { status: 429, body: { error: 'Тым көп сұраныс. Біраздан кейін қайталап көр.' } };
  sends.set(ip, [...hour, now]);
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'), salt = crypto.randomBytes(8).toString('hex');
  codes.set(k, { h: hash(code, salt), salt, sentAt: now, exp: now + TTL, tries: 0 });
  const cfg = authConfig(), env = readEnv(), live = channel === 'email' ? !!(env.AUTH_SMTP_USER && env.AUTH_SMTP_PASS) : !!env.AUTH_SMS_API_KEY;
  if (live) {
    // v56: real delivery with the owner's sender settings; the code itself is never logged in live mode
    try {
      if (channel === 'email') await sendMail(env, addr, `CyberQuest: ${code}`, `Сәлем! CyberQuest сайтына кіру кодың: ${code}\nКод 10 минут жарамды. Оны ешкімге айтпа — мұғалім де, AYU да сұрамайды.\n\nПривет! Код входа в CyberQuest: ${code} (10 минут). Никому его не сообщай.\n\nHi! Your CyberQuest sign-in code: ${code} (valid 10 minutes). Never share it.\n\nЕгер сен сұрамасаң, бұл хатты елеме · Если это был не ты, просто проигнорируй письмо · If you didn't ask, ignore this e-mail.\n— CyberQuest`);
      else await sendSms(env, addr, `CyberQuest: ${code} — 10 мин. Ешкімге айтпа / Никому не сообщай / Don't share.`);
      console.log(`[auth · live] ${channel} code sent to ${mask(channel, addr)}`);
    } catch (e) {
      codes.delete(k); console.error(`[auth · live] ${channel} send failed:`, String(e?.message || e).slice(0, 200));
      return { status: 502, body: { error: 'Кодты жіберу сәтсіз болды. Біраздан кейін қайталап көр.' } };
    }
  } else console.log(`[auth · TEST] ${channel} code for ${mask(channel, addr)}: ${code} (10 min)`); // test mode: the code stays on this machine's console
  return { status: 200, body: { sent: true, mode: live ? 'live' : cfg.mode === 'live' ? 'live' : 'test', to: mask(channel, addr), retryIn: RESEND / 1000, ttl: TTL / 1000 } };
}

export async function verifyCode({ channel, to, code, intent }, now = Date.now(), req = null) {
  const addr = norm(channel, to), k = channel + ':' + addr, rec = codes.get(k);
  if (!addr || !/^\d{6}$/.test(String(code || ''))) return { status: 400, body: { error: '6 таңбалы кодты енгіз.' } };
  if (!rec || now > rec.exp) { codes.delete(k); return { status: 410, body: { error: 'Кодтың мерзімі өтті. Жаңа код сұра.' } }; }
  if (rec.tries >= TRIES) { codes.delete(k); return { status: 429, body: { error: 'Әрекет саны таусылды. Жаңа код сұра.' } }; }
  rec.tries++;
  const ok = crypto.timingSafeEqual(Buffer.from(hash(String(code), rec.salt)), Buffer.from(rec.h));
  if (!ok) return { status: 401, body: { error: 'Код қате.', left: TRIES - rec.tries } };
  codes.delete(k);
  const identity = { provider: channel, label: mask(channel, addr) };
  if (intent === 'login' && authConfig().mode === 'live') return signInByIdentity(req, channel === 'email' ? { email: addr } : { phone: addr }, identity);
  return { status: 200, body: { ok: true, mode: authConfig().mode, identity } };
}

// ---------------------------------------------------------------- v56: passwordless sign-in (code / Google) → a session
// Accounts are made by the admin / teacher (children never self-register here): a verified e-mail opens the account that
// already has this e-mail. Phones are not stored on accounts yet, so a phone code can confirm but not sign in.
async function db() { await initSiteCf(); if (!cfEnv.DB?.native) throw new Error('database not ready'); return cfEnv.DB.native; }
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
// Phone accounts have no e-mail: their login key is a reserved, never-deliverable address (RFC 2606 «.invalid»).
export const phoneKey = phone => phone.replace(/[^\d+]/g, '') + '@phone.invalid';
// v56 universal sign-up: a verified identity without an account gets a one-use ticket (15 min) for «name + age».
const tickets = new Map(), TICKET_TTL = 15 * 60_000;
export async function signInByIdentity(req, { email, phone }, identity) {
  const key = email ? email.toLowerCase() : phoneKey(phone);
  const d = await db(), p = d.prepare('SELECT id, name FROM players WHERE lower(email) = ?').get(key);
  if (!p) {
    for (const [t, v] of tickets) if (Date.now() > v.exp) tickets.delete(t);
    const ticket = crypto.randomBytes(24).toString('base64url');
    tickets.set(ticket, { key, identity, exp: Date.now() + TICKET_TTL });
    return { status: 200, body: { ok: true, mode: 'live', needsProfile: true, ticket, identity } };
  }
  return startSession(req, d, p, identity);
}
function startSession(req, d, p, identity) {
  const token = crypto.randomBytes(32).toString('hex');
  d.prepare('INSERT INTO sessions (token, player_id, expires_at) VALUES (?, ?, ?)').run(sha(token), p.id, Date.now() + 14 * 86400000);
  const secure = String(req?.headers?.['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  console.log(`[auth] ${identity.provider} sign-in → ${p.id.slice(0, 8)}…`);
  return { status: 200, body: { ok: true, mode: 'live', signedIn: true, identity, name: p.name }, headers: { 'set-cookie': `cq_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${14 * 86400}${secure}` } };
}
/** finish a new account after a verified code / Google sign-in: {ticket, name, age} → player + session */
let cohortFromAge = null;
export async function completeProfile(req, { ticket, name, age }) {
  const t = tickets.get(String(ticket || ''));
  if (!t || Date.now() > t.exp) { tickets.delete(String(ticket || '')); return { status: 410, body: { error: 'Растау мерзімі өтті. Қайта кіріп көр.' } }; }
  const nm = String(name || '').replace(/\s+/g, ' ').trim(), a = Number(age);
  if (nm.length < 2 || nm.length > 40 || /[<>{}]/.test(nm)) return { status: 400, body: { error: 'Атың 2–40 таңбадан тұрсын.' } };
  if (!Number.isInteger(a) || a < 6 || a > 120) return { status: 400, body: { error: '6–120 аралығындағы жасыңды жаз.' } };
  cohortFromAge ??= (await import(new URL('../website/CyberQuest-v51/dist/client/academy/cohort-model.js', import.meta.url).href)).cohortFromAge;
  const d = await db(); tickets.delete(String(ticket));
  let p = d.prepare('SELECT id, name FROM players WHERE lower(email) = ?').get(t.key); // made meanwhile in another tab → just sign in
  if (!p) {
    const id = crypto.randomUUID(), profile = { ageBand: a < 12 ? 'child' : a < 18 ? 'teen' : 'adult', cohort: cohortFromAge(a) };
    // no password: a random hash that no password can ever match (sign-in is by code / Google; a password can be set later)
    d.prepare('INSERT INTO players (id, email, name, password_hash, salt, progress, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, t.key, nm, crypto.randomBytes(32).toString('hex'), crypto.randomUUID(), JSON.stringify({ profile }), Date.now());
    p = { id, name: nm }; console.log(`[auth] new ${t.identity.provider} account ${id.slice(0, 8)}… (${profile.ageBand})`);
  }
  return startSession(req, d, p, t.identity);
}

// Google Identity Services ID token: RS256 signature against Google's published keys, audience = our client ID
let jwks = null, jwksAt = 0;
async function googleKeys() {
  if (jwks && Date.now() - jwksAt < 3_600_000) return jwks;
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs'); if (!r.ok) throw new Error('google keys ' + r.status);
  jwks = (await r.json()).keys; jwksAt = Date.now(); return jwks;
}
const b64u = s => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
export async function verifyGoogle(credential, clientId, now = Date.now()) {
  const [h, p, sig] = String(credential || '').split('.'); if (!h || !p || !sig) throw new Error('bad token');
  const head = JSON.parse(b64u(h).toString('utf8')), body = JSON.parse(b64u(p).toString('utf8'));
  if (head.alg !== 'RS256') throw new Error('alg');
  const jwk = (await googleKeys()).find(k => k.kid === head.kid); if (!jwk) throw new Error('kid');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), crypto.createPublicKey({ key: jwk, format: 'jwk' }), b64u(sig));
  if (!ok) throw new Error('signature');
  if (body.aud !== clientId) throw new Error('audience');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(body.iss)) throw new Error('issuer');
  if (!(body.exp * 1000 > now)) throw new Error('expired');
  if (body.email_verified !== true && body.email_verified !== 'true') throw new Error('email not verified');
  return { email: String(body.email || '').toLowerCase(), name: body.name || '' };
}

// e-mail: plain SMTP over TLS (e.g. Gmail: smtp.gmail.com:465 with an app password) — no extra packages
export function sendMail(env, to, subject, text) {
  const host = env.AUTH_SMTP_HOST || 'smtp.gmail.com', port = Number(env.AUTH_SMTP_PORT || 465), user = String(env.AUTH_SMTP_USER || '').trim(), pass = String(env.AUTH_SMTP_PASS || '').replace(/\s+/g, ''); // Google shows app passwords as 4 groups: the spaces are not part of it
  // AUTH_EMAIL_FROM may be «Name <address>» or a bare address: the SMTP envelope needs the bare address only
  const fromRaw = String(env.AUTH_EMAIL_FROM || user).trim(), fm = /<([^>]+)>/.exec(fromRaw);
  const from = (fm ? fm[1] : fromRaw).trim() || user, fromName = (fm ? fromRaw.slice(0, fm.index).trim().replace(/^"|"$/g, '') : '') || 'CyberQuest';
  const b64 = x => Buffer.from(x, 'utf8').toString('base64');
  const msg = [`From: =?UTF-8?B?${b64(fromName)}?= <${from}>`, `To: <${to}>`, `Subject: =?UTF-8?B?${b64(subject)}?=`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@cyberquest>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(text).replace(/.{76}/g, '$&\r\n')].join('\r\n');
  const steps = [null, 'EHLO cyberquest', 'AUTH LOGIN', b64(user), b64(pass), `MAIL FROM:<${from}>`, `RCPT TO:<${to}>`, 'DATA', msg + '\r\n.', 'QUIT'];
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host, port, servername: host }); let buf = '', i = 0;
    const fail = e => { sock.destroy(); reject(e instanceof Error ? e : new Error(e)); };
    sock.setTimeout(15000, () => fail('smtp timeout')); sock.on('error', fail);
    sock.on('data', d => {
      buf += d.toString('utf8'); const lines = buf.split('\r\n'); const last = lines[lines.length - 2];
      if (!last || /^\d{3}-/.test(last)) return; // multi-line reply not finished
      buf = ''; const code = Number(last.slice(0, 3));
      if (code >= 400) return fail(`smtp ${code} at step ${i}`);
      i++; if (i >= steps.length) { sock.end(); return resolve(); }
      sock.write(steps[i] + '\r\n');
      if (steps[i] === 'QUIT') { sock.end(); resolve(); }
    });
  });
}

// SMS: Kazakhstan gateways. AUTH_SMS_PROVIDER = mobizon (AUTH_SMS_API_KEY = API key) | smsc (AUTH_SMS_API_KEY = "login:password")
async function sendSms(env, phone, text) {
  const prov = (env.AUTH_SMS_PROVIDER || 'mobizon').toLowerCase(), key = env.AUTH_SMS_API_KEY, num = phone.replace(/^\+/, '');
  if (prov === 'smsc') {
    const [login, psw] = key.split(':'); const q = new URLSearchParams({ login, psw, phones: num, mes: text, fmt: '3', charset: 'utf-8' });
    const r = await fetch('https://smsc.kz/sys/send.php?' + q); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error('smsc ' + (j.error_code || r.status)); return;
  }
  const r = await fetch(`https://api.mobizon.kz/service/message/sendsmsmessage?output=json&api=v1&apiKey=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ recipient: num, text }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || j.code !== 0) throw new Error('mobizon ' + (j.code ?? r.status));
}

async function body(req, max = 4000) {
  let size = 0; const parts = [];
  for await (const c of req) { size += c.length; if (size > max) throw Object.assign(new Error('too large'), { status: 413 }); parts.push(c); }
  return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
}
const send = (res, status, obj, extra = {}) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }); res.end(JSON.stringify(obj)); };

/** /api/auth/config (GET) · /api/auth/code/send · /api/auth/code/verify (POST) */
export async function handleAuth(req, res) {
  const url = req.url.split('?')[0], ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local').split(',')[0].trim();
  if (url === '/api/auth/config' && req.method === 'GET') { const c = authConfig(); send(res, 200, c); return true; }
  if (req.method !== 'POST' || !['/api/auth/code/send', '/api/auth/code/verify', '/api/auth/google', '/api/auth/complete'].includes(url)) return false;
  // same-origin only (the account route checks this too): a foreign page can never start a sign-in that sets our cookie
  const origin = req.headers.origin, host = req.headers.host;
  if (origin && host && origin.replace(/^https?:\/\//, '') !== host) { send(res, 403, { error: 'Сұраныс қабылданбады.' }); return true; }
  try {
    const b = await body(req);
    if (url === '/api/auth/google') {
      const id = readEnv().AUTH_GOOGLE_CLIENT_ID; if (!id) { send(res, 501, { error: 'Google арқылы кіру әлі қосылмаған.' }); return true; }
      let who; try { who = await verifyGoogle(b.credential, id); } catch (e) { console.warn('[auth] google token rejected:', e.message); send(res, 401, { error: 'Google растауы өтпеді. Қайталап көр.' }); return true; }
      const r = await signInByIdentity(req, { email: who.email }, { provider: 'google', label: mask('email', who.email) });
      send(res, r.status, r.body, r.headers); return true;
    }
    if (url === '/api/auth/complete') { const r = await completeProfile(req, b); send(res, r.status, r.body, r.headers); return true; }
    if (!['email', 'phone'].includes(b.channel)) { send(res, 400, { error: 'Белгісіз арна.' }); return true; }
    const r = url.endsWith('send') ? await sendCode(b, ip) : await verifyCode(b, Date.now(), req);
    send(res, r.status, r.body, r.headers);
  } catch (e) { send(res, e.status || 400, { error: 'Сұраныс оқылмады.' }); }
  return true;
}
