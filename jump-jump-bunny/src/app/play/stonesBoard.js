import { stonesLayout } from '../layout.js';
import { el, image, setRect } from '../../ui/dom.js';
import { bounce } from '../../ui/motion.js';
import { countGap } from './counting.js';

/** What comes next, or first? The bunny hops onto the empty stone. */
export function stonesBoard(problem, env) {
  const { hero, sound, clock } = env;
  const board = el('div', 'board');
  const pond = el('div', 'pond');
  const stones = problem.stones.map((n, i) => {
    const stone = el('div', 'stone');
    const face = el('span', 'stone-face');
    const text = el('b');
    face.append(image('stone-sun'), text);
    stone.appendChild(face);
    text.textContent = i === problem.hidden ? '?' : n;
    stone.classList.toggle('is-mystery', i === problem.hidden);
    return stone;
  });
  board.append(pond, ...stones);
  const home = problem.hidden === 0 ? 1 : problem.hidden - 1;
  let layout = null;
  let at = home;

  const spot = (i) => env.toScreen(layout.feet[i]);

  function show(i, on) {
    stones[i].classList.toggle('is-mystery', !on);
    stones[i].querySelector('b').textContent = on ? problem.stones[i] : '?';
  }

  return {
    el: board,
    layout(W, H) {
      layout = stonesLayout(W, H, stones.length);
      layout.stones.forEach((rect, i) => {
        setRect(stones[i], rect);
        stones[i].style.setProperty('--num', `${rect.h * 0.58}px`);
      });
      const first = layout.stones[0];
      const last = layout.stones[stones.length - 1];
      const deep = first.h * 0.3;
      setRect(pond, {
        x: -6,
        y: last.y + (layout.stairs ? 0 : deep),
        w: W + 12,
        h: first.y + first.h * (layout.stairs ? 1.08 : 0.86) - last.y,
      });
      hero.setup(spot(at), layout.hero);
      hero.face(problem.hidden === 0);
    },
    /** The bunny walks the whole row while the game says the numbers. */
    async demo() {
      for (let i = 0; i < stones.length; i += 1) {
        const n = problem.stones[i];
        if (at !== i) hero.hop(spot(i));
        at = i;
        sound.play('hop');
        sound.sayNumber(n);
        if (i === problem.hidden) show(i, true);
        bounce(stones[i].firstElementChild);
        await clock.wait(countGap(n));
      }
      show(problem.hidden, false);
      if (at !== home) hero.hop(spot(home));
      at = home;
      hero.face(problem.hidden === 0);
      await clock.wait(500);
    },
    win() {
      at = problem.hidden;
      hero.hop(spot(at));
      sound.play('hop');
      show(at, true);
      stones[at].classList.add('is-found');
      hero.jump({ delay: 700 });
    },
  };
}
