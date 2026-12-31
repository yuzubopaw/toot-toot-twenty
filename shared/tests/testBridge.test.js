import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { serveVoiceClip, productionCsp } from '../cspPlugin.js';
import { ALL_GAMES_ICON, chooserHref } from '../gate.js';
import {
  collectDomHitmap, createEphemeralStorage, createMulberry32, installWebTestBridge, parseGameTestParams,
} from '../testBridge.js';

describe('chooserHref', () => {
  it('finds the chooser inside the suite and from a dev server', () => {
    for (const game of ['ttt', 'jjb', 'oic', 'bbb']) {
      expect(chooserHref(`/yuzubomath/${game}/`, '')).toBe('../');
      expect(chooserHref(`/${game}`, '?from=chooser')).toBe('../');
    }
    expect(chooserHref('/', '?from=chooser')).toBe('/');
    expect(chooserHref('/', '?seed=3&from=elsewhere')).toBe(null);
    expect(chooserHref('/', '')).toBe(null);
    expect(chooserHref()).toBe(null);
  });
  it('has a drawn icon that follows the page rules', () => {
    expect(ALL_GAMES_ICON).toMatch(/^<svg [^]*aria-hidden="true"[^]*<\/svg>$/);
    expect(ALL_GAMES_ICON).not.toMatch(/style=|<script|http/);
  });
});

describe('parseGameTestParams', () => {
  it('reads every parameter', () => {
    expect(parseGameTestParams('?seed=0&level=3&mode=trays&fact=3x2&state=count&save=fresh&motion=0&mute=1&speed=2')).toEqual({
      seed: 0, level: 3, mode: 'trays', fact: [3, 2], state: 'count', save: 'fresh', speed: 2, motion: false, mute: true,
    });
  });
  it('is safe with nothing and with nonsense', () => {
    const plain = { seed: null, level: null, mode: null, fact: null, state: null, save: null, speed: 1, motion: true, mute: false };
    expect(parseGameTestParams('')).toEqual(plain);
    expect(parseGameTestParams()).toEqual(plain);
    expect(parseGameTestParams('?seed=abc&level=&fact=3by2&speed=x&mute=yes')).toEqual(plain);
  });
});

describe('createMulberry32', () => {
  it('repeats for the same seed, differs for another, stays in 0..1', () => {
    const take = (seed) => Array.from({ length: 50 }, createMulberry32(seed));
    expect(take(42)).toEqual(take(42));
    expect(take(42)).not.toEqual(take(43));
    expect(take(7).every((x) => x >= 0 && x < 1)).toBe(true);
  });
});

describe('createEphemeralStorage', () => {
  it('works like localStorage and leaves the real one alone', () => {
    const store = createEphemeralStorage({ a: 1 });
    store.setItem('b', { toString: () => 'two' });
    expect([store.getItem('a'), store.getItem('b'), store.getItem('c')]).toEqual(['1', 'two', null]);
    expect([store.length, store.key(1), store.key(9)]).toEqual([2, 'b', null]);
    store.removeItem('a');
    expect(store.getItem('a')).toBe(null);
    store.clear();
    expect(store.length).toBe(0);
    expect(createEphemeralStorage().getItem('b')).toBe(null);
  });
});

/** A stand-in element: enough of the DOM for the hit map. */
function fakeEl({ tag = 'div', attrs = {}, style = {}, rect = [10, 20, 100.04, 90], inert = false, disabled = false }) {
  const all = tag === 'a' ? { href: '#', ...attrs } : attrs;
  return {
    id: all.id || '',
    disabled,
    style: { display: 'block', visibility: 'visible', opacity: '1', pointerEvents: 'auto', zIndex: 'auto', ...style },
    getAttribute: (name) => all[name] ?? null,
    matches: () => tag === 'button' || tag === 'a' || all.role === 'button',
    closest: () => (inert ? {} : null),
    getBoundingClientRect: () => ({ x: rect[0], y: rect[1], width: rect[2], height: rect[3] }),
  };
}

