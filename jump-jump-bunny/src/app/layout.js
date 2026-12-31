/**
 * All sizes come from the visible width and height, as plain rectangles, so
 * they can be tested without a browser. Boards give rectangles inside the
 * stage: { x, y, w, h } in px.
 */
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function layoutMode(w, h) {
  if (h > w || w < 600) return 'stacked';
  return h < 500 ? 'compact' : 'wide';
}

/** Sizes of the parts around the stage. */
export function frameSizes(w, h) {
  const mode = layoutMode(w, h);
  const small = mode === 'compact' || w < 600;
  return {
    mode,
    edge: small ? 8 : 16,
    chrome: small ? 56 : 64,
    prompt: mode === 'compact' ? 56 : small ? clamp(h * 0.1, 60, 84) : clamp(h * 0.11, 72, 104),
    bar: mode === 'stacked' ? clamp(h * 0.15, 92, 150) : clamp(h * 0.18, 104, 150),
    rail: clamp(w * 0.25, 188, 230),
  };
}

/* ---------- map: one picture panel for each activity ---------- */

/** Card pictures are this size, with scenery to spare around the part that matters. */
export const CARD_ART = Object.freeze({ w: 960, h: 640 });
export const CARD_BORDER = 5;
/** Air between the border and the part that matters. */
const CARD_AIR = 3;

/**
 * Panels that fill the box, in the arrangement that draws the pictures largest.
 * `shows` holds, for each card, the part of its picture that must be seen.
 * Pictures are placed from inside the border of their card.
 */
export function cardsLayout(shows, W, H) {
  const count = shows.length;
  const gap = Math.min(W, H) > 480 ? 22 : 12;
  const rim = 2 * (CARD_BORDER + CARD_AIR);
  let best = null;
  for (let cols = 1; cols <= count; cols += 1) {
    const rows = Math.ceil(count / cols);
    const w = Math.floor((W - gap * (cols - 1)) / cols);
    const h = Math.floor((H - gap * (rows - 1)) / rows);
    const scales = shows.map((show) => Math.min((w - rim) / show.w, (h - rim) / show.h));
    const least = Math.min(...scales);
    if (!best || least > best.least * 1.01) best = { cols, w, h, scales, least };
  }
  const { cols, w, h, scales } = best;
  const view = { w: w - 2 * CARD_BORDER, h: h - 2 * CARD_BORDER };
  const pictures = shows.map((show, i) => {
    const scale = Math.max(scales[i], view.w / CARD_ART.w, view.h / CARD_ART.h);
    const size = { w: CARD_ART.w * scale, h: CARD_ART.h * scale };
    // The part that matters in the middle, unless the scenery would then end inside the panel.
    const x = clamp(view.w / 2 - (show.x + show.w / 2) * scale, view.w - size.w, 0);
    const y = clamp(view.h / 2 - (show.y + show.h / 2) * scale, view.h - size.h, 0);
    return { x, y, ...size };
  });
  return { cols, gap, w, h, pictures };
}

/** `count` cells in rows of `cols`, the whole block centred in a box. */
function cells(count, cols, box, w, h, gapX = 0, gapY = 0, centreRows = false) {
  const rows = Math.ceil(count / cols);
  const x0 = box.x + (box.w - cols * w - (cols - 1) * gapX) / 2;
  const y0 = box.y + (box.h - rows * h - (rows - 1) * gapY) / 2;
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? count - row * cols : cols;
    const shift = centreRows ? ((cols - inRow) * (w + gapX)) / 2 : 0;
    return { x: x0 + shift + (i % cols) * (w + gapX), y: y0 + row * (h + gapY), w, h };
  });
}

/* ---------- how many: bunnies on flower pads ---------- */

const BUNNY_CELL = 0.56; // width / height of a bunny with its pad

/**
 * Up to five bunnies stand in one row, as large as fits. Six to ten use a
 * 2 x 5 ten-frame with its empty pads. Level 1 may use two short rows on a
 * narrow screen, where they are much larger.
 */
export function bunniesLayout(W, H, count, level) {
  // Clear of the screen edge and of the answers below.
  const box = { x: 10, y: 0, w: W - 20, h: H - 18 };
  const size = (cols, rows) => Math.min(box.w / cols, (box.h / rows) * BUNNY_CELL, 320);
  const frame = count > 5;
  const slots = frame ? 10 : count;
  let cols = frame ? 5 : count;
  if (level === 1 && count > 3) {
    const half = Math.ceil(count / 2);
    if (size(half, 2) > size(count, 1) * 1.15) cols = half;
  }
  const rows = Math.ceil(slots / cols);
  const w = size(cols, rows);
  const h = w / BUNNY_CELL;
  const gapX = clamp((box.w - cols * w) / cols, 0, w * 0.18);
  const gapY = clamp((box.h - rows * h) / rows, 0, h * 0.12);
  return cells(slots, cols, box, w, h, gapX, gapY, !frame);
}

