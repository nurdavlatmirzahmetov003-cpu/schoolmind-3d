const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const active = new Map();

function motionEnabled() {
  const {cqAnimations, cqMotion} = document.documentElement.dataset;
  return cqAnimations === 'on' && cqMotion !== 'reduce' && !reducedMotion.matches;
}

function stopWhenReduced() {
  if (motionEnabled()) return;
  for (const animation of active.values()) animation.cancel();
  active.clear();
}

reducedMotion.addEventListener('change', stopWhenReduced);
document.addEventListener('cyberquest:preferences-preview', stopWhenReduced);

export function reveal(elements, stagger = 0) {
  if (!motionEnabled()) return;
  for (const [index, element] of Array.from(elements).entries()) {
    if (!element?.animate) continue;
    active.get(element)?.cancel();
    const animation = element.animate(
      [{opacity: .78, translate: '0 7px'}, {opacity: 1, translate: '0 0'}],
      {duration: 270, easing: 'cubic-bezier(.2,.65,.3,1)', delay: Math.min(index, 5) * stagger, fill: 'backwards'}
    );
    active.set(element, animation);
    const forget = () => {
      if (active.get(element) === animation) active.delete(element);
    };
    animation.addEventListener('finish', forget, {once: true});
    animation.addEventListener('cancel', forget, {once: true});
  }
}

export function revealPage() {
  const sections = document.querySelectorAll(`
    .top-grid, .quick-grid, .content-grid,
    .lp-hero, .lp-insights, .labs-arena-hero, .labs-arena-toolbar,
    .stats-title-row, .training-stats-grid, .lb-hero-copy, .lb-aside,
    .ah-hero, .ah-overview, .settings-hero, .nexo-identity, .nexo-main, .nexo-info
  `);
  reveal(sections, 32);
}
