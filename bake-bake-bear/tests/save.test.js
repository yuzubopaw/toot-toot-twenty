import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseLevel, invitedLevel, recordVisit } from '../../shared/levels.js';
import { SAVE_KEY, defaultState, earnStars, load, openStorage, persist, resetProgress, starsOf } from '../src/app/save.js';
import { MAX_LEVEL } from '../src/game/facts.js';

function memory(saved) {
  const mem = new Map();
  if (saved !== undefined) mem.set(SAVE_KEY, typeof saved === 'string' ? saved : JSON.stringify(saved));
  return { getItem: vi.fn((k) => mem.get(k) ?? null), setItem: vi.fn((k, v) => mem.set(k, v)), removeItem: vi.fn((k) => mem.delete(k)) };
}

afterEach(() => vi.unstubAllGlobals());

describe('save', () => {
  it('starts at one star under its own key', () => {
    expect(SAVE_KEY).toBe('bakeBakeBear.v1');
    expect(load(memory())).toEqual(defaultState());
  });
  it('keeps level, stars and settings', () => {
    const storage = memory();
    const state = load(storage);
    state.levels = recordVisit(chooseLevel(state.levels, 3), 3, [1, 1, 1, 1, 2]);
    state.settings = { muted: true, voice: false, motion: 'reduce' };
    earnStars(state, 3, 'trays', 2);
    expect(persist(state, storage)).toBe(true);
    const again = load(storage);
    expect(again.levels).toEqual({ current: 3, visits: { 3: 1 }, good: { 3: 1 } });
    expect(again.settings).toEqual({ muted: true, voice: false, motion: 'reduce' });
    expect([starsOf(again, 3, 'trays'), starsOf(again, 2, 'trays')]).toEqual([2, 0]);
  });
  it('never takes a star back', () => {
    const state = defaultState();
    earnStars(state, 1, 'plates', 3);
    earnStars(state, 1, 'plates', 1);
    expect(starsOf(state, 1, 'plates')).toBe(3);
  });
  it('survives broken data', () => {
    for (const bad of ['{', 'null', '[]', '7', { v: 2 }, { v: 1 }, { v: 1, progress: 'x', levels: 9, settings: 4 }]) {
      expect(load(memory(bad))).toEqual(defaultState());
    }
    const odd = load(memory({ v: 1, levels: { current: 99 }, progress: { stars: { '1:plates': 9, '1:jumps': 3, '2:jumps': 3 } }, settings: { motion: 'wild' } }));
    expect(odd.levels.current).toBe(1);
    expect(odd.progress.stars).toEqual({ '2:jumps': 3 });
    expect(odd.settings.motion).toBe('auto');
    expect(persist(defaultState(), { setItem() { throw new Error('full'); } })).toBe(false);
  });
  it('invites after two good visits, never past the last level', () => {
    let { levels } = defaultState();
    for (let i = 0; i < 2; i += 1) levels = recordVisit(levels, 1, [1, 2, 1, 1, 4]);
    expect(invitedLevel(levels, MAX_LEVEL)).toBe(2);
    let top = chooseLevel(levels, 4);
    for (let i = 0; i < 3; i += 1) top = recordVisit(top, 4, [1, 1, 1, 1, 1]);
    expect(invitedLevel(top, MAX_LEVEL)).toBeNull();
  });
  it('starts over but keeps the settings', () => {
    const state = load(memory({ v: 1, settings: { muted: true }, levels: { current: 4 }, progress: { stars: { '4:jumps': 2 } } }));
    resetProgress(state);
    expect([state.levels.current, state.progress.stars, state.settings.muted]).toEqual([1, {}, true]);
  });
});

describe('?save=fresh', () => {
  it('neither reads nor writes the real save', () => {
    const real = memory({ v: 1, levels: { current: 4 } });
    vi.stubGlobal('localStorage', real);
    const storage = openStorage('fresh');
    const state = load(storage);
    expect(state.levels.current).toBe(1);
    earnStars(state, 1, 'plates', 3);
    persist(state, storage);
    expect(starsOf(load(storage), 1, 'plates')).toBe(3);
    for (const call of ['getItem', 'setItem', 'removeItem']) expect(real[call]).not.toHaveBeenCalled();
  });
  it('uses the real save otherwise, and memory where there is none', () => {
    const real = memory({ v: 1, levels: { current: 4 } });
    vi.stubGlobal('localStorage', real);
    expect(load(openStorage(null)).levels.current).toBe(4);
    vi.stubGlobal('localStorage', { setItem() { throw new Error('private'); } });
    expect(load(openStorage(null))).toEqual(defaultState());
  });
});
