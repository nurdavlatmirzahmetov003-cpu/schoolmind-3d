// M9 finale overlays (same contract: rt.ask(kind, data) → mistakes):
//   board        — the Evidence board: pin the nine evidence cards to «Кім? Қалай? Қайда?» (or to conclusions), red
//                  threads link each card to its column; tiers 2–3 finish with the conclusion that proves who MASK is
//   qte          — the final quick-time sequence on top of the mast (press the shown key before the ring closes)
//   certificate  — the course-completion certificate: name, tier, 10 skills, date, unique code; print / PDF and PNG
import { drawQr, qrMatrix } from '../../app/qr';
import { API_BASE } from '../../app/embed';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Printer, Download } from 'lucide-react';
import { Btn, Tag } from '../kit';
import { sfx } from '../../app/audio';
import { Head, Mist, Feedback, done, useMistakes } from './Games';

// ------------------------------------------------------------------------------------------------ evidence board
export type BoardCard = { id: string; art: string; name: string; col: number; why: string };
export type BoardData = { title: string; intro: string; columns: string[]; cards: BoardCard[]; conclusion?: { q: string; options: { text: string; ok: boolean; why: string }[] } };

export function BoardGame({ data }: { data: BoardData }) {
  const { m, fb, judge } = useMistakes();
  const [sel, setSel] = useState<string | null>(null), [placed, setPlaced] = useState<Record<string, number>>({}), [concluded, setConcluded] = useState(!data.conclusion);
  const left = data.cards.filter(c => placed[c.id] === undefined), all = left.length === 0;
  const put = (col: number) => {
    if (!sel) return; const c = data.cards.find(x => x.id === sel)!;
    if (judge(c.col === col, c.col === col ? c.why : `«${c.name}» бұл сұраққа жауап бермейді. Қайта ойла: ол нені дәлелдейді?`)) { setPlaced(p => ({ ...p, [c.id]: col })); setSel(null); }
  };
  const conclude = (k: number) => { const o = data.conclusion!.options[k]; if (judge(o.ok, o.why) && o.ok) setConcluded(true); };
  return <>
    <Head tag="Дәлелдер тақтасы" title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-4 p-4 sm:p-5 lg:grid-cols-[300px_1fr]">
      <div className="flex flex-col gap-2"><p className="m-0 text-white/90">{data.intro}</p>
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-2">{left.map(c => <button key={c.id} onClick={() => { setSel(c.id); sfx('click'); }}
          className={`pe flex flex-col items-center gap-1 rounded-md border-2 bg-[#f6f0e0] p-2 text-center text-[11px] font-bold text-[#2b2116] shadow-[0_4px_10px_#0007] ${sel === c.id ? 'border-pink scale-105' : 'border-transparent'}`} style={{ transform: `rotate(${(c.id.charCodeAt(0) % 5) - 2}deg)` }}>
          <img src={`icons/item-${c.art}.png`} alt="" className="h-12 w-12 object-contain" draggable={false} />{c.name}</button>)}</div>
        {!left.length && <Tag color="#4ade80">Барлық дәлел тақтада</Tag>}
        <Feedback fb={fb} />
      </div>
      <div className="flex min-h-0 flex-col gap-3">
        <div className="grid flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${data.columns.length}, minmax(0, 1fr))` }}>
          {data.columns.map((col, k) => <button key={k} onClick={() => put(k)} disabled={!sel}
            className={`pe relative flex min-h-56 flex-col gap-2 rounded-lg border-2 p-3 text-left ${sel ? 'border-gold/70 hover:border-gold' : 'border-[#6b4a2a]'}`}
            style={{ background: 'radial-gradient(circle at 30% 20%, #b58858, #8a6038)', boxShadow: 'inset 0 0 30px #0006' }}>
            <span className="self-center rounded bg-[#1b1530] px-3 py-1 text-lg font-black text-gold shadow">{col}</span>
            {data.cards.filter(c => placed[c.id] === k).map(c => <span key={c.id} className="relative flex items-center gap-2 rounded bg-[#f6f0e0] px-2 py-1 text-xs font-bold text-[#2b2116] shadow">
              <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#d62839] shadow" />
              <img src={`icons/item-${c.art}.png`} alt="" className="h-7 w-7 object-contain" draggable={false} />{c.name}</span>)}
            {/* the red thread from the column title down through every pinned card */}
            {data.cards.some(c => placed[c.id] === k) && <span className="pointer-events-none absolute left-1/2 top-11 bottom-3 w-0.5 -translate-x-1/2 bg-[#d62839]/70" />}
          </button>)}
        </div>
        {all && data.conclusion && !concluded && <div className="cut-sm border border-gold/50 bg-gold/10 p-3"><b className="text-gold">{data.conclusion.q}</b>
          <div className="mt-2 flex flex-col gap-2">{data.conclusion.options.map((o, k) => <Btn key={k} className="justify-start px-3 py-2 text-left text-sm" onClick={() => conclude(k)}>{o.text}</Btn>)}</div></div>}
        <footer className="flex justify-end"><Btn kind="primary" disabled={!all || !concluded} onClick={() => done(m)}>Дәлелдер дайын <ChevronRight size={18} /></Btn></footer>
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------------------------------------------ QTE
export type QteData = { title: string; intro: string; keys: string[]; seconds: number; win: string };

