import { onActivate } from '../app/input/pointer.js';
import { el } from './dom.js';
import { SOUND_OFF, SOUND_ON } from './icons.js';

/** A round picture button for the top corners. */
export function chromeButton(iconMarkup, label, onTap) {
  const btn = el('chrome-btn', { tag: 'button', label });
  btn.innerHTML = iconMarkup;
  onActivate(btn, onTap);
  return btn;
}

export function muteButton(ctx) {
  const btn = chromeButton('', '', () => {
    ctx.toggleMute();
    show();
  });
  btn.dataset.muteBtn = '1';
  function show() {
    const { muted } = ctx.save.settings;
    btn.innerHTML = muted ? SOUND_OFF : SOUND_ON;
    btn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  }
  show();
  return btn;
}
