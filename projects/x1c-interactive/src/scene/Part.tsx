import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useApp, type LayerVis } from '../app/store';
import { PART_MAP, type PartId, type Vec3 } from '../data/components';

const SHELL_PARTS: PartId[] = ['body_shell', 'glass_top', 'glass_front_door'];
const HIGHLIGHT = new THREE.Color('#2ee6d6');

const PART_LAYER: Record<PartId, keyof LayerVis | null> = {
  body_shell: 'shell',
  fan_left: 'shell',
  chamber_fan: 'shell',
  chamber_camera: 'shell',
  touchscreen: 'shell',
  glass_front_door: 'glass',
  glass_top: 'glass',
  motion_system: 'motion',
  print_head: 'motion',
  extruder: 'motion',
  nozzle: 'motion',
  build_plate: 'bed',
  z_axis: 'bed',
  frame: null,
  spool: 'filament',
  ptfe_tube: 'filament',
};

interface PartProps {
  id: PartId;
  children: ReactNode;
  position?: Vec3;
  rotation?: Vec3;
  explode?: Vec3;
  stage?: number;
  anchor?: Vec3;
  interactive?: boolean;
}

type MatState = {
  mat: THREE.MeshStandardMaterial;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  emissive: THREE.Color;
  ei: number;
};

export function Part({
  id,
  children,
  position = [0, 0, 0],
  rotation,
  explode,
  stage = 0,
  anchor,
  interactive = true,
}: PartProps) {
  const ref = useRef<THREE.Group>(null);
  const mats = useRef<MatState[]>([]);
  const [hovered, setHovered] = useState(false);

  const selected = useApp((s) => s.selectedPart === id);
  const anySelected = useApp((s) => s.selectedPart);
  const isolate = useApp((s) => s.isolate);
  const shellMode = useApp((s) => s.shellMode);
  const pinDots = useApp((s) => s.hotspots);
  const bigLabels = useApp((s) => s.bigLabels);
  const lang = useApp((s) => s.lang);
  const layerVis = useApp((s) => s.layerVis);

  const isShell = SHELL_PARTS.includes(id);
  const layerGroup = PART_LAYER[id];
  const layerAllowed = layerGroup ? layerVis[layerGroup] : true;

  useLayoutEffect(() => {
    const g = ref.current;
    if (!g) return;
    g.userData.partId = id;
    const list: MatState[] = [];
    const walk = (o: THREE.Object3D) => {
      for (const c of o.children) {
        if (c.userData.partId || c.userData.skipPart) continue;
        const m = c as THREE.Mesh;
        if (m.isMesh && m.material && !Array.isArray(m.material)) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          m.material = mat;
          list.push({
            mat,
            opacity: mat.opacity,
            transparent: mat.transparent,
            depthWrite: mat.depthWrite,
            emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0),
            ei: mat.emissiveIntensity ?? 1,
          });
        }
        walk(c);
      }
    };
    walk(g);
    mats.current = list;
    return () => list.forEach((s) => s.mat.dispose());
  }, [id]);

  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const hiddenByShell = isShell && shellMode === 'hidden' && !selected;
    g.visible = layerAllowed && !hiddenByShell;

    const dim = isolate && anySelected && !selected;
    const xray = isShell && shellMode === 'xray' && !selected;

    for (const s of mats.current) {
      const m = s.mat;
      let op = s.opacity;
      let tr = s.transparent;
      let dw = s.depthWrite;
      if (xray) {
        op = Math.min(op, 0.11);
        tr = true;
        dw = false;
      }
      if (dim) {
        op = Math.min(op, 0.06);
        tr = true;
        dw = false;
      }
      m.opacity = op;
      m.transparent = tr;
      m.depthWrite = dw;
      if (m.emissive) {
        if (selected) {
          m.emissive.copy(HIGHLIGHT);
          m.emissiveIntensity = 0.34;
        } else if (hovered && interactive) {
          m.emissive.copy(HIGHLIGHT);
          m.emissiveIntensity = 0.14;
        } else {
          m.emissive.copy(s.emissive);
          m.emissiveIntensity = s.ei;
        }
      }
      m.needsUpdate = true;
    }
  }, [selected, hovered, isolate, anySelected, shellMode, isShell, interactive, layerAllowed]);

  const base = useRef(new THREE.Vector3(...position));
  base.current.set(...position);
  const off = useRef(new THREE.Vector3(...(explode ?? [0, 0, 0])));
  off.current.set(...(explode ?? [0, 0, 0]));
  const amount = useRef(0);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const target = useApp.getState().disassembly;
    const want = stage > 0 ? Math.max(0, Math.min(1, target - (stage - 1))) : 0;
    amount.current += (want - amount.current) * Math.min(1, dt * 4.5);
    const e = amount.current * amount.current * (3 - 2 * amount.current);
    g.position.copy(base.current).addScaledVector(off.current, e);
  });

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || !layerAllowed) return;
    if (isShell && useApp.getState().shellMode === 'xray') return;
    e.stopPropagation();
    setHovered(true);
    useApp.setState({ hoveredPart: id });
    document.body.style.cursor = 'pointer';
  };

  const onOut = () => {
    setHovered(false);
    if (useApp.getState().hoveredPart === id) useApp.setState({ hoveredPart: null });
    document.body.style.cursor = '';
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive || !layerAllowed) return;
    if (isShell && useApp.getState().shellMode === 'xray') return;
    e.stopPropagation();
    if (e.delta > 6) return;
    const st = useApp.getState();
    st.selectPart(id);
    const c = PART_MAP[id].camera;
    st.goCustomCamera(c.position, c.target);
  };

  const info = PART_MAP[id];
  const hiddenShell = !layerAllowed || (isShell && shellMode === 'hidden' && !selected);

  // Clean zero-clutter rule:
  // - Full text label ONLY renders on the single `selected` part (or hovered pin dot).
  // - Unselected parts only show a tiny minimal dot if `pinDots` is explicitly enabled.
  const showFullBadge = selected || (pinDots && hovered);
  const showDotOnly = !showFullBadge && pinDots;

  return (
    <group ref={ref} rotation={rotation} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
      {children}
      {anchor && !hiddenShell && (showFullBadge || showDotOnly) && (
        <Html position={anchor} center zIndexRange={selected ? [40, 20] : [20, 0]} style={{ pointerEvents: 'none' }}>
          {showFullBadge ? (
            <button
              type="button"
              className={`hotspot is-active ${bigLabels ? 'is-big' : ''}`}
              style={{ pointerEvents: 'auto' }}
              onClick={(ev) => {
                ev.stopPropagation();
                const st = useApp.getState();
                st.selectPart(id);
                st.goCustomCamera(info.camera.position, info.camera.target);
              }}
            >
              <span className="hotspot-dot" />
              <span className="hotspot-label">{info.name[lang]}</span>
            </button>
          ) : (
            <button
              type="button"
              aria-label={info.name[lang]}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onClick={(ev) => {
                ev.stopPropagation();
                const st = useApp.getState();
                st.selectPart(id);
                st.goCustomCamera(info.camera.position, info.camera.target);
              }}
              style={{ pointerEvents: 'auto' }}
              className="group flex h-5 w-5 items-center justify-center rounded-full border border-teal-300/60 bg-slate-950/80 shadow-md transition hover:scale-125 hover:border-teal-300"
            >
              <span className="h-2 w-2 rounded-full bg-teal-400 shadow-[0_0_8px_#2ee6d6]" />
            </button>
          )}
        </Html>
      )}
    </group>
  );
}
