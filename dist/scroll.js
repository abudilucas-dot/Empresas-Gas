// Wheel inertia uses the document's real scroll position; touch stays native.
const root = document.documentElement;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let scroller;
let loading = false;
const enabled = () => finePointer.matches && !reducedMotion.matches;
const reset = () => scroller?.reset();

function syncLock() {
  if (!scroller) return;
  if (root.hasAttribute('data-opening') || document.querySelector('dialog[open]')) scroller.stop();
  else scroller.start();
}

async function syncMode() {
  if (!enabled()) {
    scroller?.destroy();
    scroller = undefined;
    return;
  }
  if (scroller || loading) return;
  loading = true;
  try {
    const { default: Lenis } = await import('./assets/lenis.mjs');
    if (!enabled()) return;
    scroller = new Lenis({
      autoRaf: true,
      lerp: .12,
      wheelMultiplier: .9,
      smoothWheel: true,
      syncTouch: false,
      allowNestedScroll: true,
      prevent: node => Boolean(node.closest('[data-viewer], dialog')),
      virtualScroll: ({ event }) => !event.shiftKey && !event.metaKey,
    });
    syncLock();
  } catch {
    // Native scrolling remains available if the enhancement cannot load.
  } finally {
    loading = false;
  }
}

// Native navigation, keyboard, scrollbar dragging and focused controls take over
// immediately instead of competing with a previous wheel gesture.
window.addEventListener('pointerdown', reset, { capture: true, passive: true });
window.addEventListener('keydown', reset, { capture: true });
window.addEventListener('hashchange', reset);
window.addEventListener('popstate', reset);
window.addEventListener('pagehide', reset);
window.addEventListener('pageshow', () => { reset(); syncLock(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
window.addEventListener('wheel', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest?.('[data-viewer], dialog')) reset();
}, { capture: true, passive: true });

const locks = new MutationObserver(syncLock);
locks.observe(root, { attributes: true, attributeFilter: ['data-opening'] });
document.querySelectorAll('dialog').forEach(dialog => locks.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
finePointer.addEventListener('change', syncMode);
reducedMotion.addEventListener('change', syncMode);
void syncMode();
