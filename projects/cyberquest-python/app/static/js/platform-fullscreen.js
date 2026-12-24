const root = document.documentElement;
const main = document.querySelector('#main');
const toggle = document.querySelector('#platform-fullscreen');
const desktop = matchMedia('(min-width: 960px)');

if (toggle && main && !main.querySelector('#lab-detail-page')) {
  const minimumScale = 0.72;
  let compact = false;
  const mode = () => document.fullscreenElement === root || compact;
  const canFit = () => desktop.matches && root.dataset.cqScaled !== 'true' &&
    !main.querySelector('#learning-lesson-page');
  let changing = false;
  let frame = 0;
  let wasActive = false;
  let previousScroll = 0;
  let fittedSize = '';
  const size = () => {
    const box = main.getBoundingClientRect();
    return `${box.width}:${box.height}:${root.scrollHeight}`;
  };
  const observer = new ResizeObserver(() => {
    if (size() !== fittedSize) queueFit();
  });

  function fit() {
    main.style.removeProperty('--platform-fit');
    if (!mode() || !canFit()) {
      fittedSize = size();
      return;
    }
    let scale = 1;
    for (let attempt = 0; attempt < 6; attempt++) {
      const height = root.scrollHeight;
      if (height <= innerHeight || scale <= minimumScale) break;
      const estimate = Math.floor(scale * innerHeight / height * 1000) / 1000;
      scale = Math.max(minimumScale, Math.min(scale - 0.015, estimate));
      main.style.setProperty('--platform-fit', String(scale));
    }
    fittedSize = size();
  }

  function queueFit() {
    if (!mode() || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      fit();
    });
  }

  function updateMode() {
    const active = mode();
    let label = 'Толық экран';
    if (compact) label = 'Экранға сыйдыру режимінен шығу';
    else if (active) label = 'Толық экраннан шығу';
    root.classList.toggle('platform-fullscreen', active);
    toggle.setAttribute('aria-pressed', String(active));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    if (active && !wasActive) {
      window.scrollTo({top: 0, behavior: 'instant'});
      observer.observe(main);
    }
    if (!active && wasActive) {
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      main.style.removeProperty('--platform-fit');
      window.scrollTo({top: previousScroll, behavior: 'instant'});
    }
    wasActive = active;
    queueFit();
  }

  async function switchMode() {
    if (changing) return;
    changing = true;
    try {
      if (document.fullscreenElement === root) {
        await document.exitFullscreen();
      } else if (compact) {
        compact = false;
      } else {
        previousScroll = window.scrollY;
        try {
          if (!document.fullscreenEnabled || !root.requestFullscreen) throw new Error();
          await root.requestFullscreen();
        } catch {
          compact = canFit();
          const status = document.querySelector('#platform-fullscreen-status');
          status.textContent = compact
            ? 'Көрініс экранға бейімделді. Браузер панелі көрініп тұр.'
            : 'Бұл браузер толық экран режимін қолдамады.';
          status.classList.remove('cq-sr-only');
          window.setTimeout(() => status.classList.add('cq-sr-only'), 3300);
        }
      }
    } finally {
      changing = false;
      updateMode();
    }
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => void switchMode());
  document.addEventListener('fullscreenchange', updateMode);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && compact && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      void switchMode();
    }
  });
  window.addEventListener('resize', queueFit, {passive: true});
  document.fonts?.ready.then(queueFit);
}

