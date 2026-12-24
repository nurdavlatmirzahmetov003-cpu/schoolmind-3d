import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function AutonomousDrones() {
  const aerialRefs = useRef<THREE.Group[]>([]);
  const groundRefs = useRef<THREE.Group[]>([]);
  const rotorRefs = useRef<THREE.Mesh[]>([]);

  const aerialRoutes = useMemo(
    () => [
      { cx: 0, cz: -4, rx: 28, rz: 22, alt: 13.5, speed: 0.34, phase: 0, color: '#00f0ff' },
      { cx: 6, cz: 4, rx: 43, rz: 30, alt: 16.8, speed: -0.24, phase: 2.1, color: '#ff6b2c' },
      { cx: -14, cz: -12, rx: 25, rz: 20, alt: 11.8, speed: 0.4, phase: 4.2, color: '#38bdf8' },
      { cx: 24, cz: 8, rx: 26, rz: 22, alt: 14.5, speed: -0.31, phase: 1.1, color: '#22c55e' },
    ],
    []
  );

  const groundRoutes = useMemo(
    () => [
      { p1: new THREE.Vector3(-4, 0.14, 18), p2: new THREE.Vector3(-28, 0.14, 21), speed: 0.22, phase: 0.1 },
      { p1: new THREE.Vector3(4, 0.14, 18), p2: new THREE.Vector3(31, 0.14, 21), speed: 0.19, phase: 0.6 },
      { p1: new THREE.Vector3(-12, 0.14, -18), p2: new THREE.Vector3(12, 0.14, -18), speed: 0.24, phase: 1.2 },
    ],
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    aerialRoutes.forEach((route, i) => {
      const grp = aerialRefs.current[i];
      if (!grp) return;
      const a = t * route.speed + route.phase;
      const nextA = a + 0.05 * Math.sign(route.speed);

      const x = route.cx + Math.cos(a) * route.rx;
      const z = route.cz + Math.sin(a) * route.rz;
      const y = route.alt + Math.sin(t * 2.1 + i) * 0.7;

      const nx = route.cx + Math.cos(nextA) * route.rx;
      const nz = route.cz + Math.sin(nextA) * route.rz;

      grp.position.set(x, y, z);
      grp.lookAt(nx, y, nz);
    });

    rotorRefs.current.forEach((r) => {
      if (r) r.rotation.y = t * 26;
    });

    groundRoutes.forEach((route, i) => {
      const bot = groundRefs.current[i];
      if (!bot) return;
      const raw = (t * route.speed + route.phase) % 2;
      const alpha = raw <= 1 ? raw : 2 - raw;
      const dirForward = raw <= 1;
      bot.position.lerpVectors(route.p1, route.p2, alpha);
      bot.lookAt(dirForward ? route.p2 : route.p1);
    });
  });

  return (
    <group>
      {/* 4 Flying Autonomous Survey Quad-Drones */}
      {aerialRoutes.map((route, i) => (
        <group
          key={`drone-${i}`}
          ref={(el) => {
            if (el) aerialRefs.current[i] = el;
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.92, 0.35, 1.38]} />
            <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.72]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial
              color={route.color}
              emissive={route.color}
              emissiveIntensity={2.8}
            />
          </mesh>
          {[
            [-0.76, 0.1, 0.56],
            [0.76, 0.1, 0.56],
            [-0.76, 0.1, -0.56],
            [0.76, 0.1, -0.56],
          ].map(([ax, ay, az], rIdx) => (
            <group key={rIdx} position={[ax, ay, az]}>
              <mesh>
                <torusGeometry args={[0.32, 0.04, 6, 16]} />
                <meshStandardMaterial color="#475569" metalness={0.85} />
              </mesh>
              <mesh
                ref={(el) => {
                  if (el) rotorRefs.current[i * 4 + rIdx] = el;
                }}
              >
                <boxGeometry args={[0.56, 0.02, 0.08]} />
                <meshBasicMaterial color={route.color} transparent opacity={0.78} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, -2.6, 0.4]}>
            <coneGeometry args={[1.45, 5.2, 14, 1, true]} />
            <meshBasicMaterial
              color={route.color}
              transparent
              opacity={0.09}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* 3 Ground Autonomous Utility Courier Bots */}
      {groundRoutes.map((_, i) => (
        <group
          key={`bot-${i}`}
          ref={(el) => {
            if (el) groundRefs.current[i] = el;
          }}
        >
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[0.92, 0.42, 1.32]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.52} roughness={0.34} />
          </mesh>
          <mesh position={[0, 0.72, -0.25]}>
            <boxGeometry args={[0.52, 0.26, 0.52]} />
            <meshStandardMaterial color="#ff6b2c" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.55, 0.67]}>
            <boxGeometry args={[0.52, 0.1, 0.06]} />
            <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={2.4} />
          </mesh>
          {[
            [-0.5, 0.2, 0.45],
            [0.5, 0.2, 0.45],
            [-0.5, 0.2, -0.45],
            [0.5, 0.2, -0.45],
          ].map(([wx, wy, wz], wIdx) => (
            <mesh key={wIdx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.2, 0.2, 0.14, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.8} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
