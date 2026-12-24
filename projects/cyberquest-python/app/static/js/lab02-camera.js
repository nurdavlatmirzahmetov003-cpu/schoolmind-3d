import * as THREE from '../vendor/three-0.180.0/three.module.min.js';
import {buildLab02} from './lab02-scene.js?v=2';

const media = matchMedia('(prefers-reduced-motion: reduce)');
const shouldAnimate = () => !media.matches && document.documentElement.dataset.cqAnimations !== 'off';

export function mountLab02Scene({stage,place,visit,onFallback,visible}) {
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  } catch {
    onFallback();
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  const scene=new THREE.Scene();
  const room=buildLab02(scene,()=>{dirty=true;});
  const canvas=renderer.domElement;
  canvas.className='lab02-canvas';
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Үш өлшемді бөлме. WASD арқылы жүріп, көрсеткі пернелерімен айналаға қараңыз.');
  stage.prepend(canvas);
  const camera=new THREE.PerspectiveCamera(43,1,.06,32);
  const keys=new Set();
  const position=new THREE.Vector3(), screenPosition=new THREE.Vector3(), projected=new THREE.Vector3();
  const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  const controller=new AbortController();
  const on=(target,name,handler)=>target.addEventListener(name,handler,{signal:controller.signal});
  let width=1,height=1,yaw=0,pitch=0,frame=0,last=0,lastDraw=0;
  let drag=null,transition=null,disposed=false,dirty=true;
  let compact;

  function goTo(x,y,z,targetX,targetY,targetZ,animated=true){
    const angle=Math.atan2(x-targetX,z-targetZ);
    const tilt=Math.atan2(targetY-y,Math.hypot(targetX-x,targetZ-z));
    const destination=new THREE.Vector3(x,y,z);
    if(!animated||!shouldAnimate()){
      position.copy(destination);yaw=angle;pitch=tilt;transition=null;
    }else{
      transition={from:position.clone(),destination,yaw,pitch,angle,tilt,start:performance.now()};
    }
    dirty=true;
  }

  function reset(animated=true){
    if(compact) goTo(.30,2.22,7.6,.49,1.99,-1.9,animated);
    else goTo(.44,2.35,7.88,.22,1.32,-2.2,animated);
  }

  function move(direction,delta=.27){
    transition=null;
    const dx = direction==='left'?-1:direction==='right'?1:0;
    const dz = direction==='forward'?-1:direction==='back'?1:0;
    position.x=THREE.MathUtils.clamp(position.x+(dx*Math.cos(yaw)+dz*Math.sin(yaw))*delta,-5.5,5.85);
    position.z=THREE.MathUtils.clamp(position.z+(-dx*Math.sin(yaw)+dz*Math.cos(yaw))*delta,.53,8.3);
    dirty=true;
  }

  function resize(){
    const rect=stage.getBoundingClientRect();
    if (!rect.width||!rect.height) return;
    width=stage.clientWidth;height=stage.clientHeight;
    const next=width<720||width/height<1.12;
    if (next!==compact) {compact=next;reset(false);}
    camera.aspect=width/height;camera.fov=compact?58:43;
    camera.updateProjectionMatrix();renderer.setSize(width,height,false);
    dirty=true;
  }
  const observer=new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  function render(now){
    frame=0;
    if(disposed||!visible||document.hidden)return;
    frame=requestAnimationFrame(render);
    const animate=shouldAnimate();
    if(now-lastDraw<25||(!animate&&!dirty&&!keys.size&&!transition))return;
    const dt=Math.min(45,last?now-last:0);last=now;lastDraw=now;
    if(!transition) {
      for(const [key,direction] of [['w','forward'],['s','back'],['a','left'],['d','right']]){
        if(keys.has(key))move(direction,dt*.0019);
      }
      if(keys.has('arrowleft'))yaw+=dt*.00145;
      if(keys.has('arrowright'))yaw-=dt*.00145;
      if(keys.has('arrowup'))pitch+=dt*.001;
      if(keys.has('arrowdown'))pitch-=dt*.001;
    }else{
      const t=animate?Math.min((now-transition.start)/580,1):1;
      const ratio=t*t*(3-2*t);
      position.lerpVectors(transition.from,transition.destination,ratio);
      yaw=THREE.MathUtils.lerp(transition.yaw,transition.angle,ratio);
      pitch=THREE.MathUtils.lerp(transition.pitch,transition.tilt,ratio);
      if(t===1)transition=null;
    }
    pitch=THREE.MathUtils.clamp(pitch,-.60,.50);
    camera.position.copy(position);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    if(animate){
      const t=now*.001;
      room.projection.position.y=.45+Math.sin(t*1.55)*.046;
      room.projection.rotation.y=Math.sin(t*.84)*.065;
      for(const [index,{mesh,y}] of room.cards.entries())mesh.position.y=y+Math.sin(t*1.25+index*1.8)*.066;
      room.holoLight.intensity=5.5+Math.sin(t*2)*1.15;
      room.indicator.forEach((light,index)=>{light.visible=(Math.floor(t*2.1+index*.64)%9)!==8;});
    }else{
      room.projection.position.y=.45;room.projection.rotation.y=0;
      for(const {mesh,y} of room.cards)mesh.position.y=y;
      for(const light of room.indicator)light.visible=true;
    }
    room.monitor.getWorldPosition(screenPosition);
    screenPosition.y-=.47;
    projected.copy(screenPosition).project(camera);
    const aligned=projected.z<1&&Math.abs(projected.x)<.72&&Math.abs(projected.y)<.78;
    place(aligned?(projected.x+1)*50:null,aligned?(1-projected.y)*50:null);
    renderer.render(scene,camera);dirty=false;
  }

  function resume(){
    if(visible&&!frame&&!disposed&&!document.hidden){last=0;dirty=true;frame=requestAnimationFrame(render);}
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;keys.clear();drag=null;
  }
  function setVisible(value) {
    visible=value;
    if(visible){resize();resume();}
    else stop();
  }
  function inspect(target){
    if(target==='hologram')goTo(3.09,2.04,3.52,3.72,1.31,-.36);
    else if(target==='monitor')goTo(.48,1.97,.88,.17,1.94,-2.48);
    else reset();
  }
  function dispose(){
    disposed=true;stop();controller.abort();observer.disconnect();room.markDisposed();
    const resources=new Set([room.unit,room.glow,room.floorSeal.material.map]);
    scene.traverse(object=>{
      if(object.geometry)resources.add(object.geometry);
      if(object.material){
        if(object.material.map)resources.add(object.material.map);
        resources.add(object.material);
      }
    });
    for(const resource of resources)resource.dispose();
    renderer.dispose();canvas.remove();
  }
  on(canvas,'pointerdown',event=>{
    if(event.button!==0)return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);
    transition=null;drag={id:event.pointerId,x:event.clientX,y:event.clientY,total:0};
  });
  on(canvas,'pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    drag.x=event.clientX;drag.y=event.clientY;drag.total+=Math.abs(dx)+Math.abs(dy);
    yaw-=dx*.0041;pitch-=dy*.0038;dirty=true;
  });
  on(canvas,'pointerup',event=>{
    if(drag?.id!==event.pointerId)return;
    if(drag.total<7){
      const rect=canvas.getBoundingClientRect();
      pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
      raycaster.setFromCamera(pointer,camera);
      if(raycaster.intersectObject(room.monitor).length)visit('monitor');
    }
    drag=null;
  });
  on(canvas,'lostpointercapture',()=>{drag=null;});
  on(canvas,'keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    const key=event.key.toLowerCase();
    if(!['w','a','s','d','arrowup','arrowright','arrowdown','arrowleft'].includes(key))return;
    event.preventDefault();transition=null;keys.add(key);dirty=true;
  });
  on(window,'keyup',event=>keys.delete(event.key.toLowerCase()));
  on(canvas,'blur',()=>keys.clear());
  on(window,'blur',()=>keys.clear());
  on(document,'visibilitychange',()=>document.hidden?stop():resume());
  on(window,'pagehide',event=>event.persisted?stop():dispose());
  on(window,'pageshow',resume);
  on(canvas,'webglcontextlost',event=>{event.preventDefault();dispose();onFallback();});
  on(media,'change',()=>{dirty=true;});
  resume();
  return {move,inspect,setVisible};
}

