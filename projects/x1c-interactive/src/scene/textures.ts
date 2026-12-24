import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../app/store';
import { sim, type Phase } from '../simulation/engine';
import { UI } from '../data/i18n';

const PHASE_NAMES: Record<Phase, { kk: string; ru: string; en: string }> = {
  idle: { kk: 'Дайын', ru: 'Готов', en: 'Ready' },
  preparing: { kk: 'Дайындық', ru: 'Подготовка', en: 'Preparing' },
  heating: { kk: 'Қыздыру', ru: 'Нагрев', en: 'Heating' },
  calibration: { kk: 'Калибрлеу', ru: 'Калибровка', en: 'Calibrating' },
  printing: { kk: 'Басып шығару', ru: 'Печать', en: 'Printing' },
  cooling: { kk: 'Салқындату', ru: 'Охлаждение', en: 'Cooling' },
  complete: { kk: 'Аяқталды', ru: 'Готово', en: 'Complete' },
};
export const phaseName = (p: Phase, lang: 'kk' | 'ru' | 'en') => PHASE_NAMES[p][lang];

const FONT = '"Inter", "Segoe UI", system-ui, sans-serif';

/** Fine bead-blasted / brushed anodized aluminum roughness & bump texture. */
export function useBrushedMetalTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 512, 512);

    let seed = 1337;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    // Subtle vertical anodized grain lines + micro bead blast
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const h = 18 + rnd() * 64;
      const v = Math.round(116 + (rnd() - 0.5) * 26);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 1, h);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    return t;
  }, []);
}

/** 2x2 diagonal twill carbon-fiber weave texture for the CoreXY X-axis rods. */
export function useCarbonWeaveTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#16191e';
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const alt = ((x / 8 + y / 8) & 1) === 0;
        g.fillStyle = alt ? '#262b33' : '#121519';
        g.fillRect(x + 1, y + 1, 6, 6);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 3);
    return t;
  }, []);
}

/** Helical thread bump/albedo map for the 3 Z-axis steel lead screws. */
export function useLeadScrewTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d')!;
    for (let y = 0; y < 128; y++) {
      const s = Math.sin((y / 8) * Math.PI * 2);
      const v = Math.round(175 + s * 45);
      g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      g.fillRect(0, y, 64, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 22);
    return t;
  }, []);
}

/** Crisp laser-etched wordmark on the front aluminum header band. */
export function useBandTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1536;
    c.height = 240;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = '#363b42';
    g.textBaseline = 'middle';
    g.font = `700 44px ${FONT}`;
    g.fillText('Bambu', 520, 96);
    g.fillText('Lab', 520, 146);
    g.fillStyle = '#6c737d';
    g.fillRect(692, 76, 3, 90);
    g.fillStyle = '#2d3239';
    g.font = `600 118px ${FONT}`;
    g.fillText('X1-Carbon', 724, 124);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
}

/** Side panel neutral branded mark. */
export function useSideTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = '#2a2e35';
    // Minimalist architectural twin-block emblem inspired by enclosure silhouette
    g.fillRect(458, 118, 46, 86);
    g.fillRect(520, 118, 46, 52);
    g.fillRect(458, 216, 46, 52);
    g.fillRect(520, 182, 46, 86);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 74px ${FONT}`;
    g.fillText('Bambu Lab', 512, 338);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
}

/** Door handle laser-etched text. */
export function useHandleTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const g = c.getContext('2d')!;
    g.fillStyle = '#d3d9e1';
    g.fillRect(0, 0, 512, 160);
    g.fillStyle = '#3f4650';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 54px ${FONT}`;
    g.fillText('Bambu Lab', 256, 82);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

