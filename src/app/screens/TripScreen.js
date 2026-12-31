import { numberWords } from '../../../shared/numberWords.js';
import { questionLine, speakMs } from '../../game/lines.js';
import { buildScenes, countSteps, hasRegroup } from '../../game/scenes.js';
import { answer, currentProblem, isFinished, nextProblem, startSession, stopsDone } from '../../game/session.js';
import { STOPS } from '../../game/visit.js';
import { gamesButton, iconButton, muteButton } from '../../ui/buttons.js';
import { celebrate } from '../../ui/Celebrate.js';
import { createChoices } from '../../ui/Choices.js';
import { h } from '../../ui/dom.js';
import { createEquation } from '../../ui/Equation.js';
import { createJourney } from '../../ui/Journey.js';
import { openLeaveDialog } from '../../ui/leaveDialog.js';
import { createStage } from '../../ui/Stage.js';
import { recordFinishedVisit } from '../storage/save.js';
import { createTimers, gameNow } from '../timers.js';

/** A sound first, then the voice, so they do not cover each other. */
const VOICE_AFTER_MS = 350;
/** Only long enough that two fingers do not answer twice. */
const TAP_LOCK_MS = 150;
/** How long each picture stays; making a new ten takes about a second and a half in all. */
const SCENE_MS = { joined: 620, bundle: 650, carried: 500 };
const SCENE_SOUND = { joined: 'couple', bundle: 'bundle', carried: 'couple' };
const REMIND_MS = 14000;
/** Up to this many cars and animals, the voice says every number while counting. */
const SPEAK_EVERY = 10;

