// v55 · «Маскты тап» in the 3D city: holo stations (tasks, towers, the power box, the Council bell), trace beacons at
// the scenes of sabotage, the hall ring; E uses the nearest station / trace; the server's messages drive the tower
// lights, the blackout, teleports to the Council and the phishing freeze. The rules live on the server
// (tools/site-mask.mjs) — this file only shows them and sends what the player does.
import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Sandbox } from '../scenes/sandbox';
import type { District } from '../world/district';
import type { InputFrame } from '../gameplay/input';
import { create } from 'zustand';
import { sfx } from '../app/audio';
import { world, shortName } from './world';
import { useWorld } from './worldStore';
import { useMask, MASK_MAP, STATION, type MaskState, type Trace } from './maskStore';

const USE = 4.2, SAB = 11.5, PHISH = 14.5, REPORT = 9;
const COLORS: Record<string, string> = { task: '#38e1ff', tower: '#ff4d6d', power: '#fbbf24', bell: '#c084fc', trace: '#ff9f1c', done: '#64748b' };

function label(scene: Scene, text: string, color: string, w = 3.2) {
  const tex = new DynamicTexture('maskLbl', { width: 640, height: 128 }, scene, true); tex.hasAlpha = true;
  const plane = MeshBuilder.CreatePlane('maskLblM', { width: w, height: w / 5 }, scene); plane.billboardMode = Mesh.BILLBOARDMODE_ALL; plane.isPickable = false;
  const m = new StandardMaterial('maskLblMat', scene); m.diffuseTexture = tex; m.emissiveColor = Color3.White(); m.disableLighting = true; m.useAlphaFromDiffuseTexture = true; m.backFaceCulling = false; m.fogEnabled = false;
  plane.material = m;
  const draw = (t: string, c: string) => {
    const g = tex.getContext() as CanvasRenderingContext2D; g.clearRect(0, 0, 640, 128); g.font = '800 54px "Exo 2 Variable", system-ui, sans-serif';
    const tw = Math.min(620, g.measureText(t).width + 64), x = (640 - tw) / 2;
    g.fillStyle = 'rgba(10,6,34,.82)'; g.beginPath(); g.roundRect(x, 14, tw, 100, 50); g.fill(); g.strokeStyle = c; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 320, 66); tex.update();
  };
  draw(text, color);
  return { plane, draw, dispose() { plane.dispose(); m.dispose(); tex.dispose(); } };
}
function glow(scene: Scene, name: string, hex: string, alpha: number) {
  const m = new StandardMaterial(name, scene); m.emissiveColor = Color3.FromHexString(hex); m.diffuseColor = Color3.Black(); m.disableLighting = true; m.alpha = alpha; m.backFaceCulling = false; return m;
}

interface Marker { root: TransformNode; beam: Mesh; ring: Mesh; lbl: ReturnType<typeof label>; mats: StandardMaterial[]; kind: string }

export class MaskMode {
  private markers = new Map<string, Marker>(); private unsub: (() => void)[] = []; private t = 0; private savedTalk: Sandbox['talk']; private savedVehicles: Sandbox['vehicles'];
  private lastPrompt: string | null = null; private near: string | null = null; private lastSabKey = '';
  constructor(private sb: Sandbox, private district: District) {
    const scene = sb.world.scene;
    for (const s of MASK_MAP.stations) this.markers.set(s.id, this.marker(scene, s.id, s.kind, s.name, s.x, s.y, s.z));
    // the Council hall: a violet ring on the square where everyone meets
    const h = MASK_MAP.hall, hall = MeshBuilder.CreateTorus('maskHall', { diameter: h.r * 2 + 1.5, thickness: 0.18, tessellation: 64 }, scene);
    hall.position.set(h.x, h.y + 0.08, h.z); hall.isPickable = false; hall.material = glow(scene, 'maskHallMat', '#a78bfa', 0.8);
    this.unsub.push(() => { hall.material?.dispose(); hall.dispose(); });
    // no street chat and no cars in this mode: it is played on foot (the server checks the speed too)
    this.savedTalk = sb.talk; this.savedVehicles = sb.vehicles; sb.talk = undefined; sb.vehicles = undefined;
    sb.onFrame = (dt, f) => this.frame(dt, f);
    world.onOther = m => this.onMessage(m);
    let prev: MaskState | null = null;
    this.unsub.push(useMask.subscribe(s => { this.apply(s, prev); prev = s; }));
    this.district.dayNight.storyHour = 20.6; // evening — «Алматы 2040, түн»
  }

