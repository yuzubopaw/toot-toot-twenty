/**
 * One round, without any screen code.
 * Miss 1: try again. Miss 2: the game counts it out. Miss 3: it shows the answer.
 */
export function freshRound(problem, index) {
  return {
    problem,
    index,
    phase: 'answering',
    misses: 0,
    /** Cannot be tapped until the game has counted. */
    disabled: [],
    /** Looks tried but can be tapped again: with two choices there is no other. */
    tried: [],
  };
}

/**
 * `result` is `ignored`, `wrong`, `hint` (a wrong tap while the answer already
 * glows; it costs nothing) or `correct`.
 */
export function answer(round, value) {
  const { problem, phase } = round;
  if (phase === 'cheer' || round.disabled.includes(value)) return { round, result: 'ignored' };
  if (value === problem.answer) {
    return { result: 'correct', round: { ...round, phase: 'cheer', disabled: [], tried: [] } };
  }
  if (phase === 'reveal') return { round, result: 'hint' };
  const misses = round.misses + 1;
  const first = misses === 1;
  const spare = problem.choices.length > 2;
  return {
    result: 'wrong',
    round: {
      ...round,
      misses,
      phase: ['miss1', 'count', 'reveal'][misses - 1],
      disabled: first && spare ? [value] : [],
      tried: first && !spare ? [value] : [],
    },
  };
}

/** The game has counted to the end; the child has another go. */
export const counted = (round) => (round.phase === 'count' ? { ...round, phase: 'answering' } : round);

export const triesOf = (round) => round.misses + 1;

/** One to three stars for a finished visit. There is always at least one. */
export function starsFor(tries) {
  const quick = tries.filter((t) => t <= 2).length;
  if (quick >= tries.length) return 3;
  return quick * 2 >= tries.length ? 2 : 1;
}
