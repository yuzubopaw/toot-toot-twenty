import { parseGameTestParams } from '../../../shared/testBridge.js';
import { ACTIVITIES_BY_LEVEL, MAX_LEVEL } from '../game/problems.js';

const PLAY_STATES = ['answering', 'miss1', 'count', 'reveal', 'dialog'];
const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

/**
 * The layout gate packs a whole checkpoint into `state`, as in
 * `state=answering%26level%3D4%26mode%3Dorder`. Unpack it into plain parameters.
 */
export function readParams(search) {
  const outer = new globalThis.URLSearchParams(search);
  const packed = outer.get('state');
  if (packed?.includes('&')) {
    for (const [name, value] of new globalThis.URLSearchParams(`state=${packed}`)) outer.set(name, value);
  }
  return parseGameTestParams(`?${outer}`);
}

/** Where the address asks the game to begin: `{ screen, level, activity, checkpoint }`. */
export function startAt({ state, mode, level }, savedLevel = 1) {
  const asked = LEVELS.includes(level) ? level : null;
  const plays = (l) => ACTIVITIES_BY_LEVEL[l].includes(mode);
  if (['title', 'map', 'settings'].includes(state)) return { screen: state, level: asked ?? savedLevel };
  const isPlay = PLAY_STATES.includes(state);
  if (!isPlay && !mode && state !== 'end') return { screen: 'title', level: asked ?? savedLevel };

  // Without a level, take the child's own or the lowest one that has the activity.
  const at = asked ?? [savedLevel, ...LEVELS].find(plays) ?? savedLevel;
  const activity = plays(at) ? mode : ACTIVITIES_BY_LEVEL[at][0];
  if (state === 'end') return { screen: 'parade', level: at, activity };
  return { screen: 'play', level: at, activity, checkpoint: isPlay ? state : 'answering' };
}
