import { chooserHref } from '../../../shared/gate.js';
import { button, el, image, mark } from './dom.js';
import { ICONS } from './icons.js';

export function scenery() {
  const box = el('div', 'scenery');
  box.setAttribute('aria-hidden', 'true');
  return box;
}

export function applyMute(btn, muted) {
  btn.innerHTML = muted ? ICONS.muted : ICONS.sound;
  btn.setAttribute('aria-label', muted ? 'Sound on' : 'Sound off');
}

function muteButton(ctx) {
  const btn = button({ className: 'chrome-btn', label: '', id: 'mute', onPress: ctx.toggleMute });
  btn.dataset.mute = '1';
  applyMute(btn, ctx.isMuted());
  return btn;
}

/** Back to the page with all the games, or null when this game stands alone. */
function gamesLink(onPress) {
  const href = chooserHref();
  if (!href) return null;
  if (onPress) {
    return button({ className: 'chrome-btn', label: 'All games', id: 'all-games', html: ICONS.games, onPress: () => onPress(href) });
  }
  const link = mark(el('a', 'chrome-btn', ICONS.games), 'chrome', 'all-games');
  link.href = href;
  link.setAttribute('aria-label', 'All games');
  return link;
}

/**
 * Mute on the left; All games and the screen's own buttons on the right.
 * `onGames(href)` asks first instead of leaving at once.
 */
export function topBar(ctx, { onGames, buttons = [] } = {}) {
  const bar = el('div', 'chrome');
  const end = el('div', 'chrome-end');
  end.append(...[gamesLink(onGames), ...buttons].filter(Boolean));
  bar.append(muteButton(ctx), end);
  return bar;
}

export const homeButton = (onPress) => button({ className: 'chrome-btn', label: 'Home', id: 'home', html: ICONS.home, onPress });

export const gearButton = (ctx) => button({
  className: 'chrome-btn', label: 'Settings', id: 'settings', html: ICONS.gear, onPress: () => ctx.tapTo('settings'),
});

/** Bear with both of his pictures, so changing face never waits for a download. */
export function bearFigure(className = '') {
  const figure = el('span', `bear ${className}`);
  figure.append(image('bear-idle', 'bear-idle'), image('bear-cheer', 'bear-cheer'));
  return figure;
}

/** Three stars, the first `earned` of them golden. */
export function starRow(earned, className = '') {
  const row = el('span', `stars ${className}`, ICONS.star.repeat(earned) + ICONS.noStar.repeat(3 - earned));
  row.setAttribute('aria-hidden', 'true');
  return row;
}
