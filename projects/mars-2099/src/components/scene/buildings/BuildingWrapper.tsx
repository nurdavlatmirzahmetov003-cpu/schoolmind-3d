import { ReactNode, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingId } from '../../../types/colony';
import { BUILDINGS } from '../../../data/colonyData';
import { useColonyStore } from '../../../store/useColonyStore';

interface BuildingWrapperProps {
  id: BuildingId;
  children: ReactNode;
}

export function BuildingWrapper({ id, children }: BuildingWrapperProps) {
  const building = BUILDINGS.find((b) => b.id === id)!;
  const selectedBuildingId = useColonyStore((s) => s.selectedBuildingId);
  const enteredBuildingId = useColonyStore((s) => s.enteredBuildingId);
  const photoMode = useColonyStore((s) => s.photoMode);
  const showIntro = useColonyStore((s) => s.showIntro);
  const selectBuilding = useColonyStore((s) => s.selectBuilding);
  const flyToPosition = useColonyStore((s) => s.flyToPosition);

  const [hovered, setHovered] = useState(false);
  const ringRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const beaconBeamRef = useRef<THREE.Mesh>(null);

  const isSelected = selectedBuildingId === id;
  const isInside = enteredBuildingId === id;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.45;
      const pulse = isSelected ? 1 + Math.sin(t * 4) * 0.035 : 1;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = -t * 0.32;
    }
    if (beaconBeamRef.current) {
      const mat = beaconBeamRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.08 + Math.sin(t * 3.2) * 0.03;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    // Ignore pointer releases after camera orbit dragging
    if (e.delta > 6 || isInside || showIntro) return;
    e.stopPropagation();
    selectBuilding(id, true);
  };

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    if (isInside || showIntro) return;
    e.stopPropagation();
    selectBuilding(id, false);
    // Smooth close-up cinematic inspection focus on double-click
    const target: [number, number, number] = [
      building.position[0] + building.cameraTargetOffset[0],
      building.position[1] + building.cameraTargetOffset[1],
      building.position[2] + building.cameraTargetOffset[2],
    ];
    const closePosition: [number, number, number] = [
      building.position[0] + building.cameraFocusOffset[0] * 0.68,
      building.position[1] + Math.max(5.5, building.cameraFocusOffset[1] * 0.68),
      building.position[2] + building.cameraFocusOffset[2] * 0.68,
    ];
    flyToPosition(closePosition, target);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (isInside || showIntro) return;
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    if (hovered) {
      setHovered(false);
      document.body.style.cursor = 'auto';
    }
  };

  const ringRadius = building.footprintRadius + 1.15;

  return (
    <group
      position={building.position}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {children}

      {/* Selection & Hover Holographic Ground Ring + Vertical Light Column */}
      {(isSelected || hovered) && !isInside && (
        <group position={[0, 0.15, 0]}>
          <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[ringRadius - 0.38, ringRadius, 64]} />
            <meshBasicMaterial
              color={isSelected ? '#00f0ff' : building.colorHex}
              transparent
              opacity={isSelected ? 0.92 : 0.55}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[ringRadius + 0.55, ringRadius + 0.78, 32, 1, 0, Math.PI * 1.45]} />
            <meshBasicMaterial
              color="#ff6b2c"
              transparent
              opacity={isSelected ? 0.88 : 0.42}
              side={THREE.DoubleSide}
            />
          </mesh>
          {isSelected && (
            <mesh ref={beaconBeamRef} position={[0, 11, 0]} raycast={() => null}>
              <cylinderGeometry args={[ringRadius * 0.86, ringRadius * 0.98, 22, 32, 1, true]} />
              <meshBasicMaterial
                color="#00f0ff"
                transparent
                opacity={0.09}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}
        </group>
      )}

      {/* Floating Holographic Callout on Hover */}
      {hovered && !isSelected && !isInside && !photoMode && !showIntro && !enteredBuildingId && (
        <Html
          position={[0, building.id === 'comms' ? 21.5 : 13.2, 0]}
          center
          zIndexRange={[15, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="hud-panel px-3 py-1.5 rounded-lg whitespace-nowrap border border-cyan-400/55 shadow-xl">
            <div className="text-[9px] font-mono-tech tracking-widest text-cyan-300 uppercase">
              {building.code}
            </div>
            <div className="text-xs font-display font-bold text-white tracking-wide">
              {building.name}
            </div>
            <div className="text-[9px] text-amber-300 font-medium">
              Click to inspect • Double-click close focus {building.supportsInterior ? '• Enterable' : ''}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
