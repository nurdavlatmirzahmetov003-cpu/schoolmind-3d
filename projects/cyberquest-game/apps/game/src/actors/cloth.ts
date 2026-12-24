// Secondary motion for long coats and skirts (owner request A17: «the walk must look ideal» — Kai's coat tails used to
// stay rigid like boards while the legs walked through them). Each cloth bone chain of the rig (Skirt_*, CQCoat*,
// +Skirt*) becomes a verlet particle chain in world space: pinned at its root, pulled back towards its rest shape, given
// inertia and a little gravity, and pushed out of the thigh / shin capsules, so the tails swing, lag behind turns and
// open around the knees. The bone rotations are then rebuilt from the particles every frame, after the animation clips.
import type { Scene } from '@babylonjs/core/scene';
import type { Node } from '@babylonjs/core/node';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';

const CLOTH = /skirt|coat|cape|cloak|rope_|dress_|tie_/i;
/** ropes and ties hang almost straight down; coats and skirts keep their cut (owner B5: at 0.35 Kai's coat tails
 *  folded in and hung like torn strips in the lobby — 0.12 keeps the A-line shape and still lets the hem drop a little) */
const HANG = (name: string) => (/rope_|tie_/i.test(name) ? 0.85 : /cloak|cape/i.test(name) ? 0.55 : 0.12); // Mira's cloak is cut flat: it must fall
const SKIP = /sub|twist|adjust|end|scale|^dm_|^ab_/i;
const LEFT = /left|(^|[^a-z])l([^a-z]|$)/i, RIGHT = /right|(^|[^a-z])r([^a-z]|$)/i;
const THIGH = /thigh|upper ?leg|^(left|right) leg/i, SHIN = /calf|lower ?leg|knee/i, FOOT = /foot|ankle/i;

interface Chain {
  nodes: TransformNode[]; rel: Matrix[]; len: number[]; tip: boolean; // tip: a virtual end particle (no end bone in the rig)
  hang: number;
  K: Matrix[]; k: Vector3[]; p: Vector3[]; prev: Vector3[]; ready: boolean;
}

const G = new Vector3(0, -9.8 * 0.6, 0), DOWN35 = new Vector3(0, -0.35, 0), REF = new Vector3(), DIR = new Vector3();
const tmp = { v: new Vector3(), w: new Vector3(), q: new Quaternion(), m: new Matrix(), m2: new Matrix(), inv: new Matrix(), s: new Vector3(), r: new Quaternion(), t: new Vector3() };

export class Cloth {
  private chains: Chain[] = [];
  private legs: { a: TransformNode; b: TransformNode; r: number }[] = [];
  private obs: Observer<Scene> | null = null;
  private stamp = new Set<Node>();

  /** null when the rig has no cloth chains */
  static attach(scene: Scene, nodes: TransformNode[]) {
    const c = new Cloth(scene, nodes); return c.chains.length ? c : null;
  }

  private constructor(private scene: Scene, nodes: TransformNode[]) {
    const find = (side: RegExp, part: RegExp) => nodes.find(n => side.test(n.name) && part.test(n.name) && !SKIP.test(n.name));
    for (const side of [LEFT, RIGHT]) {
      const th = find(side, THIGH), sh = find(side, SHIN), ft = find(side, FOOT);
      if (th && sh) this.legs.push({ a: th, b: sh, r: 0.085 });
      if (sh && ft) this.legs.push({ a: sh, b: ft, r: 0.062 });
    }
    // chains: every cloth node whose parent is not cloth starts one; side branches start their own (simulated after)
    const isCloth = (n: Node | null) => !!n && CLOTH.test(n.name);
    const starts = nodes.filter(n => isCloth(n) && !isCloth(n.parent) && !/end/i.test(n.name));
    for (let s = 0; s < starts.length; s++) {
      const chain: TransformNode[] = [starts[s]];
      for (;;) {
        const kids = chain[chain.length - 1].getChildren(n => isCloth(n), true) as TransformNode[];
        if (!kids.length) break;
        chain.push(kids[0]);
        for (const extra of kids.slice(1)) if (!/end/i.test(extra.name)) starts.push(extra);
      }
      this.chains.push(this.build(chain));
    }
    this.obs = scene.onAfterAnimationsObservable.add(() => this.step());
  }

  private build(nodes: TransformNode[]): Chain {
    const parent = nodes[0].parent!;
    this.stamp.clear();
    const Wp = this.fresh(parent)!, invP = Matrix.Invert(Wp);
    const rel = nodes.map(n => this.fresh(n)!.multiply(invP));
    const pos = rel.map(r => r.multiply(Wp).getTranslation());
    const tip = !/end/i.test(nodes[nodes.length - 1].name);
    if (tip) { const a = pos[pos.length - 1], b = pos[pos.length - 2] ?? a.add(new Vector3(0, 0.12, 0)); pos.push(a.add(a.subtract(b))); }
    const len = pos.map((p, i) => (i ? Vector3.Distance(p, pos[i - 1]) : 0));
    return { nodes, rel, len, tip, hang: HANG(nodes[0].name), K: nodes.map(() => new Matrix()), k: pos.map(p => p.clone()), p: pos.map(p => p.clone()), prev: pos.map(p => p.clone()), ready: false };
  }

  /** world matrix with every ancestor refreshed first (the animation has just moved the bones) */
  private fresh(n: Node | null): Matrix | null {
    if (!n) return null;
    if (!this.stamp.has(n)) { this.fresh(n.parent); (n as TransformNode).computeWorldMatrix?.(true); this.stamp.add(n); }
    return (n as TransformNode).getWorldMatrix();
  }

