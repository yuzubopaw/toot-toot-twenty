import { generateVisit } from './visit.js';

/** One visit: five problems, and how many tries each one took. No timers, no DOM. */
export function startSession({ level, station, seed }) {
  return {
    level,
    station,
    problems: generateVisit({ level, station, seed }),
    index: 0,
    misses: 0,
    closed: [],
    solved: false,
    tries: [],
  };
}

export const currentProblem = (session) => session.problems[session.index];
export const isFinished = (session) => session.solved && session.index === session.problems.length - 1;
export const stopsDone = (session) => session.index + (session.solved ? 1 : 0);

/**
 * What to do after a tap:
 * - `ignored`: solved already, or a choice that is closed or not on offer
 * - `correct`: with `tries` (1 = first time)
 * - otherwise `hint`: 'retry' (miss 1), 'count' (miss 2), 'show' (miss 3)
 * A wrong choice closes. Before the third miss there are always two open ones to choose
 * between: when only the answer would be left, the first wrong one is `reopened`.
 */
export function answer(session, value) {
  const problem = currentProblem(session);
  if (session.solved || session.closed.includes(value) || !problem.choices.includes(value)) return { ignored: true };
  if (value === problem.answer) {
    session.solved = true;
    session.tries.push(session.misses + 1);
    return { correct: true, tries: session.misses + 1, finished: isFinished(session) };
  }
  session.misses += 1;
  session.closed.push(value);
  if (session.misses >= 3) {
    session.closed = problem.choices.filter((n) => n !== problem.answer);
    return { correct: false, hint: 'show' };
  }
  const onlyAnswerLeft = session.closed.length === problem.choices.length - 1;
  return {
    correct: false,
    hint: session.misses === 1 ? 'retry' : 'count',
    ...(onlyAnswerLeft && { reopened: session.closed.shift() }),
  };
}

export function nextProblem(session) {
  if (!session.solved || isFinished(session)) return false;
  session.index += 1;
  session.misses = 0;
  session.closed = [];
  session.solved = false;
  return true;
}

/** One to three stars for the visit; finishing always earns one. */
export function starsFor(tries) {
  const points = tries.reduce((n, t) => n + (t === 1 ? 2 : t === 2 ? 1 : 0), 0);
  if (points >= 8) return 3;
  return points >= 4 ? 2 : 1;
}
