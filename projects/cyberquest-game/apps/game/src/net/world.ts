// v55 · the shared 3D world, game side: classmates who are in the same city / chapter appear as their own heroes,
// walk, run, jump and emote in real time, with a name tag and preset-phrase bubbles over the head.
// Server: tools/site-world.mjs (WebSocket /world on the site). Signed-out players and players without a class play
// alone — the link simply stays off. Network: our state ≤ 10×/s; others are drawn 120 ms in the past between
// snapshots (interpolation), so 10 Hz looks smooth at 60 fps.
// Performance: one template per hero id (downloaded once), clones share materials, no shadows and no cloth for others;
// beyond 25 m the animation updates every 2nd frame, beyond 50 m every 4th.
import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { Animator, type ClipMeta } from '../actors/animator';
import { emoteFx } from '../actors/emoteFx';
import { HERO_IDS, TARGET_HEIGHT, type HeroId } from '../actors/hero';
import type { Sandbox } from '../scenes/sandbox';
import { useWorld, type WorldPeer } from './worldStore';
import type { NavGrid } from '../world/navgrid';
import { RaceRings, buildRoute } from './race';

const EMOTES = new Set(['wave', 'clap', 'cheer', 'dance', 'salute', 'thumbs_up', 'laugh', 'bow', 'jump', 'point', 'shrug', 'think', 'victory', 'facepalm', 'hiphop', 'samba', 'breakdance', 'agree', 'disagree']);
const DELAY = 120, SEND_EVERY = 0.1;
type Sample = { t: number; x: number; y: number; z: number; r: number; s: number; dx: number; dz: number; f: number };
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** «Айсұлтан Ерланұлы Жақсыбеков» → «Айсұлтан Ж.» — short tags, and less personal data on screen */
export const shortName = (n: string) => { const w = n.trim().split(/\s+/); return w.length > 1 ? `${w[0]} ${w[w.length - 1][0]}.` : w[0]; };

// ---------------------------------------------------------------- hero templates (one download per hero)
let clipMeta: Promise<Record<string, Record<string, ClipMeta>>> | null = null;
const templates = new Map<string, Promise<AssetContainer>>();
function template(scene: Scene, id: HeroId) {
  let t = templates.get(id);
  if (!t) { t = LoadAssetContainerAsync(`models-opt/${id}.glb`, scene); templates.set(id, t); }
  return t;
}