export function QteGame({ data }: { data: QteData }) {
  const { m, fb, judge, setFb } = useMistakes();
  const [k, setK] = useState(0), [left, setLeft] = useState(data.seconds), [won, setWon] = useState(false);
  const t0 = useRef(performance.now());
  useEffect(() => {
    if (won) return; t0.current = performance.now();
    const id = window.setInterval(() => {
      const l = data.seconds - (performance.now() - t0.current) / 1000; setLeft(Math.max(0, l));
      if (l <= 0) { judge(false, 'Үлгермедің — MASK тепе-теңдігін қайтарды. Қайтадан!'); setK(0); t0.current = performance.now(); }
    }, 50);
    return () => clearInterval(id);
  }, [k, won]);
  const press = (key: string) => {
    if (won) return;
    if (key !== data.keys[k]) { judge(false, `Қате перне! Экрандағы әріпті бас: ${data.keys[k]}`); return; }
    sfx('click');
    if (k === data.keys.length - 1) { setWon(true); setFb({ ok: true, why: data.win }); sfx('reward'); } else setK(k + 1);
  };
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.code.startsWith('Key')) { e.preventDefault(); press(e.code.slice(3)); } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); });
  const f = left / data.seconds;
  return <>
    <Head tag="Соңғы сәт" title={data.title} right={<Mist n={m} />} />
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 p-6">
      <p className="m-0 max-w-xl text-center text-white/90">{data.intro}</p>
      {!won ? <button onClick={() => press(data.keys[k])} className="pe relative grid h-44 w-44 place-items-center" aria-label={`Перне ${data.keys[k]}`}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90"><circle cx="50" cy="50" r="44" stroke="#ffffff22" strokeWidth="6" fill="none" />
          <circle cx="50" cy="50" r="44" stroke={f > 0.35 ? '#22d3ee' : '#f43f5e'} strokeWidth="6" fill="none" strokeDasharray={`${276 * f} 276`} strokeLinecap="round" /></svg>
        <span className="grad-text text-7xl font-black">{data.keys[k]}</span></button>
        : <div className="text-6xl">🎭</div>}
      <div className="flex gap-2">{data.keys.map((x, i) => <span key={i} className={`grid h-10 w-10 place-items-center rounded-md border font-black ${i < k || won ? 'border-green-400 bg-green-400/20 text-green-300' : i === k ? 'border-cyan text-cyan' : 'border-white/20 text-muted'}`}>{x}</span>)}</div>
      <Feedback fb={fb} />
      <Btn kind="primary" disabled={!won} onClick={() => done(m)}>Жалғастыру <ChevronRight size={18} /></Btn>
    </div>
  </>;
}

// ------------------------------------------------------------------------------------------------ certificate
export type CertData = { name: string; tier: string; skills: string[]; date: string; code: string; hero: string; companion: string };

