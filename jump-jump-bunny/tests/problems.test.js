import { describe, expect, it } from 'vitest';
import { recordFact } from '../src/game/facts.js';
import { ACTIVITIES_BY_LEVEL, MAX_NUMBER, VISIT_LENGTH, generateVisit, makeChoices } from '../src/game/problems.js';
import { createMulberry32 as mulberry32 } from '../../shared/testBridge.js';

const SEEDS = 400;
const between = (n, lo, hi) => n >= lo && n <= hi;

/** Many visits of one activity. A few carry on from earlier practice. */
function visits(level, activity) {
  let facts = {};
  return Array.from({ length: SEEDS }, (_, seed) => {
    const visit = generateVisit(activity, level, mulberry32(seed), seed % 3 ? facts : {});
    for (const p of visit) facts = recordFact(facts, p.key, (seed % 4) + 1);
    return visit;
  });
}

function truth(p) {
  switch (p.activity) {
    case 'next':
      return p.hidden === 0 ? p.stones[1] - p.step : p.stones[p.hidden - 1] + p.step;
    case 'compare':
      return p.a > p.b ? 'left' : p.b > p.a ? 'right' : 'same';
    default:
      return p.n;
  }
}

describe.each(Object.entries(ACTIVITIES_BY_LEVEL).flatMap(([l, list]) => list.map((a) => [Number(l), a])))(
  'level %i %s',
  (level, activity) => {
    const all = visits(level, activity);

    it('always makes six fair problems in range', () => {
      for (const visit of all) {
        expect(visit).toHaveLength(VISIT_LENGTH);
        for (const p of visit) {
          expect(p.activity).toBe(activity);
          expect(p.level).toBe(level);
          const numbers = p.sequence || p.stones || (activity === 'compare' ? [p.a, p.b] : [p.n]);
          const max = activity === 'order' && level === 3 ? 31 : MAX_NUMBER[level];
          for (const n of numbers) expect(Number.isInteger(n) && between(n, 1, max)).toBe(true);
          if (activity === 'countOut') {
            expect(p.answer).toBe(p.n);
            expect(p.pads).toBe(MAX_NUMBER[level]);
            continue;
          }
          expect(new Set(p.choices).size).toBe(p.choices.length);
          if (activity === 'order') {
            expect([...p.choices].sort((a, b) => a - b)).toEqual(p.sequence);
            expect(p.choices).not.toEqual(p.sequence);
            continue;
          }
          expect(p.answer).toBe(truth(p));
          expect(p.choices.filter((c) => c === p.answer)).toHaveLength(1);
          if (activity === 'compare') continue;
          expect(p.choices).toHaveLength(level <= 2 ? 3 : 4);
          for (const c of p.choices) expect(Number.isInteger(c) && between(c, 1, MAX_NUMBER[level])).toBe(true);
        }
      }
    });

    it('does not repeat a problem unless the numbers run out', () => {
      for (const visit of all) {
        const keys = visit.map((p) => p.key);
        const possible = level === 1 ? (activity === 'next' ? 4 : 5) : 6;
        expect(new Set(keys).size).toBe(possible);
        for (let i = 1; i < keys.length; i += 1) expect(keys[i]).not.toBe(keys[i - 1]);
      }
    });
  },
);

