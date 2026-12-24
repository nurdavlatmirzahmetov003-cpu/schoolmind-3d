// NOVA PRIME look: premium materials + holographic effects around the Blender model.
// Opal-iridescent body, chrome parts, glass visor, neon fresnel rim, hologram platform with scanner,
// voice equalizer ring, orbiting energy rings with satellites, rising light particles and a soft beam.
// Everything reacts to Nova's state (idle / listening / thinking / speaking) and to the voice level.
import * as THREE from 'three';

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

// ---------- materials ----------
export function upgradeMaterials(root) {
  const cache = new Map();
  const make = (name, old) => {
    if (cache.has(name)) return cache.get(name);
    let m = null;
    if (name === 'Nova_Pearl') {
      m = new THREE.MeshPhysicalMaterial({
        color: '#1b2547', roughness: 0.2, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.03,
        iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 900],
        sheen: 1, sheenColor: new THREE.Color('#5fd8ff'), sheenRoughness: 0.3, envMapIntensity: 1.6,
      });
    } else if (name === 'Nova_Silver') {
      m = new THREE.MeshPhysicalMaterial({ color: '#e6eeff', metalness: 1, roughness: 0.1, clearcoat: 0.8, envMapIntensity: 1.9 });
    } else if (name === 'Nova_Visor') {
      m = new THREE.MeshPhysicalMaterial({
        color: '#02040b', metalness: 0.6, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.0,
        iridescence: 0.6, iridescenceIOR: 1.8, iridescenceThicknessRange: [300, 900], envMapIntensity: 1.6,
      });
    } else if (name === 'Nova_Joint') {
      m = new THREE.MeshPhysicalMaterial({ color: '#0a1022', metalness: 0.7, roughness: 0.3, clearcoat: 0.5 });
    }
    if (m) cache.set(name, m);
    return m;
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === 'Halo') { o.visible = false; return; }  // replaced by the orbit rings
    const name = o.material?.name || '';
    const next = make(name, o.material);
    if (next) { o.material = next; o.userData.skin = name; }
    else if (o.material?.emissive) { o.material.toneMapped = false; }
  });
}

// ---------- remodel: sleek fin-arms and a hologram crown ----------
export function remodel(avatar) {
  const P = avatar.parts;
  const pearl = P.Body?.material || P.Head?.material;
  const glowMat = () => new THREE.MeshStandardMaterial({ color: '#38e1ff', emissive: '#38e1ff', emissiveIntensity: 3, toneMapped: false });
  avatar.fins = [];
  for (const side of ['L', 'R']) {
    const hand = P['Hand_' + side];
    if (!hand) continue;
    hand.geometry.computeBoundingSphere();
    const r = hand.geometry.boundingSphere.radius;
    hand.material = new THREE.MeshBasicMaterial({ visible: false });
    if (P['Thumb_' + side]) P['Thumb_' + side].visible = false;
    const sign = side === 'L' ? -1 : 1;
    const fin = new THREE.Group();
    const len = r * 2.3;
    const geo = new THREE.CapsuleGeometry(r * 0.52, len, 8, 24);
    geo.translate(0, -len / 2 + r * 0.25, 0);
    const arm = new THREE.Mesh(geo, pearl);
    arm.scale.set(1, 1, 0.72);
    arm.userData.skin = 'Nova_Pearl';
    fin.add(arm);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(r * 0.3, 20, 16), glowMat());
    tip.position.y = -len - r * 0.05;
    fin.add(tip);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(r * 0.53, r * 0.06, 8, 40), glowMat());
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = -len * 0.25;
    fin.add(stripe);
    fin.rotation.z = sign * 0.28;
    hand.add(fin);
    avatar.fins.push({ fin, tip, stripe, sign });
  }
  for (const n of ['Crest', 'Antenna', 'Antenna_Tip']) if (P[n]) P[n].visible = false;
  // crown: a floating hologram ring with a spinning crystal above the head
  if (P.Head && avatar.headGroup) {
    P.Head.geometry.computeBoundingBox();
    const hb = P.Head.geometry.boundingBox.clone();
    const sc = P.Head.scale;
    const top = P.Head.position.y + hb.max.y * sc.y;
    const w = (hb.max.x - hb.min.x) * sc.x;
    const crown = new THREE.Group();
    crown.position.y = top + w * 0.16;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.2, w * 0.012, 8, 90), glowMat());
    ring.rotation.x = Math.PI / 2;
    crown.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(w * 0.29, w * 0.006, 8, 90),
      new THREE.MeshBasicMaterial({ color: '#8b5cff', transparent: true, opacity: 0.7, toneMapped: false }));
    ring2.rotation.x = Math.PI / 2;
    crown.add(ring2);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(w * 0.075, 0),
      new THREE.MeshPhysicalMaterial({ color: '#bff6ff', emissive: '#38e1ff', emissiveIntensity: 1.6, metalness: 0.2, roughness: 0.05, clearcoat: 1, toneMapped: false }));
    gem.position.y = w * 0.13;
    gem.scale.y = 1.5;
    crown.add(gem);
    avatar.headGroup.add(crown);
    avatar.crown = { crown, ring, ring2, gem };
  }
}

