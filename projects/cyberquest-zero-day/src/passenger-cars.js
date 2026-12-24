import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// One local load, ten templates. Clones share geometry, textures and materials.
export class PassengerCarLibrary {
 static async load(){
  const [gltf,response]=await Promise.all([
   new GLTFLoader().loadAsync('./assets/vehicles/passenger-cars.glb'),
   fetch('./assets/vehicles/passenger-cars.json')
  ]);
  if(!response.ok)throw Error('Көлік жинағының сипаттамасы жүктелмеді');
  return new PassengerCarLibrary(gltf.scene,await response.json());
 }
 constructor(scene,manifest){
  this.manifest=manifest;this.templates=[];this.paint=new Set();
  const configured=new Set();
  for(const info of manifest.variants){
   const template=scene.getObjectByName(info.node);
   if(!template)throw Error('Көлік моделі табылмады: '+info.id);
   template.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.castShadow=false;mesh.receiveShadow=true;mesh.frustumCulled=true;
    mesh.geometry.computeBoundingSphere();
    for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
     if(configured.has(mat))continue;configured.add(mat);
     mat.envMapIntensity=.5;
     if(mat.map)mat.map.anisotropy=2;
     if(/^Optics/i.test(mat.name)){
      mat.emissive.setHex(0xffffff);mat.emissiveMap=mat.map;mat.emissiveIntensity=.28;mat.roughness=.3;
     }else if(/^Body/i.test(mat.name)){
      mat.metalness=Math.min(mat.metalness,.65);mat.roughness=Math.max(.4,mat.roughness);
      mat.userData.dryRoughness=mat.roughness;this.paint.add(mat);
     }else if(/^Glass/i.test(mat.name)){
      mat.roughness=.18;mat.depthWrite=false;mat.opacity=Math.max(.48,Math.min(.82,mat.opacity));
     }else mat.roughness=Math.max(.7,mat.roughness);
    }
   });
   this.templates.push({template,info});
  }
  if(this.templates.length!==10)throw Error('Көлік жинағында 10 модель болуы керек');
 }
 create(index){
  const {template,info}=this.templates[index%this.templates.length];
  const group=template.clone(true),wheels=[];
  group.name='Traffic / '+info.id;
  group.traverse(node=>{if(node.userData.wheel)wheels.push(node);});
  if(wheels.length!==4)throw Error(info.id+': дөңгелектер толық емес');
  return {group,wheels,variant:info.id,imported:true,bus:false,
   w:info.width+.08,d:info.length+.10,height:info.height,rideHeight:.025,wheelDistance:0};
 }
 animate(vehicle,distance){
  vehicle.wheelDistance=(vehicle.wheelDistance+distance)%10000;
  for(const wheel of vehicle.wheels)wheel.rotation.x=vehicle.wheelDistance/wheel.userData.radius;
 }
 setWet(wet){for(const mat of this.paint)mat.roughness=mat.userData.dryRoughness-Math.max(0,Math.min(1,wet))*.12;}
}
