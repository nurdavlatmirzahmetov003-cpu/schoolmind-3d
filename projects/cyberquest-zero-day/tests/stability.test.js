import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CharacterAvatar} from '../src/character.js';
import {ThirdPersonCamera} from '../src/player-camera.js';
import {CollisionWorld} from '../src/physics.js';
import {PlayerController} from '../src/player.js';
globalThis.self=globalThis;
const b=fs.readFileSync(new URL('../assets/characters/character.glb',import.meta.url));
const loader=new GLTFLoader();loader.register(()=>({name:'CPU_Textures',loadTexture:()=>Promise.resolve(new T.DataTexture(new Uint8Array([255,255,255,255]),1,1))}));
const gltf=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');

test('low quality never skips the world-space foot constraint between rendered frames',()=>{
 const avatar=new CharacterAvatar(new T.Group(),{forwardYaw:0});avatar.install({scene:gltf.scene.clone(true),animations:[]});avatar.setQuality('low');const world=new CollisionWorld();let previous=[null,null],slip=0,samples=0;
 for(let i=0;i<360;i++){const dt=[1/60,1/60,1/55,1/65][i%4],d=1.55*dt;avatar.root.position.z+=d;avatar.setState('Walk',1.55);avatar.setMotion(d,1.55,true,0,world);avatar.update(dt,i/60);avatar.root.updateMatrixWorld(true);
  for(let k=0;k<2;k++){const point=avatar.gait.joints[avatar.gait.legs[k].side+'Foot'].getWorldPosition(new T.Vector3()),contact=avatar.gait.contact[k];if(contact&&previous[k]?.contact){slip=Math.max(slip,Math.hypot(point.x-previous[k].point.x,point.z-previous[k].point.z));samples++;}previous[k]={point,contact};}
 }
 assert.ok(samples>100);assert.ok(slip<.008,`rendered-frame planted foot slip ${slip}m`);
});

test('nearby NEXO and pedestrian occlusion choose a usable orbit without changing their physics',()=>{
 const world=new CollisionWorld(),camera=new T.PerspectiveCamera(),orbit=new ThirdPersonCamera(camera,world);
 const robot={x:0,z:1.1,w:.8,d:.8,angle:0,minY:.25,maxY:1.15,tag:'nexo'};world.dynamic.push(robot);
 orbit.setYaw(0);orbit.setPitch(.12);orbit.update(1/60,new T.Vector3(),true);assert.ok(orbit.actualDistance>3.5,`NEXO camera distance ${orbit.actualDistance}`);
 world.dynamic=[];orbit.visualOccluders=()=>[{x:0,z:4.5,y:0,state:'walk'}];orbit.snap=true;orbit.update(1/60,new T.Vector3());
 for(let i=0;i<120;i++)orbit.update(1/60,new T.Vector3());
 assert.ok(orbit.actualDistance>3.5,`NPC camera distance ${orbit.actualDistance}`);assert.equal(world.dynamic.length,0,'NPCs must not become movement colliders');
 assert.ok(orbit.cast(orbit.pivot,camera.position,.15)>.99);orbit.setDistance(.1);assert.equal(orbit.distance,3.6);
});

test('a diagonal companion box around the pivot cannot collapse the camera into Ada',()=>{
 const world=new CollisionWorld();world.dynamic=[{x:.53,z:.53,w:.8,d:.8,angle:0,minY:.25,maxY:1.15,tag:'nexo'}];
 assert.ok(Math.hypot(.53,.53)>.40+.32,'companion and player circular separation is maintained');
 const camera=new T.PerspectiveCamera(),orbit=new ThirdPersonCamera(camera,world);orbit.setYaw(.8);orbit.setPitch(.12);orbit.update(1/60,new T.Vector3(),true);
 assert.ok(orbit.actualDistance>3.5,`pivot overlap collapsed camera to ${orbit.actualDistance}`);assert.equal(world.dynamic.length,1);
});

