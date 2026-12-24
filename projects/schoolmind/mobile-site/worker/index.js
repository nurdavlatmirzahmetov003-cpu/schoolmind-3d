const encode = value => new TextEncoder().encode(value);
const bytes = value => Uint8Array.from(atob(value), letter => letter.charCodeAt(0));
const hex = value => Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2,"0")).join("");
const hash = async value => hex(await crypto.subtle.digest("SHA-256", encode(value)));
const validToken = token => /^[A-Za-z0-9_-]{16,100}$/.test(token);
const validUsername = name => /^[a-z0-9_.-]{1,48}$/.test(name ?? "");
const validStudent = number => Number.isSafeInteger(number) && number > 0;
const validCredentials = account => validUsername(account?.username) &&
  /^[A-Za-z0-9+/]{22}==$/.test(account?.salt ?? "") && /^[a-f0-9]{64}$/.test(account?.digest ?? "");
const escape = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const headers = {
  "cache-control":"no-store", "referrer-policy":"same-origin",
  "x-content-type-options":"nosniff",
  "content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};
const json = (value,status=200) => Response.json(value,{status,headers});
const search = (path, params) => path + "?" + new URLSearchParams(params);
const step = (number, text) => '<li><span>'+number+'</span>'+text+'</li>';
const page = (content, status=200, extra={}) => new Response('' +
'<!doctype html><html lang="kk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
'<meta name="theme-color" content="#123b37"><title>SchoolMind · Сабаққа қатысу</title><style>'+
'*{box-sizing:border-box}body{margin:0;background:#eef5f3;color:#142e2a;font:1rem/1.5 system-ui,sans-serif}main{max-width:32rem;margin:auto;padding:clamp(1.15rem,5vw,2.5rem)}header{display:flex;align-items:center;gap:.65rem;margin:1rem 0 2rem;font-weight:800;font-size:1.15rem}.logo{background:#123b37;color:white;border-radius:.95rem;padding:.55rem .65rem;letter-spacing:-.08em}h1{font-size:clamp(1.85rem,8vw,2.65rem);line-height:1.1;margin:.15rem 0 .8rem;letter-spacing:-.035em}p{margin-top:0;color:#3a5650}section{background:white;border:1px solid #cbded9;border-radius:1.3rem;padding:clamp(1.15rem,5vw,1.8rem);box-shadow:0 8px 28px #123b370d}label{display:block;font-weight:650;margin:.95rem 0 .35rem}input,button{font:inherit;width:100%;padding:.8rem;border-radius:.7rem}input{border:1px solid #829e96;background:#f6faf9;color:#112a26}button{background:#08624e;color:white;border:0;font-weight:750;margin-top:1.25rem;cursor:pointer}button:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid #d17d23;outline-offset:3px}a{color:#08624e;text-underline-offset:.15em}.error{background:#fff0ed;color:#802717;padding:.75rem;border-radius:.65rem}.ok{background:#e5f5ec;color:#185638;padding:.75rem;border-radius:.65rem}ol{padding:0;list-style:none;margin-bottom:0}li{display:flex;align-items:center;gap:.65rem;margin-top:.7rem}li span{display:grid;place-items:center;border-radius:50%;min-width:1.8rem;height:1.8rem;background:#d9ebe6;color:#174a3f;font-weight:700}.small{font-size:.9rem;margin:.85rem 0 0}'+
'small{color:#3a5650}ul.roster{padding:0;list-style:none}ul.roster li{justify-content:space-between;border-bottom:1px solid #d9ebe6;padding:.55rem 0}ul.roster li span{display:inline;height:auto;border-radius:.4rem;padding:.2rem .45rem;font-size:.8rem;text-align:center}.muted{color:#4f665e}.small a{word-break:break-word}'+
'</style><main><header><span class="logo" aria-hidden="true">SM</span> SchoolMind</header>'+ content +'</main></html>',
{status,headers:{...headers,"content-type":"text/html; charset=utf-8",...extra}});
const loginFields = '<label for="username">Логин</label><input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="48" required>'+
  '<label for="password">Құпиясөз</label><input id="password" name="password" type="password" autocomplete="current-password" maxlength="128" required>';
const message = value => value?'<p class="error" role="alert">'+escape(value)+'</p>':'';
const login = (error="", status=200) => page('<section><h1>Сабаққа қатысу</h1>'+
  '<p>Оқушы, ата-ана, мұғалім немесе әкімші аккаунтымен кіріңіз.</p>'+message(error)+
  '<form method="post" action="/login">'+loginFields+'<button>Кіру</button></form></section>',status);
const titles = {student:"Сабаққа қатысу", parent:"Ата-ана кабинеті", teacher:"Мұғалім кабинеті", admin:"Әкімші панелі"};
const logoutForm = '<form method="post" action="/logout"><button>Аккаунттан шығу</button></form>';
const instructions = '<ol>'+
    step(1,"Телефонның камерасын ашыңыз.")+step(2,"QR-ды сканерлеп, шыққан сілтемені басыңыз.")+
    step(3,"Сабақта екеніңізді растаңыз.")+'</ol>';
const inactive = () => page('<section><h1>Жаңа сабақ QR-ы қажет</h1><p>Бұл QR қазір жарамсыз. Мұғалімнің экранындағы соңғы QR-ды телефон камерасымен қайта сканерлеңіз.</p><a href="/">Басты бет</a></section>',404);
const form = (lesson, token, account, error="", status=200) => page('<section><h1>'+escape(lesson.subject)+'</h1><p>'+escape(lesson.room)+
  '</p>'+message(error)+'<form method="post" action="/student"><input type="hidden" name="qr_session" value="'+escape(token)+'">'+
  (account?'':loginFields)+'<button>Сабақта екенімді растау</button></form></section>',status);

async function attendancePanel(db, account) {
  const lesson = await db.prepare("SELECT lesson_id,subject,room FROM lesson_tokens WHERE active=1 AND expires_at>? LIMIT 1").bind(Date.now()).first();
  if (!lesson) return '<p>Мұғалім жаңа сабақ QR-ын ашқанда сабақ осы жерде көрінеді.</p>';
  const staff = account.role === "teacher" || account.role === "admin";
  const { results } = await db.prepare(
    "SELECT p.full_name,p.parent_name,a.marked_at,a.synced_at FROM student_profiles p " +
    "LEFT JOIN attendance a ON a.lesson_id=? AND a.student_no=p.student_no " +
    "WHERE (? IS NULL OR p.student_no=?) ORDER BY p.student_no"
  ).bind(lesson.lesson_id, staff ? null : account.student_no, account.student_no).all();
  const lessonText = '<p><strong>'+escape(lesson.subject)+'</strong> · '+escape(lesson.room)+'</p>';
  if (staff) {
    const present = results.filter(row => row.marked_at != null).length;
    return lessonText+'<p>Сабақта '+present+' / '+results.length+' оқушы</p><ul class="roster">'+results.map(row =>
      '<li><strong>'+escape(row.full_name)+'</strong><span>'+
      (row.synced_at ? 'Сабақта' : row.marked_at ? 'Сабақта · синхрондалуда' : 'Әлі белгіленбеген')+
      '</span></li>').join("")+'</ul>';
  }
  const row = results[0];
  if (!row) return lessonText+'<p>Оқушы дерегі мектеп панелінен жүктеліп жатыр.</p>';
  if (account.role === "parent") {
    return lessonText+(row.marked_at
      ? '<p class="ok">Құрметті '+escape(row.parent_name)+'! Балаңыз '+escape(row.full_name)+' сабақта.</p>'
      : '<p>'+escape(row.full_name)+' осы сабаққа әлі белгіленбеген.</p>');
  }
  return lessonText+(row.marked_at
    ? '<p class="ok">Сабақта деп белгілендіңіз.</p><p>'+(row.synced_at?'Жазба мектеп панеліне түсті.':'Жазба мектеп панелімен синхрондалып жатыр.')+'</p>'
    : '<p>'+escape(row.full_name)+', қатысуыңызды сабақ QR-ы арқылы растаңыз.</p>');
}

async function dashboard(env, account) {
  return page('<section><h1>'+titles[account.role]+'</h1><div id="attendance-panel" aria-live="polite">'+
    await attendancePanel(env.DB,account)+'</div>'+(account.role==="student"?instructions:"")+
    logoutForm+'</section><script src="/attendance.js" defer></script>');
}

const attendanceScript = [
  'const panel = document.getElementById("attendance-panel");',
  'async function refresh() {',
  '  try {',
  '    const response = await fetch("/attendance-panel", {cache: "no-store"});',
  '    if (response.status === 401) { location.replace("/"); return; }',
  '    if (response.ok) {',
  '      const next = await response.text();',
  '      if (panel.innerHTML !== next) panel.innerHTML = next;',
  '    }',
  '  } catch {}',
  '  setTimeout(refresh, 4000);',
  '}',
  'setTimeout(refresh, 4000);',
].join("\n");

async function fixedEqual(a,b) {
  const left=await hash(a), right=await hash(b);
  let diff=0;
  for(let i=0;i<left.length;i++) diff |= left.charCodeAt(i)^right.charCodeAt(i);
  return diff===0;
}

async function limit(db, scope, max) {
  const period=Math.floor(Date.now()/600_000);
  const row=await db.prepare("INSERT INTO login_limits VALUES(?,?,1) ON CONFLICT(scope) DO UPDATE SET period=excluded.period, attempts=CASE WHEN login_limits.period=excluded.period THEN login_limits.attempts+1 ELSE 1 END RETURNING attempts").bind(scope,period).first();
  return row.attempts <= max;
}

async function handleBridge(req, env) {
  const given=req.headers.get("authorization") || "";
  if (!env.SCHOOLMIND_BRIDGE_KEY || !await fixedEqual(given,"Bearer "+env.SCHOOLMIND_BRIDGE_KEY)) return json({ok:false},401);
  const payload=await req.json();
  const lesson=payload.lesson;
  const accounts=payload.accounts;
  const roles=payload.role_accounts;
  const profiles=payload.profiles;
  const present=payload.present ?? [];
  const now=Date.now();
  if (!validStudent(lesson?.id) || !validToken(lesson.token??"")) return json({ok:false},400);
  const validList = (list, max, predicate) => Array.isArray(list) && list.length <= max && list.every(predicate);
  if (accounts!==undefined && !validList(accounts,50,a=>validCredentials(a) && validStudent(a.student_no))) return json({ok:false},400);
  if (roles!==undefined && !validList(roles,52,a=>validCredentials(a) &&
      (a.role==="parent" ? validStudent(a.student_no) : ["teacher","admin"].includes(a.role) && a.student_no===null))) return json({ok:false},400);
  if (profiles!==undefined && !validList(profiles,50,p=>validStudent(p?.student_no) &&
      typeof p.full_name==="string" && typeof p.parent_name==="string")) return json({ok:false},400);
  if (!validList(present,50,validStudent)) return json({ok:false},400);
  const digest=await hash(lesson.token);
  const existing=await env.DB.prepare("SELECT active,expires_at FROM lesson_tokens WHERE token_hash=?").bind(digest).first();
  const statements=existing?.active ? [] : [
    env.DB.prepare("UPDATE lesson_tokens SET active=0 WHERE active=1 AND token_hash<>?").bind(digest),
    env.DB.prepare("INSERT INTO lesson_tokens VALUES(?,?,?,?,?,1) ON CONFLICT(token_hash) DO UPDATE SET active=1").bind(
      digest,lesson.id,String(lesson.subject||"Сабақ").slice(0,100),String(lesson.room||"").slice(0,120),now+3_600_000)
  ];
  for(const a of accounts??[]) statements.push(env.DB.prepare("INSERT INTO students VALUES(?,?,?,?) ON CONFLICT(student_no) DO UPDATE SET username=excluded.username,salt=excluded.salt,digest=excluded.digest")
    .bind(a.student_no,a.username,a.salt,a.digest));
  for (const p of profiles??[]) statements.push(env.DB.prepare(
    "INSERT INTO student_profiles VALUES(?,?,?) ON CONFLICT(student_no) DO UPDATE SET full_name=excluded.full_name,parent_name=excluded.parent_name"
  ).bind(p.student_no,p.full_name.slice(0,160),p.parent_name.slice(0,160)));
  for (const a of roles??[]) {
    if (a.role === "parent") {
      statements.push(env.DB.prepare(
        "DELETE FROM role_accounts WHERE role='parent' AND student_no=? AND username<>?"
      ).bind(a.student_no,a.username));
    } else if (a.username !== a.role) {
      statements.push(env.DB.prepare(
        "DELETE FROM role_accounts WHERE role=? AND username=?"
      ).bind(a.role,a.role));
    }
    statements.push(env.DB.prepare(
      "INSERT INTO role_accounts VALUES(?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET role=excluded.role,student_no=excluded.student_no,salt=excluded.salt,digest=excluded.digest"
    ).bind(a.username,a.role,a.student_no,a.salt,a.digest));
  }
  for (const number of present) statements.push(env.DB.prepare(
    "INSERT INTO attendance(lesson_id,student_no,marked_at,synced_at) VALUES(?,?,?,?) ON CONFLICT(lesson_id,student_no) DO NOTHING"
  ).bind(lesson.id,number,now,now));
  for(const a of (Array.isArray(payload.acks)?payload.acks:[]).slice(0,40)) {
    if(Number.isSafeInteger(a.lesson_id)&&Number.isSafeInteger(a.student_no)) statements.push(env.DB.prepare("UPDATE attendance SET synced_at=? WHERE lesson_id=? AND student_no=? AND synced_at IS NULL").bind(now,a.lesson_id,a.student_no));
  }
  if(statements.length) await env.DB.batch(statements);
  const pending=await env.DB.prepare("SELECT lesson_id,student_no FROM attendance WHERE synced_at IS NULL ORDER BY marked_at LIMIT 100").all();
  return json({ok:true,ready:!existing || existing.expires_at>now,profiles_saved:profiles!==undefined&&roles!==undefined,pending:pending.results});
}

const cookieName="__Host-schoolmind";
const cookie=(value, age) => ({"set-cookie":cookieName+"="+value+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+age});

async function signature(env,payload) {
  const key=await crypto.subtle.importKey("raw",encode(env.SCHOOLMIND_BRIDGE_KEY),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(await crypto.subtle.sign("HMAC",key,encode("student-session:"+payload)));
}

async function session(req,env) {
  const value=(req.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(cookieName+"="))?.slice(cookieName.length+1);
  if(!value || !env.SCHOOLMIND_BRIDGE_KEY) return null;
  const parts=value.match(/^(\d+)\.(\d+)\.([a-f0-9]{64})$/) ??
    value.match(/^(r~[a-z0-9_.-]{1,48})~(\d+)~([a-f0-9]{64})$/);
  if (!parts) return null;
  const [ , id, expiry, sig]=parts;
  if(Number(expiry)<=Date.now()) return null;
  const isRole=id.startsWith("r~");
  const account=isRole
    ? await env.DB.prepare("SELECT role,student_no,digest FROM role_accounts WHERE username=?").bind(id.slice(2)).first()
    : await env.DB.prepare("SELECT 'student' AS role,student_no,digest FROM students WHERE student_no=?").bind(Number(id)).first();
  const separator=isRole?"~":".";
  if(!account||!await fixedEqual(sig,await signature(env,id+separator+expiry+":"+account.digest))) return null;
  return account;
}

async function beginSession(env,account) {
  const isStudent=account.role==="student";
  const separator=isStudent?".":"~";
  const payload=(isStudent?account.student_no:"r~"+account.username)+separator+(Date.now()+7_200_000);
  return cookie(payload+separator+await signature(env,payload+":"+account.digest),7200);
}

async function fieldsFrom(req, url) {
  if(req.headers.get("origin")!==url.origin || !req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return null;
  if(Number(req.headers.get("content-length"))>4096) return null;
  const body=await req.text();
  return body.length<=4096 ? new URLSearchParams(body) : null;
}

async function authenticate(req,env,fields) {
  const username=(fields.get("username")||"").trim().toLowerCase(), password=fields.get("password")||"";
  const invalid={error:"Логин немесе құпиясөз қате.",status:401};
  if(!validUsername(username)||!password||password.length>128) return invalid;
  const ip=req.headers.get("CF-Connecting-IP")||"unknown";
  if(!await limit(env.DB,"ip:"+await hash(ip),60)||!await limit(env.DB,"user:"+username,12)) {
    return {error:"Тым көп әрекет. Бірнеше минуттан кейін қайталап көріңіз.",status:429};
  }
  const account=await env.DB.prepare(
    "SELECT 'student' AS role,student_no,username,salt,digest FROM students WHERE username=? UNION ALL "+
    "SELECT role,student_no,username,salt,digest FROM role_accounts WHERE username=?"
  ).bind(username,username).first();
  const secret=await crypto.subtle.importKey("raw",encode(password),"PBKDF2",false,["deriveBits"]);
  const check=hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:bytes(account?.salt||"AAAAAAAAAAAAAAAAAAAAAA=="),iterations:100000},secret,256));
  return await fixedEqual(check,account?.digest??"")&&account ? {account} : invalid;
}

