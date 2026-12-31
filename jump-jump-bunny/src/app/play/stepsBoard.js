import { stepsLayout } from '../layout.js';
import { el, setRect } from '../../ui/dom.js';
import { bounce } from '../../ui/motion.js';
import { countGap } from './counting.js';

/** Smallest to biggest: each number goes on the next step and the bunny climbs. */
export function stepsBoard(problem, env) {
  const { hero, sound, clock } = env;
  const board = el('div', 'board');
  const steps = problem.sequence.map((_, i) => {
    const step = el('div', `step step-${i + 1}`);
    step.appendChild(el('b'));
    board.appendChild(step);
    return step;
  });
  let layout = null;
  let climbed = 0;

  const spot = (n) => {
    if (n === 0) return env.toScreen(layout.start);
    const { x, y, w } = layout.steps[n - 1];
    return env.toScreen({ x: x + w / 2, y: y + 6 });
  };

  function write(i, text) {
    steps[i].firstElementChild.textContent = text;
    steps[i].classList.toggle('is-filled', text !== '');
  }

  function climb(n) {
    climbed = n;
    write(n - 1, problem.sequence[n - 1]);
    bounce(steps[n - 1].firstElementChild);
    hero.hop(spot(n));
    sound.play('hop');
  }

  return {
    el: board,
    layout(W, H) {
      layout = stepsLayout(W, H);
      layout.steps.forEach((rect, i) => {
        setRect(steps[i], rect);
        steps[i].style.setProperty('--num', `${Math.min(rect.w * 0.52, layout.steps[0].h * 0.62)}px`);
      });
      hero.setup(spot(climbed), layout.hero);
    },
    step: () => climb(1),
    /** Each number shows on its step in turn, then goes away again. */
    async demo() {
      for (let i = 0; i < steps.length; i += 1) {
        const n = problem.sequence[i];
        write(i, n);
        steps[i].classList.add('is-ghost');
        env.glow(n, true);
        sound.play('step');
        sound.sayNumber(n);
        await clock.wait(countGap(n) + 150);
        env.glow(n, false);
      }
      steps.forEach((step, i) => {
        step.classList.remove('is-ghost');
        if (i >= climbed) write(i, '');
      });
    },
    async win() {
      climb(2);
      await clock.wait(620);
      climb(3);
      await clock.wait(560);
      hero.cheer(true);
      hero.jump();
    },
  };
}
