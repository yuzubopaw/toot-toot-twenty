import { AGE_BY_LEVEL, chooseLevel } from '../../../../shared/levels.js';
import { MAX_LEVEL, MAX_NUMBER } from '../../game/problems.js';
import { levelBadge, muteButton, scenery } from '../../ui/chrome.js';
import { button, el } from '../../ui/dom.js';
import { ICONS } from '../../ui/icons.js';
import { onHold } from '../input/pointer.js';
import { persist, resetProgress } from '../storage/save.js';

const HOLD_MS = 2000;
const MOTIONS = [['auto', 'Same as device'], ['full', 'Full'], ['reduce', 'Calm']];

/** For grown-ups: the only screen with words to read. */
export function renderSettingsScreen(root, ctx) {
  const { save } = ctx;
  const screen = el('div', 'screen settings');
  const chrome = el('div', 'chrome');
  chrome.append(muteButton(ctx), el('h2', 'settings-title', 'For grown-ups'), button('chrome-btn', 'Close', ICONS.close, () => ctx.closeSettings()));
  const list = el('div', 'settings-list');
  screen.append(scenery(), chrome, list);
  root.appendChild(screen);

  const row = (title, ...controls) => {
    const box = el('section', 'settings-row');
    const group = el('div', 'settings-controls');
    group.append(...controls);
    box.append(el('h3', '', title), group);
    return box;
  };

  function change(update) {
    update();
    persist(save);
    ctx.applyMotion();
    show();
  }

  function option(text, on, update) {
    const btn = button('option', text, '', () => change(update));
    btn.textContent = text;
    btn.classList.toggle('is-current', on);
    btn.setAttribute('aria-pressed', String(on));
    return btn;
  }

  function show() {
    const { settings, levels } = save;
    const levelButtons = Array.from({ length: MAX_LEVEL }, (_, i) => {
      const level = i + 1;
      const btn = levelBadge(level, level === levels.current ? 'is-current' : '', () => change(() => {
        save.levels = chooseLevel(save.levels, level);
      }));
      const wrap = el('div', 'settings-level');
      wrap.append(btn, el('span', '', `About age ${AGE_BY_LEVEL[level]}<br>to ${MAX_NUMBER[level]}`));
      return wrap;
    });
    const reset = button('option is-reset', 'Hold to start over', '', () => {});
    reset.textContent = 'Hold 2 seconds to start over';
    onHold(reset, HOLD_MS, askReset);
    list.replaceChildren(
      row('Level', ...levelButtons),
      row('Voice', option('On', settings.voice, () => { settings.voice = true; }), option('Off', !settings.voice, () => { settings.voice = false; })),
      row('Movement', ...MOTIONS.map(([id, text]) => option(text, settings.motion === id, () => { settings.motion = id; }))),
      row('Progress', reset),
    );
  }

  function askReset() {
    screen.inert = true;
    const overlay = el('div', 'overlay');
    const card = el('div', 'dialog is-words');
    const close = () => {
      overlay.remove();
      screen.inert = false;
    };
    const keep = button('option', 'Keep it', '', close);
    keep.textContent = 'Keep it';
    const clear = button('option is-reset', 'Start over', '', () => {
      close();
      change(() => resetProgress(save));
    });
    clear.textContent = 'Start over';
    const choices = el('div', 'settings-controls');
    choices.append(keep, clear);
    card.append(el('p', '', 'Forget the level and everything practised?'), choices);
    overlay.appendChild(card);
    root.appendChild(overlay);
  }

  show();
  return {};
}
