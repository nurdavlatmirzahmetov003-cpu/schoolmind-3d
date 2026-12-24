// Touch controls: floating joystick on the left half, look-drag on the right half, action buttons.
// Shown automatically on coarse-pointer devices (or with ?touch=1 for testing with a mouse).
import type { Input } from '../gameplay/input';

const BUTTONS: { id: string; label: string; title: string; right: number; bottom: number; size?: number; kind: 'tap' | 'hold' | 'toggle' }[] = [
  { id: 'jump', label: '⤒', title: 'Секіру', right: 28, bottom: 44, size: 84, kind: 'tap' },
  { id: 'crouch', label: '⤓', title: 'Отыру / сырғу', right: 128, bottom: 24, size: 66, kind: 'tap' },
  { id: 'sprint', label: '»', title: 'Жүгіру', right: 124, bottom: 108, size: 62, kind: 'toggle' },
  { id: 'aim', label: '◎', title: 'Көздеу', right: 28, bottom: 146, size: 62, kind: 'toggle' },
  { id: 'interact', label: 'E', title: 'Әрекет', right: 212, bottom: 60, size: 58, kind: 'tap' },
  { id: 'view', label: '👁', title: '1-ші / 3-ші жақ', right: 24, bottom: 228, size: 50, kind: 'tap' },
  { id: 'hint', label: 'V', title: 'PIXEL кеңесі', right: 86, bottom: 228, size: 50, kind: 'tap' },
  { id: 'emote', label: '☺', title: 'Эмоция', right: 148, bottom: 228, size: 50, kind: 'tap' },
  { id: 'map', label: '⌖', title: 'Карта', right: 210, bottom: 228, size: 50, kind: 'tap' },
  // shown only while combat is active (body.combat)
  { id: 'fire', label: '✦', title: 'Ату', right: 214, bottom: 138, size: 78, kind: 'hold' },
];

export function installTouchControls(input: Input, force = false): HTMLElement | null {
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (!coarse && !force) return null;
  const root = document.createElement('div'); root.id = 'touch';
  root.innerHTML = '<div id="t-move"></div><div id="t-look"></div><div id="t-stick"><i></i></div>';
  document.body.appendChild(root);
  const move = root.querySelector<HTMLElement>('#t-move')!, look = root.querySelector<HTMLElement>('#t-look')!, stick = root.querySelector<HTMLElement>('#t-stick')!, knob = stick.querySelector('i')!;
  const R = 62;

  // ---- joystick ----
  let moveId = -1, ox = 0, oy = 0;
  move.addEventListener('pointerdown', e => { moveId = e.pointerId; ox = e.clientX; oy = e.clientY; move.setPointerCapture(e.pointerId); stick.style.cssText = `display:block;left:${ox - R}px;top:${oy - R}px`; knob.style.transform = ''; });
  move.addEventListener('pointermove', e => {
    if (e.pointerId !== moveId) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    input.touchMove(dx / R, -dy / R);
    // pushing the stick to the top edge sprints
    input.virtual.sprint = sprintOn || (l > R * 1.35 && dy < -R * 0.8);
  });
  const endMove = (e: PointerEvent) => { if (e.pointerId !== moveId) return; moveId = -1; stick.style.display = 'none'; input.touchMove(0, 0); input.virtual.sprint = sprintOn; };
  move.addEventListener('pointerup', endMove); move.addEventListener('pointercancel', endMove);

  // ---- look ----
  let lookId = -1, lx = 0, ly = 0;
  look.addEventListener('pointerdown', e => { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; look.setPointerCapture(e.pointerId); });
  look.addEventListener('pointermove', e => { if (e.pointerId !== lookId) return; input.touchLook(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; });
  const endLook = (e: PointerEvent) => { if (e.pointerId === lookId) lookId = -1; };
  look.addEventListener('pointerup', endLook); look.addEventListener('pointercancel', endLook);

  // ---- buttons ----
  let sprintOn = false;
  for (const b of BUTTONS) {
    const el = document.createElement('button');
    el.className = 't-btn' + (b.id === 'fire' ? ' t-fire' : ''); el.textContent = b.label; el.title = b.title; el.setAttribute('aria-label', b.title);
    const s = b.size ?? 60; el.style.cssText = `right:${b.right}px;bottom:${b.bottom}px;width:${s}px;height:${s}px;font-size:${Math.round(s * 0.42)}px`;
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      navigator.vibrate?.(8);
      if (b.kind === 'toggle') {
        const on = el.classList.toggle('on');
        if (b.id === 'sprint') { sprintOn = on; input.virtual.sprint = on; }
        if (b.id === 'aim') input.virtual.aim = on;
      } else { input.trigger(b.id); el.classList.add('on'); if (b.id === 'jump') input.virtual.jumpHeld = true; if (b.id === 'fire') input.virtual.fireHeld = true; }
    });
    const up = () => { if (b.kind !== 'toggle') el.classList.remove('on'); if (b.id === 'jump') input.virtual.jumpHeld = false; if (b.id === 'fire') input.virtual.fireHeld = false; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    root.appendChild(el);
  }
  return root;
}
