import { createSound } from '../../../shared/sound.js';
import { applyMute } from '../ui/chrome.js';
import { el } from '../ui/dom.js';
import { setReducedMotion } from '../ui/motion.js';
import { renderMapScreen } from './screens/MapScreen.js';
import { renderParadeScreen } from './screens/ParadeScreen.js';
import { renderPlayScreen } from './screens/PlayScreen.js';
import { renderSettingsScreen } from './screens/SettingsScreen.js';
import { renderTitleScreen } from './screens/TitleScreen.js';
import { load, persist } from './storage/save.js';

/** Each screen fills `root` and may return `resize` and `destroy`. */
const SCREENS = {
  title: renderTitleScreen,
  map: renderMapScreen,
  play: renderPlayScreen,
  parade: renderParadeScreen,
  settings: renderSettingsScreen,
};

export function boot(app) {
  const save = load();
  const sound = createSound({ getSettings: () => save.settings });
  const systemReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let screen = {};
  let name = '';
  let behindSettings = 'title';

  const ctx = {
    save,
    sound,
    go(next, params = {}) {
      sound.unlock();
      if (next === 'settings') behindSettings = name;
      show(next, params);
    },
    closeSettings: () => show(behindSettings),
    toggleMute() {
      save.settings.muted = !save.settings.muted;
      persist(save);
      sound.setMuted();
      app.querySelectorAll('[data-mute]').forEach((btn) => applyMute(btn, save.settings.muted));
      if (!save.settings.muted) sound.play('tap');
    },
    applyMotion() {
      const { motion } = save.settings;
      const reduce = motion === 'reduce' || (motion === 'auto' && systemReduce.matches);
      document.documentElement.classList.toggle('reduce-motion', reduce);
      setReducedMotion(reduce);
    },
  };

  function show(next, params) {
    screen.destroy?.();
    name = next;
    const root = el('div', 'shell');
    app.replaceChildren(root);
    screen = SCREENS[next](root, ctx, params) || {};
  }

  /** Called after every change of the visible size. */
  const resize = () => screen.resize?.();

  systemReduce.addEventListener?.('change', ctx.applyMotion);
  app.addEventListener('pointerdown', () => sound.unlock());
  ctx.applyMotion();
  show('title');
  return { resize };
}
