/** Seeded RNG used by tests and trips. */
export { createMulberry32 as mulberry32 } from '../../../shared/testBridge.js';

export function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const swap = a[i];
    a[i] = a[j];
    a[j] = swap;
  }
  return a;
}

export function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}
