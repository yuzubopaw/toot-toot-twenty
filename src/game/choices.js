import { shuffle } from './rng.js';

/** Steps away from the answer, for when the near-misses are used up or out of range. */
const PADDING = [2, -2, 1, -1, 3, -3, 4, -4, 5, -5];

/**
 * `must` near-misses always appear when in range. The rest of the pool is mixed,
 * so the right answer is not always the middle one. `step` is 10 for sums in whole tens,
 * where an answer like 498 would give itself away.
 */
export function makeChoices({ answer, must = [], pool = [], count, min, max, step = 1 }, rng) {
  const used = new Set([answer]);
  const wrong = [];
  const add = (n) => {
    if (wrong.length >= count - 1 || used.has(n) || n < min || n > max) return;
    used.add(n);
    wrong.push(n);
  };
  must.forEach(add);
  shuffle(pool, rng).forEach(add);
  PADDING.forEach((d) => add(answer + d * step));
  // Close to the edge of the range the steps of ten run out.
  PADDING.forEach((d) => add(answer + d));
  return shuffle([answer, ...wrong], rng);
}

export function swapDigits(n) {
  return n >= 10 && n <= 99 ? (n % 10) * 10 + Math.floor(n / 10) : n;
}