// Owner request: the certificate looks official — the CyberQuest brand mark of the website (public/brand/
// cyberquest-mark.svg, drawn here as vectors so the canvas stays synchronous), a guilloche frame, two signatures and a
// round CyberQuest seal. It stays a game-course certificate (the note says it is not an official diploma).
const MARK = { c: 'M35 11a17 17 0 1 0 1 24', q: 'M30 17a9 9 0 1 0 1 13l8 9M23 23l8 8' };
function drawMark(x: CanvasRenderingContext2D, cx: number, cy: number, size: number, alpha = 1, plate = true) {
  x.save(); x.globalAlpha = alpha; x.translate(cx - size / 2, cy - size / 2); x.scale(size / 48, size / 48);
  if (plate) { x.fillStyle = '#292455'; x.beginPath(); x.roundRect(0, 0, 48, 48, 14); x.fill(); }
  x.lineCap = 'round'; x.lineWidth = 4;
  x.strokeStyle = '#80f5ed'; x.stroke(new Path2D(MARK.c)); x.strokeStyle = '#efa6f6'; x.stroke(new Path2D(MARK.q));
  x.fillStyle = '#fff2ce'; x.beginPath(); x.arc(36, 10, 3, 0, Math.PI * 2); x.fill(); x.restore();
}
/** text along a circle (clockwise, centred on the top) */
function arcText(x: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, start: number) {
  const chars = [...text], step = (Math.PI * 2) / chars.length;
  chars.forEach((ch, i) => { const a = start + i * step; x.save(); x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); });
}
/** round seal: double ring, text around, the brand mark and a star line in the middle, uneven "ink" */
function drawSeal(x: CanvasRenderingContext2D, cx: number, cy: number, R: number, ink: string) {
  x.save(); x.translate(cx, cy); x.rotate(-0.18); x.globalAlpha = 0.86; x.strokeStyle = ink; x.fillStyle = ink;
  x.lineWidth = 6; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 2.5; x.beginPath(); x.arc(0, 0, R - 12, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(0, 0, R - 46, 0, Math.PI * 2); x.stroke();
  x.font = '800 20px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  arcText(x, 'CYBERQUEST ★ АЛМАТЫ 2040 ★ ', 0, 0, R - 29, -Math.PI / 2);
  x.font = '900 15px Arial'; x.fillText('АКАДЕМИЯ', 0, 32);
  x.font = '900 15px Arial'; x.fillText('РАСТАЛДЫ', 0, -30);
  x.restore();
  drawMark(x, cx, cy, 34, 0.9, false);
  // worn ink: knock out random specks so it reads as a real stamp, not a vector badge
  x.save(); x.globalCompositeOperation = 'destination-out'; let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { const a = rnd() * Math.PI * 2, r = rnd() * R; x.globalAlpha = 0.25 + rnd() * 0.5; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.8 + rnd() * 2.2, 0, Math.PI * 2); x.fill(); }
  x.restore();
}
/** a hand-written signature: cursive name + a quick flourish under it */
function drawSignature(x: CanvasRenderingContext2D, name: string, cx: number, y: number, role: string, ink: string) {
  x.save(); x.textAlign = 'center'; x.fillStyle = ink; x.strokeStyle = ink;
  x.font = 'italic 52px "Segoe Script","Brush Script MT","Lucida Handwriting",cursive'; x.save(); x.translate(cx, y - 14); x.rotate(-0.06); x.fillText(name, 0, 0); x.restore();
  x.lineWidth = 2.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 120, y + 4); x.bezierCurveTo(cx - 40, y - 26, cx + 40, y + 30, cx + 140, y - 8); x.stroke();
  x.strokeStyle = '#e3b34199'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx - 170, y + 22); x.lineTo(cx + 170, y + 22); x.stroke();
  x.fillStyle = '#cbd5e1'; x.font = '600 21px Arial'; x.fillText(role, cx, y + 52); x.restore();
}

