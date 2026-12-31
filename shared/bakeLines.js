import { numberWords } from './numberWords.js';

/**
 * Everything Bake-Bake Bear says. The lines live beside the voice bank because
 * each one must be made of recorded clips; `shared/tests` checks every fact.
 */
const cap = (text) => text[0].toUpperCase() + text.slice(1);
const word = (n) => cap(numberWords(n));
const GROUPS = Object.freeze({ plates: 'plate', trays: 'row', jumps: 'jump', boxes: 'plate' });

/** Tens always come in the ten-cupcake box, so they are named after it. */
const groupName = (mode, b) => (b === 10 && (mode === 'plates' || mode === 'boxes') ? 'box' : GROUPS[mode]);
const plural = (name, n) => (n === 1 ? name : `${name}${name === 'box' ? 'es' : 's'}`);

const STEP_NAMES = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'sevens', 'eights', 'nines', 'tens'];

export const BAKE_LINES = Object.freeze({
  title: 'Bake-Bake Bear!',
  map: 'What shall we bake?',
  invited: 'Ooh! Try the sparkly one!',
  retry: 'Try again!',
  count: "Let's count!",
  yourTurn: 'Now you tap it!',
  parade: 'Hooray! Cupcakes for everyone!',
  paradeInvited: 'Hooray! New stars for you!',
  leave: 'Keep playing?',
});

export const BAKE_MODE_NAMES = Object.freeze({
  plates: 'Cupcake plates!',
  trays: 'Muffin trays!',
  jumps: 'Skip jumps!',
  boxes: 'How many groups?',
});

export const bakeStarLine = (level) => `${word(level)} star${level === 1 ? '' : 's'}!`;

/** The question for `a` groups of `b`. */
export function bakePromptLine({ mode, a, b }) {
  const name = groupName(mode, b);
  if (mode === 'boxes') return `${word(a * b)} ${plural('cupcake', a * b)}. How many ${plural(name, 2)} of ${numberWords(b)}?`;
  const groups = `${word(a)} ${plural(name, a)} of ${numberWords(b)}.`;
  return `${groups} ${mode === 'jumps' ? 'Where do we land?' : 'How many cupcakes?'}`;
}

/** Said before a skip count: "Count in twos!" */
export const bakeCountInLine = (b) => `Count in ${STEP_NAMES[b]}!`;

/** "Three times two!", for a tap on the equation. */
export const bakeFactLine = ({ a, b }) => `${word(a)} times ${numberWords(b)}!`;

export const bakeRevealLine = (answer) => `Tap ${numberWords(answer)}!`;

export function bakePraiseLine({ mode, a, b }) {
  const answer = mode === 'boxes' ? a : a * b;
  return `${word(answer)}! ${word(a)} times ${numberWords(b)} is ${numberWords(a * b)}!`;
}
