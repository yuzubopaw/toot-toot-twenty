import { numberWords } from './numberWords.js';

// Friendly built-in voices on iPad, Mac and Windows, best first.
const PREFERRED = [
  'Samantha (Enhanced)', 'Ava (Premium)', 'Ava (Enhanced)', 'Serena (Premium)', 'Serena (Enhanced)',
  'Kate (Enhanced)', 'Samantha', 'Kate', 'Serena', 'Karen', 'Moira', 'Tessa', 'Daniel',
  'Microsoft Zira', 'Microsoft Hazel',
];

/**
 * Pick a voice that runs on the device. Network voices are skipped on purpose:
 * the games promise no network calls after load.
 */
export function pickVoice(voices) {
  const local = (voices || []).filter((v) => v.localService && /^en([-_]|$)/i.test(v.lang || ''));
  for (const name of PREFERRED) {
    const hit = local.find((v) => v.name === name || v.name.startsWith(`${name} `));
    if (hit) return hit;
  }
  return local.find((v) => v.default) || null;
}

/**
 * Spoken numbers and short phrases. Every call returns true when a voice will
 * speak, false when the caller should play a chime instead.
 */
export function createVoice({ isOn = () => true, win = globalThis } = {}) {
  const synth = win.speechSynthesis;
  const Utterance = win.SpeechSynthesisUtterance;
  const supported = Boolean(synth && Utterance);
  let voice = null;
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

  function stop() {
    if (!supported) return;
    clearTimeout(timer);
    current = [];
    synth.cancel();
  }

  function utter(text, { rate = 0.88, pitch = 1.12 } = {}) {
    const u = new Utterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = rate;
    u.pitch = pitch;
    u.onend = () => {
      current = current.filter((x) => x !== u);
    };
    current.push(u);
    synth.speak(u);
  }

  /** A new line replaces the old one unless `queue` is set. */
  function say(text, { queue = false, rate, pitch } = {}) {
    if (!supported || !isOn() || !text) return false;
    if (!voice) refresh();
    if (!voice) return false;
    if (queue || (!synth.speaking && !synth.pending)) {
      utter(String(text), { rate, pitch });
      return true;
    }
    stop();
    // Speaking in the same tick as cancel() is dropped by Safari.
    timer = setTimeout(() => {
      if (isOn()) utter(String(text), { rate, pitch });
    }, 60);
    return true;
  }

  return {
    /** Call inside a tap: iPad Safari allows speech only after one. */
    unlock() {
      if (!supported || unlocked) return;
      unlocked = true;
      const silent = new Utterance(' ');
      silent.volume = 0;
      synth.speak(silent);
    },
    say,
    sayNumber: (n, options) => say(numberWords(n), options),
    stop,
    available: () => supported && Boolean(voice),
  };
}
