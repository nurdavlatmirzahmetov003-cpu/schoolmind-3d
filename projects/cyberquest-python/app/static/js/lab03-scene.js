import * as THREE from '../vendor/three-0.180.0/three.module.min.js';

const city='/static/assets/labs/lab01-observatory/city-window.webp';
const violet='#c79aff', cyan='#66eaff', ink='#10142f';
const TAU=Math.PI*2;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

function texture(width,height,draw){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

function rect(ctx,x,y,w,h,r,fill,stroke){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}

function bloom(ctx,x,y,r,color){
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color);gradient.addColorStop(1,'#00000000');
  ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
}

function shield(ctx,x,y,r,lock=true){
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);
  ctx.shadowBlur=21;ctx.shadowColor='#9866ff';ctx.lineWidth=.036;
  ctx.strokeStyle='#d6bbff';ctx.fillStyle='#967afe33';
  for(const scale of [1,.84]){
    ctx.save();ctx.scale(scale,scale);
    ctx.beginPath();ctx.moveTo(0,-.6);ctx.quadraticCurveTo(.24,-.47,.48,-.42);
    ctx.lineTo(.45,.02);ctx.quadraticCurveTo(.4,.39,0,.62);
    ctx.quadraticCurveTo(-.4,.39,-.45,.02);ctx.lineTo(-.48,-.42);
    ctx.quadraticCurveTo(-.24,-.47,0,-.6);ctx.closePath();
    if(lock)ctx.fill();
    ctx.stroke();ctx.restore();
    if(!lock)break;
    ctx.strokeStyle='#7fe5ff';
  }
  if(lock){
    ctx.strokeStyle='#b7eeff';ctx.fillStyle='#685eea';ctx.shadowColor='#23ddff';
    ctx.beginPath();ctx.arc(0,-.07,.11,Math.PI,0);ctx.stroke();
    rect(ctx,-.17,-.055,.34,.25,.035,ctx.fillStyle,ctx.strokeStyle);
    ctx.fillStyle='#1d245d';ctx.beginPath();ctx.arc(0,.034,.04,0,TAU);ctx.fill();ctx.fillRect(-.018,.039,.036,.057);
  }
  ctx.restore();
}

function wifi(ctx,x,y,r){
  ctx.save();ctx.strokeStyle='#87f3ff';ctx.fillStyle='#87f3ff';ctx.lineWidth=r*.105;ctx.lineCap='round';
  ctx.shadowColor='#58e6ff';ctx.shadowBlur=14;
  for(const f of [1,.73,.44]){ctx.beginPath();ctx.arc(x,y,r*f,Math.PI*1.23,Math.PI*1.77);ctx.stroke();}
  ctx.beginPath();ctx.arc(x,y-r*.09,r*.072,0,TAU);ctx.fill();ctx.restore();
}

function routerArt(ctx,x,y,size){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  ctx.shadowColor='#9571ff';ctx.shadowBlur=21;ctx.lineWidth=.012;
  ctx.strokeStyle='#aa91fa';ctx.fillStyle='#1c2854';ctx.beginPath();
  ctx.ellipse(0,.22,.74,.135,0,0,TAU);ctx.stroke();ctx.shadowBlur=0;
  const body=ctx.createLinearGradient(0,-.05,0,.32);
  body.addColorStop(0,'#8f8acc');body.addColorStop(.46,'#322755');body.addColorStop(1,'#121a35');
  rect(ctx,-.5,.045,1,.21,.065,body,'#d8b5ff');
  ctx.strokeStyle='#9fd9ff';ctx.lineWidth=.038;ctx.lineCap='round';
  for(const side of [-1,1]){
    ctx.beginPath();ctx.moveTo(side*.41,.07);ctx.lineTo(side*.48,-.43);ctx.stroke();
    ctx.strokeStyle='#201b38';ctx.lineWidth=.025;ctx.beginPath();ctx.moveTo(side*.41,.07);ctx.lineTo(side*.48,-.43);ctx.stroke();
    ctx.strokeStyle='#9fd9ff';ctx.lineWidth=.038;
  }
  for(let i=0;i<8;i++){
    ctx.fillStyle='#65eeff';ctx.shadowBlur=11;ctx.shadowColor='#34cfff';
    ctx.beginPath();ctx.arc(-.27+i*.068,.173,.014,0,TAU);ctx.fill();
  }
  ctx.restore();
}

