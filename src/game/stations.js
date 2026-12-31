/** Addition stations. `say` is spoken; the sums on the card are examples, not tasks. */
const JOIN = { id: 'join', art: 'station-join.webp', say: 'Join them!' };
const MAKE_TEN = { id: 'maketen', art: 'station-maketen.webp', say: 'Make ten!' };
const MISSING = { id: 'missing', art: 'station-missing.webp', say: 'How many more?' };
const EXPRESS = { id: 'express', art: 'station-express.webp', say: 'Sunny Express!' };

export const MAX_LEVEL = 5;

const STATIONS = {
  1: [
    { ...JOIN, examples: ['2 + 1'] },
    { ...MISSING, examples: ['4 + ? = 5'] },
  ],
  2: [
    { ...JOIN, examples: ['5 + 2'] },
    { ...MAKE_TEN, examples: ['7 + ? = 10'] },
    { ...MISSING, examples: ['4 + ? = 6'] },
  ],
  3: [
    { ...JOIN, examples: ['8 + 5'] },
    { ...MAKE_TEN, say: 'Make ten and twenty!', examples: ['7 + ? = 20'] },
    { ...MISSING, examples: ['9 + ? = 15'] },
    { ...EXPRESS, examples: ['8 + 5', '9 + ? = 15'] },
  ],
  4: [
    { ...JOIN, examples: ['30 + 40'] },
    { ...MAKE_TEN, say: 'Make one hundred!', examples: ['60 + ? = 100'] },
    { ...MISSING, examples: ['20 + ? = 60'] },
    { ...EXPRESS, examples: ['37 + 25', '20 + ? = 60'] },
  ],
  5: [
    { ...JOIN, examples: ['200 + 150'] },
    { ...MAKE_TEN, id: 'hundred', say: 'Hundred yard!', examples: ['160 + ? = 300'] },
    { ...EXPRESS, examples: ['200 + 150', '160 + ? = 300'] },
  ],
};

export const stationsFor = (level) => STATIONS[level] || STATIONS[1];

/** The kind of problem the Sunny Express asks at each of its five stops. */
export function expressStop(level, slot) {
  if (slot % 2 === 0) return 'join';
  if (level === 5) return 'hundred';
  return slot === 1 ? 'maketen' : 'missing';
}
