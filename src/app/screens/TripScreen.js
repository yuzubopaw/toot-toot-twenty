import { numberWords } from '../../../shared/numberWords.js';
import { questionLine, speakMs } from '../../game/lines.js';
import { buildScenes, countSteps, hasRegroup } from '../../game/scenes.js';
import { answer, currentProblem, isFinished, nextProblem, startSession, stopsDone } from '../../game/session.js';
import { STOPS } from '../../game/visit.js';
import { iconButton, muteButton } from '../../ui/buttons.js';
import { celebrate } from '../../ui/Celebrate.js';
import { createChoices } from '../../ui/Choices.js';
import { h } from '../../ui/dom.js';
import { createEquation } from '../../ui/Equation.js';
import { createJourney } from '../../ui/Journey.js';
import { openLeaveDialog } from '../../ui/leaveDialog.js';
import { createStage } from '../../ui/Stage.js';
import { recordFinishedVisit } from '../storage/save.js';
import { createTimers } from '../timers.js';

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

export function renderTripScreen(screen, ctx, { level, station }) {
  const { sound } = ctx;
  const session = startSession({ level, station, seed: Date.now() });
  // Three sets, because an answer stops the counting but not the moving train cars.
  const scenesTimers = createTimers();
  const talk = createTimers();
  const flow = createTimers();
  const allTimers = [scenesTimers, talk, flow];
  let scenes = [];
  let lockedUntil = 0;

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
      iconButton({ icon: 'home', label: 'Home', onTap: goHome }),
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
    lockedUntil = Date.now() + TAP_LOCK_MS;
    equation.setProblem(problem, { canReplay: problem.kind === 'join' });
    choices.setProblem(problem);
    stage.setProblem(problem, scenes);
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
    talk.clearAll();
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

    const next = (i) => {
      if (i === steps.length) {
        sound.say('How many?');
        talk.later(1100, stage.stopCount);
        return;
      }
      const { id, total, last } = steps[i];
      stage.count(id, total);
      const speak = sayAll || last;
      if (speak) sound.sayNumber(total);
      else sound.play('count', { n: i + 1 });
      talk.later(speak ? Math.max(650, speakMs(numberWords(total)) * 0.9) : 330, () => next(i + 1));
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
    if (Date.now() < lockedUntil) return;
    const result = answer(session, value);
    if (result.ignored) return;
    lockedUntil = Date.now() + TAP_LOCK_MS;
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
    if (result.hint === 'count') talk.later(700, countOut);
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

  function goHome() {
    if (isFinished(session)) {
      ctx.show('title');
      return;
    }
    allTimers.forEach((t) => t.pause());
    sound.stopVoice();
    openLeaveDialog(screen, {
      onStay: () => allTimers.forEach((t) => t.resume()),
      onLeave: () => ctx.show('title'),
    });
  }

  beginRound();
  return () => {
    allTimers.forEach((t) => t.stop());
    stage.destroy();
  };
}
