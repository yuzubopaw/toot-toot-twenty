/**
 * What the child has practised. `facts` maps a problem key to its record; the
 * newest key is last, so the tail of the map is also the "just seen" list.
 */
const FACT_CAP = 300;
const RECENT = 12;

const clamp01 = (n) => Math.max(0, Math.min(1, n));

export function strength(fact) {
  if (!fact) return 0;
  const seen = Math.max(1, fact.seen);
  return clamp01(
    0.45 * (fact.first / seen) + 0.25 * (fact.retry / seen) + 0.3 * clamp01(fact.streak / 4),
  );
}

export function recordFact(facts, key, tries) {
  const old = facts[key] || { seen: 0, first: 0, retry: 0, streak: 0 };
  const firstTry = tries === 1;
  const entries = Object.entries(facts).filter(([k]) => k !== key);
  entries.push([key, {
    seen: old.seen + 1,
    first: old.first + (firstTry ? 1 : 0),
    retry: old.retry + (firstTry ? 0 : 1),
    streak: firstTry ? old.streak + 1 : 0,
  }]);
  return Object.fromEntries(entries.slice(-FACT_CAP));
}

/** Weak and unseen problems come up more often; ones just seen come up rarely. */
export function factWeigher(facts) {
  const recent = new Set(Object.keys(facts).slice(-RECENT));
  return (key) => (1 + 2 * (1 - strength(facts[key]))) * (recent.has(key) ? 0.15 : 1);
}
