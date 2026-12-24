import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CharacterAvatar} from '../src/character.js';
import {PlayerController} from '../src/player.js';
import {ImportedCollisionWorld} from '../src/imported-physics.js';
import {CharacterMotor,MOTOR} from '../src/movement.js';

const bytes=fs.readFileSync(new URL('../assets/characters/character.glb',import.meta.url));
const manifest=JSON.parse(fs.readFileSync(new URL('../assets/characters/character-source.json',import.meta.url)));
const header=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
globalThis.self=globalThis;
const loader=new GLTFLoader();loader.register(()=>({name:'CPU_Textures',loadTexture:()=>Promise.resolve(new T.DataTexture(new Uint8Array([255,255,255,255]),1,1))}));
const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const fresh=()=>({scene:gltf.scene.clone(true),animations:[...gltf.animations]});
const cityData=JSON.parse(fs.readFileSync(new URL('../assets/city/city-collision.json',import.meta.url)));

test('downloaded character provenance, embedded maps and laptop asset budget are retained',()=>{
 assert.equal(manifest.source_sha256,'7cdbf7e848ee43a39521649014951b4b5a18c046393cdd845969147b74ad3e14');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.prepared_sha256);
 assert.ok(bytes.length<8_000_000);assert.equal(bytes.length,bytes.readUInt32LE(8));
 assert.equal(header.images.length,4);assert.ok(header.images.every(im=>Number.isInteger(im.bufferView)&&!im.uri));
 assert.equal(header.meshes.length,1);assert.equal(manifest.prepared_triangles,119970);
 assert.equal(header.asset.extras.author,manifest.source.author);assert.equal(header.asset.extras.license,manifest.source.license);
 assert.equal(gltf.animations.length,0);assert.equal(manifest.source_skins,0);
});

test('actual character is upright, centred, ground-pivoted and fits the collision capsule',()=>{
 const avatar=new CharacterAvatar();avatar.install(fresh());avatar.root.updateMatrixWorld(true);
 const b=new T.Box3().setFromObject(avatar.root),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 assert.ok(Math.abs(size.y-MOTOR.height)<1e-5);assert.ok(Math.abs(b.min.y)<1e-5);
 assert.ok(Math.abs(center.x)<1e-5&&Math.abs(center.z)<1e-5);assert.ok(size.y>size.x*2);
 let radius=0;const vertex=new T.Vector3();avatar.asset.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){vertex.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);radius=Math.max(radius,Math.hypot(vertex.x,vertex.z));}}});
 assert.ok(radius<=MOTOR.radius+.005,`character radius ${radius} / motor ${MOTOR.radius}`);
 assert.equal(avatar.stats.draws,1);assert.equal(avatar.stats.skins,1);
});

test('the unrigged download uses a fitted humanoid rig and retargeted locomotion',()=>{
 const avatar=new CharacterAvatar();avatar.install(fresh());assert.equal(avatar.stats.animationMode,'retargeted IK');assert.ok(avatar.gait.bones.length>=19);
 for(const state of ['Idle','Walk','Run','Jump','Fall','Land','TurnLeft','TurnRight','Interact']){avatar.setState(state,4);avatar.update(.1,.1);assert.equal(avatar.state,state);}
 assert.equal(avatar.mixer,null);assert.equal(Object.keys(avatar.actions).length,0);
});

function controls(){
 const events={},canvasEvents={},docEvents={};
 globalThis.window={addEventListener:(name,fn)=>events[name]=fn};
 globalThis.document={activeElement:null,pointerLockElement:null,addEventListener:(name,fn)=>docEvents[name]=fn};
 const canvas={addEventListener:(name,fn)=>canvasEvents[name]=fn,focus:()=>{}};
 return {events,canvasEvents,canvas,key:code=>({code,repeat:false,preventDefault:()=>{}})};
}

test('downloaded model follows WASD, Shift, Space, mouse look and city ground without a robot',()=>{
 const c=controls(),world=new ImportedCollisionWorld(cityData),p=new PlayerController(new T.Scene(),new T.PerspectiveCamera(),world,c.canvas,{character:true,robot:false});
 p.avatar.install(fresh());p.teleport(new T.Vector3(-90,world.ground(-90,4.5),4.5),-Math.PI/2);p.update(1/60,0);
 assert.equal(p.bot,null);assert.equal(p.companion,null);
 c.events.keydown(c.key('KeyW'));for(let i=0;i<60;i++)p.update(1/60,i/60);assert.ok(p.position.x>-88.65&&p.position.x<-88.3);assert.equal(p.motor.walkSpeed,1.55);assert.equal(p.avatar.state,'Walk');p.model.updateMatrixWorld(true);const forward=new T.Vector3(0,0,1).transformDirection(p.avatar.asset.matrixWorld);assert.ok(forward.x>.98,'the character faces the direction of travel');
 c.events.keydown(c.key('ShiftLeft'));for(let i=0;i<60;i++)p.update(1/60,1+i/60);assert.ok(p.motor.running);assert.equal(p.avatar.state,'Run');
 c.events.keyup(c.key('KeyW'));c.events.keyup(c.key('ShiftLeft'));for(let i=0;i<30;i++)p.update(1/60,2+i/60);
 c.events.keydown(c.key('Space'));p.update(1/60,3);c.events.keyup(c.key('Space'));assert.equal(p.avatar.state,'Jump');
 let peak=p.position.y;for(let i=0;i<120;i++){p.update(1/60,3+i/60);peak=Math.max(peak,p.position.y);}assert.ok(peak>.7);assert.ok(p.grounded);
 p.model.updateMatrixWorld(true);assert.ok(Math.abs(new T.Box3().setFromObject(p.model).min.y-world.ground(p.position.x,p.position.z))<1e-5);
 p.dragging=true;const yaw=p.orbit.targetYaw;c.canvasEvents.pointermove({movementX:90,movementY:20});for(let i=0;i<20;i++)p.update(1/60,5+i/60);assert.ok(Math.abs(p.yaw-yaw)>.1);
 p.enabled=false;const before=p.position.clone();c.events.keydown(c.key('KeyW'));for(let i=0;i<30;i++)p.update(1/60,6+i/60);assert.ok(p.position.distanceTo(before)<.01);
});

test('imported building overhang limits a real jumping motor below its ceiling',()=>{
 const mask=new Uint16Array(64);mask.fill(4);const data={cell:.5,x0:-2,z0:-2,nx:8,nz:8,bits:16,bands:[[.65,1.3],[1.3,2.2],[2.2,3.5]],mask:Buffer.from(mask.buffer).toString('base64'),floors:Buffer.alloc(64).toString('base64'),roam:[{x:0,z:0}],bounds:{x:[-2,2],z:[-2,2]}};
 const world=new ImportedCollisionWorld(data),motor=new CharacterMotor(world,new T.Vector3());motor.update(1/60);motor.requestJump();let peak=0;
 for(let i=0;i<120;i++){motor.update(1/60);peak=Math.max(peak,motor.position.y);}
 assert.ok(peak>.2);assert.ok(peak+MOTOR.height<=2.2);assert.ok(motor.grounded);assert.equal(motor.position.y,0);
});
