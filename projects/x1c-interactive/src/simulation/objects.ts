/**
 * Demo print objects and a tiny educational "slicer".
 *
 * Each object is described by a cross-section profile that depends on height.
 * We sample that profile at every *visual* layer and build:
 *   - merged solid slab geometry (drawRange reveals layers progressively)
 *   - a shell-with-holes geometry + infill line segments (cutaway view)
 *   - per-layer nozzle paths (perimeters + infill zig-zag) for the toolhead
 *
 * Units: profiles are authored in millimetres; output geometry uses scene
 * units (1 unit = 100 mm).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { L } from '../data/i18n';

export type ObjectId = 'cube' | 'boat' | 'stand' | 'nameplate';
type Pt = [number, number]; // x, z in mm
type Poly = Pt[];

export interface ObjectDef {
  id: ObjectId;
  name: L;
  desc: L;
  heightMM: (text: string) => number;
  /** demo seconds at 0.2 mm layers and speed ×1 */
  baseSeconds: number;
  /** illustrative real-world minutes at 0.2 mm, 15 % infill, PLA */
  estMinutes: (text: string) => number;
  profile: (hMM: number, text: string) => Poly[];
}

/* ------------------------------ helpers ------------------------------ */
const rect = (x0: number, z0: number, x1: number, z1: number): Poly => [
  [x0, z0], [x1, z0], [x1, z1], [x0, z1],
];

const roundedRect = (cx: number, cz: number, w: number, d: number, r: number, seg = 4): Poly => {
  const pts: Poly = [];
  const corners: [number, number, number][] = [
    [cx + w / 2 - r, cz - d / 2 + r, -Math.PI / 2],
    [cx + w / 2 - r, cz + d / 2 - r, 0],
    [cx - w / 2 + r, cz + d / 2 - r, Math.PI / 2],
    [cx - w / 2 + r, cz - d / 2 + r, Math.PI],
  ];
  for (const [x, z, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
    }
  }
  return pts;
};

const circle = (cx: number, cz: number, r: number, seg = 18): Poly =>
  Array.from({ length: seg }, (_, i) => {
    const a = (i / seg) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r] as Pt;
  });

/* ----------------------------- pixel font ---------------------------- */
const FONT: Record<string, string> = {
  A: '.###.#...######...##...#', B: '####.#...#####.#...#####.', C: '.#####....#....#.....####',
  D: '####.#...##...##...#####.', E: '######....####.#....#####', F: '######....####.#....#....',
  G: '.#####....#..###...#.###.', H: '#...##...#######...##...#', I: '#####..#....#....#..#####',
  J: '..###...#....#.#..#..##..', K: '#...##..#.###..#..#.#...#', L: '#....#....#....#....#####',
  M: '#...###.###.#.##...##...#', N: '#...###..##.#.##..###...#', O: '.###.#...##...##...#.###.',
  P: '####.#...#####.#....#....', Q: '.###.#...##.#.##..#..##.#', R: '####.#...#####.#..#.#...#',
  S: '.#####.....###.....#####.', T: '#####..#....#....#....#..', U: '#...##...##...##...#.###.',
  V: '#...##...##...#.#.#...#..', W: '#...##...##.#.###.###...#', X: '#...#.#.#...#...#.#.#...#',
  Y: '#...#.#.#...#....#....#..', Z: '#####...#...#...#...#####', '0': '.###.#..###.#.###..#.###.',
  '1': '..#...##....#....#...###.', '2': '####.....#.###.#....#####', '3': '####.....#.###.....#####.',
  '4': '#..#.#..#.#####...#....#.', '5': '######....####.....#####.', '6': '.###.#....####.#...#.###.',
  '7': '#####...#...#...#....#...', '8': '.###.#...#.###.#...#.###.', '9': '.###.#...#.####....#.###.',
  '-': '...........###...........', ' ': '.........................',
};
FONT.A = '.###.' + '#...#' + '#####' + '#...#' + '#...#';

