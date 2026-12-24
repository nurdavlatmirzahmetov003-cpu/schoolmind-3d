import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../app/store';
import { sim } from '../simulation/engine';
import { Part } from './Part';

const TUBULAR = 24;
const RADIAL = 7;

function createMutableTube(radius: number) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.5, 0),
    new THREE.Vector3(0, 1, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, TUBULAR, radius, RADIAL, false);
  (geo.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  return geo;
}

function updateTubeInPlace(geo: THREE.BufferGeometry, curve: THREE.Curve<THREE.Vector3>, radius: number) {
  const frames = curve.computeFrenetFrames(TUBULAR, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  let idx = 0;
  for (let i = 0; i <= TUBULAR; i++) {
    curve.getPointAt(i / TUBULAR, P);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    for (let j = 0; j <= RADIAL; j++) {
      const v = (j / RADIAL) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();
      nrm.setXYZ(idx, N.x, N.y, N.z);
      pos.setXYZ(idx, P.x + radius * N.x, P.y + radius * N.y, P.z + radius * N.z);
      idx++;
    }
  }
  pos.needsUpdate = true;
  nrm.needsUpdate = true;
  geo.computeBoundingSphere();
}

const BEAD_COUNT = 10;

export function FilamentRoute() {
  const showRoute = useApp((s) => s.filamentRoute);
  const color = useApp((s) => s.color);

  const tubeGeo = useMemo(() => createMutableTube(0.026), []);
  const strandGeo = useMemo(() => createMutableTube(0.013), []);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
      strandGeo.dispose();
    };
  }, [tubeGeo, strandGeo]);

  // Pre-allocated curve points (zero per-frame GC)
  const pts = useMemo(
    () => [
      new THREE.Vector3(-0.62, 3.22, -2.26), // off rear spool rim
      new THREE.Vector3(-0.68, 3.86, -2.06), // rear feed guide
      new THREE.Vector3(-0.52, 4.02, -1.78), // chamber inlet
      new THREE.Vector3(-0.22, 4.18, -0.85), // high bow inside chamber
      new THREE.Vector3(0.15, 4.08, -0.25),  // mid bow
      new THREE.Vector3(0.4, 3.74, -0.5),    // above extruder
    ],
    [],
  );
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts), [pts]);
  const ptfePts = useMemo(() => pts.slice(1), [pts]);
  const ptfeCurve = useMemo(() => new THREE.CatmullRomCurve3(ptfePts), [ptfePts]);

  const beadRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pulseT = useRef(0);
  const lastHead = useRef({ x: 999, z: 999 });
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const hx = sim.headX;
    const hz = sim.headZ;
    if (Math.hypot(hx - lastHead.current.x, hz - lastHead.current.z) > 0.004) {
      lastHead.current = { x: hx, z: hz };
      pts[4].set(hx * 0.45 - 0.05, 4.12, hz * 0.45 - 0.35);
      pts[5].set(hx, 3.72, hz);
      updateTubeInPlace(tubeGeo, ptfeCurve, 0.026);
      updateTubeInPlace(strandGeo, curve, 0.013);
    }

    const activeFlow = showRoute || (sim.phase === 'printing' && sim.running);
    if (activeFlow) {
      const rate = sim.phase === 'printing' && sim.running ? 0.28 : 0.16;
      pulseT.current = (pulseT.current + dt * rate) % 1;
      for (let i = 0; i < BEAD_COUNT; i++) {
        const m = beadRefs.current[i];
        if (!m) continue;
        m.visible = true;
        const u = (pulseT.current + i / BEAD_COUNT) % 1;
        curve.getPointAt(u, tmp);
        m.position.copy(tmp);
      }
    } else {
      for (let i = 0; i < BEAD_COUNT; i++) {
        const m = beadRefs.current[i];
        if (m) m.visible = false;
      }
    }
  });

  return (
    <Part id="ptfe_tube" stage={5} explode={[0, 0.35, -0.95]} anchor={[-0.22, 4.22, -0.85]}>
      {/* Rear filament coupler / buffer block */}
      <mesh position={[-0.6, 3.92, -1.96]} castShadow>
        <boxGeometry args={[0.26, 0.16, 0.16]} />
        <meshStandardMaterial color="#2b3038" roughness={0.45} metalness={0.35} />
      </mesh>

      {/* Translucent PTFE tube */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color="#eef3f7"
          transparent
          opacity={showRoute ? 0.38 : 0.62}
          roughness={0.22}
          metalness={0.05}
          depthWrite={false}
        />
      </mesh>

      {/* Colored filament core inside the route */}
      <mesh geometry={strandGeo}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={showRoute ? 0.55 : 0.15}
          roughness={0.4}
        />
      </mesh>

      {/* Animated directional pulses when Show Filament Route or Printing is active */}
      <group userData={{ skipPart: true }}>
        {Array.from({ length: BEAD_COUNT }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              beadRefs.current[i] = el;
            }}
            visible={false}
          >
            <sphereGeometry args={[0.036, 10, 10]} />
            <meshBasicMaterial color={showRoute ? '#2ee6d6' : color} />
          </mesh>
        ))}
      </group>
    </Part>
  );
}
