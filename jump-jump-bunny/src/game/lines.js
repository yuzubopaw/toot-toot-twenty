import { numberWords } from '../../../shared/numberWords.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const word = (n) => cap(numberWords(n));
const STEP_NAMES = { 2: 'twos', 5: 'fives', 10: 'tens' };

export const ACTIVITY_NAMES = Object.freeze({
  howMany: 'How many bunnies?',
  countOut: 'Hop to the number!',
  next: 'What comes next?',
  tenFrames: 'How many carrots?',
  order: 'Smallest to biggest!',
  compare: 'Which has more?',
});

export const LEVEL_LINES = Object.freeze({ 1: 'One star!', 2: 'Two stars!', 3: 'Three stars!', 4: 'Four stars!' });

export function promptLine(problem, index = 0) {
  switch (problem.activity) {
    case 'countOut':
      return `Hop to ${numberWords(problem.answer)}, then tap the burrow!`;
    case 'next': {
      const ask = problem.hidden === 0 ? 'What comes first?' : 'What comes next?';
      return problem.step > 1 ? `Count in ${STEP_NAMES[problem.step]}! ${ask}` : ask;
    }
    case 'order':
      return index === 0 ? 'Smallest to biggest! Tap the smallest.' : 'Tap the smallest!';
    case 'compare':
      return 'Which has more? Or the same?';
    default:
      return ACTIVITY_NAMES[problem.activity];
  }
}

export function winLine(problem) {
  switch (problem.activity) {
    case 'countOut':
      return `${word(problem.answer)} ${problem.answer === 1 ? 'hop' : 'hops'}!`;
    case 'next':
      return `${word(problem.answer)}!`;
    case 'order':
      return `${problem.sequence.map(word).join(', ')}!`;
    case 'compare':
      return problem.answer === 'same' ? 'The same!' : `${word(Math.max(problem.a, problem.b))} is more!`;
    default:
      return `${word(problem.answer)}! Yes!`;
  }
}

/** Every number the game says while it counts a problem out. */
export function countedNumbers(problem) {
  const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
  switch (problem.activity) {
    case 'next':
      return problem.stones;
    case 'order':
      return problem.sequence;
    case 'compare': {
      const most = Math.max(problem.a, problem.b);
      return most <= 10 ? upTo(most) : [...upTo(9), ...upTo(Math.floor(most / 10)).map((n) => n * 10)];
    }
    case 'tenFrames': {
      const tens = Math.floor(problem.n / 10);
      return [...upTo(tens).map((n) => n * 10), ...upTo(problem.n % 10).map((n) => tens * 10 + n)];
    }
    default:
      return upTo(problem.answer);
  }
}

/** Said after a first miss. `value` is what the child gave. */
export function retryLine(problem, value) {
  if (problem.activity !== 'countOut') return 'Try again!';
  return value < problem.answer ? 'Keep hopping!' : 'Hop back!';
}

/** Said when the answer is glowing. */
export function showLine(problem, target) {
  if (problem.activity === 'countOut') return 'Tap the burrow!';
  if (problem.activity === 'compare') return target === 'same' ? 'They are the same! Tap here!' : 'This one has more! Tap it!';
  return `Tap ${numberWords(target)}!`;
}
