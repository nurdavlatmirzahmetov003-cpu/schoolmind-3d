import * as T from 'three';
import MOTION from './ada-motion-data.js';
import HANDS from './ada-rig-map.js';
const clamp=T.MathUtils.clamp;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const V=(x,y,z)=>new T.Vector3(x,y,z);

// Character-only runtime skinning. The downloaded GLB, UVs and materials stay
// intact. Anatomical joints are fitted to this model's authored standing pose.
export class AdaGait{
 constructor(root,source,forwardYaw=0){
  this.root=root;this.group=new T.Group();this.group.name='Ada Wong / humanoid rig';this.group.rotation.y=forwardYaw;
  this.bones=[];this.joints={};this.rest={};this.phase=0;this.blend=0;this.speed=0;this.distance=0;this.grounded=true;this.vertical=0;this.run=0;
  this.anchors=[null,null];this.wasStance=[false,false];this.lastWorld=null;this.physics=null;this.contact=[false,false];
  const add=(name,parent,point)=>{const b=new T.Bone();b.name='Ada_'+name;this.joints[name]=b;this.rest[name]=point.clone();
   const parentPoint=parent?this.rest[parent]:V(0,0,0);b.position.copy(point).sub(parentPoint);(parent?this.joints[parent]:this.group).add(b);this.bones.push(b);return b;};
  add('Hips',null,V(.055,.95,0));add('Spine','Hips',V(.045,1.12,.012));add('Chest','Spine',V(.005,1.35,.02));
  add('Neck','Chest',V(-.04,1.49,-.02));add('Head','Neck',V(-.07,1.58,-.025));
  this.legs=[];
  for(const [side,hip,knee,ankle,shoulder,elbow,wrist] of [
   ['Left',V(.13,.93,0),V(.158,.50,-.04),V(.222,.105,-.078),V(.135,1.39,-.025),V(.15,1.12,-.035),V(.18,.93,.03)],
   ['Right',V(-.025,.93,0),V(-.105,.50,-.04),V(-.103,.105,-.078),V(-.155,1.39,.018),V(-.205,1.12,.008),V(-.235,.92,.012)]
  ]){
   add(side+'Thigh','Hips',hip);add(side+'Shin',side+'Thigh',knee);add(side+'Foot',side+'Shin',ankle);
   add(side+'Toe',side+'Foot',ankle.clone().add(V(0,-.065,.13)));
   add(side+'Arm','Chest',shoulder);add(side+'Forearm',side+'Arm',elbow);add(side+'Hand',side+'Forearm',wrist);
   this.legs.push({side,hip,knee,ankle,l1:hip.distanceTo(knee),l2:knee.distanceTo(ankle),v1:knee.clone().sub(hip).normalize(),v2:ankle.clone().sub(knee).normalize()});
  }
  root.updateWorldMatrix(true,true);source.updateWorldMatrix(true,true);
  const rootInverse=root.matrixWorld.clone().invert(),undoYaw=new T.Matrix4().makeRotationY(-forwardYaw),meshes=[];
  source.traverse(o=>{if(o.isMesh)meshes.push(o);});
  const geometries=meshes.map(o=>o.geometry.clone().applyMatrix4(undoYaw.clone().multiply(rootInverse).multiply(o.matrixWorld)));
  root.remove(source);root.add(this.group);this.group.updateWorldMatrix(true,true);this.skeleton=new T.Skeleton(this.bones);
  this.meshes=meshes.map((o,i)=>{const geometry=geometries[i];this.weights(geometry);const mesh=new T.SkinnedMesh(geometry,o.material);mesh.name='Ada Wong';mesh.frustumCulled=false;mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;
   this.group.add(mesh);mesh.bind(this.skeleton);return mesh;});
  this.group.updateWorldMatrix(true,true);this.skeleton.update();this.prepareSoles();this.prepareRetarget();
 }
 prepareSoles(){
  for(const leg of this.legs){const id=this.bones.indexOf(this.joints[leg.side+'Foot']),bins=new Map();
   for(const mesh of this.meshes){const p=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;
    for(let i=0;i<p.count;i++){if(p.getY(i)>.19)continue;let weight=0;for(let k=0;k<4;k++)if(si.array[i*4+k]===id)weight+=sw.array[i*4+k];if(weight<.95)continue;
     const y=p.getY(i)-leg.ankle.y,z=p.getZ(i)-leg.ankle.z,key=Math.round(z/.004);if(!bins.has(key)||y<bins.get(key).y)bins.set(key,{x:p.getX(i)-leg.ankle.x,y,z});
    }
   }leg.sole=[...bins.values()];
  }
 }
 ankleHeight(leg,pitch){let min=Infinity;for(const p of leg.sole)min=Math.min(min,p.y*Math.cos(pitch)-p.z*Math.sin(pitch));return Number.isFinite(min)?-min:leg.ankle.y;}
 weights(geometry){
  const pos=geometry.attributes.position,ids=new Uint16Array(pos.count*4),values=new Float32Array(pos.count*4),index=Object.fromEntries(this.bones.map((b,i)=>[b.name.slice(4),i]));
  const assign=(w,name,value)=>{if(value>0)w[name]=(w[name]??0)+value;};
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),w={};
   if(y<.96){
    const pelvis=smooth(.80,.96,y),left=smooth(.015,.075,x),shin=1-smooth(.44,.57,y),foot=1-smooth(.12,.21,y);
    assign(w,'Hips',pelvis);
    for(const [side,sideWeight]of[['Left',left],['Right',1-left]]){
     const amount=(1-pelvis)*sideWeight;assign(w,side+'Thigh',amount*(1-shin));assign(w,side+'Shin',amount*shin*(1-foot));assign(w,side+'Foot',amount*shin*foot);
    }
   }else{
    const levels=[['Hips',.96],['Spine',1.14],['Chest',1.37],['Neck',1.51],['Head',1.59]];
    let found=false;for(let k=0;k<levels.length-1;k++)if(y<levels[k+1][1]){const t=smooth(levels[k][1],levels[k+1][1],y);assign(w,levels[k][0],1-t);assign(w,levels[k+1][0],t);found=true;break;}
    if(!found)assign(w,'Head',1);
   }
   const side=x>.05?'Left':'Right',edge=side==='Left'?x-.14:-x-.175;
   const arm=smooth(-.015,.025,edge)*smooth(.83,.93,y)*(1-smooth(1.39,1.48,y));
   if(arm>0){for(const key in w)w[key]*=1-arm;const lower=1-smooth(1.06,1.20,y),hand=1-smooth(.92,1.01,y);
    assign(w,side+'Arm',arm*(1-lower));assign(w,side+'Forearm',arm*lower*(1-hand));assign(w,side+'Hand',arm*lower*hand);
   }
   const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((n,p)=>n+p[1],0)||1;
   for(let k=0;k<top.length;k++){ids[i*4+k]=index[top[k][0]];values[i*4+k]=top[k][1]/sum;}
  }
  // These disconnected skin islands are the full hands, including fingertips
  // below the hip. Height-only weights incorrectly pinned fingers to the legs.
  for(const [side,vertices]of Object.entries(HANDS))for(const vertex of vertices){for(let k=0;k<4;k++){ids[vertex*4+k]=k?0:index[side+'Hand'];values[vertex*4+k]=k?0:1;}}
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(values,4));
 }
 prepareRetarget(){
  const frame=dir=>{const y=dir.clone().normalize(),z=V(0,0,1).addScaledVector(y,-y.z).normalize(),x=y.clone().cross(z);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));};
  const children={Hips:'Spine',Spine:'Chest',Chest:'Neck',Neck:'Head'};
  for(const leg of this.legs){const s=leg.side;Object.assign(children,{[s+'Thigh']:s+'Shin',[s+'Shin']:s+'Foot',[s+'Foot']:s+'Toe',[s+'Arm']:s+'Forearm',[s+'Forearm']:s+'Hand'});leg.offset=V(0,0,0);leg.locked=false;leg.contactBlend=0;}
  this.retarget=MOTION.bones.map(name=>({name,bone:this.joints[name],inverse:!['Hips', 'Spine', 'Chest', 'Neck'].includes(name)&&children[name]?frame(this.rest[children[name]].clone().sub(this.rest[name])).invert():null}));
  this.walkSpeed=1.55;this.idleTime=0;this.moving=false;this.hipCorrection=0;this.lastHeading=null;this.distance=0;
  this.clipSource=MOTION.source;this.transitions={walk:0,run:0,idle:1};
 }
 setMotion(distance,speed,grounded,vertical,physics){this.distance+=Math.max(0,distance);this.speed=Math.max(0,speed);this.grounded=grounded;this.vertical=vertical;this.physics=physics;}
 sample(key,phase){
  const clip=MOTION.clips[key],p=(phase%1+1)%1*(clip.frames.length-1),i=Math.floor(p),t=p-i,a=clip.frames[i],b=clip.frames[i+1]??clip.frames[0];
  return{hips:a.hips.map((v,k)=>mix(v,b.hips[k],t)),feet:a.feet.map((v,k)=>mix(v,b.feet[k],t)),q:this.retarget.map((_,k)=>new T.Quaternion().fromArray(a.q,k*4).slerp(new T.Quaternion().fromArray(b.q,k*4),t))};
 }
 setWorldQuaternion(bone,q){const parent=bone.parent.getWorldQuaternion(new T.Quaternion());bone.quaternion.copy(parent.invert().multiply(q));bone.updateWorldMatrix(false,true);}
 soleOffset(leg,q){let lowest=Infinity,offset=V(0,0,0);for(const p of leg.sole){const v=V(p.x??0,p.y,p.z).applyQuaternion(q);if(v.y<lowest){lowest=v.y;offset=v;}}return offset;}
 solve(leg,target,footQ,pole){
  const upper=this.joints[leg.side+'Thigh'],lower=this.joints[leg.side+'Shin'],foot=this.joints[leg.side+'Foot'];
  const hip=upper.getWorldPosition(new T.Vector3()),axis=target.clone().sub(hip),margin=(leg.locked||leg.stopped)?.0002:.025;
  const length=clamp(axis.length(),.08,leg.l1+leg.l2-margin);axis.normalize();target=hip.clone().addScaledVector(axis,length);
  // Keep the knee pole anatomical. A pole inferred from the old pose can cross
  // the hip/ankle axis during a transition and flip a knee backwards.
  const forward=V(0,0,1).transformDirection(this.group.matrixWorld);let bend=forward.clone().addScaledVector(axis,-forward.dot(axis)).normalize();
  const along=(leg.l1**2-leg.l2**2+length**2)/(2*length),height=Math.sqrt(Math.max(0,leg.l1**2-along**2)),knee=hip.clone().addScaledVector(axis,along).addScaledVector(bend,height);
  const heading=this.group.getWorldQuaternion(new T.Quaternion()),inverseHeading=heading.clone().invert();
  const thighDirection=knee.clone().sub(hip).normalize().applyQuaternion(inverseHeading);
  this.setWorldQuaternion(upper,heading.clone().multiply(new T.Quaternion().setFromUnitVectors(leg.v1,thighDirection)));
  const shin=lower.getWorldPosition(new T.Vector3()),shinDirection=target.clone().sub(shin).normalize().applyQuaternion(inverseHeading);
  this.setWorldQuaternion(lower,heading.clone().multiply(new T.Quaternion().setFromUnitVectors(leg.v2,shinDirection)));this.setWorldQuaternion(foot,footQ);
 }
 update(dt,time,state){
  if(dt<=0)return;
  const active=this.grounded&&this.speed>.06,f=1-Math.exp(-10*dt),runTarget=smooth(this.walkSpeed*1.2,4.4,this.speed);
  this.blend=mix(this.blend,this.grounded?smooth(.06,this.walkSpeed*.65,this.speed):0,f);this.run=mix(this.run,runTarget,1-Math.exp(-7*dt));
  // A full cycle contains two steps. Match world travel to the fitted step length,
  // rather than doubling the gait frequency or stretching a leg to catch the root.
  const stride=mix(1.23,3.25,this.run);if(active)this.phase=(this.phase+this.distance/stride)%1;this.distance=0;this.idleTime+=dt;
  this.transitions={walk:this.blend*(1-this.run),run:this.blend*this.run,idle:1-this.blend};
  this.group.updateWorldMatrix(true,true);const current=this.group.getWorldPosition(new T.Vector3()),heading=this.group.getWorldQuaternion(new T.Quaternion());
  const headingStep=this.lastHeading?heading.angleTo(this.lastHeading):0;
  const reset=!this.lastWorld||current.distanceTo(this.lastWorld)>1||headingStep>.65;
  if(reset){this.anchors=[null,null];this.wasStance=[false,false];for(const leg of this.legs){leg.locked=false;leg.stopped=null;leg.offset.set(0,0,0);leg.lastFoot=null;leg.lastFootQ=null;leg.plantHeading=null;leg.turnReleased=false;}}
  this.lastWorld=current.clone();this.lastHeading=heading.clone();
  const walk=this.sample('walk',this.phase),run=this.sample('run',this.phase),idle=this.sample('idle',this.idleTime/MOTION.clips.idle.duration);
  const pose={hips:walk.hips.map((v,i)=>mix(idle.hips[i],mix(v,run.hips[i],this.run),this.blend)),feet:walk.feet.map((v,i)=>mix(v,run.feet[i],this.run)),q:walk.q.map((q,i)=>idle.q[i].clone().slerp(q.clone().slerp(run.q[i],this.run),this.blend))};
  const hips=this.joints.Hips;hips.position.copy(this.rest.Hips);hips.position.x+=pose.hips[0]*.55;hips.position.y+=(pose.hips[1]-.9167)*mix(.80,.55,this.run);hips.position.z+=(pose.hips[2]+.05)*.35;
  for(let i=0;i<this.retarget.length;i++){
   const {name,bone,inverse}=this.retarget[i];
   if(name.endsWith('Toe')||name.endsWith('Hand')){bone.quaternion.identity();bone.updateWorldMatrix(false,true);continue;}
   const q=inverse?new T.Quaternion().setFromUnitVectors(V(0,1,0).applyQuaternion(inverse.clone().invert()),V(0,1,0).applyQuaternion(pose.q[i])):pose.q[i].clone();if(!inverse)q.slerp(new T.Quaternion(),name==='Head'?.8:mix(0,.35,this.run));this.setWorldQuaternion(bone,heading.clone().multiply(q));
  }
  const targets=[];
  for(let k=0;k<2;k++){
   const leg=this.legs[k],foot=this.joints[leg.side+'Foot'],raw=foot.getWorldPosition(new T.Vector3()),pole=this.joints[leg.side+'Shin'].getWorldPosition(new T.Vector3());
   let footQ=foot.getWorldQuaternion(new T.Quaternion());
   // Idle keeps the last feet on the pavement, and gently settles the swing foot.
   // Blending the whole leg back to the authored stance made the previous stop slide.
   if(!active&&this.grounded){if(!leg.stopped)leg.stopped=(leg.lastFoot??raw).clone();if(headingStep>.015)leg.stopped.lerp(raw,1-Math.exp(-18*dt));leg.locked=false;footQ.slerp(heading,1-this.blend);}
   else leg.stopped=null;
   if(leg.lastFootQ&&this.grounded)footQ=leg.lastFootQ.clone().slerp(footQ,1-Math.exp(-26*dt));leg.lastFootQ=footQ.clone();
   const sole=this.soleOffset(leg,footQ);let floor=this.physics?.support?.(raw.x,raw.z,current.y)??current.y;
   const threshold=leg.locked?.030:.018,u=(this.phase+k*.5)%1;
   const stanceWindow=mix(.53,.20,this.run);
   if(u>=stanceWindow||leg.previousU!==undefined&&u<leg.previousU)leg.turnReleased=false;
   if(leg.locked&&leg.plantHeading&&heading.angleTo(leg.plantHeading)>.24)leg.turnReleased=true;
   // Replant during a pivot instead of twisting around the old world anchor.
   const stance=active&&!leg.turnReleased&&u<stanceWindow&&pose.feet[k]<threshold;leg.previousU=u;
   let target=raw.clone();
   if(stance){
    if(!leg.locked){this.anchors[k]=(leg.lastFoot??raw).clone();leg.contactBlend=0;leg.plantHeading=heading.clone();}
    leg.contactBlend=Math.min(1,leg.contactBlend+dt/.055);const anchor=this.anchors[k];
    target.x=mix(raw.x,anchor.x,leg.contactBlend);target.z=mix(raw.z,anchor.z,leg.contactBlend);
    floor=this.physics?.support?.(target.x,target.z,current.y)??current.y;
    target.y=mix(Math.max(raw.y,floor-sole.y),floor-sole.y,leg.contactBlend);leg.offset.copy(target).sub(raw);
   }else if(leg.stopped){target.x=leg.stopped.x;target.z=leg.stopped.z;floor=this.physics?.support?.(target.x,target.z,current.y)??current.y;target.y=Math.max(floor-sole.y,mix(leg.lastFoot?.y??raw.y,floor-sole.y,1-Math.exp(-18*dt)));}
   else{leg.offset.multiplyScalar(Math.exp(-18*dt));target.add(leg.offset);if(leg.lastFoot)target.lerpVectors(leg.lastFoot,target,1-Math.exp(-32*dt));
    if(leg.turnReleased){const local=this.group.worldToLocal(target.clone());local.x=k===0?Math.max(this.rest.Hips.x+.03,local.x):Math.min(this.rest.Hips.x-.03,local.x);target.copy(local.applyMatrix4(this.group.matrixWorld));}
    target.y=Math.max(target.y,floor-sole.y);this.anchors[k]=null;}
   if(!this.grounded){leg.stopped=null;leg.locked=false;this.anchors[k]=null;const local=leg.ankle.clone();local.x=mix(local.x,leg.hip.x,.8);local.z+=(k?-.10:.12);local.y+=this.vertical>0?.18:.08;target=local.applyMatrix4(this.group.matrixWorld);footQ=heading.clone();}
   leg.locked=stance;this.wasStance[k]=stance;this.contact[k]=stance&&leg.contactBlend>.99;targets.push({leg,target,footQ,pole});
  }
  // Lower the pelvis only as far as the planted legs require. This prevents both
  // locked knees and unreachable foot anchors, without changing capsule physics.
  let correction=0;
  if(this.grounded)for(const {leg,target}of targets){if(!leg.locked&&!leg.stopped)continue;const hip=this.joints[leg.side+'Thigh'].getWorldPosition(new T.Vector3()),dx=hip.x-target.x,dz=hip.z-target.z,reach=leg.l1+leg.l2-.008;const available=Math.sqrt(Math.max(.05,reach*reach-dx*dx-dz*dz));correction=Math.min(correction,target.y+available-hip.y);}
  correction=clamp(correction,-.16,0);this.hipCorrection=correction<this.hipCorrection?correction:mix(this.hipCorrection,correction,1-Math.exp(-12*dt));hips.position.y+=this.hipCorrection;this.group.updateWorldMatrix(true,true);
  for(const {leg,target,footQ,pole}of targets){this.solve(leg,target,footQ,pole);leg.lastFoot=this.joints[leg.side+'Foot'].getWorldPosition(new T.Vector3());}
  this.moving=active;this.group.updateWorldMatrix(true,true);this.skeleton.update();
 }
}
