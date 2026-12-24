// Walkability grid sampled from the real physics geometry: used for the map image, AYU's route (A*) and placing things.
// One downward ray per cell finds the floor; one upward ray checks head room. Cells are 1 m.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';

export interface GridArea { x0: number; z0: number; x1: number; z1: number; cell?: number; roofs?: { x0: number; z0: number; x1: number; z1: number; y: number }[] }

export class NavGrid {
  readonly cell: number; readonly w: number; readonly h: number; readonly x0: number; readonly z0: number;
  /** floor height per cell, NaN when nothing walkable */
  readonly floor: Float32Array;
  readonly walk: Uint8Array;
  /** 1 when a thin wall blocks the step from cell k to k+1 (edgeX) or to k+w (edgeZ) */
  readonly edgeX: Uint8Array; readonly edgeZ: Uint8Array;
  private eng: any; private r = new PhysicsRaycastResult();

  constructor(scene: Scene, a: GridArea) {
    this.cell = a.cell ?? 1; this.x0 = a.x0; this.z0 = a.z0;
    this.w = Math.ceil((a.x1 - a.x0) / this.cell); this.h = Math.ceil((a.z1 - a.z0) / this.cell);
    this.floor = new Float32Array(this.w * this.h).fill(NaN); this.walk = new Uint8Array(this.w * this.h);
    const eng = scene.getPhysicsEngine() as any, r = new PhysicsRaycastResult(), from = new Vector3(), to = new Vector3();
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = this.x0 + (i + 0.5) * this.cell, z = this.z0 + (j + 0.5) * this.cell;
      // start below roofs we know about (the garage), otherwise from high above the city
      const roof = a.roofs?.find(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1);
      from.set(x, roof ? roof.y : 60, z); to.set(x, -2, z);
      eng.raycastToRef(from, to, r);
      if (!r.hasHit || r.hitNormalWorld.y < 0.7) continue;
      const y = r.hitPointWorld.y; this.floor[j * this.w + i] = y;
      if (y > 1.2) continue; // rooftops and tall props are not part of the street network
      from.set(x, y + 0.25, z); to.set(x, y + 1.7, z);
      eng.raycastToRef(from, to, r);
      if (!r.hasHit) this.walk[j * this.w + i] = 1;
    }
    // thin walls between cells: a horizontal ray at knee and chest height between neighbouring cell centres
    this.eng = eng; this.edgeX = new Uint8Array(this.w * this.h); this.edgeZ = new Uint8Array(this.w * this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const k = j * this.w + i; if (!this.walk[k]) continue;
      if (i + 1 < this.w && this.walk[k + 1]) this.edgeX[k] = this.blocked(this.center(i, j), this.center(i + 1, j)) ? 1 : 0;
      if (j + 1 < this.h && this.walk[k + this.w]) this.edgeZ[k] = this.blocked(this.center(i, j), this.center(i, j + 1)) ? 1 : 0;
    }
    // erode one cell next to walls so routes keep a little distance from buildings
    const er = this.walk.slice();
    for (let j = 1; j < this.h - 1; j++) for (let i = 1; i < this.w - 1; i++) {
      const k = j * this.w + i; if (!this.walk[k]) continue;
      const nearWall = !this.walk[k - 1] || !this.walk[k + 1] || !this.walk[k - this.w] || !this.walk[k + this.w]
        || this.edgeX[k] || this.edgeX[k - 1] || this.edgeZ[k] || this.edgeZ[k - this.w];
      if (nearWall) er[k] = 2; // walkable but near a wall
    }
    this.walk.set(er);
  }

  /** physics check between two floor points: a body-wide "corridor" of rays (centre and ±0.34 m) at knee, waist
   *  and chest height, so gaps narrower than the player's capsule count as walls. Ignores the player's own capsule. */
  private blocked(a: Vector3, b: Vector3) {
    const d = new Vector3(b.x - a.x, 0, b.z - a.z); const len = d.length() || 1; d.scaleInPlace(1 / len);
    const side = new Vector3(-d.z, 0, d.x);
    for (const h of [0.45, 0.85, 1.3]) for (const s of [0, 0.34, -0.34]) {
      const y = Math.max(a.y, b.y) + h;
      const from = new Vector3(a.x + side.x * s, y, a.z + side.z * s), to = new Vector3(b.x + side.x * s, y, b.z + side.z * s);
      this.eng.raycastToRef(from, to, this.r);
      if (this.r.hasHit && this.r.body?.transformNode?.name !== 'CCTransformNode') return true;
      this.eng.raycastToRef(to, from, this.r); // both directions: one-sided triangles only report hits from their front
      if (this.r.hasHit && this.r.body?.transformNode?.name !== 'CCTransformNode') return true;
    }
    return false;
  }
  /** can the player move from cell k to the neighbour (di, dj)? */
  private passable(i: number, j: number, di: number, dj: number) {
    const k = j * this.w + i;
    const ox = (ii: number, jj: number, d: number) => d > 0 ? !this.edgeX[jj * this.w + ii] : !this.edgeX[jj * this.w + ii - 1];
    const oz = (ii: number, jj: number, d: number) => d > 0 ? !this.edgeZ[jj * this.w + ii] : !this.edgeZ[(jj - 1) * this.w + ii];
    void k;
    if (di && !dj) return ox(i, j, di);
    if (dj && !di) return oz(i, j, dj);
    // diagonal: both L-shaped detours must be open
    return ox(i, j, di) && oz(i + di, j, dj) && oz(i, j, dj) && ox(i, j + dj, di);
  }

  /** is the point on a walkable cell (inside the grid)? */
  isWalkable(x: number, z: number) { const [i, j] = this.toCell(x, z); return i >= 0 && j >= 0 && i < this.w && j < this.h && this.walk[j * this.w + i] > 0; }
  toCell(x: number, z: number): [number, number] { return [Math.floor((x - this.x0) / this.cell), Math.floor((z - this.z0) / this.cell)]; }
  center(i: number, j: number) { const k = j * this.w + i; return new Vector3(this.x0 + (i + 0.5) * this.cell, this.floor[k] || 0, this.z0 + (j + 0.5) * this.cell); }
  ok(i: number, j: number) { return i >= 0 && j >= 0 && i < this.w && j < this.h && this.walk[j * this.w + i] > 0; }

  /** nearest walkable cell to a point (spiral search) */
  nearest(x: number, z: number): [number, number] | null {
    const [ci, cj] = this.toCell(x, z);
    for (let r = 0; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      if (this.ok(ci + di, cj + dj) && this.walk[(cj + dj) * this.w + ci + di] === 1) return [ci + di, cj + dj];
    }
    for (let r = 0; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (this.ok(ci + di, cj + dj)) return [ci + di, cj + dj];
    return null;
  }

  /** A* over the grid (8 neighbours, no corner cutting, cells near walls cost more); returns a smoothed list of points */
  route(from: Vector3, to: Vector3): Vector3[] {
    const s = this.nearest(from.x, from.z), g = this.nearest(to.x, to.z);
    if (!s || !g) return [];
    const W = this.w, N = W * this.h, start = s[1] * W + s[0], goal = g[1] * W + g[0];
    const gs = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap: [number, number][] = []; // [f, k] binary heap
    const push = (f: number, k: number) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const hx = g[0], hz = g[1], H = (k: number) => { const dx = Math.abs(k % W - hx), dz = Math.abs(((k / W) | 0) - hz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    gs[start] = 0; push(H(start), start);
    while (heap.length) {
      const [, k] = pop(); if (k === goal) break; if (closed[k]) continue; closed[k] = 1;
      const i = k % W, j = (k / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (!this.ok(ni, nj)) continue;
        if (di && dj && (!this.ok(i + di, j) || !this.ok(i, j + dj))) continue;
        if (!this.passable(i, j, di, dj)) continue;
        const nk = nj * W + ni;
        if (Math.abs((this.floor[nk] || 0) - (this.floor[k] || 0)) > 0.45) continue;
        const cost = (di && dj ? 1.414 : 1) * (this.walk[nk] === 2 ? 2.5 : 1);
        const ng = gs[k] + cost; if (ng < gs[nk]) { gs[nk] = ng; came[nk] = k; push(ng + H(nk), nk); }
      }
    }
    if (came[goal] < 0 && goal !== start) return [];
    const cells: number[] = []; for (let k = goal; k >= 0; k = came[k]) { cells.push(k); if (k === start) break; }
    cells.reverse();
    // string pulling: keep only the points needed to stay on walkable cells
    const pts = cells.map(k => this.center(k % W, (k / W) | 0));
    const out = [pts[0]]; let a = 0;
    for (let b = 2; b < pts.length; b++) if (!this.clear(pts[a], pts[b])) { out.push(pts[b - 1]); a = b - 1; }
    out.push(pts[pts.length - 1]);
    return out;
  }
  private clear(a: Vector3, b: Vector3) {
    const n = Math.ceil(Vector3.Distance(a, b) / (this.cell * 0.5));
    for (let t = 0; t <= n; t++) { const x = a.x + (b.x - a.x) * t / n, z = a.z + (b.z - a.z) * t / n; const [i, j] = this.toCell(x, z); if (!this.ok(i, j) || this.walk[j * this.w + i] === 2) return false; }
    // body-wide check against the real geometry (thin walls, door frames, narrow gaps)
    return Vector3.Distance(a, b) < 0.01 || !this.blocked(a, b);
  }

  /** Map image: streets, buildings, walls. One pixel per cell (scaled up by CSS). */
  paint(canvas: HTMLCanvasElement) {
    canvas.width = this.w; canvas.height = this.h;
    const c = canvas.getContext('2d')!, img = c.createImageData(this.w, this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      // −Z (the way out of the garage) is up and +X is right, matching the default camera (yaw π)
      const k = j * this.w + i, p = k * 4;
      const y = this.floor[k], wk = this.walk[k];
      let col: [number, number, number, number];
      if (wk === 1) col = [32, 52, 104, 255]; else if (wk === 2) col = [26, 40, 84, 255];
      else if (!Number.isNaN(y) && y > 1.2) col = [78, 52, 140, 255]; else col = [8, 10, 26, 255];
      img.data.set(col, p);
    }
    c.putImageData(img, 0, 0);
  }
  /** world → map pixel (matches paint orientation) */
  mapXY(x: number, z: number): [number, number] { return [(x - this.x0) / this.cell, (z - this.z0) / this.cell]; }
}
