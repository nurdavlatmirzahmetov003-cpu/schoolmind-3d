import { useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingWrapper } from './BuildingWrapper';
import { useColonyStore } from '../../../store/useColonyStore';
import { BUILDINGS } from '../../../data/colonyData';
import { getHullPanelTexture, getParticleSpriteTexture } from '../../../utils/proceduralTextures';
import { roverLivePose } from '../MarsRover';

const greenhouseMeta = BUILDINGS.find((b) => b.id === 'greenhouse')!;

export function GreenhouseDome() {
  const enteredBuildingId = useColonyStore((s) => s.enteredBuildingId);
  const greenhouseIrrigationOn = useColonyStore((s) => s.greenhouseIrrigationOn);
  const airlockDoorOpen = useColonyStore((s) => s.airlockDoorOpen);
  const photoMode = useColonyStore((s) => s.photoMode);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const setActiveInteriorNode = useColonyStore((s) => s.setActiveInteriorNode);
  const activeInteriorNode = useColonyStore((s) => s.activeInteriorNode);

  const isInside = enteredBuildingId === 'greenhouse';
  const isNightOrStorm =
    sunTimeHours < 6.8 || sunTimeHours > 17.6 || weatherMode === 'storm' || weatherMode === 'sunset';

  const sprinklerRef = useRef<THREE.Group>(null);
  const mistRef = useRef<THREE.Points>(null);
  const botanyDroneRef = useRef<THREE.Group>(null);
  const leftDoorRef = useRef<THREE.Mesh>(null);
  const rightDoorRef = useRef<THREE.Mesh>(null);

  const hullTex = useMemo(() => getHullPanelTexture(), []);
  const particleTex = useMemo(() => getParticleSpriteTexture(), []);

  // Mist water droplet particles
  const mistCount = 300;
  const mistPositions = useMemo(() => {
    const arr = new Float32Array(mistCount * 3);
    for (let i = 0; i < mistCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.4 + Math.random() * 6.0;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = 1.1 + Math.random() * 3.8;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    return arr;
  }, []);

  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const state = useColonyStore.getState();

    if (sprinklerRef.current && state.greenhouseIrrigationOn) {
      sprinklerRef.current.rotation.y += dt * 0.8;
    }

    if (botanyDroneRef.current) {
      const a = t * 0.55;
      botanyDroneRef.current.position.set(
        Math.cos(a) * 4.2,
        3.25 + Math.sin(t * 2.4) * 0.18,
        Math.sin(a) * 4.2
      );
      botanyDroneRef.current.rotation.y = -a;
    }

    if (mistRef.current) {
      mistRef.current.visible = state.greenhouseIrrigationOn;
      if (state.greenhouseIrrigationOn) {
        const pos = mistRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        for (let i = 0; i < mistCount; i++) {
          arr[i * 3 + 1] -= dt * 2.25;
          if (arr[i * 3 + 1] < 1.05) {
            arr[i * 3 + 1] = 4.95;
          }
        }
        pos.needsUpdate = true;
      }
    }

    const doorWorldX = greenhouseMeta.position[0];
    const doorWorldZ = greenhouseMeta.position[2] + 10.0;
    const camNear = Math.hypot(camera.position.x - doorWorldX, camera.position.z - doorWorldZ) < 8.5;
    const roverNear =
      Math.hypot(roverLivePose.position.x - doorWorldX, roverLivePose.position.z - doorWorldZ) < 10.0;
    const openTarget = (isInside && airlockDoorOpen) || (!isInside && (camNear || roverNear)) ? 1.45 : 0;

    if (leftDoorRef.current && rightDoorRef.current) {
      leftDoorRef.current.position.x = THREE.MathUtils.lerp(
        leftDoorRef.current.position.x,
        -0.7 - openTarget,
        dt * 5.0
      );
      rightDoorRef.current.position.x = THREE.MathUtils.lerp(
        rightDoorRef.current.position.x,
        0.7 + openTarget,
        dt * 5.0
      );
    }
  });

  const selectInteriorNode = (nodeId: string) => (e: ThreeEvent<MouseEvent>) => {
    if (!isInside || e.delta > 6) return;
    e.stopPropagation();
    const node = greenhouseMeta.interactives?.find((n) => n.id === nodeId) ?? null;
    setActiveInteriorNode(node);
  };

  const plantPods = useMemo(() => {
    const items: Array<{ x: number; z: number; angle: number; scale: number; shade: string }> = [];
    const shades = ['#22c55e', '#16a34a', '#4ade80', '#15803d', '#84cc16', '#10b981'];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const r = 5.1;
      items.push({
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r,
        angle,
        scale: 0.88 + (i % 3) * 0.12,
        shade: shades[i % shades.length],
      });
    }
    return items;
  }, []);

  return (
    <BuildingWrapper id="greenhouse">
      {/* Base Foundation */}
      <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[11.3, 12.1, 0.8, 16]} />
        <meshStandardMaterial map={hullTex} color="#2d3b32" roughness={0.48} metalness={0.62} />
      </mesh>

      {/* Greenhouse Interior Walkway Floor */}
      <mesh position={[0, 0.82, 0]} receiveShadow>
        <cylinderGeometry args={[10.5, 10.5, 0.06, 40]} />
        <meshStandardMaterial color="#1a2921" roughness={0.48} metalness={0.32} />
      </mesh>

      {/* Interconnected Seedling Nursery Sub-Dome on +X */}
      <group position={[12.4, 0, -2.2]}>
        <mesh position={[-2.2, 1.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.25, 1.25, 3.2, 14]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.35, 0]} castShadow>
          <cylinderGeometry args={[3.7, 4.1, 0.7, 14]} />
          <meshStandardMaterial map={hullTex} color="#2a3a30" metalness={0.65} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.7, 0]}>
          <sphereGeometry args={[3.5, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial
            color="#bbf7d0"
            transparent
            opacity={0.32}
            roughness={0.1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Crystal Clear Bio-Dome Shell & Clean Upper-Hemisphere Structural Arches */}
      <mesh position={[0, 0.85, 0]} raycast={isInside ? () => null : undefined}>
        <sphereGeometry args={[10.6, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color="#bbf7d0"
          transparent
          opacity={isInside ? 0.13 : 0.27}
          roughness={0.1}
          metalness={0.05}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {[0, Math.PI / 3, (Math.PI * 2) / 3].map((rot, idx) => (
        <mesh
          key={`gh-arch-${idx}`}
          position={[0, 0.85, 0]}
          rotation={[0, rot, 0]}
          raycast={isInside ? () => null : undefined}
        >
          <torusGeometry args={[10.65, 0.095, 8, 36, Math.PI]} />
          <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}

      {/* ============ EXPLORABLE GREENHOUSE INTERIOR ============ */}
      <pointLight
        position={[0, 7.4, 0]}
        color="#d9f99d"
        intensity={isInside ? 45 : isNightOrStorm ? 30 : 15}
        distance={26}
        decay={1.5}
      />

      {/* Full-Spectrum Grow-Light Halo Ring */}
      <mesh position={[0, 6.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[5.3, 0.15, 10, 48]} />
        <meshStandardMaterial
          color="#a3e635"
          emissive="#84cc16"
          emissiveIntensity={isNightOrStorm || isInside ? 2.5 : 1.35}
        />
      </mesh>

      {/* Autonomous Hovering Botany Pollination Micro-Drone */}
      <group ref={botanyDroneRef} position={[4.2, 3.25, 0]}>
        <mesh>
          <sphereGeometry args={[0.24, 12, 12]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.38, 0.03, 8, 24]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={2.2} />
        </mesh>
      </group>

      {/* Central Spirulina Photobioreactor & Irrigation Hub (Interactive #1) */}
      <group onClick={selectInteriorNode('gh-irrigation')}>
        <mesh position={[0, 1.35, 0]} castShadow>
          <cylinderGeometry args={[1.55, 1.8, 1.0, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.9, 0]}>
          <cylinderGeometry args={[0.58, 0.58, 2.4, 20]} />
          <meshStandardMaterial
            color="#22c55e"
            emissive="#10b981"
            emissiveIntensity={1.8}
            transparent
            opacity={0.86}
          />
        </mesh>

        {/* Rotating Automated Mist Sprinkler Arms */}
        <group ref={sprinklerRef} position={[0, 5.0, 0]}>
          <mesh>
            <boxGeometry args={[11.6, 0.12, 0.16]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[11.6, 0.12, 0.16]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
          </mesh>
          {[-5, -2.5, 2.5, 5].map((pos, i) => (
            <mesh key={i} position={[pos, -0.1, 0]}>
              <cylinderGeometry args={[0.06, 0.09, 0.18, 8]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#38bdf8"
                emissiveIntensity={greenhouseIrrigationOn ? 2.4 : 0.2}
              />
            </mesh>
          ))}
        </group>

        {/* Falling Mist Droplets */}
        <points ref={mistRef}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[mistPositions, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={particleTex}
            size={0.28}
            color="#a5f3fc"
            transparent
            opacity={0.74}
            depthWrite={false}
          />
        </points>

        {isInside && !photoMode && (
          <Html position={[0, 3.4, 0]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = greenhouseMeta.interactives?.find((n) => n.id === 'gh-irrigation') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'gh-irrigation'
                  ? 'bg-emerald-400 text-slate-950 font-bold border-emerald-300'
                  : 'hud-panel text-emerald-300 border-emerald-400/50 hover:bg-emerald-500/20'
              }`}
            >
              ● MIST IRRIGATION RIG
            </button>
          </Html>
        )}
      </group>

      {/* Radial Hydroponic Crop Planters & Multi-Tier Plant Towers (Interactive #2) */}
      <group onClick={selectInteriorNode('gh-crop-matrix')}>
        {plantPods.map((pod, idx) => (
          <group
            key={idx}
            position={[pod.x, 0.85, pod.z]}
            rotation={[0, -pod.angle, 0]}
            scale={pod.scale}
          >
            <mesh position={[0, 0.4, 0]} castShadow>
              <boxGeometry args={[2.35, 0.8, 3.25]} />
              <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.82, 0]}>
              <boxGeometry args={[2.05, 0.1, 2.95]} />
              <meshStandardMaterial color="#3f2b1d" roughness={0.9} />
            </mesh>
            {[-0.9, 0, 0.9].map((pz, pIdx) => (
              <group key={pIdx} position={[0, 1.15, pz]}>
                <mesh position={[-0.36, 0.12, 0]} castShadow>
                  <dodecahedronGeometry args={[0.5, 1]} />
                  <meshStandardMaterial color={pod.shade} roughness={0.72} />
                </mesh>
                <mesh position={[0.36, 0.28, 0.1]} castShadow>
                  <dodecahedronGeometry args={[0.58, 1]} />
                  <meshStandardMaterial color="#16a34a" roughness={0.7} />
                </mesh>
                <mesh position={[0, 0.62, -0.05]} castShadow>
                  <coneGeometry args={[0.35, 0.85, 7]} />
                  <meshStandardMaterial color="#4ade80" roughness={0.65} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 2.35, 0]}>
              <boxGeometry args={[0.15, 0.08, 3.05]} />
              <meshStandardMaterial
                color="#e879f9"
                emissive="#c084fc"
                emissiveIntensity={activeInteriorNode?.id === 'gh-crop-matrix' ? 2.8 : 1.6}
              />
            </mesh>
          </group>
        ))}

        {isInside && !photoMode && (
          <Html position={[-4.8, 3.1, -2.5]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = greenhouseMeta.interactives?.find((n) => n.id === 'gh-crop-matrix') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'gh-crop-matrix'
                  ? 'bg-emerald-400 text-slate-950 font-bold border-emerald-300'
                  : 'hud-panel text-emerald-300 border-emerald-400/50 hover:bg-emerald-500/20'
              }`}
            >
              ● HYDROPONIC TOWERS
            </button>
          </Html>
        )}
      </group>

      {/* Greenhouse Airlock Door (Interactive #3) */}
      <group position={[0, 0.85, 10.0]} onClick={selectInteriorNode('gh-airlock')}>
        <mesh position={[-2.0, 1.55, 0]} castShadow>
          <boxGeometry args={[0.92, 3.1, 1.25]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[2.0, 1.55, 0]} castShadow>
          <boxGeometry args={[0.92, 3.1, 1.25]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 3.25, 0]} castShadow>
          <boxGeometry args={[4.95, 0.68, 1.3]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.95, -0.68]}>
          <boxGeometry args={[2.8, 0.12, 0.06]} />
          <meshStandardMaterial
            color={airlockDoorOpen ? '#22c55e' : '#ff6b2c'}
            emissive={airlockDoorOpen ? '#22c55e' : '#ff6b2c'}
            emissiveIntensity={2.2}
          />
        </mesh>
        <mesh ref={leftDoorRef} position={[-0.7, 1.45, 0]} castShadow>
          <boxGeometry args={[1.4, 2.8, 0.28]} />
          <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.32} />
        </mesh>
        <mesh ref={rightDoorRef} position={[0.7, 1.45, 0]} castShadow>
          <boxGeometry args={[1.4, 2.8, 0.28]} />
          <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.32} />
        </mesh>

        {isInside && !photoMode && (
          <Html position={[0, 2.4, -0.5]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = greenhouseMeta.interactives?.find((n) => n.id === 'gh-airlock') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'gh-airlock'
                  ? 'bg-orange-400 text-slate-950 font-bold border-orange-300'
                  : 'hud-panel text-orange-300 border-orange-400/50 hover:bg-orange-500/20'
              }`}
            >
              ● BIOSPHERE AIRLOCK
            </button>
          </Html>
        )}
      </group>
    </BuildingWrapper>
  );
}
