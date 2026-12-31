import { describe, expect, it } from 'vitest';
import { chooseLevel, invitedLevel, recordVisit } from '../../shared/levels.js';
import { defaultState, load, persist, resetProgress, SAVE_KEY } from '../src/app/storage/save.js';

function storage(value) {
  const mem = value === undefined ? {} : { [SAVE_KEY]: typeof value === 'string' ? value : JSON.stringify(value) };
  return {
    getItem: (k) => mem[k] ?? null,
    setItem: (k, v) => {
      mem[k] = String(v);
    },
  };
}

const oldSave = {
  v: 1,
  settings: { muted: true, voice: false, motion: 'reduce', unlockAll: true },
  progress: {
    band: { plop: 'B', dripDrop: 'A', oops: 'A', tenTrick: 'D' },
    recent: { plop: [1, 2], dripDrop: [], oops: [], tenTrick: [] },
    visits: { plop: 5, dripDrop: 1, oops: 0, tenTrick: 0, sampler: 0 },
    bandVisits: { plop: { C: 0 } },
    stars: { plop: 3, dripDrop: 1, oops: 0, tenTrick: 0, sampler: 2 },
    unlocked: { tenTrick: false, sampler: false },
  },
  meta: { updatedAt: 5 },
};

describe('save', () => {
  it('starts a new child at level 1 with nothing earned', () => {
    const state = load(storage());
    expect(SAVE_KEY).toBe('ohNoIceCream.v1');
    expect(state.levels).toEqual({ current: 1, visits: {}, good: {} });
    expect(state.settings).toEqual({ muted: false, voice: true, motion: 'auto' });
  });

  it('remembers the level, the visits and the invitation', () => {
    const store = storage();
    const state = load(store);
    state.levels = recordVisit(recordVisit(state.levels, 1, [1, 1, 2, 2, 4]), 1, [1, 1, 1, 1, 1]);
    persist(state, store);
    expect(invitedLevel(load(store).levels, 4)).toBe(2);
    state.levels = chooseLevel(state.levels, 4);
    persist(state, store);
    expect(load(store).levels).toEqual({ current: 4, visits: { 1: 2 }, good: { 1: 2 } });
  });

  it('brings an old save to a fitting level and keeps what was earned', () => {
    const store = storage(oldSave);
    const state = load(store);
    expect(state.levels.current).toBe(2);
    expect(state.settings).toEqual({ muted: true, voice: false, motion: 'reduce' });
    expect(state.progress.modeStars[2]).toEqual({ plop: 3, dripDrop: 1 });
    expect(state.progress).toMatchObject({ band: oldSave.progress.band, stars: oldSave.progress.stars, visits: oldSave.progress.visits });
    persist(state, store);
    expect(load(store).progress).toEqual(state.progress);
    expect(load(store).levels).toEqual(state.levels);
  });

  it('takes a child who already went through ten to the last step of level 3', () => {
    const state = load(storage({ ...oldSave, progress: { ...oldSave.progress, visits: { tenTrick: 2 } } }));
    expect(state.levels.current).toBe(3);
    expect(state.progress.substage[3]).toBe('c');
  });

  it('survives broken saves and blocked storage', () => {
    for (const bad of ['{', 'null', '7', { v: 2 }, { v: 1 }, { v: 1, progress: 'x', levels: 3 }, { v: 1, levels: { current: 9 } }]) {
      const state = load(storage(bad));
      expect(state.levels.current).toBe(1);
      expect(state.progress.substage[1]).toBe('a');
    }
    const blocked = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
    };
    expect(load(blocked)).toEqual(defaultState());
    expect(persist(defaultState(), blocked)).toBe(false);
  });

  it('resets progress and level but keeps the settings', () => {
    const state = resetProgress(load(storage(oldSave)));
    expect(state.levels.current).toBe(1);
    expect(state.progress).toEqual(defaultState().progress);
    expect(state.settings.muted).toBe(true);
  });
});
