
export function createLabWindows({surface, dock, dockToggle, apps, icon, render}) {
  const windows = new Map();
  let current = null;
  let zIndex = 2;
  const compact = () => surface.clientWidth < 600;
  const clamp = (value, minimum, maximum) => Math.min(Math.max(minimum, value), maximum);

  dock.innerHTML = Object.entries(apps).map(([id, app]) =>
    `<button type="button" data-dock="${id}" aria-label="${app.title}" title="${app.title}" aria-pressed="false"><span class="lab01-app-badge">${icon(app.icon)}</span><span>${app.title}</span></button>`
  ).join('');

  function updateDock() {
    for (const button of dock.querySelectorAll('[data-dock]')) {
      const window = windows.get(button.dataset.dock);
      button.classList.toggle('is-open', Boolean(window));
      button.setAttribute('aria-pressed', String(window === current));
    }
  }

  function activate(window, focus = false) {
    current?.element.classList.remove('is-active');
    current = window;
    window.element.classList.add('is-active');
    window.element.style.zIndex = String(++zIndex);
    updateDock();
    if (focus) window.element.focus({preventScroll: true});
  }

  function apply(window) {
    const {element, bounds} = window;
    if (compact() || window.maximized) {
      element.style.inset = '0';
      element.style.width = '100%';
      element.style.height = '100%';
      return;
    }
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    if (!width || !height) return;
    bounds.width = clamp(bounds.width, Math.min(260, width), width);
    bounds.height = clamp(bounds.height, Math.min(205, height), height);
    bounds.left = clamp(bounds.left, 0, width - bounds.width);
    bounds.top = clamp(bounds.top, 0, height - bounds.height);
    Object.assign(element.style, {
      inset: `${bounds.top}px auto auto ${bounds.left}px`,
      width: `${bounds.width}px`,
      height: `${bounds.height}px`
    });
  }

  function adjust(window, original, mode, dx, dy) {
    const next = {...original};
    if (mode === 'move') {
      next.left += dx;
      next.top += dy;
    } else {
      next.width = Math.min(next.width + dx, surface.clientWidth - next.left);
      next.height = Math.min(next.height + dy, surface.clientHeight - next.top);
    }
    window.bounds = next;
    apply(window);
  }

  function bindHandle(handle, window, mode) {
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button') && mode === 'move' || compact() || window.maximized) return;
      event.preventDefault();
      activate(window);
      handle.focus({preventScroll: true});
      handle.setPointerCapture(event.pointerId);
      const origin = {...window.bounds};
      const scale = surface.getBoundingClientRect().width / surface.clientWidth || 1;
      const startX = event.clientX;
      const startY = event.clientY;
      const listeners = new AbortController();
      handle.addEventListener('pointermove', move => {
        adjust(window, origin, mode, (move.clientX - startX) / scale, (move.clientY - startY) / scale);
      }, {signal: listeners.signal});
      handle.addEventListener('lostpointercapture', () => listeners.abort(), {once: true, signal: listeners.signal});
    });
    handle.addEventListener('keydown', event => {
      if (event.target !== handle || compact() || window.maximized) return;
      const directions = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      activate(window);
      adjust(window, window.bounds, mode, direction[0] * 20, direction[1] * 20);
    });
  }

  function refresh(...ids) {
    for (const id of ids) {
      const window = windows.get(id);
      if (!window) continue;
      const scroll = window.content.scrollTop;
      const focus = document.activeElement;
      const hadFocus = window.content.contains(focus);
      window.content.innerHTML = render(id);
      window.content.scrollTop = scroll;
      if (hadFocus) {
        const replacement = [...window.content.querySelectorAll('button,input,textarea')].find(element => {
          if (focus.id) return element.id === focus.id;
          return focus.dataset.l1Action && element.dataset.l1Action === focus.dataset.l1Action
            && element.dataset.l1Value === focus.dataset.l1Value;
        });
        (replacement || window.element).focus({preventScroll: true});
      }
    }
  }

  function motionEnabled() {
    return !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.cqAnimations !== 'off';
  }

  function hide(id, close) {
    const window = windows.get(id);
    if (!window) return;
    const generation = (window.animationGeneration || 0) + 1;
    window.animationGeneration = generation;
    if (motionEnabled()) {
      window.element.animate([{opacity: 1, transform: 'scale(1)'}, {opacity: 0, transform: 'scale(.94) translateY(8px)'}],
        {duration: 125, easing: 'ease-in', fill: 'none'}).finished.then(() => {
        if (generation === window.animationGeneration) finishHide(id, window, close);
      }).catch(() => {});
    } else {
      finishHide(id, window, close);
    }
  }

  function finishHide(id, window, close) {
    window.element.hidden = true;
    if (close) {
      window.element.remove();
      windows.delete(id);
    }
    if (window === current) {
      window.element.classList.remove('is-active');
      current = null;
      const front = [...windows.values()].filter(item => !item.element.hidden)
        .sort((first, second) => Number(second.element.style.zIndex) - Number(first.element.style.zIndex))[0];
      if (front) activate(front);
    }
    updateDock();
    (dock.hidden ? dockToggle : dock.querySelector(`[data-dock="${id}"]`)).focus({preventScroll: true});
  }

  function open(id, focus = true) {
    const app = apps[id];
    if (!app) return;
    let window = windows.get(id);
    if (!window) {
      const element = document.createElement('section');
      element.className = 'lab01-window';
      element.dataset.appWindow = id;
      element.tabIndex = -1;
      element.setAttribute('aria-labelledby', `lab01-window-${id}`);
      element.innerHTML = `
        <header class="lab01-window-header" tabindex="0" aria-label="${app.title} терезесін бағыт пернелерімен жылжыту">
          <h2 id="lab01-window-${id}">${icon(app.icon)}${app.title}</h2>
          <div class="lab01-window-actions">
            <button type="button" data-window-command="minimize" aria-label="${app.title} терезесін жинау" title="Жинау">−</button>
            <button type="button" data-window-command="maximize" aria-pressed="false" aria-label="${app.title} терезесінің өлшемін ауыстыру" title="Үлкейту">□</button>
            <button type="button" data-window-command="close" aria-label="${app.title} терезесін жабу" title="Жабу">×</button>
          </div>
        </header>
        <div class="lab01-window-content"></div>
        <button type="button" class="lab01-window-resize" aria-label="${app.title} терезесінің өлшемін бағыт пернелерімен өзгерту" title="Терезе өлшемін өзгерту"></button>`;
      const shift = (windows.size % 4) * 26;
      const left = (surface.clientWidth > 530 ? 96 : surface.clientWidth > 460 ? 73 : 56) + shift / 3;
      const top = 8 + shift / 3;
      const width = Math.min(app.width, surface.clientWidth - left - 14);
      const height = Math.min(app.height, surface.clientHeight - top - 5);
      window = {element, content: element.querySelector('.lab01-window-content'), bounds: {left, top, width, height}, maximized: false};
      windows.set(id, window);
      surface.append(element);
      refresh(id);
      element.addEventListener('pointerdown', () => activate(window));
      element.addEventListener('focusin', () => {if (window !== current) activate(window);});
      bindHandle(element.querySelector('.lab01-window-header'), window, 'move');
      bindHandle(element.querySelector('.lab01-window-resize'), window, 'resize');
      element.addEventListener('click', event => {
        const control = event.target.closest('[data-window-command]');
        if (!control) return;
        const command = control.dataset.windowCommand;
        if (command === 'maximize') {
          window.maximized = !window.maximized;
          control.setAttribute('aria-pressed', String(window.maximized));
          control.title = window.maximized ? 'Қалпына келтіру' : 'Үлкейту';
          element.classList.toggle('is-maximized', window.maximized);
          apply(window);
        } else {
          hide(id, command === 'close');
        }
      });
    }
    const wasHidden = window.element.hidden || !window.animationGeneration;
    window.animationGeneration = (window.animationGeneration || 0) + 1;
    window.element.hidden = false;
    if (wasHidden && motionEnabled()) {
      window.element.animate([{opacity: .62, transform: 'scale(.97) translateY(9px)'}, {opacity: 1, transform: 'none'}],
        {duration: 190, easing: 'ease-out'});
    }
    apply(window);
    activate(window, focus);
  }

  dock.addEventListener('click', event => {
    const button = event.target.closest('[data-dock]');
    if (!button) return;
    const id = button.dataset.dock;
    if (current && windows.get(id) === current) hide(id, false);
    else open(id);
  });

  function reflow() {
    if (!surface.clientWidth || !surface.clientHeight) return;
    for (const window of windows.values()) apply(window);
  }

  new ResizeObserver(reflow).observe(surface);
  function showDesktop() {
    for (const window of windows.values()) {
      window.animationGeneration = (window.animationGeneration || 0) + 1;
      window.element.hidden = true;
      window.element.classList.remove('is-active');
    }
    current = null;
    updateDock();
  }
  return {open, refresh, reflow, showDesktop};
}
