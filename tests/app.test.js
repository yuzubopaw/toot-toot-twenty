import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bundleParentHref } from '../src/app/gate.js';
import { holdTaps, onActivate, resetActivateGate } from '../src/app/input/pointer.js';
import { computeLayout, viewportSize } from '../src/app/layoutMode.js';
import { createTimers } from '../src/app/timers.js';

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
  it('only when served from its folder', () => {
    expect(bundleParentHref('/yuzubomath/ttt/')).toBe('../');
    expect(bundleParentHref('/ttt/index.html')).toBe('../');
    expect(bundleParentHref('/')).toBeNull();
    expect(bundleParentHref('/tttx/')).toBeNull();
  });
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

  it('a new screen ignores taps for a moment', () => {
    const { el, fn } = make();
    holdTaps(300);
    press(el);
    expect(fn).not.toHaveBeenCalled();
  });
});
