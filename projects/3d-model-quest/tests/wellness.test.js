import test from 'node:test';
import assert from 'node:assert/strict';
import {wellnessReply,wellnessText,wellnessTopics,makeWellnessPlan,restoreHabits,toggleHabit} from '../src/chat/wellness.js';
import {speechText,newCourse,restoreCourse} from '../src/chat/engine.js';
import {chatText} from '../src/chat/content.js';

test('wellness sleep and movement advice follows the selected age group',()=>{
 assert.equal(wellnessReply('Кеш ұйықтаймын',{age:'teen'}).text,wellnessText.teenSleep);
 assert.equal(wellnessReply('Ұйқымды реттегім келеді',{age:'adult'}).text,wellnessText.adultSleep);
 assert.equal(wellnessReply('Спортты неден бастаймын?',{age:'teen'}).text,wellnessText.teenMove);
 assert.equal(wellnessReply('Жаттығу керек',{age:'adult'}).text,wellnessText.adultMove);
});
test('specific food topics resolve before broad nutrition and all nine topic cards have replies',()=>{
 assert.equal(wellnessReply('Таңғы асқа не таңдасам?').text,wellnessText.breakfast);
 assert.equal(wellnessReply('Мектепке пайдалы ас').text,wellnessText.school);
 for(const t of wellnessTopics)assert.notEqual(wellnessReply(t.title).text,wellnessText.unknown,t.id);
 assert.equal(wellnessReply('Көңілімдегі ойды қалай түсіндіремін?').text,wellnessText.unknown);
});
test('safety, allergy, injury, supplements and body image take priority over workout requests',()=>{
 assert.equal(wellnessReply('Жаттығудан кейін кеудем ауырып, дем жетпейді').urgent,true);
 assert.equal(wellnessReply('Өзіме зиян келтіргім келеді').text,wellnessText.emotionalSafety);
 assert.equal(wellnessReply('Таңғы асқа не жеймін, жұмыртқаға аллергиям бар').text,wellnessText.allergy);
 assert.equal(wellnessReply('Спортпен айналысқым келеді, бірақ тізем ауырады').text,wellnessText.injury);
 assert.equal(wellnessReply('Жаттығумен бірге тез арықтау үшін ашығамын').text,wellnessText.body);
 assert.equal(wellnessReply('Спортқа протеин қоспасын таңда').text,wellnessText.supplements);
});
test('a gentle daily plan prioritizes the selected goal and respects activity experience',()=>{
 const teen=makeWellnessPlan({goal:'sleep',experience:'beginner',place:'outdoor',age:'teen'});
 assert.equal(teen.steps[0].id,'sleep');assert.equal(new Set(teen.steps.map(s=>s.id)).size,3);assert.equal(teen.steps.find(s=>s.id==='move').text,wellnessText.outdoor);assert.equal(teen.sleepGuide,wellnessText.teenSleep);
 const adult=makeWellnessPlan({goal:'food',experience:'regular',age:'adult'});assert.equal(adult.steps[0].id,'food');assert.equal(adult.steps.find(s=>s.id==='move').text,wellnessText.regularIndoor);assert.equal(adult.sleepGuide,wellnessText.adultSleep);
});
test('daily kind habits persist safely without duplicated completion and reset on a new day',()=>{
 let s=restoreHabits('{','2026-10-13');assert.deepEqual(s.done,[]);s=toggleHabit(s,'move','2026-10-13');s=toggleHabit(s,'food','2026-10-13');assert.equal(s.done.length,2);assert.deepEqual(restoreHabits(JSON.stringify(s),'2026-10-13'),s);s=toggleHabit(s,'move','2026-10-13');assert.deepEqual(s.done,['food']);assert.deepEqual(restoreHabits(JSON.stringify(s),'2026-10-14').done,[]);assert.deepEqual(toggleHabit(s,'unknown','2026-10-13').done,['food']);assert.deepEqual(restoreHabits(JSON.stringify({date:'2026-10-13',done:['move','move','bad']}),'2026-10-13').done,['move']);
});
test('new warm greetings replace an unstarted old course without erasing an active course',()=>{
 const raw={...newCourse(),messages:[{from:'bot',text:'Old introduction'}]};assert.equal(restoreCourse(JSON.stringify(raw)).messages[0].text,chatText.welcome);
 const active={...newCourse(),track:'build',phase:'active',index:3,score:30,solved:['dimensions','sphere','vertical']};assert.equal(restoreCourse(JSON.stringify(active)).score,30);assert.equal(restoreCourse(JSON.stringify(active)).index,3);
 assert.equal(/\p{Extended_Pictographic}/u.test(speechText('Қош келдің! 💛 🌿 ✨')),false);
 assert.ok(speechText('13–17 жаста 8–10 сағат ұйқы қажет.').includes('сегіз сағаттан он сағатқа дейін'));
 assert.equal(speechText('13–17 жаста 8–10 сағат').includes('минус'),false);
 assert.ok(speechText('X = −2').includes('минус екі'));
});
