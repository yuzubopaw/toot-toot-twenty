import { chooseLevel, invitedLevel } from '../../../../shared/levels.js';
import { MAX_LEVEL, MODE_INFO, MODES_BY_LEVEL } from '../../game/modes.js';
import { chromeButton, gamesButton, muteButton } from '../../ui/buttons.js';
import { el, mark, picture, place, replay } from '../../ui/dom.js';
import { HOUSE, STAR, STAR_EMPTY } from '../../ui/icons.js';
import { onActivate } from '../input/pointer.js';
import { mapLayout } from '../layout.js';

/** The boardwalk: star badges choose the level, picture cards start a visit. */
export function renderMapScreen(root, ctx) {
  const home = chromeButton(HOUSE, 'Home', 'home', () => ctx.go('title'));
  const games = gamesButton();
  const mute = muteButton(ctx);
  const badges = Array.from({ length: MAX_LEVEL }, (_, i) => levelBadge(i + 1));
  let cards = [];
  root.append(...[home, games, mute, ...badges].filter(Boolean));

  function levelBadge(level) {
    const btn = el('badge', { tag: 'button', label: `Level ${level}`, kids: [picture(`badge-level-${level}`), picture('sparkles', 'badge-sparkle')] });
    mark(btn, 'chrome', `stars-${level}`);
    btn.dataset.level = String(level);
    onActivate(btn, () => {
      ctx.save.levels = chooseLevel(ctx.save.levels, level);
      ctx.store();
      ctx.sound.play('sparkle');
      show();
      cards.forEach((card) => replay(card, 'is-arriving'));
    });
    return btn;
  }

  function modeCard(mode, level) {
    const btn = el('card', { tag: 'button', label: MODE_INFO[mode].name, kids: [picture(`card-${MODE_INFO[mode].card}`)] });
    mark(btn, 'card', `card-${mode}`);
    btn.dataset.mode = mode;
    const earned = ctx.save.progress.modeStars[level][mode] || 0;
    const stamps = el('stamps');
    stamps.innerHTML = [1, 2, 3].map((n) => (n <= earned ? STAR : STAR_EMPTY)).join('');
    btn.append(stamps);
    onActivate(btn, () => {
      ctx.sound.play('hop');
      ctx.go('play', { mode });
    });
    return btn;
  }

  function show() {
    const { current } = ctx.save.levels;
    const invited = invitedLevel(ctx.save.levels, MAX_LEVEL);
    badges.forEach((badge, i) => {
      badge.classList.toggle('is-current', i + 1 === current);
      badge.classList.toggle('is-invited', i + 1 === invited);
      badge.setAttribute('aria-pressed', String(i + 1 === current));
    });
    cards.forEach((card) => card.remove());
    cards = MODES_BY_LEVEL[current].map((mode) => modeCard(mode, current));
    root.append(...cards);
    resize();
  }

  function resize() {
    const { w, h } = ctx.size();
    const layout = mapLayout(w, h, cards.length);
    place(home, layout.home);
    place(games, layout.games);
    place(mute, layout.mute);
    badges.forEach((badge, i) => place(badge, layout.badges[i]));
    cards.forEach((card, i) => {
      place(card, layout.cards[i]);
      card.classList.toggle('is-side', layout.side);
    });
  }

  show();
  ctx.speak(invitedLevel(ctx.save.levels, MAX_LEVEL) ? 'Ooh! Try the sparkly one!' : 'What shall we play?');
  return { resize };
}
