// S3 (owner: «арсеналда "Қолға алу" басса, лоббида қаруды өзіне сай стилде ұстап тұрсын: таяқты катана сияқты бір
// қолмен, қаруларды екі қолмен, біреулерін артына қойып қойсын — керек кезде алатындай»).
// The equipped weapon sits in the hero's hands in its own stance (animator holdIdle):
//   baton → katana-style on the right shoulder · pistol → one hand at the side ·
//   SMG / rifle / scatter / rail / EMP → both hands, low ready (aligned right hand → left hand).
// Up to two other owned long weapons are slung crossed on the back (parented to the chest bone, so they follow the body).
// Switching plays a short draw: the old gun shrinks away, the new one grows in the hands with a sparkle ring.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { Hero } from '../actors/hero';
import { HANDS } from '../story/weapons';
import { MUZZLE } from '../app/arsenal';
import { emoteFx } from '../actors/emoteFx';

export type Stance = 'hold_1h' | 'hold_blade' | 'hold_2h';
export const STANCE: Record<string, Stance> = { baton: 'hold_blade', pistol: 'hold_1h', smg: 'hold_2h', rifle: 'hold_2h', scatter: 'hold_2h', rail: 'hold_2h', emp_launcher: 'hold_2h' };
export interface ArmsSkin { glow?: string; accent?: string }
interface Held { id: string; node: TransformNode; grow: number }
const AX = new Vector3(), AY = new Vector3();
/** turn `q` so the weapon's +Z (the muzzle, see arsenal MUZZLE) runs along `fwd` with its top towards `up`
 *  (built from the axes directly: FromLookDirectionLH points +Z the other way and flipped every gun) */
function aim(q: Quaternion, fwd: Vector3, up: Vector3) {
  Vector3.CrossToRef(up, fwd, AX); if (AX.lengthSquared() < 1e-8) Vector3.CrossToRef(Vector3.Right(), fwd, AX); AX.normalize();
  Vector3.CrossToRef(fwd, AX, AY); AY.normalize();
  Quaternion.RotationQuaternionFromAxisToRef(AX, AY, fwd, q);
}

export class LobbyArms {
  private cache = new Map<string, Promise<AssetContainer>>();
  private hand: Held | null = null; private leaving: Held[] = []; private back: Held[] = [];
  private hands: { r: TransformNode | null; l: TransformNode | null; chest: TransformNode | null; hero: Hero | null } = { r: null, l: null, chest: null, hero: null };
  private want = ''; private loadId = 0; private shoulderY = 0; private slingT = 0;

  constructor(private scene: Scene) {}

  /** the stance clip for the animator while standing still (null: no weapon shown) */
  get stance(): Stance | null { return this.hand ? STANCE[this.hand.id] ?? 'hold_2h' : null; }

  private load(id: string) { let p = this.cache.get(id); if (!p) { p = LoadAssetContainerAsync(`models-opt/wpn-${id}.glb`, this.scene); this.cache.set(id, p); } return p; }
  private async spawn(id: string, skin?: ArmsSkin) {
    const c = await this.load(id), inst = c.instantiateModelsToScene(n => `lobbyWpn_${n}`, true, { doNotInstantiate: true });
    const root = new TransformNode('lobbyWpn_' + id, this.scene), model = inst.rootNodes[0] as TransformNode; model.parent = root;
    root.rotationQuaternion = Quaternion.Identity();
    for (const m of model.getChildMeshes(false)) {
      m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
      const mt = m.material as PBRMaterial | null; if (!mt || !('albedoColor' in mt)) continue;
      if (mt.name.includes('WPN_Glow')) { const g = Color3.FromHexString(skin?.glow ?? '#22d3ee'); mt.emissiveColor = g; mt.albedoColor = g.scale(0.5); }
      else if (mt.name.includes('WPN_Accent') && skin?.accent) mt.albedoColor = Color3.FromHexString(skin.accent).toLinearSpace();
    }
    return root;
  }