function orbit(ctx,cx,cy,rx,ry,rotation,phase){
  ctx.save();ctx.strokeStyle='#776fff88';ctx.lineWidth=1.4;
  ctx.translate(cx,cy);ctx.rotate(rotation);
  ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,TAU);ctx.stroke();
  const x=Math.cos(phase)*rx,y=Math.sin(phase)*ry;
  bloom(ctx,x,y,19,'#4cbaff8a');
  ctx.fillStyle='#d8f9ff';ctx.beginPath();ctx.arc(x,y,4,0,TAU);ctx.fill();
  ctx.restore();
}

const land=[
  [[-166,64],[-129,72],[-56,67],[-61,48],[-81,31],[-97,16],[-116,26],[-129,50]],
  [[-82,11],[-50,6],[-36,-8],[-54,-40],[-69,-54],[-78,-20]],
  [[-13,38],[12,34],[43,13],[34,-22],[18,-34],[-5,-8],[-17,13]],
  [[-10,55],[18,71],[60,75],[140,61],[177,55],[155,32],[118,17],[102,7],[86,24],[69,7],[56,23],[46,30],[26,41],[8,41]],
  [[114,-23],[127,-13],[151,-19],[154,-37],[134,-43],[113,-33]],
  [[-65,70],[-43,82],[-22,73],[-40,61]],
];

function inside(x,y,points){
  let yes=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
  }
  return yes;
}

function globe(ctx,cx,cy,r){
  ctx.save();
  const shade=ctx.createRadialGradient(cx-r*.25,cy-r*.28,0,cx,cy,r);
  shade.addColorStop(0,'#1f58b0a0');shade.addColorStop(.82,'#171a4b87');shade.addColorStop(1,'#3882ee');
  ctx.fillStyle=shade;ctx.strokeStyle='#6bc4fc';ctx.lineWidth=2;ctx.shadowBlur=22;ctx.shadowColor='#3e72ff';
  ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fill();ctx.stroke();ctx.clip();ctx.shadowBlur=0;
  ctx.strokeStyle='#62a7fd48';ctx.lineWidth=.8;
  for(const f of [.22,.44,.66,.88]){
    ctx.beginPath();ctx.ellipse(cx,cy,r*f,r,0,0,TAU);ctx.stroke();
    ctx.beginPath();ctx.ellipse(cx,cy,r,r*f,0,0,TAU);ctx.stroke();
  }
  for(let lat=-66;lat<=84;lat+=2.7)for(let lon=-175;lon<=179;lon+=2.65){
    const a=(lon-4)*Math.PI/180,b=lat*Math.PI/180;
    const z=Math.cos(b)*Math.cos(a);
    if(z<0||!land.some(points=>inside(lon,lat,points)))continue;
    ctx.fillStyle=`rgba(134,211,255,${.3+z*.56})`;
    ctx.beginPath();ctx.arc(cx+Math.cos(b)*Math.sin(a)*r,cy-Math.sin(b)*r,1.45+z*.62,0,TAU);ctx.fill();
  }
  ctx.restore();
}

