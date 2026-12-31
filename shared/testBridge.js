/**
 * Test Bridge: lets the gates and playtesters read a game's state, tap targets
 * and sound log, and start it at a chosen point. Follows the contract in
 * `.workflow/contracts/web_test_bridge.js`.
 */

function numberParam(params, name) {
  const raw = params.get(name);
  if (raw === null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** `?fact=3x2` gives `[3, 2]`. Anything missing or broken is null. */
export function parseGameTestParams(search = globalThis.location?.search || '') {
  const params = new globalThis.URLSearchParams(search);
  const fact = /^(\d+)x(\d+)$/i.exec(params.get('fact') || '');
  return {
    seed: numberParam(params, 'seed'),
    level: numberParam(params, 'level'),
    mode: params.get('mode') || null,
    fact: fact ? [Number(fact[1]), Number(fact[2])] : null,
    state: params.get('state') || null,
    save: params.get('save') || null,
    speed: Math.max(0.1, numberParam(params, 'speed') ?? 1),
    motion: params.get('motion') !== '0',
    mute: params.get('mute') === '1',
  };
}

export function createMulberry32(seed = 1) {
  let a = (Number(seed) || 1) >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stands in for `localStorage` with `?save=fresh`: a new game that forgets
 * itself, while the child's real save is neither read nor written.
 */
export function createEphemeralStorage(initial = {}) {
  const items = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    get length() {
      return items.size;
    },
    key: (i) => [...items.keys()][i] ?? null,
    getItem: (k) => items.get(String(k)) ?? null,
    setItem(k, v) {
      items.set(String(k), String(v));
    },
    removeItem(k) {
      items.delete(String(k));
    },
    clear: () => items.clear(),
  };
}

const NOT_TAPPABLE = new Set(['scenery_block', 'math_picture', 'prompt', 'badge', 'decor']);
const TARGETS = 'a[href][data-hit-role], button, [role="button"], [data-hit-role]';
const round1 = (n) => Math.round(n * 10) / 10;

/** Every control and marked picture on the page, with its box in CSS pixels. */
export function collectDomHitmap(root = document, extraBoxes = []) {
  const items = [...extraBoxes];
  let unnamed = 0;
  for (const el of root.querySelectorAll(TARGETS)) {
    const style = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const isControl = el.matches('a[href], button, [role="button"]');
    const role = el.getAttribute('data-hit-role') || 'chrome';
    const visible =
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      Number(style.opacity) > 0.02 &&
      rect.width > 0.5 &&
      rect.height > 0.5;
    const tappable =
      visible &&
      style.pointerEvents !== 'none' &&
      !el.disabled &&
      // Behind an open dialog.
      !el.closest('[inert]') &&
      (isControl || !NOT_TAPPABLE.has(role));
    let id = el.id || el.getAttribute('data-hit-id');
    if (!id) {
      id = `${role}-${unnamed}`;
      unnamed += 1;
    }
    items.push({
      id,
      role,
      x: round1(rect.x),
      y: round1(rect.y),
      w: round1(rect.width),
      h: round1(rect.height),
      visible,
      tappable,
      z: Number.parseInt(style.zIndex, 10) || 0,
      painted: true,
    });
  }
  return items;
}

/**
 * Publish the bridge on `window`. `shared/sound.js` finds it there and logs
 * every cue, so games pass only their own state and clock.
 */
export function installWebTestBridge({
  engine = 'web-dom',
  getState,
  getHitmap = () => collectDomHitmap(document),
  fastForward = () => {},
  jumpToCheckpoint = () => false,
} = {}) {
  const events = { spoken: [], sfx: [] };
  let skippedMs = 0;
  const now = () => Math.round(globalThis.performance.now() + skippedMs);
  // Silent cues are kept, marked, so a test can see that a muted tap was noticed.
  const mark = (muted) => (muted ? { muted: true } : {});

  const api = {
    recordSpoken(text, { muted = false } = {}) {
      events.spoken.push({ t: now(), text: String(text), ...mark(muted) });
    },
    recordSfx(name, { muted = false } = {}) {
      events.sfx.push({ t: now(), name: String(name), ...mark(muted) });
    },
    clearEvents() {
      events.spoken.length = 0;
      events.sfx.length = 0;
    },
  };

  Object.defineProperty(window, '__GAME_STATE__', {
    configurable: true,
    get: () => ({
      engine,
      screen: 'unknown',
      level: 1,
      mode: 'default',
      round: 0,
      phase: 'acting',
      seed: null,
      inputLocked: false,
      lockReason: '',
      problem: null,
      equationText: null,
      picturedCount: null,
      logicalCount: null,
      answer: null,
      choices: [],
      saveKey: '',
      ...getState?.(),
      spoken: [...events.spoken],
      sfx: [...events.sfx],
    }),
  });
  window.__GAME_HITMAP__ = () => getHitmap();
  window.__GAME_FF__ = (ms = 0) => {
    const step = Math.max(0, Number(ms) || 0);
    skippedMs += step;
    return fastForward(step);
  };
  window.__GAME_JUMP__ = (checkpoint) => jumpToCheckpoint(checkpoint);
  window.__GAME_TEST_BRIDGE__ = api;
  return api;
}
