import { describe, expect, it } from 'vitest';
import { choiceRange, crossesTen, generateVisit, legalFacts, makeChoices, trapsFor } from '../src/game/facts.js';
import { CUSTOMERS, FLAVOURS, MODES_BY_LEVEL, STAGES, TRIP_LENGTH } from '../src/game/modes.js';
import { mulberry32 } from '../src/game/rng.js';

const SEEDS = 400;
const cases = Object.entries(MODES_BY_LEVEL).flatMap(([level, modes]) => (
  modes.flatMap((mode) => STAGES.map((stage) => [Number(level), stage, mode]))
));
const visits = (level, stage, mode) => Array.from({ length: SEEDS }, (_, seed) => generateVisit(level, stage, mode, mulberry32(seed)));
const between = (n, lo, hi) => n >= lo && n <= hi;

function checkRange(p) {
  const { level, mode, start, take, left } = p;
  if (mode === 'compare') {
    if (level === 2) return between(start, 3, 10) && take >= 1 && left >= 1;
    if (level === 3) return between(start, 11, 20) && between(take, 4, 16) && between(left, 2, 10);
    const extraTubs = Math.floor(start / 10) - Math.floor(take / 10);
    return between(start, 20, 59) && take >= 10 && between(extraTubs, 0, 2) && left >= 3;
  }
  if (level === 1) return between(start, 2, 5) && between(left, 1, 4);
  if (level === 2) return between(start, 3, 10) && between(left, 0, 9) && (mode !== 'dripDrop' || take <= 3) && (mode !== 'oops' || left >= 1);
  if (level === 3) return between(start, 11, 20) && between(take, 1, 10) && between(left, 2, 19);
  return between(start, 20, 100) && between(left, 1, 90) && (mode !== 'dripDrop' || [1, 2, 3, 10, 20, 30].includes(take));
}

describe.each(cases)('level %i stage %s %s', (level, stage, mode) => {
  const all = visits(level, stage, mode);
  const problems = all.flat();

  it('keeps every sum in range and true', () => {
    for (const p of problems) {
      expect(p).toMatchObject({ level, stage, mode, left: p.start - p.take });
      expect(p.answer).toBe(mode === 'oops' ? p.take : p.left);
      expect(p.take).toBeGreaterThan(0);
      expect(checkRange(p), JSON.stringify(p)).toBe(true);
    }
  });

  it('offers different choices in range and counting order, one of them right', () => {
    for (const p of problems) {
      const [lo, hi] = choiceRange(p);
      expect(p.choices, JSON.stringify(p)).toHaveLength(level === 1 && p.start === 2 ? 2 : 3);
      expect(p.choices.filter((n) => n === p.answer)).toHaveLength(1);
      p.choices.slice(1).forEach((n, i) => expect(n).toBeGreaterThan(p.choices[i]));
      expect(p.choices.every((n) => Number.isInteger(n) && between(n, lo, hi)), JSON.stringify(p)).toBe(true);
    }
  });

  it('puts the numbers next to the answer beside it, with one trap at most in a trap round', () => {
    all.forEach((visit) => visit.forEach((p, i) => {
      expect(p.trapRound).toBe(i % 2 === 1);
      const label = JSON.stringify(p);
      const tens = level === 4 && p.start % 10 === 0 && p.take % 10 === 0;
      const gaps = p.choices.filter((n) => n !== p.answer).map((n) => Math.abs(n - p.answer));
      const isRun = p.choices.every((n, k) => k === 0 || n - p.choices[k - 1] === (tens ? 10 : 1));
      if (level === 4 && !tens) {
        const near = (gap) => [1, 10].includes(gap) || (gap === 2 && p.answer < 10 && p.choices.includes(p.answer - 1));
        const far = gaps.filter((gap) => !near(gap)).length;
        expect(far, label).toBeLessThanOrEqual(p.trapRound ? 1 : 0);
        expect(gaps.some((gap) => gap === 1 || gap === 10), label).toBe(true);
        return;
      }
      expect(gaps, label).toContain(tens ? 10 : 1);
      if (!p.trapRound) expect(isRun, label).toBe(true);
      else if (!isRun) expect(p.choices.filter((n) => trapsFor(p).includes(n)).length, label).toBeGreaterThanOrEqual(1);
    }));
  });

  it('never repeats a sum in a visit, nor an answer twice in a row, and has at most one zero', () => {
    for (const visit of all) {
      expect(visit).toHaveLength(TRIP_LENGTH);
      expect(new Set(visit.map((p) => `${p.start}-${p.take}`)).size).toBe(TRIP_LENGTH);
      visit.slice(1).forEach((p, i) => expect(p.answer).not.toBe(visit[i].answer));
      expect(visit.filter((p) => p.answer === 0).length).toBeLessThanOrEqual(1);
      expect(new Set(visit.map((p) => p.customer)).size).toBe(TRIP_LENGTH);
    }
  });

  it('has pictures for every problem', () => {
    for (const p of problems) {
      expect(CUSTOMERS).toContain(p.customer);
      expect(FLAVOURS).toContain(p.flavour);
      expect(FLAVOURS).toContain(p.flavour2);
      expect(p.flavour2).not.toBe(p.flavour);
    }
  });
});