function boardArt(){
  return texture(1400,650,(ctx,w,h)=>{
    const bg=ctx.createLinearGradient(0,0,w,h);
    bg.addColorStop(0,'#15132e');bg.addColorStop(.47,'#121637');bg.addColorStop(1,'#302452');
    ctx.lineWidth=5;rect(ctx,7,7,w-14,h-14,74,bg,'#aa75eb');
    ctx.save();ctx.beginPath();ctx.roundRect(9,9,w-18,h-18,72);ctx.clip();
    bloom(ctx,65,494,300,'#6322a689');bloom(ctx,1230,405,380,'#5047b58a');bloom(ctx,1260,594,167,'#db6be880');bloom(ctx,126,0,232,'#a675e883');
    globe(ctx,1115,394,255);
    for(let i=0;i<5;i++)orbit(ctx,1120,386,354-i*12,57+i*15,-.65+i*.37,.62+i*1.16);
    shield(ctx,1220,370,190);
    ctx.restore();
    ctx.shadowBlur=24;ctx.shadowColor='#a23aff';ctx.lineWidth=3;
    const chip=ctx.createLinearGradient(135,90,570,193);chip.addColorStop(0,'#7132b6');chip.addColorStop(1,'#2c2465');
    ctx.beginPath();ctx.moveTo(174,94);ctx.lineTo(531,94);ctx.lineTo(567,139);ctx.lineTo(531,186);ctx.lineTo(174,186);ctx.lineTo(139,139);ctx.closePath();
    ctx.fillStyle=chip;ctx.fill();ctx.strokeStyle='#ddaaff';ctx.stroke();ctx.shadowBlur=0;
    ctx.beginPath();ctx.moveTo(208,111);ctx.lineTo(235,140);ctx.lineTo(208,168);ctx.lineTo(184,140);ctx.closePath();ctx.fillStyle='#edbcff';ctx.fill();
    ctx.beginPath();ctx.moveTo(184,140);ctx.lineTo(235,140);ctx.lineTo(208,168);ctx.closePath();ctx.fillStyle='#9b54e6';ctx.fill();
    ctx.font='italic 750 59px Segoe UI, sans-serif';ctx.fillStyle='#fff';ctx.fillText('LAB-03',260,160);
    ctx.font='750 94px Segoe UI, sans-serif';ctx.fillText('Желілік',150,303);ctx.fillText('қауіпсіздік',150,408);
    ctx.strokeStyle='#56e8ff';ctx.lineWidth=6;ctx.shadowBlur=16;ctx.shadowColor='#57d9ff';ctx.beginPath();ctx.moveTo(155,454);ctx.lineTo(343,454);ctx.stroke();ctx.shadowBlur=0;
    ctx.font='34px Segoe UI, sans-serif';ctx.fillStyle='#e5e6ff';
    ctx.fillText('Желіні қауіпсіз конфигурациялап,',155,516);ctx.fillText('қатерлерден қорғауды үйреніңіз.',155,562);
  });
}

function displayArt(kind){
  return texture(1024,548,(ctx,w,h)=>{
    const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#0a122e');bg.addColorStop(1,'#23194d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);bloom(ctx,560,443,450,'#4e2cb578');
    ctx.strokeStyle='#3f4f8755';ctx.lineWidth=2;ctx.strokeRect(20,20,w-40,h-40);
    for(let i=0;i<14;i++){
      const y=48+i*27;
      ctx.fillStyle=i%3===0?'#849cef67':'#427dda47';
      ctx.fillRect(40,y,21+(i*23)%120,2);
      ctx.fillRect(857,y,16+(i*13)%110,2);
    }
    if(kind==='main'){
      ctx.save();ctx.globalAlpha=.35;globe(ctx,169,225,102);globe(ctx,879,218,99);ctx.restore();
      orbit(ctx,502,304,461,77,.07,3.45);orbit(ctx,505,300,487,73,-.09,.61);
      shield(ctx,512,63,47,false);
      ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='750 49px Segoe UI,sans-serif';ctx.fillText('CyberQuest OS',512,139);
      ctx.font='26px Segoe UI,sans-serif';ctx.fillStyle='#dce7fb';ctx.fillText('LAB-03 · Желілік қауіпсіздік',512,180);
      wifi(ctx,509,306,78);routerArt(ctx,509,352,235);shield(ctx,724,367,94);
    }else if(kind==='network'){
      const nodes=[[244,145],[776,145],[236,426],[772,425]];
      ctx.strokeStyle='#4bdfff';ctx.shadowBlur=13;ctx.shadowColor='#29dbff';ctx.lineWidth=5;
      nodes.forEach(([x,y])=>{ctx.beginPath();ctx.moveTo(507,285);ctx.lineTo(x,y);ctx.stroke();});
      ctx.shadowBlur=0;wifi(ctx,508,134,74);routerArt(ctx,512,282,250);
      nodes.forEach(([x,y],i)=>{
        rect(ctx,x-56,y-43,i===2?56:108,75,6,'#3b2777',i%2?violet:cyan);
        ctx.fillStyle=i%2?violet:cyan;ctx.fillRect(x-18,y+37,41,9);
      });
    }else{
      shield(ctx,260,189,175);
      rect(ctx,492,68,466,256,20,'#26204d','#625794');
      ctx.strokeStyle='#9772da60';ctx.lineWidth=2;
      for(let y=123;y<288;y+=39){ctx.beginPath();ctx.moveTo(511,y);ctx.lineTo(936,y);ctx.stroke();}
      for(let i=0;i<9;i++){
        ctx.fillStyle=i%3?'#8e55cf':'#ce81ff';ctx.fillRect(535+i*40,275-(30+i*13+(i%3)*17),20,30+i*13+(i%3)*17);
      }
      for(let i=0;i<3;i++)for(const x of [72,522]){
        rect(ctx,x,357+i*46,421,35,9,'#18314d','#3e6d994e');
        ctx.fillStyle='#66f7d5';ctx.beginPath();ctx.arc(x+21,374+i*46,5,0,TAU);ctx.fill();
        ctx.fillStyle='#7995bc';ctx.fillRect(x+44,373+i*46,83+i*49,4);
      }
    }
  });
}

