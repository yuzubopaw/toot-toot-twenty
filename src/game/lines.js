import { numberWords } from '../../shared/numberWords.js';
import { speakDurationMs } from '../../shared/voiceManifest.js';

const capital = (text) => text[0].toUpperCase() + text.slice(1);

/** The question, as it is spoken. */
export function questionLine({ kind, a, b, total }) {
  if (kind === 'join') return `${capital(numberWords(a))} plus ${numberWords(b)}!`;
  return `${capital(numberWords(a))}, and how many make ${numberWords(total)}?`;
}

/** A clip may start a little late and needs a breath after it. */
const BREATH_MS = 150;

/** How long the voice needs, so sounds and rounds wait for it. */
export const speakMs = (text) => speakDurationMs(text) + BREATH_MS;

export const starLine = (level) => `${capital(numberWords(level))} star${level === 1 ? '' : 's'}!`;
