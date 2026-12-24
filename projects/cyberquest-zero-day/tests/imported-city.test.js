import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {ImportedCollisionWorld} from '../src/imported-physics.js';
import {ImportedCyberCity} from '../src/imported-city.js';
import {DISTRICTS} from '../src/config.js';
import {NavGrid} from '../src/physics.js';
import {CharacterMotor} from '../src/movement.js';
import {ThirdPersonCamera} from '../src/player-camera.js';
import {RobotCompanion} from '../src/companion.js';
import {VehicleSystem} from '../src/vehicles.js';

const data=JSON.parse(fs.readFileSync(new URL('../assets/city/city-collision.json',import.meta.url)));
const physics=new ImportedCollisionWorld(data);
const context=new Proxy({},{get:()=>()=>{}});globalThis.document={createElement:()=>({getContext:()=>context})};
const scene=new T.Scene(),city=new ImportedCyberCity(scene);city.physics=physics;
for(const d of DISTRICTS)city.addPortal(d,...[[-120,-1],[-73,-1],[-20,-1],[24,-1],[72,-1],[119,-1],[-69,1]][d.index]);

test('user city is local, licensed, bounded, textured and optimized',()=>{
 const file=fs.readFileSync(new URL('../assets/city/cyberpunk_city.glb',import.meta.url)),length=file.readUInt32LE(12),g=JSON.parse(file.subarray(20,20+length));
 assert.equal(file.readUInt32LE(0),0x46546c67);assert.equal(file.length,file.readUInt32LE(8));assert.match(g.asset.extras.license,/CC-BY-4.0/);
 assert.ok(g.images.length>=12);assert.ok(file.length<40_000_000);assert.ok(g.meshes.length>50,'spatial chunks for frustum culling');
 let triangles=0;for(const m of g.meshes)for(const p of m.primitives){triangles+=g.accessors[p.indices].count/3;assert.ok(g.accessors[p.attributes.POSITION].min.every(Number.isFinite));}
 assert.ok(triangles>200000&&triangles<650000);assert.equal(data.nx*data.nz,physics.mask.length);assert.equal(data.nx*data.nz,physics.floors.length);
});

test('Nova can walk and sprint through the actual avenue and jump back to its floor',()=>{
 const position=new T.Vector3(-90,physics.ground(-90,4.5),4.5),motor=new CharacterMotor(physics,position);
 for(let i=0;i<120;i++)motor.update(1/60,{x:0,z:1,sprint:true},-Math.PI/2);
 assert.ok(position.x>-79&&position.x<-76,`camera-relative avenue sprint: ${position.x}`);assert.equal(physics.blocked(position.x,position.z,.3,position.y),false);
 motor.requestJump();motor.update(1/60,{},0);assert.ok(position.y>0.05);for(let i=0;i<120;i++)motor.update(1/60,{},0);assert.ok(motor.grounded);assert.equal(position.y,physics.ground(position.x,position.z));
});

test('all seven model storefronts are reachable and their actual facades stop movement',()=>{
 const nav=new NavGrid(physics,2,150),spawn=city.spawn;
 for(const d of DISTRICTS){
  assert.equal(physics.blocked(d.approach.x,d.approach.z,.4,physics.ground(d.approach.x,d.approach.z)),false,d.id+' approach');
  assert.ok(nav.path(spawn,d.approach).length>0,d.id+' reachable from avenue');
  const n=Math.cos(d.portalYaw),p={x:d.door.x,y:physics.ground(d.door.x,d.door.z),z:d.door.z+n*1.5};
  assert.equal(physics.move(p,0,-n*12,.32,1.72),true,d.id+' collision');assert.equal(physics.blocked(p.x,p.z,.30,p.y,1.72),false,d.id+' resolves outside wall');
 }
});

