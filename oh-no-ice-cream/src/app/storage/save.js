import { normalizeLevels } from '../../../../shared/levels.js';
import { createEphemeralStorage } from '../../../../shared/testBridge.js';
import { MAX_LEVEL } from '../../game/modes.js';
import { normalizeProgress, startFromOldSave } from '../../game/progress.js';

export const SAVE_KEY = 'ohNoIceCream.v1';
const MOTIONS = ['auto', 'reduce', 'full'];

function readState(raw) {
  const isOld = raw.progress && !raw.levels;
  const start = isOld ? startFromOldSave(raw.progress) : { level: 1, progress: raw.progress };
  return {
    v: 1,
    settings: {
      muted: Boolean(raw.settings?.muted),
      voice: raw.settings?.voice !== false,
      motion: MOTIONS.includes(raw.settings?.motion) ? raw.settings.motion : 'auto',
    },
    levels: normalizeLevels(raw.levels, MAX_LEVEL, start.level),
    progress: normalizeProgress(start.progress),
    meta: { updatedAt: Number(raw.meta?.updatedAt) || 0 },
  };
}

export function defaultState() {
  return readState({});
}

/** `fresh` never even looks at the child's own save. */
export function openStorage(kind) {
  if (kind === 'fresh') return createEphemeralStorage();
  // Safari can throw on the bare read when storage is blocked.
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function load(storage) {
  try {
    const raw = JSON.parse(storage.getItem(SAVE_KEY));
    return raw?.v === 1 ? readState(raw) : defaultState();
  } catch {
    return defaultState();
  }
}

/** Without storage the game still plays; it just forgets on reload. */
export function persist(state, storage) {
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
  return Object.assign(state, { levels, progress });
}
