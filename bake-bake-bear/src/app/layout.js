/**
 * Where everything goes, as plain numbers, so tests can prove that nothing
 * overlaps and every cupcake stays big enough to count.
 */

/** The painted cupcake inside its square picture. */
export const CUP_ART = Object.freeze({ left: 0.152, right: 0.848, top: 0.059, bottom: 0.9375 });
const CUP_WIDE = CUP_ART.right - CUP_ART.left;
/** The painted plate inside `plate.webp`. */
const PLATE = Object.freeze({ w: 480, h: 220, left: 63, right: 416, top: 11, bottom: 209 });
/** `box-ten.webp`: the whole box, and the open tray that holds all ten cupcakes. */
export const BOX = Object.freeze({
  w: 600,
  h: 380,
  whole: { x: 32, y: 15, w: 536, h: 350 },
  tray: { x: 52, y: 168, w: 496, h: 190 },
  cupcake: 73,
});
const BEAR_RATIO = 1.2;
/** The most a picture may grow. The plate is one smooth shape, so it bears more than the rest. */
const CUP_MAX = 150;
const PLATE_IMG_MAX = 380;
const BOX_IMG_MAX = 324;
const HERO_MAX = 324;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** `short`: phone on its side. `phone`: phone upright. `tall`, `wide`: tablets and desktops. */
export function screenKind(W, H) {
  if (W > H) return H < 460 ? 'short' : 'wide';
  return W <= 560 ? 'phone' : 'tall';
}

/** Buttons in a row or a column, centred in `area`. */
function spread(area, count, { max, gap, down = false }) {
  const [length, across] = down ? [area.h, area.w] : [area.w, area.h];
  const size = Math.min(max, (length - gap * (count - 1)) / count);
  const from = (length - size * count - gap * (count - 1)) / 2;
  return range(count).map((i) => {
    const at = from + i * (size + gap);
    return down
      ? { x: area.x, y: area.y + at, w: across, h: size }
      : { x: area.x + at, y: area.y, w: size, h: across };
  });
}

/**
 * The play screen. `dense` means a visit with six or more ten-boxes, which need
 * the full width of a sideways phone. In `jumps` the bear lives on the board.
 */
