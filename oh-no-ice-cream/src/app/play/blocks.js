/**
 * Board pieces measured in cells (one cell = the pitch of a tray well).
 * A block is `{ w, h, put(x, y, u, out) }`; `put` adds pixel boxes to `out`.
 * Numbers for trays and wells are read off the pictures in public/images/v2.
 */
const PITCH = 106;
const TRAY = { w: 560 / PITCH, h: 256 / PITCH, x0: 68 / PITCH, rows: [76 / PITCH, 178 / PITCH] };
const FIVE = { w: 560 / PITCH, h: 140 / PITCH, x0: 68 / PITCH, rows: [70 / PITCH] };
const SCOOP = 1.06;
const TUB = { w: 1.5, h: 1.125, rowH: 1.08 };
const SPLAT = { w: 0.8, h: 0.51 };
const SMALL_TUB = { w: 0.96, h: 0.72 };
const PAD = 0.16;

const box = (x, y, w, h) => ({ x, y, w, h });
const centred = (x, y, w, h) => box(x - w / 2, y - h / 2, w, h);

export function beside(gap, ...parts) {
  const list = parts.filter(Boolean);
  const h = Math.max(...list.map((b) => b.h));
  return {
    w: list.reduce((sum, b) => sum + b.w, gap * (list.length - 1)),
    h,
    put(x, y, u, out) {
      let at = x;
      for (const b of list) {
        b.put(at, y + ((h - b.h) / 2) * u, u, out);
        at += (b.w + gap) * u;
      }
    },
  };
}

export function above(gap, ...parts) {
  const list = parts.filter(Boolean);
  const w = Math.max(...list.map((b) => b.w));
  return {
    w,
    h: list.reduce((sum, b) => sum + b.h, gap * (list.length - 1)),
    put(x, y, u, out) {
      let at = y;
      for (const b of list) {
        b.put(x + ((w - b.w) / 2) * u, at, u, out);
        at += (b.h + gap) * u;
      }
    },
  };
}

function panel(kind, inner) {
  return {
    w: inner.w + PAD * 2,
    h: inner.h + PAD * 2,
    put(x, y, u, out) {
      out.panels.push({ kind, ...box(x, y, this.w * u, this.h * u) });
      inner.put(x + PAD * u, y + PAD * u, u, out);
    },
  };
}

/** A tray whose wells take the scoops numbered from `first`. */
export function tray(first, wells) {
  const shape = wells === 5 ? FIVE : TRAY;
  return {
    w: shape.w,
    h: shape.h,
    put(x, y, u, out) {
      out.trays.push({ wells, ...box(x, y, shape.w * u, shape.h * u) });
      for (let i = 0; i < wells; i += 1) {
        const cx = x + (shape.x0 + (i % 5)) * u;
        const cy = y + shape.rows[Math.floor(i / 5)] * u;
        out.scoops[first + i] = centred(cx, cy, SCOOP * u, SCOOP * u);
      }
    },
  };
}

function grid(count, cols, { w, h, rowH = h }, key) {
  const across = Math.min(cols, count);
  return {
    w: across * w,
    h: (Math.ceil(count / cols) - 1) * rowH + h,
    put(x, y, u, out) {
      for (let i = 0; i < count; i += 1) {
        out[key][i] = box(x + (i % cols) * w * u, y + Math.floor(i / cols) * rowH * u, w * u, h * u);
      }
    },
  };
}

export function tubs(count, cols) {
  return count ? panel('tens', grid(count, cols, TUB, 'tubs')) : null;
}

/** The mat where fallen things land: tubs first, then splats. */
export function mat(tubCount, scoopCount, cols, join) {
  const tens = tubCount ? grid(tubCount, Math.min(cols, 5), SMALL_TUB, 'fallenTubs') : null;
  const ones = scoopCount ? grid(scoopCount, cols, SPLAT, 'fallenScoops') : null;
  return tens || ones ? panel('mat', join(0.2, tens, ones)) : null;
}

/** Number tiles with room above for the hopping cone and below for the drips. */
export function path(count, size) {
  return {
    w: count * size,
    h: 2.8 * size,
    put(x, y, u, out) {
      const p = size * u;
      for (let i = 0; i < count; i += 1) {
        const cx = x + (i + 0.5) * p;
        out.markers.push(box(cx - 0.42 * p, y, 0.84 * p, 1.26 * p));
        out.tiles.push(box(cx - 0.47 * p, y + 1.3 * p, 0.94 * p, 0.9 * p));
        out.drips.push(centred(cx, y + 2.5 * p, 0.86 * p, 0.55 * p));
      }
    },
  };
}

/**
 * Two orders in matched rows, one above the other, so every pair lines up
 * and the extra ones stick out. Long rows wrap every `cols`.
 */
