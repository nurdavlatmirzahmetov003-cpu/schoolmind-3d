const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const context={console,Intl,Date,Math,Set,Map,JSON,Number,String,Object,Array,Error};vm.createContext(context);
const cases=`
let checks=0;const ok=(condition,message)=>{assert(condition,message);checks++;};
ok(BANK.length===100,'100 сұрақ');
ok(new Set(BANK.map(q=>q.id)).size===100,'ID қайталанбайды');
ok(new Set(BANK.map(q=>q.prompt)).size===100,'Сұрақ қайталанбайды');
for(const t of TOPICS){const qs=BANK.filter(q=>q.topic===t.id);ok(qs.length===10,t.name+': 10 сұрақ');for(const kind of Object.keys(TYPE_NAMES))ok(qs.filter(q=>q.kind===kind).length===2,t.id+': '+kind+' 2 сұрақ');}
for(const q of BANK){ok(!!q.explain,q.id+': түсіндірме');ok(grade(q,cloneAnswer(q.correct)),q.id+': дұрыс жауап бағаланады');
 if(q.kind==='match'){ok(q.pairs.length===3&&new Set(q.pairs.map(p=>p[1])).size===3,'Сәйкестендіру айқын');ok(!grade(q,q.correct.map(()=>0)),'Бір сипаттаманы қайталау дұрыс емес');}
 else {ok(q.options.length===(q.kind==='tf'?2:4),'Жауап саны');ok(new Set(q.options).size===q.options.length,'Нұсқалар бірегей');const indices=q.kind==='multi'?q.correct:[q.correct];ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<q.options.length),'Дұрыс жауап индексі');}
 if(q.kind==='multi'){ok(!grade(q,q.correct.slice(1)),'Кем жауап');ok(!grade(q,[...q.correct,q.options.findIndex((_,i)=>!q.correct.includes(i))]),'Артық жауап');ok(!grade(q,[...q.correct,q.correct[0]]),'Қайталанған нұсқа');}
 ok(!grade(q,null),'Бос жауап 0');
 if(q.kind==='image')ok(diagram(q.visual).startsWith('<svg')&&!!q.alt,'Көрнекілік және alt');
}
function cloneAnswer(v){return JSON.parse(JSON.stringify(v));}
const s=freshState(),now=Date.now();const all={id:'test-all',mode:'exam',label:'Барлық сұрақ',ids:BANK.map(q=>q.id),answers:Object.fromEntries(BANK.map(q=>[q.id,cloneAnswer(q.correct)])),checked:{},index:0,start:now-20000,deadline:now+40000};
const r=resultOf(all,now);ok(r.correct===100&&r.percent===100,'100/100 есептеледі');ok(recordResult(s,r)===1000,'Алғашқы 100 дұрыс жауап = 1000 XP');ok(recordResult(s,r)===0,'Бір нәтиже қайталанбайды');ok(summary(s).completed===10,'10 тақырып аяқталған');ok(xp(s)===1000,'XP');
const r2=resultOf({...all,id:'test-again'},now+1000);ok(recordResult(s,r2)===0,'Қайталау шексіз XP бермейді');
const wrong=BANK.find(q=>q.kind==='single');const bad=resultOf({id:'bad',mode:'review',label:'Қате',ids:[wrong.id],answers:{[wrong.id]:(wrong.correct+1)%4},start:now},now+2000);recordResult(s,bad);ok(mistakes(s).some(q=>q.id===wrong.id),'Қате жиналады');
recordResult(s,resultOf({id:'fixed',mode:'review',label:'Түзету',ids:[wrong.id],answers:{[wrong.id]:wrong.correct},start:now},now+3000));ok(!mistakes(s).some(q=>q.id===wrong.id),'Түзелген қате алынады');
const d=dailyQuestion();const dr={id:'daily1',mode:'daily',label:'Күн',ids:[d.id],answers:{[d.id]:cloneAnswer(d.correct)},start:now};ok(recordResult(s,resultOf(dr,now+4000))===15,'Күн бонусы');ok(recordResult(s,resultOf({...dr,id:'daily2'},now+5000))===0,'Күн бонусы бір рет');
for(let i=0;i<10;i++){const quick=selectQuestions('quick',s);ok(quick.length===10&&new Set(quick.map(q=>q.topic)).size===10,'Аралас тестте 10 тақырып');}
for(const count of [10,20,100]){const exam=selectQuestions('exam',s,null,count);ok(exam.length===count&&new Set(exam.map(q=>q.id)).size===count,'Емтиханда сұрақ саны');ok(TOPICS.every(t=>exam.filter(q=>q.topic===t.id).length===count/10),'Емтиханда тең үлес');}
ok(selectQuestions('image',s).length===20,'20 суретті сұрақ');ok(selectQuestions('review',s).length===10,'Қайталау 10 сұрақ');
s.active={...all,id:'resume',answers:{[BANK[0].id]:BANK[0].correct},index:4};const loaded=sanitizeState(JSON.parse(JSON.stringify(s)));ok(loaded.active.index===4&&loaded.active.answers[BANK[0].id]===BANK[0].correct,'Қайта жүктегенде жауап пен орын сақталады');ok(xp(loaded)===xp(s),'Сақтау XP өзгертпейді');ok(loaded.active.deadline===all.deadline,'Емтихан мерзімі сақталады');
const empty=resultOf({...all,id:'empty',answers:{}},now);ok(empty.percent===0&&empty.correct===0,'Бос тест 0 балл');
ok(BANK.filter(q=>q.level===0).length===30&&BANK.filter(q=>q.level===1).length===40&&BANK.filter(q=>q.level===2).length===30,'30/40/30 күрделілік');
ok(dayKey(Date.parse('2026-10-12T20:00:00Z'))==='2026-10-13','Qyzylorda күн шекарасы');ok(streak({...s,days:['2026-10-10','2026-10-11','2026-10-12']},'2026-10-12')===3,'3 күн серия');ok(streak({...s,days:['2026-10-09','2026-10-10']},'2026-10-12')===0,'Серия үзілісі');
console.log('Өтті: '+checks+' тексеру. 100 сұрақ, 10 тақырып, 5 формат, бағалау, XP, қателер, режимдер және сақтау.');
`;
context.assert=assert;vm.runInContext(read('question-bank.js')+'\n'+read('engine.js')+'\nconst CPU_PHOTO="";\n'+read('visuals.js')+'\n'+cases,context);
const html=read('cpu-arena.html');const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,3);scripts.forEach((s,i)=>new vm.Script(s[1],{filename:'inline-'+i+'.js'}));assert(html.includes('lang="kk"'));assert(html.includes('charset="UTF-8"'));for(const char of 'ӘәҒғҚқҢңӨөҰұҮүІі')assert(html.includes(char),'Әріп: '+char);console.log('HTML/JS синтаксисі мен қазақша таңбалар: дұрыс.');
