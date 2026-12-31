import { chooseLevel } from '../../../shared/levels.js';
import { createSound } from '../../../shared/sound.js';
import { generateVisit } from '../game/facts.js';
import { mulberry32 } from '../game/rng.js';
import { el } from '../ui/dom.js';
import { renderScenery } from '../ui/Scenery.js';
import { ignoreTapsBriefly } from './input/pointer.js';
import { createScope } from './scope.js';
import { renderMapScreen } from './screens/MapScreen.js';
import { peopleOf, renderParadeScreen } from './screens/ParadeScreen.js';
import { renderPlayScreen } from './screens/PlayScreen.js';
import { renderSettingsScreen } from './screens/SettingsScreen.js';
import { renderTitleScreen } from './screens/TitleScreen.js';
import { readParams, startAt } from './startAt.js';
import { SAVE_KEY, load, openStorage, persist } from './storage/save.js';

const SCREENS = {
  title: renderTitleScreen,
  map: renderMapScreen,
  play: renderPlayScreen,
  parade: renderParadeScreen,
  settings: renderSettingsScreen,
};
/** Speech waits for the sound effect before it. */
const AFTER_SOUND_MS = 350;
/** A clip may start a little late and needs a breath after it. */
const BREATH_MS = 250;

/**
 * A screen is `render(root, ctx, params)`. It may return `resize()`, called when
 * the visible size changes, `pause()` / `resume()` for a hidden tab, and
 * `state()` for the test bridge.
 */
export function boot(appEl, search = location.search) {
  const params = readParams(search);
  const storage = openStorage(params.save);
  const save = load(storage);
  // `?mute=1` and `?motion=0` hold for this page only; they are never saved.
  let muted = params.mute || save.settings.muted;
  const scope = createScope();
  const sound = createSound({ getSettings: () => ({ muted, voice: save.settings.voice }) });
  const root = el('screen-root');
  const shell = el('shell', { kids: [renderScenery(), root] });
  appEl.replaceChildren(shell);
  let screen = null;
  let screenName = '';
  let visits = 0;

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
    /** Says a line after the sound effect; returns the time until it is over, 0 when nobody hears it. */
    speak(text) {
      scope.later(() => sound.say(text), AFTER_SOUND_MS);
      const ms = ctx.voiceMs(text);
      return ms && AFTER_SOUND_MS + ms + BREATH_MS;
    },
    /** How long words take to say; 0 while nobody hears them. */
    voiceMs: (text) => (muted || !save.settings.voice ? 0 : sound.speakMs(text)),
    /** Loads lines that come soon, so they start on time. */
    preload(...lines) {
      if (!muted) sound.preload(...lines);
    },
    store() {
      persist(save, storage);
    },
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      save.settings.muted = muted;
      ctx.store();
      sound.setMuted();
      sound.play('tap');
    },
    /** Every visit has its own seed; with `?seed=` they are always the same ones. */
    nextSeed() {
      visits += 1;
      if (params.seed === null) return Date.now() ^ Math.floor(Math.random() * 1e9);
      return params.seed + (visits - 1) * 7919;
    },
    size: () => ({ w: root.clientWidth, h: root.clientHeight }),
    reduceMotion,
    syncMotion,
  };

  function reduceMotion() {
    const { motion } = save.settings;
    if (!params.motion) return true;
    if (motion !== 'auto') return motion === 'reduce';
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function syncMotion() {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion());
  }

  function go(name, options = {}) {
    if (screenName) ignoreTapsBriefly();
    ctx.hush();
    syncMotion();
    root.replaceChildren();
    root.dataset.screen = name;
    screenName = name;
    screen = SCREENS[name](root, ctx, options) || {};
    screen.resize?.();
  }

  /** Start at the place the address asks for: the title, unless a test says otherwise. */
  function begin(from) {
    const place = startAt(from, save.levels.current);
    const { level, mode } = place;
    if (level !== save.levels.current) save.levels = chooseLevel(save.levels, level);
    // The customers of a visit nobody played.
    const people = place.screen === 'parade'
      ? peopleOf(generateVisit(level, save.progress.substage[level], mode, mulberry32(ctx.nextSeed())))
      : null;
    go(place.screen, { ...place, people });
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
  begin(params);

  return {
    state: () => ({
      screen: `ice_${screenName}`,
      phase: screenName === 'parade' ? 'end' : 'acting',
      level: save.levels.current,
      mode: null,
      seed: params.seed,
      saveKey: SAVE_KEY,
      ...screen.state?.(),
    }),
    fastForward(ms) {
      for (const motion of document.getAnimations()) {
        if (motion.playState === 'running') motion.currentTime = Number(motion.currentTime || 0) + ms;
      }
      scope.advance(ms);
    },
    jump(checkpoint) {
      const asked = readParams(`?state=${globalThis.encodeURIComponent(checkpoint)}`);
      visits = 0;
      begin({ state: asked.state, level: asked.level ?? params.level, mode: asked.mode ?? params.mode });
      return true;
    },
  };
}
