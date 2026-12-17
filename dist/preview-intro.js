// Presentation experiment: this file is intentionally absent from production.
const root = document.documentElement;
const intro = document.querySelector('.site-intro');
const skip = intro.querySelector('button');
const replay = document.querySelector('[data-replay-intro]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let run = 0;
let leaveTimer;
let limitTimer;
let returnFocus;

function restorePage() {
  root.removeAttribute('data-opening');
  intro.setAttribute('aria-hidden', 'true');
  document.querySelectorAll('[data-intro-inert]').forEach(node => {
    node.inert = false;
    node.removeAttribute('data-intro-inert');
  });
  if (intro.contains(document.activeElement)) {
    (returnFocus || document.querySelector('.hero-actions a')).focus({ preventScroll: true });
  }
}

function finish(immediate = false) {
  if (!root.hasAttribute('data-opening')) return;
  ++run;
  clearTimeout(limitTimer);
  clearTimeout(leaveTimer);
  clearTimeout(window.introFailSafe);
  if (immediate || reduce.matches) return restorePage();
  root.dataset.opening = 'leaving';
  leaveTimer = setTimeout(restorePage, 480);
}

async function start(replaying = false) {
  if (reduce.matches) return;
  if (!replaying && !root.hasAttribute('data-opening')) return;
  const thisRun = ++run;
  clearTimeout(leaveTimer);
  clearTimeout(limitTimer);
  returnFocus = replaying ? replay : null;
  root.dataset.opening = 'active';
  intro.setAttribute('aria-hidden', 'false');
  for (const node of document.querySelectorAll('body > :not(.site-intro):not(script):not(dialog)')) {
    if (node.inert) continue;
    node.inert = true;
    node.setAttribute('data-intro-inert', '');
  }
  try { sessionStorage.setItem('gas-intro-seen', '1'); } catch {}
  if (replaying) skip.focus({ preventScroll: true });
  const started = performance.now();
  // A short brand entrance, never a fabricated download percentage.
  // Only critical content is considered; video and 3D never hold the entrance.
  limitTimer = setTimeout(() => finish(), 1500);
  const photo = document.querySelector('.hero-image');
  await Promise.allSettled([document.fonts.ready, photo.decode()]);
  if (thisRun !== run) return;
  const remaining = Math.max(0, 850 - (performance.now() - started));
  leaveTimer = setTimeout(() => { if (thisRun === run) finish(); }, remaining);
}

skip.addEventListener('click', () => finish(true));
document.addEventListener('keydown', event => { if (event.key === 'Escape') finish(true); });
window.addEventListener('pagehide', () => finish(true));
reduce.addEventListener('change', () => {
  replay.hidden = reduce.matches;
  if (reduce.matches) finish(true);
});
replay.hidden = reduce.matches;
replay.addEventListener('click', () => void start(true));
void start();
