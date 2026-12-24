'use strict';
/* =====================================================================
   CUSTOM 60-FPS 3D CANVAS ENGINE (PROJECTION, 3D CUBES, 3D TUNNEL,
   3D SPACE SHOOTER, 3D ORBITING BOSS CORE, SHARD EXPLOSIONS)
   ===================================================================== */

const IMG_CACHE = {};
function preloadHardwareImages() {
  if (typeof DEVICES === 'undefined') return;
  DEVICES.forEach(d => {
    if (IMG_CACHE[d.id]) return;
    const im = new Image();
    im.src = d.photo;
    IMG_CACHE[d.id] = im;
  });
}

function project3D(x, y, z, w, h, fov = 440) {
  const safeZ = Math.max(25, z);
  const scale = fov / safeZ;
  return {
    sx: w / 2 + x * scale,
    sy: h / 2 + y * scale,
    s: scale
  };
}

function rotPt(p, rx, ry) {
  // Rotate around Y then X
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const y2 = p.y * cx - z1 * sx;
  const z2 = p.y * sx + z1 * cx;
  return { x: x1, y: y2, z: z2 };
}

function draw3DCube(ctx, cx, cy, cz, half, rx, ry, w, h, opts = {}) {
  const verts = [
    { x: -half, y: -half, z: -half }, { x: half, y: -half, z: -half },
    { x: half, y: half, z: -half }, { x: -half, y: half, z: -half },
    { x: -half, y: -half, z: half }, { x: half, y: -half, z: half },
    { x: half, y: half, z: half }, { x: -half, y: half, z: half }
  ].map(v => {
    const r = rotPt(v, rx, ry);
    return { x: r.x + cx, y: r.y + cy, z: r.z + cz };
  });

  const faces = [
    { idx: [0, 1, 2, 3], front: true, shade: 1.0 },
    { idx: [5, 4, 7, 6], front: false, shade: 0.55 },
    { idx: [4, 0, 3, 7], front: false, shade: 0.72 },
    { idx: [1, 5, 6, 2], front: false, shade: 0.85 },
    { idx: [4, 5, 1, 0], front: false, shade: 0.92 },
    { idx: [3, 2, 6, 7], front: false, shade: 0.62 }
  ];

  const projected = verts.map(v => project3D(v.x, v.y, v.z, w, h));
  const sorted = faces.map(f => {
    const avgZ = f.idx.reduce((s, i) => s + verts[i].z, 0) / 4;
    return { ...f, avgZ };
  }).sort((a, b) => b.avgZ - a.avgZ);

  const baseCol = opts.color || '#0284c7';
  const strokeCol = opts.highlight ? '#34d399' : '#38bdf8';

  for (const f of sorted) {
    const p0 = projected[f.idx[0]], p1 = projected[f.idx[1]], p2 = projected[f.idx[2]], p3 = projected[f.idx[3]];
    // Backface test in screen coords
    const cross = (p1.sx - p0.sx) * (p2.sy - p0.sy) - (p1.sy - p0.sy) * (p2.sx - p0.sx);
    if (cross < 0) continue;

    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();

    ctx.fillStyle = f.front ? '#0f172a' : baseCol;
    ctx.globalAlpha = f.front ? 0.96 : f.shade * 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = opts.highlight ? 3 : 1.6;
    ctx.strokeStyle = strokeCol;
    ctx.stroke();

    // Draw real hardware photo on the front face!
    if (f.front && opts.img && opts.img.complete && opts.img.naturalWidth > 0) {
      const minX = Math.min(p0.sx, p1.sx, p2.sx, p3.sx);
      const maxX = Math.max(p0.sx, p1.sx, p2.sx, p3.sx);
      const minY = Math.min(p0.sy, p1.sy, p2.sy, p3.sy);
      const maxY = Math.max(p0.sy, p1.sy, p2.sy, p3.sy);
      const bw = maxX - minX, bh = maxY - minY;
      if (bw > 18 && bh > 18) {
        ctx.save();
        ctx.clip();
        ctx.drawImage(opts.img, minX + 3, minY + 3, bw - 6, bh - 6);
        ctx.restore();
      }
    }
  }

  // Screen center for hit-testing & label
  const center = project3D(cx, cy, cz, w, h);
  if (opts.label && center.s > 0.35) {
    ctx.save();
    const fontSize = Math.max(10, Math.min(15, Math.round(20 * center.s)));
    ctx.font = `800 ${fontSize}px Exo 2, sans-serif`;
    const tw = ctx.measureText(opts.label).width + 14;
    const ly = center.sy + half * center.s + 14;
    ctx.fillStyle = opts.highlight ? '#065f46' : 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(center.sx - tw / 2, ly - fontSize, tw, fontSize + 8, 6);
    ctx.fill();
    ctx.strokeStyle = opts.highlight ? '#34d399' : '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(opts.label, center.sx, ly);
    ctx.restore();
  }
  return { sx: center.sx, sy: center.sy, radius: half * center.s * 1.25 };
}

/* ==================== 3D SHARDS / SHOCKWAVES ==================== */
function spawn3DShards(arr, x, y, col = '#38bdf8', n = 22) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 6;
    arr.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5, life: 32, max: 32, size: 4 + Math.random() * 6, col });
  }
}

function drawShardsAndRings(ctx, shards, rings) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.r += r.vr;
    r.life--;
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.life / r.max);
    ctx.strokeStyle = r.col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (r.life <= 0) rings.splice(i, 1);
  }
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.x += s.vx; s.y += s.vy; s.vy += 0.14; s.life--;
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    ctx.fillStyle = s.col;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.life * 0.2);
    ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
    ctx.restore();
    if (s.life <= 0) shards.splice(i, 1);
  }
}

