import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {questions,tracks,voiceTexts,chatText,finalMissions} from '../src/chat/content.js';
import {newCourse,courseReducer,currentQuestion,orderedQuestions,isCorrect,restoreCourse,supportReply,findKnowledge,voiceId,speechText} from '../src/chat/engine.js';
import {initialState,reducer,hydrate} from '../src/state.js';

test('all three branches cover 15 questions, three levels, and their own three-part final mission',()=>{
 const sequences=[];
 for(const track of tracks){let c=courseReducer(newCourse(),{type:'START',track:track.id,title:track.title,intro:track.intro});assert.equal(c.phase,'active');const ordered=orderedQuestions(track.id);assert.equal(new Set(ordered.map(q=>q.id)).size,15);sequences.push(ordered.map(q=>q.id).join(','));for(const level of ['easy','medium','hard'])assert.equal(ordered.filter(q=>q.level===level).length,5);
 for(let i=0;i<15;i++){const q=currentQuestion(c);const n=courseReducer(c,{type:'ANSWER',value:q.options[q.answer]});assert.equal(n.solved.length,i+1);assert.equal(n.messages.at(-1).text,q.explanation);assert.equal(courseReducer(n,{type:'ANSWER',value:q.options[q.answer]}),n);c=courseReducer(n,{type:'NEXT'});}
 assert.equal(c.phase,'finalIntro');assert.equal(c.score,300);c=courseReducer(c,{type:'FINAL_START'});assert.equal(currentQuestion(c).id,finalMissions[track.id].questions[0].id);
 for(let i=0;i<3;i++){const q=currentQuestion(c);c=courseReducer(c,{type:'ANSWER',value:q.options[q.answer]});c=courseReducer(c,{type:'NEXT'});}
 assert.equal(c.phase,'done');assert.equal(c.score,390);assert.equal(c.solved.length,18);assert.equal(c.messages.at(-1).text,chatText.finalDone);assert.equal(courseReducer(c,{type:'NEXT'}),c);assert.deepEqual(restoreCourse(JSON.stringify(c)),c);
 }assert.equal(new Set(sequences).size,3);
});
test('incorrect answers, graduated hints, and branched remedial exercise retain the question and award no premature points',()=>{
 const t=tracks[0];let c=courseReducer(newCourse(),{type:'START',track:t.id,title:t.title,intro:t.intro});const q=currentQuestion(c);
 c=courseReducer(c,{type:'ANSWER',value:'Текстура'});assert.equal(c.score,0);assert.equal(c.index,0);assert.equal(c.messages.at(-1).text,q.hints[0]);c=courseReducer(c,{type:'ANSWER',value:'Қате'});assert.equal(c.messages.at(-1).text,q.hints[1]);assert.equal(courseReducer(c,{type:'NEXT'}),c);
 c=courseReducer(c,{type:'MINI'});assert.equal(c.mini,true);c=courseReducer(c,{type:'MINI_ANSWER',index:1-q.mini.answer});assert.equal(c.mini,true);c=courseReducer(c,{type:'MINI_ANSWER',index:q.mini.answer});assert.equal(c.mini,false);assert.equal(c.score,0);c=courseReducer(c,{type:'ANSWER',value:'Y'});assert.equal(c.score,10);assert.equal(c.attempts[q.id],3);
});
test('answer normalization handles Kazakh uppercase, coordinate notation, and negative signs without accepting unrelated prose',()=>{
 assert.ok(isCorrect(questions.find(q=>q.id==='dimensions'),' ҮШ! '));assert.ok(isCorrect(questions.find(q=>q.id==='aligned'),'X=0, Y=3, Z=0'));assert.ok(isCorrect(questions.find(q=>q.id==='negative'),'3'));assert.equal(isCorrect(questions.find(q=>q.id==='shapeTexture'),'Иә'),false);assert.equal(isCorrect(questions[0],''),false);assert.equal(isCorrect(questions[0],'Мен үш дегенге келіспеймін'),false);
});
test('course restoration recovers corrupt storage and limits untrusted persisted fields',()=>{
 assert.deepEqual(restoreCourse('{'),newCourse());assert.deepEqual(restoreCourse(JSON.stringify({version:2,track:'missing',phase:'active',messages:[],solved:[]})),newCourse());const c=restoreCourse(JSON.stringify({...newCourse(),score:-10,index:99,solved:['fake','fake']}));assert.equal(c.score,0);assert.equal(c.index,0);assert.deepEqual(c.solved,[]);
});
test('support responds through distinct stress, anger, bullying, and listening routes; urgent safety takes priority',()=>{
 assert.equal(supportReply('Емтиханға уайымдап отырмын').topic,'stress');assert.equal(supportReply('Ашуланып отырмын').topic,'anger');assert.equal(supportReply('Олар мені мазақ етеді, көңілім жаман').topic,'bully');assert.equal(supportReply('Маған жай ғана тыңдағаның керек',{listening:true}).text,chatText.heard);const danger=supportReply('Өзіме зиян келтіргім келеді, көңіл күйім жақсы');assert.equal(danger.urgent,true);assert.equal(danger.text,chatText.safety);assert.ok(danger.text.includes('111'));assert.ok(danger.text.includes('112'));assert.equal(supportReply('Қандай сезім екенін білмеймін').text,chatText.supportUnknown);
});
test('basic knowledge questions resolve to relevant explanations and unsupported questions are not fabricated',()=>{
 assert.ok(findKnowledge('Масштабтау'));assert.ok(findKnowledge('Жоғары қалай жылжытамын?').text.includes('Жылжыту'));assert.equal(findKnowledge('Ауа райы қандай?'),undefined);
});
test('completion reward is idempotent and preserves all previous mission progress on hydration',()=>{
 const s={...initialState(),completed:['lesson-1'],xp:10};const n=reducer(s,{type:'CHAT_COURSE_COMPLETE'});assert.equal(n.xp,60);assert.equal(n.coins,20);assert.deepEqual(n.completed,['lesson-1']);assert.equal(reducer(n,{type:'CHAT_COURSE_COMPLETE'}),n);assert.equal(reducer(hydrate(JSON.stringify(n)),{type:'CHAT_COURSE_COMPLETE'}).xp,60);
});
test('narration expands Latin axes, numbers, and decimals into Kazakh speech',()=>{
 const s=speechText('3D: X = −2, Y = 1.5, Z = 0. Scale 90.');assert.ok(s.includes('үш өлшемді'));assert.ok(s.includes('икс'));assert.ok(s.includes('минус екі'));assert.ok(s.includes('бір бүтін оннан бес'));assert.ok(s.includes('тоқсан'));assert.equal(/[0-9XYZ]/.test(s),false);
});
test('every scripted bot response has a unique local MP3 file in the deployed narration manifest',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../public/audio/manifest.json',import.meta.url)));const texts=[...new Set(voiceTexts)];assert.equal(new Set(texts.map(voiceId)).size,texts.length);
 for(const text of texts){const id=voiceId(text);assert.ok(manifest[id],id);assert.ok(statSync(new URL('../public'+manifest[id],import.meta.url)).size>1000);}
});
