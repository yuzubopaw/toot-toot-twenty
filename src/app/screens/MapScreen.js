import { chooseLevel, invitedLevel } from '../../../shared/levels.js';
import { starLine } from '../../game/lines.js';
import { MAX_LEVEL, stationsFor } from '../../game/stations.js';
import { STOPS } from '../../game/visit.js';
import { gamesButton, iconButton, muteButton } from '../../ui/buttons.js';
import { art, h } from '../../ui/dom.js';
import { createJourney } from '../../ui/Journey.js';
import { bundleParentHref } from '../gate.js';
import { onActivate } from '../input/pointer.js';
import { createTimers } from '../timers.js';

/** Stars choose how hard, cards choose the game. Nothing is locked. */
export function renderMapScreen(screen, ctx) {
  const timers = createTimers();
  const badges = h('div', 'badges');
  const cards = h('div', 'cards');

  function sayLater(text) {
    timers.clearAll();
    timers.later(350, () => ctx.sound.say(text));
  }

  function drawBadges() {
    const { current } = ctx.save.levels;
    const invited = invitedLevel(ctx.save.levels, MAX_LEVEL);
    badges.replaceChildren(
      ...Array.from({ length: MAX_LEVEL }, (_, i) => {
        const level = i + 1;
        const btn = h('button', 'badge', art(`badge-stars-${level}`), level === invited && art('fx-sparkle', 'badge-sparkle'));
        btn.type = 'button';
        btn.dataset.level = String(level);
        btn.classList.toggle('is-chosen', level === current);
        btn.classList.toggle('is-invited', level === invited);
        btn.setAttribute('aria-label', starLine(level));
        btn.setAttribute('aria-pressed', String(level === current));
        onActivate(btn, () => {
          ctx.save.levels = chooseLevel(ctx.save.levels, level);
          ctx.persist();
          ctx.sound.play('sparkle');
          sayLater(starLine(level));
          drawBadges();
          drawCards();
        });
        return btn;
      }),
    );
  }

  function drawCards() {
    const level = ctx.save.levels.current;
    const stations = stationsFor(level);
    cards.dataset.count = String(stations.length);
    cards.replaceChildren(
      ...stations.map((station) => {
        const btn = h('button', 'card', art(station.art.replace('.webp', ''), 'card-art'), h('span', 'card-sums', ...station.examples.map((sum) => h('span', 'card-sum', sum))));
        btn.type = 'button';
        btn.dataset.station = station.id;
        btn.setAttribute('aria-label', station.say);
        onActivate(btn, () => {
          ctx.sound.play('toot');
          ctx.show('trip', { level, station: station.id });
        });
        return btn;
      }),
    );
  }

  const chrome = h(
    'div',
    'chrome',
    muteButton(ctx),
    h('span', 'spacer'),
    gamesButton(bundleParentHref(location.pathname)),
    iconButton({ icon: 'home', label: 'Home', onTap: () => ctx.show('title') }),
    iconButton({ icon: 'gear', label: 'Settings', onTap: () => ctx.show('settings', { back: 'map' }) }),
  );

  drawBadges();
  drawCards();
  screen.append(chrome, badges, cards, createJourney({ stops: STOPS }).el);
  sayLater(invitedLevel(ctx.save.levels, MAX_LEVEL) ? 'New stars! All aboard!' : 'All aboard!');
  return () => timers.stop();
}
