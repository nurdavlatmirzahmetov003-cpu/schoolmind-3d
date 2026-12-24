import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {fresh,restore,transition,proofCheck,correctChoice} from '../src/joyteka/engine.js';
const story=JSON.parse(fs.readFileSync(new URL('../src/joyteka/story.json',import.meta.url),'utf8'));
test('every quest link is valid; seven tasks and two meaningful branch choices reach two different endings',()=>{
 assert.equal(story.length,34);for(const n of story)for(const [,to]of n.answers)assert.ok(story[to]);
 for(const route of [5,6])for(const ending of [8,9]){let s=fresh();for(const to of [1,2,3,4,route,7,ending,ending===8?10:33])s=transition(s,to,correctChoice(s.node,0));assert.equal(s.solved.length,7);assert.equal(s.node,ending===8?10:33);assert.equal(s.build,route===5?0:1);}
});
test('two-level hints consume power once, including the first level when opening level two directly',()=>{let s={...fresh(),node:1};s=transition(s,14);assert.equal(s.energy,85);s=transition(s,1);s=transition(s,14);assert.equal(s.energy,85);s={...s,energy:0,node:2};assert.equal(transition(s,17).node,2);assert.ok(transition(s,17).error);});
test('written proofs require substance and final synthesis draws on three previous pieces of evidence',()=>{assert.ok(proofCheck(3,'1,5'));assert.ok(proofCheck(8,'Мен осы нұсқаны таңдаймын. '.repeat(20)));assert.equal(proofCheck(8,'Мен 180 мм өлшемді таңдаймын. Координата векторы дұрыс есептелді. Сфера ортасы 1,5 мәнінде болуы керек. Тірек 35 мм талабын сақтайды. Алгоритм алғашқы тіректі өткізіп жібермейді. Осы дәлелдерді біріктіріп сынақ жасауды ұсынамын.'),null);assert.equal(restore('broken').node,0);});
