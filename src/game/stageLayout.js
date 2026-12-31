import { KINDS } from './placeValue.js';

/**
 * Places every car and animal of a scene inside a box, as big as they can be.
 * Sizes are first worked out in "seats" (one animal = 1 x 1), then scaled to fit,
 * so nothing can be cut off at any screen size.
 */
const CELL = { h: { w: 1.62, h: 1.26 }, t: { w: 1.5, h: 0.9 }, o: { w: 1, h: 1 } };
const PAD = { h: 0.08, t: 0.08, o: 0.14 };
/** Room under a wagon of animals for its wheels. */
const WHEELS = 0.3;
const BLOCK_GAP = 0.3;
const COLUMN_PAD = 0.16;
const COLUMN_GAP = 0.16;

/** Grids to try: rows of five first, or columns of five, so 6 to 9 still read as "five and some". */
const GRIDS = {
  h: [{ across: 5 }, { across: 3 }, { across: 2 }, { across: 1 }],
  t: [{ across: 5 }, { down: 5 }],
  o: [{ across: 5 }],
};
/** Five or fewer ten-cars can be seen at a glance in any shape. */
const FEW_TENS = [{ across: 3 }, { across: 2 }];
/** Cars may be drawn larger than their share when that makes nothing else smaller. */
const GROW = { h: [1, 1.3, 1.6], t: [1, 1.5, 2, 2.5], o: [1] };
const GROW_BONUS = 0.05;
/** Narrower than this (in pixels), the ten windows of a car are hard to count. */
const CLEAR_WIDTH = 130;

function gridSize(grid, seats) {
  if (grid.across) return { cols: Math.min(grid.across, seats), rows: Math.ceil(seats / grid.across) };
  return { cols: Math.ceil(seats / grid.down), rows: Math.min(grid.down, seats) };
}

function measureBlock(kind, block, grid, grow) {
  const { cols, rows } = gridSize(grid, block.seats);
  const pad = PAD[kind];
  const cell = { w: CELL[kind].w * grow, h: CELL[kind].h * grow };
  return {
    grid,
    cell,
    w: cols * cell.w + pad * 2,
    h: rows * cell.h + pad * 2 + (kind === 'o' ? WHEELS : 0),
  };
}

function measureColumn(kind, blocks, { grid, beside, grow }) {
  const parts = blocks.map((block) => measureBlock(kind, block, grid, grow));
  const sum = (key) => parts.reduce((n, p) => n + p[key], 0) + BLOCK_GAP * Math.max(0, parts.length - 1);
  const most = (key) => Math.max(0, ...parts.map((p) => p[key]));
  // An empty column keeps the width of one car, so the place is still there.
  const w = Math.max(beside ? sum('w') : most('w'), CELL[kind].w + PAD[kind] * 2);
  const h = Math.max(beside ? most('h') : sum('h'), CELL[kind].h + PAD[kind] * 2);
  return { kind, parts, beside, grow, w: w + COLUMN_PAD * 2, h: h + COLUMN_PAD * 2 };
}

function columnOptions(kind, blocks) {
  const few = kind === 't' && blocks.every((block) => block.seats <= 5);
  const grids = few ? [...GRIDS[kind], ...FEW_TENS] : GRIDS[kind];
  const sides = blocks.length > 1 ? [true, false] : [true];
  const all = grids.flatMap((grid) =>
    sides.flatMap((beside) => GROW[kind].map((grow) => measureColumn(kind, blocks, { grid, beside, grow }))),
  );
  // Leave out shapes that are no better than another in any way: far fewer to try.
  const beats = (a, b, first) => a.w <= b.w && a.h <= b.h && a.grow >= b.grow && (first || a.w < b.w || a.h < b.h || a.grow > b.grow);
  return all.filter((b, j) => !all.some((a, i) => i !== j && beats(a, b, i < j)));
}

/** Best arrangement of a scene along one axis: columns side by side, or lanes above each other. */
function fitScene(scene, width, height, axis) {
  const kinds = KINDS.filter((k) => scene.columns[k]);
  let best = null;
  const walk = (i, chosen) => {
    if (i < kinds.length) {
      for (const option of columnOptions(kinds[i], scene.columns[kinds[i]])) walk(i + 1, [...chosen, option]);
      return;
    }
    const gaps = COLUMN_GAP * (chosen.length - 1);
    const total = (key) => chosen.reduce((n, c) => n + c[key], 0) + gaps;
    const most = (key) => Math.max(...chosen.map((c) => c[key]));
    const w = axis === 'row' ? total('w') : most('w');
    const h = axis === 'row' ? most('h') : total('h');
    const unit = Math.min(width / w, height / h);
    const bonus = 1 + GROW_BONUS * chosen.reduce((n, c) => n + c.grow - 1, 0);
    const narrowest = Math.min(...chosen.map((c) => (c.kind === 'o' ? Infinity : CELL[c.kind].w * c.grow * unit)));
    // Animals give up a little size when the cars beside them would be tiny.
    const score = unit * bonus * Math.min(1, narrowest / CLEAR_WIDTH) ** 0.6;
    if (!best || score > best.score + 0.01) best = { score, unit, columns: chosen, w, h, axis };
  };
  walk(0, []);
  return best;
}

