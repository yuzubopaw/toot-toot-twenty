import { describe, expect, it } from 'vitest';
import { generateVisit } from '../src/game/facts.js';
import { praiseLine, promptLine, questionLine, revealLine } from '../src/game/lines.js';
import { MODES_BY_LEVEL, STAGES } from '../src/game/modes.js';
import { mulberry32 } from '../src/game/rng.js';
import { fallingScoop, fallingTub, sceneOf } from '../src/game/scene.js';

const cases = Object.entries(MODES_BY_LEVEL).flatMap(([level, modes]) => modes.map((mode) => [Number(level), mode]));

describe.each(cases)('pictures at level %i %s', (level, mode) => {
  const problems = STAGES.flatMap((stage) => (
    Array.from({ length: 100 }, (_, seed) => generateVisit(level, stage, mode, mulberry32(seed))).flat()
  ));

  it('show the start, what falls and what is left', () => {
    for (const p of problems) {
      const scene = sceneOf(p);
      const closedTubs = scene.tubs - (p.regroup ? 1 : 0);
      expect(closedTubs * 10 + scene.scoops).toBe(p.start);
      if (mode === 'compare') {
        expect(scene.other.tubs * 10 + scene.other.scoops).toBe(p.take);
        // Every tub and scoop of the small cone has a partner.
        expect(scene.other.tubs).toBeLessThanOrEqual(closedTubs);
        expect(scene.other.scoops).toBeLessThanOrEqual(scene.scoops);
        continue;
      }
      expect(scene.fallTubs * 10 + scene.fallScoops).toBe(p.take);
      if (scene.fallScoops) expect(fallingScoop(scene, scene.fallScoops - 1)).toBeGreaterThanOrEqual(0);
      if (scene.fallTubs) expect(fallingTub(scene, scene.fallTubs - 1)).toBeGreaterThanOrEqual(0);
      if (level === 4) expect(scene.scoops - scene.fallScoops).toBeLessThan(10);
    }
  });

  it('put the whole hop on the path', () => {
    for (const p of problems.filter(() => mode === 'dripDrop')) {
      const { tiles, step, from, hops } = sceneOf(p).path;
      expect(tiles[from]).toBe(p.start);
      expect(tiles[from - hops]).toBe(p.left);
      expect(hops).toBeLessThanOrEqual(3);
      expect(tiles.length).toBeGreaterThanOrEqual(2);
      tiles.slice(1).forEach((n, i) => expect(n - tiles[i]).toBe(step));
      expect(tiles[0]).toBeGreaterThanOrEqual(0);
      expect(tiles.at(-1)).toBeLessThanOrEqual(level === 2 ? 10 : 100);
    }
  });

  it('have something to say', () => {
    for (const p of problems) {
      for (const line of [promptLine, questionLine, praiseLine, revealLine]) expect(line(p)).toMatch(/^[A-Z][^\d]+[.!?]$/);
    }
  });
});

it('speaks naturally', () => {
  expect(promptLine({ mode: 'plop', level: 1, start: 4, take: 1 })).toBe('Four scoops! Take away one.');
  expect(praiseLine({ mode: 'plop', answer: 0 })).toBe('Zero! All gone!');
});
