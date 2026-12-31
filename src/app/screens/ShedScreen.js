import { COLLECTIBLES } from '../../game/collectibles.js';
import { gamesButton, iconButton, muteButton } from '../../ui/buttons.js';
import { h, mark } from '../../ui/dom.js';
import { renderPrize } from '../../ui/prize.js';
import { onActivate } from '../input/pointer.js';

/** Everything won so far; the rest waits as a shadow. */
export function renderShedScreen(screen, ctx) {
  const owned = new Set(ctx.save.collection.unlockedIds);
  const shelf = h(
    'div',
    'shelf',
    ...COLLECTIBLES.map((item) => {
      const has = owned.has(item.id);
      const slot = h('button', `slot${has ? '' : ' is-waiting'}`, renderPrize(item));
      mark(slot, 'chrome', `prize-${item.id}`);
      slot.type = 'button';
      slot.disabled = !has;
      slot.setAttribute('aria-label', has ? item.id.replace('-', ' ') : 'Not yet');
      onActivate(slot, () => {
        ctx.sound.play(item.art.startsWith('animal') ? 'hop' : 'toot');
        slot.classList.remove('is-hopping');
        void slot.offsetWidth;
        slot.classList.add('is-hopping');
      });
      return slot;
    }),
  );
  screen.append(
    h(
      'div',
      'chrome',
      muteButton(ctx),
      h('span', 'spacer'),
      gamesButton(),
      iconButton({ icon: 'home', label: 'Home', id: 'home', onTap: () => ctx.show('title') }),
    ),
    shelf,
  );
}
