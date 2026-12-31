import { AGE_BY_LEVEL, chooseLevel } from '../../../../shared/levels.js';
import { MAX_LEVEL } from '../../game/modes.js';
import { chromeButton, gamesButton, muteButton } from '../../ui/buttons.js';
import { el, mark } from '../../ui/dom.js';
import { CLOSE, SUN } from '../../ui/icons.js';
import { onActivate, onHold } from '../input/pointer.js';
import { resetProgress } from '../storage/save.js';

const HOLD_MS = 3000;

/** For grown-ups, behind a three-second hold. */
export function renderSettingsScreen(root, ctx) {
  const { save } = ctx;
  const bar = el('settings-bar', {
    kids: [muteButton(ctx), el('settings-corner', { kids: [gamesButton(), chromeButton(CLOSE, 'Close', 'close', () => ctx.go('title'))] })],
  });
  const body = el('settings-body');
  root.append(el('settings', { kids: [bar, body] }));

  function lockedView() {
    const sun = mark(el('hold-sun', { tag: 'button', label: 'Grown-ups: hold for three seconds' }), 'chrome', 'hold-sun');
    sun.innerHTML = SUN;
    onHold(sun, HOLD_MS, () => body.replaceChildren(...openView()));
    return [sun, el('settings-note', { tag: 'p', text: 'Grown-ups: press and hold the sun for 3 seconds.' })];
  }

  function group(title, options, isOn, choose) {
    const buttons = options.map(([value, text]) => {
      const btn = el('option', { tag: 'button', text });
      onActivate(btn, () => {
        choose(value);
        ctx.store();
        show();
      });
      return [btn, value];
    });
    function show() {
      for (const [btn, value] of buttons) {
        btn.classList.toggle('is-on', isOn(value));
        btn.setAttribute('aria-pressed', String(isOn(value)));
      }
    }
    show();
    return el('settings-group', { kids: [el('settings-title', { tag: 'h2', text: title }), el('settings-options', { kids: buttons.map(([btn]) => btn) })] });
  }

  function openView() {
    const levels = Array.from({ length: MAX_LEVEL }, (_, i) => [i + 1, `${i + 1} (about age ${AGE_BY_LEVEL[i + 1]})`]);
    const reset = el('option is-reset', { tag: 'button', text: 'Hold 3 seconds to erase stars and progress' });
    onHold(reset, HOLD_MS, () => {
      resetProgress(save);
      ctx.store();
      ctx.go('title');
    });
    return [
      group('Level', levels, (l) => save.levels.current === l, (l) => {
        save.levels = chooseLevel(save.levels, l);
      }),
      group('Voice', [[true, 'On'], [false, 'Off']], (on) => save.settings.voice === on, (on) => {
        save.settings.voice = on;
        if (!on) ctx.sound.stopVoice();
      }),
      group('Movement', [['auto', 'Same as device'], ['reduce', 'Calm'], ['full', 'Full']], (m) => save.settings.motion === m, (m) => {
        save.settings.motion = m;
        ctx.syncMotion();
      }),
      el('settings-group', { kids: [reset] }),
    ];
  }

  body.append(...lockedView());
}
