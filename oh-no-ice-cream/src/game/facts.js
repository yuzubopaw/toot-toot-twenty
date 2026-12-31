import { CUSTOMERS, FLAVOURS, STAGES, TRIP_LENGTH } from './modes.js';
import { pick, shuffle } from './rng.js';

const between = (n, lo, hi) => n >= lo && n <= hi;
const whole = (n) => n % 10 === 0;

/** True when the ones run out, so a ten has to be opened. */
export function crossesTen(start, take) {
  return start % 10 < take % 10;
}

/** Every sum is `start - take = left`. In `compare`, `take` is the other cone. */
function inLevel(level, mode, start, take) {
  const left = start - take;
  if (mode === 'compare') {
    if (level === 2) return between(start, 3, 10) && take >= 1 && left >= 1;
    if (level === 3) return between(start, 11, 20) && between(take, 4, 16) && between(left, 2, 10);
    // Few tubs, so both orders can be drawn big enough to count.
    const extraTubs = Math.floor(start / 10) - Math.floor(take / 10);
    return level === 4 && between(start, 20, 59) && take >= 10 && extraTubs <= 2 && left >= 3;
  }
  if (level === 1) return between(start, 2, 5) && take >= 1 && left >= 1;
  if (level === 2) {
    if (!between(start, 3, 10) || take < 1 || left < 0) return false;
    if (mode === 'dripDrop') return take <= 3;
    return mode !== 'oops' || left >= 1;
  }
  if (level === 3) {
    if (!between(start, 11, 20) || !between(take, 1, 10) || !between(left, 2, 19)) return false;
    // Plop! never goes through ten; that is Ten Trick's job.
    if (mode === 'plop') return take <= start - 10;
    if (mode === 'tenTrick') return start <= 18 && take > start - 10 && take <= 9;
    return true;
  }
  if (!between(start, 20, 100) || take < 1 || !between(left, 1, 90)) return false;
  return mode !== 'dripDrop' || take <= 3 || (whole(take) && take <= 30);
}

const STAGE_RULES = {
  1: {
    a: (s, t) => s <= 4 && t === 1,
    b: (s, t) => s >= 3 && t <= 2,
    c: () => true,
  },
  2: {
    a: (s, t) => s <= 6 && t <= 2,
    b: (s, t) => s >= 6 && t <= 5,
    c: () => true,
  },
  3: {
    a: (s, t) => s < 20 && t <= s - 10,
    b: (s) => s === 20,
    c: (s, t) => s <= 18 && t > s - 10 && t <= 9,
  },
  4: {
    a: (s, t) => whole(s) && whole(t),
    b: (s, t) => !crossesTen(s, t) && !(whole(s) && whole(t)),
    c: (s, t) => crossesTen(s, t),
  },
};

// Two teen cones compare like small numbers, so level 3 has its own steps.
const COMPARE_3 = {
  a: (s, t) => s < 20 && t >= 10 && s - t <= 6,
  b: (s, t) => s === 20 && t >= 10,
  c: (s, t) => t < 10 && s - t < 10,
};

function inStage(level, stage, mode, start, take) {
  if (mode === 'tenTrick') return true;
  if (level === 3 && mode === 'compare') return COMPARE_3[stage](start, take);
  if (level === 3 && mode === 'plop' && stage === 'c') return true;
  return STAGE_RULES[level][stage](start, take);
}

export function legalFacts(level, stage, mode) {
  const facts = [];
  for (let start = 2; start <= 100; start += 1) {
    for (let take = 1; take <= start; take += 1) {
      if (inLevel(level, mode, start, take) && inStage(level, stage, mode, start, take)) facts.push([start, take]);
    }
  }
  return facts;
}

/** Level 4: ones first, then whole tens, then both. `compare` goes by the gap. */
function shape(mode, start, take) {
  const n = mode === 'compare' ? start - take : take;
  if (n < 10) return 'ones';
  return whole(n) ? 'tens' : 'both';
}
const SHAPE_ORDER = {
  b: ['ones', 'ones', 'tens', 'tens', 'both'],
  c: ['ones', 'ones', 'ones', 'both', 'both'],
};

const answerOf = (mode, start, take) => (mode === 'oops' ? take : start - take);

function pickFact(level, stage, mode, history, rng) {
  const used = new Set(history.map((p) => `${p.start}-${p.take}`));
  const last = history.at(-1)?.answer;
  const hadZero = history.some((p) => p.answer === 0);
  // A small stage can run dry, so borrow from the nearest one.
  const order = { a: ['a', 'b', 'c'], b: ['b', 'a', 'c'], c: ['c', 'b', 'a'] }[stage];
  for (const from of order) {
    const open = legalFacts(level, from, mode).filter(([s, t]) => {
      const answer = answerOf(mode, s, t);
      return !used.has(`${s}-${t}`) && answer !== last && !(answer === 0 && hadZero);
    });
    const want = level === 4 ? SHAPE_ORDER[from]?.[history.length] : null;
    const shaped = open.filter(([s, t]) => shape(mode, s, t) === want);
    if (open.length) return pick(shaped.length ? shaped : open, rng);
  }
  throw new Error(`no sum left for level ${level} ${mode}`);
}

