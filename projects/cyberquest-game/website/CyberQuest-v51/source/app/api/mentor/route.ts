import {reply,signedUser,validOrigin,academyDb,profile} from '../../../lib/academy';
import {env} from 'cloudflare:workers';
import {getLessonsForGrade,lessonForGrade} from '../../../public/academy/curriculum.js';
import {validCohort,inferRoute,routeLessons,teachingGrade} from '../../../public/academy/cohort-model.js';
import {cleanProgress} from '../../../public/academy/progress.js';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{
 if(!validOrigin(request))return reply({error:'Сұраныс қабылданбады.'},403);
 const raw=await request.text();if(raw.length>5000)return reply({error:'Сұрақ тым ұзын.'},413);let b;try{b=JSON.parse(raw);}catch{return reply({error:'Сұраныс қате.'},400);}if(!b||typeof b!=='object'||typeof b.question!=='string'||!b.question.trim()||b.question.length>600)return reply({error:'Сұрағыңды 1–600 таңбамен жаз.'},400);
 const u=await signedUser(request);if(b.ownerId&&b.ownerId!==u?.id)return reply({error:'Аккаунт өзгерді. Көмекшіні қайта аш.'},409);
 let cohort=validCohort(b.cohort),grade=Math.max(1,Math.min(11,Number(b.grade)||8));
 if(u){const db=await academyDb(),row=await db.prepare('SELECT grade,progress FROM academy_profiles WHERE player_id=?').bind(u.id).first<{grade:number;progress:string}>();let p=cleanProgress(null);try{p=cleanProgress(JSON.parse(row?.progress||'{}'));}catch{}p.grade=row?.grade||8;const route=inferRoute(p,profile(u));if(route){if(cohort&&cohort!==route.id)return reply({error:'Оқу бағытың өзгерді. Сұрақты қайта жібер.'},409);cohort=route.id;}grade=p.grade;}
 const progress=cohort?{route:{id:cohort},grade}:null,lessons=progress?routeLessons(progress):getLessonsForGrade(grade),l=lessons.find((x:any)=>x.id===String(b.lessonId))||lessons[0];if(!l)return reply({error:'Сабақ табылмады.'},400);
 const bindings=env as unknown as Record<string,string>,endpoint=bindings.CQ_MENTOR_ENDPOINT,token=bindings.CQ_MENTOR_TOKEN;let providerUnavailable=false;
 if(endpoint&&token&&u){providerUnavailable=true;try{
  if(new URL(endpoint).protocol!=='https:')throw Error('Provider URL unavailable');const db=await academyDb(),window=Math.floor(Date.now()/60000),key='ayu:'+u.id;
  await db.prepare('INSERT INTO auth_limits (key,attempts,window) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window=? THEN attempts+1 ELSE 1 END,window=?').bind(key,window,window,window).run();const limit=await db.prepare('SELECT attempts FROM auth_limits WHERE key=?').bind(key).first<{attempts:number}>();if((limit?.attempts||0)>12)return reply({error:'Сұрақ тым жиі жіберілді. Бір минуттан кейін қайта көр.'},429);
  const result=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({model:bindings.CQ_MENTOR_MODEL,messages:[{role:'system',content:`Сен AYU — қазақша киберқауіпсіздік оқу серігісің. Бағыт: ${cohort||'мектеп'}. Қысқа, түсінікті жауап бер. Тек берілген сабақтан түсіндір. Құпиясөз, код, жеке дерек сұрама. Білмесең нақты айт. Сабақ: ${JSON.stringify(l)}`},{role:'user',content:b.question}],max_tokens:500}),signal:AbortSignal.timeout(12000)});
  if(result.ok){const data:any=await result.json(),answer=data.choices?.[0]?.message?.content||data.answer;if(typeof answer==='string'&&answer.trim())return reply({mode:'ai',answer:answer.slice(0,4000),lessonId:l.id,cohort});}
 }catch{}}
 const lower=b.question.toLowerCase(),related=lessons.find((x:any)=>(/құпия|аккаунт|код/.test(lower)&&x.region==='password')||(/хат|фишинг|домен/.test(lower)&&x.region==='phishing')||(/желі|wi-fi/.test(lower)&&x.region==='network'))||l;
 return reply({mode:'guided',answer:`Бірге қарайық: ${related.title}. ${related.takeaway}\nМысал: ${related.sections[0].example}\nАлдымен осы мысалдағы белгілерді өзің салыстырып көр.`,lessonId:related.id,cohort,providerUnavailable});
 }catch{return reply({error:'AYU-мен байланыс аяқталмады. Сабақ мәтінінен жалғастыруға болады.'},503);}}
