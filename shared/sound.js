import { numberWords } from './numberWords.js';
import { MASTER_GAIN, buildOutput, playRecipe } from './sfx.js';
import { createVoice } from './voice.js';
import { speakDurationMs } from './voiceManifest.js';

/**
 * One sound manager per game.
 * `getSettings()` returns `{ muted, voice }`; both are read on every call, so
 * there is nothing to sync except `setMuted()`, which also cuts sound now.
 *
 * Every cue is also reported to `onEvent({ type, value, muted })` and to the
 * test bridge when one is installed. Muted cues are reported as muted, so a
 * test can see that a tap was noticed.
 */
export function createSound({ getSettings, win = globalThis, onEvent }) {
  const Ctx = win.AudioContext || win.webkitAudioContext;
  const muted = () => Boolean(getSettings()?.muted);
  const voiceOn = () => !muted() && getSettings()?.voice !== false;
  let ctx = null;
  let output = null;

  function ready() {
    if (!Ctx) return false;
    if (!ctx) {
      ctx = new Ctx();
      output = buildOutput(ctx);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return true;
  }

  const voice = createVoice({ isOn: voiceOn, win, getAudio: () => (ready() ? { ctx, out: output.voice } : null) });

  function report(type, value, isMuted) {
    onEvent?.({ type, value, muted: isMuted });
    const bridge = win.__GAME_TEST_BRIDGE__;
    if (type === 'sfx') bridge?.recordSfx(value, { muted: isMuted });
    else bridge?.recordSpoken(value, { muted: isMuted });
  }

  function play(name, params) {
    report('sfx', name, muted());
    if (muted() || !ready()) return false;
    return playRecipe(ctx, output.input, name, params);
  }

  function say(text, options) {
    if (text) report('spoken', String(text), !voiceOn());
    return voice.say(text, options);
  }

  return {
    /** Call from the first tap on every screen; safe to repeat. */
    unlock() {
      ready();
      voice.unlock();
    },
    play,
    say,
    /** Speaks the number, or plays its chime when no voice is available. */
    sayNumber(n, options) {
      const chime = () => play('count', { n });
      if (say(numberWords(n), { onSilent: chime, ...options })) return true;
      return muted() ? false : chime();
    },
    /** How long a line takes to say, for pacing. */
    speakMs: speakDurationMs,
    preload: voice.preload,
    stopVoice: voice.stop,
    voiceAvailable: voice.available,
    setMuted() {
      if (muted()) voice.stop();
      if (output) output.master.gain.setTargetAtTime(muted() ? 0 : MASTER_GAIN, ctx.currentTime, 0.02);
    },
  };
}
