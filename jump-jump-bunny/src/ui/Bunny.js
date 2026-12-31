import { image, el } from './dom.js';
import { animate, leap, playHopFrames } from './motion.js';

export const BUNNIES = Object.freeze(['hero', 'friend-cocoa', 'friend-peach', 'friend-lavender']);

/**
 * A bunny standing at the bottom of its box. The hero uses the drawn hop
 * sheet, the friends one picture. CSS keeps the box 280:380.
 */
export function bunnyFigure(kind = 'hero') {
  const figure = el('span', `bunny bunny-${kind}`);
  figure.appendChild(kind === 'hero' ? el('span', 'hop-sheet') : image(kind));
  return figure;
}

/** One leap on the spot (or repeated by the caller). */
export function leapFigure(figure, { height, duration = 620, delay = 0 }) {
  leap(figure, { height, duration, delay });
  const sheet = figure.querySelector('.hop-sheet');
  if (sheet) playHopFrames(sheet, { duration, delay });
}

const FEET = 354 / 380;
const STANDING = 324 / 380;

/**
 * The hero as an actor on a layer that covers the screen. Points are where the
 * feet stand. The final place is always set at once; only the picture travels.
 */
export function createHero(layer, fx) {
  const actor = el('div', 'hero');
  const shadow = el('span', 'hero-shadow');
  const facing = el('span', 'hero-facing');
  const figure = bunnyFigure('hero');
  const cheer = image('bunny-cheer', 'hero-cheer');
  figure.appendChild(cheer);
  facing.appendChild(figure);
  actor.append(shadow, facing);
  layer.appendChild(actor);
  let at = { x: 0, y: 0 };
  let tall = 100;

  const move = ({ x, y }) => `translate(${x}px, ${y}px)`;

  /** How high the bunny can leap before its ears leave the screen. */
  const headroom = (feetY) => Math.max(14, feetY - tall - 6);

  function place(point) {
    at = point;
    actor.style.transform = move(point);
  }

  return {
    /** `height` of the standing bunny in px. */
    setup(point, height) {
      // A hop still running would head for the old place.
      for (const running of actor.getAnimations({ subtree: true })) running.cancel();
      tall = height;
      const box = height / STANDING;
      actor.style.setProperty('--hero-h', `${box}px`);
      actor.style.setProperty('--hero-up', `${-box * FEET}px`);
      place(point);
    },
    face(left) {
      facing.classList.toggle('is-left', left);
    },
    cheer(on) {
      actor.classList.toggle('is-cheering', on);
    },
    /** A real hop to a new point: crouch, arc through the air, landing puff. */
    hop(to, { duration = 520, turn = true } = {}) {
      const from = at;
      if (turn) facing.classList.toggle('is-left', to.x < from.x - 8);
      const far = Math.hypot(to.x - from.x, to.y - from.y);
      const height = Math.min(tall * 0.8, 40 + far * 0.2, headroom(Math.min(from.y, to.y)));
      fx.dust(from, tall);
      place(to);
      animate(actor, [
        { offset: 0, transform: move(from) },
        { offset: 0.16, transform: move(from) },
        { offset: 0.78, transform: move(to) },
        { offset: 1, transform: move(to) },
      ], { duration });
      leapFigure(figure, { height, duration });
      animate(shadow, [
        { offset: 0.16, transform: 'scale(1)', opacity: 1 },
        { offset: 0.46, transform: 'scale(0.55)', opacity: 0.5 },
        { offset: 0.78, transform: 'scale(1)', opacity: 1 },
      ], { duration });
      fx.land(to, tall, duration * 0.78);
    },
    /** Leap on the spot for joy. */
    jump({ delay = 0 } = {}) {
      leapFigure(figure, { height: Math.min(tall * 0.6, headroom(at.y)), duration: 620, delay });
      fx.land(at, tall, delay + 480);
    },
    /** Hop through a doorway: shrink and fade inside. */
    enter(door) {
      this.hop(door, { duration: 620 });
      actor.classList.add('is-inside');
    },
    leaveDoor() {
      actor.classList.remove('is-inside');
    },
  };
}
