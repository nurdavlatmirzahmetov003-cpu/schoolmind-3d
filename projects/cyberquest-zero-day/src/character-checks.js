import * as T from 'three';
import {DISTRICTS} from './config.js';

// Explicitly invoked QA only. It never writes profile or mission progress.
export async function runCharacterChecks(app){
 if(app.qaRunning)return;
 const p=app.player,world=app.worldPhysics;
 const saved={position:p.position.clone(),yaw:p.yaw,pitch:p.pitch,paused:app.paused,dynamic:world.dynamic};
 const results=[],assert=(pass,name)=>{results.push({name,pass:!!pass});if(!pass)app.errors.push('Character check: '+name);};
 app.qaRunning=true;app.setPaused(true);p.enabled=true;app.movementCheckResult='MOVEMENT CHECKS RUNNING…';
 const step=(frames,keys=[])=>{p.keys=new Set(keys);for(let i=0;i<frames;i++)p.update(1/60,app.elapsed+i/60);p.keys.clear();};
 const reset=()=>{const s=app.city.spawn;p.teleport(new T.Vector3(s.x,world.ground(s.x,s.z),s.z),-Math.PI/2);step(3);};
 try{
  if(app.activeInterior)throw Error('Run character checks outside in the city');
  world.dynamic=[];reset();
  assert(p.avatar?.loaded&&p.avatar.stats.triangles>0,'downloaded GLB decoded');
  assert(p.companion?.loaded&&p.bot?.name==='NEXO','NEXO remains loaded during character movement');
  p.model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(p.model);
  assert(bounds.getSize(new T.Vector3()).y>1.54&&bounds.getSize(new T.Vector3()).y<1.82,'animated character retains human scale');
  assert(Math.abs(bounds.min.y-p.position.y)<.01&&p.grounded,'feet align with street ground');
  const begin=p.position.clone();step(60,['KeyW']);const walked=p.position.distanceTo(begin);
  assert(walked>p.motor.walkSpeed-.25&&walked<p.motor.walkSpeed+.15,'WASD matches the fitted walking stride');
  reset();step(60,['KeyW','ShiftLeft']);const ran=p.position.distanceTo(begin);
  assert(ran>walked*1.6&&p.motor.running,'Shift runs faster than walking');
  reset();step(60,['KeyW','KeyD']);const diagonal=p.position.distanceTo(begin);
  assert(Math.abs(diagonal-walked)<.1,'diagonal input is normalized');
  reset();p.motor.requestJump();let peak=p.position.y,states=new Set();
  for(let i=0;i<120;i++){step(1);peak=Math.max(peak,p.position.y);states.add(p.avatar.state);}
  assert(peak-world.ground(begin.x,begin.z)>.7&&states.has('Jump')&&states.has('Fall'),'Space jump rises and falls with gravity');
  assert(p.grounded&&Math.abs(p.position.y-world.ground(p.position.x,p.position.z))<.001,'jump lands without ground penetration');
  const d=DISTRICTS[0],normal=Math.cos(d.portalYaw??0);
  p.teleport(new T.Vector3(d.door.x,world.ground(d.door.x,d.door.z+normal*2),d.door.z+normal*2),normal>0?0:Math.PI);
  const wallStart=p.position.clone();step(120,['KeyW','ShiftLeft']);
  assert(p.position.distanceTo(wallStart)<4&&!world.blocked(p.position.x,p.position.z,.31,p.position.y,1.72),'building facade stops the actual running controller');
  reset();world.dynamic=[{x:begin.x+3,z:begin.z,w:1.8,d:4,angle:0}];step(90,['KeyW','ShiftLeft']);
  assert(p.position.x<begin.x+1.9&&!world.dynamicBlocked(p.position.x,p.position.z,.31,p.position.y,1.72),'vehicle/object footprint blocks movement');
  world.dynamic=[];reset();p.position.y=-10;p.motor.vertical=-60;step(3);
  assert(p.grounded&&p.position.y>=world.ground(p.position.x,p.position.z),'below-ground recovery prevents endless falling');
  const yaw=p.orbit.targetYaw;p.orbit.rotate(90,20);step(15);
  assert(Math.abs(p.yaw-yaw)>.1&&p.camera.position.toArray().every(Number.isFinite),'mouse-look orbit stays finite and responds smoothly');
  p.model.updateMatrixWorld(true);const finalBounds=new T.Box3().setFromObject(p.model);
  assert(Math.abs(finalBounds.min.y-p.position.y)<.01,'visual model stays attached to the controller after movement');
  assert(p.avatar.stats.clips>0||['static','retargeted IK'].includes(p.avatar.stats.animationMode),'missing animation data is handled without errors');
  assert(app.errors.length===0,'no character runtime or shader errors');
  app.movementCheckResult=`MOVEMENT CHECKS ${results.filter(r=>r.pass).length}/${results.length} PASS`;
  app.lastMovementChecks=results;document.getElementById('diagnostics').dataset.movementChecks=JSON.stringify(results);app.toast(app.movementCheckResult);
 }catch(error){app.errors.push(error.message);app.movementCheckResult='MOVEMENT CHECKS ERROR: '+error.message;}
 finally{world.dynamic=saved.dynamic;p.keys.clear();p.teleport(saved.position,saved.yaw);p.pitch=saved.pitch;p.update(0,app.elapsed);app.qaRunning=false;app.setPaused(saved.paused);app.updateHUD();}
 return results;
}
