import { chromeButton, gamesButton, muteButton } from '../../ui/buttons.js';
import { el, mark, picture, place } from '../../ui/dom.js';
import { GEAR, PLAY } from '../../ui/icons.js';
import { onActivate } from '../input/pointer.js';
import { titleLayout } from '../layout.js';

export function renderTitleScreen(root, ctx) {
  const play = mark(el('play-btn', { tag: 'button', label: 'Play', kids: [picture('scoop-strawberry', 'play-scoop')] }), 'chrome', 'play');
  play.insertAdjacentHTML('beforeend', PLAY);
  onActivate(play, () => {
    ctx.sound.play('hop');
    ctx.go('map');
  });
  const parts = {
    settings: chromeButton(GEAR, 'Settings for grown-ups', 'settings', () => ctx.go('settings')),
    games: gamesButton(),
    mute: muteButton(ctx),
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
