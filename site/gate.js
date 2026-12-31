/**
 * The picture chooser's script: a short press before leaving for a game, and
 * the Test Bridge the gates read (`.workflow/contracts/web_test_bridge.js`).
 * It imports nothing, so it runs as copied into `dist/`.
 */

/** Long enough to see the card go down, short enough to feel immediate. */
const LEAVE_MS = 180;

const cards = [...document.querySelectorAll('a[data-hit-role="card"]')];
const gameOf = (card) => card.getAttribute('data-hit-id').replace('card-', '');

const params = new window.URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10);

const sfx = [];
let skippedMs = 0;
let leaving = null;

function stay() {
  clearTimeout(leaving?.timer);
  leaving?.card.classList.remove('is-picked');
  leaving = null;
}

function choose(event, card) {
  // A grown-up opening a new tab or window keeps the browser's own behaviour.
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (leaving) return;
  card.classList.add('is-picked');
  // The chooser makes no sound, so the cue is logged as silent.
  sfx.push({ t: Math.round(window.performance.now() + skippedMs), name: `card-${gameOf(card)}`, silent: true });
  leaving = { card, timer: setTimeout(() => window.location.assign(card.href), LEAVE_MS) };
}

for (const card of cards) card.addEventListener('click', (event) => choose(event, card));

// Coming back with the browser's Back button can restore this page as it was left.
window.addEventListener('pageshow', stay);

function hitmap() {
  return [...document.querySelectorAll('[data-hit-role]')].map((el) => {
    const style = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const role = el.getAttribute('data-hit-role');
    const visible =
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      Number(style.opacity) > 0.02 &&
      rect.width > 0.5 &&
      rect.height > 0.5;
    return {
      id: el.getAttribute('data-hit-id'),
      role,
      x: Math.round(rect.x * 10) / 10,
      y: Math.round(rect.y * 10) / 10,
      w: Math.round(rect.width * 10) / 10,
      h: Math.round(rect.height * 10) / 10,
      visible,
      tappable: visible && role === 'card' && style.pointerEvents !== 'none',
      z: Number.parseInt(style.zIndex, 10) || 0,
      painted: true,
    };
  });
}

Object.defineProperty(window, '__GAME_STATE__', {
  configurable: true,
  get: () => ({
    engine: 'web-dom',
    screen: 'chooser',
    level: 1,
    mode: 'chooser',
    round: 0,
    phase: 'acting',
    seed: Number.isNaN(seed) ? null : seed,
    inputLocked: leaving !== null,
    lockReason: leaving ? 'leaving' : '',
    problem: { cards: cards.map(gameOf) },
    equationText: null,
    picturedCount: null,
    logicalCount: null,
    answer: null,
    choices: cards.map(gameOf),
    spoken: [],
    sfx: [...sfx],
    saveKey: '',
  }),
});
window.__GAME_HITMAP__ = hitmap;
// Nothing here runs on a game clock; this only moves the log's time on.
window.__GAME_FF__ = (ms = 0) => {
  skippedMs += Math.max(0, Number(ms) || 0);
  return true;
};
