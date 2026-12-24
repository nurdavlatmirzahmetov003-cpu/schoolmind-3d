// Localization (M12, master prompt §19.9): Kazakh is the source language; Русский and English come from
// content/i18n/{ru,en}.json (id → text, id = FNV-1a of the normalised Kazakh text, see tools/i18n/batches.mjs).
// The UI is translated where it is shown: a MutationObserver swaps Kazakh text nodes and labels (placeholder,
// aria-label, title, alt) for the chosen language, so every screen, panel, minigame and subtitle follows the
// setting without each component knowing about it. Voice stays Kazakh (subtitles show the chosen language).
// Text painted into 3D textures (street signs, PIXEL's face, the certificate canvas) stays Kazakh — fix list.
import { useSyncExternalStore } from 'react';

export type Lang = 'kk' | 'ru' | 'en';
const KK = /[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/;
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const LOADERS: Record<Exclude<Lang, 'kk'>, () => Promise<{ default: Record<string, string> }>> = {
  ru: () => import('@content/i18n/ru.json'), en: () => import('@content/i18n/en.json'),
};

let lang: Lang = 'kk', dict: Record<string, string> = {};
const orig = new WeakMap<Node, { src: string; out: string }>(); // text node → its Kazakh source and what we wrote
const origAttr = new WeakMap<Element, Record<string, { src: string; out: string }>>();
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
export function textId(s: string) { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(norm(s))) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
/** translate one Kazakh string (exact match on the normalised text; unknown text stays as it is) */
export function t(kk: string): string {
  if (lang === 'kk' || !kk || !KK.test(kk)) return kk;
  const lead = kk.match(/^\s*/)![0], tail = kk.match(/\s*$/)![0], core = kk.trim();
  const tr = dict[textId(core)] ?? pattern(core) ?? composite(core);
  return tr ? lead + tr + tail : kk;
}
/** text built in code from pieces: «A · B», «Аяқталуына: 3 күн 9 сағ», «эмоция «Қош бол»», «Тақырып: кезеңге өту» —
 *  translate the pieces between numbers, quotes and separators, keep numbers as they are */
function composite(core: string): string | null {
  let changed = false;
  const tr = (p: string) => { const r = t(p); if (r !== p) changed = true; return r; };
  if (/\d|«/.test(core)) {
    // «3-бөлім», «12-деңгей» stay one token (number patterns); other numbers and quoted names are kept / translated
    const r = core.split(/(\d+-[А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]+|«[^»]*»|\d+(?:[.,:/]\d+)*%?)/).map(p => !p ? p
      : /^\d+-\D/.test(p) ? (pattern(p) ? (changed = true, pattern(p)!) : p)
      : /^\d/.test(p) ? p : p.startsWith('«') ? `«${tr(p.slice(1, -1))}»` : KK.test(p) ? tr(p) : p).join('');
    return changed ? r : null;
  }
  if (core.includes(' · ')) { const r = core.split(' · ').map(tr).join(' · '); return changed ? r : null; }
  if (/^· /.test(core)) { const r = tr(core.slice(2)); return changed ? '· ' + r : null; }
  if (/ ·$/.test(core)) { const r = tr(core.slice(0, -2)); return changed ? r + ' ·' : null; }
  if (core.endsWith(':') && core.length > 2) { const r = tr(core.slice(0, -1)); return changed ? r + ':' : null; }
  const i = core.indexOf(': ');
  if (i > 0) { const head = tr(core.slice(0, i)), tail = dict[textId(core.slice(i))]; if (tail) { changed = true; return head + tail; } const r = head + ': ' + tr(core.slice(i + 2)); return changed ? r : null; }
  return null;
}
/** text the code builds from numbers («3-бөлім», «12-деңгей», «5 мин бұрын») */
const PATTERNS: [RegExp, Record<'ru' | 'en', string>][] = [
  [/^(\d+)-бөлім$/, { ru: 'Глава $1', en: 'Chapter $1' }],
  [/^(\d+)-бөлім аяқталды$/, { ru: 'Глава $1 завершена', en: 'Chapter $1 complete' }],
  [/^(\d+)-деңгей$/, { ru: 'Уровень $1', en: 'Level $1' }],
  [/^(\d+)-деңгейге көтерілді! 🎉$/, { ru: 'Уровень $1! 🎉', en: 'Level $1 reached! 🎉' }],
  [/^(\d+) (мин|сағ|күн) бұрын$/, { ru: '$1 $2 назад', en: '$1 $2 ago' }],
];
const UNITS: Record<string, Record<'ru' | 'en', string>> = { мин: { ru: 'мин', en: 'min' }, сағ: { ru: 'ч', en: 'h' }, күн: { ru: 'дн', en: 'd' } };
function pattern(s: string) {
  if (lang === 'kk') return null;
  for (const [re, out] of PATTERNS) { const m = s.match(re); if (m) return out[lang].replace('$1', m[1]).replace('$2', m[2] ? UNITS[m[2]]?.[lang] ?? m[2] : ''); }
  return null;
}
export const currentLang = () => lang;

function doText(n: Text) {
  const v = n.nodeValue ?? '', k = orig.get(n);
  const src = k && (v === k.out || v === k.src) ? k.src : v; // anything else was written by React: the new source
  if (!k && !KK.test(src)) return;
  if (n.parentElement?.closest('[data-no-i18n]')) return; // e.g. the language names in Settings
  const want = t(src); orig.set(n, { src, out: want }); if (v !== want) n.nodeValue = want;
}
function doAttrs(el: Element) {
  let o = origAttr.get(el);
  for (const a of ATTRS) {
    const v = el.getAttribute(a); if (v === null) continue;
    const k = o?.[a], src = k && (v === k.out || v === k.src) ? k.src : v;
    if (!k && !KK.test(src)) continue;
    const want = t(src); (o ??= {})[a] = { src, out: want }; origAttr.set(el, o); if (v !== want) el.setAttribute(a, want);
  }
}
function walk(root: Node) {
  if (root.nodeType === 3) { doText(root as Text); return; }
  if (root.nodeType !== 1) return;
  const el = root as Element; if (el.closest('[data-no-i18n]')) return; doAttrs(el);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) doText(n as Text); else doAttrs(n as Element); }
}
let observer: MutationObserver | null = null;
function observe() {
  if (observer) return;
  observer = new MutationObserver(list => {
    if (lang === 'kk' && !Object.keys(dict).length) return;
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target as Text);
      else if (m.type === 'attributes') doAttrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
const titleKk = document.title;
const listeners = new Set<() => void>(); let request = 0;
/** switch the language (loads its dictionary once) and re-translate everything on screen; the last call wins */
export async function setLanguage(l: Lang) {
  const next: Lang = ['kk', 'ru', 'en'].includes(l) ? l : 'kk', mine = ++request;
  const d = next === 'kk' ? {} : (await LOADERS[next]().catch(() => ({ default: {} }))).default;
  if (mine !== request) return; // a newer choice arrived while this dictionary was loading
  lang = next; dict = d; document.documentElement.lang = next === 'kk' ? 'kk' : next;
  document.title = t(titleKk); observe(); walk(document.body);
  for (const f of listeners) f();
}
/** React: re-render when the language changes (for text translated in code, e.g. the typewriter dialogue) */
export function useLang() { return useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f); }, () => lang); }
