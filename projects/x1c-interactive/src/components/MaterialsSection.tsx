import { AlertTriangle, ArrowUpRight, Check, Flame, ShieldAlert } from 'lucide-react';
import { useApp, useT } from '../app/store';
import { GENERAL_WARNINGS, MATERIALS, MATERIAL_MAP, PALETTE, type MaterialProfile } from '../data/materials';

function RatingDots({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-1" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={`h-2 w-5 rounded-full ${
            i <= value ? 'bg-teal-500' : 'bg-slate-200'
          }`}
        />
      ))}
    </div>
  );
}

function SpoolGraphic({ color, active, spin }: { color: string; active: boolean; spin: boolean }) {
  return (
    <svg
      viewBox="0 0 96 96"
      className={`h-20 w-20 shrink-0 ${active && spin ? 'animate-[spin_10s_linear_infinite]' : ''}`}
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="44" fill="#171b22" stroke={active ? '#2ee6d6' : '#2e3642'} strokeWidth="2.5" />
      <circle cx="48" cy="48" r="35" fill={color} />
      <circle cx="48" cy="48" r="31" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" strokeDasharray="5 4" />
      <circle cx="48" cy="48" r="26" fill="none" stroke="rgba(0,0,0,0.2)" strokeWidth="1.2" strokeDasharray="4 4" />
      {/* Flange spokes */}
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <line
          key={deg}
          x1="48"
          y1="48"
          x2={48 + Math.cos((deg * Math.PI) / 180) * 42}
          y2={48 + Math.sin((deg * Math.PI) / 180) * 42}
          stroke="#171b22"
          strokeWidth="4"
        />
      ))}
      <circle cx="48" cy="48" r="14" fill="#0d1117" stroke="#3c4554" strokeWidth="2" />
    </svg>
  );
}

export function MaterialsSection() {
  const { t, tl } = useT();
  const materialId = useApp((s) => s.materialId);
  const color = useApp((s) => s.color);
  const reducedMotion = useApp((s) => s.reducedMotion);
  const set = useApp((s) => s.set);
  const setPage = useApp((s) => s.setPage);

  const selected: MaterialProfile = MATERIAL_MAP[materialId];

  const chooseMaterial = (m: MaterialProfile) => {
    set({ materialId: m.id, color: m.defaultColor });
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        <div className="rounded-3xl border border-white/10 bg-gradient-to-r from-[#111926] via-[#0e1520] to-[#101f24] p-5 sm:p-6">
          <span className="inline-block rounded-full border border-teal-400/35 bg-teal-400/10 px-3 py-0.5 text-xs font-semibold text-teal-300">
            {t('materialsKicker')}
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {t('materialsTitle')}
          </h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">{t('materialsLead')}</p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Left: Rotating Spool Shelf */}
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {MATERIALS.map((m) => {
              const isSel = m.id === materialId;
              const spoolColor = isSel ? color : m.defaultColor;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => chooseMaterial(m)}
                  className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${
                    isSel
                      ? 'border-teal-400 bg-teal-400/10 shadow-lg shadow-teal-400/10'
                      : 'border-white/10 bg-[#121722] hover:border-white/25'
                  }`}
                >
                  <SpoolGraphic color={spoolColor} active={isSel} spin={!reducedMotion} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-extrabold text-white">{m.name}</span>
                      {isSel && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                          <Check className="h-3 w-3" />
                          {t('selected')}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-teal-200/90">{tl(m.full)}</p>
                    <p className="mt-2 line-clamp-2 text-[11px] text-slate-400">{tl(m.use)}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Material Porcelain Lab Sheet */}
          <div className="porcelain-card flex flex-col justify-between rounded-3xl p-6 lg:col-span-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-teal-300">
                    {selected.sheen.toUpperCase()}
                  </span>
                  <h3 className="mt-2 text-2xl font-black text-slate-900">{selected.name}</h3>
                  <p className="text-xs font-medium text-slate-600">{tl(selected.full)}</p>
                </div>
                <SpoolGraphic color={color} active spin={!reducedMotion} />
              </div>

              {/* Synced Color Swatches */}
              <div className="mt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t('filamentColor')}
                </span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {PALETTE.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => set({ color: sw.hex })}
                      title={tl(sw.name)}
                      aria-label={tl(sw.name)}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        color.toLowerCase() === sw.hex.toLowerCase()
                          ? 'scale-110 border-slate-950 ring-2 ring-teal-400'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Plain-language property ratings */}
              <div className="mt-5 space-y-2.5 rounded-2xl bg-slate-100 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{t('ease')}</span>
                  <RatingDots value={selected.ease} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{t('flexibility')}</span>
                  <RatingDots value={selected.flexibility} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{t('strength')}</span>
                  <RatingDots value={selected.strength} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{t('heat')}</span>
                  <RatingDots value={selected.heat} />
                </div>
              </div>

              {/* Illustrative Temperatures */}
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                  <Flame className="h-3.5 w-3.5 text-orange-500" />
                  {t('illustrativeTemps')}
                </div>
                <div className="mt-2 flex gap-4 font-mono text-sm font-bold text-slate-900">
                  <span>
                    {t('nozzle')}: ~{selected.nozzle} °C
                  </span>
                  <span>
                    {t('bed')}: ~{selected.bed} °C
                  </span>
                </div>
              </div>

              {/* Typical Use & Specific Warning */}
              <div className="mt-4 space-y-2.5 text-xs">
                <div>
                  <span className="font-bold text-slate-700">{t('typicalUse')}: </span>
                  <span className="text-slate-600">{tl(selected.use)}</span>
                </div>
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
                  <div className="flex items-center gap-1.5 font-bold text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {t('safetyTitle')}
                  </div>
                  <p className="mt-1 leading-relaxed">{tl(selected.warning)}</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPage('lab')}
              className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              {t('useInLab')}
              <ArrowUpRight className="h-4 w-4 text-teal-300" />
            </button>
          </div>
        </div>

        {/* General Classroom Filament Safety Strip */}
        <div className="mt-8 rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-300" />
            {t('safetyTitle')}
          </div>
          <ul className="mt-3 grid gap-2.5 text-xs text-slate-200 sm:grid-cols-2 lg:grid-cols-3">
            {GENERAL_WARNINGS.map((w, i) => (
              <li key={i} className="rounded-xl border border-white/10 bg-black/25 p-3 leading-relaxed">
                {tl(w)}
              </li>
            ))}
          </ul>
        </div>
    </div>
  );
}