const CYR: Record<string, string> = {
  А: 'A', Ә: 'A', Б: 'B', В: 'V', Г: 'G', Ғ: 'G', Д: 'D', Е: 'E', Ё: 'E', Ж: 'J', З: 'Z', И: 'I', Й: 'I',
  К: 'K', Қ: 'Q', Л: 'L', М: 'M', Н: 'N', Ң: 'N', О: 'O', Ө: 'O', П: 'P', Р: 'R', С: 'S', Т: 'T', У: 'U',
  Ұ: 'U', Ү: 'U', Ф: 'F', Х: 'H', Һ: 'H', Ц: 'C', Ч: 'C', Ш: 'S', Щ: 'S', Ы: 'Y', І: 'I', Э: 'E', Ю: 'U', Я: 'A',
};

export const normalizeText = (raw: string) => {
  const up = raw.toUpperCase();
  let out = '';
  for (const ch of up) {
    const c = CYR[ch] ?? ch;
    if (FONT[c]) out += c;
  }
  out = out.replace(/\s+/g, ' ').trim().slice(0, 10);
  return out.length ? out : 'X1C';
};

const PX = 3; // mm per pixel
const GLYPH = PX * 5;
const GAP = PX;
const plateWidth = (text: string) => Math.max(70, normalizeText(text).length * (GLYPH + GAP) - GAP + 24);

const letterRects = (text: string): Poly[] => {
  const t = normalizeText(text);
  const total = t.length * (GLYPH + GAP) - GAP;
  const polys: Poly[] = [];
  [...t].forEach((ch, i) => {
    const g = FONT[ch];
    const x0 = -total / 2 + i * (GLYPH + GAP);
    for (let r = 0; r < 5; r++) {
      let c = 0;
      while (c < 5) {
        if (g[r * 5 + c] === '#') {
          let e = c;
          while (e + 1 < 5 && g[r * 5 + e + 1] === '#') e++;
          const z0 = (r - 2.5) * PX;
          polys.push(rect(x0 + c * PX, z0, x0 + (e + 1) * PX, z0 + PX));
          c = e + 1;
        } else c++;
      }
    }
  });
  return polys;
};

/* ------------------------------ objects ------------------------------ */
const boatHull = (h: number): Poly => {
  const k = Math.min(1, h / 20);
  const L = 62 + 26 * Math.pow(k, 0.55);
  const hw = 12 + 9 * Math.pow(k, 0.6);
  const N = 14;
  const top: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const f = s < 0.55 ? 0.86 + 0.14 * Math.sin((s / 0.55) * Math.PI * 0.5) : Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.55) / 0.45, 2)));
    top.push([-L / 2 + s * L, hw * f]);
  }
  const bottom = top.slice(1, -1).reverse().map(([x, z]) => [x, -z] as Pt);
  return [...top, ...bottom];
};