  /** show `equipped` in the hands and up to two of `owned` on the back */
  async set(hero: Hero | null, equipped: string | null, owned: string[], skinOf: (id: string) => ArmsSkin | undefined) {
    const key = `${hero?.id}|${equipped}|${owned.join(',')}|${owned.map(o => JSON.stringify(skinOf(o) ?? '')).join()}`;
    if (key === this.want) return; this.want = key; const my = ++this.loadId;
    const prevHand = this.hand?.id ?? null, sameHero = this.hands.hero === hero;
    // the back: long weapons the hero owns but does not hold (the baton and the pistol stay holstered, not shown)
    const backIds = owned.filter(o => o !== equipped && STANCE[o] === 'hold_2h').slice(0, 2);
    const [handNode, ...backNodes] = await Promise.all([equipped && hero ? this.spawn(equipped, skinOf(equipped)) : Promise.resolve(null), ...backIds.map(b => this.spawn(b, skinOf(b)))]);
    if (my !== this.loadId) { handNode?.dispose(); backNodes.forEach(n => n.dispose()); return; }
    this.findBones(hero);
    if (this.hand) { if (sameHero && this.hand.id !== equipped) this.leaving.push(this.hand); else this.hand.node.dispose(); }
    for (const b of this.back) b.node.dispose();
    this.hand = handNode ? { id: equipped!, node: handNode, grow: sameHero && prevHand !== equipped ? 0 : 1 } : null;
    this.back = backNodes.map((n, i) => ({ id: backIds[i], node: n, grow: 1 }));
    this.slingT = 1.2; this.slingBack();
    if (this.hand && this.hand.grow === 0 && hero) emoteFx(hero.root, 'equip'); // W2: a sparkle ring on the draw
  }

  private findBones(hero: Hero | null) {
    if (this.hands.hero === hero && this.hands.r) return;
    this.hands = { r: null, l: null, chest: null, hero }; this.shoulderY = 0;
    const names = hero ? HANDS[hero.id] : undefined; if (!hero || !names) return;
    const norm = (s: string) => s.replace(/[^A-Za-z0-9]/g, ''); // Aiko's 'ValveBiped.Bip01_R_Hand' vs the manifest's 'ValveBipedBip01_R_Hand'
    for (const n of hero.root.getDescendants(false)) { const k = norm(n.name); if (k === norm(names[0])) this.hands.r = n as TransformNode; else if (k === norm(names[1])) this.hands.l = n as TransformNode; }
    // the chest: the first spine / chest ancestor of the right hand (Kai's clavicle sits on the centre line too, but
    // it moves with every wave), else the first ancestor on the body's centre line
    hero.root.computeWorldMatrix(true); const axis = hero.root.getAbsolutePosition();
    let centre: TransformNode | null = null;
    for (let n = this.hands.r?.parent as TransformNode | null; n; n = n.parent as TransformNode | null) {
      if (/spine|chest|upper_?body/i.test(n.name)) { this.hands.chest = n; break; }
      n.computeWorldMatrix?.(true); const p = n.getAbsolutePosition?.(); if (!p) continue;
      this.shoulderY = Math.max(this.shoulderY, p.y - axis.y); if (centre) continue; // the arm chain's top: the shoulder line
      if (Math.hypot(p.x - axis.x, p.z - axis.z) < 0.09 && p.y - axis.y > 0.9) centre = n;
    }
    this.hands.chest ??= centre;
  }

  /** two long guns crossed on the back, muzzles just over the shoulders, flat against the back, parented to the
   *  chest so they move with it (first pass hung them a hand's width off the coat with the muzzles above the head) */
  private slingBack() {
    const h = this.hands.hero; if (!h) return;
    const M = h.root.getWorldMatrix(), base = h.root.getAbsolutePosition(), dirOf = (x: number, y: number, z: number) => Vector3.TransformNormal(new Vector3(x, y, z), M).normalize();
    const back = dirOf(0, 0, -1), shoulder = base.y + (this.shoulderY || 1.45);
    this.back.forEach((b, i) => {
      b.node.setParent(null); b.node.scaling.setAll(1); // a parent caught mid-load (degenerate matrix) leaves NaN behind
      const s = i ? 1 : -1, fwd = dirOf(0.3 * s, 0.95, 0.04), len = MUZZLE[b.id]?.[2] ?? 0.6;
      // the muzzle tip ends ~18 cm over the shoulder line, the grip hangs below it along the barrel
      const tip = new Vector3(base.x, shoulder + 0.18, base.z).add(back.scale(0.15)).add(dirOf(1, 0, 0).scale(0.12 * s)); // over opposite shoulders: a narrow X (wider poked out past the hips)
      b.node.position.copyFrom(tip.subtract(fwd.scale(len)));
      aim(b.node.rotationQuaternion!, fwd, Vector3.Cross(fwd, back).normalize());
      const det = this.hands.chest?.computeWorldMatrix(true).determinant() ?? 0;
      if (this.hands.chest && Number.isFinite(det) && Math.abs(det) > 1e-3) b.node.setParent(this.hands.chest);
    });
  }

