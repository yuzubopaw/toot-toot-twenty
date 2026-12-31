const PATH_TILES = 7;
const PATH_TOP = { 2: 10, 4: 100 };

/** Boardwalk tiles in counting order, with room on both sides of the hops. */
export function pathOf({ level, start, take }) {
  const step = take >= 10 ? 10 : 1;
  const top = PATH_TOP[level];
  let high = Math.min(top, start + step);
  if (high % step !== start % step) high = start;
  const low = Math.max(start % step, high - (PATH_TILES - 1) * step);
  const tiles = [];
  for (let n = low; n <= top && tiles.length < PATH_TILES; n += step) tiles.push(n);
  return { tiles, step, from: tiles.indexOf(start), hops: take / step };
}

/**
 * How a sum is pictured. Level 4 counts in ten-tubs and loose scoops.
 * When a tub is opened its ten scoops come first and the loose ones after,
 * so things always fall from the end of the list.
 */
export function sceneOf(problem) {
  const { level, mode, start, take, regroup } = problem;
  const tensOf = (n) => (level === 4 ? Math.floor(n / 10) : 0);
  const tubs = tensOf(start);
  const loose = start - tubs * 10;
  const unpacked = regroup ? 10 : 0;
  const scene = {
    tubs,
    loose,
    unpacked,
    scoops: loose + unpacked,
    fallTubs: 0,
    fallScoops: 0,
    other: null,
    path: mode === 'dripDrop' ? pathOf(problem) : null,
  };
  const minus = { tubs: tensOf(take), scoops: take - tensOf(take) * 10 };
  if (mode === 'compare') scene.other = minus;
  else {
    scene.fallTubs = minus.tubs;
    scene.fallScoops = minus.scoops;
  }
  return scene;
}

/** Index of the k-th scoop or tub to fall, last one first. */
export const fallingScoop = (scene, k) => scene.scoops - 1 - k;
export const fallingTub = (scene, k) => scene.tubs - 1 - (scene.unpacked ? 1 : 0) - k;
