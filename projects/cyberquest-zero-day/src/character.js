import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {AdaGait} from './ada-gait.js';
import {NativeAdaLocomotion} from './native-ada.js';
export const CHARACTER_CLIPS=['Idle','Walk','Run','Jump','Fall','Land','TurnLeft','TurnRight','Interact'];
const ALIASES={Idle:/idle|stand/i,Walk:/walk/i,Run:/run|sprint/i,Jump:/jump/i,Fall:/fall/i,Land:/land/i,TurnLeft:/turn.*left/i,TurnRight:/turn.*right/i,Interact:/interact/i};

export class CharacterAvatar{
 constructor(root=new T.Group(),{forwardYaw=Math.PI,height=1.72}={}){
  this.root=root;this.root.name='Ada Wong';this.forwardYaw=forwardYaw;this.targetHeight=height;
  this.actions={};this.state='Idle';this.loaded=false;this.quality='medium';this.accumulator=0;this.faces=[];this.hair=[];this.updateCount=0;
 }
 async load(url='./assets/characters/ada_wong_animated.glb',onProgress){
  const gltf=await new GLTFLoader().loadAsync(url,onProgress);return this.install(gltf);
 }
 install(gltf){
  if(this.loaded)throw Error('Character is already installed');
  this.asset=gltf.scene;this.nativeAda=this.asset.userData?.cyberquest?.kind==='native-ada';if(this.nativeAda)this.forwardYaw=this.asset.userData.cyberquest.forwardYaw;
  this.asset.rotation.y+=this.forwardYaw;this.asset.updateMatrixWorld(true);
  this.asset.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
  const bounds=new T.Box3().setFromObject(this.asset),size=bounds.getSize(new T.Vector3());
  if(![size.x,size.y,size.z].every(Number.isFinite)||size.y<=0)throw Error('Character has invalid bounds');
  const scale=this.targetHeight/size.y,center=bounds.getCenter(new T.Vector3());
  this.asset.scale.multiplyScalar(scale);this.asset.position.add(new T.Vector3(-center.x,-bounds.min.y,-center.z).multiplyScalar(scale));
  this.root.add(this.asset);this.asset.updateMatrixWorld(true);
  let triangles=0,draws=0,skins=0;
  this.asset.traverse(o=>{
   if(o.isMesh){draws++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;skins+=Number(!!o.isSkinnedMesh);
    o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
    if(o.morphTargetInfluences?.length)this.faces.push(o);
    for(const m of(Array.isArray(o.material)?o.material:[o.material])){if(m.map)m.map.anisotropy=2;m.envMapIntensity=.32;}
   }
   if(o.isBone&&o.name.startsWith('HairJoint')&&this.hair.length<10)this.hair.push({bone:o,rest:o.quaternion.clone()});
  });
  const clips=gltf.animations??[];this.mixer=clips.length?new T.AnimationMixer(this.asset):null;
  for(const clip of clips){const name=CHARACTER_CLIPS.find(n=>clip.name===n)??CHARACTER_CLIPS.find(n=>ALIASES[n].test(clip.name));if(!name||this.actions[name])continue;
   const action=this.mixer.clipAction(clip);if(['Jump','Land','Interact'].includes(name)){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;}this.actions[name]=action;
  }
  this.activeAction=this.actions.Idle??null;this.activeAction?.play();this.loaded=true;
  this.stats={triangles,draws,clips:clips.length,height:this.targetHeight,skins,animationMode:clips.length?'clips':'static',clipNames:clips.map(c=>c.name)};
  this.mixer?.update(0);
  if(this.nativeAda){
   this.mixer?.stopAllAction();this.mixer=null;this.actions={};
   this.gait=new NativeAdaLocomotion(this.root,this.asset);this.gait.update(1/60,0,'Idle');
   const neutral=new T.Box3().setFromObject(this.asset,true),fit=this.targetHeight/neutral.getSize(new T.Vector3()).y;
   this.gait.restore();this.asset.scale.multiplyScalar(fit);this.asset.position.multiplyScalar(fit);this.asset.updateMatrixWorld(true);
   this.gait=new NativeAdaLocomotion(this.root,this.asset);this.gait.update(1/60,0,'Idle');
   for(const mesh of this.gait.meshes)mesh.computeBoundingBox();
   this.stats.animationMode='native rig / retargeted locomotion';this.stats.bones=this.gait.bones.length;this.stats.rootMotionSuppressed=true;this.stats.sourceFile='ada_wong_animated.glb';this.stats.motionSource=this.gait.clipSource;this.stats.locomotionClips=['Idle_Loop','Walk_Loop','Sprint_Loop'];this.createName();
  }
  if(!skins&&!clips.length){this.gait=new AdaGait(this.root,this.asset,this.forwardYaw);this.asset=this.gait.group;this.stats.skins=this.gait.meshes.length;this.stats.animationMode='retargeted IK';this.stats.motionSource=this.gait.clipSource;this.stats.locomotionClips=['Idle_Loop','Walk_Loop','Sprint_Loop'];this.stats.bones=this.gait.bones.length;this.createName();}
  return this;
 }
 setState(name,speed=0){
  if(!this.loaded)return;const previousState=this.state;this.state=name;if(this.gait)this.gait.speed=speed;
  // Existing clips remain supported; the downloaded character uses its fitted runtime rig.
  const next=this.actions[name]??(name==='Run'?this.actions.Walk:null)??this.actions.Idle;
  if(!next)return;
  if(this.activeAction!==next){const previous=this.activeAction;next.reset();
   if(previous&&['Walk','Run'].includes(previousState)&&['Walk','Run'].includes(name))next.time=(previous.time/previous.getClip().duration%1)*next.getClip().duration;
   next.setEffectiveTimeScale(1).setEffectiveWeight(1).play();if(previous)next.crossFadeFrom(previous,.18,false);this.activeAction=next;
  }
  if(name==='Walk')next.setEffectiveTimeScale(Math.max(.6,Math.min(1.5,speed/2.6)));
  else if(name==='Run')next.setEffectiveTimeScale(Math.max(.8,Math.min(1.3,speed/6.1)));
  else next.setEffectiveTimeScale(1);
 }
 update(dt,time){
  this.syncName();if(!this.loaded||dt<=0||(!this.mixer&&!this.gait))return;
  // Constrain world-space feet on every controller frame, including low quality.
  if(this.gait){this.updateCount++;if(!this.motionDriven)this.gait.setMotion(this.gait.speed*dt,this.gait.speed,!['Jump','Fall'].includes(this.state),this.state==='Jump'?2:-2,null);this.gait.update(dt,time,this.state);return;}
  this.accumulator+=dt;const interval=this.quality==='low'?1/30:1/60;if(this.accumulator<interval-.0001)return;
  const step=this.accumulator;this.accumulator=0;this.updateCount++;
  this.mixer.update(step);
  // Keep the original rigged avatar's secondary motion available for old saves.
  for(let i=0;i<this.hair.length;i++){const h=this.hair[i];h.bone.quaternion.copy(h.rest);h.bone.rotateX(Math.sin(time*3.2+i*.4)*.022);h.bone.rotateZ(Math.sin(time*2+i*.6)*.014);}
 }
 setMotion(distance,speed,grounded,vertical,physics){if(this.gait){this.motionDriven=true;this.gait.setMotion(distance,speed,grounded,vertical,physics);}}
 createName(){
  if(typeof document==='undefined'||!document.createElement)return;const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d');if(!ctx)return;
  ctx.clearRect(0,0,512,96);ctx.fillStyle='rgba(7,16,30,.80)';ctx.fillRect(8,6,496,84);ctx.fillStyle='#e7f7ff';ctx.font='bold 58px Segoe UI';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Ada Wong',256,50);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;this.nameLabel=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,toneMapped:false}));this.nameLabel.name='Ada Wong / name';this.nameLabel.scale.set(.92,.1725,1);
 }
 syncName(){if(!this.nameLabel||!this.root.parent)return;if(this.nameLabel.parent!==this.root.parent)this.root.parent.add(this.nameLabel);this.root.getWorldPosition(this.nameLabel.position);this.nameLabel.position.y+=this.targetHeight+.18;this.nameLabel.visible=this.root.visible;}
 setQuality(value){this.quality=value;}
}
