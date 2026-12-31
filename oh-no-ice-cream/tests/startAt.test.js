import { describe, expect, it } from 'vitest';
import { readParams, shortName, startAt } from '../src/app/startAt.js';
import { load, openStorage, persist, SAVE_KEY } from '../src/app/storage/save.js';

const at = (search, saved) => startAt(readParams(search), saved);

describe('where the address starts the game', () => {
  it('is the title when nothing is asked', () => {
    expect(at('', 3)).toEqual({ screen: 'title', level: 3, mode: 'plop', checkpoint: null });
    expect(at('?state=nonsense&level=99&mode=x', 2)).toMatchObject({ screen: 'title', level: 2 });
  });

  it('knows every screen and every point of a round', () => {
    expect(['title', 'map', 'settings', 'end'].map((s) => at(`?state=${s}`).screen)).toEqual(['title', 'map', 'settings', 'parade']);
    for (const checkpoint of ['answering', 'miss1', 'count', 'reveal', 'dialog']) {
      expect(at(`?state=${checkpoint}&level=2&mode=oops`)).toEqual({ screen: 'play', level: 2, mode: 'oops', checkpoint });
    }
  });

  it('uses short names and finds a level that has the mode', () => {
    expect(at('?mode=drip')).toMatchObject({ screen: 'play', level: 2, mode: 'dripDrop' });
    expect(at('?mode=ten')).toMatchObject({ level: 3, mode: 'tenTrick' });
    expect(at('?mode=twin', 4)).toMatchObject({ level: 4, mode: 'compare' });
    expect(at('?mode=ten&level=1')).toMatchObject({ level: 1, mode: 'plop' });
    expect(['plop', 'oops', 'dripDrop', 'tenTrick', 'compare'].map(shortName)).toEqual(['plop', 'oops', 'drip', 'ten', 'twin']);
  });

  it('unpacks a checkpoint that travels inside state', () => {
    const packed = globalThis.encodeURIComponent('count&level=4&mode=twin');
    expect(at(`?seed=7&state=${packed}`)).toEqual({ screen: 'play', level: 4, mode: 'compare', checkpoint: 'count' });
    expect(readParams(`?seed=7&state=${packed}`).seed).toBe(7);
  });

  it('a fresh save leaves the real one alone', () => {
    const real = new Map([[SAVE_KEY, '{"v":1,"levels":{"current":3}}']]);
    globalThis.localStorage = { getItem: (k) => real.get(k) ?? null, setItem: (k, v) => real.set(k, v) };
    try {
      const fresh = openStorage('fresh');
      const state = load(fresh);
      expect(state.levels.current).toBe(1);
      persist(state, fresh);
      expect(real.get(SAVE_KEY)).toBe('{"v":1,"levels":{"current":3}}');
      expect(load(openStorage(null)).levels.current).toBe(3);
    } finally {
      delete globalThis.localStorage;
    }
  });
});
