import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const PLAYER_RADIUS=.32;
const turnDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export class NexoCompanion{
 constructor(scene,physics){
  this.root=new T.Group();this.root.name='NEXO';this.root.visible=false;scene.add(this.root);
  this.position=this.root.position;this.physics=physics;this.velocity=new T.Vector2();
  this.radius=.40;this.height=.90;this.hover=.25;this.state='LOADING';this.loaded=false;
  this.path=[];this.pathTimer=0;this.cache=new Map();this.lastGoal=null;this.referenceFloor=0;
  this.playerPrevious=null;this.playerVelocity=new T.Vector2();
  this.collider={x:0,z:0,w:.8,d:.8,angle:0,minY:0,maxY:1.2,tag:'nexo'};
 }
 async load(url='./assets/robots/nexo.glb'){return this.install(await new GLTFLoader().loadAsync(url));}
 install(gltf){
  if(this.loaded)throw Error('NEXO is already loaded');
  const asset=gltf.scene;asset.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(asset),size=bounds.getSize(new T.Vector3());
  if(![size.x,size.y,size.z].every(Number.isFinite)||size.y<=0)throw Error('NEXO GLB has invalid bounds');
  const scale=this.height/size.y,center=bounds.getCenter(new T.Vector3());
  const fit=new T.Group();fit.scale.setScalar(scale);fit.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);fit.add(asset);
  this.visual=new T.Group();this.visual.rotation.y=-Math.PI/2;this.visual.add(fit);this.root.add(this.visual);this.visual.updateMatrixWorld(true);
  const fitted=new T.Box3().setFromObject(this.visual).getSize(new T.Vector3());this.radius=Math.hypot(fitted.x,fitted.z)/2+.025;
  this.collider.w=this.collider.d=this.radius*2;
  let triangles=0,draws=0;asset.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;draws++;o.frustumCulled=true;}});
  // Preserve every authored mesh/material. The supplied animation translates the
  // whole FBX root; playing it would detach the visible robot from its collider.
  this.asset=asset;this.stats={triangles,draws,height:this.height,radius:this.radius,clips:gltf.animations.length,rootMotionSuppressed:true};
  this.loaded=true;this.makeLabel();this.state='FOLLOW';return this;
 }
 makeLabel(){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;const ctx=canvas.getContext('2d');if(!ctx)return;
  ctx.clearRect(0,0,256,64);ctx.fillStyle='rgba(7,16,30,.85)';ctx.fillRect(8,6,240,52);
  ctx.strokeStyle='#72e5ff';ctx.strokeRect(8,6,240,52);ctx.fillStyle='#d8f8ff';ctx.font='bold 38px Segoe UI';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('NEXO',128,34);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  this.label=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,toneMapped:false}));
  this.label.name='NEXO / name';this.label.position.y=this.height+.18;this.label.scale.set(.75,.1875,1);this.root.add(this.label);
 }
 setQuality(value){this.quality=value;}
 setSpeaking(value){this.speaking=!!value;}
 setDialogue(expression='curious',speaking=false,scanning=false){this.expression=expression;this.speaking=speaking;this.scanning=scanning;}
 floor(x,z){return this.physics.floor(x,z,this.referenceFloor);}
 removeCollider(){this.physics.dynamic=this.physics.dynamic.filter(o=>o!==this.collider);}
 beforePlayer(){
  this.removeCollider();if(!this.loaded||!this.root.visible)return;
  Object.assign(this.collider,{x:this.position.x,z:this.position.z,minY:this.position.y,maxY:this.position.y+this.height});
  this.physics.dynamic.push(this.collider);
 }
 isFree(x,z,player,includeDynamic=true,includePlayer=true){
  const y=this.floor(x,z)+.12;
  if(this.physics.blocked(x,z,this.radius,y,this.height+.22))return false;
  if(includeDynamic&&this.physics.dynamicBlocked(x,z,this.radius,y,this.height+.22))return false;
  return !includePlayer||Math.hypot(x-player.x,z-player.z)>=this.radius+PLAYER_RADIUS+.12;
 }
 travel(a,b,player,dynamic=true,avoidPlayer=true){
  const length=Math.hypot(b.x-a.x,b.z-a.z),steps=Math.max(1,Math.ceil(length/.18));
  for(let i=1;i<=steps;i++){const t=i/steps;if(!this.isFree(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,player,dynamic,avoidPlayer))return false;}
  return true;
 }
 chooseGoal(player,facing){
  const right={x:Math.cos(facing),z:-Math.sin(facing)},forward={x:Math.sin(facing),z:Math.cos(facing)};
  const wanted={x:player.x+right.x*1.15-forward.x*.75,z:player.z+right.z*1.15-forward.z*.75};
  const candidates=[wanted];for(const radius of[1.6,2.1,2.7])for(let i=0;i<16;i++){const a=i*Math.PI/8;candidates.push({x:player.x+Math.cos(a)*radius,z:player.z+Math.sin(a)*radius});}
  candidates.sort((a,b)=>Math.hypot(a.x-wanted.x,a.z-wanted.z)-Math.hypot(b.x-wanted.x,b.z-wanted.z));
  return candidates.find(p=>this.isFree(p.x,p.z,player)&&this.travel(player,p,player,false,false))??null;
 }
 reset(scene,physics,player){
  this.removeCollider();scene.add(this.root);this.physics=physics;this.referenceFloor=physics.floor(player.x,player.z,player.y);
  this.playerPrevious={x:player.x,z:player.z};this.playerVelocity.set(0,0);this.velocity.set(0,0);this.path=[];this.cache.clear();this.pathTimer=0;this.lastGoal=null;
  if(!this.loaded){this.pendingReset={scene,physics,player:player.clone?.()??{...player}};return;}
  const goal=this.chooseGoal(player,0);this.root.visible=!!goal;
  if(goal){this.position.set(goal.x,this.floor(goal.x,goal.z)+this.hover,goal.z);this.state='HOVER';this.beforePlayer();}else this.state='WAIT';
 }
 plan(goal,player){
  const step=.8,bound=this.physics.bound??196,n=Math.floor(bound*2/step)+1;
  const grid=p=>({x:Math.max(0,Math.min(n-1,Math.round((p.x+bound)/step))),z:Math.max(0,Math.min(n-1,Math.round((p.z+bound)/step)))});
  const point=g=>({x:g.x*step-bound,z:g.z*step-bound}),key=g=>g.x+g.z*n,decode=k=>({x:k%n,z:Math.floor(k/n)});
  const staticFree=g=>{const k=key(g);if(!this.cache.has(k)){const p=point(g);this.cache.set(k,this.isFree(p.x,p.z,player,false,false));}return this.cache.get(k);};
  const nearest=origin=>{const g=grid(origin);for(let r=0;r<6;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){
   if(r&&Math.abs(dx)!==r&&Math.abs(dz)!==r)continue;const c={x:g.x+dx,z:g.z+dz};if(c.x<0||c.z<0||c.x>=n||c.z>=n||!staticFree(c))continue;
   const p=point(c);if(this.isFree(p.x,p.z,player)&&this.travel(origin,p,player))return c;
  }return null;};
  const start=nearest(this.position),end=nearest(goal);if(!start||!end)return[];
  const first=key(start),last=key(end),cost=new Map([[first,0]]),previous=new Map(),closed=new Set();
  const heap=[];const push=v=>{heap.push(v);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p].f<=v.f)break;heap[i]=heap[p];i=p;}heap[i]=v;};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=last.f)break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;};
  const heuristic=g=>Math.abs(g.x-end.x)+Math.abs(g.z-end.z);push({k:first,f:heuristic(start)});let visited=0;
  while(heap.length&&visited++<8000){const cur=pop().k;if(closed.has(cur))continue;if(cur===last){const route=[goal];let k=last;while(k!==first){route.push(point(decode(k)));k=previous.get(k);}route.push(point(start));return route.reverse();}
   closed.add(cur);const g=decode(cur),a=point(g);
   for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const c={x:g.x+dx,z:g.z+dz};if(c.x<0||c.z<0||c.x>=n||c.z>=n||!staticFree(c))continue;
    const k=key(c),next=cost.get(cur)+1;if(next>=(cost.get(k)??Infinity)||!this.travel(a,point(c),player))continue;
    cost.set(k,next);previous.set(k,cur);push({k,f:next+heuristic(c)});
   }
  }return[];
 }
 resolveContact(player){
  if(this.isFree(this.position.x,this.position.z,player))return true;
  const old={x:this.position.x,z:this.position.z};
  // Only resolve penetration along clear static space; never snap through walls.
  for(let ring=1;ring<=24;ring++)for(let i=0;i<24;i++){const angle=i*Math.PI/12,r=ring*.1,p={x:old.x+Math.cos(angle)*r,z:old.z+Math.sin(angle)*r};
   if(!this.isFree(p.x,p.z,player)||!this.travel(old,p,player,false,false))continue;
   const wasNear=Math.hypot(old.x-player.x,old.z-player.z)<this.radius+PLAYER_RADIUS+.12;
   if(!wasNear&&!this.travel(old,p,player,false,true))continue;
   this.position.x=p.x;this.position.z=p.z;this.velocity.set(0,0);this.path=[];this.pathTimer=0;return true;
  }this.velocity.set(0,0);return false;
 }
 update(dt,time,player,facing){
  if(!this.loaded||dt<=0)return;dt=Math.min(.1,dt);this.removeCollider();
  if(!this.root.visible){this.reset(this.root.parent,this.physics,player);this.removeCollider();if(!this.root.visible)return;}
  const floor=this.physics.floor(player.x,player.z,player.y);if(Math.abs(floor-this.referenceFloor)>.6){this.referenceFloor=floor;this.cache.clear();this.path=[];this.pathTimer=0;}
  if(this.playerPrevious){const motion=new T.Vector2((player.x-this.playerPrevious.x)/dt,(player.z-this.playerPrevious.z)/dt);if(motion.length()>12)motion.set(0,0);this.playerVelocity.lerp(motion,1-Math.exp(-8*dt));}
  this.playerPrevious={x:player.x,z:player.z};this.pathTimer-=dt;
  if(!this.resolveContact(player)){this.state='WAIT';this.beforePlayer();return;}
  const goal=this.chooseGoal(player,facing);if(!goal){this.velocity.multiplyScalar(Math.exp(-8*dt));this.state='WAIT';this.beforePlayer();return;}
  const direct=this.travel(this.position,goal,player);
  if(direct)this.path=[];
  else if(this.pathTimer<=0){this.path=this.plan(goal,player);this.pathTimer=.55;this.lastGoal=goal;}
  if(!direct&&!this.path.length){this.velocity.multiplyScalar(Math.exp(-10*dt));this.state='WAIT';this.beforePlayer();return;}
  while(this.path.length&&Math.hypot(this.path[0].x-this.position.x,this.path[0].z-this.position.z)<.20)this.path.shift();
  for(let i=this.path.length-1;i>0;i--)if(this.travel(this.position,this.path[i],player)){this.path.splice(0,i);break;}
  const target=this.path[0]??goal,dx=target.x-this.position.x,dz=target.z-this.position.z,d=Math.hypot(dx,dz);
  const speed=Math.min(8.4,Math.max(0,(d-.10)*(this.path.length?3.7:2.5)));
  const desired=new T.Vector2(d>.10?dx/d*speed:0,d>.10?dz/d*speed:0);
  if(direct&&Math.hypot(player.x-this.position.x,player.z-this.position.z)>1.05)desired.addScaledVector(this.playerVelocity,.85);
  if(desired.length()>8.4)desired.setLength(8.4);const delta=desired.sub(this.velocity),maxChange=14*dt;
  if(delta.length()>maxChange)delta.setLength(maxChange);this.velocity.add(delta);
  const steps=Math.max(1,Math.ceil(dt/(1/60))),scratch=new T.Vector3();let blocked=false;
  for(let i=0;i<steps;i++){
   const old={x:this.position.x,z:this.position.z},next={x:old.x+this.velocity.x*dt/steps,z:old.z+this.velocity.y*dt/steps};
   if(!this.travel(old,next,player)){blocked=true;break;}
   scratch.set(old.x,this.floor(old.x,old.z)+.12,old.z);this.physics.move(scratch,next.x-old.x,next.z-old.z,this.radius,this.height+.22);
   if(!this.isFree(scratch.x,scratch.z,player)){blocked=true;break;}this.position.x=scratch.x;this.position.z=scratch.z;
  }
  if(blocked){this.velocity.multiplyScalar(.25);this.pathTimer=0;}
  this.state=this.path.length?'AVOID':this.velocity.length()>.12?'FOLLOW':'HOVER';
  const ground=this.floor(this.position.x,this.position.z),ceiling=this.physics.ceiling(this.position.x,this.position.z,ground,this.height,this.radius);
  const targetY=Math.max(ground+.05,Math.min(ground+this.hover+Math.sin(time*2)*.025,ceiling-this.height-.03));
  this.position.y+=(targetY-this.position.y)*(1-Math.exp(-7*dt));this.position.y=Math.max(ground+.05,Math.min(this.position.y,ceiling-this.height-.01));
  const heading=this.velocity.length()>.2?Math.atan2(this.velocity.x,this.velocity.y):Math.atan2(player.x-this.position.x,player.z-this.position.z);
  this.root.rotation.y+=turnDelta(heading,this.root.rotation.y)*(1-Math.exp(-7*dt));this.beforePlayer();
 }
 hint(hit){if(!hit)return null;if(hit.type==='door')return `${hit.name}. Есіктің алдында E бас.`;if(hit.type==='terminal')return 'Терминалды ашу үшін E бас.';if(hit.type==='bus')return 'Аялдама туралы білу үшін E бас.';if(hit.type==='exit')return 'Қалаға оралу үшін E бас.';return null;}
}
