import * as THREE from '../vendor/three-0.180.0/three.module.min.js';

const cityUrl = '/static/assets/labs/lab01-observatory/city-window.webp';
const colors = {violet:0xc481ff, pink:0xe16afb, blue:0x4fcfff, amber:0xffbf7b};
const vec = (x,y,z) => new THREE.Vector3(x,y,z);

function artwork(width,height,draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'),width,height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function shield(ctx,x,y,size,stroke,lock=false) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size,size);
  ctx.lineWidth = .044;
  ctx.strokeStyle = stroke;
  ctx.shadowBlur = 17; ctx.shadowColor = stroke;
  ctx.beginPath();
  ctx.moveTo(0,-.52);
  ctx.quadraticCurveTo(.19,-.39,.45,-.33);
  ctx.quadraticCurveTo(.45,.23,0,.54);
  ctx.quadraticCurveTo(-.45,.23,-.45,-.33);
  ctx.quadraticCurveTo(-.19,-.39,0,-.52);
  ctx.closePath(); ctx.stroke();
  if (lock) {
    ctx.beginPath(); ctx.arc(0,-.015,.12,Math.PI,0);ctx.stroke();
    ctx.strokeRect(-.17,-.025,.34,.25);
    ctx.fillStyle = stroke;ctx.fillRect(-.016,.062,.032,.075);
  } else {
    ctx.beginPath();
    ctx.moveTo(-.15,.01);ctx.lineTo(-.035,.13);ctx.lineTo(.17,-.12);ctx.stroke();
  }
  ctx.restore();
}

function monitorArt() {
  return artwork(1024,572,(ctx,w,h) => {
    const grad=ctx.createLinearGradient(0,h,w,0);
    grad.addColorStop(0,'#421886');grad.addColorStop(.56,'#0d1d4b');grad.addColorStop(1,'#0a4b70');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    const pool=ctx.createRadialGradient(715,165,0,715,165,350);
    pool.addColorStop(0,'#5ea8ff41');pool.addColorStop(1,'#5ea8ff00');
    ctx.fillStyle=pool;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#63bcf46b';ctx.lineWidth=1.3;
    for(let i=0;i<9;i++) {
      ctx.beginPath();ctx.ellipse(510,296,144+i*29,45+i*19,-.2,0,Math.PI*2);ctx.stroke();
    }
    for(let row=0;row<13;row++) {
      const y=54+row*27;
      ctx.fillStyle=row%3===0?'#6f66c7b0':'#438bb87d';
      ctx.fillRect(35,y,32+(row*17)%91,3);
      ctx.fillRect(866,y+1,38+(row*21)%75,2);
    }
    shield(ctx,512,171,130,'#b5d8ff');
    ctx.textAlign='center';ctx.fillStyle='#f1f4ff';ctx.font='700 67px Segoe UI, sans-serif';
    ctx.fillText('CyberQuest OS',512,314);
    ctx.fillStyle='#c9daef';ctx.font='500 26px Segoe UI, sans-serif';
    ctx.fillText('LAB-02',512,365);
  });
}

function labelArt(title, lines=[]) {
  return artwork(768,256,(ctx,w,h)=>{
    const shade=ctx.createLinearGradient(0,0,w,h);
    shade.addColorStop(0,'#291540');shade.addColorStop(1,'#121f3c');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#ca87ff';ctx.lineWidth=3;ctx.strokeRect(12,12,w-24,h-24);
    shield(ctx,109,127,103,'#d9b6ff',true);
    ctx.fillStyle='#f8eeff';ctx.font='700 57px Segoe UI';ctx.fillText(title,199,105);
    ctx.fillStyle='#d2d9f6';ctx.font='31px Segoe UI';
    lines.forEach((line,i)=>ctx.fillText(line,199,158+i*37));
  });
}

