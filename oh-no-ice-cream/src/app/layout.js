import { above, beside, emptyBoard, mat, pairs, path, tray, tubPairs, tubs } from './play/blocks.js';
import { sceneOf } from '../game/scene.js';

/**
 * Every screen is laid out here from the visible size, as pixel boxes
 * `{ x, y, w, h }`. Nothing touches the page, so tests can check that no box
 * overlaps another or leaves the screen.
 */
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const box = (x, y, w, h) => ({ x, y, w, h });
const GAP = 8;
const MAX_CELL = 150;

function frame(w, h) {
  const short = w > h && h < 480;
  const small = short || w < 600;
  const pad = small ? 8 : 16;
  const btn = small ? 56 : 64;
  const barH = btn + (small ? 12 : 20);
  const y = (barH - btn) / 2;
  const right = box(w - pad - btn, y, btn, btn);
  const right2 = box(right.x - GAP - btn, y, btn, btn);
  return {
    w, h, short, small, pad, btn, barH,
    wide: w > h && w >= 560,
    left: box(pad, y, btn, btn),
    // The same two corners on every screen.
    corner: { games: right2, mute: right },
    /** The free part of the top bar, from the left button to the right pair. */
    barLeft: pad + btn + GAP,
    barRight: right2.x - GAP,
  };
}

/** A strip in the middle of the top bar, moved or narrowed when the buttons need the room. */
function inBar(f, y, width, height, gap = 0) {
  const lo = f.barLeft + gap;
  const hi = f.barRight - gap;
  const w = Math.min(width, hi - lo);
  return box(clamp((f.w - w) / 2, lo, hi - w), y, w, height);
}

function row(count, area, gap) {
  const w = (area.w - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => box(area.x + i * (w + gap), area.y, w, area.h));
}

/** The biggest box of a given shape inside an area, standing on its floor. */
function stand(area, ratio, grow = 1) {
  const h = Math.min(area.h, area.w / ratio) * grow;
  const w = h * ratio;
  return box(area.x + (area.w - w) / 2, area.y + area.h - h, w, h);
}

/* ---------- play ---------- */

function boardOptions(problem) {
  const scene = sceneOf(problem);
  const options = [];
  if (scene.other) {
    if (scene.tubs) {
      return [
        { block: tubPairs(scene, false, true), bonus: [1, 1.6] },
        { block: tubPairs(scene, false, false) },
        { block: tubPairs(scene, true, false) },
      ];
    }
    return [10, 5].map((cols) => ({ block: pairs(scene.scoops, scene.other.scoops, cols), bonus: cols === 10 || scene.scoops <= 5 ? [1.3, 1.6] : [1, 1] }));
  }

  const trays = [];
  for (let first = 0; first < scene.scoops; first += 10) trays.push(tray(first, problem.level === 1 ? 5 : 10));
  const stacks = trays.length > 1 ? [above, beside] : [above];
  for (const stack of stacks) {
    const ones = trays.length ? stack(0.12, ...trays) : null;
    for (const tenCols of scene.tubs ? [5, 2, 3] : [5]) {
      const tens = tubs(scene.tubs, tenCols);
      for (const join of tens && ones ? [beside, above] : [above]) {
        const goods = join(0.2, tens, ones);
        if (scene.path) {
          for (const size of [1, 0.8, 1.25]) {
            for (const place of [above, beside]) {
              options.push({ block: place(0.16, goods, path(scene.path.tiles.length, size)), scale: Math.min(1, size) });
            }
          }
          continue;
        }
        for (const cols of [10, 5]) {
          options.push({ block: above(0.14, goods, mat(scene.fallTubs, scene.fallScoops, cols, beside)), scale: 1 });
        }
        for (const cols of [2, 3, 5]) {
          options.push({ block: beside(0.2, goods, mat(scene.fallTubs, scene.fallScoops, cols, above)), scale: 1 });
        }
      }
    }
  }
  return options;
}

