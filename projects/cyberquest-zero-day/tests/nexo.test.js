import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {NexoCompanion} from '../src/nexo.js';
import {CollisionWorld} from '../src/physics.js';
import {ImportedCollisionWorld} from '../src/imported-physics.js';
import {CharacterMotor} from '../src/movement.js';
const bytes=fs.readFileSync(new URL('../assets/robots/nexo.glb',import.meta.url));
const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const originalMaterials=[];gltf.scene.traverse(o=>{if(o.isMesh)originalMaterials.push(o.material.toJSON());});
const fresh=()=>({scene:gltf.scene.clone(true),animations:gltf.animations});
const navData=JSON.parse(fs.readFileSync(new URL('../assets/city/city-collision.json',import.meta.url)));
const make=(world,player=new T.Vector3(5,0,0))=>{const bot=new NexoCompanion(new T.Scene(),world);bot.install(fresh());bot.reset(bot.root.parent,world,player);return bot;};
const clear=(bot,world)=>{bot.removeCollider();return !world.blocked(bot.position.x,bot.position.z,bot.radius,bot.floor(bot.position.x,bot.position.z)+.12,bot.height+.22)&&!world.dynamicBlocked(bot.position.x,bot.position.z,bot.radius,bot.position.y,bot.height);};

test('NEXO uses the unchanged user GLB, preserves all materials and fits a uniform collision body',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'bbe04b44734de09968208b9b20c6a81f75d0271c4eb37c85fed2ef319b69dcc7');
 const bot=make(new CollisionWorld());bot.root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(bot.visual);
 assert.ok(Math.abs(b.getSize(new T.Vector3()).y-.9)<1e-5);assert.equal(bot.stats.triangles,20304);assert.equal(bot.stats.draws,6);
 const mats=[];bot.asset.traverse(o=>{if(o.isMesh)mats.push(o.material.toJSON());});assert.deepEqual(mats,originalMaterials);
 assert.ok(Math.abs(b.min.y-bot.position.y)<1e-5);assert.equal(bot.root.name,'NEXO');assert.equal(bot.stats.rootMotionSuppressed,true);
});
test('city following is smooth, grounded, separated from Ada and stable across a frame stall',()=>{
 const world=new ImportedCollisionWorld(navData),p=new T.Vector3(-90,0,4.5),bot=make(world,p);let time=0;
 for(let i=0;i<600;i++){const old=bot.position.clone();if(i<360)p.x+=.04;time+=1/30;bot.update(1/30,time,p,Math.PI/2);
  assert.ok(bot.position.distanceTo(old)<.31);assert.ok(clear(bot,world));assert.ok(Math.hypot(p.x-bot.position.x,p.z-bot.position.z)>=bot.radius+.32+.115);
  assert.ok(bot.position.y>world.ground(bot.position.x,bot.position.z));assert.ok(bot.position.toArray().every(Number.isFinite));
 }
 assert.ok(Math.hypot(p.x-bot.position.x,p.z-bot.position.z)<2.2);
 const old=bot.position.clone();bot.update(0,time,p,0);assert.deepEqual(bot.position.toArray(),old.toArray());bot.update(2,time+2,p,0);assert.ok(bot.position.distanceTo(old)<.9);
});
test('NEXO routes around a wall end without crossing the wall or snapping to the player',()=>{
 const w=new CollisionWorld();w.bound=20;w.box(0,0,1,8,0,8);const p=new T.Vector3(5,0,0),bot=make(w,p);bot.position.set(-5,.25,0);let avoided=false;
 for(let i=0;i<900;i++){const old=bot.position.clone();bot.update(1/30,i/30,p,0);avoided||=bot.state==='AVOID';assert.ok(clear(bot,w));assert.ok(bot.position.distanceTo(old)<.31);if(old.x<0&&bot.position.x>=0)assert.ok(Math.abs(bot.position.z)>4+bot.radius);}
 assert.ok(avoided);assert.ok(bot.position.x>1);assert.ok(bot.position.distanceTo(p)<3);
});
test('unreachable targets wait safely instead of teleporting through a sealed wall',()=>{
 const w=new CollisionWorld();w.bound=12;w.box(0,0,.3,40,0,8);const p=new T.Vector3(5,0,0),bot=make(w,p);bot.position.set(-5,.25,0);
 for(let i=0;i<120;i++){bot.update(1/30,i/30,p,0);assert.ok(bot.position.x<-.3);assert.ok(clear(bot,w));}
 assert.equal(bot.state,'WAIT');
});
test('the actual character motor cannot pass through NEXO and the robot yields without overlap',()=>{
 const w=new CollisionWorld();w.bound=20;const p=new T.Vector3(),motor=new CharacterMotor(w,p),bot=make(w,p);bot.position.set(1.5,.25,0);
 for(let i=0;i<240;i++){bot.beforePlayer();motor.update(1/60,{x:0,z:1,sprint:true},-Math.PI/2);bot.update(1/60,i/60,p,Math.PI/2);assert.ok(Math.hypot(p.x-bot.position.x,p.z-bot.position.z)>=bot.radius+.32-.001);assert.ok(clear(bot,w));}
 assert.ok(p.x>5,'the pair continues travelling');
});
test('moving vehicle intrusion is resolved on the same side of nearby walls',()=>{
 const w=new CollisionWorld();w.bound=20;w.box(-2,0,.3,20,0,8);const p=new T.Vector3(3,0,0),bot=make(w,p);bot.position.set(0,.25,-2);
 for(let i=0;i<180;i++){w.dynamic=[{x:Math.sin(i/30)*1.2,z:-2,w:1.2,d:2,angle:0}];bot.update(1/30,i/30,p,0);assert.ok(bot.position.x>-1.8);assert.ok(clear(bot,w));}
});
test('interior transitions remove the old collider and place NEXO safely in the new scene',()=>{
 const w=new CollisionWorld(),p=new T.Vector3(0,0,0),bot=make(w,p),inside=new CollisionWorld(),scene=new T.Scene();inside.box(-2,0,.4,20,0,8);
 bot.beforePlayer();assert.ok(w.dynamic.includes(bot.collider));bot.reset(scene,inside,new T.Vector3(0,0,5));assert.equal(w.dynamic.includes(bot.collider),false);assert.equal(bot.root.parent,scene);assert.ok(bot.root.visible);assert.ok(clear(bot,inside));assert.ok(Math.hypot(bot.position.x,bot.position.z-5)>.8);
});


test('NEXO keeps a close following distance during a sustained sprint',()=>{
 const w=new CollisionWorld();w.bound=80;const p=new T.Vector3(),bot=make(w,p);
 for(let i=0;i<300;i++){p.x+=6.4/60;bot.update(1/60,i/60,p,Math.PI/2);assert.ok(clear(bot,w));assert.ok(Math.hypot(p.x-bot.position.x,p.z-bot.position.z)>bot.radius+.32);}
 assert.ok(Math.hypot(p.x-bot.position.x,p.z-bot.position.z)<2.6);
});
