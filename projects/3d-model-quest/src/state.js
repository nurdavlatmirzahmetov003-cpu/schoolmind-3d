import {badgeList, difficulties, missions} from './data.js';
export const STORAGE_KEY='model-quest-kz-v1';
export const rankNames=['Beginner','Explorer','Builder','Designer','3D Engineer','3D Master'];
export const initialState=()=>({version:1,profile:null,xp:0,coins:0,stars:0,completed:[],games:[],challenges:[],badges:[],inventory:[],hints:0,combo:0,bestCombo:0,correct:0,mistakes:0,difficulty:'easy',lastBonus:null,lastVisit:null,streak:0,builder:[],bossStage:0,secret:false,settings:{sound:false,volume:0.25,large:false,contrast:false,reduced:false,particles:true,subtitles:true,simple:false,extended:false}});
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Qyzylorda',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const rankIndex=s=>s.completed.includes('boss')?5:Math.min(4,Math.floor(s.xp/160));
export const level=s=>Math.floor(s.xp/100)+1;
export const accuracy=s=>(s.correct+s.mistakes)?Math.round(s.correct/(s.correct+s.mistakes)*100):0;
export function hydrate(raw){
 try {const v=JSON.parse(raw);const b=initialState();if(!v||v.version!==1)return b;return {...b,...v,xp:Math.max(0,Number(v.xp)||0),coins:Math.max(0,Number(v.coins)||0),completed:Array.isArray(v.completed)?v.completed:[],games:Array.isArray(v.games)?v.games:[],challenges:Array.isArray(v.challenges)?v.challenges:[],badges:Array.isArray(v.badges)?v.badges:[],inventory:Array.isArray(v.inventory)?v.inventory:[],builder:Array.isArray(v.builder)?v.builder:[],difficulty:difficulties[v.difficulty]?v.difficulty:'easy',settings:{...b.settings,...v.settings}};}catch{return initialState();}
}
export const unlocked=(s,id)=>{const i=missions.findIndex(m=>m.id===id);return i>=0&&(s.guest||i===0||s.completed.includes(missions[i-1]?.id));};
function awardBadges(s){
 const set=new Set(s.badges);
 const checks={first:s.completed.includes('lesson-1'),cube:s.completed.includes('lesson-3'),xyz:s.completed.includes('lesson-2'),material:s.completed.includes('lesson-5'),combo:s.bestCombo>=5,speed:s.games.includes('speed'),thinker:s.challenges.length>=5,architect:s.games.includes('architect'),boss:s.completed.includes('boss'),master:s.completed.includes('final'),secret:s.secret};
 badgeList.forEach(b=>{if(checks[b.id])set.add(b.id);});return {...s,badges:[...set]};
}
export function reducer(s,a){
 let n=s;const d=difficulties[s.difficulty];
 switch(a.type){
 case 'CYBER_REWARD': {
   const r=a.reward;if(!r||typeof r.id!=='string'||!/^((game:(coordinates|primitives|transform|geometry|light|projection|builder|debug|quiz)-[123](:star:[123])?)|(daily:\d{4}-\d{2}-\d{2}))$/.test(r.id)||!Number.isInteger(r.xp)||!Number.isInteger(r.stars)||r.xp<0||r.stars<0||r.stars>3)return s;
   if(Object.hasOwn(s.cyberRewards||{},r.id))return s;
   const daily=r.id.startsWith('daily:'),improve=r.id.includes(':star:');
   if(daily?(r.xp!==25||r.stars!==0):improve?(![5,10].includes(r.xp)||![1,2].includes(r.stars)):r.xp!==({1:40,2:70,3:110})[r.id.match(/-([123])/)[1]])return s;
   n={...s,cyberRewards:{...(s.cyberRewards||{}),[r.id]:{xp:r.xp,stars:r.stars}},cyberRewardXp:(s.cyberRewardXp||0)+r.xp,cyberRewardStars:(s.cyberRewardStars||0)+r.stars,xp:s.xp+r.xp,stars:s.stars+r.stars};break;
 }
 case 'CYBER_RESET': if(!s.cyberRewardXp&&!s.cyberRewardStars)return s;n={...s,xp:Math.max(0,s.xp-(s.cyberRewardXp||0)),stars:Math.max(0,s.stars-(s.cyberRewardStars||0)),cyberRewards:{},cyberRewardXp:0,cyberRewardStars:0};break;
 case 'PROFILE': n={...s,profile:a.profile};break;
 case 'DIFFICULTY': n={...s,difficulty:a.value};break;
 case 'SETTINGS': n={...s,settings:{...s.settings,...a.value}};break;
 case 'CHAT_COURSE_COMPLETE': if(s.chatCourseCompleted)return s;n={...s,chatCourseCompleted:true,xp:s.xp+50,coins:s.coins+20};break;
 case 'BUILDER': n={...s,builder:a.objects};break;
 case 'WRONG': n={...s,mistakes:s.mistakes+1,combo:0};break;
 case 'CORRECT': {const c=s.combo+1;n={...s,correct:s.correct+1,combo:c,bestCombo:Math.max(c,s.bestCombo)};break;}
 case 'COMPLETE': {
   if(s.completed.includes(a.id)||!unlocked(s,a.id))return s;
   const requirements={'arena':s.games.length>=5,'challenge':s.challenges.length>=5,'boss':s.bossStage>=6,'final':s.completed.includes('boss')};
   if(!s.guest&&a.id in requirements&&!requirements[a.id])return s;
   n={...s,completed:[...s.completed,a.id],xp:s.xp+(a.id==='boss'?100:d.xp),coins:s.coins+d.coins,stars:s.stars+3};break;
 }
 case 'GAME': if(s.games.includes(a.id))return s;n={...s,games:[...s.games,a.id],xp:s.xp+d.xp+(a.bonus||0),coins:s.coins+d.coins,stars:s.stars+1};break;
 case 'CHALLENGE': if(s.challenges.includes(a.id))return s;n={...s,challenges:[...s.challenges,a.id],xp:s.xp+d.xp,coins:s.coins+d.coins};break;
 case 'BOSS_STAGE': n={...s,bossStage:Math.min(6,s.bossStage+1)};break;
 case 'BONUS': {const t=today();if(s.lastBonus===t)return s;const yesterday=new Date(Date.now()-86400000);const y=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Qyzylorda'}).format(yesterday);n={...s,lastBonus:t,streak:s.lastBonus===y?s.streak+1:1,coins:s.coins+30,xp:s.xp+20};break;}
 case 'CHEST': if(s.inventory.includes(a.id))return s;n={...s,inventory:[...s.inventory,a.id],coins:s.coins+20,xp:s.xp+15,hints:s.hints+1};break;
 case 'BUY': if(s.coins<a.item.price||(a.item.id!=='hints'&&s.inventory.includes(a.item.id)))return s;n={...s,coins:s.coins-a.item.price,inventory:a.item.id==='hints'?s.inventory:[...s.inventory,a.item.id],hints:s.hints+(a.item.id==='hints'?5:0)};break;
 case 'HINT': if(s.difficulty==='easy')return s;if(s.hints>0)n={...s,hints:s.hints-1};else if(s.coins>=3)n={...s,coins:s.coins-3};else return s;break;
 case 'SECRET': if(s.secret)return s;n={...s,secret:true,xp:s.xp+40,coins:s.coins+25};break;
 default:return s;
 }
 return awardBadges(n);
}
export const vectorClose=(a,b,tolerance=.11)=>a.every((v,i)=>Math.abs(v-b[i])<tolerance);
export function checkBuild(objects,kind='robot'){
 const by=t=>objects.filter(o=>o.type===t);
 if(kind==='house'){
  const base=by('cube').find(o=>o.scale[0]>=1.5&&o.scale[1]>=1);
  if(!base)return {ok:false,hint:'Үйдің негізі үшін кубты X бойымен кемінде 1.5, Y бойымен кемінде 1 өлшемге келтір.'};
  const roof=objects.find(o=>o.type==='roof'&&o.position[1]>base.position[1]+.5&&Math.abs(o.position[0]-base.position[0])<.6);
  if(!roof)return {ok:false,hint:'Үшбұрыш шатырды негіздің үстіне, X бойынша ортаға орналастыр.'};
  const windows=by('cube').filter(o=>o.id!==base.id&&o.scale[0]<=.6&&o.scale[1]<=.6&&Math.abs(o.position[2]-base.position[2])>.4&&Math.abs(o.position[1]-base.position[1])<1.1);
  if(windows.length<2||Math.abs(windows[0].position[0]-windows[1].position[0])<.5)return {ok:false,hint:'Алдыңғы бетке екі шағын куб терезе қой. Олардың X координаталары бөлек болсын.'};
 }else{
  const body=by('cube')[0],head=by('sphere')[0],legs=by('cylinder');
  if(!body||!head||legs.length<2)return {ok:false,hint:'Кемінде 1 куб, 1 сфера және 2 цилиндр қажет.'};
  if(head.position[1]<body.position[1]+.6||Math.abs(head.position[0]-body.position[0])>.5)return {ok:false,hint:'Сфера басты куб дененің үстіне, X бойынша ортаға қой.'};
  if(legs.filter(o=>o.position[1]<body.position[1]-.3).length<2||Math.abs(legs[0].position[0]-legs[1].position[0])<.5)return {ok:false,hint:'Екі цилиндр аяқты денеден төмен, бір-бірінен бөлек орналастыр.'};
 }
 return {ok:true};
}
