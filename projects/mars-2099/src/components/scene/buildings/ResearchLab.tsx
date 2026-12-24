import { useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingWrapper } from './BuildingWrapper';
import { useColonyStore } from '../../../store/useColonyStore';
import { BUILDINGS } from '../../../data/colonyData';
import { getHullPanelTexture, getLabScreenTexture } from '../../../utils/proceduralTextures';
import { roverLivePose } from '../MarsRover';

const labMeta = BUILDINGS.find((b) => b.id === 'lab')!;

export function ResearchLab() {
  const enteredBuildingId = useColonyStore((s) => s.enteredBuildingId);
  const labLaserScanning = useColonyStore((s) => s.labLaserScanning);
  const airlockDoorOpen = useColonyStore((s) => s.airlockDoorOpen);
  const photoMode = useColonyStore((s) => s.photoMode);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const setActiveInteriorNode = useColonyStore((s) => s.setActiveInteriorNode);
  const activeInteriorNode = useColonyStore((s) => s.activeInteriorNode);

  const isInside = enteredBuildingId === 'lab';
  const isNightOrStorm =
    sunTimeHours < 6.8 || sunTimeHours > 17.6 || weatherMode === 'storm' || weatherMode === 'sunset';

  const coreRefs = useRef<THREE.Mesh[]>([]);
  const armRef = useRef<THREE.Group>(null);
  const helixRef = useRef<THREE.Group>(null);
  const laserRef = useRef<THREE.Mesh>(null);
  const leftDoorRef = useRef<THREE.Mesh>(null);
  const rightDoorRef = useRef<THREE.Mesh>(null);

  const hullTex = useMemo(() => getHullPanelTexture(), []);
  const labScreenTex = useMemo(() => getLabScreenTexture(), []);

  // 3D DNA / Biosignature Helix nodes
  const helixRungs = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const a = (idx / 12) * Math.PI * 2.5;
      const y = (idx - 5.5) * 0.14;
      return {
        y,
        x1: Math.cos(a) * 0.38,
        z1: Math.sin(a) * 0.38,
        x2: Math.cos(a + Math.PI) * 0.38,
        z2: Math.sin(a + Math.PI) * 0.38,
        rot: -a,
      };
    });
  }, []);

  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    coreRefs.current.forEach((m, idx) => {
      if (!m) return;
      m.rotation.y = t * (0.65 + idx * 0.16);
      m.position.y = 1.85 + Math.sin(t * 2.1 + idx) * 0.14;
    });

    if (armRef.current) {
      armRef.current.rotation.y = Math.sin(t * 0.9) * 0.72;
    }

    if (helixRef.current) {
      helixRef.current.rotation.y = t * 0.85;
    }

    if (laserRef.current) {
      laserRef.current.position.y = 1.85 + Math.sin(t * 3.6) * 0.62;
      laserRef.current.visible = labLaserScanning;
    }

    const doorWorldX = labMeta.position[0];
    const doorWorldZ = labMeta.position[2] + 9.2;
    const camNear = Math.hypot(camera.position.x - doorWorldX, camera.position.z - doorWorldZ) < 8.5;
    const roverNear =
      Math.hypot(roverLivePose.position.x - doorWorldX, roverLivePose.position.z - doorWorldZ) < 10.0;
    const openTarget = (isInside && airlockDoorOpen) || (!isInside && (camNear || roverNear)) ? 1.4 : 0;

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
    const node = labMeta.interactives?.find((n) => n.id === nodeId) ?? null;
    setActiveInteriorNode(node);
  };

  return (
    <BuildingWrapper id="lab">
      {/* Lab Foundation Plinth */}
      <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[10.5, 11.3, 0.8, 16]} />
        <meshStandardMaterial map={hullTex} color="#334155" roughness={0.46} metalness={0.68} />
      </mesh>

      {/* Cleanroom Polished Deck */}
      <mesh position={[0, 0.82, 0]} receiveShadow>
        <cylinderGeometry args={[9.7, 9.7, 0.06, 40]} />
        <meshStandardMaterial color="#152336" roughness={0.28} metalness={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.86, 0]}>
        <ringGeometry args={[5.8, 6.02, 48]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={isNightOrStorm || isInside ? 2.1 : 1.1}
        />
      </mesh>

      {/* Interconnected Cleanroom Cryo-Annex Sub-Dome on -X */}
      <group position={[-11.8, 0, -2.5]}>
        <mesh position={[2.2, 1.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.25, 1.25, 3.2, 14]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.35, 0]} castShadow>
          <cylinderGeometry args={[3.6, 4.0, 0.7, 14]} />
          <meshStandardMaterial map={hullTex} color="#2c3a4e" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.7, 0]}>
          <sphereGeometry args={[3.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial
            color="#bae6fd"
            transparent
            opacity={0.32}
            roughness={0.1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* External Liquid Nitrogen Cryo Storage Tanks */}
      {[-9.8, -8.2].map((tx, idx) => (
        <group key={idx} position={[tx, 0, 4.2 + idx * 2.8]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <capsuleGeometry args={[0.95, 2.4, 8, 16]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.28} metalness={0.78} />
          </mesh>
          <mesh position={[0, 2.4, 0]}>
            <torusGeometry args={[0.98, 0.06, 8, 24]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.8} />
          </mesh>
        </group>
      ))}

      {/* Transparent Science Dome & Clean Upper-Hemisphere Structural Arches */}
      <mesh position={[0, 0.85, 0]} raycast={isInside ? () => null : undefined}>
        <sphereGeometry args={[9.8, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color="#a5d8ff"
          transparent
          opacity={isInside ? 0.13 : 0.28}
          roughness={0.12}
          metalness={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {[0, Math.PI / 3, (Math.PI * 2) / 3].map((rot, idx) => (
        <mesh
          key={`lab-arch-${idx}`}
          position={[0, 0.85, 0]}
          rotation={[0, rot, 0]}
          raycast={isInside ? () => null : undefined}
        >
          <torusGeometry args={[9.85, 0.095, 8, 36, Math.PI]} />
          <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}

      {/* Rooftop Atmospheric LIDAR Spire */}
      <mesh position={[0, 11.4, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.3, 2.0, 8]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} />
      </mesh>
      <mesh position={[0, 12.5, 0]}>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={2.6} />
      </mesh>

      {/* ============ EXPLORABLE 3D LAB INTERIOR ============ */}
      <pointLight
        position={[0, 6.8, 0]}
        color="#bae6fd"
        intensity={isInside ? 42 : isNightOrStorm ? 24 : 11}
        distance={24}
        decay={1.55}
      />

      {/* Central Biosignature DNA Hologram Pedestal */}
      <group position={[0, 0.85, -4.5]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.85, 1.05, 1.0, 16]} />
          <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
        </mesh>
        <group ref={helixRef} position={[0, 2.1, 0]}>
          {helixRungs.map((r, idx) => (
            <group key={idx} position={[0, r.y, 0]}>
              <mesh position={[r.x1, 0, r.z1]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshBasicMaterial color="#00f0ff" />
              </mesh>
              <mesh position={[r.x2, 0, r.z2]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshBasicMaterial color="#38bdf8" />
              </mesh>
              <mesh rotation={[0, r.rot, Math.PI / 2]}>
                <cylinderGeometry args={[0.015, 0.015, 0.76, 6]} />
                <meshBasicMaterial color="#22c55e" transparent opacity={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Cryo-Core Containment Cylinders (Interactive #1) */}
      <group position={[-2.9, 0.85, -1.4]} onClick={selectInteriorNode('lab-cryo-core')}>
        {[-2.0, 0, 2.0].map((ox, idx) => (
          <group key={idx} position={[ox, 0, idx === 1 ? -0.6 : 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.68, 0.82, 0.9, 16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.85, 0]}>
              <cylinderGeometry args={[0.52, 0.52, 1.95, 20]} />
              <meshPhysicalMaterial
                color="#38bdf8"
                transparent
                opacity={0.36}
                roughness={0.08}
                depthWrite={false}
              />
            </mesh>
            <mesh
              ref={(el) => {
                if (el) coreRefs.current[idx] = el;
              }}
              position={[0, 1.85, 0]}
            >
              <dodecahedronGeometry args={[0.27, 0]} />
              <meshStandardMaterial
                color={idx === 1 ? '#00f0ff' : '#d97757'}
                emissive={idx === 1 ? '#00f0ff' : '#9a3412'}
                emissiveIntensity={idx === 1 ? 1.8 : 0.45}
                roughness={0.38}
              />
            </mesh>
            <mesh position={[0, 2.9, 0]}>
              <cylinderGeometry args={[0.66, 0.66, 0.25, 16]} />
              <meshStandardMaterial color="#334155" metalness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Laser Spectrometer Scan Ring */}
        <mesh ref={laserRef} position={[0, 2.0, -0.6]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.6, 0.032, 8, 32]} />
          <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={3.2} />
        </mesh>

        {isInside && !photoMode && (
          <Html position={[0, 3.25, -0.4]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = labMeta.interactives?.find((n) => n.id === 'lab-cryo-core') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'lab-cryo-core'
                  ? 'bg-cyan-500 text-slate-950 font-bold border-cyan-300'
                  : 'hud-panel text-cyan-300 border-cyan-400/50 hover:bg-cyan-500/20'
              }`}
            >
              ● CRYO-CORE VAULT
            </button>
          </Html>
        )}
      </group>

      {/* Spectrometer Bench & Robotic Analysis Arm (Interactive #2) */}
      <group position={[3.3, 0.85, -1.4]} onClick={selectInteriorNode('lab-spectrometer')}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[3.5, 1.0, 1.65]} />
          <meshStandardMaterial color="#1e293b" metalness={0.68} roughness={0.38} />
        </mesh>
        {/* High-Detail Raman Spectral Display */}
        <mesh position={[0, 1.68, -0.55]} rotation={[-0.12, 0, 0]}>
          <boxGeometry args={[2.7, 1.1, 0.08]} />
          <meshStandardMaterial
            map={labScreenTex}
            emissiveMap={labScreenTex}
            emissive="#ffffff"
            emissiveIntensity={activeInteriorNode?.id === 'lab-spectrometer' ? 1.55 : 1.05}
          />
        </mesh>
        {/* Animated Robotic Arm */}
        <group ref={armRef} position={[-0.75, 1.05, 0.15]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.15, 0.2, 0.7, 10]} />
            <meshStandardMaterial color="#f97316" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0.45, 0.75, 0]} rotation={[0, 0, -0.6]}>
            <boxGeometry args={[0.14, 0.92, 0.14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0.82, 0.45, 0]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={2.2} />
          </mesh>
        </group>

        {isInside && !photoMode && (
          <Html position={[0, 2.75, 0]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = labMeta.interactives?.find((n) => n.id === 'lab-spectrometer') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'lab-spectrometer'
                  ? 'bg-cyan-500 text-slate-950 font-bold border-cyan-300'
                  : 'hud-panel text-cyan-300 border-cyan-400/50 hover:bg-cyan-500/20'
              }`}
            >
              ● RAMAN SPECTROMETER
            </button>
          </Html>
        )}
      </group>

      {/* Lab Airlock Door (Interactive #3) */}
      <group position={[0, 0.85, 9.2]} onClick={selectInteriorNode('lab-airlock')}>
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
                const node = labMeta.interactives?.find((n) => n.id === 'lab-airlock') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'lab-airlock'
                  ? 'bg-orange-400 text-slate-950 font-bold border-orange-300'
                  : 'hud-panel text-orange-300 border-orange-400/50 hover:bg-orange-500/20'
              }`}
            >
              ● LAB AIRLOCK DOOR
            </button>
          </Html>
        )}
      </group>
    </BuildingWrapper>
  );
}
