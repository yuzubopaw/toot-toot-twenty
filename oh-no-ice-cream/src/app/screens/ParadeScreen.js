import { chromeButton, muteButton } from '../../ui/buttons.js';
import { el, picture, place } from '../../ui/dom.js';
import { HOUSE, PLAY, STAR, STAR_EMPTY } from '../../ui/icons.js';
import { onActivate } from '../input/pointer.js';
import { paradeLayout } from '../layout.js';

const STAY_MS = 7000;

/** The end of a visit: everyone has ice cream, and the card earns a star. */
export function renderParadeScreen(root, ctx, { mode, people }) {
  const back = () => ctx.go('map');
  const earned = ctx.save.progress.modeStars[ctx.save.levels.current][mode];
  const stars = el('parade-stars');
  stars.innerHTML = [1, 2, 3].map((n) => (n <= earned ? STAR : STAR_EMPTY)).join('');
  stars.children[earned - 1].classList.add('is-new');
  const crowd = people.map(({ customer, flavour }) => el('parade-person', {
    kids: [
      picture(`customer-${customer}-happy`),
      el('served-cone', { kids: [picture('cone', 'served-base'), picture(`scoop-${flavour}`, 'served-scoop')] }),
    ],
  }));
  crowd.push(el('parade-person is-gull', { kids: [picture('seagull-catch')] }));
  const next = el('next-btn', { tag: 'button', label: 'Play again' });
  next.innerHTML = PLAY;
  const home = chromeButton(HOUSE, 'Home', back);
  const mute = muteButton(ctx);
  const confetti = el('confetti', { kids: Array.from({ length: 6 }, () => picture('sprinkles')) });
  onActivate(next, back);
  root.append(confetti, stars, ...crowd, next, home, mute);
  ctx.sound.play('fanfare');
  ctx.later(() => ctx.sound.say('Hooray! Ice cream for everyone!'), 1500);
  ctx.later(back, STAY_MS);

  return {
    resize() {
      const { w, h } = ctx.size();
      const layout = paradeLayout(w, h);
      place(home, layout.home);
      place(mute, layout.mute);
      place(stars, layout.stars);
      place(next, layout.next);
      crowd.forEach((person, i) => place(person, layout.people[i]));
    },
  };
}
