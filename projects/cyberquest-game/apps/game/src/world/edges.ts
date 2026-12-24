// City completion (milestone M4): the supplied city never ends in empty space.
// Data comes from tools/pipeline/city-edges.mjs (public/data/city-edges.json):
// - filler towers around the city and in its empty lots (one merged mesh, windows that light up at night, neon rims),
// - ground outside the city, continued streets with lane marks,
// - the playable outline: invisible walls on it, energy barriers «ЖАБЫҚ АЙМАҚ» where a street leaves the city and
//   railings along open sidewalks,
// - the Alatau range on the horizon (south, +Z) with lower hills around.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { TOWER_PLAZAS } from './towers';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';

interface EdgeData {
  outline: [number, number][];
  openings: { a: [number, number]; b: [number, number]; n: [number, number]; width: number }[];
  corridors: { a: [number, number]; b: [number, number]; n: [number, number] }[];
  extra: ['x' | 'z', number, number][];
  region: { x0: number; z0: number; x1: number; z1: number };
  towers: [number, number, number, number, number, number, number][];
}

export interface CityEdges {
  /** 0 = day … 1 = night: windows, neon, barrier glow */
  setNight(k: number): void;
  /** t = scene time in seconds */
  update(t: number): void;
  meshes: Mesh[];
}

/** facade tints per style: concrete, blue glass, warm stone, dark glass, teal, violet */
const STYLE = ['#8b93a3', '#5a7fb0', '#a8957e', '#3c4658', '#4f9a9a', '#7a68a8'].map(h => Color3.FromHexString(h));
const NEON = ['#22d3ee', '#f472b6', '#a78bfa', '#fbbf24', '#34d399', '#60a5fa'].map(h => Color3.FromHexString(h));
const WIN_W = 3, WIN_H = 3.6, TILE = 8; // metres per window, windows per texture tile

let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** facade texture (grey, tinted by vertex colours) + lit-window texture for the emissive channel */
function facadeTextures(scene: Scene) {
  const S = 512, c = S / TILE;
  const dif = new DynamicTexture('facadeDif', S, scene, true), emi = new DynamicTexture('facadeEmi', S, scene, true);
  const d = dif.getContext() as CanvasRenderingContext2D, e = emi.getContext() as CanvasRenderingContext2D;
  d.fillStyle = '#b4b8c0'; d.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  for (let k = 0; k < 900; k++) { const v = 150 + rnd() * 50 | 0; d.fillStyle = `rgba(${v},${v},${v + 6},0.35)`; d.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 2 + rnd() * 6); } // weathering
  for (let j = 0; j < TILE; j++) {
    d.fillStyle = '#8d929c'; d.fillRect(0, j * c + c - 9, S, 5); // floor slab line
    const floorLit = rnd() < 0.15;
    for (let i = 0; i < TILE; i++) {
      const x = i * c + 12, y = j * c + 14, w = c - 24, h = c - 30;
      const g = d.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#2c3a52'); g.addColorStop(1, '#141a26');
      d.fillStyle = g; d.fillRect(x, y, w, h);
      d.fillStyle = '#5c6474'; d.fillRect(x - 2, y + h, w + 4, 3); // sill
      const lit = floorLit || rnd() < 0.42;
      if (lit) {
        const warm = rnd() < 0.7, k = 0.75 + rnd() * 0.25;
        e.fillStyle = warm ? `rgba(255,${200 + rnd() * 30 | 0},${130 + rnd() * 50 | 0},${k})` : `rgba(${150 + rnd() * 40 | 0},${210 + rnd() * 30 | 0},255,${k})`;
        e.fillRect(x, y, w, h);
        if (rnd() < 0.4) { e.fillStyle = 'rgba(0,0,0,0.55)'; e.fillRect(x + rnd() * w * 0.6, y, w * 0.35, h); } // curtain / person
      }
    }
  }
  dif.update(); emi.update();
  for (const t of [dif, emi]) { t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; }
  return { dif, emi };
}

