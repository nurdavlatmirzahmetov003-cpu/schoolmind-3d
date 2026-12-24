// v55 · the city race of the shared world: the route is built from the game's own street map (NavGrid A*), the server
// judges the passes; here: glowing rings at the checkpoints (the next one gold, a light beam to find it from afar).
import type { Scene } from '@babylonjs/core/scene';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { NavGrid } from '../world/navgrid';
import { useWorld } from './worldStore';

/** a loop of ~8 checkpoints 35–55 m apart along real streets, starting near `from` */
export function buildRoute(grid: NavGrid, from: Vector3, count = 8): [number, number][] {
  const rnd = (() => { let s = (Date.now() % 100000) + 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const pts: Vector3[] = [from.clone()];
  let at = from.clone();
  for (let leg = 0; leg < 6 && pts.length < 400; leg++) {
    let best: Vector3[] | null = null;
    for (let tries = 0; tries < 12 && !best; tries++) {
      const a = rnd() * Math.PI * 2, d = 60 + rnd() * 50, c = grid.nearest(at.x + Math.sin(a) * d, at.z + Math.cos(a) * d); if (!c) continue;
      const goal = grid.center(c[0], c[1]), path = grid.route(at, goal);
      if (path.length > 1 && Vector3.Distance(path[path.length - 1], goal) < 3) best = path;
    }
    if (!best) break;
    pts.push(...best.slice(1)); at = best[best.length - 1];
  }
  // sample the polyline every ~45 m
  const out: [number, number][] = []; let acc = 0;
  for (let i = 1; i < pts.length && out.length < count; i++) {
    const a = pts[i - 1], b = pts[i], seg = Vector3.Distance(a, b);
    let t = 45 - acc;
    while (t <= seg && out.length < count) { const p = Vector3.Lerp(a, b, t / seg); out.push([Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]); t += 45; }
    acc = (acc + seg) % 45;
  }
  return out;
}

/** draws the rings of the current race and keeps them in step with the store */
export class RaceRings {
  private rings: { ring: Mesh; beam: Mesh }[] = []; private unsub: () => void; private mats: Record<string, StandardMaterial>;
  constructor(private scene: Scene, private grid: NavGrid | null) {
    const mk = (n: string, c: string, a: number) => { const m = new StandardMaterial(n, scene); m.emissiveColor = Color3.FromHexString(c); m.diffuseColor = Color3.Black(); m.disableLighting = true; m.alpha = a; m.backFaceCulling = false; return m; };
    this.mats = { next: mk('raceNext', '#ffc94f', 0.95), later: mk('raceLater', '#7fe6ff', 0.55), beamNext: mk('raceBeamN', '#ffc94f', 0.22), beamLater: mk('raceBeamL', '#7fe6ff', 0.08) };
    let lastCps: unknown = null, lastNext = -1;
    this.unsub = useWorld.subscribe(s => {
      const cps = s.race?.cps ?? null;
      if (cps !== lastCps) { lastCps = cps; this.build(cps); lastNext = -1; }
      const next = s.race?.next ?? -1; if (next !== lastNext) { lastNext = next; this.paint(next); }
    });
    const s = useWorld.getState(); if (s.race) { this.build(s.race.cps); this.paint(s.race.next); lastCps = s.race.cps; lastNext = s.race.next; }
  }
  private floorAt(x: number, z: number) { const c = this.grid?.nearest(x, z); return c && this.grid ? this.grid.center(c[0], c[1]).y : 0.3; }
  private build(cps: [number, number][] | null) {
    for (const r of this.rings) { r.ring.dispose(); r.beam.dispose(); } this.rings = [];
    if (!cps) return;
    cps.forEach(([x, z], i) => {
      const y = this.floorAt(x, z);
      const ring = MeshBuilder.CreateTorus('raceRing' + i, { diameter: 5, thickness: 0.35, tessellation: 48 }, this.scene);
      ring.position.set(x, y + 2.6, z); ring.rotation.x = Math.PI / 2; ring.isPickable = false; // stood up, the runner goes through it
      // face along the route
      const n = cps[i + 1] ?? cps[i - 1]; if (n) ring.rotation.y = Math.atan2(n[0] - x, n[1] - z) + (cps[i + 1] ? 0 : Math.PI);
      const beam = MeshBuilder.CreateCylinder('raceBeam' + i, { diameter: 1.2, height: 60, tessellation: 12 }, this.scene); beam.position.set(x, y + 30, z); beam.isPickable = false;
      this.rings.push({ ring, beam });
    });
  }
  private paint(next: number) {
    this.rings.forEach((r, i) => {
      const done = i < next, isNext = i === next;
      r.ring.setEnabled(!done); r.beam.setEnabled(!done && (isNext || i === next + 1));
      r.ring.material = isNext ? this.mats.next : this.mats.later; r.beam.material = isNext ? this.mats.beamNext : this.mats.beamLater;
      r.ring.scaling.setAll(isNext ? 1.15 : 0.9);
    });
  }
  dispose() { this.unsub(); this.build(null); for (const m of Object.values(this.mats)) m.dispose(); }
}
