// UI root: picks the overlay for the current screen and hosts panels and toasts.
import { WorldHud } from './WorldHud';
import { MaskHud } from './MaskHud';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { useGame } from '../app/store';
import { Auth } from './Auth';
import { Lobby } from './Lobby';
import { PANELS } from './panels';
import { Toasts, Btn } from './kit';
import type { SandboxHud } from '../scenes/sandbox';
import { StoryHud } from './story/StoryUI';
import { PerfOverlay } from './PerfOverlay';
import { useAutopilot, stopAutopilot } from '../app/autopilot';

const HELP = {
  kbm: 'W A S D жүру · Shift спринт · Alt баяу · Space секіру · C отыру / жүгіріп келе жатып сырғу · Тінтуір камера · Оң батырма көздеу · T көрініс · Q иық · B эмоция · Esc лобби',
  gamepad: 'L жүру · R камера · L3 спринт · A секіру · B отыру/сырғу · LT көздеу · R3 көрініс · LB иық · D-pad → эмоция',
  touch: '',
} as const;

function Boot() {
  return <div className="absolute inset-0 grid place-items-center" style={{ background: 'radial-gradient(ellipse at 50% 60%, #141b4a 0%, #070a18 70%)' }}>
    <div className="text-center"><h1 className="grad-text m-0 text-5xl font-black tracking-[.14em]">CYBERQUEST</h1><p className="m-0 tracking-[.3em] text-muted">АЛМАТЫ · 2040</p>
      <div className="mx-auto mt-5 h-[3px] w-60 overflow-hidden bg-[#1a2350]"><motion.i className="grad-bg block h-full w-2/5" animate={{ x: ['-60%', '210%'] }} transition={{ duration: 1.1, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }} /></div></div></div>;
}

function GameHud({ getHud }: { getHud: () => SandboxHud | null }) {
  const go = useGame(s => s.go); const [h, setH] = useState<SandboxHud | null>(null);
  useEffect(() => { const t = setInterval(() => setH(getHud()), 120); return () => clearInterval(t); }, [getHud]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape') go('lobby'); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [go]);
  return <div className="absolute inset-0">
    <div className="absolute left-3 top-3 flex items-start gap-2">
      <Btn onClick={() => go('lobby')} className="px-3 py-2 text-sm"><ArrowLeft size={16} />Лобби</Btn>
      {h && <div className="glass cut-sm px-3 py-1.5 font-mono text-xs leading-relaxed text-muted"><b className="text-cyan">{h.hero}</b> · {h.fps.toFixed(0)} FPS · {h.view === 'tpp' ? '3-ші жақ' : '1-ші жақ'} · {h.device}<br />
        күй: <b className="text-cyan">{h.state}</b>{h.crouching ? ' (отыр)' : ''} · {h.speed.toFixed(2)} м/с · {h.anim}</div>}
    </div>
    <div className="absolute left-1/2 top-3 -translate-x-1/2"><span className="glass cut-sm px-3 py-1 text-xs font-bold uppercase tracking-widest text-gold">Сынақ алаңы</span></div>
    {h && HELP[h.device] && <div className="glass cut-sm absolute bottom-3 left-1/2 max-w-[94vw] -translate-x-1/2 px-4 py-2 text-center text-xs text-muted">{HELP[h.device]}</div>}
    {h && (h.view === 'fpp') && <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70 shadow-[0_0_6px_#6ee7ff]" />}
  </div>;
}

/** A UI error must never blank the whole game: show a small notice and let the player continue or go back. */
class Guard extends Component<{ children: ReactNode; name: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(`[ui:${this.props.name}]`, error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="glass cut pe absolute left-1/2 top-1/2 z-50 w-96 -translate-x-1/2 -translate-y-1/2 p-4 text-center">
      <b className="text-pink">Интерфейсте қате болды</b><p className="text-sm text-muted">{this.state.error.message}</p>
      <div className="flex justify-center gap-2"><Btn onClick={() => this.setState({ error: null })}>Жалғастыру</Btn><Btn kind="primary" onClick={() => { this.setState({ error: null }); useGame.getState().go('lobby'); }}>Лоббиге</Btn></div>
    </div>;
  }
}

export function App({ getHud }: { getHud: () => SandboxHud | null }) {
  const screen = useGame(s => s.screen), panel = useGame(s => s.panel), mode = useGame(s => s.playMode.kind);
  const P = panel ? PANELS[panel] : null;
  return <>
    <Guard name={screen} key={screen}>
      {screen === 'boot' && <Boot />}
      {screen === 'auth' && <Auth />}
      {screen === 'lobby' && <Lobby />}
      {screen === 'game' && mode !== 'mask' && (mode === 'arena' || mode === 'city' ? <GameHud getHud={getHud} /> : <StoryHud />)}
      {screen === 'game' && mode !== 'arena' && mode !== 'mask' && <WorldHud />}
      {screen === 'game' && mode === 'mask' && <MaskHud />}
    </Guard>
    <Guard name="panel"><AnimatePresence>{P && <P key={panel} />}</AnimatePresence></Guard>
    <Toasts />
    <PerfOverlay />
    <AutopilotBadge />
  </>;
}

/** A11: shown while the demo autopilot plays — the audience sees it is automatic; one click (or Esc) hands control back */
function AutopilotBadge() {
  const on = useAutopilot();
  if (!on) return null;
  return <div className="pointer-events-none fixed right-3 top-16 z-[55]">
    <button className="btn cut-sm pe pointer-events-auto flex items-center gap-2 border-cyan/60 bg-[#06122e]/85 px-3 py-1.5 text-sm" onClick={stopAutopilot}>
      <span className="h-2 w-2 animate-pulse rounded-full bg-cyan" />Автопилот ойнап жатыр · <b className="text-pink">Тоқтату</b> (Esc)
    </button>
  </div>;
}