/** One axis for the whole problem, so the columns never change places halfway. */
export function chooseAxis(scenes, width, height) {
  const smallest = (axis) => Math.min(...scenes.map((s) => fitScene(s, width, height, axis).score));
  return smallest('col') > smallest('row') * 1.05 ? 'col' : 'row';
}

/** Where the ten small things sit inside the new car, as parts of its picture. */
const INSIDE = {
  t: { x0: 0.195, dx: 0.155, y0: 0.32, dy: 0.21, size: 0.12 },
  h: { x0: 0.17, dx: 0.158, y0: 0.305, dy: 0.28, size: 0.15 },
};
const NEW_ASPECT = { t: 440 / 260, h: 480 / 380 };

function bundleRects(scene, frame, width, height, unit) {
  const { from, token } = scene.bundle;
  const kind = token.kind;
  let h = Math.max(frame.h * 1.12, unit * CELL[kind].h * 1.7);
  // A little spare room, because it pops up slightly larger.
  h = Math.min(h, height * 0.9, (width * 0.9) / NEW_ASPECT[kind]);
  const w = h * NEW_ASPECT[kind];
  const x = Math.min(Math.max(w * 0.05, frame.x + (frame.w - w) / 2), width - w * 1.05);
  const y = Math.min(Math.max(h * 0.05, frame.y + (frame.h - h) / 2), height - h * 1.05);
  const inside = INSIDE[kind];
  const out = { [token.id]: { x, y, w, h } };
  scene.columns[from][0].tokens.forEach((t, i) => {
    const s = inside.size * w;
    out[t.id] = {
      x: x + w * (inside.x0 + inside.dx * (i % 5)) - s / 2,
      y: y + h * (inside.y0 + inside.dy * Math.floor(i / 5)) - s / 2,
      w: s,
      h: s,
    };
  });
  return out;
}

/** Pixel boxes for one scene: `tokens` by id, `columns`, and `frames` (wagons) with their empty `seats` in parts of the frame. */
export function layoutScene(scene, width, height, { axis, maxUnit = Infinity }) {
  const fit = fitScene(scene, width, height, axis);
  const unit = Math.min(fit.unit, maxUnit);
  const spareW = width - fit.w * unit;
  const spareH = height - fit.h * unit;
  const n = fit.columns.length;
  // Spare room goes between and around the columns, a little inside each.
  let at = axis === 'row' ? spareW / (n + 1) : spareH / (n + 1);
  const step = at;
  const out = { unit, tokens: {}, frames: [], columns: [] };

  for (const column of fit.columns) {
    const cw = column.w * unit;
    const ch = column.h * unit;
    const box =
      axis === 'row'
        ? { x: at, y: (height - fit.h * unit) / 2, w: cw, h: fit.h * unit }
        : { x: (width - fit.w * unit) / 2, y: at, w: fit.w * unit, h: ch };
    out.columns.push({ id: column.kind, kind: column.kind, ...box });
    at += (axis === 'row' ? cw : ch) + COLUMN_GAP * unit + step;

    const blocks = scene.columns[column.kind];
    const innerW = (column.w - COLUMN_PAD * 2) * unit;
    const innerH = (column.h - COLUMN_PAD * 2) * unit;
    let bx = box.x + (box.w - innerW) / 2;
    let by = box.y + (box.h - innerH) / 2;
    column.parts.forEach((part, i) => {
      const block = blocks[i];
      const w = part.w * unit;
      const h = part.h * unit;
      const x = column.beside ? bx : bx + (innerW - w) / 2;
      const y = column.beside ? by + innerH - h : by;
      const frame = { id: `${column.kind}${block.id}`, kind: column.kind, side: block.side, x, y, w, h, seats: [] };
      out.frames.push(frame);
      const { cell } = part;
      const pad = PAD[column.kind];
      for (let s = 0; s < block.seats; s += 1) {
        const col = part.grid.across ? s % part.grid.across : Math.floor(s / part.grid.down);
        const row = part.grid.across ? Math.floor(s / part.grid.across) : s % part.grid.down;
        const rect = {
          x: x + (pad + col * cell.w) * unit,
          y: y + (pad + row * cell.h) * unit,
          w: cell.w * unit,
          h: cell.h * unit,
        };
        const token = block.tokens[s];
        if (token) out.tokens[token.id] = rect;
        else frame.seats.push({ x: (rect.x - x) / w, y: (rect.y - y) / h, w: rect.w / w, h: rect.h / h });
      }
      if (column.beside) bx += w + BLOCK_GAP * unit;
      else by += h + BLOCK_GAP * unit;
    });
  }

  if (scene.bundle) {
    // Its wagon turns into the new car.
    const frame = out.frames.find((f) => f.kind === scene.bundle.from);
    Object.assign(out.tokens, bundleRects(scene, frame, width, height, unit));
    frame.gone = true;
  }
  return out;
}
