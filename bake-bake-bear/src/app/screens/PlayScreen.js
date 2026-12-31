import {
  BAKE_LINES, BAKE_MODE_NAMES, bakeCountInLine, bakeFactLine, bakePraiseLine, bakePromptLine, bakeRevealLine,
} from '../../../../shared/bakeLines.js';
import { invitedLevel, recordVisit } from '../../../../shared/levels.js';
import { numberWords } from '../../../../shared/numberWords.js';
import { MAX_LEVEL } from '../../game/facts.js';
import { VISIT_LENGTH, generateVisit } from '../../game/problems.js';
import { answer, counted, freshRound, starsFor, triesOf } from '../../game/session.js';
import { bearFigure, homeButton, scenery, topBar } from '../../ui/chrome.js';
import { button, el, image, mark, setRect } from '../../ui/dom.js';
import { createFx } from '../../ui/fx.js';
import { ICONS } from '../../ui/icons.js';
import { bounce, dropIn, hopFrom, wiggle } from '../../ui/motion.js';
import { playFrame } from '../layout.js';
import { createBoard } from '../play/boards.js';
import { earnStars } from '../save.js';

/** A sound effect first, then the words. */
const SAY_AFTER = 350;
const REMIND_AFTER = 9000;
/** The shortest time one group stays lit while counting. */
const COUNT_STEP = 480;
/** Without a voice the number has to be read, which takes longer. */
const SILENT_STEP = 850;
/** A second tap this long after a right answer goes straight on. */
const SKIP_AFTER = 900;

