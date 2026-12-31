let reduced = false;

export const setReducedMotion = (on) => { reduced = on; };
export const isReducedMotion = () => reduced;

/** Web Animations call that does nothing when motion is reduced. */
export function animate(el, frames, options) {
  return reduced ? null : el.animate(frames, options);
}

export const bounce = (el) => animate(
  el,
  [{ transform: 'scale(1)' }, { transform: 'scale(1.1, 1.06) translateY(-5%)' }, { transform: 'scale(1)' }],
  { duration: 320, easing: 'ease-out' },
);

export const wiggle = (el) => animate(
  el,
  [0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })),
  { duration: 420 },
);

/** From where it stood, `dx, dy` away, through the air to where it now stands. */
export function hopFrom(el, { dx, dy, height }) {
  return animate(el, [
    { offset: 0, transform: `translate(${dx}px, ${dy}px) scale(1.1, 0.86)` },
    { offset: 0.5, transform: `translate(${dx / 2}px, ${Math.min(dy, 0) - height}px) scale(0.95, 1.06)`, easing: 'ease-in' },
    { offset: 0.85, transform: 'translate(0, 0) scale(1.1, 0.88)' },
    { offset: 1, transform: 'translate(0, 0) scale(1)' },
  ], { duration: 460, easing: 'ease-out' });
}

export const dropIn = (el, delay = 0) => animate(el, [
  { transform: 'translateY(-40px) scale(0.5)', opacity: 0 },
  { offset: 0.7, transform: 'translateY(4px) scale(1.06)', opacity: 1 },
  { transform: 'none', opacity: 1 },
], { duration: 380, delay, fill: 'backwards', easing: 'ease-out' });
