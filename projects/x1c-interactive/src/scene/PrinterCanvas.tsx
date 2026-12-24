import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useApp, useT } from '../app/store';
import type { CameraPresetId } from '../data/components';
import { CameraRig } from './CameraRig';
import { X1CModel } from './X1CModel';

function checkWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<
  { fallback: (reset: () => void) => ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  reset = () => this.setState({ failed: false });
  render() {
    if (this.state.failed) return this.props.fallback(this.reset);
    return this.props.children;
  }
}

interface PrinterCanvasProps {
  defaultPreset?: CameraPresetId;
  paused?: boolean;
  className?: string;
}

export function PrinterCanvas({
  defaultPreset = 'exterior',
  paused = false,
  className = '',
}: PrinterCanvasProps) {
  const { t } = useT();
  const lite = useApp((s) => s.lite);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [webglOk, setWebglOk] = useState(() => checkWebGL());

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: '120px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const renderFallback = (onRetry?: () => void) => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#0d1218] p-6 text-center">
      <img
        src="./images/x1c-front.jpg"
        alt="Bambu Lab X1-Carbon reference"
        className="max-h-64 rounded-xl border border-white/10 object-contain shadow-lg"
      />
      <div className="flex max-w-md items-start gap-2.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-left text-xs text-amber-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <span>{t('webglFail')}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={() => {
            setWebglOk(checkWebGL());
            onRetry();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('retry')}
        </button>
      )}
    </div>
  );

  if (!webglOk) {
    return (
      <div ref={wrapRef} className={`relative h-full w-full overflow-hidden ${className}`}>
        {renderFallback(() => setWebglOk(checkWebGL()))}
      </div>
    );
  }

  const active = inView && !paused;

  return (
    <div
      ref={wrapRef}
      className={`relative h-full w-full overflow-hidden select-none bg-[radial-gradient(ellipse_at_center,#182230_0%,#0b0f16_72%)] ${className}`}
    >
      <SceneErrorBoundary fallback={renderFallback}>
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#0b0f14] text-sm text-slate-300">
              <span className="mr-2.5 inline-block h-4 w-4 animate-spin rounded-full border-2 border-teal-400 border-t-transparent" />
              {t('loading3d')}
            </div>
          }
        >
          <Canvas
            frameloop={active ? 'always' : 'never'}
            shadows={!lite}
            dpr={lite ? [1, 1.5] : [1.25, 2]}
            camera={{ fov: 34, near: 0.1, far: 60, position: [6.4, 5.1, 7.8] }}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.12,
            }}
            onPointerMissed={(e) => {
              if (e.type === 'click') {
                useApp.setState({ selectedPart: null, isolate: false });
              }
            }}
          >
            {/* Studio multi-softbox lighting for silky metallic & clearcoat glass reflections */}
            <ambientLight intensity={0.48} />
            <hemisphereLight args={['#eef5ff', '#1b2430', 0.72]} />
            <directionalLight
              position={[6.5, 9.5, 7.5]}
              intensity={1.75}
              castShadow={!lite}
              shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]}
              shadow-bias={-0.0002}
            />
            <directionalLight position={[-6.5, 5.5, 4.5]} intensity={0.85} color="#dcebff" />
            <directionalLight position={[0, 4.5, -7.5]} intensity={0.65} color="#8fe8ff" />

            <Environment resolution={256} frames={1}>
              {/* Overhead studio softbox */}
              <Lightformer intensity={2.4} position={[0, 8, 2]} scale={[12, 6, 1]} rotation={[Math.PI / 2, 0, 0]} color="#ffffff" />
              {/* Front-left key softbox */}
              <Lightformer intensity={1.8} position={[-6.5, 3.5, 5.5]} scale={[7, 5, 1]} rotation={[0, Math.PI / 3.2, 0]} color="#f4f8ff" />
              {/* Front-right fill softbox */}
              <Lightformer intensity={1.5} position={[6.8, 3.2, 5.0]} scale={[7, 5, 1]} rotation={[0, -Math.PI / 3.2, 0]} color="#eef4fc" />
              {/* Subtle rear rim highlight */}
              <Lightformer intensity={1.3} position={[0, 3.5, -7]} scale={[9, 4, 1]} rotation={[0, 0, 0]} color="#7ee8fa" />
            </Environment>

            {/* Sleek Studio Turntable Pedestal */}
            <group position={[0, -0.055, 0]}>
              <mesh receiveShadow>
                <cylinderGeometry args={[3.55, 3.72, 0.1, 64]} />
                <meshStandardMaterial color="#121821" roughness={0.62} metalness={0.35} />
              </mesh>
              <mesh position={[0, 0.051, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[3.46, 3.52, 64]} />
                <meshBasicMaterial color="#2ee6d6" transparent opacity={0.32} />
              </mesh>
            </group>

            {!lite && (
              <ContactShadows
                position={[0, 0.002, 0]}
                opacity={0.62}
                scale={9.5}
                blur={2.1}
                far={5}
                frames={1}
              />
            )}

            <X1CModel />
            <CameraRig defaultPreset={defaultPreset} />
          </Canvas>
        </Suspense>
      </SceneErrorBoundary>
    </div>
  );
}
