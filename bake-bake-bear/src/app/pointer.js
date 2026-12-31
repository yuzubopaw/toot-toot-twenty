const SAME_EL_MS = 350;
const GHOST_CLICK_MS = 400;
let swallowClicksUntil = 0;

/** Fires once for a tap, a mouse click or a key press, on iPad and desktop. */
export function onActivate(el, handler) {
  let last = 0;
  const go = (event) => {
    if (event.button != null && event.button !== 0) return;
    const now = Date.now();
    if (event.type === 'click' && now < swallowClicksUntil) return;
    if (now - last < SAME_EL_MS) return;
    last = now;
    if (event.type === 'pointerup') swallowClicksUntil = now + GHOST_CLICK_MS;
    handler(event);
  };
  el.addEventListener('pointerup', go);
  el.addEventListener('click', go);
}

/** Fires when `el` is held for `ms`, by finger or by a held key. */
export function onHold(el, ms, clock, onFire) {
  let cancel = null;
  const down = (event) => {
    if (cancel || (event.button != null && event.button !== 0)) return;
    if (event.type === 'keydown' && event.key !== ' ' && event.key !== 'Enter') return;
    el.classList.add('is-holding');
    cancel = clock.later(() => {
      up();
      onFire();
    }, ms);
  };
  const up = () => {
    cancel?.();
    cancel = null;
    el.classList.remove('is-holding');
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('keydown', down);
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) el.addEventListener(type, up);
}
