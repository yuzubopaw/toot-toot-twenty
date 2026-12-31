import { gameNow } from '../timers.js';

const REPEAT_MS = 400;
/** A finger may slide this far off a button and still count as a tap on it. */
const SLIP = 16;
let swallowClicksUntil = 0;
let ignoreUntil = 0;
let heldAt = -Infinity;

/** Ignore taps for a moment, so a double tap cannot press the next screen by accident. */
export function holdTaps(ms) {
  heldAt = gameNow();
  ignoreUntil = heldAt + ms;
}

/** Test helper: forget earlier taps. */
export function resetActivateGate() {
  swallowClicksUntil = 0;
  ignoreUntil = 0;
  heldAt = -Infinity;
}

function endedOn(el, event) {
  if (event.type !== 'pointerup' || !el.getBoundingClientRect) return true;
  const box = el.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  return x >= box.left - SLIP && x <= box.right + SLIP && y >= box.top - SLIP && y <= box.bottom + SLIP;
}

/**
 * One call per tap, from pointerup (quick on iPad) or click (keyboard, assistive tech).
 * The finger must go down and up on the same button. The click that follows a pointerup is
 * dropped, even if a new button is under the finger by then.
 */
export function onActivate(el, handler) {
  let last = -Infinity;
  let down = false;
  el.addEventListener('pointerdown', () => {
    down = true;
  });
  const go = (event) => {
    if (event.button) return;
    if (event.type === 'pointerup' && !down) return;
    down = false;
    const now = gameNow();
    if (event.type === 'click' && now < swallowClicksUntil) return;
    if (now < ignoreUntil || now - last < REPEAT_MS || !endedOn(el, event)) return;
    last = now;
    if (event.type === 'pointerup') swallowClicksUntil = now + REPEAT_MS;
    handler(event);
  };
  el.addEventListener('pointerup', go);
  el.addEventListener('click', go);
}

/**
 * For a link that leaves the game: a double tap on the screen before, or the click
 * left over from another button, must not follow it.
 */
export function guardLink(link) {
  let down = false;
  link.addEventListener('pointerdown', () => {
    down = true;
  });
  link.addEventListener('click', (event) => {
    const now = gameNow();
    if (now - heldAt < REPEAT_MS || (!down && now < swallowClicksUntil)) event.preventDefault();
    down = false;
  });
}
