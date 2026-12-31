import { chooserHref } from '../app/gate.js';
import { guardLink, onActivate } from '../app/input/pointer.js';
import { el, mark } from './dom.js';
import { GAMES, SOUND_OFF, SOUND_ON } from './icons.js';

/** A round picture button for the top corners. */
export function chromeButton(iconMarkup, label, id, onTap) {
  const btn = mark(el('chrome-btn', { tag: 'button', label }), 'chrome', id);
  btn.innerHTML = iconMarkup;
  onActivate(btn, onTap);
  return btn;
}

/**
 * Back to the page with all the games; null when this game stands alone.
 * With `onTap(href)` the screen decides what happens, else it is a plain link.
 */
export function gamesButton(onTap) {
  const href = chooserHref();
  if (!href) return null;
  if (onTap) return chromeButton(GAMES, 'All games', 'all-games', () => onTap(href));
  const link = mark(el('chrome-btn', { tag: 'a', label: 'All games' }), 'chrome', 'all-games');
  link.href = href;
  link.innerHTML = GAMES;
  guardLink(link);
  return link;
}

export function muteButton(ctx) {
  const btn = chromeButton('', '', 'mute', () => {
    ctx.toggleMute();
    show();
  });
  btn.dataset.muteBtn = '1';
  function show() {
    const muted = ctx.isMuted();
    btn.innerHTML = muted ? SOUND_OFF : SOUND_ON;
    btn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  }
  show();
  return btn;
}
