import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClock } from '../src/app/clock.js';
import { readParams, startAt } from '../src/app/startAt.js';
import { answer, counted, freshRound, starsFor, triesOf } from '../src/game/session.js';

const three = { mode: 'plates', a: 3, b: 2, answer: 6, choices: [4, 6, 8] };
const two = { mode: 'plates', a: 1, b: 2, answer: 2, choices: [1, 2] };
const play = (problem, ...values) => values.reduce(({ round }, value) => answer(round, value), { round: freshRound(problem, 0) });

describe('coaching with three choices', () => {
  it('is right at once and then takes no more answers', () => {
    const { round, result } = play(three, 6);
    expect([result, round.phase, triesOf(round)]).toEqual(['correct', 'cheer', 1]);
    expect(answer(round, 4)).toEqual({ round, result: 'ignored' });
  });
  it('locks the first wrong choice, brings it back for the count, then shows the answer', () => {
    const one = play(three, 4).round;
    expect([one.phase, one.disabled, one.tried]).toEqual(['miss1', [4], []]);
    expect(answer(one, 4).result).toBe('ignored');
    const count = answer(one, 8).round;
    expect([count.phase, count.disabled, count.misses]).toEqual(['count', [], 2]);
    const reveal = answer(count, 4).round;
    expect([reveal.phase, reveal.misses]).toEqual(['reveal', 3]);
    // Another wrong tap is noticed but costs nothing.
    expect(answer(reveal, 8)).toEqual({ round: reveal, result: 'hint' });
    expect(answer(reveal, 6).result).toBe('correct');
  });
  it('takes an answer in the middle of the count and after it', () => {
    const count = play(three, 4, 8).round;
    expect(answer(count, 6).result).toBe('correct');
    const after = counted(count);
    expect(after.phase).toBe('answering');
    expect(answer(after, 8).round.phase).toBe('reveal');
    expect(counted(freshRound(three, 0)).phase).toBe('answering');
  });
});

describe('coaching with two choices', () => {
  it('never locks the only wrong choice, so every step can be reached', () => {
    const one = play(two, 1);
    expect([one.round.phase, one.round.disabled, one.round.tried]).toEqual(['miss1', [], [1]]);
    const count = answer(one.round, 1).round;
    expect([count.phase, count.tried]).toEqual(['count', []]);
    const reveal = answer(count, 1).round;
    expect(reveal.phase).toBe('reveal');
    expect(answer(reveal, 2).result).toBe('correct');
    expect(triesOf(reveal)).toBe(4);
  });
});

describe('stars', () => {
  it('gives one to three and never none', () => {
    expect(starsFor([1, 1, 2, 2, 1])).toBe(3);
    expect(starsFor([1, 1, 3, 4, 1])).toBe(2);
    expect(starsFor([4, 4, 4, 4, 1])).toBe(1);
    expect(starsFor([4, 4, 4, 4, 4])).toBe(1);
  });
});

describe('clock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  function setup(options = {}) {
    let at = 0;
    const log = [];
    const clock = createClock({ now: () => at, ...options });
    const pass = (ms) => {
      at += ms;
      vi.advanceTimersByTime(ms);
    };
    return { clock, log, pass };
  }

  it('runs jobs in time and skips ahead on request, also jobs made on the way', () => {
    const { clock, log, pass } = setup();
    clock.later(() => { log.push('a'); clock.later(() => log.push('c'), 50); }, 100);
    clock.later(() => log.push('b'), 120);
    clock.later(() => log.push('late'), 1000);
    pass(99);
    expect(log).toEqual([]);
    expect(clock.advance(60)).toBe(0);
    expect(log).toEqual(['a', 'b', 'c']);
    pass(900);
    expect(log.at(-1)).toBe('late');
  });
  it('holds everything while paused', () => {
    const { clock, log, pass } = setup();
    clock.later(() => log.push('x'), 100);
    pass(40);
    clock.pause();
    pass(5000);
    expect(clock.advance(500)).toBe(500);
    clock.resume();
    pass(59);
    expect(log).toEqual([]);
    pass(1);
    expect(log).toEqual(['x']);
  });
  it('gives back unused time when a job stops the clock, and never runs again', () => {
    const { clock, log, pass } = setup();
    clock.later(() => clock.stop(), 100);
    clock.later(() => log.push('never'), 200);
    expect(clock.advance(300)).toBe(200);
    clock.later(() => log.push('never'), 0);
    pass(1000);
    expect(log).toEqual([]);
  });
  it('can drop one job and run faster', () => {
    const { clock, log, pass } = setup({ speed: 2 });
    clock.later(() => log.push('dropped'), 50)();
    clock.later(() => log.push('kept'), 200);
    pass(100);
    expect(log).toEqual(['kept']);
  });
});

describe('where the address starts the game', () => {
  const at = (search, saved) => startAt(readParams(search), saved);
  it('opens the title, or the asked screen', () => {
    expect(at('')).toMatchObject({ screen: 'title', level: 1 });
    expect(at('?seed=4', 3)).toMatchObject({ screen: 'title', level: 3 });
    expect(at('?state=map&level=4')).toMatchObject({ screen: 'map', level: 4 });
    expect(at('?state=settings').screen).toBe('settings');
    expect(at('?state=end&level=2&mode=jumps')).toMatchObject({ screen: 'parade', level: 2, mode: 'jumps' });
  });
  it('goes straight into play for a play state, a mode or a fact', () => {
    for (const state of ['answering', 'miss1', 'count', 'reveal', 'dialog']) {
      expect(at(`?state=${state}`)).toMatchObject({ screen: 'play', mode: 'plates', checkpoint: state });
    }
    expect(at('?mode=jumps')).toMatchObject({ screen: 'play', level: 2, mode: 'jumps' });
    expect(at('?fact=10x10')).toMatchObject({ screen: 'play', level: 4, fact: [10, 10] });
    expect(at('?fact=7x8&mode=jumps')).toMatchObject({ level: 4, mode: 'jumps', fact: [7, 8] });
  });
  it('unpacks a checkpoint that the layout gate wrote into one parameter', () => {
    const packed = globalThis.encodeURIComponent('answering&level=4&mode=trays&fact=6x9');
    expect(at(`?seed=77&mute=1&state=${packed}`)).toEqual({ screen: 'play', level: 4, mode: 'trays', fact: [6, 9], checkpoint: 'answering' });
    expect(readParams(`?seed=77&mute=1&state=${packed}`)).toMatchObject({ seed: 77, mute: true });
  });
  it('keeps to the fact table and to real levels', () => {
    expect(at('?state=answering&level=1&mode=jumps')).toMatchObject({ level: 1, mode: 'plates' });
    expect(at('?state=answering&level=2&mode=plates&fact=9x9').fact).toBe(null);
    expect(at('?state=map&level=77', 2).level).toBe(2);
  });
});