/** Tries every arrangement and keeps the one with the biggest scoops. */
function fitBoard(problem, area) {
  let best = null;
  for (const { block, scale = 1, bonus = [1, 1] } of boardOptions(problem)) {
    const cell = Math.min(area.w / block.w, area.h / block.h, MAX_CELL);
    // In Twin Cones, one long row against one short row is the clearest picture.
    // With tubs, the clearest has a face at every row.
    // `bonus` is for small and for big scoops.
    const score = cell * scale * bonus[cell >= 44 ? 1 : 0];
    if (!best || score > best.score + 0.5) best = { block, cell, score };
  }
  const { block, cell } = best;
  const out = emptyBoard();
  const used = { w: block.w * cell, h: block.h * cell };
  block.put(area.x + (area.w - used.w) / 2, area.y + (area.h - used.h) / 2, cell, out);
  return { ...out, cell, used };
}

/** Widths in em, matched by .sum in play.css. */
const chipEm = (n) => 0.6 + 0.62 * String(n).length;
export function sumEm({ start, take, left }) {
  return chipEm(start) + chipEm(take) + chipEm(left) + 2 * 0.62 + 4 * 0.16;
}

function sumBox(problem, area) {
  const split = problem.split ? 1.7 : 1;
  const font = Math.min(area.h / (1.3 * split), area.w / sumEm(problem), 92);
  const h = 1.3 * split * font;
  const w = sumEm(problem) * font;
  return { ...box(area.x + (area.w - w) / 2, area.y + (area.h - h) / 2, w, h), font };
}

function dockBoxes(area, small, count) {
  const gap = small ? 8 : 16;
  const maxW = Math.min(area.w, area.h * 6 + gap * 2);
  const answerW = (maxW - gap * 2) / 3;
  const answersW = answerW * count + gap * (count - 1);
  const answers = box(area.x + (area.w - answersW) / 2, area.y, answersW, area.h);
  const actionW = Math.min(area.w, area.h * 3);
  return {
    answers: row(count, answers, gap),
    action: box(area.x + (area.w - actionW) / 2, area.y, actionW, area.h),
  };
}

function playWide(f, problem) {
  const { w, h, pad, short, barH } = f;
  const side = short ? clamp(w * 0.155, 96, 150) : clamp(w * 0.2, 150, 330);
  const ansH = short ? clamp(h * 0.2, 64, 80) : clamp(h * 0.16, 96, 150);
  const mid = box(pad * 2 + side, barH, w - 4 * pad - 2 * side, h - barH - pad);
  const dock = box(mid.x, h - pad - ansH, mid.w, ansH);

  // On a short screen the sum moves up between the buttons.
  const tickets = short
    ? box(f.barLeft, f.left.y + 10, 5 * 26, 36)
    : inBar(f, (barH - 50) / 2, 300, 50);
  const sumArea = short
    ? box(tickets.x + tickets.w + GAP, 4, 0, problem.split ? 84 : barH - 8)
    : box(mid.x, barH, mid.w, clamp(h * (problem.split ? 0.19 : 0.15), 84, 190));
  // With a split the sum is so tall that it must also keep clear of the sign.
  if (short) sumArea.w = (problem.split ? Math.min(f.barRight, w - pad - side - GAP) : f.barRight) - sumArea.x;
  const sum = sumBox(problem, sumArea);
  const top = Math.max(barH, sumArea.y + sumArea.h) + (short ? 2 : GAP);
  // Tubs side by side with their ones need the sign's place too; the sum shows the same number.
  const noSign = short && problem.mode === 'compare' && problem.level === 4;
  const board = fitBoard(problem, box(mid.x, top, noSign ? w - pad - mid.x : mid.w, dock.y - GAP - top));

  const left = box(pad, barH, side, h - barH - pad);
  const customer = stand(left, 0.76);
  const spare = customer.y - barH - GAP;
  const cart = !short && spare > 150 ? stand(box(pad, barH, side, spare), 520 / 560) : null;
  const rightX = w - pad - side;
  const sign = noSign ? null : box(rightX, barH + 4, side, Math.min(side * 1.02, left.h * 0.5));
  const gullTop = noSign ? dock.y : sign.y + sign.h + GAP;
  const gull = stand(box(rightX, gullTop, side, h - pad - gullTop), 260 / 240, 0.95);
  return { tickets, sum, board, customer, cart, sign, gull, ...dockBoxes(dock, f.small, problem.choices.length) };
}