/* ==================== 3D BOSS CORE RENDERER ==================== */
function renderBossCore3D(ctx, w, h, t, hpPct, hitFlash) {
  ctx.clearRect(0, 0, w, h);
  // Starfield backdrop
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 197 + t * 18) % w);
    const sy = ((i * 113) % h);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.fillRect(sx, sy, 2, 2);
  }

  const cx = w * 0.72, cy = h * 0.5;
  // Rotating 3D armor rings
  const ringCount = 3;
  for (let r = 0; r < ringCount; r++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * (r % 2 ? 1.1 : -0.8) + r);
    ctx.scale(1, 0.48 + r * 0.16);
    ctx.strokeStyle = hitFlash > 0 ? '#ffffff' : r === 0 ? '#f43f5e' : r === 1 ? '#f59e0b' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 56 + r * 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Orbiting 3D shield cubes
  const cubes = Math.max(1, Math.ceil(hpPct * 6));
  for (let i = 0; i < cubes; i++) {
    const ang = t * 1.4 + (i * Math.PI * 2) / cubes;
    const ox = Math.cos(ang) * 95 + (w * 0.22);
    const oy = Math.sin(ang) * 32;
    const oz = 320 + Math.sin(ang) * 75;
    draw3DCube(ctx, ox, oy, oz, 16, t * 2 + i, t * 1.5, w, h, { color: hitFlash > 0 ? '#fff' : '#e11d48' });
  }

  // Central molten thermal core
  const pulse = 1 + Math.sin(t * 5) * 0.08;
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44 * pulse);
  g.addColorStop(0, hitFlash > 0 ? '#ffffff' : '#fef08a');
  g.addColorStop(0.5, '#f43f5e');
  g.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 44 * pulse, 0, Math.PI * 2);
  ctx.fill();
}

