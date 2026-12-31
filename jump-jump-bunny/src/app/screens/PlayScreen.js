import { recordVisit } from '../../../../shared/levels.js';
import { recordFact } from '../../game/facts.js';
import { promptLine, retryLine, showLine, winLine } from '../../game/lines.js';
import { VISIT_LENGTH, generateVisit } from '../../game/problems.js';
import { mulberry32 } from '../../game/rng.js';
import { answer, freshRound, triesOf, wanted } from '../../game/session.js';
import { createHero } from '../../ui/Bunny.js';
import { homeButton, muteButton, scenery } from '../../ui/chrome.js';
import { button, el, image, imageUrl } from '../../ui/dom.js';
import { createFx } from '../../ui/fx.js';
import { ICONS } from '../../ui/icons.js';
import { bounce, wiggle } from '../../ui/motion.js';
import { createClock } from '../clock.js';
import { frameSizes } from '../layout.js';
import { basketsBoard } from '../play/basketsBoard.js';
import { blanketsBoard } from '../play/blanketsBoard.js';
import { hopBoard } from '../play/hopBoard.js';
import { meadowBoard } from '../play/meadowBoard.js';
import { promptPicture } from '../play/prompt.js';
import { stepsBoard } from '../play/stepsBoard.js';
import { stonesBoard } from '../play/stonesBoard.js';
import { persist } from '../storage/save.js';

const BOARDS = {
  howMany: meadowBoard,
  countOut: hopBoard,
  next: stonesBoard,
  tenFrames: basketsBoard,
  order: stepsBoard,
  compare: blanketsBoard,
};
/** A sound effect first, then the words. */
const SAY_AFTER = 350;
const REMIND_AFTER = 9000;

