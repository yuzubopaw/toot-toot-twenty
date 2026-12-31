import { BAKE_LINES } from '../../../../shared/bakeLines.js';
import { AGE_BY_LEVEL } from '../../../../shared/levels.js';
import { scenery, topBar } from '../../ui/chrome.js';
import { button, el, image } from '../../ui/dom.js';
import { ICONS } from '../../ui/icons.js';
import { onHold } from '../pointer.js';
import { screenKind } from '../layout.js';
import { resetProgress } from '../save.js';

const HOLD_MS = 3000;
const NUMBERS = { 1: 'groups of 1 and 2', 2: 'up to 5 × 5', 3: 'up to 50', 4: 'up to 10 × 10' };

export function renderSettingsScreen(root, ctx) {
  const { save, sound, clock } = ctx;
  const { settings } = save;
  const screen = el('div', 'screen settings');
  const panel = el('div', 'panel');
  const close = button({ className: 'chrome-btn', label: 'Close', id: 'close', html: ICONS.close, onPress: ctx.closeSettings });
  screen.append(scenery(), panel, topBar(ctx, { buttons: [close] }));
  root.appendChild(screen);

  /** One picture for on, one for off; the picture is the label. */
  function toggle({ id, label, on, icons, press }) {
    const btn = button({
      className: 'toggle',
      id,
      label,
      html: `<span class="toggle-pic">${icons[0]}</span><span class="switch"><span></span></span><span class="toggle-pic">${icons[1]}</span>`,
      onPress() {
        press();
        ctx.store();
        sync();
      },
    });
    btn.setAttribute('role', 'switch');
    const sync = () => {
      btn.classList.toggle('is-on', on());
      btn.setAttribute('aria-checked', String(on()));
    };
    sync();
    return btn;
  }

  const voice = toggle({
    id: 'voice',
    label: 'Voice',
    icons: [ICONS.noTalk, ICONS.talk],
    on: () => settings.voice,
    press() {
      settings.voice = !settings.voice;
      sound.play('tap');
      if (settings.voice) sound.say(BAKE_LINES.title);
      else sound.stopVoice();
    },
  });
  const motion = toggle({
    id: 'motion',
    label: 'Lively movement',
    icons: [ICONS.calm, ICONS.lively],
    on: () => settings.motion !== 'reduce',
    press() {
      settings.motion = settings.motion === 'reduce' ? 'auto' : 'reduce';
      ctx.applyMotion();
      sound.play('tap');
    },
  });
  const grownUps = el('section', 'grown-ups');
  const hold = button({ className: 'hold-btn', label: 'Grown-ups: hold for 3 seconds', id: 'grown-ups', html: '<span class="hold-fill"></span><b>Grown-ups: hold for 3 seconds</b>' });
  onHold(hold, HOLD_MS, clock, open);
  grownUps.append(hold);
  const toggles = el('div', 'toggles');
  toggles.append(voice, motion);
  panel.append(toggles, grownUps);

  function open() {
    sound.play('sparkle');
    const guide = el('ul', 'guide');
    for (const [level, text] of Object.entries(NUMBERS)) {
      const row = el('li');
      row.append(image(`badge-stars-${level}`), el('span', '', `about age ${AGE_BY_LEVEL[level]}<br><small>${text}</small>`));
      guide.append(row);
    }
    const reset = button({ className: 'text-btn', label: 'Start over', id: 'reset', html: '<b>Start over</b>', onPress: ask });
    const box = el('div', 'reset');
    box.append(reset);
    grownUps.replaceChildren(guide, box);

    function ask() {
      sound.play('tap');
      const keep = button({ className: 'text-btn', label: 'Keep the stars', id: 'reset-no', html: '<b>Keep the stars</b>', onPress: () => done() });
      const clear = button({ className: 'text-btn is-strong', label: 'Forget all stars', id: 'reset-yes', html: '<b>Forget all stars</b>', onPress: () => done(true) });
      box.replaceChildren(keep, clear);
    }

    function done(clear = false) {
      if (clear) {
        resetProgress(save);
        ctx.store();
      }
      sound.play(clear ? 'pop' : 'tap');
      box.replaceChildren(clear ? el('p', '', 'All stars are fresh again.') : reset);
    }
  }

  const resize = () => { screen.dataset.kind = screenKind(screen.clientWidth, screen.clientHeight); };
  resize();
  return { resize };
}