/* ---------- hop to: start, pads, burrow with its number ---------- */

export function hopLayout(W, H, pads) {
  const rows = pads / 5;
  const BURROW = 1.2; // width / height
  const place = (start, field, sign, burrow) => {
    const w = Math.min(field.w / 5, (field.h / rows) * 1.15);
    const h = Math.min(field.h / rows, w * 1.9);
    // Feet stand on the pad, the ears stay below the row above.
    const hero = Math.min(h * 0.74, w * 1.5, start.w * 1.45, start.h * 0.94);
    return { pads: cells(pads, 5, field, w, h), start: { x: start.x + start.w / 2, y: start.y + start.h }, hero, sign, burrow };
  };
  /** Five pads in a winding row, high and low, are half as big again as in a straight one. */
  const winding = (field, room) => {
    const w = Math.min(field.w / (1 + 4 * 0.62), field.h / 2.15, 280);
    const hero = Math.min(w * 1.3, room);
    const x0 = field.x + (field.w - w * (1 + 4 * 0.62)) / 2;
    const y0 = field.y + (field.h - hero * 0.8 - w * 1.05) / 2 + hero * 0.8;
    const row = Array.from({ length: pads }, (_, i) => ({ x: x0 + i * w * 0.62, y: y0 + (i % 2) * w * 0.52, w, h: w * 0.5 }));
    return { pads: row, hero };
  };
  if (W > H * 1.1) {
    const few = pads === 5;
    const side = few ? clamp(W * 0.25, 150, 420) : clamp(W * 0.22, 150, 340);
    const lead = few ? clamp(W * 0.15, 88, 260) : clamp(W * 0.12, 88, 200);
    const burrowH = Math.min(side / BURROW, H * 0.56);
    const burrowW = burrowH * BURROW;
    const signH = Math.min(H - burrowH - 8, side * 0.78);
    const top = (H - burrowH - 8 - signH) / 2;
    const right = W - side;
    const start = { x: 0, y: H * 0.2, w: lead, h: H * 0.6 };
    const field = { x: lead + 6, y: 0, w: right - lead - 18, h: H };
    const board = place(
      start,
      field,
      { x: right, y: top, w: side, h: signH },
      { x: right + (side - burrowW) / 2, y: top + signH + 8, w: burrowW, h: burrowH },
    );
    const wound = few ? winding(field, Math.min(lead * 1.5, H * 0.62)) : null;
    return wound && wound.pads[0].w > board.pads[0].w * 1.1 ? { ...board, ...wound } : board;
  }
  // Tall screen: number on top, burrow below, pads between.
  const topH = H * 0.26;
  const burrowH = Math.min(H * 0.3, W * 0.62);
  const burrowW = burrowH * BURROW;
  const signW = Math.min(W * 0.62, topH * 1.9);
  const field = { x: 0, y: topH + 8, w: W, h: H - topH - burrowH - 16 };
  const board = place(
    { x: 0, y: 0, w: W - signW - 8, h: topH },
    field,
    { x: W - signW, y: 0, w: signW, h: topH },
    { x: (W - burrowW) / 2, y: H - burrowH, w: burrowW, h: burrowH },
  );
  if (pads > 5) return board;
  return { ...board, ...winding(field, Math.min((W - signW - 8) * 1.45, topH * 0.94)) };
}

/* ---------- what next: a row of stones, or stairs on a tall screen ---------- */

const STONE = 0.66; // height / width

export function stonesLayout(W, H, count) {
  const gap = 0.08;
  const rowW = Math.min(W / (count + (count - 1) * gap), H / (STONE + 1.35), 270);
  const rowHero = Math.min(H - rowW * STONE * 1.2, rowW * 1.3);
  // Stairs: each stone up and to the right; the bunny stands on its free left part.
  let stairs = null;
  for (let w = Math.min(W * 0.6, 220); w > rowW * 1.15; w -= 2) {
    const dx = (W - w) / (count - 1);
    const dy = w * STONE + 6;
    const hero = Math.min(dx * 1.5, w * 1.1);
    if (dy * (count - 1) + w * STONE + hero <= H) {
      stairs = { w, dx, dy, hero };
      break;
    }
  }
  if (stairs) {
    const { w, dx, hero } = stairs;
    const h = w * STONE;
    const dy = Math.min((H - h - hero) / (count - 1), h * 1.35);
    const top = (H - dy * (count - 1) - h - hero) / 2 + hero;
    const stones = Array.from({ length: count }, (_, i) => ({ x: i * dx, y: top + (count - 1 - i) * dy, w, h }));
    return { stairs: true, stones, hero, feet: stones.map((s) => ({ x: s.x + Math.min(dx, w) / 2, y: s.y + h * 0.05 })) };
  }
  const h = rowW * STONE;
  const total = count * rowW + (count - 1) * rowW * gap;
  const y = (H - h * 1.2 - rowHero) / 2 + rowHero;
  const stones = Array.from({ length: count }, (_, i) => ({ x: (W - total) / 2 + i * rowW * (1 + gap), y, w: rowW, h }));
  return { stairs: false, stones, hero: rowHero, feet: stones.map((s) => ({ x: s.x + rowW / 2, y: s.y + h * 0.09 })) };
}

