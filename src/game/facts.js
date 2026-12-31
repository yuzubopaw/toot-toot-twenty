import { carries } from './placeValue.js';

/**
 * The allowed `a + b` for every level, station and stop of a visit.
 * Every rule is a plain test, so the lists can be built by trying all pairs.
 */
const whole = (n, unit) => n % unit === 0;
const any = (c) => c.ones || c.tens;

const between = (from, to, by = 1) => {
  const out = [];
  for (let n = from; n <= to; n += by) out.push(n);
  return out;
};

function pairs(as, bs, ok) {
  const out = [];
  for (const a of as) for (const b of bs) if (ok(a, b, a + b, carries(a, b))) out.push([a, b]);
  return out;
}

/** Pairs that add up to one of `totals`. */
function partners(as, totals, ok = () => true) {
  const out = [];
  for (const t of totals) {
    for (const a of as) if (t - a >= 1 && ok(a, t - a, t, carries(a, t - a))) out.push([a, t - a]);
  }
  return out;
}

const RULES = {
  1: {
    join: [
      [2, () => pairs([1, 2], [1, 2], (a, b, s) => s <= 3)],
      [4, () => pairs(between(1, 4), between(1, 4), (a, b, s) => (s >= 4 && s <= 5 && (a === 1 || b === 1)) || (a === 2 && b === 2))],
      [5, () => [[2, 3], [3, 2]]],
    ],
    missing: [
      [2, () => partners(between(1, 3), [3, 4])],
      [5, () => partners(between(1, 4), [5])],
    ],
  },
  2: {
    join: [
      [1, () => pairs(between(1, 4), between(1, 4), (a, b, s) => (s >= 3 && s <= 5) || a === b).filter(([a, b]) => a + b >= 3)],
      [3, () => pairs(between(5, 9), between(1, 5), (a, b, s) => s <= 10 && (a === 5 || b <= 2))],
      [5, () => pairs(between(2, 8), between(2, 8), (a, b, s) => s === 10 || (a < 5 && s >= 7 && s < 10))],
    ],
    maketen: [
      [2, () => partners([5, 8, 9], [10])],
      [5, () => partners([1, 2, 3, 4, 6, 7], [10])],
    ],
    missing: [
      [1, () => partners(between(1, 4), [4, 5])],
      [3, () => partners(between(1, 6), [6, 7])],
      [5, () => partners(between(1, 8), [8, 9])],
    ],
  },
  3: {
    join: [
      [1, () => pairs([10], between(1, 10), () => true)],
      [3, () => pairs(between(11, 18), between(1, 8), (a, b, s, c) => s <= 19 && !any(c))],
      [5, () => [
        ...pairs(between(3, 9), between(3, 9), (a, b, s) => s >= 11),
        ...pairs(between(11, 18), between(2, 9), (a, b, s) => s === 20),
      ]],
    ],
    maketen: [
      [2, () => [...partners(between(1, 9), [10]), [10, 10]]],
      [3, () => partners(between(11, 19), [20])],
      [5, () => partners(between(2, 9), [20])],
    ],
    missing: [
      [1, () => partners([10], between(11, 19))],
      [3, () => partners(between(11, 18), between(12, 19))],
      [5, () => partners(between(3, 9), between(11, 18), (a, b) => b <= 9)],
    ],
  },
  4: {
    join: [
      [1, () => pairs(between(10, 80, 10), between(10, 80, 10), (a, b, s) => s <= 90)],
      [3, () => pairs(between(11, 89), between(10, 88), (a, b, s, c) => s < 100 && !any(c) && !whole(s, 10))],
      [5, () => pairs(between(11, 89), between(11, 89), (a, b, s, c) => s <= 100 && c.ones)],
    ],
    maketen: [
      [2, () => partners(between(10, 90, 10), [100])],
      [3, () => partners(between(25, 85, 10), [100])],
      [5, () => partners(between(11, 89), [100], (a) => !whole(a, 5))],
    ],
    missing: [
      [1, () => partners(between(10, 80, 10), between(30, 90, 10))],
      [3, () => partners(between(11, 84), between(30, 95), (a, b, t, c) => b >= 10 && !any(c) && !whole(b, 10))],
      [5, () => partners(between(11, 84), between(30, 95), (a, b, t, c) => b >= 10 && c.ones)],
    ],
  },
  5: {
    join: [
      [1, () => pairs(between(100, 400, 50), between(100, 400, 50), (a, b, s, c) => s <= 500 && !any(c))],
      [3, () => pairs(between(101, 489), between(10, 399), (a, b, s, c) => s <= 499 && !any(c) && !whole(s, 10))],
      [4, () => pairs(between(105, 480), between(25, 390), (a, b, s, c) => s <= 500 && c.ones !== c.tens && (c.ones || (whole(a, 10) && whole(b, 10))))],
      [5, () => pairs(between(105, 480), between(25, 390), (a, b, s, c) => s <= 500 && c.tens && !whole(a, 10) && !whole(b, 10))],
    ],
    hundred: [
      [1, () => partners(between(50, 450, 50), [200, 300, 400, 500], (a, b) => b >= 50)],
      [3, () => partners(between(110, 490, 10), [200, 300, 400, 500], (a) => !whole(a, 50))],
      [4, () => partners(between(100, 470, 10), between(150, 490, 10), (a, b, t, c) => b >= 10 && !any(c) && !whole(t, 100))],
      [5, () => partners(between(105, 480, 5), between(150, 490, 10), (a, b, t, c) => b >= 10 && any(c) && !whole(t, 100))],
    ],
  },
};

const cache = new Map();

/** All facts a stop may use. `slot` is 0 to 4. */
export function factsFor(level, kind, slot) {
  const rules = RULES[level][kind];
  const i = rules.findIndex(([end]) => slot < end);
  const key = `${level}/${kind}/${i}`;
  if (!cache.has(key)) cache.set(key, rules[i][1]());
  return cache.get(key);
}