function playTall(f, problem) {
  const { w, h, pad, barH } = f;
  const inner = w - pad * 2;
  const ansH = f.small ? clamp(h * 0.125, 64, 112) : clamp(h * 0.125, 96, 150);
  const dock = box(pad, h - pad - ansH, inner, ansH);
  const sumH = clamp(h * 0.09, 54, 120) * (problem.split ? 1.45 : 1);

  const arrange = (rowH) => {
    const sumTop = barH + rowH + GAP;
    const top = sumTop + sumH + GAP;
    const edge = problem.level === 4 && f.small ? 4 : pad;
    const board = fitBoard(problem, box(edge, top, w - edge * 2, dock.y - GAP - top));
    return { rowH, sumTop, board, spare: dock.y - GAP - top - board.used.h };
  };
  // Room the board cannot use goes to the customer.
  const first = arrange(clamp(h * 0.18, 84, 260));
  const plan = arrange(first.rowH + clamp(first.spare * 0.6, 0, h * 0.13));

  const { rowH } = plan;
  const sideW = Math.min(rowH * 0.76, w * 0.34);
  const customer = stand(box(pad, barH, sideW, rowH), 0.76);
  const signW = Math.min(rowH * 0.98, w * 0.32);
  const sign = box(w - pad - signW, barH, signW, rowH);
  const between = box(customer.x + customer.w + GAP, barH, sign.x - customer.x - customer.w - GAP * 2, rowH);
  const roomy = between.w > rowH * 1.5;
  const halves = roomy ? row(2, between, GAP) : [null, between];
  return {
    tickets: f.small ? inBar(f, 14, 180, 40) : inBar(f, (barH - 50) / 2, 300, 50),
    sum: sumBox(problem, box(pad, plan.sumTop, inner, sumH)),
    board: plan.board,
    customer,
    // A strip of boardwalk for everyone in this row to stand on.
    deck: box(0, barH + rowH * 0.8, w, rowH * 0.2 + GAP / 2),
    cart: halves[0] && stand(halves[0], 520 / 560, 0.98),
    sign,
    gull: stand(halves[1], 260 / 240, 0.72),
    ...dockBoxes(dock, f.small, problem.choices.length),
  };
}

export function playLayout(w, h, problem) {
  const f = frame(w, h);
  return { home: f.left, ...f.corner, ...(f.wide ? playWide(f, problem) : playTall(f, problem)) };
}

/* ---------- other screens ---------- */

export function titleLayout(w, h) {
  const f = frame(w, h);
  const chrome = { settings: f.left, ...f.corner };
  const { pad, barH } = f;
  const floor = h - pad;
  if (f.short) {
    const parts = [0.8, 0.95, 1.05, 0.95];
    const total = parts.reduce((a, b) => a + b, 0);
    const room = w - pad * 2 - GAP * 3;
    let x = pad;
    const [bunny, cart, play, gull] = parts.map((p) => {
      const area = box(x, barH, (room * p) / total, floor - barH);
      x += area.w + GAP;
      return area;
    });
    return {
      ...chrome,
      word: box(f.barLeft, 4, f.barRight - f.barLeft, barH - 8),
      bunny: stand(bunny, 280 / 320),
      cart: stand(cart, 520 / 560),
      play: box(play.x, barH + (floor - barH) * 0.2, play.w, (floor - barH) * 0.6),
      gull: stand(gull, 260 / 240, 0.9),
    };
  }
  const word = box(pad, barH, w - pad * 2, clamp(h * 0.15, 70, 170));
  const playH = clamp(h * 0.21, 116, 210);
  const playW = Math.min(playH * 1.4, w * 0.44);
  const play = box((w - playW) / 2, floor - playH, playW, playH);
  const heroTop = word.y + word.h + GAP;
  const cartW = w * (f.wide ? 0.4 : 0.76);
  const cart = stand(box((w - cartW) / 2, heroTop, cartW, play.y - GAP - heroTop), 520 / 560);
  // Beside the button on a tall screen; beside the cart too on a wide one.
  const middle = f.wide ? Math.max(cart.w, playW) : playW;
  const sideTop = f.wide ? heroTop : play.y;
  const sideW = Math.min((w - middle) / 2 - pad - GAP, 330);
  const sideArea = (x) => box(x, sideTop, sideW, floor - sideTop);
  return {
    ...chrome,
    word,
    bunny: stand(sideArea((w - middle) / 2 - GAP - sideW), 280 / 320),
    cart,
    play,
    gull: stand(sideArea((w + middle) / 2 + GAP), 260 / 240, 0.9),
  };
}

