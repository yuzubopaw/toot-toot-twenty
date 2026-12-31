import { describe, expect, it } from 'vitest';
import { questionLine } from '../src/game/lines.js';
import { answer, currentProblem, isFinished, nextProblem, starsFor, startSession, stopsDone } from '../src/game/session.js';

const wrongOnes = (session) => currentProblem(session).choices.filter((n) => n !== currentProblem(session).answer);
const start = (level = 3) => startSession({ level, station: 'join', seed: 11 });

describe('hints', () => {
  it('miss 1 retries, miss 2 counts, miss 3 shows; then the child still taps', () => {
    const s = start();
    const wrong = wrongOnes(s);
    expect(answer(s, wrong[0])).toEqual({ correct: false, hint: 'retry' });
    expect(answer(s, wrong[1])).toEqual({ correct: false, hint: 'count' });
    expect(answer(s, wrong[2])).toEqual({ correct: false, hint: 'show' });
    expect(stopsDone(s)).toBe(0);
    expect(answer(s, currentProblem(s).answer)).toEqual({ correct: true, tries: 4, finished: false });
    expect(stopsDone(s)).toBe(1);
  });

  it('with three choices the second miss opens the first wrong one again', () => {
    const s = start(1);
    const wrong = wrongOnes(s);
    answer(s, wrong[0]);
    expect(answer(s, wrong[1])).toEqual({ correct: false, hint: 'count', reopened: wrong[0] });
    expect(answer(s, wrong[1])).toEqual({ ignored: true });
    expect(answer(s, wrong[0])).toEqual({ correct: false, hint: 'show' });
    for (const n of wrong) expect(answer(s, n)).toEqual({ ignored: true });
    expect(answer(s, currentProblem(s).answer)).toEqual({ correct: true, tries: 4, finished: false });
  });

  it('there are always two open choices before the third miss', () => {
    for (const level of [1, 2, 3, 4, 5]) {
      const s = start(level);
      const { choices } = currentProblem(s);
      const open = () => choices.filter((n) => !s.closed.includes(n)).length;
      const wrong = wrongOnes(s);
      answer(s, wrong[0]);
      expect(open()).toBeGreaterThanOrEqual(2);
      answer(s, wrong[1]);
      expect(open()).toBe(2);
    }
  });

  it('ignores repeats, numbers not on offer, and taps after solving', () => {
    const s = start();
    const wrong = wrongOnes(s);
    answer(s, wrong[0]);
    expect(answer(s, wrong[0])).toEqual({ ignored: true });
    expect(answer(s, 9999)).toEqual({ ignored: true });
    answer(s, currentProblem(s).answer);
    expect(answer(s, currentProblem(s).answer)).toEqual({ ignored: true });
    expect(s.tries).toEqual([2]);
  });
});

describe('a visit', () => {
  it('goes through five sums and starts each one fresh', () => {
    const s = start();
    expect(nextProblem(s)).toBe(false);
    for (let i = 0; i < 5; i += 1) {
      expect(s.index).toBe(i);
      expect(s.closed).toEqual([]);
      expect(s.misses).toBe(0);
      const result = answer(s, currentProblem(s).answer);
      expect(result.finished).toBe(i === 4);
      expect(nextProblem(s)).toBe(i < 4);
    }
    expect(isFinished(s)).toBe(true);
    expect(s.tries).toEqual([1, 1, 1, 1, 1]);
  });

  it('gives one to three stars, never none', () => {
    expect(starsFor([1, 1, 1, 1, 1])).toBe(3);
    expect(starsFor([1, 1, 1, 2, 2])).toBe(3);
    expect(starsFor([2, 2, 2, 2, 3])).toBe(2);
    expect(starsFor([4, 4, 4, 4, 4])).toBe(1);
  });
});

describe('spoken lines', () => {
  it('ask the sum in short words', () => {
    expect(questionLine({ kind: 'join', a: 2, b: 1, total: 3 })).toBe('Two plus one!');
    expect(questionLine({ kind: 'missing', a: 7, b: 3, total: 10 })).toBe('Seven, and how many make ten?');
  });
});