class Builder {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
  quad(p: number[][], n: number[], uv: number[][], c: Color3, a = 1) {
    const b = this.pos.length / 3;
    for (let k = 0; k < 4; k++) { this.pos.push(...p[k]); this.nrm.push(...n); this.uv.push(...uv[k]); this.col.push(c.r, c.g, c.b, a); }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  /** axis-aligned box walls + roof; facade UVs in window units so windows keep their size on every tower */
  box(cx: number, cz: number, w: number, d: number, y0: number, y1: number, c: Color3, uo: number, roof: Color3) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const v0 = y0 / (WIN_H * TILE), v1 = y1 / (WIN_H * TILE), U = (m: number) => uo + m / (WIN_W * TILE);
    // faces (right-handed, counter-clockwise seen from outside)
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[U(0), v0], [U(w), v0], [U(w), v1], [U(0), v1]], c);
    this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [[U(0), v0], [U(w), v0], [U(w), v1], [U(0), v1]], c);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [[U(0), v0], [U(d), v0], [U(d), v1], [U(0), v1]], c);
    this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [[U(0), v0], [U(d), v0], [U(d), v1], [U(0), v1]], c);
    const r = 0.004; // roof samples a wall pixel of the texture (no windows)
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[r, r], [r, r], [r, r], [r, r]], roof);
  }
  mesh(name: string, scene: Scene) {
    const m = new Mesh(name, scene), v = new VertexData();
    v.positions = this.pos; v.normals = this.nrm; v.uvs = this.uv; v.colors = this.col; v.indices = this.idx; v.applyToMesh(m);
    return m;
  }
}

