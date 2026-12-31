import { MASTER_GAIN, buildOutput, playRecipe } from './sfx.js';
import { createVoice } from './voice.js';

/**
 * One sound manager per game.
 * `getSettings()` returns `{ muted, voice }`; both are read on every call, so
 * there is nothing to sync except `setMuted()`, which also cuts sound now.
 */
export function createSound({ getSettings, win = globalThis }) {
  const Ctx = win.AudioContext || win.webkitAudioContext;
  const muted = () => Boolean(getSettings()?.muted);
  const voice = createVoice({ isOn: () => !muted() && getSettings()?.voice !== false, win });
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

  function play(name, params) {
    if (muted() || !ready()) return false;
    return playRecipe(ctx, output.input, name, params);
  }

  return {
    /** Call from the first tap on every screen; safe to repeat. */
    unlock() {
      ready();
      voice.unlock();
    },
    play,
    say: voice.say,
    /** Speaks the number, or plays its chime when no voice is available. */
    sayNumber(n, options) {
      return voice.sayNumber(n, options) || play('count', { n });
    },
    stopVoice: voice.stop,
    voiceAvailable: voice.available,
    setMuted() {
      if (muted()) voice.stop();
      if (output) output.master.gain.setTargetAtTime(muted() ? 0 : MASTER_GAIN, ctx.currentTime, 0.02);
    },
  };
}
