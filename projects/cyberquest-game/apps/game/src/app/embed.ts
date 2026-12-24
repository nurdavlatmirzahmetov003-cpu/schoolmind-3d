// Embedding (M12, master prompt §16.4): the game runs inside a host page (the friend's website) in an iframe.
// URL options: ?apiBase=<url or path> (game API, default "api" next to the game), ?locale=kk|ru|en,
// ?host=<origin> (the only origin allowed to talk to the game; default: the referrer's origin).
// postMessage contract (all messages are { type, ...data }):
//   game → host: cq:ready {version, locale} · cq:auth {signedIn, mode, nickname, role} · cq:progress {tier, level,
//                chapters: {tier: {chapter: stars}}, stars, evidence} · cq:certificate {tier, code, name} · cq:exit {}
//                · cq:fullscreen {on}
//   host → game: cq:locale {locale} · cq:fullscreen {on?} (toggle when omitted) · cq:exit {} (back to the lobby)
// No e-mail or session token ever leaves the game. Full guide: docs/EMBED.md.
const q = new URLSearchParams(location.search);
export const embedded = window.parent !== window;
const safeBase = (v: string | null) => (v && (/^https?:\/\/[^\s]+$/i.test(v) || /^\/?[\w\-./]+$/.test(v)) ? v.replace(/\/$/, '') : null);
/** base of the game API: same-origin "api" by default (a reverse proxy maps it to apps/server) */
export const API_BASE = safeBase(q.get('apiBase')) ?? 'api';
export const API_CROSS_ORIGIN = /^https?:/i.test(API_BASE) && new URL(API_BASE).origin !== location.origin;
export const urlLocale = (['kk', 'ru', 'en'] as const).find(l => l === q.get('locale')) ?? null;

const hostOrigin = (() => {
  const h = q.get('host'); if (h) { try { return new URL(h).origin; } catch { /* ignore */ } }
  try { return document.referrer ? new URL(document.referrer).origin : null; } catch { return null; }
})();

type Handler = (data: Record<string, unknown>) => void;
const handlers = new Map<string, Handler[]>();
/** react to a host command (cq:locale, cq:fullscreen, cq:exit) */
export function onHost(type: string, h: Handler) { handlers.set(type, [...(handlers.get(type) ?? []), h]); }
/** tell the host something (no-op when not embedded or the host origin is unknown) */
export function toHost(type: string, data: Record<string, unknown> = {}) {
  if (!embedded || !hostOrigin) return;
  try { window.parent.postMessage({ ...data, type }, hostOrigin); } catch { /* host gone */ }
}
addEventListener('message', e => {
  if (!embedded || e.source !== window.parent || (hostOrigin && e.origin !== hostOrigin)) return;
  const d = e.data; if (!d || typeof d !== 'object' || typeof d.type !== 'string' || !d.type.startsWith('cq:')) return;
  for (const h of handlers.get(d.type) ?? []) h(d);
});

// ---------- full screen (also inside the iframe when the host allows it) ----------
const root = () => document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
export const fullscreenAvailable = () => !!(document.fullscreenEnabled || (document as any).webkitFullscreenEnabled);
export const isFullscreen = () => !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
export async function toggleFullscreen(on = !isFullscreen()) {
  try {
    if (on && !isFullscreen()) {
      await (root().requestFullscreen?.({ navigationUI: 'hide' }) ?? root().webkitRequestFullscreen?.());
      // phones: play in landscape where the browser allows locking it
      try { await (screen.orientation as any)?.lock?.('landscape'); } catch { /* not supported: the CSS hint stays */ }
    } else if (!on && isFullscreen()) await (document.exitFullscreen?.() ?? (document as any).webkitExitFullscreen?.());
  } catch { /* blocked by the host page (iframe without allow="fullscreen") */ }
}
document.addEventListener('fullscreenchange', () => toHost('cq:fullscreen', { on: isFullscreen() }));
onHost('cq:fullscreen', d => void toggleFullscreen(typeof d.on === 'boolean' ? d.on : undefined));