export function pairs(top, bottom, cols) {
  const head = 2;
  const link = 0.26;
  const bandH = 2 + link;
  const bandGap = 0.22;
  // Once the small order has run out, a band is only one row high.
  const paired = Math.max(1, Math.ceil(bottom / cols));
  const bandY = (band) => Math.min(band, paired) * (bandH + bandGap) + Math.max(0, band - paired) * (1 + bandGap);
  return panel('pairs', {
    w: head + Math.min(cols, top),
    h: bandY(Math.ceil(top / cols)) - bandGap,
    put(x, y, u, out) {
      for (let r = 0; r < 2; r += 1) {
        const cy = y + (0.5 + r * (1 + link)) * u;
        out.heads.push(centred(x + 0.52 * u, cy, 1.02 * u, 1.02 * u));
        out.cones.push(centred(x + 1.54 * u, cy, 0.98 * u, 0.72 * u));
      }
      for (let i = 0; i < top; i += 1) {
        const ix = x + (head + (i % cols)) * u;
        const iy = y + bandY(Math.floor(i / cols)) * u;
        out.scoops[i] = box(ix, iy, u, u);
        if (i >= bottom) continue;
        out.otherScoops[i] = box(ix, iy + (1 + link) * u, u, u);
        out.links.push(box(ix + 0.45 * u, iy + u, 0.1 * u, link * u));
      }
    },
  });
}

/**
 * Twin Cones with tubs of ten. Each row has its owner's colour, so the ones need
 * no second pair of heads. `aside` puts the ones beside the tubs, not below.
 */
export function tubPairs({ tubs: top, scoops, other }, aside, headsTwice) {
  const TUB_W = 1.28;
  const edge = 0.1;
  const link = 0.2;
  const rowY = [0, 1 + link, 2 + link * 2];
  const oneRows = scoops ? 2 + (scoops > 10 ? 1 : 0) : 0;
  const tensW = 1 + top * TUB_W;
  const onesW = Math.min(scoops, 10);
  const onesX = aside ? tensW + 0.2 : headsTwice ? 1 : 0;
  const onesY = aside || !scoops ? 0 : rowY[2] + 0.1;
  const w = edge * 2 + Math.max(tensW, scoops ? onesX + onesW : 0);
  const rowsH = (n) => n + (n - 1) * link;
  const h = edge * 2 + (aside ? rowsH(Math.max(2, oneRows)) : scoops ? onesY + rowsH(oneRows) : rowsH(2));
  return {
    w,
    h,
    put(x0, y0, u, out) {
      const x = x0 + edge * u;
      const y = y0 + edge * u;
      out.panels.push({ kind: 'pairs', ...box(x0, y0, w * u, h * u) });
      const strip = (owner, top0) => out.strips.push({ owner, ...box(x, y + (top0 - 0.03) * u, (w - edge * 2) * u, 1.06 * u) });
      const heads = (top0) => {
        for (const r of [0, 1]) out.heads.push(centred(x + 0.5 * u, y + (top0 + rowY[r] + 0.5) * u, 0.96 * u, 0.96 * u));
      };
      const item = (cx, top0, width) => centred(x + cx * u, y + (top0 + 0.5) * u, width * u, (width === TUB_W ? width * 0.75 : width) * u);
      const link1 = (cx, top0) => out.links.push(box(x + (cx - 0.05) * u, y + (top0 + 1) * u, 0.1 * u, link * u));

      strip(0, 0);
      strip(1, rowY[1]);
      heads(0);
      for (let i = 0; i < top; i += 1) {
        const cx = 1 + (i + 0.5) * TUB_W;
        out.tubs[i] = item(cx, 0, TUB_W);
        if (i >= other.tubs) continue;
        out.otherTubs[i] = item(cx, rowY[1], TUB_W);
        link1(cx, 0);
      }
      if (!aside && scoops) {
        strip(0, onesY);
        strip(1, onesY + rowY[1]);
        if (headsTwice) heads(onesY);
      }
      if (oneRows === 3) strip(0, onesY + rowY[2]);
      for (let i = 0; i < scoops; i += 1) {
        const cx = onesX + (i % 10) + 0.5;
        out.scoops[i] = item(cx, onesY + (i < 10 ? 0 : rowY[2]), 1.07);
        if (i >= other.scoops) continue;
        out.otherScoops[i] = item(cx, onesY + rowY[1], 1.07);
        link1(cx, onesY);
      }
    },
  };
}

export function emptyBoard() {
  return {
    panels: [], strips: [], trays: [], scoops: [], tubs: [], fallenScoops: [], fallenTubs: [],
    markers: [], tiles: [], drips: [],
    heads: [], cones: [], links: [], otherScoops: [], otherTubs: [],
  };
}
