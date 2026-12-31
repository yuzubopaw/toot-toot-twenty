import { chooseLevel } from '../../../shared/levels.js';
import { createSound } from '../../../shared/sound.js';
import { createMulberry32 } from '../../../shared/testBridge.js';
import { applyMute } from '../ui/chrome.js';
import { el } from '../ui/dom.js';
import { setReducedMotion } from '../ui/motion.js';
import { createClock } from './clock.js';
import { SAVE_KEY, load, openStorage, persist } from './save.js';
import { renderMapScreen } from './screens/MapScreen.js';
import { renderParadeScreen } from './screens/ParadeScreen.js';
import { renderPlayScreen } from './screens/PlayScreen.js';
import { renderSettingsScreen } from './screens/SettingsScreen.js';
import { renderTitleScreen } from './screens/TitleScreen.js';
import { readParams, startAt } from './startAt.js';

/**
 * Each screen fills `root` and may return `state()` for the test bridge,
 * `resize()` and `destroy()`. Its timers live on `ctx.clock`, which stops when
 * the screen goes.
 */
const SCREENS = {
  title: renderTitleScreen,
  map: renderMapScreen,
  play: renderPlayScreen,
  parade: renderParadeScreen,
  settings: renderSettingsScreen,
};

export function boot(app, search = globalThis.location?.search || '') {
  const params = readParams(search);
  const storage = openStorage(params.save);
  const save = load(storage);
  // `?mute=1` and `?motion=0` hold for this page only; they are never saved.
  let muted = params.mute || save.settings.muted;
  const sound = createSound({ getSettings: () => ({ muted, voice: save.settings.voice }) });
  const systemReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let screen = {};
  let name = '';
  let behindSettings = 'title';
  let visits = 0;

  const ctx = {
    save,
    sound,
    clock: null,
    isMuted: () => muted,
    store: () => persist(save, storage),
    go(next, options = {}) {
      sound.unlock();
      if (next === 'settings') behindSettings = name;
      show(next, options);
    },
    /** For plain buttons: a soft tap, then the other screen. */
    tapTo(next, options) {
      sound.unlock();
      sound.play('tap');
      ctx.go(next, options);
    },
    closeSettings: () => ctx.tapTo(behindSettings),
    toggleMute() {
      muted = !muted;
      save.settings.muted = muted;
      ctx.store();
      sound.setMuted();
      app.querySelectorAll('[data-mute]').forEach((btn) => applyMute(btn, muted));
      sound.play('tap');
    },
    isCalm: () => !params.motion || save.settings.motion === 'reduce' || systemReduce.matches,
    applyMotion() {
      document.documentElement.classList.toggle('reduce-motion', ctx.isCalm());
      setReducedMotion(ctx.isCalm());
    },
    /** Every visit has its own seed, and with `?seed=` always the same ones. */
    nextSeed() {
      visits += 1;
      if (params.seed === null) return Math.floor(Math.random() * 2 ** 31) + 1;
      return params.seed + (visits - 1) * 7919;
    },
    rngFor: createMulberry32,
  };

  function show(next, options) {
    ctx.clock?.stop();
    sound.stopVoice();
    screen.destroy?.();
    ctx.clock = createClock({ speed: params.speed });
    if (document.hidden) ctx.clock.pause();
    name = next;
    const root = el('div', 'shell');
    app.replaceChildren(root);
    screen = SCREENS[next](root, ctx, options) || {};
  }

  function begin(from) {
    const place = startAt(from, save.levels.current);
    if (place.level !== save.levels.current) save.levels = chooseLevel(save.levels, place.level);
    show(place.screen, place);
  }

  // A hidden page is silent and waits.
  document.addEventListener('visibilitychange', () => {
    if (screen.hold) screen.hold(document.hidden);
    else if (document.hidden) {
      ctx.clock.pause();
      sound.stopVoice();
    } else ctx.clock.resume();
  });
  systemReduce.addEventListener?.('change', ctx.applyMotion);
  app.addEventListener('pointerdown', () => sound.unlock());
  ctx.applyMotion();
  begin(params);

  return {
    resize: () => screen.resize?.(),
    state: () => ({
      screen: `bake_${name}`,
      phase: 'acting',
      level: save.levels.current,
      mode: null,
      seed: params.seed,
      saveKey: SAVE_KEY,
      ...screen.state?.(),
    }),
    fastForward(ms) {
      for (const motion of document.getAnimations?.() || []) {
        if (motion.playState === 'running') motion.currentTime = Number(motion.currentTime || 0) + ms;
      }
      // The jump may end one screen and go on in the next.
      let left = ms;
      while (left > 0) {
        const { clock } = ctx;
        left = clock.advance(left);
        if (clock === ctx.clock) break;
      }
      return left;
    },
    jump(checkpoint) {
      begin({ ...params, ...readParams(`?state=${globalThis.encodeURIComponent(checkpoint)}`), seed: params.seed });
      return true;
    },
  };
}
