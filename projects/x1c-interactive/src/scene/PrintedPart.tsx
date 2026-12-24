import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../app/store';
import { MATERIAL_MAP } from '../data/materials';
import { sim } from '../simulation/engine';
import { useJob } from '../simulation/useSimulation';
import type { BuiltJob } from '../simulation/objects';

/** Shallow geometry wrapper sharing GPU attributes while keeping its own drawRange. */
function shareGeo(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(src.attributes)) {
    g.setAttribute(k, src.getAttribute(k));
  }
  if (src.index) g.setIndex(src.index);
  return g;
}

const MAX_ACTIVE_VERTS = 1200;

/**
 * Renders the object on top of the build plate (`y = 0` in local bed space).
 * Supports progressive layer growth, active nozzle bead/toolpath, cutaway
 * cross-section (perimeters + infill), finished override, and digital CAD mode.
 */
export function PrintedPart() {
  const { gl } = useThree();
  const job = useJob((s) => s.job);
  const color = useApp((s) => s.color);
  const materialId = useApp((s) => s.materialId);
  const cutaway = useApp((s) => s.cutaway);
  const showFinished = useApp((s) => s.showFinished);
  const showPath = useApp((s) => s.showPath);
  const viewMode = useApp((s) => s.viewMode);

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  const clipPlanes = useMemo(
    () => (cutaway ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.015)] : []),
    [cutaway],
  );

  const geos = useMemo(() => {
    if (!job) return null;
    return {
      solid: shareGeo(job.solid),
      shell: shareGeo(job.shell),
      infill: shareGeo(job.infill),
    };
  }, [job]);

  // Active layer extruded trace buffer
  const traceGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const arr = new Float32Array(MAX_ACTIVE_VERTS * 3);
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);

  // Full layer preview toolpath (faint guide)
  const previewGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const arr = new Float32Array(MAX_ACTIVE_VERTS * 3);
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      traceGeo.dispose();
      previewGeo.dispose();
    };
  }, [traceGeo, previewGeo]);

  const beadRef = useRef<THREE.Mesh>(null);
  const lastPreviewSlab = useRef<{ job: BuiltJob | null; slab: number }>({ job: null, slab: -1 });

  const matProfile = MATERIAL_MAP[materialId];

  useFrame(() => {
    if (!job || !geos) return;

    const fullOverride =
      viewMode === 'digital' ||
      showFinished ||
      sim.phase === 'cooling' ||
      sim.phase === 'complete';

    const visibleSlabs = fullOverride
      ? job.visualCount
      : sim.phase === 'printing'
        ? Math.min(job.visualCount, sim.slab)
        : 0;

    geos.solid.setDrawRange(0, job.solidOffsets[visibleSlabs] ?? 0);
    geos.shell.setDrawRange(0, job.shellOffsets[visibleSlabs] ?? 0);
    geos.infill.setDrawRange(0, job.infillOffsets[visibleSlabs] ?? 0);

    // Active layer toolpath + molten bead
    const isPrinting = sim.phase === 'printing' && !fullOverride;
    if (isPrinting && showPath && sim.slab < job.visualCount) {
      const lp = job.getPath(sim.slab);
      const y = lp.y;

      // Update preview path once per slab
      if (lastPreviewSlab.current.job !== job || lastPreviewSlab.current.slab !== sim.slab) {
        lastPreviewSlab.current = { job, slab: sim.slab };
        const pAttr = previewGeo.getAttribute('position') as THREE.BufferAttribute;
        const pArr = pAttr.array as Float32Array;
        let vi = 0;
        for (const s of lp.segments) {
          if (!s.extrude) continue;
          if (vi + 2 > MAX_ACTIVE_VERTS) break;
          pArr[vi * 3] = s.ax;
          pArr[vi * 3 + 1] = y;
          pArr[vi * 3 + 2] = s.az;
          pArr[(vi + 1) * 3] = s.bx;
          pArr[(vi + 1) * 3 + 1] = y;
          pArr[(vi + 1) * 3 + 2] = s.bz;
          vi += 2;
        }
        pAttr.needsUpdate = true;
        previewGeo.setDrawRange(0, vi);
      }

      // Deposited trace up to sim.slabFrac
      const dist = Math.max(0, Math.min(1, sim.slabFrac)) * lp.total;
      const tAttr = traceGeo.getAttribute('position') as THREE.BufferAttribute;
      const tArr = tAttr.array as Float32Array;
      let ti = 0;
      let tipX = 0;
      let tipZ = 0;
      for (const s of lp.segments) {
        if (s.start >= dist) break;
        const f = Math.min(1, (dist - s.start) / s.len);
        const ex = s.ax + (s.bx - s.ax) * f;
        const ez = s.az + (s.bz - s.az) * f;
        tipX = ex;
        tipZ = ez;
        if (s.extrude && ti + 2 <= MAX_ACTIVE_VERTS) {
          tArr[ti * 3] = s.ax;
          tArr[ti * 3 + 1] = y + 0.002;
          tArr[ti * 3 + 2] = s.az;
          tArr[(ti + 1) * 3] = ex;
          tArr[(ti + 1) * 3 + 1] = y + 0.002;
          tArr[(ti + 1) * 3 + 2] = ez;
          ti += 2;
        }
      }
      tAttr.needsUpdate = true;
      traceGeo.setDrawRange(0, ti);

      if (beadRef.current) {
        beadRef.current.visible = sim.extruding;
        beadRef.current.position.set(tipX, y + 0.004, tipZ);
      }
    } else {
      traceGeo.setDrawRange(0, 0);
      previewGeo.setDrawRange(0, 0);
      lastPreviewSlab.current.slab = -1;
      if (beadRef.current) beadRef.current.visible = false;
    }
  });

  if (!job || !geos) return null;

  const isDigital = viewMode === 'digital';

  return (
    <group userData={{ skipPart: true }}>
      {isDigital ? (
        <group>
          <mesh geometry={geos.solid}>
            <meshStandardMaterial
              color="#2ee6d6"
              emissive="#129086"
              emissiveIntensity={0.35}
              transparent
              opacity={0.42}
              roughness={0.25}
              metalness={0.1}
            />
          </mesh>
          <mesh geometry={geos.solid}>
            <meshBasicMaterial color="#7ff7ec" wireframe transparent opacity={0.22} />
          </mesh>
        </group>
      ) : cutaway ? (
        <group>
          <mesh geometry={geos.shell} castShadow receiveShadow>
            <meshStandardMaterial
              color={color}
              roughness={matProfile.roughness}
              metalness={0.06}
              side={THREE.DoubleSide}
              clippingPlanes={clipPlanes}
              clipShadows
            />
          </mesh>
          <lineSegments geometry={geos.infill}>
            <lineBasicMaterial color="#2ee6d6" clippingPlanes={clipPlanes} />
          </lineSegments>
        </group>
      ) : (
        <mesh geometry={geos.solid} castShadow receiveShadow>
          <meshStandardMaterial
            color={color}
            roughness={matProfile.roughness}
            metalness={materialId === 'CF' ? 0.18 : 0.05}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Active layer preview & deposited extrusion line */}
      <lineSegments geometry={previewGeo}>
        <lineBasicMaterial color="#2ee6d6" transparent opacity={0.25} />
      </lineSegments>
      <lineSegments geometry={traceGeo}>
        <lineBasicMaterial color={color} />
      </lineSegments>

      {/* Glowing molten bead right under nozzle */}
      <mesh ref={beadRef} visible={false}>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshBasicMaterial color="#ffb36b" />
      </mesh>
    </group>
  );
}
