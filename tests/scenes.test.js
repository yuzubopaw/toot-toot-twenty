import { describe, expect, it } from 'vitest';
import { KINDS, VALUE, digits } from '../src/game/placeValue.js';
import { buildScenes, countSteps, hasRegroup } from '../src/game/scenes.js';
import { chooseAxis, layoutScene } from '../src/game/stageLayout.js';
import { stationsFor } from '../src/game/stations.js';
import { generateVisit } from '../src/game/visit.js';

const allTokens = (scene) => Object.values(scene.columns).flatMap((blocks) => blocks.flatMap((b) => b.tokens));
const worth = (tokens) => tokens.reduce((n, t) => n + VALUE[t.kind], 0);
const join = (a, b, level) => buildScenes({ kind: 'join', a, b, total: a + b, level });
const missing = (a, b, level) => buildScenes({ kind: 'missing', a, b, total: a + b, level });
const names = (scenes) => scenes.map((s) => s.name);

const problems = [1, 2, 3, 4, 5].flatMap((level) =>
  stationsFor(level).flatMap((s) => Array.from({ length: 25 }, (_, seed) => generateVisit({ level, station: s.id, seed })).flat()),
);

describe('scenes', () => {
  it('always show the right amount, and end like the written number', () => {
    for (const p of problems) {
      const scenes = buildScenes(p);
      for (const scene of scenes) expect(worth(allTokens(scene))).toBe(p.total);
      const counted = Object.fromEntries(KINDS.map((k) => [k, allTokens(scenes.at(-1)).filter((t) => t.kind === k).length]));
      expect(counted).toEqual(digits(p.total));
    }
  });

  it('keep the two groups apart and different until they join', () => {
    const [apart, joined] = join(2, 1, 1);
    expect(apart.columns.o.map((b) => [b.side, b.tokens.length])).toEqual([['a', 2], ['b', 1]]);
    expect(joined.columns.o).toHaveLength(1);
    expect(joined.columns.o[0].seats).toBe(5);
  });

  it('8 + 5 fills ten, makes a ten, carries it', () => {
    const scenes = join(8, 5, 3);
    expect(names(scenes)).toEqual(['apart', 'joined', 'bundle', 'carried']);
    expect(scenes[1].columns.o.map((b) => b.tokens.length)).toEqual([10, 3]);
    expect(scenes[2].bundle.token.kind).toBe('t');
    expect(scenes[3].columns.t[0].tokens.map((t) => t.side)).toEqual(['new']);
    expect(hasRegroup(scenes)).toBe(true);
    expect(hasRegroup(join(12, 5, 3))).toBe(false);
  });

  it('64 + 36 makes a ten and then a hundred', () => {
    const scenes = join(64, 36, 4);
    expect(names(scenes)).toEqual(['apart', 'joined', 'bundle', 'carried', 'bundle', 'carried']);
    expect(scenes[4].bundle.token.kind).toBe('h');
  });

  it('bring in a bigger column only with its first car', () => {
    const columns = join(8, 5, 3).map((s) => Object.keys(s.columns).join(''));
    expect(columns).toEqual(['o', 'o', 'o', 'to']);
    expect(join(170, 150, 5).map((s) => Object.keys(s.columns).join(''))).toEqual(['ht', 'ht', 'ht', 'ht']);
    expect(Object.keys(missing(40, 60, 4)[0].columns)).toEqual(['t']);
    for (const p of problems) {
      for (const { columns: lanes } of buildScenes(p)) {
        const biggest = Object.keys(lanes)[0];
        expect(lanes[biggest].length).toBeGreaterThan(0);
      }
    }
  });

  it('the second wagon keeps its name when the first turns into a ten', () => {
    const scenes = join(8, 5, 3);
    expect(scenes.map((s) => s.columns.o.map((b) => b.id))).toEqual([[0, 1], [0, 1], [0, 1], [1]]);
  });

  it('missing parts are ghosts until solved', () => {
    const [asked, solved] = missing(27, 35, 4);
    expect(worth(allTokens(asked).filter((t) => t.ghost))).toBe(35);
    expect(allTokens(solved).some((t) => t.ghost)).toBe(false);
  });

  it('level 2 make-ten ends as one big ten car', () => {
    const last = missing(7, 3, 2).at(-1);
    expect(Object.keys(last.columns)).toEqual(['t']);
  });

  it('counting goes from hundreds to ones and ends at the answer', () => {
    expect(countSteps(join(110, 102, 5).at(-1)).map((s) => s.total)).toEqual([100, 200, 210, 211, 212]);
    for (const p of problems) {
      const scenes = buildScenes(p);
      const steps = p.kind === 'join' ? countSteps(scenes.at(-1)) : countSteps(scenes[0], { ghostsOnly: true });
      expect(steps.at(-1).total).toBe(p.answer);
    }
  });
});

describe('stage layout', () => {
  it('draws a lone ten-car on a phone big enough to count its windows', () => {
    const scenes = join(10, 2, 3);
    const axis = chooseAxis(scenes, 350, 254);
    for (const scene of scenes) {
      expect(layoutScene(scene, 350, 254, { axis }).tokens.at0.w).toBeGreaterThan(105);
    }
  });

  // Inside of the stage on the smallest and largest screens.
  const BOXES = [[1216, 340], [980, 270], [350, 270], [350, 420], [560, 170], [560, 220], [730, 560]];

  it('keeps everything inside, apart, and not tiny', () => {
    for (const p of problems) {
      const scenes = buildScenes(p);
      for (const [w, h] of BOXES) {
        const axis = chooseAxis(scenes, w, h);
        for (const scene of scenes) {
          const plan = layoutScene(scene, w, h, { axis, maxUnit: 170 });
          for (const r of [...Object.values(plan.tokens), ...plan.frames, ...plan.columns]) {
            if (r.x < -0.5 || r.y < -0.5 || r.x + r.w > w + 0.5 || r.y + r.h > h + 0.5) {
              throw new Error(`${p.factKey} ${scene.name} leaves ${w}x${h}`);
            }
          }
          for (const { seats } of plan.frames) {
            if (seats.some((s) => s.x < 0 || s.y < 0 || s.x + s.w > 1 || s.y + s.h > 1)) {
              throw new Error(`${p.factKey} ${scene.name} has a seat outside its wagon at ${w}x${h}`);
            }
          }
          if (plan.unit < 20) throw new Error(`${p.factKey} ${scene.name} is tiny (${plan.unit}) at ${w}x${h}`);
          if (scene.bundle) continue;
          const boxes = Object.values(plan.tokens);
          boxes.forEach((a, i) => {
            for (const b of boxes.slice(i + 1)) {
              const over = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
              const down = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
              if (over > 0.5 && down > 0.5) throw new Error(`${p.factKey} ${scene.name} overlaps at ${w}x${h}`);
            }
          });
        }
      }
    }
  });
});
