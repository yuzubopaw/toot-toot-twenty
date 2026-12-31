import { AGE_BY_LEVEL, chooseLevel } from '../../../shared/levels.js';
import { MAX_LEVEL } from '../../game/stations.js';
import { gamesButton, iconButton, showMuted } from '../../ui/buttons.js';
import { art, h } from '../../ui/dom.js';
import { onActivate } from '../input/pointer.js';
import { resetAll } from '../storage/save.js';
import { createTimers } from '../timers.js';

export const HOLD_MS = 3000;
const SUMS_TO = { 1: 5, 2: 10, 3: 20, 4: 100, 5: 500 };
const MOTION = {
  auto: { next: 'on', text: 'Movement: same as this device' },
  on: { next: 'off', text: 'Movement: calm' },
  off: { next: 'auto', text: 'Movement: full' },
};

function row(className, onTap, ...children) {
  const btn = h('button', `setting ${className}`, ...children);
  btn.type = 'button';
  onActivate(btn, onTap);
  return btn;
}

/** For grown-ups. Levels with ages and the reset are behind a three-second hold. */
export function renderSettingsScreen(screen, ctx, { back = 'title' }) {
  const timers = createTimers();
  const { settings } = ctx.save;
  const panel = h('div', 'settings-panel');

  function drawBasics() {
    const speaker = h('span', 'setting-icon');
    showMuted(speaker, ctx.isMuted());
    speaker.removeAttribute('aria-label');
    panel.replaceChildren(
      row('', () => {
        ctx.toggleMute();
        drawBasics();
      }, speaker, h('span', '', ctx.isMuted() ? 'Sound: off' : 'Sound: on')),
      row('', () => {
        settings.voice = !settings.voice;
        ctx.persist();
        if (!settings.voice) ctx.sound.stopVoice();
        drawBasics();
      }, h('span', '', settings.voice ? 'Voice: on' : 'Voice: off')),
      row('', () => {
        settings.motion = (MOTION[settings.motion] || MOTION.auto).next;
        ctx.persist();
        ctx.applyMotion();
        drawBasics();
      }, h('span', '', (MOTION[settings.motion] || MOTION.auto).text)),
      holdButton(),
    );
  }

  function holdButton() {
    const btn = h('button', 'hold', h('span', 'hold-ring'), h('span', 'hold-text', 'Grown-ups: hold for 3 seconds'));
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Grown-ups: hold for 3 seconds');
    const release = () => {
      btn.classList.remove('is-holding');
      timers.clearAll();
    };
    btn.addEventListener('pointerdown', () => {
      btn.classList.add('is-holding');
      timers.later(HOLD_MS, drawGrownUps);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(type, release);
    btn.addEventListener('contextmenu', (event) => event.preventDefault());
    return btn;
  }

  function drawGrownUps() {
    const { current } = ctx.save.levels;
    const levels = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((level) => {
      const btn = row(
        `is-level${level === current ? ' is-chosen' : ''}`,
        () => {
          ctx.save.levels = chooseLevel(ctx.save.levels, level);
          ctx.persist();
          drawGrownUps();
        },
        art(`badge-stars-${level}`),
        h('span', '', `Age ${AGE_BY_LEVEL[level]}: sums to ${SUMS_TO[level]}`),
      );
      btn.dataset.level = String(level);
      return btn;
    });
    let sure = false;
    const words = h('span', '', 'Start again from the beginning');
    const reset = row('is-reset', () => {
      if (!sure) {
        sure = true;
        words.textContent = 'Tap again to erase all prizes and stars';
        return;
      }
      resetAll(ctx.save);
      ctx.persist();
      drawGrownUps();
    }, words);
    panel.replaceChildren(...levels, reset);
  }

  drawBasics();
  // The panel comes first for keyboards; the round buttons are drawn above it.
  screen.append(
    panel,
    h(
      'div',
      'chrome',
      h('span', 'spacer'),
      gamesButton(),
      iconButton({ icon: 'done', label: 'Done', id: 'done', onTap: () => ctx.show(back) }),
    ),
  );
  return { stop: timers.stop };
}
