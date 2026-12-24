import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CharacterAvatar} from '../src/character.js';
import {CollisionWorld} from '../src/physics.js';
import {CharacterMotor,MOTOR} from '../src/movement.js';
import HANDS from '../src/ada-rig-map.js';
const bytes=fs.readFileSync(new URL('../assets/characters/character.glb',import.meta.url));globalThis.self=globalThis;
const loader=new GLTFLoader();loader.register(()=>({name:'CPU_Textures',loadTexture:()=>Promise.resolve(new T.DataTexture(new Uint8Array([255,255,255,255]),1,1))}));
const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const world=new CollisionWorld();
function avatar(){const a=new CharacterAvatar(new T.Group(),{forwardYaw:0});a.install({scene:gltf.scene.clone(true),animations:[]});return a;}
function tick(a,speed=1.55,state='Walk',dt=1/60){a.root.position.z+=speed*dt;a.setState(state,speed);a.setMotion(speed*dt,speed,true,0,world);a.update(dt,0);}

test('authored walk and sprint are retargeted without replacing the downloaded mesh or adding render calls',()=>{
 const a=avatar(),mesh=a.gait.meshes[0],source=gltf.scene.getObjectByProperty('isMesh',true);
 assert.equal(a.stats.animationMode,'retargeted IK');assert.match(a.stats.motionSource,/Quaternius/);
 assert.deepEqual(a.stats.locomotionClips,['Idle_Loop','Walk_Loop','Sprint_Loop']);
 assert.equal(a.stats.triangles,119970);assert.equal(a.stats.draws,1);assert.equal(mesh.material,source.material);
 assert.deepEqual(mesh.geometry.attributes.uv.array,source.geometry.attributes.uv.array);
 assert.deepEqual(mesh.geometry.index.array,source.geometry.index.array);
 assert.equal(a.gait.walkSpeed,1.55);assert.equal(MOTOR.walkSpeed,3.2,'the legacy controller retains its speed');
 assert.equal(new CharacterMotor(world).walkSpeed,3.2);
});

test('walking cadence, arm opposition and knee flexion describe a human walk instead of a wide rigid slide',()=>{
 const a=avatar();let cycles=0,prior=0,minBend=Infinity,maxBend=0,maxLean=0,opposition=0,count=0;
 for(let i=0;i<360;i++){tick(a);const g=a.gait;if(g.phase<prior)cycles++;prior=g.phase;if(i<60)continue;
  for(const leg of g.legs){const hip=g.joints[leg.side+'Thigh'].getWorldPosition(new T.Vector3()),knee=g.joints[leg.side+'Shin'].getWorldPosition(new T.Vector3()),foot=g.joints[leg.side+'Foot'].getWorldPosition(new T.Vector3());const bend=Math.PI-hip.sub(knee).angleTo(foot.sub(knee));minBend=Math.min(minBend,bend);maxBend=Math.max(maxBend,bend);}
  const head=g.joints.Head.getWorldPosition(new T.Vector3()),hips=g.joints.Hips.getWorldPosition(new T.Vector3());maxLean=Math.max(maxLean,Math.abs(head.z-hips.z));
  const leftHand=g.joints.LeftHand.getWorldPosition(new T.Vector3()).z-head.z,rightHand=g.joints.RightHand.getWorldPosition(new T.Vector3()).z-head.z;
  const leftFoot=g.joints.LeftFoot.getWorldPosition(new T.Vector3()).z-head.z,rightFoot=g.joints.RightFoot.getWorldPosition(new T.Vector3()).z-head.z;
  if((leftHand-rightHand)*(leftFoot-rightFoot)<0)opposition++;count++;
 }
 const stepsPerSecond=cycles*2/6;
 assert.ok(stepsPerSecond>1.8&&stepsPerSecond<2.8,`cadence ${stepsPerSecond}`);
 assert.ok(maxBend>.8&&maxBend<1.85,`swing knee bend ${maxBend}`);assert.ok(minBend<.4);
 assert.ok(maxLean<.15,`upper body leans ${maxLean} m in a walk`);
 assert.ok(opposition/count>.65,`opposing arms ${opposition}/${count}`);
});

