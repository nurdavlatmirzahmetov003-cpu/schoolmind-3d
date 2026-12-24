// NOVA 3D avatar: loads the Blender-made nova.glb and brings it to life with three.js.
// 360° drag rotation (eases back to face the user), floating idle motion, blinking, cursor look-at,
// and states: idle | listening | thinking | speaking (mouth + core follow the voice level).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { upgradeMaterials, buildFX, remodel } from './nova_fx.js';

let gltfPromise = null;
const loadModel = () => gltfPromise ||= new GLTFLoader().loadAsync('assets/nova.glb');

const avatars = new Set();
let pointer = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  pointer = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
}, { passive: true });

const STATE_COLORS = {
  idle: new THREE.Color('#38e1ff'),
  listening: new THREE.Color('#4dffc3'),
  thinking: new THREE.Color('#9b6bff'),
  speaking: new THREE.Color('#38e1ff'),
};
// Emotions: face shape + colour + body language. Set from each reply's mood.
const EMOTIONS = {
  happy: { color: '#4dffc3', eyeY: 0.6, eyeX: 1.05, mouthX: 1.3, mouthY: 1.35, tilt: 0.06, bounce: 0.02 },
  laugh: { color: '#ffd84d', eyeY: 0.32, eyeX: 1.1, mouthX: 1.35, mouthY: 2.2, tilt: -0.12, bounce: 0.06, shake: 1 },
  surprised: { color: '#7fd4ff', eyeY: 1.4, eyeX: 1.3, mouthX: 0.55, mouthY: 2.4, tilt: -0.08, bounce: 0.0, jump: 1 },
  sad: { color: '#5c7bff', eyeY: 0.7, eyeX: 0.95, mouthX: 0.85, mouthY: -0.9, tilt: 0.22, bounce: 0.0, slow: 1 },
  love: { color: '#ff5cc8', eyeY: 0.75, eyeX: 1.15, mouthX: 1.2, mouthY: 1.4, tilt: 0.05, bounce: 0.02, beat: 1 },
  proud: { color: '#ffc15c', eyeY: 0.8, eyeX: 1.05, mouthX: 1.25, mouthY: 1.2, tilt: -0.14, bounce: 0.01, grow: 1 },
  wink: { color: '#a78bff', eyeY: 1, eyeX: 1.05, mouthX: 1.2, mouthY: 1.2, tilt: 0.1, bounce: 0.01, wink: 1 },
  calm: { color: '#38e1ff', eyeY: 1, eyeX: 1, mouthX: 1, mouthY: 1, tilt: 0, bounce: 0 },
};
for (const e of Object.values(EMOTIONS)) e.c = new THREE.Color(e.color);

const STATE_COLORS_2 = {
  idle: new THREE.Color('#8b5cff'),
  listening: new THREE.Color('#38e1ff'),
  thinking: new THREE.Color('#ff5cc8'),
  speaking: new THREE.Color('#a78bff'),
};

export class NovaAvatar {
  constructor(container, opts = {}) {
    this.el = container;
    this.opts = { interactive: true, bloom: true, zoom: 1, autoRotate: false, framing: 'full', ...opts };
    this.state = 'idle';
    this.level = 0;          // 0..1 voice level while speaking / listening
    this.visible = true;
    this.clock = new THREE.Clock();
    this.parts = {};
    this.lastInteract = -10;
    this.blinkAt = 2;
    this.wave = 0;
    this.ready = this.#init();
    avatars.add(this);
  }

  async #init() {
    const { el, opts } = this;
    const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, opts.bloom ? 1.75 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.classList.add('nova3d-canvas');

    const scene = this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new RoomEnvironment();
    scene.environment = pmrem.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.9;

    const camera = this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const target = opts.framing === 'head' ? new THREE.Vector3(0, 1.5, 0) : new THREE.Vector3(0, 0.95, 0);
    const dist = (opts.framing === 'head' ? 3.2 : 6.2) / opts.zoom;
    camera.position.set(0, target.y + 0.15, dist);

