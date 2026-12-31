/** Difficulty levels. `age` is for grown-ups only; children see stars. */
export const AGE_BY_LEVEL = Object.freeze({ 1: '3', 2: '4', 3: '5', 4: '6', 5: '6+' });
export const GOOD_VISITS_TO_INVITE = 2;

export function defaultLevels(level = 1) {
  return { current: level, visits: {}, good: {} };
}

function counts(raw, max) {
  const out = {};
  for (let l = 1; l <= max; l += 1) {
    const n = raw?.[l];
    if (Number.isInteger(n) && n > 0) out[l] = n;
  }
  return out;
}

/** Make any saved value safe. `fallback` is the start level when none is saved. */
export function normalizeLevels(raw, max, fallback = 1) {
  if (!raw || typeof raw !== 'object') return defaultLevels(fallback);
  const current = Number.isInteger(raw.current) && raw.current >= 1 && raw.current <= max ? raw.current : fallback;
  return { current, visits: counts(raw.visits, max), good: counts(raw.good, max) };
}

export function chooseLevel(levels, level) {
  return { ...levels, current: level };
}

/** A visit is good when at least 4 of 5 answers came within two tries. */
export function isGoodVisit(tries) {
  return tries.length > 0 && tries.filter((t) => t <= 2).length / tries.length >= 0.8;
}

export function recordVisit(levels, level, tries) {
  const add = (map) => ({ ...map, [level]: (map[level] || 0) + 1 });
  return {
    ...levels,
    visits: add(levels.visits),
    good: isGoodVisit(tries) ? add(levels.good) : levels.good,
  };
}

/** The next level to sparkle as an invitation, or null. Levels are never locked. */
export function invitedLevel(levels, max) {
  const next = levels.current + 1;
  if (next > max || levels.visits[next]) return null;
  return (levels.good[levels.current] || 0) >= GOOD_VISITS_TO_INVITE ? next : null;
}