  private marker(scene: Scene, id: string, kind: string, name: string, x: number, y: number, z: number): Marker {
    const c = COLORS[kind] ?? COLORS.task, root = new TransformNode('mask_' + id, scene); root.position.set(x, y, z);
    const mats = [glow(scene, 'maskBeam', c, kind === 'trace' ? 0.32 : 0.16), glow(scene, 'maskRing', c, 0.85)];
    const beam = MeshBuilder.CreateCylinder('maskBeam', { diameterTop: 0.5, diameterBottom: 1.4, height: kind === 'tower' ? 26 : 8, tessellation: 16 }, scene);
    beam.parent = root; beam.position.y = kind === 'tower' ? 13 : 4; beam.isPickable = false; beam.material = mats[0];
    const ring = MeshBuilder.CreateTorus('maskRing', { diameter: kind === 'trace' ? 2.2 : 3.4, thickness: 0.14, tessellation: 40 }, scene);
    ring.parent = root; ring.position.y = 0.1; ring.isPickable = false; ring.material = mats[1];
    const lbl = label(scene, name, c); lbl.plane.parent = root; lbl.plane.position.y = kind === 'tower' ? 6.5 : 3.1;
    for (const m of [beam, ring, lbl.plane]) m.renderingGroupId = 0;
    return { root, beam, ring, lbl, mats, kind };
  }
  private dropMarker(id: string) { const m = this.markers.get(id); if (!m) return; m.lbl.dispose(); for (const x of m.mats) x.dispose(); m.root.dispose(); this.markers.delete(id); }

  /** store → scene: tower lights, blackout, trace beacons, freeze */
  private apply(s: MaskState, prev: MaskState | null) {
    if (s.towers !== prev?.towers) s.towers.forEach((h, i) => {
      this.district.towers.setState(i, h ? 'captured' : 'restored');
      const m = this.markers.get(i === 0 ? 't1' : 't2'); if (m) { m.beam.setEnabled(h); m.lbl.draw(h ? `${STATION[i === 0 ? 't1' : 't2'].name} · БҰЗЫЛДЫ` : STATION[i === 0 ? 't1' : 't2'].name, h ? '#ff4d6d' : '#38e1ff'); }
    });
    if (s.lights !== prev?.lights) this.district.setBlackout(s.lights ? 0.9 : 0);
    if (s.traces !== prev?.traces || s.notebook !== prev?.notebook) {
      const ids = new Set(s.traces.map(t => t.id));
      for (const id of [...this.markers.keys()]) if (id.startsWith('tr') && !ids.has(id)) this.dropMarker(id);
      for (const t of s.traces) {
        const have = s.notebook.some(n => n.id === t.id);
        if (!this.markers.has(t.id)) { const at = this.sb.world.scene; this.markers.set(t.id, this.marker(at, t.id, 'trace', `Із · ${t.time}`, t.x, 0.05, t.z)); }
        const m = this.markers.get(t.id)!; if ((m as Marker & { have?: boolean }).have !== have) { (m as Marker & { have?: boolean }).have = have; m.lbl.draw(have ? `Із · ${t.time} ✓` : `Із · ${t.time}`, have ? COLORS.done : COLORS.trace); m.mats[0].emissiveColor = Color3.FromHexString(have ? COLORS.done : COLORS.trace); m.mats[1].emissiveColor = m.mats[0].emissiveColor; }
      }
    }
  }

