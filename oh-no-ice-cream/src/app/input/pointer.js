const SAME_EL_MS = 400;
const GHOST_CLICK_MS = 400;
const NEW_SCREEN_MS = 350;
let swallowClicksUntil = 0;
let ignoreUntil = 0;

/** After a screen change, so a double tap does not press what appears under the finger. */
export function ignoreTapsBriefly() {
  ignoreUntil = Date.now() + NEW_SCREEN_MS;
}

/** Fire once for pointerup or click so iPad and desktop both work. */
export function onActivate(el, handler) {
  let last = 0;
  const go = (event) => {
    if (event.button) return;
    const now = Date.now();
    if (event.type === 'click' && now < swallowClicksUntil) return;
    if (now < ignoreUntil || now - last < SAME_EL_MS) return;
    last = now;
    if (event.type === 'pointerup') swallowClicksUntil = now + GHOST_CLICK_MS;
    handler();
  };
  el.addEventListener('pointerup', go);
  el.addEventListener('click', go);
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
