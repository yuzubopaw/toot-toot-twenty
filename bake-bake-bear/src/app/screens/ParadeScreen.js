import { BAKE_LINES } from '../../../../shared/bakeLines.js';
import { bearFigure, homeButton, scenery, topBar } from '../../ui/chrome.js';
import { button, el, image } from '../../ui/dom.js';
import { createFx } from '../../ui/fx.js';
import { ICONS } from '../../ui/icons.js';
import { dropIn } from '../../ui/motion.js';
import { screenKind } from '../layout.js';
import { VISIT_LENGTH } from '../../game/problems.js';

const SAY_AFTER = 1100;

/** The end of a visit: five cupcakes, one for every round, and the stars. */
export function renderParadeScreen(root, ctx, { level, mode, stars = 3, invited = false }) {
  const { sound, clock } = ctx;
  const screen = el('div', 'screen parade');
  const scene = el('div', 'parade-scene');
  const party = el('div', 'parade-party');
  const won = el('div', 'parade-stars', ICONS.star.repeat(stars) + ICONS.noStar.repeat(3 - stars));
  won.setAttribute('role', 'img');
  won.setAttribute('aria-label', `${stars} of 3 stars`);
  const cakes = el('div', 'parade-cakes');
  cakes.append(...Array.from({ length: VISIT_LENGTH }, (_, i) => image(i % 2 ? 'cupcake-gold' : 'cupcake-berry')));
  party.append(won, cakes);
  scene.append(bearFigure('is-cheering is-dancing'), party);

  const actions = el('div', 'parade-actions');
  const face = (icon) => `<span class="face">${icon}</span>`;
  const again = button({
    className: 'big-btn is-go',
    label: 'Play again',
    id: 'again',
    html: face(ICONS.again),
    onPress() {
      sound.play('hop');
      ctx.go('play', { level, mode });
    },
  });
  const map = button({ className: 'big-btn', label: 'More baking', id: 'map', html: face(ICONS.map), onPress: () => ctx.tapTo('map') });
  if (invited) map.firstElementChild.append(image('sparkle', 'badge-sparkle'));
  actions.append(again, map);

  const sparks = el('div', 'fx');
  screen.append(scenery(), scene, actions, topBar(ctx, { buttons: [homeButton(() => ctx.tapTo('map'))] }), sparks);
  root.appendChild(screen);
  const resize = () => { screen.dataset.kind = screenKind(screen.clientWidth, screen.clientHeight); };
  resize();

  const fx = createFx(sparks);
  [...won.children].forEach((star, i) => dropIn(star, 200 + i * 220));
  [...cakes.children].forEach((cake, i) => dropIn(cake, 700 + i * 120));
  (function confetti(turn) {
    fx.shower(screen.clientWidth, screen.clientHeight);
    if (turn < 3) clock.later(() => confetti(turn + 1), 2200);
  })(0);
  sound.play('fanfare');
  clock.later(() => sound.say(invited ? BAKE_LINES.paradeInvited : BAKE_LINES.parade), SAY_AFTER);
  return { resize, state: () => ({ phase: 'end', level, mode, round: VISIT_LENGTH, stars }) };
}
