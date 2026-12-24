import * as THREE from '../vendor/three-0.180.0/three.module.min.js';
import {buildLab03} from './lab03-scene.js?v=2';
import {createLab03Board} from './lab03-board.js?v=3';
import {createWifiCase} from './lab03-wifi.js?v=9';

const devices=[
  {id:'router',icon:'network',name:'Желі маршрутизаторы',status:'Жұмыс істеп тұр',description:'Мониторлар мен серверлерді жергілікті желіге қосады.',facts:[['Желі','CyberQuest LAB-03'],['Желі түрі','Оқшауланған оқу желісі'],['Сымсыз байланыс','WPA3'],['Қонақ желісі','Өшірулі']]},
  {id:'network',icon:'monitor',name:'Желі сызбасы',status:'Байланыс бар',description:'Зертханадағы байланыстарды сол жақ монитордан көруге болады.',facts:[['Орталық нүкте','Желі маршрутизаторы'],['Жұмыс орны','3 монитор'],['Сервер сөресі','2 шкаф'],['Байланыс','Жергілікті']]},
  {id:'server',icon:'shield',name:'Серверлер мен қорғаныс',status:'Қорғаныс белсенді',description:'Оң жақ монитор желі қорғанысының ағымдағы күйін көрсетеді.',facts:[['Сервер шкафтары','2'],['Желіаралық қалқан','Белсенді'],['Күй көрсеткіштері','Сөрелерде жанып тұр'],['Желі журналы','Оқу көрінісі']]},
];
const media=matchMedia('(prefers-reduced-motion: reduce)');
const movement={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0]};

