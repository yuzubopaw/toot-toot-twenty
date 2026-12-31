import { recordVisit } from '../../../../shared/levels.js';
import { generateVisit } from '../../game/facts.js';
import { praiseLine, promptLine, questionLine, revealLine } from '../../game/lines.js';
import { TRIP_LENGTH } from '../../game/modes.js';
import { endVisit, recordSolve } from '../../game/progress.js';
import { mulberry32 } from '../../game/rng.js';
import { act, answer, canPick, freshRound, hintLevel, isLastRound, openTub } from '../../game/session.js';
import { chromeButton, muteButton } from '../../ui/buttons.js';
import { el, picture, place, replay } from '../../ui/dom.js';
import { CHECK, DOWN, HOP_BACK, HOUSE, PLAY, RETRY, SOUND_ON } from '../../ui/icons.js';
import { onActivate } from '../input/pointer.js';
import { playLayout } from '../layout.js';
import { createBoardView } from '../play/boardView.js';
import { createSignView } from '../play/signView.js';
import { createSumView } from '../play/sumView.js';

const LOOK_MS = 1500;
const CELEBRATE_MS = 2100;
const CELEBRATE_CALM_MS = 1500;

/** One visit: five customers, one sum each. `mode` is the card that was tapped. */
export function renderPlayScreen(root, ctx, { mode }) {
  const level = ctx.save.levels.current;
  const seed = Date.now() ^ Math.floor(Math.random() * 1e9);
  const problems = generateVisit(level, ctx.save.progress.substage[level], mode, mulberry32(seed));
  const tries = [];
  let round = freshRound(problems[0], 0);
  let busy = false;
  let dropped = false;
  let dialog = null;
  let layout = null;
  let view = {};

  const home = chromeButton(HOUSE, 'Home', openDialog);
  const mute = muteButton(ctx);
  const tickets = el('tickets', { kids: problems.map(() => el('ticket', { kids: [picture('cone', 'ticket-cone'), picture('scoop-strawberry', 'ticket-scoop')] })) });
  const stage = el('stage');
  root.append(stage, tickets, home, mute);

  function build() {
    const { problem } = round;
    const board = createBoardView(problem, {
      later: ctx.later,
      sound: ctx.sound,
      reduced: ctx.reduceMotion(),
      onTen: (n) => view.sum.checkSplit(n),
    });
    const customer = el('customer', { tag: 'button', label: 'Hear it again' });
    const badge = el('hear-badge');
    badge.innerHTML = SOUND_ON;
    const cone = el('served-cone', { kids: [picture('cone', 'served-base'), picture(`scoop-${problem.flavour}`, 'served-scoop')] });
    customer.append(picture(`customer-${problem.customer}-waiting`), cone, badge);
    onActivate(customer, () => {
      if (!busy) repeatLine();
    });
    onActivate(board.node, onAction);
    board.node.addEventListener('pointerup', (event) => {
      const countable = round.phase === 'answering' && !busy && (problem.mode !== 'compare' || event.target.closest('.is-extra'));
      if (countable) board.countTap(event.target);
    });
    view = {
      board,
      customer,
      sum: createSumView(problem),
      deck: el('deck'),
      cart: el('cart', { kids: [picture('cart')] }),
      sign: createSignView(problem),
      gull: el('gull', { kids: [picture('seagull')] }),
      dock: el('dock'),
      burst: el('burst', { kids: [picture('sprinkles', 'burst-sprinkles'), picture('sparkles', 'burst-sparkles')] }),
    };
    stage.replaceChildren(view.deck, view.cart, view.gull, view.sign, view.customer, board.node, view.sum.node, view.dock, view.burst);
    resize();
  }

  function resize() {
    const { w, h } = ctx.size();
    layout = playLayout(w, h, round.problem);
    place(home, layout.home);
    place(mute, layout.mute);
    place(tickets, layout.tickets);
    for (const part of ['deck', 'customer', 'cart', 'sign', 'gull']) place(view[part], layout[part]);
    place(view.sum.node, layout.sum);
    view.sum.node.style.fontSize = `${layout.sum.font}px`;
    view.board.place(layout.board);
    view.board.node.style.setProperty('--cell', `${layout.board.cell}px`);
    placeDock();
  }

  function placeDock() {
    const buttons = [...view.dock.children];
    buttons.forEach((btn, i) => place(btn, btn.classList.contains('choice') ? layout.answers[i] : layout.action));
  }

  /* ---------- a round ---------- */

  function startRound() {
    const { problem } = round;
    dropped = false;
    // In Oops! the child first looks at the full tray.
    busy = problem.mode === 'oops';
    build();
    showState();
    view.board.enter();
    replay(view.customer, 'is-arriving');
    ctx.sound.play('pop');
    ctx.speak(promptLine(problem));
    if (busy) ctx.later(openThen(dropAll), LOOK_MS);
  }

  /** Oops! and Drip Drop open a tub by themselves when the ones run out. */
  function openThen(next) {
    return () => {
      if (!round.problem.regroup || round.problem.mode === 'plop') next();
      else ctx.later(next, view.board.openTub());
    };
  }

  function dropAll() {
    ctx.sound.stopVoice();
    replay(view.gull, 'is-swooping');
    ctx.later(() => {
      dropped = true;
      busy = false;
      view.sum.checkSplit(2);
      showState();
      ctx.speak(questionLine(round.problem));
    }, view.board.drop());
  }

  function onAction() {
    if (busy || dialog) return;
    if (round.phase === 'needTub') {
      round = openTub(round);
      busy = true;
      showState();
      ctx.sound.stopVoice();
      const wait = view.board.openTub();
      ctx.speak('Ten scoops out!');
      ctx.later(() => {
        busy = false;
        showState();
      }, wait);
    } else if (round.phase === 'acting') {
      round = act(round);
      busy = true;
      showState();
      openThen(dropAll)();
    }
  }

  function onChoice(value, btn) {
    if (busy || dialog || !canPick(round, value)) return;
    round = answer(round, value);
    if (round.phase === 'solved') {
      celebrate();
      return;
    }
    ctx.hush();
    ctx.sound.play('nudge');
    replay(btn, 'is-wiggling');
    const hint = hintLevel(round);
    if (hint === 2) {
      busy = true;
      ctx.speak("Let's count!");
      ctx.later(() => ctx.later(() => {
        busy = false;
        showChoices();
        ctx.speak(questionLine(round.problem));
      }, view.board.countOut()), 1300);
    } else {
      ctx.speak(hint === 1 ? 'Hmm, try again!' : revealLine(round.problem));
    }
    showChoices();
  }

  function celebrate() {
    const { problem } = round;
    busy = true;
    ctx.hush();
    tries.push(round.tries);
    ctx.save.progress = recordSolve(ctx.save.progress, level, round.tries);
    if (isLastRound(round)) {
      ctx.save.progress = endVisit(ctx.save.progress, level, mode);
      ctx.save.levels = recordVisit(ctx.save.levels, level, tries);
    }
    ctx.store();
    showState();
    replay(view.burst, 'is-on');
    ctx.sound.play('cheer');
    ctx.speak(praiseLine(problem));
    ctx.later(advance, ctx.reduceMotion() ? CELEBRATE_CALM_MS : CELEBRATE_MS);
  }

  function advance() {
    if (isLastRound(round)) {
      ctx.go('parade', { mode, people: problems.map((p) => ({ customer: p.customer, flavour: p.flavour })) });
      return;
    }
    round = freshRound(problems[round.index + 1], round.index + 1);
    startRound();
  }

  function repeatLine() {
    ctx.speak(round.phase === 'answering' ? questionLine(round.problem) : promptLine(round.problem));
  }

  /* ---------- showing the state ---------- */

  function showState() {
    const { problem, phase } = round;
    const solved = phase === 'solved';
    const done = [...tickets.children];
    done.forEach((ticket, i) => ticket.classList.toggle('is-on', i < round.index + (solved ? 1 : 0)));
    // At level 1 the scoops come first; the sum follows once they have dropped.
    const early = level === 1 && !dropped;
    view.sum.show(solved ? 'solved' : early ? 'start' : 'ask');
    view.customer.classList.toggle('is-happy', solved);
    view.customer.firstChild.src = view.customer.firstChild.src.replace(/-(waiting|happy)\./, solved ? '-happy.' : '-waiting.');
    if (!busy || solved) {
      const opened = problem.regroup && (dropped || problem.mode === 'compare' || (problem.mode === 'plop' && phase !== 'needTub'));
      if (!solved) view.board.settle({ opened, dropped });
      else if (problem.mode === 'dripDrop') view.board.settle({ opened, dropped, solved });
    }
    showDock();
  }

  function showDock() {
    const { problem, phase } = round;
    let buttons = [];
    if (phase === 'solved' || (phase === 'answering' && (dropped || problem.mode === 'compare'))) {
      buttons = problem.choices.map(choiceButton);
    } else if (!busy) buttons = [actionButton()];
    view.dock.replaceChildren(...buttons);
    placeDock();
    showChoices();
  }

  function actionButton() {
    const { problem, phase } = round;
    const tub = phase === 'needTub';
    const hop = problem.mode === 'dripDrop';
    const btn = el('action', { tag: 'button', label: tub ? 'Open the tub' : hop ? 'Hop back' : 'Oh-No!' });
    const arrow = el('action-arrow');
    arrow.innerHTML = hop ? HOP_BACK : DOWN;
    if (tub) btn.append(picture('tub-ten-open', 'action-pic'));
    else btn.append(picture(`scoop-${problem.flavour}-oh`, 'action-pic'), arrow);
    if (!tub && !hop) btn.append(el('action-word', { tag: 'span', text: 'Oh-No!' }));
    onActivate(btn, onAction);
    return btn;
  }

  function choiceButton(n) {
    const btn = el('choice', { tag: 'button', label: String(n), kids: [el('choice-number', { tag: 'span', text: String(n) })] });
    btn.dataset.answer = String(n);
    // Level 1 is for children who do not read numerals yet, so each answer shows its scoops.
    if (level === 1) {
      btn.append(el('choice-scoops', { kids: Array.from({ length: n }, () => picture(`scoop-${round.problem.flavour}`, 'mini-scoop')) }));
    }
    onActivate(btn, () => onChoice(n, btn));
    return btn;
  }

  function showChoices() {
    const reveal = hintLevel(round) === 3;
    for (const btn of view.dock.querySelectorAll('.choice')) {
      const n = Number(btn.dataset.answer);
      const right = n === round.problem.answer;
      const solved = round.phase === 'solved';
      const retry = !right && round.wrongPicks.includes(n);
      btn.classList.toggle('is-waiting', busy && !solved);
      btn.classList.toggle('is-dim', (reveal || solved) && !right);
      btn.classList.toggle('is-reveal', reveal && right && !solved);
      btn.classList.toggle('is-yes', solved && right);
      btn.classList.toggle('is-retry', retry);
      btn.querySelector('.choice-mark')?.remove();
      if ((solved && right) || retry) {
        const mark = el('choice-mark', { tag: 'span' });
        mark.innerHTML = right ? CHECK : RETRY;
        btn.append(mark);
      }
    }
  }

  /* ---------- leaving ---------- */

  function pause() {
    ctx.hush();
    view.board.stopMotion();
  }

  /** Picks the round up from a still picture and says the line again. */
  function resume() {
    if (dialog) return;
    if (round.phase === 'solved') {
      ctx.later(advance, 500);
      return;
    }
    busy = false;
    if (round.phase === 'answering') {
      dropped = round.problem.mode !== 'compare';
      view.sum.checkSplit(2);
    }
    showState();
    repeatLine();
  }

  function openDialog() {
    if (dialog) return;
    pause();
    const stay = el('dialog-stay', { tag: 'button', label: 'Keep playing', kids: [picture(`customer-${round.problem.customer}-happy`)] });
    stay.insertAdjacentHTML('beforeend', PLAY);
    const leave = el('dialog-leave', { tag: 'button', label: 'Stop and go back' });
    leave.innerHTML = HOUSE;
    dialog = el('dialog', { kids: [el('dialog-card', { kids: [stay, leave] })] });
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Keep playing or stop?');
    onActivate(stay, () => {
      dialog.remove();
      dialog = null;
      resume();
    });
    onActivate(leave, () => ctx.go('map'));
    root.append(dialog);
    stay.focus();
    ctx.speak('Keep playing?');
  }

  startRound();
  tickets.setAttribute('role', 'img');
  tickets.setAttribute('aria-label', `${TRIP_LENGTH} customers`);
  return { resize, pause, resume };
}
