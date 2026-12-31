import { describe, expect, it } from 'vitest';
import { chooseLevel, invitedLevel } from '../shared/levels.js';
import { COLLECTIBLES, latestPrize } from '../src/game/collectibles.js';
import { defaultState, levelFromOldProgress, load, persist, recordFinishedVisit, resetAll, SAVE_KEY } from '../src/app/storage/save.js';

function mem(value) {
  const data = new Map(value === undefined ? [] : [[SAVE_KEY, typeof value === 'string' ? value : JSON.stringify(value)]]);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

/** What the game with thirteen stations saved. */
const oldSave = (mastery = {}) => ({
  v: 1,
  settings: { muted: true, voice: false, motion: 'on' },
  mastery: {
    highestRouteUnlocked: 1,
    adultUnlockedAll: false,
    tripsCompleted: 9,
    tripsByRoute: { 1: 3, 12: 4, 13: 2 },
    recentByRoute: { 12: [{ triesUntilCorrect: 1 }] },
    facts: { '1+1': { seen: 4 } },
    recentKeys: ['order:3-4-5'],
    ...mastery,
  },
  collection: { unlockedIds: ['engine-red', 'engine-yellow', 'engine-blue'], nextIndex: 3 },
  meta: { updatedAt: 123 },
});

describe('old saves', () => {
  it('keep the save key', () => {
    expect(SAVE_KEY).toBe('tootTootTwenty.v1');
  });

  it('keep settings and prizes, and get a start level from old progress', () => {
    const s = load(mem(oldSave({ highestRouteUnlocked: 2 })));
    expect(s.settings).toEqual({ muted: true, voice: false, motion: 'on' });
    expect(s.collection).toEqual({ unlockedIds: ['engine-red', 'engine-yellow', 'engine-blue'], nextIndex: 3 });
    expect(s.mastery.tripsCompleted).toBe(9);
    expect(s.mastery.facts['1+1'].seen).toBe(4);
    expect(s.levels).toEqual({ current: 2, visits: {}, good: {} });
  });

  it('maps every old route to a level', () => {
    expect([1, 2, 3, 6, 7, 9, 11, 12, 13].map((r) => levelFromOldProgress({ highestRouteUnlocked: r }))).toEqual([1, 2, 3, 3, 3, 3, 3, 3, 3]);
    expect(levelFromOldProgress(undefined)).toBe(1);
    expect(levelFromOldProgress({ highestRouteUnlocked: 'x' })).toBe(1);
  });

  it('every prize an old save can hold still exists', () => {
    const ids = COLLECTIBLES.map((c) => c.id);
    expect(ids).toHaveLength(24);
    expect(new Set(ids).size).toBe(24);
    expect(ids[0]).toBe('engine-red');
    expect(ids[15]).toBe('car-rainbow');
    expect(ids[23]).toBe('owl');
  });

  it('go on collecting where they were', () => {
    const s = load(mem(oldSave()));
    recordFinishedVisit(s, { level: 1, tries: [1, 1, 1, 1, 1] });
    expect(s.collection.unlockedIds.at(-1)).toBe('engine-green');
    expect(s.mastery.tripsCompleted).toBe(10);
  });
});

describe('saving', () => {
  it('starts at level 1 with nothing, or when the save is broken', () => {
    for (const bad of [undefined, '{nope', 'null', '7', { v: 2 }]) expect(load(mem(bad))).toEqual(defaultState());
  });

  it('repairs damaged parts', () => {
    const s = load(mem({ v: 1, levels: { current: 99, visits: { 1: -4, 2: 3 } }, collection: { unlockedIds: 'x', nextIndex: 'y' } }));
    expect(s.levels).toEqual({ current: 1, visits: { 2: 3 }, good: {} });
    expect(s.collection).toEqual({ unlockedIds: [], nextIndex: 0 });
  });

  it('keeps the chosen level and visits', () => {
    const storage = mem();
    const s = defaultState();
    s.levels = chooseLevel(s.levels, 4);
    recordFinishedVisit(s, { level: 4, tries: [1, 2, 1, 3, 1] });
    expect(persist(s, storage)).toBe(true);
    expect(load(storage).levels).toEqual({ current: 4, visits: { 4: 1 }, good: { 4: 1 } });
  });

  it('invites the next level after two good visits, never past level 5', () => {
    const s = defaultState();
    recordFinishedVisit(s, { level: 1, tries: [1, 1, 1, 1, 1] });
    recordFinishedVisit(s, { level: 1, tries: [3, 3, 1, 1, 1] });
    expect(invitedLevel(s.levels, 5)).toBeNull();
    recordFinishedVisit(s, { level: 1, tries: [2, 2, 1, 1, 4] });
    expect(invitedLevel(s.levels, 5)).toBe(2);
    s.levels = { current: 5, visits: { 5: 2 }, good: { 5: 2 } };
    expect(invitedLevel(s.levels, 5)).toBeNull();
  });

  it('hands out 24 prizes, then shows the engines again', () => {
    const s = defaultState();
    expect(latestPrize(s.collection)).toBeNull();
    for (let i = 0; i < 26; i += 1) recordFinishedVisit(s, { level: 1, tries: [1] });
    expect(new Set(s.collection.unlockedIds).size).toBe(24);
    expect(s.collection.unlockedIds).toHaveLength(24);
    expect(latestPrize(s.collection).id).toBe('engine-yellow');
  });

  it('starting again keeps only the settings', () => {
    const s = load(mem({ ...oldSave(), levels: { current: 3 } }));
    resetAll(s);
    expect(s.settings.muted).toBe(true);
    expect({ ...s, settings: null }).toEqual({ ...defaultState(), settings: null });
  });
});
