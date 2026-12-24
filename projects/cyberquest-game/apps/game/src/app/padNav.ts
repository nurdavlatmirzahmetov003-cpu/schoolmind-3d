// Gamepad menu navigation (M12, master prompt §21: menus and minigames playable with a gamepad only).
// While a menu, panel, dialogue line or minigame is on screen: D-pad / left stick moves the focus to the nearest
// control in that direction, A = press (or the next dialogue line), B = back (Esc), Start = pause / close.
// During free play the game's own input (gameplay/input.ts) reads the pad instead.
import { useGame } from './store';
import { useStory } from '../story/storyStore';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [role="switch"], [tabindex]:not([tabindex="-1"])';
const menusOpen = () => {
  const g = useGame.getState(), s = useStory.getState();
  return g.screen !== 'game' || !!g.panel || !!s.overlay || !!s.dialog || s.paused || s.mapOpen;
};
/** the controls of the top-most dialog (or the whole page) that are visible */
function controls(): HTMLElement[] {
  const dialogs = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"], [role="dialog"]')].filter(d => d.offsetParent !== null || d.getClientRects().length);
  const scope: ParentNode = dialogs[dialogs.length - 1] ?? document;
  return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
}
function move(dx: number, dy: number) {
  const list = controls(); if (!list.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !list.includes(cur)) { focus(list[0]); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, bestScore = Infinity;
  for (const e of list) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(), vx = b.left + b.width / 2 - ax, vy = b.top + b.height / 2 - ay;
    const along = vx * dx + vy * dy; if (along <= 4) continue; // must lie in the pressed direction
    const across = Math.abs(vx * dy - vy * dx), score = along + across * 2.5;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  if (best) focus(best);
}
function focus(e: HTMLElement) {
  document.documentElement.classList.add('pad-nav');
  (e as HTMLElement & { focus(o?: { preventScroll?: boolean; focusVisible?: boolean }): void }).focus({ focusVisible: true });
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const key = (code: string, k: string) => { const o = { code, key: k, bubbles: true, cancelable: true }; (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', o)); document.dispatchEvent(new KeyboardEvent('keyup', o)); };
function press() {
  const s = useStory.getState(), cur = document.activeElement as HTMLElement | null;
  if (cur && cur !== document.body && controls().includes(cur)) { cur.click(); return; }
  if (s.dialog) { key('Space', ' '); return; } // next dialogue line
  const first = controls()[0]; if (first) focus(first);
}

// mouse use hides the gamepad focus ring again
addEventListener('pointermove', () => document.documentElement.classList.remove('pad-nav'), { passive: true });

let prev: boolean[] = [], held = { dir: '', t: 0, next: 0 };
function poll() {
  const pad = navigator.getGamepads?.().find(p => p && p.connected) ?? null; if (!pad) return;
  const b = pad.buttons.map(x => x.pressed), was = prev, down = (i: number) => b[i] && !was[i]; prev = b;
  if (!menusOpen()) { held.dir = ''; return; }
  const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
  const dir = b[12] || ay < -0.6 ? 'u' : b[13] || ay > 0.6 ? 'd' : b[14] || ax < -0.6 ? 'l' : b[15] || ax > 0.6 ? 'r' : '';
  const now = performance.now();
  if (dir && (dir !== held.dir || now >= held.next)) { held.next = now + (dir !== held.dir ? 380 : 130); move(dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0); }
  held.dir = dir;
  if (down(0)) press();
  if (down(1)) key('Escape', 'Escape');
  if (down(9)) key('Escape', 'Escape');
}
if (typeof navigator !== 'undefined' && 'getGamepads' in navigator) setInterval(poll, 33); // ~30 Hz is plenty for menus
if (import.meta.env.DEV) (window as any).__padPoll = poll; // tests drive it by hand (background tabs throttle timers)