async function student(req, env, url) {
  const post=req.method==="POST";
  const fields=post?await fieldsFrom(req,url):url.searchParams;
  if(!fields) return json({ok:false},403);
  let account=await session(req,env);
  if(!post && !fields.has("qr_session")) return account ? dashboard(env,account) : login();
  const token=fields.get("qr_session")??"";
  if(!validToken(token)) return inactive();
  const digest=await hash(token);
  const lesson=await env.DB.prepare("SELECT * FROM lesson_tokens WHERE token_hash=? AND active=1 AND expires_at>?").bind(digest,Date.now()).first();
  if(!lesson) return inactive();
  if(account && account.role!=="student") return studentOnly();
  if(!post) return form(lesson,token,account);
  let sessionHeaders={};
  if(!account) {
    const auth=await authenticate(req,env,fields);
    if(!auth.account) return form(lesson,token,null,auth.error,auth.status);
    account=auth.account;
    if(account.role!=="student") return studentOnly();
    sessionHeaders=await beginSession(env,account);
  }
  const now=Date.now();
  const result=await env.DB.prepare("INSERT INTO attendance(lesson_id,student_no,marked_at) SELECT lesson_id,?,? FROM lesson_tokens WHERE token_hash=? AND active=1 AND expires_at>? ON CONFLICT(lesson_id,student_no) DO NOTHING")
    .bind(account.student_no,now,digest,now).run();
  const record=await env.DB.prepare("SELECT synced_at FROM attendance WHERE lesson_id=? AND student_no=?").bind(lesson.lesson_id,account.student_no).first();
  if(!record) return inactive();
  const profile=await env.DB.prepare("SELECT full_name FROM student_profiles WHERE student_no=?").bind(account.student_no).first();
  const name=profile?.full_name;
  const text=name
    ? name + (result.meta.changes>0 ? " сабақта." : " осы сабаққа тіркелген.")
    : result.meta.changes>0 ? "Сабақта деп белгілендіңіз." : "Сіз осы сабаққа тіркелгенсіз.";
  const sync=record.synced_at?"Жазба мектеп панеліне түсті.":"Жазба сақталды. Мектеп панелі оны келесі синхронда алады.";
  return page('<section><h1>Қатысу расталды</h1><p>'+escape(lesson.subject)+'</p><p class="ok" role="status">'+text+'</p><p>'+sync+'</p><a href="/">Басты бет</a></section>',200,sessionHeaders);
}

