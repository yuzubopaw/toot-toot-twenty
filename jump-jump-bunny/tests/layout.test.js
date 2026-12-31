import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClock } from '../src/app/clock.js';
import { ALL_GAMES_ICON, chooserHref } from '../src/app/gate.js';
import {
  CARD_ART, CARD_BORDER, blanketsLayout, bunniesLayout, cardsLayout, carrotsLayout, frameSizes, hopLayout, layoutMode, stepsLayout, stonesLayout,
} from '../src/app/layout.js';
import { ART } from '../src/app/screens/MapScreen.js';
import { ACTIVITIES_BY_LEVEL } from '../src/game/problems.js';

// Stage sizes from a small landscape phone to a desktop.
const STAGES = [[620, 260], [374, 370], [374, 540], [374, 700], [560, 300], [736, 760], [990, 450], [1248, 560], [1800, 800]];

function inside(rects, W, H, slack = 1) {
  for (const r of rects) {
    expect(Number.isFinite(r.x + r.y + r.w + r.h)).toBe(true);
    expect(r.w).toBeGreaterThan(0);
    expect(r.h).toBeGreaterThan(0);
    expect(r.x).toBeGreaterThanOrEqual(-slack);
    expect(r.y).toBeGreaterThanOrEqual(-slack);
    expect(r.x + r.w).toBeLessThanOrEqual(W + slack);
    expect(r.y + r.h).toBeLessThanOrEqual(H + slack);
  }
}

function apart(rects) {
  rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    expect(w > 0.5 && h > 0.5).toBe(false);
  }));
}

describe.each(STAGES)('stage %i x %i', (W, H) => {
  it('fits every board without overlap', () => {
    for (const [n, level] of [1, 2, 3, 4, 5].flatMap((k) => [[k, 1], [k, 2]]).concat([6, 7, 8, 9, 10].map((k) => [k, 2]))) {
      const slots = bunniesLayout(W, H, n, level);
      inside(slots, W, H);
      apart(slots);
    }
    for (const pads of [5, 10]) {
      const hop = hopLayout(W, H, pads);
      expect(hop.pads).toHaveLength(pads);
      const all = [...hop.pads, hop.sign, hop.burrow];
      inside(all, W, H);
      apart(all);
      expect(hop.hero).toBeGreaterThan(50);
    }
    for (let count = 2; count <= 5; count += 1) {
      const { stones } = stonesLayout(W, H, count);
      inside(stones, W, H);
      apart(stones);
    }
    inside(stepsLayout(W, H).steps, W, H);
    apart(stepsLayout(W, H).steps);
  });

  it('shows one to five bunnies large in one row, never with a row of empty pads', () => {
    const [frame] = bunniesLayout(W, H, 6, 2);
    for (let n = 1; n <= 5; n += 1) {
      const slots = bunniesLayout(W, H, n, 2);
      expect(slots).toHaveLength(n);
      expect(new Set(slots.map((s) => s.y)).size).toBe(1);
      // As wide as the row allows, or as tall as the stage allows.
      expect(n * slots[0].w > (W - 20) * 0.84 || slots[0].h > (H - 18) * 0.97 || slots[0].w > 319).toBe(true);
      expect(slots[0].w).toBeGreaterThanOrEqual(frame.w - 0.01);
    }
  });

  it('uses the ten-frame for six to ten, clear of the answers and the screen edge', () => {
    for (let n = 6; n <= 10; n += 1) {
      const slots = bunniesLayout(W, H, n, 2);
      expect(slots).toHaveLength(10);
      expect(new Set(slots.map((s) => Math.round(s.y))).size).toBe(2);
      for (const { x, y, w, h } of slots) {
        expect(y + h).toBeLessThanOrEqual(H - 16);
        expect(x).toBeGreaterThanOrEqual(9);
        expect(x + w).toBeLessThanOrEqual(W - 9);
      }
    }
  });

  it('fits every amount to 100, with ones smaller than tens', () => {
    for (let n = 1; n <= 100; n += 1) {
      const { baskets, tray, holes } = carrotsLayout(W, H, n);
      expect(baskets).toHaveLength(Math.floor(n / 10));
      expect(holes).toHaveLength(n % 10 ? 10 : 0);
      const parts = [...baskets, ...(tray ? [tray] : [])];
      inside(parts, W, H);
      apart(parts);
      apart(holes);
    }
  });

  it('keeps every basket large enough to count its ten carrots', () => {
    for (let n = 10; n <= 100; n += 1) expect(carrotsLayout(W, H, n).baskets[0].w).toBeGreaterThanOrEqual(45);
    for (const [a, b] of [[100, 99], [90, 100], [59, 59], [30, 29]]) {
      for (const side of blanketsLayout(W, H, a, b)) expect(side.baskets[0].w).toBeGreaterThanOrEqual(45);
    }
  });

  it('fits two blankets, drawn to the same scale', () => {
    for (const [a, b] of [[1, 3], [10, 10], [6, 16], [12, 21], [29, 30], [37, 73], [90, 100], [100, 99], [55, 55]]) {
      const sides = blanketsLayout(W, H, a, b);
      inside(sides.map((s) => s.rect), W, H);
      apart(sides.map((s) => s.rect));
      for (const side of sides) {
        const parts = [...(side.baskets || []), ...(side.tray ? [side.tray] : []), ...(side.tag ? [side.tag] : [])];
        inside(parts, side.rect.w, side.rect.h);
        apart(parts);
        inside(side.holes, side.rect.w, side.rect.h);
      }
      const [l, r] = sides;
      if (l.baskets?.length && r.baskets?.length) expect(l.baskets[0].w).toBeCloseTo(r.baskets[0].w);
    }
  });
});

