import * as THREE from '../vendor/three-0.180.0/three.module.min.js';

function studioTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=256;
  canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#272347';
  ctx.fillRect(0,0,256,128);
  for(const [x,y,w,h,color] of [
    [12,13,101,25,'#a9e5ff'],[126,29,99,17,'#d985ff'],[221,50,35,14,'#a080ff'],[51,83,99,8,'#405ce8'],
  ]){
    const light=ctx.createLinearGradient(x,y,x+w,y);
    light.addColorStop(0,'#0000');
    light.addColorStop(.29,color);
    light.addColorStop(.71,color);
    light.addColorStop(1,'#0000');
    ctx.fillStyle=light;
    ctx.fillRect(x,y,w,h);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.mapping=THREE.EquirectangularReflectionMapping;
  return texture;
}

function deckGeometry(width,depth,height,cut,bevel){
  const x=width/2,z=depth/2;
  const outline=new THREE.Shape();
  outline.moveTo(-x+cut,-z);
  outline.lineTo(x-cut,-z);
  outline.lineTo(x,-z+cut);
  outline.lineTo(x,z-cut);
  outline.lineTo(x-cut,z);
  outline.lineTo(-x+cut,z);
  outline.lineTo(-x,z-cut);
  outline.lineTo(-x,-z+cut);
  outline.closePath();
  const geometry=new THREE.ExtrudeGeometry(outline,{
    depth:height,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,steps:1,curveSegments:1,
  });
  geometry.rotateX(-Math.PI/2);
  return geometry;
}

function buildWorkbench(scene,router){
  const metallic=(color,metalness=.68,roughness=.28)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
  const light=(color,opacity=1)=>new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,toneMapped:false,depthWrite:opacity===1});
  const chrome=metallic(0x7b83b9,.76,.23);
  const body=metallic(0x3e3a68,.51,.31);
  const surface=metallic(0x717ca5,.62,.23);
  const recess=metallic(0x0b112b,.28,.55);
  const clear=metallic(0x324779,.64,.19);
  const violet=light(0xc16afd);
  const cyan=light(0x61e9ff);
  const socket=metallic(0x28395e,.55,.34);

  function add(parent,geometry,material,x=0,y=0,z=0){
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }

  function instances(geometry,material,points){
    const batch=new THREE.InstancedMesh(geometry,material,points.length);
    const matrix=new THREE.Matrix4();
    points.forEach(([x,y,z],index)=>batch.setMatrixAt(index,matrix.makeTranslation(x,y,z)));
    router.add(batch);
  }

  const platform=new THREE.CylinderGeometry(2.63,2.51,.16,48);
  add(scene,platform,metallic(0x19182f,.63,.32),0,-.43,0);
  add(scene,new THREE.CylinderGeometry(2.54,2.57,.045,48),metallic(0x383065,.81,.23),0,-.31,0);
  for(const [radius,y,material] of [[2.54,-.278,violet],[2.39,-.274,light(0x604acf)],[2.05,-.271,light(0x3884a6)],[2.59,-.385,cyan]]){
    const rail=add(scene,new THREE.TorusGeometry(radius,.019,5,48),material,0,y,0);
    rail.rotation.x=-Math.PI/2;
  }

  add(router,deckGeometry(3.68,1.7,.12,.31,.042),chrome,0,-.20,0);
  add(router,deckGeometry(3.79,1.77,.29,.35,.072),body,0,-.12,0);
  add(router,deckGeometry(3.86,1.84,.017,.35,.012),violet,0,.163,0);
  add(router,deckGeometry(3.66,1.64,.064,.32,.037),surface,0,.187,0);
  add(router,deckGeometry(2.87,1.16,.018,.27,.020),clear,0,.268,-.02);
  add(router,new THREE.BoxGeometry(2.78,.132,.038),recess,0,-.009,.952);
  instances(new THREE.BoxGeometry(.088,.033,.023),cyan,Array.from({length:8},(_,i)=>[(i-3.5)*.154,-.007,.981]));
  instances(new THREE.BoxGeometry(.035,.017,.18),recess,Array.from({length:16},(_,i)=>[(i-7.5)*.105,.282,.39]));
  instances(new THREE.BoxGeometry(.035,.017,.18),recess,Array.from({length:16},(_,i)=>[(i-7.5)*.105,.282,-.42]));
  instances(new THREE.BoxGeometry(.24,.115,.022),socket,Array.from({length:4},(_,i)=>[(i-1.5)*.32,.002,-.918]));
  instances(new THREE.BoxGeometry(.175,.075,.026),recess,Array.from({length:4},(_,i)=>[(i-1.5)*.32,.012,-.934]));

  add(router,new THREE.BoxGeometry(2.83,.017,.02),chrome,0,.067,.975);
  for(const x of [-1.53,1.53])add(router,new THREE.BoxGeometry(.17,.034,.022),violet,x,.037,.917);
  const chip=add(router,new THREE.BoxGeometry(.31,.021,.31),chrome,0,.289,0);
  chip.rotation.y=Math.PI/4;
  const mark=add(router,new THREE.BoxGeometry(.23,.026,.23),cyan,0,.295,0);
  mark.rotation.y=Math.PI/4;
  const hinge=new THREE.SphereGeometry(.118,12,8);
  const shaft=new THREE.CylinderGeometry(.047,.08,1.5,10);
  const tip=new THREE.CylinderGeometry(.048,.049,.05,10);
  for(const [x,z,tilt,length] of [[-1.58,-.53,.22,1],[1.58,-.53,-.22,1],[0,-.68,0,.82]]){
    const antenna=new THREE.Group();
    antenna.position.set(x,.22,z);
    antenna.rotation.z=tilt;
    antenna.rotation.x=-.16;
    router.add(antenna);
    add(antenna,hinge,chrome);
    add(antenna,shaft,body,0,.78).scale.y=length;
    add(antenna,tip,cyan,0,.78+1.5*length/2);
  }

  const waves=new THREE.Group();
  waves.position.set(0,1.52,-.24);
  router.add(waves);
  const arcs=[.44,.71,.98].map(radius=>{
    const geometry=new THREE.TorusGeometry(radius,.033,6,28,Math.PI*.64);
    geometry.rotateZ(Math.PI*.18);
    const material=light(0x60e5ff,.75);
    return add(waves,geometry,material);
  });
  add(waves,new THREE.SphereGeometry(.067,12,8),cyan,0,.16,0);
  return {waves,arcs};
}

