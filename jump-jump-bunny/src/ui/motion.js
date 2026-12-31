let reduced = false;

export const setReducedMotion = (on) => { reduced = on; };
export const isReducedMotion = () => reduced;

/** Web Animations call that does nothing when motion is reduced. */
export function animate(el, frames, options) {
  if (reduced) return null;
  return el.animate(frames, options);
}

export const bounce = (el) => animate(
  el,
  [{ transform: 'scale(1)' }, { transform: 'scale(1.16, 1.1) translateY(-4%)' }, { transform: 'scale(1)' }],
  { duration: 260, easing: 'ease-out' },
);

export const wiggle = (el) => animate(
  el,
  [0, -8, 8, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })),
  { duration: 380 },
);

const RISE = 'cubic-bezier(0.2, 0.7, 0.4, 1)';
const FALL = 'cubic-bezier(0.6, 0, 0.8, 0.4)';

/** Crouch, leap, land: heights and stretch for anything standing on the ground. */
export function leap(el, { height, duration = 620, delay = 0 }) {
  return animate(el, [
    { offset: 0, transform: 'translateY(0) scale(1)' },
    { offset: 0.16, transform: 'translateY(0) scale(1.15, 0.82)', easing: RISE },
    { offset: 0.3, transform: `translateY(${-height * 0.55}px) scale(0.9, 1.12)`, easing: RISE },
    { offset: 0.5, transform: `translateY(${-height}px) scale(1)`, easing: FALL },
    { offset: 0.76, transform: 'translateY(0) scale(0.94, 1.07)' },
    { offset: 0.86, transform: 'translateY(0) scale(1.14, 0.84)' },
    { offset: 1, transform: 'translateY(0) scale(1)' },
  ], { duration, delay });
}

// Stand, crouch, crouch, push off, fly, fly, reach down, land, settle.
const FRAME_AT = [0, 0.05, 0.11, 0.2, 0.3, 0.46, 0.64, 0.78, 0.9];

/** Play the nine drawn poses of the hop sheet. */
export function playHopFrames(el, { duration = 620, delay = 0 }) {
  return animate(el, [
    ...FRAME_AT.map((offset, i) => ({ offset, backgroundPosition: `${i * 12.5}% 0`, easing: 'step-end' })),
    { offset: 1, backgroundPosition: '0% 0' },
  ], { duration, delay });
}
