import test from 'node:test';
import assert from 'node:assert/strict';
import {createSession,sessionReducer,persistSession,guestState,MODE_KEY} from '../src/guest.js';
import {initialState,STORAGE_KEY,unlocked} from '../src/state.js';
import {missions,games,shopItems} from '../src/data.js';
import {gameInstructions} from '../src/games/instructions.js';
function storage(seed={}){const map=new Map(Object.entries(seed));return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
test('guest entry, practice, reload and exit preserve learner bytes and restore the original profile',()=>{
 const learner={...initialState(),xp:239,coins:52,profile:{name:'Айару',grade:'10',avatar:'🦊'},completed:['lesson-1','lesson-2'],games:['xyz']};
 const raw=JSON.stringify(learner),local=storage({[STORAGE_KEY]:raw}),session=storage();let s=createSession(local,session);
 const step=a=>{const previous=s;s=sessionReducer(s,a);persistSession(s,previous,local,session);assert.equal(local.getItem(STORAGE_KEY),raw);};
 step({type:'ENTER_GUEST'});assert.equal(session.getItem(MODE_KEY),'1');assert.ok(s.guest.profile);assert.equal(s.guest.completed.length,0);
 step({type:'PROGRESS',mode:'guest',action:{type:'GAME',id:'architect'}});step({type:'PROGRESS',mode:'guest',action:{type:'COMPLETE',id:'lesson-6'}});
 step({type:'PROGRESS',mode:'guest',action:{type:'BUILDER',objects:[{id:'demo'}]}});
 const reload=createSession(local,session);assert.equal(reload.mode,'guest');assert.ok(reload.guest.games.includes('architect'));
 step({type:'EXIT_GUEST'});assert.equal(s.learner.profile.name,'Айару');assert.equal(s.learner.xp,239);assert.equal(session.getItem(MODE_KEY),null);
 const before=s;step({type:'PROGRESS',mode:'guest',action:{type:'CYBER_RESET'}});assert.equal(s,before,'stale guest actions cannot mutate the learner');
});
test('guest opens all missions and shop items while the new learner still follows the learning path',()=>{
 const g=guestState();for(const m of missions)assert.equal(unlocked(g,m.id),true,m.id);
 assert.equal(unlocked(initialState(),'boss'),false);assert.equal(unlocked(g,'unknown'),false);
 for(const item of shopItems.filter(x=>x.id!=='hints'))assert.ok(g.inventory.includes(item.id));
 assert.ok(g.hints>0);assert.equal(g.bossStage,0);assert.equal(g.games.length,0);assert.equal(g.challenges.length,0);
});
test('each original game has a concise objective and concrete controls before play',()=>{
 assert.equal(games.length,15);for(const g of games){const steps=gameInstructions[g.id];assert.equal(steps.length,3,g.id);for(const text of steps)assert.ok(text.length>15&&text.length<180);}
});