  update(dt: number, hero: Hero | null) {
    for (let i = this.leaving.length - 1; i >= 0; i--) { const l = this.leaving[i]; l.grow -= dt * 5; l.node.scaling.setAll(Math.max(0, l.grow)); if (l.grow <= 0) { l.node.dispose(); this.leaving.splice(i, 1); } }
    // a freshly loaded hero is not in its stance yet: keep re-slinging for a moment so the guns settle on the idle
    // pose's back (slung on the bind pose, Aiko's tipped forward once the spine moved)
    if (this.slingT > 0 && hero === this.hands.hero && !hero?.animator.playingShot) { this.slingT -= dt; this.slingBack(); }
    const h = this.hand; if (!h || !hero || hero !== this.hands.hero || !this.hands.r) { h?.node.setEnabled(false); return; }
    // an emote moves the arms: the gun slips away and comes back when the stance returns
    const busy = !!hero.animator.playingShot;
    h.grow = Math.max(0, Math.min(1, h.grow + dt * (busy ? -6 : 3)));
    const e = h.grow * h.grow * (3 - 2 * h.grow); h.node.setEnabled(e > 0.01); if (e <= 0.01) return;
    h.node.scaling.setAll(e);
    const M = hero.root.getWorldMatrix(), dirOf = (x: number, y: number, z: number) => Vector3.TransformNormal(new Vector3(x, y, z), M).normalize();
    this.hands.r.computeWorldMatrix(true); const R = this.hands.r.getAbsolutePosition().clone();
    if (!Number.isFinite(R.x + R.y + R.z)) { h.node.setEnabled(false); return; } // a rig on its very first frame
    let fwd: Vector3, up = Vector3.Up(), at = 0.05;
    switch (STANCE[h.id]) {
      case 'hold_blade': fwd = dirOf(0.14, 0.62, -0.77); up = dirOf(0, 0, 1); at = 0.02; break; // over the shoulder
      case 'hold_1h': { // the grip in the palm (the pistol's origin is mid-grip), the muzzle down and ahead
        const E = (this.hands.r.parent as TransformNode | null)?.getAbsolutePosition(), d = E ? R.subtract(E).normalize() : dirOf(0, -1, 0);
        fwd = dirOf(0, -0.55, 0.84); up = d.negate(); at = 0; // the grip runs along the forearm as far as the barrel allows
        R.addInPlace(d.scale(0.075)); break;
      }
      default: {
        this.hands.l?.computeWorldMatrix(true); const L = this.hands.l?.getAbsolutePosition();
        // low ready: from the right hand past the left one, but leaning forward and down (the pose keeps the left
        // hand only a little ahead, so the pure hand-to-hand line would hold the gun sideways across the belly)
        const ahead = dirOf(0, -0.45, 0.9);
        fwd = L && Vector3.Distance(L, R) > 0.12 ? L.subtract(R).normalize().add(ahead.scale(0.9)).normalize() : dirOf(0.5, -0.4, 0.8); at = 0.07; // hands together (Yuna): across to the left like the others
      }
    }
    h.node.position.copyFrom(R.add(fwd.scale(at)));
    aim(h.node.rotationQuaternion!, fwd, up);
  }

  dispose() {
    for (const x of [this.hand, ...this.leaving, ...this.back]) x?.node.dispose();
    this.hand = null; this.leaving = []; this.back = [];
    for (const p of this.cache.values()) void p.then(c => c.dispose()); this.cache.clear();
  }
}