export function renderTripScreen(screen, ctx, { level, station, checkpoint = null }) {
  const { sound } = ctx;
  const seed = ctx.nextSeed();
  const session = startSession({ level, station, seed });
  // Three sets, because an answer stops the counting but not the moving train cars.
  const scenesTimers = createTimers();
  const talk = createTimers();
  const flow = createTimers();
  const allTimers = [scenesTimers, talk, flow];
  let scenes = [];
  let lockedUntil = 0;
  let counting = false;
  let dialogOpen = false;

  const equation = createEquation({ onTap: askAgain });
  const stage = createStage({ onTapToken: countToken, onTapBoard: askAgain });
  const choices = createChoices({ onChoose: choose });
  const journey = createJourney({ stops: STOPS });
  screen.append(
    h(
      'div',
      'trip-top',
      muteButton(ctx),
      equation.el,
      h(
        'span',
        'chrome-end',
        gamesButton({ onTap: (href) => askToLeave('games', 'All games', () => { location.href = href; }) }),
        iconButton({ icon: 'home', label: 'Home', id: 'home', onTap: () => askToLeave('home', 'Go home', goHome) }),
      ),
    ),
    h('div', 'trip-main', stage.el, choices.el),
    journey.el,
  );

  const lastScene = () => scenes.length - 1;
  const sayLater = (text) => talk.later(VOICE_AFTER_MS, () => sound.say(text));

  function playScenes(from, done) {
    if (from > lastScene()) {
      done?.();
      return;
    }
    const { name } = scenes[from];
    stage.show(from);
    sound.play(SCENE_SOUND[name]);
    scenesTimers.later(SCENE_MS[name], () => playScenes(from + 1, done));
  }

  /** Show the two trains apart long enough to see and hear them, then let them join. */
  function showJoining() {
    scenesTimers.clearAll();
    stage.show(0, { instant: true });
    const words = questionLine(currentProblem(session));
    scenesTimers.later(Math.min(2600, VOICE_AFTER_MS + speakMs(words) * 0.75), () => playScenes(1));
  }

  function stopTalking() {
    talk.clearAll();
    stage.stopCount();
    counting = false;
  }

  function ask() {
    stopTalking();
    const words = questionLine(currentProblem(session));
    sayLater(words);
    talk.later(REMIND_MS, () => sound.say(words));
  }

  function askAgain() {
    if (session.solved) return;
    sound.play('tap');
    ask();
    if (currentProblem(session).kind === 'join') showJoining();
  }

  function beginRound() {
    const problem = currentProblem(session);
    scenes = buildScenes(problem);
    lockedUntil = gameNow() + TAP_LOCK_MS;
    equation.setProblem(problem, { canReplay: problem.kind === 'join' });
    choices.setProblem(problem);
    stage.setProblem(problem, scenes);
    if (!ctx.isMuted()) sound.preload(questionLine(problem), numberWords(problem.answer), 'Try again!');
    ask();
    if (problem.kind === 'join') showJoining();
  }

  /** Tapping one car or animal says how many there are up to there. */
  function countToken(id) {
    if (session.solved) return;
    if (currentProblem(session).kind === 'join' && (hasRegroup(scenes) || stage.index < lastScene())) {
      askAgain();
      return;
    }
    const step = countSteps(scenes[stage.index]).find((s) => s.id === id);
    stopTalking();
    sound.play('tap');
    stage.count(id, step.total);
    talk.later(150, () => sound.sayNumber(step.total));
    talk.later(1600, stage.stopCount);
  }

  /** After two misses the game counts it out, biggest cars first. A tap on an answer ends it. */
  function countOut() {
    const isJoin = currentProblem(session).kind === 'join';
    if (isJoin) {
      scenesTimers.clearAll();
      stage.show(lastScene());
    }
    const steps = countSteps(scenes[stage.index], { ghostsOnly: !isJoin });
    const sayAll = steps.length <= SPEAK_EVERY;
    counting = true;
    if (sayAll && !ctx.isMuted()) sound.preload(...steps.map(({ total }) => numberWords(total)));

    const next = (i) => {
      if (i === steps.length) {
        sound.say('How many?');
        talk.later(1100, stopTalking);
        return;
      }
      const { id, total, last } = steps[i];
      stage.count(id, total);
      const speak = sayAll || last;
      if (speak) sound.sayNumber(total);
      else sound.play('count', { n: i + 1 });
      talk.later(speak ? Math.max(650, speakMs(numberWords(total))) : 330, () => next(i + 1));
    };
    next(0);
  }

  function showAnswer() {
    const problem = currentProblem(session);
    choices.showAnswer(problem.answer);
    sound.play('sparkle');
    sayLater(`Tap ${numberWords(problem.answer)}!`);
  }

  function choose(value) {
    if (gameNow() < lockedUntil) return;
    const result = answer(session, value);
    if (result.ignored) return;
    lockedUntil = gameNow() + TAP_LOCK_MS;
    stopTalking();
    sound.stopVoice();
    if (result.correct) {
      solve(result);
      return;
    }
    choices.markWrong(value);
    if (result.reopened !== undefined) choices.reopen(result.reopened);
    sound.play('nudge');
    if (result.hint === 'retry') sayLater('Try again!');
    if (result.hint === 'count') {
      counting = true;
      talk.later(700, countOut);
    }
    if (result.hint === 'show') talk.later(500, showAnswer);
  }

  function solve({ tries, finished }) {
    const problem = currentProblem(session);
    const words = numberWords(problem.answer);
    choices.markCorrect(problem.answer);
    equation.solve(problem.answer);
    sound.play('cheer');
    if (tries === 1) talk.later(180, () => sound.play('sparkle'));
    talk.later(VOICE_AFTER_MS, () => sound.sayNumber(problem.answer));
    talk.later(VOICE_AFTER_MS + speakMs(words), () => sound.play('toot'));
    journey.setProgress(stopsDone(session));
    journey.chug();
    journey.addRider(problem.animalA);
    celebrate(screen, { reduced: ctx.reduceMotion(), later: flow.later });

    // The prize is saved now, so leaving during the last cheer does not lose it.
    if (finished) {
      recordFinishedVisit(ctx.save, { level, tries: session.tries });
      ctx.persist();
    }

    scenesTimers.clearAll();
    let picturesMs = 0;
    if (problem.kind === 'join') {
      stage.show(lastScene());
      stage.cheer();
    } else {
      picturesMs = scenes.slice(1).reduce((ms, scene) => ms + SCENE_MS[scene.name], 0);
      playScenes(1, stage.cheer);
    }
    const wait = Math.max(1900, VOICE_AFTER_MS + speakMs(words) + 800, picturesMs + 1100);
    flow.later(wait, () => {
      if (nextProblem(session)) beginRound();
      else ctx.show('end', { level, station, tries: session.tries });
    });
  }

  const goHome = () => ctx.show('title');

  /** The dialog holds the game still and remembers where the child wanted to go. */
  function askToLeave(leaveIcon, leaveLabel, leave) {
    sound.stopVoice();
    // The last sum is solved and saved, so there is nothing left to stay for.
    if (isFinished(session)) {
      leave();
      return;
    }
    sound.play('tap');
    allTimers.forEach((t) => t.pause());
    dialogOpen = true;
    openLeaveDialog(screen, {
      leaveIcon,
      leaveLabel,
      onStay() {
        dialogOpen = false;
        allTimers.forEach((t) => t.resume());
      },
      onLeave: leave,
    });
  }

  function phase() {
    if (dialogOpen) return 'dialog';
    if (session.solved) return 'cheer';
    if (counting) return 'count';
    if (session.misses >= 3) return 'reveal';
    return session.misses === 1 ? 'miss1' : 'answering';
  }

  function lockReason() {
    if (dialogOpen) return 'dialog';
    if (session.solved) return 'cheer';
    return gameNow() < lockedUntil ? 'double-tap' : '';
  }

  function state() {
    const { kind, a, b, total, answer: right, choices: offered } = currentProblem(session);
    const { here, empty } = stage.countPictured();
    return {
      level,
      mode: station,
      round: session.index + 1,
      phase: phase(),
      misses: session.misses,
      inputLocked: lockReason() !== '',
      lockReason: lockReason(),
      visitSeed: seed,
      problem: { kind, a, b, total, level, station },
      equationText: equation.text(),
      picturedCount: here,
      emptySeats: empty,
      // A missing part is only empty seats until it is found.
      logicalCount: kind === 'join' || session.solved ? total : a,
      answer: right,
      choices: [...offered],
    };
  }

  /** `?state=miss1` and the like: get there by answering, as a child would. */
  function playUpTo(point) {
    const { choices: offered, answer: right } = currentProblem(session);
    const wrong = offered.filter((n) => n !== right);
    const misses = { miss1: 1, count: 2, reveal: 3 }[point] || 0;
    for (let i = 0; i < misses; i += 1) {
      lockedUntil = 0;
      choose(wrong[i % wrong.length]);
    }
    if (point === 'count') {
      stopTalking();
      countOut();
    }
    if (point === 'dialog') askToLeave('home', 'Go home', goHome);
  }

  beginRound();
  playUpTo(checkpoint);
  return {
    state,
    stop() {
      allTimers.forEach((t) => t.stop());
      stage.destroy();
    },
  };
}
