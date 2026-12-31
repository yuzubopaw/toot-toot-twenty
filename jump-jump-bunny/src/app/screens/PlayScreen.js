import { recordVisit } from '../../../../shared/levels.js';
import { numberWords } from '../../../../shared/numberWords.js';
import { recordFact } from '../../game/facts.js';
import { countedNumbers, promptLine, retryLine, showLine, winLine } from '../../game/lines.js';
import { VISIT_LENGTH, generateVisit } from '../../game/problems.js';
import { answer, freshRound, triesOf, wanted } from '../../game/session.js';
import { createHero } from '../../ui/Bunny.js';
import { chromeEnd, gamesLink, homeButton, muteButton, scenery } from '../../ui/chrome.js';
import { button, el, image, imageUrl, mark } from '../../ui/dom.js';
import { createFx } from '../../ui/fx.js';
import { ICONS } from '../../ui/icons.js';
import { bounce, wiggle } from '../../ui/motion.js';
import { ALL_GAMES_ICON } from '../gate.js';
import { frameSizes } from '../layout.js';
import { basketsBoard } from '../play/basketsBoard.js';
import { blanketsBoard } from '../play/blanketsBoard.js';
import { countGap } from '../play/counting.js';
import { hopBoard } from '../play/hopBoard.js';
import { meadowBoard } from '../play/meadowBoard.js';
import { promptPicture } from '../play/prompt.js';
import { stepsBoard } from '../play/stepsBoard.js';
import { stonesBoard } from '../play/stonesBoard.js';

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
const WIN_SAY_AFTER = 480;
const REMIND_AFTER = 9000;
/** Quiet time after a counted number, and after a whole line. */
const NUMBER_TAIL = 100;
const LINE_TAIL = 250;