function studentOnly() {
  return page('<section><h1>Оқушы аккаунты қажет</h1><p>Сабаққа қатысуды оқушы аккаунты растайды.</p>'+
    '<a href="/">Кабинетке оралу</a>'+logoutForm+'</section>',403);
}

export default {async fetch(req,env) {
  try {
    const url=new URL(req.url);
    if(url.pathname==="/"&&req.method==="GET") {
      const account=await session(req,env);
      return account ? await dashboard(env,account) : login();
    }
    if(url.pathname==="/attendance-panel"&&req.method==="GET") {
      const account=await session(req,env);
      if(!account) return json({ok:false},401);
      return new Response(await attendancePanel(env.DB,account),{headers:{...headers,"content-type":"text/html; charset=utf-8"}});
    }
    if(url.pathname==="/attendance.js"&&req.method==="GET") {
      return new Response(attendanceScript,{headers:{...headers,"content-type":"application/javascript; charset=utf-8"}});
    }
    if(url.pathname==="/login"&&req.method==="POST") {
      const fields=await fieldsFrom(req,url);
      if(!fields) return json({ok:false},403);
      const auth=await authenticate(req,env,fields);
      if(!auth.account) return login(auth.error,auth.status);
      return new Response(null,{status:303,headers:{...headers,location:"/",...await beginSession(env,auth.account)}});
    }
    if(url.pathname==="/logout"&&req.method==="POST"&&req.headers.get("origin")===url.origin) {
      return new Response(null,{status:303,headers:{...headers,location:"/",...cookie("",0)}});
    }
    if(url.pathname==="/student"&&["GET","POST"].includes(req.method)) return await student(req,env,url);
    if(url.pathname==="/api/bridge"&&req.method==="POST") return await handleBridge(req,env);
    return page('<section><h1>Бет табылмады</h1><a href="/">Басты бет</a></section>',404);
  } catch {
    return page('<section><h1>Байланыс уақытша үзілді</h1><p>Бір минуттан кейін QR-ды қайта ашыңыз.</p></section>',503);
  }
}};
