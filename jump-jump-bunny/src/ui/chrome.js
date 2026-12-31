import { ALL_GAMES_ICON, chooserHref } from '../app/gate.js';
import { button, el, image, mark } from './dom.js';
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
  const btn = mark(button('chrome-btn', '', '', () => ctx.toggleMute()), 'chrome', 'mute');
  btn.dataset.mute = '1';
  applyMute(btn, ctx.isMuted());
  return btn;
}

export const homeButton = (onPress) => mark(button('chrome-btn', 'Home', ICONS.home, onPress), 'chrome', 'home');

export const gearButton = (ctx) => mark(
  button('chrome-btn', 'Grown-ups', ICONS.gear, () => ctx.go('settings')),
  'chrome',
  'settings',
);

/**
 * Back to the page with all the games, or null when this game stands alone.
 * `onPress(href)` asks first instead of leaving at once.
 */
export function gamesLink(onPress) {
  const href = chooserHref();
  if (!href) return null;
  if (onPress) return mark(button('chrome-btn', 'All games', ALL_GAMES_ICON, () => onPress(href)), 'chrome', 'all-games');
  const link = mark(el('a', 'chrome-btn', ALL_GAMES_ICON), 'chrome', 'all-games');
  link.href = href;
  link.setAttribute('aria-label', 'All games');
  return link;
}

/** The top right corner: All games first, then the screen's own buttons. */
export function chromeEnd(games, ...buttons) {
  const end = el('div', 'chrome-end');
  end.append(...[games, ...buttons].filter(Boolean));
  return end;
}

export function levelBadge(level, className, onPress) {
  const btn = button(`level-badge ${className}`, `${level} ${level === 1 ? 'star' : 'stars'}`, '', onPress);
  btn.dataset.level = level;
  mark(btn, 'chrome', `level-${level}`);
  btn.append(image(`badge-stars-${level}`));
  return btn;
}