describe('stages', () => {
  it('starts level 1 by taking one away', () => {
    expect(legalFacts(1, 'a', 'plop')).toEqual([[2, 1], [3, 1], [4, 1]]);
  });

  it('keeps Plop! at level 3 away from ten, and Ten Trick always through it', () => {
    for (const stage of STAGES) {
      expect(visits(3, stage, 'plop').flat().every((p) => p.take <= p.start - 10)).toBe(true);
      expect(visits(3, stage, 'tenTrick').flat().every((p) => (
        p.start > 10 && p.left < 10 && p.split[0] === p.start - 10 && p.split[1] > 0 && p.split[0] + p.split[1] === p.take
      ))).toBe(true);
    }
  });

  it('opens a tub at level 4 only in the last stage', () => {
    for (const mode of MODES_BY_LEVEL[4]) {
      expect(legalFacts(4, 'a', mode).every(([s, t]) => s % 10 === 0 && t % 10 === 0)).toBe(true);
      expect(legalFacts(4, 'b', mode).some(([s, t]) => crossesTen(s, t))).toBe(false);
      expect(legalFacts(4, 'c', mode).every(([s, t]) => crossesTen(s, t))).toBe(true);
      expect(visits(4, 'c', mode).flat().every((p) => p.regroup)).toBe(true);
      expect(visits(4, 'b', mode).flat().some((p) => p.regroup)).toBe(false);
    }
  });

  it('goes ones, tens, then both inside stage 4b', () => {
    for (const visit of visits(4, 'b', 'plop')) {
      expect(visit.map((p) => (p.take < 10 ? 'ones' : p.take % 10 ? 'both' : 'tens'))).toEqual(['ones', 'ones', 'tens', 'tens', 'both']);
    }
  });

  it('gives the level 1 examples from the design', () => {
    const seen = (start, take, trapRound) => {
      const problem = { level: 1, stage: 'c', mode: 'plop', start, take, left: start - take, answer: start - take };
      const sets = Array.from({ length: 200 }, (_, seed) => makeChoices(problem, mulberry32(seed), trapRound).join(' '));
      return [...new Set(sets)].sort();
    };
    expect(seen(2, 1, false)).toEqual(['1 2']);
    expect(seen(2, 1, true)).toEqual(['1 2']);
    expect(seen(3, 1, false)).toEqual(['1 2 3']);
    expect(seen(4, 1, false)).toEqual(['1 2 3', '2 3 4']);
    expect(seen(5, 2, false)).toEqual(['1 2 3', '2 3 4', '3 4 5']);
  });

  it.each(cases.filter(([, stage]) => stage === 'c'))('does not give the answer away by its place at level %i %s %s', (level, stage, mode) => {
    // Rounds where the answer could stand first, in the middle or last.
    const open = visits(level, stage, mode).flat().filter((p) => {
      const [lo, hi] = choiceRange(p);
      return p.answer - 2 >= lo && p.answer + 2 <= hi;
    });
    const places = [0, 0, 0];
    for (const p of open) places[p.choices.indexOf(p.answer)] += 1;
    for (const n of places) expect(n / open.length).toBeGreaterThan(0.15);
  });
});
