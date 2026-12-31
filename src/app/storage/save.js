import { defaultLevels, normalizeLevels, recordVisit } from '../../../shared/levels.js';
import { awardCollectible } from '../../game/collectibles.js';
import { MAX_LEVEL } from '../../game/stations.js';

/** The name is from the first version; it stays so old saves keep working. */
export const SAVE_KEY = 'tootTootTwenty.v1';

export function defaultState() {
  return {
    v: 1,
    settings: { muted: false, voice: true, motion: 'auto' },
    // Progress of the older game. Only `tripsCompleted` still grows.
    mastery: { highestRouteUnlocked: 1, tripsCompleted: 0 },
    levels: defaultLevels(),
    collection: { unlockedIds: [], nextIndex: 0 },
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

let fallbackStorage = null;

function defaultStorage() {
  try {
    const probe = '__toot_probe';
    globalThis.localStorage.setItem(probe, '1');
    globalThis.localStorage.removeItem(probe);
    return globalThis.localStorage;
  } catch {
    fallbackStorage ||= memoryStorage();
    return fallbackStorage;
  }
}

/** Start level for a save from before there were levels. */
export function levelFromOldProgress(mastery) {
  const route = Number(mastery?.highestRouteUnlocked) || 1;
  return Math.min(3, Math.max(1, Math.floor(route)));
}

function safeCollection(raw) {
  const unlockedIds = Array.isArray(raw?.unlockedIds) ? raw.unlockedIds.filter((id) => typeof id === 'string') : [];
  const next = raw?.nextIndex;
  return { unlockedIds, nextIndex: Number.isInteger(next) && next >= 0 ? next : unlockedIds.length };
}

export function load(storage = defaultStorage()) {
  try {
    const saved = JSON.parse(storage.getItem(SAVE_KEY));
    if (!saved || saved.v !== 1) return defaultState();
    const base = defaultState();
    return {
      ...base,
      ...saved,
      settings: { ...base.settings, ...saved.settings },
      mastery: { ...base.mastery, ...saved.mastery },
      levels: normalizeLevels(saved.levels, MAX_LEVEL, levelFromOldProgress(saved.mastery)),
      collection: safeCollection(saved.collection),
      meta: { ...base.meta, ...saved.meta },
    };
  } catch {
    return defaultState();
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

/** A finished visit: count it for the level and add the next prize to the shed. */
export function recordFinishedVisit(state, { level, tries }) {
  state.levels = recordVisit(state.levels, level, tries);
  state.mastery.tripsCompleted = (Number(state.mastery.tripsCompleted) || 0) + 1;
  awardCollectible(state.collection);
  return state;
}

/** Start again from level 1 with an empty shed. Sound and motion choices stay. */
export function resetAll(state) {
  const settings = state.settings;
  return Object.assign(state, defaultState(), { settings });
}
