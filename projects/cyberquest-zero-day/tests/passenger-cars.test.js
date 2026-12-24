import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {PassengerCarLibrary} from '../src/passenger-cars.js';
import {VehicleSystem} from '../src/vehicles.js';
import {ImportedCollisionWorld} from '../src/imported-physics.js';

const raw=fs.readFileSync(new URL('../assets/vehicles/passenger-cars.glb',import.meta.url));
const size=raw.readUInt32LE(12),g=JSON.parse(raw.subarray(20,20+size)),bin=raw.subarray(28+size);
const manifest=JSON.parse(fs.readFileSync(new URL('../assets/vehicles/passenger-cars.json',import.meta.url)));
// Read the shipped geometry, indices, hierarchy and pivots, with render-free
// materials. This tests the real baked models without a GPU or image decoder.
const types={5126:Float32Array,5125:Uint32Array,5123:Uint16Array},widths={SCALAR:1,VEC2:2,VEC3:3};
function attr(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],start=(v.byteOffset??0)+(a.byteOffset??0),length=a.count*widths[a.type]*types[a.componentType].BYTES_PER_ELEMENT;return new T.BufferAttribute(new types[a.componentType](Uint8Array.from(bin.subarray(start,start+length)).buffer),widths[a.type]);}
const materials=g.materials.map(m=>{const p=m.pbrMetallicRoughness??{},mat=new T.MeshStandardMaterial({name:m.name,transparent:m.alphaMode==='BLEND',opacity:p.baseColorFactor?.[3]??1});if(p.baseColorTexture)mat.map=new T.Texture();return mat;});
const geometries=g.meshes.map(m=>{const p=m.primitives[0],geo=new T.BufferGeometry();geo.setAttribute('position',attr(p.attributes.POSITION));geo.setAttribute('normal',attr(p.attributes.NORMAL));geo.setIndex(attr(p.indices));return{geo,mat:materials[p.material]};});
const nodes=g.nodes.map(n=>{const object=n.mesh===undefined?new T.Group():new T.Mesh(geometries[n.mesh].geo,geometries[n.mesh].mat);object.name=n.name;object.userData={...n.extras};if(n.translation)object.position.fromArray(n.translation);return object;});
for(let i=0;i<g.nodes.length;i++)for(const child of g.nodes[i].children??[])nodes[i].add(nodes[child]);
const source=new T.Group();for(const i of g.scenes[0].nodes)source.add(nodes[i]);
const library=new PassengerCarLibrary(source,manifest);
const collision=JSON.parse(fs.readFileSync(new URL('../assets/city/city-collision.json',import.meta.url)));

test('shipped pack contains ten complete textured cars, no showroom floor, and retained attribution',()=>{
 assert.equal(raw.readUInt32LE(0),0x46546c67);assert.equal(raw.readUInt32LE(8),raw.length);assert.ok(raw.length<6_000_000);
 assert.match(g.asset.extras.author,/Comrade1280/);assert.match(g.asset.extras.license,/CC-BY-4.0/);
 assert.equal(g.scenes[0].nodes.length,10);assert.equal(new Set(manifest.variants.map(v=>v.id)).size,10);
 assert.ok(g.images.length>20);assert.ok(!g.nodes.some(n=>/Cylinder001/.test(n.name)));
 assert.ok(manifest.variants.reduce((sum,v)=>sum+v.triangles,0)<80000);
});

test('all actual shells and wheel pivots are upright, centred, road-sized and grounded',()=>{
 for(let i=0;i<10;i++){
  const v=library.create(i),bounds=new T.Box3().setFromObject(v.group),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  assert.ok(size.x>1.5&&size.x<=2.081,v.variant+' width');assert.ok(size.z>3&&size.z<=5.301,v.variant+' length');
  assert.ok(size.y>1&&size.y<2.1,v.variant+' roof');assert.ok(Math.abs(bounds.min.y)<1e-5,v.variant+' tyres on ground');
  assert.ok(Math.abs(center.x)<1e-4&&Math.abs(center.z)<1e-4,v.variant+' centred collision');
  assert.equal(v.wheels.length,4);assert.ok(v.wheels.every(w=>w.userData.radius>.2&&w.userData.radius<.5));
  assert.equal(v.wheels.filter(w=>w.position.x>0).length,2);assert.equal(v.wheels.filter(w=>w.position.z>0).length,2);
  assert.ok(v.w>=size.x&&v.d>=size.z,v.variant+' collision encloses shell');
 }
});

