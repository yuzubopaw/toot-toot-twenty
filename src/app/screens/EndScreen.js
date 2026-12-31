import { chooseLevel, invitedLevel } from '../../../shared/levels.js';
import { latestPrize } from '../../game/collectibles.js';
import { speakMs, starLine } from '../../game/lines.js';
import { starsFor } from '../../game/session.js';
import { MAX_LEVEL } from '../../game/stations.js';
import { ANIMALS, STOPS } from '../../game/visit.js';
import { gamesButton, iconButton, muteButton } from '../../ui/buttons.js';
import { celebrate } from '../../ui/Celebrate.js';
import { art, h, mark, setVars } from '../../ui/dom.js';
import { createJourney } from '../../ui/Journey.js';
import { renderPrize } from '../../ui/prize.js';
import { onActivate } from '../input/pointer.js';
import { createTimers } from '../timers.js';

/** The words come after the fanfare. */
const SAY_AT = 2100;

/** The train is home: stars, a new prize for the shed, then play again or choose another station. */
export function renderEndScreen(screen, ctx, { level, station, tries, prize = latestPrize(ctx.save.collection) }) {
  const timers = createTimers();
  const { sound } = ctx;
  const stars = starsFor(tries);
  const invited = invitedLevel(ctx.save.levels, MAX_LEVEL);

  const starRow = h('div', 'end-stars');
  starRow.setAttribute('role', 'img');
  starRow.setAttribute('aria-label', `${stars} of 3 stars`);
  for (let i = 0; i < 3; i += 1) {
    const star = art('fx-star', i < stars ? 'end-star' : 'end-star is-off');
    setVars(star, { '--wait': `${300 + i * 260}ms` });
    starRow.append(star);
  }

  const again = iconButton({
    icon: 'again',
    label: 'Play again',
    id: 'again',
    className: 'big-btn is-green',
    onTap: () => ctx.show('trip', { level, station }),
  });
  const map = mark(h('button', 'big-btn is-cream', art('station')), 'chrome', 'map');
  map.type = 'button';
  map.setAttribute('aria-label', 'Stations');
  onActivate(map, () => ctx.show('map'));
  const actions = h('div', 'end-actions', again, map);

  if (invited) {
    const badge = h('button', 'big-btn is-invite', art(`badge-stars-${invited}`), art('fx-sparkle', 'badge-sparkle'));
    mark(badge, 'chrome', `stars-${invited}`);
    badge.type = 'button';
    badge.setAttribute('aria-label', `New: ${starLine(invited)}`);
    onActivate(badge, () => {
      ctx.save.levels = chooseLevel(ctx.save.levels, invited);
      ctx.persist();
      ctx.show('map');
    });
    actions.append(badge);
  }

  const journey = createJourney({ stops: STOPS, progress: STOPS });
  ANIMALS.slice(-STOPS).forEach(journey.addRider);
  screen.append(
    h(
      'div',
      'chrome',
      muteButton(ctx),
      h('span', 'spacer'),
      gamesButton(),
      iconButton({ icon: 'home', label: 'Home', id: 'home', onTap: () => ctx.show('title') }),
    ),
    h('div', 'end-main', h('div', 'end-win', starRow, h('div', 'end-prize', renderPrize(prize))), actions),
    journey.el,
  );

  sound.play('fanfare');
  celebrate(screen, { big: true, reduced: ctx.reduceMotion(), later: timers.later });
  const say = (line) => {
    sound.say(line);
    return speakMs(line);
  };
  timers.later(SAY_AT, () => {
    timers.later(say(`Hooray! Sunny Station!${invited ? ' New stars!' : ''}`), () => sound.play('toot'));
  });
  return { stop: timers.stop, state: () => ({ level, mode: station, round: STOPS, stars }) };
}
