import { describe, expect, it } from 'vitest';
import { chooserHref } from '../../shared/gate.js';
import { boxesLayout, jumpsLayout, mapLayout, platesLayout, playFrame, trayLayout } from '../src/app/layout.js';
import { MODES_BY_LEVEL, factsFor } from '../src/game/facts.js';

/** The five frozen sizes, where every promise must hold. */
const FROZEN = [[1280, 800], [1024, 690], [820, 1106], [390, 664], [844, 340]];
const MORE = [[1920, 1080], [1024, 768], [768, 1024], [390, 844], [430, 932], [932, 430], [667, 375]];
const PLACES = Object.entries(MODES_BY_LEVEL).flatMap(([level, modes]) => modes.map((mode) => [Number(level), mode]));
const RING = { plates: 8, tens: 3 };

const overlap = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0.5 && h > 0.5;
};
function inside(rects, W, H, slack = 1) {
  for (const r of rects) {
    expect(r.w).toBeGreaterThan(0);
    expect(r.h).toBeGreaterThan(0);
    expect(r.x).toBeGreaterThanOrEqual(-slack);
    expect(r.y).toBeGreaterThanOrEqual(-slack);
    expect(r.x + r.w).toBeLessThanOrEqual(W + slack);
    expect(r.y + r.h).toBeLessThanOrEqual(H + slack);
  }
}
const apart = (rects) => rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(overlap(a, b), JSON.stringify([a, b])).toBe(false)));
const label = ({ x, y }, tag, value) => {
  const w = tag * (value > 99 ? 1.6 : 1.25);
  return { x: x - w / 2, y: y - tag / 2, w, h: tag };
};

/** What PlayScreen and boards.js do, without a page. */
function boardFor(W, H, level, mode, [a, b], dense) {
  const jumps = mode === 'jumps';
  const frame = playFrame(W, H, { count: 3, dots: level === 1, dense, jumps });
  const w = frame.stage.w - 2 * frame.rim;
  const h = frame.stage.h - 2 * frame.rim;
  const boxes = mode === 'boxes';
  let sizes;
  if (jumps) sizes = jumpsLayout(w, h, a, frame);
  else if (b === 10) {
    sizes = boxesLayout(w, h, a, { tag: frame.tag, cropped: frame.small || a >= 6, ring: boxes ? RING.tens : 0 });
  } else if (mode === 'trays') sizes = trayLayout(w, h, a, b, frame);
  else sizes = platesLayout(w, h, a, b, { tag: frame.tag, ring: boxes ? RING.plates : 0 });
  return { frame, w, h, sizes };
}
/** A visit is dense as soon as one of its rounds is; other rounds then share its layout. */
const densities = (level, mode, [a, b]) => {
  if (mode === 'jumps' || level !== 4) return [false];
  return b === 10 && a >= 6 ? [true] : [true, false];
};