export function buildLab03(scene,onRefresh){
  const room=new THREE.Group();scene.add(room);
  const standard=(color,roughness=.48,metalness=.26)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const lit=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
  const dark=standard(0x1a1b2a,.37,.48), aluminum=standard(0x39394d,.25,.65);
  const black=standard(0x111323,.57,.25), deskFinish=standard(0x54516e,.31,.48);
  const leather=standard(0x222536,.65,.16), trim=standard(0x675878,.36,.55);
  const purple=lit(0xdba4ff), indigo=lit(0x9065ef), aqua=lit(0x63e8ff), white=lit(0xf5dcff), amber=lit(0xffb99d);
  const ledMap=texture(96,96,(ctx,w,h)=>bloom(ctx,w/2,h/2,w/2,'#ffffffcc'));
  const boxGeo=new THREE.BoxGeometry();
  let alive=true;
  function mesh(geometry,material,x,y,z,parent=room){
    const item=new THREE.Mesh(geometry,material);item.position.set(x,y,z);parent.add(item);return item;
  }
  function group(x,y,z,parent=room){
    const item=new THREE.Group();item.position.set(x,y,z);parent.add(item);return item;
  }
  function box(x,y,z,w,h,d,mat,parent){
    const item=mesh(boxGeo,mat,x,y,z,parent);item.scale.set(w,h,d);return item;
  }
  function rounded(x,y,z,w,h,d,r,mat,parent){
    const s=new THREE.Shape(),a=w/2,b=h/2;
    s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);
    s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
    const depth=Math.max(.005,d-.047);
    const geo=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.018,bevelThickness:.023,bevelSegments:2,curveSegments:5});
    geo.translate(0,0,-depth/2);return mesh(geo,mat,x,y,z,parent);
  }
  function cyl(x,y,z,rt,rb,h,mat,parent,segments=40,open=false){
    return mesh(new THREE.CylinderGeometry(rt,rb,h,segments,1,open),mat,x,y,z,parent);
  }
  function bar(a,b,r,mat,parent){
    const p=v(...a),q=v(...b),center=p.clone().add(q).multiplyScalar(.5);
    const item=cyl(center.x,center.y,center.z,r,r,p.distanceTo(q),mat,parent,9);
    item.quaternion.setFromUnitVectors(v(0,1,0),q.sub(p).normalize());return item;
  }
  function plane(x,y,z,w,h,mat,parent){return mesh(new THREE.PlaneGeometry(w,h),mat,x,y,z,parent);}
  function painted(map,transparent=false){
    return new THREE.MeshBasicMaterial({map,transparent,depthWrite:!transparent,toneMapped:false});
  }
  function glow(x,y,z,size,color,opacity=.4,parent=room,scaleY=1){
    const mat=new THREE.SpriteMaterial({map:ledMap,color,opacity,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const sprite=new THREE.Sprite(mat);sprite.position.set(x,y,z);sprite.scale.set(size,size*scaleY,1);parent.add(sprite);return sprite;
  }
  function hoop(x,y,z,r,thickness,mat,parent=room){
    const item=mesh(new THREE.TorusGeometry(r,thickness,10,100),mat,x,y,z,parent);item.rotation.x=-Math.PI/2;return item;
  }
  function light(x,y,z,color,intensity,distance){
    const lamp=new THREE.PointLight(color,intensity,distance,2);lamp.position.set(x,y,z);room.add(lamp);return lamp;
  }
  scene.background=new THREE.Color(0x0d1028);
  scene.add(new THREE.HemisphereLight(0xc6d9ff,0x241333,2.03));
  const key=new THREE.DirectionalLight(0xe6d7ff,2.25);key.position.set(-2,6,5);scene.add(key);
  light(-5,2.45,-1,0xb63cf6,41,10);
  light(5.5,3.1,-3.45,0x51b5ff,50,11);
  light(.8,3.6,2.7,0x8352ff,22,9);
  light(2.45,.72,.65,0xd978fa,10,6);

  const tiles=texture(1536,1200,(ctx,w,h)=>{
    const floor=ctx.createLinearGradient(0,0,0,h);floor.addColorStop(0,'#181733');floor.addColorStop(1,'#242948');
    ctx.fillStyle=floor;ctx.fillRect(0,0,w,h);
    bloom(ctx,w*.82,h*.56,w*.48,'#6d36b47a');bloom(ctx,w*.12,h*.52,w*.4,'#286dba79');bloom(ctx,w*.49,h*.68,w*.34,'#7132bb78');
    for(let i=0;i<7;i++){
      const x=w*.115+i*w*.13,y=h*(.25+(i%3)*.11);
      ctx.save();ctx.translate(x,y);ctx.scale(.22,1);bloom(ctx,0,0,350,i%2?'#b962f66d':'#53baff57');ctx.restore();
    }
    ctx.strokeStyle='#a9a7f448';ctx.lineWidth=1.6;
    for(let x=0;x<w;x+=79){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=0;y<h;y+=74){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  });
  const floor=plane(0,-.015,2,25,20,painted(tiles));floor.rotation.x=-Math.PI/2;
  hoop(-2.1,.014,2.0,2.45,.016,purple);
  hoop(-.8,.01,-.45,7.95,.024,aqua);
  box(0,5.21,-.8,26,.19,19,black);
  box(-10,2.6,-.8,.22,5.3,19,dark);
  box(10,2.6,-.8,.22,5.3,19,dark);
  box(0,2.5,-4.91,22,5.3,.26,black);
  for(const [radius,y,mat] of [[5.54,5.03,aluminum],[5.62,4.99,white],[5.77,4.98,purple],[6.02,5.13,black],[7.3,5.06,indigo]]){
    hoop(0,y,-1.69,radius,mat===aluminum?.10:.025,mat);
  }
  const fixture=group(.02,4.72,-1.15);
  cyl(0,.26,0,2.61,2.61,.18,black,fixture);
  cyl(0,.03,0,2.26,2.26,.39,aluminum,fixture,96);
  cyl(0,-.211,0,2.15,2.21,.12,standard(0x332951,.37,.55),fixture,96);
  hoop(0,.22,0,2.57,.036,aqua,fixture);hoop(0,.244,0,2.39,.029,purple,fixture);
  hoop(0,-.275,0,2.15,.024,white,fixture);hoop(0,-.313,0,2.05,.017,indigo,fixture);
  hoop(0,-.314,0,1.86,.018,purple,fixture);
  const sign=texture(1024,172,(ctx,w,h)=>{
    ctx.textAlign='center';ctx.font='italic 750 85px Segoe UI,sans-serif';
    ctx.shadowColor='#b52fff';ctx.shadowBlur=27;ctx.fillStyle='#f7e1ff';ctx.fillText('CyberQuest OS',w/2,124);
  });
  mesh(new THREE.CylinderGeometry(2.273,2.273,.34,96,1,true,-.67,1.34),painted(sign,true),0,-.009,0,fixture);
  glow(0,-.333,1.0,2.14,0xba59fa,.58,fixture,.31);
  for(const x of [-6.8,-4.2,4.2,6.8]){box(x,4.98,-2.35,.43,.03,.14,amber);glow(x,4.96,-2.26,.85,0xf3a2cc,.28,room,.35);}

  const cityMaterial=lit(0x223364);
  plane(1.13,2.7,-4.68,16.2,4.9,cityMaterial);
  const cityTexture=new THREE.TextureLoader().load(city,map=>{
    if(!alive){map.dispose();return;}
    map.colorSpace=THREE.SRGBColorSpace;cityMaterial.color.setHex(0xffffff);cityMaterial.map=map;cityMaterial.needsUpdate=true;onRefresh();
  });
  for(const x of [-1.04,0.56,3.15,5.75,8.26,9.7]){
    box(x,2.63,-4.49,.103,4.68,.15,black);
    box(x+.068,2.63,-4.44,.012,4.68,.028,aluminum);
  }
  for(const y of [.36,4.85]){
    box(4.1,y,-4.47,11.65,.14,.34,dark);
    box(4.06,y+.073,-4.29,11.49,.018,.012,aqua);
  }
  const glass=plane(3.53,2.89,-4.35,10.9,3.86,painted(texture(480,190,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,h,w,0);gradient.addColorStop(0,'#4e75f500');gradient.addColorStop(.7,'#7a9dff15');gradient.addColorStop(1,'#6ca8ff45');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  }),true));
  glass.renderOrder=1;

  const board=group(-3.61,3.66,-3);
  board.rotation.y=.22;
  rounded(0,0,-.10,6.18,3.13,.17,.38,aluminum,board);
  plane(0,0,.001,6.20,3.16,painted(boardArt(),true),board);
  box(.12,-1.548,.025,5.70,.017,.015,purple,board);
  glow(-2.63,-1.55,.08,2.2,0xab54ff,.6,board,.27);
  glow(2.5,1.49,-.005,1.6,0xbe73ff,.36,board,.28);
  box(-5.0,.58,-3.35,5.36,1.15,1.22,dark);
  box(-5.0,1.17,-3.33,5.52,.13,1.35,deskFinish);
  box(-5.0,.11,-2.72,5.31,.025,.052,purple);
  for(const x of [-7,-5.72,-4.42,-3.12]){
    box(x,.61,-2.722,1.21,.87,.063,aluminum);
    box(x,.88,-2.673,.65,.024,.04,indigo);
  }
  for(let i=0;i<4;i++)box(-3.89,1.29+i*.052,-2.93,.49,.047,.31,i%2?dark:trim);
  for(let i=0;i<3;i++){
    const x=-5.02+i*.22;
    cyl(x,1.35,-2.95,.065,.065,.25,i%2?trim:aluminum);
    cyl(x,1.50,-2.95,.033,.035,.055,amber);
  }

  function monitor(x,y,z,w,h,kind,angle=0){
    const base=group(x,y,z);base.rotation.y=angle;
    rounded(0,-h*.5-.15,-.09,w*.18,.35,.13,.03,aluminum,base);
    box(0,-h*.5-.30,-.055,w*.32,.045,.42,aluminum,base);
    rounded(0,0,0,w+.12,h+.10,.11,.061,black,base);
    rounded(0,0,-.037,w+.16,h+.13,.086,.08,trim,base);
    const screen=plane(0,0,.066,w,h,painted(displayArt(kind)),base);
    box(0,-h/2-.028,.061,w*.99,.018,.015,indigo,base);
    box(w*.455,-h*.5-.03,.074,.035,.012,.012,aqua,base);
    return screen;
  }

  const table=group(0,0,.25);table.scale.y=.88;
  rounded(0,1.11,0,7.65,1.53,.16,.15,deskFinish,table).rotation.x=-Math.PI/2;
  box(0,1.034,.73,7.55,.055,.09,dark,table);
  box(0,1.006,.778,7.5,.023,.03,purple,table);
  box(-3.34,.54,.06,.23,1.01,1.27,black,table);
  box(.08,.61,-.58,6.55,.85,.16,dark,table);
  rounded(2.37,.50,.079,1.3,.97,1.26,.069,black,table);
  for(let i=0;i<3;i++){
    const y=.87-i*.28;
    rounded(2.37,y,.744,1.21,.24,.065,.045,aluminum,table);
    box(2.37,y+.07,.788,.79,.022,.024,purple,table);
  }
  glow(-1.35,.90,1.05,3.2,0x9957ff,.55,room,.12);
  glow(2.35,.083,1.0,2.55,0xc268ff,.34,room,.15);

  const main=monitor(.1,1.895,-.01,3.13,1.55,'main');
  const left=monitor(-2.25,1.72,-.26,1.53,.92,'network',.16);
  const right=monitor(2.47,1.69,-.24,1.51,.92,'audit',-.19);
  const keyboard=group(-.20,1.102,.625);
  rounded(0,0,0,1.56,.38,.05,.046,black,keyboard).rotation.x=-Math.PI/2;
  const keycap=standard(0x453768,.52,.24);
  const keys=new THREE.InstancedMesh(boxGeo,keycap,67);
  const transform=new THREE.Object3D();
  let count=0;
  for(let row=0;row<5;row++)for(let col=0;col<14;col++){
    if(row===4&&col>3&&col<7)continue;
    transform.position.set(-.703+col*.106,.035,-.151+row*.071);transform.scale.set(row===4&&col===3?.36:.077,.018,.055);
    transform.updateMatrix();keys.setMatrixAt(count++,transform.matrix);
  }
  keys.count=count;keyboard.add(keys);
  box(0,.016,.174,1.5,.013,.017,indigo,keyboard);
  const mousePad=rounded(1.2,1.076,.619,.92,.51,.033,.055,black);
  mousePad.rotation.x=-Math.PI/2;
  const mouse=mesh(new THREE.SphereGeometry(.13,20,14),aluminum,1.23,1.139,.62);mouse.scale.set(.67,.50,1.14);
  box(1.23,1.20,.66,.021,.017,.035,indigo);
  cyl(-1.87,1.198,.49,.095,.085,.23,aluminum);
  for(let i=0;i<4;i++)bar([-1.90+i*.022,1.23,.49],[-2.00+i*.068,1.51,.48+(i%2)*.025],.013,i===2?amber:dark);
  for(let i=0;i<3;i++)box(2.55,1.095+i*.038,.48,.53-.06*i,.035,.37,i===1?trim:black);
  cyl(1.98,1.16,.59,.084,.084,.17,standard(0x765249,.32,.36));
  cyl(1.98,1.25,.59,.078,.078,.016,amber);glow(1.98,1.26,.59,.49,0xff9f8c,.18);

  const chair=group(-1.78,0,1.96);chair.rotation.y=-.56;
  const seat=rounded(0,.54,0,1.13,1.11,.18,.21,leather,chair);seat.rotation.x=-Math.PI/2;
  const back=group(-.13,1.07,.44,chair);back.rotation.z=.15;back.rotation.x=-.19;
  rounded(0,0,0,1.02,1.32,.18,.24,trim,back);
  rounded(0,.025,.065,.93,1.25,.19,.24,leather,back);
  for(const x of [-.54,.54]){
    bar([x,.52,.13],[x,.75,-.10],.034,aluminum,chair);
    rounded(x,.78,-.102,.15,.076,.61,.05,leather,chair);
  }
  cyl(0,.32,0,.10,.09,.45,aluminum,chair);
  for(let i=0;i<5;i++){
    const a=i*TAU/5,x=Math.sin(a)*.61,z=Math.cos(a)*.61;
    bar([0,.163,0],[x,.103,z],.033,aluminum,chair);
    const wheel=cyl(x,.083,z,.07,.07,.08,black,chair,16);wheel.rotation.z=Math.PI/2;
  }

  const rackGroup=group(6.10,0,-2.93);
  rackGroup.rotation.y=-.13;
  const leds=[];
  function rack(x,z,height){
    const base=group(x,0,z,rackGroup);
    rounded(0,height*.5,0,1.16,height,.88,.076,black,base);
    box(0,height*.52,.48,1.05,height*.86,.05,dark,base);
    box(-.54,height*.51,.474,.044,height*.87,.043,purple,base);
    box(.55,height*.51,.49,.045,height*.87,.06,aluminum,base);
    box(0,height*.964,.472,1.09,.059,.056,white,base);
    glow(-.55,height*.78,.47,1.2,0xb441ff,.46,base,.82);
    for(let i=0;i<13;i++){
      const y=height*.125+i*height*.061;
      box(0,y,.524,.88,height*.048,.035,i%3===0?aluminum:black,base);
      box(-.26,y,.547,.28,.009,.024,i%4===0?purple:aqua,base);
      for(let dot=0;dot<5;dot++){
        const item=box(.115+dot*.058,y,.552,.015,.013,.021,dot%3===0?white:aqua,base);
        if((dot+i)%3===0)leds.push(item);
      }
    }
    return base;
  }
  rack(0,0,3.65);rack(1.32,-.07,3.85);
  box(5.17,1.95,-4.28,.019,3.13,.055,aqua);
  box(7.57,1.98,-4.28,.019,3.6,.055,indigo);

  function plant(x,z,scale){
    const pot=group(x,0,z);pot.scale.setScalar(scale);
    cyl(0,.35,0,.31,.24,.68,aluminum,pot);
    cyl(0,.70,0,.298,.298,.025,black,pot);
    const styles=[0x39572b,0x527038,0x718e3b,0x6b7336,0x425f42].map(c=>standard(c,.66,.09));
    for(let i=0;i<26;i++){
      const turn=i*2.399,spread=.34+Math.sin(i*1.38)**2*.59,top=1.4+Math.sin(i*2.31)**2*.69;
      const start=v((i%3-1)*.031,.70,0),tip=v(Math.cos(turn)*spread,top,Math.sin(turn)*spread);
      const mid=v(tip.x*.46,top+.035,tip.z*.46);
      const curve=new THREE.QuadraticBezierCurve3(start,mid,tip);
      const positions=[],indices=[];
      const width=.095+(i%4)*.026;
      for(let j=0;j<=10;j++){
        const t=j/10,p=curve.getPoint(t),sw=Math.sin(t*Math.PI)*width;
        positions.push(p.x-Math.sin(turn)*sw,p.y-.025*t,p.z+Math.cos(turn)*sw,p.x,p.y+.039*Math.sin(Math.PI*t),p.z,p.x+Math.sin(turn)*sw,p.y-.025*t,p.z-Math.cos(turn)*sw);
        if(j<10){const a=j*3;indices.push(a,a+3,a+4,a,a+4,a+1,a+1,a+4,a+5,a+1,a+5,a+2);}
      }
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
      const mat=styles[i%styles.length];mat.side=THREE.DoubleSide;
      mesh(geo,mat,0,0,0,pot);
    }
  }
  plant(-4.73,.32,1.03);plant(3.86,-1.84,1.19);

  const pedestal=group(4.10,0,1.19);
  cyl(0,.482,0,1.21,1.14,.965,dark,pedestal,64);
  cyl(0,1.00,0,1.23,1.23,.101,deskFinish,pedestal,64);
  hoop(0,.912,0,1.211,.022,purple,pedestal);
  hoop(0,.09,0,1.151,.015,indigo,pedestal);
  glow(-.06,.912,.90,2.64,0xa64cff,.54,pedestal,.14);
  const physicalRouter=group(-.55,1.15,.065,pedestal);
  rounded(0,0,0,1.02,.19,.59,.075,aluminum,physicalRouter);
  box(0,-.015,.307,.87,.077,.018,black,physicalRouter);
  for(let i=0;i<7;i++)box(-.30+i*.077,-.013,.319,.018,.019,.016,aqua,physicalRouter);
  for(const x of [-.41,.41])bar([x,.07,-.20],[x*1.19,.64,-.25],.022,black,physicalRouter);
  const hologram=group(.37,1.12,-.48,pedestal);
  rounded(0,.018,0,.61,.085,.46,.066,aluminum,hologram);
  box(0,.034,.242,.55,.016,.025,purple,hologram);
  const signPlane=plane(0,.455,.017,.82,.91,painted(texture(400,445,(ctx)=>{
    bloom(ctx,200,214,196,'#745ef460');shield(ctx,200,215,290);
  }),true),hologram);
  glow(0,.16,.045,.87,0x865cff,.53,hologram,.43);

  return {main,left,right,floor,router:physicalRouter,rack:rackGroup,hologram:signPlane,leds,resources:[cityTexture,ledMap],detach(){alive=false;}};
}
