import { describe, expect, it } from 'vitest';
import {
  BAKE_LINES, BAKE_MODE_NAMES, bakeCountInLine, bakeFactLine, bakePraiseLine, bakePromptLine, bakeRevealLine, bakeStarLine,
} from '../../shared/bakeLines.js';
import { numberWords } from '../../shared/numberWords.js';
import { createMulberry32 } from '../../shared/testBridge.js';
import { resolveVoiceClips } from '../../shared/voiceManifest.js';
import { MAX_LEVEL, MODES_BY_LEVEL, factsFor, isAllowed } from '../src/game/facts.js';
import { VISIT_LENGTH, choiceCount, generateVisit, makeProblem } from '../src/game/problems.js';

const PLACES = Object.entries(MODES_BY_LEVEL).flatMap(([level, modes]) => modes.map((mode) => [Number(level), mode]));
const key = ([a, b]) => `${a}x${b}`;
const keys = (list) => list.map(key).sort();
/** The rules of the design table, written a second time on purpose. */
const RULES = {
  1: () => (a, b) => (a <= 5 && b <= 2) || (a === 2 && b === 3),
  2: () => (a, b) => a >= 2 && a <= 5 && b >= 2 && b <= 5,
  3: (mode) => (a, b) => {
    if (mode === 'jumps') return a >= 2 && a <= 6 && b >= 2 && b !== 9 && a * b <= 50;
    if (b === 10) return a >= 2 && a <= 5;
    return a >= 2 && a <= 6 && b >= 2 && b <= (mode === 'trays' ? 6 : 5);
  },
  4: (mode) => (a, b) => {
    if (mode === 'jumps') return a >= 2 && b >= 2;
    if (b === 10) return a >= 2;
    return mode === 'trays' ? a >= 2 && a <= 6 && b >= 6 : a >= 4 && a <= 6 && b === 5;
  },
};

describe.each(PLACES)('level %i, %s', (level, mode) => {
  it('has exactly the facts of the design table, each once', () => {
    const wanted = [];
    for (let a = 1; a <= 10; a += 1) for (let b = 1; b <= 10; b += 1) if (RULES[level](mode)(a, b)) wanted.push([a, b]);
    expect(keys(factsFor(level, mode))).toEqual(keys(wanted));
    expect(new Set(keys(factsFor(level, mode))).size).toBe(wanted.length);
  });

  it('makes good choices for every fact, whatever the dice say', () => {
    for (const fact of factsFor(level, mode)) {
      const [a, b] = fact;
      for (let seed = 1; seed <= 40; seed += 1) {
        const p = makeProblem({ level, mode, fact, rng: createMulberry32(seed) });
        expect(p.total).toBe(a * b);
        expect(p.answer).toBe(mode === 'boxes' ? a : a * b);
        expect(p.choices).toHaveLength(level === 1 && a * b <= 4 ? 2 : 3);
        expect(p.choices).toContain(p.answer);
        expect(p.choices).toEqual([...new Set(p.choices)].sort((x, y) => x - y));
        expect(p.choices[0]).toBeGreaterThan(0);
        if (level === 1) expect(p.choices.at(-1)).toBeLessThanOrEqual(12);
      }
    }
  });

  it('puts the answer in every place', () => {
    const places = new Set();
    for (const fact of factsFor(level, mode)) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const p = makeProblem({ level, mode, fact, rng: createMulberry32(seed) });
        if (p.choices.length === 3) places.add(p.choices.indexOf(p.answer));
      }
    }
    expect([...places].sort()).toEqual([0, 1, 2]);
  });

  it('builds visits of five that start gently and never repeat', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const visit = generateVisit({ level, mode, rng: createMulberry32(seed) });
      expect(visit).toHaveLength(VISIT_LENGTH);
      expect(new Set(visit.map((p) => key([p.a, p.b]))).size).toBe(VISIT_LENGTH);
      visit.forEach((p, i) => {
        expect(isAllowed(level, mode, [p.a, p.b])).toBe(true);
        if (!i) return;
        expect(p.answer).not.toBe(visit[i - 1].answer);
        expect(p.total).toBeGreaterThanOrEqual(visit[i - 1].total);
      });
    }
  });

  it('is the same for the same seed and can begin with any fact', () => {
    const make = (seed, first) => generateVisit({ level, mode, rng: createMulberry32(seed), first });
    expect(make(4242)).toEqual(make(4242));
    for (const fact of factsFor(level, mode)) {
      const visit = make(9, fact);
      expect([visit[0].a, visit[0].b]).toEqual(fact);
      expect(new Set(visit.map((p) => key([p.a, p.b]))).size).toBe(VISIT_LENGTH);
      for (let i = 1; i < VISIT_LENGTH; i += 1) expect(visit[i].answer).not.toBe(visit[i - 1].answer);
    }
  });

  it('says only lines that were recorded', () => {
    const lines = [BAKE_MODE_NAMES[mode], bakeStarLine(level)];
    for (const fact of factsFor(level, mode)) {
      const p = makeProblem({ level, mode, fact, rng: createMulberry32(3) });
      lines.push(bakePromptLine(p), bakePraiseLine(p), bakeFactLine(p), bakeRevealLine(p.answer), bakeCountInLine(p.b));
      for (let k = 1; k <= p.a; k += 1) lines.push(numberWords(k * p.b));
    }
    expect(lines.filter((line) => !resolveVoiceClips(line)?.length)).toEqual([]);
  });
});

describe('the whole table', () => {
  it('has four levels, two modes for the youngest and four for the rest', () => {
    expect(MAX_LEVEL).toBe(4);
    expect(PLACES).toHaveLength(14);
    expect(factsFor(1, 'jumps')).toEqual([]);
    expect(factsFor(9, 'plates')).toEqual([]);
  });
  it('ignores a first fact that the level does not have', () => {
    const visit = generateVisit({ level: 1, mode: 'plates', rng: createMulberry32(1), first: [9, 9] });
    expect(visit.every((p) => isAllowed(1, 'plates', [p.a, p.b]))).toBe(true);
  });
  it('offers two choices only for the first totals', () => {
    expect([choiceCount(1, 4), choiceCount(1, 5), choiceCount(2, 4)]).toEqual([2, 3, 3]);
  });
  it('has recordings for the fixed lines', () => {
    for (const line of Object.values(BAKE_LINES)) expect(resolveVoiceClips(line)?.length, line).toBeGreaterThan(0);
  });
});
