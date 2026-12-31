import { BAKE_LINES, BAKE_MODE_NAMES, bakeStarLine } from '../../../../shared/bakeLines.js';
import { chooseLevel, invitedLevel } from '../../../../shared/levels.js';
import { MAX_LEVEL, MODES_BY_LEVEL } from '../../game/facts.js';
import { bearFigure, gearButton, homeButton, scenery, starRow, topBar } from '../../ui/chrome.js';
import { button, el, image, setRect } from '../../ui/dom.js';
import { bounce } from '../../ui/motion.js';
import { mapLayout } from '../layout.js';
import { starsOf } from '../save.js';

const SAY_AFTER = 300;

export function renderMapScreen(root, ctx, { greet = false } = {}) {
  const { save, sound, clock } = ctx;
  const screen = el('div', 'screen map');
  const cards = el('div', 'layer');
  const badges = el('div', 'layer');
  const bear = bearFigure('is-waving map-bear');
  screen.append(scenery(), bear, cards, badges, topBar(ctx, { buttons: [homeButton(() => ctx.tapTo('title')), gearButton(ctx)] }));
  root.appendChild(screen);
  let dropSay = () => {};

  function sayLater(line, ms = SAY_AFTER) {
    dropSay();
    dropSay = clock.later(() => sound.say(line), ms);
  }

  const badgeButtons = Array.from({ length: MAX_LEVEL }, (_, i) => {
    const level = i + 1;
    const badge = button({
      className: 'level-badge',
      label: bakeStarLine(level).slice(0, -1),
      id: `stars-${level}`,
      onPress() {
        save.levels = chooseLevel(save.levels, level);
        ctx.store();
        sound.play('tap');
        sayLater(bakeStarLine(level), 120);
        show();
        bounce(badge.firstElementChild);
      },
    });
    const face = el('span', 'face');
    face.append(image(`badge-stars-${level}`), image('sparkle', 'badge-sparkle'));
    badge.append(face);
    badges.append(badge);
    return badge;
  });

  function show() {
    const { current } = save.levels;
    const invited = invitedLevel(save.levels, MAX_LEVEL);
    badgeButtons.forEach((badge, i) => {
      badge.classList.toggle('is-current', i + 1 === current);
      badge.classList.toggle('is-invited', i + 1 === invited);
      badge.setAttribute('aria-pressed', String(i + 1 === current));
    });
    cards.replaceChildren(...MODES_BY_LEVEL[current].map((mode) => {
      const card = button({
        className: 'map-card',
        role: 'card',
        id: `card-${mode}`,
        label: BAKE_MODE_NAMES[mode].slice(0, -1),
        onPress() {
          sound.play('hop');
          ctx.go('play', { level: current, mode, named: true });
        },
      });
      card.append(image(`card-${mode}`), starRow(starsOf(save, current, mode)));
      return card;
    }));
    resize();
  }

  function resize() {
    const plan = mapLayout(screen.clientWidth, screen.clientHeight, cards.children.length);
    screen.dataset.kind = plan.kind;
    screen.style.setProperty('--strip', `${plan.strip}px`);
    badgeButtons.forEach((badge, i) => setRect(badge, plan.badges[i]));
    [...cards.children].forEach((card, i) => setRect(card, plan.cards[i]));
    bear.hidden = !plan.bear;
    if (plan.bear) setRect(bear, plan.bear);
  }

  show();
  const line = invitedLevel(save.levels, MAX_LEVEL) ? BAKE_LINES.invited : BAKE_LINES.map;
  if (greet) {
    // The first tap allows sound, so the game says its name here, not on the title.
    dropSay = clock.later(() => {
      sound.say(BAKE_LINES.title);
      sound.say(line, { queue: true });
    }, SAY_AFTER);
  } else sayLater(line);
  return { resize, state: () => ({ level: save.levels.current }) };
}