test('pedestrians near Ada are soft framing obstacles and cannot pull the camera into her head',()=>{
 const world=new CollisionWorld(),camera=new T.PerspectiveCamera(),orbit=new ThirdPersonCamera(camera,world),person={x:-.92,z:.37,y:0,state:'walk'};
 orbit.visualOccluders=()=>[person];orbit.setYaw(-Math.PI/2);orbit.setPitch(.18);orbit.update(1/60,new T.Vector3(),true);let minimum=Infinity;
 for(let i=0;i<180;i++){person.z=.37+Math.sin(i/20)*.45;orbit.update(1/60,new T.Vector3());minimum=Math.min(minimum,orbit.actualDistance);}
 assert.ok(minimum>3,`NPC framing collapsed camera to ${minimum}`);assert.equal(world.dynamic.length,0);
});

test('NEXO crossing the preferred ray cannot collapse the interpolated camera before it elevates',()=>{
 const world=new CollisionWorld(),camera=new T.PerspectiveCamera(),orbit=new ThirdPersonCamera(camera,world);
 const robot={x:-.9,z:0,w:.8,d:.8,angle:0,minY:.25,maxY:1.18,tag:'nexo'};orbit.setYaw(-Math.PI/2);orbit.setPitch(.18);orbit.update(1/60,new T.Vector3(),true);let minimum=Infinity;
 for(let i=0;i<120;i++){robot.z=Math.sin(i/20)*.2;world.dynamic=[robot];orbit.update(1/30,new T.Vector3());minimum=Math.min(minimum,orbit.actualDistance);}
 assert.ok(minimum>3.5,`companion caused a ${minimum}m camera collapse`);assert.equal(world.dynamic[0],robot);
});

test('WASD follows the visible orbit and Ada faces her travel after a reversal',()=>{
 globalThis.window={addEventListener:()=>{}};globalThis.document={activeElement:null,pointerLockElement:null,addEventListener:()=>{}};
 const canvas={addEventListener:()=>{},focus:()=>{}},world=new CollisionWorld(),camera=new T.PerspectiveCamera();
 const player=new PlayerController(new T.Scene(),camera,world,canvas,{character:true,robot:false});player.avatar.install({scene:gltf.scene.clone(true),animations:[]});player.teleport(new T.Vector3(),0);player.update(0,0);
 for(const keys of [['KeyW'],['KeyD'],['KeyS'],['KeyA'],['KeyW','KeyD'],['KeyS','ShiftLeft']]){
  player.keys=new Set(keys);let maxError=0;
  for(let i=0;i<90;i++){const old=player.position.clone();player.update(1/60,i/60);const d=player.position.clone().sub(old);if(i>35&&d.length()>.001){const forward=new T.Vector3(0,0,1).transformDirection(player.model.matrixWorld);d.y=0;maxError=Math.max(maxError,forward.angleTo(d.normalize()));}}
  assert.ok(maxError<.2,`${keys} body/travel mismatch ${maxError}`);assert.ok(player.avatar.gait.skeleton.boneMatrices.every(Number.isFinite));
 }
 player.keys.clear();for(let i=0;i<90;i++)player.update(1/60,6+i/60);assert.equal(player.avatar.state,'Idle');assert.ok(player.avatar.gait.blend<.001);
});

test('an obstructed preferred orbit does not make every frame snap to the new camera target',()=>{
 const world=new CollisionWorld();world.box(0,3,30,.5,0,8);const camera=new T.PerspectiveCamera(),orbit=new ThirdPersonCamera(camera,world);orbit.setYaw(0);orbit.setPitch(0);orbit.setDistance(6);orbit.update(0,new T.Vector3(),true);const before=camera.position.clone();
 orbit.update(1/60,new T.Vector3(.25,0,0));assert.ok(Math.abs(camera.position.x-before.x)<.12,`camera snapped ${camera.position.x-before.x}m sideways`);assert.equal(world.blocked(camera.position.x,camera.position.z,.15,camera.position.y,.1),false);
});
