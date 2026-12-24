// Real-time day and night + weather for the city (milestone M4).
// Time follows the device clock by default ('real'), or runs a 24-minute day ('fast'), or stays at night ('night').
// A chapter can pin the story time (chapter 1 happens at 23:47). Sun/moon direction and colour, sky dome (gradient,
// sun disc, moon, stars, clouds), image-based lighting (night / sunset / day HDRIs), fog, exposure and the city's
// night lighting (windows, neon, signs) all follow the sun's elevation. Weather: clear, cloudy, rain, snow (winter).
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { BoxParticleEmitter } from '@babylonjs/core/Particles/EmitterTypes/boxParticleEmitter';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { World } from '../engine/boot';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';

export type TimeMode = 'real' | 'fast' | 'night';
export type Weather = 'clear' | 'cloudy' | 'rain' | 'snow';

Effect.ShadersStore.cqSkyVertexShader = `
precision highp float;
attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vDir;
void main() { vDir = position; gl_Position = worldViewProjection * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`;
Effect.ShadersStore.cqSkyFragmentShader = `
precision highp float;
varying vec3 vDir;
uniform vec3 zenith, horizon, ground, sunDir, sunColor, moonDir; uniform float stars, time, cloud, moonK;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = hash(vec3(i, 1.0)), b = hash(vec3(i + vec2(1.0, 0.0), 1.0)), c = hash(vec3(i + vec2(0.0, 1.0), 1.0)), d = hash(vec3(i + vec2(1.0, 1.0), 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = h > 0.0 ? mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.5)) : mix(horizon, ground, clamp(-h * 5.0, 0.0, 1.0));
  float sd = max(dot(d, sunDir), 0.0);
  col += sunColor * (smoothstep(0.9994, 0.99965, sd) * 14.0 + pow(sd, 10.0) * 0.32 + pow(sd, 120.0) * 0.6) * (1.0 - cloud * 0.8);
  float md = max(dot(d, moonDir), 0.0);
  col += vec3(0.85, 0.9, 1.0) * smoothstep(0.99955, 0.99975, md) * 2.2 * moonK * (1.0 - cloud * 0.9) + vec3(0.25, 0.3, 0.45) * pow(md, 30.0) * moonK * 0.35;
  if (h > 0.0) {
    vec3 q = floor(d * 380.0); float s = hash(q);
    col += vec3(step(0.9972, s)) * stars * (0.55 + 0.45 * sin(time * 1.7 + s * 80.0)) * smoothstep(0.02, 0.3, h) * (1.0 - cloud);
    // clouds: fbm on a plane above the city
    vec2 uv = d.xz / max(h, 0.05) * 0.9 + vec2(time * 0.004, time * 0.0015);
    float c = smoothstep(0.62 - cloud * 0.42, 0.95, fbm(uv)) * smoothstep(0.0, 0.18, h);
    vec3 cloudCol = mix(horizon * 0.9 + vec3(0.04), sunColor * 0.25 + zenith * 0.5 + vec3(0.12), 0.5);
    col = mix(col, cloudCol, c * (0.35 + cloud * 0.6));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

interface Phase { zenith: Color3; horizon: Color3; ground: Color3; fog: Color3; fogDensity: number; light: Color3; lightI: number; hemi: number; hemiSky: Color3; hemiGround: Color3; env: number; exposure: number }
const C = (h: string) => Color3.FromHexString(h);
const NIGHT: Phase = { zenith: C('#02040c'), horizon: C('#141633'), ground: C('#07080f'), fog: C('#0b0f22'), fogDensity: 0.0055, light: new Color3(0.62, 0.72, 1), lightI: 1.3, hemi: 0.55, hemiSky: new Color3(0.55, 0.65, 1), hemiGround: new Color3(0.3, 0.16, 0.4), env: 0.55, exposure: 1.35 };
const DUSK: Phase = { zenith: C('#22336b'), horizon: C('#e9875a'), ground: C('#2a1f2c'), fog: C('#5a4660'), fogDensity: 0.0045, light: new Color3(1, 0.58, 0.34), lightI: 1.8, hemi: 0.5, hemiSky: new Color3(0.75, 0.6, 0.7), hemiGround: new Color3(0.3, 0.2, 0.25), env: 0.7, exposure: 1.1 };
const DAY: Phase = { zenith: C('#2c6cc4'), horizon: C('#b5cfe8'), ground: C('#5b6470'), fog: C('#a9bdd3'), fogDensity: 0.0032, light: new Color3(1, 0.96, 0.9), lightI: 3.4, hemi: 0.75, hemiSky: new Color3(0.75, 0.85, 1), hemiGround: new Color3(0.35, 0.33, 0.3), env: 1.0, exposure: 1.0 };
const lerpPhase = (a: Phase, b: Phase, f: number): Phase => ({
  zenith: Color3.Lerp(a.zenith, b.zenith, f), horizon: Color3.Lerp(a.horizon, b.horizon, f), ground: Color3.Lerp(a.ground, b.ground, f), fog: Color3.Lerp(a.fog, b.fog, f),
  fogDensity: a.fogDensity + (b.fogDensity - a.fogDensity) * f, light: Color3.Lerp(a.light, b.light, f), lightI: a.lightI + (b.lightI - a.lightI) * f,
  hemi: a.hemi + (b.hemi - a.hemi) * f, hemiSky: Color3.Lerp(a.hemiSky, b.hemiSky, f), hemiGround: Color3.Lerp(a.hemiGround, b.hemiGround, f), env: a.env + (b.env - a.env) * f, exposure: a.exposure + (b.exposure - a.exposure) * f,
});
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** the weather of a day: same for everyone on that date (no network), snow instead of rain in winter */
export function weatherOfDay(date = new Date()): Weather {
  const n = date.getFullYear() * 400 + date.getMonth() * 31 + date.getDate(), r = ((n * 9301 + 49297) % 233280) / 233280;
  const winter = [10, 11, 0, 1].includes(date.getMonth());
  return r < 0.22 ? (winter ? 'snow' : 'rain') : r < 0.5 ? 'cloudy' : 'clear';
}

export class DayNight {
  mode: TimeMode = 'real';
  /** chapter story time in hours (e.g. 23.78); overrides the mode while set */
  storyHour: number | null = null;
  /** dev/testing: fixed hour */
  debugHour: number | null = null;
  hour = 0;
  /** 0 = full day … 1 = full night (city lights) */
  night = 1;
  weather: Weather = 'clear';
  private wetK = 0; private cloudK = 0; private precip = 0;
  private fastStart = performance.now(); private fastBase = 0;
  private sky; private skyMat: ShaderMaterial; private envs: Record<'night' | 'dusk' | 'day', HDRCubeTexture>;
  private rain: ParticleSystem; private snow: ParticleSystem; private emitter: TransformNode;
  private wetMats: { m: PBRMaterial; r: number; c: Color3 }[] = [];
  /** called when city lighting should change (0 day … 1 night) */
  onNight?: (k: number) => void;
  private lastNight = -1; private t = 0;

  constructor(private scene: Scene, private world: World) {
    this.sky = MeshBuilder.CreateSphere('sky', { diameter: 1600, segments: 24, sideOrientation: 1 }, scene);
    this.sky.infiniteDistance = true; this.sky.isPickable = false; this.sky.applyFog = false;
    this.skyMat = new ShaderMaterial('sky', scene, { vertex: 'cqSky', fragment: 'cqSky' }, {
      attributes: ['position'], uniforms: ['worldViewProjection', 'zenith', 'horizon', 'ground', 'sunDir', 'sunColor', 'moonDir', 'stars', 'time', 'cloud', 'moonK'],
    });
    this.skyMat.backFaceCulling = false; this.skyMat.disableDepthWrite = true; this.sky.material = this.skyMat; this.sky.renderingGroupId = 0;
    const env = (f: string) => new HDRCubeTexture(`env/${f}_1k.hdr`, scene, 256, false, true, false, true);
    this.envs = { night: scene.environmentTexture as HDRCubeTexture, dusk: env('venice_sunset'), day: env('kloofendal_48d_partly_cloudy_puresky') };
    // precipitation follows the camera
    this.emitter = new TransformNode('weatherEmitter', scene);
    const drop = new DynamicTexture('rainDrop', { width: 8, height: 64 }, scene, false), g = drop.getContext() as CanvasRenderingContext2D;
    const grad = g.createLinearGradient(0, 0, 0, 64); grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(220,235,255,0.9)');
    g.fillStyle = grad; g.fillRect(3, 0, 2, 64); drop.hasAlpha = true; drop.update();
    this.rain = new ParticleSystem('rain', 7000, scene); this.rain.particleTexture = drop;
    this.rain.emitter = this.emitter as any; this.rain.particleEmitterType = Object.assign(new BoxParticleEmitter(), { minEmitBox: new Vector3(-22, 12, -22), maxEmitBox: new Vector3(22, 16, 22), direction1: new Vector3(-0.6, -1, -0.2), direction2: new Vector3(-0.4, -1, 0) });
    this.rain.minSize = 0.045; this.rain.maxSize = 0.07; this.rain.minScaleY = 10; this.rain.maxScaleY = 16; this.rain.minEmitPower = 16; this.rain.maxEmitPower = 20;
    this.rain.minLifeTime = 0.9; this.rain.maxLifeTime = 1.2; this.rain.emitRate = 0; this.rain.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    this.rain.color1 = new Color4(0.75, 0.82, 0.95, 0.75); this.rain.color2 = new Color4(0.8, 0.88, 1, 0.55); this.rain.colorDead = new Color4(0.8, 0.88, 1, 0); this.rain.blendMode = ParticleSystem.BLENDMODE_ADD;
    const flake = new DynamicTexture('snowFlake', 32, scene, false), f = flake.getContext() as CanvasRenderingContext2D;
    const rg = f.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); f.fillStyle = rg; f.fillRect(0, 0, 32, 32); flake.hasAlpha = true; flake.update();
    this.snow = new ParticleSystem('snow', 4000, scene); this.snow.particleTexture = flake; this.snow.emitter = this.emitter as any;
    this.snow.particleEmitterType = Object.assign(new BoxParticleEmitter(), { minEmitBox: new Vector3(-22, 8, -22), maxEmitBox: new Vector3(22, 14, 22), direction1: new Vector3(-0.3, -1, -0.2), direction2: new Vector3(0.3, -1, 0.2) });
    this.snow.minSize = 0.05; this.snow.maxSize = 0.12; this.snow.minEmitPower = 1.2; this.snow.maxEmitPower = 2; this.snow.minLifeTime = 6; this.snow.maxLifeTime = 8; this.snow.emitRate = 0;
    this.snow.color1 = new Color4(1, 1, 1, 0.9); this.snow.color2 = new Color4(0.9, 0.95, 1, 0.7); this.snow.colorDead = new Color4(1, 1, 1, 0); this.snow.minAngularSpeed = -1; this.snow.maxAngularSpeed = 1;
    this.rain.start(); this.snow.start();
    this.weather = weatherOfDay();
  }

  /** PBR surfaces that look wet in the rain (the city and the street approach) */
  addWetSurfaces(mats: PBRMaterial[]) { for (const m of mats) if (m.getClassName() === 'PBRMaterial') this.wetMats.push({ m, r: m.roughness ?? 1, c: m.albedoColor.clone() }); }

  private clockHour() {
    if (this.debugHour !== null) return this.debugHour;
    if (this.storyHour !== null) return this.storyHour;
    const now = new Date(), real = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    if (this.mode === 'night') return 23.5;
    if (this.mode === 'fast') return (this.fastBase + ((performance.now() - this.fastStart) / 60000) * (24 / 24)) % 24; // 24-minute day: 1 game hour per real minute
    return real;
  }
  setMode(mode: TimeMode) { if (mode === this.mode) return; if (mode === 'fast') { this.fastBase = this.clockHour(); this.fastStart = performance.now(); } this.mode = mode; }

  update(dt: number, camPos: Vector3) {
    this.t += dt;
    const h = this.hour = this.clockHour();
    // sun path: rises in the east (+X) at 06:00, highest in the south (+Z) at 13:00, sets in the west at 20:00 (Almaty-ish)
    const a = ((h - 6) / 14) * Math.PI;
    const sun = new Vector3(Math.cos(a), Math.sin(a) * 0.82, Math.max(0.15, Math.sin(a)) * 0.55).normalize();
    const moon = new Vector3(-sun.x * 0.7 + 0.25, Math.max(0.35, -sun.y + 0.2), -0.45).normalize();
    const e = sun.y;
    const p = e < 0 ? lerpPhase(NIGHT, DUSK, smooth(-0.22, 0, e)) : lerpPhase(DUSK, DAY, smooth(0, 0.3, e));
    // weather blends in slowly
    const wantCloud = this.weather === 'clear' ? 0 : this.weather === 'cloudy' ? 0.6 : 0.85, wantPrecip = this.weather === 'rain' || this.weather === 'snow' ? 1 : 0;
    this.cloudK += (wantCloud - this.cloudK) * Math.min(1, dt * 0.5); this.precip += (wantPrecip - this.precip) * Math.min(1, dt * 0.5);
    this.wetK += ((this.weather === 'rain' ? 1 : 0) - this.wetK) * Math.min(1, dt * 0.15);
    const grey = (c: Color3, k: number) => { const l = (c.r + c.g + c.b) / 3; return Color3.Lerp(c, new Color3(l, l, l * 1.05), k); };
    const cl = this.cloudK;
    // lights
    const light = this.world.sun, dayLight = e > -0.05;
    const dir = (dayLight ? sun : moon).scale(-1); dir.y = Math.min(dir.y, -0.35); light.direction.copyFrom(dir.normalize());
    light.diffuse.copyFrom(grey(p.light, cl * 0.6)); light.intensity = p.lightI * (1 - cl * 0.55);
    const fill = this.scene.getLightByName('fill') as any; if (fill) { fill.intensity = p.hemi * (1 + cl * 0.2); fill.diffuse.copyFrom(p.hemiSky); fill.groundColor.copyFrom(p.hemiGround); }
    // environment: pick the HDRI of the phase
    const env = e < -0.12 ? this.envs.night : e < 0.12 ? this.envs.dusk : this.envs.day;
    if (this.scene.environmentTexture !== env && env.isReady()) this.scene.environmentTexture = env;
    this.scene.environmentIntensity = p.env * (1 - cl * 0.3);
    this.scene.imageProcessingConfiguration.exposure = p.exposure;
    this.scene.fogColor.copyFrom(grey(p.fog, cl * 0.5)); this.scene.fogDensity = p.fogDensity * (1 + cl * 0.6 + this.precip * 0.8);
    this.scene.clearColor = new Color4(p.horizon.r, p.horizon.g, p.horizon.b, 1);
    // sky
    const sm = this.skyMat;
    sm.setColor3('zenith', grey(p.zenith, cl * 0.7)); sm.setColor3('horizon', grey(p.horizon, cl * 0.6)); sm.setColor3('ground', p.ground);
    sm.setVector3('sunDir', sun); sm.setColor3('sunColor', p.light.scale(Math.max(0, smooth(-0.1, 0.05, e)))); sm.setVector3('moonDir', moon);
    sm.setFloat('stars', 1 - smooth(-0.2, -0.02, e)); sm.setFloat('moonK', 1 - smooth(-0.1, 0.15, e)); sm.setFloat('time', this.t); sm.setFloat('cloud', cl);
    // city lights
    const night = 1 - smooth(-0.06, 0.1, e);
    const k = Math.max(night, cl * 0.35 * (1 - night) + night);
    if (Math.abs(k - this.lastNight) > 0.004) { this.night = k; this.lastNight = k; this.onNight?.(k); }
    // precipitation
    this.emitter.position.copyFrom(camPos);
    const snow = this.weather === 'snow';
    this.rain.emitRate = snow ? 0 : 5200 * this.precip; this.snow.emitRate = snow ? 1400 * this.precip : 0;
    // wet streets: lower roughness, slightly darker albedo
    if (this.wetMats.length) for (const w of this.wetMats) { w.m.roughness = w.r * (1 - 0.55 * this.wetK); w.m.albedoColor.copyFrom(w.c.scale(1 - 0.25 * this.wetK)); }
  }

  dispose() { this.sky.dispose(); this.rain.dispose(); this.snow.dispose(); this.envs.dusk.dispose(); this.envs.day.dispose(); }
}
