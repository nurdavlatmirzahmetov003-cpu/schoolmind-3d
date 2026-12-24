import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PATHWAY_SEGMENTS } from '../../data/colonyData';
import { useColonyStore } from '../../store/useColonyStore';
import { getHullPanelTexture } from '../../utils/proceduralTextures';

export function ColonyPathways() {
  const pulseMaterials = useRef<THREE.MeshStandardMaterial[]>([]);
  const energyPacketRefs = useRef<THREE.Mesh[]>([]);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const hullTex = useMemo(() => getHullPanelTexture(), []);

  const isDarkOrStorm =
    sunTimeHours < 6.8 || sunTimeHours > 17.6 || weatherMode === 'storm' || weatherMode === 'sunset';

  const segments = useMemo(() => {
    return PATHWAY_SEGMENTS.map((seg, idx) => {
      const start = new THREE.Vector3(seg.from[0], 0, seg.from[1]);
      const end = new THREE.Vector3(seg.to[0], 0, seg.to[1]);
      const dir = new THREE.Vector3().subVectors(end, start);
      const length = dir.length();
      const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
      const angle = Math.atan2(dir.x, dir.z);

      const ribCount = seg.pressurized ? Math.max(3, Math.floor(length / 4.0)) : 0;
      const ribs = Array.from({ length: ribCount }, (_, rIdx) => {
        const t = (rIdx + 1) / (ribCount + 1);
        return (t - 0.5) * length;
      });

      const beaconCount = Math.max(4, Math.floor(length / 3.0));
      const beacons = Array.from({ length: beaconCount }, (_, bIdx) => {
        const t = (bIdx + 0.5) / beaconCount;
        return (t - 0.5) * length;
      });

      return {
        idx,
        pressurized: Boolean(seg.pressurized),
        length,
        mid,
        angle,
        ribs,
        beacons,
      };
    });
  }, []);

  // Auxiliary interconnected transparent sub-domes (Med-Bay Node & Cryo-Storage Node)
  const auxSubDomes = useMemo(
    () => [
      { pos: [-17.5, 0, -7.6] as [number, number, number], radius: 4.1, tint: '#9ae6ff', ring: '#00f0ff' },
      { pos: [17.5, 0, -7.6] as [number, number, number], radius: 4.1, tint: '#bbf7d0', ring: '#22c55e' },
      { pos: [0, 0, -22.5] as [number, number, number], radius: 4.6, tint: '#bae6fd', ring: '#38bdf8' },
    ],
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const nightBoost = isDarkOrStorm ? 1.6 : 0.95;

    pulseMaterials.current.forEach((mat, i) => {
      if (!mat) return;
      const wave = 0.65 + 0.35 * Math.sin(t * 3.0 - i * 0.45);
      mat.emissiveIntensity = (1.15 + wave * 1.15) * nightBoost;
    });

    // Traveling cyan energy pulses inside pressurized tunnels & surface walkways
    energyPacketRefs.current.forEach((pkt, idx) => {
      const seg = segments[idx];
      if (!pkt || !seg) return;
      const cycle = ((t * 0.38 + idx * 0.23) % 1) - 0.5;
      pkt.position.z = cycle * (seg.length - 4);
    });
  });

  return (
    <group>
      {/* Interconnected Auxiliary Transparent Sub-Dome Nodes along Pressurized Corridors */}
      {auxSubDomes.map((dome, i) => (
        <group key={`subdome-${i}`} position={dome.pos}>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[dome.radius + 0.35, dome.radius + 0.75, 0.7, 16]} />
            <meshStandardMaterial map={hullTex} color="#2d3a4b" metalness={0.7} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <sphereGeometry args={[dome.radius, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial
              color={dome.tint}
              transparent
              opacity={0.3}
              roughness={0.12}
              metalness={0.08}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {/* Exterior Titanium Meridian Arches */}
          {[0, Math.PI / 3, (Math.PI * 2) / 3].map((rot, rIdx) => (
            <mesh key={rIdx} position={[0, 0.7, 0]} rotation={[0, rot, 0]}>
              <torusGeometry args={[dome.radius + 0.04, 0.07, 8, 28, Math.PI]} />
              <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.32} />
            </mesh>
          ))}
          {/* Interior Sub-Dome Core Pillar & Glow */}
          <mesh position={[0, 1.5, 0]}>
            <cylinderGeometry args={[0.45, 0.6, 1.6, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.75, 0]}>
            <ringGeometry args={[dome.radius * 0.55, dome.radius * 0.65, 32]} />
            <meshStandardMaterial
              color={dome.ring}
              emissive={dome.ring}
              emissiveIntensity={isDarkOrStorm ? 2.4 : 1.3}
            />
          </mesh>
        </group>
      ))}

      {/* Pressurized Corridors & Illuminated Surface Pathways */}
      {segments.map((seg) => (
        <group
          key={seg.idx}
          position={[seg.mid.x, 0, seg.mid.z]}
          rotation={[0, seg.angle, 0]}
        >
          {seg.pressurized ? (
            <>
              {/* Corridor Base Deck */}
              <mesh position={[0, 0.22, 0]} receiveShadow castShadow>
                <boxGeometry args={[3.5, 0.44, seg.length]} />
                <meshStandardMaterial color="#1e293b" roughness={0.58} metalness={0.55} />
              </mesh>

              {/* Glowing Interior Floor Strip */}
              <mesh position={[0, 0.46, 0]}>
                <boxGeometry args={[0.85, 0.04, Math.max(1, seg.length - 2)]} />
                <meshStandardMaterial
                  ref={(el) => {
                    if (el) pulseMaterials.current[seg.idx] = el;
                  }}
                  color="#00f0ff"
                  emissive="#00f0ff"
                  emissiveIntensity={1.7}
                />
              </mesh>

              {/* Traveling Energy Conduit Pulse */}
              <mesh
                ref={(el) => {
                  if (el) energyPacketRefs.current[seg.idx] = el;
                }}
                position={[0, 0.5, 0]}
              >
                <boxGeometry args={[1.15, 0.06, 1.8]} />
                <meshBasicMaterial color="#e0faff" />
              </mesh>

              {/* Transparent Pressurized Glass Arch */}
              <mesh position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry
                  args={[1.6, 1.6, seg.length, 16, 1, true, Math.PI / 2, Math.PI]}
                />
                <meshPhysicalMaterial
                  color="#9ae6ff"
                  transparent
                  opacity={0.28}
                  roughness={0.12}
                  metalness={0.1}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>

              {/* Structural Titanium Ribs */}
              {seg.ribs.map((rz, rIdx) => (
                <mesh key={rIdx} position={[0, 0.44, rz]}>
                  <torusGeometry args={[1.64, 0.08, 8, 22, Math.PI]} />
                  <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.82} />
                </mesh>
              ))}
            </>
          ) : (
            <>
              {/* Illuminated Surface Transit Walkway */}
              <mesh position={[0, 0.06, 0]} receiveShadow>
                <boxGeometry args={[3.4, 0.1, seg.length]} />
                <meshStandardMaterial color="#1e2430" roughness={0.84} metalness={0.26} />
              </mesh>

              {/* Dual Neon Guide Rails */}
              <mesh position={[-1.52, 0.12, 0]}>
                <boxGeometry args={[0.13, 0.04, seg.length]} />
                <meshStandardMaterial
                  color="#00f0ff"
                  emissive="#00f0ff"
                  emissiveIntensity={isDarkOrStorm ? 2.4 : 1.1}
                />
              </mesh>
              <mesh position={[1.52, 0.12, 0]}>
                <boxGeometry args={[0.13, 0.04, seg.length]} />
                <meshStandardMaterial
                  color="#ff6b2c"
                  emissive="#ff6b2c"
                  emissiveIntensity={isDarkOrStorm ? 2.2 : 1.0}
                />
              </mesh>

              {/* Traveling Guidance Light Runner */}
              <mesh
                ref={(el) => {
                  if (el) energyPacketRefs.current[seg.idx] = el;
                }}
                position={[0, 0.135, 0]}
              >
                <boxGeometry args={[0.9, 0.04, 1.4]} />
                <meshBasicMaterial color="#7dd3fc" />
              </mesh>

              {/* Directional Beacon Pucks */}
              {seg.beacons.map((bz, bIdx) => (
                <mesh key={bIdx} position={[0, 0.12, bz]}>
                  <boxGeometry args={[0.7, 0.03, 0.28]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      if (el && bIdx === 0) pulseMaterials.current[seg.idx] = el;
                    }}
                    color="#38bdf8"
                    emissive="#00f0ff"
                    emissiveIntensity={isDarkOrStorm ? 2.2 : 1.2}
                  />
                </mesh>
              ))}
            </>
          )}
        </group>
      ))}
    </group>
  );
}