/** High-DPI golden-bronze textured PEI spring steel plate. */
export function usePeiPlateTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const g = c.getContext('2d')!;
    g.fillStyle = '#8e6f42';
    g.fillRect(0, 0, 1024, 1024);

    let seed = 42;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 24000; i++) {
      const x = rnd() * 1024;
      const y = rnd() * 1024;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,232,182,0.16)' : 'rgba(38,26,10,0.16)';
      g.fillRect(x, y, 2.5, 2.5);
    }

    const pad = 54;
    const span = 1024 - pad * 2;
    g.strokeStyle = 'rgba(255,244,218,0.18)';
    g.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const p = pad + (span * i) / 8;
      g.beginPath();
      g.moveTo(pad, p);
      g.lineTo(1024 - pad, p);
      g.moveTo(p, pad);
      g.lineTo(p, 1024 - pad);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,246,222,0.48)';
    g.lineWidth = 3;
    g.strokeRect(pad, pad, span, span);

    // Front silk-screened info strip (matching x1c-front.jpg)
    g.fillStyle = 'rgba(224,218,206,0.92)';
    g.fillRect(42, 948, 940, 48);
    g.fillStyle = '#2a2620';
    g.font = `700 26px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText('⚠ HOT SURFACE   ·   TEXTURED PEI PLATE   ·   256×256×256 mm', 72, 972);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
}

/** Live (simulated) 5-inch touchscreen LCD UI. Supports power-off & QR pairing states! */
export function useScreenTexture() {
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 480;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  const draw = () => {
    const g = canvas.getContext('2d')!;
    const { lang, color, poweredOn, wifiConnected, qrScreen, materialId } = useApp.getState();
    const W = canvas.width;
    const H = canvas.height;

    if (!poweredOn) {
      g.fillStyle = '#05070a';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#1e2733';
      g.font = `600 24px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('OFF', W / 2, H / 2);
      g.textAlign = 'left';
      texture.needsUpdate = true;
      return;
    }

    // Sleek Bambu X1C dark UI background
    const grd = g.createLinearGradient(0, 0, W, H);
    grd.addColorStop(0, '#111720');
    grd.addColorStop(1, '#090d13');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    // Left vertical icon rail
    g.fillStyle = '#17202b';
    g.fillRect(0, 0, 74, H);
    [76, 152, 228, 304, 380].forEach((cy, idx) => {
      g.fillStyle = idx === 0 ? '#2ee6d6' : '#4a5a6b';
      g.beginPath();
      g.roundRect(19, cy - 18, 36, 36, 10);
      g.fill();
    });

    // Top bar
    g.fillStyle = '#e9f0f6';
    g.font = `700 26px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText('X1-Carbon', 98, 36);

    g.fillStyle = wifiConnected ? '#2ee6d6' : '#f59e0b';
    g.font = `700 20px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(wifiConnected ? 'Wi-Fi 2.4G ●' : 'Wi-Fi ○', W - 28, 36);
    g.textAlign = 'left';

    if (qrScreen) {
      // Render crisp QR pairing screen for Lesson Step 3
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.roundRect(130, 82, 260, 260, 18);
      g.fill();

      // Deterministic QR matrix pattern
      g.fillStyle = '#0b0f14';
      const qx = 154, qy = 106, cell = 12;
      for (let r = 0; r < 17; r++) {
        for (let c2 = 0; c2 < 17; c2++) {
          const finder =
            (r < 5 && c2 < 5) ||
            (r < 5 && c2 > 11) ||
            (r > 11 && c2 < 5);
          const finderInner =
            (r >= 1 && r <= 3 && c2 >= 1 && c2 <= 3) ||
            (r >= 1 && r <= 3 && c2 >= 13 && c2 <= 15) ||
            (r >= 13 && r <= 15 && c2 >= 1 && c2 <= 3);
          const bit = ((r * 19 + c2 * 31 + r * c2) % 3) === 0;
          if ((finder && !finderInner) || (r === 2 && (c2 === 2 || c2 === 14)) || (r === 14 && c2 === 2) || (!finder && bit)) {
            g.fillRect(qx + c2 * cell, qy + r * cell, cell - 1, cell - 1);
          }
        }
      }

      g.fillStyle = '#ffffff';
      g.font = `700 32px ${FONT}`;
      g.fillText('Bambu Handy QR', 420, 155);
      g.fillStyle = '#9fb2c4';
      g.font = `500 22px ${FONT}`;
      g.fillText('Scan with phone app', 420, 205);
      g.fillStyle = '#2ee6d6';
      g.fillText('PIN: 849-210 (DEMO)', 420, 255);
      texture.needsUpdate = true;
      return;
    }

    // Main Dashboard Cards
    g.fillStyle = '#18222e';
    g.beginPath();
    g.roundRect(96, 72, 370, 290, 18);
    g.fill();

    g.beginPath();
    g.roundRect(486, 72, 286, 290, 18);
    g.fill();

    g.fillStyle = '#ffffff';
    g.font = `700 38px ${FONT}`;
    g.fillText(phaseName(sim.phase, lang), 122, 122);

    // Nozzle & Bed pills
    g.font = `500 24px ${FONT}`;
    g.fillStyle = '#95a7b8';
    g.fillText(UI.nozzle[lang], 122, 188);
    g.fillText(UI.bed[lang], 122, 244);
    g.fillText('AMS / Spool', 122, 300);

    g.font = `700 30px ${FONT}`;
    g.fillStyle = '#ff9f43';
    g.fillText(`${Math.round(sim.nozzle)} °C`, 280, 188);
    g.fillStyle = '#54c7fc';
    g.fillText(`${Math.round(sim.bed)} °C`, 280, 244);

    g.fillStyle = color;
    g.beginPath();
    g.arc(294, 300, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e2ebf3';
    g.font = `700 24px ${FONT}`;
    g.fillText(materialId, 316, 300);

    // Circular progress ring in right card
    const cx = 629, cy = 200, r = 82;
    g.lineWidth = 16;
    g.strokeStyle = '#243242';
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();

    const p =
      sim.phase === 'printing'
        ? sim.progress
        : sim.phase === 'complete' || sim.phase === 'cooling'
          ? 1
          : 0;
    g.strokeStyle = '#2ee6d6';
    g.beginPath();
    g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    g.stroke();

    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `800 38px ${FONT}`;
    g.fillText(`${Math.round(p * 100)}%`, cx, cy + 2);
    g.textAlign = 'left';

    // Bottom progress bar
    g.fillStyle = '#18222e';
    g.beginPath();
    g.roundRect(96, 386, 676, 22, 11);
    g.fill();

    const barP = Math.min(1, sim.phase === 'printing' ? sim.progress : sim.phaseProgress());
    if (barP > 0.01) {
      g.fillStyle = '#2ee6d6';
      g.beginPath();
      g.roundRect(96, 386, Math.max(22, 676 * barP), 22, 11);
      g.fill();
    }

    g.fillStyle = '#6f8294';
    g.font = `600 18px ${FONT}`;
    g.fillText(UI.simLabel[lang], 98, 442);

    texture.needsUpdate = true;
  };

  const acc = useRef(1);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current > 0.25) {
      acc.current = 0;
      draw();
    }
  });

  return texture;
}