export async function buildCityEdges(scene: Scene): Promise<CityEdges> {
  const data: EdgeData = await (await fetch('data/city-edges.json')).json();
  // lots that now carry signal towers 1–2 (plazas) get no filler tower and no lot collider
  data.towers = data.towers.filter(([cx, cz, , , , , inCity]) => !inCity || !TOWER_PLAZAS.some(([px, pz]) => Math.hypot(px - cx, pz - cz) < 3));
  const meshes: Mesh[] = [];
  const { dif, emi } = facadeTextures(scene);

  // ---------- towers ----------
  const tb = new Builder(), rims = new Builder();
  for (const [cx, cz, w, d, h, style, inCity] of data.towers) {
    const tint = STYLE[style].scale(0.85 + rnd() * 0.3), roof = tint.scale(0.45), uo = Math.floor(rnd() * TILE) / TILE;
    tb.box(cx, cz, w, d, -0.5, h, tint, uo, roof);
    let topY = h, tw = w, td = d;
    if (h > 38 && rnd() < 0.45) { // setback crown
      tw = w * (0.55 + rnd() * 0.25); td = d * (0.55 + rnd() * 0.25); topY = h + h * (0.12 + rnd() * 0.25);
      tb.box(cx, cz, tw, td, h, topY, tint.scale(0.92), uo + 0.5, roof);
    }
    if (h > 120) tb.box(cx, cz, 0.6, 0.6, topY, topY + 18 + rnd() * 20, Color3.Gray(), 0, Color3.Gray()); // mast
    if (!inCity && rnd() < 0.55) { // neon rim around the roof line
      const n = NEON[Math.floor(rnd() * NEON.length)], t = 0.35, y = topY - 0.6;
      rims.box(cx, cz + td / 2, tw + t, t, y, y + t, n, 0, n); rims.box(cx, cz - td / 2, tw + t, t, y, y + t, n, 0, n);
      rims.box(cx + tw / 2, cz, t, td, y, y + t, n, 0, n); rims.box(cx - tw / 2, cz, t, td, y, y + t, n, 0, n);
    }
  }
  const towers = tb.mesh('fillerTowers', scene);
  const tm = new StandardMaterial('fillerTowers', scene);
  tm.diffuseTexture = dif; tm.emissiveTexture = emi; tm.useEmissiveAsIllumination = true; tm.emissiveColor = Color3.Black(); // lit windows add on top instead of being multiplied by the dark glass tm.specularColor = new Color3(0.08, 0.08, 0.1); tm.maxSimultaneousLights = 2;
  towers.material = tm; towers.isPickable = false; towers.freezeWorldMatrix(); meshes.push(towers);
  const rimMesh = rims.mesh('fillerNeon', scene), rm = new StandardMaterial('fillerNeon', scene);
  rm.disableLighting = true; rm.emissiveColor = Color3.White(); rm.diffuseColor = Color3.Black(); // vertex colours tint the emissive rimMesh.material = rm; rimMesh.isPickable = false; rimMesh.freezeWorldMatrix(); meshes.push(rimMesh);
  // empty lots inside the playable area get colliders
  for (const [cx, cz, w, d, h, , inCity] of data.towers) {
    if (!inCity) continue;
    const b = MeshBuilder.CreateBox('lotCollider', { width: w, depth: d, height: h }, scene); b.position.set(cx, h / 2 - 0.5, cz); b.isVisible = false; b.isPickable = false;
    new PhysicsAggregate(b, PhysicsShapeType.BOX, { mass: 0 }, scene); b.freezeWorldMatrix();
  }

  // ---------- ground outside the city + lane marks on the continued streets ----------
  const R = data.region, [ox0, oz0, ox1, oz1] = [-89, -44, 89, 137];
  const gb = new Builder(), asphalt = new Color3(0.16, 0.17, 0.2);
  const rect = (x0: number, z0: number, x1: number, z1: number, c: Color3, y = -0.06) => gb.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], [[x0 / 8, z1 / 8], [x1 / 8, z1 / 8], [x1 / 8, z0 / 8], [x0 / 8, z0 / 8]], c);
  rect(R.x0 - 300, R.z0 - 300, R.x1 + 300, oz0, asphalt); rect(R.x0 - 300, oz1, R.x1 + 300, R.z1 + 300, asphalt);
  rect(R.x0 - 300, oz0, ox0, oz1, asphalt); rect(ox1, oz0, R.x1 + 300, oz1, asphalt);
  rect(-26, 46, ox0, oz1, asphalt); rect(26, 46, ox1, oz1, asphalt); rect(-11, 115, -26, oz1, asphalt); rect(13.5, 115, 26, oz1, asphalt); rect(-11, 137, 13.5, oz1, asphalt);
  const mark = new Color3(0.75, 0.72, 0.55);
  for (const c of data.corridors) { // dashed centre line along each continued street
    const mx = (c.a[0] + c.b[0]) / 2, mz = (c.a[1] + c.b[1]) / 2;
    for (let s = 3; s < 330; s += 7) {
      const x = mx + c.n[0] * s, z = mz + c.n[1] * s, hx = c.n[0] ? 1.6 : 0.09, hz = c.n[1] ? 1.6 : 0.09;
      rect(x - hx, z - hz, x + hx, z + hz, mark, -0.04);
    }
  }
  const ground = gb.mesh('outerGround', scene), gm = new StandardMaterial('outerGround', scene);
  const gt = new DynamicTexture('groundTex', 256, scene, true), g = gt.getContext() as CanvasRenderingContext2D;
  g.fillStyle = '#7d7f86'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2200; k++) { const v = 90 + rnd() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
  gt.update(); gt.wrapU = gt.wrapV = Texture.WRAP_ADDRESSMODE;
  gm.diffuseTexture = gt; gm.specularColor = new Color3(0.12, 0.12, 0.14); gm.specularPower = 24; gm.maxSimultaneousLights = 2;
  gm.backFaceCulling = false; ground.material = gm; ground.isPickable = false; ground.receiveShadows = false; ground.freezeWorldMatrix(); meshes.push(ground);

  // ---------- playable outline: invisible walls ----------
  const O = data.outline;
  for (let i = 0; i < O.length; i++) {
    const [ax, az] = O[i], [bx, bz] = O[(i + 1) % O.length], len = Math.hypot(bx - ax, bz - az); if (len < 0.1) continue;
    const dx = (bx - ax) / len, dz = (bz - az) / len, nx = dz, nz = -dx; // outline is clockwise in x/z → (dz, −dx) points outward
    const wall = MeshBuilder.CreateBox('edgeWall', { width: len + 1, height: 40, depth: 1 }, scene);
    wall.position.set((ax + bx) / 2 + nx * 0.5, 19, (az + bz) / 2 + nz * 0.5); wall.rotation.y = Math.atan2(dx, dz) + Math.PI / 2;
    wall.isVisible = false; wall.isPickable = false;
    new PhysicsAggregate(wall, PhysicsShapeType.BOX, { mass: 0, friction: 0 }, scene); wall.freezeWorldMatrix();
  }

  // ---------- energy barriers on streets that leave the city, railings on open sidewalks ----------
  const fieldTex = new DynamicTexture('fieldTex', { width: 1024, height: 128 }, scene, true), f = fieldTex.getContext() as CanvasRenderingContext2D;
  f.fillStyle = '#000'; f.fillRect(0, 0, 1024, 128);
  for (let k = -2; k < 24; k++) { f.fillStyle = 'rgba(255,45,85,0.55)'; f.beginPath(); f.moveTo(k * 48, 128); f.lineTo(k * 48 + 24, 128); f.lineTo(k * 48 + 56, 0); f.lineTo(k * 48 + 32, 0); f.fill(); }
  f.fillStyle = 'rgba(0,0,0,0.75)'; f.fillRect(0, 40, 1024, 48);
  f.font = 'bold 34px Segoe UI, Arial, sans-serif'; f.fillStyle = '#ffd1dc'; f.textAlign = 'center'; f.fillText('ЖАБЫҚ АЙМАҚ · СЕНІМ ТОРАБЫ ҚАЙТА ҚОСЫЛУДА', 512, 76);
  fieldTex.update(); fieldTex.wrapU = Texture.WRAP_ADDRESSMODE; fieldTex.hasAlpha = false; fieldTex.uScale = -1; // readable from inside the city
  const fm = new StandardMaterial('energyField', scene); fm.disableLighting = true; fm.emissiveTexture = fieldTex; fm.opacityTexture = null; fm.alpha = 0.55; fm.backFaceCulling = false; fm.diffuseColor = Color3.Black();
  const pm = new StandardMaterial('barrierPylon', scene); pm.diffuseColor = Color3.White(); pm.specularColor = new Color3(0.3, 0.3, 0.35);
  const lm = new StandardMaterial('barrierLamp', scene); lm.disableLighting = true; lm.diffuseColor = Color3.Black(); lm.emissiveColor = Color3.White();
  const rail = new Builder(), railC = new Color3(0.32, 0.34, 0.4), pylons = new Builder(), lamps = new Builder(), pylonC = new Color3(0.12, 0.13, 0.16), lampC = Color3.FromHexString('#ff2d55');
  const fields: Mesh[] = [];
  for (const o of data.openings) {
    const [ax, az] = o.a, [bx, bz] = o.b, len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, rot = Math.atan2(dx, dz) + Math.PI / 2;
    const ix = -o.n[0] * 0.15, iz = -o.n[1] * 0.15; // just inside the outline
    if (o.width <= 16) {
      const field = MeshBuilder.CreatePlane('energyField', { width: len, height: 3.4 }, scene);
      field.position.set((ax + bx) / 2 + ix, 1.7, (az + bz) / 2 + iz); field.rotation.y = rot; field.material = fm; field.isPickable = false;
      fields.push(field);
      for (const [px, pz] of [[ax, az], [bx, bz]]) { pylons.box(px + ix, pz + iz, 0.45, 0.45, 0, 3.8, pylonC, 0, pylonC); lamps.box(px + ix, pz + iz, 0.5, 0.5, 3.76, 3.94, lampC, 0, lampC); }
      field.freezeWorldMatrix(); meshes.push(field);
    } else {
      // railing: posts every 2.5 m and two rails
      const hx = -o.n[0] * 0.2, hz = -o.n[1] * 0.2;
      for (let s = 0; s <= len; s += 2.5) { const x = ax + dx * s + hx, z = az + dz * s + hz; rail.box(x, z, 0.08, 0.08, 0, 1.1, railC, 0, railC); }
      for (const y of [0.55, 1.05]) { const cx = (ax + bx) / 2 + hx, cz = (az + bz) / 2 + hz; rail.box(cx, cz, Math.abs(dx) * len + 0.06, Math.abs(dz) * len + 0.06, y, y + 0.06, railC, 0, railC); }
    }
  }
  for (const [bld, mat, name] of [[pylons, pm, 'barrierPylons'], [lamps, lm, 'barrierLamps']] as const) if (bld.pos.length) { const m = bld.mesh(name, scene); m.material = mat; m.isPickable = false; m.freezeWorldMatrix(); meshes.push(m); }
  if (rail.pos.length) { const r = rail.mesh('edgeRailing', scene), m = new StandardMaterial('edgeRailing', scene); m.diffuseColor = Color3.White(); m.specularColor = new Color3(0.5, 0.5, 0.55); r.material = m; r.isPickable = false; r.freezeWorldMatrix(); meshes.push(r); }

  // ---------- Alatau on the horizon ----------
  const mb = new Builder(), RAD = 560, SEG = 180, cz0 = 40;
  const peak = (a: number) => { // a: angle, 0 = +Z (south)
    const south = Math.max(0, Math.cos(a)), ridge = Math.sin(a * 7.3) * 0.5 + Math.sin(a * 17.1 + 1.3) * 0.3 + Math.sin(a * 41.7 + 0.4) * 0.15;
    return 30 + south * south * (210 + ridge * 70) + (1 - south) * (15 + ridge * 12);
  };
  const snow = new Color3(0.86, 0.9, 0.98), rock = new Color3(0.2, 0.24, 0.33), base = new Color3(0.1, 0.12, 0.18);
  for (let k = 0; k < SEG; k++) {
    const a0 = (k / SEG) * Math.PI * 2, a1 = ((k + 1) / SEG) * Math.PI * 2;
    const p0 = [Math.sin(a0) * RAD, cz0 + Math.cos(a0) * RAD], p1 = [Math.sin(a1) * RAD, cz0 + Math.cos(a1) * RAD], h0 = peak(a0), h1 = peak(a1);
    const b = mb.pos.length / 3, mid0 = h0 * 0.62, mid1 = h1 * 0.62, n = [-Math.sin(a0), 0, -Math.cos(a0)];
    const top0 = h0 > 150 ? snow : rock, top1 = h1 > 150 ? snow : rock;
    for (const [p, y, c] of [[p0, -5, base], [p1, -5, base], [p1, mid1, rock], [p0, mid0, rock], [p1, h1, top1], [p0, h0, top0]] as const) { mb.pos.push(p[0], y, p[1]); mb.nrm.push(...n); mb.uv.push(0, 0); mb.col.push(c.r, c.g, c.b, 1); }
    mb.idx.push(b, b + 2, b + 1, b, b + 3, b + 2, b + 3, b + 4, b + 2, b + 3, b + 5, b + 4);
  }
  const mountains = mb.mesh('alatau', scene), mm = new StandardMaterial('alatau', scene);
  mm.disableLighting = true; mm.diffuseColor = Color3.Black(); mm.emissiveColor = Color3.White(); mm.fogEnabled = false; mm.backFaceCulling = false;
  mountains.material = mm; mountains.isPickable = false; mountains.freezeWorldMatrix(); meshes.push(mountains);

  return {
    meshes,
    setNight(k: number) {
      emi.level = 0.04 + k * 0.85;
      rm.emissiveColor = Color3.White().scale(0.35 + k * 0.85);
      // mountains: bright snow by day, dark silhouettes with a moonlit rim at night
      mm.emissiveColor = Color3.Lerp(new Color3(0.95, 0.97, 1), new Color3(0.32, 0.36, 0.5), k);
      fm.alpha = 0.35 + k * 0.3;
    },
    update(t: number) { (fm.emissiveTexture as Texture).uOffset = (t * 0.08) % 1; },
  };
}
