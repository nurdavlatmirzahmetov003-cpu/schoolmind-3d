import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getColonyFlatness,
  getTerrainHeight,
  getTerrainNormal,
  MARS_CRATERS,
} from '../../utils/terrain';
import { getTerrainTextures } from '../../utils/proceduralTextures';
import { useColonyStore } from '../../store/useColonyStore';

function pseudoRand(seed: number): number {
  const s = Math.sin(seed * 78.233 + 19.13) * 43758.5453;
  return s - Math.floor(s);
}

export function MarsTerrain() {
  const rockMeshRef = useRef<THREE.InstancedMesh>(null);
  const mesaMeshRef = useRef<THREE.InstancedMesh>(null);
  const pebbleMeshRef = useRef<THREE.InstancedMesh>(null);
  const runwayMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const isDarkOrStorm =
    sunTimeHours < 6.8 || sunTimeHours > 17.6 || weatherMode === 'storm' || weatherMode === 'sunset';

  const textures = useMemo(() => getTerrainTextures(), []);

  // 1. High-detail displaced & stratified vertex-colored Martian terrain
  const terrainGeometry = useMemo(() => {
    const size = 420;
    const segments = 216;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const count = pos.count;
    const colors = new Float32Array(count * 3);

    const colBasin = new THREE.Color('#68433b'); // sintered colony apron
    const colDust = new THREE.Color('#c85f37'); // warm Martian iron-oxide sand
    const colDuneCrest = new THREE.Color('#df7b49'); // wind-bleached ochre ridges
    const colBasalt = new THREE.Color('#5a261b'); // dark basaltic crater floors
    const colPeak = new THREE.Color('#924027'); // stratified canyon wall cliffs
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const flatness = getColonyFlatness(x, z);
      if (flatness < 0.35) {
        tmp.copy(colBasin).lerp(colDust, flatness / 0.35);
      } else if (y < -0.55) {
        tmp.copy(colBasalt).lerp(colDust, Math.max(0.15, 0.45 + y * 0.1));
      } else if (y > 5.5) {
        const strata = Math.sin(y * 1.9) * 0.5 + 0.5;
        tmp.copy(colPeak).lerp(colBasalt, strata * 0.42);
      } else {
        const ripple = Math.sin(x * 0.08 + z * 0.05) * 0.5 + 0.5;
        tmp.copy(colDust).lerp(colDuneCrest, ripple * 0.32);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 2. Sculpted fractured basalt boulder geometry & stratified mesa cliff geometry
  const { rockGeo, mesaGeo } = useMemo(() => {
    const rGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const rPos = rGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const n =
        0.78 +
        0.34 * Math.sin(vx * 3.7 + vy * 2.3) * Math.cos(vz * 4.1 - vx * 1.9);
      rPos.setXYZ(i, vx * n, vy * (vy < 0 ? 0.65 : n * 0.92), vz * n);
    }
    rGeo.computeVertexNormals();

    // Terraced Martian canyon mesa formation
    const mGeo = new THREE.CylinderGeometry(0.52, 1.15, 1.0, 9, 5);
    const mPos = mGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mPos.count; i++) {
      const vx = mPos.getX(i);
      const vy = mPos.getY(i);
      const vz = mPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const step = 1 + 0.14 * Math.sin(vy * 14.0) + 0.18 * Math.cos(ang * 3.0 + vy * 4.0);
      mPos.setXYZ(i, vx * step, vy, vz * step);
    }
    mGeo.computeVertexNormals();

    return { rockGeo: rGeo, mesaGeo: mGeo };
  }, []);

  // 3. Instance matrices for boulders, canyon mesas, and crater-rim scatter
  const { rockMatrices, mesaMatrices, pebbleMatrices } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const rocks: THREE.Matrix4[] = [];
    const mesas: THREE.Matrix4[] = [];
    const pebbles: THREE.Matrix4[] = [];

    for (let i = 0; i < 480; i++) {
      const angle = pseudoRand(i * 1.7) * Math.PI * 2;
      const dist = 47 + pseudoRand(i * 2.9) * 135;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      if (getColonyFlatness(x, z) < 0.45) continue;
      // Keep south rover expedition trail clear for smooth driving
      if (Math.abs(x - z * 0.18) < 8.5 && z > 20 && z < 85) continue;

      const y = getTerrainHeight(x, z);
      getTerrainNormal(x, z, normal);

      dummy.position.set(x, y - 0.12, z);
      dummy.quaternion.setFromUnitVectors(up, normal);
      dummy.rotateY(pseudoRand(i * 5.1) * Math.PI * 2);

      const sx = 0.55 + pseudoRand(i * 3.3) * 2.35;
      const sy = 0.42 + pseudoRand(i * 4.1) * 1.45;
      const sz = 0.55 + pseudoRand(i * 6.7) * 2.1;
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rocks.push(dummy.matrix.clone());
    }

    // Extra ejecta boulders around crater rims
    MARS_CRATERS.forEach((crater, cIdx) => {
      for (let j = 0; j < 14; j++) {
        const seed = cIdx * 100 + j;
        const a = (j / 14) * Math.PI * 2 + pseudoRand(seed) * 0.4;
        const r = crater.radius * (0.95 + pseudoRand(seed * 2.3) * 0.35);
        const x = crater.x + Math.cos(a) * r;
        const z = crater.z + Math.sin(a) * r;
        const y = getTerrainHeight(x, z);
        dummy.position.set(x, y - 0.1, z);
        dummy.rotation.set(pseudoRand(seed) * 0.4, a, pseudoRand(seed * 3.1) * 0.4);
        const s = 0.7 + pseudoRand(seed * 4.7) * 1.6;
        dummy.scale.set(s * 1.2, s * 0.8, s);
        dummy.updateMatrix();
        rocks.push(dummy.matrix.clone());
      }
    });

    // Tall stratified Martian mesas & canyon monoliths along the horizon
    for (let i = 0; i < 56; i++) {
      const angle = (i / 56) * Math.PI * 2 + (pseudoRand(i * 11.3) - 0.5) * 0.12;
      const dist = 102 + pseudoRand(i * 13.7 + 40) * 76;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const y = getTerrainHeight(x, z);

      dummy.position.set(x, y + 2.2, z);
      dummy.rotation.set(
        (pseudoRand(i * 2.2) - 0.5) * 0.12,
        pseudoRand(i * 3.8) * Math.PI * 2,
        (pseudoRand(i * 4.9) - 0.5) * 0.12
      );
      const w = 4.2 + pseudoRand(i * 7.1) * 6.8;
      const h = 7.5 + pseudoRand(i * 8.3) * 16.5;
      dummy.scale.set(w, h, w * (0.72 + pseudoRand(i) * 0.55));
      dummy.updateMatrix();
      mesas.push(dummy.matrix.clone());
    }

    // Fine scattered regolith cobbles near colony perimeter
    for (let i = 0; i < 320; i++) {
      const a = pseudoRand(i * 9.1 + 7) * Math.PI * 2;
      const d = 43.5 + pseudoRand(i * 3.7 + 2) * 48;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d - 2;
      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y + 0.02, z);
      dummy.rotation.set(0, pseudoRand(i) * Math.PI, 0);
      const s = 0.18 + pseudoRand(i * 5.3) * 0.36;
      dummy.scale.set(s * 1.3, s * 0.65, s);
      dummy.updateMatrix();
      pebbles.push(dummy.matrix.clone());
    }

    return { rockMatrices: rocks, mesaMatrices: mesas, pebbleMatrices: pebbles };
  }, []);

  useEffect(() => {
    if (rockMeshRef.current) {
      rockMatrices.forEach((m, idx) => rockMeshRef.current!.setMatrixAt(idx, m));
      rockMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (mesaMeshRef.current) {
      mesaMatrices.forEach((m, idx) => mesaMeshRef.current!.setMatrixAt(idx, m));
      mesaMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (pebbleMeshRef.current) {
      pebbleMatrices.forEach((m, idx) => pebbleMeshRef.current!.setMatrixAt(idx, m));
      pebbleMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [rockMatrices, mesaMatrices, pebbleMatrices]);

  // Expedition trail marker posts leading from Rover Garage toward Jezero South Crater Overlook
  const trailWaypoints = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const t = (idx + 1) / 7;
      const z = 43 + t * 34;
      const x = t * 12;
      const y = getTerrainHeight(x, z);
      return { x, y, z };
    });
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    runwayMatsRef.current.forEach((mat, idx) => {
      if (!mat) return;
      const wave = Math.sin(t * 5.5 - idx * 0.75) > 0.35 ? 2.8 : 0.45;
      mat.emissiveIntensity = wave * (isDarkOrStorm ? 1.35 : 0.85);
    });
  });

  return (
    <group>
      {/* Main Displaced Martian Desert Surface */}
      <mesh geometry={terrainGeometry} receiveShadow>
        <meshStandardMaterial
          map={textures.map}
          bumpMap={textures.bumpMap}
          bumpScale={0.5}
          vertexColors
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>

      {/* Sintered Basalt Central Colony Plaza Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -4]} receiveShadow>
        <circleGeometry args={[43.5, 72]} />
        <meshStandardMaterial color="#232832" roughness={0.84} metalness={0.26} />
      </mesh>

      {/* Concentric Colony Deck Telemetry Rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, -4]}>
        <ringGeometry args={[43.0, 43.45, 96]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={isDarkOrStorm ? 0.58 : 0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
        <ringGeometry args={[15.2, 15.5, 64]} />
        <meshBasicMaterial color="#ff6b2c" transparent opacity={isDarkOrStorm ? 0.48 : 0.25} />
      </mesh>

      {/* Perimeter Colony Floodlight & Sensor Bollards */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.14;
        const r = 43.2;
        const bx = Math.cos(a) * r;
        const bz = Math.sin(a) * r - 4;
        return (
          <group key={i} position={[bx, 0.04, bz]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.18, 0.9, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.95, 0]}>
              <sphereGeometry args={[0.11, 8, 8]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? '#00f0ff' : '#ff6b2c'}
                emissive={i % 2 === 0 ? '#00f0ff' : '#ff6b2c'}
                emissiveIntensity={isDarkOrStorm ? 2.6 : 1.1}
              />
            </mesh>
          </group>
        );
      })}

      {/* Spaceport Approach Sequential Strobe Beacons */}
      {Array.from({ length: 6 }).map((_, idx) => {
        const zPos = 42 + idx * 4.2;
        return (
          <group key={`strobe-${idx}`} position={[42, getTerrainHeight(42, zPos), zPos]}>
            <mesh position={[-3.6, 0.22, 0]}>
              <cylinderGeometry args={[0.12, 0.16, 0.44, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            <mesh position={[3.6, 0.22, 0]}>
              <cylinderGeometry args={[0.12, 0.16, 0.44, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            {[-3.6, 3.6].map((sx, sIdx) => (
              <mesh key={sIdx} position={[sx, 0.48, 0]}>
                <sphereGeometry args={[0.12, 8, 8]} />
                <meshStandardMaterial
                  ref={(el) => {
                    if (el && sIdx === 0) runwayMatsRef.current[idx] = el;
                  }}
                  color="#ff6b2c"
                  emissive="#ff6b2c"
                  emissiveIntensity={1.6}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Rover Expedition Trail Waypoint Beacons leading to Crater Overlook */}
      {trailWaypoints.map((wp, idx) => (
        <group key={`trail-${idx}`} position={[wp.x, wp.y, wp.z]}>
          {[-4.2, 4.2].map((side, sIdx) => (
            <group key={sIdx} position={[side, 0, 0]}>
              <mesh position={[0, 0.38, 0]}>
                <cylinderGeometry args={[0.06, 0.09, 0.76, 6]} />
                <meshStandardMaterial color="#475569" metalness={0.8} />
              </mesh>
              <mesh position={[0, 0.8, 0]}>
                <boxGeometry args={[0.16, 0.14, 0.16]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  emissive="#00f0ff"
                  emissiveIntensity={isDarkOrStorm ? 2.4 : 1.2}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Instanced Fractured Martian Basalt Boulders */}
      <instancedMesh
        ref={rockMeshRef}
        args={[rockGeo, undefined, rockMatrices.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#6e3223" roughness={0.93} metalness={0.06} />
      </instancedMesh>

      {/* Instanced Stratified Martian Canyon Mesas & Monoliths */}
      <instancedMesh
        ref={mesaMeshRef}
        args={[mesaGeo, undefined, mesaMatrices.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#873b26" roughness={0.91} metalness={0.05} />
      </instancedMesh>

      {/* Instanced Perimeter Regolith Cobbles */}
      <instancedMesh
        ref={pebbleMeshRef}
        args={[rockGeo, undefined, pebbleMatrices.length]}
        receiveShadow
      >
        <meshStandardMaterial color="#58271c" roughness={0.95} metalness={0.04} />
      </instancedMesh>
    </group>
  );
}
