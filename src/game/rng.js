/** Small seeded random generator: the same seed always gives the same visit. */
export { createMulberry32 as mulberry32 } from '../../shared/testBridge.js';

export const pick = (list, rng) => list[Math.floor(rng() * list.length)];

export function shuffle(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
