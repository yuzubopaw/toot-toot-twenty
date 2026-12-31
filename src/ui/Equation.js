import { onActivate } from '../app/input/pointer.js';
import { h, mark, setVars } from './dom.js';
import { ICONS } from './icons.js';

/** The sum. The first number is coral and the second blue, like their trains. */
export function createEquation({ onTap }) {
  const el = mark(h('button', 'equation'), 'chrome', 'equation');
  el.type = 'button';
  onActivate(el, onTap);
  let blank = null;

  const part = (text, className) => h('span', className, String(text));

  return {
    el,
    setProblem({ kind, a, b, total }, { canReplay }) {
      blank = part('?', 'eq-blank');
      const icon = h('span', 'eq-icon');
      icon.innerHTML = ICONS[canReplay ? 'again' : 'sound'];
      const parts =
        kind === 'join'
          ? [part(a, 'eq-a'), part('+', 'eq-sign'), part(b, 'eq-b'), part('=', 'eq-sign'), blank]
          : [part(a, 'eq-a'), part('+', 'eq-sign'), blank, part('=', 'eq-sign'), part(total, 'eq-total')];
      el.replaceChildren(...parts, icon);
      el.setAttribute('aria-label', kind === 'join' ? `${a} plus ${b}` : `${a} plus what makes ${total}`);
      // Room for the longest thing the blank will show, so the sum never jumps or spills.
      const answer = String(kind === 'join' ? total : b);
      setVars(el, { '--digits': [a, kind === 'join' ? b : total, answer].join('').length, '--blank': answer.length });
    },
    /** The sum as it stands on the page. */
    text: () => [...el.children].filter((part) => !part.classList.contains('eq-icon')).map((part) => part.textContent).join(' '),
    solve(n) {
      blank.className = 'eq-blank is-solved';
      blank.textContent = String(n);
    },
  };
}
