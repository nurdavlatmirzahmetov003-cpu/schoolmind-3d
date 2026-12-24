import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Deterministic material microstructure. Maps are made locally, so the scene
// has no external texture or model dependencies.
export function surfaceTexture(type) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const data = ctx.createImageData(256, 256);
  let seed = 73021;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < 256; y++) {
    const line = random() * 32;
    for (let x = 0; x < 256; x++) {
      const v = type === 'metal' ? 145 + line + random() * 7 : 130 + random() * 45;
      const i = (y * 256 + x) * 4;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
      data.data[i + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(type === 'metal' ? 2 : 7, type === 'metal' ? 2 : 7);
  return texture;
}

export function enrichHardware(groups, mats, helpers) {
  const {box, cyl, ring, label} = helpers;
  const rubber = new THREE.MeshStandardMaterial({color:0x080a0d, roughness:.86, bumpMap:surfaceTexture('rubber'), bumpScale:.002});
  const copper = new THREE.MeshStandardMaterial({color:0xb9753e, roughness:.28, metalness:.96});
  const gunmetal = new THREE.MeshStandardMaterial({color:0x343d49, roughness:.31, metalness:.86});
  mats.black.bumpMap = surfaceTexture('rubber'); mats.black.bumpScale = .0014;
  mats.metal.bumpMap = surfaceTexture('metal'); mats.metal.bumpScale = .0009;
  mats.metal.roughness = .3;
  mats.pcb.color.set('#14312a'); mats.pcb.roughness = .66;
  const addMesh = (g, geo, material, pos) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(...pos); mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh); return mesh;
  };
  function wire(g, points, radius=.012, material=rubber) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    return addMesh(g, new THREE.TubeGeometry(curve, 32, radius, 6, false), material, [0,0,0]);
  }
  function screw(g, pos, size=.02) {
    cyl(g, size, .012, pos, gunmetal);
    box(g, [size * 1.25, size * .17, .004], [pos[0], pos[1], pos[2] + .008], mats.dark, .001);
    box(g, [size * .17, size * 1.25, .004], [pos[0], pos[1], pos[2] + .008], mats.dark, .001);
  }

  const monitor = groups.monitor;
  box(monitor, [2.5,1.2,.10], [0,-.05,-.11], mats.black, .07);
  for(let i=0;i<38;i++) box(monitor,[.018,.24,.012],[-1.07+i*.058,-.42,-.169],mats.dark,.004);
  for(let i=0;i<3;i++) box(monitor,[.18,.07,.035],[-.55+i*.24,-.70,-.12],mats.dark,.005);
  for(let x of [-.14,.14]) for(let y of [-.14,.14]) {const s=cyl(monitor,.019,.014,[x,y,-.17],gunmetal);s.rotation.x=-Math.PI/2;}
  wire(monitor,[[.0,-.75,-.16],[.14,-1.18,-.36],[.50,-1.62,-.35],[1.3,-1.69,-.45]],.021);

  // Keycap legends sit on actual key geometry, including a tactile home row.
  const legends = ['ESC 1 2 3 4 5 6 7 8 9 0 - = DEL INS'.split(' '),
    'TAB Q W E R T Y U I O P [ ] \\ END'.split(' '),
    'CAP A S D F G H J K L ; \' ↵ ↑ PG'.split(' '),
    'SHIFT Z X C V B N M , . / SHIFT ← ↓ →'.split(' '),
    'CTRL FN WIN ALT _ _ _ _ _ _ ALT FN CTRL ← →'.split(' ')];
  for(let r=0;r<5;r++) for(let c=0;c<15;c++) {
    if(r===4&&c>3&&c<10)continue;
    const glyph=label(groups.keyboard,legends[r][c]||'',[-1.16+c*.166,.143,-.31+r*.154],.078,.036,'#aab3be');
    glyph.rotation.x=-Math.PI/2;
  }
  for(let x of [-.49,.01]) box(groups.keyboard,[.036,.006,.005],[x,.146,.037],mats.metal,.001);
  for(let x of [-1.2,1.2]) for(let z of [-.33,.33]) box(groups.keyboard,[.18,.035,.11],[x,-.08,z],rubber,.017);
  wire(groups.keyboard,[[0,0,-.46],[.0,-.03,-.72],[.5,-.04,-.8],[.62,-.08,-1.05]],.012);
  // Moulded mouse seam, rubber side grips and thumb buttons.
  const mouse=groups.mouse;
  const seam=ring(mouse,.25,.003,[0,-.025,0],gunmetal);seam.rotation.x=Math.PI/2;seam.scale.y=1.56;
  for(let i=0;i<12;i++){
    const grip=box(mouse,[.008,.025,.07],[-.244,.01,-.21+i*.032],rubber,.003);
    grip.rotation.z=-.2;
  }
  for(let z of [-.15,.01]) box(mouse,[.018,.035,.115],[-.235,.08,z],gunmetal,.006);
  box(mouse,[.08,.005,.11],[0,-.14,.10],mats.dark,.013);
  box(mouse,[.044,.006,.04],[0,-.145,.1],mats.blue,.006);

  // Speaker cones, dust caps and rubber suspension rings.
  const speakers=groups.audio.children.filter(c=>c.isGroup);
  for(const speaker of speakers) {
    const cone=new THREE.Mesh(new THREE.ConeGeometry(.151,.065,40,1,true),rubber);
    cone.rotation.x=Math.PI/2;cone.position.set(0,-.14,.279);speaker.add(cone);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(.064,24,14),gunmetal);
    dome.scale.z=.45;dome.position.set(0,-.14,.28);speaker.add(dome);
    ring(speaker,.149,.012,[0,-.14,.286],rubber);
    for(let x of [-.215,.215])for(let y of [-.4,.4])screw(speaker,[x,y,.243],.012);
    cyl(speaker,.024,.013,[.19,-.36,.25],gunmetal);
  }
  // A studio headset hung beside the two speakers.
  const headset=new THREE.Group();headset.position.set(-.7,.13,.10);groups.audio.add(headset);
  const band=new THREE.Mesh(new THREE.TorusGeometry(.31,.027,8,48,Math.PI),gunmetal);
  band.position.y=.18;headset.add(band);
  const padding=new THREE.Mesh(new THREE.TorusGeometry(.29,.029,8,48,Math.PI),rubber);
  padding.position.y=.18;headset.add(padding);
  for(let x of [-.30,.30]){
    box(headset,[.12,.30,.19],[x,.05,0],mats.black,.05);
    box(headset,[.075,.255,.165],[x+(x>0?-.055:.055),.05,0],rubber,.035);
  }
  box(headset,[.055,.79,.055],[0,-.02,-.12],mats.black,.009);
  box(headset,[.48,.035,.36],[0,-.40,-.09],mats.black,.04);

  const chassis=groups.case;
  for(let x of [-.76,.76])for(let y of [-1.25,1.35])screw(chassis,[x,y,.849],.027);
  // Rear ventilation and IO shield, visible when orbiting the case.
  for(let i=0;i<15;i++) box(chassis,[.58,.014,.01],[-.41,.8-i*.06,-.865],gunmetal,.001);
  box(chassis,[.54,.58,.08],[.32,.94,-.865],gunmetal,.008);
  for(let x of [.16,.34])for(let y of [.78,.98,1.18])box(chassis,[.115,.063,.035],[x,y,-.92],mats.dark,.004);
  for(let i=0;i<5;i++)box(chassis,[1.35,.045,.014],[0,-.25-i*.14,-.865],gunmetal,.002);
  // Braided power leads between PSU, GPU and motherboard.
  for(let i=0;i<8;i++) wire(chassis,[[.30+i*.026,-1.05,-.38],[.57+i*.019,-.66,-.18],[.50+i*.023,.0,-.20],[.49+i*.023,.29,-.41]],.008,i%3===0?gunmetal:rubber);
  for(let i=0;i<4;i++) wire(chassis,[[-.33+i*.023,-.91,-.51],[-.63,-.5,-.48],[-.68,.9,-.60],[-.28+i*.023,1.23,-.61]],.009);
  box(chassis,[.24,.055,.045],[.52,1.516,-.3],mats.dark,.007);
  box(chassis,[.13,.055,.045],[.52,1.516,-.45],mats.dark,.007);

  const board=groups.board;
  for(let x of [-.60,.60])for(let y of [-.85,0,.85]){
    ring(board,.032,.006,[x,y,.032],mats.gold);
    screw(board,[x,y,.037],.02);
  }
  for(let i=0;i<9;i++)cyl(board,.022,.045,[-.39,.66-i*.092,.054],gunmetal);
  for(let y of [-.54,-.31,.08,.3,.52,.77])box(board,[.12,.11,.14],[-.68,y,.035],mats.metal,.004);
  // Fine solder-pad matrix on the back, also visible in a full 360° orbit.
  for(let i=0;i<90;i++){
    const x=Math.sin(i*12.37)*.60,y=Math.cos(i*7.13)*.85;
    cyl(board,.006,.005,[x,y,-.031],mats.metal);
  }
  const cpu=groups.cpu;
  for(let i=0;i<10;i++)for(let j=0;j<4;j++){
    box(cpu,[.012,.025,.007],[-.165+i*.037,-.061+j*.038,-.049],mats.chip,.001);
  }
  // Tiny laser etching, serial and orientation marker instead of oversized text.
  const oldLabels=cpu.children.filter(o=>o.material?.map);
  for(const o of oldLabels){cpu.remove(o);o.geometry.dispose();o.material.map.dispose();o.material.dispose();}
  label(cpu,'QBIT CORE',[0,.064,.056],.20,.035,'#444b55');
  label(cpu,'8 CORE / 16 THREAD',[0,.019,.056],.23,.020,'#4f5763');
  label(cpu,'LAB EDITION  •  CPU', [0,-.047,.056],.20,.014,'#626a74');
  label(cpu,'SN: 026-1380-KZ', [0,-.082,.056],.18,.012,'#626a74');
  const triangle=new THREE.Mesh(new THREE.CircleGeometry(.012,3),mats.gold);triangle.position.set(-.195,-.19,.02);triangle.rotation.z=Math.PI/6;cpu.add(triangle);
  for(let i=0;i<7;i++)for(let j=0;j<7;j++)if((i*7+j*3)%5<3)box(cpu,[.004,.004,.001],[-.142+i*.005,.095+j*.005,.057],mats.chip,.0001);

  const gpu=groups.gpu;
  // Anodised backplate, visible PCB edge, PCIe contacts and IO bracket.
  box(gpu,[1.28,.018,.49],[0,-.231,0],gunmetal,.008);
  box(gpu,[1.25,.012,.44],[0,-.215,0],mats.pcb,.002);
  for(let i=0;i<29;i++)box(gpu,[.016,.071,.014],[-.52+i*.025,.284,-.16],mats.gold,.001);
  box(gpu,[.035,.54,.66],[-.71,.03,0],mats.metal,.004);
  for(let i=0;i<3;i++)box(gpu,[.043,.08,.14],[-.735,.02,-.21+i*.2],mats.dark,.007);
  for(let x of [-.62,.62])for(let y of [-.18,.18])screw(gpu,[x,y,.292],.013);
  for(let i=0;i<4;i++){
    const trim=box(gpu,[.20,.035,.017],[-.55+i*.365,.195,.294],gunmetal,.004);trim.rotation.z=.20;
  }
  // Heatpipes running through the radiator.
  for(let i=0;i<3;i++)wire(groups.cooler,[[-.19+i*.12,-.27,-.05],[-.25+i*.10,-.35,-.02],[-.27+i*.09,-.21,.04],[-.27+i*.09,.23,.04]],.016,copper);
  for(let x of [-.31,.31])for(let y of [-.26,.26])screw(groups.cooler,[x,y,-.015],.025);
  const psu=groups.psu;
  for(let x of [-.63,.63])for(let y of [-.18,.18])screw(psu,[x,y,.712],.018);
  box(psu,[.28,.20,.024],[-.34,0,-.712],mats.dark,.012);
  box(psu,[.12,.13,.032],[.16,0,-.719],rubber,.005);
  for(let x of [-.41,-.28])box(psu,[.02,.065,.036],[x,.02,-.728],mats.metal,.001);
  for(let i=0;i<4;i++)box(psu,[.22,.07,.016],[-.4+i*.25,-.15,-.712],mats.dark,.004);
  const ssd=groups.ssd;
  // Gold edge connector with a real M-key notch.
  for(let i=0;i<9;i++)if(i!==6)box(ssd,[.03,.012,.002],[.334,-.074+i*.018,.012],mats.gold,.001);
  ring(ssd,.024,.007,[-.295,0,.014],mats.metal);
  for(let i=0;i<12;i++)box(ssd,[.019,.011,.008],[-.23+i*.039,.083,.015],mats.metal,.001);
  const sticker=box(ssd,[.34,.11,.002],[-.01,0,.041],new THREE.MeshStandardMaterial({color:0xd4d6d8,roughness:.86}),.001);
  label(ssd,'QBIT  /  NVMe',[-.01,.019,.043],.28,.025,'#202936');
  label(ssd,'1 TB  •  PCIe 4.0',[-.01,-.022,.043],.25,.02,'#374354');
}

