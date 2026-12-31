import { h } from './dom.js';

/** The painted world behind every screen: sky, two rows of hills, flowers in front. */
export function createScenery() {
  const el = h('div', 'scenery', h('div', 'hills-far'), h('div', 'hills-near'), h('div', 'grass'));
  el.setAttribute('aria-hidden', 'true');
  return el;
}
