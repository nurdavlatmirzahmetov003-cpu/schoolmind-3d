import {questions,knowledge,supportTopics,finalMissions,chatText} from './content.js';
export const courseKey='quest-learning-chat-v2';
export function normalize(value){return String(value).normalize('NFKC').toLocaleLowerCase('kk-KZ').replace(/[−–]/g,'-').replace(/[^\p{L}\p{N}-]+/gu,' ').trim().replace(/\s+/g,' ');}
export function isCorrect(q,value){const normalized=normalize(value);if(!normalized)return false;return [q.options[q.answer],...(q.aliases||[])].some(a=>normalize(a)===normalized);}
export const pointsFor=q=>({easy:10,medium:20,hard:30,final:30}[q.level]||0);
export function orderedQuestions(track){return ['easy','medium','hard'].flatMap(l=>questions.filter(q=>q.level===l).sort((a,b)=>Number(b.topic===track)-Number(a.topic===track)));}
export const newCourse=()=>({version:2,track:null,index:0,finalIndex:0,phase:'welcome',score:0,attempts:{},solved:[],messages:[{from:'bot',text:chatText.welcome}],mini:false,hint:0});
export function restoreCourse(raw){try{const c=JSON.parse(raw);if(c?.version!==2||!(c.phase==='welcome'||['active','finalIntro','final','done'].includes(c.phase))||!Array.isArray(c.messages)||!Array.isArray(c.solved))return newCourse();if(c.track&&!finalMissions[c.track])return newCourse();if(c.phase==='welcome')return newCourse();const ids=new Set([...questions,...Object.values(finalMissions).flatMap(m=>m.questions)].map(q=>q.id));return {...newCourse(),...c,index:Math.min(15,Math.max(0,Number(c.index)||0)),finalIndex:Math.min(3,Math.max(0,Number(c.finalIndex)||0)),score:Math.min(390,Math.max(0,Number(c.score)||0)),solved:[...new Set(c.solved.filter(id=>ids.has(id)))],attempts:c.attempts&&typeof c.attempts==='object'?c.attempts:{},messages:c.messages.filter(m=>['bot','user'].includes(m.from)&&typeof m.text==='string').slice(-120),mini:false};}catch{return newCourse();}}
export function currentQuestion(c){return c.track?(c.phase==='final'?finalMissions[c.track].questions[c.finalIndex]:orderedQuestions(c.track)[c.index]):null;}
const add=(c,...messages)=>({...c,messages:[...c.messages,...messages].slice(-120)});
const bot=(text,kind='plain')=>({from:'bot',text,kind});
export function courseReducer(c,a){
 if(a.type==='RESET')return newCourse();
 if(a.type==='START'&&!c.track&&finalMissions[a.track]){const n={...c,track:a.track,phase:'active'};return add(n,{from:'user',text:a.title},bot(a.intro),bot(chatText.ready),bot(currentQuestion(n).prompt,'question'));}
 const q=currentQuestion(c);if(!q||!['active','final'].includes(c.phase)){
  if(a.type==='FINAL_START'&&c.phase==='finalIntro'){const n={...c,phase:'final'};return add(n,bot(currentQuestion(n).prompt,'question'));}return c;
 }
 if(a.type==='ANSWER'&&!c.solved.includes(q.id)&&!c.mini){const tries=(c.attempts[q.id]||0)+1;let n=add({...c,attempts:{...c.attempts,[q.id]:tries}}, {from:'user',text:String(a.value).slice(0,600)});if(isCorrect(q,a.value))return add({...n,score:c.score+pointsFor(q),solved:[...c.solved,q.id],hint:0},bot(q.explanation,'correct'));return add({...n,hint:Math.min(2,tries)},bot(chatText.retry,'wrong'),bot(q.hints[Math.min(1,tries-1)],'hint'));}
 if(a.type==='HINT'&&!c.solved.includes(q.id))return add({...c,hint:Math.min(2,c.hint+1)},bot(q.hints[Math.min(1,c.hint)],'hint'));
 if(a.type==='MINI'&&q.mini&&!c.solved.includes(q.id))return add({...c,mini:true},bot(chatText.help),bot(q.mini.prompt,'question'));
 if(a.type==='MINI_ANSWER'&&c.mini){const right=a.index===q.mini.answer;let n=add(c,{from:'user',text:q.mini.options[a.index]},bot(right?chatText.miniRight:q.hints[1],right?'correct':'hint'));return right?add({...n,mini:false},bot(q.prompt,'question')):n;}
 if(a.type==='BACK'&&c.mini)return add({...c,mini:false},bot(q.prompt,'question'));
 if(a.type==='NEXT'&&c.solved.includes(q.id)){
  if(c.phase==='final'){if(c.finalIndex===2)return add({...c,phase:'done'},bot(chatText.finalDone,'success'));const n={...c,finalIndex:c.finalIndex+1,hint:0};return add(n,bot(currentQuestion(n).prompt,'question'));}
  if(c.index===14)return add({...c,index:15,phase:'finalIntro',hint:0},bot(chatText.finalIntro,'success'));
  const n={...c,index:c.index+1,hint:0};return add(n,...([5,10].includes(n.index)?[bot(chatText.nextLevel)]:[]),bot(currentQuestion(n).prompt,'question'));
 }return c;
}
export function findKnowledge(input){const n=normalize(input);const matches=k=>k.keys.some(key=>{const needle=normalize(key);return needle.length===1?n.split(' ').includes(needle):n.includes(needle);});return knowledge.find(k=>normalize(k.title)===n)||knowledge.slice(1).find(matches)||(matches(knowledge[0])?knowledge[0]:undefined);}
export function supportReply(input,context={}){
 const n=normalize(input);
 // Safety is checked before ordinary mood matching; do not infer a diagnosis.
 const danger=['суицид','өлгім','өлтір','өлім','өзіме зиян','өзімді жара','өмір сүргім келм','өмірден кет','жоғалып кеткім','зиян келтір','қан кет','қазір қауіп','пышақ','терезеден секір','want to die','kill myself'];
 if(danger.some(k=>n.includes(k)))return {text:chatText.safety,topic:'safety',actions:['trusted','safety'],urgent:true};
 const ordered=[...supportTopics.filter(t=>t.id==='bully'),...supportTopics.filter(t=>t.id!=='bully'&&t.id!=='joy'),...supportTopics.filter(t=>t.id==='joy')];
 const topic=ordered.find(t=>t.keys.some(k=>n.includes(normalize(k))));if(topic)return {text:topic.text,topic:topic.id,actions:topic.actions};
 if(['сәлем','салем','hello'].includes(n))return {text:chatText.supportWelcome,topic:null,actions:[]};
 if(n.includes('кеңес керек емес'))return {text:chatText.noAdvice,topic:context.topic,actions:['listen','check']};
 return {text:context.listening?chatText.heard:chatText.supportUnknown,topic:context.topic||null,actions:['listen','breathe','plan']};
}
export function voiceId(text){let h=2166136261;for(const c of text){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');}
export function kazakhNumber(n){const units=['нөл','бір','екі','үш','төрт','бес','алты','жеті','сегіз','тоғыз'];const tens=['','он','жиырма','отыз','қырық','елу','алпыс','жетпіс','сексен','тоқсан'];if(n<0)return 'минус '+kazakhNumber(-n);if(n<10)return units[n];if(n<100)return tens[Math.floor(n/10)]+(n%10?' '+units[n%10]:'');if(n<1000)return (n<200?'жүз':units[Math.floor(n/100)]+' жүз')+(n%100?' '+kazakhNumber(n%100):'');return String(n);}
export function speechText(text){return text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').replace(/13[–-]17 жаста/g,'он үш пен он жеті жас аралығында').replace(/18[–-]60 жаста/g,'он сегіз бен алпыс жас аралығында').replace(/5[–-]17 жаста/g,'бес пен он жеті жас аралығында').replace(/(\d+)[–-](\d+) (минут|сағат)/g,(_,a,b,unit)=>kazakhNumber(Number(a))+' '+unit+'тан '+kazakhNumber(Number(b))+' '+unit+'қа дейін').replace(/3D/gi,'үш өлшемді').replace(/\bX\b/g,'икс').replace(/\bY\b/g,'игрек').replace(/\bZ\b/g,'зет').replace(/\bScale\b/gi,'масштаб').replace(/\bRotate\b/gi,'бұру').replace(/\bPrimitive\b/gi,'примитив').replace(/\bTexture\b/gi,'текстура').replace(/\bJSON\b/g,'модель файлы').replace(/=/g,' тең ').replace(/[−–](?=\d)/g,'-').replace(/-?\d+(?:\.\d+)?/g,value=>{if(value.includes('.')){const [whole,part]=value.split('.');return kazakhNumber(Number(whole))+' бүтін '+(part.length===1?'оннан ':'жүзден ')+kazakhNumber(Number(part));}return kazakhNumber(Number(value));});}