export function renderPlayScreen(root, ctx, { activity, level }) {
  const { sound, save } = ctx;
  const rng = mulberry32((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  const problems = generateVisit(activity, level, rng, save.progress.facts);
  const tries = [];
  const clock = createClock();

  const play = el('div', 'screen play');
  const chrome = el('div', 'play-chrome');
  const middle = el('div', 'play-middle');
  const tickets = el('div', 'tickets');
  const ticketEls = problems.map(() => el('span', 'ticket', ICONS.flower));
  tickets.append(...ticketEls);
  const prompt = button('prompt', 'Say it again', '', repeatPrompt);
  middle.append(prompt, tickets);
  chrome.append(muteButton(ctx), middle, homeButton(openLeave));
  const stage = el('div', 'stage');
  const bar = el('div', 'bar');
  const actors = el('div', 'actors');
  const sparks = el('div', 'fx');
  play.append(scenery(), stage, bar, actors, sparks, chrome);
  root.appendChild(play);

  const fx = createFx(sparks);
  const hero = createHero(actors, fx);
  let round = null;
  let board = null;
  let choices = new Map();
  let locked = false;
  let leaving = false;
  let dropSay = () => {};
  let dropReminder = () => {};

  /** Position inside the play screen, without any running animation. */
  function originOf(node) {
    let x = 0;
    let y = 0;
    for (let n = node; n && n !== play; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    return { x, y };
  }

  const env = {
    hero,
    fx,
    clock,
    sound,
    get round() { return round; },
    set round(next) { round = next; },
    isLocked: () => locked || leaving || round.solved,
    toScreen({ x, y }) {
      const o = originOf(stage);
      return { x: o.x + x, y: o.y + y };
    },
    point(node, fxShare, fyShare) {
      const o = originOf(node);
      return { x: o.x + node.offsetWidth * fxShare, y: o.y + node.offsetHeight * fyShare };
    },
    /** Compare: the bunny waits beside the "same" button. */
    barSpot() {
      const space = bar.querySelector('.hero-space');
      const o = originOf(space);
      const height = Math.min(space.offsetHeight * 0.94, space.offsetWidth * 1.5);
      return { feet: { x: o.x + space.offsetWidth / 2, y: o.y + space.offsetHeight / 2 + height / 2 }, height };
    },
    repeatPrompt,
    answer: give,
    settle,
    glow: (value, on) => choices.get(value)?.classList.toggle('is-named', on),
  };

  function sayLater(text, ms = SAY_AFTER) {
    dropSay();
    dropSay = clock.later(() => sound.say(text), ms);
  }

  function repeatPrompt() {
    if (env.isLocked()) return;
    bounce(prompt);
    sayLater(promptLine(round.problem), 0);
  }

  /** A quiet child hears the question once more. */
  function remind() {
    dropReminder();
    dropReminder = clock.later(() => {
      if (!locked && round.misses === 0 && round.hopped === 0) sayLater(promptLine(round.problem), 0);
    }, REMIND_AFTER);
  }

  function choiceButton(value) {
    const btn = button('choice', String(value), `<b>${value}</b>`, () => give(value));
    btn.dataset.answer = value;
    if (level === 1) {
      btn.classList.add('has-pips');
      const pips = el('span', 'pips');
      for (let i = 0; i < value; i += 1) pips.appendChild(image('carrot'));
      btn.appendChild(pips);
    }
    return btn;
  }

  function sameButton() {
    const btn = button('choice choice-same', 'The same', '', () => give('same'));
    btn.dataset.answer = 'same';
    const mini = (side) => `<span class="mini-blanket blanket-${side}"><img src="${imageUrl('carrot')}" alt=""><img src="${imageUrl('carrot')}" alt=""></span>`;
    btn.innerHTML = mini('left') + ICONS.equals + mini('right');
    return btn;
  }

  function startRound(index) {
    board?.destroy?.();
    round = freshRound(problems[index], index);
    locked = false;
    hero.cheer(false);
    hero.face(false);
    const { problem } = round;
    play.dataset.activity = problem.activity;
    prompt.innerHTML = ICONS.sound + promptPicture(problem);
    choices = new Map();
    bar.replaceChildren();
    bar.dataset.count = problem.choices?.length || 0;
    if (problem.activity === 'compare') {
      choices.set('same', sameButton());
      bar.append(el('span', 'hero-space'), choices.get('same'));
    } else if (problem.choices) {
      for (const n of problem.choices) choices.set(n, choiceButton(n));
      bar.append(...choices.values());
    }
    board = BOARDS[problem.activity](problem, env);
    for (const [value, node] of Object.entries(board.targets?.() || {})) choices.set(value, node);
    board.el.classList.add('is-new');
    stage.replaceChildren(board.el);
    actors.classList.toggle('is-empty', problem.activity === 'howMany');
    showState();
    layout();
    sound.play('pop');
    sayLater(promptLine(problem, index));
    remind();
  }

  function showState() {
    ticketEls.forEach((node, i) => {
      node.classList.toggle('is-on', i < round.index || (i === round.index && round.solved));
      node.classList.toggle('is-now', i === round.index && !round.solved);
    });
    const target = round.solved ? null : wanted(round);
    for (const [value, node] of choices) {
      const right = value === target || value === 'burrow';
      node.classList.toggle('is-dim', round.dimmed.includes(value) || (round.revealed && !right));
      node.classList.toggle('is-shown', round.revealed && right && !round.solved);
      node.classList.toggle('is-placed', round.placed.includes(value) && !round.solved);
    }
    play.classList.toggle('is-counting', locked && !round.solved);
  }

  function give(value) {
    if (env.isLocked()) return;
    if (round.placed.includes(value)) return;
    settle(answer(round, value), value);
  }

  function settle({ round: next, result }, value) {
    if (result === 'ignored') return;
    round = next;
    dropSay();
    dropReminder();
    if (result === 'wrong') miss(value);
    else if (result === 'step') {
      board.step();
      sound.sayNumber(value);
      showState();
    } else win(value);
  }

  async function miss(value) {
    const { problem, misses } = round;
    const node = choices.get(value) || choices.get('burrow');
    sound.stopVoice();
    sound.play('nudge');
    wiggle(node);
    if (misses === 1) {
      showState();
      sayLater(retryLine(problem, value));
      return;
    }
    locked = true;
    showState();
    await clock.wait(700);
    await board.demo(round);
    await clock.wait(250);
    locked = false;
    showState();
    if (round.revealed) sound.play('sparkle');
    sayLater(round.revealed ? showLine(problem, wanted(round)) : 'Now you tap it!');
  }

  async function win(value) {
    const { problem } = round;
    const count = triesOf(round);
    tries.push(count);
    save.progress.facts = recordFact(save.progress.facts, problem.key, count);
    const last = round.index === VISIT_LENGTH - 1;
    if (last) {
      save.levels = recordVisit(save.levels, level, tries);
      save.progress.visits[activity] = (save.progress.visits[activity] || 0) + 1;
    }
    persist(save);
    sound.stopVoice();
    showState();
    const node = choices.get(value) || choices.get('burrow');
    if (problem.activity === 'order') for (const n of problem.sequence) choices.get(n).classList.add('is-placed');
    else node.classList.add('is-right');
    prompt.querySelectorAll('.ask, .is-ask').forEach((ask) => {
      ask.textContent = problem.answer;
      ask.classList.add('is-found');
    });
    bounce(ticketEls[round.index]);
    const moving = board.win();
    // Order has two more climbs to show before the cheer.
    if (problem.activity === 'order') await moving;
    sound.play('cheer');
    fx.shower(play.clientWidth, play.clientHeight);
    fx.sparkles(env.point(node, 0.5, 0.5), Math.max(70, node.offsetWidth * 0.6));
    sayLater(winLine(problem), 480);
    await clock.wait(problem.activity === 'order' ? 3000 : 2300);
    if (last) ctx.go('parade', { activity, level });
    else startRound(round.index + 1);
  }

  function layout() {
    const sizes = frameSizes(play.clientWidth, play.clientHeight);
    play.dataset.mode = sizes.mode;
    for (const name of ['edge', 'chrome', 'prompt', 'bar', 'rail']) {
      play.style.setProperty(`--${name}`, `${Math.floor(sizes[name])}px`);
    }
    for (const btn of bar.querySelectorAll('.choice')) {
      const { clientWidth: w, clientHeight: h } = btn;
      btn.style.setProperty('--num', `${Math.min(h * (level === 1 ? 0.56 : 0.74), w * 0.5)}px`);
    }
    board.layout(stage.clientWidth, stage.clientHeight);
  }

  function hold(on) {
    if (on) {
      clock.pause();
      sound.stopVoice();
    } else clock.resume();
  }

  function openLeave() {
    if (leaving) return;
    leaving = true;
    hold(true);
    play.inert = true;
    const overlay = el('div', 'overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Stay or go home?');
    const card = el('div', 'dialog');
    const stay = button('dialog-btn is-go', 'Keep playing', '', () => {
      overlay.remove();
      play.inert = false;
      leaving = false;
      hold(false);
    });
    stay.append(image('bunny-cheer', 'dialog-art'), el('span', 'dialog-icon', ICONS.play));
    const go = button('dialog-btn', 'Home', '', () => ctx.go('map'));
    go.append(el('span', 'dialog-art', ICONS.home));
    card.append(stay, go);
    overlay.appendChild(card);
    root.appendChild(overlay);
    sound.play('tap');
  }

  function onVisibility() {
    if (document.hidden) hold(true);
    else if (!leaving) hold(false);
  }

  document.addEventListener('visibilitychange', onVisibility);
  startRound(0);
  return {
    resize: layout,
    destroy() {
      clock.stop();
      sound.stopVoice();
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
