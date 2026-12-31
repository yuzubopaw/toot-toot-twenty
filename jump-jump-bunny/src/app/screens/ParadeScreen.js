import { chooseLevel, invitedLevel } from '../../../../shared/levels.js';
import { MAX_LEVEL, VISIT_LENGTH } from '../../game/problems.js';
import { BUNNIES, bunnyFigure, leapFigure } from '../../ui/Bunny.js';
import { chromeEnd, gamesLink, homeButton, levelBadge, muteButton, scenery } from '../../ui/chrome.js';
import { button, el, image, mark } from '../../ui/dom.js';
import { createFx } from '../../ui/fx.js';
import { ICONS } from '../../ui/icons.js';
import { animate } from '../../ui/motion.js';
import { layoutMode } from '../layout.js';

const ENTER_MS = 2400;

/** The end of a visit: the bunnies hop home together. */
export function renderParadeScreen(root, ctx, { activity, level }) {
  const { save, sound, clock } = ctx;
  const screen = el('div', 'screen parade');
  const chrome = el('div', 'chrome');
  chrome.append(muteButton(ctx), chromeEnd(gamesLink(), homeButton(() => ctx.go('map'))));
  const scene = el('div', 'parade-scene');
  const line = el('div', 'parade-line');
  const figures = BUNNIES.map((kind) => {
    const spot = el('span', 'parade-bunny');
    const figure = bunnyFigure(kind);
    spot.append(el('span', 'hero-shadow'), figure);
    line.appendChild(spot);
    return figure;
  });
  scene.append(image('blossom-tree', 'parade-tree'), image('burrow', 'parade-burrow'), line);
  const actions = el('div', 'parade-actions');
  actions.append(mark(button('big-btn is-go', 'Play again', ICONS.again, () => {
    sound.play('hop');
    ctx.go('play', { activity, level });
  }), 'chrome', 'again'));
  const invited = invitedLevel(save.levels, MAX_LEVEL);
  if (invited) {
    const badge = levelBadge(invited, 'is-invited is-big', () => {
      save.levels = chooseLevel(save.levels, invited);
      ctx.store();
      sound.play('sparkle');
      ctx.go('map');
    });
    badge.appendChild(image('sparkle', 'badge-sparkle'));
    actions.append(badge);
  }
  const map = mark(button('big-btn', 'More games', '', () => ctx.go('map')), 'chrome', 'map');
  for (const card of ['card-hop-to', 'card-what-next', 'card-compare', 'card-how-many']) {
    const mini = el('span', 'mini-card');
    mini.appendChild(image(card));
    map.appendChild(mini);
  }
  map.classList.add('is-map');
  actions.append(map);
  const sparks = el('div', 'fx');
  screen.append(scenery(), chrome, scene, actions, sparks);
  root.appendChild(screen);

  const fx = createFx(sparks);
  const layout = () => { screen.dataset.mode = layoutMode(screen.clientWidth, screen.clientHeight); };
  layout();

  animate(line, [{ transform: `translateX(${-screen.clientWidth}px)` }, { transform: 'none' }], { duration: ENTER_MS, easing: 'linear' });
  (function hop(turn) {
    const entering = turn < ENTER_MS / 600;
    figures.forEach((figure, i) => {
      leapFigure(figure, { height: figure.offsetHeight * (entering ? 0.3 : 0.4), duration: 600, delay: i * (entering ? 60 : 170) });
    });
    if (turn % 3 === 0) fx.shower(screen.clientWidth, screen.clientHeight);
    clock.later(() => hop(turn + 1), entering ? 600 : 2100);
  })(0);
  sound.play('fanfare');
  clock.later(() => sound.say(invited ? 'Hooray! New stars for you!' : 'Hooray! Great counting!'), 1900);

  return { resize: layout, state: () => ({ phase: 'end', level, mode: activity, round: VISIT_LENGTH }) };
}