describe.each([...FROZEN, ...MORE])('%i x %i', (W, H) => {
  const small = Math.min(W, H) < 560;

  it('keeps every control apart, on the screen and big enough', () => {
    for (const jumps of [true, false]) {
      for (const dense of jumps ? [false] : [true, false]) {
        for (const dots of [true, false]) {
          for (const count of [2, 3]) {
            const f = playFrame(W, H, { count, dots, dense, jumps });
            const all = [f.mute, f.end, f.pips, f.equation, f.stage, ...f.choices, ...(f.bear ? [f.bear] : [])];
            inside(all, W, H, 0);
            apart(all);
            for (const c of f.choices) expect(Math.min(c.w, c.h)).toBeGreaterThanOrEqual(small ? 64 : 88);
            expect(Math.min(f.equation.h, f.mute.w)).toBeGreaterThanOrEqual(56);
            expect(Boolean(f.bear)).toBe(!jumps);
            // The bear's picture is 600 points wide.
            if (f.bear) expect(f.bear.w).toBeLessThanOrEqual(600 / 1.85);
          }
        }
      }
    }
  });

  it.each(PLACES)('level %i %s fits, for every fact', (level, mode) => {
    for (const fact of factsFor(level, mode)) {
      for (const dense of densities(level, mode, fact)) {
        const { frame, w, h, sizes } = boardFor(W, H, level, mode, fact, dense);
        const rects = sizes.groups.map((g) => g.rect);
        expect(rects).toHaveLength(fact[0]);
        inside(rects, w, h);
        apart(rects);
        const labels = sizes.groups.map((g, i) => label(g.tag, frame.tag, (i + 1) * fact[1]));
        inside(labels, w, h);
        // The running number never hides the group it counts.
        labels.forEach((l, i) => expect(overlap({ ...l, y: l.y + 2, h: l.h - 4 }, rects[i]), `${fact} label ${i}`).toBe(false));
        if (sizes.cup && FROZEN.some(([x, y]) => x === W && y === H)) {
          expect(sizes.cup, `${mode} ${fact} dense ${dense}`).toBeGreaterThanOrEqual(22);
        }
        for (const g of sizes.groups) {
          if (g.cups) expect(g.cups).toHaveLength(fact[1]);
          // Cupcakes stay on their own plate or in their own row.
          if (g.cups) inside(g.cups.map((c) => ({ x: c.x + c.w * 0.152, y: c.y + c.h * 0.06, w: c.w * 0.696, h: c.h * 0.87 })), g.rect.w, g.rect.h);
        }
        if (sizes.tin) inside([sizes.tin], w, h);
        if (sizes.bear) {
          expect(sizes.bear).toHaveLength(fact[0] + 1);
          inside(sizes.bear, w, h);
        }
      }
    }
  });

  it('lays out the map', () => {
    for (const count of [2, 4]) {
      const m = mapLayout(W, H, count);
      const small2 = m.btn === 56;
      const chrome = [{ x: m.edge, y: m.top, w: m.btn, h: m.btn }, { x: W - m.edge - 3 * m.btn - 16, y: m.top, w: 3 * m.btn + 16, h: m.btn }];
      const all = [...chrome, ...m.badges, ...m.cards, ...(m.bear ? [m.bear] : [])];
      inside(all, W, H, 0.5);
      apart(all);
      expect(m.cards).toHaveLength(count);
      for (const b of m.badges) expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(small2 ? 56 : 64);
      for (const c of m.cards) expect(Math.min(c.w, c.h)).toBeGreaterThanOrEqual(88);
    }
  });
});

describe('dense phones', () => {
  it('shows ten open boxes as 5 by 2 on its side and 2 by 5 upright', () => {
    for (const [W, H, cols, rows] of [[844, 340, 5, 2], [390, 664, 2, 5]]) {
      for (const mode of ['plates', 'boxes', 'trays']) {
        const { sizes } = boardFor(W, H, 4, mode, [10, 10], true);
        expect(new Set(sizes.groups.map((g) => Math.round(g.rect.x))).size).toBe(cols);
        expect(new Set(sizes.groups.map((g) => Math.round(g.rect.y))).size).toBe(rows);
        expect(sizes.cropped).toBe(true);
        // The whole picture behind the crop stays far sharper than the screen.
        expect(600 / sizes.groups[0].img.w).toBeGreaterThan(3);
      }
    }
  });
  it('splits a tin after the fifth row and the fifth column', () => {
    const { sizes } = boardFor(1024, 690, 4, 'trays', [6, 9], false);
    expect(sizes.dividers).toHaveLength(2);
    const [row] = sizes.groups;
    expect(row.cups[5].x - row.cups[4].x).toBeGreaterThan((row.cups[4].x - row.cups[3].x) * 1.2);
    expect(boardFor(1024, 690, 2, 'trays', [5, 5], false).sizes.dividers).toHaveLength(0);
  });
});

describe('All games', () => {
  it('leads one folder up from the suite and nowhere when alone', () => {
    expect(chooserHref('/bbb/', '')).toBe('../');
    expect(chooserHref('/', '?from=chooser')).toBe('/');
    expect(chooserHref('/', '')).toBeNull();
  });
});
