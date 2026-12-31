import { bunniesLayout } from '../layout.js';
import { BUNNIES, bunnyFigure, leapFigure } from '../../ui/Bunny.js';
import { el, image, setRect } from '../../ui/dom.js';
import { makeCounter } from './counting.js';

/** How many bunnies? */
export function meadowBoard(problem, env) {
  const board = el('div', 'board');
  const slots = Array.from({ length: problem.n > 5 ? 10 : problem.n }, (_, i) => {
    const slot = el('div', 'meadow-slot');
    const here = i < problem.n;
    if (here) slot.appendChild(bunnyFigure(BUNNIES[i % BUNNIES.length]));
    slot.appendChild(image(here ? 'pad-flower' : 'pad-lily', 'pad-art'));
    if (here) {
      slot.classList.add('is-countable');
      slot.dataset.countable = 1;
    }
    board.appendChild(slot);
    return slot;
  });
  const bunnies = slots.slice(0, problem.n);
  const counter = makeCounter(bunnies.map((node) => ({ node, worth: 1 })), env);
  counter.enable(env.isLocked);
  let height = 0;

  return {
    el: board,
    layout(W, H) {
      bunniesLayout(W, H, problem.n, problem.level).forEach((rect, i) => {
        setRect(slots[i], rect);
        height = rect.h;
      });
    },
    demo: counter.countAll,
    win() {
      bunnies.forEach((slot, i) => {
        const delay = i * 70;
        // High, but with the ears still on the screen.
        const room = env.point(slot, 0, 0).y + height * 0.05;
        leapFigure(slot.firstElementChild, { height: Math.min(height * 0.4, room), delay });
        env.fx.land(env.point(slot, 0.5, 0.86), height * 0.5, delay + 470);
      });
    },
  };
}