describe('slot rules', () => {
  const each = (level, activity, check) => visits(level, activity).forEach((visit) => check(visit, visit.map((p) => p.answer)));

  it('level 1 starts small and shows every number', () => {
    for (const activity of ['howMany', 'countOut']) {
      each(1, activity, (_, n) => {
        expect(Math.max(n[0], n[1])).toBeLessThanOrEqual(3);
        expect(new Set(n).size).toBe(5);
      });
    }
    each(1, 'next', (visit, n) => {
      expect(Math.max(n[0], n[1])).toBeLessThanOrEqual(3);
      for (const p of visit) expect(p.stones[0]).toBe(1);
      expect(new Set(n).size).toBe(4);
    });
  });

  it('level 2 grows to ten and asks for the first number too', () => {
    each(2, 'howMany', (_, n) => n.forEach((x, i) => expect(i < 2 ? between(x, 3, 6) : between(x, 5, 10)).toBe(true)));
    each(2, 'countOut', (_, n) => n.forEach((x, i) => expect(i < 2 ? between(x, 2, 5) : between(x, 6, 10)).toBe(true)));
    each(2, 'next', (visit) => expect(visit.map((p) => p.hidden)).toEqual([3, 3, 3, 3, 0, 0]));
  });

  it('comparing mixes left, right and same', () => {
    for (const level of [2, 3, 4]) {
      each(level, 'compare', (visit, answers) => {
        const count = (kind) => answers.filter((a) => a === kind).length;
        expect(count('left')).toBeGreaterThanOrEqual(2);
        expect(count('right')).toBeGreaterThanOrEqual(2);
        expect(count('same')).toBeGreaterThanOrEqual(1);
        const swapped = (n) => (n % 10) * 10 + Math.floor(n / 10);
        for (const { a, b } of visit) {
          const gap = Math.abs(a - b);
          if (level === 2) expect(gap).toBeLessThanOrEqual(3);
          else expect([0, 1, 2, 10].includes(gap) || a === swapped(b)).toBe(true);
          expect(Math.min(a, b)).toBeGreaterThanOrEqual({ 2: 1, 3: 6, 4: 10 }[level]);
        }
      });
    }
  });

  it('level 3 crosses tens, and orders month days', () => {
    const bands = [[6, 15], [6, 15], [12, 22], [12, 22], [20, 30], [20, 30]];
    each(3, 'tenFrames', (_, n) => {
      n.forEach((x, i) => expect(between(x, ...bands[i])).toBe(true));
      expect(n.some((x) => x % 10 === 0)).toBe(true);
    });
    each(3, 'next', (visit) => {
      const crosses = visit.filter(({ stones: s }) => Math.floor(s[0] / 10) !== Math.floor(s[3] / 10));
      expect(crosses.length).toBeGreaterThanOrEqual(2);
      expect(visit.map((p) => p.hidden)).toEqual([3, 3, 3, 3, 0, 0]);
    });
    each(3, 'order', (visit) => {
      visit.forEach(({ sequence: [a, , c] }, i) => expect(i < 3 ? c - a === 2 : c - a > 2 && a >= 10).toBe(true));
      expect(visit[5].sequence[2]).toBeGreaterThanOrEqual(28);
    });
  });

  it('level 4 counts in tens, fives and twos, up to a hundred', () => {
    each(4, 'tenFrames', (_, n) => {
      n.forEach((x, i) => expect(i < 3 ? between(x, 11, 50) : between(x, 51, 100)).toBe(true));
      expect(n.some((x) => x > 50 && x % 10 === 0)).toBe(true);
    });
    each(4, 'next', (visit) => {
      expect(visit.map((p) => p.step)).toEqual([10, 10, 5, 5, 2, 1]);
      visit.forEach((p) => expect(p.stones[0] % p.step).toBe(0));
      const bridge = visit[5].stones;
      expect(Math.floor(bridge[0] / 10)).not.toBe(Math.floor(bridge[3] / 10));
    });
    each(4, 'order', (visit) => {
      expect(visit[0].sequence.every((n) => n % 10 === 0)).toBe(true);
      expect(visit[1].sequence.every((n) => n % 5 === 0)).toBe(true);
    });
  });
});

describe('answer choices', () => {
  it('works for every answer, and the answer is not always in the middle', () => {
    for (const level of [1, 2, 3, 4]) {
      const places = new Set();
      for (let answer = 1; answer <= MAX_NUMBER[level]; answer += 1) {
        for (const step of level === 4 ? [1, 2, 5, 10] : [1]) {
          for (let seed = 0; seed < 20; seed += 1) {
            const choices = makeChoices(answer, level, step, mulberry32(seed * 101 + answer));
            expect(new Set(choices).size).toBe(level <= 2 ? 3 : 4);
            expect(choices).toContain(answer);
            expect(choices.every((c) => between(c, 1, MAX_NUMBER[level]))).toBe(true);
            places.add([...choices].sort((a, b) => a - b).indexOf(answer));
          }
        }
      }
      expect(places.size).toBe(level <= 2 ? 3 : 4);
    }
  });

  it('big numbers offer a near miss and a tens miss', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const choices = makeChoices(37, 4, 1, mulberry32(seed));
      expect(choices.some((c) => Math.abs(c - 37) === 1)).toBe(true);
      expect(choices.some((c) => [27, 47, 73].includes(c))).toBe(true);
    }
  });
});
