import { el, picture } from '../../ui/dom.js';

/** The wooden Oh-No sign: how many to take away, as a numeral and as pictures. */
export function createSignView(problem) {
  const { mode, take, level } = problem;
  if (mode === 'oops') {
    return el('sign', { kids: [el('sign-number', { text: '?' }), el('sign-art', { kids: [picture(`splat-${problem.flavour}`)] })] });
  }
  const tens = level === 4 ? Math.floor(take / 10) : 0;
  const count = (n, make) => (n ? el(`sign-row${n > 5 ? ' is-grid' : ''}`, { kids: Array.from({ length: n }, make) }) : null);
  const kids = [
    count(tens, () => picture('tub-ten', 'mini-tub')),
    count(take - tens * 10, () => picture(`scoop-${problem.flavour}-oh`, 'mini-scoop')),
  ];
  const text = mode === 'compare' ? String(take) : `−${take}`;
  const rows = Math.ceil(tens / 5) + Math.ceil((take - tens * 10) / 5);
  return el(`sign rows-${rows}`, { kids: [el('sign-number', { text }), el('sign-art', { kids })] });
}
