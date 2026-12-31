import { TRIP_LENGTH } from './modes.js';

function firstPhase(problem) {
  if (problem.mode === 'oops' || problem.mode === 'compare') return 'answering';
  return problem.mode === 'plop' && problem.regroup ? 'needTub' : 'acting';
}

/** Phases: needTub -> acting -> answering -> solved. */
export function freshRound(problem, index) {
  return { problem, index, phase: firstPhase(problem), misses: 0, wrongPicks: [], tries: 0 };
}

export function openTub(round) {
  return round.phase === 'needTub' ? { ...round, phase: 'acting' } : round;
}

/** One tap takes everything away. */
export function act(round) {
  return round.phase === 'acting' ? { ...round, phase: 'answering' } : round;
}

/** 1 try again, 2 count it out, 3 show the answer. */
export function hintLevel(round) {
  return Math.min(3, round.misses);
}

export function canPick(round, value) {
  if (round.phase !== 'answering') return false;
  if (hintLevel(round) === 3) return value === round.problem.answer;
  return !round.wrongPicks.includes(value);
}

export function answer(round, value) {
  if (!canPick(round, value)) return round;
  if (value === round.problem.answer) return { ...round, phase: 'solved', tries: round.misses + 1 };
  // Only the first slip of three choices greys its button, so a child is never left with one.
  const wrongPicks = round.misses || round.problem.choices.length < 3 ? round.wrongPicks : [value];
  return { ...round, misses: round.misses + 1, wrongPicks };
}

export function isLastRound(round) {
  return round.index === TRIP_LENGTH - 1;
}