/* ---------- tens and ones: baskets above or beside a tray ---------- */

const BASKET = 0.78; // height / width
const CARROT = 0.62; // width / height of a tray hole

function fitAmount(box, tens, ones) {
  const cols = tens > 5 ? 5 : Math.max(tens, 1);
  const rows = Math.ceil(tens / 5);
  const gap = 8;
  const basketIn = (w, h) => (tens ? Math.min(w / cols, h / rows / BASKET) : Infinity);
  // A tray of 2 x 5 holes with a rim.
  const holeIn = (w, h) => (ones ? Math.min((w - 12) / 5, ((h - 12) / 2) * CARROT) : Infinity);
  let best = null;
  const steps = tens && ones ? Array.from({ length: 15 }, (_, i) => 0.2 + i * 0.045) : [tens ? 1 : 0];
  for (const share of steps) {
    for (const beside of tens && ones ? [true, false] : [false]) {
      const space = tens && ones ? gap : 0;
      const a = beside ? { w: (box.w - space) * share, h: box.h } : { w: box.w, h: (box.h - space) * share };
      const b = beside ? { w: (box.w - space) * (1 - share), h: box.h } : { w: box.w, h: (box.h - space) * (1 - share) };
      const basket = Math.min(basketIn(a.w, a.h), 300);
      // A ten should look bigger than a one.
      const hole = Math.min(holeIn(b.w, b.h), tens ? Math.max(basket * 0.3, 34) : 110);
      const score = Math.min(basket, hole * 3.3) + 0.05 * (basket + hole);
      if (!best || score > best.score) best = { score, beside, basket, hole };
    }
  }
  return { ...best, cols, rows, gap: tens && ones ? gap : 0 };
}

/**
 * Baskets of ten in rows of five and a 2 x 5 tray for the ones.
 * `like` sizes the parts for the larger of two amounts, so both sides match.
 */
export function amountLayout(box, n, like = { tens: Math.floor(n / 10), ones: n % 10 > 0 }) {
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const fit = fitAmount(box, like.tens, like.ones);
  const basketsW = like.tens ? fit.cols * fit.basket : 0;
  const basketsH = like.tens ? fit.rows * fit.basket * BASKET : 0;
  const trayW = like.ones ? fit.hole * 5 + 12 : 0;
  const trayH = like.ones ? (fit.hole / CARROT) * 2 + 12 : 0;
  const w = fit.beside ? basketsW + fit.gap + trayW : Math.max(basketsW, trayW);
  const h = fit.beside ? Math.max(basketsH, trayH) : basketsH + fit.gap + trayH;
  const x = box.x + (box.w - w) / 2;
  const y = box.y + (box.h - h) / 2;
  const area = fit.beside
    ? { x, y: y + (h - basketsH) / 2, w: basketsW, h: basketsH }
    : { x: x + (w - basketsW) / 2, y, w: basketsW, h: basketsH };
  const tray = fit.beside
    ? { x: x + basketsW + fit.gap, y: y + (h - trayH) / 2, w: trayW, h: trayH }
    : { x: x + (w - trayW) / 2, y: y + basketsH + fit.gap, w: trayW, h: trayH };
  const bw = fit.basket;
  const baskets = Array.from({ length: tens }, (_, i) => ({
    x: area.x + (i % 5) * bw,
    y: area.y + Math.floor(i / 5) * bw * BASKET,
    w: bw,
    h: bw * BASKET,
  }));
  const holeH = fit.hole / CARROT;
  const holes = Array.from({ length: 10 }, (_, i) => ({
    x: tray.x + 6 + (i % 5) * fit.hole,
    y: tray.y + 6 + Math.floor(i / 5) * holeH,
    w: fit.hole,
    h: holeH,
  }));
  return { baskets, tray: ones ? tray : null, holes: ones ? holes : [] };
}

