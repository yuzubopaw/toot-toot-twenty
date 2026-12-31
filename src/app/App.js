import { createSound } from '../../shared/sound.js';
import { createScenery } from '../ui/Scenery.js';
import { showMuted } from '../ui/buttons.js';
import { h } from '../ui/dom.js';
import { holdTaps } from './input/pointer.js';
import { computeLayout, viewportSize } from './layoutMode.js';
import { load, persist } from './storage/save.js';
import { renderEndScreen } from './screens/EndScreen.js';
import { renderMapScreen } from './screens/MapScreen.js';
import { renderSettingsScreen } from './screens/SettingsScreen.js';
import { renderShedScreen } from './screens/ShedScreen.js';
import { renderTitleScreen } from './screens/TitleScreen.js';
import { renderTripScreen } from './screens/TripScreen.js';

const SCREENS = {
  title: renderTitleScreen,
  map: renderMapScreen,
  trip: renderTripScreen,
  end: renderEndScreen,
  settings: renderSettingsScreen,
  shed: renderShedScreen,
};
/** A quick double tap must not press the next screen; one tap never can (see pointer.js). */
const NEW_SCREEN_HOLD_MS = 150;

export function boot(appEl) {
  const save = load();
  const sound = createSound({ getSettings: () => save.settings });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const holder = h('div', 'screen-holder');
  let leave = null;

  const ctx = {
    save,
    sound,
    show,
    persist: () => persist(save),
    toggleMute,
    reduceMotion,
    applyMotion,
  };

  function reduceMotion() {
    return save.settings.motion === 'on' || (save.settings.motion !== 'off' && calm.matches);
  }

  function applyMotion() {
    root.classList.toggle('reduce-motion', reduceMotion());
  }

  function toggleMute() {
    save.settings.muted = !save.settings.muted;
    persist(save);
    sound.setMuted();
    holder.querySelectorAll('[data-mute]').forEach((btn) => showMuted(btn, save.settings.muted));
  }

  /** Every screen returns what must stop when the child leaves it. */
  function show(name, params = {}) {
    leave?.();
    sound.stopVoice();
    holdTaps(NEW_SCREEN_HOLD_MS);
    const screen = h('div', `screen ${name}-screen`);
    holder.replaceChildren(screen);
    leave = SCREENS[name](screen, ctx, params);
  }

  function fitWindow() {
    const { width, height, top, left } = viewportSize();
    root.dataset.layout = computeLayout(width, height);
    root.style.setProperty('--app-width', `${width}px`);
    root.style.setProperty('--app-height', `${height}px`);
    root.style.setProperty('--app-top', `${top}px`);
    root.style.setProperty('--app-left', `${left}px`);
  }

  window.addEventListener('resize', fitWindow);
  window.visualViewport?.addEventListener('resize', fitWindow);
  window.visualViewport?.addEventListener('scroll', fitWindow);
  calm.addEventListener('change', applyMotion);
  // iPad allows sound and speech only from a tap.
  for (const type of ['pointerup', 'click']) document.addEventListener(type, () => sound.unlock(), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sound.stopVoice();
  });

  fitWindow();
  applyMotion();
  appEl.replaceChildren(h('div', 'shell', createScenery(), holder));
  show('title');
}
