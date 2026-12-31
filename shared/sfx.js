/**
 * Soft toy-box sounds, all synthesised: marimba, bell, wooden whistle, bubbles.
 * A recipe is a list of notes; `at` is seconds from now.
 */
const C4 = 261.63;
const step = (semitones) => C4 * 2 ** (semitones / 12);
// Major pentatonic: any run of these sounds pleasant.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

/** Rising pentatonic pitch for count `n`; larger numbers wrap inside the scale. */
export function countPitch(n) {
  const i = Math.max(1, Math.round(Number(n)) || 1) - 1;
  return step(SCALE[i % SCALE.length]);
}

export const RECIPES = Object.freeze({
  tap: () => [{ kind: 'marimba', f: step(12), dur: 0.18, gain: 0.7 }],
  count: ({ n = 1 }) => [{ kind: 'marimba', f: countPitch(n), dur: 0.4, gain: 0.6 }],
  hop: () => [
    { kind: 'glide', f: step(0), to: step(12), dur: 0.2, gain: 0.62 },
    { kind: 'marimba', f: step(7), at: 0.2, dur: 0.16, gain: 0.3 },
  ],
  plop: () => [
    { kind: 'glide', f: step(9), to: step(-10), dur: 0.24, gain: 0.75 },
    { kind: 'noise', f: 700, at: 0.17, dur: 0.14, gain: 0.3 },
  ],
  splash: () => [
    { kind: 'noise', f: 1100, dur: 0.28, gain: 0.34 },
    { kind: 'glide', f: step(-5), to: step(4), at: 0.05, dur: 0.16, gain: 0.5 },
  ],
  pop: () => [{ kind: 'glide', f: step(4), to: step(19), dur: 0.12, gain: 0.75 }],
  step: () => [{ kind: 'marimba', f: step(0), dur: 0.16, gain: 0.7 }],
  nudge: () => [
    { kind: 'marimba', f: step(4), dur: 0.2, gain: 0.3 },
    { kind: 'marimba', f: step(2), at: 0.14, dur: 0.26, gain: 0.3 },
  ],
  sparkle: () => [19, 24, 28, 31].map((s, i) => ({ kind: 'bell', f: step(s), at: i * 0.07, dur: 0.5, gain: 0.14 })),
  cheer: () => [
    ...[0, 4, 7, 12].map((s, i) => ({ kind: 'marimba', f: step(s), at: i * 0.09, dur: 0.45, gain: 0.4 })),
    { kind: 'bell', f: step(24), at: 0.38, dur: 0.8, gain: 0.16 },
    { kind: 'bell', f: step(28), at: 0.44, dur: 0.8, gain: 0.12 },
  ],
  fanfare: () => [
    ...[
      [7, 0], [7, 0.14], [7, 0.28], [12, 0.42], [9, 0.72], [12, 0.88], [16, 1.04],
    ].map(([s, at]) => ({ kind: 'marimba', f: step(s), at, dur: 0.5, gain: 0.34 })),
    ...[0, 4, 7].map((s) => ({ kind: 'marimba', f: step(s), at: 1.04, dur: 0.9, gain: 0.15 })),
    ...[24, 28, 31, 36].map((s, i) => ({ kind: 'bell', f: step(s), at: 1.1 + i * 0.08, dur: 0.9, gain: 0.11 })),
  ],
  toot: () => [
    { kind: 'whistle', f: step(7), dur: 0.2, gain: 0.26 },
    { kind: 'whistle', f: step(7), at: 0.27, dur: 0.42, gain: 0.26 },
  ],
  couple: () => [
    { kind: 'marimba', f: step(-3), dur: 0.16, gain: 0.7 },
    { kind: 'marimba', f: step(2), at: 0.1, dur: 0.24, gain: 0.65 },
  ],
  bundle: () => [
    ...[0, 2, 4, 7, 9].map((s, i) => ({ kind: 'marimba', f: step(s), at: i * 0.045, dur: 0.16, gain: 0.32 })),
    { kind: 'bell', f: step(24), at: 0.26, dur: 0.7, gain: 0.18 },
  ],
});

export const MASTER_GAIN = 0.9;
/** Leaves room for a cheer under the recorded voice. */
export const VOICE_GAIN = 0.85;
export const SFX_NAMES = Object.freeze(Object.keys(RECIPES));

function impulse(ctx, seconds) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

/** Output chain with a small room, a soft top end and a safety limiter. `voice` takes recorded speech. */
export function buildOutput(ctx) {
  const input = ctx.createGain();
  const soften = ctx.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 5200;
  const room = ctx.createConvolver();
  room.buffer = impulse(ctx, 0.7);
  const wet = ctx.createGain();
  wet.gain.value = 0.14;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  const master = ctx.createGain();
  master.gain.value = MASTER_GAIN;
  input.connect(soften);
  soften.connect(limiter);
  soften.connect(room);
  room.connect(wet);
  wet.connect(limiter);
  limiter.connect(master);
  // The voice skips the room and the soft top end: clear words come first.
  const voice = ctx.createGain();
  voice.gain.value = VOICE_GAIN;
  voice.connect(master);
  master.connect(ctx.destination);
  return { input, voice, master };
}

function envelope(ctx, t, { attack, dur, gain, hold = 0 }) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  if (hold) g.gain.setValueAtTime(gain, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + hold + 0.02));
  return g;
}

function osc(ctx, out, t, { f, to, dur, gain, attack = 0.006, type = 'sine', hold }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = envelope(ctx, t, { attack, dur, gain, hold });
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const PLAYERS = {
  marimba(ctx, out, t, { f, dur, gain }) {
    osc(ctx, out, t, { f, dur, gain });
    osc(ctx, out, t, { f: f * 4, dur: dur * 0.3, gain: gain * 0.18, attack: 0.003 });
  },
  bell(ctx, out, t, { f, dur, gain }) {
    osc(ctx, out, t, { f, dur, gain });
    osc(ctx, out, t, { f: f * 2.01, dur: dur * 0.6, gain: gain * 0.3 });
  },
  glide(ctx, out, t, note) {
    osc(ctx, out, t, { ...note, attack: 0.012 });
  },
  whistle(ctx, out, t, { f, dur, gain }) {
    for (const [ratio, level] of [[1, 1], [1.26, 0.7], [1.5, 0.5]]) {
      osc(ctx, out, t, { f: f * ratio, dur, gain: gain * level, attack: 0.05, hold: dur * 0.5, type: 'triangle' });
    }
  },
  noise(ctx, out, t, { f, dur, gain }) {
    const source = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    source.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = f;
    band.Q.value = 0.9;
    const g = envelope(ctx, t, { attack: 0.015, dur, gain });
    source.connect(band);
    band.connect(g);
    g.connect(out);
    source.start(t);
  },
};

export function playRecipe(ctx, out, name, params = {}, when = ctx.currentTime) {
  const recipe = RECIPES[name];
  if (!recipe) return false;
  for (const note of recipe(params)) PLAYERS[note.kind](ctx, out, when + (note.at || 0), note);
  return true;
}
