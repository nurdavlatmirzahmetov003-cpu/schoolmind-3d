import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { useApp } from '../app/store';
import { PART_MAP, type PartId } from '../data/components';
import { GLB_NODE_TO_PART } from '../data/assetManifest';
import { sim } from '../simulation/engine';
import { DIM } from './dimensions';
import { Part } from './Part';
import { FilamentRoute } from './FilamentRoute';
import { PrintedPart } from './PrintedPart';
import {
  useBandTexture,
  useBrushedMetalTexture,
  useCarbonWeaveTexture,
  useHandleTexture,
  useLeadScrewTexture,
  usePeiPlateTexture,
  useScreenTexture,
  useSideTexture,
} from './textures';

function GlbPrinter() {
  const [scene, setScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.load(
      './models/x1c.glb',
      (gltf) => {
        if (!cancelled) setScene(gltf.scene);
      },
      undefined,
      () => {
        if (!cancelled) useApp.setState({ modelSource: 'procedural', glbAvailable: false });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (!scene) return null;

  return (
    <primitive
      object={scene}
      onClick={(e: { stopPropagation: () => void; delta: number; object: THREE.Object3D }) => {
        e.stopPropagation();
        if (e.delta > 6) return;
        let cur: THREE.Object3D | null = e.object;
        while (cur) {
          const mapped = GLB_NODE_TO_PART[cur.name] as PartId | undefined;
          if (mapped && PART_MAP[mapped]) {
            const st = useApp.getState();
            st.selectPart(mapped);
            st.goCustomCamera(PART_MAP[mapped].camera.position, PART_MAP[mapped].camera.target);
            break;
          }
          cur = cur.parent;
        }
      }}
    />
  );
}

export function X1CModel() {
  const modelSource = useApp((s) => s.modelSource);
  const glbAvailable = useApp((s) => s.glbAvailable);
  if (modelSource === 'glb' && glbAvailable) return <GlbPrinter />;
  return <ProceduralX1C />;
}

/** Builds a smooth continuous side-to-front-corner aluminum wall extrusion (no boxy Lego seams!). */
function createSideWrapGeometry(side: 'left' | 'right') {
  const hw = DIM.W / 2; // 1.945
  const hd = DIM.D / 2; // 1.945
  const r = 0.25;       // smooth front corner radius
  const t = 0.072;      // wall thickness
  const doorEdge = 1.615;
  const sgn = side === 'right' ? 1 : -1;

  // Build in 2D (X, -Z) then rotateX(-PI/2) so Y is vertical extrusion height
  const shape = new THREE.Shape();
  if (side === 'left') {
    const cx = -hw + r;
    const cy = -(hd - r);
    shape.moveTo(-hw, hd - 0.06);
    shape.lineTo(-hw, -(hd - r));
    // Outer smooth 28-segment corner arc from PI to 3*PI/2
    shape.absarc(cx, cy, r, Math.PI, Math.PI * 1.5, false);
    shape.lineTo(-doorEdge, -hd);
    shape.lineTo(-doorEdge, -hd + t);
    shape.absarc(cx, cy, r - t, Math.PI * 1.5, Math.PI, true);
    shape.lineTo(-hw + t, hd - 0.06);
    shape.closePath();
  } else {
    const cx = hw - r;
    const cy = -(hd - r);
    shape.moveTo(doorEdge, -hd);
    shape.absarc(cx, cy, r, -Math.PI * 0.5, 0, false);
    shape.lineTo(hw, hd - 0.06);
    shape.lineTo(hw - t, hd - 0.06);
    shape.absarc(cx, cy, r - t, 0, -Math.PI * 0.5, true);
    shape.lineTo(doorEdge, -hd + t);
    shape.closePath();
  }
  void sgn;

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 4.35,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 28,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.07, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a continuous rounded-corner top bezel frame around the recessed top glass lid. */
function createTopFrameGeometry() {
  const hw = DIM.W / 2;
  const hd = DIM.D / 2;
  const r = 0.25;
  const rBack = 0.06;

  const outer = new THREE.Shape();
  outer.moveTo(-hw + rBack, hd);
  outer.lineTo(-hw, hd - rBack);
  outer.lineTo(-hw, -(hd - r));
  outer.absarc(-hw + r, -(hd - r), r, Math.PI, Math.PI * 1.5, false);
  outer.lineTo(hw - r, -hd);
  outer.absarc(hw - r, -(hd - r), r, -Math.PI * 0.5, 0, false);
  outer.lineTo(hw, hd - rBack);
  outer.lineTo(hw - rBack, hd);
  outer.closePath();

  // Inner glass recess opening
  const iw = 1.69;
  const id0 = -1.62;
  const id1 = 1.62;
  const ir = 0.1;
  const hole = new THREE.Path();
  hole.moveTo(-iw + ir, id1);
  hole.lineTo(iw - ir, id1);
  hole.absarc(iw - ir, id1 - ir, ir, Math.PI * 0.5, 0, true);
  hole.lineTo(iw, id0 + ir);
  hole.absarc(iw - ir, id0 + ir, ir, 0, -Math.PI * 0.5, true);
  hole.lineTo(-iw + ir, id0);
  hole.absarc(-iw + ir, id0 + ir, ir, -Math.PI * 0.5, -Math.PI, true);
  hole.lineTo(-iw, id1 - ir);
  hole.absarc(-iw + ir, id1 - ir, ir, Math.PI, Math.PI * 0.5, true);
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 4.43, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sleek ceramic-frit glass door border with rounded inner window corners. */
function createDoorBorderGeometry() {
  const W = 3.22;
  const H = 3.18;
  const rOut = 0.04;
  const s = new THREE.Shape();
  // Centered around (1.61, 0) so x=0 is the left hinge axis!
  const x0 = 0;
  const x1 = W;
  const y0 = -H / 2;
  const y1 = H / 2;

  s.moveTo(x0 + rOut, y0);
  s.lineTo(x1 - rOut, y0);
  s.absarc(x1 - rOut, y0 + rOut, rOut, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - rOut);
  s.absarc(x1 - rOut, y1 - rOut, rOut, 0, Math.PI / 2, false);
  s.lineTo(x0 + rOut, y1);
  s.absarc(x0 + rOut, y1 - rOut, rOut, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + rOut);
  s.absarc(x0 + rOut, y0 + rOut, rOut, Math.PI, Math.PI * 1.5, false);

  const m = 0.18;
  const ir = 0.09;
  const hole = new THREE.Path();
  hole.moveTo(x0 + m + ir, y0 + m);
  hole.lineTo(x1 - m - ir, y0 + m);
  hole.absarc(x1 - m - ir, y0 + m + ir, ir, -Math.PI / 2, 0, false);
  hole.lineTo(x1 - m, y1 - m - ir);
  hole.absarc(x1 - m - ir, y1 - m - ir, ir, 0, Math.PI / 2, false);
  hole.lineTo(x0 + m + ir, y1 - m);
  hole.absarc(x0 + m + ir, y1 - m - ir, ir, Math.PI / 2, Math.PI, false);
  hole.lineTo(x0 + m, y0 + m + ir);
  hole.absarc(x0 + m + ir, y0 + m + ir, ir, Math.PI, Math.PI * 1.5, false);
  s.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geo.computeVertexNormals();
  return geo;
}

function ProceduralX1C() {
  const color = useApp((s) => s.color);
  const shellMode = useApp((s) => s.shellMode);
  const lite = useApp((s) => s.lite);
  const poweredOn = useApp((s) => s.poweredOn);

  const brushedTex = useBrushedMetalTexture();
  const carbonTex = useCarbonWeaveTexture();
  const screwTex = useLeadScrewTexture();
  const bandTex = useBandTexture();
  const sideTex = useSideTexture();
  const handleTex = useHandleTexture();
  const screenTex = useScreenTexture();
  const peiTex = usePeiPlateTexture();

  const leftShellGeo = useMemo(() => createSideWrapGeometry('left'), []);
  const rightShellGeo = useMemo(() => createSideWrapGeometry('right'), []);
  const topFrameGeo = useMemo(() => createTopFrameGeometry(), []);
  const doorBorderGeo = useMemo(() => createDoorBorderGeometry(), []);

  useEffect(() => {
    return () => {
      leftShellGeo.dispose();
      rightShellGeo.dispose();
      topFrameGeo.dispose();
      doorBorderGeo.dispose();
    };
  }, [leftShellGeo, rightShellGeo, topFrameGeo, doorBorderGeo]);

  // Animated refs
  const doorHingeRef = useRef<THREE.Group>(null);
  const topLidRef = useRef<THREE.Group>(null);
  const leftPanelRef = useRef<THREE.Group>(null);
  const rightPanelRef = useRef<THREE.Group>(null);
  const rearPanelRef = useRef<THREE.Group>(null);
  const powerPlugRef = useRef<THREE.Group>(null);

  const yBridgeRef = useRef<THREE.Group>(null);
  const headCarriageRef = useRef<THREE.Group>(null);
  const dragChainRef = useRef<THREE.Mesh>(null);
  const bedGroupRef = useRef<THREE.Group>(null);
  const zArmsRef = useRef<THREE.Group>(null);
  const spoolWheelRef = useRef<THREE.Group>(null);
  const chamberImpellerRef = useRef<THREE.Mesh>(null);
  const lidarBeamRef = useRef<THREE.Mesh>(null);
  const nozzleGlowRef = useRef<THREE.MeshStandardMaterial>(null);

  // Drag chain mutable curve
  const chainCurvePts = useMemo(
    () => [
      new THREE.Vector3(1.52, DIM.gantryY + 0.16, -1.45),
      new THREE.Vector3(1.15, DIM.gantryY + 0.22, -1.2),
      new THREE.Vector3(0.65, DIM.gantryY + 0.24, -0.7),
      new THREE.Vector3(0.2, DIM.gantryY + 0.2, -0.4),
    ],
    [],
  );
  const chainCurve = useMemo(() => new THREE.CatmullRomCurve3(chainCurvePts), [chainCurvePts]);
  const chainGeo = useMemo(() => {
    const g = new THREE.TubeGeometry(chainCurve, 18, 0.032, 6, false);
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return g;
  }, [chainCurve]);
  useEffect(() => () => chainGeo.dispose(), [chainGeo]);

  const doorAngle = useRef(0);
  const topLift = useRef(0);
  const stage4Spread = useRef(0);
  const plugSlide = useRef(1);
  const lastDragHead = useRef({ x: 999, z: 999 });

  useFrame((_, dt) => {
    const st = useApp.getState();
    const k = Math.min(1, dt * 6);

    // 1. Door rotation on realistic left hinge
    const wantDoor = st.doorOpen ? -Math.PI * 0.58 : 0;
    doorAngle.current += (wantDoor - doorAngle.current) * k;
    if (doorHingeRef.current) doorHingeRef.current.rotation.y = doorAngle.current;

    // 2. Top glass lid lift/tilt
    const wantTop = st.topOpen ? 1 : 0;
    topLift.current += (wantTop - topLift.current) * k;
    if (topLidRef.current) {
      topLidRef.current.position.y = topLift.current * 0.34;
      topLidRef.current.rotation.x = -topLift.current * 0.2;
    }

    // 3. Disassembly stage 4 panel flare
    const wantS4 = Math.max(0, Math.min(1, st.disassembly - 3));
    stage4Spread.current += (wantS4 - stage4Spread.current) * Math.min(1, dt * 4);
    const s4 = stage4Spread.current * stage4Spread.current * (3 - 2 * stage4Spread.current);
    if (leftPanelRef.current) leftPanelRef.current.position.x = -s4 * 1.1;
    if (rightPanelRef.current) rightPanelRef.current.position.x = s4 * 1.1;
    if (rearPanelRef.current) rearPanelRef.current.position.z = -s4 * 0.9;

    // 4. Power plug insertion animation (for Lesson Step 1!)
    const wantPlug = st.powerPlugged ? 1 : 0;
    plugSlide.current += (wantPlug - plugSlide.current) * Math.min(1, dt * 5);
    if (powerPlugRef.current) {
      powerPlugRef.current.position.z = -(1 - plugSlide.current) * 0.65;
    }

    // 5. CoreXY Y-bridge + X-toolhead + flexible cable drag chain
    if (yBridgeRef.current) yBridgeRef.current.position.z = sim.headZ;
    if (headCarriageRef.current) headCarriageRef.current.position.set(sim.headX, 0, sim.headZ);

    if (Math.hypot(sim.headX - lastDragHead.current.x, sim.headZ - lastDragHead.current.z) > 0.008) {
      lastDragHead.current = { x: sim.headX, z: sim.headZ };
      chainCurvePts[1].set(1.25, DIM.gantryY + 0.22, -1.25 + sim.headZ * 0.2);
      chainCurvePts[2].set(0.65 + sim.headX * 0.35, DIM.gantryY + 0.25, -0.6 + sim.headZ * 0.55);
      chainCurvePts[3].set(sim.headX + 0.16, DIM.gantryY + 0.21, sim.headZ - 0.12);
      const frames = chainCurve.computeFrenetFrames(18, false);
      const pos = chainGeo.attributes.position as THREE.BufferAttribute;
      const P = new THREE.Vector3();
      const N = new THREE.Vector3();
      let idx = 0;
      for (let i = 0; i <= 18; i++) {
        chainCurve.getPointAt(i / 18, P);
        for (let j = 0; j <= 6; j++) {
          const v = (j / 6) * Math.PI * 2;
          const cos = -Math.cos(v);
          const sin = Math.sin(v);
          N.x = cos * frames.normals[i].x + sin * frames.binormals[i].x;
          N.y = cos * frames.normals[i].y + sin * frames.binormals[i].y;
          N.z = cos * frames.normals[i].z + sin * frames.binormals[i].z;
          N.normalize();
          pos.setXYZ(idx++, P.x + 0.032 * N.x, P.y + 0.032 * N.y, P.z + 0.032 * N.z);
        }
      }
      pos.needsUpdate = true;
    }

    // 6. Heated bed Z height
    if (bedGroupRef.current) bedGroupRef.current.position.y = sim.bedY;
    if (zArmsRef.current) zArmsRef.current.position.y = sim.bedY;

    // 7. Spool, fan & calibration laser
    if (spoolWheelRef.current) spoolWheelRef.current.rotation.x = sim.spoolAngle;
    if (chamberImpellerRef.current && (sim.running || sim.phase === 'cooling')) {
      chamberImpellerRef.current.rotation.z += dt * 10;
    }
    if (lidarBeamRef.current) lidarBeamRef.current.visible = sim.phase === 'calibration';
    if (nozzleGlowRef.current) {
      const hot = Math.max(0, Math.min(1, (sim.nozzle - 90) / 180));
      nozzleGlowRef.current.emissiveIntensity = hot * 0.7;
    }
  });

  const hw = DIM.W / 2;
  const hd = DIM.D / 2;

  const zScrews: [number, number][] = useMemo(
    () => [
      [-1.44, 1.18],
      [1.44, 1.18],
      [0, -1.36],
    ],
    [],
  );

  // Shared anodized silver material props
  const aluProps = {
    color: '#d2d8e0',
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.0022,
    roughness: 0.27,
    metalness: 0.8,
  };

  return (
    <group>
      {/* ==================== INTERNAL RIGID STEEL CHASSIS ==================== */}
      <Part id="frame" anchor={[1.45, 0.9, 1.35]}>
        {/* Four anti-vibration rubber feet */}
        {(
          [
            [-1.56, -1.56],
            [1.56, -1.56],
            [-1.56, 1.56],
            [1.56, 1.56],
          ] as [number, number][]
        ).map(([fx, fz], i) => (
          <mesh key={i} position={[fx, 0.035, fz]} castShadow>
            <cylinderGeometry args={[0.17, 0.19, 0.07, 24]} />
            <meshStandardMaterial color="#15181d" roughness={0.85} />
          </mesh>
        ))}

        {/* Lower electronics housing */}
        <RoundedBox args={[3.62, 0.34, 3.62]} radius={0.05} smoothness={4} position={[0, 0.23, 0]} receiveShadow>
          <meshStandardMaterial color="#1d222a" roughness={0.55} metalness={0.5} />
        </RoundedBox>

        {/* Brushed light-metallic chamber floor (as seen through the glass in x1c-front.jpg) */}
        <mesh position={[0, 0.405, 0.02]} receiveShadow>
          <boxGeometry args={[3.5, 0.025, 3.44]} />
          <meshStandardMaterial color="#c2c8d0" roughness={0.38} metalness={0.52} />
        </mesh>

        {/* Inner chamber structural corner columns */}
        {(
          [
            [-1.68, -1.68],
            [1.68, -1.68],
            [-1.68, 1.62],
            [1.68, 1.62],
          ] as [number, number][]
        ).map(([ux, uz], i) => (
          <RoundedBox key={i} args={[0.13, 3.96, 0.13]} radius={0.02} smoothness={2} position={[ux, 2.38, uz]}>
            <meshStandardMaterial color="#20252e" roughness={0.48} metalness={0.62} />
          </RoundedBox>
        ))}

        {/* Upper gantry structural perimeter beams */}
        {(
          [
            [0, 4.3, -1.68, 3.48, 0.13, 0.13],
            [0, 4.3, 1.62, 3.48, 0.13, 0.13],
            [-1.68, 4.3, -0.03, 0.13, 0.13, 3.42],
            [1.68, 4.3, -0.03, 0.13, 0.13, 3.42],
          ] as [number, number, number, number, number, number][]
        ).map(([bx, by, bz, sx, sy, sz], i) => (
          <mesh key={i} position={[bx, by, bz]}>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial color="#20252e" roughness={0.48} metalness={0.62} />
          </mesh>
        ))}

        {/* Right-side white nozzle wiper tray (visible in x1c-front.jpg) + rear purge chute */}
        <RoundedBox args={[0.2, 0.11, 0.68]} radius={0.025} smoothness={3} position={[1.52, 1.9, 0.18]}>
          <meshStandardMaterial color="#e4e9ef" roughness={0.35} />
        </RoundedBox>
        <RoundedBox args={[0.34, 1.6, 0.24]} radius={0.03} smoothness={3} position={[-1.3, 2.35, -1.54]}>
          <meshStandardMaterial color="#252b34" roughness={0.52} />
        </RoundedBox>

        {/* Diffused internal chamber LED light bar (lights up when poweredOn!) */}
        <mesh position={[-1.6, 3.88, 0.08]}>
          <boxGeometry args={[0.045, 0.055, 2.4]} />
          <meshStandardMaterial
            color={poweredOn ? '#ffffff' : '#2a3038'}
            emissive="#eaf6ff"
            emissiveIntensity={poweredOn ? 1.6 : 0}
          />
        </mesh>
        {!lite && poweredOn && (
          <pointLight position={[-0.75, 3.75, 0.25]} intensity={1.35} distance={5.8} color="#f5fbff" />
        )}
      </Part>

      {/* ==================== 3-SCREW Z-AXIS SYSTEM ==================== */}
      <Part id="z_axis" anchor={[1.44, 1.45, 1.18]}>
        {zScrews.map(([zx, zz], i) => {
          const rodOff = zx === 0 ? 0.19 : zx > 0 ? 0.14 : -0.14;
          return (
            <group key={i}>
              {/* Helical threaded steel lead screw */}
              <mesh position={[zx, 2.13, zz]}>
                <cylinderGeometry args={[0.042, 0.042, 3.38, 20]} />
                <meshStandardMaterial map={screwTex} bumpMap={screwTex} bumpScale={0.008} roughness={0.26} metalness={0.86} />
              </mesh>
              {/* Polished chrome linear guide rod */}
              <mesh position={[zx + rodOff, 2.13, zz]}>
                <cylinderGeometry args={[0.034, 0.034, 3.38, 18]} />
                <meshStandardMaterial color="#dde3ec" roughness={0.12} metalness={0.95} />
              </mesh>
              {/* Machined top & bottom bearing flanges */}
              <mesh position={[zx, 0.45, zz]}>
                <cylinderGeometry args={[0.115, 0.125, 0.065, 20]} />
                <meshStandardMaterial color="#232830" roughness={0.45} metalness={0.6} />
              </mesh>
              <mesh position={[zx, 3.83, zz]}>
                <cylinderGeometry args={[0.115, 0.115, 0.06, 20]} />
                <meshStandardMaterial color="#232830" roughness={0.45} metalness={0.6} />
              </mesh>
            </group>
          );
        })}

        {/* Die-cast Z-stage support brackets + brass anti-backlash nuts tracking sim.bedY */}
        <group ref={zArmsRef} position={[0, 2.2, 0]}>
          {zScrews.map(([zx, zz], i) => (
            <group key={i} position={[zx, -0.08, zz]}>
              <RoundedBox args={[0.26, 0.14, 0.26]} radius={0.03} smoothness={3}>
                <meshStandardMaterial color="#1a1e25" roughness={0.45} metalness={0.48} />
              </RoundedBox>
              <mesh position={[0, 0.085, 0]}>
                <cylinderGeometry args={[0.072, 0.072, 0.04, 18]} />
                <meshStandardMaterial color="#c79c42" roughness={0.32} metalness={0.82} />
              </mesh>
            </group>
          ))}
        </group>
      </Part>

      {/* ==================== HEATED BED & TEXTURED GOLDEN PEI PLATE ==================== */}
      <group ref={bedGroupRef} position={[0, 2.2, 0]}>
        <Part id="build_plate" stage={6} explode={[0, -0.9, 0]} anchor={[0, 0.05, 1.15]}>
          {/* Die-cast aluminum bed carrier */}
          <RoundedBox args={[2.76, 0.075, 2.72]} radius={0.025} smoothness={3} position={[0, -0.095, 0]}>
            <meshStandardMaterial color="#242932" roughness={0.46} metalness={0.58} />
          </RoundedBox>
          {/* Aluminum heatspreader + magnetic base */}
          <RoundedBox args={[2.61, 0.042, 2.61]} radius={0.02} smoothness={3} position={[0, -0.034, 0]}>
            <meshStandardMaterial color="#464d58" roughness={0.35} metalness={0.72} />
          </RoundedBox>
          {/* Removable Textured Golden PEI Spring-Steel Sheet */}
          <mesh position={[0, -0.006, 0]} receiveShadow>
            <boxGeometry args={[DIM.plate, 0.012, DIM.plate]} />
            <meshStandardMaterial map={peiTex} roughness={0.44} metalness={0.36} />
          </mesh>
          {/* Front PEI finger-pull lip matching x1c-front.jpg */}
          <RoundedBox args={[1.68, 0.012, 0.13]} radius={0.005} smoothness={2} position={[0, -0.006, 1.33]}>
            <meshStandardMaterial color="#cbc5b9" roughness={0.38} metalness={0.45} />
          </RoundedBox>

          {/* Progressive 3D Print */}
          <PrintedPart />
        </Part>
      </group>

      {/* ==================== COREXY CARBON-ROD MOTION SYSTEM + TOOLHEAD ==================== */}
      <Part id="motion_system" stage={6} explode={[0, 1.3, 0]} anchor={[-1.05, DIM.gantryY + 0.14, 0]}>
        {/* Left & right polished steel Y linear rails */}
        {([-1.56, 1.56] as const).map((rx, i) => (
          <mesh key={i} position={[rx, DIM.gantryY, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 3.18, 18]} />
            <meshStandardMaterial color="#cfd7e2" roughness={0.14} metalness={0.94} />
          </mesh>
        ))}

        {/* Rear-left & rear-right CoreXY A/B stepper motors + toothed GT2 pulleys */}
        {([-1.48, 1.48] as const).map((mx, i) => (
          <group key={i} position={[mx, DIM.gantryY - 0.15, -1.52]}>
            <RoundedBox args={[0.35, 0.36, 0.35]} radius={0.035} smoothness={3}>
              <meshStandardMaterial color="#1a1e25" roughness={0.46} metalness={0.55} />
            </RoundedBox>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.095, 0.095, 0.12, 20]} />
              <meshStandardMaterial color="#b9c2cd" roughness={0.24} metalness={0.88} />
            </mesh>
          </group>
        ))}

        {/* Front corner idler pulleys */}
        {([-1.48, 1.48] as const).map((px, i) => (
          <mesh key={i} position={[px, DIM.gantryY + 0.08, 1.48]}>
            <cylinderGeometry args={[0.09, 0.09, 0.1, 20]} />
            <meshStandardMaterial color="#b9c2cd" roughness={0.24} metalness={0.88} />
          </mesh>
        ))}

        {/* Flexible polymer cable drag chain following the toolhead */}
        <mesh ref={dragChainRef} geometry={chainGeo}>
          <meshStandardMaterial color="#171a20" roughness={0.62} metalness={0.22} />
        </mesh>

        {/* Moving Y-bridge with TWIN WOVEN CARBON-FIBER X RODS */}
        <group ref={yBridgeRef}>
          {([-1.54, 1.54] as const).map((cx, i) => (
            <RoundedBox key={i} args={[0.19, 0.23, 0.38]} radius={0.03} smoothness={3} position={[cx, DIM.gantryY, 0]}>
              <meshStandardMaterial color="#232830" roughness={0.44} metalness={0.48} />
            </RoundedBox>
          ))}
          {([-0.105, 0.105] as const).map((dz, i) => (
            <mesh
              key={i}
              position={[0, DIM.gantryY + (i === 0 ? 0.042 : -0.042), dz]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.044, 0.044, 3.06, 22]} />
              <meshStandardMaterial map={carbonTex} roughness={0.48} metalness={0.24} />
            </mesh>
          ))}
          <mesh position={[0, DIM.gantryY + 0.095, 0]}>
            <boxGeometry args={[2.96, 0.024, 0.042]} />
            <meshStandardMaterial color="#121418" roughness={0.85} />
          </mesh>
        </group>

        {/* Moving X1-Carbon Toolhead Carriage */}
        <group ref={headCarriageRef} position={[DIM.park.x, 0, DIM.park.z]}>
          <Part id="print_head" anchor={[0, DIM.gantryY + 0.28, 0.2]}>
            {/* Sculpted dark rear/core carriage body */}
            <RoundedBox args={[0.42, 0.54, 0.42]} radius={0.055} smoothness={6} position={[0, DIM.gantryY, -0.01]} castShadow>
              <meshStandardMaterial color="#1e222a" roughness={0.44} metalness={0.38} />
            </RoundedBox>

            {/* Iconic X1-Carbon removable matte-silver magnetic front shroud */}
            <RoundedBox args={[0.41, 0.52, 0.15]} radius={0.055} smoothness={6} position={[0, DIM.gantryY - 0.015, 0.21]} castShadow>
              <meshStandardMaterial {...aluProps} color="#cfd6df" />
            </RoundedBox>

            {/* Lower charcoal part-cooling dual air duct */}
            <RoundedBox args={[0.39, 0.13, 0.18]} radius={0.03} smoothness={4} position={[0, DIM.gantryY - 0.23, 0.19]}>
              <meshStandardMaterial color="#1b1f26" roughness={0.5} metalness={0.3} />
            </RoundedBox>

            {/* Recessed circular hotend fan louver on front cover */}
            <mesh position={[0, DIM.gantryY - 0.02, 0.286]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.132, 0.132, 0.014, 28]} />
              <meshStandardMaterial color="#161a20" roughness={0.48} />
            </mesh>
            <mesh position={[0, DIM.gantryY - 0.02, 0.292]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.095, 0.008, 10, 28]} />
              <meshStandardMaterial color="#2c333e" roughness={0.4} metalness={0.6} />
            </mesh>

            {/* Illuminated Bambu status light bar on toolhead */}
            <mesh position={[0, DIM.gantryY + 0.16, 0.287]}>
              <boxGeometry args={[0.25, 0.02, 0.008]} />
              <meshStandardMaterial
                color={poweredOn ? '#e8faff' : '#2a3038'}
                emissive="#2ee6d6"
                emissiveIntensity={poweredOn ? 1.1 : 0}
              />
            </mesh>

            {/* Right-side Micro-LiDAR Dual-Lens Sensor Module */}
            <RoundedBox args={[0.095, 0.26, 0.25]} radius={0.025} smoothness={4} position={[0.245, DIM.gantryY - 0.11, 0.04]}>
              <meshStandardMaterial color="#252b34" roughness={0.4} metalness={0.52} />
            </RoundedBox>
            <mesh position={[0.245, DIM.gantryY - 0.242, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.01, 16]} />
              <meshStandardMaterial color="#0b1016" emissive="#ff3b5c" emissiveIntensity={0.4} roughness={0.1} />
            </mesh>
            <mesh ref={lidarBeamRef} position={[0.245, DIM.nozzleY + 0.08, 0.04]} visible={false}>
              <coneGeometry args={[0.16, 0.34, 20, 1, true]} />
              <meshBasicMaterial color="#ff4769" transparent opacity={0.36} side={THREE.DoubleSide} />
            </mesh>
          </Part>

          {/* Top Extruder Drive Unit + Pneumatic PTFE Coupler */}
          <Part id="extruder" anchor={[0, DIM.gantryY + 0.36, 0]}>
            <RoundedBox args={[0.25, 0.14, 0.25]} radius={0.025} smoothness={3} position={[0, DIM.gantryY + 0.3, 0]}>
              <meshStandardMaterial color="#2b313c" roughness={0.44} metalness={0.48} />
            </RoundedBox>
            {/* Pneumatic PTFE collar */}
            <mesh position={[0, DIM.gantryY + 0.39, 0]}>
              <cylinderGeometry args={[0.045, 0.052, 0.05, 18]} />
              <meshStandardMaterial color="#181c22" roughness={0.4} />
            </mesh>
            {/* Hardened yellow extruder gear indicator */}
            <mesh position={[0.13, DIM.gantryY + 0.3, 0.04]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.048, 0.048, 0.022, 18]} />
              <meshStandardMaterial color="#eab308" roughness={0.38} />
            </mesh>
          </Part>

          {/* Finned Hotend Heatsink + Hardened Steel 0.4 mm Nozzle */}
          <Part id="nozzle" anchor={[0, DIM.nozzleY + 0.06, 0.12]}>
            {[0, 1, 2, 3, 4].map((f) => (
              <mesh key={f} position={[0, DIM.nozzleY + 0.13 + f * 0.032, 0]}>
                <boxGeometry args={[0.17, 0.016, 0.16]} />
                <meshStandardMaterial color="#9aa4b2" roughness={0.28} metalness={0.82} />
              </mesh>
            ))}
            <RoundedBox args={[0.135, 0.082, 0.135]} radius={0.015} smoothness={2} position={[0, DIM.nozzleY + 0.075, 0]}>
              <meshStandardMaterial color="#171a1f" roughness={0.82} />
            </RoundedBox>
            <mesh position={[0, DIM.nozzleY + 0.02, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.042, 0.042, 20]} />
              <meshStandardMaterial
                ref={nozzleGlowRef}
                color="#4d5562"
                emissive="#ff6a1a"
                emissiveIntensity={0}
                roughness={0.22}
                metalness={0.92}
              />
            </mesh>
          </Part>
        </group>
      </Part>

      {/* ==================== AUXILIARY BLOWER, EXHAUST FAN & CAMERA ==================== */}
      <Part id="fan_left" stage={4} explode={[-1.1, 0, 0]} anchor={[-1.6, 2.6, 0]}>
        <RoundedBox args={[0.19, 0.9, 0.96]} radius={0.04} smoothness={4} position={[-1.72, 2.42, -0.05]}>
          <meshStandardMaterial color="#252a33" roughness={0.48} metalness={0.38} />
        </RoundedBox>
        <mesh position={[-1.61, 2.78, -0.05]}>
          <boxGeometry args={[0.06, 0.085, 0.82]} />
          <meshStandardMaterial color="#13161b" roughness={0.6} />
        </mesh>
      </Part>

      <Part id="chamber_fan" stage={4} explode={[0, 0, -0.95]} anchor={[0.88, 3.25, -1.85]}>
        <RoundedBox args={[0.64, 0.64, 0.14]} radius={0.04} smoothness={3} position={[0.88, 3.25, -1.84]}>
          <meshStandardMaterial color="#232830" roughness={0.48} metalness={0.42} />
        </RoundedBox>
        <mesh ref={chamberImpellerRef} position={[0.88, 3.25, -1.915]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.25, 0.25, 0.025, 24]} />
          <meshStandardMaterial color="#39414d" roughness={0.42} metalness={0.55} />
        </mesh>
      </Part>

      <Part id="chamber_camera" anchor={[-1.5, 3.45, 1.42]}>
        <RoundedBox args={[0.15, 0.12, 0.17]} radius={0.025} smoothness={3} position={[-1.54, 3.46, 1.44]} rotation={[0.35, 0.55, 0]}>
          <meshStandardMaterial color="#191d24" roughness={0.4} metalness={0.45} />
        </RoundedBox>
        <mesh position={[-1.49, 3.44, 1.38]} rotation={[Math.PI / 2, 0, -0.5]}>
          <cylinderGeometry args={[0.036, 0.036, 0.04, 20]} />
          <meshStandardMaterial
            color="#0d131a"
            emissive="#2ee6d6"
            emissiveIntensity={poweredOn ? 0.45 : 0}
            roughness={0.12}
          />
        </mesh>
      </Part>

      {/* ==================== REAR SPOOL HOLDER & FILAMENT SPOOL ==================== */}
      <Part id="spool" stage={5} explode={[0, 0, -1.15]} anchor={[-0.5, 3.05, -2.35]}>
        <RoundedBox args={[0.28, 0.44, 0.08]} radius={0.02} smoothness={3} position={[-0.78, 2.95, -1.99]}>
          <meshStandardMaterial color="#262b34" roughness={0.48} metalness={0.62} />
        </RoundedBox>
        <mesh position={[-0.48, 2.95, -2.26]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.14, 0.58, 24]} />
          <meshStandardMaterial color="#242932" roughness={0.45} metalness={0.45} />
        </mesh>

        <group ref={spoolWheelRef} position={[-0.48, 2.95, -2.26]}>
          <mesh position={[-0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.92, 0.92, 0.036, 44]} />
            <meshStandardMaterial color="#15181d" roughness={0.48} metalness={0.22} />
          </mesh>
          <mesh position={[0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.92, 0.92, 0.036, 44]} />
            <meshStandardMaterial color="#15181d" roughness={0.48} metalness={0.22} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.78, 0.78, 0.4, 40]} />
            <meshStandardMaterial color={color} roughness={0.38} metalness={0.06} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh
              key={k}
              position={[-0.242, Math.cos((k * Math.PI * 2) / 3) * 0.56, Math.sin((k * Math.PI * 2) / 3) * 0.56]}
              rotation={[(k * Math.PI * 2) / 3, 0, 0]}
            >
              <boxGeometry args={[0.012, 0.085, 0.34]} />
              <meshStandardMaterial color={color} roughness={0.4} />
            </mesh>
          ))}
        </group>
      </Part>

      {/* ==================== PTFE GUIDE TUBE & FILAMENT ROUTE ==================== */}
      <FilamentRoute />

      {/* ==================== 5-INCH TOUCHSCREEN DISPLAY ==================== */}
      <Part id="touchscreen" stage={3} explode={[0, 0.12, 1.0]} anchor={[-0.95, 4.02, 2.16]}>
        {/* Machined anodized hinge cylinder behind top-left display */}
        <mesh position={[-0.95, 4.06, 1.98]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.135, 0.135, 0.94, 28]} />
          <meshStandardMaterial {...aluProps} />
        </mesh>

        {/* Sculpted rounded aluminum bezel + edge-to-edge black glass face */}
        <group position={[-0.95, 4.02, 2.09]} rotation={[-0.09, 0, 0]}>
          <RoundedBox args={[1.48, 0.92, 0.075]} radius={0.075} smoothness={8} castShadow>
            <meshStandardMaterial {...aluProps} />
          </RoundedBox>
          <RoundedBox args={[1.42, 0.86, 0.02]} radius={0.06} smoothness={6} position={[0, 0, 0.034]}>
            <meshPhysicalMaterial color="#070a0e" roughness={0.08} metalness={0.15} clearcoat={1} clearcoatRoughness={0.05} />
          </RoundedBox>
          <mesh position={[0, 0, 0.046]}>
            <planeGeometry args={[1.31, 0.77]} />
            <meshBasicMaterial map={screenTex} />
          </mesh>
        </group>

        {/* Chamfered circular silver wake/stop button on top rim */}
        <mesh position={[-0.08, 4.48, 1.74]}>
          <cylinderGeometry args={[0.105, 0.118, 0.05, 28]} />
          <meshStandardMaterial {...aluProps} metalness={0.86} />
        </mesh>
      </Part>

      {/* ==================== UNIBODY BRUSHED ALUMINUM ENCLOSURE SHELL ==================== */}
      <Part id="body_shell" stage={4} explode={[0, 0.95, 0]} anchor={[1.76, 3.9, 1.6]}>
        {/* Seamless curved Left Aluminum Wall */}
        <group ref={leftPanelRef}>
          <mesh geometry={leftShellGeo} castShadow receiveShadow>
            <meshStandardMaterial {...aluProps} />
          </mesh>
          <mesh position={[-hw - 0.003, 2.22, -0.04]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[1.7, 0.85]} />
            <meshBasicMaterial map={sideTex} transparent opacity={shellMode === 'xray' ? 0.14 : 0.92} depthWrite={false} />
          </mesh>
        </group>

        {/* Seamless curved Right Aluminum Wall */}
        <group ref={rightPanelRef}>
          <mesh geometry={rightShellGeo} castShadow receiveShadow>
            <meshStandardMaterial {...aluProps} />
          </mesh>
          <mesh position={[hw + 0.003, 2.22, -0.04]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.7, 0.85]} />
            <meshBasicMaterial map={sideTex} transparent opacity={shellMode === 'xray' ? 0.14 : 0.92} depthWrite={false} />
          </mesh>
        </group>

        {/* Rear dark anodized steel panel + AC Power Inlet, Illuminated Switch & Animated Plug */}
        <group ref={rearPanelRef}>
          <RoundedBox args={[DIM.W - 0.1, 4.35, 0.07]} radius={0.025} smoothness={3} position={[0, 2.245, -hd + 0.035]} castShadow>
            <meshStandardMaterial color="#2b313a" roughness={0.48} metalness={0.58} />
          </RoundedBox>

          {/* IEC AC Power Socket + Illuminated Red Power Switch */}
          <RoundedBox args={[0.42, 0.3, 0.05]} radius={0.02} smoothness={2} position={[1.15, 0.56, -hd - 0.008]}>
            <meshStandardMaterial color="#12151a" roughness={0.55} />
          </RoundedBox>
          <mesh position={[1.28, 0.56, -hd - 0.036]} rotation={[poweredOn ? 0.18 : -0.18, 0, 0]}>
            <boxGeometry args={[0.095, 0.15, 0.03]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={poweredOn ? 0.85 : 0.05}
              roughness={0.35}
            />
          </mesh>

          {/* Animated Molded AC Power Plug (slides into socket in Lesson Step 1!) */}
          <group ref={powerPlugRef} userData={{ skipPart: true }}>
            <RoundedBox args={[0.2, 0.22, 0.28]} radius={0.04} smoothness={4} position={[1.05, 0.56, -hd - 0.14]}>
              <meshStandardMaterial color="#171a20" roughness={0.5} />
            </RoundedBox>
            {/* Brass prongs visible when unplugged */}
            <mesh position={[1.01, 0.59, -hd - 0.01]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.1, 10]} />
              <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[1.09, 0.59, -hd - 0.01]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.1, 10]} />
              <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
            </mesh>
            {/* Power cord tail */}
            <mesh position={[1.05, 0.3, -hd - 0.36]} rotation={[0.7, 0, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.56, 14]} />
              <meshStandardMaterial color="#14171c" roughness={0.65} />
            </mesh>
          </group>
        </group>

        {/* Flush Front Upper Brushed-Aluminum Header Band */}
        <RoundedBox args={[3.25, 0.84, 0.074]} radius={0.014} smoothness={3} position={[0, 4.01, hd - 0.037]} castShadow>
          <meshStandardMaterial {...aluProps} />
        </RoundedBox>
        <mesh position={[0.32, 4.04, hd + 0.002]}>
          <planeGeometry args={[2.55, 0.4]} />
          <meshBasicMaterial map={bandTex} transparent opacity={shellMode === 'xray' ? 0.16 : 0.96} depthWrite={false} />
        </mesh>

        {/* Flush Front Lower Brushed-Aluminum Sill */}
        <RoundedBox args={[3.25, 0.34, 0.074]} radius={0.014} smoothness={3} position={[0, 0.24, hd - 0.037]} castShadow>
          <meshStandardMaterial {...aluProps} />
        </RoundedBox>

        {/* Seamless Rounded-Corner Top Aluminum Frame */}
        <mesh geometry={topFrameGeo} castShadow>
          <meshStandardMaterial {...aluProps} />
        </mesh>
      </Part>

      {/* ==================== TOP TEMPERED GLASS LID ==================== */}
      <group ref={topLidRef} position={[0, 0, 0]}>
        <Part id="glass_top" stage={1} explode={[0, 1.15, 0]} anchor={[0, 4.5, 0]}>
          <RoundedBox
            args={[3.38, 0.044, 3.22]}
            radius={0.02}
            smoothness={4}
            position={[0, 4.46, 0]}
            raycast={() => null}
          >
            <meshPhysicalMaterial
              color="#101720"
              transparent
              opacity={0.34}
              roughness={0.05}
              metalness={0.12}
              clearcoat={1}
              clearcoatRoughness={0.04}
              depthWrite={false}
            />
          </RoundedBox>
          {/* Dark front ceramic border + sculpted silver aluminum lift tab */}
          <RoundedBox args={[3.38, 0.048, 0.2]} radius={0.015} smoothness={3} position={[0, 4.462, 1.51]}>
            <meshStandardMaterial color="#0e1217" roughness={0.16} metalness={0.28} />
          </RoundedBox>
          <RoundedBox args={[0.58, 0.055, 0.19]} radius={0.022} smoothness={4} position={[0, 4.525, 1.46]} rotation={[-0.22, 0, 0]} castShadow>
            <meshStandardMaterial {...aluProps} metalness={0.85} />
          </RoundedBox>
        </Part>
      </group>

      {/* ==================== FLUSH SMOKED TEMPERED GLASS DOOR ==================== */}
      <group ref={doorHingeRef} position={[-1.61, 1.995, hd - 0.02]}>
        <Part id="glass_front_door" stage={2} explode={[0, 0, 1.3]} anchor={[1.61, 0, 0.08]}>
          {/* Left top & bottom machined black hinges */}
          <RoundedBox args={[0.14, 0.15, 0.07]} radius={0.02} smoothness={3} position={[0.05, 1.3, 0.02]}>
            <meshStandardMaterial color="#16191f" roughness={0.4} metalness={0.55} />
          </RoundedBox>
          <RoundedBox args={[0.14, 0.15, 0.07]} radius={0.02} smoothness={3} position={[0.05, -1.3, 0.02]}>
            <meshStandardMaterial color="#16191f" roughness={0.4} metalness={0.55} />
          </RoundedBox>

          {/* Continuous rounded-window black ceramic frit border */}
          <mesh geometry={doorBorderGeo} position={[0, 0, 0]}>
            <meshPhysicalMaterial color="#0c1015" roughness={0.1} metalness={0.2} clearcoat={1} clearcoatRoughness={0.05} />
          </mesh>

          {/* Smoked clearcoat glass window (raycast pass-through so internal parts stay clickable!) */}
          <mesh position={[1.61, 0, 0.018]} raycast={() => null}>
            <boxGeometry args={[2.9, 2.86, 0.024]} />
            <meshPhysicalMaterial
              color="#15202b"
              transparent
              opacity={0.22}
              roughness={0.04}
              metalness={0.12}
              clearcoat={1}
              clearcoatRoughness={0.03}
              depthWrite={false}
            />
          </mesh>

          {/* Sculpted pill-shaped brushed aluminum "Bambu Lab" door handle */}
          <RoundedBox args={[0.44, 0.14, 0.085]} radius={0.055} smoothness={6} position={[3.08, -0.08, 0.068]} castShadow>
            <meshStandardMaterial {...aluProps} metalness={0.85} />
          </RoundedBox>
          <mesh position={[3.08, -0.08, 0.112]}>
            <planeGeometry args={[0.34, 0.095]} />
            <meshBasicMaterial map={handleTex} />
          </mesh>
        </Part>
      </group>
    </group>
  );
}
