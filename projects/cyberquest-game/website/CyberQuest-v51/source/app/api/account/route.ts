import {cohortFromAge,validCohort} from '../../../public/academy/cohort-model.js';
import {env} from 'cloudflare:workers';
import {auditSignIn} from '../../../lib/roles';
export const dynamic='force-dynamic';
const enc=new TextEncoder();
const ageGroup=(age:unknown)=>Number.isInteger(age)&&Number(age)>=6&&Number(age)<=120?(Number(age)<12?'child':Number(age)<18?'teen':'adult'):null;
const progressObject=(text:string)=>{try{const p=JSON.parse(text);return p&&typeof p==='object'&&!Array.isArray(p)?p:{};}catch{return {};}};
const profileOf=(text:string)=>{const p=progressObject(text).profile;return ['child','teen','adult'].includes(p?.ageBand)?{ageBand:p.ageBand,...(validCohort(p.cohort)?{cohort:p.cohort}:{})}:null;};
// v56: phone-only accounts keep a reserved «+number@phone.invalid» login key; people see just the number
const publicUser=(u:{id:string,name:string,email:string,progress:string})=>({id:u.id,name:u.name,email:u.email.endsWith('@phone.invalid')?u.email.slice(0,-14):u.email,profile:profileOf(u.progress)});
const hex=(a:ArrayBuffer)=>Array.from(new Uint8Array(a)).map(x=>x.toString(16).padStart(2,'0')).join('');
const digest=async(s:string)=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
async function passwordHash(password:string,salt:string){const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256));}
const json=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});
function cookie(request:Request){return request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('cq_session='))?.slice(11)||'';}
function sessionCookie(request:Request,value:string,days=14){return `cq_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${days*86400}${new URL(request.url).protocol==='https:'?'; Secure':''}`;}
async function current(request:Request){const token=cookie(request);if(!token||!env.DB)return null;return env.DB.prepare('SELECT p.id,p.email,p.name,p.progress FROM players p JOIN sessions s ON p.id=s.player_id WHERE s.token=? AND s.expires_at>?').bind(await digest(token),Date.now()).first<{id:string,email:string,name:string,progress:string}>();}
export async function GET(request:Request){try{const u=await current(request);return json({user:u?publicUser(u):null,progress:u?JSON.parse(u.progress):null});}catch{return json({error:'Аккаунт қызметі уақытша қолжетімсіз.'},503);}}
export async function POST(request:Request){try{
 if(!env.DB)return json({error:'Тіркелу қызметі дайын емес. Демо режимін ашуға болады.'},503);
 const origin=request.headers.get('origin');if(!origin||origin!==new URL(request.url).origin)return json({error:'Сұраныс қабылданбады.'},403);
 if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'JSON қажет.'},415);
 const raw=await request.text();if(raw.length>12000)return json({error:'Сұраныс тым үлкен.'},413);let b;try{b=JSON.parse(raw)}catch{return json({error:'Сұраныс қате.'},400);}if(!b||typeof b!=='object'||Array.isArray(b))return json({error:'Сұраныс қате.'},400);
 if(b.action==='logout'){if(b.ownerId){const owner=await current(request);if(owner?.id!==b.ownerId)return json({error:'Аккаунт өзгерді. Бетті жаңартыңыз.'},409);}const token=cookie(request);if(token)await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(await digest(token)).run();return json({ok:true},200,{'Set-Cookie':sessionCookie(request,'',0)});}
 if(b.action==='changePassword'){
  const u=await current(request);if(!u)return json({error:'Сессия аяқталды. Аккаунтқа қайта кіріңіз.'},401);
  if(b.ownerId!==u.id)return json({error:'Аккаунт өзгерді. Бетті жаңартыңыз.'},409);
  const old=typeof b.currentPassword==='string'?b.currentPassword:'',next=typeof b.newPassword==='string'?b.newPassword:'',confirmation=typeof b.confirmPassword==='string'?b.confirmPassword:'';
  if(!old||old.length>128||next.length<10||next.length>128||next!==confirmation||old===next)return json({error:'Қазіргі құпиясөзді енгізіңіз. Жаңа құпиясөз 10–128 таңба болып, қайталанған нұсқасымен сәйкес келсін және ескісінен өзгеше болсын.'},400);
  const limitKey=await digest('password-change:'+u.id+':'+(request.headers.get('cf-connecting-ip')||'local')),window=Math.floor(Date.now()/900000);
  await env.DB.prepare('INSERT INTO auth_limits (key,attempts,window) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window=? THEN attempts+1 ELSE 1 END,window=?').bind(limitKey,window,window,window).run();
  const limit=await env.DB.prepare('SELECT attempts FROM auth_limits WHERE key=?').bind(limitKey).first<{attempts:number}>();if((limit?.attempts||0)>6)return json({error:'Әрекет тым көп. 15 минуттан кейін қайталаңыз.'},429);
  const stored=await env.DB.prepare('SELECT password_hash,salt FROM players WHERE id=?').bind(u.id).first<{password_hash:string;salt:string}>();if(!stored)return json({error:'Аккаунт табылмады.'},401);
  const got=await passwordHash(old,stored.salt);let difference=0;for(let i=0;i<64;i++)difference|=got.charCodeAt(i)^stored.password_hash.charCodeAt(i);if(difference)return json({error:'Қазіргі құпиясөз дұрыс емес.'},401);
  const salt=crypto.randomUUID(),hash=await passwordHash(next,salt),token=hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
  const results=await env.DB.batch([
   env.DB.prepare('UPDATE players SET password_hash=?,salt=? WHERE id=? AND password_hash=? AND salt=?').bind(hash,salt,u.id,stored.password_hash,stored.salt),
   env.DB.prepare('DELETE FROM sessions WHERE player_id=? AND EXISTS (SELECT 1 FROM players WHERE id=? AND password_hash=? AND salt=?)').bind(u.id,u.id,hash,salt),
   env.DB.prepare('INSERT INTO sessions (token,player_id,expires_at) SELECT ?,id,? FROM players WHERE id=? AND password_hash=? AND salt=?').bind(await digest(token),Date.now()+14*86400000,u.id,hash,salt)
  ]);
  if(results[0]?.meta?.changes!==1||results[2]?.meta?.changes!==1)return json({error:'Құпиясөз басқа терезеде өзгерді. Аккаунтқа қайта кіріңіз.'},409);
  return json({ok:true,user:publicUser(u),sessionsInvalidated:true},200,{'Set-Cookie':sessionCookie(request,token)});
 }
 if(b.action==='profile'){const u=await current(request);if(!u)return json({error:'Алдымен кіріңіз.'},401);const existing=profileOf(u.progress);if(existing?.cohort)return json({user:publicUser(u)});const band=ageGroup(b.age);if(!band)return json({error:'6–120 аралығындағы бүтін жасты енгізіңіз.'},400);const progress={...progressObject(u.progress),profile:{...(existing||{}),ageBand:existing?.ageBand||band,cohort:cohortFromAge(b.age)}};u.progress=JSON.stringify(progress);await env.DB.prepare('UPDATE players SET progress=? WHERE id=?').bind(u.progress,u.id).run();return json({user:publicUser(u)});}
 if(b.action==='save'){const u=await current(request);if(!u)return json({error:'Алдымен кіріңіз.'},401);const p=b.progress||{};const char=['kai','aiko','ren'].includes(p.character)?p.character:'kai';const done=Array.isArray(p.completed)?[...new Set(p.completed.filter((x:unknown)=>Number.isInteger(x)&&Number(x)>=1&&Number(x)<=7))]:[];const progress={...progressObject(u.progress),character:char,completed:done};await env.DB.prepare('UPDATE players SET progress=? WHERE id=?').bind(JSON.stringify(progress),u.id).run();return json({ok:true});}
 const suppliedProfile=b.profile&&['child','teen','adult'].includes(b.profile.ageBand)&&validCohort(b.profile.cohort)?{ageBand:b.profile.ageBand,cohort:b.profile.cohort}:null;const registrationProfile=ageGroup(b.age)?{ageBand:ageGroup(b.age),cohort:cohortFromAge(b.age)}:(b.age===undefined||b.age==='')?suppliedProfile:null;
 if(b.action==='register'&&!registrationProfile)return json({error:'Тіркелу үшін 6–120 аралығындағы бүтін жасты енгізіңіз.'},400);
 if(b.action==='register'&&b.mode==='action'&&registrationProfile?.ageBand!=='adult')return json({error:'Операция режимі тек 18 жасқа толғандарға қолжетімді.'},400);
 if(!['register','login'].includes(b.action))return json({error:'Белгісіз әрекет.'},400);
 const email=typeof b.email==='string'?b.email.trim().toLowerCase():'';const password=typeof b.password==='string'?b.password:'';const name=typeof b.name==='string'?b.name.trim():'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||password.length<10||password.length>128)return json({error:'Дұрыс email және кемінде 10 таңбалы құпиясөз енгізіңіз.'},400);
 const limitKey=await digest((request.headers.get('cf-connecting-ip')||'local')+email);const window=Math.floor(Date.now()/900000);await env.DB.prepare('INSERT INTO auth_limits (key,attempts,window) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window=? THEN attempts+1 ELSE 1 END,window=?').bind(limitKey,window,window,window).run();const limit=await env.DB.prepare('SELECT attempts FROM auth_limits WHERE key=?').bind(limitKey).first<{attempts:number}>();if((limit?.attempts||0)>12)return json({error:'Тым көп әрекет. 15 минуттан кейін қайталаңыз.'},429);
 let u=await env.DB.prepare('SELECT * FROM players WHERE email=?').bind(email).first<{id:string,email:string,name:string,password_hash:string,salt:string,progress:string}>();
 if(b.action==='register'){if(name.length<2||name.length>40)return json({error:'Атыңыз 2–40 таңбадан тұруы керек.'},400);if(u)return json({error:'Бұл email тіркелген. Кіру бетін ашыңыз.'},409);const salt=crypto.randomUUID(),id=crypto.randomUUID(),hash=await passwordHash(password,salt);await env.DB.prepare('INSERT INTO players (id,email,name,password_hash,salt,progress,created_at) VALUES (?,?,?,?,?,?,?)').bind(id,email,name,hash,salt,JSON.stringify({profile:registrationProfile}),Date.now()).run();u={id,email,name,password_hash:hash,salt,progress:JSON.stringify({profile:registrationProfile})};
 }else{const got=await passwordHash(password,u?.salt||'nonexistent-user-salt');const expected=u?.password_hash||'0'.repeat(64);let diff=0;for(let i=0;i<64;i++)diff|=got.charCodeAt(i)^expected.charCodeAt(i);if(!u||diff)return json({error:'Email немесе құпиясөз қате.'},401);}
 const token=hex(crypto.getRandomValues(new Uint8Array(32)).buffer);const created=await env.DB.prepare('INSERT INTO sessions (token,player_id,expires_at) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM players WHERE id=? AND password_hash=? AND salt=?)').bind(await digest(token),u!.id,Date.now()+14*86400000,u!.id,u!.password_hash,u!.salt).run();if(created.meta?.changes===0)return json({error:'Аккаунт өзгерді. Жаңа құпиясөзбен қайта кіріңіз.'},409);await auditSignIn(env.DB,u!.id,b.action,request);return json({user:publicUser(u!),progress:JSON.parse(u!.progress)},200,{'Set-Cookie':sessionCookie(request,token)});
 }catch(e){if(e instanceof Error&&/UNIQUE constraint failed: players.email/i.test(e.message))return json({error:'Бұл email тіркелген. Кіру бетін ашыңыз.'},409);console.error('Account operation failed',e instanceof Error?e.message:'unknown');return json({error:'Қызмет уақытша қолжетімсіз. Кейінірек қайталаңыз немесе демоны ашыңыз.'},503);}}
