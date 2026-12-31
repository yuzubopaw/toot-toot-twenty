import { onActivate } from '../app/input/pointer.js';
import { art, h } from './dom.js';
import { ICONS } from './icons.js';

function choice(className, label, onTap, ...children) {
  const btn = h('button', className, ...children);
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  onActivate(btn, onTap);
  return btn;
}

function icon(name) {
  const el = h('span', 'leave-icon');
  el.innerHTML = ICONS[name];
  return el;
}

/** Two pictures: the train goes on (big), or the house (small). Covers the whole game. */
export function openLeaveDialog(host, { onStay, onLeave }) {
  const stay = choice('leave-choice is-stay', 'Keep playing', () => {
    dialog.remove();
    onStay();
  }, art('engine-right'), icon('play'));
  const leave = choice('leave-choice is-home', 'Go home', onLeave, icon('home'));
  const dialog = h('div', 'leave-dialog', h('div', 'leave-card', stay, leave));
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Leave the train?');
  host.append(dialog);
  stay.focus({ preventScroll: true });
}