export const OBJECTS: ObjectDef[] = [
  {
    id: 'cube',
    name: { kk: 'Калибрлеу кубы', ru: 'Калибровочный куб', en: 'Calibration cube' },
    desc: { kk: '50 мм · дәлдікті тексеруге', ru: '50 мм · проверка точности', en: '50 mm · checks accuracy' },
    heightMM: () => 50,
    baseSeconds: 34,
    estMinutes: () => 95,
    profile: (h) => {
      const c = h < 1.2 ? 24.4 : 25;
      return [rect(-c, -c, c, c)];
    },
  },
  {
    id: 'boat',
    name: { kk: 'Кішкентай қайық', ru: 'Маленькая лодка', en: 'Small boat' },
    desc: { kk: '88 мм · асып тұрған бөліктер', ru: '88 мм · нависания', en: '88 mm · overhang test' },
    heightMM: () => 48,
    baseSeconds: 42,
    estMinutes: () => 80,
    profile: (h) => {
      if (h < 21) return [boatHull(h)];
      if (h < 36) return [roundedRect(-8, 0, 30, 24, 3)];
      if (h < 39) return [roundedRect(-8, 0, 36, 30, 3)];
      return [circle(-14, 0, 5)];
    },
  },
  {
    id: 'stand',
    name: { kk: 'Телефон тұғыры', ru: 'Подставка для телефона', en: 'Phone stand' },
    desc: { kk: '90 мм · көлбеу қабырға', ru: '90 мм · наклонная стенка', en: '90 mm · angled back' },
    heightMM: () => 80,
    baseSeconds: 48,
    estMinutes: () => 140,
    profile: (h) => {
      if (h < 6) return [roundedRect(0, 0, 90, 74, 6)];
      const zc = 6 - (h - 6) * 0.4;
      const polys: Poly[] = [rect(-40, zc - 4.5, 40, zc + 4.5)];
      if (h < 20) polys.push(rect(-40, 24, 40, 33));
      if (h < 52) {
        const back = zc - 4.5;
        if (back - -34 > 2) {
          polys.push(rect(-30, -34, -22, back));
          polys.push(rect(22, -34, 30, back));
        }
      }
      return polys;
    },
  },
  {
    id: 'nameplate',
    name: { kk: 'Атау табличкасы', ru: 'Именная табличка', en: 'Custom nameplate' },
    desc: { kk: 'Өз мәтініңізді жазыңыз', ru: 'Введите свой текст', en: 'Type your own text' },
    heightMM: () => 9,
    baseSeconds: 30,
    estMinutes: (t) => 25 + normalizeText(t).length * 4,
    profile: (h, text) => {
      const w = plateWidth(text);
      const d = 32;
      if (h < 4.5) return [roundedRect(0, 0, w, d, 5)];
      const polys = letterRects(text);
      if (h < 6.5) {
        const b = 2.4;
        polys.push(rect(-w / 2 + 2, -d / 2 + 2, w / 2 - 2, -d / 2 + 2 + b));
        polys.push(rect(-w / 2 + 2, d / 2 - 2 - b, w / 2 - 2, d / 2 - 2));
        polys.push(rect(-w / 2 + 2, -d / 2 + 2 + b, -w / 2 + 2 + b, d / 2 - 2 - b));
        polys.push(rect(w / 2 - 2 - b, -d / 2 + 2 + b, w / 2 - 2, d / 2 - 2 - b));
      }
      return polys;
    },
  },
];

export const OBJECT_MAP = Object.fromEntries(OBJECTS.map((o) => [o.id, o])) as Record<ObjectId, ObjectDef>;

/* --------------------------- slicing / geometry ---------------------- */
export interface Segment {
  ax: number; az: number; bx: number; bz: number;
  len: number; start: number; extrude: boolean;
}

export interface LayerPath {
  segments: Segment[];
  total: number;
  y: number; // top of slab (units)
}

export interface BuiltJob {
  key: string;
  objectId: ObjectId;
  heightUnits: number;
  totalLayers: number;
  visualCount: number;
  slabH: number;
  solid: THREE.BufferGeometry;
  solidOffsets: number[];
  shell: THREE.BufferGeometry;
  shellOffsets: number[];
  infill: THREE.BufferGeometry;
  infillOffsets: number[];
  getPath: (i: number) => LayerPath;
  baseSeconds: number;
  estMinutes: number;
  footprint: number; // max radius in units
  dispose: () => void;
}

const bbox = (p: Poly) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of p) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  return { x0, x1, z0, z1, w: x1 - x0, d: z1 - z0, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
};

const inset = (p: Poly, wall: number): Poly | null => {
  const b = bbox(p);
  if (b.w < wall * 4 || b.d < wall * 4) return null;
  const sx = (b.w - 2 * wall) / b.w;
  const sz = (b.d - 2 * wall) / b.d;
  return p.map(([x, z]) => [b.cx + (x - b.cx) * sx, b.cz + (z - b.cz) * sz]);
};

const polyArea = (polys: Poly[]) =>
  polys.reduce((acc, p) => {
    let a = 0;
    for (let i = 0; i < p.length; i++) {
      const [x0, z0] = p[i];
      const [x1, z1] = p[(i + 1) % p.length];
      a += x0 * z1 - x1 * z0;
    }
    return acc + Math.abs(a) / 2;
  }, 0);