test('walk, sprint, deceleration and idle blend continuously and both stopped feet stay in place',()=>{
 const a=avatar();let previous=null,maxAngle=0,maxPelvis=0,previousY=0,worst='';
 const sequence=[...Array(90).fill([1.55,'Walk']),...Array(90).fill([6.4,'Run']),...Array(90).fill([1.55,'Walk']),...Array.from({length:12},(_,i)=>[1.55*(1-i/12),'Walk']),...Array(90).fill([0,'Idle'])];
 for(let i=0;i<sequence.length;i++){const [speed,state]=sequence[i];tick(a,speed,state);const pose=a.gait.bones.map(b=>b.quaternion.clone());if(previous&&i>60)for(let k=0;k<pose.length;k++){const angle=pose[k].angleTo(previous[k]);if(angle>maxAngle){maxAngle=angle;worst=a.gait.bones[k].name+' frame '+i;}}const y=a.gait.joints.Hips.getWorldPosition(new T.Vector3()).y;if(i>60)maxPelvis=Math.max(maxPelvis,Math.abs(y-previousY));previousY=y;previous=pose;}
 assert.ok(maxAngle<.60,`joint step ${maxAngle} at ${worst}`);assert.ok(maxPelvis<.035,`pelvis jump ${maxPelvis}`);
 assert.ok(a.gait.blend<.001);assert.ok(a.gait.transitions.idle>.999);
 const feet=a.gait.legs.map(l=>a.gait.joints[l.side+'Foot'].getWorldPosition(new T.Vector3()));
 for(let i=0;i<120;i++)tick(a,0,'Idle');
 for(let k=0;k<2;k++){const p=a.gait.joints[a.gait.legs[k].side+'Foot'].getWorldPosition(new T.Vector3());assert.ok(Math.hypot(p.x-feet[k].x,p.z-feet[k].z)<.002,'idle foot drifts');}
});

test('full hands keep their original proportions instead of stretching fingers toward the hips',()=>{
 const a=avatar(),mesh=a.gait.meshes[0],positions=mesh.geometry.attributes.position;
 const pairs=Object.values(HANDS).map(indices=>{assert.ok(indices.length>500);const first=indices[0],p=new T.Vector3().fromBufferAttribute(positions,first);let other=first,distance=0;for(const i of indices){const d=p.distanceTo(new T.Vector3().fromBufferAttribute(positions,i));if(d>distance){distance=d;other=i;}}return{first,other,distance};});
 for(let frame=0;frame<90;frame++){tick(a,frame<45?1.55:6.4,frame<45?'Walk':'Run');for(const pair of pairs){const p=new T.Vector3().fromBufferAttribute(positions,pair.first),q=new T.Vector3().fromBufferAttribute(positions,pair.other);mesh.applyBoneTransform(pair.first,p);mesh.applyBoneTransform(pair.other,q);assert.ok(Math.abs(p.distanceTo(q)-pair.distance)<1e-5,'hand length changed');}}
});

test('walking and sprinting boot soles touch the floor at laptop update rates',()=>{
 for(const [mode,speed]of[['Walk',1.55],['Run',6.4]]){
  const a=avatar();a.setQuality('low');const mesh=a.gait.meshes[0],p=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;
  const samples=a.gait.legs.map(l=>{const id=a.gait.bones.indexOf(a.gait.joints[l.side+'Foot']),out=[];for(let i=0;i<p.count;i++)if(p.getY(i)<.18)for(let k=0;k<4;k++)if(si.array[i*4+k]===id&&sw.array[i*4+k]>.999){out.push(i);break;}return out;});
  let tested=0,min=Infinity,max=-Infinity;const v=new T.Vector3();
  for(let frame=0;frame<240;frame++){tick(a,speed,mode,1/30);if(frame<45)continue;a.root.updateMatrixWorld(true);for(let k=0;k<2;k++)if(a.gait.contact[k]){let sole=Infinity;for(const i of samples[k]){v.fromBufferAttribute(p,i);mesh.applyBoneTransform(i,v);sole=Math.min(sole,v.y);}min=Math.min(min,sole);max=Math.max(max,sole);tested++;}}
  assert.ok(tested>10,`${mode} ground samples ${tested}`);assert.ok(min>-.012,`${mode} boot penetrates ${min}`);assert.ok(max<.025,`${mode} planted boot hovers ${max}`);
 }
});

test('planted boots and rig remain stable through turning, a frame stall and a scene teleport',()=>{
 const a=avatar();let worstSlip=0,previous=[null,null],samples=0;
 for(let i=0;i<300;i++){const dt=i===170?.05:1/60,yaw=i/300*.8;a.root.rotation.y=yaw;const distance=1.55*dt;a.root.position.x+=Math.sin(yaw)*distance;a.root.position.z+=Math.cos(yaw)*distance;a.setState('Walk',1.55);a.setMotion(distance,1.55,true,0,world);a.update(dt,i/60);
  for(let k=0;k<2;k++){const foot=a.gait.joints[a.gait.legs[k].side+'Foot'].getWorldPosition(new T.Vector3());if(a.gait.contact[k]&&previous[k]?.contact){worstSlip=Math.max(worstSlip,Math.hypot(foot.x-previous[k].point.x,foot.z-previous[k].point.z));samples++;}previous[k]={contact:a.gait.contact[k],point:foot};}assert.ok(a.gait.skeleton.boneMatrices.every(Number.isFinite));
 }
 assert.ok(samples>100);assert.ok(worstSlip<.02,`turning stance slip ${worstSlip}`);
 a.root.position.set(-100,0,-100);tick(a,0,'Idle');assert.ok(a.gait.skeleton.boneMatrices.every(Number.isFinite));
 for(const leg of a.gait.legs){const foot=a.gait.joints[leg.side+'Foot'].getWorldPosition(new T.Vector3());assert.ok(Math.hypot(foot.x+100,foot.z+100)<1,'old scene foot anchor was retained');}
});
