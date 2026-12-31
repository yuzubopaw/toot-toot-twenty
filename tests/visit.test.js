import { describe, expect, it } from 'vitest';
import { carries, digits } from '../src/game/placeValue.js';
import { MAX_LEVEL, expressStop, stationsFor } from '../src/game/stations.js';
import { ANIMALS, STOPS, generateVisit } from '../src/game/visit.js';

const SEEDS = 400;
const LIMIT = { 1: 5, 2: 10, 3: 20, 4: 100, 5: 500 };
const whole = (n) => n % 10 === 0;

const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
const PLACES = LEVELS.flatMap((level) => stationsFor(level).map((s) => [level, s.id]));

const made = new Map();
function visits(level, station) {
  const key = `${level}/${station}`;
  if (!made.has(key)) made.set(key, Array.from({ length: SEEDS }, (_, i) => generateVisit({ level, station, seed: i * 7919 + 13 })));
  return made.get(key);
}

/** Runs `test` on every problem of many visits. */
function everyProblem(level, station, test) {
  for (const visit of visits(level, station)) visit.forEach((p, slot) => test(p, slot, carries(p.a, p.b)));
}

describe('stations', () => {
  it('offers two to four addition stations at every level', () => {
    for (const level of LEVELS) {
      const ids = stationsFor(level).map((s) => s.id);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      expect(ids.length).toBeLessThanOrEqual(4);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids[0]).toBe('join');
    }
  });

  it('mixes the kinds on the Sunny Express', () => {
    expect([0, 1, 2, 3, 4].map((s) => expressStop(3, s))).toEqual(['join', 'maketen', 'join', 'missing', 'join']);
    expect([0, 1, 2, 3, 4].map((s) => expressStop(5, s))).toEqual(['join', 'hundred', 'join', 'hundred', 'join']);
  });
});

describe.each(PLACES)('level %i, %s', (level, station) => {
  it('asks five true sums inside the level', () => {
    everyProblem(level, station, (p) => {
      expect(p.a).toBeGreaterThanOrEqual(1);
      expect(p.b).toBeGreaterThanOrEqual(1);
      expect(p.a + p.b).toBe(p.total);
      expect(p.total).toBeLessThanOrEqual(LIMIT[level]);
      expect(p.answer).toBe(p.kind === 'join' ? p.total : p.b);
    });
    expect(visits(level, station).every((v) => v.length === STOPS)).toBe(true);
  });

  it('has one right choice among different numbers in range', () => {
    everyProblem(level, station, (p) => {
      expect(p.choices).toHaveLength(level <= 2 ? 3 : 4);
      expect(new Set(p.choices).size).toBe(p.choices.length);
      expect(p.choices.filter((n) => n === p.answer)).toHaveLength(1);
      for (const n of p.choices) {
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(LIMIT[level]);
      }
    });
  });

  it('offers no missing part as big as the total', () => {
    everyProblem(level, station, (p) => {
      if (p.kind === 'join') return;
      // Up to 3 there are only two smaller numbers, so the total itself is the third choice.
      expect(Math.max(...p.choices)).toBeLessThanOrEqual(p.total <= 3 ? 3 : p.total - 1);
    });
  });

  it('never asks a sum twice, and never repeats an animal', () => {
    for (const visit of visits(level, station)) {
      expect(new Set(visit.map((p) => p.factKey)).size).toBe(STOPS);
      expect(new Set(visit.map((p) => `${p.a}+${p.b}`)).size).toBe(STOPS);
      expect(new Set(visit.flatMap((p) => [p.animalA, p.animalB])).size).toBe(ANIMALS.length);
    }
  });

  it('is the same again for the same seed', () => {
    expect(generateVisit({ level, station, seed: 5 })).toEqual(generateVisit({ level, station, seed: 5 }));
  });

  it('does not always put the answer in the same place or in the middle', () => {
    const places = new Set();
    let middle = 0;
    let all = 0;
    everyProblem(level, station, (p) => {
      places.add(p.choices.indexOf(p.answer));
      all += 1;
      if (Math.min(...p.choices) < p.answer && Math.max(...p.choices) > p.answer) middle += 1;
    });
    expect(places.size).toBe(level <= 2 ? 3 : 4);
    expect(middle / all).toBeLessThan(0.97);
  });
});