/** Scanline infill clipped to polygons (even-odd). Returns segments in mm. */
const scanInfill = (polys: Poly[], spacing: number, angle: number): [Pt, Pt][] => {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const rot = (p: Pt): Pt => [p[0] * ca + p[1] * sa, -p[0] * sa + p[1] * ca];
  const unrot = (p: Pt): Pt => [p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca];
  const rp = polys.map((p) => p.map(rot));
  let zmin = Infinity, zmax = -Infinity;
  rp.forEach((p) => p.forEach(([, z]) => { zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }));
  const out: [Pt, Pt][] = [];
  let flip = false;
  for (let z = zmin + spacing / 2; z < zmax; z += spacing) {
    const xs: number[] = [];
    for (const p of rp) {
      for (let i = 0; i < p.length; i++) {
        const [x0, z0] = p[i];
        const [x1, z1] = p[(i + 1) % p.length];
        if ((z0 <= z && z1 > z) || (z1 <= z && z0 > z)) {
          xs.push(x0 + ((z - z0) / (z1 - z0)) * (x1 - x0));
        }
      }
    }
    xs.sort((a, b) => a - b);
    const row: [Pt, Pt][] = [];
    for (let i = 0; i + 1 < xs.length; i += 2) {
      row.push([unrot([xs[i], z]), unrot([xs[i + 1], z])]);
    }
    if (flip) row.reverse().forEach((s) => out.push([s[1], s[0]]));
    else row.forEach((s) => out.push(s));
    flip = !flip;
  }
  return out;
};

const toShape = (p: Poly, hole?: Poly | null) => {
  const s = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x / 100, -z / 100)));
  if (hole) s.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x / 100, -z / 100))));
  return s;
};

const extrudeSlab = (shapes: THREE.Shape[], y0: number, h: number, bevel: boolean) => {
  const bt = bevel ? h * 0.22 : 0;
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth: h - 2 * bt,
    bevelEnabled: bevel,
    bevelThickness: bt,
    bevelSize: bt,
    bevelOffset: -bt,
    bevelSegments: 1,
    curveSegments: 4,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bt, 0);
  g.deleteAttribute('uv');
  return g;
};

export interface JobParams {
  objectId: ObjectId;
  layerHeight: number;
  infill: number;
  text: string;
  maxVisual: number;
}

