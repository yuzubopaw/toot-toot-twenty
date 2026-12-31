import { chooseLevel } from '../../shared/levels.js';
import { createSound } from '../../shared/sound.js';
import { COLLECTIBLES, latestPrize } from '../game/collectibles.js';
import { STOPS } from '../game/visit.js';
import { createScenery } from '../ui/Scenery.js';
import { showMuted } from '../ui/buttons.js';
import { h } from '../ui/dom.js';
import { holdTaps } from './input/pointer.js';
import { computeLayout, viewportSize } from './layoutMode.js';
import { SAVE_KEY, load, openStorage, persist } from './storage/save.js';
import { renderEndScreen } from './screens/EndScreen.js';
import { renderMapScreen } from './screens/MapScreen.js';
import { renderSettingsScreen } from './screens/SettingsScreen.js';
import { renderShedScreen } from './screens/ShedScreen.js';
import { renderTitleScreen } from './screens/TitleScreen.js';
import { renderTripScreen } from './screens/TripScreen.js';
import { readParams, startAt } from './startAt.js';
import { fastForward } from './timers.js';

/** Each screen may return `stop()`, for what must end when the child leaves it, and `state()` for the test bridge. */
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

export function boot(appEl, search = location.search) {
  const params = readParams(search);
  const storage = openStorage(params.save);
  const save = load(storage);
  // `?mute=1` and `?motion=0` hold for this page only; they are never saved.
  let muted = params.mute || save.settings.muted;
  const sound = createSound({ getSettings: () => ({ muted, voice: save.settings.voice }) });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const holder = h('div', 'screen-holder');
  let current = null;
  let currentName = '';
  let visits = 0;

  const ctx = {
    save,
    sound,
    show,
    persist: () => persist(save, storage),
    isMuted: () => muted,
    toggleMute,
    reduceMotion,
    applyMotion,
    nextSeed,
  };

  function reduceMotion() {
    return !params.motion || save.settings.motion === 'on' || (save.settings.motion !== 'off' && calm.matches);
  }

  function applyMotion() {
    root.classList.toggle('reduce-motion', reduceMotion());
  }

  function toggleMute() {
    muted = !muted;
    save.settings.muted = muted;
    ctx.persist();
    sound.setMuted();
    holder.querySelectorAll('[data-mute]').forEach((btn) => showMuted(btn, muted));
    sound.play('tap');
  }

  /** Every visit has its own seed; with `?seed=` they are always the same ones. */
  function nextSeed() {
    visits += 1;
    return params.seed === null ? Date.now() : params.seed + (visits - 1) * 7919;
  }

  function show(name, options = {}) {
    current?.stop?.();
    sound.stopVoice();
    if (currentName) holdTaps(NEW_SCREEN_HOLD_MS);
    const screen = h('div', `screen ${name}-screen`);
    holder.replaceChildren(screen);
    currentName = name;
    current = SCREENS[name](screen, ctx, options) || {};
  }

  /** Start at the place the address asks for: the title, unless a test says otherwise. */
  function begin(from) {
    const place = startAt(from, save.levels.current);
    if (place.level !== save.levels.current) save.levels = chooseLevel(save.levels, place.level);
    // A visit nobody played earns nothing, so its prize is only shown.
    const played = place.screen === 'end' && { tries: Array(STOPS).fill(1), prize: latestPrize(save.collection) || COLLECTIBLES[0] };
    show(place.screen, { ...place, ...played });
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
  begin(params);

  return {
    state: () => ({
      screen: `toot_${currentName === 'trip' ? 'play' : currentName}`,
      phase: currentName === 'end' ? 'end' : 'acting',
      level: save.levels.current,
      mode: null,
      seed: params.seed,
      saveKey: SAVE_KEY,
      ...current.state?.(),
    }),
    fastForward(ms) {
      for (const motion of document.getAnimations()) {
        if (motion.playState === 'running') motion.currentTime = Number(motion.currentTime || 0) + ms;
      }
      fastForward(ms);
    },
    jump(checkpoint) {
      const asked = readParams(`?state=${globalThis.encodeURIComponent(checkpoint)}`);
      visits = 0;
      begin({ state: asked.state, level: asked.level ?? params.level, mode: asked.mode ?? params.mode });
      return true;
    },
  };
}