describe('screen parts', () => {
  it('picks a layout from the visible size', () => {
    expect([[1280, 800], [1024, 690], [844, 390], [844, 340], [390, 664], [820, 1106]].map(([w, h]) => layoutMode(w, h)))
      .toEqual(['wide', 'wide', 'compact', 'compact', 'stacked', 'stacked']);
    expect(frameSizes(390, 664).chrome).toBe(56);
    expect(frameSizes(1024, 690).bar).toBeGreaterThanOrEqual(100);
  });

  it('fills the map with cards whose pictures cover them and show what matters', () => {
    const wide = { x: 274, y: 184, w: 450, h: 284 };
    const low = { x: 268, y: 226, w: 420, h: 226 };
    for (const [W, H] of [[1252, 680], [996, 570], [740, 830], [792, 910], [362, 480], [362, 660], [816, 240], [816, 290]]) {
      for (const shows of [[wide, low, wide], [low, wide, low, wide]]) {
        const { cols, gap, w, h, pictures } = cardsLayout(shows, W, H);
        const rows = Math.ceil(shows.length / cols);
        expect(cols * w + (cols - 1) * gap).toBeLessThanOrEqual(W);
        expect(rows * h + (rows - 1) * gap).toBeLessThanOrEqual(H);
        expect(shows.length * w * h).toBeGreaterThan(W * H * 0.7);
        pictures.forEach((p, i) => {
          const scale = p.w / CARD_ART.w;
          inside([{ x: p.x + shows[i].x * scale, y: p.y + shows[i].y * scale, w: shows[i].w * scale, h: shows[i].h * scale }], w - 2 * CARD_BORDER, h - 2 * CARD_BORDER, 0);
          inside([{ x: 0, y: 0, w: w - 2 * CARD_BORDER - p.x, h: h - 2 * CARD_BORDER - p.y }], p.w, p.h);
          expect(Math.max(p.x, p.y)).toBeLessThanOrEqual(0.5);
        });
      }
    }
  });

  it('never clips the bunny, the stones or the star on the "what next" card', () => {
    // From the tail to the last stone, from the ear tips to the ripples.
    const drawn = { x: 256, y: 204, w: 444, h: 278 };
    const { show } = ART.next;
    inside([{ ...drawn, x: drawn.x - show.x, y: drawn.y - show.y }], show.w, show.h, 0);
    // The map's card area at 1280x800, 1024x690, 820x1106, 390x664 and 844x340.
    for (const [W, H] of [[1252, 698], [996, 588], [792, 906], [362, 484], [816, 238]]) {
      for (const activities of Object.values(ACTIVITIES_BY_LEVEL)) {
        const { w, h, pictures } = cardsLayout(activities.map((a) => ART[a].show), W, H);
        const p = pictures[activities.indexOf('next')];
        const scale = p.w / CARD_ART.w;
        inside([{ x: p.x + drawn.x * scale, y: p.y + drawn.y * scale, w: drawn.w * scale, h: drawn.h * scale }], w - 2 * CARD_BORDER, h - 2 * CARD_BORDER, -2);
      }
    }
  });

  it('links to the chooser from the bundled folder, or when the chooser sent the child', () => {
    expect(chooserHref('/yuzubomath/jjb/')).toBe('../');
    expect(chooserHref('/jjb')).toBe('../');
    expect(chooserHref('/', '')).toBeNull();
    expect(chooserHref('/', '?from=chooser')).toBe('/');
    expect(ALL_GAMES_ICON).toMatch(/^<svg/);
  });
});

describe('clock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('holds during the leave dialog and continues with the time left', () => {
    const clock = createClock();
    const done = vi.fn();
    clock.later(done, 1000);
    vi.advanceTimersByTime(600);
    clock.pause();
    vi.advanceTimersByTime(5000);
    expect(done).not.toHaveBeenCalled();
    clock.resume();
    vi.advanceTimersByTime(399);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledOnce();
  });

  it('skips ahead through a whole sequence at once, in order', () => {
    const clock = createClock();
    const seen = [];
    clock.run((function* count() {
      for (const n of [1, 2, 3]) {
        seen.push(n);
        yield 500;
      }
      seen.push('done');
    })());
    clock.later(() => seen.push('between'), 750);
    expect(clock.advance(1499)).toBe(0);
    expect(seen).toEqual([1, 2, 'between', 3]);
    clock.advance(1);
    expect(seen).toEqual([1, 2, 'between', 3, 'done']);
    // Nothing is left to run a second time.
    vi.advanceTimersByTime(5000);
    expect(seen).toHaveLength(5);
  });

  it('calls off the rest of a sequence, and skips nothing while held', () => {
    const clock = createClock();
    const seen = [];
    const cancel = clock.run((function* count() {
      seen.push(1);
      yield 100;
      seen.push(2);
      yield 100;
      seen.push(3);
    })());
    clock.pause();
    expect(clock.advance(1000)).toBe(1000);
    expect(seen).toEqual([1]);
    clock.resume();
    clock.advance(100);
    cancel();
    clock.advance(1000);
    expect(seen).toEqual([1, 2]);
  });

  it('never fires again once stopped', () => {
    const clock = createClock();
    const done = vi.fn();
    clock.later(done, 100);
    clock.stop();
    clock.later(done, 100);
    clock.resume();
    vi.advanceTimersByTime(1000);
    expect(done).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
