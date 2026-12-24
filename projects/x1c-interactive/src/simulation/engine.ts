/**
 * Deterministic educational print simulator.
 *
 * Idle → Preparing → Heating → Calibration → Printing → Cooling → Complete
 *
 * The engine is a plain mutable singleton so that the 3D scene can read the
 * exact pose every frame without React re-renders, while the UI receives a
 * throttled snapshot via the zustand store. Nothing here talks to hardware.
 */
import { DIM } from '../scene/dimensions';
import { samplePath, type BuiltJob } from './objects';

export type Phase = 'idle' | 'preparing' | 'heating' | 'calibration' | 'printing' | 'cooling' | 'complete';
export const PHASES: Phase[] = ['idle', 'preparing', 'heating', 'calibration', 'printing', 'cooling', 'complete'];

const FIXED: Record<Exclude<Phase, 'printing'>, number> = {
  idle: Infinity,
  preparing: 3,
  heating: 5,
  calibration: 6,
  cooling: 4.5,
  complete: Infinity,
};

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const CAL_POINTS = [
  [-0.9, -0.9], [0, -0.9], [0.9, -0.9],
  [0.9, 0], [0, 0], [-0.9, 0],
  [-0.9, 0.9], [0, 0.9], [0.9, 0.9],
];

export interface PrintTargets {
  nozzle: number;
  bed: number;
  speedFactor: number;
}

class SimEngine {
  phase: Phase = 'idle';
  phaseT = 0;
  running = false;
  progress = 0;
  elapsed = 0;
  nozzle = 24;
  bed = 24;
  job: BuiltJob | null = null;
  targets: PrintTargets = { nozzle: 220, bed: 55, speedFactor: 1 };

  // pose outputs (world units)
  headX: number = DIM.park.x;
  headZ: number = DIM.park.z;
  bedY = 2.2;
  spoolAngle = 0;
  extruding = false;
  slab = 0;
  slabFrac = 0;
  version = 0; // bumps on discrete changes (reset/scrub)

  printDuration() {
    if (!this.job) return 30;
    return this.job.baseSeconds * Math.sqrt(0.2 / Math.max(0.08, this.layerHeight)) / this.targets.speedFactor;
  }
  layerHeight = 0.2;

  duration(p: Phase = this.phase) {
    return p === 'printing' ? this.printDuration() : FIXED[p];
  }

  setJob(job: BuiltJob, layerHeight: number) {
    this.job = job;
    this.layerHeight = layerHeight;
    this.phaseT = this.phase === 'printing' ? this.progress * this.printDuration() : this.phaseT;
    this.version++;
  }

  private enter(p: Phase) {
    this.phase = p;
    this.phaseT = 0;
    this.version++;
  }

  start() {
    if (this.phase === 'idle' || this.phase === 'complete') this.restart();
    else this.running = true;
  }
  pause() {
    this.running = false;
  }
  resume() {
    this.running = true;
  }
  restart() {
    this.progress = 0;
    this.elapsed = 0;
    this.enter('preparing');
    this.running = true;
  }
  reset() {
    this.progress = 0;
    this.elapsed = 0;
    this.running = false;
    this.enter('idle');
  }
  finish() {
    this.progress = 1;
    this.running = false;
    this.enter('complete');
    this.nozzle = 32;
    this.bed = 30;
  }
  setProgress(p: number) {
    this.progress = Math.max(0, Math.min(1, p));
    if (this.phase !== 'printing') {
      this.phase = 'printing';
      this.nozzle = this.targets.nozzle;
      this.bed = this.targets.bed;
    }
    this.phaseT = this.progress * this.printDuration();
    this.version++;
  }

  phaseProgress() {
    const d = this.duration();
    return Number.isFinite(d) ? Math.min(1, this.phaseT / d) : this.phase === 'complete' ? 1 : 0;
  }

  tick(rawDt: number, demoSpeed: number) {
    const dt = Math.min(0.1, rawDt);
    const sdt = dt * demoSpeed;
    if (this.running) {
      this.phaseT += sdt;
      this.elapsed += sdt;
      const d = this.duration();
      if (this.phase === 'printing') this.progress = Math.min(1, this.phaseT / d);
      if (this.phaseT >= d) {
        const next: Partial<Record<Phase, Phase>> = {
          preparing: 'heating',
          heating: 'calibration',
          calibration: 'printing',
          printing: 'cooling',
          cooling: 'complete',
        };
        const n = next[this.phase];
        if (n) {
          if (n === 'printing') this.progress = 0;
          this.enter(n);
          if (n === 'complete') this.running = false;
        }
      }
    }
    this.updateTemps(sdt);
    this.updatePose(dt, sdt);
  }