export function playFrame(W, H, { count = 3, dots = false, dense = false, jumps = false } = {}) {
  const kind = screenKind(W, H);
  const small = kind === 'short' || kind === 'phone';
  const btn = small ? 56 : 64;
  const edge = small ? 8 : 14;
  const top = kind === 'short' ? 5 : small ? 8 : 12;
  const mute = { x: edge, y: top, w: btn, h: btn };
  // Room for two buttons on the right, whether or not both are there.
  const endW = 2 * btn + 8;
  const free = { x: edge + btn + 10, w: W - 2 * edge - btn - endW - 20 };
  const under = top + btn;
  // What the table's edge takes away from the board on each side.
  const rim = small ? (dense ? 5 : 8) : 12;
  const frame = { kind, small, rim, btn, edge, mute, end: { x: W - edge - endW, y: top, w: endW, h: btn } };

  if (kind === 'short') {
    const pips = { x: free.x, y: top + 6, w: Math.min(176, free.w * 0.4), h: 44 };
    const rest = { x: pips.x + pips.w + 12, w: free.w - pips.w - 12 };
    const eqW = Math.min(300, rest.w);
    const equation = { x: rest.x + (rest.w - eqW) / 2, y: top, w: eqW, h: 56 };
    if (dense) {
      const barY = H - 4 - 66;
      return {
        ...frame,
        pips,
        equation,
        bear: { x: edge, y: H - 4 - 70, w: 70 / BEAR_RATIO, h: 70 },
        choices: spread({ x: 80, y: barY, w: W - 160, h: 66 }, count, { max: 170, gap: 16 }),
        stage: { x: 4, y: under + 3, w: W - 8, h: barY - 6 - under - 3 },
        tag: 26,
      };
    }
    const railW = dots ? 138 : 116;
    const body = { y: under + 6, h: H - 6 - under - 6 };
    const bearW = jumps ? 0 : Math.min(128, W * 0.16);
    const left = jumps ? edge : edge + bearW + 6;
    return {
      ...frame,
      pips,
      equation,
      bear: jumps ? null : { x: edge, y: H - 6 - bearW * BEAR_RATIO, w: bearW, h: bearW * BEAR_RATIO },
      choices: spread({ x: W - edge - railW, y: body.y, w: railW, h: body.h }, count, { max: 104, gap: 10, down: true }),
      stage: { x: left, y: body.y, w: W - edge - railW - 10 - left, h: body.h },
      tag: 34,
    };
  }

  if (kind === 'phone') {
    const pips = { x: free.x, y: top + 6, w: free.w, h: 44 };
    const barH = dots ? 104 : 88;
    const bar = { x: edge, y: H - 8 - barH, w: W - 2 * edge, h: barH };
    const bearH = jumps ? 72 : dense ? 80 : clamp(H * 0.17, 80, 130);
    const bearW = bearH / BEAR_RATIO;
    const row = { y: under + 6, h: bearH };
    const eqX = jumps ? edge : edge + bearW + 8;
    const eqH = Math.min(76, bearH);
    const stageY = row.y + row.h + 6;
    return {
      ...frame,
      pips,
      equation: { x: eqX, y: row.y + (row.h - eqH) / 2, w: W - edge - eqX, h: eqH },
      bear: jumps ? null : { x: edge, y: row.y, w: bearW, h: bearH },
      choices: spread(bar, count, { max: 150, gap: 12 }),
      stage: { x: 4, y: stageY, w: W - 8, h: bar.y - 8 - stageY },
      tag: dense ? 30 : 38,
    };
  }

  const pipsW = Math.min(280, free.w);
  const pips = { x: clamp((W - pipsW) / 2, free.x, free.x + free.w - pipsW), y: top + 4, w: pipsW, h: 56 };
  const eqH = kind === 'tall' ? 104 : clamp(H * 0.122, 76, 104);
  const eqW = Math.min(kind === 'tall' ? 560 : 520, W - 2 * edge);
  const equation = { x: (W - eqW) / 2, y: under + 8, w: eqW, h: eqH };
  const below = equation.y + eqH + 10;

  if (kind === 'tall') {
    const band = { y: H - 14 - 236, h: 236 };
    const bearW = jumps ? 0 : band.h / BEAR_RATIO;
    const left = jumps ? edge : edge + bearW + 16;
    const barH = jumps ? 140 : 150;
    const barY = jumps ? H - 16 - barH : band.y + (band.h - barH) / 2;
    const stageEnd = jumps ? barY : band.y;
    return {
      ...frame,
      pips,
      equation,
      bear: jumps ? null : { x: edge, y: band.y, w: bearW, h: band.h },
      choices: spread({ x: left, y: barY, w: W - edge - left, h: barH }, count, { max: 210, gap: 18 }),
      stage: { x: edge, y: below, w: W - 2 * edge, h: stageEnd - 12 - below },
      tag: 54,
    };
  }

  const barH = clamp(H * 0.15, 100, 130);
  const barY = H - 14 - barH;
  const stageH = barY - 12 - below;
  const bearW = jumps ? 0 : Math.min(HERO_MAX, W * 0.215, stageH / BEAR_RATIO);
  const left = jumps ? edge : edge + bearW + 10;
  return {
    ...frame,
    pips,
    equation,
    bear: jumps ? null : { x: edge, y: barY - 12 - bearW * BEAR_RATIO, w: bearW, h: bearW * BEAR_RATIO },
    choices: spread({ x: edge, y: barY, w: W - 2 * edge, h: barH }, count, { max: 220, gap: 22 }),
    stage: { x: left, y: below, w: W - edge - left, h: stageH },
    tag: dense ? 42 : 50,
  };
}

/* ---------- boards: positions inside the stage ---------- */

/** Rows of cells, each row centred, in reading order. */
function cells(count, cols, w, h, W, H, gapX, gapY) {
  const rows = Math.ceil(count / cols);
  const top = (H - rows * h - (rows - 1) * gapY) / 2;
  return range(count).map((i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? count - row * cols : cols;
    const left = (W - inRow * w - (inRow - 1) * gapX) / 2;
    return { x: left + (i % cols) * (w + gapX), y: top + row * (h + gapY), w, h };
  });
}