class Avatar {
  readonly root: TransformNode; animator: Animator | null = null; private meshes: Mesh[] = []; private groups: AnimationGroup[] = [];
  private tag: Mesh; private tagTex: DynamicTexture; private bubble: Mesh | null = null; private bubbleTex: DynamicTexture | null = null; private bubbleUntil = 0;
  buf: Sample[] = []; air = 0; frame = 0; heroId = ''; private loading = 0; disposed = false; visible = true;
  constructor(private scene: Scene, readonly peer: WorldPeer) {
    this.root = new TransformNode('peer_' + peer.id, scene);
    // name tag: a small billboard, always readable (no lighting, drawn on top of the fog)
    this.tagTex = new DynamicTexture('peerTag', { width: 512, height: 96 }, scene, true); this.tagTex.hasAlpha = true;
    this.tag = MeshBuilder.CreatePlane('peerTagM', { width: 1.6, height: 0.3 }, scene); this.tag.parent = this.root; this.tag.position.y = 2.2;
    this.tag.billboardMode = Mesh.BILLBOARDMODE_ALL; this.tag.isPickable = false;
    const m = new StandardMaterial('peerTagMat', scene); m.diffuseTexture = this.tagTex; m.emissiveColor = Color3.White(); m.disableLighting = true; m.useAlphaFromDiffuseTexture = true; m.backFaceCulling = false; m.fogEnabled = false;
    this.tag.material = m; this.drawTag();
    void this.setHero(peer.hero);
  }
  drawTag() {
    const c = this.tagTex.getContext() as CanvasRenderingContext2D, w = 512, h = 96, name = shortName(this.peer.name);
    c.clearRect(0, 0, w, h); c.font = '800 46px "Exo 2 Variable", system-ui, sans-serif';
    const tw = Math.min(w - 24, c.measureText(name).width + 56), x = (w - tw) / 2;
    c.fillStyle = this.peer.host ? 'rgba(120,60,10,.82)' : 'rgba(16,8,44,.78)'; c.beginPath(); c.roundRect(x, 12, tw, 72, 36); c.fill();
    c.strokeStyle = this.peer.host ? '#fbbf24' : '#7fe6ff'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, 50);
    this.tagTex.update();
  }
  async setHero(id: string) {
    const hero = (HERO_IDS as readonly string[]).includes(id) ? id as HeroId : 'kai'; if (hero === this.heroId) return;
    const my = ++this.loading; this.heroId = hero;
    const [tpl, meta] = await Promise.all([template(this.scene, hero), clipMeta ??= fetch('data/clips.json').then(r => r.json())]);
    if (my !== this.loading || this.disposed) return;
    this.clearModel();
    const inst = tpl.instantiateModelsToScene(n => n, false, { doNotInstantiate: true });
    const model = inst.rootNodes[0] as TransformNode; model.parent = this.root;
    this.meshes = model.getChildMeshes(false).filter(m => m.getTotalVertices() > 0) as Mesh[];
    for (const m of this.meshes) { m.isPickable = false; m.refreshBoundingInfo({ applySkeleton: true }); m.alwaysSelectAsActiveMesh = true; m.receiveShadows = false;
      const mt = m.material as unknown as { maxSimultaneousLights?: number } | null; if (mt && (mt.maxSimultaneousLights ?? 0) > 6) mt.maxSimultaneousLights = 6; }
    const { min, max } = model.getHierarchyBoundingVectors(true), h = max.y - min.y, s = h > 0.3 ? TARGET_HEIGHT[hero] / h : 1;
    model.scaling.scaleInPlace(s); model.position.y -= min.y * s;
    this.groups = inst.animationGroups;
    this.animator = new Animator(new Map(inst.animationGroups.map(g => [g.name, g])), meta[hero] ?? {});
    this.animator.onShot = n => { if (EMOTES.has(n)) emoteFx(this.root, n); };
    this.setVisible(this.visible);
  }
  private clearModel() { for (const g of this.groups) g.dispose(); for (const m of this.meshes) m.dispose(false, false); this.groups = []; this.meshes = []; this.animator = null; for (const c of this.root.getChildren()) if (c !== this.tag && c !== this.bubble) c.dispose(false, false); }
  setVisible(v: boolean) { this.visible = v; for (const m of this.meshes) m.isVisible = v; }
  say(text: string) {
    if (!this.bubble) {
      this.bubbleTex = new DynamicTexture('peerSay', { width: 640, height: 160 }, this.scene, true); this.bubbleTex.hasAlpha = true;
      this.bubble = MeshBuilder.CreatePlane('peerSayM', { width: 2.2, height: 0.55 }, this.scene); this.bubble.parent = this.root; this.bubble.position.y = 2.75; this.bubble.billboardMode = Mesh.BILLBOARDMODE_ALL; this.bubble.isPickable = false;
      const m = new StandardMaterial('peerSayMat', this.scene); m.diffuseTexture = this.bubbleTex; m.emissiveColor = Color3.White(); m.disableLighting = true; m.useAlphaFromDiffuseTexture = true; m.backFaceCulling = false; m.fogEnabled = false; this.bubble.material = m;
    }
    const c = this.bubbleTex!.getContext() as CanvasRenderingContext2D; c.clearRect(0, 0, 640, 160);
    c.font = '700 54px "Exo 2 Variable", system-ui, sans-serif'; const tw = Math.min(620, c.measureText(text).width + 70), x = (640 - tw) / 2;
    c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.roundRect(x, 8, tw, 112, 40); c.fill(); c.beginPath(); c.moveTo(300, 118); c.lineTo(340, 118); c.lineTo(320, 150); c.fill();
    c.fillStyle = '#1b0d3c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 320, 66); this.bubbleTex!.update();
    this.bubble.setEnabled(true); this.bubbleUntil = performance.now() + 3500;
  }
  /** interpolate between the two samples around (now − DELAY); short extrapolation if the next one is late */
  update(now: number, dt: number, cam: Vector3) {
    const b = this.buf; if (!b.length) return;
    const rt = now - DELAY; while (b.length > 2 && b[1].t <= rt) b.shift();
    let x: number, y: number, z: number, r: number, s = b[0].s, f = b[0].f, dx = b[0].dx, dz = b[0].dz;
    if (b.length >= 2 && b[0].t <= rt) { const a = b[0], c = b[1], k = Math.min(1, (rt - a.t) / Math.max(1, c.t - a.t)); x = a.x + (c.x - a.x) * k; y = a.y + (c.y - a.y) * k; z = a.z + (c.z - a.z) * k; r = a.r + wrap(c.r - a.r) * k; s = c.s; f = c.f; dx = c.dx; dz = c.dz; }
    else { // the next sample is late: keep moving along the last velocity for up to 0.2 s, then wait
      const a = b[b.length - 1], p = b.length > 1 ? b[b.length - 2] : a, span = Math.max(1, a.t - p.t), late = Math.min(200, Math.max(0, rt - a.t));
      x = a.x + (a.x - p.x) / span * late; y = a.y; z = a.z + (a.z - p.z) / span * late; r = a.r; }
    this.root.position.set(x, y, z); this.root.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), r);
    const away = !!(f & 32), car = !!(f & 8);
    this.setVisible(!away && !car); this.tag.setEnabled(!away);
    if (this.bubble && now > this.bubbleUntil) this.bubble.setEnabled(false);
    const grounded = !!(f & 1); this.air = grounded ? 0 : this.air + dt;
    // farther away → fewer animation updates (the eye cannot tell, the CPU can)
    const d2 = Vector3.DistanceSquared(cam, this.root.position), every = d2 > 2500 ? 4 : d2 > 625 ? 2 : 1;
    // the name stays readable far away: the tag grows with the distance (about the same size on screen past 12 m)
    const tagScale = Math.min(3.2, Math.max(0.5, Math.sqrt(d2) / 12)); this.tag.scaling.setAll(tagScale); this.tag.position.y = (car ? 1.6 : 2.15) + (tagScale - 1) * 0.15;
    this.frame++; if (this.animator && this.visible && this.frame % every === 0) this.animator.update(dt * every, { speed: s, dirX: dx, dirZ: dz, grounded, vy: 0, airTime: this.air, crouching: !!(f & 2), sliding: !!(f & 16), armed: !!(f & 4) });
  }
  dispose() { this.disposed = true; this.clearModel(); this.tagTex.dispose(); this.bubbleTex?.dispose(); this.root.dispose(false, true); }
}

