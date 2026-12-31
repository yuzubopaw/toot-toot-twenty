import { carrotsLayout } from '../layout.js';
import { el } from '../../ui/dom.js';
import { leap } from '../../ui/motion.js';
import { amountPicture } from './amount.js';
import { makeCounter } from './counting.js';

/** How many carrots? Baskets of ten, and ones in a tray. */
export function basketsBoard(problem, env) {
  const { hero } = env;
  const board = el('div', 'board');
  const picture = amountPicture(board, problem.n);
  const counter = makeCounter(picture.items, env);
  for (const { node } of picture.items) node.classList.add('is-countable');
  counter.enable(env.isLocked);

  return {
    el: board,
    layout(W, H) {
      const rects = carrotsLayout(W, H, problem.n);
      picture.layout(rects);
      hero.setup(env.toScreen(rects.feet), rects.hero);
    },
    demo: counter.countAll,
    win() {
      picture.items.forEach(({ node }, i) => leap(node.firstElementChild, { height: 16, duration: 480, delay: i * 45 }));
      hero.cheer(true);
      hero.jump();
      hero.jump({ delay: 720 });
    },
  };
}