test('clones share costly GPU resources, but have independent poses and wheel rotation',()=>{
 const a=library.create(0),b=library.create(0),meshesA=[],meshesB=[];
 a.group.traverse(o=>{if(o.isMesh)meshesA.push(o);});b.group.traverse(o=>{if(o.isMesh)meshesB.push(o);});
 assert.equal(meshesA[0].geometry,meshesB[0].geometry);assert.equal(meshesA[0].material,meshesB[0].material);assert.equal(meshesA[0].material.map,meshesB[0].material.map);
 library.animate(a,3);assert.ok(a.wheels.every(w=>w.rotation.x>5));assert.ok(b.wheels.every(w=>w.rotation.x===0));
 a.group.position.x=30;assert.equal(b.group.position.x,0);
});

const layout={routes:[[[-140,-1],[140,-1],[140,2.5],[-140,2.5]]],carsPerRoute:10,busRoute:[{x:-140,z:-1},{x:140,z:-1,stop:1},{x:140,z:2.5},{x:-140,z:2.5,stop:0}],busStarts:[1,3]};
test('live traffic uses all ten imported cars with four rotating wheels, and keeps bus service',()=>{
 const physics=new ImportedCollisionWorld(collision),scene=new T.Scene(),fleet=new VehicleSystem(scene,physics,layout,library),cars=fleet.list.filter(v=>!v.bus);
 assert.equal(cars.length,10);assert.ok(cars.every(v=>v.imported));assert.equal(new Set(cars.map(v=>v.variant)).size,10);assert.equal(fleet.buses.length,2);
 const before=cars.map(v=>({x:v.route.x,z:v.route.z}));for(let i=0;i<30;i++)fleet.update(1/60,i/60,{x:999,y:0,z:999});
 assert.ok(cars.some((v,i)=>Math.hypot(v.route.x-before[i].x,v.route.z-before[i].z)>1));
 assert.ok(cars.some(v=>v.wheels.every(w=>Math.abs(w.rotation.x)>1)));assert.equal(physics.dynamic.length,12);
 assert.ok(cars.every(v=>Math.abs(v.group.position.y-physics.ground(v.route.x,v.route.z)-.025)<.02));
 const stopped=cars[0];stopped.route.wait=2;const spin=stopped.wheels[0].rotation.x;fleet.update(.05,1,{x:999,y:0,z:999});assert.equal(stopped.wheels[0].rotation.x,spin);
});

test('every new collision footprint fits the imported avenue and blocks player penetration',()=>{
 const physics=new ImportedCollisionWorld(collision);
 for(let i=0;i<10;i++){
  const v=library.create(i);
  for(const z of [-1,2.5])for(let x=-137;x<=137;x+=2)assert.equal(physics.blocked(x,z,v.w/2+.03,.1,v.height),false,v.variant+': street clearance');
  physics.dynamic=[{x:-90,z:2.5,w:v.w,d:v.d,angle:Math.PI/2}];
  const p={x:-90-v.d/2-1.5,y:.1,z:2.5};assert.ok(physics.move(p,4,0,.32,1.72));assert.ok(p.x<=-90-v.d/2-.30,v.variant+': solid moving car');
 }
});

test('rain adjusts shared paint while headlights keep their authored colour texture',()=>{
 const paints=[...library.paint];assert.ok(paints.length>=10);const dry=paints[0].roughness;library.setWet(1);assert.ok(paints[0].roughness<dry);library.setWet(0);assert.equal(paints[0].roughness,dry);
 const optics=materials.find(m=>/^Optics/.test(m.name));assert.equal(optics.emissiveMap,optics.map);assert.ok(optics.emissiveIntensity<1);
});