export function mapLayout(w, h, cardCount) {
  const f = frame(w, h);
  const { pad, barH } = f;
  const gap = f.small ? 8 : 20;
  // On a wide screen the badges go between the corner buttons, to leave room for the cards.
  const lineW = f.wide ? f.barRight - f.barLeft - (pad - GAP) * 2 : w - pad * 2;
  const badgeW = Math.min((lineW - gap * 3) / 4, f.short ? 88 : f.wide ? 126 : 210);
  const badgeH = badgeW * 0.7;
  const lineLength = badgeW * 4 + gap * 3;
  const line = f.wide
    ? inBar(f, f.short ? (barH - badgeH) / 2 : 12, lineLength, badgeH, pad - GAP)
    : box((w - lineLength) / 2, barH, lineLength, badgeH);
  const badges = row(4, line, gap);
  const top = Math.max(barH, badges[0].y + badgeH) + (f.short ? 4 : gap);
  const area = box(pad, top, w - pad * 2, h - pad - top);
  // Stamps go under the picture, or beside it when that leaves a bigger picture.
  // Width and height of a card whose picture is 1 wide.
  const shapes = [{ cardW: 1, cardH: 1.04, side: false }, { cardW: 1.2, cardH: 0.85, side: true }];
  let best = { size: 0 };
  for (const shape of shapes) {
    for (const cols of [1, 2, 4].filter((c) => c <= cardCount)) {
      const rows = Math.ceil(cardCount / cols);
      const size = Math.min(
        (area.w - gap * (cols - 1)) / cols / shape.cardW,
        (area.h - gap * (rows - 1)) / rows / shape.cardH,
        600,
      );
      if (size > best.size) best = { ...shape, size, cols, rows };
    }
  }
  const { cols, rows, side } = best;
  const cardW = best.cardW * best.size;
  const cardH = best.cardH * best.size;
  const x0 = area.x + (area.w - cols * cardW - (cols - 1) * gap) / 2;
  const y0 = area.y + (area.h - rows * cardH - (rows - 1) * gap) / 2;
  return {
    home: f.left,
    ...f.corner,
    badges,
    cards: Array.from({ length: cardCount }, (_, i) => box(
      x0 + (i % cols) * (cardW + gap),
      y0 + Math.floor(i / cols) * (cardH + gap),
      cardW,
      cardH,
    )),
    side,
  };
}

export function paradeLayout(w, h) {
  const f = frame(w, h);
  const { pad, barH } = f;
  const nextH = f.short ? 72 : clamp(h * 0.14, 88, 130);
  const next = box(w / 2 - nextH * 0.9, h - pad - nextH, nextH * 1.8, nextH);
  const starsH = f.short ? barH - 8 : clamp(h * (f.wide ? 0.2 : 0.12), 64, 180);
  const stars = box(w / 2 - starsH * 1.7, f.short ? 4 : barH, starsH * 3.4, starsH);
  const top = Math.max(barH, stars.y + stars.h) + GAP;
  const crowd = box(pad, top, w - pad * 2, next.y - GAP - top);
  const cols = f.wide ? 6 : 3;
  const rowH = (crowd.h - GAP * (6 / cols - 1)) / (6 / cols);
  const people = Array.from({ length: 6 }, (_, i) => {
    const [cell] = row(cols, box(crowd.x, crowd.y + Math.floor(i / cols) * (rowH + GAP), crowd.w, rowH), GAP);
    return stand(box(crowd.x + (i % cols) * (cell.w + GAP), cell.y, cell.w, cell.h), 280 / 320);
  });
  return { home: f.left, ...f.corner, stars, people, next };
}
