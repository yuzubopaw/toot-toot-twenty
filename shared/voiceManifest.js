import { numberWords } from './numberWords.js';
import { CLIP_MS } from './voiceDurations.js';

/**
 * The recorded voice: which clips exist, and which clips say a given line.
 * `scripts/generate-voice-bank.py` records exactly the clips listed here into
 * `shared/voice-bank/<id>.mp3`, so this file is the only list to edit.
 *
 * A line is always said by clips alone or, when a word has no recording, not by
 * clips at all. The two voices are never mixed inside one line.
 */
const cap = (text) => text[0].toUpperCase() + text.slice(1);
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const plural = (n, one, many = `${one}s`) => (n === 1 ? one : many);

const NUMBERS = [...range(0, 100), 200, 300, 400, 500];
const UP_TO_TEN = range(1, 10);
const PRODUCTS = [...new Set(UP_TO_TEN.flatMap((a) => UP_TO_TEN.map((b) => a * b)))].sort((x, y) => x - y);

/** Whole phrases with a number inside sound smoother than a number glued on. */
const FAMILIES = [
  ['plus', range(1, 100), (w) => `plus ${w}!`],
  ['take_away', range(1, 100), (w) => `Take away ${w}.`],
  ['how_many_make', range(3, 100), (w) => `and how many make ${w}?`],
  // Without the colon the voice says something close to "top six".
  ['tap', range(0, 100), (w) => `Tap: ${w}!`],
  ['fell', range(1, 99), (w) => `${cap(w)} fell!`],
  ['left', range(1, 99), (w) => `${cap(w)} left!`],
  ['more', range(1, 40), (w) => `${cap(w)} more!`],
  ['and', range(1, 60), (w) => `and ${w}.`],
  ['count_back', [...UP_TO_TEN, 20, 30], (w) => `Count back ${w}.`],
  ['scoops', range(1, 100), (w, n) => `${cap(w)} ${plural(n, 'scoop')}!`],
  ['hop_to', UP_TO_TEN, (w) => `Hop to ${w}, then tap the burrow!`],
  ['hops', UP_TO_TEN, (w, n) => `${cap(w)} ${plural(n, 'hop')}!`],
  ['stars', range(1, 5), (w, n) => `${cap(w)} ${plural(n, 'star')}!`],
  ['cupcakes', PRODUCTS, (w, n) => `${cap(w)} ${plural(n, 'cupcake')}!`],
  ['is', PRODUCTS, (w) => `is ${w}!`],
  ['of', UP_TO_TEN, (w) => `of ${w}.`],
  ['times', UP_TO_TEN, (w) => `times ${w}!`],
  ['how_many_plates_of', UP_TO_TEN, (w) => `How many plates of ${w}?`],
  ['how_many_boxes_of', [10], (w) => `How many boxes of ${w}?`],
];

/**
 * Pieces from the middle of a sentence. `before` is a word recorded after the
 * piece and then cut away, so the voice does not drop as if the sentence ended.
 * It must start with "t": the tongue stops the air there, which leaves a short
 * silence to cut in.
 */
const MIDDLE_FAMILIES = [
  ['plates', UP_TO_TEN, (w, n) => `${cap(w)} ${plural(n, 'plate')}`, 'today.'],
  ['rows', UP_TO_TEN, (w, n) => `${cap(w)} ${plural(n, 'row')}`, 'today.'],
  ['jumps', UP_TO_TEN, (w, n) => `${cap(w)} ${plural(n, 'jump')}`, 'today.'],
  ['boxes', UP_TO_TEN, (w, n) => `${cap(w)} ${plural(n, 'box', 'boxes')}`, 'today.'],
  ['times', UP_TO_TEN, (w) => `times ${w}`, 'today.'],
];
const MIDDLES = [
  ['plus', 'ten!'],
  // Not cut: the voice would swallow the "k" before a "t".
  ['and how many make,'], ['Tap:', 'ten!'], ['Start at', 'ten.'], ["It's", 'ten!'],
  ['Take away', 'ten.'], ['and', 'ten.'],
];

