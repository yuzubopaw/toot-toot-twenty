import { defaultLevels, normalizeLevels } from '../../../../shared/levels.js';
import { MAX_LEVEL } from '../../game/problems.js';

export const SAVE_KEY = 'jumpJumpBunny.v1';
const MOTIONS = ['auto', 'reduce', 'full'];

export function defaultState() {
  return {
    v: 1,
    settings: { muted: false, voice: true, motion: 'auto' },
    levels: defaultLevels(),
    /** visits: finished visits per activity. facts: see game/facts.js. */
    progress: { visits: {}, facts: {} },
    meta: { updatedAt: 0 },
  };
}

function memoryStorage() {
  const mem = new Map();
  return {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
}

export function defaultStorage() {
  try {
    const ls = globalThis.localStorage;
    const probe = '__jjb_probe';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return memoryStorage();
  }
}

/**
 * Saves from before levels kept a list of tries per activity, and went from
 * 1-5 to 1-10 once five of the last six were quick. The same rule picks the
 * starting level, so a child keeps the numbers they had.
 */
function levelFromOldSave(progress) {
  const wide = Object.values(progress?.recent || {}).some((tries) => {
    const last = Array.isArray(tries) ? tries.slice(-6) : [];
    return last.length === 6 && last.filter((t) => t <= 2).length >= 5;
  });
  return wide ? 2 : 1;
}

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function cleanVisits(raw) {
  return Object.fromEntries(Object.entries(isObject(raw) ? raw : {}).filter(([, n]) => Number.isInteger(n) && n > 0));
}

function cleanFacts(raw) {
  const ok = (f) => isObject(f) && ['seen', 'first', 'retry', 'streak'].every((k) => Number.isInteger(f[k]) && f[k] >= 0);
  return Object.fromEntries(Object.entries(isObject(raw) ? raw : {}).filter(([, fact]) => ok(fact)));
}

export function load(storage = defaultStorage()) {
  const base = defaultState();
  try {
    const saved = JSON.parse(storage.getItem(SAVE_KEY));
    if (!isObject(saved) || saved.v !== 1) return base;
    const { muted, voice, motion } = saved.settings || {};
    return {
      v: 1,
      settings: {
        muted: muted === true,
        voice: voice !== false,
        motion: MOTIONS.includes(motion) ? motion : 'auto',
      },
      levels: normalizeLevels(saved.levels, MAX_LEVEL, levelFromOldSave(saved.progress)),
      progress: { visits: cleanVisits(saved.progress?.visits), facts: cleanFacts(saved.progress?.facts) },
      meta: base.meta,
    };
  } catch {
    return base;
  }
}

export function persist(state, storage = defaultStorage()) {
  try {
    state.meta.updatedAt = Date.now();
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetProgress(state) {
  const { levels, progress } = defaultState();
  Object.assign(state, { levels, progress });
}
