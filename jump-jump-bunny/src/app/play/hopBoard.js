import { hopLayout } from '../layout.js';
import { enterBurrow, hopTo } from '../../game/session.js';
import { button, el, image, imageUrl, mark, setRect } from '../../ui/dom.js';
import { animate, bounce, wiggle } from '../../ui/motion.js';
import { badge, clearBadges } from './counting.js';
import { createBurrowCue, showsArc } from './hopCues.js';

const HOP_MS = 520;

/** Hop to the number, then tap the burrow. */
export function hopBoard(problem, env) {
  const { hero, sound, clock, gap } = env;
  const board = el('div', 'board board-hop');
  const pond = el('div', 'pond');
  const mound = el('div', 'mound');
  const pads = Array.from({ length: problem.pads }, (_, i) => {
    const pad = mark(button('hop-pad', `Pad ${i + 1}`, '', () => tapPad(i + 1)), 'pad', `pad-${i + 1}`);
    pad.append(image('pad-lily', 'pad-art pad-closed'), image('pad-flower', 'pad-art pad-open'));
    pad.style.setProperty('--i', i);
    return pad;
  });
  const pips = problem.level === 1
    ? `<span class="pips">${`<img src="${imageUrl('carrot')}" alt="">`.repeat(problem.answer)}</span>`
    : '';
  const sign = mark(button('hop-sign', `Hop to ${problem.answer}`, `<b>${problem.answer}</b>${pips}`, () => {
    if (env.isLocked()) return;
    bounce(sign.firstElementChild);
    env.repeatPrompt();
  }), 'prompt', 'sign');
  const burrow = mark(button('burrow', 'Hop into the burrow', '', tapBurrow), 'answer', 'burrow');
  burrow.dataset.answer = 'burrow';
  burrow.append(el('span', 'burrow-glow'), image('burrow'));
  const arc = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  arc.setAttribute('class', 'hop-arc');
  arc.appendChild(document.createElementNS(arc.namespaceURI, 'path'));
  board.append(pond, mound, ...pads, arc, sign, burrow);

  const cue = createBurrowCue(clock, (look) => {
    burrow.classList.toggle('is-lit', look !== 'dark');
    burrow.classList.toggle('is-calling', look === 'calling');
  });

  let layout = null;
  // Where the bunny has really landed; the round already holds where it is going.
  let landed = 0;
  let run = 0;
  let running = false;
  let goHomeAfter = false;

  const spot = (n) => {
    const { x, y } = n === 0 ? layout.start : padSpot(layout.pads[n - 1]);
    return env.toScreen({ x, y });
  };

  function padSpot({ x, y, w, h }) {
    return { x: x + w / 2, y: y + h - w * 0.26 };
  }

  function drawArc() {
    const from = { x: layout.start.x + layout.hero * 0.2, y: layout.start.y - layout.hero * 0.5 };
    const to = padSpot(layout.pads[0]);
    const high = Math.min(from.y, to.y) - layout.hero * 0.45;
    const middle = to.x > from.x + 20 ? (from.x + to.x) / 2 : from.x + layout.hero * 0.5;
    arc.firstElementChild.setAttribute('d', `M${from.x} ${from.y}Q${middle} ${to.x > from.x + 20 ? high : (from.y + to.y) / 2} ${to.x} ${to.y - 6}`);
  }

  function show() {
    board.classList.toggle('is-waiting', landed === 0 && !env.round.solved);
    board.classList.toggle('has-arc', showsArc(env.round));
    pads.forEach((pad, i) => {
      pad.classList.toggle('is-open', i < landed);
      if (i < landed) badge(pad, i + 1);
      else clearBadges([pad]);
    });
  }

  function hopOnce(n) {
    hero.hop(spot(n), { duration: HOP_MS });
    sound.play('hop');
    clock.later(() => {
      landed = n;
      show();
      cue.lit();
    }, HOP_MS * 0.78);
  }

  /** Hop along `path`, saying each number. A newer run takes over. */
  function* follow(path) {
    const mine = ++run;
    running = true;
    for (const n of path) {
      hopOnce(n);
      sound.sayNumber(n);
      yield gap(n);
      if (mine !== run) return false;
    }
    running = false;
    return true;
  }

  function tapPad(n) {
    if (env.isLocked()) return;
    if (running) env.round = { ...env.round, hopped: landed };
    goHomeAfter = false;
    const { round, path } = hopTo(env.round, n);
    if (!path.length) return;
    env.round = round;
    show();
    clock.run((function* hops() {
      if ((yield* follow(path)) && goHomeAfter) tapBurrow();
    })());
  }

  function tapBurrow() {
    if (env.isLocked()) return;
    if (running) {
      goHomeAfter = true;
      return;
    }
    goHomeAfter = false;
    if (env.round.hopped === 0) {
      wiggle(burrow);
      env.repeatPrompt();
      return;
    }
    // A miss starts the quiet time again.
    cue.lit();
    env.settle(enterBurrow(env.round), env.round.hopped);
  }

  return {
    el: board,
    layout(W, H) {
      layout = hopLayout(W, H, problem.pads);
      layout.pads.forEach((rect, i) => setRect(pads[i], rect));
      setRect(sign, layout.sign);
      setRect(burrow, layout.burrow);
      sign.style.setProperty('--num', `${Math.min(layout.sign.h * (pips ? 0.62 : 0.86), layout.sign.w * 0.6)}px`);
      const first = layout.pads[0];
      const last = layout.pads[layout.pads.length - 1];
      const top = first.y + (first.h > first.w * 0.8 ? first.h * 0.3 : -first.h * 0.5);
      const bottom = Math.max(...layout.pads.map(({ y, h }) => y + h)) + 8;
      setRect(pond, { x: first.x - 6, y: top, w: last.x + last.w - first.x + 12, h: bottom - top });
      setRect(mound, { x: layout.start.x - layout.hero * 0.35, y: layout.start.y - layout.hero * 0.16, w: layout.hero * 0.7, h: layout.hero * 0.2 });
      drawArc();
      show();
      hero.setup(spot(landed), layout.hero);
    },
    targets: () => ({ burrow }),
    /** Put the bunny on a pad at once, to start a test from there. */
    standAt(n) {
      landed = n;
      show();
      hero.setup(spot(n), layout.hero);
      if (env.round.revealed) cue.call();
      else cue.lit();
    },
    /** The bunny starts again and the game counts each hop. */
    *demo() {
      hero.hop(spot(0), { duration: HOP_MS });
      landed = 0;
      cue.dark();
      show();
      yield 700;
      yield* follow(Array.from({ length: problem.answer }, (_, i) => i + 1));
      hero.face(false);
      cue.call();
    },
    win() {
      cue.dark();
      const { x, y, w, h } = layout.burrow;
      hero.enter(env.toScreen({ x: x + w / 2, y: y + h * 0.86 }));
      animate(burrow.querySelector('img'), [
        { transform: 'scale(1)' }, { transform: 'scale(1.08, 0.94)' }, { transform: 'scale(1)' },
      ], { duration: 360, delay: 520 });
      env.fx.petals(env.toScreen({ x: x + w / 2, y: y + h * 0.4 }), w * 0.6, 10, 520);
      show();
    },
    destroy: () => hero.leaveDoor(),
  };
}
