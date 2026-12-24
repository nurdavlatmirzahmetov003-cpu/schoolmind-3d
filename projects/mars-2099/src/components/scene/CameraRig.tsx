import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  DEFAULT_OVERVIEW_CAM,
  DEFAULT_OVERVIEW_TARGET,
  useColonyStore,
} from '../../store/useColonyStore';
import { BUILDINGS } from '../../data/colonyData';
import { getTerrainHeight, resolveWorldCollision } from '../../utils/terrain';
import { roverLivePose } from './MarsRover';

export function CameraRig() {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  const cameraMode = useColonyStore((s) => s.cameraMode);
  const roverCameraView = useColonyStore((s) => s.roverCameraView);
  const autoTurntable = useColonyStore((s) => s.autoTurntable);
  const cameraGoal = useColonyStore((s) => s.cameraGoal);
  const showIntro = useColonyStore((s) => s.showIntro);

  const animState = useRef({
    active: false,
    progress: 0,
    lastNonce: 0,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(...DEFAULT_OVERVIEW_CAM),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(...DEFAULT_OVERVIEW_TARGET),
    flyoverTime: 0,
    fpsYaw: 0,
    fpsPitch: 0,
    fpsDragActive: false,
    lastPointerX: 0,
    lastPointerY: 0,
    trackerClock: 0,
    walkBobPhase: 0,
    roverCamInitialized: false,
  });

  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpTarget = useMemo(() => new THREE.Vector3(), []);

  // Trigger smooth camera transition whenever cameraGoal.nonce increments
  useEffect(() => {
    if (cameraGoal.nonce === animState.current.lastNonce) return;
    animState.current.lastNonce = cameraGoal.nonce;
    animState.current.startPos.copy(camera.position);
    animState.current.endPos.set(...cameraGoal.position);
    if (controlsRef.current) {
      animState.current.startTarget.copy(controlsRef.current.target);
    } else {
      animState.current.startTarget.set(0, 2, 0);
    }
    animState.current.endTarget.set(...cameraGoal.target);
    animState.current.progress = 0;
    animState.current.active = true;

    // Align FPS / Interior yaw & pitch cleanly toward target
    const lookDir = new THREE.Vector3().subVectors(
      animState.current.endTarget,
      animState.current.endPos
    );
    animState.current.fpsYaw = Math.atan2(-lookDir.x, -lookDir.z);
    animState.current.fpsPitch = Math.atan2(
      lookDir.y,
      Math.hypot(lookDir.x, lookDir.z)
    );
  }, [cameraGoal, camera]);

  // Reset flyover timer when entering flyover mode; initialize rover camera cleanly
  useEffect(() => {
    if (cameraMode === 'flyover') {
      animState.current.flyoverTime = 0;
    }
    if (cameraMode === 'rover') {
      animState.current.roverCamInitialized = false;
      if (roverCameraView === 'orbit') {
        const rPos = roverLivePose.position;
        const rYaw = roverLivePose.yaw;
        camera.position.set(
          rPos.x - Math.sin(rYaw) * 9.8 + 4.2,
          rPos.y + 5.4,
          rPos.z - Math.cos(rYaw) * 9.8
        );
        if (controlsRef.current) {
          controlsRef.current.target.set(rPos.x, rPos.y + 1.15, rPos.z);
          controlsRef.current.update();
        }
      }
    }
  }, [cameraMode, roverCameraView, camera]);

  // FPS & Interior drag-look + WASD/Arrow movement + Escape shortcut listeners
  useEffect(() => {
    const dom = gl.domElement;
    const keys = new Set<string>();

    const syncFpsKeys = () => {
      const store = useColonyStore.getState();
      if (store.cameraMode !== 'fps' && store.cameraMode !== 'interior') return;
      store.setFpsInput('forward', keys.has('KeyW') || keys.has('ArrowUp'));
      store.setFpsInput('backward', keys.has('KeyS') || keys.has('ArrowDown'));
      store.setFpsInput('left', keys.has('KeyA') || keys.has('ArrowLeft'));
      store.setFpsInput('right', keys.has('KeyD') || keys.has('ArrowRight'));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const store = useColonyStore.getState();
      if (store.showIntro) return;

      if (e.code === 'Escape') {
        if (store.photoMode) {
          store.setPhotoMode(false);
        } else if (store.infoMode) {
          store.setInfoMode(false);
        } else if (store.enteredBuildingId) {
          store.exitBuilding();
        } else if (store.cameraMode === 'rover' || store.cameraMode === 'fps') {
          store.setCameraMode('orbit');
        } else if (store.selectedBuildingId) {
          store.selectBuilding(null, false);
        }
        return;
      }

      if (store.cameraMode === 'fps' || store.cameraMode === 'interior') {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        keys.add(e.code);
        syncFpsKeys();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      syncFpsKeys();
    };

    const onPointerDown = (e: PointerEvent) => {
      const store = useColonyStore.getState();
      if (store.cameraMode === 'flyover') {
        store.setCameraMode('orbit');
        animState.current.active = false;
      } else if (store.cameraMode === 'orbit') {
        // Hand immediate OrbitControls control back to user if they drag mid-tween
        animState.current.active = false;
      }

      if (store.cameraMode === 'fps' || store.cameraMode === 'interior') {
        animState.current.fpsDragActive = true;
        animState.current.lastPointerX = e.clientX;
        animState.current.lastPointerY = e.clientY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const store = useColonyStore.getState();
      if (
        !animState.current.fpsDragActive ||
        (store.cameraMode !== 'fps' && store.cameraMode !== 'interior')
      ) {
        return;
      }
      const dx = e.clientX - animState.current.lastPointerX;
      const dy = e.clientY - animState.current.lastPointerY;
      animState.current.lastPointerX = e.clientX;
      animState.current.lastPointerY = e.clientY;

      animState.current.fpsYaw -= dx * 0.0045;
      animState.current.fpsPitch = THREE.MathUtils.clamp(
        animState.current.fpsPitch - dy * 0.004,
        -Math.PI * 0.42,
        Math.PI * 0.42
      );
    };

    const onPointerUp = () => {
      animState.current.fpsDragActive = false;
    };

    const onWheel = () => {
      const store = useColonyStore.getState();
      if (store.cameraMode === 'flyover') {
        store.setCameraMode('orbit');
      }
      if (store.cameraMode === 'orbit') {
        animState.current.active = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const state = useColonyStore.getState();
    const anim = animState.current;

    // 0. Intro background slow scenic orbit while holographic Mars overlay is active
    if (state.showIntro) {
      const a = clock.getElapsedTime() * 0.09;
      camera.position.set(Math.cos(a) * 76, 38, Math.sin(a) * 76);
      camera.lookAt(0, 4, 0);
      return;
    }

    // 1. Cinematic Opening Camera Flyover across Ares Prime & Spaceport Touchdown
    if (state.cameraMode === 'flyover') {
      anim.flyoverTime += dt;
      const duration = 5.0;
      const t = Math.min(1, anim.flyoverTime / duration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const angle = THREE.MathUtils.lerp(-2.15, 0.69, ease);
      const radius = THREE.MathUtils.lerp(
        134,
        Math.hypot(DEFAULT_OVERVIEW_CAM[0], DEFAULT_OVERVIEW_CAM[2]),
        ease
      );
      const height = THREE.MathUtils.lerp(58, DEFAULT_OVERVIEW_CAM[1], ease);

      camera.position.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
      tmpTarget.set(
        THREE.MathUtils.lerp(12, DEFAULT_OVERVIEW_TARGET[0], ease),
        THREE.MathUtils.lerp(8, DEFAULT_OVERVIEW_TARGET[1], ease),
        THREE.MathUtils.lerp(-6, DEFAULT_OVERVIEW_TARGET[2], ease)
      );
      camera.lookAt(tmpTarget);
      if (controlsRef.current) {
        controlsRef.current.target.copy(tmpTarget);
      }

      if (t >= 1) {
        state.setCameraMode('orbit');
      }
      return;
    }

    // 2. Orbit Mode (with smooth goal easing when building clicked / reset camera pressed)
    if (state.cameraMode === 'orbit') {
      if (anim.active && controlsRef.current) {
        anim.progress = Math.min(1, anim.progress + dt * 1.55);
        const ease = 1 - Math.pow(1 - anim.progress, 3);
        camera.position.lerpVectors(anim.startPos, anim.endPos, ease);
        controlsRef.current.target.lerpVectors(anim.startTarget, anim.endTarget, ease);
        controlsRef.current.update();
        if (anim.progress >= 1) {
          anim.active = false;
        }
      }
    }

    // 3. First-Person Surface Exploration & Explorable 3D Interior Walkthrough Mode
    if (state.cameraMode === 'fps' || state.cameraMode === 'interior') {
      if (anim.active) {
        anim.progress = Math.min(1, anim.progress + dt * 1.9);
        const ease = 1 - Math.pow(1 - anim.progress, 3);
        camera.position.lerpVectors(anim.startPos, anim.endPos, ease);
        tmpTarget.lerpVectors(anim.startTarget, anim.endTarget, ease);
        camera.lookAt(tmpTarget);
        if (anim.progress >= 1) anim.active = false;
      } else {
        const euler = new THREE.Euler(anim.fpsPitch, anim.fpsYaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(euler);

        const moveFwd = (state.fpsInput.forward ? 1 : 0) - (state.fpsInput.backward ? 1 : 0);
        const moveSide = (state.fpsInput.right ? 1 : 0) - (state.fpsInput.left ? 1 : 0);

        if (moveFwd !== 0 || moveSide !== 0) {
          anim.walkBobPhase += dt * 9.5;
          const bob = Math.sin(anim.walkBobPhase) * 0.045;
          const speed = state.cameraMode === 'interior' ? 4.8 : 9.8;
          const forwardVec = new THREE.Vector3(-Math.sin(anim.fpsYaw), 0, -Math.cos(anim.fpsYaw));
          const rightVec = new THREE.Vector3(Math.cos(anim.fpsYaw), 0, -Math.sin(anim.fpsYaw));

          tmpVec
            .set(0, 0, 0)
            .addScaledVector(forwardVec, moveFwd)
            .addScaledVector(rightVec, moveSide)
            .normalize()
            .multiplyScalar(speed * dt);

          const nx = camera.position.x + tmpVec.x;
          const nz = camera.position.z + tmpVec.z;

          if (state.cameraMode === 'interior' && state.enteredBuildingId) {
            const b = BUILDINGS.find((item) => item.id === state.enteredBuildingId);
            if (b && b.interiorCenter && b.interiorRadius) {
              const dx = nx - b.interiorCenter[0];
              const dz = nz - b.interiorCenter[2];
              const d = Math.hypot(dx, dz);
              const maxR = b.interiorRadius;
              if (d > maxR) {
                camera.position.x = b.interiorCenter[0] + (dx / d) * maxR;
                camera.position.z = b.interiorCenter[2] + (dz / d) * maxR;
              } else {
                camera.position.x = nx;
                camera.position.z = nz;
              }
              camera.position.y = (b.id === 'command' ? 2.5 : 2.35) + bob;
            }
          } else {
            const col = resolveWorldCollision(nx, nz, 0.9);
            camera.position.x = col.x;
            camera.position.z = col.z;
            camera.position.y = getTerrainHeight(col.x, col.z) + 1.85 + bob;
          }
        } else if (state.cameraMode === 'fps') {
          camera.position.y = THREE.MathUtils.lerp(
            camera.position.y,
            getTerrainHeight(camera.position.x, camera.position.z) + 1.85,
            dt * 8
          );
        }
      }
    }

    // 4. Mars Rover Follow Camera Modes ('chase' | 'mast' | 'orbit')
    if (state.cameraMode === 'rover') {
      const rPos = roverLivePose.position;
      const rYaw = roverLivePose.yaw;
      const fwdX = Math.sin(rYaw);
      const fwdZ = Math.cos(rYaw);

      if (state.roverCameraView === 'chase') {
        // When inside the garage bay (z < 34.8 & |x| < 4.5), tuck chase cam slightly lower so it clears the hangar roof!
        const insideHangar = Math.abs(rPos.x) < 4.4 && rPos.z > 25.5 && rPos.z < 34.8;
        const followDist = insideHangar ? 5.2 : 8.4;
        const followHeight = insideHangar ? 2.9 : 4.2;

        const desiredPos = tmpVec.set(
          rPos.x - fwdX * followDist,
          rPos.y + followHeight,
          rPos.z - fwdZ * followDist
        );
        const minGround = getTerrainHeight(desiredPos.x, desiredPos.z) + 1.4;
        if (desiredPos.y < minGround) desiredPos.y = minGround;

        if (!anim.roverCamInitialized) {
          camera.position.copy(desiredPos);
          anim.roverCamInitialized = true;
        } else {
          camera.position.lerp(desiredPos, 1 - Math.exp(-dt * 6.2));
        }

        tmpTarget.set(rPos.x + fwdX * 3.2, rPos.y + 1.35, rPos.z + fwdZ * 3.2);
        camera.lookAt(tmpTarget);
        if (controlsRef.current) controlsRef.current.target.copy(tmpTarget);
      } else if (state.roverCameraView === 'mast') {
        camera.position.set(
          rPos.x + fwdX * 1.15,
          rPos.y + 2.55,
          rPos.z + fwdZ * 1.15
        );
        tmpTarget.set(rPos.x + fwdX * 18, rPos.y + 1.65, rPos.z + fwdZ * 18);
        camera.lookAt(tmpTarget);
        if (controlsRef.current) controlsRef.current.target.copy(tmpTarget);
      } else if (state.roverCameraView === 'orbit' && controlsRef.current) {
        const prevTarget = controlsRef.current.target.clone();
        const desiredTarget = tmpTarget.set(rPos.x, rPos.y + 1.15, rPos.z);
        const deltaMove = desiredTarget.clone().sub(prevTarget);
        camera.position.add(deltaMove);
        controlsRef.current.target.copy(desiredTarget);
        controlsRef.current.update();
      }
    }

    // Update Minimap tracker at ~10Hz
    anim.trackerClock += dt;
    if (anim.trackerClock >= 0.1) {
      anim.trackerClock = 0;
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      const yaw = Math.atan2(forward.x, forward.z);
      state.setCameraTracker(camera.position.x, camera.position.z, yaw);
    }
  });

  const orbitEnabled =
    !showIntro &&
    (cameraMode === 'orbit' || (cameraMode === 'rover' && roverCameraView === 'orbit'));

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.06}
      rotateSpeed={0.85}
      zoomSpeed={0.95}
      panSpeed={0.85}
      enablePan
      enableZoom
      minDistance={6.5}
      maxDistance={168}
      minPolarAngle={0.06}
      maxPolarAngle={Math.PI / 2 - 0.04}
      autoRotate={cameraMode === 'orbit' && autoTurntable && !showIntro}
      autoRotateSpeed={0.85}
    />
  );
}
