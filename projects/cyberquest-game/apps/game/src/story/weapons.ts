// M7 weapons: the arsenal stats (content/game.json, 0–100 scale) turned into real numbers, upgrade levels 1–5, and the
// Gun the hero actually holds: the weapon model sits in the right hand, points at the crosshair, kicks back on every
// shot, flashes at its real muzzle, runs out of ammo and reloads (R). Seven behaviours: bullets (pistol, SMG, rifle),
// pellets (scatter), a piercing rail beam, an EMP shell that bursts (EMP launcher) and a short stun arc (baton).
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';

export { weaponDef, WEAPON_PRICE, MAX_LEVEL, upgradeCost, type WeaponDef, type WeaponKind } from '../app/arsenal';
import { weaponDef, MUZZLE, type WeaponDef } from '../app/arsenal';

/** right / left hand joints of the hero rigs (public/data/manifest.json boneMap) */
export const HANDS: Record<string, [string, string]> = {
  kai: ['Right_wrist_0100', 'Left_wrist_043'], aiko: ['ValveBipedBip01_R_Hand_0100', 'ValveBipedBip01_L_Hand_071'],
  ren: ['CQRightHand', 'CQLeftHand'], yuna: ['Bip001_R_Hand_042', 'Bip001_L_Hand_073'],
};

export interface GunHolder { heroId: string | null; heroRoot: TransformNode | null; chest: Vector3; yaw: number }

export class Gun {
  def: WeaponDef = weaponDef('pistol'); ammo = 0; reloadT = 0; private cool = 0; private kick = 0;
  /** v54 aim fix: 0 after a short rest (the first shot flies true) → 1 during sustained fire (full spread) */
  bloom = 0; aiming = false;
  private cache = new Map<string, Promise<AssetContainer>>(); private root: TransformNode; private model: TransformNode | null = null; private mats: PBRMaterial[] = [];
  private hands: { r: TransformNode | null; l: TransformNode | null; hero: TransformNode | null } = { r: null, l: null, hero: null };
  private flash: PointLight; private flashT = 0; private loadId = 0;
  /** ammo left per weapon, so switching does not refill a magazine */
  private left = new Map<string, number>();
  visible = false;

  constructor(private scene: Scene, private holder: () => GunHolder) {
    this.root = new TransformNode('gun', scene);
    this.flash = new PointLight('muzzleFlash', Vector3.Zero(), scene); this.flash.intensity = 0; this.flash.range = 7; this.flash.diffuse = Color3.FromHexString('#7df9ff');
  }

  async equip(id: string, level: number, skin?: { glow: string; accent?: string }) {
    if (this.def && this.model) this.left.set(this.def.id, this.ammo);
    this.def = weaponDef(id, level); this.ammo = this.left.get(id) ?? this.def.mag; this.reloadT = 0; this.cool = 0.25;
    this.flash.diffuse = Color3.FromHexString(skin?.glow ?? this.def.color);
    const my = ++this.loadId;
    if (!this.cache.has(id)) this.cache.set(id, LoadAssetContainerAsync(`models-opt/wpn-${id}.glb`, this.scene));
    const c = await this.cache.get(id)!; if (my !== this.loadId) return;
    this.model?.dispose(false, true);
    const inst = c.instantiateModelsToScene(n => `gun_${n}`, true, { doNotInstantiate: true });
    this.model = inst.rootNodes[0] as TransformNode; this.model.parent = this.root;
    this.mats = [];
    for (const m of this.model.getChildMeshes(false)) {
      m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
      const mt = m.material as PBRMaterial | null; if (!mt || !('albedoColor' in mt)) continue; this.mats.push(mt); mt.maxSimultaneousLights = 4;
      if (mt.name.includes('WPN_Glow')) { const g = Color3.FromHexString(skin?.glow ?? '#22d3ee'); mt.emissiveColor = g; mt.albedoColor = g.scale(0.5); }
      else if (mt.name.includes('WPN_Accent') && skin?.accent) mt.albedoColor = Color3.FromHexString(skin.accent).toLinearSpace();
    }
    this.root.setEnabled(this.visible);
  }

  get reloading() { return this.reloadT > 0; }
  /** 0..1 while reloading */
  get reloadProgress() { return this.reloadT > 0 ? 1 - this.reloadT / this.def.reload : 0; }
  startReload() { if (this.reloadT > 0 || this.def.mag === Infinity || this.ammo >= this.def.mag) return false; this.reloadT = this.def.reload; return true; }

  /** true when a shot leaves the barrel now (fire rate, ammo and reload respected) */
  trigger(): boolean {
    if (this.cool > 0 || this.reloadT > 0) return false;
    if (this.ammo <= 0) { this.startReload(); return false; }
    this.cool = 1 / this.def.rps; if (this.def.mag !== Infinity) this.ammo--;
    this.kick = 1; this.flashT = 0.06; this.bloom = Math.min(1, this.bloom + 0.22);
    if (this.ammo <= 0) this.startReload();
    return true;
  }

