import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import * as THREE from 'three';
import { useColonyStore } from '../../store/useColonyStore';
import { getParticleSpriteTexture } from '../../utils/proceduralTextures';
import { audioEngine } from '../../utils/audioEngine';

function lerpColor(a: THREE.Color, b: THREE.Color, t: number, out: THREE.Color) {
  out.copy(a).lerp(b, Math.max(0, Math.min(1, t)));
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunHaloColor;
  uniform float uSunHaloStrength;
  uniform float uStormFactor;
  uniform float uTime;

  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    vec3 col;
    if (y >= 0.0) {
      float h = pow(clamp(y, 0.0, 1.0), 0.52);
      col = mix(uHorizonColor, uZenithColor, h);

      // Subtle high-altitude Martian CO2 ice cirrus bands & storm haze swirls
      float band = sin(dir.x * 9.0 + uTime * 0.12) * cos(dir.z * 7.0 - uTime * 0.08);
      float bandMask = smoothstep(0.04, 0.38, y) * (1.0 - smoothstep(0.45, 0.85, y));
      col += uHorizonColor * band * bandMask * (0.035 + uStormFactor * 0.09);
    } else {
      float g = pow(clamp(-y, 0.0, 1.0), 0.45);
      col = mix(uHorizonColor, uGroundColor, g);
    }

    // Authentic Martian forward-scattering sun glow (cobalt-blue twilight halo, butterscotch day)
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float wideGlow = pow(sunDot, 5.0) * 0.22 * uSunHaloStrength;
    float halo = pow(sunDot, 14.0) * 0.52 * uSunHaloStrength;
    float disc = smoothstep(0.9978, 0.9995, sunDot) * 2.1 * (1.0 - uStormFactor * 0.88);
    col += uSunHaloColor * (wideGlow + halo + disc);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function MarsEnvironment() {
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const ambientIntensity = useColonyStore((s) => s.ambientIntensity);
  const enteredBuildingId = useColonyStore((s) => s.enteredBuildingId);
  const setSunTimeHours = useColonyStore((s) => s.setSunTimeHours);

  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const ambientLightRef = useRef<THREE.AmbientLight>(null);
  const stormFlashRef = useRef<THREE.PointLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const dustRef = useRef<THREE.Points>(null);
  const stormPlumeRef = useRef<THREE.Points>(null);
  const phobosRef = useRef<THREE.Mesh>(null);
  const deimosRef = useRef<THREE.Mesh>(null);

  const particleTex = useMemo(() => getParticleSpriteTexture(), []);

  const skyUniforms = useMemo(
    () => ({
      uZenithColor: { value: new THREE.Color('#7a3e2e') },
      uHorizonColor: { value: new THREE.Color('#d98862') },
      uGroundColor: { value: new THREE.Color('#3d1a12') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.3) },
      uSunHaloColor: { value: new THREE.Color('#ffd9b8') },
      uSunHaloStrength: { value: 1.0 },
      uStormFactor: { value: 0.0 },
      uTime: { value: 0.0 },
    }),
    []
  );

  // Ambient & storm-driven wind dust layer
  const dustCount = 1800;
  const dustPositions = useMemo(() => {
    const arr = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 260;
      arr[i * 3 + 1] = Math.random() * 46 + 0.3;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 260;
    }
    return arr;
  }, []);

  // Low-altitude dense billowing dust gusts visible during Dust Storm mode
  const gustCount = 520;
  const gustPositions = useMemo(() => {
    const arr = new Float32Array(gustCount * 3);
    for (let i = 0; i < gustCount; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 210;
      arr[i * 3 + 1] = Math.random() * 14 + 0.6;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 210;
    }
    return arr;
  }, []);

  const scratch = useMemo(
    () => ({
      dayZenith: new THREE.Color('#6f3728'),
      dayHorizon: new THREE.Color('#dc8a5e'),
      sunsetZenith: new THREE.Color('#221833'),
      sunsetHorizon: new THREE.Color('#cb5938'),
      nightZenith: new THREE.Color('#050711'),
      nightHorizon: new THREE.Color('#171120'),
      stormZenith: new THREE.Color('#6b311b'),
      stormHorizon: new THREE.Color('#b8592e'),
      daySun: new THREE.Color('#ffdbb8'),
      sunsetSun: new THREE.Color('#86c5ff'), // Real Martian blue sunset forward-scatter
      stormSun: new THREE.Color('#da7e46'),
      tmpZ: new THREE.Color(),
      tmpH: new THREE.Color(),
      tmpSun: new THREE.Color(),
      tmpFog: new THREE.Color(),
    }),
    []
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = clock.getElapsedTime();
    const state = useColonyStore.getState();

    let hours = state.sunTimeHours;
    if (state.autoSunCycle) {
      hours = (hours + dt * 0.52) % 24;
      setSunTimeHours(hours);
    }

    const sunRad = ((hours - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunRad);
    const sunX = Math.cos(sunRad) * 0.86;
    const sunZ = -0.46;
    const sunDir = skyUniforms.uSunDir.value.set(sunX, sunY, sunZ).normalize();

    const dayWeight = THREE.MathUtils.smoothstep(sunY, -0.06, 0.42);
    const twilightWeight = 1 - Math.min(1, Math.abs(sunY) / 0.3);
    const nightWeight = THREE.MathUtils.smoothstep(-sunY, -0.04, 0.3);
    const isStorm = state.weatherMode === 'storm';
    const isSunset = state.weatherMode === 'sunset';

    lerpColor(scratch.nightZenith, scratch.dayZenith, dayWeight, scratch.tmpZ);
    lerpColor(scratch.nightHorizon, scratch.dayHorizon, dayWeight, scratch.tmpH);

    if (twilightWeight > 0.01 || isSunset) {
      const tw = isSunset ? Math.max(twilightWeight, 0.78) : twilightWeight;
      scratch.tmpZ.lerp(scratch.sunsetZenith, tw * 0.84);
      scratch.tmpH.lerp(scratch.sunsetHorizon, tw * 0.78);
    }

    if (isStorm) {
      scratch.tmpZ.lerp(scratch.stormZenith, 0.86);
      scratch.tmpH.lerp(scratch.stormHorizon, 0.88);
    }

    skyUniforms.uZenithColor.value.copy(scratch.tmpZ);
    skyUniforms.uHorizonColor.value.copy(scratch.tmpH);
    skyUniforms.uGroundColor.value.copy(scratch.tmpH).multiplyScalar(0.32);
    skyUniforms.uTime.value = elapsed;

    lerpColor(
      scratch.daySun,
      scratch.sunsetSun,
      isSunset ? 0.94 : twilightWeight * 0.9,
      scratch.tmpSun
    );
    if (isStorm) scratch.tmpSun.lerp(scratch.stormSun, 0.78);
    skyUniforms.uSunHaloColor.value.copy(scratch.tmpSun);
    skyUniforms.uSunHaloStrength.value = THREE.MathUtils.clamp(sunY + 0.26, 0, 1);
    skyUniforms.uStormFactor.value = THREE.MathUtils.lerp(
      skyUniforms.uStormFactor.value,
      isStorm ? 1.0 : 0.0,
      dt * 2.5
    );

    if (dirLightRef.current) {
      const dist = 128;
      dirLightRef.current.position.set(
        sunDir.x * dist,
        Math.max(sunDir.y, 0.06) * dist,
        sunDir.z * dist
      );
      const sunStrength =
        Math.max(0.05, THREE.MathUtils.smoothstep(sunY, -0.1, 0.35)) *
        (isStorm ? 0.52 : isSunset ? 1.5 : 2.4);
      dirLightRef.current.intensity = sunStrength;
      dirLightRef.current.color.copy(
        nightWeight > 0.65
          ? scratch.sunsetSun
          : isSunset || twilightWeight > 0.5
            ? scratch.sunsetHorizon
            : scratch.daySun
      );
    }

    if (hemiLightRef.current) {
      hemiLightRef.current.intensity =
        (0.3 + dayWeight * 0.55) * state.ambientIntensity * (isStorm ? 0.72 : 1);
      hemiLightRef.current.color.copy(scratch.tmpH);
    }
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = (0.25 + dayWeight * 0.28) * state.ambientIntensity;
    }

    // Subtle triboelectric static discharge glow high in storm clouds
    if (stormFlashRef.current) {
      if (isStorm && !state.enteredBuildingId) {
        const pulse = Math.sin(elapsed * 7.3) * Math.sin(elapsed * 19.1);
        stormFlashRef.current.intensity = pulse > 0.88 ? (pulse - 0.88) * 180 : 0;
      } else {
        stormFlashRef.current.intensity = 0;
      }
    }

    if (fogRef.current) {
      scratch.tmpFog.copy(scratch.tmpH).lerp(scratch.tmpZ, 0.22);
      fogRef.current.color.copy(scratch.tmpFog);
      const targetDensity = state.enteredBuildingId
        ? 0.0014
        : isStorm
          ? 0.0165
          : isSunset
            ? 0.0035
            : nightWeight > 0.5
              ? 0.0026
              : 0.002;
      fogRef.current.density = THREE.MathUtils.lerp(fogRef.current.density, targetDensity, dt * 2.4);
    }

    // Animate upper/mid dust particles
    if (dustRef.current) {
      const posAttr = dustRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const windSpeed = isStorm ? 42 : 4.5;
      const crossSpeed = isStorm ? 14 : 1.5;
      for (let i = 0; i < dustCount; i++) {
        const idx = i * 3;
        arr[idx] += windSpeed * dt;
        arr[idx + 1] += Math.sin(elapsed * 1.6 + i) * 0.35 * dt;
        arr[idx + 2] += crossSpeed * dt;
        if (arr[idx] > 130) arr[idx] = -130;
        if (arr[idx + 2] > 130) arr[idx + 2] = -130;
      }
      posAttr.needsUpdate = true;
    }

    // Animate low-altitude billowing haboob dust clouds during storm
    if (stormPlumeRef.current) {
      stormPlumeRef.current.visible = isStorm && !state.enteredBuildingId;
      if (stormPlumeRef.current.visible) {
        const posAttr = stormPlumeRef.current.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < gustCount; i++) {
          const idx = i * 3;
          arr[idx] += 54 * dt;
          arr[idx + 1] += Math.cos(elapsed * 2.5 + i * 0.5) * 1.1 * dt;
          arr[idx + 2] += 18 * dt;
          if (arr[idx] > 105) arr[idx] = -105;
          if (arr[idx + 2] > 105) arr[idx + 2] = -105;
          if (arr[idx + 1] < 0.5) arr[idx + 1] = 12.5;
        }
        posAttr.needsUpdate = true;
      }
    }

    if (phobosRef.current) {
      const a = hours * 0.26;
      phobosRef.current.position.set(
        Math.cos(a) * 195,
        88 + Math.sin(a * 0.7) * 26,
        Math.sin(a) * 195
      );
      phobosRef.current.rotation.y = elapsed * 0.08;
    }
    if (deimosRef.current) {
      const a = hours * 0.14 + 2.2;
      deimosRef.current.position.set(Math.cos(a) * 235, 118, Math.sin(a) * 235);
    }

    audioEngine.updateAtmosphere(isStorm, Boolean(state.enteredBuildingId));
  });

  const isNightish = sunTimeHours < 6.4 || sunTimeHours > 18.2;
  const starOpacity =
    weatherMode === 'storm' ? 0.04 : isNightish ? 0.96 : weatherMode === 'sunset' ? 0.48 : 0.1;

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={['#b86747', 0.002]} />

      <mesh scale={380} frustumCulled={false}>
        <sphereGeometry args={[1, 48, 32]} />
        <shaderMaterial
          vertexShader={SKY_VERTEX}
          fragmentShader={SKY_FRAGMENT}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {starOpacity > 0.08 && (
        <Stars
          radius={275}
          depth={50}
          count={3000}
          factor={4.6}
          saturation={0.28}
          fade
          speed={0.25}
        />
      )}

      {/* Martian Moons Phobos & Deimos */}
      <mesh ref={phobosRef} position={[120, 95, -140]}>
        <dodecahedronGeometry args={[4.0, 1]} />
        <meshStandardMaterial color="#a89486" roughness={0.88} metalness={0.05} />
      </mesh>
      <mesh ref={deimosRef} position={[-150, 120, -160]}>
        <dodecahedronGeometry args={[2.2, 1]} />
        <meshStandardMaterial color="#b9aba0" roughness={0.88} metalness={0.05} />
      </mesh>

      <ambientLight ref={ambientLightRef} intensity={0.62 * ambientIntensity} color="#ffdcc6" />
      <hemisphereLight
        ref={hemiLightRef}
        args={['#eda17b', '#8e4028', 0.85 * ambientIntensity]}
      />
      {/* Warm Martian regolith bounce fill light */}
      <directionalLight
        position={[-65, 36, 70]}
        intensity={0.55 * ambientIntensity}
        color="#f5a57a"
      />
      <directionalLight
        ref={dirLightRef}
        castShadow
        position={[55, 85, -45]}
        intensity={2.25}
        color="#ffe2c8"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={260}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
        shadow-bias={-0.0005}
      />

      {/* Triboelectric Dust Storm Cloud Flash */}
      <pointLight ref={stormFlashRef} position={[-30, 42, -25]} color="#ffb37a" intensity={0} distance={220} />

      {/* Atmospheric Wind-Blown Martian Dust */}
      <points ref={dustRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={particleTex}
          size={weatherMode === 'storm' ? 1.85 : 0.65}
          color={weatherMode === 'storm' ? '#e5884e' : '#f2b187'}
          transparent
          opacity={enteredBuildingId ? 0.06 : weatherMode === 'storm' ? 0.72 : 0.24}
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </points>

      {/* Low-Altitude Billowing Storm Gust Plumes */}
      <points ref={stormPlumeRef} frustumCulled={false} visible={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[gustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={particleTex}
          size={4.6}
          color="#cf6c38"
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </points>
    </>
  );
}