export function drawCertificate(d: CertData) {
  const W = 1600, H = 1130, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0a1030'); g.addColorStop(0.55, '#141039'); g.addColorStop(1, '#1f0f3f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // soft glows and the big watermark mark
  for (const [gx, gy, col] of [[260, 200, '#22d3ee22'], [W - 240, H - 220, '#a855f722']] as const) { const rg = x.createRadialGradient(gx, gy, 10, gx, gy, 520); rg.addColorStop(0, col); rg.addColorStop(1, '#00000000'); x.fillStyle = rg; x.fillRect(0, 0, W, H); }
  drawMark(x, W / 2, H / 2 + 40, 560, 0.05, false);
  // guilloche band between the two frames
  x.save(); x.beginPath(); x.rect(40, 40, W - 80, H - 80); x.rect(78, 78, W - 156, H - 156); x.clip('evenodd');
  x.lineWidth = 1; for (let k = 0; k < 6; k++) { x.strokeStyle = k % 2 ? '#e3b34155' : '#22d3ee44'; x.beginPath();
    for (let t = 0; t <= 1; t += 0.0008) { const per = 2 * (W + H), u = t * per; let px, py; if (u < W) { px = u; py = 0; } else if (u < W + H) { px = W; py = u - W; } else if (u < 2 * W + H) { px = 2 * W + H - u; py = H; } else { px = 0; py = per - u; }
      const inset = 59 + Math.sin(t * 380 + k * 1.05) * 15, nx = px <= 0 ? inset : px >= W ? W - inset : px, ny = py <= 0 ? inset : py >= H ? H - inset : py;
      if (t === 0) x.moveTo(nx, ny); else x.lineTo(nx, ny); } x.stroke(); }
  x.restore();
  x.strokeStyle = '#e3b341'; x.lineWidth = 6; x.strokeRect(40, 40, W - 80, H - 80); x.strokeStyle = '#22d3ee'; x.lineWidth = 2.5; x.strokeRect(78, 78, W - 156, H - 156);
  // corner ornaments
  for (const [cx, cy, sx, sy] of [[78, 78, 1, 1], [W - 78, 78, -1, 1], [78, H - 78, 1, -1], [W - 78, H - 78, -1, -1]]) {
    x.save(); x.translate(cx, cy); x.scale(sx, sy); x.strokeStyle = '#e3b341'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 70); x.lineTo(0, 0); x.lineTo(70, 0); x.stroke();
    x.fillStyle = '#e3b341'; x.beginPath(); x.moveTo(14, 14); x.lineTo(30, 20); x.lineTo(14, 30); x.closePath(); x.fill(); x.restore(); }
  // header: brand mark + wordmark
  drawMark(x, W / 2, 150, 92);
  x.textAlign = 'center'; x.fillStyle = '#80f5ed'; x.font = '900 34px Arial'; x.fillText('CYBERQUEST · АЛМАТЫ 2040', W / 2, 240);
  const tg = x.createLinearGradient(0, 270, 0, 350); tg.addColorStop(0, '#fff2ce'); tg.addColorStop(0.5, '#e3b341'); tg.addColorStop(1, '#b7791f');
  x.fillStyle = tg; x.font = '900 96px Arial'; x.shadowColor = '#e3b34166'; x.shadowBlur = 24; x.fillText('СЕРТИФИКАТ', W / 2, 345); x.shadowBlur = 0;
  x.fillStyle = '#e6edff'; x.font = '400 29px Arial'; x.fillText('Киберқауіпсіздік курсын табысты аяқтағаны үшін беріледі', W / 2, 398);
  x.fillStyle = '#ffffff'; x.font = '900 68px Arial'; x.fillText(d.name, W / 2, 486);
  const nw = Math.min(900, x.measureText(d.name).width + 160); x.strokeStyle = '#e3b341aa'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - nw / 2, 506); x.lineTo(W / 2 + nw / 2, 506); x.stroke();
  x.fillStyle = '#c4b5fd'; x.font = '600 27px Arial'; x.fillText(`Деңгей: ${d.tier}  ·  Детектив: ${d.hero}  ·  Серік: ${d.companion}`, W / 2, 548);
  x.textAlign = 'left'; x.fillStyle = '#67e8f9'; x.font = '800 28px Arial'; x.fillText('Меңгерген 10 дағды:', 180, 612);
  x.font = '400 24px Arial';
  d.skills.forEach((s, i) => { const sx = i < 5 ? 180 : 830, sy = 656 + (i % 5) * 44; x.fillStyle = '#4ade80'; x.fillText('✓', sx, sy); x.fillStyle = '#e6edff'; x.fillText(s, sx + 32, sy); });
  // signatures, seal, QR
  drawSignature(x, 'Арман', 380, 925, 'Капитан Арман · Кибер-полиция', '#93c5fd');
  drawSignature(x, 'CyberQuest', 1000, 925, 'CyberQuest академиясының жетекшісі', '#c4b5fd');
  drawSeal(x, 690, 905, 92, '#3b82f6');
  x.textAlign = 'center'; x.fillStyle = '#94a3b8'; x.font = '400 21px Arial';
  x.fillText(`Берілген күні: ${d.date}   ·   Тіркеу нөмірі: ${d.code}`, W / 2, 1012);
  x.font = '400 17px Arial'; x.fillStyle = '#64748b'; x.fillText('Бұл — ресми мемлекеттік диплом емес, CyberQuest ойын-курсын аяқтау сертификаты.', W / 2, 1040);
  // fix G5: QR with the verification link (server codes) or the code itself (offline certificates)
  try {
    const verifiable = !/-L/.test(d.code), text = verifiable ? new URL(`${API_BASE}/verify/${encodeURIComponent(d.code)}`, location.href).href : `CyberQuest certificate ${d.code}`;
    const qpx = 4, sizePx = qrMatrix(text).length * qpx + 8 * qpx, qx = W - 120 - sizePx, qy = 915 - sizePx / 2;
    x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(qx - 6, qy - 6, sizePx + 12, sizePx + 12, 10); x.fill(); drawQr(x, text, qx, qy, qpx);
    x.textAlign = 'center'; x.fillStyle = '#94a3b8'; x.font = '400 18px Arial'; x.fillText(verifiable ? 'Тексеру' : 'Офлайн код', qx + sizePx / 2, qy + sizePx + 30);
  } catch { /* text too long for the small encoder: the printed code is enough */ }
  return c;
}

