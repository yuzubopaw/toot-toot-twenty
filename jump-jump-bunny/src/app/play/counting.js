import { bounce } from '../../ui/motion.js';
import { el } from '../../ui/dom.js';
import { onActivate } from '../input/pointer.js';

/** Time to say a number before the next one. */
export function countGap(n) {
  if (n <= 12) return 620;
  return n <= 20 || n % 10 === 0 ? 860 : 1080;
}

/** Show a number on a thing that has been counted. */
export function badge(item, text) {
  let tag = item.querySelector('.count-badge');
  if (!tag) {
    tag = el('span', 'count-badge');
    item.appendChild(tag);
  }
  tag.textContent = text;
}

export function clearBadges(items) {
  for (const item of items) item.querySelector('.count-badge')?.remove();
}

/**
 * Things the child may tap to count; never required. `worth` is 1, or 10 for a
 * basket. Each new thing adds on; a counted one says its number again.
 */
export function makeCounter(items, { sound, clock }) {
  let total = 0;

  function mark({ node, worth }) {
    total += worth;
    badge(node, total);
    bounce(node.firstElementChild);
    sound.play(worth === 10 ? 'bundle' : 'count', { n: worth === 10 ? total / 10 : total });
    return total;
  }

  function reset() {
    total = 0;
    clearBadges(items.map((item) => item.node));
  }

  return {
    reset,
    enable(isLocked) {
      for (const item of items) {
        onActivate(item.node, () => {
          if (isLocked()) return;
          const known = item.node.querySelector('.count-badge');
          if (known) bounce(item.node.firstElementChild);
          sound.sayNumber(known ? Number(known.textContent) : mark(item));
        });
      }
    },
    /** The game counts everything aloud. */
    async countAll() {
      reset();
      for (const item of items) {
        const n = mark(item);
        sound.sayNumber(n);
        await clock.wait(countGap(n));
      }
    },
  };
}
