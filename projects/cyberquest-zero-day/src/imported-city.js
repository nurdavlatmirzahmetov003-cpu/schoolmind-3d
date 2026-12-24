import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DISTRICTS,sleepFrame} from './config.js';
import {ImportedCollisionWorld} from './imported-physics.js';
import {box,standard,glow,placard} from './materials.js';
import {BUS_STOPS} from './vehicles.js';

export class ImportedCyberCity {
 constructor(scene){this.scene=scene;this.root=new T.Group();this.root.name='Cyberpunk City / mortalityrexotable / CC BY 4.0';scene.add(this.root);this.imported=true;this.landmarks=[];this.doors=[];this.terminals=[];this.lamps=[];this.facadeMaterials=[];this.wetMaterials=[];this.meshes=[];this.spawn={x:-90,y:.09,z:4.5};this.spawnYaw=-Math.PI/2;this.mapBounds={width:320,depth:180};}
 async build(progress){
  await progress(3,'Cyberpunk City / көшелердің соқтығысу картасы');
  const response=await fetch('./assets/city/city-collision.json');if(!response.ok)throw Error('Қаланың соқтығысу картасы жүктелмеді');this.navigation=await response.json();this.physics=new ImportedCollisionWorld(this.navigation);
  const loader=new GLTFLoader();let current=5,last=0;
  const gltf=await loader.loadAsync('./assets/city/cyberpunk_city.glb',event=>{const now=performance.now();if(event.total&&now-last>120){last=now;current=5+Math.round(event.loaded/event.total*53);progress(current,`Cyberpunk City / модель ${Math.round(event.loaded/event.total*100)}%`).catch(()=>{});}});
  this.model=gltf.scene;
  // The offline preparation already applies the source node orientation,
  // x10 world scale and X/Z centering to vertices and collider data together.
  // Keep the runtime transform at identity to avoid double-scaling colliders.
  this.model.name='Cyberpunk City / Y-up / baked world coordinates';
  this.model.updateMatrixWorld(true);
  this.modelBounds=new T.Box3().setFromObject(this.model);
  const size=this.modelBounds.getSize(new T.Vector3());
  if(![size.x,size.y,size.z].every(Number.isFinite)||size.x<290||size.x>310||size.y<100||size.y>215||size.z<150||size.z>165)throw Error('City GLB bounds do not match its collision map');
  this.root.add(this.model);
  const seen=new Set(),lightMaterials=new Map();this.model.traverse(object=>{if(!object.isMesh)return;object.updateMatrix();object.matrixAutoUpdate=false;object.frustumCulled=true;object.castShadow=false;object.receiveShadow=true;object.geometry.computeBoundingSphere();object.geometry.computeBoundingBox();this.meshes.push(object);const original=object.material;for(const mat of Array.isArray(original)?original:[original]){if(seen.has(mat))continue;seen.add(mat);mat.envMapIntensity=.38;mat.metalness=Math.min(.5,mat.metalness??0);mat.roughness=Math.max(.38,mat.roughness??.5);if(mat.emissiveMap||mat.emissive.getHex()>0){mat.emissiveIntensity=Math.min(.7,mat.emissiveIntensity);mat.userData.cityEmissive=mat.emissiveIntensity;this.facadeMaterials.push(mat);}if(mat.map)mat.map.anisotropy=2;const light=new T.MeshLambertMaterial({name:mat.name+' / efficient',color:mat.color,map:mat.map,emissive:mat.emissive,emissiveMap:mat.emissiveMap,emissiveIntensity:mat.emissiveIntensity,transparent:mat.transparent,opacity:mat.opacity,side:mat.side,alphaTest:mat.alphaTest});lightMaterials.set(mat,light);if(mat.emissiveMap||mat.emissive.getHex()>0)this.facadeMaterials.push(light);}object.userData.fullMaterial=original;object.userData.lightMaterial=Array.isArray(original)?original.map(m=>lightMaterials.get(m)):lightMaterials.get(original);object.material=object.userData.lightMaterial;});
  // A dark foundation below the source mesh closes unmodelled ground at its edges.
  const ground=new T.Mesh(new T.PlaneGeometry(300,158),standard(0x111827,{roughness:.7,metalness:.15}));ground.rotation.x=-Math.PI/2;ground.position.y=.015;ground.receiveShadow=true;ground.name='City safety ground / collider floor at street height';this.root.add(ground);this.groundMesh=ground;this.wetMaterials.push(ground.material);
  await progress(61,'Модельдің көшелеріне жеті зертхананы байланыстыру');
  const positions=[[-120,-1],[-73,-1],[-20,-1],[24,-1],[72,-1],[119,-1],[-69,1]];
  for(const d of DISTRICTS){this.addPortal(d,...positions[d.index]);await progress(62+d.index*1.6,`${d.name} / ғимарат кіреберісі`);}
  this.addTerminal(-96,7.5,'Қалалық қауіпсіздік терминалы');this.addTerminal(48,7.5,'CY-BOT байланыс терминалы');
  BUS_STOPS.splice(0,BUS_STOPS.length,{id:0,x:93,z:7,roadX:93,roadZ:2.5,name:'Cyber City / East'},{id:1,x:-96,z:-7,roadX:-96,roadZ:-1,name:'Cyber City / West'});
  for(const stop of BUS_STOPS){const group=new T.Group();group.position.set(stop.x,0,stop.z);placard(group,'N07 / CYBER CITY',0x7fbaff,4,1.1,0,3.3,0);box(group,.1,3,.1,0,1.5,0,standard(0x25324b));this.root.add(group);}
  for(let x=-135;x<=135;x+=30)for(const z of[-7,7])this.lamps.push(new T.Vector3(x,5,z));
  const route=[[-140,-1],[140,-1],[140,2.5],[-140,2.5]];
  this.traffic={routes:[route],busRoute:[{x:-140,z:-1},{x:-96,z:-1,stop:1},{x:140,z:-1},{x:140,z:2.5},{x:93,z:2.5,stop:0},{x:-140,z:2.5}],busStarts:[4,1],carsPerRoute:10};
  this.spawn=this.physics.safePoint(this.spawn);this.roamPoints=this.navigation.roam;
  this.mapRoads=[{x1:-145,z1:0,x2:145,z2:0},...[-140,-96,-47,0,47,95,143].map(x=>({x1:x,z1:-73,x2:x,z2:73}))];
  this.stats={meshes:this.meshes.length,triangles:this.meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)};
  await progress(75,'Қала текстуралары мен көшелері дайын');return this;
 }
 addPortal(d,x,side){
  // Locate the actual storefront wall, approaching it from the central avenue.
  // A holographic access frame sits just outside; E uses the existing interior.
  let wall=null;
  for(let z=6;z<65;z+=.25){const hits=[-1.1,-.55,0,.55,1.1].filter(dx=>this.physics.blocked(x+dx,z*side,.15,.9,1.1)).length;if(hits>=4){wall=z;break;}}
  if(wall===null)throw Error(`${d.name}: ғимараттың қабырғасы табылмады`);
  const doorZ=(wall-.65)*side,normal=-side,yaw=side<0?0:Math.PI;
  Object.assign(d,{x,z:doorZ+side*12,w:22,d:24,h:35,portalYaw:yaw,door:{x,z:doorZ},approach:{x,z:doorZ+normal*3.6}});
  const group=new T.Group();group.name=d.name+' / entry';group.position.set(x,this.physics.ground(x,doorZ),doorZ);group.rotation.y=yaw;this.root.add(group);
  const accent=glow(d.color,.6),dark=standard(0x101a2d),glass=standard(0x103450,{transparent:true,opacity:.32,emissive:d.color,emissiveIntensity:.12});
  for(const side of[-1,1])box(group,.10,3.1,.14,side*1.35,1.55,0,accent,false);box(group,2.8,.10,.14,0,3.1,0,accent,false);
  const panels=[-1,1].map(side=>box(group,1.24,2.9,.04,side*.64,1.5,0,glass,false));
  placard(group,d.name,d.color,8.2,1.65,0,4.5,.02,d.kk);placard(group,`${String(d.index+1).padStart(2,'0')} / E`,d.color,1.35,.7,0,3.45,.03);
  this.landmarks.push({district:d,group});this.doors.push({district:d,group,panels,open:0,normal});
 }
 addTerminal(x,z,name){const point=this.physics.safePoint({x,z});const mat=glow(0x35c9ee,.5),group=new T.Group();group.position.set(point.x,this.physics.ground(point.x,point.z),point.z);box(group,.7,1.2,.5,0,.6,0,standard(0x15243a));const screen=box(group,.66,.55,.03,0,1.1,.26,mat,false);this.root.add(group);this.terminals.push({...point,name,id:'info',screen});this.physics.box(point.x,point.z,.7,.5,0,1.5,'terminal');}
 update(dt,time,player){for(const door of this.doors){door.npcOpen=Math.max(0,(door.npcOpen??0)-dt);const near=Math.hypot(player.x-door.district.door.x,player.z-door.district.door.z)<4||door.npcOpen>0;door.open+=(Number(near)-door.open)*Math.min(1,dt*4);door.panels.forEach((p,i)=>p.position.x=(i?1:-1)*(.64+door.open*.9));}}
 setQuality(quality){this.quality=quality;for(const mesh of this.meshes)mesh.material=quality==='high'?mesh.userData.fullMaterial:mesh.userData.lightMaterial;}
}
