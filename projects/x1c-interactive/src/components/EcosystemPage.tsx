import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Boxes,
  Camera,
  Check,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Image as ImageIcon,
  MonitorPlay,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp, useT } from '../app/store';
import {
  ACCURACY_NOTES,
  EXHIBITION_CHECKLIST,
  PIPELINE,
  QUIZ,
  REFERENCES,
  SOFTWARE,
} from '../data/content';
import { DemoAdapter, RealDeviceAdapter } from '../simulation/deviceAdapter';

type EcoTab = 'software' | 'compare' | 'quiz' | 'device';

export function EcosystemPage() {
  const { t, tl, lang } = useT();
  const set = useApp((s) => s.set);
  const setPage = useApp((s) => s.setPage);
  const goCamera = useApp((s) => s.goCamera);

  const [tab, setTab] = useState<EcoTab>('software');
  const [pipeIdx, setPipeIdx] = useState(2); // Default highlight on Slice
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [deviceKind, setDeviceKind] = useState<'demo' | 'real'>('demo');

  const demoAdapter = useMemo(
    () =>
      new DemoAdapter(() => {
        const s = useApp.getState().sim;
        return {
          nozzleC: s.nozzle,
          bedC: s.bed,
          progress: s.progress,
          layer: s.layer,
          isSimulated: true,
        };
      }),
    [],
  );
  const realAdapter = useMemo(() => new RealDeviceAdapter(), []);
  const activeAdapter = deviceKind === 'demo' ? demoAdapter : realAdapter;

  const score = QUIZ.reduce(
    (acc, q, i) => (answers[i] === q.correct ? acc + 1 : acc),
    0,
  );

  const openAngleIn3D = (preset: 'compareFront' | 'compareSide') => {
    setPage('overview');
    setTimeout(() => {
      goCamera(preset);
    }, 60);
  };

  const tabs: { id: EcoTab; icon: typeof Boxes; label: string }[] = [
    {
      id: 'software',
      icon: Boxes,
      label:
        lang === 'kk'
          ? 'Бағдарламалар & Процесс'
          : lang === 'ru'
            ? 'Программы и Цепочка'
            : 'Software & Pipeline',
    },
    {
      id: 'compare',
      icon: ImageIcon,
      label:
        lang === 'kk'
          ? 'Фото мен 3D салыстыру'
          : lang === 'ru'
            ? 'Фото и 3D-модель'
            : 'Photos vs 3D Model',
    },
    {
      id: 'quiz',
      icon: Award,
      label:
        lang === 'kk'
          ? 'Сынақ & Презентация'
          : lang === 'ru'
            ? 'Тест и Презентация'
            : 'Quiz & Presentation',
    },
    {
      id: 'device',
      icon: ShieldCheck,
      label:
        lang === 'kk'
          ? 'Қауіпсіздік & Дереккөздер'
          : lang === 'ru'
            ? 'Адаптер и Источники'
            : 'Adapter & Sources',
    },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Header + Sub-page Tabs */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-r from-[#111926] via-[#0e1520] to-[#101f24] p-5 sm:p-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <span className="inline-block rounded-full border border-teal-400/35 bg-teal-400/12 px-3 py-0.5 text-xs font-semibold text-teal-300">
            {t('softwareKicker')}
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {t('softwareTitle')}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
            {t('softwareLead')}
          </p>
        </div>

        {/* Clean Tab Switcher */}
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-black/35 p-1.5">
          {tabs.map((tb) => {
            const Icon = tb.icon;
            const active = tab === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => setTab(tb.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-teal-400 text-slate-950 shadow-md shadow-teal-400/20'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tb.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= TAB 1: SOFTWARE & 7-STAGE PIPELINE ================= */}
      {tab === 'software' && (
        <motion.div
          key="software"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          {/* 7-Stage Pipeline Interactive Strip */}
          <div className="rounded-3xl border border-white/10 bg-[#101620] p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-extrabold text-white">{t('pipelineTitle')}</h2>
              <span className="text-xs font-semibold text-teal-300">{t('pipelineLead')}</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {PIPELINE.map((st, idx) => {
                const active = pipeIdx === idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setPipeIdx(idx)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-teal-400 bg-teal-400/15 text-white shadow-md shadow-teal-400/10'
                        : 'border-white/10 bg-[#0b1017] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black ${
                        active ? 'bg-teal-400 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="mt-2 text-xs font-extrabold">{tl(st.title)}</div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded-2xl border border-teal-400/25 bg-teal-400/[0.07] p-4 text-sm text-slate-100">
              <span className="mr-2 font-black text-teal-300">
                {pipeIdx + 1}. {tl(PIPELINE[pipeIdx].title)}:
              </span>
              {tl(PIPELINE[pipeIdx].text)}
            </div>
          </div>

          {/* 5 Official Software Ecosystem Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {SOFTWARE.map((sw) => (
              <div
                key={sw.id}
                className="porcelain-card flex flex-col justify-between rounded-3xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {/* Neutral geometric monogram badge (honest — not a fabricated trademark logo) */}
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-black text-slate-950 shadow-sm"
                        style={{ backgroundColor: sw.accent }}
                      >
                        {sw.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900">{sw.name}</h3>
                        <span className="text-[11px] font-semibold text-slate-500">{sw.vendor}</span>
                      </div>
                    </div>
                  </div>

                  <dl className="mt-4 space-y-2.5 text-xs">
                    <div>
                      <dt className="font-extrabold uppercase tracking-wider text-slate-500">
                        {t('platform')}
                      </dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">{tl(sw.platform)}</dd>
                    </div>
                    <div>
                      <dt className="font-extrabold uppercase tracking-wider text-slate-500">
                        {t('role')}
                      </dt>
                      <dd className="mt-0.5 font-semibold text-teal-800">{tl(sw.role)}</dd>
                    </div>
                    <div>
                      <dt className="font-extrabold uppercase tracking-wider text-slate-500">
                        {t('tasks')}
                      </dt>
                      <dd className="mt-0.5 text-slate-700">{tl(sw.tasks)}</dd>
                    </div>
                    <div className="rounded-xl bg-slate-100 p-2.5">
                      <dt className="font-bold text-slate-700">{t('inDemo')}</dt>
                      <dd className="mt-0.5 text-[11px] text-slate-600">{tl(sw.demo)}</dd>
                    </div>
                  </dl>
                </div>

                <a
                  href={sw.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  {t('openSite')}
                  <ExternalLink className="h-3.5 w-3.5 text-teal-300" />
                </a>
              </div>
            ))}
          </div>

          <p className="rounded-2xl border border-white/10 bg-[#0f141d] p-4 text-xs text-slate-400">
            {t('trademark')}
          </p>
        </motion.div>
      )}

      {/* ================= TAB 2: PHOTO VS 3D COMPARISON ================= */}
      {tab === 'compare' && (
        <motion.div
          key="compare"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          <div className="rounded-3xl border border-white/10 bg-[#101620] p-5 sm:p-6">
            <h2 className="text-xl font-black text-white">{t('compareTitle')}</h2>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">{t('compareLead')}</p>

            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b1017]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                  <span className="text-xs font-bold text-white">{t('comparePhotoFront')}</span>
                  <button
                    type="button"
                    onClick={() => openAngleIn3D('compareFront')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-400 px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-teal-300"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {t('compareModel')}
                  </button>
                </div>
                <div className="flex h-80 items-center justify-center bg-black/50 p-4">
                  <img
                    src="./images/x1c-front.jpg"
                    alt="Bambu Lab X1-Carbon front reference"
                    className="max-h-full rounded-xl object-contain"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b1017]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                  <span className="text-xs font-bold text-white">{t('comparePhotoSide')}</span>
                  <button
                    type="button"
                    onClick={() => openAngleIn3D('compareSide')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-400 px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-teal-300"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {t('compareModel')}
                  </button>
                </div>
                <div className="flex h-80 items-center justify-center bg-black/50 p-4">
                  <img
                    src="./images/x1c-side.jpg"
                    alt="Bambu Lab X1-Carbon side reference"
                    className="max-h-full rounded-xl object-contain"
                  />
                </div>
              </div>
            </div>

            <p className="mt-4 rounded-2xl border border-teal-400/25 bg-teal-400/10 p-4 text-xs leading-relaxed text-teal-100">
              {t('compareHonest')}
            </p>
          </div>
        </motion.div>
      )}

      {/* ================= TAB 3: CLASSROOM QUIZ & PRESENTATION ================= */}
      {tab === 'quiz' && (
        <motion.div
          key="quiz"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="grid gap-6 lg:grid-cols-12"
        >
          {/* Left: 3-Question Interactive Quiz */}
          <div className="porcelain-card space-y-4 rounded-3xl p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-xl font-black text-slate-900">{t('quizTitle')}</h2>
                <p className="text-xs text-slate-600">{t('quizLead')}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-extrabold text-teal-300">
                  {t('quizScore')}: {score} / {QUIZ.length}
                </span>
                <button
                  type="button"
                  onClick={() => setAnswers({})}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('quizRestart')}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {QUIZ.map((item, qIdx) => {
                const chosen = answers[qIdx];
                const answered = chosen !== undefined;
                const isRight = chosen === item.correct;
                return (
                  <div
                    key={qIdx}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="text-sm font-extrabold text-slate-900">
                      {qIdx + 1}. {tl(item.q)}
                    </div>
                    <div className="mt-2.5 space-y-1.5">
                      {item.options.map((opt, oIdx) => {
                        const isPicked = chosen === oIdx;
                        const optCorrect = oIdx === item.correct;
                        let style =
                          'border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-500';
                        if (answered) {
                          if (optCorrect) {
                            style = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                          } else if (isPicked) {
                            style = 'border-rose-400 bg-rose-50 text-rose-950';
                          }
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${style}`}
                          >
                            <span>{tl(opt)}</span>
                            {answered && optCorrect && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            )}
                            {answered && isPicked && !optCorrect && (
                              <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        className={`mt-2.5 rounded-xl p-2.5 text-xs font-medium ${
                          isRight
                            ? 'bg-emerald-100/80 text-emerald-950'
                            : 'bg-amber-100/80 text-amber-950'
                        }`}
                      >
                        <strong>{isRight ? t('quizCorrect') : t('quizWrong')}</strong>{' '}
                        {tl(item.explain)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Full-screen Presentation Launcher + Teacher Pre-Class Checklist */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            <div className="rounded-3xl border border-teal-400/30 bg-gradient-to-br from-[#101c26] to-[#0c131d] p-6 shadow-xl">
              <span className="inline-block rounded-full bg-teal-400/15 px-3 py-0.5 text-xs font-bold text-teal-300">
                {t('presKicker')}
              </span>
              <h3 className="mt-2 text-xl font-black text-white">{t('presTitle')}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{t('presLead')}</p>

              <button
                type="button"
                onClick={() => set({ presentationOpen: true })}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-400 px-5 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-teal-400/20 transition hover:bg-teal-300"
              >
                <MonitorPlay className="h-5 w-5" />
                {t('presStart')}
              </button>

              <p className="mt-3 text-center font-mono text-[11px] text-slate-400">
                {t('presKeys')}
              </p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#101620] p-5">
              <h3 className="text-sm font-extrabold text-white">{t('checklistTitle')}</h3>
              <ul className="mt-3 space-y-2">
                {EXHIBITION_CHECKLIST.map((c, idx) => {
                  const done = !!checkedItems[idx];
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckedItems((p) => ({ ...p, [idx]: !p[idx] }))
                        }
                        className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                          done
                            ? 'border-teal-400/40 bg-teal-400/10 text-teal-100'
                            : 'border-white/10 bg-[#0b1017] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            done
                              ? 'border-teal-400 bg-teal-400 text-slate-950'
                              : 'border-slate-500'
                          }`}
                        >
                          {done && <Check className="h-3 w-3" />}
                        </span>
                        <span className={done ? 'line-through opacity-80' : ''}>{tl(c)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </motion.div>
      )}

      {/* ================= TAB 4: DEVICE BOUNDARY & OFFICIAL REFERENCES ================= */}
      {tab === 'device' && (
        <motion.div
          key="device"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="grid gap-6 lg:grid-cols-12"
        >
          {/* Left: Clean Demo vs Real Device Adapter Boundary */}
          <div className="rounded-3xl border border-white/10 bg-[#101620] p-6 lg:col-span-6">
            <div className="flex items-center gap-2 text-teal-300">
              <Cpu className="h-5 w-5" />
              <h2 className="text-lg font-extrabold text-white">{t('deviceTitle')}</h2>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDeviceKind('demo')}
                className={`flex-1 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition ${
                  deviceKind === 'demo'
                    ? 'border-teal-400 bg-teal-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                {t('deviceDemo')}
              </button>
              <button
                type="button"
                onClick={() => setDeviceKind('real')}
                className={`flex-1 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition ${
                  deviceKind === 'real'
                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                {t('deviceReal')}
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-[#0b1017] p-4 text-xs leading-relaxed">
              <div className="font-mono text-[11px] font-bold text-teal-300">
                status(): &quot;{activeAdapter.status()}&quot;
              </div>
              {deviceKind === 'demo' ? (
                <p className="mt-2 text-slate-300">{t('deviceDemoText')}</p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  <div className="font-bold text-amber-300">{t('deviceNotConfigured')}</div>
                  <p className="text-slate-300">{t('deviceNotConfiguredText')}</p>
                </div>
              )}
            </div>

            <div className="mt-5 space-y-2">
              {ACCURACY_NOTES.map((note, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/8 bg-white/[0.03] p-3 text-xs leading-relaxed text-slate-300"
                >
                  • {tl(note)}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Official References */}
          <div className="porcelain-card rounded-3xl p-6 lg:col-span-6">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-teal-700" />
              <h2 className="text-lg font-black text-slate-900">{t('referencesTitle')}</h2>
            </div>

            <ul className="mt-4 space-y-2.5">
              {REFERENCES.map((ref) => (
                <li key={ref.url}>
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs transition hover:border-teal-500 hover:shadow-sm"
                  >
                    <div>
                      <div className="font-extrabold text-slate-900">{ref.label}</div>
                      <div className="text-[11px] text-slate-500">{tl(ref.note)}</div>
                    </div>
                    <ExternalLink className="h-4 w-4 shrink-0 text-teal-600" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      )}
    </div>
  );
}
