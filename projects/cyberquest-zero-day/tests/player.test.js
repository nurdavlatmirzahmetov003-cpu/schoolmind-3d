import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CharacterAvatar,CHARACTER_CLIPS} from '../src/character.js';
import {CharacterMotor,MOTOR} from '../src/movement.js';
import {CollisionWorld} from '../src/physics.js';
import {ThirdPersonCamera} from '../src/player-camera.js';
import {RobotCompanion} from '../src/companion.js';
import {PlayerController} from '../src/player.js';

const bytes=await readFile(new URL('../assets/characters/nova.glb',import.meta.url));
const jsonSize=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+jsonSize));
globalThis.self=globalThis;
const loader=new GLTFLoader();
// Decode the actual geometry/skin/animation buffers on the CPU. Texture pixels
// are verified by browser rendering; this substitute avoids a Node image API.
loader.register(()=>({name:'CPU_Textures',loadTexture:()=>Promise.resolve(new T.DataTexture(new Uint8Array([255,255,255,255]),1,1))}));
const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');

test('local GLB is compact, textured, skinned and contains all nine clips',()=>{
 assert.ok(bytes.length<3_000_000);assert.equal(json.extras.cyberquest.license,'CC0-1.0');
 assert.ok(json.images.length>=8);assert.ok(json.images.every(i=>i.bufferView!==undefined&&!i.uri));assert.ok(json.skins[0].joints.length>50);
 assert.deepEqual(gltf.animations.map(c=>c.name),CHARACTER_CLIPS);
 let skins=0,triangles=0;gltf.scene.traverse(o=>{if(o.isSkinnedMesh){skins++;triangles+=o.geometry.index.count/3;const weights=o.geometry.attributes.skinWeight;for(let i=0;i<weights.count;i++){const sum=weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i);assert.ok(Math.abs(sum-1)<.02);}}});
 assert.ok(skins>0);assert.ok(triangles>15000&&triangles<35000);
});
test('real AnimationMixer blends clip states, moves bones, and pauses at zero dt',()=>{
 const avatar=new CharacterAvatar();avatar.install(gltf);assert.equal(avatar.stats.clips,9);
 const leg=avatar.asset.getObjectByName('J_Bip_L_UpperLeg');avatar.setState('Walk',3.2);avatar.update(.3,.3);const a=leg.quaternion.clone();avatar.update(.25,.55);assert.ok(a.angleTo(leg.quaternion)>.05);
 avatar.setState('Run',6.4);avatar.update(.05,.6);assert.ok(avatar.actions.Walk.getEffectiveWeight()>0);assert.ok(avatar.actions.Run.getEffectiveWeight()>0);
 const time=avatar.mixer.time;avatar.update(0,10);assert.equal(avatar.mixer.time,time);
 for(const clip of CHARACTER_CLIPS){avatar.setState(clip,4);avatar.update(.3,1);avatar.asset.updateMatrixWorld(true);assert.ok(leg.quaternion.toArray().every(Number.isFinite),clip);}
 avatar.setQuality('low');const count=avatar.updateCount;for(let i=0;i<60;i++)avatar.update(1/60,i/60);assert.ok(avatar.updateCount-count<=31);
});
function travel(dt,sprint=false,x=0,z=1,yaw=0){const m=new CharacterMotor(new CollisionWorld(),new T.Vector3());for(let i=0;i<Math.round(2/dt);i++)m.update(dt,{x,z,sprint},yaw);return m;}
test('camera-relative motion, diagonal normalization and sprint speed are consistent',()=>{
 const straight=travel(1/60),diagonal=travel(1/60,false,1,1),run=travel(1/60,true),side=travel(1/60,false,0,1,Math.PI/2);
 assert.ok(Math.abs(straight.position.length()-diagonal.position.length())<.1);assert.ok(run.distance>straight.distance*1.7);
 assert.ok(side.position.x<-5);assert.ok(Math.abs(side.position.z)<.001);
 assert.ok(Math.abs(travel(1/30).position.z-travel(1/120).position.z)<.08);
});
test('jump has gravity, a landing, and a ceiling; a ledge causes a fall',()=>{
 const w=new CollisionWorld(),m=new CharacterMotor(w,new T.Vector3());m.update(1/60);m.requestJump();let high=0,landed=false;
 for(let i=0;i<120;i++){m.update(1/60);high=Math.max(high,m.position.y);landed||=m.landed;}
 assert.ok(high>.85&&high<1.1);assert.ok(landed);assert.equal(m.position.y,0);
 w.box(0,0,5,5,2.1,2.4);m.requestJump();high=0;for(let i=0;i<100;i++){m.update(1/60);high=Math.max(high,m.position.y);}assert.ok(high+MOTOR.height<=2.101);
 const ledge=new CollisionWorld();ledge.ground=(x,z)=>z<0?0:-3;const f=new CharacterMotor(ledge,new T.Vector3(0,0,-.1));f.update(.05,{x:0,z:-1,sprint:false},0);for(let i=0;i<30;i++)f.update(.05,{x:0,z:-1,sprint:false},0);assert.equal(f.position.y,-3);
});
test('camera retracts before static walls and vehicles, then extends smoothly',()=>{
 const w=new CollisionWorld(),camera=new T.PerspectiveCamera(),orbit=new ThirdPersonCamera(camera,w);orbit.setYaw(0);orbit.setPitch(0);orbit.setDistance(6);
 w.box(0,3,20,.5,0,8);orbit.update(1/60,new T.Vector3(),true);assert.ok(camera.position.z<2.55);assert.equal(w.blocked(camera.position.x,camera.position.z,.15,camera.position.y,.1),false);
 w.boxes=[];const before=camera.position.z;orbit.update(1/60,new T.Vector3());assert.ok(camera.position.z>before&&camera.position.z<6);
 w.dynamic=[{x:0,z:2,w:2,d:4,angle:Math.PI/2}];orbit.update(1/60,new T.Vector3());assert.ok(camera.position.z<.8);
 const yaw=orbit.targetYaw;orbit.sensitivity=2;orbit.rotate(50,50);assert.ok(orbit.targetYaw<yaw);assert.ok(orbit.targetPitch>0);
});
test('CY-BOT paths around a wall without entering it and follows scene transitions',()=>{
 const w=new CollisionWorld();w.bound=25;w.box(0,0,1,8,0,10);const scene=new T.Scene(),player=new T.Vector3(5,0,0),bot=new RobotCompanion(scene,w);bot.position.set(-5,1.05,0);let avoided=false;
 for(let i=0;i<1200;i++){bot.update(1/60,i/60,player,0);avoided||=bot.state==='AVOID';assert.equal(w.blocked(bot.position.x,bot.position.z,.26,.55,.9),false);}
 assert.ok(avoided);assert.ok(Math.hypot(bot.position.x-player.x,bot.position.z-player.z)<2.5,`gap ${bot.position.distanceTo(player)}`);
 const interior=new T.Scene(),inside=new CollisionWorld();bot.reset(interior,inside,new T.Vector3(0,0,12));assert.equal(bot.root.parent,interior);assert.ok(bot.position.z>10);
 assert.ok(bot.hint({type:'terminal'}).includes('E'));assert.equal(bot.hint({type:'npc'}),null);
});
test('keyboard events, mouse capture/release, disabled input and teleports stay coordinated',()=>{
 const keys={},events={};globalThis.window={addEventListener:(name,fn)=>keys[name]=fn};
 globalThis.document={activeElement:null,pointerLockElement:null,addEventListener:(name,fn)=>events[name]=fn,exitPointerLock:()=>{document.pointerLockElement=null;events.pointerlockchange();}};
 const canvas={addEventListener:()=>{},focus:()=>{},requestPointerLock:()=>{document.pointerLockElement=canvas;events.pointerlockchange();return Promise.resolve();}};
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),p=new PlayerController(scene,camera,new CollisionWorld(),canvas);p.teleport(new T.Vector3(),0);
 const event=code=>({code,repeat:false,preventDefault:()=>{}});keys.keydown(event('KeyW'));for(let i=0;i<30;i++)p.update(1/60,i/60);assert.ok(p.position.z<-.9);
 keys.keydown(event('ShiftLeft'));for(let i=0;i<60;i++)p.update(1/60,1+i/60);assert.ok(p.motor.running);
 let interactions=0;p.onAction=()=>interactions++;keys.keydown(event('KeyE'));keys.keydown({...event('KeyE'),repeat:true});assert.equal(interactions,1);
 p.captureMouse();assert.ok(p.locked);let unlocked=0;p.onUnlock=()=>unlocked++;
 p.enabled=false;assert.equal(p.locked,false);assert.equal(p.keys.size,0);assert.equal(unlocked,0);keys.keydown(event('KeyE'));assert.equal(interactions,1);
 p.enabled=true;p.captureMouse();document.pointerLockElement=null;events.pointerlockchange();assert.equal(unlocked,1);
 p.teleport(new T.Vector3(-100,0,-100),1);p.update(0,3);assert.ok(p.bot.position.distanceTo(p.position)<2);assert.ok(Math.abs(p.orbit.actualDistance-p.zoom)<.1);assert.equal(p.motor.vertical,0);
});


test('city exploration retains movement and camera without creating a character or robot',async()=>{
 const keys={};globalThis.window={addEventListener:(name,fn)=>keys[name]=fn};
 globalThis.document={activeElement:null,pointerLockElement:null,addEventListener:()=>{}};
 const canvas={addEventListener:()=>{},focus:()=>{}},scene=new T.Scene(),camera=new T.PerspectiveCamera();
 const p=new PlayerController(scene,camera,new CollisionWorld(),canvas,{actors:false});
 await p.load();p.teleport(new T.Vector3(),0);p.setQuality('low');
 assert.equal(p.avatar,null);assert.equal(p.companion,null);assert.equal(p.bot,null);
 assert.equal(scene.children.length,1);assert.equal(p.model.children.length,0);
 keys.keydown({code:'KeyW',repeat:false,preventDefault:()=>{}});
 for(let i=0;i<90;i++)p.update(1/30,i/30);
 assert.ok(p.position.z<-8);assert.ok(p.grounded);assert.ok(Number.isFinite(camera.position.y));
 const interior=new T.Scene();p.setScene(interior,new CollisionWorld(),new T.Vector3(0,0,10));p.update(0,3);
 assert.equal(p.model.parent,interior);assert.equal(p.position.z,10);
});
