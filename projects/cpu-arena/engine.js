const STORAGE_KEY='cpu-arena-kz-v1';
const TYPE_NAMES={single:'Бір дұрыс жауап',multi:'Бірнеше дұрыс жауап',tf:'Ақиқат / Жалған',match:'Сәйкестендіру',image:'Суретті тапсырма'};
const LEVELS=['Бастапқы','Орта','Жоғары'];
const freshState=()=>({version:1,name:'Зерттеуші',history:[],stats:{},earned:[],daily:[],days:[],labVisited:false,active:null,lastResult:null});
function dayKey(time=Date.now()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Qyzylorda',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));}
function previousDay(key){const d=new Date(key+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);}
function streak(s,today=dayKey()){const days=new Set(s.days);let d=days.has(today)?today:previousDay(today),n=0;while(days.has(d)){n++;d=previousDay(d);}return n;}
function grade(q,a){
 if(q.kind==='multi')return Array.isArray(a)&&a.length===q.correct.length&&new Set(a).size===a.length&&q.correct.every(x=>a.includes(x));
 if(q.kind==='match')return Array.isArray(a)&&a.length===q.correct.length&&q.correct.every((x,i)=>a[i]===x);
 return Number.isInteger(a)&&a===q.correct;
}
function answered(q,a){return q.kind==='match'?Array.isArray(a)&&a.length===q.pairs.length&&a.every(x=>Number.isInteger(x)&&x>=0&&x<q.pairs.length):q.kind==='multi'?Array.isArray(a)&&a.length>0:Number.isInteger(a);}
function normalizeAnswer(q,a){
 if(q.kind==='multi')return Array.isArray(a)?[...new Set(a.filter(x=>Number.isInteger(x)&&x>=0&&x<q.options.length))]:[];
 if(q.kind==='match')return q.pairs.map((_,i)=>Array.isArray(a)&&Number.isInteger(a[i])&&a[i]>=0&&a[i]<q.pairs.length?a[i]:null);
 return Number.isInteger(a)&&a>=0&&a<q.options.length?a:null;
}
function resultOf(session,now=Date.now()){
 const correct=session.ids.filter(id=>grade(QUESTION_MAP[id],session.answers[id])).length;
 return {id:session.id,mode:session.mode,label:session.label,ids:[...session.ids],answers:JSON.parse(JSON.stringify(session.answers)),correct,total:session.ids.length,percent:Math.round(correct/session.ids.length*100),at:now,timeLimit:session.deadline?Math.round((session.deadline-session.start)/60000):null,elapsed:Math.max(0,Math.round((Math.min(now,session.deadline||now)-session.start)/1000))};
}
function recordResult(s,r){
 if(s.history.some(h=>h.id===r.id))return 0;
 const earned=new Set(s.earned),before=earned.size;
 for(const id of r.ids){const ok=grade(QUESTION_MAP[id],r.answers[id]);const old=s.stats[id]||{attempts:0,correct:0};s.stats[id]={attempts:old.attempts+1,correct:old.correct+(ok?1:0),lastCorrect:ok,seenAt:r.at};if(ok)earned.add(id);}
 s.earned=[...earned];s.history.push(r);s.history=s.history.slice(-200);const d=dayKey(r.at);if(!s.days.includes(d))s.days.push(d);
 let bonus=0;if(r.mode==='daily'&&r.correct===r.total&&!s.daily.includes(d)){s.daily.push(d);bonus=15;}
 s.lastResult=r.id;s.active=null;return (earned.size-before)*10+bonus;
}
function xp(s){return s.earned.length*10+s.daily.length*15;}
function playerLevel(s){const n=xp(s),limits=[0,100,250,450,700,1000],labels=['Бастаушы','Ізденуші','Білімгер','Маман','Сарапшы','Чемпион'];let index=limits.reduce((a,v,i)=>n>=v?i:a,0);return {index,name:labels[index],next:limits[index+1]||null,progress:index===5?100:Math.round((n-limits[index])/(limits[index+1]-limits[index])*100)};}
function topicStats(s,id){const qs=BANK.filter(q=>q.topic===id),seen=qs.filter(q=>s.stats[q.id]).length,mastered=qs.filter(q=>s.stats[q.id]?.lastCorrect).length;const runs=s.history.filter(h=>h.ids.length===10&&h.ids.every(qid=>QUESTION_MAP[qid].topic===id));return {seen,mastered,complete:seen===10,best:runs.length?Math.max(...runs.map(r=>r.percent)):null};}
function summary(s){const total=s.history.reduce((n,h)=>n+h.total,0),correct=s.history.reduce((n,h)=>n+h.correct,0);return {total,correct,accuracy:total?Math.round(correct/total*100):0,completed:TOPICS.filter(t=>topicStats(s,t.id).complete).length,best:s.history.length?Math.max(...s.history.map(h=>h.percent)):null};}
function mistakes(s){return BANK.filter(q=>s.stats[q.id]&&!s.stats[q.id].lastCorrect);}
function shuffle(a,random=Math.random){const out=[...a];for(let i=out.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function dailyQuestion(date=dayKey()){let h=0;for(const c of date)h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;return BANK[h%BANK.length];}
function selectQuestions(mode,s,topic=null,count=20){
 if(mode==='topic')return BANK.filter(q=>q.topic===topic);
 if(mode==='quick')return shuffle(TOPICS.map(t=>shuffle(BANK.filter(q=>q.topic===t.id))[0]));
 if(mode==='image')return shuffle(BANK.filter(q=>q.kind==='image'));
 if(mode==='daily')return [dailyQuestion()];
 if(mode==='exam'){const per=count/10;return shuffle(TOPICS.flatMap(t=>shuffle(BANK.filter(q=>q.topic===t.id)).slice(0,per)));}
 if(mode==='review'){const wrong=shuffle(mistakes(s));const used=new Set(wrong.map(q=>q.id));const weak=[...TOPICS].sort((a,b)=>topicStats(s,a.id).mastered-topicStats(s,b.id).mastered);let rest=weak.flatMap(t=>shuffle(BANK.filter(q=>q.topic===t.id&&!used.has(q.id))));return [...wrong,...rest].slice(0,10);}
 return [];
}
function cleanSession(a){
 if(!a||typeof a!=='object'||typeof a.id!=='string'||!Array.isArray(a.ids)||a.ids.length<1||a.ids.length>100||a.ids.some(id=>!QUESTION_MAP[id])||new Set(a.ids).size!==a.ids.length||!Number.isFinite(a.start))return null;
 const mode=['topic','quick','image','daily','exam','review'].includes(a.mode)?a.mode:'quick';
 const answers=Object.fromEntries(a.ids.map(id=>[id,normalizeAnswer(QUESTION_MAP[id],a.answers?.[id])]));
 const checked=Object.fromEntries(a.ids.filter(id=>mode!=='exam'&&a.checked?.[id]&&answered(QUESTION_MAP[id],answers[id])).map(id=>[id,true]));
 return {id:a.id.slice(0,100),mode,label:typeof a.label==='string'?a.label.slice(0,150):'Тест',ids:a.ids,answers,checked,index:Math.max(0,Math.min(a.ids.length-1,Number.isInteger(a.index)?a.index:0)),start:a.start,deadline:mode==='exam'&&Number.isFinite(a.deadline)?a.deadline:mode==='exam'?a.start+1200000:null};
}
function sanitizeState(raw){
 if(!raw||raw.version!==1||!Array.isArray(raw.history))throw new Error('Бұл CPU Arena деректер файлы емес.');
 const s=freshState();s.name=typeof raw.name==='string'?raw.name.trim().slice(0,40)||s.name:s.name;
 for(const h of raw.history.slice(-200)){const session=cleanSession({...h,start:Number.isFinite(h.at)?h.at:Date.now()});if(!session)continue;const r=resultOf(session,Number.isFinite(h.at)?h.at:Date.now());r.timeLimit=h.mode==='exam'&&Number.isFinite(h.timeLimit)?Math.max(1,Math.min(h.timeLimit,180)):null;r.elapsed=Number.isFinite(h.elapsed)?Math.max(0,Math.min(h.elapsed,86400)):0;recordResult(s,r);}
 for(const [id,v] of Object.entries(raw.stats||{})){if(QUESTION_MAP[id]&&v&&Number.isInteger(v.attempts)&&v.attempts>0&&Number.isInteger(v.correct)&&v.correct>=0&&v.correct<=v.attempts&&typeof v.lastCorrect==='boolean')s.stats[id]={attempts:Math.min(v.attempts,100000),correct:Math.min(v.correct,100000),lastCorrect:v.lastCorrect,seenAt:Number.isFinite(v.seenAt)?v.seenAt:0};}
 s.earned=[...new Set((Array.isArray(raw.earned)?raw.earned:s.earned).filter(id=>QUESTION_MAP[id]&&s.stats[id]?.correct>0))];
 const dates=v=>[...new Set((Array.isArray(v)?v:[]).filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))))].slice(-3000);
 s.days=dates(raw.days);s.daily=dates(raw.daily);s.labVisited=raw.labVisited===true;s.active=cleanSession(raw.active);s.lastResult=s.history.some(h=>h.id===raw.lastResult)?raw.lastResult:s.history.at(-1)?.id||null;return s;
}
function achievements(s){const a=summary(s);return [
 {id:'first',icon:'flag',name:'Алғашқы қадам',description:'Алғашқы тестті аяқта',done:s.history.length>0},
 {id:'perfect',icon:'star',name:'Мінсіз нәтиже',description:'Кемінде 10 сұрақтан 100% жина',done:s.history.some(h=>h.total>=10&&h.percent===100)},
 {id:'five',icon:'layers',name:'Көкжиек кеңейді',description:'5 тақырыптың барлық сұрағын өт',done:a.completed>=5},
 {id:'lab',icon:'flask',name:'CPU зерттеушісі',description:'Зертханада бір циклді орында',done:s.labVisited},
 {id:'daily',icon:'sun',name:'Күнделікті ізденіс',description:'Күн тапсырмасын 3 күн дұрыс орында',done:s.daily.length>=3},
 {id:'all',icon:'trophy',name:'Arena чемпионы',description:'100 сұрақтың әрқайсын дұрыс орында',done:s.earned.length===100}
 ];}
