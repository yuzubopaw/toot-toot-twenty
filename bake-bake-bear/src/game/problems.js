import { factsFor, isAllowed } from './facts.js';

export const VISIT_LENGTH = 5;

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** With missing groups the child finds `a`; everywhere else the total. */
export const answerFor = (mode, [a, b]) => (mode === 'boxes' ? a : a * b);

/** Two choices only for the very first totals, so a guess is rarely right. */
export const choiceCount = (level, total) => (level === 1 && total <= 4 ? 2 : 3);

/** Wrong answers a child could really arrive at, nearest slips first. */
function slips({ level, mode, a, b, answer }) {
  // One group too many or too few, or a miscount by one.
  if (mode === 'boxes') return [1, 2];
  if (level <= 2) return b === 1 ? [1, 2] : [b, 1];
  // The other factor added or left out; at the top also a slipped ten.
  return level === 3 ? [b, a, 1] : [b, a, answer > 10 ? 10 : 1];
}

/** The answer and its neighbours in rising order. The answer may stand anywhere. */
export function makeChoices(problem, rng) {
  const { answer } = problem;
  const count = choiceCount(problem.level, problem.total);
  const steps = [...new Set(slips(problem))];
  const below = shuffle(steps.map((s) => answer - s).filter((n) => n > 0), rng);
  const above = shuffle(steps.map((s) => answer + s), rng);
  const wrong = count - 1;
  const low = Math.min(Math.floor(rng() * (wrong + 1)), below.length);
  const high = Math.min(wrong - low, above.length);
  const values = [...below.slice(0, low), ...above.slice(0, high)];
  // Too few on one side: take the rest from the other, or simply count on.
  for (const n of [...below.slice(low), answer + 1, answer + 2, answer + 3]) {
    if (values.length < wrong && !values.includes(n)) values.push(n);
  }
  return [answer, ...values].sort((x, y) => x - y);
}

export function makeProblem({ level, mode, fact, rng }) {
  const [a, b] = fact;
  const problem = { level, mode, a, b, total: a * b, answer: answerFor(mode, fact) };
  return { ...problem, choices: makeChoices(problem, rng) };
}

/**
 * Five problems from small to big. No fact comes twice, and no two rounds in a
 * row have the same answer. `first` puts a chosen fact in front, for testing.
 */
export function generateVisit({ level, mode, rng, first = null }) {
  const facts = [...factsFor(level, mode)].sort(([a, b], [c, d]) => a * b - c * d || a - c);
  const chosen = [];
  if (first && isAllowed(level, mode, first)) chosen.push(facts.find(([a, b]) => a === first[0] && b === first[1]));
  const used = (fact) => chosen.includes(fact);
  const repeats = (fact) => chosen.length > 0 && answerFor(mode, chosen[chosen.length - 1]) === answerFor(mode, fact);
  for (let i = chosen.length; i < VISIT_LENGTH; i += 1) {
    const from = Math.floor((i * facts.length) / VISIT_LENGTH);
    const to = Math.floor(((i + 1) * facts.length) / VISIT_LENGTH);
    const fresh = (list) => list.filter((fact) => !used(fact) && !repeats(fact));
    const band = fresh(facts.slice(from, to));
    chosen.push(pick(band.length ? band : fresh(facts), rng));
  }
  return chosen.map((fact) => makeProblem({ level, mode, fact, rng }));
}
