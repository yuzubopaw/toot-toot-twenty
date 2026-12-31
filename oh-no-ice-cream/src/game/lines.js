import { numberWords } from '../../../shared/numberWords.js';

const cap = (text) => text[0].toUpperCase() + text.slice(1);
const say = (n) => cap(numberWords(n));
const scoops = (n) => `${say(n)} ${n === 1 ? 'scoop' : 'scoops'}`;

/** What the voice says when a customer arrives. */
export function promptLine({ mode, start, take, level, regroup }) {
  const minus = numberWords(take);
  if (mode === 'oops') return `${scoops(start)}!`;
  if (mode === 'compare') return `${say(start)}, and ${minus}. How many more?`;
  if (mode === 'dripDrop') return `Start at ${numberWords(start)}. Count back ${minus}.`;
  if (mode === 'tenTrick') return `${say(start)}, take away ${minus}. Make ten!`;
  if (regroup) return `${say(start)}, take away ${minus}. Open a tub!`;
  return level === 4 ? `${say(start)}, take away ${minus}.` : `${scoops(start)}! Take away ${minus}.`;
}

/** The question once the answers are on screen. */
export function questionLine({ mode }) {
  if (mode === 'oops') return 'Oh no! How many fell?';
  if (mode === 'compare') return 'How many more?';
  return mode === 'dripDrop' ? 'Where are we now?' : 'How many are left?';
}

export function praiseLine({ mode, answer }) {
  const n = say(answer);
  if (mode === 'oops') return `${n}! ${n} fell!`;
  if (mode === 'compare') return `${n}! ${n} more!`;
  if (answer === 0) return 'Zero! All gone!';
  return mode === 'dripDrop' ? `${n}! You did it!` : `${n}! ${n} left!`;
}

export function revealLine({ answer }) {
  return `It's ${numberWords(answer)}! Tap ${numberWords(answer)}!`;
}