const PHRASES = [
  // Every game
  'Try again!', 'New stars!', 'How many?', 'Yes!', "Let's count!", 'Keep playing?', 'Now you tap it!',
  'Hooray! New stars for you!', 'Ooh! Try the sparkly one!', 'You did it!',
  // Toot-Toot Express
  'All aboard!', 'Hooray! Sunny Station!',
  'Join them!', 'Sunny Express!', 'Make ten and twenty!', 'Make one hundred!', 'Hundred yard!',
  // Jump-Jump Bunny
  'How many bunnies?', 'Hop to the number!', 'What comes next?', 'What comes first?', 'How many carrots?',
  'Smallest to biggest!', 'Tap the smallest!', 'Which has more?', 'Or the same?', 'The same!', 'is more!',
  'Keep hopping!', 'Hop back!', 'Tap the burrow!', 'They are the same! Tap here!',
  'This one has more! Tap it!', 'Hooray! Great counting!',
  ...['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'sevens', 'eights', 'nines', 'tens'].map((s) => `Count in ${s}!`),
  // Oh-No Ice Cream
  'What shall we play?', 'Hooray! Ice cream for everyone!', 'Ten scoops out!', 'Hmm, try again!', 'None left.',
  'Oh no! How many fell?', 'How many more?', 'Where are we now?', 'How many are left?', 'Make ten!',
  'Open a tub!', 'All gone!',
  // Bake-Bake Bear
  'Bake-Bake Bear!', 'What shall we bake?', 'Hooray! Cupcakes for everyone!', 'Cupcake plates!', 'Muffin trays!',
  'Skip jumps!', 'How many groups?', 'How many cupcakes?', 'Where do we land?', 'Yummy!', 'Great baking!',
];

const slug = (text) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function listClips() {
  const clips = [];
  for (const n of NUMBERS) {
    clips.push({ id: `num_${n}`, text: `${cap(numberWords(n))}.`, number: true });
    // The same number with more of the sentence to come.
    clips.push({ id: `lead_${n}`, text: `${cap(numberWords(n))},`, number: true });
  }
  for (const n of range(1, 4)) {
    clips.push({ id: `hundred_and_${n}`, text: `${cap(numberWords(n * 100))} and`, before: 'ten.', number: true });
  }
  for (const [name, ns, say] of FAMILIES) {
    for (const n of ns) clips.push({ id: `${name}_${n}`, text: say(numberWords(n), n) });
  }
  for (const [name, ns, say, before] of MIDDLE_FAMILIES) {
    for (const n of ns) clips.push({ id: `mid_${name}_${n}`, text: say(numberWords(n), n), before });
  }
  for (const [text, before] of MIDDLES) clips.push({ id: `mid_${slug(text)}`, text, before });
  for (const text of PHRASES) clips.push({ id: slug(text), text });
  return clips;
}

/** `{ id, text, before? }` for every recording. */
export const VOICE_CLIPS = Object.freeze(listClips());

/* ---------- from a line to its clips ---------- */

const SMALL = new Map(range(0, 19).map((n) => [numberWords(n), n]));
const TENS = new Map(range(2, 9).map((t) => [numberWords(t * 10), t * 10]));

/** 0..99 starting at word `i`, as `[value, next]`, or null. */
function smallNumberAt(words, i) {
  if (SMALL.has(words[i])) return [SMALL.get(words[i]), i + 1];
  if (!TENS.has(words[i])) return null;
  const tens = TENS.get(words[i]);
  const ones = SMALL.get(words[i + 1]);
  return ones >= 1 && ones <= 9 ? [tens + ones, i + 2] : [tens, i + 1];
}

function numberAt(words, i) {
  if (/^\d+$/.test(words[i])) return [Number(words[i]), i + 1];
  const head = smallNumberAt(words, i);
  if (!head || words[head[1]] !== 'hundred' || head[0] < 1 || head[0] > 9) return head;
  const hundreds = head[0] * 100;
  const after = head[1] + 1;
  const rest = smallNumberAt(words, words[after] === 'and' ? after + 1 : after);
  return rest && rest[0] > 0 ? [hundreds + rest[0], rest[1]] : [hundreds, after];
}

/** Lower-case words, `#7` for numbers and `.` where a sentence ends. */
function tokenize(text) {
  const words = String(text).toLowerCase().replace(/’/g, "'").match(/\d+|[a-z]+(?:'[a-z]+)*|[.!?]+|[^\s\w'.!?-]/g) || [];
  const tokens = [];
  for (let i = 0; i < words.length;) {
    const found = numberAt(words, i);
    if (found) {
      tokens.push(`#${found[0]}`);
      i = found[1];
      continue;
    }
    if (/^[.!?]/.test(words[i])) tokens.push('.');
    // A comma keeps "twenty, one" apart above; after that it says nothing.
    else if (!/^[,;:]$/.test(words[i])) tokens.push(words[i]);
    i += 1;
  }
  while (tokens[tokens.length - 1] === '.') tokens.pop();
  return tokens;
}

/** Phrase -> its recordings: `end` closes a sentence, `middle` leads on. */
let phraseIndex = null;
let longest = 0;

function phrases() {
  if (phraseIndex) return phraseIndex;
  phraseIndex = new Map();
  for (const { id, text, before, number } of VOICE_CLIPS) {
    if (number) continue;
    const tokens = tokenize(text);
    const key = tokens.join(' ');
    phraseIndex.set(key, { ...phraseIndex.get(key), [before ? 'middle' : 'end']: id });
    longest = Math.max(longest, tokens.length);
  }
  return phraseIndex;
}

function numberClips(n, isEnd) {
  const kind = isEnd ? 'num' : 'lead';
  if (n <= 100 || (n <= 500 && n % 100 === 0)) return [`${kind}_${n}`];
  if (n < 500) return [`hundred_and_${Math.floor(n / 100)}`, `${kind}_${n % 100}`];
  return null;
}

const endsAt = (tokens, i) => i === tokens.length || tokens[i] === '.';

/** Clips for tokens `i` onwards: the longest recording first, else null. */
function clipsFrom(tokens, i, dead) {
  if (i === tokens.length) return [];
  if (dead.has(i)) return null;
  if (tokens[i] === '.') return clipsFrom(tokens, i + 1, dead);
  const known = phrases();
  for (let size = Math.min(longest, tokens.length - i); size > 0; size -= 1) {
    const takes = known.get(tokens.slice(i, i + size).join(' '));
    const rest = takes && clipsFrom(tokens, i + size, dead);
    if (rest) return [(endsAt(tokens, i + size) ? takes.end || takes.middle : takes.middle || takes.end), ...rest];
  }
  if (tokens[i][0] === '#') {
    const own = numberClips(Number(tokens[i].slice(1)), endsAt(tokens, i + 1));
    const rest = own && clipsFrom(tokens, i + 1, dead);
    if (rest) return [...own, ...rest];
  }
  dead.add(i);
  return null;
}

/**
 * The clip ids that say `text`, in order, or null when any word of it has no
 * recording. Pure: the same line always gives the same clips.
 */
export function resolveVoiceClips(text) {
  const tokens = tokenize(text ?? '');
  return tokens.length ? clipsFrom(tokens, 0, new Set()) : null;
}

/** How long `text` takes to say: exact for recorded lines, else a fair guess. */
export function speakDurationMs(text) {
  const clips = resolveVoiceClips(text);
  if (clips?.every((id) => CLIP_MS[id])) return clips.reduce((ms, id) => ms + CLIP_MS[id], 0);
  return 450 + String(text ?? '').length * 62;
}