/** One plate of `b` cupcakes, measured in cupcake pictures. */
function plateUnits(b) {
  const rows = b <= 3 ? [b] : [2, b - 2];
  const most = Math.max(...rows);
  const step = 0.78;
  const plateW = Math.max(1.4, most * step + 0.42);
  const plateH = plateW * (rows.length > 1 ? 0.56 : 0.44);
  const front = plateH * (rows.length > 1 ? 0.84 : 0.7);
  const cups = rows.flatMap((n, r) => {
    const base = front - (rows.length - 1 - r) * 0.74;
    return range(n).map((i) => ({
      x: plateW / 2 + (i - (n - 1) / 2) * step - 0.5,
      y: base - CUP_ART.bottom,
    }));
  });
  const top = Math.min(0, ...cups.map((cup) => cup.y + CUP_ART.top));
  return {
    w: plateW,
    h: plateH - top,
    plate: { x: 0, y: -top, w: plateW, h: plateH },
    cups: cups.map((cup) => ({ x: cup.x, y: cup.y - top })),
  };
}

const shapeOf = (rect, scaleX, scaleY = scaleX) => ({ x: rect.x * scaleX, y: rect.y * scaleY, w: rect.w * scaleX, h: rect.h * scaleY });

/** The label under a group, never outside the stage. */
function under(cell, tag, W, H) {
  return { x: clamp(cell.x + cell.w / 2, tag, W - tag), y: Math.min(H - tag / 2, cell.y + cell.h + tag / 2 + 1) };
}

/** `a` plates of `b`. Every group is `{ rect, tag, plate, cups }`; parts are relative to `rect`. */
export function platesLayout(W, H, a, b, { tag, ring = 0 }) {
  const unit = plateUnits(b);
  const gap = Math.min(20, W * 0.02);
  const plateImg = (PLATE.w / (PLATE.right - PLATE.left)) * unit.w;
  const cap = Math.min(CUP_MAX, PLATE_IMG_MAX / plateImg);
  let best = null;
  for (let cols = 1; cols <= a; cols += 1) {
    const rows = Math.ceil(a / cols);
    const c = Math.min(
      cap,
      ((W - (cols - 1) * gap) / cols - 2 * ring) / unit.w,
      ((H - (rows - 1) * 4) / rows - tag - 2 - 2 * ring) / unit.h,
    );
    if (!best || c > best.c + 0.01) best = { c, cols };
  }
  const { c, cols } = best;
  // Spare room goes between the groups, so they read as groups.
  const gapX = clamp((W - cols * (unit.w * c + 2 * ring)) / (cols + 1), gap, 54);
  const w = unit.w * c + 2 * ring;
  const h = unit.h * c + 2 * ring;
  const spots = cells(a, cols, w, h + tag + 2, W, H, gapX, 4);
  const sx = (unit.w * c) / (PLATE.right - PLATE.left);
  const sy = (unit.plate.h * c) / (PLATE.bottom - PLATE.top);
  return {
    cup: c * CUP_WIDE,
    groups: spots.map((spot) => {
      const rect = { x: spot.x, y: spot.y, w, h };
      return {
        rect,
        tag: under(rect, tag, W, H),
        plate: {
          x: ring - PLATE.left * sx, y: ring + unit.plate.y * c - PLATE.top * sy, w: PLATE.w * sx, h: PLATE.h * sy,
        },
        cups: unit.cups.map((cup) => ({ x: ring + cup.x * c, y: ring + cup.y * c, w: c, h: c })),
      };
    }),
  };
}

/** How much bigger a picture must get before a row that is not full is worth it. */
const FULL_ROWS = 0.86;

/**
 * `a` boxes of ten, whole or cropped to the open tray inside a cardboard `edge`.
 */
