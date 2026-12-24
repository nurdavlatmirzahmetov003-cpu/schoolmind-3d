import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {CharacterAvatar} from '../src/character.js';
import {CollisionWorld} from '../src/physics.js';

const bytes=fs.readFileSync(new URL('../assets/characters/ada_wong_animated.glb',import.meta.url));
const manifest=JSON.parse(fs.readFileSync(new URL('../assets/characters/ada-wong-source.json',import.meta.url)));
globalThis.self=globalThis;
const loader=new GLTFLoader();loader.register(()=>({name:'CPU_Textures',loadTexture:()=>Promise.resolve(new T.DataTexture(new Uint8Array([255,255,255,255]),1,1))}));
const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const world=new CollisionWorld();
function avatar(){const a=new CharacterAvatar();a.install({scene:clone(gltf.scene),animations:gltf.animations});return a;}
function tick(a,speed,state,dt=1/60){a.root.position.z+=speed*dt;a.setState(state,speed);a.setMotion(speed*dt,speed,true,0,world);a.update(dt,0);}

test('new Ada download retains provenance, its complete skin and source animation',()=>{
 assert.equal(manifest.source_sha256,'4d03b6cbe5669bd9a63a15f44752fdb97761b19232e7d1f8e1968642c314d4e8');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.prepared_sha256);
 assert.ok(bytes.length<30_000_000);assert.equal(bytes.length,bytes.readUInt32LE(8));
 const a=avatar();assert.equal(a.stats.triangles,256164);assert.equal(a.stats.draws,32);assert.equal(a.stats.skins,32);assert.equal(a.stats.bones,282);
 assert.equal(a.stats.animationMode,'native rig / retargeted locomotion');assert.equal(a.stats.sourceFile,'ada_wong_animated.glb');
 assert.deepEqual(a.stats.clipNames,['Take 001']);assert.equal(gltf.animations[0].duration,31.5);assert.ok(a.stats.rootMotionSuppressed);
 assert.equal(a.gait.driver.meshes.length,0,'IK driver adds no visible replacement mesh');
 for(const mesh of a.gait.meshes){const original=gltf.scene.getObjectByName(mesh.name);assert.equal(mesh.geometry,original.geometry);assert.equal(mesh.material,original.material);assert.equal(mesh.skeleton.bones.length,282);}
});

test('native Ada stands on the floor at human scale without the source combat root motion',()=>{
 const a=avatar(),bounds=new T.Box3().setFromObject(a.asset,true),size=bounds.getSize(new T.Vector3());
 assert.ok(Math.abs(size.y-1.72)<.02,`height ${size.y}`);assert.ok(Math.abs(bounds.min.y)<.005,`sole ${bounds.min.y}`);
 assert.ok(size.x<.85&&size.z<.8);assert.equal(a.root.name,'Ada Wong');
 for(let i=0;i<90;i++)tick(a,0,'Idle');
 assert.deepEqual(a.root.position.toArray(),[0,0,0]);assert.ok(a.gait.skeleton.boneMatrices.every(Number.isFinite));
});

test('the authored native ankle bones match world-space IK throughout walk, run and stop',()=>{
 const a=avatar();let error=0,slip=0,samples=0,last=[null,null],maxBodyStep=0,previousHip=null;
 const sequence=[...Array(120).fill([1.55,'Walk']),...Array(120).fill([6.4,'Run']),...Array.from({length:20},(_,i)=>[6.4*(1-i/20),'Walk']),...Array(100).fill([0,'Idle'])];
 for(let i=0;i<sequence.length;i++){
  const [speed,state]=sequence[i];tick(a,speed,state);const g=a.gait;
  for(let k=0;k<2;k++){
   const name=g.legs[k].side+'Foot',foot=g.joints[name].getWorldPosition(new T.Vector3()),target=g.driver.joints[name].getWorldPosition(new T.Vector3());error=Math.max(error,foot.distanceTo(target));
   if(g.contact[k]&&last[k]?.contact){slip=Math.max(slip,Math.hypot(foot.x-last[k].p.x,foot.z-last[k].p.z));samples++;}last[k]={p:foot,contact:g.contact[k]};
  }
  const hip=g.joints.Hips.getWorldPosition(new T.Vector3());if(previousHip)maxBodyStep=Math.max(maxBodyStep,Math.abs(hip.y-previousHip.y));previousHip=hip;
  assert.ok(g.skeleton.boneMatrices.every(Number.isFinite));
 }
 assert.ok(error<1e-5,`native/IK mismatch ${error}`);assert.ok(samples>80);assert.ok(slip<.025,`planted ankle slip ${slip}`);assert.ok(maxBodyStep<.04,`pelvis step ${maxBodyStep}`);
 assert.ok(a.gait.transitions.idle>.999);const feet=a.gait.legs.map(l=>a.gait.joints[l.side+'Foot'].getWorldPosition(new T.Vector3()));
 for(let i=0;i<60;i++)tick(a,0,'Idle');
 for(let k=0;k<2;k++){const p=a.gait.joints[a.gait.legs[k].side+'Foot'].getWorldPosition(new T.Vector3());assert.ok(Math.hypot(p.x-feet[k].x,p.z-feet[k].z)<.002);}
});

test('native rig tolerates jumping, a frame stall, turning and teleporting',()=>{
 const a=avatar();
 for(let i=0;i<60;i++){a.root.position.y=Math.sin(i/60*Math.PI);a.root.rotation.y=i*.01;a.setState(i<30?'Jump':'Fall',0);a.setMotion(0,0,false,i<30?2:-2,world);a.update(i===20?.05:1/60,i/60);assert.ok(a.gait.skeleton.boneMatrices.every(Number.isFinite));}
 a.root.position.set(-100,0,-100);a.setState('Idle');a.setMotion(0,0,true,0,world);a.update(1/60,2);
 for(const side of ['Left','Right']){const p=a.gait.joints[side+'Foot'].getWorldPosition(new T.Vector3());assert.ok(Math.hypot(p.x+100,p.z+100)<1);}
 assert.ok(a.gait.skeleton.boneMatrices.every(Number.isFinite));
});