function mapArt() {
  return artwork(500,640,(ctx,w,h) => {
    ctx.fillStyle='#0c1a2d';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#487ab359';
    for(let x=22;x<w;x+=28){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=22;y<h;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ctx.fillStyle='#45bde485';
    const masses=[[127,168,75,53],[158,255,39,81],[251,166,44,34],[283,229,47,60],[346,169,80,60],[391,297,34,29]];
    for (const [cx,cy,rx,ry] of masses) {
      for(let x=cx-rx;x<cx+rx;x+=6)for(let y=cy-ry;y<cy+ry;y+=6) {
        const edge=((x-cx)/rx)**2+((y-cy)/ry)**2;
        if(edge<.86+.15*Math.sin(x*.047+y*.083))ctx.fillRect(x,y,3,3);
      }
    }
    for(let i=0;i<3;i++) {
      const y=405+i*53;
      ctx.fillStyle='#1c4568';ctx.fillRect(35,y,w-70,33);
      ctx.fillStyle='#54caff';ctx.fillRect(35,y,225-i*37,3);
      ctx.fillStyle='#8cb1c9';ctx.fillRect(49,y+14,97+i*20,2);
    }
  });
}

function glowArt() {
  return artwork(96,96,(ctx,w,h) => {
    const g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,'#ffffffa8');g.addColorStop(.26,'#ffffff50');g.addColorStop(.67,'#ffffff17');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
}

function emblemArt() {
  return artwork(512,512,(ctx)=>{
    const glow=ctx.createRadialGradient(256,268,0,256,268,230);
    glow.addColorStop(0,'#534bff53');glow.addColorStop(1,'#42d9ff00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,512,512);
    ctx.strokeStyle='#63c7ff58';ctx.lineWidth=2;
    for(const r of [149,184,220]){ctx.beginPath();ctx.arc(256,256,r,0,Math.PI*2);ctx.stroke();}
    shield(ctx,256,255,352,'#83e8ff',true);
    ctx.save();ctx.strokeStyle='#eaafff';ctx.lineWidth=2.9;ctx.lineCap='round';
    for(let i=0;i<5;i++){
      ctx.beginPath();ctx.ellipse(256,299,12+i*5,16+i*5,0,Math.PI*1.15,Math.PI*1.85);ctx.stroke();
    }
    ctx.restore();
  });
}

function chipArt(kind) {
  return artwork(256,210,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,'#163d69ef');gradient.addColorStop(1,'#161e4df5');
    ctx.fillStyle=gradient;ctx.strokeStyle='#96e2ff';ctx.lineWidth=4;
    ctx.beginPath();ctx.roundRect(7,7,w-14,h-14,25);ctx.fill();ctx.stroke();
    ctx.fillStyle='#e4f9ff';ctx.strokeStyle='#a9e8ff';ctx.lineWidth=5;
    ctx.textAlign='center';
    if(kind==='2FA'){
      ctx.beginPath();ctx.roundRect(105,25,46,74,7);ctx.stroke();
      ctx.beginPath();ctx.moveTo(114,64);ctx.lineTo(123,73);ctx.lineTo(140,53);ctx.stroke();
      ctx.font='700 43px Segoe UI';ctx.fillText('2FA',128,156);
    } else if(kind==='mail'){
      ctx.beginPath();ctx.roundRect(62,56,132,89,10);ctx.stroke();
      ctx.beginPath();ctx.moveTo(65,62);ctx.lineTo(128,110);ctx.lineTo(190,62);ctx.stroke();
      ctx.fillStyle='#ff93a7';ctx.font='700 37px Segoe UI';ctx.fillText('!',166,153);
    } else {
      ctx.beginPath();ctx.arc(128,72,22,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.ellipse(128,120,39,25,0,Math.PI,0);ctx.fill();
      ctx.font='700 30px Segoe UI';ctx.fillText('••••••',128,163);
    }
  });
}

export function buildLab02(scene, onTexture) {
  const matte=(color,roughness=.72,metalness=.1)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const unlit=(color)=>new THREE.MeshBasicMaterial({color,toneMapped:false});
  const panel=(map,transparent=false)=>new THREE.MeshBasicMaterial({map,transparent,toneMapped:false,depthWrite:!transparent,side:transparent?THREE.DoubleSide:THREE.FrontSide});
  const graphite=matte(0x22263a,.58,.27), frame=matte(0x495273,.34,.43);
  const dark=matte(0x121625,.67,.16), finish=matte(0x35304e,.30,.35);
  const leather=matte(0x242138,.85), upholstery=matte(0x383251,.81);
  const purple=unlit(colors.violet), cyan=unlit(colors.blue), warm=unlit(colors.amber);
  const glow=glowArt();
  const unit=new THREE.BoxGeometry(1,1,1);
  const root=new THREE.Group();
  scene.add(root);
  function put(geometry,material,x,y,z,group=root) {
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);group.add(mesh);return mesh;
  }
  function box(x,y,z,w,h,d,material,group=root) {
    const mesh=put(unit,material,x,y,z,group);mesh.scale.set(w,h,d);return mesh;
  }
  function beveled(x,y,z,w,h,d,r,material,group=root) {
    const shape=new THREE.Shape();
    const a=w/2-r,b=h/2-r;
    shape.moveTo(-a,-b);shape.lineTo(a,-b);shape.lineTo(a,b);shape.lineTo(-a,b);shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.001,d-2*r),bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,steps:1,curveSegments:1});
    geometry.translate(0,0,-Math.max(.001,d-2*r)/2);
    return put(geometry,material,x,y,z,group);
  }
  function cylinder(x,y,z,r,h,material,group=root) {
    return put(new THREE.CylinderGeometry(r,r,h,32),material,x,y,z,group);
  }
  function screen(texture,x,y,z,w,h,group=root,transparent=false) {
    return put(new THREE.PlaneGeometry(w,h),panel(texture,transparent),x,y,z,group);
  }
  function ring(x,y,z,r,tube,material,group=root) {
    const mesh=put(new THREE.TorusGeometry(r,tube,10,72),material,x,y,z,group);mesh.rotation.x=-Math.PI/2;return mesh;
  }
  function glowPlane(x,y,z,w,h,color,opacity) {
    const surface=new THREE.MeshBasicMaterial({map:glow,color,opacity,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const mesh=put(new THREE.PlaneGeometry(w,h),surface,x,y,z);
    mesh.rotation.x=-Math.PI/2;return mesh;
  }
  function lamp(color,intensity,distance,x,y,z) {
    const light=new THREE.PointLight(color,intensity,distance,2);
    light.position.set(x,y,z);scene.add(light);return light;
  }

  scene.background=new THREE.Color(0x11172d);
  scene.add(new THREE.HemisphereLight(0xd3dcff,0x62516f,2.15));
  const rim=new THREE.DirectionalLight(0xc1daff,2.15);rim.position.set(-3,5,4);scene.add(rim);
  lamp(colors.violet,28,5.6,1.3,3.15,-2.6);
  lamp(colors.amber,15,5,-4.2,1.6,-2.5);
  lamp(colors.blue,13,4.6,3.8,1.85,-1.1);

  // Panoramic windows and metal mullions.
  box(0,-.09,.35,15,.18,14.4,matte(0x282f44,.44,.27));
  box(0,2.5,-5.1,15,5.1,.28,dark);
  box(-7.16,2.55,.1,.23,5.1,12,graphite);
  box(7.16,2.55,.1,.23,5.1,12,graphite);
  box(0,5.06,.45,15,.19,13,dark);
  const backdrop=screen(null,-.1,2.7,-4.94,13.82,3.92);
  backdrop.material.color.set(0x394975);
  let disposed=false;
  new THREE.TextureLoader().load(cityUrl,texture=>{
    if(disposed){texture.dispose();return;}
    texture.colorSpace=THREE.SRGBColorSpace;
    backdrop.material.map=texture;backdrop.material.color.set(0xffffff);
    backdrop.material.needsUpdate=true;
    onTexture();
  },undefined,()=>{});
  for(const x of [-7,-4.28,-1.51,1.26,4.03,6.78]) {
    box(x,2.73,-4.8,.10,4.0,.17,graphite);
    box(x+.04,2.73,-4.70,.016,4,.04,frame);
  }
  for(const y of [.73,4.67,4.16]) box(-.13,y,-4.81,14,.092,.18,frame);
  box(-.13,.71,-4.63,14,.13,.46,graphite);
  box(-.13,.76,-4.39,14,.013,.03,cyan);
  for(const x of [-6.25,-3.85,-1.4,1.05,3.5,5.95]){
    box(x,4.85,.15,.14,.16,10.2,graphite);
    box(x,4.747,.15,.028,.021,9.65,x===-1.4||x===3.5?cyan:purple);
  }
  for(const z of [-4.6,-.65,3.2]){
    box(0,4.82,z,14.15,.19,.16,graphite);
    box(0,4.71,z,13.55,.025,.038,warm);
  }
  for(const x of [-6.91,6.91]){
    box(x,.16,.25,.14,.125,10.65,frame);
    box(x-.025,.234,.25,.043,.018,10.4,x<0?warm:purple);
  }
  for(let x=-7;x<7;x+=1.35) box(x,.002,.52,.012,.003,12.8,dark);
  for(let z=-4.7;z<6.5;z+=1.42) box(0,.004,z,14,.003,.012,dark);
  glowPlane(-3,.011,-1.5,5.1,5.2,colors.amber,.35);
  glowPlane(.5,.012,-1.4,6.2,6.1,colors.violet,.72);
  glowPlane(4.02,.013,-.45,4.4,5.5,colors.blue,.85);
  glowPlane(4.2,.014,.55,3.2,4.4,colors.pink,.45);

  // Ceiling fixture above the main desk.
  cylinder(.34,4.66,-1.86,1.65,.27,dark);
  ring(.34,4.51,-1.86,1.57,.064,frame);
  ring(.34,4.481,-1.86,1.37,.045,purple);
  ring(.34,4.475,-1.86,1.12,.016,cyan);
  const ceilingSeal=screen(emblemArt(),.34,4.46,-1.86,1.31,1.31,root,true);
  ceilingSeal.rotation.x=Math.PI/2;
  const floorSeal=screen(emblemArt(),.47,.018,1.18,2.65,2.65,root,true);
  floorSeal.rotation.x=-Math.PI/2;

  // Workbench and the textured monitor, centered on entry.
  const deskZ=-2.39;
  beveled(.02,1.08,deskZ,5.55,.16,1.61,.052,finish);
  box(.02,1.012,-1.569,5.30,.028,.042,purple);
  box(.02,1.051,-1.556,5.13,.013,.021,warm);
  box(.1,.75,-2.53,3.2,.54,.25,dark);
  for(const x of [-2.29,2.14]){
    beveled(x,.526,deskZ,.65,.99,1.20,.068,graphite);
    box(x,.096,-1.78,.64,.031,.032,warm);
    box(x-.29,.53,-1.767,.018,.77,.023,purple);
  }
  for(const y of [.29,.53,.77]){
    beveled(2.14,y,-1.766,.49,.19,.036,.012,finish);
    box(2.14,y+.037,-1.738,.18,.014,.025,frame);
  }
  const monitorX=.18,monitorY=2.01,monitorZ=-2.58;
  beveled(monitorX,monitorY,monitorZ,2.74,1.57,.16,.06,frame);
  beveled(monitorX,monitorY,monitorZ+.066,2.66,1.484,.051,.022,dark);
  const monitor=screen(monitorArt(),monitorX,monitorY+.03,monitorZ+.101,2.56,1.391);
  box(monitorX,1.21,-2.63,.12,.43,.17,frame);
  beveled(monitorX,1.196,-2.53,.83,.064,.43,.024,graphite);
  box(1.21,1.263,-2.477,.065,.012,.019,cyan);
  const keyboard=beveled(.12,1.184,-1.91,1.49,.05,.38,.018,dark);
  keyboard.rotation.x=.05;
  const keys=new THREE.InstancedMesh(unit,matte(0x899ed4,.42,.27),60);
  const temp=new THREE.Object3D();
  for(let i=0;i<60;i++){
    temp.position.set(-.53+i%15*.092,1.215,-2.054+Math.floor(i/15)*.089);
    temp.scale.set(.075,.019,.073);temp.updateMatrix();keys.setMatrixAt(i,temp.matrix);
    keys.setColorAt(i,new THREE.Color(i%15<6?0xc36eff:0x62b6ee));
  }
  root.add(keys);
  const mouse=put(new THREE.SphereGeometry(1,18,12),frame,1.22,1.19,-1.92);
  mouse.scale.set(.131,.073,.173);
  box(1.22,1.253,-1.95,.017,.014,.072,cyan);
  const headset=new THREE.Group();headset.position.set(-1.62,1.55,-2.28);root.add(headset);
  put(new THREE.TorusGeometry(.242,.041,10,34,Math.PI),frame,0,0,0,headset);
  for(const x of [-.242,.242]){
    beveled(x,-.106,0,.16,.27,.19,.046,graphite,headset);
    const ear=put(new THREE.TorusGeometry(.087,.011,8,26),purple,x,-.117,.098,headset);ear.scale.y=1.15;
  }
  cylinder(-1.62,1.177,-2.28,.26,.046,frame);
  box(-1.62,1.32,-2.42,.035,.32,.038,dark);
  cylinder(1.75,1.27,-2.11,.105,.25,finish);
  for(let i=0;i<4;i++) {
    const pen=box(1.695+i*.038,1.47,-2.10,.016,.26,.016,i%2?warm:frame);pen.rotation.z=(i-1.5)*.16;
  }
  for (let i=0;i<3;i++) beveled(2.18,1.172+i*.045,-2.28,.57,.043,.34,.013,i===1?frame:finish);

  // Modelled chair, cabinet, books and plants.
  const chair=new THREE.Group();chair.position.set(-1.34,0,-.18);chair.rotation.y=-.4;root.add(chair);
  beveled(0,.68,0,.72,.16,.66,.065,leather,chair);
  const back=beveled(0,1.285,.282,.68,1.08,.17,.069,leather,chair);back.rotation.x=.14;
  const cushion=beveled(0,1.31,.183,.51,.86,.10,.045,upholstery,chair);cushion.rotation.x=.14;
  const crest=screen(emblemArt(),0,1.38,.367,.39,.39,chair,true);
  crest.rotation.x=.12;
  for(const x of [-.329,.329]){
    const edge=box(x,1.27,.34,.023,.77,.026,purple,chair);edge.rotation.x=.14;
    box(x,.84,-.06,.042,.302,.049,frame,chair);
    beveled(x,.99,-.08,.115,.052,.37,.021,upholstery,chair);
  }
  cylinder(0,.35,0,.074,.53,frame,chair);
  for(let i=0;i<5;i++){
    const arm=new THREE.Group();arm.rotation.y=i*Math.PI*2/5;chair.add(arm);
    box(0,.102,.245,.062,.046,.47,frame,arm);
    const wheel=put(new THREE.CylinderGeometry(.06,.06,.061,16),dark,0,.061,.46,arm);wheel.rotation.z=Math.PI/2;
  }
  function plant(x,y,z,scale) {
    const group=new THREE.Group();group.position.set(x,y,z);group.scale.setScalar(scale);root.add(group);
    put(new THREE.CylinderGeometry(.23,.174,.38,22),matte(0x626e8a,.6,.1),0,.19,0,group);
    cylinder(0,.379,0,.202,.015,dark,group);
    const leafGeometry=new THREE.SphereGeometry(1,13,8);
    const green=[matte(0x3e7c54,.92),matte(0x67954a,.86),matte(0x295c49,.88)];
    for(let i=0;i<15;i++){
      const angle=i*2.4, length=.28+(i%4)*.08;
      const direction=vec(Math.cos(angle)*.74,.48+(i%3)*.16,Math.sin(angle)*.74).normalize();
      const center=vec(Math.cos(angle)*.13,.49+i*.032,Math.sin(angle)*.13).addScaledVector(direction,length*.68);
      const leaf=put(leafGeometry,green[i%3],center.x,center.y,center.z,group);
      leaf.scale.set(.077,length,.025);leaf.quaternion.setFromUnitVectors(vec(0,1,0),direction);
    }
  }
  beveled(-4.55,.62,-3.06,2.0,1.18,.93,.055,graphite);
  box(-4.55,1.18,-3.055,2.06,.07,1.0,finish);
  box(-4.55,1.129,-2.55,1.93,.025,.038,warm);
  for(const x of [-5.11,-4.49,-3.91]) {
    beveled(x,.65,-2.576,.55,.79,.035,.013,dark);
    box(x+.168,.79,-2.542,.12,.015,.017,frame);
  }
  plant(-3.64,1.215,-3.07,1.18);
  plant(-5.95,0,1.9,1.85);
  beveled(-3.51,.61,3.59,2.08,1.20,1.19,.075,graphite);
  box(-3.51,1.204,4.19,1.97,.021,.037,purple);
  const bookTitles=['Құпиясөз саясаты','Аутентификация','Киберқауіпсіздік'];
  for(let i=0;i<3;i++) {
    const spine=artwork(512,52,(ctx,w,h)=>{
      ctx.fillStyle=i===1?'#2b354f':'#232238';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#f2e9fb';ctx.font='29px Segoe UI';ctx.fillText(bookTitles[i],51,33);
      ctx.fillStyle='#c784ff';ctx.fillRect(22,8,5,36);
    });
    beveled(-3.31,1.29+i*.125,3.68,1.14,.112,.68,.024,i===1?frame:finish);
    screen(spine,-3.31,1.29+i*.125,4.023,1.07,.103);
  }
  beveled(3.52,.66,4.35,1.54,1.22,1.10,.077,graphite);
  beveled(3.52,1.29,4.35,1.61,.12,1.17,.047,finish);
  box(3.52,1.251,3.752,1.49,.022,.013,warm);
  const notebook=beveled(3.15,1.377,4.25,.57,.058,.39,.016,frame);
  notebook.rotation.y=.19;
  cylinder(3.43,1.47,3.96,.105,.25,finish);
  for(let i=0;i<3;i++){
    const pencil=box(3.38+i*.052,1.64,3.96,.019,.27,.018,i%2?purple:frame);
    pencil.rotation.z=(i-1)*.20;
  }

  // Server racks and the blue control display.
  const indicator=[];
  function rack(x,y,z,scale){
    const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);root.add(g);
    beveled(0,1.30,0,1.36,2.6,.83,.055,frame,g);
    beveled(0,1.30,.419,1.22,2.44,.052,.023,dark,g);
    box(-.565,1.31,.461,.028,2.35,.019,purple,g);
    box(.565,1.31,.461,.028,2.35,.019,cyan,g);
    for(let i=0;i<9;i++){
      const h=.29+i*.243;
      beveled(0,h,.457,1.02,.16,.035,.012,graphite,g);
      for(let j=0;j<3;j++)box(-.34+j*.108,h,.481,.081,.028,.014,frame,g);
      indicator.push(box(.20,h,.486,.102,.021,.015,i%3?cyan:warm,g));
      indicator.push(box(.34,h,.486,.038,.021,.015,purple,g));
    }
  }
  rack(4.48,.02,-3.11,1.16);
  rack(3.46,.02,-2.98,.65);
  beveled(4.86,3.77,-3.42,2.63,.83,.103,.042,finish);
  screen(labelArt('LAB-02',['Құпиясөздер және','аутентификация']),4.86,3.77,-3.357,2.56,.80);
  const wallDisplay=new THREE.Group();
  wallDisplay.position.set(6.06,2.3,-2.34);wallDisplay.rotation.y=-.53;root.add(wallDisplay);
  beveled(0,0,0,1.67,2.61,.12,.049,frame,wallDisplay);
  screen(mapArt(),0,0,.07,1.57,2.50,wallDisplay);

  // 3D pedestal carries translucent shields and independent floating panels.
  const px=3.72,pz=-.36;
  cylinder(px,.16,pz,1.21,.30,graphite);
  ring(px,.304,pz,1.212,.017,purple);
  cylinder(px,.351,pz,.99,.16,frame);
  ring(px,.432,pz,.93,.018,cyan);
  cylinder(px,.444,pz,.76,.05,dark);
  ring(px,.476,pz,.72,.017,cyan);
  ring(px,.473,pz,.54,.009,purple);
  const projection=new THREE.Group();projection.position.set(px,.45,pz);root.add(projection);
  const seal=screen(emblemArt(),0,1.29,0,1.86,1.86,projection,true);
  seal.material.blending=THREE.AdditiveBlending;
  for(const z of [-.12,-.24]){
    const ghost=screen(seal.material.map,0,1.29,z,1.86,1.86,projection,true);
    ghost.material.opacity=.16;ghost.material.blending=THREE.AdditiveBlending;
  }
  for(const x of [-.48,.48]){
    const beam=box(x,.60,-.11,.014,1.22,.014,cyan,projection);
    beam.material=beam.material.clone();beam.material.transparent=true;beam.material.opacity=.30;
  }
  const holoLight=lamp(0x6fdfff,5.5,3.9,px,1.12,pz);
  const cards=[
    ['account',-.96,1.35,.10,-.15],
    ['2FA',.93,1.80,-.03,.16],
    ['mail',.82,.84,.14,-.11],
  ].map(([kind,x,y,z,tilt])=>{
    const mesh=screen(chipArt(kind),x,y,z,.76,.623,projection,true);
    mesh.rotation.z=tilt;
    return {mesh,y};
  });

  return {root,monitor,projection,cards,floorSeal,holoLight,indicator,unit,glow,markDisposed:()=>{disposed=true;}};
}