export function renderPlayScreen(root, ctx, { level, mode, fact = null, checkpoint = null, named = false }) {
  const { sound, save, clock } = ctx;
  const seed = ctx.nextSeed();
  const problems = generateVisit({ level, mode, rng: ctx.rngFor(seed), first: fact });
  const tries = [];
  /** One layout for the whole visit, so the answers do not move between rounds. */
  const dense = mode !== 'jumps' && problems.some((p) => p.b === 10 && p.a >= 6);

  const play = el('div', `screen play play-${mode}`);
  const stage = el('div', 'stage');
  const answers = el('div', 'layer answers');
  const equation = button({ className: 'equation', label: '', id: 'equation', onPress: sayFact });
  const pips = mark(el('div', 'pips'), 'badge', 'progress');
  pips.setAttribute('role', 'status');
  const pipEls = problems.map(() => pips.appendChild(image('cupcake-berry', 'pip')));
  const hero = button({ className: 'hero', label: 'Say it again', id: 'bear', onPress: sayAgain });
  const bear = hero.appendChild(bearFigure());
  const sparks = el('div', 'fx');
  // The bear is painted above the board, where he hops from tile to tile.
  play.append(scenery(), answers, equation, stage, hero, pips, topBar(ctx, {
    onGames: (href) => openLeave({ icon: ICONS.games, label: 'All games', leave: () => globalThis.location.assign(href) }),
    buttons: [homeButton(() => openLeave({ icon: ICONS.home, label: 'Home', leave: () => ctx.go('map') }))],
  }), sparks);
  root.appendChild(play);
  if (mode === 'jumps') hero.classList.add('is-hopping');

  const fx = createFx(sparks);
  let round = null;
  let board = null;
  let choices = new Map();
  let dialog = null;
  let jumped = 0;
  let cheeredAt = 0;
  let dropSay = () => {};
  let dropReminder = () => {};
  let dropNext = () => {};

  const voiceOn = () => !ctx.isMuted() && save.settings.voice;
  /** How long to wait for a line; without a voice only a short beat. */
  const pause = (line, silent) => (voiceOn() ? sound.speakMs(line) : silent);

  /* ---------- time ---------- */

  function sayLater(line, ms = SAY_AFTER) {
    dropSay();
    dropSay = clock.later(() => sound.say(line), ms);
  }

  /** The next step of whatever the game is showing. There is only ever one. */
  function next(fn, ms) {
    dropNext();
    dropNext = clock.later(fn, ms);
  }

  function quiet() {
    dropSay();
    dropReminder();
    dropNext();
    sound.stopVoice();
  }

  function remind() {
    dropReminder();
    dropReminder = clock.later(() => {
      if (round.phase === 'answering') sound.say(bakePromptLine(round.problem));
    }, REMIND_AFTER);
  }

  /* ---------- helpers a child may tap ---------- */

  /** Never over the count, the glowing answer or the cheer. */
  const canHelp = () => !dialog && (round.phase === 'answering' || round.phase === 'miss1');

  function sayAgain() {
    bounce(bear);
    if (!canHelp()) return;
    quiet();
    sound.play('pop');
    sayLater(bakePromptLine(round.problem), 200);
    remind();
  }

  function sayFact() {
    const { problem } = round;
    bounce(equation.firstElementChild);
    if (dialog || round.phase === 'count') return;
    if (round.phase !== 'cheer') quiet();
    sound.play('tap');
    if (round.phase === 'cheer') return;
    // The fact would give a missing number away, so there the question comes again.
    if (problem.mode === 'boxes') sound.say(bakePromptLine(problem));
    else {
      sound.say(bakeFactLine(problem));
      sound.say(bakePromptLine(problem), { queue: true });
    }
    remind();
  }

  function tapGroup(k) {
    if (round.phase === 'cheer') {
      skip();
      return;
    }
    if (!canHelp()) return;
    quiet();
    sound.play('pop');
    lightUp(k);
    sound.sayNumber(k * round.problem.b);
    remind();
  }

  function lightUp(k) {
    board.light(k);
    hopTo(k);
  }

  /* ---------- a round ---------- */

  function choiceButton(value) {
    const { problem } = round;
    const btn = button({ className: 'choice', role: 'answer', id: `choice-${value}`, label: String(value), onPress: () => give(value) });
    const face = el('span', 'face');
    face.append(el('b', '', String(value)));
    if (problem.level === 1) {
      const dots = el('span', 'dots');
      for (let i = 0; i < value; i += 1) dots.append(image('cupcake-berry'));
      face.append(dots);
    }
    btn.append(face);
    return btn;
  }

  function startRound(index) {
    round = freshRound(problems[index], index);
    const { problem } = round;
    jumped = 0;
    bear.classList.remove('is-cheering');
    board = createBoard(problem, { onTap: tapGroup });
    stage.replaceChildren(board.el);
    choices = new Map(problem.choices.map((value) => [value, choiceButton(value)]));
    answers.replaceChildren(...choices.values());
    resize();
    board.enter();
    [...choices.values()].forEach((btn, i) => dropIn(btn.firstElementChild, 120 + i * 70));
    showState();
    sound.play('pop');
    const line = bakePromptLine(problem);
    if (!ctx.isMuted()) sound.preload(line, bakeRevealLine(problem.answer), bakePraiseLine(problem), BAKE_LINES.retry);
    if (index === 0 && named) {
      dropSay = clock.later(() => {
        sound.say(BAKE_MODE_NAMES[mode]);
        sound.say(line, { queue: true });
      }, SAY_AFTER);
    } else sayLater(line);
    remind();
  }

  function showState() {
    const { problem, phase, index, disabled, tried } = round;
    const done = phase === 'cheer';
    pips.setAttribute('aria-label', `Cupcake ${index + 1} of ${VISIT_LENGTH}`);
    pipEls.forEach((pip, i) => {
      pip.classList.toggle('is-on', i < index || (i === index && done));
      pip.classList.toggle('is-now', i === index && !done);
    });
    showEquation(done);
    for (const [value, btn] of choices) {
      const right = value === problem.answer;
      btn.disabled = disabled.includes(value);
      btn.classList.toggle('is-tried', tried.includes(value));
      btn.classList.toggle('is-hinted', phase === 'reveal' && right);
      btn.classList.toggle('is-quiet', (phase === 'reveal' || done) && !right);
      btn.classList.toggle('is-right', done && right);
    }
    play.dataset.phase = phase;
  }

  function showEquation(solved) {
    const { a, b, total, mode: kind } = round.problem;
    const ask = (n) => `<b class="ask${solved ? ' is-found' : ''}">${solved ? n : '?'}</b>`;
    const [first, last] = kind === 'boxes' ? [ask(a), `<b>${total}</b>`] : [`<b>${a}</b>`, ask(total)];
    equation.innerHTML = `<span class="face">${first} <i>×</i> <b>${b}</b> <i>=</i> ${last}</span>`;
    equation.setAttribute('aria-label', equation.textContent);
  }

  function give(value) {
    if (dialog) return;
    if (round.phase === 'cheer') {
      skip();
      return;
    }
    const { round: after, result } = answer(round, value);
    if (result === 'ignored') return;
    quiet();
    round = after;
    if (result === 'correct') {
      win(value);
      return;
    }
    sound.play('nudge');
    wiggle(choices.get(value).firstElementChild);
    showState();
    if (round.phase === 'miss1') sayLater(BAKE_LINES.retry);
    else if (round.phase === 'count') next(countIn, 650);
    else {
      board.light(0);
      hopTo(0);
      sayLater(bakeRevealLine(round.problem.answer), 500);
    }
  }

  /** Miss 2: the game counts group by group. A tap on an answer ends it at once. */
  function countIn() {
    const line = bakeCountInLine(round.problem.b);
    sound.say(line);
    next(() => countGroup(1), pause(line, 500) + 150);
  }

  function countGroup(k) {
    const { a, b } = round.problem;
    const words = numberWords(k * b);
    lightUp(k);
    sound.play('step');
    sound.sayNumber(k * b);
    next(() => {
      if (k < a) countGroup(k + 1);
      else endCount();
    }, Math.max(COUNT_STEP, pause(words, SILENT_STEP) + 90));
  }

  function endCount() {
    // The last group stays lit with its number, to look at while thinking.
    round = counted(round);
    showState();
    sayLater(BAKE_LINES.yourTurn, 350);
    remind();
  }

  function win(value) {
    const { problem, index } = round;
    tries.push(triesOf(round));
    const last = index === VISIT_LENGTH - 1;
    if (last) finishVisit();
    cheeredAt = clock.now();
    board.solve();
    hopTo(problem.a);
    bear.classList.add('is-cheering');
    bounce(bear);
    showState();
    bounce(equation.firstElementChild);
    bounce(choices.get(value).firstElementChild);
    sound.play('cheer');
    const box = choices.get(value);
    fx.burst({ x: box.offsetLeft + box.offsetWidth / 2, y: box.offsetTop + box.offsetHeight / 2 }, Math.max(70, box.offsetWidth * 0.7));
    fx.shower(play.clientWidth, play.clientHeight);
    const line = bakePraiseLine(problem);
    sayLater(line, 480);
    next(goOn, 480 + pause(line, 1500) + 450);
  }

  function goOn() {
    if (round.index === VISIT_LENGTH - 1) ctx.go('parade', { level, mode, stars: starsFor(tries), invited });
    else startRound(round.index + 1);
  }

  /** The cheer is a gift, not a gate: another tap goes on. */
  function skip() {
    if (dialog || clock.now() - cheeredAt < SKIP_AFTER) return;
    quiet();
    goOn();
  }

  let invited = false;
  function finishVisit() {
    save.levels = recordVisit(save.levels, level, tries);
    earnStars(save, level, mode, starsFor(tries));
    invited = Boolean(invitedLevel(save.levels, MAX_LEVEL));
    ctx.store();
  }

  /* ---------- leaving ---------- */

  function hold(on) {
    if (on) {
      clock.pause();
      sound.stopVoice();
    } else if (!dialog) clock.resume();
  }

  /** Two pictures: the bear stays, the small house or the four games leave. */
  function openLeave({ icon, label, leave }) {
    if (dialog) return;
    sound.play('tap');
    hold(true);
    play.inert = true;
    play.classList.add('is-held');
    dialog = el('div', 'overlay');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Keep playing?');
    const card = el('div', 'dialog');
    const stay = button({ className: 'dialog-btn is-go', label: 'Keep playing', id: 'stay', onPress: closeLeave });
    const stayFace = el('span', 'face');
    stayFace.append(image('bear-cheer', 'dialog-art'), el('span', 'dialog-icon', ICONS.play));
    stay.append(stayFace);
    const go = button({
      className: 'dialog-btn',
      label,
      id: 'leave',
      html: `<span class="face"><span class="dialog-art">${icon}</span></span>`,
      onPress() {
        sound.stopVoice();
        leave();
      },
    });
    card.append(stay, go);
    dialog.append(card);
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeLeave();
    });
    root.appendChild(dialog);
    stay.focus({ preventScroll: true });
    sound.say(BAKE_LINES.leave);
  }

  function closeLeave() {
    dialog.remove();
    dialog = null;
    play.inert = false;
    play.classList.remove('is-held');
    sound.stopVoice();
    sound.play('tap');
    hold(false);
    // The question was cut off, so it comes again.
    if (canHelp()) sayLater(bakePromptLine(round.problem));
  }

  /* ---------- places ---------- */

  function hopTo(k) {
    const from = board.bearAt(jumped);
    const to = board.bearAt(k);
    if (!to) return;
    setBearRect(to);
    if (k === jumped) return;
    jumped = k;
    hopFrom(bear, { dx: from.x - to.x, dy: from.y - to.y, height: to.h * 0.35 });
  }

  function setBearRect(rect) {
    setRect(hero, { ...rect, x: rect.x + board.el.offsetLeft + stage.offsetLeft, y: rect.y + board.el.offsetTop + stage.offsetTop });
  }

  function resize() {
    const { problem } = round;
    const frame = playFrame(play.clientWidth, play.clientHeight, {
      count: problem.choices.length, dots: level === 1, dense, jumps: mode === 'jumps',
    });
    play.dataset.kind = frame.kind;
    play.classList.toggle('is-small', frame.small);
    play.style.setProperty('--rim', `${frame.rim}px`);
    play.style.setProperty('--eq', `${frame.equation.h}px`);
    setRect(stage, frame.stage);
    setRect(equation, frame.equation);
    setRect(pips, frame.pips);
    play.style.setProperty('--pip', `${Math.min(frame.pips.h - 10, (frame.pips.w - 18) / VISIT_LENGTH - 3)}px`);
    [...choices.values()].forEach((btn, i) => {
      const rect = frame.choices[i];
      setRect(btn, rect);
      // A column of answers has its cupcake dots beside the number, a row below it.
      const beside = frame.kind === 'short';
      btn.classList.toggle('is-beside', beside);
      const dots = level === 1;
      btn.style.setProperty('--num', `${Math.min(rect.h * (dots && !beside ? 0.46 : 0.66), rect.w * (dots && beside ? 0.36 : 0.46), 84)}px`);
      if (!dots) return;
      // As big as the largest answer allows, and never more than five in a row.
      const most = Math.max(...problem.choices);
      const across = Math.min(5, most);
      const down = Math.ceil(most / 5);
      btn.style.setProperty('--across', across);
      btn.style.setProperty('--dot', `${Math.min((rect.w * (beside ? 0.5 : 0.84)) / across, (rect.h * (beside ? 0.76 : 0.42)) / down, 44)}px`);
    });
    board.layout(board.el.offsetWidth, board.el.offsetHeight, { tag: frame.tag, small: frame.small });
    const spot = board.bearAt(jumped);
    if (spot) setBearRect(spot);
    else if (frame.bear) setRect(hero, frame.bear);
  }

  /** `?state=miss1` and the like: play up to that point with real taps. */
  function playUpTo(state) {
    const wrong = round.problem.choices.filter((value) => value !== round.problem.answer);
    const misses = { miss1: 1, count: 2, reveal: 3 }[state] || 0;
    for (let i = 0; i < misses; i += 1) give(wrong[i % wrong.length]);
    if (state === 'count') countGroup(1);
    if (state === 'dialog') openLeave({ icon: ICONS.home, label: 'Home', leave: () => ctx.go('map') });
  }

  startRound(0);
  if (checkpoint) playUpTo(checkpoint);

  return {
    resize,
    hold,
    destroy: quiet,
    state() {
      const { problem, index } = round;
      const cheering = round.phase === 'cheer';
      return {
        level,
        mode,
        round: index + 1,
        phase: dialog ? 'dialog' : round.phase,
        misses: round.misses,
        inputLocked: Boolean(dialog) || cheering,
        lockReason: dialog ? 'dialog' : cheering ? 'cheer' : '',
        visitSeed: seed,
        problem: { a: problem.a, b: problem.b, mode, level, total: problem.total },
        // Read back from the page, so the gates check what a child really sees.
        equationText: equation.textContent.trim(),
        picturedCount: board.countPictured(),
        logicalCount: problem.total,
        answer: problem.answer,
        choices: [...problem.choices],
      };
    },
  };
}