test('camera retracts at the GLB facade and the robot follows inside the imported map',()=>{
 const d=DISTRICTS[0],position=new T.Vector3(d.approach.x,physics.ground(d.approach.x,d.approach.z+1.5),d.approach.z+1.5),camera=new T.PerspectiveCamera(),orbit=new ThirdPersonCamera(camera,physics);
 orbit.setDistance(10);orbit.setYaw(Math.PI);orbit.setPitch(.1);orbit.update(.016,position,true);assert.ok(orbit.actualDistance<orbit.distance);assert.ok(orbit.actualDistance>.4);assert.ok(physics.castSegment(orbit.pivot,camera.position,.15,false)>.9);
 const bot=new RobotCompanion(new T.Scene(),physics);position.set(-90,0,4.5);bot.reset(bot.root.parent,physics,position);
 for(let i=0;i<240;i++){position.x+=.015;bot.update(1/60,i/60,position,Math.PI/2);assert.equal(physics.blocked(bot.position.x,bot.position.z,.29,position.y+.55,.9),false);}
 assert.ok(bot.position.distanceTo(position)<3);
});

test('city boundary and legacy saved coordinates cannot put the player outside the model',()=>{
 const p={x:148,y:0,z:0};physics.move(p,80,0);assert.ok(p.x<=148.55);assert.equal(physics.blocked(170,0,.32,0),true);
 const safe=physics.safePoint({x:50,z:160});assert.ok(safe.z<78);assert.equal(physics.blocked(safe.x,safe.z,.5,safe.y),false);
});

test('rigid vehicles retain their geometry with substantially fewer draw calls',()=>{
 const cars=new VehicleSystem(new T.Scene(),physics);const car=cars.list.find(v=>!v.bus),bus=cars.buses[0];
 assert.ok(car.group.children.length<=7);assert.ok(bus.group.children.length<=7);
 const p=new T.Vector3(999,0,999);for(let i=0;i<60;i++)cars.update(.05,i*.05,p);assert.equal(physics.dynamic.length,14);
 physics.dynamic=[];
});

test('imported-city traffic fits the avenue, including the compact city shuttle',()=>{
 const route=[[-140,-1],[140,-1],[140,2.5],[-140,2.5]],layout={routes:[route],carsPerRoute:10,busRoute:[{x:-140,z:-1},{x:-96,z:-1,stop:1},{x:140,z:-1},{x:140,z:2.5},{x:93,z:2.5,stop:0},{x:-140,z:2.5}],busStarts:[4,1]};
 const traffic=new VehicleSystem(new T.Scene(),physics,layout);
 const positions=new Set(traffic.list.filter(v=>!v.bus).map(v=>Math.round(v.route.x)));assert.ok(positions.size>=8,'cars distributed along route length');
 for(const v of traffic.list)for(const z of [-1,2.5])for(let x=-140;x<=140;x+=2){assert.equal(physics.blocked(x,z,v.w/2+.03,.09,v.bus?1.95:1.8),false,`clear route ${x},${z}`);}
 assert.ok(traffic.buses.every(v=>v.group.scale.y===.6&&v.d===8));physics.dynamic=[];
});

test('falling bodies land on the actual city floor, including at low frame rates',()=>{
 for(const point of [{x:-90,z:4.5},{x:20,z:4.5},...physics.roamPoints.slice(0,24)]){
  const floor=physics.ground(point.x,point.z),p=new T.Vector3(point.x,floor+20,point.z),motor=new CharacterMotor(physics,p);
  motor.vertical=-60;
  for(let i=0;i<240;i++)motor.update(1/20,{},0);
  assert.ok(motor.grounded);assert.equal(p.y,floor);assert.equal(motor.vertical,0);
 }
});

test('a body restored below the city is recovered instead of falling forever',()=>{
 const p=new T.Vector3(-90,-25,4.5),motor=new CharacterMotor(physics,p);motor.vertical=-100;
 motor.update(.05,{},0);
 assert.equal(p.y,physics.ground(p.x,p.z));assert.ok(motor.grounded);assert.equal(motor.vertical,0);
});
