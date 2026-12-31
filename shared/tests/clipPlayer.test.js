import { beforeEach, describe, expect, it, vi } from 'vitest';
import { voiceBaseUrl } from '../clipPlayer.js';
import { createSound } from '../sound.js';
import { createVoice } from '../voice.js';

const flush = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

/** WebAudio, fetch and speech, just real enough to follow every clip. */
function fakeWin({ missing = [], state = 'running', voices = [{ name: 'Samantha', lang: 'en-US', localService: true }] } = {}) {
  const log = { fetched: [], nodes: [], spoken: [] };
  const param = () => ({ value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() });
  const node = (extra = {}) => ({
    connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), gain: param(), frequency: param(), Q: param(), threshold: param(), ratio: param(), ...extra,
  });
  class AudioContext {
    constructor() {
      Object.assign(this, { state, currentTime: 0, sampleRate: 100, destination: {} });
      log.ctx = this;
    }
    createGain() { return node(); }
    createBiquadFilter() { return node(); }
    createConvolver() { return node(); }
    createDynamicsCompressor() { return node(); }
    createOscillator() { return node(); }
    createBuffer(_c, length) { return { getChannelData: () => new Float32Array(length) }; }
    createBufferSource() {
      const n = node();
      log.nodes.push(n);
      return n;
    }
    resume() { return state === 'stuck' ? new Promise(() => {}) : Promise.resolve(); }
    decodeAudioData(data, ok) { ok({ duration: 0.5, id: data.id }); }
  }
  const listeners = {};
  const win = {
    log,
    AudioContext,
    location: { pathname: '/ttt/' },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    emit: (type) => listeners[type]?.(),
    fetch: async (url) => {
      log.fetched.push(url);
      const id = url.match(/(\w+)\.mp3$/)[1];
      return { ok: !missing.includes(id), arrayBuffer: async () => ({ id }) };
    },
    speechSynthesis: { speaking: false, pending: false, getVoices: () => voices, cancel: vi.fn(), speak: (u) => log.spoken.push(u.text) },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  };
  return win;
}

/** Clip nodes only; sound effects have no `id` on their buffer. */
const clipsOf = (win) => win.log.nodes.filter((n) => n.buffer?.id);
const started = (win) => clipsOf(win).map((n) => [n.buffer.id, n.start.mock.calls[0][0]]);

let settings;
beforeEach(() => {
  settings = { muted: false, voice: true };
});
const make = (win) => createSound({ getSettings: () => settings, win });

describe('voiceBaseUrl', () => {
  it('is one folder up inside the suite only', () => {
    for (const game of ['ttt', 'jjb', 'oic', 'bbb']) {
      expect(voiceBaseUrl(`/${game}/`)).toBe('../voice/');
      expect(voiceBaseUrl(`/yuzubomath/${game}/index.html`)).toBe('../voice/');
    }
    for (const path of ['/', '', undefined, '/tttt/', '/index.html']) expect(voiceBaseUrl(path)).toBe('./voice/');
  });
});

