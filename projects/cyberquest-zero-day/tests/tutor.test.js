import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {localGuidance,deriveState} from '../src/tutor-rules.js';
import {speechChunks,RobotVoice} from '../src/robot-voice.js';
import {makeBot,RobotCompanion} from '../src/companion.js';
import {CollisionWorld} from '../src/physics.js';
const lessons=JSON.parse(fs.readFileSync(new URL('../assets/tutor-lessons.json',import.meta.url)));
test('offline tutor changes feedback with player policy and gives progressive hints',()=>{
 const body={event:'hint',mission:'university',state:{adminAccess:true}};
 const a=localGuidance(lessons,body),b=localGuidance(lessons,body,2);
 assert.equal(a.issue,'adminAccess');assert.ok(b.text.length>a.text.length);assert.equal(a.source,'browser-rules');
 assert.equal(localGuidance(lessons,{...body,state:{adminAccess:false}}).issue,'guestIsolated');
});
test('all seven offline operations produce useful contextual feedback',()=>{
 for(const mission of Object.keys(lessons)){
  const r=localGuidance(lessons,{event:'explain',mission,state:{},progress:{}});
  assert.equal(r.totalSteps,3);assert.ok(r.issue);assert.ok(r.text.length>80);
 }
});
test('offline rewind, wave analysis and measured DNA reflect state changes',()=>{
 assert.equal(deriveState('time',{actions:['verified','restore']}).restored,false);
 assert.equal(deriveState('time',{actions:['isolate','verified','restore','risky','rewind']}).restored,true);
 assert.equal(deriveState('arena',{answers:['mfa','patch']}).wrongWave,1);
 assert.equal(deriveState('dna',{skill:'a'},{skills:{a:30,b:90,c:null}}).weakChoice,true);
});
test('robot is rounded original geometry with finite animated expressions and bounded detail',()=>{
 const scene=new T.Scene(),physics=new CollisionWorld(),bot=new RobotCompanion(scene,physics),p=new T.Vector3(16,0,40);bot.reset(scene,physics,p);
 let tris=0,draws=0;bot.root.traverse(m=>{if(m.isMesh){draws++;tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;assert.notEqual(m.geometry.type,'BoxGeometry');}});
 assert.ok(tris<18000,`Robot triangles: ${tris}`);assert.ok(draws<50,`Robot draws: ${draws}`);
 bot.setDialogue('concerned',true,true);bot.update(.03,2,p,0);assert.ok(bot.root.userData.rig.holo.visible);assert.ok(bot.root.userData.rig.scan.visible);
 bot.setQuality('low');bot.update(.03,2.1,p,0);assert.equal(bot.root.userData.rig.scan.visible,false);
 bot.setSpeaking(false);bot.update(.03,8,p,0);assert.equal(bot.root.userData.rig.holo.visible,false);
 bot.root.traverse(m=>{assert.ok(Number.isFinite(m.position.x));assert.ok(Number.isFinite(m.scale.y));});
 console.log(`CY-BOT: ${Math.round(tris)} triangles / ${draws} meshes`);
});
test('speech chunks preserve sentence text and stay within the local TTS limit',()=>{
 const text="Hello Agent Nova! I'm CY-BOT. Let's check the evidence, then try again.";
 assert.equal(speechChunks(text).join(' '),text);assert.ok(speechChunks('word '.repeat(220)).every(s=>s.length<=500));
 const kazakh='Резервті тексер. /backups/manifest.sha256 файлын оқы. Хэшін салыстыр.';assert.equal(speechChunks(kazakh).join(' '),kazakh);
});
test('voice preserves a silent volume setting and Stop cancels pending playback',()=>{
 const before={document:globalThis.document,window:globalThis.window,localStorage:globalThis.localStorage};let cancelled=0,paused=0,finished=0,speaking=true;
 try{
  globalThis.document={addEventListener(){}};globalThis.window={speechSynthesis:{cancel(){cancelled++;}}};globalThis.localStorage={getItem(){return JSON.stringify({volume:0,rate:1,enabled:true});},setItem(){}};
  const voice=new RobotVoice({setSpeaking(v){speaking=v;}},()=>{},()=>{});assert.equal(voice.volume,0);
  voice.audio={pause(){paused++;}};voice.finishAudio=()=>finished++;voice.pending='old greeting';voice.stop();
  assert.equal(paused,1);assert.equal(finished,1);assert.equal(cancelled,1);assert.equal(voice.pending,null);assert.equal(speaking,false);assert.equal(voice.audio,null);
 }finally{Object.assign(globalThis,before);}
});
