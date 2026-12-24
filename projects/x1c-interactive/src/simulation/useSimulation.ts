import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { useApp } from '../app/store';
import { MATERIAL_MAP } from '../data/materials';
import { sim } from './engine';
import { buildJob, type BuiltJob } from './objects';

/** Holds the currently built (sliced) job so every canvas shares geometry. */
export const useJob = create<{ job: BuiltJob | null }>(() => ({ job: null }));

/** Builds the job whenever print parameters change and registers it with the engine. */
export function useJobBuilder() {
  const objectId = useApp((s) => s.objectId);
  const layerHeight = useApp((s) => s.layerHeight);
  const infill = useApp((s) => s.infill);
  const nameText = useApp((s) => s.nameText);
  const lite = useApp((s) => s.lite);
  const materialId = useApp((s) => s.materialId);

  const job = useMemo(
    () => buildJob({ objectId, layerHeight, infill, text: nameText, maxVisual: lite ? 40 : 70 }),
    [objectId, layerHeight, infill, nameText, lite],
  );

  useEffect(() => {
    const prev = useJob.getState().job;
    sim.setJob(job, layerHeight);
    useJob.setState({ job });
    if (prev && prev !== job) {
      // let canvases swap geometry first, then free GPU memory
      const t = setTimeout(() => prev.dispose(), 500);
      return () => clearTimeout(t);
    }
  }, [job, layerHeight]);

  useEffect(() => {
    const m = MATERIAL_MAP[materialId];
    sim.targets = { nozzle: m.nozzle, bed: m.bed, speedFactor: m.speedFactor };
  }, [materialId]);
}

/** Drives the engine with requestAnimationFrame (works even without WebGL). */
export function useSimulationLoop() {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const st = useApp.getState();
      sim.tick(dt, st.demoSpeed);
      acc += dt;
      if (acc > 0.1) {
        acc = 0;
        const job = sim.job;
        const total = job?.totalLayers ?? 0;
        const layer =
          sim.phase === 'printing'
            ? Math.max(1, Math.ceil(sim.progress * total))
            : sim.phase === 'cooling' || sim.phase === 'complete'
              ? total
              : 0;
        const prev = st.sim;
        const next = {
          phase: sim.phase,
          running: sim.running,
          progress: sim.progress,
          layer,
          totalLayers: total,
          nozzle: sim.nozzle,
          bed: sim.bed,
          elapsed: sim.elapsed,
          phaseProgress: sim.phaseProgress(),
        };
        const changed =
          prev.phase !== next.phase ||
          prev.running !== next.running ||
          Math.abs(prev.progress - next.progress) > 1e-4 ||
          prev.layer !== next.layer ||
          prev.totalLayers !== next.totalLayers ||
          Math.abs(prev.nozzle - next.nozzle) > 0.2 ||
          Math.abs(prev.bed - next.bed) > 0.2 ||
          Math.abs(prev.phaseProgress - next.phaseProgress) > 0.005;
        if (changed) useApp.setState({ sim: next });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}

export const simControls = {
  start: () => sim.start(),
  pause: () => sim.pause(),
  resume: () => sim.resume(),
  restart: () => sim.restart(),
  reset: () => sim.reset(),
  finish: () => sim.finish(),
  scrub: (p: number) => sim.setProgress(p),
};
