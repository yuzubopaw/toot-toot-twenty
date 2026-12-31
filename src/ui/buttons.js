import { chooserHref } from '../app/gate.js';
import { guardLink, onActivate } from '../app/input/pointer.js';
import { h, mark } from './dom.js';
import { ICONS } from './icons.js';

export function iconButton({ icon, label, id, className = 'chrome-btn', onTap }) {
  const btn = mark(h('button', className), 'chrome', id);
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  btn.innerHTML = ICONS[icon];
  onActivate(btn, onTap);
  return btn;
}

export function showMuted(btn, muted) {
  btn.innerHTML = ICONS[muted ? 'muted' : 'sound'];
  btn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
}

export function muteButton(ctx) {
  const btn = iconButton({ icon: 'sound', label: '', id: 'mute', onTap: ctx.toggleMute });
  btn.dataset.mute = '';
  showMuted(btn, ctx.isMuted());
  return btn;
}

/**
 * Back to the page with all the games; null when this game stands alone.
 * With `onTap(href)` the screen decides what happens, else it is a plain link.
 */
export function gamesButton({ onTap } = {}) {
  const href = chooserHref();
  if (!href) return null;
  if (onTap) return iconButton({ icon: 'games', label: 'All games', id: 'all-games', onTap: () => onTap(href) });
  const link = mark(h('a', 'chrome-btn'), 'chrome', 'all-games');
  link.href = href;
  link.setAttribute('aria-label', 'All games');
  link.innerHTML = ICONS.games;
  guardLink(link);
  return link;
}
