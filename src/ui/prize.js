import { art } from './dom.js';

/** A train car or animal from the engine shed. */
export function renderPrize(item) {
  return art(item.art, `prize tint-${item.tint}`);
}