export function mountLab03(root,{api,icon,labWindow,announceProgress}){
  const state=document.createElement('section');
  state.className='lab03';
  state.setAttribute('aria-labelledby','lab03-title');
  state.innerHTML=`
    <h1 id="lab03-title" class="lab03-title"><span>LAB-03</span> Желілік қауіпсіздік</h1>
    <a class="lab03-back" href="/labs">${icon('arrow')} Зертханаларға қайту</a>
    <div class="lab03-stage">
      <div class="lab03-fallback" aria-hidden="true">
        <div><span>LAB-03</span><h2>Желілік<br>қауіпсіздік</h2><p>Желіні қауіпсіз конфигурациялап, қатерлерден қорғауды үйреніңіз.</p></div>
        <div class="lab03-fallback-monitor">${icon('shield')}<strong>CyberQuest OS</strong><span>LAB-03 · Желілік қауіпсіздік</span>${icon('network')}</div>
      </div>
      <button type="button" class="lab03-monitor">${icon('monitor')} <span>Басқару панелін ашу</span> ${icon('arrow')}</button>
    </div>
    <p class="lab03-webgl" role="status" hidden>Осы браузерде үш өлшемді көрініс іске қосылмады. Басқару панелін аша аласыз.</p>
    <nav class="lab03-camera-controls" aria-label="Бөлмедегі қозғалыс">
      <span>W A S D · Сүйреп бұрыңыз</span>
      <button type="button" data-move="a" aria-label="Солға жылжу">←</button>
      <button type="button" data-move="w" aria-label="Алға жылжу">↑</button>
      <button type="button" data-move="s" aria-label="Артқа жылжу">↓</button>
      <button type="button" data-move="d" aria-label="Оңға жылжу">→</button>
      <button type="button" data-reset aria-label="Бастапқы көрініске оралу" title="Бастапқы көрініс">${icon('target')}</button>
    </nav>
    <dialog class="lab03-panel" aria-labelledby="lab03-panel-title">
      <header><div>${icon('monitor')}<span><b>CyberQuest OS</b><small>LAB-03 · Желілік қауіпсіздік</small></span></div>
        <button type="button" data-close aria-label="Панельді жабу">${icon('close')}</button></header>
      <div class="lab03-panel-body"><h2 id="lab03-panel-title">Басқару панелі</h2><p>Желі құрылғысын таңдап, оның күйін қараңыз.</p>
        <nav aria-label="Желі құрылғылары"></nav><article aria-live="polite"></article>
      </div>
      <footer>${icon('lock')} Жергілікті оқу ортасы <button type="button" data-close>Бөлмеге қайту ${icon('arrow')}</button></footer>
    </dialog>`;
  const board=createLab03Board({api,icon,onRoom:returnToRoom,onWifi:showWifi,labWindow});
  const wifi=createWifiCase({api,icon,announceProgress});
  root.replaceChildren(state,board.element,wifi.element);
  document.body.classList.add('lab03-open');
  const $=selector=>state.querySelector(selector);
  const stage=$('.lab03-stage'),monitor=$('.lab03-monitor'),dialog=$('.lab03-panel');
  function showDevice(id){
    const active=devices.find(d=>d.id===id)??devices[0];
    dialog.querySelector('nav').innerHTML=devices.map(device=>`
      <button type="button" data-device="${device.id}" aria-pressed="${device.id===active.id}">
        ${icon(device.icon)} ${device.name}</button>`).join('');
    dialog.querySelector('article').innerHTML=`
      <h3>${icon(active.icon)} ${active.name}</h3><span class="lab03-live">${active.status}</span>
      <p>${active.description}</p><dl>${active.facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  }
  function open(id){
    showDevice(id);
    dialog.showModal();
    scene?.pause();
  }
  function fallback(){
    state.dataset.fallback='';
    $('.lab03-webgl').hidden=false;
    monitor.style.removeProperty('left');
    monitor.style.removeProperty('top');
    monitor.style.removeProperty('--lab03-button-width');
  }

  let scene, roomReady=false, current;
  function showTasks(){
    history.pushState({lab03FromRoom:true},'','#tasks');
    syncView();
  }
  function showWifi(){
    history.pushState({lab03FromTasks:true},'','#wifi');
    syncView();
  }
  function returnToTasks(){
    if(history.state?.lab03FromTasks)history.back();
    else{
      history.replaceState(null,'','#tasks');
      syncView();
    }
  }
  function returnToRoom(){
    if(history.state?.lab03FromRoom)history.back();
    else{
      history.replaceState(history.state,'',location.pathname+location.search);
      syncView();
    }
  }
  function syncView(){
    const view={'#tasks':'tasks','#wifi':'wifi'}[location.hash]??'room';
    if(current===view)return;
    const previous=current;
    current=view;
    state.hidden=view!=='room';
    if(view!=='tasks')board.close();
    if(view!=='wifi')wifi.close();
    window.scrollTo({top:0,behavior:'instant'});
    if(view!=='room'){
      if(dialog.open)dialog.close();
      scene?.pause();
      const active=view==='wifi'?wifi:board;
      const back=view==='wifi'?returnToTasks:returnToRoom;
      active.open();
      labWindow.show({surface:active.element,host:active.element.querySelector('.cqn-window'),onClose:back,onMinimize:back});
      return;
    }
    labWindow.show({surface:state,room:true,fit:false});
    if(!roomReady){
      roomReady=true;
      try{
        scene=mountScene(stage,monitor,id=>id==='tasks'?showTasks():open(id),fallback);
      }catch(error){
        console.warn('LAB-03 scene was unavailable:',error);
        fallback();
      }
    }else scene?.resume();
    if(previous)monitor.focus({preventScroll:true});
  }
  monitor.addEventListener('click',showTasks);
  window.addEventListener('popstate',syncView);
  syncView();
  state.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-close'))dialog.close();
    if(button.dataset.device){
      showDevice(button.dataset.device);
      dialog.querySelector(`[data-device="${button.dataset.device}"]`)?.focus({preventScroll:true});
    }
    if(button.dataset.move)scene?.move(button.dataset.move,.27);
    if(button.hasAttribute('data-reset'))scene?.reset();
  });
  dialog.addEventListener('close',()=>{if(current==='room'){scene?.resume();monitor.focus({preventScroll:true});}});
}

function mountScene(stage,monitor,open,fallback){
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.16));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;
  const scene=new THREE.Scene();
  const canvas=renderer.domElement;
  canvas.className='lab03-canvas';canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Желілік қауіпсіздік бөлмесі. WASD арқылы қозғалыңыз, тышқанмен сүйреп айнала қараңыз.');
  let dirty=true,frame=0,last=0,lastDraw=-100,lastLight=-100,paused=false,disposed=false,drag=null;
  let yaw=0,pitch=-.047,compact=false;
  const position=new THREE.Vector3(.02,2.40,8.36);
  const camera=new THREE.PerspectiveCamera(41,1,.07,48);
  const keys=new Set(),controller=new AbortController();
  const cursor=new THREE.Vector2(),ray=new THREE.Raycaster(),projected=new THREE.Vector3(),edge=new THREE.Vector3();
  const on=(target,type,listener)=>target.addEventListener(type,listener,{signal:controller.signal});
  let room;
  try{
    room=buildLab03(scene,()=>{dirty=true;});
  }catch(error){
    renderer.dispose();
    throw error;
  }
  const reflect=mirrorFloor(room.floor,renderer,scene);
  stage.prepend(canvas);
  const targets=[[room.main,'tasks'],[room.left,'network'],[room.right,'server'],[room.router,'router'],[room.hologram,'router'],[room.rack,'server']];
  function move(key,delta){
    const [x,z]=movement[key];
    position.x=THREE.MathUtils.clamp(position.x+(x*Math.cos(yaw)+z*Math.sin(yaw))*delta,-3.25,3.25);
    position.z=THREE.MathUtils.clamp(position.z+(-x*Math.sin(yaw)+z*Math.cos(yaw))*delta,3.18,9.95);
    dirty=true;
  }
  function reset(){
    position.set(.02,compact?2.25:2.40,compact?8.92:8.36);
    yaw=0;pitch=compact?-.031:-.047;dirty=true;
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=stage;
    if(!w||!h)return;
    const narrow=w/h<1.22;
    if(narrow!==compact){compact=narrow;reset();}
    camera.fov=compact?53:41;
    camera.aspect=w/h;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);reflect.resize(w,h);dirty=true;
  }
  const observer=new ResizeObserver(resize);
  observer.observe(stage);resize();
  function start(){
    if(!disposed&&!paused&&!document.hidden&&!frame){
      last=0;dirty=true;frame=requestAnimationFrame(draw);
    }
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;keys.clear();drag=null;
  }
  function draw(now){
    frame=0;
    if(paused||disposed||document.hidden)return;
    frame=requestAnimationFrame(draw);
    if(now-lastDraw<29)return;
    const animate=!media.matches&&document.documentElement.dataset.cqAnimations!=='off';
    if(!dirty&&!keys.size&&(!animate||now-lastLight<155))return;
    const dt=Math.min(last?now-last:0,48);
    last=now;lastDraw=now;
    for(const key of keys){
      if(key in movement)move(key,dt*.0024);
      if(key==='arrowleft')yaw+=dt*.0018;
      if(key==='arrowright')yaw-=dt*.0018;
      if(key==='arrowup')pitch+=dt*.0012;
      if(key==='arrowdown')pitch-=dt*.0012;
    }
    yaw=THREE.MathUtils.clamp(yaw,-.73,.73);
    pitch=THREE.MathUtils.clamp(pitch,-.41,.42);
    camera.position.copy(position);camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();
    if(animate&&now-lastLight>155){
      const cycle=Math.floor(now*.006);
      room.leds.forEach((led,index)=>{led.visible=(cycle+index*7)%16!==1;});
      room.hologram.material.opacity=.92+Math.sin(now*.003)*.065;
      lastLight=now;
    }else if(!animate){
      room.leds.forEach(led=>{led.visible=true;});
      room.hologram.material.opacity=1;
    }
    room.main.localToWorld(projected.set(0,-.555,.01));projected.project(camera);
    room.main.localToWorld(edge.set(1.52,-.555,.01));edge.project(camera);
    const inView=projected.z<1&&Math.abs(projected.x)<.89&&Math.abs(projected.y)<.89;
    monitor.classList.toggle('lab03-monitor-docked',!inView);
    if(inView){
      monitor.style.left=`${((projected.x+1)*50).toFixed(2)}%`;
      monitor.style.top=`${((1-projected.y)*50).toFixed(2)}%`;
      monitor.style.setProperty('--lab03-button-width',`${Math.max(155,Math.abs(edge.x-projected.x)*stage.clientWidth*.67)}px`);
    }
    if(dirty||keys.size)reflect.draw(camera);
    renderer.render(scene,camera);dirty=false;
  }
  function pick(event){
    const rect=canvas.getBoundingClientRect();
    cursor.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(cursor,camera);
    return targets.map(([object,id])=>({id,hit:ray.intersectObject(object,true)[0]}))
      .filter(entry=>entry.hit).sort((a,b)=>a.hit.distance-b.hit.distance)[0]?.id;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;stop();controller.abort();observer.disconnect();room.detach();reflect.dispose();
    const resources=new Set(room.resources);
    scene.traverse(item=>{
      if(item.geometry)resources.add(item.geometry);
      if(item.material){
        resources.add(item.material);
        if(item.material.map)resources.add(item.material.map);
      }
    });
    resources.forEach(resource=>resource.dispose());renderer.dispose();canvas.remove();
  }
  on(canvas,'pointerdown',event=>{
    if(event.button!==0)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,total:0};
  });
  on(canvas,'pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    drag.x=event.clientX;drag.y=event.clientY;drag.total+=Math.abs(dx)+Math.abs(dy);
    yaw-=dx*.0039;pitch-=dy*.0032;dirty=true;
  });
  on(canvas,'pointerup',event=>{
    if(drag?.id!==event.pointerId)return;
    const target=drag.total<7?pick(event):null;
    drag=null;
    if(target)open(target);
  });
  on(canvas,'lostpointercapture',()=>{drag=null;});
  on(canvas,'keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    const key=event.key.toLowerCase();
    if(key==='home'){event.preventDefault();reset();return;}
    if(!(key in movement)&&!['arrowleft','arrowright','arrowup','arrowdown'].includes(key))return;
    keys.add(key);dirty=true;event.preventDefault();
  });
  on(window,'keyup',event=>keys.delete(event.key.toLowerCase()));
  on(canvas,'blur',()=>keys.clear());
  on(window,'blur',()=>keys.clear());
  on(media,'change',()=>{dirty=true;});
  on(document,'visibilitychange',()=>document.hidden?stop():start());
  on(window,'pagehide',event=>event.persisted?stop():dispose());
  on(window,'pageshow',start);
  on(canvas,'webglcontextlost',event=>{event.preventDefault();dispose();fallback();});
  start();
  return {move,reset,pause(){paused=true;stop();},resume(){paused=false;start();}};
}

function mirrorFloor(floor,renderer,scene){
  const target=new THREE.WebGLRenderTarget(2,2,{generateMipmaps:false,depthBuffer:true});
  const mirror=new THREE.PerspectiveCamera();
  const position=new THREE.Vector3(), direction=new THREE.Vector3();
  const base=floor.material;
  const transform=new THREE.Matrix4();
  const material=new THREE.ShaderMaterial({
    toneMapped:false,
    uniforms:{base:{value:base.map},mirrorImage:{value:target.texture},mirrorTransform:{value:transform}},
    vertexShader:`
      uniform mat4 mirrorTransform;
      varying vec2 tileUV;
      varying vec4 reflectionUV;
      void main(){
        tileUV=uv;
        reflectionUV=mirrorTransform*modelMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform sampler2D base;
      uniform sampler2D mirrorImage;
      varying vec2 tileUV;
      varying vec4 reflectionUV;
      void main(){
        vec2 p=reflectionUV.xy/reflectionUV.w*.5+.5;
        vec3 tile=texture2D(base,tileUV).rgb;
        vec3 sheen=texture2D(mirrorImage,p).rgb;
        float fade=smoothstep(.0,.08,p.x)*smoothstep(.0,.08,p.y)
          *smoothstep(.0,.08,1.0-p.x)*smoothstep(.0,.08,1.0-p.y);
        gl_FragColor=vec4(tile*.89+sheen*fade*.33,1.0);
        #include <colorspace_fragment>
      }`,
  });
  floor.material=material;
  return {
    resize(width,height){target.setSize(Math.min(750,Math.round(width*.43)),Math.min(430,Math.round(height*.43)));},
    draw(camera){
      camera.getWorldPosition(position);camera.getWorldDirection(direction);
      mirror.position.set(position.x,-position.y,position.z);
      mirror.up.set(0,-1,0);direction.y=-direction.y;
      mirror.lookAt(position.copy(mirror.position).add(direction));
      mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.updateMatrixWorld();
      transform.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      floor.visible=false;renderer.setRenderTarget(target);
      try{renderer.render(scene,mirror);}
      finally{renderer.setRenderTarget(null);floor.visible=true;}
    },
    dispose(){target.dispose();base.map.dispose();base.dispose();},
  };
}
