import { useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingWrapper } from './BuildingWrapper';
import { useColonyStore } from '../../../store/useColonyStore';
import { BUILDINGS } from '../../../data/colonyData';
import { getCommandScreenTexture, getHullPanelTexture } from '../../../utils/proceduralTextures';
import { roverLivePose } from '../MarsRover';

const commandMeta = BUILDINGS.find((b) => b.id === 'command')!;

export function CommandDome() {
  const enteredBuildingId = useColonyStore((s) => s.enteredBuildingId);
  const commandHoloMode = useColonyStore((s) => s.commandHoloMode);
  const airlockDoorOpen = useColonyStore((s) => s.airlockDoorOpen);
  const photoMode = useColonyStore((s) => s.photoMode);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const setActiveInteriorNode = useColonyStore((s) => s.setActiveInteriorNode);
  const activeInteriorNode = useColonyStore((s) => s.activeInteriorNode);

  const isInside = enteredBuildingId === 'command';
  const isNightOrStorm =
    sunTimeHours < 6.8 || sunTimeHours > 17.6 || weatherMode === 'storm' || weatherMode === 'sunset';

  const radarRef = useRef<THREE.Group>(null);
  const extHoloRing1Ref = useRef<THREE.Mesh>(null);
  const extHoloRing2Ref = useRef<THREE.Mesh>(null);
  const holoGroupRef = useRef<THREE.Group>(null);
  const leftDoorRef = useRef<THREE.Mesh>(null);
  const rightDoorRef = useRef<THREE.Mesh>(null);

  const hullTex = useMemo(() => getHullPanelTexture(), []);
  const screenTex = useMemo(() => getCommandScreenTexture(), []);

  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    if (radarRef.current) {
      radarRef.current.rotation.y = t * 0.55;
    }
    if (extHoloRing1Ref.current) {
      extHoloRing1Ref.current.rotation.z = t * 0.35;
    }
    if (extHoloRing2Ref.current) {
      extHoloRing2Ref.current.rotation.z = -t * 0.24;
    }
    if (holoGroupRef.current) {
      holoGroupRef.current.rotation.y = t * 0.45;
      holoGroupRef.current.position.y = 2.25 + Math.sin(t * 2.2) * 0.08;
    }

    // Open blast doors automatically when inside & open, OR when explorer/rover approaches the south airlock!
    const camNearDoor = Math.hypot(camera.position.x - 0, camera.position.z - 12.0) < 9.5;
    const roverNearDoor = Math.hypot(roverLivePose.position.x - 0, roverLivePose.position.z - 12.0) < 11.0;
    const shouldOpen = (isInside && airlockDoorOpen) || (!isInside && (camNearDoor || roverNearDoor));
    const openTarget = shouldOpen ? 1.55 : 0;

    if (leftDoorRef.current && rightDoorRef.current) {
      leftDoorRef.current.position.x = THREE.MathUtils.lerp(
        leftDoorRef.current.position.x,
        -0.75 - openTarget,
        dt * 5.0
      );
      rightDoorRef.current.position.x = THREE.MathUtils.lerp(
        rightDoorRef.current.position.x,
        0.75 + openTarget,
        dt * 5.0
      );
    }
  });

  const selectInteriorNode = (nodeId: string) => (e: ThreeEvent<MouseEvent>) => {
    if (!isInside || e.delta > 6) return;
    e.stopPropagation();
    const node = commandMeta.interactives?.find((n) => n.id === nodeId) ?? null;
    setActiveInteriorNode(node);
  };

  return (
    <BuildingWrapper id="command">
      {/* Main Reinforced Octagonal Base Foundation */}
      <mesh position={[0, 0.45, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[12.9, 13.8, 0.9, 16]} />
        <meshStandardMaterial map={hullTex} color="#334155" roughness={0.48} metalness={0.68} />
      </mesh>

      {/* Interior Polished Command Deck Floor */}
      <mesh position={[0, 0.91, 0]} receiveShadow>
        <cylinderGeometry args={[11.9, 11.9, 0.08, 48]} />
        <meshStandardMaterial color="#131d2e" roughness={0.32} metalness={0.58} />
      </mesh>

      {/* Concentric Glowing Floor Telemetry Rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.97, 0]}>
        <ringGeometry args={[4.4, 4.72, 48]} />
        <meshStandardMaterial
          color="#00f0ff"
          emissive="#00f0ff"
          emissiveIntensity={isNightOrStorm || isInside ? 2.4 : 1.35}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.965, 0]}>
        <ringGeometry args={[8.6, 8.78, 64]} />
        <meshStandardMaterial
          color="#ff6b2c"
          emissive="#ff6b2c"
          emissiveIntensity={isNightOrStorm || isInside ? 1.8 : 0.9}
        />
      </mesh>

      {/* Perimeter Structural Buttress Columns */}
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const r = 11.75;
        return (
          <group
            key={i}
            position={[Math.cos(angle) * r, 2.8, Math.sin(angle) * r]}
            rotation={[0, -angle, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[1.1, 3.8, 1.45]} />
              <meshStandardMaterial color="#475569" roughness={0.38} metalness={0.78} />
            </mesh>
            <mesh position={[-0.6, 0, 0]}>
              <boxGeometry args={[0.1, 3.1, 0.26]} />
              <meshStandardMaterial
                color="#00f0ff"
                emissive="#00f0ff"
                emissiveIntensity={isNightOrStorm || isInside ? 2.2 : 1.1}
              />
            </mesh>
          </group>
        );
      })}

      {/* Translucent Geodesic Aero-Glass Upper Hemisphere */}
      <mesh position={[0, 1.0, 0]} raycast={isInside ? () => null : undefined}>
        <sphereGeometry args={[12.0, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color="#88e5ff"
          transparent
          opacity={isInside ? 0.13 : 0.29}
          roughness={0.1}
          metalness={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Clean Upper-Hemisphere Titanium Structural Meridian Arches & Latitude Rings */}
      {[0, Math.PI / 4, Math.PI / 2, (Math.PI * 3) / 4].map((rot, idx) => (
        <mesh
          key={`arch-${idx}`}
          position={[0, 1.0, 0]}
          rotation={[0, rot, 0]}
          raycast={isInside ? () => null : undefined}
        >
          <torusGeometry args={[12.05, 0.11, 8, 40, Math.PI]} />
          <meshStandardMaterial color="#64748b" roughness={0.34} metalness={0.85} />
        </mesh>
      ))}
      {[4.8, 8.8].map((heightY, idx) => {
        const ringR = Math.sqrt(Math.max(1, 12.05 * 12.05 - (heightY - 1.0) * (heightY - 1.0)));
        return (
          <mesh
            key={`lat-${idx}`}
            position={[0, heightY, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            raycast={isInside ? () => null : undefined}
          >
            <torusGeometry args={[ringR, 0.09, 8, 48]} />
            <meshStandardMaterial color="#475569" roughness={0.36} metalness={0.82} />
          </mesh>
        );
      })}

      {/* Crown Spire, Radar & Exterior Floating Holographic Telemetry Rings */}
      <group position={[0, 13.0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[1.35, 2.3, 1.4, 8]} />
          <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.82} />
        </mesh>

        {/* Exterior Glowing Holographic Rings around Command Crown */}
        <mesh ref={extHoloRing1Ref} position={[0, 1.1, 0]} rotation={[1.25, 0.25, 0]}>
          <torusGeometry args={[4.6, 0.055, 8, 64]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.72} />
        </mesh>
        <mesh ref={extHoloRing2Ref} position={[0, 1.1, 0]} rotation={[1.65, -0.3, 0]}>
          <torusGeometry args={[5.5, 0.04, 8, 64]} />
          <meshBasicMaterial color="#ff6b2c" transparent opacity={0.58} />
        </mesh>

        <group ref={radarRef} position={[0, 1.4, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.18, 0.28, 3.3, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.25, 0]}>
            <boxGeometry args={[3.0, 0.34, 0.22]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.28} />
          </mesh>
          <mesh position={[0, 1.9, 0]}>
            <sphereGeometry args={[0.24, 12, 12]} />
            <meshStandardMaterial color="#ff6b2c" emissive="#ff6b2c" emissiveIntensity={2.8} />
          </mesh>
        </group>
      </group>

      {/* ============ EXPLORABLE 3D COMMAND INTERIOR ============ */}
      <pointLight
        position={[0, 8.4, 0]}
        color="#8cebff"
        intensity={isInside ? 45 : isNightOrStorm ? 28 : 14}
        distance={28}
        decay={1.5}
      />

      {/* Overhead Volumetric Ring Light Fixture */}
      <mesh position={[0, 7.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.4, 0.15, 10, 48]} />
        <meshStandardMaterial
          color="#00f0ff"
          emissive="#00f0ff"
          emissiveIntensity={isInside ? 2.9 : 1.6}
        />
      </mesh>

      {/* Quantum AI Server Racks flanking Rear Command Deck */}
      {[-6.4, 6.4].map((sx, sIdx) => (
        <group key={`rack-${sIdx}`} position={[sx, 0.95, -2.5]} rotation={[0, sx < 0 ? 0.45 : -0.45, 0]}>
          {[-1.1, 0, 1.1].map((rz, rIdx) => (
            <group key={rIdx} position={[0, 1.35, rz]}>
              <mesh castShadow>
                <boxGeometry args={[0.9, 2.7, 0.85]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh position={[0.46, 0.2, 0]}>
                <boxGeometry args={[0.04, 1.9, 0.45]} />
                <meshStandardMaterial
                  color={rIdx === 1 ? '#ff6b2c' : '#00f0ff'}
                  emissive={rIdx === 1 ? '#ff6b2c' : '#00f0ff'}
                  emissiveIntensity={1.8}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Central Tactical Holographic Table (Interactive #1) */}
      <group onClick={selectInteriorNode('cmd-holo-table')}>
        <mesh position={[0, 1.35, 0]} castShadow>
          <cylinderGeometry args={[2.2, 2.55, 0.84, 24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.72} />
        </mesh>
        <mesh position={[0, 1.79, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.65, 2.02, 36]} />
          <meshStandardMaterial
            color={activeInteriorNode?.id === 'cmd-holo-table' ? '#ff6b2c' : '#00f0ff'}
            emissive={activeInteriorNode?.id === 'cmd-holo-table' ? '#ff6b2c' : '#00f0ff'}
            emissiveIntensity={2.8}
          />
        </mesh>

        {/* Animated 3D Hologram Projection */}
        <group ref={holoGroupRef} position={[0, 2.25, 0]}>
          {commandHoloMode === 0 && (
            <>
              <mesh position={[0, 0.75, 0]}>
                <coneGeometry args={[1.55, 1.2, 8]} />
                <meshBasicMaterial color="#00f0ff" wireframe transparent opacity={0.88} />
              </mesh>
              <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.25, 1.65, 28]} />
                <meshBasicMaterial color="#ff6b2c" side={THREE.DoubleSide} transparent opacity={0.82} />
              </mesh>
            </>
          )}
          {commandHoloMode === 1 && (
            <>
              <mesh position={[0, 0.85, 0]}>
                <sphereGeometry args={[0.9, 18, 14]} />
                <meshBasicMaterial color="#ff6b2c" wireframe transparent opacity={0.88} />
              </mesh>
              <mesh position={[0, 0.85, 0]} rotation={[0.45, 0.2, 0.3]}>
                <torusGeometry args={[1.5, 0.035, 8, 40]} />
                <meshBasicMaterial color="#00f0ff" />
              </mesh>
              <mesh position={[0, 0.85, 0]} rotation={[-0.6, 0.4, 0]}>
                <torusGeometry args={[1.3, 0.03, 8, 40]} />
                <meshBasicMaterial color="#38bdf8" />
              </mesh>
            </>
          )}
          {commandHoloMode === 2 && (
            <group position={[0, 0.8, 0]}>
              <mesh>
                <octahedronGeometry args={[1.0, 1]} />
                <meshBasicMaterial color="#22c55e" wireframe transparent opacity={0.9} />
              </mesh>
              <mesh position={[0, -0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[1.55, 6]} />
                <meshBasicMaterial color="#00f0ff" wireframe />
              </mesh>
            </group>
          )}
        </group>

        {isInside && !photoMode && (
          <Html position={[0, 3.35, 0]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = commandMeta.interactives?.find((n) => n.id === 'cmd-holo-table') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'cmd-holo-table'
                  ? 'bg-cyan-500 text-slate-950 font-bold border-cyan-300 shadow-[0_0_14px_rgba(0,240,255,0.6)]'
                  : 'hud-panel text-cyan-300 border-cyan-400/50 hover:bg-cyan-500/20'
              }`}
            >
              ● HOLO-TABLE [CLICK]
            </button>
          </Html>
        )}
      </group>

      {/* Curved Mission Control Console Arc (Interactive #2) */}
      <group position={[0, 0.95, -4.8]} onClick={selectInteriorNode('cmd-life-support')}>
        {[-3.3, -1.1, 1.1, 3.3].map((cx, idx) => {
          const zCurve = Math.abs(cx) * 0.28;
          const rotY = -cx * 0.12;
          return (
            <group key={idx} position={[cx, 0, zCurve]} rotation={[0, rotY, 0]}>
              <mesh position={[0, 0.55, 0]} castShadow>
                <boxGeometry args={[1.9, 1.1, 0.92]} />
                <meshStandardMaterial color="#1e293b" metalness={0.68} roughness={0.38} />
              </mesh>
              {/* High-Detail Telemetry Screen */}
              <mesh position={[0, 1.58, -0.15]} rotation={[-0.16, 0, 0]}>
                <boxGeometry args={[1.78, 0.98, 0.08]} />
                <meshStandardMaterial
                  map={screenTex}
                  emissiveMap={screenTex}
                  emissive="#ffffff"
                  emissiveIntensity={activeInteriorNode?.id === 'cmd-life-support' ? 1.5 : 1.05}
                />
              </mesh>
              {/* Operator Seat */}
              <mesh position={[0, 0.45, 1.18]} castShadow>
                <cylinderGeometry args={[0.35, 0.42, 0.85, 12]} />
                <meshStandardMaterial color="#334155" roughness={0.55} />
              </mesh>
            </group>
          );
        })}

        {isInside && !photoMode && (
          <Html position={[0, 2.75, 0]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = commandMeta.interactives?.find((n) => n.id === 'cmd-life-support') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'cmd-life-support'
                  ? 'bg-cyan-500 text-slate-950 font-bold border-cyan-300 shadow-[0_0_14px_rgba(0,240,255,0.6)]'
                  : 'hud-panel text-cyan-300 border-cyan-400/50 hover:bg-cyan-500/20'
              }`}
            >
              ● LIFE SUPPORT MATRIX
            </button>
          </Html>
        )}
      </group>

      {/* South Airlock Vestibule & Animated Sliding Blast Doors (Interactive #3) */}
      <group position={[0, 0.95, 11.4]} onClick={selectInteriorNode('cmd-airlock')}>
        <mesh position={[-2.25, 1.7, 0]} castShadow>
          <boxGeometry args={[1.15, 3.4, 1.5]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[2.25, 1.7, 0]} castShadow>
          <boxGeometry args={[1.15, 3.4, 1.5]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 3.55, 0]} castShadow>
          <boxGeometry args={[5.6, 0.82, 1.6]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 3.2, 0.82]}>
          <boxGeometry args={[3.5, 0.14, 0.08]} />
          <meshStandardMaterial
            color={airlockDoorOpen ? '#22c55e' : '#ff6b2c'}
            emissive={airlockDoorOpen ? '#22c55e' : '#ff6b2c'}
            emissiveIntensity={2.4}
          />
        </mesh>
        <mesh position={[0, 3.2, -0.82]}>
          <boxGeometry args={[3.5, 0.14, 0.08]} />
          <meshStandardMaterial
            color={airlockDoorOpen ? '#22c55e' : '#ff6b2c'}
            emissive={airlockDoorOpen ? '#22c55e' : '#ff6b2c'}
            emissiveIntensity={2.4}
          />
        </mesh>
        <mesh ref={leftDoorRef} position={[-0.75, 1.55, 0]} castShadow>
          <boxGeometry args={[1.55, 3.0, 0.32]} />
          <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.32} />
        </mesh>
        <mesh ref={rightDoorRef} position={[0.75, 1.55, 0]} castShadow>
          <boxGeometry args={[1.55, 3.0, 0.32]} />
          <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.32} />
        </mesh>

        {isInside && !photoMode && (
          <Html position={[0, 2.6, -0.6]} center zIndexRange={[15, 0]}>
            <button
              onClick={() => {
                const node = commandMeta.interactives?.find((n) => n.id === 'cmd-airlock') ?? null;
                setActiveInteriorNode(node);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech tracking-wider border transition-all cursor-pointer whitespace-nowrap ${
                activeInteriorNode?.id === 'cmd-airlock'
                  ? 'bg-orange-400 text-slate-950 font-bold border-orange-300'
                  : 'hud-panel text-orange-300 border-orange-400/50 hover:bg-orange-500/20'
              }`}
            >
              ● SOUTH AIRLOCK GATE
            </button>
          </Html>
        )}
      </group>
    </BuildingWrapper>
  );
}
