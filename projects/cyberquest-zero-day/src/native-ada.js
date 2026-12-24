import * as T from 'three';
import {AdaGait} from './ada-gait.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const NAMES={Hips:'Hip_04',Spine:'Spine_1_08',Chest:'Spine_2_09',Neck:'Neck_0_010',Head:'Head_012',LeftThigh:'L_Thigh_0113',LeftShin:'L_Shin_0114',LeftFoot:'L_Foot_0115',LeftToe:'L_Toe_0116',LeftArm:'L_UpperArm_035',LeftForearm:'L_Forearm_038',LeftHand:'L_Hand_039',RightThigh:'R_Thigh_0174',RightShin:'R_Shin_0175',RightFoot:'R_Foot_0176',RightToe:'R_Toe_0177',RightArm:'R_UpperArm_072',RightForearm:'R_Forearm_077',RightHand:'R_Hand_078'};
const frame=direction=>{const y=direction.clone().normalize(),z=V(0,0,1).addScaledVector(y,-y.z).normalize(),x=y.clone().cross(z);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));};
// Source body-frame bases for the CC0 motion data, before its bind-frame removal.
const BODY_BASES=[[.1338,.0345],[.2643,.0107],[.1728,-.0056],[.0811,.0156]].map(([y,z])=>new T.Quaternion().setFromAxisAngle(V(1,0,0),Math.atan2(z,y)));