export function mountWifiRouter(host){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  const canvas=renderer.domElement;
  canvas.className='cqw-router-canvas';
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','3D роутер. Сүйреп немесе бағдаршалармен бұр.');
  canvas.title='Сүйреп бұр · Бағдаршалар · Home';
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.25;

  const scene=new THREE.Scene();
  const environment=studioTexture();
  scene.environment=environment;
  scene.environmentIntensity=1.23;
  scene.add(new THREE.HemisphereLight(0xc4ddff,0x644182,2.5));
  for(const [color,intensity,position] of [
    [0xa7eeff,3.65,[2.9,3.65,4.4]],[0xd98fff,3.75,[-3.6,2.3,-2.2]],
  ]){
    const light=new THREE.DirectionalLight(color,intensity);
    light.position.set(...position);
    scene.add(light);
  }
  const router=new THREE.Group();
  scene.add(router);
  const {waves,arcs}=buildWorkbench(scene,router);
  const camera=new THREE.OrthographicCamera(-3,3,3,-3,.1,30);
  camera.position.set(3.15,3.12,7.52);
  camera.lookAt(0,.85,0);

  let enabled=false,animate=false,lost=false,disposed=false,ready=false,dirty=true,frame=0,last=0,elapsed=0;
  let yaw=-.09,pitch=0,targetYaw=-.09,targetPitch=0,manualUntil=0,drag;
  const controls=new AbortController();
  const on=(target,event,fn)=>target.addEventListener(event,fn,{signal:controls.signal});

  function invalidate(){
    dirty=true;
    if(enabled&&!disposed&&!lost&&ready&&!frame)frame=requestAnimationFrame(draw);
  }

  function resize(){
    if(disposed||!enabled)return;
    const bounds=host.getBoundingClientRect();
    if(bounds.width<2||bounds.height<2){
      ready=false;
      return;
    }
    const width=Math.round(bounds.width),height=Math.round(bounds.height),aspect=width/height;
    const ratio=Math.min(devicePixelRatio||1,1.2,600/width,335/height);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);
    const fitHeight=Math.max(4.16,5.64/aspect);
    camera.left=-fitHeight*aspect/2;
    camera.right=fitHeight*aspect/2;
    camera.top=fitHeight/2;
    camera.bottom=-fitHeight/2;
    camera.updateProjectionMatrix();
    ready=true;
    invalidate();
  }

  function draw(now){
    frame=0;
    if(!enabled||disposed||lost||!ready)return;
    if(animate&&last&&now-last<31){
      frame=requestAnimationFrame(draw);
      return;
    }
    const delta=last?Math.min(now-last,67):0;
    last=now;
    if(animate){
      elapsed+=delta;
      if(!drag&&now>manualUntil){
        targetYaw=.24*Math.sin(elapsed*.00078)-.09;
        targetPitch=0;
      }
    }
    const previousYaw=yaw,previousPitch=pitch;
    const easing=animate ? .22 : 1;
    yaw+=(targetYaw-yaw)*easing;
    pitch+=(targetPitch-pitch)*easing;
    const moved=Math.abs(previousYaw-yaw)+Math.abs(previousPitch-pitch)>.0001;
    if(animate||dirty||moved){
      router.rotation.y=yaw;
      router.rotation.x=pitch;
      router.position.y=.08+(animate ? .053*Math.sin(elapsed*.00175) : 0);
      waves.position.y=1.52+(animate ? .08*Math.sin(elapsed*.0024) : 0);
      arcs.forEach((arc,index)=>{
        arc.material.opacity=animate ? .52+.32*Math.sin(elapsed*.0034-index*.74) : .75;
      });
      renderer.render(scene,camera);
      dirty=false;
      host.dataset.cqwRouter='3d';
    }
    if(animate)frame=requestAnimationFrame(draw);
  }

  function turn(dx,dy){
    targetYaw=THREE.MathUtils.clamp(targetYaw+dx,-1.45,1.45);
    targetPitch=THREE.MathUtils.clamp(targetPitch+dy,-.24,.24);
    manualUntil=performance.now()+5500;
    invalidate();
  }

  on(canvas,'pointerdown',event=>{
    if(!enabled||!event.isPrimary||event.button!==0)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.classList.add('is-dragging');
  });
  on(canvas,'pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    turn((event.clientX-drag.x)*.009,(event.clientY-drag.y)*.0026);
    drag.x=event.clientX;
    drag.y=event.clientY;
  });
  on(canvas,'lostpointercapture',()=>{
    canvas.classList.remove('is-dragging');
    drag=undefined;
  });
  on(canvas,'keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.key==='Home'){
      targetYaw=-.09;
      targetPitch=0;
      turn(0,0);
    }else{
      const shift={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.055],ArrowDown:[0,.055]}[event.key];
      if(!shift)return;
      turn(...shift);
    }
    event.preventDefault();
  });
  on(canvas,'webglcontextlost',event=>{
    event.preventDefault();
    lost=true;
    cancelAnimationFrame(frame);
    frame=0;
    delete host.dataset.cqwRouter;
  });
  on(canvas,'webglcontextrestored',()=>{
    lost=false;
    last=0;
    invalidate();
  });
  const size=new ResizeObserver(resize);
  size.observe(host);
  host.append(canvas);

  return {
    setState(nextEnabled,nextMotion){
      if(disposed)return;
      const changed=enabled!==nextEnabled||animate!==nextMotion;
      enabled=nextEnabled;
      animate=nextMotion;
      if(!enabled){
        cancelAnimationFrame(frame);
        frame=0;
        last=0;
        delete host.dataset.cqwRouter;
      }else if(changed){
        last=0;
        resize();
      }
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      cancelAnimationFrame(frame);
      controls.abort();
      size.disconnect();
      const resources=new Set();
      scene.traverse(object=>{
        if(object.geometry)resources.add(object.geometry);
        if(object.material)resources.add(object.material);
        if(object.isInstancedMesh)object.dispose();
      });
      for(const resource of resources)resource.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      delete host.dataset.cqwRouter;
    },
  };
}

