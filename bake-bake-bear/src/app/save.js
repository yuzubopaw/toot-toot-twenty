import { defaultLevels, normalizeLevels } from '../../../shared/levels.js';
import { createEphemeralStorage } from '../../../shared/testBridge.js';
import { MAX_LEVEL, MODES_BY_LEVEL } from '../game/facts.js';

export const SAVE_KEY = 'bakeBakeBear.v1';

export function defaultState() {
  return {
    v: 1,
    settings: { muted: false, voice: true, motion: 'auto' },
    levels: defaultLevels(),
    /** Best stars (1 to 3) for each `level:mode` that was finished. */
    progress: { stars: {} },
    meta: { updatedAt: 0 },
  };
}

/** `fresh` never even looks at the child's own save. */
export function openStorage(kind) {
  if (kind === 'fresh') return createEphemeralStorage();
  try {
    const store = globalThis.localStorage;
    const probe = '__bbb_probe';
    store.setItem(probe, '1');
    store.removeItem(probe);
    return store;
  } catch {
    return createEphemeralStorage();
  }
}

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
export const starKey = (level, mode) => `${level}:${mode}`;
const STAR_KEYS = Object.entries(MODES_BY_LEVEL).flatMap(([level, modes]) => modes.map((mode) => starKey(level, mode)));

function cleanStars(raw) {
  const out = {};
  for (const key of STAR_KEYS) if ([1, 2, 3].includes(raw?.[key])) out[key] = raw[key];
  return out;
}

export function load(storage) {
  const base = defaultState();
  try {
    const saved = JSON.parse(storage.getItem(SAVE_KEY));
    if (!isObject(saved) || saved.v !== 1) return base;
    const { muted, voice, motion } = saved.settings || {};
    return {
      v: 1,
      settings: { muted: muted === true, voice: voice !== false, motion: motion === 'reduce' ? 'reduce' : 'auto' },
      levels: normalizeLevels(saved.levels, MAX_LEVEL),
      progress: { stars: cleanStars(saved.progress?.stars) },
      meta: base.meta,
    };
  } catch {
    return base;
  }
}

export function persist(state, storage) {
  try {
    state.meta.updatedAt = Date.now();
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const starsOf = (state, level, mode) => state.progress.stars[starKey(level, mode)] || 0;

/** Stars are only ever gained. */
export function earnStars(state, level, mode, stars) {
  const key = starKey(level, mode);
  state.progress.stars[key] = Math.max(state.progress.stars[key] || 0, stars);
}

export function resetProgress(state) {
  const { levels, progress } = defaultState();
  Object.assign(state, { levels, progress });
}