export function boxesLayout(W, H, a, { tag, cropped, ring = 0, border = 2 }) {
  const part = cropped ? BOX.tray : BOX.whole;
  const edge = (cropped ? border : 0) + ring;
  const lane = tag * 1.6;
  // The labels go below every box, or two rows or two columns share one lane for them.
  const options = range(a).map((i) => ({ cols: i + 1, rows: Math.ceil(a / (i + 1)), labels: 'below' }));
  for (const option of [...options]) {
    if (option.rows === 2) options.push({ ...option, labels: 'rows' });
    if (option.cols === 2) options.push({ ...option, labels: 'columns' });
  }
  let best = null;
  for (const option of options) {
    const { cols, rows, labels } = option;
    const space = {
      w: labels === 'columns' ? (W - lane) / 2 : (W - (cols - 1) * 4) / cols,
      h: labels === 'rows' ? (H - tag - 4) / 2 : (H - (rows - 1) * 4) / rows - (labels === 'below' ? tag + 2 : 0),
    };
    const s = Math.min(BOX_IMG_MAX / BOX.w, (space.w - 2 * edge) / part.w, (space.h - 2 * edge) / part.h);
    const score = s * (a % cols ? FULL_ROWS : 1);
    if (!best || score > best.score + 0.001) best = { ...option, s, score };
  }
  const { s, cols, rows, labels } = best;
  const w = part.w * s + 2 * edge;
  const h = part.h * s + 2 * edge;
  // Relative to the box itself, which stands inside its ring and cardboard edge.
  const img = { x: -part.x * s, y: -part.y * s, w: BOX.w * s, h: BOX.h * s };
  const below = labels === 'below' ? tag + 2 : 0;
  const gapX = labels === 'columns' ? lane : clamp((W - cols * w) / (cols + 1), 4, 36);
  const gapY = labels === 'rows' ? tag + 4 : below ? 4 : clamp((H - rows * h) / (rows + 1), 4, 24);
  const groups = cells(a, cols, w, h + below, W, H, gapX, gapY).map((cell, i) => {
    const rect = { ...cell, h };
    if (labels === 'rows') return { rect, tag: { x: clamp(cell.x + w / 2, tag, W - tag), y: H / 2 } };
    if (labels === 'below') return { rect, tag: under(rect, tag, W, H) };
    // An odd last box keeps its place in the left column.
    rect.x = W / 2 + (i % 2 ? lane / 2 : -lane / 2 - w);
    return { rect, tag: { x: W / 2, y: cell.y + h / 2 } };
  });
  return { cup: BOX.cupcake * s, cropped, groups: groups.map((g) => ({ ...g, img })) };
}

/** A tin of `a` rows of `b`, split after five so that nobody has to count past five. */
export function trayLayout(W, H, a, b, { tag }) {
  const pad = clamp(H * 0.03, 4, 14) - (H < 220 ? 1.5 : 0);
  const lane = tag * 1.4 + 6;
  const splitX = b > 5 ? 1 : 0;
  const splitY = a > 5 ? 1 : 0;
  const share = H < 220 ? 0.2 : 0.3;
  const cell = Math.min(
    CUP_MAX / 1.1,
    (W - lane - 2 * pad) / (b + splitX * share),
    (H - 2 * pad) / (a + splitY * share),
  );
  const gap = cell * share;
  const tin = { w: b * cell + splitX * gap + 2 * pad, h: a * cell + splitY * gap + 2 * pad };
  // Centred as if the label lane were on both sides, while there is room for that.
  tin.x = clamp((W - tin.w) / 2, 0, W - lane - tin.w);
  tin.y = (H - tin.h) / 2;
  const at = (i) => pad + i * cell + (i >= 5 ? gap : 0);
  const cup = cell * 1.1;
  return {
    cup: cup * CUP_WIDE,
    cell,
    tin,
    dividers: [
      ...(splitX ? [{ x: at(5) - gap * 0.66, y: pad * 0.7, w: gap * 0.32, h: tin.h - pad * 1.4 }] : []),
      ...(splitY ? [{ x: pad * 0.7, y: at(5) - gap * 0.66, w: tin.w - pad * 1.4, h: gap * 0.32 }] : []),
    ],
    groups: range(a).map((r) => ({
      rect: { x: tin.x, y: tin.y + at(r), w: tin.w, h: cell },
      tag: { x: tin.x + tin.w + lane / 2, y: tin.y + at(r) + cell / 2 },
      cups: range(b).map((i) => ({ x: at(i) + (cell - cup) / 2, y: (cell - cup) / 2, w: cup, h: cup })),
      wells: range(b).map((i) => shapeOf({ x: at(i) / cell + 0.06, y: 0.06, w: 0.88, h: 0.88 }, cell)),
    })),
  };
}