export const saveCertificate = (data: CertData) => { const a = document.createElement('a'); a.href = drawCertificate(data).toDataURL('image/png'); a.download = `CyberQuest-certificate-${data.code}.png`; a.click(); sfx('reward'); };
export const printCertificate = (data: CertData) => { const w = window.open('', '_blank'); if (!w) return; const url = drawCertificate(data).toDataURL('image/png');
  w.document.write(`<!doctype html><title>CyberQuest сертификат</title><style>@page{size:A4 landscape;margin:0}body{margin:0;background:#000}img{width:100%;display:block}</style><img src="${url}" onload="setTimeout(()=>print(),200)">`); w.document.close(); };
export function CertificateView({ data }: { data: CertData }) {
  const save = () => saveCertificate(data), print = () => printCertificate(data);
  const img = useMemo(() => drawCertificate(data).toDataURL('image/png'), [data]);
  return <>
    <Head tag="Курсты аяқтау" title="Сертификат" right={<Tag color="#e3b341">{data.code}</Tag>} />
    <div className="scroll flex min-h-0 flex-1 flex-col items-center gap-4 p-4 sm:p-6">
      <img src={img} alt={`Сертификат: ${data.name}`} className="w-full max-w-4xl rounded-md shadow-[0_0_60px_#e3b34144]" />
      <div className="flex flex-wrap justify-center gap-2">
        <Btn onClick={print}><Printer size={18} />Басып шығару / PDF</Btn>
        <Btn onClick={save}><Download size={18} />PNG жүктеу</Btn>
        <Btn kind="primary" onClick={() => done(0)}>Жабу <ChevronRight size={18} /></Btn>
      </div>
    </div>
  </>;
}
