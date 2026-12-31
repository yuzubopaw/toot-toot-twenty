import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooserHref } from '../src/app/gate.js';
import { guardLink, holdTaps, onActivate, resetActivateGate } from '../src/app/input/pointer.js';
import { computeLayout, viewportSize } from '../src/app/layoutMode.js';
import { readParams, startAt } from '../src/app/startAt.js';
import { load, openStorage, persist, SAVE_KEY } from '../src/app/storage/save.js';
import { createTimers, fastForward, gameNow } from '../src/app/timers.js';
import { questionLine, speakMs } from '../src/game/lines.js';
import { speakDurationMs } from '../shared/voiceManifest.js';

describe('timers', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('nothing fires after the screen is left, not even new timers', () => {
    const timers = createTimers();
    const fn = vi.fn();
    timers.later(100, fn);
    timers.stop();
    timers.later(100, fn);
    timers.resume();
    vi.advanceTimersByTime(1000);
    expect(fn).not.toHaveBeenCalled();
  });

  it('waits behind the leave dialog and then uses only the time that was left', () => {
    const timers = createTimers();
    const fn = vi.fn();
    timers.later(100, fn);
    vi.advanceTimersByTime(60);
    timers.pause();
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
    timers.resume();
    vi.advanceTimersByTime(39);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('can be cleared and used again', () => {
    const timers = createTimers();
    const old = vi.fn();
    const fresh = vi.fn();
    timers.later(10, old);
    timers.clearAll();
    timers.later(10, fresh);
    vi.advanceTimersByTime(20);
    expect(old).not.toHaveBeenCalled();
    expect(fresh).toHaveBeenCalledTimes(1);
  });
});

describe('skipping ahead', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs the jobs of every set in order, and leaves held ones', () => {
    const [talk, scenes, held] = [createTimers(), createTimers(), createTimers()];
    const start = gameNow();
    const seen = [];
    const note = (name) => () => seen.push([name, gameNow() - start]);
    held.later(50, note('held'));
    held.pause();
    talk.later(300, note('late'));
    scenes.later(200, note('scene'));
    talk.later(100, () => {
      note('talk')();
      talk.later(150, note('child'));
    });
    fastForward(260);
    expect(seen).toEqual([['talk', 100], ['scene', 200], ['child', 250]]);
    vi.advanceTimersByTime(39);
    expect(seen).toHaveLength(3);
    vi.advanceTimersByTime(1);
    expect(seen.at(-1)).toEqual(['late', 300]);
    held.resume();
    fastForward(50);
    expect(seen.at(-1)).toEqual(['held', 350]);
    [talk, scenes, held].forEach((timers) => timers.stop());
  });
});

describe('layout', () => {
  it('knows every screen size we promise', () => {
    const sizes = { wide: [[1280, 800], [1024, 768], [1024, 690]], stacked: [[768, 1024], [390, 844], [390, 664], [820, 1106]], compact: [[844, 390], [844, 340]] };
    for (const [layout, list] of Object.entries(sizes)) for (const [w, h] of list) expect(computeLayout(w, h)).toBe(layout);
  });

  it('uses the visible part of the window', () => {
    const vv = { width: 390.4, height: 663.6, offsetTop: 2, offsetLeft: 0 };
    expect(viewportSize({ innerWidth: 980, innerHeight: 1200, visualViewport: vv })).toEqual({ width: 390, height: 664, top: 2, left: 0 });
    expect(viewportSize({ innerWidth: 1024, innerHeight: 768 })).toEqual({ width: 1024, height: 768, top: 0, left: 0 });
  });
});

describe('way back to the chooser', () => {
  it('only when served from its folder or sent by the chooser', () => {
    expect(chooserHref('/yuzubomath/ttt/', '')).toBe('../');
    expect(chooserHref('/ttt/index.html', '')).toBe('../');
    expect(chooserHref('/', '?from=chooser')).toBe('/');
    expect(chooserHref('/', '')).toBeNull();
    expect(chooserHref('/tttx/', '')).toBeNull();
  });
});

