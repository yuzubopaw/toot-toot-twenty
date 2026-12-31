import { parseGameTestParams } from '../../../shared/testBridge.js';
import { MAX_LEVEL, MODES_BY_LEVEL } from '../game/modes.js';

/** Points inside a visit that a test can start at. */
const PLAY_STATES = ['answering', 'miss1', 'count', 'reveal', 'dialog'];
const PLAIN_SCREENS = ['title', 'map', 'settings'];
const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

/** The short names used in addresses and in the test state. */
const SHORT_NAMES = Object.freeze({ plop: 'plop', oops: 'oops', dripDrop: 'drip', tenTrick: 'ten', compare: 'twin' });
export const shortName = (mode) => SHORT_NAMES[mode] || null;
const modeFrom = (name) => Object.keys(SHORT_NAMES).find((mode) => mode === name || SHORT_NAMES[mode] === name) || null;

/**
 * The layout gate packs a whole checkpoint into `state`, as in
 * `state=answering%26level%3D4%26mode%3Dtwin`. Unpack it into plain parameters.
 */
export function readParams(search) {
  const outer = new globalThis.URLSearchParams(search);
  const packed = outer.get('state');
  if (packed?.includes('&')) {
    for (const [name, value] of new globalThis.URLSearchParams(`state=${packed}`)) outer.set(name, value);
  }
  return parseGameTestParams(`?${outer}`);
}

/** Where the address asks the game to begin: `{ screen, level, mode, checkpoint }`. */
export function startAt({ state, mode: name, level }, savedLevel = 1) {
  const mode = modeFrom(name);
  const has = (l) => MODES_BY_LEVEL[l].includes(mode);
  const asked = LEVELS.includes(level) ? level : null;
  // Without a level, take the lowest one that has the mode.
  const at = asked ?? (!mode || has(savedLevel) ? savedLevel : LEVELS.find(has));
  const place = { screen: 'title', level: at, mode: has(at) ? mode : 'plop', checkpoint: null };
  if (state === 'end') return { ...place, screen: 'parade' };
  if (PLAIN_SCREENS.includes(state)) return { ...place, screen: state };
  if (PLAY_STATES.includes(state)) return { ...place, screen: 'play', checkpoint: state };
  return mode ? { ...place, screen: 'play', checkpoint: 'answering' } : place;
}