/** At level 1 a button shows its scoops, so it never has more than the child began with. */
export function choiceRange({ level, start }) {
  return level === 1 ? [1, start] : [0, { 2: 10, 3: 20, 4: 100 }[level]];
}

/** Answers a child gets from a common slip. */
export function trapsFor(problem) {
  const { level, stage, start, take, left, answer } = problem;
  const known = answer === take && problem.mode === 'oops' ? left : take;
  const traps = [start, take, left];
  if (level === 3) traps.push(10 + Math.abs((start % 10) - known));
  if (level === 4 && stage !== 'a') {
    traps.push(known < 10
      ? start - known * 10
      : (Math.floor(start / 10) - Math.floor(known / 10)) * 10 + Math.abs((start % 10) - (known % 10)));
  }
  return [...new Set(traps)].filter((n) => n !== answer);
}

const allWhole = ({ start, take }) => whole(start) && whole(take);

/**
 * Wrong answers that belong beside the right one, as pairs. They make a run of
 * numbers (tens for whole tens). Other sums at level 4 slip by one or by ten.
 */
function nearPairs(problem) {
  const { level, answer: a } = problem;
  if (level === 4 && !allWhole(problem)) {
    const near = [a - 10, a - 1, a + 1, a + 10];
    const mixed = near.flatMap((x, i) => near.slice(i + 1).map((y) => [x, y]));
    // Below ten there is no "ten less", so a run down lets the answer come last.
    return a < 10 ? [...mixed, [a - 2, a - 1]] : mixed;
  }
  const step = level === 4 ? 10 : 1;
  return [[-2, -1], [-1, 1], [1, 2]].map((pair) => pair.map((d) => a + d * step));
}

/**
 * The right answer and two wrong ones in counting order. A run may start or end
 * with the right one, so its place gives nothing away. In a trap round one trap
 * takes the place of one near number. When 2 is the most there can be, there are
 * only two choices.
 */
export function makeChoices(problem, rng, wantTrap) {
  const { level, answer } = problem;
  const [lo, hi] = choiceRange(problem);
  const fits = (n) => between(n, lo, hi) && n !== answer && (!(level === 4 && allWhole(problem)) || whole(n));
  let pairs = nearPairs(problem).filter((pair) => pair.every(fits));
  if (wantTrap) {
    const beside = [...new Set(nearPairs(problem).flat())].filter((n) => (
      fits(n) && (Math.abs(n - answer) === 1 || (level === 4 && Math.abs(n - answer) === 10))
    ));
    const withTrap = trapsFor(problem).filter(fits)
      .flatMap((trap) => beside.filter((n) => n !== trap).map((n) => [n, trap]));
    if (withTrap.length) pairs = withTrap;
  }
  if (!pairs.length) return [lo, hi];
  const byPlace = [0, 1, 2].map((place) => pairs.filter((pair) => pair.filter((n) => n < answer).length === place));
  const pair = pick(pick(byPlace.filter((group) => group.length), rng), rng);
  return [answer, ...pair].sort((x, y) => x - y);
}

function buildProblem({ level, stage, mode, fact, history, customer, rng }) {
  const [start, take] = fact;
  const flavours = shuffle(FLAVOURS.filter((f) => f !== history.at(-1)?.flavour), rng);
  const problem = {
    level,
    stage,
    mode,
    start,
    take,
    left: start - take,
    answer: answerOf(mode, start, take),
    regroup: level === 4 && crossesTen(start, take),
    split: mode === 'tenTrick' ? [start - 10, take - (start - 10)] : null,
    flavour: flavours[0],
    flavour2: flavours[1],
    customer,
  };
  // A trap comes on every second problem at most.
  problem.trapRound = history.length % 2 === 1;
  problem.choices = makeChoices(problem, rng, problem.trapRound);
  return problem;
}

export function generateVisit(level, stage, mode, rng) {
  const customers = shuffle(CUSTOMERS, rng);
  const problems = [];
  for (let i = 0; i < TRIP_LENGTH; i += 1) {
    const from = STAGES.includes(stage) ? stage : 'a';
    const fact = pickFact(level, from, mode, problems, rng);
    problems.push(buildProblem({ level, stage: from, mode, fact, history: problems, customer: customers[i], rng }));
  }
  return problems;
}
