import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import * as Three from '../public/vendor/cyber/three.module.min.js';
const html=fs.readFileSync(new URL('../public/cyber-lab.html',import.meta.url),'utf8');
const core=html.match(/<script id="cyber-core">([\s\S]*?)<\/script>/)[1];
const code=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/\/\/ THREE_BOOTSTRAP_START[\s\S]*?\/\/ THREE_BOOTSTRAP_END/,'THREE=window.__THREE;OrbitControls=window.__Controls;');
const voiceData=JSON.parse(fs.readFileSync(new URL('../public/cyber-robot-voices.json',import.meta.url),'utf8'));
// DOM interaction tests are deliberately separate from real browser/WebGL verification.
async function setup(saved=null,denyStorage=false,guest=false,guestSaved=null){
 const dom=new JSDOM('<!doctype html><html><body><div id="app"></div><div id="dialog-root"></div><div id="toast-root"></div></body></html>',{url:'https://cyber-unit.test/cyber-lab.html'+(guest?'?guest=1':''),runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;w.matchMedia=()=>({matches:true});w.ResizeObserver=class{constructor(cb){this.cb=cb;}observe(){this.cb();}disconnect(){}};w.structuredClone=structuredClone;
 w.fetch=async()=>({ok:true,json:async()=>voiceData});w.Audio=class{play(){return Promise.resolve();}pause(){}};
 w.HTMLCanvasElement.prototype.getContext=()=>({font:'',textAlign:'',textBaseline:'',fillStyle:'',fillText(){},clearRect(){},measureText(){return {width:100};}});
 Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return 800;}});Object.defineProperty(w.HTMLElement.prototype,'clientHeight',{get(){return this.className==='scene'?500:1200;}});
 w.HTMLCanvasElement.prototype.getBoundingClientRect=()=>({x:0,y:0,left:0,top:0,width:800,height:500,right:800,bottom:500});
 w.__Controls=class{constructor(camera){this.camera=camera;this.target=new Three.Vector3();}update(){this.camera.lookAt(this.target);this.camera.updateMatrixWorld();}dispose(){}reset(){}};
 class Renderer{constructor(){this.domElement=w.document.createElement('canvas');this.shadowMap={};}setPixelRatio(){}setClearColor(){}setSize(){}render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld();w.__scene=scene;w.__camera=camera;}dispose(){}}
 w.__THREE={...Three,WebGLRenderer:Renderer};
 if(saved)w.localStorage.setItem('quest-cyber-lab-v1',saved);
 if(guestSaved)w.sessionStorage.setItem('quest-cyber-guest-v1',guestSaved);
 w.localStorage.setItem('model-quest-kz-v1',JSON.stringify({xp:0,profile:{name:'Ескі профиль'},settings:{reduced:true}}));
 if(denyStorage)w.Storage.prototype.setItem=()=>{throw new Error('quota');};
 w.eval(core);await w.eval('(async()=>{'+code+'})()');await new Promise(r=>setTimeout(r,0));
 const $=s=>w.document.querySelector(s),click=s=>{const el=$(s);assert.ok(el,'element '+s);el.click();},input=(s,v)=>{const el=$(s);assert.ok(el,'input '+s);el.value=String(v);el.dispatchEvent(new w.Event('input',{bubbles:true}));};
 const close=()=>{w.dispatchEvent(new w.Event('pagehide'));w.close();};
 return {w,$,click,input,close,data:()=>JSON.parse((guest?w.sessionStorage:w.localStorage).getItem(guest?'quest-cyber-guest-v1':'quest-cyber-lab-v1'))};
}
test('complete DOM user journey: create avatar, play all 8 games, quiz, save a room and restore',async()=>{
 const x=await setup();try{
  x.input('#avatar-name-first','Зерек');x.click('[data-action="avatar-type"][data-type="nova"]');x.click('[data-action="save-avatar"]');assert.equal(x.data().avatar.name,'Зерек');assert.equal(x.$('[role="dialog"]'),null);
  const launch=id=>{x.click('[data-action="tab"][data-tab="games"]');x.click('[data-action="start-game"][data-id="'+id+'"]');if(id!=='quiz')x.click('[data-action="begin-game"]');};
  const fill=(k,v)=>x.input('[data-field="'+k+'"]',v);
  launch('coordinates');x.click('[data-action="check-game"]');assert.match(x.$('.feedback').textContent,/Тағы бір/);
  const target=x.$('.taskbox p').textContent.match(/\(([-\d]+); ([-\d]+); ([-\d]+)\)/);assert.ok(target);['x','y','z'].forEach((k,i)=>fill(k,Number(target[i+1])));x.click('[data-action="check-game"]');assert.ok(x.data().results['coordinates-1']);
  launch('primitives');x.click('[data-action="help-part"]');x.click('[data-action="help-part"]');x.click('[data-action="check-game"]');assert.ok(x.data().results['primitives-1']);
  launch('transform');fill('x',2);fill('y',.6);fill('z',-1);x.click('[data-action="check-game"]');assert.ok(x.data().results['transform-1']);
  launch('geometry');fill('v',8);fill('e',12);fill('f',6);x.click('[data-action="check-game"]');assert.ok(x.data().results['geometry-1']);
  launch('light');fill('r',64);fill('g',160);fill('b',240);x.click('[data-action="check-game"]');assert.ok(x.data().results['light-1']);
  launch('projection');const choices=[...x.w.document.querySelectorAll('[data-action="projection-choice"]')];const correct=choices.find(b=>b.getAttribute('aria-label').endsWith('0,0; 0,1; 1,0'));assert.ok(correct);correct.click();x.click('[data-action="check-game"]');assert.ok(x.data().results['projection-1']);
  launch('builder');x.click('[data-action="sample-program"]');x.input('[data-program-n="0"]',3);x.click('[data-action="run-program"]');await new Promise(r=>setTimeout(r,150));x.click('[data-action="check-game"]');assert.ok(x.data().results['builder-1']);
  launch('debug');x.click('[data-action="code-line"][data-index="1"]');fill('fix','4');x.click('[data-action="check-game"]');assert.ok(x.data().results['debug-1']);
  launch('quiz');x.click('[data-action="start-quiz"]');for(const question of x.w.CyberCore.quiz){x.click('[data-action="quiz-answer"][data-index="'+question.answer+'"]');x.click('[data-action="quiz-next"]');}assert.equal(x.data().results['quiz-1'].score,10);
  x.click('[data-action="tab"][data-tab="room"]');x.click('[data-action="select-item"][data-id="computer"]');x.click('[data-action="place"][data-id="computer"]');assert.ok(x.data().room.computer);
  x.click('[data-action="rotate-item"]');const layout=x.data().room, saved=JSON.stringify(x.data());x.close();
  const restored=await setup(saved);try{assert.deepEqual(restored.data().room,layout);assert.equal(restored.data().avatar.name,'Зерек');restored.click('[data-action="tab"][data-tab="skills"]');assert.match(restored.$('#content').textContent,/33%/);restored.click('[data-action="tab"][data-tab="avatar"]');restored.click('[data-action="reset"]');restored.click('[data-action="close-modal"]');assert.deepEqual(restored.data().room,layout);}finally{restored.close();}
 }finally{x.close();}
});
test('storage quota failure keeps the rendered room and reports that reload cannot save',async()=>{const x=await setup(null,true);try{assert.match(x.$('.save-note').textContent,/сақтауына қолжетім жоқ/);assert.ok(x.$('#scene canvas'));}finally{x.close();}});
test('all difficulty controls and Three.js scene constructors work across 24 levels',async()=>{
 const x=await setup();try{
  x.input('#avatar-name-first','Зерек');x.click('[data-action="save-avatar"]');x.w.Date.now=()=>0;
  const fill=(key,value)=>x.input('[data-field="'+key+'"]',value);
  for(const g of x.w.CyberCore.games){
   x.click('[data-action="tab"][data-tab="games"]');x.click('[data-action="start-game"][data-id="'+g.id+'"]');
   for(let l=1;l<=3;l++){
    if(l>1)x.click('[data-action="game-level"][data-level="'+l+'"]');
    assert.ok(x.$('.game-ready'));assert.equal(x.$('[data-action="check-game"]'),null);x.click('[data-action="begin-game"]');
    const t=x.w.CyberCore.task(g.id,l,0);
    if(g.id==='coordinates')t.target.forEach((n,i)=>fill(['x','y','z'][i],n));
    if(g.id==='primitives')for(const p of t.parts)x.click('[data-action="help-part"]');
    if(g.id==='transform'){for(const key of ['x','y','z'])fill(key,t.target[key]);if(l>=2)fill('rot',90);if(l===3)fill('scale',1.5);}
    if(g.id==='geometry')t.counts.forEach((n,i)=>fill(['v','e','f'][i],n));
    if(g.id==='light'){if(l===1){fill('r',64);fill('g',160);fill('b',240);}if(l===2){fill('lx',-2);fill('lz',3);}if(l===3){fill('material','metal');fill('roughness',.2);}}
    if(g.id==='projection')x.click('[data-action="projection-choice"][data-index="'+t.answer+'"]');
    if(g.id==='builder'){x.click('[data-action="sample-program"]');const counters=[...x.w.document.querySelectorAll('[data-program-n]')];const last=counters.at(-1);x.input('[data-program-n="'+last.dataset.programN+'"]',l===3?4:3);x.click('[data-action="run-program"]');await new Promise(r=>setTimeout(r,320));}
    if(g.id==='debug'){x.click('[data-action="code-line"][data-index="'+t.line+'"]');fill('fix',t.fix);}
    x.click('[data-action="check-game"]');assert.ok(x.data().results[g.id+'-'+l],g.id+' level '+l+': '+x.$('.feedback')?.textContent);
   }
  }
  assert.equal(Object.keys(x.data().results).length,24);assert.ok(x.$('#scene canvas'));
 }finally{x.close();}
});
test('guest can use every item, avatar feature and hard level without changing learner storage',async()=>{
 const saved=JSON.stringify({version:1,created:true,avatar:{name:'Оқушы роботы',type:'orbit'},xp:70,room:{desk:{x:-2.8,z:-1.7,rotation:0}},results:{'coordinates-1':{stars:2,score:0,attempts:1}}});
 const x=await setup(saved,false,true);try{
  const learner=x.w.localStorage.getItem('model-quest-kz-v1');assert.equal(x.$('[role="dialog"]'),null);
  assert.equal(x.w.localStorage.getItem('quest-cyber-lab-v1'),saved);assert.equal(Object.keys(x.data().results).length,0);
  assert.match(x.$('.inventory-title').textContent,/13\/13/);assert.equal(x.$('.item-card.locked'),null);
  for(const item of x.w.CyberCore.items){if(item.id==='desk')continue;x.click('[data-action="select-item"][data-id="'+item.id+'"]');x.click('[data-action="place"][data-id="'+item.id+'"]');assert.ok(x.data().room[item.id],item.id);}
  x.click('[data-action="tab"][data-tab="avatar"]');assert.equal(x.$('[data-action="avatar-color"][data-open="false"]'),null);
  x.click('[data-action="avatar-color"][data-color="#ffa5cf"]');x.$('#avatar-accessory').value='glasses';x.click('[data-action="save-avatar"]');assert.equal(x.data().avatar.accessory,'glasses');
  for(const g of x.w.CyberCore.games){x.click('[data-action="tab"][data-tab="games"]');x.click('[data-action="start-game"][data-id="'+g.id+'"]');x.click('[data-action="game-level"][data-level="3"]');assert.ok(x.$('.game-ready'));assert.equal(x.$('[data-action="check-game"]'),null);assert.equal(x.$('.instruction-steps').children.length,2);x.click('[data-action="begin-game"]');assert.ok(x.$('[data-action="check-game"]'));x.click('[data-action="game-instructions"]');assert.ok(x.$('[role="dialog"]'));x.click('[data-action="close-modal"]');}
  x.click('[data-action="tab"][data-tab="games"]');x.click('[data-action="start-game"][data-id="quiz"]');x.click('[data-action="game-level"][data-level="3"]');assert.ok(x.$('[data-action="start-quiz"]'));assert.equal(x.$('#quiz-clock'),null);
  x.click('[data-action="tab"][data-tab="avatar"]');x.click('[data-action="reset"]');x.input('#reset-word','ТАЗАЛАУ');x.click('[data-action="confirm-reset"]');assert.equal(x.data().xp,1200);assert.equal(x.w.localStorage.getItem('quest-cyber-lab-v1'),saved);assert.equal(x.w.localStorage.getItem('model-quest-kz-v1'),learner);
 }finally{x.close();}
});
test('all five robots greet with their own roles, smile, move independently and retain guest positions after reload',async()=>{
 const x=await setup(null,false,true);try{
  const local=x.w.localStorage.getItem('model-quest-kz-v1');
  for(const [i,id]of x.w.CyberCore.guideIds.entries()){
   x.click('.guide-list [data-action="guide"][data-id="'+id+'"]');
   const profile=x.$('.robot-profile');assert.ok(profile);assert.match(profile.textContent,new RegExp(voiceData[id].name));assert.ok(profile.textContent.includes(voiceData[id].role));assert.equal(profile.querySelectorAll('li').length,3);assert.equal(x.w.CyberCore.guideProfiles[id].greeting,voiceData[id].phrases[0].text);
   await new Promise(r=>setTimeout(r,45));let mesh;x.w.__scene.traverse(o=>{if(o.userData.guide===id)mesh=o;});assert.ok(mesh.userData.parts.smile.visible,id+' smiles');assert.ok(mesh.userData.parts.arm.rotation.z>1,id+' waves');
   x.click('[data-action="edit-guide"][data-id="'+id+'"]');x.input('[data-guide-pos="x"]',-2+i*.7);x.input('[data-guide-pos="z"]',-1.5+i*.4);x.click('[data-action="rotate-guide"]');x.click('[data-action="move-guide"][data-dx="0.25"]');assert.equal(x.data().guides[id].rotation,90);
  }
  // A guest may overlap decor intentionally, while every object stays inside the room.
  x.click('[data-action="select-item"][data-id="printer"]');x.click('[data-action="place"][data-id="printer"]');x.input('[data-room-pos="x"]',-2.8);x.input('[data-room-pos="z"]',-1.7);assert.equal(x.data().room.printer.x,x.data().room.desk.x);assert.equal(x.data().room.printer.z,x.data().room.desk.z);
  const guides=JSON.parse(JSON.stringify(x.data().guides)),saved=JSON.stringify(x.data());assert.equal(x.w.localStorage.getItem('model-quest-kz-v1'),local);
  const restored=await setup(null,false,true,saved);try{assert.deepEqual(restored.data().guides,guides);restored.click('.guide-list [data-action="guide"][data-id="bit"]');restored.click('[data-action="edit-guide"][data-id="bit"]');restored.input('[data-guide-pos="x"]',99);assert.deepEqual(restored.data().guides,guides,'out-of-room positions are rejected');}finally{restored.close();}
 }finally{x.close();}
});
test('real Three.js raycasting greets a clicked robot and dragging changes only its saved position',async()=>{
 const x=await setup(null,false,true);try{
  await new Promise(r=>setTimeout(r,60));let bit;x.w.__scene.traverse(o=>{if(o.userData.guide==='bit')bit=o;});assert.ok(bit);
  const point=bit.userData.parts.head.getWorldPosition(new Three.Vector3()).project(x.w.__camera),sx=(point.x+1)*400,sy=(1-point.y)*250;
  const pointer=(type,px,py)=>x.$('#scene canvas').dispatchEvent(new x.w.MouseEvent(type,{bubbles:true,button:0,buttons:type==='pointerup'?0:1,clientX:px,clientY:py}));
  pointer('pointerdown',sx,sy);pointer('pointerup',sx,sy);assert.match(x.$('.robot-profile').textContent,/Мен — Бит/);
  x.click('[data-action="edit-guide"][data-id="bit"]');await new Promise(r=>setTimeout(r,60));x.w.__scene.traverse(o=>{if(o.userData.guide==='bit')bit=o;});const position=bit.userData.parts.head.getWorldPosition(new Three.Vector3()).project(x.w.__camera),px=(position.x+1)*400,py=(1-position.y)*250;
  const before=JSON.parse(JSON.stringify(x.data().guides));pointer('pointerdown',px,py);pointer('pointermove',px+80,py-30);pointer('pointerup',px+80,py-30);
  assert.notDeepEqual(x.data().guides.bit,before.bit);for(const id of ['pixel','vertex','render','debug'])assert.deepEqual(x.data().guides[id],before[id]);assert.equal(x.$('.robot-profile'),null,'dragging does not reopen the greeting');
 }finally{x.close();}
});
