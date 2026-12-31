import { chooseLevel, invitedLevel } from '../../../../shared/levels.js';
import { ACTIVITY_NAMES, LEVEL_LINES } from '../../game/lines.js';
import { ACTIVITIES_BY_LEVEL, MAX_LEVEL } from '../../game/problems.js';
import { gamesLink, gearButton, homeButton, levelBadge, muteButton, scenery } from '../../ui/chrome.js';
import { button, el, image, setRect } from '../../ui/dom.js';
import { cardsLayout, layoutMode } from '../layout.js';
import { persist } from '../storage/save.js';

/** Each card's picture, and the part of it that must always be seen. */
const ART = {
  howMany: { file: 'card-how-many', show: { x: 282, y: 202, w: 392, h: 264 } },
  countOut: { file: 'card-hop-to', show: { x: 274, y: 184, w: 450, h: 284 } },
  next: { file: 'card-what-next', show: { x: 268, y: 222, w: 420, h: 244 } },
  tenFrames: { file: 'card-ten-frames', show: { x: 262, y: 202, w: 434, h: 280 } },
  order: { file: 'card-order', show: { x: 278, y: 206, w: 412, h: 262 } },
  compare: { file: 'card-compare', show: { x: 266, y: 210, w: 428, h: 256 } },
};
const EDGE = 14;

export function renderMapScreen(root, ctx) {
  const { save, sound } = ctx;
  const screen = el('div', 'screen map');
  const chrome = el('div', 'chrome');
  const levels = el('div', 'levels');
  const end = el('div', 'chrome-end');
  const games = gamesLink();
  if (games) end.appendChild(games);
  end.append(homeButton(() => ctx.go('title')), gearButton(ctx));
  chrome.append(muteButton(ctx), levels, end);
  const grid = el('div', 'map-grid');
  screen.append(scenery(), chrome, grid);
  root.appendChild(screen);

  const badges = Array.from({ length: MAX_LEVEL }, (_, i) => {
    const level = i + 1;
    const badge = levelBadge(level, '', () => {
      save.levels = chooseLevel(save.levels, level);
      persist(save);
      sound.play('tap');
      sound.say(LEVEL_LINES[level]);
      show();
    });
    badge.appendChild(image('sparkle', 'badge-sparkle'));
    levels.appendChild(badge);
    return badge;
  });

  /** The activity played least bobs gently, so a child has a place to start. */
  function suggestion(activities) {
    const visits = (a) => save.progress.visits[a] || 0;
    return activities.reduce((best, a) => (visits(a) < visits(best) ? a : best));
  }

  function show() {
    const { current } = save.levels;
    const invited = invitedLevel(save.levels, MAX_LEVEL);
    badges.forEach((badge, i) => {
      badge.classList.toggle('is-current', i + 1 === current);
      badge.classList.toggle('is-invited', i + 1 === invited);
      badge.setAttribute('aria-pressed', String(i + 1 === current));
    });
    const activities = ACTIVITIES_BY_LEVEL[current];
    const next = suggestion(activities);
    grid.replaceChildren(...activities.map((activity) => {
      const card = button('map-card', ACTIVITY_NAMES[activity], '', () => {
        sound.play('hop');
        ctx.go('play', { activity, level: current });
      });
      card.dataset.activity = activity;
      card.classList.toggle('is-next', activity === next);
      card.appendChild(image(ART[activity].file));
      return card;
    }));
    layout();
  }

  function layout() {
    screen.dataset.mode = layoutMode(screen.clientWidth, screen.clientHeight);
    const cards = [...grid.children];
    const shows = cards.map((card) => ART[card.dataset.activity].show);
    const { cols, gap, w, h, pictures } = cardsLayout(shows, grid.clientWidth - 2 * EDGE, grid.clientHeight - 2 * EDGE);
    grid.style.gap = `${gap}px`;
    grid.style.setProperty('--row', `${cols * w + (cols - 1) * gap + 1}px`);
    cards.forEach((card, i) => {
      card.style.width = `${w}px`;
      card.style.height = `${h}px`;
      setRect(card.firstElementChild, pictures[i]);
    });
  }

  show();
  return { resize: layout, destroy: sound.stopVoice };
}
