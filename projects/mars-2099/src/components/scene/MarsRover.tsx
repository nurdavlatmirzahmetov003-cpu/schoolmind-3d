import { useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { INITIAL_ROVER_POSE, useColonyStore } from '../../store/useColonyStore';
import { getTerrainHeight, getTerrainNormal, resolveWorldCollision } from '../../utils/terrain';
import { getParticleSpriteTexture, getSolarPanelTexture } from '../../utils/proceduralTextures';
import { audioEngine } from '../../utils/audioEngine';

// Shared 60fps mutable pose for smooth zero-lag camera follow & proximity triggers
export const roverLivePose = {
  position: new THREE.Vector3(INITIAL_ROVER_POSE.x, 0, INITIAL_ROVER_POSE.z),
  yaw: INITIAL_ROVER_POSE.yaw,
  speedMps: 0,
};

export function MarsRover() {
  const cameraMode = useColonyStore((s) => s.cameraMode);
  const roverResetNonce = useColonyStore((s) => s.roverResetNonce);
  const headlightsOn = useColonyStore((s) => s.roverTelemetry.headlightsOn);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const photoMode = useColonyStore((s) => s.photoMode);
  const showIntro = useColonyStore((s) => s.showIntro);
  const setCameraMode = useColonyStore((s) => s.setCameraMode);
  const setRoverTelemetry = useColonyStore((s) => s.setRoverTelemetry);

  const [hovered, setHovered] = useState(false);

  const solarTex = useMemo(() => getSolarPanelTexture(), []);
  const particleTex = useMemo(() => getParticleSpriteTexture(), []);

  const roverGroupRef = useRef<THREE.Group>(null);
  const bodyTiltRef = useRef<THREE.Group>(null);
  const wheelSteerRefs = useRef<THREE.Group[]>([]);
  const wheelSpinRefs = useRef<THREE.Group[]>([]);
  const mastHeadRef = useRef<THREE.Group>(null);
  const headlightLeftRef = useRef<THREE.SpotLight>(null);
  const headlightRightRef = useRef<THREE.SpotLight>(null);
  const lightTargetLeftRef = useRef<THREE.Object3D>(null);
  const lightTargetRightRef = useRef<THREE.Object3D>(null);
  const brakeLightMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const dustWakeRef = useRef<THREE.Points>(null);

  const physics = useRef({
    x: INITIAL_ROVER_POSE.x,
    z: INITIAL_ROVER_POSE.z,
    yaw: INITIAL_ROVER_POSE.yaw,
    speed: 0,
    steer: 0,
    wheelSpin: 0,
    battery: 98,
    distance: 0,
    telemetryClock: 0,
    pitch: 0,
    roll: 0,
  });

  // Reset rover pose back into the Rover Garage bay when requested
  useEffect(() => {
    if (roverResetNonce === 0) return;
    physics.current.x = INITIAL_ROVER_POSE.x;
    physics.current.z = INITIAL_ROVER_POSE.z;
    physics.current.yaw = INITIAL_ROVER_POSE.yaw;
    physics.current.speed = 0;
    physics.current.steer = 0;
    physics.current.battery = 100;
    const h = getTerrainHeight(INITIAL_ROVER_POSE.x, INITIAL_ROVER_POSE.z);
    roverLivePose.position.set(INITIAL_ROVER_POSE.x, h, INITIAL_ROVER_POSE.z);
    roverLivePose.yaw = INITIAL_ROVER_POSE.yaw;
    roverLivePose.speedMps = 0;
  }, [roverResetNonce]);

  // Attach SpotLight targets cleanly inside rover group
  useEffect(() => {
    if (headlightLeftRef.current && lightTargetLeftRef.current) {
      headlightLeftRef.current.target = lightTargetLeftRef.current;
    }
    if (headlightRightRef.current && lightTargetRightRef.current) {
      headlightRightRef.current.target = lightTargetRightRef.current;
    }
  }, []);

  // Keyboard listener for rover controls (WASD / Arrows / C / R / L)
  useEffect(() => {
    const keys = new Set<string>();
    const syncKeys = () => {
      const store = useColonyStore.getState();
      if (store.cameraMode !== 'rover' || store.showIntro) return;
      store.setRoverInput('forward', keys.has('KeyW') || keys.has('ArrowUp'));
      store.setRoverInput('backward', keys.has('KeyS') || keys.has('ArrowDown'));
      store.setRoverInput('left', keys.has('KeyA') || keys.has('ArrowLeft'));
      store.setRoverInput('right', keys.has('KeyD') || keys.has('ArrowRight'));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const store = useColonyStore.getState();
      if (store.showIntro) return;

      if (store.cameraMode === 'rover') {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === 'KeyC' && !e.repeat) {
          store.cycleRoverCameraView();
        } else if (e.code === 'KeyR' && !e.repeat) {
          store.resetRover();
        } else if (e.code === 'KeyL' && !e.repeat) {
          store.toggleRoverHeadlights();
        }
        keys.add(e.code);
        syncKeys();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      syncKeys();
    };

    const onBlur = () => {
      keys.clear();
      const store = useColonyStore.getState();
      store.setRoverInput('forward', false);
      store.setRoverInput('backward', false);
      store.setRoverInput('left', false);
      store.setRoverInput('right', false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Dust wake particles behind wheels
  const wakeCount = 60;
  const wakePositions = useMemo(() => new Float32Array(wakeCount * 3), []);
  const wakeVelocities = useMemo(
    () =>
      Array.from({ length: wakeCount }, () => ({
        life: Math.random(),
        vx: (Math.random() - 0.5) * 1.5,
        vy: 0.45 + Math.random() * 0.95,
        vz: (Math.random() - 0.5) * 1.5,
      })),
    []
  );

  const normalTmp = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const state = useColonyStore.getState();
    const p = physics.current;
    const isDrivingMode = state.cameraMode === 'rover' && !state.showIntro;

    const throttle = isDrivingMode
      ? (state.roverInput.forward ? 1 : 0) - (state.roverInput.backward ? 1 : 0)
      : 0;
    const steerInput = isDrivingMode
      ? (state.roverInput.left ? 1 : 0) - (state.roverInput.right ? 1 : 0)
      : 0;

    const maxSpeed = 15.2; // ~55 km/h simulated exploration speed
    const maxReverse = -7.0;
    const accel = 13.8;
    const drag = 5.4;

    if (p.battery > 0.2 && throttle !== 0) {
      p.speed += throttle * accel * dt;
      p.speed = THREE.MathUtils.clamp(p.speed, maxReverse, maxSpeed);
    } else {
      if (Math.abs(p.speed) < 0.08) {
        p.speed = 0;
      } else {
        p.speed -= Math.sign(p.speed) * drag * dt;
      }
    }

    // Smooth steering angle with front + counter-rear wheel articulation
    p.steer = THREE.MathUtils.lerp(p.steer, steerInput * 0.45, dt * 8.8);
    if (Math.abs(p.speed) > 0.12) {
      const turnDir = p.speed >= 0 ? 1 : -1;
      p.yaw += p.steer * 1.9 * Math.min(1, Math.abs(p.speed) / 3.0) * turnDir * dt;
    }

    const dx = Math.sin(p.yaw) * p.speed * dt;
    const dz = Math.cos(p.yaw) * p.speed * dt;
    const nextX = p.x + dx;
    const nextZ = p.z + dz;

    const resolved = resolveWorldCollision(nextX, nextZ, 1.85);
    const actualMove = Math.hypot(resolved.x - p.x, resolved.z - p.z);
    if (resolved.collided) {
      p.speed *= 0.35;
    }
    p.x = resolved.x;
    p.z = resolved.z;
    p.distance += actualMove;

    p.wheelSpin += (p.speed * dt) / 0.46;

    const groundY = getTerrainHeight(p.x, p.z);
    getTerrainNormal(p.x, p.z, normalTmp);
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);
    const pitchTarget = -Math.asin(
      THREE.MathUtils.clamp(normalTmp.x * fwdX + normalTmp.z * fwdZ, -0.5, 0.5)
    );
    const rollTarget = Math.asin(
      THREE.MathUtils.clamp(normalTmp.x * rightX + normalTmp.z * rightZ, -0.5, 0.5)
    );
    p.pitch = THREE.MathUtils.lerp(p.pitch, pitchTarget, dt * 8);
    p.roll = THREE.MathUtils.lerp(p.roll, rollTarget, dt * 8);

    // Battery drain & inductive charging inside Rover Garage bay ([0, 0, 31.2]) or near Solar Farm
    const nearGaragePad = Math.hypot(p.x - 0, p.z - 31.2) < 4.5;
    const nearSolar = Math.hypot(p.x - -36, p.z - 24) < 16.5;
    const solarCharging =
      state.weatherMode === 'clear' && state.sunTimeHours >= 7.5 && state.sunTimeHours <= 17.5;
    const charging = nearGaragePad || nearSolar;

    if (charging) {
      p.battery = Math.min(100, p.battery + dt * 7.5);
    } else if (Math.abs(p.speed) > 0.2) {
      p.battery = Math.max(0, p.battery - dt * Math.abs(p.speed) * 0.042);
    } else if (solarCharging) {
      p.battery = Math.min(100, p.battery + dt * 0.45);
    }

    if (roverGroupRef.current) {
      roverGroupRef.current.position.set(p.x, groundY, p.z);
      roverGroupRef.current.rotation.set(0, p.yaw, 0);
    }
    if (bodyTiltRef.current) {
      bodyTiltRef.current.rotation.set(p.pitch, 0, p.roll);
    }

    // Update 6 wheels (front steer, rear counter-steer, spin, and subtle suspension travel)
    wheelSteerRefs.current.forEach((wg, i) => {
      if (!wg) return;
      if (i < 2) wg.rotation.y = p.steer;
      else if (i >= 4) wg.rotation.y = -p.steer * 0.58;
      else wg.rotation.y = 0;

      // Micro rocker-bogie vertical travel over rough Martian terrain
      const bump = Math.abs(p.speed) > 0.5 ? Math.sin(p.wheelSpin * 2.2 + i * 1.3) * 0.025 : 0;
      wg.position.y = 0.46 + bump;
    });
    wheelSpinRefs.current.forEach((w) => {
      if (w) w.rotation.x = p.wheelSpin;
    });

    // Brake/Reverse tail light intensity flare
    const brakingOrReversing = throttle < 0;
    brakeLightMatsRef.current.forEach((mat) => {
      if (mat) mat.emissiveIntensity = brakingOrReversing ? 4.2 : 1.5;
    });

    if (mastHeadRef.current) {
      mastHeadRef.current.rotation.y =
        state.cameraMode === 'rover' ? p.steer * 0.48 : Math.sin(t * 0.85) * 0.42;
    }

    if (dustWakeRef.current) {
      const moving = Math.abs(p.speed) > 1.1;
      dustWakeRef.current.visible = moving || wakeVelocities.some((v) => v.life > 0.05);
      const attr = dustWakeRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < wakeCount; i++) {
        const wv = wakeVelocities[i];
        wv.life -= dt * 1.45;
        if (wv.life <= 0 && moving) {
          wv.life = 0.65 + Math.random() * 0.35;
          const side = i % 2 === 0 ? -1.15 : 1.15;
          arr[i * 3] = side + (Math.random() - 0.5) * 0.35;
          arr[i * 3 + 1] = 0.25;
          arr[i * 3 + 2] = -1.45 + (Math.random() - 0.5) * 0.4;
        } else if (wv.life > 0) {
          arr[i * 3] += wv.vx * dt;
          arr[i * 3 + 1] += wv.vy * dt;
          arr[i * 3 + 2] += (-Math.sign(p.speed || 1) * 1.7 + wv.vz) * dt;
        } else {
          arr[i * 3 + 1] = -20;
        }
      }
      attr.needsUpdate = true;
    }

    roverLivePose.position.set(p.x, groundY, p.z);
    roverLivePose.yaw = p.yaw;
    roverLivePose.speedMps = p.speed;

    audioEngine.updateRoverSpeed(p.speed, isDrivingMode);

    p.telemetryClock += dt;
    if (p.telemetryClock >= 0.1) {
      p.telemetryClock = 0;
      setRoverTelemetry({
        x: p.x,
        y: groundY,
        z: p.z,
        yaw: p.yaw,
        speedKmh: Math.abs(p.speed) * 3.6,
        battery: p.battery,
        distanceMeters: p.distance,
        pitchDeg: THREE.MathUtils.radToDeg(p.pitch),
        charging,
      });
    }
  });

  const isDarkOrStorm =
    sunTimeHours < 6.8 || sunTimeHours > 17.6 || weatherMode === 'storm' || weatherMode === 'sunset';

  const wheelPositions: Array<[number, number, number]> = [
    [-1.18, 0.46, 1.35],
    [1.18, 0.46, 1.35],
    [-1.24, 0.46, 0.0],
    [1.24, 0.46, 0.0],
    [-1.18, 0.46, -1.35],
    [1.18, 0.46, -1.35],
  ];

  const handleRoverClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6 || cameraMode === 'rover' || showIntro) return;
    e.stopPropagation();
    setHovered(false);
    document.body.style.cursor = 'auto';
    setCameraMode('rover');
  };

  return (
    <group
      ref={roverGroupRef}
      position={[INITIAL_ROVER_POSE.x, 0, INITIAL_ROVER_POSE.z]}
      onClick={handleRoverClick}
      onPointerOver={(e) => {
        if (cameraMode !== 'rover' && !showIntro) {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={bodyTiltRef}>
        {/* Main Armored Chassis & Gold Kapton Thermal Foil */}
        <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.68, 0.58, 2.95]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.58} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow>
          <boxGeometry args={[1.48, 0.35, 2.65]} />
          <meshStandardMaterial color="#d97706" metalness={0.86} roughness={0.26} />
        </mesh>

        {/* Pressurized Crew/Sensor Canopy Visor */}
        <mesh position={[0, 1.26, 0.85]} rotation={[0.25, 0, 0]} castShadow>
          <boxGeometry args={[1.28, 0.32, 0.85]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            metalness={0.25}
            roughness={0.12}
            transparent
            opacity={0.78}
          />
        </mesh>

        {/* Top Solar Wing Deck */}
        <mesh position={[0, 1.25, -0.35]} castShadow>
          <boxGeometry args={[1.84, 0.08, 1.75]} />
          <meshStandardMaterial map={solarTex} metalness={0.58} roughness={0.24} />
        </mesh>

        {/* Rear RTG Nuclear Finned Radiator */}
        <mesh position={[0, 1.12, -1.58]} rotation={[-0.45, 0, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.32, 0.95, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.34} />
        </mesh>

        {/* Stereo Camera & LiDAR Mast */}
        <mesh position={[0.46, 1.78, 0.95]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 1.15, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} />
        </mesh>
        <group ref={mastHeadRef} position={[0.46, 2.38, 0.95]}>
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.24, 0.32]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.5} roughness={0.3} />
          </mesh>
          {[-0.13, 0.13].map((lx, idx) => (
            <mesh key={idx} position={[lx, 0, 0.17]}>
              <cylinderGeometry args={[0.06, 0.06, 0.05, 12]} />
              <meshStandardMaterial
                color="#00f0ff"
                emissive="#00f0ff"
                emissiveIntensity={2.6}
              />
            </mesh>
          ))}
        </group>

        {/* Front Articulated Core-Drill Sample Arm */}
        <mesh position={[-0.56, 0.95, 1.68]} rotation={[0.45, 0, 0]} castShadow>
          <boxGeometry args={[0.14, 0.14, 0.88]} />
          <meshStandardMaterial color="#f97316" metalness={0.62} roughness={0.38} />
        </mesh>

        {/* Rocker-Bogie Suspension Struts */}
        {[-0.96, 0.96].map((sx, idx) => (
          <group key={idx} position={[sx, 0.68, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 2.75, 8]} />
              <meshStandardMaterial color="#64748b" metalness={0.85} />
            </mesh>
          </group>
        ))}

        {/* 6 Independently Rotating & Steering Titanium-Mesh Wheels */}
        {wheelPositions.map(([wx, wy, wz], idx) => (
          <group
            key={idx}
            ref={(el) => {
              if (el) wheelSteerRefs.current[idx] = el;
            }}
            position={[wx, wy, wz]}
          >
            <group
              ref={(el) => {
                if (el) wheelSpinRefs.current[idx] = el;
              }}
            >
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.46, 0.46, 0.36, 16]} />
                <meshStandardMaterial color="#1e293b" roughness={0.82} metalness={0.38} />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.26, 0.26, 0.39, 10]} />
                <meshStandardMaterial color="#f97316" metalness={0.72} roughness={0.32} />
              </mesh>
              {/* Wheel Spoke Bar so spin is super crisp & visible */}
              <mesh>
                <boxGeometry args={[0.4, 0.08, 0.72]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Front LED Headlights + Real SpotLights */}
        <object3D ref={lightTargetLeftRef} position={[-0.58, -0.6, 16]} />
        <object3D ref={lightTargetRightRef} position={[0.58, -0.6, 16]} />
        {[-0.58, 0.58].map((hx, idx) => (
          <group key={idx} position={[hx, 0.94, 1.49]}>
            <mesh>
              <boxGeometry args={[0.25, 0.14, 0.06]} />
              <meshStandardMaterial
                color={headlightsOn ? '#e0f7ff' : '#334155'}
                emissive={headlightsOn ? '#7dd3fc' : '#000000'}
                emissiveIntensity={headlightsOn ? 3.6 : 0}
              />
            </mesh>
            {headlightsOn && (
              <mesh position={[0, -0.25, 4.1]} rotation={[-Math.PI / 2 - 0.07, 0, 0]} raycast={() => null}>
                <coneGeometry args={[1.5, 8.0, 16, 1, true]} />
                <meshBasicMaterial
                  color="#bae6fd"
                  transparent
                  opacity={isDarkOrStorm ? 0.17 : 0.055}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}
          </group>
        ))}

        <spotLight
          ref={headlightLeftRef}
          position={[-0.58, 0.96, 1.54]}
          angle={0.46}
          penumbra={0.55}
          intensity={headlightsOn ? (isDarkOrStorm ? 60 : 24) : 0}
          distance={48}
          color="#d8f4ff"
        />
        <spotLight
          ref={headlightRightRef}
          position={[0.58, 0.96, 1.54]}
          angle={0.46}
          penumbra={0.55}
          intensity={headlightsOn ? (isDarkOrStorm ? 60 : 24) : 0}
          distance={48}
          color="#d8f4ff"
        />

        {/* Rear Tail / Dynamic Brake Lights */}
        {[-0.6, 0.6].map((tx, idx) => (
          <mesh key={idx} position={[tx, 0.94, -1.49]}>
            <boxGeometry args={[0.24, 0.12, 0.05]} />
            <meshStandardMaterial
              ref={(el) => {
                if (el) brakeLightMatsRef.current[idx] = el;
              }}
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={isDarkOrStorm ? 2.6 : 1.5}
            />
          </mesh>
        ))}

        {/* Tire Dust Wake Particles */}
        <points ref={dustWakeRef} visible={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[wakePositions, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={particleTex}
            size={1.1}
            color="#d9885e"
            transparent
            opacity={0.5}
            depthWrite={false}
          />
        </points>

        {/* Hover Prompt when inspecting in Orbital Mode */}
        {hovered && cameraMode !== 'rover' && !photoMode && !showIntro && (
          <Html position={[0, 3.3, 0]} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
            <div className="hud-panel-amber px-2.5 py-1 rounded-lg whitespace-nowrap shadow-xl">
              <div className="text-[9px] font-mono-tech text-orange-300 tracking-widest">
                VEH-06 // PATHFINDER-99
              </div>
              <div className="text-xs font-display font-bold text-white">
                CLICK TO DRIVE ROVER
              </div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
