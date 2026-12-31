import { createClipPlayer } from './clipPlayer.js';
import { numberWords } from './numberWords.js';
import { resolveVoiceClips } from './voiceManifest.js';

// Friendly built-in voices on iPad, Mac and Windows, best first.
const FRIENDLY = [
  'Ava', 'Samantha', 'Zoe', 'Allison', 'Serena', 'Kate', 'Karen', 'Moira', 'Tessa', 'Daniel',
  'Microsoft Zira', 'Microsoft Hazel',
];
/** Bigger downloads sound more human. iPads name the kind only in the URI. */
const BEST_KINDS = [/premium/i, /enhanced/i, /natural/i, /siri/i];

const RATE = 0.95;
const PITCH = 1;
/** Small numbers come first in every game, so they are fetched at the first tap. */
const WARM_UP = Array.from({ length: 10 }, (_, i) => `num_${i + 1}`);

function rank(voice) {
  const kind = BEST_KINDS.findIndex((k) => k.test(`${voice.name} ${voice.voiceURI || ''}`));
  const name = FRIENDLY.findIndex((n) => voice.name === n || voice.name.startsWith(`${n} `));
  if (kind < 0 && name < 0) return Infinity;
  return (kind < 0 ? BEST_KINDS.length : kind) * 100 + (name < 0 ? FRIENDLY.length : name);
}

/**
 * Pick a voice that runs on the device. Network voices are skipped on purpose:
 * the games promise no calls to other sites.
 */
export function pickVoice(voices) {
  const local = (voices || []).filter((v) => v.localService === true && /^en([-_]|$)/i.test(v.lang || ''));
  const [best] = local.filter((v) => rank(v) < Infinity).sort((a, b) => rank(a) - rank(b));
  return best || local.find((v) => v.default) || null;
}

/**
 * Spoken numbers and short phrases: recorded clips where WebAudio works, else
 * the device's own voice. One line is never a mix of both.
 * Every call returns true when a voice will speak, false when the caller should
 * play a chime instead.
 */
export function createVoice({ isOn = () => true, win = globalThis, getAudio } = {}) {
  const player = createClipPlayer({ win, getAudio, isOn });
  const synth = win.speechSynthesis;
  const Utterance = win.SpeechSynthesisUtterance;
  const supported = Boolean(synth && Utterance);
  let voice = null;
  let warm = false;
  let unlocked = false;
  let timer = 0;
  // Safari and Chrome drop an utterance that nothing refers to.
  let current = [];

  function refresh() {
    voice = pickVoice(synth.getVoices());
  }

  if (supported) {
    refresh();
    synth.addEventListener?.('voiceschanged', refresh);
  }

  function stopDevice() {
    if (!supported) return;
    clearTimeout(timer);
    current = [];
    synth.cancel();
  }

  function stop() {
    player.stop();
    stopDevice();
  }

  win.addEventListener?.('pagehide', stop);

  function utter(text, { rate = RATE, pitch = PITCH, onEnd } = {}) {
    const u = new Utterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = rate;
    u.pitch = pitch;
    u.onend = () => {
      // A stopped line is no longer in the list.
      if (!current.includes(u)) return;
      current = current.filter((x) => x !== u);
      onEnd?.();
    };
    current.push(u);
    synth.speak(u);
  }

  function sayWithDevice(text, options) {
    if (!supported) return false;
    if (!voice) refresh();
    if (!voice) return false;
    if (options.queue || (!synth.speaking && !synth.pending)) {
      utter(text, options);
      return true;
    }
    stopDevice();
    // Speaking in the same tick as cancel() is dropped by Safari.
    timer = setTimeout(() => {
      if (isOn()) utter(text, options);
    }, 60);
    return true;
  }

  /**
   * A new line replaces the old one unless `queue` is set. `onEnd` runs when the
   * line was said to its end; `onSilent` when it turned out that nothing could.
   */
  function say(text, options = {}) {
    if (!isOn() || !text) return false;
    const line = String(text);
    const clips = resolveVoiceClips(line);
    if (clips && player.ready()) {
      if (!options.queue && current.length) stopDevice();
      player.play(clips, {
        queue: options.queue,
        onEnd: options.onEnd,
        onFail: () => {
          if (isOn() && !sayWithDevice(line, options)) options.onSilent?.();
        },
      });
      return true;
    }
    if (!options.queue) player.stop();
    return sayWithDevice(line, options);
  }

  return {
    /** Call inside a tap: iPad Safari allows sound only after one. */
    unlock() {
      if (!warm && isOn() && player.ready()) {
        warm = true;
        player.preload(WARM_UP);
      }
      if (!supported || unlocked) return;
      if (!voice) refresh();
      // Without a local voice the browser might use one from the network.
      if (!voice) return;
      unlocked = true;
      const silent = new Utterance(' ');
      silent.voice = voice;
      silent.volume = 0;
      synth.speak(silent);
    },
    say,
    sayNumber: (n, options) => say(numberWords(n), options),
    /** Fetch the clips of lines that will be needed soon. */
    preload(...lines) {
      player.preload(lines.flatMap((line) => resolveVoiceClips(line) || []));
    },
    stop,
    available: () => player.ready() || (supported && Boolean(voice)),
  };
}
