import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { useApp } from '../app/store';
import { CAMERA_PRESETS, type CameraPresetId } from '../data/components';

interface CameraRigProps {
  defaultPreset?: CameraPresetId;
}

export function CameraRig({ defaultPreset = 'exterior' }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const camReq = useApp((s) => s.camera);
  const autoRotate = useApp((s) => s.autoRotate);
  const reducedMotion = useApp((s) => s.reducedMotion);

  const goalPos = useRef(new THREE.Vector3(...CAMERA_PRESETS[defaultPreset].position));
  const goalTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS[defaultPreset].target));
  const transitioning = useRef(false);
  const mounted = useRef(false);

  // Set initial camera once
  useEffect(() => {
    const p = CAMERA_PRESETS[defaultPreset];
    camera.position.set(...p.position);
    if (controlsRef.current) {
      controlsRef.current.target.set(...p.target);
      controlsRef.current.update();
    }
    mounted.current = true;
  }, [camera, defaultPreset]);

  // Respond to camera preset / focus transitions
  const initialNonce = useRef(camReq.nonce);
  useEffect(() => {
    if (!mounted.current) return;
    if (camReq.nonce === initialNonce.current) return;
    const spec = camReq.preset ? CAMERA_PRESETS[camReq.preset] : camReq.custom;
    if (!spec) return;
    goalPos.current.set(...spec.position);
    goalTarget.current.set(...spec.target);
    if (reducedMotion) {
      camera.position.copy(goalPos.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(goalTarget.current);
        controlsRef.current.update();
      }
      transitioning.current = false;
    } else {
      transitioning.current = true;
    }
  }, [camReq, camera, reducedMotion]);

  useFrame((_, dt) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (transitioning.current) {
      const k = Math.min(1, dt * 5.2);
      camera.position.lerp(goalPos.current, k);
      ctrl.target.lerp(goalTarget.current, k);
      if (
        camera.position.distanceTo(goalPos.current) < 0.025 &&
        ctrl.target.distanceTo(goalTarget.current) < 0.02
      ) {
        transitioning.current = false;
      }
    }
    ctrl.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2.6}
      maxDistance={15}
      maxPolarAngle={Math.PI * 0.52}
      minPolarAngle={0.12}
      autoRotate={autoRotate && !reducedMotion && !transitioning.current}
      autoRotateSpeed={0.55}
      onStart={() => {
        transitioning.current = false;
        if (useApp.getState().autoRotate) {
          useApp.setState({ autoRotate: false });
        }
      }}
    />
  );
}
