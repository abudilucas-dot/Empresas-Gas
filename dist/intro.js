// The entrance runs on fresh home navigation and reloads made at the top.
const root = document.documentElement;
const intro = document.querySelector('.site-intro');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let run = 0;
let leaveTimer;
let limitTimer;

function restorePage() {
  root.removeAttribute('data-opening');
  intro.setAttribute('aria-hidden', 'true');
  scrollTo({ top: 0, behavior: 'instant' });
  document.querySelectorAll('[data-intro-inert]').forEach(node => {
    node.inert = false;
    node.removeAttribute('data-intro-inert');
  });
}

function finish(immediate = false) {
  if (!root.hasAttribute('data-opening')) return;
  if (root.dataset.opening === 'leaving' && !immediate) return;
  ++run;
  clearTimeout(limitTimer);
  clearTimeout(leaveTimer);
  clearTimeout(window.introFailSafe);
  if (immediate || reduce.matches) return restorePage();
  root.dataset.opening = 'leaving';
  leaveTimer = setTimeout(restorePage, 360);
}

async function start() {
  if (reduce.matches) return;
  if (!root.hasAttribute('data-opening')) return;
  const thisRun = ++run;
  clearTimeout(leaveTimer);
  clearTimeout(limitTimer);
  root.dataset.opening = 'active';
  intro.setAttribute('aria-hidden', 'false');
  for (const node of document.querySelectorAll('body > :not(.site-intro):not(script):not(dialog)')) {
    if (node.inert) continue;
    node.inert = true;
    node.setAttribute('data-intro-inert', '');
  }
  const started = performance.now();
  // A short brand entrance, never a fabricated download percentage.
  // Only critical content is considered; video and 3D never hold the entrance.
  limitTimer = setTimeout(() => finish(), 1500);
  const photo = document.querySelector('.hero-image');
  await Promise.allSettled([document.fonts.ready, photo.decode()]);
  if (thisRun !== run) return;
  const remaining = Math.max(0, 1160 - (performance.now() - started));
  leaveTimer = setTimeout(() => { if (thisRun === run) finish(); }, remaining);
}

document.addEventListener('keydown', event => { if (event.key === 'Escape') finish(true); });
function savePosition() {
  try {
    sessionStorage.setItem('gas-reload-position', JSON.stringify({ url: location.href, y: scrollY }));
  } catch {}
}
window.addEventListener('pagehide', () => { savePosition(); finish(true); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') savePosition(); });
reduce.addEventListener('change', () => { if (reduce.matches) finish(true); });
void start();
