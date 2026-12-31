import { chooserHref } from '../app/gate.js';
import { button, el, image } from './dom.js';
import { ICONS } from './icons.js';

export function scenery() {
  const box = el('div', 'scenery');
  box.setAttribute('aria-hidden', 'true');
  box.append(el('div', 'scene-sky'), el('div', 'scene-far'), el('div', 'scene-ground'), el('div', 'scene-flowers'));
  return box;
}

export function applyMute(btn, muted) {
  btn.innerHTML = muted ? ICONS.muted : ICONS.sound;
  btn.setAttribute('aria-label', muted ? 'Sound on' : 'Sound off');
}

export function muteButton(ctx) {
  const btn = button('chrome-btn', '', '', () => ctx.toggleMute());
  btn.dataset.mute = '1';
  applyMute(btn, ctx.save.settings.muted);
  return btn;
}

export const homeButton = (onPress) => button('chrome-btn', 'Home', ICONS.home, onPress);

export const gearButton = (ctx) => button('chrome-btn', 'Grown-ups', ICONS.gear, () => ctx.go('settings'));

/** Back to the page with all the games, or null when this game stands alone. */
export function gamesLink() {
  const href = chooserHref(location.pathname);
  if (!href) return null;
  const link = el('a', 'chrome-btn', ICONS.games);
  link.href = href;
  link.setAttribute('aria-label', 'All games');
  return link;
}

export function levelBadge(level, className, onPress) {
  const btn = button(`level-badge ${className}`, `${level} ${level === 1 ? 'star' : 'stars'}`, '', onPress);
  btn.dataset.level = level;
  btn.append(image(`badge-stars-${level}`));
  return btn;
}
