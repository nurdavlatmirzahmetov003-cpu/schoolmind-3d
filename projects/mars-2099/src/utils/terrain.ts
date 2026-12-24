import * as THREE from 'three';
import { BUILDINGS } from '../data/colonyData';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Fast deterministic 2D hash & value noise
function hash2(x: number, z: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function noise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (noise2(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

export interface CraterSpec {
  x: number;
  z: number;
  radius: number;
  depth: number;
  rim: number;
  name?: string;
}

export const MARS_CRATERS: CraterSpec[] = [
  { x: 76, z: -34, radius: 19, depth: 3.4, rim: 1.7, name: 'Sagan Basin' },
  { x: -74, z: -26, radius: 17, depth: 2.9, rim: 1.45, name: 'Huygens Hollow' },
  { x: 16, z: 82, radius: 18, depth: 3.0, rim: 1.55, name: 'Jezero South Rim' },
  { x: -58, z: 68, radius: 21, depth: 3.6, rim: 1.8, name: 'Mariner Crater' },
  { x: -12, z: -86, radius: 18, depth: 3.1, rim: 1.5, name: 'Borealis Pit' },
  { x: 72, z: 66, radius: 14, depth: 2.3, rim: 1.2, name: 'Tharsis Bowl' },
];

const FLAT_PADS: Array<{ x: number; z: number; inner: number; outer: number }> = [
  { x: 0, z: -2, inner: 44, outer: 62 },
  { x: 42, z: 24, inner: 18, outer: 28 },
  { x: -36, z: 24, inner: 16, outer: 25 },
  { x: -16, z: -38, inner: 11, outer: 19 },
  { x: 16, z: -38, inner: 12, outer: 20 },
  { x: 0, z: 36, inner: 13.5, outer: 24 },
];

export function getColonyFlatness(x: number, z: number): number {
  let minMask = 1;
  for (const pad of FLAT_PADS) {
    const d = Math.hypot(x - pad.x, z - pad.z);
    const m = smoothstep(pad.inner, pad.outer, d);
    if (m < minMask) minMask = m;
  }
  return minMask;
}

export function getTerrainHeight(x: number, z: number): number {
  const flatMask = getColonyFlatness(x, z);
  if (flatMask <= 0.001) return 0;

  // Rolling wind-swept Martian dunes
  const duneWave =
    Math.sin(x * 0.052 + z * 0.031) * 0.9 +
    Math.cos(x * 0.024 - z * 0.062) * 0.7;

  const baseFbm = fbm(x * 0.017 + 11.3, z * 0.017 - 4.7, 4) * 4.5;
  const microDetail = fbm(x * 0.085, z * 0.085, 2) * 0.48;

  // Impact craters with parabolic bowls and raised ejecta rims
  let craterOffset = 0;
  for (const c of MARS_CRATERS) {
    const dist = Math.hypot(x - c.x, z - c.z);
    if (dist < c.radius * 1.7) {
      const rNorm = dist / c.radius;
      if (rNorm < 1) {
        const bowl = (rNorm * rNorm - 1) * c.depth;
        const rimBoost = Math.pow(rNorm, 3) * c.rim;
        craterOffset += bowl + rimBoost;
      } else {
        const ejecta = Math.exp(-Math.pow((rNorm - 1.0) * 3.0, 2)) * c.rim;
        craterOffset += ejecta;
      }
    }
  }

  // Surrounding stratified Martian canyon wall & towering mesas
  const radial = Math.hypot(x, z);
  const mountainRing = smoothstep(86, 192, radial);
  const ridgeNoise = fbm(x * 0.013 - 7.2, z * 0.013 + 3.9, 4);
  const azimuthPeak = 1 + 0.32 * Math.sin(Math.atan2(z, x) * 5 + 0.8);
  const rawMountain = Math.max(0, (16 + ridgeNoise * 19) * azimuthPeak) * mountainRing;
  // Sedimentary terrace steps characteristic of Martian canyon buttes
  const terraced = rawMountain - Math.sin(rawMountain * 1.25) * 0.52 * mountainRing;

  const rawHeight = Math.max(-4.0, duneWave + baseFbm + microDetail + craterOffset + terraced);
  return rawHeight * flatMask;
}

export function getTerrainNormal(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
  const eps = 0.65;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  out.set(hL - hR, 2 * eps, hD - hU).normalize();
  return out;
}

function pushOutBox(
  nx: number,
  nz: number,
  cx: number,
  cz: number,
  halfX: number,
  halfZ: number,
  radius: number
): { x: number; z: number; hit: boolean } {
  const closestX = Math.max(cx - halfX, Math.min(nx, cx + halfX));
  const closestZ = Math.max(cz - halfZ, Math.min(nz, cz + halfZ));
  const dx = nx - closestX;
  const dz = nz - closestZ;
  const dist = Math.hypot(dx, dz);
  if (dist < radius) {
    if (dist > 0.0001) {
      const push = radius - dist;
      return {
        x: nx + (dx / dist) * push,
        z: nz + (dz / dist) * push,
        hit: true,
      };
    }
    return { x: nx, z: cz + halfZ + radius, hit: true };
  }
  return { x: nx, z: nz, hit: false };
}

// Keep rover & walking explorer out of solid walls while allowing driving straight into the open Rover Garage!
export function resolveWorldCollision(
  x: number,
  z: number,
  entityRadius = 1.6,
  maxWorldRadius = 142
): { x: number; z: number; collided: boolean } {
  let nx = x;
  let nz = z;
  let collided = false;

  for (const b of BUILDINGS) {
    if (b.id === 'garage') {
      // Hollow U-shaped Hangar at [0, 0, 30] so the Rover can drive IN and OUT through the +Z bay gate!
      const walls = [
        { cx: -4.85, cz: 30.0, hx: 0.8, hz: 4.7 }, // Left hangar wall
        { cx: 4.85, cz: 30.0, hx: 0.8, hz: 4.7 },  // Right hangar wall
        { cx: 0.0, cz: 25.8, hx: 5.5, hz: 0.75 },  // Rear hangar bulkhead
      ];
      for (const w of walls) {
        const res = pushOutBox(nx, nz, w.cx, w.cz, w.hx, w.hz, entityRadius);
        if (res.hit) {
          nx = res.x;
          nz = res.z;
          collided = true;
        }
      }
      continue;
    }

    const bx = b.position[0];
    const bz = b.position[2];
    const blockRadius =
      b.id === 'solar'
        ? 12.2
        : b.id === 'launchpad'
          ? 13.8
          : b.footprintRadius - 1.0;

    const dx = nx - bx;
    const dz = nz - bz;
    const dist = Math.hypot(dx, dz);
    const minDist = blockRadius + entityRadius;
    if (dist < minDist) {
      collided = true;
      const push = minDist - dist;
      const angle = dist > 0.001 ? Math.atan2(dz, dx) : 0;
      nx += Math.cos(angle) * push;
      nz += Math.sin(angle) * push;
    }
  }

  // Canyon valley rim boundary
  const r = Math.hypot(nx, nz);
  if (r > maxWorldRadius) {
    collided = true;
    const scale = maxWorldRadius / r;
    nx *= scale;
    nz *= scale;
  }

  return { x: nx, z: nz, collided };
}
