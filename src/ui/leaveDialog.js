import { onActivate } from '../app/input/pointer.js';
import { art, h, mark } from './dom.js';
import { ICONS } from './icons.js';

function choice(id, className, label, onTap, ...children) {
  const btn = mark(h('button', className, ...children), 'chrome', id);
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

/**
 * Two pictures: the train goes on (big), or the place the child asked for (small).
 * It lies beside `screen`, not in it, so that everything in the screen can be inert.
 */
export function openLeaveDialog(screen, { leaveIcon, leaveLabel, onStay, onLeave }) {
  const cameFrom = document.activeElement;
  const close = () => {
    dialog.remove();
    screen.inert = false;
    cameFrom?.focus?.({ preventScroll: true });
    onStay();
  };
  const stay = choice('stay', 'leave-choice is-stay', 'Keep playing', close, art('engine-right'), icon('play'));
  const leave = choice('leave', 'leave-choice is-leave', leaveLabel, onLeave, icon(leaveIcon));
  const dialog = h('div', 'leave-dialog', h('div', 'leave-card', stay, leave));
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Leave the train?');
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  screen.inert = true;
  screen.after(dialog);
  stay.focus({ preventScroll: true });
}
