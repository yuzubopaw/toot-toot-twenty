import { parseGameTestParams } from '../../shared/testBridge.js';
import { MAX_LEVEL, stationsFor } from '../game/stations.js';

/** Points inside a trip that a test can start at. */
const TRIP_STATES = ['answering', 'miss1', 'count', 'reveal', 'dialog'];
const PLAIN_SCREENS = ['title', 'map', 'shed', 'settings'];
const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

/**
 * The layout gate packs a whole checkpoint into `state`, as in
 * `state=answering%26level%3D4%26mode%3Djoin`. Unpack it into plain parameters.
 */
export function readParams(search) {
  const outer = new globalThis.URLSearchParams(search);
  const packed = outer.get('state');
  if (packed?.includes('&')) {
    for (const [name, value] of new globalThis.URLSearchParams(`state=${packed}`)) outer.set(name, value);
  }
  return parseGameTestParams(`?${outer}`);
}

/** Where the address asks the game to begin: `{ screen, level, station, checkpoint }`. */
export function startAt({ state, mode, level }, savedLevel = 1) {
  const has = (l) => stationsFor(l).some((station) => station.id === mode);
  const asked = LEVELS.includes(level) ? level : null;
  // Without a level, take the lowest one that has the station.
  const at = asked ?? (!mode || has(savedLevel) ? savedLevel : LEVELS.find(has)) ?? savedLevel;
  const place = { screen: 'title', level: at, station: has(at) ? mode : 'join', checkpoint: null };
  if (state === 'end' || PLAIN_SCREENS.includes(state)) return { ...place, screen: state };
  if (TRIP_STATES.includes(state)) return { ...place, screen: 'trip', checkpoint: state };
  return mode ? { ...place, screen: 'trip', checkpoint: 'answering' } : place;
}