  private step() {
    const dt = Math.min(1 / 30, Math.max(1 / 240, this.scene.getEngine().getDeltaTime() / 1000 || 1 / 60));
    this.stamp.clear();
    const caps = this.legs.map(l => ({ a: this.fresh(l.a)!.getTranslation(), b: this.fresh(l.b)!.getTranslation(), r: l.r }));
    for (const c of this.chains) {
      const n = c.nodes.length, Wp = this.fresh(c.nodes[0].parent)!;
      for (let i = 0; i < n; i++) { c.rel[i].multiplyToRef(Wp, c.K[i]); c.K[i].getTranslationToRef(c.k[i]); }
      if (c.tip) { const a = c.k[n - 1], b = n > 1 ? c.k[n - 2] : null; c.k[n].copyFrom(b ? a.add(a.subtract(b).normalize().scale(c.len[n])) : a.add(new Vector3(0, -c.len[n], 0))); }
      const N = c.k.length;
      if (!c.ready || Vector3.DistanceSquared(c.p[0], c.k[0]) > 1) { for (let i = 0; i < N; i++) { c.p[i].copyFrom(c.k[i]); c.prev[i].copyFrom(c.k[i]); } c.ready = true; }
      c.p[0].copyFrom(c.k[0]); c.prev[0].copyFrom(c.k[0]);
      for (let i = 1; i < N; i++) {
        const p = c.p[i], f = i / (N - 1);
        // inertia (damped) + gravity
        p.subtractToRef(c.prev[i], tmp.v).scaleInPlace(0.82); c.prev[i].copyFrom(p);
        p.addInPlace(tmp.v).addInPlace(G.scale(dt * dt));
        // back towards the rest shape, bent a third of the way towards hanging straight down: when the body leans
        // (crouch, sneaking, bow) the hem drops instead of sticking out behind like a board; stiff near the waist
        c.k[i].subtractToRef(c.k[i - 1], tmp.w); const segLen = tmp.w.length() || 1;
        tmp.w.scaleInPlace(1 / segLen).scaleInPlace(1 - c.hang).addInPlace(tmp.v.set(0, -c.hang, 0)); tmp.w.normalize().scaleInPlace(segLen);
        const target = c.p[i - 1].add(tmp.w); REF.copyFrom(tmp.w).normalize();
        const s = 1 - Math.pow(1 - (0.55 - 0.3 * f), dt * 60);
        target.subtractToRef(p, tmp.w); p.addInPlace(tmp.w.scaleInPlace(s));
        // owner (dance screenshot): fast hip swings threw the coat panels out flat. A real coat only swings so far:
        // each segment may leave its rest direction by at most ~18° at the waist … ~40° at the hem
        p.subtractToRef(c.p[i - 1], DIR); const dl = DIR.length();
        if (dl > 1e-6) {
          DIR.scaleInPlace(1 / dl); const cos = Math.max(-1, Math.min(1, Vector3.Dot(DIR, REF))), ang = Math.acos(cos), max = 0.31 + 0.39 * f;
          if (ang > max) { const k = (ang - max) / ang; DIR.scaleInPlace(1 - k).addInPlace(REF.scale(k)).normalize(); c.p[i - 1].addToRef(DIR.scaleInPlace(dl), p); }
        }
        // the legs push the cloth away
        for (const cap of caps) {
          const ab = cap.b.subtract(cap.a), t = Math.min(1, Math.max(0, Vector3.Dot(p.subtract(cap.a), ab) / (ab.lengthSquared() || 1)));
          const d = p.subtract(cap.a.add(ab.scale(t))), L = d.length();
          if (L < cap.r && L > 1e-5) p.addInPlace(d.scale((cap.r - L) / L));
        }
        // keep the bone length
        p.subtractToRef(c.p[i - 1], tmp.v); const L = tmp.v.length();
        if (L > 1e-6 && c.len[i] > 1e-6) c.p[i - 1].addToRef(tmp.v.scaleInPlace(c.len[i] / L), p);
        else p.copyFrom(c.k[i]);
      }
      // rebuild the bone transforms: rotate each bone's rest frame so it points at its simulated child
      let parentW = Wp;
      const bones = c.tip ? n : n - 1; // an end bone has no child to point at
      for (let i = 0; i < bones; i++) {
        const from = c.k[i + 1].subtract(c.k[i]), to = c.p[i + 1].subtract(c.p[i]);
        const Wd = new Matrix();
        if (from.lengthSquared() > 1e-10 && to.lengthSquared() > 1e-10) {
          Quaternion.FromUnitVectorsToRef(from.normalize(), to.normalize(), tmp.q);
          Matrix.FromQuaternionToRef(tmp.q, tmp.m);
          // Wd = K · T(−k) · R · T(p)
          Matrix.TranslationToRef(-c.k[i].x, -c.k[i].y, -c.k[i].z, tmp.m2);
          c.K[i].multiplyToRef(tmp.m2, Wd); Wd.multiplyToRef(tmp.m, Wd);
          Matrix.TranslationToRef(c.p[i].x, c.p[i].y, c.p[i].z, tmp.m2); Wd.multiplyToRef(tmp.m2, Wd);
        } else {
          Wd.copyFrom(c.K[i]); Wd.setTranslation(c.p[i]);
        }
        parentW.invertToRef(tmp.inv); Wd.multiplyToRef(tmp.inv, tmp.m);
        tmp.m.decompose(tmp.s, tmp.r, tmp.t);
        const node = c.nodes[i]; node.position.copyFrom(tmp.t);
        if (node.rotationQuaternion) node.rotationQuaternion.copyFrom(tmp.r); else node.rotationQuaternion = tmp.r.clone();
        parentW = Wd;
      }
      // the chain was written: branches anchored on it must see the new pose
      for (const nd of c.nodes) this.stamp.delete(nd);
    }
  }

  dispose() { this.obs?.remove(); this.obs = null; }
}