/* ==================== 3D EXPEDITION SKY & FLOATING MONOLITHS ==================== */
let EXP_SKY_RAF = 0;
function startExpeditionSky3D(canvas, worldId = 1) {
  cancelAnimationFrame(EXP_SKY_RAF);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const worldCols = ['#38bdf8', '#34d399', '#fbbf24', '#a78bfa'];
  const accent = worldCols[(worldId - 1) % 4];
  const floaters = [
    { x: -290, y: -120, z: 460, s: 24, spd: 0.9, col: accent },
    { x: 300, y: -110, z: 490, s: 22, spd: -1.1, col: '#f59e0b' },
    { x: -320, y: 110, z: 540, s: 18, spd: 1.2, col: '#ec4899' },
    { x: 315, y: 105, z: 510, s: 20, spd: -0.8, col: '#10b981' }
  ];
  const pts = Array.from({ length: 36 }, (_, i) => ({
    x: (Math.sin(i * 7.3) * 420), y: (Math.cos(i * 4.1) * 200), z: 220 + (i * 19) % 580
  }));

  function frame(now) {
    if (!document.body.contains(canvas)) return;
    const t = now * 0.001;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Drifting ambient 3D particles
    for (const p of pts) {
      const zz = p.z - ((t * 45) % 450);
      const safeZ = zz < 60 ? zz + 450 : zz;
      const pr = project3D(p.x, p.y + Math.sin(t + p.x) * 14, safeZ, w, h, 380);
      ctx.fillStyle = accent;
      ctx.globalAlpha = Math.max(0.15, Math.min(0.75, 1 - safeZ / 700));
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, Math.max(1.2, 3.2 * pr.s), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Orbiting 3D Wireframe/Shaded Monolith Cubes on perimeter
    floaters.forEach((f, idx) => {
      const fy = f.y + Math.sin(t * 1.4 + idx) * 18;
      draw3DCube(ctx, f.x, fy, f.z, f.s, t * f.spd, t * 1.1 + idx, w, h, { color: f.col });
    });

    EXP_SKY_RAF = requestAnimationFrame(frame);
  }
  EXP_SKY_RAF = requestAnimationFrame(frame);
}

/* ==================== 3D MECHANICAL PRIZE DRUM (КАЗИНО-САПАЛЫ БАРАБАН) ==================== */
function createPrizeDrum3D(canvas, segs, onLanded) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2 + 8;
  const R = Math.min(W, H) * 0.41;
  const N = segs.length;
  const slice = (Math.PI * 2) / N;

  let angle = -Math.PI / 2;
  let vel = 0;
  let spinning = false;
  let clackAng = 0;
  let lastPeg = -1;
  let rafId = 0;
  const sparks = [];

  function draw(now) {
    if (!document.body.contains(canvas)) { cancelAnimationFrame(rafId); return; }
    ctx.clearRect(0, 0, W, H);
    const t = now * 0.001;

    // Outer glow aura
    const aura = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R + 28);
    aura.addColorStop(0, 'rgba(245, 158, 11, 0.45)');
    aura.addColorStop(1, 'transparent');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(cx, cy, R + 28, 0, Math.PI * 2); ctx.fill();

    // 3D Metallic Bezel Rim
    const rimG = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rimG.addColorStop(0, '#475569'); rimG.addColorStop(0.5, '#0f172a'); rimG.addColorStop(1, '#334155');
    ctx.fillStyle = rimG;
    ctx.beginPath(); ctx.arc(cx, cy, R + 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3.5; ctx.stroke();

    // 24 Chasing Rim LEDs
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      const lx = cx + Math.cos(a) * (R + 9);
      const ly = cy + Math.sin(a) * (R + 9);
      const active = spinning ? ((Math.floor(t * 16) + i) % 3 === 0) : ((Math.floor(t * 3) + i) % 2 === 0);
      ctx.fillStyle = active ? (i % 2 ? '#fde047' : '#38bdf8') : '#334155';
      ctx.beginPath(); ctx.arc(lx, ly, active ? 4.2 : 3, 0, Math.PI * 2); ctx.fill();
    }

    // Wheel Segments
    const colors = [
      ['#0ea5e9', '#0369a1'], ['#8b5cf6', '#5b21b6'], ['#f59e0b', '#b45309'], ['#10b981', '#047857'],
      ['#f43f5e', '#be123c'], ['#ec4899', '#9d174d'], ['#06b6d4', '#0e7490'], ['#eab308', '#a16207']
    ];
    for (let i = 0; i < N; i++) {
      const a0 = angle + i * slice;
      const a1 = a0 + slice;
      const [cTop, cBot] = colors[i % colors.length];
      const wg = ctx.createRadialGradient(cx, cy, 18, cx, cy, R);
      wg.addColorStop(0, cTop); wg.addColorStop(1, cBot);
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();

      // Text & Icon along radial wedge
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + slice / 2);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px "Exo 2", sans-serif';
      ctx.textAlign = 'right';
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 4;
      ctx.fillText(segs[i].label, R - 18, 5);
      ctx.restore();
    }

    // Golden Divider Pegs
    for (let i = 0; i < N; i++) {
      const a = angle + i * slice;
      const px = cx + Math.cos(a) * (R - 4);
      const py = cy + Math.sin(a) * (R - 4);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // Center 3D Hub Cap
    const hubG = ctx.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, 32);
    hubG.addColorStop(0, '#fef08a'); hubG.addColorStop(0.6, '#f59e0b'); hubG.addColorStop(1, '#78350f');
    ctx.fillStyle = hubG;
    ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 14px "Exo 2"'; ctx.textAlign = 'center';
    ctx.fillText('3D', cx, cy + 5);

    // Top Spring-Loaded Clacker Pointer
    ctx.save();
    ctx.translate(cx, cy - R - 14);
    ctx.rotate(clackAng);
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(-12, -8); ctx.lineTo(12, -8); ctx.lineTo(0, 22); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();

    // Update Spin Physics
    if (spinning) {
      angle += vel;
      vel *= 0.984;
      clackAng *= 0.72;

      // Detect peg passing top (-PI/2)
      const rel = ((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const pegIdx = Math.floor(rel / slice);
      if (pegIdx !== lastPeg) {
        lastPeg = pegIdx;
        clackAng = -0.45;
        if (typeof sfx !== 'undefined') sfx.tick();
      }

      if (vel < 0.0022) {
        spinning = false;
        vel = 0;
        clackAng = 0;
        const winRel = ((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const winIdx = Math.floor(winRel / slice) % N;
        spawn3DShards(sparks, cx, cy, '#fbbf24', 32);
        if (onLanded) onLanded(winIdx);
      }
    }

    drawShardsAndRings(ctx, sparks, []);
    rafId = requestAnimationFrame(draw);
  }
  rafId = requestAnimationFrame(draw);

  return {
    spin() {
      if (spinning) return;
      spinning = true;
      vel = 0.36 + Math.random() * 0.14;
      if (typeof sfx !== 'undefined') sfx.whoosh();
    }
  };
}

/* ==================== 3D OSCILLOSCOPE WAVE TUNER (ЖИІЛІК ОСЦИЛЛОГРАФЫ) ==================== */
function initOscilloscopeCanvas(canvas, getIdx, targetIdx) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let raf = 0;
  function loop(now) {
    if (!document.body.contains(canvas)) { cancelAnimationFrame(raf); return; }
    const w = canvas.width, h = canvas.height;
    const t = now * 0.004;
    const cur = getIdx();
    const matched = cur === targetIdx;
    ctx.fillStyle = '#040d1a';
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Target ghost wave
    const tFreq = 0.025 + targetIdx * 0.022;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w; x += 3) {
      const y = h / 2 + Math.sin(x * tFreq - t * 1.4) * 28;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Active tuned wave
    const freq = 0.025 + cur * 0.022;
    ctx.strokeStyle = matched ? '#10b981' : '#38bdf8';
    ctx.shadowColor = matched ? '#10b981' : '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let x = 0; x < w; x += 2) {
      const y = h / 2 + Math.sin(x * freq - t * (1.2 + cur * 0.45)) * 28;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
}

/* ==================== 3D HOLOGRAM TURNTABLE PREVIEW ==================== */
function startHoloTurntable3D(canvas, devId) {
  if (!canvas) return;
  preloadHardwareImages();
  const ctx = canvas.getContext('2d');
  let raf = 0;
  function frame(now) {
    if (!document.body.contains(canvas)) { cancelAnimationFrame(raf); return; }
    const w = canvas.width, h = canvas.height;
    const t = now * 0.0012;
    ctx.clearRect(0, 0, w, h);

    // Hologram base rings
    ctx.save();
    ctx.translate(w / 2, h - 22);
    ctx.scale(1, 0.32);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 66, t * 2, t * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    draw3DCube(ctx, 0, -6 + Math.sin(t * 2.5) * 6, 300, 56, Math.sin(t) * 0.22, t * 1.1, w, h, {
      img: IMG_CACHE[devId],
      color: '#0284c7',
      highlight: true
    });
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}

/* =====================================================================
   TRUE 360° 3D FLOATING SKY-ISLANDS ARCHIPELAGO ENGINE (EXPEDITION MAP)
   - 13 Interactive 3D Floating Quest Islands + 4 Megastructure Landmarks
   - Volumetric Multi-Tiered Crystal/Rock Island Hulls with 3D Shading
   - 3D Monuments on Every Island (3D Chests, 3D Boss Citadel, 3D Wheel, 3D Coils)
   - Animated 3D Parabolic Plasma Bridges & 3D Jumping Player Guardian
   - Full 360° Orbit Drag + Zoom + Direct 3D Island Hit-Testing
   ===================================================================== */

const ISLAND_3D_LAYOUT = [
  { id: 0,  x: -365, y:  22, z:  -20, r: 43 }, // 0: База
  { id: 1,  x: -265, y:  14, z:   75, r: 37 }, // 1: Сынақ
  { id: 2,  x: -175, y:   6, z:  -35, r: 38 }, // 2: Қола жәшік
  { id: 3,  x:  -90, y:   0, z:   40, r: 41 }, // 3: Жол айрығы (Fork: -> 4 or -> 7)
  { id: 4,  x:  -55, y: -14, z:  165, r: 37 }, // 4: Қызу тұзағы (Upper branch)
  { id: 5,  x:   55, y: -22, z:  195, r: 39 }, // 5: Күміс сандық (Upper branch)
  { id: 6,  x:  155, y: -18, z:  125, r: 39 }, // 6: Миссия А (Upper branch -> 8)
  { id: 7,  x:   25, y:  10, z:  -95, r: 39 }, // 7: Мимик сандық! (Lower shortcut -> 8)
  { id: 8,  x:  145, y:  -6, z:  -15, r: 42 }, // 8: Сәттілік турбинасы (Merge point)
  { id: 9,  x:  225, y: -18, z: -135, r: 37 }, // 9: Кернеу тұзағы
  { id: 10, x:  285, y: -28, z:  -15, r: 42 }, // 10: Алтын сандық
  { id: 11, x:  365, y: -42, z:  115, r: 56 }  // 11: Сектор Боссы (ОМЕГА-ГЛИТЧ ЦИТАДЕЛІ)
];

const SCENIC_MEGA_ISLANDS = [
  { id: 'mega-cpu',  label: '🧠 CPU КРИСТАЛЛ АРАЛЫ',    x: -290, y: -28, z: -185, r: 42, col: '#0ea5e9', glow: '#38bdf8', kind: 'cpu' },
  { id: 'mega-gpu',  label: '🎮 GPU ТЕРМО-РЕАКТОР',    x: -310, y:  24, z:  220, r: 40, col: '#f59e0b', glow: '#fde047', kind: 'gpu' },
  { id: 'mega-ram',  label: '⚡ RAM НЕОН МАЯГЫ',       x:  345, y: -32, z: -215, r: 40, col: '#10b981', glow: '#34d399', kind: 'ram' },
  { id: 'mega-core', label: '🔮 КВАНТТЫҚ ОБСЕРВАТОРИЯ', x:  145, y:  26, z:  215, r: 38, col: '#8b5cf6', glow: '#c084fc', kind: 'core' }
];

const WORLD_BIOMES_3D = {
  1: { skyTop: '#06102b', skyMid: '#0c2752', skyBot: '#09384d', topA: '#06b6d4', topB: '#2563eb', rock: '#1e3a5f', crystal: '#38bdf8', bridge: '#22d3ee' },
  2: { skyTop: '#041f1e', skyMid: '#064e3b', skyBot: '#0f172a', topA: '#10b981', topB: '#0284c7', rock: '#11423b', crystal: '#34d399', bridge: '#2dd4bf' },
  3: { skyTop: '#1c0938', skyMid: '#3b0764', skyBot: '#1e1b4b', topA: '#a855f7', topB: '#ec4899', rock: '#35185a', crystal: '#f472b6', bridge: '#c084fc' },
  4: { skyTop: '#290718', skyMid: '#4c0519', skyBot: '#111827', topA: '#f43f5e', topB: '#f59e0b', rock: '#451225', crystal: '#fbbf24', bridge: '#fb7185' }
};

let EXP_ISLANDS_CTRL = null;

function createIslandsExpedition3D(canvas, opts = {}) {
  if (EXP_ISLANDS_CTRL && EXP_ISLANDS_CTRL.destroy) EXP_ISLANDS_CTRL.destroy();
  if (!canvas) return null;
  preloadHardwareImages();

  const ctx = canvas.getContext('2d');
  const state = {
    worldId: opts.worldId || 1,
    nodes: opts.nodes || [],
    curNode: opts.curNode || 0,
    nextIds: opts.nextIds || [],
    charId: opts.charId || 'falcon',
    accId: opts.accId || null,
    yaw: opts.initialYaw !== undefined ? opts.initialYaw : 0.26,
    pitch: opts.initialPitch !== undefined ? opts.initialPitch : 0.46,
    zoom: opts.initialZoom || 1.0,
    autoOrbit: false,
    dragging: false,
    dragMoved: 0,
    lastX: 0,
    lastY: 0,
    hoveredId: null,
    jumpAnim: null,
    screenHits: [],
    rafId: 0,
    alive: true,
    stars: Array.from({ length: 75 }, (_, i) => ({
      x: Math.sin(i * 12.7) * 680,
      y: Math.cos(i * 7.3) * 340 - 40,
      z: Math.sin(i * 4.9) * 580,
      s: 1.1 + (i % 3) * 0.9
    }))
  };

  function worldToCam(wx, wy, wz) {
    return rot3D(wx, wy, wz, state.yaw, state.pitch);
  }

  function camToScreen(cx, cy, cz, w, h) {
    const fov = 560 * state.zoom;
    const camDist = 760;
    const safeZ = Math.max(80, camDist - cz);
    const s = fov / safeZ;
    return { sx: w / 2 + cx * s, sy: h * 0.54 + cy * s, s, depth: cz };
  }

  // Draw a complete 3D Floating Island Unit strictly bottom-to-top so the rock hull NEVER covers the top deck or monument!
  function drawCompleteIslandUnit(unit, W, H, t, biome) {
    const { isl, topCol, rockCol, rimCol, idx, isMega } = unit;
    const bob = Math.sin(t * 2.1 + idx * 0.8) * (isMega ? 5.2 : 3.6);
    const cx = isl.x, cy = isl.y + bob, cz = isl.z;
    const R = isl.r;
    const sides = 8;
    const hDeck = 8;
    const hMid = R * 0.56;
    const hTip = R * 1.32;

    const ringTop = [], ringDeckBot = [], ringMid = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
      const ca = Math.cos(a), sa = Math.sin(a);
      const jag = 1 + (i % 2 ? 0.08 : -0.06);
      ringTop.push(worldToCam(cx + ca * R, cy, cz + sa * R));
      ringDeckBot.push(worldToCam(cx + ca * (R * 0.93), cy + hDeck, cz + sa * (R * 0.93)));
      ringMid.push(worldToCam(cx + ca * (R * 0.60 * jag), cy + hMid, cz + sa * (R * 0.60 * jag)));
    }
    const tipPt = worldToCam(cx, cy + hTip, cz);
    const centerCam = worldToCam(cx, cy, cz);
    const sc = camToScreen(centerCam.x, centerCam.y, centerCam.z, W, H);
    const lightDir = { x: 0.42, y: -0.68, z: 0.6 };

    // STEP 1: Under-Island Levitation Energy Ring & Crystal Core
    const underSc = camToScreen(tipPt.x, tipPt.y + 5, tipPt.z, W, H);
    ctx.save();
    const uR = Math.max(4, 14 * underSc.s);
    const ug = ctx.createRadialGradient(underSc.sx, underSc.sy, 1, underSc.sx, underSc.sy, uR);
    ug.addColorStop(0, '#ffffff');
    ug.addColorStop(0.45, rimCol);
    ug.addColorStop(1, 'transparent');
    ctx.fillStyle = ug;
    ctx.beginPath(); ctx.arc(underSc.sx, underSc.sy, uR, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // STEP 2: Multi-Tiered 3D Crystal/Rock Lower Hull Facets (sorted back-to-front among hull facets)
    const hullFaces = [];
    const buildHullFace = (verts, baseCol, strokeHex) => {
      const avgZ = verts.reduce((s, v) => s + v.z, 0) / verts.length;
      const ux = verts[1].x - verts[0].x, uy = verts[1].y - verts[0].y, uz = verts[1].z - verts[0].z;
      const vx = verts[2].x - verts[0].x, vy = verts[2].y - verts[0].y, vz = verts[2].z - verts[0].z;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const dot = Math.max(0, nx * lightDir.x + ny * lightDir.y + nz * lightDir.z);
      hullFaces.push({
        z: avgZ,
        verts,
        fillTop: shadeHex3D(baseCol, 0.72 + dot * 0.65),
        fillBot: shadeHex3D(baseCol, 0.45 + dot * 0.45),
        stroke: strokeHex
      });
    };

    for (let i = 0; i < sides; i++) {
      const nxt = (i + 1) % sides;
      const spireCol = i % 2 === 0 ? rockCol : shadeHex3D(rockCol, 1.25);
      buildHullFace([ringMid[i], ringMid[nxt], tipPt], spireCol, 'rgba(56, 189, 248, 0.28)');
      buildHullFace([ringDeckBot[i], ringDeckBot[nxt], ringMid[nxt], ringMid[i]], shadeHex3D(rockCol, 1.22), 'rgba(56, 189, 248, 0.34)');
      buildHullFace([ringTop[i], ringTop[nxt], ringDeckBot[nxt], ringDeckBot[i]], topCol, rimCol);
    }

    hullFaces.sort((a, b) => a.z - b.z);
    for (const f of hullFaces) {
      const pts = f.verts.map(v => camToScreen(v.x, v.y, v.z, W, H));
      let minY = pts[0].sy, maxY = pts[0].sy;
      ctx.beginPath();
      ctx.moveTo(pts[0].sx, pts[0].sy);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].sx, pts[i].sy);
        if (pts[i].sy < minY) minY = pts[i].sy;
        if (pts[i].sy > maxY) maxY = pts[i].sy;
      }
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, minY, 0, Math.max(minY + 2, maxY));
      fg.addColorStop(0, f.fillTop);
      fg.addColorStop(1, f.fillBot);
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.strokeStyle = f.stroke;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // STEP 3: Lush Gradient Island Top Platform Deck (guaranteed ON TOP of rock hull!)
    const topPts = ringTop.map(v => camToScreen(v.x, v.y, v.z, W, H));
    const isHovered = state.hoveredId === isl.id;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(topPts[0].sx, topPts[0].sy);
    for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].sx, topPts[i].sy);
    ctx.closePath();

    const tg = ctx.createRadialGradient(sc.sx - R * sc.s * 0.2, sc.sy - R * sc.s * 0.15, 2, sc.sx, sc.sy, R * sc.s * 1.08);
    tg.addColorStop(0, shadeHex3D(topCol, isHovered ? 1.55 : 1.38));
    tg.addColorStop(0.55, topCol);
    tg.addColorStop(1, shadeHex3D(topCol, 0.78));
    ctx.fillStyle = tg;
    ctx.fill();

    ctx.strokeStyle = isHovered ? '#ffffff' : rimCol;
    ctx.lineWidth = (isl.isCur || isl.isReach || isHovered) ? 3.2 : 2.0;
    if (isl.isReach || isl.isCur || isHovered) {
      ctx.shadowColor = rimCol;
      ctx.shadowBlur = 15;
    }
    ctx.stroke();
    ctx.restore();

    // Inner Glowing Circuit Ring on the Island Deck
    ctx.save();
    ctx.translate(sc.sx, sc.sy);
    ctx.scale(1, Math.max(0.32, Math.sin(state.pitch)));
    ctx.strokeStyle = isl.isCur ? '#fef08a' : isl.isReach ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = (isl.isCur || isl.isReach) ? 2.4 : 1.4;
    if (isl.isCur || isl.isReach) ctx.setLineDash([7, 5]);
    const pr = R * sc.s * 0.68;
    ctx.beginPath(); ctx.arc(0, 0, pr, t * 2, t * 2 + Math.PI * 2); ctx.stroke();
    ctx.restore();

    // STEP 4: 3D Architectural Monument sitting on top of the Island Deck!
    const monFaces = [];
    const monOrbs = [];
    if (isMega) {
      monFaces.push(...makeFrustumFaces3D(cx, cy - 26, cz, 7, 20, 48, 6, topCol, rimCol, { yaw: t * 0.7 }));
      monOrbs.push({ pt: worldToCam(cx, cy - 54, cz), r: 7, col: rimCol });
    } else if (isl.node) {
      const type = isl.node.type || 'quiz';
      if (type.startsWith('chest:')) {
        const kind = type.split(':')[1];
        const colMap = { bronze: '#d97706', silver: '#94a3b8', gold: '#fbbf24', mimic: '#a855f7' };
        const trimMap = { bronze: '#fef08a', silver: '#e2e8f0', gold: '#ffffff', mimic: '#f43f5e' };
        const cCol = colMap[kind] || '#fbbf24', tCol = trimMap[kind] || '#fff';
        monFaces.push(...makeBoxFaces3D(cx, cy - 8, cz, 22, 13, 16, cCol, tCol, { yaw: 0.35 }));
        monFaces.push(...makeFrustumFaces3D(cx, cy - 17, cz, 8, 12, 7, 4, shadeHex3D(cCol, 1.25), tCol, { yaw: 0.35 + Math.PI / 4 }));
      } else if (type.startsWith('trap:')) {
        monFaces.push(...makeFrustumFaces3D(cx, cy - 14, cz, 4, 12, 24, 6, '#e11d48', '#fda4af'));
        monOrbs.push({ pt: worldToCam(cx, cy - 29 + Math.sin(t * 8) * 2, cz), r: 7, col: '#fde047' });
      } else if (type === 'wheel') {
        monFaces.push(...makeFrustumFaces3D(cx, cy - 14, cz, 4, 11, 24, 6, '#f59e0b', '#fef08a'));
        for (let i = 0; i < 6; i++) {
          const a = t * 2.2 + (i * Math.PI) / 3;
          monOrbs.push({ pt: worldToCam(cx + Math.cos(a) * 14, cy - 26 + Math.sin(a) * 14, cz), r: 4, col: i % 2 ? '#fde047' : '#38bdf8' });
        }
      } else if (type === 'mode:boss') {
        monFaces.push(...makeFrustumFaces3D(cx, cy - 20, cz, 14, 26, 36, 8, '#be123c', '#fda4af'));
        monFaces.push(...makeFrustumFaces3D(cx, cy - 44, cz, 0, 15, 18, 6, '#f59e0b', '#fef08a', { yaw: t * 1.5 }));
        for (let i = 0; i < 6; i++) {
          const a = -t * 2 + (i * Math.PI) / 3;
          monOrbs.push({ pt: worldToCam(cx + Math.cos(a) * 30, cy - 26 + Math.sin(a * 2) * 4, cz + Math.sin(a) * 30), r: 5, col: i % 2 ? '#f43f5e' : '#fde047' });
        }
      } else if (type === 'start' || type === 'fork') {
        monFaces.push(...makeFrustumFaces3D(cx, cy - 17, cz, 2, 11, 30, 4, '#38bdf8', '#ffffff', { yaw: t }));
      } else {
        monFaces.push(...makeFrustumFaces3D(cx, cy - 6, cz, 8, 12, 9, 6, '#0284c7', '#7dd3fc'));
        monFaces.push(...makeBoxFaces3D(cx, cy - 20 + Math.sin(t * 3.5) * 3, cz, 13, 13, 13, '#38bdf8', '#ffffff', { yaw: t * 1.4, pitch: 0.45 }));
      }
    }

    const camMonFaces = monFaces.map(f => {
      const tv = f.verts.map(v => worldToCam(v.x, v.y, v.z));
      return {
        z: tv.reduce((s, v) => s + v.z, 0) / tv.length,
        verts: tv,
        col: f.col,
        stroke: f.stroke || '#ffffff'
      };
    }).sort((a, b) => a.z - b.z);

    for (const mf of camMonFaces) {
      const pts = mf.verts.map(v => camToScreen(v.x, v.y, v.z, W, H));
      ctx.beginPath();
      ctx.moveTo(pts[0].sx, pts[0].sy);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
      ctx.closePath();
      ctx.fillStyle = mf.col;
      ctx.fill();
      ctx.strokeStyle = mf.stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    for (const mo of monOrbs) {
      const pr = camToScreen(mo.pt.x, mo.pt.y, mo.pt.z, W, H);
      const rr = Math.max(2, mo.r * pr.s);
      ctx.save();
      const og = ctx.createRadialGradient(pr.sx, pr.sy, 1, pr.sx, pr.sy, rr * 1.9);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, mo.col);
      og.addColorStop(1, 'transparent');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(pr.sx, pr.sy, rr * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // STEP 5: If Player Guardian is stationary on this island, draw 3D Guardian on top!
    if (!isMega && isl.isCur && !state.jumpAnim && typeof drawCharacter3DOnCanvas === 'function') {
      const heroCam = worldToCam(cx, cy - 28, cz);
      const hSc = camToScreen(heroCam.x, heroCam.y, heroCam.z, W, H);
      drawCharacter3DOnCanvas(
        ctx,
        state.charId,
        state.accId,
        hSc.sx,
        hSc.sy,
        Math.min(0.68, Math.max(0.45, hSc.s * 0.72)),
        state.yaw + Math.sin(t * 2) * 0.35,
        state.pitch * 0.45,
        t,
        { pedestal: false }
      );
    }

    // STEP 6: Floating Glassmorphic Island Label Badge
    if (isMega) {
      const lblCam = worldToCam(cx, cy - 62, cz);
      const lSc = camToScreen(lblCam.x, lblCam.y, lblCam.z, W, H);
      ctx.save();
      ctx.font = '800 11px "Exo 2", sans-serif';
      ctx.fillStyle = rimCol;
      ctx.textAlign = 'center';
      ctx.shadowColor = '#020617'; ctx.shadowBlur = 6;
      ctx.fillText(isl.label, lSc.sx, lSc.sy);
      ctx.restore();
    } else if (isl.node) {
      const n = isl.node;
      const badgeY = sc.sy + R * sc.s * 0.48 + 14;
      ctx.save();
      ctx.font = `800 ${Math.max(10, Math.round(11.5 * sc.s))}px "Exo 2", sans-serif`;
      const txt = `${n.icon} ${n.label}`;
      const tw = ctx.measureText(txt).width + 16;
      const th = 21;
      ctx.fillStyle = isl.isCur ? 'rgba(250, 204, 21, 0.96)'
        : isl.isReach ? 'rgba(6, 182, 212, 0.95)'
        : 'rgba(15, 23, 42, 0.90)';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(sc.sx - tw / 2, badgeY - th / 2, tw, th, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isl.isCur ? '#0f172a' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, sc.sx, badgeY);
      ctx.restore();

      state.screenHits.push({
        id: n.id,
        sx: sc.sx,
        sy: sc.sy - 6 * sc.s,
        r: Math.max(28, R * sc.s * 1.08),
        z: centerCam.z
      });
    }
  }

  function renderFrame(now) {
    if (!state.alive || !document.body.contains(canvas)) return;
    const t = now * 0.001;
    const W = canvas.width, H = canvas.height;
    const biome = WORLD_BIOMES_3D[state.worldId] || WORLD_BIOMES_3D[1];

    if (state.autoOrbit && !state.dragging) {
      state.yaw += 0.0045;
    }

    // 1. Rich Multi-Stop Cosmic Aurora Sky Backdrop
    const skyG = ctx.createLinearGradient(0, 0, 0, H);
    skyG.addColorStop(0, biome.skyTop);
    skyG.addColorStop(0.52, biome.skyMid);
    skyG.addColorStop(1, biome.skyBot);
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, W, H);

    const neb1 = ctx.createRadialGradient(W * 0.25, H * 0.22, 10, W * 0.25, H * 0.22, W * 0.48);
    neb1.addColorStop(0, 'rgba(6, 182, 212, 0.22)');
    neb1.addColorStop(1, 'transparent');
    ctx.fillStyle = neb1; ctx.fillRect(0, 0, W, H);

    const neb2 = ctx.createRadialGradient(W * 0.78, H * 0.35, 10, W * 0.78, H * 0.35, W * 0.45);
    neb2.addColorStop(0, 'rgba(168, 85, 247, 0.20)');
    neb2.addColorStop(1, 'transparent');
    ctx.fillStyle = neb2; ctx.fillRect(0, 0, W, H);

    // 2. 360° Rotating 3D Starfield & Orbital Compass Rings
    for (const st of state.stars) {
      const c = worldToCam(st.x, st.y, st.z);
      if (c.z > 620) continue;
      const pr = camToScreen(c.x, c.y, c.z, W, H);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.68)';
      ctx.beginPath(); ctx.arc(pr.sx, pr.sy, st.s, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 1.5;
    for (const ringR of [270, 420]) {
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const c = worldToCam(Math.cos(a) * ringR, 92, Math.sin(a) * ringR);
        const p = camToScreen(c.x, c.y, c.z, W, H);
        if (i === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Compute dynamic bobbed positions for all 13 quest islands
    const islandCenters = {};
    ISLAND_3D_LAYOUT.forEach((isl, idx) => {
      const bob = Math.sin(t * 2.1 + idx * 0.8) * 3.6;
      islandCenters[idx] = { cx: isl.x, cy: isl.y + bob, cz: isl.z };
    });

    // 3. Draw 3D Arched Plasma Bridges between Connected Islands
    state.nodes.forEach(n => {
      const a = islandCenters[n.id];
      if (!a || !n.next) return;
      n.next.forEach(toId => {
        if (toId === 0) return;
        const b = islandCenters[toId];
        if (!b) return;
        const activeBridge = n.id === state.curNode && state.nextIds.includes(toId);
        const steps = 12;
        ctx.save();
        ctx.strokeStyle = activeBridge ? '#fde047' : biome.bridge;
        ctx.lineWidth = activeBridge ? 3.8 : 2.4;
        ctx.globalAlpha = activeBridge ? 0.95 : 0.58;
        if (activeBridge) { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12; }
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const arc = Math.sin(u * Math.PI) * -22;
          const p = worldToCam(a.cx + (b.cx - a.cx) * u, a.cy + (b.cy - a.cy) * u + arc, a.cz + (b.cz - a.cz) * u);
          const sc = camToScreen(p.x, p.y, p.z, W, H);
          if (s === 0) ctx.moveTo(sc.sx, sc.sy); else ctx.lineTo(sc.sx, sc.sy);
        }
        ctx.stroke();
        ctx.restore();

        // Flowing Energy Pulse along bridge
        const pu = (t * (activeBridge ? 1.1 : 0.55) + n.id * 0.2) % 1;
        const parc = Math.sin(pu * Math.PI) * -22;
        const pulseCam = worldToCam(a.cx + (b.cx - a.cx) * pu, a.cy + (b.cy - a.cy) * pu + parc, a.cz + (b.cz - a.cz) * pu);
        const pSc = camToScreen(pulseCam.x, pulseCam.y, pulseCam.z, W, H);
        ctx.fillStyle = activeBridge ? '#fef08a' : '#38bdf8';
        ctx.beginPath(); ctx.arc(pSc.sx, pSc.sy, activeBridge ? 4.5 : 3, 0, Math.PI * 2); ctx.fill();
      });
    });

    // 4. Assemble & Depth-Sort All 17 Islands (4 Megastructures + 13 Quest Islands) back-to-front by their 3D Camera Z
    const islandUnits = [];
    SCENIC_MEGA_ISLANDS.forEach((m, idx) => {
      const camC = worldToCam(m.x, m.y, m.z);
      islandUnits.push({
        z: camC.z,
        isl: m,
        topCol: m.col,
        rockCol: biome.rock,
        rimCol: m.glow,
        idx: idx + 20,
        isMega: true
      });
    });

    ISLAND_3D_LAYOUT.forEach((isl, idx) => {
      const node = state.nodes[idx] || { id: idx, label: `#${idx}`, icon: '⚡', type: 'quiz', next: [] };
      const isCur = idx === state.curNode;
      const isReach = state.nextIds.includes(idx);
      const isDone = idx < state.curNode;
      const isBoss = node.type === 'mode:boss';
      const isChest = node.type && node.type.startsWith('chest:');
      const isTrap = node.type && node.type.startsWith('trap:');

      const topCol = isCur ? '#f59e0b'
        : isBoss ? '#e11d48'
        : isChest ? '#d97706'
        : isTrap ? '#be123c'
        : isDone ? '#10b981'
        : biome.topA;

      const rimCol = isCur ? '#fef08a'
        : isReach ? '#38bdf8'
        : isBoss ? '#fda4af'
        : isDone ? '#6ee7b7'
        : biome.crystal;

      const camC = worldToCam(isl.x, isl.y, isl.z);
      islandUnits.push({
        z: camC.z,
        isl: { ...isl, node, isCur, isReach, isDone, isBoss },
        topCol,
        rockCol: biome.rock,
        rimCol,
        idx,
        isMega: false
      });
    });

    islandUnits.sort((a, b) => a.z - b.z);
    state.screenHits = [];

    for (const unit of islandUnits) {
      drawCompleteIslandUnit(unit, W, H, t, biome);
    }

    // 5. If Player Guardian is mid-air jumping between islands, draw the leaping 3D Guardian on top!
    if (state.jumpAnim && typeof drawCharacter3DOnCanvas === 'function') {
      const u = Math.min(1, (now - state.jumpAnim.t0) / state.jumpAnim.dur);
      const fromP = islandCenters[state.jumpAnim.fromId] || { cx: 0, cy: 0, cz: 0 };
      const toP = islandCenters[state.jumpAnim.toId] || { cx: 0, cy: 0, cz: 0 };
      const jumpArc = Math.sin(u * Math.PI) * -95;
      const hx = fromP.cx + (toP.cx - fromP.cx) * u;
      const hy = fromP.cy + (toP.cy - fromP.cy) * u + jumpArc - 34;
      const hz = fromP.cz + (toP.cz - fromP.cz) * u;
      const hCam = worldToCam(hx, hy, hz);
      const hSc = camToScreen(hCam.x, hCam.y, hCam.z, W, H);
      drawCharacter3DOnCanvas(ctx, state.charId, state.accId, hSc.sx, hSc.sy, Math.max(0.6, hSc.s * 0.95), state.yaw + u * Math.PI * 2, state.pitch * 0.45, t, { pedestal: false });
      if (u >= 1) state.jumpAnim = null;
    }

    const degEl = document.getElementById('expCamDeg');
    if (degEl) {
      const deg = ((Math.round((state.yaw * 180) / Math.PI) % 360) + 360) % 360;
      degEl.textContent = `${deg}°`;
    }

    state.rafId = requestAnimationFrame(renderFrame);
  }

  function findIslandAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = (clientX - rect.left) * (canvas.width / rect.width);
    const my = (clientY - rect.top) * (canvas.height / rect.height);
    const sorted = [...state.screenHits].sort((a, b) => b.z - a.z);
    return sorted.find(h => Math.hypot(mx - h.sx, my - h.sy) <= h.r);
  }

  const onPointerDown = e => {
    state.dragging = true;
    state.dragMoved = 0;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  };

  const onPointerMove = e => {
    if (state.dragging) {
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.dragMoved += Math.hypot(dx, dy);
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.yaw += dx * 0.0085;
      state.pitch = Math.max(0.22, Math.min(0.86, state.pitch + dy * 0.0065));
      canvas.style.cursor = 'grabbing';
    } else {
      const hit = findIslandAt(e.clientX, e.clientY);
      state.hoveredId = hit ? hit.id : null;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
    }
  };

  const onPointerUp = e => {
    const wasTap = state.dragging && state.dragMoved < 9;
    state.dragging = false;
    canvas.style.cursor = 'grab';
    if (wasTap) {
      const hit = findIslandAt(e.clientX, e.clientY);
      if (hit && opts.onIslandClick) opts.onIslandClick(hit.id);
    }
  };

  const onWheel = e => {
    e.preventDefault();
    state.zoom = Math.max(0.68, Math.min(1.5, state.zoom - Math.sign(e.deltaY) * 0.08));
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  state.rafId = requestAnimationFrame(renderFrame);

  EXP_ISLANDS_CTRL = {
    state,
    rotateBy(deltaYaw, deltaPitch = 0) {
      state.yaw += deltaYaw;
      state.pitch = Math.max(0.22, Math.min(0.86, state.pitch + deltaPitch));
    },
    zoomBy(deltaZoom) {
      state.zoom = Math.max(0.68, Math.min(1.5, state.zoom + deltaZoom));
    },
    toggleAutoOrbit() {
      state.autoOrbit = !state.autoOrbit;
      return state.autoOrbit;
    },
    resetView() {
      state.yaw = 0.26;
      state.pitch = 0.46;
      state.zoom = 1.0;
      state.autoOrbit = false;
    },
    animateJump(fromId, toId, dur = 520) {
      state.jumpAnim = { fromId, toId, t0: performance.now(), dur };
      state.curNode = toId;
    },
    destroy() {
      state.alive = false;
      cancelAnimationFrame(state.rafId);
    }
  };
  return EXP_ISLANDS_CTRL;
}



