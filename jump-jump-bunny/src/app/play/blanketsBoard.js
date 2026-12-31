import { blanketsLayout } from '../layout.js';
import { button, el, setRect } from '../../ui/dom.js';
import { bounce } from '../../ui/motion.js';
import { amountPicture } from './amount.js';
import { badge, countGap } from './counting.js';

const SIDES = ['left', 'right'];

/** Which blanket has more? The blankets are the buttons. */
export function blanketsBoard(problem, env) {
  const { hero, sound, clock } = env;
  const board = el('div', 'board');
  const loose = Math.max(problem.a, problem.b) <= 10;
  const blankets = SIDES.map((side, i) => {
    const n = [problem.a, problem.b][i];
    const node = button(`blanket blanket-${side}`, `${n} carrots`, '', () => env.answer(side));
    node.dataset.answer = side;
    // Loose carrots are for counting, so their number shows only at the end.
    const tag = loose ? null : el('b', 'blanket-tag', String(n));
    if (tag) node.appendChild(tag);
    board.appendChild(node);
    return { node, tag, n, picture: amountPicture(node, n, { loose }) };
  });
  let rects = [];

  const pairUp = (kind, i) => {
    const both = blankets.map(({ picture }) => picture[kind][i]);
    for (const node of both) {
      if (!node) continue;
      node.classList.add(both[0] && both[1] ? 'is-paired' : 'is-extra');
      bounce(node.firstElementChild);
    }
  };

  return {
    el: board,
    layout(W, H) {
      rects = blanketsLayout(W, H, problem.a, problem.b);
      blankets.forEach(({ node, tag, picture }, i) => {
        setRect(node, rects[i].rect);
        if (tag) {
          setRect(tag, rects[i].tag);
          node.style.setProperty('--num', `${Math.min(rects[i].tag.h * 0.82, rects[i].tag.w * 0.52)}px`);
        }
        picture.layout(rects[i]);
      });
      const spot = env.barSpot();
      hero.setup(spot.feet, spot.height);
    },
    targets: () => ({ left: blankets[0].node, right: blankets[1].node }),
    /** Pair things up, one from each side; what is left over glows. */
    async demo() {
      const count = (kind) => Math.max(...blankets.map(({ picture }) => picture[kind].length));
      for (const { picture } of blankets) for (const { node } of picture.items) node.classList.remove('is-paired', 'is-extra');
      for (let i = 0; i < count('baskets'); i += 1) {
        pairUp('baskets', i);
        sound.play('bundle');
        sound.sayNumber((i + 1) * 10);
        await clock.wait(countGap((i + 1) * 10));
      }
      // With a whole basket left over the ones do not matter.
      if (blankets[0].picture.baskets.length !== blankets[1].picture.baskets.length) return;
      for (let i = 0; i < count('carrots'); i += 1) {
        pairUp('carrots', i);
        sound.play('count', { n: i + 1 });
        sound.sayNumber(i + 1);
        await clock.wait(countGap(i + 1));
      }
    },
    win() {
      if (loose) for (const { picture, n } of blankets) badge(picture.carrots[n - 1], n);
      const winners = problem.answer === 'same' ? [0, 1] : [SIDES.indexOf(problem.answer)];
      for (const i of winners) {
        const { node, picture } = blankets[i];
        node.classList.add('is-winner');
        for (const { node: item } of picture.items) bounce(item.firstElementChild);
      }
      hero.cheer(true);
      if (winners.length === 1) {
        const { x, y, w, h } = rects[winners[0]].rect;
        hero.hop(env.toScreen({ x: x + w * 0.5, y: y + h }), { duration: 700 });
        hero.jump({ delay: 760 });
      } else {
        hero.jump();
        hero.jump({ delay: 720 });
      }
    },
  };
}
