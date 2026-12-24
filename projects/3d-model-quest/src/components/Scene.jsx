import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {useGame} from '../store.jsx';

export function geometry(type){
 switch(type){case 'sphere':return new THREE.SphereGeometry(.65,40,24);case 'cylinder':return new THREE.CylinderGeometry(.5,.5,1.2,40);case 'cone':return new THREE.ConeGeometry(.7,1.4,40);case 'torus':return new THREE.TorusGeometry(.65,.23,20,60);case 'orbit':return new THREE.TorusGeometry(1.8,.025,12,100);case 'plane':return new THREE.PlaneGeometry(1.6,1.6);case 'roof':{const s=new THREE.Shape();s.moveTo(-1,-.5);s.lineTo(1,-.5);s.lineTo(0,.6);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:1.7,bevelEnabled:false});g.translate(0,0,-.85);return g;}default:return new THREE.BoxGeometry(1,1,1);}
}
function texture(type){if(type==='none'||!type)return null;const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,128,128);ctx.strokeStyle='#879fc6';ctx.lineWidth=3;if(type==='grid'){for(let n=0;n<128;n+=24){ctx.beginPath();ctx.moveTo(n,0);ctx.lineTo(n,128);ctx.moveTo(0,n);ctx.lineTo(128,n);ctx.stroke();}}else{for(let n=-128;n<256;n+=18){ctx.beginPath();ctx.moveTo(n,0);ctx.lineTo(n+128,128);ctx.stroke();}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function dispose(root){root.traverse(o=>{o.geometry?.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{m?.map?.dispose();m?.dispose();});});}
export default function Scene({objects=[],target,hero=false,auto=false,axes=false,selected,onSelect,resetToken=0,wire=false,description='Интерактивті 3D нысан',particles=false}){
 const holder=useRef(),engine=useRef(),select=useRef(onSelect),[failed,setFailed]=useState(false);const {state}=useGame();select.current=onSelect;
 useEffect(()=>{
  let renderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch{setFailed(true);return;}
  const el=holder.current;renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7));renderer.setClearColor(0xffffff,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.5;el.appendChild(renderer.domElement);
  const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(38,1,.1,100);camera.position.set(hero?4:6,hero?2.9:4.5,hero?5:7);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=2.7;controls.maxDistance=24;controls.maxPolarAngle=Math.PI*.89;controls.target.set(0,hero?0:.6,0);controls.enablePan=!hero;
  scene.add(new THREE.HemisphereLight(0xbfeaff,0x283c72,3));const light=new THREE.DirectionalLight(0xffffff,5);light.position.set(4,7,5);scene.add(light);const rim=new THREE.DirectionalLight(0x60bfff,4);rim.position.set(-5,2,-4);scene.add(rim);
  const content=new THREE.Group();scene.add(content);
  if(!hero){const grid=new THREE.GridHelper(16,16,0xb0c9e8,0xdce7f4);grid.position.y=-.03;scene.add(grid);}
  const e={scene,camera,controls,renderer,content};engine.current=e;
  const resize=()=>{const r=el.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();};const observer=new ResizeObserver(resize);observer.observe(el);resize();
  let down=null;const pointerDown=ev=>{down=[ev.clientX,ev.clientY];};const pick=ev=>{if(!down||Math.hypot(ev.clientX-down[0],ev.clientY-down[1])>6)return;const r=renderer.domElement.getBoundingClientRect(),v=new THREE.Vector2((ev.clientX-r.left)/r.width*2-1,-(ev.clientY-r.top)/r.height*2+1);const ray=new THREE.Raycaster();ray.setFromCamera(v,camera);const hit=ray.intersectObjects(content.children,true).find(h=>h.object.userData.objectId);if(hit)select.current?.(hit.object.userData.objectId);};renderer.domElement.addEventListener('pointerdown',pointerDown);renderer.domElement.addEventListener('pointerup',pick);
  let frame;const run=(t)=>{frame=requestAnimationFrame(run);if(document.hidden)return;controls.update();if(e.auto&&!e.reduced){content.rotation.y=t*.00018;if(hero)content.position.y=Math.sin(t*.0008)*.08;}renderer.render(scene,camera);};frame=requestAnimationFrame(run);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();controls.dispose();dispose(scene);renderer.dispose();renderer.domElement.removeEventListener('pointerdown',pointerDown);renderer.domElement.removeEventListener('pointerup',pick);renderer.domElement.remove();engine.current=null;};
 },[hero]);
 useEffect(()=>{const e=engine.current;if(!e)return;e.auto=auto||hero;e.reduced=state.settings.reduced;},[auto,hero,state.settings.reduced]);
 useEffect(()=>{
  const e=engine.current;if(!e)return;const g=e.content;dispose(g);g.clear();g.rotation.set(0,0,0);g.position.y=0;
  const list=hero?[{id:'hero',type:'cube',position:[0,0,0],scale:[1.65,1.65,1.65],rotation:[15,0,10],color:'#5cafff',metalness:.5,roughness:.17,transparency:.12}, {id:'orbit',type:'orbit',position:[0,-.15,0],scale:[1,1,1],rotation:[75,25,0],color:'#9bdbff',metalness:.4,roughness:.2},{id:'sat1',type:'sphere',position:[-2,.6,.2],scale:[.32,.32,.32],color:'#b2e9ff'},{id:'sat2',type:'cube',position:[1.8,1.4,-.6],scale:[.35,.35,.35],rotation:[20,30,20],color:'#c5eaff'}]:objects;
  for(const o of list){const mat=new THREE.MeshPhysicalMaterial({color:o.color||'#3b82f6',metalness:o.metalness??.1,roughness:o.roughness??.3,transparent:!!o.transparency,opacity:1-(o.transparency||0)*.78,side:THREE.DoubleSide,wireframe:wire,map:texture(o.texture),clearcoat:.6});const m=new THREE.Mesh(geometry(o.type),mat);m.position.fromArray(o.position||[0,0,0]);m.rotation.set(...(o.rotation||[0,0,0]).map(x=>x*Math.PI/180));m.scale.fromArray(o.scale||[1,1,1]);m.userData.objectId=o.id;g.add(m);if(hero||o.id===selected){const edges=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:hero?0xd5f4ff:0x123d8e,transparent:true,opacity:.65}));m.add(edges);}}
  if(target){const m=new THREE.Mesh(geometry(target.type||'cube'),new THREE.MeshBasicMaterial({color:0x13b89b,wireframe:true,transparent:true,opacity:.5}));m.position.fromArray(target.position||[0,.6,0]);m.scale.fromArray(target.scale||[1,1,1]);m.rotation.set(...(target.rotation||[0,0,0]).map(x=>x*Math.PI/180));g.add(m);}
  if(axes&&!hero){const a=new THREE.AxesHelper(5);g.add(a);}
  if((hero||particles)&&state.settings.particles&&!state.settings.reduced){const arr=[];for(let i=0;i<45;i++)arr.push(Math.sin(i*79)*4,Math.cos(i*23)*2,Math.sin(i*43)*3);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));g.add(new THREE.Points(geo,new THREE.PointsMaterial({size:.035,color:hero?0xffffff:0x68b9ff,transparent:true,opacity:.6})));}
 },[objects,target,hero,selected,axes,wire,particles,state.settings.particles,state.settings.reduced]);
 useEffect(()=>{const e=engine.current;if(e&&!hero){e.camera.position.set(6,4.5,7);e.controls.target.set(0,.6,0);e.controls.update();}},[resetToken]);
 return <div className={'scene '+(hero?'hero-scene':'')} ref={holder} role="img" aria-label={description}>{failed&&<div className="webgl-fallback">⬡<p>3D көрініс үшін WebGL қолдайтын браузер қажет. Chrome немесе Safari браузерін жаңартып аш.</p></div>}{axes&&!failed&&<div className="axis-key"><span>X →</span><span>Y ↑</span><span>Z ↗</span></div>}</div>;
}