  private onMessage(m: any) {
    const M = useMask.getState(), now = performance.now();
    switch (m.t) {
      case 'mState': {
        const was = M.phase;
        M.set({ phase: m.phase, round: m.round, min: m.min, defence: m.defence, left: m.left, phaseLeft: m.phaseLeft, syncedAt: now, towers: m.towers, lights: m.lights, players: m.players, traces: m.traces, council: m.council, voted: m.voted, result: m.result, end: m.end });
        if (m.phase === 'lobby' && was !== 'lobby') M.set({ role: null, allies: [], sab: null, notebook: [], question: null, said: [], shown: null, myVote: undefined });
        if (m.phase === 'vote' && was !== 'vote') M.set({ myVote: undefined });
        if (m.phase === 'council' && was !== 'council') { sfx('alert'); M.set({ said: [], shown: null }); }
        if (m.phase === 'end' && was !== 'end') sfx(m.end?.winner === 'town' ? 'reward' : 'alert');
        break;
      }
      case 'mRole': M.set({ role: m.role, allies: m.allies ?? [], sab: m.sab, sabSyncedAt: now }); break;
      case 'mStart': M.set({ notebook: [], question: null, feedback: null, roleCardAt: now, frozenUntil: 0, said: [], shown: null, myVote: undefined }); sfx('reward'); break;
      case 'mNotebook': M.set({ notebook: m.traces }); break;
      case 'mTp': world.moveTo(m.x, m.y, m.z, m.yaw); this.sb.rig.pitch = 0.12; break;
      case 'mQ': case 'mPhish': M.set({ question: { kind: m.t === 'mPhish' ? 'phish' : 'task', st: m.st, q: m.q, options: m.options, from: m.from } }); sfx(m.t === 'mPhish' ? 'alert' : 'open'); break;
      case 'mRes': {
        const text = m.kind === 'phish' ? (m.ok ? 'Фишингті таныдың — құрылғың қауіпсіз!' : `Алдандың! Құрылғың ${Math.round(m.freeze / 1000)} с бұғатталды. Дұрысы: «${m.right}»`)
          : m.ok ? 'Дұрыс! Қала қорғанысы күшейді.' : `Қате. Дұрысы: «${m.right}»`;
        M.set({ question: null, feedback: { ok: !!m.ok, text, at: now }, ...(m.freeze ? { frozenUntil: now + m.freeze } : {}) }); sfx(m.ok ? 'reward' : 'error'); break;
      }
      case 'mFree': M.set({ frozenUntil: 0 }); break;
      case 'mTrace': if (!M.notebook.some(t => t.id === m.trace.id)) M.set({ notebook: [...M.notebook, m.trace], feedback: { ok: true, text: `Із дәптерге жазылды: ${m.trace.place}, ${m.trace.time}. N — дәптер.`, at: now } }); sfx('coin'); break;
      case 'mShown': { const tr: Trace = m.trace; M.set({ shown: { by: m.byName, trace: tr, at: now }, ...(M.notebook.some(t => t.id === tr.id) ? {} : { notebook: [...M.notebook, tr] }) }); sfx('open'); break; }
      case 'mSaid': {
        const said = [...M.said, { id: m.id, name: m.name, text: m.text, at: now }].slice(-7); M.set({ said });
        if (m.id !== useWorld.getState().you?.id) world.peerSay(m.id, m.text); break;
      }
      case 'mFx': {
        const st = STATION[m.st];
        if (m.kind === 'hacked') { M.set({ feedback: { ok: false, text: `⚠ ${st?.name ?? 'Мұнара'} бұзылды! Екі адам барып жөндесін немесе R — Кеңеске хабарла.`, at: now } }); sfx('alert'); }
        if (m.kind === 'fixed') { M.set({ feedback: { ok: true, text: `${st?.name ?? 'Мұнара'} қалпына келтірілді!`, at: now } }); sfx('reward'); }
        break;
      }
      case 'mToast': M.set({ feedback: { ok: false, text: m.text, at: now } }); break;
    }
  }

