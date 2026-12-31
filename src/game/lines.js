import { numberWords } from '../../shared/numberWords.js';

const capital = (text) => text[0].toUpperCase() + text.slice(1);

/** The question, as it is spoken. */
export function questionLine({ kind, a, b, total }) {
  if (kind === 'join') return `${capital(numberWords(a))} plus ${numberWords(b)}!`;
  return `${capital(numberWords(a))}, and how many make ${numberWords(total)}?`;
}

/** About how long the voice needs, so sounds and rounds wait for it. */
export const speakMs = (text) => 450 + text.length * 62;

export const starLine = (level) => `${capital(numberWords(level))} star${level === 1 ? '' : 's'}!`;
