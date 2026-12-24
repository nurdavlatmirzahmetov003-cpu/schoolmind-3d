
import * as THREE from '../vendor/three-0.180.0/three.module.min.js';

const palette = {
  wall: 0x20263a, seam: 0x101622, metal: 0x41495f, dark: 0x121727,
  floor: 0x303944, desk: 0x49434c, purple: 0xa96bff, cyan: 0x72e7f4,
};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => !reduced.matches && document.documentElement.dataset.cqAnimations !== 'off';

function surfaceTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function cityTexture() {
  return surfaceTexture(1024, 512, (ctx, width, height) => {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#0a132b');
    sky.addColorStop(.62, '#322153');
    sky.addColorStop(1, '#6c3b75');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const moon = ctx.createRadialGradient(240, 115, 8, 240, 115, 130);
    moon.addColorStop(0, '#8fa6eb88');
    moon.addColorStop(1, '#8fa6eb00');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, width, height);
    let seed = 1042;
    const next = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    for (let layer = 0; layer < 3; layer++) {
      for (let x = -20; x < width;) {
        const w = 19 + next() * 52;
        const bottom = 310 + layer * 52;
        const y = bottom - next() * (136 + layer * 57) - 24;
        ctx.fillStyle = ['#272743', '#1b1b3d', '#101730'][layer];
        ctx.fillRect(x, y, w, height - y);
        ctx.fillStyle = ['#6b6e9b', '#7478ad', '#6f93c8'][layer];
        ctx.fillRect(x, y, 2, height - y);
        if (next() > .65) ctx.fillRect(x + w * .55, y - 19, 1.5, 18);
        for (let row = y + 10; row < height; row += 13) {
          for (let col = x + 6; col < x + w - 5; col += 9) {
            if (next() < .59) continue;
            ctx.fillStyle = next() > .8 ? '#efb1df99' : '#7dbbf080';
            ctx.fillRect(col, row, 3, 4);
          }
        }
        x += w + 3 + next() * 8;
      }
    }
  });
}

function monitorTexture() {
  return surfaceTexture(1024, 576, (ctx, width, height) => {
    const fill = ctx.createRadialGradient(530, 218, 28, 530, 218, 598);
    fill.addColorStop(0, '#31345e');
    fill.addColorStop(.46, '#182544');
    fill.addColorStop(1, '#0c162e');
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#7999d33f';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(514, 258, 115 + i * 65, 39 + i * 18, -.24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#a7e6ff';
    ctx.beginPath();
    ctx.moveTo(512, 84); ctx.lineTo(549, 99); ctx.lineTo(543, 133);
    ctx.quadraticCurveTo(533, 153, 512, 163);
    ctx.quadraticCurveTo(491, 153, 481, 133);
    ctx.lineTo(475, 99); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#e8f2ff';
    ctx.textAlign = 'center';
    ctx.font = '700 64px Segoe UI, sans-serif';
    ctx.fillText('CyberQuest OS', 512, 265);
    ctx.fillStyle = '#acd8ef';
    ctx.font = '400 25px Segoe UI, sans-serif';
    ctx.fillText('LAB-01  ·  CQ-1042', 512, 310);
    ctx.textAlign = 'left';
    ctx.font = '400 17px Consolas, monospace';
    ctx.fillStyle = '#b2e5f2';
    ctx.fillText('●  CQ ACADEMY NETWORK', 35, 535);
  });
}

