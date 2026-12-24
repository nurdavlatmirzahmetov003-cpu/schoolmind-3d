import {CollisionWorld} from './physics.js';
import {clamp} from './config.js';

// Half-metre, altitude-aware raster baked from the supplied GLB triangles.
// Queries inspect only neighbouring cells; never scan the entire city mesh.
export class ImportedCollisionWorld extends CollisionWorld {
 constructor(data){
  super();this.data=data;const bytes=Uint8Array.from(atob(data.mask),c=>c.charCodeAt(0));this.mask=data.bits===16?new Uint16Array(bytes.buffer):bytes;this.floors=Uint8Array.from(atob(data.floors),c=>c.charCodeAt(0));
  this.bound=150;this.navStep=2;this.roamPoints=data.roam;this.bounds=data.bounds;
  this.ground=(x,z)=>{const index=this.index(x,z);return index<0?.09:this.floors[index]/100;};
 }
 index(x,z){const d=this.data,ix=Math.floor((x-d.x0)/d.cell),iz=Math.floor((z-d.z0)/d.cell);return ix<0||iz<0||ix>=d.nx||iz>=d.nz?-1:ix+iz*d.nx;}
 rasterBlocked(x,z,r,y,height){
  const d=this.data,b=this.bounds;
  if(x-r<b.x[0]||x+r>b.x[1]||z-r<b.z[0]||z+r>b.z[1])return true;
  let bits=0;d.bands.forEach(([lo,hi],i)=>{if(y+height>lo&&y<hi)bits|=1<<i;});if(!bits)return false;
  const ix0=Math.floor((x-r-d.x0)/d.cell),ix1=Math.floor((x+r-d.x0)/d.cell),iz0=Math.floor((z-r-d.z0)/d.cell),iz1=Math.floor((z+r-d.z0)/d.cell);
  for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
   if(ix<0||iz<0||ix>=d.nx||iz>=d.nz)return true;if(!(this.mask[ix+iz*d.nx]&bits))continue;
   const px=clamp(x,d.x0+ix*d.cell,d.x0+(ix+1)*d.cell),pz=clamp(z,d.z0+iz*d.cell,d.z0+(iz+1)*d.cell);
   if((x-px)**2+(z-pz)**2<=r*r+1e-10)return true;
  }return false;
 }
 blocked(x,z,r=.45,y=0,height=1.8){return this.rasterBlocked(x,z,r,y,height)||super.blocked(x,z,r,y,height);}
 castSegment(a,b,r=.2,includeDynamic=true){
  const limit=super.castSegment(a,b,r,includeDynamic),length=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z),steps=Math.max(1,Math.ceil(length/.20));
  for(let i=0;i<=steps*limit;i++){const t=i/steps,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,z=a.z+(b.z-a.z)*t;if(this.rasterBlocked(x,z,r,y-r,r*2))return Math.max(0,(i-1)/steps);}
  return limit;
 }
 move(pos,dx,dz,r=.45,height=1.8){const b=this.bounds;const hit=super.move(pos,dx,dz,r,height);pos.x=clamp(pos.x,b.x[0]+r,b.x[1]-r);pos.z=clamp(pos.z,b.z[0]+r,b.z[1]-r);return hit;}
 ceiling(x,z,feet,height=1.72,r=.32){
  let ceiling=super.ceiling(x,z,feet,height,r);const head=feet+height,d=this.data;
  for(let i=0;i<d.bands.length;i++){const [lo,hi]=d.bands[i];if(hi<=head+.02)continue;
   const ix0=Math.floor((x-r-d.x0)/d.cell),ix1=Math.floor((x+r-d.x0)/d.cell),iz0=Math.floor((z-r-d.z0)/d.cell),iz1=Math.floor((z+r-d.z0)/d.cell);
   for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
    if(ix<0||iz<0||ix>=d.nx||iz>=d.nz||!(this.mask[ix+iz*d.nx]&(1<<i)))continue;
    const px=clamp(x,d.x0+ix*d.cell,d.x0+(ix+1)*d.cell),pz=clamp(z,d.z0+iz*d.cell,d.z0+(iz+1)*d.cell);
    if((x-px)**2+(z-pz)**2<=r*r)ceiling=Math.min(ceiling,Math.max(head,lo));
   }
  }return ceiling;
 }
 safePoint(point,r=.5){
  if(point&&!this.blocked(point.x,point.z,r,this.ground(point.x,point.z),1.8))return{x:point.x,y:this.ground(point.x,point.z),z:point.z};
  const origin=point??this.data.spawn;let nearest=null,best=Infinity;
  for(const p of this.roamPoints){const dist=(p.x-origin.x)**2+(p.z-origin.z)**2;if(dist<best&&!this.blocked(p.x,p.z,r,this.ground(p.x,p.z),1.8)){nearest=p;best=dist;}}
  if(!nearest)throw Error('Қалада қауіпсіз бастапқы орын табылмады');return{x:nearest.x,y:this.ground(nearest.x,nearest.z),z:nearest.z};
 }
}
