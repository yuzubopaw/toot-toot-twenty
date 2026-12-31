export const MAX_LEVEL = 4;
export const TRIP_LENGTH = 5;
export const STAGES = Object.freeze(['a', 'b', 'c']);

/** Cards on the boardwalk, in teaching order. */
export const MODES_BY_LEVEL = Object.freeze({
  1: Object.freeze(['plop', 'oops']),
  2: Object.freeze(['plop', 'dripDrop', 'oops', 'compare']),
  3: Object.freeze(['plop', 'tenTrick', 'oops', 'compare']),
  4: Object.freeze(['plop', 'dripDrop', 'oops', 'compare']),
});

export const MODE_INFO = Object.freeze({
  plop: { name: 'Plop!', card: 'plop' },
  dripDrop: { name: 'Drip Drop', card: 'drip' },
  oops: { name: 'Oops!', card: 'oops' },
  tenTrick: { name: 'Ten Trick', card: 'tentrick' },
  compare: { name: 'Twin Cones', card: 'compare' },
});

export const FLAVOURS = Object.freeze(['strawberry', 'vanilla', 'mint', 'chocolate', 'blueberry']);
export const CUSTOMERS = Object.freeze(['bear', 'bunny', 'puppy', 'kitten', 'duck', 'frog', 'fox']);
