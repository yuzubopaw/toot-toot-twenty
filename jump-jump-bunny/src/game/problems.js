import { factWeigher } from './facts.js';
import { shuffle } from './rng.js';

export const MAX_LEVEL = 4;
export const VISIT_LENGTH = 6;

export const ACTIVITIES_BY_LEVEL = Object.freeze({
  1: ['howMany', 'countOut', 'next'],
  2: ['howMany', 'countOut', 'next', 'compare'],
  3: ['tenFrames', 'next', 'order', 'compare'],
  4: ['tenFrames', 'next', 'order', 'compare'],
});
export const MAX_NUMBER = Object.freeze({ 1: 5, 2: 10, 3: 30, 4: 100 });

const range = (lo, hi, step = 1) => {
  const out = [];
  for (let n = lo; n <= hi; n += step) out.push(n);
  return out;
};
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const reversed = (n) => (n % 10) * 10 + Math.floor(n / 10);

/* ---------- answer choices ---------- */

/** Three neighbours. The answer may be the smallest, middle or largest. */
function nearChoices(answer, max, rng) {
  const starts = range(Math.max(1, answer - 2), Math.min(max - 2, answer));
  const lo = pick(starts, rng);
  return [lo, lo + 1, lo + 2];
}

/** Four choices: a near miss, a tens miss (or a step miss), and one more. */
function farChoices(answer, max, step, rng) {
  const ok = (n) => n >= 1 && n <= max && n !== answer;
  const groups = step > 1
    ? [[answer + step, answer - step], [answer + 1, answer - 1]]
    : [[answer + 1, answer - 1], [answer + 10, answer - 10, reversed(answer)]];
  const rest = step > 1
    ? [answer + step, answer - step, answer + 2 * step, answer - 2 * step, answer + 1, answer - 1]
    : [...groups.flat(), answer - 2, answer + 2, Math.round(answer / 10) * 10];
  const out = [answer];
  for (const group of [...groups, rest, range(1, max)]) {
    const pool = group.filter((n) => ok(n) && !out.includes(n));
    if (pool.length) out.push(pick(pool, rng));
    if (out.length === 4) break;
  }
  return out;
}

export function makeChoices(answer, level, step, rng) {
  const max = MAX_NUMBER[level];
  return shuffle(level <= 2 ? nearChoices(answer, max, rng) : farChoices(answer, max, step, rng), rng);
}

/* ---------- candidates: `key` names the problem, `like` marks near-twins ---------- */

const amount = (activity) => (n) => ({ key: `${activity}:${n}`, like: n, answer: n, n });

/** `count` stones from `start`; the first or the last one is hidden. */
function stones(start, { step = 1, count = 4, hide = 'last' } = {}) {
  const all = range(0, count - 1).map((i) => start + i * step);
  const hidden = hide === 'first' ? 0 : count - 1;
  return {
    key: `next:${step}:${hide}:${all[hidden]}`,
    like: all[hidden],
    answer: all[hidden],
    stones: all,
    hidden,
    step,
  };
}

const sequence = (a, b, c) => ({ key: `order:${a}-${b}-${c}`, like: `${a}-${b}-${c}`, sequence: [a, b, c] });

function pair(a, b) {
  return {
    key: `compare:${a}v${b}`,
    like: `${Math.min(a, b)}-${Math.max(a, b)}`,
    answer: a > b ? 'left' : a < b ? 'right' : 'same',
    a,
    b,
  };
}

/* ---------- one pool of candidates for each of the six slots ---------- */

/** Every value once; the two extra slots repeat values, never side by side. */
function smallSet(first, all, rng, weigh, make) {
  const early = shuffle(first, rng);
  const rest = all.filter((n) => !early.includes(n));
  while (early.length + rest.length < VISIT_LENGTH) {
    rest.push(pickWeighted(all.filter((n) => n > 1 && !rest.includes(n)), (n) => weigh(make(n).key), rng));
  }
  let late = shuffle(rest, rng);
  while (late[0] === early[early.length - 1]) late = [...late.slice(1), late[0]];
  return [...early, ...late].map((n) => [make(n)]);
}

function howManySlots(activity) {
  const make = amount(activity);
  return {
    1: (rng, weigh) => smallSet([1, pick([2, 3], rng)], range(1, 5), rng, weigh, make),
    2: () => {
      const [easy, hard] = activity === 'howMany' ? [range(3, 6), range(5, 10)] : [range(2, 5), range(6, 10)];
      return [easy, easy, hard, hard, hard, hard].map((ns) => ns.map(make));
    },
  };
}

function nextSlots() {
  const from = (starts, options) => starts.map((s) => stones(s, options));
  const first = { hide: 'first' };
  return {
    1: (rng, weigh) => smallSet([2, 3], range(2, 5), rng, weigh, (n) => stones(1, { count: n })),
    2: () => {
      const after = from(range(1, 7));
      const before = from(range(1, 7), first);
      return [after, after, after, after, before, before];
    },
    3: (rng) => {
      const early = from(range(6, 12));
      const late = from(range(14, 27));
      const before = from(range(14, 27), first);
      const slots = [early, early, late, late, before, before];
      // Two rounds always step over a ten: 9 to 10, and 19 to 20 or 29 to 30.
      slots[pick([0, 1], rng)] = from([7, 8, 9]);
      slots[pick([2, 3], rng)] = from([17, 18, 19, 27]);
      return slots;
    },
    4: (rng) => {
      const maybeFirst = () => (rng() < 0.5 ? first : {});
      const bridges = range(38, 97).filter((s) => s % 10 >= 7);
      return [
        from(range(10, 70, 10), { step: 10 }),
        from(range(10, 70, 10), { step: 10, ...maybeFirst() }),
        from(range(5, 85, 5), { step: 5 }),
        from(range(5, 85, 5), { step: 5 }),
        from(range(2, 44, 2), { step: 2 }),
        from(bridges, maybeFirst()),
      ];
    },
  };
}

