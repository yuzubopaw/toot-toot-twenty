import { bearFigure, gearButton, scenery, topBar } from '../../ui/chrome.js';
import { button, el, image } from '../../ui/dom.js';
import { ICONS } from '../../ui/icons.js';
import { screenKind } from '../layout.js';

const MAP_AFTER = 260;

function cupcakePlate(names) {
  const box = el('span', 'treat');
  box.append(image('plate', 'treat-plate'), ...names.map((name) => image(name, 'treat-cake')));
  return box;
}

export function renderTitleScreen(root, ctx) {
  const { sound, clock } = ctx;
  const screen = el('div', 'screen title');
  let leaving = false;

  const start = () => {
    if (leaving) return;
    leaving = true;
    sound.unlock();
    sound.play('hop');
    // Just long enough to see the button go down.
    clock.later(() => ctx.go('map', { greet: true }), MAP_AFTER);
  };
  const wordmark = el('h1', 'wordmark', '<span>Bake-Bake</span> <span>Bear</span>');
  const scene = el('div', 'title-scene');
  const bear = bearFigure('is-waving');
  const play = button({ className: 'big-btn is-go title-play', label: 'Play', id: 'play', html: `<span class="face">${ICONS.play}</span>`, onPress: start });
  scene.append(cupcakePlate(['cupcake-berry', 'cupcake-gold']), bear, play);
  screen.append(scenery(), wordmark, scene, topBar(ctx, { buttons: [gearButton(ctx)] }));
  root.appendChild(screen);

  const resize = () => { screen.dataset.kind = screenKind(screen.clientWidth, screen.clientHeight); };
  resize();
  return { resize };
}
