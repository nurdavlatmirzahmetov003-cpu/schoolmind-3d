// A19 (owner: «a big gallery in the lobby with every 3D model of our game, from first to last, with names — villains,
// citizens, everyone — turnable 360°, MASK's helpers too, and the weapons»): every model the game uses, by category,
// in one place. Pick a card → the model turns on its stand (drag 360°, zoom), characters face the viewer and stand in
// their idle clip, gesture buttons where the model has clips, «Толық экран» opens the big viewer.
import { useMemo, useRef, useState } from 'react';
import { Search, Maximize2 } from 'lucide-react';
import { Btn, Modal, Tag } from './kit';
import { CATEGORIES } from './galleryData';
import { ModelViewer, Viewer3DModal, type ViewerClips } from './ModelViewer';
import { Banner, Emoji } from './fancy';
import { sfx } from '../app/audio';

/** S4 G1: the model's own picture on the card (rendered by tools/pipeline/thumbs.mjs → public/thumbs), on a glow in
 *  the category's colour; the emoji stays as the fallback while it loads or if a file is missing */
function Portrait({ model, emoji, color }: { model: string; emoji: string; color: string }) {
  const [ok, setOk] = useState(true);
  return <span className="relative grid aspect-square w-full shrink-0 place-items-center overflow-hidden rounded-sm" style={{ background: `radial-gradient(circle at 50% 38%, ${color}55, ${color}18 48%, #060818 78%)` }}>
    {ok ? <img src={`thumbs/${model}.webp`} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]" onError={() => setOk(false)} /> : <Emoji e={emoji} size={44} />}
    <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4" style={{ background: 'linear-gradient(transparent, #06081899)' }} />
  </span>;
}

export function GalleryPanel() {
  const cats = useMemo(CATEGORIES, []);
  const [cat, setCat] = useState(cats[0].id), [i, setI] = useState(0), [q, setQ] = useState(''), [big, setBig] = useState(false);
  const clips = useRef<ViewerClips | null>(null); const [clipList, setClipList] = useState<string[]>([]);
  const c = cats.find(x => x.id === cat)!;
  const list = q.trim() ? cats.flatMap(x => x.items.map(e => ({ ...e, cat: x }))).filter(e => (e.name + ' ' + e.desc).toLowerCase().includes(q.trim().toLowerCase())) : c.items.map(e => ({ ...e, cat: c }));
  const sel = list[Math.min(i, list.length - 1)];
  const total = cats.reduce((s, x) => s + x.items.length, 0);
  const GEST: [string, string][] = [['wave', '👋'], ['bow', '🙇'], ['dance', '💃'], ['guide', '👉'], ['respond', '🙋']];
  return <Modal title="3D галерея" subtitle={`Ойындағы барлық модельдер: ${total}`}>
    <Banner title="3D галерея" sub="Кейіпкерлер, зұлымдар, көмекшілер, тұрғындар, сот залы, қару, заттар, дәлелдер, көліктер мен ғимараттар — бәрі бір жерде." emojis={['🕵️', '🎭', '🤖', '🔫', '🚗', '🗼', '🧩', '✨']} from="#7c3aed" to="#0e7490"
      right={<label className="cut-sm flex items-center gap-2 border border-white/20 bg-black/30 px-3 py-2"><Search size={16} aria-hidden /><input value={q} onChange={e => { setQ(e.target.value); setI(0); }} placeholder="Іздеу…" aria-label="Модельді іздеу" className="w-40 bg-transparent text-sm outline-none placeholder:text-white/50" /></label>} />
    <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">{cats.map(x => <button key={x.id} role="tab" aria-selected={cat === x.id && !q} className={`btn cut-sm pe gap-1.5 px-3 py-1.5 text-sm ${cat === x.id && !q ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); setCat(x.id); setI(0); setQ(''); }}>
      <Emoji e={x.emoji} size={20} />{x.name}<span className="rounded bg-black/30 px-1.5 text-xs">{x.items.length}</span></button>)}</div>
    {sel ? <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
      <div className="flex flex-col gap-2">
        <div className="cut relative h-[340px] overflow-hidden border bg-[radial-gradient(circle_at_50%_60%,#1a2350,#060818)] sm:h-[440px]" style={{ borderColor: sel.cat.color + '77' }}>
          <ModelViewer key={sel.model + sel.name} model={sel.model} front={sel.front} lift={sel.model.startsWith('wpn-') ? 0.2 : 0} onReady={a => { clips.current = a; setClipList(a.clips); }} />
          <div className="pointer-events-none absolute left-3 top-2"><Tag color={sel.cat.color}><Emoji e={sel.cat.emoji} size={14} className="mr-1 align-[-2px]" />{sel.cat.name}</Tag><h3 className="m-0 mt-1 text-2xl font-black drop-shadow sm:text-3xl">{sel.name}</h3></div>
          <button className="btn cut-sm pe absolute right-2 top-2 h-9 w-9" title="Толық экран" aria-label="Толық экран" onClick={() => setBig(true)}><Maximize2 size={16} /></button>
          {clipList.includes('idle') && <div className="absolute bottom-8 left-0 right-0 flex justify-center gap-1.5">{GEST.filter(([g]) => clipList.includes(g)).map(([g, e]) => <button key={g} className="btn cut-sm pe h-9 w-9 text-lg" aria-label={g} onClick={() => clips.current?.play(g)}>{e}</button>)}</div>}
          <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-xs text-muted">Сүйреп 360° айналдыр · дөңгелекпен / екі саусақпен жақында</div>
        </div>
        <p className="m-0 text-white/85">{sel.desc}</p>
        <div className="flex gap-2"><Btn onClick={() => setI(k => (k - 1 + list.length) % list.length)}>◀ Алдыңғы</Btn><Btn onClick={() => setI(k => (k + 1) % list.length)}>Келесі ▶</Btn><span className="ml-auto self-center text-sm text-muted">{Math.min(i, list.length - 1) + 1} / {list.length}</span></div>
      </div>
      <div className="scroll grid max-h-[560px] auto-rows-max grid-cols-2 content-start gap-2 sm:grid-cols-3">{list.map((e, k) => <button key={e.cat.id + e.model + e.name} className={`btn cut pe shine flex-col gap-1 px-1.5 pb-2 pt-1.5 text-center text-xs ${k === Math.min(i, list.length - 1) ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); setI(k); }}>
        <Portrait model={e.model} emoji={e.emoji} color={e.cat.color} />
        <span className="line-clamp-2 font-bold">{e.name}</span></button>)}</div>
    </div> : <div className="text-muted">Ештеңе табылмады.</div>}
    {big && sel && <Viewer3DModal model={sel.model} title={sel.name} sub={sel.desc} onClose={() => setBig(false)} />}
  </Modal>;
}