describe('test bridge', () => {
  beforeEach(() => {
    globalThis.window = { getComputedStyle: (el) => el.style };
  });
  afterEach(() => {
    delete globalThis.window;
  });

  it('maps controls and marked pictures', () => {
    let asked = '';
    const root = {
      querySelectorAll(selector) {
        asked = selector;
        return [
          fakeEl({ tag: 'button', attrs: { 'data-hit-role': 'answer', 'data-hit-id': 'answer-6' } }),
          fakeEl({ tag: 'a', attrs: { 'data-hit-role': 'chrome', 'data-hit-id': 'all-games' } }),
          fakeEl({ tag: 'button' }),
          fakeEl({ tag: 'button', inert: true }),
          fakeEl({ tag: 'button', disabled: true }),
          fakeEl({ attrs: { 'data-hit-role': 'math_picture' } }),
          fakeEl({ tag: 'button', style: { display: 'none' } }),
        ];
      },
    };
    const map = collectDomHitmap(root, [{ id: 'sun', role: 'scenery_block' }]);
    for (const part of ['a[href][data-hit-role]', 'button', '[role="button"]', '[data-hit-role]']) expect(asked).toContain(part);
    expect(map.map((h) => [h.id, h.role, h.visible, h.tappable])).toEqual([
      ['sun', 'scenery_block', undefined, undefined],
      ['answer-6', 'answer', true, true],
      ['all-games', 'chrome', true, true],
      ['chrome-0', 'chrome', true, true],
      ['chrome-1', 'chrome', true, false],
      ['chrome-2', 'chrome', true, false],
      ['math_picture-3', 'math_picture', true, false],
      ['chrome-4', 'chrome', false, false],
    ]);
    expect(map[1]).toMatchObject({ x: 10, y: 20, w: 100, h: 90, z: 0, painted: true });
  });

  it('publishes state, sound log, clock and checkpoints', () => {
    const seen = [];
    let screen = 'title';
    const api = installWebTestBridge({
      getState: () => ({ screen, phase: 'title' }),
      getHitmap: () => ['box'],
      fastForward: (ms) => seen.push(ms),
      jumpToCheckpoint: (name) => name === 'map',
    });
    const { window } = globalThis;
    expect(window.__GAME_TEST_BRIDGE__).toBe(api);
    api.recordSfx('tap');
    api.recordSpoken('Six!', { muted: true });
    window.__GAME_FF__(5000);
    api.recordSfx('hop');
    screen = 'map';
    const state = window.__GAME_STATE__;
    expect(state).toMatchObject({ engine: 'web-dom', screen: 'map', phase: 'title', picturedCount: null, choices: [] });
    expect(state.sfx.map((e) => e.name)).toEqual(['tap', 'hop']);
    expect(state.sfx[1].t - state.sfx[0].t).toBeGreaterThanOrEqual(4999);
    expect(state.spoken).toEqual([{ t: expect.any(Number), text: 'Six!', muted: true }]);
    expect(seen).toEqual([5000]);
    expect(window.__GAME_HITMAP__()).toEqual(['box']);
    expect([window.__GAME_JUMP__('map'), window.__GAME_JUMP__('nowhere')]).toEqual([true, false]);
    api.clearEvents();
    expect(window.__GAME_STATE__.sfx).toEqual([]);
  });
  it('works before a game passes anything', () => {
    installWebTestBridge();
    expect(globalThis.window.__GAME_STATE__).toMatchObject({ screen: 'unknown', spoken: [], sfx: [] });
    expect(globalThis.window.__GAME_JUMP__('map')).toBe(false);
  });
});

describe('page rules and the dev voice server', () => {
  const ask = async (url) => {
    const res = { headers: {}, statusCode: 200, body: null, setHeader(k, v) { this.headers[k] = v; }, end(body) { this.body = body; } };
    let passed = false;
    await serveVoiceClip({ url }, res, () => { passed = true; });
    return { ...res, passed };
  };
  it('keeps built pages to their own site and leaves the dev server alone', () => {
    const plugin = productionCsp();
    const [tag] = plugin.transformIndexHtml('', {});
    expect(tag.attrs.content).toContain("media-src 'self'");
    expect(tag.attrs.content).toContain("connect-src 'self'");
    expect(tag.attrs.content).not.toMatch(/https?:|\*|unsafe/);
    expect(plugin.transformIndexHtml('', { server: {} })).toEqual([]);
    const used = [];
    plugin.configureServer({ middlewares: { use: (fn) => used.push(fn) } });
    expect(used).toEqual([serveVoiceClip]);
  });
  it('serves clips, refuses anything else, and passes other pages on', async () => {
    const clip = await ask('/voice/num_7.mp3?v=1');
    expect(clip.headers['Content-Type']).toBe('audio/mpeg');
    expect(clip.body.length).toBeGreaterThan(1000);
    for (const url of ['/voice/nope.mp3', '/voice/../sfx.js', '/voice/%2e%2e/sfx.js', '/voice/']) {
      expect((await ask(url)).statusCode).toBe(404);
    }
    expect((await ask('/src/main.js')).passed).toBe(true);
  });
});
