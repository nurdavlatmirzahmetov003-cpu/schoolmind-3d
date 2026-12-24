import { useState } from 'react';
import { Camera, X, Check, Grid3X3, Film } from 'lucide-react';
import { useColonyStore } from '../../store/useColonyStore';

export function PhotoModeBar() {
  const photoMode = useColonyStore((s) => s.photoMode);
  const setPhotoMode = useColonyStore((s) => s.setPhotoMode);
  const [capturedToast, setCapturedToast] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [letterbox, setLetterbox] = useState(true);

  if (!photoMode) return null;

  const handleCapture = () => {
    const canvas =
      (document.querySelector('#mars-colony-canvas canvas') as HTMLCanvasElement | null) ||
      document.querySelector('canvas');
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `mars-2099-colony-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      setCapturedToast(true);
      setTimeout(() => setCapturedToast(false), 2200);
    } catch {
      // Fallback safely ignored if canvas tainted
    }
  };

  return (
    <>
      {/* Optional Anamorphic Cinema Letterbox Bars */}
      {letterbox && (
        <>
          <div className="pointer-events-none fixed top-0 left-0 right-0 h-10 sm:h-14 bg-black/85 z-30 border-b border-cyan-500/20 flex items-center justify-between px-6 text-[10px] font-mono-tech text-cyan-400/70">
            <span>MARS 2099 // OPTICAL FRAME 2.39:1</span>
            <span>SOL 412 // ARES PRIME</span>
          </div>
          <div className="pointer-events-none fixed bottom-0 left-0 right-0 h-16 sm:h-20 bg-black/85 z-30 border-t border-cyan-500/20" />
        </>
      )}

      {/* Optional Rule-of-Thirds Viewfinder Grid */}
      {showGrid && (
        <div className="pointer-events-none fixed inset-0 z-20">
          <div className="absolute left-1/3 top-0 bottom-0 w-px bg-cyan-400/18" />
          <div className="absolute left-2/3 top-0 bottom-0 w-px bg-cyan-400/18" />
          <div className="absolute top-1/3 left-0 right-0 h-px bg-cyan-400/18" />
          <div className="absolute top-2/3 left-0 right-0 h-px bg-cyan-400/18" />
        </div>
      )}

      <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-40 flex flex-col items-center gap-2 px-3">
        <div className="pointer-events-auto hud-panel rounded-full px-3.5 sm:px-4 py-2 flex flex-wrap items-center justify-center gap-2 sm:gap-3 shadow-2xl">
          <span className="text-[11px] font-mono-tech text-cyan-300 tracking-wider hidden md:inline">
            PHOTO MODE — ORBIT &amp; FRAME SHOT
          </span>

          <button
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle Rule-of-Thirds Grid"
            className={`p-1.5 rounded-full border text-xs cursor-pointer ${
              showGrid
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setLetterbox(!letterbox)}
            title="Toggle Cinema Letterbox"
            className={`p-1.5 rounded-full border text-xs cursor-pointer ${
              letterbox
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleCapture}
            className="px-4 py-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 hover:from-cyan-400 hover:to-sky-400 text-slate-950 font-display font-bold text-xs tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            {capturedToast ? <Check className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
            {capturedToast ? 'SAVED PNG!' : 'CAPTURE SCREENSHOT'}
          </button>

          <button
            onClick={() => setPhotoMode(false)}
            className="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-display font-semibold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            EXIT
          </button>
        </div>
      </div>
    </>
  );
}
