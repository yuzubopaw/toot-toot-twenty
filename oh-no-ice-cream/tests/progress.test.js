import { describe, expect, it } from 'vitest';
import { endVisit, normalizeProgress, recordSolve, startFromOldSave } from '../src/game/progress.js';

const after = (tries, substage = 'a') => {
  let progress = { ...normalizeProgress(), substage: { 1: 'a', 2: substage, 3: 'a', 4: 'a' } };
  for (const n of tries) progress = recordSolve(progress, 2, n);
  return endVisit(progress, 2, 'plop');
};

describe('steps inside a level', () => {
  it('moves up after four good answers out of five and starts counting afresh', () => {
    const next = after([1, 2, 4, 1, 1]);
    expect(next.substage).toEqual({ 1: 'a', 2: 'b', 3: 'a', 4: 'a' });
    expect(next.recentTries[2]).toEqual([]);
  });

  it('stays, steps back, and never leaves the ladder', () => {
    expect(after([1, 1, 3, 3, 1], 'b').substage[2]).toBe('b');
    expect(after([1, 1, 4, 4, 1], 'b').substage[2]).toBe('a');
    expect(after([4, 4, 4, 4, 4], 'a').substage[2]).toBe('a');
    expect(after([1, 1, 1, 1, 1], 'c').substage[2]).toBe('c');
  });

  it('gives one star a visit, up to three', () => {
    let progress = normalizeProgress();
    const seen = [1, 2, 3, 4].map(() => {
      progress = endVisit(progress, 3, 'oops');
      return progress.modeStars[3].oops;
    });
    expect(seen).toEqual([1, 2, 3, 3]);
    expect(progress.modeStars[2]).toEqual({});
  });
});

describe('saved progress', () => {
  it('repairs bad values', () => {
    const fixed = normalizeProgress({ substage: { 2: 'z', 3: 'c' }, recentTries: { 1: [1, 'x', -2, 3, 1, 1, 1, 2] }, modeStars: { 2: { plop: 9, tenTrick: 2, oops: 'many' } } });
    expect(fixed.substage).toEqual({ 1: 'a', 2: 'a', 3: 'c', 4: 'a' });
    expect(fixed.recentTries[1]).toEqual([3, 1, 1, 1, 2]);
    expect(fixed.modeStars[2]).toEqual({ plop: 3 });
  });

  it('finds a starting level for the first version of the game', () => {
    const level = (band, visits) => startFromOldSave({ band: { plop: 'A', dripDrop: 'A', oops: 'A', tenTrick: 'D', ...band }, visits }).level;
    expect(level({})).toBe(1);
    expect(level({ oops: 'B' })).toBe(2);
    expect(level({ plop: 'C' })).toBe(3);
    expect(level({ plop: 'D' })).toBe(3);
    expect(level({}, { tenTrick: 1 })).toBe(3);
    expect(startFromOldSave({}).level).toBe(1);
  });
});
