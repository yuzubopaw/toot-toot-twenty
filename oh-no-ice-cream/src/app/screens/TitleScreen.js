import { chromeButton, muteButton } from '../../ui/buttons.js';
import { el, picture, place } from '../../ui/dom.js';
import { GAMES, GEAR, PLAY } from '../../ui/icons.js';
import { bundleParentHref } from '../gate.js';
import { onActivate } from '../input/pointer.js';
import { titleLayout } from '../layout.js';

export function renderTitleScreen(root, ctx) {
  const href = bundleParentHref(location.pathname);
  const gate = href && el('chrome-btn', { tag: 'a', label: 'All games' });
  if (gate) {
    gate.href = href;
    gate.innerHTML = GAMES;
  }
  const play = el('play-btn', { tag: 'button', label: 'Play', kids: [picture('scoop-strawberry', 'play-scoop')] });
  play.insertAdjacentHTML('beforeend', PLAY);
  onActivate(play, () => {
    ctx.sound.play('hop');
    ctx.go('map');
  });
  const parts = {
    gate,
    mute: muteButton(ctx),
    settings: chromeButton(GEAR, 'Settings for grown-ups', () => ctx.go('settings')),
    word: el('word', { kids: [el('word-text', { tag: 'h1', text: 'Oh-No Ice Cream' })] }),
    bunny: el('figure is-bobbing', { kids: [picture('customer-bunny-happy')] }),
    cart: el('figure', { kids: [picture('cart')] }),
    gull: el('figure is-flapping', { kids: [picture('seagull')] }),
    play,
  };
  root.append(...Object.values(parts).filter(Boolean));
  return {
    resize() {
      const { w, h } = ctx.size();
      const layout = titleLayout(w, h);
      for (const [name, node] of Object.entries(parts)) place(node, layout[name]);
      parts.word.style.fontSize = `${Math.min(layout.word.h * 0.62, layout.word.w / 9.4)}px`;
    },
  };
}