    const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(-3, 4, 5); scene.add(key);
    const rimC = new THREE.PointLight('#38e1ff', 18, 12); rimC.position.set(2.5, 2.2, -2.5); scene.add(rimC);
    const rimV = new THREE.PointLight('#8b5cff', 16, 12); rimV.position.set(-2.6, 0.8, -2.2); scene.add(rimV);
    scene.add(new THREE.AmbientLight('#7fa8ff', 0.35));
    this.glowLight = new THREE.PointLight('#38e1ff', 3, 3); this.glowLight.position.set(0, 0.7, 1.1); scene.add(this.glowLight);

    if (opts.interactive) {
      const c = this.controls = new OrbitControls(camera, renderer.domElement);
      c.target.copy(target);
      c.enablePan = false;
      c.enableZoom = false;
      c.enableDamping = true;
      c.dampingFactor = 0.08;
      c.rotateSpeed = 0.8;
      c.minPolarAngle = Math.PI * 0.28;
      c.maxPolarAngle = Math.PI * 0.68;
      c.addEventListener('start', () => { this.lastInteract = this.clock.elapsedTime; el.classList.add('grabbing'); });
      c.addEventListener('end', () => { this.lastInteract = this.clock.elapsedTime; el.classList.remove('grabbing'); });
      c.update();
      this.homeAzimuth = 0;
    } else {
      camera.lookAt(target);
    }
    this.target = target;

