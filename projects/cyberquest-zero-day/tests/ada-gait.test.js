import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CharacterAvatar} from '../src/character.js';
import {CollisionWorld} from '../src/physics.js';
const bytes=fs.readFileSync(new URL('../assets/characters/character.glb',import.meta.url));globalThis.self=globalThis;
const loader=new GLTFLoader();loader.register(()=>({name:'CPU_Textures',loadTexture:()=>Promise.resolve(new T.DataTexture(new Uint8Array([255,255,255,255]),1,1))}));
const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
function avatar(){const a=new CharacterAvatar(new T.Group(),{forwardYaw:0});a.install({scene:gltf.scene.clone(true),animations:[]});return a;}
function tick(a,i,speed=1.55,state='Walk',dt=1/60){a.root.position.z+=speed*dt;a.setState(state,speed);a.setMotion(speed*dt,speed,true,0,new CollisionWorld());a.update(dt,i*dt);}

test('Ada Wong has actual deforming legs and arms while source geometry and materials stay intact',()=>{
 const a=avatar(),mesh=a.gait.meshes[0],indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
 assert.equal(a.root.name,'Ada Wong');assert.ok(mesh.isSkinnedMesh);assert.ok(a.gait.bones.length>=19);
 for(let i=0;i<weights.count;i++){assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-5);assert.ok(indices.getX(i)<a.gait.bones.length);}
 const before=a.gait.joints.LeftShin.quaternion.clone();for(let i=0;i<45;i++)tick(a,i);
 assert.ok(before.angleTo(a.gait.joints.LeftShin.quaternion)>.05);assert.ok(a.gait.joints.LeftShin.quaternion.angleTo(a.gait.joints.RightShin.quaternion)>.04);
 assert.ok(Math.abs(a.gait.joints.LeftArm.rotation.x-a.gait.joints.RightArm.rotation.x)>.05);
 assert.equal(mesh.geometry.index.count/3,119970);assert.equal(a.stats.draws,1);
});
test('a planted foot remains in the same world place during its stance instead of sliding',()=>{
 const a=avatar();let samples=0,maxSlip=0;
 for(let i=0;i<240;i++){tick(a,i);for(let k=0;k<2;k++){
  const gait=a.gait,anchor=gait.anchors[k];if(!gait.contact[k]||!anchor)continue;
  const u=(gait.phase+k*.5)%1;if(u<.10||u>.34)continue;
  const actual=gait.joints[gait.legs[k].side+'Foot'].getWorldPosition(new T.Vector3());
  maxSlip=Math.max(maxSlip,Math.hypot(actual.x-anchor.x,actual.z-anchor.z));samples++;
 }}
 assert.ok(samples>30);assert.ok(maxSlip<.025,`maximum planted-foot slip ${maxSlip}`);
});
test('gait advances from real travel, stops at an obstacle, and does not move while paused',()=>{
 const a=avatar();for(let i=0;i<90;i++)tick(a,i);const phase=a.gait.phase;
 for(let i=0;i<60;i++){a.setState('Idle',0);a.setMotion(0,0,true,0,new CollisionWorld());a.update(1/60,2+i/60);}
 assert.equal(a.gait.phase,phase);assert.ok(a.gait.blend<.001);
 const pose=a.gait.bones.map(b=>b.quaternion.toArray());a.setState('Run',6.4);a.setMotion(0,0,true,0,new CollisionWorld());a.update(0,9);
 assert.deepEqual(a.gait.bones.map(b=>b.quaternion.toArray()),pose);
});
test('running raises feet and bends knees more than a walk, without invalid skin transforms',()=>{
 const walk=avatar(),run=avatar();let walkBend=0,runBend=0;
 for(let i=0;i<180;i++){tick(walk,i);tick(run,i,6.4,'Run');
  walkBend=Math.max(walkBend,walk.gait.joints.LeftShin.quaternion.angleTo(new T.Quaternion()));runBend=Math.max(runBend,run.gait.joints.LeftShin.quaternion.angleTo(new T.Quaternion()));
  assert.ok(run.gait.skeleton.boneMatrices.every(Number.isFinite));
 }
 assert.ok(runBend>walkBend+.1,`${walkBend} / ${runBend}`);
});


test('the actual skinned boot soles meet the ground during a planted step',()=>{
 const a=avatar(),mesh=a.gait.meshes[0],pos=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;
 const samples=a.gait.legs.map(leg=>{const bone=a.gait.bones.indexOf(a.gait.joints[leg.side+'Foot']),out=[];for(let i=0;i<pos.count;i++){if(pos.getY(i)>.14)continue;for(let k=0;k<4;k++)if(si.array[i*4+k]===bone&&sw.array[i*4+k]>.999){out.push(i);break;}}return out;});
 let checked=0,lowest=Infinity,highest=-Infinity;const point=new T.Vector3();
 for(let i=0;i<180;i++){tick(a,i);if(i%4||a.gait.blend<.99)continue;a.root.updateMatrixWorld(true);a.gait.skeleton.update();
  for(let k=0;k<2;k++){const u=(a.gait.phase+k*.5)%1;if(!a.gait.contact[k]||u<.08||u>.42)continue;let min=Infinity;for(const index of samples[k]){point.fromBufferAttribute(pos,index);mesh.applyBoneTransform(index,point);point.applyMatrix4(mesh.matrixWorld);min=Math.min(min,point.y);}lowest=Math.min(lowest,min);highest=Math.max(highest,min);checked++;}
 }
 assert.ok(checked>15);assert.ok(lowest>-.015,`sole penetrates ${lowest}`);assert.ok(highest<.035,`sole hovers ${highest}`);
});
