import { onActivate } from '../app/input/pointer.js';
import { art, h, mark } from './dom.js';
import { ICONS } from './icons.js';

/** Dots beside the number, for children who do not know the numerals yet. */
function dots(n) {
  return h('span', 'dots', ...Array.from({ length: n }, () => h('span', 'dot')));
}

export function createChoices({ onChoose }) {
  const el = h('div', 'choices');
  const buttons = new Map();

  return {
    el,
    setProblem({ choices, level }) {
      buttons.clear();
      for (const n of choices) {
        const btn = h('button', 'choice', h('span', 'choice-number', String(n)), level === 1 && dots(n));
        mark(btn, 'answer', `choice-${n}`);
        btn.type = 'button';
        btn.dataset.value = String(n);
        btn.setAttribute('aria-label', String(n));
        onActivate(btn, () => onChoose(n));
        buttons.set(n, btn);
      }
      el.dataset.count = String(choices.length);
      el.classList.toggle('has-dots', level === 1);
      el.replaceChildren(...buttons.values());
    },
    markWrong(n) {
      const btn = buttons.get(n);
      btn.classList.add('is-wrong');
      btn.disabled = true;
      const icon = h('span', 'retry-mark');
      icon.innerHTML = ICONS.again;
      btn.append(icon);
    },
    reopen(n) {
      const btn = buttons.get(n);
      btn.classList.remove('is-wrong');
      btn.disabled = false;
      btn.querySelector('.retry-mark').remove();
    },
    /** Point at the right answer; the child still taps it. */
    showAnswer(n) {
      for (const [value, btn] of buttons) {
        if (value !== n) {
          btn.classList.add('is-wrong');
          btn.disabled = true;
        } else if (!btn.classList.contains('is-answer')) {
          btn.classList.add('is-answer');
          btn.append(art('fx-star', 'choice-star'));
        }
      }
    },
    markCorrect(n) {
      for (const [value, btn] of buttons) btn.classList.add(value === n ? 'is-correct' : 'is-resting');
      const btn = buttons.get(n);
      if (!btn.querySelector('.choice-star')) btn.append(art('fx-star', 'choice-star'));
    },
  };
}