// ---------------------------------------------------------------- the link
class WorldLink {
  private ws: WebSocket | null = null; private sb: Sandbox | null = null; private map = ''; private obs: Observer<Scene> | null = null;
  private peers = new Map<string, Avatar>(); private info = new Map<string, WorldPeer>();
  private sendT = 0; private last = new Vector3(); private lastShot: string | null = null; private retry = 0; private retryTimer: ReturnType<typeof setTimeout> | null = null; private ping: ReturnType<typeof setInterval> | null = null;
  private wanted = false; private grid: NavGrid | null = null; private rings: RaceRings | null = null;
  /** called by the game when a city / chapter starts */
  join(sb: Sandbox, map: string, grid: NavGrid | null = null) {
    if (this.wanted && this.sb === sb && this.map === map && this.ws) return;
    this.leave(); this.wanted = true; this.sb = sb; this.map = map; this.retry = 0; this.grid = grid;
    this.obs = sb.world.scene.onBeforeRenderObservable.add(() => this.frame());
    this.rings = new RaceRings(sb.world.scene, grid);
    this.connect();
  }
  leave() {
    this.wanted = false; if (this.retryTimer) clearTimeout(this.retryTimer); if (this.ping) clearInterval(this.ping); this.ping = null;
    const ws = this.ws; this.ws = null; if (ws) { ws.onclose = null; ws.close(); }
    if (this.obs && this.sb) this.sb.world.scene.onBeforeRenderObservable.remove(this.obs); this.obs = null;
    this.rings?.dispose(); this.rings = null;
    for (const a of this.peers.values()) a.dispose(); this.peers.clear(); this.info.clear();
    useWorld.getState().set({ status: 'off', peers: [], race: null, raceRows: [], room: '', you: null });
  }
  send(o: unknown) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(o)); }
  say(k: number) { this.send({ t: 'say', k }); }
  /** the teacher (or anyone when no teacher is online) starts a race through the streets around them */
  startRace(minutes = 4) {
    if (!this.grid || !this.sb) return false;
    const cps = buildRoute(this.grid, this.sb.player.motor.feet); if (cps.length < 3) return false;
    this.send({ t: 'raceStart', cps, minutes }); return true;
  }
  stopRace() { this.send({ t: 'raceStop' }); }
  /** «Маскты тап» helpers: the server moves us (council seats), peers' speech bubbles and positions */
  moveTo(x: number, y: number, z: number, yaw?: number) {
    const sb = this.sb; if (!sb) return; sb.player.motor.teleport(new Vector3(x, y, z)); this.last.set(x, y, z);
    if (yaw !== undefined) { sb.player.yaw = yaw; sb.rig.yaw = yaw; }
  }
  peerSay(id: string, text: string) { this.peers.get(id)?.say(text); }
  peerPos(id: string) { return this.peers.get(id)?.root.position ?? null; }
  get canRace() { return !!this.grid && this.map === 'city'; }
  private connect() {
    if (!this.wanted || !this.sb) return;
    useWorld.getState().set({ status: 'connecting', map: this.map });
    const url = location.origin.replace(/^http/, 'ws') + '/world';
    let ws: WebSocket; try { ws = new WebSocket(url); } catch { return this.again(); }
    this.ws = ws;
    ws.onopen = () => {
      const p = this.sb!.player, f = p.motor.feet; this.last.copyFrom(f);
      this.send({ t: 'join', map: this.map, hero: this.sb!.heroId, at: [f.x, f.y, f.z] });
      this.ping = setInterval(() => this.send({ t: 'ping', at: Date.now() }), 20000);
    };
    ws.onmessage = e => { try { this.onMessage(JSON.parse(e.data)); } catch (err) { console.warn('world', err); } };
    ws.onclose = ev => {
      if (this.ping) clearInterval(this.ping); this.ping = null; this.ws = null;
      for (const a of this.peers.values()) a.dispose(); this.peers.clear();
      if (ev.code === 4001) return; // no class: stays solo
      if (ev.code === 4004) { useWorld.getState().set({ status: 'error' }); return; }
      this.again();
    };
  }
  private again() {
    if (!this.wanted) return;
    // signed out (the handshake is refused before it opens) → offline, try again rarely; dropped Wi-Fi → quickly
    this.retry++; useWorld.getState().set({ status: this.retry > 2 ? 'offline' : 'connecting' });
    this.retryTimer = setTimeout(() => this.connect(), Math.min(30000, 1000 * 2 ** Math.min(this.retry, 5)));
  }
  private peerList() { useWorld.getState().set({ peers: [...this.info.values()].filter(p => p.id !== useWorld.getState().you?.id) }); }
  private add(p: WorldPeer & { st?: number[] }) {
    this.info.set(p.id, { id: p.id, name: p.name, hero: p.hero, host: p.host });
    if (p.st) this.sample(p.st);
    this.peerList();
  }
  private sample(st: number[]) {
    const [id, x, y, z, r, s, dx, dz, f] = st as [string, number, number, number, number, number, number, number, number];
    const info = this.info.get(id); if (!info || !this.sb) return;
    let a = this.peers.get(id);
    if (!a) { a = new Avatar(this.sb.world.scene, info); this.peers.set(id, a); }
    const t = performance.now(), b = a.buf, prev = b[b.length - 1];
    // a jump of more than 15 m is a teleport: no sliding across the map
    if (prev && Math.hypot(x - prev.x, z - prev.z) > 15) b.length = 0;
    b.push({ t, x, y, z, r, s, dx, dz, f }); if (b.length > 30) b.splice(0, b.length - 30);
  }
  private onMessage(m: any) {
    const W = useWorld.getState();
    switch (m.t) {
      case 'welcome': {
        this.retry = 0; this.info.clear();
        W.set({ status: 'on', room: m.room.title, you: m.you, phrases: m.phrases ?? [], note: '' });
        for (const p of m.players) this.add(p);
        if (m.race) W.set({ race: { cps: m.race.cps, startsAt: performance.now() + (m.race.startsAt - m.race.now), endsAt: performance.now() + (m.race.endsAt - m.race.now), next: m.race.next, finished: 0 } });
        break;
      }
      case 'solo': W.set({ status: 'solo', note: m.text }); break;
      case 'error': W.set({ status: 'error', note: m.text }); break;
      case 'join': this.add(m.p); break;
      case 'leave': { this.peers.get(m.id)?.dispose(); this.peers.delete(m.id); this.info.delete(m.id); this.peerList(); break; }
      case 'snap': for (const st of m.p) this.sample(st); for (const id of m.gone ?? []) { this.peers.get(id)?.dispose(); this.peers.delete(id); } break;
      case 'emote': this.peers.get(m.id)?.animator?.play(m.clip, { fadeIn: 0.2, fadeOut: 0.3 }); break;
      case 'say': { const text = W.phrases[m.k]; if (!text) break; if (m.id === W.you?.id) { this.sayOwn?.(text); break; } this.peers.get(m.id)?.say(text); break; }
      case 'hero': { const i = this.info.get(m.id); if (i) { i.hero = m.hero; this.peers.get(m.id)?.setHero(m.hero); this.peerList(); } break; }
      case 'fix': this.sb?.player.motor.teleport(new Vector3(m.x, m.y, m.z)); this.last.set(m.x, m.y, m.z); break;
      case 'race': W.set(m.cps ? { race: { cps: m.cps, startsAt: performance.now() + (m.startsAt - m.now), endsAt: performance.now() + (m.endsAt - m.now), next: 0, finished: 0 }, raceRows: [], raceNote: '' } : { race: null, raceRows: [] }); break;
      case 'cp': if (W.race) W.set({ race: { ...W.race, next: m.i } }); break;
      case 'raceBoard': W.set({ raceRows: m.rows, raceTotal: m.total }); break;
      case 'raceFinish': W.set({ raceNote: `${m.place}-орын: ${shortName(m.name)} · ${(m.ms / 1000).toFixed(1)} с`, ...(m.id === W.you?.id && W.race ? { race: { ...W.race, next: W.race.cps.length, finished: m.place } } : {}) }); this.onFinish?.(m); break;
      case 'raceEnd': W.set({ race: null }); break;
      default: this.onOther?.(m);
    }
  }
  /** hooks for the HUD / «Маскты тап» */
  sayOwn?: (text: string) => void; onFinish?: (m: { id: string; place: number }) => void; onOther?: (m: any) => void;

  private frame() {
    const sb = this.sb; if (!sb) return;
    const dt = Math.min(0.1, sb.world.engine.getDeltaTime() / 1000), now = performance.now(), cam = sb.rig.camera.position;
    for (const a of this.peers.values()) a.update(now, dt, cam);
    if (this.ws?.readyState !== WebSocket.OPEN || useWorld.getState().status !== 'on') return;
    // our own emotes (the emote wheel, B) are shown to the others
    const shot = sb.player.hero?.animator.playingShot ?? null;
    if (shot !== this.lastShot) { if (shot && EMOTES.has(shot)) this.send({ t: 'emote', clip: shot }); this.lastShot = shot; }
    this.sendT += dt; if (this.sendT < SEND_EVERY) return; this.sendT = 0;
    const p = sb.player, m = p.motor, f = m.feet, v = m.velocity, hs = m.speed;
    if (Vector3.Distance(f, this.last) > 20) this.send({ t: 'tp' }); // the game moved us (chapter start, film, car)
    this.last.copyFrom(f);
    const strafe = p.armed || sb.rig.mode === 'fpp', sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    const fz = hs > 0.05 ? (v.x * sin + v.z * cos) / hs : 0, fx = hs > 0.05 ? (v.x * cos - v.z * sin) / hs : 0;
    const hidden = !p.hero || !p.hero.meshes.some(x => x.isVisible);
    const flags = (m.grounded ? 1 : 0) | (m.crouching ? 2 : 0) | (p.armed ? 4 : 0) | (sb.carState ? 8 : 0) | (m.sliding ? 16 : 0) | (sb.rig.override || sb.frozen && hidden ? 32 : 0);
    this.send({ t: 'st', x: f.x, y: f.y, z: f.z, r: p.yaw, s: hs, dx: strafe ? fx : 0, dz: strafe ? fz : 1, f: flags });
  }
}

export const world = new WorldLink();
if (import.meta.env.DEV) (window as unknown as { __world: unknown }).__world = world;
