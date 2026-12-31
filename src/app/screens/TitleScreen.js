import { onActivate } from '../input/pointer.js';
import { bundleParentHref } from '../gate.js';
import { gamesButton, iconButton, muteButton } from '../../ui/buttons.js';
import { art, h } from '../../ui/dom.js';
import { ICONS } from '../../ui/icons.js';

/** One thing to do: tap the big train. */
export function renderTitleScreen(screen, ctx) {
  const chrome = h(
    'div',
    'chrome',
    muteButton(ctx),
    iconButton({ icon: 'shed', label: 'Engine shed', onTap: () => ctx.show('shed') }),
    h('span', 'spacer'),
    gamesButton(bundleParentHref(location.pathname)),
    iconButton({ icon: 'gear', label: 'Settings', onTap: () => ctx.show('settings') }),
  );

  const title = h('h1', 'wordmark', h('span', 'word-a', 'Toot-Toot'), ' ', h('span', 'word-b', 'Express'));

  const riders = h('span', 'wagon-riders', art('animal-duck'), art('animal-bunny'), art('animal-fox'), art('animal-frog'));
  const train = h(
    'span',
    'hero-train',
    h('span', 'hero-coach', art('coach-ten-b')),
    h('span', 'wagon', art('flatbed-carrier'), riders),
    h('span', 'engine', art('fx-steam', 'steam'), art('engine-right')),
  );
  const go = h('span', 'play-badge');
  go.innerHTML = ICONS.play;
  const play = h('button', 'title-play', train, h('span', 'rails'), go);
  play.type = 'button';
  play.setAttribute('aria-label', 'Tap to play');
  onActivate(play, () => {
    ctx.sound.play('toot');
    ctx.show('map');
  });

  screen.append(chrome, title, play);
}
