import { createSound } from '../../../shared/sound.js';
import { el } from '../ui/dom.js';
import { renderScenery } from '../ui/Scenery.js';
import { ignoreTapsBriefly } from './input/pointer.js';
import { createScope } from './scope.js';
import { renderMapScreen } from './screens/MapScreen.js';
import { renderParadeScreen } from './screens/ParadeScreen.js';
import { renderPlayScreen } from './screens/PlayScreen.js';
import { renderSettingsScreen } from './screens/SettingsScreen.js';
import { renderTitleScreen } from './screens/TitleScreen.js';
import { load, persist } from './storage/save.js';

const SCREENS = {
  title: renderTitleScreen,
  map: renderMapScreen,
  play: renderPlayScreen,
  parade: renderParadeScreen,
  settings: renderSettingsScreen,
};
/** Speech waits for the sound effect before it. */
const AFTER_SOUND_MS = 350;

/**
 * A screen is `render(root, ctx, params)`. It may return `resize()`, called when
 * the visible size changes, and `pause()` / `resume()` for a hidden tab.
 */
export function boot(appEl) {
  const save = load();
  const scope = createScope();
  const sound = createSound({ getSettings: () => save.settings });
  const root = el('screen-root');
  const shell = el('shell', { kids: [renderScenery(), root] });
  appEl.replaceChildren(shell);
  let screen = null;

  const ctx = {
    save,
    sound,
    go,
    later: scope.later,
    /** Stops timers and speech; also runs on every change of screen. */
    hush() {
      scope.clear();
      sound.stopVoice();
    },
    speak(text) {
      scope.later(() => sound.say(text), AFTER_SOUND_MS);
    },
    store() {
      persist(save);
    },
    toggleMute() {
      save.settings.muted = !save.settings.muted;
      persist(save);
      sound.setMuted();
    },
    size: () => ({ w: root.clientWidth, h: root.clientHeight }),
    reduceMotion,
    syncMotion,
  };

  function reduceMotion() {
    const { motion } = save.settings;
    if (motion !== 'auto') return motion === 'reduce';
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function syncMotion() {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion());
  }

  function go(name, params = {}) {
    ignoreTapsBriefly();
    ctx.hush();
    syncMotion();
    root.replaceChildren();
    root.dataset.screen = name;
    screen = SCREENS[name](root, ctx, params) || {};
    screen.resize?.();
  }

  function syncSize() {
    const vv = window.visualViewport;
    shell.style.top = `${Math.round(vv?.offsetTop ?? 0)}px`;
    shell.style.left = `${Math.round(vv?.offsetLeft ?? 0)}px`;
    shell.style.width = `${Math.floor(vv?.width ?? window.innerWidth)}px`;
    shell.style.height = `${Math.floor(vv?.height ?? window.innerHeight)}px`;
    screen?.resize?.();
  }

  window.addEventListener('resize', syncSize);
  window.visualViewport?.addEventListener('resize', syncSize);
  window.visualViewport?.addEventListener('scroll', syncSize);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      screen.resume?.();
      return;
    }
    sound.stopVoice();
    screen.pause?.();
  });
  appEl.addEventListener('pointerdown', () => sound.unlock());
  syncSize();
  go('title');
}
