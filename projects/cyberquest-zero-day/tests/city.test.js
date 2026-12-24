import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CollisionWorld,NavGrid} from '../src/physics.js';
import {RouteFollower,VehicleSystem} from '../src/vehicles.js';
import {NPCSystem} from '../src/npcs.js';
import {PlayerController} from '../src/player.js';
import {timelineState} from '../src/missions.js';
import {CyberCity} from '../src/city.js';
import {DISTRICTS} from '../src/config.js';
import {InteriorSystem} from '../src/interiors.js';

// CPU geometry tests: canvas drawing is irrelevant to collision and topology.
const context=new Proxy({},{get:()=>()=>{}});
globalThis.document={createElement:()=>({getContext:()=>context})};
globalThis.requestAnimationFrame=fn=>setTimeout(fn,0);
const world=new CollisionWorld(),scene=new T.Scene(),city=new CyberCity(scene,world);
await city.build(async()=>{});

test('spawn is clear, landmarks use their own LOD origin and solid footprints',()=>{
 assert.equal(world.blocked(16,40,.45,0),false);
 assert.equal(city.landmarks.length,7);
 for(const d of DISTRICTS){const l=city.landmarks.find(l=>l.district.id===d.id);
  assert.equal(l.lod.position.x,d.x);assert.equal(l.lod.position.z,d.z);
  assert.equal(l.high.position.length(),0);assert.equal(l.lod.levels.length,2);
  assert.equal(world.blocked(d.x,d.z,.45,0),true);
  const p={x:d.x,y:.3,z:d.z+d.d/2+2};world.move(p,0,-15);
  assert.ok(p.z>=d.z+d.d/2+.44,d.id+' cannot tunnel through wall');
 }
});
test('substepped collision slides along walls and respects overpass height',()=>{
 const w=new CollisionWorld();w.box(0,0,2,20,0,8);let p={x:-3,y:0,z:0};
 w.move(p,100,4);assert.ok(p.x<=-1.44);assert.ok(p.z>3.9);
 p={x:-3,y:22,z:0};w.box(3,0,2,2,0,8);w.move(p,6,0);assert.ok(p.x>2.9);
});
test('bridge climbs and descends, underpass stays below road then returns',()=>{
 let y=0,top=0;for(let x=-51;x<=51;x+=.2){y=world.floor(x,-20,y);top=Math.max(top,y);}
 assert.ok(top>8.8);assert.ok(y<.1);
 y=0;let bottom=0;for(let x=-41;x<=41;x+=.2){y=world.floor(x,143,y);bottom=Math.min(bottom,y);}
 assert.ok(bottom<=-3.99);assert.ok(y>-.1);
 assert.equal(world.floor(0,143,0),0,'road remains above the tunnel');
 assert.equal(world.floor(0,143,-4),-4,'tunnel remains below the road');
});
test('A* avoids a sealed obstacle and reaches a usable route',()=>{
 const w=new CollisionWorld();w.box(0,0,8,20);const nav=new NavGrid(w,2,30);
 const path=nav.path({x:-20,z:0},{x:20,z:0});assert.ok(path.length>20);
 for(const p of path)assert.equal(w.blocked(p.x,p.z,.8,0),false);
 assert.deepEqual(path.at(-1),{x:20,z:0});
});
test('bus reaches a stop, waits seven seconds, resumes and loops',()=>{
 const route=new RouteFollower([{x:0,z:0},{x:2,z:0,stop:0},{x:2,z:8}],4);
 route.update(.5);assert.equal(route.stopped,true);assert.equal(route.stopId,0);
 route.update(6);assert.equal(route.x,2);assert.equal(route.z,0);
 route.update(1);assert.equal(route.departures,1);route.update(.5);assert.equal(route.z,2);
 const old=route.z;route.update(1,true);assert.equal(route.z,old,'blocked vehicle waits');
});
test('each interior has three reachable terminal rooms and an exit',()=>{
 const interiors=new InteriorSystem(null);
 for(const d of DISTRICTS){const room=interiors.get(d);assert.equal(room.terminals.length,3);
  assert.equal(room.physics.blocked(room.spawn.x,room.spawn.z,.45,0),false);
  const nav=new NavGrid(room.physics,1,26);
  for(const t of room.terminals)assert.ok(nav.path(room.spawn,{x:t.x,z:t.z}).length>0,d.id+' '+t.name);
  assert.deepEqual(new Set(room.devices.map(d=>d.kind)),new Set(['server','network','camera']));
  for(const device of room.devices){const approach={x:device.x,z:device.z+1};assert.ok(nav.path(room.spawn,approach).length>0,d.id+' reachable '+device.kind);assert.equal(room.physics.blocked(approach.x,approach.z,.32,0,1.72),false);}
  assert.ok(nav.path(room.spawn,room.exit).length>0);assert.equal(interiors.get(d),room);
 }
});
test('rewind restores isolation, integrity, backup and restored state',()=>{
 assert.deepEqual(timelineState(['isolate','verified','restore']),{integrity:100,isolated:true,backup:'verified',restored:true});
 assert.deepEqual(timelineState(['isolate','verified','restore','risky','rewind']),timelineState(['isolate','verified','restore']));
 assert.deepEqual(timelineState(['isolate','rewind']),timelineState([]));
});
test('population boards buses, uses terminals, talks and enters/exits doors',()=>{
 const traffic=new VehicleSystem(scene,world),npcs=new NPCSystem(scene,world,city,traffic,48),away=new T.Vector3(999,0,999);
 for(let i=0;i<1200;i++){traffic.update(.05,i*.05,away);npcs.update(.05,i*.05,away);city.update(.05,i*.05,away);}
 for(const state of ['walk','chat','terminal','waitBus','bus','entering','inside','exiting'])assert.ok(npcs.observed.has(state),state);
 assert.ok(traffic.buses.every(b=>b.route.departures>0));
 assert.equal(world.dynamic.length,14);
});
test('keyboard movement, wall collision, jump and vehicle collision use the same controller',()=>{
 const handlers={};globalThis.window={addEventListener:(key,fn)=>handlers[key]=fn};
 const canvas={addEventListener:()=>{},focus:()=>{}};
 const physics=new CollisionWorld();physics.box(0,-5,20,1,0,20);
 const player=new PlayerController(new T.Scene(),new T.PerspectiveCamera(),physics,canvas);
 player.position.set(0,0,0);player.yaw=0;
 handlers.keydown({code:'KeyW',repeat:false,preventDefault:()=>{}});
 for(let i=0;i<100;i++)player.update(.05,i*.05);
 assert.ok(player.position.z<-4.05&&player.position.z>=-4.18001,`capsule stops at wall: ${player.position.z}`);
 handlers.keyup({code:'KeyW'});player.update(.05,6);
 const before=player.position.z;player.update(.05,6.1);assert.equal(player.position.z,before);
 handlers.keydown({code:'Space',repeat:false,preventDefault:()=>{}});player.update(.05,6.2);assert.ok(player.position.y>0);
 for(let i=0;i<100;i++)player.update(.05,6.3+i*.05);assert.equal(player.position.y,0);
 physics.dynamic=[{x:5,z:0,w:2,d:5,angle:Math.PI/2}];
 const p={x:0,y:0,z:0};physics.move(p,10,0);assert.ok(p.x<2.1,'moving car footprint blocks passage');
});
