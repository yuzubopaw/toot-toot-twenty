import { gameNow } from '../scope.js';

const SAME_EL_MS = 400;
const GHOST_CLICK_MS = 400;
const NEW_SCREEN_MS = 350;
let swallowClicksUntil = 0;
let ignoreUntil = 0;

/** After a screen change, so a double tap does not press what appears under the finger. */
export function ignoreTapsBriefly() {
  ignoreUntil = gameNow() + NEW_SCREEN_MS;
}

/** Fire once for pointerup or click so iPad and desktop both work. */
export function onActivate(el, handler) {
  let last = 0;
  const go = (event) => {
    if (event.button) return;
    const now = gameNow();
    if (event.type === 'click' && now < swallowClicksUntil) return;
    if (now < ignoreUntil || now - last < SAME_EL_MS) return;
    last = now;
    if (event.type === 'pointerup') swallowClicksUntil = now + GHOST_CLICK_MS;
    handler();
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
    if (now < ignoreUntil || (!down && now < swallowClicksUntil)) event.preventDefault();
    down = false;
  });
}

/** Calls `onFire` after the finger stays down for `ms`. */
export function onHold(el, ms, onFire) {
  let timer = 0;
  const up = () => {
    clearTimeout(timer);
    el.classList.remove('is-holding');
  };
  el.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    el.classList.add('is-holding');
    timer = setTimeout(() => {
      up();
      onFire();
    }, ms);
  });
  for (const name of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(name, up);
}