  private frame(dt: number, f: InputFrame) {
    this.t += dt;
    const M = useMask.getState(), now = performance.now(), p = this.sb.player.motor.feet;
    // spin the rings, pulse the beacons
    for (const m of this.markers.values()) { m.ring.rotation.y += dt * (m.kind === 'trace' ? 2.2 : 0.8); if (m.kind === 'trace') m.ring.scaling.setAll(1 + Math.sin(this.t * 4) * 0.12); }
    const locked = M.phase === 'council' || M.phase === 'vote' || M.phase === 'result' || M.frozenUntil > now || !!M.question;
    this.sb.frozen = locked;
    // the nearest thing to use
    let best: string | null = null, bd = USE * USE, prompt: string | null = null;
    const playing = M.phase === 'play' && !!M.role && !locked;
    if (playing) {
      for (const s of MASK_MAP.stations) { const d = (s.x - p.x) ** 2 + (s.z - p.z) ** 2; if (d < bd) { bd = d; best = s.id; } }
      for (const t of M.traces) { const d = (t.x - p.x) ** 2 + (t.z - p.z) ** 2; if (d < bd && !M.notebook.some(n => n.id === t.id)) { bd = d; best = t.id; } }
      if (best) {
        const s = STATION[best];
        prompt = best.startsWith('tr') ? 'E — ізді дәптерге жазу'
          : s.kind === 'task' ? `E — ${s.name}` : s.kind === 'bell' ? 'E — Кеңес шақыру (раундта 1 рет)'
          : s.kind === 'power' ? (M.lights ? 'E — жарықты қосу' : s.name) : s.kind === 'tower' ? (M.towers[s.id === 't1' ? 0 : 1] ? 'E — бірге жөндеу (2 адам) · R — Кеңеске хабарлау' : `${s.name} · жұмыс істеп тұр`) : null;
      }
    }
    this.near = best;
    if (prompt !== this.lastPrompt) { this.lastPrompt = prompt; M.set({ prompt }); }
    if (playing && best && f.interact) { world.send({ t: 'mUse', st: best }); sfx('click'); }
    // MASK: what can be sabotaged from here
    if (M.role === 'mask' && M.phase === 'play') {
      const tower = MASK_MAP.stations.find(s => s.kind === 'tower' && (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < SAB * SAB)?.id ?? null;
      const power = (STATION.power.x - p.x) ** 2 + (STATION.power.z - p.z) ** 2 < SAB * SAB;
      const allies = new Set(M.allies.map(a => a.id));
      const targets = M.players.filter(q => q.inRound && !q.caught && !allies.has(q.id) && q.id !== useWorld.getState().you?.id && !q.frozen)
        .filter(q => { const at = world.peerPos(q.id); return !!at && (at.x - p.x) ** 2 + (at.z - p.z) ** 2 < PHISH * PHISH; }).map(q => ({ id: q.id, name: shortName(q.name) }));
      const key = `${tower}|${power}|${targets.map(t => t.id).join(',')}`;
      if (key !== this.lastSabKey) { this.lastSabKey = key; useMaskNear.setState({ tower, power, targets }); }
    }
  }
  setHero(id: string) { return this.sb.setHero(id as Parameters<Sandbox['setHero']>[0]); }
  /** R near a hacked tower → Council */
  report() {
    const M = useMask.getState(), p = this.sb.player.motor.feet; if (M.phase !== 'play') return false;
    const t = MASK_MAP.stations.find(s => s.kind === 'tower' && M.towers[s.id === 't1' ? 0 : 1] && (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < REPORT * REPORT);
    if (t) world.send({ t: 'mReport', st: t.id }); return !!t;
  }

  dispose() {
    for (const u of this.unsub) u(); this.unsub = [];
    for (const id of [...this.markers.keys()]) this.dropMarker(id);
    this.sb.onFrame = undefined; this.sb.frozen = false; this.sb.talk = this.savedTalk; this.sb.vehicles = this.savedVehicles;
    if (world.onOther) world.onOther = undefined;
    this.district.setBlackout(0); this.district.dayNight.storyHour = null; if (this.district.life) this.district.life.crowd.quiet = null;
    useMask.setState({ phase: 'lobby', role: null, allies: [], sab: null, notebook: [], question: null, prompt: null, players: [], traces: [], end: null, result: null, council: null });
  }
}

/** what MASK can sabotage from where it stands (for the sabotage panel) */
export const useMaskNear = create<{ tower: string | null; power: boolean; targets: { id: string; name: string }[] }>(() => ({ tower: null, power: false, targets: [] }));

export let maskMode: MaskMode | null = null;
export function startMask(sb: Sandbox, district: District) { maskMode?.dispose(); maskMode = new MaskMode(sb, district); return maskMode; }
export function stopMask() { maskMode?.dispose(); maskMode = null; }
