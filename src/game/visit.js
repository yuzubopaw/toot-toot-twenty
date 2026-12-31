import { makeChoices, swapDigits } from './choices.js';
import { factsFor } from './facts.js';
import { carries } from './placeValue.js';
import { mulberry32, pick, shuffle } from './rng.js';
import { expressStop } from './stations.js';

export const STOPS = 5;

/** One animal of each pair comes from each list, so the two groups never look alike. */
const BROWNISH = ['puppy', 'bear', 'hedgehog', 'owl', 'fox'];
const BRIGHT = ['duck', 'bunny', 'frog', 'panda', 'kitten'];
export const ANIMALS = Object.freeze([...BROWNISH, ...BRIGHT]);

function animalPairs(rng) {
  const one = shuffle(BROWNISH, rng);
  const two = shuffle(BRIGHT, rng);
  const fox = one.indexOf('fox');
  if (two[fox] === 'kitten') {
    const other = (fox + 1) % two.length;
    [two[fox], two[other]] = [two[other], two[fox]];
  }
  return one.map((x, i) => (rng() < 0.5 ? [x, two[i]] : [two[i], x]));
}

/** Smallest and largest choice. A missing part is also kept below its total. */
const RANGE = {
  join: { 1: [1, 5], 2: [1, 10], 3: [2, 20], 4: [10, 100], 5: [100, 500] },
  missing: { 1: [1, 5], 2: [1, 10], 3: [1, 20], 4: [1, 100], 5: [10, 500] },
};

function nearMisses(level, { a, b, total, answer, kind }) {
  const near = [answer - 1, answer + 1];
  if (level <= 2) {
    const pool = [...near, Math.max(a, kind === 'join' ? b : a), 10 - answer];
    return { must: [], pool: level === 1 ? pool.slice(0, 3) : pool };
  }
  const c = carries(a, b);
  if (level === 3) {
    return { must: [], pool: kind === 'join' ? [...near, answer - 10, answer + 2] : [...near, a, answer + 10, answer - 10] };
  }
  const round = [a, b, total].every((n) => n % 10 === 0);
  const step = round ? 10 : 1;
  if (level === 4) {
    const pool = round ? [answer - 10, answer + 10, answer + 20, answer - 20] : [...near, answer + 10, answer - 10, swapDigits(answer)];
    return { must: c.ones ? [kind === 'join' ? answer - 10 : answer + 10] : [], pool, step };
  }
  const pool = round
    ? [answer - 10, answer + 10, answer + 100, answer - 100, answer + 50]
    : [...near, answer + 10, answer - 10, answer + 100, answer - 100];
  // Forgetting the new ten or hundred gives a sum too small, or a missing part too big.
  const slip = kind === 'join' ? -1 : 1;
  return { must: [c.ones && answer + slip * 10, c.tens && answer + slip * 100].filter(Boolean), pool, step };
}

function makeProblem({ level, station, slot, a, b, animals }, rng) {
  const kind = station === 'join' ? 'join' : 'missing';
  const total = a + b;
  const answer = kind === 'join' ? total : b;
  const problem = { level, station, slot, kind, a, b, total, answer, animalA: animals[0], animalB: animals[1] };
  const count = level <= 2 ? 3 : 4;
  const [min, top] = RANGE[kind][level];
  // A part is smaller than the whole. (Three choices for ? + 1 = 3 need the 3 as well.)
  const max = kind === 'join' ? top : Math.max(total - 1, count);
  problem.choices = makeChoices({ answer, ...nearMisses(level, problem), count, min, max }, rng);
  problem.factKey = kind === 'join' ? `${a}+${b}` : `${a}+?=${total}`;
  return problem;
}

const exactKey = ([a, b]) => `${a}+${b}`;
const looseKey = ([a, b]) => exactKey(a < b ? [a, b] : [b, a]);

/** A fact not used yet in this visit; 3+2 counts as 2+3 while there is a choice. */
function pickFresh(facts, used, rng) {
  const isFresh = (fact) => !used.has(looseKey(fact));
  // The level 5 lists are long, so try a few by luck before looking through them all.
  for (let i = 0; i < 8; i += 1) {
    const fact = pick(facts, rng);
    if (isFresh(fact)) return fact;
  }
  const fresh = facts.filter(isFresh);
  return pick(fresh.length ? fresh : facts.filter((fact) => !used.has(`=${exactKey(fact)}`)), rng);
}

/** Five problems, easiest first, with no fact asked twice. */
export function generateVisit({ level, station, seed }) {
  const rng = mulberry32(seed);
  const used = new Set();
  return animalPairs(rng).map((animals, slot) => {
    const kind = station === 'express' ? expressStop(level, slot) : station;
    const fact = pickFresh(factsFor(level, kind, slot), used, rng);
    used.add(looseKey(fact)).add(`=${exactKey(fact)}`);
    return makeProblem({ level, station: kind, slot, a: fact[0], b: fact[1], animals }, rng);
  });
}