function buildScene(scene) {
  const standard = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
  const metal = standard(palette.metal, .48, .35);
  const wall = standard(palette.wall);
  const dark = standard(palette.dark, .7, .12);
  const trim = standard(palette.seam);
  const desk = standard(palette.desk, .48, .13);
  const gray = standard(0x62657c, .56, .4);
  const light = color => new THREE.MeshBasicMaterial({color});
  const purple = light(palette.purple);
  const cyan = light(palette.cyan);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  function box(x, y, z, w, h, d, material, parent = scene) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function panel(x, y, z, w, h, texture) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map:texture}));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  scene.background = new THREE.Color(0x141426);
  scene.fog = new THREE.Fog(0x141426, 10, 22);
  scene.add(new THREE.HemisphereLight(0xb0bbff, 0x241929, 2.05));
  const ceilingLight = new THREE.PointLight(0xa28af7, 32, 11, 2);
  ceilingLight.position.set(-.9, 3.65, 0);
  scene.add(ceilingLight);
  const screenLight = new THREE.PointLight(0x7cc9ff, 3.8, 3.6, 2);
  screenLight.position.set(0, 1.52, -1.64);
  scene.add(screenLight);
  const deskWash = new THREE.PointLight(0xc160ff, 9, 4.7, 2);
  deskWash.position.set(-1.95, .82, -1.96);
  scene.add(deskWash);
  const rackWash = new THREE.PointLight(0xb043ff, 11, 5, 2);
  rackWash.position.set(2.58, 1.52, -2.72);
  scene.add(rackWash);


  // Room planes and inset window surround.
  box(0,-.07,-.15,10.8,.14,9.6,standard(palette.floor,.72,.14));
  box(0,2.05,-4.5,10.8,4.1,.15,wall);
  box(-5.4,2.05,-.1,.14,4.1,9.5,wall);
  box(5.4,2.05,-.1,.14,4.1,9.5,wall);
  box(0,4.08,-.15,10.8,.13,9.6,dark);
  const cityFallback = cityTexture();
  const glass = panel(-.35,2.27,-4.37,9.6,2.98,cityFallback);
  new THREE.TextureLoader().load('/static/assets/labs/lab01-observatory/city-window.webp', texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    glass.material.map = texture;
    glass.material.toneMapped = false;
    glass.material.needsUpdate = true;
    cityFallback.dispose();
  }, undefined, () => {});
  for (const y of [.755,3.785]) box(-.35,y,-4.3,9.74,.11,.18,gray);
  for (const x of [-5.17,-3.27,-1.39,.50,2.39,4.47]) {
    box(x,2.27,-4.25,.066,3.05,.2,metal);
    box(x+.028,2.27,-4.14,.012,3.05,.02,dark);
  }
  box(-.35,.77,-4.15,9.72,.075,.52,dark);
  box(-.35,.805,-3.91,9.62,.012,.018,cyan);

  // Ribbed ceiling baffles and a soft perimeter wash frame the window.
  const shade = standard(0x252b36,.86);
  const ceilingDiffuser = light(0xc4c6ee);
  for (const z of [-3.58,-.85,1.8]) {
    box(0,3.88,z,10.2,.24,.21,shade);
    box(0,3.74,z,9.86,.025,.075,ceilingDiffuser);
    for (const x of [-4.6,4.6]) {
      const brace = box(x,3.45,z,1.3,.19,.21,shade);
      brace.rotation.z = x<0 ? Math.PI/4 : -Math.PI/4;
    }
  }
  for(let i=0;i<18;i++) {
    const z = -3.98 + i * .39;
    box(-5.27,2.38,z,.18,2.75,.083,shade);
    box(5.27,2.38,z,.18,2.75,.083,shade);
  }
  const deskArea = standard(0x262638,.97);
  box(.08,.015,-1.43,5.8,.027,4.2,deskArea);
  for (const x of [-2.84,3]) box(x,.038,-1.43,.026,.013,4.21,metal);
  for (const z of [-3.53,.67]) box(.08,.038,z,5.85,.013,.026,metal);
  const windowFill = new THREE.DirectionalLight(0xa8ceff,1.9);
  windowFill.position.set(-3,2.8,-5);
  scene.add(windowFill);
  for (const x of [-4.05,-1.36,1.36,4.05]) {
    box(x,3.9,-.4,.075,.04,7.6,trim);
    box(x,3.875,-.7,.026,.014,5.8,x<0?cyan:purple);
  }
  for (const x of [-4.6,4.6]) {
    box(x,.075,-.25,.036,.03,8.4,x<0?cyan:purple);
    box(x,1.1,-4.37,.036,2.1,.027,x<0?cyan:purple);
  }
  for (let x=-5;x<5;x+=1.35) box(x,.004,-.12,.01,.007,9,trim);
  for (let z=-4;z<4;z+=1.38) box(0,.006,z,10.6,.006,.01,trim);
  box(0,.065,-4.37,10.5,.13,.15,trim);
  box(-5.3,.065,-.17,.15,.13,9,trim);
  box(5.3,.065,-.17,.15,.13,9,trim);

  // Primary station with physical display, keyboard, mouse and case.
  box(-.17,.86,-2.21,4.05,.105,1.43,desk);
  box(-.17,.809,-1.497,4.05,.035,.035,metal);
  box(-.17,.81,-1.474,3.47,.012,.009,cyan);
  for (const x of [-1.97,1.63]) {
    box(x,.405,-2.13,.11,.8,.13,metal);
    box(x,.043,-2.13,.21,.08,1.28,dark);
    box(x,.72,-2.7,.12,.14,.28,metal);
  }
  const screenX = -.37, screenY = 1.76, screenZ = -2.49;
  box(screenX,screenY,-2.62,2.27,1.35,.23,metal);
  box(screenX,screenY,-2.5,2.22,1.3,.04,dark);
  const screen = panel(screenX,screenY+.016,screenZ+.018,2.11,1.18,monitorTexture());
  const led = box(screenX+1.04,screenY-.608,screenZ+.013,.027,.013,.007,light(0x82ffef));
  box(screenX,1.063,-2.65,.18,.35,.18,gray);
  box(screenX,.93,-2.56,1.05,.041,.49,dark);
  box(screenX,.901,-1.87,1.93,.012,.57,dark);
  box(screenX-0.08,.943,-1.8,1.34,.04,.37,metal);
  const keys = new THREE.InstancedMesh(cube, standard(0x7a7d9d), 56);
  const key = new THREE.Object3D();
  for (let idx=0;idx<56;idx++) {
    key.position.set(screenX-.672+(idx%14)*.09,.971,-1.928+Math.floor(idx/14)*.085);
    key.scale.set(.071,.012,.062);
    key.updateMatrix();
    keys.setMatrixAt(idx,key.matrix);
  }
  scene.add(keys);
  const mouse = new THREE.Mesh(new THREE.SphereGeometry(1,16,10),gray);
  mouse.scale.set(.114,.056,.164);
  mouse.position.set(.72,.936,-1.74);
  scene.add(mouse);
  box(.72,.988,-1.8,.012,.016,.061,purple);
  box(-1.85,1.06,-2.64,.29,.34,.24,dark);
  box(-1.85,1.07,-2.516,.016,.026,.012,cyan);
  box(1.3,.38,-2.42,.52,.75,.57,dark);
  box(1.3,.55,-2.123,.405,.019,.018,purple);
  for (let i=0;i<5;i++) box(1.3,.18+i*.054,-2.12,.4,.017,.022,metal);

  // Side monitor, desk lamp, notebooks and a training handset.
  const metrics = surfaceTexture(640,440,(ctx,w,h) => {
    ctx.fillStyle='#0f1827';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#a8d8ed';ctx.font='600 32px Segoe UI';ctx.fillText('БАЙЛАНЫС ЖУРНАЛЫ',37,60);
    for (let i=0;i<4;i++) {
      const y=105+i*77;
      ctx.fillStyle='#202d43';ctx.fillRect(35,y,w-70,58);
      ctx.fillStyle=['#4fd3a8','#eebd72','#b08af7','#70c8e2'][i];ctx.fillRect(53,y+21,15,15);
      ctx.fillStyle='#b4c9dc';ctx.font='25px Segoe UI';
      ctx.fillText(['SMS','Қоңырау','Мессенджер','Дәлелдер'][i],90,y+36);
      ctx.fillStyle='#66839e';ctx.fillRect(406,y+24,90-i*11,7);
    }
  });
  box(1.19,1.58,-2.68,.83,.65,.12,metal);
  panel(1.19,1.58,-2.608,.765,.57,metrics);
  box(1.19,1.09,-2.69,.085,.33,.12,gray);
  box(1.19,.926,-2.62,.45,.035,.31,dark);

  const lamp = standard(0x4f5573,.29,.55);
  box(-1.78,.936,-2.28,.27,.045,.23,lamp);
  const lampStem = box(-1.78,1.17,-2.31,.037,.51,.035,lamp);
  lampStem.rotation.z = -.14;
  box(-1.64,1.42,-2.31,.35,.06,.13,lamp);
  box(-1.64,1.387,-2.31,.29,.01,.1,light(0xffdfb6));
  const lampGlow = new THREE.PointLight(0xffcc98,2.5,1.58,2);
  lampGlow.position.set(-1.64,1.37,-2.28);
  scene.add(lampGlow);
  box(-1.44,.929,-1.93,.34,.045,.49,standard(0x553e5c));
  box(-1.44,.941,-1.927,.31,.018,.46,standard(0xccb5a4));
  box(-1.44,.954,-1.93,.34,.015,.49,standard(0x6b4a73));
  box(.98,.929,-1.67,.18,.025,.34,metal);
  box(.98,.944,-1.67,.162,.008,.318,dark);
  box(.98,.951,-1.754,.133,.002,.072,light(0x97d5ef));

  // A chair and a slim cabinet ground the workstation in the room.
  const chair = new THREE.Group();
  chair.position.set(-1.9,0,-.48);
  chair.rotation.y=-.3;
  scene.add(chair);
  const fabric = standard(0x342043,.95);
  box(0,.47,0,.71,.13,.65,fabric,chair);
  box(0,.9,.27,.68,.78,.11,fabric,chair);
  box(0,1.27,.263,.56,.033,.025,purple,chair);
  box(0,.255,0,.09,.36,.09,metal,chair);
  for (let i=0;i<5;i++) {
    const spoke = new THREE.Group();
    spoke.rotation.y=i*Math.PI*2/5;
    chair.add(spoke);
    box(0,.085,.23,.055,.05,.44,metal,spoke);
    box(0,.044,.44,.08,.09,.09,dark,spoke);
  }
  box(-3.8,.44,-3.63,1.35,.83,.61,metal);
  box(-3.8,.867,-3.63,1.42,.088,.66,desk);
  for (const y of [.23,.49,.73]) {
    box(-3.8,y,-3.306,1.23,.21,.046,wall);
    box(-3.8,y+.056,-3.275,.22,.021,.022,gray);
  }
  box(-4.1,.981,-3.62,.45,.153,.35,dark);
  box(-4.1,1.034,-3.438,.31,.019,.014,cyan);

  // Right-hand cabinet and animated status strips.
  box(3.33,1.38,-3.5,1.22,2.68,.83,metal);
  box(3.33,1.38,-3.076,1.06,2.47,.036,dark);
  const indicators = [];
  const scan = box(3.33,1.5,-2.989,.865,.012,.012,light(0xa459ff));
  box(2.762,1.38,-3.03,.017,2.49,.014,purple);
  box(3.892,1.38,-3.03,.017,2.49,.014,cyan);

  for (let i=0;i<10;i++) {
    const y = .42+i*.192;
    box(3.33,y,-3.044,.92,.112,.053,trim);
    for (let j=0;j<3;j++) box(3.07+j*.12,y,-3.013,.065,.019,.013,metal);
    indicators.push(box(3.68,y,-3.006,.064,.019,.015,light(i%3===0?palette.purple:palette.cyan)));
  }
  const fans = [];
  for (const x of [3.07,3.59]) {
    const fan = new THREE.Group();
    fan.position.set(x,2.43,-3.027);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(.205,28), dark);
    fan.add(disk);
    const rim = new THREE.Mesh(new THREE.RingGeometry(.177,.185,32),cyan);
    rim.position.z=.021;
    fan.add(rim);
    const rotor = new THREE.Group();
    rotor.position.z=.015;
    for (let j=0;j<5;j++) {
      const blade=box(0,0,0,.068,.289,.016,gray,rotor);
      blade.rotation.z=j*Math.PI/5;
    }
    fan.add(rotor);
    scene.add(fan);
    fans.push(rotor);
  }
  // A physical evidence table with a lightweight, three-dimensional projection.
  const pedestal = standard(0x3b4154,.48,.27);
  const tableX = 2.8;
  const tableZ = -.76;
  const diskGeometry = new THREE.CylinderGeometry(1,1,1,40);
  function disk(radius,height,y,material) {
    const mesh = new THREE.Mesh(diskGeometry,material);
    mesh.position.set(tableX,y,tableZ);
    mesh.scale.set(radius,height,radius);
    scene.add(mesh);
    return mesh;
  }
  disk(.69,.12,.07,dark);
  disk(.49,.56,.36,pedestal);
  disk(.78,.13,.69,metal);
  disk(.70,.037,.772,standard(0x243748,.28,.45));
  disk(.54,.012,.793,light(0x335973));
  const topRing = new THREE.Mesh(new THREE.RingGeometry(.59,.601,56),cyan);
  topRing.rotation.x=-Math.PI/2;
  topRing.position.set(tableX,.794,tableZ);
  scene.add(topRing);
  const holo = new THREE.Group();
  holo.position.set(tableX,1.32,tableZ);
  scene.add(holo);
  const shell = new THREE.IcosahedronGeometry(.345,1);
  const core = new THREE.Mesh(shell,new THREE.MeshBasicMaterial({color:0x886aff,transparent:true,opacity:.13}));
  holo.add(core);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shell,12),new THREE.LineBasicMaterial({color:0x83dafe,transparent:true,opacity:.67}));
  holo.add(edges);
  const orbitMaterial = new THREE.MeshBasicMaterial({color:0xc6a1ff,transparent:true,opacity:.56});
  const satelliteGeometry = new THREE.OctahedronGeometry(.047);
  const orbitGeometry = new THREE.TorusGeometry(.526,.007,6,48);
  for (let i=0;i<3;i++) {
    const orbit = new THREE.Group();
    orbit.rotation.set(.64+i*.70, i*.8, .25);
    orbit.add(new THREE.Mesh(orbitGeometry,orbitMaterial));
    const node = new THREE.Mesh(satelliteGeometry,light(i===1?0xf0beff:0x97efff));
    node.position.set(.526,0,0);
    orbit.add(node);
    holo.add(orbit);
  }
  const tableGlow=new THREE.PointLight(0x68c3ff,5.5,2.35,2);
  tableGlow.position.set(tableX,1.1,tableZ);
  scene.add(tableGlow);

  const plaque = surfaceTexture(512,160,(ctx,w,h) => {
    ctx.fillStyle='#141a31';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#87d9e7';ctx.fillRect(18,25,5,107);
    ctx.fillStyle='#e5efff';ctx.font='700 60px Segoe UI';ctx.fillText('LAB  /  01',53,77);
    ctx.fillStyle='#afbad9';ctx.font='400 24px Segoe UI';ctx.fillText('ЦИФРЛЫҚ ТЕРГЕУ',55,119);
  });
  panel(3.35,3.18,-3.04,1.21,.38,plaque);
  return {screen, screenLight, indicators, fans, led, cube, scan, rackWash, holo};
}

