import { el } from '../../ui/dom.js';
import { CHECK } from '../../ui/icons.js';

/** The sum in big chips: `7 - 3 = ?`. The missing part is a dashed chip. */
export function createSumView(problem) {
  const missing = problem.mode === 'oops' ? 'take' : 'left';
  const chip = (part) => {
    const node = el(`chip chip-${part}`, { tag: 'span', text: String(problem[part]) });
    if (part === missing) node.classList.add('is-missing');
    return node;
  };
  const chips = { start: chip('start'), take: chip('take'), left: chip('left') };
  const mark = (text) => el('sum-mark', { tag: 'span', text });
  const splits = (problem.split || []).map((n) => el('split', { tag: 'span', text: String(n) }));
  const take = el('take-slot', { tag: 'span', kids: [chips.take, splits.length ? el('splits', { tag: 'span', kids: splits }) : null] });
  const node = el(`sum${problem.split ? ' has-split' : ''}`, {
    kids: [chips.start, mark('−'), take, mark('='), chips.left],
  });
  chips[missing].textContent = '?';

  return {
    node,
    /** `start`: only the first number; `ask`: all but the answer; `solved`: everything. */
    show(state) {
      node.dataset.state = state;
      const solved = state === 'solved';
      chips[missing].textContent = solved ? String(problem[missing]) : '?';
      chips[missing].classList.toggle('is-solved', solved);
    },
    /** The sum as it stands on the page. */
    text() {
      const { start, take: minus, left } = chips;
      return node.dataset.state === 'start' ? start.textContent : `${start.textContent} − ${minus.textContent} = ${left.textContent}`;
    },
    checkSplit(count) {
      splits.forEach((split, i) => {
        const done = i < count;
        if (done === split.classList.contains('is-done')) return;
        split.classList.toggle('is-done', done);
        split.textContent = String(problem.split[i]);
        if (done) split.insertAdjacentHTML('beforeend', CHECK);
      });
    },
  };
}