// Merge static detail geometry per material while keeping fan rotors and
// the opening glass panel independently animated. A dense board remains cheap.
export function batchHardware(groups) {
  for(const root of Object.values(groups)) {
    root.updateMatrixWorld(true);
    const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets=new Map(), removals=[];
    const visit=node=>{
      if(node.userData.dynamic)return;
      if(node.isMesh&&!Array.isArray(node.material)){
        const geometry=node.geometry.clone();
        geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,node.matrixWorld));
        const plain=geometry.index?geometry.toNonIndexed():geometry;
        if(plain!==geometry)geometry.dispose();
        const key=node.material.uuid;
        if(!buckets.has(key))buckets.set(key,{material:node.material,geometries:[]});
        buckets.get(key).geometries.push(plain);removals.push(node);
      }
      for(const c of [...node.children])visit(c);
    };
    for(const c of [...root.children])visit(c);
    for(const {material,geometries} of buckets.values()){
      const geometry=mergeGeometries(geometries,false);
      if(geometry){const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
      for(const g of geometries)g.dispose();
    }
    for(const mesh of removals){mesh.parent.remove(mesh);mesh.geometry.dispose();}
    const cloned=new Map();root.userData.materials=[];
    root.traverse(node=>{
      if(!node.material)return;
      const source=node.material;
      if(!cloned.has(source.uuid)){
        const material=source.clone();
        material.userData={opacity:source.opacity,transparent:source.transparent,depthWrite:source.depthWrite};
        cloned.set(source.uuid,material);root.userData.materials.push(material);
      }
      node.material=cloned.get(source.uuid);
    });
  }
}

export function setGroupOpacity(group,alpha) {
  group.visible=alpha>.008;
  for(const material of group.userData.materials||[]) {
    const data=material.userData;
    const transparent=data.transparent||alpha<.995;
    if(material.transparent!==transparent){material.transparent=transparent;material.needsUpdate=true;}
    material.opacity=data.opacity*alpha;
    material.depthWrite=data.depthWrite&&alpha>.97;
  }
}
