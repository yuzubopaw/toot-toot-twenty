import { MAX_LEVEL, MODES_BY_LEVEL, STAGES } from './modes.js';

const RECENT = 5;
const LEVEL_NUMBERS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
const perLevel = (make) => Object.fromEntries(LEVEL_NUMBERS.map((l) => [l, make(l)]));

const starCount = (n) => (Number.isInteger(n) ? Math.max(0, Math.min(3, n)) : 0);

/** Fills in what is missing. Keeps fields from the first version of the game, so nothing earned is lost. */
export function normalizeProgress(raw = {}) {
  const stars = (level) => Object.fromEntries(
    MODES_BY_LEVEL[level].map((mode) => [mode, starCount(raw.modeStars?.[level]?.[mode])]).filter(([, n]) => n),
  );
  return {
    ...raw,
    substage: perLevel((l) => (STAGES.includes(raw.substage?.[l]) ? raw.substage[l] : 'a')),
    recentTries: perLevel((l) => {
      const list = raw.recentTries?.[l];
      return Array.isArray(list) ? list.filter((n) => Number.isInteger(n) && n > 0).slice(-RECENT) : [];
    }),
    modeStars: perLevel(stars),
  };
}

/** Where a save from the first version starts: its bands were 5, 10, teens, through ten. */
export function startFromOldSave(old = {}) {
  const bands = ['plop', 'dripDrop', 'oops'].map((mode) => old.band?.[mode]);
  const throughTen = bands.includes('D') || old.visits?.tenTrick > 0;
  let level = 1;
  if (bands.includes('B')) level = 2;
  if (bands.includes('C') || throughTen) level = 3;
  const progress = {
    ...old,
    substage: throughTen ? { 3: 'c' } : {},
    modeStars: { [level]: old.stars },
  };
  return { level, progress };
}

export function recordSolve(progress, level, tries) {
  const recent = [...progress.recentTries[level], tries].slice(-RECENT);
  return { ...progress, recentTries: { ...progress.recentTries, [level]: recent } };
}

function stageStep(recent) {
  if (recent.length >= RECENT && recent.filter((n) => n <= 2).length >= 4) return 1;
  return recent.slice(-4).filter((n) => n >= 4).length >= 2 ? -1 : 0;
}

/** Adds a star stamp and moves the hidden step inside the level. */
export function endVisit(progress, level, mode) {
  const stage = STAGES.indexOf(progress.substage[level]);
  const next = Math.max(0, Math.min(STAGES.length - 1, stage + stageStep(progress.recentTries[level])));
  const stars = progress.modeStars[level];
  return {
    ...progress,
    substage: { ...progress.substage, [level]: STAGES[next] },
    recentTries: next === stage ? progress.recentTries : { ...progress.recentTries, [level]: [] },
    modeStars: { ...progress.modeStars, [level]: { ...stars, [mode]: starCount((stars[mode] || 0) + 1) } },
  };
}