function tenFrameSlots() {
  const make = amount('tenFrames');
  const slotsOf = (bands, wholeTens, slot) => {
    const slots = bands.map(([lo, hi]) => range(lo, hi).map(make));
    slots[slot] = wholeTens.map(make);
    return slots;
  };
  return {
    3: (rng) => slotsOf([[6, 15], [6, 15], [12, 22], [12, 22], [20, 30], [20, 30]], [20, 30], pick([4, 5], rng)),
    4: (rng) => slotsOf(
      [[11, 50], [11, 50], [11, 50], [51, 100], [51, 100], [51, 100]],
      range(60, 100, 10),
      pick([3, 4, 5], rng),
    ),
  };
}

function triples(values, keep = () => true) {
  const out = [];
  for (let i = 0; i < values.length; i += 1) {
    for (let j = i + 1; j < values.length; j += 1) {
      for (let k = j + 1; k < values.length; k += 1) {
        if (keep(values[i], values[j], values[k])) out.push(sequence(values[i], values[j], values[k]));
      }
    }
  }
  return out;
}

function orderSlots() {
  return {
    3: () => {
      const inARow = range(1, 25).map((s) => sequence(s, s + 1, s + 2));
      const gapped = triples(range(10, 31), (a, _b, c) => c - a > 2);
      const monthEnd = gapped.filter(({ sequence: s }) => s[2] >= 28);
      return [inARow, inARow, inARow, gapped, gapped, monthEnd];
    },
    4: () => {
      const tens = triples(range(10, 100, 10));
      const fives = triples(range(15, 95, 5), (...s) => s.some((n) => n % 10 === 5));
      const nearby = range(10, 95).flatMap((a) => [sequence(a, a + 1, a + 3), sequence(a, a + 2, a + 3)]);
      const swaps = [];
      for (let small = 1; small <= 8; small += 1) {
        for (let big = small + 1; big <= 9; big += 1) {
          swaps.push(sequence(small * 10 + big, big * 10, big * 10 + small));
          swaps.push(sequence(small * 10, small * 10 + big, big * 10 + small));
        }
      }
      return [tens, fives, nearby, nearby, swaps, swaps];
    },
  };
}

function compareSlots() {
  const pairs = (lo, hi, near) => {
    const out = [];
    for (let a = lo; a <= hi; a += 1) {
      for (let b = lo; b <= hi; b += 1) if (near(a, b)) out.push(pair(a, b));
    }
    return out;
  };
  const bigNear = (a, b) => [0, 1, 2, 10].includes(Math.abs(a - b)) || (a !== b && a === reversed(b));
  const mixed = (all) => (rng) => {
    const kinds = shuffle(['same', 'left', 'left', 'right', 'right', pick(['left', 'right', 'same'], rng)], rng);
    return kinds.map((kind) => all().filter((p) => p.answer === kind));
  };
  return {
    2: mixed(() => pairs(1, 10, (a, b) => Math.abs(a - b) <= 3)),
    3: mixed(() => pairs(6, 30, bigNear)),
    4: mixed(() => pairs(10, 100, bigNear)),
  };
}

const SLOTS = {
  howMany: howManySlots('howMany'),
  countOut: howManySlots('countOut'),
  next: nextSlots(),
  tenFrames: tenFrameSlots(),
  order: orderSlots(),
  compare: compareSlots(),
};

/* ---------- a whole visit ---------- */

function pickWeighted(list, weight, rng) {
  const weights = list.map(weight);
  let r = rng() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < list.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

function finish(candidate, activity, level, rng) {
  const problem = { activity, level, ...candidate };
  if (activity === 'countOut') return { ...problem, pads: MAX_NUMBER[level] };
  if (activity === 'compare') return { ...problem, choices: ['left', 'right', 'same'] };
  if (activity === 'order') {
    let choices = shuffle(problem.sequence, rng);
    if (choices.every((n, i) => n === problem.sequence[i])) choices = [choices[1], choices[2], choices[0]];
    return { ...problem, choices };
  }
  return { ...problem, choices: makeChoices(problem.answer, level, problem.step || 1, rng) };
}

/** Six problems, easy ones first, with no repeat unless the numbers run out. */
export function generateVisit(activity, level, rng, facts = {}) {
  const weigh = factWeigher(facts);
  const pools = SLOTS[activity][level](rng, weigh);
  const chosen = [];
  // The slot with the fewest candidates picks first, so no other slot can use them up.
  const slots = pools.map((_, i) => i).sort((i, j) => pools[i].length - pools[j].length);
  for (const slot of slots) {
    const pool = pools[slot];
    const fresh = pool.filter((c) => !chosen.some((p) => p?.like === c.like));
    chosen[slot] = pickWeighted(fresh.length ? fresh : pool, (c) => weigh(c.key), rng);
  }
  return chosen.map((candidate) => finish(candidate, activity, level, rng));
}