describe('where the address starts the game', () => {
  const at = (search, saved) => startAt(readParams(search), saved);

  it('is the title when nothing is asked', () => {
    expect(at('', 3)).toEqual({ screen: 'title', level: 3, station: 'join', checkpoint: null });
    expect(at('?state=nonsense&level=99&mode=x', 2)).toMatchObject({ level: 2, station: 'join' });
  });

  it('knows every screen and every point of a sum', () => {
    for (const state of ['title', 'map', 'shed', 'settings', 'end']) expect(at(`?state=${state}`).screen).toBe(state);
    for (const checkpoint of ['answering', 'miss1', 'count', 'reveal', 'dialog']) {
      expect(at(`?state=${checkpoint}&level=2&mode=maketen`)).toEqual({ screen: 'trip', level: 2, station: 'maketen', checkpoint });
    }
  });

  it('finds a level that has the station', () => {
    expect(at('?mode=hundred')).toMatchObject({ screen: 'trip', level: 5, station: 'hundred' });
    expect(at('?mode=express', 4)).toMatchObject({ level: 4 });
    expect(at('?mode=hundred&level=1')).toMatchObject({ level: 1, station: 'join' });
  });

  it('unpacks a checkpoint that travels inside state', () => {
    const packed = globalThis.encodeURIComponent('count&level=5&mode=hundred');
    expect(at(`?seed=7&state=${packed}`)).toEqual({ screen: 'trip', level: 5, station: 'hundred', checkpoint: 'count' });
  });

  it('a fresh save leaves the real one alone', () => {
    const real = new Map([[SAVE_KEY, '{"v":1,"levels":{"current":3}}']]);
    globalThis.localStorage = { getItem: (k) => real.get(k) ?? null, setItem: (k, v) => real.set(k, v), removeItem: (k) => real.delete(k) };
    try {
      const fresh = openStorage('fresh');
      const state = load(fresh);
      expect(state.levels.current).toBe(1);
      persist(state, fresh);
      expect(real.get(SAVE_KEY)).toBe('{"v":1,"levels":{"current":3}}');
      expect(load(openStorage(null)).levels.current).toBe(3);
    } finally {
      delete globalThis.localStorage;
    }
  });
});

it('leaves the voice time to finish', () => {
  for (const line of ['Three.', questionLine({ kind: 'join', a: 245, b: 132 }), 'Hooray! Sunny Station! New stars!']) {
    expect(speakMs(line)).toBeGreaterThan(speakDurationMs(line));
    expect(speakMs(line)).toBeLessThan(speakDurationMs(line) + 400);
  }
});

describe('taps', () => {
  function fake() {
    const handlers = {};
    return {
      addEventListener: (type, fn) => (handlers[type] ||= []).push(fn),
      send: (type, extra) => (handlers[type] || []).forEach((fn) => fn({ type, button: 0, ...extra })),
      getBoundingClientRect: () => ({ left: 0, right: 100, top: 0, bottom: 100 }),
    };
  }
  const press = (el, x = 50) => {
    el.send('pointerdown', { clientX: 50, clientY: 50 });
    el.send('pointerup', { clientX: x, clientY: 50 });
    el.send('click', { clientX: x, clientY: 50 });
  };
  const make = () => {
    const el = fake();
    const fn = vi.fn();
    onActivate(el, fn);
    return { el, fn };
  };
  beforeEach(resetActivateGate);

  it('one tap is one tap', () => {
    const { el, fn } = make();
    press(el);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a click alone works (keyboard)', () => {
    const { el, fn } = make();
    el.send('click');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('sliding off, or coming from somewhere else, is not a tap', () => {
    const { el, fn } = make();
    el.send('pointerdown', { clientX: 50, clientY: 50 });
    el.send('pointerup', { clientX: 300, clientY: 50 });
    el.send('pointerup', { clientX: 50, clientY: 50 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('the leftover click does not press the next button', () => {
    const first = make();
    const second = make();
    first.el.send('pointerdown', { clientX: 50, clientY: 50 });
    first.el.send('pointerup', { clientX: 50, clientY: 50 });
    second.el.send('click');
    expect(second.fn).not.toHaveBeenCalled();
  });

  it('only the same button waits before it can be tapped again', () => {
    vi.useFakeTimers();
    const first = make();
    const second = make();
    press(first.el);
    vi.advanceTimersByTime(100);
    press(first.el);
    press(second.el);
    expect(first.fn).toHaveBeenCalledTimes(1);
    expect(second.fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(400);
    press(first.el);
    expect(first.fn).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('one tap cannot act on two screens, however short the hold', () => {
    const oldButton = make();
    const newButton = make();
    oldButton.el.send('pointerdown', { clientX: 50, clientY: 50 });
    oldButton.el.send('pointerup', { clientX: 50, clientY: 50 });
    newButton.el.send('pointerup', { clientX: 50, clientY: 50 });
    newButton.el.send('click', { clientX: 50, clientY: 50 });
    expect(newButton.fn).not.toHaveBeenCalled();
  });

  it('a link out of the game ignores a double tap from the screen before', () => {
    const link = fake();
    guardLink(link);
    const follow = () => {
      const event = { preventDefault: vi.fn() };
      link.send('pointerdown');
      link.send('click', event);
      return !event.preventDefault.mock.calls.length;
    };
    expect(follow()).toBe(true);
    vi.useFakeTimers();
    holdTaps(150);
    vi.advanceTimersByTime(300);
    expect(follow()).toBe(false);
    vi.advanceTimersByTime(200);
    expect(follow()).toBe(true);
    vi.useRealTimers();
  });

  it('a new screen ignores taps for a moment', () => {
    const { el, fn } = make();
    holdTaps(300);
    press(el);
    expect(fn).not.toHaveBeenCalled();
  });
});
