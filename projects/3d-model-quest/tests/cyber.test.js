import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {initialState,reducer,hydrate} from '../src/state.js';
const html=fs.readFileSync(new URL('../public/cyber-lab.html',import.meta.url),'utf8');
const core=html.match(/<script id="cyber-core">([\s\S]*?)<\/script>/)[1];
const context={window:{},Intl,Date};vm.runInNewContext(core,context);const C=context.window.CyberCore;
const plain=v=>JSON.parse(JSON.stringify(v));

test('standalone module and embedded game logic have valid JavaScript syntax',()=>{
 const module=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
 const r=spawnSync(process.execPath,['--input-type=module','--check'],{input:module,encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 assert.equal(C.games.length,8);assert.equal(C.stages.length,4);assert.ok(C.badges.length>=12);
});
test('all 24 game levels accept the correct solution and reject meaningful wrong answers',()=>{
 for(const g of C.games)for(let l=1;l<=3;l++){
  const t=C.task(g.id,l,0);let d,wrong;
  if(g.id==='coordinates'){d={x:t.target[0],y:t.target[1],z:t.target[2]};wrong={...d,x:d.x+1};}
  if(g.id==='primitives'){d={parts:plain(t.parts)};wrong={parts:d.parts.slice(1)};}
  if(g.id==='transform'){d={...t.target};wrong={...d,scale:d.scale+.3};}
  if(g.id==='geometry'){d={v:t.counts[0],e:t.counts[1],f:t.counts[2]};wrong={...d,e:d.e+1};assert.equal(d.v-d.e+d.f,2);}
  if(g.id==='light'){d={r:64,g:160,b:240,lx:-2,lz:3,material:'metal',roughness:.2};wrong={...d,r:255,lx:2,material:'glass'};}
  if(g.id==='projection'){d={choice:t.answer};wrong={choice:(t.answer+1)%3};assert.equal(new Set(t.options.map(v=>[...v].sort().join('|'))).size,3);}
  if(g.id==='builder'){d={execution:C.runProgram(C.sampleProgram(l,true))};wrong={execution:C.runProgram(C.sampleProgram(l,false))};}
  if(g.id==='debug'){d={line:t.line,fix:t.fix};wrong={...d,line:(t.line+1)%4};}
  assert.equal(C.check(t,d),true,g.id+' '+l+' correct');assert.equal(C.check(t,wrong),false,g.id+' '+l+' wrong');
 }
});
test('coordinate tasks vary while remaining valid for all generation seeds',()=>{for(let seed=0;seed<30;seed++)for(let l=1;l<=3;l++){const t=C.task('coordinates',l,seed);assert.equal(t.target.length,3);assert.ok(t.target.every(n=>n>=-3&&n<=3));assert.equal(t.read,l===2);}});
test('real condition and nested loop interpreter handles occupied cells and bounds',()=>{
 const r=C.runProgram([{op:'cube'},{op:'if',condition:'occupied',body:[{op:'move'}]},{op:'if',condition:'empty',body:[{op:'cube'}]}]);
 assert.equal(r.blocks.length,2);assert.ok(r.ifUsed);assert.deepEqual(plain(r.blocks),[[0,0,0],[1,0,0]]);
 assert.throws(()=>C.runProgram([{op:'repeat',n:8,body:[{op:'repeat',n:8,body:[{op:'repeat',n:8,body:[{op:'cube'}]}]}]}]),/180/);
 assert.throws(()=>C.runProgram([{op:'repeat',n:8,body:[{op:'up'},{op:'up'}]}]),/торынан/);
});
test('stage and locked-room requirements derive from real XP and achievements',()=>{
 let s=C.initial();assert.deepEqual([0,299,300,699,700,1199,1200].map(C.stage),[0,0,1,1,2,2,3]);
 assert.equal(C.unlock(s,C.items.find(i=>i.id==='printer')),false);s=C.complete(s,'primitives',1,3);
 assert.equal(C.unlock(s,C.items.find(i=>i.id==='printer')),true);assert.equal(C.unlock(s,C.items.find(i=>i.id==='computer')),true);
 assert.equal(C.unlock(s,C.items.find(i=>i.id==='arm')),false);assert.equal(C.unlock(s,C.items.find(i=>i.id==='hologram'),700),true);
});
test('replay cannot farm rewards; improvement gives only the extra stars',()=>{
 let s=C.initial();assert.equal(C.complete(s,'geometry',3,3),s);
 s=C.complete(s,'geometry',1,1,{date:'2026-10-19'});const old=s.xp;s=C.complete(s,'geometry',1,1,{date:'2026-10-19'});assert.equal(s.xp,old);
 s=C.complete(s,'geometry',1,3,{date:'2026-10-19'});assert.equal(s.xp,old+10);const count=s.rewards.length;s=C.complete(s,'geometry',1,3,{date:'2026-10-19'});assert.equal(s.rewards.length,count);
});
test('daily quest can be repeated but grants once per date; stale visits never erase achievements',()=>{
 let s=C.initial(),date='2026-10-19',g=C.dailyGame(date);s=C.complete(s,g.id,1,3,{date});assert.equal(s.xp,65);s=C.complete(s,g.id,1,3,{date});assert.equal(s.xp,65);
 for(let i=1;i<=7;i++)s=C.awardBadges(C.visit(s,'2026-10-'+String(i).padStart(2,'0')));
 assert.ok(s.badges.includes('seven'));const xp=s.xp;s=C.visit(s,'2026-10-19');assert.equal(s.streak,1);assert.ok(s.badges.includes('seven'));assert.equal(s.xp,xp);
});
test('room enforces wall and collision constraints and retains layout through reload',()=>{
 const s=C.initial();assert.equal(C.canPlace(s.room,'computer',-2.8,-1.7),false);assert.equal(C.canPlace(s.room,'desk',4.5,0),false);
 const p=C.freePlace(s.room,'computer');assert.ok(p);s.room.computer={...p,rotation:90};s.avatar.name='Зерек';s.avatar.type='nova';s.created=true;
 const n=C.hydrate(JSON.stringify(s));assert.deepEqual(plain(n.room),plain(s.room));assert.deepEqual(plain(n.avatar),plain(s.avatar));
 assert.equal(C.hydrate('{bad').xp,0);assert.equal(C.hydrate('{"version":1,"xp":-100}').xp,0);
});
test('skill chart uses each skill independently, not overall XP',()=>{let s=C.initial();s.xp=500;assert.equal(C.skill(s,'coordinates'),0);s=C.complete(s,'coordinates',1,3);assert.equal(C.skill(s,'coordinates'),33);s=C.complete(s,'coordinates',2,3);s=C.complete(s,'coordinates',3,3);assert.equal(C.skill(s,'coordinates'),100);assert.equal(C.skill(s,'debug'),0);});
test('host bridge preserves legacy progress, deduplicates replayed messages and resets only new module',()=>{
 let host={...initialState(),xp:500,stars:12,completed:['lesson-1','lesson-2'],profile:{name:'Оқушы',grade:'9',avatar:'🤖'}};
 let child=C.complete(C.initial(),'coordinates',1,1,{date:'2026-10-19'});child=C.complete(child,'coordinates',1,3,{date:'2026-10-19'});
 for(const reward of child.rewards)host=reducer(host,{type:'CYBER_REWARD',reward});const xp=host.xp;
 for(const reward of child.rewards)host=reducer(host,{type:'CYBER_REWARD',reward});assert.equal(host.xp,xp);assert.equal(host.xp,500+child.xp);
 assert.equal(reducer(host,{type:'CYBER_REWARD',reward:{id:'game:debug-1',xp:999,stars:3}}),host);
 host=hydrate(JSON.stringify(host));host=reducer(host,{type:'CYBER_RESET'});assert.equal(host.xp,500);assert.equal(host.stars,12);assert.deepEqual(host.completed,['lesson-1','lesson-2']);assert.equal(host.profile.name,'Оқушы');
});
test('40 fixed robot phrases each have a matching real Kazakh audio asset',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../public/cyber-robot-voices.json',import.meta.url),'utf8'));assert.equal(Object.keys(data).length,5);
 for(const g of Object.values(data)){assert.ok(g.phrases.length>=8);assert.equal(new Set(g.phrases.map(p=>p.text)).size,g.phrases.length);for(const p of g.phrases){const file=new URL('../public'+p.audio,import.meta.url);assert.ok(fs.statSync(file).size>1000);}}
 assert.ok(!html.includes("startsWith('ru')"));
});
