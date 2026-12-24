import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {initialState,STORAGE_KEY} from '../src/state.js';
import {courseKey} from '../src/chat/engine.js';
import {habitKey} from '../src/chat/wellness.js';

// Exercises React UI and persistence. GPU rendering remains a separate browser check.
const compiled=await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import App from './src/App.jsx';import {Store,useGame} from './src/store.jsx';function Probe(){window.__quest=useGame();return null;}const root=createRoot(document.getElementById('root'));root.render(<Store><Probe/><App/></Store>);window.__unmount=()=>root.unmount();`,resolveDir:fileURLToPath(new URL('../',import.meta.url)),loader:'jsx'},bundle:true,format:'iife',platform:'browser',write:false,loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'mock-gpu',setup(b){b.onLoad({filter:/[\\/]components[\\/]Scene\.jsx$/},()=>({contents:'export default function Scene(){return null}',loader:'jsx'}));b.onLoad({filter:/[\\/]components[\\/]Workbench\.jsx$/},()=>({contents:'export default function Workbench(){return null} export const robotModel=()=>[];export const downloadFile=()=>{};',loader:'jsx'}));}}]});
const tick=()=>new Promise(r=>setTimeout(r,30));
async function setup(learner=null){
 const dom=new JSDOM('<html><body><div id="root"></div></body></html>',{url:'https://quest-ui.test/',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window;
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLMediaElement.prototype.pause=()=>{};w.fetch=async()=>({ok:true,json:async()=>({})});w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
 if(learner)w.localStorage.setItem(STORAGE_KEY,learner);
 w.localStorage.setItem(courseKey,'learner course untouched');w.localStorage.setItem(habitKey,'learner habits untouched');
 w.eval(compiled.outputFiles[0].text);for(let i=0;i<40&&!w.document.querySelector('.welcome-tour,.intro-screen');i++)await tick();
 const $=s=>w.document.querySelector(s),click=async s=>{assert.ok($(s),'element '+s);$(s).click();await tick();},textClick=async(text,scope='body')=>{const b=[...$(scope).querySelectorAll('button')].find(b=>b.textContent.trim()===text||[...b.children].some(c=>c.textContent.trim()===text));assert.ok(b,'button '+text);b.click();await tick();};
 return {w,$,click,textClick,close:()=>{w.__unmount();w.close();}};
}
test('guest entrance runs the tour, opens all missions, shows game briefings and restores learner state',async()=>{
 const raw=JSON.stringify({...initialState(),profile:{name:'Айару',grade:'10',avatar:'🦊'},xp:70});const x=await setup(raw);try{
  assert.ok(x.$('.welcome-tour'));await x.click('[role="dialog"] [aria-label="Жабу"]');await x.click('.guest-entry');
  assert.equal(x.w.__quest.state.guest,true);assert.ok(x.$('.welcome-tour'));assert.match(x.$('.tour-step-label').textContent,/1 \/ 3/);
  await x.textClick('Келесі','.tour-actions');assert.match(x.$('.tour-step-label').textContent,/2 \/ 3/);await x.textClick('Артқа','.tour-actions');assert.match(x.$('.tour-step-label').textContent,/1 \/ 3/);
  await x.textClick('Келесі','.tour-actions');await x.textClick('Келесі','.tour-actions');await x.textClick('Зерттеп бастау','.tour-actions');assert.equal(x.$('.welcome-tour'),null);assert.equal(x.$('iframe').getAttribute('src'),'/cyber-lab.html?guest=1');
  await x.textClick('Миссиялар','.sidebar nav');assert.equal(x.$('.mission-node.locked'),null);
  const boss=[...x.w.document.querySelectorAll('.mission-node')].find(n=>n.getAttribute('aria-label').includes('Boss'));assert.ok(boss);boss.click();await tick();assert.ok(x.$('.game-briefing'));await x.textClick('Түсіндім, бастайық','.game-briefing');assert.ok(x.$('.boss-banner'));
  await x.textClick('Ойындар','.sidebar nav');await x.click('.game-card');assert.ok(x.$('.game-quick-steps'));assert.equal(x.$('.active-game'),null);assert.equal(x.$('.timer'),null);await x.textClick('Ойынды бастау','.game-start');assert.ok(x.$('.active-game'));
  await x.textClick('Үш серік · Чат','.sidebar nav');await x.click('.track-choices button');assert.ok(x.w.sessionStorage.getItem(courseKey));await x.click('#sport-tab');await x.click('.kind-habits input');assert.ok(x.w.sessionStorage.getItem(habitKey));
  assert.equal(x.w.localStorage.getItem(courseKey),'learner course untouched');assert.equal(x.w.localStorage.getItem(habitKey),'learner habits untouched');assert.equal(x.w.localStorage.getItem(STORAGE_KEY),raw);
  await x.click('.guest-entry');assert.equal(x.w.__quest.state.guest,false);assert.equal(x.w.__quest.state.profile.name,'Айару');assert.equal(x.w.__quest.state.xp,70);assert.equal(x.w.localStorage.getItem(STORAGE_KEY),raw);
 }finally{x.close();}
});
test('first visit exposes guest access on the welcome screen and the tour can be reopened',async()=>{
 const x=await setup();try{assert.ok(x.$('.intro-screen'));await x.click('.intro-guest');assert.ok(x.$('.guest-banner'));assert.ok(x.$('.welcome-tour'));await x.click('[role="dialog"] [aria-label="Жабу"]');await x.click('.tour-link');assert.ok(x.$('.welcome-tour'));await x.click('[role="dialog"] [aria-label="Жабу"]');assert.equal(x.w.localStorage.getItem(STORAGE_KEY),null);}finally{x.close();}
});