  private updateTemps(sdt: number) {
    const amb = 24;
    let tn = amb;
    let tb = amb;
    switch (this.phase) {
      case 'preparing': tn = 150; tb = this.targets.bed; break;
      case 'heating':
      case 'calibration':
      case 'printing': tn = this.targets.nozzle; tb = this.targets.bed; break;
      case 'cooling': case 'complete': tn = 30; tb = 28; break;
    }
    const kn = this.phase === 'heating' ? 1.4 : this.phase === 'cooling' || this.phase === 'complete' ? 0.7 : 0.9;
    const kb = this.phase === 'heating' ? 1.0 : 0.5;
    this.nozzle += (tn - this.nozzle) * Math.min(1, sdt * kn);
    this.bed += (tb - this.bed) * Math.min(1, sdt * kb);
  }

  private updatePose(dt: number, sdt: number) {
    const top = DIM.nozzleY - 0.004;
    let tx: number = DIM.park.x;
    let tz: number = DIM.park.z;
    let ty = 2.2;
    let exact = false;
    this.extruding = false;
    const p = this.phaseProgress();
    const job = this.job;

    switch (this.phase) {
      case 'idle':
        break;
      case 'preparing':
        tx = p < 0.5 ? 0 : DIM.purge.x;
        tz = p < 0.5 ? 0 : DIM.purge.z;
        ty = p < 0.35 ? 2.2 : top - 0.25;
        break;
      case 'heating': {
        tx = DIM.purge.x + Math.sin(this.phaseT * 3) * 0.12;
        tz = DIM.purge.z;
        ty = top - 0.25;
        break;
      }
      case 'calibration': {
        const n = CAL_POINTS.length;
        const f = p * n;
        const i = Math.min(n - 1, Math.floor(f));
        const local = f - i;
        [tx, tz] = CAL_POINTS[i];
        const tap = local > 0.45 && local < 0.85 ? Math.sin(((local - 0.45) / 0.4) * Math.PI) : 0;
        ty = top - 0.06 + tap * 0.05;
        break;
      }
      case 'printing': {
        if (!job) break;
        const vc = job.visualCount;
        const f = this.progress * vc;
        const slab = Math.min(vc - 1, Math.floor(f));
        const frac = this.progress >= 1 ? 1 : f - slab;
        this.slab = slab;
        this.slabFrac = frac;
        const lp = job.getPath(slab);
        const s = samplePath(lp, frac);
        tx = s.x;
        tz = s.z;
        ty = DIM.nozzleY - (slab + 1) * job.slabH;
        this.extruding = s.extrude && this.running;
        exact = true;
        break;
      }
      case 'cooling':
      case 'complete': {
        tx = DIM.park.x;
        tz = DIM.park.z;
        const h = job ? job.visualCount * job.slabH : 0;
        const base = DIM.nozzleY - h;
        ty = this.phase === 'complete' ? Math.max(DIM.bedLow, base - 0.55) : lerp(base, base - 0.55, smooth(p));
        if (job) {
          this.slab = job.visualCount;
          this.slabFrac = 0;
        }
        break;
      }
    }
    if (this.phase !== 'printing' && this.phase !== 'cooling' && this.phase !== 'complete') {
      this.slab = 0;
      this.slabFrac = 0;
    }
    const k = Math.min(1, dt * 5);
    if (exact) {
      // fast but continuous catch-up when entering printing or scrubbing
      const dist = Math.hypot(tx - this.headX, tz - this.headZ);
      const kk = dist > 0.15 ? Math.min(1, dt * 8) : 1;
      this.headX += (tx - this.headX) * kk;
      this.headZ += (tz - this.headZ) * kk;
      this.bedY += (ty - this.bedY) * (Math.abs(ty - this.bedY) > 0.05 ? Math.min(1, dt * 6) : 1);
    } else {
      this.headX += (tx - this.headX) * k;
      this.headZ += (tz - this.headZ) * k;
      this.bedY += (ty - this.bedY) * Math.min(1, dt * 3);
    }
    if (this.phase === 'printing' && this.running) this.spoolAngle += sdt * 0.9;
  }
}

export const sim = new SimEngine();
