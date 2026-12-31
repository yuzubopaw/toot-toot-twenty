import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseLevel, invitedLevel, recordVisit } from '../../shared/levels.js';
import { MAX_LEVEL } from '../src/game/problems.js';
import { SAVE_KEY, defaultState, load, openStorage, persist, resetProgress } from '../src/app/storage/save.js';

function memory(saved) {
  const mem = new Map();
  if (saved !== undefined) mem.set(SAVE_KEY, typeof saved === 'string' ? saved : JSON.stringify(saved));
  return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
}

const oldSave = (recent) => ({
  v: 1,
  settings: { muted: true, voice: false, motion: 'reduce' },
  progress: { visits: { howMany: 3, countOut: 1, next: 0 }, recent },
  meta: { updatedAt: 5 },
});

describe('test runs', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('neither read nor write the real save with ?save=fresh', () => {
    const real = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal('localStorage', real);
    const storage = openStorage('fresh');
    const state = load(storage);
    state.settings.muted = true;
    expect(persist(state, storage)).toBe(true);
    expect(load(storage).settings.muted).toBe(true);
    for (const call of Object.values(real)) expect(call).not.toHaveBeenCalled();
    expect(openStorage(null)).toBe(real);
  });

  it('play on without a save where the browser forbids storage', () => {
    vi.stubGlobal('localStorage', { setItem() { throw new Error('full'); } });
    const storage = openStorage(null);
    expect(persist(load(storage), storage)).toBe(true);
  });
});

describe('save', () => {
  it('starts at one star and keeps its key', () => {
    expect(SAVE_KEY).toBe('jumpJumpBunny.v1');
    expect(load(memory())).toEqual(defaultState());
    expect(load(memory()).levels.current).toBe(1);
  });

  it('keeps level, visits and practice', () => {
    const storage = memory();
    const state = load(storage);
    state.levels = recordVisit(chooseLevel(state.levels, 3), 3, [1, 1, 1, 1, 1, 2]);
    state.progress.visits.order = 1;
    state.progress.facts['order:1-2-3'] = { seen: 1, first: 1, retry: 0, streak: 1 };
    state.settings.muted = true;
    expect(persist(state, storage)).toBe(true);
    const again = load(storage);
    expect(again.levels).toEqual({ current: 3, visits: { 3: 1 }, good: { 3: 1 } });
    expect(again.progress).toEqual(state.progress);
    expect(again.settings.muted).toBe(true);
  });

  it('gives an old save the level its numbers had reached', () => {
    const early = load(memory(oldSave({ howMany: [1, 1, 2], countOut: [], next: [] })));
    expect(early.levels.current).toBe(1);
    expect(early.settings).toEqual({ muted: true, voice: false, motion: 'reduce' });
    expect(early.progress.visits).toEqual({ howMany: 3, countOut: 1 });
    expect(load(memory(oldSave({ howMany: [4, 1, 1, 2, 1, 1, 1], countOut: [], next: [] }))).levels.current).toBe(2);
    expect(load(memory(oldSave({ howMany: [4, 4, 1, 1, 1, 1], countOut: [], next: [] }))).levels.current).toBe(1);
    // Once saved in the new form, the chosen level wins.
    const storage = memory(oldSave({ howMany: [1, 1, 1, 1, 1, 1] }));
    const state = load(storage);
    state.levels = chooseLevel(state.levels, 1);
    persist(state, storage);
    expect(load(storage).levels.current).toBe(1);
  });

  it('survives broken data', () => {
    for (const bad of ['{', 'null', '[]', '7', { v: 2 }, { v: 1 }, { v: 1, progress: 'x', levels: 9, settings: 4 }]) {
      const state = load(memory(bad));
      expect(state.levels.current).toBe(1);
      expect(state.progress).toEqual({ visits: {}, facts: {} });
    }
    const odd = load(memory({ v: 1, levels: { current: 99, visits: { 9: 4 } }, progress: { visits: { next: -1 }, facts: { a: 3, b: { seen: 'x' } } }, settings: { motion: 'wild' } }));
    expect(odd.levels).toEqual({ current: 1, visits: {}, good: {} });
    expect(odd.progress).toEqual({ visits: {}, facts: {} });
    expect(odd.settings.motion).toBe('auto');
  });

  it('invites to the next level after two good visits, never past the last', () => {
    let { levels } = defaultState();
    levels = recordVisit(levels, 1, [1, 1, 1, 1, 1, 4]);
    levels = recordVisit(levels, 1, [1, 1, 1, 1, 3, 4]);
    expect(invitedLevel(levels, MAX_LEVEL)).toBeNull();
    levels = recordVisit(levels, 1, [2, 2, 2, 2, 2, 2]);
    expect(invitedLevel(levels, MAX_LEVEL)).toBe(2);
    let top = chooseLevel(levels, 4);
    for (let i = 0; i < 3; i += 1) top = recordVisit(top, 4, [1, 1, 1, 1, 1, 1]);
    expect(invitedLevel(top, MAX_LEVEL)).toBeNull();
  });

  it('starts over but keeps the settings', () => {
    const state = load(memory(oldSave({ howMany: [1, 1, 1, 1, 1, 1] })));
    resetProgress(state);
    expect(state.levels.current).toBe(1);
    expect(state.progress.visits).toEqual({});
    expect(state.settings.muted).toBe(true);
  });
});