// A small invisible IK driver animates the supplied 282-bone skin. Native
// geometry, weights, bind matrices, fingers and clothing bones are never rebuilt.
export class NativeAdaLocomotion{
 constructor(root,asset){
  this.root=root;this.asset=asset;this.meshes=[];asset.traverse(o=>{if(o.isSkinnedMesh)this.meshes.push(o);});
  if(!this.meshes.length)throw Error('Animated Ada has no skinned meshes');
  this.skeletons=[...new Set(this.meshes.map(m=>m.skeleton))];this.skeleton=this.skeletons[0];this.bones=this.skeleton.bones;
  this.joints=Object.fromEntries(Object.entries(NAMES).map(([key,name])=>{const bone=asset.getObjectByName(name);if(!bone?.isBone)throw Error('Ada rig is missing '+name);return[key,bone];}));
  this.saved=this.bones.map(b=>({bone:b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
  root.updateMatrixWorld(true);for(const s of this.skeletons)s.update();const inverse=root.matrixWorld.clone().invert(),headingInverse=root.getWorldQuaternion(new T.Quaternion()).invert();
  this.restQ=Object.fromEntries(Object.entries(this.joints).map(([k,b])=>[k,headingInverse.clone().multiply(b.getWorldQuaternion(new T.Quaternion()))]));
  const points=Object.fromEntries(Object.entries(this.joints).map(([k,b])=>[k,b.getWorldPosition(V()).applyMatrix4(inverse)]));
  const driver=Object.create(AdaGait.prototype);this.driver=driver;Object.assign(driver,{root,group:new T.Group(),bones:[],joints:{},rest:{},phase:0,blend:0,speed:0,distance:0,grounded:true,vertical:0,run:0,anchors:[null,null],wasStance:[false,false],lastWorld:null,physics:null,contact:[false,false],legs:[],meshes:[]});
  driver.group.name='Ada / native rig IK driver';root.add(driver.group);
  const add=(name,parent)=>{const bone=new T.Bone(),point=points[name];bone.name='AdaDriver_'+name;driver.rest[name]=point.clone();bone.position.copy(point).sub(parent?points[parent]:V());(parent?driver.joints[parent]:driver.group).add(bone);driver.bones.push(bone);driver.joints[name]=bone;};
  add('Hips',null);add('Spine','Hips');add('Chest','Spine');add('Neck','Chest');add('Head','Neck');
  for(const side of ['Left','Right']){
   add(side+'Thigh','Hips');add(side+'Shin',side+'Thigh');add(side+'Foot',side+'Shin');add(side+'Toe',side+'Foot');add(side+'Arm','Chest');add(side+'Forearm',side+'Arm');add(side+'Hand',side+'Forearm');
   const hip=points[side+'Thigh'].clone(),knee=points[side+'Shin'].clone(),ankle=points[side+'Foot'].clone();
   driver.legs.push({side,hip,knee,ankle,l1:hip.distanceTo(knee),l2:knee.distanceTo(ankle),v1:knee.clone().sub(hip).normalize(),v2:ankle.clone().sub(knee).normalize(),sole:[]});
  }
  for(const leg of driver.legs){
   const foot=this.joints[leg.side+'Foot'],footBones=new Set();foot.traverse(b=>{if(b.isBone)footBones.add(b);});const bins=new Map();
   for(const mesh of this.meshes){const p=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;
    for(let i=0;i<p.count;i++){let weight=0;for(let k=0;k<4;k++)if(footBones.has(mesh.skeleton.bones[si.array[i*4+k]]))weight+=sw.array[i*4+k];if(weight<.8)continue;
     const point=new T.Vector3().fromBufferAttribute(p,i);mesh.applyBoneTransform(i,point);point.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);if(point.y>leg.ankle.y+.18)continue;
     point.sub(leg.ankle);const key=Math.round(point.x/.006)+':'+Math.round(point.z/.006);if(!bins.has(key)||point.y<bins.get(key).y)bins.set(key,{x:point.x,y:point.y,z:point.z});
    }
   }leg.sole=[...bins.values()];if(leg.sole.length<5)throw Error('Cannot fit '+leg.side+' boot sole');
  }
  const groundAnkles=driver.legs.map(l=>-Math.min(...l.sole.map(p=>p.y))),legLength=driver.legs.reduce((n,l)=>n+l.l1+l.l2,0)/2,pelvisOffset=points.Hips.y-(points.LeftThigh.y+points.RightThigh.y)/2;
  // Leave knee flexion for the native boot heels and sprint stance. A nearly
  // straight neutral leg otherwise forces a sudden pelvis drop at toe-off.
  const neutralHip=legLength+(groundAnkles[0]+groundAnkles[1])/2+pelvisOffset-.07,offset=V(-points.Hips.x,neutralHip-points.Hips.y,-points.Hips.z);
  for(const p of Object.values(driver.rest))p.add(offset);driver.joints.Hips.position.copy(driver.rest.Hips);
  for(const leg of driver.legs){leg.hip.add(offset);leg.knee.add(offset);leg.ankle.add(offset);}
  driver.group.updateWorldMatrix(true,true);driver.skeleton=new T.Skeleton(driver.bones);driver.prepareRetarget();
  const children={Hips:'Spine',Spine:'Chest',Chest:'Neck',Neck:'Head'};
  for(let i=0;i<4;i++){const r=driver.retarget[i];r.inverse=frame(driver.rest[children[r.name]].clone().sub(driver.rest[r.name])).invert();}
  const sample=AdaGait.prototype.sample;driver.sample=function(key,phase){const pose=sample.call(this,key,phase);for(let i=0;i<4;i++)pose.q[i].multiply(BODY_BASES[i]);return pose;};
  driver.legs.forEach((leg,k)=>leg.ankle.set(leg.hip.x,groundAnkles[k],0));
  this.walkSpeed=1.55;this.clipSource='Native Ada Wong skeleton / Quaternius CC0 locomotion';this.legs=driver.legs;
 }
 get phase(){return this.driver.phase;}get blend(){return this.driver.blend;}get run(){return this.driver.run;}get contact(){return this.driver.contact;}get anchors(){return this.driver.anchors;}get transitions(){return this.driver.transitions;}
 get speed(){return this.driver.speed;}set speed(v){this.driver.speed=v;}
 setMotion(...args){this.driver.setMotion(...args);}
 restore(){for(const {bone,p,q,s}of this.saved){bone.position.copy(p);bone.quaternion.copy(q);bone.scale.copy(s);}this.driver.group.removeFromParent();this.root.updateMatrixWorld(true);for(const skeleton of this.skeletons)skeleton.update();}
 update(dt,time,state){
  this.driver.update(dt,time,state);const hip=this.joints.Hips,point=this.driver.joints.Hips.getWorldPosition(V());hip.position.copy(hip.parent.worldToLocal(point));hip.updateWorldMatrix(false,true);
  for(const item of this.driver.retarget){const bone=this.joints[item.name],world=this.driver.joints[item.name].getWorldQuaternion(new T.Quaternion()).multiply(this.restQ[item.name]);const parent=bone.parent.getWorldQuaternion(new T.Quaternion());bone.quaternion.copy(parent.invert().multiply(world));bone.updateWorldMatrix(false,true);}
  this.asset.updateWorldMatrix(true,true);for(const skeleton of this.skeletons)skeleton.update();
 }
}