describe('order of difficulty: joining', () => {
  it('level 1 starts with 2 and 3 and ends with 2 + 3', () => {
    everyProblem(1, 'join', ({ a, b, total }, slot) => {
      if (slot <= 1) expect(total).toBeLessThanOrEqual(3);
      else if (slot <= 3) expect(total === 4 || a === 1 || b === 1).toBe(true);
      else expect([a, b].sort()).toEqual([2, 3]);
    });
  });

  it('level 2 goes from small sums to five-and-more to crossing five or making ten', () => {
    everyProblem(2, 'join', ({ a, b, total }, slot) => {
      if (slot === 0) expect(total <= 5 || a === b).toBe(true);
      else if (slot <= 2) expect(a).toBeGreaterThanOrEqual(5);
      else expect(total === 10 || (a < 5 && total > 5)).toBe(true);
    });
  });

  it('level 3: ten first, then no new ten, then a new ten', () => {
    everyProblem(3, 'join', ({ a, b, total }, slot, c) => {
      expect(total).toBeGreaterThanOrEqual(10);
      if (slot === 0) expect(a).toBe(10);
      else if (slot <= 2) {
        expect(a).toBeGreaterThan(10);
        expect(c.ones).toBe(false);
      } else {
        expect(c.ones).toBe(true);
        expect(b).toBeLessThan(10);
      }
    });
  });

  it('level 4: whole tens, then no new ten, then a new ten with the forgotten-ten answer', () => {
    everyProblem(4, 'join', ({ a, b, total, answer, choices }, slot, c) => {
      expect(total).toBeGreaterThanOrEqual(20);
      if (slot === 0) expect(whole(a) && whole(b)).toBe(true);
      if (slot <= 2) expect(c).toEqual({ ones: false, tens: false });
      else {
        expect(c.ones).toBe(true);
        expect(choices).toContain(answer - 10);
      }
    });
  });

  it('level 5: whole, none, one, then a new hundred', () => {
    everyProblem(5, 'join', ({ a, b, total, answer, choices }, slot, c) => {
      expect(total).toBeGreaterThanOrEqual(100);
      expect(Math.min(a, b)).toBeGreaterThanOrEqual(10);
      if (slot === 0) expect(a % 50 === 0 && b % 50 === 0).toBe(true);
      if (slot <= 2) expect(c).toEqual({ ones: false, tens: false });
      if (slot === 3) expect(c.ones).not.toBe(c.tens);
      if (slot === 4) expect(c.tens).toBe(true);
      if (c.ones) expect(choices).toContain(answer - 10);
      if (c.tens) expect(choices).toContain(answer - 100);
    });
  });
});

describe('order of difficulty: missing parts', () => {
  it('level 1 fills up to 3 or 4, then to 5', () => {
    everyProblem(1, 'missing', ({ total }, slot) => {
      if (slot <= 1) expect([3, 4]).toContain(total);
      else expect(total).toBe(5);
    });
  });

  it('level 2 makes ten, or up to nine', () => {
    everyProblem(2, 'maketen', ({ a, total }, slot) => {
      expect(total).toBe(10);
      expect((slot <= 1 ? [5, 8, 9] : [1, 2, 3, 4, 6, 7]).includes(a)).toBe(true);
    });
    everyProblem(2, 'missing', ({ total }) => {
      expect(total).toBeGreaterThanOrEqual(4);
      expect(total).toBeLessThanOrEqual(9);
    });
  });

  it('level 3 makes ten and twenty, or crosses ten', () => {
    everyProblem(3, 'maketen', ({ a, total }, slot) => {
      if (slot <= 1) expect(total === 10 || (a === 10 && total === 20)).toBe(true);
      else expect(total).toBe(20);
      if (slot === 2) expect(a).toBeGreaterThan(10);
      if (slot >= 3) expect(a).toBeLessThan(10);
    });
    everyProblem(3, 'missing', ({ a, total }, slot, c) => {
      expect(total).toBeGreaterThanOrEqual(11);
      expect(total).toBeLessThanOrEqual(19);
      if (slot === 0) expect(a).toBe(10);
      expect(c.ones).toBe(slot >= 3);
    });
  });

  it('level 4 makes one hundred, or a part with and without a new ten', () => {
    everyProblem(4, 'maketen', ({ a, total }, slot) => {
      expect(total).toBe(100);
      if (slot <= 1) expect(whole(a)).toBe(true);
      if (slot === 2) expect(a % 10).toBe(5);
      if (slot >= 3) expect(a % 5).not.toBe(0);
    });
    everyProblem(4, 'missing', ({ a, b, total }, slot, c) => {
      expect(total).toBeGreaterThanOrEqual(30);
      expect(total).toBeLessThanOrEqual(95);
      if (slot === 0) expect(whole(a) && whole(b)).toBe(true);
      expect(c.ones).toBe(slot >= 3);
    });
  });

  it('level 5 fills whole hundreds, then other numbers', () => {
    everyProblem(5, 'hundred', ({ a, answer, total }, slot, c) => {
      expect(answer).toBeGreaterThanOrEqual(10);
      if (slot <= 2) expect(total % 100).toBe(0);
      else expect(total % 100).not.toBe(0);
      if (slot === 0) expect(a % 50).toBe(0);
      if (slot === 3) expect(c).toEqual({ ones: false, tens: false });
      if (slot === 4) expect(c.ones || c.tens).toBe(true);
    });
  });
});

describe('place value', () => {
  it('splits numbers and finds new tens and hundreds', () => {
    expect(digits(342)).toEqual({ h: 3, t: 4, o: 2 });
    expect(digits(500)).toEqual({ h: 5, t: 0, o: 0 });
    expect(carries(8, 5)).toEqual({ ones: true, tens: false });
    expect(carries(170, 150)).toEqual({ ones: false, tens: true });
    expect(carries(64, 36)).toEqual({ ones: true, tens: true });
  });
});
