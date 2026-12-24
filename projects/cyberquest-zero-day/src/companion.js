import * as T from 'three';
import {standard,glow} from './materials.js';
import {NavGrid} from './physics.js';
export function makeBot(){
 // Original rounded geometry, authored for this project. No external model/license dependency.
 const root=new T.Group();root.name='CY-BOT';root.scale.setScalar(.78);
 const white=standard(0xeee8ff,{metalness:.24,roughness:.28}),purple=standard(0x7151b5,{metalness:.5,roughness:.3}),face=standard(0x030a19,{metalness:.55,roughness:.18}),violet=glow(0xaa65ff,1.2),cyan=glow(0x43ddff,1.7);
 const sphere=new T.SphereGeometry(1,20,12),small=new T.SphereGeometry(1,12,8);
 const oval=(parent,material,x,y,z,sx,sy,sz,geo=sphere)=>{const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;};
 oval(root,white,0,-.02,0,.235,.28,.20);oval(root,white,0,.005,.038,.218,.265,.19);
 const core=oval(root,cyan,0,.028,.222,.057,.065,.013,small);
 const collar=new T.Mesh(new T.TorusGeometry(.15,.022,6,24),violet);collar.rotation.x=Math.PI/2;collar.position.y=.215;root.add(collar);
 const head=new T.Group();head.position.y=.34;root.add(head);oval(head,white,0,0,-.014,.327,.29,.27);oval(head,white,0,.018,.022,.315,.28,.267);
 oval(head,violet,0,.015,.209,.279,.219,.102);oval(head,face,0,.02,.227,.268,.204,.097);
 const earShape=new T.Shape();earShape.moveTo(-.095,0);earShape.quadraticCurveTo(-.13,.08,-.09,.24);earShape.quadraticCurveTo(-.075,.28,-.04,.245);earShape.quadraticCurveTo(.12,.10,.10,.015);earShape.quadraticCurveTo(0,-.035,-.095,0);
 const earGeo=new T.ExtrudeGeometry(earShape,{depth:.055,steps:1,bevelEnabled:true,bevelThickness:.018,bevelSize:.018,bevelSegments:2,curveSegments:5});
 const eyes=[],brows=[],arms=[];
 for(const side of[-1,1]){
  const ear=new T.Group();ear.position.set(side*.22,.21,-.055);ear.rotation.z=-side*.20;ear.scale.x=side;head.add(ear);ear.add(new T.Mesh(earGeo,white));
  const inner=new T.Mesh(earGeo,violet);inner.scale.set(.57,.65,.6);inner.position.set(-.005,.045,.05);ear.add(inner);
  const eye=oval(head,cyan,side*.103,.039,.323,.048,.062,.009,small);eyes.push(eye);
  const brow=oval(head,cyan,side*.103,.132,.308,.05,.008,.006,small);brows.push(brow);
  oval(head,violet,side*.18,-.065,.301,.029,.009,.007,small);
  const earPod=oval(head,purple,side*.317,.006,-.005,.033,.075,.074,small);oval(earPod,cyan,0,0,0,.7,.65,1.02,small);
  const arm=new T.Group();arm.position.set(side*.252,.008,0);arm.rotation.z=side*.25;root.add(arm);oval(arm,purple,0,-.027,0,.065,.13,.067,small);oval(arm,white,0,-.06,.018,.06,.105,.062,small);oval(arm,cyan,0,-.15,.025,.025,.013,.025,small);arms.push(arm);
  oval(root,purple,side*.105,-.24,.025,.075,.055,.095,small);oval(root,white,side*.105,-.245,.055,.065,.044,.082,small);
 }
 const smile=new T.Mesh(new T.TorusGeometry(.039,.006,4,16,Math.PI),cyan);smile.rotation.z=Math.PI;smile.position.set(0,-.027,.326);head.add(smile);
 const ring=new T.Mesh(new T.TorusGeometry(.21,.014,5,32),violet);ring.rotation.x=Math.PI/2;ring.position.y=-.31;root.add(ring);
 const jet=oval(root,cyan,0,-.29,0,.065,.038,.065,small);
 const holo=new T.Group();holo.position.set(.43,.08,.22);holo.rotation.y=.2;root.add(holo);holo.visible=false;
 const holoMat=new T.MeshBasicMaterial({color:0x55ddff,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
 const disc=new T.Mesh(new T.CircleGeometry(.18,24),holoMat);holo.add(disc);
 const border=new T.Mesh(new T.TorusGeometry(.19,.008,4,24),cyan);holo.add(border);
 const shield=new T.Shape();shield.moveTo(0,.105);shield.lineTo(.085,.065);shield.lineTo(.07,-.04);shield.quadraticCurveTo(.03,-.09,0,-.11);shield.quadraticCurveTo(-.07,-.065,-.075,-.04);shield.lineTo(-.085,.065);shield.closePath();
 const shieldMesh=new T.Mesh(new T.ShapeGeometry(shield),holoMat.clone());shieldMesh.material.opacity=.7;shieldMesh.position.z=.005;holo.add(shieldMesh);
 const scanMat=new T.MeshBasicMaterial({color:0x36dfff,transparent:true,opacity:.1,wireframe:true,depthWrite:false});
 const scan=new T.Mesh(new T.ConeGeometry(.40,1.2,16,1,true),scanMat);scan.rotation.x=-Math.PI/2;scan.position.set(0,.24,.85);scan.visible=false;root.add(scan);
 root.userData.rig={head,eyes,brows,arms,smile,ring,core,jet,holo,scan,expression:'curious',speaking:false,scanUntil:0};return root;
}
export class RobotCompanion{
 constructor(scene,physics){this.root=makeBot();scene.add(this.root);this.position=this.root.position;this.velocity=new T.Vector2();this.physics=physics;this.path=[];this.pathTimer=0;this.state='FOLLOW';this.nav=null;this.floorLevel=0;this.scratch=new T.Vector3();}
 setDialogue(expression='curious',speaking=false,scan=false){const r=this.root.userData.rig;r.expression=expression;r.speaking=speaking;if(scan)r.scanUntil=(this.time??0)+5;}
 setSpeaking(value){this.root.userData.rig.speaking=!!value;}
 setQuality(value){this.lowQuality=value==='low';}
 reset(scene,physics,player){scene.add(this.root);this.physics=physics;this.path=[];this.nav=null;this.pathTimer=0;this.velocity.set(0,0);this.position.copy(player);this.position.y+=1.05;
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2,x=player.x+Math.cos(a)*1.05,z=player.z+Math.sin(a)*1.05;if(!physics.blocked(x,z,.3,player.y+.55,.9)){this.position.x=x;this.position.z=z;break;}}
 }
 update(dt,time,player,facing){
  if(dt<=0)return;this.time=time;this.floorLevel=player.y;this.pathTimer-=dt;const right={x:Math.cos(facing),z:-Math.sin(facing)},forward={x:Math.sin(facing),z:Math.cos(facing)};
  const goal={x:player.x+right.x*1.05-forward.x*.8,z:player.z+right.z*1.05-forward.z*.8},a={x:this.position.x,y:player.y+1,z:this.position.z},b={x:goal.x,y:player.y+1,z:goal.z};
  const clear=this.physics.castSegment(a,b,.3,false)>.99;
  if(!clear&&this.pathTimer<=0){const wrapper={blocked:(x,z)=>this.physics.blocked(x,z,.33,this.floorLevel+.55,.9)};this.nav=new NavGrid(wrapper,1.2,this.physics.bound??196);this.path=this.nav.path(this.position,goal);this.pathTimer=.7;}
  if(clear)this.path=[];let target=this.path[0]??goal;if(Math.hypot(target.x-this.position.x,target.z-this.position.z)<.35&&this.path.length){this.path.shift();target=this.path[0]??goal;}
  const dx=target.x-this.position.x,dz=target.z-this.position.z,d=Math.hypot(dx,dz),gap=Math.hypot(player.x-this.position.x,player.z-this.position.z),speed=Math.min(8.5,Math.max(0,d*.9+Math.max(0,gap-2)*1.7));
  this.state=this.path.length?'AVOID':speed>.25?'FOLLOW':'HOVER';const blend=1-Math.exp(-7*dt);this.velocity.x+=((d>.14?dx/d*speed:0)-this.velocity.x)*blend;this.velocity.y+=((d>.14?dz/d*speed:0)-this.velocity.y)*blend;
  this.scratch.set(this.position.x,player.y+.55,this.position.z);this.physics.move(this.scratch,this.velocity.x*dt,this.velocity.y*dt,.3,.9);this.position.x=this.scratch.x;this.position.z=this.scratch.z;this.position.y+=(player.y+1.05+Math.sin(time*3)*.055-this.position.y)*(1-Math.exp(-6*dt));
  const desired=Math.atan2(player.x-this.position.x,player.z-this.position.z);this.root.rotation.y+=Math.atan2(Math.sin(desired-this.root.rotation.y),Math.cos(desired-this.root.rotation.y))*blend;this.root.rotation.z=-Math.min(.12,this.velocity.length()*.015)*Math.sin(time*1.3);
  const rig=this.root.userData.rig,blink=time%5.2>5.04?.12:1,talk=rig.speaking?Math.sin(time*18)*.012:0;
  rig.head.rotation.x=Math.sin(time*1.7)*.06+(rig.speaking?Math.sin(time*8)*.025:0);rig.head.rotation.z=Math.sin(time*1.1)*.07+(rig.expression==='curious'?.09:0);rig.ring.rotation.z+=dt;
  rig.eyes.forEach((eye,i)=>{eye.scale.y=(rig.expression==='happy'?.033:.062)*blink;eye.scale.x=rig.expression==='concerned'?.04:.048;rig.brows[i].rotation.z=rig.expression==='concerned'?(i===0?-.3:.3):rig.expression==='happy'?(i===0?.2:-.2):0;});
  rig.smile.scale.y=rig.speaking?1+talk*24:rig.expression==='concerned'?.35:1;rig.smile.position.y=-.027-talk;
  rig.arms.forEach((arm,i)=>arm.rotation.x=Math.sin(time*2+i)*.08+(rig.speaking&&i===1?-.65:0));rig.jet.scale.y=.038+Math.sin(time*11)*.008;rig.core.material.emissiveIntensity=1.5+(rig.speaking?Math.sin(time*15)*.4:0);
  const scanning=time<rig.scanUntil;rig.holo.visible=scanning||rig.speaking;rig.scan.visible=scanning&&!this.lowQuality;rig.holo.rotation.z=Math.sin(time*1.1)*.1;rig.holo.scale.setScalar(.9+Math.sin(time*3)*.035);rig.scan.rotation.z=time*.8;rig.scan.material.opacity=.08+Math.sin(time*4)*.025;
 }
 hint(hit){if(!hit)return null;if(hit.type==='door')return `${hit.name}. Есіктің алдында E бас. Ішіндегі операция терминалын зерттейміз.`;if(hit.type==='terminal')return 'Терминал дайын. E басып тапсырманы аш. Шешіміңнің себебін де тексер.';if(hit.type==='bus')return 'N07 аялдамасы. E бассаң, автобустың күйін айтамын. Жолға шыққанда абай бол.';if(hit.type==='exit')return 'Қалаға оралу үшін есік жанында E бас.';return null;}
}
