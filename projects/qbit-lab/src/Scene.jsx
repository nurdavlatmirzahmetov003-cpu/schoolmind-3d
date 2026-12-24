import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {enrichHardware,batchHardware,setGroupOpacity} from './scene-details.js';

const clamp=THREE.MathUtils.clamp;
export default function Scene({progress=0,free=false,rotate=false,reduced=false,quality='auto',resetView=0,onReady,studio=null}){
 const host=useRef(null),state=useRef({progress,free,rotate,reduced,quality,resetView,studio}),[error,setError]=useState(false);
 state.current={progress,free,rotate,reduced,quality,resetView,studio};
 useEffect(()=>{
  const el=host.current;let renderer,raf,disposed=false;
  try {renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});}catch{setError(true);return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=studio?.95:1.08;el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','Компьютердің интерактивті 3D моделі');
  const scene=new THREE.Scene();scene.background=new THREE.Color(studio?'#20242a':'#090f19');scene.fog=studio?new THREE.Fog('#20242a',18,48):new THREE.Fog('#090f19',8,25);
  const camera=new THREE.PerspectiveCamera(36,1,.03,80);camera.position.set(9,6,13);
  const env=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer),envTarget=pmrem.fromScene(env,.03);scene.environment=envTarget.texture;scene.environmentIntensity=studio?.7:.45;env.dispose();let studioEnv=null;if(studio)new HDRLoader().load('/textures/studio.hdr',texture=>{if(disposed){texture.dispose();return;}studioEnv=pmrem.fromEquirectangular(texture);scene.environment=studioEnv.texture;texture.dispose();});
  scene.add(new THREE.HemisphereLight(0xb5d9ff,0x05080d,.55));
  const light=new THREE.DirectionalLight(0xe7edff,studio?1.7:3.2);light.position.set(2,8,7);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-6;light.shadow.camera.right=6;light.shadow.camera.top=6;light.shadow.camera.bottom=-6;light.shadow.bias=-.0002;light.shadow.normalBias=.015;scene.add(light);
  const rim=new THREE.DirectionalLight(studio?0xdde4ed:0x488dff,studio?1.5:2.6);rim.position.set(-5,3,-2);scene.add(rim);
  const warm=new THREE.PointLight(0xffdcaa,24,20,2);warm.position.set(4,5,1);scene.add(warm);
  const cyan=new THREE.PointLight(studio?0xffe6c4:0x31aaff,studio?3:10,8,2);cyan.position.set(2.6,2,2);scene.add(cyan);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.07;controls.enableZoom=false;controls.enablePan=false;controls.minPolarAngle=.15;controls.maxPolarAngle=Math.PI-.15;controls.enabled=false;controls.target.set(0,1,0);
  const renderTarget=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const composer=new EffectComposer(renderer,renderTarget);composer.addPass(new RenderPass(scene,camera));
  const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),studio?.12:.24,.48,studio?1.8:1.1);composer.addPass(bloom);const outputPass=new OutputPass();composer.addPass(outputPass);
  const mats={black:new THREE.MeshStandardMaterial({color:0x111821,metalness:.65,roughness:.33}),metal:new THREE.MeshStandardMaterial({color:0x88929f,metalness:.9,roughness:.24}),pcb:new THREE.MeshStandardMaterial({color:0x123b37,metalness:.35,roughness:.57}),chip:new THREE.MeshStandardMaterial({color:0x11151c,metalness:.2,roughness:.5}),gold:new THREE.MeshStandardMaterial({color:0xc8a958,metalness:.8,roughness:.26}),blue:new THREE.MeshStandardMaterial({color:0x327afa,emissive:0x1266ff,emissiveIntensity:1.6,metalness:.35,roughness:.3}),glow:new THREE.MeshBasicMaterial({color:0x91d6ff}),dark:new THREE.MeshStandardMaterial({color:0x05080d,roughness:.85})};
  const groups={};const fans=[];
  const group=(id,pos)=>{const g=new THREE.Group();g.position.set(...pos);g.userData.home=g.position.clone();groups[id]=g;scene.add(g);return g;};
  const box=(g,s,p,m=mats.black,r=.025)=>{let geo=r>0?new RoundedBoxGeometry(...s,2,Math.min(r,...s.map(v=>v/3))):new THREE.BoxGeometry(...s);const o=new THREE.Mesh(geo,m);o.position.set(...p);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;};
  const cyl=(g,rad,h,p,m=mats.black)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,h,32),m);o.rotation.x=Math.PI/2;o.position.set(...p);o.castShadow=true;g.add(o);return o;};
  const ring=(g,rad,t,p,m=mats.blue)=>{const o=new THREE.Mesh(new THREE.TorusGeometry(rad,t,10,48),m);o.position.set(...p);g.add(o);return o;};
  const label=(g,text,p,w=.45,h=.15,color='#a1afbe')=>{const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.clearRect(0,0,512,128);ctx.fillStyle=color;ctx.font='600 65px monospace';ctx.textAlign='center';ctx.fillText(text,256,87,460);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));o.position.set(...p);g.add(o);return o;};
  function fan(g,pos,scale=1){
   const f=new THREE.Group();f.position.set(...pos);f.scale.setScalar(scale);g.add(f);
   for(let x of [-.345,.345])box(f,[.064,.75,.12],[x,0,0],mats.black,.014);
   for(let y of [-.345,.345])box(f,[.63,.064,.12],[0,y,0],mats.black,.014);
   ring(f,.318,.032,[0,0,0],mats.black);ring(f,.309,.014,[0,0,.066]);
   const rotor=new THREE.Group();rotor.userData.dynamic=true;f.add(rotor);
   const bladeShape=new THREE.Shape();bladeShape.moveTo(.072,-.028);bladeShape.quadraticCurveTo(.17,-.14,.276,-.092);bladeShape.quadraticCurveTo(.318,-.03,.27,.025);bladeShape.quadraticCurveTo(.18,.09,.08,.037);bladeShape.closePath();
   const bladeGeo=new THREE.ExtrudeGeometry(bladeShape,{depth:.012,bevelEnabled:true,bevelSize:.003,bevelThickness:.002,bevelSegments:1,steps:1,curveSegments:12});
   for(let i=0;i<9;i++){const blade=new THREE.Mesh(bladeGeo.clone(),mats.black);blade.position.z=.045;blade.rotation.z=i*Math.PI*2/9;rotor.add(blade);}bladeGeo.dispose();
   cyl(rotor,.084,.07,[0,0,.064],mats.black);cyl(rotor,.047,.006,[0,0,.103],mats.metal);
   fans.push(rotor);for(let x of [-.323,.323])for(let y of [-.323,.323]){cyl(f,.023,.012,[x,y,.065],mats.metal);box(f,[.026,.005,.002],[x,y,.073],mats.dark,.001);}return f;
  }
  const wood=document.createElement('canvas');wood.width=512;wood.height=512;const wc=wood.getContext('2d');wc.fillStyle='#655142';wc.fillRect(0,0,512,512);for(let i=0;i<800;i++){const v=Math.sin(i*41.71)*.5+.5;wc.strokeStyle=`rgba(${v>.5?'179,150,116':'30,22,18'},${.02+v*.09})`;wc.lineWidth=.5+v*2;wc.beginPath();wc.moveTo(0,i*.67);wc.bezierCurveTo(180,i*.67+Math.sin(i)*7,300,i*.67-4,512,i*.67+3);wc.stroke();}const woodtex=new THREE.CanvasTexture(wood);woodtex.colorSpace=THREE.SRGBColorSpace;woodtex.wrapS=woodtex.wrapT=THREE.RepeatWrapping;woodtex.repeat.set(2,1);
  const desk=group('desk',[0,-.15,0]);box(desk,[10,.22,5],[0,0,.25],new THREE.MeshStandardMaterial({map:woodtex,roughness:.5}),.07);box(desk,[4.8,.027,1.65],[-.5,.13,1.15],mats.dark,.12);for(let x of [-4.5,4.5]){box(desk,[.15,2.5,.15],[x,-1.3,-1.6],mats.black);box(desk,[.15,2.5,.15],[x,-1.3,2.0],mats.black);}
  const mon=group('monitor',[-1.2,1.65,-.55]);box(mon,[3.65,2.15,.14],[0,0,0],mats.black,.065);box(mon,[.2,.8,.14],[0,-1.35,-.04],mats.metal);box(mon,[1.0,.08,.68],[0,-1.6,.10],mats.black,.04);
  const screen=document.createElement('canvas');screen.width=1024;screen.height=600;const sc=screen.getContext('2d');sc.fillStyle='#061329';sc.fillRect(0,0,1024,600);const grad=sc.createRadialGradient(520,300,20,520,300,430);grad.addColorStop(0,'#10244d');grad.addColorStop(.5,'#123b77');grad.addColorStop(1,'#050d1d');sc.fillStyle=grad;sc.fillRect(0,0,1024,600);sc.save();sc.translate(520,290);sc.rotate(-.38);for(let i=0;i<30;i++){sc.strokeStyle=`rgba(${90+i*4},${130+i*3},255,${.05+i*.013})`;sc.lineWidth=i%3===0?2:.8;sc.beginPath();sc.ellipse(0,0,160+i*4,100+i*.75,0,0,Math.PI*2);sc.stroke();}sc.restore();sc.fillStyle='#afcaf8';sc.font='18px monospace';sc.fillText('Q B I T   /   L A B',40,48);sc.fillStyle='#c7d6f0';sc.font='13px monospace';sc.fillText('EXPLORE. UNDERSTAND. CREATE.',40,557);const screenTex=new THREE.CanvasTexture(screen);screenTex.colorSpace=THREE.SRGBColorSpace;const panel=new THREE.Mesh(new THREE.PlaneGeometry(3.48,1.96),new THREE.MeshBasicMaterial({map:screenTex}));panel.position.set(0,.025,.076);mon.add(panel);label(mon,'QBIT',[0,-1.035,.078],.28,.055);cyl(mon,.016,.01,[1.65,-1.035,.077],mats.glow);
  const key=group('keyboard',[-1.25,.15,1.22]);box(key,[2.65,.13,.88],[0,0,0],mats.black,.04);box(key,[2.55,.018,.79],[0,.07,0],mats.blue);for(let row=0;row<5;row++)for(let col=0;col<15;col++){if(row===4&&col>3&&col<10)continue;box(key,[.143,.08,.133],[-1.16+col*.166,.1,-.31+row*.154],row===0&&col===0?mats.blue:mats.chip,.016);}box(key,[1.02,.08,.13],[-.04,.1,.306],mats.chip,.018);
  const mouse=group('mouse',[.74,.2,1.18]);const mo=new THREE.Mesh(new THREE.SphereGeometry(1,40,28),mats.black);mo.scale.set(.26,.16,.41);mouse.add(mo);const seam=box(mouse,[.006,.008,.30],[0,.15,-.08],mats.dark,.001);const wheel=cyl(mouse,.055,.055,[0,.16,-.15],mats.metal);wheel.rotation.z=Math.PI/2;box(mouse,[.035,.01,.07],[0,.158,.09],mats.blue,.006);
  const audio=group('audio',[-3.45,.50,-.4]);for(let side=0;side<2;side++){const sg=new THREE.Group();sg.position.x=side*.75;audio.add(sg);box(sg,[.55,1.0,.47],[0,0,0],mats.black,.065);cyl(sg,.16,.03,[0,-.14,.245],mats.dark);ring(sg,.16,.017,[0,-.14,.27],mats.metal);cyl(sg,.07,.035,[0,.24,.25],mats.dark);ring(sg,.075,.008,[0,.24,.27],mats.metal);}
  const ch=group('case',[2.5,1.45,-.25]);box(ch,[1.7,.1,1.7],[0,-1.35,0]);box(ch,[1.7,.1,1.7],[0,1.45,0]);box(ch,[1.7,2.8,.08],[0,.05,-.82]);for(let x of [-.81,.81])for(let z of [-.80,.80])box(ch,[.075,2.82,.075],[x,.05,z],studio?mats.black:mats.metal,.012);for(let x of [-.64,.64])for(let z of [-.64,.64])box(ch,[.22,.12,.22],[x,-1.45,z],mats.black,.035);box(ch,[.07,2.75,1.62],[.81,.05,0]);for(let y of [-.72,.13,.98]){const f=fan(ch,[.862,y,0],.95);f.rotation.y=Math.PI/2;}for(let i=0;i<15;i++)box(ch,[1.34,.008,.018],[0,1.506,-.65+i*.089],mats.dark,.002);cyl(ch,.045,.015,[.55,1.51,.56],mats.glow).rotation.x=0;
  const glass=new THREE.MeshPhysicalMaterial({color:0xb4d9ff,transparent:true,opacity:.035,roughness:.015,metalness:0,clearcoat:.2,clearcoatRoughness:.03,side:THREE.DoubleSide,depthWrite:false});const glassPanel=box(ch,[1.54,2.66,.028],[0,.06,.835],glass,.02);glassPanel.userData.dynamic=true;glassPanel.castShadow=false;
  const board=group('board',[2.4,1.77,-.96]);box(board,[1.34,1.88,.055],[0,0,0],mats.chip,.015);
  const boardTex=new THREE.TextureLoader().load('/motherboard.webp');boardTex.colorSpace=THREE.SRGBColorSpace;boardTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const boardFace=new THREE.Mesh(new THREE.PlaneGeometry(1.33,1.87),new THREE.MeshStandardMaterial({map:boardTex,roughness:.6,metalness:.25,envMapIntensity:.4}));boardFace.position.z=.029;board.add(boardFace);
  for(let i=0;i<7;i++){box(board,[.018,.61,.07],[-.53+i*.025,.53,.05],mats.black,.002);box(board,[.43,.018,.06],[-.03,.83-i*.025,.05],mats.black,.002);}for(let i=0;i<4;i++)box(board,[.027,.75,.06],[.36+i*.055,.37,.055],mats.chip,.003);
  box(board,[.43,.43,.06],[-.16,.35,.058],mats.metal,.014);box(board,[.37,.37,.065],[-.16,.35,.065],mats.chip,.012);for(let i=0;i<3;i++)box(board,[.66,.042,.06],[-.14,-.16-i*.32,.05],mats.black,.003);
  const cpu=group('cpu',[2.24,2.12,-.79]);box(cpu,[.43,.43,.035],[0,0,0],mats.pcb,.008);box(cpu,[.35,.35,.052],[0,0,.028],mats.metal,.015);for(let i=0;i<10;i++)for(let j=0;j<10;j++)box(cpu,[.019,.019,.024],[-.16+i*.036,-.16+j*.036,-.03],mats.gold,.002);label(cpu,'QBIT',[0,.065,.057],.23,.06,'#324056');label(cpu,'CORE 08',[0,-.035,.057],.25,.055,'#324056');
  const ram=group('ram',[2.99,2.10,-.78]);for(let n=0;n<2;n++){const r=new THREE.Group();r.position.x=n*.21;ram.add(r);box(r,[.18,.89,.028],[0,0,0],mats.pcb,.005);for(let j=0;j<7;j++){box(r,[.11,.095,.025],[0,-.33+j*.106,.024],mats.chip,.002);box(r,[.11,.095,.025],[0,-.33+j*.106,-.024],mats.chip,.002);}box(r,[.032,.91,.071],[-.075,0,0],mats.black,.007);box(r,[.029,.86,.048],[.073,0,0],mats.black,.007);box(r,[.15,.020,.042],[0,.445,.005],mats.blue,.007);for(let i=0;i<28;i++)if(i!==10)box(r,[.029,.016,.03],[.1,-.405+i*.03,0],mats.gold,.001);label(r,'DDR5',[0,.14,.039],.083,.024,'#93a2b4');label(r,'16 GB',[0,-.09,.039],.084,.021,'#93a2b4');}
  const gpu=group('gpu',[2.41,1.14,-.35]);box(gpu,[1.37,.42,.56],[0,0,0],mats.black,.04);box(gpu,[1.29,.033,.53],[0,.228,0],mats.metal,.008);for(let i=0;i<25;i++)box(gpu,[.025,.30,.48],[-.59+i*.05,0,0],mats.metal,.001);for(let x of [-.40,.40]){const f=fan(gpu,[x,0,.31],.52);}box(gpu,[1.1,.018,.018],[0,.208,.30],mats.blue,.003);label(gpu,'QBIT // GRAPHICS',[0,.15,.305],.72,.07);box(gpu,[.70,.09,.035],[0,.29,-.18],mats.gold,.001);
  const ssd=group('ssd',[2.24,1.63,-.78]);box(ssd,[.63,.20,.02],[0,0,0],mats.pcb,.005);for(let i=0;i<3;i++)box(ssd,[.14,.14,.025],[-.20+i*.19,0,.02],mats.chip,.006);box(ssd,[.035,.16,.018],[.33,0,0],mats.gold,.001);label(ssd,'NVMe',[0,0,.038],.30,.07);
  const psu=group('psu',[2.50,.38,-.25]);box(psu,[1.40,.48,1.40],[0,0,0],mats.black,.035);for(let i=0;i<15;i++)box(psu,[.038,.32,.008],[-.57+i*.08,0,.706],mats.metal,.001);label(psu,'650 W',[0,0,.715],.44,.15);const pf=fan(psu,[0,.25,0],1);pf.rotation.x=-Math.PI/2;
  const cooler=group('cooler',[2.24,2.12,-.35]);for(let i=0;i<16;i++)box(cooler,[.58,.024,.37],[0,-.23+i*.032,-.05],mats.metal,.002);fan(cooler,[0,0,.20],.80);
  enrichHardware(groups,mats,{box,cyl,ring,label});
  if(studio){
   const loader=new THREE.TextureLoader();
   const woodMap=loader.load('/textures/wood-color.jpg');woodMap.colorSpace=THREE.SRGBColorSpace;
   const woodNormal=loader.load('/textures/wood-normal.jpg');const woodRough=loader.load('/textures/wood-rough.jpg');
   for(const tex of [woodMap,woodNormal,woodRough]){tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1.7,1);tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}
   const tabletop=desk.children.find(o=>o.isMesh&&o.material.map===woodtex);
   tabletop.material.map=woodMap;tabletop.material.normalMap=woodNormal;tabletop.material.normalScale.set(.10,.10);tabletop.material.roughnessMap=woodRough;tabletop.material.roughness=1;
   // Sculpt the mouse shell from cross sections instead of an ellipsoid.
   const shape=[];const sections=32,sides=40;
   for(let i=0;i<=sections;i++){const u=i/sections;const z=(u-.5)*.80;const width=.245*Math.pow(Math.sin(Math.PI*u),.34)*(1-.10*Math.sin(u*Math.PI*2));const height=.155*Math.pow(Math.sin(Math.PI*u),.48);for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2;shape.push(Math.cos(a)*width,Math.sin(a)>0?Math.sin(a)*height:Math.sin(a)*.018,z);}}
   const indices=[];for(let i=0;i<sections;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,b,a+1,b+1);}const shell=new THREE.BufferGeometry();shell.setAttribute('position',new THREE.Float32BufferAttribute(shape,3));shell.setIndex(indices);shell.computeVertexNormals();mo.geometry.dispose();mo.geometry=shell;mo.scale.set(1,1,1);
   // Add case mesh ventilation with real perforations.
   const meshPanel=new THREE.Group();meshPanel.userData.dynamic=true;meshPanel.name='airflow-panel';
   for(let i=0;i<26;i++)box(meshPanel,[.011,2.56,.018],[-.69+i*.055,.06,.84],mats.black,.001);
   for(let i=0;i<43;i++)box(meshPanel,[1.4,.01,.018],[0,-1.2+i*.06,.84],mats.black,.001);
   ch.add(meshPanel);
  }
  batchHardware(groups);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:studio?0x131619:0x010307,roughness:.8,metalness:0,envMapIntensity:.1}));floor.rotation.x=-Math.PI/2;floor.position.y=-2.8;floor.receiveShadow=true;scene.add(floor);
  const specs=[
   {id:'desk',target:[0,1,0],offset:[7.7,4.6,12.8]},
   {id:'monitor',target:[-1.2,1.6,-.55],offset:[1.2,1,5.6]},
   {id:'keyboard',target:[-1.25,.24,1.22],offset:[.8,2.7,2.3]},
   {id:'mouse',target:[.74,.2,1.18],offset:[.8,.9,1.5]},
   {id:'audio',target:[-3.44,.5,-.4],offset:[1.4,.55,3.8]},
   {id:'case',target:[2.5,1.6,-.25],offset:[3.2,1.9,5.1]},
   {id:'board',target:[2.4,1.77,-.20],offset:[1.15,.50,4.9]},
   {id:'cpu',target:[2.24,2.12,.76],offset:[.55,.4,1.5]},
   {id:'ram',target:[3.08,2.1,.77],offset:[.65,.18,2.1]},
   {id:'gpu',target:[2.41,1.14,1.20],offset:[1.5,.75,2.6]},
   {id:'ssd',target:[2.24,1.63,.77],offset:[.4,.4,1.4]},
   {id:'psu',target:[2.5,.38,1.30],offset:[2.2,1.3,3.2]},
   {id:'cooler',target:[2.24,2.12,1.20],offset:[.9,.7,1.8]}
  ];
  if(studio){
   // A neutral photographic studio, with broad practical light and contact shadows.
   const fill=new THREE.DirectionalLight(0xfff4df,1.3);fill.position.set(-6,6,5);scene.add(fill);
   mats.blue.emissiveIntensity=.35;
   groups.audio.visible=false;
  }
  let lastFinish='',lastRgb='',lastFocus='',lastProducts='',explodeFactor=0,glassOpen=0;
  const studioSteps=['case','board','cpu','ram','ssd','psu','gpu','cooler','monitor','keyboard','mouse'];
  const target=new THREE.Vector3(),camPos=new THREE.Vector3(),fromTarget=new THREE.Vector3(),toTarget=new THREE.Vector3(),fromOffset=new THREE.Vector3(),toOffset=new THREE.Vector3(),position=new THREE.Vector3();
  let last=performance.now(),currentProgress=state.current.progress,lastFree=false,lastChapter=-1,inView=true,lastQuality='',lastReset=0,freeTransition=0;
  const pointer=new THREE.Vector2(),smoothedPointer=new THREE.Vector2();
  const pointerMove=e=>{const rect=el.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width-.5,(e.clientY-rect.top)/rect.height-.5);};
  const pointerLeave=()=>pointer.set(0,0);el.addEventListener('pointermove',pointerMove);el.addEventListener('pointerleave',pointerLeave);
  const visibilityObserver=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;});visibilityObserver.observe(el);
  function resize(){const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h);composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}const ro=new ResizeObserver(resize);ro.observe(el);resize();
  const onLost=e=>{e.preventDefault();setError(true);};renderer.domElement.addEventListener('webglcontextlost',onLost);
  const internals=['board','cpu','ram','gpu','ssd','psu','cooler'];
  const opacityAt=(key,n)=>n===0?1:n===5?(key==='desk'?.32:['case',...internals].includes(key)?1:0):n===6?(internals.includes(key)?1:0):key===specs[n].id?1:0;
  const exploded={board:[0,0,0],cpu:[-.18,.1,.72],ram:[.40,.12,.52],gpu:[-.08,-.08,.87],ssd:[-.36,-.03,.48],psu:[0,-.05,.25],cooler:[-.46,.28,1.25]};
  const displacement=(key,n,out)=>{out.set(0,0,0);if(n===6&&exploded[key])out.fromArray(exploded[key]);if(n>6&&key===specs[n].id)out.set(0,0,1.55);return out;};
  const da=new THREE.Vector3(),db=new THREE.Vector3();
  function tick(now){
   if(disposed)return;raf=requestAnimationFrame(tick);if(document.hidden||!inView){last=now;return;}
   const dt=Math.min((now-last)/1000,.05);last=now;const s=state.current;
   if(lastQuality!==s.quality){const low=s.quality==='low'||(s.quality==='auto'&&(el.clientWidth<600||navigator.hardwareConcurrency<5));renderer.setPixelRatio(Math.min(devicePixelRatio,low?1:1.6));composer.setPixelRatio(renderer.getPixelRatio());bloom.enabled=!low;renderer.shadowMap.enabled=!low;lastQuality=s.quality;resize();}
   if(s.studio){
    const cfg=s.studio;
    const productKey=JSON.stringify(cfg.products);
    if(productKey!==lastProducts){
     groups.monitor.scale.setScalar((cfg.products.monitor.size||27)/27);
     groups.keyboard.scale.x=cfg.products.keyboard.scale||1;
     groups.gpu.scale.x=cfg.products.gpu.scale||1;
     groups.mouse.scale.set(1,1,cfg.products.mouse.id==='dex'?1.06:1);
     lastProducts=productKey;
    }
    if(lastFinish!==cfg.finish||lastRgb!==cfg.rgb){
     const colour=cfg.finish==='white'?0xc5c5be:cfg.finish==='silver'?0x777e83:0x171a1d;
     for(const key of ['case','keyboard','mouse','monitor','gpu','cooler','psu'])for(const m of groups[key].userData.materials||[]){
      if(m.bumpMap&&m.metalness<.8){m.color.setHex(colour);m.roughness=cfg.finish==='silver'?.29:.46;}
      if(m.emissive&&m.emissive.getHex()!==0){m.color.set(cfg.rgb);m.emissive.set(cfg.rgb);m.emissiveIntensity=.45;}
     }
     lastFinish=cfg.finish;lastRgb=cfg.rgb;
    }
    const phase=cfg.phase;
    explodeFactor=THREE.MathUtils.damp(explodeFactor,cfg.exploded?1:0,5,dt);
    const effectiveFocus=phase<1?(phase>.09&&phase<.69?'pc':'setup'):cfg.focus;
    const pcView=effectiveFocus==='pc';
    groups.audio.visible=false;setGroupOpacity(groups.desk,pcView?.06:1);
    for(const [index,key] of studioSteps.entries()){
     const g=groups[key];const t=clamp((phase*13-1-index)/1.0,0,1);const ease=1-Math.pow(1-t,3);
     setGroupOpacity(g,t===0?0:1);
     g.position.copy(g.userData.home);
     if(key==='monitor')g.position.y+=(g.scale.y-1)*1.65;
     g.position.y+=(1-ease)*(key==='monitor'?4:2.5);
     g.position.z+=(1-ease)*1.5;
     g.rotation.y=(1-ease)*.24;
     if(explodeFactor>.001&&internals.includes(key)){const d=exploded[key];if(d){g.position.x+=d[0]*1.6*explodeFactor;g.position.y+=d[1]*2*explodeFactor;g.position.z+=d[2]*2*explodeFactor;}}
     if(pcView&&['monitor','keyboard','mouse'].includes(key))g.visible=false;
    }
    const open=cfg.exploded||phase<.71;
    glassOpen=THREE.MathUtils.damp(glassOpen,open?1:0,5,dt);
    glassPanel.visible=glassOpen<.98;
    glassPanel.position.set(-glassOpen*1.5,.06,.835+glassOpen);glassPanel.rotation.y=-glassOpen*.65;
    if(cfg.products.case.id==='air')glassPanel.visible=false;
    const meshPanel=groups.case.getObjectByName('airflow-panel');if(meshPanel)meshPanel.visible=cfg.products.case.id==='air'&&!open;
    if(lastFocus!==effectiveFocus||s.resetView!==lastReset){freeTransition=1.2;lastFocus=effectiveFocus;lastReset=s.resetView;}
    if(freeTransition>0){
     target.set(...(pcView?[2.4,1.5,-.1]:[0,.55,0]));
     const distance=camera.aspect<1?1.85:1;
     camPos.copy(target).add(new THREE.Vector3(...(pcView?[4,2.0,6.7]:[8,5.1,12.6])).multiplyScalar(distance));
     camera.position.lerp(camPos,Math.min(1,dt*5));controls.target.lerp(target,Math.min(1,dt*5));freeTransition-=dt;
    }
    controls.enabled=true;controls.enableZoom=true;controls.minDistance=pcView?3:7;controls.maxDistance=camera.aspect<1?38:25;controls.maxPolarAngle=Math.PI*.49;
    controls.autoRotate=cfg.rotate&&!s.reduced&&phase>=1;controls.autoRotateSpeed=.6;controls.update();
    renderer.domElement.style.touchAction='none';
    if(!s.reduced)fans.forEach(f=>f.rotation.z-=dt*5);
    composer.render();return;
   }
   currentProgress=s.reduced?s.progress:THREE.MathUtils.damp(currentProgress,s.progress,7,dt);
   const a=clamp(Math.floor(currentProgress),0,12),b=Math.min(a+1,12),n=clamp(Math.round(currentProgress),0,12);
   const t=THREE.MathUtils.smoothstep(currentProgress-a,.18,.82);
   Object.entries(groups).forEach(([key,g])=>{
    const opacity=THREE.MathUtils.lerp(opacityAt(key,a),opacityAt(key,b),t);setGroupOpacity(g,opacity);
    displacement(key,a,da);displacement(key,b,db);position.copy(g.userData.home).add(da.lerp(db,t));
    g.position.copy(position);
   });
   const opening=THREE.MathUtils.smoothstep(currentProgress,4.7,5.65);glassPanel.position.set(-opening*1.4,.06+opening*.30,.835+opening*.7);glassPanel.rotation.y=-opening*.55;
   if(s.free&&!lastFree||s.resetView!==lastReset)freeTransition=1;
   if(s.free&&lastChapter!==n)freeTransition=1;
   controls.enabled=s.free;controls.autoRotate=s.free&&s.rotate&&!s.reduced;controls.autoRotateSpeed=.9;
   renderer.domElement.style.touchAction=s.free?'none':'pan-y';
   if(!s.free||freeTransition>0){
    fromTarget.fromArray(specs[a].target);toTarget.fromArray(specs[b].target);target.copy(fromTarget).lerp(toTarget,t);
    fromOffset.fromArray(specs[a].offset);toOffset.fromArray(specs[b].offset);fromOffset.lerp(toOffset,t);
    if(camera.aspect<1)fromOffset.multiplyScalar(1.15);
    const wide=el.clientWidth>700;
    // Aim a little to the left: the specimen stays clear of the lesson text.
    const shift=wide?THREE.MathUtils.lerp(a===0?-1.6:a<=5?-.55:-.34,b===0?-1.6:b<=5?-.55:-.34,t):0;
    target.x+=shift;camPos.copy(target).add(fromOffset);
    smoothedPointer.lerp(s.reduced?new THREE.Vector2():pointer,Math.min(1,dt*3));
    if(!s.free&&!s.reduced){camPos.x+=smoothedPointer.x*.11;camPos.y-=smoothedPointer.y*.08;}
    const blend=s.reduced?1:Math.min(1,dt*5);camera.position.lerp(camPos,blend);controls.target.lerp(target,blend);
    freeTransition=Math.max(0,freeTransition-dt);
   }
   if(lastChapter!==n)renderer.domElement.setAttribute('aria-label',`Компьютердің интерактивті 3D моделі: ${specs[n].id}`);
   lastFree=s.free;lastChapter=n;lastReset=s.resetView;controls.update();
   if(!s.reduced)fans.forEach(f=>f.rotation.z-=dt*4.7);
   composer.render();
  }raf=requestAnimationFrame(tick);onReady?.();
  return ()=>{
   disposed=true;cancelAnimationFrame(raf);ro.disconnect();visibilityObserver.disconnect();controls.dispose();el.removeEventListener('pointermove',pointerMove);el.removeEventListener('pointerleave',pointerLeave);
   const geometries=new Set(),materials=new Set(),textures=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);});
   for(const m of materials){for(const key of ['map','bumpMap','roughnessMap','normalMap'])if(m[key])textures.add(m[key]);m.dispose();}for(const g of geometries)g.dispose();for(const tex of textures)tex.dispose();
   bloom.dispose();outputPass.dispose();composer.dispose();studioEnv?.dispose();envTarget.dispose();pmrem.dispose();renderer.dispose();renderer.domElement.removeEventListener('webglcontextlost',onLost);renderer.domElement.remove();
  };
 },[]);
 return <div className="scene-host" ref={host}>{error&&<div className="scene-fallback"><img src="/workstation.png" alt="Үстелдегі компьютер"/><p>Бұл құрылғыда 3D көрініс қолжетімсіз. Төмендегі сипаттамалар мен зертханалар жұмыс істейді.</p></div>}</div>;
}


