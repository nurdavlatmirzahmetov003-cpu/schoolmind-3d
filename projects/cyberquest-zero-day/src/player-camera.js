import * as T from 'three';
import {clamp} from './config.js';
export const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const MIN_CAMERA_DISTANCE=3.6;
export class ThirdPersonCamera{
 constructor(camera,physics){
  this.camera=camera;this.physics=physics;this.yaw=this.targetYaw=Math.PI/4;this.viewYaw=this.yaw;
  this.pitch=this.targetPitch=.16;this.distance=5.4;this.sensitivity=1;this.actualDistance=5.4;this.snap=true;
  this.pivot=new T.Vector3();this.look=new T.Vector3();this.offset=new T.Vector3();this.desired=new T.Vector3();
  this.avoidYaw=0;this.avoidPitch=0;this.followHeight=null;
  this.visualOccluders=()=>[];
 }
 rotate(dx,dy){this.targetYaw-=clamp(dx,-500,500)*.0028*this.sensitivity;this.targetPitch=clamp(this.targetPitch+clamp(dy,-500,500)*.0022*this.sensitivity,-.12,.95);}
 setYaw(value){if(Number.isFinite(value))this.viewYaw=this.yaw=this.targetYaw=value;}
 setPitch(value){if(Number.isFinite(value))this.pitch=this.targetPitch=clamp(value,-.12,.95);}
 setDistance(value){if(Number.isFinite(Number(value)))this.distance=clamp(Number(value),MIN_CAMERA_DISTANCE,23);}
 cast(a,b,r,includeVisual=true){
  let nearest=this.physics.castSegment(a,b,r,false);
  const slab=(p,q,x,z,w,d,y1,y2)=>{
   const inside=Math.abs(p.x-x)<=w/2+r&&Math.abs(p.z-z)<=d/2+r&&p.y>=y1-r&&p.y<=y2+r;
   // Moving actor boxes can momentarily contain the orbit origin. Such a
   // zero-length hit must not collapse every orbit into the player's head.
   if(inside)return;
   let lo=0,hi=nearest;
   for(const [s,e,min,max]of[[p.x,q.x,x-w/2-r,x+w/2+r],[p.y,q.y,y1-r,y2+r],[p.z,q.z,z-d/2-r,z+d/2+r]]){
    const delta=e-s;if(Math.abs(delta)<1e-8){if(s<min||s>max)return;}
    else{let t0=(min-s)/delta,t1=(max-s)/delta;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return;}
   }
   if(hi>=0&&lo<=1)nearest=Math.max(0,lo);
  };
  for(const p of this.physics.dynamic){
   if(p.tag==='nexo'&&!includeVisual)continue;
   const c=Math.cos(p.angle??0),s=Math.sin(p.angle??0),local=v=>({x:(v.x-p.x)*c-(v.z-p.z)*s,y:v.y,z:(v.x-p.x)*s+(v.z-p.z)*c});slab(local(a),local(b),0,0,p.w,p.d,p.minY??0,p.maxY??3.5);
  }
  // NPCs remain unchanged game actors. Their camera-only volumes keep the view
  // out of the large instanced heads/torso seen in the user's recording.
  for(const p of includeVisual?this.visualOccluders():[]){
   if(p.state==='inside'||p.state==='bus'||Math.hypot(p.x-a.x,p.z-a.z)<.9)continue;
   slab(a,b,p.x,p.z,.96,.70,(p.y??0)-.05,(p.y??0)+2.05);
  }
  return nearest;
 }
 candidate(yaw,pitch,position){
  const point=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(this.distance).add(this.pivot);
  point.y+=this.followHeight-position.y;point.y=Math.max(this.physics.floor(point.x,point.z,position.y)+.32,point.y);
  for(const p of this.visualOccluders())if(p.state!=='inside'&&p.state!=='bus'&&Math.hypot(point.x-p.x,point.z-p.z)<.9&&point.y<(p.y??0)+2.35)point.y=(p.y??0)+2.35;
  const length=point.distanceTo(this.pivot),hit=this.cast(this.pivot,point,.24,false),viewHit=this.cast(this.pivot,point,.24,true),safe=viewHit<1?Math.max(0,viewHit*length-.10):length;
  // Pedestrians and NEXO are soft framing constraints. Pulling the camera in
  // front of a companion beside Ada recreates the head zoom from the recording.
  const physicalSafe=hit<1?Math.max(0,hit*length-.10):length;
  if(hit<1)point.lerp(this.pivot,1-physicalSafe/Math.max(.001,length));return{point,safe,physicalSafe,visualBlocked:viewHit<hit-.001};
 }
 update(dt,position,snap=false){
  const immediate=this.snap||snap,f=1-Math.exp(-16*dt);this.yaw+=angleDelta(this.targetYaw,this.yaw)*f;this.pitch+=(this.targetPitch-this.pitch)*f;
  this.pivot.copy(position);this.pivot.y+=1.25;
  this.followHeight=immediate||this.followHeight===null?position.y:T.MathUtils.lerp(this.followHeight,position.y,1-Math.exp(-10*dt));
  this.look.copy(this.pivot);this.look.y=this.followHeight+1.10;
  // Seek a nearby shoulder/elevation before collapsing into the character's head.
  // Keep the current side unless another candidate is measurably better.
  const preferred=this.candidate(this.yaw,this.pitch,position);let targetYaw=0,targetPitch=0;
  if(preferred.safe<Math.min(3.1,this.distance*.85)||preferred.visualBlocked){
   const options=[[this.avoidYaw,this.avoidPitch],[0,.22],[.55,0],[-.55,0],[.95,.12],[-.95,.12],[1.55,.12],[-1.55,.12],[0,.55],[0,.85]];let best=-Infinity;
   for(const [yaw,pitch]of options){const c=this.candidate(this.yaw+yaw,clamp(this.pitch+pitch,-.12,1.10),position),score=2*Math.min(this.distance,c.physicalSafe)+.25*Math.min(this.distance,c.safe)-Math.abs(yaw)*.55-pitch*.35;
    if(score>best+.20){best=score;targetYaw=yaw;targetPitch=pitch;}
   }
  }
  const blend=immediate?1:1-Math.exp(-7*dt);this.avoidYaw+=(targetYaw-this.avoidYaw)*blend;this.avoidPitch+=(targetPitch-this.avoidPitch)*blend;
  this.desired.copy(this.candidate(this.yaw+this.avoidYaw,clamp(this.pitch+this.avoidPitch,-.12,1.10),position).point);
  // Obstruction of the preferred orbit alone is not a reason to snap every frame.
  if(immediate)this.camera.position.copy(this.desired);else this.camera.position.lerp(this.desired,1-Math.exp(-11*dt));
  const path=this.cast(this.pivot,this.camera.position,.22,false);
  if(path<1){const length=this.camera.position.distanceTo(this.pivot);this.camera.position.lerp(this.pivot,1-Math.max(0,path-.07/Math.max(.001,length)));}
  this.actualDistance=this.camera.position.distanceTo(this.pivot);const dx=this.camera.position.x-this.pivot.x,dz=this.camera.position.z-this.pivot.z;
  if(Math.hypot(dx,dz)>.05)this.viewYaw=Math.atan2(dx,dz);
  this.camera.lookAt(this.look);this.snap=false;
 }
}
