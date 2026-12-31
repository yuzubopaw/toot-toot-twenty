import { describe, expect, it } from 'vitest';
import { act, answer, canPick, freshRound, hintLevel, isLastRound, openTub } from '../src/game/session.js';

const problem = (extra) => ({ mode: 'plop', start: 7, take: 3, left: 4, answer: 4, choices: [3, 4, 5], regroup: false, ...extra });

describe('a round', () => {
  it('needs one tap to take away, then an answer', () => {
    let round = freshRound(problem(), 0);
    expect(round.phase).toBe('acting');
    expect(canPick(round, 4)).toBe(false);
    round = act(round);
    expect(round.phase).toBe('answering');
    round = answer(round, 4);
    expect(round).toMatchObject({ phase: 'solved', tries: 1 });
    expect(answer(round, 3)).toBe(round);
  });

  it('opens a tub first when Plop! runs out of ones', () => {
    const round = freshRound(problem({ regroup: true }), 0);
    expect(round.phase).toBe('needTub');
    expect(act(round)).toBe(round);
    expect(openTub(round).phase).toBe('acting');
    expect(freshRound(problem({ mode: 'dripDrop', regroup: true }), 0).phase).toBe('acting');
  });

  it('asks at once in Oops! and Twin Cones', () => {
    expect(freshRound(problem({ mode: 'oops' }), 0).phase).toBe('answering');
    expect(freshRound(problem({ mode: 'compare' }), 0).phase).toBe('answering');
  });

  it('goes retry, count, reveal, and the child still taps the answer', () => {
    let round = act(freshRound(problem(), 0));
    round = answer(round, 3);
    expect(hintLevel(round)).toBe(1);
    expect(canPick(round, 3)).toBe(false);
    round = answer(round, 5);
    expect(hintLevel(round)).toBe(2);
    expect(canPick(round, 5)).toBe(true);
    round = answer(round, 5);
    expect(hintLevel(round)).toBe(3);
    expect([3, 5].some((n) => canPick(round, n))).toBe(false);
    expect(answer(round, 4)).toMatchObject({ phase: 'solved', tries: 4 });
  });

  it('keeps both buttons when there are only two', () => {
    let round = act(freshRound(problem({ start: 2, take: 1, answer: 1, choices: [1, 2] }), 0));
    for (const hint of [1, 2]) {
      round = answer(round, 2);
      expect(hintLevel(round)).toBe(hint);
      expect(canPick(round, 2)).toBe(true);
    }
    round = answer(round, 2);
    expect(canPick(round, 2)).toBe(false);
    expect(answer(round, 1)).toMatchObject({ phase: 'solved', tries: 4 });
  });

  it('knows the last customer', () => {
    expect([0, 1, 2, 3, 4].map((i) => isLastRound(freshRound(problem(), i)))).toEqual([false, false, false, false, true]);
  });
});