export function renderPlayScreen(root, ctx, { activity, level, checkpoint = null }) {
  const { sound, save, clock } = ctx;
  const { seed, rng, facts } = ctx.nextVisit();
  const problems = generateVisit(activity, level, rng, facts);
  const tries = [];

  const play = el('div', 'screen play');
  const chrome = el('div', 'play-chrome');
  const middle = el('div', 'play-middle');
  const tickets = mark(el('div', 'tickets'), 'badge', 'progress');
  const ticketEls = problems.map(() => el('span', 'ticket', ICONS.flower));
  tickets.append(...ticketEls);
  const prompt = mark(button('prompt', 'Say it again', '', repeatPrompt), 'prompt', 'prompt');
  middle.append(prompt, tickets);
  const leaveHome = () => openLeave('Home', ICONS.home, () => ctx.go('map'));
  const leaveForGames = (href) => openLeave('All games', ALL_GAMES_ICON, () => globalThis.location.assign(href));
  chrome.append(muteButton(ctx), middle, chromeEnd(gamesLink(leaveForGames), homeButton(leaveHome)));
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
  let dialog = null;
  let dropDemo = () => {};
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
    /** Time for one counted number: a steady beat, but never before it is said. */
    gap: (n, extra = 0) => Math.max(countGap(n) + extra, ctx.voiceMs(numberWords(n)) + NUMBER_TAIL),
    get round() { return round; },
    set round(next) { round = next; },
    isLocked: () => locked || Boolean(dialog) || round.solved,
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
    for (const part of prompt.children) bounce(part);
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
    const btn = mark(button('choice', String(value), `<b>${value}</b>`, () => give(value)), 'answer', `choice-${value}`);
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
    const btn = mark(button('choice choice-same', 'The same', '', () => give('same')), 'answer', 'choice-same');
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
    // Fetched early, so that a line starts on time and has room to end.
    if (ctx.voiceOn()) sound.preload(promptLine(problem, index), winLine(problem), 'Try again!');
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
      const dim = round.dimmed.includes(value) || (round.revealed && !right);
      const placed = round.placed.includes(value) && !round.solved;
      node.disabled = dim || placed;
      node.classList.toggle('is-dim', dim);
      node.classList.toggle('is-shown', round.revealed && right && !round.solved);
      node.classList.toggle('is-placed', placed);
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
    } else clock.run(win(value));
  }

  function miss(value) {
    const { problem, misses } = round;
    const node = choices.get(value) || choices.get('burrow');
    sound.stopVoice();
    sound.play('nudge');
    wiggle(node);
    if (misses === 1) {
      showState();
      sayLater(retryLine(problem, value));
      if (ctx.voiceOn()) sound.preload(...countedNumbers(problem).map(numberWords), 'Now you tap it!');
      return;
    }
    locked = true;
    showState();
    dropDemo = clock.run((function* demo() {
      yield 700;
      yield* board.demo();
      yield 250;
      endCount();
    })());
  }

  function endCount() {
    locked = false;
    showState();
    if (round.revealed) sound.play('sparkle');
    sayLater(round.revealed ? showLine(round.problem, wanted(round)) : 'Now you tap it!');
  }

  function* win(value) {
    const { problem } = round;
    const count = triesOf(round);
    tries.push(count);
    save.progress.facts = recordFact(save.progress.facts, problem.key, count);
    const last = round.index === VISIT_LENGTH - 1;
    if (last) {
      save.levels = recordVisit(save.levels, level, tries);
      save.progress.visits[activity] = (save.progress.visits[activity] || 0) + 1;
    }
    ctx.store();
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
    if (problem.activity === 'order') yield* moving;
    sound.play('cheer');
    fx.shower(play.clientWidth, play.clientHeight);
    fx.sparkles(env.point(node, 0.5, 0.5), Math.max(70, node.offsetWidth * 0.6));
    const line = winLine(problem);
    sayLater(line, WIN_SAY_AFTER);
    yield Math.max(problem.activity === 'order' ? 3000 : 2300, WIN_SAY_AFTER + ctx.voiceMs(line) + LINE_TAIL);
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

  /* ---------- leaving ---------- */

  function hold(on) {
    if (on) {
      clock.pause();
      sound.stopVoice();
    } else if (!dialog) clock.resume();
  }

  /** Two pictures: the bunny stays; the house or the four games leave. */
  function openLeave(label, icon, leave) {
    if (dialog) return;
    sound.play('tap');
    hold(true);
    // Nothing behind the dialog can be tapped.
    play.inert = true;
    dialog = el('div', 'overlay');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Keep playing?');
    const card = el('div', 'dialog');
    const stay = mark(button('dialog-btn is-go', 'Keep playing', '', closeLeave), 'chrome', 'stay');
    stay.append(image('bunny-cheer', 'dialog-art'), el('span', 'dialog-icon', ICONS.play));
    const go = mark(button('dialog-btn', label, '', leave), 'chrome', 'leave');
    go.append(el('span', 'dialog-art', icon));
    card.append(stay, go);
    dialog.appendChild(card);
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeLeave();
    });
    root.appendChild(dialog);
    stay.focus({ preventScroll: true });
  }

  function closeLeave() {
    dialog.remove();
    dialog = null;
    play.inert = false;
    sound.play('tap');
    hold(false);
    // The question may have been cut off, so it comes again.
    if (phase() === 'answering' && round.hopped === 0) sayLater(promptLine(round.problem));
  }

  /* ---------- for the test bridge ---------- */

  function phase() {
    if (dialog) return 'dialog';
    if (round.solved) return 'cheer';
    if (locked) return 'count';
    if (round.revealed) return 'reveal';
    return round.misses === 1 ? 'miss1' : 'answering';
  }

  /** What is really drawn, read back from the page. */
  function countPictured() {
    if (activity !== 'howMany' && activity !== 'tenFrames') return null;
    let sum = 0;
    for (const node of stage.querySelectorAll('[data-countable]')) {
      const { width, height } = node.firstElementChild.getBoundingClientRect();
      if (width > 1 && height > 1 && node.checkVisibility?.() !== false) sum += Number(node.dataset.countable);
    }
    return sum;
  }

  function state() {
    const { problem, index, misses } = round;
    const now = phase();
    const lockReason = ['dialog', 'cheer', 'count'].includes(now) ? now : '';
    const numbers = [...stage.querySelectorAll('.stone b, .step b, .blanket-tag')].map((node) => node.textContent || '_');
    return {
      level,
      mode: activity,
      round: index + 1,
      phase: now,
      misses,
      inputLocked: lockReason !== '',
      lockReason,
      visitSeed: seed,
      problem: { ...problem },
      equationText: numbers.join(' ') || null,
      picturedCount: countPictured(),
      logicalCount: Number.isInteger(problem.answer) ? problem.answer : null,
      answer: problem.activity === 'order' ? wanted(round) ?? null : problem.answer,
      choices: [...(problem.choices || [])],
    };
  }

  /** `?state=miss1` and the like: make real misses, without waiting for the counting. */
  function playUpTo(target) {
    const misses = { miss1: 1, count: 2, reveal: 3 }[target] || 0;
    const { problem } = round;
    const values = problem.choices || Array.from({ length: problem.pads }, (_, i) => i + 1);
    const wrong = values.filter((value) => value !== wanted(round));
    for (let i = 0; i < misses; i += 1) {
      const value = wrong[i % wrong.length];
      if (board.standAt) {
        round = { ...round, hopped: value };
        board.standAt(value);
      }
      settle(answer(round, value), value);
      if (round.misses < 2 || target === 'count') continue;
      dropDemo();
      board.standAt?.(problem.answer);
      endCount();
    }
    if (target === 'dialog') leaveHome();
  }

  startRound(0);
  if (checkpoint) playUpTo(checkpoint);
  return { resize: layout, hold, state };
}
