import { describe, expect, it } from 'vitest';
import { mapLayout, paradeLayout, playLayout, titleLayout } from '../src/app/layout.js';
import { generateVisit } from '../src/game/facts.js';
import { MODES_BY_LEVEL, STAGES } from '../src/game/modes.js';
import { mulberry32 } from '../src/game/rng.js';

const SIZES = [
  [1280, 800], [1024, 768], [1024, 690], [768, 1024], [820, 1106],
  [390, 844], [390, 664], [844, 390], [844, 340],
  // Other common windows: big desktop, small phones, large iPad.
  [1920, 1080], [1366, 768], [1366, 1024], [1440, 700], [360, 640], [375, 553], [667, 331], [932, 430],
];
const isBox = (v) => v && typeof v === 'object' && typeof v.w === 'number' && typeof v.x === 'number';
const flat = (name, v) => (Array.isArray(v) ? v.flatMap((b, i) => flat(`${name}${i}`, b)) : isBox(v) ? [[name, v]] : []);
const boxes = (layout) => Object.entries(layout).flatMap(([name, v]) => flat(name, v));

function collisions(list, slack = 0.5) {
  const bad = [];
  list.forEach(([name, a], i) => list.slice(i + 1).forEach(([other, b]) => {
    const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (x > slack && y > slack) bad.push(`${name} / ${other}`);
  }));
  return bad;
}
const outside = (list, w, h) => list.filter(([, b]) => (
  !(b.x >= -0.5 && b.y >= -0.5 && b.x + b.w <= w + 0.5 && b.y + b.h <= h + 0.5 && b.w > 0 && b.h > 0)
)).map(([name]) => name);

describe.each([[390, 664], [844, 340]])('level 4 Twin Cones at %i x %i', (w, h) => {
  it('draws tubs and scoops big enough to count', () => {
    for (const stage of STAGES) {
      for (let seed = 0; seed < 100; seed += 1) {
        for (const p of generateVisit(4, stage, 'compare', mulberry32(seed))) {
          const { board } = playLayout(w, h, p);
          // The pictures have clear edges: the drawn part is 222/240 of a tub and 174/192 of a scoop.
          for (const b of [...board.tubs, ...board.otherTubs]) expect(b.w * (222 / 240)).toBeGreaterThanOrEqual(44);
          for (const b of [...board.scoops, ...board.otherScoops]) expect(b.w * (174 / 192)).toBeGreaterThanOrEqual(36);
        }
      }
    }
  });
});

describe.each(SIZES)('at %i x %i', (w, h) => {
  const phone = Math.min(w, h) < 600;

  it('title, map and parade fit without overlap', () => {
    for (const layout of [titleLayout(w, h), mapLayout(w, h, 2), mapLayout(w, h, 4), paradeLayout(w, h)]) {
      const list = boxes(layout);
      expect(outside(list, w, h)).toEqual([]);
      expect(collisions(list)).toEqual([]);
    }
    for (const badge of mapLayout(w, h, 4).badges) expect(Math.min(badge.w, badge.h)).toBeGreaterThanOrEqual(48);
  });

  it.each(Object.keys(MODES_BY_LEVEL).map(Number))('play fits at level %i', (level) => {
    for (const mode of MODES_BY_LEVEL[level]) {
      for (const stage of STAGES) {
        for (let seed = 0; seed < 12; seed += 1) {
          for (const p of generateVisit(level, stage, mode, mulberry32(seed))) {
            // The deck is ground: the customers stand on it.
            const { board, action, answers, deck, ...rest } = playLayout(w, h, p);
            const parts = boxes({ ...rest, answers });
            const { cell, used, strips, ...pieces } = board;
            expect(outside(boxes({ strips }), w, h)).toEqual([]);
            const things = boxes(pieces);
            expect(answers).toHaveLength(p.choices.length);
            expect(used.w).toBeLessThanOrEqual(w);
            const label = `${mode} ${p.start}-${p.take}`;
            expect(outside([...parts, ...things, ...flat('deck', deck), ['action', action]], w, h), label).toEqual([]);
            expect(collisions(parts), label).toEqual([]);
            expect(collisions([...parts.map(([n, b]) => [`#${n}`, b]), ...things]).filter((c) => c.includes('#')), label).toEqual([]);
            // Things to count may only touch by the clear edge of their pictures.
            const { scoops, tubs, otherScoops, otherTubs, fallenScoops, fallenTubs, tiles } = pieces;
            const count = boxes({ scoops, tubs, otherScoops, otherTubs, fallenScoops, fallenTubs, tiles });
            expect(collisions(count, cell * 0.12), label).toEqual([]);
            expect(cell, label).toBeGreaterThanOrEqual(level === 4 || mode === 'compare' ? 24 : 34);
            for (const b of [action, ...answers]) expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(phone ? 64 : 88);
          }
        }
      }
    }
  });
});