/** Carrots to count, with the bunny beside (wide) or below (tall) them. */
export function carrotsLayout(W, H, n) {
  if (W > H * 1.1) {
    const side = clamp(W * 0.17, 90, 200);
    const hero = Math.min(side * 1.35, H * 0.7);
    return { hero, feet: { x: side / 2, y: H * 0.5 + hero * 0.55 }, ...amountLayout({ x: side + 8, y: 0, w: W - side - 8, h: H }, n) };
  }
  const strip = clamp(H * 0.27, 84, 220);
  return { hero: strip * 0.94, feet: { x: W / 2, y: H - 2 }, ...amountLayout({ x: 0, y: 0, w: W, h: H - strip - 6 }, n) };
}

/* ---------- order: three rising steps ---------- */

export function stepsLayout(W, H) {
  const w = Math.min(W, H * 1.9, 1000);
  const x0 = (W - w) / 2;
  const step = w / 3.85;
  const hero = Math.min(H * 0.34, step * 1.25);
  const top = H - hero;
  const steps = [0.46, 0.73, 1].map((share, i) => ({
    x: x0 + step * (0.85 + i) + 3,
    y: H - top * share,
    w: step - 6,
    h: top * share,
  }));
  return { hero, start: { x: x0 + step * 0.42, y: H - 2 }, steps };
}

/* ---------- compare: two picnic blankets ---------- */

export function blanketsLayout(W, H, a, b) {
  const gap = 12;
  const beside = W > H * 1.25;
  const w = beside ? Math.min((W - gap) / 2, 620) : W;
  const h = beside ? H : (H - gap) / 2;
  const x0 = beside ? (W - 2 * w - gap) / 2 : 0;
  const like = { tens: Math.floor(Math.max(a, b) / 10), ones: a % 10 > 0 || b % 10 > 0 };
  // Small amounts, ten included, are loose carrots in one ten-frame.
  const frame = Math.max(a, b) <= 10;
  return [a, b].map((n, i) => {
    const rect = beside ? { x: x0 + i * (w + gap), y: 0, w, h } : { x: 0, y: i * (h + gap), w, h };
    const rim = Math.min(18, h * 0.07);
    if (frame) {
      const cellW = Math.min((w - 2 * rim) / 5, ((h - 2 * rim) / 2) * 0.58, 150);
      return { rect, holes: cells(10, 5, { x: 0, y: 0, w, h }, cellW, cellW / 0.58) };
    }
    const tagOnTop = h > w * 0.62;
    const tag = tagOnTop
      ? { x: w / 2 - w * 0.2, y: rim * 0.6, w: w * 0.4, h: clamp(h * 0.17, 40, 84) }
      : { x: rim * 0.6, y: h / 2 - Math.min(h * 0.3, 42), w: clamp(w * 0.19, 58, 110), h: Math.min(h * 0.6, 84) };
    const inner = tagOnTop
      ? { x: rim, y: tag.y + tag.h + 4, w: w - 2 * rim, h: h - tag.y - tag.h - 4 - rim }
      : { x: tag.x + tag.w + 6, y: rim, w: w - tag.x - tag.w - 6 - rim, h: h - 2 * rim };
    const plain = { rect, tag, ...amountLayout(inner, n, like) };
    if (!like.tens) return plain;
    // Where baskets would be small, give them the whole width and put the number beside the tray.
    const rows = Math.ceil(like.tens / 5);
    const full = { x: rim, y: rim, w: w - 2 * rim, h: h - 2 * rim };
    const least = clamp(full.h * 0.34, 46, 100);
    const basket = Math.min(full.w / Math.min(5, like.tens), (full.h - least - 6) / rows / BASKET, 300);
    const plainBasket = amountLayout(inner, 10, like).baskets[0].w;
    if (plainBasket > 80 || basket < plainBasket * 1.08) return plain;
    const tens = basket * BASKET * rows;
    const low = Math.min(full.h - tens - 6, basket * 1.3, 150);
    const top = { ...full, y: full.y + (full.h - tens - 6 - low) / 2, h: tens };
    const under = { x: full.x, y: top.y + tens + 6, w: full.w, h: low };
    const numberW = clamp(full.w * 0.24, 58, 130);
    const tray = { ...under, x: under.x + numberW + 8, w: under.w - numberW - 8 };
    return {
      rect,
      tag: { ...under, y: under.y + (low - Math.min(low, 90)) / 2, w: numberW, h: Math.min(low, 90) },
      ...amountLayout(tray, n % 10, { tens: 0, ones: like.ones }),
      baskets: amountLayout(top, n - (n % 10), { tens: like.tens, ones: false }).baskets,
    };
  });
}
