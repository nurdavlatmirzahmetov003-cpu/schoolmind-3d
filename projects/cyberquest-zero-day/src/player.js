import * as T from 'three';
import {CharacterAvatar} from './character.js';
import {CharacterMotor} from './movement.js';
import {ThirdPersonCamera,angleDelta,MIN_CAMERA_DISTANCE} from './player-camera.js';
import {RobotCompanion} from './companion.js';
import {NexoCompanion} from './nexo.js';
export {makeBot} from './companion.js';
export class PlayerController{
 constructor(scene,camera,physics,canvas,{actors=true,character=actors,robot=actors,characterYaw=0,characterUrl='./assets/characters/ada_wong_animated.glb',cameraOccluders=()=>[]}={}){
  this.actorsEnabled=character;this.characterUrl=characterUrl;
  this.canvas=canvas;this.camera=camera;this.physics=physics;this.position=new T.Vector3(16,.3,40);this.model=new T.Group();scene.add(this.model);this.avatar=character?new CharacterAvatar(this.model,{forwardYaw:characterYaw}):null;
  this.motor=new CharacterMotor(physics,this.position);this.orbit=new ThirdPersonCamera(camera,physics);this.companion=robot==='nexo'?new NexoCompanion(scene,physics):robot?new RobotCompanion(scene,physics):null;this.bot=this.companion?.root??null;this.companion?.reset(scene,physics,this.position);
  this.keys=new Set();this._enabled=true;this.dragging=false;this.lookActive=false;this.locked=false;this.expectedUnlock=false;this.onAction=()=>{};this.onUnlock=()=>{};this.onBlur=()=>{};this.onSettingsChange=()=>{};
  this.snapCamera=true;this.landTimer=0;this.interactionTimer=0;this.facing=Math.PI*1.25;this.model.rotation.y=this.facing;
  try{const p=JSON.parse(localStorage.getItem('cq3d:camera:v2')||'{}');if(Number.isFinite(p.distance))this.orbit.setDistance(p.distance);if(Number.isFinite(p.sensitivity))this.orbit.sensitivity=Math.max(.35,Math.min(2.5,p.sensitivity));}catch{}
  this.preferredDistance=this.zoom;this.orbit.visualOccluders=cameraOccluders;
  window.addEventListener('keydown',e=>{
   if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||!this.enabled)return;
   if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();this.keys.add(e.code);
   if(e.code==='KeyE'&&!e.repeat)this.onAction();if(e.code==='Space'&&!e.repeat)this.motor.requestJump();
  });
  window.addEventListener('keyup',e=>this.keys.delete(e.code));window.addEventListener('blur',()=>{this.keys.clear();this.dragging=false;this.releaseMouse();this.onBlur();});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('pointerdown',e=>{canvas.focus();if(!this.enabled)return;if(e.button===2){this.dragging=true;canvas.setPointerCapture?.(e.pointerId);}else if(e.button===0)this.captureMouse();});
  canvas.addEventListener('pointerup',()=>this.dragging=false);canvas.addEventListener('lostpointercapture',()=>this.dragging=false);
  const move=e=>{if(this.enabled&&(this.locked||this.dragging||this.lookActive))this.orbit.rotate(e.movementX??0,e.movementY??0);};document.addEventListener?.('mousemove',e=>{if(this.locked)move(e);});canvas.addEventListener('pointermove',e=>{if(!this.locked)move(e);});
  document.addEventListener?.('pointerlockchange',()=>{const was=this.locked;this.locked=document.pointerLockElement===canvas;if(this.locked&&!this.enabled){this.releaseMouse();return;}if(was&&!this.locked){this.keys.clear();if(!this.expectedUnlock&&this.enabled)this.onUnlock();this.expectedUnlock=false;}});
  document.addEventListener?.('pointerlockerror',()=>{this.locked=false;});
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(!this.enabled)return;this.setCameraDistance(Math.max(MIN_CAMERA_DISTANCE,Math.min(12,this.zoom+e.deltaY*.007)));},{passive:false});
 }
 get enabled(){return this._enabled;}set enabled(value){this._enabled=!!value;if(!value){this.keys.clear();this.motor.horizontal.set(0,0);this.motor.jumpBuffer=0;this.releaseMouse();}}
 get yaw(){return this.orbit.yaw;}set yaw(v){this.orbit.setYaw(v);}
 get pitch(){return this.orbit.pitch;}set pitch(v){this.orbit.setPitch(v);}
 get zoom(){return this.orbit.distance;}set zoom(v){this.orbit.setDistance(v);}
 get grounded(){return this.motor.grounded;}get velocity(){return this.motor.vertical;}
 async load(onProgress){await this.avatar?.load(this.characterUrl,onProgress);if(this.companion?.load){await this.companion.load();this.companion.reset(this.model.parent,this.physics,this.position);}return this;}
 captureMouse(){if(!this.enabled||document.pointerLockElement===this.canvas)return;this.lookActive=true;try{const p=this.canvas.requestPointerLock?.();p?.catch?.(()=>{});}catch{}}
 releaseMouse(){this.dragging=false;this.lookActive=false;if(document.pointerLockElement===this.canvas){this.expectedUnlock=true;document.exitPointerLock?.();}}
 setCameraDistance(value){this.zoom=value;this.preferredDistance=this.zoom;this.saveCamera();}
 setSensitivity(value){this.orbit.sensitivity=Math.max(.35,Math.min(2.5,Number(value)));this.saveCamera();}
 saveCamera(){try{localStorage.setItem('cq3d:camera:v2',JSON.stringify({distance:this.zoom,sensitivity:this.orbit.sensitivity}));}catch{}this.onSettingsChange();}
 setQuality(value){this.avatar?.setQuality(value);this.companion?.setQuality(value);}
 teleport(position,yaw){this.position.copy(position);this.motor.reset();this.landTimer=0;this.model.position.copy(position);if(yaw!==undefined){this.yaw=yaw;this.facing=yaw+Math.PI;this.model.rotation.y=this.facing;}this.companion?.reset(this.model.parent,this.physics,position);this.snapCamera=true;this.orbit.snap=true;}
 setScene(scene,physics,position){scene.add(this.model);this.physics=physics;this.motor.physics=physics;this.orbit.physics=physics;this.teleport(position);}
 playInteraction(target){this.interactionTimer=.95;this.motor.horizontal.set(0,0);if(target&&Number.isFinite(target.x)&&Number.isFinite(target.z))this.interactionFacing=Math.atan2(target.x-this.position.x,target.z-this.position.z);}
 update(dt,time){
  dt=Math.min(.05,dt);const active=this.enabled&&this.interactionTimer<=0;
  if(this.avatar?.gait)this.motor.walkSpeed=this.avatar.gait.walkSpeed;
  const input={x:active?(Number(this.keys.has('KeyD')||this.keys.has('ArrowRight'))-Number(this.keys.has('KeyA')||this.keys.has('ArrowLeft'))):0,z:active?(Number(this.keys.has('KeyW')||this.keys.has('ArrowUp'))-Number(this.keys.has('KeyS')||this.keys.has('ArrowDown'))):0,sprint:active&&(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'))};
  const fitted=!!this.avatar?.gait,movementYaw=this.orbit.viewYaw??this.yaw,length=Math.hypot(input.x,input.z),turnRate=input.sprint?10:12;
  let intentHeading=null;
  if(fitted&&length){
   intentHeading=Math.atan2(input.x*Math.cos(movementYaw)-input.z*Math.sin(movementYaw),-input.x*Math.sin(movementYaw)-input.z*Math.cos(movementYaw));
   const delta=angleDelta(intentHeading,this.facing),planned=this.facing+Math.max(-turnRate*dt,Math.min(turnRate*dt,delta));
   // Brake into a sharp pivot, then accelerate along the new heading. Moving at
   // full speed while the old facing catches up looks like a sideways slide.
   const align=Math.max(0,(Math.cos(angleDelta(intentHeading,planned))-.15)/.85);input.x*=align;input.z*=align;
  }
  const previousDistance=this.motor.distance,oldX=this.position.x,oldZ=this.position.z;
  this.companion?.beforePlayer?.();this.motor.update(dt,input,movementYaw);this.landTimer=Math.max(0,this.landTimer-dt);this.interactionTimer=Math.max(0,this.interactionTimer-dt);if(this.motor.landed)this.landTimer=.3;
  let turn=0;const speed=this.motor.speed;
  if(fitted&&(intentHeading!==null||speed>.08)){
   const dx=this.position.x-oldX,dz=this.position.z-oldZ,moved=Math.hypot(dx,dz)>.00001,actual=moved?Math.atan2(dx,dz):this.facing;
   const desired=intentHeading===null?actual:moved&&Math.abs(angleDelta(actual,intentHeading))<.65?actual:intentHeading;
   turn=angleDelta(desired,this.facing);this.facing+=Math.max(-turnRate*dt,Math.min(turnRate*dt,turn));
  }
  else if(speed>.08){const desired=Math.atan2(this.motor.horizontal.x,this.motor.horizontal.y);turn=angleDelta(desired,this.facing);this.facing+=turn*(1-Math.exp(-12*dt));}
  else if(this.interactionTimer>0&&this.interactionFacing!==undefined){turn=angleDelta(this.interactionFacing,this.facing);this.facing+=turn*(1-Math.exp(-11*dt));}
  this.model.position.copy(this.position);this.model.rotation.y=this.facing;
  const state=!this.motor.grounded?(this.motor.vertical>.15?'Jump':'Fall'):this.landTimer>0?'Land':this.interactionTimer>0?'Interact':speed>.15?(Math.abs(turn)>.5&&speed<1.8?(turn>0?'TurnLeft':'TurnRight'):(this.motor.running?'Run':'Walk')):Math.abs(turn)>.28?(turn>0?'TurnLeft':'TurnRight'):'Idle';
  this.avatar?.setState(state,speed);const travelled=this.motor.distance-previousDistance;this.avatar?.setMotion(travelled,dt>0?travelled/dt:0,this.motor.grounded,this.motor.vertical,this.physics);this.avatar?.update(dt,time);this.companion?.update(dt,time,this.position,this.facing);this.orbit.update(dt,this.position,this.snapCamera);this.snapCamera=false;this.model.visible=this.orbit.actualDistance>.45;
 }
}
