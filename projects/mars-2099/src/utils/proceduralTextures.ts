import * as THREE from 'three';

let cachedTerrainAlbedo: THREE.CanvasTexture | null = null;
let cachedTerrainBump: THREE.CanvasTexture | null = null;
let cachedMarsGlobeTex: THREE.CanvasTexture | null = null;
let cachedSolarPanelTex: THREE.CanvasTexture | null = null;
let cachedParticleTex: THREE.CanvasTexture | null = null;
let cachedHullTex: THREE.CanvasTexture | null = null;
let cachedCommandScreenTex: THREE.CanvasTexture | null = null;
let cachedLabScreenTex: THREE.CanvasTexture | null = null;

function pseudoRand(seed: number): number {
  const s = Math.sin(seed * 91.3458 + 13.71) * 47453.5453;
  return s - Math.floor(s);
}

export function getTerrainTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedTerrainAlbedo && cachedTerrainBump) {
    return { map: cachedTerrainAlbedo, bumpMap: cachedTerrainBump };
  }

  const size = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base iron-oxide regolith
  actx.fillStyle = '#9e4427';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Aeolian wind-rippled sand dunes & cross-bedding
  for (let y = 0; y < size; y += 2) {
    const wave1 = Math.sin((y / size) * Math.PI * 36) * 0.5 + 0.5;
    const wave2 = Math.sin((y / size) * Math.PI * 12 + 1.1) * 0.5 + 0.5;
    const w = wave1 * 0.65 + wave2 * 0.35;
    actx.fillStyle = `rgba(${Math.round(128 + w * 54)}, ${Math.round(50 + w * 28)}, ${Math.round(28 + w * 15)}, 0.2)`;
    actx.fillRect(0, y, size, 2);

    const bVal = Math.floor(96 + w * 58);
    bctx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.28)`;
    bctx.fillRect(0, y, size, 2);
  }

  // Subtle diagonal fracture striations
  actx.lineWidth = 1.4;
  bctx.lineWidth = 1.6;
  for (let i = 0; i < 180; i++) {
    const sx = pseudoRand(i * 4.1) * size;
    const sy = pseudoRand(i * 6.3) * size;
    const len = 24 + pseudoRand(i * 2.9) * 90;
    const ang = -0.35 + (pseudoRand(i * 8.7) - 0.5) * 0.35;
    actx.strokeStyle = 'rgba(68, 25, 16, 0.16)';
    actx.beginPath();
    actx.moveTo(sx, sy);
    actx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    actx.stroke();

    bctx.strokeStyle = 'rgba(48, 48, 48, 0.22)';
    bctx.beginPath();
    bctx.moveTo(sx, sy);
    bctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    bctx.stroke();
  }

  // Basalt & hematite soil mottling + scattered regolith pebbles
  for (let i = 0; i < 12000; i++) {
    const x = pseudoRand(i * 1.3 + 1) * size;
    const y = pseudoRand(i * 2.7 + 3) * size;
    const r = 0.6 + pseudoRand(i * 3.1 + 7) * 3.8;
    const tone = pseudoRand(i * 5.9);

    if (tone > 0.66) {
      actx.fillStyle = 'rgba(216, 115, 66, 0.23)';
      bctx.fillStyle = 'rgba(210, 210, 210, 0.3)';
    } else if (tone < 0.26) {
      actx.fillStyle = 'rgba(68, 26, 18, 0.28)';
      bctx.fillStyle = 'rgba(58, 58, 58, 0.28)';
    } else {
      actx.fillStyle = 'rgba(158, 70, 40, 0.2)';
      bctx.fillStyle = 'rgba(148, 148, 148, 0.2)';
    }
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();

    bctx.beginPath();
    bctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bctx.fill();
  }

  cachedTerrainAlbedo = new THREE.CanvasTexture(albedoCanvas);
  cachedTerrainAlbedo.wrapS = THREE.RepeatWrapping;
  cachedTerrainAlbedo.wrapT = THREE.RepeatWrapping;
  cachedTerrainAlbedo.repeat.set(22, 22);
  cachedTerrainAlbedo.anisotropy = 8;
  cachedTerrainAlbedo.colorSpace = THREE.SRGBColorSpace;

  cachedTerrainBump = new THREE.CanvasTexture(bumpCanvas);
  cachedTerrainBump.wrapS = THREE.RepeatWrapping;
  cachedTerrainBump.wrapT = THREE.RepeatWrapping;
  cachedTerrainBump.repeat.set(22, 22);

  return { map: cachedTerrainAlbedo, bumpMap: cachedTerrainBump };
}

export function getMarsGlobeTexture(): THREE.CanvasTexture {
  if (cachedMarsGlobeTex) return cachedMarsGlobeTex;

  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#dce8f2'); // North polar cap
  grad.addColorStop(0.06, '#a8492c');
  grad.addColorStop(0.28, '#cf6136');
  grad.addColorStop(0.5, '#923920');
  grad.addColorStop(0.75, '#bc522d');
  grad.addColorStop(0.93, '#9c4024');
  grad.addColorStop(1, '#e2edf5'); // South polar cap
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Dark basaltic maria & bright dust plains
  for (let i = 0; i < 520; i++) {
    const x = pseudoRand(i * 7.3) * w;
    const y = (0.1 + pseudoRand(i * 3.9) * 0.8) * h;
    const rx = 14 + pseudoRand(i * 2.1) * 78;
    const ry = 8 + pseudoRand(i * 4.7) * 42;
    const dark = pseudoRand(i * 11.1) > 0.44;
    ctx.fillStyle = dark ? 'rgba(58, 19, 14, 0.17)' : 'rgba(238, 136, 78, 0.15)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, pseudoRand(i) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Olympus Mons & Tharsis Montes volcanic calderas
  const volcanoes = [
    { x: w * 0.21, y: h * 0.39, r: 22 },
    { x: w * 0.27, y: h * 0.45, r: 13 },
    { x: w * 0.29, y: h * 0.5, r: 13 },
    { x: w * 0.31, y: h * 0.55, r: 13 },
  ];
  for (const v of volcanoes) {
    const vg = ctx.createRadialGradient(v.x, v.y, 2, v.x, v.y, v.r);
    vg.addColorStop(0, 'rgba(55, 20, 15, 0.65)');
    vg.addColorStop(0.35, 'rgba(195, 92, 52, 0.45)');
    vg.addColorStop(1, 'rgba(195, 92, 52, 0)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Valles Marineris grand canyon rift
  ctx.strokeStyle = 'rgba(38, 12, 10, 0.62)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.31, h * 0.53);
  ctx.bezierCurveTo(w * 0.39, h * 0.5, w * 0.47, h * 0.56, w * 0.57, h * 0.52);
  ctx.stroke();

  // Ares Prime glowing target beacon at Jezero Basin
  const jx = w * 0.71;
  const jy = h * 0.39;
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(jx, jy, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#00f0ff';
  ctx.beginPath();
  ctx.arc(jx, jy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Holographic latitude/longitude grid
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.15)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < w; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 32; gy < h; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  cachedMarsGlobeTex = new THREE.CanvasTexture(canvas);
  cachedMarsGlobeTex.colorSpace = THREE.SRGBColorSpace;
  return cachedMarsGlobeTex;
}

export function getSolarPanelTexture(): THREE.CanvasTexture {
  if (cachedSolarPanelTex) return cachedSolarPanelTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#051126';
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 16;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#0a2452' : '#0f316b';
      ctx.fillRect(c * cw + 2, r * ch + 1.5, cw - 4, ch - 3);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.lineWidth = 1;
      ctx.strokeRect(c * cw + 2, r * ch + 1.5, cw - 4, ch - 3);
    }
  }

  // Gold busbar traces
  ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.fillRect(size * 0.25 - 1, 0, 2, size);
  ctx.fillRect(size * 0.75 - 1, 0, 2, size);

  cachedSolarPanelTex = new THREE.CanvasTexture(canvas);
  cachedSolarPanelTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSolarPanelTex;
}

export function getHullPanelTexture(): THREE.CanvasTexture {
  if (cachedHullTex) return cachedHullTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cfd8e3';
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic bevel plates
  ctx.fillStyle = '#dde5ee';
  ctx.fillRect(8, 8, size / 2 - 14, size / 2 - 14);
  ctx.fillRect(size / 2 + 6, size / 2 + 6, size / 2 - 14, size / 2 - 14);

  ctx.strokeStyle = '#738398';
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  // Rivet detail
  ctx.fillStyle = '#526277';
  for (const px of [12, size - 12, size / 2 - 10, size / 2 + 10]) {
    for (const py of [12, size - 12, size / 2 - 10, size / 2 + 10]) {
      ctx.fillRect(px - 2, py - 2, 4, 4);
    }
  }

  cachedHullTex = new THREE.CanvasTexture(canvas);
  cachedHullTex.wrapS = THREE.RepeatWrapping;
  cachedHullTex.wrapT = THREE.RepeatWrapping;
  cachedHullTex.repeat.set(2, 2);
  cachedHullTex.colorSpace = THREE.SRGBColorSpace;
  return cachedHullTex;
}

export function getCommandScreenTexture(): THREE.CanvasTexture {
  if (cachedCommandScreenTex) return cachedCommandScreenTex;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#04111f';
  ctx.fillRect(0, 0, w, h);

  // Subtle HUD grid
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Header bar
  ctx.fillStyle = 'rgba(0, 240, 255, 0.22)';
  ctx.fillRect(14, 12, w - 28, 26);
  ctx.fillStyle = '#00f0ff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('ARES PRIME // SECTOR TELEMETRY SYNC', 24, 30);

  // Radar circle on left
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(105, 142, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(105, 142, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ff6b2c';
  ctx.beginPath();
  ctx.arc(128, 122, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(84, 158, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Telemetry waveform & bars on right
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i <= 26; i++) {
    const px = 205 + i * 11;
    const py = 95 + Math.sin(i * 0.65) * 22 + Math.cos(i * 1.3) * 8;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const bars = [
    { label: 'O2 LOOP', pct: 0.92, col: '#22c55e' },
    { label: 'SOLGRID', pct: 0.84, col: '#f59e0b' },
    { label: 'SHIELD', pct: 0.98, col: '#00f0ff' },
  ];
  bars.forEach((b, idx) => {
    const by = 148 + idx * 28;
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(b.label, 205, by + 12);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fillRect(280, by, 205, 14);
    ctx.fillStyle = b.col;
    ctx.fillRect(280, by, 205 * b.pct, 14);
  });

  cachedCommandScreenTex = new THREE.CanvasTexture(canvas);
  cachedCommandScreenTex.colorSpace = THREE.SRGBColorSpace;
  return cachedCommandScreenTex;
}

export function getLabScreenTexture(): THREE.CanvasTexture {
  if (cachedLabScreenTex) return cachedLabScreenTex;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#041322';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.fillRect(14, 12, w - 28, 26);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('RAMAN SPECTROMETER // BIOSIGNATURE ASSAY', 22, 30);

  // Spectral peaks graph
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 24; x < w - 24; x += 6) {
    const norm = (x - 24) / (w - 48);
    const peak1 = Math.exp(-Math.pow((norm - 0.28) * 18, 2)) * 115;
    const peak2 = Math.exp(-Math.pow((norm - 0.56) * 22, 2)) * 145;
    const peak3 = Math.exp(-Math.pow((norm - 0.78) * 16, 2)) * 90;
    const py = 212 - (peak1 + peak2 + peak3 + pseudoRand(x) * 10);
    if (x === 24) ctx.moveTo(x, py);
    else ctx.lineTo(x, py);
  }
  ctx.stroke();

  ctx.fillStyle = '#22c55e';
  ctx.font = '12px monospace';
  ctx.fillText('HYDRATED SILICATES: 38.6%   ORGANIC CARBON: DETECTED', 26, 240);

  cachedLabScreenTex = new THREE.CanvasTexture(canvas);
  cachedLabScreenTex.colorSpace = THREE.SRGBColorSpace;
  return cachedLabScreenTex;
}

export function getParticleSpriteTexture(): THREE.CanvasTexture {
  if (cachedParticleTex) return cachedParticleTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 235, 215, 0.58)');
  grad.addColorStop(1, 'rgba(255, 200, 170, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  cachedParticleTex = new THREE.CanvasTexture(canvas);
  return cachedParticleTex;
}