  private findHands() {
    const h = this.holder(); if (this.hands.hero === h.heroRoot && (this.hands.r || !h.heroRoot)) return;
    this.hands = { r: null, l: null, hero: h.heroRoot };
    const names = h.heroId ? HANDS[h.heroId] : undefined; if (!h.heroRoot || !names) return;
    // node names keep the source spelling (spaces, dots); the manifest has them sanitised to underscores
    const norm = (s: string) => s.replace(/[^A-Za-z0-9]/g, ''); // Aiko's 'ValveBiped.Bip01_R_Hand' vs the manifest's 'ValveBipedBip01_R_Hand'
    for (const n of h.heroRoot.getDescendants(false)) { const k = norm(n.name); if (k === norm(names[0])) this.hands.r = n as TransformNode; else if (k === norm(names[1])) this.hands.l = n as TransformNode; }
  }

  /** where the grip is this frame (right hand, or a chest point when the rig has no hand joint) */
  grip(): Vector3 {
    this.findHands(); const h = this.holder();
    if (this.hands.r) { this.hands.r.computeWorldMatrix(true); return this.hands.r.getAbsolutePosition().clone(); }
    const right = new Vector3(-Math.cos(h.yaw), 0, Math.sin(h.yaw)), fwd = new Vector3(Math.sin(h.yaw), 0, Math.cos(h.yaw));
    return h.chest.add(right.scale(0.22)).add(fwd.scale(0.35));
  }

  /** muzzle in world space */
  muzzle(): Vector3 { const m = MUZZLE[this.def.id] ?? [0, 0.06, 0.5]; return Vector3.TransformCoordinates(new Vector3(m[0], m[1], m[2]), this.root.getWorldMatrix()); }

  update(dt: number, aimPoint: Vector3, show: boolean) {
    this.cool = Math.max(0, this.cool - dt); this.bloom = Math.max(0, this.bloom - dt * 2.4);
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { this.reloadT = 0; this.ammo = this.def.mag; } }
    if (show !== this.visible) { this.visible = show; this.root.setEnabled(show); }
    this.flashT = Math.max(0, this.flashT - dt); this.flash.intensity = this.flashT > 0 ? 6 : 0;
    if (!show) return;
    const g = this.grip(), dir = aimPoint.subtract(g); if (dir.lengthSquared() < 1e-4) return; dir.normalize();
    // the grip sits a few centimetres ahead of the wrist; recoil pushes it back and tips the muzzle up
    this.kick = Math.max(0, this.kick - dt * 9);
    const back = this.def.kind === 'rail' || this.def.kind === 'pellets' ? 0.07 : 0.035;
    this.root.position.copyFrom(g.add(dir.scale(0.06 - this.kick * back)));
    const yaw = Math.atan2(dir.x, dir.z), pitch = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) - this.kick * (this.def.kind === 'melee' ? 0.9 : 0.12);
    // reload: the weapon dips and rolls while the cell is swapped
    const r = this.reloadT > 0 ? Math.sin(this.reloadProgress * Math.PI) : 0;
    this.root.rotation.set(pitch + r * 0.7, yaw, r * 0.5);
    this.root.computeWorldMatrix(true);
    this.flash.position.copyFrom(this.muzzle());
  }

  /** spread now: half the stat cone, none on the first shot after a rest, growing with sustained fire, tighter while
   *  aiming (RMB / LT); scatter keeps a fixed part so its pellets still fan out */
  currentSpread() { const base = this.def.spread * 0.5, fixed = this.def.kind === 'pellets' ? 0.05 : 0; return fixed + (base - fixed * 0.5) * this.bloom * (this.aiming ? 0.4 : 1); }
  /** a world-space direction inside the weapon's spread cone around `dir` */
  spreadDir(dir: Vector3, extra = 0) {
    const s = this.currentSpread() + extra; if (s <= 0) return dir.clone();
    const up = Math.abs(dir.y) > 0.95 ? new Vector3(1, 0, 0) : Vector3.Up(), a = Vector3.Cross(dir, up).normalize(), b = Vector3.Cross(a, dir).normalize();
    const r = Math.sqrt(Math.random()) * s, t = Math.random() * Math.PI * 2;
    return dir.add(a.scale(Math.cos(t) * r)).add(b.scale(Math.sin(t) * r)).normalize();
  }

  dispose() { this.model?.dispose(false, true); this.root.dispose(); this.flash.dispose(); for (const p of this.cache.values()) void p.then(c => c.dispose()); this.cache.clear(); }
}

