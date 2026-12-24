import {WORLD,clamp} from './config.js';

export class CollisionWorld{
 constructor(){this.boxes=[];this.dynamic=[];this.ground=()=>0;this.surfaces=[];}
 box(x,z,w,d,minY=0,maxY=100,tag='wall'){const b={x,z,w,d,minY,maxY,tag};this.boxes.push(b);return b;}
 blocked(x,z,r=.45,y=0,height=1.8){return this.boxes.some(b=>this.overlap(x,z,r,y,height,b));}
 overlap(x,z,r,y,height,b){if(y+height<=b.minY+.01||y>=b.maxY-.01)return false;const px=clamp(x,b.x-b.w/2,b.x+b.w/2),pz=clamp(z,b.z-b.d/2,b.z+b.d/2);return(x-px)**2+(z-pz)**2<r*r;}
 move(pos,dx,dz,r=.45,height=1.8){const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));let collided=false;for(let n=0;n<steps;n++){let x=clamp(pos.x+dx/steps,-WORLD+3,WORLD-3),z=pos.z;if(!this.blocked(x,z,r,pos.y,height)&&!this.dynamicBlocked(x,z,r,pos.y,height))pos.x=x;else collided=true;z=clamp(pos.z+dz/steps,-WORLD+3,WORLD-3);if(!this.blocked(pos.x,z,r,pos.y,height)&&!this.dynamicBlocked(pos.x,z,r,pos.y,height))pos.z=z;else collided=true;}return collided;}
 dynamicBlocked(x,z,r,y,height){return this.dynamic.some(v=>{if(v.minY!==undefined||v.maxY!==undefined){if(y>=(v.maxY??3.5)||y+height<=(v.minY??0))return false;}else if(y>3||y+height<0)return false;const dx=x-v.x,dz=z-v.z,c=Math.cos(v.angle),s=Math.sin(v.angle);return Math.abs(dx*c-dz*s)<v.w/2+r&&Math.abs(dx*s+dz*c)<v.d/2+r;});}
 floor(x,z,currentY=0){let y=this.ground(x,z,currentY);for(const s of this.surfaces){if(x>=s.x1&&x<=s.x2&&z>=s.z1&&z<=s.z2){const level=s.height(x,z);if(level<=currentY+.55&&level>y)y=level;}}return y;}
 support(x,z,currentY){let y=this.floor(x,z,currentY);for(const b of this.boxes)if(b.maxY<=currentY+.32&&b.maxY>y&&Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2)y=b.maxY;return y;}
 ceiling(x,z,feet,height=1.72,r=.32){let top=Infinity;for(const b of this.boxes)if(b.minY>=feet+height-.02&&Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)top=Math.min(top,b.minY);return top;}
 castSegment(a,b,r=.2,includeDynamic=true){
  let nearest=1;const hit=(p,q,x,z,w,d,y1,y2)=>{let lo=0,hi=nearest;for(const [s,e,min,max]of[[p.x,q.x,x-w/2-r,x+w/2+r],[p.y,q.y,y1-r,y2+r],[p.z,q.z,z-d/2-r,z+d/2+r]]){const delta=e-s;if(Math.abs(delta)<1e-8){if(s<min||s>max)return;}else{let t0=(min-s)/delta,t1=(max-s)/delta;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return;}}if(hi>=0&&lo<=1)nearest=Math.max(0,lo);};
  for(const o of this.boxes)hit(a,b,o.x,o.z,o.w,o.d,o.minY,o.maxY);
  if(includeDynamic)for(const o of this.dynamic){const c=Math.cos(o.angle),s=Math.sin(o.angle),local=p=>({x:(p.x-o.x)*c-(p.z-o.z)*s,y:p.y,z:(p.x-o.x)*s+(p.z-o.z)*c});hit(local(a),local(b),0,0,o.w,o.d,o.minY??0,o.maxY??3.5);}
  return nearest;
 }
}

export class NavGrid{
 constructor(world,step=4,bound=196){this.world=world;this.step=step;this.bound=bound;this.n=Math.floor(bound*2/step)+1;this.cache=new Map();}
 key(x,z){return x+z*this.n;} decode(k){return{x:k%this.n,z:Math.floor(k/this.n)};}
 point(g){return{x:g.x*this.step-this.bound,z:g.z*this.step-this.bound};}
 grid(p){return{x:clamp(Math.round((p.x+this.bound)/this.step),0,this.n-1),z:clamp(Math.round((p.z+this.bound)/this.step),0,this.n-1)};}
 walkable(x,z){const key=this.key(x,z);if(!this.cache.has(key)){const p=this.point({x,z});this.cache.set(key,!this.world.blocked(p.x,p.z,.8,0));}return this.cache.get(key);}
 nearest(p){let g=this.grid(p);if(this.walkable(g.x,g.z))return g;for(let r=1;r<8;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){const x=g.x+dx,z=g.z+dz;if(x>=0&&z>=0&&x<this.n&&z<this.n&&this.walkable(x,z))return{x,z};}return null;}
 path(start,end){const a=this.nearest(start),b=this.nearest(end);if(!a||!b)return[];const first=this.key(a.x,a.z),last=this.key(b.x,b.z),open=[{key:first,f:0}],cost=new Map([[first,0]]),prev=new Map(),closed=new Set();let tries=0;
 while(open.length&&tries++<5000){let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;const cur=open.splice(best,1)[0].key;if(closed.has(cur))continue;if(cur===last){const route=[];let k=last;while(k!==first){route.push(this.point(this.decode(k)));k=prev.get(k);}return route.reverse();}closed.add(cur);const p=this.decode(cur);for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,z=p.z+dz;if(x<0||z<0||x>=this.n||z>=this.n||!this.walkable(x,z))continue;const k=this.key(x,z),g=cost.get(cur)+1;if(g<(cost.get(k)??Infinity)){cost.set(k,g);prev.set(k,cur);open.push({key:k,f:g+Math.abs(x-b.x)+Math.abs(z-b.z)});}}}return[];
 }
}