export const buildJob = ({ objectId, layerHeight, infill, text, maxVisual }: JobParams): BuiltJob => {
  const def = OBJECT_MAP[objectId];
  const H = def.heightMM(text);
  const totalLayers = Math.max(1, Math.round(H / layerHeight));
  const visualCount = Math.min(totalLayers, maxVisual);
  const slabMM = H / visualCount;
  const slabH = slabMM / 100;
  const wall = 2.4;
  const spacing = Math.max(1.6, (100 / Math.max(5, infill)) * 1.15);

  const profiles: Poly[][] = [];
  for (let i = 0; i < visualCount; i++) profiles.push(def.profile((i + 0.5) * slabMM, text));
  const areas = profiles.map(polyArea);
  const isSolid = (i: number) =>
    i < 2 || i >= visualCount - 2 || (i + 1 < visualCount && areas[i + 1] < areas[i] * 0.92) || (i > 0 && areas[i - 1] < areas[i] * 0.92);

  const solidParts: THREE.BufferGeometry[] = [];
  const shellParts: THREE.BufferGeometry[] = [];
  const solidOffsets = [0];
  const shellOffsets = [0];
  const infillPos: number[] = [];
  const infillOffsets = [0];
  const manyPolys = profiles.some((p) => p.length > 12);

  for (let i = 0; i < visualCount; i++) {
    const polys = profiles[i];
    const y0 = i * slabH;
    const solid = extrudeSlab(polys.map((p) => toShape(p)), y0, slabH, !manyPolys);
    solidParts.push(solid);
    solidOffsets.push(solidOffsets[i] + solid.attributes.position.count);

    const solidLayer = isSolid(i);
    const shellShapes = polys.map((p) => toShape(p, solidLayer ? null : inset(p, wall)));
    const shell = extrudeSlab(shellShapes, y0, slabH, false);
    shellParts.push(shell);
    shellOffsets.push(shellOffsets[i] + shell.attributes.position.count);

    if (!solidLayer) {
      const inner = polys.map((p) => inset(p, wall)).filter(Boolean) as Poly[];
      const segs = scanInfill(inner, spacing, i % 2 ? -Math.PI / 4 : Math.PI / 4);
      const ym = y0 + slabH * 0.5;
      for (const [a, b] of segs) infillPos.push(a[0] / 100, ym, a[1] / 100, b[0] / 100, ym, b[1] / 100);
    }
    infillOffsets.push(infillPos.length / 3);
  }

  const solid = mergeGeometries(solidParts, false)!;
  const shell = mergeGeometries(shellParts, false)!;
  solidParts.forEach((g) => g.dispose());
  shellParts.forEach((g) => g.dispose());
  const infillGeo = new THREE.BufferGeometry();
  infillGeo.setAttribute('position', new THREE.Float32BufferAttribute(infillPos.length ? infillPos : [0, 0, 0, 0, 0, 0], 3));

  let footprint = 0;
  profiles.forEach((ps) => ps.forEach((p) => p.forEach(([x, z]) => (footprint = Math.max(footprint, Math.hypot(x, z) / 100)))));

  const pathCache = new Map<number, LayerPath>();
  const getPath = (i: number): LayerPath => {
    const idx = Math.max(0, Math.min(visualCount - 1, i));
    const cached = pathCache.get(idx);
    if (cached) return cached;
    const polys = profiles[idx];
    const pts: { x: number; z: number; e: boolean }[] = [];
    const push = (x: number, z: number, e: boolean) => pts.push({ x: x / 100, z: z / 100, e });
    for (const p of polys) {
      push(p[0][0], p[0][1], false);
      for (let k = 1; k <= p.length; k++) push(p[k % p.length][0], p[k % p.length][1], true);
    }
    const inner = polys.map((p) => inset(p, wall) ?? p);
    const fill = scanInfill(inner, isSolid(idx) ? 2.2 : spacing, idx % 2 ? -Math.PI / 4 : Math.PI / 4);
    for (const [a, b] of fill) {
      push(a[0], a[1], false);
      push(b[0], b[1], true);
    }
    const segments: Segment[] = [];
    let total = 0;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-6) continue;
      segments.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, len, start: total, extrude: b.e });
      total += len;
    }
    const lp = { segments, total: Math.max(total, 1e-6), y: (idx + 1) * slabH };
    pathCache.set(idx, lp);
    return lp;
  };

  return {
    key: `${objectId}|${layerHeight}|${infill}|${normalizeText(text)}|${maxVisual}`,
    objectId,
    heightUnits: H / 100,
    totalLayers,
    visualCount,
    slabH,
    solid,
    solidOffsets,
    shell,
    shellOffsets,
    infill: infillGeo,
    infillOffsets,
    getPath,
    baseSeconds: def.baseSeconds,
    estMinutes: def.estMinutes(text),
    footprint,
    dispose: () => {
      solid.dispose();
      shell.dispose();
      infillGeo.dispose();
    },
  };
};

/** Position along a layer path at fraction f (0..1). */
export const samplePath = (lp: LayerPath, f: number) => {
  const d = Math.max(0, Math.min(1, f)) * lp.total;
  const segs = lp.segments;
  if (!segs.length) return { x: 0, z: 0, index: 0, extrude: false, t: 0 };
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segs[mid].start <= d) lo = mid;
    else hi = mid - 1;
  }
  const s = segs[lo];
  const t = Math.max(0, Math.min(1, (d - s.start) / s.len));
  return { x: s.ax + (s.bx - s.ax) * t, z: s.az + (s.bz - s.az) * t, index: lo, extrude: s.extrude, t };
};
