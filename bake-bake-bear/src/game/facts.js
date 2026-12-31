/** Which `a` groups of `b` each star level may ask, exactly as in docs/bake-bake-bear-design.md. */
export const MAX_LEVEL = 4;

export const MODES_BY_LEVEL = Object.freeze({
  1: ['plates', 'trays'],
  2: ['plates', 'trays', 'jumps', 'boxes'],
  3: ['plates', 'trays', 'jumps', 'boxes'],
  4: ['plates', 'trays', 'jumps', 'boxes'],
});

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const cross = (as, bs) => as.flatMap((a) => bs.map((b) => [a, b]));

const PLATES_3 = [...cross(range(2, 6), range(2, 5)), ...cross(range(2, 5), [10])];
const PLATES_4 = [...cross(range(2, 10), [10]), ...cross(range(4, 6), [5])];
const FIRST = [...cross(range(1, 5), [1, 2]), [2, 3]];
const SECOND = cross(range(2, 5), range(2, 5));

const TABLE = Object.freeze({
  1: { plates: FIRST, trays: FIRST },
  2: { plates: SECOND, trays: SECOND, jumps: SECOND, boxes: SECOND },
  3: {
    plates: PLATES_3,
    boxes: PLATES_3,
    trays: [...cross(range(2, 6), range(2, 6)), ...cross(range(2, 5), [10])],
    jumps: cross(range(2, 6), [2, 3, 4, 5, 6, 7, 8, 10]).filter(([a, b]) => a * b <= 50),
  },
  4: {
    plates: PLATES_4,
    boxes: PLATES_4,
    trays: [...cross(range(2, 6), range(6, 9)), ...cross(range(2, 10), [10])],
    jumps: cross(range(2, 10), range(2, 10)),
  },
});

/** Every allowed `[a, b]`, or an empty list when the level does not have the mode. */
export const factsFor = (level, mode) => TABLE[level]?.[mode] ?? [];

export const isAllowed = (level, mode, [a, b]) => factsFor(level, mode).some((f) => f[0] === a && f[1] === b);
