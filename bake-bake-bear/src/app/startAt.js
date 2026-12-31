import { parseGameTestParams } from '../../../shared/testBridge.js';
import { MAX_LEVEL, MODES_BY_LEVEL, isAllowed } from '../game/facts.js';

const PLAY_STATES = ['answering', 'miss1', 'count', 'reveal', 'dialog'];
const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

/**
 * The layout gate packs a whole checkpoint into `state`, as in
 * `state=answering%26level%3D4%26fact%3D6x9`. Unpack it into plain parameters.
 */
export function readParams(search) {
  const outer = new globalThis.URLSearchParams(search);
  const packed = outer.get('state');
  if (packed?.includes('&')) {
    for (const [name, value] of new globalThis.URLSearchParams(`state=${packed}`)) outer.set(name, value);
  }
  return parseGameTestParams(`?${outer}`);
}

/** Where the address asks the game to begin: `{ screen, level, mode, fact, checkpoint }`. */
export function startAt({ state, mode, level, fact }, savedLevel = 1) {
  const asked = LEVELS.includes(level) ? level : null;
  const place = { screen: 'title', level: asked ?? savedLevel, mode: null, fact: null, checkpoint: null };
  if (state === 'end') return { ...place, screen: 'parade', mode: 'plates', ...known(place, mode) };
  if (['title', 'map', 'settings'].includes(state)) return { ...place, screen: state };
  if (!PLAY_STATES.includes(state) && !mode && !fact) return place;

  // Without a level, take the lowest one that has what was asked for.
  const modeAt = (l) => (MODES_BY_LEVEL[l].includes(mode) ? mode : null);
  const fits = (l) => (!mode || modeAt(l)) && (!fact || isAllowed(l, modeAt(l) || 'plates', fact));
  const at = asked ?? (fits(savedLevel) ? savedLevel : LEVELS.find(fits)) ?? savedLevel;
  const playMode = modeAt(at) || 'plates';
  return {
    screen: 'play',
    level: at,
    mode: playMode,
    // The table is the law: a fact outside it is not shown.
    fact: fact && isAllowed(at, playMode, fact) ? fact : null,
    checkpoint: PLAY_STATES.includes(state) ? state : 'answering',
  };
}

function known({ level }, mode) {
  return MODES_BY_LEVEL[level].includes(mode) ? { mode } : {};
}
