/**
 * One round, without any screen code.
 * Miss 1: try again. Miss 2: the game counts it out. Miss 3: it shows the answer.
 */
export function freshRound(problem, index) {
  return {
    problem,
    index,
    misses: 0,
    /** Choices dimmed after a miss; they come back once the game has counted. */
    dimmed: [],
    /** After miss 3 only the right answer can be tapped. */
    revealed: false,
    solved: false,
    /** Hop to: the pad the bunny is on, 0 is the start. */
    hopped: 0,
    /** Order: numbers already in place. */
    placed: [],
  };
}

/** What the child must tap now. */
export function wanted(round) {
  const { problem, placed } = round;
  return problem.activity === 'order' ? problem.sequence[placed.length] : problem.answer;
}

/** Hop to a pad. `path` lists the pads to land on: one by one forward, straight back. */
export function hopTo(round, pad) {
  if (round.solved || round.revealed || pad === round.hopped) return { round, path: [] };
  const path = [];
  if (pad < round.hopped) path.push(pad);
  else for (let p = round.hopped + 1; p <= pad; p += 1) path.push(p);
  return { round: { ...round, hopped: pad }, path };
}

/** @returns {{ round, result: 'ignored'|'wrong'|'step'|'correct' }} */
export function answer(round, value) {
  if (round.solved || round.dimmed.includes(value)) return { round, result: 'ignored' };
  const target = wanted(round);
  const { problem } = round;
  if (value !== target) {
    if (round.revealed) return { round, result: 'ignored' };
    const misses = round.misses + 1;
    const countOut = problem.activity === 'countOut';
    return {
      result: 'wrong',
      round: {
        ...round,
        misses,
        revealed: misses >= 3,
        dimmed: misses === 1 && !countOut ? [value] : [],
        // The game hops the bunny to the right pad while it counts.
        hopped: countOut && misses >= 2 ? target : round.hopped,
      },
    };
  }
  if (problem.activity === 'order' && round.placed.length === 0) {
    return { result: 'step', round: { ...round, placed: [value], dimmed: [] } };
  }
  return {
    result: 'correct',
    round: { ...round, solved: true, placed: problem.sequence || [], dimmed: [] },
  };
}

/** Hop to: tapping the burrow. Before the first hop it is only a reminder. */
export function enterBurrow(round) {
  return round.hopped === 0 ? { round, result: 'ignored' } : answer(round, round.hopped);
}

export const triesOf = (round) => round.misses + 1;