// ---------- shaders ----------
const rimMat = () => new THREE.ShaderMaterial({
  ...ADD, side: THREE.FrontSide,
  uniforms: { uColor: { value: new THREE.Color('#38e1ff') }, uColor2: { value: new THREE.Color('#8b5cff') },
    uIntensity: { value: 1 }, uTime: { value: 0 }, uThick: { value: 0.012 } },
  vertexShader: `
    uniform float uThick; varying vec3 vN; varying vec3 vV; varying float vY;
    void main() {
      vec3 p = position + normal * uThick;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
      vY = (modelMatrix * vec4(p, 1.0)).y;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 uColor; uniform vec3 uColor2; uniform float uIntensity; uniform float uTime;
    varying vec3 vN; varying vec3 vV; varying float vY;
    void main() {
      float f = pow(1.0 - abs(dot(vN, vV)), 2.6);
      float scan = 0.55 + 0.45 * smoothstep(0.35, 0.5, fract(vY * 9.0 - uTime * 0.8));
      vec3 c = mix(uColor, uColor2, smoothstep(0.2, 2.0, vY));
      float a = f * uIntensity * scan;
      gl_FragColor = vec4(c * a, a);
    }`,
});

const platformMat = () => new THREE.ShaderMaterial({
  ...ADD, side: THREE.DoubleSide,
  uniforms: { uColor: { value: new THREE.Color('#38e1ff') }, uColor2: { value: new THREE.Color('#8b5cff') },
    uTime: { value: 0 }, uLevel: { value: 0 }, uWave: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform vec3 uColor; uniform vec3 uColor2; uniform float uTime; uniform float uLevel; uniform float uWave; varying vec2 vUv;
    float ring(float r, float at, float w) { return smoothstep(w, 0.0, abs(r - at)); }
    void main() {
      vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = atan(p.y, p.x);
      if (r > 1.0) discard;
      float rings = ring(r, 0.30, 0.012) + ring(r, 0.52, 0.008) * 0.8 + ring(r, 0.74, 0.006) * 0.7 + ring(r, 0.96, 0.01) * 0.6;
      float ticks = ring(r, 0.85, 0.035) * step(0.5, fract(a * 40.0 / 6.2831 + uTime * 0.3)) * 0.5;
      float dash = ring(r, 0.63, 0.02) * step(0.55, fract(a * 6.0 / 6.2831 - uTime * 0.12));
      float sweep = pow(fract(a / 6.2831 + uTime * 0.22), 10.0) * smoothstep(0.98, 0.25, r) * 0.9;
      float core = smoothstep(0.32, 0.0, r) * (0.35 + uLevel * 0.9);
      float wave = ring(r, uWave, 0.05) * (1.0 - uWave);
      float grid = (step(0.96, fract(p.x * 10.0)) + step(0.96, fract(p.y * 10.0))) * 0.12 * smoothstep(1.0, 0.3, r);
      float fade = smoothstep(1.0, 0.55, r);
      float v = (rings + ticks + dash + sweep + grid) * fade + core + wave * 1.4;
      vec3 c = mix(uColor, uColor2, smoothstep(0.2, 0.9, r) * 0.6 + sweep * 0.2);
      float al = v * (0.75 + uLevel * 0.8);
      gl_FragColor = vec4(c * al, al);
    }`,
});

const orbitMat = (speed, segs) => new THREE.ShaderMaterial({
  ...ADD,
  uniforms: { uColor: { value: new THREE.Color('#38e1ff') }, uTime: { value: 0 }, uSpeed: { value: speed }, uSegs: { value: segs }, uI: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform vec3 uColor; uniform float uTime; uniform float uSpeed; uniform float uSegs; uniform float uI; varying vec2 vUv;
    void main() {
      float x = fract(vUv.x * uSegs - uTime * uSpeed);
      float a = smoothstep(0.0, 0.7, x) * smoothstep(1.0, 0.9, x);
      float trail = pow(x, 3.0);
      float al = (0.15 + a * trail * 1.6) * uI;
      gl_FragColor = vec4(uColor * al, al);
    }`,
});

const particleMat = () => new THREE.ShaderMaterial({
  ...ADD,
  uniforms: { uColor: { value: new THREE.Color('#38e1ff') }, uColor2: { value: new THREE.Color('#ff5cc8') },
    uTime: { value: 0 }, uBase: { value: 0 }, uH: { value: 2.8 }, uPx: { value: 1 }, uSwirl: { value: 0 } },
  vertexShader: `
    attribute float aSeed; uniform float uTime; uniform float uBase; uniform float uH; uniform float uPx; uniform float uSwirl;
    varying float vA; varying float vMix;
    void main() {
      vec3 p = position;
      float y = mod(p.y + uTime * (0.12 + aSeed * 0.25), uH);
      float ang = atan(p.z, p.x) + uTime * (0.08 + uSwirl) * (0.5 + aSeed);
      float rad = length(p.xz) * (1.0 - 0.25 * (y / uH));
      vec3 q = vec3(cos(ang) * rad, uBase + y, sin(ang) * rad);
      vec4 mv = modelViewMatrix * vec4(q, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = (1.5 + aSeed * 3.5) * uPx * (3.0 / -mv.z);
      vA = smoothstep(0.0, 0.15, y / uH) * smoothstep(1.0, 0.55, y / uH);
      vMix = aSeed;
    }`,
  fragmentShader: `
    uniform vec3 uColor; uniform vec3 uColor2; varying float vA; varying float vMix;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d) * vA;
      vec3 c = mix(uColor, uColor2, step(0.82, vMix));
      gl_FragColor = vec4(c * a, a);
    }`,
});

const beamMat = () => new THREE.ShaderMaterial({
  ...ADD, side: THREE.DoubleSide,
  uniforms: { uColor: { value: new THREE.Color('#38e1ff') }, uTime: { value: 0 }, uI: { value: 0.5 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform vec3 uColor; uniform float uTime; uniform float uI; varying vec2 vUv;
    void main() {
      float stripes = 0.6 + 0.4 * smoothstep(0.4, 0.5, fract(vUv.x * 36.0 + uTime * 0.05));
      float rise = 0.7 + 0.3 * sin(vUv.y * 18.0 - uTime * 2.0);
      float a = pow(1.0 - vUv.y, 2.4) * 0.16 * stripes * rise * uI;
      gl_FragColor = vec4(uColor * a, a);
    }`,
});

// ---------- build ----------
export function buildFX(avatar, { full = true } = {}) {
  const { scene, root, pivot } = avatar;
  const box = new THREE.Box3().setFromObject(root);
  const base = box.min.y - 0.02;
  const height = box.max.y - box.min.y;
  const midY = box.min.y + height * 0.5;
  const fx = { mats: [], wave: 0, peak: 0, spin: 0, swirl: 0 };

  // neon rim around every body / chrome part (follows the animation because it is a child of the mesh)
  const rim = rimMat();
  fx.rim = rim;
  root.traverse((o) => {
    if (!o.isMesh || !['Nova_Pearl', 'Nova_Silver', 'Nova_Joint'].includes(o.userData.skin)) return;
    const shell = new THREE.Mesh(o.geometry, rim);
    shell.renderOrder = 2;
    o.add(shell);
  });

  // orbit rings with satellites around the chest
  fx.orbits = new THREE.Group();
  fx.orbits.position.y = box.min.y + height * 0.47;
  const specs = [
    { r: 1.05, tilt: [1.25, 0.15, 0], speed: 0.5, segs: 3 },
    { r: 1.22, tilt: [1.62, -0.42, 0.3], speed: -0.35, segs: 2 },
    { r: 0.92, tilt: [1.95, 0.5, -0.2], speed: 0.8, segs: 4 },
  ];
  fx.rings = specs.map((sp, i) => {
    const g = new THREE.Group();
    g.rotation.set(...sp.tilt);
    const m = orbitMat(sp.speed, sp.segs);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(sp.r, i === 1 ? 0.004 : 0.006, 6, 220), m);
    g.add(ring);
    fx.orbits.add(g);
    fx.mats.push(m);
    return { g, m, sp, phase: i * 2.1 };
  });
  pivot.add(fx.orbits);

  // rising light particles
  const N = full ? 520 : 220;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.35 + Math.pow(Math.random(), 0.7) * 1.25;
    pos.set([Math.cos(a) * r, Math.random() * height * 1.25, Math.sin(a) * r], i * 3);
    seed[i] = Math.random();
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  fx.particles = new THREE.Points(pg, particleMat());
  fx.particles.material.uniforms.uBase.value = base;
  fx.particles.material.uniforms.uH.value = height * 1.25;
  fx.particles.frustumCulled = false;
  scene.add(fx.particles);

  if (full) {
    // hologram platform
    fx.platform = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), platformMat());
    fx.platform.rotation.x = -Math.PI / 2;
    fx.platform.position.y = base;
    fx.platform.renderOrder = 1;
    scene.add(fx.platform);
    // soft light beam
    fx.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, height * 1.05, 64, 1, true), beamMat());
    fx.beam.position.y = base + height * 0.52;
    scene.add(fx.beam);
    // voice equalizer: 72 bars on a circle
    const BARS = 72;
    const bar = new THREE.BoxGeometry(0.022, 1, 0.022);
    bar.translate(0, 0.5, 0);
    fx.eqMat = new THREE.MeshBasicMaterial({ color: '#38e1ff', ...ADD, opacity: 0.85, toneMapped: false });
    fx.eq = new THREE.InstancedMesh(bar, fx.eqMat, BARS);
    fx.eq.position.y = base;
    fx.eqVals = new Float32Array(BARS);
    fx.dummy = new THREE.Object3D();
    scene.add(fx.eq);
  }

  // ---------- per-frame ----------
  fx.update = (t, dt, state, level, color, color2) => {
    const speaking = state === 'speaking', listening = state === 'listening', thinking = state === 'thinking';
    const energy = speaking ? 0.6 + level * 1.4 : listening ? 0.85 + 0.25 * Math.sin(t * 6) : thinking ? 0.9 : 0.55 + 0.1 * Math.sin(t * 1.6);
    // rim
    rim.uniforms.uTime.value = t;
    rim.uniforms.uColor.value.lerp(color, 0.08);
    rim.uniforms.uColor2.value.lerp(color2, 0.08);
    rim.uniforms.uIntensity.value += ((speaking ? 1.3 + level * 1.8 : 1.1 + energy * 0.4) - rim.uniforms.uIntensity.value) * 0.15;
    // orbits
    fx.spin += dt * (thinking ? 2.2 : speaking ? 0.9 + level : listening ? 0.8 : 0.35);
    for (const r of fx.rings) {
      r.m.uniforms.uTime.value = fx.spin;
      r.m.uniforms.uColor.value.lerp(r.phase > 2 && r.phase < 3 ? color2 : color, 0.08);
      r.m.uniforms.uI.value = 0.6 + energy * 0.6;
    }
    fx.orbits.rotation.y += dt * (thinking ? 0.9 : 0.15);
    // particles
    fx.swirl += ((thinking ? 0.9 : speaking ? 0.25 + level * 0.6 : 0.0) - fx.swirl) * 0.05;
    const pu = fx.particles.material.uniforms;
    pu.uTime.value += dt * (thinking ? 2.4 : speaking ? 1.2 + level * 2 : listening ? 1.4 : 0.8);
    pu.uSwirl.value = fx.swirl;
    pu.uPx.value = avatar.renderer.getPixelRatio() * (avatar.el.clientHeight / 400);
    pu.uColor.value.lerp(color, 0.06);
    if (fx.platform) {
      const u = fx.platform.material.uniforms;
      u.uTime.value = t;
      u.uLevel.value += ((speaking ? level : listening ? 0.35 : thinking ? 0.25 : 0.05) - u.uLevel.value) * 0.2;
      u.uColor.value.lerp(color, 0.08);
      u.uColor2.value.lerp(color2, 0.08);
      // a shock-wave ring on every voice peak
      if (speaking && level > 0.55 && fx.peak <= 0) { fx.wave = 0.25; fx.peak = 0.35; }
      fx.peak -= dt;
      if (fx.wave > 0) { fx.wave += dt * 0.9; if (fx.wave > 1) fx.wave = 0; }
      u.uWave.value = fx.wave;
      fx.beam.material.uniforms.uTime.value = t;
      fx.beam.material.uniforms.uColor.value.lerp(color, 0.08);
      fx.beam.material.uniforms.uI.value = 0.6 + energy * 0.7;
      // equalizer
      const BARS = fx.eqVals.length, R = 1.08;
      for (let i = 0; i < BARS; i++) {
        const a = (i / BARS) * Math.PI * 2;
        const n = 0.5 + 0.5 * Math.sin(t * 7 + i * 0.9) * Math.sin(t * 3.1 + i * 0.37);
        const target = speaking ? 0.03 + level * (0.12 + n * 0.42) : listening ? 0.03 + n * 0.12 : thinking ? 0.02 + 0.05 * (0.5 + 0.5 * Math.sin(t * 6 - i * 0.5)) : 0.012 + n * 0.02;
        fx.eqVals[i] += (target - fx.eqVals[i]) * 0.25;
        fx.dummy.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
        fx.dummy.rotation.set(0, -a, 0);
        fx.dummy.scale.set(1, fx.eqVals[i], 1);
        fx.dummy.updateMatrix();
        fx.eq.setMatrixAt(i, fx.dummy.matrix);
      }
      fx.eq.instanceMatrix.needsUpdate = true;
      fx.eqMat.color.lerp(color, 0.08);
    }
  };
  return fx;
}
