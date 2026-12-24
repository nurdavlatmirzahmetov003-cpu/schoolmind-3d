import * as T from 'three';
import {clamp} from './config.js';
export const MOTOR={radius:.32,height:1.72,walkSpeed:3.2,runSpeed:6.4,acceleration:18,braking:24,gravity:21,jumpSpeed:6.5,stepHeight:.35};
const approach=(from,to,max)=>from+clamp(to-from,-max,max);
export class CharacterMotor{
 constructor(physics,position=new T.Vector3(16,.3,40)){this.physics=physics;this.position=position;this.walkSpeed=MOTOR.walkSpeed;this.horizontal=new T.Vector2();this.vertical=0;this.grounded=false;this.coyote=0;this.jumpBuffer=0;this.landed=false;this.justJumped=false;this.speed=0;this.running=false;this.distance=0;}
 requestJump(){this.jumpBuffer=.14;}
 reset(){this.horizontal.set(0,0);this.vertical=0;this.jumpBuffer=0;this.coyote=0;this.grounded=false;}
 update(dt,input={x:0,z:0,sprint:false},yaw=0){
  this.landed=this.justJumped=false;if(dt<=0)return;
  const steps=Math.max(1,Math.ceil(dt/(1/90))),step=dt/steps;
  for(let i=0;i<steps;i++)this.step(step,input,yaw);
  this.speed=this.horizontal.length();this.running=!!input.sprint&&this.speed>this.walkSpeed+.35;
 }
 step(dt,input,yaw){
  const p=this.position,terrain=this.physics.ground(p.x,p.z);
  // Recover a penetrating body (including an old save below the street).
  // This uses terrain, rather than elevated supports above the body.
  if(p.y<terrain-MOTOR.stepHeight){p.y=terrain;this.vertical=0;this.grounded=true;}
  const ground=this.physics.support(p.x,p.z,p.y),wasGrounded=this.grounded;
  if(p.y<=ground+.035&&this.vertical<=0&&ground<=p.y+MOTOR.stepHeight){p.y=ground;this.grounded=true;if(!wasGrounded)this.landed=true;}
  this.coyote=this.grounded?.1:Math.max(0,this.coyote-dt);this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);
  if(this.jumpBuffer>0&&this.coyote>0){this.vertical=MOTOR.jumpSpeed;this.grounded=false;this.coyote=0;this.jumpBuffer=0;this.justJumped=true;}
  const length=Math.hypot(input.x,input.z),speed=input.sprint?MOTOR.runSpeed:this.walkSpeed;
  const vx=length?(input.x*Math.cos(yaw)-input.z*Math.sin(yaw))/Math.max(1,length)*speed:0,vz=length?(-input.x*Math.sin(yaw)-input.z*Math.cos(yaw))/Math.max(1,length)*speed:0;
  const rate=(length?MOTOR.acceleration:MOTOR.braking)*(this.grounded?1:.5)*dt;
  this.horizontal.x=approach(this.horizontal.x,vx,rate);this.horizontal.y=approach(this.horizontal.y,vz,rate);
  const oldX=p.x,oldZ=p.z;this.physics.move(p,this.horizontal.x*dt,this.horizontal.y*dt,MOTOR.radius,MOTOR.height);
  if(Math.abs(p.x-oldX)<Math.abs(this.horizontal.x*dt)*.05)this.horizontal.x=0;if(Math.abs(p.z-oldZ)<Math.abs(this.horizontal.y*dt)*.05)this.horizontal.y=0;
  this.distance+=Math.hypot(p.x-oldX,p.z-oldZ);const support=this.physics.support(p.x,p.z,p.y);
  if(this.grounded&&p.y-support<.15&&support<=p.y+MOTOR.stepHeight&&this.vertical<=0){p.y=support;this.vertical=0;}
  else{this.grounded=false;const oldY=p.y;this.vertical-=MOTOR.gravity*dt;const ceiling=this.physics.ceiling(p.x,p.z,oldY,MOTOR.height,MOTOR.radius);p.y+=this.vertical*dt;
   if(this.vertical>0&&p.y+MOTOR.height>ceiling){p.y=Math.max(oldY,ceiling-MOTOR.height-.01);this.vertical=0;}
   if(this.vertical<=0&&p.y<=support&&support<=oldY+MOTOR.stepHeight){p.y=support;this.vertical=0;this.grounded=true;if(!wasGrounded)this.landed=true;}
  }
 }
}