describe('recorded voice', () => {
  it('plays the clips of a line back to back, and never the device voice', async () => {
    const win = fakeWin();
    const sound = make(win);
    const onEnd = vi.fn();
    expect(sound.say('Three plus four!', { onEnd })).toBe(true);
    await flush();
    expect(started(win)).toEqual([['lead_3', 0.01], ['plus_4', 0.51]]);
    expect(win.log.fetched).toEqual(['../voice/lead_3.mp3', '../voice/plus_4.mp3']);
    expect(win.log.spoken).toEqual([]);
    expect(onEnd).not.toHaveBeenCalled();
    clipsOf(win)[1].onended();
    expect(onEnd).toHaveBeenCalledOnce();
  });
  it('fetches a clip once', async () => {
    const win = fakeWin();
    const sound = make(win);
    sound.sayNumber(7);
    await flush();
    sound.sayNumber(7);
    await flush();
    expect(win.log.fetched).toHaveLength(1);
    expect(started(win)).toHaveLength(2);
  });
  it('says the whole line with the device voice when one clip is missing', async () => {
    const win = fakeWin({ missing: ['plus_4'] });
    make(win).say('Three plus four!');
    await flush();
    expect(started(win)).toEqual([]);
    expect(win.log.spoken).toEqual(['Three plus four!']);
  });
  it('plays the chime when neither voice can say a number', async () => {
    const win = fakeWin({ missing: ['num_7'], voices: [] });
    const events = [];
    const sound = createSound({ getSettings: () => settings, win, onEvent: (e) => events.push(e) });
    expect(sound.sayNumber(7)).toBe(true);
    await flush();
    expect(events.map((e) => [e.type, e.value])).toEqual([['spoken', 'seven'], ['sfx', 'count']]);
  });
  it('stops clips that play and clips that wait', async () => {
    const win = fakeWin();
    const sound = make(win);
    const onEnd = vi.fn();
    sound.say('Three plus four!', { onEnd });
    await flush();
    const nodes = clipsOf(win);
    sound.stopVoice();
    for (const n of nodes) expect(n.stop).toHaveBeenCalledOnce();
    nodes.forEach((n) => n.onended?.());
    expect(onEnd).not.toHaveBeenCalled();
  });
  it.each([
    ['stopVoice', (sound) => sound.stopVoice()],
    ['mute', (sound) => { settings.muted = true; sound.setMuted(); }],
    ['leaving the page', (_sound, win) => win.emit('pagehide')],
  ])('drops a line that is still loading on %s', async (_name, act) => {
    const win = fakeWin();
    const sound = make(win);
    sound.say('Three plus four!');
    act(sound, win);
    await flush();
    expect(started(win)).toEqual([]);
    expect(win.log.spoken).toEqual([]);
  });
  it('lets a new line replace the old one, or wait for it when queued', async () => {
    const win = fakeWin();
    const sound = make(win);
    sound.say('Three plus four!');
    sound.sayNumber(9);
    sound.sayNumber(10, { queue: true });
    await flush();
    expect(started(win)).toEqual([['num_9', 0.01], ['num_10', 0.51]]);
  });
  it('drops a line that waited too long for the first tap', async () => {
    vi.useFakeTimers();
    const win = fakeWin({ state: 'stuck' });
    make(win).sayNumber(3);
    await vi.advanceTimersByTimeAsync(2000);
    expect(started(win)).toEqual([]);
    vi.useRealTimers();
  });
  it('uses the device voice for words that were never recorded', async () => {
    const win = fakeWin();
    make(win).say('Seven purple giraffes!');
    await flush();
    expect(win.log.fetched).toEqual([]);
    expect(win.log.spoken).toEqual(['Seven purple giraffes!']);
  });
  it('is silent when muted or when the voice is off', async () => {
    const win = fakeWin();
    const voice = createVoice({ isOn: () => false, win });
    expect(voice.say('Three plus four!')).toBe(false);
    settings.voice = false;
    expect(make(win).say('Three plus four!')).toBe(false);
    await flush();
    expect(win.log.fetched).toEqual([]);
  });
});

describe('sound log', () => {
  it('reports each cue once to the test bridge, marking muted ones', () => {
    const win = fakeWin();
    win.__GAME_TEST_BRIDGE__ = { recordSfx: vi.fn(), recordSpoken: vi.fn() };
    const sound = make(win);
    sound.play('tap');
    sound.sayNumber(12);
    settings.muted = true;
    expect(sound.play('hop')).toBe(false);
    expect(sound.sayNumber(5)).toBe(false);
    expect(win.__GAME_TEST_BRIDGE__.recordSfx.mock.calls).toEqual([['tap', { muted: false }], ['hop', { muted: true }]]);
    expect(win.__GAME_TEST_BRIDGE__.recordSpoken.mock.calls).toEqual([['twelve', { muted: false }], ['five', { muted: true }]]);
  });
});