/** Stepping tiles `1..a` in one or two rows, a mat to start on, and room for the bear above them. */
export function jumpsLayout(W, H, a, { tag }) {
  const badge = { h: clamp(tag * 1.1, 40, 60) };
  const mat = 0.95;
  let best = null;
  for (const rows of [1, 2, 3]) {
    const n = Math.ceil(a / rows);
    const rowH = (H - badge.h - 4) / rows - tag - 4;
    const tile = Math.min(150, (W / (n + mat)) * 0.88, rowH / 1.95);
    if (!best || tile > best.tile * 1.12) best = { rows, n, rowH, tile };
  }
  const { rows, n, rowH, tile } = best;
  const tileH = tile * 0.8;
  const step = Math.min(W / (n + mat), tile * 1.5);
  // No wider than his own place, or he would stand on the next number.
  const bearH = Math.min(HERO_MAX, tile * 2.1, step * 1.4, rowH - tileH + tile * 0.1);
  const used = tileH + bearH - tile * 0.1 + tag + 4;
  const spare = Math.max(0, (H - badge.h - 4 - rows * used) / (rows + 1));
  const left = (W - step * (n + mat)) / 2;
  const place = (i) => {
    const row = Math.floor(i / n);
    const y = badge.h + 4 + spare + row * (used + spare) + bearH - tile * 0.1;
    return { x: left + step * (mat + (i % n)) + (step - tile) / 2, y, w: tile, h: tileH };
  };
  const tiles = range(a).map(place);
  const first = tiles[0];
  const start = { x: left + (step * mat - tile * 0.8) / 2, y: first.y + tileH * 0.25, w: tile * 0.8, h: tileH * 0.6 };
  const bearW = bearH / BEAR_RATIO;
  const stand = (rect, feet) => ({ x: clamp(rect.x + rect.w / 2 - bearW / 2, 0, W - bearW), y: feet - bearH * 0.965, w: bearW, h: bearH });
  return {
    badge: { x: W / 2, y: badge.h / 2 + 2, h: badge.h },
    start,
    groups: tiles.map((rect) => ({ rect, tag: under(rect, tag, W, H) })),
    /** `bear[k]` stands on tile `k`; `bear[0]` waits on the mat. */
    bear: [stand(start, start.y + start.h * 0.5), ...tiles.map((rect) => stand(rect, rect.y + tile * 0.1))],
  };
}

/* ---------- map ---------- */

export function mapLayout(W, H, count) {
  const kind = screenKind(W, H);
  const small = kind === 'short' || kind === 'phone';
  const btn = small ? 56 : 64;
  const edge = small ? 8 : 14;
  const top = kind === 'short' ? 5 : small ? 8 : 12;
  const ownRow = kind === 'phone' || kind === 'tall';
  const free = ownRow
    ? { x: edge, y: top + btn + 8, w: W - 2 * edge }
    : { x: edge + btn + 14, y: top, w: W - 2 * edge - btn - (3 * btn + 16) - 28 };
  const gap = small ? 8 : 14;
  const badgeW = Math.min(ownRow ? 150 : 124, (free.w - 3 * gap) / 4);
  const badgeH = Math.max(btn, badgeW * (120 / 220));
  const start = free.x + (free.w - 4 * badgeW - 3 * gap) / 2;
  const badges = range(4).map((i) => ({ x: start + i * (badgeW + gap), y: free.y, w: badgeW, h: badgeH }));
  const body = { x: edge, y: free.y + badgeH + (small ? 8 : 18), w: W - 2 * edge };
  body.h = H - edge - body.y;

  // Picture (800 x 560) with a strip of stamps below it.
  const strip = small ? 30 : 48;
  const space = small ? 8 : 18;
  let best = null;
  for (let cols = 1; cols <= count; cols += 1) {
    const rows = Math.ceil(count / cols);
    if (count % cols) continue;
    const w = Math.min(430, (body.w - (cols - 1) * space) / cols, ((body.h - (rows - 1) * space) / rows - strip) / 0.7);
    if (!best || w > best.w + 0.5) best = { cols, w };
  }
  const h = best.w * 0.7 + strip;
  const cards = cells(count, best.cols, best.w, h, body.w, body.h, space, space)
    .map((r) => ({ ...r, x: r.x + body.x, y: r.y + body.y }));
  // The bear comes along when the cards leave room beside them.
  const side = Math.min(...cards.map((r) => r.x)) - 2 * edge;
  const bearW = Math.min(230, side);
  const bear = side >= 130 ? { x: edge, y: H - edge - bearW * BEAR_RATIO, w: bearW, h: bearW * BEAR_RATIO } : null;
  return { kind, btn, edge, top, badges, cards, strip, bear };
}
