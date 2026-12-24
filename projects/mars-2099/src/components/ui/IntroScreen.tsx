import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Rocket, Compass, Radio, ShieldCheck } from 'lucide-react';
import { useColonyStore } from '../../store/useColonyStore';
import { getMarsGlobeTexture } from '../../utils/proceduralTextures';

function HolographicMarsGlobe() {
  const globeRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const satRef = useRef<THREE.Mesh>(null);

  const marsTex = useMemo(() => getMarsGlobeTexture(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (globeRef.current) {
      globeRef.current.rotation.y = t * 0.22;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.28;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.18;
    }
    if (satRef.current) {
      const a = t * 0.9;
      satRef.current.position.set(Math.cos(a) * 2.55, Math.sin(a * 0.6) * 0.7, Math.sin(a) * 2.55);
    }
  });

  return (
    <group>
      <ambientLight intensity={0.65} color="#ffd0b8" />
      <directionalLight position={[5, 3, 4]} intensity={2.4} color="#ffe4d0" />
      <pointLight position={[-4, -2, 3]} intensity={1.8} color="#00f0ff" />

      <Stars radius={45} depth={20} count={900} factor={2.5} fade speed={0.4} />

      {/* Textured Mars Sphere */}
      <mesh ref={globeRef}>
        <sphereGeometry args={[1.65, 48, 48]} />
        <meshStandardMaterial
          map={marsTex}
          roughness={0.72}
          metalness={0.12}
          emissive="#4a180d"
          emissiveIntensity={0.32}
        />
      </mesh>

      {/* Holographic Cyan Wireframe Cage */}
      <mesh rotation={[0.15, 0, 0.2]}>
        <sphereGeometry args={[1.72, 24, 16]} />
        <meshBasicMaterial color="#00f0ff" wireframe transparent opacity={0.16} />
      </mesh>

      {/* Atmospheric Rim Halo */}
      <mesh>
        <sphereGeometry args={[1.82, 32, 32]} />
        <meshBasicMaterial
          color="#ff6b2c"
          transparent
          opacity={0.12}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Orbital Telemetry Rings */}
      <mesh ref={ring1Ref} rotation={[1.18, 0.35, 0]}>
        <torusGeometry args={[2.32, 0.014, 8, 96]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.7} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[1.45, -0.45, 0]}>
        <torusGeometry args={[2.68, 0.01, 8, 96]} />
        <meshBasicMaterial color="#ff6b2c" transparent opacity={0.55} />
      </mesh>

      {/* Orbiting Relay Beacon */}
      <mesh ref={satRef}>
        <sphereGeometry args={[0.065, 12, 12]} />
        <meshBasicMaterial color="#00f0ff" />
      </mesh>
    </group>
  );
}

export function IntroScreen() {
  const showIntro = useColonyStore((s) => s.showIntro);
  const dismissIntro = useColonyStore((s) => s.dismissIntro);

  if (!showIntro) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#060811]/92 via-[#090910]/88 to-[#1c0a07]/92 backdrop-blur-md p-4 md:p-8">
      <div className="relative w-full max-w-5xl hud-panel hud-brackets rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 border border-cyan-400/35 shadow-2xl">
        {/* Left: Interactive 3D Rotating Holographic Mars */}
        <div className="relative h-64 sm:h-80 md:h-[470px] bg-gradient-to-b from-slate-950/70 to-[#140909]/80 border-b md:border-b-0 md:border-r border-cyan-400/20">
          <Canvas camera={{ position: [0, 0.4, 5.2], fov: 42 }}>
            <HolographicMarsGlobe />
            <OrbitControls enableZoom={false} enablePan={false} autoRotate={false} />
          </Canvas>

          {/* Holographic Globe HUD Overlay */}
          <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2 text-[11px] font-mono-tech tracking-widest text-cyan-300/90">
            <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-hud-pulse" />
            ORBITAL HOLO-PROJECTION // JEZERO BASIN
          </div>
          <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex justify-between text-[11px] font-mono-tech text-slate-300/80">
            <span>LAT 18.38° N</span>
            <span>LON 77.58° E</span>
            <span className="text-amber-400">DRAG GLOBE TO INSPECT</span>
          </div>
        </div>

        {/* Right: Mission Briefing & Launch */}
        <div className="p-6 sm:p-8 md:p-10 flex flex-col justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-mono-tech tracking-widest mb-4">
              <Radio className="w-3.5 h-3.5" />
              SOL 412 // ARES PRIME COLONY
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-black tracking-wider text-white leading-tight">
              MARS <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-orange-400">2099</span>
            </h1>
            <p className="mt-2 text-lg sm:text-xl font-medium text-cyan-200/90 tracking-wide">
              Explore the Future of Humanity
            </p>

            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              Welcome to <strong className="text-white">Ares Prime</strong> — humanity’s first
              self-sustaining Martian city. Inspect pressurized geodesic habitats, walk inside
              scientific domes, pilot the <span className="text-orange-300">Pathfinder-99</span>{' '}
              rover across craters, and command Martian weather and orbital landings in real-time 3D.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-slate-900/60 border border-slate-700/60 p-3 flex items-start gap-2.5">
                <Compass className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">360° & First-Person</div>
                  <div className="text-slate-400">Orbit, enter 3 interiors, walk freely</div>
                </div>
              </div>
              <div className="rounded-lg bg-slate-900/60 border border-slate-700/60 p-3 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">6x6 Rover & Storms</div>
                  <div className="text-slate-400">Drive craters & trigger Ares-IX landing</div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={() => dismissIntro(true)}
              className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 hover:from-cyan-400 hover:to-sky-400 text-slate-950 font-display font-bold text-sm tracking-wider shadow-[0_0_25px_rgba(0,240,255,0.4)] transition-all cursor-pointer active:scale-[0.98]"
            >
              <Rocket className="w-4 h-4" />
              LAUNCH EXPEDITION
            </button>
            <button
              onClick={() => dismissIntro(false)}
              className="px-5 py-3.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 border border-slate-600/60 text-slate-200 font-display font-semibold text-xs tracking-wider transition-all cursor-pointer"
            >
              SKIP FLYOVER
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
