import { KINDS, VALUE, carries, digits } from './placeValue.js';

/**
 * A scene is one still picture of the maths: which train cars and animals stand in
 * which block of which column. The Stage draws scenes and slides cars between them.
 *
 * token: { id, kind: 'h'|'t'|'o', side: 'a'|'b'|'new', ghost }
 * block: { id, side: 'a'|'b'|'both', tokens, seats } `seats` is how many places it shows;
 *   `id` is 0 or 1, so the Stage can follow a wagon from one scene to the next
 * scene: { name, columns: { h?, t?, o? }, bundle? } each column is a list of blocks
 */
const chunk = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

function tokensOf(side, n, ghost = false) {
  const d = digits(n);
  return Object.fromEntries(
    KINDS.map((kind) => [
      kind,
      Array.from({ length: d[kind] }, (_, i) => ({ id: `${side}${kind}${i}`, kind, side, ghost })),
    ]),
  );
}

/** Seats a block of ones shows: a five-row at level 1, a ten-frame later. */
function seatsFor(kind, count, { level, open }) {
  if (kind !== 'o' || !open) return count;
  return Math.max(count, level === 1 ? 5 : 10);
}

function joinedBlocks(kind, tokens, options) {
  return chunk(tokens, 10).map((part, i) => ({
    // After ten have left in the first wagon, the second one stays.
    id: i + (options.gone.has(kind) ? 1 : 0),
    side: 'both',
    tokens: part,
    seats: i === 0 ? seatsFor(kind, part.length, options) : part.length,
  }));
}

/** The pictures of one problem: the question, then every step to the finished answer. */
export function buildScenes(problem) {
  const { a, b, level, kind } = problem;
  const isJoin = kind === 'join';
  const A = tokensOf('a', a);
  const B = tokensOf('b', b, !isJoin);
  const c = carries(a, b);
  // A bigger column comes only with its first car. A smaller one stays when it runs empty,
  // like the 0 in 20, except at level 2, where one big ten is the whole picture.
  const inUse = new Set(KINDS.filter((k) => A[k].length + B[k].length > 0));
  const place = (make) => Object.fromEntries(KINDS.filter((k) => inUse.has(k)).map((k) => [k, make(k)]));

  const scenes = [];
  if (isJoin) {
    scenes.push({
      name: 'apart',
      columns: place((k) =>
        [
          // Open seats show where the second group will fill up the ten.
          { id: 0, side: 'a', tokens: A[k], seats: k === 'o' && c.ones ? 10 : A[k].length },
          { id: 1, side: 'b', tokens: B[k], seats: B[k].length },
        ].filter((block) => block.tokens.length),
      ),
    });
  }

  const now = Object.fromEntries(KINDS.map((k) => [k, [...A[k], ...B[k]]]));
  const options = { level, open: isJoin, gone: new Set() };
  const snapshot = (name, extra) => ({ name, columns: place((k) => joinedBlocks(k, now[k], options)), ...extra });

  if (!isJoin) {
    scenes.push(snapshot('asked'));
    for (const k of KINDS) now[k] = now[k].map((t) => ({ ...t, ghost: false }));
  }
  scenes.push(snapshot('joined'));

  const carry = (from, to) => {
    const born = { id: `new${to}`, kind: to, side: 'new', ghost: false };
    scenes.push(snapshot('bundle', { bundle: { from, token: born } }));
    now[from] = now[from].slice(10);
    now[to] = [...now[to], born];
    options.gone.add(from);
    inUse.add(to);
    if (level === 2) inUse.delete(from);
    scenes.push(snapshot('carried'));
  };
  if (c.ones) carry('o', 't');
  if (c.tens) carry('t', 'h');
  return scenes;
}

export const hasRegroup = (scenes) => scenes.some((s) => s.name === 'bundle');

/** Cars and animals in counting order, biggest first, each with the running total. */
export function countSteps(scene, { ghostsOnly = false } = {}) {
  let total = 0;
  const steps = [];
  for (const kind of KINDS) {
    const tokens = (scene.columns[kind] || []).flatMap((block) => block.tokens);
    const wanted = tokens.filter((t) => !ghostsOnly || t.ghost);
    wanted.forEach((t, i) => {
      total += VALUE[kind];
      steps.push({ id: t.id, kind, total, last: i === wanted.length - 1 });
    });
  }
  return steps;
}