export function mountLabRoom({container, hotspot, activate, fallback}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'low-power'});
  } catch {
    fallback();
    return null;
  }
  const scene = new THREE.Scene();
  const room = buildScene(scene);
  const camera = new THREE.PerspectiveCamera(54,1,.05,25);
  const initial = V3(.75,1.87,3.38);
  let yaw=.091, pitch=-.105, shown=true, request=0, last=0, travel=null, drag=null;
  let width=1, height=1;
  const keys = new Set();
  const projected = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const screenPoint = V3(room.screen.position.x,room.screen.position.y+.015,room.screen.position.z);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.domElement.className = 'lab01-scene-canvas';
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label','Тергеу бөлмесі. WASD пернелерімен қозғалыңыз.');
  container.prepend(renderer.domElement);
  const canvas = renderer.domElement;
  camera.position.copy(initial);
  const listen = new AbortController();
  const on = (target,event,fn) => target.addEventListener(event,fn,{signal:listen.signal});
  const prefersMobile = () => width < 650;

  function face() {
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();
  }
  function resize() {
    if (!container.clientWidth || !container.clientHeight) return;
    width = container.clientWidth;
    height = container.clientHeight;
    camera.aspect = width/height;
    camera.fov = prefersMobile() ? 66 : 54;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  function nudge(direction, distance=.32) {
    if(!shown || travel) return;
    const axis = {left:[-1,0],right:[1,0],forward:[0,1],backward:[0,-1]}[direction];
    if (!axis) return;
    const [side,advance]=axis;
    movement.set(Math.cos(yaw)*side-Math.sin(yaw)*advance,0,-Math.sin(yaw)*side-Math.cos(yaw)*advance);
    camera.position.addScaledVector(movement,distance);
    camera.position.x = THREE.MathUtils.clamp(camera.position.x,-4.74,4.74);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z,-1.19,4.04);
  }

  function animate(now) {
    request = 0;
    if (!shown) return;
    request=requestAnimationFrame(animate);
    if (document.hidden) {last=0;return;}
    if (last && now-last < 24) return;
    const elapsed=Math.min(48,last ? now-last : 0);
    last=now;
    const sceneTime=now/1000;
    for (const [key, direction] of [['w','forward'],['s','backward'],['a','left'],['d','right']]) {
      if (keys.has(key)) nudge(direction,elapsed*.0021);
    }
    if (keys.has('arrowleft')) yaw+=elapsed*.001;
    if (keys.has('arrowright')) yaw-=elapsed*.001;
    if (keys.has('arrowup')) pitch=Math.min(.48,pitch+elapsed*.00078);
    if (keys.has('arrowdown')) pitch=Math.max(-.59,pitch-elapsed*.00078);
    if (travel) {
      const fraction = Math.min(1,(now-travel.started)/travel.duration);
      const t = fraction*fraction*(3-2*fraction);
      camera.position.lerpVectors(travel.from,travel.to,t);
      yaw = THREE.MathUtils.lerp(travel.yaw,travel.toYaw,t);
      pitch = THREE.MathUtils.lerp(travel.pitch,travel.toPitch,t);
      if (fraction===1) {
        const done=travel.done;
        travel=null;
        done?.();
        if (!shown) return;
      }
    }
    face();
    if (motion()) {
      room.holo.rotation.y=sceneTime*.38;
      room.holo.position.y=1.32+Math.sin(sceneTime*1.4)*.041;
      room.fans.forEach((fan,i)=>fan.rotation.z=sceneTime*(i?6.7:5.3));
      room.indicators.forEach((led,i)=>led.material.color.setHex((Math.floor(sceneTime*1.9+i*.57)%5===0)?0x356c9e:i%3===0?palette.purple:palette.cyan));
      room.screenLight.intensity=3.9+Math.sin(sceneTime*2.25)*.55;
      room.scan.position.y=1.28+Math.sin(sceneTime*1.4)*.88;
      room.rackWash.intensity=11+Math.sin(sceneTime*1.4)*3.7;
      room.led.material.color.setHSL(.46,.78,.69+Math.sin(sceneTime*3)*.12);
    }
    projected.copy(screenPoint).project(camera);
    if(!travel){
      const visible = projected.z < 1 && Math.abs(projected.x) < .84 && Math.abs(projected.y) < .78;
      hotspot.classList.toggle('is-projected', visible);
      if(visible){
        hotspot.style.left = ((projected.x+1)*50)+'%';
        hotspot.style.top = ((1-projected.y)*50)+'%';
      }
    }
    renderer.render(scene,camera);
  }

  function resume() {
    shown=true;
    resize();
    if (!request) request=requestAnimationFrame(animate);
  }
  function pause() {
    shown=false;
    keys.clear();
    cancelAnimationFrame(request);
    request=0;
    last=0;
  }
  function reset() {
    travel=null;
    keys.clear();
    camera.position.copy(initial);
    yaw=.091;
    pitch=-.105;
  }
  function focusMonitor(done) {
    if (!shown || travel?.done) {done();return;}
    travel = null;
    keys.clear();
    if (!motion()) {done();return;}
    travel = {from:camera.position.clone(),to:V3(screenPoint.x,screenPoint.y,screenPoint.z+1.49),
      yaw,pitch,toYaw:0,toPitch:0,started:performance.now(),duration:710,done};
  }

  function inspect() {
    if (!shown || travel) return;
    keys.clear();
    const target = V3(2.28,1.7,1.55);
    const toYaw = -.22;
    const toPitch = -.21;
    if (!motion()) {
      camera.position.copy(target);
      yaw = toYaw;
      pitch = toPitch;
      return;
    }
    travel = {from:camera.position.clone(),to:target,yaw,pitch,toYaw,toPitch,
      started:performance.now(),duration:560};
  }

  on(canvas,'pointerdown',event=>{
    if(!shown||travel||event.button!==0)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:0};
  });
  on(canvas,'pointermove',event=>{
    if(!drag||travel||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    drag.x=event.clientX;
    drag.y=event.clientY;
    drag.moved+=Math.abs(dx)+Math.abs(dy);
    yaw%=Math.PI*2;
    yaw-=dx*.0046;
    pitch=THREE.MathUtils.clamp(pitch-dy*.004,-.59,.48);
  });
  on(canvas,'pointerup',event=>{
    if (!drag || drag.id!==event.pointerId) return;
    if(drag.moved<7){
      const rect=canvas.getBoundingClientRect();
      pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
      raycaster.setFromCamera(pointer,camera);
      if(raycaster.intersectObject(room.screen).length) activate();
    }
    drag=null;
  });
  on(canvas,'lostpointercapture',()=>{drag=null;});
  on(window,'keydown',event=>{
    if (!shown || travel || event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.('input,textarea,select'))return;
    const key=event.key.toLowerCase();
    if(!['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].includes(key))return;
    event.preventDefault();
    keys.add(key);
  });
  on(window,'keyup',event=>keys.delete(event.key.toLowerCase()));
  on(window,'blur',()=>keys.clear());
  on(canvas,'webglcontextlost', event=>{
    event.preventDefault();
    const finish = travel?.done;
    travel = null;
    pause();
    fallback();
    finish?.();
  });
  on(window,'pagehide', event=>{
    pause();
    if (event.persisted) return;
    observer.disconnect();
    listen.abort();
    const resources=new Set([room.cube]);
    scene.traverse(object=>{
      if (object.geometry) resources.add(object.geometry);
      if (object.material) {
        resources.add(object.material);
        if (object.material.map) resources.add(object.material.map);
      }
    });
    for(const resource of resources)resource.dispose();
    renderer.dispose();
  });
  resume();
  return {focusMonitor, pause, resume, reset, nudge, inspect};
}
