import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScope, gameNow } from '../src/app/scope.js';

describe('timers of a screen', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('run once in time, and never after clear', () => {
    const scope = createScope();
    const seen = [];
    scope.later(() => seen.push('a'), 100);
    vi.advanceTimersByTime(100);
    scope.later(() => seen.push('b'), 100);
    scope.clear();
    vi.advanceTimersByTime(500);
    expect(seen).toEqual(['a']);
  });

  it('skips ahead in order, with jobs that make new jobs', () => {
    const scope = createScope();
    const seen = [];
    const start = gameNow();
    const note = (name) => seen.push([name, gameNow() - start]);
    scope.later(() => note('late'), 300);
    scope.later(() => {
      note('first');
      scope.later(() => note('child'), 150);
    }, 100);
    scope.advance(260);
    expect(seen).toEqual([['first', 100], ['child', 250]]);
    vi.advanceTimersByTime(39);
    expect(seen).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(seen.at(-1)).toEqual(['late', 300]);
    vi.advanceTimersByTime(1000);
    expect(seen).toHaveLength(3);
  });

  it('a job that clears the screen stops the rest', () => {
    const scope = createScope();
    const fn = vi.fn();
    scope.later(() => scope.clear(), 10);
    scope.later(fn, 20);
    scope.advance(100);
    vi.advanceTimersByTime(100);
    expect(fn).not.toHaveBeenCalled();
  });
});