    if (opts.bloom) {
      const composer = this.composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82);
      composer.addPass(this.bloom);
      composer.addPass(new OutputPass());
    }

    const gltf = await loadModel();
    const root = this.root = gltf.scene.clone(true);
    upgradeMaterials(root);
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.skin) o.material = o.material.clone();
      this.parts[o.name] = o;
      o.userData.base = { pos: o.position.clone(), scale: o.scale.clone(), rot: o.rotation.clone() };
      if (o.material.emissive && o.material.emissiveIntensity !== undefined) {
        o.userData.baseEmissive = o.material.emissiveIntensity;
      }
    });
    this.pivot = new THREE.Group();
    this.pivot.add(root);
    scene.add(this.pivot);
    // Head assembly rotates together for look-at.
    this.headGroup = new THREE.Group();
    const headNames = ['Head', 'Visor', 'Eye_L', 'Eye_R', 'Mouth', 'Ear_L', 'Ear_R', 'EarRing_L', 'EarRing_R',
      'EarGlow_L', 'EarGlow_R', 'Antenna', 'Antenna_Tip', 'Crest'];
    const headPivot = this.parts.Head ? this.parts.Head.position.clone() : new THREE.Vector3(0, 1.55, 0);
    this.headGroup.position.copy(headPivot);
    root.add(this.headGroup);
    for (const n of headNames) {
      const p = this.parts[n];
      if (!p) continue;
      p.position.sub(headPivot);
      p.userData.base.pos.sub(headPivot);
      this.headGroup.add(p);
    }

    remodel(this);
    this.fx = buildFX(this, { full: opts.framing !== 'head' });
    this.emo = { name: 'calm', until: 0, k: 0, started: 0 };

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(el);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }, { threshold: 0.01 });
    this.io.observe(el);
    this.resize();
    el.classList.add('ready');
    const loop = () => { this.raf = requestAnimationFrame(loop); this.tick(); };
    loop();
  }

  resize() {
    const w = Math.max(1, this.el.clientWidth), h = Math.max(1, this.el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
    this.bloom?.setSize(w, h);
  }

  setState(state) {
    this.state = state in STATE_COLORS ? state : 'idle';
    if (this.emo && (state === 'listening' || state === 'thinking')) this.emo.until = 0;
  }
  /** Show an emotion for `seconds` (it also lasts while Nova is speaking). */
  setEmotion(name, seconds = 7) {
    if (!this.emo || !EMOTIONS[name]) return;
    const t = this.clock.getElapsedTime();
    this.emo = { name, until: t + seconds, k: this.emo.k, started: t };
  }
  setLevel(v) { this.level = Math.max(0, Math.min(1, v)); }
  waveHello() { this.wave = 1; }

  tick() {
    if (!this.root || !this.visible || this.paused || document.hidden) return;
    const t = this.clock.getElapsedTime();
    const dt = Math.min(0.05, Math.max(0, t - (this.lastT ?? t)));
    this.lastT = t;
    const P = this.parts, s = this.state, lvl = this.level;
    const reduce = document.body.classList.contains('reduce-motion');

    // Float
    this.pivot.position.y = reduce ? 0 : Math.sin(t * 1.4) * 0.06;
    this.pivot.rotation.z = reduce ? 0 : Math.sin(t * 0.9) * 0.015;

    // Head looks toward the cursor (subtle)
    const lookX = THREE.MathUtils.clamp(pointer.x, -1, 1) * 0.35;
    const lookY = THREE.MathUtils.clamp(pointer.y, -1, 1) * 0.18 + (s === 'thinking' ? -0.12 : 0);
    this.headGroup.rotation.y += (lookX - this.headGroup.rotation.y) * 0.06;
    this.headGroup.rotation.x += (lookY - this.headGroup.rotation.x) * 0.06;
    this.headGroup.rotation.z += ((s === 'thinking' ? 0.12 : Math.sin(t * 0.7) * 0.03) - this.headGroup.rotation.z) * 0.05;

    // Blink
    let eyeScaleY = 1;
    if (t > this.blinkAt) {
      const k = (t - this.blinkAt) / 0.16;
      eyeScaleY = k < 1 ? Math.abs(1 - 2 * k) * 0.9 + 0.1 : 1;
      if (k >= 1) this.blinkAt = t + 2.2 + Math.random() * 3.5;
    }
    if (s === 'listening') eyeScaleY *= 1.15;
    if (s === 'thinking') eyeScaleY *= 0.55;
    for (const n of ['Eye_L', 'Eye_R']) {
      const e = P[n]; if (!e) continue;
      const b = e.userData.base.scale;
      e.scale.set(b.x * (s === 'listening' ? 1.12 : 1), b.y * eyeScaleY, b.z);
      if (s === 'thinking') e.position.x = e.userData.base.pos.x + Math.sin(t * 3) * 0.02;
      else e.position.x += (e.userData.base.pos.x - e.position.x) * 0.2;
    }

    // Mouth opens with the voice level while speaking
    if (P.Mouth) {
      const b = P.Mouth.userData.base.scale;
      const open = s === 'speaking' ? 1 + lvl * 2.6 : 1;
      P.Mouth.scale.set(b.x * (s === 'speaking' ? 1 + lvl * 0.4 : 1), b.y * open, b.z);
    }

    // ----- emotion layer -----
    const emo = this.emo;
    const active = emo.until > t || (s === 'speaking' && emo.name !== 'calm' && t - emo.started < 60);
    emo.k += ((active && s !== 'listening' && s !== 'thinking' ? 1 : 0) - emo.k) * 0.08;
    const E = EMOTIONS[emo.name] || EMOTIONS.calm, k = emo.k, mix = (a, b) => a + (b - a) * k;
    if (k > 0.01) {
      const age = t - emo.started;
      for (const [n, side] of [['Eye_L', -1], ['Eye_R', 1]]) {
        const e = P[n]; if (!e) continue;
        const b = e.userData.base.scale;
        let ey = E.eyeY;
        if (E.wink && side > 0 && age % 3 < 1.2) ey = 0.12;
        if (E.beat) ey *= 1 + 0.12 * Math.max(0, Math.sin(t * 9));
        e.scale.x = mix(e.scale.x, b.x * E.eyeX);
        e.scale.y = mix(e.scale.y, e.scale.y * ey);
        e.position.y += ((e.userData.base.pos.y + (emo.name === 'sad' ? -0.015 : emo.name === 'happy' || emo.name === 'laugh' ? 0.01 : 0)) - e.position.y) * 0.2 * k;
      }
      if (P.Mouth) {
        const b = P.Mouth.userData.base.scale;
        const talk = s === 'speaking' ? 1 + lvl * 1.8 : 1;
        let my = E.mouthY * talk;
        if (E.shake) my *= 0.75 + 0.45 * Math.abs(Math.sin(t * 13));
        P.Mouth.scale.x = mix(P.Mouth.scale.x, b.x * E.mouthX);
        P.Mouth.scale.y = mix(P.Mouth.scale.y, b.y * my);
      }
      this.headGroup.rotation.x += (E.tilt * k) * 0.08;
      if (E.shake) this.headGroup.rotation.z += Math.sin(t * 16) * 0.025 * k;
      let lift = Math.abs(Math.sin(t * (E.shake ? 12 : 3))) * E.bounce;
      if (E.jump && age < 0.6) lift += Math.sin((age / 0.6) * Math.PI) * 0.18;
      this.pivot.position.y += lift * k;
      if (E.slow) this.pivot.position.y -= 0.04 * k;
      const g = 1 + (E.grow ? 0.035 : 0) * k + (E.beat ? 0.02 * Math.max(0, Math.sin(t * 9)) * k : 0);
      this.pivot.scale.setScalar(g);
    } else if (this.pivot.scale.x !== 1) this.pivot.scale.setScalar(1);

    // Glow colour + intensity by state (an emotion tints it)
    const color = STATE_COLORS[s].clone().lerp(E.c, s === 'listening' || s === 'thinking' ? 0 : k * 0.85);
    const pulse = s === 'listening' ? 0.6 + 0.4 * Math.sin(t * 6) : s === 'speaking' ? 0.5 + lvl * 1.6 : s === 'thinking' ? 0.7 + 0.3 * Math.sin(t * 9) : 0.85 + 0.15 * Math.sin(t * 2);
    for (const n of ['Eye_L', 'Eye_R', 'Mouth', 'Core', 'Core_Ring', 'EarRing_L', 'EarRing_R', 'Wrist_L', 'Wrist_R']) {
      const m = P[n]?.material; if (!m || !m.emissive) continue;
      m.emissive.lerp(color, 0.08);
      m.color?.lerp(color, 0.04);
      m.emissiveIntensity = (P[n].userData.baseEmissive || 3) * (n.startsWith('Core') ? pulse * 1.2 : 0.7 + pulse * 0.3);
    }
    this.glowLight.color.lerp(color, 0.08);
    this.glowLight.intensity = 2 + pulse * 3;
    if (this.bloom) this.bloom.strength = 0.45 + (s === 'speaking' ? lvl * 0.5 : s === 'listening' ? 0.2 : 0);

    // Halo + antenna
    if (P.Halo) {
      // Precess the tilted ring around the vertical axis (spinning it on its own axis would be invisible).
      P.Halo.userData.spin = (P.Halo.userData.spin || 0) + dt * (s === 'thinking' ? 2.6 : 0.4);
      P.Halo.userData.baseQ ||= P.Halo.quaternion.clone();
      P.Halo.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), P.Halo.userData.spin).multiply(P.Halo.userData.baseQ);
    }
    if (P.Antenna_Tip?.material?.emissive) P.Antenna_Tip.material.emissiveIntensity = (P.Antenna_Tip.userData.baseEmissive || 2) * (s === 'thinking' ? (Math.sin(t * 14) > 0 ? 1.6 : 0.3) : 0.9 + 0.3 * Math.sin(t * 2.5));
    if (P.Thruster?.material?.emissive) P.Thruster.material.emissiveIntensity = (P.Thruster.userData.baseEmissive || 2) * (0.8 + 0.25 * Math.sin(t * 8));

    // Hands float; wave hello when asked
    for (const [n, side] of [['Hand_L', -1], ['Hand_R', 1]]) {
      const h = P[n]; if (!h) continue;
      const b = h.userData.base.pos;
      const phase = side > 0 ? 0 : Math.PI / 2;
      let x = b.x, y = b.y + Math.sin(t * 1.8 + phase) * 0.05, z = b.z;
      if (side > 0 && this.wave > 0) {
        const w = Math.min(1, this.wave * 3);
        x = b.x + w * 0.12 + Math.sin(t * 14) * 0.08 * w; y = b.y + w * 0.95;
      }
      if (s === 'thinking' && side > 0) { x = b.x * 0.3; y = b.y + 0.55; z = b.z + 0.45; }
      h.position.x += (x - h.position.x) * 0.15; h.position.y += (y - h.position.y) * 0.15; h.position.z += (z - h.position.z) * 0.15;
      const th = P['Thumb_' + n.slice(-1)], wr = P['Wrist_' + n.slice(-1)];
      for (const extra of [th, wr]) {
        if (!extra) continue;
        const eb = extra.userData.base.pos;
        extra.position.set(eb.x + (h.position.x - b.x), eb.y + (h.position.y - b.y), eb.z + (h.position.z - b.z));
      }
    }
    if (this.wave > 0) this.wave = Math.max(0, this.wave - dt * 0.45);

    // Orbit: after the user lets go, ease back to face them
    if (this.controls) {
      if (this.opts.autoRotate && !reduce) {
        this.controls.autoRotate = t - this.lastInteract > 6;
        this.controls.autoRotateSpeed = 0.6;
      } else if (t - this.lastInteract > 2.5 && !this.controls.dragging) {
        const az = this.controls.getAzimuthalAngle();
        if (Math.abs(az) > 0.002) {
          const off = this.camera.position.clone().sub(this.controls.target);
          off.applyAxisAngle(new THREE.Vector3(0, 1, 0), -az * 0.04);
          this.camera.position.copy(this.controls.target).add(off);
        }
      }
      this.controls.update();
    }
    // fins + crown
    for (const f of this.fins || []) {
      f.fin.rotation.z = f.sign * (0.28 + (s === 'speaking' ? lvl * 0.25 : 0) + (E.shake ? 0.15 * Math.abs(Math.sin(t * 12)) * k : 0) + (emo.name === 'proud' ? 0.2 * k : 0));
      f.fin.rotation.x = Math.sin(t * 1.6 + f.sign) * 0.08;
      for (const m of [f.tip.material, f.stripe.material]) { m.emissive.lerp(color, 0.1); m.color.lerp(color, 0.1); }
      f.tip.material.emissiveIntensity = 2 + pulse * 2;
    }
    if (this.crown) {
      const c = this.crown;
      c.ring.rotation.z += dt * (s === 'thinking' ? 3 : 0.6);
      c.gem.rotation.y += dt * (s === 'thinking' ? 4 : 1.2);
      c.crown.position.y += (Math.sin(t * 2) * 0.004);
      c.ring.material.emissive.lerp(color, 0.1); c.ring.material.color.lerp(color, 0.1);
      c.gem.material.emissive.lerp(color, 0.1);
      c.ring.material.emissiveIntensity = 2 + pulse * 2.5;
      const sc = 1 + (s === 'speaking' ? lvl * 0.25 : s === 'listening' ? 0.08 * Math.sin(t * 6) : 0);
      c.ring2.scale.setScalar(sc);
      c.ring2.material.color.lerp(STATE_COLORS_2[s], 0.08);
    }
    this.fx?.update(t, dt, s, lvl, color, STATE_COLORS_2[s].clone().lerp(E.c, k * 0.5));
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.io?.disconnect();
    this.renderer?.dispose();
    avatars.delete(this);
  }
}

export function setAllAvatars(fn) { for (const a of avatars) fn(a); }
