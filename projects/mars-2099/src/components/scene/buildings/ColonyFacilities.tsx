import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BuildingWrapper } from './BuildingWrapper';
import { useColonyStore } from '../../../store/useColonyStore';
import {
  getCommandScreenTexture,
  getHullPanelTexture,
  getParticleSpriteTexture,
  getSolarPanelTexture,
} from '../../../utils/proceduralTextures';
import { audioEngine } from '../../../utils/audioEngine';

export function ColonyFacilities() {
  const solarTex = useMemo(() => getSolarPanelTexture(), []);
  const hullTex = useMemo(() => getHullPanelTexture(), []);
  const particleTex = useMemo(() => getParticleSpriteTexture(), []);
  const screenTex = useMemo(() => getCommandScreenTexture(), []);

  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const spacecraftPhase = useColonyStore((s) => s.spacecraftPhase);
  const setSpacecraftState = useColonyStore((s) => s.setSpacecraftState);

  const isDarkOrStorm =
    sunTimeHours < 6.8 || sunTimeHours > 17.6 || weatherMode === 'storm' || weatherMode === 'sunset';

  const solarPanelsRef = useRef<THREE.Group[]>([]);
  const shipRef = useRef<THREE.Group>(null);
  const legGroupsRef = useRef<THREE.Group[]>([]);
  const plumeRef = useRef<THREE.Group>(null);
  const dustRingRef = useRef<THREE.Mesh>(null);
  const commsDishRef = useRef<THREE.Group>(null);
  const gantryRef = useRef<THREE.Group>(null);
  const beaconRefs = useRef<THREE.MeshStandardMaterial[]>([]);
  const progressRef = useRef(0);
  const lastPhaseRef = useRef<string>(spacecraftPhase);

  const solarArrayOffsets = useMemo(() => {
    const arr: Array<[number, number]> = [];
    for (let r = -1; r <= 1; r++) {
      for (let c = -2; c <= 2; c += 1) {
        arr.push([c * 4.5, r * 5.6]);
      }
    }
    return arr;
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const state = useColonyStore.getState();

    // Reset local progress cleanly whenever spacecraftPhase changes externally
    if (state.spacecraftPhase !== lastPhaseRef.current) {
      lastPhaseRef.current = state.spacecraftPhase;
      progressRef.current = state.spacecraftProgress;
    }

    // 1. Dual-axis solar tracking toward Martian sun
    const sunRad = ((state.sunTimeHours - 6) / 24) * Math.PI * 2;
    const sunElev = Math.max(0.15, Math.sin(sunRad));
    const targetTilt = THREE.MathUtils.clamp((1 - sunElev) * 0.72, 0.1, 0.78);
    const targetYaw = Math.cos(sunRad) * 0.45;
    solarPanelsRef.current.forEach((panel) => {
      if (!panel) return;
      panel.rotation.x = THREE.MathUtils.lerp(panel.rotation.x, targetTilt, dt * 2.5);
      panel.rotation.y = THREE.MathUtils.lerp(panel.rotation.y, targetYaw, dt * 2.5);
    });

    // 2. Comms deep-space dish sweep
    if (commsDishRef.current) {
      commsDishRef.current.rotation.y = Math.sin(t * 0.25) * 0.65 + 0.4;
    }

    // 3. Subtle overhead gantry oscillation inside Rover Garage
    if (gantryRef.current) {
      gantryRef.current.position.x = Math.sin(t * 0.4) * 1.6;
    }

    // 4. Strobe beacons pulsing
    beaconRefs.current.forEach((mat, idx) => {
      if (!mat) return;
      const pulse = Math.sin(t * 5.5 + idx * 1.4) > 0.35 ? 3.2 : 0.3;
      mat.emissiveIntensity = pulse;
    });

    // 5. ARES-IX Spacecraft Landing & Liftoff Sequence
    const phase = state.spacecraftPhase;
    if (shipRef.current) {
      let y = 0;
      let rotZ = 0;
      let thrust = 0;
      let dustWave = 0;
      let legFold = 0; // 0 = deployed, 1 = tucked against hull

      if (phase === 'landed') {
        y = 0;
        thrust = 0;
        legFold = 0;
        progressRef.current = 0;
      } else if (phase === 'launching') {
        progressRef.current = Math.min(1, progressRef.current + dt * 0.18);
        const p = progressRef.current;
        y = Math.pow(p, 2.15) * 96;
        rotZ = Math.sin(t * 18) * 0.012 * (1 - p);
        thrust = p < 0.95 ? 1.05 : 0.25;
        dustWave = p < 0.35 ? p / 0.35 : 0;
        legFold = THREE.MathUtils.smoothstep(p, 0.12, 0.42);

        if (p >= 1) {
          progressRef.current = 0;
          lastPhaseRef.current = 'descending';
          setSpacecraftState('descending', 0);
        } else {
          setSpacecraftState('launching', p);
        }
      } else if (phase === 'descending') {
        progressRef.current = Math.min(1, progressRef.current + dt * 0.16);
        const p = progressRef.current;
        const inv = 1 - p;
        y = Math.pow(inv, 2.05) * 88;
        rotZ = Math.sin(t * 8) * 0.032 * inv;
        thrust = p < 0.94 ? 0.9 + Math.sin(t * 24) * 0.14 : (1 - p) * 14;
        dustWave = p > 0.6 ? (p - 0.6) / 0.4 : 0;
        legFold = 1 - THREE.MathUtils.smoothstep(p, 0.52, 0.82);

        if (p >= 1) {
          progressRef.current = 0;
          lastPhaseRef.current = 'landed';
          setSpacecraftState('landed', 0);
        } else {
          setSpacecraftState('descending', p);
        }
      } else if (phase === 'orbiting') {
        y = 95;
        thrust = 0;
        legFold = 1;
      }

      shipRef.current.position.y = y;
      shipRef.current.rotation.z = rotZ;

      // Articulate 4 landing legs smoothly during flight vs touchdown
      legGroupsRef.current.forEach((lg) => {
        if (!lg) return;
        lg.rotation.z = legFold * 0.55;
      });

      if (plumeRef.current) {
        plumeRef.current.visible = thrust > 0.05;
        const flicker = 0.86 + Math.sin(t * 48) * 0.14;
        plumeRef.current.scale.set(1, thrust * flicker, 1);
      }

      if (dustRingRef.current) {
        dustRingRef.current.visible = dustWave > 0.02;
        const ringScale = 1 + dustWave * 5.6;
        dustRingRef.current.scale.set(ringScale, ringScale, 1);
        const mat = dustRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (1 - dustWave * 0.85) * 0.68);
      }

      audioEngine.updateThruster(thrust);
    }
  });

  return (
    <>
      {/* 1. SOLAR ENERGY FARM [-36, 0, 24] */}
      <BuildingWrapper id="solar">
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[25, 0.24, 19.5]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} metalness={0.3} />
        </mesh>

        {/* Central Power Inverter & Graphene Battery Towers */}
        <group position={[0, 0.24, 0]}>
          {[-1.8, 1.8].map((bx, i) => (
            <group key={i} position={[bx, 0, 0]}>
              <mesh position={[0, 1.45, 0]} castShadow>
                <cylinderGeometry args={[1.05, 1.22, 2.9, 14]} />
                <meshStandardMaterial map={hullTex} color="#334155" metalness={0.72} roughness={0.38} />
              </mesh>
              <mesh position={[0, 2.2, 0]}>
                <torusGeometry args={[1.09, 0.075, 8, 24]} />
                <meshStandardMaterial
                  color="#f59e0b"
                  emissive="#f59e0b"
                  emissiveIntensity={weatherMode === 'storm' ? 0.65 : 2.3}
                />
              </mesh>
            </group>
          ))}
        </group>

        {/* 13 Dual-Axis Sun-Tracking Perovskite Solar Panels */}
        {solarArrayOffsets.map(([ox, oz], idx) => {
          if (Math.abs(ox) < 3.4 && Math.abs(oz) < 1.5) return null;
          return (
            <group key={idx} position={[ox, 0.24, oz]}>
              <mesh position={[0, 0.75, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.22, 1.5, 8]} />
                <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.35} />
              </mesh>
              <group
                ref={(el) => {
                  if (el) solarPanelsRef.current[idx] = el;
                }}
                position={[0, 1.55, 0]}
              >
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[3.6, 0.1, 2.55]} />
                  <meshStandardMaterial map={solarTex} roughness={0.2} metalness={0.68} />
                </mesh>
                <mesh position={[0, -0.06, 0]}>
                  <boxGeometry args={[3.7, 0.04, 2.65]} />
                  <meshStandardMaterial color="#475569" metalness={0.8} />
                </mesh>
              </group>
            </group>
          );
        })}
      </BuildingWrapper>

      {/* 2. SPACEPORT LANDING PLATFORM & ARES-IX SPACECRAFT [42, 0, 24] */}
      <BuildingWrapper id="launchpad">
        {/* Octagonal Sintered Blast Apron */}
        <mesh position={[0, 0.22, 0]} receiveShadow>
          <cylinderGeometry args={[15.6, 16.6, 0.44, 8]} />
          <meshStandardMaterial color="#252a34" roughness={0.84} metalness={0.28} />
        </mesh>

        {/* Target Pad Ring Markings */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.46, 0]}>
          <ringGeometry args={[7.2, 8.05, 36]} />
          <meshStandardMaterial
            color="#ff6b2c"
            emissive="#ff6b2c"
            emissiveIntensity={spacecraftPhase !== 'landed' || isDarkOrStorm ? 2.4 : 0.95}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.46, 0]}>
          <ringGeometry args={[11.2, 11.55, 8]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={spacecraftPhase !== 'landed' || isDarkOrStorm ? 1.9 : 0.75}
          />
        </mesh>

        {/* 4 Perimeter Warning Beacon Pylons */}
        {[
          [-10.5, -10.5],
          [10.5, -10.5],
          [-10.5, 10.5],
          [10.5, 10.5],
        ].map(([bx, bz], idx) => (
          <group key={idx} position={[bx, 0.44, bz]}>
            <mesh position={[0, 0.65, 0]} castShadow>
              <cylinderGeometry args={[0.25, 0.4, 1.3, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            <mesh position={[0, 1.4, 0]}>
              <sphereGeometry args={[0.22, 10, 10]} />
              <meshStandardMaterial
                ref={(el) => {
                  if (el) beaconRefs.current[idx] = el;
                }}
                color="#ff6b2c"
                emissive="#ff6b2c"
                emissiveIntensity={2.0}
              />
            </mesh>
          </group>
        ))}

        {/* Twin Fuel Umbilical Towers */}
        {[-12.2, 12.2].map((tx, idx) => (
          <group key={idx} position={[tx, 0.44, -2]}>
            <mesh position={[0, 6.4, 0]} castShadow>
              <boxGeometry args={[1.45, 12.8, 1.45]} />
              <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.38} />
            </mesh>
            <mesh position={[tx < 0 ? 1.6 : -1.6, 10.5, 0]} castShadow>
              <boxGeometry args={[2.9, 0.46, 0.52]} />
              <meshStandardMaterial color="#f97316" roughness={0.48} />
            </mesh>
          </group>
        ))}

        <pointLight
          position={[0, 6.8, 8]}
          color="#ffd7b5"
          intensity={isDarkOrStorm ? 38 : 18}
          distance={34}
        />

        {/* Touchdown Dust Shockwave Ring */}
        <mesh
          ref={dustRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.55, 0]}
          visible={false}
        >
          <ringGeometry args={[2.4, 4.5, 36]} />
          <meshBasicMaterial
            map={particleTex}
            color="#e59568"
            transparent
            opacity={0.65}
            depthWrite={false}
          />
        </mesh>

        {/* ARES-IX REUSABLE HEAVY MARS LANDER SPACECRAFT */}
        <group ref={shipRef} position={[0, 0, 0]}>
          {/* Main Stainless/Ceramic Fuselage */}
          <mesh position={[0, 7.6, 0]} castShadow>
            <cylinderGeometry args={[1.72, 2.72, 9.6, 20]} />
            <meshStandardMaterial map={hullTex} color="#e2e8f0" metalness={0.68} roughness={0.28} />
          </mesh>
          {/* Aerodynamic Nose Cone */}
          <mesh position={[0, 14.2, 0]} castShadow>
            <coneGeometry args={[1.72, 3.7, 20]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.58} roughness={0.26} />
          </mesh>
          {/* Upper Aero Canard Flaps */}
          {[-1.55, 1.55].map((fx, fIdx) => (
            <mesh key={fIdx} position={[fx, 13.1, 0]} rotation={[0, 0, fx < 0 ? 0.35 : -0.35]} castShadow>
              <boxGeometry args={[0.95, 1.65, 0.14]} />
              <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
            </mesh>
          ))}
          {/* Dark Thermal Heatshield Skirt */}
          <mesh position={[0, 2.6, 0]} castShadow>
            <cylinderGeometry args={[2.76, 2.38, 1.15, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.42} roughness={0.72} />
          </mesh>
          {/* Aerospace Accent Band & Illuminated Crew Portholes */}
          <mesh position={[0, 10.6, 0]}>
            <cylinderGeometry args={[1.96, 2.04, 0.55, 20]} />
            <meshStandardMaterial color="#ff6b2c" roughness={0.4} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((pIdx) => {
            const a = (pIdx / 6) * Math.PI * 2;
            return (
              <mesh
                key={pIdx}
                position={[Math.cos(a) * 1.93, 11.45, Math.sin(a) * 1.93]}
                rotation={[0, -a, 0]}
              >
                <boxGeometry args={[0.14, 0.44, 0.52]} />
                <meshStandardMaterial color="#38bdf8" emissive="#00f0ff" emissiveIntensity={2.2} />
              </mesh>
            );
          })}

          {/* 4 Articulated Folding/Deploying Landing Strut Legs */}
          {[0, 1, 2, 3].map((lIdx) => {
            const a = (lIdx / 4) * Math.PI * 2 + Math.PI / 4;
            return (
              <group key={lIdx} rotation={[0, a, 0]}>
                <group
                  position={[2.1, 2.9, 0]}
                  ref={(el) => {
                    if (el) legGroupsRef.current[lIdx] = el;
                  }}
                >
                  <mesh position={[0.7, -1.2, 0]} rotation={[0, 0, -0.52]} castShadow>
                    <boxGeometry args={[0.38, 3.4, 0.48]} />
                    <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
                  </mesh>
                  <mesh position={[1.7, -2.38, 0]} castShadow>
                    <cylinderGeometry args={[0.62, 0.75, 0.24, 12]} />
                    <meshStandardMaterial color="#64748b" metalness={0.85} />
                  </mesh>
                </group>
              </group>
            );
          })}

          {/* 3 Raptor-Class Methalox Engine Bells */}
          {[0, 1, 2].map((eIdx) => {
            const a = (eIdx / 3) * Math.PI * 2;
            return (
              <mesh
                key={eIdx}
                position={[Math.cos(a) * 1.05, 1.65, Math.sin(a) * 1.05]}
                castShadow
              >
                <cylinderGeometry args={[0.38, 0.68, 1.1, 12]} />
                <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.25} />
              </mesh>
            );
          })}

          {/* Multi-Stage Methalox Exhaust Plume with Mach Shock Diamonds */}
          <group ref={plumeRef} position={[0, 1.05, 0]} visible={false}>
            <mesh position={[0, -3.5, 0]}>
              <coneGeometry args={[1.95, 7.4, 16]} />
              <meshBasicMaterial color="#ff9238" transparent opacity={0.82} />
            </mesh>
            <mesh position={[0, -2.5, 0]}>
              <coneGeometry args={[1.05, 5.5, 16]} />
              <meshBasicMaterial color="#e0faff" transparent opacity={0.95} />
            </mesh>
            {[-1.2, -2.6, -4.0].map((dy, dIdx) => (
              <mesh key={dIdx} position={[0, dy, 0]} scale={[1 - dIdx * 0.22, 1.3, 1 - dIdx * 0.22]}>
                <octahedronGeometry args={[0.55, 0]} />
                <meshBasicMaterial color="#7dd3fc" transparent opacity={0.85} />
              </mesh>
            ))}
            <pointLight position={[0, -2.4, 0]} color="#ff9838" intensity={65} distance={54} />
          </group>
        </group>
      </BuildingWrapper>

      {/* 3. DRIVE-IN ROVER GARAGE & MAINTENANCE HANGAR [0, 0, 30] */}
      <BuildingWrapper id="garage">
        {/* Garage Sintered Concrete Floor & Expedition Ramp */}
        <mesh position={[0, 0.06, 4.2]} receiveShadow>
          <boxGeometry args={[14.2, 0.12, 22]} />
          <meshStandardMaterial color="#212733" roughness={0.84} metalness={0.26} />
        </mesh>

        {/* Glowing Inductive Rover Fast-Charge Pad RIGHT INSIDE THE GARAGE BAY ([0, 0, 31.2]) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 1.2]}>
          <ringGeometry args={[1.95, 2.38, 32]} />
          <meshStandardMaterial
            color="#22c55e"
            emissive="#22c55e"
            emissiveIntensity={2.0}
          />
        </mesh>
        {/* Runway Guide Chevrons leading out of the Garage Bay */}
        {[5.2, 8.2, 11.2].map((rz, idx) => (
          <mesh key={idx} position={[0, 0.135, rz]}>
            <boxGeometry args={[1.4, 0.02, 0.35]} />
            <meshStandardMaterial
              color="#00f0ff"
              emissive="#00f0ff"
              emissiveIntensity={isDarkOrStorm ? 2.2 : 1.2}
            />
          </mesh>
        ))}

        {/* Hollow U-Shaped Armored Hangar Walls (Rover drives freely in & out!) */}
        <mesh position={[-4.85, 2.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.35, 5.1, 9.4]} />
          <meshStandardMaterial map={hullTex} color="#475569" metalness={0.68} roughness={0.42} />
        </mesh>
        <mesh position={[4.85, 2.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.35, 5.1, 9.4]} />
          <meshStandardMaterial map={hullTex} color="#475569" metalness={0.68} roughness={0.42} />
        </mesh>
        <mesh position={[0, 2.55, -4.2]} castShadow receiveShadow>
          <boxGeometry args={[11.0, 5.1, 1.2]} />
          <meshStandardMaterial map={hullTex} color="#334155" metalness={0.72} roughness={0.38} />
        </mesh>
        <mesh position={[0, 5.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[11.6, 0.9, 10.0]} />
          <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.34} />
        </mesh>

        {/* Open Hydraulic Hangar Header & Neon Bay Trim */}
        <mesh position={[0, 4.55, 4.65]}>
          <boxGeometry args={[8.4, 0.65, 0.38]} />
          <meshStandardMaterial color="#f97316" roughness={0.45} />
        </mesh>
        <mesh position={[0, 4.18, 4.75]}>
          <boxGeometry args={[8.0, 0.12, 0.1]} />
          <meshStandardMaterial
            color="#00f0ff"
            emissive="#00f0ff"
            emissiveIntensity={isDarkOrStorm ? 2.8 : 1.6}
          />
        </mesh>

        {/* Interior Diagnostic Wall Telemetry Screen & Spare 6x6 Wheel Racks */}
        <mesh position={[0, 2.85, -3.52]}>
          <boxGeometry args={[4.2, 1.85, 0.1]} />
          <meshStandardMaterial
            map={screenTex}
            emissiveMap={screenTex}
            emissive="#ffffff"
            emissiveIntensity={1.15}
          />
        </mesh>

        {/* Animated Overhead Maintenance Gantry Crane */}
        <group ref={gantryRef} position={[0, 4.55, 0.5]}>
          <mesh>
            <boxGeometry args={[1.1, 0.28, 6.8]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.65} roughness={0.38} />
          </mesh>
        </group>

        {/* Interior Bay Tool Cabinets & Spare Rover Tires along side walls */}
        <mesh position={[-3.75, 1.15, -1.8]} castShadow>
          <boxGeometry args={[0.75, 2.1, 2.4]} />
          <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.4} />
        </mesh>
        <mesh position={[3.75, 1.15, -1.8]} castShadow>
          <boxGeometry args={[0.75, 2.1, 2.4]} />
          <meshStandardMaterial color="#ea580c" roughness={0.48} />
        </mesh>
        {[-0.8, 0.2].map((wz, idx) => (
          <mesh key={idx} position={[-3.85, 0.6, 1.4 + wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.44, 0.44, 0.34, 14]} />
            <meshStandardMaterial color="#1e293b" roughness={0.82} />
          </mesh>
        ))}

        <pointLight
          position={[0, 4.4, 1.2]}
          color="#ffd199"
          intensity={isDarkOrStorm ? 34 : 18}
          distance={20}
        />
      </BuildingWrapper>

      {/* 4. DEEP-SPACE COMMS & WEATHER ARRAY [-16, 0, -38] */}
      <BuildingWrapper id="comms">
        <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[6.8, 7.6, 0.8, 8]} />
          <meshStandardMaterial color="#273142" metalness={0.7} roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.1, 0]} castShadow>
          <cylinderGeometry args={[3.4, 4.2, 2.6, 8]} />
          <meshStandardMaterial map={hullTex} color="#334155" metalness={0.65} roughness={0.4} />
        </mesh>
        <mesh position={[0, 11.5, 0]} castShadow>
          <cylinderGeometry args={[0.35, 1.1, 16.5, 6]} />
          <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.35} />
        </mesh>
        <mesh position={[0, 11.5, 0]}>
          <cylinderGeometry args={[0.75, 1.35, 15.8, 6]} />
          <meshStandardMaterial color="#94a3b8" wireframe />
        </mesh>

        <group ref={commsDishRef} position={[0, 14.5, 0]}>
          <mesh rotation={[0.55, 0, 0]} castShadow>
            <cylinderGeometry args={[3.9, 0.5, 1.4, 24, 1, true]} />
            <meshStandardMaterial
              color="#e2e8f0"
              metalness={0.75}
              roughness={0.25}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 1.6, 1.1]} rotation={[0.55, 0, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 2.6, 8]} />
            <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={2.4} />
          </mesh>
          <mesh position={[0, 14, 8]} rotation={[0.52, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.12, 28, 8]} />
            <meshBasicMaterial color="#00f0ff" transparent opacity={0.3} />
          </mesh>
        </group>

        <mesh position={[0, 20.1, 0]}>
          <sphereGeometry args={[0.28, 12, 12]} />
          <meshStandardMaterial
            ref={(el) => {
              if (el) beaconRefs.current[4] = el;
            }}
            color="#ef4444"
            emissive="#ef4444"
            emissiveIntensity={2.8}
          />
        </mesh>
      </BuildingWrapper>

      {/* 5. MOXIE-99 OXYGEN PLANT & CREW HABITAT [16, 0, -38] */}
      <BuildingWrapper id="moxie">
        <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[7.8, 8.6, 0.8, 10]} />
          <meshStandardMaterial color="#253040" metalness={0.65} roughness={0.45} />
        </mesh>
        {[-2.4, 2.4].map((hx, i) => (
          <group key={i} position={[hx, 2.2, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[1.9, 4.6, 8, 16]} />
              <meshStandardMaterial map={hullTex} color="#cbd5e1" metalness={0.6} roughness={0.35} />
            </mesh>
            {[-1.5, 0, 1.5].map((wz, wIdx) => (
              <mesh key={wIdx} position={[hx < 0 ? -1.92 : 1.92, 0.25, wz]}>
                <boxGeometry args={[0.1, 0.55, 0.9]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#f59e0b"
                  emissiveIntensity={isDarkOrStorm ? 2.6 : 1.15}
                />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0, 3.3, -2.5]} castShadow>
          <cylinderGeometry args={[1.35, 1.55, 4.8, 16]} />
          <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 4.1, -2.5]}>
          <torusGeometry args={[1.45, 0.09, 8, 24]} />
          <meshStandardMaterial color="#06b6d4" emissive="#00f0ff" emissiveIntensity={2.4} />
        </mesh>
        <pointLight
          position={[0, 4.8, 0]}
          color="#38bdf8"
          intensity={isDarkOrStorm ? 22 : 9}
          distance={18}
        />
      </BuildingWrapper>
    </>
  );
}
