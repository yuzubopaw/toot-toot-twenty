import { describe, expect, it, vi } from 'vitest';
import { numberWords } from '../numberWords.js';
import { createVoice, pickVoice } from '../voice.js';
import { RECIPES, SFX_NAMES, countPitch } from '../sfx.js';
import { createSound } from '../sound.js';
import { chooseLevel, defaultLevels, invitedLevel, isGoodVisit, normalizeLevels, recordVisit } from '../levels.js';

describe('numberWords', () => {
  it.each([
    [0, 'zero'], [13, 'thirteen'], [20, 'twenty'], [47, 'forty-seven'], [100, 'one hundred'],
    [105, 'one hundred and five'], [342, 'three hundred and forty-two'], [500, 'five hundred'],
  ])('%i -> %s', (n, words) => expect(numberWords(n)).toBe(words));
  it('gives a different phrase for every number to 500', () => {
    const all = Array.from({ length: 501 }, (_, n) => numberWords(n));
    expect(new Set(all).size).toBe(501);
    expect(all.join()).not.toMatch(/undefined|\d/);
  });
});

const v = (name, lang = 'en-US', localService = true, isDefault = false) => ({ name, lang, localService, default: isDefault });

describe('pickVoice', () => {
  it('never picks a network voice', () => {
    expect(pickVoice([v('Google US English', 'en-US', false, true)])).toBe(null);
  });
  it('prefers the friendly voice and skips novelty and foreign ones', () => {
    const list = [v('Albert'), v('Zarvox'), v('Amelie', 'fr-FR', true, true), v('Samantha')];
    expect(pickVoice(list).name).toBe('Samantha');
    expect(pickVoice([v('Zarvox')])).toBe(null);
  });
  it('needs localService to be exactly true, however good the voice is', () => {
    const network = [v('Ava (Premium)', 'en-US', false, true), v('Microsoft Aria Online (Natural)', 'en-US', false), v('Samantha', 'en-US', undefined)];
    expect(pickVoice(network.map((x) => ({ ...x, localService: x.name === 'Samantha' ? undefined : false })))).toBe(null);
    expect(pickVoice([...network.slice(0, 2), v('Karen', 'en-AU')]).name).toBe('Karen');
  });
  it('ranks premium, enhanced, natural and Siri voices above compact ones', () => {
    const ranked = ['Zoe (Premium)', 'Samantha (Enhanced)', 'Aria (Natural)', 'Siri Voice 2', 'Samantha'];
    for (let i = 0; i < ranked.length; i += 1) {
      expect(pickVoice(ranked.slice(i).reverse().map((name) => v(name))).name).toBe(ranked[i]);
    }
    const ipad = { ...v('Ava'), voiceURI: 'com.apple.voice.premium.en-US.Ava' };
    expect(pickVoice([v('Samantha (Enhanced)'), ipad])).toBe(ipad);
  });
});

function fakeSpeech(voices) {
  const spoken = [];
  return {
    spoken,
    speechSynthesis: {
      speaking: false, pending: false, getVoices: () => voices, cancel: vi.fn(), speak: (u) => spoken.push(u),
    },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  };
}

describe('voice and sound', () => {
  it('says numbers in words and stays silent when off', () => {
    const win = fakeSpeech([v('Samantha')]);
    let on = true;
    const voice = createVoice({ isOn: () => on, win });
    expect(voice.sayNumber(120)).toBe(true);
    expect(win.spoken[0].text).toBe('one hundred and twenty');
    expect(win.spoken[0]).toMatchObject({ pitch: 1, rate: 0.95 });
    on = false;
    expect(voice.say('hello')).toBe(false);
    expect(win.spoken).toHaveLength(1);
  });
  it('replaces a line that is still being spoken', () => {
    vi.useFakeTimers();
    const win = fakeSpeech([v('Samantha')]);
    const voice = createVoice({ win });
    win.speechSynthesis.speaking = true;
    voice.say('one');
    voice.say('two');
    vi.runAllTimers();
    expect(win.spoken.map((u) => u.text)).toEqual(['two']);
    vi.useRealTimers();
  });
  it('never lets the browser choose a network voice while unlocking', () => {
    const win = fakeSpeech([v('Google US English', 'en-US', false, true)]);
    createVoice({ win }).unlock();
    expect(win.spoken).toHaveLength(0);
    const local = fakeSpeech([v('Samantha')]);
    createVoice({ win: local }).unlock();
    expect(local.spoken[0]).toMatchObject({ volume: 0, voice: { name: 'Samantha' } });
  });
  it('does not throw where there is no audio at all', () => {
    const sound = createSound({ getSettings: () => ({ muted: false }), win: {} });
    sound.unlock();
    expect(sound.play('cheer')).toBe(false);
    expect(sound.sayNumber(3)).toBe(false);
    sound.setMuted();
  });
});

describe('sfx', () => {
  it('keeps every note soft, short and in a comfortable range', () => {
    for (const name of SFX_NAMES) {
      for (const note of RECIPES[name]({ n: 7 })) {
        expect(note.gain).toBeLessThanOrEqual(0.8);
        expect((note.at || 0) + note.dur).toBeLessThan(2.4);
        expect(note.f).toBeGreaterThan(120);
        expect(note.f).toBeLessThan(2200);
      }
    }
  });
  it('gives every count to 500 a real pitch', () => {
    for (let n = 0; n <= 500; n += 1) expect(countPitch(n)).toBeGreaterThan(200);
  });
});

describe('levels', () => {
  it('repairs broken saves', () => {
    expect(normalizeLevels(null, 4)).toEqual(defaultLevels(1));
    expect(normalizeLevels({ current: 9, visits: { 1: 'x', 2: 3, 7: 1 } }, 4, 2)).toEqual({ current: 2, visits: { 2: 3 }, good: {} });
  });
  it('invites after two good visits, once, and never past the top', () => {
    let l = defaultLevels();
    l = recordVisit(l, 1, [1, 1, 2, 1, 3]);
    expect(invitedLevel(l, 4)).toBe(null);
    l = recordVisit(l, 1, [1, 1, 1, 1, 1]);
    expect(invitedLevel(l, 4)).toBe(2);
    l = recordVisit(l, 2, [4, 4, 4, 4, 4]);
    expect(invitedLevel(l, 4)).toBe(null);
    expect(invitedLevel({ current: 4, visits: {}, good: { 4: 9 } }, 4)).toBe(null);
    expect(chooseLevel(l, 3).current).toBe(3);
  });
  it('does not call an empty or hard visit good', () => {
    expect(isGoodVisit([])).toBe(false);
    expect(isGoodVisit([3, 3, 1, 1, 1])).toBe(false);
  });
});
