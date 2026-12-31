import { onActivate } from '../app/input/pointer.js';
import { h } from './dom.js';
import { ICONS } from './icons.js';

export function iconButton({ icon, label, className = 'chrome-btn', onTap }) {
  const btn = h('button', className);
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
  const btn = iconButton({ icon: 'sound', label: '', onTap: ctx.toggleMute });
  btn.dataset.mute = '';
  showMuted(btn, ctx.save.settings.muted);
  return btn;
}

/** Back to the page with all three games; null when this game runs alone. */
export function gamesButton(href) {
  if (!href) return null;
  const link = h('a', 'chrome-btn');
  link.href = href;
  link.setAttribute('aria-label', 'All games');
  link.innerHTML = ICONS.games;
  return link;
}
