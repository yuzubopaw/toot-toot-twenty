import { bunnyFigure, leapFigure } from '../../ui/Bunny.js';
import { gamesLink, gearButton, muteButton, scenery } from '../../ui/chrome.js';
import { button, el, image } from '../../ui/dom.js';
import { ICONS } from '../../ui/icons.js';
import { createClock } from '../clock.js';
import { layoutMode } from '../layout.js';

export function renderTitleScreen(root, ctx) {
  const clock = createClock();
  const screen = el('div', 'screen title');
  const chrome = el('div', 'chrome');
  const end = el('div', 'chrome-end');
  const games = gamesLink();
  if (games) end.appendChild(games);
  end.appendChild(gearButton(ctx));
  chrome.append(muteButton(ctx), end);

  const start = () => {
    ctx.sound.unlock();
    ctx.sound.play('hop');
    ctx.go('map');
  };
  const wordmark = el('h1', 'wordmark', '<span>Jump-Jump</span> <span>Bunny</span>');
  // The whole picture starts the game.
  const scene = el('div', 'title-scene');
  const go = button('title-start', 'Play', '', start);
  const bunny = bunnyFigure('hero');
  const hopper = el('span', 'title-bunny');
  hopper.append(el('span', 'hero-shadow'), bunny);
  go.append(image('blossom-tree', 'title-tree'), image('burrow', 'title-burrow'), hopper, el('span', 'play-button', ICONS.play));
  scene.append(go);
  screen.append(scenery(), chrome, wordmark, scene);
  root.appendChild(screen);

  const layout = () => { screen.dataset.mode = layoutMode(screen.clientWidth, screen.clientHeight); };
  layout();

  (function hop() {
    leapFigure(bunny, { height: bunny.offsetHeight * 0.4, duration: 760 });
    clock.later(hop, 1900);
  })();
  return { resize: layout, destroy: clock.stop };
}
